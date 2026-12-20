import * as THREE from "three";

export function createWorkstation(scene, interaction) {

    const screen = scene.getObjectByName(
        "workstation-screen"
    );

    if (!screen) {

        throw new Error(
            "Не найден экран workstation-screen"
        );
    }

    // ==============================
    // СОЗДАНИЕ ТЕКСТУРЫ
    // ==============================

    const canvas = document.createElement("canvas");

    canvas.width = 1024;
    canvas.height = 512;

    const ctx = canvas.getContext("2d");

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;

    texture.anisotropy = 4;

    screen.material.map = texture;

    screen.material.needsUpdate = true;

    let previousCount = -1;

    let mode = "showroom";

    // ==============================
    // ОСНОВНОЙ ФОН
    // ==============================

    function drawBackground() {

        const gradient = ctx.createLinearGradient(
            0,
            0,
            1024,
            512
        );

        gradient.addColorStop(0, "#07111f");
        gradient.addColorStop(1, "#16334e");

        ctx.fillStyle = gradient;

        ctx.fillRect(0, 0, 1024, 512);

        // Сетка

        ctx.strokeStyle = "#25435a";

        ctx.lineWidth = 1;

        for (let x = 0; x <= 1024; x += 64) {

            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 512);
            ctx.stroke();
        }

        for (let y = 0; y <= 512; y += 64) {

            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(1024, y);
            ctx.stroke();
        }

        // Верхняя панель

        ctx.fillStyle = "#0a192b";

        ctx.fillRect(0, 0, 1024, 85);

        ctx.fillStyle = "#00d9ff";

        ctx.fillRect(0, 82, 1024, 3);

        ctx.textAlign = "left";

        ctx.fillStyle = "#ffffff";

        ctx.font = "bold 36px Arial";

        ctx.fillText(
            "СОБЕРИКОМП",
            40,
            55
        );

        ctx.textAlign = "right";

        ctx.fillStyle = "#00d9ff";

        ctx.font = "24px Arial";

        ctx.fillText(
            "PC LAB",
            980,
            53
        );

        ctx.textAlign = "center";
    }

    // ==============================
    // ПРОГРЕСС ШОУРУМА
    // ==============================

    function drawShowroom(count) {

        drawBackground();

        const total = 8;

        const completed = count >= total;

        const accent = completed
            ? "#39e58c"
            : "#00d9ff";

        ctx.fillStyle = accent;

        ctx.font = "bold 43px Arial";

        ctx.fillText(
            completed
                ? "ДОСТУП РАЗРЕШЁН"
                : "СТАНЦИЯ ЗАБЛОКИРОВАНА",
            512,
            175
        );

        ctx.fillStyle = "#d4e0ee";

        ctx.font = "30px Arial";

        ctx.fillText(
            "Изучено комплектующих",
            512,
            235
        );

        // Полоса прогресса

        const barWidth = 700;

        const barX = 162;

        const barY = 270;

        ctx.fillStyle = "#273e55";

        ctx.fillRect(
            barX,
            barY,
            barWidth,
            34
        );

        ctx.fillStyle = accent;

        ctx.fillRect(
            barX,
            barY,
            barWidth * (count / total),
            34
        );

        ctx.fillStyle = "#ffffff";

        ctx.font = "bold 42px Arial";

        ctx.fillText(
            `${count} / ${total}`,
            512,
            370
        );

        ctx.fillStyle = accent;

        ctx.font = "bold 31px Arial";

        ctx.fillText(
            completed
                ? "[ F ] НАЧАТЬ СБОРКУ"
                : "Изучите все комплектующие",
            512,
            455
        );

        texture.needsUpdate = true;
    }

    // ==============================
    // ЗАДАНИЕ ПО СБОРКЕ
    // ==============================

    function showTask(title, line1, line2) {

        mode = "assembly";

        drawBackground();

        ctx.fillStyle = "#00d9ff";

        ctx.font = "bold 44px Arial";

        ctx.fillText(
            title,
            512,
            185,
            940
        );

        ctx.fillStyle = "#ffffff";

        ctx.font = "34px Arial";

        ctx.fillText(
            line1,
            512,
            275,
            940
        );

        ctx.fillText(
            line2,
            512,
            335,
            940
        );

        ctx.fillStyle = "#8bacc9";

        ctx.font = "26px Arial";

        ctx.fillText(
            "ВЫПОЛНИТЕ ЗАДАНИЕ",
            512,
            445
        );

        texture.needsUpdate = true;
    }

    // ==============================
    // ОШИБКА
    // ==============================

    function showError(message) {

        mode = "assembly";

        drawBackground();

        ctx.fillStyle = "#ff6262";

        ctx.font = "bold 48px Arial";

        ctx.fillText(
            "ОШИБКА УСТАНОВКИ",
            512,
            195
        );

        ctx.fillStyle = "#ffffff";

        ctx.font = "32px Arial";

        ctx.fillText(
            message,
            512,
            285,
            940
        );

        ctx.fillStyle = "#ffb0a9";

        ctx.font = "29px Arial";

        ctx.fillText(
            "Попробуйте другой разъём",
            512,
            385
        );

        texture.needsUpdate = true;
    }

    // ==============================
    // УСПЕШНАЯ УСТАНОВКА
    // ==============================

    function showSuccess(message) {

        mode = "assembly";

        drawBackground();

        ctx.fillStyle = "#39e58c";

        ctx.font = "bold 52px Arial";

        ctx.fillText(
            "ПРАВИЛЬНО!",
            512,
            215
        );

        ctx.fillStyle = "#ffffff";

        ctx.font = "34px Arial";

        ctx.fillText(
            message,
            512,
            310,
            940
        );

        ctx.fillStyle = "#39e58c";

        ctx.font = "30px Arial";

        ctx.fillText(
            "Этап завершён",
            512,
            415
        );

        texture.needsUpdate = true;
    }

    // ==============================
    // ОБНОВЛЕНИЕ
    // ==============================

    function update() {

        if (mode !== "showroom") return;

        const count = interaction.getStudiedCount();

        if (count !== previousCount) {

            previousCount = count;

            drawShowroom(count);
        }
    }

    function reset() {

        mode = "showroom";

        previousCount = -1;

        update();
    }

    update();

    return {
        update,
        reset,
        showTask,
        showError,
        showSuccess,
        screen
    };
}
