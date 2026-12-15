#!/bin/bash
# Shadow score over every recorded game of Jeff's, each on the engine it was played on, with the current bot.
# Run from the repo root:  bash tools/cookierun/shadow-all.sh [--w=k:v,...] [--level=hard|expert] [--noclock] [full]
# --noclock: Hard and Expert use their full number of sample games with no time limit, so a run repeats and does not depend on how busy the machine is.
# With "idle" instead: the CPU's own Cookies that did nothing for the turn in those games (idle.ts), games Jeff lost included.
# Only games Jeff won are scored (LOST lists the ids he lost; they are left out of the shadow score).
# Add an entry to MAP for new records: <engine commit>:<records file>:<ids>. Always pin the commit the game was played on (card data and rules change), never "main".
set -e
R=$(pwd); T=${TMPDIR:-/tmp}/tcgsimu-shadow; mkdir -p $T
MAP="c88b382:tools/cookierun/records/2026-12-06.json:3,5,6,7 a588349:tools/cookierun/records/2026-12-06b.json:13 9e83a24:tools/cookierun/records/2026-12-06b.json:14,15 f5e6b39:tools/cookierun/records/2026-12-06b.json:30 6ce4576:tools/cookierun/records/2026-12-07.json:44 4a09102:tools/cookierun/records/2026-12-07b.json:171 146d52d:tools/cookierun/records/2026-12-07b.json:176 146d62b:tools/cookierun/records/2026-12-07b.json:178 1777186:tools/cookierun/records/2026-12-08.json:224,225,226,229 1777186:tools/cookierun/records/2026-12-08.json:230 1777186:tools/cookierun/records/2026-12-08.json:231,232,234 1777186:tools/cookierun/records/2026-12-08.json:235 1777186:tools/cookierun/records/2026-12-08.json:236,241,288 2186c5b:tools/cookierun/records/2026-12-09.json:306,307 f45177b:tools/cookierun/records/2026-12-09.json:310,311,312,313 f45177b:tools/cookierun/records/2026-12-09.json:315,316,317,320 f45177b:tools/cookierun/records/2026-12-09.json:321,328,329,330 f45177b:tools/cookierun/records/2026-12-09.json:332,345,346 f45177b:tools/cookierun/records/2026-12-09.json:309 f45177b:tools/cookierun/records/2026-12-09.json:314 f45177b:tools/cookierun/records/2026-12-09.json:334 f45177b:tools/cookierun/records/2026-12-09.json:344 973c668:tools/cookierun/records/2026-12-09.json:349 973c668:tools/cookierun/records/2026-12-10.json:390 2ff7c34:tools/cookierun/records/2026-12-10.json:391,399,403,405 2ff7c34:tools/cookierun/records/2026-12-10.json:402 2ff7c34:tools/cookierun/records/2026-12-10.json:404 2ff7c34:tools/cookierun/records/2026-12-10.json:426,427"
LOST=" 178 230 235 309 314 334 344 349 402 404 "
W=""; L=""; FULL=""; NC=""; TOOL=shadow; for a in "$@"; do case $a in --w=*) W=$a;; --level=*) L=$a;; --noclock) NC=$a;; full) FULL=1;; idle) TOOL=idle;; esac; done
O=$T/out$TOOL${L#--level=}; mkdir -p $O; rm -f $O/shadow_*.jsonl
for e in $MAP; do
  h=${e%%:*}; rest=${e#*:}; f=${rest%%:*}; ids=${rest##*:}
  if [ $TOOL = shadow ] && [ "${LOST/ $ids /}" != "$LOST" ]; then continue; fi
  if [ "$h" = main ]; then D=$R; else
    D=$T/w$h
    [ -d $D ] || git worktree add -q --detach $D $h
    ln -sfn $R/node_modules $D/node_modules
    cp $R/src/sim/cr/ai.ts $R/src/sim/cr/plan.ts $D/src/sim/cr/; cp $R/src/sim/search.ts $D/src/sim/search.ts; for g in src/sim/cr/search.ts src/sim/cr/judge-net.ts src/sim/shared.ts; do [ -f $R/$g ] && cp $R/$g $D/$g; done; cp $R/tools/cookierun/shadow.ts $R/tools/cookierun/idle.ts $D/tools/cookierun/
  fi
  (cd $D && npx tsx tools/cookierun/$TOOL.ts $R/$f $ids $W $L $NC > $O/shadow_${h}_${ids//,/_}.jsonl 2>/dev/null) &
done
wait
if [ $TOOL = idle ]; then cat $O/shadow_*.jsonl; exit; fi
if [ -n "$FULL" ]; then python3 $R/tools/cookierun/shadow-sum.py $O/shadow_*.jsonl; else python3 $R/tools/cookierun/shadow-sum.py $O/shadow_*.jsonl 2>/dev/null | head -14; fi
