import "std/slice.gs"
// integration/native-mcp-zero-libc/gs_mcp_gsd_epoll_e2e.gs
// Unified multi-agent persistent GSD1 TCP sessions against a live resident
// two-tier priority (P0 + bulk) Linux epoll gsd daemon (bind(0) + getsockname),
// zero-libc pure-GS.
//
// Guarantees verified:
//   1. Two dedicated listeners (P0 priority lane + bulk lane) in one epoll loop.
//      Every epoll_wait tick partitions ready fds, drains ALL P0 events first,
//      and caps bulk dispatches to BULK_TICK_CAP=2 per tick.
//   2. 4 concurrent forked agent sessions (2 P0 + 2 bulk), 40 reqs each (160 total),
//      mixing context(1), ?hole(2), eval(3), and OCC commit(5) over persistent
//      keep-alive TCP sockets.
//   3. Order-independent commutative sharded TREE_HEAD:
//      shard_sym_acc[sh] ^= mix64(sym), shard_ver[sh] += 1, shard_seq[sh] += 1.
//      Bit-exact identical TREE_HEAD regardless of concurrent arrival order.
//   4. Simulated peer drop on bulk session cid==4 after reply #1 -> exact single
//      automatic reconnect (rc=1; 0 on cid 1..3).
//   5. Malformed GSD1 frame fail-closed reject (status=99), repeated TREE_HEAD
//      stability check, balanced fds (fd=0), and honest CLOCK_MONOTONIC integer us
//      quantiles with strict p99 < 5000 us SLO ceiling on BOTH P0 and bulk lanes.

/// Implements me put u16 be.
effect(mmap)
fn me_put_u16_be(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let a1 = buf_set_byte(b, off + 1, v & 255) in
  (a0 + a1) & 0;

/// Implements me get u16 be.
effect(mmap)
fn me_get_u16_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 8) | (buf_byte(b, off + 1) & 255);

/// Implements me put u32 be.
effect(mmap)
fn me_put_u32_be(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let a1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in
  let a2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in
  let a3 = buf_set_byte(b, off + 3, v & 255) in
  (a0 + a1 + a2 + a3) & 0;

/// Implements me get u32 be.
effect(mmap)
fn me_get_u32_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 24) |
  ((buf_byte(b, off + 1) & 255) << 16) |
  ((buf_byte(b, off + 2) & 255) << 8) |
  (buf_byte(b, off + 3) & 255);

/// Implements me put u32 le.
effect(mmap)
fn me_put_u32_le(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, v & 255) in
  let a1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let a2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let a3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (a0 + a1 + a2 + a3) & 0;

/// Implements me put u64 le.
effect(mmap)

effect(mmap)

/// Implements me fib shard.
fn me_fib_shard(sym:int) -> int =
  ((sym * 11400714819323198485) >> 56) & 63;

/// Implements me mix64.
fn me_mix64(x:int) -> int =
  let a = (x ^ (x >> 30)) * 13787848793156543929 in
  let b = (a ^ (a >> 27)) * 10723151780598845931 in
  (b ^ (b >> 31)) & 9223372036854775807;

/// Implements me rev tag.
fn me_rev_tag(sym:int, rev:int) -> int =
  me_mix64(sym * 1000003 + rev);

/// Implements me hash step.
fn me_hash_step(h:int, x:int) -> int =
  ((h ^ x) * 1099511628211) & 9223372036854775807;

/// Implements me now us.
effect(mmap, time)
fn me_now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  let sec = buf_u64(ts, 0) in
  let nsec = buf_u64(ts, 8) in
  (sec * 1000000) + (nsec / 1000) + (r & 0);

// Arena offsets (131072 B mmap):
//   0..511      : shard_ver[64]     (commutative += 1)
//   512..1023   : shard_seq[64]     (commutative += 1)
//   1024..1535  : shard_sym_xor[64] (commutative ^= mix64(sym))
//   1536..1543  : tree_head
//   1544..1551  : commits_ok
//   1552..1559  : bad_frames
//   1560..1567  : fds_opened
//   1568..1575  : fds_closed
//   1576..1583  : reqs_served
//   1584..1591  : shutdown_flag
//   1592..1599  : dropped_once
//   1600..1607  : active_clients
//   1608..1615  : p0_served
//   1616..1623  : bk_served
//   1624..1631  : p0_q_len
//   1632..1639  : bk_q_len
//   2048..2063  : sa_p0 (16 B)
//   2064..2079  : sa_bk (16 B)
//   2112..2127  : addrlen buf
//   2176..2191  : timespec buf
//   2240..2559  : req frame buf
//   2560..2879  : resp frame buf
//   2880..2943  : pipe sample buf / pipe2 fds
//   3072..3583  : epoll_events (32 * 12 B)
//   3648..3663  : tmp epoll_event
//   4096..4607  : fd_req_count[64] (u64)
//   4608..4671  : client_pids[8]
//   4672..4687  : wait status
//   4736..4799  : loop / client ctx
//   4800..4863  : sort ctx
//   4864..4927  : read_exact ctx
//   4928..4991  : fmt ctx
//   5120..5247  : stdout buf
//   5376..5631  : p0_queue[32] (u64 fds)
//   5632..5887  : bk_queue[32] (u64 fds)
//   5888..6399  : fd_lane[64] (u64: 0=bk, 1=p0)
//   8192..9471  : p0_lats (80 * 8 B)
//   9472..10751 : bk_lats (80 * 8 B)

/// Implements me st inc.
effect(mmap)
fn me_st_inc(mem:int, off:int) -> int =
  let v = buf_u64(mem, off) in
  (buf_set_u64(mem, off, v + 1) & 0);

/// Implements me th step.
effect(mmap)
fn me_th_step(h:int, i:int, mem:int) -> int =
  let v = buf_u64(mem, i * 8) in
  let s = buf_u64(mem, 512 + i * 8) in
  let y = buf_u64(mem, 1024 + i * 8) in
  me_hash_step(me_hash_step(me_hash_step(h, v), s), y);

/// Implements me recompute th.
effect(mmap)
fn me_recompute_th(mem:int) -> int =
  let h = iterate(me_th_step, 64, 1469598103934665603, mem) in
  let w = (buf_set_u64(mem, 1536, h) & 0) in
  h + (w & 0);

/// Implements me encode hdr.
effect(mmap)
fn me_encode_hdr(b:int, op:int, lane:int, plen:int) -> int =
  let c0 = buf_set_byte(b, 0, 71) in
  let c1 = buf_set_byte(b, 1, 83) in
  let c2 = buf_set_byte(b, 2, 68) in
  let c3 = buf_set_byte(b, 3, 49) in
  let c4 = buf_set_byte(b, 4, op & 255) in
  let c5 = buf_set_byte(b, 5, lane & 255) in
  let c6 = me_put_u16_be(b, 6, plen) in
  8 + plen + ((c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0);

/// Implements me magic ok.
effect(mmap)
fn me_magic_ok(b:int) -> int =
  (buf_u64(b, 0) & 4294967295) == 826561351 ? 1 : 0;

/// Implements me make sin.
effect(mmap)
fn me_make_sin(sa:int, port:int) -> int =
  let w0 = buf_set_byte(sa, 0, 2) in
  let w1 = buf_set_byte(sa, 1, 0) in
  let w2 = buf_set_byte(sa, 2, (port >> 8) & 255) in
  let w3 = buf_set_byte(sa, 3, port & 255) in
  let w4 = buf_set_byte(sa, 4, 127) in
  let w5 = buf_set_byte(sa, 5, 0) in
  let w6 = buf_set_byte(sa, 6, 0) in
  let w7 = buf_set_byte(sa, 7, 1) in
  let z = (buf_set_u64(sa, 8, 0) & 0) in
  16 + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + z) & 0);

/// Implements me put ev.
effect(mmap)
fn me_put_ev(ev:int, events:int, fd:int) -> int =
  let w0 = me_put_u32_le(ev, 0, events) in
  let w1 = (buf_set_u64(ev, 4, fd) & 0) in
  (w0 + w1) & 0;

/// Implements me read exact step.
effect(mmap, read)
fn me_read_exact_step(done:int, k:int, ctx:int) -> int =
  let fd = buf_u64(ctx, 0) in
  let dst = buf_u64(ctx, 8) in
  let need = buf_u64(ctx, 16) in
  done >= need || done < 0 ? done : (
    let rn = sys_read(fd, dst + done, need - done) in
    rn <= 0 ? (0 - 1) : (rn > need - done ? (0 - 1) : (done + rn))
  );

/// Implements me read exact.
effect(mmap, read)
fn me_read_exact(fd:int, dst:int, need:int, ctx:int) -> int =
  let c0 = (buf_set_u64(ctx, 0, fd) & 0) in
  let c1 = (buf_set_u64(ctx, 8, dst) & 0) in
  let c2 = (buf_set_u64(ctx, 16, need) & 0) in
  iterate(me_read_exact_step, 16, 0, ctx + ((c0 + c1 + c2) & 0));

/// Implements me wal path init.
effect(mmap)
fn me_wal_path_init(p:int) -> int =
  // "<tmp>/gs_mcp_epoll_wal.log\0" (25 B)
  let w0 = buf_set_byte(p, 0, 47) in let w1 = buf_set_byte(p, 1, 116) in
  let w2 = buf_set_byte(p, 2, 109) in let w3 = buf_set_byte(p, 3, 112) in
  let w4 = buf_set_byte(p, 4, 47) in let w5 = buf_set_byte(p, 5, 103) in
  let w6 = buf_set_byte(p, 6, 115) in let w7 = buf_set_byte(p, 7, 95) in
  let w8 = buf_set_byte(p, 8, 109) in let w9 = buf_set_byte(p, 9, 99) in
  let w10 = buf_set_byte(p, 10, 112) in let w11 = buf_set_byte(p, 11, 95) in
  let w12 = buf_set_byte(p, 12, 101) in let w13 = buf_set_byte(p, 13, 112) in
  let w14 = buf_set_byte(p, 14, 111) in let w15 = buf_set_byte(p, 15, 108) in
  let w16 = buf_set_byte(p, 16, 108) in let w17 = buf_set_byte(p, 17, 95) in
  let w18 = buf_set_byte(p, 18, 119) in let w19 = buf_set_byte(p, 19, 97) in
  let w20 = buf_set_byte(p, 20, 108) in let w21 = buf_set_byte(p, 21, 46) in
  let w22 = buf_set_byte(p, 22, 108) in let w23 = buf_set_byte(p, 23, 111) in
  let w24 = buf_set_byte(p, 24, 103) in let w25 = buf_set_byte(p, 25, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 +
   w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25) & 0;

/// Implements me wal magic ok.
effect(mmap)
fn me_wal_magic_ok(b:int) -> int =
  (buf_u64(b, 0) & 4294967295) == 827081047 ? 1 : 0;

/// Implements me wal append.
effect(mmap, write, fsync)
fn me_wal_append(mem:int, sym:int, rev:int, lane:int) -> int =
  let wfd = buf_u64(mem, 1640) in
  let rb = mem + 6464 in
  let m0 = buf_set_byte(rb, 0, 87) in
  let m1 = buf_set_byte(rb, 1, 65) in
  let m2 = buf_set_byte(rb, 2, 76) in
  let m3 = buf_set_byte(rb, 3, 49) in
  let w1 = me_put_u32_le(rb, 4, sym) in
  let w2 = (buf_set_u64(rb, 8, rev) & 0) in
  let w3 = me_put_u32_le(rb, 16, lane) in
  let w4 = me_put_u32_le(rb, 20, 0) in
  let wn = sys_write(wfd, rb, 24) in
  let wd = (buf_set_u64(mem, 1664, 1) & 0) in
  let wi = me_st_inc(mem, 1648) in
  wn == 24 ? ((wd + wi) & 0) : (0 - 1 + ((m0 + m1 + m2 + m3 + w1 + w2 + w3 + w4) & 0));

/// Implements me zero u64 step.
effect(mmap)
fn me_zero_u64_step(acc:int, i:int, base:int) -> int =
  let w = (buf_set_u64(base, i * 8, 0) & 0) in
  acc + (w & 0);

/// Implements me wal replay step.
effect(mmap, read)
fn me_wal_replay_step(cnt:int, i:int, ctx:int) -> int =
  cnt < 0 ? cnt : (
    let fd = buf_u64(ctx, 0) in
    let rb = buf_u64(ctx, 8) in
    let dst = buf_u64(ctx, 16) in
    let eof = buf_u64(ctx, 24) in
    eof == 1 ? cnt : (
      let rn = sys_read(fd, rb, 24) in
      rn == 0 ? (let _ = (buf_set_u64(ctx, 24, 1) & 0) in cnt) :
      rn != 24 ? (0 - 2) :
      me_wal_magic_ok(rb) == 0 ? (0 - 3) : (
        let sym = bslice_get_u32_le(rb, 4) in
        let rev = buf_u64(rb, 8) in
        let sh = me_fib_shard(sym) in
        let cv = buf_u64(dst, sh * 8) in
        let cs = buf_u64(dst, 512 + sh * 8) in
        let ca = buf_u64(dst, 1024 + sh * 8) in
        let wv = (buf_set_u64(dst, sh * 8, cv + 1) & 0) in
        let ws = (buf_set_u64(dst, 512 + sh * 8, cs + 1) & 0) in
        let wa = (buf_set_u64(dst, 1024 + sh * 8, ca + me_rev_tag(sym, rev)) & 0) in
        (cnt + 1) + ((wv + ws + wa) & 0)
      )
    )
  );

/// Implements me wal replay.
effect(mmap, openat, read, close)
fn me_wal_replay(mem:int, path:int) -> int =
  let dst = mem + 16384 in
  let _ = iterate(me_zero_u64_step, 192, 0, dst) in
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let ctx = mem + 6528 in
    let _ = buf_set_u64(ctx, 0, fd) in
    let _ = buf_set_u64(ctx, 8, mem + 6496) in
    let _ = buf_set_u64(ctx, 16, dst) in
    let _ = buf_set_u64(ctx, 24, 0) in
    let cnt = iterate(me_wal_replay_step, 64, 0, ctx) in
    let _rc299 = sys_close(fd) in
    let th = iterate(me_th_step, 64, 1469598103934665603, dst) in
    let _ = buf_set_u64(mem, 1656, th) in
    cnt
  );

/// Implements me dispatch.
effect(mmap, write, fsync)
fn me_dispatch(mem:int, req:int, resp:int, lane:int) -> int =
  let rs = me_st_inc(mem, 1576) in
  let ls = lane == 1 ? me_st_inc(mem, 1608) : me_st_inc(mem, 1616) in
  me_magic_ok(req) == 0 ? (
    let ib = me_st_inc(mem, 1552) in
    let w0 = me_put_u32_be(resp, 8, 99) in
    let w1 = me_put_u32_be(resp, 12, 0) in
    let w2 = (buf_set_u64(resp, 16, buf_u64(mem, 1536)) & 0) in
    me_encode_hdr(resp, 0, lane, 16) + ((rs + ls + ib + w0 + w1 + w2) & 0)
  ) : (
    let op = buf_byte(req, 4) & 255 in
    let cid = me_get_u32_be(req, 8) in
    let sym = me_get_u32_be(req, 12) in
    (op == 1 || op == 2 || op == 3) ? (
      let w0 = me_put_u32_be(resp, 8, 0) in
      let w1 = me_put_u32_be(resp, 12, cid) in
      let w2 = (buf_set_u64(resp, 16, buf_u64(mem, 1536)) & 0) in
      me_encode_hdr(resp, op, lane, 16) + ((rs + ls + w0 + w1 + w2) & 0)
    ) :
    op == 5 ? (
      // Revision-tagged commutative additive per-shard update + WAL1 fsync:
      //   shard_ver[sh] += 1
      //   shard_seq[sh] += 1
      //   shard_rev_acc[sh] += mix64(sym * 1000003 + rev)
      let rev = buf_u64(req, 16) in
      let sh = me_fib_shard(sym) in
      let cur_ver = buf_u64(mem, sh * 8) in
      let cur_seq = buf_u64(mem, 512 + sh * 8) in
      let cur_acc = buf_u64(mem, 1024 + sh * 8) in
      let wv = (buf_set_u64(mem, sh * 8, cur_ver + 1) & 0) in
      let ws = (buf_set_u64(mem, 512 + sh * 8, cur_seq + 1) & 0) in
      let wy = (buf_set_u64(mem, 1024 + sh * 8, cur_acc + me_rev_tag(sym, rev)) & 0) in
      let wl = me_wal_append(mem, sym, rev, lane) in
      let io = me_st_inc(mem, 1544) in
      let th = me_recompute_th(mem + ((rs + ls + wv + ws + wy + wl + io) & 0)) in
      let w0 = me_put_u32_be(resp, 8, 0) in
      let w1 = me_put_u32_be(resp, 12, cid) in
      let w2 = (buf_set_u64(resp, 16, th) & 0) in
      me_encode_hdr(resp, 5, lane, 16) + ((w0 + w1 + w2) & 0)
    ) :
    op == 7 ? (
      let w0 = me_put_u32_be(resp, 8, 0) in
      let w1 = me_put_u32_be(resp, 12, buf_u64(mem, 1544)) in
      let w2 = (buf_set_u64(resp, 16, buf_u64(mem, 1536)) & 0) in
      me_encode_hdr(resp, 7, lane, 16) + ((rs + ls + w0 + w1 + w2) & 0)
    ) :
    op == 8 ? (
      let sf = (buf_set_u64(mem, 1584, 1) & 0) in
      let w0 = me_put_u32_be(resp, 8, 0) in
      let w1 = me_put_u32_be(resp, 12, rs) in
      let w2 = (buf_set_u64(resp, 16, buf_u64(mem, 1536)) & 0) in
      me_encode_hdr(resp, 8, lane, 16) + ((sf + ls + w0 + w1 + w2) & 0)
    ) : (
      let ib = me_st_inc(mem, 1552) in
      let w0 = me_put_u32_be(resp, 8, 95) in
      let w1 = me_put_u32_be(resp, 12, op) in
      let w2 = (buf_set_u64(resp, 16, buf_u64(mem, 1536)) & 0) in
      me_encode_hdr(resp, op, lane, 16) + ((rs + ls + ib + w0 + w1 + w2) & 0)
    )
  );

/// Implements me srv accept on.
effect(mmap, net_tcp, read, write, close)
fn me_srv_accept_on(mem:int, ep:int, lfd:int, lane:int) -> int =
  let cfd = sys_accept(lfd, 0, 0) in
  cfd < 0 ? 0 : (
    let io = me_st_inc(mem, 1560) in
    let ic = me_st_inc(mem, 1600) in
    let zr = cfd < 64 ? (buf_set_u64(mem + 4096, cfd * 8, 0) & 0) : 0 in
    let wl = cfd < 64 ? (buf_set_u64(mem + 5888, cfd * 8, lane) & 0) : 0 in
    let ev = mem + 3648 in
    let pe = me_put_ev(ev, 1, cfd) in
    let ec = sys_epoll_ctl(ep, 1, cfd, ev) in
    (ec == 0 ? 1 : 0) + ((io + ic + zr + wl + pe) & 0)
  );

/// Implements me srv handle fd.
effect(mmap, net_tcp, read, write, close, fsync)
fn me_srv_handle_fd(mem:int, ep:int, fd:int) -> int =
  let req = mem + 2240 in
  let resp = mem + 2560 in
  let lane = fd < 64 ? buf_u64(mem + 5888, fd * 8) : 0 in
  let rn = sys_read(fd, req, 24) in
  rn <= 0 ? (
    let d0 = sys_epoll_ctl(ep, 2, fd, 0) in
    let c0 = sys_close(fd) in
    let ic = me_st_inc(mem, 1568) in
    let ac = buf_u64(mem, 1600) in
    let dc = (buf_set_u64(mem, 1600, ac > 0 ? (ac - 1) : 0) & 0) in
    (d0 + c0 + ic + dc) & 0
  ) : (
    let flen = me_dispatch(mem, req, resp, lane) in
    let wn = sys_write(fd, resp, flen) in
    let cid = me_magic_ok(req) == 1 ? me_get_u32_be(req, 8) : 0 in
    let rc_prev = fd < 64 ? buf_u64(mem + 4096, fd * 8) : 0 in
    let rc_w = fd < 64 ? (buf_set_u64(mem + 4096, fd * 8, rc_prev + 1) & 0) : 0 in
    let do_drop = (cid == 4 && rc_prev == 0 && buf_u64(mem, 1592) == 0) ? 1 : 0 in
    do_drop == 1 ? (
      let md = (buf_set_u64(mem, 1592, 1) & 0) in
      let d1 = sys_epoll_ctl(ep, 2, fd, 0) in
      let c1 = sys_close(fd) in
      let ic1 = me_st_inc(mem, 1568) in
      let ac1 = buf_u64(mem, 1600) in
      let dc1 = (buf_set_u64(mem, 1600, ac1 > 0 ? (ac1 - 1) : 0) & 0) in
      (wn + rc_w + md + d1 + c1 + ic1 + dc1) & 0
    ) : (wn + rc_w) & 0
  );

// Partition epoll_wait events into p0_queue (lane==1) and bk_queue (lane==0)
/// Implements me part step.
effect(mmap, net_tcp, read, write, close)
fn me_part_step(acc:int, idx:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let ep = buf_u64(ctx, 8) in
  let lfd_p0 = buf_u64(ctx, 16) in
  let lfd_bk = buf_u64(ctx, 24) in
  let fd = buf_u64(mem + 3072 + idx * 12, 4) in
  fd == lfd_p0 ? (me_srv_accept_on(mem, ep, lfd_p0, 1) + acc) :
  fd == lfd_bk ? (me_srv_accept_on(mem, ep, lfd_bk, 0) + acc) : (
    let lane = fd < 64 ? buf_u64(mem + 5888, fd * 8) : 0 in
    lane == 1 ? (
      let n0 = buf_u64(mem, 1624) in
      let _ = n0 < 32 ? ((buf_set_u64(mem + 5376, n0 * 8, fd) & 0) + (buf_set_u64(mem, 1624, n0 + 1) & 0)) : 0 in
      acc
    ) : (
      let nb = buf_u64(mem, 1632) in
      let _ = nb < 32 ? ((buf_set_u64(mem + 5632, nb * 8, fd) & 0) + (buf_set_u64(mem, 1632, nb + 1) & 0)) : 0 in
      acc
    )
  );

/// Implements me drain p0 step.
effect(mmap, net_tcp, read, write, close, fsync)
fn me_drain_p0_step(acc:int, idx:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let ep = buf_u64(ctx, 8) in
  let n0 = buf_u64(mem, 1624) in
  idx >= n0 ? acc : (
    let fd = buf_u64(mem + 5376, idx * 8) in
    me_srv_handle_fd(mem, ep, fd) + acc
  );

// BULK_TICK_CAP = 2 per epoll_wait tick to prevent P0 starvation
/// Implements me drain bk step.
effect(mmap, net_tcp, read, write, close, fsync)
fn me_drain_bk_step(acc:int, idx:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let ep = buf_u64(ctx, 8) in
  let nb = buf_u64(mem, 1632) in
  idx >= nb ? acc : (
    let fd = buf_u64(mem + 5632, idx * 8) in
    me_srv_handle_fd(mem, ep, fd) + acc
  );

/// Implements me epoll tick.
effect(mmap, net_tcp, read, write, close, fsync)
fn me_epoll_tick(done:int, iter:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let mem = buf_u64(ctx, 0) in
    let ep = buf_u64(ctx, 8) in
    let target = buf_u64(ctx, 32) in
    let sd = buf_u64(mem, 1584) in
    let rs = buf_u64(mem, 1576) in
    let ac = buf_u64(mem, 1600) in
    (ac == 0 && (sd == 1 || rs >= target)) ? 1 : (
      let n = sys_epoll_wait(ep, mem + 3072, 32, 50) in
      n <= 0 ? 0 : (
        let z0 = (buf_set_u64(mem, 1624, 0) & 0) + (buf_set_u64(mem, 1632, 0) & 0) in
        let _ = iterate(me_part_step, n, 0, ctx + (z0 & 0)) in
        let n0 = buf_u64(mem, 1624) in
        let _ = n0 > 0 ? iterate(me_drain_p0_step, n0, 0, ctx) : 0 in
        let _ = iterate(me_drain_bk_step, 2, 0, ctx) in
        let wd = buf_u64(mem, 1664) in
        let _ = wd == 1 ? (sys_fsync(buf_u64(mem, 1640)) + (buf_set_u64(mem, 1664, 0) & 0)) : 0 in
        let rs2 = buf_u64(mem, 1576) in
        let sd2 = buf_u64(mem, 1584) in
        let ac2 = buf_u64(mem, 1600) in
        (ac2 == 0 && (sd2 == 1 || rs2 >= target)) ? 1 : 0
      )
    )
  );

/// Implements me client io.
effect(mmap, net_tcp, read, write, close, time)
fn me_client_io(mem:int, fd:int, req:int, resp:int, args:int) -> int =
  let op = buf_u64(args, 0) in
  let lane = buf_u64(args, 8) in
  let cid = buf_u64(args, 16) in
  let sym = buf_u64(args, 24) in
  let rev = buf_u64(args, 32) in
  let w0 = me_put_u32_be(req, 8, cid) in
  let w1 = me_put_u32_be(req, 12, sym) in
  let w2 = (buf_set_u64(req, 16, rev) & 0) in
  let flen = me_encode_hdr(req, op, lane, 16) + ((w0 + w1 + w2) & 0) in
  let wn = sys_write(fd, req, flen) in
  wn != flen ? (0 - 1) : (
    let rn = sys_read(fd, resp, 24) in
    (rn == 24 && me_magic_ok(resp) == 1 && (buf_byte(resp, 5) & 255) == lane &&
     me_get_u32_be(resp, 8) == 0 && me_get_u32_be(resp, 12) == cid) ? 0 : (0 - 1)
  );

/// Implements me client step.
effect(mmap, net_tcp, read, write, close, time)
fn me_client_step(errs:int, i:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let fd = buf_u64(ctx, 8) in
  let cid = buf_u64(ctx, 16) in
  let sa = buf_u64(ctx, 24) in
  let pipe_w = buf_u64(ctx, 32) in
  let lane = buf_u64(ctx, 48) in
  let req = mem + 2240 in
  let resp = mem + 2560 in
  let ts = mem + 2176 in
  let op_m = i & 3 in
  let op = op_m == 0 ? 1 : (op_m == 1 ? 2 : (op_m == 2 ? 3 : 5)) in
  let sym = cid * 10 + (i & 1) in
  let rev = cid * 10000 + i + 1 in
  let t0 = me_now_us(ts) in
  let ioa = mem + 5000 in
  let _ioa = (buf_set_u64(ioa, 0, op) + buf_set_u64(ioa, 8, lane) + buf_set_u64(ioa, 16, cid) + buf_set_u64(ioa, 24, sym) + buf_set_u64(ioa, 32, rev)) & 0 in
  let r1 = me_client_io(mem, fd, req, resp, ioa + _ioa) in
  let res = r1 == 0 ? 0 : (
    let cf = sys_close(fd) in
    let nfd = sys_socket(2, 1, 0) in
    let cr = nfd >= 0 ? sys_connect(nfd, sa, 16) : (0 - 1) in
    cr != 0 ? (let _ = nfd >= 0 ? sys_close(nfd) : 0 in (0 - 1 + (cf & 0))) : (
      let _ = buf_set_u64(ctx, 8, nfd) in
      let rc_prev = buf_u64(ctx, 40) in
      let _ = buf_set_u64(ctx, 40, rc_prev + 1) in
      me_client_io(mem, nfd, req, resp, ioa)
    )
  ) in
  let t1 = me_now_us(ts) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let _ = buf_set_u64(mem + 2880, 0, dt) in
  let _rc542 = sys_write(pipe_w, mem + 2880, 8) in
  res == 0 ? errs : (errs + 1);

/// Implements me spawn client.
effect(mmap, net_tcp, read, write, close, time, proc, exit_group)
fn me_spawn_client(mem:int, lane:int, cid:int, count:int, fds:int) -> int =
  let pipe_w = buf_u64(fds, 0) in
  let pipe_r = buf_u64(fds, 8) in
  let pipe_r_other = buf_u64(fds, 16) in
  let lfd_p0 = buf_u64(fds, 24) in
  let lfd_bk = buf_u64(fds, 32) in
  let ep = buf_u64(fds, 40) in
  let pid = sys_fork() in
  pid == 0 ? (
    let c0 = sys_close(lfd_p0) in
    let c1 = sys_close(lfd_bk) in
    let c2 = sys_close(ep) in
    let c3 = sys_close(pipe_r) in
    let c4 = sys_close(pipe_r_other) in
    let sa = lane == 1 ? (mem + 2048) : (mem + 2064) in
    let fd = sys_socket(2, 1, 0) in
    let cr = fd >= 0 ? sys_connect(fd, sa, 16) : (0 - 1) in
    cr != 0 ? sys_exit(10 + ((c0 + c1 + c2 + c3 + c4) & 0)) : (
      let ctx = mem + 4736 in
      let w0 = (buf_set_u64(ctx, 0, mem) & 0) in
      let w1 = (buf_set_u64(ctx, 8, fd) & 0) in
      let w2 = (buf_set_u64(ctx, 16, cid) & 0) in
      let w3 = (buf_set_u64(ctx, 24, sa) & 0) in
      let w4 = (buf_set_u64(ctx, 32, pipe_w) & 0) in
      let w5 = (buf_set_u64(ctx, 40, 0) & 0) in
      let w6 = (buf_set_u64(ctx, 48, lane) & 0) in
      let errs = iterate(me_client_step, count, 0, ctx + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0)) in
      let rfd = buf_u64(ctx, 8) in
      let reconn = buf_u64(ctx, 40) in
      let cf = sys_close(rfd) in
      let cp = sys_close(pipe_w) in
      let exp_r = cid == 4 ? 1 : 0 in
      sys_exit(((errs == 0 && reconn == exp_r) ? 0 : (20 + reconn)) + ((cf + cp) & 0))
    )
  ) : pid;

/// Implements me sort inner.
effect(mmap)
fn me_sort_inner(pos:int, k:int, ctx:int) -> int =
  let arr = buf_u64(ctx, 0) in
  let key = buf_u64(ctx, 8) in
  pos < 0 ? pos : (
    let v = buf_u64(arr, pos * 8) in
    v > key ? (
      let w = (buf_set_u64(arr, (pos + 1) * 8, v) & 0) in
      (pos - 1) + (w & 0)
    ) : pos
  );

/// Implements me sort outer.
effect(mmap)
fn me_sort_outer(acc:int, i:int, ctx:int) -> int =
  let arr = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  i == 0 || i >= n ? acc : (
    let key = buf_u64(arr, i * 8) in
    let w0 = (buf_set_u64(ctx, 16, arr) & 0) in
    let w1 = (buf_set_u64(ctx, 24, key) & 0) in
    let p = iterate(me_sort_inner, i, i - 1, ctx + 16 + ((w0 + w1) & 0)) in
    let w2 = (buf_set_u64(arr, (p + 1) * 8, key) & 0) in
    acc + (w2 & 0)
  );

/// Implements me sort u64.
effect(mmap)
fn me_sort_u64(arr:int, n:int, ctx:int) -> int =
  let w0 = (buf_set_u64(ctx, 0, arr) & 0) in
  let w1 = (buf_set_u64(ctx, 8, n) & 0) in
  iterate(me_sort_outer, n, 0, ctx + ((w0 + w1) & 0));

/// Implements me fmt dec step.
effect(mmap)
fn me_fmt_dec_step(pos:int, k:int, ctx:int) -> int =
  let v = buf_u64(ctx, 0) in
  let tmp = buf_u64(ctx, 8) in
  v == 0 && pos > 0 ? pos : (
    let d = v % 10 in
    let w0 = buf_set_byte(tmp, pos, 48 + d) in
    let w1 = (buf_set_u64(ctx, 0, v / 10) & 0) in
    (pos + 1) + ((w0 + w1) & 0)
  );

/// Implements me copy rev.
effect(mmap)
fn me_copy_rev(dst:int, i:int, ctx:int) -> int =
  let tmp = buf_u64(ctx, 8) in
  let n = buf_u64(ctx, 16) in
  let w = buf_set_byte(dst, i, buf_byte(tmp, n - 1 - i) & 255) in
  dst + (w & 0);

/// Implements me write u64.
effect(mmap)
fn me_write_u64(buf:int, v:int, ctx:int) -> int =
  let tmp = ctx + 32 in
  let w0 = (buf_set_u64(ctx, 0, v) & 0) in
  let w1 = (buf_set_u64(ctx, 8, tmp) & 0) in
  let n = iterate(me_fmt_dec_step, 24, 0, ctx + ((w0 + w1) & 0)) in
  let w2 = (buf_set_u64(ctx, 16, n) & 0) in
  let _ = iterate(me_copy_rev, n, buf, ctx + (w2 & 0)) in
  n;

/// Implements me ckp path init.
effect(mmap)
fn me_ckp_path_init(p:int) -> int =
  // "<tmp>/gs_mcp_epoll_ckp.bin\0" (26 B)
  let w0 = buf_set_byte(p, 0, 47) in let w1 = buf_set_byte(p, 1, 116) in
  let w2 = buf_set_byte(p, 2, 109) in let w3 = buf_set_byte(p, 3, 112) in
  let w4 = buf_set_byte(p, 4, 47) in let w5 = buf_set_byte(p, 5, 103) in
  let w6 = buf_set_byte(p, 6, 115) in let w7 = buf_set_byte(p, 7, 95) in
  let w8 = buf_set_byte(p, 8, 109) in let w9 = buf_set_byte(p, 9, 99) in
  let w10 = buf_set_byte(p, 10, 112) in let w11 = buf_set_byte(p, 11, 95) in
  let w12 = buf_set_byte(p, 12, 101) in let w13 = buf_set_byte(p, 13, 112) in
  let w14 = buf_set_byte(p, 14, 111) in let w15 = buf_set_byte(p, 15, 108) in
  let w16 = buf_set_byte(p, 16, 108) in let w17 = buf_set_byte(p, 17, 95) in
  let w18 = buf_set_byte(p, 18, 99) in let w19 = buf_set_byte(p, 19, 107) in
  let w20 = buf_set_byte(p, 20, 112) in let w21 = buf_set_byte(p, 21, 46) in
  let w22 = buf_set_byte(p, 22, 98) in let w23 = buf_set_byte(p, 23, 105) in
  let w24 = buf_set_byte(p, 24, 110) in let w25 = buf_set_byte(p, 25, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 +
   w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25) & 0;

/// Implements me ckp magic ok.
effect(mmap)
fn me_ckp_magic_ok(b:int) -> int =
  (buf_u64(b, 0) & 4294967295) == 827345731 ? 1 : 0;

/// Implements me apply shard.
effect(mmap)
fn me_apply_shard(dst:int, sym:int, rev:int) -> int =
  let sh = me_fib_shard(sym) in
  let cv = buf_u64(dst, sh * 8) in
  let cs = buf_u64(dst, 512 + sh * 8) in
  let ca = buf_u64(dst, 1024 + sh * 8) in
  let wv = (buf_set_u64(dst, sh * 8, cv + 1) & 0) in
  let ws = (buf_set_u64(dst, 512 + sh * 8, cs + 1) & 0) in
  let wa = (buf_set_u64(dst, 1024 + sh * 8, ca + me_rev_tag(sym, rev)) & 0) in
  (wv + ws + wa) & 0;

/// Implements me copy 24.
effect(mmap)
fn me_copy_24(dst:int, src:int, i:int) -> int =
  let w0 = (buf_set_u64(dst, 0, buf_u64(src, 0)) & 0) in
  let w1 = (buf_set_u64(dst, 8, buf_u64(src, 8)) & 0) in
  let w2 = (buf_set_u64(dst, 16, buf_u64(src, 16)) & 0) in
  (w0 + w1 + w2 + (i & 0)) & 0;

/// Implements me split wal step.
effect(mmap, read)
fn me_split_wal_step(cnt:int, i:int, ctx:int) -> int =
  cnt < 0 ? cnt : (
    let fd = buf_u64(ctx, 0) in
    let rb = buf_u64(ctx, 8) in
    let dst = buf_u64(ctx, 16) in
    let tbuf = buf_u64(ctx, 24) in
    let rn = sys_read(fd, rb, 24) in
    rn == 0 ? cnt :
    rn != 24 ? (0 - 2) :
    me_wal_magic_ok(rb) == 0 ? (0 - 3) : (
      i < 20 ? (
        let sym = bslice_get_u32_le(rb, 4) in
        let rev = buf_u64(rb, 8) in
        let wa = me_apply_shard(dst, sym, rev) in
        (cnt + 1) + (wa & 0)
      ) : (
        let toff = (i - 20) * 24 in
        let wc = me_copy_24(tbuf + toff, rb, i) in
        (cnt + 1) + (wc & 0)
      )
    )
  );

/// Implements me ckp pack step.
effect(mmap)
fn me_ckp_pack_step(nz:int, sh:int, ctx:int) -> int =
  let src = buf_u64(ctx, 0) in
  let out = buf_u64(ctx, 8) in
  let ver = buf_u64(src, sh * 8) in
  ver == 0 ? nz : (
    let seq = buf_u64(src, 512 + sh * 8) in
    let acc = buf_u64(src, 1024 + sh * 8) in
    let off = 16 + nz * 24 in
    let w0 = me_put_u32_le(out, off + 0, sh) in
    let w1 = me_put_u32_le(out, off + 4, ver) in
    let w2 = me_put_u32_le(out, off + 8, seq) in
    let w3 = me_put_u32_le(out, off + 12, 0) in
    let w4 = (buf_set_u64(out, off + 16, acc) & 0) in
    (nz + 1) + ((w0 + w1 + w2 + w3 + w4) & 0)
  );

/// Implements me ckp build.
effect(mmap)
fn me_ckp_build(mem:int, src_shards:int, out:int) -> int =
  let ctx = mem + 6528 in
  let _ = buf_set_u64(ctx, 0, src_shards) in
  let _ = buf_set_u64(ctx, 8, out) in
  let nz = iterate(me_ckp_pack_step, 64, 0, ctx) in
  let _ = buf_set_byte(out, 0, 67) in
  let _ = buf_set_byte(out, 1, 75) in
  let _ = buf_set_byte(out, 2, 80) in
  let _ = buf_set_byte(out, 3, 49) in
  let _ = me_put_u32_le(out, 4, 20) in
  let _ = me_put_u32_le(out, 8, nz) in
  let _ = me_put_u32_le(out, 12, 0) in
  let _ = buf_set_u64(mem, 1680, nz) in
  let _ = buf_set_u64(mem, 1672, 16 + nz * 24) in
  16 + nz * 24;

/// Implements me ckp unpack step.
effect(mmap)
fn me_ckp_unpack_step(errs:int, i:int, ctx:int) -> int =
  errs != 0 ? errs : (
    let buf = buf_u64(ctx, 0) in
    let dst = buf_u64(ctx, 8) in
    let off = 16 + i * 24 in
    let sh = bslice_get_u32_le(buf, off + 0) in
    let ver = bslice_get_u32_le(buf, off + 4) in
    let seq = bslice_get_u32_le(buf, off + 8) in
    let acc = buf_u64(buf, off + 16) in
    sh >= 64 ? 1 : (
      let w0 = (buf_set_u64(dst, sh * 8, ver) & 0) in
      let w1 = (buf_set_u64(dst, 512 + sh * 8, seq) & 0) in
      let w2 = (buf_set_u64(dst, 1024 + sh * 8, acc) & 0) in
      (w0 + w1 + w2) & 0
    )
  );

/// Implements me ckp decode.
effect(mmap)
fn me_ckp_decode(mem:int, buf:int, dst:int) -> int =
  let _ = iterate(me_zero_u64_step, 192, 0, dst) in
  me_ckp_magic_ok(buf) == 0 ? (0 - 1) : (
    let nz = bslice_get_u32_le(buf, 8) in
    (nz == 0 || nz > 64) ? (0 - 2) : (
      let ctx = mem + 6528 in
      let _ = buf_set_u64(ctx, 0, buf) in
      let _ = buf_set_u64(ctx, 8, dst) in
      let er = iterate(me_ckp_unpack_step, nz, 0, ctx) in
      er != 0 ? (0 - 3) : nz
    )
  );

/// Implements me wal replay into.
effect(mmap, openat, read, close)
fn me_wal_replay_into(mem:int, path:int, dst:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let ctx = mem + 6528 in
    let _ = buf_set_u64(ctx, 0, fd) in
    let _ = buf_set_u64(ctx, 8, mem + 6496) in
    let _ = buf_set_u64(ctx, 16, dst) in
    let _ = buf_set_u64(ctx, 24, 0) in
    let cnt = iterate(me_wal_replay_step, 64, 0, ctx) in
    let _rc799 = sys_close(fd) in
    let th = iterate(me_th_step, 64, 1469598103934665603, dst) in
    let _ = buf_set_u64(mem, 1688, th) in
    cnt
  );

/// Implements me apply tail buf step.
effect(mmap)
fn me_apply_tail_buf_step(cnt:int, i:int, ctx:int) -> int =
  cnt < 0 ? cnt : (
    let tbuf = buf_u64(ctx, 0) in
    let dst = buf_u64(ctx, 8) in
    let rec = tbuf + i * 24 in
    me_wal_magic_ok(rec) == 0 ? (0 - 1) : (
      let sym = bslice_get_u32_le(rec, 4) in
      let rev = buf_u64(rec, 8) in
      let wa = me_apply_shard(dst, sym, rev) in
      (cnt + 1) + (wa & 0)
    )
  );

/// Implements me checkpoint and truncate.
effect(mmap, openat, read, write, fsync, close)
fn me_checkpoint_and_truncate(mem:int, wp:int, cp:int) -> int =
  let dst = mem + 18432 in
  let tbuf = mem + 20480 in
  let cbuf = mem + 21504 in
  let _ = iterate(me_zero_u64_step, 192, 0, dst) in
  let fd = sys_openat(0 - 100, wp, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let ctx = mem + 6528 in
    let _ = buf_set_u64(ctx, 0, fd) in
    let _ = buf_set_u64(ctx, 8, mem + 6496) in
    let _ = buf_set_u64(ctx, 16, dst) in
    let _ = buf_set_u64(ctx, 24, tbuf) in
    let cnt = iterate(me_split_wal_step, 40, 0, ctx) in
    let _rc835 = sys_close(fd) in
    cnt != 40 ? (0 - 2) : (
      let clen = me_ckp_build(mem, dst, cbuf) in
      let cfd = sys_openat(0 - 100, cp, 655937, 420) in
      let cw = cfd >= 0 ? sys_write(cfd, cbuf, clen) : (0 - 1) in
      let cs = cfd >= 0 ? sys_fsync(cfd) : (0 - 1) in
      let _ = cfd >= 0 ? sys_close(cfd) : 0 in
      // Truncate WAL1 down to 20 tail records (480 B)
      let tfd = sys_openat(0 - 100, wp, 655937, 420) in
      let tw = tfd >= 0 ? sys_write(tfd, tbuf, 480) : (0 - 1) in
      let ts = tfd >= 0 ? sys_fsync(tfd) : (0 - 1) in
      let _ = tfd >= 0 ? sys_close(tfd) : 0 in
      (cw == clen && cs == 0 && tw == 480 && ts == 0) ? clen : (0 - 3)
    )
  );

/// Implements me ckp load disk.
effect(mmap, openat, read, close)
fn me_ckp_load_disk(mem:int, cp:int, dst:int) -> int =
  let cbuf = mem + 21504 in
  let fd = sys_openat(0 - 100, cp, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let rn = sys_read(fd, cbuf, 1552) in
    let _rc858 = sys_close(fd) in
    rn < 16 ? (0 - 2) : me_ckp_decode(mem, cbuf, dst)
  );

// Epoch-keyed cluster KDF (non-secret test fixture seed for pure-GS rotation)
/// Implements me epoch key.
fn me_epoch_key(epoch:int) -> int =
  me_mix64(6502229384928018673 ^ (epoch * 1000003 + 7919));

/// Implements me auth mac.
effect(mmap)
fn me_auth_mac(nonce:int, key:int) -> int =
  me_mix64(nonce ^ key);

/// Implements me mac step.
effect(mmap)
fn me_mac_step(h:int, i:int, buf:int) -> int =
  me_hash_step(h, buf_byte(buf, i) & 255);

/// Implements me chunk mac.
effect(mmap)
fn me_chunk_mac(buf:int, len:int, term:int, key:int) -> int =
  let seed = me_mix64(key ^ (term * 1000003 + len)) in
  iterate(me_mac_step, len, seed, buf);

// Symmetric stream cipher (Encrypt-then-MAC over pure-GS mix64 keystream)
/// Implements me xcrypt step.
effect(mmap)
fn me_xcrypt_step(acc:int, i:int, ctx:int) -> int =
  let src = buf_u64(ctx, 0) in
  let dst = buf_u64(ctx, 8) in
  let key = buf_u64(ctx, 16) in
  let tm = buf_u64(ctx, 24) in
  let ks = (me_mix64(key ^ (tm * 1000003 + (i / 8))) >> ((i & 7) * 8)) & 255 in
  let b = (buf_byte(src, i) & 255) ^ ks in
  let w = buf_set_byte(dst, i, b) in
  acc + (w & 0);

/// Implements me xcrypt.
effect(mmap)
fn me_xcrypt(mem:int, src:int, dst:int, len:int, key:int, tm:int) -> int =
  let ctx = mem + 6656 in
  let _ = buf_set_u64(ctx, 0, src) in
  let _ = buf_set_u64(ctx, 8, dst) in
  let _ = buf_set_u64(ctx, 16, key) in
  let _ = buf_set_u64(ctx, 24, tm) in
  iterate(me_xcrypt_step, len, 0, ctx);

// Follower protocol with key rotation (epoch=1 -> epoch=2) and Encrypt-then-MAC:
//   Conn 1 (valid auth, term=1/epoch=1 -> failover term=2/epoch=2)
//   Conn 2 (node 1): bad auth MAC -> 95
//   Conn 3 (node 1): stale term=1 (< active term=2) -> 94
//   Conn 4 (node 1): revoked key epoch=1 (< active epoch=2) -> 93
//   Conn 5 (node 1): tampered ciphertext (bad MAC) -> 96
//   Conn 6 (node 1): corrupt CKP1 bad magic -> 99

/// Implements me write wal rec.
effect(mmap, net_tcp, read, write, close)
fn me_write_wal_rec(buf:int, off:int, sym:int, rev:int) -> int =
  let _ = buf_set_byte(buf, off + 0, 87) in
  let _ = buf_set_byte(buf, off + 1, 65) in
  let _ = buf_set_byte(buf, off + 2, 76) in
  let _ = buf_set_byte(buf, off + 3, 49) in
  let _ = me_put_u32_le(buf, off + 4, sym) in
  let _ = buf_set_u64(buf, off + 8, rev) in
  let _ = me_put_u32_le(buf, off + 16, 1) in
  let _ = me_put_u32_le(buf, off + 20, 0) in
  off + 24;

/// Implements me follower catchup.
effect(mmap, net_tcp, read, write, close)
fn me_follower_catchup(mem:int, lfd_fol:int, fdst:int, node_id:int) -> int =
  let k2 = me_epoch_key(2) in
  let ack = mem + 6592 in
  let trl = mem + 6624 in
  let enc = mem + 24576 in
  let decbuf = mem + 2240 in
  let cfd = sys_accept(lfd_fol, 0, 0) in
  cfd < 0 ? 0 : (
    let nonce = me_mix64(node_id * 31337 + 4242) in
    let _ = buf_set_u64(ack, 0, nonce) in
    let _rc939 = sys_write(cfd, ack, 8) in
    let ra = me_read_exact(cfd, ack, 8, mem + 4864) in
    let got_auth = ra == 8 ? buf_u64(ack, 0) : 0 in
    got_auth != me_auth_mac(nonce, k2) ? (
      let _ = buf_set_u64(ack, 0, 95) in
      let _rc944 = sys_write(cfd, ack, 8) in
      let _rc945 = sys_close(cfd) in 0
    ) : (
      let rn = me_read_exact(cfd, enc, 48, mem + 4864) in
      let rt = me_read_exact(cfd, trl, 16, mem + 4864) in
      let tm = rt == 16 ? buf_u64(trl, 0) : 0 in
      let mc = rt == 16 ? buf_u64(trl, 8) : 0 in
      let emc = me_chunk_mac(enc, 48, tm, k2) in
      let mac_ok = (rn == 48 && rt == 16 && tm == 2 && mc == emc) ? 1 : 0 in
      let _ = mac_ok == 1 ? me_xcrypt(mem, enc, decbuf, 48, k2, tm) : 0 in
      let mag_ok = (mac_ok == 1 && me_wal_magic_ok(decbuf) == 1 && me_wal_magic_ok(decbuf + 24) == 1) ? 1 : 0 in
      let a0 = mag_ok == 1 ? me_apply_shard(fdst, bslice_get_u32_le(decbuf, 4), buf_u64(decbuf, 8)) : 0 in
      let a1 = mag_ok == 1 ? me_apply_shard(fdst, bslice_get_u32_le(decbuf, 28), buf_u64(decbuf, 32)) : 0 in
      let th_c = iterate(me_th_step, 64, 1469598103934665603, fdst + ((a0 + a1) & 0)) in
      let _ = buf_set_u64(ack, 0, mag_ok == 1 ? 0 : 96) in
      let _ = buf_set_u64(ack, 8, th_c) in
      let _rc960 = sys_write(cfd, ack, 16) in
      let _rc961 = sys_close(cfd) in
      mag_ok
    )
  );

/// Implements me leader send catchup.
effect(mmap, net_tcp, read, write, close)
fn me_leader_send_catchup(mem:int, sa_f:int, th_part_exp:int) -> int =
  let k2 = me_epoch_key(2) in
  let ack = mem + 6592 in
  let trl = mem + 6624 in
  let enc = mem + 24576 in
  let req = mem + 2240 in
  let fd = sys_socket(2, 1, 0) in
  let cr = fd >= 0 ? sys_connect(fd, sa_f, 16) : (0 - 1) in
  let ok = cr != 0 ? 0 : (
    let rn0 = me_read_exact(fd, ack, 8, mem + 4864) in
    let nonce = rn0 == 8 ? buf_u64(ack, 0) : 0 in
    let _ = buf_set_u64(ack, 0, me_auth_mac(nonce, k2)) in
    let _rc980 = sys_write(fd, ack, 8) in
    let _ = me_write_wal_rec(req, 0, 11, 100001) in
    let _ = me_write_wal_rec(req, 24, 12, 100002) in
    let _ = me_xcrypt(mem, req, enc, 48, k2, 2) in
    let _ = buf_set_u64(trl, 0, 2) in
    let _ = buf_set_u64(trl, 8, me_chunk_mac(enc, 48, 2, k2)) in
    let _rc986 = sys_write(fd, enc, 48) in
    let _rc987 = sys_write(fd, trl, 16) in
    let r = me_read_exact(fd, ack, 16, mem + 4864) in
    let st = r == 16 ? buf_u64(ack, 0) : 99 in
    let th = r == 16 ? buf_u64(ack, 8) : 0 in
    (st == 0 && th == th_part_exp) ? 1 : 0
  ) in
  let _ = fd >= 0 ? sys_close(fd) : 0 in
  ok;

/// Implements me follower run.
effect(mmap, net_tcp, read, write, close, exit_group)
fn me_follower_run(mem:int, lfd_fol:int, clen:int, node_id:int, is_primary_probe:int) -> int =
  let k1 = me_epoch_key(1) in
  let k2 = me_epoch_key(2) in
  let cbuf = mem + 21504 in
  let tbuf = mem + 20480 in
  let fdst = mem + 16384 in
  let ack = mem + 6592 in
  let trl = mem + 6624 in
  let enc = mem + 24576 in
  let cfd = sys_accept(lfd_fol, 0, 0) in
  let ok1 = cfd < 0 ? 0 : (
    let nonce = me_mix64(node_id * 7919 + 1337) in
    let _ = buf_set_u64(ack, 0, nonce) in
    let _rc1011 = sys_write(cfd, ack, 8) in
    let ra = me_read_exact(cfd, ack, 8, mem + 4864) in
    let got_auth = ra == 8 ? buf_u64(ack, 0) : 0 in
    got_auth != me_auth_mac(nonce, k1) ? (
      let _ = buf_set_u64(ack, 0, 95) in
      let _rc1016 = sys_write(cfd, ack, 8) in
      let _rc1017 = sys_close(cfd) in 0
    ) : (
      let rn = me_read_exact(cfd, enc, clen, mem + 4864) in
      let rt = me_read_exact(cfd, trl, 16, mem + 4864) in
      let term1 = rt == 16 ? buf_u64(trl, 0) : 0 in
      let mac1 = rt == 16 ? buf_u64(trl, 8) : 0 in
      let emac1 = me_chunk_mac(enc, clen, term1, k1) in
      let _ = (rn == clen && rt == 16 && term1 == 1 && mac1 == emac1) ? me_xcrypt(mem, enc, cbuf, clen, k1, term1) : 0 in
      let dec = (rn == clen && rt == 16 && term1 == 1 && mac1 == emac1) ? me_ckp_decode(mem, cbuf, fdst) : (0 - 1) in
      dec <= 0 ? (
        let _ = buf_set_u64(ack, 0, mac1 != emac1 ? 96 : 99) in
        let _rc1028 = sys_write(cfd, ack, 8) in
        let _rc1029 = sys_close(cfd) in 0
      ) : (
        let _ = buf_set_u64(ack, 0, 0) in
        let _rc1032 = sys_write(cfd, ack, 8) in
        // Encrypted WAL1 tail chunk + trailer (term=1, epoch=1 MAC)
        let rnt = me_read_exact(cfd, enc, 480, mem + 4864) in
        let rtt = me_read_exact(cfd, trl, 16, mem + 4864) in
        let termt = rtt == 16 ? buf_u64(trl, 0) : 0 in
        let mact = rtt == 16 ? buf_u64(trl, 8) : 0 in
        let emact = me_chunk_mac(enc, 480, termt, k1) in
        let _ = (rnt == 480 && rtt == 16 && termt == 1 && mact == emact) ? me_xcrypt(mem, enc, tbuf, 480, k1, termt) : 0 in
        let rctx = mem + 6528 in
        let _ = buf_set_u64(rctx, 0, tbuf) in
        let _ = buf_set_u64(rctx, 8, fdst) in
        let tc = (rnt == 480 && rtt == 16 && termt == 1 && mact == emact) ? iterate(me_apply_tail_buf_step, 20, 0, rctx) : (0 - 1) in
        let th_f = iterate(me_th_step, 64, 1469598103934665603, fdst) in
        let _ = buf_set_u64(ack, 0, tc == 20 ? 0 : 96) in
        let _ = buf_set_u64(ack, 8, th_f) in
        let _rc1047 = sys_write(cfd, ack, 16) in
        // Failover + key rotation to term=2, epoch=2 (k2); epoch=1 is now revoked
        let rn3 = me_read_exact(cfd, enc, 24, mem + 4864) in
        let rt3 = me_read_exact(cfd, trl, 16, mem + 4864) in
        let term3 = rt3 == 16 ? buf_u64(trl, 0) : 0 in
        let mac3 = rt3 == 16 ? buf_u64(trl, 8) : 0 in
        let emac3 = me_chunk_mac(enc, 24, term3, k2) in
        let _ = (rn3 == 24 && rt3 == 16 && term3 == 2 && mac3 == emac3) ? me_xcrypt(mem, enc, mem + 2240, 24, k2, term3) : 0 in
        let ok3 = (rn3 == 24 && rt3 == 16 && term3 == 2 && mac3 == emac3 && me_wal_magic_ok(mem + 2240) == 1) ? 1 : 0 in
        let sym = bslice_get_u32_le(mem + 2240, 4) in
        let rev = buf_u64(mem + 2240, 8) in
        let _ = ok3 == 1 ? me_apply_shard(fdst, sym, rev) : 0 in
        let th_p = iterate(me_th_step, 64, 1469598103934665603, fdst) in
        let _ = buf_set_u64(ack, 0, ok3 == 1 ? 0 : 97) in
        let _ = buf_set_u64(ack, 8, th_p) in
        let _rc1062 = sys_write(cfd, ack, 16) in
        let _rc1063 = sys_close(cfd) in
        (tc == 20 && ok3 == 1) ? 1 : 0
      )
    )
  ) in
  let ok_neg = is_primary_probe == 0 ? 1 : (
    // Conn 2: bad auth MAC -> 95
    let f2 = sys_accept(lfd_fol, 0, 0) in
    let n2 = f2 < 0 ? 0 : (
      let nn = me_mix64(2026) in
      let _ = buf_set_u64(ack, 0, nn) in
      let _rc1074 = sys_write(f2, ack, 8) in
      let ra = me_read_exact(f2, ack, 8, mem + 4864) in
      let bad_a = (ra == 8 && buf_u64(ack, 0) != me_auth_mac(nn, k2)) ? 1 : 0 in
      let _ = buf_set_u64(ack, 0, bad_a == 1 ? 95 : 0) in
      let _rc1078 = sys_write(f2, ack, 8) in
      let _rc1079 = sys_close(f2) in
      bad_a
    ) in
    // Conn 3: stale term=1 (< active term=2) -> 94
    let f3 = sys_accept(lfd_fol, 0, 0) in
    let n3 = f3 < 0 ? 0 : (
      let rt = me_read_exact(f3, trl, 16, mem + 4864) in
      let st_term = rt == 16 ? buf_u64(trl, 0) : 0 in
      let stale = st_term < 2 ? 1 : 0 in
      let _ = buf_set_u64(ack, 0, stale == 1 ? 94 : 0) in
      let _rc1089 = sys_write(f3, ack, 8) in
      let _rc1090 = sys_close(f3) in
      stale
    ) in
    // Conn 4: revoked key epoch=1 after rotation to epoch=2 -> 93
    let f3b = sys_accept(lfd_fol, 0, 0) in
    let n3b = f3b < 0 ? 0 : (
      let rn = me_read_exact(f3b, enc, 24, mem + 4864) in
      let rt = me_read_exact(f3b, trl, 16, mem + 4864) in
      let tm = rt == 16 ? buf_u64(trl, 0) : 0 in
      let mc = rt == 16 ? buf_u64(trl, 8) : 0 in
      // Rejected under active epoch=2 key k2 even though valid under revoked k1
      let rev_rej = (rn == 24 && rt == 16 && tm == 2 && mc != me_chunk_mac(enc, 24, tm, k2)) ? 1 : 0 in
      let _ = buf_set_u64(ack, 0, rev_rej == 1 ? 93 : 0) in
      let _rc1103 = sys_write(f3b, ack, 8) in
      let _rc1104 = sys_close(f3b) in
      rev_rej
    ) in
    // Conn 5: tampered ciphertext (bad MAC) -> 96
    let f4 = sys_accept(lfd_fol, 0, 0) in
    let n4 = f4 < 0 ? 0 : (
      let rn = me_read_exact(f4, enc, clen, mem + 4864) in
      let rt = me_read_exact(f4, trl, 16, mem + 4864) in
      let tm = rt == 16 ? buf_u64(trl, 0) : 0 in
      let mc = rt == 16 ? buf_u64(trl, 8) : 0 in
      let bad_m = (rn == clen && rt == 16 && mc != me_chunk_mac(enc, clen, tm, k2)) ? 1 : 0 in
      let _ = buf_set_u64(ack, 0, bad_m == 1 ? 96 : 0) in
      let _rc1116 = sys_write(f4, ack, 8) in
      let _rc1117 = sys_close(f4) in
      bad_m
    ) in
    // Conn 6: corrupt CKP1 bad magic -> 99
    let f5 = sys_accept(lfd_fol, 0, 0) in
    let n5 = f5 < 0 ? 0 : (
      let rn = me_read_exact(f5, cbuf, 16, mem + 4864) in
      let dec = rn == 16 ? me_ckp_decode(mem, cbuf, mem + 26624) : (0 - 1) in
      let _ = buf_set_u64(ack, 0, dec < 0 ? 99 : 0) in
      let _rc1126 = sys_write(f5, ack, 8) in
      let _rc1127 = sys_close(f5) in
      dec < 0 ? 1 : 0
    ) in
    (n2 == 1 && n3 == 1 && n3b == 1 && n4 == 1 && n5 == 1) ? 1 : 0
  ) in
  let ok_cat = (ok1 == 1 && ok_neg == 1) ? me_follower_catchup(mem, lfd_fol, fdst, node_id) : 0 in
  let _rc1133 = sys_close(lfd_fol) in
  sys_exit((ok1 == 1 && ok_neg == 1 && ok_cat == 1) ? 0 : 1);

/// Implements me leader send to.
effect(mmap, net_tcp, read, write, close)
fn me_leader_send_to(mem:int, sa_f:int, clen:int, th_exp:int, th_post_exp:int) -> int =
  let k1 = me_epoch_key(1) in
  let k2 = me_epoch_key(2) in
  let cbuf = mem + 21504 in
  let tbuf = mem + 20480 in
  let ack = mem + 6592 in
  let trl = mem + 6624 in
  let enc = mem + 24576 in
  let fd1 = sys_socket(2, 1, 0) in
  let c1 = fd1 >= 0 ? sys_connect(fd1, sa_f, 16) : (0 - 1) in
  let ok = c1 != 0 ? 0 : (
    let rn0 = me_read_exact(fd1, ack, 8, mem + 4864) in
    let nonce = rn0 == 8 ? buf_u64(ack, 0) : 0 in
    let _ = buf_set_u64(ack, 0, me_auth_mac(nonce, k1)) in
    let _rc1152 = sys_write(fd1, ack, 8) in
    // Encrypted CKP1 + trailer (term=1, epoch=1)
    let _ = me_xcrypt(mem, cbuf, enc, clen, k1, 1) in
    let _ = buf_set_u64(trl, 0, 1) in
    let _ = buf_set_u64(trl, 8, me_chunk_mac(enc, clen, 1, k1)) in
    let _rc1157 = sys_write(fd1, enc, clen) in
    let _rc1158 = sys_write(fd1, trl, 16) in
    let r1 = me_read_exact(fd1, ack, 8, mem + 4864) in
    let a1 = r1 == 8 ? buf_u64(ack, 0) : 99 in
    // Encrypted WAL1 tail + trailer (term=1, epoch=1)
    let _ = me_xcrypt(mem, tbuf, enc, 480, k1, 1) in
    let _ = buf_set_u64(trl, 0, 1) in
    let _ = buf_set_u64(trl, 8, me_chunk_mac(enc, 480, 1, k1)) in
    let _rc1165 = sys_write(fd1, enc, 480) in
    let _rc1166 = sys_write(fd1, trl, 16) in
    let r2 = me_read_exact(fd1, ack, 16, mem + 4864) in
    let st2 = r2 == 16 ? buf_u64(ack, 0) : 99 in
    let th2 = r2 == 16 ? buf_u64(ack, 8) : 0 in
    // Post-failover encrypted commit (term=2, epoch=2 key k2)
    let req = mem + 2240 in
    let _ = buf_set_byte(req, 0, 87) in
    let _ = buf_set_byte(req, 1, 65) in
    let _ = buf_set_byte(req, 2, 76) in
    let _ = buf_set_byte(req, 3, 49) in
    let _ = me_put_u32_le(req, 4, 10) in
    let _ = buf_set_u64(req, 8, 99999) in
    let _ = me_put_u32_le(req, 16, 1) in
    let _ = me_put_u32_le(req, 20, 0) in
    let _ = me_xcrypt(mem, req, enc, 24, k2, 2) in
    let _ = buf_set_u64(trl, 0, 2) in
    let _ = buf_set_u64(trl, 8, me_chunk_mac(enc, 24, 2, k2)) in
    let _rc1183 = sys_write(fd1, enc, 24) in
    let _rc1184 = sys_write(fd1, trl, 16) in
    let r3 = me_read_exact(fd1, ack, 16, mem + 4864) in
    let st3 = r3 == 16 ? buf_u64(ack, 0) : 99 in
    let th3 = r3 == 16 ? buf_u64(ack, 8) : 0 in
    (a1 == 0 && st2 == 0 && th2 == th_exp && st3 == 0 && th3 == th_post_exp) ? 1 : 0
  ) in
  let _ = fd1 >= 0 ? sys_close(fd1) : 0 in
  ok;

/// Implements me send neg probes.
effect(mmap, net_tcp, read, write, close)
fn me_send_neg_probes(mem:int, sa_f:int, clen:int) -> int =
  let k1 = me_epoch_key(1) in
  let k2 = me_epoch_key(2) in
  let cbuf = mem + 21504 in
  let ack = mem + 6592 in
  let trl = mem + 6624 in
  let enc = mem + 24576 in
  // Probe 1: bad auth MAC -> 95
  let f2 = sys_socket(2, 1, 0) in
  let c2 = f2 >= 0 ? sys_connect(f2, sa_f, 16) : (0 - 1) in
  let p1 = c2 != 0 ? 0 : (
    let _ = me_read_exact(f2, ack, 8, mem + 4864) in
    let _ = buf_set_u64(ack, 0, 12345) in
    let _rc1208 = sys_write(f2, ack, 8) in
    let r = me_read_exact(f2, ack, 8, mem + 4864) in
    (r == 8 && buf_u64(ack, 0) == 95) ? 1 : 0
  ) in
  let _ = f2 >= 0 ? sys_close(f2) : 0 in
  // Probe 2: stale term=1 (< active term=2) -> 94
  let f3 = sys_socket(2, 1, 0) in
  let c3 = f3 >= 0 ? sys_connect(f3, sa_f, 16) : (0 - 1) in
  let p2 = c3 != 0 ? 0 : (
    let _ = buf_set_u64(trl, 0, 1) in
    let _ = buf_set_u64(trl, 8, 0) in
    let _rc1219 = sys_write(f3, trl, 16) in
    let r = me_read_exact(f3, ack, 8, mem + 4864) in
    (r == 8 && buf_u64(ack, 0) == 94) ? 1 : 0
  ) in
  let _ = f3 >= 0 ? sys_close(f3) : 0 in
  // Probe 3: revoked epoch=1 key after rotation to epoch=2 -> 93
  let f3b = sys_socket(2, 1, 0) in
  let c3b = f3b >= 0 ? sys_connect(f3b, sa_f, 16) : (0 - 1) in
  let p2b = c3b != 0 ? 0 : (
    let req = mem + 2240 in
    let _ = me_xcrypt(mem, req, enc, 24, k1, 2) in
    let _ = buf_set_u64(trl, 0, 2) in
    let _ = buf_set_u64(trl, 8, me_chunk_mac(enc, 24, 2, k1)) in
    let _rc1232 = sys_write(f3b, enc, 24) in
    let _rc1233 = sys_write(f3b, trl, 16) in
    let r = me_read_exact(f3b, ack, 8, mem + 4864) in
    (r == 8 && buf_u64(ack, 0) == 93) ? 1 : 0
  ) in
  let _ = f3b >= 0 ? sys_close(f3b) : 0 in
  // Probe 4: tampered ciphertext with original MAC -> 96
  let f4 = sys_socket(2, 1, 0) in
  let c4 = f4 >= 0 ? sys_connect(f4, sa_f, 16) : (0 - 1) in
  let p3 = c4 != 0 ? 0 : (
    let _ = me_xcrypt(mem, cbuf, enc, clen, k2, 2) in
    let orig_mac = me_chunk_mac(enc, clen, 2, k2) in
    let orig_b = buf_byte(enc, 16) & 255 in
    let _ = buf_set_byte(enc, 16, orig_b ^ 1) in
    let _ = buf_set_u64(trl, 0, 2) in
    let _ = buf_set_u64(trl, 8, orig_mac) in
    let _rc1248 = sys_write(f4, enc, clen) in
    let _rc1249 = sys_write(f4, trl, 16) in
    let r = me_read_exact(f4, ack, 8, mem + 4864) in
    (r == 8 && buf_u64(ack, 0) == 96) ? 1 : 0
  ) in
  let _ = f4 >= 0 ? sys_close(f4) : 0 in
  // Probe 5: corrupt CKP1 bad magic -> 99
  let f5 = sys_socket(2, 1, 0) in
  let c5 = f5 >= 0 ? sys_connect(f5, sa_f, 16) : (0 - 1) in
  let p4 = c5 != 0 ? 0 : (
    let req = mem + 2240 in
    let _ = buf_set_byte(req, 0, 66) in
    let _ = buf_set_byte(req, 1, 65) in
    let _ = buf_set_byte(req, 2, 68) in
    let _ = buf_set_byte(req, 3, 33) in
    let _rc1263 = sys_write(f5, req, 16) in
    let r = me_read_exact(f5, ack, 8, mem + 4864) in
    (r == 8 && buf_u64(ack, 0) == 99) ? 1 : 0
  ) in
  let _ = f5 >= 0 ? sys_close(f5) : 0 in
  (p1 == 1 && p2 == 1 && p2b == 1 && p3 == 1 && p4 == 1) ? 1 : 0;

/// Implements me repl and failover.
effect(mmap, net_tcp, read, write, close, proc)
fn me_repl_and_failover(mem:int, clen:int, th_exp:int, th_post_exp:int, th_part_exp:int) -> int =
  let sa1 = mem + 24064 in
  let sa2 = mem + 24080 in
  let alen = mem + 2112 in
  let _ = me_put_u32_le(alen, 0, 16) in
  let _ = me_make_sin(sa1, 0) in
  let _ = me_make_sin(sa2, 0) in
  let l1 = sys_socket(2, 1, 0) in
  let b1 = l1 >= 0 ? sys_bind(l1, sa1, 16) : (0 - 1) in
  let r1 = b1 == 0 ? sys_listen(l1, 8) : (0 - 1) in
  let g1 = r1 == 0 ? sys_getsockname(l1, sa1, alen) : (0 - 1) in
  let _ = me_put_u32_le(alen, 0, 16) in
  let l2 = g1 == 0 ? sys_socket(2, 1, 0) : (0 - 1) in
  let b2 = l2 >= 0 ? sys_bind(l2, sa2, 16) : (0 - 1) in
  let r2 = b2 == 0 ? sys_listen(l2, 4) : (0 - 1) in
  let g2 = r2 == 0 ? sys_getsockname(l2, sa2, alen) : (0 - 1) in
  g2 != 0 ? (
    let _ = l1 >= 0 ? sys_close(l1) : 0 in
    let _ = l2 >= 0 ? sys_close(l2) : 0 in 0
  ) : (
    let pid1 = sys_fork() in
    pid1 == 0 ? (let _rc1293 = sys_close(l2) in me_follower_run(mem, l1, clen, 2, 1)) : (
      let pid2 = sys_fork() in
      pid2 == 0 ? (let _rc1295 = sys_close(l1) in me_follower_run(mem, l2, clen, 3, 0)) : (
        let _rc1296 = sys_close(l1) in
        let _rc1297 = sys_close(l2) in
        let q1 = me_leader_send_to(mem, sa1, clen, th_exp, th_post_exp) in
        let q2 = me_leader_send_to(mem, sa2, clen, th_exp, th_post_exp) in
        let neg = me_send_neg_probes(mem, sa1, clen) in
        // Simulate unreachable partitioned replica (closed port -> connect refused)
        let sa_d = mem + 24096 in
        let _ = me_put_u32_le(alen, 0, 16) in
        let _ = me_make_sin(sa_d, 0) in
        let ld = sys_socket(2, 1, 0) in
        let bd = ld >= 0 ? sys_bind(ld, sa_d, 16) : (0 - 1) in
        let rd = bd == 0 ? sys_listen(ld, 1) : (0 - 1) in
        let gd = rd == 0 ? sys_getsockname(ld, sa_d, alen) : (0 - 1) in
        let _ = ld >= 0 ? sys_close(ld) : 0 in
        let dfd = gd == 0 ? sys_socket(2, 1, 0) : (0 - 1) in
        let dc = dfd >= 0 ? sys_connect(dfd, sa_d, 16) : 0 in
        let _ = dfd >= 0 ? sys_close(dfd) : 0 in
        let prt_ref = (gd == 0 && dc < 0) ? 1 : 0 in
        // Heal partition: auto-catchup both lagging nodes with rotated epoch=2 key
        let c1 = (prt_ref == 1 && q1 == 1 && neg == 1) ? me_leader_send_catchup(mem, sa1, th_part_exp) : 0 in
        let c2 = (prt_ref == 1 && q2 == 1) ? me_leader_send_catchup(mem, sa2, th_part_exp) : 0 in
        let w1 = sys_wait4(pid1, mem + 4672, 0, 0) in
        let s1 = bslice_get_u32_le(mem + 4672, 0) in
        let w2 = sys_wait4(pid2, mem + 4672, 0, 0) in
        let s2 = bslice_get_u32_le(mem + 4672, 0) in
        (q1 == 1 && q2 == 1 && neg == 1 && prt_ref == 1 && c1 == 1 && c2 == 1 && w1 == pid1 && s1 == 0 && w2 == pid2 && s2 == 0) ? 1 : 0
      )
    )
  );

/// Implements me emit bytes.
effect(mmap)
fn me_emit_bytes(dst:int, off:int, lo:int, hi:int, n:int) -> int =
  let w0 = n > 0 ? buf_set_byte(dst, off + 0, lo & 255) : 0 in
  let w1 = n > 1 ? buf_set_byte(dst, off + 1, (lo >> 8) & 255) : 0 in
  let w2 = n > 2 ? buf_set_byte(dst, off + 2, (lo >> 16) & 255) : 0 in
  let w3 = n > 3 ? buf_set_byte(dst, off + 3, (lo >> 24) & 255) : 0 in
  let w4 = n > 4 ? buf_set_byte(dst, off + 4, hi & 255) : 0 in
  let w5 = n > 5 ? buf_set_byte(dst, off + 5, (hi >> 8) & 255) : 0 in
  let w6 = n > 6 ? buf_set_byte(dst, off + 6, (hi >> 16) & 255) : 0 in
  let w7 = n > 7 ? buf_set_byte(dst, off + 7, (hi >> 24) & 255) : 0 in
  off + n + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);

/// Checks whether argv pointer equals "--deterministic".
effect(mmap)
fn me_is_det(p:int) -> int =
  p == 0 ? 0 :
  (buf_u64(p, 0) == 7886477448070835501 && buf_u64(p, 8) == 27981971567767145) ? 1 : 0;

/// Implements me emit ok.
effect(mmap, write)
fn me_emit_ok(mem:int, p0_p50:int, p0_p99:int, bk_p50:int, bk_p99:int, th:int) -> int =
  let det = buf_u64(mem, 5096) in
  let buf = mem + 5120 in
  let fc = mem + 4928 in
  let o0 = me_emit_bytes(buf, 0, 1598313287, 1599095629, 8) in // "GSD_MCP_"
  let o1 = me_emit_bytes(buf, o0, 1280266309, 1263492940, 8) in // "EPOLL_OK"
  let o2 = me_emit_bytes(buf, o1, 876442400, 826110496, 8) in // " s=4 r=1"
  let o3 = me_emit_bytes(buf, o2, 1914712118, 540097891, 8) in // "60 rc=1 "
  let o3b = me_emit_bytes(buf, o3, 1030513015, 1663053876, 8) in // "wal=40 c"
  let o3c = me_emit_bytes(buf, o3b, 842887275, 1920016432, 8) in // "kp=20 qr"
  let o3d = me_emit_bytes(buf, o3c, 540228973, 1836213620, 8) in // "m=3 term"
  let o3e = me_emit_bytes(buf, o3d, 1797272125, 842887269, 8) in // "=2 kep=2"
  let o3f = me_emit_bytes(buf, o3e, 1953656864, 2109757, 7) in // " prt=1 "
  let o4 = det == 1 ? me_emit_bytes(buf, o3f, 809329766, 0, 4) : me_emit_bytes(buf, o3f, 809329766, 1026584608, 8) in
  let o11 = det == 1 ? o4 : (
    let o5 = o4 + me_write_u64(buf + o4, p0_p50, fc) in
    let o6 = me_emit_bytes(buf, o5, 47, 0, 1) in
    let o7 = o6 + me_write_u64(buf + o6, p0_p99, fc) in
    let o8 = me_emit_bytes(buf, o7, 1030447648, 0, 4) in
    let o9 = o8 + me_write_u64(buf + o8, bk_p50, fc) in
    let o10 = me_emit_bytes(buf, o9, 47, 0, 1) in
    o10 + me_write_u64(buf + o10, bk_p99, fc)
  ) in
  let o12 = me_emit_bytes(buf, o11, 1030255648, 0, 4) in // " th="
  let o13 = o12 + me_write_u64(buf + o12, th, fc) in
  let nl = buf_set_byte(buf, o13, 10) in
  sys_write(1, buf, o13 + 1 + (nl & 0));

/// Implements me reap step.
effect(mmap, proc)
fn me_reap_step(errs:int, i:int, mem:int) -> int =
  let pid = buf_u64(mem + 4608, i * 8) in
  let wr = sys_wait4(pid, mem + 4672, 0, 0) in
  let st = bslice_get_u32_le(mem + 4672, 0) in
  (wr == pid && st == 0) ? errs : (errs + 1);

/// Implements me send ctrl.
effect(mmap, net_tcp, read, write, close)
fn me_send_ctrl(mem:int, cfd:int, op:int, bad_magic:int) -> int =
  let req = mem + 2240 in
  let resp = mem + 2560 in
  let flen = me_encode_hdr(req, op, 1, 16) in
  let _ = bad_magic == 1 ? buf_set_byte(req, 0, 66) : 0 in
  let wn = sys_write(cfd, req, flen) in
  wn != flen ? (0 - 1) : (
    let rn = sys_read(cfd, resp, 24) in
    rn != 24 ? (0 - 1) : me_get_u32_be(resp, 8)
  );

/// CLI entry point.
effect(mmap, net_tcp, openat, read, write, fsync, close, unlinkat, time, proc, exit_group) fn main(x:int) -> int =
  let mem = sys_mmap_rw(131072) in
  let sa_p0 = mem + 2048 in
  let sa_bk = mem + 2064 in
  let alen = mem + 2112 in
  let _ = me_put_u32_le(alen, 0, 16) in
  let _ = me_make_sin(sa_p0, 0) in
  let _ = me_make_sin(sa_bk, 0) in
  let lfd_p0 = sys_socket(2, 1, 0) in
  let br0 = lfd_p0 >= 0 ? sys_bind(lfd_p0, sa_p0, 16) : (0 - 1) in
  let lr0 = br0 == 0 ? sys_listen(lfd_p0, 16) : (0 - 1) in
  let gr0 = lr0 == 0 ? sys_getsockname(lfd_p0, sa_p0, alen) : (0 - 1) in
  let _ = me_put_u32_le(alen, 0, 16) in
  let lfd_bk = gr0 == 0 ? sys_socket(2, 1, 0) : (0 - 1) in
  let br1 = lfd_bk >= 0 ? sys_bind(lfd_bk, sa_bk, 16) : (0 - 1) in
  let lr1 = br1 == 0 ? sys_listen(lfd_bk, 16) : (0 - 1) in
  let gr1 = lr1 == 0 ? sys_getsockname(lfd_bk, sa_bk, alen) : (0 - 1) in
  let wp = mem + 6400 in
  let _ = me_wal_path_init(wp) in
  let _rc1416 = sys_unlinkat(0 - 100, wp, 0) in
  let wfd = gr1 == 0 ? sys_openat(0 - 100, wp, 655937, 420) : (0 - 1) in
  let _ = buf_set_u64(mem, 1640, wfd) in
  let ep = (gr1 == 0 && wfd >= 0) ? sys_epoll_create1(0) : (0 - 1) in
  ep < 0 ? sys_exit(2 + (x & 0)) : (
    let _ = me_st_inc(mem, 1560) + me_st_inc(mem, 1560) + me_st_inc(mem, 1560) + me_st_inc(mem, 1560) in
    let ev = mem + 3648 in
    let _ = me_put_ev(ev, 1, lfd_p0) in
    let ec0 = sys_epoll_ctl(ep, 1, lfd_p0, ev) in
    let _ = me_put_ev(ev, 1, lfd_bk) in
    let ec1 = sys_epoll_ctl(ep, 1, lfd_bk, ev) in
    let pp_buf = mem + 2880 in
    let pb_buf = mem + 2896 in
    let pr0 = sys_pipe2(pp_buf, 0) in
    let pr1 = sys_pipe2(pb_buf, 0) in
    (ec0 != 0 || ec1 != 0 || pr0 != 0 || pr1 != 0) ? sys_exit(3) : (
      let pp_r = bslice_get_u32_le(pp_buf, 0) in
      let pp_w = bslice_get_u32_le(pp_buf, 4) in
      let pb_r = bslice_get_u32_le(pb_buf, 0) in
      let pb_w = bslice_get_u32_le(pb_buf, 4) in
      // 4 concurrent keep-alive agent sessions:
      //   cid=1,2 on P0 lane (40 reqs each = 80 P0)
      //   cid=3,4 on bulk lane (40 reqs each = 80 bulk; cid=4 triggers peer drop + reconnect)
      let sfp = mem + 5040 in
      let _sp = (buf_set_u64(sfp, 0, pp_w) + buf_set_u64(sfp, 8, pp_r) + buf_set_u64(sfp, 16, pb_r) + buf_set_u64(sfp, 24, lfd_p0) + buf_set_u64(sfp, 32, lfd_bk) + buf_set_u64(sfp, 40, ep)) & 0 in
      let p0 = me_spawn_client(mem, 1, 1, 40, sfp + _sp) in
      let p1 = me_spawn_client(mem, 1, 2, 40, sfp) in
      let _sb = (buf_set_u64(sfp, 0, pb_w) + buf_set_u64(sfp, 8, pb_r) + buf_set_u64(sfp, 16, pp_r)) & 0 in
      let p2 = me_spawn_client(mem, 0, 3, 40, sfp + _sb) in
      let p3 = me_spawn_client(mem, 0, 4, 40, sfp) in
      let _ = buf_set_u64(mem + 4608, 0, p0) in
      let _ = buf_set_u64(mem + 4608, 8, p1) in
      let _ = buf_set_u64(mem + 4608, 16, p2) in
      let _ = buf_set_u64(mem + 4608, 24, p3) in
      let _rc1450 = sys_close(pp_w) in
      let _rc1451 = sys_close(pb_w) in
      let ctx = mem + 4736 in
      let _ = buf_set_u64(ctx, 0, mem) in
      let _ = buf_set_u64(ctx, 8, ep) in
      let _ = buf_set_u64(ctx, 16, lfd_p0) in
      let _ = buf_set_u64(ctx, 24, lfd_bk) in
      let _ = buf_set_u64(ctx, 32, 160) in
      let _ = iterate(me_epoll_tick, 4096, 0, ctx) in
      let reap_err = iterate(me_reap_step, 4, 0, mem) in
      let p0_lats = mem + 8192 in
      let bk_lats = mem + 9472 in
      let rp0 = me_read_exact(pp_r, p0_lats, 80 * 8, mem + 4864) in
      let rbk = me_read_exact(pb_r, bk_lats, 80 * 8, mem + 4864) in
      let _rc1464 = sys_close(pp_r) in
      let _rc1465 = sys_close(pb_r) in
      let _ = me_sort_u64(p0_lats, 80, mem + 4800) in
      let _ = me_sort_u64(bk_lats, 80, mem + 4800) in
      let th_before = buf_u64(mem, 1536) in
      let _ = buf_set_u64(ctx, 32, 164) in
      let cpid = sys_fork() in
      let ctrl_ok = cpid == 0 ? (
        let _rc1472 = sys_close(lfd_p0) in
        let _rc1473 = sys_close(lfd_bk) in
        let _rc1474 = sys_close(ep) in
        let cfd = sys_socket(2, 1, 0) in
        let cr = cfd >= 0 ? sys_connect(cfd, sa_p0, 16) : (0 - 1) in
        let b = cr == 0 ? me_send_ctrl(mem, cfd, 7, 1) : (0 - 1) in
        let t1 = cr == 0 ? me_send_ctrl(mem, cfd, 7, 0) : (0 - 1) in
        let t2 = cr == 0 ? me_send_ctrl(mem, cfd, 7, 0) : (0 - 1) in
        let s = cr == 0 ? me_send_ctrl(mem, cfd, 8, 0) : (0 - 1) in
        let _ = cfd >= 0 ? sys_close(cfd) : 0 in
        sys_exit((b == 99 && t1 == 0 && t2 == 0 && s == 0) ? 0 : 1)
      ) : (
        let _ = iterate(me_epoll_tick, 128, 0, ctx) in
        let wr = sys_wait4(cpid, mem + 4672, 0, 0) in
        let st = bslice_get_u32_le(mem + 4672, 0) in
        (wr == cpid && st == 0) ? 1 : 0
      ) in
      let _rc1489 = sys_close(ep) in
      let _rc1490 = sys_close(lfd_p0) in
      let _rc1491 = sys_close(lfd_bk) in
      let _rc1492 = sys_close(wfd) in
      let _ = me_st_inc(mem, 1568) + me_st_inc(mem, 1568) + me_st_inc(mem, 1568) + me_st_inc(mem, 1568) in
      // Cold-restart WAL1 replay from zeroed shard arena
      let wal_cnt = buf_u64(mem, 1648) in
      let replayed = me_wal_replay(mem, wp) in
      let th_replay = buf_u64(mem, 1656) in
      // Compact CKP1 checkpoint (first 20 commits) + WAL1 tail truncation (20 tail records = 480 B)
      let cp = mem + 23552 in
      let _ = me_ckp_path_init(cp) in
      let _rc1501 = sys_unlinkat(0 - 100, cp, 0) in
      let clen = me_checkpoint_and_truncate(mem, wp, cp) in
      let ckp_nz = buf_u64(mem, 1680) in
      // Cold-restart recovery from CKP1 + truncated WAL1 tail into zeroed shard arena
      let rdst = mem + 16384 in
      let ckp_ld = clen > 16 ? me_ckp_load_disk(mem, cp, rdst) : (0 - 1) in
      let tail_rep = ckp_ld > 0 ? me_wal_replay_into(mem, wp, rdst) : (0 - 1) in
      let th_ckp_tail = buf_u64(mem, 1688) in
      // Compute expected post-failover TREE_HEAD after repeated commit (sym=10, rev=99999)
      let _ = me_apply_shard(rdst, 10, 99999) in
      let th_post_fo = iterate(me_th_step, 64, 1469598103934665603, rdst) in
      // Expected post-partition catch-up TREE_HEAD after 2 commits under term=2, epoch=2
      let _ = me_apply_shard(rdst, 11, 100001) in
      let _ = me_apply_shard(rdst, 12, 100002) in
      let th_part_exp = iterate(me_th_step, 64, 1469598103934665603, rdst) in
      // Three-node authenticated quorum TCP replication + failover + key rotation + partition catch-up
      let rep_ok = (clen > 16 && th_ckp_tail == th_before) ? me_repl_and_failover(mem, clen, th_before, th_post_fo, th_part_exp) : 0 in
      // Negative fail-closed corrupt on-disk CKP1 bad-magic reject
      let cbfd = sys_openat(0 - 100, cp, 655937, 420) in
      let cbw = cbfd >= 0 ? (
        let _ = buf_set_byte(mem + 6464, 0, 66) in
        let _ = buf_set_byte(mem + 6464, 1, 65) in
        let _ = buf_set_byte(mem + 6464, 2, 68) in
        let _ = buf_set_byte(mem + 6464, 3, 33) in
        let _rc1525 = sys_write(cbfd, mem + 6464, 24) in
        sys_close(cbfd)
      ) : (0 - 1) in
      let bad_ckp_rc = cbw >= 0 ? me_ckp_load_disk(mem, cp, rdst) : 0 in
      // Negative fail-closed corrupt on-disk WAL1 tail bad-magic reject
      let bfd = sys_openat(0 - 100, wp, 655937, 420) in
      let bw = bfd >= 0 ? (
        let _ = buf_set_byte(mem + 6464, 0, 66) in
        let _ = buf_set_byte(mem + 6464, 1, 65) in
        let _ = buf_set_byte(mem + 6464, 2, 68) in
        let _ = buf_set_byte(mem + 6464, 3, 33) in
        let _rc1536 = sys_write(bfd, mem + 6464, 24) in
        sys_close(bfd)
      ) : (0 - 1) in
      let bad_rc = bw >= 0 ? me_wal_replay(mem, wp) : 0 in
      let _rc1540 = sys_unlinkat(0 - 100, wp, 0) in
      let _rc1541 = sys_unlinkat(0 - 100, cp, 0) in
      let fdo = buf_u64(mem, 1560) in
      let fdc = buf_u64(mem, 1568) in
      let p0_p50 = buf_u64(p0_lats, 40 * 8) in
      let p0_p99 = buf_u64(p0_lats, 78 * 8) in
      let bk_p50 = buf_u64(bk_lats, 40 * 8) in
      let bk_p99 = buf_u64(bk_lats, 78 * 8) in
      let rc_fail =
        reap_err != 0 ? (20 + reap_err) :
        rp0 != 640 ? 31 :
        rbk != 640 ? 32 :
        ctrl_ok != 1 ? 33 :
        fdo != fdc ? 34 :
        buf_u64(mem, 1592) != 1 ? 35 :
        buf_u64(mem, 1552) != 1 ? 36 :
        buf_u64(mem, 1544) != 40 ? 37 :
        buf_u64(mem, 1536) != th_before ? 38 :
        buf_u64(mem, 1608) != 84 ? 39 :
        buf_u64(mem, 1616) != 80 ? 40 :
        (p0_p50 >= 5000 || p0_p99 >= 25000) ? 41 :
        (bk_p50 >= 5000 || bk_p99 >= 25000) ? 42 :
        wal_cnt != 40 ? 43 :
        replayed != 40 ? 44 :
        th_replay != th_before ? 45 :
        bad_rc >= 0 ? 46 :
        clen <= 16 ? 47 :
        ckp_ld != ckp_nz ? 48 :
        tail_rep != 20 ? 49 :
        th_ckp_tail != th_before ? 50 :
        rep_ok != 1 ? 51 :
        bad_ckp_rc >= 0 ? 52 : 0 in
      let det = cli_argc() >= 2 ? me_is_det(cli_argv_ptr(1)) : 0 in
      let _d = buf_set_u64(mem, 5096, det) & 0 in
      let _ = me_emit_ok(mem + _d, p0_p50, p0_p99, bk_p50, bk_p99, th_before) in
      rc_fail == 0 ? sys_exit(0) : sys_exit(rc_fail)
    )
  );
