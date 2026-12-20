import * as THREE from "three";


export function createAssemblyCamera(renderer) {

    // =====================================
    // НАСТРОЙКИ
    // =====================================

    const BASE_HEIGHT = 1.95;

    const MIN_ZOOM = 0.85;

    const MAX_ZOOM = 1.8;

    const CENTER_X = -0.28;

    const CENTER_Z = 0.10;

    // =====================================
    // КАМЕРА
    // =====================================

    const camera = new THREE.OrthographicCamera(
        -2,
        2,
        1,
        -1,
        0.01,
        10
    );

    camera.position.set(
        CENTER_X,
        3.5,
        CENTER_Z
    );

    // Верх экрана соответствует
    // дальней стороне рабочего стола.

    camera.up.set(0, 0, -1);

    camera.lookAt(
        CENTER_X,
        0,
        CENTER_Z
    );

    camera.updateMatrixWorld();

    // =====================================
    // СОСТОЯНИЕ
    // =====================================

    let active = false;

    let targetZoom = 1;

    const pointer = new THREE.Vector2();

    const raycaster = new THREE.Raycaster();

    const tablePlane = new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        -1.25
    );

    const worldPoint = new THREE.Vector3();

    // =====================================
    // ИЗМЕНЕНИЕ РАЗМЕРА
    // =====================================

    function resize() {

        const width = window.innerWidth;

        const height = window.innerHeight;

        const aspect = width / height;

        // Вся рабочая область должна
        // помещаться в пределах экрана.

        const viewHeight = Math.max(
            BASE_HEIGHT,
            3.6 / aspect
        );

        const viewWidth = viewHeight * aspect;

        camera.left = -viewWidth / 2;

        camera.right = viewWidth / 2;

        camera.top = viewHeight / 2;

        camera.bottom = -viewHeight / 2;

        camera.updateProjectionMatrix();
    }

    resize();

    window.addEventListener("resize", resize);

    // =====================================
    // ВКЛЮЧЕНИЕ КАМЕРЫ
    // =====================================

    function enable() {

        active = true;

        targetZoom = 1;

        camera.zoom = 1;

        camera.position.set(
            CENTER_X,
            3.5,
            CENTER_Z
        );

        camera.updateProjectionMatrix();

        camera.updateMatrixWorld();

        renderer.domElement.style.cursor = "default";
    }

    // =====================================
    // ОТКЛЮЧЕНИЕ КАМЕРЫ
    // =====================================

    function disable() {

        active = false;

        renderer.domElement.style.cursor = "";
    }

    // =====================================
    // КООРДИНАТЫ МЫШИ
    // =====================================

    function updatePointer(event) {

        const rect =
            renderer.domElement.getBoundingClientRect();

        pointer.x =
            ((event.clientX - rect.left) /
                rect.width) * 2 - 1;

        pointer.y =
            -((event.clientY - rect.top) /
                rect.height) * 2 + 1;
    }

    window.addEventListener("mousemove", event => {

        if (!active) return;

        updatePointer(event);
    });

    // =====================================
    // МАСШТАБИРОВАНИЕ
    // =====================================

    window.addEventListener("wheel", event => {

        if (!active) return;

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

    function resetZoom() {

        targetZoom = 1;
    }

    // =====================================
    // ПОЛОЖЕНИЕ КУРСОРА В 3D-ПРОСТРАНСТВЕ
    // =====================================

    function getPointerWorldPosition() {

        camera.updateMatrixWorld();

        raycaster.setFromCamera(
            pointer,
            camera
        );

        const result = raycaster.ray.intersectPlane(
            tablePlane,
            worldPoint
        );

        return result;
    }

    // =====================================
    // ОБНОВЛЕНИЕ
    // =====================================

    function update(delta) {

        if (!active) return;

        camera.zoom = THREE.MathUtils.damp(
            camera.zoom,
            targetZoom,
            12,
            delta
        );

        camera.updateProjectionMatrix();

        camera.updateMatrixWorld();
    }

    return {

        camera,

        pointer,

        enable,

        disable,

        update,

        updatePointer,

        resetZoom,

        getPointerWorldPosition,

        isActive() {

            return active;
        }
    };
}
