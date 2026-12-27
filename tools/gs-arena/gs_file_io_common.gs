// tools/gs-arena/gs_file_io_common.gs
// Shared low-level byte, file I/O, and emit helpers for arena/cap/autofix tools.
import "std/slice.gs";

/// W24 fio wb (p, i, v) -> int.
fn w24_fio_wb(p:int, i:int, v:int) -> int =
  let rc = buf_set_byte(p, i, v & 255) in (rc >= 0) ? p : p;
/// C b (p, i) -> int.
fn c_b(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Load i32 (p) -> int.
fn load_i32(p:int) -> int = bslice_get_u32_le(p, 0);
/// W24 fio write file (path, buf, n) -> int.
effect(openat, write) fn w24_fio_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let w = w24_fio_wr_all(fd, buf, n) in
  let c = sys_close(fd + (w & 0)) in
  w + (c & 0);
/// File exists (path) -> int.
effect(openat) fn file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));
/// Emit u64 (fd, v, sc) -> int.
fn emit_u64(fd:int, v:int, sc:int) -> int =
  let n = fmt_u64(sc, 0, v, sc + 64) in w24_fio_wr_all(fd, sc, n);

/// Cstrlen step (i, k, p) -> int.
fn cstrlen_step(i:int, k:int, p:int) -> int = c_b(p, i) == 0 ? i : i + 1;

/// Copy (dst, src, n) -> int.
fn cpy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(cpy_step, n, 0, dst, src, n);

/// Write all step (off, k, fd, ...) -> int.
effect(write) fn wr_all_step(off:int, k:int, fd:int, buf:int, n:int) -> int =
  off >= n ? off :
  let r = sys_write(fd, buf + off, n - off) in
  (r <= 0 || r > n - off) ? n : off + r;

/// W24 fio write all (fd, buf, n) -> int.
fn w24_fio_wr_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : iterate(wr_all_step, 4096, 0, fd, buf, n);

/// W24 fio read file (path, buf, cap) -> int.
effect(openat) fn w24_fio_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let n = w34_fio_rd_all(fd, buf, cap) in
  let c = sys_close(fd + (n & 0)) in
  n + (c & 0);

/// Emit c (fd, p) -> int.
effect(mmap, fs_rw) fn emit_c(fd:int, p:int) -> int = w24_fio_wr_all(fd, p, w34_fio_cstrlen(p));
