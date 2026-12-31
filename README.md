# MAP 考试题库 · 教师版

MAP 官方原卷题库（26 个系列、525 套、7745 题），纯静态网站：单题原卷图、官方答案、官方英文原版解析（置顶）、题目与答案中文对应翻译、中文详解与中英对照。

## 在线地址

https://map-question-bank.pages.dev

## 部署方式

Cloudflare Pages 已连接本仓库的 `main` 分支：每次 `git push` 后自动重新部署，无需手动上传。

- 分支：`main`
- Framework preset：`None`
- Build command：留空
- Build output directory：`/`
- `_headers`：`index.html` / `auth.js` / `app.js` / `styles.css` / `data/manifest.js` / `data/series/*` 每次校验更新；`assets/*` 缓存 7 天
- `.nojekyll`：仅为兼容 GitHub Pages 保留

## 登录访问

网站打开后先显示教师登录页，输入用户名和密码后才能进入题库（登录状态保存在本机浏览器，30 天内免登录；右上角「退出」可注销）。

- 账号配置在 `auth.js` 顶部：`USER` 为用户名（不区分大小写），`PASS_HASH` 为 `sha256('map:teacher:' + 密码)` 的哈希，仓库中不保存明文密码。
- 说明：本站是纯静态站点，登录属于前端门禁，用于防止链接被随意打开浏览；页面和题库脚本在登录成功前不会加载。若需要服务端级别的强鉴权，可在 Cloudflare 控制台为 Pages 项目启用 Access（Zero Trust）。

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

## 数据结构与加载方式

- `data/manifest.js`：系列 / 套题目录（约 100 KB），首屏只加载它。
- `data/series/<系列ID>.js`：26 个系列各一个文件，只有选中该系列、打开相关标记/错题或使用搜索时才加载；其余系列不再后台预下载，省流量。
- 首屏只用下载目录 + 当前系列，不再下载旧的 19 MB 全量 `data/bank.js`。
- 以后增删题目：直接改 `data/manifest.js` 和对应 `data/series/*.js`，保持 `window.MAP_MANIFEST` / `window.MAP_SERIES` 结构，且目录里的 `questionCount` 与题目数一致。

## 题卡解析结构与翻译字段

参考答案下方依次为：官方英文答案解析（原版，置顶）→ 中文对应翻译 · 题目与答案 → 中英对照逐句精讲（折叠）→ 详细解析（中文）→ 知识点 → 官方答案页原图（折叠）。

中文对应翻译的数据字段：

- `q.bilingual.stemZh`：题干中文译文（G2 数学、G2/G3 阅读为逐题手写，其余为翻译引擎生成的中文参考译文）
- `q.bilingual.optionsZh`：`[{letter, text}]` 选项中文对照
- `q.bilingual.answerZh`：正确答案的中文对应（如 `C. x+17 < y+20` 的中文译文）
- `q.officialReasonZh`：官方英文答案解析的中文参考译文；英文原版仍在 `q.officialReason`

译文由上级目录的 `translate_all.py`（生成 `zh_cache.json`）与 `apply_translations.py`（写回系列文件）维护，可在缓存基础上重跑。

## 注意

- 仓库约 380 MB（1 万余张原卷图）。Cloudflare Pages 免费版上限：单站点 20,000 个文件、单文件 25 MiB；目前约 10,500 个文件，最大文件约 1.1 MB（`data/series/g3_lu.js`）。
- GitHub 仓库是公开的（任何人可看源码与原卷图）；网站访客只会看到 `map-question-bank.pages.dev`。若想仓库也仅自己可见，可在 GitHub 把仓库改为私有（Cloudflare Pages 免费版同样支持私有仓库拉取）。
