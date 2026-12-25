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

# 1. Deterministic dual-build of pure-GS pilot kernel
"$ENV_EXEC" "$DRIVER" --det-compile pillar5_myvpn_pilot.gs pillar5_myvpn_pilot.elf \
  --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result >/dev/null
"$ENV_EXEC" "$DRIVER" --det-compile pillar5_myvpn_pilot.gs pillar5_myvpn_pilot_b.elf \
  --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result >/dev/null

h1=$(env -i PATH="" "$SHA256_ELF" pillar5_myvpn_pilot.elf | awk '{print $1}')
h2=$(env -i PATH="" "$SHA256_ELF" pillar5_myvpn_pilot_b.elf | awk '{print $1}')
rm -f pillar5_myvpn_pilot_b.elf
[ "$h1" = "$h2" ] || { echo "DET=false $h1 != $h2" >&2; exit 1; }
chmod 0755 pillar5_myvpn_pilot.elf
echo "DET=true pillar5_myvpn_pilot $h1"

readelf_out=$(readelf -l -d pillar5_myvpn_pilot.elf 2>&1 || true)
i=$(printf '%s\n' "$readelf_out" | grep -c 'INTERP' || true)
d=$(printf '%s\n' "$readelf_out" | grep -c 'DYNAMIC' || true)
n=$(printf '%s\n' "$readelf_out" | grep -c '(NEEDED)' || true)
echo "ELF64_CHECK pillar5_myvpn_pilot INTERP=$i DYN_SEC=$d NEEDED=$n"
[ "$i" = "0" ] && [ "$d" = "0" ] && [ "$n" = "0" ]

# 2. Positive witnesses & topology invariant under env -i PATH=""
rc_ru_dpi=$("$PACK" u64 0 1 1 20 80 0 1 0 | env -i PATH="" ./pillar5_myvpn_pilot.elf | "$UNPACK" i64)
rc_eu_quic=$("$PACK" u64 1 0 1 2 40 1 2 0 | env -i PATH="" ./pillar5_myvpn_pilot.elf | "$UNPACK" i64)
rc_topo_bad=$("$PACK" u64 1 0 1 2 40 0 2 0 | env -i PATH="" ./pillar5_myvpn_pilot.elf | "$UNPACK" i64)
rc_enum_bad=$("$PACK" u64 9 0 1 2 40 0 1 0 | env -i PATH="" ./pillar5_myvpn_pilot.elf | "$UNPACK" i64)

[ "$rc_ru_dpi" = "0" ] || { echo "WITNESS_FAIL ru_dpi=$rc_ru_dpi" >&2; exit 1; }
[ "$rc_eu_quic" = "0" ] || { echo "WITNESS_FAIL eu_quic=$rc_eu_quic" >&2; exit 1; }
[ "$rc_topo_bad" = "2" ] || { echo "TOPO_FAIL expected=2 got=$rc_topo_bad" >&2; exit 1; }
[ "$rc_enum_bad" = "3" ] || { echo "ENUM_FAIL expected=3 got=$rc_enum_bad" >&2; exit 1; }
echo "PILLAR5_POSITIVE_AND_TOPO=PASS 4/4"

# 3. Negative mutation test: return Direct (0) for (RU, dpi=true, loss=20)
MUT_GS="p5_mut_tmp.gs"
MUT_ELF="p5_mut_tmp.elf"
trap 'rm -f "$MUT_GS" "$MUT_ELF"' EXIT
sed '/loss_pct >= 15) ? 3 :/s/? 3 :/? 0 :/' \
  pillar5_myvpn_pilot.gs > "$MUT_GS"
chmod 0644 "$MUT_GS"
"$ENV_EXEC" "$DRIVER" --det-compile "$MUT_GS" "$MUT_ELF" \
  --ordinal -1 --regions 0 --scalars 8 --bool-mask 0 --scalar-result >/dev/null
chmod 0755 "$MUT_ELF"
mut_rc=$("$PACK" u64 0 1 1 20 80 0 1 0 | env -i PATH="" "$MUT_ELF" | "$UNPACK" i64)
if [ "$mut_rc" != "1" ]; then
  echo "MUTATION_TEST_FAIL expected=1 got=$mut_rc" >&2
  exit 1
fi
echo "VIOLATION law:ru_dpi_bypass_mandatory counterexample=(region=RU,dpi=true,loss=20,got=Direct)"

# 4. Impact graph sanity check (15 real symbols from apps/pure-gs/myvpn/main.gs)
rows=$(tail -n +2 myvpn_impact_graph.tsv | wc -l)
[ "$rows" = "15" ] || { echo "IMPACT_ROWS_FAIL expected=15 got=$rows" >&2; exit 1; }
echo "PILLAR5_IMPACT_GRAPH=PASS symbols=$rows"

# 5. Refresh and verify SHA256SUMS via pure-GS gs-verify-sha256.sh
env -i PATH="" "$SHA256_ELF" \
  pillar5_myvpn_pilot.gs pillar5_myvpn_pilot.elf \
  myvpn_impact_graph.tsv verify_pilot.sh > SHA256SUMS
chmod 0644 pillar5_myvpn_pilot.gs myvpn_impact_graph.tsv SHA256SUMS
"$BIN_DIR/gs-verify-sha256.sh" "$DIR"
echo "PILLAR5_MYVPN_PILOT=PASS"
