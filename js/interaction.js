import * as THREE from "three";
import { COMPONENT_DATA } from "./componentData.js";

export function createInteraction(camera, renderer, components, desktop) {
    // ==============================
    // НАСТРОЙКИ
    // ==============================
    const MAX_DISTANCE_DESKTOP = 2.6;
    const MAX_DISTANCE_XR = 3.5;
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

    // WebXR контроллеры
    const xrControllers = [];
    let activeXRController = null;
    const tempMatrix = new THREE.Matrix4();

    // ==============================
    // RAYCASTER
    // ==============================
    const raycaster = new THREE.Raycaster();
    const screenCenter = new THREE.Vector2(0, 0);

    // ==============================
    // ЭЛЕМЕНТЫ ИНТЕРФЕЙСА
    // ==============================
    const ui = {
        crosshair: document.getElementById("crosshair"),
        hint: document.getElementById("interaction-hint"),
        hintName: document.getElementById("interaction-name"),
        inspectionPanel: document.getElementById("inspection-panel"),
        inspectionControls: document.getElementById("inspection-controls"),
        normalControls: document.getElementById("normal-controls"),
        location: document.getElementById("location-text"),
        progressCount: document.getElementById("progress-count"),
        progressFill: document.getElementById("progress-fill"),
        notification: document.getElementById("notification"),
        number: document.getElementById("info-number"),
        title: document.getElementById("info-title"),
        short: document.getElementById("info-short"),
        description: document.getElementById("info-description"),
        installation: document.getElementById("info-installation"),
        slot: document.getElementById("info-slot"),
        fact: document.getElementById("info-fact")
    };

    // ==============================
    // ОТДЕЛЬНАЯ СЦЕНА ОСМОТРА (ДЛЯ ПК)
    // ==============================
    const inspectionScene = new THREE.Scene();
    const inspectionCamera = new THREE.PerspectiveCamera(
        45,
        window.innerWidth / window.innerHeight,
        0.01,
        20
    );
    inspectionCamera.position.set(0, 0, 3);

    const holder = new THREE.Group();
    inspectionScene.add(holder);

    const rotationGroup = new THREE.Group();
    holder.add(rotationGroup);

    const ambient = new THREE.HemisphereLight(0xffffff, 0x8ba0bd, 2);
    inspectionScene.add(ambient);
    const mainLight = new THREE.DirectionalLight(0xffffff, 2.4);
    mainLight.position.set(3, 4, 5);
    inspectionScene.add(mainLight);
    const rimLight = new THREE.DirectionalLight(0x7adfff, 1.5);
    rimLight.position.set(-4, 2, -3);
    inspectionScene.add(rimLight);

    // Точка привязки осмотра в VR (перед шлемом)
    const vrInspectionHolder = new THREE.Group();
    vrInspectionHolder.position.set(0, -0.05, -0.55);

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
                    copy.color.lerp(new THREE.Color(0x00d9ff), 0.25);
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
                highlighted.forEach(m => m.dispose());
            } else if (highlighted) {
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
            if (ui.crosshair) ui.crosshair.classList.add("active");
            if (ui.hint) {
                ui.hint.classList.remove("hidden");
                if (ui.hintName) ui.hintName.textContent = hovered.userData.name || "Деталь";
            }
        } else {
            if (ui.crosshair) ui.crosshair.classList.remove("active");
            if (ui.hint) ui.hint.classList.add("hidden");
        }
    }

    function findComponentRoot(object) {
        while (object && !components.includes(object)) {
            object = object.parent;
        }
        return object || null;
    }

    // Raycast для ПК (из центра камеры)
    function updateDesktopRaycast() {
        if (!interactionEnabled || selected || !desktop.controls.isLocked) {
            setHovered(null);
            return;
        }

        camera.updateMatrixWorld();
        raycaster.setFromCamera(screenCenter, camera);
        raycaster.far = MAX_DISTANCE_DESKTOP;

        const visibleComponents = components.filter(c => c.visible);
        const hits = raycaster.intersectObjects(visibleComponents, true);

        if (hits.length === 0) {
            setHovered(null);
            return;
        }

        setHovered(findComponentRoot(hits[0].object));
    }

    // Raycast для WebXR (по лучу контроллера)
    function updateXRRaycast() {
        if (!interactionEnabled || selected) {
            setHovered(null);
            return;
        }

        const controller = activeXRController || xrControllers[0];
        if (!controller) {
            setHovered(null);
            return;
        }

        tempMatrix.identity().extractRotation(controller.matrixWorld);
        raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
        raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
        raycaster.far = MAX_DISTANCE_XR;

        const visibleComponents = components.filter(c => c.visible);
        const hits = raycaster.intersectObjects(visibleComponents, true);

        if (hits.length === 0) {
            setHovered(null);
            return;
        }

        setHovered(findComponentRoot(hits[0].object));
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

        const bounds = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        bounds.getSize(size);
        bounds.getCenter(center);
        const maxSize = Math.max(size.x, size.y, size.z);

        const wrapper = new THREE.Group();
        clone.position.sub(center);
        wrapper.add(clone);

        if (maxSize > 0) {
            wrapper.scale.setScalar(1.15 / maxSize);
        }
        return wrapper;
    }

    // ==============================
    // ОБРАЗОВАТЕЛЬНАЯ КАРТОЧКА
    // ==============================
    function updateInfo(component) {
        const id = component.userData.id;
        const data = COMPONENT_DATA[id];
        if (!data) return;

        if (ui.number) ui.number.textContent = `${data.number} / 08`;
        if (ui.title) ui.title.textContent = data.name;
        if (ui.short) ui.short.textContent = data.shortName;
        if (ui.description) ui.description.textContent = data.description;
        if (ui.installation) ui.installation.textContent = data.installation;
        if (ui.slot) ui.slot.textContent = data.slot;
        if (ui.fact) ui.fact.textContent = data.fact;
    }

    function updateProgress() {
        const total = components.length;
        if (ui.progressCount) ui.progressCount.textContent = `${studied.size} / ${total}`;
        const percent = (studied.size / total) * 100;
        if (ui.progressFill) {
            ui.progressFill.style.width = `${percent}%`;
            if (studied.size === total) {
                ui.progressFill.style.background = "#39e58c";
            }
        }
    }

    function showNotification(text) {
        if (!ui.notification) return;
        clearTimeout(notificationTimer);
        ui.notification.textContent = text;
        ui.notification.classList.remove("hidden");
        notificationTimer = setTimeout(() => {
            ui.notification.classList.add("hidden");
        }, 2500);
    }

    // ==============================
    // ВЗЯТЬ КОМПЛЕКТУЮЩЕЕ
    // ==============================
    function startInspection(component) {
        if (!interactionEnabled || !component || selected) return;
        if (!renderer.xr.isPresenting && !desktop.controls.isLocked) return;

        setHovered(null);
        selected = component;

        if (!renderer.xr.isPresenting) {
            previousPointerSpeed = desktop.controls.pointerSpeed;
            desktop.controls.pointerSpeed = 0;
        }

        inspectionModel = prepareModel(selected);
        selected.visible = false;

        if (renderer.xr.isPresenting) {
            // Режим VR: вешаем перед шлемом
            camera.add(vrInspectionHolder);
            vrInspectionHolder.rotation.set(0, 0, 0);
            vrInspectionHolder.add(inspectionModel);
            // Масштаб для комфортного обзора в шлеме
            inspectionModel.scale.multiplyScalar(0.4);
        } else {
            // Режим Desktop: отдельная сцена и UI карточка
            rotationGroup.add(inspectionModel);
            rotationGroup.rotation.set(-0.15, -0.25, 0);
            targetZoom = 1;
            currentZoom = 0.15;
            holder.scale.setScalar(currentZoom);
            isRotating = false;

            updateInfo(selected);
            if (ui.crosshair) ui.crosshair.classList.add("hidden");
            if (ui.hint) ui.hint.classList.add("hidden");
            if (ui.normalControls) ui.normalControls.classList.add("hidden");
            if (ui.inspectionPanel) ui.inspectionPanel.classList.remove("hidden");
            if (ui.inspectionControls) ui.inspectionControls.classList.remove("hidden");
            if (ui.location) ui.location.textContent = "Осмотр комплектующего";
        }
    }

    // ==============================
    // ВЕРНУТЬ КОМПЛЕКТУЮЩЕЕ
    // ==============================
    function stopInspection(markStudied = true) {
        if (!selected) return;
        const id = selected.userData.id;

        selected.visible = true;

        if (inspectionModel) {
            if (renderer.xr.isPresenting) {
                vrInspectionHolder.remove(inspectionModel);
                camera.remove(vrInspectionHolder);
            } else {
                rotationGroup.remove(inspectionModel);
            }
            inspectionModel = null;
        }

        if (!renderer.xr.isPresenting) {
            desktop.controls.pointerSpeed = previousPointerSpeed;
        }
        isRotating = false;

        if (markStudied && id && !studied.has(id)) {
            studied.add(id);
            selected.userData.studied = true;
            updateProgress();
            const compName = COMPONENT_DATA[id] ? COMPONENT_DATA[id].name : "Деталь";
            if (studied.size === components.length) {
                showNotification("✓ Все комплектующие изучены!");
            } else {
                showNotification(`✓ Изучено: ${compName}`);
            }
        }

        selected = null;

        if (!renderer.xr.isPresenting) {
            if (ui.crosshair) ui.crosshair.classList.remove("hidden");
            if (ui.normalControls) ui.normalControls.classList.remove("hidden");
            if (ui.inspectionPanel) ui.inspectionPanel.classList.add("hidden");
            if (ui.inspectionControls) ui.inspectionControls.classList.add("hidden");
            if (ui.location) ui.location.textContent = "Выставочная лаборатория";
        }
    }

    function resetInspection() {
        if (!selected || renderer.xr.isPresenting) return;
        rotationGroup.rotation.set(0, 0, 0);
        targetZoom = 1;
    }

    // ==============================
    // ОБРАБОТЧИКИ ПК (МЫШЬ + КЛАВИАТУРА)
    // ==============================
    window.addEventListener("keydown", event => {
        if (event.repeat || renderer.xr.isPresenting) return;
        if (!desktop.controls.isLocked) return;

        if (event.code === "KeyE") {
            if (selected) stopInspection();
            else if (hovered) startInspection(hovered);
        }
        if (event.code === "KeyQ") stopInspection();
        if (event.code === "KeyR") resetInspection();
    });

    window.addEventListener("mousedown", event => {
        if (renderer.xr.isPresenting || !desktop.controls.isLocked) return;
        if (event.button !== 0) return;

        if (selected) {
            isRotating = true;
        } else if (hovered) {
            startInspection(hovered);
        }
    });

    window.addEventListener("mouseup", event => {
        if (event.button === 0) isRotating = false;
    });

    window.addEventListener("mousemove", event => {
        if (!selected || !isRotating || renderer.xr.isPresenting) return;
        if (!desktop.controls.isLocked) return;

        rotationGroup.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), event.movementX * ROTATION_SPEED);
        rotationGroup.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), event.movementY * ROTATION_SPEED);
    });

    window.addEventListener("wheel", event => {
        if (!selected || renderer.xr.isPresenting) return;
        event.preventDefault();
        targetZoom -= event.deltaY * 0.001;
        targetZoom = THREE.MathUtils.clamp(targetZoom, MIN_ZOOM, MAX_ZOOM);
    }, { passive: false });

    desktop.controls.addEventListener("unlock", () => {
        if (!renderer.xr.isPresenting) {
            stopInspection(false);
            setHovered(null);
        }
    });

    // ==============================
    // ПОДДЕРЖКА WEBXR КОНТРОЛЛЕРОВ
    // ==============================
    function buildControllerRay() {
        const geometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, -1)
        ]);
        const material = new THREE.LineBasicMaterial({
            color: 0x00d9ff,
            transparent: true,
            opacity: 0.65
        });
        const line = new THREE.Line(geometry, material);
        line.name = "xr-ray";
        line.scale.z = MAX_DISTANCE_XR;
        return line;
    }

    function onXRSelectStart(event) {
        activeXRController = event.target;
        if (selected) {
            stopInspection();
        } else if (hovered) {
            startInspection(hovered);
        }
    }

    function setupXRControllers() {
        for (let i = 0; i < 2; i++) {
            const controller = renderer.xr.getController(i);
            controller.addEventListener("selectstart", onXRSelectStart);
            controller.addEventListener("select", () => { activeXRController = controller; });
            
            // Проверяем, добавлен ли уже луч, чтобы не дублировать
            if (!controller.getObjectByName("xr-ray")) {
                controller.add(buildControllerRay());
            }
            xrControllers.push(controller);
        }
    }

    setupXRControllers();

    // ==============================
    // РЕСАЙЗ КАМЕРЫ ОСМОТРА
    // ==============================
    function updateInspectionCamera() {
        const aspect = window.innerWidth / window.innerHeight;
        inspectionCamera.aspect = aspect;
        inspectionCamera.updateProjectionMatrix();

        const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(inspectionCamera.fov / 2)) * inspectionCamera.position.z;
        const visibleWidth = visibleHeight * aspect;
        holder.position.set(visibleWidth * 0.14, 0.07, 0);
    }

    updateInspectionCamera();
    window.addEventListener("resize", updateInspectionCamera);

    // ==============================
    // ОБНОВЛЕНИЕ КАЖДЫЙ КАДР
    // ==============================
    function update(delta) {
        if (renderer.xr.isPresenting) {
            if (selected && inspectionModel) {
                // Плавное авто-вращение в VR перед глазами
                vrInspectionHolder.rotation.y += delta * 0.6;
            } else {
                updateXRRaycast();
            }
            return;
        }

        // Десктоп режим
        if (selected) {
            currentZoom = THREE.MathUtils.damp(currentZoom, targetZoom, 12, delta);
            holder.scale.setScalar(currentZoom);
        } else {
            updateDesktopRaycast();
        }
    }

    // ==============================
    // ОТРИСОВКА (ТОЛЬКО ПК)
    // ==============================
    function render() {
        if (!selected || renderer.xr.isPresenting) return;

        const oldAutoClear = renderer.autoClear;
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(inspectionScene, inspectionCamera);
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
                if (selected) stopInspection(false);
            }
        },
        setupXR(controller1, controller2) {
            if (controller1 && !xrControllers.includes(controller1)) {
                controller1.addEventListener("selectstart", onXRSelectStart);
                controller1.add(buildControllerRay());
                xrControllers.push(controller1);
            }
            if (controller2 && !xrControllers.includes(controller2)) {
                controller2.addEventListener("selectstart", onXRSelectStart);
                controller2.add(buildControllerRay());
                xrControllers.push(controller2);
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
