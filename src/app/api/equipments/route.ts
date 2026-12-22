import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// ดึงรายการอุปกรณ์ทั้งหมดในตารางกลาง Equipment
export async function GET() {
  try {
    const items = await prisma.equipment.findMany({
      orderBy: { id: 'asc' },
      include: {
        _count: { select: { roomEquipments: true } },
      },
    });

    return NextResponse.json(
      items.map((eq) => ({
        id: eq.id.toString(),
        name: eq.name,
        unit: eq.unit,
        roomCount: eq._count.roomEquipments,
      }))
    );
  } catch (err) {
    console.error('GET /api/equipments error:', err);
    return NextResponse.json({ error: 'ไม่สามารถดึงรายการอุปกรณ์ได้' }, { status: 500 });
  }
}

// เพิ่มอุปกรณ์ชนิดใหม่ลงตารางกลาง Equipment
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const unit = String(body.unit ?? 'ชิ้น').trim() || 'ชิ้น';

    if (!name) {
      return NextResponse.json({ error: 'กรุณาระบุชื่ออุปกรณ์' }, { status: 400 });
    }

    const created = await prisma.equipment.create({
      data: { name, unit },
    });

    return NextResponse.json(
      {
        id: created.id.toString(),
        name: created.name,
        unit: created.unit,
        roomCount: 0,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      return NextResponse.json({ error: 'มีชื่ออุปกรณ์นี้ในระบบแล้ว' }, { status: 409 });
    }
    console.error('POST /api/equipments error:', err);
    return NextResponse.json({ error: 'เพิ่มอุปกรณ์ไม่สำเร็จ' }, { status: 500 });
  }
}
