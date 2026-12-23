#!/bin/sh
# Запуск всех проверок Lite (из папки lite/). Нужны python3 и playwright (chromium).
cd "$(dirname "$0")/.." || exit 1
rc=0
for t in lite-s2-browser lite-s3-browser lite-s4-browser lite-s5-e2e lite-s6-pwa lite-g1-browser lite-g2-browser lite-g3-sync lite-t3-track lite-t4-goals lite-t5-base lite-t6-403 lite-h1-sync-persist lite-s7-stopwatch; do
  echo "== $t"; python3 tests/$t.py 2>&1 | grep -E "FAIL|Итого" || rc=1
done
exit $rc
