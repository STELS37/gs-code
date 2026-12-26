fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn thumb_stream_valid(byte_len: int) -> int =
  (byte_len > 0 && (byte_len % 2 == 0) && byte_len <= 65536) ? 1 : 0;

fn thumb_bx_lr_valid(guard_prefix: int, has_obs_reg: int, at_end: int) -> int =
  (is_bool(guard_prefix) == 0 || is_bool(has_obs_reg) == 0 || is_bool(at_end) == 0) ? 0 :
  (guard_prefix == 0 && has_obs_reg == 0 && at_end == 1) ? 1 : 0;

fn thumb_phys_addr_ok(base_is_lit: int, base_val: int, imm12: int) -> int =
  (is_bool(base_is_lit) == 0 || base_val < 0 || imm12 < 0 || imm12 > 4095) ? 0 :
  (base_is_lit == 1 && (base_val + imm12) <= 4294967295) ? 1 : 0;

fn thumb_halfword_class(h: int) -> int =
  (h < 0 || h > 65535) ? 0 :
  (h == 18288) ? 1 :
  (h >= 45184 && h <= 45311) ? 2 :
  (h >= 45056 && h <= 45183) ? 3 :
  (h >= 36864 && h <= 40959) ? 4 :
  (h >= 8192 && h <= 10239) ? 5 :
  (h >= 17920 && h <= 18175) ? 6 :
  (h >= 16960 && h <= 17023) ? 7 :
  (h >= 17216 && h <= 17279) ? 8 : 0;

fn thumb_movw_movt_ok(l_bit15_set: int, is_movt: int, prev_is_lit: int) -> int =
  (is_bool(l_bit15_set) == 0 || is_bool(is_movt) == 0 || is_bool(prev_is_lit) == 0) ? 0 :
  (l_bit15_set == 1) ? 0 :
  (is_movt == 1 && prev_is_lit == 0) ? 0 : 1;

fn thumb_mul_wide_ok(mask_eq: int) -> int =
  (mask_eq == 1) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25802) ? (
    (op == 0) ? thumb_stream_valid(a1) :
    (op == 1) ? thumb_bx_lr_valid(a1, a2, a3) :
    (op == 2) ? thumb_phys_addr_ok(a1, a2, a3) :
    (op == 3) ? thumb_halfword_class(a1) :
    (op == 4) ? thumb_movw_movt_ok(a1, a2, a3) :
    (op == 5) ? thumb_mul_wide_ok(a1) : 0
  ) : 0;
