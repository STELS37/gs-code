// tools/gs-logistics-guard/de3_office_hard_boundary_promoter_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B4 (salt=136540)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for office-manager-hard-boundary-promoter.timer (2min).
// Modes:
//   --selftest
//   (no args)    -> canonical /var/lib/mcp-webagents/office-manager-attestation + /opt source checks
//   <att_dir>    -> explicit attestation directory (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn hb_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn hb_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn hb_is_selftest(p:int) -> int =
  (hb_ub(p, 0) == 45 && hb_ub(p, 1) == 45 && hb_ub(p, 2) == 115 &&
   hb_ub(p, 3) == 101 && hb_ub(p, 4) == 108 && hb_ub(p, 5) == 102 &&
   hb_ub(p, 6) == 116 && hb_ub(p, 7) == 101 && hb_ub(p, 8) == 115 &&
   hb_ub(p, 9) == 116 && hb_ub(p, 10) == 0) ? 1 : 0;

/// Skips leading ASCII whitespace bytes at current buffer position.
effect(mmap) fn hb_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = hb_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks whether trimmed buffer content starts with a JSON object brace.
effect(mmap) fn hb_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(hb_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && hb_ub(b, i) == 123) ? 1 : 0;

/// Validates hard boundary promoter tokens JSON under dir fd dfd.
effect(openat, read, close, mmap) fn hb_check_tokens_fd(dfd:int, buf:int) -> int =
  let fd = sys_openat(dfd, "refresh-tokens.json\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (hb_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + (_c & 0)
  );

/// Validates optional attestation script accessibility.
effect(openat, read, close) fn hb_check_att_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/mcp-webagents/current/src/mcp_webagents/office_manager_attestation.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Validates optional promoter script accessibility.
effect(openat, read, close) fn hb_check_prom_py(buf:int) -> int =
  let fd = sys_openat(0 - 100, "/opt/office-managers-governance/current/Office Managers/shared/governance/hard_boundary_promoter.py\0", 131072, 0) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Validates office hard boundary promoter directory invariants.
effect(openat, read, close, mmap, write, exit_group) fn hb_check_dir(dfd:int, check_opt:int, buf:int) -> int =
  dfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_hard_boundary_promoter_guard\",\"salt\":136540,\"state\":\"IO_ERR\"}\n", 94) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_tok = hb_check_tokens_fd(dfd, buf) in
    let _cd = sys_close(dfd) in
    let c_att = (c_tok == 0 && check_opt == 1) ? hb_check_att_py(buf) : c_tok in
    let c_all = (c_att == 0 && check_opt == 1) ? hb_check_prom_py(buf) : c_att in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_hard_boundary_promoter_guard\",\"salt\":136540,\"state\":\"PRECHECK_OK\"}\n", 98) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_hard_boundary_promoter_guard\",\"salt\":136540,\"state\":\"DRIFT\"}\n", 93) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Runs built-in self-tests for hard boundary promoter guard checks.
effect(mmap, write, exit_group) fn hb_selftest(buf:int) -> int =
  let _0 = hb_sb(buf, 0, 32) in
  let _1 = hb_sb(buf, 1, 9) in
  let _2 = hb_sb(buf, 2, 123) in
  let ok0 = hb_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = hb_sb(buf, 0, 91) in
  let bad0 = hb_is_json_obj_start(buf, 1 + (_3 & 0)) in
  let _4 = hb_sb(buf, 0, 10) in
  let bad1 = hb_is_json_obj_start(buf, 1 + (_4 & 0)) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_office_hard_boundary_promoter_guard\",\"salt\":136540,\"selftest\":\"PASS\"}\n", 94) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_hard_boundary_promoter_guard\",\"salt\":136540,\"selftest\":\"FAIL\"}\n", 95) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching hard boundary promoter guard or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && hb_is_selftest(cli_argv_ptr(1)) == 1) ? hb_selftest(buf) :
  argc == 1 ? hb_check_dir(sys_openat(0 - 100, "/var/lib/mcp-webagents/office-manager-attestation\0", 196608, 0), 1, buf) :
  argc == 2 ? hb_check_dir(sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), 0, buf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_office_hard_boundary_promoter_guard\",\"salt\":136540,\"state\":\"ARGS_ERR\"}\n", 96) in
    sys_exit(2 + (w & 0))
  );
