// Pure-GS zero-libc port of src/cli.mjs evalConstExpr (W60).
// Mirrors lines 1163-1201 (unary/binary const folding, div/mod & shift bounds).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: eval_unary_int(op, val) -> op=1 (-val), op=2 (+val), else -999
//   mode=2: eval_unary_bool(val) -> !val (1 or 0)
//   mode=3: eval_bin_add_sub_mul(op, x, y) -> 1:+, 2:-, 3:*, else -999
//   mode=4: eval_bin_div_mod(op, x, y) -> 4:/, 5:% (0-div -> -999)
//   mode=5: shift_exponent_ok(b) -> 1 if 0 <= b <= 1024 else 0
//   mode=6: number_node_ok(safe_int, is_safe_integer) -> 1 ok, 0 reject
//   mode=7: unwrap_const_kind(kind_code) -> 1 if paren(1)/as(2)/satisfies(3), 0 else

fn eval_unary_int(op:int, val:int) -> int =
  op == 1 ? (0 - val) : (op == 2 ? val : -999);

fn eval_unary_bool(val:int) -> int = val == 0 ? 1 : 0;

fn eval_bin_add_sub_mul(op:int, x:int, y:int) -> int =
  op == 1 ? (x + y) : (op == 2 ? (x - y) : (op == 3 ? (x * y) : -999));

fn eval_bin_div_mod(op:int, x:int, y:int) -> int =
  y == 0 ? -999 : (op == 4 ? (x / y) : (op == 5 ? (x % y) : -999));

fn shift_exponent_ok(b:int) -> int =
  (b >= 0 && b <= 1024) ? 1 : 0;

fn number_node_ok(safe_int:int, is_safe_integer:int) -> int =
  (safe_int != 0 && is_safe_integer != 0) ? 1 : 0;

fn unwrap_const_kind(kind_code:int) -> int =
  (kind_code == 1 || kind_code == 2 || kind_code == 3) ? 1 : 0;

fn selftest() -> int =
  eval_unary_int(1, 42) != -42 ? 1 :
  (eval_unary_int(2, 42) != 42 ? 2 :
  (eval_unary_bool(0) != 1 ? 3 :
  (eval_unary_bool(5) != 0 ? 4 :
  (eval_bin_add_sub_mul(1, 10, 7) != 17 ? 5 :
  (eval_bin_add_sub_mul(2, 10, 7) != 3 ? 6 :
  (eval_bin_add_sub_mul(3, 6, 7) != 42 ? 7 :
  (eval_bin_div_mod(4, 20, 6) != 3 ? 8 :
  (eval_bin_div_mod(5, 20, 6) != 2 ? 9 :
  (eval_bin_div_mod(4, 20, 0) != -999 ? 10 :
  (shift_exponent_ok(1024) != 1 ? 11 :
  (shift_exponent_ok(1025) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? eval_unary_int(a, b) :
  (mode == 2 ? eval_unary_bool(a) :
  (mode == 3 ? eval_bin_add_sub_mul(a, b, c) :
  (mode == 4 ? eval_bin_div_mod(a, b, c) :
  (mode == 5 ? shift_exponent_ok(a) :
  (mode == 6 ? number_node_ok(a, b) :
  (mode == 7 ? unwrap_const_kind(a) : -99)))))));
