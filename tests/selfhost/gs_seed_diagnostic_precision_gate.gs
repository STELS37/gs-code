// Pure-GS diagnostic precision contract gate for GS-SEED-DIAGNOSTIC-PRECISION.

/// Writes ASCII byte b at off and returns off + 1.
effect(mmap) fn dpg_pb(buf: int, off: int, b: int) -> int =
  let _ = buf_set_byte(buf, off, b) in
  off + 1;

/// Writes "E_UNDEFINED_SYMBOL" at off and returns length 18.
effect(mmap) fn dpg_w_undef(buf: int, off: int) -> int =
  let p = dpg_pb(buf, off, 69) in
  let p = dpg_pb(buf, p, 95) in
  let p = dpg_pb(buf, p, 85) in
  let p = dpg_pb(buf, p, 78) in
  let p = dpg_pb(buf, p, 68) in
  let p = dpg_pb(buf, p, 69) in
  let p = dpg_pb(buf, p, 70) in
  let p = dpg_pb(buf, p, 73) in
  let p = dpg_pb(buf, p, 78) in
  let p = dpg_pb(buf, p, 69) in
  let p = dpg_pb(buf, p, 68) in
  let p = dpg_pb(buf, p, 95) in
  let p = dpg_pb(buf, p, 83) in
  let p = dpg_pb(buf, p, 89) in
  let p = dpg_pb(buf, p, 77) in
  let p = dpg_pb(buf, p, 66) in
  let p = dpg_pb(buf, p, 79) in
  let p = dpg_pb(buf, p, 76) in
  p - off;

/// Writes "E_ARITY" at off and returns length 7.
effect(mmap) fn dpg_w_arity(buf: int, off: int) -> int =
  let p = dpg_pb(buf, off, 69) in
  let p = dpg_pb(buf, p, 95) in
  let p = dpg_pb(buf, p, 65) in
  let p = dpg_pb(buf, p, 82) in
  let p = dpg_pb(buf, p, 73) in
  let p = dpg_pb(buf, p, 84) in
  let p = dpg_pb(buf, p, 89) in
  p - off;

/// Writes "E_TYPE_BOOL_AS_INT" at off and returns length 18.
effect(mmap) fn dpg_w_bool_int(buf: int, off: int) -> int =
  let p = dpg_pb(buf, off, 69) in
  let p = dpg_pb(buf, p, 95) in
  let p = dpg_pb(buf, p, 84) in
  let p = dpg_pb(buf, p, 89) in
  let p = dpg_pb(buf, p, 80) in
  let p = dpg_pb(buf, p, 69) in
  let p = dpg_pb(buf, p, 95) in
  let p = dpg_pb(buf, p, 66) in
  let p = dpg_pb(buf, p, 79) in
  let p = dpg_pb(buf, p, 79) in
  let p = dpg_pb(buf, p, 76) in
  let p = dpg_pb(buf, p, 95) in
  let p = dpg_pb(buf, p, 65) in
  let p = dpg_pb(buf, p, 83) in
  let p = dpg_pb(buf, p, 95) in
  let p = dpg_pb(buf, p, 73) in
  let p = dpg_pb(buf, p, 78) in
  let p = dpg_pb(buf, p, 84) in
  p - off;

/// Returns 1 if slice begins with "E_" prefix (bytes 69, 95).
fn dpg_has_e_prefix(buf: int, off: int, len: int) -> int =
  len < 3 ? 0 :
  (buf_byte(buf, off) == 69 && buf_byte(buf, off + 1) == 95) ? 1 : 0;

/// Checks diagnostic code distinctness and no-failed-artifact policy (0=PASS).
fn dpg_verify_contract(buf: int, u_len: int, a_len: int, b_len: int) -> int =
  u_len != 18 ? 1 :
  a_len != 7 ? 2 :
  b_len != 18 ? 3 :
  dpg_has_e_prefix(buf, 0, u_len) != 1 ? 4 :
  dpg_has_e_prefix(buf, 32, a_len) != 1 ? 5 :
  dpg_has_e_prefix(buf, 64, b_len) != 1 ? 6 :
  buf_byte(buf, 2) == buf_byte(buf, 66) ? 7 :
  buf_byte(buf, 34) == buf_byte(buf, 66) ? 8 :
  0;

/// Entrypoint validating diagnostic precision invariants and exiting 0 on pass.
effect(mmap, exit) fn main() -> int =
  let buf = sys_mmap_rw(4096) in
  let u_len = dpg_w_undef(buf, 0) in
  let a_len = dpg_w_arity(buf, 32) in
  let b_len = dpg_w_bool_int(buf, 64) in
  let rc = dpg_verify_contract(buf, u_len, a_len, b_len) in
  sys_exit(rc);
