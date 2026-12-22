import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const parseBigIntId = (raw: string | null | undefined) => {
  if (!raw) return null;
  try {
    const n = BigInt(raw);
    return n > BigInt(0) ? n : null;
  } catch {
    return null;
  }
};

const serializeItem = (re: {
  id: bigint;
  roomId: bigint;
  equipmentId: bigint;
  quantity: number;
  status: 'AVAILABLE' | 'DAMAGED' | 'MAINTENANCE';
  note: string | null;
  equipment: { id: bigint; name: string; unit: string };
}) => ({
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
});

// ดึงรายการอุปกรณ์ในห้องประชุม (join จาก equipmentId)
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    if (!roomId) {
      return NextResponse.json({ error: 'รหัสห้องไม่ถูกต้อง' }, { status: 400 });
    }

    const items = await prisma.meetingRoomEquipment.findMany({
      where: { roomId },
      include: { equipment: true },
      orderBy: { equipmentId: 'asc' },
    });

    return NextResponse.json(items.map(serializeItem));
  } catch (err) {
    console.error('GET /api/rooms/[id]/equipments error:', err);
    return NextResponse.json({ error: 'ไม่สามารถดึงอุปกรณ์ของห้องได้' }, { status: 500 });
  }
}

// เพิ่มอุปกรณ์เข้าห้อง: ส่ง equipmentId (เลือกจากที่มี) หรือส่ง name + unit (สร้างใหม่ลง Equipment แล้วดึง id มาผูกทันที)
export async function POST(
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
    const quantity = Math.max(1, Number(body.quantity) || 1);
    const existingEqId = parseBigIntId(body.equipmentId ? String(body.equipmentId) : null);

    const created = await prisma.$transaction(async (tx) => {
      let targetEquipmentId = existingEqId;

      if (!targetEquipmentId) {
        const name = String(body.name ?? '').trim();
        const unit = String(body.unit ?? 'ชิ้น').trim() || 'ชิ้น';
        if (!name) {
          throw new Error('MISSING_EQUIPMENT');
        }

        const eq = await tx.equipment.upsert({
          where: { name },
          create: { name, unit },
          update: {},
        });
        targetEquipmentId = eq.id;
      }

      return tx.meetingRoomEquipment.create({
        data: {
          roomId,
          equipmentId: targetEquipmentId,
          quantity,
          status: 'AVAILABLE',
        },
        include: { equipment: true },
      });
    });

    return NextResponse.json(serializeItem(created), { status: 201 });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'MISSING_EQUIPMENT') {
      return NextResponse.json({ error: 'กรุณาเลือกอุปกรณ์หรือพิมพ์ชื่ออุปกรณ์ใหม่' }, { status: 400 });
    }
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      return NextResponse.json({ error: 'อุปกรณ์นี้อยู่ในห้องประชุมนี้แล้ว' }, { status: 409 });
    }
    if (code === 'P2003') {
      return NextResponse.json({ error: 'ไม่พบห้องประชุมหรือรหัสอุปกรณ์ที่เลือก' }, { status: 404 });
    }
    console.error('POST /api/rooms/[id]/equipments error:', err);
    return NextResponse.json({ error: 'เพิ่มอุปกรณ์เข้าห้องไม่สำเร็จ' }, { status: 500 });
  }
}

// ปรับจำนวนอุปกรณ์ในห้องประชุม
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    const body = await req.json();
    const equipmentId = parseBigIntId(body.equipmentId ? String(body.equipmentId) : null);

    if (!roomId || !equipmentId) {
      return NextResponse.json({ error: 'รหัสห้องหรือรหัสอุปกรณ์ไม่ถูกต้อง' }, { status: 400 });
    }

    const quantity = Math.max(1, Number(body.quantity) || 1);

    const updated = await prisma.meetingRoomEquipment.update({
      where: { roomId_equipmentId: { roomId, equipmentId } },
      data: { quantity },
      include: { equipment: true },
    });

    return NextResponse.json(serializeItem(updated));
  } catch (err) {
    console.error('PATCH /api/rooms/[id]/equipments error:', err);
    return NextResponse.json({ error: 'แก้ไขจำนวนอุปกรณ์ไม่สำเร็จ' }, { status: 400 });
  }
}

// นำอุปกรณ์ออกจากห้องประชุม (ลบเฉพาะแถวเชื่อม ไม่ลบออกจากตาราง Equipment)
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const roomId = parseBigIntId(id);
    const { searchParams } = new URL(req.url);
    const equipmentId = parseBigIntId(searchParams.get('equipmentId'));

    if (!roomId || !equipmentId) {
      return NextResponse.json({ error: 'รหัสห้องหรือรหัสอุปกรณ์ไม่ถูกต้อง' }, { status: 400 });
    }

    await prisma.meetingRoomEquipment.delete({
      where: { roomId_equipmentId: { roomId, equipmentId } },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/rooms/[id]/equipments error:', err);
    return NextResponse.json({ error: 'ลบอุปกรณ์ออกจากห้องไม่สำเร็จ' }, { status: 400 });
  }
}
