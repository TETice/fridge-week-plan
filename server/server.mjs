// 冰箱一周计划 · 零依赖 Node 服务端
// 只用 Node >=20 内置模块：HTTP 静态托管 + JSON 文件库 + 11 个 action。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_BODY = 4 * 1024 * 1024;        // 请求体上限（含 base64 照片）
const MAX_PHOTO_BYTES = 2.5 * 1024 * 1024;
const ACTIVITIES = ['movie','fitness','trip','food','reading','game','friends','tidy','wave'];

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
const USERS = loadUsers();
const userById = new Map(USERS.map(u => [String(u.id), u]));
function resolveUser(req) {
  const id = String(req.headers['x-fridge-user'] || '');
  return userById.get(id) || { id: 'guest', name: '访客', role: 'guest' };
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
  const svgPhoto = (title, c1, c2) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="640" height="480" fill="url(#g)"/><circle cx="500" cy="110" r="52" fill="#fff7d6" opacity=".9"/><path d="M0 380 Q160 300 320 370 T640 350 V480 H0Z" fill="#00000033"/><text x="32" y="440" font-size="34" fill="#ffffff" font-family="sans-serif">${title}</text></svg>`);
  return {
    version: 1,
    plans: [
      plan(0, 'fitness', 'amin', '阿明', 1),
      plan(2, 'food', 'xiaolin', '小林', 2),
      plan(4, 'movie', 'amin', '阿明', 3),
      plan(5, 'trip', 'xiaozhou', '小周', 4),
    ],
    photos: [{
      id: 'seed-photo-1', url: svgPhoto('示例照片 · 可取下', '#f6b17a', '#7fb5b5'),
      caption: '示例照片（虚构种子）', createdBy: 'amin', createdByName: '阿明',
      createdAt: now - 86400e3, seed: true,
    }],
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
  getweek(args) {
    const weekStart = validWeekStart(args.weekStart);
    return { weekStart, plans: db.plans.filter(p => p.weekStart === weekStart) };
  },
  addplan(args, user) {
    const weekStart = validWeekStart(args.weekStart);
    const day = validDay(args.day);
    if (!ACTIVITIES.includes(args.activityId)) bad('activityId 不在九枚冰箱贴里');
    const plan = {
      id: uid('plan'), weekStart, day, activityId: args.activityId,
      createdBy: user.id, createdByName: user.name, createdAt: Date.now(),
    };
    db.plans.push(plan); persist();
    return { plan };
  },
  moveplan(args) {
    const id = validId(args.id);
    const plan = db.plans.find(p => p.id === id);
    if (!plan) throw new HttpError(404, '这枚冰箱贴不存在');
    if (args.weekStart !== undefined) plan.weekStart = validWeekStart(args.weekStart);
    plan.day = validDay(args.day);
    delete plan.seed;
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
    const weekStart = validWeekStart(args.weekStart);
    const before = db.plans.length;
    db.plans = db.plans.filter(p => p.weekStart !== weekStart);
    persist();
    return { weekStart, removed: before - db.plans.length };
  },
  listphotos() { return { photos: [...db.photos].sort((a, b) => a.createdAt - b.createdAt) }; },
  addphoto(args, user) {
    // 客户端先压缩并重绘（天然去 EXIF），服务端再验类型/大小/文件头。
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(args.dataUrl || ''));
    if (!m) bad('只接受 jpeg/png/webp 的 dataUrl');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length === 0 || buf.length > MAX_PHOTO_BYTES) bad('照片大小不合法（上限 2.5MB）');
    const magicOk =
      (m[1] === 'jpeg' && buf[0] === 0xff && buf[1] === 0xd8) ||
      (m[1] === 'png' && buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) ||
      (m[1] === 'webp' && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP');
    if (!magicOk) bad('照片文件头与声明类型不一致');
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const id = uid('photo');
    fs.writeFileSync(path.join(UPLOAD_DIR, `${id}.${ext}`), buf);
    const photo = {
      id, url: `/uploads/${id}.${ext}`,
      caption: args.caption ? cleanText(args.caption, 60, '照片说明') : '',
      createdBy: user.id, createdByName: user.name, createdAt: Date.now(),
    };
    db.photos.push(photo); persist();
    return { photo };
  },
  deletephoto(args) {
    const id = validId(args.id);
    const photo = db.photos.find(p => p.id === id);
    if (!photo) throw new HttpError(404, '这张照片不存在');
    db.photos = db.photos.filter(p => p.id !== id);
    if (photo.url.startsWith('/uploads/')) {
      const file = path.join(UPLOAD_DIR, path.basename(photo.url));
      fs.rmSync(file, { force: true });
    }
    persist();
    return { deleted: id };
  },
  listmessages() { return { messages: [...db.messages].sort((a, b) => a.createdAt - b.createdAt) }; },
  addmessage(args, user) {
    const message = {
      id: uid('msg'), text: cleanText(args.text, 140, '便签'),
      createdBy: user.id, createdByName: user.name, createdAt: Date.now(),
    };
    db.messages.push(message); persist();
    return { message };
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
    const name = path.basename(urlPath);
    if (!/^photo-[A-Za-z0-9-]+\.(jpg|png|webp)$/.test(name)) return null;
    return path.join(UPLOAD_DIR, name);
  }
  return null;
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) { reject(new HttpError(413, '请求体太大')); req.destroy(); }
      else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const urlPath = decodeURIComponent(url.pathname);
    if (urlPath === '/api/users' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, data: { users: USERS, me: resolveUser(req) } });
    }
    const actionMatch = /^\/api\/actions\/([a-z]+)$/.exec(urlPath);
    if (actionMatch) {
      if (req.method !== 'POST') throw new HttpError(405, 'action 只接受 POST');
      const name = actionMatch[1];
      if (!actions[name]) throw new HttpError(404, `未知 action：${name}`);
      const user = resolveUser(req);
      if (!READ_ACTIONS.has(name) && !canWrite(user)) {
        throw new HttpError(403, '只读访客不能修改，请先切换到名单内用户');
      }
      const raw = await readBody(req);
      let args = {};
      if (raw.trim()) {
        try { args = JSON.parse(raw); } catch { bad('请求体必须是 JSON'); }
        if (!args || typeof args !== 'object' || Array.isArray(args)) bad('请求体必须是 JSON 对象');
      }
      return sendJson(res, 200, { ok: true, data: actions[name](args, user) });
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
