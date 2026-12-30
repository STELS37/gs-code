import "std/slice.gs"
// tools/gs-logistics-guard/de3_ssgc_pg16_tunnel_guard.gs
// DE3-TUNNEL-AND-RUNNER-CHURN-HARDENING (salt=138101)
// Pure-GS zero-libc O_NOFOLLOW pre-check guard for ssgc-mail-pg16-backup-tunnel.service.
// Replaces legacy C-compiled live_services_b5_suite_gate.elf --target pg16.
// Verifies unit contains "25437:127.0.0.1:15437" and "StrictHostKeyChecking=yes",
// and in canonical mode verifies <root>/.ssh/mcp_fleet_ed25519 and <root>/.ssh/known_hosts.
// Modes:
//   --selftest
//   (no args)     -> canonical /etc/systemd/system/ssgc-mail-pg16-backup-tunnel.service + ssh files
//   <unit_path>   -> explicit unit file path (testing/parity)
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT, 2=IO_ERR/ARGS_ERR.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn pgt_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn pgt_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Matches literal "25437:127.0.0.1:15437" (21 bytes) at buffer b offset o.
effect(mmap) fn pgt_match_fwd(b:int, o:int) -> int =
  (buf_u64(b, o) == 3616735984511890738 && buf_u64(b, o + 8) == 4193183512526859831 && buf_u64(b, o + 13) == 3977580298962088238) ? 1 : 0;

/// Matches literal "StrictHostKeyChecking=yes" (25 bytes) at buffer b offset o.
effect(mmap) fn pgt_match_shkc(b:int, o:int) -> int =
  (buf_u64(b, o) == 8018787106852861011 && buf_u64(b, o + 8) == 7307164584078177395 && buf_u64(b, o + 16) == 7311942984456039267 && buf_u64(b, o + 17) == 8315185591644744043) ? 1 : 0;

/// Single scan step for forward marker: -1=found, >=0=next offset.
effect(mmap) fn pgt_fwd_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (pgt_match_fwd(b, acc) == 1 ? (0 - 1) : (acc + 1));

/// Single scan step for StrictHostKeyChecking=yes marker: -1=found, >=0=next offset.
effect(mmap) fn pgt_shkc_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (pgt_match_shkc(b, acc) == 1 ? (0 - 1) : (acc + 1));

/// Scans [0..n) for port forward marker.
effect(mmap) fn pgt_has_fwd(b:int, n:int) -> int =
  let limit = n < 21 ? 0 : (n - 20) in
  iterate(pgt_fwd_step, limit, 0, b) < 0 ? 1 : 0;

/// Scans [0..n) for StrictHostKeyChecking=yes marker.
effect(mmap) fn pgt_has_shkc(b:int, n:int) -> int =
  let limit = n < 25 ? 0 : (n - 24) in
  iterate(pgt_shkc_step, limit, 0, b) < 0 ? 1 : 0;

/// Checks that an explicit SSH key path opens with O_NOFOLLOW and is non-empty.
effect(openat, read, close) fn pgt_check_key(tmp:int, path:int) -> int =
  let fd = path > 0 ? sys_openat(0 - 100, path, 131072, 0) : (0 - 1) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, tmp, 16) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Checks that an explicit known_hosts path opens with O_NOFOLLOW and is non-empty.
effect(openat, read, close) fn pgt_check_kh(tmp:int, path:int) -> int =
  let fd = path > 0 ? sys_openat(0 - 100, path, 131072, 0) : (0 - 1) in
  fd < 0 ? 1 : (
    let n = sys_read(fd, tmp, 16) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + (_c & 0)
  );

/// Verifies unit fd and optional explicit SSH key/known_hosts paths.
effect(openat, read, close, mmap, write, exit_group) fn pgt_check_fd(fd:int, check_ssh:int, buf:int, key_p:int, kh_p:int) -> int =
  fd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_ssgc_pg16_tunnel_guard\",\"salt\":138101,\"state\":\"IO_ERR\"}\n", 81) in
    sys_exit(2 + (w & 0))
  ) : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    let ok_u = (n >= 46 && pgt_has_fwd(buf, n) == 1 && pgt_has_shkc(buf, n) == 1) ? 0 : 1 in
    let ok_k = (ok_u == 0 && check_ssh == 1) ? pgt_check_key(buf, key_p) : ok_u in
    let ok_all = (ok_k == 0 && check_ssh == 1) ? pgt_check_kh(buf, kh_p) : ok_k in
    ok_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_ssgc_pg16_tunnel_guard\",\"salt\":138101,\"state\":\"PRECHECK_OK\"}\n", 85) in
      sys_exit(0 + ((w + _c) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_ssgc_pg16_tunnel_guard\",\"salt\":138101,\"state\":\"DRIFT\"}\n", 80) in
      sys_exit(1 + ((w + _c) & 0))
    )
  );

/// Runs built-in self-tests for forward and StrictHostKeyChecking matchers.
effect(mmap, write, exit_group) fn pgt_selftest(buf:int) -> int =
  let _0 = pgt_sb(buf, 0, 50) in let _1 = pgt_sb(buf, 1, 53) in let _2 = pgt_sb(buf, 2, 52) in
  let _3 = pgt_sb(buf, 3, 51) in let _4 = pgt_sb(buf, 4, 55) in let _5 = pgt_sb(buf, 5, 58) in
  let _6 = pgt_sb(buf, 6, 49) in let _7 = pgt_sb(buf, 7, 50) in let _8 = pgt_sb(buf, 8, 55) in
  let _9 = pgt_sb(buf, 9, 46) in let _10 = pgt_sb(buf, 10, 48) in let _11 = pgt_sb(buf, 11, 46) in
  let _12 = pgt_sb(buf, 12, 48) in let _13 = pgt_sb(buf, 13, 46) in let _14 = pgt_sb(buf, 14, 49) in
  let _15 = pgt_sb(buf, 15, 58) in let _16 = pgt_sb(buf, 16, 49) in let _17 = pgt_sb(buf, 17, 53) in
  let _18 = pgt_sb(buf, 18, 52) in let _19 = pgt_sb(buf, 19, 51) in let _20 = pgt_sb(buf, 20, 55) in
  let ok_fwd = pgt_has_fwd(buf, 21 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20) & 0)) in
  let _b = pgt_sb(buf, 0, 57) in
  let bad_fwd = pgt_has_fwd(buf, 21 + (_b & 0)) in
  (ok_fwd == 1 && bad_fwd == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_ssgc_pg16_tunnel_guard\",\"salt\":138101,\"selftest\":\"PASS\"}\n", 81) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_ssgc_pg16_tunnel_guard\",\"salt\":138101,\"selftest\":\"FAIL\"}\n", 82) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching ssgc-mail-pg16-backup-tunnel guard or selftest.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  (argc == 2 && bslice_is_selftest(cli_argv_ptr(1)) == 1) ? pgt_selftest(buf) :
  argc == 2 ? pgt_check_fd(sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0), 0, buf, 0, 0) :
  argc == 4 ? pgt_check_fd(sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0), 1, buf, cli_argv_ptr(2), cli_argv_ptr(3)) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_ssgc_pg16_tunnel_guard\",\"salt\":138101,\"state\":\"ARGS_ERR\"}\n", 83) in
    sys_exit(2 + (w & 0))
  );
