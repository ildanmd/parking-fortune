#!/bin/sh
# 바뀐 자료가 있을 때만 커밋한다. 다른 작업과 겹치면 몇 번 다시 시도한다
set -e
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add data
git diff --cached --quiet && exit 0
git commit -m "자료 갱신"
for i in 1 2 3 4 5; do git pull --rebase && git push && exit 0; sleep $i; done
exit 1
