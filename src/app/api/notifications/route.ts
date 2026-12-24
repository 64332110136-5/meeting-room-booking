import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';

async function withDbRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (retries > 0 && (code === 'P1017' || code === 'P1001')) {
      await new Promise((r) => setTimeout(r, 300));
      return withDbRetry(fn, retries - 1);
    }
    throw err;
  }
}

// ดึงรายการแจ้งเตือนของผู้ใช้งานปัจจุบัน
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json({ notifications: [], unreadCount: 0 }, { status: 401 });
    }

    const email = user.email.trim().toLowerCase();

    const profile = await withDbRetry(() =>
      prisma.profile.findUnique({
        where: { email },
        select: { id: true },
      })
    );

    if (!profile) {
      return NextResponse.json({ notifications: [], unreadCount: 0 });
    }

    const [notifications, unreadCount] = await withDbRetry(() =>
      Promise.all([
        prisma.notification.findMany({
          where: { userId: profile.id },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        prisma.notification.count({
          where: { userId: profile.id, isRead: false },
        }),
      ])
    );

    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    console.error('GET /api/notifications error:', error);
    return NextResponse.json({ error: 'โหลดการแจ้งเตือนไม่สำเร็จ' }, { status: 500 });
  }
}

// ทำเครื่องหมายว่าอ่านแล้ว (รายรายการ หรือ อ่านทั้งหมด)
export async function PATCH(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
    }

    const email = user.email.trim().toLowerCase();
    const profile = await withDbRetry(() =>
      prisma.profile.findUnique({
        where: { email },
        select: { id: true },
      })
    );

    if (!profile) {
      return NextResponse.json({ error: 'ไม่พบข้อมูลผู้ใช้งาน' }, { status: 404 });
    }

    const body = await req.json();

    if (body.markAll) {
      await withDbRetry(() =>
        prisma.notification.updateMany({
          where: { userId: profile.id, isRead: false },
          data: { isRead: true },
        })
      );
    } else if (body.id && /^\d+$/.test(String(body.id))) {
      await withDbRetry(() =>
        prisma.notification.updateMany({
          where: { id: BigInt(body.id), userId: profile.id },
          data: { isRead: true },
        })
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('PATCH /api/notifications error:', err);
    return NextResponse.json(
      {
        error: 'อัปเดตสถานะแจ้งเตือนไม่สำเร็จ',
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
