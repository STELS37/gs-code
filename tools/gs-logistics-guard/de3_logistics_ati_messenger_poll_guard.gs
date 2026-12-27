// tools/gs-logistics-guard/de3_logistics_ati_messenger_poll_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B5 (salt=136740)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-ati-messenger-poll.timer (2min).
// Does NOT access /opt/mcp-secret-replica (already gated by systemd ConditionPathExists=).
// Modes:
//   --selftest
//   (no args)       -> canonical /a0/usr/projects/Office Managers/Logistics Managers/shared + ati_messenger_bridge.py
//   <shared_root>   -> explicit shared directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn ap_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn ap_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn ap_is_selftest(p:int) -> int =
  (ap_ub(p, 0) == 45 && ap_ub(p, 1) == 45 && ap_ub(p, 2) == 115 &&
   ap_ub(p, 3) == 101 && ap_ub(p, 4) == 108 && ap_ub(p, 5) == 102 &&
   ap_ub(p, 6) == 116 && ap_ub(p, 7) == 101 && ap_ub(p, 8) == 115 &&
   ap_ub(p, 9) == 116 && ap_ub(p, 10) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn ap_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = ap_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content starts with a JSON object brace.
effect(mmap) fn ap_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(ap_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && ap_ub(b, i) == 123) ? 1 : 0;

/// Validates ATI messenger registry JSON under root fd rfd.
effect(openat, read, close, mmap) fn ap_check_reg_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "manager_registry.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (ap_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates ATI messenger defaults JSON under root fd rfd.
effect(openat, read, close, mmap) fn ap_check_def_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "config/defaults.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (ap_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional ATI messenger bridge script accessibility.
effect(openat, read, close) fn ap_check_bridge_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/ati_messenger_bridge.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Validates ATI messenger poll root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn ap_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_messenger_poll_guard\",\"salt\":136740,\"state\":\"IO_ERR\"}\n", 93) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_reg = ap_check_reg_fd(rfd, buf) in
    let c_def = c_reg == 0 ? ap_check_def_fd(rfd, buf) : c_reg in
    let _cd = sys_close(rfd) in
    let c_all = (c_def == 0 && check_opt == 1) ? ap_check_bridge_py(buf) : c_def in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_ati_messenger_poll_guard\",\"salt\":136740,\"state\":\"PRECHECK_OK\"}\n", 97) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_messenger_poll_guard\",\"salt\":136740,\"state\":\"DRIFT\"}\n", 92) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for ATI messenger poll guard checks.
effect(mmap, write, exit_group) fn ap_selftest(buf:int) -> int =
  let _0 = ap_sb(buf, 0, 32) in
  let _1 = ap_sb(buf, 1, 9) in
  let _2 = ap_sb(buf, 2, 123) in
  let ok0 = ap_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = ap_sb(buf, 0, 91) in
  let bad0 = ap_is_json_obj_start(buf, 1 + (_3 & 0)) in
  let _4 = ap_sb(buf, 0, 10) in
  let bad1 = ap_is_json_obj_start(buf, 1 + (_4 & 0)) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_ati_messenger_poll_guard\",\"salt\":136740,\"selftest\":\"PASS\"}\n", 93) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_messenger_poll_guard\",\"salt\":136740,\"selftest\":\"FAIL\"}\n", 94) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching ATI messenger poll guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && ap_is_selftest(cli_argv_ptr(1)) == 1) ? ap_selftest(buf) :
  argc == 1 ? ap_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Logistics Managers/shared\0", 196608, 0), 1, buf) :
  argc == 2 ? ap_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_ati_messenger_poll_guard\",\"salt\":136740,\"state\":\"ARGS_ERR\"}\n", 95) in
    sys_exit(2 + (w & 0))
  );
