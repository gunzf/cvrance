import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Octree } from 'three/addons/math/Octree.js';
import { OctreeHelper } from 'three/addons/helpers/OctreeHelper.js';
import { Capsule } from 'three/addons/math/Capsule.js';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';

// --- IMPORTANTE: Importe seu modelo GLB como uma URL ---
import sceneModelPath from './model/CVrance12.glb?url'; // Usando '?url' para obter o caminho processado

// --- LOADING SCREEN --- Get references to the HTML elements
const loadingScreen = document.getElementById('loading-screen');
const progressBar = document.getElementById('progress-bar');


// This function sets up the touch controls. Call it once after the page loads.
function setupTouchControls() {
    const controlsContainer = document.getElementById('touch-controls');
    if (!controlsContainer) return; // Don't run if the controls aren't in the HTML

    // We use event delegation on the container for efficiency
    controlsContainer.addEventListener('touchstart', (event) => {
        // Prevent default browser actions like scrolling or zooming
        event.preventDefault();
        
        // The 'target' is the actual button element that was touched
        const button = event.target;
        
        // Check if the touched element is a button with a data-key
        if (button.dataset.key) {
            const key = button.dataset.key;
            // Create a "fake" event object that mimics a real KeyboardEvent
            const fakeEvent = { key: key.toLowerCase() };
            // Call your existing onKeyDown function with this fake event
            onKeyDown(fakeEvent);
        }
    }, { passive: false }); // 'passive: false' is needed for preventDefault() to work

    controlsContainer.addEventListener('touchend', (event) => {
        event.preventDefault();

        const button = event.target;
        if (button.dataset.key) {
            const key = button.dataset.key;
            const fakeEvent = { key: key.toLowerCase() };
            // Call your existing onKeyUp function
            onKeyUp(fakeEvent);
        }
    });

    // Also handle 'touchcancel' in case the touch is interrupted
    controlsContainer.addEventListener('touchcancel', (event) => {
        event.preventDefault();

        const button = event.target;
        if (button.dataset.key) {
            const key = button.dataset.key;
            const fakeEvent = { key: key.toLowerCase() };
            onKeyUp(fakeEvent);
        }
    });
}

// Call the setup function to activate the controls
setupTouchControls();

const scene = new THREE.Scene();
const canvas = document.getElementById("experience-canvas");
const sizes = { width: window.innerWidth, height: window.innerHeight };

let tetoObject = null;
let collisionObject = null;
let screenMesh = null;

//Iframe do monitor
const tvWrapper = document.createElement('div');
tvWrapper.className = 'tv-screen'; // Container for CRT effect
tvWrapper.style.textAlign = 'center';

const iframe = document.createElement('iframe');
iframe.src = 'src/cv.html';
iframe.className = 'tv-warp';
iframe.allow = 'fullscreen';
iframe.style.border = 'none';
iframe.style.width = '100%';
iframe.style.height = '100%';

tvWrapper.appendChild(iframe);



const cssObject = new CSS3DObject(tvWrapper);
cssObject.scale.set(0.03, 0.032, 0.03); // ajuste para caber na cena
cssObject.position.set(59.5, 53.4, 0); // posicione perto da caixa de colisão
cssObject.rotation.y = Math.PI; 



// --- ADD THESE NEW VARIABLES ---
const iframeEndScale = new THREE.Vector3(0.03, 0.032, 0.03);

// 2. Define the starting scale as a percentage (e.g., 10% = 0.1, 5% = 0.05)
const startScalePercentage = 0.5; // 10%


const iframeStartScale = iframeEndScale.clone().multiplyScalar(startScalePercentage);
 
 
const cssRenderer = new CSS3DRenderer();
cssRenderer.setSize(sizes.width, sizes.height);
cssRenderer.domElement.style.position = 'absolute';
cssRenderer.domElement.style.top = 0;
document.body.appendChild(cssRenderer.domElement);

scene.add(cssObject);
cssObject.visible = false; // comece invisível


//Physics stuff
const GRAVITY = 1;
const CAPSULE_RADIUS = 5;
const CAPSULE_HEIGHT = 120;

let character = {
  instance: null,
  moveSpeed: 10,
  currentAction: null,
};

const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
renderer.setSize(sizes.width, sizes.height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
let mixer;
const actions = {};
let keys = {};

// Colisão
const colliderOctree = new Octree();
const helper = new OctreeHelper(colliderOctree);
const playerCollider = new Capsule(
  new THREE.Vector3(0, CAPSULE_RADIUS, 0),
  new THREE.Vector3(0, CAPSULE_HEIGHT, 0),
 5
);


// Cria a cápsula visual (debug)
const capsuleMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00, wireframe: true });

const capsuleGroup = new THREE.Group(); // Para agrupar cilindro e esferas
capsuleGroup.visible = false;
scene.add(capsuleGroup);

const capsuleCylinder = new THREE.Mesh(
  new THREE.CylinderGeometry(CAPSULE_RADIUS, CAPSULE_RADIUS, CAPSULE_HEIGHT, 8),
  capsuleMaterial
);
capsuleCylinder.rotation.y = Math.PI / 2;
capsuleGroup.add(capsuleCylinder);

const capsuleTop = new THREE.Mesh(
  new THREE.SphereGeometry(CAPSULE_RADIUS, 8, 8),
  capsuleMaterial
);
capsuleTop.position.y = CAPSULE_HEIGHT / 2;
capsuleGroup.add(capsuleTop);

const capsuleBottom = new THREE.Mesh(
  new THREE.SphereGeometry(CAPSULE_RADIUS, 8, 8),
  capsuleMaterial
);
capsuleBottom.position.y = -CAPSULE_HEIGHT / 2;
capsuleGroup.add(capsuleBottom);


helper.visible = false;
helper.material.depthTest = false;
helper.material.transparent = true;
helper.material.opacity = 1;
helper.material.color.set(0xff0000);
scene.add(helper);

let playerVelocity = new THREE.Vector3();
let playerOnFloor = false;
let isSceneReady = false;
const loader = new GLTFLoader();
loader.load(
  sceneModelPath,
  function (glb) {
    console.log("Animações disponíveis:", glb.animations.map(a => a.name));
    if (progressCell) progressCell.innerText = '100%';

    glb.scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
 


      if (child.name === "Gus") {
        character.instance = child;

         playerCollider.start
        .copy(child.position)
        .add(new THREE.Vector3(0, CAPSULE_RADIUS, 0));
        playerCollider.end
        .copy(child.position)
        .add(new THREE.Vector3(0, CAPSULE_HEIGHT ,0 ));
       }
      if (child.name === "Walls1") {
        colliderOctree.fromGraphNode(child);
        helper.update();
        console.log("Octree de piso criada a partir de:", child);
      }
      if (child.name === "Walls2") {
        colliderOctree.fromGraphNode(child);
        helper.update();
        console.log("Octree de piso criada a partir de:", child);
      }
      if (child.name === "Floor" ) {
        colliderOctree.fromGraphNode(child);
        helper.update();
        console.log("Octree de piso criada a partir de:", child);
      } 
      if (child.name === "Floor2" ) {
        colliderOctree.fromGraphNode(child);
        helper.update();
        console.log("Octree de piso2 criada a partir de:", child);
      } 
      if (child.name === "Collision" ) {
        colliderOctree.fromGraphNode(child);
        collisionObject = child;
        collisionObject.visible = false;
        helper.update();
        console.log("Octree de collision criada a partir de:", child);
      } 

      if (child.name === "Teto") {
        tetoObject = child;
        tetoObject.visible = false; // Hide it initially
        console.log("Objeto 'Teto' encontrado e escondido por padrão.");
      } else {
        console.log("Objeto 'Teto' não encontrado");
      }

      if (child.name === "screen" && child.isMesh) {
        
      const textureLoader = new THREE.TextureLoader();

      const baseMap = textureLoader.load('src/model/textures/Baked_ImacScreen.png');
      baseMap.flipY = false;      
      const emissiveMap = textureLoader.load('src/model/textures/Baked_ImacScreen_EM.png'); // partes que brilham
      emissiveMap.flipY = false; 
      const screenMaterial = new THREE.MeshStandardMaterial({
        map: baseMap,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: emissiveMap,
        emissiveIntensity: 0
      });

      child.material = screenMaterial;
      screenMesh = child;
    } else {
        console.log("Objeto 'Screen' não encontrado");
    }
    });



    if (glb.animations.length > 0) {
      mixer = new THREE.AnimationMixer(glb.scene);
      ["Idle", "Andando", "Correndo"].forEach((anim) => {
        const clip = THREE.AnimationClip.findByName(glb.animations, anim);
        if (clip) {
          actions[anim] = mixer.clipAction(clip);
          actions[anim].setEffectiveWeight(1);
          actions[anim].setEffectiveTimeScale(1);
          actions[anim].loop = THREE.LoopRepeat;
        } else {
          console.warn(`Animação '${anim}' não encontrada.`);
        }
      });

      if (actions["Idle"]) {
        actions["Idle"].play();
        character.currentAction = actions["Idle"];
       
        character.instance.rotation.x = Math.PI/1.9;
      }
    }

    scene.add(glb.scene);
    scene.scale.set(1, 1, 1)

    // --- LOADING SCREEN --- Hide the loading screen now that everything is ready
    loadingScreen.classList.add('hidden');
    setTimeout(() => {
      loadingScreen.style.display = "none";
    }, 1500); // Match transition time in CSS

    // We can also bring the CSS3D renderer to the front now
    cssRenderer.domElement.style.zIndex = 0;

    isSceneReady = true;
   },
    // 2. onProgress Callback (while the model is loading)
   function (xhr) {
    const percentComplete = Math.floor((xhr.loaded / xhr.total) * 100);
    if (progressCell) progressCell.innerText = `${percentComplete}%`;
    progressBar.style.width = percentComplete + '%';
    console.log(percentComplete.toFixed(2) + '% loaded');
   },
   // 3. onError Callback (if something goes wrong)
   function (error) {
    console.error('An error occurred while loading the model:', error);
    // You could display an error message on the loading screen here
   }
);





// Caixa de colisão
const collisionBox = new THREE.Mesh(
  new THREE.BoxGeometry(21, 15, 18),
  new THREE.MeshBasicMaterial({ color: 0xff0000, wireframe: true })
);
collisionBox.position.set(60, 50, -35);
collisionBox.visible = false;
scene.add(collisionBox);

 
const collisionBoxBounding = new THREE.Box3().setFromObject(collisionBox);

function onCharacterEnterCollisionBox() {
  console.log("🚀 Personagem entrou na área de colisão!");
}

function checkCollision() {
  if (!character.instance) return;

  const characterBounding = new THREE.Box3().setFromObject(character.instance);

  collisionBoxBounding.setFromObject(collisionBox); // <-- Mantido atualizado

  if (characterBounding.intersectsBox(collisionBoxBounding)) {
    if (!isCharacterInCollision) {
      onCharacterEnterCollisionBox();
      isCharacterInCollision = true;
    }
  } else {
    isCharacterInCollision = false;
  }
}

const sun = new THREE.DirectionalLight(0xffffff, 5);
sun.castShadow = true;
sun.position.set(0, 500, 0);
sun.shadow.bias = -0.0001; // Corrige shadow acne
sun.shadow.mapSize.width = 4096;
sun.shadow.mapSize.height = 4096;
sun.shadow.camera.near = 100;
sun.shadow.camera.far = 600;
sun.shadow.camera.left = -200;
sun.shadow.camera.right = 200;
sun.shadow.camera.top = 200;
sun.shadow.camera.bottom = -200;
scene.add(sun);

 

const light2 = new THREE.AmbientLight( 0x404040, 30 ); // soft white light
scene.add( light2 );

const aspect = sizes.width / sizes.height;
const camera = new THREE.OrthographicCamera(
  -aspect * 50,
  aspect * 50,
  50,
  -50,
  1,
  1000
);
camera.zoom = 1;
camera.updateProjectionMatrix();
camera.position.set(-299, 363, -223);


 

const cameraOffset = new THREE.Vector3(-299, 363, -223);
const alternateCamera = new THREE.PerspectiveCamera(75, sizes.width / sizes.height, 0.1, 500);
alternateCamera.position.set(59.15, 53.4, -35.5);
alternateCamera.rotation.set(0, Math.PI, 0);


// --- Animation variables for the alternate camera ---
const alternateCameraEndPosition = new THREE.Vector3(59.15, 53.4, -35.5);
// Start the animation from further back on the Z-axis for a "dolly-in" effect
const alternateCameraStartPosition = new THREE.Vector3(59.15, 53.4, -37.5); 
let isAnimatingCameraIn = false;

// We'll set the camera's final position and rotation here, but the animation will override the position temporarily.
alternateCamera.position.copy(alternateCameraEndPosition);
alternateCamera.rotation.set(0, Math.PI, 0);
 

let isAlternateCameraActive = false;
let isCharacterInCollision = false;
let isCharacterMovementEnabled = true;

function switchToAlternateCamera() {
  isAlternateCameraActive = true;
  isCharacterMovementEnabled = false;
  tetoObject.visible = true;

  // --- TRIGGER THE ANIMATION ---
  // Set the camera to its starting position
  alternateCamera.position.copy(alternateCameraStartPosition);

  // Set the iframe to its starting scale
  cssObject.scale.copy(iframeStartScale); 


  // Set the flag to true so the animate() loop can take over
  isAnimatingCameraIn = true; 

  if (character.instance) character.instance.visible = false;
  // cssObject.visible = true;
    setTimeout(() => {
    if (screenMesh && screenMesh.material) {
      screenMesh.material.emissiveIntensity = -1; // ou o valor que desejar
      console.log("💡 Emissão da tela ativada!");
    }
  }, 1000);

  console.log("📷 Alternando para a câmera alternativa!");
}

function switchToMainCamera() {
  // --- CANCEL ANY ONGOING ANIMATION ---
  isAnimatingCameraIn = false;

  isAlternateCameraActive = false;
  isCharacterMovementEnabled = true;
  tetoObject.visible = false;
  if (character.instance) character.instance.visible = true;

  // Trigger turn off effect
  tvWrapper.classList.remove('on');
  tvWrapper.classList.add('off');

  // Wait for animation to complete before hiding
  setTimeout(() => {
    cssObject.visible = false;
  }, 300); // Match transition time in CSS
   
  if (screenMesh && screenMesh.material) {
      screenMesh.material.emissiveIntensity = 0; // ou o valor que desejar
      console.log("💡 Emissão da tela desativada!");
  }

  console.log("📷 Retornando para a câmera principal!");
}

const controls = new OrbitControls(camera, canvas);
controls.update();

function switchAnimation(newAction) {
  if (!newAction || character.currentAction === newAction) return;
  character.currentAction?.fadeOut(0.2);
  newAction.reset().fadeIn(0.2).play();
  character.currentAction = newAction;
}

let activeMoveKey = null;
let previousMoveKey = null;

function onKeyDown(event) {
  const key = event.key.toLowerCase();

  // 🚫 Block "E" if already in alternate camera mode
  if (key === "e") {
    if (!isAlternateCameraActive && isCharacterInCollision) {
      switchToAlternateCamera();
    }
    return; // Always return after handling "E"
  }

  if (key === "escape") {
    switchToMainCamera();
  }

  if (key === "shift") {
    keys[key] = true;
    return;
  }

  const moveKeys = ["w", "s", "a", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"];
  if (moveKeys.includes(key)) {
    if (activeMoveKey && activeMoveKey !== key) {
      previousMoveKey = activeMoveKey;
    }
    activeMoveKey = key;
    keys[key] = true;
  }
}

function playerCollisions() {
  const result = colliderOctree.capsuleIntersect(playerCollider);
  //console.log('Colisão:', result); // <- Deve mostrar info ao colidir
  playerOnFloor = false;

if (result) {
    playerOnFloor = result.normal.y > 0;

    // Corrige a posição do personagem
    playerCollider.translate(result.normal.multiplyScalar(result.depth));
    
    
  }
}

function updatePlayer() {
  if(!character.instance || !isSceneReady) return;
  //console.log('Char Y:', character.instance.position.y, 'PlayerOnFloor:', playerOnFloor, 'Vel Y:', playerVelocity.y);

    

  // Aplicar a gravidade
    if (!playerOnFloor) {
        playerVelocity.y -= GRAVITY * 0.035;
    } else if (playerVelocity.y < 0) { // Se estiver no chão e ainda caindo, zere a velocidade vertical
        playerVelocity.y = 0;
    }

    
  
  // Aplicar movimento acumulado
  const deltaPosition = playerVelocity.clone().multiplyScalar(2);
  playerCollider.translate(deltaPosition);

  playerCollisions();

  character.instance.position.copy(playerCollider.start);
  character.instance.position.y -= CAPSULE_RADIUS;

  // Sincroniza a cápsula visual com o collider
  capsuleGroup.position.copy(
  playerCollider.start.clone().add(playerCollider.end).multiplyScalar(0.5)
);
}

function onKeyUp(event) {
  const key = event.key.toLowerCase();
  delete keys[key];

  if (key === "shift") return;

  if (key === activeMoveKey) {
    activeMoveKey = null;
    if (previousMoveKey && keys[previousMoveKey]) {
      activeMoveKey = previousMoveKey;
      previousMoveKey = null;
    } else {
      switchAnimation(actions["Idle"]);
    }
  }

  if (!Object.keys(keys).some(k => ["w", "s", "a", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k))) {
    activeMoveKey = null;
    previousMoveKey = null;
    switchAnimation(actions["Idle"]);
  }
}

// Adicione estas variáveis globais (ou declare-as no escopo apropriado)
let targetQuaternion = new THREE.Quaternion(); // Quaternion alvo
let previousQuaternion = new THREE.Quaternion(); // Quaternion anterior (para começar a interpolação do ponto certo)
let rotationSpeed = 0.1; // Ajuste este valor para controlar a velocidade da rotação (0.0 a 1.0)

function updateCharacterMovement(deltaTime) {
  if (!character.instance || !mixer || !isCharacterMovementEnabled) return;

  let moving = false;
  let isRunning = keys["shift"];
  let speed = character.moveSpeed * (isRunning ? 3 : 1) * deltaTime;

  let direction = new THREE.Vector3(0, 0, 0);

  // Salva a rotação atual do personagem como o quaternion anterior
  previousQuaternion.copy(character.instance.quaternion);

  // Calcula a rotação alvo em ângulos Euler e depois converte para Quaternion
  let targetEulerZ = 0; // Inicializa com um valor padrão

  switch (activeMoveKey) {
    case "w":
    case "arrowup":
      direction.z += 1;
      character.instance.rotation.z = 0;
      moving = true;
      break;
    case "s":
    case "arrowdown":
      direction.z -= 1;
      character.instance.rotation.z = Math.PI;
      moving = true;
      break;
    case "a":
    case "arrowleft":
      direction.x += 1;
      character.instance.rotation.z = -Math.PI / 2;
      moving = true;
      break;
    case "d":
    case "arrowright":
      direction.x -= 1;
      character.instance.rotation.z = Math.PI / 2;
      moving = true;
      break;
  }

  if (moving) {
    switchAnimation(isRunning ? actions["Correndo"] : actions["Andando"]);
    const horizontalVelocity = direction.normalize().multiplyScalar(speed);
    playerVelocity.x = horizontalVelocity.x;
    playerVelocity.z = horizontalVelocity.z;
   
    
    
    const result = colliderOctree.capsuleIntersect(playerCollider);
    if (result) {
      playerCollider.translate(result.normal.multiplyScalar(0));
    }

    character.instance.position.copy(playerCollider.start);
      character.instance.position.y -= CAPSULE_RADIUS;
  } else {
      playerVelocity.x = 0;
      playerVelocity.z = 0;
      switchAnimation(actions["Idle"]);
  }

   
}

window.addEventListener("resize", () => {
  sizes.width = window.innerWidth;
  sizes.height = window.innerHeight;
  const aspect = sizes.width / sizes.height;
  camera.left = -aspect * 50;
  camera.right = aspect * 50;
  camera.top = 50;
  camera.bottom = -50;
  alternateCamera.aspect = sizes.width / sizes.height;
  alternateCamera.updateProjectionMatrix();
  camera.updateProjectionMatrix();
  renderer.setSize(sizes.width, sizes.height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  cssRenderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);

const clock = new THREE.Clock();

function animate() {
 requestAnimationFrame(animate); 
  
  const deltaTime = clock.getDelta();

    // --- ADD THIS NEW ANIMATION BLOCK ---
  if (isAnimatingCameraIn) {
    // Smoothly interpolate the camera's position towards the end position
    // The third argument (0.05) controls the speed of the easing. Lower is slower.
    alternateCamera.position.lerp(alternateCameraEndPosition, 0.05);

    // Smoothly interpolate the iframe's scale
    cssObject.scale.lerp(iframeEndScale, 0.05);

    // Check if the animation is close enough to the end to stop it
    if (alternateCamera.position.distanceTo(alternateCameraEndPosition) < 0.01) {
      // Snap to the final position to ensure it's exact
      alternateCamera.position.copy(alternateCameraEndPosition);

      // Snap the scale to its final value as well
      cssObject.scale.copy(iframeEndScale);

      isAnimatingCameraIn = false; // Stop the animation
      console.log("Animação da câmera concluída.");

        // Aguarda 500ms antes de mostrar o iframe
        setTimeout(() => {
          cssObject.visible = true;
          tvWrapper.classList.remove('off');
          tvWrapper.classList.add('on');
          console.log("🎬 iframe agora visível");
        }, 300); // tempo em milissegundos (pode ajustar)
    }
  }
  // --- END OF NEW BLOCK ---
  
  // Only run game logic if the scene is ready
  if (isSceneReady) {
    updateCharacterMovement(deltaTime);
    updatePlayer(deltaTime);
    checkCollision();

    if (mixer) mixer.update(deltaTime);

    // Camera follow logic
    if (character.instance && !isAlternateCameraActive) {
      const targetCameraPosition = character.instance.position.clone().add(cameraOffset);
      camera.position.lerp(targetCameraPosition, 0.1); // Smooth camera follow
      camera.lookAt(character.instance.position);
    }
  }

  // Always render the scene
  const activeCam = isAlternateCameraActive ? alternateCamera : camera;
  renderer.render(scene, activeCam);
  if(isAlternateCameraActive) {
    cssRenderer.render(scene, activeCam);
  }
}

animate();
