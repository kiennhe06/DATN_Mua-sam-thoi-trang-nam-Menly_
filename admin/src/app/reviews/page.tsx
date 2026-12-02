'use client';

import { useState, useEffect, useCallback, Fragment } from 'react';
import Image from 'next/image';
import { Header } from '../../components/Header';
import {
  fetchAdminReviews,
  deleteAdminReview,
  replyToAdminReview,
  Review,
} from '../../lib/review-api';
import { AlertCircle, CheckCircle2, MessageSquare, Star, Trash2 } from 'lucide-react';
import { useConfirm } from '../../components/ConfirmDialog';

function StarRow({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'xs' }) {
  const cls = size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5';
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`${cls} ${i < rating ? 'fill-camel text-camel' : 'text-line-strong'}`} />
      ))}
    </span>
  );
}

type Tab = 'all' | 'unanswered' | 'answered';

export default function ReviewsPage() {
  const confirmDialog = useConfirm();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replySaving, setReplySaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [tab, setTab] = useState<Tab>('all');
  const [starFilter, setStarFilter] = useState<number | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminReviews(1, 50);
      setReviews(data.items);
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Lỗi tải đánh giá', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadReviews(); }, [loadReviews]);

  const handleDelete = async (id: string) => {
    const ok = await confirmDialog({
      title: 'Xóa đánh giá này?',
      message: 'Đánh giá sẽ bị gỡ khỏi sản phẩm và không khôi phục được.',
      confirmLabel: 'Xóa',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteAdminReview(id);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      setMsg({ text: 'Đã xóa đánh giá vi phạm', type: 'success' });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Lỗi khi xóa', type: 'error' });
    }
  };

  const handleReply = async (id: string) => {
    const noiDung = replyText.trim();
    if (!noiDung) return;
    setReplySaving(true);
    try {
      const saved = await replyToAdminReview(id, noiDung);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, replyComment: saved.replyComment ?? noiDung, replyAt: saved.replyAt } : r
        )
      );
      setReplyingId(null);
      setReplyText('');
      setMsg({ text: 'Đã gửi trả lời tới khách', type: 'success' });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Không gửi được trả lời', type: 'error' });
    } finally {
      setReplySaving(false);
    }
  };

  const avgRating = reviews.length
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
    : 0;
  const unansweredCount = reviews.filter((r) => !r.replyComment).length;
  const fiveStarCount = reviews.filter((r) => r.rating === 5).length;

  const shown = reviews.filter((r) => {
    if (tab === 'unanswered' && r.replyComment) return false;
    if (tab === 'answered' && !r.replyComment) return false;
    if (starFilter !== null && r.rating !== starFilter) return false;
    return true;
  });

  return (
    <div className="flex flex-1 flex-col">
      <Header
        title="Quản lý Đánh giá"
        subtitle="Xem và phản hồi đánh giá khách hàng, xóa vi phạm"
        onRefresh={loadReviews}
      />

      <div className="flex-1 space-y-5 p-4 sm:p-6 xl:p-8">
        {msg && (
          <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            msg.type === 'success' ? 'border-ok-line bg-ok-bg text-ok' : 'border-danger-line bg-danger-bg text-danger'
          }`}>
            {msg.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {msg.text}
          </div>
        )}

        {/* Stats strip */}
        {!loading && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Tổng đánh giá', value: reviews.length.toString(), sub: null },
              {
                label: 'Điểm trung bình',
                value: avgRating.toFixed(1),
                sub: <StarRow rating={Math.round(avgRating)} size="xs" />,
              },
              { label: 'Chưa trả lời', value: unansweredCount.toString(), sub: null, warn: unansweredCount > 0 },
              { label: '5 sao', value: fiveStarCount.toString(), sub: null },
            ].map((s, i) => (
              <div key={i} className={`flex items-center gap-3 rounded-2xl border bg-panel px-4 py-3 shadow-panel ${s.warn ? 'border-warn-line' : 'border-line'}`}>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{s.label}</p>
                  <p className={`text-lg font-bold leading-tight ${s.warn ? 'text-warn' : 'text-ink'}`}>{s.value}</p>
                  {s.sub && <div className="mt-0.5">{s.sub}</div>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Tab filter */}
          <div className="flex gap-1 rounded-xl border border-line bg-tint p-1">
            {([
              { key: 'all',        label: 'Tất cả',       count: reviews.length },
              { key: 'unanswered', label: 'Chưa trả lời', count: unansweredCount },
              { key: 'answered',   label: 'Đã trả lời',   count: reviews.length - unansweredCount },
            ] as { key: Tab; label: string; count: number }[]).map((t) => (
              <button key={t.key} type="button" onClick={() => setTab(t.key)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  tab === t.key ? 'bg-panel text-ink shadow-panel border border-line' : 'text-ink-muted hover:text-ink'
                }`}>
                {t.label}
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${tab === t.key ? 'bg-camel-tint text-camel-dark' : 'bg-line text-ink-muted'}`}>{t.count}</span>
              </button>
            ))}
          </div>

          {/* Star filter */}
          <div className="flex items-center gap-1">
            {[null, 5, 4, 3, 2, 1].map((s) => (
              <button key={s ?? 'all'} type="button" onClick={() => setStarFilter(s)}
                className={`flex items-center gap-0.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  starFilter === s ? 'bg-camel text-white' : 'bg-tint text-ink-muted hover:bg-tint-strong hover:text-ink border border-line'
                }`}>
                {s === null ? 'Tất cả sao' : (
                  <><Star className="h-3 w-3 fill-current" />{s}</>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-panel">
          {loading ? (
            <div className="flex justify-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-camel" />
            </div>
          ) : shown.length === 0 ? (
            <div className="py-16 text-center text-sm text-ink-muted">Không có đánh giá nào</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-tint text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    <th className="px-5 py-3">Khách hàng</th>
                    <th className="px-4 py-3">Đánh giá</th>
                    <th className="px-4 py-3">Nội dung & Phản hồi</th>
                    <th className="px-4 py-3">Ngày đăng</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map((r) => (
                    <Fragment key={r.id}>
                      <tr className="hover:bg-tint/60 transition-colors">
                        <td className="px-5 py-3.5">
                          <p className="text-xs font-semibold text-ink">{r.user?.name || 'Khách'}</p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">{r.user?.email || 'N/A'}</p>
                        </td>

                        <td className="px-4 py-3.5">
                          <StarRow rating={r.rating} />
                          <p className="mt-0.5 text-[11px] font-bold text-ink">{r.rating}/5</p>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="max-w-sm space-y-1.5">
                            <p className="text-xs text-ink-mid">
                              {r.comment || <span className="italic text-ink-muted">Không có nhận xét</span>}
                            </p>
                            {r.images && r.images.length > 0 && (
                              <div className="flex gap-1.5">
                                {r.images.map((url) => (
                                  <a key={url} href={url} target="_blank" rel="noreferrer">
                                    <Image src={url} alt="Ảnh" width={32} height={32} unoptimized
                                      className="h-8 w-8 rounded-lg border border-line object-cover hover:opacity-75" />
                                  </a>
                                ))}
                              </div>
                            )}
                            {r.replyComment && (
                              <div className="flex items-start gap-1.5 rounded-lg bg-camel-tint px-2.5 py-1.5">
                                <span className="mt-0.5 shrink-0 text-[10px] font-bold text-camel-dark">↳ Menly</span>
                                <p className="text-[11px] text-camel-dark">{r.replyComment}</p>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="text-xs text-ink-muted">{new Date(r.createdAt).toLocaleDateString('vi-VN')}</p>
                          {!r.replyComment && (
                            <span className="mt-0.5 inline-block rounded-full bg-warn-bg px-2 py-0.5 text-[10px] font-semibold text-warn">Chưa trả lời</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {!r.replyComment && (
                              <button type="button"
                                onClick={() => { setReplyingId(replyingId === r.id ? null : r.id); setReplyText(''); }}
                                title="Trả lời đánh giá"
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:border-camel/50 hover:bg-camel-tint hover:text-camel-dark">
                                <MessageSquare className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button type="button" onClick={() => handleDelete(r.id)}
                              title="Xóa đánh giá vi phạm"
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-danger transition hover:bg-danger-bg">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {replyingId === r.id && (
                        <tr className="bg-camel-tint/40">
                          <td colSpan={5} className="px-5 pb-4 pt-2">
                            <div className="flex items-center gap-2">
                              <span className="shrink-0 text-[11px] font-bold text-camel-dark">↳ Menly:</span>
                              <input
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && !replySaving) handleReply(r.id); }}
                                autoFocus
                                placeholder="Cảm ơn bạn đã tin tưởng Menly..."
                                className="flex-1 rounded-lg border border-camel/40 bg-panel px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-camel focus:outline-none"
                              />
                              <button type="button" disabled={replySaving} onClick={() => handleReply(r.id)}
                                className="shrink-0 rounded-lg bg-camel px-3.5 py-2 text-xs font-bold text-ink hover:bg-camel-hover disabled:opacity-50">
                                {replySaving ? 'Đang gửi...' : 'Gửi'}
                              </button>
                              <button type="button" onClick={() => setReplyingId(null)}
                                className="shrink-0 rounded-lg px-2.5 py-2 text-xs font-semibold text-ink-muted hover:bg-tint">
                                Hủy
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
