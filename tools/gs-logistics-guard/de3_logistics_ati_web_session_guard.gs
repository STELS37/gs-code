// tools/gs-logistics-guard/de3_logistics_ati_web_session_guard.gs
// DE3-LOGISTICS-ACTIVATE-B14-AND-FINAL-4 (salt=138980)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-ati-web-session.timer.
// Verifies ati-carrier-web-auth (non-empty secret) and ati_web_login.py.
// Modes:
//   --selftest
//   (no args)     -> canonical de3 paths
//   <primary_dir> -> explicit directory containing ati-carrier-web-auth (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn atiw_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn atiw_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn atiw_is_selftest(ptr:int) -> int =
  (buf_u64(ptr, 0) == 7310580710873705773 &&
   (buf_u64(ptr, 8) & 16777215) == 29811) ? 1 : 0;

/// Checks whether buffer content is non-empty (>= 1 byte).
effect(mmap) fn atiw_is_nonempty(b:int, n:int) -> int =
  (n >= 1 && atiw_ub(b, 0) >= 0) ? 1 : 0;

/// Validates primary artifact under root fd rfd.
effect(openat, read, close, mmap) fn atiw_check_primary_fd(rfd:int, b:int) -> int =
  let fd = sys_openat(rfd, "ati-carrier-web-auth\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, b, 64) in
    let _c = sys_close(fd) in
    (n < 1 ? 1 : (atiw_is_nonempty(b, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates secondary script artifact under opt_dir.
effect(openat, read, close) fn atiw_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "ati_web_login.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn atiw_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_web_session_guard\",\"salt\":138980,\"state\":\"IO_ERR\"}\n", 90) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = atiw_check_primary_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let c_all = (c0 == 0 && check_opt == 1) ? atiw_check_opt0(buf) : c0 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_ati_web_session_guard\",\"salt\":138980,\"state\":\"PRECHECK_OK\"}\n", 94) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_web_session_guard\",\"salt\":138980,\"state\":\"DRIFT\"}\n", 89) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for guard checks.
effect(mmap, write, exit_group) fn atiw_selftest(buf:int) -> int =
  let _m0 = buf_set_u64(buf, 0, 65) in
  let ok0 = atiw_is_nonempty(buf, 1 + (_m0 & 0)) in
  let bad0 = atiw_is_nonempty(buf, 0) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_ati_web_session_guard\",\"salt\":138980,\"selftest\":\"PASS\"}\n", 90) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_web_session_guard\",\"salt\":138980,\"selftest\":\"FAIL\"}\n", 91) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching guard checks or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && atiw_is_selftest(cli_argv_ptr(1)) == 1) ? atiw_selftest(buf) :
  argc == 1 ? atiw_check_root(sys_openat(0 - 100, "/opt/mcp-secret-replica/current/secrets\0", 196608, 0), 1, buf) :
  argc == 2 ? atiw_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_web_session_guard\",\"salt\":138980,\"state\":\"ARGS_ERR\"}\n", 92) in
    sys_exit(2 + (w & 0))
  );
