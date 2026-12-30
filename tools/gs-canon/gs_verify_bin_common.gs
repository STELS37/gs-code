// tools/gs-canon/gs_verify_bin_common.gs — Shared binary scan/byte-emit helpers
// imported by tools/gs-canon verify/gate scripts.

/// [gs_verify_bin_common] load file (path_buf, out_buf, cap) -> int.
effect(openat, read, close) fn load_file(path_buf:int, out_buf:int, cap:int) -> int =
  let fd = sys_openat(-100, path_buf, 655360, 0) in
  fd < 0 ? -1 :
  let n = sys_read(fd, out_buf, cap) in
  let _c = sys_close(fd) in
  n + (_c & 0);

/// [gs_verify_bin_common] find seq step (acc, i, buf, pat, plen) -> int.
fn find_seq_step(acc:int, i:int, buf:int, pat:int, plen:int) -> int =
  acc != 0 ? acc :
  iterate(has_byte_step, plen, 1, buf, i, pat) != 0 ? 1 : 0;

/// [gs_verify_bin_common] find seq (buf, blen, pat, plen) -> int.
fn find_seq(buf:int, blen:int, pat:int, plen:int) -> int =
  plen <= 0 ? 1 :
  blen < plen ? 0 :
  iterate(find_seq_step, blen - plen + 1, 0, buf, pat, plen);

/// [gs_verify_bin_common] has byte step (acc, k, buf, pos, ...) -> int.
fn has_byte_step(acc:int, k:int, buf:int, pos:int, pat:int) -> int =
  acc == 0 ? 0 :
  buf_byte(buf, pos + k) == buf_byte(pat, k) ? 1 : 0;

/// [gs_verify_bin_common] p1 (b, o, c0) -> int.
fn p1(b:int, o:int, c0:int) -> int =
  let _0 = buf_set_byte(b, o, c0) in o + 1 + (_0 & 0);

/// [gs_verify_bin_common] p2 (b, o, c0, c1) -> int.
fn p2(b:int, o:int, c0:int, c1:int) -> int = p1(b, p1(b, o, c0), c1);

/// [gs_verify_bin_common] p4 (b, o, c0, c1, ...) -> int.
fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int = p2(b, p2(b, o, c0, c1), c2, c3);

/// [gs_verify_bin_common] p8 (b, o, lo4, hi4) -> int.
fn p8(b:int, o:int, lo4:int, hi4:int) -> int =
  p4(b, p4(b, o, lo4 & 255, (lo4 >> 8) & 255, (lo4 >> 16) & 255, (lo4 >> 24) & 255),
    hi4 & 255, (hi4 >> 8) & 255, (hi4 >> 16) & 255, (hi4 >> 24) & 255);
