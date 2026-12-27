// tools/gs-logistics-guard/de3_logistics_owner_live_report_alexandra_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH13 (salt=138401)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-owner-live-report@alexandra.timer (5min).
// Verifies agent.json (O_NOFOLLOW JSON object) and scheduled_owner_report.py.
// Modes:
//   --selftest
//   (no args)    -> canonical de3 paths
//   <primary_dir> -> explicit directory containing agent.json (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn olra_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn olra_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn olra_is_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 &&
   (buf_u64(p, 8) & 16777215) == 29811) ? 1 : 0;

/// Checks whether buffer content starts with a JSON object brace.
effect(mmap) fn olra_is_json_obj(b:int, n:int) -> int =
  (n >= 2 && olra_ub(b, 0) == 123) ? 1 : 0;

/// Validates primary artifact under root fd rfd.
effect(openat, read, close, mmap) fn olra_check_primary_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "agent.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 1 ? 1 : (olra_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates secondary script artifact under opt_dir.
effect(openat, read, close) fn olra_check_opt0(buf:int) -> int =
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
effect(openat, read, close, mmap, write, exit_group) fn olra_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_owner_live_report_alexandra_guard\",\"salt\":138401,\"state\":\"IO_ERR\"}\n", 102) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = olra_check_primary_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? olra_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_owner_live_report_alexandra_guard\",\"salt\":138401,\"state\":\"PRECHECK_OK\"}\n", 106) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_owner_live_report_alexandra_guard\",\"salt\":138401,\"state\":\"DRIFT\"}\n", 101) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for guard checks.
effect(mmap, write, exit_group) fn olra_selftest(buf:int) -> int =
  let _m0 = buf_set_u64(buf, 0, 32123) in
  let ok0 = olra_is_json_obj(buf, 2 + (_m0 & 0)) in
  let _b0 = olra_sb(buf, 0, 91) in
  let bad0 = olra_is_json_obj(buf, 2 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_owner_live_report_alexandra_guard\",\"salt\":138401,\"selftest\":\"PASS\"}\n", 102) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_owner_live_report_alexandra_guard\",\"salt\":138401,\"selftest\":\"FAIL\"}\n", 103) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching guard checks or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && olra_is_selftest(cli_argv_ptr(1)) == 1) ? olra_selftest(buf) :
  argc == 1 ? olra_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Logistics Managers/alexandra/config\0", 196608, 0), 1, buf) :
  argc == 2 ? olra_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_owner_live_report_alexandra_guard\",\"salt\":138401,\"state\":\"ARGS_ERR\"}\n", 104) in
    sys_exit(2 + (w & 0))
  );
