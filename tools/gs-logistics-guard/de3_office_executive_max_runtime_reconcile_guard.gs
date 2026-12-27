// tools/gs-logistics-guard/de3_office_executive_max_runtime_reconcile_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH9 (salt=137462)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-executive-max-runtime-reconcile.timer (15min).
// Verifies resource_registry.sqlite3 (O_NOFOLLOW, SQLite format 3 magic) and max_runtime_reconcile.py.
// Modes:
//   --selftest
//   (no args)   -> canonical de3 paths
//   <state_dir> -> explicit state directory containing resource_registry.sqlite3 (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn emr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn emr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn emr_is_selftest(p:int) -> int =
  (emr_ub(p, 0) == 45 && emr_ub(p, 1) == 45 && emr_ub(p, 2) == 115 &&
   emr_ub(p, 3) == 101 && emr_ub(p, 4) == 108 && emr_ub(p, 5) == 102 &&
   emr_ub(p, 6) == 116 && emr_ub(p, 7) == 101 && emr_ub(p, 8) == 115 &&
   emr_ub(p, 9) == 116 && emr_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether buffer starts with the SQLite 3 format header magic.
effect(mmap) fn emr_is_sqlite3(b:int, n:int) -> int =
  (n >= 16 && buf_u64(b, 0) == 7358993341780611411 && buf_u64(b, 8) == 14390908035101295) ? 1 : 0;

/// Validates executive runtime reconcile SQLite DB under root fd rfd.
effect(openat, read, close, mmap) fn emr_check_db_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "resource_registry.sqlite3\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 16 ? 1 : (emr_is_sqlite3(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional executive runtime reconcile artifact slot 0.
effect(openat, read, close) fn emr_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/office-internal-managers/current/Office Managers/Executive Manager/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "max_runtime_reconcile.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates executive runtime reconcile root directory and DB invariants.
effect(openat, read, close, mmap, write, exit_group) fn emr_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_executive_max_runtime_reconcile_guard\",\"salt\":137462,\"state\":\"IO_ERR\"}\n", 103) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = emr_check_db_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? emr_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_executive_max_runtime_reconcile_guard\",\"salt\":137462,\"state\":\"PRECHECK_OK\"}\n", 107) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_executive_max_runtime_reconcile_guard\",\"salt\":137462,\"state\":\"DRIFT\"}\n", 102) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for runtime reconcile guard checks.
effect(mmap, write, exit_group) fn emr_selftest(buf:int) -> int =
  let _m0 = buf_set_u64(buf, 0, 7358993341780611411) + buf_set_u64(buf, 8, 14390908035101295) in
  let ok0 = emr_is_sqlite3(buf, 16 + (_m0 & 0)) in
  let _b0 = emr_sb(buf, 0, 88) in
  let bad0 = emr_is_sqlite3(buf, 16 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_executive_max_runtime_reconcile_guard\",\"salt\":137462,\"selftest\":\"PASS\"}\n", 103) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_executive_max_runtime_reconcile_guard\",\"salt\":137462,\"selftest\":\"FAIL\"}\n", 104) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching executive runtime reconcile guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && emr_is_selftest(cli_argv_ptr(1)) == 1) ? emr_selftest(buf) :
  argc == 1 ? emr_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Executive Manager/state\0", 196608, 0), 1, buf) :
  argc == 2 ? emr_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_executive_max_runtime_reconcile_guard\",\"salt\":137462,\"state\":\"ARGS_ERR\"}\n", 105) in
    sys_exit(2 + (w & 0))
  );
