import React from 'react';
import { api, type AdminOverview, type ModerationPost } from '../../api';
import { COMMUNITY_CONFIG } from '../../../lib/community/config.js';
import { Empty, ErrorText, Modal, ReasonBox, Tabs, btn, btnDanger, btnPrimary, card, dateTime, useAction, useLoad } from './shared';

type Tab = 'pending' | 'published' | 'rejected';

const meta = (p: ModerationPost) =>
  [`Tác giả: ${p.author_name}`, dateTime(p.createdAt), p.tour_name ? `Gắn tour: ${p.tour_name}` : '', p.rating ? `${p.rating}★` : '']
    .filter(Boolean)
    .join(' · ');

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Nội dung do người dùng viết: hiển thị trong iframe sandbox (không chạy script, không đọc được token của Admin). */
const PostPreview: React.FC<{ post: ModerationPost; onClose: () => void }> = ({ post, onClose }) => {
  const images = [post.coverImage, ...post.media.map((m) => m.url)].filter((u): u is string => Boolean(u));
  const doc = `<!doctype html><meta charset="utf-8"><style>body{font:14px/1.6 system-ui,sans-serif;color:#334155;margin:0;word-wrap:break-word}img{max-width:100%;height:auto;border-radius:8px}</style>${
    post.contentHtml
  }${[...new Set(images)].map((u) => `<p><img src="${escapeAttr(u)}" alt=""></p>`).join('')}`;
  return (
    <Modal title={post.title} onClose={onClose}>
      <p className="text-xs text-slate-500">{meta(post)}{post.author_email ? ` · ${post.author_email}` : ''}</p>
      <iframe title="Nội dung bài viết" sandbox="" srcDoc={doc} className="mt-3 h-[55vh] w-full rounded-lg border border-slate-200" />
    </Modal>
  );
};

const PostCard: React.FC<{ post: ModerationPost; onDone: () => void; onView: () => void }> = ({ post: p, onDone, onView }) => {
  const [rejecting, setRejecting] = React.useState(false);
  const { busy, error, run } = useAction();
  return (
    <li className="rounded-xl border border-slate-200 p-3.5">
      <p className="font-semibold text-slate-900">{p.title}</p>
      <p className="mt-0.5 text-xs text-slate-500">{meta(p)}</p>
      <p className="mt-2 line-clamp-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">{p.excerpt}</p>
      {p.rejectReason && (
        <p className={`mt-2 text-xs ${p.status === 'pending' ? 'text-amber-700' : 'text-red-600'}`}>
          {p.status === 'rejected' ? `Lý do từ chối: ${p.rejectReason}` : p.rejectReason}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        {p.status !== 'published' && (
          <button disabled={busy} onClick={() => run(async () => { await api.adminModeratePost(p.id, 'approve'); onDone(); })} className={`${btnPrimary} flex-1`}>Duyệt</button>
        )}
        {p.status !== 'rejected' && (
          <button disabled={busy || rejecting} onClick={() => setRejecting(true)} className={`${btnDanger} flex-1`}>Từ chối</button>
        )}
        <button onClick={onView} className={btn}>Xem</button>
      </div>
      <ErrorText>{error}</ErrorText>
      {rejecting && (
        <ReasonBox
          label="Lý do từ chối (tác giả sẽ thấy)"
          confirmLabel="Xác nhận từ chối"
          suggestions={COMMUNITY_CONFIG.REJECT_REASONS.filter((r) => !r.startsWith('Khác'))}
          onConfirm={async (reason) => { await api.adminModeratePost(p.id, 'reject', reason); onDone(); }}
          onCancel={() => setRejecting(false)}
        />
      )}
    </li>
  );
};

const CommunityModeration: React.FC<{ counts: AdminOverview['counts'] | undefined; onChanged: () => void }> = ({ counts, onChanged }) => {
  const [tab, setTab] = React.useState<Tab>('pending');
  const [viewing, setViewing] = React.useState<ModerationPost | null>(null);
  const { data, error, reload } = useLoad(() => api.adminListPosts(tab), [tab]);
  const done = () => { void reload(); onChanged(); };

  // Có bài mới gửi (số chờ duyệt trên Tổng quan đổi) thì tải lại hàng đợi
  const pendingCount = counts?.posts_pending;
  const seen = React.useRef(pendingCount);
  React.useEffect(() => {
    if (seen.current !== undefined && seen.current !== pendingCount) void reload();
    seen.current = pendingCount;
  }, [pendingCount, reload]);

  return (
    <section className={card}>
      <h2 className="text-base font-bold text-slate-900">Duyệt bài cộng đồng</h2>
      <div className="mt-3">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'pending', label: 'Chờ duyệt', count: counts?.posts_pending },
            { value: 'published', label: 'Đã duyệt', count: counts?.posts_published },
            { value: 'rejected', label: 'Đã từ chối', count: counts?.posts_rejected },
          ]}
        />
      </div>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Empty>Đang tải...</Empty>}
      {data && data.items.length === 0 && <Empty>Không có bài nào ở mục này.</Empty>}
      <ul className="mt-3 flex flex-col gap-3">
        {data?.items.map((p) => <PostCard key={p.id} post={p} onDone={done} onView={() => setViewing(p)} />)}
      </ul>
      {data && data.pagination.total > data.items.length && (
        <p className="mt-3 text-center text-xs text-slate-400">Đang hiện {data.items.length} / {data.pagination.total} bài.</p>
      )}
      {viewing && <PostPreview post={viewing} onClose={() => setViewing(null)} />}
    </section>
  );
};

export default CommunityModeration;
