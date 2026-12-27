import * as THREE from "three";

import {
    createAssemblyComponent
} from "./components.js";

import {
    ASSEMBLY_STEPS,
    SLOT_INFO
} from "./assemblyData.js";


export function createAssembly(
    scene,
    camera,
    renderer,
    desktop,
    interaction,
    workstation,
    assemblyCamera
) {
    // ==========================================
    // СОСТОЯНИЕ ИГРЫ
    // ==========================================

    let active = false;
    let completed = false;
    let holding = false;

    let currentIndex = 0;
    let phase = "parts";

    let errors = 0;
    let hints = 0;

    let startTime = 0;
    let finishTime = 0;

    let currentPart = null;
    let motherboard = null;
    let computerCase = null;
    let powerLight = null;

    let flashTimer = null;
    let notificationTimer = null;

    let cameraSaved = false;

    const savedCameraPosition = new THREE.Vector3();
    const savedCameraQuaternion = new THREE.Quaternion();

    const installed = new Map();
    const targets = [];

    const raycaster = new THREE.Raycaster();
    const center = new THREE.Vector2(0, 0);

    const params = new URLSearchParams(
        window.location.search
    );

    const debugMode =
        params.get("debug") === "1" ||
        params.get("hitboxes") === "1";

    let hitboxDebugEnabled =
        params.get("hitboxes") === "1";

    const HITBOX_COLORS = {
        board: 0xffffff,
        cpu: 0xff4d6d,
        ram: 0x3da5ff,
        ssd: 0xffd166,
        cooler: 0xd26bff,
        gpu: 0xff8733,
        secondaryPcie: 0xa96bff,
        motherboard: 0x55e6a5,
        psu: 0x35e58c,
        case: 0xc7d2e0
    };


    // ==========================================
    // ИНТЕРФЕЙС
    // ==========================================

    const hud = document.getElementById("hud");

    const help = document.getElementById(
        "normal-controls"
    );

    const locationText = document.getElementById(
        "location-text"
    );

    const showroomProgress = document.getElementById(
        "progress-panel"
    );


    function createUI(style) {

        const element = document.createElement("div");

        element.style.cssText = style;

        hud.appendChild(element);

        return element;
    }


    const panel = createUI(`
        position: absolute;
        top: 95px;
        left: 30px;

        width: min(330px, 30vw);

        padding: 20px;

        border-radius: 10px;
        border: 1px solid #34536c;
        border-left: 3px solid #00d9ff;

        color: white;
        background: rgba(8,18,32,0.94);

        font-size: 15px;
        line-height: 1.6;

        display: none;
        pointer-events: none;
    `);


    const action = createUI(`
        position: absolute;
        bottom: 90px;
        left: 50%;

        transform: translateX(-50%);

        padding: 14px 24px;

        border-radius: 10px;
        border: 1px solid #00d9ff77;

        background: rgba(8,18,32,0.94);
        color: white;

        font-size: 16px;

        display: none;
        pointer-events: none;
    `);


    const feedback = createUI(`
        position: absolute;
        top: 90px;
        left: 55%;

        transform: translateX(-50%);

        max-width: 450px;

        padding: 16px 24px;

        border-radius: 10px;

        background: rgba(8,18,32,0.96);

        font-size: 16px;
        line-height: 1.5;
        text-align: center;

        display: none;
        pointer-events: none;
    `);


    const resultPanel = createUI(`
        position: absolute;
        left: 50%;
        top: 50%;

        transform: translate(-50%,-50%);

        width: min(500px,90vw);

        padding: 35px;

        border-radius: 18px;
        border: 1px solid #39e58c88;

        background: rgba(8,18,32,0.98);
        box-shadow: 0 0 50px #39e58c22;

        text-align: center;

        display: none;
        pointer-events: none;
    `);


    // ==========================================
    // ОТЛАДКА ХИТБОКСОВ
    // ==========================================

    const hitboxLegend = createUI(`
        position: absolute;
        top: 100px;
        right: 24px;
        z-index: 1000;

        padding: 14px 18px;

        border: 1px solid #6d8298;
        border-radius: 8px;

        color: white;
        background: rgba(8,18,32,0.94);

        font: 13px/1.8 monospace;

        display: none;
        pointer-events: none;
    `);

    hitboxLegend.innerHTML = `
        <b>ХИТБОКСЫ — F4</b><br>
        <span style="color:#ff4d6d">■</span> CPU
        <span style="color:#3da5ff">■</span> RAM
        <span style="color:#ffd166">■</span> SSD<br>
        <span style="color:#d26bff">■</span> Кулер
        <span style="color:#ff8733">■</span> GPU
        <span style="color:#ffffff">□</span> Плата
    `;


    const hitboxToggle = createUI(`
        position: absolute;
        top: 18px;
        right: 24px;
        z-index: 1100;

        padding: 10px 14px;

        border: 1px solid #00d9ff;
        border-radius: 7px;

        color: #00d9ff;
        background: rgba(8,18,32,0.96);

        font: bold 13px monospace;

        cursor: pointer;
        user-select: none;

        display: none;
        pointer-events: auto;
    `);


    function updateHitboxVisual(target) {

        const id = target.userData.targetId;

        const color =
            HITBOX_COLORS[id] ?? 0xffffff;

        target.material.color.setHex(color);

        const isBoard =
            id === "board";

        target.material.opacity =
            hitboxDebugEnabled
                ? (isBoard ? 0.035 : 0.12)
                : 0;

        const outline =
            target.userData.debugOutline;

        if (outline) {
            outline.visible = hitboxDebugEnabled;
            outline.material.color.setHex(color);
        }
    }


    function setHitboxDebug(enabled) {

        hitboxDebugEnabled = Boolean(enabled);

        hitboxLegend.style.display =
            hitboxDebugEnabled && active
                ? "block"
                : "none";

        hitboxToggle.textContent =
            hitboxDebugEnabled
                ? "ХИТБОКСЫ: ВКЛ"
                : "ХИТБОКСЫ: ВЫКЛ";

        clearTimeout(flashTimer);
        flashTimer = null;

        for (const target of targets) {
            updateHitboxVisual(target);
        }

        console.info(
            `Hitbox debug: ${hitboxDebugEnabled ? "ON" : "OFF"}`
        );

        if (hitboxDebugEnabled && targets.length > 0) {

            console.table(
                targets.map(target => ({
                    id: target.userData.targetId,
                    x: target.position.x.toFixed(3),
                    y: target.position.y.toFixed(3),
                    z: target.position.z.toFixed(3),
                    width: target.geometry.parameters.width,
                    height: target.geometry.parameters.height,
                    depth: target.geometry.parameters.depth
                }))
            );
        }
    }


    hitboxToggle.addEventListener("click", event => {

        event.preventDefault();
        event.stopPropagation();

        setHitboxDebug(!hitboxDebugEnabled);
    });


    // Capture нужен, чтобы F4 не терялся
    // среди остальных обработчиков клавиатуры.

    window.addEventListener(
        "keydown",
        event => {

            if (event.code !== "F4") return;

            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();

            setHitboxDebug(!hitboxDebugEnabled);
        },
        true
    );


    // ==========================================
    // УВЕДОМЛЕНИЯ
    // ==========================================

    function showAction(text) {

        action.style.display = "block";
        action.textContent = text;
    }


    function hideAction() {

        action.style.display = "none";
    }


    function notify(text, type = "info") {

        clearTimeout(notificationTimer);

        const colors = {
            success: "#39e58c",
            error: "#ff6969",
            info: "#00d9ff",
            hint: "#ffc857"
        };

        const color =
            colors[type] ?? colors.info;

        feedback.style.display = "block";
        feedback.style.color = color;
        feedback.style.border =
            `1px solid ${color}`;

        feedback.textContent = text;

        notificationTimer = setTimeout(() => {

            feedback.style.display = "none";

        }, 3500);
    }


    // ==========================================
    // ТЕКУЩЕЕ ЗАДАНИЕ
    // ==========================================

    function getStep() {

        return ASSEMBLY_STEPS[currentIndex];
    }


    function updatePanel() {

        if (!active || completed) {

            panel.style.display = "none";

            return;
        }

        const step = getStep();

        const total = ASSEMBLY_STEPS.length;

        let title;
        let task;

        if (phase === "power") {

            title = "Подключение питания";

            task =
                "Нажмите F для подключения кабелей питания.";

        } else if (phase === "startup") {

            title = "Запуск компьютера";

            task =
                "Нажмите F для запуска компьютера.";

        } else if (step) {

            title = step.title;

            task = holding
                ? step.description
                : `Возьмите: ${step.title}`;

        } else {

            title = "Сборка компьютера";

            task = "Подготовка следующего этапа.";
        }

        const progress =
            total > 0
                ? installed.size / total * 100
                : 0;

        panel.style.display = "block";

        panel.innerHTML = `
            <div style="
                color:#00d9ff;
                font-size:12px;
                letter-spacing:2px;
                margin-bottom:8px;
            ">
                СБОРКА КОМПЬЮТЕРА
            </div>

            <div style="
                font-weight:bold;
                font-size:21px;
                margin-bottom:10px;
            ">
                ${title}
            </div>

            <div style="
                color:#cfdeee;
                margin-bottom:16px;
            ">
                ${task}
            </div>

            <div style="
                background:#263a51;
                height:6px;
                border-radius:5px;
                overflow:hidden;
            ">
                <div style="
                    background:#00d9ff;
                    width:${progress}%;
                    height:100%;
                "></div>
            </div>

            <div style="
                color:#9cb3cb;
                margin-top:12px;
            ">
                Установлено: ${installed.size}/${total}
                <br>
                Ошибок: ${errors}
                <br>
                Подсказок: ${hints}
            </div>
        `;
    }


    // ==========================================
    // ГЕОМЕТРИЯ
    // ==========================================

    function makeBox(
        parent,
        width,
        height,
        depth,
        x,
        y,
        z,
        color
    ) {

        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(
                width,
                height,
                depth
            ),
            new THREE.MeshStandardMaterial({
                color,
                roughness: 0.65,
                metalness: 0.25
            })
        );

        mesh.position.set(x, y, z);

        parent.add(mesh);

        return mesh;
    }


    // ==========================================
    // СОЗДАНИЕ ОДНОГО ХИТБОКСА
    // ==========================================

    function createTarget(parent, id, position, size) {

        const color =
            HITBOX_COLORS[id] ?? 0xffffff;

        const geometry =
            new THREE.BoxGeometry(...size);

        const material =
            new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                depthTest: false,
                side: THREE.DoubleSide
            });

        const target = new THREE.Mesh(
            geometry,
            material
        );

        target.position.set(...position);
        target.renderOrder = 1000;

        target.userData.targetId = id;
        target.userData.enabled = true;
        target.userData.occupied = false;

        const outline = new THREE.LineSegments(
            new THREE.EdgesGeometry(geometry),
            new THREE.LineBasicMaterial({
                color,
                transparent: true,
                opacity: 0.95,
                depthTest: false
            })
        );

        outline.visible = hitboxDebugEnabled;
        outline.renderOrder = 1001;

        target.add(outline);
        target.userData.debugOutline = outline;

        parent.add(target);
        targets.push(target);

        updateHitboxVisual(target);

        return target;
    }


    // ==========================================
    // ХИТБОКСЫ МАТЕРИНСКОЙ ПЛАТЫ
    // ==========================================

    function createBoardTargets() {

        // Координаты локальные относительно группы платы.
        // Пока они соответствуют процедурной модели платы.

        const definitions = [
            {
                id: "board",
                position: [0, 0, 0.018],
                size: [0.65, 0.73, 0.01]
            },
            {
                id: "cpu",
                position: [-0.05, 0.12, 0.065],
                size: [0.21, 0.21, 0.045]
            },
            {
                id: "ram",
                position: [0.19, 0.115, 0.075],
                size: [0.17, 0.38, 0.045]
            },
            {
                id: "ssd",
                position: [-0.07, -0.035, 0.065],
                size: [0.21, 0.055, 0.04]
            },
            {
                id: "gpu",
                position: [-0.03, -0.09, 0.08],
                size: [0.44, 0.05, 0.04]
            },
            {
                id: "secondaryPcie",
                position: [-0.03, -0.20, 0.08],
                size: [0.44, 0.12, 0.04]
            },
            {
                id: "cooler",
                position: [-0.05, 0.12, 0.115],
                size: [0.22, 0.22, 0.05],
                enabled: false
            }
        ];

        for (const definition of definitions) {

            const target = createTarget(
                motherboard,
                definition.id,
                definition.position,
                definition.size
            );

            if (definition.enabled === false) {
                target.userData.enabled = false;
            }
        }
    }


    // ==========================================
    // ОТКРЫТЫЙ КОРПУС ДЛЯ СБОРКИ
    // ==========================================

    function createOpenCase() {

        computerCase = new THREE.Group();

        computerCase.position.set(
            -0.32,
            0.94,
            0.13
        );

        computerCase.rotation.x =
            -Math.PI / 2;

        scene.add(computerCase);

        // Основание

        makeBox(
            computerCase,
            1.38, 1.18, 0.045,
            0, 0, 0,
            0x263342
        );

        // Левая и правая стенки

        for (const x of [-0.68, 0.68]) {

            makeBox(
                computerCase,
                0.035, 1.18, 0.20,
                x, 0, 0.10,
                0x40556e
            );
        }

        // Передняя и задняя стенки

        for (const y of [-0.58, 0.58]) {

            makeBox(
                computerCase,
                1.38, 0.035, 0.13,
                0, y, 0.065,
                0x40556e
            );
        }

        // Монтажная область материнской платы

        makeBox(
            computerCase,
            0.74, 0.82, 0.02,
            -0.23, 0.11, 0.032,
            0x3b4b5d
        );

        // Стойки платы

        for (const x of [-0.52, 0.06]) {

            for (const y of [-0.21, 0.43]) {

                makeBox(
                    computerCase,
                    0.03, 0.03, 0.04,
                    x, y, 0.052,
                    0xc7a04a
                );
            }
        }

        // Отсек блока питания

        makeBox(
            computerCase,
            0.43, 0.40, 0.035,
            0.39, -0.29, 0.04,
            0x172230
        );

        // Индикатор питания

        powerLight = makeBox(
            computerCase,
            0.22, 0.025, 0.025,
            0.39, 0.53, 0.13,
            0x667788
        );

        // Общая область корпуса

        createTarget(
            computerCase,
            "case",
            [0, 0, 0.025],
            [1.35, 1.15, 0.01]
        );

        // Место установки материнской платы

        createTarget(
            computerCase,
            "motherboard",
            [-0.23, 0.11, 0.07],
            [0.74, 0.82, 0.055]
        );

        // Место установки блока питания

        createTarget(
            computerCase,
            "psu",
            [0.39, -0.29, 0.085],
            [0.43, 0.40, 0.055]
        );

        computerCase.visible = false;
    }


    // ==========================================
    // RAYCASTER И ВИДИМОСТЬ ОБЪЕКТОВ
    // ==========================================

    function isEffectivelyVisible(object) {

        let current = object;

        while (current) {

            if (!current.visible) {
                return false;
            }

            current = current.parent;
        }

        return true;
    }


    function getHit(objects, recursive = true) {

        if (!objects || objects.length === 0) {
            return null;
        }

        const topView =
            assemblyCamera.isActive() &&
            !renderer.xr.isPresenting;

        const currentCamera = topView
            ? assemblyCamera.camera
            : camera;

        const currentPointer = topView
            ? assemblyCamera.pointer
            : center;

        currentCamera.updateMatrixWorld(true);

        for (const object of objects) {

            object.updateWorldMatrix(
                true,
                recursive
            );
        }

        raycaster.setFromCamera(
            currentPointer,
            currentCamera
        );

        raycaster.far = topView ? 10 : 3;

        const visibleObjects =
            objects.filter(isEffectivelyVisible);

        const hits = raycaster.intersectObjects(
            visibleObjects,
            recursive
        );

        return hits.length > 0
            ? hits[0]
            : null;
    }


    function getTarget() {

        const available = targets.filter(target => {

            if (!target.userData.enabled) {
                return false;
            }

            if (!isEffectivelyVisible(target)) {
                return false;
            }

            // Когда материнская плата в руках,
            // её собственные разъёмы не считаются целью.

            if (
                holding &&
                currentPart === motherboard &&
                target.parent === motherboard
            ) {
                return false;
            }

            return true;
        });

        const hit = getHit(
            available,
            false
        );

        return hit
            ? hit.object
            : null;
    }


    function lookingAtMonitor() {

        if (!workstation.screen) {
            return false;
        }

        return Boolean(
            getHit([workstation.screen])
        );
    }


    function lookingAtPart() {

        if (!currentPart || holding) {
            return false;
        }

        return Boolean(
            getHit([currentPart])
        );
    }


    // ==========================================
    // ВОЗВРАТ ПРЕДМЕТА НА СТОЛ
    // ==========================================

    function placePartOnTable() {

        const step = getStep();

        if (!step || !currentPart) {
            return;
        }

        scene.add(currentPart);

        holding = false;

        if (step.id === "motherboard") {

            if (computerCase) {
                computerCase.visible = false;
            }

            currentPart.position.set(
                -0.32,
                0.94,
                0.20
            );

            currentPart.rotation.set(
                -Math.PI / 2,
                0,
                0
            );

            currentPart.scale.setScalar(1);

            return;
        }

        currentPart.scale.setScalar(
            step.tableScale ?? 0.4
        );

        currentPart.rotation.set(
            -Math.PI / 2,
            0,
            0
        );

        currentPart.position.set(
            0.82,
            0,
            0.25
        );

        currentPart.updateMatrixWorld(true);

        const bounds = new THREE.Box3()
            .setFromObject(currentPart);

        currentPart.position.y +=
            0.925 - bounds.min.y;
    }


    // ==========================================
    // ПЕРЕХОД К СЛЕДУЮЩЕЙ ДЕТАЛИ
    // ==========================================

    function beginStep() {

        clearHint();

        holding = false;

        const step = getStep();

        if (!step) {

            beginPowerPhase();

            return;
        }

        if (step.id === "motherboard") {

            currentPart = motherboard;

        } else {

            currentPart =
                createAssemblyComponent(step.id);

            placePartOnTable();
        }

        workstation.showTask(
            `ЭТАП ${currentIndex + 1} — ${step.title}`,
            step.task,
            "Возьмите комплектующее"
        );

        updatePanel();

        hideAction();
    }


    // ==========================================
    // НАЧАЛО СБОРКИ
    // ==========================================

    function startAssembly() {

        if (active || completed) {
            return;
        }

        savedCameraPosition.copy(camera.position);
        savedCameraQuaternion.copy(camera.quaternion);
        cameraSaved = true;

        active = true;
        phase = "parts";
        startTime = performance.now();

        interaction.setEnabled(false);

        if (showroomProgress) {
            showroomProgress.classList.add("hidden");
        }

        if (locationText) {
            locationText.textContent =
                "Сборка компьютера";
        }

        const crosshair =
            document.getElementById("crosshair");

        if (crosshair) {
            crosshair.classList.add("hidden");
        }

        help.textContent =
            "ЛКМ — взять / установить | ПКМ — вернуть | Колесо — масштаб | H — подсказка";

        if (!renderer.xr.isPresenting) {

            assemblyCamera.enable();

            desktop.enterAssembly();
        }

        hitboxToggle.style.display =
            debugMode ? "block" : "none";

        // Создаём материнскую плату

        motherboard =
            createAssemblyComponent("motherboard");

        motherboard.position.set(
            -0.32,
            0.94,
            0.20
        );

        motherboard.rotation.x =
            -Math.PI / 2;

        scene.add(motherboard);

        createBoardTargets();

        // Применяем начальное состояние отладки,
        // в том числе для только что созданных хитбоксов.

        setHitboxDebug(hitboxDebugEnabled);

        beginStep();

        notify(
            "Начинаем сборку компьютера!",
            "success"
        );

        console.log("Сборка начата");
    }


    // ==========================================
    // ЗАХВАТ КОМПЛЕКТУЮЩЕГО
    // ==========================================

    function grabPart() {

        if (holding || !currentPart) {
            return;
        }

        const step = getStep();

        if (!step) {
            return;
        }

        holding = true;

        scene.add(currentPart);

        currentPart.rotation.set(
            -Math.PI / 2,
            0,
            0
        );

        if (step.id === "motherboard") {

            currentPart.scale.setScalar(1);

            if (!computerCase) {
                createOpenCase();
            }

            computerCase.visible = true;

        } else {

            currentPart.scale.setScalar(
                step.tableScale ?? 0.4
            );
        }

        renderer.domElement.style.cursor =
            "grabbing";

        workstation.showTask(
            step.title,
            step.description,
            "Выберите место установки"
        );

        updatePanel();

        hideAction();
    }


    // ==========================================
    // ПЕРЕМЕЩЕНИЕ ДЕТАЛИ ЗА КУРСОРОМ
    // ==========================================

    function updateHeldPart() {

        if (!holding || !currentPart) {
            return;
        }

        if (!assemblyCamera.isActive()) {
            return;
        }

        const point =
            assemblyCamera.getPointerWorldPosition();

        if (!point) {
            return;
        }

        const step = getStep();

        const offset =
            step?.id === "motherboard"
                ? 0.38
                : 0.12;

        const x = THREE.MathUtils.clamp(
            point.x + offset,
            -1.25,
            1.25
        );

        const z = THREE.MathUtils.clamp(
            point.z + offset,
            -0.60,
            0.65
        );

        currentPart.position.set(
            x,
            1.48,
            z
        );
    }


    // ==========================================
    // ПРИКРЕПЛЕНИЕ УСТАНОВЛЕННОЙ ДЕТАЛИ
    // ==========================================

    function attachPart(id, part) {

        switch (id) {

            case "cpu": {

                motherboard.add(part);

                part.position.set(
                    -0.05,
                    0.12,
                    0.074
                );

                part.rotation.set(0, 0, 0);

                part.scale.setScalar(0.36);

                const coolerTarget = targets.find(
                    target =>
                        target.userData.targetId === "cooler"
                );

                if (coolerTarget) {
                    coolerTarget.userData.enabled = true;
                }

                break;
            }

            case "ram": {

                motherboard.add(part);

                part.position.set(
                    0.17,
                    0.115,
                    0.105
                );

                part.rotation.set(
                    Math.PI / 2,
                    0,
                    Math.PI / 2,
                    "ZXY"
                );

                part.scale.setScalar(0.42);

                break;
            }

            case "ssd": {

                motherboard.add(part);

                part.position.set(
                    -0.07,
                    -0.035,
                    0.065
                );

                part.rotation.set(0, 0, 0);

                part.scale.setScalar(0.27);

                break;
            }

            case "cooler": {

                motherboard.add(part);

                part.position.set(
                    -0.05,
                    0.12,
                    0.222
                );

                part.rotation.set(
                    Math.PI / 2,
                    0,
                    0
                );

                part.scale.setScalar(0.42);

                break;
            }

            case "motherboard": {

                computerCase.add(part);

                part.position.set(
                    -0.23,
                    0.11,
                    0.09
                );

                part.rotation.set(0, 0, 0);

                part.scale.setScalar(1);

                break;
            }

            case "psu": {

                computerCase.add(part);

                part.position.set(
                    0.39,
                    -0.29,
                    0.205
                );

                part.rotation.set(0, 0, 0);

                part.scale.setScalar(0.60);

                break;
            }

            case "gpu": {

                motherboard.add(part);

                part.position.set(
                    0.02,
                    -0.09,
                    0.188
                );

                part.rotation.set(
                    Math.PI / 2,
                    0,
                    0
                );

                part.scale.setScalar(0.58);

                break;
            }
        }

        part.userData.installed = true;
    }


    // ==========================================
    // ПРОВЕРКА УСТАНОВКИ
    // ==========================================

    function tryInstall() {

        if (!holding || !currentPart) {
            return;
        }

        const step = getStep();

        if (!step) {
            return;
        }

        const target = getTarget();

        if (!target) {

            notify(
                "Наведитесь на место установки.",
                "info"
            );

            return;
        }

        const targetId =
            target.userData.targetId;

        if (
            targetId !== step.target ||
            target.userData.occupied
        ) {

            errors++;

            const message =
                target.userData.occupied
                    ? SLOT_INFO.occupied
                    : (
                        SLOT_INFO[targetId] ??
                        "Неподходящий разъём."
                    );

            notify(message, "error");

            workstation.showError(message);

            flashTarget(
                target,
                0xff3333,
                700
            );

            updatePanel();

            return;
        }

        clearHint();

        const part = currentPart;

        attachPart(step.id, part);

        installed.set(
            step.id,
            part
        );

        target.userData.occupied = true;

        holding = false;
        currentPart = null;

        notify(
            step.success,
            "success"
        );

        if (step.id === "motherboard") {
            target.userData.enabled = false;
        }

        currentIndex++;

        beginStep();
    }


    // ==========================================
    // ПОДСВЕТКА И ПОДСКАЗКИ
    // ==========================================

    function clearHint() {

        clearTimeout(flashTimer);
        flashTimer = null;

        for (const target of targets) {
            updateHitboxVisual(target);
        }
    }


    function flashTarget(target, color, duration) {

        clearHint();

        target.material.color.setHex(color);
        target.material.opacity = 0.65;

        const outline =
            target.userData.debugOutline;

        if (outline) {
            outline.material.color.setHex(color);
        }

        flashTimer = setTimeout(() => {

            updateHitboxVisual(target);

        }, duration);
    }


    function showHint() {

        if (!active || completed) {
            return;
        }

        if (phase !== "parts") {

            notify(
                "Нажмите F для выполнения текущего действия.",
                "hint"
            );

            return;
        }

        const step = getStep();

        if (!step) {
            return;
        }

        if (!holding) {

            notify(
                step.id === "motherboard"
                    ? "Возьмите собранную материнскую плату."
                    : "Нужное комплектующее находится справа на столе.",
                "hint"
            );

            return;
        }

        hints++;

        const target = targets.find(item =>
            item.userData.targetId === step.target &&
            item.userData.enabled
        );

        if (target) {

            flashTarget(
                target,
                0x00ff66,
                5000
            );
        }

        notify(step.hint, "hint");

        updatePanel();
    }


    // ==========================================
    // ПОДКЛЮЧЕНИЕ ПИТАНИЯ
    // ==========================================

    function beginPowerPhase() {

        phase = "power";

        currentPart = null;
        holding = false;

        workstation.showTask(
            "ПОДКЛЮЧЕНИЕ ПИТАНИЯ",
            "Подключите необходимые кабели",
            "[ F ] Автоматическое подключение"
        );

        help.textContent =
            "F — подключить питание";

        updatePanel();
    }


    function connectPower() {

        phase = "startup";

        workstation.showTask(
            "ПИТАНИЕ ПОДКЛЮЧЕНО",
            "24-pin ATX, CPU, GPU и CPU_FAN",
            "[ F ] Запустить компьютер"
        );

        notify(
            "Подключены питание платы, CPU, GPU и вентилятор кулера.",
            "success"
        );

        help.textContent =
            "F — запуск компьютера";

        updatePanel();
    }


    // ==========================================
    // РЕЗУЛЬТАТЫ И ОЦЕНКА
    // ==========================================

    function calculateScore() {

        return Math.max(
            0,
            100 - errors * 5 - hints * 5
        );
    }


    function getRank(score) {

        if (score >= 90) {
            return "Эксперт";
        }

        if (score >= 75) {
            return "Уверенный сборщик";
        }

        if (score >= 60) {
            return "Начинающий сборщик";
        }

        return "Рекомендуется повторить обучение";
    }


    function getTime() {

        const end =
            finishTime || performance.now();

        const seconds = Math.floor(
            (end - startTime) / 1000
        );

        const minutes = Math.floor(seconds / 60);

        const remaining = seconds % 60;

        return (
            String(minutes).padStart(2, "0") +
            ":" +
            String(remaining).padStart(2, "0")
        );
    }


    function showResults() {

        const score = calculateScore();
        const rank = getRank(score);

        resultPanel.style.display = "block";

        resultPanel.innerHTML = `
            <div style="
                color:#39e58c;
                font-size:15px;
                letter-spacing:3px;
            ">
                СБОРКА ЗАВЕРШЕНА
            </div>

            <h2 style="
                color:white;
                margin-top:15px;
                font-size:27px;
            ">
                Компьютер запущен!
            </h2>

            <div style="
                color:#00d9ff;
                font-size:80px;
                font-weight:bold;
                margin-top:20px;
            ">
                ${score}
            </div>

            <div style="
                color:#8aa5be;
                margin-bottom:20px;
            ">
                ИЗ 100 БАЛЛОВ
            </div>

            <div style="
                background:#14253a;
                padding:20px;
                border-radius:10px;
                line-height:2;
                font-size:16px;
                color:#dce7f2;
            ">
                Установлено: ${installed.size}/7
                <br>
                Ошибки: ${errors}
                <br>
                Подсказки: ${hints}
                <br>
                Время сборки: ${getTime()}
            </div>

            <div style="
                color:#39e58c;
                margin-top:20px;
                font-size:22px;
                font-weight:bold;
            ">
                ${rank}
            </div>

            <div style="
                color:#9cb3cb;
                margin-top:25px;
                font-size:14px;
            ">
                R — пройти заново
                <br>
                Enter — вернуться к осмотру
            </div>
        `;

        help.textContent =
            "R — повторить | Enter — вернуться к осмотру";

        if (locationText) {
            locationText.textContent =
                "Сборка завершена";
        }
    }


    // ==========================================
    // ЗАПУСК КОМПЬЮТЕРА
    // ==========================================

    function powerOn() {

        if (
            installed.size !== ASSEMBLY_STEPS.length
        ) {

            notify(
                "Не все комплектующие установлены.",
                "error"
            );

            return;
        }

        if (phase !== "startup") {
            return;
        }

        completed = true;
        phase = "completed";

        finishTime = performance.now();

        hideAction();
        clearHint();

        clearTimeout(notificationTimer);

        feedback.style.display = "none";
        panel.style.display = "none";

        if (powerLight) {

            powerLight.material.color.setHex(
                0x00ff88
            );

            powerLight.material.emissive.setHex(
                0x00ff88
            );

            powerLight.material.emissiveIntensity = 2;
        }

        const rgbLight = new THREE.PointLight(
            0x00ccff,
            0.8,
            1.5
        );

        rgbLight.position.set(
            0,
            0.1,
            0.35
        );

        computerCase.add(rgbLight);

        workstation.showSuccess(
            "Компьютер успешно запущен"
        );

        showResults();
    }


    // ==========================================
    // ВОЗВРАТ К ОБЫЧНОЙ КАМЕРЕ
    // ==========================================

    function returnToShowroom() {

        resultPanel.style.display = "none";

        assemblyCamera.disable();

        const crosshair =
            document.getElementById("crosshair");

        if (crosshair) {
            crosshair.classList.remove("hidden");
        }

        hitboxLegend.style.display = "none";
        hitboxToggle.style.display = "none";

        if (cameraSaved) {

            camera.position.copy(
                savedCameraPosition
            );

            camera.quaternion.copy(
                savedCameraQuaternion
            );
        }

        if (locationText) {
            locationText.textContent =
                "Выставочная лаборатория";
        }

        if (showroomProgress) {
            showroomProgress.classList.remove("hidden");
        }

        interaction.setEnabled(true);

        desktop.exitAssembly();

        help.textContent =
            "WASD — осмотр | R — пройти заново";
    }


    // ==========================================
    // КЛАВИАТУРА
    // ==========================================

    window.addEventListener("keydown", event => {

        if (event.repeat) return;

        if (renderer.xr.isPresenting) return;

        if (desktop.isPaused()) return;

        if (interaction.isInspecting()) return;

        if (!active && !desktop.controls.isLocked) {
            return;
        }

        // После завершения сборки

        if (completed) {

            if (event.code === "KeyR") {
                window.location.reload();
                return;
            }

            if (event.code === "Enter") {
                returnToShowroom();
                return;
            }

            return;
        }

        // Старт сборки из шоурума

        if (!active) {

            if (
                event.code === "KeyF" &&
                interaction.isCompleted() &&
                lookingAtMonitor()
            ) {
                startAssembly();
            }

            return;
        }

        // Подсказка

        if (event.code === "KeyH") {
            showHint();
            return;
        }

        // Сброс масштаба камеры

        if (event.code === "KeyR") {
            assemblyCamera.resetZoom();
            return;
        }

        // Возврат предмета на стол

        if (
            event.code === "KeyQ" &&
            holding &&
            phase === "parts"
        ) {

            clearHint();
            placePartOnTable();

            renderer.domElement.style.cursor =
                "default";

            updatePanel();

            const step = getStep();

            if (step) {

                workstation.showTask(
                    step.title,
                    step.task,
                    "Возьмите комплектующее"
                );
            }

            return;
        }

        if (event.code !== "KeyF") return;

        if (phase === "power") {
            connectPower();
            return;
        }

        if (phase === "startup") {
            powerOn();
        }
    });


    // ==========================================
    // УПРАВЛЕНИЕ МЫШЬЮ
    // ==========================================

    renderer.domElement.addEventListener(
        "mousedown",
        event => {

            if (!active || completed) return;

            if (!assemblyCamera.isActive()) return;

            if (desktop.isPaused()) return;

            if (renderer.xr.isPresenting) return;

            assemblyCamera.updatePointer(event);

            // ПКМ — вернуть деталь

            if (event.button === 2) {

                event.preventDefault();

                if (holding && currentPart) {

                    clearHint();
                    placePartOnTable();

                    renderer.domElement.style.cursor =
                        "default";

                    updatePanel();

                    const step = getStep();

                    if (step) {

                        workstation.showTask(
                            step.title,
                            step.task,
                            "Возьмите комплектующее"
                        );
                    }
                }

                return;
            }

            if (event.button !== 0) return;

            if (phase !== "parts") return;

            // ЛКМ: взять деталь

            if (!holding) {

                if (lookingAtPart()) {
                    grabPart();
                }

                return;
            }

            // ЛКМ: установить деталь

            tryInstall();

            if (!holding) {

                renderer.domElement.style.cursor =
                    "default";
            }
        }
    );


    renderer.domElement.addEventListener(
        "contextmenu",
        event => {

            if (assemblyCamera.isActive()) {
                event.preventDefault();
            }
        }
    );


    // ==========================================
    // ПЕРЕХОД В VR
    // ==========================================

    renderer.xr.addEventListener(
        "sessionstart",
        () => {

            if (holding && currentPart) {

                placePartOnTable();
                updatePanel();
            }
        }
    );


    // ==========================================
    // ОБНОВЛЕНИЕ КАЖДЫЙ КАДР
    // ==========================================

    function update() {

        if (
            renderer.xr.isPresenting ||
            desktop.isPaused() ||
            interaction.isInspecting() ||
            completed
        ) {

            hideAction();

            return;
        }

        // Шоурум

        if (!active) {

            if (!desktop.controls.isLocked) {
                hideAction();
                return;
            }

            if (
                interaction.isCompleted() &&
                lookingAtMonitor()
            ) {

                showAction(
                    "[ F ] Начать сборку компьютера"
                );

            } else {

                hideAction();
            }

            return;
        }

        // Подключение питания

        if (phase === "power") {

            showAction(
                "[ F ] Подключить питание"
            );

            return;
        }

        // Запуск компьютера

        if (phase === "startup") {

            showAction(
                "[ F ] Запустить компьютер"
            );

            return;
        }

        const step = getStep();

        if (!step) {
            hideAction();
            return;
        }

        // Деталь в руках

        if (holding) {

            updateHeldPart();

            renderer.domElement.style.cursor =
                "grabbing";

            const target = getTarget();

            if (target) {

                showAction(
                    `[ ЛКМ ] Установить: ${step.title}`
                );

            } else {

                hideAction();
            }

            return;
        }

        // Наведение на деталь на столе

        if (lookingAtPart()) {

            renderer.domElement.style.cursor =
                "grab";

            showAction(
                `[ ЛКМ ] Взять: ${step.title}`
            );

        } else {

            renderer.domElement.style.cursor =
                "default";

            hideAction();
        }
    }


    // ==========================================
    // НАЧАЛЬНОЕ СОСТОЯНИЕ ОТЛАДКИ
    // ==========================================

    hitboxToggle.textContent =
        hitboxDebugEnabled
            ? "ХИТБОКСЫ: ВКЛ"
            : "ХИТБОКСЫ: ВЫКЛ";


    // ==========================================
    // ПУБЛИЧНЫЙ ИНТЕРФЕЙС
    // ==========================================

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
        },

        getScore() {
            return calculateScore();
        },

        getInstalledCount() {
            return installed.size;
        },

        getCurrentStep() {
            return getStep();
        },

        isHitboxDebugEnabled() {
            return hitboxDebugEnabled;
        }
    };
}
