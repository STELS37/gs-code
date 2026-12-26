// tools/gs-symbol-store/gs_symstore_io_common.gs — Shared I/O, path, and string
// helpers imported by gs_symstore_link.gs & gs_symstore_occ.gs.

fn slen_step(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 1920) in
  let z = done != 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 1904) + i) == 0 ? bslice_put_u64_le(b, 1920, 1) : bslice_put_u64_le(b, 1912, i + 1)) in
  b + (z & 0);
fn slen_at(b:int, off:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1904, off) + bslice_put_u64_le(b, 1912, 0) + bslice_put_u64_le(b, 1920, 0) in
  let b1 = iterate(slen_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 1912);
fn seq_step(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 1920) in
  let z = done != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 1928) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 1936) + i) in
     ca != cb ? (bslice_put_u64_le(b, 1912, 0) + bslice_put_u64_le(b, 1920, 1)) :
     (ca == 0 ? bslice_put_u64_le(b, 1920, 1) : 0)) in
  b + (z & 0);
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 1928, a) + bslice_put_u64_le(b, 1936, bb) + bslice_put_u64_le(b, 1912, 1) + bslice_put_u64_le(b, 1920, 0) in
  let b1 = iterate(seq_step, cap, b + (z & 0)) in
  bslice_get_u64_le(b1, 1912);
fn wr_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 1928) in
  let len = bslice_get_u64_le(b, 1920) in
  let z = pos >= len ? 0 :
    (let n = sys_write(bslice_get_u64_le(b, 1904), b + bslice_get_u64_le(b, 1912) + pos, len - pos) in
     n <= 0 ? bslice_put_u64_le(b, 1928, len + 1) : bslice_put_u64_le(b, 1928, pos + n)) in
  b + (z & 0);
fn rd_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 1928) in
  let cap = bslice_get_u64_le(b, 1920) in
  let stop = bslice_get_u64_le(b, 1936) in
  let z = (stop != 0 || pos >= cap) ? 0 :
    (let n = sys_read(bslice_get_u64_le(b, 1904), b + bslice_get_u64_le(b, 1912) + pos, cap - pos) in
     n <= 0 ? bslice_put_u64_le(b, 1936, 1) : bslice_put_u64_le(b, 1928, pos + n)) in
  b + (z & 0);
fn read_file_into(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(-100, b + path_off, 524288, 0) in
  fd < 0 ? -1 :
  (let n = read_all(b, fd, dst, cap) in
   let c = sys_close(fd) in
   n);
fn out_reset(b:int) -> int =
  let z = bslice_put_u64_le(b, 2048, 0) + buf_set_byte(b, 65536, 0) in
  b + (z & 0);
fn out_flush(b:int, fd:int) -> int =
  write_all(b, fd, 65536, bslice_get_u64_le(b, 2048));
fn init_sha(b:int) -> int =
  iterate(sha_k_init, 64, b);
fn hex_ch(n:int) -> int = n < 10 ? (48 + n) : (87 + n);
fn join2(b:int, dst:int, a:int, bb:int) -> int =
  let p0 = buf_app_cstr(b, dst, 0, a, 508) in
  let p1 = buf_app_u8(b, dst, p0, 47, 508) in
  let p2 = buf_app_cstr(b, dst, p1, bb, 508) in
  p2 >= 0 ? b : b;
