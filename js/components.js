import { createModelInstance } from "./modelLoader.js";
import * as THREE from "three";
import { CONFIG } from "./config.js";

function addBox(group, w, h, d, x, y, z, color) {

    const material = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.5,
        metalness: 0.25
    });

    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        material
    );

    mesh.position.set(x, y, z);

    group.add(mesh);

    return mesh;
}

function addFan(group, x, y, z, radius) {

    const fan = new THREE.Group();

    fan.position.set(x, y, z);

    group.add(fan);

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(
            radius,
            0.012,
            8,
            32
        ),
        new THREE.MeshStandardMaterial({
            color: 0x909eac
        })
    );

    fan.add(ring);

    for (let i = 0; i < 8; i++) {

        const angle = i * Math.PI / 4;

        const blade = addBox(
            fan,
            radius * 0.28,
            radius * 0.75,
            0.015,

            Math.sin(angle) * radius * 0.53,
            Math.cos(angle) * radius * 0.53,
            0,

            0x394657
        );

        blade.rotation.z = -angle + 0.25;
    }

    const center = new THREE.Mesh(
        new THREE.CylinderGeometry(
            radius * 0.25,
            radius * 0.25,
            0.035,
            24
        ),
        new THREE.MeshStandardMaterial({
            color: 0x8899aa
        })
    );

    center.rotation.x = Math.PI / 2;

    fan.add(center);
}

function createCPU() {

    const group = new THREE.Group();

    addBox(
        group,
        0.48, 0.48, 0.045,
        0, 0, 0,
        0x176747
    );

    addBox(
        group,
        0.38, 0.38, 0.04,
        0, 0, 0.035,
        0xd3dce3
    );

    for (let i = -4; i <= 4; i++) {

        for (let j = -4; j <= 4; j++) {

            addBox(
                group,
                0.023, 0.023, 0.012,
                i * 0.045,
                j * 0.045,
                -0.028,
                0xe7b94b
            );
        }
    }

    return group;
}

function createRAM() {

    const group = new THREE.Group();

    addBox(
        group,
        0.85, 0.21, 0.035,
        0, 0, 0,
        0x136647
    );

    for (let i = 0; i < 8; i++) {

        addBox(
            group,
            0.078, 0.125, 0.025,
            -0.35 + i * 0.1,
            0.015,
            0.025,
            0x151a22
        );
    }

    addBox(
        group,
        0.78, 0.035, 0.04,
        0, -0.115, 0,
        0xeac15c
    );

    return group;
}

function createGPU() {

    const group = new THREE.Group();

    addBox(
        group,
        0.94, 0.36, 0.16,
        0, 0, 0,
        0x1a2230
    );

    for (const x of [-0.3, 0, 0.3]) {

        addFan(group, x, 0, 0.09, 0.13);
    }

    addBox(
        group,
        0.5, 0.055, 0.035,
        -0.1, -0.2, 0,
        0xeac15c
    );

    addBox(
        group,
        0.035, 0.43, 0.2,
        -0.48, 0, 0,
        0xbac7d5
    );

    return group;
}

function createMotherboard() {

    const group = new THREE.Group();

    // Основа материнской платы

    const board = addBox(
        group,
        0.65, 0.73, 0.035,
        0, 0, 0,
        0x205347
    );

    board.name = "board-base";

    // ==============================
    // СОКЕТ ПРОЦЕССОРА
    // ==============================

    const socket = addBox(
        group,
        0.2, 0.2, 0.045,
        -0.05, 0.12, 0.035,
        0xb5c3ce
    );

    socket.name = "cpu-socket";

    socket.userData.slotType = "cpu";

    // ==============================
    // ОПЕРАТИВНАЯ ПАМЯТЬ
    // ==============================

    for (let i = 0; i < 4; i++) {

        const slot = addBox(
            group,
            0.022, 0.38, 0.05,

            0.13 + i * 0.04,
            0.115,
            0.035,

            i % 2 === 0
                ? 0x192433
                : 0x8393a8
        );

        slot.name = `ram-slot-${i}`;

        slot.userData.slotType = "ram";
    }

    // ==============================
    // PCI EXPRESS
    // ==============================

    for (let i = 0; i < 3; i++) {

        const slot = addBox(
            group,
            0.42, 0.025, 0.055,

            -0.03,
            -0.09 - i * 0.075,
            0.04,

            0x202735
        );

        slot.name = `pcie-slot-${i}`;

        slot.userData.slotType = "gpu";
    }

    // ==============================
    // РАЗЪЁМ M.2
    // ==============================

    const m2 = addBox(
        group,
        0.16, 0.025, 0.035,

        -0.07,
        -0.035,
        0.03,

        0x8899aa
    );

    m2.name = "m2-slot";

    m2.userData.slotType = "ssd";

    // ==============================
    // ЗАДНЯЯ ПАНЕЛЬ
    // ==============================

    addBox(
        group,
        0.075, 0.32, 0.09,
        -0.29, 0.12, 0.05,
        0xacbac9
    );

    return group;
}
// ==============================
// ТВЕРДОТЕЛЬНЫЙ НАКОПИТЕЛЬ SSD
// ==============================

function createSSD() {

    const group = new THREE.Group();

    // Основная плата SSD

    addBox(
        group,
        0.72, 0.2, 0.03,
        0, 0, 0,
        0x145a4b
    );

    // Микросхемы памяти

    for (const x of [-0.2, 0, 0.2]) {

        addBox(
            group,
            0.15, 0.14, 0.025,
            x, 0, 0.02,
            0x161c27
        );
    }

    // Контакты подключения

    addBox(
        group,
        0.055, 0.17, 0.035,
        0.36, 0, 0,
        0xeac15c
    );

    return group;
}
function createPSU() {

    const group = new THREE.Group();

    addBox(
        group,
        0.55, 0.42, 0.48,
        0, 0, 0,
        0x222c38
    );

    addFan(group, 0, 0, 0.25, 0.17);

    return group;
}

function createCooler() {

    const group = new THREE.Group();

    for (let i = 0; i < 15; i++) {

        addBox(
            group,
            0.43, 0.015, 0.3,
            0,
            -0.21 + i * 0.03,
            0,
            0xabbac8
        );
    }

    addFan(group, 0, 0, 0.165, 0.2);

    addBox(
        group,
        0.24, 0.06, 0.24,
        0, -0.28, 0,
        0xc28b5e
    );

    return group;
}

function createCase() {

    const group = new THREE.Group();

    // Задняя стенка

    addBox(
        group,
        0.48, 0.78, 0.04,
        0, 0, -0.23,
        0x202b39
    );

    // Верх и низ

    for (const y of [-0.37, 0.37]) {

        addBox(
            group,
            0.48, 0.04, 0.5,
            0, y, 0,
            0x344457
        );
    }

    // Боковые стенки

    for (const x of [-0.22, 0.22]) {

        addBox(
            group,
            0.04, 0.78, 0.5,
            x, 0, 0,
            0x344457
        );
    }

    // Нижний отсек блока питания

    addBox(
        group,
        0.4, 0.14, 0.45,
        0, -0.28, 0,
        0x17202e
    );

    return group;
}

const factories = {
    cpu: createCPU,
    ram: createRAM,
    gpu: createGPU,
    motherboard: createMotherboard,
    ssd: createSSD,
    psu: createPSU,
    cooler: createCooler,
    case: createCase
};

export function createComponents(scene) {

    const components = [];

    CONFIG.pedestals.forEach((data, index) => {

        const model = createSwappableModel(data.id);

        model.position.set(
            data.x,
            1.52,
            data.z
        );

        model.rotation.y = data.rotation;

        model.userData = {
            id: data.id,
            name: data.name,
            baseHeight: 1.52,
            animationOffset: index,
            interactive: true
        };

        scene.add(model);

        components.push(model);
    });

    return components;
}

export function animateComponents(components, time, delta) {

    components.forEach(model => {

        model.rotation.y += delta * 0.45;

        model.position.y =
            model.userData.baseHeight +
            Math.sin(
                time * 1.5 +
                model.userData.animationOffset
            ) * 0.045;
    });
}

export function createAssemblyComponent(id) {

    const factory = factories[id];

    if (!factory) {

        throw new Error(
            `Неизвестное комплектующее: ${id}`
        );
    }

    const model = createSwappableModel(id);

    model.userData.id = id;

    model.userData.isAssemblyPart = true;

    model.userData.installed = false;

    return model;
}
// ==============================
// GLB-МОДЕЛИ ПОВЕРХ ЗАГЛУШЕК
// ==============================

// Открыть страницу с ?models=procedural,
// чтобы временно вернуть процедурные модели.
const USE_GLB_MODELS =
    new URLSearchParams(window.location.search).get("models") !== "procedural";

// Эти модели плоские: самая тонкая ось станет осью Z,
// как у процедурных заглушек.
const FLAT_MODELS = new Set([
    "cpu",
    "ram",
    "gpu",
    "motherboard",
    "ssd"
]);

// Ручная настройка после просмотра моделей.
// rotation — поворот в радианах по осям X, Y, Z.
// scale — дополнительный множитель размера.
const MODEL_CONFIG = {
    cpu:         { rotation: [0, 0, 0], scale: 1 },
    ram:         { rotation: [0, 0, 0], scale: 1 },
    gpu:         { rotation: [0, 0, 0], scale: 1 },
    motherboard: { rotation: [0, 0, 0], scale: 1 },
    ssd:         { rotation: [0, 0, 0], scale: 1 },
    psu:         { rotation: [0, 0, 0], scale: 1 },
    cooler:      { rotation: [0, 0, 0], scale: 1 },
    case:        { rotation: [0, 0, 0], scale: 1 }
};

// Границы объекта в системе координат его родителя.
// Не зависят от текущего положения объекта в мире.
// Границы объекта в системе координат его родителя.
function getBoundsInParentSpace(root) {

    // Обновляем матрицы всего поддерева, а не только корня.
    root.updateMatrixWorld(true);

    const box = new THREE.Box3();

    root.traverse(node => {

        if (!node.isMesh || !node.geometry) return;

        if (!node.geometry.boundingBox) {
            node.geometry.computeBoundingBox();
        }

        if (!node.geometry.boundingBox) return;

        const matrix = new THREE.Matrix4();

        let current = node;

        while (current && current !== root.parent) {
            matrix.premultiply(current.matrix);
            current = current.parent;
        }

        box.union(
            node.geometry.boundingBox
                .clone()
                .applyMatrix4(matrix)
        );
    });

    return box;
}

// Автоматический поворот плоских моделей:
// самая тонкая ось становится осью Z.
function getAutoOrientation(id, orient) {

    if (!FLAT_MODELS.has(id)) {
        return new THREE.Quaternion();
    }

    const size = getBoundsInParentSpace(orient)
        .getSize(new THREE.Vector3());

    const axes = [
        ["x", size.x],
        ["y", size.y],
        ["z", size.z]
    ];

    const thin = axes.reduce(
        (a, b) => (b[1] < a[1] ? b : a)
    )[0];

    if (thin === "y") {

        return new THREE.Quaternion().setFromEuler(
            new THREE.Euler(Math.PI / 2, 0, 0)
        );
    }

    if (thin === "x") {

        return new THREE.Quaternion().setFromEuler(
            new THREE.Euler(0, Math.PI / 2, 0)
        );
    }

    return new THREE.Quaternion();
}

async function attachGLBModel(outer, id, placeholder) {
 const glbBox = getBoundsInParentSpace(orient);
    if (glbBox.isEmpty()) {
    console.warn(`GLB ${id} не содержит геометрии, оставляем заглушку`);
    return;
}
    const glb = await createModelInstance(id);

    const config = MODEL_CONFIG[id] ?? {
        rotation: [0, 0, 0],
        scale: 1
    };

    // 1. Ориентация: сначала автоматическая,
    // затем ручная поправка из MODEL_CONFIG.

    const orient = new THREE.Group();

    orient.add(glb);

    orient.quaternion.identity();

    const autoRotation = getAutoOrientation(id, orient);

    const manualRotation = new THREE.Quaternion()
        .setFromEuler(
            new THREE.Euler(...config.rotation)
        );

    orient.quaternion
        .copy(manualRotation)
        .multiply(autoRotation);

    // 2. Подгонка размеров под заглушку

    const fit = new THREE.Group();

    fit.add(orient);

    const targetBox = getBoundsInParentSpace(placeholder);

    const targetSize = targetBox.getSize(new THREE.Vector3());

    const targetCenter = targetBox.getCenter(new THREE.Vector3());

    const glbBox = getBoundsInParentSpace(orient);

    const glbSize = glbBox.getSize(new THREE.Vector3());

    const glbCenter = glbBox.getCenter(new THREE.Vector3());

    const ratios = ["x", "y", "z"].map(axis =>
        glbSize[axis] > 0.0001
            ? targetSize[axis] / glbSize[axis]
            : Infinity
    );

    const scale = Math.min(...ratios) * config.scale;
if (!Number.isFinite(scale) || scale <= 0) {
    console.warn(`Не удалось вычислить масштаб для ${id}, оставляем заглушку`);
    return;
}
    fit.scale.setScalar(scale);

    fit.position
        .copy(targetCenter)
        .sub(glbCenter.clone().multiplyScalar(scale));

    // 3. Заменяем заглушку моделью.
    // Невидимые области установки остаются в outer.

    outer.remove(placeholder);

    outer.add(fit);

    console.info(
        `GLB ${id}: размер ${glbSize.x.toFixed(3)} × ${glbSize.y.toFixed(3)} × ${glbSize.z.toFixed(3)}, масштаб ${scale.toFixed(3)}`
    );
}

function createSwappableModel(id) {

    const outer = new THREE.Group();

    // Заглушка доступна сразу, поэтому сборка и осмотр
    // работают даже до окончания загрузки GLB.

    const placeholder = factories[id]();

    outer.add(placeholder);

    if (USE_GLB_MODELS) {

        attachGLBModel(outer, id, placeholder)
            .catch(error => {

                console.warn(
                    `Оставляем заглушку для ${id}:`,
                    error
                );
            });
    }

    return outer;
}
