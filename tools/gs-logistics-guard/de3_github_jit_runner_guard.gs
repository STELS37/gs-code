// tools/gs-logistics-guard/de3_github_jit_runner_guard.gs
// DE3-TUNNEL-AND-RUNNER-CHURN-HARDENING (salt=138100)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for github-jit-runner-myvpn-ci.service.
// Prevents 7s restart-loop churn against GitHub API when Runner.Listener is deprecated (v2.337.0).
// Modes:
//   --selftest
//   (no args)     -> canonical /opt/actions-runner/jit-myvpn-ci/bin/Runner.Listener.deps.json
//   <deps_json>   -> explicit Runner.Listener.deps.json path (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=RUNNER_DEPRECATED/DRIFT, 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn gjr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn gjr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches "--selftest".
effect(mmap) fn gjr_is_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 &&
   (buf_u64(p, 8) & 16777215) == 29811) ? 1 : 0;

/// Matches literal "Runner.Listener/" (16 bytes) at buffer b offset o.
effect(mmap) fn gjr_match_rl(b:int, o:int) -> int =
  (gjr_ub(b, o) == 82 && gjr_ub(b, o + 1) == 117 &&
   gjr_ub(b, o + 2) == 110 && gjr_ub(b, o + 3) == 110 &&
   gjr_ub(b, o + 4) == 101 && gjr_ub(b, o + 5) == 114 &&
   gjr_ub(b, o + 6) == 46 && gjr_ub(b, o + 7) == 76 &&
   gjr_ub(b, o + 8) == 105 && gjr_ub(b, o + 9) == 115 &&
   gjr_ub(b, o + 10) == 116 && gjr_ub(b, o + 11) == 101 &&
   gjr_ub(b, o + 12) == 110 && gjr_ub(b, o + 13) == 101 &&
   gjr_ub(b, o + 14) == 114 && gjr_ub(b, o + 15) == 47) ? 1 : 0;

/// Matches deprecated version "2.337.0" (7 bytes) at buffer b offset o.
effect(mmap) fn gjr_match_v2337(b:int, o:int) -> int =
  (gjr_ub(b, o) == 50 && gjr_ub(b, o + 1) == 46 &&
   gjr_ub(b, o + 2) == 51 && gjr_ub(b, o + 3) == 51 &&
   gjr_ub(b, o + 4) == 55 && gjr_ub(b, o + 5) == 46 &&
   gjr_ub(b, o + 6) == 48) ? 1 : 0;

/// Single scan step for iterate(): -1=deprecated, -2=ok, >=0=next offset.
effect(mmap) fn gjr_scan_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    gjr_match_rl(b, acc) == 1 ? (
      gjr_match_v2337(b, acc + 16) == 1 ? (0 - 1) : (0 - 2)
    ) : (acc + 1)
  );

/// Scans deps.json slice [0..n) for "Runner.Listener/": returns 0=ok, 1=deprecated, 2=missing.
effect(mmap) fn gjr_scan(b:int, n:int) -> int =
  let limit = n < 23 ? 0 : (n - 22) in
  let r = iterate(gjr_scan_step, limit, 0, b) in
  r == (0 - 2) ? 0 : (r == (0 - 1) ? 1 : 2);

/// Checks opened file descriptor for Runner.Listener version invariants.
effect(openat, read, close, mmap, write, exit_group) fn gjr_check_fd(fd:int, buf:int) -> int =
  fd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_github_jit_runner_guard\",\"salt\":138100,\"state\":\"IO_ERR\"}\n", 82) in
    sys_exit(2 + (w & 0))
  ) : (
    let n = sys_read(fd, buf, 512) in
    let _c = sys_close(fd) in
    let st = n < 23 ? 2 : gjr_scan(buf, n) in
    st == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_github_jit_runner_guard\",\"salt\":138100,\"state\":\"PRECHECK_OK\"}\n", 86) in
      sys_exit(0 + ((w + _c) & 0))
    ) : (
      st == 1 ? (
        let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_github_jit_runner_guard\",\"salt\":138100,\"state\":\"RUNNER_DEPRECATED\"}\n", 93) in
        sys_exit(1 + ((w + _c) & 0))
      ) : (
        let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_github_jit_runner_guard\",\"salt\":138100,\"state\":\"DRIFT\"}\n", 81) in
        sys_exit(1 + ((w + _c) & 0))
      )
    )
  );

/// Writes "Runner.Listener/2.33x.0" (23 bytes) into buf with digit d at offset 20.
effect(mmap) fn gjr_fill_sample(buf:int, d:int) -> int =
  let _0 = gjr_sb(buf, 0, 82) in
  let _1 = gjr_sb(buf, 1, 117) in
  let _2 = gjr_sb(buf, 2, 110) in
  let _3 = gjr_sb(buf, 3, 110) in
  let _4 = gjr_sb(buf, 4, 101) in
  let _5 = gjr_sb(buf, 5, 114) in
  let _6 = gjr_sb(buf, 6, 46) in
  let _7 = gjr_sb(buf, 7, 76) in
  let _8 = gjr_sb(buf, 8, 105) in
  let _9 = gjr_sb(buf, 9, 115) in
  let _10 = gjr_sb(buf, 10, 116) in
  let _11 = gjr_sb(buf, 11, 101) in
  let _12 = gjr_sb(buf, 12, 110) in
  let _13 = gjr_sb(buf, 13, 101) in
  let _14 = gjr_sb(buf, 14, 114) in
  let _15 = gjr_sb(buf, 15, 47) in
  let _16 = gjr_sb(buf, 16, 50) in
  let _17 = gjr_sb(buf, 17, 46) in
  let _18 = gjr_sb(buf, 18, 51) in
  let _19 = gjr_sb(buf, 19, 51) in
  let _20 = gjr_sb(buf, 20, d) in
  let _21 = gjr_sb(buf, 21, 46) in
  let _22 = gjr_sb(buf, 22, 48) in
  23 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22) & 0);

/// Runs built-in self-tests for Runner.Listener version detection.
effect(mmap, write, exit_group) fn gjr_selftest(buf:int) -> int =
  let n0 = gjr_fill_sample(buf, 55) in
  let r_dep = gjr_scan(buf, n0) in
  let n1 = gjr_fill_sample(buf, 56) in
  let r_ok = gjr_scan(buf, n1) in
  (r_dep == 1 && r_ok == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_github_jit_runner_guard\",\"salt\":138100,\"selftest\":\"PASS\"}\n", 82) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_github_jit_runner_guard\",\"salt\":138100,\"selftest\":\"FAIL\"}\n", 83) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching github-jit-runner version guard or selftest.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(4096) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && gjr_is_selftest(cli_argv_ptr(1)) == 1) ? gjr_selftest(buf) :
  argc == 1 ? gjr_check_fd(sys_openat(0 - 100, "/opt/actions-runner/jit-myvpn-ci/bin/Runner.Listener.deps.json\0", 131072, 0), buf) :
  argc == 2 ? gjr_check_fd(sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0), buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_github_jit_runner_guard\",\"salt\":138100,\"state\":\"ARGS_ERR\"}\n", 84) in
    sys_exit(2 + (w & 0))
  );
