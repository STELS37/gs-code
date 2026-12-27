// tools/gs-logistics-guard/de3_sales_runtime_maintenance_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH6 (salt=136921)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for sales-runtime-maintenance.timer (5min).
// Modes:
//   --selftest
//   (no args)       -> canonical /a0/usr/projects/Office Managers/Sales Managers/shared + opt scripts
//   <shared_root>   -> explicit shared directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn sm_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn sm_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn sm_is_selftest(p:int) -> int =
  (sm_ub(p, 0) == 45 && sm_ub(p, 1) == 45 && sm_ub(p, 2) == 115 &&
   sm_ub(p, 3) == 101 && sm_ub(p, 4) == 108 && sm_ub(p, 5) == 102 &&
   sm_ub(p, 6) == 116 && sm_ub(p, 7) == 101 && sm_ub(p, 8) == 115 &&
   sm_ub(p, 9) == 116 && sm_ub(p, 10) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn sm_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = sm_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content starts with a JSON object brace.
effect(mmap) fn sm_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(sm_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && sm_ub(b, i) == 123) ? 1 : 0;

/// Validates client-service heartbeat JSON under root fd rfd.
effect(openat, read, close, mmap) fn sm_check_cs_hb_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scheduler_heartbeat/Container Sales.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (sm_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates DTS heartbeat JSON under root fd rfd.
effect(openat, read, close, mmap) fn sm_check_dts_hb_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scheduler_heartbeat/Dump Truck Sales.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (sm_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates BCM heartbeat JSON under root fd rfd.
effect(openat, read, close, mmap) fn sm_check_bcm_hb_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "scheduler_heartbeat/Bank Credit Manager.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (sm_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional maintenance Python script presence and readability.
effect(openat, read, close) fn sm_check_opt_py(buf:int) -> int =
  let fd0 = sys_openat(0 - 100, "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared/self_maintenance.py\0", 131072, 0) in
  fd0 < 0 ? 1 : (
    let n0 = sys_read(fd0, buf, 64) in
    let _c0 = sys_close(fd0) in
    let fd1 = sys_openat(0 - 100, "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared/runtime_dependency_check.py\0", 131072, 0) in
    fd1 < 0 ? 1 : (
      let n1 = sys_read(fd1, buf, 64) in
      let _c1 = sys_close(fd1) in
      let fd2 = sys_openat(0 - 100, "/opt/office-managers-governance/current/Office Managers/shared/manager_role_registry.py\0", 131072, 0) in
      fd2 < 0 ? 1 : (
        let n2 = sys_read(fd2, buf, 64) in
        let _c2 = sys_close(fd2) in
        ((n0 > 0 && n1 > 0 && n2 > 0) ? 0 : 1) + ((_c0 + _c1 + _c2) & 0)
      )
    )
  );

/// Validates sales runtime maintenance root directory and heartbeats.
effect(openat, read, close, mmap, write, exit_group) fn sm_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_runtime_maintenance_guard\",\"salt\":136921,\"state\":\"IO_ERR\"}\n", 90) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = sm_check_cs_hb_fd(rfd, buf) in
    let c1 = c0 == 0 ? sm_check_dts_hb_fd(rfd, buf) : c0 in
    let c2 = c1 == 0 ? sm_check_bcm_hb_fd(rfd, buf) : c1 in
    let _cd = sys_close(rfd) in
    let c_all = (c2 == 0 && check_opt == 1) ? sm_check_opt_py(buf) : c2 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_sales_runtime_maintenance_guard\",\"salt\":136921,\"state\":\"PRECHECK_OK\"}\n", 94) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_runtime_maintenance_guard\",\"salt\":136921,\"state\":\"DRIFT\"}\n", 89) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for sales runtime maintenance guard checks.
effect(mmap, write, exit_group) fn sm_selftest(buf:int) -> int =
  let _0 = sm_sb(buf, 0, 32) in
  let _1 = sm_sb(buf, 1, 9) in
  let _2 = sm_sb(buf, 2, 123) in
  let ok0 = sm_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = sm_sb(buf, 0, 91) in
  let bad0 = sm_is_json_obj_start(buf, 1 + (_3 & 0)) in
  let _4 = sm_sb(buf, 0, 10) in
  let bad1 = sm_is_json_obj_start(buf, 1 + (_4 & 0)) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_sales_runtime_maintenance_guard\",\"salt\":136921,\"selftest\":\"PASS\"}\n", 90) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_runtime_maintenance_guard\",\"salt\":136921,\"selftest\":\"FAIL\"}\n", 91) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching runtime maintenance guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && sm_is_selftest(cli_argv_ptr(1)) == 1) ? sm_selftest(buf) :
  argc == 1 ? sm_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Sales Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? sm_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_runtime_maintenance_guard\",\"salt\":136921,\"state\":\"ARGS_ERR\"}\n", 92) in
    sys_exit(2 + (w & 0))
  );
