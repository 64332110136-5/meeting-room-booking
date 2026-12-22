import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const rooms = [
    {
      roomNumber: '5102',
      roomName: 'ห้องประชุม 5102 ชั้น 1',
      roomDetail: 'ห้องประชุม 5102 ชั้น 1 อาคารเวชวิชาคาร',
      buildingName: 'อาคารเวชวิชาคาร',
      floor: '1',
      capacity: 50,
      isAvailable: true,
      hasComputer: true,
      hasProjector: true,
      hasAmplifier: true,
      hasConfMic: true,
      hasVideoConf: false,
      hasWriteBoard: false,
      hasOutputMon: true,
    },
    {
      roomNumber: '5203',
      roomName: 'ห้องประชุม 5203 ชั้น 2',
      roomDetail: 'ห้องประชุม 5203 ชั้น 2 อาคารเวชวิชาคาร',
      buildingName: 'อาคารเวชวิชาคาร',
      floor: '2',
      capacity: 15,
      isAvailable: true,
      hasComputer: true,
      hasProjector: true,
      hasAmplifier: false,
      hasConfMic: false,
      hasVideoConf: false,
      hasWriteBoard: true,
      hasOutputMon: true,
    },
    {
      roomNumber: '5310',
      roomName: 'ห้องประชุม 5310A ชั้น 3',
      roomDetail: 'ห้องประชุม 5310A ชั้น 3 อาคารเวชวิชาคาร',
      buildingName: 'อาคารเวชวิชาคาร',
      floor: '3',
      capacity: 37,
      isAvailable: true,
      hasComputer: true,
      hasProjector: true,
      hasAmplifier: true,
      hasConfMic: true,
      hasVideoConf: false,
      hasWriteBoard: true,
      hasOutputMon: true,
    },
    {
      roomNumber: '5311',
      roomName: 'ห้องประชุม 5311B ชั้น 3',
      roomDetail: 'ห้องประชุม 5311B ชั้น 3 อาคารเวชวิชาคาร',
      buildingName: 'อาคารเวชวิชาคาร',
      floor: '3',
      capacity: 48,
      isAvailable: false,
      unavailableMsg: 'ปิดปรับปรุงระบบโสตทัศนูปกรณ์ชั่วคราว กรุณาเลือกห้อง 5310A หรือ 5314C แทน',
      hasComputer: false,
      hasProjector: false,
      hasAmplifier: false,
      hasConfMic: false,
      hasVideoConf: false,
      hasWriteBoard: false,
      hasOutputMon: false,
    },
    {
      roomNumber: '5314',
      roomName: 'ห้องประชุม 5314C ชั้น 3',
      roomDetail: 'ห้องประชุม 5314C ชั้น 3 อาคารเวชวิชาคาร',
      buildingName: 'อาคารเวชวิชาคาร',
      floor: '3',
      capacity: 62,
      isAvailable: true,
      hasComputer: true,
      hasProjector: true,
      hasAmplifier: true,
      hasConfMic: false,
      hasVideoConf: false,
      hasWriteBoard: true,
      hasOutputMon: true,
    },
  ];

  for (const room of rooms) {
    await prisma.meetingRoom.upsert({
      where: { roomNumber: room.roomNumber },
      update: {},
      create: room,
    });
  }

  console.log('นำเข้าข้อมูลห้องประชุมเรียบร้อยแล้ว!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });