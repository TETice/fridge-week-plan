// 冒烟测试：在临时目录起真服务，覆盖全部 11 个 action、只读拒绝、
// 静态资源、路径穿越、种子、清空、重启持久化。npm test 直接跑，无需安装。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fridge-smoke-'));
const PORT = 20000 + Math.floor(Math.random() * 20000);
const BASE = `http://127.0.0.1:${PORT}`;
let passed = 0;
function check(name, cond, extra = '') {
  if (!cond) throw new Error(`✗ ${name} ${extra}`);
  passed++;
  console.log(`✓ ${name}`);
}
function startServer(directory = dataDir, seed = '1') {
  const proc = spawn(process.execPath, ['server/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', DATA_DIR: directory, SEED: seed, FRIDGE_USERS: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('服务启动超时')), 8000);
    proc.stdout.on('data', chunk => {
      if (String(chunk).includes('已启动')) { clearTimeout(timer); resolve(proc); }
    });
    proc.stderr.on('data', chunk => process.stderr.write(chunk));
    proc.on('exit', code => reject(new Error(`服务提前退出 code=${code}`)));
  });
}
async function action(name, args = {}, user = 'amin') {
  const res = await fetch(`${BASE}/api/actions/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-fridge-user': user },
    body: JSON.stringify(args),
  });
  return { status: res.status, body: await res.json() };
}
function mondayOf(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const week = mondayOf();
let server = await startServer();
try {
  // 静态资源
  const home = await fetch(`${BASE}/`);
  check('GET / 返回首页', home.status === 200 && (await home.text()).includes('冰箱一周计划'));
  for (const asset of ['/client/app.js', '/client/styles.css', '/client/activities.js', '/client/kitchen.svg', '/client/fridge.svg']) {
    const res = await fetch(BASE + asset);
    check(`GET ${asset}`, res.status === 200);
  }
  const traversal = await fetch(`${BASE}/client/../server/server.mjs`);
  check('路径穿越被拒', traversal.status === 404, `status=${traversal.status}`);
  const users = await (await fetch(`${BASE}/api/users`)).json();
  check('用户名单可读', users.ok && users.data.users.length >= 1);
  const changeUsers = (args, user) => fetch(`${BASE}/api/users`, {
    method: 'PUT', headers: { 'content-type': 'application/json', 'x-fridge-user': user }, body: JSON.stringify(args),
  });
  check('协作者不能管理名单', (await changeUsers({ name: '示例来客' }, 'xiaolin')).status === 403);
  check('访客不能管理名单', (await changeUsers({ name: '示例来客' }, 'guest')).status === 403);
  const updated = await (await changeUsers({ name: '示例来客', color: '#795d4a' }, 'amin')).json();
  const newUser = updated.data?.users.find(user => user.name === '示例来客');
  check('主人可添加带颜色的协作者', newUser?.role === 'collaborator' && newUser.color === '#795d4a');

  // 种子
  let r = await action('getweek', { weekStart: week });
  check('getweek 读到虚构种子计划', r.body.ok && r.body.data.plans.length >= 1);
  check('种子带 seed 标记', r.body.data.plans.every(p => p.seed === true));
  check('读取周计划同时返回操作权限', r.body.data.canWrite && r.body.data.isOwner && r.body.data.plans.every(plan => plan.canEdit));
  r = await action('listphotos');
  check('listphotos 读到虚构种子相册', r.body.ok && r.body.data.photos.length === 7
    && r.body.data.photos.every(photo => photo.seed && photo.caption.startsWith('示例')));
  r = await action('listmessages');
  check('listmessages 读到种子便签', r.body.ok && r.body.data.messages.length === 1);

  // 计划增挪删（协作者与主人同权：小林加、阿明挪、小周删）
  r = await action('addplan', { weekStart: week, day: 1, activityId: 'game' }, 'xiaolin');
  check('addplan（协作者）', r.body.ok && r.body.data.plan.createdByName === '小林');
  const planId = r.body.data.plan.id;
  const nextMonday = new Date(week + 'T00:00:00Z');
  nextMonday.setUTCDate(nextMonday.getUTCDate() + 7);
  const nextWeek = nextMonday.toISOString().slice(0, 10);
  r = await action('moveplan', { id: planId, day: 3, weekStart: nextWeek }, 'amin');
  check('冰箱贴不能挪到另一周', r.status === 400);
  r = await action('getweek', { monday: nextWeek });
  check('周计划按周隔离', r.body.ok && r.body.data.plans.length === 0);
  r = await action('moveplan', { id: planId, day: 3 }, 'amin');
  check('moveplan（主人挪协作者的贴）', r.body.ok && r.body.data.plan.day === 3);
  r = await action('deleteplan', { id: planId }, 'xiaozhou');
  check('deleteplan（另一协作者删）', r.body.ok);

  // 照片：1x1 PNG
  const png1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  r = await action('addphoto', { dataUrl: png1x1, caption: '冒烟测试照片' }, 'xiaolin');
  check('addphoto 上传落盘', r.body.ok && r.body.data.photo.url.startsWith('/uploads/'));
  const photoId = r.body.data.photo.id;
  const img = await fetch(BASE + r.body.data.photo.url);
  check('上传照片可访问', img.status === 200);
  r = await action('deletephoto', { id: photoId });
  check('deletephoto', r.body.ok);
  r = await action('addphoto', { dataUrl: 'data:image/png;base64,aGVsbG8=' });
  check('伪造文件头被拒', r.status === 400);
  r = await action('addphoto', { dataUrl: png1x1, caption: '示例留存照片' });
  const storedPhoto = r.body.data.photo;
  r = await action('listphotos');
  check('照片按最新上传在前返回', r.body.data.photos[0].id === storedPhoto.id);

  // 便签
  r = await action('addmessage', { text: '冒烟测试便签' }, 'xiaozhou');
  check('addmessage', r.body.ok);
  const msgId = r.body.data.message.id;
  r = await action('deletemessage', { id: msgId });
  check('deletemessage', r.body.ok);
  r = await action('addmessage', { text: '示例留存便签' }, newUser.id);
  const storedMessage = r.body.data.message;
  check('新协作者可以发便签且保留配置颜色', storedMessage.createdByColor === '#795d4a');

  // 只读访客：读可以，写全拒
  r = await action('getweek', { weekStart: week }, 'guest');
  check('访客可读', r.body.ok && !r.body.data.canWrite && r.body.data.plans.every(plan => !plan.canEdit));
  for (const [name, args] of [
    ['addplan', { weekStart: week, day: 0, activityId: 'movie' }],
    ['moveplan', { id: 'x', day: 0 }],
    ['deleteplan', { id: 'x' }],
    ['clearweek', { weekStart: week }],
    ['addphoto', { dataUrl: png1x1 }],
    ['deletephoto', { id: 'x' }],
    ['addmessage', { text: 'hi' }],
    ['deletemessage', { id: 'x' }],
  ]) {
    r = await action(name, args, 'guest');
    check(`访客 ${name} 被拒 403`, r.status === 403, `status=${r.status}`);
  }
  r = await action('addplan', { weekStart: week, day: 0, activityId: 'movie' }, 'nobody');
  check('名单外用户同样只读', r.status === 403);

  // 入参校验
  r = await action('getweek', { weekStart: '2026-13-40' });
  check('非法日期被拒', r.status === 400);
  r = await action('addplan', { weekStart: week, day: 9, activityId: 'movie' });
  check('非法 day 被拒', r.status === 400);
  r = await action('addplan', { weekStart: week, day: 0, activityId: 'unknown' });
  check('非法 activityId 被拒', r.status === 400);
  r = await action('addmessage', { text: '   ' });
  check('空便签被拒', r.status === 400);

  // 清空整周（含种子）
  r = await action('clearweek', { weekStart: week });
  check('clearweek 清掉种子周', r.body.ok && r.body.data.removed >= 1);
  r = await action('getweek', { weekStart: week });
  check('清空后本周为空', r.body.data.plans.length === 0);

  // 重启持久化：先加一条，重启后还在
  r = await action('addplan', { weekStart: week, day: 6, activityId: 'wave' });
  check('重启前写入', r.body.ok);
  server.kill();
  await new Promise(res => server.on('exit', res));
  server = await startServer();
  r = await action('getweek', { weekStart: week });
  check('重启后数据还在', r.body.data.plans.some(p => p.activityId === 'wave' && p.day === 6));
  r = await action('listphotos');
  check('重启后照片与文件还在', r.body.data.photos.some(photo => photo.id === storedPhoto.id)
    && (await fetch(BASE + storedPhoto.url)).ok);
  r = await action('listmessages');
  check('重启后便签还在', r.body.data.messages.some(message => message.id === storedMessage.id));
  r = await action('getweek', { weekStart: week }, newUser.id);
  check('重启后协作者仍可编辑', r.body.data.canWrite);
  check('主人可移除协作者', (await changeUsers({ removeId: newUser.id }, 'amin')).ok);
  r = await action('addmessage', { text: '移出后的写操作' }, newUser.id);
  check('移出后立即失去写权限', r.status === 403);

  server.kill();
  await new Promise(resolve => server.on('exit', resolve));
  server = await startServer(path.join(dataDir, 'empty'), '0');
  const [emptyWeek, emptyPhotos, emptyMessages] = await Promise.all([
    action('getweek', { weekStart: week }), action('listphotos'), action('listmessages'),
  ]);
  check('SEED=0 首次启动时计划、照片和便签均为空',
    emptyWeek.body.data.plans.length === 0
    && emptyPhotos.body.data.photos.length === 0
    && emptyMessages.body.data.messages.length === 0);

  console.log(`\n全部 ${passed} 项冒烟测试通过`);
} finally {
  server.kill();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
