# readjson 云函数使用说明

## 当前支持
- `type: "datasets"`
- `type: "news"`（也兼容 `type: "new"`）
- `type: "tutorials"`

## 前端调用
```js
wx.cloud.callFunction({
  name: "readjson",
  data: { type: "datasets" }
});
```

如需强制跳过 60 秒内的函数内存缓存：
```js
wx.cloud.callFunction({
  name: "readjson",
  data: { type: "datasets", forceRefresh: true }
});
```

## 定时更新 JSON（推荐）
1. 在云存储里固定文件路径（例如 `datasets.json` / `new.json` / `tutorials.json`）。
2. 每次定时任务只覆盖同一路径文件内容，不改业务代码。
3. 云函数读到的是最新文件；如果要立即生效可在调用时加 `forceRefresh: true`。

## 可配置映射（可选）
可以在云函数环境变量中设置 `JSON_FILE_ID_MAP`，覆盖默认文件映射，例如：

```json
{
  "datasets": "cloud://.../datasets.json",
  "news": "cloud://.../new.json",
  "tutorials": "cloud://.../tutorials.json"
}
```
