// tools/gs-logistics-guard/de3_sales_management_report_events_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH7 (salt=137221)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for sales-management-report-events.timer (5min).
// Verifies manager_role_registry.json (O_NOFOLLOW, JSON object) and Sales event reporting Python entrypoints.
// Modes:
//   --selftest
//   (no args)   -> canonical de3 paths
//   <dir_root>  -> explicit directory containing manager_role_registry.json (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn smre_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn smre_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn smre_is_selftest(p:int) -> int =
  (smre_ub(p, 0) == 45 && smre_ub(p, 1) == 45 && smre_ub(p, 2) == 115 &&
   smre_ub(p, 3) == 101 && smre_ub(p, 4) == 108 && smre_ub(p, 5) == 102 &&
   smre_ub(p, 6) == 116 && smre_ub(p, 7) == 101 && smre_ub(p, 8) == 115 &&
   smre_ub(p, 9) == 116 && smre_ub(p, 10) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn smre_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = smre_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content starts with a JSON object brace.
effect(mmap) fn smre_is_json_obj(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(smre_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && smre_ub(b, i) == 123) ? 1 : 0;

/// Validates report events JSON file under root fd rfd.
effect(openat, read, close, mmap) fn smre_check_json_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "manager_role_registry.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (smre_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional report events artifact slot 0.
effect(openat, read, close) fn smre_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "runtime_dependency_check.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates optional report events artifact slot 1.
effect(openat, read, close) fn smre_check_opt1(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "management_reporting.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates optional report events artifact slot 2.
effect(openat, read, close) fn smre_check_opt2(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/shared\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "owner_telegram_bot.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates sales management report events root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn smre_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_management_report_events_guard\",\"salt\":137221,\"state\":\"IO_ERR\"}\n", 95) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = smre_check_json_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let co0 = (c0 == 0 && check_opt == 1) ? smre_check_opt0(buf) : c0 in
    let co1 = (co0 == 0 && check_opt == 1) ? smre_check_opt1(buf) : co0 in
    let co2 = (co1 == 0 && check_opt == 1) ? smre_check_opt2(buf) : co1 in
    co2 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_sales_management_report_events_guard\",\"salt\":137221,\"state\":\"PRECHECK_OK\"}\n", 99) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_management_report_events_guard\",\"salt\":137221,\"state\":\"DRIFT\"}\n", 94) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for report events guard checks.
effect(mmap, write, exit_group) fn smre_selftest(buf:int) -> int =
  let _0 = smre_sb(buf, 0, 32) in
  let _1 = smre_sb(buf, 1, 10) in
  let _2 = smre_sb(buf, 2, 123) in
  let ok0 = smre_is_json_obj(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = smre_sb(buf, 0, 32) in
  let _4 = smre_sb(buf, 1, 91) in
  let bad0 = smre_is_json_obj(buf, 2 + ((_3 + _4) & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_sales_management_report_events_guard\",\"salt\":137221,\"selftest\":\"PASS\"}\n", 95) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_management_report_events_guard\",\"salt\":137221,\"selftest\":\"FAIL\"}\n", 96) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching report events guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && smre_is_selftest(cli_argv_ptr(1)) == 1) ? smre_selftest(buf) :
  argc == 1 ? smre_check_root(sys_openat(0 - 100, "/opt/office-managers-governance/current/Office Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? smre_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_management_report_events_guard\",\"salt\":137221,\"state\":\"ARGS_ERR\"}\n", 97) in
    sys_exit(2 + (w & 0))
  );
