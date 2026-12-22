'use client';

/**
 * Compresses an uploaded receipt screenshot on the client so it stays under
 * the server-side validation cap (~400KB) while remaining readable.
 */
export function compressReceiptImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('فقط فایل تصویر (PNG / JPG / WebP) مجاز است.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('فرمت تصویر پشتیبانی نمی‌شود.'));
      img.onload = () => {
        const maxDim = 960;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('پردازش تصویر در مرورگر انجام نشد.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let quality = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 380_000 && quality > 0.4) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 410_000) {
          reject(new Error('حجم تصویر رسید بسیار زیاد است. لطفاً اسکرین‌شات کم‌حجم‌تری انتخاب کنید.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function formatToman(amount: number): string {
  const n = Math.round(Number(amount) || 0);
  return `${n.toLocaleString('fa-IR')} تومان`;
}

export function formatDateFa(ms?: number | null): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function formatDateTimeFa(ms?: number | null): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function monthKeyFromTimestamp(ms: number): string {
  const d = new Date(ms || Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabelFromKeyFa(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || 1) - 1;
  try {
    return new Intl.DateTimeFormat('fa-IR', { month: 'long', year: 'numeric' }).format(
      new Date(y, m, 15)
    );
  } catch {
    return monthKey;
  }
}
