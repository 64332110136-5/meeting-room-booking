import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const parseBigIntId = (raw: string) => {
  try {
    const n = BigInt(raw);
    return n > BigInt(0) ? n : null;
  } catch {
    return null;
  }
};

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) {
      return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.roomNumber !== undefined) updateData.roomNumber = String(body.roomNumber).trim();
    if (body.roomName !== undefined) updateData.roomName = String(body.roomName).trim();
    if (body.roomDetail !== undefined) updateData.roomDetail = body.roomDetail;
    if (body.imageUrl !== undefined) updateData.imageUrl = body.imageUrl;
    if (body.buildingName !== undefined) updateData.buildingName = String(body.buildingName).trim();
    if (body.floor !== undefined) updateData.floor = String(body.floor).trim();
    if (body.capacity !== undefined) updateData.capacity = Number(body.capacity);
    if (body.isAvailable !== undefined) updateData.isAvailable = Boolean(body.isAvailable);
    if (body.unavailableMsg !== undefined) updateData.unavailableMsg = body.unavailableMsg;
    if (body.damagedEquipments !== undefined) updateData.damagedEquipments = body.damagedEquipments;
    if (Array.isArray(body.damagedList)) updateData.damagedList = body.damagedList;
    if (body.deletedAt !== undefined) {
      updateData.deletedAt = body.deletedAt === null ? null : new Date(body.deletedAt);
    }

    const updated = await prisma.meetingRoom.update({
      where: { id: roomId },
      data: updateData,
      include: {
        roomEquipments: {
          include: { equipment: true },
          orderBy: { equipmentId: 'asc' },
        },
      },
    });

    const roomEquipments = updated.roomEquipments.map((re) => ({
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

    return NextResponse.json({
      ...updated,
      id: updated.id.toString(),
      roomEquipments,
      equipments: roomEquipments.map((re) =>
        re.quantity > 1
          ? `${re.equipment.name} (${re.quantity} ${re.equipment.unit})`
          : re.equipment.name
      ),
    });
  } catch (err) {
    console.error('PATCH /api/rooms/[id] error:', err);
    return NextResponse.json(
      { error: 'อัปเดตข้อมูลห้องไม่สำเร็จ (เลขห้องอาจซ้ำกับห้องอื่น)' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) {
      return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
    }

    await prisma.meetingRoom.update({
      where: { id: roomId },
      data: {
        deletedAt: new Date(),
        isAvailable: false,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/rooms/[id] error:', err);
    return NextResponse.json({ error: 'ลบห้องประชุมไม่สำเร็จ' }, { status: 400 });
  }
}
