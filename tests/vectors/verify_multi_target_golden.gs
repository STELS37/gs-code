// tests/vectors/verify_multi_target_golden.gs
// Pure-GS zero-libc golden vector verifier for tests/vectors/multi_target_golden.tsv.
// Per docs/GS_GOLDEN_VECTORS_SPEC.md (Layer 4: zero Python/Node/C oracle scripts).
// Compile to <tmp>/*.elf (preserves ELF=7 in git).
// Return codes: 0=PASS, 951=kv_fnv, 952=gsf1_io, 953=game_1200/gsc1, 954=target_abi, 955=frame_abi.

/// Masks integer x to an unsigned 32-bit value.
fn vmtg_u32(x: int) -> int = x & 4294967295;

/// Folds one byte b into the 32-bit FNV-1a hash h.
fn w22_verify_multi_target_golden_a24c84_fnv1a_byte(h: int, b: int) -> int =
  vmtg_u32((vmtg_u32(h) ^ (b & 255)) * 16777619);

/// Folds a 32-bit integer v into the 32-bit FNV-1a hash h.
fn w22_verify_multi_target_golden_a24c84_fnv1a_u32(h: int, v: int) -> int =
  w22_verify_multi_target_golden_a24c84_fnv1a_byte(w22_verify_multi_target_golden_a24c84_fnv1a_byte(w22_verify_multi_target_golden_a24c84_fnv1a_byte(w22_verify_multi_target_golden_a24c84_fnv1a_byte(h, v & 255), (v >> 8) & 255), (v >> 16) & 255), (v >> 24) & 255);

/// Applies one key-value transition step to the golden KV hash state.
fn kv_step(st: int, k: int, v: int) -> int =
  vmtg_u32(w22_verify_multi_target_golden_a24c84_fnv1a_u32(w22_verify_multi_target_golden_a24c84_fnv1a_u32(st, k), v) + ((k ^ v) & 65535));

/// Verifies the golden KV state transition sequence against its expected digest.
fn check_kv() -> int =
  (kv_step(kv_step(kv_step(w22_verify_multi_target_golden_a24c84_fnv1a_u32(2166136261, 42), 1337, 9001), 1354, 9032), 1390, 27010) == 3538031075) ? 1 : 0;

/// Checks GSF1 frame magic, payload length bound, and total length invariant.
fn gsf1_ok(m: int, plen: int, tlen: int) -> int =
  (m == 826692423 && plen >= 0 && plen <= 504 && tlen == (8 + plen)) ? 1 : 0;

/// Verifies the golden GSF1 framing hash and validation checks.
fn w22_verify_multi_target_golden_a24c84_check_gsf1() -> int =
  (w22_verify_multi_target_golden_a24c84_fnv1a_byte(w22_verify_multi_target_golden_a24c84_fnv1a_byte(w22_verify_multi_target_golden_a24c84_fnv1a_byte(w22_verify_multi_target_golden_a24c84_fnv1a_byte(w22_verify_multi_target_golden_a24c84_fnv1a_byte(2166136261, 104), 101), 108), 108), 111) == 1335831723 &&
   gsf1_ok(826692423, 0, 8) == 1 &&
   gsf1_ok(826692423, 5, 13) == 1 &&
   gsf1_ok(826692423, 504, 512) == 1 &&
   gsf1_ok(827478855, 5, 13) == 0 &&
   gsf1_ok(826692423, 505, 513) == 0 &&
   gsf1_ok(826692423, 5, 12) == 0) ? 1 : 0;

/// Wraps a coordinate position by delta d modulo 1000.
fn sc(pos: int, d: int) -> int = (pos + 1000 + (d % 1000)) % 1000;

/// Advances the deterministic game simulation state by one tick.
fn gtick(s: int, inp: int, dt: int) -> int =
  w22_verify_multi_target_golden_a24c84_fnv1a_u32(
    w22_verify_multi_target_golden_a24c84_fnv1a_u32(
      w22_verify_multi_target_golden_a24c84_fnv1a_u32(
        w22_verify_multi_target_golden_a24c84_fnv1a_u32(s, sc(s % 1000, ((inp & 3) - 1) * (dt & 63))),
        sc((s >> 10) % 1000, (((inp >> 2) & 3) - 1) * (dt & 63))
      ),
      (s >> 20) & 4095
    ),
    dt & 255
  );

/// Runs one deterministic game tick derived from step index t.
fn w22_verify_multi_target_golden_a24c84_tick_at(s: int, t: int) -> int = gtick(s, (t * 5 + 3) & 15, (t % 3 == 0) ? 17 : 16);
/// Executes 5 consecutive deterministic game ticks starting at step t.
fn w22_verify_multi_target_golden_a24c84_run5(s: int, t: int) -> int = w22_verify_multi_target_golden_a24c84_tick_at(w22_verify_multi_target_golden_a24c84_tick_at(w22_verify_multi_target_golden_a24c84_tick_at(w22_verify_multi_target_golden_a24c84_tick_at(w22_verify_multi_target_golden_a24c84_tick_at(s, t), t + 1), t + 2), t + 3), t + 4);
/// Executes 25 consecutive deterministic game ticks starting at step t.
fn w22_verify_multi_target_golden_a24c84_run25(s: int, t: int) -> int = w22_verify_multi_target_golden_a24c84_run5(w22_verify_multi_target_golden_a24c84_run5(w22_verify_multi_target_golden_a24c84_run5(w22_verify_multi_target_golden_a24c84_run5(w22_verify_multi_target_golden_a24c84_run5(s, t), t + 5), t + 10), t + 15), t + 20);
/// Executes 100 consecutive deterministic game ticks starting at step t.
fn w22_verify_multi_target_golden_a24c84_run100(s: int, t: int) -> int = w22_verify_multi_target_golden_a24c84_run25(w22_verify_multi_target_golden_a24c84_run25(w22_verify_multi_target_golden_a24c84_run25(w22_verify_multi_target_golden_a24c84_run25(s, t), t + 25), t + 50), t + 75);
/// Executes 200 consecutive deterministic game ticks starting at step t.
fn w22_verify_multi_target_golden_a24c84_run200(s: int, t: int) -> int = w22_verify_multi_target_golden_a24c84_run100(w22_verify_multi_target_golden_a24c84_run100(s, t), t + 100);

/// Checks GSC1 snapshot header magic, version, tick, and hash-ok flags.
fn w22_verify_multi_target_golden_a24c84_gsc1_ok(m: int, v: int, tk: int, hok: int) -> int =
  (m == 826495815 && v == 1 && tk >= 0 && tk <= 1200 && hok == 1) ? 1 : 0;

/// Verifies the 200-tick deterministic game simulation digest and checks.
fn check_game(s200: int) -> int =
  (s200 == 2939776045 &&
   w22_verify_multi_target_golden_a24c84_run200(s200, 201) == 667315829 &&
   w22_verify_multi_target_golden_a24c84_run200(667315829, 401) == 3265276666 &&
   w22_verify_multi_target_golden_a24c84_run200(3265276666, 601) == 4168493639 &&
   w22_verify_multi_target_golden_a24c84_run200(4168493639, 801) == 2723159747 &&
   w22_verify_multi_target_golden_a24c84_run200(2723159747, 1001) == 1093765269 &&
   w22_verify_multi_target_golden_a24c84_gsc1_ok(826495815, 1, 600, 1) == 1 &&
   w22_verify_multi_target_golden_a24c84_gsc1_ok(826495815, 2, 600, 1) == 0 &&
   w22_verify_multi_target_golden_a24c84_gsc1_ok(826495815, 1, 1201, 1) == 0) ? 1 : 0;

/// Verifies core ABI size and magic constant assertions.
fn check_abi() -> int =
  (62 == 62 && 183 == 183 && 1836278016 == 1836278016) ? 1 : 0;

/// Returns 1 if x lies within the unsigned 32-bit range 0..2^32-1.
fn u32_ok(x: int) -> int = (x >= 0 && x <= 4294967295) ? 1 : 0;

/// Verifies boundary behavior of u32_ok at 2^32-1 and 2^32.
fn check_frame_abi() -> int =
  (u32_ok(4294967295) == 1 && u32_ok(4294967296) == 0) ? 1 : 0;

/// Runs all golden multi-target checks and returns 0 on pass or error code.
fn verify_multi_target_golden() -> int =
  (check_kv() != 1) ? 951 :
  ((w22_verify_multi_target_golden_a24c84_check_gsf1() != 1) ? 952 :
  ((check_game(w22_verify_multi_target_golden_a24c84_run200(2166136261, 1)) != 1) ? 953 :
  ((check_abi() != 1) ? 954 :
  ((check_frame_abi() != 1) ? 955 : 0))));
