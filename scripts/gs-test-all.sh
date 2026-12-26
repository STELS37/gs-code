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

# 0a. Fail-closed pre-flight: bootstrap seed SHA-256 pin & LANDLOCK_ABI>=6
#     Catches working-copy drift or missing Landlock ABI before starting 30+ tests.
SEED_BIN="$ROOT/bootstrap/gs-seed.x86_64.elf"
SEED_PIN="$ROOT/bootstrap/gs-seed.x86_64.elf.sha256"
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] preflight-seed-pin: $SEED_BIN vs $SEED_PIN"
  PASS=$((PASS + 1))
  echo "[DRY-RUN] preflight-landlock-abi: require LANDLOCK_ABI>=6"
  PASS=$((PASS + 1))
else
  if [ ! -f "$SEED_BIN" ] || [ ! -f "$SEED_PIN" ]; then
    echo "FAIL: preflight-seed-pin: missing $SEED_BIN or $SEED_PIN (fail-closed)" >&2
    exit 1
  fi
  EXPECTED_SHA="$(awk 'NR==1{print $1}' "$SEED_PIN")"
  case "$EXPECTED_SHA" in
    ''|*[!0-9a-fA-F]*)
      echo "FAIL: preflight-seed-pin: invalid sha256 in $SEED_PIN (fail-closed)" >&2
      exit 1
      ;;
  esac
  EXPECTED_LEN="$(printf '%s' "$EXPECTED_SHA" | wc -c | tr -d ' ')"
  if [ "$EXPECTED_LEN" -ne 64 ]; then
    echo "FAIL: preflight-seed-pin: expected 64-hex sha256 in $SEED_PIN, got $EXPECTED_LEN chars (fail-closed)" >&2
    exit 1
  fi
  ACTUAL_SHA="$(sha256sum "$SEED_BIN" | awk '{print $1}')"
  if [ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]; then
    echo "FAIL: preflight-seed-pin: working-copy drift detected: actual=$ACTUAL_SHA expected=$EXPECTED_SHA ($SEED_PIN) (fail-closed)" >&2
    exit 1
  fi
  echo "PASS: preflight-seed-pin ($ACTUAL_SHA)"
  PASS=$((PASS + 1))

  LANDLOCK_ABI="$(python3 -c 'import ctypes; print(ctypes.CDLL(None).syscall(444, None, 0, 1))')"
  case "$LANDLOCK_ABI" in
    ''|*[!0-9-]*)
      echo "FAIL: preflight-landlock-abi: unable to query LANDLOCK_ABI (got: $LANDLOCK_ABI) (fail-closed)" >&2
      exit 1
      ;;
  esac
  if [ "$LANDLOCK_ABI" -lt 6 ]; then
    echo "FAIL: preflight-landlock-abi: kernel LANDLOCK_ABI=$LANDLOCK_ABI < 6 (fail-closed)" >&2
    exit 1
  fi
  echo "PASS: preflight-landlock-abi (LANDLOCK_ABI=$LANDLOCK_ABI)"
  PASS=$((PASS + 1))
fi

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

# 2. Pure-GS zero-libc unified canonical control plane v2 (22/22 selftest + 7-anchor doctor + 100% std/*.gs lint + 6-dim ratchet: elf<=7 py<=63 c<=8 mjs<=2 sh<=143 md<=416)
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] canon-control-plane: gs_canon.gs --selftest + doctor + lint std/*.gs + audit-tree 7 63 8 2 143 416"
  PASS=$((PASS + 1))
else
  CANON_BIN="/tmp/gs-test-all-canon-$$.elf"
  trap 'rm -f "$CANON_BIN"' EXIT
  if env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" --det-compile "$ROOT/tools/gs-canon/gs_canon.gs" "$CANON_BIN" --no-isolate --cli --regions 0 --scalars 0 >/dev/null \
     && ST_OUT="$(env -i PATH="" "$CANON_BIN" --selftest)" \
     && DOC_OUT="$(env -i PATH="" "$CANON_BIN" doctor "$ROOT")" \
     && LINT_OUT="$(env -i PATH="" "$CANON_BIN" lint "$ROOT"/std/*.gs)" \
     && HYG_OUT="$(git -C "$ROOT" ls-files | env -i PATH="" "$CANON_BIN" audit-tree 7 63 8 2 143 416)"; then
    echo "PASS: canon-control-plane ($ST_OUT | $DOC_OUT | $LINT_OUT | $HYG_OUT)"
    PASS=$((PASS + 1))
  else
    echo "FAIL: canon-control-plane (${HYG_OUT:-${LINT_OUT:-${DOC_OUT:-${ST_OUT:-compile failed}}}})" >&2
    FAIL=$((FAIL + 1))
  fi
  rm -f "$CANON_BIN"
fi

# 3. Core zero-libc runtime & bootstrap supply-chain checks (native gs-seed v16)
run_step "seed-supply-chain-verify" env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" supply-chain-verify --json
run_step "seed-receipts-verify-all" env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" receipts-verify-all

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
if [ -f "$ROOT/scripts/test-phase5-target-abi.py" ]; then
  run_step "test-phase5-target-layout.py" python3 "$ROOT/scripts/test-phase5-target-abi.py" --layout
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
