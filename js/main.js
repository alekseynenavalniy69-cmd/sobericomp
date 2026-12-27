import * as THREE from "three";
import { createTeleport } from "./teleport.js";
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

import {
    createControls
} from "./controls.js";

import {
    createInteraction
} from "./interaction.js";

import {
    createWorkstation
} from "./workstation.js";

import {
    createAssemblyCamera
} from "./assemblyCamera.js";

import {
    createAssembly
} from "./assembly.js";


console.log("🚀 Инициализация СобериКомп v0.4.1");
const xrRig = new THREE.Group();
scene.add(xrRig);

// ДОБАВЬ ЭТУ СТРОКУ:
const teleport = createTeleport(scene, renderer, xrRig, camera);


const scene = new THREE.Scene();

scene.background = new THREE.Color(0x172332);

scene.fog = new THREE.Fog(
    0x172332,
    10,
    28
);


// ===============================
// ОСНОВНАЯ КАМЕРА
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

renderer.outputColorSpace =
    THREE.SRGBColorSpace;

renderer.toneMapping =
    THREE.ACESFilmicToneMapping;

renderer.toneMappingExposure = 1.2;

renderer.xr.enabled = true;

document
    .getElementById("app")
    .appendChild(renderer.domElement);

console.log("✅ Рендерер создан");


// ===============================
// ОКРУЖЕНИЕ
// ===============================

createLighting(scene);

const obstacles = createRoom(scene);

const components = createComponents(scene);

console.log("✅ Комната создана");

console.log(
    "✅ Количество комплектующих:",
    components.length
);


// ===============================
// УПРАВЛЕНИЕ
// ===============================

const desktop = createControls(
    camera,
    renderer,
    obstacles
);

console.log("✅ Управление создано");


// ===============================
// ВЗАИМОДЕЙСТВИЕ С ПРЕДМЕТАМИ
// ===============================

const interaction = createInteraction(
    camera,
    renderer,
    components,
    desktop
);

console.log("✅ Взаимодействие создано");


// ===============================
// РАБОЧАЯ СТАНЦИЯ
// ===============================

const workstation = createWorkstation(
    scene,
    interaction
);

console.log("✅ Рабочая станция создана");


// ===============================
// КАМЕРА СБОРКИ
// ===============================

const assemblyCamera =
    createAssemblyCamera(renderer);

console.log("✅ Камера сборки создана");


// ===============================
// МИНИ-ИГРА СО СБОРКОЙ
// ===============================

const assembly = createAssembly(
    scene,
    camera,
    renderer,
    desktop,
    interaction,
    workstation,
    assemblyCamera
);

console.log("✅ Система сборки создана");


// ===============================
// WEBXR
// ===============================

const vrButton = VRButton.createButton(
    renderer
);

document.body.appendChild(vrButton);

const menu = document.getElementById("menu");

const hud = document.getElementById("hud");

const desktopPosition =
    new THREE.Vector3();

const desktopQuaternion =
    new THREE.Quaternion();

const xrRig = new THREE.Group();

scene.add(xrRig);

renderer.xr.addEventListener("sessionstart", () => {
    // 1. Сохраняем положение камеры на ПК
    desktopPosition.copy(camera.position);
    desktopQuaternion.copy(camera.quaternion);

    // 2. Освобождаем курсор мыши и скрываем десктопный интерфейс
    if (desktop.controls.isLocked) {
        desktop.controls.unlock();
    }
    if (interaction.isInspecting()) {
        interaction.stopInspection(false);
    }
    menu.classList.add("hidden");
    hud.classList.add("hidden");

    // 3. Выставляем риг в точку спавна (пол = 0)
    xrRig.position.set(
        CONFIG.player.spawn.x,
        0,
        CONFIG.player.spawn.z
    );
    xrRig.rotation.set(0, 0, 0);

    // 4. Привязываем камеру к VR-ригу
    xrRig.add(camera);
    camera.position.set(0, 0, 0);
    camera.quaternion.identity();

    // 5. Включаем точки телепортации
    if (typeof teleport !== "undefined" && teleport.onSessionStart) {
        teleport.onSessionStart();
    }

    console.log("🥽 VR-режим активирован");
});


renderer.xr.addEventListener("sessionend", () => {
    // 1. Возвращаем камеру обратно в корень сцены
    scene.add(camera);
    camera.position.copy(desktopPosition);
    camera.quaternion.copy(desktopQuaternion);

    // 2. Если в VR оставался открыт осмотр — закрываем его
    if (interaction.isInspecting()) {
        interaction.stopInspection(false);
    }

    // 3. Прячем точки телепортации
    if (typeof teleport !== "undefined" && teleport.onSessionEnd) {
        teleport.onSessionEnd();
    }

    // 4. Возвращаем стартовое меню на монитор
    menu.classList.remove("hidden");
    hud.classList.add("hidden");

    console.log("🖥️ Возврат в Desktop");
});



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
// WEBXR КОНТРОЛЛЕРЫ И ЛУЧИ
// ===============================
const controller1 = renderer.xr.getController(0);
const controller2 = renderer.xr.getController(1);
xrRig.add(controller1);
xrRig.add(controller2);

// Визуальный луч из контроллера
function buildControllerRay() {
    const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -1)
    ]);
    const material = new THREE.LineBasicMaterial({
        color: 0x00d9ff,
        transparent: true,
        opacity: 0.6
    });
    const line = new THREE.Line(geometry, material);
    line.name = "ray";
    line.scale.z = 3; // Длина луча 3 метра
    return line;
}

controller1.add(buildControllerRay());
controller2.add(buildControllerRay());

// Передаём контроллеры во взаимодействие
interaction.setupXR(controller1, controller2);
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

    // 1. Передвижение персонажа

    if (!interaction.isInspecting()) {

        desktop.update(delta);
    }

    // 2. Анимация экспонатов

    animateComponents(
        components,
        time,
        delta
    );

    // 3. Взаимодействие с комплектующими

    interaction.update(delta);

    // 4. Обновление монитора

    workstation.update();

    // 5. Обновление камеры сборки

    assemblyCamera.update(delta);

    // 6. Обновление мини-игры

    assembly.update();

    // 7. Выбор активной камеры

    const useAssemblyCamera =
        assemblyCamera.isActive() &&
        !renderer.xr.isPresenting;

    // 8. Отрисовка сцены

    if (useAssemblyCamera) {

        // Режим сборки — вид сверху

        renderer.render(
            scene,
            assemblyCamera.camera
        );

    } else {

        // Обычный режим — вид от первого лица

        renderer.render(
            scene,
            camera
        );

        // Предмет в руках при осмотре

        interaction.render();
    }
}


// ===============================
// ЗАПУСК ПРИЛОЖЕНИЯ
// ===============================

renderer.setAnimationLoop(animate);

console.log("✅ СобериКомп v0.4.1 загружен");


// ===============================
// РЕЖИМ РАЗРАБОТЧИКА
// ===============================

const debugMode = new URLSearchParams(
    window.location.search
).get("debug") === "1";


if (debugMode) {

    console.log(
        "🛠 Режим разработчика активирован"
    );

    const debugLabel =
        document.createElement("div");

    debugLabel.textContent =
        "DEV MODE | F2 — СБОРКА";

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


    // Доступ к объектам игры
    // через консоль браузера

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

        THREE
    };


    // Горячие клавиши разработчика

    window.addEventListener("keydown", event => {

        if (event.repeat) return;

        if (renderer.xr.isPresenting) return;

        if (interaction.isInspecting()) return;


        // F2 — запуск сборки

        if (event.code === "F2") {

            event.preventDefault();

            assembly.startAssembly();

            console.log(
                "🛠 Сборка запущена"
            );
        }


        // F3 — информация о состоянии игры

        if (event.code === "F3") {

            event.preventDefault();

            console.table({

                "Сборка активна":
                    assembly.isActive(),

                "Камера сверху":
                    assemblyCamera.isActive(),

                "Режим сборки":
                    desktop.isAssemblyMode(),

                "Пауза":
                    desktop.isPaused(),

                "Изучено деталей":
                    interaction.getStudiedCount(),

                "Установлено деталей":
                    assembly.getInstalledCount(),

                "Ошибки":
                    assembly.getErrors(),

                "Подсказки":
                    assembly.getHints(),

                "Оценка":
                    assembly.getScore(),

                "Сборка завершена":
                    assembly.isCompleted()
            });

            console.log(
                "Текущий этап:",
                assembly.getCurrentStep()
            );
        }
    });
}
