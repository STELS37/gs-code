// Pure-GS port of src/evolution.mjs:19446-19545 (W250)
// Lifted binomial recurrence helpers & VEX3/EVEX512 lane encoding guards

fn initial_obs_mode(has_obs: int, idx: int, width: int) -> int =
  has_obs != 0 ? 1 :
  idx < width ? 2 :
  idx == width ? 3 :
  4;

fn choose_const_small(n: int, k: int) -> int =
  k == 0 ? 1 :
  k > 4 ? 9201 :
  n < k ? 9201 :
  k == 1 ? n :
  k == 2 ? (n * (n - 1)) / 2 :
  k == 3 ? (n * (n - 1) * (n - 2)) / 6 :
  (n * (n - 1) * (n - 2) * (n - 3)) / 24;

fn choose_dispatch(is_const: int, k: int, has_moment: int) -> int =
  is_const != 0 ? 1 :
  k == 1 ? 2 :
  has_moment != 0 ? 3 :
  9301;

fn vex_prefix_mode(lanes: int, has_override: int, len_ov: int) -> int =
  (has_override != 0 ? len_ov : (lanes == 16 ? 2 : 1)) == 2 ? 2 : 1;

fn shift_enc_params(lanes: int, is_right: int, wide: int) -> int =
  ((wide != 0 && lanes == 16) ? 1 : 0) * 100 + (is_right != 0 ? 2 : 6) * 10 + (wide != 0 ? 1 : 0);

fn load_store_mode(lanes: int, masked: int) -> int =
  (masked != 0 && lanes == 8) ? 1 :
  masked != 0 ? 2 :
  3;

fn ramp_modrm_byte(d: int) -> int =
  ((d & 7) << 3) | 5;

fn compare_enc_mode(lanes: int) -> int =
  lanes == 8 ? 1 : 2;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? initial_obs_mode(a1, a2, a3) :
  op == 2 ? choose_const_small(a1, a2) :
  op == 3 ? choose_dispatch(a1, a2, a3) :
  op == 4 ? vex_prefix_mode(a1, a2, a3) :
  op == 5 ? shift_enc_params(a1, a2, a3) :
  op == 6 ? load_store_mode(a1, a2) :
  op == 7 ? ramp_modrm_byte(a1) :
  op == 8 ? compare_enc_mode(a1) :
  9999;
