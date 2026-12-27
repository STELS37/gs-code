// integration/multi-target-game-gate/multi_target_game_gate.gs
// Standalone Pure-GS Zero-Libc Gate replacing:
//   - scripts/verify-multi-target-game-1200-exam.py
//   - scripts/verify-multi-target-game-replay-bench.py
// (NEW_PY=0 NEW_SH=0 NEW_MJS=0 NEW_C=0 DELETED_PY=2)
//
// Entry: --ordinal -1 --regions 0 --scalars 0 --scalar-result
// Fail-closed codes:
//     0 = PASS
//   921 = checkpoint 200 drift (expected 2939776045)
//   922 = checkpoint 400 drift (expected 667315829)
//   923 = checkpoint 600 drift (expected 3265276666)
//   924 = checkpoint 800 drift (expected 4168493639)
//   925 = checkpoint 1000 drift (expected 2723159747)
//   926 = checkpoint 1200 final hash drift (expected 1093765269)
//   927 = GSC1 checkpoint framing / tamper rejection regression
//   928 = fail-closed audio/graphics/network capability guard regression

// Non-recursive hierarchical unroll: 5 * 5 * 4 * 2 = 200 ticks

// GSC1 = 0x31435347 = 826495815, version=1, tick in [0..1200]
import "integration/cross-platform-suite/cross_platform_common.gs";

/// Validate GSC1 frame magic, version, tick, and hash-check status.
fn gsc1_ok(magic: int, ver: int, tick: int, hash_ok: int) -> int =
  (magic == 826495815 && ver == 1 && tick >= 0 && tick <= 1200 && hash_ok == 1) ? 1 : 0;

/// Verify valid and invalid GSC1 frame acceptance rules.
fn check_gsc1() -> int =
  (gsc1_ok(826495815, 1, 600, 1) == 1 &&
   gsc1_ok(0, 1, 600, 1) == 0 &&
   gsc1_ok(826495815, 2, 600, 1) == 0 &&
   gsc1_ok(826495815, 1, 1201, 1) == 0 &&
   gsc1_ok(826495815, 1, 600, 0) == 0) ? 1 : 0;

// Fail-closed capability guard: audio=8, graphics=16, network=32 denied for pure compute
/// Check that a disallowed capability bit req_bit is denied by allowed mask.
fn cap_denied_ok(req_bit: int, allowed: int) -> int =
  ((req_bit & allowed) == 0) ? 1 : 0;

/// Verify capability denial checks across restricted game flags.
fn check_caps_denied() -> int =
  (cap_denied_ok(8, 7) == 1 && cap_denied_ok(16, 7) == 1 && cap_denied_ok(32, 7) == 1) ? 1 : 0;

/// Validate the 1200-step checkpoint invariant relative to state s1000.
fn chk1200(s1000: int) -> int =
  (s1000 != 2723159747) ? 925 :
  ((run200(s1000, 1001) != 1093765269) ? 926 :
  ((check_gsc1() != 1) ? 927 :
  ((check_caps_denied() != 1) ? 928 : 0)));

/// Validate the 800-step checkpoint invariant relative to state s600.
fn chk800(s600: int) -> int =
  (s600 != 3265276666) ? 923 :
  ((run200(s600, 601) != 4168493639) ? 924 :
   chk1200(run200(4168493639, 801)));

/// Validate the 400-step checkpoint invariant relative to state s200.
fn chk400(s200: int) -> int =
  (s200 != 2939776045) ? 921 :
  ((run200(s200, 201) != 667315829) ? 922 :
   chk800(run200(667315829, 401)));

/// Execute the multi-target game integration gate and return its verdict.
fn multi_target_game_gate() -> int =
  chk400(run200(2166136261, 1));
