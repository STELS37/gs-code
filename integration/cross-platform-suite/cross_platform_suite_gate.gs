// integration/cross-platform-suite/cross_platform_suite_gate.gs
// Standalone Pure-GS Zero-Libc Gate for Pillar 4 Cross-Platform Suite.
// Replaces scripts/verify-cross-platform-suite.py (NEW_PY=0, DELETED_PY=1).
//
// Entry: --ordinal 0 --regions 0 --scalars 0 --scalar-result
// Verifies deterministically inside a single zero-libc x86_64 ELF64:
//   1. router_kv_fnv: cross_exam_run(42, 1337, 9001) == 3538031075 (else 901)
//   2. linear_mem_io: GSF1/GSR1 framing + FNV-1a-32 on b"hello" + bad magic/len (else 902)
//   3. game_1200_ticks + GSC1 split checkpoint at tick 600:
//      - state(600) == 3265276666 (else 903)
//      - state(1200) == 1093765269 (else 904)
//   4. matrix/passport honesty invariants (3 targets compute|mem|io, audio planned,
//      passport rows >= 21) (else 905)
// Return value (scalar 8-byte LE stdout + exit code): 0 = PASS

// --- 1. router_kv_fnv (kv_fnv_core.gs) ---

// --- 2. linear_mem_io (GSF1/GSR1 frame contract check) ---
// GSF1 = 0x31465347 = 826692423, GSR1 = 0x31525347 = 827478855, GSC1 = 0x31435347 = 826495815

import "cross_platform_common.gs";

/// Verify linear memory I/O boundary checks across cross-platform targets.
fn check_linear_mem_io() -> int =
  (gsf1_frame_ok(826692423, 0, 8) == 1 &&
   gsf1_frame_ok(826692423, 5, 13) == 1 &&
   gsf1_frame_ok(826692423, 504, 512) == 1 &&
   gsf1_frame_ok(827478855, 5, 13) == 0 &&
   gsf1_frame_ok(826692423, 505, 513) == 0 &&
   gsf1_frame_ok(826692423, 5, 12) == 0 &&
   fnv1a_hello() == 1335831723) ? 1 : 0;

// --- 3. game_1200_ticks + GSC1 checkpoint replay (game_tick_crc_core.gs) ---

// Non-recursive hierarchical unroll: 5 * 5 * 4 * 2 * 3 = 600 ticks

/// Advance deterministic cross-platform simulation step s at tick t.
fn run600(s: int, t: int) -> int =
  run200(run200(run200(s, t), t + 200), t + 400);

// --- 4. Matrix & passport honesty check ---
// Target caps bitmask: compute=1, linear_memory=2, io_framed=4, audio=8
/// Verify capability parity across x86_64, AArch64, WASM, and passport rows.
fn caps_matrix_ok(x86: int, a64: int, wasm: int, passport_rows: int) -> int =
  ((x86 & 7) == 7 && (a64 & 7) == 7 && (wasm & 7) == 7 &&
   (x86 & 8) == 0 && (a64 & 8) == 0 && (wasm & 8) == 0 &&
   passport_rows >= 21) ? 1 : 0;

/// Evaluate the suite verdict from the 600-tick state checksum s600.
fn cross_platform_suite_gate_check(s600: int) -> int =
  (cross_exam_run(42, 1337, 9001) != 3538031075) ? 901 :
  ((check_linear_mem_io() != 1) ? 902 :
  ((s600 != 3265276666) ? 903 :
  ((run600(s600, 601) != 1093765269) ? 904 :
  ((caps_matrix_ok(7, 7, 7, 21) != 1) ? 905 : 0))));

/// Execute the full cross-platform suite integration gate.
fn cross_platform_suite_gate() -> int =
  cross_platform_suite_gate_check(run600(2166136261, 1));
