import { Router } from 'express';
import { getPool } from '../../../lib/db.js';
import { requireUser } from '../../../lib/seller.js';
import {
  getAdminOverview, listSellerAccounts, getSellerAccount, requestSellerInfo, setAdminTourHidden, changeUserRole,
} from '../../../lib/admin.js';

// /api/admin/* — toàn bộ router chỉ dành cho Admin (token ký ở server, vai trò lấy mới từ DB)
const router = Router();
const pool = getPool();
const wrap = (handler) => (req, res, next) => handler(req, res).catch(next);

router.use((req, _res, next) => {
  requireUser(pool, req.headers.authorization, 'admin').then((admin) => { req.admin = admin; next(); }, next);
});

router.get('/overview', wrap(async (_req, res) => res.json(await getAdminOverview(pool))));
router.get('/sellers', wrap(async (_req, res) => res.json(await listSellerAccounts(pool))));
router.get('/sellers/:id', wrap(async (req, res) => res.json(await getSellerAccount(pool, req.params.id))));
router.post('/sellers/:id/request-info', wrap(async (req, res) => {
  res.json(await requestSellerInfo(pool, req.params.id, req.body?.message, req.admin.id));
}));
router.patch('/tours/:id/hidden', wrap(async (req, res) => {
  res.json(await setAdminTourHidden(pool, req.params.id, req.body?.hidden, req.admin.id));
}));
router.patch('/users/:id/role', wrap(async (req, res) => {
  res.json(await changeUserRole(pool, req.params.id, req.body?.role, req.admin));
}));

export default router;
