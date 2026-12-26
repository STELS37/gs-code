#!/bin/sh
set -eu

# Declarative dynamic test runner for GS Code (pure POSIX sh, Phase 0.3d).
# Replaces manual per-gate enumerations in .github/workflows/ci.yml.
# Usage:
#   sh scripts/gs-test-all.sh [--all|--fast] [--dry-run] [--jobs auto|N] [--exclude FILE]

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$ROOT"

DRY_RUN=0
JOBS="auto"
EXCLUDE_FILE="${GS_TEST_EXCLUDE:-$ROOT/scripts/gs-test-exclude.txt}"
while [ $# -gt 0 ]; do
  case "$1" in
    --all|--fast) ;;
    --dry-run) DRY_RUN=1 ;;
    --jobs) shift; JOBS="${1:-auto}" ;;
    --jobs=*) JOBS="${1#--jobs=}" ;;
    --exclude) shift; EXCLUDE_FILE="${1:-}" ;;
    --exclude=*) EXCLUDE_FILE="${1#--exclude=}" ;;
    -h|--help)
      echo "Usage: gs-test-all.sh [--all|--fast] [--dry-run] [--jobs auto|N] [--exclude FILE]"
      exit 0
      ;;
    *) echo "Unknown arg: $1" >&2; exit 2 ;;
  esac
  shift
done

if [ "$JOBS" = "auto" ]; then
  if command -v nproc >/dev/null 2>&1; then
    JOBS=$(nproc)
  elif command -v getconf >/dev/null 2>&1; then
    JOBS=$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)
  else
    JOBS=4
  fi
fi
case "$JOBS" in ''|*[!0-9]*|0) JOBS=1 ;; esac

PASS=0
FAIL=0
SKIP=0

is_excluded() {
  _name="$1"
  [ -n "$EXCLUDE_FILE" ] && [ -f "$EXCLUDE_FILE" ] || return 1
  while IFS= read -r _pat || [ -n "$_pat" ]; do
    case "$_pat" in ''|'#'*) continue ;; esac
    case "$_name" in *"$_pat"*) return 0 ;; esac
  done < "$EXCLUDE_FILE"
  return 1
}

run_step() {
  label="$1"
  shift
  if is_excluded "$label"; then
    echo "SKIP: $label (excluded)"
    SKIP=$((SKIP + 1))
    return 0
  fi
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[DRY-RUN] $label: $*"
    PASS=$((PASS + 1))
    return 0
  fi
  echo "==> $label"
  if "$@"; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label" >&2
    FAIL=$((FAIL + 1))
  fi
}

skip_missing() {
  echo "SKIP: $1 ($2)"
  SKIP=$((SKIP + 1))
}

resolve_elf() {
  for _cand in "$@"; do
    if [ -x "$_cand" ]; then
      printf '%s\n' "$_cand"
      return 0
    fi
  done
  return 1
}

resolve_gen_dir() {
  for _d in "$ROOT/.gs-cache/cas" "$ROOT/bootstrap/stages" "$ROOT/selfhost-pure-gs/gen"; do
    if [ -x "$_d/native-source-inventory-builder-linux.elf" ]; then
      printf '%s\n' "$_d"
      return 0
    fi
  done
  return 1
}

echo "gs-test-all: root=$ROOT jobs=$JOBS dry_run=$DRY_RUN"

# 1. Phase 0 moratorium self-test
if [ -f "$ROOT/scripts/check-phase0-moratorium.sh" ]; then
  run_step "phase0-moratorium-selftest" sh "$ROOT/scripts/check-phase0-moratorium.sh" --self-test
fi

# 2. C-FREEZE & clutter hygiene (no tracked .bak* or .mcpbackup*)
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] hygiene-no-bak-clutter"
  echo "[DRY-RUN] elf-hygiene-bootstrap-only"
  PASS=$((PASS + 2))
else
  BAK_COUNT=$(git ls-files | grep -cE '\.(bak|mcpbackup)' || true)
  if [ "$BAK_COUNT" -eq 0 ]; then
    echo "PASS: hygiene-no-bak-clutter (0)"
    PASS=$((PASS + 1))
  else
    echo "FAIL: hygiene-no-bak-clutter ($BAK_COUNT)" >&2
    FAIL=$((FAIL + 1))
  fi

  # 3. ELF hygiene: strict fail on ANY .elf outside bootstrap/, PASS for seed-only, WARN for bootstrap/stages/*.elf
  ELF_LIST=$(git ls-files '*.elf' || true)
  ELF_COUNT=$(printf '%s\n' "$ELF_LIST" | grep -c '\.elf$' || true)
  NON_BOOT=$(printf '%s\n' "$ELF_LIST" | grep '\.elf$' | grep -v '^bootstrap/' || true)
  if [ -n "$NON_BOOT" ]; then
    echo "FAIL: elf-hygiene-bootstrap-only (non-bootstrap .elf tracked: $NON_BOOT)" >&2
    FAIL=$((FAIL + 1))
  elif [ "$ELF_COUNT" -eq 1 ] && [ "$ELF_LIST" = "bootstrap/gs-seed.x86_64.elf" ]; then
    echo "PASS: elf-hygiene-bootstrap-only (COUNT_ELF=1)"
    PASS=$((PASS + 1))
  else
    echo "WARN: elf-hygiene-bootstrap-only (COUNT_ELF=$ELF_COUNT; bootstrap/stages/*.elf present)"
    PASS=$((PASS + 1))
  fi
fi

# 4. Core zero-libc runtime & selfhost checks (repo or .gs-cache/cas fallback)
if PKG_CLI=$(resolve_elf "$ROOT/integration/pkg-cli-gs/gs_pkg_cli.elf" "$ROOT/.gs-cache/cas/gs_pkg_cli.elf"); then
  run_step "pkg-cli-test" env -i PATH="" "$PKG_CLI" test
  run_step "pkg-cli-bootstrap-check" env -i PATH="" "$PKG_CLI" bootstrap:check
else
  skip_missing "pkg-cli" "not built in .gs-cache/cas"
fi

if DRV=$(resolve_elf "$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" "$ROOT/.gs-cache/cas/gs_driver_p3.elf"); then
  run_step "driver-p3" env -i PATH="" "$DRV"
else
  skip_missing "driver-p3" "not built in .gs-cache/cas"
fi

if DOC=$(resolve_elf "$ROOT/selfhost-pure-gs/bin/gs_doctor.elf" "$ROOT/.gs-cache/cas/gs_doctor.elf"); then
  run_step "doctor" env -i PATH="" "$DOC" .
else
  skip_missing "doctor" "not built in .gs-cache/cas"
fi

if SRC_GATE=$(resolve_elf "$ROOT/selfhost-pure-gs/src-clusters/gs_src_clusters_gate.elf" "$ROOT/.gs-cache/cas/gs_src_clusters_gate.elf"); then
  run_step "src-clusters-gate" env -i PATH="" "$SRC_GATE" .
else
  skip_missing "gs-src-clusters" "evicted from Git; source intact at selfhost-pure-gs/src-clusters/gs_src_clusters_gate_cli_pure.gs"
fi

if STD_GATE=$(resolve_elf "$ROOT/selfhost-pure-gs/gates/std-contract-gate/std_contract_gate.elf" "$ROOT/.gs-cache/cas/std_contract_gate.elf"); then
  run_step "std-contract-gate" env -i PATH="" "$STD_GATE"
else
  skip_missing "std-contract-gate" "not built in .gs-cache/cas"
fi

# 5. Dynamic std/* verification suites (scripts/test-std-*.py) via .gs-cache/cas -> bootstrap/stages -> gen
STD_READY=0
STD_REASON="missing stage compiler"
if STD_GEN_DIR=$(resolve_gen_dir); then
  MISSING_HELPERS=""
  for h in gs_u8_to_i32le.elf gs_u32le_to_u8.elf gs_od_read.elf gs_pack_le.elf gs_env_exec.elf; do
    if [ ! -f "$ROOT/selfhost-pure-gs/bin/$h" ]; then
      MISSING_HELPERS="${MISSING_HELPERS:+$MISSING_HELPERS,}$h"
    fi
  done
  if [ -z "$MISSING_HELPERS" ]; then
    STD_READY=1
  else
    STD_REASON="gen=$STD_GEN_DIR ok, missing selfhost-pure-gs/bin/{$MISSING_HELPERS}"
  fi
fi

for t in "$ROOT"/scripts/test-std-*.py; do
  [ -f "$t" ] || continue
  if [ "$STD_READY" -eq 1 ]; then
    run_step "$(basename "$t")" env "GS_SELFHOST_GEN_DIR=$STD_GEN_DIR" python3 "$t"
  else
    skip_missing "$(basename "$t")" "$STD_REASON"
  fi
done

echo "SUMMARY: PASS=$PASS FAIL=$FAIL SKIP=$SKIP JOBS=$JOBS"
[ "$FAIL" -eq 0 ]
