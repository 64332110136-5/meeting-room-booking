'use client';

import { useState, useEffect, useRef } from 'react';
import {
  addMonths,
  format,
  getDate,
  getDay,
  getDaysInMonth,
  isSameDay,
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
  X,
} from 'lucide-react';

interface ThaiDatePickerProps {
  value: string;
  onChange: (dateStr: string) => void;
  holidays?: HolidayItem[];
  placeholder?: string;
  allowClear?: boolean;
  disableWeekends?: boolean;
}

const WEEKDAY_HEADERS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

function parseDateKey(dateStr: string): Date | null {
  if (!dateStr || dateStr.length < 10) return null;
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function formatThaiFullDate(dateObj: Date): string {
  const base = format(dateObj, 'EEEEที่ d MMMM', { locale: th });
  return `${base} ${dateObj.getFullYear() + 543}`;
}

export function ThaiDatePicker({
  value,
  onChange,
  holidays = [],
  placeholder = 'คลิกเพื่อเลือกวันที่จากปฏิทิน...',
  allowClear = false,
  disableWeekends = false,
}: ThaiDatePickerProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [today, setToday] = useState<Date | null>(null);
  const [viewMonth, setViewMonth] = useState<Date | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const now = new Date();
      setToday(now);
      const initial = parseDateKey(value) || now;
      setViewMonth(startOfMonth(initial));
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedDateObj = parseDateKey(value);
  const activeMonth = viewMonth || selectedDateObj || new Date(2026, 0, 1);
  const firstDayOfMonth = startOfMonth(activeMonth);
  const leadingEmptyDays = getDay(firstDayOfMonth);
  const totalDays = getDaysInMonth(activeMonth);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* ปุ่มการ์ดปฏิทินฉีก */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          if (!calendarOpen && selectedDateObj) {
            setViewMonth(startOfMonth(selectedDateObj));
          }
          setCalendarOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setCalendarOpen((prev) => !prev);
          }
        }}
        className={`w-full flex items-center justify-between rounded-2xl border px-3 py-2 text-left text-sm transition-all bg-[#FFFDF9] cursor-pointer select-none ${
          calendarOpen
            ? 'border-[#F08A5D] ring-2 ring-[#F08A5D]/20 bg-white'
            : 'border-[#EBDCCB] hover:border-[#F08A5D]/70'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          {selectedDateObj ? (
            <span className="flex flex-col items-center justify-center w-9 h-9 rounded-xl border border-[#F08A5D]/30 overflow-hidden shrink-0 bg-white shadow-2xs">
              <span className="w-full text-center bg-[#F08A5D] text-white text-[9px] font-bold leading-tight py-0.5">
                {format(selectedDateObj, 'MMM', { locale: th })}
              </span>
              <span className="text-xs font-extrabold text-[#4A403A] leading-tight py-0.5">
                {getDate(selectedDateObj)}
              </span>
            </span>
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF3E7] text-[#F08A5D] shrink-0">
              <CalendarDays className="w-4 h-4" />
            </span>
          )}

          {selectedDateObj ? (
            <span className="font-semibold text-[#4A403A] truncate">
              {formatThaiFullDate(selectedDateObj)}
            </span>
          ) : (
            <span className="text-[#8C7A6E] truncate">{placeholder}</span>
          )}
        </span>

        <span className="flex items-center gap-1 shrink-0 ml-2">
          {allowClear && value && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              title="ล้างวันที่"
              className="p-1 rounded-full text-[#8C7A6E] hover:bg-[#FDF3E7] hover:text-[#D96B3E]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[#8C7A6E] transition-transform ${
              calendarOpen ? 'rotate-180 text-[#F08A5D]' : ''
            }`}
          />
        </span>
      </div>

      {/* ปฏิทินลอยตัว (Floating Popover) */}
      {calendarOpen && (
        <div className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#EBDCCB] bg-white p-4 shadow-xl animate-in fade-in zoom-in-95 duration-150">
          {/* ส่วนหัวเดือนและปุ่มเลื่อนเดือน */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewMonth(subMonths(activeMonth, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#FDF3E7] text-[#5C4E45]"
              aria-label="เดือนก่อนหน้า"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="text-sm font-bold text-[#4A403A]">
              {format(activeMonth, 'MMMM', { locale: th })} {activeMonth.getFullYear() + 543}
            </div>

            <button
              type="button"
              onClick={() => setViewMonth(addMonths(activeMonth, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#FDF3E7] text-[#5C4E45]"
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
              const isSelected = value === cellKey;
              const isTodayCell = today ? isSameDay(cellDate, today) : false;
              const nonWork = checkNonWorkingDay(cellDate, holidays);
              const isWeekend = cellDate.getDay() === 0 || cellDate.getDay() === 6;
              const disabled = disableWeekends && isWeekend;

              let tooltip = formatThaiFullDate(cellDate);
              if (nonWork.isBlocked) {
                tooltip = `${formatThaiFullDate(cellDate)} (${nonWork.reason})`;
              }

              return (
                <button
                  key={cellKey}
                  type="button"
                  disabled={disabled}
                  title={tooltip}
                  onClick={() => {
                    onChange(cellKey);
                    setCalendarOpen(false);
                  }}
                  className={`h-9 rounded-xl text-xs font-medium transition-all flex items-center justify-center ${
                    isSelected
                      ? 'bg-[#F08A5D] text-white font-bold shadow-sm'
                      : disabled
                      ? 'bg-[#FFF3F0] text-[#C98A7E] line-through cursor-not-allowed'
                      : isTodayCell
                      ? 'bg-[#FDF3E7] text-[#D96B3E] font-bold ring-1 ring-[#F08A5D] hover:bg-[#F08A5D] hover:text-white'
                      : nonWork.isBlocked
                      ? 'bg-[#FFF3F0]/70 text-[#C98A7E] hover:bg-[#FDF3E7]'
                      : 'text-[#4A403A] hover:bg-[#FDF3E7]'
                  }`}
                >
                  {getDate(cellDate)}
                </button>
              );
            })}
          </div>

          {/* แถบด้านล่างปฏิทิน */}
          <div className="mt-3 pt-2.5 border-t border-[#F3EAE0] flex items-center justify-between gap-2 text-[11px] text-[#8C7A6E]">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#F08A5D]" />
              วันที่เลือก
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#FFF3F0] border border-[#E6B8AF] ml-2" />
              วันหยุด
            </span>

            {today && (
              <button
                type="button"
                onClick={() => {
                  const todayKey = toDateKey(today);
                  if (!disableWeekends || (today.getDay() !== 0 && today.getDay() !== 6)) {
                    onChange(todayKey);
                    setViewMonth(startOfMonth(today));
                    setCalendarOpen(false);
                  }
                }}
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-[#FDF3E7] text-[#D96B3E] hover:bg-[#F08A5D] hover:text-white transition-colors"
              >
                วันนี้
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}