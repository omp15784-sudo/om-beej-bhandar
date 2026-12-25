import { RoutineTask, StoreSettings, Transaction } from './types';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthPrefix(): string {
  return getTodayISO().slice(0, 7);
}

/**
 * Logical business day for 3:30 AM – 3:30 AM routine schedule.
 * Times before 03:30 belong to the previous calendar day's schedule.
 */
export function getRoutineTodayISO(): string {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes < 210) {
    const prev = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const y = prev.getFullYear();
    const m = String(prev.getMonth() + 1).padStart(2, '0');
    const d = String(prev.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return getTodayISO();
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('hi-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatDateFull(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('hi-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Convert HH:MM to minutes offset from 03:30 AM (0..1439)
 */
export function toScheduleMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  const raw = h * 60 + m;
  return (raw - 210 + 1440) % 1440;
}

export function sortRoutineTasks(tasks: RoutineTask[]): RoutineTask[] {
  return [...tasks].sort(
    (a, b) => toScheduleMinutes(a.startTime) - toScheduleMinutes(b.startTime)
  );
}

export function getTaskStatus(
  task: RoutineTask,
  dateStr: string,
  completedIds: string[]
): 'done' | 'overdue' | 'active' | 'upcoming' {
  if (completedIds.includes(task.id)) return 'done';
  const routineToday = getRoutineTodayISO();
  if (dateStr > routineToday) return 'upcoming';
  if (dateStr < routineToday) return 'overdue';

  const now = new Date();
  const nowMin = (now.getHours() * 60 + now.getMinutes() - 210 + 1440) % 1440;
  const startMin = toScheduleMinutes(task.startTime);
  const rawEndMin = toScheduleMinutes(task.endTime);
  const endMin = rawEndMin === 0 ? 1440 : rawEndMin;

  if (nowMin >= endMin) return 'overdue';
  if (nowMin >= startMin && nowMin < endMin) return 'active';
  return 'upcoming';
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const clean = sanitizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return clean
    ? `https://wa.me/${clean}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildBillWhatsAppText(
  tx: Transaction,
  settings: StoreSettings
): string {
  const lines: string[] = [
    `*${settings.storeName}*`,
    settings.subtitle ? settings.subtitle : '',
    settings.phone ? `संपर्क: ${settings.phone}` : '',
    `───────────────`,
    tx.type === 'sale' ? `बिल नं.: ${tx.billNo}` : `पेमेंट रसीद: ${tx.billNo}`,
    `तारीख: ${formatDateFull(tx.date)}`,
    `ग्राहक: ${tx.shopName}${tx.village ? ` (${tx.village})` : ''}`,
    `───────────────`,
  ].filter(Boolean);

  if (tx.type === 'sale' && tx.items.length > 0) {
    tx.items.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. ${item.name} (${item.qty} ${item.unit} × ₹${item.rate}) = ${formatINR(item.total)}`
      );
    });
    lines.push(`───────────────`);
    lines.push(`कुल राशि: ${formatINR(tx.subtotal)}`);
    if (tx.discount > 0) lines.push(`छूट: -${formatINR(tx.discount)}`);
    lines.push(`देय बिल: *${formatINR(tx.grandTotal)}*`);
    lines.push(`प्राप्त (${tx.payMode}): ${formatINR(tx.paidAmount)}`);
    lines.push(`बाक़ी (Due): *${formatINR(tx.dueAmount)}*`);
  } else {
    lines.push(`प्राप्त राशि (${tx.payMode}): *${formatINR(tx.paidAmount)}*`);
  }

  if (tx.note) lines.push(`नोट: ${tx.note}`);
  if (settings.upiId && tx.dueAmount > 0) {
    lines.push(`UPI पेमेंट: ${settings.upiId}`);
  }
  lines.push(`───────────────`);
  lines.push(settings.footerNote || 'धन्यवाद!');

  return lines.join('\n');
}

export function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function escapeCSV(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getLast7Days(): string[] {
  const days: string[] = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    days.push(`${y}-${m}-${day}`);
  }
  return days;
}

/**
 * Compress an uploaded image file to a small JPEG data URL (<= ~60 KB)
 * safe for offline localStorage caching and Firestore productPhotos docs.
 */
export async function compressProductImage(
  file: File,
  maxSize = 320,
  maxDataUrlLength = 82000
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('कृपया केवल फोटो फ़ाइल (JPG, PNG, WEBP) चुनें');
  }

  const bitmapUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('फोटो पढ़ने में समस्या आई'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('फोटो लोड नहीं हो सकी'));
    el.src = bitmapUrl;
  });

  let side = maxSize;
  let quality = 0.72;
  let dataUrl = '';

  for (let attempt = 0; attempt < 5; attempt++) {
    const scale = Math.min(1, side / Math.max(img.width, img.height, 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('फोटो प्रोसेस नहीं हो सकी');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= maxDataUrlLength) return dataUrl;
    side = Math.round(side * 0.78);
    quality = Math.max(0.45, quality - 0.1);
  }

  if (dataUrl.length > maxDataUrlLength) {
    throw new Error('फोटो बहुत बड़ी है, कृपया छोटी फोटो चुनें');
  }
  return dataUrl;
}

