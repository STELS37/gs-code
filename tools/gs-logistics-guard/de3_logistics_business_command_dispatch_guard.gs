// tools/gs-logistics-guard/de3_logistics_business_command_dispatch_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH11 (salt=137742)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-business-command-dispatch.timer (30s).
// Verifies manager_registry.json (O_NOFOLLOW, JSON '{') and business_command_dispatch.py.
// Modes:
//   --selftest
//   (no args)    -> canonical de3 paths
//   <shared_dir> -> explicit directory containing manager_registry.json (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn bcd_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn bcd_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn bcd_is_selftest(p:int) -> int =
  (bcd_ub(p, 0) == 45 && bcd_ub(p, 1) == 45 && bcd_ub(p, 2) == 115 &&
   bcd_ub(p, 3) == 101 && bcd_ub(p, 4) == 108 && bcd_ub(p, 5) == 102 &&
   bcd_ub(p, 6) == 116 && bcd_ub(p, 7) == 101 && bcd_ub(p, 8) == 115 &&
   bcd_ub(p, 9) == 116 && bcd_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether buffer content starts with a JSON object brace.
effect(mmap) fn bcd_is_json_obj(b:int, n:int) -> int =
  (n >= 2 && bcd_ub(b, 0) == 123) ? 1 : 0;

/// Validates primary command dispatch JSON under root fd rfd.
effect(openat, read, close, mmap) fn bcd_check_primary_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "manager_registry.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 2 ? 1 : (bcd_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional command dispatch artifact slot 0.
effect(openat, read, close) fn bcd_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "business_command_dispatch.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates business command dispatch root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn bcd_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_command_dispatch_guard\",\"salt\":137742,\"state\":\"IO_ERR\"}\n", 100) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = bcd_check_primary_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? bcd_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_business_command_dispatch_guard\",\"salt\":137742,\"state\":\"PRECHECK_OK\"}\n", 104) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_command_dispatch_guard\",\"salt\":137742,\"state\":\"DRIFT\"}\n", 99) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for command dispatch guard checks.
effect(mmap, write, exit_group) fn bcd_selftest(buf:int) -> int =
  let _m0 = bcd_sb(buf, 0, 123) in
  let _m1 = bcd_sb(buf, 1, 125) in
  let ok0 = bcd_is_json_obj(buf, 2 + ((_m0 + _m1) & 0)) in
  let _b0 = bcd_sb(buf, 0, 91) in
  let bad0 = bcd_is_json_obj(buf, 2 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_business_command_dispatch_guard\",\"salt\":137742,\"selftest\":\"PASS\"}\n", 100) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_command_dispatch_guard\",\"salt\":137742,\"selftest\":\"FAIL\"}\n", 101) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching command dispatch guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && bcd_is_selftest(cli_argv_ptr(1)) == 1) ? bcd_selftest(buf) :
  argc == 1 ? bcd_check_root(sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? bcd_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_command_dispatch_guard\",\"salt\":137742,\"state\":\"ARGS_ERR\"}\n", 102) in
    sys_exit(2 + (w & 0))
  );
