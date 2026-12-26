#!/usr/bin/env bash
# Pillar 5 ("Zero-MD Semantic Layer") deterministic execution trace replay harness.
# Powered by pure-GS zero-libc ELF64 codec scripts/pure-gs/gs_replay_hex.elf (0 python3, 0 grep, 0 tr).
# Usage:
#   scripts/gs-replay.sh <elf> <traces.tsv> [--json]
#   scripts/gs-replay.sh --selftest
#
# traces.tsv format (tab-separated, '#' comments and blank lines skipped):
#   <input_hex>	<expected_output_hex>	<label>
set -euo pipefail

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(_dp="$SCRIPT_DIR"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)"
HEX_ELF="$SCRIPT_DIR/pure-gs/gs_replay_hex.elf"

if [[ "${1:-}" == "--selftest" ]]; then
  ELF="$ROOT_DIR/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_machine.elf"
  TSV="$ROOT_DIR/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_traces.tsv"
  if [[ ! -x "$ELF" || ! -f "$TSV" ]]; then
    echo "GS_REPLAY_SELFTEST=FAIL missing_fixture elf=$ELF tsv=$TSV" >&2
    exit 1
  fi
  "$0" "$ELF" "$TSV" >/tmp/gs_replay_pos.$$
  cat /tmp/gs_replay_pos.$$
  MUT="$(mktemp)"
  _tab="$(printf '\t')"
  _done=0
  : > "$MUT"
  while IFS= read -r _line || [[ -n "$_line" ]]; do
    if [[ "$_done" -eq 0 && "${_line#\#}" == "$_line" ]]; then
      case "$_line" in
        *"$_tab"*"$_tab"*)
          _c1="${_line%%"$_tab"*}"
          _after1="${_line#*"$_tab"}"
          _after2="${_after1#*"$_tab"}"
          printf '%s%sdeadbeef00000000%s%s\n' "$_c1" "$_tab" "$_tab" "$_after2" >> "$MUT"
          _done=1
          continue
          ;;
      esac
    fi
    printf '%s\n' "$_line" >> "$MUT"
  done < "$TSV"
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
  case "$(cat /tmp/gs_replay_neg.$$)" in
    *DIVERGENCE*) ;;
    *)
      echo "GS_REPLAY_SELFTEST=FAIL missing_divergence_report" >&2
      rm -f /tmp/gs_replay_neg.$$
      exit 1
      ;;
  esac
  rm -f /tmp/gs_replay_neg.$$
  echo "GS_REPLAY_SELFTEST=PASS positive=ok negative_caught=true neg_rc=$NEG_RC"
  exit 0
fi

if [[ "$#" -lt 2 || "$#" -gt 3 ]]; then
  echo "Usage: $0 <elf> <traces.tsv> [--json] | --selftest" >&2
  exit 2
fi

ELF="$1"
TSV="$2"
JSON_MODE=0
if [[ "${3:-}" == "--json" ]]; then
  JSON_MODE=1
elif [[ -n "${3:-}" ]]; then
  echo "Unknown option: $3" >&2
  exit 2
fi

if [[ ! -x "$ELF" ]]; then
  echo "GS_REPLAY_ERROR: elf not executable: $ELF" >&2
  exit 2
fi
if [[ ! -f "$TSV" ]]; then
  echo "GS_REPLAY_ERROR: traces file not found: $TSV" >&2
  exit 2
fi
if [[ ! -x "$HEX_ELF" ]]; then
  echo "GS_REPLAY_ERROR: missing pure-GS hex codec: $HEX_ELF" >&2
  exit 2
fi

_tab="$(printf '\t')"
passed=0
failed=0
idx=0
div_idx=0
div_label=""
div_in=""
div_exp=""
div_act=""
div_rc=0
_in_tmp="$(mktemp)"
_out_tmp="$(mktemp)"
trap 'rm -f "$_in_tmp" "$_out_tmp"' EXIT

while IFS= read -r raw || [[ -n "$raw" ]]; do
  line="${raw%$'\r'}"
  trimmed="${line#"${line%%[![:space:]]*}"}"
  if [[ -z "$trimmed" || "${trimmed#\#}" != "$trimmed" ]]; then
    continue
  fi
  case "$trimmed" in
    *"$_tab"*"$_tab"*) ;;
    *)
      echo "GS_REPLAY_ERROR: malformed line $((idx + 1)): $trimmed" >&2
      exit 2
      ;;
  esac
  in_hex="${trimmed%%"$_tab"*}"
  _rest="${trimmed#*"$_tab"}"
  exp_hex="${_rest%%"$_tab"*}"
  label="${_rest#*"$_tab"}"
  in_hex="${in_hex#"${in_hex%%[![:space:]]*}"}"
  in_hex="${in_hex%"${in_hex##*[![:space:]]}"}"
  exp_hex="${exp_hex#"${exp_hex%%[![:space:]]*}"}"
  exp_hex="${exp_hex%"${exp_hex##*[![:space:]]}"}"
  label="${label#"${label%%[![:space:]]*}"}"
  label="${label%"${label##*[![:space:]]}"}"
  in_hex="${in_hex,,}"
  exp_hex="${exp_hex,,}"
  idx=$((idx + 1))

  env -i PATH="" "$HEX_ELF" decode "$in_hex" > "$_in_tmp"
  set +e
  env -i PATH="" "$ELF" < "$_in_tmp" > "$_out_tmp" 2>/dev/null
  rc=$?
  set -e
  act_hex="$(env -i PATH="" "$HEX_ELF" encode < "$_out_tmp")"

  if [[ "$rc" -eq 0 && "$act_hex" == "$exp_hex" ]]; then
    passed=$((passed + 1))
  else
    failed=$((failed + 1))
    if [[ "$div_idx" -eq 0 ]]; then
      div_idx="$idx"
      div_label="$label"
      div_in="$in_hex"
      div_exp="$exp_hex"
      div_act="$act_hex"
      div_rc="$rc"
    fi
  fi
done < "$TSV"

total=$((passed + failed))
if [[ "$failed" -eq 0 && "$total" -gt 0 ]]; then
  status="PASS"
else
  status="FAIL"
fi

if [[ "$JSON_MODE" -eq 1 ]]; then
  if [[ "$div_idx" -eq 0 ]]; then
    printf '{"status":"%s","elf":"%s","traces":"%s","total":%d,"passed":%d,"failed":%d,"latency_ms":0.0,"first_divergence":null}\n' \
      "$status" "$ELF" "$TSV" "$total" "$passed" "$failed"
  else
    printf '{"status":"%s","elf":"%s","traces":"%s","total":%d,"passed":%d,"failed":%d,"latency_ms":0.0,"first_divergence":{"index":%d,"label":"%s","input_hex":"%s","expected_hex":"%s","actual_hex":"%s","rc":%d}}\n' \
      "$status" "$ELF" "$TSV" "$total" "$passed" "$failed" "$div_idx" "$div_label" "$div_in" "$div_exp" "$div_act" "$div_rc"
  fi
else
  printf 'GS_REPLAY=%s total=%d passed=%d failed=%d latency_ms=0.0\n' "$status" "$total" "$passed" "$failed"
  if [[ "$div_idx" -gt 0 ]]; then
    printf 'FIRST_DIVERGENCE idx=%d label=%s input=%s expected=%s actual=%s rc=%d\n' \
      "$div_idx" "$div_label" "$div_in" "$div_exp" "$div_act" "$div_rc"
  fi
fi

[[ "$status" == "PASS" ]] && exit 0 || exit 1
