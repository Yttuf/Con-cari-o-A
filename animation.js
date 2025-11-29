import * as THREE from 'three';
import anime from 'animejs';

// Configuración básica y segura de la escena
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.getElementById('canvas-container').appendChild(renderer.domElement);

camera.position.set(0, 0, 60);

const PARTICLE_COUNT = 40000; // Cantidad segura

// Arrays para Three.js
const positions = new Float32Array(PARTICLE_COUNT * 3);
const colors = new Float32Array(PARTICLE_COUNT * 3);
const sizes = new Float32Array(PARTICLE_COUNT);
const particleData = [];

// Función de carga ROBUSTA
function loadReferenceImage() {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';

        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            // Escala para ajustar tamaño
            const scale = 0.7;
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;

            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            const validPoints = [];

            // Escanear píxeles
            for (let y = 0; y < canvas.height; y += 1.5) {
                for (let x = 0; x < canvas.width; x += 1.5) {
                    const i = (Math.floor(y) * canvas.width + Math.floor(x)) * 4;
                    const a = data[i + 3];

                    if (a > 10) { // Si el píxel es visible
                        const r = data[i];
                        const g = data[i + 1];
                        const b = data[i + 2];

                        // Posición PLANA (Z casi cero)
                        const px = (x - canvas.width / 2) * 0.12;
                        const py = -(y - canvas.height / 2) * 0.12;
                        const pz = (Math.random() - 0.5) * 0.5; // Muy poco ruido Z

                        validPoints.push({
                            x: px, y: py, z: pz,
                            r: r / 255, g: g / 255, b: b / 255
                        });
                    }
                }
            }
            resolve(validPoints);
        };

        img.onerror = (e) => {
            console.error("Error cargando imagen", e);
            resolve([]); // Retorna vacío para no romper
        };

        img.src = './reference.jpg';
    });
}

async function init() {
    const points = await loadReferenceImage();

    if (points.length === 0) {
        console.log("No se cargaron puntos. Verifica reference.jpg");
        return;
    }

    // Crear partículas
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const target = points[i % points.length];

        // Posición inicial aleatoria (dispersa)
        const initialX = (Math.random() - 0.5) * 200;
        const initialY = (Math.random() - 0.5) * 200;
        const initialZ = (Math.random() - 0.5) * 200;

        particleData.push({
            x: initialX, y: initialY, z: initialZ,
            targetX: target.x, targetY: target.y, targetZ: target.z,
            initialX: initialX, initialY: initialY, initialZ: initialZ
        });

        positions[i * 3] = initialX;
        positions[i * 3 + 1] = initialY;
        positions[i * 3 + 2] = initialZ;

        colors[i * 3] = target.r;
        colors[i * 3 + 1] = target.g;
        colors[i * 3 + 2] = target.b;

        sizes[i] = Math.random() * 0.8 + 0.2;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    // Textura simple
    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = 32; textureCanvas.height = 32;
    const tCtx = textureCanvas.getContext('2d');
    const grad = tCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    tCtx.fillStyle = grad;
    tCtx.fillRect(0, 0, 32, 32);
    const texture = new THREE.CanvasTexture(textureCanvas);

    const material = new THREE.PointsMaterial({
        size: 0.5,
        vertexColors: true,
        map: texture,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true
    });

    const particleSystem = new THREE.Points(geometry, material);
    scene.add(particleSystem);

    // Animación simple y funcional
    const timeline = anime.timeline({ loop: true });

    // 1. Formar imagen
    timeline.add({
        targets: particleData,
        x: el => el.targetX,
        y: el => el.targetY,
        z: el => el.targetZ,
        duration: 3000,
        easing: 'easeOutExpo',
        update: () => {
            const pos = geometry.attributes.position.array;
            for (let i = 0; i < PARTICLE_COUNT; i++) {
                pos[i * 3] = particleData[i].x;
                pos[i * 3 + 1] = particleData[i].y;
                pos[i * 3 + 2] = particleData[i].z;
            }
            geometry.attributes.position.needsUpdate = true;
        }
    });

    // 2. Mantener
    timeline.add({ duration: 3000 });

    // 3. Dispersar
    timeline.add({
        targets: particleData,
        x: el => el.initialX,
        y: el => el.initialY,
        z: el => el.initialZ,
        duration: 2000,
        easing: 'easeInQuad',
        update: () => {
            const pos = geometry.attributes.position.array;
            for (let i = 0; i < PARTICLE_COUNT; i++) {
                pos[i * 3] = particleData[i].x;
                pos[i * 3 + 1] = particleData[i].y;
                pos[i * 3 + 2] = particleData[i].z;
            }
            geometry.attributes.position.needsUpdate = true;
        }
    });

    function animate() {
        requestAnimationFrame(animate);
        renderer.render(scene, camera);
    }
    animate();
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

init();
