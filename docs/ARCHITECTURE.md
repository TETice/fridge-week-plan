# 架构

## 总览

```text
浏览器（原生 HTML/CSS/JS，无框架、无外部资源）
  │  POST /api/actions/<name>   请求头 x-fridge-user: <用户 id>
  ▼
Node >=20 零依赖服务（server/server.mjs）
  ├─ 静态托管：/ 、/client/* 、/uploads/<照片>（其余路径一律 404，防路径穿越）
  ├─ GET /api/users：本地用户名单 + 当前身份，主人可用 PUT 更新名单
  └─ 11 个 action → JSON 文件库 data/db.json（原子替换写入）+ data/uploads/ 照片文件
```

## 三个视图

厨房、冰箱和软木板共享固定的场景坐标。浏览器在 `.kitchen-world` 上平移和等比缩放镜头，取景框独立裁切。途中改选时从屏幕上当前的变换矩阵继续。开启减少动态效果后直接就位。

- `far` 远景：厨房采用正视镜头，房间与冰箱由两个原创 SVG 绘制。冰箱门展示活动物件，推近后阅读署名，墙面上的大软木板可浏览照片和留言。
- `fridge` 冰箱近景：镜头推向门面，保留完整的七天分区，底部显示冰箱贴托盘与导出、清空操作。
- `board` 软木板近景：镜头移到板前，可浏览照片和便签。两件物品之间切换时，镜头途中略微后退再推近。

手机端（<=760px）展示同一房间的局部，可横向浏览全景。拥挤的日期只放能容纳的冰箱贴，从日期行的「···」可查看当天全部安排。

## 数据模型

`data/db.json` 三个数组：

- `plans`：`{id, weekStart(周一 YYYY-MM-DD), day(0-6, 0=周一), activityId,
  createdBy, createdByName, createdAt, seed?}`
- `photos`：`{id, url(/uploads/... 或种子 SVG dataUrl), caption,
  createdBy, createdByName, createdAt, seed?}`
- `messages`：`{id, text, createdBy, createdByName, createdAt, seed?}`

九种活动 `activityId`：`movie fitness trip food reading game friends tidy wave`。
前端绘制和服务端校验共用 `client/activities.js` 的 `ACTIVITIES`。

## 权限

本地名单（`seed/users.json` 或 `FRIDGE_USERS`）内 `owner`/`collaborator` 同权；
名单外与 `guest` 只读，写 action 在服务端返回 403。
这份本地名单只适合内网或额外鉴权保护的部署（见 README）。独立版用浏览器选择的名单身份，Muse 版应从平台验证调用者身份。
主人维护的名单随数据库持久化，未编辑过名单的实例使用环境变量或虚构种子的初始名单。

## 安全边界（服务端强制，不靠前端）

- 入参校验：`weekStart` 必须是真实日期且为周一，`day` 0-6，`activityId` 白名单，
  文本长度上限（便签 140 字、照片说明 60 字）。
- 上传：只收 jpeg/png/webp 的 base64 dataUrl，解码后 <=2.5MB 且文件头与声明类型一致；
  客户端先 canvas 压缩重绘，EXIF 不上传。请求体上限 4MB。
- 静态路径：只允许 `index.html`、`client/`、`uploads/`，`../` 穿越返回 404；
  uploads 文件名严格匹配 `photo-<uuid>.<ext>`。
- 写入原子化：先写 `db.json.tmp` 再 rename，重启不丢数据。

## 种子

首次建库（无 `data/db.json`）且 `SEED!=0` 时写入虚构种子：当前周 4 枚示例计划、
7 张示例照片（内联 SVG）、1 张示例便签，均带 `seed:true`。
清空整周/取下即可去掉；彻底重置删 `data/` 后以 `SEED=0` 启动。

厨房模型使用毫米为单位，台面高 900 mm，冰箱高 1800 mm、宽 760 mm。运行 `node scripts/render-kitchen.mjs` 可以重新投影生成静态厨房 SVG，输出的冰箱和软木板边界用于定位交互层。
