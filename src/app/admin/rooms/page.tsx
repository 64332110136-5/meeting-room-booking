'use client';

import { useState, useEffect, type FormEvent } from 'react';
import { format } from 'date-fns';
import { th } from 'date-fns/locale';
import { RoomType } from '@/components/RoomStatusPopup';
import { RoomEquipmentsDialog } from '@/components/RoomEquipmentsDialog';
import { AddEquipmentDialog } from '@/components/AddEquipmentDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ThaiDatePicker } from '@/components/ThaiDatePicker';
import { HolidayItem } from '@/lib/holidays';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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
  Plus,
  Trash2,
  Pencil,
  Users,
  DoorOpen,
  Wrench,
  Save,
  CalendarCheck2,
  CalendarOff,
  ImagePlus,
  Search,
  RotateCcw,
  Clock,
  Package,
  PackagePlus,
  Check,
} from 'lucide-react';
import Link from 'next/link';

interface MemberItem {
  id: string;
  email: string;
  fullName: string;
  department: string;
  faculty: string;
  tel: string;
  role: 'USER' | 'ADMIN';
  lastActiveAt?: string | null;
  deletedAt?: string | null;
}

interface BookingApprovalItem {
  id: string;
  roomId: string;
  subject: string;
  projectManager: string;
  tools?: string | null;
  otherDetails?: string | null;
  tel: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectReason?: string | null;
  room: { roomNumber: string; roomName: string };
  user: { fullName: string; department: string; email: string };
}

interface ConfirmState {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'default' | 'danger';
  onConfirm: () => Promise<void> | void;
}

export default function AdminManagePage() {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'APPROVALS' | 'ROOMS' | 'MEMBERS' | 'HOLIDAYS'
  >('ROOMS');
  const [eqDialogRoom, setEqDialogRoom] = useState<RoomType | null>(null);
  const [addEqOpen, setAddEqOpen] = useState(false);
  const [rooms, setRooms] = useState<RoomType[]>([]);
  const [editRoomDetail, setEditRoomDetail] = useState<RoomType | null>(null);
  const [editRoomForm, setEditRoomForm] = useState({
    roomNumber: '',
    roomName: '',
    buildingName: '',
    floor: '',
    capacity: 10,
  });
  const [savingRoomDetail, setSavingRoomDetail] = useState(false);
  const [roomSearchQuery, setRoomSearchQuery] = useState('');
  const [selectedFloorFilter, setSelectedFloorFilter] = useState<string>('ALL');

  const availableFloors = Array.from(
    new Set(rooms.map((r) => String(r.floor).trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));

  const filteredRooms = rooms.filter((room) => {
    if (selectedFloorFilter !== 'ALL' && String(room.floor).trim() !== selectedFloorFilter) {
      return false;
    }
    const keyword = roomSearchQuery.trim().toLowerCase();
    if (!keyword) return true;
    return (
      room.roomNumber.toLowerCase().includes(keyword) ||
      room.roomName.toLowerCase().includes(keyword) ||
      room.buildingName.toLowerCase().includes(keyword)
    );
  });
  const [deletedRooms, setDeletedRooms] = useState<(RoomType & { deletedAt?: string | null })[]>([]);
  const [deletedRoomSearch, setDeletedRoomSearch] = useState('');
  const [deletedRoomSort, setDeletedRoomSort] = useState<'NEWEST' | 'OLDEST' | 'ROOM_NUMBER'>(
    'NEWEST'
  );
  const filteredDeletedRooms = [...deletedRooms]
    .filter((room) => {
      const keyword = deletedRoomSearch.trim().toLowerCase();
      if (!keyword) return true;
      return (
        room.roomNumber.toLowerCase().includes(keyword) ||
        room.roomName.toLowerCase().includes(keyword)
      );
    })
    .sort((a, b) => {
      if (deletedRoomSort === 'ROOM_NUMBER') {
        return a.roomNumber.localeCompare(b.roomNumber, 'th', { numeric: true });
      }
      const timeA = a.deletedAt ? new Date(a.deletedAt).getTime() : 0;
      const timeB = b.deletedAt ? new Date(b.deletedAt).getTime() : 0;
      return deletedRoomSort === 'NEWEST' ? timeB - timeA : timeA - timeB;
    });
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [deletedMembers, setDeletedMembers] = useState<MemberItem[]>([]);
  const [currentAdminId, setCurrentAdminId] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberStatusFilter, setMemberStatusFilter] = useState<'ALL' | 'ONLINE' | 'OFFLINE'>('ALL');
  const [deletedMemberSearch, setDeletedMemberSearch] = useState('');
  const [deletedMemberSort, setDeletedMemberSort] = useState<'NEWEST' | 'OLDEST'>('NEWEST');
  const [editMemberTarget, setEditMemberTarget] = useState<MemberItem | null>(null);
  const [editMemberForm, setEditMemberForm] = useState({
    fullName: '',
    department: '',
    faculty: '',
    tel: '',
    role: 'USER' as 'USER' | 'ADMIN',
  });
  const [bookingRequests, setBookingRequests] = useState<BookingApprovalItem[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [actionLoading, setActionLoading] = useState(false);

  // State สำหรับค้นหาและเรียงลำดับในแท็บ "คำขออนุมัติการจอง" (ข้อ 6 & 7)
  const [searchRoomId, setSearchRoomId] = useState('ALL');
  const [searchDate, setSearchDate] = useState('');
  const [searchTimeSlot, setSearchTimeSlot] = useState('ALL');
  const [appliedFilter, setAppliedFilter] = useState({
    roomId: 'ALL',
    date: '',
    timeSlot: 'ALL',
  });
  const [sortOrder, setSortOrder] = useState<'UPCOMING' | 'NEWEST' | 'OLDEST'>('UPCOMING');
  const [now, setNow] = useState<number>(0);

  const getRoomRestoreCountdown = (deletedAt?: string | null) => {
    if (!deletedAt) return null;
    const expireDate = new Date(deletedAt);
    expireDate.setMonth(expireDate.getMonth() + 3);

    const diffMs = expireDate.getTime() - now;
    if (diffMs <= 0) return null;
    const totalDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));
    const hours = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    let label = '';
    if (totalDays >= 30) {
      const months = Math.floor(totalDays / 30);
      const remainDays = totalDays % 30;
      label =
        remainDays > 0
          ? `เหลืออีก ${months} เดือน ${remainDays} วัน`
          : `เหลืออีก ${months} เดือน`;
    } else if (totalDays > 0) {
      label = `เหลืออีก ${totalDays} วัน ${hours} ชม.`;
    } else {
      label = `เหลืออีก ${hours} ชม.`;
    }

    return {
      expireDate,
      label,
      isUrgent: totalDays < 7,
    };
  };

  const getUserOnlineStatus = (lastActiveAt?: string | null) => {
    if (!lastActiveAt) {
      return {
        isOnline: false,
        badgeText: 'ยังไม่เคยเข้าใช้งาน',
        subText: null,
        badgeClass: 'bg-gray-100 text-gray-500 border border-gray-200',
      };
    }

    const lastTime = new Date(lastActiveAt).getTime();
    const diffMs = now - lastTime;
    const fiveMins = 5 * 60 * 1000;

    if (diffMs <= fiveMins) {
      return {
        isOnline: true,
        badgeText: 'กำลังออนไลน์',
        subText: 'ใช้งานอยู่ขณะนี้',
        badgeClass: 'bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]',
      };
    }

    const diffMins = Math.floor(diffMs / (60 * 1000));
    const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
    const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

    let badgeText = '';
    if (diffDays >= 1) {
      badgeText = `ออฟไลน์ไปแล้ว ${diffDays} วัน`;
    } else if (diffHours >= 1) {
      badgeText = `ออฟไลน์ ${diffHours} ชม. ที่แล้ว`;
    } else {
      badgeText = `ออฟไลน์ ${diffMins} นาทีที่แล้ว`;
    }

    return {
      isOnline: false,
      badgeText,
      subText: `ล่าสุด ${format(new Date(lastActiveAt), 'd MMM yy HH:mm', { locale: th })} น.`,
      badgeClass:
        diffDays >= 7
          ? 'bg-[#F3F4F6] text-[#6B7280] border border-gray-200'
          : 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]',
    };
  };

  const filteredMembers = members.filter((member) => {
    const statusInfo = getUserOnlineStatus(member.lastActiveAt);
    if (memberStatusFilter === 'ONLINE' && !statusInfo.isOnline) return false;
    if (memberStatusFilter === 'OFFLINE' && statusInfo.isOnline) return false;

    const keyword = memberSearch.trim().toLowerCase();
    if (!keyword) return true;
    const cleanPhoneKeyword = keyword.replace(/[-\s]/g, '');
    const cleanUserPhone = (member.tel || '').replace(/[-\s]/g, '').toLowerCase();

    return (
      (member.fullName || '').toLowerCase().includes(keyword) ||
      (member.email || '').toLowerCase().includes(keyword) ||
      (member.department || '').toLowerCase().includes(keyword) ||
      (member.faculty || '').toLowerCase().includes(keyword) ||
      (member.tel || '').toLowerCase().includes(keyword) ||
      (cleanPhoneKeyword !== '' && cleanUserPhone.includes(cleanPhoneKeyword))
    );
  });

  const filteredDeletedMembers = [...deletedMembers]
    .filter((member) => {
      const keyword = deletedMemberSearch.trim().toLowerCase();
      if (!keyword) return true;
      return (
        (member.fullName || '').toLowerCase().includes(keyword) ||
        (member.email || '').toLowerCase().includes(keyword) ||
        (member.department || '').toLowerCase().includes(keyword) ||
        (member.tel || '').toLowerCase().includes(keyword)
      );
    })
    .sort((a, b) => {
      const timeA = a.deletedAt ? new Date(a.deletedAt).getTime() : 0;
      const timeB = b.deletedAt ? new Date(b.deletedAt).getTime() : 0;
      return deletedMemberSort === 'NEWEST' ? timeB - timeA : timeA - timeB;
    });

  useEffect(() => {
    Promise.resolve().then(() => {
      setNow(Date.now());
    });
  }, []);

  // State สำหรับ Admin แก้ไขการจองของ User (ข้อ 10)
  const [editBooking, setEditBooking] = useState<BookingApprovalItem | null>(null);
  const [editForm, setEditForm] = useState({
    roomId: '',
    date: '',
    startHour: '09:00',
    endHour: '12:00',
    subject: '',
    projectManager: '',
    tools: '',
    otherDetails: '',
    tel: '',
    status: 'PENDING' as 'PENDING' | 'APPROVED' | 'REJECTED',
  });
  const [savingEditBooking, setSavingEditBooking] = useState(false);

  // State สำหรับไม่อนุมัติคำขอจอง
  const [rejectTarget, setRejectTarget] = useState<BookingApprovalItem | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');

  // State สำหรับเพิ่มห้องประชุมใหม่ + รูปภาพ (ข้อ 1)
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [newRoom, setNewRoom] = useState({
    roomNumber: '',
    roomName: '',
    imageUrl: '',
    buildingName: 'อาคารเวชวิชาคาร',
    floor: '1',
    capacity: 30,
  });

  // State สำหรับแก้ไขรูปภาพห้องประชุมที่มีอยู่
  const [editImageRoom, setEditImageRoom] = useState<RoomType | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');

  // State สำหรับจัดการรายการอุปกรณ์ภายในห้อง / อุปกรณ์ชำรุด
  const [equipModal, setEquipModal] = useState<{
    open: boolean;
    room: RoomType | null;
    type: 'equipments' | 'damagedList';
    items: string[];
  }>({
    open: false,
    room: null,
    type: 'equipments',
    items: [],
  });
  const [equipItemInput, setEquipItemInput] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');

  // State สำหรับจัดการวันหยุด
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayName, setNewHolidayName] = useState('');
  const [savingHoliday, setSavingHoliday] = useState(false);

  // Pop-up ยืนยันกลาง
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'ยืนยัน',
    variant: 'default',
    onConfirm: () => {},
  });

  const askConfirm = (cfg: Omit<ConfirmState, 'open'>) => {
    setConfirmState({ ...cfg, open: true });
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setMounted(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadAdminData = async () => {
      const [roomsRes, membersRes, bookingsRes, holidaysRes, meRes] = await Promise.all([
        fetch('/api/rooms?includeDeleted=true'),
        fetch('/api/profile?all=true'),
        fetch('/api/bookings'),
        fetch('/api/holidays'),
        fetch('/api/profile'),
      ]);

      if (!active) return;
      if (roomsRes.ok) {
        const allRoomsData: (RoomType & { deletedAt?: string | null })[] = await roomsRes.json();
        const cutoffDate = new Date();
        cutoffDate.setMonth(cutoffDate.getMonth() - 3);
        const cutoffTime = cutoffDate.getTime();
        setRooms(allRoomsData.filter((r) => !r.deletedAt));
        setDeletedRooms(
          allRoomsData.filter(
            (r) => Boolean(r.deletedAt) && new Date(r.deletedAt!).getTime() > cutoffTime
          )
        );
      }
      if (membersRes.ok) {
        const allMembers: MemberItem[] = await membersRes.json();
        setMembers(allMembers.filter((member) => !member.deletedAt));
        setDeletedMembers(allMembers.filter((member) => Boolean(member.deletedAt)));
      }
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData?.id) setCurrentAdminId(meData.id);
      }
      if (bookingsRes.ok) setBookingRequests(await bookingsRes.json());
      if (holidaysRes.ok) setHolidays(await holidaysRes.json());
    };

    loadAdminData();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  // --- ฟังก์ชันอัปโหลดรูปภาพห้องประชุมเป็น Base64 (ข้อ 1) ---
  const handleUploadRoomFile = async (file: File, onSuccessUrl: (url: string) => void) => {
    setUploadingImg(true);
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/rooms/upload', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    setUploadingImg(false);

    if (res.ok && data.imageUrl) {
      onSuccessUrl(data.imageUrl);
      toast.success('อัปโหลดรูปภาพสำเร็จ');
    } else {
      toast.error(data.error || 'อัปโหลดรูปภาพไม่สำเร็จ');
    }
  };

  const saveRoomImage = () => {
    if (!editImageRoom) return;
    askConfirm({
      title: 'ยืนยันการบันทึกรูปภาพห้องประชุม',
      description: `ต้องการอัปเดตรูปภาพของ "${editImageRoom.roomName}" ใช่หรือไม่?`,
      confirmLabel: 'ยืนยันบันทึก',
      variant: 'default',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch(`/api/rooms/${editImageRoom.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageUrl: imageUrlInput.trim() === '' ? null : imageUrlInput.trim(),
          }),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success('บันทึกรูปภาพห้องประชุมเรียบร้อยแล้ว');
          setEditImageRoom(null);
          setRefreshKey((k) => k + 1);
        }
      },
    });
  };

  // --- ฟังก์ชันอนุมัติ / ไม่อนุมัติคำขอจอง ---
  const handleApproveBooking = (item: BookingApprovalItem) => {
    askConfirm({
      title: 'ยืนยันการอนุมัติจองห้องประชุม',
      description: `ต้องการอนุมัติคำขอจองห้อง "${item.room.roomName}" หัวข้อ "${item.subject}" ของคุณ ${item.user.fullName} ใช่หรือไม่?`,
      confirmLabel: 'ยืนยันอนุมัติ',
      variant: 'default',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch(`/api/bookings/${item.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'APPROVED' }),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success('อนุมัติการจองเรียบร้อยแล้ว');
          setRefreshKey((k) => k + 1);
        }
      },
    });
  };

  const confirmRejectBooking = () => {
    if (!rejectTarget) return;
    askConfirm({
      title: 'ยืนยันการไม่อนุมัติคำขอจอง',
      description: `ต้องการปฏิเสธคำขอจอง "${rejectTarget.subject}" ด้วยเหตุผล "${
        rejectReasonInput || 'ไม่ผ่านการอนุมัติ'
      }" ใช่หรือไม่?`,
      confirmLabel: 'ยืนยันไม่อนุมัติ',
      variant: 'danger',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch(`/api/bookings/${rejectTarget.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'REJECTED',
            rejectReason: rejectReasonInput.trim() || 'ไม่ผ่านการอนุมัติ',
          }),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success('บันทึกสถานะไม่อนุมัติเรียบร้อยแล้ว');
          setRejectTarget(null);
          setRejectReasonInput('');
          setRefreshKey((k) => k + 1);
        }
      },
    });
  };

  // --- ฟังก์ชัน Admin แก้ไขการจองของ User (ข้อ 10) ---
  const openEditBookingModal = (item: BookingApprovalItem) => {
    const startObj = new Date(item.startTime);
    const endObj = new Date(item.endTime);
    setEditBooking(item);
    setEditForm({
      roomId: item.roomId,
      date: format(startObj, 'yyyy-MM-dd'),
      startHour: format(startObj, 'HH:mm'),
      endHour: format(endObj, 'HH:mm'),
      subject: item.subject,
      projectManager: item.projectManager,
      tools: item.tools || '',
      otherDetails: item.otherDetails || '',
      tel: item.tel,
      status: item.status,
    });
  };

  const handleSaveEditedBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editBooking) return;

    setSavingEditBooking(true);
    const startTime = new Date(`${editForm.date}T${editForm.startHour}:00`).toISOString();
    const endTime = new Date(`${editForm.date}T${editForm.endHour}:00`).toISOString();

    const res = await fetch(`/api/bookings/${editBooking.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isEdit: true,
        roomId: editForm.roomId,
        startTime,
        endTime,
        subject: editForm.subject,
        projectManager: editForm.projectManager,
        tools: editForm.tools,
        otherDetails: editForm.otherDetails,
        tel: editForm.tel,
        status: editForm.status,
      }),
    });
    const data = await res.json();
    setSavingEditBooking(false);

    if (!res.ok) {
      toast.error(data.error || 'บันทึกการแก้ไขไม่สำเร็จ');
      return;
    }

    toast.success('แก้ไขข้อมูลการจองเรียบร้อยแล้ว');
    setEditBooking(null);
    setRefreshKey((k) => k + 1);
  };

  // --- กรองและเรียงลำดับคำขออนุมัติการจอง (ข้อ 6 & ข้อ 7) ---
  const filteredAndSortedBookings = bookingRequests
    .filter((item) => {
      if (appliedFilter.roomId !== 'ALL' && item.roomId !== appliedFilter.roomId) {
        return false;
      }
      const startObj = new Date(item.startTime);
      if (appliedFilter.date && format(startObj, 'yyyy-MM-dd') !== appliedFilter.date) {
        return false;
      }
      if (appliedFilter.timeSlot === 'MORNING' && startObj.getHours() >= 12) {
        return false;
      }
      if (appliedFilter.timeSlot === 'AFTERNOON' && startObj.getHours() < 12) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      // แยกกลุ่ม "รอดำเนินการ" ไว้ด้านบนเสมอ
      const pA = a.status === 'PENDING' ? 0 : 1;
      const pB = b.status === 'PENDING' ? 0 : 1;
      if (pA !== pB) return pA - pB;

      // ข้อ 6: เลือกดูคำขอล่าสุดหรือคำขอเก่า
      if (sortOrder === 'NEWEST') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortOrder === 'OLDEST') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }

      // ข้อ 7 (ค่าเริ่มต้น): เรียงจากวันจองที่ใกล้จะมาถึงก่อน
      const startA = new Date(a.startTime).getTime();
      const startB = new Date(b.startTime).getTime();
      const upcomingA = startA >= now;
      const upcomingB = startB >= now;
      if (upcomingA !== upcomingB) return upcomingA ? -1 : 1;
      return upcomingA ? startA - startB : startB - startA;
    });

  // --- ฟังก์ชันจัดการห้องประชุม (เพิ่ม / เปิด-ปิด / Soft Delete / อุปกรณ์) ---
  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    askConfirm({
      title: 'ยืนยันการเพิ่มห้องประชุมใหม่',
      description: `ต้องการสร้าง "${newRoom.roomName}" (ห้อง ${newRoom.roomNumber}) เข้าสู่ระบบใช่หรือไม่?`,
      confirmLabel: 'ยืนยันสร้างห้อง',
      variant: 'default',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newRoom),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success('เพิ่มห้องประชุมใหม่เรียบร้อยแล้ว');
          setAddRoomOpen(false);
          setNewRoom({
            roomNumber: '',
            roomName: '',
            imageUrl: '',
            buildingName: 'อาคารเวชวิชาคาร',
            floor: '1',
            capacity: 30,
          });
          setRefreshKey((k) => k + 1);
        } else {
          toast.error('เพิ่มห้องประชุมไม่สำเร็จ');
        }
      },
    });
  };

  const openEditRoomDetail = (room: RoomType) => {
    setEditRoomDetail(room);
    setEditRoomForm({
      roomNumber: room.roomNumber,
      roomName: room.roomName,
      buildingName: room.buildingName,
      floor: room.floor,
      capacity: room.capacity,
    });
  };

  const handleSaveRoomDetail = async (e: FormEvent) => {
    e.preventDefault();
    if (!editRoomDetail) return;

    setSavingRoomDetail(true);
    const res = await fetch(`/api/rooms/${editRoomDetail.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomNumber: editRoomForm.roomNumber.trim(),
        roomName: editRoomForm.roomName.trim(),
        buildingName: editRoomForm.buildingName.trim(),
        floor: editRoomForm.floor.trim(),
        capacity: Number(editRoomForm.capacity),
      }),
    });
    setSavingRoomDetail(false);

    if (!res.ok) {
      const err = await res.json().catch(() => null);
      toast.error(err?.error || 'แก้ไขรายละเอียดห้องประชุมไม่สำเร็จ');
      return;
    }

    toast.success('บันทึกการแก้ไขรายละเอียดห้องประชุมเรียบร้อยแล้ว');
    setEditRoomDetail(null);
    setRefreshKey((k) => k + 1);
  };

  const handleToggleRoomAvailable = (room: RoomType) => {
    const nextStatus = !room.isAvailable;
    askConfirm({
      title: nextStatus ? 'ยืนยันเปิดให้บริการห้องประชุม' : 'ยืนยันปิดให้บริการห้องประชุม',
      description: nextStatus
        ? `ต้องการเปิดให้จอง "${room.roomName}" ตามปกติใช่หรือไม่?`
        : `ต้องการปิดให้บริการ "${room.roomName}" ชั่วคราวใช่หรือไม่?`,
      confirmLabel: nextStatus ? 'เปิดให้บริการ' : 'ปิดให้บริการ',
      variant: nextStatus ? 'default' : 'danger',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch(`/api/rooms/${room.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            isAvailable: nextStatus,
            unavailableMsg: nextStatus ? null : 'ปิดปรับปรุงชั่วคราว กรุณาเลือกจองห้องประชุมอื่น',
          }),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success(`อัปเดตสถานะ ${room.roomName} เรียบร้อยแล้ว`);
          setRefreshKey((k) => k + 1);
        }
      },
    });
  };

  // ข้อ 5: Soft Delete ห้องประชุม (ซ่อนออกจากรายการ แต่เก็บประวัติการจองเดิมไว้ครบถ้วน)
  const handleDeleteRoom = (room: RoomType) => {
    askConfirm({
      title: 'ยืนยันการลบห้องประชุม',
      description: `ต้องการลบ "${room.roomName}" ออกจากรายการห้องประชุมใช่หรือไม่? (ประวัติการจองเดิมในรายงานจะยังคงถูกเก็บรักษาไว้)`,
      confirmLabel: 'ยืนยันลบห้อง',
      variant: 'danger',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch(`/api/rooms/${room.id}`, { method: 'DELETE' });
        setActionLoading(false);
        if (res.ok) {
          toast.success('ลบห้องประชุมเรียบร้อยแล้ว');
          setRefreshKey((k) => k + 1);
        }
      },
    });
  };

  const handleRestoreRoom = (room: RoomType) => {
    askConfirm({
      title: 'ยืนยันการกู้คืนห้องประชุม',
      description: `ต้องการกู้คืน "${room.roomName}" กลับมาใช้งานในระบบใช่หรือไม่?`,
      confirmLabel: 'ยืนยันกู้คืน',
      variant: 'default',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch(`/api/rooms/${room.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deletedAt: null, isAvailable: true }),
        });
        setActionLoading(false);

        if (res.ok) {
          toast.success(`กู้คืน ${room.roomName} เรียบร้อยแล้ว`);
          setRefreshKey((k) => k + 1);
        } else {
          toast.error('กู้คืนห้องประชุมไม่สำเร็จ');
        }
      },
    });
  };

  const openEquipEditor = (room: RoomType, type: 'equipments' | 'damagedList') => {
    setEquipModal({
      open: true,
      room,
      type,
      items: [...(room[type] || [])],
    });
    setEquipItemInput('');
    setEditingIndex(null);
  };

  type RoomEquipmentOption = {
    key: string;
    name: string;
    quantity?: number;
    unit?: string;
  };

  const getRoomEquipmentOptions = (room: RoomType | null): RoomEquipmentOption[] => {
    if (!room) return [];

    if (Array.isArray(room.roomEquipments) && room.roomEquipments.length > 0) {
      const seen = new Set<string>();
      const options: RoomEquipmentOption[] = [];

      for (const re of room.roomEquipments) {
        const item = re as unknown as {
          id?: string;
          equipmentId?: string;
          quantity?: number;
          name?: string;
          unit?: string;
          equipment?: { id?: string; name?: string; unit?: string };
        };
        const rawName = (item.equipment?.name ?? item.name ?? '').trim();
        if (!rawName || seen.has(rawName)) continue;

        seen.add(rawName);
        options.push({
          key: String(item.equipmentId ?? item.id ?? rawName),
          name: rawName,
          quantity: item.quantity,
          unit: item.equipment?.unit ?? item.unit,
        });
      }

      if (options.length > 0) return options;
    }

    if (Array.isArray(room.equipments) && room.equipments.length > 0) {
      const seen = new Set<string>();
      return room.equipments
        .map((item) => String(item).trim())
        .filter(Boolean)
        .map((item) => item.replace(/\s*\(\d+\s*[^)]+\)$/, '').trim() || item)
        .filter((name) => {
          if (seen.has(name)) return false;
          seen.add(name);
          return true;
        })
        .map((name) => ({ key: name, name }));
    }

    return [];
  };

  const isEquipmentDamagedChecked = (eqName: string) =>
    equipModal.items.some((item) => item.trim() === eqName);

  const toggleDamagedEquipment = (eqName: string) => {
    setEquipModal((prev) => ({
      ...prev,
      items: prev.items.some((item) => item.trim() === eqName)
        ? prev.items.filter((item) => item.trim() !== eqName)
        : [...prev.items, eqName],
    }));
  };

  const saveEquipList = () => {
    if (!equipModal.room) return;
    const label = equipModal.type === 'equipments' ? 'อุปกรณ์ภายในห้อง' : 'อุปกรณ์ที่เสีย/ชำรุด';
    askConfirm({
      title: `ยืนยันบันทึก${label}`,
      description: `ต้องการบันทึกการเปลี่ยนแปลงรายการ${label}ของ "${equipModal.room.roomName}" ใช่หรือไม่?`,
      confirmLabel: 'ยืนยันบันทึก',
      variant: 'default',
      onConfirm: async () => {
        if (!equipModal.room) return;
        setActionLoading(true);
        const res = await fetch(`/api/rooms/${equipModal.room.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [equipModal.type]: equipModal.items }),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success(`บันทึก${label}เรียบร้อยแล้ว`);
          setEquipModal((p) => ({ ...p, open: false }));
          setRefreshKey((k) => k + 1);
        }
      },
    });
  };

  const openEditMemberModal = (member: MemberItem) => {
    setEditMemberTarget(member);
    setEditMemberForm({
      fullName: member.fullName || '',
      department: member.department || '',
      faculty: member.faculty || '',
      tel: member.tel || '',
      role: member.role,
    });
  };

  const handleSaveEditMember = (e: FormEvent) => {
    e.preventDefault();
    if (!editMemberTarget) return;

    askConfirm({
      title: 'ยืนยันการแก้ไขข้อมูลสมาชิก',
      description: `ต้องการบันทึกการแก้ไขข้อมูลของ "${editMemberForm.fullName}" ใช่หรือไม่?`,
      confirmLabel: 'ยืนยันบันทึก',
      variant: 'default',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editMemberTarget.id,
            ...editMemberForm,
          }),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success(`แก้ไขข้อมูลของ ${editMemberForm.fullName} เรียบร้อยแล้ว`);
          setEditMemberTarget(null);
          setRefreshKey((k) => k + 1);
        } else {
          toast.error('แก้ไขข้อมูลสมาชิกไม่สำเร็จ');
        }
      },
    });
  };

  const handleDeleteMember = (member: MemberItem) => {
    if (member.id === currentAdminId) {
      toast.error('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ของตัวเองได้');
      return;
    }

    askConfirm({
      title: 'ยืนยันการลบผู้ใช้งาน',
      description: `ต้องการลบ "${member.fullName}" (${member.email}) ออกจากระบบใช่หรือไม่? (ประวัติการจองเดิมจะยังคงอยู่ และสามารถกู้คืนบัญชีได้ภายหลัง)`,
      confirmLabel: 'ยืนยันลบผู้ใช้งาน',
      variant: 'danger',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: member.id,
            deletedAt: new Date().toISOString(),
          }),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success(`ลบผู้ใช้งาน ${member.fullName} เรียบร้อยแล้ว`);
          setRefreshKey((k) => k + 1);
        } else {
          toast.error('ลบผู้ใช้งานไม่สำเร็จ');
        }
      },
    });
  };

  const handleRestoreMember = (member: MemberItem) => {
    askConfirm({
      title: 'ยืนยันการกู้คืนผู้ใช้งาน',
      description: `ต้องการกู้คืนบัญชี "${member.fullName}" (${member.email}) ให้กลับมาใช้งานระบบได้ตามปกติใช่หรือไม่?`,
      confirmLabel: 'ยืนยันกู้คืนบัญชี',
      variant: 'default',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: member.id,
            deletedAt: null,
          }),
        });
        setActionLoading(false);
        if (res.ok) {
          toast.success(`กู้คืนบัญชี ${member.fullName} เรียบร้อยแล้ว`);
          setRefreshKey((k) => k + 1);
        } else {
          toast.error('กู้คืนบัญชีไม่สำเร็จ');
        }
      },
    });
  };

  // --- ฟังก์ชันเพิ่ม / ลบวันหยุด ---
  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayDate || !newHolidayName.trim()) {
      toast.error('กรุณาระบุวันที่และชื่อวันหยุด');
      return;
    }

    setSavingHoliday(true);
    const res = await fetch('/api/holidays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: newHolidayDate,
        name: newHolidayName.trim(),
      }),
    });
    const data = await res.json();
    setSavingHoliday(false);

    if (!res.ok) {
      toast.error(data.error || 'เพิ่มวันหยุดไม่สำเร็จ');
      return;
    }

    toast.success('เพิ่มวันหยุดเรียบร้อยแล้ว');
    setNewHolidayDate('');
    setNewHolidayName('');
    setRefreshKey((k) => k + 1);
  };

  const handleDeleteHoliday = (item: HolidayItem) => {
    askConfirm({
      title: 'ยืนยันการลบวันหยุด',
      description: `ต้องการลบวันหยุด "${item.name}" (${item.date}) ออกจากระบบใช่หรือไม่?`,
      confirmLabel: 'ยืนยันลบวันหยุด',
      variant: 'danger',
      onConfirm: async () => {
        setActionLoading(true);
        const res = await fetch(`/api/holidays/${item.id}`, { method: 'DELETE' });
        setActionLoading(false);
        if (res.ok) {
          toast.success('ลบวันหยุดเรียบร้อยแล้ว');
          setRefreshKey((k) => k + 1);
        }
      },
    });
  };

  if (!mounted) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center text-sm text-[#8C7A6E]">
        กำลังโหลดหน้าจัดการระบบ...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center rounded-full px-4 py-2 text-sm font-medium text-[#5C4E45] hover:bg-[#FDF3E7] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> กลับหน้าปฏิทินจองห้อง
        </Link>
        <h1 className="text-xl font-bold text-[#4A403A]">จัดการระบบจองห้องประชุม (Admin)</h1>
      </div>

      {/* แถบปุ่มสลับแท็บ */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-full border border-[#F0E2D3] w-fit">
        <Button
          type="button"
          size="sm"
          onClick={() => setActiveTab('APPROVALS')}
          className={`rounded-full ${
            activeTab === 'APPROVALS'
              ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
              : 'bg-transparent text-[#6D5D53] hover:bg-[#FDF3E7]'
          }`}
        >
          <CalendarCheck2 className="w-4 h-4 mr-1.5" /> คำขออนุมัติการจอง (
          {bookingRequests.filter((b) => b.status === 'PENDING').length} รอดำเนินการ)
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={() => setActiveTab('ROOMS')}
          className={`rounded-full ${
            activeTab === 'ROOMS'
              ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
              : 'bg-transparent text-[#6D5D53] hover:bg-[#FDF3E7]'
          }`}
        >
          <DoorOpen className="w-4 h-4 mr-1.5" /> จัดการห้องประชุม ({rooms.length})
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={() => setActiveTab('MEMBERS')}
          className={`rounded-full ${
            activeTab === 'MEMBERS'
              ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
              : 'bg-transparent text-[#6D5D53] hover:bg-[#FDF3E7]'
          }`}
        >
          <Users className="w-4 h-4 mr-1.5" /> จัดการสมาชิก ({members.length})
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={() => setActiveTab('HOLIDAYS')}
          className={`rounded-full ${
            activeTab === 'HOLIDAYS'
              ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
              : 'bg-transparent text-[#6D5D53] hover:bg-[#FDF3E7]'
          }`}
        >
          <CalendarOff className="w-4 h-4 mr-1.5" /> จัดการวันหยุด ({holidays.length})
        </Button>
      </div>

      {/* ===================================================================== */}
      {/* แท็บที่ 1: คำขออนุมัติการจอง (ข้อ 3, 6, 7, 8, 10) */}
      {/* ===================================================================== */}
      {activeTab === 'APPROVALS' && (
        <Card className="rounded-3xl border-[#F0E2D3] bg-white overflow-hidden shadow-sm">
          <CardHeader className="bg-[#FDF8F3] border-b border-[#F0E2D3]">
            <CardTitle className="text-base font-bold text-[#4A403A]">
              รายการคำขอจองห้องประชุมทั้งหมด ({filteredAndSortedBookings.length} รายการ)
            </CardTitle>
          </CardHeader>

          {/* แถบค้นหา + เรียงลำดับ (ข้อ 6 & 7) */}
          <div className="p-4 bg-[#FDF8F3]/60 border-b border-[#F0E2D3] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <Label className="text-xs text-[#6D5D53]">ค้นหาห้องประชุม</Label>
              <Select value={searchRoomId} onValueChange={(v) => v && setSearchRoomId(v)}>
                <SelectTrigger className="rounded-xl mt-1 bg-white">
                  <SelectValue placeholder="ทุกห้องประชุม" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">ทุกห้องประชุม</SelectItem>
                  {rooms.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.roomName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-[#6D5D53]">วันที่จอง</Label>
              <ThaiDatePicker
                value={searchDate}
                onChange={setSearchDate}
                holidays={holidays}
                allowClear
                placeholder="เลือกวันที่จอง..."
              />
            </div>

            <div>
              <Label className="text-xs text-[#6D5D53]">ช่วงเวลา</Label>
              <Select value={searchTimeSlot} onValueChange={(v) => v && setSearchTimeSlot(v)}>
                <SelectTrigger className="rounded-xl mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">ทุกช่วงเวลา (09:00-16:00)</SelectItem>
                  <SelectItem value="MORNING">ช่วงเช้า (09:00-12:00 น.)</SelectItem>
                  <SelectItem value="AFTERNOON">ช่วงบ่าย (13:00-16:00 น.)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-[#6D5D53]">เรียงลำดับคำขอ</Label>
              <Select
                value={sortOrder}
                onValueChange={(v) => v && setSortOrder(v as typeof sortOrder)}
              >
                <SelectTrigger className="rounded-xl mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UPCOMING">วันจองใกล้จะมาถึงก่อน</SelectItem>
                  <SelectItem value="NEWEST">คำขอล่าสุดที่เข้ามาก่อน</SelectItem>
                  <SelectItem value="OLDEST">คำขอเก่าที่เข้ามาก่อน</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                onClick={() =>
                  setAppliedFilter({
                    roomId: searchRoomId,
                    date: searchDate,
                    timeSlot: searchTimeSlot,
                  })
                }
                className="flex-1 rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
              >
                <Search className="w-3.5 h-3.5 mr-1" /> ค้นหา
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearchRoomId('ALL');
                  setSearchDate('');
                  setSearchTimeSlot('ALL');
                  setAppliedFilter({ roomId: 'ALL', date: '', timeSlot: 'ALL' });
                }}
                className="rounded-full border-[#EBDCCB] bg-white text-[#5C4E45]"
              >
                ล้างค่า
              </Button>
            </div>
          </div>

          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF3EB] text-[#6D5D53] text-xs">
                <tr>
                  <th className="p-4">ห้องประชุม</th>
                  <th className="p-4">วัน-เวลาใช้งาน / เวลาทำรายการ</th>
                  <th className="p-4">หัวข้อการประชุม / ผู้รับผิดชอบ</th>
                  <th className="p-4">ผู้ขอจอง</th>
                  <th className="p-4 text-center">สถานะ</th>
                  <th className="p-4 text-center">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EAE0]">
                {filteredAndSortedBookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#8C7A6E]">
                      ไม่พบรายการคำขอจองที่ตรงกับเงื่อนไข
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedBookings.map((reqItem) => (
                    <tr key={reqItem.id} className="hover:bg-[#FFFDF9]">
                      <td className="p-4 font-semibold text-[#4A403A] whitespace-nowrap">
                        {reqItem.room?.roomName}
                      </td>
                      <td className="p-4 text-xs whitespace-nowrap">
                        <div className="font-semibold">
                          {format(new Date(reqItem.startTime), 'd MMM yyyy', { locale: th })}
                        </div>
                        <div className="text-[#D96B3E]">
                          {format(new Date(reqItem.startTime), 'HH:mm')} -{' '}
                          {format(new Date(reqItem.endTime), 'HH:mm')} น.
                        </div>
                        <div className="text-[11px] text-[#8C7A6E] mt-1">
                          จองเมื่อ: {format(new Date(reqItem.createdAt), 'dd/MM/yy HH:mm')} น.
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-semibold text-[#4A403A]">{reqItem.subject}</div>
                        <div className="text-xs text-[#6D5D53]">
                          ผู้รับผิดชอบ: {reqItem.projectManager}
                        </div>
                        {reqItem.tools && (
                          <div className="text-[11px] text-[#8C7A6E]">อุปกรณ์: {reqItem.tools}</div>
                        )}
                      </td>
                      <td className="p-4 text-xs">
                        <div className="font-medium text-[#4A403A]">{reqItem.user?.fullName}</div>
                        <div className="text-[#8C7A6E]">{reqItem.user?.department}</div>
                        <div className="text-[#8C7A6E]">โทร. {reqItem.tel}</div>
                      </td>
                      <td className="p-4 text-center whitespace-nowrap">
                        {reqItem.status === 'PENDING' && (
                          <Badge className="rounded-full bg-[#F97316] text-white">
                            รอดำเนินการ
                          </Badge>
                        )}
                        {reqItem.status === 'APPROVED' && (
                          <Badge className="rounded-full bg-[#84B59F] text-white">
                            อนุมัติแล้ว
                          </Badge>
                        )}
                        {reqItem.status === 'REJECTED' && (
                          <div className="space-y-1">
                            <Badge className="rounded-full bg-[#E76F51] text-white">
                              ไม่อนุมัติ
                            </Badge>
                            {reqItem.rejectReason && (
                              <p className="text-[11px] text-[#B84327] max-w-[140px] mx-auto">
                                {reqItem.rejectReason}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-center whitespace-nowrap">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditBookingModal(reqItem)}
                            className="rounded-full border-[#EBDCCB] text-[#5C4E45] hover:bg-[#FDF3E7] h-8 text-xs"
                          >
                            แก้ไข
                          </Button>
                          {reqItem.status === 'PENDING' && (
                            <>
                              <Button
                                size="sm"
                                onClick={() => handleApproveBooking(reqItem)}
                                className="rounded-full bg-[#84B59F] hover:bg-[#6E9F89] text-white h-8 text-xs"
                              >
                                อนุมัติ
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRejectTarget(reqItem);
                                  setRejectReasonInput('');
                                }}
                                className="rounded-full border-red-200 text-red-600 hover:bg-red-50 h-8 text-xs"
                              >
                                ไม่อนุมัติ
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* ===================================================================== */}
      {/* แท็บที่ 2: จัดการห้องประชุม รูปภาพ และอุปกรณ์ (ข้อ 1, 5) */}
      {/* ===================================================================== */}
      {activeTab === 'ROOMS' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => setAddEqOpen(true)}
                variant="outline"
                className="rounded-full border-[#84B59F] text-[#3B6E57] bg-[#F3F9F6] hover:bg-[#E4F2EC]"
              >
                <PackagePlus className="w-4 h-4 mr-1.5" /> เพิ่มอุปกรณ์ใหม่
              </Button>
              <Button
                type="button"
                onClick={() => setAddRoomOpen(true)}
                className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
              >
                <Plus className="w-4 h-4 mr-1.5" /> เพิ่มห้องประชุมใหม่
              </Button>
            </div>
          </div>

          <Card className="rounded-3xl border-[#F0E2D3] bg-white overflow-hidden shadow-sm">
            <CardHeader className="bg-[#FDF8F3] border-b border-[#F0E2D3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base font-bold text-[#4A403A]">
                  รายการห้องประชุม จัดการอุปกรณ์ภายในห้อง และแจ้งอุปกรณ์ชำรุด
                </CardTitle>
                <span className="text-xs text-[#8C7A6E]">
                  แสดง {filteredRooms.length} จาก {rooms.length} ห้อง
                </span>
              </div>

              <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#9E8E82] absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={roomSearchQuery}
                    onChange={(e) => setRoomSearchQuery(e.target.value)}
                    placeholder="ค้นหาเลขห้อง ชื่อห้อง หรืออาคาร (เช่น 5102, 5310A)..."
                    className="pl-9 rounded-full bg-white border-[#EBDCCB] h-9 text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={selectedFloorFilter}
                    onValueChange={(val) => {
                      if (val) setSelectedFloorFilter(val);
                    }}
                  >
                    <SelectTrigger className="w-[180px] rounded-full bg-white border-[#EBDCCB] h-9 text-xs text-[#4A403A]">
                      <SelectValue placeholder="เลือกชั้น" />
                    </SelectTrigger>
                    <SelectContent className="rounded-2xl border-[#F0E2D3] bg-[#FFFDF9]">
                      <SelectItem value="ALL">ทุกชั้น ({rooms.length} ห้อง)</SelectItem>
                      {availableFloors.map((floor) => {
                        const countOnFloor = rooms.filter(
                          (r) => String(r.floor).trim() === floor
                        ).length;
                        return (
                          <SelectItem key={floor} value={floor}>
                            ชั้น {floor} ({countOnFloor} ห้อง)
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>

                  {(roomSearchQuery || selectedFloorFilter !== 'ALL') && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setRoomSearchQuery('');
                        setSelectedFloorFilter('ALL');
                      }}
                      className="rounded-full h-9 text-xs text-[#8C7A6E] hover:text-[#4A403A]"
                    >
                      ล้างตัวกรอง
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF3EB] text-[#6D5D53] text-xs">
                  <tr>
                    <th className="p-4">รูปภาพ / ห้องประชุม</th>
                    <th className="p-4">อาคาร / ชั้น / ความจุ</th>
                    <th className="p-4">อุปกรณ์ภายในห้อง</th>
                    <th className="p-4">อุปกรณ์ที่เสีย/ชำรุด</th>
                    <th className="p-4 text-center">สถานะเปิดจอง</th>
                    <th className="p-4 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EAE0]">
                  {filteredRooms.map((room) => (
                    <tr key={room.id} className="hover:bg-[#FFFDF9]">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {room.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={room.imageUrl}
                              alt={room.roomName}
                              className="w-14 h-10 rounded-xl object-cover border border-[#F0E2D3] shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-10 rounded-xl bg-[#FDF3E7] border border-[#F0E2D3] flex items-center justify-center text-[#8C7A6E] text-[10px] shrink-0">
                              ไม่มีรูป
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-[#4A403A]">{room.roomName}</div>
                            <div className="text-xs text-[#8C7A6E]">เลขห้อง: {room.roomNumber}</div>
                          </div>
                        </div>
                      </td>

                      <td className="p-4 text-xs text-[#5C4E45]">
                        <div>
                          {room.buildingName} ชั้น {room.floor}
                        </div>
                        <div className="text-[#8C7A6E]">ความจุ {room.capacity} ที่นั่ง</div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openEditRoomDetail(room)}
                          className="rounded-full border-[#EBDCCB] text-[#5C4E45] hover:bg-[#FDF3E7] h-7 px-2.5 text-xs mt-2"
                        >
                          <Pencil className="w-3 h-3 mr-1" /> แก้ไขรายละเอียด
                        </Button>
                      </td>

                      <td className="p-4 max-w-[260px]">
                        <div className="flex flex-wrap gap-1 mb-2">
                          {(room.roomEquipments?.length ?? 0) > 0 ? (
                            room.roomEquipments!.map((re) => (
                              <span
                                key={re.id}
                                className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FDF3E7] text-[#8C5E3C] border border-[#F2DFC8]"
                              >
                                <span className="opacity-60 mr-1">#{re.equipmentId}</span>
                                {re.equipment.name}
                                {re.quantity > 1 ? ` ×${re.quantity}` : ''}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-[#9E8E82]">ยังไม่มีอุปกรณ์ในห้อง</span>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEqDialogRoom(room)}
                          className="rounded-full h-7 text-xs border-[#84B59F] text-[#3B6E57] bg-[#F3F9F6] hover:bg-[#E4F2EC]"
                        >
                          <Package className="w-3 h-3 mr-1" /> จัดการอุปกรณ์ห้อง
                        </Button>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-wrap gap-1 mb-2 max-w-[220px]">
                          {(room.damagedList || []).length === 0 ? (
                            <span className="text-xs text-[#84B59F]">ปกติ (ไม่มีรายการเสีย)</span>
                          ) : (
                            (room.damagedList || []).map((dmg, idx) => (
                              <Badge
                                key={idx}
                                className="rounded-full bg-amber-100 text-amber-800 text-[11px] font-normal"
                              >
                                {dmg}
                              </Badge>
                            ))
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEquipEditor(room, 'damagedList')}
                          className="rounded-full h-7 text-xs border-amber-200 text-amber-800 hover:bg-amber-50"
                        >
                          <Wrench className="w-3 h-3 mr-1" /> เพิ่ม / แก้ไข / ลบ
                        </Button>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2.5">
                          <Switch
                            checked={room.isAvailable}
                            onCheckedChange={() => handleToggleRoomAvailable(room)}
                            className="data-[state=checked]:bg-emerald-600 data-[state=unchecked]:bg-red-500"
                          />
                          {room.isAvailable ? (
                            <Badge className="rounded-full bg-emerald-600 hover:bg-emerald-600 text-white border-0 px-3 py-0.5 text-xs font-medium">
                              เปิดจอง
                            </Badge>
                          ) : (
                            <Badge className="rounded-full bg-red-600 hover:bg-red-600 text-white border-0 px-3 py-0.5 text-xs font-medium">
                              ปิดจอง
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="p-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditImageRoom(room);
                              setImageUrlInput(room.imageUrl || '');
                            }}
                            className="rounded-full text-[#5C4E45] hover:bg-[#FDF3E7]"
                            title="จัดการรูปภาพห้อง"
                          >
                            <ImagePlus className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteRoom(room)}
                            className="rounded-full text-red-500 hover:bg-red-50"
                            title="ลบห้องประชุม"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredRooms.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-xs text-[#9E8E82]">
                        ไม่พบห้องประชุมตามเงื่อนไขที่ค้นหา
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
          {deletedRooms.length > 0 && (
            <Card className="rounded-3xl border-[#F0E2D3] bg-white overflow-hidden shadow-sm mt-6">
              <CardHeader className="bg-[#FAF3EB] border-b border-[#F0E2D3] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base font-bold text-[#6D5D53]">
                      ห้องประชุมที่ถูกลบ ({deletedRooms.length} ห้อง)
                    </CardTitle>
                    <p className="text-xs text-[#8C7A6E] mt-0.5">
                      สามารถกู้คืนบนหน้าเว็บได้ภายใน 3 เดือนหลังลบ หากครบกำหนดจะถูกซ่อนจากหน้าเว็บอัตโนมัติ (ข้อมูลยังคงอยู่ในฐานข้อมูล)
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#9E8E82] absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={deletedRoomSearch}
                      onChange={(e) => setDeletedRoomSearch(e.target.value)}
                      placeholder="ค้นหาเลขห้อง หรือชื่อห้องที่ถูกลบ (เช่น 5102)..."
                      className="pl-9 rounded-full bg-white border-[#EBDCCB] h-9 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setDeletedRoomSort('NEWEST')}
                      className={`rounded-full h-9 text-xs px-3.5 ${
                        deletedRoomSort === 'NEWEST'
                          ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
                          : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
                      }`}
                    >
                      ลบล่าสุด
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setDeletedRoomSort('OLDEST')}
                      className={`rounded-full h-9 text-xs px-3.5 ${
                        deletedRoomSort === 'OLDEST'
                          ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
                          : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
                      }`}
                    >
                      ลบเก่าสุด
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setDeletedRoomSort('ROOM_NUMBER')}
                      className={`rounded-full h-9 text-xs px-3.5 ${
                        deletedRoomSort === 'ROOM_NUMBER'
                          ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
                          : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
                      }`}
                    >
                      เรียงตามเลขห้อง
                    </Button>

                    {deletedRoomSearch && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeletedRoomSearch('')}
                        className="rounded-full h-9 text-xs text-[#8C7A6E] hover:text-[#4A403A]"
                      >
                        ล้างคำค้นหา
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FDF8F3] text-[#8C7A6E] text-xs">
                    <tr>
                      <th className="p-4">เลขห้อง</th>
                      <th className="p-4">ชื่อห้อง</th>
                      <th className="p-4">อาคาร / ชั้น</th>
                      <th className="p-4">ความจุ</th>
                      <th className="p-4">วันและเวลาที่ลบ</th>
                      <th className="p-4">ระยะเวลากู้คืนคงเหลือ</th>
                      <th className="p-4 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EAE0]">
                    {filteredDeletedRooms.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-xs text-[#9E8E82]">
                          ไม่พบห้องประชุมที่ถูกลบตามคำค้นหา &ldquo;{deletedRoomSearch}&rdquo;
                        </td>
                      </tr>
                    ) : (
                      filteredDeletedRooms.map((room) => {
                        const countdown = getRoomRestoreCountdown(room.deletedAt);
                        return (
                          <tr key={room.id} className="bg-[#FFFDF9]/70 text-[#6D5D53]">
                            <td className="p-4 font-semibold text-[#4A403A]">{room.roomNumber}</td>
                            <td className="p-4">{room.roomName}</td>
                            <td className="p-4">
                              {room.buildingName} ชั้น {room.floor}
                            </td>
                            <td className="p-4">{room.capacity} ที่นั่ง</td>
                            <td className="p-4 whitespace-nowrap text-xs">
                              {room.deletedAt ? (
                                <div>
                                  <div className="font-medium text-[#4A403A]">
                                    {format(new Date(room.deletedAt), 'd MMM yyyy', { locale: th })}
                                  </div>
                                  <div className="text-[#8C7A6E] flex items-center gap-1 mt-0.5">
                                    <Clock className="w-3 h-3" />
                                    เวลา {format(new Date(room.deletedAt), 'HH:mm')} น.
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[#9E8E82]">-</span>
                              )}
                            </td>
                            <td className="p-4 whitespace-nowrap text-xs">
                              {countdown ? (
                                <div>
                                  <span
                                    className={`inline-block rounded-full px-2.5 py-0.5 font-medium ${
                                      countdown.isUrgent
                                        ? 'bg-[#FEE2E2] text-[#DC2626]'
                                        : 'bg-[#FEF3C7] text-[#B45309]'
                                    }`}
                                  >
                                    {countdown.label}
                                  </span>
                                  <div className="text-[11px] text-[#9E8E82] mt-1">
                                    ซ่อนจากเว็บ{' '}
                                    {format(countdown.expireDate, 'd MMM yyyy', { locale: th })}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[#9E8E82]">หมดอายุแล้ว</span>
                              )}
                            </td>
                            <td className="p-4 text-center">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleRestoreRoom(room)}
                                className="rounded-full bg-[#84B59F] hover:bg-[#6E9F89] text-white h-8 text-xs"
                              >
                                <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> กู้คืนห้องประชุม
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* แท็บที่ 3: จัดการสมาชิกและสิทธิ์ (Admin / User) */}
      {/* ===================================================================== */}
      {activeTab === 'MEMBERS' && (
        <div className="space-y-6">
          <Card className="rounded-3xl border-[#F0E2D3] bg-white overflow-hidden shadow-sm">
            <CardHeader className="bg-[#FDF8F3] border-b border-[#F0E2D3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-[#4A403A]">
                    รายชื่อผู้ใช้งานทั้งหมดในระบบ ({filteredMembers.length} จาก {members.length}{' '}
                    บัญชี)
                  </CardTitle>
                  <p className="text-xs text-[#8C7A6E] mt-0.5">
                    ตรวจสอบสถานะออนไลน์/ออฟไลน์ แก้ไขข้อมูลส่วนตัว เปลี่ยนสิทธิ์ หรือลบบัญชีผู้ใช้งาน
                  </p>
                </div>
              </div>

              <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#9E8E82] absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="ค้นหาชื่อ-นามสกุล, เบอร์โทร, หน่วยงาน/คณะ, อีเมล..."
                    className="pl-9 rounded-full bg-white border-[#EBDCCB] h-9 text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setMemberStatusFilter('ALL')}
                    className={`rounded-full h-8 text-xs px-3.5 ${
                      memberStatusFilter === 'ALL'
                        ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
                        : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
                    }`}
                  >
                    ทั้งหมด ({members.length})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setMemberStatusFilter('ONLINE')}
                    className={`rounded-full h-8 text-xs px-3.5 ${
                      memberStatusFilter === 'ONLINE'
                        ? 'bg-[#15803D] text-white hover:bg-[#166534]'
                        : 'bg-white text-[#15803D] border border-[#BBF7D0] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    กำลังออนไลน์ (
                    {members.filter((m) => getUserOnlineStatus(m.lastActiveAt).isOnline).length})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setMemberStatusFilter('OFFLINE')}
                    className={`rounded-full h-8 text-xs px-3.5 ${
                      memberStatusFilter === 'OFFLINE'
                        ? 'bg-[#6B7280] text-white hover:bg-[#4B5563]'
                        : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
                    }`}
                  >
                    ออฟไลน์ (
                    {members.filter((m) => !getUserOnlineStatus(m.lastActiveAt).isOnline).length})
                  </Button>

                  {(memberSearch || memberStatusFilter !== 'ALL') && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setMemberSearch('');
                        setMemberStatusFilter('ALL');
                      }}
                      className="rounded-full h-8 text-xs text-[#8C7A6E] hover:text-[#4A403A]"
                    >
                      ล้างตัวกรอง
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF3EB] text-[#6D5D53] text-xs">
                  <tr>
                    <th className="p-4">ชื่อ-นามสกุล / อีเมล</th>
                    <th className="p-4">หน่วยงาน / คณะ</th>
                    <th className="p-4">เบอร์โทร</th>
                    <th className="p-4">สถานะการใช้งาน</th>
                    <th className="p-4 text-center">สิทธิ์</th>
                    <th className="p-4 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EAE0]">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-xs text-[#9E8E82]">
                        ไม่พบรายชื่อผู้ใช้งานตามเงื่อนไขที่ค้นหา
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((member) => {
                      const status = getUserOnlineStatus(member.lastActiveAt);
                      return (
                        <tr key={member.id} className="hover:bg-[#FFFDF9]">
                          <td className="p-4">
                            <div className="font-semibold text-[#4A403A]">{member.fullName}</div>
                            <div className="text-xs text-[#8C7A6E]">{member.email}</div>
                          </td>
                          <td className="p-4 text-xs text-[#5C4E45]">
                            <div>{member.department || '-'}</div>
                            <div className="text-[#8C7A6E]">{member.faculty || '-'}</div>
                          </td>
                          <td className="p-4 text-xs text-[#6D5D53] whitespace-nowrap">
                            {member.tel || '-'}
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${status.badgeClass}`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  status.isOnline ? 'bg-[#22C55E] animate-pulse' : 'bg-current opacity-60'
                                }`}
                              />
                              {status.badgeText}
                            </span>
                            {status.subText && (
                              <div className="text-[11px] text-[#9E8E82] mt-1">{status.subText}</div>
                            )}
                          </td>
                          <td className="p-4 text-center">
                            <Badge
                              className={`rounded-full ${
                                member.role === 'ADMIN'
                                  ? 'bg-[#F08A5D] text-white'
                                  : 'bg-[#84B59F] text-white'
                              }`}
                            >
                              {member.role}
                            </Badge>
                          </td>
                          <td className="p-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openEditMemberModal(member)}
                                className="rounded-full h-8 text-xs border-[#EBDCCB] text-[#5C4E45] hover:bg-[#FDF3E7]"
                              >
                                <Pencil className="w-3.5 h-3.5 mr-1 text-[#F08A5D]" /> แก้ไข
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeleteMember(member)}
                                disabled={member.id === currentAdminId}
                                title={
                                  member.id === currentAdminId
                                    ? 'ไม่สามารถลบบัญชีตัวเองได้'
                                    : 'ลบผู้ใช้งาน'
                                }
                                className="rounded-full h-8 w-8 p-0 text-red-500 hover:bg-red-50 disabled:opacity-30"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {deletedMembers.length > 0 && (
            <Card className="rounded-3xl border-[#F0E2D3] bg-white overflow-hidden shadow-sm">
              <CardHeader className="bg-[#FAF3EB] border-b border-[#F0E2D3] space-y-3">
                <div>
                  <CardTitle className="text-base font-bold text-[#6D5D53]">
                    สมาชิกที่ถูกลบ ({deletedMembers.length} บัญชี)
                  </CardTitle>
                  <p className="text-xs text-[#8C7A6E] mt-0.5">
                    บัญชีที่ถูกลบจะไม่สามารถเข้าใช้งานระบบได้ชั่วคราว แต่ประวัติการจองเดิมยังอยู่ครบและสามารถกู้คืนได้ทุกเมื่อ
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#9E8E82] absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={deletedMemberSearch}
                      onChange={(e) => setDeletedMemberSearch(e.target.value)}
                      placeholder="ค้นหาชื่อ อีเมล หรือหน่วยงานของสมาชิกที่ถูกลบ..."
                      className="pl-9 rounded-full bg-white border-[#EBDCCB] h-9 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setDeletedMemberSort('NEWEST')}
                      className={`rounded-full h-9 text-xs px-3.5 ${
                        deletedMemberSort === 'NEWEST'
                          ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
                          : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
                      }`}
                    >
                      ลบล่าสุด
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setDeletedMemberSort('OLDEST')}
                      className={`rounded-full h-9 text-xs px-3.5 ${
                        deletedMemberSort === 'OLDEST'
                          ? 'bg-[#F08A5D] text-white hover:bg-[#E07648]'
                          : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
                      }`}
                    >
                      ลบเก่าสุด
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FDF8F3] text-[#8C7A6E] text-xs">
                    <tr>
                      <th className="p-4">ชื่อ-นามสกุล / อีเมล</th>
                      <th className="p-4">หน่วยงาน / คณะ</th>
                      <th className="p-4">เบอร์โทร</th>
                      <th className="p-4">วันและเวลาที่ลบ</th>
                      <th className="p-4 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EAE0]">
                    {filteredDeletedMembers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-xs text-[#9E8E82]">
                          ไม่พบบัญชีสมาชิกที่ถูกลบตามคำค้นหา
                        </td>
                      </tr>
                    ) : (
                      filteredDeletedMembers.map((member) => (
                        <tr key={member.id} className="bg-[#FFFDF9]/70 text-[#6D5D53]">
                          <td className="p-4">
                            <div className="font-semibold text-[#4A403A]">{member.fullName}</div>
                            <div className="text-xs text-[#8C7A6E]">{member.email}</div>
                          </td>
                          <td className="p-4 text-xs">
                            <div>{member.department || '-'}</div>
                            <div className="text-[#8C7A6E]">{member.faculty || '-'}</div>
                          </td>
                          <td className="p-4 text-xs">{member.tel || '-'}</td>
                          <td className="p-4 whitespace-nowrap text-xs">
                            {member.deletedAt ? (
                              <div>
                                <div className="font-medium text-[#4A403A]">
                                  {format(new Date(member.deletedAt), 'd MMM yyyy', { locale: th })}
                                </div>
                                <div className="text-[#D96B3E] flex items-center gap-1 mt-0.5">
                                  <Clock className="w-3 h-3" />
                                  เวลา {format(new Date(member.deletedAt), 'HH:mm')} น.
                                </div>
                              </div>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="p-4 text-center">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleRestoreMember(member)}
                              className="rounded-full bg-[#84B59F] hover:bg-[#6E9F89] text-white h-8 text-xs"
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> กู้คืนผู้ใช้งาน
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* แท็บที่ 4: จัดการวันหยุดราชการและวันหยุดพิเศษ */}
      {/* ===================================================================== */}
      {activeTab === 'HOLIDAYS' && (
        <div className="space-y-4">
          <Card className="rounded-3xl border-[#F0E2D3] bg-white shadow-sm">
            <CardHeader className="bg-[#FDF8F3] border-b border-[#F0E2D3]">
              <CardTitle className="text-base font-bold text-[#4A403A]">
                เพิ่มวันหยุดราชการ / วันหยุดพิเศษ (ระบบจะล็อกไม่ให้จองในวันที่กำหนด)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              <form
                onSubmit={handleAddHoliday}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <Label className="text-xs text-[#6D5D53] mb-1 block">เลือกวันที่หยุด *</Label>
                  <ThaiDatePicker
                    value={newHolidayDate}
                    onChange={setNewHolidayDate}
                    holidays={holidays}
                    disableWeekends
                    placeholder="คลิกเลือกวันที่หยุดจากปฏิทิน..."
                  />
                </div>
                <div>
                  <Label className="text-xs text-[#6D5D53]">ชื่อวันหยุด / หมายเหตุ *</Label>
                  <Input
                    required
                    value={newHolidayName}
                    onChange={(e) => setNewHolidayName(e.target.value)}
                    placeholder="เช่น วันหยุดชดเชย, วันหยุดพิเศษคณะแพทยศาสตร์"
                    className="rounded-xl mt-1 bg-[#FFFDF9]"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={savingHoliday}
                  className="rounded-full bg-[#84B59F] hover:bg-[#6E9F89] text-white"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  {savingHoliday ? 'กำลังบันทึก...' : 'เพิ่มวันหยุด'}
                </Button>
              </form>
              <p className="text-xs text-[#8C7A6E] mt-3">
                * หมายเหตุ: วันเสาร์และวันอาทิตย์จะถูกล็อกไม่ให้จองโดยอัตโนมัติตลอดทั้งปี ไม่จำเป็นต้องเพิ่มในตารางนี้
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-[#F0E2D3] bg-white overflow-hidden shadow-sm">
            <CardHeader className="bg-[#FDF8F3] border-b border-[#F0E2D3]">
              <CardTitle className="text-base font-bold text-[#4A403A]">
                รายการวันหยุดที่ตั้งค่าไว้ในระบบ ({holidays.length} วัน)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF3EB] text-[#6D5D53] text-xs">
                  <tr>
                    <th className="p-4 text-center w-16">ลำดับ</th>
                    <th className="p-4">วันที่ (Date)</th>
                    <th className="p-4">ชื่อวันหยุด (Holiday Name)</th>
                    <th className="p-4 text-center w-24">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EAE0]">
                  {holidays.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-[#8C7A6E]">
                        ยังไม่มีรายการวันหยุดในระบบ
                      </td>
                    </tr>
                  ) : (
                    holidays.map((h, idx) => {
                      const [y, m, d] = h.date.split('-').map(Number);
                      const dateObj = new Date(y, m - 1, d);
                      return (
                        <tr key={h.id} className="hover:bg-[#FFFDF9]">
                          <td className="p-4 text-center text-[#8C7A6E]">{idx + 1}</td>
                          <td className="p-4 font-semibold text-[#4A403A] whitespace-nowrap">
                            {format(dateObj, 'EEEEที่ d MMMM yyyy', { locale: th })}
                          </td>
                          <td className="p-4 text-[#5C4E45]">{h.name}</td>
                          <td className="p-4 text-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteHoliday(h)}
                              className="text-red-500 hover:bg-red-50 rounded-full"
                              title="ลบวันหยุด"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ===================================================================== */}
      {/* Modals / Dialogs ทั้งหมด */}
      {/* ===================================================================== */}

      {/* 1. Dialog แก้ไขการจองของ User (ข้อ 10) */}
      <Dialog open={Boolean(editBooking)} onOpenChange={(open) => !open && setEditBooking(null)}>
        <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>แก้ไขข้อมูลการจอง ({editBooking?.user?.fullName})</DialogTitle>
            <DialogDescription>
              ปรับเปลี่ยนห้องประชุม วัน-เวลา หรือรายละเอียดการจองของผู้ใช้งาน
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEditedBooking} className="space-y-3 py-1">
            <div>
              <Label className="text-xs">ห้องประชุม *</Label>
              <Select
                value={editForm.roomId}
                onValueChange={(val) => val && setEditForm((p) => ({ ...p, roomId: val }))}
              >
                <SelectTrigger className="rounded-xl mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {rooms.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.roomName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-3">
                <Label className="text-xs mb-1 block">วันที่ใช้ห้อง *</Label>
                <ThaiDatePicker
                  value={editForm.date}
                  onChange={(val) => setEditForm((p) => ({ ...p, date: val }))}
                  holidays={holidays}
                  placeholder="คลิกเลือกวันที่จากปฏิทิน..."
                />
              </div>
              <div className="sm:col-span-1">
                <Label className="text-xs">เวลาเริ่ม *</Label>
                <Input
                  type="time"
                  required
                  value={editForm.startHour}
                  onChange={(e) => setEditForm((p) => ({ ...p, startHour: e.target.value }))}
                  className="rounded-xl mt-1 bg-white text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-xs">เวลาสิ้นสุด *</Label>
                <Input
                  type="time"
                  required
                  value={editForm.endHour}
                  onChange={(e) => setEditForm((p) => ({ ...p, endHour: e.target.value }))}
                  className="rounded-xl mt-1 bg-white text-xs"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">ชื่อรายการจอง / หัวข้อการประชุม *</Label>
              <Input
                required
                value={editForm.subject}
                onChange={(e) => setEditForm((p) => ({ ...p, subject: e.target.value }))}
                className="rounded-xl mt-1 bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">ผู้รับผิดชอบโครงการ *</Label>
                <Input
                  required
                  value={editForm.projectManager}
                  onChange={(e) => setEditForm((p) => ({ ...p, projectManager: e.target.value }))}
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-xs">เบอร์โทรติดต่อ *</Label>
                <Input
                  required
                  value={editForm.tel}
                  onChange={(e) => setEditForm((p) => ({ ...p, tel: e.target.value }))}
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">อุปกรณ์เพิ่มเติม</Label>
              <Input
                value={editForm.tools}
                onChange={(e) => setEditForm((p) => ({ ...p, tools: e.target.value }))}
                className="rounded-xl mt-1 bg-white"
              />
            </div>

            <div>
              <Label className="text-xs">สถานะการจอง</Label>
              <Select
                value={editForm.status}
                onValueChange={(val) =>
                  val &&
                  setEditForm((p) => ({
                    ...p,
                    status: val as 'PENDING' | 'APPROVED' | 'REJECTED',
                  }))
                }
              >
                <SelectTrigger className="rounded-xl mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PENDING">รอดำเนินการ</SelectItem>
                  <SelectItem value="APPROVED">อนุมัติแล้ว</SelectItem>
                  <SelectItem value="REJECTED">ไม่อนุมัติ</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditBooking(null)}
                className="rounded-full"
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={savingEditBooking}
                className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
              >
                {savingEditBooking ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 2. Dialog ระบุเหตุผลไม่อนุมัติ */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-md">
          <DialogHeader>
            <DialogTitle>ระบุเหตุผลที่ไม่อนุมัติการจอง</DialogTitle>
            <DialogDescription>
              รายการ: {rejectTarget?.subject} ({rejectTarget?.room?.roomName})
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label className="text-xs">เหตุผล / หมายเหตุแจ้งผู้ขอจอง</Label>
            <Input
              value={rejectReasonInput}
              onChange={(e) => setRejectReasonInput(e.target.value)}
              placeholder="เช่น ห้องติดภารกิจเร่งด่วนของคณะ..."
              className="rounded-xl mt-1 bg-white"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setRejectTarget(null)} className="rounded-full">
              ยกเลิก
            </Button>
            <Button
              onClick={confirmRejectBooking}
              className="rounded-full bg-[#E76F51] hover:bg-[#D55E40] text-white"
            >
              ดำเนินการต่อ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 3. Dialog เพิ่มห้องประชุมใหม่ (พร้อมอัปโหลดรูปภาพ Base64) */}
      <Dialog open={addRoomOpen} onOpenChange={setAddRoomOpen}>
        <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>เพิ่มห้องประชุมใหม่</DialogTitle>
            <DialogDescription>กรอกข้อมูลรายละเอียดและรูปภาพของห้องประชุม</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateRoom} className="space-y-3 py-1">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">เลขห้อง *</Label>
                <Input
                  required
                  value={newRoom.roomNumber}
                  onChange={(e) => setNewRoom({ ...newRoom, roomNumber: e.target.value })}
                  placeholder="เช่น 5401"
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-xs">ความจุ (ที่นั่ง) *</Label>
                <Input
                  type="number"
                  required
                  value={newRoom.capacity}
                  onChange={(e) => setNewRoom({ ...newRoom, capacity: Number(e.target.value) })}
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">ชื่อห้องประชุม *</Label>
              <Input
                required
                value={newRoom.roomName}
                onChange={(e) => setNewRoom({ ...newRoom, roomName: e.target.value })}
                placeholder="เช่น ห้องประชุม 5401 ชั้น 4"
                className="rounded-xl mt-1 bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs">ชื่ออาคาร *</Label>
                <Input
                  required
                  value={newRoom.buildingName}
                  onChange={(e) => setNewRoom({ ...newRoom, buildingName: e.target.value })}
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-xs">ชั้น *</Label>
                <Input
                  required
                  value={newRoom.floor}
                  onChange={(e) => setNewRoom({ ...newRoom, floor: e.target.value })}
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
            </div>

            {/* ส่วนอัปโหลดรูปภาพห้องประชุม */}
            <div className="space-y-2 pt-1">
              <Label className="text-xs text-[#6D5D53]">
                รูปภาพห้องประชุม (ไม่บังคับ สามารถอัปโหลดหรือเพิ่มทีหลังได้)
              </Label>

              {newRoom.imageUrl && (
                <div className="relative h-36 w-full overflow-hidden rounded-2xl border border-[#F0E2D3] bg-[#FDF8F3]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={newRoom.imageUrl}
                    alt="ตัวอย่างรูปห้องประชุม"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setNewRoom({ ...newRoom, imageUrl: '' })}
                    className="absolute top-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-white hover:bg-black/80"
                  >
                    ลบรูปภาพ
                  </button>
                </div>
              )}

              <Input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingImg}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleUploadRoomFile(file, (url) =>
                      setNewRoom((prev) => ({ ...prev, imageUrl: url }))
                    );
                  }
                }}
                className="rounded-xl bg-white text-xs file:mr-2 file:rounded-full file:border-0 file:bg-[#FDF3E7] file:px-3 file:py-1 file:text-xs file:font-medium file:text-[#8C5E3C]"
              />
              {uploadingImg && <p className="text-xs text-[#F08A5D]">กำลังอัปโหลดรูปภาพ...</p>}
            </div>

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setAddRoomOpen(false)}
                className="rounded-full"
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={uploadingImg}
                className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
              >
                บันทึกห้องประชุม
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 4. Dialog แก้ไขรูปภาพห้องประชุม */}
      <Dialog
        open={Boolean(editImageRoom)}
        onOpenChange={(open) => !open && setEditImageRoom(null)}
      >
        <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-md">
          <DialogHeader>
            <DialogTitle>รูปภาพห้องประชุม ({editImageRoom?.roomName})</DialogTitle>
            <DialogDescription>อัปโหลดรูปภาพใหม่หรือลบรูปภาพของห้องประชุม</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {imageUrlInput && (
              <div className="aspect-video w-full overflow-hidden rounded-2xl border border-[#F0E2D3] bg-[#FDF8F3]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrlInput} alt="Preview" className="h-full w-full object-cover" />
              </div>
            )}
            <div>
              <Label className="text-xs">อัปโหลดไฟล์รูปจากเครื่อง (.jpg, .png, .webp)</Label>
              <Input
                type="file"
                accept="image/*"
                disabled={uploadingImg}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleUploadRoomFile(file, (url) => setImageUrlInput(url));
                  }
                }}
                className="rounded-xl mt-1 bg-white cursor-pointer"
              />
            </div>
            {imageUrlInput && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImageUrlInput('')}
                className="rounded-full text-xs text-red-500 border-red-200"
              >
                ลบรูปภาพออก
              </Button>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="ghost"
              onClick={() => setEditImageRoom(null)}
              className="rounded-full"
            >
              ยกเลิก
            </Button>
            <Button
              onClick={saveRoomImage}
              disabled={uploadingImg}
              className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
            >
              {uploadingImg ? 'กำลังอัปโหลด...' : 'บันทึกรูปภาพ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 5. Dialog เพิ่ม / แก้ไข / ลบ อุปกรณ์ภายในห้อง และ อุปกรณ์ที่เสีย */}
      <Dialog
        open={equipModal.open}
        onOpenChange={(open) => !open && setEquipModal((p) => ({ ...p, open: false }))}
      >
        <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-md">
          <DialogHeader>
            <DialogTitle>
              {equipModal.type === 'equipments'
                ? `จัดการอุปกรณ์ภายในห้อง (${equipModal.room?.roomName})`
                : `จัดการอุปกรณ์ที่เสีย/ชำรุด (${equipModal.room?.roomName})`}
            </DialogTitle>
            <DialogDescription>
              เพิ่ม แก้ไข หรือลบรายการ แล้วกดปุ่ม &quot;บันทึกข้อมูล&quot; ด้านล่าง
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {equipModal.type === 'damagedList' && (() => {
              const roomEqOptions = getRoomEquipmentOptions(equipModal.room);
              const checkedCount = roomEqOptions.filter((eq) =>
                isEquipmentDamagedChecked(eq.name)
              ).length;

              return (
                <div className="space-y-2 pb-3 border-b border-[#F3EAE0]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#6D5D53]">
                      เลือกอุปกรณ์ที่เสีย/ชำรุดภายในห้องนี้
                    </p>
                    {checkedCount > 0 && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#FFF3EC] text-[#D96B3E] border border-[#F08A5D]/30">
                        เลือกแล้ว {checkedCount} รายการ
                      </span>
                    )}
                  </div>

                  {roomEqOptions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#EBDCCB] bg-[#FDF8F3] px-3 py-2.5 text-xs text-[#8C7A6E]">
                      ห้องนี้ยังไม่มีรายการอุปกรณ์ที่เพิ่มไว้ สามารถพิมพ์ระบุอาการเสียในช่องด้านล่างได้เลย
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                      {roomEqOptions.map((eq) => {
                        const checked = isEquipmentDamagedChecked(eq.name);
                        return (
                          <button
                            key={eq.key}
                            type="button"
                            onClick={() => toggleDamagedEquipment(eq.name)}
                            aria-pressed={checked}
                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                              checked
                                ? 'bg-[#FFF3EC] border-[#F08A5D] text-[#B84E24] font-medium'
                                : 'bg-white border-[#EBDCCB] text-[#4A403A] hover:border-[#F08A5D]/60 hover:bg-[#FFF9F4]'
                            }`}
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                checked
                                  ? 'bg-[#F08A5D] border-[#F08A5D] text-white'
                                  : 'bg-white border-[#D9C7B6]'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>

                            <span className="truncate flex-1">{eq.name}</span>

                            {eq.quantity && eq.quantity > 1 && (
                              <span
                                className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-full ${
                                  checked
                                    ? 'bg-[#F08A5D]/15 text-[#B84E24]'
                                    : 'bg-[#FAF3EB] text-[#8C7A6E]'
                                }`}
                              >
                                ×{eq.quantity}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-[11px] text-[#9E8E82] pt-1">
                    หรือพิมพ์เพิ่ม / แก้ไขรายละเอียดอาการเสียเพิ่มเติมด้านล่าง
                  </p>
                </div>
              );
            })()}
            <div className="flex gap-2">
              <Input
                value={equipItemInput}
                onChange={(e) => setEquipItemInput(e.target.value)}
                placeholder={
                  equipModal.type === 'equipments'
                    ? 'เช่น ไมค์ลอย 2 ตัว'
                    : 'เช่น โปรเจคเตอร์ภาพไม่ชัด'
                }
                className="rounded-xl bg-white"
              />
              <Button
                type="button"
                onClick={() => {
                  if (!equipItemInput.trim()) return;
                  setEquipModal((p) => ({
                    ...p,
                    items: [...p.items, equipItemInput.trim()],
                  }));
                  setEquipItemInput('');
                }}
                className="rounded-full bg-[#84B59F] hover:bg-[#6E9F89] text-white shrink-0"
              >
                <Plus className="w-4 h-4 mr-1" /> เพิ่ม
              </Button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2">
              {equipModal.items.length === 0 ? (
                <p className="text-center py-6 text-xs text-[#8C7A6E]">ยังไม่มีรายการ</p>
              ) : (
                equipModal.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#F0E2D3]"
                  >
                    {editingIndex === idx ? (
                      <div className="flex-1 flex gap-1.5">
                        <Input
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="h-8 text-xs rounded-lg"
                        />
                        <Button
                          size="sm"
                          onClick={() => {
                            if (!editingText.trim()) return;
                            setEquipModal((p) => ({
                              ...p,
                              items: p.items.map((v, i) => (i === idx ? editingText.trim() : v)),
                            }));
                            setEditingIndex(null);
                          }}
                          className="h-8 rounded-full bg-[#84B59F] text-white text-xs"
                        >
                          ตกลง
                        </Button>
                      </div>
                    ) : (
                      <>
                        <span className="text-xs text-[#4A403A]">{item}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingIndex(idx);
                              setEditingText(item);
                            }}
                            className="h-7 w-7 p-0 rounded-full text-[#6D5D53]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setEquipModal((p) => ({
                                ...p,
                                items: p.items.filter((_, i) => i !== idx),
                              }))
                            }
                            className="h-7 w-7 p-0 rounded-full text-red-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="ghost"
              onClick={() => setEquipModal((p) => ({ ...p, open: false }))}
              className="rounded-full"
            >
              ปิด
            </Button>
            <Button
              onClick={saveEquipList}
              className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
            >
              <Save className="w-4 h-4 mr-1.5" /> บันทึกข้อมูลทั้งหมด
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 6. Dialog ยืนยันกลาง */}
      <Dialog
        open={Boolean(editRoomDetail)}
        onOpenChange={(open) => !open && setEditRoomDetail(null)}
      >
        <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#4A403A]">
              แก้ไขรายละเอียดห้องประชุม
            </DialogTitle>
            <DialogDescription className="text-xs text-[#8C7A6E]">
              แก้ไขข้อมูลพื้นฐานของห้องประชุม ({editRoomDetail?.roomName})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveRoomDetail} className="space-y-3.5 py-2">
            <div>
              <Label className="text-xs text-[#6D5D53]">เลขห้อง *</Label>
              <Input
                required
                value={editRoomForm.roomNumber}
                onChange={(e) => setEditRoomForm({ ...editRoomForm, roomNumber: e.target.value })}
                placeholder="เช่น 5102"
                className="rounded-xl mt-1 bg-white"
              />
            </div>

            <div>
              <Label className="text-xs text-[#6D5D53]">ชื่อห้องประชุม *</Label>
              <Input
                required
                value={editRoomForm.roomName}
                onChange={(e) => setEditRoomForm({ ...editRoomForm, roomName: e.target.value })}
                placeholder="เช่น ห้องประชุม 5102 ชั้น 1"
                className="rounded-xl mt-1 bg-white"
              />
            </div>

            <div>
              <Label className="text-xs text-[#6D5D53]">อาคาร *</Label>
              <Input
                required
                value={editRoomForm.buildingName}
                onChange={(e) =>
                  setEditRoomForm({ ...editRoomForm, buildingName: e.target.value })
                }
                placeholder="เช่น อาคารเวชวิชาคาร"
                className="rounded-xl mt-1 bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-[#6D5D53]">ชั้น *</Label>
                <Input
                  required
                  value={editRoomForm.floor}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, floor: e.target.value })}
                  placeholder="เช่น 1"
                  className="rounded-xl mt-1 bg-white"
                />
              </div>

              <div>
                <Label className="text-xs text-[#6D5D53]">ความจุ (คน) *</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={editRoomForm.capacity}
                  onChange={(e) =>
                    setEditRoomForm({
                      ...editRoomForm,
                      capacity: Number(e.target.value),
                    })
                  }
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditRoomDetail(null)}
                className="rounded-full"
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={savingRoomDetail}
                className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
              >
                {savingRoomDetail ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editMemberTarget)}
        onOpenChange={(open) => !open && setEditMemberTarget(null)}
      >
        <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-md">
          <DialogHeader>
            <DialogTitle>แก้ไขข้อมูลสมาชิก</DialogTitle>
            <DialogDescription>
              ปรับปรุงข้อมูลส่วนตัว เบอร์โทรศัพท์ หรือสิทธิ์การใช้งานของสมาชิก
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEditMember} className="space-y-3 py-1">
            <div>
              <Label className="text-xs text-[#6D5D53]">อีเมลผู้ใช้งาน (ไม่สามารถแก้ไขได้)</Label>
              <Input
                disabled
                value={editMemberTarget?.email || ''}
                className="rounded-xl mt-1 bg-[#F7F3EE] text-[#8C7A6E]"
              />
            </div>

            <div>
              <Label className="text-xs text-[#6D5D53]">ชื่อ-นามสกุล *</Label>
              <Input
                required
                value={editMemberForm.fullName}
                onChange={(e) => setEditMemberForm((p) => ({ ...p, fullName: e.target.value }))}
                className="rounded-xl mt-1 bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs text-[#6D5D53]">หน่วยงาน / สาขา *</Label>
                <Input
                  required
                  value={editMemberForm.department}
                  onChange={(e) => setEditMemberForm((p) => ({ ...p, department: e.target.value }))}
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-xs text-[#6D5D53]">คณะ / สังกัด *</Label>
                <Input
                  required
                  value={editMemberForm.faculty}
                  onChange={(e) => setEditMemberForm((p) => ({ ...p, faculty: e.target.value }))}
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs text-[#6D5D53]">เบอร์โทรศัพท์ *</Label>
                <Input
                  required
                  value={editMemberForm.tel}
                  onChange={(e) => setEditMemberForm((p) => ({ ...p, tel: e.target.value }))}
                  className="rounded-xl mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-xs text-[#6D5D53]">สิทธิ์การใช้งาน *</Label>
                <Select
                  value={editMemberForm.role}
                  onValueChange={(val) => {
                    if (val) setEditMemberForm((p) => ({ ...p, role: val as 'USER' | 'ADMIN' }));
                  }}
                >
                  <SelectTrigger className="rounded-xl mt-1 bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USER">USER (ผู้ใช้งานทั่วไป)</SelectItem>
                    <SelectItem value="ADMIN">ADMIN (ผู้ดูแลระบบ)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="pt-3 gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditMemberTarget(null)}
                className="rounded-full"
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
              >
                <Save className="w-4 h-4 mr-1.5" /> บันทึกการแก้ไข
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmState.open}
        onOpenChange={(open) => setConfirmState((p) => ({ ...p, open }))}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        variant={confirmState.variant}
        loading={actionLoading}
        onConfirm={async () => {
          try {
            await confirmState.onConfirm();
          } finally {
            setConfirmState((prev) => ({ ...prev, open: false }));
            setActionLoading(false);
          }
        }}
      />

      <RoomEquipmentsDialog
        room={eqDialogRoom}
        open={Boolean(eqDialogRoom)}
        onClose={() => setEqDialogRoom(null)}
        onUpdated={() => setRefreshKey((k) => k + 1)}
      />

      <AddEquipmentDialog
        open={addEqOpen}
        onClose={() => setAddEqOpen(false)}
        rooms={rooms}
        onCreated={() => setRefreshKey((k) => k + 1)}
      />

    </div>
  );
}