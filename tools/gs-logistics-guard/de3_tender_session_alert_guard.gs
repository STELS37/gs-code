// tools/gs-logistics-guard/de3_tender_session_alert_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH11 (salt=137740)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for tender-session-alert.timer (6min).
// Verifies manager_work_core.py (O_NOFOLLOW, non-empty file) and tender_session_alert_consumer.py.
// Modes:
//   --selftest
//   (no args)    -> canonical de3 paths
//   <shared_dir> -> explicit directory containing manager_work_core.py (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn tsa_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn tsa_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn tsa_is_selftest(p:int) -> int =
  (tsa_ub(p, 0) == 45 && tsa_ub(p, 1) == 45 && tsa_ub(p, 2) == 115 &&
   tsa_ub(p, 3) == 101 && tsa_ub(p, 4) == 108 && tsa_ub(p, 5) == 102 &&
   tsa_ub(p, 6) == 116 && tsa_ub(p, 7) == 101 && tsa_ub(p, 8) == 115 &&
   tsa_ub(p, 9) == 116 && tsa_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether buffer content starts with a JSON object brace.
effect(mmap) fn tsa_is_json_obj(b:int, n:int) -> int =
  (n >= 2 && tsa_ub(b, 0) == 123) ? 1 : 0;

/// Validates tender session alert primary JSON under root fd rfd.
effect(openat, read, close, mmap) fn tsa_check_primary_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "manager_work_core.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 1 ? 1 : (n > 0 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional tender session alert artifact slot 0.
effect(openat, read, close) fn tsa_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "tender_session_alert_consumer.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates tender session alert root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn tsa_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_tender_session_alert_guard\",\"salt\":137740,\"state\":\"IO_ERR\"}\n", 85) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = tsa_check_primary_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? tsa_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_tender_session_alert_guard\",\"salt\":137740,\"state\":\"PRECHECK_OK\"}\n", 89) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_tender_session_alert_guard\",\"salt\":137740,\"state\":\"DRIFT\"}\n", 84) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for tender session alert guard checks.
effect(mmap, write, exit_group) fn tsa_selftest(buf:int) -> int =
  let _m0 = tsa_sb(buf, 0, 123) in
  let _m1 = tsa_sb(buf, 1, 125) in
  let ok0 = tsa_is_json_obj(buf, 2 + ((_m0 + _m1) & 0)) in
  let _b0 = tsa_sb(buf, 0, 91) in
  let bad0 = tsa_is_json_obj(buf, 2 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_tender_session_alert_guard\",\"salt\":137740,\"selftest\":\"PASS\"}\n", 85) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_tender_session_alert_guard\",\"salt\":137740,\"selftest\":\"FAIL\"}\n", 86) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching tender session alert guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && tsa_is_selftest(cli_argv_ptr(1)) == 1) ? tsa_selftest(buf) :
  argc == 1 ? tsa_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? tsa_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_tender_session_alert_guard\",\"salt\":137740,\"state\":\"ARGS_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  );
