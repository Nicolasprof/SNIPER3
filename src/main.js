import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

const fileInput = document.getElementById('file-input');
const addBotsBtn = document.getElementById('add-bots-btn');
const clearBtn = document.getElementById('clear-btn');
const playBtn = document.getElementById('play-btn');
const abortBtn = document.getElementById('abort-btn');

let targetsData = [];
let scene, camera, renderer, controls;
let targets = [];
let hitboxes = [];
let particles = [];
let isPlaying = false;
let isScoped = false;
const clock = new THREE.Clock();

// Movimento do player
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

// --- STORAGE / UI ---
function loadFromStorage() {
    const stored = localStorage.getItem('sniperDayV1');
    if (stored) targetsData = JSON.parse(stored);
    updateUI();
}

function saveToStorage() { 
    localStorage.setItem('sniperDayV1', JSON.stringify(targetsData)); 
    updateUI(); 
}

function handleFiles(files) {
    for (let i = 0; i < files.length; i++) addCharacter(files[i].name);
    saveToStorage();
}

function addRandomBots() {
    const names = [
        "Processo_Juridico_v2.pdf", 
        "Planilha_Custos_2025.pdf", 
        "Foto_Festa.jpg", 
        "Curriculo_Dev_Senior.pdf", 
        "Recibo_Pagamento.pdf"
    ];
    for(let i=0; i<5; i++) addCharacter(names[Math.floor(Math.random()*names.length)]);
    saveToStorage();
}

function addCharacter(name) {
    // Heurística simples de gênero pelo nome
    const femaleHint = /(\b(dra|maria|ana|silva)\b|_F_|\(F\))/i;
    const isFemale = femaleHint.test(name) || Math.random() > 0.5;

    // Paletas Disney‑like
    const femaleShirts = [0xff6fb5, 0xff9ecd, 0xffc857, 0x8ecae6];
    const femalePants  = [0x8450e3, 0xffb4a2, 0x577590, 0x4361ee];
    const maleShirts   = [0x219ebc, 0xffb703, 0x8ecae6, 0x2a9d8f];
    const malePants    = [0x264653, 0x023047, 0x3d405b, 0x1d3557];

    const shirtColor = isFemale 
        ? femaleShirts[Math.floor(Math.random()*femaleShirts.length)] 
        : maleShirts[Math.floor(Math.random()*maleShirts.length)];

    const pantsColor = isFemale 
        ? femalePants[Math.floor(Math.random()*femalePants.length)] 
        : malePants[Math.floor(Math.random()*malePants.length)];

    const hairPalette = [
        0x1b1b1b,
        0x4b2e1f,
        0x8d5524,
        0xd2b48c,
        0xf1c27d
    ];

    targetsData.push({
        name,
        id: Date.now() + Math.random(),
        status: 'alive',
        isFemale,
        shirtColor,
        pantsColor,
        hairColor: hairPalette[Math.floor(Math.random()*hairPalette.length)],
        speed: 0.03 + Math.random() * 0.04,
        lane: (Math.random()-0.5) * 35
    });
}

function clearData() { 
    targetsData = []; 
    saveToStorage(); 
}

function updateUI() {
    const active = targetsData.filter(t => t.status === 'alive');
    document.getElementById('list-count').innerText = active.length;
    document.getElementById('hud-counter').innerText = `ALVOS: ${active.length}`;
    playBtn.disabled = active.length === 0;
    const list = document.getElementById('target-list');
    list.innerHTML = '';
    if (active.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'text-center text-gray-500 mt-10 italic';
        empty.textContent = 'Nenhum alvo na rua...';
        list.appendChild(empty);
    } else {
        active.forEach(t => {
            const d = document.createElement('div');
            d.className = 'file-item'; 
            d.innerHTML = `<span class="${t.isFemale ? 'text-pink-400' : 'text-blue-400'} mr-2 text-lg">●</span> ${t.name}`;
            list.appendChild(d);
        });
    }
}

// --- CENA 3D ---
function init3D() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    scene.fog = new THREE.Fog(0x87CEEB, 100, 750);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth/window.innerHeight, 0.1, 1000);
    camera.position.set(0, 40, 70);
    camera.lookAt(0, 5, -50);

    renderer = new THREE.WebGLRenderer({antialias:true});
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    const amb = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(amb);

    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(100, 200, 100);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048; 
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.left = -200; 
    sun.shadow.camera.right = 200;
    sun.shadow.camera.top = 200; 
    sun.shadow.camera.bottom = -200;
    scene.add(sun);

    controls = new PointerLockControls(camera, document.body);

    controls.addEventListener('lock', () => {
        isPlaying = true;
        document.getElementById('ui-layer').style.display = 'none';
        document.getElementById('game-hud').style.display = 'block';
        document.getElementById('controls-hint').style.display = 'block';
    });

    controls.addEventListener('unlock', () => {
        isPlaying = false;
        document.getElementById('ui-layer').style.display = 'flex';
        document.getElementById('game-hud').style.display = 'none';
        document.getElementById('controls-hint').style.display = 'none';
        document.getElementById('scope-overlay').style.display = 'none';
        isScoped = false; 
        camera.fov = 50; 
        camera.updateProjectionMatrix();
    });

    document.addEventListener('keydown', (e) => {
        switch (e.code) {
            case 'ArrowUp': 
            case 'KeyW': moveForward = true; break;
            case 'ArrowLeft': 
            case 'KeyA': moveLeft = true; break;
            case 'ArrowDown': 
            case 'KeyS': moveBackward = true; break;
            case 'ArrowRight': 
            case 'KeyD': moveRight = true; break;
        }
    });
    document.addEventListener('keyup', (e) => {
        switch (e.code) {
            case 'ArrowUp': 
            case 'KeyW': moveForward = false; break;
            case 'ArrowLeft': 
            case 'KeyA': moveLeft = false; break;
            case 'ArrowDown': 
            case 'KeyS': moveBackward = false; break;
            case 'ArrowRight': 
            case 'KeyD': moveRight = false; break;
        }
    });

    document.addEventListener('mousedown', (e) => {
        if (!controls.isLocked) return;
        if (e.button === 0) shoot();
        else if (e.button === 2) toggleScope();
    });

    document.addEventListener('wheel', (e) => {
        if(isScoped) {
            camera.fov = Math.max(5, Math.min(50, camera.fov + (e.deltaY>0?5:-5)));
            camera.updateProjectionMatrix();
        }
    });

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth/window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

function toggleScope() {
    isScoped = !isScoped;
    const ov = document.getElementById('scope-overlay');
    if(isScoped) { 
        camera.fov = 10; 
        ov.style.display = 'block'; 
    } else { 
        camera.fov = 50; 
        ov.style.display = 'none'; 
    }
    camera.updateProjectionMatrix();
}

function startGame() { 
    generateWorld(); 
    controls.lock(); 
}
function exitGame() { 
    controls.unlock(); 
}

// --- MUNDO ---
function generateWorld() {
    while(scene.children.length>0) scene.remove(scene.children[0]);
    hitboxes = []; 
    targets = []; 
    particles = [];

    const amb = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(amb);
    const sun = new THREE.DirectionalLight(0xffffff, 1.2); 
    sun.position.set(100,200,100); 
    sun.castShadow = true; 
    sun.shadow.mapSize.set(2048,2048);
    sun.shadow.camera.left = -300; 
    sun.shadow.camera.right = 300;
    sun.shadow.camera.top = 300; 
    sun.shadow.camera.bottom = -300;
    scene.add(sun);

    const roadW = 50;
    const road = new THREE.Mesh(
        new THREE.PlaneGeometry(roadW, 1000), 
        new THREE.MeshStandardMaterial({color:0x333333, roughness: 0.8})
    );
    road.rotation.x = -Math.PI/2; 
    road.receiveShadow = true; 
    scene.add(road);

    const marks = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 1000), 
        new THREE.MeshBasicMaterial({color: 0xeeeeee})
    );
    marks.rotation.x = -Math.PI/2; 
    marks.position.y = 0.05; 
    scene.add(marks);

    const swW = 15;
    const swMat = new THREE.MeshStandardMaterial({color: 0x888888});
    const swL = new THREE.Mesh(new THREE.PlaneGeometry(swW, 1000), swMat);
    swL.rotation.x = -Math.PI/2; 
    swL.position.set(-roadW/2 - swW/2, 0.1, 0); 
    swL.receiveShadow=true; 
    scene.add(swL);
    const swR = new THREE.Mesh(new THREE.PlaneGeometry(swW, 1000), swMat);
    swR.rotation.x = -Math.PI/2; 
    swR.position.set(roadW/2 + swW/2, 0.1, 0); 
    swR.receiveShadow=true; 
    scene.add(swR);

    for(let z=-400; z<400; z+=50) {
        createBuilding(-roadW/2 - swW - 30, z);
        createBuilding(roadW/2 + swW + 30, z);
        if(z % 100 === 0) {
            createLamp(-roadW/2 - 2, z);
            createLamp(roadW/2 + 2, z);
        }
    }

    spawnCharacters();
}

function createBuilding(x, z) {
    const h = 60 + Math.random()*80;
    const w = 50;
    const gray = 0.5 + Math.random()*0.3;
    const mat = new THREE.MeshStandardMaterial({color: new THREE.Color(gray, gray, gray)});
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 40), mat);
    b.position.set(x, h/2, z); 
    b.castShadow=true; 
    b.receiveShadow=true;
    scene.add(b);

    for(let i=0; i<5; i++) {
        for(let j=0; j<h/10; j++) {
            if(Math.random()>0.2) {
                const win = new THREE.Mesh(
                    new THREE.PlaneGeometry(4, 6), 
                    new THREE.MeshStandardMaterial({color: 0x223344, roughness: 0.2, metalness: 0.8})
                );
                win.position.set(x + (x<0?w/2+0.2 : -w/2-0.2), 10 + j*12, z - 15 + i*8);
                win.rotation.y = x<0 ? Math.PI/2 : -Math.PI/2;
                scene.add(win);
            }
        }
    }
}

function createLamp(x, z) {
    const h = 15;
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, h), 
        new THREE.MeshStandardMaterial({color:0x222222})
    );
    pole.position.set(x, h/2, z); 
    pole.castShadow=true; 
    scene.add(pole);

    const head = new THREE.Mesh(
        new THREE.BoxGeometry(3,1,1), 
        new THREE.MeshStandardMaterial({color:0x222222})
    );
    head.position.set(x > 0 ? x-1 : x+1, h, z); 
    scene.add(head);
}

// --- PERSONAGENS DISNEY‑LIKE + ANDAR NATURAL + FUGA ---
function spawnCharacters() {
    const active = targetsData.filter(t => t.status === 'alive');
    active.forEach(data => {
        const group = new THREE.Group();
        const scale = 1.4;

        const skinMat = new THREE.MeshStandardMaterial({color: 0xffe0bd, roughness: 0.6});
        const shirtMat = new THREE.MeshStandardMaterial({color: data.shirtColor, roughness: 0.4});
        const pantsMat = new THREE.MeshStandardMaterial({color: data.pantsColor, roughness: 0.5});
        const hairMat = new THREE.MeshStandardMaterial({color: data.hairColor, roughness: 0.8, metalness: 0.1});
        const shoeMat = new THREE.MeshStandardMaterial({color: 0x222222, roughness: 0.9});

        // Cabeça
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.6*scale, 24, 24), skinMat);
        head.position.y = 2.6*scale; 
        head.castShadow = true; 
        group.add(head);

        // Cabelo
        let hairGeo;
        if (data.isFemale) {
            hairGeo = new THREE.SphereGeometry(0.65*scale, 24, 18, 0, Math.PI*2, 0, Math.PI*0.8);
        } else {
            hairGeo = new THREE.SphereGeometry(0.55*scale, 24, 14, 0, Math.PI*2, 0, Math.PI*0.7);
        }
        const hair = new THREE.Mesh(hairGeo, hairMat);
        hair.position.y = 2.78*scale;
        group.add(hair);

        // Olhos e pupilas
        const eyeWhiteGeo = new THREE.SphereGeometry(0.12*scale, 16, 16);
        const eyeWhiteMat = new THREE.MeshStandardMaterial({color: 0xffffff});
        const eyeBlackGeo = new THREE.SphereGeometry(0.06*scale, 16, 16);
        const eyeBlackMat = new THREE.MeshStandardMaterial({color: 0x111111});

        const eyeLeft = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
        eyeLeft.position.set(-0.18*scale, 2.65*scale, 0.55*scale);
        const eyeRight = eyeLeft.clone();
        eyeRight.position.x = 0.18*scale;

        const pupilLeft = new THREE.Mesh(eyeBlackGeo, eyeBlackMat);
        pupilLeft.position.set(-0.18*scale, 2.65*scale, 0.60*scale);
        const pupilRight = pupilLeft.clone();
        pupilRight.position.x = 0.18*scale;

        group.add(eyeLeft, eyeRight, pupilLeft, pupilRight);

        // Nariz
        const noseGeo = new THREE.ConeGeometry(0.07*scale, 0.25*scale, 12);
        const nose = new THREE.Mesh(noseGeo, skinMat);
        nose.rotation.x = Math.PI/2;
        nose.position.set(0, 2.55*scale, 0.63*scale);
        group.add(nose);

        // Boca
        const mouthGeo = new THREE.TorusGeometry(0.15*scale, 0.025*scale, 8, 24, Math.PI);
        const mouthMat = new THREE.MeshStandardMaterial({color: 0xc0392b});
        const mouth = new THREE.Mesh(mouthGeo, mouthMat);
        mouth.rotation.x = Math.PI/2;
        mouth.position.set(0, 2.4*scale, 0.55*scale);
        group.add(mouth);

        // Tronco
        let bodyGeo;
        if (data.isFemale) {
            bodyGeo = new THREE.CylinderGeometry(0.35*scale, 0.28*scale, 1.1*scale, 14);
        } else {
            bodyGeo = new THREE.CylinderGeometry(0.38*scale, 0.35*scale, 1.15*scale, 14);
        }
        const body = new THREE.Mesh(bodyGeo, shirtMat);
        body.position.y = 1.8*scale; 
        body.castShadow = true; 
        group.add(body);

        // Saia em algumas personagens
        if (data.isFemale && Math.random() < 0.6) {
            const skirtGeo = new THREE.ConeGeometry(0.55*scale, 0.6*scale, 16);
            const skirtMat = new THREE.MeshStandardMaterial({color: data.pantsColor, roughness: 0.6});
            const skirt = new THREE.Mesh(skirtGeo, skirtMat);
            skirt.position.y = 1.35*scale;
            skirt.castShadow = true;
            group.add(skirt);
        }

        // Braços
        const armGeo = new THREE.CylinderGeometry(0.09*scale, 0.09*scale, 0.9*scale, 12);
        const lArm = new THREE.Mesh(armGeo, skinMat);
        lArm.position.set(-0.5*scale, 1.9*scale, 0); 
        lArm.castShadow = true; 
        group.add(lArm);

        const rArm = new THREE.Mesh(armGeo, skinMat);
        rArm.position.set(0.5*scale, 1.9*scale, 0); 
        rArm.castShadow = true; 
        group.add(rArm);

        // Mãos
        const handGeo = new THREE.SphereGeometry(0.13*scale, 12, 12);
        const lHand = new THREE.Mesh(handGeo, skinMat);
        lHand.position.set(-0.5*scale, 1.45*scale, 0);
        const rHand = lHand.clone();
        rHand.position.x = 0.5*scale;
        group.add(lHand, rHand);

        // Pernas
        const legGeo = new THREE.CylinderGeometry(0.13*scale, 0.12*scale, 1.0*scale, 12);
        const lLeg = new THREE.Mesh(legGeo, pantsMat);
        lLeg.position.set(-0.18*scale, 0.85*scale, 0); 
        lLeg.castShadow = true; 
        group.add(lLeg);

        const rLeg = new THREE.Mesh(legGeo, pantsMat);
        rLeg.position.set(0.18*scale, 0.85*scale, 0); 
        rLeg.castShadow = true; 
        group.add(rLeg);

        // Sapatos
        const shoeGeo = new THREE.BoxGeometry(0.35*scale, 0.18*scale, 0.6*scale);
        const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
        lShoe.position.set(-0.18*scale, 0.35*scale, 0.12*scale);
        const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
        rShoe.position.set(0.18*scale, 0.35*scale, 0.12*scale);
        lShoe.castShadow = rShoe.castShadow = true;
        group.add(lShoe, rShoe);

        // Hitbox
        const hitGeo = new THREE.BoxGeometry(3, 6, 3); 
        const hitMat = new THREE.MeshBasicMaterial({visible: false});
        const hitbox = new THREE.Mesh(hitGeo, hitMat);
        hitbox.position.y = 3;
        hitbox.userData = { isHitbox: true, parentGroup: group, dataId: data.id };
        group.add(hitbox);
        hitboxes.push(hitbox);

        // Label com nome do arquivo
        const cvs = document.createElement('canvas'); 
        cvs.width = 1024; 
        cvs.height = 128; 
        const ctx = cvs.getContext('2d');
        ctx.font='bold 40px Arial'; 
        ctx.fillStyle='#ffff00'; 
        ctx.textAlign='center'; 
        ctx.shadowColor="black"; 
        ctx.shadowBlur=6; 
        ctx.lineWidth=4; 
        ctx.strokeText(data.name, 512, 100); 
        ctx.fillText(data.name, 512, 100);
        const spr = new THREE.Sprite(
            new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cvs), transparent:true, depthTest:false})
        );
        spr.scale.set(12, 1.5, 1); 
        spr.position.y = 4.5*scale; 
        spr.renderOrder=999;
        group.add(spr);

        // Posição inicial e estado de animação
        group.position.set(data.lane, 0, (Math.random()-0.5)*400);

        const baseSpeed = data.speed * 25;
        group.userData = { 
            baseSpeed,
            speed: baseSpeed, 
            dir: Math.random()>0.5?1:-1,
            parts: { lLeg, rLeg, lArm, rArm, body, head },
            phase: Math.random() * Math.PI * 2,
            walkCycle: Math.random() * Math.PI * 2,
            bobStrength: 0.08 + Math.random()*0.04,
            swayStrength: 0.05 + Math.random()*0.03,
            scaredTimer: 0 // em segundos
        };

        scene.add(group);
        targets.push(group);
    });
}

// --- TIRO / MORTE / PÂNICO ---
function shoot() {
    camera.rotation.x += 0.02;
    setTimeout(() => { camera.rotation.x -= 0.02; }, 80);

    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(0,0), camera);
    const hits = ray.intersectObjects(hitboxes);

    if(hits.length > 0) {
        const hitObj = hits[0].object;
        kill(hitObj.userData.parentGroup, hitObj.userData.dataId);
    }
}

function triggerPanic() {
    // Todos os vivos (que não foram explodidos) ficam "assustados" por 5s
    targets.forEach(group => {
        const ud = group.userData;
        ud.scaredTimer = 5.0;
        // Aumenta velocidade de fuga
        ud.speed = ud.baseSpeed * 3;
        // Corre na direção que já estava indo
    });
}

function kill(group, id) {
    const f = document.getElementById('kill-flash');
    f.style.display = 'block'; 
    setTimeout(() => f.style.display='none', 80);

    const idx = targetsData.findIndex(t => t.id === id);
    if(idx > -1) { 
        targetsData[idx].status = 'dead'; 
        saveToStorage(); 
    }

    // Pânico nos outros
    triggerPanic();

    // Partículas: ossos e sangue
    const count = 100;
    for(let i=0; i<count; i++) {
        const isBone = Math.random() > 0.8;
        const color = isBone ? 0xeeeeee : 0xaa0000;
        const size = isBone ? 0.3 : 0.4;
        const geo = new THREE.BoxGeometry(size, size, size);
        const mat = new THREE.MeshBasicMaterial({color});
        const p = new THREE.Mesh(geo, mat);
        p.position.copy(group.position);
        p.position.y += 2 + (Math.random()-0.5);
        const vel = new THREE.Vector3(
            (Math.random()-0.5)*3, 
            Math.random()*4+2, 
            (Math.random()-0.5)*3
        );
        scene.add(p);
        particles.push({mesh: p, vel, life: 2.5});
    }

    scene.remove(group);
    const hbIdx = hitboxes.findIndex(h => h.userData.dataId === id);
    if(hbIdx > -1) hitboxes.splice(hbIdx, 1);
    const tIdx = targets.indexOf(group);
    if(tIdx > -1) targets.splice(tIdx, 1);
}

// --- LOOP ---
function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();
    const time = clock.getElapsedTime();

    if(!isPlaying) {
        renderer.render(scene, camera);
        return;
    }

    // Movimento do jogador
    velocity.x -= velocity.x * 10.0 * dt;
    velocity.z -= velocity.z * 10.0 * dt;
    direction.z = Number(moveForward) - Number(moveBackward);
    direction.x = Number(moveRight) - Number(moveLeft);
    direction.normalize();

    if (moveForward || moveBackward) velocity.z -= direction.z * 200.0 * dt;
    if (moveLeft || moveRight) velocity.x -= direction.x * 200.0 * dt;

    controls.moveRight(-velocity.x * dt);
    controls.moveForward(-velocity.z * dt);

    // Partículas
    for(let i=particles.length-1; i>=0; i--) {
        const p = particles[i];
        p.vel.y -= 0.15;
        p.mesh.position.add(p.vel);
        p.mesh.rotation.x += 0.1;
        p.life -= dt;
        if(p.mesh.position.y < 0) { 
            p.mesh.position.y = 0; 
            p.vel.y *= -0.5; 
        }
        if(p.life <= 0) { 
            scene.remove(p.mesh); 
            particles.splice(i, 1); 
        }
    }

    // Bonecos andando / correndo com animação natural
    targets.forEach(t => {
        const ud = t.userData;

        // Timer de medo
        if (ud.scaredTimer > 0) {
            ud.scaredTimer -= dt;
            if (ud.scaredTimer <= 0) {
                // Voltou ao normal
                ud.scaredTimer = 0;
                ud.speed = ud.baseSpeed;
            }
        }

        // Caminhada ou corrida
        const speedCurrent = ud.speed;
        t.position.z += speedCurrent * dt * ud.dir;

        if(ud.dir > 0) t.rotation.y = 0; 
        else t.rotation.y = Math.PI;
        if(t.position.z > 350) ud.dir = -1;
        if(t.position.z < -350) ud.dir = 1;

        // Animação do corpo
        ud.walkCycle += dt * (speedCurrent * 0.35);
        const wc = ud.walkCycle;

        // Se estiver com medo, animação fica mais exagerada
        const panicFactor = ud.scaredTimer > 0 ? 1.8 : 1.0;

        const stride = Math.sin(wc) * panicFactor;
        const counterStride = Math.sin(wc + Math.PI) * panicFactor;
        const hipBob = Math.abs(Math.sin(wc*2)) * ud.bobStrength * panicFactor;
        const hipSway = Math.sin(wc*1.5) * ud.swayStrength * panicFactor;

        // Pernas
        ud.parts.lLeg.rotation.x = stride * 0.8;
        ud.parts.rLeg.rotation.x = counterStride * 0.8;

        // Braços
        ud.parts.lArm.rotation.x = counterStride * 0.5;
        ud.parts.rArm.rotation.x = stride * 0.5;

        // Corpo e cabeça
        ud.parts.body.position.y = 1.8*1.4 + hipBob;
        ud.parts.body.rotation.z = hipSway * 0.7;
        ud.parts.body.rotation.x = Math.sin(wc*0.5) * 0.05 * panicFactor;

        if (ud.parts.head) {
            ud.parts.head.position.y = 2.6*1.4 + hipBob * 0.8;
            ud.parts.head.rotation.z = -hipSway * 0.4;
            ud.parts.head.rotation.x = Math.sin(wc*0.5 + ud.phase) * 0.06 * panicFactor;
        }
    });

    renderer.render(scene, camera);
}

// Eventos DOM
fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
addBotsBtn.addEventListener('click', addRandomBots);
clearBtn.addEventListener('click', clearData);
playBtn.addEventListener('click', startGame);
abortBtn.addEventListener('click', exitGame);

init3D();
loadFromStorage();
animate();
