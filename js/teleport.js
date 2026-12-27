import * as THREE from "three";
import { CONFIG } from "./config.js";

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
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const group = new THREE.Group();
    group.name = "teleport-waypoints";
    // На мобилках маркеры активны всегда для удобного перемещения
    group.visible = isTouchDevice;
    scene.add(group);

    const waypoints = [];
    let hoveredWaypoint = null;
    const raycaster = new THREE.Raycaster();
    const tempMatrix = new THREE.Matrix4();

    WAYPOINTS.forEach(pt => {
        const marker = new THREE.Group();
        marker.position.set(pt.x, 0.015, pt.z);
        marker.userData = { ...pt, isWaypoint: true };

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

        const hitGeom = new THREE.CylinderGeometry(0.55, 0.55, 0.15, 16);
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
        if (renderer.xr.isPresenting) {
            xrRig.position.set(point.x, 0, point.z);
        } else {
            camera.position.set(point.x, CONFIG.player.height, point.z);
        }
    }

    // Тап по маркеру на телефоне
    window.addEventListener("click", (e) => {
        if (renderer.xr.isPresenting || !isTouchDevice) return;
        const mouse = new THREE.Vector2(
            (e.clientX / window.innerWidth) * 2 - 1,
            -(e.clientY / window.innerHeight) * 2 + 1
        );
        raycaster.setFromCamera(mouse, camera);
        const targets = waypoints.map(w => w.children[2]);
        const hits = raycaster.intersectObjects(targets, false);
        if (hits.length > 0) {
            teleportTo(hits[0].object.userData.parentMarker.userData);
        }
    });

    function update(time) {
        const pulse = 1.0 + Math.sin(time * 3.5) * 0.05;
        waypoints.forEach(w => {
            w.scale.set(pulse, 1, pulse);
        });
    }

    return {
        update,
        onSessionStart() { group.visible = true; },
        onSessionEnd() { group.visible = isTouchDevice; },
        teleportTo
    };
}
