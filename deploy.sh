#!/usr/bin/env bash
# 一键发布：本地改动 -> 提交 -> 推送到 GitHub，Pages 自动重新构建
# 用法： ./deploy.sh            （自动用当前时间做提交说明）
#        ./deploy.sh "补完 G3 数学详解"   （自定义提交说明）
set -euo pipefail
cd "$(dirname "$0")"

# 1) 基础校验：前端语法 + 题库数据可解析
node --check app.js
python3 - <<'PY'
import json, os
raw = open('data/manifest.js', encoding='utf8').read()
m = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
missing = []
for se in m['series']:
    p = os.path.join('data', 'series', se['id'] + '.js')
    if not os.path.exists(p):
        missing.append(p)
    else:
        t = open(p, encoding='utf8').read()
        i = t.index('] = ', t.index('window.MAP_SERIES[')) + 4
        json.loads(t[i:t.rindex(';')])
if missing:
    raise SystemExit('缺少系列数据文件: ' + ', '.join(missing))
print('数据校验通过：%d 个系列' % len(m['series']))
PY

# 2) 检查远端
if ! git remote get-url origin >/dev/null 2>&1; then
  echo "还没有配置远端。请先执行："
  echo "  git remote add origin git@github.com:maxiaoyuan918/MAP-question-bank.git"
  exit 1
fi

# 3) 提交
MSG="${1:-更新题库 $(date '+%Y-%m-%d %H:%M')}"
git add -A
if git diff --cached --quiet; then
  echo "没有新改动，无需提交。"
else
  git commit -m "$MSG"
fi

# 4) 推送当前分支
BRANCH="$(git branch --show-current)"
git push -u origin "$BRANCH"
echo "已推送。等 1-2 分钟，Cloudflare Pages 会自动重新部署："
echo "  https://map-question-bank.pages.dev"
