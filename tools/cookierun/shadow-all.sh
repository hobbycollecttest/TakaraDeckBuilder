#!/bin/bash
# Shadow score over every recorded game of Jeff's, each on the engine it was played on, with the current bot.
# Run from the repo root:  bash tools/cookierun/shadow-all.sh [--w=k:v,...] [--level=hard|expert[:sample games]] [full]
# With "idle" instead: the CPU's own Cookies that did nothing for the turn in those games (idle.ts).
# Add an entry to MAP for new records: <engine commit>:<records file>:<ids>. Always pin the commit the game was played on (card data and rules change), never "main".
set -e
R=$(pwd); T=${TMPDIR:-/tmp}/tcgsimu-shadow; mkdir -p $T
MAP="c88b382:tools/cookierun/records/2026-12-06.json:3,5,6,7 a588349:tools/cookierun/records/2026-12-06b.json:13 9e83a24:tools/cookierun/records/2026-12-06b.json:14,15 f5e6b39:tools/cookierun/records/2026-12-06b.json:30 6ce4576:tools/cookierun/records/2026-12-07.json:44 4a09102:tools/cookierun/records/2026-12-07b.json:171"
W=""; FULL=""; L=""; TOOL=shadow; for a in "$@"; do case $a in --w=*) W=$a;; --level=*) L=$a;; full) FULL=1;; idle) TOOL=idle;; esac; done
O=$T/out$TOOL${L#--level=}; O=${O//:/_}; mkdir -p $O; rm -f $O/shadow_*.jsonl
for e in $MAP; do
  h=${e%%:*}; rest=${e#*:}; f=${rest%%:*}; ids=${rest##*:}
  if [ "$h" = main ]; then D=$R; else
    D=$T/w$h
    [ -d $D ] || git worktree add -q --detach $D $h
    ln -sfn $R/node_modules $D/node_modules
    cp $R/src/sim/cr/ai.ts $D/src/sim/cr/ai.ts; cp $R/src/sim/search.ts $D/src/sim/search.ts; cp $R/tools/cookierun/shadow.ts $R/tools/cookierun/idle.ts $D/tools/cookierun/
  fi
  (cd $D && npx tsx tools/cookierun/$TOOL.ts $R/$f $ids $W $L > $O/shadow_${h}_${ids//,/_}.jsonl 2>/dev/null) &
done
wait
if [ $TOOL = idle ]; then cat $O/shadow_*.jsonl; exit; fi
if [ -n "$FULL" ]; then python3 $R/tools/cookierun/shadow-sum.py $O/shadow_*.jsonl; else python3 $R/tools/cookierun/shadow-sum.py $O/shadow_*.jsonl 2>/dev/null | head -14; fi
