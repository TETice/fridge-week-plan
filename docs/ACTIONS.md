# Actions

全部走 `POST /api/actions/<name>`，请求体 JSON，请求头 `x-fridge-user: <用户 id>`。
成功返回 `{ok:true, data:{...}}`；失败返回 `{ok:false, error:"..."}` 与对应状态码
（400 入参不合法 / 403 只读访客 / 404 不存在 / 413 请求体太大）。

读 action 访客可调用；写 action 仅名单内用户（主人与协作者同权）。

| action | 权限 | 入参 | 出参 |
| --- | --- | --- | --- |
| `getweek` | 读 | `{weekStart}` 或 `{monday}`，周一日期 | `{weekStart, me, isOwner, canWrite, plans[]}`，每枚贴带 `canEdit` |
| `addplan` | 写 | `{weekStart, day, activityId}` | `{plan}` |
| `moveplan` | 写 | `{id, day, weekStart?}`，可选日期需与原周一致 | `{plan}` |
| `deleteplan` | 写 | `{id}` | `{deleted}` |
| `clearweek` | 写 | `{weekStart}` | `{weekStart, removed}` |
| `listphotos` | 读 | `{}` | `{photos[]}` 最新上传在前 |
| `addphoto` | 写 | `{dataUrl, caption?}`，`image` 可作为 `dataUrl` 的别名，jpeg/png/webp，<=2.5MB | `{photo, id}` |
| `deletephoto` | 写 | `{id}` | `{deleted}`（同时删上传文件） |
| `listmessages` | 读 | `{}` | `{messages[]}` 最近 200 条，按时间升序 |
| `addmessage` | 写 | `{text}` <=140 字 | `{message}` |
| `deletemessage` | 写 | `{id}` | `{deleted}` |

新增计划和便签也同时返回其 `id`。另有 `GET /api/users` 返回 `{users, me}`，供独立部署版前端切换身份。
`PUT /api/users` 仅主人可调用，传 `{name, color?}` 添加协作者，或传 `{removeId}` 移除，响应包含更新后的名单。
Muse 空间移植时，11 个内容 action 沿用此行为，由平台验证调用者身份并管理邀请名单。

示例：

```bash
curl -X POST http://127.0.0.1:4173/api/actions/addplan \
  -H 'content-type: application/json' -H 'x-fridge-user: amin' \
  -d '{"weekStart":"2026-12-21","day":4,"activityId":"movie"}'
```
