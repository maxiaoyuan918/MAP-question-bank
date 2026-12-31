#!/usr/bin/env bash
# 一键发布：本地改动 -> 提交 -> 推送到 GitHub，Pages 自动重新构建
# 用法： ./deploy.sh            （自动用当前时间做提交说明）
#        ./deploy.sh "补完 G3 数学详解"   （自定义提交说明）
set -euo pipefail
cd "$(dirname "$0")"

# 1) 基础校验：前端语法 + 题库数据可解析
node --check app.js
python3 -c "import json,re;s=open('data/bank.js',encoding='utf8').read();json.loads(s[s.index('{'):s.rindex('}')+1])" >/dev/null

# 2) 检查远端
if ! git remote get-url origin >/dev/null 2>&1; then
  echo "还没有配置远端。请先执行："
  echo "  git remote add origin git@github.com:maxiaoyuan918/map-question-bank.git"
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
echo "已推送。等 1-2 分钟，GitHub Pages 会自动更新："
echo "  https://maxiaoyuan918.github.io/map-question-bank/"
