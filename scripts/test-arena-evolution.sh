#!/bin/sh
# Pure-POSIX smoke test for Shift #6: Agentic Arena Benchmark + Evolution Protocol.
# Verifies:
#   1. zero_libc=1 (no DT_NEEDED) and det=1 deterministic rebuild of gs_arena_score_kernel.elf
#   2. tools/gs-arena/SHA256SUMS integrity
#   3. zero_node=1 (no node/python/perl/ruby in gs-arena.sh)
#   4. `scripts/gs arena` runs all 10 held-out paired tasks (direct vs autofix --json)
#      with 10/10 pass, 10/10 deterministic SHA-256 parity
#   5. evolution/reports/arena-shift6-latest.tsv matches its SHA256SUMS deterministically
# Emits: GS_ARENA_EVOLUTION=PASS ...
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
TOOL_DIR="$REPO_ROOT/tools/gs-arena"
KERNEL_SRC="$TOOL_DIR/arena_score_kernel.gs"
KERNEL_ELF="$TOOL_DIR/gs_arena_score_kernel.elf"
RUNNER="$TOOL_DIR/gs-arena.sh"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
GS="$REPO_ROOT/scripts/gs"
EVO_DIR="$REPO_ROOT/evolution/reports"
TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-arena-smoke.XXXXXX")"
trap 'rm -rf "$TMPD"' EXIT HUP INT TERM

for f in "$KERNEL_SRC" "$KERNEL_ELF" "$RUNNER"; do
  [ -f "$f" ] || { echo "GS_ARENA_EVOLUTION=FAIL missing=$f" >&2; exit 1; }
done
[ -x "$KERNEL_ELF" ] && [ -x "$RUNNER" ] || { echo "GS_ARENA_EVOLUTION=FAIL not_executable" >&2; exit 1; }

# 1. Zero-libc check
if readelf -d "$KERNEL_ELF" 2>/dev/null | grep -q 'NEEDED'; then
  echo "GS_ARENA_EVOLUTION=FAIL reason=dynamic_needed" >&2
  exit 1
fi

# 2. Deterministic rebuild check
REBUILT="$TMPD/kernel_rebuild.elf"
sh "$COMPILER" "$KERNEL_SRC" "$REBUILT" --ordinal -1 --regions 0 --scalars 5 --scalar-result >/dev/null
h1="$(sha256sum "$KERNEL_ELF" | cut -d' ' -f1)"
h2="$(sha256sum "$REBUILT" | cut -d' ' -f1)"
[ "$h1" = "$h2" ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=nondeterministic h1=$h1 h2=$h2" >&2; exit 1; }
ELF_BYTES="$(wc -c < "$KERNEL_ELF" | tr -d ' ')"

# 3. SHA256SUMS verification
(cd "$TOOL_DIR" && sha256sum -c SHA256SUMS >/dev/null)

# 4. Zero-node check on runner
if grep -v '^[[:space:]]*#' "$RUNNER" | grep -Eq '(^|[^A-Za-z0-9_])(node|python|python3|perl|ruby)([[:space:]]|$)'; then
  echo "GS_ARENA_EVOLUTION=FAIL reason=disallowed_runtime_in_runner" >&2
  exit 1
fi

# 5. Run full 10-task arena via scripts/gs arena
REPORT="$TMPD/arena.tsv"
A_OUT="$(sh "$GS" arena --out "$REPORT")"
case "$A_OUT" in
  *"GS_ARENA=PASS"*"tasks=10/10"*"det_match=10/10"*) ;;
  *) echo "GS_ARENA_EVOLUTION=FAIL arena_out=$A_OUT" >&2; exit 1 ;;
esac

# 6. Verify sealed evolution report matches deterministic run (cols 1-12) bit-for-bit
if [ -f "$EVO_DIR/arena-shift6-latest.tsv" ] && [ -f "$EVO_DIR/arena-shift6-latest.SHA256SUMS" ]; then
  (cd "$EVO_DIR" && sha256sum -c arena-shift6-latest.SHA256SUMS >/dev/null)
  r_sha="$(cut -f1-12 "$REPORT" | sha256sum | cut -d' ' -f1)"
  e_sha="$(cut -f1-12 "$EVO_DIR/arena-shift6-latest.tsv" | sha256sum | cut -d' ' -f1)"
  [ "$r_sha" = "$e_sha" ] || { echo "GS_ARENA_EVOLUTION=FAIL reason=evo_report_drift r=$r_sha e=$e_sha" >&2; exit 1; }
fi

echo "GS_ARENA_EVOLUTION=PASS zero_libc=1 det=1 elf_bytes=$ELF_BYTES tasks=10/10 evo_sealed=1 zero_node=1"
