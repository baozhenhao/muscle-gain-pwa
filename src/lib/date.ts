export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateStr(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayStr(now: Date = new Date()): string {
  return toLocalDateStr(now);
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return toLocalDateStr(d);
}

export function diffDays(startDateStr: string, endDateStr: string): number {
  const start = parseLocalDate(startDateStr).getTime();
  const end = parseLocalDate(endDateStr).getTime();
  return Math.round((end - start) / 86_400_000);
}

export function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}/${d}`;
}

export function formatDisplayDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const today = getTodayStr();
  const prefix = dateStr === today ? '今天 · ' : dateStr === addDays(today, -1) ? '昨天 · ' : '';
  return `${prefix}${d.getMonth() + 1}月${d.getDate()}日 ${weekDays[d.getDay()]}`;
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
