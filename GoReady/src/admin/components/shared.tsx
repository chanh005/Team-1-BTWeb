import React from 'react';
import { api, type AdminSellerTour } from '../../api';

// Thành phần dùng chung của trang Admin (bố cục theo wireframe, màu GoReady).

export const btn = 'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50';
export const btnPrimary = 'rounded-lg border border-primary-600 bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50';
export const btnDanger = 'rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50';
export const card = 'rounded-2xl border border-slate-200 bg-white p-5';

export const money = (n: number) => `${n.toLocaleString('vi-VN')}đ`;
export const dmy = (s: string) => s.split('-').reverse().join('/');
export const day = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString('vi-VN') : '—');
export const dateTime = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—';

/** Chạy một thao tác: khóa nút khi đang gửi, hiện lỗi server trả về. */
export function useAction() {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const run = React.useCallback(async (task: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await task();
      return true;
    } catch (e) {
      setError((e as Error).message || 'Có lỗi xảy ra, vui lòng thử lại');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}

/** Tải dữ liệu từ server; `reload` giữ dữ liệu cũ trong lúc tải lại. */
export function useLoad<T>(fetcher: () => Promise<T>, deps: React.DependencyList) {
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState('');
  const latest = React.useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = React.useCallback(fetcher, deps);
  const reload = React.useCallback(async () => {
    const id = ++latest.current;
    try {
      const result = await load();
      if (id === latest.current) { setData(result); setError(''); }
    } catch (e) {
      if (id === latest.current) setError((e as Error).message);
    }
  }, [load]);
  React.useEffect(() => { setData(null); void reload(); }, [reload]);
  return { data, error, reload };
}

export const ErrorText: React.FC<{ children: string }> = ({ children }) =>
  children ? <p className="mt-2 text-xs font-medium text-red-600" role="alert">{children}</p> : null;

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="py-8 text-center text-sm text-slate-400">{children}</p>
);

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="flex gap-5 overflow-x-auto border-b border-slate-200 no-scrollbar" role="tablist">
      {items.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`-mb-px shrink-0 border-b-2 pb-2.5 text-sm font-semibold ${value === t.value ? 'border-primary text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          {t.label}{' '}
          {t.count !== undefined && <span className="text-slate-400">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Ô nhập nội dung bắt buộc (lý do từ chối, yêu cầu bổ sung...). */
export const ReasonBox: React.FC<{
  label: string;
  confirmLabel: string;
  placeholder?: string;
  suggestions?: string[];
  onConfirm: (text: string) => Promise<unknown>;
  onCancel: () => void;
}> = ({ label, confirmLabel, placeholder, suggestions, onConfirm, onCancel }) => {
  const [text, setText] = React.useState('');
  const { busy, error, run, setError } = useAction();
  const submit = async () => {
    if (!text.trim()) return setError('Vui lòng nhập nội dung');
    if (await run(() => onConfirm(text.trim()))) onCancel();
  };
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left">
      <label className="block text-xs font-semibold text-slate-600">
        {label}
        {suggestions && (
          <select
            value=""
            onChange={(e) => { setText(e.target.value); setError(''); }}
            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-normal"
          >
            <option value="">Chọn lý do mẫu...</option>
            {suggestions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
        <textarea
          autoFocus
          rows={3}
          value={text}
          placeholder={placeholder}
          onChange={(e) => { setText(e.target.value); setError(''); }}
          className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-primary"
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <div className="mt-2 flex gap-2">
        <button onClick={submit} disabled={busy} className={btnPrimary}>{busy ? 'Đang gửi...' : confirmLabel}</button>
        <button onClick={onCancel} disabled={busy} className={btn}>Hủy</button>
      </div>
    </div>
  );
};

export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-card">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} aria-label="Đóng" className="text-slate-400 hover:text-slate-700">✕</button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

/** File giấy phép cần token nên phải tải về rồi mới mở trong tab mới. */
export async function openSellerFile(token: string, url: string) {
  const tab = window.open('', '_blank');
  try {
    const blob = await api.fetchSellerFile(token, url);
    if (tab) tab.location.href = URL.createObjectURL(blob);
  } catch (e) {
    tab?.close();
    window.alert((e as Error).message);
  }
}

/** Toàn bộ nội dung một tour người bán gửi, để Admin xem trước khi duyệt. */
export const TourDetail: React.FC<{ tour: AdminSellerTour }> = ({ tour: t }) => (
  <div className="flex flex-col gap-3 text-sm text-slate-700">
    {t.shortDescription && <p>{t.shortDescription}</p>}
    <div>
      <p className="font-semibold">Lịch trình</p>
      <ol className="ml-4 list-decimal">
        {t.itinerary.map((d) => {
          const meals = [d.has_breakfast && 'sáng', d.has_lunch && 'trưa', d.has_dinner && 'tối'].filter(Boolean).join(', ');
          return (
            <li key={d.day_number}>
              <b>{d.title || '(chưa có tiêu đề)'}</b>
              {meals && ` · bữa ${meals}`}
              {d.description && <span className="block whitespace-pre-line text-xs text-slate-500">{d.description}</span>}
            </li>
          );
        })}
      </ol>
    </div>
    <div>
      <p className="font-semibold">Lịch khởi hành</p>
      <ul className="ml-4 list-disc">
        {t.departures.map((d) => (
          <li key={d.id}>
            {dmy(d.departure_date)}: {d.max_seats} chỗ{d.price ? `, giá riêng ${money(d.price)}` : ''}
            {d.booking_deadline ? `, hạn đặt ${dmy(d.booking_deadline)}` : ''}
          </li>
        ))}
      </ul>
    </div>
    <p><b>Giá trẻ em:</b> {t.childPrice ? money(t.childPrice) : '—'}</p>
    <p><b>Giá đã bao gồm:</b> {t.includes.join('; ') || '—'}</p>
    <p><b>Giá chưa bao gồm:</b> {t.excludes.join('; ') || '—'}</p>
    <p><b>Chính sách hủy hoàn:</b> {t.cancellationPolicy || '—'}</p>
    <p><b>Chính sách trẻ em:</b> {t.child_policy || '—'}</p>
    <p><b>Lưu ý:</b> {t.notes || '—'}</p>
  </div>
);
