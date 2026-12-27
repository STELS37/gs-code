// tools/gs-logistics-guard/de3_office_mail_cycle_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH9 (salt=137460)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-mail-cycle.timer (2min).
// Verifies canonical_mail_policy.json (O_NOFOLLOW, JSON '{') and mail_office_cycle.py.
// Modes:
//   --selftest
//   (no args)    -> canonical de3 paths
//   <shared_dir> -> explicit directory containing canonical_mail_policy.json (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn omc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn omc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn omc_is_selftest(p:int) -> int =
  (omc_ub(p, 0) == 45 && omc_ub(p, 1) == 45 && omc_ub(p, 2) == 115 &&
   omc_ub(p, 3) == 101 && omc_ub(p, 4) == 108 && omc_ub(p, 5) == 102 &&
   omc_ub(p, 6) == 116 && omc_ub(p, 7) == 101 && omc_ub(p, 8) == 115 &&
   omc_ub(p, 9) == 116 && omc_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether buffer content starts with a JSON object brace.
effect(mmap) fn omc_is_json_obj(b:int, n:int) -> int =
  (n >= 2 && omc_ub(b, 0) == 123) ? 1 : 0;

/// Validates office mail cycle policy JSON under root fd rfd.
effect(openat, read, close, mmap) fn omc_check_policy_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "canonical_mail_policy.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 2 ? 1 : (omc_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional office mail cycle artifact slot 0.
effect(openat, read, close) fn omc_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/office-mail-runtime/current/Office Managers/shared\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "mail_office_cycle.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates office mail cycle root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn omc_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_mail_cycle_guard\",\"salt\":137460,\"state\":\"IO_ERR\"}\n", 82) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = omc_check_policy_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? omc_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_mail_cycle_guard\",\"salt\":137460,\"state\":\"PRECHECK_OK\"}\n", 86) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_mail_cycle_guard\",\"salt\":137460,\"state\":\"DRIFT\"}\n", 81) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for office mail cycle guard checks.
effect(mmap, write, exit_group) fn omc_selftest(buf:int) -> int =
  let _m0 = omc_sb(buf, 0, 123) in
  let _m1 = omc_sb(buf, 1, 125) in
  let ok0 = omc_is_json_obj(buf, 2 + ((_m0 + _m1) & 0)) in
  let _b0 = omc_sb(buf, 0, 91) in
  let bad0 = omc_is_json_obj(buf, 2 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_mail_cycle_guard\",\"salt\":137460,\"selftest\":\"PASS\"}\n", 82) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_mail_cycle_guard\",\"salt\":137460,\"selftest\":\"FAIL\"}\n", 83) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching office mail cycle guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && omc_is_selftest(cli_argv_ptr(1)) == 1) ? omc_selftest(buf) :
  argc == 1 ? omc_check_root(sys_openat(0 - 100, "/opt/office-mail-runtime/current/Office Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? omc_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_mail_cycle_guard\",\"salt\":137460,\"state\":\"ARGS_ERR\"}\n", 84) in
    sys_exit(2 + (w & 0))
  );
