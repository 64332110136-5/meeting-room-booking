import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const flattenRoom = <
  T extends {
    id: bigint;
    roomEquipments: Array<{
      id: bigint;
      roomId: bigint;
      equipmentId: bigint;
      quantity: number;
      status: 'AVAILABLE' | 'DAMAGED' | 'MAINTENANCE';
      note: string | null;
      equipment: { id: bigint; name: string; unit: string };
    }>;
  }
>(
  room: T
) => {
  const roomEquipments = room.roomEquipments.map((re) => ({
    id: re.id.toString(),
    roomId: re.roomId.toString(),
    equipmentId: re.equipmentId.toString(),
    quantity: re.quantity,
    status: re.status,
    note: re.note,
    equipment: {
      id: re.equipment.id.toString(),
      name: re.equipment.name,
      unit: re.equipment.unit,
    },
  }));

  return {
    ...room,
    id: room.id.toString(),
    roomEquipments,
    // คงฟิลด์ equipments (string[]) ส่งกลับเพื่อให้ RoomStatusPopup และหน้าจองห้องใช้งานได้ต่อทันที
    equipments: roomEquipments.map((re) =>
      re.quantity > 1
        ? `${re.equipment.name} (${re.quantity} ${re.equipment.unit})`
        : re.equipment.name
    ),
  };
};

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const includeDeleted = searchParams.get('includeDeleted') === 'true';

    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - 3);

    const rooms = await prisma.meetingRoom.findMany({
      where: includeDeleted
        ? { OR: [{ deletedAt: null }, { deletedAt: { gt: cutoffDate } }] }
        : { deletedAt: null },
      include: {
        roomEquipments: {
          include: { equipment: true },
          orderBy: { equipmentId: 'asc' },
        },
      },
      orderBy: { roomNumber: 'asc' },
    });

    return NextResponse.json(rooms.map(flattenRoom));
  } catch (err) {
    console.error('GET /api/rooms error:', err);
    return NextResponse.json({ error: 'ไม่สามารถดึงข้อมูลห้องประชุมได้' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // รองรับส่ง equipmentIds[] เพื่อดึง id จากตาราง Equipment มาผูกทันทีตอนสร้างห้อง (ถ้ามี)
    const equipmentIds: bigint[] = Array.isArray(body.equipmentIds)
      ? Array.from(
          new Set(
            body.equipmentIds
              .map((raw: unknown) => {
                try {
                  return BigInt(String(raw));
                } catch {
                  return null;
                }
              })
              .filter((v: bigint | null): v is bigint => v !== null && v > BigInt(0))
          )
        )
      : [];

    const room = await prisma.meetingRoom.create({
      data: {
        roomNumber: body.roomNumber,
        roomName: body.roomName,
        roomDetail: body.roomDetail || body.roomName,
        imageUrl: body.imageUrl || null,
        buildingName: body.buildingName || 'อาคารเวชวิชาคาร',
        floor: String(body.floor),
        capacity: Number(body.capacity),
        isAvailable: body.isAvailable ?? true,
        unavailableMsg: body.unavailableMsg || null,
        damagedEquipments: body.damagedEquipments || null,
        damagedList: Array.isArray(body.damagedList) ? body.damagedList : [],
        roomEquipments:
          equipmentIds.length > 0
            ? {
                create: equipmentIds.map((equipmentId) => ({
                  equipmentId,
                  quantity: 1,
                  status: 'AVAILABLE',
                })),
              }
            : undefined,
      },
      include: {
        roomEquipments: {
          include: { equipment: true },
          orderBy: { equipmentId: 'asc' },
        },
      },
    });

    return NextResponse.json(flattenRoom(room), { status: 201 });
  } catch (err) {
    console.error('POST /api/rooms error:', err);
    return NextResponse.json(
      { error: 'เพิ่มห้องประชุมไม่สำเร็จ (เลขห้องอาจซ้ำกับห้องอื่น)' },
      { status: 400 }
    );
  }
}
