import React from 'react';
import { api, type AdminSellerTour } from '../../api';
import { postState } from './SellerPanel';
import { Empty, ErrorText, ReasonBox, Tabs, TourDetail, btn, btnDanger, btnPrimary, card, money, useAction, useLoad } from './shared';

type Tab = 'pending' | 'live' | 'hidden' | 'rejected';

const tabOf = (t: AdminSellerTour): Tab => {
  if (t.hidden || t.status === 'hidden') return 'hidden';
  if (t.status === 'active') return 'live';
  return t.status === 'rejected' ? 'rejected' : 'pending';
};

const PostCard: React.FC<{ tour: AdminSellerTour; onDone: () => void }> = ({ tour: t, onDone }) => {
  const [rejecting, setRejecting] = React.useState(false);
  const { busy, error, run } = useAction();
  const act = (task: () => Promise<unknown>) => run(async () => { await task(); onDone(); });
  return (
    <div className={card}>
      <div className="flex flex-col gap-4 sm:flex-row">
        {t.coverImage && <img src={t.coverImage} alt="" className="h-24 w-36 shrink-0 rounded-lg object-cover" />}
        <div className="min-w-0">
          <p className="text-base font-bold text-slate-900">{t.name}</p>
          <p className="text-xs text-slate-500">{t.seller_name ?? '—'} · {t.destination} · khởi hành từ {t.departure} · {postState(t)}</p>
          <p className="mt-1 text-sm text-slate-700">
            {t.duration}N{t.nights}Đ · {t.transport} · {t.hotelStars ? `${t.hotelStars} sao` : 'không khách sạn sao'} · <b>{money(t.price)}</b>
          </p>
          <p className="text-xs text-slate-500">{t.departures.length} ngày khởi hành · {t.itinerary.length} ngày lịch trình</p>
        </div>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-primary-700">Xem chi tiết</summary>
        <div className="mt-2"><TourDetail tour={t} /></div>
      </details>
      <div className="mt-4 flex flex-wrap gap-2">
        {t.status === 'pending_review' && (
          <>
            <button disabled={busy} onClick={() => act(() => api.adminApproveTour(t.id))} className={btnPrimary}>Duyệt</button>
            <button disabled={busy} onClick={() => setRejecting(true)} className={btnDanger}>Từ chối</button>
          </>
        )}
        <button disabled={busy} onClick={() => act(() => api.adminSetTourHidden(t.id, !t.hidden))} className={btn}>{t.hidden ? 'Hiện' : 'Ẩn'}</button>
      </div>
      <ErrorText>{error}</ErrorText>
      {rejecting && (
        <ReasonBox
          label="Lý do từ chối (người bán sẽ thấy)"
          confirmLabel="Xác nhận từ chối"
          onConfirm={async (reason) => { await api.adminRejectTour(t.id, reason); onDone(); }}
          onCancel={() => setRejecting(false)}
        />
      )}
    </div>
  );
};

const SellerPosts: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const { data, error, reload } = useLoad(() => api.adminAllSellerTours(), []);
  const [tab, setTab] = React.useState<Tab>('pending');
  const done = () => { void reload(); onChanged(); };
  const count = (v: Tab) => data?.filter((t) => tabOf(t) === v).length;
  const rows = data?.filter((t) => tabOf(t) === tab) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'pending', label: 'Chờ duyệt', count: count('pending') },
          { value: 'live', label: 'Đã đăng', count: count('live') },
          { value: 'hidden', label: 'Đã ẩn', count: count('hidden') },
          { value: 'rejected', label: 'Từ chối', count: count('rejected') },
        ]}
      />
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Empty>Đang tải...</Empty>}
      {data && rows.length === 0 && <div className={card}><Empty>Không có bài đăng nào ở mục này.</Empty></div>}
      {rows.map((t) => <PostCard key={t.id} tour={t} onDone={done} />)}
    </div>
  );
};

export default SellerPosts;
