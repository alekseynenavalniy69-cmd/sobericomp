import {
    createAssemblyCamera
} from "./assemblyCamera.js";
import {
    createWorkstation
} from "./workstation.js";

import {
    createAssembly
} from "./assembly.js";
import * as THREE from "three";
import {
    createInteraction
} from "./interaction.js";
import {
    VRButton
} from "three/addons/webxr/VRButton.js";

import { CONFIG } from "./config.js";

import {
    createRoom,
    createLighting
} from "./room.js";

import {
    createComponents,
    animateComponents
} from "./components.js";

import { createControls } from "./controls.js";

// ===============================
// СЦЕНА
// ===============================

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x172332);

scene.fog = new THREE.Fog(
    0x172332,
    10,
    28
);

// ===============================
// КАМЕРА
// ===============================

const camera = new THREE.PerspectiveCamera(
    70,
    window.innerWidth / window.innerHeight,
    0.02,
    100
);

camera.position.set(
    CONFIG.player.spawn.x,
    CONFIG.player.height,
    CONFIG.player.spawn.z
);

scene.add(camera);

// ===============================
// РЕНДЕРЕР
// ===============================

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance"
});

renderer.setSize(
    window.innerWidth,
    window.innerHeight
);

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 1.5)
);

renderer.outputColorSpace = THREE.SRGBColorSpace;

renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

renderer.xr.enabled = true;

document
    .getElementById("app")
    .appendChild(renderer.domElement);

// ===============================
// ОКРУЖЕНИЕ
// ===============================

createLighting(scene);

const obstacles = createRoom(scene);

const components = createComponents(scene);

// ===============================
// УПРАВЛЕНИЕ
// ===============================

const desktop = createControls(
    camera,
    renderer,
    obstacles
);
// ===============================
// ВЗАИМОДЕЙСТВИЕ С ПРЕДМЕТАМИ
// ===============================

const interaction = createInteraction(
    camera,
    renderer,
    components,
    desktop
);
// ===============================
// WEBXR
// ===============================
// ===============================
// РАБОЧАЯ СТАНЦИЯ
// ===============================

const workstation = createWorkstation(
    scene,
    interaction
);

// ===============================
// МИНИ-ИГРА СО СБОРКОЙ
// ===============================

const assembly = createAssembly(

console.log("✅ Рабочая станция создана");

console.log("✅ Система сборки создана");
const vrButton = VRButton.createButton(renderer);

document.body.appendChild(vrButton);

const menu = document.getElementById("menu");
const hud = document.getElementById("hud");

const desktopPosition = new THREE.Vector3();
const desktopQuaternion = new THREE.Quaternion();

const xrRig = new THREE.Group();

scene.add(xrRig);

renderer.xr.addEventListener("sessionstart", () => {

    desktopPosition.copy(camera.position);
    desktopQuaternion.copy(camera.quaternion);

    if (desktop.controls.isLocked) {
        desktop.controls.unlock();
    }

    menu.classList.add("hidden");
    hud.classList.add("hidden");

    xrRig.position.set(
        CONFIG.player.spawn.x,
        0,
        CONFIG.player.spawn.z
    );

    xrRig.add(camera);

    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
});

renderer.xr.addEventListener("sessionend", () => {

    scene.add(camera);

    camera.position.copy(desktopPosition);
    camera.quaternion.copy(desktopQuaternion);

    menu.classList.remove("hidden");
    hud.classList.add("hidden");
});

// ===============================
// ИЗМЕНЕНИЕ РАЗМЕРА ОКНА
// ===============================

window.addEventListener("resize", () => {

    camera.aspect =
        window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );
});

// ===============================
// ИГРОВОЙ ЦИКЛ
// ===============================

const clock = new THREE.Clock();

function animate() {

    const delta = Math.min(
        clock.getDelta(),
        0.05
    );

    const time = clock.elapsedTime;

    // Передвижение игрока

    if (!interaction.isInspecting()) {

        desktop.update(delta);
    }

    // Вращение экспонатов

    animateComponents(
        components,
        time,
        delta
    );

    // Обновление взаимодействий

    interaction.update(delta);

    workstation.update();

    assemblyCamera.update(delta);

    assembly.update();

    // Выбор камеры

    const useAssemblyCamera =
        assemblyCamera.isActive() &&
        !renderer.xr.isPresenting;

    if (useAssemblyCamera) {

        renderer.render(
            scene,
            assemblyCamera.camera
        );

    } else {

        renderer.render(
            scene,
            camera
        );

        interaction.render();
    }
}

  
renderer.setAnimationLoop(animate);

console.log("СобериКомп v0.3 загружен");
// ===============================
// РЕЖИМ РАЗРАБОТЧИКА
// ===============================

const debugMode = new URLSearchParams(
    window.location.search
).get("debug") === "1";

if (debugMode) {

    console.log("🛠 Режим разработчика активирован");

    const debugLabel = document.createElement("div");

    debugLabel.textContent =
        "DEV MODE | F2 — НАЧАТЬ СБОРКУ";

    debugLabel.style.cssText = `
        position: fixed;

        bottom: 15px;
        right: 20px;

        padding: 10px 15px;

        background: rgba(0,0,0,0.8);

        color: #ffce54;

        font-family: monospace;

        font-size: 13px;

        border: 1px solid #ffce54;

        border-radius: 6px;

        z-index: 1000;

        pointer-events: none;
    `;

    document.body.appendChild(debugLabel);

    window.addEventListener("keydown", event => {

        if (event.repeat) return;

        if (event.code !== "F2") return;

        if (renderer.xr.isPresenting) return;

        if (interaction.isInspecting()) return;

        event.preventDefault();

        assembly.startAssembly();

        // Перемещаем игрока перед столом

        camera.position.set(
            0,
            CONFIG.player.height,
            1.55
        );

        camera.lookAt(
            0,
            0.95,
            0.15
        );

        console.log(
            "🛠 Сборка запущена принудительно"
        );
    });
}
