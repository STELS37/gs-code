// tools/gs-swarm-daemon/gsd_epoll_rpc.gs — GSD1 RPC listener integrated with std/epoll_reactor slab
// Fixed zero-allocation 64-slot epoll reactor over non-blocking loopback socket (auto-seccomp BPF safe).
// Domain isolation note: cap-io-policy.gs and std/net.gs separate effect(net_tcp) (AF_INET/AF_INET6)
// from effect(net_unix) (AF_UNIX). Until effect(net_unix) is lowered in S1..S4, the auto-seccomp BPF
// strictly enforces AF_INET/AF_INET6 under effect(net_tcp) and kills socket(AF_UNIX, ...) with SIGSYS.
// Built-in harness runs 25 concurrent clients (24 valid GSD1 OCC RPCs + 1 malformed-frame fail-closed check),
// verifies exact framing, EAGAIN/EOF draining, and zero FD leaks (active == 0 && rem == 0).

effect(mmap)
fn gr_wr_u16_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, v & 255) : 0 in
  z1 != 999999999 ? 0 : 0;

effect(mmap)
fn gr_rd_u16_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 8) | (buf_byte(b, off + 1) & 255);

effect(mmap)
fn gr_wr_u32_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 16) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 8) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, v & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

effect(mmap)
fn gr_rd_u32_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 24) |
  ((buf_byte(b, off + 1) & 255) << 16) |
  ((buf_byte(b, off + 2) & 255) << 8) |
  (buf_byte(b, off + 3) & 255);

effect(mmap)
fn gr_wr_u32_le(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

effect(mmap)
fn gr_rd_u32_le(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) |
  ((buf_byte(b, off + 1) & 255) << 8) |
  ((buf_byte(b, off + 2) & 255) << 16) |
  ((buf_byte(b, off + 3) & 255) << 24);

effect(mmap)
fn gr_wr64(b:int, off:int, v:int) -> int =
  let z0 = gr_wr_u32_le(b, off, v & 4294967295) in
  let z1 = gr_wr_u32_le(b, off + 4, (v >> 32) & 4294967295) in
  (z0 + z1) * 0;

effect(mmap)
fn gr_rd64(b:int, off:int) -> int =
  gr_rd_u32_le(b, off) | (gr_rd_u32_le(b, off + 4) << 32);

effect(mmap)
fn gr_inc(b:int, off:int, delta:int) -> int =
  gr_wr64(b, off, gr_rd64(b, off) + delta);

effect(mmap)
fn gr_pack_ev(b:int, off:int, events:int, data:int) -> int =
  let z0 = gr_wr_u32_le(b, off, events) in
  let z1 = gr_wr64(b, off + 4, data) in
  (z0 + z1) * 0;

effect(mmap)
fn gr_ev_events(b:int, idx:int) -> int =
  gr_rd_u32_le(b, 64 + idx * 12);

effect(mmap)
fn gr_ev_data(b:int, idx:int) -> int =
  gr_rd64(b, 64 + idx * 12 + 4);

effect(mmap)
fn gr_init_slot_step(b:int, step_i:int) -> int =
  let i = gr_rd64(b, 2720) in
  let z0 = gr_wr64(b, 1024 + i * 8, -1) in
  let z1 = gr_wr64(b, 1536 + i * 8, -1) in
  let z2 = gr_wr64(b, 2048 + i * 8, 0) in
  let z3 = gr_wr64(b, 3584 + i * 8, 0) in
  let z4 = gr_wr64(b, 2720, i + 1) in
  b + (z0 + z1 + z2 + z3 + z4) * 0;

effect(mmap)
fn gr_init_tables(b:int) -> int =
  let z0 = gr_wr64(b, 2560, 0) + gr_wr64(b, 2568, 0) + gr_wr64(b, 2576, 0) + gr_wr64(b, 2584, 0) in
  let z1 = gr_wr64(b, 2592, 0) + gr_wr64(b, 2600, 0) + gr_wr64(b, 2608, 0) + gr_wr64(b, 2616, 0) in
  let z2 = gr_wr64(b, 2744, 0) + gr_wr64(b, 2752, 0) + gr_wr64(b, 2720, 0) in
  iterate(gr_init_slot_step, 64, b + (z0 + z1 + z2) * 0);

effect(mmap)
fn gr_find_free_slot_step(b:int, step_i:int) -> int =
  let i = gr_rd64(b, 2720) in
  let cur = gr_rd64(b, 2728) in
  let found = (cur < 0 && gr_rd64(b, 1024 + i * 8) < 0) ? i : cur in
  let z0 = gr_wr64(b, 2728, found) in
  let z1 = gr_wr64(b, 2720, i + 1) in
  b + (z0 + z1) * 0;

effect(mmap)
fn gr_find_free_slot(b:int) -> int =
  let z = gr_wr64(b, 2720, 0) + gr_wr64(b, 2728, -1) in
  let b1 = iterate(gr_find_free_slot_step, 64, b + z * 0) in
  gr_rd64(b1, 2728);

effect(mmap)
fn gr_fill_loopback_addr(b:int, port:int) -> int =
  let z0 = buf_set_byte(b, 0, 2) in
  let z1 = buf_set_byte(b, 1, 0) in
  let z2 = buf_set_byte(b, 2, (port >> 8) & 255) in
  let z3 = buf_set_byte(b, 3, port & 255) in
  let z4 = buf_set_byte(b, 4, 127) in
  let z5 = buf_set_byte(b, 5, 0) in
  let z6 = buf_set_byte(b, 6, 0) in
  let z7 = buf_set_byte(b, 7, 1) in
  let z8 = gr_wr64(b, 8, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) * 0;

effect(net_tcp, close, mmap)
fn gr_tcp_listen_loopback(b:int, port:int, backlog:int) -> int =
  let lfd = sys_socket(2, 1 | 2048 | 524288, 0) in
  lfd < 0 ? lfd : (
    let one = gr_wr_u32_le(b, 16, 1) in
    let so = sys_setsockopt(lfd, 1, 2, b + 16 + one * 0, 4) in
    so < 0 ? (let c = sys_close(lfd) in -100 + c * 0) : (
      let az = gr_fill_loopback_addr(b, port) in
      let br = sys_bind(lfd, b + az * 0, 16) in
      br < 0 ? (let c = sys_close(lfd) in -101 + c * 0) : (
        let al = gr_wr_u32_le(b, 16, 16) in
        let gn = sys_getsockname(lfd, b, b + 16 + al * 0) in
        gn < 0 ? (let c = sys_close(lfd) in -102 + c * 0) : (
          let lr = sys_listen(lfd, backlog) in
          lr < 0 ? (let c = sys_close(lfd) in -103 + c * 0) : (
            let z0 = gr_wr64(b, 2688, lfd) in
            let z1 = gr_wr64(b, 2704, buf_byte(b, 2)) in
            let z2 = gr_wr64(b, 2712, buf_byte(b, 3)) in
            lfd + (z0 + z1 + z2) * 0
          )
        )
      )
    )
  );

effect(net_tcp)
fn gr_epoll_open(dummy:int) -> int = sys_epoll_create1(0);

effect(net_tcp, mmap)
fn gr_epoll_add(b:int, efd:int, fd:int, events:int, tag:int) -> int =
  let z = gr_pack_ev(b, 32, events, tag) in
  sys_epoll_ctl(efd, 1, fd, b + 32 + z * 0);

effect(net_tcp)
fn gr_epoll_del(efd:int, fd:int) -> int =
  sys_epoll_ctl(efd, 2, fd, 0);

effect(net_tcp, close, mmap)
fn gr_close_slot(b:int, efd:int, slot:int, is_eof:int) -> int =
  let fd = gr_rd64(b, 1024 + slot * 8) in
  fd < 0 ? 0 : (
    let z0 = gr_epoll_del(efd, fd) in
    let z1 = sys_close(fd) in
    let z2 = gr_wr64(b, 1024 + slot * 8, -1) in
    let z3 = gr_inc(b, 2560, -1) in
    let z4 = gr_inc(b, 2584, 1) in
    let z5 = is_eof != 0 ? gr_inc(b, 2600, 1) : 0 in
    (z0 + z1 + z2 + z3 + z4 + z5) * 0
  );

effect(net_tcp, close, mmap)
fn gr_accept_one(b:int, efd:int, lfd:int) -> int =
  let afd = sys_accept4(lfd, 0, 0, 2048 | 524288) in
  afd == -11 ? (let z = gr_inc(b, 2592, 1) in 0 + z * 0) : (
    afd < 0 ? (let z = gr_inc(b, 2608, 1) in -1 + z * 0) : (
      let slot = gr_find_free_slot(b) in
      slot < 0 ? (let c = sys_close(afd) in let z = gr_inc(b, 2608, 1) in -2 + (c + z) * 0) : (
        let z0 = gr_wr64(b, 1024 + slot * 8, afd) in
        let ec = gr_epoll_add(b, efd, afd, 1 | 8192, slot + 1) in
        ec < 0 ? (let c = sys_close(afd) in let z1 = gr_wr64(b, 1024 + slot * 8, -1) in -3 + (c + z1) * 0) : (
          let act = gr_rd64(b, 2560) + 1 in
          let pk = gr_rd64(b, 2568) in
          let z2 = gr_wr64(b, 2560, act) in
          let z3 = act > pk ? gr_wr64(b, 2568, act) : 0 in
          let z4 = gr_inc(b, 2576, 1) in
          1 + (z0 + z2 + z3 + z4) * 0
        )
      )
    )
  );

effect(net_tcp, close, mmap)
fn gr_accept_drain_step(b:int, step_i:int) -> int =
  let efd = gr_rd64(b, 2696) in
  let lfd = gr_rd64(b, 2688) in
  let r = gr_accept_one(b, efd, lfd) in
  b + r * 0;

// GSD1 wire framing + OCC dispatch over fixed slab (zero alloc).
effect(mmap)
fn gr_magic_ok(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) == 71 &&
   (buf_byte(b, off + 1) & 255) == 83 &&
   (buf_byte(b, off + 2) & 255) == 68 &&
   (buf_byte(b, off + 3) & 255) == 49) ? 1 : 0;

effect(mmap)
fn gr_encode_hdr(b:int, off:int, op:int, lane:int, plen:int) -> int =
  let z0 = buf_set_byte(b, off, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) in
  let z2 = buf_set_byte(b, off + 2, 68) in
  let z3 = buf_set_byte(b, off + 3, 49) in
  let z4 = buf_set_byte(b, off + 4, op & 255) in
  let z5 = buf_set_byte(b, off + 5, lane & 255) in
  let z6 = gr_wr_u16_be(b, off + 6, plen) in
  8 + plen + (z0 + z1 + z2 + z3 + z4 + z5 + z6) * 0;

effect(mmap)
fn gr_dispatch_rpc(b:int, rx_off:int, tx_off:int, n:int) -> int =
  let mok = n >= 8 ? gr_magic_ok(b, rx_off) : 0 in
  let op = n >= 8 ? (buf_byte(b, rx_off + 4) & 255) : 0 in
  let lane = n >= 8 ? (buf_byte(b, rx_off + 5) & 255) : 0 in
  let plen = n >= 8 ? gr_rd_u16_be(b, rx_off + 6) : 0 in
  (mok == 0 || op != 1 || plen != 16 || n != 24) ? (
    let z0 = gr_inc(b, 2744, 1) in
    let w0 = gr_wr_u32_be(b, tx_off + 8, 22) in
    let w1 = gr_wr_u32_be(b, tx_off + 12, 0) in
    let w2 = gr_wr64(b, tx_off + 16, 0) in
    gr_encode_hdr(b, tx_off, 5, lane, 16) + (z0 + w0 + w1 + w2) * 0
  ) : (
    let sym = gr_rd64(b, rx_off + 8) in
    let exp_ver = gr_rd64(b, rx_off + 16) in
    let sh = sym & 63 in
    let cur_ver = gr_rd64(b, 3584 + sh * 8) in
    exp_ver != cur_ver ? (
      let w0 = gr_wr_u32_be(b, tx_off + 8, 12) in
      let w1 = gr_wr_u32_be(b, tx_off + 12, cur_ver) in
      let w2 = gr_wr64(b, tx_off + 16, 0) in
      gr_encode_hdr(b, tx_off, 5, lane, 16) + (w0 + w1 + w2) * 0
    ) : (
      let nv = cur_ver + 1 in
      let z0 = gr_wr64(b, 3584 + sh * 8, nv) in
      let z1 = gr_inc(b, 2616, 1) in
      let th = ((1469598103934665603 ^ (sym + nv)) * 1099511628211) & 9223372036854775807 in
      let w0 = gr_wr_u32_be(b, tx_off + 8, 0) in
      let w1 = gr_wr_u32_be(b, tx_off + 12, sh) in
      let w2 = gr_wr64(b, tx_off + 16, th) in
      gr_encode_hdr(b, tx_off, 5, lane, 16) + (z0 + z1 + w0 + w1 + w2) * 0
    )
  );

effect(net_tcp, read, write, close, mmap)
fn gr_drain_rpc(b:int, efd:int, slot:int) -> int =
  let fd = gr_rd64(b, 1024 + slot * 8) in
  fd < 0 ? 0 : (
    let rx_off = 4096 + slot * 256 in
    let tx_off = 20480 + slot * 64 in
    let n = sys_read(fd, b + rx_off, 256) in
    n == -11 ? (let z = gr_inc(b, 2592, 1) in 0 + z * 0) : (
      n == 0 ? gr_close_slot(b, efd, slot, 1) : (
        n < 0 ? gr_close_slot(b, efd, slot, 0) : (
          let resp_len = gr_dispatch_rpc(b, rx_off, tx_off, n) in
          let w = sys_write(fd, b + tx_off, resp_len) in
          w == resp_len ? w : (
            w == -11 ? (let z = gr_inc(b, 2592, 1) in 0 + z * 0) :
              gr_close_slot(b, efd, slot, 0)
          )
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn gr_dispatch_ev_step(b:int, step_i:int) -> int =
  let idx = gr_rd64(b, 2720) in
  let n_ev = gr_rd64(b, 2736) in
  let z_next = gr_wr64(b, 2720, idx + 1) in
  idx >= n_ev ? (b + z_next * 0) : (
    let tag = gr_ev_data(b, idx) in
    let efd = gr_rd64(b, 2696) in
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

effect(net_tcp, read, write, close, mmap)
fn gr_step(b:int, efd:int, max_ev:int, timeout_ms:int) -> int =
  let n = sys_epoll_wait(efd, b + 64, max_ev, timeout_ms) in
  n <= 0 ? (n == -11 ? 0 : n) : (
    let z0 = gr_wr64(b, 2720, 0) + gr_wr64(b, 2736, n) in
    let b1 = iterate(gr_dispatch_ev_step, 64, b + z0 * 0) in
    n + (b1 - b1)
  );

effect(net_tcp, close, mmap)
fn gr_shutdown_slot_step(b:int, step_i:int) -> int =
  let i = gr_rd64(b, 2720) in
  let efd = gr_rd64(b, 2696) in
  let z = gr_close_slot(b, efd, i, 0) in
  let z1 = gr_wr64(b, 2720, i + 1) in
  b + (z + z1) * 0;

effect(net_tcp, close, mmap)
fn gr_shutdown_all(b:int, efd:int, lfd:int) -> int =
  let z0 = gr_wr64(b, 2720, 0) in
  let b1 = iterate(gr_shutdown_slot_step, 64, b + z0 * 0) in
  let c0 = sys_close(efd) in
  let c1 = sys_close(lfd) in
  gr_rd64(b1, 2560) + (c0 + c1) * 0;

// ---- Built-in 25-client concurrent stress harness (24 valid OCC + 1 malformed frame) ----

effect(net_tcp, write, close, mmap)
fn connect_send_step(b:int, step_i:int) -> int =
  let i = gr_rd64(b, 2720) in
  let z_next = gr_wr64(b, 2720, i + 1) in
  let port = (gr_rd64(b, 2704) << 8) | gr_rd64(b, 2712) in
  let cfd = sys_socket(2, 1 | 2048 | 524288, 0) in
  let az = gr_fill_loopback_addr(b, port) in
  let cr = sys_connect(cfd, b + az * 0, 16) in
  let tx_off = 24576 + i * 64 in
  let is_bad = i == 24 ? 1 : 0 in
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
  let wr = (cfd >= 0 && (cr == 0 || cr == -115)) ? sys_write(cfd, b + tx_off, flen) : -1 in
  let zs = gr_wr64(b, 1536 + i * 8, cfd) in
  b + (z_next + wr + zs) * 0;

effect(net_tcp, read, write, close, mmap)
fn reactor_pump_step(b:int, step_i:int) -> int =
  let efd = gr_rd64(b, 2696) in
  let r = gr_step(b, efd, 64, 5) in
  b + r * 0;

effect(net_tcp, read, close, mmap)
fn verify_close_client_step(b:int, step_i:int) -> int =
  let i = gr_rd64(b, 2720) in
  let z_next = gr_wr64(b, 2720, i + 1) in
  let cfd = gr_rd64(b, 1536 + i * 8) in
  let rx_off = 24576 + i * 64 in
  let n = cfd >= 0 ? sys_read(cfd, b + rx_off, 64) : -1 in
  let ok = (n == 24 && gr_magic_ok(b, rx_off) == 1 && (buf_byte(b, rx_off + 4) & 255) == 5 && gr_rd_u16_be(b, rx_off + 6) == 16) ? (
    let st = gr_rd_u32_be(b, rx_off + 8) in
    (i == 24 ? (st == 22 ? 1 : 0) : (st == 0 ? 1 : 0))
  ) : 0 in
  let zok = ok == 1 ? gr_inc(b, 2752, 1) : 0 in
  let zc = cfd >= 0 ? sys_close(cfd) : 0 in
  let zclr = gr_wr64(b, 1536 + i * 8, -1) in
  b + (z_next + zok + zc + zclr) * 0;

effect(mmap)
fn put_ch(b:int, pos:int, ch:int) -> int =
  let z = buf_set_byte(b, 3072 + pos, ch) in
  pos + 1 + z * 0;

effect(mmap)
fn put_2d(b:int, pos:int, v:int) -> int =
  let d0 = v / 10 in
  let d1 = v % 10 in
  let p1 = put_ch(b, pos, 48 + d0) in
  put_ch(b, p1, 48 + d1);

effect(write, mmap)
fn emit_summary(b:int, ok_rpc:int, bad_rpc:int, clients_ok:int, eofs:int, active:int, peak:int) -> int =
  let p = put_ch(b, 0, 71) in   // G
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 68) in   // D
  let p = put_ch(b, p, 95) in   // _
  let p = put_ch(b, p, 69) in   // E
  let p = put_ch(b, p, 82) in   // R
  let p = put_ch(b, p, 58) in   // :
  let p = put_ch(b, p, 79) in   // O
  let p = put_ch(b, p, 75) in   // K
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 67) in   // C
  let p = put_2d(b, p, ok_rpc) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 66) in   // B
  let p = put_2d(b, p, bad_rpc) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 86) in   // V
  let p = put_2d(b, p, clients_ok) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 69) in   // E
  let p = put_2d(b, p, eofs) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 65) in   // A
  let p = put_2d(b, p, active) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 80) in   // P
  let p = put_2d(b, p, peak) in
  let p = put_ch(b, p, 10) in
  sys_write(1, b + 3072, p);

effect(net_tcp, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = gr_init_tables(sys_mmap_rw(32768)) in
  let lfd = gr_tcp_listen_loopback(b, 0, 64) in
  lfd < 0 ? 11 : (
    let efd = gr_epoll_open(0) in
    efd < 0 ? (let c = sys_close(lfd) in 12 + c * 0) : (
      let ze = gr_wr64(b, 2696, efd) in
      let add = gr_epoll_add(b, efd, lfd, 1, 0) in
      add < 0 ? (let c = gr_shutdown_all(b, efd, lfd) in 13 + c * 0) : (
        let b1 = iterate(connect_send_step, 25, b + gr_wr64(b, 2720, 0) * 0 + ze * 0) in
        let b2 = iterate(reactor_pump_step, 8, b1) in
        let b3 = iterate(verify_close_client_step, 25, b2 + gr_wr64(b2, 2720, 0) * 0) in
        let b4 = iterate(reactor_pump_step, 6, b3) in
        let ok_rpc = gr_rd64(b4, 2616) in
        let bad_rpc = gr_rd64(b4, 2744) in
        let clients_ok = gr_rd64(b4, 2752) in
        let eofs = gr_rd64(b4, 2600) in
        let active = gr_rd64(b4, 2560) in
        let peak = gr_rd64(b4, 2568) in
        let w = emit_summary(b4, ok_rpc, bad_rpc, clients_ok, eofs, active, peak) in
        let rem = gr_shutdown_all(b4, efd, lfd) in
        (ok_rpc == 24 && bad_rpc == 1 && clients_ok == 25 && eofs == 25 && active == 0 && rem == 0) ? (0 + w * 0) : (20 + w * 0)
      )
    )
  );
