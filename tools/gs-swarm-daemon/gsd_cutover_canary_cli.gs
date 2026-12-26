// tools/gs-swarm-daemon/gsd_cutover_canary_cli.gs
// Zero-libc live-cutover canary smoke verifier for gsd.service + gsd.socket.
// Contract: gsd_cutover_canary_cli <sock_act_ok> <health_ok> <rollback_us> <fd_delta> <det_ok>
// Returns:  0=PASS, bitmask(1..16) on failure, 255=bad argc, 254=invalid arg.

fn gsd_cutover_canary_eval(
    sock_act_ok:int, health_ok:int, rollback_us:int, fd_delta:int, det_ok:int
) -> int =
  ((sock_act_ok == 1) ? 0 : 1)
  + ((health_ok == 1) ? 0 : 2)
  + ((rollback_us >= 0 && rollback_us < 100000) ? 0 : 4)
  + ((fd_delta == 0) ? 0 : 8)
  + ((det_ok == 1) ? 0 : 16);

effect(mmap)
fn c_ub(p:int, i:int) -> int =
  buf_byte(p, i) & 255;

effect(mmap)
fn parse_u32_step(acc:int, i:int, p:int) -> int =
  let st = acc >> 32 in
  st != 0 ? acc :
  let b = c_ub(p, i) in
  b == 0 ? ((1 << 32) | (acc & 4294967295)) :
  (b >= 48 && b <= 57) ? (((acc & 4294967295) * 10) + (b - 48)) :
  (2 << 32);

effect(mmap)
fn parse_u32(p:int) -> int =
  p == 0 ? (0 - 1) :
  c_ub(p, 0) == 0 ? (0 - 1) :
  let r = iterate(parse_u32_step, 12, 0, p) in
  (r >> 32) == 1 ? (r & 4294967295) : (0 - 1);

effect(mmap)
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
