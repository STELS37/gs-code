import "gsd_cli_common.gs"
// tools/gs-swarm-daemon/gsd_afunix_epoll_transport.gs — Ready-to-flip AF_UNIX + CLOCK_MONOTONIC epoll daemon transport
// Fixed zero-allocation 64-slot epoll reactor over abstract AF_UNIX socket (@gsd_afunix_wrap) with auto-seccomp BPF.
// Combines GSD1 framing/OCC dispatch, fail-closed malformed-frame reject (status=22), and in-binary CLOCK_MONOTONIC
// per-request p50/p95/p99 latency tracking over a fixed 64-slot slab ring (zero dynamic allocations).
// Built-in harness runs 30 concurrent abstract AF_UNIX clients (28 valid GSD1 OCC RPCs + 2 malformed-frame rejects),
// verifies exact framing, EAGAIN/EOF draining, monotonic latency percentiles, and zero FD leaks (active == 0 && rem == 0).

/// Writes a 16-bit integer v in big-endian byte order to buffer b at offset off.
/// Reads a 16-bit big-endian integer from buffer b at offset off.
effect(mmap) fn gr_rd_u16_be(b:int, off:int) -> int = ((buf_byte(b, off) & 255) << 8) | (buf_byte(b, off + 1) & 255);



/// Writes a 32-bit integer v in little-endian byte order to buffer b at offset off.
effect(mmap) fn gr_wr_u32_le(b:int, off:int, v:int) -> int =
  buf_set_u64(b, off, v & 4294967295) & 0;


/// Writes a 64-bit integer v in little-endian byte order to buffer b at offset off.
effect(mmap) fn gr_wr64(b:int, off:int, v:int) -> int = buf_set_u64(b, off, v) & 0;

/// Reads a 64-bit little-endian integer from buffer b at offset off.
effect(mmap) fn gr_rd64(b:int, off:int) -> int = buf_u64(b, off);

/// Adds delta to the 64-bit counter stored in buffer b at offset off.
effect(mmap) fn gr_inc(b:int, off:int, delta:int) -> int = gr_wr64(b, off, buf_u64(b, off) + delta);

/// Packs an epoll_event record (events, data) into buffer b at offset off.
effect(mmap) fn gr_pack_ev(b:int, off:int, events:int, data:int) -> int =
  let z0 = gr_wr_u32_le(b, off, events) in
  let z1 = gr_wr64(b, off + 4, data) in
  (z0 + z1) * 0;

/// Reads the events bitmask from epoll_event entry idx in buffer b.
effect(mmap) fn gr_ev_events(b:int, idx:int) -> int = gsd_c_get_u32_le(b, 64 + idx * 12);

/// Reads the 64-bit user data field from epoll_event entry idx in buffer b.
effect(mmap) fn gr_ev_data(b:int, idx:int) -> int = buf_u64(b, 64 + idx * 12 + 4);

/// Initializes one client connection slot entry during gr_init_tables.
effect(mmap) fn gr_init_slot_step(b:int, step_i:int) -> int =
  let i = buf_u64(b, 2720) in
  let z0 = gr_wr64(b, 1024 + i * 8, -1) in
  let z1 = gr_wr64(b, 1536 + i * 8, -1) in
  let z2 = gr_wr64(b, 2048 + i * 8, 0) in
  let z3 = gr_wr64(b, 3584 + i * 8, 0) in
  let z4 = gr_wr64(b, 2720, i + 1) in
  b + (z0 + z1 + z2 + z3 + z4) * 0;

/// Initializes reactor slot tables and counters in arena buffer b.
effect(mmap) fn gr_init_tables(b:int) -> int =
  let z0 = gr_wr64(b, 2560, 0) + gr_wr64(b, 2568, 0) + gr_wr64(b, 2576, 0) + gr_wr64(b, 2584, 0) in
  let z1 = gr_wr64(b, 2592, 0) + gr_wr64(b, 2600, 0) + gr_wr64(b, 2608, 0) + gr_wr64(b, 2616, 0) in
  let z2 = gr_wr64(b, 2744, 0) + gr_wr64(b, 2752, 0) + gr_wr64(b, 2720, 0) + gr_wr64(b, 28736, 0) + gr_wr64(b, 30712, 0) + gr_wr64(b, 3520, 5) + gr_wr64(b, 3528, 1000) + gr_wr64(b, 3536, 5) + gr_wr64(b, 3544, 2000) in
  iterate(gr_init_slot_step, 64, b + (z0 + z1 + z2) * 0);

/// Tests one client slot entry for availability during gr_find_free_slot.
effect(mmap) fn gr_find_free_slot_step(b:int, step_i:int) -> int =
  let i = buf_u64(b, 2720) in
  let cur = buf_u64(b, 2728) in
  let found = (cur < 0 && buf_u64(b, 1024 + i * 8) < 0) ? i : cur in
  let z0 = gr_wr64(b, 2728, found) in
  let z1 = gr_wr64(b, 2720, i + 1) in
  b + (z0 + z1) * 0;

/// Returns the index of a free client slot in buffer b, or -1 if full.
effect(mmap) fn gr_find_free_slot(b:int) -> int =
  let z = gr_wr64(b, 2720, 0) + gr_wr64(b, 2728, -1) in
  let b1 = iterate(gr_find_free_slot_step, 64, b + z * 0) in
  buf_u64(b1, 2728);

/// Populates an AF_UNIX sockaddr_un structure inside buffer b.
effect(mmap) fn gr_fill_afunix_addr(b:int) -> int =
  let z0 = buf_set_u64(b, 0, 7016437191278592001) in
  let z1 = buf_set_u64(b, 8, 8248166213321913702) in
  let z2 = buf_set_u64(b, 10, 8097879462017263982) in
  18 + (z0 + z1 + z2) * 0;

/// Reads the monotonic clock in nanoseconds and stores it in buffer b at offset off.
effect(clock_gettime, mmap) fn gr_clock_ns(b:int, off:int) -> int =
  let r = sys_clock_gettime(1, b + off) in
  let sec = buf_u64(b, off) in
  let nsec = buf_u64(b, off + 8) in
  r == 0 ? (sec * 1000000000 + nsec) : -1;

/// Records one RPC latency sample dt_ns into the ring buffer inside b.
effect(mmap) fn gr_lat_record(b:int, dt_ns:int) -> int =
  let c = buf_u64(b, 28736) in
  (c >= 0 && c < 64 && dt_ns >= 0) ? (
    let z0 = gr_wr64(b, 29696 + c * 8, dt_ns) in
    let z1 = gr_wr64(b, 28736, c + 1) in
    (z0 + z1) * 0
  ) : 0;

/// Performs one compare-and-swap step during latency sample sorting.
effect(mmap) fn gr_lat_swap_step(b:int, step_i:int) -> int =
  let j = buf_u64(b, 28752) in
  let lim = buf_u64(b, 28736) - 1 in
  let z_next = gr_wr64(b, 28752, j + 1) in
  j >= lim ? (b + z_next * 0) : (
    let a = buf_u64(b, 29696 + j * 8) in
    let c = buf_u64(b, 29696 + (j + 1) * 8) in
    let zs = a > c ? (gr_wr64(b, 29696 + j * 8, c) + gr_wr64(b, 29696 + (j + 1) * 8, a)) : 0 in
    b + (z_next + zs) * 0
  );

/// Runs one outer pass of latency sample sorting over buffer b.
effect(mmap) fn gr_lat_sort_pass(b:int, step_i:int) -> int =
  let z0 = gr_wr64(b, 28752, 0) in
  iterate(gr_lat_swap_step, 63, b + z0 * 0);

/// Sorts recorded latency samples in ascending order inside buffer b.
effect(mmap) fn gr_lat_sort(b:int) -> int =
  let c = buf_u64(b, 28736) in
  c <= 1 ? 0 : (let b1 = iterate(gr_lat_sort_pass, 64, b) in (b1 - b1));

/// Returns the requested percentile pct from sorted latency samples in b.
effect(mmap) fn gr_lat_pct(b:int, pct:int) -> int =
  let c = buf_u64(b, 28736) in
  c <= 0 ? -1 : (
    let idx = (c * pct) / 100 in
    let ci = idx >= c ? (c - 1) : (idx < 0 ? 0 : idx) in
    buf_u64(b, 29696 + ci * 8)
  );

/// Creates, binds, and listens on a non-blocking AF_UNIX stream socket.
effect(net_tcp, close, mmap) fn gr_afunix_listen(b:int, backlog:int) -> int =
  let lfd = sys_socket(1, 1 | 2048 | 524288, 0) in
  lfd < 0 ? lfd : (
    let alen = gr_fill_afunix_addr(b) in
    let br = sys_bind(lfd, b + 0, alen) in
    br < 0 ? (let c = sys_close(lfd) in -101 + c * 0) : (
      let lr = sys_listen(lfd, backlog) in
      lr < 0 ? (let c = sys_close(lfd) in -103 + c * 0) : (
        let z0 = gr_wr64(b, 2688, lfd) in
        lfd + z0 * 0
      )
    )
  );

/// Creates an epoll instance with EPOLL_CLOEXEC and the requested flags.
effect(net_tcp, mmap) fn gr_epoll_open(flags:int) -> int = sys_epoll_create1(524288 | flags);

/// Registers file descriptor fd with epoll instance efd for the given events.
effect(net_tcp, mmap) fn gr_epoll_add(b:int, efd:int, fd:int, events:int, data:int) -> int =
  let z = gr_pack_ev(b, 48, events, data) in
  sys_epoll_ctl(efd, 1, fd, b + 48 + z * 0);

/// Removes file descriptor fd from epoll instance efd.
effect(net_tcp, mmap) fn gr_epoll_del(efd:int, fd:int) -> int = sys_epoll_ctl(efd, 2, fd, 0);

/// Removes a client slot from epoll, closes its fd, and updates counters.
effect(net_tcp, close, mmap) fn gr_close_slot(b:int, efd:int, slot:int, is_eof:int) -> int =
  let fd = buf_u64(b, 1024 + slot * 8) in
  fd < 0 ? 0 : (
    let z0 = gr_epoll_del(efd, fd) in
    let z1 = sys_close(fd) in
    let z2 = gr_wr64(b, 1024 + slot * 8, -1) in
    let z3 = gr_inc(b, 2560, -1) in
    let z4 = gr_inc(b, 2584, 1) in
    let z5 = is_eof != 0 ? gr_inc(b, 2600, 1) : 0 in
    (z0 + z1 + z2 + z3 + z4 + z5) * 0
  );

/// Configures socket send/receive timeouts on accepted client descriptor afd.
effect(net_tcp, mmap) fn gr_set_client_to(afd:int, tv:int) -> int =
  let u0 = buf_set_u64(tv, 0, 5) in
  let u1 = buf_set_u64(tv, 8, 0) in
  let s1 = sys_setsockopt(afd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let s2 = sys_setsockopt(afd, 1, 21, tv + (s1 & 0), 16) in
  (s1 + s2) & 0;

/// Accepts one pending AF_UNIX client and registers it in an available slot.
effect(net_tcp, close, mmap) fn gr_accept_one(b:int, efd:int, lfd:int) -> int =
  let afd = sys_accept4(lfd, 0, 0, 2048 | 524288) in
  afd == -11 ? (let z = gr_inc(b, 2592, 1) in 0 + z * 0) : (
    afd < 0 ? (let z = gr_inc(b, 2608, 1) in -1 + z * 0) : (
      let slot = gr_find_free_slot(b) in
      slot < 0 ? (let c = sys_close(afd) in let z = gr_inc(b, 2608, 1) in -2 + (c + z) * 0) : (
        let _to = gr_set_client_to(afd, b + 2800) in
        let z0 = gr_wr64(b, 1024 + slot * 8, afd + (_to & 0)) in
        let ec = gr_epoll_add(b, efd, afd, 1 | 8192, slot + 1) in
        ec < 0 ? (let c = sys_close(afd) in let z1 = gr_wr64(b, 1024 + slot * 8, -1) in -3 + (c + z1) * 0) : (
          let act = buf_u64(b, 2560) + 1 in
          let pk = buf_u64(b, 2568) in
          let z2 = gr_wr64(b, 2560, act) in
          let z3 = act > pk ? gr_wr64(b, 2568, act) : 0 in
          let z4 = gr_inc(b, 2576, 1) in
          1 + (z0 + z2 + z3 + z4) * 0
        )
      )
    )
  );

/// Drains one pending accept iteration from the listening socket.
effect(net_tcp, close, mmap) fn gr_accept_drain_step(b:int, step_i:int) -> int =
  let efd = buf_u64(b, 2696) in
  let lfd = buf_u64(b, 2688) in
  let r = gr_accept_one(b, efd, lfd) in
  b + r * 0;

// GSD1 wire framing + OCC dispatch over fixed slab (zero alloc).
/// Checks whether the RPC frame header magic bytes at offset off in b are valid.
effect(mmap) fn gr_magic_ok(b:int, off:int) -> int =
  (buf_u64(b, off) & 4294967295) == 826561351 ? 1 : 0;

/// Encodes an RPC frame header (magic, op, lane, plen) into buffer b at offset off.
effect(mmap) fn gr_encode_hdr(b:int, off:int, op:int, lane:int, plen:int) -> int =
  let z0 = buf_set_u64(b, off, 826561351 | ((op & 255) << 32) | ((lane & 255) << 40)) & 0 in
  let z6 = gsd_c_wr_u16_be(b, off + 6, plen) in
  8 + plen + z0 + z6 * 0;

/// Dispatches a decoded RPC request from rx_off and writes its response to tx_off.
effect(mmap) fn gr_dispatch_rpc(b:int, rx_off:int, tx_off:int, n:int) -> int =
  let mok = n >= 8 ? gr_magic_ok(b, rx_off) : 0 in
  let op = n >= 8 ? (buf_byte(b, rx_off + 4) & 255) : 0 in
  let lane = n >= 8 ? (buf_byte(b, rx_off + 5) & 255) : 0 in
  let plen = n >= 8 ? gr_rd_u16_be(b, rx_off + 6) : 0 in
  (mok == 0 || op != 1 || plen != 16 || n != 24) ? (
    let z0 = gr_inc(b, 2744, 1) in
    let w0 = gsd_c_put_u32_be(b, tx_off + 8, 22) in
    let w1 = gsd_c_put_u32_be(b, tx_off + 12, 0) in
    let w2 = gr_wr64(b, tx_off + 16, 0) in
    gr_encode_hdr(b, tx_off, 5, lane, 16) + (z0 + w0 + w1 + w2) * 0
  ) : (
    let sym = buf_u64(b, rx_off + 8) in
    let exp_ver = buf_u64(b, rx_off + 16) in
    let sh = sym & 63 in
    let cur_ver = buf_u64(b, 3584 + sh * 8) in
    let fl_rc = gsd_c_fence_lease_ok(buf_u64(b, 3536), buf_u64(b, 3520), buf_u64(b, 3544), buf_u64(b, 3528)) in
    fl_rc != 0 ? (
      let z0 = gr_inc(b, 2744, 1) in
      let w0 = gsd_c_put_u32_be(b, tx_off + 8, fl_rc) in
      let w1 = gsd_c_put_u32_be(b, tx_off + 12, cur_ver) in
      let w2 = gr_wr64(b, tx_off + 16, 0) in
      gr_encode_hdr(b, tx_off, 5, lane, 16) + (z0 + w0 + w1 + w2) * 0
    ) :
    exp_ver != cur_ver ? (
      let w0 = gsd_c_put_u32_be(b, tx_off + 8, 12) in
      let w1 = gsd_c_put_u32_be(b, tx_off + 12, cur_ver) in
      let w2 = gr_wr64(b, tx_off + 16, 0) in
      gr_encode_hdr(b, tx_off, 5, lane, 16) + (w0 + w1 + w2) * 0
    ) : (
      let nv = cur_ver + 1 in
      let z0 = gr_wr64(b, 3584 + sh * 8, nv) in
      let z1 = gr_inc(b, 2616, 1) in
      let th = ((1469598103934665603 ^ (sym + nv)) * 1099511628211) & 9223372036854775807 in
      let w0 = gsd_c_put_u32_be(b, tx_off + 8, 0) in
      let w1 = gsd_c_put_u32_be(b, tx_off + 12, sh) in
      let w2 = gr_wr64(b, tx_off + 16, th) in
      gr_encode_hdr(b, tx_off, 5, lane, 16) + (z0 + z1 + w0 + w1 + w2) * 0
    )
  );

/// Reads, dispatches, and replies to pending RPC frames on client slot.
effect(net_tcp, clock_gettime, read, write, close, mmap) fn gr_drain_rpc(b:int, efd:int, slot:int) -> int =
  let fd = buf_u64(b, 1024 + slot * 8) in
  fd < 0 ? 0 : (
    let rx_off = 4096 + slot * 256 in
    let tx_off = 20480 + slot * 64 in
    let n = sys_read(fd, b + rx_off, 256) in
    n == -11 ? (let z = gr_inc(b, 2592, 1) in 0 + z * 0) : (
      n == 0 ? gr_close_slot(b, efd, slot, 1) : (
        n < 0 ? gr_close_slot(b, efd, slot, 0) : (
          let t0 = gr_clock_ns(b, 28672) in
          let resp_len = gr_dispatch_rpc(b, rx_off, tx_off, n) in
          let w = sys_write(fd, b + tx_off, resp_len) in
          let t1 = gr_clock_ns(b, 28688) in
          let zlat = (t0 >= 0 && t1 >= t0) ? gr_lat_record(b, t1 - t0) : 0 in
          w == resp_len ? (w + zlat * 0) : (
            w == -11 ? (let z = gr_inc(b, 2592, 1) in 0 + (z + zlat) * 0) :
              (gr_close_slot(b, efd, slot, 0) + zlat * 0)
          )
        )
      )
    )
  );

/// Handles one ready epoll event entry during gr_step.
effect(net_tcp, clock_gettime, read, write, close, mmap) fn gr_dispatch_ev_step(b:int, step_i:int) -> int =
  let idx = buf_u64(b, 2720) in
  let n_ev = buf_u64(b, 2736) in
  let z_next = gr_wr64(b, 2720, idx + 1) in
  idx >= n_ev ? (b + z_next * 0) : (
    let tag = gr_ev_data(b, idx) in
    let efd = buf_u64(b, 2696) in
    let evs = gr_ev_events(b, idx) in
    let r = tag == 0 ? (
      let b1 = iterate(gr_accept_drain_step, 32, b + z_next * 0) in
      b1 == 0 ? 0 : 0
    ) : (
      let slot = tag - 1 in
      (evs & (8 | 16)) != 0 ? gr_close_slot(b, efd, slot, 1) : gr_drain_rpc(b, efd, slot)
    ) in
    b + (z_next + r) * 0
  );

/// Waits for epoll events up to timeout_ms and dispatches up to max_ev ready events.
effect(net_tcp, clock_gettime, read, write, close, mmap) fn gr_step(b:int, efd:int, max_ev:int, timeout_ms:int) -> int =
  let n = sys_epoll_wait(efd, b + 64, max_ev, timeout_ms) in
  n <= 0 ? (n == -11 ? 0 : n) : (
    let z0 = gr_wr64(b, 2720, 0) + gr_wr64(b, 2736, n) in
    let b1 = iterate(gr_dispatch_ev_step, 64, b + z0 * 0) in
    n + (b1 - b1)
  );

/// Closes one active client slot during gr_shutdown_all.
effect(net_tcp, close, mmap) fn gr_shutdown_slot_step(b:int, step_i:int) -> int =
  let i = buf_u64(b, 2720) in
  let efd = buf_u64(b, 2696) in
  let z = gr_close_slot(b, efd, i, 0) in
  let z1 = gr_wr64(b, 2720, i + 1) in
  b + (z + z1) * 0;

/// Closes all active client slots, the epoll fd, and the listening socket.
effect(net_tcp, close, mmap) fn gr_shutdown_all(b:int, efd:int, lfd:int) -> int =
  let z0 = gr_wr64(b, 2720, 0) in
  let b1 = iterate(gr_shutdown_slot_step, 64, b + z0 * 0) in
  let c0 = sys_close(efd) in
  let c1 = sys_close(lfd) in
  buf_u64(b1, 2560) + (c0 + c1) * 0;

// ---- Built-in 30-client concurrent AF_UNIX stress harness (28 valid OCC + 2 malformed frames + p50/p95/p99) ----

/// Connects a test client socket and sends one RPC request frame.
effect(net_tcp, write, close, mmap) fn connect_send_step(b:int, step_i:int) -> int =
  let i = buf_u64(b, 2720) in
  let z_next = gr_wr64(b, 2720, i + 1) in
  let cfd = sys_socket(1, 1 | 2048 | 524288, 0) in
  let alen = gr_fill_afunix_addr(b) in
  let cr = sys_connect(cfd, b, alen) in
  let tx_off = 24576 + i * 64 in
  let is_bad = (i == 28 || i == 29) ? 1 : 0 in
  let flen = is_bad == 1 ? (
    let h = gr_encode_hdr(b, tx_off, 1, 0, 8) in
    let w0 = gr_wr64(b, tx_off + 8, 999) in
    16 + (h + w0) * 0
  ) : (
    let h = gr_encode_hdr(b, tx_off, 1, i & 1, 16) in
    let w0 = gr_wr64(b, tx_off + 8, 1000 + i) in
    let w1 = gr_wr64(b, tx_off + 16, 0) in
    24 + (h + w0 + w1) * 0
  ) in
  let wr = (cfd >= 0 && (cr == 0 || cr == -115)) ? gr_write_all(b + 36000, cfd, b + tx_off, flen) : -1 in
  let zs = gr_wr64(b, 1536 + i * 8, cfd) in
  b + (z_next + wr + zs) * 0;

/// Writes one remaining byte chunk during gr_write_all.
effect(mmap, write) fn gr_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = buf_u64(wctx, 32) in
  let off = buf_u64(wctx, 24) in
  let total = buf_u64(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = buf_u64(wctx, 0) in
    let buf = buf_u64(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    (nw > 0 && nw <= total - off) ? (let u = gr_wr64(wctx, 24, off + nw) in acc + nw + (u & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let u = gr_wr64(wctx, 32, 1) in acc + (u & 0))
  );

/// Loops until all total bytes from buf are written to fd or an error occurs.
effect(mmap, write) fn gr_write_all(wctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = gr_wr64(wctx, 0, fd) + gr_wr64(wctx, 8, buf) + gr_wr64(wctx, 16, total) + gr_wr64(wctx, 24, 0) + gr_wr64(wctx, 32, 0) in
    let _n = iterate(gr_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = buf_u64(wctx, 32) in
    let off = buf_u64(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Executes one epoll reactor step while pumping self-test RPC traffic.
effect(net_tcp, clock_gettime, read, write, close, mmap) fn reactor_pump_step(b:int, step_i:int) -> int =
  let efd = buf_u64(b, 2696) in
  let r = gr_step(b, efd, 64, 5) in
  b + r * 0;

/// Reads and verifies one client RPC reply, then closes the test client fd.
effect(net_tcp, read, close, mmap) fn verify_close_client_step(b:int, step_i:int) -> int =
  let i = buf_u64(b, 2720) in
  let z_next = gr_wr64(b, 2720, i + 1) in
  let cfd = buf_u64(b, 1536 + i * 8) in
  let rx_off = 24576 + i * 64 in
  let n = cfd >= 0 ? sys_read(cfd, b + rx_off, 64) : -1 in
  let ok = (n == 24 && gr_magic_ok(b, rx_off) == 1 && (buf_byte(b, rx_off + 4) & 255) == 5 && gr_rd_u16_be(b, rx_off + 6) == 16) ? (
    let st = gsd_c_get_u32_be(b, rx_off + 8) in
    ((i == 28 || i == 29) ? (st == 22 ? 1 : 0) : (st == 0 ? 1 : 0))
  ) : 0 in
  let zok = ok == 1 ? gr_inc(b, 2752, 1) : 0 in
  let zc = cfd >= 0 ? sys_close(cfd) : 0 in
  let zclr = gr_wr64(b, 1536 + i * 8, -1) in
  b + (z_next + zok + zc + zclr) * 0;

/// Appends a single ASCII byte ch into buffer b at position pos.
effect(mmap) fn put_ch(b:int, pos:int, ch:int) -> int =
  let z = buf_set_byte(b, 3072 + pos, ch) in
  pos + 1 + z * 0;

/// Formats a two-digit decimal value v into buffer b at position pos.
effect(mmap) fn gaetw16_put_2d(b:int, pos:int, v:int) -> int =
  let d0 = v / 10 in
  let d1 = v % 10 in
  let p1 = put_ch(b, pos, 48 + d0) in
  put_ch(b, p1, 48 + d1);

/// Extracts one reversed decimal digit during u64 formatting.
effect(mmap) fn u64_rev_step(b:int, step_i:int) -> int =
  let v = buf_u64(b, 30240) in
  let n = buf_u64(b, 30248) in
  v == 0 ? b : (
    let z0 = buf_set_byte(b, 30208 + n, 48 + (v % 10)) in
    let z1 = gr_wr64(b, 30240, v / 10) in
    let z2 = gr_wr64(b, 30248, n + 1) in
    b + (z0 + z1 + z2) * 0
  );

/// Copies one reversed decimal digit forward into output buffer b.
effect(mmap) fn u64_emit_step(b:int, step_i:int) -> int =
  let n = buf_u64(b, 30248) in
  let pos = buf_u64(b, 30256) in
  n <= 0 ? b : (
    let ch = buf_byte(b, 30208 + n - 1) & 255 in
    let p1 = put_ch(b, pos, ch) in
    let z1 = gr_wr64(b, 30248, n - 1) in
    let z2 = gr_wr64(b, 30256, p1) in
    b + (z1 + z2) * 0
  );

/// Formats unsigned integer v as ASCII decimal into buffer b starting at pos.
effect(mmap) fn put_u64(b:int, pos:int, v:int) -> int =
  v <= 0 ? put_ch(b, pos, 48) : (
    let z0 = gr_wr64(b, 30240, v) + gr_wr64(b, 30248, 0) + gr_wr64(b, 30256, pos) in
    let b1 = iterate(u64_rev_step, 20, b + z0 * 0) in
    let b2 = iterate(u64_emit_step, 20, b1) in
    buf_u64(b2, 30256)
  );

// ---- Explicit opt-in flip hook (resident daemon & MCP v2) ----
// Returns 1 (AF_UNIX abstract-socket fast path) only when opt_in==1 && bootstrap_ready==1,
// 0 (AF_INET loopback safe default) when disabled, or -22 (fail-closed EINVAL) on invalid flags.
/// Selects active transport mode from opt_in and bootstrap_ready flags.
fn gr_transport_flip_mode(opt_in:int, bootstrap_ready:int) -> int =
  ((opt_in != 0 && opt_in != 1) || (bootstrap_ready != 0 && bootstrap_ready != 1)) ? -22 :
  ((opt_in == 1 && bootstrap_ready == 1) ? 1 : 0);

// ---- Bounded GST1 telemetry percentile export ring (8 x 48B @ slab 30720..31103, zero alloc) ----
/// Writes a 64-bit integer v in big-endian byte order to buffer b at offset off.
/// Reads a 64-bit big-endian integer from buffer b at offset off.
effect(mmap) fn gr_rd_u64_be(b:int, off:int) -> int = (gsd_c_get_u32_be(b, off) << 32) | gsd_c_get_u32_be(b, off + 4);

/// Encodes a telemetry frame (p50, p95, p99, mode) into buffer b.
effect(mmap) fn gr_tlm_export_push(b:int, p50:int, p95:int, p99:int, mode:int) -> int =
  let seq = buf_u64(b, 30712) + 1 in
  let zseq = gr_wr64(b, 30712, seq) in
  let off = 30720 + ((seq - 1) & 7) * 48 in
  let ok_rpc = buf_u64(b, 2616) in
  let bad_rpc = buf_u64(b, 2744) in
  let qd = buf_u64(b, 2560) in
  let pk = buf_u64(b, 2568) in
  let eofs = buf_u64(b, 2600) in
  let vok = buf_u64(b, 2752) in
  let fdh = (qd == 0 && eofs == vok) ? 1 : 0 in
  let flags = (fdh & 1) | ((mode == 1 ? 1 : 0) << 1) in
  let m0 = buf_set_u64(b, off, 1100339237703) & 0 in
  let w0 = gsd_c_wr_u16_be(b, off + 6, flags) in
  let w1 = gsd_c_put_u32_be(b, off + 8, seq) + gsd_c_put_u32_be(b, off + 12, ok_rpc) + gsd_c_put_u32_be(b, off + 16, bad_rpc) in
  let w2 = gsd_c_wr_u16_be(b, off + 20, qd) + gsd_c_wr_u16_be(b, off + 22, pk) in
  let w3 = gsd_c_wr_u64_be(b, off + 24, p50) + gsd_c_wr_u64_be(b, off + 32, p95) + gsd_c_wr_u64_be(b, off + 40, p99) in
  off + m0 + (zseq + w0 + w1 + w2 + w3) * 0;

/// Validates the encoded telemetry frame magic and integrity in buffer b at off.
effect(mmap) fn gr_tlm_verify_frame(b:int, off:int) -> int =
  let mok = ((buf_u64(b, off) & 4294967295) == 827609927) ? 1 : 0 in
  let ver = gr_rd_u16_be(b, off + 4) in
  let flags = gr_rd_u16_be(b, off + 6) in
  let seq = gsd_c_get_u32_be(b, off + 8) in
  let ok = gsd_c_get_u32_be(b, off + 12) in
  let rej = gsd_c_get_u32_be(b, off + 16) in
  let qd = gr_rd_u16_be(b, off + 20) in
  let pk = gr_rd_u16_be(b, off + 22) in
  let p50 = gr_rd_u64_be(b, off + 24) in
  let p95 = gr_rd_u64_be(b, off + 32) in
  let p99 = gr_rd_u64_be(b, off + 40) in
  (mok == 1 && ver == 1 && flags == 3 && seq == 1 && ok == 28 && rej == 2 && qd == 0 && pk == 30 && p50 >= 0 && p95 >= p50 && p99 >= p95) ? 1 : 0;

/// Formats and writes the telemetry stream record from buffer b at off to stdout.
effect(write, mmap) fn emit_tlm_stream(b:int, off:int) -> int =
  let flags = gr_rd_u16_be(b, off + 6) in
  let seq = gsd_c_get_u32_be(b, off + 8) in
  let rej = gsd_c_get_u32_be(b, off + 16) in
  let qd = gr_rd_u16_be(b, off + 20) in
  let pk = gr_rd_u16_be(b, off + 22) in
  let p50 = gr_rd_u64_be(b, off + 24) in
  let p95 = gr_rd_u64_be(b, off + 32) in
  let p99 = gr_rd_u64_be(b, off + 40) in
  let p = put_ch(b, 0, 71) in   // G
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 84) in   // T
  let p = put_ch(b, p, 49) in   // 1
  let p = put_ch(b, p, 58) in   // :
  let p = put_ch(b, p, 83) in   // S=
  let p = put_ch(b, p, 61) in
  let p = gaetw16_put_2d(b, p, seq) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 77) in   // M=
  let p = put_ch(b, p, 61) in
  let p = put_ch(b, p, 48 + ((flags >> 1) & 1)) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 81) in   // Q=
  let p = put_ch(b, p, 61) in
  let p = gaetw16_put_2d(b, p, qd) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // PK=
  let p = put_ch(b, p, 75) in
  let p = put_ch(b, p, 61) in
  let p = gaetw16_put_2d(b, p, pk) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 82) in   // R=
  let p = put_ch(b, p, 61) in
  let p = gaetw16_put_2d(b, p, rej) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 70) in   // F=
  let p = put_ch(b, p, 61) in
  let p = put_ch(b, p, 48 + (flags & 1)) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // P50=
  let p = put_ch(b, p, 53) in
  let p = put_ch(b, p, 48) in
  let p = put_ch(b, p, 61) in
  let p = put_u64(b, p, p50) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // P95=
  let p = put_ch(b, p, 57) in
  let p = put_ch(b, p, 53) in
  let p = put_ch(b, p, 61) in
  let p = put_u64(b, p, p95) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // P99=
  let p = put_ch(b, p, 57) in
  let p = put_ch(b, p, 57) in
  let p = put_ch(b, p, 61) in
  let p = put_u64(b, p, p99) in
  let p = put_ch(b, p, 10) in
  sys_write(1, b + 3072, p);

/// Formats and writes the latency percentile summary line (p50/p95/p99) to stdout.
effect(write, mmap) fn emit_summary(b:int, p50:int, p95:int, p99:int) -> int =
  let ok_rpc = buf_u64(b, 2616) in
  let bad_rpc = buf_u64(b, 2744) in
  let clients_ok = buf_u64(b, 2752) in
  let eofs = buf_u64(b, 2600) in
  let active = buf_u64(b, 2560) in
  let peak = buf_u64(b, 2568) in
  let lcnt = buf_u64(b, 28736) in
  let p = put_ch(b, 0, 71) in   // G
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 68) in   // D
  let p = put_ch(b, p, 95) in   // _
  let p = put_ch(b, p, 65) in   // A
  let p = put_ch(b, p, 70) in   // F
  let p = put_ch(b, p, 85) in   // U
  let p = put_ch(b, p, 58) in   // :
  let p = put_ch(b, p, 79) in   // O
  let p = put_ch(b, p, 75) in   // K
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 67) in   // C
  let p = gaetw16_put_2d(b, p, ok_rpc) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 66) in   // B
  let p = gaetw16_put_2d(b, p, bad_rpc) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 86) in   // V
  let p = gaetw16_put_2d(b, p, clients_ok) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 69) in   // E
  let p = gaetw16_put_2d(b, p, eofs) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 65) in   // A
  let p = gaetw16_put_2d(b, p, active) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // P
  let p = gaetw16_put_2d(b, p, peak) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 78) in   // N
  let p = gaetw16_put_2d(b, p, lcnt) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // P50=
  let p = put_ch(b, p, 53) in
  let p = put_ch(b, p, 48) in
  let p = put_ch(b, p, 61) in
  let p = put_u64(b, p, p50) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // P95=
  let p = put_ch(b, p, 57) in
  let p = put_ch(b, p, 53) in
  let p = put_ch(b, p, 61) in
  let p = put_u64(b, p, p95) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // P99=
  let p = put_ch(b, p, 57) in
  let p = put_ch(b, p, 57) in
  let p = put_ch(b, p, 61) in
  let p = put_u64(b, p, p99) in
  let p = put_ch(b, p, 10) in
  sys_write(1, b + 3072, p);

/// Installs SIG_IGN for SIGPIPE using sigaction buffer act.
effect(mmap, proc) fn gr_ignore_sigpipe(act:int) -> int =
  let z0 = gr_wr64(act, 0, 1) in let z1 = gr_wr64(act, 8, 0) in
  let z2 = gr_wr64(act, 16, 0) in let z3 = gr_wr64(act, 24, 0) in
  sys_rt_sigaction(13, act + ((z0 + z1 + z2 + z3) & 0), 0, 8) & 0;

/// Entry point running the AF_UNIX epoll transport self-test and emitting telemetry.
effect(net_tcp, proc, clock_gettime, read, write, close, mmap, exit_group) fn main(x:int) -> int =
  let b = gr_init_tables(sys_mmap_rw(36864)) in let _sp = gr_ignore_sigpipe(b + 2800) in
  let lfd = gr_afunix_listen(b, 64) in
  lfd < 0 ? 11 : (
    let efd = gr_epoll_open(0) in
    efd < 0 ? (let c = sys_close(lfd) in 12 + c * 0) : (
      let ze = gr_wr64(b, 2696, efd) in
      let add = gr_epoll_add(b, efd, lfd, 1, 0) in
      add < 0 ? (let c = gr_shutdown_all(b, efd, lfd) in 13 + c * 0) : (
        let b1 = iterate(connect_send_step, 30, b + gr_wr64(b, 2720, 0) * 0 + ze * 0) in
        let b2 = iterate(reactor_pump_step, 10, b1) in
        let b3 = iterate(verify_close_client_step, 30, b2 + gr_wr64(b2, 2720, 0) * 0) in
        let b4 = iterate(reactor_pump_step, 6, b3) in
        let zs = gr_lat_sort(b4) in
        let lcnt = buf_u64(b4, 28736) in
        let p50 = gr_lat_pct(b4, 50) in
        let p95 = gr_lat_pct(b4, 95) in
        let p99 = gr_lat_pct(b4, 99) in
        let ok_rpc = buf_u64(b4, 2616) in
        let bad_rpc = buf_u64(b4, 2744) in
        let clients_ok = buf_u64(b4, 2752) in
        let eofs = buf_u64(b4, 2600) in
        let active = buf_u64(b4, 2560) in
        let peak = buf_u64(b4, 2568) in
        let m_on = gr_transport_flip_mode(1, 1) in
        let m_off = gr_transport_flip_mode(0, 1) in
        let m_neg = gr_transport_flip_mode(2, 1) in
        let toff = gr_tlm_export_push(b4, p50, p95, p99, m_on) in
        let tok = gr_tlm_verify_frame(b4, toff) in
        let rx_t = 31000 in let tx_t = 31064 in
        let _th0 = gr_encode_hdr(b4, rx_t, 1, 0, 16) in
        let _ts0 = gr_wr64(b4, rx_t + 8, 7) in
        let _tv0 = gr_wr64(b4, rx_t + 16, buf_u64(b4, 3584 + 7 * 8)) in
        let v_before = buf_u64(b4, 3584 + 7 * 8) in
        let _sf0 = gr_wr64(b4, 3536, 4) in let _sf1 = gr_wr64(b4, 3544, 2000) in
        let _rs0 = gr_dispatch_rpc(b4, rx_t, tx_t, 24) in
        let sep_st = ((buf_byte(b4, tx_t + 8) & 255) << 24) | ((buf_byte(b4, tx_t + 9) & 255) << 16) | ((buf_byte(b4, tx_t + 10) & 255) << 8) | (buf_byte(b4, tx_t + 11) & 255) in
        let _ef0 = gr_wr64(b4, 3536, 5) in let _ef1 = gr_wr64(b4, 3544, 1000) in
        let _re0 = gr_dispatch_rpc(b4, rx_t, tx_t, 24) in
        let exp_st = ((buf_byte(b4, tx_t + 8) & 255) << 24) | ((buf_byte(b4, tx_t + 9) & 255) << 16) | ((buf_byte(b4, tx_t + 10) & 255) << 8) | (buf_byte(b4, tx_t + 11) & 255) in
        let _rt0 = gr_dispatch_rpc(b4, rx_t, tx_t, 7) in
        let trunc_st = ((buf_byte(b4, tx_t + 8) & 255) << 24) | ((buf_byte(b4, tx_t + 9) & 255) << 16) | ((buf_byte(b4, tx_t + 10) & 255) << 8) | (buf_byte(b4, tx_t + 11) & 255) in
        let _rt1 = gr_dispatch_rpc(b4, rx_t, tx_t, 23) in
        let short_st = ((buf_byte(b4, tx_t + 8) & 255) << 24) | ((buf_byte(b4, tx_t + 9) & 255) << 16) | ((buf_byte(b4, tx_t + 10) & 255) << 8) | (buf_byte(b4, tx_t + 11) & 255) in
        let v_after = buf_u64(b4, 3584 + 7 * 8) in
        let fl_ok = (sep_st == 7 && exp_st == 3 && trunc_st == 22 && short_st == 22 && v_after == v_before) ? 1 : 0 in
        let w = emit_summary(b4, p50, p95, p99) in
        let wt = emit_tlm_stream(b4, toff) in
        let rem = gr_shutdown_all(b4, efd, lfd) in
        (ok_rpc == 28 && bad_rpc == 2 && clients_ok == 30 && eofs == 30 && active == 0 && rem == 0 && lcnt == 30 && m_on == 1 && m_off == 0 && m_neg == -22 && tok == 1 && fl_ok == 1) ? (0 + (w + wt + zs) * 0) : (20 + (w + wt + zs) * 0)
      )
    )
  );
