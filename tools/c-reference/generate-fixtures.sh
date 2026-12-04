#!/bin/sh
# Builds the original C Towers generator and records reference puzzles,
# with the original solver's answers, for the TypeScript port's tests.
#
# Usage: tools/c-reference/generate-fixtures.sh [path-to-original-puzzles-repo]
# Needs: gcc, node. Default puzzles path: ../puzzles (sibling folder).

set -e

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
PUZZLES="${1:-$ROOT/../puzzles}"
BUILD="$HERE/build"
OUT="$ROOT/src/games/towers/testing/reference-puzzles.json"

mkdir -p "$BUILD" "$(dirname "$OUT")"
gcc -O2 -std=c99 -I"$PUZZLES" -o "$BUILD/towers-reference" \
    "$HERE/towers-reference.c" \
    "$PUZZLES/towers.c" "$PUZZLES/latin.c" "$PUZZLES/matching.c" \
    "$PUZZLES/tree234.c" "$PUZZLES/random.c" "$PUZZLES/malloc.c" \
    "$PUZZLES/misc.c" "$PUZZLES/nullfe.c"

# Parameter sets: every size and difficulty the app offers (the original's
# difficulty letters: e = Easy, h = Hard, x = Extreme, the app's Easy,
# Medium and Hard), the original's 3×3 (where Extreme falls back to Hard),
# and short game IDs (which start from the original's default, Easy).
PARAMS=""
for n in 3 4 5 6 7 8 9; do
    for d in e h x; do PARAMS="$PARAMS ${n}d$d"; done
done
PARAMS="$PARAMS 5 7"

# Seeds: a fixed mix of short seeds and 15-digit seeds like the app makes.
SEEDS=""
i=1
while [ $i -le 20 ]; do
    SEEDS="$SEEDS $i $((i * 7919))$((i * 104729))31337"
    i=$((i + 1))
done

TSV="$BUILD/reference.tsv"
: > "$TSV"
for p in $PARAMS; do
    "$BUILD/towers-reference" "$p" $SEEDS >> "$TSV"
done

node -e '
const fs = require("fs");
const rows = fs.readFileSync(process.argv[1], "utf8").trim().split(/\r?\n/)
  .map(l => { const [params, seed, description, solution] = l.split("\t");
              return { params, seed, description, solution }; });
fs.writeFileSync(process.argv[2], JSON.stringify(rows, null, 2) + "\n");
console.log(rows.length + " reference puzzles written to " + process.argv[2]);
' "$TSV" "$OUT"
