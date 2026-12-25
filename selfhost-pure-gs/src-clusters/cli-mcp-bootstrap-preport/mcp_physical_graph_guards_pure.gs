// Pure-GS zero-libc port of src/mcp-stdio.mjs physicalOperationGraph guards (W68).
// Mirrors lines 1595-1625.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: step_kind(op_code) -> 1 let, 2 load, 3 store, 0 invalid
//   mode=2: is_effect_op(op_code) -> 1 if load(2)/store(3), 0 else
//   mode=3: needs_pointer_input(addr_is_num) -> 0 if numeric, 1 else
//   mode=4: input_count(op_code, addr_is_num) -> load: 0/1, store: 1/2, else 0
//   mode=5: should_keep_node(in_needed, is_effect) -> 1 keep, 0 drop
//   mode=6: intern_hit(is_var, in_seen, in_intern) -> 0 var, 1 seen, 2 intern, 3 alloc

fn step_kind(op_code:int) -> int =
  (op_code == 1 || op_code == 2 || op_code == 3) ? op_code : 0;

fn is_effect_op(op_code:int) -> int =
  (op_code == 2 || op_code == 3) ? 1 : 0;

fn needs_pointer_input(addr_is_num:int) -> int =
  addr_is_num != 0 ? 0 : 1;

fn input_count(op_code:int, addr_is_num:int) -> int =
  op_code == 2 ? needs_pointer_input(addr_is_num) :
  (op_code == 3 ? (1 + needs_pointer_input(addr_is_num)) : 0);

fn should_keep_node(in_needed:int, is_effect:int) -> int =
  (in_needed != 0 || is_effect != 0) ? 1 : 0;

fn intern_hit(is_var:int, in_seen:int, in_intern:int) -> int =
  is_var != 0 ? 0 :
  (in_seen != 0 ? 1 :
  (in_intern != 0 ? 2 : 3));

fn selftest() -> int =
  step_kind(1) != 1 ? 1 :
  (step_kind(3) != 3 ? 2 :
  (step_kind(9) != 0 ? 3 :
  (is_effect_op(1) != 0 ? 4 :
  (is_effect_op(2) != 1 ? 5 :
  (needs_pointer_input(1) != 0 ? 6 :
  (needs_pointer_input(0) != 1 ? 7 :
  (input_count(2, 0) != 1 ? 8 :
  (input_count(3, 1) != 1 ? 9 :
  (input_count(3, 0) != 2 ? 10 :
  (should_keep_node(0, 1) != 1 ? 11 :
  (intern_hit(0, 0, 1) != 2 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? step_kind(a) :
  (mode == 2 ? is_effect_op(a) :
  (mode == 3 ? needs_pointer_input(a) :
  (mode == 4 ? input_count(a, b) :
  (mode == 5 ? should_keep_node(a, b) :
  (mode == 6 ? intern_hit(a, b, c) : -99))))));
