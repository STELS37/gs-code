fn arg_type_ok(pt: int, vk: int, dense_own: int) -> int =
  pt == 0 ? (vk == 0 ? 1 : 0)
  : pt == 1 ? (vk == 1 ? 1 : 0)
  : pt == 2 ? (vk == 2 ? 1 : 0)
  : pt == 3 ? (vk == 3 && dense_own == 1 ? 1 : 0)
  : pt == 4 ? (vk == 4 ? 1 : 0)
  : 0;

fn arity_ok(in_len: int, exp_len: int) -> int = in_len == exp_len ? 1 : 0;

fn record_ok(non_null: int, not_arr: int, proto_ok: int, own_val: int) -> int =
  non_null == 1 && not_arr == 1 && proto_ok == 1 && own_val == 1 ? 1 : 0;

fn diff_status(obs_passed: int, obs_total: int) -> int =
  obs_total > 0 && obs_passed == obs_total ? 0 : 1;

fn overall_status(diff_failed: int, proof_failed: int) -> int =
  diff_failed == 1 || proof_failed == 1 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? arg_type_ok(a, b, c)
  : mode == 2 ? arity_ok(a, b)
  : mode == 3 ? record_ok(a, b, c, d)
  : mode == 4 ? diff_status(a, b)
  : mode == 5 ? overall_status(a, b)
  : mode == 6 ? (
      arity_ok(a, b) == 0 ? 201
      : arg_type_ok(c, d, e) == 0 ? 202
      : diff_status(f, g) == 1 ? 203
      : 0
    )
  : mode == 7 ? (
      arity_ok(a, b) == 1 && record_ok(c, d, e, f) == 1 && overall_status(g, 0) == 0 ? 1 : 0
    )
  : 999999;
