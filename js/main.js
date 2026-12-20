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
    scene,
    camera,
    renderer,
    desktop,
    interaction,
    workstation
);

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

    // Передвижение доступно только тогда,
    // когда игрок не осматривает предмет.

    if (!interaction.isInspecting()) {

        desktop.update(delta);
    }

    // Анимация комплектующих на стендах.

    animateComponents(
        components,
        time,
        delta
    );

    // Проверка наведения и осмотра.

    interaction.update(delta);
// Обновляем экран монитора

workstation.update();

// Обновляем мини-игру

assembly.update();
    // Отрисовываем лабораторию.

    renderer.render(scene, camera);

    // Поверх лаборатории отрисовываем
    // предмет, находящийся в руках.

    interaction.render();
}

  
renderer.setAnimationLoop(animate);

console.log("СобериКомп v0.3 загружен");
