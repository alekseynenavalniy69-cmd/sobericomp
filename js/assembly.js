import * as THREE from "three";

import {
    createAssemblyComponent
} from "./components.js";

export function createAssembly(
    scene,
    camera,
    renderer,
    desktop,
    interaction,
    workstation
) {

    // ==============================
    // СОСТОЯНИЕ
    // ==============================

    let active = false;

    let completed = false;

    let holdingCPU = false;

    let errors = 0;

    let hints = 0;

    let motherboard = null;

    let cpu = null;

    let socket = null;

    let hintTimer = null;

    let messageTimer = null;

    // ==============================
    // RAYCASTER
    // ==============================

    const raycaster = new THREE.Raycaster();

    const center = new THREE.Vector2(0, 0);

    raycaster.far = 3;

    // ==============================
    // ИНТЕРФЕЙС
    // ==============================

    const hud = document.getElementById("hud");

    const help = document.getElementById(
        "normal-controls"
    );

    const panel = document.createElement("div");

    panel.style.cssText = `
        position: absolute;

        top: 100px;
        left: 30px;

        max-width: 360px;

        padding: 18px;

        background: rgba(8, 18, 32, 0.92);

        border-left: 3px solid #00d9ff;
        border-radius: 8px;

        color: #ffffff;

        font-size: 15px;
        line-height: 1.6;

        display: none;

        pointer-events: none;
    `;

    hud.appendChild(panel);

    const action = document.createElement("div");

    action.style.cssText = `
        position: absolute;

        bottom: 90px;
        left: 50%;

        transform: translateX(-50%);

        padding: 14px 24px;

        border: 1px solid #00d9ff66;
        border-radius: 10px;

        background: rgba(8, 18, 32, 0.92);

        color: #ffffff;

        font-size: 16px;

        display: none;

        pointer-events: none;
    `;

    hud.appendChild(action);

    const feedback = document.createElement("div");

    feedback.style.cssText = `
        position: absolute;

        top: 100px;
        left: 50%;

        transform: translateX(-50%);

        max-width: 500px;

        padding: 16px 25px;

        border-radius: 10px;

        background: rgba(8, 18, 32, 0.95);

        font-size: 16px;
        text-align: center;

        display: none;

        pointer-events: none;
    `;

    hud.appendChild(feedback);

    function showAction(text) {

        action.style.display = "block";

        action.textContent = text;
    }

    function hideAction() {

        action.style.display = "none";
    }

    function showFeedback(text, success = false) {

        clearTimeout(messageTimer);

        feedback.style.display = "block";

        feedback.textContent = text;

        feedback.style.color = success
            ? "#39e58c"
            : "#ff7777";

        feedback.style.border = success
            ? "1px solid #39e58c"
            : "1px solid #ff7777";

        messageTimer = setTimeout(() => {

            feedback.style.display = "none";

        }, 3500);
    }

    function updatePanel() {

        panel.style.display = "block";

        let task;

        if (completed) {

            task = "Процессор установлен";

        } else if (holdingCPU) {

            task = "Установите CPU в правильный разъём";

        } else {

            task = "Возьмите процессор со стола";
        }

        panel.innerHTML = `
            <div style="
                color: #00d9ff;
                font-weight: bold;
                margin-bottom: 10px;
            ">
                СБОРКА ПК — ЭТАП 01
            </div>

            <div>${task}</div>

            <div style="
                margin-top: 12px;
                color: #9cb3cb;
            ">
                Ошибки: ${errors}
                <br>
                Подсказки: ${hints}
            </div>
        `;
    }

    // ==============================
    // ПОЛОЖЕНИЕ ПРОЦЕССОРА НА СТОЛЕ
    // ==============================

    function placeCPUOnTable() {

        scene.add(cpu);

        cpu.position.set(
            0.55,
            0.94,
            0.25
        );

        cpu.rotation.set(
            -Math.PI / 2,
            0,
            0
        );

        cpu.scale.setScalar(0.36);

        holdingCPU = false;
    }

    // ==============================
    // НАЧАЛО СБОРКИ
    // ==============================

    function startAssembly() {

        if (active) return;

        active = true;

        // Материнская плата

        motherboard = createAssemblyComponent(
            "motherboard"
        );

        motherboard.position.set(
            -0.22,
            0.94,
            0.2
        );

        motherboard.rotation.x =
            -Math.PI / 2;

        motherboard.scale.setScalar(1.18);

        scene.add(motherboard);

        socket = motherboard.getObjectByName(
            "cpu-socket"
        );

        // Процессор

        cpu = createAssemblyComponent("cpu");

        placeCPUOnTable();

        workstation.showTask(
            "ЭТАП 1 — ПРОЦЕССОР",
            "Возьмите процессор со стола",
            "и установите его в подходящий разъём"
        );

        help.textContent =
            "F — взаимодействие | Q — положить | H — подсказка";

        updatePanel();

        hideAction();

        console.log("✅ Сборка начата");
    }

    // ==============================
    // ПРОВЕРКА НАВЕДЕНИЯ
    // ==============================

    function getHit(objects) {

        camera.updateMatrixWorld();

        objects.forEach(object => {

            object.updateWorldMatrix(true, true);
        });

        raycaster.setFromCamera(
            center,
            camera
        );

        const hits = raycaster.intersectObjects(
            objects,
            true
        );

        return hits.length > 0
            ? hits[0]
            : null;
    }

    // ==============================
    // ЗАХВАТ ПРОЦЕССОРА
    // ==============================

    function grabCPU() {

        if (holdingCPU || completed) return;

        holdingCPU = true;

        camera.add(cpu);

        // Положение в виртуальной руке

        cpu.position.set(
            0.22,
            -0.14,
            -0.48
        );

        cpu.rotation.set(
            -0.3,
            -0.4,
            0.1
        );

        cpu.scale.setScalar(0.22);

        workstation.showTask(
            "ЭТАП 1 — ПРОЦЕССОР",
            "Найдите процессорный сокет",
            "и нажмите F для установки"
        );

        updatePanel();
    }

    // ==============================
    // УСТАНОВКА ПРОЦЕССОРА
    // ==============================

    function installCPU() {

        if (!holdingCPU || completed) return;

        clearTimeout(hintTimer);

        socket.material.emissive.setHex(
            0x000000
        );

        // Привязываем процессор
        // непосредственно к сокету.

        socket.add(cpu);

        cpu.position.set(
            0,
            0,
            0.038
        );

        cpu.rotation.set(0, 0, 0);

        cpu.scale.setScalar(0.36);

        cpu.userData.installed = true;

        holdingCPU = false;

        completed = true;

        workstation.showSuccess(
            "Процессор установлен в сокет"
        );

        showFeedback(
            "✓ Процессор установлен правильно!",
            true
        );

        help.textContent =
            "Первый этап сборки завершён";

        updatePanel();

        hideAction();

        console.log("✅ CPU установлен");
    }

    // ==============================
    // ПРОВЕРКА ОШИБОК
    // ==============================

    function tryInstall(hit) {

        if (!hit) {

            showFeedback(
                "Наведите прицел на материнскую плату"
            );

            return;
        }

        const target = hit.object;

        const slotType =
            target.userData.slotType;

        if (slotType === "cpu") {

            installCPU();

            return;
        }

        errors++;

        let message;

        switch (slotType) {

            case "ram":

                message =
                    "Это DIMM — разъём оперативной памяти.";

                break;

            case "gpu":

                message =
                    "Это PCI Express — разъём видеокарты.";

                break;

            case "ssd":

                message =
                    "Это M.2 — разъём накопителя.";

                break;

            default:

                message =
                    "Здесь нет процессорного сокета.";
        }

        workstation.showError(message);

        showFeedback(message);

        updatePanel();
    }

    // ==============================
    // ПОДСКАЗКА
    // ==============================

    function showHint() {

        if (!active || completed) return;

        if (!holdingCPU) {

            showFeedback(
                "Процессор находится справа от платы.",
                true
            );

            return;
        }

        hints++;

        updatePanel();

        socket.material.emissive.setHex(
            0x00ff66
        );

        socket.material.emissiveIntensity = 1.2;

        showFeedback(
            "Процессорный сокет подсвечен зелёным.",
            true
        );

        clearTimeout(hintTimer);

        hintTimer = setTimeout(() => {

            socket.material.emissive.setHex(
                0x000000
            );

        }, 4000);
    }

    // ==============================
    // ПРОВЕРКА ДОСТУПА К СТАНЦИИ
    // ==============================

    function canStart() {

        if (!interaction.isCompleted()) {

            return false;
        }

        return Boolean(
            getHit([workstation.screen])
        );
    }

    // ==============================
    // УПРАВЛЕНИЕ
    // ==============================

    window.addEventListener("keydown", event => {

        if (event.repeat) return;

        if (!desktop.controls.isLocked) return;

        if (renderer.xr.isPresenting) return;

        if (interaction.isInspecting()) return;

        // Подсказка

        if (event.code === "KeyH") {

            showHint();

            return;
        }

        // Вернуть предмет

        if (
            event.code === "KeyQ" &&
            holdingCPU
        ) {

            placeCPUOnTable();

            updatePanel();

            workstation.showTask(
                "ЭТАП 1 — ПРОЦЕССОР",
                "Возьмите процессор со стола",
                "и установите его в подходящий разъём"
            );

            return;
        }

        if (event.code !== "KeyF") return;

        // Начало мини-игры

        if (!active) {

            if (canStart()) {

                startAssembly();
            }

            return;
        }

        if (completed) return;

        // Захват процессора

        if (!holdingCPU) {

            const hit = getHit([
                cpu,
                motherboard
            ]);

            if (hit) {

                let object = hit.object;

                while (
                    object &&
                    object !== cpu
                ) {

                    object = object.parent;
                }

                if (object === cpu) {

                    grabCPU();
                }
            }

            return;
        }

        // Попытка установки

        const hit = getHit([motherboard]);

        tryInstall(hit);
    });

    // При входе в VR возвращаем
    // предмет из десктопной руки на стол.

    renderer.xr.addEventListener(
        "sessionstart",
        () => {

            if (holdingCPU) {

                placeCPUOnTable();

                updatePanel();
            }
        }
    );

    // ==============================
    // ОБНОВЛЕНИЕ КАЖДЫЙ КАДР
    // ==============================

    function update() {

        if (
            renderer.xr.isPresenting ||
            !desktop.controls.isLocked ||
            interaction.isInspecting()
        ) {

            hideAction();

            return;
        }

        if (!active) {

            if (canStart()) {

                showAction(
                    "[ F ] Начать сборку ПК"
                );

            } else {

                hideAction();
            }

            return;
        }

        if (completed) {

            hideAction();

            return;
        }

        if (!holdingCPU) {

            const hit = getHit([cpu]);

            if (hit) {

                showAction(
                    "[ F ] Взять процессор"
                );

            } else {

                hideAction();
            }

            return;
        }

        const hit = getHit([motherboard]);

        if (hit) {

            showAction(
                "[ F ] Установить процессор"
            );

        } else {

            hideAction();
        }
    }

    return {

        update,

        startAssembly,

        isActive() {

            return active;
        },

        isCompleted() {

            return completed;
        },

        getErrors() {

            return errors;
        },

        getHints() {

            return hints;
        }
    };
}
