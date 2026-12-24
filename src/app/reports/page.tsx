'use client';

import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { th } from 'date-fns/locale';
import ExcelJS from 'exceljs';
import { AuthGuard } from '@/components/AuthGuard';
import { ThaiDatePicker } from '@/components/ThaiDatePicker';
import { HolidayItem } from '@/lib/holidays';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ArrowLeft, FileSpreadsheet, FileText, Printer, RotateCcw, Search } from 'lucide-react';
import Link from 'next/link';

interface RoomOption {
  id: string;
  roomNumber: string;
  roomName: string;
}

interface ReportBooking {
  id: string;
  subject: string;
  projectManager: string;
  tools?: string | null;
  otherDetails?: string | null;
  tel: string;
  startTime: string;
  endTime: string;
  roomId: string;
  status?: string;
  room: RoomOption;
  user: {
    fullName: string;
    department: string;
  };
}

const MONTHS = [
  { value: 'ALL', label: 'ทุกเดือน (All Months)' },
  { value: '01', label: 'มกราคม (January)' },
  { value: '02', label: 'กุมภาพันธ์ (February)' },
  { value: '03', label: 'มีนาคม (March)' },
  { value: '04', label: 'เมษายน (April)' },
  { value: '05', label: 'พฤษภาคม (May)' },
  { value: '06', label: 'มิถุนายน (June)' },
  { value: '07', label: 'กรกฎาคม (July)' },
  { value: '08', label: 'สิงหาคม (August)' },
  { value: '09', label: 'กันยายน (September)' },
  { value: '10', label: 'ตุลาคม (October)' },
  { value: '11', label: 'พฤศจิกายน (November)' },
  { value: '12', label: 'ธันวาคม (December)' },
];

export default function ReportsPage() {
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [allBookings, setAllBookings] = useState<ReportBooking[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentYear, setCurrentYear] = useState<number | null>(null);

  // ตัวกรองรายงาน
  const [selectedRoom, setSelectedRoom] = useState('ALL');
  const [filterDate, setFilterDate] = useState('');
  const [filterMonth, setFilterMonth] = useState('ALL');
  const [filterYear, setFilterYear] = useState('ALL');

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setCurrentYear(new Date().getFullYear());
    });
    return () => {
      active = false;
    };
  }, []);

  // ตั้งค่าวันที่ปัจจุบันและโหลดข้อมูลรายงานเมื่อเปิดหน้าเว็บ
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setFilterDate(format(new Date(), 'yyyy-MM-dd'));
    });

    const loadReportData = async () => {
      const [roomsRes, bookingsRes, holidaysRes] = await Promise.all([
        fetch('/api/rooms'),
        fetch('/api/bookings'),
        fetch('/api/holidays'),
      ]);

      if (!active) return;

      if (roomsRes.ok) {
        setRooms(await roomsRes.json());
      }
      if (bookingsRes.ok) {
        setAllBookings(await bookingsRes.json());
      }
      if (holidaysRes.ok) {
        setHolidays(await holidaysRes.json());
      }
      setLoading(false);
    };

    loadReportData();
    return () => {
      active = false;
    };
  }, []);

  // กรองรายการจองตามเงื่อนไขที่เลือก (แสดงเฉพาะรายการที่ Admin อนุมัติแล้ว)
  const filteredBookings = allBookings.filter((b) => {
    if (b.status && b.status !== 'APPROVED') return false;

    const startObj = new Date(b.startTime);
    const dateStr = format(startObj, 'yyyy-MM-dd');
    const monthStr = format(startObj, 'MM');
    const yearStr = format(startObj, 'yyyy');

    if (selectedRoom !== 'ALL' && b.roomId !== selectedRoom) return false;
    if (filterDate && dateStr !== filterDate) return false;
    if (!filterDate && filterMonth !== 'ALL' && monthStr !== filterMonth) return false;
    if (!filterDate && filterYear !== 'ALL' && yearStr !== filterYear) return false;

    return true;
  });

  const handleReset = () => {
    setSelectedRoom('ALL');
    setFilterDate('');
    setFilterMonth('ALL');
    setFilterYear('ALL');
  };

  // สร้างส่วนต่อท้ายชื่อไฟล์ตามตัวกรองที่เลือก
  const getFileSuffix = () => {
    if (filterDate) {
      return filterDate;
    }
    if (filterMonth !== 'ALL' || filterYear !== 'ALL') {
      const yPart = filterYear !== 'ALL' ? filterYear : 'ทุกปี';
      const mPart = filterMonth !== 'ALL' ? filterMonth : 'ทุกเดือน';
      return `${yPart}-${mPart}`;
    }
    return 'ทั้งหมด';
  };

  // ส่งออกรายงานเป็นไฟล์ Excel (.xlsx) ด้วย ExcelJS
  const handleExportExcel = async () => {
    if (filteredBookings.length === 0) {
      toast.error('ไม่มีรายการข้อมูลสำหรับส่งออกไฟล์ Excel');
      return;
    }

    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('รายงานการใช้ห้องประชุม');

      worksheet.columns = [
        { header: 'ลำดับ', key: 'no', width: 8 },
        { header: 'ห้องประชุม', key: 'roomName', width: 28 },
        { header: 'หัวข้อการประชุม', key: 'subject', width: 35 },
        { header: 'ผู้รับผิดชอบโครงการ', key: 'projectManager', width: 25 },
        { header: 'อุปกรณ์ที่ขอใช้', key: 'tools', width: 22 },
        { header: 'รายละเอียดเพิ่มเติม', key: 'otherDetails', width: 25 },
        { header: 'ผู้จอง', key: 'bookedBy', width: 25 },
        { header: 'หน่วยงาน', key: 'department', width: 25 },
        { header: 'เบอร์โทรศัพท์', key: 'tel', width: 16 },
        { header: 'วันที่', key: 'date', width: 14 },
        { header: 'เวลา', key: 'time', width: 16 },
      ];

      // ตกแต่งแถวหัวตาราง
      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: 'FF4A403A' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFDF3E7' },
      };
      headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
      headerRow.height = 24;

      // เพิ่มข้อมูลแต่ละแถว
      filteredBookings.forEach((item, idx) => {
        const startObj = new Date(item.startTime);
        const endObj = new Date(item.endTime);

        const row = worksheet.addRow({
          no: idx + 1,
          roomName: item.room?.roomName || '-',
          subject: item.subject,
          projectManager: item.projectManager,
          tools: item.tools || '-',
          otherDetails: item.otherDetails || '-',
          bookedBy: item.user?.fullName || '-',
          department: item.user?.department || '-',
          tel: item.tel,
          date: format(startObj, 'dd/MM/yyyy'),
          time: `${format(startObj, 'HH:mm')} - ${format(endObj, 'HH:mm')} น.`,
        });

        row.alignment = { vertical: 'top', wrapText: true };
        row.getCell('no').alignment = { vertical: 'top', horizontal: 'center' };
        row.getCell('date').alignment = { vertical: 'top', horizontal: 'center' };
        row.getCell('time').alignment = { vertical: 'top', horizontal: 'center' };
      });

      // สร้างไฟล์ .xlsx และดาวน์โหลด
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `รายงานการใช้ห้องประชุม_${getFileSuffix()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success('ดาวน์โหลดไฟล์ Excel (.xlsx) เรียบร้อยแล้ว');
    } catch {
      toast.error('เกิดข้อผิดพลาดในการสร้างไฟล์ Excel');
    }
  };

  // ส่งออกรายงานเป็นไฟล์ CSV (.csv) รองรับภาษาไทยใน Excel
  const handleExportCsv = () => {
    if (filteredBookings.length === 0) {
      toast.error('ไม่มีรายการข้อมูลสำหรับส่งออกไฟล์ CSV');
      return;
    }

    try {
      const headers = [
        'ลำดับ',
        'ห้องประชุม',
        'หัวข้อการประชุม',
        'ผู้รับผิดชอบโครงการ',
        'อุปกรณ์ที่ขอใช้',
        'รายละเอียดเพิ่มเติม',
        'ผู้จอง',
        'หน่วยงาน',
        'เบอร์โทรศัพท์',
        'วันที่',
        'เวลา',
      ];

      const escapeCsvCell = (value: string | number) => {
        const str = String(value ?? '');
        return `"${str.replace(/"/g, '""')}"`;
      };

      const rows = filteredBookings.map((item, idx) => {
        const startObj = new Date(item.startTime);
        const endObj = new Date(item.endTime);

        return [
          idx + 1,
          item.room?.roomName || '-',
          item.subject,
          item.projectManager,
          item.tools || '-',
          item.otherDetails || '-',
          item.user?.fullName || '-',
          item.user?.department || '-',
          item.tel,
          format(startObj, 'dd/MM/yyyy'),
          `${format(startObj, 'HH:mm')} - ${format(endObj, 'HH:mm')} น.`,
        ]
          .map(escapeCsvCell)
          .join(',');
      });

      // ใส่ UTF-8 BOM (\uFEFF) เพื่อให้เปิดใน Excel บน Windows แล้วภาษาไทยแสดงผลถูกต้อง
      const csvContent =
        '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `รายงานการใช้ห้องประชุม_${getFileSuffix()}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success('ดาวน์โหลดไฟล์ CSV (.csv) เรียบร้อยแล้ว');
    } catch {
      toast.error('เกิดข้อผิดพลาดในการสร้างไฟล์ CSV');
    }
  };

  const bookingYears = allBookings
    .map((b) => new Date(b.startTime).getFullYear())
    .filter((y) => !Number.isNaN(y));

  const baseYears = currentYear !== null ? [currentYear, currentYear + 1] : [];
  const availableYears = Array.from(new Set([...bookingYears, ...baseYears])).sort(
    (a, b) => a - b
  );

  return (
    <AuthGuard requireAdmin>
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <Link href="/">
            <Button variant="ghost" className="rounded-full text-[#5C4E45] hover:bg-[#FDF3E7]">
              <ArrowLeft className="w-4 h-4 mr-2" /> กลับหน้าปฏิทินจองห้อง
            </Button>
          </Link>
          <h1 className="text-xl font-bold text-[#4A403A]">
            รายงานการใช้ห้องประชุม (Daily & Monthly Report)
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={handleExportExcel}
              className="rounded-full bg-[#4D8B70] hover:bg-[#3B6E57] text-white"
            >
              <FileSpreadsheet className="w-4 h-4 mr-2" /> Export Excel (.xlsx)
            </Button>
            <Button
              onClick={handleExportCsv}
              variant="outline"
              className="rounded-full border-[#84B59F] text-[#3B6E57] hover:bg-[#EFF7F3] bg-white"
            >
              <FileText className="w-4 h-4 mr-2" /> Export CSV (.csv)
            </Button>
            <Button
              onClick={() => window.print()}
              variant="outline"
              className="rounded-full border-[#EBDCCB] text-[#5C4E45] bg-white"
            >
              <Printer className="w-4 h-4 mr-2 text-[#F08A5D]" /> พิมพ์รายงาน
            </Button>
          </div>
        </div>

        {/* กล่องตัวกรองข้อมูล */}
        <Card className="rounded-3xl border-[#F0E2D3] bg-white shadow-sm print:hidden">
          <CardContent className="pt-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <Label className="text-xs text-[#6D5D53]">ห้องประชุม (Meeting Room)</Label>
                <Select
                  value={selectedRoom}
                  onValueChange={(val) => val && setSelectedRoom(val)}
                >
                  <SelectTrigger className="w-full rounded-xl mt-1 bg-[#FFFDF9]">
                    <SelectValue placeholder="ทุกห้องประชุม" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">ทุกห้องประชุม (All Rooms)</SelectItem>
                    {rooms.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.roomName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs text-[#6D5D53]">ดูรายวัน (View by Date)</Label>
                <div className="mt-1 [&_[role=button]]:h-9 [&_[role=button]]:rounded-xl [&_[role=button]]:py-0 [&_[role=button]>span:first-child>span:first-child]:hidden">
                  <ThaiDatePicker
                    value={filterDate}
                    onChange={(val) => {
                      setFilterDate(val);
                      if (val) {
                        setFilterMonth('ALL');
                        setFilterYear('ALL');
                      }
                    }}
                    holidays={holidays}
                    allowClear
                    placeholder="เลือกวันที่..."
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs text-[#6D5D53]">หรือ ดูรายเดือน (Month)</Label>
                <Select
                  value={filterMonth}
                  onValueChange={(val) => {
                    if (!val) return;
                    setFilterMonth(val);
                    if (val !== 'ALL') setFilterDate('');
                  }}
                >
                  <SelectTrigger className="w-full rounded-xl mt-1 bg-[#FFFDF9]">
                    <SelectValue placeholder="เลือกเดือน" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs text-[#6D5D53]">ปี (Year)</Label>
                <Select
                  value={filterYear}
                  onValueChange={(val) => {
                    if (!val) return;
                    setFilterYear(val);
                    if (val !== 'ALL') setFilterDate('');
                  }}
                >
                  <SelectTrigger className="w-full rounded-xl mt-1 bg-[#FFFDF9]">
                    <SelectValue placeholder="เลือกปี" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">ทุกปี (All)</SelectItem>
                    {availableYears.map((year) => (
                      <SelectItem key={year} value={String(year)}>
                        {year} ({year + 543})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                className="h-9 w-full rounded-full border-[#F08A5D]/50 text-[#D96B3E] hover:bg-[#FFF6EE]"
              >
                <RotateCcw className="w-4 h-4 mr-1.5" /> แสดงทั้งหมด (Reset)
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ตารางแสดงรายงาน */}
        <Card className="rounded-3xl border-[#F0E2D3] bg-white overflow-hidden shadow-sm">
          <CardHeader className="bg-[#FDF8F3] border-b border-[#F0E2D3] flex flex-row items-center justify-between">
            <CardTitle className="text-base font-bold text-[#4A403A] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#84B59F]" />
              <span>
                พบข้อมูลการจองทั้งหมด <strong>{filteredBookings.length}</strong> รายการ
                {filterDate &&
                  ` (วันที่ ${format(new Date(`${filterDate}T00:00:00`), 'd MMM yyyy', { locale: th })})`}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF3EB] text-[#6D5D53] text-xs">
                <tr>
                  <th className="p-3.5 text-center w-12">ลำดับ</th>
                  <th className="p-3.5">ห้องประชุม</th>
                  <th className="p-3.5">หัวข้อการประชุม (Subject)</th>
                  <th className="p-3.5">ผู้รับผิดชอบโครงการ</th>
                  <th className="p-3.5">อุปกรณ์ / รายละเอียด</th>
                  <th className="p-3.5">ผู้จอง (Booked by)</th>
                  <th className="p-3.5">เบอร์โทร</th>
                  <th className="p-3.5">วันและเวลา</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EAE0]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-[#8C7A6E]">
                      กำลังโหลดข้อมูลรายงาน...
                    </td>
                  </tr>
                ) : filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-[#8C7A6E]">
                      ไม่พบรายการจองห้องประชุมตามเงื่อนไขที่เลือก
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-[#FFFDF9] align-top">
                      <td className="p-3.5 text-center font-medium text-[#8C7A6E]">{idx + 1}</td>
                      <td className="p-3.5">
                        <Badge className="rounded-full bg-[#84B59F]/20 text-[#3B6E57] border border-[#84B59F]/40 font-medium">
                          {item.room?.roomName}
                        </Badge>
                      </td>
                      <td className="p-3.5 font-semibold text-[#4A403A]">{item.subject}</td>
                      <td className="p-3.5 text-[#5C4E45]">{item.projectManager}</td>
                      <td className="p-3.5 text-xs text-[#6D5D53]">
                        {item.tools || item.otherDetails ? (
                          <>
                            {item.tools && <div>อุปกรณ์: {item.tools}</div>}
                            {item.otherDetails && <div>เพิ่มเติม: {item.otherDetails}</div>}
                          </>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="p-3.5 text-xs text-[#5C4E45]">
                        <div className="font-medium">{item.user?.fullName}</div>
                        <div className="text-[#8C7A6E]">{item.user?.department}</div>
                      </td>
                      <td className="p-3.5 text-xs text-[#5C4E45] whitespace-nowrap">{item.tel}</td>
                      <td className="p-3.5 text-xs text-[#4A403A] whitespace-nowrap">
                        <div className="font-semibold">
                          {format(new Date(item.startTime), 'dd/MM/yyyy')}
                        </div>
                        <div className="text-[#D96B3E]">
                          {format(new Date(item.startTime), 'HH:mm')} -{' '}
                          {format(new Date(item.endTime), 'HH:mm')} น.
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </AuthGuard>
  );
}