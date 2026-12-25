#!/usr/bin/env bash
# Pillar 5 ("Zero-MD Semantic Layer") deterministic execution trace replay harness.
# Usage:
#   scripts/gs-replay.sh <elf> <traces.tsv> [--json]
#   scripts/gs-replay.sh --selftest
#
# traces.tsv format (tab-separated, '#' comments and blank lines skipped):
#   <input_hex>	<expected_output_hex>	<label>
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

if [[ "${1:-}" == "--selftest" ]]; then
  ELF="$ROOT_DIR/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_machine.elf"
  TSV="$ROOT_DIR/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_traces.tsv"
  if [[ ! -x "$ELF" || ! -f "$TSV" ]]; then
    echo "GS_REPLAY_SELFTEST=FAIL missing_fixture elf=$ELF tsv=$TSV" >&2
    exit 1
  fi
  "$0" "$ELF" "$TSV" >/tmp/gs_replay_pos.$$
  cat /tmp/gs_replay_pos.$$
  # Negative regression check: mutate first non-comment expected hex and assert failure
  MUT="$(mktemp)"
  awk -F'\t' 'BEGIN{done=0} !done && $0 !~ /^#/ && NF>=3 { $2="deadbeef00000000"; done=1 } { print }' OFS='\t' "$TSV" > "$MUT"
  set +e
  "$0" "$ELF" "$MUT" >/tmp/gs_replay_neg.$$
  NEG_RC=$?
  set -e
  rm -f "$MUT" /tmp/gs_replay_pos.$$
  if [[ "$NEG_RC" -eq 0 ]]; then
    echo "GS_REPLAY_SELFTEST=FAIL negative_check_unexpected_pass" >&2
    rm -f /tmp/gs_replay_neg.$$
    exit 1
  fi
  if ! grep -q "DIVERGENCE" /tmp/gs_replay_neg.$$; then
    echo "GS_REPLAY_SELFTEST=FAIL missing_divergence_report" >&2
    rm -f /tmp/gs_replay_neg.$$
    exit 1
  fi
  rm -f /tmp/gs_replay_neg.$$
  echo "GS_REPLAY_SELFTEST=PASS positive=ok negative_caught=true neg_rc=$NEG_RC"
  exit 0
fi

if [[ "$#" -lt 2 ]]; then
  echo "Usage: $0 <elf> <traces.tsv> [--json] [--affected <symbol>] | --selftest" >&2
  exit 2
fi

ELF="$1"
TSV="$2"
shift 2
JSON_MODE=0
AFFECTED_SYM=""
while [[ "$#" -gt 0 ]]; do
  case "$1" in
    --json) JSON_MODE=1; shift ;;
    --affected)
      AFFECTED_SYM="${2:-}"
      if [[ -z "$AFFECTED_SYM" ]]; then
        echo "GS_REPLAY_ERROR: missing symbol after --affected" >&2
        exit 2
      fi
      shift 2
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

if [[ ! -x "$ELF" ]]; then
  echo "GS_REPLAY_ERROR: elf not executable: $ELF" >&2
  exit 2
fi
if [[ ! -f "$TSV" ]]; then
  echo "GS_REPLAY_ERROR: traces file not found: $TSV" >&2
  exit 2
fi

python3 - "$ELF" "$TSV" "$JSON_MODE" "$AFFECTED_SYM" << 'PY'
import json, subprocess, sys, time

elf, tsv, json_mode, affected_sym = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4].strip()
passed = 0
failed = 0
skipped = 0
first_div = None
t0 = time.perf_counter()

with open(tsv, "r", encoding="utf-8") as f:
    idx = 0
    for raw in f:
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) >= 6:
            # Canonical Pillar 5 6-column format:
            # trace_id, symbol, input_hex, expected_output_hex, law_set_sha256, elf_sha256
            label, sym, in_hex, exp_hex = (
                parts[0].strip(),
                parts[1].strip(),
                parts[2].strip().lower(),
                parts[3].strip().lower(),
            )
            if affected_sym and sym != affected_sym:
                skipped += 1
                continue
        elif len(parts) >= 3:
            in_hex, exp_hex, label = parts[0].strip().lower(), parts[1].strip().lower(), parts[2].strip()
        else:
            print(f"GS_REPLAY_ERROR: malformed line {idx+1}: {line}", file=sys.stderr)
            sys.exit(2)
        in_bytes = bytes.fromhex(in_hex) if in_hex not in ("", "-") else b""
        idx += 1
        r = subprocess.run([elf], input=in_bytes, env={"PATH": ""}, capture_output=True)
        act_hex = r.stdout.hex()
        if r.returncode == 0 and act_hex == exp_hex:
            passed += 1
        else:
            failed += 1
            if first_div is None:
                first_div = {
                    "index": idx,
                    "label": label,
                    "input_hex": in_hex,
                    "expected_hex": exp_hex,
                    "actual_hex": act_hex,
                    "rc": r.returncode,
                }

elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 3)
total = passed + failed
status = "PASS" if failed == 0 and total > 0 else "FAIL"

if json_mode:
    print(json.dumps({
        "status": status,
        "elf": elf,
        "traces": tsv,
        "total": total,
        "passed": passed,
        "failed": failed,
        "latency_ms": elapsed_ms,
        "first_divergence": first_div,
    }))
else:
    print(f"GS_REPLAY={status} total={total} passed={passed} failed={failed} latency_ms={elapsed_ms}")
    if first_div is not None:
        print(
            f"VIOLATION replay:{first_div['label']} "
            f"expected={first_div['expected_hex']} observed={first_div['actual_hex']}"
        )
        print(
            f"FIRST_DIVERGENCE idx={first_div['index']} label={first_div['label']} "
            f"input={first_div['input_hex']} expected={first_div['expected_hex']} "
            f"actual={first_div['actual_hex']} rc={first_div['rc']}"
        )

sys.exit(0 if status == "PASS" else 1)
PY
