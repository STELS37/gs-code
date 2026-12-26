// Pure-GS port of src/mcp-stdio.mjs:10886-10985 (W242)
// exactRange, decodeNativeMachine entry validation, register & regionLoad guards
fn pointer_as_scalar_ok(is_var: int, in_by_name: int) -> int =
  (is_var == 0 || in_by_name != 0) ? 1 : 0;

fn exact_range_stage(iv_fit: int, plan_fit: int, proof_proven: int, receipt_ver: int, claim_proven: int) -> int =
  iv_fit != 0 ? 1 :
  (plan_fit != 0 ? 2 :
  (proof_proven == 0 ? 0 :
  ((receipt_ver != 0 && claim_proven != 0) ? 3 : 0)));

fn scalar_ctrl_ok(has_sc: int, width: int, physical: int, guard_pfx: int, has_obs: int, res_len: int, uninit_len: int) -> int =
  has_sc == 0 ? 1 :
  ((width == 64 && physical == 0 && guard_pfx == 0 && has_obs == 0 && res_len == 0 && uninit_len == 0) ? 1 : 0);

fn region_access_ok(has_ra: int, has_sc: int, has_read_fn: int) -> int =
  has_ra == 0 ? 1 : ((has_sc != 0 && has_read_fn != 0) ? 1 : 0);

fn physical_word_ok(physical: int, width: int, is_unsigned: int) -> int =
  physical == 0 ? 1 : ((width == 32 && is_unsigned != 0) ? 1 : 0);

fn repr_ok(width: int, is_signed: int, is_unsigned: int) -> int =
  ((width == 32 || width == 64) && (is_signed != 0 || is_unsigned != 0) && (width != 64 || is_signed != 0)) ? 1 : 0;

fn bytes_stream_ok(is_u8: int, byte_len: int) -> int =
  (is_u8 != 0 && byte_len >= 1 && byte_len <= 65536) ? 1 : 0;

fn reg_allowed(in_reg_set: int, physical: int, reg_id: int) -> int =
  (in_reg_set != 0 && (physical == 0 || reg_id != 11)) ? 1 : 0;

fn reg_write_ok(allowed: int, is_protected: int) -> int =
  (allowed != 0 && is_protected == 0) ? 1 : 0;

fn region_load_kind(rex: int, opcode: int, m: int, target_reg: int) -> int =
  ((rex == 72 || rex == 76) && opcode == 137 && (m / 64) == 3 && (m - (m / 8) * 8) == target_reg) ? 1 :
  ((rex == 72 && opcode == 139 && (m - 8 * target_reg == 4 || m - 8 * target_reg == 68 || m - 8 * target_reg == 132)) ? 2 : 0);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? pointer_as_scalar_ok(a, b) :
  mode == 1 ? exact_range_stage(a, b, c, d, e) :
  mode == 2 ? scalar_ctrl_ok(a, b, c, d, e, f, g) :
  mode == 3 ? region_access_ok(a, b, c) :
  mode == 4 ? physical_word_ok(a, b, c) :
  mode == 5 ? repr_ok(a, b, c) :
  mode == 6 ? bytes_stream_ok(a, b) :
  mode == 7 ? reg_allowed(a, b, c) :
  mode == 8 ? reg_write_ok(a, b) :
  mode == 9 ? region_load_kind(a, b, c, d) :
  999;
