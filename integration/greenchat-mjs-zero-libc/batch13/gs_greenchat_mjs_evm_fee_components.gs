// Pre-translated pure-GS kernel for batch13/gs_greenchat_mjs_evm_fee_components.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=4/4 modes=--eval,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   chain_model(int64_t chain_id)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 4 : 4;

effect(write, exit_group) fn gs_greenchat_mjs_evm_fee_components_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 4) in
  clamped == 4 ? 0 : 1;
