fn thumb_is_low_reg(r: int) -> int =
  r < 8 ? 1 : 0;

fn thumb_reloc_ok(is_int: int, delta_even: int, delta_in_range: int) -> int =
  (is_int == 1 && delta_even == 1 && delta_in_range == 1) ? 1 : 0;

fn thumb_image_bytes(vector_bytes: int, half_len: int) -> int =
  vector_bytes + half_len * 2;

fn thumb_const_wide(r: int, val: int) -> int =
  (r < 8 && val <= 255) ? 1 : (val <= 65535 ? 2 : 4);

fn thumb_imm_delta_ok(delta_mag: int) -> int =
  delta_mag <= 255 ? 1 : 0;

fn thumb_arith_form(has_shift: int, has_delta: int, dst: int, ra: int, abs_delta: int) -> int =
  has_shift != 0 ? ((dst < 8 && ra < 8) ? 1 : 2) :
  has_delta != 0 ? ((dst < 8 && ra < 8 && abs_delta <= 7) ? 3 : ((dst < 8 && ra < 8) ? 4 : 5)) :
  0;

fn thumb_stack_access_wide(r: int, offset: int) -> int =
  (r < 8 && offset <= 1020) ? 0 : 1;

fn thumb_frame_chunk(remaining: int) -> int =
  remaining <= 504 ? remaining : 504;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32202 :
  op == 1 ? thumb_is_low_reg(a) :
  op == 2 ? thumb_reloc_ok(a, b, c) :
  op == 3 ? thumb_image_bytes(a, b) :
  op == 4 ? thumb_const_wide(a, b) :
  op == 5 ? thumb_imm_delta_ok(a) :
  op == 6 ? thumb_arith_form(a, b, c, d, e) :
  op == 7 ? thumb_stack_access_wide(a, b) :
  op == 8 ? thumb_frame_chunk(a) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
