'use client';

import { useState, useEffect, useRef } from 'react';
import {
  addDays,
  addMonths,
  endOfDay,
  format,
  getDate,
  getDay,
  getDaysInMonth,
  isAfter,
  isBefore,
  isSameDay,
  startOfDay,
  startOfMonth,
  subMonths,
} from 'date-fns';
import { th } from 'date-fns/locale';
import { checkNonWorkingDay, HolidayItem, toDateKey } from '@/lib/holidays';
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
} from 'lucide-react';

interface BookedSlot {
  startTime: string;
  endTime: string;
  subject?: string;
}

interface BookingDateTimePickerProps {
  bookingDate: string;
  onChangeDate: (dateStr: string) => void;
  startHour: string;
  onChangeStartHour: (hour: string) => void;
  endHour: string;
  onChangeEndHour: (hour: string) => void;
  holidays: HolidayItem[];
  bookedSlots?: BookedSlot[];
}

const WEEKDAY_HEADERS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const TIME_FORMAT_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseDateKey(dateStr: string): Date | null {
  if (!dateStr || dateStr.length < 10) return null;
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toMinutes(timeStr: string): number {
  if (!TIME_FORMAT_REGEX.test(timeStr)) return NaN;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function sanitizeTimeTyping(raw: string): string {
  const cleaned = raw.replace(/\./g, ':').replace(/[^0-9:]/g, '').slice(0, 5);
  // เติม 0 ด้านหน้าให้อัตโนมัติเมื่อพิมพ์รูปแบบ H:mm เช่น 9:30 -> 09:30
  if (/^([0-9]):([0-5][0-9])$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned;
}

function normalizeTimeOnBlur(raw: string): string {
  const trimmed = raw.trim().replace(/\./g, ':');
  if (!trimmed) return '';
  if (/^\d{1,2}$/.test(trimmed)) {
    const h = Math.min(23, Math.max(0, Number(trimmed)));
    return `${String(h).padStart(2, '0')}:00`;
  }
  const match = trimmed.match(/^(\d{1,2}):(\d{1,2})$/);
  if (match) {
    const h = Math.min(23, Math.max(0, Number(match[1])));
    const m = Math.min(59, Math.max(0, Number(match[2])));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return trimmed;
}

function formatThaiFullDate(dateObj: Date): string {
  const base = format(dateObj, 'EEEEที่ d MMMM', { locale: th });
  return `${base} ${dateObj.getFullYear() + 543}`;
}

export function BookingDateTimePicker({
  bookingDate,
  onChangeDate,
  startHour,
  onChangeStartHour,
  endHour,
  onChangeEndHour,
  holidays,
  bookedSlots = [],
}: BookingDateTimePickerProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [today, setToday] = useState<Date | null>(null);
  const [viewMonth, setViewMonth] = useState<Date | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // อ่านวันที่ปัจจุบันฝั่ง Client เพื่อป้องกัน Hydration / Prerender Error ของ Next.js 16
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const now = new Date();
      setToday(now);
      setViewMonth(startOfMonth(now));
    });
    return () => {
      active = false;
    };
  }, []);

  // ปิดปฏิทินป๊อปอัปเมื่อคลิกพื้นที่ด้านนอก
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedDateObj = parseDateKey(bookingDate);
  const maxDateLimit = today ? endOfDay(addMonths(today, 3)) : null;

  const isTodayAvailable = today ? !checkNonWorkingDay(today, holidays).isBlocked : false;

  // คำนวณ "วันถัดไป" จากวันที่เลือกอยู่ปัจจุบัน (ข้ามเสาร์-อาทิตย์ และวันหยุดราชการ/วันหยุดพิเศษของแอดมิน)
  const nextStepDate = (() => {
    if (!today) return null;
    const baseDate =
      selectedDateObj && !isBefore(startOfDay(selectedDateObj), startOfDay(today))
        ? selectedDateObj
        : today;

    for (let i = 1; i <= 95; i++) {
      const candidate = addDays(baseDate, i);
      if (maxDateLimit && isAfter(startOfDay(candidate), maxDateLimit)) {
        return null;
      }
      if (!checkNonWorkingDay(candidate, holidays).isBlocked) {
        return candidate;
      }
    }
    return null;
  })();

  // ตรวจสอบช่วงเวลาที่ไม่ว่างในวันที่เลือก
  const dayBusyRanges = bookingDate
    ? bookedSlots
        .filter((b) => toDateKey(new Date(b.startTime)) === bookingDate)
        .map((b) => {
          const s = new Date(b.startTime);
          const e = new Date(b.endTime);
          return {
            startMins: s.getHours() * 60 + s.getMinutes(),
            endMins: e.getHours() * 60 + e.getMinutes(),
            label: `${format(s, 'HH:mm')}-${format(e, 'HH:mm')}`,
          };
        })
    : [];

  const isRangeOverlappingBusy = (startStr: string, endStr: string) => {
    const s = toMinutes(startStr);
    const e = toMinutes(endStr);
    if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return false;
    return dayBusyRanges.some((r) => s < r.endMins && e > r.startMins);
  };

  // คำนวณระยะเวลาการจองรวม
  const startMins = toMinutes(startHour);
  const endMins = toMinutes(endHour);
  const durationMins = endMins - startMins;
  const hasOverlap = isRangeOverlappingBusy(startHour, endHour);
  const isOutsideWorkingHours =
    (!Number.isNaN(startMins) && (startMins < 9 * 60 || startMins > 16 * 60)) ||
    (!Number.isNaN(endMins) && (endMins < 9 * 60 || endMins > 16 * 60));

  const durationText = (() => {
    if (Number.isNaN(startMins) || Number.isNaN(endMins)) {
      return 'กรุณากรอกเวลาให้ถูกต้อง (เช่น 09:00)';
    }
    if (durationMins <= 0) return 'กรุณากรอกเวลาสิ้นสุดให้มากกว่าเวลาเริ่มต้น';
    const hrs = Math.floor(durationMins / 60);
    const mins = durationMins % 60;
    if (hrs > 0 && mins > 0) return `${hrs} ชั่วโมง ${mins} นาที`;
    if (hrs > 0) return `${hrs} ชั่วโมง`;
    return `${mins} นาที`;
  })();

  // สร้างตารางวันในเดือนที่กำลังเปิดดู
  const activeMonth = viewMonth || selectedDateObj || new Date(2026, 0, 1);
  const firstDayOfMonth = startOfMonth(activeMonth);
  const leadingEmptyDays = getDay(firstDayOfMonth);
  const totalDays = getDaysInMonth(activeMonth);

  const canGoPrevMonth =
    today && viewMonth ? isAfter(startOfMonth(viewMonth), startOfMonth(today)) : true;
  const canGoNextMonth =
    maxDateLimit && viewMonth
      ? isBefore(startOfMonth(viewMonth), startOfMonth(maxDateLimit))
      : true;

  return (
    <div
      ref={containerRef}
      className="space-y-4 rounded-2xl border border-[#F0E2D3] bg-[#FDF8F3]/80 p-4"
    >
      {/* ส่วนที่ 1: ปุ่มเลือกวันที่จองแบบปฏิทินภาษาไทย */}
      <div className="space-y-2 relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#4A403A] flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-[#F08A5D]" />
            วันที่ต้องการจอง *
          </span>

          {/* ปุ่มลัดเลือกวันด่วน */}
          <div className="flex flex-wrap gap-1.5">
            {today && isTodayAvailable && (
              <button
                type="button"
                onClick={() => {
                  onChangeDate(toDateKey(today));
                  setViewMonth(startOfMonth(today));
                  setCalendarOpen(false);
                }}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  bookingDate === toDateKey(today)
                    ? 'bg-[#F08A5D] text-white'
                    : 'bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7]'
                }`}
              >
                วันนี้
              </button>
            )}
            {nextStepDate && (
              <button
                type="button"
                onClick={() => {
                  onChangeDate(toDateKey(nextStepDate));
                  setViewMonth(startOfMonth(nextStepDate));
                  setCalendarOpen(false);
                }}
                title={`เลื่อนไปวันที่ ${formatThaiFullDate(nextStepDate)}`}
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors bg-white text-[#6D5D53] border border-[#EBDCCB] hover:bg-[#FDF3E7] active:bg-[#F08A5D] active:text-white"
              >
                วันถัดไป
              </button>
            )}
          </div>
        </div>

        {/* ปุ่มหลักสำหรับกดเปิดปฏิทิน */}
        <button
          type="button"
          onClick={() => {
            if (!calendarOpen && selectedDateObj) {
              setViewMonth(startOfMonth(selectedDateObj));
            }
            setCalendarOpen((prev) => !prev);
          }}
          className={`w-full flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm transition-all bg-white ${
            calendarOpen
              ? 'border-[#F08A5D] ring-2 ring-[#F08A5D]/20'
              : 'border-[#EBDCCB] hover:border-[#F08A5D]/70'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FDF3E7] text-[#F08A5D]">
              <CalendarDays className="w-4 h-4" />
            </span>
            {selectedDateObj ? (
              <span className="font-semibold text-[#4A403A]">
                {formatThaiFullDate(selectedDateObj)}
              </span>
            ) : (
              <span className="text-[#8C7A6E]">คลิกเพื่อเลือกวันที่จากปฏิทิน...</span>
            )}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#8C7A6E] transition-transform ${
              calendarOpen ? 'rotate-180 text-[#F08A5D]' : ''
            }`}
          />
        </button>

        {/* กล่องปฏิทินป๊อปอัป (Mini Calendar) */}
        {calendarOpen && (
          <div className="mt-2 rounded-2xl border border-[#EBDCCB] bg-white p-4 shadow-lg animate-in fade-in zoom-in-95 duration-150">
            {/* ส่วนหัวเดือนและปุ่มเลื่อนเดือน */}
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                disabled={!canGoPrevMonth}
                onClick={() => setViewMonth(subMonths(activeMonth, 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#FDF3E7] text-[#5C4E45] disabled:opacity-30 disabled:pointer-events-none"
                aria-label="เดือนก่อนหน้า"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="text-sm font-bold text-[#4A403A]">
                {format(activeMonth, 'MMMM', { locale: th })} {activeMonth.getFullYear() + 543}
              </div>

              <button
                type="button"
                disabled={!canGoNextMonth}
                onClick={() => setViewMonth(addMonths(activeMonth, 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#FDF3E7] text-[#5C4E45] disabled:opacity-30 disabled:pointer-events-none"
                aria-label="เดือนถัดไป"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* ชื่อวันในสัปดาห์ */}
            <div className="grid grid-cols-7 gap-1 text-center mb-1">
              {WEEKDAY_HEADERS.map((dayName, i) => (
                <div
                  key={dayName}
                  className={`text-[11px] font-semibold py-1 ${
                    i === 0 || i === 6 ? 'text-[#D96B3E]/70' : 'text-[#8C7A6E]'
                  }`}
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* ตารางวันที่ */}
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: leadingEmptyDays }).map((_, i) => (
                <div key={`empty-${i}`} className="h-9" />
              ))}

              {Array.from({ length: totalDays }).map((_, idx) => {
                const dayNum = idx + 1;
                const cellDate = new Date(
                  activeMonth.getFullYear(),
                  activeMonth.getMonth(),
                  dayNum
                );
                const cellKey = toDateKey(cellDate);
                const isSelected = bookingDate === cellKey;
                const isTodayCell = today ? isSameDay(cellDate, today) : false;

                const isPast = today
                  ? isBefore(startOfDay(cellDate), startOfDay(today))
                  : false;
                const isBeyond = maxDateLimit
                  ? isAfter(startOfDay(cellDate), maxDateLimit)
                  : false;
                const nonWork = checkNonWorkingDay(cellDate, holidays);
                const disabled = isPast || isBeyond || nonWork.isBlocked;

                let tooltip = formatThaiFullDate(cellDate);
                if (nonWork.isBlocked) tooltip = nonWork.reason;
                else if (isPast) tooltip = 'ไม่สามารถจองย้อนหลังได้';
                else if (isBeyond) tooltip = 'จองล่วงหน้าได้ไม่เกิน 3 เดือน';

                return (
                  <button
                    key={cellKey}
                    type="button"
                    disabled={disabled}
                    title={tooltip}
                    onClick={() => {
                      onChangeDate(cellKey);
                      setCalendarOpen(false);
                    }}
                    className={`h-9 rounded-xl text-xs font-medium transition-all flex items-center justify-center relative ${
                      isSelected
                        ? 'bg-[#F08A5D] text-white font-bold shadow-sm'
                        : disabled
                        ? nonWork.isBlocked && !isPast && !isBeyond
                          ? 'bg-[#FFF3F0] text-[#C98A7E] line-through cursor-not-allowed'
                          : 'text-[#C4B7AD] cursor-not-allowed'
                        : isTodayCell
                        ? 'bg-[#FDF3E7] text-[#D96B3E] font-bold ring-1 ring-[#F08A5D] hover:bg-[#F08A5D] hover:text-white'
                        : 'text-[#4A403A] hover:bg-[#FDF3E7]'
                    }`}
                  >
                    {getDate(cellDate)}
                  </button>
                );
              })}
            </div>

            {/* คำอธิบายสัญลักษณ์สีใต้ปฏิทิน */}
            <div className="mt-3 pt-2.5 border-t border-[#F3EAE0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8C7A6E]">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#F08A5D]" />
                วันที่เลือก
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#FFF3F0] border border-[#E6B8AF]" />
                เสาร์-อาทิตย์ / วันหยุด (งดจอง)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ส่วนที่ 2: ปุ่มลัดช่วงเวลายอดนิยม + ช่องพิมพ์เวลาเริ่มต้น-สิ้นสุดเอง */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#4A403A] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#84B59F]" />
            ช่วงเวลาใช้งาน (09:00 – 16:00 น.) *
          </span>

          {/* ปุ่มลัดช่วงเวลายอดนิยม */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'ช่วงเช้า 09:00-12:00', start: '09:00', end: '12:00' },
              { label: 'ช่วงบ่าย 13:00-16:00', start: '13:00', end: '16:00' },
              { label: 'ทั้งวัน 09:00-16:00', start: '09:00', end: '16:00' },
            ].map((preset) => {
              const isActive = startHour === preset.start && endHour === preset.end;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    onChangeStartHour(preset.start);
                    onChangeEndHour(preset.end);
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors flex items-center gap-1 ${
                    isActive
                      ? 'bg-[#84B59F] text-white'
                      : 'bg-white text-[#5C4E45] border border-[#EBDCCB] hover:bg-[#F3F9F6]'
                  }`}
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* แจ้งเตือนช่วงเวลาที่มีผู้จองแล้วในวันนี้ (ถ้ามี) */}
        {dayBusyRanges.length > 0 && (
          <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-1.5 text-[11px] text-[#92400E]">
            <strong>ช่วงเวลาที่ห้องนี้ถูกจองแล้วในวันที่เลือก:</strong>{' '}
            {dayBusyRanges.map((r) => `${r.label} น.`).join(', ')}
          </div>
        )}

        {/* ช่องพิมพ์เวลา: เริ่มจองเวลา - สิ้นสุดเวลาจอง */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <div>
            <label
              htmlFor="booking-start-time"
              className="text-[11px] font-medium text-[#6D5D53] block mb-1"
            >
              เริ่มจองเวลา
            </label>
            <input
              id="booking-start-time"
              type="text"
              inputMode="numeric"
              maxLength={5}
              placeholder="09:00"
              value={startHour}
              onChange={(e) => onChangeStartHour(sanitizeTimeTyping(e.target.value))}
              onBlur={(e) => onChangeStartHour(normalizeTimeOnBlur(e.target.value))}
              className={`w-full rounded-xl border bg-white px-3 py-2 text-center text-sm font-semibold text-[#4A403A] outline-none transition-all ${
                hasOverlap
                  ? 'border-[#E76F51] bg-[#FFF5F2] focus:ring-2 focus:ring-[#E76F51]/20'
                  : 'border-[#EBDCCB] focus:border-[#F08A5D] focus:ring-2 focus:ring-[#F08A5D]/20'
              }`}
            />
          </div>

          <span className="pb-2 text-sm font-bold text-[#8C7A6E]">-</span>

          <div>
            <label
              htmlFor="booking-end-time"
              className="text-[11px] font-medium text-[#6D5D53] block mb-1"
            >
              สิ้นสุดเวลาจอง
            </label>
            <input
              id="booking-end-time"
              type="text"
              inputMode="numeric"
              maxLength={5}
              placeholder="12:00"
              value={endHour}
              onChange={(e) => onChangeEndHour(sanitizeTimeTyping(e.target.value))}
              onBlur={(e) => onChangeEndHour(normalizeTimeOnBlur(e.target.value))}
              className={`w-full rounded-xl border bg-white px-3 py-2 text-center text-sm font-semibold text-[#4A403A] outline-none transition-all ${
                hasOverlap
                  ? 'border-[#E76F51] bg-[#FFF5F2] focus:ring-2 focus:ring-[#E76F51]/20'
                  : 'border-[#EBDCCB] focus:border-[#84B59F] focus:ring-2 focus:ring-[#84B59F]/20'
              }`}
            />
          </div>
        </div>

        <p className="text-[11px] text-[#8C7A6E]">
          พิมพ์เวลาในรูปแบบ 24 ชั่วโมง เช่น <span className="font-medium text-[#5C4E45]">09:30</span> หรือ{' '}
          <span className="font-medium text-[#5C4E45]">14:15</span>
        </p>

        {hasOverlap && (
          <p className="text-[11px] font-medium text-[#E76F51]">
            ช่วงเวลานี้ทับซ้อนกับการจองอื่นในวันที่เลือก
          </p>
        )}

        {isOutsideWorkingHours && (
          <p className="text-[11px] font-medium text-[#D97706]">
            เวลาทำการปกติคือ 09:00 – 16:00 น.
          </p>
        )}

        {/* แถบสรุปวันและเวลาที่เลือก */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-[#EBDCCB] px-3.5 py-2 text-xs">
          <span className="text-[#6D5D53]">
            ช่วงเวลาที่เลือก:{' '}
            <strong className="text-[#4A403A]">
              {startHour || '--:--'} – {endHour || '--:--'} น.
            </strong>
          </span>
          <span
            className={`font-semibold ${
              durationMins > 0 ? 'text-[#3B6E57]' : 'text-[#E76F51]'
            }`}
          >
            ({durationText})
          </span>
        </div>
      </div>
    </div>
  );
}