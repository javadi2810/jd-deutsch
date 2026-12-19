'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Star, Trash2, MessageSquare, Loader2, Send, LogIn } from 'lucide-react';
import type { BookReview } from '@/types';
import { addBookReview, deleteBookReview, listBookReviews } from '@/lib/cloudCatalog';

interface BookReviewsSectionProps {
  bookId: string;
  bookName: string;
  userUid: string | null;
  userDisplayName?: string;
  isAdmin?: boolean;
  onRequireSignIn?: () => void;
  onNotify?: (msg: string) => void;
}

export const BookReviewsSection: React.FC<BookReviewsSectionProps> = ({
  bookId,
  bookName,
  userUid,
  userDisplayName,
  isAdmin = false,
  onRequireSignIn,
  onNotify,
}) => {
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listBookReviews(bookId);
      setReviews(list);
    } catch {
      setErrorMsg('بارگذاری نظرات با خطا مواجه شد.');
    } finally {
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    void load();
  }, [load]);

  const avgRating = reviews.length
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) {
      onRequireSignIn?.();
      return;
    }
    const trimmed = comment.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await addBookReview(
        bookId,
        userUid,
        userDisplayName || 'کاربر JD Deutsch',
        rating,
        trimmed
      );
      setReviews((prev) => [created, ...prev]);
      setComment('');
      setRating(5);
      onNotify?.('نظر و امتیاز شما ثبت شد.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message.slice(0, 160) : 'ثبت نظر ناموفق بود.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    setDeletingId(reviewId);
    try {
      await deleteBookReview(bookId, reviewId);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      onNotify?.('نظر حذف شد.');
    } catch {
      setErrorMsg('حذف نظر انجام نشد.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-3.5 sm:p-6 space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-indigo-500" />
          <h2 className="text-[16px] sm:text-[18px] font-extrabold text-slate-900 dark:text-white">
            نظرات و امتیاز کاربران ({reviews.length})
          </h2>
        </div>

        {avgRating && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/25 text-amber-700 dark:text-amber-300">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            <span className="font-mono-num text-[14px] font-extrabold">{avgRating}</span>
            <span className="text-[11.5px] opacity-80">از ۵</span>
          </div>
        )}
      </div>

      {/* Add review form */}
      {userUid ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-3 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200">
              نظر شما درباره «{bookName}»:
            </p>
            <div className="flex items-center gap-1" dir="ltr">
              {[1, 2, 3, 4, 5].map((st) => {
                const active = st <= (hoverRating || rating);
                return (
                  <button
                    key={st}
                    type="button"
                    onMouseEnter={() => setHoverRating(st)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(st)}
                    className="p-0.5 cursor-pointer"
                    aria-label={`امتیاز ${st} از ۵`}
                  >
                    <Star
                      className={`w-5 h-5 transition-colors ${
                        active
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
            placeholder="تجربه خودتان از این کتاب، کیفیت لغات یا داستان‌ها را بنویسید..."
            className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
            required
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !comment.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              ثبت نظر
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/6 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-slate-700 dark:text-slate-200">
            برای ثبت نظر و امتیاز ستاره‌ای روی این کتاب، وارد حساب کاربری خود شوید.
          </p>
          <button
            type="button"
            onClick={onRequireSignIn}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            ورود با گوگل
          </button>
        </div>
      )}

      {errorMsg && (
        <p className="text-[12.5px] text-rose-600 dark:text-rose-400 bg-rose-500/10 rounded-xl px-3 py-2">
          {errorMsg}
        </p>
      )}

      {/* Reviews list */}
      {loading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-[13px] text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          در حال بارگذاری نظرات...
        </div>
      ) : reviews.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-slate-500 dark:text-slate-400">
          هنوز نظری برای این کتاب ثبت نشده است. اولین نفر باشید!
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {reviews.map((r) => {
            const canDelete = isAdmin || (userUid && r.authorUid === userUid);
            return (
              <div key={r.id} className="py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 text-[11px] font-extrabold flex items-center justify-center shrink-0">
                      {r.authorName.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                        {r.authorName}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-0.5" dir="ltr">
                          {[1, 2, 3, 4, 5].map((st) => (
                            <Star
                              key={st}
                              className={`w-3 h-3 ${
                                st <= r.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </span>
                        <span className="text-[10.5px] text-slate-400">
                          {new Date(r.createdAt).toLocaleDateString('fa-IR')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      disabled={deletingId === r.id}
                      onClick={() => void handleDelete(r.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer disabled:opacity-40"
                      title="حذف نظر"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed pr-9 whitespace-pre-line">
                  {r.comment}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
