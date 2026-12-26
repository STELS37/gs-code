#!/bin/sh
set -eu

# Declarative dynamic test runner for GS Code (pure POSIX sh).
# Replaces manual per-gate enumerations in .github/workflows/ci.yml.
# Usage:
#   sh scripts/gs-test-all.sh [--dry-run] [--jobs auto|N]

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$ROOT"

DRY_RUN=0
JOBS="auto"
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --jobs) shift; JOBS="${1:-auto}" ;;
    --jobs=*) JOBS="${1#--jobs=}" ;;
    *) echo "Unknown arg: $1" >&2; exit 2 ;;
  esac
  shift
done

PASS=0
FAIL=0

run_step() {
  label="$1"
  shift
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

echo "gs-test-all: root=$ROOT jobs=$JOBS dry_run=$DRY_RUN"

# 0. Mandatory declarative CI catalog check (fail-closed: prevents silent-skip false greens)
if [ ! -f "$ROOT/scripts/verify-mandatory-catalog.py" ] || [ ! -f "$ROOT/ci/mandatory-checks.json" ]; then
  echo "FAIL: mandatory CI catalog or validator missing (fail-closed)" >&2
  exit 1
fi
run_step "mandatory-catalog-validate" python3 "$ROOT/scripts/verify-mandatory-catalog.py" --root "$ROOT" --catalog "$ROOT/ci/mandatory-checks.json"
run_step "mandatory-catalog-selftest" python3 "$ROOT/scripts/verify-mandatory-catalog.py" --self-test
if [ ! -f "$ROOT/scripts/gs-local-activate.py" ]; then
  echo "FAIL: local activation engine missing (fail-closed)" >&2
  exit 1
fi
run_step "local-activation-selftest" python3 "$ROOT/scripts/gs-local-activate.py" --self-test

# 1. Phase 0 moratorium self-test and repo check
if [ -f "$ROOT/scripts/check-phase0-moratorium.sh" ]; then
  run_step "phase0-moratorium-selftest" sh "$ROOT/scripts/check-phase0-moratorium.sh" --self-test
fi

# 2. C-FREEZE & clutter hygiene (no tracked .bak* or .mcpbackup*)
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] hygiene-no-bak-clutter"
  PASS=$((PASS + 1))
else
  BAK_COUNT=$(git ls-files | grep -cE '\.(bak|mcpbackup)' || true)
  if [ "$BAK_COUNT" -eq 0 ]; then
    echo "PASS: hygiene-no-bak-clutter (0)"
    PASS=$((PASS + 1))
  else
    echo "FAIL: hygiene-no-bak-clutter ($BAK_COUNT)" >&2
    FAIL=$((FAIL + 1))
  fi
fi

# 3. Core zero-libc runtime & selfhost checks (auto-detected)
[ -x "$ROOT/integration/pkg-cli-gs/gs_pkg_cli.elf" ] && \
  run_step "pkg-cli-test" env -i PATH="" "$ROOT/integration/pkg-cli-gs/gs_pkg_cli.elf" test
[ -x "$ROOT/integration/pkg-cli-gs/gs_pkg_cli.elf" ] && \
  run_step "pkg-cli-bootstrap-check" env -i PATH="" "$ROOT/integration/pkg-cli-gs/gs_pkg_cli.elf" bootstrap:check
[ -x "$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" ] && \
  run_step "driver-p3" env -i PATH="" "$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf"
[ -x "$ROOT/selfhost-pure-gs/bin/gs_doctor.elf" ] && \
  run_step "doctor" env -i PATH="" "$ROOT/selfhost-pure-gs/bin/gs_doctor.elf" .
[ -x "$ROOT/selfhost-pure-gs/src-clusters/gs_src_clusters_gate.elf" ] && \
  run_step "src-clusters-gate" env -i PATH="" "$ROOT/selfhost-pure-gs/src-clusters/gs_src_clusters_gate.elf" .

# 4. Dynamic std/* verification scripts (includes scripts/test-std-schema.py and scripts/test-std-services.py)
for t in "$ROOT"/scripts/test-std-*.py; do
  [ -f "$t" ] || continue
  run_step "$(basename "$t")" python3 "$t"
done

# 4b. Phase 1 IR core & CLI router verification (builds into /tmp/ and cleans up in finally:)
if [ -f "$ROOT/scripts/test-phase1-ir-cli.py" ]; then
  run_step "test-phase1-ir-cli.py" python3 "$ROOT/scripts/test-phase1-ir-cli.py"
fi

# 4b2. Phase 3 symbol-native 64-shard Merkle-DAG store & txlog replay recovery (builds into /tmp/ and cleans up in finally:)
if [ -f "$ROOT/scripts/test-phase3-symbol-store.py" ]; then
  run_step "test-phase3-symbol-store.py" python3 "$ROOT/scripts/test-phase3-symbol-store.py"
fi
if [ -f "$ROOT/scripts/test-phase3-txlog-recovery.py" ]; then
  run_step "test-phase3-txlog-recovery.py" python3 "$ROOT/scripts/test-phase3-txlog-recovery.py"
fi
if [ -f "$ROOT/scripts/gs-symbol-store.py" ]; then
  run_step "gs-symbol-store-selftest" python3 "$ROOT/scripts/gs-symbol-store.py" --self-test
fi
if [ -f "$ROOT/scripts/test-phase3-gs-cli-wiring.py" ]; then
  run_step "test-phase3-gs-cli-wiring.py" python3 "$ROOT/scripts/test-phase3-gs-cli-wiring.py"
fi

# 4c. Phase 4 deterministic mutation runner & PRC1 proof-receipt gates (builds into /tmp/ and cleans up in finally:)
if [ -f "$ROOT/scripts/test-phase4-mutation-runner.py" ]; then
  run_step "test-phase4-mutation-runner.py" python3 "$ROOT/scripts/test-phase4-mutation-runner.py"
fi
if [ -f "$ROOT/scripts/gs-proof-receipt.py" ]; then
  run_step "gs-proof-receipt-selftest" python3 "$ROOT/scripts/gs-proof-receipt.py" --self-test
fi
if [ -f "$ROOT/scripts/test-phase4-prc1-replay.py" ]; then
  run_step "test-phase4-prc1-replay.py" python3 "$ROOT/scripts/test-phase4-prc1-replay.py"
fi

# 4d. Phase 5 multi-arch target ABI, layout emitter & blind A/B arena scorer (builds into /tmp/ and cleans up in finally:)
if [ -f "$ROOT/scripts/test-phase5-target-abi.py" ]; then
  run_step "test-phase5-target-abi.py" python3 "$ROOT/scripts/test-phase5-target-abi.py"
fi
if [ -f "$ROOT/scripts/test-phase5-target-layout.py" ]; then
  run_step "test-phase5-target-layout.py" python3 "$ROOT/scripts/test-phase5-target-layout.py"
fi
if [ -f "$ROOT/scripts/gs-target-emit.py" ]; then
  run_step "gs-target-emit-selftest" python3 "$ROOT/scripts/gs-target-emit.py" --self-test
fi
if [ -f "$ROOT/scripts/test-phase5-arena-scorer.py" ]; then
  run_step "test-phase5-arena-scorer.py" python3 "$ROOT/scripts/test-phase5-arena-scorer.py"
fi
if [ -f "$ROOT/scripts/gs-arena-runner.py" ]; then
  run_step "gs-arena-runner-selftest" python3 "$ROOT/scripts/gs-arena-runner.py" --self-test
fi

# 4e. EXP1 AI ergonomics fix: gs-run.sh --json, --fields multi-field sweep, and actionable stderr hints
if [ -f "$ROOT/scripts/test-gs-run-ergonomics.py" ]; then
  run_step "test-gs-run-ergonomics.py" python3 "$ROOT/scripts/test-gs-run-ergonomics.py"
fi

# 5. Dynamic std_contract_gate check if present
if [ -x "$ROOT/selfhost-pure-gs/gates/std-contract-gate/std_contract_gate.elf" ]; then
  run_step "std-contract-gate" env -i PATH="" "$ROOT/selfhost-pure-gs/gates/std-contract-gate/std_contract_gate.elf"
fi

echo "SUMMARY: PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
