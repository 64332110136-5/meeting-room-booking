import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

// ดึงรายการแจ้งเตือนของผู้ใช้งานปัจจุบัน
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ notifications: [], unreadCount: 0 }, { status: 401 });
    }

    const cutoffDate = new Date(Date.now() - THREE_DAYS_MS);

    await prisma.notification.deleteMany({
      where: {
        isRead: true,
        readAt: { not: null, lte: cutoffDate },
      },
    });

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: user.id,
          OR: [{ isRead: false }, { readAt: null }, { readAt: { gt: cutoffDate } }],
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
    ]);

    return NextResponse.json({ notifications, unreadCount });
  } catch {
    return NextResponse.json({ error: 'ไม่สามารถดึงข้อมูลแจ้งเตือนได้' }, { status: 500 });
  }
}

// ทำเครื่องหมายว่าอ่านแล้ว (รายรายการ หรือ อ่านทั้งหมด)
export async function PATCH(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
    }

    const body = await req.json();
    const now = new Date();
    const profile = await prisma.profile.findUnique({
      where: { authId: user.id },
      select: { id: true },
    });

    if (!profile) {
      return NextResponse.json({ error: 'ไม่พบโปรไฟล์ผู้ใช้งาน' }, { status: 404 });
    }

    const targetUserId = profile.id;
    if (body.markAll) {
      await prisma.notification.updateMany({
        where: { userId: targetUserId, isRead: false },
        data: { isRead: true, readAt: now },
      });
    } else if (body.id !== undefined && body.id !== null) {
      const rawId = String(body.id).trim();
      if (!/^\d+$/.test(rawId)) {
        return NextResponse.json({ error: 'รหัสแจ้งเตือนไม่ถูกต้อง' }, { status: 400 });
      }

      await prisma.notification.updateMany({
        where: { id: BigInt(rawId), userId: targetUserId, isRead: false },
        data: { isRead: true, readAt: now },
      });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'อัปเดตสถานะแจ้งเตือนไม่สำเร็จ' }, { status: 500 });
  }
}