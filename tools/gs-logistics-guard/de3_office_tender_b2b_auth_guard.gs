// tools/gs-logistics-guard/de3_office_tender_b2b_auth_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH11 (salt=137741)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-tender-b2b-auth@.timer (2min).
// Verifies company_registry.json (O_NOFOLLOW, JSON '{') and tender_b2b_auth_service.py.
// Modes:
//   --selftest
//   (no args)    -> canonical de3 paths
//   <shared_dir> -> explicit directory containing company_registry.json (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn tba_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn tba_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn tba_is_selftest(p:int) -> int =
  (tba_ub(p, 0) == 45 && tba_ub(p, 1) == 45 && tba_ub(p, 2) == 115 &&
   tba_ub(p, 3) == 101 && tba_ub(p, 4) == 108 && tba_ub(p, 5) == 102 &&
   tba_ub(p, 6) == 116 && tba_ub(p, 7) == 101 && tba_ub(p, 8) == 115 &&
   tba_ub(p, 9) == 116 && tba_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether buffer content starts with a JSON object brace.
effect(mmap) fn tba_is_json_obj(b:int, n:int) -> int =
  (n >= 2 && tba_ub(b, 0) == 123) ? 1 : 0;

/// Validates tender B2B auth primary JSON under root fd rfd.
effect(openat, read, close, mmap) fn tba_check_primary_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "company_registry.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 2 ? 1 : (tba_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional tender B2B auth artifact slot 0.
effect(openat, read, close) fn tba_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "tender_b2b_auth_service.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates tender B2B auth root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn tba_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_tender_b2b_auth_guard\",\"salt\":137741,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = tba_check_primary_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? tba_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_tender_b2b_auth_guard\",\"salt\":137741,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_tender_b2b_auth_guard\",\"salt\":137741,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for tender B2B auth guard checks.
effect(mmap, write, exit_group) fn tba_selftest(buf:int) -> int =
  let _m0 = tba_sb(buf, 0, 123) in
  let _m1 = tba_sb(buf, 1, 125) in
  let ok0 = tba_is_json_obj(buf, 2 + ((_m0 + _m1) & 0)) in
  let _b0 = tba_sb(buf, 0, 91) in
  let bad0 = tba_is_json_obj(buf, 2 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_tender_b2b_auth_guard\",\"salt\":137741,\"selftest\":\"PASS\"}\n", 87) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_tender_b2b_auth_guard\",\"salt\":137741,\"selftest\":\"FAIL\"}\n", 88) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching tender B2B auth guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && tba_is_selftest(cli_argv_ptr(1)) == 1) ? tba_selftest(buf) :
  argc == 1 ? tba_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? tba_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_tender_b2b_auth_guard\",\"salt\":137741,\"state\":\"ARGS_ERR\"}\n", 89) in
    sys_exit(2 + (w & 0))
  );
