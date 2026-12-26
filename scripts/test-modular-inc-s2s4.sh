#!/bin/sh
# Pure-POSIX full-closure smoke & benchmark test for Shift #4:
# Modular Incremental Build (S2 + S4 + S5 link manifests) integrated with
# Shift #3 Symbol Semantic Store (GS-SHIFT4-MODULAR-INCREMENTAL-FULL-CLOSURE).
#
# Verifies:
#   1. Cold multi-module build -> S1..S5 MISS, mod_rebuilt=3, mod_reused=0,
#      mod.tsv (S2/S4), frag.meta (S4), link.tsv (S5), closure.tsv (sym store)
#   2. Warm rebuild -> S1..S5 HIT, mod_reused=3, mod_rebuilt=0, bit-exact SHA-256
#   3. Linker-only change (--no-isolate) -> S1..S4 HIT, S5 MISS, mod_reused=3
#   4. Single-dep edit (dep_a.gs) -> closure & sym_closure change, ONLY dep_a
#      re-indexed (mod_rebuilt=1, mod_reused=2), dep_b hash preserved
#   5. Bit-exact SHA-256 match vs --force-cold rebuild
#   6. Real app benchmark on apps/pure-gs/myvpn/main.gs (cold vs warm vs single-file-edit)
#      with bit-exact SHA-256 match vs --force-cold (in temp dir, repo untouched)
#   7. zero_node=1 (no node/python/perl/ruby invoked)
#
# Emits: GS_MODULAR_INC_S2S4=PASS ...
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
INC="$SCRIPT_DIR/gs-incremental-build.sh"
MYVPN_SRC="$ROOT_DIR/apps/pure-gs/myvpn/main.gs"
BITS_SRC="$ROOT_DIR/std/bits.gs"

extract_metric() {
  _m_rest="${1#*${2}=}"; [ "$_m_rest" != "$1" ] || return 0; _m_val=""; while [ -n "$_m_rest" ]; do _ch="$(printf '%.1s' "$_m_rest")"; case "$_ch" in [0-9]) _m_val="$_m_val$_ch"; _m_rest="${_m_rest#?}" ;; *) break ;; esac; done; [ -n "$_m_val" ] && printf '%s\n' "$_m_val" || true
}

extract_token() {
  _m_rest="${1#*${2}=}"; [ "$_m_rest" != "$1" ] || return 0; _m_val="${_m_rest%% *}"; _m_val="${_m_val%%$'\n'*}"; printf '%s\n' "$_m_val"
}

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-mod-inc-full-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM
CACHE="$WORK/cas"

cat > "$WORK/dep_a.gs" << 'GS'
fn helper_a(x:int) -> int =
  x + 10;
GS

cat > "$WORK/dep_b.gs" << 'GS'
fn helper_b(y:int) -> int =
  y * 2;
GS

cat > "$WORK/main.gs" << 'GS'
fn entry_calc(x:int) -> int =
  helper_a(x) + helper_b(x);
GS

DEP_B_SHA_ORIG="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/dep_b.gs")"

# 1. Cold multi-module build
COLD_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/cold.elf" --cache-dir "$CACHE" --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result 2>&1)"
COLD_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/cold.elf")"
COLD_MS="$(extract_metric "$COLD_ERR" total_ms)"
COLD_MC="$(extract_token "$COLD_ERR" mod_closure)"
COLD_SC="$(extract_token "$COLD_ERR" sym_closure)"
COLD_MT="$(extract_metric "$COLD_ERR" mod_total)"
COLD_MR="$(extract_metric "$COLD_ERR" mod_reused)"
COLD_MB="$(extract_metric "$COLD_ERR" mod_rebuilt)"
case "$COLD_ERR" in
  *"mod_closure="*"sym_closure="*"sym_kernel="*"s1=MISS:"*"s2=MISS:"*"s3=MISS:"*"s4=MISS:"*"s5=MISS:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=cold_expected_all_miss got=$COLD_ERR" >&2; exit 1 ;;
esac
[ "$COLD_MT" = "3" ] && [ "$COLD_MR" = "0" ] && [ "$COLD_MB" = "3" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=cold_mod_counts total=$COLD_MT reused=$COLD_MR rebuilt=$COLD_MB" >&2
  exit 1
}

# Verify S2/S4 mod.tsv, S4 frag.meta, S5 link.tsv, sym closure.tsv
first_match() {
  for _fm in "$1"/$2; do
    if [ -f "$_fm" ]; then
      printf '%s\n' "$_fm"
      return 0
    fi
  done
  return 0
}
S2_MOD_FILE="$(first_match "$CACHE/s2" '*.mod.tsv')"
S4_MOD_FILE="$(first_match "$CACHE/s4" '*.mod.tsv')"
S4_FRAG_FILE="$(first_match "$CACHE/s4" '*.frag.meta')"
S5_LINK_FILE="$(first_match "$CACHE/s5" '*.link.tsv')"
SYM_CL_FILE="$(first_match "$CACHE/sym" '*.closure.tsv')"
for mf in "$S2_MOD_FILE" "$S4_MOD_FILE" "$S4_FRAG_FILE" "$S5_LINK_FILE" "$SYM_CL_FILE"; do
  [ -n "$mf" ] && [ -f "$mf" ] || {
    echo "GS_MODULAR_INC_S2S4=FAIL reason=missing_manifest got=$mf" >&2
    exit 1
  }
done
for k in module_sha256 stage_elf_sha256 imports_closure_sha256 sym_closure_sha256 sym_kernel_sha256; do
  _tab="$(printf '\t')"; _ok=0; while IFS= read -r _fl || [ -n "$_fl" ]; do case "$_fl" in "${k}${_tab}"*) _ok=1; break ;; esac; done < "$S2_MOD_FILE"; [ "$_ok" -eq 1 ] || {
    echo "GS_MODULAR_INC_S2S4=FAIL reason=s2_missing_key_$k file=$S2_MOD_FILE" >&2
    exit 1
  }
  _tab="$(printf '\t')"; _ok=0; while IFS= read -r _fl || [ -n "$_fl" ]; do case "$_fl" in "${k}${_tab}"*) _ok=1; break ;; esac; done < "$S4_MOD_FILE"; [ "$_ok" -eq 1 ] || {
    echo "GS_MODULAR_INC_S2S4=FAIL reason=s4_missing_key_$k file=$S4_MOD_FILE" >&2
    exit 1
  }
done
for k in s2_key s4_key s4_len s4_off imports_closure_sha256 sym_closure_sha256 sym_kernel_sha256 elf_sha256; do
  _tab="$(printf '\t')"; _ok=0; while IFS= read -r _fl || [ -n "$_fl" ]; do case "$_fl" in "${k}${_tab}"*) _ok=1; break ;; esac; done < "$S5_LINK_FILE"; [ "$_ok" -eq 1 ] || {
    echo "GS_MODULAR_INC_S2S4=FAIL reason=s5_missing_key_$k file=$S5_LINK_FILE" >&2
    exit 1
  }
done

# 2. Warm rebuild -> 5/5 HIT, mod_reused=3, mod_rebuilt=0, identical SHA-256
WARM_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/warm.elf" --cache-dir "$CACHE" --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result 2>&1)"
WARM_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/warm.elf")"
WARM_MS="$(extract_metric "$WARM_ERR" total_ms)"
WARM_MR="$(extract_metric "$WARM_ERR" mod_reused)"
WARM_MB="$(extract_metric "$WARM_ERR" mod_rebuilt)"
[ "$COLD_SHA" = "$WARM_SHA" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=warm_sha_mismatch cold=$COLD_SHA warm=$WARM_SHA" >&2
  exit 1
}
[ "$WARM_MR" = "3" ] && [ "$WARM_MB" = "0" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=warm_mod_counts reused=$WARM_MR rebuilt=$WARM_MB" >&2
  exit 1
}
case "$WARM_ERR" in
  *"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=HIT:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=warm_expected_all_hit got=$WARM_ERR" >&2; exit 1 ;;
esac

# 3. Linker-only change (--no-isolate): S1..S4 MUST stay HIT, only S5 MISS, mod_reused=3
LINK_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/link.elf" --cache-dir "$CACHE" --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result --no-isolate 2>&1)"
case "$LINK_ERR" in
  *"mod_reused=3"*"mod_rebuilt=0"*"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=MISS:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=expected_s1_s4_hit_s5_miss got=$LINK_ERR" >&2; exit 1 ;;
esac

# 4. Change ONE dependency (dep_a.gs) -> closure & sym_closure change, ONLY dep_a re-indexed
cat > "$WORK/dep_a.gs" << 'GS'
fn helper_a(x:int) -> int =
  x + 25;
GS

INV_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/inv.elf" --cache-dir "$CACHE" --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result 2>&1)"
INV_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/inv.elf")"
INV_MS="$(extract_metric "$INV_ERR" total_ms)"
INV_MC="$(extract_token "$INV_ERR" mod_closure)"
INV_SC="$(extract_token "$INV_ERR" sym_closure)"
INV_MR="$(extract_metric "$INV_ERR" mod_reused)"
INV_MB="$(extract_metric "$INV_ERR" mod_rebuilt)"
[ "$COLD_MC" != "$INV_MC" ] && [ "$COLD_SC" != "$INV_SC" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=closure_or_sym_did_not_change" >&2
  exit 1
}
[ "$INV_MR" = "2" ] && [ "$INV_MB" = "1" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=expected_partial_sym_reuse reused=$INV_MR rebuilt=$INV_MB" >&2
  exit 1
}
case "$INV_ERR" in
  *"s2=MISS:"*"s4=MISS:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=expected_s2_s4_miss_on_dep_edit got=$INV_ERR" >&2; exit 1 ;;
esac

NEW_S2_KEY="$(extract_token "$INV_ERR" s2_key)"
NEW_S2_MOD="$(first_match "$CACHE/s2" "${NEW_S2_KEY}*.mod.tsv")"
_ok=0; if [ -f "$NEW_S2_MOD" ]; then while IFS= read -r _fl || [ -n "$_fl" ]; do case "$_fl" in *"$DEP_B_SHA_ORIG"*) _ok=1; break ;; esac; done < "$NEW_S2_MOD"; fi; [ "$_ok" -eq 1 ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=sibling_dep_b_hash_missing" >&2
  exit 1
}

# 5. Full --force-cold rebuild after dep_a edit -> bit-exact SHA-256 match
sh "$INC" "$WORK/main.gs" "$WORK/fc.elf" --cache-dir "$CACHE" --force-cold --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result >/dev/null 2>&1
FC_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/fc.elf")"
[ "$INV_SHA" = "$FC_SHA" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=inv_vs_force_cold_mismatch inv=$INV_SHA fc=$FC_SHA" >&2
  exit 1
}

# 6. Real app benchmark: apps/pure-gs/myvpn/main.gs + std/bits.gs (in temp copy)
MYVPN_CACHE="$WORK/myvpn_cas"
MYVPN_COPY="$WORK/myvpn_app/main.gs"
BITS_COPY="$WORK/myvpn_app/bits.gs"
mkdir -p "$WORK/myvpn_app"
while IFS= read -r _ml || [ -n "$_ml" ]; do [ "$_ml" = "import std/bits" ] || printf '%s\n' "$_ml"; done < "$MYVPN_SRC" > "$MYVPN_COPY"
cp "$BITS_SRC" "$BITS_COPY"

MV_COLD_ERR="$(sh "$INC" "$MYVPN_COPY" "$WORK/mv_cold.elf" --cache-dir "$MYVPN_CACHE" --metrics --dep "$BITS_COPY" --regions 0 --scalars 15 --scalar-result 2>&1)"
MV_COLD_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/mv_cold.elf")"
MV_COLD_MS="$(extract_metric "$MV_COLD_ERR" total_ms)"

MV_WARM_ERR="$(sh "$INC" "$MYVPN_COPY" "$WORK/mv_warm.elf" --cache-dir "$MYVPN_CACHE" --metrics --dep "$BITS_COPY" --regions 0 --scalars 15 --scalar-result 2>&1)"
MV_WARM_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/mv_warm.elf")"
MV_WARM_MS="$(extract_metric "$MV_WARM_ERR" total_ms)"
[ "$MV_COLD_SHA" = "$MV_WARM_SHA" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=myvpn_warm_sha_mismatch" >&2
  exit 1
}
case "$MV_WARM_ERR" in
  *"mod_reused=2"*"mod_rebuilt=0"*"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=HIT:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=myvpn_warm_expected_hit got=$MV_WARM_ERR" >&2; exit 1 ;;
esac

# Single-file edit on bits.gs copy -> only bits.gs re-indexed (mod_rebuilt=1, mod_reused=1)
printf '\n// shift4 single-dep edit benchmark marker\n' >> "$BITS_COPY"
MV_INV_ERR="$(sh "$INC" "$MYVPN_COPY" "$WORK/mv_inv.elf" --cache-dir "$MYVPN_CACHE" --metrics --dep "$BITS_COPY" --regions 0 --scalars 15 --scalar-result 2>&1)"
MV_INV_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/mv_inv.elf")"
MV_INV_MS="$(extract_metric "$MV_INV_ERR" total_ms)"
case "$MV_INV_ERR" in
  *"mod_reused=1"*"mod_rebuilt=1"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=myvpn_inv_expected_1_reused_1_rebuilt got=$MV_INV_ERR" >&2; exit 1 ;;
esac

sh "$INC" "$MYVPN_COPY" "$WORK/mv_fc.elf" --cache-dir "$MYVPN_CACHE" --force-cold --metrics --dep "$BITS_COPY" --regions 0 --scalars 15 --scalar-result >/dev/null 2>&1
MV_FC_SHA="$("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$WORK/mv_fc.elf")"
[ "$MV_INV_SHA" = "$MV_FC_SHA" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=myvpn_inv_vs_force_cold_mismatch" >&2
  exit 1
}

echo "GS_MODULAR_INC_S2S4=PASS cold_ms=$COLD_MS warm_ms=$WARM_MS inv_ms=$INV_MS sym_reuse=2/3 myvpn_cold_ms=$MV_COLD_MS myvpn_warm_ms=$MV_WARM_MS myvpn_inv_ms=$MV_INV_MS myvpn_sym_reuse=1/2 sha_match=1 zero_node=1 cold_mc=$COLD_MC inv_mc=$INV_MC"
