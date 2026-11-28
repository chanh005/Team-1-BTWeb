import React from 'react';
import AdminLogin from './components/AdminLogin';
import AdminLayout, { type AdminPage } from './components/AdminLayout';
import Dashboard from './components/Dashboard';
import TourManagement from './components/TourManagement';
import BookingManagement from './components/BookingManagement';
import UserManagement from './components/UserManagement';
import ArticleManagement from './components/ArticleManagement';
import SellerDirectory from './components/SellerDirectory';
import SellerProfileReview from './components/SellerProfileReview';
import SellerPosts from './components/SellerPosts';
import CommunityModeration from './components/CommunityModeration';
import { ADMIN_EXPIRED_EVENT, api } from '../api';
import { addSheetToursIfMissing } from './importSheetTours';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { clearUserSiteAdminLogin } from '../session';
import { usePolledResource } from '../hooks/usePolledResource';
import type { BookingStatus, Tour } from '../types';

function App() {
  const [adminEmail, setAdminEmail] = useLocalStorage<string>('goready_admin_email', '');
  // Token Seller Center (ký ở server) để gọi API duyệt hồ sơ / tour. Rỗng nếu đăng nhập từ phiên cũ.
  const [adminToken, setAdminToken] = useLocalStorage<string>('goready_admin_token', '');
  const [page, setPage] = React.useState<AdminPage>('dashboard');
  // Seller mở sẵn trong "Danh sách seller" (bấm "Xem" ở Tổng quan)
  const [focusSellerId, setFocusSellerId] = React.useState('');

  const { data: toursData, refresh: refreshTours } = usePolledResource(api.getTours);
  const { data: bookingsData, refresh: refreshBookings } = usePolledResource(api.getBookings);
  const { data: usersData, refresh: refreshUsers } = usePolledResource(api.getUsers);
  const tours = toursData ?? [];
  const bookings = bookingsData ?? [];
  const users = usersData ?? [];
  // Số liệu Tổng quan và huy hiệu trên sidebar: hỏi lại mỗi 15 giây và ngay sau mỗi thao tác duyệt
  const { data: overview, refresh: refreshOverview } = usePolledResource(
    () => (adminToken ? api.adminOverview() : Promise.resolve(null)),
    15000,
  );
  React.useEffect(() => { void refreshOverview(); }, [adminToken, page, refreshOverview]);

  // First time only: the tours of the Google Sheet are added to the database by themselves, so they appear in
  // Quản lý Tour like any other tour (the rules are in addSheetToursIfMissing). Waits for the first tour list.
  const [sheetNotice, setSheetNotice] = React.useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const sheetSyncStarted = React.useRef(false);
  React.useEffect(() => {
    if (!adminEmail || toursData === null || sheetSyncStarted.current) return;
    sheetSyncStarted.current = true;
    addSheetToursIfMissing(toursData)
      .then(async ({ created, failed }) => {
        if (created === 0 && failed.length === 0) return;
        await refreshTours();
        const failedText = failed.length ? ` ${failed.length} tour lỗi (${failed.map((f) => f.code).join(', ')}): ${failed[0].message}` : '';
        setSheetNotice({ tone: failed.length ? 'warn' : 'ok', text: `Đã tự động thêm ${created} tour từ Google Sheet vào danh sách.${failedText}` });
      })
      .catch((err) => console.warn('Không đọc được Google Sheet để thêm tour:', err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminEmail, toursData]);

  const adminUser = adminEmail ? users.find((u) => u.email.toLowerCase() === adminEmail.toLowerCase()) ?? null : null;

  // If the signed-in account loses admin rights or gets locked (picked up on the next poll), sign them out.
  React.useEffect(() => {
    if (!adminEmail || usersData === null) return; // not logged in, or account list hasn't loaded yet
    if (!adminUser || adminUser.role !== 'admin' || adminUser.status === 'locked') {
      setAdminEmail('');
      clearUserSiteAdminLogin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminUser, adminEmail, usersData]);

  // Phiên Admin cũ (đăng nhập trước khi có token) hoặc token hết hạn: đăng xuất để đăng nhập lại, vì các thao tác ghi cần token
  React.useEffect(() => {
    if (adminEmail && !adminToken) {
      setAdminEmail('');
      clearUserSiteAdminLogin();
      return;
    }
    const onExpired = () => { setAdminEmail(''); setAdminToken(''); clearUserSiteAdminLogin(); };
    window.addEventListener(ADMIN_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(ADMIN_EXPIRED_EVENT, onExpired);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminEmail, adminToken]);

  const handleAdminLogin = async (email: string, password: string) => {
    const account = await api.login(email, password);
    if (account.role !== 'admin') {
      throw new Error('not_admin');
    }
    // Token cần cho mọi thao tác ghi (tour, người dùng, duyệt hồ sơ): không lấy được thì không cho vào trang Admin
    const { token } = await api.sellerLogin(email, password);
    setAdminToken(token);
    setAdminEmail(account.email);
  };
  const handleAdminLogout = () => {
    setAdminEmail('');
    setAdminToken('');
    clearUserSiteAdminLogin();
  };

  if (!adminEmail) {
    return <AdminLogin onLogin={handleAdminLogin} />;
  }

  // Logged in but the shared account list hasn't loaded/re-validated yet — avoid flashing the login form.
  if (!adminUser) {
    return <div className="grid min-h-screen place-items-center bg-surface text-sm text-slate-400">Đang tải...</div>;
  }

  const handleAddTour = async (tour: Tour) => {
    await api.createTour(tour);
    refreshTours();
  };
  const handleUpdateTour = async (tour: Tour) => {
    await api.updateTour(tour.id, tour);
    refreshTours();
  };
  const handleDeleteTour = async (tourId: string) => {
    await api.deleteTour(tourId);
    refreshTours();
  };
  const handleToggleHidden = async (tourId: string) => {
    await api.toggleTourHidden(tourId);
    refreshTours();
  };
  // Sets (not toggles) the flag, so a repeated request is harmless. Throws when the request fails: the caller rolls back
  const handleSetFeatured = async (tourId: string, isFeatured: boolean) => {
    await api.updateTour(tourId, { isFeatured });
    await refreshTours();
  };

  const handleChangeBookingStatus = async (bookingId: string, status: BookingStatus) => {
    await api.updateBookingStatus(bookingId, status);
    refreshBookings();
  };

  const handleToggleUserStatus = async (userId: string) => {
    await api.toggleUserStatus(userId);
    await refreshUsers();
    refreshOverview();
  };
  const handleChangeRole = async (userId: string, role: 'user' | 'admin') => {
    await api.adminChangeRole(userId, role);
    await refreshUsers();
    refreshOverview();
  };

  const navigate = (next: AdminPage) => {
    setFocusSellerId('');
    setPage(next);
  };

  return (
    <AdminLayout
      page={page}
      onNavigate={navigate}
      badges={{ sellerReviews: overview?.counts.sellers_pending, community: overview?.counts.posts_pending }}
      adminName={adminUser.name}
      onLogout={handleAdminLogout}
    >
      {page === 'dashboard' && (
        <Dashboard
          overview={overview}
          onOpenSeller={(id) => { setFocusSellerId(id); setPage('sellers'); }}
          onOpenCommunity={() => navigate('community')}
          onChanged={refreshOverview}
        />
      )}
      {page === 'sellers' && <SellerDirectory token={adminToken} initialSellerId={focusSellerId} onChanged={refreshOverview} />}
      {page === 'sellerReviews' && <SellerProfileReview token={adminToken} onChanged={refreshOverview} />}
      {page === 'sellerPosts' && <SellerPosts onChanged={refreshOverview} />}
      {(page === 'users' || page === 'community') && (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <UserManagement users={users} bookings={bookings} currentUserId={adminUser.id} onToggleStatus={handleToggleUserStatus} onChangeRole={handleChangeRole} />
          {/* Màn hình hẹp xếp dọc: vào từ "Duyệt bài cộng đồng" thì hàng đợi lên trước */}
          <div className={page === 'community' ? 'order-first xl:order-none' : ''}>
            <CommunityModeration counts={overview?.counts} onChanged={refreshOverview} />
          </div>
        </div>
      )}
      {page === 'tours' && (
        <TourManagement tours={tours} onAdd={handleAddTour} onUpdate={handleUpdateTour} onDelete={handleDeleteTour} onToggleHidden={handleToggleHidden} onSetFeatured={handleSetFeatured}
          notice={sheetNotice}
          onDismissNotice={() => setSheetNotice(null)}
        />
      )}
      {page === 'articles' && <ArticleManagement actor={{ id: adminUser.id, email: adminUser.email }} />}
      {page === 'bookings' && <BookingManagement bookings={bookings} tours={tours} onChangeStatus={handleChangeBookingStatus} />}
    </AdminLayout>
  );
}

export default App;
