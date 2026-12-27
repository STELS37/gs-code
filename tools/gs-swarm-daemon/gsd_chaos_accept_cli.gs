import "gsd_cli_common.gs"
// tools/gs-swarm-daemon/gsd_chaos_accept_cli.gs
// Reusable zero-libc chaos-acceptance CLI gate for gsd.service (GS-REV-P3).
// Contract:
//   gsd_chaos_accept_cli <ack_ok> <replayed> <dups> <lost> <wal_bounded> <rss_bounded> <fd_delta> <p95_us> <min_sessions> [--p3]
//   gsd_chaos_accept_cli --self-test
// Compile:  gs --det-compile tools/gs-swarm-daemon/gsd_chaos_accept_cli.gs <out.elf> --cli --no-isolate --regions 0 --scalars 0
// Returns:  0=PASS, bitmask(1..128) on metric/SLA failure, 255=bad argc/flag, 254=non-digit/invalid arg.

/// Evaluate chaos acceptance metrics against a given p95 microsecond limit.
fn gsd_chaos_accept_eval_lim(
    ack_ok:int, replayed:int, dups:int, lost:int,
    wal_bounded:int, rss_bounded:int, fd_delta:int, p95_us:int,
    min_sessions:int, p95_limit_us:int
) -> int =
  ((ack_ok >= min_sessions && min_sessions > 0) ? 0 : 1)
  + ((replayed == ack_ok) ? 0 : 2)
  + ((dups == 0) ? 0 : 4)
  + ((lost == 0) ? 0 : 8)
  + ((wal_bounded == 1) ? 0 : 16)
  + ((rss_bounded == 1) ? 0 : 32)
  + ((fd_delta == 0) ? 0 : 64)
  + ((p95_us < p95_limit_us) ? 0 : 128);

/// Legacy chaos acceptance evaluator (p95_us < 2000000).
fn gsd_chaos_accept_eval(
    ack_ok:int, replayed:int, dups:int, lost:int,
    wal_bounded:int, rss_bounded:int, fd_delta:int, p95_us:int,
    min_sessions:int
) -> int =
  gsd_chaos_accept_eval_lim(
    ack_ok, replayed, dups, lost,
    wal_bounded, rss_bounded, fd_delta, p95_us,
    min_sessions, 2000000
  );

/// Strict GS-REV-P3 chaos acceptance evaluator (p95_us < 2000).
fn gsd_chaos_accept_eval_p3(
    ack_ok:int, replayed:int, dups:int, lost:int,
    wal_bounded:int, rss_bounded:int, fd_delta:int, p95_us:int,
    min_sessions:int
) -> int =
  gsd_chaos_accept_eval_lim(
    ack_ok, replayed, dups, lost,
    wal_bounded, rss_bounded, fd_delta, p95_us,
    min_sessions, 2000
  );

/// Check exact NUL-terminated flag "--p3".
fn cac_eq_p3(p:int) -> int =
  p == 0 ? 0 :
  (c_ub(p, 0) == 45 && c_ub(p, 1) == 45 && c_ub(p, 2) == 112 && c_ub(p, 3) == 51 && c_ub(p, 4) == 0) ? 1 : 0;

/// Check exact NUL-terminated flag "--self-test".
fn cac_eq_selftest(p:int) -> int =
  p == 0 ? 0 :
  (c_ub(p, 0) == 45 && c_ub(p, 1) == 45 && c_ub(p, 2) == 115 && c_ub(p, 3) == 101 &&
   c_ub(p, 4) == 108 && c_ub(p, 5) == 102 && c_ub(p, 6) == 45 && c_ub(p, 7) == 116 &&
   c_ub(p, 8) == 101 && c_ub(p, 9) == 115 && c_ub(p, 10) == 116 && c_ub(p, 11) == 0) ? 1 : 0;

/// Validate argc contract: 2 (--self-test), 10 (legacy), or 11 (with --p3).
fn cac_argc_rc(argc:int) -> int =
  (argc == 2 || argc == 10 || argc == 11) ? 0 : 255;

/// Pure self-test regression guard: returns 0 if all 13 checks pass, else 1..13.
fn cac_selftest_code() -> int =
  gsd_chaos_accept_eval_p3(100, 100, 0, 0, 1, 1, 0, 1999, 100) != 0 ? 1 :
  gsd_chaos_accept_eval_p3(100, 100, 0, 0, 1, 1, 0, 2000, 100) != 128 ? 2 :
  gsd_chaos_accept_eval_p3(100, 100, 0, 0, 1, 1, 0, 2001, 100) != 128 ? 3 :
  gsd_chaos_accept_eval(100, 100, 0, 0, 1, 1, 0, 1999999, 100) != 0 ? 4 :
  gsd_chaos_accept_eval(100, 100, 0, 0, 1, 1, 0, 2000000, 100) != 128 ? 5 :
  gsd_chaos_accept_eval_p3(99, 99, 0, 0, 1, 1, 0, 100, 100) != 1 ? 6 :
  gsd_chaos_accept_eval_p3(100, 99, 0, 0, 1, 1, 0, 100, 100) != 2 ? 7 :
  gsd_chaos_accept_eval_p3(100, 100, 1, 0, 1, 1, 0, 100, 100) != 4 ? 8 :
  gsd_chaos_accept_eval_p3(100, 100, 0, 1, 1, 1, 0, 100, 100) != 8 ? 9 :
  gsd_chaos_accept_eval_p3(100, 100, 0, 0, 0, 1, 0, 100, 100) != 16 ? 10 :
  gsd_chaos_accept_eval_p3(100, 100, 0, 0, 1, 0, 0, 100, 100) != 32 ? 11 :
  gsd_chaos_accept_eval_p3(100, 100, 0, 0, 1, 1, 1, 100, 100) != 64 ? 12 :
  (cac_argc_rc(1) == 255 && cac_argc_rc(9) == 255 && cac_argc_rc(12) == 255) ? 0 : 13;

/// Run permanent --self-test regression guard with 3-part failure diagnostic.
effect(write) fn cac_run_selftest() -> int =
  let code = cac_selftest_code() in
  code == 0
    ? (let _w = sys_write(1, "SELFTEST_OK gsd_chaos_accept_cli p3_p95_lt=2000 legacy_p95_lt=2000000 cases=13\n", 79) in 0 + (_w & 0))
    : (let _w = sys_write(2, "WHAT: selftest failed; WHY: GS-REV-P3 SLA/legacy/argc regression guard mismatch; FIX: inspect gsd_chaos_accept_eval_lim and cac_argc_rc\n", 136) in code + (_w & 0));

/// Run numeric chaos acceptance evaluation with 3-part fail-closed diagnostics.
effect(mmap, write) fn cac_eval_args(argc:int) -> int =
  let is_p3 = argc == 11 ? 1 : 0 in
  (is_p3 == 1 && cac_eq_p3(cli_argv_ptr(10)) == 0)
    ? (let _w = sys_write(2, "WHAT: invalid mode flag; WHY: 11-arg form accepts only --p3; FIX: pass --p3 as arg 10 or omit for legacy mode\n", 110) in 255 + (_w & 0)) :
  let a = parse_u32(cli_argv_ptr(1)) in
  let b = parse_u32(cli_argv_ptr(2)) in
  let c = parse_u32(cli_argv_ptr(3)) in
  let d = parse_u32(cli_argv_ptr(4)) in
  let e = parse_u32(cli_argv_ptr(5)) in
  let f = parse_u32(cli_argv_ptr(6)) in
  let g = parse_u32(cli_argv_ptr(7)) in
  let h = parse_u32(cli_argv_ptr(8)) in
  let m = parse_u32(cli_argv_ptr(9)) in
  (a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || h < 0 || m < 0)
    ? (let _w = sys_write(2, "WHAT: invalid numeric argument; WHY: arg is empty, negative, or non-digit; FIX: pass 9 unsigned decimal u32 values\n", 115) in 254 + (_w & 0)) :
  let rc = is_p3 == 1
    ? gsd_chaos_accept_eval_p3(a, b, c, d, e, f, g, h, m)
    : gsd_chaos_accept_eval(a, b, c, d, e, f, g, h, m) in
  rc == 0 ? 0 :
  (is_p3 == 1 && (rc & 128) != 0)
    ? (let _w = sys_write(2, "WHAT: GS-REV-P3 chaos SLA rejected; WHY: p95_us >= 2000 (or metric bitmask failure); FIX: verify p95_us < 2000 and all chaos invariants\n", 136) in rc + (_w & 0)) :
  (let _w = sys_write(2, "WHAT: chaos SLA rejected; WHY: one or more metric checks failed (see exit bitmask 1..128); FIX: inspect ack/replay/dup/lost/wal/rss/fd/p95 inputs\n", 146) in rc + (_w & 0));

/// CLI entry point for gsd_chaos_accept_cli.
effect(mmap, write)
/// Entry point for the gsd chaos acceptance CLI.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() + (argc_dummy & 0) in
  argc == 2
    ? (cac_eq_selftest(cli_argv_ptr(1)) == 1
        ? cac_run_selftest()
        : (let _w = sys_write(2, "WHAT: unknown single flag; WHY: only --self-test is accepted with argc=2; FIX: run --self-test or pass 9 metric args [--p3]\n", 124) in 255 + (_w & 0))) :
  cac_argc_rc(argc) != 0
    ? (let _w = sys_write(2, "WHAT: invalid argument count; WHY: expected --self-test or 9 metric args (optional --p3); FIX: gsd_chaos_accept_cli <ack_ok> <replayed> <dups> <lost> <wal_bounded> <rss_bounded> <fd_delta> <p95_us> <min_sessions> [--p3]\n", 220) in 255 + (_w & 0)) :
  cac_eval_args(argc);
