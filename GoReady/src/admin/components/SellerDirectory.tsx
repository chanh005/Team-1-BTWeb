import React from 'react';
import { api, type AdminSellerAccount } from '../../api';
import SellerPanel from './SellerPanel';
import { Empty, ErrorText, Tabs, btn, day, useLoad } from './shared';

interface Props {
  token: string;
  /** Seller mở sẵn (khi bấm "Xem" ở Tổng quan). */
  initialSellerId?: string;
  onChanged: () => void;
}

type Tab = AdminSellerAccount['status'];
type Sort = 'posts' | 'newest' | 'tours' | 'name';

const SORTS: Record<Sort, { label: string; compare: (a: AdminSellerAccount, b: AdminSellerAccount) => number }> = {
  posts: { label: 'Bài đăng nhiều nhất', compare: (a, b) => b.posts_this_month - a.posts_this_month },
  newest: { label: 'Mới đăng ký', compare: (a, b) => b.created_at.localeCompare(a.created_at) },
  tours: { label: 'Nhiều tour nhất', compare: (a, b) => b.tour_count - a.tour_count },
  name: { label: 'Tên A–Z', compare: (a, b) => a.business_name.localeCompare(b.business_name, 'vi') },
};

export const sellerStatusLabel = (s: Pick<AdminSellerAccount, 'status' | 'user_status' | 'waiting_info'>) => {
  if (s.user_status === 'locked') return 'Tài khoản bị khóa';
  if (s.status === 'approved') return 'Hoạt động';
  if (s.status === 'rejected') return 'Từ chối';
  return s.waiting_info ? 'Chờ bổ sung' : 'Chờ duyệt';
};

const SellerDirectory: React.FC<Props> = ({ token, initialSellerId, onChanged }) => {
  const { data, error, reload } = useLoad(() => api.adminSellerAccounts(), []);
  const [tab, setTab] = React.useState<Tab>('approved');
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState<Sort>('posts');
  const [selectedId, setSelectedId] = React.useState(initialSellerId ?? '');

  // Mở từ Tổng quan: chuyển sang đúng tab của seller đó (một lần, khi danh sách tải xong)
  const placed = React.useRef(false);
  React.useEffect(() => {
    if (placed.current || !data) return;
    placed.current = true;
    const target = data.find((s) => s.id === initialSellerId);
    if (target) setTab(target.status);
  }, [data, initialSellerId]);

  const count = (status: Tab) => data?.filter((s) => s.status === status).length;
  const q = query.trim().toLowerCase();
  const rows = (data ?? [])
    .filter((s) => s.status === tab && (!q || [s.business_name, s.email, s.phone ?? ''].some((v) => v.toLowerCase().includes(q))))
    .sort(SORTS[sort].compare);

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'approved', label: 'Đang hoạt động', count: count('approved') },
            { value: 'pending', label: 'Chờ duyệt', count: count('pending') },
            { value: 'rejected', label: 'Từ chối', count: count('rejected') },
          ]}
        />
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên, email, SĐT"
            aria-label="Tìm seller"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-primary"
          />
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sắp xếp" className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">
            {Object.entries(SORTS).map(([value, s]) => <option key={value} value={value}>Sắp xếp: {s.label}</option>)}
          </select>
        </div>
        <ErrorText>{error}</ErrorText>

        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-3">Seller</th>
                <th className="px-3 py-3">Ngày đăng ký</th>
                <th className="px-3 py-3">Số tour</th>
                <th className="px-3 py-3">Bài tháng này</th>
                <th className="px-3 py-3">Trạng thái</th>
                <th className="px-3 py-3">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => (
                <tr key={s.id} className={s.id === selectedId ? 'bg-primary-50' : ''}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{s.business_name}</p>
                    <p className="text-xs text-slate-500">{s.email}</p>
                  </td>
                  <td className="px-3 py-3 text-slate-700">{day(s.created_at)}</td>
                  <td className="px-3 py-3 text-slate-700">{s.tour_count}</td>
                  <td className="px-3 py-3 text-slate-700">{s.posts_this_month}</td>
                  <td className="px-3 py-3 text-slate-700">{sellerStatusLabel(s)}</td>
                  <td className="px-3 py-3"><button onClick={() => setSelectedId(s.id)} className={btn}>Chi tiết</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data && !error && <Empty>Đang tải...</Empty>}
          {data && rows.length === 0 && <Empty>{q ? 'Không tìm thấy seller phù hợp.' : 'Chưa có seller nào ở trạng thái này.'}</Empty>}
        </div>
        <p className="mt-2 text-xs text-slate-400">"Bài tháng này" đếm tour được gửi duyệt lần đầu trong tháng.</p>
      </div>

      {selectedId && (
        <SellerPanel
          key={selectedId}
          token={token}
          sellerId={selectedId}
          onClose={() => setSelectedId('')}
          onChanged={() => { void reload(); onChanged(); }}
        />
      )}
    </div>
  );
};

export default SellerDirectory;
