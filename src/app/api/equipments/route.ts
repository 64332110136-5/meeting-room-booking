import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseEquipmentItems } from '@/lib/roomEquipmentItems';

export async function GET() {
  try {
    const [equipments, roomRows] = await Promise.all([
      prisma.equipment.findMany({ orderBy: { id: 'asc' } }),
      prisma.meetingRoomEquipment.findMany({ select: { items: true } }),
    ]);
    const roomCountMap = new Map<string, number>();
    for (const row of roomRows) {
      const uniqueNames = new Set(parseEquipmentItems(row.items).map((i) => i.name));
      for (const name of uniqueNames) roomCountMap.set(name, (roomCountMap.get(name) ?? 0) + 1);
    }
    return NextResponse.json(equipments.map((eq) => ({ id: eq.id.toString(), name: eq.name, unit: eq.unit, roomCount: roomCountMap.get(eq.name) ?? 0 })));
  } catch (err) {
    console.error('GET /api/equipments error:', err);
    return NextResponse.json({ error: 'ไม่สามารถดึงรายการอุปกรณ์กลางได้' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const unit = String(body.unit ?? 'ชิ้น').trim() || 'ชิ้น';
    if (!name) return NextResponse.json({ error: 'กรุณาระบุชื่ออุปกรณ์' }, { status: 400 });
    const created = await prisma.equipment.create({ data: { name, unit } });
    return NextResponse.json({ id: created.id.toString(), name: created.name, unit: created.unit, roomCount: 0 }, { status: 201 });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') return NextResponse.json({ error: 'มีชื่ออุปกรณ์นี้อยู่ในรายการอุปกรณ์กลางแล้ว' }, { status: 409 });
    console.error('POST /api/equipments error:', err);
    return NextResponse.json({ error: 'เพิ่มอุปกรณ์ไม่สำเร็จ' }, { status: 500 });
  }
}
