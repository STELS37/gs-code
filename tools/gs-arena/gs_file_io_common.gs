// tools/gs-arena/gs_file_io_common.gs
// Shared low-level byte, file I/O, and emit helpers for arena/cap/autofix tools.

fn wb(p:int, i:int, v:int) -> int =
  let rc = buf_set_byte(p, i, v & 255) in (rc >= 0) ? p : p;
fn c_b(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn load_i32(p:int) -> int = bslice_get_u32_le(p, 0);
fn write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let w = wr_all(fd, buf, n) in
  let c = sys_close(fd + (w & 0)) in
  w + (c & 0);
fn file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));
fn emit_u64(fd:int, v:int, sc:int) -> int =
  let n = fmt_u64(sc, 0, v, sc + 64) in wr_all(fd, sc, n);
