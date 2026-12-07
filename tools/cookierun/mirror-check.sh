#!/bin/bash
# Each test deck in mirror matches: the bot with its plan's lines (A) against the same bot without them (B, planLines 0). Run from the repo root: bash tools/cookierun/mirror-check.sh [games]
N=${1:-4000}
for d in "arena blue" "arena green" "arena yellow" "black arena"; do npx tsx tools/cookierun/mirror.ts "$d" $N --b=planLines:0; done > ${TMPDIR:-/tmp}/mc1.txt &
for d in "black dec" "purple arena" "purple" "red arena"; do npx tsx tools/cookierun/mirror.ts "$d" $N --b=planLines:0; done > ${TMPDIR:-/tmp}/mc2.txt &
wait; cat ${TMPDIR:-/tmp}/mc1.txt ${TMPDIR:-/tmp}/mc2.txt
