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
    const equipmentId = parseBigIntId(id);
    if (!equipmentId) {
      return NextResponse.json({ error: 'รหัสอุปกรณ์ไม่ถูกต้อง' }, { status: 400 });
    }

    const body = await req.json();
    const data: { name?: string; unit?: string } = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) {
        return NextResponse.json({ error: 'ชื่ออุปกรณ์ต้องไม่เป็นค่าว่าง' }, { status: 400 });
      }
      data.name = name;
    }
    if (body.unit !== undefined) {
      data.unit = String(body.unit).trim() || 'ชิ้น';
    }

    const updated = await prisma.equipment.update({
      where: { id: equipmentId },
      data,
    });

    return NextResponse.json({
      id: updated.id.toString(),
      name: updated.name,
      unit: updated.unit,
    });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      return NextResponse.json({ error: 'ชื่ออุปกรณ์ซ้ำกับรายการที่มีอยู่แล้ว' }, { status: 409 });
    }
    console.error('PATCH /api/equipments/[id] error:', err);
    return NextResponse.json({ error: 'แก้ไขอุปกรณ์ไม่สำเร็จ' }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const equipmentId = parseBigIntId(id);
    if (!equipmentId) {
      return NextResponse.json({ error: 'รหัสอุปกรณ์ไม่ถูกต้อง' }, { status: 400 });
    }

    const usedCount = await prisma.meetingRoomEquipment.count({
      where: { equipmentId },
    });

    if (usedCount > 0) {
      return NextResponse.json(
        { error: `ไม่สามารถลบได้ เนื่องจากมีห้องประชุมใช้งานอยู่ ${usedCount} ห้อง กรุณานำออกจากห้องก่อน` },
        { status: 409 }
      );
    }

    await prisma.equipment.delete({ where: { id: equipmentId } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/equipments/[id] error:', err);
    return NextResponse.json({ error: 'ลบอุปกรณ์ไม่สำเร็จ' }, { status: 400 });
  }
}
