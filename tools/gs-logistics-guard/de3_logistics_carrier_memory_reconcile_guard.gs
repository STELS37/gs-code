// tools/gs-logistics-guard/de3_logistics_carrier_memory_reconcile_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH8 (salt=137420)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-carrier-memory-reconcile.service.
// Verifies carrier_memory.sqlite3 (O_NOFOLLOW, SQLite3 magic header) and carrier_memory_reconcile.py.
// Modes:
//   --selftest
//   (no args)   -> canonical de3 paths
//   <dir_root>  -> explicit directory containing carrier_memory.sqlite3 (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn cmr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn cmr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn cmr_is_selftest(p:int) -> int =
  (cmr_ub(p, 0) == 45 && cmr_ub(p, 1) == 45 && cmr_ub(p, 2) == 115 &&
   cmr_ub(p, 3) == 101 && cmr_ub(p, 4) == 108 && cmr_ub(p, 5) == 102 &&
   cmr_ub(p, 6) == 116 && cmr_ub(p, 7) == 101 && cmr_ub(p, 8) == 115 &&
   cmr_ub(p, 9) == 116 && cmr_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether buffer starts with the SQLite 3 format header magic.
effect(mmap) fn cmr_is_sqlite3(b:int, n:int) -> int =
  (n >= 16 &&
   cmr_ub(b, 0) == 83 && cmr_ub(b, 1) == 81 && cmr_ub(b, 2) == 76 && cmr_ub(b, 3) == 105 &&
   cmr_ub(b, 4) == 116 && cmr_ub(b, 5) == 101 && cmr_ub(b, 6) == 32 && cmr_ub(b, 7) == 102 &&
   cmr_ub(b, 8) == 111 && cmr_ub(b, 9) == 114 && cmr_ub(b, 10) == 109 && cmr_ub(b, 11) == 97 &&
   cmr_ub(b, 12) == 116 && cmr_ub(b, 13) == 32 && cmr_ub(b, 14) == 51 && cmr_ub(b, 15) == 0) ? 1 : 0;

/// Validates carrier memory SQLite database header under root fd rfd.
effect(openat, read, close, mmap) fn cmr_check_db_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "carrier_memory.sqlite3\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 16) in
    let _c = sys_close(fd) in
    (cmr_is_sqlite3(buf, n) == 1 ? 0 : 1) + (_c & 0)
  );

/// Validates optional carrier memory reconcile artifact slot 0.
effect(openat, read, close) fn cmr_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "carrier_memory_reconcile.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates carrier memory reconcile root directory and DB invariants.
effect(openat, read, close, mmap, write, exit_group) fn cmr_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_carrier_memory_reconcile_guard\",\"salt\":137420,\"state\":\"IO_ERR\"}\n", 99) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = cmr_check_db_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let co0 = (c0 == 0 && check_opt == 1) ? cmr_check_opt0(buf) : c0 in
    co0 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_carrier_memory_reconcile_guard\",\"salt\":137420,\"state\":\"PRECHECK_OK\"}\n", 103) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_carrier_memory_reconcile_guard\",\"salt\":137420,\"state\":\"DRIFT\"}\n", 98) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for carrier memory reconcile guard checks.
effect(mmap, write, exit_group) fn cmr_selftest(buf:int) -> int =
  let _a = cmr_sb(buf, 0, 83) + cmr_sb(buf, 1, 81) + cmr_sb(buf, 2, 76) + cmr_sb(buf, 3, 105) in
  let _b = cmr_sb(buf, 4, 116) + cmr_sb(buf, 5, 101) + cmr_sb(buf, 6, 32) + cmr_sb(buf, 7, 102) in
  let _c = cmr_sb(buf, 8, 111) + cmr_sb(buf, 9, 114) + cmr_sb(buf, 10, 109) + cmr_sb(buf, 11, 97) in
  let _d = cmr_sb(buf, 12, 116) + cmr_sb(buf, 13, 32) + cmr_sb(buf, 14, 51) + cmr_sb(buf, 15, 0) in
  let ok0 = cmr_is_sqlite3(buf, 16 + ((_a + _b + _c + _d) & 0)) in
  let _e = cmr_sb(buf, 15, 49) in
  let bad0 = cmr_is_sqlite3(buf, 16 + (_e & 0)) in
  let bad1 = cmr_is_sqlite3(buf, 15) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_carrier_memory_reconcile_guard\",\"salt\":137420,\"selftest\":\"PASS\"}\n", 99) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_carrier_memory_reconcile_guard\",\"salt\":137420,\"selftest\":\"FAIL\"}\n", 100) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching carrier memory reconcile guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && cmr_is_selftest(cli_argv_ptr(1)) == 1) ? cmr_selftest(buf) :
  argc == 1 ? cmr_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Logistics Managers/shared/state\0", 196608, 0), 1, buf) :
  argc == 2 ? cmr_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_carrier_memory_reconcile_guard\",\"salt\":137420,\"state\":\"ARGS_ERR\"}\n", 101) in
    sys_exit(2 + (w & 0))
  );
