#!/bin/sh
# Pure-POSIX / Zero-Libc Agentic Arena Benchmark + Evolution Protocol semantic dedup index.
# Zero Python, zero Node, zero awk, zero sed — delegates directly to zero-libc ELF64 binaries:
#   - integration/scripts-zero-py/gs_std_sem_index.elf
#   - integration/final-zero-legacy/gs_agentic_arena.elf
set -eu

ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
ARENA_DIR="$ROOT/benchmarks/agentic-arena"
TASKS_TSV="$ARENA_DIR/tasks.tsv"
SEM_INDEX="$ROOT/evolution/std-semantic-index.tsv"
SEM_INDEX_ELF="$ROOT/integration/scripts-zero-py/gs_std_sem_index.elf"
ARENA_ELF="$ROOT/integration/final-zero-legacy/gs_agentic_arena.elf"

[ -f "$TASKS_TSV" ] || { echo "ERR: missing $TASKS_TSV" >&2; exit 2; }
[ -x "$SEM_INDEX_ELF" ] || { echo "ERR: missing $SEM_INDEX_ELF" >&2; exit 2; }
[ -x "$ARENA_ELF" ] || { echo "ERR: missing $ARENA_ELF" >&2; exit 2; }

# 1. Build Evolution Protocol semantic deduplication index over std/*.gs (zero-libc ELF64)
env -i PATH="" "$SEM_INDEX_ELF" "$ROOT/std" "$SEM_INDEX"

# 2. Verify all 30 Agentic Arena tasks and run native zero-libc microbenchmark
env -i PATH="" "$ARENA_ELF" run-all "$TASKS_TSV"
env -i PATH="" "$ARENA_ELF" bench "${GS_ARENA_BENCH_ITERS:-1000}"
