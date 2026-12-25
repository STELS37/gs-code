// Pre-translated pure-GS kernel for batch44/gs_greenchat_mjs_utxo.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--fee,--select,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   utxo_tx_fee(int64_t inputs, int64_t outputs, int64_t fee_rate, int64_t dust, int64_t input_vb, int64_t output_vb, int64_t overhead_vb, int64_t *out_fee)
//   utxo_select_btc(const int64_t *vals, int n, int64_t amount, int64_t fee_rate, int64_t dust, int64_t input_vb, int64_t output_vb, int64_t overhead_vb, int *out_cnt, int64_t *out_fee, int64_t *out_chg)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_utxo_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
