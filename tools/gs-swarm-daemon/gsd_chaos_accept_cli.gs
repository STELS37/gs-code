// tools/gs-swarm-daemon/gsd_chaos_accept_cli.gs
// Reusable zero-libc chaos-acceptance CLI gate for gsd.service.
// Contract: gsd_chaos_accept_cli <ack_ok> <replayed> <dups> <lost> <wal_bounded> <rss_bounded> <fd_delta> <p95_us> <min_sessions>
// Compile:  gs --det-compile tools/gs-swarm-daemon/gsd_chaos_accept_cli.gs <out.elf> --cli --no-isolate --regions 0 --scalars 0
// Returns:  0=PASS, bitmask(1..128) on metric failure, 255=bad argc, 254=non-digit/invalid arg.

fn gsd_chaos_accept_eval(
    ack_ok:int, replayed:int, dups:int, lost:int,
    wal_bounded:int, rss_bounded:int, fd_delta:int, p95_us:int,
    min_sessions:int
) -> int =
  ((ack_ok >= min_sessions && min_sessions > 0) ? 0 : 1)
  + ((replayed == ack_ok) ? 0 : 2)
  + ((dups == 0) ? 0 : 4)
  + ((lost == 0) ? 0 : 8)
  + ((wal_bounded == 1) ? 0 : 16)
  + ((rss_bounded == 1) ? 0 : 32)
  + ((fd_delta == 0) ? 0 : 64)
  + ((p95_us < 2000000) ? 0 : 128);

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
  argc != 10 ? 255 :
  let a = parse_u32(cli_argv_ptr(1)) in
  let b = parse_u32(cli_argv_ptr(2)) in
  let c = parse_u32(cli_argv_ptr(3)) in
  let d = parse_u32(cli_argv_ptr(4)) in
  let e = parse_u32(cli_argv_ptr(5)) in
  let f = parse_u32(cli_argv_ptr(6)) in
  let g = parse_u32(cli_argv_ptr(7)) in
  let h = parse_u32(cli_argv_ptr(8)) in
  let m = parse_u32(cli_argv_ptr(9)) in
  (a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || h < 0 || m < 0) ? 254 :
  gsd_chaos_accept_eval(a, b, c, d, e, f, g, h, m);
