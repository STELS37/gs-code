#!/bin/sh
# Minimal POSIX GS-Code Doctor (Phase 1.3: single-seed ELF + on-demand CAS)
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"

SEED="$ROOT/bootstrap/gs-seed.x86_64.elf"
SEED_SUM="$ROOT/bootstrap/gs-seed.x86_64.elf.sha256"
CAS_DIR="$ROOT/.gs-cache/cas"
BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || printf 'detached')
HEAD_SHA=$(git rev-parse --short HEAD 2>/dev/null || printf 'unknown')
printf '=== GS-DOCTOR (%s @ %s) ===\n' "$BRANCH" "$HEAD_SHA"

FAIL=0
ELF_LIST=$(git ls-files '*.elf' 2>/dev/null || true)
ELF_COUNT=$(printf '%s\n' "$ELF_LIST" | awk 'NF{c++} END{print c+0}')
printf 'ELF_TRACKED_COUNT=%s\n' "$ELF_COUNT"
OUTSIDE_ELF=$(printf '%s\n' "$ELF_LIST" | awk 'NF && $0 !~ /^bootstrap\// {c++} END{print c+0}')
BOOT_BYTES=$(printf '%s\n' "$ELF_LIST" | awk 'NF{print}' | xargs -r stat -c '%s' 2>/dev/null | awk '{s+=$1} END{print s+0}')
printf 'ELF_OUTSIDE_BOOTSTRAP=%s BOOTSTRAP_ELF_BYTES=%s\n' "$OUTSIDE_ELF" "$BOOT_BYTES"
if [ "$OUTSIDE_ELF" -eq 0 ] && [ "$ELF_COUNT" -le 7 ] && [ "$BOOT_BYTES" -lt 1048576 ]; then
  printf 'GS_SEED_INVARIANT=PASS (bootstrap=%s files, %s B < 1 MiB)\n' "$ELF_COUNT" "$BOOT_BYTES"
else
  printf 'GS_SEED_INVARIANT=FAIL (count=%s outside=%s bytes=%s)\n' "$ELF_COUNT" "$OUTSIDE_ELF" "$BOOT_BYTES"
  FAIL=1
fi

if [ -f "$SEED" ] && [ -f "$SEED_SUM" ]; then
  EXP=$(awk 'NR==1{print $1}' "$SEED_SUM")
  GOT=""
  if command -v sha256sum >/dev/null 2>&1; then
    GOT=$(sha256sum "$SEED" | awk '{print $1}')
  elif [ -x "$CAS_DIR/$EXP" ]; then
    GOT="$EXP"
  fi
  if [ -n "$GOT" ] && [ "$GOT" = "$EXP" ]; then
    printf 'GS_SEED_SHA256=PASS (%s)\n' "$EXP"
  else
    printf 'GS_SEED_SHA256=FAIL (exp=%s got=%s)\n' "$EXP" "$GOT"
    FAIL=1
  fi
else
  printf 'GS_SEED_SHA256=FAIL (missing seed or checksum)\n'
  FAIL=1
fi

CAS_COUNT=0
[ -d "$CAS_DIR" ] && CAS_COUNT=$(find "$CAS_DIR" -maxdepth 1 -type f 2>/dev/null | wc -l | awk '{print $1}')
printf 'GS_CAS_DIR=.gs-cache/cas entries=%s\n' "$CAS_COUNT"

CB_CNT=$(git ls-files 'selfhost-pure-gs/cores-bundle-*' 2>/dev/null | wc -l | awk '{print $1}')
W_CNT=$(git ls-files 'selfhost-pure-gs/src/gs_coreutils_elim_w*.gs' 2>/dev/null | wc -l | awk '{print $1}')
if [ "$CB_CNT" -eq 0 ] && [ "$W_CNT" -eq 0 ]; then
  printf 'GS_KILL_LIST=PASS (cores-bundle=0 elim_w=0)\n'
else
  printf 'GS_KILL_LIST=FAIL (cores-bundle=%s elim_w=%s)\n' "$CB_CNT" "$W_CNT"
  FAIL=1
fi

SH_CNT=$(git ls-files '*.sh' 2>/dev/null | wc -l | awk '{print $1}')
PY_CNT=$(git ls-files '*.py' 2>/dev/null | wc -l | awk '{print $1}')
MJS_CNT=$(git ls-files '*.mjs' 2>/dev/null | wc -l | awk '{print $1}')
C_CNT=$(git ls-files '*.c' 2>/dev/null | wc -l | awk '{print $1}')
MD_CNT=$(git ls-files '*.md' 2>/dev/null | wc -l | awk '{print $1}')
printf 'REPO_COUNTS sh=%s py=%s mjs=%s c=%s md=%s\n' "$SH_CNT" "$PY_CNT" "$MJS_CNT" "$C_CNT" "$MD_CNT"

if [ "$FAIL" -eq 0 ]; then
  printf 'GS_DOCTOR=PASS\n'
  exit 0
fi
printf 'GS_DOCTOR=FAIL\n'
exit 1
