import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();

const modelUrls = Object.fromEntries(
    [
        "case",
        "cooler",
        "cpu",
        "gpu",
        "motherboard",
        "psu",
        "ram",
        "ssd"
    ].map(id => [
        id,
        new URL(`../assets/models/${id}.glb`, import.meta.url).href
    ])
);

// Храним Promise загрузки, чтобы одну GLB-файл
// не загружать повторно для стенда и сборки.
const modelPromises = new Map();

async function loadTemplate(id) {
    const url = modelUrls[id];

    if (!url) {
        throw new Error(`Неизвестная модель: ${id}`);
    }

    if (!modelPromises.has(id)) {
        const promise = loader
            .loadAsync(url)
            .then(gltf => gltf.scene)
            .catch(error => {
                modelPromises.delete(id);
                console.error(`Не удалось загрузить ${id}:`, url, error);
                throw error;
            });

        modelPromises.set(id, promise);
    }

    return modelPromises.get(id);
}

export async function createModelInstance(id) {
    const template = await loadTemplate(id);
    const model = template.clone(true);

    model.name = `glb-${id}`;
    model.userData.modelId = id;

    model.traverse(object => {
        if (!object.isMesh) return;

        object.castShadow = true;
        object.receiveShadow = true;

        // Отдельные материалы позволяют позже подсвечивать
        // экземпляры, не меняя другие копии модели.
        if (Array.isArray(object.material)) {
            object.material = object.material.map(material =>
                material.clone()
            );
        } else if (object.material) {
            object.material = object.material.clone();
        }
    });

    return model;
}

export function measureModel(model) {
    model.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());

    return {
        size,
        center,
        maxDimension: Math.max(size.x, size.y, size.z)
    };
}
