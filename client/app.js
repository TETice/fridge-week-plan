// 冰箱一周计划 · 原生 JS 前端（无框架、无外部资源）
// 视觉全部原创 SVG/CSS；数据走服务端 11 个 action，增删改即时保存。
const $ = sel => document.querySelector(sel);
const app = $('#app');

const ACTIVITIES = [
  { id: 'movie',   label: '看电影',   c1: '#f6c453', c2: '#e08a2e', icon: '<rect x="6" y="18" width="52" height="28" rx="5" fill="#fff7e0"/><path d="M18 18v28M46 18v28" stroke="#e08a2e" stroke-width="3" stroke-dasharray="4 4"/><path d="M28 26l12 6-12 6z" fill="#b3541e"/>' },
  { id: 'fitness', label: '健身',     c1: '#8fd0a8', c2: '#4c9a6c', icon: '<circle cx="32" cy="14" r="7" fill="#fff7e0"/><path d="M32 22v16M32 27l-13-6M32 27l13-6M32 38l-9 14M32 38l9 14" stroke="#fff7e0" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M8 14v14M14 17v8M56 14v14M50 17v8M8 21h6M50 21h6" stroke="#2f5d43" stroke-width="5" stroke-linecap="round"/>' },
  { id: 'trip',    label: '出去玩',   c1: '#7fc8bc', c2: '#3f8f83', icon: '<path d="M20 58V26a12 12 0 0 1 24 0v32z" fill="#fff7e0"/><path d="M20 34h24M26 58V44h12v14" stroke="#3f8f83" stroke-width="4" fill="none"/><path d="M26 15a6 6 0 0 1 12 0" stroke="#2f6f66" stroke-width="4" fill="none"/>' },
  { id: 'food',    label: '吃饭',     c1: '#f2a65a', c2: '#d96f4e', icon: '<path d="M8 34h48a24 18 0 0 1-48 0z" fill="#fff7e0"/><path d="M14 34q6-7 12 0t12 0 12 0" stroke="#d96f4e" stroke-width="4" fill="none"/><path d="M24 24c-3-4 3-6 0-10M36 24c-3-4 3-6 0-10" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M42 12l12-6M46 18l11-4" stroke="#8a4a2b" stroke-width="3.5" stroke-linecap="round"/>' },
  { id: 'reading', label: '读书',     c1: '#a8c3e8', c2: '#6d8fc4', icon: '<path d="M32 16C24 10 14 10 8 13v38c6-3 16-3 24 3 8-6 18-6 24-3V13c-6-3-16-3-24 3z" fill="#fffdf2"/><path d="M32 16v38" stroke="#6d8fc4" stroke-width="3"/><path d="M14 22c4-1 8-1 12 1M14 30c4-1 8-1 12 1M38 23c4-2 8-2 12-1M38 31c4-2 8-2 12-1" stroke="#9db8dd" stroke-width="3" fill="none" stroke-linecap="round"/>' },
  { id: 'game',    label: '打游戏',   c1: '#b8a9e8', c2: '#7d6bc4', icon: '<path d="M14 24h36a12 14 0 0 1 10 20c-2 5-8 6-12 2l-4-4H20l-4 4c-4 4-10 3-12-2a12 14 0 0 1 10-20z" fill="#fff7e0"/><path d="M20 30v10M15 35h10" stroke="#7d6bc4" stroke-width="4" stroke-linecap="round"/><circle cx="44" cy="31" r="3.4" fill="#d96f4e"/><circle cx="51" cy="38" r="3.4" fill="#4c9a6c"/>' },
  { id: 'friends', label: '见朋友',   c1: '#f4a9b8', c2: '#d96f8a', icon: '<circle cx="23" cy="20" r="8" fill="#fff7e0"/><circle cx="43" cy="20" r="8" fill="#ffe3ec"/><path d="M9 54c1-11 7-16 14-16s13 5 14 16z" fill="#fff7e0"/><path d="M31 54c1-11 6-16 12-16s12 5 13 16z" fill="#ffe3ec"/><path d="M32 34c-2-3-7-1-7 2 0 3 4 5 7 8 3-3 7-5 7-8 0-3-5-5-7-2z" fill="#d94f70"/>' },
  { id: 'tidy',    label: '整理房间', c1: '#e8d29a', c2: '#c2a15a', icon: '<path d="M10 32L32 12l22 20" stroke="#fff7e0" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M17 30v24h30V30" fill="#fff7e0"/><rect x="27" y="40" width="10" height="14" fill="#c2a15a"/><path d="M48 34l8 18M44 52l14-2-3 7H47z" stroke="#8a6a35" stroke-width="3.5" fill="#e8d29a"/>' },
  { id: 'wave',    label: '去浪',     c1: '#8fd3e8', c2: '#4a9ec4', icon: '<circle cx="46" cy="17" r="9" fill="#ffd75e"/><path d="M4 38q8-9 16 0t16 0 16 0 12 0M4 50q8-9 16 0t16 0 16 0 12 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>' },
];
const activityById = new Map(ACTIVITIES.map(a => [a.id, a]));
const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const WHO_COLORS = ['#d96f4e', '#4c9a6c', '#6d8fc4', '#d96f8a', '#c2a15a', '#3f8f83'];
const colorFor = id => WHO_COLORS[[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % WHO_COLORS.length];

const state = {
  view: 'far',
  weekStart: mondayOf(new Date()),
  plans: [], photos: [], messages: [],
  users: [], me: { id: 'guest', name: '访客', role: 'guest' },
  selected: null, // {kind:'tray',activityId} | {kind:'plan',id}
  lightboxIndex: 0,
};
const canWrite = () => state.me.role === 'owner' || state.me.role === 'collaborator';

function mondayOf(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return fmt(d);
}
function fmt(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDays(weekStart, n) {
  const d = new Date(weekStart + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function action(name, args = {}) {
  const res = await fetch(`/api/actions/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-fridge-user': state.me.id },
    body: JSON.stringify(args),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body.error || `请求失败（${res.status}）`);
  return body.data;
}
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}
async function guard(fn) {
  try { await fn(); } catch (err) { toast(err.message); await refresh(); }
}

// ---------- 渲染 ----------
function magnetEl(activity, { plan = null, tray = false } = {}) {
  const btn = document.createElement('button');
  btn.className = 'magnet';
  btn.style.setProperty('--c1', activity.c1);
  btn.style.setProperty('--c2', activity.c2);
  btn.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${activity.icon}</svg>
    <span class="mag-label">${activity.label}</span>
    ${plan ? `<span class="mag-who" style="--who:${colorFor(plan.createdBy)}">${esc(plan.createdByName)}</span>` : ''}`;
  btn.title = tray ? `拖到某一天，或点选后点日期：${activity.label}`
    : `${activity.label} · ${plan.createdByName} 填的，长按挪天/收回`;
  btn.dataset.activityId = activity.id;
  if (plan) btn.dataset.planId = plan.id;
  if (state.selected &&
      ((tray && state.selected.kind === 'tray' && state.selected.activityId === activity.id) ||
       (plan && state.selected.kind === 'plan' && state.selected.id === plan.id))) {
    btn.classList.add('selected');
  }
  attachMagnetPointer(btn, { activity, plan, tray });
  return btn;
}

function renderDays(animate = false) {
  const today = fmt(new Date());
  const wrap = $('#days');
  wrap.innerHTML = '';
  DAY_NAMES.forEach((name, day) => {
    const date = addDays(state.weekStart, day);
    const row = document.createElement('div');
    row.className = 'day' + (fmt(date) === today ? ' today' : '') + (animate ? ' slide-in' : '');
    row.dataset.day = day;
    row.innerHTML = `<span class="day-name">${name}</span>
      <span class="day-date">${date.getMonth() + 1}/${date.getDate()}</span>
      <div class="magnets"></div>`;
    const box = row.querySelector('.magnets');
    state.plans.filter(p => p.day === day)
      .sort((a, b) => a.createdAt - b.createdAt)
      .forEach(plan => box.append(magnetEl(activityById.get(plan.activityId), { plan })));
    row.addEventListener('click', ev => {
      if (ev.target.closest('.magnet') || !state.selected) return;
      placeSelected(day);
    });
    wrap.append(row);
  });
  const end = addDays(state.weekStart, 6);
  $('#weekLabel').textContent =
    `${state.weekStart.slice(5).replace('-', '/')} – ${end.getMonth() + 1}/${end.getDate()}`;
  renderStrip();
}

function renderStrip() {
  const today = fmt(new Date());
  $('#weekStrip').innerHTML = DAY_NAMES.map((name, day) => {
    const date = addDays(state.weekStart, day);
    const plans = state.plans.filter(p => p.day === day);
    const lines = plans.length
      ? plans.map(p => `<p>${activityById.get(p.activityId).label} · ${esc(p.createdByName)}</p>`).join('')
      : '<p class="none">还没安排</p>';
    return `<div class="strip-day ${fmt(date) === today ? 'today' : ''}">
      <h4>${name} ${date.getMonth() + 1}/${date.getDate()}</h4>${lines}</div>`;
  }).join('');
}

function renderTray() {
  const tray = $('#tray');
  tray.innerHTML = '';
  ACTIVITIES.forEach(a => tray.append(magnetEl(a, { tray: true })));
}

// 软木板上的钉位：固定散布，避免互相遮挡；数量多时缩小。
const PIN_SPOTS = [
  [4, 6, -3], [36, 4, 2], [68, 7, -2], [8, 48, 2.5], [40, 46, -2.5], [70, 50, 3],
  [22, 26, 1.5], [55, 27, -3.5], [4, 74, -1.5], [36, 72, 2], [68, 75, -2.5], [24, 58, 3],
];
function renderBoard() {
  const face = $('#boardFace');
  face.innerHTML = '';
  const items = [
    ...state.photos.map(p => ({ kind: 'photo', item: p })),
    ...state.messages.map(m => ({ kind: 'message', item: m })),
  ].sort((a, b) => a.item.createdAt - b.item.createdAt);
  if (!items.length) {
    face.innerHTML = '<div class="board-empty">板子还空着，点进来贴照片和便签</div>';
    return;
  }
  items.forEach(({ kind, item }, i) => {
    const [x, y, tilt] = PIN_SPOTS[i % PIN_SPOTS.length];
    const cycle = Math.floor(i / PIN_SPOTS.length);
    const el = document.createElement(kind === 'photo' ? 'figure' : 'div');
    el.className = `pin-item ${kind === 'photo' ? 'polaroid' : 'sticky'}`;
    el.style.left = `calc(${x}% + ${cycle * 9}px)`;
    el.style.top = `calc(${y}% + ${cycle * 7}px)`;
    el.style.setProperty('--tilt', `${tilt}deg`);
    el.style.setProperty('--pin', colorFor(item.createdBy));
    if (kind === 'photo') {
      const when = new Date(item.createdAt);
      el.innerHTML = `<img src="${esc(item.url)}" alt="${esc(item.caption || '照片')}">
        <figcaption>${esc(item.caption || '')} ${esc(item.createdByName)} · ${when.getMonth() + 1}/${when.getDate()}</figcaption>`;
      el.addEventListener('click', ev => {
        if (ev.target.closest('.pin-remove') || state.view !== 'board') return;
        openLightbox(state.photos.findIndex(p => p.id === item.id));
      });
    } else {
      el.innerHTML = `${esc(item.text)}<small>—— ${esc(item.createdByName)}</small>`;
    }
    const remove = document.createElement('button');
    remove.className = 'pin-remove';
    remove.textContent = '✕';
    remove.title = kind === 'photo' ? '取下这张照片' : '取下这张便签';
    remove.addEventListener('click', ev => {
      ev.stopPropagation();
      guard(async () => {
        await action(kind === 'photo' ? 'deletephoto' : 'deletemessage', { id: item.id });
        await refresh();
        toast(kind === 'photo' ? '照片取下了' : '便签取下了');
      });
    });
    el.append(remove);
    face.append(el);
  });
}

function renderChrome() {
  app.dataset.view = state.view;
  $('#backBtn').classList.toggle('hidden', state.view === 'far');
  $('#fridgeBar').classList.toggle('hidden', state.view !== 'fridge');
  $('#boardBar').classList.toggle('hidden', state.view !== 'board');
  const badge = $('#roleBadge');
  badge.textContent = canWrite() ? '同权可编辑' : '只读访客';
  badge.classList.toggle('readonly', !canWrite());
  $('#clearBtn').disabled = !canWrite();
  $('#noteBtn').disabled = !canWrite();
}

async function refresh(animate = false) {
  const [week, photos, messages] = await Promise.all([
    action('getweek', { weekStart: state.weekStart }),
    action('listphotos'),
    action('listmessages'),
  ]);
  state.plans = week.plans;
  state.photos = photos.photos;
  state.messages = messages.messages;
  renderDays(animate);
  renderBoard();
  renderTray();
  renderChrome();
}

// ---------- 排程动作 ----------
async function placeSelected(day) {
  const sel = state.selected;
  state.selected = null;
  await guard(async () => {
    if (sel.kind === 'tray') {
      await action('addplan', { weekStart: state.weekStart, day, activityId: sel.activityId });
    } else {
      await action('moveplan', { id: sel.id, weekStart: state.weekStart, day });
    }
    await refresh();
    maybeCelebrate();
  });
}
function maybeCelebrate() {
  const days = new Set(state.plans.map(p => p.day));
  if (days.size < 7) return;
  const box = $('#celebrate');
  box.innerHTML = '';
  const colors = ['#f6c453', '#8fd0a8', '#f4a9b8', '#8fd3e8', '#b8a9e8'];
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement('i');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.7}s`;
    box.append(piece);
  }
  box.classList.remove('hidden');
  toast('这一周排满啦');
  setTimeout(() => box.classList.add('hidden'), 3600);
}

// ---------- 拖拽 / 点选 / 长按 ----------
function attachMagnetPointer(el, { activity, plan, tray }) {
  let startX = 0, startY = 0, dragging = false, ghost = null, longTimer = null, longFired = false;
  el.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    startX = ev.clientX; startY = ev.clientY; dragging = false; longFired = false;
    el.setPointerCapture(ev.pointerId);
    if (plan) {
      longTimer = setTimeout(() => { longFired = true; openMenu(plan, ev.clientX, ev.clientY); }, 520);
    }
  });
  el.addEventListener('pointermove', ev => {
    if (ev.buttons === 0) return;
    if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 9) {
      dragging = true;
      clearTimeout(longTimer);
      ghost = el.cloneNode(true);
      ghost.classList.add('drag-ghost');
      ghost.style.width = `${el.offsetWidth}px`;
      document.body.append(ghost);
      el.classList.add('dragging-src');
    }
    if (dragging && ghost) {
      ghost.style.left = `${ev.clientX}px`;
      ghost.style.top = `${ev.clientY}px`;
      document.querySelectorAll('.day.drop-hover, #tray.drop-hover')
        .forEach(n => n.classList.remove('drop-hover'));
      const target = dropTarget(ev.clientX, ev.clientY);
      if (target) target.classList.add('drop-hover');
    }
  });
  el.addEventListener('pointerup', async ev => {
    clearTimeout(longTimer);
    if (longFired) return;
    if (dragging) {
      const target = dropTarget(ev.clientX, ev.clientY);
      ghost?.remove(); ghost = null;
      el.classList.remove('dragging-src');
      document.querySelectorAll('.drop-hover').forEach(n => n.classList.remove('drop-hover'));
      if (!target) return;
      if (target.id === 'tray') {
        if (plan) await guard(async () => {
          await action('deleteplan', { id: plan.id });
          await refresh(); toast('收回来了');
        });
        return;
      }
      const day = Number(target.dataset.day);
      if (plan && plan.day === day && plan.weekStart === state.weekStart) return;
      state.selected = tray ? { kind: 'tray', activityId: activity.id } : { kind: 'plan', id: plan.id };
      await placeSelected(day);
      return;
    }
    // 点选：再点日期落位；点已选中的取消。
    if (state.view === 'far') { setView('fridge'); return; }
    const next = tray ? { kind: 'tray', activityId: activity.id } : { kind: 'plan', id: plan.id };
    const same = JSON.stringify(state.selected) === JSON.stringify(next);
    state.selected = same ? null : next;
    renderDays(); renderTray();
    if (state.selected) toast(`选了「${activity.label}」，再点一天放上去`);
  });
  el.addEventListener('pointercancel', () => {
    clearTimeout(longTimer);
    ghost?.remove(); ghost = null;
    el.classList.remove('dragging-src');
  });
  el.addEventListener('contextmenu', ev => {
    if (!plan) return;
    ev.preventDefault();
    openMenu(plan, ev.clientX, ev.clientY);
  });
}
function dropTarget(x, y) {
  const under = document.elementFromPoint(x, y);
  return under?.closest('.day') || under?.closest('#tray') || null;
}

function openMenu(plan, x, y) {
  const menu = $('#menu');
  const activity = activityById.get(plan.activityId);
  menu.innerHTML = `<h5>${activity.label} · ${esc(plan.createdByName)} 填的</h5>` +
    DAY_NAMES.map((name, day) =>
      `<button data-day="${day}" ${day === plan.day ? 'disabled' : ''}>挪到${name}</button>`).join('') +
    '<button data-remove="1" class="danger">收回这枚贴</button>';
  menu.classList.remove('hidden');
  menu.style.left = `${Math.min(x, innerWidth - 190)}px`;
  menu.style.top = `${Math.min(y, innerHeight - 360)}px`;
  menu.querySelectorAll('button').forEach(btn => btn.addEventListener('click', async () => {
    menu.classList.add('hidden');
    await guard(async () => {
      if (btn.dataset.remove) await action('deleteplan', { id: plan.id });
      else await action('moveplan', { id: plan.id, weekStart: state.weekStart, day: Number(btn.dataset.day) });
      await refresh();
      maybeCelebrate();
    });
  }));
}
document.addEventListener('click', ev => {
  if (!ev.target.closest('#menu')) $('#menu').classList.add('hidden');
});

// ---------- 视图切换 ----------
function setView(view) {
  state.view = view;
  state.selected = null;
  renderChrome(); renderDays(); renderTray();
}
$('#fridge').addEventListener('click', ev => {
  if (state.view !== 'fridge' && !ev.target.closest('.magnet')) setView('fridge');
});
$('#board').addEventListener('click', ev => {
  if (state.view !== 'board' && !ev.target.closest('.pin-remove')) setView('board');
});
$('#backBtn').addEventListener('click', () => setView('far'));
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { $('#lightbox').classList.add('hidden'); setView('far'); }
});

// ---------- 周切换 / 清空 / 导出 ----------
async function shiftWeek(n) {
  state.weekStart = fmt(addDays(state.weekStart, n * 7));
  await guard(() => refresh(true));
}
$('#prevWeek').addEventListener('click', () => shiftWeek(-1));
$('#nextWeek').addEventListener('click', () => shiftWeek(1));
$('#thisWeek').addEventListener('click', async () => {
  state.weekStart = mondayOf(new Date());
  await guard(() => refresh(true));
});
$('#clearBtn').addEventListener('click', async () => {
  if (!state.plans.length) return toast('这一周本来就是空的');
  if (!confirm(`清空 ${state.weekStart} 这一周的 ${state.plans.length} 枚冰箱贴？`)) return;
  await guard(async () => {
    await action('clearweek', { weekStart: state.weekStart });
    await refresh();
    toast('整周清空了');
  });
});
$('#exportBtn').addEventListener('click', () => {
  const canvas = document.createElement('canvas');
  canvas.width = 1200; canvas.height = 760;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 760);
  grad.addColorStop(0, '#d7e0e4'); grad.addColorStop(1, '#93a5ad');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1200, 760);
  ctx.fillStyle = '#37474e'; ctx.font = '700 40px sans-serif';
  ctx.fillText(`冰箱一周计划 · ${state.weekStart} 起`, 48, 66);
  DAY_NAMES.forEach((name, day) => {
    const y = 120 + day * 88;
    const date = addDays(state.weekStart, day);
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(40, y - 42, 1120, 76);
    ctx.fillStyle = '#43565e'; ctx.font = '700 30px sans-serif';
    ctx.fillText(`${name} ${date.getMonth() + 1}/${date.getDate()}`, 60, y + 6);
    const plans = state.plans.filter(p => p.day === day);
    ctx.font = '28px sans-serif';
    ctx.fillText(plans.length
      ? plans.map(p => `${activityById.get(p.activityId).label}（${p.createdByName}）`).join('、')
      : '还没安排', 270, y + 6);
  });
  const a = document.createElement('a');
  a.download = `冰箱一周计划-${state.weekStart}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
});

// ---------- 软木板：上传（压缩去 EXIF）/ 便签 / 灯箱 ----------
async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  // canvas 重绘只保留像素，EXIF 等元数据不会带过去。
  return canvas.toDataURL('image/jpeg', 0.85);
}
$('#photoInput').addEventListener('change', async ev => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  await guard(async () => {
    const dataUrl = await compressImage(file);
    await action('addphoto', { dataUrl, caption: $('#captionInput').value.trim() });
    $('#captionInput').value = '';
    await refresh();
    toast('照片钉上去了');
  });
});
$('#noteBtn').addEventListener('click', async () => {
  const text = $('#noteInput').value.trim();
  if (!text) return toast('先写点什么');
  await guard(async () => {
    await action('addmessage', { text });
    $('#noteInput').value = '';
    await refresh();
    toast('便签贴好了');
  });
});
function openLightbox(index) {
  if (!state.photos.length) return;
  state.lightboxIndex = (index + state.photos.length) % state.photos.length;
  const photo = state.photos[state.lightboxIndex];
  $('#lbImg').src = photo.url;
  $('#lbImg').alt = photo.caption || '照片';
  const when = new Date(photo.createdAt);
  $('#lbCap').textContent =
    `${photo.caption || ''} ${photo.createdByName} · ${when.getFullYear()}/${when.getMonth() + 1}/${when.getDate()}（${state.lightboxIndex + 1}/${state.photos.length}）`;
  $('#lightbox').classList.remove('hidden');
}
$('#lbPrev').addEventListener('click', () => openLightbox(state.lightboxIndex - 1));
$('#lbNext').addEventListener('click', () => openLightbox(state.lightboxIndex + 1));
$('#lbClose').addEventListener('click', () => $('#lightbox').classList.add('hidden'));
$('#lightbox').addEventListener('click', ev => {
  if (ev.target.id === 'lightbox') $('#lightbox').classList.add('hidden');
});

// ---------- 用户切换（本地名单等价实现，见 README 权限模型） ----------
async function initUsers() {
  const saved = localStorage.getItem('fridge-user') || '';
  const res = await fetch('/api/users', { headers: { 'x-fridge-user': saved } });
  const { data } = await res.json();
  state.users = data.users;
  state.me = data.me;
  const select = $('#userSelect');
  select.innerHTML = state.users.map(u =>
    `<option value="${esc(u.id)}">${esc(u.name)}${u.role === 'owner' ? '（主人）' : ''}</option>`).join('') +
    '<option value="guest">访客（只读）</option>';
  select.value = state.me.id;
  select.addEventListener('change', () => {
    state.me = state.users.find(u => u.id === select.value) ||
      { id: 'guest', name: '访客', role: 'guest' };
    localStorage.setItem('fridge-user', state.me.id);
    renderChrome();
    toast(canWrite() ? `现在以「${state.me.name}」操作，和主人同权` : '访客只能看，不能改');
  });
}

await initUsers();
await guard(() => refresh());
// 支持 ?view=fridge / ?view=board 直达近景（分享链接、截图自检用）
const initialView = new URLSearchParams(location.search).get('view');
if (initialView === 'fridge' || initialView === 'board') setView(initialView);
