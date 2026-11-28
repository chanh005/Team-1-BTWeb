import React from 'react';
import { api, type AdminOverview } from '../../api';
import { Empty, ErrorText, btn, card, dateTime, useAction } from './shared';

interface DashboardProps {
  overview: AdminOverview | null;
  onOpenSeller: (sellerId: string) => void;
  onOpenCommunity: () => void;
  onChanged: () => Promise<unknown> | void;
}

const two = (n: number) => String(n).padStart(2, '0');

const Dashboard: React.FC<DashboardProps> = ({ overview, onOpenSeller, onOpenCommunity, onChanged }) => {
  const { busy, error, run } = useAction();
  if (!overview) return <Empty>Đang tải số liệu...</Empty>;
  const c = overview.counts;

  const stats = [
    { label: 'Seller đang hoạt động', value: two(c.sellers_approved), note: `Chờ duyệt: ${two(c.sellers_pending)}` },
    { label: 'Bài seller chờ duyệt', value: two(c.tours_pending), note: `Đang bán: ${two(c.tours_selling)}` },
    { label: 'Bài cộng đồng chờ duyệt', value: two(c.posts_pending), note: 'Từ người dùng' },
    {
      label: 'Người dùng hoạt động',
      value: `${two(c.users_active)} / ${two(c.users_total)}`,
      note: `Seller: ${two(c.active_seller_accounts)} · Người dùng: ${two(c.active_buyer_accounts)}`,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={card}>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{s.label}</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">{s.value}</p>
            <p className="mt-2 text-sm text-slate-500">{s.note}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-base font-bold text-slate-900">Seller cần xử lý</h2>
          {overview.attention.length === 0 && <Empty>Không có seller nào cần xử lý.</Empty>}
          <ul className="mt-2 divide-y divide-slate-100">
            {overview.attention.map((a) => (
              <li key={`${a.type}-${a.seller_id}`} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{a.business_name}</p>
                  <p className="text-xs text-slate-500">
                    {a.type === 'profile' ? 'Chờ duyệt hồ sơ' : `${a.tour_count} bài đăng chờ duyệt`} · {dateTime(a.at)}
                  </p>
                </div>
                <button onClick={() => onOpenSeller(a.seller_id)} className={btn}>Xem</button>
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">Bài cộng đồng chờ duyệt</h2>
            <button onClick={onOpenCommunity} className="text-xs font-semibold text-primary-700 hover:underline">Xem tất cả</button>
          </div>
          <ErrorText>{error}</ErrorText>
          {overview.pending_posts.length === 0 && <Empty>Không có bài nào đang chờ duyệt.</Empty>}
          <ul className="mt-2 divide-y divide-slate-100">
            {overview.pending_posts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{p.title}</p>
                  <p className="text-xs text-slate-500">Tác giả: {p.author_name} · {dateTime(p.created_at)}</p>
                </div>
                <button
                  disabled={busy}
                  onClick={() => run(async () => { await api.adminModeratePost(p.id, 'approve'); await onChanged(); })}
                  className={btn}
                >
                  Duyệt
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
