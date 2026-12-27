// tools/gs-logistics-guard/de3_sales_execution_handoff_sync_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH6 (salt=136920)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for sales-execution-handoff-sync.timer (1min).
// Modes:
//   --selftest
//   (no args)       -> canonical /a0/usr/projects/Office Managers/Sales Managers/shared + sales_handoff_orchestrator.py
//   <shared_root>   -> explicit shared directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn sh_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn sh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn sh_is_selftest(p:int) -> int =
  (sh_ub(p, 0) == 45 && sh_ub(p, 1) == 45 && sh_ub(p, 2) == 115 &&
   sh_ub(p, 3) == 101 && sh_ub(p, 4) == 108 && sh_ub(p, 5) == 102 &&
   sh_ub(p, 6) == 116 && sh_ub(p, 7) == 101 && sh_ub(p, 8) == 115 &&
   sh_ub(p, 9) == 116 && sh_ub(p, 10) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn sh_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = sh_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content starts with a JSON object brace.
effect(mmap) fn sh_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(sh_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && sh_ub(b, i) == 123) ? 1 : 0;

/// Validates handoff email identifier JSON under root fd rfd.
effect(openat, read, close, mmap) fn sh_check_email_id_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "email_identity.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (sh_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates handoff mail accounts JSON under root fd rfd.
effect(openat, read, close, mmap) fn sh_check_mail_accts_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "mail_accounts.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (sh_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional handoff sync script accessibility.
effect(openat, read, close) fn sh_check_opt_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared/sales_handoff_orchestrator.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Validates sales execution handoff sync root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn sh_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_execution_handoff_sync_guard\",\"salt\":136920,\"state\":\"IO_ERR\"}\n", 93) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = sh_check_email_id_fd(rfd, buf) in
    let c1 = c0 == 0 ? sh_check_mail_accts_fd(rfd, buf) : c0 in
    let _cd = sys_close(rfd) in
    let c_all = (c1 == 0 && check_opt == 1) ? sh_check_opt_py(buf) : c1 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_sales_execution_handoff_sync_guard\",\"salt\":136920,\"state\":\"PRECHECK_OK\"}\n", 97) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_execution_handoff_sync_guard\",\"salt\":136920,\"state\":\"DRIFT\"}\n", 92) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for handoff sync guard checks.
effect(mmap, write, exit_group) fn sh_selftest(buf:int) -> int =
  let _0 = sh_sb(buf, 0, 32) in
  let _1 = sh_sb(buf, 1, 9) in
  let _2 = sh_sb(buf, 2, 123) in
  let ok0 = sh_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = sh_sb(buf, 0, 91) in
  let bad0 = sh_is_json_obj_start(buf, 1 + (_3 & 0)) in
  let _4 = sh_sb(buf, 0, 10) in
  let bad1 = sh_is_json_obj_start(buf, 1 + (_4 & 0)) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_sales_execution_handoff_sync_guard\",\"salt\":136920,\"selftest\":\"PASS\"}\n", 93) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_execution_handoff_sync_guard\",\"salt\":136920,\"selftest\":\"FAIL\"}\n", 94) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching handoff sync guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && sh_is_selftest(cli_argv_ptr(1)) == 1) ? sh_selftest(buf) :
  argc == 1 ? sh_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Sales Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? sh_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_sales_execution_handoff_sync_guard\",\"salt\":136920,\"state\":\"ARGS_ERR\"}\n", 95) in
    sys_exit(2 + (w & 0))
  );
