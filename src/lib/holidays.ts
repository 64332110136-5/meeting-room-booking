export interface HolidayItem {
  id: string;
  date: string; // รูปแบบ YYYY-MM-DD
  name: string;
}

/**
 * แปลง Date หรือ String เป็นรูปแบบ YYYY-MM-DD ตามเวลาท้องถิ่น
 */
export function toDateKey(dateInput: Date | string): string {
  if (typeof dateInput === 'string') {
    return dateInput.slice(0, 10);
  }
  const y = dateInput.getFullYear();
  const m = String(dateInput.getMonth() + 1).padStart(2, '0');
  const d = String(dateInput.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * ตรวจสอบว่าเป็นวันเสาร์ (6) หรือวันอาทิตย์ (0) หรือไม่ (ทำงานอัตโนมัติทุกปี)
 */
export function isWeekendDay(dateInput: Date | string): {
  isWeekend: boolean;
  dayName: string;
} {
  let dateObj: Date;
  if (typeof dateInput === 'string') {
    const dateStr = dateInput.slice(0, 10);
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return { isWeekend: false, dayName: '' };
    dateObj = new Date(y, m - 1, d);
  } else {
    dateObj = dateInput;
  }

  const dayOfWeek = dateObj.getDay();
  if (dayOfWeek === 0) return { isWeekend: true, dayName: 'วันอาทิตย์' };
  if (dayOfWeek === 6) return { isWeekend: true, dayName: 'วันเสาร์' };
  return { isWeekend: false, dayName: '' };
}

/**
 * ตรวจสอบวันเสาร์-อาทิตย์ และวันหยุดที่แอดมินกำหนดไว้ในระบบ
 */
export function checkNonWorkingDay(
  dateInput: Date | string,
  holidays: HolidayItem[] = []
): {
  isBlocked: boolean;
  reason: string;
} {
  const weekendCheck = isWeekendDay(dateInput);
  if (weekendCheck.isWeekend) {
    return {
      isBlocked: true,
      reason: `ไม่สามารถจองห้องประชุมใน${weekendCheck.dayName}ได้ (เปิดให้บริการเฉพาะวันจันทร์ - วันศุกร์ ในเวลาราชการ)`,
    };
  }

  const dateStr = toDateKey(dateInput);
  const matchedHoliday = holidays.find((h) => h.date === dateStr);
  if (matchedHoliday) {
    return {
      isBlocked: true,
      reason: `ไม่สามารถจองในวันหยุดได้ (${matchedHoliday.name})`,
    };
  }

  return { isBlocked: false, reason: '' };
}