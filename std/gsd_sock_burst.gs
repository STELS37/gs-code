// std/gsd_sock_burst.gs — Persistent TCP loopback GSD1 burst latency gate (100 reqs across
// op=1 context, op=2 ?hole, op=4 batch_impact) measuring exact p50/p99/max in integer
// microseconds via CLOCK_MONOTONIC (target p99 < 5000 us) + fail-closed negative checks.
// Pure-GS, zero-libc, DET=2/2 (Master Plan v2.0 Contour 3 / Phase 3).

effect(mmap) fn gb_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
effect(mmap) fn gb_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

effect(mmap) fn gb_rd32(p:int, off:int) -> int =
  gb_ub(p, off) | (gb_ub(p, off + 1) << 8) | (gb_ub(p, off + 2) << 16) | (gb_ub(p, off + 3) << 24);

effect(mmap) fn gb_rd64(p:int, off:int) -> int =
  (gb_rd32(p, off) & 4294967295) | ((gb_rd32(p, off + 4) & 4294967295) << 32);

effect(mmap) fn gb_wr64(p:int, off:int, v:int) -> int =
  let a0 = gb_wb(p, off, v & 255) in
  let a1 = gb_wb(a0, off + 1, (v >> 8) & 255) in
  let a2 = gb_wb(a1, off + 2, (v >> 16) & 255) in
  let a3 = gb_wb(a2, off + 3, (v >> 24) & 255) in
  let a4 = gb_wb(a3, off + 4, (v >> 32) & 255) in
  let a5 = gb_wb(a4, off + 5, (v >> 40) & 255) in
  let a6 = gb_wb(a5, off + 6, (v >> 48) & 255) in
  gb_wb(a6, off + 7, (v >> 56) & 255);

effect(mmap) fn gb_zero_step(p:int, i:int, n:int) -> int =
  i >= n ? p : gb_wb(p, i, 0);

// 127.0.0.1:19481 (0x4c19 = 76, 25)
effect(mmap, proc) fn gb_init_sa(sa:int) -> int =
  let port = 19481 + (sys_getpid() & 1023) in
  let z0 = iterate(gb_zero_step, 16, sa, 16) in
  let f0 = gb_wb(z0, 0, 2) in
  let p0 = gb_wb(f0, 2, (port >> 8) & 255) in
  let p1 = gb_wb(p0, 3, port & 255) in
  let a0 = gb_wb(p1, 4, 127) in
  gb_wb(a0, 7, 1);

effect(mmap) fn gb_frame_hdr(buf:int, op:int, plen:int) -> int =
  let b0 = gb_wb(buf, 0, 71) in
  let b1 = gb_wb(b0, 1, 83) in
  let b2 = gb_wb(b1, 2, 68) in
  let b3 = gb_wb(b2, 3, 49) in
  let b4 = gb_wb(b3, 4, op & 255) in
  let b5 = gb_wb(b4, 5, 0) in
  let b6 = gb_wb(b5, 6, (plen >> 8) & 255) in
  gb_wb(b6, 7, plen & 255);

effect(mmap) fn gb_validate_frame(buf:int, n:int) -> int =
  n < 8 ? (0 - 1) :
  (gb_ub(buf, 0) != 71 || gb_ub(buf, 1) != 83 || gb_ub(buf, 2) != 68 || gb_ub(buf, 3) != 49) ? (0 - 1) :
  let plen = (gb_ub(buf, 6) << 8) | gb_ub(buf, 7) in
  (8 + plen > n) ? (0 - 1) : gb_ub(buf, 4);

effect(mmap) fn gb_agg_step(acc:int, i:int, codes_buf:int) -> int =
  let c = gb_ub(codes_buf, i) in
  let passed = (acc >> 16) & 65535 in
  let failed = (acc >> 32) & 65535 in
  let total = acc & 65535 in
  c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
           (((failed + 1) << 32) | (passed << 16) | (total + 1));

// GSD1 wire dispatcher matching tools/gs-swarm-daemon/gsd_rpc_batch.gs op 1/2/4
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

effect(mmap) fn gb_bubble_inner(lats:int, j:int, limit:int) -> int =
  j >= limit ? lats :
  let a = gb_rd64(lats, j * 8) in
  let b = gb_rd64(lats, (j + 1) * 8) in
  a <= b ? lats :
  let w0 = gb_wr64(lats, j * 8, b) in
  gb_wr64(w0, (j + 1) * 8, a);

effect(mmap) fn gb_sort_outer(lats:int, i:int, n:int) -> int =
  iterate(gb_bubble_inner, n - 1, lats, n - 1);

effect(mmap) fn gb_digits_step(st:int, i:int, buf:int) -> int =
  let v = gb_rd64(st, 0) in
  let pos = gb_rd64(st, 8) in
  (v == 0 && i > 0) ? st :
  let d = v - (v / 10) * 10 in
  let wb = gb_wb(buf, 19 - pos, 48 + d) in
  let q = gb_wr64(st, 0, v / 10) in
  let p0 = gb_wr64(q, 8, pos + 1) in
  (wb + p0) >= 0 ? st : st;

effect(mmap, write) fn gb_emit_u64(mem:int, v:int) -> int =
  let dbuf = mem + 3200 in
  let st = mem + 3328 in
  let s0 = gb_wr64(st, 0, v) in
  let s1 = gb_wr64(s0, 8, 0) in
  let run = iterate(gb_digits_step, 20, s1, dbuf) in
  let dlen = gb_rd64(run, 8) in
  let w = sys_write(1, dbuf + (20 - dlen), dlen) in
  w & 0;

effect(mmap, write) fn gb_emit_str_lit(buf:int, n:int) -> int =
  sys_write(1, buf, n) & 0;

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

effect(mmap, net_tcp, read, write, close, clock_gettime, proc) fn main(argc_dummy:int) -> int =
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
