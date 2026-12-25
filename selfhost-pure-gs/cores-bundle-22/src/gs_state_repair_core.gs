// Pure-GS Weakest-Precondition (WP) guard synthesis & algebraic simplification core
// Extracted from gs-code/src/native-state-repair.mjs (18,860 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//
// Modes:
//   0: eval_cmp(op, lv, rv)                 op: 0=eq, 1=ne, 2=lt, 3=le, 4=gt, 5=ge
//   1: flip_cmp(op)                         FLIP_CMP_OP mapping (invalid -> 99)
//   2: simplify_arith_lit(op, a, b)         op: 0=add, 1=sub, 2=mul, 3=neg(a)
//   3: simplify_bool_lit(op, a, b, e)       op: 0=not(a), 1=and(a,b), 2=or(a,b), 3=if(a,b,e)
//   4: wp_reassoc_add_sub(kind, x, c1, c2)  0:(x+c1)+c2, 1:(x-c1)+c2, 2:(x-c1)-c2, 3:(x+c1)-c2
//   5: wp_cmp_rhs_norm(op, kind, x, c1, rv) 0:(x-c1)op rv, 1:(x+c1)op rv, 2:(x-c1)op 0
//   6: wp_cmp_reflexive(op)                 A op A -> 1 for eq/le/ge, 0 for ne/lt/gt
//   7: wp_split_if_guard(c, t, e)           (!c || t) && (c || e)
//   8: wp_prune_covered(kept, req)          1 iff every bit of req (4-bit) is set in kept
//   9: wp_neg_cmp_eval(op, a, b)            eval_cmp(flip_cmp(op), a, b)

fn sr_eval_cmp(op: int, lv: int, rv: int) -> int =
  (op == 0) ? ((lv == rv) ? 1 : 0) :
  (op == 1) ? ((lv != rv) ? 1 : 0) :
  (op == 2) ? ((lv < rv) ? 1 : 0) :
  (op == 3) ? ((lv <= rv) ? 1 : 0) :
  (op == 4) ? ((lv > rv) ? 1 : 0) :
  (op == 5) ? ((lv >= rv) ? 1 : 0) : 0;

fn sr_flip_cmp(op: int) -> int =
  (op == 0) ? 1 :
  (op == 1) ? 0 :
  (op == 2) ? 5 :
  (op == 3) ? 4 :
  (op == 4) ? 3 :
  (op == 5) ? 2 : 99;

fn sr_arith_lit(op: int, a: int, b: int) -> int =
  (op == 0) ? (a + b) :
  (op == 1) ? (a - b) :
  (op == 2) ? (a * b) :
  (op == 3) ? (0 - a) : 0;

fn sr_to_bool(x: int) -> int =
  (x != 0) ? 1 : 0;

fn sr_and(a: int, b: int) -> int =
  (a != 0) ? ((b != 0) ? 1 : 0) : 0;

fn sr_or(a: int, b: int) -> int =
  (a != 0) ? 1 : ((b != 0) ? 1 : 0);

fn sr_bool_lit(op: int, a: int, b: int, e: int) -> int =
  (op == 0) ? ((a == 0) ? 1 : 0) :
  (op == 1) ? sr_and(a, b) :
  (op == 2) ? sr_or(a, b) :
  (op == 3) ? ((a != 0) ? sr_to_bool(b) : sr_to_bool(e)) : 0;

fn sr_reassoc(kind: int, x: int, c1: int, c2: int) -> int =
  (kind == 0) ? (x + (c1 + c2)) :
  (kind == 1) ? (x + (c2 - c1)) :
  (kind == 2) ? (x - (c1 + c2)) :
  (kind == 3) ? (x + (c1 - c2)) : x;

fn sr_cmp_norm(op: int, kind: int, x: int, c1: int, rv: int) -> int =
  (kind == 0) ? sr_eval_cmp(op, x, rv + c1) :
  (kind == 1) ? sr_eval_cmp(op, x, rv - c1) :
  (kind == 2) ? sr_eval_cmp(op, x, c1) : 0;

fn sr_cmp_reflexive(op: int) -> int =
  (op == 0) ? 1 : (op == 3) ? 1 : (op == 5) ? 1 : 0;

fn sr_split_if_guard(c: int, t: int, e: int) -> int =
  sr_and(sr_or((c == 0) ? 1 : 0, t), sr_or(c, e));

fn sr_b3(v: int) -> int = (v >= 8) ? 1 : 0;
fn sr_r3(v: int) -> int = (v >= 8) ? (v - 8) : v;
fn sr_b2(v: int) -> int = (sr_r3(v) >= 4) ? 1 : 0;
fn sr_r2(v: int) -> int = (sr_r3(v) >= 4) ? (sr_r3(v) - 4) : sr_r3(v);
fn sr_b1(v: int) -> int = (sr_r2(v) >= 2) ? 1 : 0;
fn sr_b0(v: int) -> int = (sr_r2(v) >= 2) ? (sr_r2(v) - 2) : sr_r2(v);

fn sr_bit_ok(kb: int, rb: int) -> int =
  (rb == 0) ? 1 : ((kb != 0) ? 1 : 0);

fn sr_prune_covered(kept: int, req: int) -> int =
  sr_and(
    sr_and(sr_bit_ok(sr_b0(kept), sr_b0(req)), sr_bit_ok(sr_b1(kept), sr_b1(req))),
    sr_and(sr_bit_ok(sr_b2(kept), sr_b2(req)), sr_bit_ok(sr_b3(kept), sr_b3(req)))
  );

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? sr_eval_cmp(s1, s2, s3) :
  (mode == 1) ? sr_flip_cmp(s1) :
  (mode == 2) ? sr_arith_lit(s1, s2, s3) :
  (mode == 3) ? sr_bool_lit(s1, s2, s3, s4) :
  (mode == 4) ? sr_reassoc(s1, s2, s3, s4) :
  (mode == 5) ? sr_cmp_norm(s1, s2, s3, s4, s5) :
  (mode == 6) ? sr_cmp_reflexive(s1) :
  (mode == 7) ? sr_split_if_guard(s1, s2, s3) :
  (mode == 8) ? sr_prune_covered(s1, s2) :
  (mode == 9) ? sr_eval_cmp(sr_flip_cmp(s1), s2, s3) : (0 - 1);
