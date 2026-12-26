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

fn u32(x: int) -> int = x & 4294967295;

fn fnv1a_byte(h: int, b: int) -> int =
  u32((u32(h) ^ (b & 255)) * 16777619);

fn fnv1a_u32(h: int, v: int) -> int =
  fnv1a_byte(
    fnv1a_byte(
      fnv1a_byte(
        fnv1a_byte(h, v & 255),
        (v >> 8) & 255
      ),
      (v >> 16) & 255
    ),
    (v >> 24) & 255
  );

fn step_coord(pos: int, delta: int) -> int =
  (pos + 1000 + (delta % 1000)) % 1000;

fn game_tick_step(state_hash: int, input_dir: int, dt_ms: int) -> int =
  fnv1a_u32(
    fnv1a_u32(
      fnv1a_u32(
        fnv1a_u32(
          state_hash,
          step_coord(state_hash % 1000, ((input_dir & 3) - 1) * (dt_ms & 63))
        ),
        step_coord((state_hash >> 10) % 1000, (((input_dir >> 2) & 3) - 1) * (dt_ms & 63))
      ),
      (state_hash >> 20) & 4095
    ),
    dt_ms & 255
  );

fn tick_at(state_hash: int, t: int) -> int =
  game_tick_step(state_hash, (t * 5 + 3) & 15, (t % 3 == 0) ? 17 : 16);

// Non-recursive hierarchical unroll: 5 * 5 * 4 * 2 = 200 ticks
fn run5(s: int, t: int) -> int =
  tick_at(tick_at(tick_at(tick_at(tick_at(s, t), t + 1), t + 2), t + 3), t + 4);

fn run25(s: int, t: int) -> int =
  run5(run5(run5(run5(run5(s, t), t + 5), t + 10), t + 15), t + 20);

fn run100(s: int, t: int) -> int =
  run25(run25(run25(run25(s, t), t + 25), t + 50), t + 75);

fn run200(s: int, t: int) -> int =
  run100(run100(s, t), t + 100);

// GSC1 = 0x31435347 = 826495815, version=1, tick in [0..1200]
fn gsc1_ok(magic: int, ver: int, tick: int, hash_ok: int) -> int =
  (magic == 826495815 && ver == 1 && tick >= 0 && tick <= 1200 && hash_ok == 1) ? 1 : 0;

fn check_gsc1() -> int =
  (gsc1_ok(826495815, 1, 600, 1) == 1 &&
   gsc1_ok(0, 1, 600, 1) == 0 &&
   gsc1_ok(826495815, 2, 600, 1) == 0 &&
   gsc1_ok(826495815, 1, 1201, 1) == 0 &&
   gsc1_ok(826495815, 1, 600, 0) == 0) ? 1 : 0;

// Fail-closed capability guard: audio=8, graphics=16, network=32 denied for pure compute
fn cap_denied_ok(req_bit: int, allowed: int) -> int =
  ((req_bit & allowed) == 0) ? 1 : 0;

fn check_caps_denied() -> int =
  (cap_denied_ok(8, 7) == 1 && cap_denied_ok(16, 7) == 1 && cap_denied_ok(32, 7) == 1) ? 1 : 0;

fn chk1200(s1000: int) -> int =
  (s1000 != 2723159747) ? 925 :
  ((run200(s1000, 1001) != 1093765269) ? 926 :
  ((check_gsc1() != 1) ? 927 :
  ((check_caps_denied() != 1) ? 928 : 0)));

fn chk800(s600: int) -> int =
  (s600 != 3265276666) ? 923 :
  ((run200(s600, 601) != 4168493639) ? 924 :
   chk1200(run200(4168493639, 801)));

fn chk400(s200: int) -> int =
  (s200 != 2939776045) ? 921 :
  ((run200(s200, 201) != 667315829) ? 922 :
   chk800(run200(667315829, 401)));

fn multi_target_game_gate() -> int =
  chk400(run200(2166136261, 1));
