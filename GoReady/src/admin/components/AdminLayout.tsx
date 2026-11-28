import React from 'react';

export type AdminPage =
  | 'dashboard'
  | 'sellers' | 'sellerReviews' | 'sellerPosts'
  | 'users' | 'community'
  | 'tours' | 'bookings' | 'articles';

/** Số chờ xử lý hiện trên menu (lấy từ /api/admin/overview). */
export type NavBadges = Partial<Record<AdminPage, number>>;

interface AdminLayoutProps {
  page: AdminPage;
  onNavigate: (page: AdminPage) => void;
  badges: NavBadges;
  adminName: string;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_GROUPS: { title?: string; items: { label: string; value: AdminPage; heading?: string }[] }[] = [
  { items: [{ label: 'Tổng quan', value: 'dashboard' }] },
  {
    title: 'Quản lý Seller',
    items: [
      { label: 'Danh sách seller', value: 'sellers', heading: 'Quản lý Seller' },
      { label: 'Duyệt hồ sơ seller', value: 'sellerReviews' },
      { label: 'Bài đăng của seller', value: 'sellerPosts' },
    ],
  },
  {
    title: 'Quản lý người dùng',
    // Hai mục cùng mở một màn hình (người dùng bên trái, hàng đợi bài bên phải)
    items: [
      { label: 'Người dùng', value: 'users', heading: 'Người dùng & Duyệt bài cộng đồng' },
      { label: 'Duyệt bài cộng đồng', value: 'community', heading: 'Người dùng & Duyệt bài cộng đồng' },
    ],
  },
  {
    title: 'Nội dung & đơn',
    items: [
      { label: 'Quản lý tour', value: 'tours' },
      { label: 'Đơn đặt tour', value: 'bookings' },
      { label: 'Bài viết', value: 'articles' },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const Brand = () => (
  <div className="px-2.5">
    <p className="text-lg font-bold text-slate-900">
      Go<span className="text-primary">Ready</span>
    </p>
    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Admin Console</p>
  </div>
);

const NavLinks: React.FC<{ page: AdminPage; badges: NavBadges; onSelect: (page: AdminPage) => void }> = ({ page, badges, onSelect }) => (
  <nav className="flex flex-col gap-4">
    {NAV_GROUPS.map((group, i) => (
      <div key={group.title ?? i} className="flex flex-col gap-0.5">
        {group.title && <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{group.title}</p>}
        {group.items.map((item) => (
          <button
            key={item.value}
            onClick={() => onSelect(item.value)}
            aria-current={page === item.value ? 'page' : undefined}
            className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2.5 text-left text-sm font-medium transition-colors ${
              page === item.value ? 'bg-white font-semibold text-slate-900 shadow-soft' : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            {item.label}
            {!!badges[item.value] && (
              <span className="min-w-[1.5rem] rounded-full bg-slate-700 px-1.5 py-0.5 text-center text-[11px] font-bold text-white">{badges[item.value]}</span>
            )}
          </button>
        ))}
      </div>
    ))}
  </nav>
);

const AdminLayout: React.FC<AdminLayoutProps> = ({ page, onNavigate, badges, adminName, onLogout, children }) => {
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const current = ALL_ITEMS.find((n) => n.value === page);

  return (
    <div className="min-h-screen bg-surface">
      <div className="flex min-h-screen">
        <aside className="hidden w-60 shrink-0 flex-col gap-5 bg-slate-200/70 px-3 py-6 lg:flex">
          <Brand />
          <NavLinks page={page} badges={badges} onSelect={onNavigate} />
        </aside>

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-100 bg-white/90 px-4 backdrop-blur sm:px-6">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 lg:hidden"
              aria-label="Mở menu"
            >
              ☰
            </button>
            <h1 className="min-w-0 flex-1 truncate text-xl font-bold text-slate-900">{current?.heading ?? current?.label}</h1>
            <div className="flex shrink-0 items-center gap-3">
              <span className="hidden text-sm text-slate-600 sm:inline">Xin chào, {adminName}</span>
              <button onClick={onLogout} className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:border-red-300 hover:text-red-500">
                Đăng xuất
              </button>
            </div>
          </header>

          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6">{children}</main>
        </div>
      </div>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileNavOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-64 flex-col gap-5 overflow-y-auto bg-slate-200 px-3 py-6">
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setMobileNavOpen(false)} className="text-slate-600" aria-label="Đóng menu">✕</button>
            </div>
            <NavLinks page={page} badges={badges} onSelect={(p) => { onNavigate(p); setMobileNavOpen(false); }} />
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLayout;
