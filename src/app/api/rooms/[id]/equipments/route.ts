import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  EquipmentStatusType,
  parseBigIntId,
  parseEquipmentItems,
  RoomEquipmentJsonItem,
  toInputJsonItems,
} from '@/lib/roomEquipmentItems';

const serializeOne = (
  roomId: bigint,
  item: RoomEquipmentJsonItem,
  eq?: { id: bigint; name: string; unit: string }
) => {
  const eqIdStr = eq ? eq.id.toString() : item.name;
  const unit = eq ? eq.unit : 'ชุด';
  return {
    id: `${roomId.toString()}-${eqIdStr}`,
    roomId: roomId.toString(),
    equipmentId: eqIdStr,
    quantity: item.quantity,
    status: item.status,
    note: item.note,
    equipment: { id: eqIdStr, name: item.name, unit },
  };
};

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
    const row = await prisma.meetingRoomEquipment.findUnique({ where: { roomId } });
    const items = parseEquipmentItems(row?.items);
    if (items.length === 0) return NextResponse.json([]);
    const equipments = await prisma.equipment.findMany({
      where: { name: { in: items.map((i) => i.name) } },
      select: { id: true, name: true, unit: true },
    });
    const eqMap = new Map(equipments.map((e) => [e.name, e]));
    return NextResponse.json(items.map((item) => serializeOne(roomId, item, eqMap.get(item.name))));
  } catch (err) {
    console.error('GET /api/rooms/[id]/equipments error:', err);
    return NextResponse.json({ error: 'ไม่สามารถดึงอุปกรณ์ของห้องได้' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
    const body = await req.json();
    const quantity = Math.max(1, Number(body.quantity) || 1);
    const existingEqId = parseBigIntId(body.equipmentId ? String(body.equipmentId) : null);
    const created = await prisma.$transaction(async (tx) => {
      const room = await tx.meetingRoom.findUnique({ where: { id: roomId }, select: { id: true } });
      if (!room) throw new Error('ROOM_NOT_FOUND');
      let eq: { id: bigint; name: string; unit: string };
      if (existingEqId) {
        const found = await tx.equipment.findUnique({ where: { id: existingEqId }, select: { id: true, name: true, unit: true } });
        if (!found) throw new Error('EQUIPMENT_NOT_FOUND');
        eq = found;
      } else {
        const name = String(body.name ?? '').trim();
        const unit = String(body.unit ?? 'ชิ้น').trim() || 'ชิ้น';
        if (!name) throw new Error('MISSING_EQUIPMENT');
        eq = await tx.equipment.upsert({ where: { name }, create: { name, unit }, update: {}, select: { id: true, name: true, unit: true } });
      }
      const current = await tx.meetingRoomEquipment.findUnique({ where: { roomId } });
      const items = parseEquipmentItems(current?.items);
      if (items.some((i) => i.name === eq.name)) throw new Error('DUPLICATE_EQUIPMENT');
      const newItem: RoomEquipmentJsonItem = {
        name: eq.name,
        quantity,
        status: 'AVAILABLE',
        note: typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null,
      };
      await tx.meetingRoomEquipment.upsert({
        where: { roomId },
        create: { roomId, items: toInputJsonItems([...items, newItem]) },
        update: { items: toInputJsonItems([...items, newItem]) },
      });
      return serializeOne(roomId, newItem, eq);
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.message === 'MISSING_EQUIPMENT') return NextResponse.json({ error: 'กรุณาเลือกอุปกรณ์หรือพิมพ์ชื่ออุปกรณ์ใหม่' }, { status: 400 });
      if (err.message === 'DUPLICATE_EQUIPMENT') return NextResponse.json({ error: 'อุปกรณ์นี้อยู่ในห้องประชุมนี้แล้ว' }, { status: 409 });
      if (err.message === 'ROOM_NOT_FOUND' || err.message === 'EQUIPMENT_NOT_FOUND') return NextResponse.json({ error: 'ไม่พบห้องประชุมหรือรหัสอุปกรณ์ที่เลือก' }, { status: 404 });
    }
    console.error('POST /api/rooms/[id]/equipments error:', err);
    return NextResponse.json({ error: 'เพิ่มอุปกรณ์เข้าห้องไม่สำเร็จ' }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
    const body = await req.json();
    const rawName = typeof body.name === 'string' ? body.name.trim() : '';
    const rawEqId = body.equipmentId !== undefined ? String(body.equipmentId).trim() : '';
    const equipmentId = parseBigIntId(rawEqId);
    if (!rawName && !rawEqId) return NextResponse.json({ error: 'กรุณาระบุชื่อหรือรหัสอุปกรณ์' }, { status: 400 });
    const updated = await prisma.$transaction(async (tx) => {
      let targetName = rawName;
      let eqInfo: { id: bigint; name: string; unit: string } | undefined;
      if (equipmentId) {
        const found = await tx.equipment.findUnique({ where: { id: equipmentId }, select: { id: true, name: true, unit: true } });
        if (!found) throw new Error('NOT_FOUND');
        eqInfo = found;
        if (!targetName) targetName = found.name;
      } else {
        if (!targetName) targetName = rawEqId;
        const found = await tx.equipment.findUnique({ where: { name: targetName }, select: { id: true, name: true, unit: true } });
        if (found) eqInfo = found;
      }
      const current = await tx.meetingRoomEquipment.findUnique({ where: { roomId } });
      const items = parseEquipmentItems(current?.items);
      const targetIndex = items.findIndex((i) => i.name === targetName);
      if (targetIndex === -1) throw new Error('NOT_FOUND');
      const prev = items[targetIndex];
      const nextStatus: EquipmentStatusType =
        body.status === 'DAMAGED' || body.status === 'MAINTENANCE' || body.status === 'AVAILABLE' ? body.status : prev.status;
      const updatedItem: RoomEquipmentJsonItem = {
        ...prev,
        quantity: body.quantity !== undefined ? Math.max(1, Number(body.quantity) || 1) : prev.quantity,
        status: nextStatus,
        note: body.note !== undefined ? (typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null) : prev.note,
      };
      await tx.meetingRoomEquipment.update({
        where: { roomId },
        data: { items: toInputJsonItems(items.map((item, idx) => (idx === targetIndex ? updatedItem : item))) },
      });
      return serializeOne(roomId, updatedItem, eqInfo);
    });
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') return NextResponse.json({ error: 'ไม่พบอุปกรณ์นี้ในห้องประชุม' }, { status: 404 });
    console.error('PATCH /api/rooms/[id]/equipments error:', err);
    return NextResponse.json({ error: 'แก้ไขจำนวนอุปกรณ์ไม่สำเร็จ' }, { status: 400 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
    const { searchParams } = new URL(req.url);
    const rawName = (searchParams.get('name') ?? '').trim();
    const rawEqId = (searchParams.get('equipmentId') ?? '').trim();
    const equipmentId = parseBigIntId(rawEqId);
    if (!rawName && !rawEqId) return NextResponse.json({ error: 'กรุณาระบุชื่อหรือรหัสอุปกรณ์' }, { status: 400 });
    await prisma.$transaction(async (tx) => {
      let targetName = rawName;
      if (!targetName && equipmentId) {
        const found = await tx.equipment.findUnique({ where: { id: equipmentId }, select: { name: true } });
        if (!found) return;
        targetName = found.name;
      } else if (!targetName) targetName = rawEqId;
      const current = await tx.meetingRoomEquipment.findUnique({ where: { roomId } });
      if (!current) return;
      const nextItems = parseEquipmentItems(current.items).filter((i) => i.name !== targetName);
      if (nextItems.length === 0) await tx.meetingRoomEquipment.delete({ where: { roomId } });
      else await tx.meetingRoomEquipment.update({ where: { roomId }, data: { items: toInputJsonItems(nextItems) } });
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/rooms/[id]/equipments error:', err);
    return NextResponse.json({ error: 'ลบอุปกรณ์ออกจากห้องไม่สำเร็จ' }, { status: 400 });
  }
}
