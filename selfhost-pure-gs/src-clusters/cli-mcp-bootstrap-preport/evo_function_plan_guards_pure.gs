// Pure-GS extraction: src/evolution.mjs:6846-6945 (functionPlan + nativeProgramArithmeticPlans guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn visit_disp(is_reg: int, has_res: int, cls: int) -> int =
  is_reg == 1 ? 1 : ((has_res == 1 && cls == 1) ? 2 : 3);

fn refine_inl(has_model: int, has_plan: int) -> int =
  (has_model == 1 && has_plan == 1) ? 1 : 0;

fn sum_hit(has_old: int, old_len: int, cur_len: int, all_eq: int) -> int =
  (has_old == 1 && old_len == cur_len && all_eq == 1) ? 1 : 0;

fn fn_total(res_int: int, req_len: int, p_int: int, body_cls: int) -> int =
  (res_int == 1 && req_len == 0 && p_int == 1 && body_cls == 1) ? 1 : 0;

fn prep_step(has_g: int, call_sz: int, ready: int) -> int =
  has_g == 1 ? 0 : (call_sz == 0 ? 1 : (ready == 0 ? 2 : 3));

fn cls_total(is_reg: int, is_int: int, is_op: int, is_call: int, c_ok: int, a_ok: int) -> int =
  is_reg == 1 ? 1 : ((is_int == 1 && (is_op == 1 || (is_call == 1 && c_ok == 1)) && a_ok == 1) ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? visit_disp(a, b, c) :
  op == 1 ? refine_inl(a, b) :
  op == 2 ? sum_hit(a, b, c, d) :
  op == 3 ? fn_total(a, b, c, d) :
  op == 4 ? prep_step(a, b, c) :
  op == 5 ? cls_total(a, b, c, d, e, f) :
  99;
