// tools/gs-symbol-store/gs_symstore_io_common.gs — Shared I/O, path, and string
// helpers imported by gs_symstore_link.gs & gs_symstore_occ.gs.

/// Slen step (b, i) -> int.
fn slen_step(b:int, i:int) -> int =
  let done = buf_u64(b, 1920) in
  let z = done != 0 ? 0 :
    (buf_byte(b, buf_u64(b, 1904) + i) == 0 ? buf_set_u64(b, 1920, 1) : buf_set_u64(b, 1912, i + 1)) in
  b + (z & 0);
/// Slen at (b, off, cap) -> int.
fn slen_at(b:int, off:int, cap:int) -> int =
  let z = buf_set_u64(b, 1904, off) + buf_set_u64(b, 1912, 0) + buf_set_u64(b, 1920, 0) in
  let b1 = iterate(slen_step, cap, b + (z & 0)) in
  buf_u64(b1, 1912);
/// Seq step (b, i) -> int.
fn seq_step(b:int, i:int) -> int =
  let done = buf_u64(b, 1920) in
  let z = done != 0 ? 0 :
    (let ca = buf_byte(b, buf_u64(b, 1928) + i) in
     let cb = buf_byte(b, buf_u64(b, 1936) + i) in
     ca != cb ? (buf_set_u64(b, 1912, 0) + buf_set_u64(b, 1920, 1)) :
     (ca == 0 ? buf_set_u64(b, 1920, 1) : 0)) in
  b + (z & 0);
/// Seq at (b, a, bb, cap) -> int.
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = buf_set_u64(b, 1928, a) + buf_set_u64(b, 1936, bb) + buf_set_u64(b, 1912, 1) + buf_set_u64(b, 1920, 0) in
  let b1 = iterate(seq_step, cap, b + (z & 0)) in
  buf_u64(b1, 1912);
/// Write step (b, _k) -> int.
effect(write) fn wr_step(b:int, _k:int) -> int =
  let pos = buf_u64(b, 1928) in
  let len = buf_u64(b, 1920) in
  let z = pos >= len ? 0 :
    (let rem = len - pos in
     let n = sys_write(buf_u64(b, 1904), b + buf_u64(b, 1912) + pos, rem) in
     (n <= 0 || n > rem) ? buf_set_u64(b, 1928, len + 1) : buf_set_u64(b, 1928, pos + n)) in
  b + (z & 0);
/// Read step (b, _k) -> int.
effect(read) fn rd_step(b:int, _k:int) -> int =
  let pos = buf_u64(b, 1928) in
  let cap = buf_u64(b, 1920) in
  let stop = buf_u64(b, 1936) in
  let z = (stop != 0 || pos >= cap) ? 0 :
    (let n = sys_read(buf_u64(b, 1904), b + buf_u64(b, 1912) + pos, cap - pos) in
     n <= 0 ? buf_set_u64(b, 1936, 1) : (n > cap - pos ? buf_set_u64(b, 1936, 1) : buf_set_u64(b, 1928, pos + n))) in
  b + (z & 0);
/// Read file into (b, path_off, dst, cap) -> int.
effect(openat, close) fn read_file_into(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(-100, b + path_off, 655360, 0) in
  fd < 0 ? -1 :
  (let n = w34_sio_read_all(b, fd, dst, cap) in
   let c = sys_close(fd) in
   n);
/// Out reset (b) -> int.
fn out_reset(b:int) -> int =
  let z = buf_set_u64(b, 2048, 0) + buf_set_byte(b, 65536, 0) in
  b + (z & 0);
/// Out flush (b, fd) -> int.
fn out_flush(b:int, fd:int) -> int =
  w34_sio_write_all(b, fd, 65536, buf_u64(b, 2048));
/// Initialize SHA (b) -> int.
fn init_sha(b:int) -> int =
  iterate(sha_k_init, 64, b);
/// Join2 (b, dst, a, bb) -> int.
fn join2(b:int, dst:int, a:int, bb:int) -> int =
  let p0 = buf_app_cstr(b, dst, 0, a, 508) in
  let p1 = buf_app_u8(b, dst, p0, 47, 508) in
  let p2 = buf_app_cstr(b, dst, p1, bb, 508) in
  p2 >= 0 ? b : b;
