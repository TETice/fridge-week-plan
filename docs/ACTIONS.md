# Actions

全部走 `POST /api/actions/<name>`，请求体 JSON，请求头 `x-fridge-user: <用户 id>`。
成功返回 `{ok:true, data:{...}}`；失败返回 `{ok:false, error:"..."}` 与对应状态码
（400 入参不合法 / 403 只读访客 / 404 不存在 / 413 请求体太大）。

读 action 访客可调用；写 action 仅名单内用户（主人与协作者同权）。

| action | 权限 | 入参 | 出参 |
| --- | --- | --- | --- |
| `getweek` | 读 | `{weekStart}` 周一日期 | `{weekStart, plans[]}` |
| `addplan` | 写 | `{weekStart, day, activityId}` | `{plan}` |
| `moveplan` | 写 | `{id, day, weekStart?}` | `{plan}` |
| `deleteplan` | 写 | `{id}` | `{deleted}` |
| `clearweek` | 写 | `{weekStart}` | `{weekStart, removed}` |
| `listphotos` | 读 | `{}` | `{photos[]}` 按时间升序 |
| `addphoto` | 写 | `{dataUrl, caption?}` jpeg/png/webp，<=2.5MB | `{photo}` |
| `deletephoto` | 写 | `{id}` | `{deleted}`（同时删上传文件） |
| `listmessages` | 读 | `{}` | `{messages[]}` 按时间升序 |
| `addmessage` | 写 | `{text}` <=140 字 | `{message}` |
| `deletemessage` | 写 | `{id}` | `{deleted}` |

另有 `GET /api/users` 返回 `{users, me}`，供前端用户切换。

示例：

```bash
curl -X POST http://127.0.0.1:4173/api/actions/addplan \
  -H 'content-type: application/json' -H 'x-fridge-user: amin' \
  -d '{"weekStart":"2026-12-21","day":4,"activityId":"movie"}'
```
