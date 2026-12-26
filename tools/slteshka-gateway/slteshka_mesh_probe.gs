// tools/slteshka-gateway/slteshka_mesh_probe.gs
// DE2-SLTESHA-GW-MESH-E2E-PROBE-V1 (salts=134501..134520)
// Standalone pure-GS zero-libc E2E mesh probe for de2 slteshka-gateway-gs-shadow (:18094).
// Uses SO_RCVTIMEO/SO_SNDTIMEO, SIGPIPE=SIG_IGN, write_all (EINTR/EAGAIN), O_NOFOLLOW (openat=0).
// CLI:
//   --selftest
//   <port> <jwt> [rounds]

effect(mmap) fn mp_ub(p:int, i:int) -> int = buf_byte(p, i);
effect(mmap) fn mp_sb(p:int, i:int, v:int) -> int = buf_set_byte(p, i, v & 255);
effect(mmap) fn mp_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (mp_ub(p, i) == 0 ? i : (0 - 1));
effect(mmap) fn mp_cstr_len(p:int) -> int =
  let r = iterate(mp_cstr_len_s, 1024, (0 - 1), p) in
  r < 0 ? 0 : r;

effect(mmap) fn mp_parse_int_s(acc:int, i:int, p:int) -> int =
  let val = acc >> 1 in
  let stop = acc & 1 in
  stop != 0 ? acc : (
    let c = mp_ub(p, i) in
    (c >= 48 && c <= 57) ? (((val * 10) + (c - 48)) << 1) : ((val << 1) | 1)
  );
effect(mmap) fn mp_parse_int(p:int, maxn:int) -> int =
  (iterate(mp_parse_int_s, maxn, 0, p)) >> 1;

effect(proc, mmap) fn mp_ignore_sigpipe(act:int) -> int =
  let _z = buf_set_u64(act, 0, 1) + buf_set_u64(act, 8, 0) + buf_set_u64(act, 16, 0) + buf_set_u64(act, 24, 0) in
  sys_rt_sigaction(13, act + (_z & 0), 0, 8);

effect(net_tcp, mmap) fn mp_set_timeouts(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u0 = buf_set_u64(tv, 0, secs) in
  let u1 = buf_set_u64(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
  (r1 + r2) & 0;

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

effect(net_tcp, write, mmap) fn mp_write_all(fd:int, buf:int, len:int, wctx:int) -> int =
  len <= 0 ? 0 : (
    let _init = buf_set_u64(wctx, 0, fd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, len) + buf_set_u64(wctx, 24, 0) + buf_set_u64(wctx, 32, 0) in
    let _n = iterate(mp_write_all_s, 32, 0 + (_init & 0), wctx) in
    let err = buf_u64(wctx, 32) in
    let off = buf_u64(wctx, 24) in
    (err == 0 && off == len) ? (off + (_n & 0)) : (0 - 1)
  );

effect(mmap) fn mp_parse_http_status(buf:int, n:int) -> int =
  (n >= 12 && mp_ub(buf, 0) == 72 && mp_ub(buf, 1) == 84 && mp_ub(buf, 2) == 84 && mp_ub(buf, 3) == 80 && mp_ub(buf, 4) == 47 && mp_ub(buf, 8) == 32) ? (
    let d0 = mp_ub(buf, 9) - 48 in
    let d1 = mp_ub(buf, 10) - 48 in
    let d2 = mp_ub(buf, 11) - 48 in
    (d0 >= 1 && d0 <= 5 && d1 >= 0 && d1 <= 9 && d2 >= 0 && d2 <= 9) ? (d0 * 100 + d1 * 10 + d2) : 0
  ) : 0;

effect(mmap) fn mp_status_ok(code:int, mode:int) -> int =
  mode == 0 ? (code == 200 ? 1 : 0) :
  mode == 1 ? (code == 403 ? 1 : 0) :
  mode == 2 ? (code == 404 ? 1 : 0) :
  mode == 3 ? (code == 401 ? 1 : 0) :
  mode == 4 ? ((code == 200 || code == 404) ? 1 : 0) :
  0;

effect(mmap) fn mp_u64_to_dec_s(acc:int, i:int, cfg:int) -> int =
  let v = acc >> 8 in
  let len = acc & 255 in
  let out = buf_u64(cfg, 0) in
  (v == 0 && len > 0) ? acc : (
    let d = v - (v / 10) * 10 in
    let _s = mp_sb(out, i, 48 + d) in
    ((v / 10) << 8) | (len + 1 + (_s & 0))
  );
effect(mmap) fn mp_rev_s(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 0) in
  let dst = buf_u64(cfg, 8) in
  let n = buf_u64(cfg, 16) in
  acc + (mp_sb(dst, i, mp_ub(src, n - 1 - i)) & 0);
effect(write, mmap) fn mp_write_u64(fd:int, val:int, tmp:int, out:int, cfg:int) -> int =
  let _c = buf_set_u64(cfg, 0, tmp) in
  let r = iterate(mp_u64_to_dec_s, 20, ((val << 8) | 0) + (_c & 0), cfg) in
  let n = r & 255 in
  let _c2 = buf_set_u64(cfg, 0, tmp) + buf_set_u64(cfg, 8, out) + buf_set_u64(cfg, 16, n) in
  let _rv = iterate(mp_rev_s, n, 0 + (_c2 & 0), cfg) in
  sys_write(fd, out + (_rv & 0), n);

effect(clock_gettime, mmap) fn mp_now_us(ts:int) -> int =
  let _r = sys_clock_gettime(1, ts) in
  let sec = buf_u64(ts, 0) in
  let nsec = buf_u64(ts, 8) in
  (sec * 1000000) + (nsec / 1000) + (_r & 0);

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

effect(net_tcp, write, mmap) fn mp_send_req(fd:int, case_id:int, jwt:int, jlen:int, wctx:int) -> int =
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
    let _w1 = sys_write(fd, "GET /api/notification/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-njwt\r\nAuthorization: Bearer ", 101) in
    let _w2 = mp_write_all(fd, jwt, jlen, wctx) in
    let _w3 = sys_write(fd, "\r\nConnection: close\r\n\r\n", 23) in
    (_w1 > 0 && _w2 > 0 && _w3 > 0) ? 1 : 0
  ) :
  case_id == 6 ? (
    sys_write(fd, "GET /api/transport-accounting/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-t401\r\nConnection: close\r\n\r\n", 108) == 108 ? 1 : 0
  ) :
  case_id == 7 ? (
    let _w1 = sys_write(fd, "GET /api/transport-accounting/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-tjwt\r\nAuthorization: Bearer ", 109) in
    let _w2 = mp_write_all(fd, jwt, jlen, wctx) in
    let _w3 = sys_write(fd, "\r\nConnection: close\r\n\r\n", 23) in
    (_w1 > 0 && _w2 > 0 && _w3 > 0) ? 1 : 0
  ) :
  case_id == 8 ? (
    sys_write(fd, "GET /api/logistics/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-l401\r\nConnection: close\r\n\r\n", 97) == 97 ? 1 : 0
  ) :
  case_id == 9 ? (
    let _w1 = sys_write(fd, "GET /api/logistics/health HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-ljwt\r\nAuthorization: Bearer ", 98) in
    let _w2 = mp_write_all(fd, jwt, jlen, wctx) in
    let _w3 = sys_write(fd, "\r\nConnection: close\r\n\r\n", 23) in
    (_w1 > 0 && _w2 > 0 && _w3 > 0) ? 1 : 0
  ) :
  case_id == 10 ? (
    sys_write(fd, "GET /api/onec/status HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-o401\r\nConnection: close\r\n\r\n", 92) == 92 ? 1 : 0
  ) :
  (
    let _w1 = sys_write(fd, "GET /api/onec/status HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Request-Id: mp-ojwt\r\nAuthorization: Bearer ", 93) in
    let _w2 = mp_write_all(fd, jwt, jlen, wctx) in
    let _w3 = sys_write(fd, "\r\nConnection: close\r\n\r\n", 23) in
    (_w1 > 0 && _w2 > 0 && _w3 > 0) ? 1 : 0
  );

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
  cid == 10 ? 3 : 0;

effect(mmap) fn mp_sort_inner_s(acc:int, j:int, arr:int) -> int =
  let a = buf_u64(arr, j * 8) in
  let b = buf_u64(arr, (j + 1) * 8) in
  a > b ? (
    let _s = buf_set_u64(arr, j * 8, b) + buf_set_u64(arr, (j + 1) * 8, a) in
    acc + (_s & 0)
  ) : acc;
effect(mmap) fn mp_sort_outer_s(acc:int, i:int, scfg:int) -> int =
  let arr = buf_u64(scfg, 0) in
  let n = buf_u64(scfg, 8) in
  n <= 1 ? acc : iterate(mp_sort_inner_s, n - 1, acc + (i & 0), arr);
effect(mmap) fn mp_sort(arr:int, n:int, scfg:int) -> int =
  let _u = buf_set_u64(scfg, 0, arr) + buf_set_u64(scfg, 8, n) in
  n <= 1 ? 0 : iterate(mp_sort_outer_s, n, 0 + (_u & 0), scfg);

effect(net_tcp, read, write, close, clock_gettime, mmap) fn mp_run_one_s(passed:int, idx:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let port = buf_u64(ctx, 8) in
  let jwt = buf_u64(ctx, 16) in
  let jlen = buf_u64(ctx, 24) in
  let total_cases = 12 in
  let cid = idx - (idx / total_cases) * total_cases in
  let resp = mem + 8192 in
  let addr = mem + 16640 in
  let tv = mem + 16768 in
  let wctx = mem + 16896 in
  let ts = mem + 17024 in
  let lats = mem + 32768 in
  let t0 = mp_now_us(ts) in
  let fd = mp_sock_connect(port, addr, tv) in
  fd < 0 ? passed : (
    let wr = mp_send_req(fd, cid, jwt, jlen, wctx) in
    let nr = wr > 0 ? sys_read(fd, resp, 4096) : 0 in
    let _cl = sys_close(fd) in
    let t1 = mp_now_us(ts) in
    let dt = t1 > t0 ? (t1 - t0) : 0 in
    let _sl = idx < 1024 ? buf_set_u64(lats, idx * 8, dt) : 0 in
    let st = nr > 0 ? mp_parse_http_status(resp, nr) : 0 in
    let ok = mp_status_ok(st, mp_case_mode(cid)) in
    passed + ok + ((_cl + _sl) & 0)
  );

effect(mmap) fn mp_put_http_status(b:int, d0:int, d1:int, d2:int) -> int =
  mp_sb(b, 0, 72) + mp_sb(b, 1, 84) + mp_sb(b, 2, 84) + mp_sb(b, 3, 80) +
  mp_sb(b, 4, 47) + mp_sb(b, 5, 49) + mp_sb(b, 6, 46) + mp_sb(b, 7, 49) +
  mp_sb(b, 8, 32) + mp_sb(b, 9, d0) + mp_sb(b, 10, d1) + mp_sb(b, 11, d2) +
  mp_sb(b, 12, 32) + mp_sb(b, 13, 79) + mp_sb(b, 14, 75);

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
  let sum = t1 + t2 + t3 + t4 + t5 + t6 in
  sum == 6 ? 0 : (10 + sum);

effect(net_tcp, read, write, close, clock_gettime, mmap, exit_group, proc)
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let act = mem + 17152 in
  let _sp = mp_ignore_sigpipe(act) in
  let argc = cli_argc() in
  (argc >= 2 && mp_ub(cli_argv_ptr(1), 0) == 45 && mp_ub(cli_argv_ptr(1), 1) == 45 && mp_ub(cli_argv_ptr(1), 2) == 115 && mp_ub(cli_argv_ptr(1), 3) == 101 && mp_ub(cli_argv_ptr(1), 4) == 108 && mp_ub(cli_argv_ptr(1), 5) == 102 && mp_ub(cli_argv_ptr(1), 10) == 0) ? (
    let rc = mp_selftest(mem) in
    let _w = sys_write(1, rc == 0 ? "MESH_PROBE_SELFTEST_OK checks=6\n" : "MESH_PROBE_SELFTEST_FAIL\n", rc == 0 ? 32 : 25) in
    sys_exit(rc + ((_sp + _w) & 0))
  ) : (
    argc < 3 ? (
      let _w = sys_write(2, "usage: slteshka_mesh_probe <port> <jwt> [rounds]\n", 49) in
      sys_exit(2 + (_w & 0))
    ) : (
      let port = mp_parse_int(cli_argv_ptr(1), 6) in
      let jwt = cli_argv_ptr(2) in
      let jlen = mp_cstr_len(jwt) in
      let rounds = argc >= 4 ? mp_parse_int(cli_argv_ptr(3), 4) : 1 in
      let nr = rounds < 1 ? 1 : (rounds > 80 ? 80 : rounds) in
      let total = nr * 12 in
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
      sys_exit((ok == 1 ? 0 : 1) + ((_so + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10) & 0))
    )
  );
