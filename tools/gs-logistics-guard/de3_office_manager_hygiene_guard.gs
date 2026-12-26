// tools/gs-logistics-guard/de3_office_manager_hygiene_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH6 (salt=136922)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-manager-hygiene.timer (10min).
// Modes:
//   --selftest
//   (no args)   -> canonical /a0/usr/projects/Office Managers + manager_hygiene.py
//   <om_root>   -> explicit Office Managers root directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

effect(mmap) fn mh_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn mh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn mh_is_selftest(p:int) -> int =
  (mh_ub(p, 0) == 45 && mh_ub(p, 1) == 45 && mh_ub(p, 2) == 115 &&
   mh_ub(p, 3) == 101 && mh_ub(p, 4) == 108 && mh_ub(p, 5) == 102 &&
   mh_ub(p, 6) == 116 && mh_ub(p, 7) == 101 && mh_ub(p, 8) == 115 &&
   mh_ub(p, 9) == 116 && mh_ub(p, 10) == 0) ? 1 : 0;

effect(mmap) fn mh_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = mh_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

effect(mmap) fn mh_has_nonws(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(mh_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  i < n ? 1 : 0;

effect(openat, read, close, mmap) fn mh_check_std_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "MANAGER_OPERATING_STANDARD.md\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mh_has_nonws(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

effect(openat, read, close, mmap) fn mh_check_comm_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "COMMUNICATION_STANDARD.md\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mh_has_nonws(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

effect(openat, read, close) fn mh_check_opt_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/office-managers-governance/current/Office Managers/shared/manager_hygiene.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

effect(openat, read, close, mmap, write, exit_group) fn mh_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"IO_ERR\"}\n", 87) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = mh_check_std_fd(rfd, buf) in
    let c1 = c0 == 0 ? mh_check_comm_fd(rfd, buf) : c0 in
    let _cd = sys_close(rfd) in
    let c_all = (c1 == 0 && check_opt == 1) ? mh_check_opt_py(buf) : c1 in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"PRECHECK_OK\"}\n", 91) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"DRIFT\"}\n", 86) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

effect(mmap, write, exit_group) fn mh_selftest(buf:int) -> int =
  let _0 = mh_sb(buf, 0, 32) in
  let _1 = mh_sb(buf, 1, 9) in
  let _2 = mh_sb(buf, 2, 35) in
  let ok0 = mh_has_nonws(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = mh_sb(buf, 0, 32) in
  let _4 = mh_sb(buf, 1, 10) in
  let bad0 = mh_has_nonws(buf, 2 + ((_3 + _4) & 0)) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"selftest\":\"PASS\"}\n", 87) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"selftest\":\"FAIL\"}\n", 88) in
    sys_exit(1 + (w & 0))
  );

effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && mh_is_selftest(cli_argv_ptr(1)) == 1) ? mh_selftest(buf) :
  argc == 1 ? mh_check_root(sys_openat(0 - 100, "/a0/usr/projects/Office Managers\0", 196608, 0), 1, buf) :
  argc == 2 ? mh_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_manager_hygiene_guard\",\"salt\":136922,\"state\":\"ARGS_ERR\"}\n", 89) in
    sys_exit(2 + (w & 0))
  );
