'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { th } from 'date-fns/locale';
import { Bell, CheckCheck, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'NEW_BOOKING' | 'BOOKING_APPROVED' | 'BOOKING_REJECTED' | string;
  link?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

const getAutoDeleteCountdown = (readAt?: string | null) => {
  if (!readAt) return null;
  const expireAt = new Date(readAt).getTime() + 3 * 24 * 60 * 60 * 1000;
  const diffMs = expireAt - Date.now();
  if (diffMs <= 0) return 'กำลังลบรายการ...';
  const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  const hours = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  return `อ่านแล้ว • ลบอัตโนมัติในอีก ${days} วัน ${hours} ชม.`;
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const prevLatestIdRef = useRef<string | null>(null);
  const router = useRouter();

  const fetchNotifications = useCallback(async (isInitial = false) => {
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) return;

      const data: { notifications: NotificationItem[]; unreadCount: number } = await res.json();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);

      // เด้ง Toast แจ้งเตือนมุมจอทันทีเมื่อมีแจ้งเตือนใหม่เข้ามา
      const latest = data.notifications[0];
      if (latest && !latest.isRead) {
        if (!isInitial && prevLatestIdRef.current && prevLatestIdRef.current !== latest.id) {
          toast.info(latest.title, {
            description: latest.message,
            duration: 6000,
          });
        }
        prevLatestIdRef.current = latest.id;
      } else if (latest) {
        prevLatestIdRef.current = latest.id;
      }
    } catch {
      // ข้ามข้อผิดพลาดชั่วคราวของเครือข่าย
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) fetchNotifications(true);
    });

    // อัปเดตการแจ้งเตือนอัตโนมัติทุก 15 วินาที
    const timer = setInterval(() => {
      fetchNotifications(false);
    }, 15000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [fetchNotifications]);

  // ปิดกล่องแจ้งเตือนเมื่อคลิกพื้นที่ด้านนอก
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      const readAt = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true, readAt } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));

      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      });
    }

    setOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    const readAt = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.isRead ? n : { ...n, isRead: true, readAt }))
    );
    setUnreadCount(0);

    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    });
  };

  const renderIcon = (type: string) => {
    if (type === 'BOOKING_APPROVED') {
      return (
        <div className="p-2 rounded-xl bg-[#84B59F]/20 text-[#4D8B70] shrink-0">
          <CheckCircle2 className="w-4 h-4" />
        </div>
      );
    }
    if (type === 'BOOKING_REJECTED') {
      return (
        <div className="p-2 rounded-xl bg-[#E76F51]/15 text-[#E76F51] shrink-0">
          <XCircle className="w-4 h-4" />
        </div>
      );
    }
    return (
      <div className="p-2 rounded-xl bg-[#FEF3C7] text-[#D97706] shrink-0">
        <Clock className="w-4 h-4" />
      </div>
    );
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* ปุ่มรูปกระดิ่งพร้อมตัวเลขแจ้งเตือน */}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchNotifications(false);
        }}
        className="relative rounded-full w-9 h-9 p-0 text-[#5C4E45] hover:bg-[#FDF3E7]"
        title="การแจ้งเตือน"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E76F51] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Button>

      {/* กล่องรายการแจ้งเตือน */}
      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-3xl border border-[#F0E2D3] bg-[#FFFDF9] shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 bg-[#FDF8F3] border-b border-[#F0E2D3] flex items-center justify-between">
            <span className="text-sm font-bold text-[#4A403A] flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#F08A5D]" /> การแจ้งเตือน ({unreadCount} ใหม่)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs text-[#F08A5D] hover:underline flex items-center gap-1 font-medium"
              >
                <CheckCheck className="w-3.5 h-3.5" /> อ่านทั้งหมดแล้ว
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-[#F3EAE0]">
            {notifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#8C7A6E]">
                ยังไม่มีการแจ้งเตือนในขณะนี้
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors hover:bg-[#FDF3E7]/60 ${
                    !item.isRead ? 'bg-[#FFF7EE]' : 'bg-white'
                  }`}
                >
                  {renderIcon(item.type)}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#4A403A] leading-snug">
                        {item.title}
                      </p>
                      {!item.isRead && (
                        <span className="w-2 h-2 rounded-full bg-[#E76F51] shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-xs text-[#5C4E45] leading-relaxed line-clamp-2">
                      {item.message}
                    </p>
                    <p className="text-[11px] text-[#9E8E82]">
                      {formatDistanceToNow(new Date(item.createdAt), {
                        addSuffix: true,
                        locale: th,
                      })}
                    </p>
                    {item.isRead && item.readAt && (
                      <p className="text-[11px] text-[#9E8E82]">
                        {getAutoDeleteCountdown(item.readAt)}
                      </p>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}