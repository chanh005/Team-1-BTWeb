import React from 'react';
import { api, type AdminSeller } from '../../api';
import { Empty, ErrorText, ReasonBox, btn, btnDanger, btnPrimary, card, dateTime, dmy, openSellerFile, useAction, useLoad } from './shared';

const BUSINESS_TYPES: Record<AdminSeller['business_type'], string> = {
  domestic_travel: 'Lữ hành nội địa',
  international_travel: 'Lữ hành quốc tế',
  tour_organizer: 'Đơn vị tổ chức tour',
};

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
    <dd className="text-sm text-slate-800">{children || '—'}</dd>
  </div>
);

const ProfileCard: React.FC<{ token: string; seller: AdminSeller; onDone: () => void }> = ({ token, seller: s, onDone }) => {
  const [form, setForm] = React.useState<'info' | 'reject' | null>(null);
  const { busy, error, run } = useAction();
  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        {s.logo_url && <img src={s.logo_url} alt="" className="h-12 w-12 rounded-lg border border-slate-100 object-cover" />}
        <div>
          <p className="text-base font-bold text-slate-900">{s.business_name}</p>
          <p className="text-xs text-slate-500">{BUSINESS_TYPES[s.business_type]} · đăng ký {dateTime(s.created_at)}</p>
        </div>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Row label="Mã số doanh nghiệp">{s.tax_code}</Row>
        <Row label="Người đại diện">{s.legal_representative}</Row>
        <Row label="Email">{s.email}</Row>
        <Row label="Số điện thoại">{s.phone}</Row>
        <Row label="Hotline">{s.hotline}</Row>
        <Row label="Website">{s.website}</Row>
        <Row label="Địa chỉ trụ sở">{s.address}</Row>
        <Row label="Số giấy phép lữ hành">{s.travel_license_number}</Row>
        <Row label="Ngày cấp">{s.travel_license_issued_at ? dmy(s.travel_license_issued_at) : ''}</Row>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        {s.business_reg_file && <button onClick={() => openSellerFile(token, s.business_reg_file!)} className={btn}>Xem giấy đăng ký kinh doanh</button>}
        {s.travel_license_file && <button onClick={() => openSellerFile(token, s.travel_license_file!)} className={btn}>Xem giấy phép lữ hành</button>}
      </div>
      {s.info_request && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-slate-700"><b>Đang chờ người bán bổ sung:</b> {s.info_request}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => run(async () => { await api.adminApproveSeller(s.id); onDone(); })} className={btnPrimary}>Duyệt</button>
        <button disabled={busy} onClick={() => setForm('info')} className={btn}>Yêu cầu bổ sung</button>
        <button disabled={busy} onClick={() => setForm('reject')} className={btnDanger}>Từ chối</button>
      </div>
      <ErrorText>{error}</ErrorText>
      {form && (
        <ReasonBox
          key={form}
          label={form === 'info' ? 'Cần bổ sung gì? (người bán sẽ thấy)' : 'Lý do từ chối (người bán sẽ thấy)'}
          confirmLabel={form === 'info' ? 'Gửi yêu cầu' : 'Xác nhận từ chối'}
          placeholder="Ví dụ: Ảnh giấy phép không rõ, vui lòng tải lại"
          onConfirm={async (text) => {
            await (form === 'info' ? api.adminRequestSellerInfo(s.id, text) : api.adminRejectSeller(s.id, text));
            onDone();
          }}
          onCancel={() => setForm(null)}
        />
      )}
    </div>
  );
};

const SellerProfileReview: React.FC<{ token: string; onChanged: () => void }> = ({ token, onChanged }) => {
  const { data, error, reload } = useLoad(() => api.adminListSellers(token), [token]);
  const done = () => { void reload(); onChanged(); };

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data) return <Empty>Đang tải...</Empty>;
  if (!data.length) return <div className={card}><Empty>Không có hồ sơ nào đang chờ duyệt.</Empty></div>;
  return (
    <div className="flex flex-col gap-4">
      {data.map((s) => <ProfileCard key={s.id} token={token} seller={s} onDone={done} />)}
    </div>
  );
};

export default SellerProfileReview;
