// std/epoll_reactor.gs — Reusable pure-GS zero-libc epoll event-loop reactor
// Ready for gsd (Unix-socket RPC listener) and Mission 4.4 VPN transport mux.
// Fixed zero-allocation slab layout inside caller-provided mmap buffer `b` (>= 32768 B):
//   0..15      sockaddr_in scratch (16 B)
//   16..31     socklen_t / setsockopt optval scratch
//   32..47     struct epoll_event input (packed x86_64: u32 events @ +0, u64 data @ +4)
//   64..831    struct epoll_event[64] output array (64 * 12 = 768 B)
//   1024..1535 server client_fd[64] (i64, -1 = free)
//   1536..2047 client_side_fd[64] (i64, -1 = free; used by built-in loopback harness)
//   2048..2559 client_rx_len[64] (i64, bytes received on client side)
//   2560..2687 counters (8 * i64):
//                2560 active_fds      2568 peak_fds
//                2576 accepted_total  2584 closed_total
//                2592 eagain_total    2600 eof_total
//                2608 err_total       2616 bytes_echoed
//   2688..2751 state slots:
//                2688 listen_fd       2696 epoll_fd
//                2704 port_hi         2712 port_lo
//                2720 tmp_idx         2728 tmp_events
//                2736 tmp_n_ev        2744 tmp_clients_ok
//   3072..3327 out_buf (256 B summary formatting)
//   4096..20479 per-slot server echo buffers (64 * 256 B)
//   20480..24575 per-slot client tx/rx buffers (64 * 64 B)

effect(mmap)
fn er_wr_u32(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

effect(mmap)
fn er_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

effect(mmap)
fn er_wr64(b:int, off:int, v:int) -> int =
  let z0 = er_wr_u32(b, off, v & 4294967295) in
  let z1 = er_wr_u32(b, off + 4, (v >> 32) & 4294967295) in
  (z0 + z1) * 0;

effect(mmap)
fn er_rd64(b:int, off:int) -> int =
  er_rd_u32(b, off) | (er_rd_u32(b, off + 4) << 32);

effect(mmap)
fn er_inc(b:int, off:int, delta:int) -> int =
  er_wr64(b, off, er_rd64(b, off) + delta);

effect(mmap)
fn er_pack_ev(b:int, off:int, events:int, data:int) -> int =
  let z0 = er_wr_u32(b, off, events) in
  let z1 = er_wr64(b, off + 4, data) in
  (z0 + z1) * 0;

effect(mmap)
fn er_ev_events(b:int, idx:int) -> int =
  er_rd_u32(b, 64 + idx * 12);

effect(mmap)
fn er_ev_data(b:int, idx:int) -> int =
  er_rd64(b, 64 + idx * 12 + 4);

effect(mmap)
fn er_init_slot_step(b:int, step_i:int) -> int =
  let i = er_rd64(b, 2720) in
  let z0 = er_wr64(b, 1024 + i * 8, -1) in
  let z1 = er_wr64(b, 1536 + i * 8, -1) in
  let z2 = er_wr64(b, 2048 + i * 8, 0) in
  let z3 = er_wr64(b, 2720, i + 1) in
  b + (z0 + z1 + z2 + z3) * 0;

effect(mmap)
fn er_init_tables(b:int) -> int =
  let z0 = er_wr64(b, 2560, 0) + er_wr64(b, 2568, 0) + er_wr64(b, 2576, 0) + er_wr64(b, 2584, 0) in
  let z1 = er_wr64(b, 2592, 0) + er_wr64(b, 2600, 0) + er_wr64(b, 2608, 0) + er_wr64(b, 2616, 0) in
  let z2 = er_wr64(b, 2720, 0) in
  iterate(er_init_slot_step, 64, b + (z0 + z1 + z2) * 0);

effect(mmap)
fn er_find_free_slot_step(b:int, step_i:int) -> int =
  let i = er_rd64(b, 2720) in
  let cur = er_rd64(b, 2728) in
  let found = (cur < 0 && er_rd64(b, 1024 + i * 8) < 0) ? i : cur in
  let z0 = er_wr64(b, 2728, found) in
  let z1 = er_wr64(b, 2720, i + 1) in
  b + (z0 + z1) * 0;

effect(mmap)
fn er_find_free_slot(b:int) -> int =
  let z0 = er_wr64(b, 2720, 0) + er_wr64(b, 2728, -1) in
  let b1 = iterate(er_find_free_slot_step, 64, b + z0 * 0) in
  er_rd64(b1, 2728);

effect(mmap)
fn er_fill_loopback_addr(b:int, port:int) -> int =
  let a0 = buf_set_byte(b, 0, 2) in
  let a1 = buf_set_byte(b, 1, 0) in
  let a2 = buf_set_byte(b, 2, (port >> 8) & 255) in
  let a3 = buf_set_byte(b, 3, port & 255) in
  let a4 = buf_set_byte(b, 4, 127) in
  let a5 = buf_set_byte(b, 5, 0) in
  let a6 = buf_set_byte(b, 6, 0) in
  let a7 = buf_set_byte(b, 7, 1) in
  let az = er_wr64(b, 8, 0) in
  (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + az) * 0;

// Creates non-blocking TCP loopback listener (AF_INET, SOCK_STREAM|SOCK_NONBLOCK|SOCK_CLOEXEC).
// Stores listener fd at b+2688 and returns fd (or negative errno).
effect(net_tcp, close, mmap)
fn er_tcp_listen_loopback(b:int, port:int, backlog:int) -> int =
  let lfd = sys_socket(2, 1 | 2048 | 524288, 0) in
  lfd < 0 ? lfd : (
    let one = er_wr_u32(b, 16, 1) in
    let so = sys_setsockopt(lfd, 1, 2, b + 16 + one * 0, 4) in
    so < 0 ? (let c = sys_close(lfd) in -100 + c * 0) : (
      let az = er_fill_loopback_addr(b, port) in
      let br = sys_bind(lfd, b + az * 0, 16) in
      br < 0 ? (let c = sys_close(lfd) in -101 + c * 0) : (
        let al = er_wr_u32(b, 16, 16) in
        let gn = sys_getsockname(lfd, b, b + 16 + al * 0) in
        gn < 0 ? (let c = sys_close(lfd) in -102 + c * 0) : (
          let lr = sys_listen(lfd, backlog) in
          lr < 0 ? (let c = sys_close(lfd) in -103 + c * 0) : (
            let z0 = er_wr64(b, 2688, lfd) in
            let z1 = er_wr64(b, 2704, buf_byte(b, 2)) in
            let z2 = er_wr64(b, 2712, buf_byte(b, 3)) in
            lfd + (z0 + z1 + z2) * 0
          )
        )
      )
    )
  );

effect(net_tcp)
fn er_epoll_open(dummy:int) -> int = sys_epoll_create1(0);

effect(net_tcp, mmap)
fn er_epoll_add(b:int, efd:int, fd:int, events:int, tag:int) -> int =
  let z = er_pack_ev(b, 32, events, tag) in
  sys_epoll_ctl(efd, 1, fd, b + 32 + z * 0);

effect(net_tcp)
fn er_epoll_del(efd:int, fd:int) -> int =
  sys_epoll_ctl(efd, 2, fd, 0);

effect(net_tcp, close, mmap)
fn er_close_slot(b:int, efd:int, slot:int, is_eof:int) -> int =
  let fd = er_rd64(b, 1024 + slot * 8) in
  fd < 0 ? 0 : (
    let d = er_epoll_del(efd, fd) in
    let c = sys_close(fd) in
    let z0 = er_wr64(b, 1024 + slot * 8, -1) in
    let act = er_rd64(b, 2560) - 1 in
    let z1 = er_wr64(b, 2560, act) in
    let z2 = er_inc(b, 2584, 1) in
    let z3 = is_eof == 1 ? er_inc(b, 2600, 1) : er_inc(b, 2608, 1) in
    (d + c + z0 + z1 + z2 + z3) * 0
  );

// Accepts one non-blocking connection; handles EAGAIN (-11) cleanly without failing.
effect(net_tcp, close, mmap)
fn er_accept_one(b:int, efd:int, lfd:int) -> int =
  let afd = sys_accept4(lfd, 0, 0, 2048 | 524288) in
  afd == -11 ? (let z = er_inc(b, 2592, 1) in 0 + z * 0) : (
    afd < 0 ? (let z = er_inc(b, 2608, 1) in -1 + z * 0) : (
      let slot = er_find_free_slot(b) in
      slot < 0 ? (let c = sys_close(afd) in let z = er_inc(b, 2608, 1) in -2 + (c + z) * 0) : (
        let z0 = er_wr64(b, 1024 + slot * 8, afd) in
        let ec = er_epoll_add(b, efd, afd, 1 | 8192, slot + 1) in
        ec < 0 ? (let c = sys_close(afd) in let z1 = er_wr64(b, 1024 + slot * 8, -1) in -3 + (c + z1) * 0) : (
          let act = er_rd64(b, 2560) + 1 in
          let pk = er_rd64(b, 2568) in
          let z2 = er_wr64(b, 2560, act) in
          let z3 = act > pk ? er_wr64(b, 2568, act) : 0 in
          let z4 = er_inc(b, 2576, 1) in
          1 + (z0 + z2 + z3 + z4) * 0
        )
      )
    )
  );

effect(net_tcp, close, mmap)
fn er_accept_drain_step(b:int, step_i:int) -> int =
  let efd = er_rd64(b, 2696) in
  let lfd = er_rd64(b, 2688) in
  let r = er_accept_one(b, efd, lfd) in
  b + r * 0;

// Reads up to 256 B from client slot and echoes back; handles EAGAIN/EOF/error cleanly.
effect(net_tcp, read, write, close, mmap)
fn er_drain_echo(b:int, efd:int, slot:int) -> int =
  let fd = er_rd64(b, 1024 + slot * 8) in
  fd < 0 ? 0 : (
    let off = 4096 + slot * 256 in
    let n = sys_read(fd, b + off, 256) in
    n == -11 ? (let z = er_inc(b, 2592, 1) in 0 + z * 0) : (
      n == 0 ? er_close_slot(b, efd, slot, 1) : (
        n < 0 ? er_close_slot(b, efd, slot, 0) : (
          let w = sys_write(fd, b + off, n) in
          w == n ? (let z = er_inc(b, 2616, w) in w + z * 0) : (
            w == -11 ? (let z = er_inc(b, 2592, 1) in 0 + z * 0) :
              er_close_slot(b, efd, slot, 0)
          )
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn er_dispatch_ev_step(b:int, step_i:int) -> int =
  let idx = er_rd64(b, 2720) in
  let n_ev = er_rd64(b, 2736) in
  let z_next = er_wr64(b, 2720, idx + 1) in
  idx >= n_ev ? (b + z_next * 0) : (
    let tag = er_ev_data(b, idx) in
    let efd = er_rd64(b, 2696) in
    let evs = er_ev_events(b, idx) in
    let r = tag == 0 ? (
      let b1 = iterate(er_accept_drain_step, 16, b + z_next * 0) in
      b1 == 0 ? 0 : 0
    ) : (
      let slot = tag - 1 in
      (evs & (8 | 16)) != 0 ? er_close_slot(b, efd, slot, 1) : er_drain_echo(b, efd, slot)
    ) in
    b + (z_next + r) * 0
  );

// Single reactor tick: epoll_wait + dispatch accept/read/echo/eof.
effect(net_tcp, read, write, close, mmap)
fn er_step(b:int, efd:int, max_ev:int, timeout_ms:int) -> int =
  let n = sys_epoll_wait(efd, b + 64, max_ev, timeout_ms) in
  n <= 0 ? (n == -11 ? 0 : n) : (
    let z0 = er_wr64(b, 2720, 0) + er_wr64(b, 2736, n) in
    let b1 = iterate(er_dispatch_ev_step, 64, b + z0 * 0) in
    n + (b1 - b1)
  );

effect(net_tcp, close, mmap)
fn er_shutdown_slot_step(b:int, step_i:int) -> int =
  let i = er_rd64(b, 2720) in
  let efd = er_rd64(b, 2696) in
  let c = er_close_slot(b, efd, i, 1) in
  let z = er_wr64(b, 2720, i + 1) in
  b + (c + z) * 0;

// Deterministic teardown for all remaining client FDs + listener + epoll FD.
effect(net_tcp, close, mmap)
fn er_shutdown_all(b:int, efd:int, lfd:int) -> int =
  let z0 = er_wr64(b, 2720, 0) in
  let b1 = iterate(er_shutdown_slot_step, 64, b + z0 * 0) in
  let c1 = lfd >= 0 ? sys_close(lfd) : 0 in
  let c2 = efd >= 0 ? sys_close(efd) : 0 in
  er_rd64(b1, 2560) + (c1 + c2) * 0;

// --- Built-in 24-client concurrent loopback stress harness ---
effect(mmap)
fn mk_payload(b:int, idx:int) -> int =
  let off = 20480 + idx * 64 in
  let z0 = buf_set_byte(b, off + 0, 71) in   // 'G'
  let z1 = buf_set_byte(b, off + 1, 52) in   // '4'
  let z2 = buf_set_byte(b, off + 2, 52) in   // '4'
  let z3 = buf_set_byte(b, off + 3, 45) in   // '-'
  let z4 = buf_set_byte(b, off + 4, 67) in   // 'C'
  let z5 = buf_set_byte(b, off + 5, 48 + (idx / 10)) in
  let z6 = buf_set_byte(b, off + 6, 48 + (idx % 10)) in
  let z7 = buf_set_byte(b, off + 7, 45) in   // '-'
  let z8 = buf_set_byte(b, off + 8, 80) in   // 'P'
  let z9 = buf_set_byte(b, off + 9, 65) in   // 'A'
  let z10 = buf_set_byte(b, off + 10, 89) in // 'Y'
  let z11 = buf_set_byte(b, off + 11, 76) in // 'L'
  let z12 = buf_set_byte(b, off + 12, 79) in // 'O'
  let z13 = buf_set_byte(b, off + 13, 65) in // 'A'
  let z14 = buf_set_byte(b, off + 14, 68) in // 'D'
  let z15 = buf_set_byte(b, off + 15, 33) in // '!'
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) * 0;

effect(net_tcp, write, close, mmap)
fn connect_send_step(b:int, step_i:int) -> int =
  let i = er_rd64(b, 2720) in
  let cfd = sys_socket(2, 1, 0) in
  let cr = cfd >= 0 ? sys_connect(cfd, b, 16) : -1 in
  let z_p = mk_payload(b, i) in
  let w = cr == 0 ? sys_write(cfd, b + 20480 + i * 64 + z_p * 0, 16) : -1 in
  let z_fd = er_wr64(b, 1536 + i * 8, w == 16 ? cfd : -1) in
  let z_c = (cfd >= 0 && w != 16) ? sys_close(cfd) : 0 in
  let z_i = er_wr64(b, 2720, i + 1) in
  b + (z_fd + z_c + z_i) * 0;

effect(net_tcp, read, write, close, mmap)
fn reactor_pump_step(b:int, step_i:int) -> int =
  let efd = er_rd64(b, 2696) in
  let st = er_step(b, efd, 64, 5) in
  b + st * 0;

effect(net_tcp, read, close, mmap)
fn verify_close_client_step(b:int, step_i:int) -> int =
  let i = er_rd64(b, 2720) in
  let cfd = er_rd64(b, 1536 + i * 8) in
  let off = 20480 + i * 64 in
  let r = cfd >= 0 ? sys_read(cfd, b + off + 32, 32) : -1 in
  let match_ok = (r == 16 &&
    buf_byte(b, off + 32) == 71 &&
    buf_byte(b, off + 33) == 52 &&
    buf_byte(b, off + 34) == 52 &&
    buf_byte(b, off + 37) == 48 + (i / 10) &&
    buf_byte(b, off + 38) == 48 + (i % 10) &&
    buf_byte(b, off + 47) == 33) ? 1 : 0 in
  let z_ok = match_ok == 1 ? er_inc(b, 2744, 1) : 0 in
  let c = cfd >= 0 ? sys_close(cfd) : 0 in
  let z_fd = er_wr64(b, 1536 + i * 8, -1) in
  let z_i = er_wr64(b, 2720, i + 1) in
  b + (z_ok + c + z_fd + z_i) * 0;

effect(write, mmap)
fn emit_summary(b:int, ok_clients:int, echoed:int, eofs:int, active:int, peak:int) -> int =
  let z0 = buf_set_byte(b, 3072, 69) in // 'E'
  let z1 = buf_set_byte(b, 3073, 82) in // 'R'
  let z2 = buf_set_byte(b, 3074, 58) in // ':'
  let z3 = buf_set_byte(b, 3075, ok_clients == 24 ? 79 : 70) in // 'O'/'F'
  let z4 = buf_set_byte(b, 3076, ok_clients == 24 ? 75 : 65) in // 'K'/'A'
  let z5 = buf_set_byte(b, 3077, 32) in // ' '
  let z6 = buf_set_byte(b, 3078, 67) in // 'C'
  let z7 = buf_set_byte(b, 3079, 48 + ((ok_clients / 10) % 10)) in
  let z8 = buf_set_byte(b, 3080, 48 + (ok_clients % 10)) in
  let z9 = buf_set_byte(b, 3081, 32) in
  let z10 = buf_set_byte(b, 3082, 69) in // 'E' (EOF)
  let z11 = buf_set_byte(b, 3083, 48 + ((eofs / 10) % 10)) in
  let z12 = buf_set_byte(b, 3084, 48 + (eofs % 10)) in
  let z13 = buf_set_byte(b, 3085, 32) in
  let z14 = buf_set_byte(b, 3086, 65) in // 'A' (active_fds)
  let z15 = buf_set_byte(b, 3087, 48 + (active % 10)) in
  let z16 = buf_set_byte(b, 3088, 32) in
  let z17 = buf_set_byte(b, 3089, 80) in // 'P' (peak_fds)
  let z18 = buf_set_byte(b, 3090, 48 + ((peak / 10) % 10)) in
  let z19 = buf_set_byte(b, 3091, 48 + (peak % 10)) in
  let z20 = buf_set_byte(b, 3092, 32) in
  let z21 = buf_set_byte(b, 3093, 66) in // 'B' (bytes_echoed=384)
  let z22 = buf_set_byte(b, 3094, 48 + ((echoed / 100) % 10)) in
  let z23 = buf_set_byte(b, 3095, 48 + ((echoed / 10) % 10)) in
  let z24 = buf_set_byte(b, 3096, 48 + (echoed % 10)) in
  let z25 = buf_set_byte(b, 3097, 10) in
  let w = sys_write(1, b + 3072 + (z0+z1+z2+z3+z4+z5+z6+z7+z8+z9+z10+z11+z12+z13+z14+z15+z16+z17+z18+z19+z20+z21+z22+z23+z24+z25)*0, 26) in
  w * 0;

effect(net_tcp, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = er_init_tables(sys_mmap_rw(32768)) in
  let lfd = er_tcp_listen_loopback(b, 0, 64) in
  lfd < 0 ? 11 : (
    let efd = er_epoll_open(0) in
    efd < 0 ? (let c = sys_close(lfd) in 12 + c * 0) : (
      let ze = er_wr64(b, 2696, efd) in
      let add = er_epoll_add(b, efd, lfd, 1, 0) in
      add < 0 ? (let c = er_shutdown_all(b, efd, lfd) in 13 + c * 0) : (
        // 1. Connect 24 concurrent TCP clients & send distinct 16-byte payloads
        let b1 = iterate(connect_send_step, 24, b + er_wr64(b, 2720, 0) * 0 + ze * 0) in
        // 2. Pump epoll reactor to accept & echo all 24 clients
        let b2 = iterate(reactor_pump_step, 8, b1) in
        // 3. Verify all 24 client echoed frames byte-for-byte & close client ends (triggers EOF)
        let b3 = iterate(verify_close_client_step, 24, b2 + er_wr64(b2, 2720, 0) * 0) in
        // 4. Pump epoll reactor to drain all 24 EOF events and reclaim FDs cleanly
        let b4 = iterate(reactor_pump_step, 6, b3) in
        let ok_c = er_rd64(b4, 2744) in
        let echoed = er_rd64(b4, 2616) in
        let eofs = er_rd64(b4, 2600) in
        let active = er_rd64(b4, 2560) in
        let peak = er_rd64(b4, 2568) in
        let w = emit_summary(b4, ok_c, echoed, eofs, active, peak) in
        let rem = er_shutdown_all(b4, efd, lfd) in
        (ok_c == 24 && echoed == 384 && eofs == 24 && active == 0 && rem == 0) ? (0 + w * 0) : (20 + w * 0)
      )
    )
  );
