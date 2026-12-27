// tools/gs-logistics-guard/de3_logistics_outreach_oleg_provider_reprobe_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-BATCH8 (salt=137422)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for logistics-outreach-oleg-provider-reprobe.service (1min).
// Verifies logistics-outreach-oleg.env (O_NOFOLLOW, non-empty, contents never emitted) and provider_reprobe.py.
// Modes:
//   --selftest
//   (no args)   -> canonical de3 paths
//   <dir_root>  -> explicit directory containing logistics-outreach-oleg.env (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn opr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn opr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn opr_is_selftest(p:int) -> int =
  (opr_ub(p, 0) == 45 && opr_ub(p, 1) == 45 && opr_ub(p, 2) == 115 &&
   opr_ub(p, 3) == 101 && opr_ub(p, 4) == 108 && opr_ub(p, 5) == 102 &&
   opr_ub(p, 6) == 116 && opr_ub(p, 7) == 101 && opr_ub(p, 8) == 115 &&
   opr_ub(p, 9) == 116 && opr_ub(p, 10) == 0) ? 1 : 0;

/// Returns 1 when read byte count n is strictly positive.
effect(mmap) fn opr_is_nonempty(n:int) -> int = n > 0 ? 1 : 0;

/// Validates outreach provider reprobe environment file under root fd rfd.
effect(openat, read, close, mmap) fn opr_check_env_fd(rfd:int, buf:int) -> int =
  let fd = sys_openat(rfd, "logistics-outreach-oleg.env\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 16) in
    let _c = sys_close(fd) in
    (opr_is_nonempty(n) == 1 ? 0 : 1) + (_c & 0)
  );

/// Validates optional outreach provider reprobe artifact slot 0.
effect(openat, read, close) fn opr_check_opt0(buf:int) -> int =
  let dfd = sys_openat(0 - 100, "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src\0", 196608, 0) in
  dfd < 0 ? 1 : (
    let fd = sys_openat(dfd, "provider_reprobe.py\0", 131072, 0) in
    let _cd = sys_close(dfd) in
    fd < 0 ? (1 + (_cd & 0)) : (
      let n = sys_read(fd, buf, 64) in
      let _c = sys_close(fd) in
      (n > 0 ? 0 : 1) + ((_c + _cd) & 0)
    )
  );

/// Validates outreach provider reprobe root directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn opr_check_root(rfd:int, check_opt:int, buf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_outreach_oleg_provider_reprobe_guard\",\"salt\":137422,\"state\":\"IO_ERR\"}\n", 105) in
    sys_exit(2 + (w & 0))
  ) : (
    let c0 = opr_check_env_fd(rfd, buf) in
    let _cd = sys_close(rfd) in
    let co0 = (c0 == 0 && check_opt == 1) ? opr_check_opt0(buf) : c0 in
    co0 == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_outreach_oleg_provider_reprobe_guard\",\"salt\":137422,\"state\":\"PRECHECK_OK\"}\n", 109) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_outreach_oleg_provider_reprobe_guard\",\"salt\":137422,\"state\":\"DRIFT\"}\n", 104) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for provider reprobe guard checks.
effect(mmap, write, exit_group) fn opr_selftest(buf:int) -> int =
  let _0 = opr_sb(buf, 0, 65) in
  let ok0 = opr_is_nonempty(1 + (_0 & 0)) in
  let bad0 = opr_is_nonempty(0) in
  (ok0 == 1 && bad0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_outreach_oleg_provider_reprobe_guard\",\"salt\":137422,\"selftest\":\"PASS\"}\n", 105) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_outreach_oleg_provider_reprobe_guard\",\"salt\":137422,\"selftest\":\"FAIL\"}\n", 106) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching provider reprobe guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && opr_is_selftest(cli_argv_ptr(1)) == 1) ? opr_selftest(buf) :
  argc == 1 ? opr_check_root(sys_openat(0 - 100, "/etc\0", 196608, 0), 1, buf) :
  argc == 2 ? opr_check_root(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_outreach_oleg_provider_reprobe_guard\",\"salt\":137422,\"state\":\"ARGS_ERR\"}\n", 107) in
    sys_exit(2 + (w & 0))
  );
