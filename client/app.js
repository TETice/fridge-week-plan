import { ACTIVITIES } from './activities.js';

const $ = sel => document.querySelector(sel);
const app = $('#app');
const activityById = new Map(ACTIVITIES.map(activity => [activity.id, activity]));
const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const WHO_COLORS = ['#a8503c', '#547c57', '#496c9a', '#a65d76', '#8b662b', '#397575'];
const guest = { id: 'guest', name: '访客', role: 'guest' };
const state = {
  view: 'far', weekStart: mondayOf(new Date()), plans: [], photos: [], messages: [],
  users: [], me: guest, selected: null, lightboxIndex: 0, activeDay: null,
};
let requestedWeek = state.weekStart;
let refreshVersion = 0;
let magnetVersion = 0;
let saving = false;
const canWrite = () => state.me.role === 'owner' || state.me.role === 'collaborator';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const dateLabel = date => new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(date);

/** 返回日期所在周的本地周一。 */
function mondayOf(date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  return fmt(monday);
}

/** 用本地年月日生成服务端按周保存所用的日期键。 */
function fmt(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, '0')).join('-');
}

/** 按本地日历移动日期，跨夏令时也按自然日计算。 */
function addDays(weekStart, days) {
  const date = new Date(weekStart + 'T00:00:00');
  date.setDate(date.getDate() + days);
  return date;
}

/** 取名单里配置的角标颜色；历史作者和未配置颜色的作者使用稳定的颜色。 */
function colorFor(id, savedColor) {
  const color = state.users.find(user => user.id === id)?.color || savedColor;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  return WHO_COLORS[[...String(id)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % WHO_COLORS.length];
}

/** 调用本地 API 并把权限、校验或连接失败交给提示区。 */
async function request(path, method = 'GET', args) {
  let response;
  try {
    response = await fetch(path, {
      method, headers: { 'content-type': 'application/json', 'x-fridge-user': state.me.id },
      body: args === undefined ? undefined : JSON.stringify(args),
    });
  } catch {
    throw new Error('连接失败，请检查服务后重试');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.ok) throw new Error(body.error || `请求失败（${response.status}）`);
  return body.data;
}
const action = (name, args = {}) => request('/api/actions/' + name, 'POST', args);

/** 在页面上显示保存、失败和选中状态。 */
let toastTimer;
function toast(message, duration = 3100) {
  const dialogStatus = $('dialog[open] .dialog-status');
  if (dialogStatus) {
    dialogStatus.textContent = message;
    return;
  }
  const el = $('#toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
}

/** 等服务端返回成功再更新画面；写入失败时保留上次保存状态。 */
async function save(work, message) {
  if (!canWrite() || saving) return false;
  saving = true;
  try {
    try {
      await work();
    } catch (error) {
      toast(`保存失败，${error.message}`, 5700);
      return false;
    }
    try {
      await refresh();
      if (message) toast(message);
    } catch (error) {
      toast(`已保存，暂时无法刷新。${error.message}`, 5700);
    }
    return true;
  } finally {
    saving = false;
  }
}

/** 为每个物件生成独立的树脂渐变，避免同页多枚冰箱贴的渲染引用互相影响。 */
function magnetEl(activity, plan) {
  const btn = document.createElement('button');
  const gradient = `resin-${++magnetVersion}`;
  const label = plan ? `${activity.label} · ${plan.createdByName}` : activity.label;
  btn.className = 'magnet';
  btn.type = 'button';
  btn.dataset.activityId = activity.id;
  if (plan) btn.dataset.planId = plan.id;
  btn.title = label;
  btn.setAttribute('aria-label', label);
  btn.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="${gradient}" x2=".21" y2="1"><stop stop-color="${activity.c1}"/><stop offset=".25" stop-color="${activity.c1}"/><stop offset="1" stop-color="${activity.c2}"/></linearGradient></defs>
    <g stroke-linejoin="round" stroke-linecap="round">${activity.icon.replaceAll('#resin', '#' + gradient)}</g></svg>
    ${plan ? `<span class="mag-caption"><span class="mag-name">${activity.label}</span><span class="mag-who" style="--who:${colorFor(plan.createdBy, plan.createdByColor)}">${esc(plan.createdByName)}</span></span>` : `<span class="mag-label">${activity.label}</span>`}`;
  attachMagnetPointer(btn, activity, plan);
  return btn;
}

/** 在冰箱门上绘制七个日期区，让远景和近景使用同一份安排。 */
function renderDays(animate = false) {
  const today = fmt(new Date());
  const start = addDays(state.weekStart, 0);
  const finish = addDays(state.weekStart, 6);
  $('#rangeLabel').textContent = `${dateLabel(start)} – ${dateLabel(finish)}`;
  $('#weekLabel').textContent = `${start.getMonth() + 1}.${start.getDate()} — ${finish.getMonth() + 1}.${finish.getDate()}`;
  const rows = [];
  DAY_NAMES.forEach((name, day) => {
    const date = addDays(state.weekStart, day);
    const isToday = fmt(date) === today;
    const plans = state.plans.filter(plan => plan.day === day && activityById.has(plan.activityId))
      .sort((first, last) => first.createdAt - last.createdAt);
    const row = document.createElement('div');
    row.className = `day${isToday ? ' today' : ''}${animate ? ' slide-in' : ''}`;
    row.dataset.day = day;
    row.dataset.count = plans.length;
    const curve = day % 2 ? 'M1 3 Q50 1 99 2.6' : 'M1 2 Q54 3.4 99 2.3';
    row.innerHTML = `<span class="day-date">${name}<small>${date.getMonth() + 1}/${date.getDate()}</small></span>
      <div class="magnets"></div>
      <svg class="engraving" viewBox="0 0 100 5" preserveAspectRatio="none" aria-hidden="true">
        <path d="${curve}" stroke="#202421" stroke-opacity=".88" stroke-width=".9" fill="none"/>
        <path d="${curve}" transform="translate(0 .8)" stroke="#a8b1a5" stroke-opacity=".43" stroke-width=".55" fill="none"/>
      </svg>`;
    const magnets = row.querySelector('.magnets');
    plans.slice(0, 3).forEach(plan => magnets.append(magnetEl(activityById.get(plan.activityId), plan)));
    if (plans.length >= 2) {
      const more = document.createElement('button');
      more.className = 'more-plans';
      more.textContent = '···';
      more.setAttribute('aria-label', `查看${name}全部 ${plans.length} 枚贴`);
      more.addEventListener('click', event => {
        event.stopPropagation();
        openDay(day);
      });
      row.append(more);
    }
    row.addEventListener('click', event => {
      if (state.view === 'fridge' && state.selected && !event.target.closest('button')) placeSelected(day);
    });
    row.addEventListener('keydown', event => {
      if (event.target === row && state.selected && ['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        placeSelected(day);
      }
    });
    rows.push(row);
  });
  $('#days').replaceChildren(...rows);
  if ($('#dayDialog').open) openDay(state.activeDay);
  renderSelection();
}

/** 在冰箱门上的空间排满后，展开当天全部冰箱贴及其操作。 */
function openDay(day) {
  state.activeDay = day;
  const list = $('#dayItems');
  $('#dayDialogTitle').textContent = `${DAY_NAMES[day]} · ${dateLabel(addDays(state.weekStart, day))}`;
  list.replaceChildren();
  for (const plan of state.plans.filter(plan => plan.day === day)) {
    const item = document.createElement('div');
    const label = activityById.get(plan.activityId)?.label || plan.activityId;
    item.className = 'day-item';
    item.innerHTML = `<div><strong>${label}</strong><span>${esc(plan.createdByName)}</span></div>`;
    if (canWrite() && state.view === 'fridge') {
      const actions = document.createElement('div');
      actions.innerHTML = `<select aria-label="挪动${label}"><option value="">挪到…</option>${DAY_NAMES.map((name, index) => index === day ? '' : `<option value="${index}">${name}</option>`).join('')}</select><button type="button" class="tool danger">收回</button>`;
      actions.querySelector('select').addEventListener('change', event => {
        if (event.target.value) movePlan(plan, Number(event.target.value));
        event.target.value = '';
      });
      actions.querySelector('button').addEventListener('click', () => removePlan(plan));
      item.append(actions);
    }
    list.append(item);
  }
  if (!list.childElementCount) list.textContent = '这一天还没安排';
  if (!$('#dayDialog').open) {
    $('#dayDialog .dialog-status').textContent = '';
    $('#dayDialog').showModal();
  }
}

/** 远景优先展示多张照片，软木板可滚动浏览照片与便签。 */
function renderBoard() {
  const face = $('#boardFace');
  const items = [
    ...state.photos.map(item => ({ item, photo: true })),
    ...state.messages.map(item => ({ item, photo: false })),
  ].sort((a, b) => b.item.createdAt - a.item.createdAt);
  if (state.view === 'far') {
    const lead = items.filter(entry => entry.photo).slice(0, 7);
    const note = items.find(entry => !entry.photo);
    if (note) lead.push(note);
    items.splice(0, items.length, ...lead, ...items.filter(entry => !lead.includes(entry)));
  }
  const scroll = face.scrollTop;
  face.replaceChildren();
  if (!items.length) {
    face.innerHTML = '<p class="board-empty">还没有照片或留言</p>';
    return;
  }
  items.forEach(({ item, photo }, index) => {
    const el = document.createElement(photo ? 'figure' : 'article');
    const when = new Date(item.createdAt);
    const metadata = `<small>${esc(item.createdByName)} · <time datetime="${when.toISOString()}">${dateLabel(when)}</time></small>`;
    el.className = `pin-item ${photo ? 'polaroid' : 'sticky'}`;
    el.style.setProperty('--tilt', `${[-3, 2, 1, -1.8][index % 4]}deg`);
    el.style.setProperty('--pin', colorFor(item.createdBy, item.createdByColor));
    if (photo) {
      el.innerHTML = `<button class="photo-open" type="button"><img src="${esc(item.url)}" loading="${index < 8 ? 'eager' : 'lazy'}" alt="${esc(item.caption || '查看照片')}"></button><figcaption>${esc(item.caption)}${metadata}</figcaption>`;
      el.querySelector('.photo-open').tabIndex = state.view === 'fridge' ? -1 : 0;
      el.querySelector('.photo-open').addEventListener('click', event => {
        if (state.view === 'fridge') return;
        event.stopPropagation();
        openLightbox(state.photos.findIndex(photo => photo.id === item.id));
      });
    } else {
      el.innerHTML = `<p>${esc(item.text)}</p>${metadata}`;
    }
    if (canWrite()) {
      const remove = document.createElement('button');
      remove.className = 'pin-remove';
      remove.textContent = '×';
      remove.setAttribute('aria-label', photo ? '取下照片' : '取下便签');
      remove.addEventListener('click', event => {
        event.stopPropagation();
        save(() => action(photo ? 'deletephoto' : 'deletemessage', { id: item.id }), photo ? '照片取下了' : '便签取下了');
      });
      el.append(remove);
    }
    face.append(el);
  });
  if (state.view !== 'fridge') face.scrollTop = scroll;
}

/** 同步视图、编辑权限和导航状态。 */
function renderChrome() {
  app.dataset.view = state.view;
  app.dataset.readonly = String(!canWrite());
  $('#viewTitle').textContent = { far: '厨房', fridge: '冰箱周计划', board: '软木板' }[state.view];
  $('#backBtn').classList.toggle('hidden', state.view === 'far');
  $('#fridgeBar').classList.toggle('hidden', state.view !== 'fridge');
  $('#boardBar').classList.toggle('hidden', state.view !== 'board');
  $('#weekNav').classList.toggle('hidden', state.view === 'board');
  $('#usersBtn').classList.toggle('hidden', state.me.role !== 'owner');
  $('#clearBtn').classList.toggle('hidden', !canWrite());
  $('#tray').inert = !canWrite();
  for (const button of $('.views').querySelectorAll('button')) {
    if (button.dataset.to === state.view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
}

/** 读取服务端最新版本，快速切周时丢弃已经过时的响应。 */
async function refresh(animate = false) {
  const version = ++refreshVersion;
  const weekStart = requestedWeek;
  const [week, photos, messages] = await Promise.all([
    action('getweek', { weekStart }), action('listphotos'), action('listmessages'),
  ]);
  if (version !== refreshVersion) return;
  if (weekStart !== state.weekStart) state.selected = null;
  state.weekStart = weekStart;
  state.plans = week.plans;
  state.photos = photos.photos;
  state.messages = messages.messages;
  renderDays(animate);
  renderBoard();
  renderChrome();
}

/** 只变更被选中冰箱贴的样式，避免销毁正在交互的 DOM。 */
function renderSelection() {
  const current = state.selected;
  app.dataset.selected = String(Boolean(current));
  for (const button of app.querySelectorAll('.magnet')) {
    const selected = current && (button.dataset.planId ? button.dataset.planId === current.plan?.id : button.dataset.activityId === current.activityId);
    button.classList.toggle('selected', Boolean(selected));
    if (state.view === 'fridge' && canWrite()) button.setAttribute('aria-pressed', String(Boolean(selected)));
    else button.removeAttribute('aria-pressed');
  }
  for (const row of $('#days').children) row.tabIndex = current && state.view === 'fridge' ? 0 : -1;
  $('#trayHint').textContent = current ? `已选${activityById.get(current.plan?.activityId || current.activityId).label}，点一天贴上` : '拖到日期，或点选后贴上';
}

/** 为排程保存新增或移动；一周由未填满变为填满时给一次反馈。 */
async function placeSelected(day) {
  const selected = state.selected;
  if (!selected || selected.plan?.day === day) return;
  const targetWeek = state.weekStart;
  const before = new Set(state.plans.map(plan => plan.day)).size;
  const done = await save(() => selected.plan
    ? action('moveplan', { id: selected.plan.id, day })
    : action('addplan', { weekStart: targetWeek, day, activityId: selected.activityId }));
  if (!done) return;
  if (state.selected === selected) state.selected = null;
  renderSelection();
  if (targetWeek === state.weekStart && before < 7 && new Set(state.plans.map(plan => plan.day)).size === 7) celebrate();
}

/** 从菜单移动贴纸，沿用拖拽与点选的保存流程。 */
function movePlan(plan, day) {
  state.selected = { plan };
  return placeSelected(day);
}

/** 收回贴纸并在成功后解除该贴的选中状态。 */
async function removePlan(plan) {
  if (await save(() => action('deleteplan', { id: plan.id }), '冰箱贴收回了')) {
    if (state.selected?.plan?.id === plan.id) state.selected = null;
    renderSelection();
  }
}

/** 完成七天排程时短暂显示纸屑和文字反馈。 */
function celebrate() {
  const box = $('#celebrate');
  toast('七天都安排上了');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  box.replaceChildren(...Array.from({ length: 24 }, (_, index) => {
    const piece = document.createElement('i');
    piece.style.cssText = `left:${28 + Math.random() * 44}%;background:${WHO_COLORS[index % WHO_COLORS.length]};animation-delay:${Math.random() * .3}s`;
    return piece;
  }));
  box.classList.remove('hidden');
  setTimeout(() => box.classList.add('hidden'), 1550);
}

/** 拖动时跟随指针，点按时选中，长按或右键查看已贴冰箱贴的操作。 */
function attachMagnetPointer(button, activity, plan) {
  let startX, startY, longTimer, ghost, target, ignoreClick = false;
  const pick = () => {
    if (state.view !== 'fridge') return setView('fridge');
    if (!canWrite()) return;
    const selected = plan ? state.selected?.plan?.id === plan.id : state.selected?.activityId === activity.id;
    state.selected = selected ? null : plan ? { plan } : { activityId: activity.id };
    renderSelection();
  };
  const clean = () => {
    clearTimeout(longTimer);
    ghost?.remove();
    ghost = null;
    target?.classList.remove('drop-hover');
    button.classList.remove('dragging-src');
  };
  button.addEventListener('pointerdown', event => {
    ignoreClick = false;
    if (event.button !== 0 || state.view !== 'fridge' || !canWrite() || saving) return;
    startX = event.clientX;
    startY = event.clientY;
    button.setPointerCapture(event.pointerId);
    if (plan) longTimer = setTimeout(() => {
      ignoreClick = true;
      openMenu(plan, startX, startY);
    }, 520);
  });
  button.addEventListener('pointermove', event => {
    if (!button.hasPointerCapture(event.pointerId) || ignoreClick && !ghost) return;
    if (!ghost && Math.hypot(event.clientX - startX, event.clientY - startY) > 8) {
      clearTimeout(longTimer);
      ignoreClick = true;
      ghost = button.cloneNode(true);
      ghost.classList.add('drag-ghost');
      const { width, height } = button.getBoundingClientRect();
      Object.assign(ghost.style, { width: `${width}px`, height: `${height}px` });
      document.body.append(ghost);
      button.classList.add('dragging-src');
    }
    if (!ghost) return;
    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
    target?.classList.remove('drop-hover');
    target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.day, #tray');
    target?.classList.add('drop-hover');
  });
  button.addEventListener('pointerup', event => {
    const drop = ghost ? target : null;
    const tap = event.pointerType === 'touch' && !ignoreClick && button.hasPointerCapture(event.pointerId) && canWrite();
    clean();
    if (state.view !== 'fridge') return;
    // 触屏直接在抬手时选中。连续拖拽和点选时，有的浏览器会省略后续 click。
    if (tap) {
      ignoreClick = true;
      pick();
    }
    if (!drop) return;
    if (drop.id === 'tray') {
      if (plan) removePlan(plan);
      return;
    }
    state.selected = plan ? { plan } : { activityId: activity.id };
    renderSelection();
    placeSelected(Number(drop.dataset.day));
  });
  button.addEventListener('pointercancel', clean);
  button.addEventListener('lostpointercapture', clean);
  button.addEventListener('click', event => {
    event.stopPropagation();
    if (ignoreClick && event.detail) return;
    pick();
  });
  button.addEventListener('contextmenu', event => {
    if (!plan || state.view !== 'fridge' || !canWrite()) return;
    event.preventDefault();
    clearTimeout(longTimer);
    ignoreClick = true;
    openMenu(plan, event.clientX, event.clientY);
  });
}

/** 将已贴冰箱贴的操作菜单约束在当前可视区域内。 */
function openMenu(plan, x, y) {
  const menu = $('#menu');
  menu.innerHTML = `<h3>${activityById.get(plan.activityId).label} · ${esc(plan.createdByName)}</h3>` +
    DAY_NAMES.map((name, day) => `<button data-day="${day}" ${day === plan.day ? 'disabled' : ''}>挪到${name}</button>`).join('') +
    '<button data-remove="1" class="danger">收回这枚贴</button>';
  menu.classList.remove('hidden');
  menu.style.left = `${Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8))}px`;
  menu.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    menu.classList.add('hidden');
    if (button.dataset.remove) removePlan(plan);
    else movePlan(plan, Number(button.dataset.day));
  };
}

const viewport = $('.kitchen');
const world = $('.kitchen-world');
const track = $('.camera-track');
let cameraFlight;
let frameResize;

/** 预绘静态厨房，避免推镜时反复计算木纹与阴影滤镜；绘制前使用同一幅 SVG 背景。 */
async function prepareRoom() {
  const canvas = $('.room');
  const context = canvas.getContext('2d');
  if (!context) return;
  const room = new Image(canvas.width, canvas.height);
  room.src = '/client/kitchen.svg';
  await room.decode();
  context.drawImage(room, 0, 0, canvas.width, canvas.height);
  canvas.style.backgroundImage = 'none';
}
prepareRoom().catch(() => {});

/** 从屏幕上当前的镜头位置出发，把整个厨房移动到目标构图。 */
function frameView(animate, crossRoom = false) {
  const pose = new DOMMatrixReadOnly(getComputedStyle(world).transform);
  const oldHeight = viewport.getBoundingClientRect().height;
  cameraFlight?.cancel();
  frameResize?.cancel();
  const width = viewport.clientWidth;
  const mobile = matchMedia('(max-width: 760px)').matches;
  const wideHeight = world.offsetHeight;
  const height = mobile && state.view === 'fridge'
    ? Math.min(width * 1.53, innerHeight * .65)
    : wideHeight;
  let zoom = 1, x = 0, y = 0;
  if (state.view !== 'far') {
    const subject = $('#' + state.view);
    const fridge = state.view === 'fridge';
    zoom = Math.min(width * (fridge ? .84 : .91) / subject.offsetWidth,
      height * (fridge ? .98 : .88) / subject.offsetHeight);
    // 将物品移向画面中心，镜头边缘最多到厨房墙面边界。
    const centerX = subject.offsetLeft + subject.offsetWidth / 2;
    const centerY = subject.offsetTop + subject.offsetHeight / 2;
    x = viewport.scrollLeft + Math.min(0, Math.max(width - world.offsetWidth * zoom, width / 2 - centerX * zoom));
    y = Math.min(0, Math.max(height - wideHeight * zoom, height / 2 - centerY * zoom));
  }
  const transform = (left, top, scale) => `translate3d(${left}px,${top}px,0) scale(${scale})`;
  world.style.transform = transform(x, y, zoom);
  world.style.setProperty('--zoom', zoom);
  viewport.style.height = (height + 2) + 'px';
  const arrive = () => {
    viewport.removeAttribute('data-moving');
    app.dataset.detail = state.view;
    renderBoard();
  };
  if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    arrive();
    return;
  }

  // 横移到另一件物品时，途中略微拉远，再推向焦点。快速改选从正在显示的矩阵续接。
  const frames = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const pullback = crossRoom ? 1 - .10 * Math.sin(Math.PI * t) ** 2 : 1;
    const scale = pose.a ** (1 - t) * zoom ** t * pullback;
    const midX = viewport.scrollLeft + width / 2;
    const midY = ((oldHeight - 2) * (1 - t) + height * t) / 2;
    const focusX = (midX - pose.e) / pose.a * (1 - t) + (midX - x) / zoom * t;
    const focusY = ((oldHeight - 2) / 2 - pose.f) / pose.a * (1 - t) + (height / 2 - y) / zoom * t;
    frames.push({ transform: transform(midX - focusX * scale, midY - focusY * scale, scale) });
  }
  const timing = { duration: crossRoom ? 1080 : 900, easing: 'cubic-bezier(.37,0,.19,1)' };
  viewport.setAttribute('data-moving', '');
  if (Math.abs(oldHeight - height - 2) > 1) {
    frameResize = viewport.animate([{ height: oldHeight + 'px' }, { height: viewport.style.height }], timing);
  }
  cameraFlight = world.animate(frames, timing);
  cameraFlight.onfinish = arrive;
}

/** 切换焦点；导航立即响应，门面细节等镜头停稳后再切换。 */
function setView(view, animate = true) {
  if (view === state.view) return;
  const crossRoom = state.view !== 'far' && view !== 'far';
  state.view = view;
  state.selected = null;
  $('#menu').classList.add('hidden');
  renderChrome();
  renderSelection();
  frameView(animate, crossRoom);
}

/** 切换周，读取失败时仍显示最近一次已加载的周。 */
async function showWeek(week) {
  requestedWeek = week;
  try { await refresh(true); }
  catch (error) {
    if (requestedWeek !== week) return;
    requestedWeek = state.weekStart;
    toast(error.message);
  }
}

for (const button of app.querySelectorAll('[data-to]')) {
  button.addEventListener('click', event => {
    event.stopPropagation();
    setView(button.dataset.to);
  });
}
$('#fridge').addEventListener('click', () => setView('fridge'));
$('#board').addEventListener('click', () => setView('board'));
$('#backBtn').addEventListener('click', () => setView('far'));
document.addEventListener('click', event => {
  if (!event.target.closest('#menu')) $('#menu').classList.add('hidden');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
    if (!$('#menu').classList.contains('hidden')) $('#menu').classList.add('hidden');
    else setView('far');
  }
});
$('#prevWeek').addEventListener('click', () => showWeek(fmt(addDays(requestedWeek, -7))));
$('#nextWeek').addEventListener('click', () => showWeek(fmt(addDays(requestedWeek, 7))));
$('#thisWeek').addEventListener('click', () => showWeek(mondayOf(new Date())));
$('#clearBtn').addEventListener('click', async () => {
  if (!state.plans.length) return toast('这一周已经是空的');
  const weekStart = state.weekStart;
  if (confirm(`清空 ${weekStart} 起这一周的 ${state.plans.length} 枚冰箱贴？`)) {
    if (await save(() => action('clearweek', { weekStart }), '整周清空了')) {
      state.selected = null;
      renderSelection();
    }
  }
});

/** 生成可分享的 PNG，活动较多时按实际内容增长，保留每个署名。 */
$('#exportBtn').addEventListener('click', () => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const width = 1120;
  ctx.font = '24px system-ui';
  const rows = DAY_NAMES.map((day, index) => {
    const labels = state.plans.filter(plan => plan.day === index)
      .map(plan => `${activityById.get(plan.activityId)?.label || plan.activityId}（${plan.createdByName}）`);
    const lines = [''];
    for (const label of labels) {
      const last = lines.length - 1;
      const joined = lines[last] ? `${lines[last]}、${label}` : label;
      if (ctx.measureText(joined).width > 790 && lines[last]) lines.push(label);
      else lines[last] = joined;
    }
    return { day, date: dateLabel(addDays(state.weekStart, index)), lines };
  });
  canvas.width = width;
  canvas.height = 145 + rows.reduce((height, row) => height + 38 + row.lines.length * 36, 0);
  ctx.fillStyle = '#f1e9db';
  ctx.fillRect(0, 0, width, canvas.height);
  ctx.fillStyle = '#352c24';
  ctx.font = 'bold 40px system-ui';
  ctx.fillText('冰箱一周计划', 44, 67);
  ctx.font = '22px system-ui';
  ctx.fillText($('#rangeLabel').textContent, 44, 103);
  let y = 124;
  for (const { day, date, lines } of rows) {
    const height = 31 + 36 * lines.length;
    ctx.fillStyle = '#fdf9f0';
    ctx.fillRect(43, y, width - 86, height);
    ctx.fillStyle = '#663f31';
    ctx.font = 'bold 24px system-ui';
    ctx.fillText(`${day} ${date}`, 62, y + 40);
    ctx.fillStyle = '#433b31';
    ctx.font = '24px system-ui';
    lines.forEach((line, index) => ctx.fillText(line || '还没安排', 250, y + 40 + 36 * index, 800));
    y += height + 7;
  }
  canvas.toBlob(blob => {
    if (!blob) return toast('图片生成失败，请重试');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `冰箱一周计划-${state.weekStart}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  });
});

/** 将上传图片重绘为最长边 1280 像素的 JPEG，丢弃 EXIF 等原文件元数据。 */
async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', .85);
}

$('#photoInput').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const caption = $('#captionInput').value.trim();
  if (await save(async () => action('addphoto', { dataUrl: await compressImage(file), caption }), '照片钉上去了')) {
    $('#captionInput').value = '';
  }
});
$('#noteForm').addEventListener('submit', async event => {
  event.preventDefault();
  const text = $('#noteInput').value.trim();
  if (!text) return toast('先写一点内容');
  if (await save(() => action('addmessage', { text }), '便签贴好了')) $('#noteInput').value = '';
});

/** 打开照片或在灯箱内前后翻页。 */
function openLightbox(index) {
  if (!state.photos.length) return;
  state.lightboxIndex = (index + state.photos.length) % state.photos.length;
  const photo = state.photos[state.lightboxIndex];
  $('#lbImg').src = photo.url;
  $('#lbImg').alt = photo.caption || '照片';
  $('#lbCap').textContent = [photo.caption, photo.createdByName, new Date(photo.createdAt).toLocaleString('zh-CN'), `${state.lightboxIndex + 1}/${state.photos.length}`].filter(Boolean).join(' · ');
  if (!$('#lightbox').open) $('#lightbox').showModal();
}
$('#lbPrev').addEventListener('click', () => openLightbox(state.lightboxIndex - 1));
$('#lbNext').addEventListener('click', () => openLightbox(state.lightboxIndex + 1));
$('#lbClose').addEventListener('click', () => $('#lightbox').close());
$('#lightbox').addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') openLightbox(state.lightboxIndex - 1);
  if (event.key === 'ArrowRight') openLightbox(state.lightboxIndex + 1);
});

/** 更新可切换的本地身份以及主人可管理的协作者名单。 */
function renderUsers() {
  const select = $('#userSelect');
  select.innerHTML = state.users.map(user => `<option value="${esc(user.id)}">${esc(user.name)}${user.role === 'owner' ? '（主人）' : ''}</option>`).join('') + '<option value="guest">访客（只读）</option>';
  select.value = state.me.id;
  const rows = state.users.filter(user => user.role === 'collaborator').map(user => {
    const row = document.createElement('div');
    row.className = 'user-row';
    row.innerHTML = `<span>${esc(user.name)}</span><button class="tool danger" type="button">移出名单</button>`;
    row.querySelector('button').addEventListener('click', () => changeUsers({ removeId: user.id }));
    return row;
  });
  $('#userList').replaceChildren(...rows);
  if (!rows.length) $('#userList').textContent = '还没有协作者';
}

/** 主人增删协作者后立即重读名单；保留旧计划上的署名。 */
async function changeUsers(args) {
  try {
    const updated = await request('/api/users', 'PUT', args);
    state.users = updated.users;
    renderUsers();
    $('#usersDialog .dialog-status').textContent = '';
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  }
}
$('#usersBtn').addEventListener('click', () => {
  $('#usersDialog .dialog-status').textContent = '';
  $('#usersDialog').showModal();
});
$('#userForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (await changeUsers({ name: $('#collaboratorName').value })) $('#collaboratorName').value = '';
});
$('#userSelect').addEventListener('change', event => {
  state.me = state.users.find(user => user.id === event.target.value) || guest;
  localStorage.setItem('fridge-user', state.me.id);
  state.selected = null;
  $('#menu').classList.add('hidden');
  renderChrome();
  renderSelection();
  renderBoard();
});

$('#tray').replaceChildren(...ACTIVITIES.map(activity => magnetEl(activity)));
const initialView = new URLSearchParams(location.search).get('view');
viewport.scrollLeft = track.offsetWidth - viewport.clientWidth;
if (initialView === 'fridge' || initialView === 'board') setView(initialView, false);
else frameView(false);
let previousWidth = viewport.clientWidth;
// 竖横屏切换后重新取景；忽略运镜本身产生的高度变化。
new ResizeObserver(() => {
  if (viewport.clientWidth === previousWidth) return;
  previousWidth = viewport.clientWidth;
  viewport.scrollLeft = track.offsetWidth - previousWidth;
  frameView(false);
}).observe(viewport);
try {
  state.me = { ...guest, id: localStorage.getItem('fridge-user') || 'guest' };
  const { users, me } = await request('/api/users');
  state.users = users;
  state.me = me;
  renderUsers();
  await refresh();
} catch (error) {
  renderChrome();
  toast(error.message, 5700);
}
