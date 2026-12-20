import * as THREE from "three";
import { CONFIG } from "./config.js";

function box(parent, w, h, d, x, y, z, color, glow = false) {

    const geometry = new THREE.BoxGeometry(w, h, d);

    const material = glow
        ? new THREE.MeshBasicMaterial({ color })
        : new THREE.MeshStandardMaterial({
            color,
            roughness: 0.75,
            metalness: 0.15
        });

    const mesh = new THREE.Mesh(geometry, material);

    mesh.position.set(x, y, z);

    parent.add(mesh);

    return mesh;
}

function createLabel(text, width, height) {

    const canvas = document.createElement("canvas");

    canvas.width = 1024;
    canvas.height = 160;

    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#101d2e";
    ctx.fillRect(0, 0, 1024, 160);

    ctx.fillStyle = "#00d9ff";
    ctx.fillRect(0, 152, 1024, 8);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 58px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(text, 512, 78, 960);

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;

    const material = new THREE.MeshBasicMaterial({
        map: texture
    });

    const label = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        material
    );

    return label;
}

export function createRoom(scene) {

    const { width, depth, height } = CONFIG.room;
    const colors = CONFIG.colors;

    const obstacles = [];

    // Пол

    box(
        scene,
        width, 0.1, depth,
        0, -0.05, 0,
        colors.floor
    );

    // Потолок

    box(
        scene,
        width, 0.1, depth,
        0, height + 0.05, 0,
        colors.ceiling
    );

    // Передняя и задняя стены

    for (const side of [-1, 1]) {

        box(
            scene,
            width, height, 0.1,
            0, height / 2, side * (depth / 2 + 0.05),
            colors.wall
        );

        // Горизонтальные LED-полосы

        for (const y of [0.15, 3.65]) {

            box(
                scene,
                width, 0.035, 0.04,
                0, y, side * (depth / 2 - 0.02),
                colors.accent,
                true
            );
        }
    }

    // Боковые стены

    for (const side of [-1, 1]) {

        box(
            scene,
            0.1, height, depth,
            side * (width / 2 + 0.05), height / 2, 0,
            colors.wall
        );

        for (const y of [0.15, 3.65]) {

            box(
                scene,
                0.04, 0.035, depth,
                side * (width / 2 - 0.02), y, 0,
                colors.accent,
                true
            );
        }

        // Декоративные настенные панели

        for (let z = -4; z <= 4; z += 2) {

            box(
                scene,
                0.06, 2.8, 1.85,
                side * (width / 2 - 0.04), 1.95, z,
                0x39495e
            );
        }
    }

    // Разметка пола

    for (let x = -5; x <= 5; x++) {

        box(
            scene,
            0.012, 0.003, depth,
            x, 0.002, 0,
            0x43556b
        );
    }

    for (let z = -4; z <= 4; z++) {

        box(
            scene,
            width, 0.003, 0.012,
            0, 0.002, z,
            0x43556b
        );
    }

    // Потолочные светильники

    for (const x of [-4, 0, 4]) {

        for (const z of [-3, 0, 3]) {

            box(
                scene,
                2.6, 0.08, 0.55,
                x, 3.94, z,
                0x172332
            );

            box(
                scene,
                2.45, 0.03, 0.42,
                x, 3.885, z,
                colors.light,
                true
            );
        }
    }

    // Логотип лаборатории

    const title = createLabel(
        "СОБЕРИКОМП",
        4.2,
        0.65
    );

    title.position.set(0, 3.05, -4.93);

    scene.add(title);

    // Стенды

    CONFIG.pedestals.forEach((data, index) => {

        const stand = new THREE.Group();

        stand.position.set(data.x, 0, data.z);
        stand.rotation.y = data.rotation;

        scene.add(stand);

        // Основание

        box(
            stand,
            1.1, 0.12, 1.1,
            0, 0.06, 0,
            0x172332
        );

        // Основная стойка

        box(
            stand,
            0.95, 0.78, 0.95,
            0, 0.51, 0,
            colors.pedestal
        );

        // Светящаяся полоса

        box(
            stand,
            1.08, 0.04, 1.08,
            0, 0.91, 0,
            colors.accent,
            true
        );

        // Столешница

        box(
            stand,
            1.15, 0.08, 1.15,
            0, 0.97, 0,
            colors.pedestalTop
        );

        // Название комплектующего

        const label = createLabel(
            data.name,
            1.45,
            0.23
        );

        label.position.set(0, 2.15, -0.48);

        stand.add(label);

        // Номер стенда

        const number = createLabel(
            String(index + 1).padStart(2, "0"),
            0.55,
            0.14
        );

        number.position.set(0, 0.57, 0.48);

        stand.add(number);

        obstacles.push({
            x: data.x,
            z: data.z,
            width: 1.15,
            depth: 1.15
        });
    });

    // Центральный рабочий стол

    box(
        scene,
        3, 0.12, 1.6,
        0, 0.85, 0,
        colors.table
    );

    box(
        scene,
        3.02, 0.035, 1.62,
        0, 0.775, 0,
        colors.accent,
        true
    );

    // Ножки стола

    for (const x of [-1.35, 1.35]) {

        for (const z of [-0.65, 0.65]) {

            box(
                scene,
                0.13, 0.8, 0.13,
                x, 0.4, z,
                0x172332
            );
        }
    }

    // Монитор

    box(
        scene,
        0.12, 0.4, 0.12,
        0, 1.1, -0.57,
        0x18212e
    );

    box(
        scene,
        1.25, 0.68, 0.08,
        0, 1.48, -0.57,
        0x101722
    );

    box(
        scene,
        1.16, 0.59, 0.01,
        0, 1.48, -0.525,
        0x142b40,
        true
    );

    // Интерактивный экран монитора

const monitorScreen = new THREE.Mesh(

    new THREE.PlaneGeometry(
        1.16,
        0.59
    ),

    new THREE.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false
    })
);

monitorScreen.position.set(
    0,
    1.48,
    -0.515
);

monitorScreen.name = "workstation-screen";

scene.add(monitorScreen);

    obstacles.push({
        x: 0,
        z: 0,
        width: 3,
        depth: 1.6
    });

    // Контур рабочей зоны на полу

    for (const z of [-1.25, 1.25]) {

        box(
            scene,
            3.9, 0.006, 0.025,
            0, 0.006, z,
            colors.accent,
            true
        );
    }

    for (const x of [-1.95, 1.95]) {

        box(
            scene,
            0.025, 0.006, 2.5,
            x, 0.006, 0,
            colors.accent,
            true
        );
    }

    return obstacles;
}

export function createLighting(scene) {

    const hemisphere = new THREE.HemisphereLight(
        0xffffff,
        0x526582,
        1.8
    );

    scene.add(hemisphere);

    const mainLight = new THREE.DirectionalLight(
        0xffffff,
        1.8
    );

    mainLight.position.set(3, 7, 4);

    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(
        0x9bcfff,
        0.8
    );

    fillLight.position.set(-4, 5, -3);

    scene.add(fillLight);

    const centerLight = new THREE.PointLight(
        0x99ddff,
        12,
        8
    );

    centerLight.position.set(0, 3.3, 0);

    scene.add(centerLight);
}
