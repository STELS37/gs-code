// Pure-GS event-directed affine recurrence flip & decision-graph core
// Extracted from gs-code/src/native-recurrence-event.mjs (16,623 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//
// Modes:
//   0: re_classify_cmp(op_id)              op: 0=lt,1=lte,2=gt,3=gte,4=eq,5=ne -> kind*4+rev*2+comp
//   1: re_eval_atom_const(kind, v, comp)   kind 0=lt,1=eq; ((lt?v<0:v==0) != comp)
//   2: re_eval_guard_truth(truth, comp)    (truth != 0) != (comp != 0) ? 1 : 0
//   3: re_affine_flip_sign(kind, v, d)     1 if flip possible with non-zero drift d else 0
//   4: re_node_budget_ok(nodes, depth)     1 if nodes < 256 and depth < 128 else 0
//   5: re_simplify_if(c, t, e)             c != 0 ? t : e
//   6: re_simplify_bool_bin(is_and, a, b)  is_and ? (a && b) : (a || b)
//   7: re_simplify_bool_eq(is_eq, a, b)    ((a!=0) == (b!=0)) == (is_eq!=0) ? 1 : 0
//   8: re_affine_project(v, d, k)          v + k * d
//   9: re_verify_eq_flip(v, d, k)          1 if k > 0 and v + k * d == 0 else 0
//  10: re_reduce_branch(yes, no)           1 if yes == no else 0

fn re_classify_cmp(op_id: int) -> int =
  (op_id == 0) ? 0 :
  (op_id == 1) ? 3 :
  (op_id == 2) ? 2 :
  (op_id == 3) ? 1 :
  (op_id == 4) ? 4 :
  (op_id == 5) ? 5 : (0 - 1);

fn re_eval_atom_const(kind: int, v: int, comp: int) -> int =
  (kind == 0) ?
    (((v < 0) ? 1 : 0) != ((comp != 0) ? 1 : 0) ? 1 : 0) :
    (((v == 0) ? 1 : 0) != ((comp != 0) ? 1 : 0) ? 1 : 0);

fn re_eval_guard_truth(truth: int, comp: int) -> int =
  (((truth != 0) ? 1 : 0) != ((comp != 0) ? 1 : 0)) ? 1 : 0;

fn re_affine_flip_sign(kind: int, v: int, d: int) -> int =
  (d == 0) ? 0 :
  (kind == 0) ?
    ((v < 0) ? ((d > 0) ? 1 : 0) : ((d < 0) ? 1 : 0)) :
    ((v == 0) ? 1 : ((v > 0) ? ((d < 0) ? 1 : 0) : ((d > 0) ? 1 : 0)));

fn re_node_budget_ok(nodes: int, depth: int) -> int =
  (nodes < 256) ? ((depth < 128) ? 1 : 0) : 0;

fn re_simplify_if(c: int, t: int, e: int) -> int =
  (c != 0) ? t : e;

fn re_simplify_bool_bin(is_and: int, a: int, b: int) -> int =
  (is_and != 0) ?
    ((a != 0) ? ((b != 0) ? 1 : 0) : 0) :
    ((a != 0) ? 1 : ((b != 0) ? 1 : 0));

fn re_simplify_bool_eq(is_eq: int, a: int, b: int) -> int =
  ((((a != 0) ? 1 : 0) == ((b != 0) ? 1 : 0)) ? 1 : 0) == ((is_eq != 0) ? 1 : 0) ? 1 : 0;

fn re_affine_project(v: int, d: int, k: int) -> int =
  v + (k * d);

fn re_verify_eq_flip(v: int, d: int, k: int) -> int =
  (k <= 0) ? 0 :
  ((v + (k * d)) == 0) ? 1 : 0;

fn re_reduce_branch(yes: int, no: int) -> int =
  (yes == no) ? 1 : 0;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? re_classify_cmp(s1) :
  (mode == 1) ? re_eval_atom_const(s1, s2, s3) :
  (mode == 2) ? re_eval_guard_truth(s1, s2) :
  (mode == 3) ? re_affine_flip_sign(s1, s2, s3) :
  (mode == 4) ? re_node_budget_ok(s1, s2) :
  (mode == 5) ? re_simplify_if(s1, s2, s3) :
  (mode == 6) ? re_simplify_bool_bin(s1, s2, s3) :
  (mode == 7) ? re_simplify_bool_eq(s1, s2, s3) :
  (mode == 8) ? re_affine_project(s1, s2, s3) :
  (mode == 9) ? re_verify_eq_flip(s1, s2, s3) :
  (mode == 10) ? re_reduce_branch(s1, s2) : (0 - 1);
