#!/bin/sh
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
BIN_DIR=$(CDPATH= cd -- "$DIR/../../bin" && pwd)
cd "$DIR"

PACK="$BIN_DIR/gs_pack_le.elf"
UNPACK="$BIN_DIR/gs_od_read.elf"
DRIVER="$BIN_DIR/gs_driver_p3.elf"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
SHA256_ELF="$BIN_DIR/gs_sha256.elf"

build_det() {
  name="$1"
  "$ENV_EXEC" "$DRIVER" --det-compile "$name.gs" "$name.elf" \
    --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result >/dev/null
  "$ENV_EXEC" "$DRIVER" --det-compile "$name.gs" "${name}_b.elf" \
    --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result >/dev/null
  h1=$(env -i PATH="" "$SHA256_ELF" "$name.elf" | awk '{print $1}')
  h2=$(env -i PATH="" "$SHA256_ELF" "${name}_b.elf" | awk '{print $1}')
  rm -f "${name}_b.elf"
  [ "$h1" = "$h2" ] || { echo "DET=false $name $h1 != $h2" >&2; exit 1; }
  chmod 0755 "$name.elf"
  ro=$(readelf -l -d "$name.elf" 2>&1 || true)
  i=$(printf '%s\n' "$ro" | grep -c 'INTERP' || true)
  d=$(printf '%s\n' "$ro" | grep -c 'DYNAMIC' || true)
  n=$(printf '%s\n' "$ro" | grep -c '(NEEDED)' || true)
  echo "DET=true $name size=$(stat -c%s "$name.elf") sha256=$h1 INTERP=$i DYN_SEC=$d NEEDED=$n"
  [ "$i" = "0" ] && [ "$d" = "0" ] && [ "$n" = "0" ]
}

build_det pillar5_myvpn_pilot
build_det myvpn_zero_md_mirror
build_det gamedev_ecs_zero_md
build_det ui_layout_zero_md

# 1. Pilot positive + topology + enum checks
[ "$("$PACK" u64 0 1 1 20 80 0 1 0 | env -i PATH="" ./pillar5_myvpn_pilot.elf | "$UNPACK" i64)" = "0" ]
[ "$("$PACK" u64 1 0 1 2 40 1 2 0 | env -i PATH="" ./pillar5_myvpn_pilot.elf | "$UNPACK" i64)" = "0" ]
[ "$("$PACK" u64 1 0 1 2 40 0 2 0 | env -i PATH="" ./pillar5_myvpn_pilot.elf | "$UNPACK" i64)" = "2" ]
[ "$("$PACK" u64 9 0 1 2 40 0 1 0 | env -i PATH="" ./pillar5_myvpn_pilot.elf | "$UNPACK" i64)" = "3" ]
echo "PILLAR5_POSITIVE_AND_TOPO=PASS 4/4"

# 2. Negative mutation test on pilot
MUT_GS="p5_mut_tmp.gs"
MUT_ELF="p5_mut_tmp.elf"
trap 'rm -f "$MUT_GS" "$MUT_ELF"' EXIT
sed '/loss_pct >= 15) ? 3 :/s/? 3 :/? 0 :/' pillar5_myvpn_pilot.gs > "$MUT_GS"
chmod 0644 "$MUT_GS"
"$ENV_EXEC" "$DRIVER" --det-compile "$MUT_GS" "$MUT_ELF" \
  --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result >/dev/null
chmod 0755 "$MUT_ELF"
[ "$("$PACK" u64 0 1 1 20 80 0 1 0 | env -i PATH="" "$MUT_ELF" | "$UNPACK" i64)" = "1" ]
echo "VIOLATION law:ru_dpi_bypass_mandatory counterexample=(region=RU,dpi=true,loss=20,got=Direct)"

# 3. MyVPN Zero-MD Mirror exact parity vs apps/pure-gs/myvpn/main.gs
# transport: quic (2), bypass on loss>=15 (3), bypass on quic_ok=0 (3), relay (1)
[ "$("$PACK" u64 0 1 50 80 1 2 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "2" ]
[ "$("$PACK" u64 0 2 50 250 1 2 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "1" ]
[ "$("$PACK" u64 0 1 50 80 1 15 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "3" ]
[ "$("$PACK" u64 0 1 50 80 0 0 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "3" ]
# mid: cf=524288 -> 350000 + pick*1000 + dpd_s*10 = 351100; gf=262144 -> 360000 + 1000 + 2*10 + 1 = 361021
[ "$("$PACK" u64 1 524288 0 1 10 2 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "351100" ]
[ "$("$PACK" u64 1 0 262144 1 10 2 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "361021" ]
# hi3 closed-form parity: cf[62]=1210000+1100=1211100, gf[61]=1220000+1050=1221050, cf[33]=630000+1100=631100, gf[32]=640000+1050=641050
[ "$("$PACK" u64 2 62 0 1 10 0 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "1211100" ]
[ "$("$PACK" u64 2 0 61 1 5 0 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "1221050" ]
[ "$("$PACK" u64 2 33 0 1 10 0 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "631100" ]
[ "$("$PACK" u64 2 0 32 1 5 0 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "641050" ]
# law selftest inside mirror
[ "$("$PACK" u64 3 0 0 0 0 0 0 0 | env -i PATH="" ./myvpn_zero_md_mirror.elf | "$UNPACK" i64)" = "0" ]
echo "PILLAR5_MYVPN_MIRROR_PARITY=PASS 11/11"

# 4. GameDev ECS Zero-MD gate (PASS, forbids Inventory=1, gold violation=3)
[ "$("$PACK" u64 10 5 100 10 0 70 30 100 | env -i PATH="" ./gamedev_ecs_zero_md.elf | "$UNPACK" i64)" = "0" ]
[ "$("$PACK" u64 10 5 100 10 1 70 30 100 | env -i PATH="" ./gamedev_ecs_zero_md.elf | "$UNPACK" i64)" = "1" ]
[ "$("$PACK" u64 10 5 100 10 0 70 31 100 | env -i PATH="" ./gamedev_ecs_zero_md.elf | "$UNPACK" i64)" = "3" ]
# Negative wall-tunneling check: mutate ecs_next_x to skip clamping
ECS_MUT="p5_ecs_mut.gs"
ECS_ELF="p5_ecs_mut.elf"
sed 's/clamped_step > wall_x ? wall_x : clamped_step/raw/' gamedev_ecs_zero_md.gs > "$ECS_MUT"
chmod 0644 "$ECS_MUT"
"$ENV_EXEC" "$DRIVER" --det-compile "$ECS_MUT" "$ECS_ELF" \
  --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result >/dev/null
chmod 0755 "$ECS_ELF"
[ "$("$PACK" u64 90 25 100 10 0 70 30 100 | env -i PATH="" "$ECS_ELF" | "$UNPACK" i64)" = "2" ]
rm -f "$ECS_MUT" "$ECS_ELF"
echo "PILLAR5_GAMEDEV_ECS=PASS 4/4"

# 5. UI Layout Zero-MD gate (PASS, min_tap<44=1, overlap=2, invalid_dim=3)
[ "$("$PACK" u64 0 0 44 44 44 0 60 44 | env -i PATH="" ./ui_layout_zero_md.elf | "$UNPACK" i64)" = "0" ]
[ "$("$PACK" u64 0 0 43 44 50 0 60 44 | env -i PATH="" ./ui_layout_zero_md.elf | "$UNPACK" i64)" = "1" ]
[ "$("$PACK" u64 0 0 50 50 40 10 50 50 | env -i PATH="" ./ui_layout_zero_md.elf | "$UNPACK" i64)" = "2" ]
[ "$("$PACK" u64 0 0 0 44 50 0 60 44 | env -i PATH="" ./ui_layout_zero_md.elf | "$UNPACK" i64)" = "3" ]
echo "PILLAR5_UI_LAYOUT=PASS 4/4"

# 6. Impact graph sanity check
rows=$(tail -n +2 myvpn_impact_graph.tsv | wc -l)
[ "$rows" = "15" ] || { echo "IMPACT_ROWS_FAIL expected=15 got=$rows" >&2; exit 1; }
echo "PILLAR5_IMPACT_GRAPH=PASS symbols=$rows"

# 7. Refresh and verify SHA256SUMS via pure-GS gs-verify-sha256.sh
env -i PATH="" "$SHA256_ELF" \
  pillar5_myvpn_pilot.gs pillar5_myvpn_pilot.elf \
  myvpn_zero_md_mirror.gs myvpn_zero_md_mirror.elf \
  gamedev_ecs_zero_md.gs gamedev_ecs_zero_md.elf \
  ui_layout_zero_md.gs ui_layout_zero_md.elf \
  myvpn_impact_graph.tsv MYVPN_COMPARISON.md verify_pilot.sh > SHA256SUMS
chmod 0644 *.gs *.tsv *.md SHA256SUMS
"$BIN_DIR/gs-verify-sha256.sh" "$DIR"
echo "PILLAR5_ZERO_MD_SUITE=PASS domains=3/3"
