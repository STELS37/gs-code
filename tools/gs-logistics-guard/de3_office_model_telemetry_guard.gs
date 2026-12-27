// tools/gs-logistics-guard/de3_office_model_telemetry_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B3 (salt=136361)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-manager-model-telemetry.timer (60s).
// Modes:
//   --selftest
//   (no args)      -> canonical /srv/projects/Office Managers
//   <office_root>  -> explicit Office Managers root directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (missing/symlink/bad-json/bad-sqlite -> fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn mt_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn mt_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn mt_is_selftest(p:int) -> int =
  (mt_ub(p, 0) == 45 && mt_ub(p, 1) == 45 && mt_ub(p, 2) == 115 &&
   mt_ub(p, 3) == 101 && mt_ub(p, 4) == 108 && mt_ub(p, 5) == 102 &&
   mt_ub(p, 6) == 116 && mt_ub(p, 7) == 101 && mt_ub(p, 8) == 115 &&
   mt_ub(p, 9) == 116 && mt_ub(p, 10) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn mt_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = mt_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content starts with a JSON object brace.
effect(mmap) fn mt_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(mt_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && mt_ub(b, i) == 123) ? 1 : 0;

// "SQLite format 3\0"
/// Checks whether buffer starts with the SQLite 3 format header magic.
effect(mmap) fn mt_is_sqlite3_magic(b:int, n:int) -> int =
  n < 16 ? 0 :
  (mt_ub(b, 0) == 83 && mt_ub(b, 1) == 81 && mt_ub(b, 2) == 76 &&
   mt_ub(b, 3) == 105 && mt_ub(b, 4) == 116 && mt_ub(b, 5) == 101 &&
   mt_ub(b, 6) == 32 && mt_ub(b, 7) == 102 && mt_ub(b, 8) == 111 &&
   mt_ub(b, 9) == 114 && mt_ub(b, 10) == 109 && mt_ub(b, 11) == 97 &&
   mt_ub(b, 12) == 116 && mt_ub(b, 13) == 32 && mt_ub(b, 14) == 51 &&
   mt_ub(b, 15) == 0) ? 1 : 0;

/// Validates model telemetry JSON file descriptor content.
effect(openat, read, close, mmap) fn mt_check_json_fd(fd:int, buf:int) -> int =
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mt_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates telemetry SQLite database header under root fd rfd.
effect(openat, read, close, mmap) fn mt_check_db_rel(rfd:int, buf:int) -> int =
  let dfd = sys_openat(rfd, "_state\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "manager_model_telemetry.sqlite3\0", 131072, 0) in
    let _dc = sys_close(dfd) in
    fd < 0 ? (1 + (_dc & 0)) : (
      let n = sys_read(fd, buf, 32) in
      let _fc = sys_close(fd) in
      (mt_is_sqlite3_magic(buf, n) == 1 ? 0 : 1) + ((_dc + _fc) & 0)
    )
  );

/// Validates office model telemetry root directory and DB invariants.
effect(openat, read, close, mmap, write, exit_group) fn mt_check_root_fd(rfd:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_model_telemetry_guard\",\"salt\":136361,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_role = mt_check_json_fd(sys_openat(rfd, "shared/manager_role_registry.json\0", 131072, 0), buf) in
    let c_log = c_role != 0 ? c_role : mt_check_json_fd(sys_openat(rfd, "Logistics Managers/shared/manager_registry.json\0", 131072, 0), buf) in
    let c_db = c_log != 0 ? c_log : mt_check_db_rel(rfd, buf) in
    let _c = sys_close(rfd) in
    c_db == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_model_telemetry_guard\",\"salt\":136361,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _c) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_model_telemetry_guard\",\"salt\":136361,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _c) & 0))
    )
  );

/// Runs built-in self-tests for office model telemetry guard checks.
effect(mmap, write, exit_group) fn mt_selftest(buf:int) -> int =
  let _0 = mt_sb(buf, 0, 83) in
  let _1 = mt_sb(buf, 1, 81) in
  let _2 = mt_sb(buf, 2, 76) in
  let _3 = mt_sb(buf, 3, 105) in
  let _4 = mt_sb(buf, 4, 116) in
  let _5 = mt_sb(buf, 5, 101) in
  let _6 = mt_sb(buf, 6, 32) in
  let _7 = mt_sb(buf, 7, 102) in
  let _8 = mt_sb(buf, 8, 111) in
  let _9 = mt_sb(buf, 9, 114) in
  let _10 = mt_sb(buf, 10, 109) in
  let _11 = mt_sb(buf, 11, 97) in
  let _12 = mt_sb(buf, 12, 116) in
  let _13 = mt_sb(buf, 13, 32) in
  let _14 = mt_sb(buf, 14, 51) in
  let _15 = mt_sb(buf, 15, 0) in
  let ok_db = mt_is_sqlite3_magic(buf, 16 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0)) in
  let _b = mt_sb(buf, 0, 88) in
  let bad_db = mt_is_sqlite3_magic(buf, 16 + (_b & 0)) in
  (ok_db == 1 && bad_db == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_model_telemetry_guard\",\"salt\":136361,\"selftest\":\"PASS\"}\n", 87) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_model_telemetry_guard\",\"salt\":136361,\"selftest\":\"FAIL\"}\n", 88) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching model telemetry guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && mt_is_selftest(cli_argv_ptr(1)) == 1) ? mt_selftest(buf) :
  argc == 1 ? mt_check_root_fd(sys_openat(0 - 100, "/srv/projects/Office Managers\0", 196608, 0), buf) :
  argc == 2 ? mt_check_root_fd(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_model_telemetry_guard\",\"salt\":136361,\"state\":\"ARGS_ERR\"}\n", 89) in
    sys_exit(2 + (w & 0))
  );
