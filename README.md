# MAP 考试题库 · 教师版

MAP 官方原卷题库（26 个系列、525 套、7745 题），纯静态网站：单题原卷图、官方答案、中文详解、中英对照与官方英文原版解析。

## 在线地址

https://maxiaoyuan918.github.io/MAP-question-bank/

## 本地预览

直接用浏览器打开 `index.html` 即可，无需服务器。

## 部署到 GitHub Pages（只需设置一次）

1. 在 GitHub 新建一个**公开**空仓库，名字 `MAP-question-bank`（不要勾选 README / .gitignore / License）。
2. 在本目录执行：

   ```bash
   git remote add origin git@github.com:maxiaoyuan918/MAP-question-bank.git
   git push -u origin main
   ```

3. 打开仓库的 **Settings → Pages**：
   - Source 选 **Deploy from a branch**
   - Branch 选 **main**，目录选 **/ (root)**，点 **Save**
4. 等 1–3 分钟，访问上面的在线地址。`.nojekyll` 已存在，可跳过 Jekyll 构建。

## 后期更新（每次改完题库）

```bash
./deploy.sh "说明这次改了什么"
```

脚本会自动检查 `app.js` 语法和 `data/bank.js` 数据、提交并推送；1–2 分钟后 Pages 自动生效。若只改了 `data/bank.js`，浏览器可能有缓存，按 `Cmd+Shift+R` 强制刷新即可。

手动方式等价于：

```bash
git add -A && git commit -m "更新说明" && git push origin main
```

## 注意

- 仓库约 400 MB（1 万多张原卷图），公开仓库所有人可访问；若只想教师内部使用，请改为私有仓库（Pages 需 GitHub Pro）或换用带访问控制的托管。
- GitHub Pages 建议站点总量 < 1 GB、每月流量 < 100 GB。频繁更新只改 `data/bank.js`，历史会缓慢增长，接近上限时可重新压缩历史。
