import { isWeekendDay, toDateKey } from '@/lib/holidays';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';
import { addMonths, endOfDay } from 'date-fns';

// ดึงรายการจองทั้งหมด / กรองตามห้อง / กรองเฉพาะของฉัน
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const roomId = searchParams.get('roomId');
    const onlyMine = searchParams.get('mine') === 'true';

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let mineUserId: bigint | undefined;
    if (onlyMine && user?.email) {
      const mineProfile = await prisma.profile.findUnique({
        where: { email: user.email },
        select: { id: true },
      });
      if (!mineProfile) {
        return NextResponse.json([]);
      }
      mineUserId = mineProfile.id;
    }

    const bookings = await prisma.booking.findMany({
      where: {
        ...(roomId && roomId !== 'ALL' ? { roomId } : {}),
        ...(mineUserId ? { userId: mineUserId } : {}),
      },
      include: {
        room: true,
        user: true,
      },
      orderBy: { startTime: 'asc' },
    });

    // หากยังไม่เข้าสู่ระบบ ให้ซ่อนเบอร์โทรและอีเมลเพื่อความเป็นส่วนตัว
    if (!user) {
      const sanitized = bookings.map((b) => ({
        ...b,
        tel: '***-***-****',
        user: {
          fullName: b.user.fullName,
          department: b.user.department,
        },
      }));
      return NextResponse.json(sanitized);
    }

    return NextResponse.json(bookings);
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถดึงข้อมูลการจองได้' }, { status: 500 });
  }
}

// สร้างคำขอจองห้องประชุมใหม่ (สถานะเริ่มต้น: PENDING รอดำเนินการ)
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนทำการจอง' }, { status: 401 });
    }

    const body = await req.json();
    const startTime = new Date(body.startTime);
    const endTime = new Date(body.endTime);

    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
      return NextResponse.json({ error: 'กรุณาระบุวันและเวลาให้ครบถ้วน' }, { status: 400 });
    }

    if (endTime <= startTime) {
      return NextResponse.json({ error: 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น' }, { status: 400 });
    }

    // ตรวจสอบวันเสาร์-อาทิตย์ (ล็อกอัตโนมัติทุกปี)
    const weekendCheck = isWeekendDay(startTime);
    if (weekendCheck.isWeekend) {
      return NextResponse.json(
        { error: `ไม่สามารถจองห้องประชุมใน${weekendCheck.dayName}ได้ (เปิดให้บริการเฉพาะวันจันทร์ - วันศุกร์)` },
        { status: 400 }
      );
    }

    // ตรวจสอบวันหยุดราชการ / วันหยุดพิเศษจากฐานข้อมูลของแอดมิน
    const dateKey = toDateKey(startTime);
    const holiday = await prisma.holiday.findUnique({ where: { date: dateKey } });
    if (holiday) {
      return NextResponse.json(
        { error: `ไม่สามารถจองในวันหยุดได้ (${holiday.name})` },
        { status: 400 }
      );
    }

    const now = new Date();
    const maxBookingDate = endOfDay(addMonths(now, 3));

    if (startTime < now) {
      return NextResponse.json({ error: 'ไม่สามารถจองวันและเวลาย้อนหลังได้' }, { status: 400 });
    }

    if (startTime > maxBookingDate || endTime > maxBookingDate) {
      return NextResponse.json(
        { error: 'สามารถจองห้องประชุมล่วงหน้าได้ไม่เกิน 3 เดือนเท่านั้น' },
        { status: 400 }
      );
    }

    const isSameDay =
      startTime.getFullYear() === endTime.getFullYear() &&
      startTime.getMonth() === endTime.getMonth() &&
      startTime.getDate() === endTime.getDate();

    if (!isSameDay) {
      return NextResponse.json(
        { error: 'กรุณาจองห้องประชุมแบบรายวัน (ภายในวันเดียวกัน)' },
        { status: 400 }
      );
    }

    const startMinutes = startTime.getHours() * 60 + startTime.getMinutes();
    const endMinutes = endTime.getHours() * 60 + endTime.getMinutes();

    if (startMinutes < 9 * 60 || endMinutes > 16 * 60) {
      return NextResponse.json(
        { error: 'เปิดให้จองเฉพาะช่วงเวลา 09:00 - 16:00 น. เท่านั้น' },
        { status: 400 }
      );
    }

    const room = await prisma.meetingRoom.findUnique({ where: { id: body.roomId } });
    if (!room) {
      return NextResponse.json({ error: 'ไม่พบข้อมูลห้องประชุมที่เลือก' }, { status: 404 });
    }
    if (!room.isAvailable) {
      return NextResponse.json(
        { error: room.unavailableMsg || 'ห้องประชุมนี้ปิดให้บริการชั่วคราว ไม่สามารถจองได้' },
        { status: 400 }
      );
    }

    // ตรวจสอบเวลาซ้ำซ้อนเฉพาะรายการที่ "รอดำเนินการ" หรือ "อนุมัติแล้ว"
    const overlapping = await prisma.booking.findFirst({
      where: {
        roomId: body.roomId,
        status: { in: ['PENDING', 'APPROVED'] },
        AND: [
          { startTime: { lt: endTime } },
          { endTime: { gt: startTime } },
        ],
      },
    });

    if (overlapping) {
      const statusLabel = overlapping.status === 'PENDING' ? 'รอดำเนินการอนุมัติ' : 'อนุมัติแล้ว';
      return NextResponse.json(
        { error: `ช่วงเวลาดังกล่าวมีการจอง "${overlapping.subject}" (${statusLabel}) แล้ว` },
        { status: 409 }
      );
    }

    // ค้นหา Profile จากอีเมลของ Supabase Auth เพื่อเอา profile.id (BigInt)
    const profile = await prisma.profile.findUnique({
      where: { email: user.email! },
    });

    if (!profile) {
      return NextResponse.json(
        { error: 'ไม่พบข้อมูลโปรไฟล์ผู้ใช้งานในระบบ' },
        { status: 404 }
      );
    }

    const cleanedTel = String(body.tel ?? '').replace(/\D/g, '');
    if (!/^\d{10}$/.test(cleanedTel)) {
      return NextResponse.json(
        { error: 'กรุณากรอกเบอร์โทรศัพท์ติดต่อให้เป็นตัวเลขครบ 10 หลัก' },
        { status: 400 }
      );
    }

    const newBooking = await prisma.booking.create({
      data: {
        roomId: body.roomId,
        userId: profile.id,
        startTime,
        endTime,
        subject: body.subject,
        projectManager: body.projectManager,
        tools: body.tools || '',
        otherDetails: body.otherDetails || '',
        tel: cleanedTel,
        status: 'PENDING',
      },
      include: {
        room: true,
        user: true,
      },
    });

    // ค้นหาผู้ดูแลระบบ (ADMIN) ทุกคนเพื่อส่งแจ้งเตือนคำขอจองใหม่
    const admins = await prisma.profile.findMany({
      where: { role: 'ADMIN' },
      select: { id: true },
    });

    if (admins.length > 0) {
      const dateLabel = startTime.toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const timeLabel = `${String(startTime.getHours()).padStart(2, '0')}:${String(
        startTime.getMinutes()
      ).padStart(2, '0')} - ${String(endTime.getHours()).padStart(2, '0')}:${String(
        endTime.getMinutes()
      ).padStart(2, '0')} น.`;

      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          title: 'มีคำขอจองห้องประชุมใหม่รออนุมัติ',
          message: `${newBooking.user.fullName} ขอจอง "${newBooking.room.roomName}" หัวข้อ "${newBooking.subject}" วันที่ ${dateLabel} เวลา ${timeLabel}`,
          type: 'NEW_BOOKING',
          link: '/admin/rooms',
        })),
      });
    }

    return NextResponse.json(newBooking, { status: 201 });
  } catch (error) {
    console.error('POST /api/bookings ERROR:', error);
    return NextResponse.json(
      {
        error: 'เกิดข้อผิดพลาดในการบันทึกการจอง',
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}