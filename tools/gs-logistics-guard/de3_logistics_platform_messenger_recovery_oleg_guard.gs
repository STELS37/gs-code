// tools/gs-logistics-guard/de3_logistics_platform_messenger_recovery_oleg_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B5 (salt=136741)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-platform-messenger-recovery-oleg.timer (2min).
// Modes:
//   --selftest
//   (no args)         -> canonical /a0/usr/projects/Office Managers/Logistics Managers/oleg + platform_messenger_recovery.py
//   <instance_root>   -> explicit instance directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

effect(mmap) fn mr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn mr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn mr_is_selftest(p:int) -> int =
  (mr_ub(p, 0) == 45 && mr_ub(p, 1) == 45 && mr_ub(p, 2) == 115 &&
   mr_ub(p, 3) == 101 && mr_ub(p, 4) == 108 && mr_ub(p, 5) == 102 &&
   mr_ub(p, 6) == 116 && mr_ub(p, 7) == 101 && mr_ub(p, 8) == 115 &&
   mr_ub(p, 9) == 116 && mr_ub(p, 10) == 0) ? 1 : 0;

effect(mmap) fn mr_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = mr_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

effect(mmap) fn mr_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(mr_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && mr_ub(b, i) == 123) ? 1 : 0;

effect(openat, read, close, mmap) fn mr_check_cfg_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "config/agent.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mr_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

effect(openat, read, close, mmap) fn mr_check_state_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "state/platform_messenger_recovery.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mr_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

effect(openat, read, close) fn mr_check_recovery_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src/platform_messenger_recovery.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

effect(openat, read, close, mmap, write, exit_group) fn mr_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"IO_ERR\"}\n", 107) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_cfg = mr_check_cfg_fd(rfd, buf) in
    let c_st = c_cfg == 0 ? mr_check_state_fd(rfd, buf) : c_cfg in
    let _cd = sys_close(rfd) in
    let c_all = (c_st == 0 && check_opt == 1) ? mr_check_recovery_py(buf) : c_st in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"PRECHECK_OK\"}\n", 111) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"DRIFT\"}\n", 106) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

effect(mmap, write, exit_group) fn mr_selftest(buf:int) -> int =
  let _0 = mr_sb(buf, 0, 10) in
  let _1 = mr_sb(buf, 1, 32) in
  let _2 = mr_sb(buf, 2, 123) in
  let ok0 = mr_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = mr_sb(buf, 0, 34) in
  let bad0 = mr_is_json_obj_start(buf, 1 + (_3 & 0)) in
  let _4 = mr_sb(buf, 0, 32) in
  let bad1 = mr_is_json_obj_start(buf, 1 + (_4 & 0)) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"selftest\":\"PASS\"}\n", 107) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"selftest\":\"FAIL\"}\n", 108) in
    sys_exit(1 + (w & 0))
  );

effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && mr_is_selftest(cli_argv_ptr(1)) == 1) ? mr_selftest(buf) :
  argc == 1 ? mr_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Logistics Managers/oleg\0", 196608, 0), 1, buf) :
  argc == 2 ? mr_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"ARGS_ERR\"}\n", 109) in
    sys_exit(2 + (w & 0))
  );
