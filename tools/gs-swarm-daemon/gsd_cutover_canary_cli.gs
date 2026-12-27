import "gsd_cli_common.gs"
// tools/gs-swarm-daemon/gsd_cutover_canary_cli.gs
// Zero-libc live-cutover canary smoke verifier for gsd.service + gsd.socket.
// Contract: gsd_cutover_canary_cli <sock_act_ok> <health_ok> <rollback_us> <fd_delta> <det_ok>
// Returns:  0=PASS, bitmask(1..16) on failure, 255=bad argc, 254=invalid arg.

/// Evaluate gsd cutover canary health and gating metrics.
fn gsd_cutover_canary_eval(
    sock_act_ok:int, health_ok:int, rollback_us:int, fd_delta:int, det_ok:int
) -> int =
  ((sock_act_ok == 1) ? 0 : 1)
  + ((health_ok == 1) ? 0 : 2)
  + ((rollback_us >= 0 && rollback_us < 100000) ? 0 : 4)
  + ((fd_delta == 0) ? 0 : 8)
  + ((det_ok == 1) ? 0 : 16);

effect(mmap)

effect(mmap)

effect(mmap)

effect(mmap)
/// Entry point for the gsd cutover canary CLI.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() + (argc_dummy & 0) in
  argc != 6 ? 255 :
  let a = parse_u32(cli_argv_ptr(1)) in
  let b = parse_u32(cli_argv_ptr(2)) in
  let c = parse_u32(cli_argv_ptr(3)) in
  let d = parse_u32(cli_argv_ptr(4)) in
  let e = parse_u32(cli_argv_ptr(5)) in
  (a < 0 || b < 0 || c < 0 || d < 0 || e < 0) ? 254 :
  gsd_cutover_canary_eval(a, b, c, d, e);
