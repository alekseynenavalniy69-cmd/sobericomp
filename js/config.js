export const CONFIG = {

    room: {
        width: 12,
        depth: 10,
        height: 4
    },

    player: {
        height: 1.65,
        speed: 2.8,
        sprintSpeed: 5,
        radius: 0.25,

        spawn: {
            x: 0,
            z: 4
        }
    },

    colors: {
        wall: 0x303d50,
        floor: 0x263344,
        ceiling: 0x39485c,

        pedestal: 0x34465c,
        pedestalTop: 0x63758c,

        accent: 0x00d9ff,
        light: 0xe5f4ff,

        table: 0x40546b
    },

    pedestals: [
        {
            id: "cpu",
            name: "ПРОЦЕССОР",
            x: -3,
            z: -4,
            rotation: 0
        },
        {
            id: "ram",
            name: "ОПЕРАТИВНАЯ ПАМЯТЬ",
            x: 0,
            z: -4,
            rotation: 0
        },
        {
            id: "gpu",
            name: "ВИДЕОКАРТА",
            x: 3,
            z: -4,
            rotation: 0
        },
        {
            id: "motherboard",
            name: "МАТЕРИНСКАЯ ПЛАТА",
            x: -5,
            z: -1.6,
            rotation: Math.PI / 2
        },
        {
            id: "ssd",
            name: "НАКОПИТЕЛЬ SSD",
            x: 5,
            z: -1.6,
            rotation: -Math.PI / 2
        },
        {
            id: "psu",
            name: "БЛОК ПИТАНИЯ",
            x: 5,
            z: 1.8,
            rotation: -Math.PI / 2
        },
        {
            id: "cooler",
            name: "ОХЛАЖДЕНИЕ",
            x: -5,
            z: 1.8,
            rotation: Math.PI / 2
        },
        {
            id: "case",
            name: "КОРПУС",
            x: -3.5,
            z: 4,
            rotation: Math.PI
        }
    ]
};
