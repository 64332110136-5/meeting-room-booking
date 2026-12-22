'use client';

import { useState, useEffect } from 'react';
import { Calendar, dateFnsLocalizer, Views, View } from 'react-big-calendar';
import {
  format,
  parse,
  startOfWeek,
  getDay,
  addMonths,
  endOfDay,
  startOfDay,
  isBefore,
  isAfter,
} from 'date-fns';
import { th } from 'date-fns/locale';
import { RoomStatusPopup, RoomType } from '@/components/RoomStatusPopup';
import { checkNonWorkingDay, HolidayItem } from '@/lib/holidays';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  LogIn,
  Users,
  Building2,
  Monitor,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  Clock,
  PhoneCall,
  Info,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const locales = { th };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales,
});

const CALENDAR_MIN_TIME = new Date(1970, 0, 1, 9, 0, 0);
const CALENDAR_MAX_TIME = new Date(1970, 0, 1, 16, 0, 0);

interface PublicBookingResource {
  id: string;
  subject: string;
  projectManager: string;
  tools?: string | null;
  startTime: string;
  endTime: string;
  createdAt?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  room: RoomType;
  user: {
    fullName: string;
    department: string;
  };
}

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: PublicBookingResource;
}

export default function PublicGuestPage() {
  const [rooms, setRooms] = useState<RoomType[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [filterRoomId, setFilterRoomId] = useState<string>('ALL');

  const [popupRoom, setPopupRoom] = useState<RoomType | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<PublicBookingResource | null>(null);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);

  const [view, setView] = useState<View>(Views.MONTH);
  const [date, setDate] = useState<Date | null>(null);
  const [todayDate, setTodayDate] = useState<Date | null>(null);

  const router = useRouter();

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const current = new Date();
      setDate(current);
      setTodayDate(current);
    });
    return () => {
      active = false;
    };
  }, []);

  // โหลดรายการห้องประชุมและวันหยุด
  useEffect(() => {
    let active = true;
    const loadData = async () => {
      const [roomsRes, holidaysRes] = await Promise.all([
        fetch('/api/rooms'),
        fetch('/api/holidays'),
      ]);
      if (!active) return;
      if (roomsRes.ok) setRooms(await roomsRes.json());
      if (holidaysRes.ok) setHolidays(await holidaysRes.json());
    };
    loadData();
    return () => {
      active = false;
    };
  }, []);

  // โหลดตารางการจองเพื่อแสดงช่วงเวลาที่ว่าง/ไม่ว่าง (ข้อ 3: แสดงชื่อรายการจองโดยตรง)
  useEffect(() => {
    let active = true;
    const loadBookings = async () => {
      const query = filterRoomId !== 'ALL' ? `?roomId=${filterRoomId}` : '';
      const res = await fetch(`/api/bookings${query}`);
      if (!res.ok || !active) return;

      const bookingsData: PublicBookingResource[] = await res.json();
      const activeBookings = bookingsData.filter((b) => b.status !== 'REJECTED');

      const formatted: CalendarEvent[] = activeBookings.map((b) => ({
        id: b.id,
        title: `${format(new Date(b.startTime), 'HH:mm')} ${b.subject} (${b.room?.roomNumber})`,
        start: new Date(b.startTime),
        end: new Date(b.endTime),
        resource: b,
      }));

      if (active) {
        setEvents(formatted);
      }
    };

    loadBookings();
    return () => {
      active = false;
    };
  }, [filterRoomId]);

  const maxAllowedDate = todayDate ? endOfDay(addMonths(todayDate, 3)) : null;

  const dayPropGetter = (cellDate: Date) => {
    if (!todayDate || !maxAllowedDate) return {};
    const todayStart = startOfDay(todayDate);
    const nonWork = checkNonWorkingDay(cellDate, holidays);

    if (isBefore(cellDate, todayStart) || isAfter(cellDate, maxAllowedDate) || nonWork.isBlocked) {
      return {
        style: {
          backgroundColor: '#F5F1EB',
          color: '#B5A89E',
        },
      };
    }
    return {};
  };

  // ข้อ 4: แถบสีส้มสำหรับสถานะรอดำเนินการ
  const eventPropGetter = (event: CalendarEvent) => {
    if (event.resource.status === 'PENDING') {
      return {
        className: 'event-pending',
        style: {
          backgroundColor: '#F97316',
          color: '#FFFFFF',
        },
      };
    }
    return {};
  };

  const availableRoomsCount = rooms.filter((r) => r.isAvailable).length;

  return (
    <div className="min-h-screen pb-14 bg-[#FFFDF9]">
      <main className="max-w-7xl mx-auto px-4 pt-6 space-y-8">
        {/* ส่วนต้อนรับและภาพรวมระบบ */}
        <section className="rounded-3xl bg-gradient-to-br from-[#FFF6EE] via-[#FDF3E7] to-[#F7ECE0] border border-[#F2DFC8] p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#F0E2D3] text-xs font-medium text-[#D96B3E]">
              <Sparkles className="w-3.5 h-3.5" /> ตรวจสอบห้องประชุมว่างและอุปกรณ์ได้ทันที
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#4A403A] leading-snug">
              ระบบจองห้องประชุมออนไลน์ ฝ่ายวิจัยและนวัตกรรม
            </h2>
            <p className="text-sm text-[#6D5D53] leading-relaxed">
              คุณสามารถเลือกดูรายละเอียดห้องประชุม ความจุ อุปกรณ์โสตทัศนูปกรณ์ และตรวจสอบตารางวัน-เวลาที่ว่างด้านล่างได้ทันที
              หากต้องการส่งคำขอจองห้องประชุม กรุณาเข้าสู่ระบบด้วยบัญชีผู้ใช้งาน
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0 w-full lg:w-auto">
            <div className="flex gap-3">
              <div className="bg-white/90 px-4 py-3 rounded-2xl border border-[#F0E2D3] text-center min-w-[115px]">
                <p className="text-xs text-[#8C7A6E]">ห้องทั้งหมด</p>
                <p className="text-2xl font-bold text-[#4A403A]">{rooms.length} ห้อง</p>
              </div>
              <div className="bg-white/90 px-4 py-3 rounded-2xl border border-[#D4E8DF] text-center min-w-[115px]">
                <p className="text-xs text-[#4D8B70]">พร้อมให้บริการ</p>
                <p className="text-2xl font-bold text-[#4D8B70]">{availableRoomsCount} ห้อง</p>
              </div>
            </div>
            <Link href="/login" className="w-full sm:w-auto">
              <Button className="w-full rounded-full bg-[#4A403A] hover:bg-[#362E2A] text-white h-10 px-6">
                เริ่มต้นจองห้องประชุม <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </Link>
          </div>
        </section>

        {/* รายการห้องประชุมทั้งหมด */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[#4A403A] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#F08A5D]" />
              รายการห้องประชุมและสถานะความพร้อม ({rooms.length} ห้อง)
            </h3>
            <span className="text-xs text-[#8C7A6E]">
              คลิกที่การ์ดห้องประชุมเพื่อดูรูปภาพและรายการอุปกรณ์ทั้งหมด
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => {
              const eqList = room.equipments || [];
              const damagedCount = room.damagedList?.length || 0;

              return (
                <Card
                  key={room.id}
                  onClick={() => {
                    setPopupRoom(room);
                    setPopupOpen(true);
                  }}
                  className="rounded-3xl border-[#F0E2D3] bg-white hover:border-[#F08A5D]/60 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between overflow-hidden"
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-[#F08A5D]">
                          ห้อง {room.roomNumber}
                        </span>
                        <CardTitle className="text-base font-bold text-[#4A403A] mt-0.5">
                          {room.roomName}
                        </CardTitle>
                        <p className="text-xs text-[#8C7A6E] mt-0.5">
                          {room.buildingName} ชั้น {room.floor}
                        </p>
                      </div>

                      {!room.isAvailable ? (
                        <Badge className="rounded-full bg-[#E76F51] text-white shrink-0">
                          <AlertTriangle className="w-3 h-3 mr-1" /> ปิดปรับปรุง
                        </Badge>
                      ) : damagedCount > 0 ? (
                        <Badge className="rounded-full bg-[#F4A261] text-white shrink-0">
                          <Wrench className="w-3 h-3 mr-1" /> ชำรุด {damagedCount} รายการ
                        </Badge>
                      ) : (
                        <Badge className="rounded-full bg-[#84B59F] text-white shrink-0">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> พร้อมใช้งาน
                        </Badge>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-1">
                    <div className="flex items-center gap-4 text-xs text-[#5C4E45] bg-[#FDF8F3] px-3 py-2 rounded-xl border border-[#F3EAE0]">
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#F08A5D]" />
                        ความจุ <strong>{room.capacity}</strong> ที่นั่ง
                      </span>
                      <span className="flex items-center gap-1">
                        <Monitor className="w-3.5 h-3.5 text-[#4D8B70]" />
                        อุปกรณ์ <strong>{eqList.length}</strong> รายการ
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {eqList.slice(0, 3).map((eq, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FDF3E7] text-[#8C5E3C] border border-[#F2DFC8]"
                        >
                          {eq}
                        </span>
                      ))}
                      {eqList.length > 3 && (
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#F7F3EE] text-[#8C7A6E]">
                          +{eqList.length - 3} อื่นๆ
                        </span>
                      )}
                    </div>

                    <div className="pt-1 flex items-center justify-between border-t border-[#F8F0E7]">
                      <span className="text-xs text-[#F08A5D] font-medium flex items-center gap-1">
                        <Info className="w-3.5 h-3.5" /> ดูรายละเอียดห้อง
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFilterRoomId(room.id);
                        }}
                        className="h-7 rounded-full text-xs text-[#5C4E45] hover:bg-[#FDF3E7]"
                      >
                        ดูตารางห้องนี้
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* ตารางปฏิทินตรวจสอบเวลาว่าง */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-9 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-2xl border border-[#F3EAE0] shadow-xs">
              <div className="space-y-1">
                <span className="text-sm font-bold text-[#4A403A]">
                  ตารางตรวจสอบการใช้ห้องประชุม (Availability Calendar)
                </span>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#8C7A6E]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#84B59F] inline-block" /> อนุมัติแล้ว (ไม่ว่าง)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] inline-block" /> รอดำเนินการอนุมัติ
                  </span>
                </div>
              </div>

              <Select
                value={filterRoomId}
                onValueChange={(val) => val && setFilterRoomId(val)}
              >
                <SelectTrigger className="w-[260px] rounded-full bg-[#FFFDF9] border-[#EBDCCB]">
                  <SelectValue placeholder="เลือกห้องประชุม" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">แสดงทุกห้องประชุม (All Rooms)</SelectItem>
                  {rooms.map((room) => (
                    <SelectItem key={room.id} value={room.id}>
                      {room.roomName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="h-[640px]">
              {date ? (
                <Calendar
                  localizer={localizer}
                  events={events}
                  startAccessor="start"
                  endAccessor="end"
                  culture="th"
                  view={view}
                  onView={setView}
                  date={date}
                  onNavigate={setDate}
                  min={CALENDAR_MIN_TIME}
                  max={CALENDAR_MAX_TIME}
                  selectable
                  dayPropGetter={dayPropGetter}
                  eventPropGetter={eventPropGetter}
                  onSelectSlot={() => setLoginPromptOpen(true)}
                  onSelectEvent={(event) => setSelectedEvent(event.resource)}
                  messages={{
                    today: 'ปัจจุบัน',
                    previous: 'ก่อนหน้า',
                    next: 'ถัดไป',
                    month: 'เดือน',
                    week: 'สัปดาห์',
                    day: 'วัน',
                  }}
                />
              ) : (
                <div className="h-full rounded-3xl bg-white border border-[#F3EAE0] flex items-center justify-center text-sm text-[#8C7A6E]">
                  กำลังโหลดตารางปฏิทิน...
                </div>
              )}
            </div>
          </div>

          {/* คอลัมน์ขวา: กล่องแนะนำการใช้งาน */}
          <div className="lg:col-span-3 space-y-4">
            <Card className="rounded-3xl border-[#F0E2D3] bg-white shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-[#4A403A]">
                  ต้องการจองห้องประชุม?
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-[#6D5D53] leading-relaxed">
                <p>
                  ผู้เยี่ยมชมสามารถดูสถานะห้องและช่วงเวลาว่างได้ทันที
                  หากต้องการทำรายการจองห้องประชุม กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อน
                </p>
                <Link href="/login" className="block">
                  <Button className="w-full rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white h-10 font-medium">
                    <LogIn className="w-4 h-4 mr-1.5" /> เข้าสู่ระบบเพื่อจองห้อง
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* กล่องหมายเหตุและระเบียบการใช้ห้องประชุม */}
        <section className="rounded-3xl bg-[#FFF6EE] border border-[#F5DFC9] p-5 sm:p-6 text-xs text-[#7A5036] space-y-2.5 leading-relaxed">
          <p className="font-bold text-sm flex items-center gap-2 text-[#D96B3E]">
            <Info className="w-4 h-4" /> หมายเหตุและระเบียบการใช้ห้องประชุม ฝ่ายวิจัยและนวัตกรรม
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1.5">
            <p>
              1. เปิดให้บริการจองในวันทำการ (จันทร์–ศุกร์) ช่วงเวลา <strong>09.00 – 16.00 น.</strong> และจองล่วงหน้าได้ไม่เกิน <strong>3 เดือน</strong>
            </p>
            <p>
              2. หากต้องการใช้ห้องประชุมนอกเวลาราชการ (<strong>08.30 – 16.30 น.</strong>) กรุณาทำบันทึกข้อความขออนุมัติจากฝ่ายวิจัยฯ
            </p>
            <p>
              3. สำหรับบุคคลภายนอกหากต้องการขอใช้ห้องประชุม กรุณาทำหนังสือบันทึกข้อความเพื่อขออนุมัติจากฝ่ายวิจัยฯ ล่วงหน้า
            </p>
            <p className="flex items-center gap-1.5 font-semibold text-[#5C3A24]">
              <PhoneCall className="w-3.5 h-3.5 text-[#D96B3E]" /> ติดต่อสอบถามเจ้าหน้าที่ฝ่ายวิจัยฯ โทร. 63355
            </p>
          </div>
        </section>
      </main>

      {/* Pop-up แสดงรายละเอียดและอุปกรณ์ของห้องประชุม */}
      <RoomStatusPopup
        room={popupRoom}
        open={popupOpen}
        onClose={() => setPopupOpen(false)}
      />

      {/* Pop-up แสดงรายละเอียดรายการจองเมื่อคลิกบนปฏิทิน (ข้อ 8) */}
      <Dialog
        open={Boolean(selectedEvent)}
        onOpenChange={(open) => !open && setSelectedEvent(null)}
      >
        <DialogContent className="rounded-3xl border-[#F0E2D3] bg-[#FFFDF9] max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              {selectedEvent?.status === 'PENDING' ? (
                <Badge className="rounded-full bg-[#F97316] text-white">
                  รอดำเนินการ (รอ Admin อนุมัติ)
                </Badge>
              ) : (
                <Badge className="rounded-full bg-[#84B59F] text-white">
                  อนุมัติแล้ว (จองสำเร็จ)
                </Badge>
              )}
            </div>
            <DialogTitle className="text-lg text-[#4A403A]">
              {selectedEvent?.subject}
            </DialogTitle>
            <DialogDescription className="text-[#8C7A6E]">
              {selectedEvent?.room?.roomName}
            </DialogDescription>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-2 text-sm text-[#5C4E45] py-2">
              <p>
                <strong>วัน-เวลาใช้งาน:</strong>{' '}
                {format(new Date(selectedEvent.startTime), 'dd/MM/yyyy HH:mm')} -{' '}
                {format(new Date(selectedEvent.endTime), 'HH:mm')} น.
              </p>
              <p>
                <strong>ผู้รับผิดชอบโครงการ:</strong> {selectedEvent.projectManager}
              </p>
              <p>
                <strong>หน่วยงานผู้จอง:</strong> {selectedEvent.user?.department}
              </p>
              <p className="text-xs text-[#8C7A6E] pt-1 border-t border-[#F3EAE0] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#F08A5D]" />
                <span>
                  ทำรายการจองเมื่อ:{' '}
                  {format(
                    new Date(selectedEvent.createdAt || selectedEvent.startTime),
                    'dd/MM/yyyy เวลา HH:mm น.'
                  )}
                </span>
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Pop-up ชวนเข้าสู่ระบบเมื่อผู้เยี่ยมชมคลิกช่องวันบนปฏิทิน */}
      <Dialog open={loginPromptOpen} onOpenChange={setLoginPromptOpen}>
        <DialogContent className="rounded-3xl border-[#F0E2D3] bg-[#FFFDF9] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#4A403A]">
              กรุณาเข้าสู่ระบบก่อนทำการจอง
            </DialogTitle>
            <DialogDescription className="text-sm text-[#6D5D53] pt-1">
              คุณกำลังใช้งานในโหมดผู้เยี่ยมชม กรุณาเข้าสู่ระบบหรือลงทะเบียนสมาชิกเพื่อทำการจองห้องประชุม
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-row justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setLoginPromptOpen(false)}
              className="rounded-full"
            >
              ดูตารางต่อ
            </Button>
            <Button
              type="button"
              onClick={() => router.push('/login')}
              className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
            >
              ไปหน้าเข้าสู่ระบบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}