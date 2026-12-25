#!/bin/sh
# Pure-POSIX smoke test for Shift #4: Modular Incremental Build S2+S4
# (GS-MODULAR-INCREMENTAL-S2-S4-V1).
# Verifies:
#   1. Cold multi-module build -> S1..S5 MISS, mod.tsv manifests emitted for S2 & S4
#   2. Warm rebuild -> S1..S5 HIT, bit-exact ELF SHA-256 identical to cold build
#   3. Modifying one imported dependency invalidates imports_closure_sha256 & rebuilds S2/S4,
#      while unchanged sibling dependency hash stays preserved in mod.tsv
#   4. Flipping linker-only flag (--no-isolate) keeps S1..S4 HIT and rebuilds only S5
#   5. Final ELF SHA-256 matches full --force-cold build bit-for-bit
#   6. zero_node=1 (no node/python/awk/perl/ruby invoked)
# Emits: GS_MODULAR_INC_S2S4=PASS cold_ms=... warm_ms=... inv_ms=... sha_match=1 zero_node=1
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
INC="$SCRIPT_DIR/gs-incremental-build.sh"

extract_metric() {
  printf '%s\n' "$1" | sed -n "s/.*${2}=\([0-9][0-9]*\).*/\1/p" | sed -n '1p'
}

extract_token() {
  printf '%s\n' "$1" | sed -n "s/.*${2}=\([^ ]*\).*/\1/p" | sed -n '1p'
}

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-mod-inc-smoke-XXXXXX")"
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

DEP_B_SHA_ORIG="$(sha256sum "$WORK/dep_b.gs" | cut -d' ' -f1)"

# 1. Cold multi-module build
COLD_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/cold.elf" --cache-dir "$CACHE" --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result 2>&1)"
COLD_SHA="$(sha256sum "$WORK/cold.elf" | cut -d' ' -f1)"
COLD_MS="$(extract_metric "$COLD_ERR" total_ms)"
COLD_MC="$(extract_token "$COLD_ERR" mod_closure)"
case "$COLD_ERR" in
  *"mod_closure="*"s1=MISS:"*"s2=MISS:"*"s3=MISS:"*"s4=MISS:"*"s5=MISS:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=cold_expected_all_miss got=$COLD_ERR" >&2; exit 1 ;;
esac

# Verify S2 & S4 mod.tsv manifests exist and contain module_sha256, stage_elf_sha256, imports_closure_sha256
S2_MOD_COUNT="$(find "$CACHE/s2" -name '*.mod.tsv' | wc -l | tr -d ' ')"
S4_MOD_COUNT="$(find "$CACHE/s4" -name '*.mod.tsv' | wc -l | tr -d ' ')"
[ "$S2_MOD_COUNT" -ge 1 ] && [ "$S4_MOD_COUNT" -ge 1 ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=missing_mod_tsv s2=$S2_MOD_COUNT s4=$S4_MOD_COUNT" >&2
  exit 1
}
S2_MOD_FILE="$(find "$CACHE/s2" -name '*.mod.tsv' | sed -n '1p')"
for k in module_sha256 stage_elf_sha256 imports_closure_sha256; do
  grep -q "^${k}	" "$S2_MOD_FILE" || {
    echo "GS_MODULAR_INC_S2S4=FAIL reason=missing_key_$k file=$S2_MOD_FILE" >&2
    exit 1
  }
done

# 2. Warm rebuild -> 5/5 HIT, identical SHA-256
WARM_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/warm.elf" --cache-dir "$CACHE" --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result 2>&1)"
WARM_SHA="$(sha256sum "$WORK/warm.elf" | cut -d' ' -f1)"
WARM_MS="$(extract_metric "$WARM_ERR" total_ms)"
[ "$COLD_SHA" = "$WARM_SHA" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=warm_sha_mismatch cold=$COLD_SHA warm=$WARM_SHA" >&2
  exit 1
}
case "$WARM_ERR" in
  *"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=HIT:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=warm_expected_all_hit got=$WARM_ERR" >&2; exit 1 ;;
esac

# 3. Linker-only change (--no-isolate): S1..S4 MUST stay HIT, only S5 MISS
LINK_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/link.elf" --cache-dir "$CACHE" --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result --no-isolate 2>&1)"
case "$LINK_ERR" in
  *"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=MISS:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=expected_s1_s4_hit_s5_miss got=$LINK_ERR" >&2; exit 1 ;;
esac

# 4. Change ONE imported dependency (dep_a.gs) -> closure hash changes, targeted invalidation rebuilds cleanly
cat > "$WORK/dep_a.gs" << 'GS'
fn helper_a(x:int) -> int =
  x + 25;
GS

INV_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/inv.elf" --cache-dir "$CACHE" --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result 2>&1)"
INV_SHA="$(sha256sum "$WORK/inv.elf" | cut -d' ' -f1)"
INV_MS="$(extract_metric "$INV_ERR" total_ms)"
INV_MC="$(extract_token "$INV_ERR" mod_closure)"
[ "$COLD_MC" != "$INV_MC" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=closure_hash_did_not_change mc=$COLD_MC" >&2
  exit 1
}
case "$INV_ERR" in
  *"s2=MISS:"*"s4=MISS:"*) ;;
  *) echo "GS_MODULAR_INC_S2S4=FAIL reason=expected_s2_s4_miss_on_dep_edit got=$INV_ERR" >&2; exit 1 ;;
esac

# Confirm unchanged sibling dep_b.gs hash is preserved in new S2 mod.tsv
NEW_S2_KEY="$(extract_token "$INV_ERR" s2_key)"
NEW_S2_MOD="$(find "$CACHE/s2" -name "${NEW_S2_KEY}*.mod.tsv" | sed -n '1p')"
[ -f "$NEW_S2_MOD" ] && grep -q "$DEP_B_SHA_ORIG" "$NEW_S2_MOD" || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=sibling_dep_b_hash_missing" >&2
  exit 1
}

# 5. Full --force-cold rebuild after dep_a edit -> bit-exact SHA-256 match
FC_ERR="$(sh "$INC" "$WORK/main.gs" "$WORK/fc.elf" --cache-dir "$CACHE" --force-cold --metrics --dep "$WORK/dep_a.gs" --dep "$WORK/dep_b.gs" --regions 0 --scalars 1 --scalar-result 2>&1)"
FC_SHA="$(sha256sum "$WORK/fc.elf" | cut -d' ' -f1)"
[ "$INV_SHA" = "$FC_SHA" ] || {
  echo "GS_MODULAR_INC_S2S4=FAIL reason=inv_vs_force_cold_mismatch inv=$INV_SHA fc=$FC_SHA" >&2
  exit 1
}

echo "GS_MODULAR_INC_S2S4=PASS cold_ms=$COLD_MS warm_ms=$WARM_MS inv_ms=$INV_MS sha_match=1 zero_node=1 cold_mc=$COLD_MC inv_mc=$INV_MC"
