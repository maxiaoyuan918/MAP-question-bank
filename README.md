# MAP 考试题库 · 教师版

MAP 官方原卷题库（26 个系列、525 套、7745 题），纯静态网站：单题原卷图、官方答案、中文详解、中英对照与官方英文原版解析。

## 在线地址

https://map-question-bank.pages.dev

## 部署方式

Cloudflare Pages 已连接本仓库的 `main` 分支：每次 `git push` 后自动重新部署，无需手动上传。

- 分支：`main`
- Framework preset：`None`
- Build command：留空
- Build output directory：`/`
- `_headers`：`index.html` / `app.js` / `styles.css` / `data/bank.js` 每次校验更新；`assets/*` 缓存 7 天
- `.nojekyll`：仅为兼容 GitHub Pages 保留

## 本地预览

直接用浏览器打开 `index.html` 即可，无需服务器。

## 后期更新（每次改完题库）

```bash
./deploy.sh "说明这次改了什么"
```

脚本会先检查 `app.js` 语法与 `data/bank.js` 数据是否可解析，再提交并推送到 GitHub；Cloudflare Pages 检测到推送后 1–2 分钟自动上线。也可以手动：

```bash
git add -A && git commit -m "更新说明" && git push origin main
```

## 注意

- 仓库约 400 MB（1 万余张原卷图）。Cloudflare Pages 免费版上限：单站点 20,000 个文件、单文件 25 MiB，目前约 10,470 个文件、最大文件 `data/bank.js` 约 19 MB。
- 全量 `data/bank.js` 19 MB，Brotli 压缩后约 2.9 MB，首次打开需下载这部分；浏览器会走校验缓存，更新后自动取新版。
- GitHub 仓库是公开的（任何人可看源码与原卷图）；网站访客只会看到 `map-question-bank.pages.dev`。若想仓库也仅自己可见，可在 GitHub 把仓库改为私有（Cloudflare Pages 免费版同样支持私有仓库拉取）。
