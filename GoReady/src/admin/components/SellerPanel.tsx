import React from 'react';
import { api, type AdminSellerDetail, type AdminSellerPost } from '../../api';
import { sellerStatusLabel } from './SellerDirectory';
import { Empty, ErrorText, ReasonBox, Tabs, btn, btnDanger, btnPrimary, dateTime, day, money, openSellerFile, useAction, useLoad } from './shared';

interface Props {
  token: string;
  sellerId: string;
  onClose: () => void;
  onChanged: () => void;
}

type Tab = 'profile' | 'tours' | 'posts' | 'activity';

export const postState = (t: Pick<AdminSellerPost, 'status' | 'hidden'>) => {
  if (t.hidden) return 'Admin đã ẩn';
  return { draft: 'Nháp', pending_review: 'Chờ duyệt', active: 'Đã đăng', rejected: 'Bị từ chối', hidden: 'Seller tự ẩn' }[t.status];
};

/** Một bài đăng với các nút Duyệt / Ẩn / Hiện. */
const PostRow: React.FC<{ post: AdminSellerPost; onDone: () => void; showDate?: boolean }> = ({ post, onDone, showDate }) => {
  const { busy, error, run } = useAction();
  const act = (task: () => Promise<unknown>) => run(async () => { await task(); onDone(); });
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{post.name || '(chưa đặt tên)'}</p>
          <p className="text-xs text-slate-500">
            {postState(post)}
            {showDate && post.submitted_at ? ` · gửi ${day(post.submitted_at)}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          {post.status === 'pending_review' && (
            // Token của phiên Admin được request() tự gắn
            <button disabled={busy} onClick={() => act(() => api.adminApproveTour(post.id))} className={btn}>Duyệt</button>
          )}
          <button disabled={busy} onClick={() => act(() => api.adminSetTourHidden(post.id, !post.hidden))} className={btn}>
            {post.hidden ? 'Hiện' : 'Ẩn'}
          </button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
};

const Info: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <p className="text-sm text-slate-700">
    <span className="text-slate-500">{label}: </span>
    {children || '—'}
  </p>
);

const ProfileTab: React.FC<{ token: string; detail: AdminSellerDetail; onDone: () => void }> = ({ token, detail, onDone }) => {
  const { account, profile, tours } = detail;
  const recent = tours.filter((t) => t.status !== 'draft').slice(0, 3);
  const files = [
    ['Giấy đăng ký kinh doanh', profile.business_reg_file],
    ['Giấy phép lữ hành', profile.travel_license_file],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Info label="Email">{account.email}</Info>
        <Info label="SĐT">{account.phone}</Info>
        <Info label="Hotline">{profile.hotline}</Info>
        <Info label="Mã số doanh nghiệp">{profile.tax_code}</Info>
        <Info label="Người đại diện">{profile.legal_representative}</Info>
        <Info label="Địa chỉ">{profile.address}</Info>
        <Info label="Số giấy phép lữ hành">{profile.travel_license_number}</Info>
        <Info label="Giấy tờ">
          {files.map(([label, url]) => (
            <button key={url} onClick={() => openSellerFile(token, url)} className="mr-3 font-semibold text-primary-700 hover:underline">{label}</button>
          ))}
        </Info>
      </div>
      {profile.info_request && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-slate-700"><b>Đang chờ bổ sung:</b> {profile.info_request}</p>
      )}
      {account.status === 'rejected' && profile.reject_reason && (
        <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-slate-700"><b>Lý do từ chối:</b> {profile.reject_reason}</p>
      )}
      <div>
        <h3 className="text-sm font-bold text-slate-900">Bài đăng gần đây</h3>
        {recent.length === 0 ? <Empty>Chưa có bài đăng.</Empty> : (
          <ul className="divide-y divide-slate-100">{recent.map((t) => <PostRow key={t.id} post={t} onDone={onDone} />)}</ul>
        )}
      </div>
    </div>
  );
};

/** Duyệt hồ sơ / Yêu cầu bổ sung / Từ chối (chỉ với hồ sơ đang chờ). */
const ReviewActions: React.FC<{ sellerId: string; onDone: () => void }> = ({ sellerId, onDone }) => {
  const [form, setForm] = React.useState<'info' | 'reject' | null>(null);
  const { busy, error, run } = useAction();
  return (
    <div className="border-t border-slate-100 pt-4">
      <button disabled={busy} onClick={() => run(async () => { await api.adminApproveSeller(sellerId); onDone(); })} className={`${btnPrimary} w-full !py-2.5 !text-sm`}>
        Duyệt seller
      </button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button disabled={busy} onClick={() => setForm('info')} className={`${btn} !py-2.5 !text-sm`}>Yêu cầu bổ sung</button>
        <button disabled={busy} onClick={() => setForm('reject')} className={`${btnDanger} !py-2.5 !text-sm`}>Từ chối</button>
      </div>
      <ErrorText>{error}</ErrorText>
      {form === 'info' && (
        <ReasonBox
          key="info"
          label="Cần bổ sung gì? (người bán sẽ thấy)"
          confirmLabel="Gửi yêu cầu"
          placeholder="Ví dụ: Ảnh giấy phép bị mờ, vui lòng tải lại"
          onConfirm={async (text) => { await api.adminRequestSellerInfo(sellerId, text); onDone(); }}
          onCancel={() => setForm(null)}
        />
      )}
      {form === 'reject' && (
        <ReasonBox
          key="reject"
          label="Lý do từ chối (người bán sẽ thấy)"
          confirmLabel="Xác nhận từ chối"
          onConfirm={async (text) => { await api.adminRejectSeller(sellerId, text); onDone(); }}
          onCancel={() => setForm(null)}
        />
      )}
    </div>
  );
};

const SellerPanel: React.FC<Props> = ({ token, sellerId, onClose, onChanged }) => {
  const { data, error, reload } = useLoad(() => api.adminSellerDetail(sellerId), [sellerId]);
  const [tab, setTab] = React.useState<Tab>('profile');
  const done = () => { void reload(); onChanged(); };
  const posts = data?.tours.filter((t) => t.status !== 'draft') ?? [];

  return (
    // Màn hình rộng: cột bên phải; màn hình hẹp: lớp phủ trượt từ phải
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col gap-4 overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-card xl:sticky xl:top-20 xl:z-0 xl:max-h-[calc(100vh-6rem)] xl:w-96 xl:shrink-0 xl:rounded-2xl xl:border xl:shadow-none">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Chi tiết seller</p>
          {data && (
            <>
              <h2 className="text-lg font-bold text-slate-900">{data.account.business_name}</h2>
              <p className="text-xs text-slate-500">
                Trạng thái: {sellerStatusLabel(data.account)}
                {data.account.status === 'approved' && data.account.reviewed_at ? ` · Duyệt lúc ${day(data.account.reviewed_at)}` : ''}
              </p>
            </>
          )}
        </div>
        <button onClick={onClose} aria-label="Đóng" className="text-slate-400 hover:text-slate-700">✕</button>
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Empty>Đang tải...</Empty>}

      {data && (
        <>
          <Tabs
            value={tab}
            onChange={setTab}
            items={[{ value: 'profile', label: 'Hồ sơ' }, { value: 'tours', label: 'Tour' }, { value: 'posts', label: 'Bài đăng' }, { value: 'activity', label: 'Hoạt động' }]}
          />
          <div className="flex-1">
            {tab === 'profile' && <ProfileTab token={token} detail={data} onDone={done} />}
            {tab === 'tours' && (data.tours.length === 0 ? <Empty>Seller chưa tạo tour nào.</Empty> : (
              <ul className="divide-y divide-slate-100">
                {data.tours.map((t) => (
                  <li key={t.id} className="py-3">
                    <p className="font-semibold text-slate-900">{t.name || '(chưa đặt tên)'}</p>
                    <p className="text-xs text-slate-500">
                      {[t.destination, t.price ? money(t.price) : '', postState(t)].filter(Boolean).join(' · ')}
                    </p>
                    {t.status === 'rejected' && t.reject_reason && <p className="text-xs text-red-600">Lý do: {t.reject_reason}</p>}
                  </li>
                ))}
              </ul>
            ))}
            {tab === 'posts' && (posts.length === 0 ? <Empty>Chưa có bài đăng.</Empty> : (
              <ul className="divide-y divide-slate-100">{posts.map((t) => <PostRow key={t.id} post={t} onDone={done} showDate />)}</ul>
            ))}
            {tab === 'activity' && (
              <ul className="flex flex-col gap-3 border-l-2 border-slate-200 pl-3">
                {data.activity.map((a, i) => (
                  <li key={`${a.at}-${i}`} className="text-sm">
                    <p className="text-slate-800">{a.text}</p>
                    {a.note && <p className="text-xs text-slate-500">{a.note}</p>}
                    <p className="text-xs text-slate-400">{dateTime(a.at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {data.account.status === 'pending' && <ReviewActions sellerId={sellerId} onDone={done} />}
        </>
      )}
    </aside>
  );
};

export default SellerPanel;
