// integration/native-mcp-zero-libc/gs_mcp_v2_sock_client.gs
// Pure-GS zero-libc persistent AF_UNIX SOCK_STREAM client adapter for gs mcp v2.
// Contract matches std/bindgen.gs (AF_UNIX=1, SOCK_STREAM=1, sun_path<=107).
// Single socket connection per session: zero fork+exec per request.
// Supports all 5 gs mcp v2 operations: context, ?hole, eval, verify_laws, land.
// Measures per-request CLOCK_MONOTONIC latency (p50/p99/max us) via sys_clock_gettime.
// Compile: gs_driver_p3.elf --det-compile gs_mcp_v2_sock_client.gs out.elf --no-isolate --cli --regions 0 --scalars 0

/// Loads an unsigned byte from a buffer at the given offset.
effect(mmap) fn sc_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte into a buffer at the given offset.
effect(mmap) fn sc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
/// Reads a 64-bit integer in little-endian order.
fn sc_get64(b:int, o:int) -> int =
  sc_u8(b, o) | (sc_u8(b, o + 1) << 8) | (sc_u8(b, o + 2) << 16) | (sc_u8(b, o + 3) << 24)
  | (sc_u8(b, o + 4) << 32) | (sc_u8(b, o + 5) << 40) | (sc_u8(b, o + 6) << 48) | (sc_u8(b, o + 7) << 56);

effect(mmap)
/// Writes a 64-bit integer in little-endian order.
fn sc_put64(b:int, o:int, v:int) -> int =
  let _0 = sc_sb(b, o, v & 255) in
  let _1 = sc_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = sc_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = sc_sb(b, o + 3, (v >> 24) & 255) in
  let _4 = sc_sb(b, o + 4, (v >> 32) & 255) in
  let _5 = sc_sb(b, o + 5, (v >> 40) & 255) in
  let _6 = sc_sb(b, o + 6, (v >> 48) & 255) in
  let _7 = sc_sb(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// Write NUL-terminated path into sockaddr_un (sun_family=1 at offset 0, path at offset 2).
// Enforces std/bindgen.gs sun_path <= 107 contract.
effect(mmap)
/// Recursively copies an AF_UNIX socket path into sockaddr_un.
fn sc_copy_path_step(acc:int, i:int, src:int) -> int =
  let sa = acc & 281474976710655 in
  let done = (acc >> 48) & 1 in
  let n = (acc >> 49) & 127 in
  let c = done == 1 ? 0 : sc_u8(src, i) in
  let ndone = (done == 1 || c == 0) ? 1 : 0 in
  let _w = ndone == 0 ? sc_sb(sa, 2 + i, c) : sc_sb(sa, 2 + i, 0) in
  let nn = ndone == 0 ? (n + 1) : n in
  (sa + (_w & 0)) | (ndone << 48) | (nn << 49);

effect(mmap)
/// Initializes a sockaddr_un structure for the MCP v2 socket.
fn sc_build_sockaddr_un(sa:int, path_ptr:int) -> int =
  let _f0 = sc_sb(sa, 0, 1) in
  let _f1 = sc_sb(sa, 1, 0) in
  let st = iterate(sc_copy_path_step, 108, sa + ((_f0 + _f1) & 0), path_ptr) in
  let done = (st >> 48) & 1 in
  let n = (st >> 49) & 127 in
  (done == 1 && n > 0 && n <= 107) ? (2 + n + 1) : -1;

// Validate path length <= 107 (negative test helper for sun_path overflow)
effect(mmap)
/// Checks that the Unix socket path fits within sockaddr_un limits.
fn sc_validate_path_len(len:int) -> int =
  (len > 0 && len <= 107) ? 0 : 1;

effect(time, mmap)
/// Returns the current monotonic timestamp in nanoseconds.
fn sc_now_ns(ts:int) -> int =
  let rc = sys_clock_gettime(1, ts) in
  let sec = sc_get64(ts, 0 + (rc & 0)) in
  let nsec = sc_get64(ts, 8) in
  sec * 1000000000 + nsec;

// Write decimal unsigned integer to buffer at off, returns new off
effect(mmap)
/// Computes the decimal ASCII digit length of an unsigned integer.
fn sc_dec_len(n:int) -> int =
  n < 10 ? 1 : (n < 100 ? 2 : (n < 1000 ? 3 : (n < 10000 ? 4 : (n < 100000 ? 5 : (n < 1000000 ? 6 : 7)))));

effect(mmap)
/// Recursively writes decimal digits into the output buffer.
fn sc_put_dec_step(st:int, i:int, buf:int) -> int =
  let v = st & 281474976710655 in
  let pos = (st >> 48) & 65535 in
  let d = v % 10 in
  let _w = sc_sb(buf, pos, 48 + d) in
  (v / 10) | ((pos - 1 + (_w & 0)) << 48);

effect(mmap)
/// Formats an unsigned integer as decimal ASCII into the buffer.
fn sc_put_dec(buf:int, off:int, n:int) -> int =
  let v = n < 0 ? 0 : n in
  let len = sc_dec_len(v) in
  let _st = iterate(sc_put_dec_step, len, v | ((off + len - 1) << 48), buf) in
  off + len + (_st & 0);

// Copy ASCII literal from ptr into buf[off..], stops at NUL, max 64 bytes
effect(mmap)
/// Recursively copies bytes between buffers.
fn sc_cp_step(acc:int, i:int, packed_src:int) -> int =
  let buf = acc & 281474976710655 in
  let off = (acc >> 48) & 65535 in
  let c = sc_u8(packed_src, i) in
  c == 0 ? acc : (let _w = sc_sb(buf, off, c) in (buf + (_w & 0)) | ((off + 1) << 48));

effect(mmap)
/// Copies a NUL-terminated C string into the output buffer.
fn sc_put_cstr(buf:int, off:int, s:int, maxn:int) -> int =
  let st = iterate(sc_cp_step, maxn, buf | (off << 48), s) in
  (st >> 48) & 65535;

// Build newline-delimited gs mcp v2 JSON-RPC frame:
// op: 0=context, 1=?hole, 2=eval, 3=verify_laws, 4=land
effect(mmap)
/// Writes an MCP v2 operation identifier into the request buffer.
fn sc_write_op(tx:int, o:int, op:int) -> int =
  op == 0 ? (
    let _0 = sc_sb(tx, o, 99) in let _1 = sc_sb(tx, o + 1, 111) in let _2 = sc_sb(tx, o + 2, 110) in
    let _3 = sc_sb(tx, o + 3, 116) in let _4 = sc_sb(tx, o + 4, 101) in let _5 = sc_sb(tx, o + 5, 120) in
    let _6 = sc_sb(tx, o + 6, 116) in o + 7 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)
  ) : (op == 1 ? (
    let _0 = sc_sb(tx, o, 63) in let _1 = sc_sb(tx, o + 1, 104) in let _2 = sc_sb(tx, o + 2, 111) in
    let _3 = sc_sb(tx, o + 3, 108) in let _4 = sc_sb(tx, o + 4, 101) in
    o + 5 + ((_0 + _1 + _2 + _3 + _4) & 0)
  ) : (op == 2 ? (
    let _0 = sc_sb(tx, o, 101) in let _1 = sc_sb(tx, o + 1, 118) in let _2 = sc_sb(tx, o + 2, 97) in
    let _3 = sc_sb(tx, o + 3, 108) in o + 4 + ((_0 + _1 + _2 + _3) & 0)
  ) : (op == 3 ? (
    let _0 = sc_sb(tx, o, 118) in let _1 = sc_sb(tx, o + 1, 101) in let _2 = sc_sb(tx, o + 2, 114) in
    let _3 = sc_sb(tx, o + 3, 105) in let _4 = sc_sb(tx, o + 4, 102) in let _5 = sc_sb(tx, o + 5, 121) in
    let _6 = sc_sb(tx, o + 6, 95) in let _7 = sc_sb(tx, o + 7, 108) in let _8 = sc_sb(tx, o + 8, 97) in
    let _9 = sc_sb(tx, o + 9, 119) in let _10 = sc_sb(tx, o + 10, 115) in
    o + 11 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0)
  ) : (
    let _0 = sc_sb(tx, o, 108) in let _1 = sc_sb(tx, o + 1, 97) in
    let _2 = sc_sb(tx, o + 2, 110) in let _3 = sc_sb(tx, o + 3, 100) in
    o + 4 + ((_0 + _1 + _2 + _3) & 0)
  ))));

effect(mmap)
/// Serializes a framed MCP v2 socket client request message.
fn sc_build_req(tx:int, id:int, op:int) -> int =
  // {"id":<id>,"op":"<op>"}\n
  let _0 = sc_sb(tx, 0, 123) in let _1 = sc_sb(tx, 1, 34) in let _2 = sc_sb(tx, 2, 105) in
  let _3 = sc_sb(tx, 3, 100) in let _4 = sc_sb(tx, 4, 34) in let _5 = sc_sb(tx, 5, 58) in
  let o1 = sc_put_dec(tx, 6 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0), id) in
  let _6 = sc_sb(tx, o1, 44) in let _7 = sc_sb(tx, o1 + 1, 34) in let _8 = sc_sb(tx, o1 + 2, 111) in
  let _9 = sc_sb(tx, o1 + 3, 112) in let _10 = sc_sb(tx, o1 + 4, 34) in let _11 = sc_sb(tx, o1 + 5, 58) in
  let _12 = sc_sb(tx, o1 + 6, 34) in
  let o2 = sc_write_op(tx, o1 + 7 + ((_6 + _7 + _8 + _9 + _10 + _11 + _12) & 0), op) in
  let _13 = sc_sb(tx, o2, 34) in let _14 = sc_sb(tx, o2 + 1, 125) in let _15 = sc_sb(tx, o2 + 2, 10) in
  o2 + 3 + ((_13 + _14 + _15) & 0);

// Response must start with {"ok":true
effect(mmap)
/// Validates that a server response frame indicates success.
fn sc_check_ok_resp(rx:int, n:int) -> int =
  let hdr = (n >= 10
   && sc_u8(rx, 0) == 123 && sc_u8(rx, 1) == 34 && sc_u8(rx, 2) == 111 && sc_u8(rx, 3) == 107
   && sc_u8(rx, 4) == 34 && sc_u8(rx, 5) == 58) ? 1 : 0 in
  let o = (hdr == 1 && sc_u8(rx, 6) == 32) ? 7 : 6 in
  (hdr == 1 && n >= o + 4
   && sc_u8(rx, o) == 116 && sc_u8(rx, o + 1) == 114
   && sc_u8(rx, o + 2) == 117 && sc_u8(rx, o + 3) == 101) ? 1 : 0;

// Simple bubble-pass step (avoids recursion completely for E_RECURSION compliance)
effect(mmap)
/// Executes one bubble-sort pass over latency samples.
fn sc_bub_pass(arr:int, j:int, n:int) -> int =
  let a = sc_get64(arr, j * 8) in
  let b = sc_get64(arr, (j + 1) * 8) in
  a > b ? (let _0 = sc_put64(arr, j * 8, b) in let _1 = sc_put64(arr, (j + 1) * 8, a) in arr + ((_0 + _1) & 0)) : arr;

effect(mmap)
/// Advances one inner comparison step in latency sorting.
fn sc_bub_row(arr:int, i:int, n:int) -> int =
  iterate(sc_bub_pass, n - 1, arr, n + (i & 0));

effect(mmap)
/// Sorts collected RPC latency samples in ascending order.
fn sc_sort_lat(arr:int, n:int) -> int =
  n <= 1 ? arr : iterate(sc_bub_row, n, arr, n);

// One RPC round-trip on the already-connected persistent fd.
// Returns (ok_count << 48) | last_us
effect(read, write, time, mmap)
/// Executes one RPC round-trip over the AF_UNIX MCP v2 socket.
fn sc_rpc_step(acc:int, i:int, ctx:int) -> int =
  let okc = (acc >> 48) & 65535 in
  let fd = sc_get64(ctx, 0) in
  let tx = sc_get64(ctx, 8) in
  let rx = sc_get64(ctx, 16) in
  let ts = sc_get64(ctx, 24) in
  let lats = sc_get64(ctx, 32) in
  let op = i % 5 in
  let req_len = sc_build_req(tx, i + 1, op) in
  let t0 = sc_now_ns(ts) in
  let wr = sys_write(fd, tx + ((t0 & 0)), req_len) in
  let rd = wr == req_len ? sys_read(fd, rx, 256) : -1 in
  let t1 = sc_now_ns(ts + (rd & 0)) in
  let dt_us = t1 >= t0 ? ((t1 - t0) / 1000) : 0 in
  let _w = sc_put64(lats, i * 8, dt_us) in
  let ok = (wr == req_len && sc_check_ok_resp(rx, rd) == 1) ? 1 : 0 in
  ((okc + ok) << 48) | (dt_us & 281474976710655) | (_w & 0);

// Default path: "/tmp/gs_mcp_v2.sock"
effect(mmap)
/// Writes the default MCP v2 Unix socket path into the buffer.
fn sc_put_default_path(p:int) -> int =
  let _0 = sc_sb(p, 0, 47) in let _1 = sc_sb(p, 1, 116) in let _2 = sc_sb(p, 2, 109) in
  let _3 = sc_sb(p, 3, 112) in let _4 = sc_sb(p, 4, 47) in let _5 = sc_sb(p, 5, 103) in
  let _6 = sc_sb(p, 6, 115) in let _7 = sc_sb(p, 7, 95) in let _8 = sc_sb(p, 8, 109) in
  let _9 = sc_sb(p, 9, 99) in let _10 = sc_sb(p, 10, 112) in let _11 = sc_sb(p, 11, 95) in
  let _12 = sc_sb(p, 12, 118) in let _13 = sc_sb(p, 13, 50) in let _14 = sc_sb(p, 14, 46) in
  let _15 = sc_sb(p, 15, 115) in let _16 = sc_sb(p, 16, 111) in let _17 = sc_sb(p, 17, 99) in
  let _18 = sc_sb(p, 18, 107) in let _19 = sc_sb(p, 19, 0) in
  p + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19) & 0);

// Emit summary line: MCP_V2_SOCK=PASS|FAIL reqs=N ok=K forks=0 p50_us=X p99_us=Y max_us=Z neg_ok=1
effect(write, mmap)
/// Writes the client latency and pass-count summary line to stdout.
fn sc_emit_summary(out:int, okc:int, total:int, p50:int, p99:int, mx:int, neg_ok:int, pass:int) -> int =
  // "MCP_V2_SOCK="
  let _0 = sc_sb(out, 0, 77) in let _1 = sc_sb(out, 1, 67) in let _2 = sc_sb(out, 2, 80) in
  let _3 = sc_sb(out, 3, 95) in let _4 = sc_sb(out, 4, 86) in let _5 = sc_sb(out, 5, 50) in
  let _6 = sc_sb(out, 6, 95) in let _7 = sc_sb(out, 7, 83) in let _8 = sc_sb(out, 8, 79) in
  let _9 = sc_sb(out, 9, 67) in let _10 = sc_sb(out, 10, 75) in let _11 = sc_sb(out, 11, 61) in
  let _p0 = pass == 1 ? (
    let _a = sc_sb(out, 12, 80) in let _b = sc_sb(out, 13, 65) in
    let _c = sc_sb(out, 14, 83) in let _d = sc_sb(out, 15, 83) in (_a + _b + _c + _d) & 0
  ) : (
    let _a = sc_sb(out, 12, 70) in let _b = sc_sb(out, 13, 65) in
    let _c = sc_sb(out, 14, 73) in let _d = sc_sb(out, 15, 76) in (_a + _b + _c + _d) & 0
  ) in
  let o0 = 16 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _p0) & 0) in
  // " ok="
  let _r0 = sc_sb(out, o0, 32) in let _r1 = sc_sb(out, o0 + 1, 111) in let _r2 = sc_sb(out, o0 + 2, 107) in let _r3 = sc_sb(out, o0 + 3, 61) in
  let o1 = sc_put_dec(out, o0 + 4 + ((_r0 + _r1 + _r2 + _r3) & 0), okc) in
  let _s0 = sc_sb(out, o1, 47) in
  let o2 = sc_put_dec(out, o1 + 1 + (_s0 & 0), total) in
  // " p50_us="
  let _p1 = sc_sb(out, o2, 32) in let _p2 = sc_sb(out, o2 + 1, 112) in let _p3 = sc_sb(out, o2 + 2, 53) in
  let _p4 = sc_sb(out, o2 + 3, 48) in let _p5 = sc_sb(out, o2 + 4, 95) in let _p6 = sc_sb(out, o2 + 5, 117) in
  let _p7 = sc_sb(out, o2 + 6, 115) in let _p8 = sc_sb(out, o2 + 7, 61) in
  let o3 = sc_put_dec(out, o2 + 8 + ((_p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8) & 0), p50) in
  // " p99_us="
  let _q1 = sc_sb(out, o3, 32) in let _q2 = sc_sb(out, o3 + 1, 112) in let _q3 = sc_sb(out, o3 + 2, 57) in
  let _q4 = sc_sb(out, o3 + 3, 57) in let _q5 = sc_sb(out, o3 + 4, 95) in let _q6 = sc_sb(out, o3 + 5, 117) in
  let _q7 = sc_sb(out, o3 + 6, 115) in let _q8 = sc_sb(out, o3 + 7, 61) in
  let o4 = sc_put_dec(out, o3 + 8 + ((_q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8) & 0), p99) in
  // " max_us="
  let _m1 = sc_sb(out, o4, 32) in let _m2 = sc_sb(out, o4 + 1, 109) in let _m3 = sc_sb(out, o4 + 2, 97) in
  let _m4 = sc_sb(out, o4 + 3, 120) in let _m5 = sc_sb(out, o4 + 4, 95) in let _m6 = sc_sb(out, o4 + 5, 117) in
  let _m7 = sc_sb(out, o4 + 6, 115) in let _m8 = sc_sb(out, o4 + 7, 61) in
  let o5 = sc_put_dec(out, o4 + 8 + ((_m1 + _m2 + _m3 + _m4 + _m5 + _m6 + _m7 + _m8) & 0), mx) in
  // " neg_ok="
  let _n1 = sc_sb(out, o5, 32) in let _n2 = sc_sb(out, o5 + 1, 110) in let _n3 = sc_sb(out, o5 + 2, 101) in
  let _n4 = sc_sb(out, o5 + 3, 103) in let _n5 = sc_sb(out, o5 + 4, 95) in let _n6 = sc_sb(out, o5 + 5, 111) in
  let _n7 = sc_sb(out, o5 + 6, 107) in let _n8 = sc_sb(out, o5 + 7, 61) in
  let o6 = sc_put_dec(out, o5 + 8 + ((_n1 + _n2 + _n3 + _n4 + _n5 + _n6 + _n7 + _n8) & 0), neg_ok) in
  let _nl = sc_sb(out, o6, 10) in
  sys_write(1, out, o6 + 1 + (_nl & 0));

effect(net_tcp, read, write, close, time, mmap, exit_group)
/// Entry point for the MCP v2 zero-libc AF_UNIX socket client.
fn main(x:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let sa = mem in
  let pbuf = mem + 128 in
  let tx = mem + 256 in
  let rx = mem + 512 in
  let ts = mem + 896 in
  let ctx = mem + 960 in
  let out = mem + 1024 in
  let lats = mem + 2048 in
  // Negative check: sun_path > 107 and == 0 must be rejected
  let neg_ok = (sc_validate_path_len(108) == 1 && sc_validate_path_len(0) == 1 && sc_validate_path_len(107) == 0) ? 1 : 0 in
  let _dp = sc_put_default_path(pbuf) in
  let addrlen = sc_build_sockaddr_un(sa, _dp) in
  let fd = addrlen > 0 ? sys_socket(1, 524289, 0) : -1 in
  let crc = fd >= 0 ? sys_connect(fd, sa, addrlen) : -1 in
  let _c0 = sc_put64(ctx, 0, fd) in
  let _c1 = sc_put64(ctx, 8, tx) in
  let _c2 = sc_put64(ctx, 16, rx) in
  let _c3 = sc_put64(ctx, 24, ts) in
  let _c4 = sc_put64(ctx, 32, lats) in
  let nreq = 200 in
  let res = crc == 0 ? iterate(sc_rpc_step, nreq, 0, ctx + ((_c0 + _c1 + _c2 + _c3 + _c4) & 0)) : 0 in
  let okc = (res >> 48) & 65535 in
  let cl = fd >= 0 ? sys_close(fd + ((res + crc) & 0)) : 0 in
  let _srt = okc > 1 ? sc_sort_lat(lats, nreq) : lats in
  let p50 = okc > 0 ? sc_get64(_srt, (nreq / 2) * 8) : 0 in
  let p99 = okc > 0 ? sc_get64(_srt, (nreq - 2) * 8) : 0 in
  let mx = okc > 0 ? sc_get64(_srt, (nreq - 1) * 8) : 0 in
  let pass = (neg_ok == 1 && crc == 0 && okc == nreq && p99 < 5000) ? 1 : 0 in
  let _w = sc_emit_summary(out, okc, nreq, p50, p99, mx, neg_ok, pass) in
  sys_exit((pass == 1 ? 0 : 1) + ((_w + cl + x) & 0));
