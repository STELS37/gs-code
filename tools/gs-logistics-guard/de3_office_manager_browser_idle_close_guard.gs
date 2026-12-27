// tools/gs-logistics-guard/de3_office_manager_browser_idle_close_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS (salt=137862)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-manager-browser-idle-close.timer (10min).
// Verifies manager_registry.json (O_NOFOLLOW JSON object) and browser_idle_close.py.
// Modes:
//   --selftest
//   (no args)    -> canonical de3 paths
//   <primary_dir> -> explicit directory containing manager_registry.json (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn bic_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn bic_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn bic_is_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 &&
   (buf_u64(p, 8) & 16777215) == 29811) ? 1 : 0;

/// Checks whether buffer content starts with a JSON object brace.
effect(mmap) fn bic_is_json_obj(b:int, n:int) -> int =
  (n >= 2 && bic_ub(b, 0) == 123) ? 1 : 0;

/// Validates primary artifact under root fd rfd.
effect(openat, read, close, mmap) fn bic_check_primary_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "manager_registry.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 1 ? 1 : (bic_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates secondary script artifact under opt_dir.
effect(openat, read, close) fn bic_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "browser_idle_close.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn bic_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_browser_idle_close_guard\",\"salt\":137862,\"state\":\"IO_ERR\"}
", 98) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = bic_check_primary_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? bic_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_browser_idle_close_guard\",\"salt\":137862,\"state\":\"PRECHECK_OK\"}
", 102) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_browser_idle_close_guard\",\"salt\":137862,\"state\":\"DRIFT\"}
", 97) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for guard checks.
effect(mmap, write, exit_group) fn bic_selftest(buf:int) -> int =
  let _m0 = buf_set_u64(buf, 0, 32123) in
  let ok0 = bic_is_json_obj(buf, 2 + (_m0 & 0)) in
  let _b0 = bic_sb(buf, 0, 91) in
  let bad0 = bic_is_json_obj(buf, 2 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_browser_idle_close_guard\",\"salt\":137862,\"selftest\":\"PASS\"}
", 98) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_browser_idle_close_guard\",\"salt\":137862,\"selftest\":\"FAIL\"}
", 99) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching guard checks or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && bic_is_selftest(cli_argv_ptr(1)) == 1) ? bic_selftest(buf) :
  argc == 1 ? bic_check_root(sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? bic_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_browser_idle_close_guard\",\"salt\":137862,\"state\":\"ARGS_ERR\"}
", 100) in
    sys_exit(2 + (w & 0))
  );
