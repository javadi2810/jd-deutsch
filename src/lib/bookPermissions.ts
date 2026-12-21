import type { BookData } from '@/types';

/**
 * Books downloaded from the public library belong to the learner for study forever,
 * but cannot be republished under another account or exported as raw JSON.
 */
export function isDownloadedBook(book: BookData | null | undefined): boolean {
  if (!book) return false;
  return book.source === 'downloaded';
}

export function canExportBookJson(book: BookData | null | undefined, isAdmin = false): boolean {
  if (!book) return false;
  if (isAdmin) return true;
  return !isDownloadedBook(book);
}

export function canPublishBook(book: BookData | null | undefined, isAdmin = false): boolean {
  if (!book) return false;
  if (isAdmin) return true;
  return !isDownloadedBook(book);
}

export function canEditBookStructure(book: BookData | null | undefined, isAdmin = false): boolean {
  if (!book) return false;
  if (isAdmin) return true;
  return !isDownloadedBook(book);
}

export function getBookSourceLabel(book: BookData): string {
  switch (book.source) {
    case 'created':
      return 'ساخته‌شده توسط شما';
    case 'imported':
      return 'واردشده از JSON';
    case 'downloaded':
      return 'دانلودشده از کتابخانه';
    default:
      return 'کتاب پایه';
  }
}

export const DOWNLOADED_LOCK_NOTICE =
  'این کتاب از کتابخانه عمومی دانلود شده و برای مطالعه دائمی شما فعال است؛ امکان انتشار مجدد یا خروجی JSON ندارد.';
