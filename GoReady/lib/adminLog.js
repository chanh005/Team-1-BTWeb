import { logModeration } from './community/service.js';

// Nhật ký thao tác trên seller / tour / tài khoản. Dùng chung bảng community_moderation_log đã có (không thêm bảng):
// target_type = 'seller' | 'tour' | 'user'; cột admin_id là id của người thực hiện (Admin, hoặc người bán khi họ gửi).

export const logActivity = (pool, actorId, action, targetType, targetId, note = '') =>
  logModeration(pool, actorId, action, targetType, targetId, note);

// "Yêu cầu bổ sung" không đổi trạng thái hồ sơ (vẫn pending): nó còn hiệu lực khi là sự kiện mới nhất trong nhóm này
const INFO_ACTIONS = ['request_info', 'resubmit_seller', 'approve_seller', 'reject_seller'];

/** { sellerId: nội dung Admin yêu cầu bổ sung } cho những hồ sơ đang chờ người bán trả lời. */
export async function openInfoRequests(pool, sellerIds) {
  if (!sellerIds.length) return {};
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (target_id) target_id, action, reason FROM community_moderation_log
     WHERE target_type = 'seller' AND target_id = ANY($1) AND action = ANY($2)
     ORDER BY target_id, created_at DESC`,
    [sellerIds, INFO_ACTIONS],
  );
  return Object.fromEntries(rows.filter((r) => r.action === 'request_info').map((r) => [r.target_id, r.reason]));
}

/** Gắn `info_request` vào hồ sơ đang chờ duyệt (hồ sơ khác luôn là null). */
export async function withInfoRequest(pool, sellers) {
  const open = await openInfoRequests(pool, sellers.filter((s) => s.status === 'pending').map((s) => s.id));
  return sellers.map((s) => ({ ...s, info_request: open[s.id] ?? null }));
}
