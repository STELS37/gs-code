// tools/gs-logistics-guard/de3_office_executive_max_onboarding_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH7 (salt=137222)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-executive-max-autonomous-onboarding.timer (15min).
// Verifies resource_registry.sqlite3 (O_NOFOLLOW, SQLite format 3 magic) and max_autonomous_onboarding.py.
// Modes:
//   --selftest
//   (no args)   -> canonical de3 paths
//   <state_dir> -> explicit state directory containing resource_registry.sqlite3 (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn emo_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn emo_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn emo_is_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 &&
   (buf_u64(p, 8) & 16777215) == 29811) ? 1 : 0;

/// Checks whether buffer starts with the SQLite 3 format header magic.
effect(mmap) fn emo_is_sqlite3(b:int, n:int) -> int =
  (n >= 16 && buf_u64(b, 0) == 7358993341780611411 && buf_u64(b, 8) == 14390908035101295) ? 1 : 0;

/// Validates executive onboarding SQLite database under root fd rfd.
effect(openat, read, close, mmap) fn emo_check_db_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "resource_registry.sqlite3\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n < 16 ? 1 : (emo_is_sqlite3(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional executive onboarding artifact slot 0.
effect(openat, read, close) fn emo_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/office-internal-managers/current/Office Managers/Executive Manager/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "max_autonomous_onboarding.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates executive max onboarding root directory and DB invariants.
effect(openat, read, close, mmap, write, exit_group) fn emo_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_executive_max_onboarding_guard\",\"salt\":137222,\"state\":\"IO_ERR\"}\n", 96) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = emo_check_db_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? emo_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_executive_max_onboarding_guard\",\"salt\":137222,\"state\":\"PRECHECK_OK\"}\n", 100) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_executive_max_onboarding_guard\",\"salt\":137222,\"state\":\"DRIFT\"}\n", 95) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for executive onboarding guard checks.
effect(mmap, write, exit_group) fn emo_selftest(buf:int) -> int =
  let _m0 = buf_set_u64(buf, 0, 7358993341780611411) in
  let _m1 = buf_set_u64(buf, 8, 14390908035101295) in
  let ok0 = emo_is_sqlite3(buf, 16 + ((_m0 + _m1) & 0)) in
  let _b0 = emo_sb(buf, 0, 88) in
  let bad0 = emo_is_sqlite3(buf, 16 + (_b0 & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_executive_max_onboarding_guard\",\"salt\":137222,\"selftest\":\"PASS\"}\n", 96) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_executive_max_onboarding_guard\",\"salt\":137222,\"selftest\":\"FAIL\"}\n", 97) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching executive onboarding guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && emo_is_selftest(cli_argv_ptr(1)) == 1) ? emo_selftest(buf) :
  argc == 1 ? emo_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Executive Manager/state\0", 196608, 0), 1, buf) :
  argc == 2 ? emo_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_executive_max_onboarding_guard\",\"salt\":137222,\"state\":\"ARGS_ERR\"}\n", 98) in
    sys_exit(2 + (w & 0))
  );
