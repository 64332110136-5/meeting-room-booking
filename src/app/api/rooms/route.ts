import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseEquipmentItems } from '@/lib/roomEquipmentItems';

type EqInfo = { id: bigint; name: string; unit: string };

const formatRoom = (
  room: { id: bigint; equipments: string[]; damagedList: string[]; roomEquipment: { items: unknown } | null; [key: string]: unknown },
  eqMap: Map<string, EqInfo>
) => {
  const rawItems = parseEquipmentItems(room.roomEquipment?.items);
  const roomEquipments = rawItems.map((item) => {
    const eq = eqMap.get(item.name);
    const eqIdStr = eq ? eq.id.toString() : item.name;
    const unit = eq ? eq.unit : 'ชุด';
    return { id: `${room.id.toString()}-${eqIdStr}`, roomId: room.id.toString(), equipmentId: eqIdStr, quantity: item.quantity, status: item.status, note: item.note, equipment: { id: eqIdStr, name: item.name, unit } };
  });
  const mappedEquipments = roomEquipments.map((re) => re.quantity > 1 ? `${re.equipment.name} (${re.quantity} ${re.equipment.unit})` : re.equipment.name);
  const mappedDamaged = roomEquipments.filter((re) => re.status !== 'AVAILABLE').map((re) => {
    const label = re.status === 'MAINTENANCE' ? 'อยู่ระหว่างซ่อม' : 'ชำรุด';
    const qty = re.quantity > 1 ? ` (${re.quantity} ${re.equipment.unit})` : '';
    return re.note ? `${re.equipment.name}${qty} - ${label}: ${re.note}` : `${re.equipment.name}${qty} (${label})`;
  });
  const { roomEquipment: _omit, ...rest } = room;
  return { ...rest, id: room.id.toString(), roomEquipments, equipments: mappedEquipments.length > 0 ? mappedEquipments : room.equipments, damagedList: mappedDamaged.length > 0 ? mappedDamaged : room.damagedList };
};

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const includeDeleted = searchParams.get('includeDeleted') === 'true';
    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - 3);
    const rooms = await prisma.meetingRoom.findMany({
      where: includeDeleted ? { OR: [{ deletedAt: null }, { deletedAt: { gt: cutoffDate } }] } : { deletedAt: null },
      include: { roomEquipment: true },
      orderBy: { roomNumber: 'asc' },
    });
    const nameSet = new Set<string>();
    for (const room of rooms) for (const item of parseEquipmentItems(room.roomEquipment?.items)) nameSet.add(item.name);
    const eqMap = new Map<string, EqInfo>();
    if (nameSet.size > 0) {
      const eqRows = await prisma.equipment.findMany({ where: { name: { in: Array.from(nameSet) } }, select: { id: true, name: true, unit: true } });
      for (const eq of eqRows) eqMap.set(eq.name, eq);
    }
    return NextResponse.json(rooms.map((r) => formatRoom(r, eqMap)));
  } catch (err) {
    console.error('GET /api/rooms error:', err);
    return NextResponse.json({ error: 'ไม่สามารถดึงข้อมูลห้องประชุมได้' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const room = await prisma.meetingRoom.create({
      data: {
        roomNumber: String(body.roomNumber).trim(),
        roomName: String(body.roomName).trim(),
        roomDetail: body.roomDetail || body.roomName,
        imageUrl: body.imageUrl || null,
        buildingName: body.buildingName || 'อาคารเวชวิชาคาร',
        floor: String(body.floor),
        capacity: Number(body.capacity),
        isAvailable: body.isAvailable ?? true,
        unavailableMsg: body.unavailableMsg || null,
        equipments: Array.isArray(body.equipments) ? body.equipments : [],
        damagedList: Array.isArray(body.damagedList) ? body.damagedList : [],
      },
    });
    return NextResponse.json({ ...room, id: room.id.toString(), roomEquipments: [] }, { status: 201 });
  } catch (err) {
    console.error('POST /api/rooms error:', err);
    return NextResponse.json({ error: 'เพิ่มห้องประชุมไม่สำเร็จ (เลขห้องอาจซ้ำ)' }, { status: 400 });
  }
}
