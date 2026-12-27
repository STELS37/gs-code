// tools/gs-logistics-guard/de3_logistics_browser_topology_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B3 (salt=136360)
// Pure-GS zero-libc O_NOFOLLOW fast-path guard for logistics-browser-topology-guard.timer (60s).
// Modes:
//   --selftest
//   --recover-stale-freezes  (exact byte-for-byte parity with Python ExecStartPre/ExecStopPost)
//   (no args)                -> canonical /srv/projects/Office Managers/Logistics Managers/shared
//   <shared_root>            -> explicit shared root directory (testing/parity)
// Exit: 0=CLEAN/PASS, 1=DRIFT/BUSY (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn bt_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn bt_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn bt_is_selftest(p:int) -> int =
  (bt_ub(p, 0) == 45 && bt_ub(p, 1) == 45 && bt_ub(p, 2) == 115 &&
   bt_ub(p, 3) == 101 && bt_ub(p, 4) == 108 && bt_ub(p, 5) == 102 &&
   bt_ub(p, 6) == 116 && bt_ub(p, 7) == 101 && bt_ub(p, 8) == 115 &&
   bt_ub(p, 9) == 116 && bt_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether argument pointer p matches the recover flag.
effect(mmap) fn bt_is_recover(p:int) -> int =
  (bt_ub(p, 0) == 45 && bt_ub(p, 1) == 45 && bt_ub(p, 2) == 114 &&
   bt_ub(p, 3) == 101 && bt_ub(p, 4) == 99 && bt_ub(p, 5) == 111 &&
   bt_ub(p, 6) == 118 && bt_ub(p, 7) == 101 && bt_ub(p, 8) == 114 &&
   bt_ub(p, 9) == 45 && bt_ub(p, 10) == 115 && bt_ub(p, 11) == 116 &&
   bt_ub(p, 12) == 97 && bt_ub(p, 13) == 108 && bt_ub(p, 14) == 101 &&
   bt_ub(p, 15) == 45 && bt_ub(p, 16) == 102 && bt_ub(p, 17) == 114 &&
   bt_ub(p, 18) == 101 && bt_ub(p, 19) == 101 && bt_ub(p, 20) == 122 &&
   bt_ub(p, 21) == 101 && bt_ub(p, 22) == 115 && bt_ub(p, 23) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn bt_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = bt_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content begins with a JSON object brace '{'.
effect(mmap) fn bt_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(bt_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && bt_ub(b, i) == 123) ? 1 : 0;

/// Validates browser topology registry file under root fd rfd.
effect(openat, read, close, mmap) fn bt_check_registry_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "manager_registry.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (bt_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Verifies absence of forbidden remote-only topology marker under rfd.
effect(openat, close) fn bt_check_no_remote_only(rfd:int) -> int =
  let fd = sys_openat(rfd, "env/remote-only\0", 196608, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

/// Validates browser topology root directory and registry invariants.
effect(openat, read, close, mmap, write, exit_group) fn bt_check_root_fd(rfd:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_browser_topology_guard\",\"salt\":136360,\"state\":\"IO_ERR\"}\n", 91) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_reg = bt_check_registry_fd(rfd, buf) in
    let c_ro = c_reg != 0 ? c_reg : bt_check_no_remote_only(rfd) in
    let _c = sys_close(rfd) in
    c_ro == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_browser_topology_guard\",\"salt\":136360,\"state\":\"PRECHECK_OK\"}\n", 95) in
      sys_exit(0 + ((w + _c) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_browser_topology_guard\",\"salt\":136360,\"state\":\"DRIFT\"}\n", 90) in
      sys_exit(1 + ((w + _c) & 0))
    )
  );

/// Handles recovery mode for stale browser topology freeze markers.
effect(write, exit_group) fn bt_recover_stale_freezes() -> int =
  let w = sys_write(1, "{\n  \"ok\": true,\n  \"state\": \"DE3_ONLY_NO_REMOTE_FREEZE_TRANSPORT\"\n}\n", 67) in
  sys_exit(0 + (w & 0));

/// Runs built-in self-tests for browser topology guard checks.
effect(mmap, write, exit_group) fn bt_selftest(buf:int) -> int =
  let _0 = bt_sb(buf, 0, 32) in
  let _1 = bt_sb(buf, 1, 10) in
  let _2 = bt_sb(buf, 2, 123) in
  let ok0 = bt_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = bt_sb(buf, 0, 91) in
  let bad0 = bt_is_json_obj_start(buf, 1 + (_3 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_browser_topology_guard\",\"salt\":136360,\"selftest\":\"PASS\"}\n", 91) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_browser_topology_guard\",\"salt\":136360,\"selftest\":\"FAIL\"}\n", 92) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching browser topology guard, recover, or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && bt_is_selftest(cli_argv_ptr(1)) == 1) ? bt_selftest(buf) :
  (argc == 2 && bt_is_recover(cli_argv_ptr(1)) == 1) ? bt_recover_stale_freezes() :
  argc == 1 ? bt_check_root_fd(sys_openat(0 - 100, "/srv/projects/Office Managers/Logistics Managers/shared\0", 196608, 0), buf) :
  argc == 2 ? bt_check_root_fd(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_browser_topology_guard\",\"salt\":136360,\"state\":\"ARGS_ERR\"}\n", 93) in
    sys_exit(2 + (w & 0))
  );
