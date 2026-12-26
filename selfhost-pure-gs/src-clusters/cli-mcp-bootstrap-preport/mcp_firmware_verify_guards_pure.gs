fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn firmware_image_shape_ok(img_len: int, vec_bytes: int, inv_len: int, has_kernels: int, is_bool_exit: int) -> int =
  (img_len < 0 || vec_bytes < 0 || inv_len < 0 || is_bool(has_kernels) == 0 || is_bool(is_bool_exit) == 0) ? 0 :
  (img_len > vec_bytes && (img_len % 2 == 0) && inv_len > 0 && has_kernels == 1 && is_bool_exit == 1) ? 1 : 0;

fn firmware_result_stack_ok(res_base: int, inv_len: int, test_exit: int, stack_top: int, stack_bytes: int) -> int =
  (res_base < 0 || inv_len < 0 || is_bool(test_exit) == 0 || stack_top < 0 || stack_bytes < 0) ? 0 :
  (stack_bytes > stack_top) ? 0 :
  ((res_base + inv_len * 4 + test_exit * 8) <= (stack_top - stack_bytes)) ? 1 : 0;

fn firmware_reset_vector_ok(v0: int, v4: int, stack_top: int, vec_bytes: int) -> int =
  (v0 < 0 || v4 < 0 || stack_top < 0 || vec_bytes < 0 || (vec_bytes % 2) != 0) ? 0 :
  (v0 == stack_top && v4 == (vec_bytes + 1)) ? 1 : 0;

fn firmware_kernel_layout_ok(offset: int, bytes: int, vec_bytes: int, img_len: int, valid_interp: int) -> int =
  (offset < 0 || bytes <= 0 || vec_bytes < 0 || img_len < 0 || is_bool(valid_interp) == 0) ? 0 :
  (offset >= vec_bytes && (offset % 2 == 0) && (bytes % 2 == 0) && (offset + bytes) <= img_len && valid_interp == 1) ? 1 : 0;

fn firmware_call_target_ok(target: int, vec_bytes: int, img_len: int) -> int =
  (target < 0 || vec_bytes < 0 || img_len < 0) ? 0 :
  (target >= vec_bytes && target < img_len) ? 1 : 0;

fn firmware_uart_poll_ok(branch_ok: int, loops_to_start: int) -> int =
  (is_bool(branch_ok) == 0 || is_bool(loops_to_start) == 0) ? 0 :
  (branch_ok == 1 && loops_to_start == 1) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26002) ? (
    (op == 0) ? firmware_image_shape_ok(a1, a2, a3, a4, a5) :
    (op == 1) ? firmware_result_stack_ok(a1, a2, a3, a4, a5) :
    (op == 2) ? firmware_reset_vector_ok(a1, a2, a3, a4) :
    (op == 3) ? firmware_kernel_layout_ok(a1, a2, a3, a4, a5) :
    (op == 4) ? firmware_call_target_ok(a1, a2, a3) :
    (op == 5) ? firmware_uart_poll_ok(a1, a2) : 0
  ) : 0;
