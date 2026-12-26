// std/gsd_mcp_crash_fallback_e2e.gs — Live E2E connecting gs mcp v2 batch impact
// (mirroring gmo_batch_impact_aggregate from std/gmc-oracle-parts/gmc_oracle_p02.gs)
// to a real Linux epoll GSD1 daemon (sys_epoll_create1/ctl/wait, bind(0)+getsockname)
// with: (1) healthy op=4 batch_impact (all-pass + partial-fail), (2) active daemon
// malformed-frame fail-closed reject (status=99, NO fallback), (3) mid-session SIGKILL
// crash + wait4 reap + transparent local fallback without state corruption.
// Pure-GS, zero-libc, DET=2/2 (Master Plan v2.0 Contour 3 / Phase 3).

effect(mmap) fn mc_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
effect(mmap) fn mc_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

effect(mmap) fn mc_rd16_be(p:int, off:int) -> int =
  (mc_ub(p, off) << 8) | mc_ub(p, off + 1);

effect(mmap) fn mc_rd32_be(p:int, off:int) -> int =
  (mc_ub(p, off) << 24) | (mc_ub(p, off + 1) << 16) | (mc_ub(p, off + 2) << 8) | mc_ub(p, off + 3);

effect(mmap) fn mc_wr32_be(p:int, off:int, v:int) -> int =
  let a0 = mc_wb(p, off, (v >> 24) & 255) in
  let a1 = mc_wb(a0, off + 1, (v >> 16) & 255) in
  let a2 = mc_wb(a1, off + 2, (v >> 8) & 255) in
  mc_wb(a2, off + 3, v & 255);

effect(mmap) fn mc_rd32_le(p:int, off:int) -> int =
  mc_ub(p, off) | (mc_ub(p, off + 1) << 8) | (mc_ub(p, off + 2) << 16) | (mc_ub(p, off + 3) << 24);

effect(mmap) fn mc_wr32_le(p:int, off:int, v:int) -> int =
  let a0 = mc_wb(p, off, v & 255) in
  let a1 = mc_wb(a0, off + 1, (v >> 8) & 255) in
  let a2 = mc_wb(a1, off + 2, (v >> 16) & 255) in
  mc_wb(a2, off + 3, (v >> 24) & 255);

effect(mmap) fn mc_rd64_le(p:int, off:int) -> int =
  (mc_rd32_le(p, off) & 4294967295) | ((mc_rd32_le(p, off + 4) & 4294967295) << 32);

effect(mmap) fn mc_wr64_le(p:int, off:int, v:int) -> int =
  let a0 = mc_wr32_le(p, off, v & 4294967295) in
  mc_wr32_le(a0, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn mc_zero_step(p:int, i:int, n:int) -> int =
  i >= n ? p : mc_wb(p, i, 0);

effect(mmap) fn mc_init_sa(sa:int, port:int) -> int =
  let z0 = iterate(mc_zero_step, 16, sa, 16) in
  let f0 = mc_wb(z0, 0, 2) in
  let p0 = mc_wb(f0, 2, (port >> 8) & 255) in
  let p1 = mc_wb(p0, 3, port & 255) in
  let a0 = mc_wb(p1, 4, 127) in
  mc_wb(a0, 7, 1);

effect(mmap) fn mc_put_epoll_ev(ev:int, events:int, fd:int) -> int =
  let e0 = mc_wr32_le(ev, 0, events) in
  mc_wr64_le(e0, 4, fd);

effect(mmap) fn mc_frame_hdr(buf:int, op:int, plen:int) -> int =
  let b0 = mc_wb(buf, 0, 71) in
  let b1 = mc_wb(b0, 1, 83) in
  let b2 = mc_wb(b1, 2, 68) in
  let b3 = mc_wb(b2, 3, 49) in
  let b4 = mc_wb(b3, 4, op & 255) in
  let b5 = mc_wb(b4, 5, 0) in
  let b6 = mc_wb(b5, 6, (plen >> 8) & 255) in
  mc_wb(b6, 7, plen & 255);

effect(mmap) fn mc_magic_ok(buf:int) -> int =
  (mc_ub(buf, 0) == 71 && mc_ub(buf, 1) == 83 && mc_ub(buf, 2) == 68 && mc_ub(buf, 3) == 49) ? 1 : 0;

// Exact mirror of gmo_agg_step / gmo_batch_impact_aggregate from gmc_oracle_p02.gs
effect(mmap) fn mc_agg_step(acc:int, i:int, codes_buf:int) -> int =
  let c = mc_ub(codes_buf, i) in
  let passed = (acc >> 16) & 65535 in
  let failed = (acc >> 32) & 65535 in
  let total = acc & 65535 in
  c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
           (((failed + 1) << 32) | (passed << 16) | (total + 1));

effect(mmap) fn mc_local_batch_impact(codes_buf:int, count:int) -> int =
  (count < 0 || count > 256) ? (0 - 1) :
  iterate(mc_agg_step, count, 0, codes_buf);


// Count open file descriptors via /proc/self/fd using getdents64 (zero-libc, iterative)
effect(mmap) fn mc_dents_step(st:int, i:int, dctx:int) -> int =
  let off = mc_rd64_le(dctx, 0) in
  let end = mc_rd64_le(dctx, 8) in
  let buf = mc_rd64_le(dctx, 16) in
  off + 18 >= end ? (st + (i & 0)) : (
    let rl = (mc_ub(buf, off + 16)) | (mc_ub(buf, off + 17) << 8) in
    rl <= 0 ? st : (
      let s0 = mc_wr64_le(dctx, 0, off + rl) in
      (s0 >= 0) ? (st + 1) : st
    )
  );

effect(mmap, openat, getdents64, close)
fn mc_count_fds(path_buf:int, dbuf:int) -> int =
  let p0 = mc_wb(path_buf, 0, 47) in let p1 = mc_wb(p0, 1, 112) in let p2 = mc_wb(p1, 2, 114) in
  let p3 = mc_wb(p2, 3, 111) in let p4 = mc_wb(p3, 4, 99) in let p5 = mc_wb(p4, 5, 47) in
  let p6 = mc_wb(p5, 6, 115) in let p7 = mc_wb(p6, 7, 101) in let p8 = mc_wb(p7, 8, 108) in
  let p9 = mc_wb(p8, 9, 102) in let p10 = mc_wb(p9, 10, 47) in let p11 = mc_wb(p10, 11, 102) in
  let p12 = mc_wb(p11, 12, 100) in let p13 = mc_wb(p12, 13, 0) in
  let dfd = sys_openat(0 - 100, p13, 720896, 0) in
  dfd < 0 ? (0 - 1) : (
    let n = sys_getdents64(dfd, dbuf, 4096) in
    let cl = sys_close(dfd) in
    (n < 0 || cl != 0) ? (0 - 1) : (
      let dctx = path_buf + 32 in
      let c0 = mc_wr64_le(dctx, 0, 0) in
      let c1 = mc_wr64_le(c0, 8, n) in
      let c2 = mc_wr64_le(c1, 16, dbuf) in
      iterate(mc_dents_step, 128, 0, c2)
    )
  );

// Server-side GSD1 dispatcher matching gsd_loop_server.gs (op=4 batch_impact, op=7 TREE_HEAD)
effect(mmap) fn mc_srv_dispatch(ibuf:int, nr:int, obuf:int, ctx:int) -> int =
  (nr < 8 || mc_magic_ok(ibuf) == 0) ? (
    let h = mc_frame_hdr(obuf, 0, 8) in
    let w = mc_wr32_be(h, 8, 99) in
    let z = mc_wr32_be(w, 12, 0) in
    (z >= 0) ? 16 : 16
  ) : (
    let op = mc_ub(ibuf, 4) in
    let plen = mc_rd16_be(ibuf, 6) in
    op == 4 ? (
      let lane = mc_ub(ibuf, 5) in
      let ew = mc_rd64_le(ctx, 56) in
      let ew_next = lane == 0 ? (((ew * 7) + 1000) / 8) : ew in
      let _sew = mc_wr64_le(ctx, 56, ew_next) in
      (lane == 0 && ew >= 650) ? (
        let h = mc_frame_hdr(obuf, 133, 8) in
        let w = mc_wr32_be(h, 8, 429) in
        let z = mc_wr32_be(w, 12, ew) in
        (z >= 0) ? 16 : 16
      ) : (
        let agg = (plen <= 256 && 8 + plen <= nr) ? mc_local_batch_impact(ibuf + 8, plen) : (0 - 1) in
        agg < 0 ? (
          let h = mc_frame_hdr(obuf, 0, 8) in
          let w = mc_wr32_be(h, 8, 95) in
          let z = mc_wr32_be(w, 12, op) in
          (z >= 0) ? 16 : 16
        ) : (
          let h = mc_frame_hdr(obuf, 132, 8) in
          let w = mc_wr64_le(h, 8, agg) in
          (w >= 0) ? 16 : 16
        )
      )
    ) : (
      let h = mc_frame_hdr(obuf, 0, 8) in
      let w = mc_wr32_be(h, 8, 95) in
      let z = mc_wr32_be(w, 12, op) in
      (z >= 0) ? 16 : 16
    )
  );

effect(mmap, net_tcp, read, write, close)
fn mc_epoll_step(ctx:int, iter:int, lim:int) -> int =
  let ep = mc_rd64_le(ctx, 0) in
  let lfd = mc_rd64_le(ctx, 8) in
  let ev = mc_rd64_le(ctx, 16) in
  let evs = mc_rd64_le(ctx, 24) in
  let ibuf = mc_rd64_le(ctx, 32) in
  let obuf = mc_rd64_le(ctx, 40) in
  let cfd_cur = mc_rd64_le(ctx, 48) in
  let n = sys_epoll_wait(ep, evs, 4, 2000) in
  n <= 0 ? (iter < lim ? ctx : ctx) : (
    let fd0 = mc_rd64_le(evs, 4) in
    fd0 == lfd ? (
      let afd = sys_accept(lfd, 0, 0) in
      afd < 0 ? ctx : (
        let pe = mc_put_epoll_ev(ev, 1, afd) in
        let ec = sys_epoll_ctl(ep, 1, afd, pe) in
        let s0 = mc_wr64_le(ctx, 48, afd) in
        (ec >= 0 && s0 >= 0) ? ctx : ctx
      )
    ) : (
      let nr = sys_read(fd0, ibuf, 512) in
      nr <= 0 ? (
        let ed = sys_epoll_ctl(ep, 2, fd0, ev) in
        let cl = sys_close(fd0) in
        let s0 = mc_wr64_le(ctx, 48, cfd_cur * 0) in
        (ed + cl + s0 >= 0) ? ctx : ctx
      ) : (
        let rl = mc_srv_dispatch(ibuf, nr, obuf, ctx) in
        let nw = sys_write(fd0, obuf, rl) in
        (nw == rl) ? ctx : ctx
      )
    )
  );

effect(mmap, net_tcp, read, write, close, exit_group)
fn mc_run_daemon(lfd:int, ep:int, ev:int, evs:int, ibuf:int, obuf:int, ctx:int) -> int =
  let c0 = mc_wr64_le(ctx, 0, ep) in
  let c1 = mc_wr64_le(c0, 8, lfd) in
  let c2 = mc_wr64_le(c1, 16, ev) in
  let c3 = mc_wr64_le(c2, 24, evs) in
  let c4 = mc_wr64_le(c3, 32, ibuf) in
  let c5 = mc_wr64_le(c4, 40, obuf) in
  let c6a = mc_wr64_le(c5, 48, 0) in
  let c6 = mc_wr64_le(c6a, 56, 0) in
  let lp = iterate(mc_epoll_step, 128, c6, 128) in
  let cl0 = sys_close(ep) in
  let cl1 = sys_close(lfd) in
  sys_exit((lp >= 0 && cl0 == 0 && cl1 == 0) ? 0 : 1);

// Client call with strict fail-closed validation on corrupted active-daemon frames
// Returns: >=0 packed aggregate, -99 corrupted/rejected frame from active daemon,
//          -2 daemon unreachable/EOF (triggers transparent local fallback!)
effect(mmap, read, write)
fn mc_remote_batch_lane(fd:int, tx:int, rx:int, codes:int, count:int, lane:int) -> int =
  let h = mc_frame_hdr(tx, 4, count) in
  let hl = mc_wb(h, 5, lane & 255) in
  let c0 = (count >= 1) ? mc_wb(hl, 8, mc_ub(codes, 0)) : hl in
  let c1 = (count >= 2) ? mc_wb(c0, 9, mc_ub(codes, 1)) : c0 in
  let c2 = (count >= 3) ? mc_wb(c1, 10, mc_ub(codes, 2)) : c1 in
  let nw = sys_write(fd, c2, 8 + count) in
  nw != 8 + count ? (0 - 2) : (
    let nr = sys_read(fd, rx, 256) in
    nr <= 0 ? (0 - 2) : (
      (nr < 16 || mc_magic_ok(rx) == 0) ? (0 - 99) : (
        mc_ub(rx, 4) == 133 ? (0 - 429) : (mc_ub(rx, 4) == 132 ? mc_rd64_le(rx, 8) : (0 - 99))
      )
    )
  );

effect(mmap, read, write)
fn mc_storm_step(shed_cnt:int, i:int, ctx:int) -> int =
  let fd = mc_rd64_le(ctx, 0) in
  let tx = mc_rd64_le(ctx, 8) in
  let rx = mc_rd64_le(ctx, 16) in
  let codes = mc_rd64_le(ctx, 24) in
  let r = mc_remote_batch_lane(fd, tx, rx, codes, 2, 0) in
  r == (0 - 429) ? (shed_cnt + 1) : shed_cnt;

effect(mmap, read, write)
fn mc_remote_batch_impact(fd:int, tx:int, rx:int, codes:int, count:int) -> int =
  let h = mc_frame_hdr(tx, 4, count) in
  let c0 = (count >= 1) ? mc_wb(h, 8, mc_ub(codes, 0)) : h in
  let c1 = (count >= 2) ? mc_wb(c0, 9, mc_ub(codes, 1)) : c0 in
  let c2 = (count >= 3) ? mc_wb(c1, 10, mc_ub(codes, 2)) : c1 in
  let nw = sys_write(fd, c2, 8 + count) in
  nw != 8 + count ? (0 - 2) : (
    let nr = sys_read(fd, rx, 256) in
    nr <= 0 ? (0 - 2) : (
      (nr < 16 || mc_magic_ok(rx) == 0) ? (0 - 99) : (
        mc_ub(rx, 4) == 132 ? mc_rd64_le(rx, 8) : (0 - 99)
      )
    )
  );

// Unified gs mcp v2 call: remote GSD1 first; on daemon EOF/crash (-2) falls back to local
// gmo_batch_impact_aggregate; on corrupted active-daemon response (-99) FAILS CLOSED!
effect(mmap, read, write)
fn mc_call_batch_impact(fd:int, tx:int, rx:int, codes:int, count:int) -> int =
  let r = mc_remote_batch_impact(fd, tx, rx, codes, count) in
  r == (0 - 2) ? mc_local_batch_impact(codes, count) : r;

effect(mmap, clock_gettime) fn mc_now_us(ts:int) -> int =
  let rc = sys_clock_gettime(1, ts) in
  let sec = mc_rd64_le(ts, 0) in
  let nsec = mc_rd64_le(ts, 8) in
  (rc == 0) ? (sec * 1000000 + (nsec / 1000)) : 0;

effect(mmap, write) fn mc_emit_u64(buf:int, v:int) -> int =
  let d0 = (v >= 100000) ? ((v / 100000) % 10) : (0 - 1) in
  let d1 = (v >= 10000) ? ((v / 10000) % 10) : (0 - 1) in
  let d2 = (v >= 1000) ? ((v / 1000) % 10) : (0 - 1) in
  let d3 = (v >= 100) ? ((v / 100) % 10) : (0 - 1) in
  let d4 = (v >= 10) ? ((v / 10) % 10) : (0 - 1) in
  let d5 = v % 10 in
  let n0 = (d0 >= 0) ? (let w = mc_wb(buf, 0, 48 + d0) in (w >= 0) ? 1 : 1) : 0 in
  let n1 = (d1 >= 0) ? (let w = mc_wb(buf, n0, 48 + d1) in (w >= 0) ? n0 + 1 : n0 + 1) : n0 in
  let n2 = (d2 >= 0) ? (let w = mc_wb(buf, n1, 48 + d2) in (w >= 0) ? n1 + 1 : n1 + 1) : n1 in
  let n3 = (d3 >= 0) ? (let w = mc_wb(buf, n2, 48 + d3) in (w >= 0) ? n2 + 1 : n2 + 1) : n2 in
  let n4 = (d4 >= 0) ? (let w = mc_wb(buf, n3, 48 + d4) in (w >= 0) ? n3 + 1 : n3 + 1) : n3 in
  let w5 = mc_wb(buf, n4, 48 + d5) in
  sys_write(1, w5, n4 + 1) & 0;

effect(mmap, write) fn mc_emit_ok(out:int, rtt_us:int) -> int =
  let a0 = mc_wb(out, 0, 71) in  let a1 = mc_wb(a0, 1, 83) in  let a2 = mc_wb(a1, 2, 68) in  let a3 = mc_wb(a2, 3, 49) in
  let a4 = mc_wb(a3, 4, 95) in  let a5 = mc_wb(a4, 5, 77) in  let a6 = mc_wb(a5, 6, 67) in  let a7 = mc_wb(a6, 7, 70) in
  let a8 = mc_wb(a7, 8, 95) in  let a9 = mc_wb(a8, 9, 69) in  let a10 = mc_wb(a9, 10, 50) in let a11 = mc_wb(a10, 11, 69) in
  let a12 = mc_wb(a11, 12, 61) in let a13 = mc_wb(a12, 13, 79) in let a14 = mc_wb(a13, 14, 75) in let a15 = mc_wb(a14, 15, 32) in
  let w0 = sys_write(1, a15, 16) in
  let b0 = mc_wb(out, 0, 82) in let b1 = mc_wb(b0, 1, 84) in let b2 = mc_wb(b1, 2, 84) in let b3 = mc_wb(b2, 3, 95) in
  let b4 = mc_wb(b3, 4, 85) in let b5 = mc_wb(b4, 5, 83) in let b6 = mc_wb(b5, 6, 61) in
  let w1 = sys_write(1, b6, 7) in
  let w2 = mc_emit_u64(out, rtt_us) in
  let c0 = mc_wb(out, 0, 32) in let c1 = mc_wb(c0, 1, 70) in let c2 = mc_wb(c1, 2, 65) in let c3 = mc_wb(c2, 3, 76) in
  let c4 = mc_wb(c3, 4, 76) in let c5 = mc_wb(c4, 5, 66) in let c6 = mc_wb(c5, 6, 65) in let c7 = mc_wb(c6, 7, 67) in
  let c8 = mc_wb(c7, 8, 75) in let c9 = mc_wb(c8, 9, 61) in let c10 = mc_wb(c9, 10, 79) in let c11 = mc_wb(c10, 11, 75) in
  let c12 = mc_wb(c11, 12, 32) in let c13 = mc_wb(c12, 13, 67) in let c14 = mc_wb(c13, 14, 79) in let c15 = mc_wb(c14, 15, 82) in
  let c16 = mc_wb(c15, 16, 82) in let c17 = mc_wb(c16, 17, 61) in let c18 = mc_wb(c17, 18, 79) in let c19 = mc_wb(c18, 19, 75) in
  let c20 = mc_wb(c19, 20, 32) in
  let w3 = sys_write(1, c20, 21) in
  let e0 = mc_wb(out, 0, 83) in let e1 = mc_wb(e0, 1, 72) in let e2 = mc_wb(e1, 2, 69) in let e3 = mc_wb(e2, 3, 68) in
  let e4 = mc_wb(e3, 4, 52) in let e5 = mc_wb(e4, 5, 50) in let e6 = mc_wb(e5, 6, 57) in let e7 = mc_wb(e6, 7, 61) in
  let e8 = mc_wb(e7, 8, 79) in let e9 = mc_wb(e8, 9, 75) in let e10 = mc_wb(e9, 10, 32) in let e11 = mc_wb(e10, 11, 70) in
  let e12 = mc_wb(e11, 12, 68) in let e13 = mc_wb(e12, 13, 95) in let e14 = mc_wb(e13, 14, 66) in let e15 = mc_wb(e14, 15, 65) in
  let e16 = mc_wb(e15, 16, 76) in let e17 = mc_wb(e16, 17, 61) in let e18 = mc_wb(e17, 18, 79) in let e19 = mc_wb(e18, 19, 75) in
  let e20 = mc_wb(e19, 20, 10) in
  let w4 = sys_write(1, e20, 21) in
  (w0 + w1 + w2 + w3 + w4) & 0;

effect(mmap, openat, getdents64, net_tcp, read, write, close, fork, wait4, kill, clock_gettime, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  let sa = mem + (argc_dummy & 0) in
  let alen = mem + 32 in
  let ev = mem + 64 in
  let evs = mem + 128 in
  let ibuf = mem + 512 in
  let obuf = mem + 1024 in
  let ctx = mem + 1536 in
  let tx = mem + 1664 in
  let rx = mem + 2176 in
  let codes = mem + 2688 in
  let ts = mem + 2816 in
  let wstat = mem + 2880 in
  let pbuf = mem + 2944 in

  let fd_before = mc_count_fds(mem + 4096, mem + 4224) in
  let sa0 = mc_init_sa(sa, 0) in
  let al0 = mc_wr64_le(alen, 0, 16) in
  let lfd = sys_socket(2, 524289, 0) in
  lfd < 0 ? 10 :
  let rb = sys_bind(lfd, sa0, 16) in
  rb < 0 ? 11 :
  let rl = sys_listen(lfd, 4) in
  rl < 0 ? 12 :
  let rg = sys_getsockname(lfd, sa, al0) in
  rg < 0 ? 13 :
  let port = mc_rd16_be(sa, 2) in
  port <= 0 ? 14 :
  let ep = sys_epoll_create1(0) in
  ep < 0 ? 15 :
  let pe0 = mc_put_epoll_ev(ev, 1, lfd) in
  let ec0 = sys_epoll_ctl(ep, 1, lfd, pe0) in
  ec0 < 0 ? 16 :

  let pid = sys_fork() in
  pid < 0 ? 17 :
  pid == 0 ? mc_run_daemon(lfd, ep, ev, evs, ibuf, obuf, ctx) : (
    let cl_ep = sys_close(ep) in
    let cl_l = sys_close(lfd) in
    let cfd = sys_socket(2, 524289, 0) in
    cfd < 0 ? 18 :
    let rc = sys_connect(cfd, sa, 16) in
    rc < 0 ? 19 :

    // Phase A1: healthy epoll daemon op=4 [0,0,0] -> tot=3 pass=3 fail=0
    let z0 = mc_wb(codes, 0, 0) in
    let z1 = mc_wb(z0, 1, 0) in
    let z2 = mc_wb(z1, 2, 0) in
    let t0 = mc_now_us(ts) in
    let a1 = mc_call_batch_impact(cfd, tx, rx, z2, 3) in
    let t1 = mc_now_us(ts) in
    let rtt = (t1 >= t0) ? (t1 - t0) : 0 in
    let ok1 = (a1 >= 0 && (a1 & 65535) == 3 && ((a1 >> 16) & 65535) == 3 && ((a1 >> 32) & 65535) == 0) ? 1 : 0 in

    // Phase A2: healthy epoll daemon op=4 [0,1,0] -> tot=3 pass=2 fail=1 (fail-closed)
    let p1 = mc_wb(codes, 1, 1) in
    let a2 = mc_call_batch_impact(cfd, tx, rx, p1, 3) in
    let ok2 = (a2 >= 0 && (a2 & 65535) == 3 && ((a2 >> 16) & 65535) == 2 && ((a2 >> 32) & 65535) == 1) ? 1 : 0 in

    // Phase B: active daemon receives malformed magic -> returns fail-closed status=99
    let b0 = mc_wb(tx, 0, 88) in
    let b1 = mc_wb(b0, 1, 88) in
    let b2 = mc_wb(b1, 2, 88) in
    let b3 = mc_wb(b2, 3, 88) in
    let nw_b = sys_write(cfd, b3, 8) in
    let nr_b = nw_b == 8 ? sys_read(cfd, rx, 256) : (0 - 1) in
    let ok3 = (nr_b == 16 && mc_magic_ok(rx) == 1 && mc_rd32_be(rx, 8) == 99) ? 1 : 0 in

    // Phase B2: hot-shard bulk 429 storm (16 reqs) + P0 bypass during active shedding
    let sctx0 = mc_wr64_le(mem + 8320, 0, cfd) in
    let sctx1 = mc_wr64_le(sctx0, 8, tx) in
    let sctx2 = mc_wr64_le(sctx1, 16, rx) in
    let sctx3 = mc_wr64_le(sctx2, 24, codes) in
    let shed_n = iterate(mc_storm_step, 16, 0, sctx3) in
    let p0_bypass = mc_remote_batch_lane(cfd, tx, rx, codes, 2, 1) in
    let ok_429 = (shed_n > 0 && p0_bypass >= 0) ? 1 : 0 in

    // Phase C: mid-storm daemon SIGKILL crash + wait4 reap -> transparent local fallback
    let kr = sys_kill(pid, 9) in
    let wr = sys_wait4(pid, wstat, 0, 0) in
    let ok_kill = (kr == 0 && wr == pid) ? 1 : 0 in

    // Next batch_impact on dead socket MUST transparently fall back to local aggregator
    let f0 = mc_wb(codes, 0, 0) in
    let f1 = mc_wb(f0, 1, 0) in
    let f2 = mc_wb(f1, 2, 0) in
    let a3 = mc_call_batch_impact(cfd, tx, rx, f2, 3) in
    let ok4 = (a3 >= 0 && (a3 & 65535) == 3 && ((a3 >> 16) & 65535) == 3 && ((a3 >> 32) & 65535) == 0) ? 1 : 0 in

    // Partial failure under local fallback preserves exact fail-closed contract
    let g1 = mc_wb(codes, 1, 1) in
    let a4 = mc_call_batch_impact(cfd, tx, rx, g1, 2) in
    let ok5 = (a4 >= 0 && (a4 & 65535) == 2 && ((a4 >> 16) & 65535) == 1 && ((a4 >> 32) & 65535) == 1) ? 1 : 0 in

    let cl_c = sys_close(cfd) in

    // Reconnect attempt to dead ephemeral port fails cleanly
    let cfd2 = sys_socket(2, 524289, 0) in
    let rc2 = cfd2 >= 0 ? sys_connect(cfd2, sa, 16) : (0 - 1) in
    let cl_c2 = cfd2 >= 0 ? sys_close(cfd2) : 0 in
    let ok_reconn = (rc2 < 0 && cl_c2 == 0) ? 1 : 0 in

    let fd_after = mc_count_fds(mem + 4096, mem + 4224) in
    let ok_fd = (fd_before >= 0 && fd_after == fd_before) ? 1 : 0 in
    let all_ok = (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok_429 == 1 && ok_kill == 1 && ok4 == 1 && ok5 == 1 && ok_reconn == 1 && ok_fd == 1 && cl_ep == 0 && cl_l == 0 && cl_c == 0) ? 1 : 0 in
    all_ok == 1 ? mc_emit_ok(pbuf, rtt) : (40 + ok1 + ok2 + ok3 + ok_429 + ok_kill + ok4 + ok5 + ok_reconn + ok_fd)
  );
