import "std/gsd_sock.gs"

// V35: Unified zero-libc CI entrypoint for std/gsd_sock.gs gates (replaces inline printf harnesses).
// Modes: client | loopback | burst (fails closed rc=2 on missing/unknown mode).
/// Parse the gsd socket CI gate operating mode from argument pointer p.
fn gsd_ci_mode(p:int) -> int =
  (gsd_ub(p, 0) == 99 && gsd_ub(p, 1) == 108 && gsd_ub(p, 2) == 105 && gsd_ub(p, 3) == 101 && gsd_ub(p, 4) == 110 && gsd_ub(p, 5) == 116 && gsd_ub(p, 6) == 0) ? 1 :
  (gsd_ub(p, 0) == 108 && gsd_ub(p, 1) == 111 && gsd_ub(p, 2) == 111 && gsd_ub(p, 3) == 112 && gsd_ub(p, 4) == 98 && gsd_ub(p, 5) == 97 && gsd_ub(p, 6) == 99 && gsd_ub(p, 7) == 107 && gsd_ub(p, 8) == 0) ? 2 :
  (gsd_ub(p, 0) == 98 && gsd_ub(p, 1) == 117 && gsd_ub(p, 2) == 114 && gsd_ub(p, 3) == 115 && gsd_ub(p, 4) == 116 && gsd_ub(p, 5) == 0) ? 3 : 0;

effect(mmap, net_tcp, read, write, close, clock_gettime, proc, exit_group)
/// Entry point executing the gsd socket CI gate.
fn main(a:int) -> int =
  cli_argc() != 2 ? sys_exit(2) :
  let m = gsd_ci_mode(cli_argv_ptr(1)) in
  m == 1 ? gsd_sock_client_main(a) :
  m == 2 ? gsd_sock_loopback_main(a) :
  m == 3 ? gsd_sock_burst_main(a) :
  sys_exit(2);
