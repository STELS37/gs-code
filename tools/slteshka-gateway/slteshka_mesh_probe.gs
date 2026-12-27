// tools/slteshka-gateway/slteshka_mesh_probe.gs
// DE2-SLTESHA-GW-MESH-E2E-PROBE-V1 (salts=134501..134520)
// Standalone pure-GS zero-libc E2E mesh probe for de2 slteshka-gateway-gs-shadow (:18094).
// Uses SO_RCVTIMEO/SO_SNDTIMEO, SIGPIPE=SIG_IGN, write_all (EINTR/EAGAIN), O_NOFOLLOW (openat=0).
// CLI:
//   --selftest
//   --jwt-selftest
//   --print-jwt-test <secret> <now_epoch>
//   --build-jwt-and-run <port> [rounds]
//   <port> <jwt> [rounds]

/// Reads an unsigned byte at offset i from buffer p.
effect(mmap) fn mp_ub(p:int, i:int) -> int = buf_byte(p, i);
/// Writes an unsigned byte v at offset i in buffer p.
effect(mmap) fn mp_sb(p:int, i:int, v:int) -> int = buf_set_byte(p, i, v & 255);
/// Fold step that scans for the NUL terminator of string p.
effect(mmap) fn mp_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (mp_ub(p, i) == 0 ? i : (0 - 1));
/// Returns the length of the NUL-terminated string at p.
effect(mmap) fn mp_cstr_len(p:int) -> int =
  let r = iterate(mp_cstr_len_s, 1024, (0 - 1), p) in
  r < 0 ? 0 : r;

/// Fold step that accumulates one decimal digit from string p.
effect(mmap) fn mp_parse_int_s(acc:int, i:int, p:int) -> int =
  let val = acc >> 1 in
  let stop = acc & 1 in
  stop != 0 ? acc : (
    let c = mp_ub(p, i) in
    (c >= 48 && c <= 57) ? (((val * 10) + (c - 48)) << 1) : ((val << 1) | 1)
  );
/// Parses up to maxn ASCII decimal digits at p into an integer.
effect(mmap) fn mp_parse_int(p:int, maxn:int) -> int =
  (iterate(mp_parse_int_s, maxn, 0, p)) >> 1;

/// Installs SIG_IGN for SIGPIPE via rt_sigaction using buffer act.
effect(proc, mmap) fn mp_ignore_sigpipe(act:int) -> int =
  let _z = buf_set_u64(act, 0, 1) + buf_set_u64(act, 8, 0) + buf_set_u64(act, 16, 0) + buf_set_u64(act, 24, 0) in
  sys_rt_sigaction(13, act + (_z & 0), 0, 8);

/// Applies send/receive socket timeouts (secs, usecs) to descriptor fd.
effect(net_tcp, mmap) fn mp_set_timeouts(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u0 = buf_set_u64(tv, 0, secs) in
  let u1 = buf_set_u64(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
  (r1 + r2) & 0;

/// Fold step that writes remaining bytes of buf to descriptor fd.
effect(net_tcp, write, mmap) fn mp_write_all_s(acc:int, i:int, wctx:int) -> int =
  let err = buf_u64(wctx, 32) in
  let off = buf_u64(wctx, 24) in
  let total = buf_u64(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = buf_u64(wctx, 0) in
    let buf = buf_u64(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (
      let _o = buf_set_u64(wctx, 24, off + nw) in
      acc + nw + (_o & 0) + (i & 0)
    ) : (
      (nw == (0 - 4) || nw == (0 - 11)) ? acc : (
        let _e = buf_set_u64(wctx, 32, 1) in
        acc + (_e & 0)
      )
    )
  );

/// Writes len bytes from buf to descriptor fd handling partial writes.
effect(net_tcp, write, mmap) fn mp_write_all(fd:int, buf:int, len:int, wctx:int) -> int =
  len <= 0 ? 0 : (
    let _init = buf_set_u64(wctx, 0, fd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, len) + buf_set_u64(wctx, 24, 0) + buf_set_u64(wctx, 32, 0) in
    let _n = iterate(mp_write_all_s, 32, 0 + (_init & 0), wctx) in
    let err = buf_u64(wctx, 32) in
    let off = buf_u64(wctx, 24) in
    (err == 0 && off == len) ? (off + (_n & 0)) : (0 - 1)
  );

/// Parses the three-digit HTTP status code from response buffer buf[0..n].
effect(mmap) fn mp_parse_http_status(buf:int, n:int) -> int =
  (n >= 12 && mp_ub(buf, 0) == 72 && mp_ub(buf, 1) == 84 && mp_ub(buf, 2) == 84 && mp_ub(buf, 3) == 80 && mp_ub(buf, 4) == 47 && mp_ub(buf, 8) == 32) ? (
    let d0 = mp_ub(buf, 9) - 48 in
    let d1 = mp_ub(buf, 10) - 48 in
    let d2 = mp_ub(buf, 11) - 48 in
    (d0 >= 1 && d0 <= 5 && d1 >= 0 && d1 <= 9 && d2 >= 0 && d2 <= 9) ? (d0 * 100 + d1 * 10 + d2) : 0
  ) : 0;

/// Returns nonzero when HTTP status code satisfies expected probe mode.
effect(mmap) fn mp_status_ok(code:int, mode:int) -> int =
  mode == 0 ? (code == 200 ? 1 : 0) :
  mode == 1 ? (code == 403 ? 1 : 0) :
  mode == 2 ? (code == 404 ? 1 : 0) :
  mode == 3 ? (code == 401 ? 1 : 0) :
  mode == 4 ? ((code == 200 || code == 404) ? 1 : 0) :
  0;

/// Fold step that extracts decimal digits of a 64-bit integer in reverse order.
effect(mmap) fn mp_u64_to_dec_s(acc:int, i:int, cfg:int) -> int =
  let v = acc >> 8 in
  let len = acc & 255 in
  let out = buf_u64(cfg, 0) in
  (v == 0 && len > 0) ? acc : (
    let d = v - (v / 10) * 10 in
    let _s = mp_sb(out, i, 48 + d) in
    ((v / 10) << 8) | (len + 1 + (_s & 0))
  );
/// Fold step that copies extracted decimal digits into forward order.
effect(mmap) fn mp_rev_s(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 0) in
  let dst = buf_u64(cfg, 8) in
  let n = buf_u64(cfg, 16) in
  acc + (mp_sb(dst, i, mp_ub(src, n - 1 - i)) & 0);
/// Formats unsigned integer val in decimal and writes it to descriptor fd.
effect(write, mmap) fn mp_write_u64(fd:int, val:int, tmp:int, out:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, tmp) in
  let r = iterate(mp_u64_to_dec_s, 20, ((val << 8) | 0) + (_c & 0), cfg) in
  let n = r & 255 in
  let _c2 = buf_set_u64(cfg, 0, tmp) + buf_set_u64(cfg, 8, out) + buf_set_u64(cfg, 16, n) in
  let _rv = iterate(mp_rev_s, n, 0 + (_c2 & 0), cfg) in
  sys_write(fd, out + (_rv & 0), n);

/// Reads monotonic clock time in microseconds using timespec buffer ts.
effect(clock_gettime, mmap) fn mp_now_us(ts:int) -> int =
  let _r = sys_clock_gettime(1, ts) in
  let sec = buf_u64(ts, 0) in
  let nsec = buf_u64(ts, 8) in
  (sec * 1000000) + (nsec / 1000) + (_r & 0);

/// Opens a TCP socket to loopback port with configured timeouts.
effect(net_tcp, read, write, close, mmap) fn mp_sock_connect(port:int, addr:int, tv:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? (0 - 1) : (
    let _to = mp_set_timeouts(fd, tv, 2, 0) in
    let _a = buf_set_byte(addr, 0, 2) + buf_set_byte(addr, 1, 0) + buf_set_byte(addr, 2, (port >> 8) & 255) + buf_set_byte(addr, 3, port & 255) +
      buf_set_byte(addr, 4, 127) + buf_set_byte(addr, 5, 0) + buf_set_byte(addr, 6, 0) + buf_set_byte(addr, 7, 1) +
      buf_set_u64(addr, 8, 0) in
    let cr = sys_connect(fd, addr + ((_to + _a) & 0), 16) in
    cr < 0 ? (
      let _cl = sys_close(fd) in
      (0 - 1) + (_cl & 0)
    ) : fd
  );

/// Fold step that copies one byte from source to destination buffer.
effect(mmap) fn mp_copy_s(acc:int, i:int, cfg:int) -> int =
  let dst = buf_u64(cfg, 0) in
  let src = buf_u64(cfg, 8) in
  acc + (mp_sb(dst, i, mp_ub(src, i)) & 0);
/// Copies n bytes from src to dst using context cfg.
effect(mmap) fn mp_copy(dst:int, src:int, n:int, cfg:int) -> int =
  n <= 0 ? 0 : (
    let _u = buf_set_u64(cfg, 0, dst) + buf_set_u64(cfg, 8, src) in
    iterate(mp_copy_s, n, 0 + (_u & 0), cfg)
  );
/// Writes the HTTP probe request path segment for case 5.
effect(mmap) fn mp_put_p5(p:int) -> int =
  mp_sb(p, 0, 71) + mp_sb(p, 1, 69) + mp_sb(p, 2, 84) + mp_sb(p, 3, 32) + mp_sb(p, 4, 47) + mp_sb(p, 5, 97) + mp_sb(p, 6, 112) + mp_sb(p, 7, 105) + mp_sb(p, 8, 47) + mp_sb(p, 9, 110) + mp_sb(p, 10, 111) + mp_sb(p, 11, 116) + mp_sb(p, 12, 105) + mp_sb(p, 13, 102) + mp_sb(p, 14, 105) + mp_sb(p, 15, 99) + mp_sb(p, 16, 97) + mp_sb(p, 17, 116) + mp_sb(p, 18, 105) + mp_sb(p, 19, 111) + mp_sb(p, 20, 110) + mp_sb(p, 21, 47) + mp_sb(p, 22, 104) + mp_sb(p, 23, 101) + mp_sb(p, 24, 97) + mp_sb(p, 25, 108) + mp_sb(p, 26, 116) + mp_sb(p, 27, 104) + mp_sb(p, 28, 32) + mp_sb(p, 29, 72) + mp_sb(p, 30, 84) + mp_sb(p, 31, 84) + mp_sb(p, 32, 80) + mp_sb(p, 33, 47) + mp_sb(p, 34, 49) + mp_sb(p, 35, 46) + mp_sb(p, 36, 49) + mp_sb(p, 37, 13) + mp_sb(p, 38, 10) + mp_sb(p, 39, 72) + mp_sb(p, 40, 111) + mp_sb(p, 41, 115) + mp_sb(p, 42, 116) + mp_sb(p, 43, 58) + mp_sb(p, 44, 32) + mp_sb(p, 45, 49) + mp_sb(p, 46, 50) + mp_sb(p, 47, 55) + mp_sb(p, 48, 46) + mp_sb(p, 49, 48) + mp_sb(p, 50, 46) + mp_sb(p, 51, 48) + mp_sb(p, 52, 46) + mp_sb(p, 53, 49) + mp_sb(p, 54, 13) + mp_sb(p, 55, 10) + mp_sb(p, 56, 88) + mp_sb(p, 57, 45) + mp_sb(p, 58, 82) + mp_sb(p, 59, 101) + mp_sb(p, 60, 113) + mp_sb(p, 61, 117) + mp_sb(p, 62, 101) + mp_sb(p, 63, 115) + mp_sb(p, 64, 116) + mp_sb(p, 65, 45) + mp_sb(p, 66, 73) + mp_sb(p, 67, 100) + mp_sb(p, 68, 58) + mp_sb(p, 69, 32) + mp_sb(p, 70, 109) + mp_sb(p, 71, 112) + mp_sb(p, 72, 45) + mp_sb(p, 73, 110) + mp_sb(p, 74, 106) + mp_sb(p, 75, 119) + mp_sb(p, 76, 116) + mp_sb(p, 77, 13) + mp_sb(p, 78, 10) + mp_sb(p, 79, 65) + mp_sb(p, 80, 117) + mp_sb(p, 81, 116) + mp_sb(p, 82, 104) + mp_sb(p, 83, 111) + mp_sb(p, 84, 114) + mp_sb(p, 85, 105) + mp_sb(p, 86, 122) + mp_sb(p, 87, 97) + mp_sb(p, 88, 116) + mp_sb(p, 89, 105) + mp_sb(p, 90, 111) + mp_sb(p, 91, 110) + mp_sb(p, 92, 58) + mp_sb(p, 93, 32) + mp_sb(p, 94, 66) + mp_sb(p, 95, 101) + mp_sb(p, 96, 97) + mp_sb(p, 97, 114) + mp_sb(p, 98, 101) + mp_sb(p, 99, 114) + mp_sb(p, 100, 32);
/// Writes the HTTP probe request path segment for case 7.
effect(mmap) fn mp_put_p7(p:int) -> int =
  mp_sb(p, 0, 71) + mp_sb(p, 1, 69) + mp_sb(p, 2, 84) + mp_sb(p, 3, 32) + mp_sb(p, 4, 47) + mp_sb(p, 5, 97) + mp_sb(p, 6, 112) + mp_sb(p, 7, 105) + mp_sb(p, 8, 47) + mp_sb(p, 9, 116) + mp_sb(p, 10, 114) + mp_sb(p, 11, 97) + mp_sb(p, 12, 110) + mp_sb(p, 13, 115) + mp_sb(p, 14, 112) + mp_sb(p, 15, 111) + mp_sb(p, 16, 114) + mp_sb(p, 17, 116) + mp_sb(p, 18, 45) + mp_sb(p, 19, 97) + mp_sb(p, 20, 99) + mp_sb(p, 21, 99) + mp_sb(p, 22, 111) + mp_sb(p, 23, 117) + mp_sb(p, 24, 110) + mp_sb(p, 25, 116) + mp_sb(p, 26, 105) + mp_sb(p, 27, 110) + mp_sb(p, 28, 103) + mp_sb(p, 29, 47) + mp_sb(p, 30, 104) + mp_sb(p, 31, 101) + mp_sb(p, 32, 97) + mp_sb(p, 33, 108) + mp_sb(p, 34, 116) + mp_sb(p, 35, 104) + mp_sb(p, 36, 32) + mp_sb(p, 37, 72) + mp_sb(p, 38, 84) + mp_sb(p, 39, 84) + mp_sb(p, 40, 80) + mp_sb(p, 41, 47) + mp_sb(p, 42, 49) + mp_sb(p, 43, 46) + mp_sb(p, 44, 49) + mp_sb(p, 45, 13) + mp_sb(p, 46, 10) + mp_sb(p, 47, 72) + mp_sb(p, 48, 111) + mp_sb(p, 49, 115) + mp_sb(p, 50, 116) + mp_sb(p, 51, 58) + mp_sb(p, 52, 32) + mp_sb(p, 53, 49) + mp_sb(p, 54, 50) + mp_sb(p, 55, 55) + mp_sb(p, 56, 46) + mp_sb(p, 57, 48) + mp_sb(p, 58, 46) + mp_sb(p, 59, 48) + mp_sb(p, 60, 46) + mp_sb(p, 61, 49) + mp_sb(p, 62, 13) + mp_sb(p, 63, 10) + mp_sb(p, 64, 88) + mp_sb(p, 65, 45) + mp_sb(p, 66, 82) + mp_sb(p, 67, 101) + mp_sb(p, 68, 113) + mp_sb(p, 69, 117) + mp_sb(p, 70, 101) + mp_sb(p, 71, 115) + mp_sb(p, 72, 116) + mp_sb(p, 73, 45) + mp_sb(p, 74, 73) + mp_sb(p, 75, 100) + mp_sb(p, 76, 58) + mp_sb(p, 77, 32) + mp_sb(p, 78, 109) + mp_sb(p, 79, 112) + mp_sb(p, 80, 45) + mp_sb(p, 81, 116) + mp_sb(p, 82, 106) + mp_sb(p, 83, 119) + mp_sb(p, 84, 116) + mp_sb(p, 85, 13) + mp_sb(p, 86, 10) + mp_sb(p, 87, 65) + mp_sb(p, 88, 117) + mp_sb(p, 89, 116) + mp_sb(p, 90, 104) + mp_sb(p, 91, 111) + mp_sb(p, 92, 114) + mp_sb(p, 93, 105) + mp_sb(p, 94, 122) + mp_sb(p, 95, 97) + mp_sb(p, 96, 116) + mp_sb(p, 97, 105) + mp_sb(p, 98, 111) + mp_sb(p, 99, 110) + mp_sb(p, 100, 58) + mp_sb(p, 101, 32) + mp_sb(p, 102, 66) + mp_sb(p, 103, 101) + mp_sb(p, 104, 97) + mp_sb(p, 105, 114) + mp_sb(p, 106, 101) + mp_sb(p, 107, 114) + mp_sb(p, 108, 32);
/// Writes the HTTP probe request path segment for case 9.
effect(mmap) fn mp_put_p9(p:int) -> int =
  mp_sb(p, 0, 71) + mp_sb(p, 1, 69) + mp_sb(p, 2, 84) + mp_sb(p, 3, 32) + mp_sb(p, 4, 47) + mp_sb(p, 5, 97) + mp_sb(p, 6, 112) + mp_sb(p, 7, 105) + mp_sb(p, 8, 47) + mp_sb(p, 9, 108) + mp_sb(p, 10, 111) + mp_sb(p, 11, 103) + mp_sb(p, 12, 105) + mp_sb(p, 13, 115) + mp_sb(p, 14, 116) + mp_sb(p, 15, 105) + mp_sb(p, 16, 99) + mp_sb(p, 17, 115) + mp_sb(p, 18, 47) + mp_sb(p, 19, 104) + mp_sb(p, 20, 101) + mp_sb(p, 21, 97) + mp_sb(p, 22, 108) + mp_sb(p, 23, 116) + mp_sb(p, 24, 104) + mp_sb(p, 25, 32) + mp_sb(p, 26, 72) + mp_sb(p, 27, 84) + mp_sb(p, 28, 84) + mp_sb(p, 29, 80) + mp_sb(p, 30, 47) + mp_sb(p, 31, 49) + mp_sb(p, 32, 46) + mp_sb(p, 33, 49) + mp_sb(p, 34, 13) + mp_sb(p, 35, 10) + mp_sb(p, 36, 72) + mp_sb(p, 37, 111) + mp_sb(p, 38, 115) + mp_sb(p, 39, 116) + mp_sb(p, 40, 58) + mp_sb(p, 41, 32) + mp_sb(p, 42, 49) + mp_sb(p, 43, 50) + mp_sb(p, 44, 55) + mp_sb(p, 45, 46) + mp_sb(p, 46, 48) + mp_sb(p, 47, 46) + mp_sb(p, 48, 48) + mp_sb(p, 49, 46) + mp_sb(p, 50, 49) + mp_sb(p, 51, 13) + mp_sb(p, 52, 10) + mp_sb(p, 53, 88) + mp_sb(p, 54, 45) + mp_sb(p, 55, 82) + mp_sb(p, 56, 101) + mp_sb(p, 57, 113) + mp_sb(p, 58, 117) + mp_sb(p, 59, 101) + mp_sb(p, 60, 115) + mp_sb(p, 61, 116) + mp_sb(p, 62, 45) + mp_sb(p, 63, 73) + mp_sb(p, 64, 100) + mp_sb(p, 65, 58) + mp_sb(p, 66, 32) + mp_sb(p, 67, 109) + mp_sb(p, 68, 112) + mp_sb(p, 69, 45) + mp_sb(p, 70, 108) + mp_sb(p, 71, 106) + mp_sb(p, 72, 119) + mp_sb(p, 73, 116) + mp_sb(p, 74, 13) + mp_sb(p, 75, 10) + mp_sb(p, 76, 65) + mp_sb(p, 77, 117) + mp_sb(p, 78, 116) + mp_sb(p, 79, 104) + mp_sb(p, 80, 111) + mp_sb(p, 81, 114) + mp_sb(p, 82, 105) + mp_sb(p, 83, 122) + mp_sb(p, 84, 97) + mp_sb(p, 85, 116) + mp_sb(p, 86, 105) + mp_sb(p, 87, 111) + mp_sb(p, 88, 110) + mp_sb(p, 89, 58) + mp_sb(p, 90, 32) + mp_sb(p, 91, 66) + mp_sb(p, 92, 101) + mp_sb(p, 93, 97) + mp_sb(p, 94, 114) + mp_sb(p, 95, 101) + mp_sb(p, 96, 114) + mp_sb(p, 97, 32);
/// Writes the HTTP probe request path segment for case 11.
effect(mmap) fn mp_put_p11(p:int) -> int =
  mp_sb(p, 0, 71) + mp_sb(p, 1, 69) + mp_sb(p, 2, 84) + mp_sb(p, 3, 32) + mp_sb(p, 4, 47) + mp_sb(p, 5, 97) + mp_sb(p, 6, 112) + mp_sb(p, 7, 105) + mp_sb(p, 8, 47) + mp_sb(p, 9, 111) + mp_sb(p, 10, 110) + mp_sb(p, 11, 101) + mp_sb(p, 12, 99) + mp_sb(p, 13, 47) + mp_sb(p, 14, 115) + mp_sb(p, 15, 116) + mp_sb(p, 16, 97) + mp_sb(p, 17, 116) + mp_sb(p, 18, 117) + mp_sb(p, 19, 115) + mp_sb(p, 20, 32) + mp_sb(p, 21, 72) + mp_sb(p, 22, 84) + mp_sb(p, 23, 84) + mp_sb(p, 24, 80) + mp_sb(p, 25, 47) + mp_sb(p, 26, 49) + mp_sb(p, 27, 46) + mp_sb(p, 28, 49) + mp_sb(p, 29, 13) + mp_sb(p, 30, 10) + mp_sb(p, 31, 72) + mp_sb(p, 32, 111) + mp_sb(p, 33, 115) + mp_sb(p, 34, 116) + mp_sb(p, 35, 58) + mp_sb(p, 36, 32) + mp_sb(p, 37, 49) + mp_sb(p, 38, 50) + mp_sb(p, 39, 55) + mp_sb(p, 40, 46) + mp_sb(p, 41, 48) + mp_sb(p, 42, 46) + mp_sb(p, 43, 48) + mp_sb(p, 44, 46) + mp_sb(p, 45, 49) + mp_sb(p, 46, 13) + mp_sb(p, 47, 10) + mp_sb(p, 48, 88) + mp_sb(p, 49, 45) + mp_sb(p, 50, 82) + mp_sb(p, 51, 101) + mp_sb(p, 52, 113) + mp_sb(p, 53, 117) + mp_sb(p, 54, 101) + mp_sb(p, 55, 115) + mp_sb(p, 56, 116) + mp_sb(p, 57, 45) + mp_sb(p, 58, 73) + mp_sb(p, 59, 100) + mp_sb(p, 60, 58) + mp_sb(p, 61, 32) + mp_sb(p, 62, 109) + mp_sb(p, 63, 112) + mp_sb(p, 64, 45) + mp_sb(p, 65, 111) + mp_sb(p, 66, 106) + mp_sb(p, 67, 119) + mp_sb(p, 68, 116) + mp_sb(p, 69, 13) + mp_sb(p, 70, 10) + mp_sb(p, 71, 65) + mp_sb(p, 72, 117) + mp_sb(p, 73, 116) + mp_sb(p, 74, 104) + mp_sb(p, 75, 111) + mp_sb(p, 76, 114) + mp_sb(p, 77, 105) + mp_sb(p, 78, 122) + mp_sb(p, 79, 97) + mp_sb(p, 80, 116) + mp_sb(p, 81, 105) + mp_sb(p, 82, 111) + mp_sb(p, 83, 110) + mp_sb(p, 84, 58) + mp_sb(p, 85, 32) + mp_sb(p, 86, 66) + mp_sb(p, 87, 101) + mp_sb(p, 88, 97) + mp_sb(p, 89, 114) + mp_sb(p, 90, 101) + mp_sb(p, 91, 114) + mp_sb(p, 92, 32);
/// Writes the HTTP/1.1 Connection: close trailer into buffer p.
effect(mmap) fn mp_put_tail(p:int) -> int =
  mp_sb(p, 0, 13) + mp_sb(p, 1, 10) + mp_sb(p, 2, 67) + mp_sb(p, 3, 111) + mp_sb(p, 4, 110) + mp_sb(p, 5, 110) + mp_sb(p, 6, 101) + mp_sb(p, 7, 99) + mp_sb(p, 8, 116) + mp_sb(p, 9, 105) + mp_sb(p, 10, 111) + mp_sb(p, 11, 110) + mp_sb(p, 12, 58) + mp_sb(p, 13, 32) + mp_sb(p, 14, 99) + mp_sb(p, 15, 108) + mp_sb(p, 16, 111) + mp_sb(p, 17, 115) + mp_sb(p, 18, 101) + mp_sb(p, 19, 13) + mp_sb(p, 20, 10) + mp_sb(p, 21, 13) + mp_sb(p, 22, 10);
/// Sends an authenticated HTTP probe request with a Bearer JWT token.
effect(net_tcp, write, mmap) fn mp_send_jwt_req(fd:int, cid:int, jwt:int, jlen:int, rbuf:int, wctx:int, cfg:int) -> int =
  let plen = cid == 5 ? 101 : (cid == 7 ? 109 : (cid == 9 ? 98 : 93)) in
  let _p = cid == 5 ? mp_put_p5(rbuf) : (cid == 7 ? mp_put_p7(rbuf) : (cid == 9 ? mp_put_p9(rbuf) : mp_put_p11(rbuf))) in
  let _j = mp_copy(rbuf + plen, jwt, jlen, cfg) in
  let _t = mp_put_tail(rbuf + plen + jlen) in
  let tot = plen + jlen + 23 in
  mp_write_all(fd, rbuf + ((_p + _j + _t) & 0), tot, wctx) == tot ? 1 : 0;

/// Builds and transmits the HTTP probe request for the given case_id.
effect(net_tcp, write, mmap) fn mp_send_req(fd:int, case_id:int, jwt:int, jlen:int, rbuf:int, wctx:int, cfg:int) -> int =
  case_id == 0 ? (
    sys_write(fd, "GET /actuator/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-hget\r\nConnection: close\r\n\r\n", 92) == 92 ? 1 : 0
  ) :
  case_id == 1 ? (
    sys_write(fd, "HEAD /actuator/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-hhead\r\nConnection: close\r\n\r\n", 94) == 94 ? 1 : 0
  ) :
  case_id == 2 ? (
    sys_write(fd, "OPTIONS /api/v1/ai-managers HTTP/1.1\r\nHost: 127.0.0.1\r\nOrigin: https://app.slteshka.ru\r\nAccess-Control-Request-Method: GET\r\nConnection: close\r\n\r\n", 145) == 145 ? 1 : 0
  ) :
  case_id == 3 ? (
    sys_write(fd, "GET /api/unknown HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-404\r\nConnection: close\r\n\r\n", 87) == 87 ? 1 : 0
  ) :
  case_id == 4 ? (
    sys_write(fd, "GET /api/notification/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-n401\r\nConnection: close\r\n\r\n", 100) == 100 ? 1 : 0
  ) :
  case_id == 5 ? (
    mp_send_jwt_req(fd, 5, jwt, jlen, rbuf, wctx, cfg)
  ) :
  case_id == 6 ? (
    sys_write(fd, "GET /api/transport-accounting/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-t401\r\nConnection: close\r\n\r\n", 108) == 108 ? 1 : 0
  ) :
  case_id == 7 ? (
    mp_send_jwt_req(fd, 7, jwt, jlen, rbuf, wctx, cfg)
  ) :
  case_id == 8 ? (
    sys_write(fd, "GET /api/logistics/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-l401\r\nConnection: close\r\n\r\n", 97) == 97 ? 1 : 0
  ) :
  case_id == 9 ? (
    mp_send_jwt_req(fd, 9, jwt, jlen, rbuf, wctx, cfg)
  ) :
  case_id == 10 ? (
    sys_write(fd, "GET /api/onec/status HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-o401\r\nConnection: close\r\n\r\n", 92) == 92 ? 1 : 0
  ) :
  case_id == 11 ? (
    mp_send_jwt_req(fd, 11, jwt, jlen, rbuf, wctx, cfg)
  ) :
  (case_id >= 12 && (case_id & 1) == 0) ? (
    sys_write(fd, "GET /actuator/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-dact\r\nConnection: close\r\n\r\n", 92) == 92 ? 1 : 0
  ) :
  (
    sys_write(fd, "GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-dhlt\r\nConnection: close\r\n\r\n", 83) == 83 ? 1 : 0
  );

/// Returns the expected HTTP status validation mode for probe case cid.
fn mp_case_mode(cid:int) -> int =
  cid == 0 ? 0 :
  cid == 1 ? 0 :
  cid == 2 ? 1 :
  cid == 3 ? 2 :
  cid == 4 ? 3 :
  cid == 5 ? 4 :
  cid == 6 ? 3 :
  cid == 7 ? 4 :
  cid == 8 ? 3 :
  cid == 9 ? 4 :
  cid == 10 ? 3 :
  cid == 11 ? 0 :
  (cid >= 12 && (cid & 1) == 0) ? 0 : 2;

/// Returns the target TCP port for probe case cid relative to gw_port.
fn mp_case_port(cid:int, gw_port:int) -> int =
  cid < 12 ? gw_port : (18888 + ((cid - 12) / 2));

/// Inner insertion-sort fold step over latency sample array arr.
effect(mmap) fn mp_sort_inner_s(acc:int, j:int, arr:int) -> int =
  let a = buf_u64(arr, j * 8) in
  let b = buf_u64(arr, (j + 1) * 8) in
  a > b ? (
    let _s = buf_set_u64(arr, j * 8, b) + buf_set_u64(arr, (j + 1) * 8, a) in
    acc + (_s & 0)
  ) : acc;
/// Outer insertion-sort fold step sorting latency sample array arr.
effect(mmap) fn mp_sort_outer_s(acc:int, i:int, scfg:int) -> int =
  let arr = buf_u64(scfg, 0) in
  let n = buf_u64(scfg, 8) in
  n <= 1 ? acc : iterate(mp_sort_inner_s, n - 1, acc + (i & 0), arr);
/// Sorts n integer latency samples in arr in ascending order.
effect(mmap) fn mp_sort(arr:int, n:int, scfg:int) -> int =
  let _u = buf_set_u64(scfg, 0, arr) + buf_set_u64(scfg, 8, n) in
  n <= 1 ? 0 : iterate(mp_sort_outer_s, n, 0 + (_u & 0), scfg);

/// Fold step that executes one probe case and records latency and pass status.
effect(net_tcp, read, write, close, clock_gettime, mmap) fn mp_run_one_s(passed:int, idx:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let port = buf_u64(ctx, 8) in
  let jwt = buf_u64(ctx, 16) in
  let jlen = buf_u64(ctx, 24) in
  let total_cases = 34 in
  let cid = idx - (idx / total_cases) * total_cases in
  let tport = mp_case_port(cid, port) in
  let rbuf = mem + 4096 in
  let resp = mem + 8192 in
  let cfg = mem + 16384 in
  let addr = mem + 16640 in
  let tv = mem + 16768 in
  let wctx = mem + 16896 in
  let ts = mem + 17024 in
  let lats = mem + 32768 in
  let t0 = mp_now_us(ts) in
  let fd = mp_sock_connect(tport, addr, tv) in
  fd < 0 ? passed : (
    let wr = mp_send_req(fd, cid, jwt, jlen, rbuf, wctx, cfg) in
    let nr = wr > 0 ? sys_read(fd, resp, 4096) : 0 in
    let _cl = sys_close(fd) in
    let t1 = mp_now_us(ts) in
    let dt = t1 > t0 ? (t1 - t0) : 0 in
    let _sl = idx < 2048 ? buf_set_u64(lats, idx * 8, dt) : 0 in
    let st = nr > 0 ? mp_parse_http_status(resp, nr) : 0 in
    let ok = mp_status_ok(st, mp_case_mode(cid)) in
    passed + ok + ((_cl + _sl) & 0)
  );

/// Formats a synthetic HTTP/1.1 status line with digits d0..d2 for selftest.
effect(mmap) fn mp_put_http_status(b:int, d0:int, d1:int, d2:int) -> int =
  mp_sb(b, 0, 72) + mp_sb(b, 1, 84) + mp_sb(b, 2, 84) + mp_sb(b, 3, 80) +
  mp_sb(b, 4, 47) + mp_sb(b, 5, 49) + mp_sb(b, 6, 46) + mp_sb(b, 7, 49) +
  mp_sb(b, 8, 32) + mp_sb(b, 9, d0) + mp_sb(b, 10, d1) + mp_sb(b, 11, d2) +
  mp_sb(b, 12, 32) + mp_sb(b, 13, 79) + mp_sb(b, 14, 75);

/// Runs internal HTTP status parsing and mode validation self-tests.
effect(mmap) fn mp_selftest(mem:int) -> int =
  let b = mem + 4096 in
  let cfg = mem + 16384 in
  let arr = mem + 32768 in
  let _c1 = mp_put_http_status(b, 50, 48, 48) in
  let t1 = mp_parse_http_status(b + (_c1 & 0), 15) == 200 ? 1 : 0 in
  let _c2 = mp_put_http_status(b, 52, 48, 49) in
  let t2 = mp_parse_http_status(b + (_c2 & 0), 15) == 401 ? 1 : 0 in
  let _c3 = mp_put_http_status(b, 52, 48, 51) in
  let t3 = mp_parse_http_status(b + (_c3 & 0), 15) == 403 ? 1 : 0 in
  let _c4 = mp_put_http_status(b, 52, 48, 52) in
  let t4 = mp_parse_http_status(b + (_c4 & 0), 15) == 404 ? 1 : 0 in
  let t5 = (mp_status_ok(200, 4) == 1 && mp_status_ok(404, 4) == 1 && mp_status_ok(502, 4) == 0) ? 1 : 0 in
  let _a = buf_set_u64(arr, 0, 50) + buf_set_u64(arr, 8, 10) + buf_set_u64(arr, 16, 30) + buf_set_u64(arr, 24, 20) in
  let _so = mp_sort(arr + (_a & 0), 4, cfg) in
  let t6 = (buf_u64(arr, 0) == 10 && buf_u64(arr, 3 * 8) == 50 + (_so & 0)) ? 1 : 0 in
  let t7 = (mp_case_port(0, 18094) == 18094 && mp_case_port(12, 18094) == 18888 && mp_case_port(14, 18094) == 18889 && mp_case_port(16, 18094) == 18890 && mp_case_port(18, 18094) == 18891 && mp_case_port(20, 18094) == 18892 && mp_case_port(22, 18094) == 18893 && mp_case_port(24, 18094) == 18894 && mp_case_port(26, 18094) == 18895 && mp_case_port(28, 18094) == 18896 && mp_case_port(31, 18094) == 18897 && mp_case_port(32, 18094) == 18898 && mp_case_port(33, 18094) == 18898) ? 1 : 0 in
  let t8 = (mp_case_mode(12) == 0 && mp_case_mode(13) == 2 && mp_case_mode(30) == 0 && mp_case_mode(31) == 2 && mp_case_mode(32) == 0 && mp_case_mode(33) == 2) ? 1 : 0 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 in
  sum == 8 ? 0 : (10 + sum);


// --- Pure-GS SHA-256, HMAC-SHA256, base64url, HS256 JWT & O_NOFOLLOW secret loader ---
/// Fold step that zeroes one byte at dst+i.
effect(mmap) fn mp_zero_s(acc:int, i:int, dst:int) -> int = acc + (mp_sb(dst, i, 0) & 0);
/// Zeroes n bytes starting at address dst.
effect(mmap) fn mp_zero(dst:int, n:int) -> int = n <= 0 ? 0 : iterate(mp_zero_s, n, 0, dst);
/// Reads a little-endian 32-bit unsigned integer at b+o.
effect(mmap) fn mp_u32_le(b:int, o:int) -> int =
  mp_ub(b, o) | (mp_ub(b, o + 1) << 8) | (mp_ub(b, o + 2) << 16) | (mp_ub(b, o + 3) << 24);
/// Reads a big-endian 32-bit unsigned integer at b+o.
effect(mmap) fn mp_u32_be(b:int, o:int) -> int =
  (mp_ub(b, o) << 24) | (mp_ub(b, o + 1) << 16) | (mp_ub(b, o + 2) << 8) | mp_ub(b, o + 3);
/// Writes a little-endian 32-bit integer v at b+o.
effect(mmap) fn mp_p32_le(b:int, o:int, v:int) -> int =
  mp_sb(b, o, v) + mp_sb(b, o + 1, v >> 8) + mp_sb(b, o + 2, v >> 16) + mp_sb(b, o + 3, v >> 24);
/// Writes a big-endian 32-bit integer v at b+o.
effect(mmap) fn mp_p32_be(b:int, o:int, v:int) -> int =
  mp_sb(b, o, v >> 24) + mp_sb(b, o + 1, v >> 16) + mp_sb(b, o + 2, v >> 8) + mp_sb(b, o + 3, v);
/// Masks integer x to an unsigned 32-bit value.
fn mp_u32(x:int) -> int = x & 4294967295;
/// Rotates 32-bit integer x right by n bits.
fn mp_rotr(x:int, n:int) -> int = mp_u32((mp_u32(x) >> n) | (mp_u32(x) << (32 - n)));

/// Returns the SHA-256 round constant for even/low table indices.
fn mp_sha_k_lo(i:int) -> int =
  i == 0 ? 1116352408 : i == 1 ? 1899447441 : i == 2 ? 3049323471 : i == 3 ? 3921009573 :
  i == 4 ? 961987163 : i == 5 ? 1508970993 : i == 6 ? 2453635748 : i == 7 ? 2870763221 :
  i == 8 ? 3624381080 : i == 9 ? 310598401 : i == 10 ? 607225278 : i == 11 ? 1426881987 :
  i == 12 ? 1925078388 : i == 13 ? 2162078206 : i == 14 ? 2614888103 : i == 15 ? 3248222580 :
  i == 16 ? 3835390401 : i == 17 ? 4022224774 : i == 18 ? 264347078 : i == 19 ? 604807628 :
  i == 20 ? 770255983 : i == 21 ? 1249150122 : i == 22 ? 1555081692 : i == 23 ? 1996064986 :
  i == 24 ? 2554220882 : i == 25 ? 2821834349 : i == 26 ? 2952996808 : i == 27 ? 3210313671 :
  i == 28 ? 3336571891 : i == 29 ? 3584528711 : i == 30 ? 113926993 : 338241895;
/// Returns the SHA-256 round constant for odd/high table indices.
fn mp_sha_k_hi(i:int) -> int =
  i == 32 ? 666307205 : i == 33 ? 773529912 : i == 34 ? 1294757372 : i == 35 ? 1396182291 :
  i == 36 ? 1695183700 : i == 37 ? 1986661051 : i == 38 ? 2177026350 : i == 39 ? 2456956037 :
  i == 40 ? 2730485921 : i == 41 ? 2820302411 : i == 42 ? 3259730800 : i == 43 ? 3345764771 :
  i == 44 ? 3516065817 : i == 45 ? 3600352804 : i == 46 ? 4094571909 : i == 47 ? 275423344 :
  i == 48 ? 430227734 : i == 49 ? 506948616 : i == 50 ? 659060556 : i == 51 ? 883997877 :
  i == 52 ? 958139571 : i == 53 ? 1322822218 : i == 54 ? 1537002063 : i == 55 ? 1747873779 :
  i == 56 ? 1955562222 : i == 57 ? 2024104815 : i == 58 ? 2227730452 : i == 59 ? 2361852424 :
  i == 60 ? 2428436474 : i == 61 ? 2756734187 : i == 62 ? 3204031479 : 3329325298;
/// Returns the i-th SHA-256 round constant K[i].
fn mp_sha_k(i:int) -> int = i < 32 ? mp_sha_k_lo(i) : mp_sha_k_hi(i);

/// Initializes the 8-word SHA-256 initial hash state in ctx.
effect(mmap) fn mp_sha_init(ctx:int) -> int =
  mp_p32_le(ctx, 0, 1779033703) + mp_p32_le(ctx, 4, 3144134277) +
  mp_p32_le(ctx, 8, 1013904242) + mp_p32_le(ctx, 12, 2773480762) +
  mp_p32_le(ctx, 16, 1359893119) + mp_p32_le(ctx, 20, 2600822924) +
  mp_p32_le(ctx, 24, 528734635) + mp_p32_le(ctx, 28, 1541459225);
/// Fold step that loads one big-endian message schedule word W[0..15].
effect(mmap) fn mp_sha_load_s(acc:int, i:int, cfg:int) -> int =
  let blk = buf_u64(cfg, 0) in
  let w = buf_u64(cfg, 8) in
  acc + (mp_p32_le(w, i * 4, mp_u32_be(blk, i * 4)) & 0);
/// Fold step that expands one SHA-256 message schedule word W[16..63].
effect(mmap) fn mp_sha_exp_s(acc:int, i:int, w:int) -> int =
  let idx = i + 16 in
  let w15 = mp_u32_le(w, (idx - 15) * 4) in
  let w2 = mp_u32_le(w, (idx - 2) * 4) in
  let s0 = mp_rotr(w15, 7) ^ mp_rotr(w15, 18) ^ (w15 >> 3) in
  let s1 = mp_rotr(w2, 17) ^ mp_rotr(w2, 19) ^ (w2 >> 10) in
  let val = mp_u32(mp_u32_le(w, (idx - 16) * 4) + s0 + mp_u32_le(w, (idx - 7) * 4) + s1) in
  acc + (mp_p32_le(w, idx * 4, val) & 0);
/// Executes one SHA-256 compression round i on working state in ctx.
effect(mmap) fn mp_sha_rnd_s(acc:int, i:int, ctx:int) -> int =
  let tv = ctx + 64 in
  let w = ctx + 128 in
  let a = mp_u32_le(tv, 0) in
  let b = mp_u32_le(tv, 4) in
  let c = mp_u32_le(tv, 8) in
  let d = mp_u32_le(tv, 12) in
  let e = mp_u32_le(tv, 16) in
  let f = mp_u32_le(tv, 20) in
  let g = mp_u32_le(tv, 24) in
  let h = mp_u32_le(tv, 28) in
  let S1 = mp_rotr(e, 6) ^ mp_rotr(e, 11) ^ mp_rotr(e, 25) in
  let ch = (e & f) ^ ((mp_u32(4294967295 ^ e)) & g) in
  let t1 = mp_u32(h + S1 + ch + mp_sha_k(i) + mp_u32_le(w, i * 4)) in
  let S0 = mp_rotr(a, 2) ^ mp_rotr(a, 13) ^ mp_rotr(a, 22) in
  let maj = (a & b) ^ (a & c) ^ (b & c) in
  let t2 = mp_u32(S0 + maj) in
  let _u =
    mp_p32_le(tv, 28, g) + mp_p32_le(tv, 24, f) + mp_p32_le(tv, 20, e) +
    mp_p32_le(tv, 16, mp_u32(d + t1)) + mp_p32_le(tv, 12, c) + mp_p32_le(tv, 8, b) +
    mp_p32_le(tv, 4, a) + mp_p32_le(tv, 0, mp_u32(t1 + t2)) in
  acc + (_u & 0);
/// Fold step that adds compressed working variables back into hash state words.
effect(mmap) fn mp_sha_acc_s(acc:int, i:int, ctx:int) -> int =
  let tv = ctx + 64 in
  let nv = mp_u32(mp_u32_le(ctx, i * 4) + mp_u32_le(tv, i * 4)) in
  acc + (mp_p32_le(ctx, i * 4, nv) & 0);
/// Compresses one 64-byte block blk into SHA-256 state ctx.
effect(mmap) fn mp_sha_compress(ctx:int, blk:int, cfg:int) -> int =
  let tv = ctx + 64 in
  let w = ctx + 128 in
  let _u0 = buf_set_u64(cfg, 0, blk) + buf_set_u64(cfg, 8, w) in
  let _u1 = iterate(mp_sha_load_s, 16, 0 + (_u0 & 0), cfg) in
  let _u2 = iterate(mp_sha_exp_s, 48, 0 + (_u1 & 0), w) in
  let _u3 = mp_copy(tv, ctx, 32, cfg) in
  let _u4 = iterate(mp_sha_rnd_s, 64, 0 + ((_u2 + _u3) & 0), ctx) in
  iterate(mp_sha_acc_s, 8, 0 + (_u4 & 0), ctx);
/// Fold step that serializes one SHA-256 state word to big-endian output bytes.
effect(mmap) fn mp_sha_out_s(acc:int, i:int, cfg:int) -> int =
  let ctx = buf_u64(cfg, 0) in
  let out = buf_u64(cfg, 8) in
  acc + (mp_p32_be(out, i * 4, mp_u32_le(ctx, i * 4)) & 0);
/// Fold step that compresses one full 64-byte input block.
effect(mmap) fn mp_sha_blk_s(acc:int, i:int, cfg:int) -> int =
  let ctx = buf_u64(cfg, 0) in
  let src = buf_u64(cfg, 8) in
  let scfg = buf_u64(cfg, 16) in
  acc + (mp_sha_compress(ctx, src + i * 64, scfg) & 0);
/// Computes the 32-byte SHA-256 digest of src[0..slen] into out.
effect(mmap) fn mp_sha256(src:int, slen:int, out:int, ctx:int, pad:int, cfg:int) -> int =
  let _ui = mp_sha_init(ctx) in
  let nfull = slen / 64 in
  let _u0 = buf_set_u64(cfg, 0, ctx) + buf_set_u64(cfg, 8, src) + buf_set_u64(cfg, 16, cfg + 32) in
  let _ub = iterate(mp_sha_blk_s, nfull, 0 + ((_ui + _u0) & 0), cfg) in
  let rem = slen - nfull * 64 in
  let _uz = mp_zero(pad, 128) in
  let _uc = rem > 0 ? mp_copy(pad, src + nfull * 64, rem, cfg + 32) : 0 in
  let _u1 = mp_sb(pad, rem, 128) in
  let tlen = rem < 56 ? 64 : 128 in
  let bl = slen * 8 in
  let _ul = mp_p32_be(pad, tlen - 4, bl) + mp_p32_be(pad, tlen - 8, bl >> 32) in
  let _up1 = mp_sha_compress(ctx, pad, cfg + 32) in
  let _up2 = tlen == 128 ? mp_sha_compress(ctx, pad + 64, cfg + 32) : 0 in
  let _uo0 = buf_set_u64(cfg, 0, ctx) + buf_set_u64(cfg, 8, out) in
  let _uo = iterate(mp_sha_out_s, 8, 0 + ((_ub + _uz + _uc + _u1 + _ul + _up1 + _up2 + _uo0) & 0), cfg) in
  32 + (_uo & 0);
/// Fold step that XORs one key byte with the HMAC ipad/opad constant.
effect(mmap) fn mp_xor_pad_s(acc:int, i:int, cfg:int) -> int =
  let kbuf = buf_u64(cfg, 0) in
  let dst = buf_u64(cfg, 8) in
  let x = buf_u64(cfg, 16) in
  acc + (mp_sb(dst, i, mp_ub(kbuf, i) ^ x) & 0);
/// Computes the 32-byte HMAC-SHA256 tag for msg under key into out.
effect(mmap) fn mp_hmac_sha256(key:int, klen:int, msg:int, mlen:int, out:int, mem:int) -> int =
  let kbuf = mem + 104320 in
  let ipad = mem + 104384 in
  let opad = mem + 104448 in
  let inner = mem + 104512 in
  let ctx = mem + 104576 in
  let pad = mem + 105088 in
  let cfg = mem + 105216 in
  let msgbuf = mem + 105344 in
  let _uz = mp_zero(kbuf, 64) in
  let _uk = klen <= 64 ? mp_copy(kbuf, key, klen, cfg) : mp_sha256(key, klen, kbuf, ctx, pad, cfg) in
  let _ui0 = buf_set_u64(cfg, 0, kbuf) + buf_set_u64(cfg, 8, ipad) + buf_set_u64(cfg, 16, 54) in
  let _ui = iterate(mp_xor_pad_s, 64, 0 + ((_uz + _uk + _ui0) & 0), cfg) in
  let _uo0 = buf_set_u64(cfg, 0, kbuf) + buf_set_u64(cfg, 8, opad) + buf_set_u64(cfg, 16, 92) in
  let _uo = iterate(mp_xor_pad_s, 64, 0 + (_uo0 & 0), cfg) in
  let _mc1 = mp_copy(msgbuf, ipad, 64, cfg) in
  let cmlen = mlen <= 1024 ? mlen : 1024 in
  let _mc2 = cmlen > 0 ? mp_copy(msgbuf + 64, msg, cmlen, cfg) : 0 in
  let _ih = mp_sha256(msgbuf, 64 + cmlen, inner, ctx, pad, cfg) in
  let _oc1 = mp_copy(msgbuf, opad, 64, cfg) in
  let _oc2 = mp_copy(msgbuf + 64, inner, 32, cfg) in
  let _oh = mp_sha256(msgbuf, 96, out, ctx, pad, cfg) in
  32 + ((_ui + _uo + _mc1 + _mc2 + _ih + _oc1 + _oc2 + _oh) & 0);

/// Maps a 6-bit value v to its URL-safe Base64 ASCII character.
fn mp_b64u_ch(v:int) -> int =
  let x = v & 63 in
  x < 26 ? (65 + x) : (x < 52 ? (97 + x - 26) : (x < 62 ? (48 + x - 52) : (x == 62 ? 45 : 95)));
/// Fold step that encodes one 3-byte group into 4 base64url characters.
effect(mmap) fn mp_b64u_blk_s(acc:int, i:int, bcfg:int) -> int =
  let src = buf_u64(bcfg, 0) in
  let dst = buf_u64(bcfg, 8) in
  let si = i * 3 in
  let di = i * 4 in
  let b0 = mp_ub(src, si) in
  let b1 = mp_ub(src, si + 1) in
  let b2 = mp_ub(src, si + 2) in
  let _w =
    mp_sb(dst, di, mp_b64u_ch(b0 >> 2)) +
    mp_sb(dst, di + 1, mp_b64u_ch(((b0 & 3) << 4) | (b1 >> 4))) +
    mp_sb(dst, di + 2, mp_b64u_ch(((b1 & 15) << 2) | (b2 >> 6))) +
    mp_sb(dst, di + 3, mp_b64u_ch(b2 & 63)) in
  acc + (_w & 0);
/// Encodes src[0..slen] using unpadded URL-safe Base64 into dst.
effect(mmap) fn mp_b64u_enc(src:int, slen:int, dst:int, bcfg:int) -> int =
  let nblk = slen / 3 in
  let _u = buf_set_u64(bcfg, 0, src) + buf_set_u64(bcfg, 8, dst) in
  let _n = nblk > 0 ? iterate(mp_b64u_blk_s, nblk, 0 + (_u & 0), bcfg) : 0 in
  let rem = slen - nblk * 3 in
  let si = nblk * 3 in
  let di = nblk * 4 in
  rem == 0 ? (di + (_n & 0)) : (
    rem == 1 ? (
      let b0 = mp_ub(src, si) in
      let _w = mp_sb(dst, di, mp_b64u_ch(b0 >> 2)) + mp_sb(dst, di + 1, mp_b64u_ch((b0 & 3) << 4)) in
      di + 2 + ((_n + _w) & 0)
    ) : (
      let b0 = mp_ub(src, si) in
      let b1 = mp_ub(src, si + 1) in
      let _w =
        mp_sb(dst, di, mp_b64u_ch(b0 >> 2)) +
        mp_sb(dst, di + 1, mp_b64u_ch(((b0 & 3) << 4) | (b1 >> 4))) +
        mp_sb(dst, di + 2, mp_b64u_ch((b1 & 15) << 2)) in
      di + 3 + ((_n + _w) & 0)
    )
  );

/// Formats unsigned integer val as decimal ASCII into dst and returns its length.
effect(mmap) fn mp_u64_fmt_buf(val:int, dst:int, tmp:int, out:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, tmp) in
  let r = iterate(mp_u64_to_dec_s, 20, ((val << 8) | 0) + (_c & 0), cfg) in
  let n = r & 255 in
  let _c2 = buf_set_u64(cfg, 0, tmp) + buf_set_u64(cfg, 8, out) + buf_set_u64(cfg, 16, n) in
  let _rv = iterate(mp_rev_s, n, 0 + (_c2 & 0), cfg) in
  let _cp = mp_copy(dst, out + (_rv & 0), n, cfg) in
  n + (_cp & 0);

// {"alg":"HS256","typ":"JWT"} (27 bytes)
/// Writes the HS256 JWT header JSON literal into buffer p.
effect(mmap) fn mp_put_jwt_hdr(p:int) -> int =
  mp_sb(p, 0, 123) + mp_sb(p, 1, 34) + mp_sb(p, 2, 97) + mp_sb(p, 3, 108) +
  mp_sb(p, 4, 103) + mp_sb(p, 5, 34) + mp_sb(p, 6, 58) + mp_sb(p, 7, 34) +
  mp_sb(p, 8, 72) + mp_sb(p, 9, 83) + mp_sb(p, 10, 50) + mp_sb(p, 11, 53) +
  mp_sb(p, 12, 54) + mp_sb(p, 13, 34) + mp_sb(p, 14, 44) + mp_sb(p, 15, 34) +
  mp_sb(p, 16, 116) + mp_sb(p, 17, 121) + mp_sb(p, 18, 112) + mp_sb(p, 19, 34) +
  mp_sb(p, 20, 58) + mp_sb(p, 21, 34) + mp_sb(p, 22, 74) + mp_sb(p, 23, 87) +
  mp_sb(p, 24, 84) + mp_sb(p, 25, 34) + mp_sb(p, 26, 125);

// {"sub":"mesh-probe-timer","iat": (32 bytes)
/// Writes the JWT payload JSON prefix literal into buffer p.
effect(mmap) fn mp_put_pay_pre(p:int) -> int =
  mp_sb(p, 0, 123) + mp_sb(p, 1, 34) + mp_sb(p, 2, 115) + mp_sb(p, 3, 117) +
  mp_sb(p, 4, 98) + mp_sb(p, 5, 34) + mp_sb(p, 6, 58) + mp_sb(p, 7, 34) +
  mp_sb(p, 8, 109) + mp_sb(p, 9, 101) + mp_sb(p, 10, 115) + mp_sb(p, 11, 104) +
  mp_sb(p, 12, 45) + mp_sb(p, 13, 112) + mp_sb(p, 14, 114) + mp_sb(p, 15, 111) +
  mp_sb(p, 16, 98) + mp_sb(p, 17, 101) + mp_sb(p, 18, 45) + mp_sb(p, 19, 116) +
  mp_sb(p, 20, 105) + mp_sb(p, 21, 109) + mp_sb(p, 22, 101) + mp_sb(p, 23, 114) +
  mp_sb(p, 24, 34) + mp_sb(p, 25, 44) + mp_sb(p, 26, 34) + mp_sb(p, 27, 105) +
  mp_sb(p, 28, 97) + mp_sb(p, 29, 116) + mp_sb(p, 30, 34) + mp_sb(p, 31, 58);

// ,"exp": (7 bytes)
/// Writes the JWT payload JSON middle claims separator into buffer p.
effect(mmap) fn mp_put_pay_mid(p:int) -> int =
  mp_sb(p, 0, 44) + mp_sb(p, 1, 34) + mp_sb(p, 2, 101) + mp_sb(p, 3, 120) +
  mp_sb(p, 4, 112) + mp_sb(p, 5, 34) + mp_sb(p, 6, 58);

// /proc/self/environ (18 bytes + NUL)
/// Writes the '/proc/self/environ' path literal into buffer p.
effect(mmap) fn mp_put_proc_env(p:int) -> int =
  mp_sb(p, 0, 47) + mp_sb(p, 1, 112) + mp_sb(p, 2, 114) + mp_sb(p, 3, 111) +
  mp_sb(p, 4, 99) + mp_sb(p, 5, 47) + mp_sb(p, 6, 115) + mp_sb(p, 7, 101) +
  mp_sb(p, 8, 108) + mp_sb(p, 9, 102) + mp_sb(p, 10, 47) + mp_sb(p, 11, 101) +
  mp_sb(p, 12, 110) + mp_sb(p, 13, 118) + mp_sb(p, 14, 105) + mp_sb(p, 15, 114) +
  mp_sb(p, 16, 111) + mp_sb(p, 17, 110) + mp_sb(p, 18, 0);

// /etc/slteshka-gateway-gs-shadow.env (35 bytes + NUL)
/// Writes the default gateway env file path literal into buffer p.
effect(mmap) fn mp_put_def_env(p:int) -> int =
  mp_sb(p, 0, 47) + mp_sb(p, 1, 101) + mp_sb(p, 2, 116) + mp_sb(p, 3, 99) +
  mp_sb(p, 4, 47) + mp_sb(p, 5, 115) + mp_sb(p, 6, 108) + mp_sb(p, 7, 116) +
  mp_sb(p, 8, 101) + mp_sb(p, 9, 115) + mp_sb(p, 10, 104) + mp_sb(p, 11, 107) +
  mp_sb(p, 12, 97) + mp_sb(p, 13, 45) + mp_sb(p, 14, 103) + mp_sb(p, 15, 97) +
  mp_sb(p, 16, 116) + mp_sb(p, 17, 101) + mp_sb(p, 18, 119) + mp_sb(p, 19, 97) +
  mp_sb(p, 20, 121) + mp_sb(p, 21, 45) + mp_sb(p, 22, 103) + mp_sb(p, 23, 115) +
  mp_sb(p, 24, 45) + mp_sb(p, 25, 115) + mp_sb(p, 26, 104) + mp_sb(p, 27, 97) +
  mp_sb(p, 28, 100) + mp_sb(p, 29, 111) + mp_sb(p, 30, 119) + mp_sb(p, 31, 46) +
  mp_sb(p, 32, 101) + mp_sb(p, 33, 110) + mp_sb(p, 34, 118) + mp_sb(p, 35, 0);

// /gw_secret (10 bytes + NUL)
/// Writes the gateway secret credential filename suffix into buffer p.
effect(mmap) fn mp_put_gw_secret_suf(p:int) -> int =
  mp_sb(p, 0, 47) + mp_sb(p, 1, 103) + mp_sb(p, 2, 119) + mp_sb(p, 3, 95) +
  mp_sb(p, 4, 115) + mp_sb(p, 5, 101) + mp_sb(p, 6, 99) + mp_sb(p, 7, 114) +
  mp_sb(p, 8, 101) + mp_sb(p, 9, 116) + mp_sb(p, 10, 0);

// Build HS256 JWT into jwtbuf (mem + 103680), return length
/// Constructs and HS256-signs a short-lived probe JWT using secret sec.
effect(mmap) fn mp_build_jwt(sec:int, slen:int, now_ep:int, mem:int) -> int =
  let hdr_raw = mem + 102912 in
  let pay_raw = mem + 103040 in
  let signbuf = mem + 103168 in
  let jwtbuf = mem + 103680 in
  let sig_raw = mem + 104192 in
  let j_tmp = mem + 107392 in
  let j_out = mem + 107520 in
  let j_cfg = mem + 107648 in
  let b_cfg = mem + 107776 in
  let _h = mp_put_jwt_hdr(hdr_raw) in
  let _pp = mp_put_pay_pre(pay_raw) in
  let n1 = mp_u64_fmt_buf(now_ep, pay_raw + 32 + ((_h + _pp) & 0), j_tmp, j_out, j_cfg) in
  let _pm = mp_put_pay_mid(pay_raw + 32 + n1) in
  let n2 = mp_u64_fmt_buf(now_ep + 120, pay_raw + 32 + n1 + 7 + (_pm & 0), j_tmp, j_out, j_cfg) in
  let _pe = mp_sb(pay_raw, 32 + n1 + 7 + n2, 125) in
  let pay_len = 32 + n1 + 7 + n2 + 1 + (_pe & 0) in
  let hl = mp_b64u_enc(hdr_raw, 27, signbuf, b_cfg) in
  let _d1 = mp_sb(signbuf, hl, 46) in
  let pl = mp_b64u_enc(pay_raw, pay_len, signbuf + hl + 1 + (_d1 & 0), b_cfg) in
  let sl = hl + 1 + pl in
  let _hm = mp_hmac_sha256(sec, slen, signbuf, sl, sig_raw, mem) in
  let _cp = mp_copy(jwtbuf, signbuf, sl, j_cfg) in
  let _d2 = mp_sb(jwtbuf, sl, 46) in
  let gl = mp_b64u_enc(sig_raw, 32, jwtbuf + sl + 1 + ((_hm + _cp + _d2) & 0), b_cfg) in
  sl + 1 + gl;

/// Reads current Unix wall-clock time in seconds using timespec buffer ts.
effect(clock_gettime, mmap) fn mp_now_epoch(ts:int) -> int =
  let _r = sys_clock_gettime(0, ts) in
  buf_u64(ts, 0) + (_r & 0);

/// Fold step that reads one chunk from an open descriptor into the destination buffer.
effect(read, mmap) fn mp_read_all_s(acc:int, i:int, rcfg:int) -> int =
  let done = acc & 1 in
  let pos = acc >> 1 in
  done != 0 ? acc : (
    let fd = buf_u64(rcfg, 0) in
    let dst = buf_u64(rcfg, 8) in
    let maxn = buf_u64(rcfg, 16) in
    pos >= maxn ? ((pos << 1) | 1) : (
      let nr = sys_read(fd, dst + pos, maxn - pos) in
      nr > 0 ? (((pos + nr) << 1) + (i & 0)) : (
        nr == (0 - 4) ? acc : ((pos << 1) | 1)
      )
    )
  );
/// Opens path with O_NOFOLLOW read-only and reads up to maxn bytes into dst.
effect(openat, read, close, mmap) fn mp_read_file_nofollow(path:int, dst:int, maxn:int, rcfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let _u = buf_set_u64(rcfg, 0, fd) + buf_set_u64(rcfg, 8, dst) + buf_set_u64(rcfg, 16, maxn) in
    let r = iterate(mp_read_all_s, 64, 0 + (_u & 0), rcfg) in
    let _cl = sys_close(fd) in
    (r >> 1) + (_cl & 0)
  );

/// Returns nonzero when env key name p equals CREDENTIALS_DIRECTORY.
effect(mmap) fn mp_is_cred_dir(p:int) -> int =
  (mp_ub(p, 0) == 67 && mp_ub(p, 1) == 82 && mp_ub(p, 2) == 69 && mp_ub(p, 3) == 68 &&
   mp_ub(p, 4) == 69 && mp_ub(p, 5) == 78 && mp_ub(p, 6) == 84 && mp_ub(p, 7) == 73 &&
   mp_ub(p, 8) == 65 && mp_ub(p, 9) == 76 && mp_ub(p, 10) == 83 && mp_ub(p, 11) == 95 &&
   mp_ub(p, 12) == 68 && mp_ub(p, 13) == 73 && mp_ub(p, 14) == 82 && mp_ub(p, 15) == 69 &&
   mp_ub(p, 16) == 67 && mp_ub(p, 17) == 84 && mp_ub(p, 18) == 79 && mp_ub(p, 19) == 82 &&
   mp_ub(p, 20) == 89 && mp_ub(p, 21) == 61) ? 1 : 0;

/// Returns nonzero when line prefix p matches the gateway secret key name.
effect(mmap) fn mp_is_gw_secret_key(p:int) -> int =
  (mp_ub(p, 0) == 71 && mp_ub(p, 1) == 87 && mp_ub(p, 2) == 95 && mp_ub(p, 3) == 83 &&
   mp_ub(p, 4) == 72 && mp_ub(p, 5) == 65 && mp_ub(p, 6) == 68 && mp_ub(p, 7) == 79 &&
   mp_ub(p, 8) == 87 && mp_ub(p, 9) == 95 && mp_ub(p, 10) == 83 && mp_ub(p, 11) == 69 &&
   mp_ub(p, 12) == 67 && mp_ub(p, 13) == 82 && mp_ub(p, 14) == 69 && mp_ub(p, 15) == 84 &&
   mp_ub(p, 16) == 61) ? 1 : 0;

/// Fold step that searches /proc/self/environ for CREDENTIALS_DIRECTORY.
effect(mmap) fn mp_find_env_s(acc:int, i:int, ecfg:int) -> int =
  let found = acc & 1 in
  found != 0 ? acc : (
    let ebuf = buf_u64(ecfg, 0) in
    let elen = buf_u64(ecfg, 8) in
    let pos = acc >> 1 in
    pos >= elen ? acc : (
      let at_start = (pos == 0 || mp_ub(ebuf, pos - 1) == 0) ? 1 : 0 in
      (at_start == 1 && (pos + 22) <= elen && mp_is_cred_dir(ebuf + pos) == 1) ? (((pos + 22) << 1) | 1) :
      ((pos + 1) << 1) + (i & 0)
    )
  );
/// Fold step that measures NUL-terminated string length within a bound.
effect(mmap) fn mp_cstr_bounded_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (mp_ub(p, i) == 0 ? i : (0 - 1));
/// Resolves the gateway secret file path from environment or default path.
effect(mmap) fn mp_resolve_cred_path(envbuf:int, elen:int, pathbuf:int, cfg:int) -> int =
  let _u = buf_set_u64(cfg, 0, envbuf) + buf_set_u64(cfg, 8, elen) in
  let r = elen > 22 ? iterate(mp_find_env_s, elen, 0 + (_u & 0), cfg) : 0 in
  (r & 1) == 0 ? (mp_put_def_env(pathbuf) & 0) : (
    let voff = r >> 1 in
    let maxd = (elen - voff) < 3900 ? (elen - voff) : 3900 in
    let dlen = iterate(mp_cstr_bounded_s, maxd, (0 - 1), envbuf + voff) in
    dlen <= 0 ? (mp_put_def_env(pathbuf) & 0) : (
      let _c = mp_copy(pathbuf, envbuf + voff, dlen, cfg) in
      let _s = mp_put_gw_secret_suf(pathbuf + dlen) in
      (_c + _s) & 0
    )
  );

/// Returns nonzero when byte c is ASCII whitespace.
fn mp_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
/// Fold step that advances past leading whitespace bytes.
effect(mmap) fn mp_trim_l_s(acc:int, i:int, cfg:int) -> int =
  let stop = acc & 1 in
  stop != 0 ? acc : (
    let p = buf_u64(cfg, 0) in
    let pos = acc >> 1 in
    let endp = buf_u64(cfg, 8) in
    let ch = buf_u64(cfg, 16) in
    pos >= endp ? ((pos << 1) | 1) : (
      let c = mp_ub(p, pos) in
      ((ch == 0 && mp_is_ws(c) == 1) || (ch != 0 && c == ch)) ? (((pos + 1) << 1) + (i & 0)) : ((pos << 1) | 1)
    )
  );
/// Fold step that trims trailing whitespace bytes.
effect(mmap) fn mp_trim_r_s(acc:int, i:int, cfg:int) -> int =
  let stop = acc & 1 in
  stop != 0 ? acc : (
    let p = buf_u64(cfg, 0) in
    let startp = buf_u64(cfg, 8) in
    let endp = acc >> 1 in
    let ch = buf_u64(cfg, 16) in
    endp <= startp ? ((endp << 1) | 1) : (
      let c = mp_ub(p, endp - 1) in
      ((ch == 0 && mp_is_ws(c) == 1) || (ch != 0 && c == ch)) ? (((endp - 1) << 1) + (i & 0)) : ((endp << 1) | 1)
    )
  );
/// Fold step that searches for the next newline delimiter.
effect(mmap) fn mp_find_nl_s(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc : (
    let p = buf_u64(cfg, 0) in
    let pos = buf_u64(cfg, 8) + i in
    mp_ub(p, pos) == 10 ? pos : (0 - 1)
  );
/// Fold step that scans env file lines for the gateway secret entry.
effect(mmap) fn mp_find_secret_line_s(acc:int, i:int, cfg:int) -> int =
  let found = acc & 1 in
  found != 0 ? acc : (
    let fbuf = buf_u64(cfg, 0) in
    let flen = buf_u64(cfg, 8) in
    let pos = acc >> 1 in
    pos >= flen ? acc : (
      let at_start = (pos == 0 || mp_ub(fbuf, pos - 1) == 10) ? 1 : 0 in
      (at_start == 1 && (pos + 17) <= flen && mp_is_gw_secret_key(fbuf + pos) == 1) ? (((pos + 17) << 1) | 1) :
      ((pos + 1) << 1) + (i & 0)
    )
  );
/// Strips matching outer quote character ch from slice p[s..e].
effect(mmap) fn mp_strip_pass(p:int, s:int, e:int, ch:int, cfg:int) -> int =
  let span = e - s in
  span <= 0 ? (0) : (
    let _u1 = buf_set_u64(cfg, 0, p) + buf_set_u64(cfg, 8, e) + buf_set_u64(cfg, 16, ch) in
    let ns = (iterate(mp_trim_l_s, span, (s << 1) + (_u1 & 0), cfg)) >> 1 in
    let _u2 = buf_set_u64(cfg, 0, p) + buf_set_u64(cfg, 8, ns) + buf_set_u64(cfg, 16, ch) in
    let ne = (iterate(mp_trim_r_s, e - ns, (e << 1) + (_u2 & 0), cfg)) >> 1 in
    (ns << 20) | ne
  );
/// Extracts the trimmed gateway secret value from env file buffer fbuf.
effect(mmap) fn mp_extract_secret(fbuf:int, flen:int, secbuf:int, cfg:int) -> int =
  let _u = buf_set_u64(cfg, 0, fbuf) + buf_set_u64(cfg, 8, flen) in
  let r = flen >= 17 ? iterate(mp_find_secret_line_s, flen, 0 + (_u & 0), cfg) : 0 in
  (r & 1) == 0 ? 0 : (
    let vs = r >> 1 in
    let _un = buf_set_u64(cfg, 0, fbuf) + buf_set_u64(cfg, 8, vs) in
    let nl = iterate(mp_find_nl_s, flen - vs, (0 - 1) + (_un & 0), cfg) in
    let ve = nl >= 0 ? nl : flen in
    let p1 = mp_strip_pass(fbuf, vs, ve, 0, cfg) in
    let s1 = p1 >> 20 in
    let e1 = p1 & 1048575 in
    let p2 = mp_strip_pass(fbuf, s1, e1, 34, cfg) in
    let s2 = p2 >> 20 in
    let e2 = p2 & 1048575 in
    let p3 = mp_strip_pass(fbuf, s2, e2, 39, cfg) in
    let s3 = p3 >> 20 in
    let e3 = p3 & 1048575 in
    let n = e3 - s3 in
    (n <= 0 || n > 500) ? 0 : (
      let _c = mp_copy(secbuf, fbuf + s3, n, cfg) in
      n + (_c & 0)
    )
  );

/// Loads the gateway HMAC secret from credentials or default env file.
effect(openat, read, close, mmap) fn mp_load_secret(mem:int) -> int =
  let envbuf = mem + 65536 in
  let pathbuf = mem + 81920 in
  let filebuf = mem + 86016 in
  let secbuf = mem + 102400 in
  let cfg = mem + 107648 in
  let _pe = mp_put_proc_env(pathbuf) in
  let elen = mp_read_file_nofollow(pathbuf + (_pe & 0), envbuf, 16383, cfg) in
  let el = elen > 0 ? elen : 0 in
  let _z = mp_sb(envbuf, el, 0) in
  let _rp = mp_resolve_cred_path(envbuf, el + (_z & 0), pathbuf, cfg) in
  let flen = mp_read_file_nofollow(pathbuf + (_rp & 0), filebuf, 16383, cfg) in
  flen <= 0 ? 0 : mp_extract_secret(filebuf, flen, secbuf, cfg);

/// Returns nonzero when CLI argument p equals '--jwt-selftest'.
effect(mmap) fn mp_is_jwt_selftest(p:int) -> int =
  (mp_ub(p, 0) == 45 && mp_ub(p, 1) == 45 && mp_ub(p, 2) == 106 && mp_ub(p, 3) == 119 &&
   mp_ub(p, 4) == 116 && mp_ub(p, 5) == 45 && mp_ub(p, 6) == 115 && mp_ub(p, 7) == 101 &&
   mp_ub(p, 8) == 108 && mp_ub(p, 9) == 102 && mp_ub(p, 10) == 116 && mp_ub(p, 11) == 101 &&
   mp_ub(p, 12) == 115 && mp_ub(p, 13) == 116 && mp_ub(p, 14) == 0) ? 1 : 0;

/// Returns nonzero when CLI argument p equals '--print-jwt-test'.
effect(mmap) fn mp_is_print_jwt_test(p:int) -> int =
  (mp_ub(p, 0) == 45 && mp_ub(p, 1) == 45 && mp_ub(p, 2) == 112 && mp_ub(p, 3) == 114 &&
   mp_ub(p, 4) == 105 && mp_ub(p, 5) == 110 && mp_ub(p, 6) == 116 && mp_ub(p, 7) == 45 &&
   mp_ub(p, 8) == 106 && mp_ub(p, 9) == 119 && mp_ub(p, 10) == 116 && mp_ub(p, 11) == 45 &&
   mp_ub(p, 12) == 116 && mp_ub(p, 13) == 101 && mp_ub(p, 14) == 115 && mp_ub(p, 15) == 116 &&
   mp_ub(p, 16) == 0) ? 1 : 0;

/// Returns nonzero when CLI argument p equals '--build-jwt'.
effect(mmap) fn mp_is_build_jwt_run(p:int) -> int =
  (mp_ub(p, 0) == 45 && mp_ub(p, 1) == 45 && mp_ub(p, 2) == 98 && mp_ub(p, 3) == 117 &&
   mp_ub(p, 4) == 105 && mp_ub(p, 5) == 108 && mp_ub(p, 6) == 100 && mp_ub(p, 7) == 45 &&
   mp_ub(p, 8) == 106 && mp_ub(p, 9) == 119 && mp_ub(p, 10) == 116 && mp_ub(p, 11) == 45 &&
   mp_ub(p, 12) == 97 && mp_ub(p, 13) == 110 && mp_ub(p, 14) == 100 && mp_ub(p, 15) == 45 &&
   mp_ub(p, 16) == 114 && mp_ub(p, 17) == 117 && mp_ub(p, 18) == 110 && mp_ub(p, 19) == 0) ? 1 : 0;

/// Writes the 'abc' test fixture literal into buffer p.
effect(mmap) fn mp_put_abc(p:int) -> int =
  mp_sb(p, 0, 97) + mp_sb(p, 1, 98) + mp_sb(p, 2, 99);
/// Writes the synthetic env fixture string for JWT selftest into buffer p.
effect(mmap) fn mp_put_test_env(p:int) -> int =
  mp_sb(p, 0, 70) + mp_sb(p, 1, 79) + mp_sb(p, 2, 79) + mp_sb(p, 3, 61) +
  mp_sb(p, 4, 49) + mp_sb(p, 5, 10) + mp_sb(p, 6, 71) + mp_sb(p, 7, 87) +
  mp_sb(p, 8, 95) + mp_sb(p, 9, 83) + mp_sb(p, 10, 72) + mp_sb(p, 11, 65) +
  mp_sb(p, 12, 68) + mp_sb(p, 13, 79) + mp_sb(p, 14, 87) + mp_sb(p, 15, 95) +
  mp_sb(p, 16, 83) + mp_sb(p, 17, 69) + mp_sb(p, 18, 67) + mp_sb(p, 19, 82) +
  mp_sb(p, 20, 69) + mp_sb(p, 21, 84) + mp_sb(p, 22, 61) + mp_sb(p, 23, 34) +
  mp_sb(p, 24, 115) + mp_sb(p, 25, 101) + mp_sb(p, 26, 99) + mp_sb(p, 27, 34) +
  mp_sb(p, 28, 10);
/// Writes an empty env fixture string for JWT selftest into buffer p.
effect(mmap) fn mp_put_empty_env(p:int) -> int =
  mp_sb(p, 0, 71) + mp_sb(p, 1, 87) + mp_sb(p, 2, 95) + mp_sb(p, 3, 83) +
  mp_sb(p, 4, 72) + mp_sb(p, 5, 65) + mp_sb(p, 6, 68) + mp_sb(p, 7, 79) +
  mp_sb(p, 8, 87) + mp_sb(p, 9, 95) + mp_sb(p, 10, 83) + mp_sb(p, 11, 69) +
  mp_sb(p, 12, 67) + mp_sb(p, 13, 82) + mp_sb(p, 14, 69) + mp_sb(p, 15, 84) +
  mp_sb(p, 16, 61) + mp_sb(p, 17, 34) + mp_sb(p, 18, 34) + mp_sb(p, 19, 10);

/// Runs internal SHA-256, HMAC-SHA256, base64url, and JWT signing self-tests.
effect(mmap) fn mp_jwt_selftest(mem:int) -> int =
  let src = mem + 102912 in
  let out = mem + 104192 in
  let ctx = mem + 104576 in
  let pad = mem + 105088 in
  let cfg = mem + 105216 in
  let bcfg = mem + 107776 in
  let fbuf = mem + 86016 in
  let secbuf = mem + 102400 in
  let jwtbuf = mem + 103680 in
  let _a = mp_put_abc(src) in
  let _s = mp_sha256(src + (_a & 0), 3, out, ctx, pad, cfg) in
  let t1 = (mp_ub(out, 0) == 186 && mp_ub(out, 1) == 120 && mp_ub(out, 2) == 22 && mp_ub(out, 3) == 191 && mp_ub(out, 30) == 21 && mp_ub(out, 31) == 173 + (_s & 0)) ? 1 : 0 in
  let bl1 = mp_b64u_enc(src, 3, out, bcfg) in
  let t2 = (bl1 == 4 && mp_ub(out, 0) == 89 && mp_ub(out, 1) == 87 && mp_ub(out, 2) == 74 && mp_ub(out, 3) == 106) ? 1 : 0 in
  let bl2 = mp_b64u_enc(src, 1, out, bcfg) in
  let t3 = (bl2 == 2 && mp_ub(out, 0) == 89 && mp_ub(out, 1) == 81) ? 1 : 0 in
  let _te = mp_put_test_env(fbuf) in
  let sn1 = mp_extract_secret(fbuf + (_te & 0), 29, secbuf, cfg) in
  let t4 = (sn1 == 3 && mp_ub(secbuf, 0) == 115 && mp_ub(secbuf, 1) == 101 && mp_ub(secbuf, 2) == 99) ? 1 : 0 in
  let _ee = mp_put_empty_env(fbuf) in
  let sn2 = mp_extract_secret(fbuf + (_ee & 0), 20, secbuf, cfg) in
  let t5 = sn2 == 0 ? 1 : 0 in
  let _a2 = mp_put_abc(secbuf) in
  let jl = mp_build_jwt(secbuf + (_a2 & 0), 3, 1700000000, mem) in
  let t6 = (jl > 100 && mp_ub(jwtbuf, 0) == 101 && mp_ub(jwtbuf, 1) == 121 && mp_ub(jwtbuf, 36) == 46) ? 1 : 0 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 in
  sum == 6 ? 0 : (20 + sum);

/// Executes rounds of mesh HTTP probe cases against port and prints summary metrics.
effect(net_tcp, read, write, close, clock_gettime, mmap, exit_group)
fn mp_exec_probe(mem:int, port:int, jwt:int, jlen:int, rounds:int) -> int =
  let nr = rounds < 1 ? 1 : (rounds > 32 ? 32 : rounds) in
  let total = nr * 34 in
  let ctx = mem + 17280 in
  let _u = buf_set_u64(ctx, 0, mem) + buf_set_u64(ctx, 8, port) + buf_set_u64(ctx, 16, jwt) + buf_set_u64(ctx, 24, jlen) in
  let passed = iterate(mp_run_one_s, total, 0 + (_u & 0), ctx) in
  let lats = mem + 32768 in
  let cfg = mem + 16384 in
  let tmp = mem + 17408 in
  let out = mem + 17536 in
  let _so = mp_sort(lats, total, cfg) in
  let p50 = buf_u64(lats, (total / 2) * 8) in
  let p95 = buf_u64(lats, ((total * 95) / 100) * 8) in
  let mx = buf_u64(lats, (total - 1) * 8) in
  let ok = passed == total ? 1 : 0 in
  let _w0 = sys_write(1, ok == 1 ? "MESH_PROBE_OK passed=" : "MESH_PROBE_FAIL passed=", ok == 1 ? 21 : 23) in
  let _w1 = mp_write_u64(1, passed, tmp, out, cfg) in
  let _w2 = sys_write(1, "/", 1) in
  let _w3 = mp_write_u64(1, total, tmp, out, cfg) in
  let _w4 = sys_write(1, " p50_us=", 8) in
  let _w5 = mp_write_u64(1, p50, tmp, out, cfg) in
  let _w6 = sys_write(1, " p95_us=", 8) in
  let _w7 = mp_write_u64(1, p95, tmp, out, cfg) in
  let _w8 = sys_write(1, " max_us=", 8) in
  let _w9 = mp_write_u64(1, mx, tmp, out, cfg) in
  let _w10 = sys_write(1, "\n", 1) in
  sys_exit((ok == 1 ? 0 : 1) + ((_so + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10) & 0));

/// Allocates arena memory, ignores SIGPIPE, and dispatches probe or selftest CLI modes.
effect(net_tcp, openat, read, write, close, clock_gettime, mmap, exit_group, proc)
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let act = mem + 17152 in
  let _sp = mp_ignore_sigpipe(act) in
  let argc = cli_argc() in
  (argc >= 2 && mp_ub(cli_argv_ptr(1), 0) == 45 && mp_ub(cli_argv_ptr(1), 1) == 45 && mp_ub(cli_argv_ptr(1), 2) == 115 && mp_ub(cli_argv_ptr(1), 3) == 101 && mp_ub(cli_argv_ptr(1), 4) == 108 && mp_ub(cli_argv_ptr(1), 5) == 102 && mp_ub(cli_argv_ptr(1), 10) == 0) ? (
    let rc = mp_selftest(mem) in
    let _w = sys_write(1, rc == 0 ? "MESH_PROBE_SELFTEST_OK checks=8\n" : "MESH_PROBE_SELFTEST_FAIL\n", rc == 0 ? 32 : 25) in
    sys_exit(rc + ((_sp + _w) & 0))
  ) :
  (argc >= 2 && mp_is_jwt_selftest(cli_argv_ptr(1)) == 1) ? (
    let rc = mp_jwt_selftest(mem) in
    let _w = sys_write(1, rc == 0 ? "MESH_PROBE_JWT_SELFTEST_OK checks=6\n" : "MESH_PROBE_JWT_SELFTEST_FAIL\n", rc == 0 ? 36 : 29) in
    sys_exit(rc + ((_sp + _w) & 0))
  ) :
  (argc >= 4 && mp_is_print_jwt_test(cli_argv_ptr(1)) == 1) ? (
    let sp = cli_argv_ptr(2) in
    let slen = mp_cstr_len(sp) in
    let ep = mp_parse_int(cli_argv_ptr(3), 12) in
    let jl = mp_build_jwt(sp, slen, ep, mem) in
    let jwtbuf = mem + 103680 in
    let _w0 = sys_write(1, jwtbuf, jl) in
    let _w1 = sys_write(1, "\n", 1) in
    sys_exit(0 + ((_sp + _w0 + _w1) & 0))
  ) :
  (argc >= 3 && mp_is_build_jwt_run(cli_argv_ptr(1)) == 1) ? (
    let port = mp_parse_int(cli_argv_ptr(2), 6) in
    let rounds = argc >= 4 ? mp_parse_int(cli_argv_ptr(3), 4) : 1 in
    let slen = mp_load_secret(mem) in
    slen <= 0 ? (
      let _w = sys_write(2, "MESH_PROBE_WRAPPER_ERR missing GW_SHADOW_SECRET\n", 48) in
      sys_exit(2 + ((_sp + _w) & 0))
    ) : (
      let now_ep = mp_now_epoch(mem + 104256) in
      let jl = mp_build_jwt(mem + 102400, slen, now_ep, mem) in
      mp_exec_probe(mem, port, mem + 103680, jl, rounds) + (_sp & 0)
    )
  ) : (
    argc < 3 ? (
      let _w = sys_write(2, "usage: slteshka_mesh_probe <port> <jwt> [rounds] | --build-jwt-and-run <port> [rounds]\n", 87) in
      sys_exit(2 + (_w & 0))
    ) : (
      let port = mp_parse_int(cli_argv_ptr(1), 6) in
      let jwt = cli_argv_ptr(2) in
      let jlen = mp_cstr_len(jwt) in
      let rounds = argc >= 4 ? mp_parse_int(cli_argv_ptr(3), 4) : 1 in
      mp_exec_probe(mem, port, jwt, jlen, rounds) + (_sp & 0)
    )
  );
