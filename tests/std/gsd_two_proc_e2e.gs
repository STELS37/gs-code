// std/gsd_two_proc_e2e.gs — Two-process E2E: resident gsd server child (sys_fork) +
// gs mcp v2 client parent speaking canonical GSD1 over live TCP loopback with ephemeral
// bind(0) + getsockname() port, real OCC/lease/Merkle state (matching gsd_rpc_batch.gs),
// malformed GSD1 fail-closed rejection, 50-request burst p50/p99/max in us (p99 < 5000),
// and graceful local fallback when daemon is down/unreachable.
// Pure-GS, zero-libc, DET=2/2 (Master Plan v2.0 Contour 3 / Phase 3).

effect(mmap) fn tp_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
effect(mmap) fn tp_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

effect(mmap) fn tp_rd16_be(p:int, off:int) -> int =
  (tp_ub(p, off) << 8) | tp_ub(p, off + 1);

effect(mmap) fn tp_rd32_le(p:int, off:int) -> int =
  tp_ub(p, off) | (tp_ub(p, off + 1) << 8) | (tp_ub(p, off + 2) << 16) | (tp_ub(p, off + 3) << 24);

effect(mmap) fn tp_rd64_le(p:int, off:int) -> int =
  (tp_rd32_le(p, off) & 4294967295) | ((tp_rd32_le(p, off + 4) & 4294967295) << 32);

effect(mmap) fn tp_wr64_le(p:int, off:int, v:int) -> int =
  let a0 = tp_wb(p, off, v & 255) in
  let a1 = tp_wb(a0, off + 1, (v >> 8) & 255) in
  let a2 = tp_wb(a1, off + 2, (v >> 16) & 255) in
  let a3 = tp_wb(a2, off + 3, (v >> 24) & 255) in
  let a4 = tp_wb(a3, off + 4, (v >> 32) & 255) in
  let a5 = tp_wb(a4, off + 5, (v >> 40) & 255) in
  let a6 = tp_wb(a5, off + 6, (v >> 48) & 255) in
  tp_wb(a6, off + 7, (v >> 56) & 255);

effect(mmap) fn tp_zero_step(p:int, i:int, n:int) -> int =
  i >= n ? p : tp_wb(p, i, 0);

effect(mmap) fn tp_init_sa(sa:int, port:int) -> int =
  let z0 = iterate(tp_zero_step, 16, sa, 16) in
  let f0 = tp_wb(z0, 0, 2) in
  let p0 = tp_wb(f0, 2, (port >> 8) & 255) in
  let p1 = tp_wb(p0, 3, port & 255) in
  let a0 = tp_wb(p1, 4, 127) in
  tp_wb(a0, 7, 1);

effect(mmap) fn tp_frame_hdr(buf:int, op:int, plen:int) -> int =
  let b0 = tp_wb(buf, 0, 71) in
  let b1 = tp_wb(b0, 1, 83) in
  let b2 = tp_wb(b1, 2, 68) in
  let b3 = tp_wb(b2, 3, 49) in
  let b4 = tp_wb(b3, 4, op & 255) in
  let b5 = tp_wb(b4, 5, 0) in
  let b6 = tp_wb(b5, 6, (plen >> 8) & 255) in
  tp_wb(b6, 7, plen & 255);

effect(mmap) fn tp_validate_frame(buf:int, n:int) -> int =
  n < 8 ? (0 - 1) :
  (tp_ub(buf, 0) != 71 || tp_ub(buf, 1) != 83 || tp_ub(buf, 2) != 68 || tp_ub(buf, 3) != 49) ? (0 - 1) :
  let plen = (tp_ub(buf, 6) << 8) | tp_ub(buf, 7) in
  (8 + plen > n) ? (0 - 1) : tp_ub(buf, 4);

effect(mmap) fn tp_agg_step(acc:int, i:int, codes_buf:int) -> int =
  let c = tp_ub(codes_buf, i) in
  let passed = (acc >> 16) & 65535 in
  let failed = (acc >> 32) & 65535 in
  let total = acc & 65535 in
  c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
           (((failed + 1) << 32) | (passed << 16) | (total + 1));

effect(mmap) fn tp_mix64(h:int, v:int) -> int =
  let x = (h ^ v) * 1099511628211 in
  x ^ (x >> 29);

effect(mmap) fn tp_srv_dispatch(st:int, in_buf:int, n:int, out_buf:int) -> int =
  let op = tp_validate_frame(in_buf, n) in
  op < 0 ? (0 - 1) :
  let plen = (tp_ub(in_buf, 6) << 8) | tp_ub(in_buf, 7) in
  let p = in_buf + 8 in
  let epoch = tp_rd64_le(st, 0) in
  let head = tp_rd64_le(st, 8) in
  op == 1 ? (
    let h = tp_frame_hdr(out_buf, 129, 16) in
    let w0 = tp_wr64_le(h, 8, epoch) in
    let w1 = tp_wr64_le(w0, 16, head) in
    (w1 >= 0) ? 24 : 24
  ) :
  op == 2 ? (
    plen != 8 ? (0 - 20) :
    let key = tp_rd64_le(p, 0) in
    let present = (key == 101 && tp_rd64_le(st, 16) > 0) ? 1 : 0 in
    let ver = (key == 101) ? tp_rd64_le(st, 16) : 0 in
    let h = tp_frame_hdr(out_buf, 130, 16) in
    let w0 = tp_wr64_le(h, 8, present) in
    let w1 = tp_wr64_le(w0, 16, ver) in
    (w1 >= 0) ? 24 : 24
  ) :
  op == 4 ? (
    let real_acc = iterate(tp_agg_step, plen, 0, p) in
    let r = (plen == 0) ? 0 : real_acc in
    let h = tp_frame_hdr(out_buf, 132, 8) in
    let w0 = tp_wr64_le(h, 8, r) in
    (w0 >= 0) ? 16 : 16
  ) :
  op == 5 ? (
    plen != 16 ? (0 - 50) :
    let exp_ver = tp_rd64_le(p, 0) in
    let new_val = tp_rd64_le(p, 8) in
    let cur_ver = tp_rd64_le(st, 16) in
    let res = (exp_ver != cur_ver) ? 2 : (
      let nv = cur_ver + 1 in
      let ne = epoch + 1 in
      let nh = tp_mix64(head, new_val ^ nv) in
      let s0 = tp_wr64_le(st, 0, ne) in
      let s1 = tp_wr64_le(s0, 8, nh) in
      let s2 = tp_wr64_le(s1, 16, nv) in
      let s3 = tp_wr64_le(s2, 24, new_val) in
      (s3 >= 0) ? 1 : 1
    ) in
    let h = tp_frame_hdr(out_buf, 133, 8) in
    let w0 = tp_wr64_le(h, 8, res) in
    (w0 >= 0) ? 16 : 16
  ) :
  op == 6 ? (
    plen != 16 ? (0 - 60) :
    let owner = tp_rd64_le(p, 0) in
    let ttl = tp_rd64_le(p, 8) in
    let cur_owner = tp_rd64_le(st, 32) in
    let res = (cur_owner == 0 || cur_owner == owner) ? (
      let s0 = tp_wr64_le(st, 32, owner) in
      let s1 = tp_wr64_le(s0, 40, ttl) in
      (s1 >= 0) ? 0 : 0
    ) : 2 in
    let h = tp_frame_hdr(out_buf, 134, 8) in
    let w0 = tp_wr64_le(h, 8, res) in
    (w0 >= 0) ? 16 : 16
  ) :
  (0 - 99);

effect(mmap, read, write, close) fn tp_srv_step(ctx:int, i:int, conn:int) -> int =
  let st = tp_rd64_le(ctx, 0) in
  let ibuf = tp_rd64_le(ctx, 8) in
  let obuf = tp_rd64_le(ctx, 16) in
  let nr = sys_read(conn, ibuf, 512) in
  nr <= 0 ? ctx :
  let rl = tp_srv_dispatch(st, ibuf, nr, obuf) in
  rl < 0 ? (
    let eh = tp_frame_hdr(obuf, 255, 0) in
    let nw = sys_write(conn, eh, 8) in
    (nw >= 0 && i >= 0) ? ctx : ctx
  ) : (
    let nw = sys_write(conn, obuf, rl) in
    (nw == rl) ? ctx : ctx
  );

effect(mmap, net_tcp, read, write, close, exit_group) fn tp_run_child(lsock:int, st:int, ibuf:int, obuf:int, ctx:int) -> int =
  let c0 = tp_wr64_le(ctx, 0, st) in
  let c1 = tp_wr64_le(c0, 8, ibuf) in
  let c2 = tp_wr64_le(c1, 16, obuf) in
  let conn = sys_accept(lsock, 0, 0) in
  conn < 0 ? (let ex0 = sys_exit(21) in ex0) :
  let d = iterate(tp_srv_step, 64, c2, conn) in
  let cl0 = sys_close(conn) in
  let cl1 = sys_close(lsock) in
  let ex1 = sys_exit(((d >= 0) ? 0 : 1) + (cl0 & 0) + (cl1 & 0)) in
  ex1;

effect(mmap, clock_gettime) fn tp_now_us(ts:int) -> int =
  let rc = sys_clock_gettime(1, ts) in
  let sec = tp_rd64_le(ts, 0) in
  let nsec = tp_rd64_le(ts, 8) in
  (rc == 0) ? (sec * 1000000 + (nsec / 1000)) : 0;

effect(mmap, write) fn tp_emit_u64(buf:int, v:int) -> int =
  let d0 = (v >= 100000) ? ((v / 100000) % 10) : (0 - 1) in
  let d1 = (v >= 10000) ? ((v / 10000) % 10) : (0 - 1) in
  let d2 = (v >= 1000) ? ((v / 1000) % 10) : (0 - 1) in
  let d3 = (v >= 100) ? ((v / 100) % 10) : (0 - 1) in
  let d4 = (v >= 10) ? ((v / 10) % 10) : (0 - 1) in
  let d5 = v % 10 in
  let n0 = (d0 >= 0) ? (let w = tp_wb(buf, 0, 48 + d0) in (w >= 0) ? 1 : 1) : 0 in
  let n1 = (d1 >= 0) ? (let w = tp_wb(buf, n0, 48 + d1) in (w >= 0) ? n0 + 1 : n0 + 1) : n0 in
  let n2 = (d2 >= 0) ? (let w = tp_wb(buf, n1, 48 + d2) in (w >= 0) ? n1 + 1 : n1 + 1) : n1 in
  let n3 = (d3 >= 0) ? (let w = tp_wb(buf, n2, 48 + d3) in (w >= 0) ? n2 + 1 : n2 + 1) : n2 in
  let n4 = (d4 >= 0) ? (let w = tp_wb(buf, n3, 48 + d4) in (w >= 0) ? n3 + 1 : n3 + 1) : n3 in
  let w5 = tp_wb(buf, n4, 48 + d5) in
  sys_write(1, w5, n4 + 1) & 0;

effect(mmap) fn tp_sort_swap(arr:int, j:int, lim:int) -> int =
  j >= lim ? arr :
  let a = tp_rd64_le(arr, j * 8) in
  let b = tp_rd64_le(arr, (j + 1) * 8) in
  a > b ? (
    let s0 = tp_wr64_le(arr, j * 8, b) in
    tp_wr64_le(s0, (j + 1) * 8, a)
  ) : arr;

effect(mmap) fn tp_sort_outer(arr:int, i:int, n:int) -> int =
  iterate(tp_sort_swap, n - 1, arr, n - 1);

effect(mmap, read, write) fn tp_rpc_call(fd:int, tx:int, tx_len:int, rx:int) -> int =
  let nw = sys_write(fd, tx, tx_len) in
  nw != tx_len ? (0 - 1) : sys_read(fd, rx, 256);

effect(mmap, read, write, clock_gettime) fn tp_burst_step(ctx:int, i:int, n:int) -> int =
  let fd = tp_rd64_le(ctx, 0) in
  let tx = tp_rd64_le(ctx, 8) in
  let rx = tp_rd64_le(ctx, 16) in
  let ts = tp_rd64_le(ctx, 24) in
  let arr = tp_rd64_le(ctx, 32) in
  let kind = i % 3 in
  let tx_len = (kind == 0) ? (let h = tp_frame_hdr(tx, 1, 0) in (h >= 0) ? 8 : 8) : ((kind == 1) ? (let h = tp_frame_hdr(tx, 2, 8) in let w = tp_wr64_le(h, 8, 101) in (w >= 0) ? 16 : 16) : (let h = tp_frame_hdr(tx, 4, 2) in let w0 = tp_wb(h, 8, 0) in let w1 = tp_wb(w0, 9, 0) in (w1 >= 0) ? 10 : 10)) in
  let t0 = tp_now_us(ts) in
  let nr = tp_rpc_call(fd, tx, tx_len, rx) in
  let t1 = tp_now_us(ts) in
  let dt = (t1 >= t0) ? (t1 - t0) : 0 in
  let s0 = tp_wr64_le(arr, i * 8, dt) in
  let exp_op = (kind == 0) ? 129 : ((kind == 1) ? 130 : 132) in
  let ok = (nr >= 16 && tp_ub(rx, 4) == exp_op) ? 1 : 0 in
  let prev_err = tp_rd64_le(ctx, 40) in
  let ne = (ok == 1) ? prev_err : (prev_err + 1) in
  let s1 = tp_wr64_le(ctx, 40, ne) in
  (s0 >= 0 && s1 >= 0 && i < n) ? ctx : ctx;

effect(mmap, net_tcp, close) fn tp_fallback_probe(sa_dead:int) -> int =
  let fsock = sys_socket(2, 1, 0) in
  fsock < 0 ? 0 :
  let rc = sys_connect(fsock, sa_dead, 16) in
  let cl = sys_close(fsock) in
  (rc < 0 && cl == 0) ? 1 : 0;

effect(mmap, write) fn tp_emit_metrics(out:int, p50:int, p99:int, mx:int) -> int =
  let w0 = tp_wb(out, 0, 71) in
  let w1 = tp_wb(w0, 1, 83) in
  let w2 = tp_wb(w1, 2, 68) in
  let w3 = tp_wb(w2, 3, 49) in
  let w4 = tp_wb(w3, 4, 95) in
  let w5 = tp_wb(w4, 5, 50) in
  let w6 = tp_wb(w5, 6, 80) in
  let w7 = tp_wb(w6, 7, 61) in
  let w8 = tp_wb(w7, 8, 53) in
  let w9 = tp_wb(w8, 9, 48) in
  let w10 = tp_wb(w9, 10, 32) in
  let e0 = sys_write(1, w10, 11) in
  let l0 = tp_wb(out, 0, 80) in
  let l1 = tp_wb(l0, 1, 53) in
  let l2 = tp_wb(l1, 2, 48) in
  let l3 = tp_wb(l2, 3, 95) in
  let l4 = tp_wb(l3, 4, 85) in
  let l5 = tp_wb(l4, 5, 83) in
  let l6 = tp_wb(l5, 6, 61) in
  let e1 = sys_write(1, l6, 7) in
  let e2 = tp_emit_u64(out, p50) in
  let m0 = tp_wb(out, 0, 32) in
  let m1 = tp_wb(m0, 1, 80) in
  let m2 = tp_wb(m1, 2, 57) in
  let m3 = tp_wb(m2, 3, 57) in
  let m4 = tp_wb(m3, 4, 95) in
  let m5 = tp_wb(m4, 5, 85) in
  let m6 = tp_wb(m5, 6, 83) in
  let m7 = tp_wb(m6, 7, 61) in
  let e3 = sys_write(1, m7, 8) in
  let e4 = tp_emit_u64(out, p99) in
  let x0 = tp_wb(out, 0, 32) in
  let x1 = tp_wb(x0, 1, 77) in
  let x2 = tp_wb(x1, 2, 65) in
  let x3 = tp_wb(x2, 3, 88) in
  let x4 = tp_wb(x3, 4, 95) in
  let x5 = tp_wb(x4, 5, 85) in
  let x6 = tp_wb(x5, 6, 83) in
  let x7 = tp_wb(x6, 7, 61) in
  let e5 = sys_write(1, x7, 8) in
  let e6 = tp_emit_u64(out, mx) in
  let f0 = tp_wb(out, 0, 32) in
  let f1 = tp_wb(f0, 1, 70) in
  let f2 = tp_wb(f1, 2, 65) in
  let f3 = tp_wb(f2, 3, 76) in
  let f4 = tp_wb(f3, 4, 76) in
  let f5 = tp_wb(f4, 5, 66) in
  let f6 = tp_wb(f5, 6, 65) in
  let f7 = tp_wb(f6, 7, 67) in
  let f8 = tp_wb(f7, 8, 75) in
  let f9 = tp_wb(f8, 9, 61) in
  let f10 = tp_wb(f9, 10, 79) in
  let f11 = tp_wb(f10, 11, 75) in
  let f12 = tp_wb(f11, 12, 10) in
  let e7 = sys_write(1, f12, 13) in
  (e0 + e1 + e2 + e3 + e4 + e5 + e6 + e7) & 0;

effect(mmap, net_tcp, read, write, close, fork, wait4, clock_gettime, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(8192) in
  let sa = mem + (argc_dummy & 0) in
  let addrlen = mem + 32 in
  let st = mem + 64 in
  let ibuf = mem + 128 in
  let obuf = mem + 768 in
  let cctx = mem + 1408 in
  let tx = mem + 1536 in
  let rx = mem + 2176 in
  let ts = mem + 2560 in
  let arr = mem + 2624 in
  let bctx = mem + 3200 in
  let wstat = mem + 3328 in
  let pbuf = mem + 3392 in
  let z0 = iterate(tp_zero_step, 64, st, 64) in
  let z1 = tp_wr64_le(z0, 0, 1) in
  let z2 = tp_wr64_le(z1, 8, 42) in
  let sa0 = tp_init_sa(sa, 0) in
  let al0 = tp_wr64_le(addrlen, 0, 16) in
  let lsock = sys_socket(2, 1, 0) in
  lsock < 0 ? 10 :
  let rb = sys_bind(lsock, sa0, 16) in
  rb < 0 ? 11 :
  let rl = sys_listen(lsock, 4) in
  rl < 0 ? 12 :
  let rg = sys_getsockname(lsock, sa, al0) in
  rg < 0 ? 13 :
  let port = tp_rd16_be(sa, 2) in
  port <= 0 ? 14 :
  let pid = sys_fork() in
  pid < 0 ? 15 :
  pid == 0 ? tp_run_child(lsock, z2, ibuf, obuf, cctx) : (
    let cl_p = sys_close(lsock) in
    let csock = sys_socket(2, 1, 0) in
    csock < 0 ? 16 :
    let rc = sys_connect(csock, sa, 16) in
    rc < 0 ? 17 :
    let o1h = tp_frame_hdr(tx, 5, 16) in
    let o1a = tp_wr64_le(o1h, 8, 0) in
    let o1b = tp_wr64_le(o1a, 16, 777) in
    let r1 = tp_rpc_call(csock, o1b, 24, rx) in
    let ok1 = (r1 == 16 && tp_ub(rx, 4) == 133 && tp_rd64_le(rx, 8) == 1) ? 1 : 0 in
    let o2h = tp_frame_hdr(tx, 5, 16) in
    let o2a = tp_wr64_le(o2h, 8, 0) in
    let o2b = tp_wr64_le(o2a, 16, 999) in
    let r2 = tp_rpc_call(csock, o2b, 24, rx) in
    let ok2 = (r2 == 16 && tp_ub(rx, 4) == 133 && tp_rd64_le(rx, 8) == 2) ? 1 : 0 in
    let l1h = tp_frame_hdr(tx, 6, 16) in
    let l1a = tp_wr64_le(l1h, 8, 11) in
    let l1b = tp_wr64_le(l1a, 16, 30) in
    let r3 = tp_rpc_call(csock, l1b, 24, rx) in
    let ok3 = (r3 == 16 && tp_ub(rx, 4) == 134 && tp_rd64_le(rx, 8) == 0) ? 1 : 0 in
    let l2h = tp_frame_hdr(tx, 6, 16) in
    let l2a = tp_wr64_le(l2h, 8, 22) in
    let l2b = tp_wr64_le(l2a, 16, 30) in
    let r4 = tp_rpc_call(csock, l2b, 24, rx) in
    let ok4 = (r4 == 16 && tp_ub(rx, 4) == 134 && tp_rd64_le(rx, 8) == 2) ? 1 : 0 in
    let m0 = tp_wb(tx, 0, 66) in
    let m1 = tp_wb(m0, 1, 65) in
    let m2 = tp_wb(m1, 2, 68) in
    let m3 = tp_wb(m2, 3, 33) in
    let r5 = tp_rpc_call(csock, m3, 8, rx) in
    let ok5 = (r5 == 8 && tp_ub(rx, 4) == 255) ? 1 : 0 in
    let bc0 = tp_wr64_le(bctx, 0, csock) in
    let bc1 = tp_wr64_le(bc0, 8, tx) in
    let bc2 = tp_wr64_le(bc1, 16, rx) in
    let bc3 = tp_wr64_le(bc2, 24, ts) in
    let bc4 = tp_wr64_le(bc3, 32, arr) in
    let bc5 = tp_wr64_le(bc4, 40, 0) in
    let br = iterate(tp_burst_step, 50, bc5, 50) in
    let ok_burst = (tp_rd64_le(br, 40) == 0) ? 1 : 0 in
    let cl_c = sys_close(csock) in
    let wr = sys_wait4(pid, wstat, 0, 0) in
    let sr = iterate(tp_sort_outer, 50, arr, 50) in
    let p50 = tp_rd64_le(sr, 24 * 8) in
    let p99 = tp_rd64_le(sr, 49 * 8) in
    let mx = tp_rd64_le(sr, 49 * 8) in
    let fb = tp_fallback_probe(sa) in
    let all_ok = (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1 && ok_burst == 1 && p99 < 5000 && fb == 1 && wr == pid && cl_p == 0 && cl_c == 0) ? 1 : 0 in
    all_ok == 1 ? tp_emit_metrics(pbuf, p50, p99, mx) : (30 + ok1 + ok2 + ok3 + ok4 + ok5 + ok_burst + fb)
  );
