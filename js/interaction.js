import * as THREE from "three";

import {
    COMPONENT_DATA
} from "./componentData.js";


export function createInteraction(
    camera,
    renderer,
    components,
    desktop
) {

    // ==============================
    // НАСТРОЙКИ
    // ==============================

    const MAX_DISTANCE = 2.6;

    const ROTATION_SPEED = 0.008;

    const MIN_ZOOM = 0.55;
    const MAX_ZOOM = 1.65;

    // ==============================
    // СОСТОЯНИЕ
    // ==============================

    let hovered = null;
    let selected = null;
let interactionEnabled = true;
    let inspectionModel = null;

    let isRotating = false;

    let targetZoom = 1;
    let currentZoom = 1;

    let previousPointerSpeed = 1;

    const studied = new Set();

    let notificationTimer = null;

    // ==============================
    // RAYCASTER
    // ==============================

    const raycaster = new THREE.Raycaster();

    const screenCenter = new THREE.Vector2(0, 0);

    // ==============================
    // ЭЛЕМЕНТЫ ИНТЕРФЕЙСА
    // ==============================

    const ui = {

        crosshair:
            document.getElementById("crosshair"),

        hint:
            document.getElementById("interaction-hint"),

        hintName:
            document.getElementById("interaction-name"),

        inspectionPanel:
            document.getElementById("inspection-panel"),

        inspectionControls:
            document.getElementById("inspection-controls"),

        normalControls:
            document.getElementById("normal-controls"),

        location:
            document.getElementById("location-text"),

        progressCount:
            document.getElementById("progress-count"),

        progressFill:
            document.getElementById("progress-fill"),

        notification:
            document.getElementById("notification"),

        number:
            document.getElementById("info-number"),

        title:
            document.getElementById("info-title"),

        short:
            document.getElementById("info-short"),

        description:
            document.getElementById("info-description"),

        installation:
            document.getElementById("info-installation"),

        slot:
            document.getElementById("info-slot"),

        fact:
            document.getElementById("info-fact")
    };

    // ==============================
    // ОТДЕЛЬНАЯ СЦЕНА ОСМОТРА
    // ==============================

    const inspectionScene = new THREE.Scene();

    const inspectionCamera = new THREE.PerspectiveCamera(
        45,
        window.innerWidth / window.innerHeight,
        0.01,
        20
    );

    inspectionCamera.position.set(0, 0, 3);

    // Группа, отвечающая за положение предмета

    const holder = new THREE.Group();

    inspectionScene.add(holder);

    // Группа, отвечающая за вращение

    const rotationGroup = new THREE.Group();

    holder.add(rotationGroup);

    // Отдельное освещение предмета

    const ambient = new THREE.HemisphereLight(
        0xffffff,
        0x8ba0bd,
        2
    );

    inspectionScene.add(ambient);

    const mainLight = new THREE.DirectionalLight(
        0xffffff,
        2.4
    );

    mainLight.position.set(3, 4, 5);

    inspectionScene.add(mainLight);

    const rimLight = new THREE.DirectionalLight(
        0x7adfff,
        1.5
    );

    rimLight.position.set(-4, 2, -3);

    inspectionScene.add(rimLight);

    // ==============================
    // ПОДСВЕТКА КОМПЛЕКТУЮЩИХ
    // ==============================

    const originalMaterials = new Map();

    function highlight(component) {

        component.traverse(child => {

            if (!child.isMesh) return;

            const original = child.material;

            originalMaterials.set(child, original);

            function createHighlight(material) {

                const copy = material.clone();

                if (copy.emissive) {

                    copy.emissive.setHex(0x00aacc);
                    copy.emissiveIntensity = 0.45;

                } else if (copy.color) {

                    copy.color.lerp(
                        new THREE.Color(0x00d9ff),
                        0.25
                    );
                }

                return copy;
            }

            child.material = Array.isArray(original)
                ? original.map(createHighlight)
                : createHighlight(original);
        });
    }

    function removeHighlight() {

        originalMaterials.forEach((original, child) => {

            const highlighted = child.material;

            if (Array.isArray(highlighted)) {

                highlighted.forEach(material => {
                    material.dispose();
                });

            } else {

                highlighted.dispose();
            }

            child.material = original;
        });

        originalMaterials.clear();
    }

    // ==============================
    // НАВЕДЕНИЕ НА ОБЪЕКТ
    // ==============================

    function setHovered(component) {

        if (hovered === component) return;

        removeHighlight();

        hovered = component;

        if (hovered) {

            highlight(hovered);

            ui.crosshair.classList.add("active");

            ui.hint.classList.remove("hidden");

            ui.hintName.textContent =
                hovered.userData.name;

        } else {

            ui.crosshair.classList.remove("active");

            ui.hint.classList.add("hidden");
        }
    }

    function updateRaycast() {
if (!interactionEnabled) {

    setHovered(null);

    return;
}
        if (
            selected ||
            !desktop.controls.isLocked ||
            renderer.xr.isPresenting
        ) {
            setHovered(null);
            return;
        }

        camera.updateMatrixWorld();

        raycaster.setFromCamera(
            screenCenter,
            camera
        );

        raycaster.far = MAX_DISTANCE;

        const visibleComponents = components.filter(
            component => component.visible
        );

        visibleComponents.forEach(component => {
            component.updateWorldMatrix(true, true);
        });

        const hits = raycaster.intersectObjects(
            visibleComponents,
            true
        );

        if (hits.length === 0) {

            setHovered(null);
            return;
        }

        let object = hits[0].object;

        // Поднимаемся от отдельной детали модели
        // до корневой группы комплектующего.

        while (object && !components.includes(object)) {

            object = object.parent;
        }

        setHovered(object || null);
    }

    // ==============================
    // ОБРАЗОВАТЕЛЬНАЯ КАРТОЧКА
    // ==============================

    function updateInfo(component) {

        const id = component.userData.id;

        const data = COMPONENT_DATA[id];

        if (!data) return;

        ui.number.textContent =
            `${data.number} / 08`;

        ui.title.textContent =
            data.name;

        ui.short.textContent =
            data.shortName;

        ui.description.textContent =
            data.description;

        ui.installation.textContent =
            data.installation;

        ui.slot.textContent =
            data.slot;

        ui.fact.textContent =
            data.fact;
    }

    // ==============================
    // ПРОГРЕСС
    // ==============================

    function updateProgress() {

        const total = components.length;

        ui.progressCount.textContent =
            `${studied.size} / ${total}`;

        const percent = studied.size / total * 100;

        ui.progressFill.style.width =
            `${percent}%`;

        if (studied.size === total) {

            ui.progressFill.style.background =
                "#39e58c";
        }
    }

    function showNotification(text) {

        clearTimeout(notificationTimer);

        ui.notification.textContent = text;

        ui.notification.classList.remove("hidden");

        notificationTimer = setTimeout(() => {

            ui.notification.classList.add("hidden");

        }, 2500);
    }

    // ==============================
    // ПОДГОТОВКА МОДЕЛИ ДЛЯ ОСМОТРА
    // ==============================

    function prepareModel(component) {

        const clone = component.clone(true);

        clone.visible = true;

        clone.position.set(0, 0, 0);

        clone.rotation.set(0, 0, 0);

        clone.updateMatrixWorld(true);

        // Определяем реальные размеры модели

        const bounds = new THREE.Box3()
            .setFromObject(clone);

        const size = new THREE.Vector3();

        const center = new THREE.Vector3();

        bounds.getSize(size);
        bounds.getCenter(center);

        const maxSize = Math.max(
            size.x,
            size.y,
            size.z
        );

        // Обёртка нужна для корректной
        // центровки будущих GLB-моделей.

        const wrapper = new THREE.Group();

        clone.position.sub(center);

        wrapper.add(clone);

        // Все комплектующие независимо от их
        // исходных размеров приводятся к
        // удобному масштабу для осмотра.

        if (maxSize > 0) {

            wrapper.scale.setScalar(
                1.15 / maxSize
            );
        }

        return wrapper;
    }

    // ==============================
    // ВЗЯТЬ КОМПЛЕКТУЮЩЕЕ
    // ==============================

    function startInspection(component) {
if (!interactionEnabled) return;
        if (!component || selected) return;

        if (!desktop.controls.isLocked) return;

        if (renderer.xr.isPresenting) return;

        setHovered(null);

        selected = component;

        // Блокируем поворот камеры мышью.

        previousPointerSpeed =
            desktop.controls.pointerSpeed;

        desktop.controls.pointerSpeed = 0;

        // Создаём модель для осмотра.

        inspectionModel = prepareModel(selected);

        rotationGroup.add(inspectionModel);

        // Скрываем оригинал на стенде.

        selected.visible = false;

        // Начальное положение и масштаб.

        rotationGroup.rotation.set(
            -0.15,
            -0.25,
            0
        );

        targetZoom = 1;
        currentZoom = 0.15;

        holder.scale.setScalar(currentZoom);

        isRotating = false;

        // Обновляем интерфейс.

        updateInfo(selected);

        ui.crosshair.classList.add("hidden");

        ui.hint.classList.add("hidden");

        ui.normalControls.classList.add("hidden");

        ui.inspectionPanel.classList.remove("hidden");

        ui.inspectionControls.classList.remove("hidden");

        ui.location.textContent =
            "Осмотр комплектующего";
    }

    // ==============================
    // ВЕРНУТЬ КОМПЛЕКТУЮЩЕЕ
    // ==============================

    function stopInspection(markStudied = true) {

        if (!selected) return;

        const id = selected.userData.id;

        // Возвращаем исходную модель.

        selected.visible = true;

        // Удаляем копию из сцены осмотра.
        // Геометрию и материалы не удаляем,
        // поскольку они общие с оригиналом.

        if (inspectionModel) {

            rotationGroup.remove(inspectionModel);

            inspectionModel = null;
        }

        desktop.controls.pointerSpeed =
            previousPointerSpeed;

        isRotating = false;

        if (markStudied && !studied.has(id)) {

            studied.add(id);

            selected.userData.studied = true;

            updateProgress();

            if (studied.size === components.length) {

                showNotification(
                    "✓ Все комплектующие изучены!"
                );

            } else {

                showNotification(
                    `✓ Изучено: ${COMPONENT_DATA[id].name}`
                );
            }
        }

        selected = null;

        ui.crosshair.classList.remove("hidden");

        ui.normalControls.classList.remove("hidden");

        ui.inspectionPanel.classList.add("hidden");

        ui.inspectionControls.classList.add("hidden");

        ui.location.textContent =
            "Выставочная лаборатория";
    }

    // ==============================
    // СБРОС ВРАЩЕНИЯ
    // ==============================

    function resetInspection() {

        if (!selected) return;

        rotationGroup.rotation.set(
            0,
            0,
            0
        );

        targetZoom = 1;
    }

    // ==============================
    // КЛАВИАТУРА
    // ==============================

    window.addEventListener("keydown", event => {

        if (event.repeat) return;

        if (!desktop.controls.isLocked) return;

        if (renderer.xr.isPresenting) return;

        if (event.code === "KeyE") {

            if (selected) {

                stopInspection();

            } else if (hovered) {

                startInspection(hovered);
            }
        }

        if (event.code === "KeyQ") {

            stopInspection();
        }

        if (event.code === "KeyR") {

            resetInspection();
        }
    });

    // ==============================
    // КНОПКИ МЫШИ
    // ==============================

    window.addEventListener("mousedown", event => {

        if (!desktop.controls.isLocked) return;

        if (renderer.xr.isPresenting) return;

        if (event.button !== 0) return;

        if (selected) {

            isRotating = true;

        } else if (hovered) {

            startInspection(hovered);
        }
    });

    window.addEventListener("mouseup", event => {

        if (event.button === 0) {

            isRotating = false;
        }
    });

    window.addEventListener("blur", () => {

        isRotating = false;
    });

    // ==============================
    // ВРАЩЕНИЕ ПРЕДМЕТА
    // ==============================

    window.addEventListener("mousemove", event => {

        if (!selected || !isRotating) return;

        if (!desktop.controls.isLocked) return;

        // Вращение вокруг осей наблюдателя,
        // а не локальных осей самой детали.

        rotationGroup.rotateOnWorldAxis(
            new THREE.Vector3(0, 1, 0),
            event.movementX * ROTATION_SPEED
        );

        rotationGroup.rotateOnWorldAxis(
            new THREE.Vector3(1, 0, 0),
            event.movementY * ROTATION_SPEED
        );
    });

    // ==============================
    // МАСШТАБИРОВАНИЕ
    // ==============================

    window.addEventListener("wheel", event => {

        if (!selected) return;

        event.preventDefault();

        targetZoom -= event.deltaY * 0.001;

        targetZoom = THREE.MathUtils.clamp(
            targetZoom,
            MIN_ZOOM,
            MAX_ZOOM
        );

    }, {
        passive: false
    });

    // ==============================
    // ВЫХОД ПО ESC
    // ==============================

    desktop.controls.addEventListener(
        "unlock",
        () => {

            stopInspection(false);

            setHovered(null);
        }
    );

    // ==============================
    // ИЗМЕНЕНИЕ РАЗМЕРА ЭКРАНА
    // ==============================

    function updateInspectionCamera() {

        const aspect =
            window.innerWidth / window.innerHeight;

        inspectionCamera.aspect = aspect;

        inspectionCamera.updateProjectionMatrix();

        // Размещаем предмет правее центра,
        // освобождая место для карточки.

        const visibleHeight =
            2 *
            Math.tan(
                THREE.MathUtils.degToRad(
                    inspectionCamera.fov / 2
                )
            ) *
            inspectionCamera.position.z;

        const visibleWidth =
            visibleHeight * aspect;

        holder.position.set(
            visibleWidth * 0.14,
            0.07,
            0
        );
    }

    updateInspectionCamera();

    window.addEventListener(
        "resize",
        updateInspectionCamera
    );

    // ==============================
    // ОБНОВЛЕНИЕ КАЖДЫЙ КАДР
    // ==============================

    function update(delta) {

        if (renderer.xr.isPresenting) return;

        if (selected) {

            // Плавное появление и масштабирование.

            currentZoom = THREE.MathUtils.damp(
                currentZoom,
                targetZoom,
                12,
                delta
            );

            holder.scale.setScalar(currentZoom);

        } else {

            updateRaycast();
        }
    }

    // ==============================
    // ОТРИСОВКА ПРЕДМЕТА В РУКАХ
    // ==============================

    function render() {

        if (!selected) return;

        if (renderer.xr.isPresenting) return;

        const oldAutoClear = renderer.autoClear;

        renderer.autoClear = false;

        // Убираем информацию о глубине комнаты,
        // чтобы модель не пересекалась со стенами.

        renderer.clearDepth();

        renderer.render(
            inspectionScene,
            inspectionCamera
        );

        renderer.autoClear = oldAutoClear;
    }

    updateProgress();

    // ==============================
    // ПУБЛИЧНЫЙ ИНТЕРФЕЙС
    // ==============================

    return {
        setEnabled(value) {

        interactionEnabled = value;

        if (!value) {

            setHovered(null);

            if (selected) {

                stopInspection(false);
            }
        }
    },

        update,

        render,

        startInspection,

        stopInspection,

        isInspecting() {
            return selected !== null;
        },

        getStudiedCount() {
            return studied.size;
        },

        isCompleted() {
            return studied.size === components.length;
        },

        getSelected() {
            return selected;
        }
    };
}
