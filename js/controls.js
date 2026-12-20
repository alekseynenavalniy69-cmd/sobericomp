import * as THREE from "three";

import {
    PointerLockControls
} from "three/addons/controls/PointerLockControls.js";

import { CONFIG } from "./config.js";

export function createControls(camera, renderer, obstacles) {

    const controls = new PointerLockControls(
        camera,
        renderer.domElement
    );

    const keys = {};

    const menu = document.getElementById("menu");
    const hud = document.getElementById("hud");
    const startButton = document.getElementById("start-button");

    startButton.addEventListener("click", () => {

        if (!renderer.xr.isPresenting) {
            controls.lock();
        }
    });

    controls.addEventListener("lock", () => {

        menu.classList.add("hidden");
        hud.classList.remove("hidden");
    });

    controls.addEventListener("unlock", () => {

        if (!renderer.xr.isPresenting) {

            menu.classList.remove("hidden");
            hud.classList.add("hidden");

            startButton.textContent = "ПРОДОЛЖИТЬ";
        }

        clearKeys();
    });

    window.addEventListener("keydown", event => {

        keys[event.code] = true;
    });

    window.addEventListener("keyup", event => {

        keys[event.code] = false;
    });

    function clearKeys() {

        Object.keys(keys).forEach(key => {
            keys[key] = false;
        });
    }

    window.addEventListener("blur", clearKeys);

    function canMove(x, z) {

        const radius = CONFIG.player.radius;

        const maxX = CONFIG.room.width / 2 - radius;
        const maxZ = CONFIG.room.depth / 2 - radius;

        if (Math.abs(x) > maxX) return false;
        if (Math.abs(z) > maxZ) return false;

        for (const obstacle of obstacles) {

            const halfWidth = obstacle.width / 2 + radius;
            const halfDepth = obstacle.depth / 2 + radius;

            if (
                Math.abs(x - obstacle.x) < halfWidth &&
                Math.abs(z - obstacle.z) < halfDepth
            ) {
                return false;
            }
        }

        return true;
    }

    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const movement = new THREE.Vector3();

    function update(delta) {

        if (!controls.isLocked) return;
        if (renderer.xr.isPresenting) return;

        const speed =
            keys.ShiftLeft || keys.ShiftRight
                ? CONFIG.player.sprintSpeed
                : CONFIG.player.speed;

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

        // Раздельная проверка осей позволяет
        // скользить вдоль препятствий.

        if (canMove(nextX, camera.position.z)) {

            camera.position.x = nextX;
        }

        if (canMove(camera.position.x, nextZ)) {

            camera.position.z = nextZ;
        }

        camera.position.y = CONFIG.player.height;
    }

    return {
        controls,
        update
    };
}
