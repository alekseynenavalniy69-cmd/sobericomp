import * as THREE from "three";

import {
    PointerLockControls
} from "three/addons/controls/PointerLockControls.js";

import { CONFIG } from "./config.js";


export function createControls(
    camera,
    renderer,
    obstacles
) {

    const controls = new PointerLockControls(
        camera,
        renderer.domElement
    );

    const keys = {};

    let assemblyMode = false;

    let paused = false;

    const menu = document.getElementById("menu");

    const hud = document.getElementById("hud");

    const startButton = document.getElementById(
        "start-button"
    );

    // =====================================
    // ОЧИСТКА НАЖАТЫХ КЛАВИШ
    // =====================================

    function clearKeys() {

        Object.keys(keys).forEach(key => {

            keys[key] = false;
        });
    }

    // =====================================
    // СТАРТ / ПРОДОЛЖЕНИЕ
    // =====================================

    startButton.addEventListener("click", () => {

        if (renderer.xr.isPresenting) return;

        if (assemblyMode) {

            paused = false;

            menu.classList.add("hidden");

            hud.classList.remove("hidden");

            return;
        }

        controls.lock();
    });

    // =====================================
    // ЗАХВАТ КУРСОРА
    // =====================================

    controls.addEventListener("lock", () => {

        paused = false;

        menu.classList.add("hidden");

        hud.classList.remove("hidden");
    });

    // =====================================
    // ОСВОБОЖДЕНИЕ КУРСОРА
    // =====================================

    controls.addEventListener("unlock", () => {

        clearKeys();

        if (assemblyMode) return;

        if (renderer.xr.isPresenting) return;

        paused = true;

        menu.classList.remove("hidden");

        hud.classList.add("hidden");

        startButton.textContent = "ПРОДОЛЖИТЬ";
    });

    // =====================================
    // ПЕРЕХОД В РЕЖИМ СБОРКИ
    // =====================================

    function enterAssembly() {

        assemblyMode = true;

        paused = false;

        clearKeys();

        if (controls.isLocked) {

            controls.unlock();
        }

        menu.classList.add("hidden");

        hud.classList.remove("hidden");

        renderer.domElement.style.cursor = "default";
    }

    // =====================================
    // ВЫХОД ИЗ СБОРКИ
    // =====================================

    function exitAssembly() {

        assemblyMode = false;

        paused = false;

        clearKeys();

        renderer.domElement.style.cursor = "";

        controls.lock();
    }

    // =====================================
    // КЛАВИАТУРА
    // =====================================

    window.addEventListener("keydown", event => {

        if (assemblyMode) {

            if (
                event.code === "Escape" &&
                !event.repeat
            ) {

                paused = !paused;

                menu.classList.toggle(
                    "hidden",
                    !paused
                );

                hud.classList.toggle(
                    "hidden",
                    paused
                );

                startButton.textContent =
                    "ПРОДОЛЖИТЬ";
            }

            return;
        }

        keys[event.code] = true;
    });

    window.addEventListener("keyup", event => {

        keys[event.code] = false;
    });

    window.addEventListener("blur", clearKeys);

    // =====================================
    // КОЛЛИЗИИ
    // =====================================

    function canMove(x, z) {

        const radius = CONFIG.player.radius;

        const maxX =
            CONFIG.room.width / 2 - radius;

        const maxZ =
            CONFIG.room.depth / 2 - radius;

        if (Math.abs(x) > maxX) return false;

        if (Math.abs(z) > maxZ) return false;

        for (const obstacle of obstacles) {

            const halfWidth =
                obstacle.width / 2 + radius;

            const halfDepth =
                obstacle.depth / 2 + radius;

            if (
                Math.abs(x - obstacle.x) < halfWidth &&
                Math.abs(z - obstacle.z) < halfDepth
            ) {

                return false;
            }
        }

        return true;
    }

    // =====================================
    // ПЕРЕДВИЖЕНИЕ
    // =====================================

    const forward = new THREE.Vector3();

    const right = new THREE.Vector3();

    const movement = new THREE.Vector3();

    function update(delta) {

        if (assemblyMode) return;

        if (paused) return;

        if (!controls.isLocked) return;

        if (renderer.xr.isPresenting) return;

        const speed =
            keys.ShiftLeft || keys.ShiftRight
                ? CONFIG.player.sprintSpeed
                : CONFIG.player.speed;

        camera.getWorldDirection(forward);

        forward.y = 0;

        forward.normalize();

        right.crossVectors(
            forward,
            camera.up
        ).normalize();

        movement.set(0, 0, 0);

        if (keys.KeyW) movement.add(forward);

        if (keys.KeyS) movement.sub(forward);

        if (keys.KeyD) movement.add(right);

        if (keys.KeyA) movement.sub(right);

        if (movement.lengthSq() === 0) return;

        movement.normalize();

        movement.multiplyScalar(speed * delta);

        const nextX =
            camera.position.x + movement.x;

        const nextZ =
            camera.position.z + movement.z;

        if (canMove(nextX, camera.position.z)) {

            camera.position.x = nextX;
        }

        if (canMove(camera.position.x, nextZ)) {

            camera.position.z = nextZ;
        }

        camera.position.y =
            CONFIG.player.height;
    }

    return {

        controls,

        update,

        enterAssembly,

        exitAssembly,

        isAssemblyMode() {

            return assemblyMode;
        },

        isPaused() {

            return paused;
        }
    };
}
import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { CONFIG } from "./config.js";

export function createControls(camera, renderer, obstacles) {
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const controls = new PointerLockControls(camera, renderer.domElement);
    const keys = {};
    let assemblyMode = false;
    let paused = false;

    // Переменные для тач-вращения камеры
    let touchStartX = 0;
    let touchStartY = 0;
    let isTouching = false;
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const TOUCH_SENSITIVITY = 0.0035;

    const menu = document.getElementById("menu");
    const hud = document.getElementById("hud");
    const startButton = document.getElementById("start-button");

    function clearKeys() {
        Object.keys(keys).forEach(key => { keys[key] = false; });
    }

    startButton.addEventListener("click", () => {
        if (renderer.xr.isPresenting) return;
        paused = false;
        menu.classList.add("hidden");
        hud.classList.remove("hidden");

        if (!isTouchDevice) {
            controls.lock();
        }
    });

    controls.addEventListener("lock", () => {
        paused = false;
        menu.classList.add("hidden");
        hud.classList.remove("hidden");
    });

    controls.addEventListener("unlock", () => {
        clearKeys();
        if (assemblyMode || renderer.xr.isPresenting || isTouchDevice) return;
        paused = true;
        menu.classList.remove("hidden");
        hud.classList.add("hidden");
        startButton.textContent = "ПРОДОЛЖИТЬ";
    });

    // =====================================
    // СЕНСОРНОЕ УПРАВЛЕНИЕ КАМЕРОЙ
    // =====================================
    window.addEventListener("touchstart", (e) => {
        if (paused || assemblyMode || renderer.xr.isPresenting) return;
        if (e.touches.length === 1) {
            touchStartX = e.touches[0].pageX;
            touchStartY = e.touches[0].pageY;
            isTouching = true;
        }
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
        if (!isTouching || e.touches.length !== 1 || paused) return;

        const touchX = e.touches[0].pageX;
        const touchY = e.touches[0].pageY;
        const deltaX = touchX - touchStartX;
        const deltaY = touchY - touchStartY;
        touchStartX = touchX;
        touchStartY = touchY;

        euler.setFromQuaternion(camera.quaternion);
        euler.y -= deltaX * TOUCH_SENSITIVITY;
        euler.x -= deltaY * TOUCH_SENSITIVITY;
        // Ограничение угла наклона вверх/вниз
        euler.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, euler.x));
        camera.quaternion.setFromEuler(euler);
    }, { passive: true });

    window.addEventListener("touchend", () => {
        isTouching = false;
    });

    function enterAssembly() {
        assemblyMode = true;
        paused = false;
        clearKeys();
        if (controls.isLocked) controls.unlock();
        menu.classList.add("hidden");
        hud.classList.remove("hidden");
        renderer.domElement.style.cursor = "default";
    }

    function exitAssembly() {
        assemblyMode = false;
        paused = false;
        clearKeys();
        renderer.domElement.style.cursor = "";
        if (!isTouchDevice) controls.lock();
    }

    window.addEventListener("keydown", event => {
        if (assemblyMode) {
            if (event.code === "Escape" && !event.repeat) {
                paused = !paused;
                menu.classList.toggle("hidden", !paused);
                hud.classList.toggle("hidden", paused);
                startButton.textContent = "ПРОДОЛЖИТЬ";
            }
            return;
        }
        keys[event.code] = true;
    });
    window.addEventListener("keyup", event => { keys[event.code] = false; });
    window.addEventListener("blur", clearKeys);

    function canMove(x, z) {
        const radius = CONFIG.player.radius;
        const maxX = CONFIG.room.width / 2 - radius;
        const maxZ = CONFIG.room.depth / 2 - radius;
        if (Math.abs(x) > maxX || Math.abs(z) > maxZ) return false;
        for (const obstacle of obstacles) {
            const halfWidth = obstacle.width / 2 + radius;
            const halfDepth = obstacle.depth / 2 + radius;
            if (Math.abs(x - obstacle.x) < halfWidth && Math.abs(z - obstacle.z) < halfDepth) {
                return false;
            }
        }
        return true;
    }

    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const movement = new THREE.Vector3();

    function update(delta) {
        if (assemblyMode || paused || renderer.xr.isPresenting) return;
        if (!isTouchDevice && !controls.isLocked) return;

        const speed = (keys.ShiftLeft || keys.ShiftRight) ? CONFIG.player.sprintSpeed : CONFIG.player.speed;
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        right.crossVectors(forward, camera.up).normalize();
        movement.set(0, 0, 0);

        if (keys.KeyW) movement.add(forward);
        if (keys.KeyS) movement.sub(forward);
        if (keys.KeyD) movement.add(right);
        if (keys.KeyA) movement.sub(right);

        if (movement.lengthSq() === 0) return;
        movement.normalize();
        movement.multiplyScalar(speed * delta);

        const nextX = camera.position.x + movement.x;
        const nextZ = camera.position.z + movement.z;
        if (canMove(nextX, camera.position.z)) camera.position.x = nextX;
        if (canMove(camera.position.x, nextZ)) camera.position.z = nextZ;
        camera.position.y = CONFIG.player.height;
    }

    return {
        controls,
        update,
        enterAssembly,
        exitAssembly,
        isAssemblyMode() { return assemblyMode; },
        isPaused() { return paused; },
        isTouch() { return isTouchDevice; }
    };
}
