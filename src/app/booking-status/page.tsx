'use client';

import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { th } from 'date-fns/locale';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { BookingDateTimePicker } from '@/components/BookingDateTimePicker';
import { checkNonWorkingDay, HolidayItem } from '@/lib/holidays';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  MapPin,
  Trash2,
  CalendarClock,
  RefreshCw,
  Pencil,
  ShieldAlert,
} from 'lucide-react';
import Link from 'next/link';

interface RoomOption {
  id: string;
  roomNumber: string;
  roomName: string;
  buildingName: string;
  floor: string;
  isAvailable: boolean;
}

interface BookingStatusItem {
  id: string;
  roomId: string;
  subject: string;
  projectManager: string;
  tools?: string | null;
  otherDetails?: string | null;
  tel: string;
  startTime: string;
  endTime: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectReason?: string | null;
  createdAt: string;
  room: {
    id?: string;
    roomNumber: string;
    roomName: string;
    buildingName: string;
    floor: string;
  };
}

interface AllBookingSlot {
  id: string;
  roomId: string;
  startTime: string;
  endTime: string;
  subject: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export default function BookingStatusPage() {
  const [bookings, setBookings] = useState<BookingStatusItem[]>([]);
  const [allBookings, setAllBookings] = useState<AllBookingSlot[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [refreshKey, setRefreshKey] = useState(0);

  // ยืนยันยกเลิกคำขอจอง
  const [cancelTarget, setCancelTarget] = useState<BookingStatusItem | null>(null);
  const [canceling, setCanceling] = useState(false);

  // แก้ไขคำขอจอง (เฉพาะรายการสถานะ PENDING)
  const [editTarget, setEditTarget] = useState<BookingStatusItem | null>(null);
  const [editRoomId, setEditRoomId] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editStartHour, setEditStartHour] = useState('09:00');
  const [editEndHour, setEditEndHour] = useState('12:00');
  const [editSubject, setEditSubject] = useState('');
  const [editProjectManager, setEditProjectManager] = useState('');
  const [editTel, setEditTel] = useState('');
  const [editTools, setEditTools] = useState('');
  const [editOtherDetails, setEditOtherDetails] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      const [mineRes, allRes, roomsRes, holidaysRes] = await Promise.all([
        fetch('/api/bookings?mine=true'),
        fetch('/api/bookings'),
        fetch('/api/rooms'),
        fetch('/api/holidays'),
      ]);

      if (!active) return;

      if (mineRes.ok) {
        const data: BookingStatusItem[] = await mineRes.json();
        const sorted = [...data].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setBookings(sorted);
      }

      if (allRes.ok) {
        setAllBookings(await allRes.json());
      }

      if (roomsRes.ok) {
        setRooms(await roomsRes.json());
      }

      if (holidaysRes.ok) {
        setHolidays(await holidaysRes.json());
      }

      setLoading(false);
    };

    loadData();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const openEditModal = (item: BookingStatusItem) => {
    if (item.status !== 'PENDING') {
      toast.error('ไม่สามารถแก้ไขรายการที่ได้รับการอนุมัติหรือพิจารณาแล้ว');
      return;
    }

    const startObj = new Date(item.startTime);
    const endObj = new Date(item.endTime);

    setEditTarget(item);
    setEditRoomId(item.roomId || item.room?.id || '');
    setEditDate(format(startObj, 'yyyy-MM-dd'));
    setEditStartHour(format(startObj, 'HH:mm'));
    setEditEndHour(format(endObj, 'HH:mm'));
    setEditSubject(item.subject);
    setEditProjectManager(item.projectManager);
    setEditTel(item.tel);
    setEditTools(item.tools || '');
    setEditOtherDetails(item.otherDetails || '');
  };

  const editNonWorkingStatus = editDate
    ? checkNonWorkingDay(editDate, holidays)
    : { isBlocked: false, reason: '' };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    if (editNonWorkingStatus.isBlocked) {
      toast.error(editNonWorkingStatus.reason);
      return;
    }

    const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;
    const formattedStart =
      editStartHour.includes(':') && editStartHour.split(':')[0].length === 1
        ? `0${editStartHour}`
        : editStartHour;
    const formattedEnd =
      editEndHour.includes(':') && editEndHour.split(':')[0].length === 1
        ? `0${editEndHour}`
        : editEndHour;

    if (!timePattern.test(formattedStart) || !timePattern.test(formattedEnd)) {
      toast.error('กรุณากรอกเวลาเริ่มต้นและเวลาสิ้นสุดให้ถูกต้อง (เช่น 09:30)');
      return;
    }

    const startTime = new Date(`${editDate}T${formattedStart}:00`);
    const endTime = new Date(`${editDate}T${formattedEnd}:00`);

    if (endTime <= startTime) {
      toast.error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
      return;
    }

    setSavingEdit(true);
    const res = await fetch(`/api/bookings/${editTarget.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: editRoomId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        subject: editSubject.trim(),
        projectManager: editProjectManager.trim(),
        tel: editTel.trim(),
        tools: editTools.trim(),
        otherDetails: editOtherDetails.trim(),
      }),
    });

    const data = await res.json();
    setSavingEdit(false);

    if (!res.ok) {
      toast.error(data.error || 'บันทึกการแก้ไขไม่สำเร็จ');
      if (res.status === 403) {
        setEditTarget(null);
        setRefreshKey((k) => k + 1);
      }
      return;
    }

    toast.success('แก้ไขคำขอจองห้องประชุมเรียบร้อยแล้ว');
    setEditTarget(null);
    setRefreshKey((k) => k + 1);
  };

  const executeCancelBooking = async () => {
    if (!cancelTarget) return;
    setCanceling(true);

    const res = await fetch(`/api/bookings/${cancelTarget.id}`, {
      method: 'DELETE',
    });

    setCanceling(false);
    if (!res.ok) {
      toast.error('ไม่สามารถยกเลิกคำขอจองได้');
      setCancelTarget(null);
      return;
    }

    toast.success('ยกเลิกคำขอจองเรียบร้อยแล้ว');
    setBookings((prev) => prev.filter((item) => item.id !== cancelTarget.id));
    setAllBookings((prev) => prev.filter((item) => item.id !== cancelTarget.id));
    setCancelTarget(null);
  };

  const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;
  const approvedCount = bookings.filter((b) => b.status === 'APPROVED').length;
  const rejectedCount = bookings.filter((b) => b.status === 'REJECTED').length;

  const filteredList =
    filterTab === 'ALL' ? bookings : bookings.filter((b) => b.status === filterTab);

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* แถบด้านบน */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/">
          <Button variant="ghost" className="rounded-full text-[#5C4E45] hover:bg-[#FDF3E7]">
            <ArrowLeft className="w-4 h-4 mr-2" /> กลับหน้าปฏิทินจองห้อง
          </Button>
        </Link>
        <h1 className="text-xl font-bold text-[#4A403A] flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-[#F08A5D]" />
          รายการจองของฉัน และสถานะการอนุมัติ
        </h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setRefreshKey((k) => k + 1)}
          className="rounded-full border-[#EBDCCB] text-[#5C4E45] bg-white"
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1.5 text-[#F08A5D]" /> อัปเดตสถานะล่าสุด
        </Button>
      </div>

      {/* การ์ดสรุปจำนวนตามสถานะ */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card
          onClick={() => setFilterTab('PENDING')}
          className={`rounded-3xl border cursor-pointer transition-all ${
            filterTab === 'PENDING'
              ? 'border-[#F4A261] bg-[#FFFBEB] shadow-sm'
              : 'border-[#F0E2D3] bg-white hover:bg-[#FFFDF9]'
          }`}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#92400E]">รอดำเนินการ (รอ Admin อนุมัติ)</p>
              <p className="text-3xl font-bold text-[#D97706] mt-1">{pendingCount}</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => setFilterTab('APPROVED')}
          className={`rounded-3xl border cursor-pointer transition-all ${
            filterTab === 'APPROVED'
              ? 'border-[#84B59F] bg-[#F3F9F6] shadow-sm'
              : 'border-[#F0E2D3] bg-white hover:bg-[#FFFDF9]'
          }`}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#3B6E57]">อนุมัติแล้ว (จองสำเร็จ)</p>
              <p className="text-3xl font-bold text-[#4D8B70] mt-1">{approvedCount}</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#84B59F]/20 text-[#4D8B70] flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => setFilterTab('REJECTED')}
          className={`rounded-3xl border cursor-pointer transition-all ${
            filterTab === 'REJECTED'
              ? 'border-[#E76F51] bg-[#FFF0EC] shadow-sm'
              : 'border-[#F0E2D3] bg-white hover:bg-[#FFFDF9]'
          }`}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#B84327]">ไม่อนุมัติ / ยกเลิกคำขอ</p>
              <p className="text-3xl font-bold text-[#E76F51] mt-1">{rejectedCount}</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#E76F51]/15 text-[#E76F51] flex items-center justify-center">
              <XCircle className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* แถบตัวกรองสถานะ */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'ALL', label: `ทั้งหมด (${bookings.length})` },
          { key: 'PENDING', label: `รอดำเนินการ (${pendingCount})` },
          { key: 'APPROVED', label: `จองสำเร็จ / อนุมัติแล้ว (${approvedCount})` },
          { key: 'REJECTED', label: `ไม่อนุมัติ (${rejectedCount})` },
        ].map((tab) => (
          <Button
            key={tab.key}
            type="button"
            size="sm"
            onClick={() => setFilterTab(tab.key as typeof filterTab)}
            className={`rounded-full ${
              filterTab === tab.key
                ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
                : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
            }`}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* รายการคำขอจองห้องประชุม */}
      <Card className="rounded-3xl border-[#F0E2D3] bg-white shadow-sm">
        <CardHeader className="pb-3 border-b border-[#F8F0E7]">
          <CardTitle className="text-base font-bold text-[#4A403A]">
            รายการคำขอจองห้องประชุมของคุณ ({filteredList.length} รายการ)
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {loading ? (
            <p className="text-center py-10 text-sm text-[#8C7A6E]">กำลังโหลดสถานะการจอง...</p>
          ) : filteredList.length === 0 ? (
            <div className="text-center py-12 space-y-2 text-[#8C7A6E]">
              <p className="text-sm">ไม่พบรายการจองในหมวดหมู่นี้</p>
              <Link href="/">
                <Button variant="outline" size="sm" className="rounded-full mt-2">
                  ไปหน้าปฏิทินเพื่อจองห้องประชุม
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredList.map((item) => (
                <div
                  key={item.id}
                  className={`p-5 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    item.status === 'PENDING'
                      ? 'bg-[#FFFDF5] border-[#FDE68A]'
                      : item.status === 'APPROVED'
                      ? 'bg-[#F9FCFA] border-[#D4E8DF]'
                      : 'bg-[#FFF8F6] border-[#F8C8BC]'
                  }`}
                >
                  <div className="space-y-2">
                    {/* แถบแสดงป้ายสถานะชัดเจน */}
                    <div className="flex flex-wrap items-center gap-2">
                      {item.status === 'PENDING' && (
                        <Badge className="rounded-full bg-[#F4A261] text-white px-3 py-0.5 font-medium flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> รอดำเนินการ (รอ Admin ยืนยัน)
                        </Badge>
                      )}
                      {item.status === 'APPROVED' && (
                        <Badge className="rounded-full bg-[#84B59F] text-white px-3 py-0.5 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> จองสำเร็จ (Admin อนุมัติแล้ว)
                        </Badge>
                      )}
                      {item.status === 'REJECTED' && (
                        <Badge className="rounded-full bg-[#E76F51] text-white px-3 py-0.5 font-medium flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5" /> ไม่อนุมัติการจอง
                        </Badge>
                      )}

                      <span className="text-xs font-semibold text-[#5C4E45] bg-white px-2.5 py-0.5 rounded-full border border-[#EBDCCB]">
                        {item.room.roomName}
                      </span>
                      <span className="text-xs text-[#8C7A6E] flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {item.room.buildingName} ชั้น {item.room.floor}
                      </span>
                    </div>

                    <h3 className="font-bold text-[#4A403A] text-base">{item.subject}</h3>

                    <div className="text-xs text-[#5C4E45] space-y-1">
                      <p>
                        📅 วันที่ใช้ห้อง:{' '}
                        <strong>
                          {format(new Date(item.startTime), 'd MMMM yyyy', { locale: th })}
                        </strong>{' '}
                        เวลา{' '}
                        <strong className="text-[#D96B3E]">
                          {format(new Date(item.startTime), 'HH:mm')} -{' '}
                          {format(new Date(item.endTime), 'HH:mm')} น.
                        </strong>
                      </p>
                      <p>
                        👤 ผู้รับผิดชอบโครงการ: {item.projectManager} | โทร. {item.tel}
                      </p>
                      {item.tools && <p>🛠️ อุปกรณ์เพิ่มเติม: {item.tools}</p>}
                      {item.otherDetails && <p>📝 รายละเอียดเพิ่มเติม: {item.otherDetails}</p>}
                    </div>

                    {/* กล่องข้อความแจ้งเตือนตามสถานะ */}
                    {item.status === 'PENDING' && (
                      <p className="text-xs text-[#92400E] bg-[#FEF3C7]/70 px-3 py-1.5 rounded-xl inline-block">
                        ⏳ คำขอของคุณอยู่ระหว่างรอเจ้าหน้าที่ตรวจสอบและอนุมัติ (สามารถกดแก้ไขข้อมูลได้จนกว่าจะได้รับการอนุมัติ)
                      </p>
                    )}
                    {item.status === 'REJECTED' && (
                      <p className="text-xs text-[#B84327] bg-[#FFF0EC] border border-[#F8C8BC] px-3 py-1.5 rounded-xl">
                        <strong>เหตุผลที่ไม่อนุมัติ:</strong>{' '}
                        {item.rejectReason || 'ไม่ผ่านเงื่อนไขการใช้ห้องประชุม'}
                      </p>
                    )}
                  </div>

                  {/* ปุ่มจัดการรายการ: แสดงปุ่มแก้ไขเฉพาะเมื่อ status === 'PENDING' เท่านั้น */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.status === 'PENDING' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(item)}
                        className="rounded-full border-[#F08A5D]/60 text-[#D96B3E] hover:bg-[#FDF3E7] hover:text-[#C55A2D]"
                      >
                        <Pencil className="w-4 h-4 mr-1.5" />
                        แก้ไขคำขอจอง
                      </Button>
                    )}

                    {item.status !== 'REJECTED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCancelTarget(item)}
                        className="rounded-full border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4 mr-1.5" />
                        {item.status === 'PENDING' ? 'ยกเลิกคำขอจอง' : 'ยกเลิกการจอง'}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog แก้ไขคำขอจองห้องประชุม (สำหรับรายการที่ยังรอดำเนินการ) */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#4A403A] flex items-center gap-2">
              <Pencil className="w-4 h-4 text-[#F08A5D]" />
              แก้ไขคำขอจองห้องประชุม
            </DialogTitle>
            <DialogDescription className="text-xs text-[#8C7A6E]">
              ปรับปรุงรายละเอียดคำขอจองที่ยังรอดำเนินการ ก่อนที่ผู้ดูแลระบบจะทำการอนุมัติ
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="space-y-4 py-1">
            <div>
              <Label className="text-xs font-semibold text-[#4A403A]">ห้องประชุม *</Label>
              <Select value={editRoomId} onValueChange={setEditRoomId}>
                <SelectTrigger className="rounded-xl mt-1 bg-white border-[#EBDCCB]">
                  <SelectValue placeholder="เลือกห้องประชุม" />
                </SelectTrigger>
                <SelectContent>
                  {rooms.map((room) => (
                    <SelectItem key={room.id} value={room.id} disabled={!room.isAvailable}>
                      {room.roomName} ({room.buildingName} ชั้น {room.floor})
                      {!room.isAvailable ? ' — ปิดให้บริการ' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <BookingDateTimePicker
              bookingDate={editDate}
              onChangeDate={setEditDate}
              startHour={editStartHour}
              onChangeStartHour={setEditStartHour}
              endHour={editEndHour}
              onChangeEndHour={setEditEndHour}
              holidays={holidays}
              bookedSlots={allBookings.filter(
                (b) =>
                  b.id !== editTarget?.id &&
                  b.roomId === editRoomId &&
                  b.status !== 'REJECTED'
              )}
            />

            {editNonWorkingStatus.isBlocked && (
              <div className="flex items-start gap-2 rounded-xl border border-[#F8C8BC] bg-[#FFF0EC] px-3 py-2 text-xs text-[#B84327]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{editNonWorkingStatus.reason}</span>
              </div>
            )}

            <div>
              <Label className="text-xs font-semibold text-[#4A403A]">
                ชื่อรายการจอง / หัวข้อการประชุม *
              </Label>
              <Input
                required
                value={editSubject}
                onChange={(e) => setEditSubject(e.target.value)}
                className="rounded-xl mt-1 bg-white border-[#EBDCCB]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-[#4A403A]">
                  ผู้รับผิดชอบโครงการ *
                </Label>
                <Input
                  required
                  value={editProjectManager}
                  onChange={(e) => setEditProjectManager(e.target.value)}
                  className="rounded-xl mt-1 bg-white border-[#EBDCCB]"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold text-[#4A403A]">
                  เบอร์โทรศัพท์ติดต่อ *
                </Label>
                <Input
                  required
                  value={editTel}
                  onChange={(e) => setEditTel(e.target.value)}
                  className="rounded-xl mt-1 bg-white border-[#EBDCCB]"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#4A403A]">อุปกรณ์เพิ่มเติม</Label>
              <Input
                value={editTools}
                onChange={(e) => setEditTools(e.target.value)}
                placeholder="เช่น โปรเจคเตอร์, ไมโครโฟนประชุม (ถ้ามี)"
                className="rounded-xl mt-1 bg-white border-[#EBDCCB]"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#4A403A]">รายละเอียดเพิ่มเติม</Label>
              <Input
                value={editOtherDetails}
                onChange={(e) => setEditOtherDetails(e.target.value)}
                placeholder="หมายเหตุหรือรายละเอียดเพิ่มเติม (ถ้ามี)"
                className="rounded-xl mt-1 bg-white border-[#EBDCCB]"
              />
            </div>

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditTarget(null)}
                className="rounded-full text-[#6D5D53]"
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={savingEdit || editNonWorkingStatus.isBlocked}
                className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white px-6"
              >
                {savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Pop-up ยืนยันอีกรอบก่อนยกเลิก */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="ยืนยันการยกเลิกคำขอจอง"
        description={`คุณต้องการยกเลิกการจองห้อง "${cancelTarget?.room.roomName}" หัวข้อ "${cancelTarget?.subject}" ใช่หรือไม่?`}
        confirmLabel="ยืนยันการยกเลิก"
        variant="danger"
        loading={canceling}
        onConfirm={executeCancelBooking}
      />
    </div>
  );
}