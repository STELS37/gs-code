import "std/binary.gs"
// Consolidated domain module: std/gsd_sock.gs
// Members: std/gsd_sock_burst.gs, std/gsd_sock_client.gs, std/gsd_sock_loopback.gs

// === begin std/gsd_sock_burst.gs ===
// std/gsd_sock_burst.gs — Persistent TCP loopback GSD1 burst latency gate (100 reqs across
// op=1 context, op=2 ?hole, op=4 batch_impact) measuring exact p50/p99/max in integer
// microseconds via CLOCK_MONOTONIC (target p99 < 5000 us) + fail-closed negative checks.
// Pure-GS, zero-libc, DET=2/2 (Master Plan v2.0 Contour 3 / Phase 3).

/// Perform gb ub (effect: mmap).
effect(mmap) fn gb_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// Perform gb wb (effect: mmap).
effect(mmap) fn gb_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

/// Perform gb rd32 (effect: mmap).
effect(mmap) fn gb_rd32(p:int, off:int) -> int =
  std_bin_get_u32_le(p, off);

/// Perform gb rd64 (effect: mmap).
effect(mmap) fn gb_rd64(p:int, off:int) -> int =
  std_bin_get_u64_le(p, off);

/// Perform gb wr64 (effect: mmap).
effect(mmap) fn gb_wr64(p:int, off:int, v:int) -> int =
  p + (std_bin_put_u64_le(p, off, v) & 0);

/// Iterative step helper for gb zero.
effect(mmap) fn gb_zero_step(p:int, i:int, n:int) -> int =
  i >= n ? p : gb_wb(p, i, 0);

// 127.0.0.1:19481 (0x4c19 = 76, 25)
/// Perform gb init sa (effect: mmap, proc).
effect(mmap, proc) fn gb_init_sa(sa:int) -> int =
  let port = 19481 + (sys_getpid() & 1023) in
  let z0 = iterate(gb_zero_step, 16, sa, 16) in
  let f0 = gb_wb(z0, 0, 2) in
  let p0 = gb_wb(f0, 2, (port >> 8) & 255) in
  let p1 = gb_wb(p0, 3, port & 255) in
  let a0 = gb_wb(p1, 4, 127) in
  gb_wb(a0, 7, 1);

/// Perform gb frame hdr (effect: mmap).
effect(mmap) fn gb_frame_hdr(buf:int, op:int, plen:int) -> int =
  let b0 = gb_wb(buf, 0, 71) in
  let b1 = gb_wb(b0, 1, 83) in
  let b2 = gb_wb(b1, 2, 68) in
  let b3 = gb_wb(b2, 3, 49) in
  let b4 = gb_wb(b3, 4, op & 255) in
  let b5 = gb_wb(b4, 5, 0) in
  let b6 = gb_wb(b5, 6, (plen >> 8) & 255) in
  gb_wb(b6, 7, plen & 255);

/// Perform gb validate frame (effect: mmap).
effect(mmap) fn gb_validate_frame(buf:int, n:int) -> int =
  n < 8 ? (0 - 1) :
  (gb_ub(buf, 0) != 71 || gb_ub(buf, 1) != 83 || gb_ub(buf, 2) != 68 || gb_ub(buf, 3) != 49) ? (0 - 1) :
  let plen = std_bin_get_u16_be(buf, 6) in
  (8 + plen > n) ? (0 - 1) : gb_ub(buf, 4);

/// Loop step helper accumulating gb agg state.
effect(mmap) fn gb_agg_step(acc:int, i:int, codes_buf:int) -> int =
  let c = gb_ub(codes_buf, i) in
  let passed = (acc >> 16) & 65535 in
  let failed = (acc >> 32) & 65535 in
  let total = acc & 65535 in
  c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
           (((failed + 1) << 32) | (passed << 16) | (total + 1));

// GSD1 wire dispatcher matching tools/gs-swarm-daemon/gsd_rpc_batch.gs op 1/2/4
/// Perform gb dispatch (effect: mmap).
effect(mmap) fn gb_dispatch(in_buf:int, n:int, out_buf:int) -> int =
  let op = gb_validate_frame(in_buf, n) in
  op < 0 ? op :
  let plen = n - 8 in
  let p = in_buf + 8 in
  op == 1 ? (
    let h = gb_frame_hdr(out_buf, 129, 16) in
    let w0 = gb_wr64(h, 8, 7) in
    let w1 = gb_wr64(w0, 16, 42) in
    (w1 >= 0) ? 24 : 24
  ) :
  op == 2 ? (
    plen != 8 ? (0 - 20) :
    let h = gb_frame_hdr(out_buf, 130, 16) in
    let w0 = gb_wr64(h, 8, 1) in
    let w1 = gb_wr64(w0, 16, 3) in
    (w1 >= 0) ? 24 : 24
  ) :
  op == 4 ? (
    (plen < 0 || plen > 256) ? (0 - 1) :
    let agg = iterate(gb_agg_step, plen, 0, p) in
    let h = gb_frame_hdr(out_buf, 132, 8) in
    let w0 = gb_wr64(h, 8, agg) in
    (w0 >= 0) ? 16 : 16
  ) : (0 - 12);

// One persistent RPC roundtrip over already-connected (cli, acc) TCP sockets
effect(mmap, net_tcp, read, write, clock_gettime)
/// [gsd sock] gb one req. Params: (mem, i, fds). Returns: int (negative/non-zero signals contract error).
fn gb_one_req(mem:int, i:int, fds:int) -> int =
  let cli = fds & 4294967295 in
  let acc = (fds >> 32) & 4294967295 in
  let req = mem + 256 in
  let rx_srv = mem + 512 in
  let tx_srv = mem + 768 in
  let rx_cli = mem + 1024 in
  let ts0 = mem + 1280 in
  let ts1 = mem + 1344 in
  let lats = mem + 4096 in
  let errs = gb_rd64(mem, 1408) in
  let kind = i - (i / 3) * 3 in
  let rlen = kind == 0 ? (let h = gb_frame_hdr(req, 1, 0) in (h >= 0) ? 8 : 8) :
             kind == 1 ? (let h = gb_frame_hdr(req, 2, 8) in let w = gb_wr64(h, 8, 12345 + i) in (w >= 0) ? 16 : 16) :
                         (let h = gb_frame_hdr(req, 4, 3) in let c0 = gb_wb(h, 8, 0) in let c1 = gb_wb(c0, 9, 0) in let c2 = gb_wb(c1, 10, 1) in (c2 >= 0) ? 11 : 11) in
  let t0r = sys_clock_gettime(1, ts0) in
  let wn_c = sys_write(cli, req, rlen) in
  let rn_s = sys_read(acc, rx_srv, 64) in
  let tx_len = gb_dispatch(rx_srv, rn_s, tx_srv) in
  let wn_s = tx_len > 0 ? sys_write(acc, tx_srv, tx_len) : (0 - 1) in
  let rn_c = wn_s > 0 ? sys_read(cli, rx_cli, 64) : (0 - 1) in
  let t1r = sys_clock_gettime(1, ts1) in
  let bad_io = (wn_c != rlen || rn_s != rlen || tx_len <= 0 || wn_s != tx_len || rn_c != tx_len) ? 1 : 0 in
  let rop = bad_io == 1 ? (0 - 1) : gb_validate_frame(rx_cli, rn_c) in
  let exp_op = kind == 0 ? 129 : (kind == 1 ? 130 : 132) in
  let bad_pay = (kind == 2 && bad_io == 0) ? (let agg = gb_rd64(rx_cli, 8) in ((agg & 65535) != 3 || ((agg >> 16) & 65535) != 2 || ((agg >> 32) & 65535) != 1) ? 1 : 0) : 0 in
  let s0 = gb_rd64(ts0, 0) in
  let ns0 = gb_rd64(ts0, 8) in
  let s1 = gb_rd64(ts1, 0) in
  let ns1 = gb_rd64(ts1, 8) in
  let us = (s1 - s0) * 1000000 + (ns1 - ns0) / 1000 + ((t0r + t1r) & 0) in
  let wl = gb_wr64(lats, i * 8, us < 0 ? 0 : us) in
  let we = gb_wr64(mem, 1408, errs + ((bad_io == 1 || rop != exp_op || bad_pay == 1) ? 1 : 0)) in
  (wl + we) >= 0 ? mem : mem;

/// Perform gb bubble inner (effect: mmap).
effect(mmap) fn gb_bubble_inner(lats:int, j:int, limit:int) -> int =
  j >= limit ? lats :
  let a = gb_rd64(lats, j * 8) in
  let b = gb_rd64(lats, (j + 1) * 8) in
  a <= b ? lats :
  let w0 = gb_wr64(lats, j * 8, b) in
  gb_wr64(w0, (j + 1) * 8, a);

/// Perform gb sort outer (effect: mmap).
effect(mmap) fn gb_sort_outer(lats:int, i:int, n:int) -> int =
  iterate(gb_bubble_inner, n - 1, lats, n - 1);

/// Iterative step helper for gb digits.
effect(mmap) fn gb_digits_step(st:int, i:int, buf:int) -> int =
  let v = gb_rd64(st, 0) in
  let pos = gb_rd64(st, 8) in
  (v == 0 && i > 0) ? st :
  let d = v - (v / 10) * 10 in
  let wb = gb_wb(buf, 19 - pos, 48 + d) in
  let q = gb_wr64(st, 0, v / 10) in
  let p0 = gb_wr64(q, 8, pos + 1) in
  (wb + p0) >= 0 ? st : st;

/// Perform gb emit u64 (effect: mmap, write).
effect(mmap, write) fn gb_emit_u64(mem:int, v:int) -> int =
  let dbuf = mem + 3200 in
  let st = mem + 3328 in
  let s0 = gb_wr64(st, 0, v) in
  let s1 = gb_wr64(s0, 8, 0) in
  let run = iterate(gb_digits_step, 20, s1, dbuf) in
  let dlen = gb_rd64(run, 8) in
  let w = sys_write(1, dbuf + (20 - dlen), dlen) in
  w & 0;

/// Perform gb emit str lit (effect: mmap, write).
effect(mmap, write) fn gb_emit_str_lit(buf:int, n:int) -> int =
  sys_write(1, buf, n) & 0;

/// Perform gb emit stats (effect: mmap, write).
effect(mmap, write) fn gb_emit_stats(mem:int, p50:int, p99:int, mx:int) -> int =
  let p = mem + 3072 in
  // "GSD1_BURST_N=100 P50_US=" (24)
  let a0 = gb_wb(p, 0, 71) in let a1 = gb_wb(a0, 1, 83) in let a2 = gb_wb(a1, 2, 68) in let a3 = gb_wb(a2, 3, 49) in
  let a4 = gb_wb(a3, 4, 95) in let a5 = gb_wb(a4, 5, 66) in let a6 = gb_wb(a5, 6, 85) in let a7 = gb_wb(a6, 7, 82) in
  let a8 = gb_wb(a7, 8, 83) in let a9 = gb_wb(a8, 9, 84) in let a10 = gb_wb(a9, 10, 95) in let a11 = gb_wb(a10, 11, 78) in
  let a12 = gb_wb(a11, 12, 61) in let a13 = gb_wb(a12, 13, 49) in let a14 = gb_wb(a13, 14, 48) in let a15 = gb_wb(a14, 15, 48) in
  let a16 = gb_wb(a15, 16, 32) in let a17 = gb_wb(a16, 17, 80) in let a18 = gb_wb(a17, 18, 53) in let a19 = gb_wb(a18, 19, 48) in
  let a20 = gb_wb(a19, 20, 95) in let a21 = gb_wb(a20, 21, 85) in let a22 = gb_wb(a21, 22, 83) in let a23 = gb_wb(a22, 23, 61) in
  let w0 = gb_emit_str_lit(a23, 24) in
  let w1 = gb_emit_u64(mem, p50) in
  // " P99_US=" (8)
  let b0 = gb_wb(p, 0, 32) in let b1 = gb_wb(b0, 1, 80) in let b2 = gb_wb(b1, 2, 57) in let b3 = gb_wb(b2, 3, 57) in
  let b4 = gb_wb(b3, 4, 95) in let b5 = gb_wb(b4, 5, 85) in let b6 = gb_wb(b5, 6, 83) in let b7 = gb_wb(b6, 7, 61) in
  let w2 = gb_emit_str_lit(b7, 8) in
  let w3 = gb_emit_u64(mem, p99) in
  // " MAX_US=" (8)
  let c0 = gb_wb(p, 0, 32) in let c1 = gb_wb(c0, 1, 77) in let c2 = gb_wb(c1, 2, 65) in let c3 = gb_wb(c2, 3, 88) in
  let c4 = gb_wb(c3, 4, 95) in let c5 = gb_wb(c4, 5, 85) in let c6 = gb_wb(c5, 6, 83) in let c7 = gb_wb(c6, 7, 61) in
  let w4 = gb_emit_str_lit(c7, 8) in
  let w5 = gb_emit_u64(mem, mx) in
  let nl = gb_wb(p, 0, 10) in
  let w6 = gb_emit_str_lit(nl, 1) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0;

/// Perform sock burst main (effect: mmap, net_tcp, read, write, close, clock_gettime, proc).
effect(mmap, net_tcp, read, write, close, clock_gettime, proc) fn gsd_sock_burst_main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let sa = gb_init_sa(mem + (argc_dummy & 0)) in
  let e0 = gb_wr64(mem, 1408, 0) in
  let srv = sys_socket(2, 524289, 0) in
  srv < 0 ? 1 :
  let rb = sys_bind(srv, sa, 16) in
  rb != 0 ? 2 :
  let rl = sys_listen(srv, 4) in
  rl != 0 ? 4 :
  let cli = sys_socket(2, 524289, 0) in
  cli < 0 ? 5 :
  let rc = sys_connect(cli, sa, 16) in
  rc != 0 ? 6 :
  let acc = sys_accept(srv, 0, 0) in
  acc < 0 ? 7 :
  let fds = (cli & 4294967295) | ((acc & 4294967295) << 32) in
  let run = iterate(gb_one_req, 100, e0, fds) in
  let errs = gb_rd64(run, 1408) in
  errs != 0 ? 8 :
  let lats = run + 4096 in
  let sorted = iterate(gb_sort_outer, 100, lats, 100) in
  let p50 = gb_rd64(sorted, 50 * 8) in
  let p99 = gb_rd64(sorted, 98 * 8) in
  let mx = gb_rd64(sorted, 99 * 8) in
  let em = gb_emit_stats(run, p50, p99, mx) in
  // NEG 1: malformed GSD1 frame magic MUST be rejected fail-closed
  let neg = run + 256 in
  let nh = gb_frame_hdr(neg, 1, 0) in
  let nbad = gb_wb(nh, 0, 88) in
  gb_dispatch(nbad, 8, run + 768) >= 0 ? 9 :
  // NEG 2: batch_impact payload > 256 MUST be rejected fail-closed
  let nbig = gb_frame_hdr(neg, 4, 257) in
  gb_dispatch(nbig, 265, run + 768) >= 0 ? 10 :
  let ca = sys_close(acc) in
  let cc = sys_close(cli) in
  let cs = sys_close(srv) in
  // NEG 3: unreachable daemon dial MUST fail closed
  let cli2 = sys_socket(2, 524289, 0) in
  let dead = cli2 >= 0 ? sys_connect(cli2, sa, 16) : (0 - 111) in
  let c2 = cli2 >= 0 ? sys_close(cli2) : 0 in
  dead >= 0 ? 11 :
  p99 >= 5000 ? 12 : (0 + ((em + ca + cc + cs + c2) & 0));
// === end std/gsd_sock_burst.gs ===

// === begin std/gsd_sock_client.gs ===
// std/gsd_sock_client.gs — Pure-GS zero-libc persistent gsd socket client helpers &
// batch gs_sym_impact verification aggregator (DET=2/2, zero_libc=1, Master Plan v2.0 Contour 3).

/// Read unsigned byte from buffer at the given offset.
effect(mem) fn gsd_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// Perform wb (effect: mem).
effect(mem) fn gsd_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

/// Iterative step helper for zero.
effect(mem) fn gsd_zero_step(p:int, i:int, n:int) -> int =
  i >= n ? p : gsd_wb(p, i, 0);

/// Iterative step helper for copy.
effect(mem) fn gsd_copy_step(dst:int, i:int, src:int) -> int =
  gsd_wb(dst, i, gsd_ub(src, i));

/// [gsd sock] gsd af unix. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gsd_af_unix() -> int = 1;
/// [gsd sock] gsd af inet. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gsd_af_inet() -> int = 2;
/// [gsd sock] gsd max sun path. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gsd_max_sun_path() -> int = 107;
/// [gsd sock] gsd max rpc payload. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gsd_max_rpc_payload() -> int = 4088;

/// [gsd sock] gsd op context. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gsd_op_context() -> int = 1;
/// [gsd sock] gsd op hole. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gsd_op_hole() -> int = 2;
/// [gsd sock] gsd op eval. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gsd_op_eval() -> int = 3;
/// [gsd sock] gsd op batch impact. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gsd_op_batch_impact() -> int = 4;

/// Perform build sockaddr un (effect: mem).
effect(mem) fn gsd_build_sockaddr_un(buf:int, path_ptr:int, path_len:int) -> int =
  (path_len < 1 || path_len > gsd_max_sun_path()) ? (0 - 1) :
  let z = iterate(gsd_zero_step, 110, buf, 110) in
  let h0 = gsd_wb(z, 0, gsd_af_unix()) in
  let h1 = gsd_wb(h0, 1, 0) in
  let dst = h1 + 2 in
  let c = iterate(gsd_copy_step, path_len, dst, path_ptr) in
  let nul = gsd_wb(c, path_len, 0) in
  (nul >= 0) ? 110 : 110;

/// Perform build sockaddr in lo (effect: mem).
effect(mem) fn gsd_build_sockaddr_in_lo(buf:int, port:int) -> int =
  (port < 1 || port > 65535) ? (0 - 1) :
  let z = iterate(gsd_zero_step, 16, buf, 16) in
  let p0 = gsd_wb(z, 0, gsd_af_inet()) in
  let p1 = gsd_wb(p0, 1, 0) in
  let p2 = gsd_wb(p1, 2, (port >> 8) & 255) in
  let p3 = gsd_wb(p2, 3, port & 255) in
  let p4 = gsd_wb(p3, 4, 127) in
  let p5 = gsd_wb(p4, 5, 0) in
  let p6 = gsd_wb(p5, 6, 0) in
  let p7 = gsd_wb(p6, 7, 1) in
  (p7 >= 0) ? 16 : 16;

/// Perform encode rpc frame (effect: mem).
effect(mem) fn gsd_encode_rpc_frame(out:int, op_id:int, payload_ptr:int, payload_len:int) -> int =
  (op_id < 1 || op_id > 4) ? (0 - 1) :
  (payload_len < 0 || payload_len > gsd_max_rpc_payload()) ? (0 - 2) :
  let f0 = gsd_wb(out, 0, 71) in
  let f1 = gsd_wb(f0, 1, 83) in
  let f2 = gsd_wb(f1, 2, 68) in
  let f3 = gsd_wb(f2, 3, 49) in
  let f4 = gsd_wb(f3, 4, op_id) in
  let f5 = gsd_wb(f4, 5, 0) in
  let f6 = gsd_wb(f5, 6, (payload_len >> 8) & 255) in
  let f7 = gsd_wb(f6, 7, payload_len & 255) in
  let c = payload_len == 0 ? f7 : iterate(gsd_copy_step, payload_len, f7 + 8, payload_ptr) in
  (c >= 0) ? (8 + payload_len) : (8 + payload_len);

/// [gsd sock] gsd classify dial err. Params: (ret). Returns: int (negative/non-zero signals contract error).
fn gsd_classify_dial_err(ret:int) -> int =
  ret >= 0 ? 0 :
  (ret == (0 - 2) || ret == (0 - 111)) ? 1 :
  (ret == (0 - 1) || ret == (0 - 13)) ? 2 :
  (ret == (0 - 22) || ret == (0 - 36)) ? 3 : (0 - 1);

/// Loop step helper accumulating agg state.
effect(mem) fn gsd_agg_step(acc:int, i:int, codes_buf:int) -> int =
  let c = gsd_ub(codes_buf, i) in
  let passed = (acc >> 16) & 65535 in
  let failed = (acc >> 32) & 65535 in
  let total = acc & 65535 in
  c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
           (((failed + 1) << 32) | (passed << 16) | (total + 1));

/// Perform batch impact aggregate (effect: mem).
effect(mem) fn gsd_batch_impact_aggregate(codes_buf:int, count:int) -> int =
  (count < 0 || count > 256) ? (0 - 1) :
  iterate(gsd_agg_step, count, 0, codes_buf);

/// Perform fill test path (effect: mem).
effect(mem) fn gsd_fill_test_path(p:int) -> int =
  let p0 = gsd_wb(p, 0, 47) in
  let p1 = gsd_wb(p0, 1, 116) in
  let p2 = gsd_wb(p1, 2, 109) in
  let p3 = gsd_wb(p2, 3, 112) in
  let p4 = gsd_wb(p3, 4, 47) in
  let p5 = gsd_wb(p4, 5, 103) in
  let p6 = gsd_wb(p5, 6, 115) in
  let p7 = gsd_wb(p6, 7, 100) in
  let p8 = gsd_wb(p7, 8, 46) in
  let p9 = gsd_wb(p8, 9, 115) in
  let p10 = gsd_wb(p9, 10, 111) in
  let p11 = gsd_wb(p10, 11, 99) in
  gsd_wb(p11, 12, 107);

/// Perform sock client main (effect: mem).
effect(mem) fn gsd_sock_client_main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let sun_buf = mem + (argc_dummy & 0) in
  let path_buf = mem + 256 in
  let sin_buf = mem + 512 in
  let frame_buf = mem + 1024 in
  let codes_buf = mem + 6144 in
  let pf = gsd_fill_test_path(path_buf) in
  let r1 = gsd_build_sockaddr_un(sun_buf, pf, 13) in
  (r1 != 110 || gsd_ub(sun_buf, 0) != 1 || gsd_ub(sun_buf, 2) != 47 || gsd_ub(sun_buf, 14) != 107 || gsd_ub(sun_buf, 15) != 0) ? 1 :
  (gsd_build_sockaddr_un(sun_buf, pf, 0) >= 0 || gsd_build_sockaddr_un(sun_buf, pf, 108) >= 0) ? 2 :
  let r3 = gsd_build_sockaddr_in_lo(sin_buf, 7432) in
  (r3 != 16 || gsd_ub(sin_buf, 0) != 2 || gsd_ub(sin_buf, 2) != 29 || gsd_ub(sin_buf, 3) != 8 || gsd_ub(sin_buf, 4) != 127 || gsd_ub(sin_buf, 7) != 1) ? 3 :
  (gsd_build_sockaddr_in_lo(sin_buf, 0) >= 0 || gsd_build_sockaddr_in_lo(sin_buf, 65536) >= 0) ? 4 :
  let r5 = gsd_encode_rpc_frame(frame_buf, gsd_op_context(), pf, 13) in
  (r5 != 21 || gsd_ub(frame_buf, 0) != 71 || gsd_ub(frame_buf, 3) != 49 || gsd_ub(frame_buf, 4) != 1 || gsd_ub(frame_buf, 7) != 13) ? 5 :
  (gsd_encode_rpc_frame(frame_buf, 0, pf, 4) >= 0 || gsd_encode_rpc_frame(frame_buf, 5, pf, 4) >= 0 || gsd_encode_rpc_frame(frame_buf, 1, pf, 4089) >= 0) ? 6 :
  (gsd_classify_dial_err(0) != 0 || gsd_classify_dial_err(0 - 111) != 1 || gsd_classify_dial_err(0 - 2) != 1 || gsd_classify_dial_err(0 - 13) != 2 || gsd_classify_dial_err(0 - 36) != 3) ? 7 :
  let a0 = gsd_wb(codes_buf, 0, 0) in
  let a1 = gsd_wb(a0, 1, 0) in
  let a2 = gsd_wb(a1, 2, 0) in
  let agg_ok = gsd_batch_impact_aggregate(a2, 3) in
  let ok_tot = agg_ok & 65535 in
  let ok_pass = (agg_ok >> 16) & 65535 in
  let ok_fail = (agg_ok >> 32) & 65535 in
  (ok_tot != 3 || ok_pass != 3 || ok_fail != 0) ? 8 :
  let b1 = gsd_wb(a2, 1, 1) in
  let agg_fail = gsd_batch_impact_aggregate(b1, 3) in
  let f_pass = (agg_fail >> 16) & 65535 in
  let f_fail = (agg_fail >> 32) & 65535 in
  (f_pass != 2 || f_fail != 1) ? 9 :
  (gsd_batch_impact_aggregate(b1, 257) >= 0 || gsd_batch_impact_aggregate(b1, 0 - 1) >= 0) ? 10 : 0;
// === end std/gsd_sock_client.gs ===

// === begin std/gsd_sock_loopback.gs ===
// std/gsd_sock_loopback.gs — Full bidirectional live zero-libc TCP loopback GSD1 roundtrip
// (accept -> read -> dispatch/ack -> write -> client verify -> close) with microsecond RTT
// measurement (<5ms budget) & fail-closed frame/disconnect negative checks (DET=2/2, zero_libc=1).

/// Perform gl ub (effect: mmap).
effect(mmap) fn gl_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// Perform gl wb (effect: mmap).
effect(mmap) fn gl_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

/// Perform gl rd32 le (effect: mmap).
effect(mmap) fn gl_rd32_le(p:int, off:int) -> int =
  std_bin_get_u32_le(p, off);

/// Perform gl rd64 le (effect: mmap).
effect(mmap) fn gl_rd64_le(p:int, off:int) -> int =
  std_bin_get_u64_le(p, off);

/// Perform gl put u64 le (effect: mmap).
effect(mmap) fn gl_put_u64_le(buf:int, off:int, v:int) -> int =
  let z0 = std_bin_put_u64_le(buf, off, v) in buf + (z0 & 0);

// 127.0.0.1:0 (ephemeral port via getsockname)
/// Perform gl init sa (effect: mmap).
effect(mmap) fn gl_init_sa(sa:int) -> int =
  let _z = std_bin_zero_u64(sa, 16) in
  let z0 = sa + (_z & 0) in
  let f0 = gl_wb(z0, 0, 2) in
  let a0 = gl_wb(f0, 4, 127) in
  gl_wb(a0, 7, 1);

// Encode 8-byte GSD1 frame + 13-byte "/tmp/gsd.sock" payload (21 bytes total)
/// Perform gl build req (effect: mmap).
effect(mmap) fn gl_build_req(buf:int) -> int =
  let b0 = gl_wb(buf, 0, 71) in
  let b1 = gl_wb(b0, 1, 83) in
  let b2 = gl_wb(b1, 2, 68) in
  let b3 = gl_wb(b2, 3, 49) in
  let b4 = gl_wb(b3, 4, 1) in
  let b5 = gl_wb(b4, 5, 0) in
  let b6 = gl_wb(b5, 6, 0) in
  let b7 = gl_wb(b6, 7, 13) in
  let b8 = gl_wb(b7, 8, 47) in
  let b9 = gl_wb(b8, 9, 116) in
  let b10 = gl_wb(b9, 10, 109) in
  let b11 = gl_wb(b10, 11, 112) in
  let b12 = gl_wb(b11, 12, 47) in
  let b13 = gl_wb(b12, 13, 103) in
  let b14 = gl_wb(b13, 14, 115) in
  let b15 = gl_wb(b14, 15, 100) in
  let b16 = gl_wb(b15, 16, 46) in
  let b17 = gl_wb(b16, 17, 115) in
  let b18 = gl_wb(b17, 18, 111) in
  let b19 = gl_wb(b18, 19, 99) in
  let b20 = gl_wb(b19, 20, 107) in
  (b20 >= 0) ? 21 : 21;

/// Perform gl validate frame (effect: mmap).
effect(mmap) fn gl_validate_frame(buf:int, n:int) -> int =
  n < 8 ? (0 - 1) :
  (gl_ub(buf, 0) != 71 || gl_ub(buf, 1) != 83 || gl_ub(buf, 2) != 68 || gl_ub(buf, 3) != 49) ? (0 - 1) :
  let plen = std_bin_get_u16_be(buf, 6) in
  (8 + plen > n) ? (0 - 1) : plen;

/// Iterative step helper for gl emit digits.
effect(mmap) fn gl_emit_digits_step(st:int, i:int, buf:int) -> int =
  let v = gl_rd64_le(st, 0) in
  let pos = gl_rd64_le(st, 8) in
  (v == 0 && i > 0) ? st :
  let d = v - (v / 10) * 10 in
  let wb = gl_wb(buf, 19 - pos, 48 + d) in
  let q = gl_put_u64_le(st, 0, v / 10) in
  let p0 = gl_put_u64_le(q, 8, pos + 1) in
  (wb + p0) >= 0 ? st : st;

/// Perform gl emit rtt line (effect: mmap, write).
effect(mmap, write) fn gl_emit_rtt_line(mem:int, rtt_us:int) -> int =
  let pfx = mem + 3072 in
  let dbuf = mem + 3200 in
  let st = mem + 3328 in
  let a = gl_wb(pfx, 0, 71) in
  let b = gl_wb(a, 1, 83) in
  let c = gl_wb(b, 2, 68) in
  let d = gl_wb(c, 3, 49) in
  let e = gl_wb(d, 4, 95) in
  let f = gl_wb(e, 5, 82) in
  let g = gl_wb(f, 6, 84) in
  let h = gl_wb(g, 7, 84) in
  let i = gl_wb(h, 8, 95) in
  let j = gl_wb(i, 9, 85) in
  let k = gl_wb(j, 10, 83) in
  let l = gl_wb(k, 11, 61) in
  let w1 = sys_write(1, l, 12) in
  let s0 = gl_put_u64_le(st, 0, rtt_us) in
  let s1 = gl_put_u64_le(s0, 8, 0) in
  let run = iterate(gl_emit_digits_step, 20, s1, dbuf) in
  let dlen = gl_rd64_le(run, 8) in
  let nl = gl_wb(dbuf, 20, 10) in
  let w2 = sys_write(1, nl + (20 - dlen), dlen) in
  let w3 = sys_write(1, dbuf + 20, 1) in
  (w1 + w2 + w3) & 0;

effect(mmap, net_tcp, read, write, close, clock_gettime)
/// [gsd sock] main. Params: (argc_dummy). Returns: int (negative/non-zero signals contract error).
fn gsd_sock_loopback_main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let sa = gl_init_sa(mem + (argc_dummy & 0)) in
  let req = mem + 256 in
  let rx_srv = mem + 512 in
  let rx_cli = mem + 768 in
  let ts0 = mem + 1024 in
  let ts1 = mem + 1088 in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 1 :
  let rb = sys_bind(srv, sa, 16) in
  rb != 0 ? 2 :
  let len_p = mem + 3584 in
  let l0 = gl_wb(len_p, 0, 16) in
  let rgs = sys_getsockname(srv, sa, l0) in
  rgs != 0 ? 3 :
  let rl = sys_listen(srv, 4) in
  rl != 0 ? 4 :
  let t0r = sys_clock_gettime(1, ts0) in
  let cli = sys_socket(2, 1, 0) in
  cli < 0 ? 5 :
  let rc = sys_connect(cli, sa, 16) in
  rc != 0 ? 6 :
  let acc = sys_accept(srv, 0, 0) in
  acc < 0 ? 7 :
  let req_len = gl_build_req(req) in
  let wn_cli = sys_write(cli, req, req_len) in
  wn_cli != req_len ? 13 :
  let rn_srv = sys_read(acc, rx_srv, 64) in
  let vlen = gl_validate_frame(rx_srv, rn_srv) in
  vlen != 13 ? 8 :
  let ack = gl_wb(rx_srv, 4, gl_ub(rx_srv, 4) | 128) in
  let wn_srv = sys_write(acc, ack, req_len) in
  wn_srv != req_len ? 14 :
  let rn_cli = sys_read(cli, rx_cli, 64) in
  let t1r = sys_clock_gettime(1, ts1) in
  let avlen = gl_validate_frame(rx_cli, rn_cli) in
  (avlen != 13 || gl_ub(rx_cli, 4) != 129 || gl_ub(rx_cli, 8) != 47 || gl_ub(rx_cli, 20) != 107) ? 9 :
  let s0 = gl_rd64_le(ts0, 0) in
  let ns0 = gl_rd64_le(ts0, 8) in
  let s1 = gl_rd64_le(ts1, 0) in
  let ns1 = gl_rd64_le(ts1, 8) in
  let rtt_us = (s1 - s0) * 1000000 + (ns1 - ns0) / 1000 + ((t0r + t1r) & 0) in
  let emit = gl_emit_rtt_line(mem, rtt_us) in
  // NEG 1: corrupted frame magic MUST be rejected
  let bad = gl_wb(rx_cli, 0, 88) in
  gl_validate_frame(bad, req_len) >= 0 ? 10 :
  let cl_a = sys_close(acc) in
  let cl_c = sys_close(cli) in
  let cl_s = sys_close(srv) in
  // NEG 2: dial closed listener port MUST fail closed
  let cli2 = sys_socket(2, 1, 0) in
  let dead = cli2 >= 0 ? sys_connect(cli2, sa, 16) : (0 - 111) in
  let cl_2 = cli2 >= 0 ? sys_close(cli2) : 0 in
  dead >= 0 ? 11 :
  rtt_us >= 5000 ? 12 : (0 + ((emit + cl_a + cl_c + cl_s + cl_2) & 0));
// === end std/gsd_sock_loopback.gs ===

