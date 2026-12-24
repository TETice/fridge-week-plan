// 冰箱一周计划 · 零依赖 Node 服务端
// 只用 Node >=20 内置模块：HTTP 静态托管 + JSON 文件库 + 11 个 action。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ACTIVITIES } from '../client/activities.js';
import { seedGallery } from '../seed/gallery.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_BODY = 4 * 1024 * 1024;        // 请求体上限（含 base64 照片）
const MAX_PHOTO_BYTES = 2.5 * 1024 * 1024;
const activityIds = new Set(ACTIVITIES.map(activity => activity.id));

// ---- 用户与权限 -----------------------------------------------------------
// 独立部署版没有 Muse 身份体系：用本地名单等价实现。
// 名单内（owner/collaborator）同权；名单外或 guest 一律只读，服务端强制。
// 可用环境变量 FRIDGE_USERS 覆盖，JSON 数组：[{"id":"me","name":"我","role":"owner"}]
function loadUsers() {
  if (process.env.FRIDGE_USERS) {
    try {
      const parsed = JSON.parse(process.env.FRIDGE_USERS);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch { console.error('FRIDGE_USERS 不是合法 JSON，改用 seed/users.json'); }
  }
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'seed/users.json'), 'utf8')); }
  catch { return [{ id: 'owner', name: '主人', role: 'owner' }]; }
}
const configuredUsers = loadUsers();
const getUsers = () => db.users || configuredUsers;

/** 从当下生效的本地名单中查找身份。 */
function resolveUser(req) {
  const id = String(req.headers['x-fridge-user'] || '');
  return getUsers().find(user => String(user.id) === id) || { id: 'guest', name: '访客', role: 'guest' };
}
const canWrite = user => user.role === 'owner' || user.role === 'collaborator';

// ---- 数据层 ---------------------------------------------------------------
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
function mondayOf(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const shift = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - shift);
  return d.toISOString().slice(0, 10);
}
function seedDb() {
  // 虚构种子：只为让复刻者第一眼看到完整效果，可在界面清空整周/取下，
  // 或删掉 data/db.json 并设 SEED=0 重启得到空空间。
  const week = mondayOf();
  const now = Date.now();
  const plan = (day, activityId, by, name, i) => ({
    id: `seed-plan-${i}`, weekStart: week, day, activityId,
    createdBy: by, createdByName: name, createdAt: now - i * 3600e3, seed: true,
  });
  return {
    version: 1,
    plans: [
      plan(0, 'fitness', 'amin', '阿明', 1),
      plan(2, 'food', 'xiaolin', '小林', 2),
      plan(4, 'movie', 'amin', '阿明', 3),
      plan(5, 'trip', 'xiaozhou', '小周', 4),
    ],
    photos: seedGallery(now, { createdBy: 'amin', createdByName: '阿明' }),
    messages: [{
      id: 'seed-msg-1', text: '这是一张示例便签，写点什么贴上来吧。',
      createdBy: 'xiaolin', createdByName: '小林', createdAt: now - 43200e3, seed: true,
    }],
  };
}
let db;
if (fs.existsSync(DB_FILE)) {
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
} else {
  db = process.env.SEED === '0' ? { version: 1, plans: [], photos: [], messages: [] } : seedDb();
  persist();
}
function persist() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE); // 原子替换，重启不丢
}
const uid = prefix => `${prefix}-${crypto.randomUUID()}`;

/** 主人可以增删协作者。名单生效后，历史内容继续保留原作者。 */
function changeUsers(args) {
  const users = getUsers();
  if (args.removeId !== undefined) {
    const id = validId(args.removeId);
    if (!users.some(user => user.id === id && user.role === 'collaborator')) {
      throw new HttpError(404, '协作者不存在');
    }
    db.users = users.filter(user => user.id !== id);
  } else {
    const name = cleanText(args.name, 24, '协作者名字');
    if (users.some(user => user.name === name)) bad('这个名字已经在名单里');
    if (args.color !== undefined && !/^#[0-9a-f]{6}$/i.test(args.color)) bad('角标颜色格式不合法');
    const newUser = { id: uid('member'), name, role: 'collaborator' };
    if (args.color) newUser.color = args.color;
    db.users = [...users, newUser];
  }
  persist();
}

/** 为每次写操作保留上一次状态，磁盘写入失败时恢复内存数据。 */
function writeAction(work) {
  const before = structuredClone(db);
  try {
    return work();
  } catch (error) {
    db = before;
    throw error;
  }
}

// ---- 入参校验 -------------------------------------------------------------
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const bad = msg => { throw new HttpError(400, msg); };
function validWeekStart(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) bad('weekStart 必须是 YYYY-MM-DD');
  const d = new Date(v + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) bad('weekStart 不是真实日期');
  if (d.getUTCDay() !== 1) bad('weekStart 必须是周一');
  return v;
}
function validDay(v) {
  if (!Number.isInteger(v) || v < 0 || v > 6) bad('day 必须是 0-6 的整数（0=周一）');
  return v;
}
function validId(v, label = 'id') {
  if (typeof v !== 'string' || !/^[A-Za-z0-9-]{1,80}$/.test(v)) bad(`${label} 不合法`);
  return v;
}
function cleanText(v, max, label) {
  if (typeof v !== 'string') bad(`${label} 必须是文本`);
  const t = v.trim();
  if (!t) bad(`${label} 不能为空`);
  if (t.length > max) bad(`${label} 不能超过 ${max} 字`);
  return t;
}

// ---- 11 个 action ---------------------------------------------------------
const actions = {
  getweek(args, user) {
    const weekStart = validWeekStart(args.weekStart ?? args.monday);
    const writable = canWrite(user);
    return {
      weekStart, me: user, isOwner: user.role === 'owner', canWrite: writable,
      plans: db.plans.filter(plan => plan.weekStart === weekStart).map(plan => ({ ...plan, canEdit: writable })),
    };
  },
  addplan(args, user) {
    const weekStart = validWeekStart(args.weekStart ?? args.monday);
    const day = validDay(args.day);
    if (!activityIds.has(args.activityId)) bad('activityId 不在活动名单里');
    const plan = {
      id: uid('plan'), weekStart, day, activityId: args.activityId,
      createdBy: user.id, createdByName: user.name, createdByColor: user.color, createdAt: Date.now(),
    };
    db.plans.push(plan); persist();
    return { plan, id: plan.id };
  },
  moveplan(args) {
    const id = validId(args.id);
    const plan = db.plans.find(p => p.id === id);
    if (!plan) throw new HttpError(404, '这枚冰箱贴不存在');
    const week = args.weekStart ?? args.monday;
    if (week !== undefined && validWeekStart(week) !== plan.weekStart) bad('只能在原周内移动冰箱贴');
    plan.day = validDay(args.day);
    persist();
    return { plan };
  },
  deleteplan(args) {
    const id = validId(args.id);
    const before = db.plans.length;
    db.plans = db.plans.filter(p => p.id !== id);
    if (db.plans.length === before) throw new HttpError(404, '这枚冰箱贴不存在');
    persist();
    return { deleted: id };
  },
  clearweek(args) {
    const weekStart = validWeekStart(args.weekStart ?? args.monday);
    const before = db.plans.length;
    db.plans = db.plans.filter(p => p.weekStart !== weekStart);
    persist();
    return { weekStart, removed: before - db.plans.length };
  },
  listphotos() { return { photos: [...db.photos].sort((a, b) => b.createdAt - a.createdAt) }; },
  addphoto(args, user) {
    // 客户端先压缩并重绘（天然去 EXIF），服务端再验类型/大小/文件头。
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(args.dataUrl ?? args.image ?? ''));
    if (!m) bad('只接受 jpeg/png/webp 的 dataUrl');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length === 0 || buf.length > MAX_PHOTO_BYTES) bad('照片大小不合法（上限 2.5MB）');
    const magicOk =
      (m[1] === 'jpeg' && buf.length >= 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
        && buf.at(-2) === 0xff && buf.at(-1) === 0xd9) ||
      (m[1] === 'png' && buf.length >= 33 && buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        && buf.subarray(12, 16).toString() === 'IHDR') ||
      (m[1] === 'webp' && buf.length >= 20 && buf.subarray(0, 4).toString() === 'RIFF'
        && buf.readUInt32LE(4) === buf.length - 8 && /^WEBP(VP8 |VP8L|VP8X)$/.test(buf.subarray(8, 16).toString()));
    if (!magicOk) bad('照片文件头与声明类型不一致');
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const id = uid('photo');
    const file = path.join(UPLOAD_DIR, `${id}.${ext}`);
    const photo = {
      id, url: `/uploads/${id}.${ext}`,
      caption: args.caption ? cleanText(args.caption, 60, '照片说明') : '',
      createdBy: user.id, createdByName: user.name, createdByColor: user.color, createdAt: Date.now(),
    };
    try {
      fs.writeFileSync(file, buf);
      db.photos.push(photo);
      persist();
    } catch (error) {
      fs.rmSync(file, { force: true });
      throw error;
    }
    return { photo, id };
  },
  deletephoto(args) {
    const id = validId(args.id);
    const photo = db.photos.find(p => p.id === id);
    if (!photo) throw new HttpError(404, '这张照片不存在');
    db.photos = db.photos.filter(p => p.id !== id);
    const file = photo.url.startsWith('/uploads/') ? staticPath(photo.url) : null;
    // 先临时移走文件。数据库替换失败时恢复旧文件与内存快照。
    const staged = file && fs.existsSync(file) ? file + '.removed' : null;
    if (staged) fs.renameSync(file, staged);
    try {
      persist();
    } catch (error) {
      if (staged) fs.renameSync(staged, file);
      throw error;
    }
    if (staged) fs.rm(staged, { force: true }, error => { if (error) console.error(error); });
    return { deleted: id };
  },
  listmessages() { return { messages: [...db.messages].sort((a, b) => a.createdAt - b.createdAt).slice(-200) }; },
  addmessage(args, user) {
    const message = {
      id: uid('msg'), text: cleanText(args.text, 140, '便签'),
      createdBy: user.id, createdByName: user.name, createdByColor: user.color, createdAt: Date.now(),
    };
    db.messages.push(message); persist();
    return { message, id: message.id };
  },
  deletemessage(args) {
    const id = validId(args.id);
    const before = db.messages.length;
    db.messages = db.messages.filter(m => m.id !== id);
    if (db.messages.length === before) throw new HttpError(404, '这张便签不存在');
    persist();
    return { deleted: id };
  },
};
const READ_ACTIONS = new Set(['getweek', 'listphotos', 'listmessages']);

// ---- HTTP -----------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
};
function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(text);
}
function serveFile(res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, {
      'content-type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'x-content-type-options': 'nosniff',
    });
    res.end(data);
  });
}
// 只允许 index.html、client/、uploads/ 三处，路径穿越一律 404。
function staticPath(urlPath) {
  if (urlPath === '/' || urlPath === '/index.html') return path.join(ROOT, 'index.html');
  if (urlPath.startsWith('/client/')) {
    const file = path.resolve(ROOT, 'client', urlPath.slice('/client/'.length));
    return file.startsWith(path.join(ROOT, 'client') + path.sep) ? file : null;
  }
  if (urlPath.startsWith('/uploads/')) {
    const name = urlPath.slice('/uploads/'.length);
    if (!/^photo-[A-Za-z0-9-]+\.(jpg|png|webp)$/.test(name)) return null;
    return path.join(UPLOAD_DIR, name);
  }
  return null;
}

/** 对所有 JSON 写操作统一限制请求体大小，不在超限后继续缓存内容。 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) reject(new HttpError(413, '请求体太大'));
      else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/** 解析 action 或名单更新传入的 JSON 对象。 */
async function readArgs(req) {
  const raw = await readBody(req);
  if (!raw.trim()) return {};
  let args;
  try { args = JSON.parse(raw); } catch { bad('请求体必须是 JSON'); }
  if (!args || typeof args !== 'object' || Array.isArray(args)) bad('请求体必须是 JSON 对象');
  return args;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const urlPath = decodeURIComponent(url.pathname);
    if (urlPath === '/api/users') {
      const user = resolveUser(req);
      if (req.method === 'PUT') {
        if (user.role !== 'owner') throw new HttpError(403, '只有主人可以管理协作者');
        const args = await readArgs(req);
        writeAction(() => changeUsers(args));
      } else if (req.method !== 'GET') {
        throw new HttpError(405, '名单只接受 GET 和 PUT');
      }
      return sendJson(res, 200, { ok: true, data: { users: getUsers(), me: user } });
    }
    const actionMatch = /^\/api\/actions\/([a-z]+)$/.exec(urlPath);
    if (actionMatch) {
      if (req.method !== 'POST') throw new HttpError(405, 'action 只接受 POST');
      const name = actionMatch[1];
      if (!Object.hasOwn(actions, name)) throw new HttpError(404, `未知 action：${name}`);
      const args = await readArgs(req);
      const user = resolveUser(req);
      if (!READ_ACTIONS.has(name) && !canWrite(user)) {
        throw new HttpError(403, '只读访客不能修改，请先切换到名单内用户');
      }
      const execute = () => actions[name](args, user);
      const data = READ_ACTIONS.has(name) ? execute() : writeAction(execute);
      return sendJson(res, 200, { ok: true, data });
    }
    if (req.method !== 'GET') throw new HttpError(405, 'method not allowed');
    const file = staticPath(urlPath);
    if (!file) { res.writeHead(404); return res.end('not found'); }
    serveFile(res, file);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    sendJson(res, status, { ok: false, error: err.message || 'server error' });
  }
});
server.listen(PORT, HOST, () => {
  console.log(`冰箱一周计划已启动：http://${HOST}:${PORT}（数据目录 ${DATA_DIR}）`);
});
