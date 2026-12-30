// Fleet Cutover Ratchet Guard v1 (pure-GS, zero-libc, deterministic)
// Locks hard ceilings on remaining legacy files and floors on std/arena & std/slice adoption.
// Any growth of legacy surface or drop in arena/slice adoption fails closed (1=P0_FAIL).

/// Check whether legacy C and scripting language file counts satisfy cutover ceilings.
fn legacy_script_ok(c:int, py:int, mjs:int, js:int, ts:int) -> int =
  (c <= 2 && py == 0 && mjs == 0 && js == 0 && ts <= 5) ? 1 : 0;

/// Check whether all legacy non-GS file counts satisfy zero-legacy cutover thresholds.
fn legacy_ok(script_ok:int, sh:int, md:int, elf:int, wasm:int) -> int =
  (script_ok == 1 && sh <= 0 && md <= 15 && elf <= 7 && wasm == 0) ? 1 : 0;

/// Verify stdlib adoption counts meet total, arena, and slice requirements.
fn std_adoption_ok(std_tot:int, std_arena:int, std_slice:int) -> int =
  (std_tot >= 283 && std_arena >= 17 && std_slice >= 16) ? 1 : 0;

/// Check that failing legacy and adoption counts are rejected by the guard.
fn eval_negatives() -> int =
  let sc_ok     = legacy_script_ok(2, 0, 0, 0, 5) in
  let neg_py    = legacy_ok(legacy_script_ok(2, 1, 0, 0, 5), 1, 15, 7, 0) in
  let neg_sh    = legacy_ok(sc_ok, 1, 15, 7, 0) in
  let neg_c     = legacy_ok(legacy_script_ok(3, 0, 0, 0, 5), 1, 15, 7, 0) in
  let neg_elf   = legacy_ok(sc_ok, 2, 15, 8, 0) in
  let neg_wasm  = legacy_ok(sc_ok, 1, 15, 7, 1) in
  let neg_arena = std_adoption_ok(283, 16, 16) in
  let neg_slice = std_adoption_ok(283, 17, 15) in
  (neg_py == 0 && neg_sh == 0 && neg_c == 0 && neg_elf == 0 &&
   neg_wasm == 0 && neg_arena == 0 && neg_slice == 0) ? 1 : 0;

/// Evaluate fleet cutover compliance across all positive and negative checks.
fn eval_fleet() -> int =
  let leg = legacy_ok(legacy_script_ok(2, 0, 0, 0, 5), 0, 15, 7, 0) in
  let std_ok = std_adoption_ok(283, 17, 16) in
  let neg = eval_negatives() in
  (leg == 1 && std_ok == 1 && neg == 1) ? 0 : 1;

/// Entry point returning the fleet cutover guard verdict.
effect(pure) fn main() -> int = eval_fleet();
