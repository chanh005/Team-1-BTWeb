import { SellerError, getSellerByUser } from './seller.js';
import { logActivity } from './adminLog.js';

// Số liệu và thao tác cho trang Admin: Tổng quan, Quản lý Seller, đổi vai trò. Quyền admin được kiểm tra ở route.

const MONTH_VN = (expr) => `date_trunc('month', (${expr}) AT TIME ZONE 'Asia/Ho_Chi_Minh')`;

// Ngày gửi duyệt lần đầu của một bài (tour của người bán). Bài có từ trước khi ghi nhật ký thì lấy tạm updated_at.
const SUBMITTED_AT = `COALESCE(
  (SELECT MIN(l.created_at::timestamptz) FROM community_moderation_log l
    WHERE l.target_type = 'tour' AND l.target_id = t.id AND l.action = 'submit_tour'),
  t.updated_at)`;

const SELLER_ACCOUNTS_SQL = `
  SELECT s.id, s.user_id, s.business_name, s.status, s.created_at, u.email, u.phone, u.status AS user_status,
    (SELECT COUNT(*) FROM tours t WHERE t.seller_id = s.id AND t.status <> 'draft')::int AS tour_count,
    (SELECT COUNT(*) FROM tours t WHERE t.seller_id = s.id AND t.status <> 'draft'
       AND ${MONTH_VN(SUBMITTED_AT)} = ${MONTH_VN('NOW()')})::int AS posts_this_month,
    (SELECT MAX(l.created_at) FROM community_moderation_log l
      WHERE l.target_type = 'seller' AND l.target_id = s.id AND l.action IN ('approve_seller', 'reject_seller')) AS reviewed_at
  FROM sellers s JOIN users u ON u.id = s.user_id`;

export async function listSellerAccounts(pool) {
  const { rows } = await pool.query(`${SELLER_ACCOUNTS_SQL} ORDER BY s.created_at DESC`);
  const { rows: asked } = await pool.query(
    `SELECT DISTINCT ON (target_id) target_id, action FROM community_moderation_log
     WHERE target_type = 'seller' AND action IN ('request_info', 'resubmit_seller', 'approve_seller', 'reject_seller')
     ORDER BY target_id, created_at DESC`,
  );
  const waiting = new Set(asked.filter((r) => r.action === 'request_info').map((r) => r.target_id));
  return rows.map((r) => ({ ...r, waiting_info: r.status === 'pending' && waiting.has(r.id) }));
}

const ACTION_TEXT = {
  approve_seller: 'Admin duyệt hồ sơ',
  reject_seller: 'Admin từ chối hồ sơ',
  request_info: 'Admin yêu cầu bổ sung hồ sơ',
  resubmit_seller: 'Người bán gửi lại hồ sơ',
  submit_tour: 'Gửi duyệt tour',
  approve_tour: 'Admin duyệt tour',
  reject_tour: 'Admin từ chối tour',
  hide_tour: 'Admin ẩn tour',
  show_tour: 'Admin hiện lại tour',
  lock_user: 'Admin khóa tài khoản',
  unlock_user: 'Admin mở khóa tài khoản',
};

const iso = (v) => (v ? new Date(v).toISOString() : null);

/** Toàn bộ dữ liệu cho panel "Chi tiết seller": hồ sơ, tour và dòng thời gian hoạt động. */
export async function getSellerAccount(pool, sellerId) {
  const { rows } = await pool.query(`${SELLER_ACCOUNTS_SQL} WHERE s.id = $1`, [sellerId]);
  const account = rows[0];
  if (!account) throw new SellerError('Không tìm thấy hồ sơ', 404);

  const profile = await getSellerByUser(pool, account.user_id);
  const { rows: tours } = await pool.query(
    `SELECT t.id, t.name, t.destination, t.price, t.status, COALESCE(t.hidden, FALSE) AS hidden, t.reject_reason,
       CASE WHEN t.status <> 'draft' THEN ${SUBMITTED_AT} END AS submitted_at
     FROM tours t WHERE t.seller_id = $1 ORDER BY t.updated_at DESC`,
    [sellerId],
  );

  const { rows: logs } = await pool.query(
    `SELECT action, target_id, reason, created_at FROM community_moderation_log
     WHERE (target_type = 'seller' AND target_id = $1)
        OR (target_type = 'tour' AND target_id = ANY($2))
        OR (target_type = 'user' AND target_id = $3)
     ORDER BY created_at DESC LIMIT 40`,
    [sellerId, tours.map((t) => t.id), account.user_id],
  );
  const { rows: bookings } = await pool.query(
    `SELECT b."bookingCode", b."createdAt", b.confirmed_at, b.completed_at, t.name AS tour_name
     FROM bookings b JOIN tours t ON t.id = b."tourId" WHERE t.seller_id = $1 ORDER BY b."createdAt" DESC LIMIT 20`,
    [sellerId],
  );

  const tourName = new Map(tours.map((t) => [t.id, t.name]));
  const activity = [
    { at: iso(account.created_at), text: 'Đăng ký tài khoản người bán', note: '' },
    ...logs.map((l) => ({
      at: l.created_at,
      text: [ACTION_TEXT[l.action] ?? l.action, tourName.get(l.target_id)].filter(Boolean).join(': '),
      note: l.reason ?? '',
    })),
    ...bookings.flatMap((b) =>
      [[b.createdAt, 'Có đơn đặt mới'], [b.confirmed_at, 'Xác nhận đơn'], [b.completed_at, 'Hoàn thành đơn']]
        .filter(([at]) => at)
        .map(([at, text]) => ({ at: iso(at), text: `${text} ${b.bookingCode ?? ''}: ${b.tour_name}`, note: '' })),
    ),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 40);

  return { account: { ...account, waiting_info: Boolean(profile.info_request) }, profile, tours, activity };
}

export async function requestSellerInfo(pool, sellerId, message, adminId) {
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text) throw new SellerError('Vui lòng ghi nội dung cần bổ sung', 422);
  const { rows } = await pool.query('SELECT status FROM sellers WHERE id = $1', [sellerId]);
  if (!rows[0]) throw new SellerError('Không tìm thấy hồ sơ', 404);
  if (rows[0].status !== 'pending') throw new SellerError('Chỉ yêu cầu bổ sung với hồ sơ đang chờ duyệt', 409);
  await logActivity(pool, adminId, 'request_info', 'seller', sellerId, text);
  return { success: true };
}

/**
 * Admin ẩn / hiện bài của người bán bằng cờ tours.hidden. Khác với trạng thái 'hidden' do người bán tự đặt:
 * người bán không gỡ được cờ này. Không đổi updated_at.
 */
export async function setAdminTourHidden(pool, tourId, hidden, adminId) {
  if (typeof hidden !== 'boolean') throw new SellerError('Thiếu trạng thái ẩn / hiện', 422);
  const { rowCount } = await pool.query(
    "UPDATE tours SET hidden = $2 WHERE id = $1 AND seller_id IS NOT NULL AND status <> 'draft'",
    [tourId, hidden],
  );
  if (!rowCount) throw new SellerError('Không tìm thấy bài đăng', 404);
  await logActivity(pool, adminId, hidden ? 'hide_tour' : 'show_tour', 'tour', tourId);
  return { id: tourId, hidden };
}

/** Số liệu thật cho Tổng quan và huy hiệu trên sidebar. */
export async function getAdminOverview(pool) {
  const [counts, profiles, tourGroups, posts] = await Promise.all([
    pool.query(`SELECT
      (SELECT COUNT(*) FROM sellers WHERE status = 'approved')::int AS sellers_approved,
      (SELECT COUNT(*) FROM sellers WHERE status = 'pending')::int AS sellers_pending,
      (SELECT COUNT(*) FROM sellers WHERE status = 'rejected')::int AS sellers_rejected,
      (SELECT COUNT(*) FROM tours WHERE seller_id IS NOT NULL AND status = 'pending_review')::int AS tours_pending,
      (SELECT COUNT(*) FROM tours WHERE seller_id IS NOT NULL AND status = 'active' AND hidden IS NOT TRUE)::int AS tours_selling,
      (SELECT COUNT(*) FROM community_posts WHERE status = 'pending')::int AS posts_pending,
      (SELECT COUNT(*) FROM community_posts WHERE status = 'published')::int AS posts_published,
      (SELECT COUNT(*) FROM community_posts WHERE status = 'rejected')::int AS posts_rejected,
      (SELECT COUNT(*) FROM users)::int AS users_total,
      (SELECT COUNT(*) FROM users WHERE status IS DISTINCT FROM 'locked')::int AS users_active,
      (SELECT COUNT(*) FROM users WHERE status IS DISTINCT FROM 'locked' AND role = 'seller')::int AS active_seller_accounts,
      (SELECT COUNT(*) FROM users WHERE status IS DISTINCT FROM 'locked' AND COALESCE(role, 'user') = 'user')::int AS active_buyer_accounts`),
    pool.query(`SELECT id AS seller_id, business_name, created_at AS at FROM sellers WHERE status = 'pending' ORDER BY created_at LIMIT 6`),
    pool.query(`SELECT s.id AS seller_id, s.business_name, MIN(t.updated_at) AS at, COUNT(*)::int AS tour_count
      FROM tours t JOIN sellers s ON s.id = t.seller_id WHERE t.status = 'pending_review'
      GROUP BY s.id, s.business_name ORDER BY at LIMIT 6`),
    pool.query(`SELECT id, title, author_name, created_at FROM community_posts WHERE status = 'pending' ORDER BY created_at LIMIT 5`),
  ]);

  const attention = [
    ...profiles.rows.map((r) => ({ ...r, type: 'profile', tour_count: 0 })),
    ...tourGroups.rows.map((r) => ({ ...r, type: 'tours' })),
  ].sort((a, b) => new Date(a.at) - new Date(b.at)).slice(0, 6);

  return { counts: counts.rows[0], attention, pending_posts: posts.rows };
}

/** Đổi vai trò User ↔ Admin. Vai trò Seller gắn với hồ sơ doanh nghiệp nên không đổi tay được. */
export async function changeUserRole(pool, userId, role, admin) {
  if (role !== 'user' && role !== 'admin') throw new SellerError('Chỉ đổi được giữa User và Admin', 422);
  if (userId === admin.id) throw new SellerError('Không thể tự đổi vai trò của chính mình', 409);
  const { rows } = await pool.query('SELECT role, status, password_hash FROM users WHERE id = $1', [userId]);
  const target = rows[0];
  if (!target) throw new SellerError('Không tìm thấy người dùng', 404);
  if (target.role === 'seller') throw new SellerError('Tài khoản người bán gắn với hồ sơ doanh nghiệp, không đổi vai trò được', 409);
  if (role === 'admin') {
    // Tài khoản không có mật khẩu thì ai biết email cũng đăng nhập được: không cho lên Admin
    if (!target.password_hash) throw new SellerError('Tài khoản này chưa có mật khẩu nên không thể làm Admin', 409);
    if (target.status === 'locked') throw new SellerError('Hãy mở khóa tài khoản trước khi đổi sang Admin', 409);
  }
  await pool.query('UPDATE users SET role = $2 WHERE id = $1', [userId, role]);
  await logActivity(pool, admin.id, 'change_role', 'user', userId, `${target.role ?? 'user'} → ${role}`);
  return { id: userId, role };
}
