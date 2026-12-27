// tools/gs-logistics-guard/de3_logistics_ati_vehicle_notice_ingest_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH7 (salt=137220)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-ati-vehicle-notice-ingest.timer (5min).
// Verifies manager_registry.json (O_NOFOLLOW, JSON object) and both ATI vehicle notice Python entrypoints.
// Modes:
//   --selftest
//   (no args)   -> canonical de3 paths
//   <dir_root>  -> explicit directory containing manager_registry.json (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn avi_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn avi_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn avi_is_selftest(p:int) -> int =
  (avi_ub(p, 0) == 45 && avi_ub(p, 1) == 45 && avi_ub(p, 2) == 115 &&
   avi_ub(p, 3) == 101 && avi_ub(p, 4) == 108 && avi_ub(p, 5) == 102 &&
   avi_ub(p, 6) == 116 && avi_ub(p, 7) == 101 && avi_ub(p, 8) == 115 &&
   avi_ub(p, 9) == 116 && avi_ub(p, 10) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn avi_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = avi_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content starts with a JSON object brace.
effect(mmap) fn avi_is_json_obj(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(avi_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && avi_ub(b, i) == 123) ? 1 : 0;

/// Validates vehicle notice ingest JSON under root fd rfd.
effect(openat, read, close, mmap) fn avi_check_json_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "manager_registry.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (avi_is_json_obj(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional vehicle notice ingest artifact slot 0.
effect(openat, read, close) fn avi_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "ati_vehicle_notification_ingest.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates optional vehicle notice ingest artifact slot 1.
effect(openat, read, close) fn avi_check_opt1(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "ati_transport_coverage.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates ATI vehicle notice ingest root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn avi_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_vehicle_notice_ingest_guard\",\"salt\":137220,\"state\":\"IO_ERR\"}\n", 100) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = avi_check_json_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let co0 = (c0 == 0 && check_opt == 1) ? avi_check_opt0(buf) : c0 in
    let co1 = (co0 == 0 && check_opt == 1) ? avi_check_opt1(buf) : co0 in
    co1 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_ati_vehicle_notice_ingest_guard\",\"salt\":137220,\"state\":\"PRECHECK_OK\"}\n", 104) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_vehicle_notice_ingest_guard\",\"salt\":137220,\"state\":\"DRIFT\"}\n", 99) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for vehicle notice ingest guard checks.
effect(mmap, write, exit_group) fn avi_selftest(buf:int) -> int =
  let _0 = avi_sb(buf, 0, 32) in
  let _1 = avi_sb(buf, 1, 10) in
  let _2 = avi_sb(buf, 2, 123) in
  let ok0 = avi_is_json_obj(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = avi_sb(buf, 0, 32) in
  let _4 = avi_sb(buf, 1, 91) in
  let bad0 = avi_is_json_obj(buf, 2 + ((_3 + _4) & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_ati_vehicle_notice_ingest_guard\",\"salt\":137220,\"selftest\":\"PASS\"}\n", 100) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_vehicle_notice_ingest_guard\",\"salt\":137220,\"selftest\":\"FAIL\"}\n", 101) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching vehicle notice ingest guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && avi_is_selftest(cli_argv_ptr(1)) == 1) ? avi_selftest(buf) :
  argc == 1 ? avi_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Logistics Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? avi_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_vehicle_notice_ingest_guard\",\"salt\":137220,\"state\":\"ARGS_ERR\"}\n", 102) in
    sys_exit(2 + (w & 0))
  );
