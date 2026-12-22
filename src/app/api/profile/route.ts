import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';

// ดึงข้อมูลโปรไฟล์ตัวเอง (พร้อมอัปเดตเวลาออนไลน์) หรือรายชื่อสมาชิกทั้งหมด (สำหรับ Admin)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const getAll = searchParams.get('all') === 'true';

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json(null, { status: 401 });

    // กรณี Admin ดึงรายชื่อสมาชิกทั้งหมด (รวมที่ถูกลบเพื่อนำไปแสดงในส่วนกู้คืน)
    if (getAll) {
      const profiles = await prisma.profile.findMany({
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json(profiles);
    }

    // กรณีผู้ใช้งานทั่วไปดึงโปรไฟล์ตัวเอง (ค้นหาด้วย authId เพราะ id เป็น BigInt)
    const existingProfile = await prisma.profile.findUnique({
      where: { authId: user.id },
    });

    if (!existingProfile) {
      return NextResponse.json(null);
    }

    // หากบัญชีถูก Admin ลบ (Soft Delete) ให้แจ้งสถานะ 403 เพื่อบังคับออกจากระบบ
    if (existingProfile.deletedAt) {
      return NextResponse.json(
        { error: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ', deleted: true },
        { status: 403 }
      );
    }

    // อัปเดตเวลาใช้งานล่าสุด (Heartbeat)
    const updatedProfile = await prisma.profile.update({
      where: { authId: user.id },
      data: { lastActiveAt: new Date() },
    });

    return NextResponse.json(updatedProfile);
  } catch (err) {
    console.error('GET /api/profile error:', err);
    return NextResponse.json({ error: 'ไม่สามารถดึงข้อมูลโปรไฟล์ได้' }, { status: 500 });
  }
}

// สร้างหรืออัปเดตข้อมูลโปรไฟล์ (รองรับทั้ง authId แบบ UUID และ id แบบ BigInt)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawId = body.authId || body.id;

    if (!rawId || !body.email || !body.fullName) {
      return NextResponse.json(
        { error: 'ข้อมูลไม่ครบถ้วน กรุณากรอกชื่อ-นามสกุล และอีเมล' },
        { status: 400 }
      );
    }

    // กรณีหน้าโปรไฟล์ส่ง id ที่เป็นตัวเลข BigInt มาอัปเดต
    if (!body.authId && /^\d+$/.test(String(rawId))) {
      const profile = await prisma.profile.update({
        where: { id: BigInt(rawId) },
        data: {
          fullName: body.fullName,
          department: body.department || 'ฝ่ายวิจัย',
          faculty: body.faculty || 'คณะแพทยศาสตร์',
          tel: body.tel || '',
          lastActiveAt: new Date(),
        },
      });
      return NextResponse.json(profile);
    }

    // กรณีหน้าลงทะเบียนส่ง Supabase Auth UUID มาสร้าง/อัปเดต
    const profile = await prisma.profile.upsert({
      where: { authId: String(rawId) },
      update: {
        fullName: body.fullName,
        department: body.department || 'ฝ่ายวิจัย',
        faculty: body.faculty || 'คณะแพทยศาสตร์',
        tel: body.tel || '',
        lastActiveAt: new Date(),
      },
      create: {
        authId: String(rawId),
        email: body.email,
        fullName: body.fullName,
        department: body.department || 'ฝ่ายวิจัย',
        faculty: body.faculty || 'คณะแพทยศาสตร์',
        tel: body.tel || '',
        lastActiveAt: new Date(),
      },
    });

    return NextResponse.json(profile);
  } catch (err) {
    console.error('POST /api/profile error:', err);
    const message = err instanceof Error ? err.message : 'บันทึกข้อมูลโปรไฟล์ไม่สำเร็จ';
    return NextResponse.json(
      { error: `บันทึกข้อมูลโปรไฟล์ไม่สำเร็จ: ${message}` },
      { status: 400 }
    );
  }
}

// แก้ไขข้อมูลสมาชิก / เปลี่ยนสิทธิ์ / ลบ (Soft Delete) / กู้คืน / บันทึกเวลาออฟไลน์เมื่อกด Logout
export async function PATCH(req: Request) {
  try {
    const body = await req.json();

    if (body.action === 'LOGOUT') {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await prisma.profile.updateMany({
          where: { authId: user.id },
          data: { lastActiveAt: new Date(Date.now() - 10 * 60 * 1000) },
        });
      }
      return NextResponse.json({ success: true });
    }

    if (!body.id || !/^\d+$/.test(String(body.id))) {
      return NextResponse.json({ error: 'รหัสผู้ใช้งานไม่ถูกต้อง' }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {};
    if (body.fullName !== undefined) updateData.fullName = body.fullName;
    if (body.department !== undefined) updateData.department = body.department;
    if (body.faculty !== undefined) updateData.faculty = body.faculty;
    if (body.tel !== undefined) updateData.tel = body.tel;
    if (body.role !== undefined) updateData.role = body.role;
    if (body.deletedAt !== undefined) {
      updateData.deletedAt = body.deletedAt ? new Date(body.deletedAt) : null;
    }

    const updated = await prisma.profile.update({
      where: { id: BigInt(body.id) },
      data: updateData,
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error('PATCH /api/profile error:', err);
    return NextResponse.json({ error: 'อัปเดตข้อมูลผู้ใช้งานไม่สำเร็จ' }, { status: 400 });
  }
}
