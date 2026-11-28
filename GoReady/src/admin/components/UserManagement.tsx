import React from 'react';
import type { AccountUser, Booking } from '../../types';
import { formatShortDate, formatVND } from '../../utils/format';
import { Empty, ErrorText, Modal, btn, btnDanger, card, useAction } from './shared';

interface UserManagementProps {
  users: AccountUser[];
  bookings: Booking[];
  currentUserId: string;
  onToggleStatus: (userId: string) => Promise<void>;
  onChangeRole: (userId: string, role: 'user' | 'admin') => Promise<void>;
}

type Role = AccountUser['role'];
const ROLE_LABEL: Record<Role, string> = { user: 'User', seller: 'Seller', admin: 'Admin' };
const roleOf = (u: AccountUser): Role => u.role || 'user';

const UserDetail: React.FC<{ user: AccountUser; bookings: Booking[]; onClose: () => void }> = ({ user, bookings, onClose }) => {
  const own = bookings.filter((b) => b.contactEmail?.toLowerCase() === user.email.toLowerCase());
  return (
    <Modal title={user.name} onClose={onClose}>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {[
          ['Email', user.email],
          ['Số điện thoại', user.phone || '—'],
          ['Vai trò', ROLE_LABEL[roleOf(user)]],
          ['Trạng thái', user.status === 'locked' ? 'Bị khóa' : 'Hoạt động'],
          ['Tham gia', formatShortDate(user.joinedAt)],
          ['Số đơn đặt', String(own.length)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="break-words font-semibold text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
      {own.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">
          {own.slice(0, 10).map((b) => (
            <li key={b.id} className="flex justify-between gap-3 py-2">
              <span className="text-slate-700">#{b.bookingCode}</span>
              <span className="text-slate-500">{formatVND(b.totalPrice)}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
};

const UserManagement: React.FC<UserManagementProps> = ({ users, bookings, currentUserId, onToggleStatus, onChangeRole }) => {
  const [query, setQuery] = React.useState('');
  const [role, setRole] = React.useState<Role | 'all'>('all');
  const [viewing, setViewing] = React.useState<AccountUser | null>(null);
  const { busy, error, run } = useAction();

  const q = query.trim().toLowerCase();
  const filtered = users.filter(
    (u) => (role === 'all' || roleOf(u) === role) && (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
  );

  const changeRole = (u: AccountUser) => {
    const next = roleOf(u) === 'admin' ? 'user' : 'admin';
    const warning = next === 'admin' ? 'Admin có toàn quyền trên trang quản trị.' : 'Người này sẽ mất quyền vào trang quản trị.';
    if (window.confirm(`Đổi vai trò của ${u.name} (${u.email}) thành ${ROLE_LABEL[next]}?\n${warning}`)) {
      void run(() => onChangeRole(u.id, next));
    }
  };
  const toggle = (u: AccountUser) => {
    if (u.status === 'locked' || window.confirm(`Khóa tài khoản ${u.name} (${u.email})?`)) void run(() => onToggleStatus(u.id));
  };

  return (
    <section className={card}>
      <h2 className="text-base font-bold text-slate-900">Người dùng</h2>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên, email"
          aria-label="Tìm người dùng"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-primary"
        />
        <select value={role} onChange={(e) => setRole(e.target.value as Role | 'all')} aria-label="Lọc theo vai trò" className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">
          <option value="all">Tất cả vai trò</option>
          <option value="user">User</option>
          <option value="seller">Seller</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      <ErrorText>{error}</ErrorText>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500">
            <tr>
              <th className="px-2 py-3">Người dùng</th>
              <th className="px-2 py-3">Vai trò</th>
              <th className="px-2 py-3">Tham gia</th>
              <th className="px-2 py-3">Trạng thái</th>
              <th className="px-2 py-3">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => {
              const self = u.id === currentUserId;
              const isSeller = roleOf(u) === 'seller';
              const locked = u.status === 'locked';
              return (
                <tr key={u.id}>
                  <td className="px-2 py-3">
                    <p className="font-semibold text-slate-900">{u.name}{self && <span className="font-normal text-slate-400"> (bạn)</span>}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-2 py-3 text-slate-700">{ROLE_LABEL[roleOf(u)]}</td>
                  <td className="px-2 py-3 text-slate-700">{formatShortDate(u.joinedAt)}</td>
                  <td className={`px-2 py-3 ${locked ? 'font-semibold text-red-600' : 'text-slate-700'}`}>{locked ? 'Bị khóa' : 'Hoạt động'}</td>
                  <td className="px-2 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => setViewing(u)} className={btn}>Xem</button>
                      {!self && !isSeller && <button disabled={busy} onClick={() => changeRole(u)} className={btn}>Đổi vai trò</button>}
                      {/* Không áp dụng khóa cho seller; tài khoản đã bị khóa từ trước thì vẫn mở được */}
                      {!self && (locked || !isSeller) && (
                        <button disabled={busy} onClick={() => toggle(u)} className={locked ? btn : btnDanger}>{locked ? 'Mở khóa' : 'Khóa'}</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && <Empty>Không tìm thấy người dùng phù hợp.</Empty>}
      </div>

      {viewing && <UserDetail user={viewing} bookings={bookings} onClose={() => setViewing(null)} />}
    </section>
  );
};

export default UserManagement;
