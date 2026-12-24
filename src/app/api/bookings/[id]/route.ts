import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';
import { isWeekendDay, toDateKey } from '@/lib/holidays';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ error: 'รหัสรายการจองไม่ถูกต้อง' }, { status: 400 });
    }
    const bookingId = BigInt(id);

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
    }

    const [profile, existingBooking] = await Promise.all([
      prisma.profile.findUnique({
        where: { email: user.email.trim().toLowerCase() },
      }),
      prisma.booking.findUnique({ where: { id: bookingId } }),
    ]);

    if (!existingBooking) {
      return NextResponse.json({ error: 'ไม่พบรายการจอง' }, { status: 404 });
    }

    const body = await req.json();

    // =========================================================================
    // กรณีที่ 1: ผู้ใช้งานทั่วไป (USER) แก้ไขคำขอจองของตนเอง
    // =========================================================================
    if (profile?.role !== 'ADMIN') {
      if (existingBooking.userId !== profile?.id) {
        return NextResponse.json({ error: 'คุณไม่มีสิทธิ์แก้ไขรายการจองนี้' }, { status: 403 });
      }

      // ล็อกไม่ให้แก้ไขหากแอดมินอนุมัติหรือดำเนินการพิจารณาแล้ว
      if (existingBooking.status !== 'PENDING') {
        return NextResponse.json(
          {
            error:
              'ไม่สามารถแก้ไขรายการจองได้ เนื่องจากผู้ดูแลระบบได้อนุมัติหรือพิจารณาคำขอนี้แล้ว',
          },
          { status: 403 }
        );
      }

      const startTime = new Date(body.startTime);
      const endTime = new Date(body.endTime);

      if (isNaN(startTime.getTime()) || isNaN(endTime.getTime()) || endTime <= startTime) {
        return NextResponse.json({ error: 'วันและเวลาไม่ถูกต้อง' }, { status: 400 });
      }

      // ตรวจสอบวันเสาร์-อาทิตย์
      const weekendCheck = isWeekendDay(startTime);
      if (weekendCheck.isWeekend) {
        return NextResponse.json(
          {
            error: `ไม่สามารถจองห้องประชุมใน${weekendCheck.dayName}ได้ (เปิดให้บริการเฉพาะวันจันทร์ - วันศุกร์)`,
          },
          { status: 400 }
        );
      }

      // ตรวจสอบวันหยุดราชการ / วันหยุดพิเศษจากฐานข้อมูล
      const dateKey = toDateKey(startTime);
      const holiday = await prisma.holiday.findUnique({ where: { date: dateKey } });
      if (holiday) {
        return NextResponse.json(
          { error: `ไม่สามารถจองในวันหยุดได้ (${holiday.name})` },
          { status: 400 }
        );
      }

      // ตรวจสอบสถานะห้องประชุม
      const roomIdBigInt = BigInt(body.roomId);
      const room = await prisma.meetingRoom.findUnique({ where: { id: roomIdBigInt } });
      if (!room || room.deletedAt) {
        return NextResponse.json({ error: 'ไม่พบข้อมูลห้องประชุม' }, { status: 404 });
      }
      if (!room.isAvailable) {
        return NextResponse.json(
          { error: room.unavailableMsg || 'ห้องประชุมนี้ปิดให้บริการชั่วคราว ไม่สามารถจองได้' },
          { status: 400 }
        );
      }

      // ตรวจสอบเวลาจองซ้ำซ้อน (ยกเว้นรายการตัวเอง)
      const overlapping = await prisma.booking.findFirst({
        where: {
          id: { not: bookingId },
          roomId: roomIdBigInt,
          status: { in: ['PENDING', 'APPROVED'] },
          AND: [{ startTime: { lt: endTime } }, { endTime: { gt: startTime } }],
        },
      });

      if (overlapping) {
        return NextResponse.json(
          { error: `ช่วงเวลาดังกล่าวมีการจอง "${overlapping.subject}" แล้ว กรุณาเลือกเวลาอื่น` },
          { status: 409 }
        );
      }

      const userUpdated = await prisma.booking.update({
        where: { id: bookingId },
        data: {
          roomId: roomIdBigInt,
          startTime,
          endTime,
          subject: body.subject,
          projectManager: body.projectManager,
          tools: body.tools || '',
          otherDetails: body.otherDetails || '',
          tel: body.tel,
        },
        include: { room: true },
      });

      return NextResponse.json(userUpdated);
    }

    // =========================================================================
    // กรณีที่ 2: ผู้ดูแลระบบ (ADMIN) แก้ไขรายละเอียด หรือกดอนุมัติ / ไม่อนุมัติ
    // =========================================================================
    if (body.isEdit || (body.startTime && body.endTime)) {
      const roomIdBigInt = BigInt(body.roomId);
      const startTime = new Date(body.startTime);
      const endTime = new Date(body.endTime);

      if (isNaN(startTime.getTime()) || isNaN(endTime.getTime()) || endTime <= startTime) {
        return NextResponse.json({ error: 'วันและเวลาไม่ถูกต้อง' }, { status: 400 });
      }

      const overlapping = await prisma.booking.findFirst({
        where: {
          id: { not: bookingId },
          roomId: roomIdBigInt,
          status: { in: ['PENDING', 'APPROVED'] },
          AND: [{ startTime: { lt: endTime } }, { endTime: { gt: startTime } }],
        },
      });

      if (overlapping) {
        return NextResponse.json(
          { error: `ช่วงเวลาดังกล่าวทับซ้อนกับรายการ "${overlapping.subject}"` },
          { status: 409 }
        );
      }

      const edited = await prisma.booking.update({
        where: { id: bookingId },
        data: {
          roomId: roomIdBigInt,
          startTime,
          endTime,
          subject: body.subject,
          projectManager: body.projectManager,
          tools: body.tools || '',
          otherDetails: body.otherDetails || '',
          tel: body.tel,
          ...(body.status ? { status: body.status } : {}),
          rejectReason:
            body.status === 'REJECTED' ? body.rejectReason || 'ไม่ผ่านการอนุมัติ' : null,
        },
        include: { room: true },
      });

      await prisma.notification.create({
        data: {
          userId: edited.userId,
          title: 'ผู้ดูแลระบบได้แก้ไขข้อมูลการจองของคุณ',
          message: `รายการจอง "${edited.subject}" (${edited.room.roomName}) ถูกปรับปรุงรายละเอียดโดยผู้ดูแลระบบ`,
          type: 'INFO',
          link: '/booking-status',
        },
      });

      return NextResponse.json(edited);
    }

    // กรณี Admin กดอนุมัติ / ไม่อนุมัติตามปกติ
    const rejectText = body.rejectReason || 'ไม่ผ่านการอนุมัติ';
    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: body.status,
        rejectReason: body.status === 'REJECTED' ? rejectText : null,
      },
      include: { room: true },
    });

    const isApproved = body.status === 'APPROVED';
    await prisma.notification.create({
      data: {
        userId: updated.userId,
        title: isApproved
          ? 'อนุมัติการจองห้องประชุมแล้ว (จองสำเร็จ)'
          : 'คำขอจองห้องประชุมไม่ผ่านการอนุมัติ',
        message: isApproved
          ? `คำขอจอง "${updated.room.roomName}" หัวข้อ "${updated.subject}" ได้รับการอนุมัติเรียบร้อยแล้ว`
          : `คำขอจอง "${updated.room.roomName}" หัวข้อ "${updated.subject}" ไม่ผ่านการอนุมัติ (เหตุผล: ${rejectText})`,
        type: isApproved ? 'BOOKING_APPROVED' : 'BOOKING_REJECTED',
        link: '/booking-status',
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('PATCH /api/bookings/[id] ERROR:', error);
    return NextResponse.json(
      {
        error: 'อัปเดตข้อมูลการจองไม่สำเร็จ',
        detail: error instanceof Error ? error.message : String(error),
      },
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

    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ error: 'รหัสรายการจองไม่ถูกต้อง' }, { status: 400 });
    }
    const bookingId = BigInt(id);

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
    }

    const profile = await prisma.profile.findUnique({
      where: { email: user.email.trim().toLowerCase() },
    });
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });

    if (!booking) {
      return NextResponse.json({ error: 'ไม่พบรายการจอง' }, { status: 404 });
    }

    if (booking.userId !== profile?.id && profile?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์ยกเลิกรายการจองนี้' }, { status: 403 });
    }

    await prisma.booking.delete({ where: { id: bookingId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'ยกเลิกการจองไม่สำเร็จ' }, { status: 500 });
  }
}
