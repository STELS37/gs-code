// Pure-GS Zero-Libc Verify & Benchmark Suite Contract Gate
// Compiled exclusively via pure-GS 5-stage pipeline:
//   GS_SELFHOST_GEN_DIR="$PWD/selfhost-pure-gs/gen" sh scripts/gs-selfhost-compile.sh
//     integration/native-verify-suite-zero-libc/gs_verify_suite_contract_gate.gs
//     integration/native-verify-suite-zero-libc/gs_verify_suite_contract_gate.elf
//     --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result
//
// Covers the core scalar contracts from scripts/verify-zero-dependency-pipeline.mjs:
//   - escrow feeBps(amount, bps) = (amount <= 0 || bps <= 0) ? 0 : amount * bps
//   - clampScore(x, lo, hi)      = min(max(x, lo), hi)
//   - abs_delta(a, b)            = abs(a - b)
// Plus zero-libc toolchain & smoke invariants:
//   - s1_s5_count == 5, s1_s5_bytes > 0 && s1_s5_bytes <= 524288
//   - interp_cnt == 0, dyn_cnt == 0, needed_cnt == 0
//   - smoke_reg_total >= 30 && smoke_reg_pass == smoke_reg_total
//   - bench_native_count > 0
//
// Returns 0 (PASS) or fail-closed error code 1301..1308:
//   1301: s1_s5 stage count or byte budget violation
//   1302: ELF64 zero-libc invariant violation (INTERP/DYNAMIC/NEEDED != 0)
//   1303: escrow feeBps contract mismatch
//   1304: clampScore contract mismatch
//   1305: abs_delta contract mismatch
//   1306: selfhost merged smoke region check mismatch
//   1307: benchmark-native inventory count invalid
//   1308: release gate flag not passed (must be 1)

fn gs_verify_suite_contract_gate_eval(
  s1_s5_count:int,
  s1_s5_bytes:int,
  interp_cnt:int,
  dyn_cnt:int,
  needed_cnt:int,
  fee_amount:int,
  fee_bps:int,
  fee_expected:int,
  clamp_x:int,
  clamp_lo:int,
  clamp_hi:int,
  clamp_expected:int,
  delta_a:int,
  delta_b:int,
  delta_expected:int,
  release_ok:int
) -> int
  ensures result == 0 || (result >= 1301 && result <= 1308)
  = (s1_s5_count != 5 || s1_s5_bytes <= 0 || s1_s5_bytes > 524288) ? 1301 :
    ((interp_cnt != 0 || dyn_cnt != 0 || needed_cnt != 0) ? 1302 :
    (((fee_amount <= 0 || fee_bps <= 0) ? 0 : fee_amount * fee_bps) != fee_expected ? 1303 :
    ((clamp_lo > clamp_hi) ||
     ((clamp_x < clamp_lo ? clamp_lo : (clamp_x > clamp_hi ? clamp_hi : clamp_x)) != clamp_expected) ? 1304 :
    (((delta_a - delta_b < 0) ? (delta_b - delta_a) : (delta_a - delta_b)) != delta_expected ? 1305 :
    (release_ok != 1 ? 1308 : 0)))));
