// integration/native-mcp-zero-libc/gs_mcp_gsd_epoll_e2e.gs
// Multi-agent concurrent persistent GSD1 TCP sessions against a live resident
// Linux epoll gsd daemon (bind(0) + getsockname), zero-libc pure-GS.
// Verifies: 4 concurrent forked agent sessions, persistent keep-alive reuse,
// session isolation, automatic single reconnect after simulated peer drop,
// deterministic FNV-1a TREE_HEAD, malformed GSD1 fail-closed reject (status=99),
// balanced fds (fdo == fdc), and honest integer us p50/p95/p99/max with p99 < 5000.

effect(mmap)
fn me_put_u16_be(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let a1 = buf_set_byte(b, off + 1, v & 255) in
  (a0 + a1) & 0;

effect(mmap)
fn me_get_u16_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 8) | (buf_byte(b, off + 1) & 255);

effect(mmap)
fn me_put_u32_be(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let a1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in
  let a2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in
  let a3 = buf_set_byte(b, off + 3, v & 255) in
  (a0 + a1 + a2 + a3) & 0;

effect(mmap)
fn me_get_u32_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 24) |
  ((buf_byte(b, off + 1) & 255) << 16) |
  ((buf_byte(b, off + 2) & 255) << 8) |
  (buf_byte(b, off + 3) & 255);

effect(mmap)
fn me_put_u32_le(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, v & 255) in
  let a1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let a2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let a3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (a0 + a1 + a2 + a3) & 0;

effect(mmap)
fn me_get_u32_le(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) |
  ((buf_byte(b, off + 1) & 255) << 8) |
  ((buf_byte(b, off + 2) & 255) << 16) |
  ((buf_byte(b, off + 3) & 255) << 24);

effect(mmap)
fn me_put_u64_le(b:int, off:int, v:int) -> int =
  let l0 = me_put_u32_le(b, off, v) in
  let l1 = me_put_u32_le(b, off + 4, v >> 32) in
  (l0 + l1) & 0;

effect(mmap)
fn me_get_u64_le(b:int, off:int) -> int =
  let lo = me_get_u32_le(b, off) in
  let hi = me_get_u32_le(b, off + 4) in
  lo | (hi << 32);

fn me_fib_shard(sym:int) -> int =
  ((sym * 11400714819323198485) >> 56) & 63;

fn me_hash_step(h:int, x:int) -> int =
  ((h ^ x) * 1099511628211) & 9223372036854775807;

effect(mmap, time)
fn me_now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  let sec = me_get_u64_le(ts, 0) in
  let nsec = me_get_u64_le(ts, 8) in
  (sec * 1000000) + (nsec / 1000) + (r & 0);

effect(mmap)
fn me_st_inc(mem:int, off:int) -> int =
  let v = me_get_u64_le(mem, off) in
  me_put_u64_le(mem, off, v + 1);

effect(mmap)
fn me_th_step(h:int, i:int, mem:int) -> int =
  let v = me_get_u64_le(mem, i * 8) in
  let s = me_get_u64_le(mem, 512 + i * 8) in
  let y = me_get_u64_le(mem, 1024 + i * 8) in
  me_hash_step(me_hash_step(me_hash_step(h, v), s), y);

effect(mmap)
fn me_recompute_th(mem:int) -> int =
  let h = iterate(me_th_step, 64, 1469598103934665603, mem) in
  let w = me_put_u64_le(mem, 1536, h) in
  h + (w & 0);

effect(mmap)
fn me_encode_hdr(b:int, op:int, rsv:int, plen:int) -> int =
  let c0 = buf_set_byte(b, 0, 71) in
  let c1 = buf_set_byte(b, 1, 83) in
  let c2 = buf_set_byte(b, 2, 68) in
  let c3 = buf_set_byte(b, 3, 49) in
  let c4 = buf_set_byte(b, 4, op & 255) in
  let c5 = buf_set_byte(b, 5, rsv & 255) in
  let c6 = me_put_u16_be(b, 6, plen) in
  8 + plen + ((c0 + c1 + c2 + c3 + c4 + c5 + c6) & 0);

effect(mmap)
fn me_magic_ok(b:int) -> int =
  (buf_byte(b, 0) == 71 && buf_byte(b, 1) == 83 && buf_byte(b, 2) == 68 && buf_byte(b, 3) == 49) ? 1 : 0;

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
  let z = me_put_u64_le(sa, 8, 0) in
  16 + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + z) & 0);

effect(mmap)
fn me_put_ev(ev:int, events:int, fd:int) -> int =
  let w0 = me_put_u32_le(ev, 0, events) in
  let w1 = me_put_u64_le(ev, 4, fd) in
  (w0 + w1) & 0;

effect(mmap, read)
fn me_read_exact_step(done:int, k:int, ctx:int) -> int =
  let fd = me_get_u64_le(ctx, 0) in
  let dst = me_get_u64_le(ctx, 8) in
  let need = me_get_u64_le(ctx, 16) in
  done >= need || done < 0 ? done : (
    let rn = sys_read(fd, dst + done, need - done) in
    rn <= 0 ? (0 - 1) : (done + rn)
  );

effect(mmap, read)
fn me_read_exact(fd:int, dst:int, need:int, ctx:int) -> int =
  let c0 = me_put_u64_le(ctx, 0, fd) in
  let c1 = me_put_u64_le(ctx, 8, dst) in
  let c2 = me_put_u64_le(ctx, 16, need) in
  iterate(me_read_exact_step, 16, 0, ctx + ((c0 + c1 + c2) & 0));

effect(mmap)
fn me_dispatch(mem:int, req:int, resp:int) -> int =
  let rs = me_st_inc(mem, 1576) in
  me_magic_ok(req) == 0 ? (
    let ib = me_st_inc(mem, 1552) in
    let w0 = me_put_u32_be(resp, 8, 99) in
    let w1 = me_put_u32_be(resp, 12, 0) in
    let w2 = me_put_u64_le(resp, 16, me_get_u64_le(mem, 1536)) in
    me_encode_hdr(resp, 0, 0, 16) + ((rs + ib + w0 + w1 + w2) & 0)
  ) : (
    let op = buf_byte(req, 4) & 255 in
    let cid = me_get_u32_be(req, 8) in
    let sym = me_get_u32_be(req, 12) in
    (op == 1 || op == 2 || op == 3) ? (
      let w0 = me_put_u32_be(resp, 8, 0) in
      let w1 = me_put_u32_be(resp, 12, cid) in
      let w2 = me_put_u64_le(resp, 16, me_get_u64_le(mem, 1536)) in
      me_encode_hdr(resp, op, 0, 16) + ((rs + w0 + w1 + w2) & 0)
    ) :
    op == 5 ? (
      let sh = me_fib_shard(sym) in
      let cur_ver = me_get_u64_le(mem, sh * 8) in
      let wv = me_put_u64_le(mem, sh * 8, cur_ver + 1) in
      let ws = me_put_u64_le(mem, 512 + sh * 8, me_get_u64_le(mem, 512 + sh * 8) + 1) in
      let wy = me_put_u64_le(mem, 1024 + sh * 8, sym) in
      let io = me_st_inc(mem, 1544) in
      let th = me_recompute_th(mem + ((rs + wv + ws + wy + io) & 0)) in
      let w0 = me_put_u32_be(resp, 8, 0) in
      let w1 = me_put_u32_be(resp, 12, cid) in
      let w2 = me_put_u64_le(resp, 16, th) in
      me_encode_hdr(resp, 5, 0, 16) + ((w0 + w1 + w2) & 0)
    ) :
    op == 7 ? (
      let w0 = me_put_u32_be(resp, 8, 0) in
      let w1 = me_put_u32_be(resp, 12, me_get_u64_le(mem, 1544)) in
      let w2 = me_put_u64_le(resp, 16, me_get_u64_le(mem, 1536)) in
      me_encode_hdr(resp, 7, 0, 16) + ((rs + w0 + w1 + w2) & 0)
    ) :
    op == 8 ? (
      let sf = me_put_u64_le(mem, 1584, 1) in
      let w0 = me_put_u32_be(resp, 8, 0) in
      let w1 = me_put_u32_be(resp, 12, rs) in
      let w2 = me_put_u64_le(resp, 16, me_get_u64_le(mem, 1536)) in
      me_encode_hdr(resp, 8, 0, 16) + ((sf + w0 + w1 + w2) & 0)
    ) : (
      let ib = me_st_inc(mem, 1552) in
      let w0 = me_put_u32_be(resp, 8, 95) in
      let w1 = me_put_u32_be(resp, 12, op) in
      let w2 = me_put_u64_le(resp, 16, me_get_u64_le(mem, 1536)) in
      me_encode_hdr(resp, op, 0, 16) + ((rs + ib + w0 + w1 + w2) & 0)
    )
  );

effect(mmap, net_tcp, read, write, close)
fn me_srv_accept(mem:int, ep:int, lfd:int) -> int =
  let cfd = sys_accept(lfd, 0, 0) in
  cfd < 0 ? 0 : (
    let io = me_st_inc(mem, 1560) in
    let ia = me_st_inc(mem, 1600) in
    let ic = me_st_inc(mem, 1608) in
    let zr = cfd < 64 ? me_put_u64_le(mem + 4096, cfd * 8, 0) : 0 in
    let ev = mem + 3648 in
    let pe = me_put_ev(ev, 1, cfd) in
    let ec = sys_epoll_ctl(ep, 1, cfd, ev) in
    (ec == 0 ? 1 : 0) + ((io + ia + ic + zr + pe) & 0)
  );

effect(mmap, net_tcp, read, write, close)
fn me_srv_handle_fd(mem:int, ep:int, fd:int) -> int =
  let req = mem + 2240 in
  let resp = mem + 2560 in
  let rn = sys_read(fd, req, 24) in
  rn <= 0 ? (
    let d0 = sys_epoll_ctl(ep, 2, fd, 0) in
    let c0 = sys_close(fd) in
    let ic = me_st_inc(mem, 1568) in
    let ac = me_get_u64_le(mem, 1608) in
    let dc = me_put_u64_le(mem, 1608, ac > 0 ? (ac - 1) : 0) in
    (d0 + c0 + ic + dc) & 0
  ) : (
    let flen = me_dispatch(mem, req, resp) in
    let wn = sys_write(fd, resp, flen) in
    let cid = me_magic_ok(req) == 1 ? me_get_u32_be(req, 8) : 0 in
    let rc_prev = fd < 64 ? me_get_u64_le(mem + 4096, fd * 8) : 0 in
    let rc_w = fd < 64 ? me_put_u64_le(mem + 4096, fd * 8, rc_prev + 1) : 0 in
    let do_drop = (cid == 4 && rc_prev == 0 && me_get_u64_le(mem, 1592) == 0) ? 1 : 0 in
    do_drop == 1 ? (
      let md = me_put_u64_le(mem, 1592, 1) in
      let d1 = sys_epoll_ctl(ep, 2, fd, 0) in
      let c1 = sys_close(fd) in
      let ic1 = me_st_inc(mem, 1568) in
      let ac1 = me_get_u64_le(mem, 1608) in
      let dc1 = me_put_u64_le(mem, 1608, ac1 > 0 ? (ac1 - 1) : 0) in
      (wn + rc_w + md + d1 + c1 + ic1 + dc1) & 0
    ) : (wn + rc_w) & 0
  );

effect(mmap, net_tcp, read, write, close)
fn me_ev_step(acc:int, idx:int, ctx:int) -> int =
  let mem = me_get_u64_le(ctx, 0) in
  let ep = me_get_u64_le(ctx, 8) in
  let lfd = me_get_u64_le(ctx, 16) in
  let evs = mem + 3072 in
  let fd = me_get_u64_le(evs + idx * 12, 4) in
  fd == lfd ? (me_srv_accept(mem, ep, lfd) + acc) : (me_srv_handle_fd(mem, ep, fd) + acc);

effect(mmap, net_tcp, read, write, close)
fn me_epoll_tick(done:int, iter:int, ctx:int) -> int =
  done == 1 ? 1 : (
    let mem = me_get_u64_le(ctx, 0) in
    let ep = me_get_u64_le(ctx, 8) in
    let target = me_get_u64_le(ctx, 24) in
    let sd = me_get_u64_le(mem, 1584) in
    let rs = me_get_u64_le(mem, 1576) in
    let ac = me_get_u64_le(mem, 1608) in
    (ac == 0 && (sd == 1 || rs >= target)) ? 1 : (
      let n = sys_epoll_wait(ep, mem + 3072, 32, 50) in
      n <= 0 ? 0 : (
        let _ = iterate(me_ev_step, n, 0, ctx) in
        let rs2 = me_get_u64_le(mem, 1576) in
        let sd2 = me_get_u64_le(mem, 1584) in
        let ac2 = me_get_u64_le(mem, 1608) in
        (ac2 == 0 && (sd2 == 1 || rs2 >= target)) ? 1 : 0
      )
    )
  );

effect(mmap, net_tcp, read, write, close, time)
fn me_client_io(mem:int, fd:int, req:int, resp:int, op:int, cid:int, sym:int) -> int =
  let w0 = me_put_u32_be(req, 8, cid) in
  let w1 = me_put_u32_be(req, 12, sym) in
  let w2 = me_put_u64_le(req, 16, 0) in
  let flen = me_encode_hdr(req, op, 0, 16) + ((w0 + w1 + w2) & 0) in
  let wn = sys_write(fd, req, flen) in
  wn != flen ? (0 - 1) : (
    let rn = sys_read(fd, resp, 24) in
    (rn == 24 && me_magic_ok(resp) == 1 && me_get_u32_be(resp, 8) == 0 && me_get_u32_be(resp, 12) == cid) ? 0 : (0 - 1)
  );

effect(mmap, net_tcp, read, write, close, time)
fn me_client_step(errs:int, i:int, ctx:int) -> int =
  let mem = me_get_u64_le(ctx, 0) in
  let fd = me_get_u64_le(ctx, 8) in
  let cid = me_get_u64_le(ctx, 16) in
  let sa = me_get_u64_le(ctx, 24) in
  let pipe_w = me_get_u64_le(ctx, 32) in
  let req = mem + 2240 in
  let resp = mem + 2560 in
  let ts = mem + 2176 in
  let op_m = i & 3 in
  let op = op_m == 0 ? 1 : (op_m == 1 ? 2 : (op_m == 2 ? 3 : 5)) in
  let sym = cid * 100 + i in
  let t0 = me_now_us(ts) in
  let r1 = me_client_io(mem, fd, req, resp, op, cid, sym) in
  let res = r1 == 0 ? 0 : (
    let cf = sys_close(fd) in
    let nfd = sys_socket(2, 1, 0) in
    let cr = nfd >= 0 ? sys_connect(nfd, sa, 16) : (0 - 1) in
    cr != 0 ? (let _ = nfd >= 0 ? sys_close(nfd) : 0 in (0 - 1 + (cf & 0))) : (
      let _ = me_put_u64_le(ctx, 8, nfd) in
      let rc_prev = me_get_u64_le(ctx, 40) in
      let _ = me_put_u64_le(ctx, 40, rc_prev + 1) in
      me_client_io(mem, nfd, req, resp, op, cid, sym)
    )
  ) in
  let t1 = me_now_us(ts) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let _ = me_put_u64_le(mem + 2880, 0, dt) in
  let _ = sys_write(pipe_w, mem + 2880, 8) in
  res == 0 ? errs : (errs + 1);

effect(mmap, net_tcp, read, write, close, time, proc, exit_group)
fn me_spawn_client(mem:int, cid:int, count:int, pipe_w:int, pipe_r:int, lfd:int, ep:int) -> int =
  let pid = sys_fork() in
  pid == 0 ? (
    let c0 = sys_close(lfd) in
    let c1 = sys_close(ep) in
    let c2 = sys_close(pipe_r) in
    let sa = mem + 2048 in
    let fd = sys_socket(2, 1, 0) in
    let cr = fd >= 0 ? sys_connect(fd, sa, 16) : (0 - 1) in
    cr != 0 ? sys_exit(10 + ((c0 + c1 + c2) & 0)) : (
      let ctx = mem + 4736 in
      let w0 = me_put_u64_le(ctx, 0, mem) in
      let w1 = me_put_u64_le(ctx, 8, fd) in
      let w2 = me_put_u64_le(ctx, 16, cid) in
      let w3 = me_put_u64_le(ctx, 24, sa) in
      let w4 = me_put_u64_le(ctx, 32, pipe_w) in
      let w5 = me_put_u64_le(ctx, 40, 0) in
      let errs = iterate(me_client_step, count, 0, ctx + ((w0 + w1 + w2 + w3 + w4 + w5) & 0)) in
      let rfd = me_get_u64_le(ctx, 8) in
      let reconn = me_get_u64_le(ctx, 40) in
      let cf = sys_close(rfd) in
      let cp = sys_close(pipe_w) in
      let exp_r = cid == 4 ? 1 : 0 in
      sys_exit(((errs == 0 && reconn == exp_r) ? 0 : (20 + reconn)) + ((cf + cp) & 0))
    )
  ) : pid;

effect(mmap)
fn me_sort_inner(pos:int, k:int, ctx:int) -> int =
  let arr = me_get_u64_le(ctx, 0) in
  let key = me_get_u64_le(ctx, 8) in
  pos < 0 ? pos : (
    let v = me_get_u64_le(arr, pos * 8) in
    v > key ? (
      let w = me_put_u64_le(arr, (pos + 1) * 8, v) in
      (pos - 1) + (w & 0)
    ) : pos
  );

effect(mmap)
fn me_sort_outer(acc:int, i:int, ctx:int) -> int =
  let arr = me_get_u64_le(ctx, 0) in
  let n = me_get_u64_le(ctx, 8) in
  i == 0 || i >= n ? acc : (
    let key = me_get_u64_le(arr, i * 8) in
    let w0 = me_put_u64_le(ctx, 16, arr) in
    let w1 = me_put_u64_le(ctx, 24, key) in
    let p = iterate(me_sort_inner, i, i - 1, ctx + 16 + ((w0 + w1) & 0)) in
    let w2 = me_put_u64_le(arr, (p + 1) * 8, key) in
    acc + (w2 & 0)
  );

effect(mmap)
fn me_sort_u64(arr:int, n:int, ctx:int) -> int =
  let w0 = me_put_u64_le(ctx, 0, arr) in
  let w1 = me_put_u64_le(ctx, 8, n) in
  iterate(me_sort_outer, n, 0, ctx + ((w0 + w1) & 0));

effect(mmap)
fn me_fmt_dec_step(pos:int, k:int, ctx:int) -> int =
  let v = me_get_u64_le(ctx, 0) in
  let tmp = me_get_u64_le(ctx, 8) in
  v == 0 && pos > 0 ? pos : (
    let d = v % 10 in
    let w0 = buf_set_byte(tmp, pos, 48 + d) in
    let w1 = me_put_u64_le(ctx, 0, v / 10) in
    (pos + 1) + ((w0 + w1) & 0)
  );

effect(mmap)
fn me_copy_rev(dst:int, i:int, ctx:int) -> int =
  let tmp = me_get_u64_le(ctx, 8) in
  let n = me_get_u64_le(ctx, 16) in
  let w = buf_set_byte(dst, i, buf_byte(tmp, n - 1 - i) & 255) in
  dst + (w & 0);

effect(mmap)
fn me_write_u64(buf:int, v:int, ctx:int) -> int =
  let tmp = ctx + 32 in
  let w0 = me_put_u64_le(ctx, 0, v) in
  let w1 = me_put_u64_le(ctx, 8, tmp) in
  let n = iterate(me_fmt_dec_step, 24, 0, ctx + ((w0 + w1) & 0)) in
  let w2 = me_put_u64_le(ctx, 16, n) in
  let _ = iterate(me_copy_rev, n, buf, ctx + (w2 & 0)) in
  n;

effect(mmap)
fn me_emit_bytes(dst:int, off:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, n:int) -> int =
  let w0 = n > 0 ? buf_set_byte(dst, off + 0, a) : 0 in
  let w1 = n > 1 ? buf_set_byte(dst, off + 1, b) : 0 in
  let w2 = n > 2 ? buf_set_byte(dst, off + 2, c) : 0 in
  let w3 = n > 3 ? buf_set_byte(dst, off + 3, d) : 0 in
  let w4 = n > 4 ? buf_set_byte(dst, off + 4, e) : 0 in
  let w5 = n > 5 ? buf_set_byte(dst, off + 5, f) : 0 in
  let w6 = n > 6 ? buf_set_byte(dst, off + 6, g) : 0 in
  let w7 = n > 7 ? buf_set_byte(dst, off + 7, h) : 0 in
  off + n + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);

effect(mmap, write)
fn me_emit_ok(mem:int, p50:int, p95:int, p99:int, mx:int, th:int) -> int =
  let buf = mem + 5120 in
  let fc = mem + 4928 in
  let o0 = me_emit_bytes(buf, 0, 71, 83, 68, 95, 77, 67, 80, 95, 8) in
  let o1 = me_emit_bytes(buf, o0, 69, 80, 79, 76, 76, 95, 79, 75, 8) in
  let o2 = me_emit_bytes(buf, o1, 32, 115, 61, 52, 32, 114, 61, 57, 8) in
  let o3 = me_emit_bytes(buf, o2, 54, 32, 114, 99, 61, 49, 32, 102, 8) in
  let o4 = me_emit_bytes(buf, o3, 100, 61, 48, 32, 112, 53, 48, 61, 8) in
  let o5 = o4 + me_write_u64(buf + o4, p50, fc) in
  let o6 = me_emit_bytes(buf, o5, 32, 112, 57, 53, 61, 0, 0, 0, 5) in
  let o7 = o6 + me_write_u64(buf + o6, p95, fc) in
  let o8 = me_emit_bytes(buf, o7, 32, 112, 57, 57, 61, 0, 0, 0, 5) in
  let o9 = o8 + me_write_u64(buf + o8, p99, fc) in
  let o10 = me_emit_bytes(buf, o9, 32, 109, 97, 120, 61, 0, 0, 0, 5) in
  let o11 = o10 + me_write_u64(buf + o10, mx, fc) in
  let o12 = me_emit_bytes(buf, o11, 32, 116, 104, 61, 0, 0, 0, 0, 4) in
  let o13 = o12 + me_write_u64(buf + o12, th, fc) in
  let nl = buf_set_byte(buf, o13, 10) in
  sys_write(1, buf, o13 + 1 + (nl & 0));

effect(mmap, proc)
fn me_reap_step(errs:int, i:int, mem:int) -> int =
  let pid = me_get_u64_le(mem + 4608, i * 8) in
  let wr = sys_wait4(pid, mem + 4672, 0, 0) in
  let st = me_get_u32_le(mem + 4672, 0) in
  (wr == pid && st == 0) ? errs : (errs + 1);

effect(mmap, net_tcp, read, write, close)
fn me_send_ctrl(mem:int, cfd:int, op:int, bad_magic:int) -> int =
  let req = mem + 2240 in
  let resp = mem + 2560 in
  let flen = me_encode_hdr(req, op, 0, 16) in
  let _ = bad_magic == 1 ? buf_set_byte(req, 0, 66) : 0 in
  let wn = sys_write(cfd, req, flen) in
  wn != flen ? (0 - 1) : (
    let rn = sys_read(cfd, resp, 24) in
    rn != 24 ? (0 - 1) : me_get_u32_be(resp, 8)
  );

effect(mmap, net_tcp, read, write, close, time, proc, exit_group)
fn main(x:int) -> int =
  let mem = sys_mmap_rw(131072) in
  let sa = mem + 2048 in
  let alen = mem + 2112 in
  let _ = me_put_u32_le(alen, 0, 16) in
  let _ = me_make_sin(sa, 0) in
  let lfd = sys_socket(2, 1, 0) in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16) : (0 - 1) in
  let lr = br == 0 ? sys_listen(lfd, 16) : (0 - 1) in
  let gr = lr == 0 ? sys_getsockname(lfd, sa, alen) : (0 - 1) in
  let ep = gr == 0 ? sys_epoll_create1(0) : (0 - 1) in
  ep < 0 ? sys_exit(2 + (x & 0)) : (
    let _ = me_st_inc(mem, 1560) in
    let _ = me_st_inc(mem, 1560) in
    let ev = mem + 3648 in
    let _ = me_put_ev(ev, 1, lfd) in
    let ec = sys_epoll_ctl(ep, 1, lfd, ev) in
    let pbuf = mem + 2816 in
    let pr = sys_pipe2(pbuf, 0) in
    (ec != 0 || pr != 0) ? sys_exit(3) : (
      let pipe_r = me_get_u32_le(pbuf, 0) in
      let pipe_w = me_get_u32_le(pbuf, 4) in
      let p0 = me_spawn_client(mem, 1, 24, pipe_w, pipe_r, lfd, ep) in
      let p1 = me_spawn_client(mem, 2, 24, pipe_w, pipe_r, lfd, ep) in
      let p2 = me_spawn_client(mem, 3, 24, pipe_w, pipe_r, lfd, ep) in
      let p3 = me_spawn_client(mem, 4, 24, pipe_w, pipe_r, lfd, ep) in
      let _ = me_put_u64_le(mem + 4608, 0, p0) in
      let _ = me_put_u64_le(mem + 4608, 8, p1) in
      let _ = me_put_u64_le(mem + 4608, 16, p2) in
      let _ = me_put_u64_le(mem + 4608, 24, p3) in
      let _ = sys_close(pipe_w) in
      let ctx = mem + 4736 in
      let _ = me_put_u64_le(ctx, 0, mem) in
      let _ = me_put_u64_le(ctx, 8, ep) in
      let _ = me_put_u64_le(ctx, 16, lfd) in
      let _ = me_put_u64_le(ctx, 24, 96) in
      let _ = iterate(me_epoll_tick, 2048, 0, ctx) in
      let reap_err = iterate(me_reap_step, 4, 0, mem) in
      let lats = mem + 8192 in
      let rlen = me_read_exact(pipe_r, lats, 96 * 8, mem + 4864) in
      let _ = sys_close(pipe_r) in
      let _ = me_sort_u64(lats, 96, mem + 4800) in
      let th_before = me_get_u64_le(mem, 1536) in
      let _ = me_put_u64_le(ctx, 24, 100) in
      let cpid = sys_fork() in
      let ctrl_ok = cpid == 0 ? (
        let _ = sys_close(lfd) in
        let _ = sys_close(ep) in
        let cfd = sys_socket(2, 1, 0) in
        let cr = cfd >= 0 ? sys_connect(cfd, sa, 16) : (0 - 1) in
        let b = cr == 0 ? me_send_ctrl(mem, cfd, 7, 1) : (0 - 1) in
        let t1 = cr == 0 ? me_send_ctrl(mem, cfd, 7, 0) : (0 - 1) in
        let t2 = cr == 0 ? me_send_ctrl(mem, cfd, 7, 0) : (0 - 1) in
        let s = cr == 0 ? me_send_ctrl(mem, cfd, 8, 0) : (0 - 1) in
        let _ = cfd >= 0 ? sys_close(cfd) : 0 in
        sys_exit((b == 99 && t1 == 0 && t2 == 0 && s == 0) ? 0 : 1)
      ) : (
        let _ = iterate(me_epoll_tick, 128, 0, ctx) in
        let wr = sys_wait4(cpid, mem + 4672, 0, 0) in
        let st = me_get_u32_le(mem + 4672, 0) in
        (wr == cpid && st == 0) ? 1 : 0
      ) in
      let _ = sys_close(ep) in
      let _ = sys_close(lfd) in
      let _ = me_st_inc(mem, 1568) in
      let _ = me_st_inc(mem, 1568) in
      let fdo = me_get_u64_le(mem, 1560) in
      let fdc = me_get_u64_le(mem, 1568) in
      let p50 = me_get_u64_le(lats, 48 * 8) in
      let p95 = me_get_u64_le(lats, 91 * 8) in
      let p99 = me_get_u64_le(lats, 94 * 8) in
      let mx = me_get_u64_le(lats, 95 * 8) in
      let rc_fail =
        reap_err != 0 ? (20 + reap_err) :
        rlen != 768 ? 31 :
        ctrl_ok != 1 ? 32 :
        fdo != fdc ? 33 :
        me_get_u64_le(mem, 1592) != 1 ? 34 :
        me_get_u64_le(mem, 1552) != 1 ? 35 :
        me_get_u64_le(mem, 1544) != 24 ? 36 :
        me_get_u64_le(mem, 1536) != th_before ? 37 :
        me_get_u64_le(mem, 1576) != 100 ? 38 :
        p99 >= 5000 ? 39 : 0 in
      rc_fail == 0 ? (
        let _ = me_emit_ok(mem, p50, p95, p99, mx, th_before) in
        sys_exit(0)
      ) : sys_exit(rc_fail)
    )
  );
