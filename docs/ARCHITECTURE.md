# 架构

## 总览

```text
浏览器（原生 HTML/CSS/JS，无框架、无外部资源）
  │  POST /api/actions/<name>   请求头 x-fridge-user: <用户 id>
  ▼
Node >=20 零依赖服务（server/server.mjs）
  ├─ 静态托管：/ 、/client/* 、/uploads/<照片>（其余路径一律 404，防路径穿越）
  ├─ GET /api/users：本地用户名单 + 当前身份
  └─ 11 个 action → JSON 文件库 data/db.json（原子替换写入）+ data/uploads/ 照片文件
```

## 三个视图

同一厨房场景，靠 `data-view` 切换布局与过渡动画，不跳页面：

- `far` 远景：冰箱约占画面四成，软木板挂墙，底部本周清单条可读。
- `fridge` 冰箱近景：冰箱居中放大（`aspect-ratio: 300/560` 锁死，只等比缩放），
  软木板退到右上角；底部出现冰箱贴收纳盘与导出/清空操作。
- `board` 软木板近景：板子居中放大，冰箱退到左侧虚化；底部出现上传/便签操作。

手机端（<=720px）冰箱与板子上下错开排布、清单条横滑，保证不重叠不破版。

## 数据模型

`data/db.json` 三个数组：

- `plans`：`{id, weekStart(周一 YYYY-MM-DD), day(0-6, 0=周一), activityId,
  createdBy, createdByName, createdAt, seed?}`
- `photos`：`{id, url(/uploads/... 或种子 SVG dataUrl), caption,
  createdBy, createdByName, createdAt, seed?}`
- `messages`：`{id, text, createdBy, createdByName, createdAt, seed?}`

九种活动 `activityId`：`movie fitness trip food reading game friends tidy wave`，
与前端 `client/app.js` 的 `ACTIVITIES` 一一对应，服务端校验白名单。

## 权限

本地名单（`seed/users.json` 或 `FRIDGE_USERS`）内 `owner`/`collaborator` 同权；
名单外与 `guest` 只读，写 action 在服务端返回 403。
这是 Muse 身份体系的本地等价实现，不是账号安全，不要暴露公网（见 README）。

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
1 张示例照片（内联 SVG）、1 张示例便签，均带 `seed:true`。
清空整周/取下即可去掉；彻底重置删 `data/` 后以 `SEED=0` 启动。
