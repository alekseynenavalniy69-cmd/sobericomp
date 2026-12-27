import * as THREE from "three";
import { VRButton } from "three/addons/webxr/VRButton.js";
import { CONFIG } from "./config.js";
import { createRoom, createLighting } from "./room.js";
import { createComponents, animateComponents } from "./components.js";
import { createControls } from "./controls.js";
import { createInteraction } from "./interaction.js";
import { createWorkstation } from "./workstation.js";
import { createAssemblyCamera } from "./assemblyCamera.js";
import { createAssembly } from "./assembly.js";
import { createTeleport } from "./teleport.js";

console.log("🚀 Инициализация СобериКомп v0.4.1");

// ===============================
// 1. СЦЕНА
// ===============================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x172332);
scene.fog = new THREE.Fog(0x172332, 10, 28);

// ===============================
// 2. ОСНОВНАЯ КАМЕРА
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
console.log("✅ Основная камера создана");

// ===============================
// 3. РЕНДЕРЕР
// ===============================
const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance"
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.xr.enabled = true;
document.getElementById("app").appendChild(renderer.domElement);
console.log("✅ Рендерер создан");

// ===============================
// 4. WEBXR ИГРОК (RIG) И ТЕЛЕПОРТ
// ===============================
const xrRig = new THREE.Group();
scene.add(xrRig);
const teleport = createTeleport(scene, renderer, xrRig, camera);

// ===============================
// 5. ОКРУЖЕНИЕ И СТЕНДЫ
// ===============================
createLighting(scene);
const obstacles = createRoom(scene);
const components = createComponents(scene);
console.log("✅ Комната создана. Количество комплектующих:", components.length);

// ===============================
// 6. УПРАВЛЕНИЕ И ИНТЕРАКТИВ
// ===============================
const desktop = createControls(camera, renderer, obstacles);
const interaction = createInteraction(camera, renderer, components, desktop);
const workstation = createWorkstation(scene, interaction);
const assemblyCamera = createAssemblyCamera(renderer);
const assembly = createAssembly(
    scene,
    camera,
    renderer,
    desktop,
    interaction,
    workstation,
    assemblyCamera
);
console.log("✅ Системы взаимодействия и сборки созданы");

// ===============================
// 7. WEBXR СЕССИЯ И КОНТРОЛЛЕРЫ
// ===============================
const vrButton = VRButton.createButton(renderer);
document.body.appendChild(vrButton);

const menu = document.getElementById("menu");
const hud = document.getElementById("hud");
const desktopPosition = new THREE.Vector3();
const desktopQuaternion = new THREE.Quaternion();

// Контроллеры для XR-рига
const controller1 = renderer.xr.getController(0);
const controller2 = renderer.xr.getController(1);
xrRig.add(controller1);
xrRig.add(controller2);
interaction.setupXR(controller1, controller2);

renderer.xr.addEventListener("sessionstart", () => {
    desktopPosition.copy(camera.position);
    desktopQuaternion.copy(camera.quaternion);

    if (desktop.controls.isLocked) {
        desktop.controls.unlock();
    }
    if (interaction.isInspecting()) {
        interaction.stopInspection(false);
    }

    menu.classList.add("hidden");
    hud.classList.add("hidden");

    xrRig.position.set(CONFIG.player.spawn.x, 0, CONFIG.player.spawn.z);
    xrRig.rotation.set(0, 0, 0);

    xrRig.add(camera);
    camera.position.set(0, 0, 0);
    camera.quaternion.identity();

    teleport.onSessionStart();
    console.log("🥽 VR-режим активирован");
});

renderer.xr.addEventListener("sessionend", () => {
    scene.add(camera);
    camera.position.copy(desktopPosition);
    camera.quaternion.copy(desktopQuaternion);

    if (interaction.isInspecting()) {
        interaction.stopInspection(false);
    }

    teleport.onSessionEnd();
    menu.classList.remove("hidden");
    hud.classList.add("hidden");
    console.log("🖥️ Возврат в Desktop");
});

// ===============================
// 8. РЕСАЙЗ ОКНА
// ===============================
window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// ===============================
// 9. ИГРОВОЙ ЦИКЛ
// ===============================
const clock = new THREE.Clock();

function animate() {
    const delta = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    // 1. Передвижение персонажа на ПК
    if (!interaction.isInspecting()) {
        desktop.update(delta);
    }

    // 2. Анимация экспонатов
    animateComponents(components, time, delta);

    // 3. Взаимодействие с комплектующими
    interaction.update(delta);

    // 4. Обновление точек телепортации
    teleport.update(time);

    // 5. Обновление монитора
    workstation.update();

    // 6. Обновление камеры сборки
    assemblyCamera.update(delta);

    // 7. Обновление мини-игры
    assembly.update();

    // 8. Отрисовка сцены
    const useAssemblyCamera = assemblyCamera.isActive() && !renderer.xr.isPresenting;
    if (useAssemblyCamera) {
        renderer.render(scene, assemblyCamera.camera);
    } else {
        renderer.render(scene, camera);
        interaction.render();
    }
}

// Запуск цикла
renderer.setAnimationLoop(animate);
console.log("✅ СобериКомп v0.4.1 загружен");

// ===============================
// 10. РЕЖИМ РАЗРАБОТЧИКА (DEBUG)
// ===============================
const debugMode = new URLSearchParams(window.location.search).get("debug") === "1";
if (debugMode) {
    console.log("🛠 Режим разработчика активирован");
    const debugLabel = document.createElement("div");
    debugLabel.textContent = "DEV MODE | F2 — СБОРКА";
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

    window.game = {
        scene,
        camera,
        renderer,
        desktop,
        interaction,
        workstation,
        assembly,
        assemblyCamera,
        components,
        obstacles,
        teleport,
        THREE
    };

    window.addEventListener("keydown", event => {
        if (event.repeat || renderer.xr.isPresenting || interaction.isInspecting()) return;

        if (event.code === "F2") {
            event.preventDefault();
            assembly.startAssembly();
            console.log("🛠 Сборка запущена");
        }

        if (event.code === "F3") {
            event.preventDefault();
            console.table({
                "Сборка активна": assembly.isActive(),
                "Камера сверху": assemblyCamera.isActive(),
                "Режим сборки": desktop.isAssemblyMode(),
                "Пауза": desktop.isPaused(),
                "Изучено деталей": interaction.getStudiedCount(),
                "Установлено деталей": assembly.getInstalledCount(),
                "Ошибки": assembly.getErrors(),
                "Подсказки": assembly.getHints(),
                "Оценка": assembly.getScore(),
                "Сборка завершена": assembly.isCompleted()
            });
            console.log("Текущий этап:", assembly.getCurrentStep());
        }
    });
}
