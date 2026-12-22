import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';

// ดึงรายการวันหยุดทั้งหมด (เรียงตามวันที่)
export async function GET() {
  try {
    const holidays = await prisma.holiday.findMany({
      orderBy: { date: 'asc' },
    });
    return NextResponse.json(holidays);
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถดึงข้อมูลวันหยุดได้' }, { status: 500 });
  }
}

// เพิ่มวันหยุดใหม่ (เฉพาะ Admin)
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
    }

    const profile = await prisma.profile.findUnique({ where: { id: user.id } });
    if (profile?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้น' }, { status: 403 });
    }

    const body = await req.json();
    const date = String(body.date || '').trim().slice(0, 10);
    const name = String(body.name || '').trim();

    if (!date || !name) {
      return NextResponse.json({ error: 'กรุณาระบุวันที่และชื่อวันหยุดให้ครบถ้วน' }, { status: 400 });
    }

    const existing = await prisma.holiday.findUnique({ where: { date } });
    if (existing) {
      return NextResponse.json(
        { error: `วันที่ ${date} ถูกบันทึกเป็นวันหยุด "${existing.name}" ไว้แล้ว` },
        { status: 409 }
      );
    }

    const created = await prisma.holiday.create({
      data: { date, name },
    });

    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'เพิ่มวันหยุดไม่สำเร็จ' }, { status: 500 });
  }
}
