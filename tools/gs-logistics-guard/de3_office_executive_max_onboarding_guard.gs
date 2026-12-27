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
  (emo_ub(p, 0) == 45 && emo_ub(p, 1) == 45 && emo_ub(p, 2) == 115 &&
   emo_ub(p, 3) == 101 && emo_ub(p, 4) == 108 && emo_ub(p, 5) == 102 &&
   emo_ub(p, 6) == 116 && emo_ub(p, 7) == 101 && emo_ub(p, 8) == 115 &&
   emo_ub(p, 9) == 116 && emo_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether buffer starts with the SQLite 3 format header magic.
effect(mmap) fn emo_is_sqlite3(b:int, n:int) -> int =
  (n >= 16 && emo_ub(b, 0) == 83 && emo_ub(b, 1) == 81 && emo_ub(b, 2) == 76 && emo_ub(b, 3) == 105 && emo_ub(b, 4) == 116 && emo_ub(b, 5) == 101 && emo_ub(b, 6) == 32 && emo_ub(b, 7) == 102 && emo_ub(b, 8) == 111 && emo_ub(b, 9) == 114 && emo_ub(b, 10) == 109 && emo_ub(b, 11) == 97 && emo_ub(b, 12) == 116 && emo_ub(b, 13) == 32 && emo_ub(b, 14) == 51 && emo_ub(b, 15) == 0) ? 1 : 0;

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
  let _m0 = emo_sb(buf, 0, 83) in
  let _m1 = emo_sb(buf, 1, 81) in
  let _m2 = emo_sb(buf, 2, 76) in
  let _m3 = emo_sb(buf, 3, 105) in
  let _m4 = emo_sb(buf, 4, 116) in
  let _m5 = emo_sb(buf, 5, 101) in
  let _m6 = emo_sb(buf, 6, 32) in
  let _m7 = emo_sb(buf, 7, 102) in
  let _m8 = emo_sb(buf, 8, 111) in
  let _m9 = emo_sb(buf, 9, 114) in
  let _m10 = emo_sb(buf, 10, 109) in
  let _m11 = emo_sb(buf, 11, 97) in
  let _m12 = emo_sb(buf, 12, 116) in
  let _m13 = emo_sb(buf, 13, 32) in
  let _m14 = emo_sb(buf, 14, 51) in
  let _m15 = emo_sb(buf, 15, 0) in
  let ok0 = emo_is_sqlite3(buf, 16 + ((_m0 + _m1 + _m2 + _m3 + _m4 + _m5 + _m6 + _m7 + _m8 + _m9 + _m10 + _m11 + _m12 + _m13 + _m14 + _m15) & 0)) in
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
