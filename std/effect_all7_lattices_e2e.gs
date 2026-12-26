// std/effect_all7_lattices_e2e.gs — Live combined all-7-lattices seccomp-BPF E2E gate
// Exercises real syscalls across time (clock_gettime), mem (mmap), proc (pipe2+poll),
// fs_ro (openat /proc/self/stat + read), fs_rw (openat /dev/null + write), and
// net_tcp (127.0.0.1:0 loopback socket/bind/getsockname/listen/connect/accept/rw)
// under strict seccomp-BPF (--cli --isolate, len=270, exit 42 on PASS).

effect(time, fs_ro, fs_rw, net_tcp, mem, proc, net_udp)

fn a7_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn a7_wb(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in r >= 0 ? p : p;

fn a7_rd32(p:int, off:int) -> int =
  a7_ub(p, off) | (a7_ub(p, off + 1) << 8) | (a7_ub(p, off + 2) << 16) | (a7_ub(p, off + 3) << 24);

fn a7_rd64(p:int, off:int) -> int =
  (a7_rd32(p, off) & 4294967295) | ((a7_rd32(p, off + 4) & 4294967295) << 32);

fn a7_wr32(p:int, off:int, v:int) -> int =
  let a0 = a7_wb(p, off, v & 255) in
  let a1 = a7_wb(a0, off + 1, (v >> 8) & 255) in
  let a2 = a7_wb(a1, off + 2, (v >> 16) & 255) in
  a7_wb(a2, off + 3, (v >> 24) & 255);

fn a7_zero_step(p:int, i:int, n:int) -> int =
  i >= n ? p : a7_wb(p, i, 0);

// "/proc/self/stat\0"
fn a7_path_stat(p:int) -> int =
  let p0 = a7_wb(p, 0, 47) in
  let p1 = a7_wb(p0, 1, 112) in
  let p2 = a7_wb(p1, 2, 114) in
  let p3 = a7_wb(p2, 3, 111) in
  let p4 = a7_wb(p3, 4, 99) in
  let p5 = a7_wb(p4, 5, 47) in
  let p6 = a7_wb(p5, 6, 115) in
  let p7 = a7_wb(p6, 7, 101) in
  let p8 = a7_wb(p7, 8, 108) in
  let p9 = a7_wb(p8, 9, 102) in
  let p10 = a7_wb(p9, 10, 47) in
  let p11 = a7_wb(p10, 11, 115) in
  let p12 = a7_wb(p11, 12, 116) in
  let p13 = a7_wb(p12, 13, 97) in
  let p14 = a7_wb(p13, 14, 116) in
  a7_wb(p14, 15, 0);

// "/dev/null\0"
fn a7_path_null(p:int) -> int =
  let p0 = a7_wb(p, 0, 47) in
  let p1 = a7_wb(p0, 1, 100) in
  let p2 = a7_wb(p1, 2, 101) in
  let p3 = a7_wb(p2, 3, 118) in
  let p4 = a7_wb(p3, 4, 47) in
  let p5 = a7_wb(p4, 5, 110) in
  let p6 = a7_wb(p5, 6, 117) in
  let p7 = a7_wb(p6, 7, 108) in
  let p8 = a7_wb(p7, 8, 108) in
  a7_wb(p8, 9, 0);

// 127.0.0.1:0 sockaddr_in
fn a7_init_sa(sa:int) -> int =
  let z0 = iterate(a7_zero_step, 16, sa, 16) in
  let f0 = a7_wb(z0, 0, 2) in
  let a0 = a7_wb(f0, 4, 127) in
  a7_wb(a0, 7, 1);

// "PING" (4 bytes)
fn a7_write_ping(p:int) -> int =
  let a0 = a7_wb(p, 0, 80) in
  let a1 = a7_wb(a0, 1, 73) in
  let a2 = a7_wb(a1, 2, 78) in
  a7_wb(a2, 3, 71);

fn a7_is_ping(p:int) -> int =
  a7_ub(p, 0) == 80 && a7_ub(p, 1) == 73 && a7_ub(p, 2) == 78 && a7_ub(p, 3) == 71 ? 1 : 0;

fn main() -> int =
  let mem = sys_mmap_rw(8192) in
  mem == 0 ? 1 :
  let ts0 = mem + 0 in
  let pfds = mem + 64 in
  let pfd_ev = mem + 128 in
  let pmsg = mem + 192 in
  let prx = mem + 256 in
  let sp_stat = a7_path_stat(mem + 320) in
  let sp_null = a7_path_null(mem + 384) in
  let fsrx = mem + 448 in
  let sa = a7_init_sa(mem + 512) in
  let salen = mem + 576 in
  let tx = a7_write_ping(mem + 640) in
  let rx = mem + 704 in
  let t0 = sys_clock_gettime(1, ts0) in
  t0 != 0 ? 2 :
  let tsec = a7_rd64(ts0, 0) in
  let tnsec = a7_rd64(ts0, 8) in
  (tsec <= 0 && tnsec <= 0) ? 3 :
  let prc = sys_pipe2(pfds, 0) in
  prc != 0 ? 4 :
  let p_r = a7_rd32(pfds, 0) in
  let p_w = a7_rd32(pfds, 4) in
  let m0 = a7_wb(pmsg, 0, 71) in
  let pw = sys_write(p_w, m0, 1) in
  pw != 1 ? 5 :
  let pe0 = a7_wr32(pfd_ev, 0, p_r) in
  let pe1 = a7_wr32(pe0, 4, 1) in
  let pn = sys_poll(pe1, 1, 100) in
  pn < 1 ? 6 :
  let pr = sys_read(p_r, prx, 1) in
  (pr != 1 || a7_ub(prx, 0) != 71) ? 7 :
  let cp0 = sys_close(p_r) in
  let cp1 = sys_close(p_w) in
  (cp0 != 0 || cp1 != 0) ? 8 :
  let rfd = sys_openat(0 - 100, sp_stat, 0, 0) in
  rfd < 0 ? 9 :
  let rr = sys_read(rfd, fsrx, 64) in
  rr < 1 ? 10 :
  let cr = sys_close(rfd) in
  cr != 0 ? 11 :
  let wfd = sys_openat(0 - 100, sp_null, 131073, 0) in
  wfd < 0 ? 12 :
  let ww = sys_write(wfd, tx, 4) in
  ww != 4 ? 13 :
  let cw = sys_close(wfd) in
  cw != 0 ? 14 :
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 15 :
  let rb = sys_bind(srv, sa, 16) in
  rb != 0 ? 16 :
  let sl0 = a7_wb(salen, 0, 16) in
  let rg = sys_getsockname(srv, sa, sl0) in
  rg != 0 ? 17 :
  let rl = sys_listen(srv, 2) in
  rl != 0 ? 18 :
  let cli = sys_socket(2, 1, 0) in
  cli < 0 ? 19 :
  let rc = sys_connect(cli, sa, 16) in
  rc != 0 ? 20 :
  let acc = sys_accept(srv, 0, 0) in
  acc < 0 ? 21 :
  let sw = sys_write(cli, tx, 4) in
  sw != 4 ? 22 :
  let sr = sys_read(acc, rx, 4) in
  (sr != 4 || a7_is_ping(rx) != 1) ? 23 :
  let c1 = sys_close(acc) in
  let c2 = sys_close(cli) in
  let c3 = sys_close(srv) in
  (c1 != 0 || c2 != 0 || c3 != 0) ? 24 :
  42;
