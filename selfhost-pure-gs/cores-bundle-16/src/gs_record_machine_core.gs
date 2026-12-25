fn i32_min() -> int = 0 - 2147483648;
fn i32_max() -> int = 2147483647;
fn safe_max() -> int = 9007199254740991;

fn check_disp_and_patch(sub: int, n: int, base: int, has_idx: int) -> int =
  (sub == 0) ? ((n >= i32_min()) ? ((n <= i32_max()) ? 1 : 0) : 0) :
  (sub == 1) ? ((n >= 0) ? ((n <= i32_max()) ? 1 : 0) : 0) :
  (sub == 2) ? ((n < 0) ? (0 - 1) : ((n > i32_max()) ? (0 - 1) : ((n == 0) ? ((base != 5) ? 0 : 1) : ((n <= 127) ? 1 : 2)))) :
  (sub == 3) ? ((base == 4) ? 1 : ((has_idx != 0) ? 1 : 0)) : (0 - 1);

fn is_int_type(t: int) -> int = (t == 127) ? 1 : ((t == 126) ? 1 : 0);

fn check_type_and_local(sub: int, op: int, t: int, n: int) -> int =
  (sub == 0) ? is_int_type(t) :
  (sub == 1) ? ((is_int_type(t) == 1) ? ((n >= 0) ? ((n <= 1000000) ? 1 : 0) : 0) : 0) :
  (sub == 2) ? ((op == 4) ? ((t == 64) ? 1 : is_int_type(t)) : (((op == 2) ? 1 : ((op == 3) ? 1 : 0)) == 1 ? ((t == 64) ? 1 : 0) : 0)) : (0 - 1);

fn loop_weight(depth: int) -> int =
  (depth < 0) ? (0 - 1) :
  (depth == 0) ? 1 :
  (depth == 1) ? 8 : 64;

fn mem_width(op: int) -> int =
  (op == 45) ? 1 : (op == 58) ? 1 :
  (op == 47) ? 2 : (op == 59) ? 2 :
  (op == 40) ? 4 : (op == 54) ? 4 :
  (op == 41) ? 8 : (op == 55) ? 8 :
  (op == 43) ? 8 : (op == 57) ? 8 : 0;

fn mem_max_align(w: int) -> int =
  (w == 1) ? 0 : (w == 2) ? 1 : (w == 4) ? 2 : (w == 8) ? 3 : (0 - 1);

fn mem_validate(op: int, align: int, off: int, has_adm: int, adm_off: int, adm_b: int) -> int =
  (mem_width(op) == 0) ? 0 :
  ((align < 0) ? (0 - 1) :
  ((align > mem_max_align(mem_width(op))) ? (0 - 1) :
  ((has_adm != 0) ? (((adm_off == off) ? ((adm_b == mem_width(op)) ? 1 : (0 - 2)) : (0 - 2))) : 1)));

fn check_mem_op(sub: int, op: int, align: int, off: int, has_adm: int, adm_off: int, adm_b: int) -> int =
  (sub == 0) ? ((mem_width(op) > 0) ? 1 : 0) :
  (sub == 1) ? mem_width(op) :
  (sub == 2) ? ((mem_width(op) == 0) ? (0 - 1) : ((op >= 54) ? 1 : 0)) :
  (sub == 3) ? mem_max_align(mem_width(op)) :
  (sub == 4) ? mem_validate(op, align, off, has_adm, adm_off, adm_b) : (0 - 1);

fn check_register_abi(reg_alloc: int, exported: int, has_proj: int, argc: int) -> int =
  (reg_alloc != 0) ? ((exported == 0) ? ((has_proj == 0) ? ((argc >= 0) ? ((argc <= 6) ? 1 : 0) : 0) : 0) : 0) : 0;

fn check_call_dep(target: int, fi: int, stack_len: int, argc: int, types_ok: int) -> int =
  (target >= 0) ? ((target < fi) ? ((stack_len >= argc) ? ((types_ok != 0) ? 1 : 0) : 0) : 0) : 0;

fn frame_raw(n_words: int, n_is_odd: int) -> int =
  (n_is_odd != 0) ? (8 * n_words) : (8 * n_words + 8);

fn frame_align_size(n_words: int, n_is_odd: int, entry_ctx: int, has_proj: int, proj_stack: int) -> int =
  (n_words < 0) ? (0 - 1) :
  ((frame_raw(n_words, n_is_odd) > i32_max()) ? (0 - 1) :
  ((has_proj != 0) ?
    ((frame_raw(n_words, n_is_odd) + ((entry_ctx != 0) ? 16 : 0) >= 8 + proj_stack) ?
      (frame_raw(n_words, n_is_odd) + ((entry_ctx != 0) ? 16 : 0)) : (8 + proj_stack)) :
    (frame_raw(n_words, n_is_odd) + ((entry_ctx != 0) ? 16 : 0))));

fn cc_by_idx(idx: int) -> int =
  (idx == 0) ? 148 : (idx == 1) ? 149 : (idx == 2) ? 156 : (idx == 3) ? 146 :
  (idx == 4) ? 159 : (idx == 5) ? 151 : (idx == 6) ? 158 : (idx == 7) ? 150 :
  (idx == 8) ? 157 : (idx == 9) ? 147 : (0 - 1);

fn check_compare_cc(sub: int, op: int) -> int =
  (sub == 0) ? ((op >= 70) ? ((op <= 79) ? cc_by_idx(op - 70) : ((op >= 81) ? ((op <= 90) ? cc_by_idx(op - 81) : (0 - 1)) : (0 - 1))) : (0 - 1)) :
  (sub == 1) ? ((op >= 70) ? ((op <= 79) ? 32 : ((op >= 81) ? ((op <= 90) ? 64 : 0) : 0)) : 0) : (0 - 1);

fn check_shift_and_alu_op(sub: int, op: int) -> int =
  (sub == 0) ? ((op == 115) ? 1 : (op == 116) ? 1 : (op == 118) ? 1 : (op == 119) ? 1 : (op == 120) ? 1 : 0) :
  (sub == 1) ? ((op == 106) ? 1 : (op == 107) ? 1 : (op == 108) ? 1 : (op == 113) ? 1 : (op == 114) ? 1 : (op == 124) ? 1 : (op == 125) ? 1 : (op == 126) ? 1 : 0) :
  (sub == 2) ? ((op == 109) ? 1 : (op == 111) ? 1 : (op == 127) ? 1 : (op == 129) ? 1 : 0) :
  (sub == 3) ? ((op == 131) ? 1 : (op == 132) ? 1 : (op == 134) ? 1 : (op == 136) ? 1 : (op == 137) ? 1 : 0) :
  (sub == 4) ? ((op >= 194) ? ((op <= 199) ? 1 : 0) : 0) : (0 - 1);

fn check_safe_f64(val: int) -> int =
  (val >= 0) ? ((val <= safe_max()) ? 1 : 0) : 0;

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  (a0 == 0) ? check_disp_and_patch(a1, a2, a3, a4) :
  (a0 == 1) ? check_type_and_local(a1, a2, a3, a4) :
  (a0 == 2) ? loop_weight(a2) :
  (a0 == 3) ? check_mem_op(a1, a2, a3, a4, a5, a6, a7) :
  (a0 == 4) ? check_register_abi(a2, a3, a4, a5) :
  (a0 == 5) ? check_call_dep(a2, a3, a4, a5, a6) :
  (a0 == 6) ? frame_align_size(a2, a3, a4, a5, a6) :
  (a0 == 7) ? check_compare_cc(a1, a2) :
  (a0 == 8) ? check_shift_and_alu_op(a1, a2) :
  (a0 == 9) ? check_safe_f64(a2) : (0 - 1);
