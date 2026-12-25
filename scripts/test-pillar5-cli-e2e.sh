#!/bin/sh
# End-to-end Zero-MD agent workflow smoke test for Pillar 5 unified CLI:
#   scripts/gs map -> impact -> query -> replay -> law-check
# Strictly read-only on apps/pure-gs/myvpn/main.gs and
# selfhost-pure-gs/gates/pillar5-machine-replay/*.
set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
SCRIPTS_DIR=$(CDPATH= cd -- "$_sd" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPTS_DIR/.." && pwd)
GS="$SCRIPTS_DIR/gs"

MYVPN_GS="$ROOT/apps/pure-gs/myvpn/main.gs"
REPLAY_ELF="$ROOT/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_machine.elf"
REPLAY_TSV="$ROOT/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_traces.tsv"

[ -x "$GS" ] || { echo "PILLAR5_CLI_E2E=FAIL missing_cli=$GS" >&2; exit 1; }
[ -f "$MYVPN_GS" ] || { echo "PILLAR5_CLI_E2E=FAIL missing_target=$MYVPN_GS" >&2; exit 1; }
[ -x "$REPLAY_ELF" ] || { echo "PILLAR5_CLI_E2E=FAIL missing_replay_elf=$REPLAY_ELF" >&2; exit 1; }
[ -f "$REPLAY_TSV" ] || { echo "PILLAR5_CLI_E2E=FAIL missing_replay_tsv=$REPLAY_TSV" >&2; exit 1; }

# 1. map (text + json)
_map_txt="$("$GS" map "$MYVPN_GS")"
case "$_map_txt" in *"fns=15"*) ;; *) echo "PILLAR5_CLI_E2E=FAIL step=map_text_fns" >&2; exit 1 ;; esac
case "$_map_txt" in *"std/bits"*) ;; *) echo "PILLAR5_CLI_E2E=FAIL step=map_text_import" >&2; exit 1 ;; esac
case "$_map_txt" in *"mvpn_v326_fc_q"*) ;; *) echo "PILLAR5_CLI_E2E=FAIL step=map_text_fc_q" >&2; exit 1 ;; esac
case "$_map_txt" in *"mvpn_v326_transport"*) ;; *) echo "PILLAR5_CLI_E2E=FAIL step=map_text_transport" >&2; exit 1 ;; esac

_map_js="$("$GS" map "$MYVPN_GS" --json)"
case "$_map_js" in *'"imports":["std/bits"]'*) ;; *) echo "PILLAR5_CLI_E2E=FAIL step=map_json_import got=$_map_js" >&2; exit 1 ;; esac
case "$_map_js" in *'"name":"mvpn_v326_transport"'*|*'"fn":"mvpn_v326_transport"'*) ;; *) echo "PILLAR5_CLI_E2E=FAIL step=map_json_fn got=$_map_js" >&2; exit 1 ;; esac

# 2. impact (text + json on multi-caller symbol)
_imp_txt="$("$GS" impact "$MYVPN_GS" mvpn_v326_fc_q)"
case "$_imp_txt" in
  *"mvpn_v326_fc_q (L"*"CALLERS: mvpn_unified_migration_v326_decide"*"mvpn_v326_fc_q8"*) ;;
  *) echo "PILLAR5_CLI_E2E=FAIL step=impact_text got=$_imp_txt" >&2; exit 1 ;;
esac
_imp_js="$("$GS" impact "$MYVPN_GS" mvpn_v326_pick --json)"
case "$_imp_js" in
  *'"symbol":"mvpn_v326_pick"'*'"transitive_effects":"pure"'*'"callers":["mvpn_unified_migration_v326_decide"]'*) ;;
  *) echo "PILLAR5_CLI_E2E=FAIL step=impact_json got=$_imp_js" >&2; exit 1 ;;
esac

# 3. query (read-only symbol extraction + Pillar 5 auto-attached laws & witnesses)
_qry_out="$("$GS" query "$MYVPN_GS" mvpn_v326_transport)"
case "$_qry_out" in
  *"mvpn_v326_transport"*"BOUND LAWS & WITNESSES"*"law transport_dpi_fallback_on_quic_block"*"law transport_quic_when_healthy"*"witness:"*) ;;
  *) echo "PILLAR5_CLI_E2E=FAIL step=query_law_attach got=$_qry_out" >&2; exit 1 ;;
esac
_qry_nolaw="$("$GS" query "$MYVPN_GS" mvpn_v326_transport --no-laws)"
case "$_qry_nolaw" in
  *"BOUND LAWS & WITNESSES"*) echo "PILLAR5_CLI_E2E=FAIL step=query_no_laws_leak" >&2; exit 1 ;;
  *"mvpn_v326_transport"*) ;;
  *) echo "PILLAR5_CLI_E2E=FAIL step=query_no_laws_missing" >&2; exit 1 ;;
esac

# 4. replay (read-only deterministic trace replay)
_rep_out="$("$GS" replay "$REPLAY_ELF" "$REPLAY_TSV")"
case "$_rep_out" in
  *"PASS"*|*"OK"*) ;;
  *) echo "PILLAR5_CLI_E2E=FAIL step=replay got=$_rep_out" >&2; exit 1 ;;
esac

# 5. law-check delegation via unified CLI
"$GS" law-check --selftest >/dev/null

printf 'PILLAR5_CLI_E2E=PASS map=OK impact=OK query=OK replay=OK law_check=OK\n'
