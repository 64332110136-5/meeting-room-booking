'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { NotificationBell } from '@/components/NotificationBell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  CalendarDays,
  CalendarCheck2,
  UserCog,
  FileText,
  Settings,
  LogOut,
  LogIn,
} from 'lucide-react';

interface UserProfile {
  id: string;
  fullName: string;
  role: 'USER' | 'ADMIN';
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const res = await fetch('/api/profile');
        if (!active) return;
        if (res.ok) {
          setProfile(await res.json());
        } else {
          setProfile(null);
        }
      } catch {
        if (active) setProfile(null);
      } finally {
        if (active) setLoaded(true);
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    router.push('/login');
  };

  const navBtnClass = (href: string) =>
    `rounded-full text-xs sm:text-sm ${
      pathname === href
        ? 'bg-[#FDF3E7] text-[#D96B3E] font-semibold'
        : 'text-[#5C4E45] hover:bg-[#FDF3E7]'
    }`;

  return (
    <header className="bg-white/90 backdrop-blur border-b border-[#F3EAE0] sticky top-0 z-40 print:hidden">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <Link href={profile ? '/' : '/public'} className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#F08A5D] text-white flex items-center justify-center shadow-sm shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base sm:text-lg text-[#4A403A] leading-tight">
                MEETING ROOM Booking
              </span>
              {loaded && !profile && (
                <Badge
                  variant="secondary"
                  className="rounded-full bg-[#FDF3E7] text-[#8C5E3C] border border-[#F2DFC8] text-[11px]"
                >
                  โหมดผู้เยี่ยมชม
                </Badge>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-[#8C7A6E]">
              ฝ่ายวิจัยและนวัตกรรม คณะแพทยศาสตร์ มข.
            </p>
          </div>
        </Link>

        {loaded && profile ? (
          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Link href="/">
              <Button variant="ghost" size="sm" className={navBtnClass('/')}>
                <CalendarDays className="w-4 h-4 mr-1.5 text-[#F08A5D]" /> ปฏิทินจองห้อง
              </Button>
            </Link>
            <Link href="/booking-status">
              <Button variant="ghost" size="sm" className={navBtnClass('/booking-status')}>
                <CalendarCheck2 className="w-4 h-4 mr-1.5 text-[#F08A5D]" /> รายการจองของฉัน
              </Button>
            </Link>
            <Link href="/my-bookings">
              <Button variant="ghost" size="sm" className={navBtnClass('/my-bookings')}>
                <UserCog className="w-4 h-4 mr-1.5 text-[#84B59F]" /> โปรไฟล์
              </Button>
            </Link>
            {profile.role === 'ADMIN' && (
              <>
                <Link href="/reports">
                  <Button variant="ghost" size="sm" className={navBtnClass('/reports')}>
                    <FileText className="w-4 h-4 mr-1.5 text-[#84B59F]" /> รายงานประจำวัน
                  </Button>
                </Link>
                <Link href="/admin/rooms">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full border-[#F08A5D]/40 text-[#D96B3E] bg-[#FFF8F4]"
                  >
                    <Settings className="w-4 h-4 mr-1.5" /> จัดการระบบ (Admin)
                  </Button>
                </Link>
              </>
            )}
            <NotificationBell />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="rounded-full text-[#9E8E82] hover:text-red-500 hover:bg-red-50"
            >
              <LogOut className="w-4 h-4 mr-1" /> ออก
            </Button>
          </nav>
        ) : (
          loaded &&
          pathname !== '/login' && (
            <Link href="/login">
              <Button className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white shadow-sm px-5">
                <LogIn className="w-4 h-4 mr-1.5" /> เข้าสู่ระบบ / ลงทะเบียน
              </Button>
            </Link>
          )
        )}
      </div>
    </header>
  );
}