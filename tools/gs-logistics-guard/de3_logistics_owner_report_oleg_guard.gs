// tools/gs-logistics-guard/de3_logistics_owner_report_oleg_guard.gs
// DE3-LOGISTICS-ACTIVATE-B14-AND-FINAL-4 (salt=138982)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-owner-report-oleg.timer.
// Verifies agent.json (JSON object) and scheduled_owner_report.py.
// Modes:
//   --selftest
//   (no args)     -> canonical de3 paths
//   <primary_dir> -> explicit directory containing agent.json (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn orog_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn orog_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn orog_is_selftest(ptr:int) -> int =
  (buf_u64(ptr, 0) == 7310580710873705773 &&
   (buf_u64(ptr, 8) & 16777215) == 29811) ? 1 : 0;

/// Checks whether buffer content starts with a JSON object brace.
effect(mmap) fn orog_is_json_obj(b:int, n:int) -> int =
  (n >= 2 && orog_ub(b, 0) == 123) ? 1 : 0;

/// Validates primary artifact under root fd rfd.
effect(openat, read, close, mmap) fn orog_check_primary_fd(rfd:int, b:int) -> int =
  let fd = sys_openat(rfd, "agent.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, b, 64) in
    let _c = sys_close(fd) in
    (n < 1 ? 1 : (orog_is_json_obj(b, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates secondary script artifact under opt_dir.
effect(openat, read, close) fn orog_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "scheduled_owner_report.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn orog_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_owner_report_oleg_guard\",\"salt\":138982,\"state\":\"IO_ERR\"}\n", 92) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = orog_check_primary_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? orog_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_owner_report_oleg_guard\",\"salt\":138982,\"state\":\"PRECHECK_OK\"}\n", 96) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_owner_report_oleg_guard\",\"salt\":138982,\"state\":\"DRIFT\"}\n", 91) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for guard checks.
effect(mmap, write, exit_group) fn orog_selftest(buf:int) -> int =
  let _m0 = buf_set_u64(buf, 0, 32123) in
  let ok0 = orog_is_json_obj(buf, 2 + (_m0 & 0)) in
  let _b0 = orog_sb(buf, 0, 91) in
  let bad0 = orog_is_json_obj(buf, 2 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_owner_report_oleg_guard\",\"salt\":138982,\"selftest\":\"PASS\"}\n", 92) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_owner_report_oleg_guard\",\"salt\":138982,\"selftest\":\"FAIL\"}\n", 93) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching guard checks or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && orog_is_selftest(cli_argv_ptr(1)) == 1) ? orog_selftest(buf) :
  argc == 1 ? orog_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Logistics Managers/oleg/config\0", 196608, 0), 1, buf) :
  argc == 2 ? orog_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_owner_report_oleg_guard\",\"salt\":138982,\"state\":\"ARGS_ERR\"}\n", 94) in
    sys_exit(2 + (w & 0))
  );
