import "std/slice.gs"
// Live zero-libc E2E: rt_sigaction + loopback bind(0)/getsockname/listen/connect/poll/accept
/// Read unsigned byte from buffer at the given offset.
effect(mmap) fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// Perform wb (effect: mmap).
effect(mmap) fn wb(p:int, off:int, v:int) -> int = let r = buf_set_byte(p, off, v & 255) in r >= 0 ? p : p;
/// Perform z (effect: mmap).
effect(mmap) fn z(p:int, i:int, n:int) -> int = i >= n ? p : wb(p, i, 0);
/// Perform sa loop0 (effect: mmap).
effect(mmap) fn sa_loop0(sa:int) -> int =
  let p = iterate(z, 16, sa, 16) in
  let p1 = wb(p, 0, 2) in
  let p2 = wb(p1, 4, 127) in
  wb(p2, 7, 1);
effect(mmap, proc)
effect(mmap, net_tcp, read, write, close)
/// Verify poll TCP loopback.
fn check_tcp(mem:int) -> int =
  let sa = sa_loop0(mem + 256) in
  let out_sa = mem + 320 in
  let len_p = mem + 384 in
  let pfd = mem + 448 in
  let msg = mem + 512 in
  let rx = mem + 576 in
  let l0 = wb(len_p, 0, 16) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 21 :
  sys_bind(srv, sa, 16) != 0 ? 22 :
  sys_getsockname(srv, out_sa, l0) != 0 ? 23 :
  (ub(out_sa, 0) != 2 || (ub(out_sa, 2) | ub(out_sa, 3)) == 0) ? 24 :
  sys_listen(srv, 4) != 0 ? 25 :
  let cli = sys_socket(2, 1, 0) in
  cli < 0 ? 26 :
  sys_connect(cli, out_sa, 16) != 0 ? 27 :
  let pf0 = wb(pfd, 0, srv & 255) in
  let pf1 = wb(pf0, 1, (srv >> 8) & 255) in
  let pf2 = wb(pf1, 4, 1) in
  let pr = sys_poll(pf2, 1, 100) in
  pr <= 0 ? 28 :
  let acc = sys_accept(srv, 0, 0) in
  acc < 0 ? 29 :
  let m0 = wb(msg, 0, 71) in
  sys_write(cli, m0, 1) != 1 ? 30 :
  sys_read(acc, rx, 1) != 1 ? 31 :
  ub(rx, 0) != 71 ? 32 :
  let c0 = sys_close(acc) in
  let c1 = sys_close(cli) in
  let c2 = sys_close(srv) in
  (c0 + c1 + c2) & 0;
effect(mmap, proc, net_tcp, read, write, close, exit_group)
/// Run gsd poll/signal loopback test.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(4096) in
  let s = bslice_check_sig_pipe(mem) in
  sys_exit(s != 0 ? s : check_tcp(mem + (argc_dummy & 0)));
