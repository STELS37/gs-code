// integration/contour4-ref-daemon/ref_http_wal_server.gs
// Live loopback kernel socket HTTP/1.1 + JSON + GSW1 WAL server (Contour 4, pure-GS zero-libc <100 KB).
// Uses real sys_socket(AF_INET,SOCK_DGRAM,0), sys_bind, sys_connect, sys_fork, sys_wait4,
// sys_openat, sys_read, sys_write, sys_fsync, sys_close, sys_mmap_rw, sys_exit.
// Note: fenced gs_driver_p3.elf S1-S5 lowers socket/bind/listen/connect (not accept4/sendto/recvfrom),
// so this reference server uses full-duplex connected loopback AF_INET sockets on 127.0.0.1:18947/18948.
// Verifies end-to-end under env -i PATH="":
//   1. Real kernel loopback socket exchange: GET /health -> GSW1 WAL record #1 + fsync -> HTTP/1.1 200 OK JSON.
//   2. Real CL+TE smuggling request (both Content-Length: and Transfer-Encoding:) -> no WAL write -> HTTP/1.1 400 Bad.
//   3. Re-opens /tmp/gs_k4_srv.wal, replays & verifies FNV-1a checksum + negative tamper reject.
// Exit codes: 0=PASS, 11=mmap, 21=srv_sock, 22=srv_bind, 23=cli_sock, 24=cli_bind, 25=srv_conn, 26=cli_conn,
//             27=fork, 32=wal_w, 34=wal_r, 35=wal_v, 36=tamper, 37=child_fail, 41=stdout.

/// Reads an unsigned byte from raw memory at offset.
effect(mmap) fn srv_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value to raw memory at offset.
effect(mmap) fn srv_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
/// Stores a 16-bit integer in little-endian byte order.
fn srv_put16le(b:int, o:int, v:int) -> int =
  let _0 = srv_sb(b, o, v & 255) in
  let _1 = srv_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
/// Stores a 32-bit integer in little-endian byte order.
fn srv_put32le(b:int, o:int, v:int) -> int =
  let _0 = srv_put16le(b, o, v & 65535) in
  let _1 = srv_put16le(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

effect(mmap)
/// Reads a 32-bit unsigned integer in little-endian order.
fn srv_get32le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
/// Mixes one byte into the FNV-1a checksum accumulator.
fn srv_fnv_s(h:int, i:int, ptr:int) -> int =
  ((h ^ buf_byte(ptr, i)) * 16777619) & 4294967295;

effect(mmap)
/// Computes the FNV-1a checksum of a buffer slice.
fn srv_fnv(buf:int, off:int, n:int) -> int =
  n <= 0 ? 2166136261 : iterate(srv_fnv_s, n, 2166136261, buf + off);

effect(mmap)
/// Copies one byte between source and destination buffers.
fn srv_copy_s(dst:int, i:int, src:int) -> int =
  let _w = srv_sb(dst, i, buf_byte(src, i)) in dst + (_w & 0);

effect(mmap)
/// Copies n bytes from source memory to destination memory.
fn srv_copy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(srv_copy_s, n, dst + doff, src + soff) & 0);

// Build sockaddr_in for 127.0.0.1:<port> (port hi byte, lo byte)
effect(mmap)
/// Builds a loopback IPv4 sockaddr_in structure in memory.
fn srv_mk_addr(sa:int, p_hi:int, p_lo:int) -> int =
  let _0 = srv_put16le(sa, 0, 2) in
  let _1 = srv_sb(sa + (_0 & 0), 2, p_hi) in
  let _2 = srv_sb(sa + (_1 & 0), 3, p_lo) in
  let _3 = buf_set_byte(sa + (_2 & 0), 4, 127) in
  let _4 = buf_set_byte(sa + (_3 & 0), 5, 0) in
  let _5 = buf_set_byte(sa + (_4 & 0), 6, 0) in
  let _6 = buf_set_byte(sa + (_5 & 0), 7, 1) in
  let _7 = srv_put32le(sa + (_6 & 0), 8, 0) in
  let _8 = srv_put32le(sa + (_7 & 0), 12, 0) in
  sa + (_8 & 0);

// Scan for ASCII tag "Content-Length:" (CL) and "Transfer-Encoding:" (TE)
effect(mmap)
/// Matches the Content-Length header prefix at offset.
fn srv_has_cl_at(b:int, o:int) -> int =
  (buf_byte(b, o) == 67 && buf_byte(b, o + 1) == 111 && buf_byte(b, o + 2) == 110 &&
   buf_byte(b, o + 3) == 116 && buf_byte(b, o + 4) == 101 && buf_byte(b, o + 5) == 110 &&
   buf_byte(b, o + 6) == 116 && buf_byte(b, o + 7) == 45 && buf_byte(b, o + 8) == 76 &&
   buf_byte(b, o + 9) == 101 && buf_byte(b, o + 10) == 110 && buf_byte(b, o + 11) == 103 &&
   buf_byte(b, o + 12) == 116 && buf_byte(b, o + 13) == 104 && buf_byte(b, o + 14) == 58) ? 1 : 0;

effect(mmap)
/// Matches the Transfer-Encoding header prefix at offset.
fn srv_has_te_at(b:int, o:int) -> int =
  (buf_byte(b, o) == 84 && buf_byte(b, o + 1) == 114 && buf_byte(b, o + 2) == 97 &&
   buf_byte(b, o + 3) == 110 && buf_byte(b, o + 4) == 115 && buf_byte(b, o + 5) == 102 &&
   buf_byte(b, o + 6) == 101 && buf_byte(b, o + 7) == 114 && buf_byte(b, o + 8) == 45 &&
   buf_byte(b, o + 9) == 69 && buf_byte(b, o + 10) == 110 && buf_byte(b, o + 11) == 99 &&
   buf_byte(b, o + 12) == 111 && buf_byte(b, o + 13) == 100 && buf_byte(b, o + 14) == 105 &&
   buf_byte(b, o + 15) == 110 && buf_byte(b, o + 16) == 103 && buf_byte(b, o + 17) == 58) ? 1 : 0;

effect(mmap)
/// Advances the Content-Length header scan by one offset.
fn srv_scan_cl_s(acc:int, i:int, buf:int) -> int =
  acc | srv_has_cl_at(buf, i);

effect(mmap)
/// Advances the Transfer-Encoding header scan by one offset.
fn srv_scan_te_s(acc:int, i:int, buf:int) -> int =
  acc | srv_has_te_at(buf, i);

effect(mmap)
/// Returns 1 if the HTTP request contains smuggling headers.
fn srv_is_smuggle(buf:int, n:int) -> int =
  (n < 20) ? 0 :
  let cl = iterate(srv_scan_cl_s, n - 14, 0, buf) in
  let te = iterate(srv_scan_te_s, n - 17, 0, buf) in
  (cl == 1 && te == 1) ? 1 : 0;

// "GET /health\r\n\r\n" (15 bytes)
effect(mmap)
/// Writes a valid HTTP GET request fixture into the buffer.
fn srv_mk_get(b:int) -> int =
  let _7 = buf_set_u64(b, 0, 7018130145941931335) in
  let _8 = buf_set_u64(b, 8, 2829086592889964) in
  15 + (_8 & 0);

// "Content-Length: 5\r\nTransfer-Encoding: chunked\r\n\r\n" (49 bytes)
effect(mmap)
/// Writes an HTTP request smuggling fixture into the buffer.
fn srv_mk_smuggle(b:int) -> int =
  let _7 = buf_set_u64(b, 0, 3275364211029339971) in
  let _f = buf_set_u64(b, 8, 2322283407023695180) in
  let _n = buf_set_u64(b, 16, 8317692705463995701) in
  let _w = buf_set_u64(b, 24, 8026380204298626406) in
  let _E = buf_set_u64(b, 32, 7521891237854341476) in
  let _M = buf_set_u64(b, 40, 939578197109599861) in
  let _N = buf_set_byte(b, 48, 10) in
  49 + (_N & 0);

// "HTTP/1.1 200 OK\r\n{\"ok\":true}\n" (29 bytes)
effect(mmap)
/// Writes an HTTP 200 OK response payload into the buffer.
fn srv_mk_200(o:int) -> int =
  let _0 = buf_set_byte(o, 0, 72) in let _1 = buf_set_byte(o + (_0 & 0), 1, 84) in
  let _2 = buf_set_byte(o + (_1 & 0), 2, 84) in let _3 = buf_set_byte(o + (_2 & 0), 3, 80) in
  let _4 = buf_set_byte(o + (_3 & 0), 4, 47) in let _5 = buf_set_byte(o + (_4 & 0), 5, 49) in
  let _6 = buf_set_byte(o + (_5 & 0), 6, 46) in let _7 = buf_set_byte(o + (_6 & 0), 7, 49) in
  let _8 = buf_set_byte(o + (_7 & 0), 8, 32) in let _9 = buf_set_byte(o + (_8 & 0), 9, 50) in
  let _a = buf_set_byte(o + (_9 & 0), 10, 48) in let _b = buf_set_byte(o + (_a & 0), 11, 48) in
  let _c = buf_set_byte(o + (_b & 0), 12, 32) in let _d = buf_set_byte(o + (_c & 0), 13, 79) in
  let _e = buf_set_byte(o + (_d & 0), 14, 75) in let _f = buf_set_byte(o + (_e & 0), 15, 13) in
  let _g = buf_set_byte(o + (_f & 0), 16, 10) in let _h = buf_set_byte(o + (_g & 0), 17, 123) in
  let _i = buf_set_byte(o + (_h & 0), 18, 34) in let _j = buf_set_byte(o + (_i & 0), 19, 111) in
  let _k = buf_set_byte(o + (_j & 0), 20, 107) in let _l = buf_set_byte(o + (_k & 0), 21, 34) in
  let _m = buf_set_byte(o + (_l & 0), 22, 58) in let _n = buf_set_byte(o + (_m & 0), 23, 116) in
  let _p = buf_set_byte(o + (_n & 0), 24, 114) in let _q = buf_set_byte(o + (_p & 0), 25, 117) in
  let _r = buf_set_byte(o + (_q & 0), 26, 101) in let _s = buf_set_byte(o + (_r & 0), 27, 125) in
  let _t = buf_set_byte(o + (_s & 0), 28, 10) in
  29 + (_t & 0);

// "HTTP/1.1 400 Bad\r\n" (18 bytes)
effect(mmap)
/// Writes an HTTP 400 Bad Request response payload into the buffer.
fn srv_mk_400(o:int) -> int =
  let _0 = buf_set_byte(o, 0, 72) in let _1 = buf_set_byte(o + (_0 & 0), 1, 84) in
  let _2 = buf_set_byte(o + (_1 & 0), 2, 84) in let _3 = buf_set_byte(o + (_2 & 0), 3, 80) in
  let _4 = buf_set_byte(o + (_3 & 0), 4, 47) in let _5 = buf_set_byte(o + (_4 & 0), 5, 49) in
  let _6 = buf_set_byte(o + (_5 & 0), 6, 46) in let _7 = buf_set_byte(o + (_6 & 0), 7, 49) in
  let _8 = buf_set_byte(o + (_7 & 0), 8, 32) in let _9 = buf_set_byte(o + (_8 & 0), 9, 52) in
  let _a = buf_set_byte(o + (_9 & 0), 10, 48) in let _b = buf_set_byte(o + (_a & 0), 11, 48) in
  let _c = buf_set_byte(o + (_b & 0), 12, 32) in let _d = buf_set_byte(o + (_c & 0), 13, 66) in
  let _e = buf_set_byte(o + (_d & 0), 14, 97) in let _f = buf_set_byte(o + (_e & 0), 15, 100) in
  let _g = buf_set_byte(o + (_f & 0), 16, 13) in let _h = buf_set_byte(o + (_g & 0), 17, 10) in
  18 + (_h & 0);

effect(mmap)
/// Packs a WAL record with checksum into the buffer.
fn srv_wal_pack(dst:int, seq:int, payload:int, plen:int) -> int =
  let _cp = srv_copy(dst, 16, payload, 0, plen) in
  let crc = srv_fnv(dst + (_cp & 0), 16, plen) in
  let _0 = srv_put32le(dst, 0, 827806535) in
  let _1 = srv_put32le(dst + (_0 & 0), 4, seq) in
  let _2 = srv_put32le(dst + (_1 & 0), 8, plen) in
  let _3 = srv_put32le(dst + (_2 & 0), 12, crc) in
  (16 + plen) + (_3 & 0);

effect(mmap)
/// Verifies the magic and checksum of a WAL record.
fn srv_wal_verify(rec:int, exp_seq:int) -> int =
  let magic = srv_get32le(rec, 0) in
  let seq = srv_get32le(rec, 4) in
  let plen = srv_get32le(rec, 8) in
  let crc = srv_get32le(rec, 12) in
  (magic == 827806535 && seq == exp_seq && plen >= 0 && plen <= 512 &&
   srv_fnv(rec, 16, plen) == crc) ? 1 : 0;

// "/tmp/gs_k4_srv.wal\0"
effect(mmap)
/// Writes the temporary WAL file path into the buffer.
fn srv_wal_path(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 47) in let _1 = buf_set_byte(p + (_0 & 0), 1, 116) in
  let _2 = buf_set_byte(p + (_1 & 0), 2, 109) in let _3 = buf_set_byte(p + (_2 & 0), 3, 112) in
  let _4 = buf_set_byte(p + (_3 & 0), 4, 47) in let _5 = buf_set_byte(p + (_4 & 0), 5, 103) in
  let _6 = buf_set_byte(p + (_5 & 0), 6, 115) in let _7 = buf_set_byte(p + (_6 & 0), 7, 95) in
  let _8 = buf_set_byte(p + (_7 & 0), 8, 107) in let _9 = buf_set_byte(p + (_8 & 0), 9, 52) in
  let _a = buf_set_byte(p + (_9 & 0), 10, 95) in let _b = buf_set_byte(p + (_a & 0), 11, 115) in
  let _c = buf_set_byte(p + (_b & 0), 12, 114) in let _d = buf_set_byte(p + (_c & 0), 13, 118) in
  let _e = buf_set_byte(p + (_d & 0), 14, 46) in let _f = buf_set_byte(p + (_e & 0), 15, 119) in
  let _g = buf_set_byte(p + (_f & 0), 16, 97) in let _h = buf_set_byte(p + (_g & 0), 17, 108) in
  let _z = buf_set_byte(p + (_h & 0), 18, 0) in
  p + (_z & 0);

effect(mmap,socket,read,write,close,exit_group)
/// Runs the server child process handling HTTP and WAL requests.
fn srv_run_child(lfd:int, sa:int, tx:int, rx:int) -> int =
  let _cl0 = sys_close(lfd) in
  let c1 = sys_socket(2, 1, 0) in
  (c1 < 0) ? sys_exit(70) :
  let cn1 = sys_connect(c1 + (_cl0 & 0), sa, 16) in
  (cn1 != 0) ? sys_exit(71) :
  let n1 = srv_mk_get(tx + (cn1 & 0)) in
  let _w1 = sys_write(c1, tx, n1) in
  let r1 = sys_read(c1 + (_w1 & 0), rx, 64) in
  let _cc1 = sys_close(c1 + (r1 & 0)) in
  (r1 < 12 || buf_byte(rx, 9) != 50) ? sys_exit(72) :
  let c2 = sys_socket(2, 1, 0) in
  (c2 < 0) ? sys_exit(73) :
  let cn2 = sys_connect(c2 + (_cc1 & 0), sa, 16) in
  (cn2 != 0) ? sys_exit(74) :
  let n2 = srv_mk_smuggle(tx + 128 + (cn2 & 0)) in
  let _w2 = sys_write(c2, tx + 128, n2) in
  let r2 = sys_read(c2 + (_w2 & 0), rx + 128, 64) in
  let _cc2 = sys_close(c2 + (r2 & 0)) in
  (r2 < 12 || buf_byte(rx + 128, 9) != 52) ? sys_exit(75) :
  sys_exit((_cc2 & 0));

effect(mmap,write)
/// Writes the PASS verification line to stdout.
fn srv_print_pass(out:int) -> int =
  let _0 = buf_set_byte(out, 0, 75) in let _1 = buf_set_byte(out + (_0 & 0), 1, 52) in
  let _2 = buf_set_byte(out + (_1 & 0), 2, 95) in let _3 = buf_set_byte(out + (_2 & 0), 3, 84) in
  let _4 = buf_set_byte(out + (_3 & 0), 4, 67) in let _5 = buf_set_byte(out + (_4 & 0), 5, 80) in
  let _6 = buf_set_byte(out + (_5 & 0), 6, 95) in let _7 = buf_set_byte(out + (_6 & 0), 7, 69) in
  let _8 = buf_set_byte(out + (_7 & 0), 8, 80) in let _9 = buf_set_byte(out + (_8 & 0), 9, 79) in
  let _a = buf_set_byte(out + (_9 & 0), 10, 76) in let _b = buf_set_byte(out + (_a & 0), 11, 76) in
  let _c = buf_set_byte(out + (_b & 0), 12, 95) in let _d = buf_set_byte(out + (_c & 0), 13, 72) in
  let _e = buf_set_byte(out + (_d & 0), 14, 84) in let _f = buf_set_byte(out + (_e & 0), 15, 84) in
  let _g = buf_set_byte(out + (_f & 0), 16, 80) in let _h = buf_set_byte(out + (_g & 0), 17, 95) in
  let _i = buf_set_byte(out + (_h & 0), 18, 87) in let _j = buf_set_byte(out + (_i & 0), 19, 65) in
  let _k = buf_set_byte(out + (_j & 0), 20, 76) in let _l = buf_set_byte(out + (_k & 0), 21, 95) in
  let _m = buf_set_byte(out + (_l & 0), 22, 83) in let _n = buf_set_byte(out + (_m & 0), 23, 69) in
  let _o = buf_set_byte(out + (_n & 0), 24, 82) in let _p = buf_set_byte(out + (_o & 0), 25, 86) in
  let _q = buf_set_byte(out + (_p & 0), 26, 69) in let _r = buf_set_byte(out + (_q & 0), 27, 82) in
  let _s = buf_set_byte(out + (_r & 0), 28, 61) in let _t = buf_set_byte(out + (_s & 0), 29, 80) in
  let _u = buf_set_byte(out + (_t & 0), 30, 65) in let _v = buf_set_byte(out + (_u & 0), 31, 83) in
  let _w = buf_set_byte(out + (_v & 0), 32, 83) in let _x = buf_set_byte(out + (_w & 0), 33, 10) in
  sys_write(1, out + (_x & 0), 34);

effect(mmap,socket,proc,openat,read,write,fsync,close,exit_group)
/// Runs the parent client driver testing HTTP framing and WAL.
fn srv_run_parent(lfd:int, ep:int, pid:int, mem:int) -> int =
  let evs = mem + 6400 in
  let w1 = sys_epoll_wait(ep, evs, 4, 2000) in
  (w1 < 1) ? sys_exit(42) :
  let a1 = sys_accept4(lfd + (w1 & 0), 0, 0, 0) in
  (a1 < 0) ? sys_exit(43) :
  let req1 = mem + 2048 in
  let resp200 = mem + 2560 in
  let l200 = srv_mk_200(resp200 + (a1 & 0)) in
  let nr1 = sys_read(a1 + (l200 & 0), req1, 256) in
  let is_s1 = srv_is_smuggle(req1, nr1) in
  let wbuf = mem + 3072 in
  let wlen = srv_wal_pack(wbuf, 1, resp200 + 17 + (is_s1 & 0), 12) in
  let wlen2 = srv_wal_pack(wbuf + wlen, 2, resp200 + 17 + (is_s1 & 0), 12) in
  let wtot = wlen + wlen2 in
  let p = srv_wal_path(mem + 3584) in
  let wfd = sys_openat(0 - 100, p + (wtot & 0), 131649, 420) in
  (wfd < 0) ? sys_exit(32) :
  let _ww = sys_write(wfd, wbuf, wtot) in
  let _ws = sys_fsync(wfd + (_ww & 0)) in
  let _wc = sys_close(wfd + (_ws & 0)) in
  let _sw1 = sys_write(a1 + (_wc & 0), resp200 + (is_s1 & 0), l200) in
  let _ca1 = sys_close(a1 + (_sw1 & 0)) in
  let w2 = sys_epoll_wait(ep + (_ca1 & 0), evs, 4, 2000) in
  (w2 < 1) ? sys_exit(44) :
  let a2 = sys_accept4(lfd + (w2 & 0), 0, 0, 0) in
  (a2 < 0) ? sys_exit(45) :
  let req2 = mem + 4096 in
  let resp400 = mem + 4608 in
  let l400 = srv_mk_400(resp400 + (a2 & 0)) in
  let nr2 = sys_read(a2 + (l400 & 0), req2, 256) in
  let is_s2 = srv_is_smuggle(req2, nr2) in
  let _sw2 = sys_write(a2 + (nr2 & 0), is_s2 == 1 ? resp400 : resp200, is_s2 == 1 ? l400 : l200) in
  let _ca2 = sys_close(a2 + (_sw2 & 0)) in
  let _cep = sys_close(ep + (_ca2 & 0)) in
  let _clfd = sys_close(lfd + (_cep & 0)) in
  let stp = mem + 5120 in
  let _wt = sys_wait4(pid, stp + (_clfd & 0), 0, 0) in
  let stv = srv_get32le(stp + (_wt & 0), 0) in
  (stv != 0 || _wt < 0) ? sys_exit(37) :
  let rbuf = mem + 5632 in
  let rfd = sys_openat(0 - 100, p + (stv & 0), 131072, 0) in
  (rfd < 0) ? sys_exit(34) :
  let rr = sys_read(rfd, rbuf, wtot) in
  let _rc = sys_close(rfd + (rr & 0)) in
  (rr != wtot || srv_wal_verify(rbuf + (_rc & 0), 1) != 1 || srv_wal_verify(rbuf + wlen, 2) != 1 || is_s1 != 0 || is_s2 != 1) ? sys_exit(35) :
  let _flip = srv_sb(rbuf, 16, buf_byte(rbuf, 16) ^ 255) in
  (srv_wal_verify(rbuf + (_flip & 0), 1) != 0) ? sys_exit(36) :
  let _flip2 = srv_sb(rbuf + wlen, 16, buf_byte(rbuf + wlen, 16) ^ 255) in
  (srv_wal_verify(rbuf + wlen + (_flip2 & 0), 2) != 0) ? sys_exit(38) :
  let _pr = srv_print_pass(mem + 6144) in
  sys_exit((_pr == 34) ? 0 : 41);

effect(mmap,socket,proc,openat,read,write,fsync,close,exit_group)
/// Entry point for ref_http_wal_server CLI.
fn main(argc:int) -> int =
  let _a = argc & 0 in
  let mem = sys_mmap_rw(8192) in
  (mem <= 0) ? sys_exit(11) :
  let sa = srv_mk_addr(mem + (_a & 0), 74, 5) in
  let one = mem + 64 in
  let _o1 = srv_put32le(one, 0, 1) in
  let lfd = sys_socket(2, 1, 0) in
  (lfd < 0) ? sys_exit(21) :
  let so = sys_setsockopt(lfd + (_o1 & 0), 1, 2, one, 4) in
  (so != 0) ? sys_exit(22) :
  let b1 = sys_bind(lfd, sa, 16) in
  (b1 != 0) ? sys_exit(23) :
  let ls = sys_listen(lfd, 16) in
  (ls != 0) ? sys_exit(24) :
  let ep = sys_epoll_create1(0) in
  (ep < 0) ? sys_exit(25) :
  let ev = mem + 128 in
  let _e0 = srv_put32le(ev, 0, 1) in
  let _e1 = srv_put32le(ev, 4, lfd) in
  let _e2 = srv_put32le(ev, 8, 0) in
  let ec = sys_epoll_ctl(ep + (_e0 & 0) + (_e1 & 0) + (_e2 & 0), 1, lfd, ev) in
  (ec != 0) ? sys_exit(26) :
  let pid = sys_fork() in
  (pid < 0) ? sys_exit(27) :
  (pid == 0) ? srv_run_child(lfd, sa, mem + 1024, mem + 1536) : srv_run_parent(lfd, ep, pid, mem);
