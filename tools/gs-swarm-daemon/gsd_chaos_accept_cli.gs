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
    p_ar:int, p_dl:int, p_wr:int, p_fp:int,
    min_sessions:int, p95_limit_us:int
) -> int =
  let ack_ok = (p_ar >> 32) & 4294967295 in
  let replayed = p_ar & 4294967295 in
  let dups = (p_dl >> 32) & 4294967295 in
  let lost = p_dl & 4294967295 in
  let wal_bounded = (p_wr >> 32) & 4294967295 in
  let rss_bounded = p_wr & 4294967295 in
  let fd_delta = (p_fp >> 32) & 4294967295 in
  let p95_us = p_fp & 4294967295 in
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
    p_ar:int, p_dl:int, p_wr:int, p_fp:int, min_sessions:int
) -> int =
  gsd_chaos_accept_eval_lim(p_ar, p_dl, p_wr, p_fp, min_sessions, 2000000);

/// Strict GS-REV-P3 chaos acceptance evaluator (p95_us < 2000).
fn gsd_chaos_accept_eval_p3(
    p_ar:int, p_dl:int, p_wr:int, p_fp:int, min_sessions:int
) -> int =
  gsd_chaos_accept_eval_lim(p_ar, p_dl, p_wr, p_fp, min_sessions, 2000);

/// Check exact NUL-terminated flag "--p3".
fn cac_eq_p3(p:int) -> int =
  p == 0 ? 0 :
  (c_ub(p, 0) == 45 && c_ub(p, 1) == 45 && c_ub(p, 2) == 112 && c_ub(p, 3) == 51 && c_ub(p, 4) == 0) ? 1 : 0;

/// Check exact NUL-terminated flag "--self-test".
fn cac_eq_selftest(p:int) -> int =
  p == 0 ? 0 :
  (buf_u64(p, 0) == 8371459898096168237 && buf_u64(p, 4) == 32777976876459628) ? 1 : 0;

/// Validate argc contract: 2 (--self-test), 10 (legacy), or 11 (with --p3).
fn cac_argc_rc(argc:int) -> int =
  (argc == 2 || argc == 10 || argc == 11) ? 0 : 255;

/// Pure self-test regression guard: returns 0 if all 13 checks pass, else 1..13.
fn cac_selftest_code() -> int =
  gsd_chaos_accept_eval_p3(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((1999) & 4294967295), 100) != 0 ? 1 :
  gsd_chaos_accept_eval_p3(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((2000) & 4294967295), 100) != 128 ? 2 :
  gsd_chaos_accept_eval_p3(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((2001) & 4294967295), 100) != 128 ? 3 :
  gsd_chaos_accept_eval(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((1999999) & 4294967295), 100) != 0 ? 4 :
  gsd_chaos_accept_eval(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((2000000) & 4294967295), 100) != 128 ? 5 :
  gsd_chaos_accept_eval_p3(((99) << 32) | ((99) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((100) & 4294967295), 100) != 1 ? 6 :
  gsd_chaos_accept_eval_p3(((100) << 32) | ((99) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((100) & 4294967295), 100) != 2 ? 7 :
  gsd_chaos_accept_eval_p3(((100) << 32) | ((100) & 4294967295), ((1) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((100) & 4294967295), 100) != 4 ? 8 :
  gsd_chaos_accept_eval_p3(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((1) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((0) << 32) | ((100) & 4294967295), 100) != 8 ? 9 :
  gsd_chaos_accept_eval_p3(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((0) << 32) | ((1) & 4294967295), ((0) << 32) | ((100) & 4294967295), 100) != 16 ? 10 :
  gsd_chaos_accept_eval_p3(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((0) & 4294967295), ((0) << 32) | ((100) & 4294967295), 100) != 32 ? 11 :
  gsd_chaos_accept_eval_p3(((100) << 32) | ((100) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((1) << 32) | ((1) & 4294967295), ((1) << 32) | ((100) & 4294967295), 100) != 64 ? 12 :
  (cac_argc_rc(1) == 255 && cac_argc_rc(9) == 255 && cac_argc_rc(12) == 255) ? 0 : 13;

/// Run permanent --self-test regression guard with 3-part failure diagnostic.
effect(write) fn cac_run_selftest() -> int =
  let code = cac_selftest_code() in
  code == 0
    ? (let _w = sys_write(1, "SELFTEST_OK gsd_chaos_accept_cli p3_p95_lt=2000 legacy_p95_lt=2000000 cases=13\n", 79) in 0 + (_w & 0))
    : (let _w = sys_write(w18_s3_stderr_fd(), "WHAT: selftest failed; WHY: GS-REV-P3 SLA/legacy/argc regression guard mismatch; FIX: inspect gsd_chaos_accept_eval_lim and cac_argc_rc\n", 136) in code + (_w & 0));

/// Run numeric chaos acceptance evaluation with 3-part fail-closed diagnostics.
effect(mmap, write) fn cac_eval_args(argc:int) -> int =
  let is_p3 = argc == 11 ? 1 : 0 in
  (is_p3 == 1 && cac_eq_p3(cli_argv_ptr(10)) == 0)
    ? (let _w = sys_write(w18_s3_stderr_fd(), "WHAT: invalid mode flag; WHY: 11-arg form accepts only --p3; FIX: pass --p3 as arg 10 or omit for legacy mode\n", 110) in 255 + (_w & 0)) :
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
    ? (let _w = sys_write(w18_s3_stderr_fd(), "WHAT: invalid numeric argument; WHY: arg is empty, negative, or non-digit; FIX: pass 9 unsigned decimal u32 values\n", 115) in 254 + (_w & 0)) :
  let rc = is_p3 == 1
    ? gsd_chaos_accept_eval_p3(((a) << 32) | ((b) & 4294967295), ((c) << 32) | ((d) & 4294967295), ((e) << 32) | ((f) & 4294967295), ((g) << 32) | ((h) & 4294967295), m)
    : gsd_chaos_accept_eval(((a) << 32) | ((b) & 4294967295), ((c) << 32) | ((d) & 4294967295), ((e) << 32) | ((f) & 4294967295), ((g) << 32) | ((h) & 4294967295), m) in
  rc == 0 ? 0 :
  (is_p3 == 1 && (rc & 128) != 0)
    ? (let _w = sys_write(w18_s3_stderr_fd(), "WHAT: GS-REV-P3 chaos SLA rejected; WHY: p95_us >= 2000 (or metric bitmask failure); FIX: verify p95_us < 2000 and all chaos invariants\n", 136) in rc + (_w & 0)) :
  (let _w = sys_write(w18_s3_stderr_fd(), "WHAT: chaos SLA rejected; WHY: one or more metric checks failed (see exit bitmask 1..128); FIX: inspect ack/replay/dup/lost/wal/rss/fd/p95 inputs\n", 146) in rc + (_w & 0));


/// Return stderr fd (2) for structured error output routing.
effect(pure) fn w18_s3_stderr_fd() -> int = 2;

/// CLI entry point for gsd_chaos_accept_cli.
/// Entry point for the gsd chaos acceptance CLI.
effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() + (argc_dummy & 0) in
  argc == 2
    ? (cac_eq_selftest(cli_argv_ptr(1)) == 1
        ? cac_run_selftest()
        : (let _w = sys_write(w18_s3_stderr_fd(), "WHAT: unknown single flag; WHY: only --self-test is accepted with argc=2; FIX: run --self-test or pass 9 metric args [--p3]\n", 124) in 255 + (_w & 0))) :
  cac_argc_rc(argc) != 0
    ? (let _w = sys_write(w18_s3_stderr_fd(), "WHAT: invalid argument count; WHY: expected --self-test or 9 metric args (optional --p3); FIX: gsd_chaos_accept_cli <ack_ok> <replayed> <dups> <lost> <wal_bounded> <rss_bounded> <fd_delta> <p95_us> <min_sessions> [--p3]\n", 220) in 255 + (_w & 0)) :
  cac_eval_args(argc);
