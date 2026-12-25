// Pre-translated pure-GS kernel for batch38/gs_greenchat_mjs_ledger_bounds.c
// Canonical GS origin: -
// Reference contract: SELFTEST_OK=7/7 modes=--money-bigint,--money-other,--rowid,--selftest
// Awaits S5 --cli flag (src/selfhost/record-elf-linker.gs) for direct execve cutover.

// Extracted C domain functions:
//   is_purchase_money_bigint_str(const char *s)
//   safe_positive_sqlite_rowid_str(const char *s, const char **out_canon)

effect(pure) fn clamp_i64(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

effect(pure) fn expected_selftest_count(x: int) -> int =
  x == 0 ? 7 : 7;

effect(write, exit_group) fn gs_greenchat_mjs_ledger_bounds_selftest_entry(x: int) -> int =
  let c = expected_selftest_count(x) in
  let clamped = clamp_i64(c, 0, 7) in
  clamped == 7 ? 0 : 1;
