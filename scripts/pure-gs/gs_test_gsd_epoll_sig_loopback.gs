// Live zero-libc E2E: epoll_create1/epoll_ctl/epoll_wait + rt_sigaction + loopback bind(0)/getsockname/accept
effect(mmap) fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
effect(mmap) fn wb(p:int, off:int, v:int) -> int = let r = buf_set_byte(p, off, v & 255) in r >= 0 ? p : p;
effect(mmap) fn z(p:int, i:int, n:int) -> int = i >= n ? p : wb(p, i, 0);
effect(mmap) fn sa_loop0(sa:int) -> int =
  let p = iterate(z, 16, sa, 16) in
  let p1 = wb(p, 0, 2) in
  let p2 = wb(p1, 4, 127) in
  wb(p2, 7, 1);
effect(mmap, proc)
/// Verify signal handler delivery.
fn w23_gs_test_gsd_epoll_sig_loopback_d341fb_check_sig(mem:int) -> int =
  let w1 = wb(mem, 0, 1) in
  let r1 = sys_rt_sigaction(13, w1, 0, 8) in
  r1 != 0 ? 11 :
  let w2 = wb(mem + 128, 0, 99) in
  let r2 = sys_rt_sigaction(13, 0, w2, 8) in
  r2 != 0 ? 12 :
  ub(mem + 128, 0) != 1 ? 13 :
  sys_rt_sigaction(13, 0, 0, 4) != (0 - 22) ? 14 :
  sys_rt_sigaction(9, mem, 0, 8) != (0 - 22) ? 15 : 0;
effect(mmap, net_tcp, read, write, close)
/// Verify epoll TCP loopback.
fn check_epoll_tcp(mem:int) -> int =
  let sa = sa_loop0(mem + 256) in
  let out_sa = mem + 320 in
  let len_p = mem + 384 in
  let ev_in = mem + 448 in
  let ev_out = mem + 512 in
  let msg = mem + 640 in
  let rx = mem + 704 in
  let l0 = wb(len_p, 0, 16) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 21 :
  sys_bind(srv, sa, 16) != 0 ? 22 :
  sys_getsockname(srv, out_sa, l0) != 0 ? 23 :
  (ub(out_sa, 0) != 2 || (ub(out_sa, 2) | ub(out_sa, 3)) == 0) ? 24 :
  sys_listen(srv, 4) != 0 ? 25 :
  let ep = sys_epoll_create1(0) in
  ep < 0 ? 26 :
  let e0 = wb(iterate(z, 16, ev_in, 16), 0, 1) in
  let e1 = wb(e0, 4, 77) in
  sys_epoll_ctl(ep, 1, srv, e1) != 0 ? 27 :
  let cli = sys_socket(2, 1, 0) in
  cli < 0 ? 28 :
  sys_connect(cli, out_sa, 16) != 0 ? 29 :
  let ne = sys_epoll_wait(ep, ev_out, 4, 100) in
  ne <= 0 ? 30 :
  ub(ev_out, 4) != 77 ? 31 :
  let acc = sys_accept(srv, 0, 0) in
  acc < 0 ? 32 :
  let m0 = wb(msg, 0, 71) in
  sys_write(cli, m0, 1) != 1 ? 33 :
  sys_read(acc, rx, 1) != 1 ? 34 :
  ub(rx, 0) != 71 ? 35 :
  let c0 = sys_close(acc) in
  let c1 = sys_close(cli) in
  let c2 = sys_close(srv) in
  let c3 = sys_close(ep) in
  (c0 + c1 + c2 + c3) & 0;
effect(mmap, proc, net_tcp, read, write, close, exit_group)
/// Run gsd epoll/signal loopback test.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(4096) in
  let s = w23_gs_test_gsd_epoll_sig_loopback_d341fb_check_sig(mem) in
  sys_exit(s != 0 ? s : check_epoll_tcp(mem + (argc_dummy & 0)));
