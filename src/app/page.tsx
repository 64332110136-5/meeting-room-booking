'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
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
import { BookingDateTimePicker } from '@/components/BookingDateTimePicker';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { checkNonWorkingDay, HolidayItem, toDateKey } from '@/lib/holidays';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  Sparkles,
  AlertTriangle,
  Wrench,
  CheckCircle2,
  ShieldAlert,
  Info,
  PhoneCall,
  Clock,
} from 'lucide-react';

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

interface BookingResource {
  id: string;
  roomId: string;
  subject: string;
  projectManager: string;
  tools?: string | null;
  otherDetails?: string | null;
  tel: string;
  startTime: string;
  endTime: string;
  createdAt?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  room: RoomType;
  user?: {
    fullName: string;
    department: string;
  };
}

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: BookingResource;
}

interface UserProfile {
  id: string;
  fullName: string;
  department: string;
  tel: string;
  role: 'USER' | 'ADMIN';
}

export default function HomePage() {
  const [rooms, setRooms] = useState<RoomType[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [allBookings, setAllBookings] = useState<BookingResource[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [filterRoomId, setFilterRoomId] = useState<string>('ALL');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [popupRoom, setPopupRoom] = useState<RoomType | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<BookingResource | null>(null);

  // Calendar states
  const [view, setView] = useState<View>(Views.MONTH);
  const [date, setDate] = useState<Date | null>(null);
  const [todayDate, setTodayDate] = useState<Date | null>(null);

  // Form states
  const [bookingDate, setBookingDate] = useState('');
  const [startHour, setStartHour] = useState('09:00');
  const [endHour, setEndHour] = useState('12:00');
  const [subject, setSubject] = useState('');
  const [projectManager, setProjectManager] = useState('');
  const [tools, setTools] = useState('');
  const [otherDetails, setOtherDetails] = useState('');
  const [tel, setTel] = useState('');
  const [ackDamaged, setAckDamaged] = useState(false);

  const [confirmBookingOpen, setConfirmBookingOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const now = new Date();
      setDate(now);
      setTodayDate(now);
    });
    return () => {
      active = false;
    };
  }, []);

  // โหลดข้อมูลห้องประชุม โปรไฟล์ และวันหยุด
  useEffect(() => {
    let active = true;
    const loadInitialData = async () => {
      const [roomsRes, profileRes, holidaysRes] = await Promise.all([
        fetch('/api/rooms'),
        fetch('/api/profile'),
        fetch('/api/holidays'),
      ]);

      if (!active) return;

      if (roomsRes.ok) {
        const roomsData: RoomType[] = await roomsRes.json();
        setRooms(roomsData);
        if (roomsData.length > 0) {
          setSelectedRoomId((prev) => prev || roomsData[0].id);
        }
      }

      if (profileRes.ok) {
        const profileData: UserProfile | null = await profileRes.json();
        setProfile(profileData);
        if (profileData?.tel) {
          setTel((prev) => prev || profileData.tel);
        }
      }

      if (holidaysRes.ok) {
        setHolidays(await holidaysRes.json());
      }
    };

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  // โหลดรายการจองทั้งหมดสำหรับปฏิทินและเช็กช่วงเวลาว่าง
  const loadBookings = useCallback(async () => {
    const res = await fetch('/api/bookings');
    if (!res.ok) return;

    const bookingsData: BookingResource[] = await res.json();
    const activeBookings = bookingsData.filter((b) => b.status !== 'REJECTED');
    setAllBookings(activeBookings);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadBookings();
    });
    return () => {
      active = false;
    };
  }, [loadBookings]);

  // กรองรายการจองตามห้องที่เลือกดูบนปฏิทิน (ข้อ 3: แสดงชื่อรายการจองโดยตรง)
  const events = useMemo(() => {
    const filtered =
      filterRoomId === 'ALL'
        ? allBookings
        : allBookings.filter((b) => b.roomId === filterRoomId);

    const formattedEvents: CalendarEvent[] = filtered.map((b) => ({
      id: b.id,
      title: `${format(new Date(b.startTime), 'HH:mm')} ${b.subject} (${b.room?.roomNumber})`,
      start: new Date(b.startTime),
      end: new Date(b.endTime),
      resource: b,
    }));

    return formattedEvents;
  }, [allBookings, filterRoomId]);

  const currentRoom = rooms.find((r) => r.id === selectedRoomId);
  const damagedList = currentRoom?.damagedList || [];
  const hasDamagedItems = damagedList.length > 0;

  const nonWorkingStatus = bookingDate
    ? checkNonWorkingDay(bookingDate, holidays)
    : { isBlocked: false, reason: '' };

  const roomBookedSlots = allBookings
    .filter((b) => b.roomId === selectedRoomId)
    .map((b) => ({
      startTime: b.startTime,
      endTime: b.endTime,
      subject: b.subject,
    }));

  const handleRoomSelectForBooking = (roomId: string | null) => {
    if (!roomId) return;
    setSelectedRoomId(roomId);
    setAckDamaged(false);
    const found = rooms.find((r) => r.id === roomId);
    if (found) {
      setPopupRoom(found);
      setPopupOpen(true);
    }
  };

  // เมื่อคลิกเลือกช่องวัน/เวลาบนปฏิทิน
  const handleSelectSlot = (slotInfo: { start: Date; end: Date }) => {
    if (todayDate) {
      const todayStart = startOfDay(todayDate);
      const maxAllowed = endOfDay(addMonths(todayDate, 3));
      if (isBefore(slotInfo.start, todayStart)) {
        toast.error('ไม่สามารถจองห้องประชุมย้อนหลังได้');
        return;
      }
      if (isAfter(slotInfo.start, maxAllowed)) {
        toast.error('สามารถจองห้องประชุมล่วงหน้าได้ไม่เกิน 3 เดือน');
        return;
      }
    }

    const dayCheck = checkNonWorkingDay(slotInfo.start, holidays);
    if (dayCheck.isBlocked) {
      toast.error(dayCheck.reason);
      return;
    }

    setBookingDate(toDateKey(slotInfo.start));
    const clickedHour = slotInfo.start.getHours();
    if (clickedHour >= 9 && clickedHour <= 15) {
      const startStr = `${String(clickedHour).padStart(2, '0')}:00`;
      const endStr = `${String(Math.min(clickedHour + 2, 16)).padStart(2, '0')}:00`;
      setStartHour(startStr);
      setEndHour(endStr);
    }
    toast.info('ดึงวันที่เลือกลงในแบบฟอร์มจองแล้ว');
  };

  const handleBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRoomId) {
      toast.error('กรุณาเลือกห้องประชุม');
      return;
    }
    if (!bookingDate) {
      toast.error('กรุณาเลือกวันที่ต้องการจอง');
      return;
    }

    const dayCheck = checkNonWorkingDay(bookingDate, holidays);
    if (dayCheck.isBlocked) {
      toast.error(dayCheck.reason);
      return;
    }

    if (endHour <= startHour) {
      toast.error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
      return;
    }

    const cleanedTel = tel.replace(/\D/g, '');
    if (!/^\d{10}$/.test(cleanedTel)) {
      toast.error('กรุณากรอกเบอร์โทรศัพท์ติดต่อให้เป็นตัวเลขครบ 10 หลัก');
      return;
    }

    if (hasDamagedItems && !ackDamaged) {
      toast.error('กรุณากดรับทราบรายการอุปกรณ์ชำรุดก่อนส่งคำขอจอง');
      return;
    }

    setConfirmBookingOpen(true);
  };

  const executeCreateBooking = async () => {
    setSubmitting(true);
    const startTime = new Date(`${bookingDate}T${startHour}:00`).toISOString();
    const endTime = new Date(`${bookingDate}T${endHour}:00`).toISOString();

    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: selectedRoomId,
        startTime,
        endTime,
        subject,
        projectManager,
        tools,
        otherDetails,
        tel,
      }),
    });

    const data = await res.json();
    setSubmitting(false);
    setConfirmBookingOpen(false);

    if (!res.ok) {
      toast.error(data.error || 'ไม่สามารถจองห้องประชุมได้');
      return;
    }

    // ข้อ 8: แสดงเวลาที่บันทึกคำขอจองจริง
    const bookedClock = format(new Date(data.createdAt || new Date()), 'HH:mm');
    toast.success(`ส่งคำขอจองสำเร็จ (บันทึกเวลาจอง ${bookedClock} น.) สถานะ: รอดำเนินการ`);

    setSubject('');
    setProjectManager('');
    setTools('');
    setOtherDetails('');
    setAckDamaged(false);
    loadBookings();
  };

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

  // ข้อ 4: แถบสีส้มสำหรับสถานะรอดำเนินการ (PENDING)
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

  return (
    <div className="min-h-screen pb-12">
      <main className="max-w-7xl mx-auto px-4 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* คอลัมน์ซ้าย: ตารางปฏิทิน */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-2xl border border-[#F3EAE0] shadow-xs">
            <div className="space-y-1">
              <span className="text-sm font-bold text-[#4A403A]">
                ตารางการใช้ห้องประชุม (09.00 – 16.00 น.)
              </span>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#8C7A6E]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#84B59F] inline-block" /> อนุมัติแล้ว
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] inline-block" /> รอดำเนินการอนุมัติ
                </span>
              </div>
            </div>

            <Select
              value={filterRoomId}
              onValueChange={(val) => {
                if (val) setFilterRoomId(val);
              }}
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

          <div className="h-[680px]">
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
                onSelectSlot={handleSelectSlot}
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

        {/* คอลัมน์ขวา: แบบฟอร์มจองห้องประชุม */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-5">
          <Card className="rounded-3xl border-[#F0E2D3] bg-white shadow-sm">
            <CardHeader className="pb-3 border-b border-[#F8F0E7]">
              <CardTitle className="text-base font-bold text-[#4A403A] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F08A5D]" /> จองห้องประชุมใหม่ (New Booking)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleBookingSubmit} className="space-y-3.5">
                <div>
                  <Label className="text-xs text-[#6D5D53]">เลือกห้องประชุม *</Label>
                  <Select value={selectedRoomId} onValueChange={handleRoomSelectForBooking}>
                    <SelectTrigger className="rounded-xl mt-1 bg-[#FFFDF9]">
                      <SelectValue placeholder="เลือกห้องประชุม" />
                    </SelectTrigger>
                    <SelectContent>
                      {rooms.map((room) => (
                        <SelectItem key={room.id} value={room.id}>
                          {room.roomName} {!room.isAvailable ? '(ปิดปรับปรุง)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* การ์ดสรุปสถานะห้องและอุปกรณ์ชำรุด */}
                {currentRoom && (
                  <div className="space-y-2">
                    {!currentRoom.isAvailable ? (
                      <div className="p-3 rounded-2xl bg-[#FFF0EC] border border-[#F8C8BC] text-xs text-[#B84327] flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">ห้องประชุมนี้ปิดให้บริการชั่วคราว</p>
                          <p>{currentRoom.unavailableMsg || 'กรุณาเลือกจองห้องประชุมอื่น'}</p>
                        </div>
                      </div>
                    ) : hasDamagedItems ? (
                      <div className="p-3 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] space-y-2">
                        <p className="font-bold flex items-center gap-1.5 text-[#B45309]">
                          <Wrench className="w-3.5 h-3.5" /> แจ้งเตือนอุปกรณ์ชำรุดภายในห้อง:
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {damagedList.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                        <label className="flex items-center gap-2 pt-1 cursor-pointer font-medium text-[#78350F]">
                          <input
                            type="checkbox"
                            checked={ackDamaged}
                            onChange={(e) => setAckDamaged(e.target.checked)}
                            className="rounded border-amber-400 text-[#F08A5D]"
                          />
                          <span>รับทราบสภาพอุปกรณ์ชำรุดและยืนยันต้องการจองห้องนี้</span>
                        </label>
                      </div>
                    ) : (
                      <div className="px-3 py-2 rounded-xl bg-[#F3F9F6] border border-[#D4E8DF] text-xs text-[#3B6E57] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>ห้องประชุมและอุปกรณ์ทั้งหมดพร้อมใช้งาน</span>
                      </div>
                    )}
                  </div>
                )}

                {/* เลือกวันที่และช่วงเวลา */}
                <BookingDateTimePicker
                  bookingDate={bookingDate}
                  onChangeDate={setBookingDate}
                  startHour={startHour}
                  onChangeStartHour={setStartHour}
                  endHour={endHour}
                  onChangeEndHour={setEndHour}
                  holidays={holidays}
                  bookedSlots={roomBookedSlots}
                />

                {nonWorkingStatus.isBlocked && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#F8C8BC] bg-[#FFF0EC] px-3 py-2 text-xs text-[#B84327]">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{nonWorkingStatus.reason}</span>
                  </div>
                )}

                <div>
                  <Label className="text-xs text-[#6D5D53]">หัวข้อการประชุม / การเรียนการสอน *</Label>
                  <Input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="ระบุหัวข้อการประชุม..."
                    className="rounded-xl mt-1"
                  />
                </div>

                <div>
                  <Label className="text-xs text-[#6D5D53]">ผู้รับผิดชอบโครงการ (Project Manager) *</Label>
                  <Input
                    required
                    value={projectManager}
                    onChange={(e) => setProjectManager(e.target.value)}
                    placeholder="ชื่ออาจารย์ / หัวหน้าโครงการ"
                    className="rounded-xl mt-1"
                  />
                </div>

                <div>
                  <Label className="text-xs text-[#6D5D53]">อุปกรณ์ที่ขอใช้เพิ่มเติม (Tools)</Label>
                  <Input
                    value={tools}
                    onChange={(e) => setTools(e.target.value)}
                    placeholder="เช่น ไมค์ลอย, ระบบ Zoom (ถ้ามี)"
                    className="rounded-xl mt-1"
                  />
                </div>

                <div>
                  <Label className="text-xs text-[#6D5D53]">รายละเอียดอื่นๆ (Other Details)</Label>
                  <Textarea
                    rows={2}
                    value={otherDetails}
                    onChange={(e) => setOtherDetails(e.target.value)}
                    className="rounded-xl mt-1"
                  />
                </div>

                <div className="p-2.5 rounded-xl bg-[#FDF8F3] text-xs text-[#7A6A5E]">
                  ผู้จอง: <strong>{profile?.fullName || 'กำลังโหลด...'}</strong> ({profile?.department})
                </div>

                <div>
                  <Label className="text-xs text-[#6D5D53]">เบอร์โทรศัพท์ติดต่อ *</Label>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={tel}
                    onChange={(e) => {
                      const onlyDigits = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setTel(onlyDigits);
                    }}
                    placeholder="เช่น 0812345678"
                    className={`rounded-xl mt-1 bg-white ${
                      tel.length > 0 && tel.length !== 10
                        ? 'border-red-400 focus-visible:ring-red-400'
                        : ''
                    }`}
                  />
                  {tel.length > 0 && tel.length !== 10 && (
                    <p className="text-[11px] text-red-500 mt-1">
                      กรุณากรอกเบอร์โทรศัพท์ให้ครบ 10 หลัก (กรอกแล้ว {tel.length}/10 หลัก)
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={
                    submitting ||
                    !currentRoom?.isAvailable ||
                    (hasDamagedItems && !ackDamaged) ||
                    nonWorkingStatus.isBlocked
                  }
                  className="w-full rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white h-10 font-medium shadow-sm"
                >
                  {submitting ? 'กำลังส่งคำขอจอง...' : 'ส่งคำขอจองห้องประชุม'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* กล่องหมายเหตุและกฎระเบียบการใช้ห้องประชุม */}
      <section className="max-w-7xl mx-auto px-4 pb-10 mt-6">
        <div className="rounded-3xl bg-[#FFF6EE] border border-[#F5DFC9] p-5 sm:p-6 text-xs text-[#7A5036] space-y-2.5 leading-relaxed">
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
        </div>
      </section>

      {/* Pop-up แจ้งสถานะห้องและรูปภาพก่อนจอง */}
      <RoomStatusPopup room={popupRoom} open={popupOpen} onClose={() => setPopupOpen(false)} />

      {/* Pop-up แสดงรายละเอียดการจองเมื่อคลิกบนปฏิทิน (ข้อ 8: แสดงเวลาที่ทำรายการจอง) */}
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
              {selectedEvent.user && (
                <p>
                  <strong>ผู้จอง:</strong> {selectedEvent.user.fullName} ({selectedEvent.user.department})
                </p>
              )}
              <p>
                <strong>เบอร์โทรติดต่อ:</strong> {selectedEvent.tel}
              </p>
              {selectedEvent.tools && (
                <p>
                  <strong>อุปกรณ์เพิ่มเติม:</strong> {selectedEvent.tools}
                </p>
              )}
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

      {/* Pop-up ยืนยันก่อนส่งคำขอจอง */}
      <ConfirmDialog
        open={confirmBookingOpen}
        onOpenChange={setConfirmBookingOpen}
        title="ยืนยันการส่งคำขอจองห้องประชุม"
        description={`ต้องการส่งคำขอจอง "${currentRoom?.roomName}" วันที่ ${bookingDate} เวลา ${startHour} - ${endHour} น. หัวข้อ "${subject}" ใช่หรือไม่?`}
        confirmLabel="ยืนยันส่งคำขอจอง"
        loading={submitting}
        onConfirm={executeCreateBooking}
      />
    </div>
  );
}