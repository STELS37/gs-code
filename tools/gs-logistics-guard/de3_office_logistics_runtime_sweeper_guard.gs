// tools/gs-logistics-guard/de3_office_logistics_runtime_sweeper_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B4 (salt=136541)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-logistics-runtime-sweeper.timer (2min).
// Modes:
//   --selftest
//   (no args)       -> canonical /srv/projects/Office Managers/Logistics Managers/shared + runtime.py
//   <shared_root>   -> explicit shared directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn rs_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn rs_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn rs_is_selftest(p:int) -> int =
  (rs_ub(p, 0) == 45 && rs_ub(p, 1) == 45 && rs_ub(p, 2) == 115 &&
   rs_ub(p, 3) == 101 && rs_ub(p, 4) == 108 && rs_ub(p, 5) == 102 &&
   rs_ub(p, 6) == 116 && rs_ub(p, 7) == 101 && rs_ub(p, 8) == 115 &&
   rs_ub(p, 9) == 116 && rs_ub(p, 10) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn rs_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = rs_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content starts with a JSON object brace.
effect(mmap) fn rs_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(rs_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && rs_ub(b, i) == 123) ? 1 : 0;

/// Validates runtime sweeper registry JSON under root fd rfd.
effect(openat, read, close, mmap) fn rs_check_registry_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "manager_registry.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (rs_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional runtime sweeper script accessibility.
effect(openat, read, close) fn rs_check_runtime_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/runtime.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Validates office logistics runtime sweeper root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn rs_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_logistics_runtime_sweeper_guard\",\"salt\":136541,\"state\":\"IO_ERR\"}\n", 97) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_reg = rs_check_registry_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c_reg == 0 && check_opt == 1) ? rs_check_runtime_py(buf) : c_reg in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_logistics_runtime_sweeper_guard\",\"salt\":136541,\"state\":\"PRECHECK_OK\"}\n", 101) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_logistics_runtime_sweeper_guard\",\"salt\":136541,\"state\":\"DRIFT\"}\n", 96) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for runtime sweeper guard checks.
effect(mmap, write, exit_group) fn rs_selftest(buf:int) -> int =
  let _0 = rs_sb(buf, 0, 10) in
  let _1 = rs_sb(buf, 1, 32) in
  let _2 = rs_sb(buf, 2, 123) in
  let ok0 = rs_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = rs_sb(buf, 0, 34) in
  let bad0 = rs_is_json_obj_start(buf, 1 + (_3 & 0)) in
  let _4 = rs_sb(buf, 0, 32) in
  let bad1 = rs_is_json_obj_start(buf, 1 + (_4 & 0)) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_logistics_runtime_sweeper_guard\",\"salt\":136541,\"selftest\":\"PASS\"}\n", 97) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_logistics_runtime_sweeper_guard\",\"salt\":136541,\"selftest\":\"FAIL\"}\n", 98) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching runtime sweeper guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && rs_is_selftest(cli_argv_ptr(1)) == 1) ? rs_selftest(buf) :
  argc == 1 ? rs_check_root(sys_openat(0 - 100, "/srv/projects/Office Managers/Logistics Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? rs_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_logistics_runtime_sweeper_guard\",\"salt\":136541,\"state\":\"ARGS_ERR\"}\n", 99) in
    sys_exit(2 + (w & 0))
  );
