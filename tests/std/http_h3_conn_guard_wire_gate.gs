import "std/http_h3_conn_guard_wire.gs"

/// Return code when got != want, else 0.
fn hh3cgwg_eq(got:int, want:int, code:int) -> int =
  (got != want) ? code : 0;

/// Write 4 bytes into buf at off; return off + 4.
effect(mmap)
fn hh3cgwg_put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let x0 = hh3cgw_wr_u8(buf, off, a) in
  let x1 = hh3cgw_wr_u8(x0, off + 1, b) in
  let x2 = hh3cgw_wr_u8(x1, off + 2, c) in
  let x3 = hh3cgw_wr_u8(x2, off + 3, d) in
  (x3 - buf) + off + 4;

/// Write lowercase "connection" (10 bytes) at buf[off].
effect(mmap)
fn hh3cgwg_put_connection(buf:int, off:int) -> int =
  let p = hh3cgwg_put4(buf, off, 99, 111, 110, 110) in
  let q = hh3cgwg_put4(buf, p, 101, 99, 116, 105) in
  let x0 = hh3cgw_wr_u8(buf, q, 111) in
  let x1 = hh3cgw_wr_u8(x0, q + 1, 110) in
  (x1 - buf) + q + 2;

/// Write lowercase "keep-alive" (10 bytes) at buf[off].
effect(mmap)
fn hh3cgwg_put_keep_alive(buf:int, off:int) -> int =
  let p = hh3cgwg_put4(buf, off, 107, 101, 101, 112) in
  let q = hh3cgwg_put4(buf, p, 45, 97, 108, 105) in
  let x0 = hh3cgw_wr_u8(buf, q, 118) in
  let x1 = hh3cgw_wr_u8(x0, q + 1, 101) in
  (x1 - buf) + q + 2;

/// Write "upgrade" (7 bytes) at buf[off].
effect(mmap)
fn hh3cgwg_put_upgrade(buf:int, off:int) -> int =
  let p = hh3cgwg_put4(buf, off, 117, 112, 103, 114) in
  let x0 = hh3cgw_wr_u8(buf, p, 97) in
  let x1 = hh3cgw_wr_u8(x0, p + 1, 100) in
  let x2 = hh3cgw_wr_u8(x1, p + 2, 101) in
  (x2 - buf) + p + 3;

/// Write "trailers" (8 bytes) at buf[off] with given first byte.
effect(mmap)
fn hh3cgwg_put_trailers(buf:int, off:int, first:int) -> int =
  let p = hh3cgwg_put4(buf, off, first, 114, 97, 105) in
  hh3cgwg_put4(buf, p, 108, 101, 114, 115);

/// Test basic valid, empty, uppercase, bad char, and CRLF/NUL value checks.
effect(mmap)
fn hh3cgwg_part1(buf:int) -> int =
  let o0 = hh3cgwg_put4(buf, 0, 104, 111, 115, 116) in
  let o1 = hh3cgw_wr_u8(buf, 16, 111) in
  let o2 = hh3cgw_wr_u8(o1, 17, 107) in
  let e1 = hh3cgwg_eq(hh3cgw_validate_pair_at(o2, 0, 4, 16, 2), 0, 1) in
  let e2 = hh3cgwg_eq(o0, 4, 2) in
  let e3 = hh3cgwg_eq(hh3cgw_validate_name(buf, 0, 0), hh3cgw_err_empty_name(), 3) in
  let u0 = hh3cgwg_put4(buf, 32, 72, 111, 115, 116) in
  let e4 = hh3cgwg_eq(hh3cgw_validate_name(buf, 32, 4), hh3cgw_err_upper_name(), 4) in
  let e5 = hh3cgwg_eq(u0, 36, 5) in
  let b0 = hh3cgwg_put4(buf, 48, 120, 32, 97, 98) in
  let e6 = hh3cgwg_eq(hh3cgw_validate_name(buf, 48, 4), hh3cgw_err_bad_name(), 6) in
  let e7 = hh3cgwg_eq(b0, 52, 7) in
  let c0 = hh3cgw_wr_u8(buf, 64, 97) in
  let c1 = hh3cgw_wr_u8(c0, 65, 13) in
  let c2 = hh3cgw_wr_u8(c1, 66, 10) in
  let e8 = hh3cgwg_eq(hh3cgw_validate_val(c2, 64, 3), hh3cgw_err_ctl(), 8) in
  let n0 = hh3cgw_wr_u8(buf, 68, 0) in
  let e9 = hh3cgwg_eq(hh3cgw_validate_val(n0, 68, 1), hh3cgw_err_ctl(), 9) in
  e1 + e2 + e3 + e4 + e5 + e6 + e7 + e8 + e9;

/// Test forbidden HTTP/3 headers: connection, keep-alive, proxy-connection, transfer-encoding, upgrade.
effect(mmap)
fn hh3cgwg_part2(buf:int) -> int =
  let p0 = hh3cgwg_put_connection(buf, 96) in
  let e10 = hh3cgwg_eq(hh3cgw_validate_pair_at(buf, 96, p0 - 96, 16, 2), hh3cgw_err_forbidden(), 10) in
  let p1 = hh3cgwg_put_keep_alive(buf, 128) in
  let e11 = hh3cgwg_eq(hh3cgw_validate_pair_at(buf, 128, p1 - 128, 16, 2), hh3cgw_err_forbidden(), 11) in
  let pc0 = hh3cgwg_put4(buf, 160, 112, 114, 111, 120) in
  let pc1 = hh3cgw_wr_u8(buf, pc0, 121) in
  let pc2 = hh3cgw_wr_u8(pc1, pc0 + 1, 45) in
  let pc3 = hh3cgwg_put_connection(pc2, pc0 + 2) in
  let e12 = hh3cgwg_eq(hh3cgw_validate_pair_at(buf, 160, pc3 - 160, 16, 2), hh3cgw_err_forbidden(), 12) in
  let te0 = hh3cgwg_put4(buf, 192, 116, 114, 97, 110) in
  let te1 = hh3cgwg_put4(buf, te0, 115, 102, 101, 114) in
  let te2 = hh3cgw_wr_u8(buf, te1, 45) in
  let te3 = hh3cgwg_put4(te2, te1 + 1, 101, 110, 99, 111) in
  let te4 = hh3cgwg_put4(buf, te3, 100, 105, 110, 103) in
  let e13 = hh3cgwg_eq(hh3cgw_validate_pair_at(buf, 192, te4 - 192, 16, 2), hh3cgw_err_forbidden(), 13) in
  let up0 = hh3cgwg_put_upgrade(buf, 224) in
  let e14 = hh3cgwg_eq(hh3cgw_validate_pair_at(buf, 224, up0 - 224, 16, 2), hh3cgw_err_forbidden(), 14) in
  e10 + e11 + e12 + e13 + e14;

/// Test TE: trailers (lowercase and mixed-case), TE: gzip, and packed header block validation.
effect(mmap)
fn hh3cgwg_part3(buf:int) -> int =
  let tn0 = hh3cgw_wr_u8(buf, 256, 116) in
  let tn1 = hh3cgw_wr_u8(tn0, 257, 101) in
  let tv0 = hh3cgwg_put_trailers(tn1, 260, 116) in
  let e15 = hh3cgwg_eq(hh3cgw_validate_pair_at(buf, 256, 2, 260, tv0 - 260), 0, 15) in
  let tv1 = hh3cgwg_put_trailers(buf, 276, 84) in
  let e16 = hh3cgwg_eq(hh3cgw_validate_pair_at(buf, 256, 2, 276, tv1 - 276), 0, 16) in
  let tv2 = hh3cgwg_put4(buf, 292, 103, 122, 105, 112) in
  let e17 = hh3cgwg_eq(hh3cgw_validate_pair_at(buf, 256, 2, 292, tv2 - 292), hh3cgw_err_bad_te(), 17) in
  let k0 = hh3cgw_wr_u16_be(buf, 512, 2) in
  let k1 = hh3cgw_wr_u8(k0, 514, 116) in
  let k2 = hh3cgw_wr_u8(k1, 515, 101) in
  let k3 = hh3cgw_wr_u16_be(k2, 516, 8) in
  let k4 = hh3cgwg_put_trailers(k3, 518, 116) in
  let blen = k4 - 512 in
  let blk = buf + 512 in
  let e18 = hh3cgwg_eq(hh3cgw_validate_block(blk, blen), 0, 18) in
  let e19 = hh3cgwg_eq(hh3cgw_validate_block(blk, blen - 1), hh3cgw_err_trunc(), 19) in
  e15 + e16 + e17 + e18 + e19;

/// Run gate assertions for std/http_h3_conn_guard_wire.gs.
effect(mmap)
fn main() -> int =
  let buf = sys_mmap_rw(4096) in
  let ok = (buf == 0) ? 99 : (hh3cgwg_part1(buf) + hh3cgwg_part2(buf) + hh3cgwg_part3(buf)) in
  ok;
