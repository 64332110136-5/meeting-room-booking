import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseBigIntId, parseEquipmentItems } from '@/lib/roomEquipmentItems';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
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
    if (Array.isArray(body.equipments)) updateData.equipments = body.equipments;
    if (body.deletedAt !== undefined) updateData.deletedAt = body.deletedAt === null ? null : new Date(body.deletedAt);
    const updated = await prisma.meetingRoom.update({ where: { id: roomId }, data: updateData, include: { roomEquipment: true } });
    const rawItems = parseEquipmentItems(updated.roomEquipment?.items);
    const eqRows = rawItems.length > 0 ? await prisma.equipment.findMany({ where: { name: { in: rawItems.map((i) => i.name) } }, select: { id: true, name: true, unit: true } }) : [];
    const eqMap = new Map(eqRows.map((e) => [e.name, e]));
    const roomEquipments = rawItems.map((item) => {
      const eq = eqMap.get(item.name);
      const eqIdStr = eq ? eq.id.toString() : item.name;
      const unit = eq ? eq.unit : 'ชุด';
      return { id: `${updated.id.toString()}-${eqIdStr}`, roomId: updated.id.toString(), equipmentId: eqIdStr, quantity: item.quantity, status: item.status, note: item.note, equipment: { id: eqIdStr, name: item.name, unit } };
    });
    const { roomEquipment: _omit, ...rest } = updated;
    return NextResponse.json({
      ...rest,
      id: updated.id.toString(),
      roomEquipments,
      equipments: roomEquipments.length > 0 ? roomEquipments.map((re) => re.quantity > 1 ? `${re.equipment.name} (${re.quantity} ${re.equipment.unit})` : re.equipment.name) : updated.equipments,
    });
  } catch (err) {
    console.error('PATCH /api/rooms/[id] error:', err);
    return NextResponse.json({ error: 'อัปเดตข้อมูลห้องไม่สำเร็จ (เลขห้องอาจซ้ำกับห้องอื่น)' }, { status: 400 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
    await prisma.meetingRoom.update({ where: { id: roomId }, data: { deletedAt: new Date(), isAvailable: false } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/rooms/[id] error:', err);
    return NextResponse.json({ error: 'ลบห้องประชุมไม่สำเร็จ' }, { status: 400 });
  }
}
