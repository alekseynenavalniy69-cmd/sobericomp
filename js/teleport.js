import * as THREE from "three";
import { CONFIG } from "./config.js";

// Координаты точек телепортации
const WAYPOINTS = [
    { id: "spawn", name: "Вход", x: 0, z: 3.5 },
    { id: "workbench", name: "Верстак", x: 0, z: 1.25 },
    { id: "cpu", name: "Процессор", x: -3.0, z: -2.4 },
    { id: "ram", name: "ОЗУ", x: 0.0, z: -2.4 },
    { id: "gpu", name: "Видеокарта", x: 3.0, z: -2.4 },
    { id: "motherboard", name: "Материнская плата", x: -3.4, z: -1.6 },
    { id: "cooler", name: "Кулер", x: -3.4, z: 1.8 },
    { id: "ssd", name: "SSD", x: 3.4, z: -1.6 },
    { id: "psu", name: "Блок питания", x: 3.4, z: 1.8 },
    { id: "case", name: "Корпус", x: -3.5, z: 2.4 }
];

export function createTeleport(scene, renderer, xrRig, camera) {
    const group = new THREE.Group();
    group.name = "teleport-waypoints";
    // По умолчанию точки видны только в VR
    group.visible = false;
    scene.add(group);

    const waypoints = [];
    let hoveredWaypoint = null;

    const raycaster = new THREE.Raycaster();
    const tempMatrix = new THREE.Matrix4();

    // Создание визуального маркера точки
    WAYPOINTS.forEach(pt => {
        const marker = new THREE.Group();
        marker.position.set(pt.x, 0.015, pt.z);
        marker.userData = { ...pt, isWaypoint: true };

        // 1. Внешнее светящееся кольцо
        const ringGeom = new THREE.RingGeometry(0.32, 0.40, 32);
        ringGeom.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x00d9ff,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide
        });
        const ringMesh = new THREE.Mesh(ringGeom, ringMat);
        marker.add(ringMesh);

        // 2. Внутренний пульсирующий диск
        const centerGeom = new THREE.CircleGeometry(0.12, 24);
        centerGeom.rotateX(-Math.PI / 2);
        const centerMat = new THREE.MeshBasicMaterial({
            color: 0x00d9ff,
            transparent: true,
            opacity: 0.75,
            side: THREE.DoubleSide
        });
        const centerMesh = new THREE.Mesh(centerGeom, centerMat);
        marker.add(centerMesh);

        // 3. Невидимый хитбокс для легкого прицеливания лазером
        const hitGeom = new THREE.CylinderGeometry(0.55, 0.55, 0.1, 16);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitMesh = new THREE.Mesh(hitGeom, hitMat);
        hitMesh.userData.parentMarker = marker;
        marker.add(hitMesh);

        marker.userData.ring = ringMesh;
        marker.userData.center = centerMesh;

        group.add(marker);
        waypoints.push(marker);
    });

    function teleportTo(point) {
        if (!point) return;

        // В WebXR перемещается сам риг игрока
        xrRig.position.set(point.x, 0, point.z);

        // Короткая визуальная вспышка маркера при прыжке
        if (hoveredWaypoint) {
            const center = hoveredWaypoint.userData.center;
            center.material.color.setHex(0xffffff);
            setTimeout(() => {
                if (center) center.material.color.setHex(0x00d9ff);
            }, 120);
        }
    }

    function updateRaycast(controller) {
        if (!renderer.xr.isPresenting || !controller) return;

        tempMatrix.identity().extractRotation(controller.matrixWorld);
        raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
        raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
        raycaster.far = 10; // Телепортироваться можно издалека

        const targets = waypoints.map(w => w.children[2]); // хитбоксы
        const hits = raycaster.intersectObjects(targets, false);

        if (hits.length > 0) {
            const hitMarker = hits[0].object.userData.parentMarker;
            if (hoveredWaypoint !== hitMarker) {
                clearHover();
                hoveredWaypoint = hitMarker;
                // Подсветка при наведении: цвет мяты + увеличение
                hoveredWaypoint.userData.ring.material.color.setHex(0x39e58c);
                hoveredWaypoint.userData.center.material.color.setHex(0x39e58c);
                hoveredWaypoint.userData.ring.material.opacity = 0.95;
            }
        } else {
            clearHover();
        }
    }

    function clearHover() {
        if (hoveredWaypoint) {
            hoveredWaypoint.userData.ring.material.color.setHex(0x00d9ff);
            hoveredWaypoint.userData.center.material.color.setHex(0x00d9ff);
            hoveredWaypoint.userData.ring.material.opacity = 0.55;
            hoveredWaypoint = null;
        }
    }

    // =====================================
    // ОБРАБОТКА КОНТРОЛЛЕРОВ
    // =====================================
    function onSelect(event) {
        if (hoveredWaypoint) {
            teleportTo(hoveredWaypoint.userData);
        }
    }

    for (let i = 0; i < 2; i++) {
        const controller = renderer.xr.getController(i);
        controller.addEventListener("select", onSelect);
    }

    function update(time) {
        if (!renderer.xr.isPresenting) return;

        const pulse = 1.0 + Math.sin(time * 3.5) * 0.05;
        waypoints.forEach(w => {
            if (w === hoveredWaypoint) {
                w.scale.set(1.15, 1, 1.15);
            } else {
                w.scale.set(pulse, 1, pulse);
            }
        });

        const activeCtrl = renderer.xr.getController(0);
        updateRaycast(activeCtrl);
    }

    return {
        update,
        onSessionStart() {
            group.visible = true;
        },
        onSessionEnd() {
            group.visible = false;
            clearHover();
        },
        getWaypoints() {
            return waypoints;
        }
    };
}
