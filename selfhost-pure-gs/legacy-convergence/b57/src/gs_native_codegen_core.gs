// Pure-GS deterministic core for src/native-codegen.mjs
// Batch 57 (legacy-convergence/b57)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn default_max_work() -> int = 20000;
fn comparison_op_count() -> int = 6;
fn ring_op_count() -> int = 14;

// op_kind: 0=add, 1=sub, 2=neg, 3=mul
fn arithmetic_weight(op_kind:int) -> int =
  op_kind == 0 ? 1 :
  op_kind == 1 ? 1 :
  op_kind == 2 ? 1 :
  op_kind == 3 ? 3 :
  0 - 1;

fn is_within_work_budget(work:int, max_work:int) -> int =
  (work >= 0 && max_work > 0 && work <= max_work) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5702 :
  s0 == 1 ? default_max_work() :
  s0 == 2 ? comparison_op_count() :
  s0 == 3 ? ring_op_count() :
  s0 == 4 ? arithmetic_weight(s1) :
  s0 == 5 ? is_within_work_budget(s1, s2) :
  0 - 1;
