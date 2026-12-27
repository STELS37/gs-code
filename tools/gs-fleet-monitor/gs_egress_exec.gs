// tools/gs-fleet-monitor/gs_egress_exec.gs
// Canonical pure-GS zero-libc egress profile validator & runner contract.
// Salt: 131721 (GS-EGRESS-EXEC-RUNTIME-PROFILE-CLI-V1; prior 131221)
// Replaces manual paired systemd drop-ins (20-socks5-proxy.conf + 30-direct-egress.conf).
//
// CLI:
//   gs_egress_exec --help | -h
//   gs_egress_exec --selftest
//   gs_egress_exec --profile <ati-direct-first|gpb-ru-only|leasing-ru-only>
//                  [--direct-ok|--direct-down] [--proxy-ok|--proxy-down|--proxy-timeout]
//   (no args: runs --selftest for backward compatibility)
//   gs_egress_exec --wal-compact [--dry-run] [--selftest] [--wal-path <abs>] [--threshold-bytes <n>]
//
// Profiles (profile_id):
//   1 = ati-direct-first  (primary: direct, fallback: socks5h://127.0.0.1:18983)
//   2 = gpb-ru-only       (fail-closed: socks5h://127.0.0.1:18983 only)
//   3 = leasing-ru-only   (fail-closed: socks5h://127.0.0.1:18181 only)
//
// Structured reason codes:
//   0 = direct_ok
//   1 = proxy_ok
//   2 = direct_fallback
//   3 = proxy_timeout
//   4 = ru_only_refused
//   5 = invalid_profile_or_contract

import "std/net_contract.gs"
import "std/policy-eval.gs"

fn egress_expected_port(profile_id: int) -> int =
  (profile_id == 1) ? 18983 :
  (profile_id == 2) ? 18983 :
  (profile_id == 3) ? 18181 : 0;

fn egress_validate_contract(profile_id: int, proxy_port: int, timeout_ms: int,
                            direct_ok: int, proxy_ok: int, proxy_timed_out: int) -> int =
  let p_ok = std_in_range(profile_id, 1, 3) in
  let b_ok = std_bool_all3(std_is_bool(direct_ok), std_is_bool(proxy_ok), std_is_bool(proxy_timed_out)) in
  let port_rc = netc_check_ipv4_port(127, 0, 0, 1, proxy_port) in
  let to_rc = netc_check_timeout(timeout_ms) in
  let exp_port = egress_expected_port(profile_id) in
  (p_ok != 1 || b_ok != 1 || port_rc != 0 || to_rc != 0 || timeout_ms <= 0 || proxy_port != exp_port) ? 5 : 0;

fn eval_egress_profile(profile_id: int, proxy_port: int, timeout_ms: int,
                       direct_ok: int, proxy_ok: int, proxy_timed_out: int) -> int =
  let vr = egress_validate_contract(profile_id, proxy_port, timeout_ms, direct_ok, proxy_ok, proxy_timed_out) in
  (vr != 0) ? 5 :
  (profile_id == 1) ? (
    (direct_ok == 1) ? 0 :
    (proxy_ok == 1) ? 2 :
    (proxy_timed_out == 1) ? 3 : 3
  ) : (
    (proxy_ok == 1) ? 1 :
    (proxy_timed_out == 1) ? 3 : 4
  );

// Map eval_egress_profile reason code to process exit code (fail-closed):
//   0 (direct_ok), 1 (proxy_ok), 2 (direct_fallback) -> 0
//   3 (proxy_timeout) -> 3
//   4 (ru_only_refused) -> 4
//   5 (invalid_profile_or_contract) -> 5
fn egress_exit_code(reason_code: int) -> int =
  (reason_code == 0 || reason_code == 1 || reason_code == 2) ? 0 :
  (reason_code == 3) ? 3 :
  (reason_code == 4) ? 4 : 5;

fn egress_is_h_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 104 &&
   (cli_argv_byte(idx, 2) & 255) == 0) ? 1 : 0;

fn egress_is_help_flag(idx: int) -> int =
  (egress_is_h_flag(idx) == 1) ? 1 :
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 104 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 108 &&
   (cli_argv_byte(idx, 5) & 255) == 112 &&
   (cli_argv_byte(idx, 6) & 255) == 0) ? 1 : 0;

fn egress_is_selftest_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 108 &&
   (cli_argv_byte(idx, 5) & 255) == 102 &&
   (cli_argv_byte(idx, 6) & 255) == 116 &&
   (cli_argv_byte(idx, 7) & 255) == 101 &&
   (cli_argv_byte(idx, 8) & 255) == 115 &&
   (cli_argv_byte(idx, 9) & 255) == 116 &&
   (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

fn egress_is_profile_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 112 &&
   (cli_argv_byte(idx, 3) & 255) == 114 &&
   (cli_argv_byte(idx, 4) & 255) == 111 &&
   (cli_argv_byte(idx, 5) & 255) == 102 &&
   (cli_argv_byte(idx, 6) & 255) == 105 &&
   (cli_argv_byte(idx, 7) & 255) == 108 &&
   (cli_argv_byte(idx, 8) & 255) == 101 &&
   (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

fn egress_is_direct_ok_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 100 &&
   (cli_argv_byte(idx, 3) & 255) == 105 &&
   (cli_argv_byte(idx, 4) & 255) == 114 &&
   (cli_argv_byte(idx, 5) & 255) == 101 &&
   (cli_argv_byte(idx, 6) & 255) == 99 &&
   (cli_argv_byte(idx, 7) & 255) == 116 &&
   (cli_argv_byte(idx, 8) & 255) == 45 &&
   (cli_argv_byte(idx, 9) & 255) == 111 &&
   (cli_argv_byte(idx, 10) & 255) == 107 &&
   (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;

fn egress_is_direct_down_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 100 &&
   (cli_argv_byte(idx, 3) & 255) == 105 &&
   (cli_argv_byte(idx, 4) & 255) == 114 &&
   (cli_argv_byte(idx, 5) & 255) == 101 &&
   (cli_argv_byte(idx, 6) & 255) == 99 &&
   (cli_argv_byte(idx, 7) & 255) == 116 &&
   (cli_argv_byte(idx, 8) & 255) == 45 &&
   (cli_argv_byte(idx, 9) & 255) == 100 &&
   (cli_argv_byte(idx, 10) & 255) == 111 &&
   (cli_argv_byte(idx, 11) & 255) == 119 &&
   (cli_argv_byte(idx, 12) & 255) == 110 &&
   (cli_argv_byte(idx, 13) & 255) == 0) ? 1 : 0;

fn egress_is_proxy_ok_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 112 &&
   (cli_argv_byte(idx, 3) & 255) == 114 &&
   (cli_argv_byte(idx, 4) & 255) == 111 &&
   (cli_argv_byte(idx, 5) & 255) == 120 &&
   (cli_argv_byte(idx, 6) & 255) == 121 &&
   (cli_argv_byte(idx, 7) & 255) == 45 &&
   (cli_argv_byte(idx, 8) & 255) == 111 &&
   (cli_argv_byte(idx, 9) & 255) == 107 &&
   (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

fn egress_is_proxy_down_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 112 &&
   (cli_argv_byte(idx, 3) & 255) == 114 &&
   (cli_argv_byte(idx, 4) & 255) == 111 &&
   (cli_argv_byte(idx, 5) & 255) == 120 &&
   (cli_argv_byte(idx, 6) & 255) == 121 &&
   (cli_argv_byte(idx, 7) & 255) == 45 &&
   (cli_argv_byte(idx, 8) & 255) == 100 &&
   (cli_argv_byte(idx, 9) & 255) == 111 &&
   (cli_argv_byte(idx, 10) & 255) == 119 &&
   (cli_argv_byte(idx, 11) & 255) == 110 &&
   (cli_argv_byte(idx, 12) & 255) == 0) ? 1 : 0;

fn egress_is_proxy_timeout_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 112 &&
   (cli_argv_byte(idx, 3) & 255) == 114 &&
   (cli_argv_byte(idx, 4) & 255) == 111 &&
   (cli_argv_byte(idx, 5) & 255) == 120 &&
   (cli_argv_byte(idx, 6) & 255) == 121 &&
   (cli_argv_byte(idx, 7) & 255) == 45 &&
   (cli_argv_byte(idx, 8) & 255) == 116 &&
   (cli_argv_byte(idx, 9) & 255) == 105 &&
   (cli_argv_byte(idx, 10) & 255) == 109 &&
   (cli_argv_byte(idx, 11) & 255) == 101 &&
   (cli_argv_byte(idx, 12) & 255) == 111 &&
   (cli_argv_byte(idx, 13) & 255) == 117 &&
   (cli_argv_byte(idx, 14) & 255) == 116 &&
   (cli_argv_byte(idx, 15) & 255) == 0) ? 1 : 0;

fn egress_parse_profile_id(idx: int) -> int =
  let is_ati = ((cli_argv_byte(idx, 0) & 255) == 97 &&
                (cli_argv_byte(idx, 1) & 255) == 116 &&
                (cli_argv_byte(idx, 2) & 255) == 105 &&
                (cli_argv_byte(idx, 3) & 255) == 45 &&
                (cli_argv_byte(idx, 4) & 255) == 100 &&
                (cli_argv_byte(idx, 5) & 255) == 105 &&
                (cli_argv_byte(idx, 6) & 255) == 114 &&
                (cli_argv_byte(idx, 7) & 255) == 101 &&
                (cli_argv_byte(idx, 8) & 255) == 99 &&
                (cli_argv_byte(idx, 9) & 255) == 116 &&
                (cli_argv_byte(idx, 10) & 255) == 45 &&
                (cli_argv_byte(idx, 11) & 255) == 102 &&
                (cli_argv_byte(idx, 12) & 255) == 105 &&
                (cli_argv_byte(idx, 13) & 255) == 114 &&
                (cli_argv_byte(idx, 14) & 255) == 115 &&
                (cli_argv_byte(idx, 15) & 255) == 116 &&
                (cli_argv_byte(idx, 16) & 255) == 0) ? 1 : 0 in
  let is_gpb = ((cli_argv_byte(idx, 0) & 255) == 103 &&
                (cli_argv_byte(idx, 1) & 255) == 112 &&
                (cli_argv_byte(idx, 2) & 255) == 98 &&
                (cli_argv_byte(idx, 3) & 255) == 45 &&
                (cli_argv_byte(idx, 4) & 255) == 114 &&
                (cli_argv_byte(idx, 5) & 255) == 117 &&
                (cli_argv_byte(idx, 6) & 255) == 45 &&
                (cli_argv_byte(idx, 7) & 255) == 111 &&
                (cli_argv_byte(idx, 8) & 255) == 110 &&
                (cli_argv_byte(idx, 9) & 255) == 108 &&
                (cli_argv_byte(idx, 10) & 255) == 121 &&
                (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0 in
  let is_lsg = ((cli_argv_byte(idx, 0) & 255) == 108 &&
                (cli_argv_byte(idx, 1) & 255) == 101 &&
                (cli_argv_byte(idx, 2) & 255) == 97 &&
                (cli_argv_byte(idx, 3) & 255) == 115 &&
                (cli_argv_byte(idx, 4) & 255) == 105 &&
                (cli_argv_byte(idx, 5) & 255) == 110 &&
                (cli_argv_byte(idx, 6) & 255) == 103 &&
                (cli_argv_byte(idx, 7) & 255) == 45 &&
                (cli_argv_byte(idx, 8) & 255) == 114 &&
                (cli_argv_byte(idx, 9) & 255) == 117 &&
                (cli_argv_byte(idx, 10) & 255) == 45 &&
                (cli_argv_byte(idx, 11) & 255) == 111 &&
                (cli_argv_byte(idx, 12) & 255) == 110 &&
                (cli_argv_byte(idx, 13) & 255) == 108 &&
                (cli_argv_byte(idx, 14) & 255) == 121 &&
                (cli_argv_byte(idx, 15) & 255) == 0) ? 1 : 0 in
  (is_ati == 1) ? 1 : (is_gpb == 1) ? 2 : (is_lsg == 1) ? 3 : 0;

// Apply one optional CLI state flag at argv[idx]; returns packed bits or -1 on unknown flag:
//   bit 0: direct_ok (0/1), bit 1: proxy_ok (0/1), bit 2: proxy_timed_out (0/1)
fn egress_apply_opt(idx: int, state: int) -> int =
  (state < 0) ? (0 - 1) : (
    let d_ok = state & 1 in
    let p_ok = (state >> 1) & 1 in
    let p_to = (state >> 2) & 1 in
    (egress_is_direct_ok_flag(idx) == 1) ? (1 | (p_ok << 1) | (p_to << 2)) :
    (egress_is_direct_down_flag(idx) == 1) ? ((p_ok << 1) | (p_to << 2)) :
    (egress_is_proxy_ok_flag(idx) == 1) ? (d_ok | 2) :
    (egress_is_proxy_down_flag(idx) == 1) ? (d_ok | (p_to << 2)) :
    (egress_is_proxy_timeout_flag(idx) == 1) ? (d_ok | 4) :
    (0 - 1)
  );

fn egress_selftest(seed: int) -> int =
  let z = seed & 0 in
  // ati-direct-first (1, port 18983)
  let e0 = (eval_egress_profile(1, 18983, 8000, 1, 0, 0) == 0) ? 0 : 1 in
  let e1 = (eval_egress_profile(1, 18983, 8000, 1, 1, 0) == 0) ? 0 : 2 in
  let e2 = (eval_egress_profile(1, 18983, 8000, 0, 1, 0) == 2) ? 0 : 4 in
  let e3 = (eval_egress_profile(1, 18983, 8000, 0, 0, 1) == 3) ? 0 : 8 in
  // gpb-ru-only (2, port 18983) - fail-closed, never falls back to direct
  let e4 = (eval_egress_profile(2, 18983, 8000, 0, 1, 0) == 1) ? 0 : 16 in
  let e5 = (eval_egress_profile(2, 18983, 8000, 1, 0, 0) == 4) ? 0 : 32 in
  let e6 = (eval_egress_profile(2, 18983, 8000, 1, 0, 1) == 3) ? 0 : 64 in
  // leasing-ru-only (3, port 18181) - fail-closed, never falls back to direct
  let e7 = (eval_egress_profile(3, 18181, 8000, 0, 1, 0) == 1) ? 0 : 128 in
  let e8 = (eval_egress_profile(3, 18181, 8000, 1, 0, 0) == 4) ? 0 : 256 in
  let e9 = (eval_egress_profile(3, 18181, 8000, 1, 0, 1) == 3) ? 0 : 512 in
  // contract & port-binding rejections
  let e10 = (eval_egress_profile(3, 18983, 8000, 0, 1, 0) == 5) ? 0 : 1024 in
  let e11 = (eval_egress_profile(4, 18983, 8000, 0, 1, 0) == 5) ? 0 : 2048 in
  let e12 = (eval_egress_profile(1, 18983, 0, 1, 0, 0) == 5) ? 0 : 4096 in
  let e13 = (eval_egress_profile(2, 18983, 8000, 2, 1, 0) == 5) ? 0 : 8192 in
  // exit-code mapping contract (fail-closed)
  let e14 = (egress_exit_code(0) == 0 && egress_exit_code(1) == 0 && egress_exit_code(2) == 0) ? 0 : 16384 in
  let e15 = (egress_exit_code(3) == 3) ? 0 : 32768 in
  let e16 = (egress_exit_code(4) == 4) ? 0 : 65536 in
  let e17 = (egress_exit_code(5) == 5) ? 0 : 131072 in
  e0 | e1 | e2 | e3 | e4 | e5 | e6 | e7 | e8 | e9 | e10 | e11 | e12 | e13 | e14 | e15 | e16 | e17 | z;

effect(fs_rw) fn emit_invalid() -> int =
  let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"code\":5,\"reason\":\"invalid_profile_or_contract\"}\n", 99) in
  sys_exit(5 + (o & 0));

effect(fs_rw) fn emit_profile_result(profile_id: int, reason_code: int) -> int =
  let ec = egress_exit_code(reason_code) in
  (profile_id == 1 && reason_code == 0) ? (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"ati-direct-first\",\"code\":0,\"reason\":\"direct_ok\"}\n", 109) in
    sys_exit(ec + (o & 0))
  ) :
  (profile_id == 1 && reason_code == 2) ? (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"ati-direct-first\",\"code\":2,\"reason\":\"direct_fallback\"}\n", 115) in
    sys_exit(ec + (o & 0))
  ) :
  (profile_id == 1 && reason_code == 3) ? (
    let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"ati-direct-first\",\"code\":3,\"reason\":\"proxy_timeout\"}\n", 114) in
    sys_exit(ec + (o & 0))
  ) :
  (profile_id == 2 && reason_code == 1) ? (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"gpb-ru-only\",\"code\":1,\"reason\":\"proxy_ok\"}\n", 103) in
    sys_exit(ec + (o & 0))
  ) :
  (profile_id == 2 && reason_code == 3) ? (
    let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"gpb-ru-only\",\"code\":3,\"reason\":\"proxy_timeout\"}\n", 109) in
    sys_exit(ec + (o & 0))
  ) :
  (profile_id == 2 && reason_code == 4) ? (
    let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"gpb-ru-only\",\"code\":4,\"reason\":\"ru_only_refused\"}\n", 111) in
    sys_exit(ec + (o & 0))
  ) :
  (profile_id == 3 && reason_code == 1) ? (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"leasing-ru-only\",\"code\":1,\"reason\":\"proxy_ok\"}\n", 107) in
    sys_exit(ec + (o & 0))
  ) :
  (profile_id == 3 && reason_code == 3) ? (
    let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"leasing-ru-only\",\"code\":3,\"reason\":\"proxy_timeout\"}\n", 113) in
    sys_exit(ec + (o & 0))
  ) :
  (profile_id == 3 && reason_code == 4) ? (
    let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"profile\":\"leasing-ru-only\",\"code\":4,\"reason\":\"ru_only_refused\"}\n", 115) in
    sys_exit(ec + (o & 0))
  ) :
  emit_invalid();

effect(fs_rw) fn run_selftest() -> int =
  let mask = egress_selftest(131721) in
  (mask != 0) ? (
    let e = sys_write(2, "GS_EGRESS_EXEC=SELFTEST_FAIL\n", 29) in
    sys_exit(2 + (e & 0))
  ) : (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-egress-exec\",\"salt\":131721,\"mode\":\"selftest\",\"profiles\":3,\"assertions\":18,\"codes\":[\"direct_ok\",\"proxy_ok\",\"direct_fallback\",\"proxy_timeout\",\"ru_only_refused\",\"invalid_profile_or_contract\"]}\n", 212) in
    sys_exit(0 + (o & 0))
  );

effect(fs_rw) fn run_profile_cli(argc: int) -> int =
  (argc < 3 || argc > 6) ? emit_invalid() : (
    let pid = egress_parse_profile_id(2) in
    (pid == 0) ? emit_invalid() : (
      let s0 = (pid == 1) ? 1 : 0 in
      let s1 = (argc >= 4) ? egress_apply_opt(3, s0) : s0 in
      let s2 = (argc >= 5) ? egress_apply_opt(4, s1) : s1 in
      let s3 = (argc >= 6) ? egress_apply_opt(5, s2) : s2 in
      (s3 < 0) ? emit_invalid() : (
        let d_ok = s3 & 1 in
        let p_ok = (s3 >> 1) & 1 in
        let p_to = (s3 >> 2) & 1 in
        let rc = eval_egress_profile(pid, egress_expected_port(pid), 8000, d_ok, p_ok, p_to) in
        emit_profile_result(pid, rc)
      )
    )
  );


// --- mcp-wal-compact zero-libc gate & direct execve (Slice 1) ---
effect(mmap)
/// Writes byte v into buffer b at offset i and returns 0 for data-dependency chaining.
fn wc_wb(b: int, i: int, v: int) -> int = let r = buf_set_byte(b, i, v & 255) in r & 0;

effect(mmap)
/// Reads unsigned byte at offset i from buffer b.
fn wc_rb(b: int, i: int) -> int = buf_byte(b, i) & 255;

effect(mmap)
/// Copies NUL-terminated argv[idx] into dst (max 511 bytes) and returns length.
fn wc_argv_step(i: int, k: int, idx: int, dst: int) -> int =
  let c = cli_argv_byte(idx, i) & 255 in
  let u = wc_wb(dst, i, c) in
  c == 0 ? i : i + 1 + u;

effect(mmap)
/// Copies NUL-terminated argv[idx] into dst and returns its byte length.
fn wc_argv_copy(idx: int, dst: int) -> int =
  let n = iterate(wc_argv_step, 511, 0, idx, dst) in
  let z = wc_wb(dst, n, 0) in
  n + (z & 0);

effect(mmap)
/// Exact NUL-terminated match for `--wal-compact` (13 bytes).
fn wc_is_wal_compact(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 &&
   (cli_argv_byte(idx,2)&255)==119 && (cli_argv_byte(idx,3)&255)==97 &&
   (cli_argv_byte(idx,4)&255)==108 && (cli_argv_byte(idx,5)&255)==45 &&
   (cli_argv_byte(idx,6)&255)==99 && (cli_argv_byte(idx,7)&255)==111 &&
   (cli_argv_byte(idx,8)&255)==109 && (cli_argv_byte(idx,9)&255)==112 &&
   (cli_argv_byte(idx,10)&255)==97 && (cli_argv_byte(idx,11)&255)==99 &&
   (cli_argv_byte(idx,12)&255)==116 && (cli_argv_byte(idx,13)&255)==0) ? 1 : 0;

effect(mmap)
/// Exact NUL-terminated match for `--dry-run` (9 bytes).
fn wc_is_dry_run(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 &&
   (cli_argv_byte(idx,2)&255)==100 && (cli_argv_byte(idx,3)&255)==114 &&
   (cli_argv_byte(idx,4)&255)==121 && (cli_argv_byte(idx,5)&255)==45 &&
   (cli_argv_byte(idx,6)&255)==114 && (cli_argv_byte(idx,7)&255)==117 &&
   (cli_argv_byte(idx,8)&255)==110 && (cli_argv_byte(idx,9)&255)==0) ? 1 : 0;

effect(mmap)
/// Exact NUL-terminated match for `--wal-path` (10 bytes).
fn wc_is_wal_path(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 &&
   (cli_argv_byte(idx,2)&255)==119 && (cli_argv_byte(idx,3)&255)==97 &&
   (cli_argv_byte(idx,4)&255)==108 && (cli_argv_byte(idx,5)&255)==45 &&
   (cli_argv_byte(idx,6)&255)==112 && (cli_argv_byte(idx,7)&255)==97 &&
   (cli_argv_byte(idx,8)&255)==116 && (cli_argv_byte(idx,9)&255)==104 &&
   (cli_argv_byte(idx,10)&255)==0) ? 1 : 0;

effect(mmap)
/// Exact NUL-terminated match for `--threshold-bytes` (17 bytes).
fn wc_is_threshold_bytes(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 &&
   (cli_argv_byte(idx,2)&255)==116 && (cli_argv_byte(idx,3)&255)==104 &&
   (cli_argv_byte(idx,4)&255)==114 && (cli_argv_byte(idx,5)&255)==101 &&
   (cli_argv_byte(idx,6)&255)==115 && (cli_argv_byte(idx,7)&255)==104 &&
   (cli_argv_byte(idx,8)&255)==111 && (cli_argv_byte(idx,9)&255)==108 &&
   (cli_argv_byte(idx,10)&255)==100 && (cli_argv_byte(idx,11)&255)==45 &&
   (cli_argv_byte(idx,12)&255)==98 && (cli_argv_byte(idx,13)&255)==121 &&
   (cli_argv_byte(idx,14)&255)==116 && (cli_argv_byte(idx,15)&255)==101 &&
   (cli_argv_byte(idx,16)&255)==115 && (cli_argv_byte(idx,17)&255)==0) ? 1 : 0;

effect(mmap)
/// Rejects relative paths or `..` traversal components in path buffer p[0..n].
fn wc_path_dotdot_step(acc: int, i: int, p: int, n: int) -> int =
  acc != 0 ? 1 : (
    i >= n ? 0 : (
      (wc_rb(p, i) == 46 && wc_rb(p, i + 1) == 46 &&
       (i == 0 || wc_rb(p, i - 1) == 47) &&
       (i + 2 >= n || wc_rb(p, i + 2) == 47)) ? 1 : 0
    )
  );

effect(mmap)
/// Returns 1 iff p[0..n] is a non-empty absolute path without `..` segments.
fn wc_path_safe_abs(p: int, n: int) -> int =
  (n <= 1 || n >= 511 || wc_rb(p, 0) != 47) ? 0 :
  (iterate(wc_path_dotdot_step, n, 0, p, n) == 0 ? 1 : 0);

effect(mmap)
/// Strict decimal parser step for uint64 threshold bytes; returns -1 on invalid digit or overflow.
fn wc_parse_u64_step(acc: int, i: int, p: int, n: int) -> int =
  acc < 0 ? acc : (
    i >= n ? acc : (
      let c = wc_rb(p, i) in
      (c < 48 || c > 57) ? (0 - 1) : (
        acc > 1717986918 ? (0 - 1) : (acc * 10 + (c - 48))
      )
    )
  );

effect(mmap)
/// Parses strict positive decimal threshold in [1 .. 17179869184] (16 GiB), or returns -1.
fn wc_parse_threshold(p: int, n: int) -> int =
  (n <= 0 || n > 12) ? (0 - 1) : (
    let v = iterate(wc_parse_u64_step, n, 0, p, n) in
    (v >= 1 && v <= 17179869184) ? v : (0 - 1)
  );

effect(mmap)
/// Evaluates WAL size decision: 0=below_threshold, 1=would_compact (dry-run), 2=exec_compact.
fn wc_decide(size: int, threshold: int, dry_run: int) -> int =
  size < threshold ? 0 : (dry_run == 1 ? 1 : 2);

effect(mmap)
/// Writes default admission-fence.wal path.
fn wc_put_wal_default(dst: int) -> int =
  let z0 = wc_wb(dst,0,47)|wc_wb(dst,1,97)|wc_wb(dst,2,48)|wc_wb(dst,3,47)|wc_wb(dst,4,117)|wc_wb(dst,5,115)|wc_wb(dst,6,114)|wc_wb(dst,7,47) in
  let z1 = wc_wb(dst,8,112)|wc_wb(dst,9,114)|wc_wb(dst,10,111)|wc_wb(dst,11,106)|wc_wb(dst,12,101)|wc_wb(dst,13,99)|wc_wb(dst,14,116)|wc_wb(dst,15,115) in
  let z2 = wc_wb(dst,16,47)|wc_wb(dst,17,109)|wc_wb(dst,18,99)|wc_wb(dst,19,112)|wc_wb(dst,20,95)|wc_wb(dst,21,119)|wc_wb(dst,22,101)|wc_wb(dst,23,98) in
  let z3 = wc_wb(dst,24,97)|wc_wb(dst,25,103)|wc_wb(dst,26,101)|wc_wb(dst,27,110)|wc_wb(dst,28,116)|wc_wb(dst,29,115)|wc_wb(dst,30,47)|wc_wb(dst,31,114) in
  let z4 = wc_wb(dst,32,117)|wc_wb(dst,33,110)|wc_wb(dst,34,116)|wc_wb(dst,35,105)|wc_wb(dst,36,109)|wc_wb(dst,37,101)|wc_wb(dst,38,47)|wc_wb(dst,39,101) in
  let z5 = wc_wb(dst,40,120)|wc_wb(dst,41,101)|wc_wb(dst,42,99)|wc_wb(dst,43,45)|wc_wb(dst,44,100)|wc_wb(dst,45,117)|wc_wb(dst,46,114)|wc_wb(dst,47,97) in
  let z6 = wc_wb(dst,48,98)|wc_wb(dst,49,108)|wc_wb(dst,50,101)|wc_wb(dst,51,45)|wc_wb(dst,52,119)|wc_wb(dst,53,97)|wc_wb(dst,54,108)|wc_wb(dst,55,47) in
  let z7 = wc_wb(dst,56,97)|wc_wb(dst,57,100)|wc_wb(dst,58,109)|wc_wb(dst,59,105)|wc_wb(dst,60,115)|wc_wb(dst,61,115)|wc_wb(dst,62,105)|wc_wb(dst,63,111) in
  let z8 = wc_wb(dst,64,110)|wc_wb(dst,65,45)|wc_wb(dst,66,102)|wc_wb(dst,67,101)|wc_wb(dst,68,110)|wc_wb(dst,69,99)|wc_wb(dst,70,101)|wc_wb(dst,71,46) in
  let z9 = wc_wb(dst,72,119)|wc_wb(dst,73,97)|wc_wb(dst,74,108)|wc_wb(dst,75,0) in
  (z0|z1|z2|z3|z4|z5|z6|z7|z8|z9) & 0;

effect(mmap)
/// Writes control-plane venv python path.
fn wc_put_py1(dst: int) -> int =
  let z0 = wc_wb(dst,0,47)|wc_wb(dst,1,118)|wc_wb(dst,2,97)|wc_wb(dst,3,114)|wc_wb(dst,4,47)|wc_wb(dst,5,116)|wc_wb(dst,6,109)|wc_wb(dst,7,112) in
  let z1 = wc_wb(dst,8,47)|wc_wb(dst,9,109)|wc_wb(dst,10,99)|wc_wb(dst,11,112)|wc_wb(dst,12,45)|wc_wb(dst,13,119)|wc_wb(dst,14,101)|wc_wb(dst,15,98) in
  let z2 = wc_wb(dst,16,97)|wc_wb(dst,17,103)|wc_wb(dst,18,101)|wc_wb(dst,19,110)|wc_wb(dst,20,116)|wc_wb(dst,21,115)|wc_wb(dst,22,47)|wc_wb(dst,23,99) in
  let z3 = wc_wb(dst,24,111)|wc_wb(dst,25,110)|wc_wb(dst,26,116)|wc_wb(dst,27,114)|wc_wb(dst,28,111)|wc_wb(dst,29,108)|wc_wb(dst,30,45)|wc_wb(dst,31,112) in
  let z4 = wc_wb(dst,32,108)|wc_wb(dst,33,97)|wc_wb(dst,34,110)|wc_wb(dst,35,101)|wc_wb(dst,36,47)|wc_wb(dst,37,99)|wc_wb(dst,38,117)|wc_wb(dst,39,114) in
  let z5 = wc_wb(dst,40,114)|wc_wb(dst,41,101)|wc_wb(dst,42,110)|wc_wb(dst,43,116)|wc_wb(dst,44,47)|wc_wb(dst,45,118)|wc_wb(dst,46,101)|wc_wb(dst,47,110) in
  let z6 = wc_wb(dst,48,118)|wc_wb(dst,49,47)|wc_wb(dst,50,98)|wc_wb(dst,51,105)|wc_wb(dst,52,110)|wc_wb(dst,53,47)|wc_wb(dst,54,112)|wc_wb(dst,55,121) in
  let z7 = wc_wb(dst,56,116)|wc_wb(dst,57,104)|wc_wb(dst,58,111)|wc_wb(dst,59,110)|wc_wb(dst,60,0) in
  (z0|z1|z2|z3|z4|z5|z6|z7) & 0;

effect(mmap)
/// Writes fallback venv python path.
fn wc_put_py2(dst: int) -> int =
  let z0 = wc_wb(dst,0,47)|wc_wb(dst,1,111)|wc_wb(dst,2,112)|wc_wb(dst,3,116)|wc_wb(dst,4,47)|wc_wb(dst,5,109)|wc_wb(dst,6,99)|wc_wb(dst,7,112) in
  let z1 = wc_wb(dst,8,45)|wc_wb(dst,9,119)|wc_wb(dst,10,101)|wc_wb(dst,11,98)|wc_wb(dst,12,97)|wc_wb(dst,13,103)|wc_wb(dst,14,101)|wc_wb(dst,15,110) in
  let z2 = wc_wb(dst,16,116)|wc_wb(dst,17,115)|wc_wb(dst,18,47)|wc_wb(dst,19,118)|wc_wb(dst,20,101)|wc_wb(dst,21,110)|wc_wb(dst,22,118)|wc_wb(dst,23,47) in
  let z3 = wc_wb(dst,24,98)|wc_wb(dst,25,105)|wc_wb(dst,26,110)|wc_wb(dst,27,47)|wc_wb(dst,28,112)|wc_wb(dst,29,121)|wc_wb(dst,30,116)|wc_wb(dst,31,104) in
  let z4 = wc_wb(dst,32,111)|wc_wb(dst,33,110)|wc_wb(dst,34,0) in
  (z0|z1|z2|z3|z4) & 0;

effect(mmap)
/// Writes `-c` python flag.
fn wc_put_dash_c(dst: int) -> int =
  let z0 = wc_wb(dst,0,45)|wc_wb(dst,1,99)|wc_wb(dst,2,0) in
  (z0) & 0;

effect(mmap)
/// Writes inline compact_exec_wal Python driver string.
fn wc_put_pycode(dst: int) -> int =
  let z0 = wc_wb(dst,0,105)|wc_wb(dst,1,109)|wc_wb(dst,2,112)|wc_wb(dst,3,111)|wc_wb(dst,4,114)|wc_wb(dst,5,116)|wc_wb(dst,6,32)|wc_wb(dst,7,106) in
  let z1 = wc_wb(dst,8,115)|wc_wb(dst,9,111)|wc_wb(dst,10,110)|wc_wb(dst,11,44)|wc_wb(dst,12,115)|wc_wb(dst,13,121)|wc_wb(dst,14,115)|wc_wb(dst,15,59) in
  let z2 = wc_wb(dst,16,102)|wc_wb(dst,17,114)|wc_wb(dst,18,111)|wc_wb(dst,19,109)|wc_wb(dst,20,32)|wc_wb(dst,21,109)|wc_wb(dst,22,99)|wc_wb(dst,23,112) in
  let z3 = wc_wb(dst,24,95)|wc_wb(dst,25,119)|wc_wb(dst,26,101)|wc_wb(dst,27,98)|wc_wb(dst,28,97)|wc_wb(dst,29,103)|wc_wb(dst,30,101)|wc_wb(dst,31,110) in
  let z4 = wc_wb(dst,32,116)|wc_wb(dst,33,115)|wc_wb(dst,34,46)|wc_wb(dst,35,101)|wc_wb(dst,36,120)|wc_wb(dst,37,101)|wc_wb(dst,38,99)|wc_wb(dst,39,95) in
  let z5 = wc_wb(dst,40,119)|wc_wb(dst,41,97)|wc_wb(dst,42,108)|wc_wb(dst,43,32)|wc_wb(dst,44,105)|wc_wb(dst,45,109)|wc_wb(dst,46,112)|wc_wb(dst,47,111) in
  let z6 = wc_wb(dst,48,114)|wc_wb(dst,49,116)|wc_wb(dst,50,32)|wc_wb(dst,51,99)|wc_wb(dst,52,111)|wc_wb(dst,53,109)|wc_wb(dst,54,112)|wc_wb(dst,55,97) in
  let z7 = wc_wb(dst,56,99)|wc_wb(dst,57,116)|wc_wb(dst,58,95)|wc_wb(dst,59,101)|wc_wb(dst,60,120)|wc_wb(dst,61,101)|wc_wb(dst,62,99)|wc_wb(dst,63,95) in
  let z8 = wc_wb(dst,64,119)|wc_wb(dst,65,97)|wc_wb(dst,66,108)|wc_wb(dst,67,59)|wc_wb(dst,68,114)|wc_wb(dst,69,61)|wc_wb(dst,70,99)|wc_wb(dst,71,111) in
  let z9 = wc_wb(dst,72,109)|wc_wb(dst,73,112)|wc_wb(dst,74,97)|wc_wb(dst,75,99)|wc_wb(dst,76,116)|wc_wb(dst,77,95)|wc_wb(dst,78,101)|wc_wb(dst,79,120) in
  let z10 = wc_wb(dst,80,101)|wc_wb(dst,81,99)|wc_wb(dst,82,95)|wc_wb(dst,83,119)|wc_wb(dst,84,97)|wc_wb(dst,85,108)|wc_wb(dst,86,40)|wc_wb(dst,87,41) in
  let z11 = wc_wb(dst,88,59)|wc_wb(dst,89,112)|wc_wb(dst,90,114)|wc_wb(dst,91,105)|wc_wb(dst,92,110)|wc_wb(dst,93,116)|wc_wb(dst,94,40)|wc_wb(dst,95,106) in
  let z12 = wc_wb(dst,96,115)|wc_wb(dst,97,111)|wc_wb(dst,98,110)|wc_wb(dst,99,46)|wc_wb(dst,100,100)|wc_wb(dst,101,117)|wc_wb(dst,102,109)|wc_wb(dst,103,112) in
  let z13 = wc_wb(dst,104,115)|wc_wb(dst,105,40)|wc_wb(dst,106,114)|wc_wb(dst,107,44)|wc_wb(dst,108,115)|wc_wb(dst,109,111)|wc_wb(dst,110,114)|wc_wb(dst,111,116) in
  let z14 = wc_wb(dst,112,95)|wc_wb(dst,113,107)|wc_wb(dst,114,101)|wc_wb(dst,115,121)|wc_wb(dst,116,115)|wc_wb(dst,117,61)|wc_wb(dst,118,84)|wc_wb(dst,119,114) in
  let z15 = wc_wb(dst,120,117)|wc_wb(dst,121,101)|wc_wb(dst,122,41)|wc_wb(dst,123,41)|wc_wb(dst,124,59)|wc_wb(dst,125,115)|wc_wb(dst,126,121)|wc_wb(dst,127,115) in
  let z16 = wc_wb(dst,128,46)|wc_wb(dst,129,101)|wc_wb(dst,130,120)|wc_wb(dst,131,105)|wc_wb(dst,132,116)|wc_wb(dst,133,40)|wc_wb(dst,134,48)|wc_wb(dst,135,32) in
  let z17 = wc_wb(dst,136,105)|wc_wb(dst,137,102)|wc_wb(dst,138,32)|wc_wb(dst,139,114)|wc_wb(dst,140,46)|wc_wb(dst,141,103)|wc_wb(dst,142,101)|wc_wb(dst,143,116) in
  let z18 = wc_wb(dst,144,40)|wc_wb(dst,145,39)|wc_wb(dst,146,111)|wc_wb(dst,147,107)|wc_wb(dst,148,39)|wc_wb(dst,149,41)|wc_wb(dst,150,32)|wc_wb(dst,151,101) in
  let z19 = wc_wb(dst,152,108)|wc_wb(dst,153,115)|wc_wb(dst,154,101)|wc_wb(dst,155,32)|wc_wb(dst,156,49)|wc_wb(dst,157,41)|wc_wb(dst,158,0) in
  (z0|z1|z2|z3|z4|z5|z6|z7|z8|z9|z10|z11|z12|z13|z14|z15|z16|z17|z18|z19) & 0;

effect(mmap)
/// Writes control-plane MCP_WEBAGENTS_ROOT env entry.
fn wc_put_r1(dst: int) -> int =
  let z0 = wc_wb(dst,0,77)|wc_wb(dst,1,67)|wc_wb(dst,2,80)|wc_wb(dst,3,95)|wc_wb(dst,4,87)|wc_wb(dst,5,69)|wc_wb(dst,6,66)|wc_wb(dst,7,65) in
  let z1 = wc_wb(dst,8,71)|wc_wb(dst,9,69)|wc_wb(dst,10,78)|wc_wb(dst,11,84)|wc_wb(dst,12,83)|wc_wb(dst,13,95)|wc_wb(dst,14,82)|wc_wb(dst,15,79) in
  let z2 = wc_wb(dst,16,79)|wc_wb(dst,17,84)|wc_wb(dst,18,61)|wc_wb(dst,19,47)|wc_wb(dst,20,118)|wc_wb(dst,21,97)|wc_wb(dst,22,114)|wc_wb(dst,23,47) in
  let z3 = wc_wb(dst,24,116)|wc_wb(dst,25,109)|wc_wb(dst,26,112)|wc_wb(dst,27,47)|wc_wb(dst,28,109)|wc_wb(dst,29,99)|wc_wb(dst,30,112)|wc_wb(dst,31,45) in
  let z4 = wc_wb(dst,32,119)|wc_wb(dst,33,101)|wc_wb(dst,34,98)|wc_wb(dst,35,97)|wc_wb(dst,36,103)|wc_wb(dst,37,101)|wc_wb(dst,38,110)|wc_wb(dst,39,116) in
  let z5 = wc_wb(dst,40,115)|wc_wb(dst,41,47)|wc_wb(dst,42,99)|wc_wb(dst,43,111)|wc_wb(dst,44,110)|wc_wb(dst,45,116)|wc_wb(dst,46,114)|wc_wb(dst,47,111) in
  let z6 = wc_wb(dst,48,108)|wc_wb(dst,49,45)|wc_wb(dst,50,112)|wc_wb(dst,51,108)|wc_wb(dst,52,97)|wc_wb(dst,53,110)|wc_wb(dst,54,101)|wc_wb(dst,55,47) in
  let z7 = wc_wb(dst,56,99)|wc_wb(dst,57,117)|wc_wb(dst,58,114)|wc_wb(dst,59,114)|wc_wb(dst,60,101)|wc_wb(dst,61,110)|wc_wb(dst,62,116)|wc_wb(dst,63,47) in
  let z8 = wc_wb(dst,64,114)|wc_wb(dst,65,101)|wc_wb(dst,66,108)|wc_wb(dst,67,101)|wc_wb(dst,68,97)|wc_wb(dst,69,115)|wc_wb(dst,70,101)|wc_wb(dst,71,0) in
  (z0|z1|z2|z3|z4|z5|z6|z7|z8) & 0;

effect(mmap)
/// Writes fallback MCP_WEBAGENTS_ROOT env entry.
fn wc_put_r2(dst: int) -> int =
  let z0 = wc_wb(dst,0,77)|wc_wb(dst,1,67)|wc_wb(dst,2,80)|wc_wb(dst,3,95)|wc_wb(dst,4,87)|wc_wb(dst,5,69)|wc_wb(dst,6,66)|wc_wb(dst,7,65) in
  let z1 = wc_wb(dst,8,71)|wc_wb(dst,9,69)|wc_wb(dst,10,78)|wc_wb(dst,11,84)|wc_wb(dst,12,83)|wc_wb(dst,13,95)|wc_wb(dst,14,82)|wc_wb(dst,15,79) in
  let z2 = wc_wb(dst,16,79)|wc_wb(dst,17,84)|wc_wb(dst,18,61)|wc_wb(dst,19,47)|wc_wb(dst,20,111)|wc_wb(dst,21,112)|wc_wb(dst,22,116)|wc_wb(dst,23,47) in
  let z3 = wc_wb(dst,24,109)|wc_wb(dst,25,99)|wc_wb(dst,26,112)|wc_wb(dst,27,45)|wc_wb(dst,28,119)|wc_wb(dst,29,101)|wc_wb(dst,30,98)|wc_wb(dst,31,97) in
  let z4 = wc_wb(dst,32,103)|wc_wb(dst,33,101)|wc_wb(dst,34,110)|wc_wb(dst,35,116)|wc_wb(dst,36,115)|wc_wb(dst,37,47)|wc_wb(dst,38,99)|wc_wb(dst,39,117) in
  let z5 = wc_wb(dst,40,114)|wc_wb(dst,41,114)|wc_wb(dst,42,101)|wc_wb(dst,43,110)|wc_wb(dst,44,116)|wc_wb(dst,45,0) in
  (z0|z1|z2|z3|z4|z5) & 0;

effect(mmap)
/// Writes control-plane PYTHONPATH env entry.
fn wc_put_pp1(dst: int) -> int =
  let z0 = wc_wb(dst,0,80)|wc_wb(dst,1,89)|wc_wb(dst,2,84)|wc_wb(dst,3,72)|wc_wb(dst,4,79)|wc_wb(dst,5,78)|wc_wb(dst,6,80)|wc_wb(dst,7,65) in
  let z1 = wc_wb(dst,8,84)|wc_wb(dst,9,72)|wc_wb(dst,10,61)|wc_wb(dst,11,47)|wc_wb(dst,12,118)|wc_wb(dst,13,97)|wc_wb(dst,14,114)|wc_wb(dst,15,47) in
  let z2 = wc_wb(dst,16,116)|wc_wb(dst,17,109)|wc_wb(dst,18,112)|wc_wb(dst,19,47)|wc_wb(dst,20,109)|wc_wb(dst,21,99)|wc_wb(dst,22,112)|wc_wb(dst,23,45) in
  let z3 = wc_wb(dst,24,119)|wc_wb(dst,25,101)|wc_wb(dst,26,98)|wc_wb(dst,27,97)|wc_wb(dst,28,103)|wc_wb(dst,29,101)|wc_wb(dst,30,110)|wc_wb(dst,31,116) in
  let z4 = wc_wb(dst,32,115)|wc_wb(dst,33,47)|wc_wb(dst,34,99)|wc_wb(dst,35,111)|wc_wb(dst,36,110)|wc_wb(dst,37,116)|wc_wb(dst,38,114)|wc_wb(dst,39,111) in
  let z5 = wc_wb(dst,40,108)|wc_wb(dst,41,45)|wc_wb(dst,42,112)|wc_wb(dst,43,108)|wc_wb(dst,44,97)|wc_wb(dst,45,110)|wc_wb(dst,46,101)|wc_wb(dst,47,47) in
  let z6 = wc_wb(dst,48,99)|wc_wb(dst,49,117)|wc_wb(dst,50,114)|wc_wb(dst,51,114)|wc_wb(dst,52,101)|wc_wb(dst,53,110)|wc_wb(dst,54,116)|wc_wb(dst,55,47) in
  let z7 = wc_wb(dst,56,114)|wc_wb(dst,57,101)|wc_wb(dst,58,108)|wc_wb(dst,59,101)|wc_wb(dst,60,97)|wc_wb(dst,61,115)|wc_wb(dst,62,101)|wc_wb(dst,63,47) in
  let z8 = wc_wb(dst,64,115)|wc_wb(dst,65,114)|wc_wb(dst,66,99)|wc_wb(dst,67,0) in
  (z0|z1|z2|z3|z4|z5|z6|z7|z8) & 0;

effect(mmap)
/// Writes fallback PYTHONPATH env entry.
fn wc_put_pp2(dst: int) -> int =
  let z0 = wc_wb(dst,0,80)|wc_wb(dst,1,89)|wc_wb(dst,2,84)|wc_wb(dst,3,72)|wc_wb(dst,4,79)|wc_wb(dst,5,78)|wc_wb(dst,6,80)|wc_wb(dst,7,65) in
  let z1 = wc_wb(dst,8,84)|wc_wb(dst,9,72)|wc_wb(dst,10,61)|wc_wb(dst,11,47)|wc_wb(dst,12,111)|wc_wb(dst,13,112)|wc_wb(dst,14,116)|wc_wb(dst,15,47) in
  let z2 = wc_wb(dst,16,109)|wc_wb(dst,17,99)|wc_wb(dst,18,112)|wc_wb(dst,19,45)|wc_wb(dst,20,119)|wc_wb(dst,21,101)|wc_wb(dst,22,98)|wc_wb(dst,23,97) in
  let z3 = wc_wb(dst,24,103)|wc_wb(dst,25,101)|wc_wb(dst,26,110)|wc_wb(dst,27,116)|wc_wb(dst,28,115)|wc_wb(dst,29,47)|wc_wb(dst,30,99)|wc_wb(dst,31,117) in
  let z4 = wc_wb(dst,32,114)|wc_wb(dst,33,114)|wc_wb(dst,34,101)|wc_wb(dst,35,110)|wc_wb(dst,36,116)|wc_wb(dst,37,47)|wc_wb(dst,38,115)|wc_wb(dst,39,114) in
  let z5 = wc_wb(dst,40,99)|wc_wb(dst,41,0) in
  (z0|z1|z2|z3|z4|z5) & 0;

effect(mmap)
/// Writes MCP_WEBAGENTS_RUNTIME env entry.
fn wc_put_rt(dst: int) -> int =
  let z0 = wc_wb(dst,0,77)|wc_wb(dst,1,67)|wc_wb(dst,2,80)|wc_wb(dst,3,95)|wc_wb(dst,4,87)|wc_wb(dst,5,69)|wc_wb(dst,6,66)|wc_wb(dst,7,65) in
  let z1 = wc_wb(dst,8,71)|wc_wb(dst,9,69)|wc_wb(dst,10,78)|wc_wb(dst,11,84)|wc_wb(dst,12,83)|wc_wb(dst,13,95)|wc_wb(dst,14,82)|wc_wb(dst,15,85) in
  let z2 = wc_wb(dst,16,78)|wc_wb(dst,17,84)|wc_wb(dst,18,73)|wc_wb(dst,19,77)|wc_wb(dst,20,69)|wc_wb(dst,21,61)|wc_wb(dst,22,47)|wc_wb(dst,23,97) in
  let z3 = wc_wb(dst,24,48)|wc_wb(dst,25,47)|wc_wb(dst,26,117)|wc_wb(dst,27,115)|wc_wb(dst,28,114)|wc_wb(dst,29,47)|wc_wb(dst,30,112)|wc_wb(dst,31,114) in
  let z4 = wc_wb(dst,32,111)|wc_wb(dst,33,106)|wc_wb(dst,34,101)|wc_wb(dst,35,99)|wc_wb(dst,36,116)|wc_wb(dst,37,115)|wc_wb(dst,38,47)|wc_wb(dst,39,109) in
  let z5 = wc_wb(dst,40,99)|wc_wb(dst,41,112)|wc_wb(dst,42,95)|wc_wb(dst,43,119)|wc_wb(dst,44,101)|wc_wb(dst,45,98)|wc_wb(dst,46,97)|wc_wb(dst,47,103) in
  let z6 = wc_wb(dst,48,101)|wc_wb(dst,49,110)|wc_wb(dst,50,116)|wc_wb(dst,51,115)|wc_wb(dst,52,47)|wc_wb(dst,53,114)|wc_wb(dst,54,117)|wc_wb(dst,55,110) in
  let z7 = wc_wb(dst,56,116)|wc_wb(dst,57,105)|wc_wb(dst,58,109)|wc_wb(dst,59,101)|wc_wb(dst,60,0) in
  (z0|z1|z2|z3|z4|z5|z6|z7) & 0;

effect(mmap)
/// Writes PYTHONDONTWRITEBYTECODE=1 env entry.
fn wc_put_pybc(dst: int) -> int =
  let z0 = wc_wb(dst,0,80)|wc_wb(dst,1,89)|wc_wb(dst,2,84)|wc_wb(dst,3,72)|wc_wb(dst,4,79)|wc_wb(dst,5,78)|wc_wb(dst,6,68)|wc_wb(dst,7,79) in
  let z1 = wc_wb(dst,8,78)|wc_wb(dst,9,84)|wc_wb(dst,10,87)|wc_wb(dst,11,82)|wc_wb(dst,12,73)|wc_wb(dst,13,84)|wc_wb(dst,14,69)|wc_wb(dst,15,66) in
  let z2 = wc_wb(dst,16,89)|wc_wb(dst,17,84)|wc_wb(dst,18,69)|wc_wb(dst,19,67)|wc_wb(dst,20,79)|wc_wb(dst,21,68)|wc_wb(dst,22,69)|wc_wb(dst,23,61) in
  let z3 = wc_wb(dst,24,49)|wc_wb(dst,25,0) in
  (z0|z1|z2|z3) & 0;

effect(fs_rw, mmap)
/// Checks whether an executable path exists via O_RDONLY|O_NOFOLLOW|O_CLOEXEC openat.
fn wc_path_exists(p: int) -> int =
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? 0 : (let cl = sys_close(fd) in 1 + (cl & 0));

effect(fs_rw, mmap, execve)
/// Directly execves selected venv Python without /bin/sh or heredoc to run compact_exec_wal().
fn wc_exec_python(mem: int) -> int =
  let py_b = mem + 18432 in
  let dc_b = mem + 19456 in
  let pc_b = mem + 19520 in
  let rt_b = mem + 20480 in
  let r_b  = mem + 20992 in
  let pp_b = mem + 21504 in
  let bc_b = mem + 22016 in
  let argv = mem + 22528 in
  let envp = mem + 22784 in
  let u0 = wc_put_py1(py_b) in
  let use_gen = wc_path_exists(py_b + (u0 & 0)) in
  let u1 = use_gen == 1 ? wc_put_r1(r_b) : (wc_put_py2(py_b) | wc_put_r2(r_b)) in
  let u2 = use_gen == 1 ? wc_put_pp1(pp_b) : wc_put_pp2(pp_b) in
  let u3 = wc_put_dash_c(dc_b) | wc_put_pycode(pc_b) | wc_put_rt(rt_b) | wc_put_pybc(bc_b) in
  let a0 = buf_set_u64(argv, 0, py_b) | buf_set_u64(argv, 8, dc_b) | buf_set_u64(argv, 16, pc_b) | buf_set_u64(argv, 24, 0) in
  let e0 = buf_set_u64(envp, 0, r_b) | buf_set_u64(envp, 8, rt_b) | buf_set_u64(envp, 16, pp_b) | buf_set_u64(envp, 24, bc_b) | buf_set_u64(envp, 32, 0) in
  let ex = sys_execve(py_b + ((u1+u2+u3+a0+e0)&0), argv, envp) in
  let w = sys_write(2, "status=fail executed=false reason=execve_failed\n", 48) in
  sys_exit(127 + ((ex + w) & 0));

effect(fs_rw, mmap)
/// Runs 6 offline self-tests covering decision thresholds, path safety, and strict uint parsing.
fn wc_selftest(mem: int) -> int =
  let b = mem + 4096 in
  let d1 = wc_decide(47987355, 67108864, 0) in
  let d2 = wc_decide(67108864, 67108864, 1) in
  let d3 = wc_decide(67108864, 67108864, 0) in
  let u1 = wc_wb(b,0,47)|wc_wb(b,1,97)|wc_wb(b,2,47)|wc_wb(b,3,98)|wc_wb(b,4,0) in
  let p_ok = wc_path_safe_abs(b + (u1 & 0), 4) in
  let u2 = wc_wb(b,0,47)|wc_wb(b,1,97)|wc_wb(b,2,47)|wc_wb(b,3,46)|wc_wb(b,4,46)|wc_wb(b,5,47)|wc_wb(b,6,98)|wc_wb(b,7,0) in
  let p_bad = wc_path_safe_abs(b + (u2 & 0), 7) in
  let u3 = wc_wb(b,0,49)|wc_wb(b,1,48)|wc_wb(b,2,50)|wc_wb(b,3,52)|wc_wb(b,4,0) in
  let t_ok = wc_parse_threshold(b + (u3 & 0), 4) in
  let u4 = wc_wb(b,0,49)|wc_wb(b,1,120)|wc_wb(b,2,0) in
  let t_bad = wc_parse_threshold(b + (u4 & 0), 2) in
  let ok = (d1 == 0 && d2 == 1 && d3 == 2 && p_ok == 1 && p_bad == 0 && t_ok == 1024 && t_bad < 0) ? 1 : 0 in
  ok == 1 ? (let w = sys_write(1, "GS_WAL_COMPACT_SELFTEST=PASS cases=6/6\n", 39) in sys_exit(0 + (w & 0))) :
            (let w = sys_write(2, "GS_WAL_COMPACT_SELFTEST=FAIL\n", 29) in sys_exit(2 + (w & 0)));

effect(fs_rw, mmap)
/// Parses --wal-compact options into state buffer (idx, dry_run, selftest, err, threshold, wal_path).
fn wc_parse_opts_step(i: int, k: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? (
      let u1 = buf_set_u64(st, 8, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    egress_is_selftest_flag(cur) == 1 ? (
      let u1 = buf_set_u64(st, 16, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    wc_is_wal_path(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let plen = wc_argv_copy(cur + 1, mem + 1024) in
        wc_path_safe_abs(mem + 1024, plen) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 40, plen) in
          let u2 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2) & 0
        )
      )
    ) :
    wc_is_threshold_bytes(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let tlen = wc_argv_copy(cur + 1, mem + 2048) in
        let tv = wc_parse_threshold(mem + 2048, tlen) in
        tv < 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 32, tv) in
          let u2 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2) & 0
        )
      )
    ) :
    buf_set_u64(st, 24, 64)
  );

effect(fs_rw, mmap, execve)
/// Executes the fail-closed --wal-compact gate: O_NOFOLLOW+fstat size check before Python execve.
fn wc_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  let st = mem + 16384 in
  let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) in
  let z1 = buf_set_u64(st, 24, 0) | buf_set_u64(st, 32, 67108864) | buf_set_u64(st, 40, 0) in
  let z2 = wc_put_wal_default(mem + 1024) in
  let up = iterate(wc_parse_opts_step, argc, 0, argc, mem + ((z0 + z1 + z2) & 0)) in
  let err = buf_u64(st, 24 + (up & 0)) in
  err != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
    buf_u64(st, 16) == 1 ? wc_selftest(mem) : (
      let dry = buf_u64(st, 8) in
      let thr = buf_u64(st, 32) in
      let fd = sys_openat(0 - 100, mem + 1024, 655360, 0) in
      fd < 0 ? (let w = sys_write(2, "status=fail executed=false reason=open_failed\n", 46) in sys_exit(2 + (w & 0))) : (
        let sbuf = mem + 12288 in
        let fst = sys_fstat(fd, sbuf) in
        let cl = sys_close(fd) in
        fst != 0 ? (let w = sys_write(2, "status=fail executed=false reason=stat_failed\n", 46) in sys_exit(2 + ((cl + w) & 0))) : (
          let mode = buf_u64(sbuf, 24) & 61440 in
          mode != 32768 ? (let w = sys_write(2, "status=fail executed=false reason=not_regular_file\n", 51) in sys_exit(2 + ((cl + w) & 0))) : (
            let fsz = buf_u64(sbuf, 48) in
            let dec = wc_decide(fsz, thr, dry) in
            dec == 0 ? (let w = sys_write(1, "status=ok executed=false reason=below_threshold\n", 48) in sys_exit(0 + ((cl + w) & 0))) :
            dec == 1 ? (let w = sys_write(1, "status=ok executed=false reason=would_compact\n", 46) in sys_exit(0 + ((cl + w) & 0))) :
            wc_exec_python(mem)
          )
        )
      )
    )
  );


// ---- GlobalSystem mail cert renew orchestrator (--mail-cert-renew) ----
// Pure-GS zero-libc port of mail-cert-renew-targets.sh (28 LOC, 1004 B).
// Exit codes: 0=PASS/OK, 3=FAILED, 64=BAD_ARGS (fail-closed), 75=ALREADY_RUNNING.
/// Stores one masked byte into a scratch buffer.
effect(mmap) fn mcr_sb(b: int, o: int, v: int) -> int = buf_set_byte(b, o, v & 255);

/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --mail-cert-renew.
fn mcr_is_mode_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 97 && (cli_argv_byte(idx, 4) & 255) == 105 && (cli_argv_byte(idx, 5) & 255) == 108 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 99 && (cli_argv_byte(idx, 8) & 255) == 101 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 114 && (cli_argv_byte(idx, 13) & 255) == 101 && (cli_argv_byte(idx, 14) & 255) == 110 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 119 && (cli_argv_byte(idx, 17) & 255) == 0) ? 1 : 0;
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --dry-run.
fn mcr_is_dry_run_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 100 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 121 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 114 && (cli_argv_byte(idx, 7) & 255) == 117 && (cli_argv_byte(idx, 8) & 255) == 110 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --selftest.
fn mcr_is_selftest_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 108 && (cli_argv_byte(idx, 5) & 255) == 102 && (cli_argv_byte(idx, 6) & 255) == 116 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 115 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Writes NUL-terminated string (mcr_put_lock_path) into dst.
effect(mmap) fn mcr_put_lock_path(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 114) + mcr_sb(dst, 2, 117) + mcr_sb(dst, 3, 110) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 99) in
  let z2 = mcr_sb(dst, 8, 107) + mcr_sb(dst, 9, 47) + mcr_sb(dst, 10, 103) + mcr_sb(dst, 11, 108) in
  let z3 = mcr_sb(dst, 12, 111) + mcr_sb(dst, 13, 98) + mcr_sb(dst, 14, 97) + mcr_sb(dst, 15, 108) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 121) + mcr_sb(dst, 18, 115) + mcr_sb(dst, 19, 116) in
  let z5 = mcr_sb(dst, 20, 101) + mcr_sb(dst, 21, 109) + mcr_sb(dst, 22, 45) + mcr_sb(dst, 23, 109) in
  let z6 = mcr_sb(dst, 24, 97) + mcr_sb(dst, 25, 105) + mcr_sb(dst, 26, 108) + mcr_sb(dst, 27, 45) in
  let z7 = mcr_sb(dst, 28, 99) + mcr_sb(dst, 29, 101) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 116) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 114) + mcr_sb(dst, 34, 101) + mcr_sb(dst, 35, 110) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 119) + mcr_sb(dst, 38, 46) + mcr_sb(dst, 39, 108) in
  let z10 = mcr_sb(dst, 40, 111) + mcr_sb(dst, 41, 99) + mcr_sb(dst, 42, 107) + mcr_sb(dst, 43, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;
/// Writes NUL-terminated string (mcr_put_conf_mail) into dst.
effect(mmap) fn mcr_put_conf_mail(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 101) + mcr_sb(dst, 2, 116) + mcr_sb(dst, 3, 99) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 116) in
  let z2 = mcr_sb(dst, 8, 115) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 110) + mcr_sb(dst, 11, 99) in
  let z3 = mcr_sb(dst, 12, 114) + mcr_sb(dst, 13, 121) + mcr_sb(dst, 14, 112) + mcr_sb(dst, 15, 116) in
  let z4 = mcr_sb(dst, 16, 47) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 110) in
  let z5 = mcr_sb(dst, 20, 101) + mcr_sb(dst, 21, 119) + mcr_sb(dst, 22, 97) + mcr_sb(dst, 23, 108) in
  let z6 = mcr_sb(dst, 24, 47) + mcr_sb(dst, 25, 109) + mcr_sb(dst, 26, 97) + mcr_sb(dst, 27, 105) in
  let z7 = mcr_sb(dst, 28, 108) + mcr_sb(dst, 29, 46) + mcr_sb(dst, 30, 103) + mcr_sb(dst, 31, 108) in
  let z8 = mcr_sb(dst, 32, 111) + mcr_sb(dst, 33, 98) + mcr_sb(dst, 34, 97) + mcr_sb(dst, 35, 108) in
  let z9 = mcr_sb(dst, 36, 115) + mcr_sb(dst, 37, 121) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 109) + mcr_sb(dst, 42, 46) + mcr_sb(dst, 43, 99) in
  let z11 = mcr_sb(dst, 44, 99) + mcr_sb(dst, 45, 46) + mcr_sb(dst, 46, 99) + mcr_sb(dst, 47, 111) in
  let z12 = mcr_sb(dst, 48, 110) + mcr_sb(dst, 49, 102) + mcr_sb(dst, 50, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;
/// Writes NUL-terminated string (mcr_put_conf_test) into dst.
effect(mmap) fn mcr_put_conf_test(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 101) + mcr_sb(dst, 2, 116) + mcr_sb(dst, 3, 99) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 116) in
  let z2 = mcr_sb(dst, 8, 115) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 110) + mcr_sb(dst, 11, 99) in
  let z3 = mcr_sb(dst, 12, 114) + mcr_sb(dst, 13, 121) + mcr_sb(dst, 14, 112) + mcr_sb(dst, 15, 116) in
  let z4 = mcr_sb(dst, 16, 47) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 110) in
  let z5 = mcr_sb(dst, 20, 101) + mcr_sb(dst, 21, 119) + mcr_sb(dst, 22, 97) + mcr_sb(dst, 23, 108) in
  let z6 = mcr_sb(dst, 24, 47) + mcr_sb(dst, 25, 109) + mcr_sb(dst, 26, 97) + mcr_sb(dst, 27, 105) in
  let z7 = mcr_sb(dst, 28, 108) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 116) + mcr_sb(dst, 33, 46) + mcr_sb(dst, 34, 103) + mcr_sb(dst, 35, 108) in
  let z9 = mcr_sb(dst, 36, 111) + mcr_sb(dst, 37, 98) + mcr_sb(dst, 38, 97) + mcr_sb(dst, 39, 108) in
  let z10 = mcr_sb(dst, 40, 115) + mcr_sb(dst, 41, 121) + mcr_sb(dst, 42, 115) + mcr_sb(dst, 43, 116) in
  let z11 = mcr_sb(dst, 44, 101) + mcr_sb(dst, 45, 109) + mcr_sb(dst, 46, 46) + mcr_sb(dst, 47, 99) in
  let z12 = mcr_sb(dst, 48, 99) + mcr_sb(dst, 49, 46) + mcr_sb(dst, 50, 99) + mcr_sb(dst, 51, 111) in
  let z13 = mcr_sb(dst, 52, 110) + mcr_sb(dst, 53, 102) + mcr_sb(dst, 54, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;
/// Writes NUL-terminated string (mcr_put_host_mail) into dst.
effect(mmap) fn mcr_put_host_mail(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 109) + mcr_sb(dst, 1, 97) + mcr_sb(dst, 2, 105) + mcr_sb(dst, 3, 108) in
  let z1 = mcr_sb(dst, 4, 46) + mcr_sb(dst, 5, 103) + mcr_sb(dst, 6, 108) + mcr_sb(dst, 7, 111) in
  let z2 = mcr_sb(dst, 8, 98) + mcr_sb(dst, 9, 97) + mcr_sb(dst, 10, 108) + mcr_sb(dst, 11, 115) in
  let z3 = mcr_sb(dst, 12, 121) + mcr_sb(dst, 13, 115) + mcr_sb(dst, 14, 116) + mcr_sb(dst, 15, 101) in
  let z4 = mcr_sb(dst, 16, 109) + mcr_sb(dst, 17, 46) + mcr_sb(dst, 18, 99) + mcr_sb(dst, 19, 99) in
  let z5 = mcr_sb(dst, 20, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;
/// Writes NUL-terminated string (mcr_put_host_test) into dst.
effect(mmap) fn mcr_put_host_test(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 109) + mcr_sb(dst, 1, 97) + mcr_sb(dst, 2, 105) + mcr_sb(dst, 3, 108) in
  let z1 = mcr_sb(dst, 4, 116) + mcr_sb(dst, 5, 101) + mcr_sb(dst, 6, 115) + mcr_sb(dst, 7, 116) in
  let z2 = mcr_sb(dst, 8, 46) + mcr_sb(dst, 9, 103) + mcr_sb(dst, 10, 108) + mcr_sb(dst, 11, 111) in
  let z3 = mcr_sb(dst, 12, 98) + mcr_sb(dst, 13, 97) + mcr_sb(dst, 14, 108) + mcr_sb(dst, 15, 115) in
  let z4 = mcr_sb(dst, 16, 121) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 116) + mcr_sb(dst, 19, 101) in
  let z5 = mcr_sb(dst, 20, 109) + mcr_sb(dst, 21, 46) + mcr_sb(dst, 22, 99) + mcr_sb(dst, 23, 99) in
  let z6 = mcr_sb(dst, 24, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;
/// Writes NUL-terminated string (mcr_put_certbot) into dst.
effect(mmap) fn mcr_put_certbot(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 117) + mcr_sb(dst, 2, 115) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 98) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 110) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 99) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 116) + mcr_sb(dst, 13, 98) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 116) in
  let z4 = mcr_sb(dst, 16, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;
/// Writes NUL-terminated string (mcr_put_arg_renew) into dst.
effect(mmap) fn mcr_put_arg_renew(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 114) + mcr_sb(dst, 1, 101) + mcr_sb(dst, 2, 110) + mcr_sb(dst, 3, 101) in
  let z1 = mcr_sb(dst, 4, 119) + mcr_sb(dst, 5, 0) in
  (z0 + z1) & 0;
/// Writes NUL-terminated string (mcr_put_arg_cname) into dst.
effect(mmap) fn mcr_put_arg_cname(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 45) + mcr_sb(dst, 1, 45) + mcr_sb(dst, 2, 99) + mcr_sb(dst, 3, 101) in
  let z1 = mcr_sb(dst, 4, 114) + mcr_sb(dst, 5, 116) + mcr_sb(dst, 6, 45) + mcr_sb(dst, 7, 110) in
  let z2 = mcr_sb(dst, 8, 97) + mcr_sb(dst, 9, 109) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 0) in
  (z0 + z1 + z2) & 0;
/// Writes NUL-terminated string (mcr_put_arg_ni) into dst.
effect(mmap) fn mcr_put_arg_ni(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 45) + mcr_sb(dst, 1, 45) + mcr_sb(dst, 2, 110) + mcr_sb(dst, 3, 111) in
  let z1 = mcr_sb(dst, 4, 110) + mcr_sb(dst, 5, 45) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 110) in
  let z2 = mcr_sb(dst, 8, 116) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 97) in
  let z3 = mcr_sb(dst, 12, 99) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 105) + mcr_sb(dst, 15, 118) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;
/// Writes NUL-terminated string (mcr_put_arg_nrs) into dst.
effect(mmap) fn mcr_put_arg_nrs(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 45) + mcr_sb(dst, 1, 45) + mcr_sb(dst, 2, 110) + mcr_sb(dst, 3, 111) in
  let z1 = mcr_sb(dst, 4, 45) + mcr_sb(dst, 5, 114) + mcr_sb(dst, 6, 97) + mcr_sb(dst, 7, 110) in
  let z2 = mcr_sb(dst, 8, 100) + mcr_sb(dst, 9, 111) + mcr_sb(dst, 10, 109) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 108) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 101) in
  let z4 = mcr_sb(dst, 16, 112) + mcr_sb(dst, 17, 45) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 110) in
  let z5 = mcr_sb(dst, 20, 45) + mcr_sb(dst, 21, 114) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 110) in
  let z6 = mcr_sb(dst, 24, 101) + mcr_sb(dst, 25, 119) + mcr_sb(dst, 26, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;
/// Writes NUL-terminated string (mcr_put_arg_quiet) into dst.
effect(mmap) fn mcr_put_arg_quiet(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 45) + mcr_sb(dst, 1, 45) + mcr_sb(dst, 2, 113) + mcr_sb(dst, 3, 117) in
  let z1 = mcr_sb(dst, 4, 105) + mcr_sb(dst, 5, 101) + mcr_sb(dst, 6, 116) + mcr_sb(dst, 7, 0) in
  (z0 + z1) & 0;
/// Writes NUL-terminated string (mcr_put_python3) into dst.
effect(mmap) fn mcr_put_python3(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 117) + mcr_sb(dst, 2, 115) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 98) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 110) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 112) + mcr_sb(dst, 10, 121) + mcr_sb(dst, 11, 116) in
  let z3 = mcr_sb(dst, 12, 104) + mcr_sb(dst, 13, 111) + mcr_sb(dst, 14, 110) + mcr_sb(dst, 15, 51) in
  let z4 = mcr_sb(dst, 16, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;
/// Writes NUL-terminated string (mcr_put_health_py) into dst.
effect(mmap) fn mcr_put_health_py(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 103) + mcr_sb(dst, 6, 108) + mcr_sb(dst, 7, 111) in
  let z2 = mcr_sb(dst, 8, 98) + mcr_sb(dst, 9, 97) + mcr_sb(dst, 10, 108) + mcr_sb(dst, 11, 115) in
  let z3 = mcr_sb(dst, 12, 121) + mcr_sb(dst, 13, 115) + mcr_sb(dst, 14, 116) + mcr_sb(dst, 15, 101) in
  let z4 = mcr_sb(dst, 16, 109) + mcr_sb(dst, 17, 45) + mcr_sb(dst, 18, 109) + mcr_sb(dst, 19, 97) in
  let z5 = mcr_sb(dst, 20, 105) + mcr_sb(dst, 21, 108) + mcr_sb(dst, 22, 45) + mcr_sb(dst, 23, 112) in
  let z6 = mcr_sb(dst, 24, 108) + mcr_sb(dst, 25, 97) + mcr_sb(dst, 26, 116) + mcr_sb(dst, 27, 102) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 109) + mcr_sb(dst, 31, 47) in
  let z8 = mcr_sb(dst, 32, 109) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 105) + mcr_sb(dst, 35, 108) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 99) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 114) in
  let z10 = mcr_sb(dst, 40, 116) + mcr_sb(dst, 41, 45) + mcr_sb(dst, 42, 103) + mcr_sb(dst, 43, 117) in
  let z11 = mcr_sb(dst, 44, 97) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 100) + mcr_sb(dst, 47, 47) in
  let z12 = mcr_sb(dst, 48, 99) + mcr_sb(dst, 49, 117) + mcr_sb(dst, 50, 114) + mcr_sb(dst, 51, 114) in
  let z13 = mcr_sb(dst, 52, 101) + mcr_sb(dst, 53, 110) + mcr_sb(dst, 54, 116) + mcr_sb(dst, 55, 47) in
  let z14 = mcr_sb(dst, 56, 111) + mcr_sb(dst, 57, 112) + mcr_sb(dst, 58, 115) + mcr_sb(dst, 59, 47) in
  let z15 = mcr_sb(dst, 60, 109) + mcr_sb(dst, 61, 97) + mcr_sb(dst, 62, 105) + mcr_sb(dst, 63, 108) in
  let z16 = mcr_sb(dst, 64, 45) + mcr_sb(dst, 65, 99) + mcr_sb(dst, 66, 101) + mcr_sb(dst, 67, 114) in
  let z17 = mcr_sb(dst, 68, 116) + mcr_sb(dst, 69, 45) + mcr_sb(dst, 70, 104) + mcr_sb(dst, 71, 101) in
  let z18 = mcr_sb(dst, 72, 97) + mcr_sb(dst, 73, 108) + mcr_sb(dst, 74, 116) + mcr_sb(dst, 75, 104) in
  let z19 = mcr_sb(dst, 76, 46) + mcr_sb(dst, 77, 112) + mcr_sb(dst, 78, 121) + mcr_sb(dst, 79, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;
/// Writes NUL-terminated string (mcr_put_arg_md) into dst.
effect(mmap) fn mcr_put_arg_md(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 45) + mcr_sb(dst, 1, 45) + mcr_sb(dst, 2, 109) + mcr_sb(dst, 3, 105) in
  let z1 = mcr_sb(dst, 4, 110) + mcr_sb(dst, 5, 45) + mcr_sb(dst, 6, 100) + mcr_sb(dst, 7, 97) in
  let z2 = mcr_sb(dst, 8, 121) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 0) in
  (z0 + z1 + z2) & 0;
/// Writes NUL-terminated string (mcr_put_arg_21) into dst.
effect(mmap) fn mcr_put_arg_21(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 50) + mcr_sb(dst, 1, 49) + mcr_sb(dst, 2, 0) in
  (z0) & 0;
/// Writes NUL-terminated string (mcr_put_arg_out) into dst.
effect(mmap) fn mcr_put_arg_out(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 45) + mcr_sb(dst, 1, 45) + mcr_sb(dst, 2, 111) + mcr_sb(dst, 3, 117) in
  let z1 = mcr_sb(dst, 4, 116) + mcr_sb(dst, 5, 112) + mcr_sb(dst, 6, 117) + mcr_sb(dst, 7, 116) in
  let z2 = mcr_sb(dst, 8, 0) in
  (z0 + z1 + z2) & 0;
/// Writes NUL-terminated string (mcr_put_out_json) into dst.
effect(mmap) fn mcr_put_out_json(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 103) + mcr_sb(dst, 10, 108) + mcr_sb(dst, 11, 111) in
  let z3 = mcr_sb(dst, 12, 98) + mcr_sb(dst, 13, 97) + mcr_sb(dst, 14, 108) + mcr_sb(dst, 15, 115) in
  let z4 = mcr_sb(dst, 16, 121) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 116) + mcr_sb(dst, 19, 101) in
  let z5 = mcr_sb(dst, 20, 109) + mcr_sb(dst, 21, 45) + mcr_sb(dst, 22, 109) + mcr_sb(dst, 23, 97) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 108) + mcr_sb(dst, 26, 45) + mcr_sb(dst, 27, 112) in
  let z7 = mcr_sb(dst, 28, 108) + mcr_sb(dst, 29, 97) + mcr_sb(dst, 30, 116) + mcr_sb(dst, 31, 102) in
  let z8 = mcr_sb(dst, 32, 111) + mcr_sb(dst, 33, 114) + mcr_sb(dst, 34, 109) + mcr_sb(dst, 35, 47) in
  let z9 = mcr_sb(dst, 36, 99) + mcr_sb(dst, 37, 101) + mcr_sb(dst, 38, 114) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 45) + mcr_sb(dst, 41, 104) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 97) in
  let z11 = mcr_sb(dst, 44, 108) + mcr_sb(dst, 45, 116) + mcr_sb(dst, 46, 104) + mcr_sb(dst, 47, 47) in
  let z12 = mcr_sb(dst, 48, 108) + mcr_sb(dst, 49, 97) + mcr_sb(dst, 50, 116) + mcr_sb(dst, 51, 101) in
  let z13 = mcr_sb(dst, 52, 115) + mcr_sb(dst, 53, 116) + mcr_sb(dst, 54, 46) + mcr_sb(dst, 55, 106) in
  let z14 = mcr_sb(dst, 56, 115) + mcr_sb(dst, 57, 111) + mcr_sb(dst, 58, 110) + mcr_sb(dst, 59, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14) & 0;
/// Writes NUL-terminated string (mcr_put_devnull) into dst.
effect(mmap) fn mcr_put_devnull(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 100) + mcr_sb(dst, 2, 101) + mcr_sb(dst, 3, 118) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 110) + mcr_sb(dst, 6, 117) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 108) + mcr_sb(dst, 9, 0) in
  (z0 + z1 + z2) & 0;
/// Writes NUL-terminated string (mcr_put_env_path) into dst.
effect(mmap) fn mcr_put_env_path(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 80) + mcr_sb(dst, 1, 65) + mcr_sb(dst, 2, 84) + mcr_sb(dst, 3, 72) in
  let z1 = mcr_sb(dst, 4, 61) + mcr_sb(dst, 5, 47) + mcr_sb(dst, 6, 117) + mcr_sb(dst, 7, 115) in
  let z2 = mcr_sb(dst, 8, 114) + mcr_sb(dst, 9, 47) + mcr_sb(dst, 10, 115) + mcr_sb(dst, 11, 98) in
  let z3 = mcr_sb(dst, 12, 105) + mcr_sb(dst, 13, 110) + mcr_sb(dst, 14, 58) + mcr_sb(dst, 15, 47) in
  let z4 = mcr_sb(dst, 16, 117) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 114) + mcr_sb(dst, 19, 47) in
  let z5 = mcr_sb(dst, 20, 98) + mcr_sb(dst, 21, 105) + mcr_sb(dst, 22, 110) + mcr_sb(dst, 23, 58) in
  let z6 = mcr_sb(dst, 24, 47) + mcr_sb(dst, 25, 115) + mcr_sb(dst, 26, 98) + mcr_sb(dst, 27, 105) in
  let z7 = mcr_sb(dst, 28, 110) + mcr_sb(dst, 29, 58) + mcr_sb(dst, 30, 47) + mcr_sb(dst, 31, 98) in
  let z8 = mcr_sb(dst, 32, 105) + mcr_sb(dst, 33, 110) + mcr_sb(dst, 34, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Checks that path exists, is readable, and has size > 0 without retaining content.
effect(fs_rw, mmap) fn mcr_file_nonempty(path: int, probe_buf: int) -> int =
  let fd = sys_openat(0 - 100, path, 524288, 0) in
  (fd < 0) ? 0 : (
    let n = sys_read(fd, probe_buf, 1) in
    let cl = sys_close(fd) in
    ((n > 0) ? 1 : 0) + (cl & 0)
  );

/// Checks that path exists and is readable (regular file, O_NOFOLLOW-enforced runtime).
effect(fs_rw) fn mcr_file_exists_ro(path: int) -> int =
  let fd = sys_openat(0 - 100, path, 524288, 0) in
  (fd < 0) ? 0 : (let cl = sys_close(fd) in 1 + (cl & 0));

/// Checks that a runtime binary path exists; allows -ELOOP (-40) for symlinked /usr/bin/python3 under O_NOFOLLOW.
effect(fs_rw) fn mcr_bin_exists(path: int) -> int =
  let fd = sys_openat(0 - 100, path, 524288, 0) in
  (fd == (0 - 40)) ? 1 :
  (fd < 0) ? 0 : (let cl = sys_close(fd) in 1 + (cl & 0));

/// Emits fail-closed CLI usage error for --mail-cert-renew (rc=64).
effect(fs_rw) fn mcr_emit_bad_args() -> int =
  let w = sys_write(2, "MAIL_CERT_RENEW=BAD_ARGS\nusage: gs_egress_exec --mail-cert-renew [--dry-run|--selftest]\n", 88) in
  sys_exit(64 + (w & 0));

/// Forks and execves a child directly without /bin/sh; optionally redirects stdout to /dev/null.
effect(fs_rw, mmap, fork, execve, wait4, exit_group) fn mcr_exec_wait(bin: int, argv: int, envp: int, wstat: int, devnull_path: int, silence_stdout: int) -> int =
  let z0 = buf_set_u64(wstat, 0, 0) in
  let pid = sys_fork() in
  (pid < 0) ? (1 + (z0 & 0)) : (
    (pid == 0) ? (
      let dn = (silence_stdout == 1) ? sys_openat(0 - 100, devnull_path, 524289, 0) : (0 - 1) in
      let d1 = (silence_stdout == 1 && dn >= 0) ? sys_dup2(dn, 1) : 0 in
      let c1 = (silence_stdout == 1 && dn >= 0) ? sys_close(dn) : 0 in
      let er = sys_execve(bin, argv, envp) in
      sys_exit(((er < 0) ? 127 : 126) + ((d1 + c1) & 0))
    ) : (
      let wr = sys_wait4(pid, wstat, 0, 0) in
      (wr < 0) ? (1 + (z0 & 0)) : (
        let st = buf_u64(wstat, 0) & 65535 in
        let sig = st & 127 in
        let ec = (st >> 8) & 255 in
        ((sig != 0) ? 1 : ec) + (z0 & 0)
      )
    )
  );

/// Populates all constant paths, args, and envp in scratch memory.
effect(mmap) fn mcr_init_buf(mem: int) -> int =
  let z0 = mcr_put_lock_path(mem) + mcr_put_conf_mail(mem + 256) + mcr_put_conf_test(mem + 512) + mcr_put_host_mail(mem + 768) in
  let z1 = mcr_put_host_test(mem + 1024) + mcr_put_certbot(mem + 1280) + mcr_put_arg_renew(mem + 1536) + mcr_put_arg_cname(mem + 1664) in
  let z2 = mcr_put_arg_ni(mem + 1792) + mcr_put_arg_nrs(mem + 1920) + mcr_put_arg_quiet(mem + 2048) + mcr_put_python3(mem + 2176) in
  let z3 = mcr_put_health_py(mem + 2304) + mcr_put_arg_md(mem + 2560) + mcr_put_arg_21(mem + 2688) + mcr_put_arg_out(mem + 2816) in
  let z4 = mcr_put_out_json(mem + 2944) + mcr_put_devnull(mem + 3200) + mcr_put_env_path(mem + 3328) in
  let z5 = buf_set_u64(mem + 4352, 0, mem + 3328) + buf_set_u64(mem + 4352, 8, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Runs deterministic selftest for --mail-cert-renew NUL-terminated path builders.
effect(fs_rw, mmap) fn mcr_run_selftest() -> int =
  let mem = sys_mmap_rw(16384) in
  (mem <= 0) ? sys_exit(2) : (
    let z = mcr_init_buf(mem) in
    let ok0 = ((buf_byte(mem, 0) & 255) == 47 && (buf_byte(mem, 43) & 255) == 0) ? 1 : 0 in
    let ok1 = ((buf_byte(mem + 256, 0) & 255) == 47 && (buf_byte(mem + 256, 50) & 255) == 0) ? 1 : 0 in
    let ok2 = ((buf_byte(mem + 512, 0) & 255) == 47 && (buf_byte(mem + 512, 54) & 255) == 0) ? 1 : 0 in
    let ok3 = ((buf_byte(mem + 1280, 0) & 255) == 47 && (buf_byte(mem + 1280, 16) & 255) == 0) ? 1 : 0 in
    let ok4 = ((buf_byte(mem + 2176, 0) & 255) == 47 && (buf_byte(mem + 2176, 16) & 255) == 0) ? 1 : 0 in
    let ok5 = ((buf_byte(mem + 2304, 0) & 255) == 47 && (buf_byte(mem + 2304, 79) & 255) == 0) ? 1 : 0 in
    let passed = ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + (z & 0) in
    (passed == 6) ? (let w = sys_write(1, "MAIL_CERT_RENEW_SELFTEST=PASS cases=6/6\n", 40) in sys_exit(0 + (w & 0))) :
    (let w = sys_write(2, "MAIL_CERT_RENEW_SELFTEST=FAIL\n", 30) in sys_exit(2 + (w & 0)))
  );

/// Runs certbot renew for one reviewed lineage if its .conf is non-empty.
effect(fs_rw, mmap, fork, execve, wait4, exit_group) fn mcr_renew_one(mem: int, conf_off: int, host_off: int) -> int =
  let c_ok = mcr_file_nonempty(mem + conf_off, mem + 4864) in
  (c_ok == 0) ? (let w = sys_write(2, "MAIL_CERT_RENEW=MISSING_REVIEWED_LINEAGE\n", 41) in 1 + (w & 0)) : (
    let argv = mem + 4096 in
    let a0 = buf_set_u64(argv, 0, mem + 1280) + buf_set_u64(argv, 8, mem + 1536) + buf_set_u64(argv, 16, mem + 1664) + buf_set_u64(argv, 24, mem + host_off) in
    let a1 = buf_set_u64(argv, 32, mem + 1792) + buf_set_u64(argv, 40, mem + 1920) + buf_set_u64(argv, 48, mem + 2048) + buf_set_u64(argv, 56, 0) in
    let rc = mcr_exec_wait(mem + 1280, argv + ((a0 + a1) & 0), mem + 4352, mem + 4608, mem + 3200, 0) in
    (rc != 0) ? (let w = sys_write(2, "MAIL_CERT_RENEW=FAILED_LINEAGE\n", 31) in 1 + (w & 0)) : 0
  );

/// Runs mail-cert-health.py check directly without /bin/sh and silences stdout.
effect(fs_rw, mmap, fork, execve, wait4, exit_group) fn mcr_run_health(mem: int) -> int =
  let argv = mem + 4096 in
  let a0 = buf_set_u64(argv, 0, mem + 2176) + buf_set_u64(argv, 8, mem + 2304) + buf_set_u64(argv, 16, mem + 2560) + buf_set_u64(argv, 24, mem + 2688) in
  let a1 = buf_set_u64(argv, 32, mem + 2816) + buf_set_u64(argv, 40, mem + 2944) + buf_set_u64(argv, 48, 0) in
  let rc = mcr_exec_wait(mem + 2176, argv + ((a0 + a1) & 0), mem + 4352, mem + 4608, mem + 3200, 1) in
  (rc != 0) ? (let w = sys_write(2, "MAIL_CERT_RENEW=LIVE_TLS_UNVERIFIED\n", 36) in 1 + (w & 0)) : 0;

/// Runs --mail-cert-renew in dry-run (no execve) or live mode (flock -n, direct execve).
effect(fs_rw, mmap, fork, execve, wait4, exit_group) fn mcr_run(dry_run: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(3) : (
    let z = mcr_init_buf(mem) in
    let lfd = sys_openat(0 - 100, mem + (z & 0), 655426, 384) in
    (lfd < 0) ? (let w = sys_write(2, "MAIL_CERT_RENEW=LOCK_OPEN_FAILED\n", 33) in sys_exit(3 + (w & 0))) : (
      let fl = sys_flock(lfd, 6) in
      (fl < 0) ? (let cl = sys_close(lfd) in let w = sys_write(2, "MAIL_CERT_RENEW=ALREADY_RUNNING\n", 32) in sys_exit(75 + ((cl + w) & 0))) : (
        (dry_run == 1) ? (
          let c1_ok = mcr_file_nonempty(mem + 256, mem + 4864) in
          let c2_ok = mcr_file_nonempty(mem + 512, mem + 4864) in
          let cb_ok = mcr_file_exists_ro(mem + 1280) in
          let py_ok = mcr_bin_exists(mem + 2176) in
          let hp_ok = mcr_file_exists_ro(mem + 2304) in
          let ul = sys_flock(lfd, 8) in
          let cl = sys_close(lfd) in
          (c1_ok == 1 && c2_ok == 1 && cb_ok == 1 && py_ok == 1 && hp_ok == 1) ? (
            let w = sys_write(1, "MAIL_CERT_RENEW_DRY_RUN=OK lock=free lineages=2/2 bins=3/3\n", 59) in sys_exit(0 + ((ul + cl + w) & 0))
          ) : (
            let w1 = (c1_ok == 0 || c2_ok == 0) ? sys_write(2, "MAIL_CERT_RENEW=MISSING_REVIEWED_LINEAGE\n", 41) : 0 in
            let w2 = (cb_ok == 0 || py_ok == 0 || hp_ok == 0) ? sys_write(2, "MAIL_CERT_RENEW=MISSING_RUNTIME_BIN\n", 36) : 0 in
            sys_exit(3 + ((ul + cl + w1 + w2) & 0))
          )
        ) : (
          let f1 = mcr_renew_one(mem, 256, 768) in
          let f2 = mcr_renew_one(mem, 512, 1024) in
          let f3 = mcr_run_health(mem) in
          let ul = sys_flock(lfd, 8) in
          let cl = sys_close(lfd) in
          ((f1 + f2 + f3) != 0) ? sys_exit(3 + ((ul + cl) & 0)) : (
            let w = sys_write(1, "MAIL_CERT_RENEW=PASS\n", 21) in sys_exit(0 + ((ul + cl + w) & 0))
          )
        )
      )
    )
  );

/// Dispatches --mail-cert-renew CLI flags strictly (fail-closed rc=64 on unknown/extra flags).
effect(fs_rw, mmap, fork, execve, wait4, exit_group) fn mcr_dispatch(argc: int) -> int =
  (argc == 2) ? mcr_run(0) :
  (argc == 3 && mcr_is_dry_run_flag(2) == 1) ? mcr_run(1) :
  (argc == 3 && mcr_is_selftest_flag(2) == 1) ? mcr_run_selftest() :
  mcr_emit_bad_args();


// ---- Fleet sync current fast-path gate (--fleet-sync-gate) ----
// Zero-libc fast-path gate for fleet-sync-current.sh (2880/day, 30s timer).
// Checks non-blocking flock, readlink(current), and O_NOFOLLOW+fstat(pending-promotion.json).
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --fleet-sync-gate.
fn fsg_is_mode_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 102 && (cli_argv_byte(idx, 3) & 255) == 108 && (cli_argv_byte(idx, 4) & 255) == 101 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 116 && (cli_argv_byte(idx, 7) & 255) == 45 && (cli_argv_byte(idx, 8) & 255) == 115 && (cli_argv_byte(idx, 9) & 255) == 121 && (cli_argv_byte(idx, 10) & 255) == 110 && (cli_argv_byte(idx, 11) & 255) == 99 && (cli_argv_byte(idx, 12) & 255) == 45 && (cli_argv_byte(idx, 13) & 255) == 103 && (cli_argv_byte(idx, 14) & 255) == 97 && (cli_argv_byte(idx, 15) & 255) == 116 && (cli_argv_byte(idx, 16) & 255) == 101 && (cli_argv_byte(idx, 17) & 255) == 0) ? 1 : 0;
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --pending-path.
fn fsg_is_pending_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 100 && (cli_argv_byte(idx, 6) & 255) == 105 && (cli_argv_byte(idx, 7) & 255) == 110 && (cli_argv_byte(idx, 8) & 255) == 103 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 112 && (cli_argv_byte(idx, 11) & 255) == 97 && (cli_argv_byte(idx, 12) & 255) == 116 && (cli_argv_byte(idx, 13) & 255) == 104 && (cli_argv_byte(idx, 14) & 255) == 0) ? 1 : 0;
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --current-link.
fn fsg_is_current_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 110 && (cli_argv_byte(idx, 8) & 255) == 116 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 108 && (cli_argv_byte(idx, 11) & 255) == 105 && (cli_argv_byte(idx, 12) & 255) == 110 && (cli_argv_byte(idx, 13) & 255) == 107 && (cli_argv_byte(idx, 14) & 255) == 0) ? 1 : 0;
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --lock-path.
fn fsg_is_lock_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 99 && (cli_argv_byte(idx, 5) & 255) == 107 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 112 && (cli_argv_byte(idx, 8) & 255) == 97 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 104 && (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;
/// Writes NUL-terminated string (fsg_put_pending_default) into dst.
effect(mmap) fn fsg_put_pending_default(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 109) + mcr_sb(dst, 10, 99) + mcr_sb(dst, 11, 112) in
  let z3 = mcr_sb(dst, 12, 45) + mcr_sb(dst, 13, 119) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 98) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 110) in
  let z5 = mcr_sb(dst, 20, 116) + mcr_sb(dst, 21, 115) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 102) in
  let z6 = mcr_sb(dst, 24, 108) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 101) + mcr_sb(dst, 27, 116) in
  let z7 = mcr_sb(dst, 28, 47) + mcr_sb(dst, 29, 112) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 100) + mcr_sb(dst, 33, 105) + mcr_sb(dst, 34, 110) + mcr_sb(dst, 35, 103) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 112) + mcr_sb(dst, 38, 114) + mcr_sb(dst, 39, 111) in
  let z10 = mcr_sb(dst, 40, 109) + mcr_sb(dst, 41, 111) + mcr_sb(dst, 42, 116) + mcr_sb(dst, 43, 105) in
  let z11 = mcr_sb(dst, 44, 111) + mcr_sb(dst, 45, 110) + mcr_sb(dst, 46, 46) + mcr_sb(dst, 47, 106) in
  let z12 = mcr_sb(dst, 48, 115) + mcr_sb(dst, 49, 111) + mcr_sb(dst, 50, 110) + mcr_sb(dst, 51, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;
/// Writes NUL-terminated string (fsg_put_current_default) into dst.
effect(mmap) fn fsg_put_current_default(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 109) + mcr_sb(dst, 6, 99) + mcr_sb(dst, 7, 112) in
  let z2 = mcr_sb(dst, 8, 45) + mcr_sb(dst, 9, 119) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 98) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 103) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 110) in
  let z4 = mcr_sb(dst, 16, 116) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 47) + mcr_sb(dst, 19, 99) in
  let z5 = mcr_sb(dst, 20, 117) + mcr_sb(dst, 21, 114) + mcr_sb(dst, 22, 114) + mcr_sb(dst, 23, 101) in
  let z6 = mcr_sb(dst, 24, 110) + mcr_sb(dst, 25, 116) + mcr_sb(dst, 26, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;
/// Writes NUL-terminated string (fsg_put_lock_default) into dst.
effect(mmap) fn fsg_put_lock_default(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 114) + mcr_sb(dst, 2, 117) + mcr_sb(dst, 3, 110) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 109) + mcr_sb(dst, 6, 99) + mcr_sb(dst, 7, 112) in
  let z2 = mcr_sb(dst, 8, 45) + mcr_sb(dst, 9, 119) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 98) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 103) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 110) in
  let z4 = mcr_sb(dst, 16, 116) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 47) + mcr_sb(dst, 19, 112) in
  let z5 = mcr_sb(dst, 20, 114) + mcr_sb(dst, 21, 111) + mcr_sb(dst, 22, 106) + mcr_sb(dst, 23, 101) in
  let z6 = mcr_sb(dst, 24, 99) + mcr_sb(dst, 25, 116) + mcr_sb(dst, 26, 45) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 97) + mcr_sb(dst, 29, 105) + mcr_sb(dst, 30, 110) + mcr_sb(dst, 31, 45) in
  let z8 = mcr_sb(dst, 32, 115) + mcr_sb(dst, 33, 121) + mcr_sb(dst, 34, 110) + mcr_sb(dst, 35, 99) in
  let z9 = mcr_sb(dst, 36, 46) + mcr_sb(dst, 37, 108) + mcr_sb(dst, 38, 111) + mcr_sb(dst, 39, 99) in
  let z10 = mcr_sb(dst, 40, 107) + mcr_sb(dst, 41, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;
/// Writes NUL-terminated string (fsg_put_script_suffix) into dst.
effect(mmap) fn fsg_put_script_suffix(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 115) + mcr_sb(dst, 2, 99) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 105) + mcr_sb(dst, 5, 112) + mcr_sb(dst, 6, 116) + mcr_sb(dst, 7, 115) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 102) + mcr_sb(dst, 10, 108) + mcr_sb(dst, 11, 101) in
  let z3 = mcr_sb(dst, 12, 101) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 45) + mcr_sb(dst, 15, 115) in
  let z4 = mcr_sb(dst, 16, 121) + mcr_sb(dst, 17, 110) + mcr_sb(dst, 18, 99) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 99) + mcr_sb(dst, 21, 117) + mcr_sb(dst, 22, 114) + mcr_sb(dst, 23, 114) in
  let z6 = mcr_sb(dst, 24, 101) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 116) + mcr_sb(dst, 27, 46) in
  let z7 = mcr_sb(dst, 28, 115) + mcr_sb(dst, 29, 104) + mcr_sb(dst, 30, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Pure decision helper for --fleet-sync-gate (returns 1..7).
fn fsg_decide(lock_rc: int, rl_len: int, pfd: int, mode: int, fsz: int, dry: int) -> int =
  (lock_rc < 0) ? 1 :
  (rl_len <= 0) ? 2 :
  (pfd == (0 - 2)) ? 3 :
  (pfd < 0) ? 4 :
  ((mode & 61440) != 32768) ? 5 :
  (fsz <= 0) ? 3 :
  (dry == 1) ? 6 : 7;

/// Copies one byte from src[i] to dst[i].
effect(mmap) fn fsg_copy_step(i: int, k: int, dst: int, src: int) -> int =
  mcr_sb(dst, i, buf_byte(src, i));

/// Builds "<current_link>/scripts/fleet-sync-current.sh" in dst (bounded).
effect(mmap) fn fsg_build_exec_path(dst: int, cur_ptr: int, cur_len: int, suffix_ptr: int) -> int =
  (cur_len <= 0 || cur_len > 960) ? 0 : (
    let c1 = iterate(fsg_copy_step, cur_len, 0, dst, cur_ptr) in
    let c2 = iterate(fsg_copy_step, 31, 0, dst + cur_len, suffix_ptr + (c1 & 0)) in
    (c1 + c2) & 0
  );

/// Parses --fleet-sync-gate CLI flags into state buffer at mem+16384 (fail-closed err=64).
effect(fs_rw, mmap) fn fsg_parse_step(i: int, k: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? (
      let u1 = buf_set_u64(st, 8, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    egress_is_selftest_flag(cur) == 1 ? (
      let u1 = buf_set_u64(st, 16, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    fsg_is_pending_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let plen = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, plen) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 32, plen) in
          let u2 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2) & 0
        )
      )
    ) :
    fsg_is_current_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let clen = wc_argv_copy(cur + 1, mem + 1024) in
        wc_path_safe_abs(mem + 1024, clen) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 40, clen) in
          let u2 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2) & 0
        )
      )
    ) :
    fsg_is_lock_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let llen = wc_argv_copy(cur + 1, mem + 2048) in
        wc_path_safe_abs(mem + 2048, llen) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 48, llen) in
          let u2 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2) & 0
        )
      )
    ) :
    buf_set_u64(st, 24, 64)
  );

/// Runs 8 deterministic assertions covering all --fleet-sync-gate decision branches.
effect(fs_rw, mmap) fn fsg_selftest() -> int =
  let ok = (
    fsg_decide(0 - 11, 20, 5, 32768, 42, 1) == 1 &&
    fsg_decide(0, 0 - 22, 5, 32768, 42, 1) == 2 &&
    fsg_decide(0, 20, 0 - 2, 0, 0, 1) == 3 &&
    fsg_decide(0, 20, 0 - 40, 0, 0, 1) == 4 &&
    fsg_decide(0, 20, 5, 16384, 42, 1) == 5 &&
    fsg_decide(0, 20, 5, 32768, 0, 1) == 3 &&
    fsg_decide(0, 20, 5, 32768, 42, 1) == 6 &&
    fsg_decide(0, 20, 5, 32768, 42, 0) == 7
  ) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "GS_FLEET_SYNC_GATE_SELFTEST=PASS cases=8/8\n", 43) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "GS_FLEET_SYNC_GATE_SELFTEST=FAIL\n", 33) in
    sys_exit(1 + (w & 0))
  );

/// Direct execve to <current_link>/scripts/fleet-sync-current.sh without /bin/bash.
effect(fs_rw, mmap, execve) fn fsg_exec_promote(mem: int, cur_len: int) -> int =
  let sf = fsg_put_script_suffix(mem + 6144) in
  let b = fsg_build_exec_path(mem + 8192, mem + 1024, cur_len, mem + 6144 + (sf & 0)) in
  let argv = mem + 12288 in
  let a0 = buf_set_u64(argv, 0, mem + 8192 + (b & 0)) in
  let a1 = buf_set_u64(argv, 8, 0) in
  let envp = mem + 12544 in
  let e0 = buf_set_u64(envp, 0, 0) in
  let rc = sys_execve(mem + 8192, argv + ((a0 + a1) & 0), envp + (e0 & 0)) in
  let w = sys_write(2, "status=fail executed=false reason=exec_failed\n", 46) in
  sys_exit(2 + ((rc + w) & 0));

/// Executes the fail-closed --fleet-sync-gate check.
effect(fs_rw, mmap, execve) fn fsg_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) in
    let z1 = buf_set_u64(st, 24, 0) | buf_set_u64(st, 32, 49) | buf_set_u64(st, 40, 24) | buf_set_u64(st, 48, 39) in
    let d0 = fsg_put_pending_default(mem) in
    let d1 = fsg_put_current_default(mem + 1024) in
    let d2 = fsg_put_lock_default(mem + 2048) in
    let up = iterate(fsg_parse_step, argc, 0, argc, mem + ((z0 + z1 + d0 + d1 + d2) & 0)) in
    let err = buf_u64(st, 24 + (up & 0)) in
    err != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? fsg_selftest() : (
        let dry = buf_u64(st, 8) in
        let cur_len = buf_u64(st, 40) in
        let lfd = sys_openat(0 - 100, mem + 2048, 655426, 420) in
        lfd < 0 ? (let w = sys_write(2, "status=fail executed=false reason=lock_open_failed\n", 51) in sys_exit(2 + (w & 0))) : (
          let fl = sys_flock(lfd, 6) in
          fl < 0 ? (
            let cl = sys_close(lfd) in
            let w = sys_write(1, "status=ok executed=false reason=lock_busy\n", 42) in
            sys_exit(0 + ((cl + w) & 0))
          ) : (
            let rl = sys_readlink(mem + 1024, mem + 3072, 511) in
            rl <= 0 ? (
              let ul = sys_flock(lfd, 8) in
              let cl = sys_close(lfd) in
              let w = sys_write(2, "status=fail executed=false reason=current_link_invalid\n", 55) in
              sys_exit(2 + ((ul + cl + w) & 0))
            ) : (
              let pfd = sys_openat(0 - 100, mem, 655360, 0) in
              pfd == (0 - 2) ? (
                let ul = sys_flock(lfd, 8) in
                let cl = sys_close(lfd) in
                let w = sys_write(1, "status=ok executed=false reason=no_pending_promotion\n", 53) in
                sys_exit(0 + ((ul + cl + w) & 0))
              ) :
              pfd < 0 ? (
                let ul = sys_flock(lfd, 8) in
                let cl = sys_close(lfd) in
                let w = sys_write(2, "status=fail executed=false reason=pending_open_failed\n", 54) in
                sys_exit(2 + ((ul + cl + w) & 0))
              ) : (
                let fst = sys_fstat(pfd, mem + 4096) in
                let pcl = sys_close(pfd) in
                fst != 0 ? (
                  let ul = sys_flock(lfd, 8) in
                  let cl = sys_close(lfd) in
                  let w = sys_write(2, "status=fail executed=false reason=pending_stat_failed\n", 54) in
                  sys_exit(2 + ((pcl + ul + cl + w) & 0))
                ) : (
                  let mode = buf_u64(mem + 4096, 24) & 61440 in
                  mode != 32768 ? (
                    let ul = sys_flock(lfd, 8) in
                    let cl = sys_close(lfd) in
                    let w = sys_write(2, "status=fail executed=false reason=pending_not_regular\n", 54) in
                    sys_exit(2 + ((pcl + ul + cl + w) & 0))
                  ) : (
                    let fsz = buf_u64(mem + 4096, 48) in
                    fsz <= 0 ? (
                      let ul = sys_flock(lfd, 8) in
                      let cl = sys_close(lfd) in
                      let w = sys_write(1, "status=ok executed=false reason=no_pending_promotion\n", 53) in
                      sys_exit(0 + ((pcl + ul + cl + w) & 0))
                    ) : (
                      let ul = sys_flock(lfd, 8) in
                      let cl = sys_close(lfd) in
                      dry == 1 ? (
                        let w = sys_write(1, "status=ok executed=false reason=would_promote\n", 46) in
                        sys_exit(0 + ((pcl + ul + cl + w) & 0))
                      ) : fsg_exec_promote(mem + ((pcl + ul + cl) & 0), cur_len)
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );


// ---- Logistics release lineage guard gate (--lineage-guard-gate) ----
// Zero-libc replacement for /bin/sh -c wrapper in logistics-release-lineage-guard.service (2880/day).
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --lineage-guard-gate.
fn lgg_is_mode_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 105 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 97 && (cli_argv_byte(idx, 7) & 255) == 103 && (cli_argv_byte(idx, 8) & 255) == 101 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 103 && (cli_argv_byte(idx, 11) & 255) == 117 && (cli_argv_byte(idx, 12) & 255) == 97 && (cli_argv_byte(idx, 13) & 255) == 114 && (cli_argv_byte(idx, 14) & 255) == 100 && (cli_argv_byte(idx, 15) & 255) == 45 && (cli_argv_byte(idx, 16) & 255) == 103 && (cli_argv_byte(idx, 17) & 255) == 97 && (cli_argv_byte(idx, 18) & 255) == 116 && (cli_argv_byte(idx, 19) & 255) == 101 && (cli_argv_byte(idx, 20) & 255) == 0) ? 1 : 0;
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --lineage-path.
fn lgg_is_lineage_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 105 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 97 && (cli_argv_byte(idx, 7) & 255) == 103 && (cli_argv_byte(idx, 8) & 255) == 101 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 112 && (cli_argv_byte(idx, 11) & 255) == 97 && (cli_argv_byte(idx, 12) & 255) == 116 && (cli_argv_byte(idx, 13) & 255) == 104 && (cli_argv_byte(idx, 14) & 255) == 0) ? 1 : 0;
/// Returns 1 iff argv[idx] matches exact NUL-terminated flag --chain-path.
fn lgg_is_chain_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 104 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 110 && (cli_argv_byte(idx, 7) & 255) == 45 && (cli_argv_byte(idx, 8) & 255) == 112 && (cli_argv_byte(idx, 9) & 255) == 97 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 104 && (cli_argv_byte(idx, 12) & 255) == 0) ? 1 : 0;
/// Writes NUL-terminated string (lgg_put_lineage_default) into dst.
effect(mmap) fn lgg_put_lineage_default(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 108) + mcr_sb(dst, 10, 111) + mcr_sb(dst, 11, 103) in
  let z3 = mcr_sb(dst, 12, 105) + mcr_sb(dst, 13, 115) + mcr_sb(dst, 14, 116) + mcr_sb(dst, 15, 105) in
  let z4 = mcr_sb(dst, 16, 99) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 109) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 97) + mcr_sb(dst, 23, 103) in
  let z6 = mcr_sb(dst, 24, 101) + mcr_sb(dst, 25, 114) + mcr_sb(dst, 26, 45) + mcr_sb(dst, 27, 116) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 112) + mcr_sb(dst, 30, 111) + mcr_sb(dst, 31, 108) in
  let z8 = mcr_sb(dst, 32, 111) + mcr_sb(dst, 33, 103) + mcr_sb(dst, 34, 121) + mcr_sb(dst, 35, 47) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 101) + mcr_sb(dst, 38, 108) + mcr_sb(dst, 39, 101) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 115) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 45) in
  let z11 = mcr_sb(dst, 44, 108) + mcr_sb(dst, 45, 105) + mcr_sb(dst, 46, 110) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 97) + mcr_sb(dst, 49, 103) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 46) in
  let z13 = mcr_sb(dst, 52, 106) + mcr_sb(dst, 53, 115) + mcr_sb(dst, 54, 111) + mcr_sb(dst, 55, 110) in
  let z14 = mcr_sb(dst, 56, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14) & 0;
/// Writes NUL-terminated string (lgg_put_chain_default) into dst.
effect(mmap) fn lgg_put_chain_default(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 115) + mcr_sb(dst, 2, 114) + mcr_sb(dst, 3, 118) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 111) + mcr_sb(dst, 6, 102) + mcr_sb(dst, 7, 102) in
  let z2 = mcr_sb(dst, 8, 105) + mcr_sb(dst, 9, 99) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 109) + mcr_sb(dst, 13, 97) + mcr_sb(dst, 14, 110) + mcr_sb(dst, 15, 97) in
  let z4 = mcr_sb(dst, 16, 103) + mcr_sb(dst, 17, 101) + mcr_sb(dst, 18, 114) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 109) + mcr_sb(dst, 21, 105) + mcr_sb(dst, 22, 103) + mcr_sb(dst, 23, 114) in
  let z6 = mcr_sb(dst, 24, 97) + mcr_sb(dst, 25, 116) + mcr_sb(dst, 26, 105) + mcr_sb(dst, 27, 111) in
  let z7 = mcr_sb(dst, 28, 110) + mcr_sb(dst, 29, 47) + mcr_sb(dst, 30, 82) + mcr_sb(dst, 31, 69) in
  let z8 = mcr_sb(dst, 32, 76) + mcr_sb(dst, 33, 69) + mcr_sb(dst, 34, 65) + mcr_sb(dst, 35, 83) in
  let z9 = mcr_sb(dst, 36, 69) + mcr_sb(dst, 37, 95) + mcr_sb(dst, 38, 67) + mcr_sb(dst, 39, 72) in
  let z10 = mcr_sb(dst, 40, 65) + mcr_sb(dst, 41, 73) + mcr_sb(dst, 42, 78) + mcr_sb(dst, 43, 46) in
  let z11 = mcr_sb(dst, 44, 106) + mcr_sb(dst, 45, 115) + mcr_sb(dst, 46, 111) + mcr_sb(dst, 47, 110) in
  let z12 = mcr_sb(dst, 48, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;
/// Writes NUL-terminated string (lgg_put_lock_default) into dst.
effect(mmap) fn lgg_put_lock_default(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 108) + mcr_sb(dst, 10, 111) + mcr_sb(dst, 11, 103) in
  let z3 = mcr_sb(dst, 12, 105) + mcr_sb(dst, 13, 115) + mcr_sb(dst, 14, 116) + mcr_sb(dst, 15, 105) in
  let z4 = mcr_sb(dst, 16, 99) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 109) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 97) + mcr_sb(dst, 23, 103) in
  let z6 = mcr_sb(dst, 24, 101) + mcr_sb(dst, 25, 114) + mcr_sb(dst, 26, 45) + mcr_sb(dst, 27, 116) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 112) + mcr_sb(dst, 30, 111) + mcr_sb(dst, 31, 108) in
  let z8 = mcr_sb(dst, 32, 111) + mcr_sb(dst, 33, 103) + mcr_sb(dst, 34, 121) + mcr_sb(dst, 35, 47) in
  let z9 = mcr_sb(dst, 36, 110) + mcr_sb(dst, 37, 97) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 105) in
  let z10 = mcr_sb(dst, 40, 118) + mcr_sb(dst, 41, 101) + mcr_sb(dst, 42, 45) + mcr_sb(dst, 43, 109) in
  let z11 = mcr_sb(dst, 44, 101) + mcr_sb(dst, 45, 115) + mcr_sb(dst, 46, 115) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 110) + mcr_sb(dst, 49, 103) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 114) in
  let z13 = mcr_sb(dst, 52, 45) + mcr_sb(dst, 53, 111) + mcr_sb(dst, 54, 110) + mcr_sb(dst, 55, 108) in
  let z14 = mcr_sb(dst, 56, 121) + mcr_sb(dst, 57, 46) + mcr_sb(dst, 58, 108) + mcr_sb(dst, 59, 111) in
  let z15 = mcr_sb(dst, 60, 99) + mcr_sb(dst, 61, 107) + mcr_sb(dst, 62, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) & 0;
/// Writes NUL-terminated string (lgg_put_guard_bin) into dst.
effect(mmap) fn lgg_put_guard_bin(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 117) + mcr_sb(dst, 2, 115) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 99) in
  let z2 = mcr_sb(dst, 8, 97) + mcr_sb(dst, 9, 108) + mcr_sb(dst, 10, 47) + mcr_sb(dst, 11, 108) in
  let z3 = mcr_sb(dst, 12, 105) + mcr_sb(dst, 13, 98) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 120) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 99) + mcr_sb(dst, 18, 47) + mcr_sb(dst, 19, 103) in
  let z5 = mcr_sb(dst, 20, 115) + mcr_sb(dst, 21, 47) + mcr_sb(dst, 22, 100) + mcr_sb(dst, 23, 101) in
  let z6 = mcr_sb(dst, 24, 51) + mcr_sb(dst, 25, 95) + mcr_sb(dst, 26, 108) + mcr_sb(dst, 27, 111) in
  let z7 = mcr_sb(dst, 28, 103) + mcr_sb(dst, 29, 105) + mcr_sb(dst, 30, 115) + mcr_sb(dst, 31, 116) in
  let z8 = mcr_sb(dst, 32, 105) + mcr_sb(dst, 33, 99) + mcr_sb(dst, 34, 115) + mcr_sb(dst, 35, 95) in
  let z9 = mcr_sb(dst, 36, 108) + mcr_sb(dst, 37, 105) + mcr_sb(dst, 38, 110) + mcr_sb(dst, 39, 101) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 103) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 95) in
  let z11 = mcr_sb(dst, 44, 103) + mcr_sb(dst, 45, 117) + mcr_sb(dst, 46, 97) + mcr_sb(dst, 47, 114) in
  let z12 = mcr_sb(dst, 48, 100) + mcr_sb(dst, 49, 46) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 108) in
  let z13 = mcr_sb(dst, 52, 102) + mcr_sb(dst, 53, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;
/// Writes NUL-terminated string (lgg_put_py_bin) into dst.
effect(mmap) fn lgg_put_py_bin(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 117) + mcr_sb(dst, 2, 115) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 98) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 110) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 112) + mcr_sb(dst, 10, 121) + mcr_sb(dst, 11, 116) in
  let z3 = mcr_sb(dst, 12, 104) + mcr_sb(dst, 13, 111) + mcr_sb(dst, 14, 110) + mcr_sb(dst, 15, 51) in
  let z4 = mcr_sb(dst, 16, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;
/// Writes NUL-terminated string (lgg_put_py_script) into dst.
effect(mmap) fn lgg_put_py_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 117) + mcr_sb(dst, 2, 115) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 99) in
  let z2 = mcr_sb(dst, 8, 97) + mcr_sb(dst, 9, 108) + mcr_sb(dst, 10, 47) + mcr_sb(dst, 11, 108) in
  let z3 = mcr_sb(dst, 12, 105) + mcr_sb(dst, 13, 98) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 120) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 99) + mcr_sb(dst, 18, 47) + mcr_sb(dst, 19, 108) in
  let z5 = mcr_sb(dst, 20, 111) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 105) + mcr_sb(dst, 23, 115) in
  let z6 = mcr_sb(dst, 24, 116) + mcr_sb(dst, 25, 105) + mcr_sb(dst, 26, 99) + mcr_sb(dst, 27, 115) in
  let z7 = mcr_sb(dst, 28, 45) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 108) in
  let z8 = mcr_sb(dst, 32, 101) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 115) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 108) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 110) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 97) + mcr_sb(dst, 42, 103) + mcr_sb(dst, 43, 101) in
  let z11 = mcr_sb(dst, 44, 46) + mcr_sb(dst, 45, 112) + mcr_sb(dst, 46, 121) + mcr_sb(dst, 47, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;
/// Writes NUL-terminated string (lgg_put_repair) into dst.
effect(mmap) fn lgg_put_repair(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 114) + mcr_sb(dst, 1, 101) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 97) in
  let z1 = mcr_sb(dst, 4, 105) + mcr_sb(dst, 5, 114) + mcr_sb(dst, 6, 0) in
  (z0 + z1) & 0;

/// Pure decision helper for --lineage-guard-gate (returns 1..4).
fn lgg_decide(ok1: int, ok2: int, ok3: int, dry: int) -> int =
  (ok1 != 1) ? 1 :
  (ok2 != 1) ? 2 :
  (ok3 != 1) ? 3 :
  (dry == 1) ? 4 : 0;

/// Checks path is a non-empty regular file via O_NOFOLLOW|O_RDONLY|O_CLOEXEC + fstat.
effect(fs_rw, mmap) fn lgg_file_ok(path: int, sbuf: int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 : (
    let fst = sys_fstat(fd, sbuf) in
    let cl = sys_close(fd) in
    (fst != 0) ? (0 + (cl & 0)) : (
      let mode = buf_u64(sbuf, 24) & 61440 in
      let fsz = buf_u64(sbuf, 48) in
      (mode == 32768 && fsz > 0) ? (1 + (cl & 0)) : (0 + (cl & 0))
    )
  );

/// Parses --lineage-guard-gate CLI flags into state buffer at mem+16384 (fail-closed err=64).
effect(fs_rw, mmap) fn lgg_parse_step(i: int, k: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? (
      let u1 = buf_set_u64(st, 8, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    egress_is_selftest_flag(cur) == 1 ? (
      let u1 = buf_set_u64(st, 16, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    lgg_is_lineage_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let l1 = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, l1) == 0 ? buf_set_u64(st, 24, 64) : (
          let u2 = buf_set_u64(st, 0, cur + 2) in
          u2 & 0
        )
      )
    ) :
    lgg_is_chain_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let l2 = wc_argv_copy(cur + 1, mem + 1024) in
        wc_path_safe_abs(mem + 1024, l2) == 0 ? buf_set_u64(st, 24, 64) : (
          let u2 = buf_set_u64(st, 0, cur + 2) in
          u2 & 0
        )
      )
    ) :
    fsg_is_lock_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let l3 = wc_argv_copy(cur + 1, mem + 2048) in
        wc_path_safe_abs(mem + 2048, l3) == 0 ? buf_set_u64(st, 24, 64) : (
          let u2 = buf_set_u64(st, 0, cur + 2) in
          u2 & 0
        )
      )
    ) :
    buf_set_u64(st, 24, 64)
  );

/// Runs 6 deterministic assertions covering all --lineage-guard-gate decision branches.
effect(fs_rw, mmap) fn lgg_selftest() -> int =
  let ok = (
    lgg_decide(0, 1, 1, 1) == 1 &&
    lgg_decide(1, 0, 1, 1) == 2 &&
    lgg_decide(1, 1, 0, 1) == 3 &&
    lgg_decide(1, 1, 1, 1) == 4 &&
    lgg_decide(1, 1, 1, 0) == 0 &&
    lgg_decide(0, 0, 0, 0) == 1
  ) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "GS_LINEAGE_GUARD_GATE_SELFTEST=PASS cases=6/6\n", 46) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "GS_LINEAGE_GUARD_GATE_SELFTEST=FAIL\n", 36) in
    sys_exit(1 + (w & 0))
  );

/// Runs de3_logistics_lineage_guard.elf directly; falls back to python3 repair only on non-zero rc.
effect(fs_rw, mmap, fork, execve, wait4, exit_group) fn lgg_exec_live(mem: int) -> int =
  let gb = lgg_put_guard_bin(mem + 5120) in
  let argv = mem + 12288 in
  let a0 = buf_set_u64(argv, 0, mem + 5120 + (gb & 0)) in
  let a1 = buf_set_u64(argv, 8, mem) in
  let a2 = buf_set_u64(argv, 16, mem + 1024) in
  let a3 = buf_set_u64(argv, 24, mem + 2048) in
  let a4 = buf_set_u64(argv, 32, 0) in
  let envp = mem + 12544 in
  let e0 = buf_set_u64(envp, 0, 0) in
  let rc = mcr_exec_wait(mem + 5120, argv + ((a0 + a1 + a2 + a3 + a4) & 0), envp + (e0 & 0), mem + 12800, 0, 0) in
  rc == 0 ? sys_exit(0) : (
    let pb = lgg_put_py_bin(mem + 6144) in
    let ps = lgg_put_py_script(mem + 6400) in
    let pr = lgg_put_repair(mem + 6656) in
    let b0 = buf_set_u64(argv, 0, mem + 6144 + (pb & 0)) in
    let b1 = buf_set_u64(argv, 8, mem + 6400 + (ps & 0)) in
    let b2 = buf_set_u64(argv, 16, mem + 6656 + (pr & 0)) in
    let b3 = buf_set_u64(argv, 24, 0) in
    let er = sys_execve(mem + 6144, argv + ((b0 + b1 + b2 + b3) & 0), envp) in
    let w = sys_write(2, "status=fail executed=false reason=repair_exec_failed\n", 53) in
    sys_exit(2 + ((er + w) & 0))
  );

/// Executes the fail-closed --lineage-guard-gate check.
effect(fs_rw, mmap, fork, execve, wait4, exit_group) fn lgg_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let d0 = lgg_put_lineage_default(mem) in
    let d1 = lgg_put_chain_default(mem + 1024) in
    let d2 = lgg_put_lock_default(mem + 2048) in
    let up = iterate(lgg_parse_step, argc, 0, argc, mem + ((z0 + d0 + d1 + d2) & 0)) in
    let err = buf_u64(st, 24 + (up & 0)) in
    err != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? lgg_selftest() : (
        let dry = buf_u64(st, 8) in
        let ok1 = lgg_file_ok(mem, mem + 4096) in
        let ok2 = lgg_file_ok(mem + 1024, mem + 4096) in
        let ok3 = lgg_file_ok(mem + 2048, mem + 4096) in
        let dec = lgg_decide(ok1, ok2, ok3, dry) in
        dec == 1 ? (let w = sys_write(2, "status=fail executed=false reason=lineage_invalid\n", 50) in sys_exit(2 + (w & 0))) :
        dec == 2 ? (let w = sys_write(2, "status=fail executed=false reason=chain_invalid\n", 48) in sys_exit(2 + (w & 0))) :
        dec == 3 ? (let w = sys_write(2, "status=fail executed=false reason=lock_invalid\n", 47) in sys_exit(2 + (w & 0))) :
        dec == 4 ? (let w = sys_write(1, "status=ok executed=false reason=would_exec_guard\n", 49) in sys_exit(0 + (w & 0))) :
        lgg_exec_live(mem)
      )
    )
  );


// === --sales-handoff-guard (read-only zero-libc preflight for sales-execution-handoff-sync.service) ===
/// Exact NUL-terminated match for `--sales-handoff-guard` (22 bytes).
effect(mmap) fn shg_is_mode_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==115 && (cli_argv_byte(idx,3)&255)==97 && (cli_argv_byte(idx,4)&255)==108 && (cli_argv_byte(idx,5)&255)==101 && (cli_argv_byte(idx,6)&255)==115 && (cli_argv_byte(idx,7)&255)==45 && (cli_argv_byte(idx,8)&255)==104 && (cli_argv_byte(idx,9)&255)==97 && (cli_argv_byte(idx,10)&255)==110 && (cli_argv_byte(idx,11)&255)==100 && (cli_argv_byte(idx,12)&255)==111 && (cli_argv_byte(idx,13)&255)==102 && (cli_argv_byte(idx,14)&255)==102 && (cli_argv_byte(idx,15)&255)==45 && (cli_argv_byte(idx,16)&255)==103 && (cli_argv_byte(idx,17)&255)==117 && (cli_argv_byte(idx,18)&255)==97 && (cli_argv_byte(idx,19)&255)==114 && (cli_argv_byte(idx,20)&255)==100 && (cli_argv_byte(idx,21)&255)==0) ? 1 : 0;
/// Exact NUL-terminated match for `--root` (7 bytes).
effect(mmap) fn shg_is_root_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==114 && (cli_argv_byte(idx,3)&255)==111 && (cli_argv_byte(idx,4)&255)==111 && (cli_argv_byte(idx,5)&255)==116 && (cli_argv_byte(idx,6)&255)==0) ? 1 : 0;
/// Writes NUL-terminated string (shg_put_def_1) into dst.
effect(mmap) fn shg_put_def_1(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 97) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 45) + mcr_sb(dst, 11, 109) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 110) + mcr_sb(dst, 14, 97) + mcr_sb(dst, 15, 103) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 117) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 116) + mcr_sb(dst, 23, 105) in
  let z6 = mcr_sb(dst, 24, 109) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 117) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 101) in
  let z8 = mcr_sb(dst, 32, 110) + mcr_sb(dst, 33, 116) + mcr_sb(dst, 34, 47) + mcr_sb(dst, 35, 79) in
  let z9 = mcr_sb(dst, 36, 102) + mcr_sb(dst, 37, 102) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 99) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 32) + mcr_sb(dst, 42, 77) + mcr_sb(dst, 43, 97) in
  let z11 = mcr_sb(dst, 44, 110) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 103) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 115) + mcr_sb(dst, 50, 47) + mcr_sb(dst, 51, 83) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 108) + mcr_sb(dst, 54, 101) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 32) + mcr_sb(dst, 57, 77) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 110) in
  let z15 = mcr_sb(dst, 60, 97) + mcr_sb(dst, 61, 103) + mcr_sb(dst, 62, 101) + mcr_sb(dst, 63, 114) in
  let z16 = mcr_sb(dst, 64, 115) + mcr_sb(dst, 65, 47) + mcr_sb(dst, 66, 115) + mcr_sb(dst, 67, 104) in
  let z17 = mcr_sb(dst, 68, 97) + mcr_sb(dst, 69, 114) + mcr_sb(dst, 70, 101) + mcr_sb(dst, 71, 100) in
  let z18 = mcr_sb(dst, 72, 47) + mcr_sb(dst, 73, 114) + mcr_sb(dst, 74, 117) + mcr_sb(dst, 75, 110) in
  let z19 = mcr_sb(dst, 76, 116) + mcr_sb(dst, 77, 105) + mcr_sb(dst, 78, 109) + mcr_sb(dst, 79, 101) in
  let z20 = mcr_sb(dst, 80, 95) + mcr_sb(dst, 81, 100) + mcr_sb(dst, 82, 101) + mcr_sb(dst, 83, 112) in
  let z21 = mcr_sb(dst, 84, 101) + mcr_sb(dst, 85, 110) + mcr_sb(dst, 86, 100) + mcr_sb(dst, 87, 101) in
  let z22 = mcr_sb(dst, 88, 110) + mcr_sb(dst, 89, 99) + mcr_sb(dst, 90, 121) + mcr_sb(dst, 91, 95) in
  let z23 = mcr_sb(dst, 92, 99) + mcr_sb(dst, 93, 104) + mcr_sb(dst, 94, 101) + mcr_sb(dst, 95, 99) in
  let z24 = mcr_sb(dst, 96, 107) + mcr_sb(dst, 97, 46) + mcr_sb(dst, 98, 112) + mcr_sb(dst, 99, 121) in
  let z25 = mcr_sb(dst, 100, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25) & 0;
/// Writes NUL-terminated string (shg_put_rel_1) into dst.
effect(mmap) fn shg_put_rel_1(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 115) + mcr_sb(dst, 2, 104) + mcr_sb(dst, 3, 97) in
  let z1 = mcr_sb(dst, 4, 114) + mcr_sb(dst, 5, 101) + mcr_sb(dst, 6, 100) + mcr_sb(dst, 7, 47) in
  let z2 = mcr_sb(dst, 8, 114) + mcr_sb(dst, 9, 117) + mcr_sb(dst, 10, 110) + mcr_sb(dst, 11, 116) in
  let z3 = mcr_sb(dst, 12, 105) + mcr_sb(dst, 13, 109) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 95) in
  let z4 = mcr_sb(dst, 16, 100) + mcr_sb(dst, 17, 101) + mcr_sb(dst, 18, 112) + mcr_sb(dst, 19, 101) in
  let z5 = mcr_sb(dst, 20, 110) + mcr_sb(dst, 21, 100) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 110) in
  let z6 = mcr_sb(dst, 24, 99) + mcr_sb(dst, 25, 121) + mcr_sb(dst, 26, 95) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 104) + mcr_sb(dst, 29, 101) + mcr_sb(dst, 30, 99) + mcr_sb(dst, 31, 107) in
  let z8 = mcr_sb(dst, 32, 46) + mcr_sb(dst, 33, 112) + mcr_sb(dst, 34, 121) + mcr_sb(dst, 35, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;
/// Writes NUL-terminated string (shg_put_def_2) into dst.
effect(mmap) fn shg_put_def_2(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 97) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 45) + mcr_sb(dst, 11, 109) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 110) + mcr_sb(dst, 14, 97) + mcr_sb(dst, 15, 103) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 117) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 116) + mcr_sb(dst, 23, 105) in
  let z6 = mcr_sb(dst, 24, 109) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 117) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 101) in
  let z8 = mcr_sb(dst, 32, 110) + mcr_sb(dst, 33, 116) + mcr_sb(dst, 34, 47) + mcr_sb(dst, 35, 79) in
  let z9 = mcr_sb(dst, 36, 102) + mcr_sb(dst, 37, 102) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 99) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 32) + mcr_sb(dst, 42, 77) + mcr_sb(dst, 43, 97) in
  let z11 = mcr_sb(dst, 44, 110) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 103) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 115) + mcr_sb(dst, 50, 47) + mcr_sb(dst, 51, 83) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 108) + mcr_sb(dst, 54, 101) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 32) + mcr_sb(dst, 57, 77) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 110) in
  let z15 = mcr_sb(dst, 60, 97) + mcr_sb(dst, 61, 103) + mcr_sb(dst, 62, 101) + mcr_sb(dst, 63, 114) in
  let z16 = mcr_sb(dst, 64, 115) + mcr_sb(dst, 65, 47) + mcr_sb(dst, 66, 67) + mcr_sb(dst, 67, 111) in
  let z17 = mcr_sb(dst, 68, 110) + mcr_sb(dst, 69, 116) + mcr_sb(dst, 70, 97) + mcr_sb(dst, 71, 105) in
  let z18 = mcr_sb(dst, 72, 110) + mcr_sb(dst, 73, 101) + mcr_sb(dst, 74, 114) + mcr_sb(dst, 75, 32) in
  let z19 = mcr_sb(dst, 76, 83) + mcr_sb(dst, 77, 97) + mcr_sb(dst, 78, 108) + mcr_sb(dst, 79, 101) in
  let z20 = mcr_sb(dst, 80, 115) + mcr_sb(dst, 81, 47) + mcr_sb(dst, 82, 115) + mcr_sb(dst, 83, 114) in
  let z21 = mcr_sb(dst, 84, 99) + mcr_sb(dst, 85, 47) + mcr_sb(dst, 86, 99) + mcr_sb(dst, 87, 108) in
  let z22 = mcr_sb(dst, 88, 105) + mcr_sb(dst, 89, 101) + mcr_sb(dst, 90, 110) + mcr_sb(dst, 91, 116) in
  let z23 = mcr_sb(dst, 92, 95) + mcr_sb(dst, 93, 114) + mcr_sb(dst, 94, 101) + mcr_sb(dst, 95, 113) in
  let z24 = mcr_sb(dst, 96, 117) + mcr_sb(dst, 97, 101) + mcr_sb(dst, 98, 115) + mcr_sb(dst, 99, 116) in
  let z25 = mcr_sb(dst, 100, 95) + mcr_sb(dst, 101, 98) + mcr_sb(dst, 102, 114) + mcr_sb(dst, 103, 105) in
  let z26 = mcr_sb(dst, 104, 100) + mcr_sb(dst, 105, 103) + mcr_sb(dst, 106, 101) + mcr_sb(dst, 107, 46) in
  let z27 = mcr_sb(dst, 108, 112) + mcr_sb(dst, 109, 121) + mcr_sb(dst, 110, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27) & 0;
/// Writes NUL-terminated string (shg_put_rel_2) into dst.
effect(mmap) fn shg_put_rel_2(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 67) + mcr_sb(dst, 2, 111) + mcr_sb(dst, 3, 110) in
  let z1 = mcr_sb(dst, 4, 116) + mcr_sb(dst, 5, 97) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 110) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 114) + mcr_sb(dst, 10, 32) + mcr_sb(dst, 11, 83) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 108) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 115) in
  let z4 = mcr_sb(dst, 16, 47) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 114) + mcr_sb(dst, 19, 99) in
  let z5 = mcr_sb(dst, 20, 47) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 108) + mcr_sb(dst, 23, 105) in
  let z6 = mcr_sb(dst, 24, 101) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 116) + mcr_sb(dst, 27, 95) in
  let z7 = mcr_sb(dst, 28, 114) + mcr_sb(dst, 29, 101) + mcr_sb(dst, 30, 113) + mcr_sb(dst, 31, 117) in
  let z8 = mcr_sb(dst, 32, 101) + mcr_sb(dst, 33, 115) + mcr_sb(dst, 34, 116) + mcr_sb(dst, 35, 95) in
  let z9 = mcr_sb(dst, 36, 98) + mcr_sb(dst, 37, 114) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 100) in
  let z10 = mcr_sb(dst, 40, 103) + mcr_sb(dst, 41, 101) + mcr_sb(dst, 42, 46) + mcr_sb(dst, 43, 112) in
  let z11 = mcr_sb(dst, 44, 121) + mcr_sb(dst, 45, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;
/// Writes NUL-terminated string (shg_put_def_3) into dst.
effect(mmap) fn shg_put_def_3(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 97) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 45) + mcr_sb(dst, 11, 109) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 110) + mcr_sb(dst, 14, 97) + mcr_sb(dst, 15, 103) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 117) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 116) + mcr_sb(dst, 23, 105) in
  let z6 = mcr_sb(dst, 24, 109) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 117) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 101) in
  let z8 = mcr_sb(dst, 32, 110) + mcr_sb(dst, 33, 116) + mcr_sb(dst, 34, 47) + mcr_sb(dst, 35, 79) in
  let z9 = mcr_sb(dst, 36, 102) + mcr_sb(dst, 37, 102) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 99) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 32) + mcr_sb(dst, 42, 77) + mcr_sb(dst, 43, 97) in
  let z11 = mcr_sb(dst, 44, 110) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 103) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 115) + mcr_sb(dst, 50, 47) + mcr_sb(dst, 51, 83) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 108) + mcr_sb(dst, 54, 101) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 32) + mcr_sb(dst, 57, 77) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 110) in
  let z15 = mcr_sb(dst, 60, 97) + mcr_sb(dst, 61, 103) + mcr_sb(dst, 62, 101) + mcr_sb(dst, 63, 114) in
  let z16 = mcr_sb(dst, 64, 115) + mcr_sb(dst, 65, 47) + mcr_sb(dst, 66, 68) + mcr_sb(dst, 67, 117) in
  let z17 = mcr_sb(dst, 68, 109) + mcr_sb(dst, 69, 112) + mcr_sb(dst, 70, 32) + mcr_sb(dst, 71, 84) in
  let z18 = mcr_sb(dst, 72, 114) + mcr_sb(dst, 73, 117) + mcr_sb(dst, 74, 99) + mcr_sb(dst, 75, 107) in
  let z19 = mcr_sb(dst, 76, 32) + mcr_sb(dst, 77, 83) + mcr_sb(dst, 78, 97) + mcr_sb(dst, 79, 108) in
  let z20 = mcr_sb(dst, 80, 101) + mcr_sb(dst, 81, 115) + mcr_sb(dst, 82, 47) + mcr_sb(dst, 83, 115) in
  let z21 = mcr_sb(dst, 84, 114) + mcr_sb(dst, 85, 99) + mcr_sb(dst, 86, 47) + mcr_sb(dst, 87, 99) in
  let z22 = mcr_sb(dst, 88, 108) + mcr_sb(dst, 89, 105) + mcr_sb(dst, 90, 101) + mcr_sb(dst, 91, 110) in
  let z23 = mcr_sb(dst, 92, 116) + mcr_sb(dst, 93, 95) + mcr_sb(dst, 94, 114) + mcr_sb(dst, 95, 101) in
  let z24 = mcr_sb(dst, 96, 113) + mcr_sb(dst, 97, 117) + mcr_sb(dst, 98, 101) + mcr_sb(dst, 99, 115) in
  let z25 = mcr_sb(dst, 100, 116) + mcr_sb(dst, 101, 95) + mcr_sb(dst, 102, 98) + mcr_sb(dst, 103, 114) in
  let z26 = mcr_sb(dst, 104, 105) + mcr_sb(dst, 105, 100) + mcr_sb(dst, 106, 103) + mcr_sb(dst, 107, 101) in
  let z27 = mcr_sb(dst, 108, 46) + mcr_sb(dst, 109, 112) + mcr_sb(dst, 110, 121) + mcr_sb(dst, 111, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27) & 0;
/// Writes NUL-terminated string (shg_put_rel_3) into dst.
effect(mmap) fn shg_put_rel_3(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 68) + mcr_sb(dst, 2, 117) + mcr_sb(dst, 3, 109) in
  let z1 = mcr_sb(dst, 4, 112) + mcr_sb(dst, 5, 32) + mcr_sb(dst, 6, 84) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 117) + mcr_sb(dst, 9, 99) + mcr_sb(dst, 10, 107) + mcr_sb(dst, 11, 32) in
  let z3 = mcr_sb(dst, 12, 83) + mcr_sb(dst, 13, 97) + mcr_sb(dst, 14, 108) + mcr_sb(dst, 15, 101) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 47) + mcr_sb(dst, 18, 115) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 99) + mcr_sb(dst, 21, 47) + mcr_sb(dst, 22, 99) + mcr_sb(dst, 23, 108) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 110) + mcr_sb(dst, 27, 116) in
  let z7 = mcr_sb(dst, 28, 95) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 113) in
  let z8 = mcr_sb(dst, 32, 117) + mcr_sb(dst, 33, 101) + mcr_sb(dst, 34, 115) + mcr_sb(dst, 35, 116) in
  let z9 = mcr_sb(dst, 36, 95) + mcr_sb(dst, 37, 98) + mcr_sb(dst, 38, 114) + mcr_sb(dst, 39, 105) in
  let z10 = mcr_sb(dst, 40, 100) + mcr_sb(dst, 41, 103) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 46) in
  let z11 = mcr_sb(dst, 44, 112) + mcr_sb(dst, 45, 121) + mcr_sb(dst, 46, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;
/// Writes NUL-terminated string (shg_put_def_4) into dst.
effect(mmap) fn shg_put_def_4(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 97) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 45) + mcr_sb(dst, 11, 109) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 110) + mcr_sb(dst, 14, 97) + mcr_sb(dst, 15, 103) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 117) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 116) + mcr_sb(dst, 23, 105) in
  let z6 = mcr_sb(dst, 24, 109) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 117) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 101) in
  let z8 = mcr_sb(dst, 32, 110) + mcr_sb(dst, 33, 116) + mcr_sb(dst, 34, 47) + mcr_sb(dst, 35, 79) in
  let z9 = mcr_sb(dst, 36, 102) + mcr_sb(dst, 37, 102) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 99) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 32) + mcr_sb(dst, 42, 77) + mcr_sb(dst, 43, 97) in
  let z11 = mcr_sb(dst, 44, 110) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 103) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 115) + mcr_sb(dst, 50, 47) + mcr_sb(dst, 51, 83) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 108) + mcr_sb(dst, 54, 101) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 32) + mcr_sb(dst, 57, 77) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 110) in
  let z15 = mcr_sb(dst, 60, 97) + mcr_sb(dst, 61, 103) + mcr_sb(dst, 62, 101) + mcr_sb(dst, 63, 114) in
  let z16 = mcr_sb(dst, 64, 115) + mcr_sb(dst, 65, 47) + mcr_sb(dst, 66, 115) + mcr_sb(dst, 67, 104) in
  let z17 = mcr_sb(dst, 68, 97) + mcr_sb(dst, 69, 114) + mcr_sb(dst, 70, 101) + mcr_sb(dst, 71, 100) in
  let z18 = mcr_sb(dst, 72, 47) + mcr_sb(dst, 73, 101) + mcr_sb(dst, 74, 120) + mcr_sb(dst, 75, 101) in
  let z19 = mcr_sb(dst, 76, 99) + mcr_sb(dst, 77, 117) + mcr_sb(dst, 78, 116) + mcr_sb(dst, 79, 105) in
  let z20 = mcr_sb(dst, 80, 111) + mcr_sb(dst, 81, 110) + mcr_sb(dst, 82, 95) + mcr_sb(dst, 83, 104) in
  let z21 = mcr_sb(dst, 84, 97) + mcr_sb(dst, 85, 110) + mcr_sb(dst, 86, 100) + mcr_sb(dst, 87, 111) in
  let z22 = mcr_sb(dst, 88, 102) + mcr_sb(dst, 89, 102) + mcr_sb(dst, 90, 95) + mcr_sb(dst, 91, 116) in
  let z23 = mcr_sb(dst, 92, 101) + mcr_sb(dst, 93, 108) + mcr_sb(dst, 94, 101) + mcr_sb(dst, 95, 103) in
  let z24 = mcr_sb(dst, 96, 114) + mcr_sb(dst, 97, 97) + mcr_sb(dst, 98, 109) + mcr_sb(dst, 99, 95) in
  let z25 = mcr_sb(dst, 100, 115) + mcr_sb(dst, 101, 121) + mcr_sb(dst, 102, 110) + mcr_sb(dst, 103, 99) in
  let z26 = mcr_sb(dst, 104, 46) + mcr_sb(dst, 105, 112) + mcr_sb(dst, 106, 121) + mcr_sb(dst, 107, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26) & 0;
/// Writes NUL-terminated string (shg_put_rel_4) into dst.
effect(mmap) fn shg_put_rel_4(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 115) + mcr_sb(dst, 2, 104) + mcr_sb(dst, 3, 97) in
  let z1 = mcr_sb(dst, 4, 114) + mcr_sb(dst, 5, 101) + mcr_sb(dst, 6, 100) + mcr_sb(dst, 7, 47) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 120) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 99) in
  let z3 = mcr_sb(dst, 12, 117) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 105) + mcr_sb(dst, 15, 111) in
  let z4 = mcr_sb(dst, 16, 110) + mcr_sb(dst, 17, 95) + mcr_sb(dst, 18, 104) + mcr_sb(dst, 19, 97) in
  let z5 = mcr_sb(dst, 20, 110) + mcr_sb(dst, 21, 100) + mcr_sb(dst, 22, 111) + mcr_sb(dst, 23, 102) in
  let z6 = mcr_sb(dst, 24, 102) + mcr_sb(dst, 25, 95) + mcr_sb(dst, 26, 116) + mcr_sb(dst, 27, 101) in
  let z7 = mcr_sb(dst, 28, 108) + mcr_sb(dst, 29, 101) + mcr_sb(dst, 30, 103) + mcr_sb(dst, 31, 114) in
  let z8 = mcr_sb(dst, 32, 97) + mcr_sb(dst, 33, 109) + mcr_sb(dst, 34, 95) + mcr_sb(dst, 35, 115) in
  let z9 = mcr_sb(dst, 36, 121) + mcr_sb(dst, 37, 110) + mcr_sb(dst, 38, 99) + mcr_sb(dst, 39, 46) in
  let z10 = mcr_sb(dst, 40, 112) + mcr_sb(dst, 41, 121) + mcr_sb(dst, 42, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;
/// Writes NUL-terminated string (shg_put_def_5) into dst.
effect(mmap) fn shg_put_def_5(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 97) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 45) + mcr_sb(dst, 11, 109) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 110) + mcr_sb(dst, 14, 97) + mcr_sb(dst, 15, 103) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 117) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 116) + mcr_sb(dst, 23, 105) in
  let z6 = mcr_sb(dst, 24, 109) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 117) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 101) in
  let z8 = mcr_sb(dst, 32, 110) + mcr_sb(dst, 33, 116) + mcr_sb(dst, 34, 47) + mcr_sb(dst, 35, 79) in
  let z9 = mcr_sb(dst, 36, 102) + mcr_sb(dst, 37, 102) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 99) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 32) + mcr_sb(dst, 42, 77) + mcr_sb(dst, 43, 97) in
  let z11 = mcr_sb(dst, 44, 110) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 103) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 115) + mcr_sb(dst, 50, 47) + mcr_sb(dst, 51, 83) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 108) + mcr_sb(dst, 54, 101) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 32) + mcr_sb(dst, 57, 77) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 110) in
  let z15 = mcr_sb(dst, 60, 97) + mcr_sb(dst, 61, 103) + mcr_sb(dst, 62, 101) + mcr_sb(dst, 63, 114) in
  let z16 = mcr_sb(dst, 64, 115) + mcr_sb(dst, 65, 47) + mcr_sb(dst, 66, 67) + mcr_sb(dst, 67, 111) in
  let z17 = mcr_sb(dst, 68, 110) + mcr_sb(dst, 69, 116) + mcr_sb(dst, 70, 97) + mcr_sb(dst, 71, 105) in
  let z18 = mcr_sb(dst, 72, 110) + mcr_sb(dst, 73, 101) + mcr_sb(dst, 74, 114) + mcr_sb(dst, 75, 32) in
  let z19 = mcr_sb(dst, 76, 83) + mcr_sb(dst, 77, 97) + mcr_sb(dst, 78, 108) + mcr_sb(dst, 79, 101) in
  let z20 = mcr_sb(dst, 80, 115) + mcr_sb(dst, 81, 47) + mcr_sb(dst, 82, 115) + mcr_sb(dst, 83, 114) in
  let z21 = mcr_sb(dst, 84, 99) + mcr_sb(dst, 85, 47) + mcr_sb(dst, 86, 101) + mcr_sb(dst, 87, 120) in
  let z22 = mcr_sb(dst, 88, 101) + mcr_sb(dst, 89, 99) + mcr_sb(dst, 90, 117) + mcr_sb(dst, 91, 116) in
  let z23 = mcr_sb(dst, 92, 105) + mcr_sb(dst, 93, 111) + mcr_sb(dst, 94, 110) + mcr_sb(dst, 95, 95) in
  let z24 = mcr_sb(dst, 96, 104) + mcr_sb(dst, 97, 97) + mcr_sb(dst, 98, 110) + mcr_sb(dst, 99, 100) in
  let z25 = mcr_sb(dst, 100, 111) + mcr_sb(dst, 101, 102) + mcr_sb(dst, 102, 102) + mcr_sb(dst, 103, 95) in
  let z26 = mcr_sb(dst, 104, 98) + mcr_sb(dst, 105, 114) + mcr_sb(dst, 106, 105) + mcr_sb(dst, 107, 100) in
  let z27 = mcr_sb(dst, 108, 103) + mcr_sb(dst, 109, 101) + mcr_sb(dst, 110, 46) + mcr_sb(dst, 111, 112) in
  let z28 = mcr_sb(dst, 112, 121) + mcr_sb(dst, 113, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28) & 0;
/// Writes NUL-terminated string (shg_put_rel_5) into dst.
effect(mmap) fn shg_put_rel_5(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 67) + mcr_sb(dst, 2, 111) + mcr_sb(dst, 3, 110) in
  let z1 = mcr_sb(dst, 4, 116) + mcr_sb(dst, 5, 97) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 110) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 114) + mcr_sb(dst, 10, 32) + mcr_sb(dst, 11, 83) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 108) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 115) in
  let z4 = mcr_sb(dst, 16, 47) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 114) + mcr_sb(dst, 19, 99) in
  let z5 = mcr_sb(dst, 20, 47) + mcr_sb(dst, 21, 101) + mcr_sb(dst, 22, 120) + mcr_sb(dst, 23, 101) in
  let z6 = mcr_sb(dst, 24, 99) + mcr_sb(dst, 25, 117) + mcr_sb(dst, 26, 116) + mcr_sb(dst, 27, 105) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 110) + mcr_sb(dst, 30, 95) + mcr_sb(dst, 31, 104) in
  let z8 = mcr_sb(dst, 32, 97) + mcr_sb(dst, 33, 110) + mcr_sb(dst, 34, 100) + mcr_sb(dst, 35, 111) in
  let z9 = mcr_sb(dst, 36, 102) + mcr_sb(dst, 37, 102) + mcr_sb(dst, 38, 95) + mcr_sb(dst, 39, 98) in
  let z10 = mcr_sb(dst, 40, 114) + mcr_sb(dst, 41, 105) + mcr_sb(dst, 42, 100) + mcr_sb(dst, 43, 103) in
  let z11 = mcr_sb(dst, 44, 101) + mcr_sb(dst, 45, 46) + mcr_sb(dst, 46, 112) + mcr_sb(dst, 47, 121) in
  let z12 = mcr_sb(dst, 48, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Pure decision helper for --sales-handoff-guard (returns 0 if all 5 ok, else 2).
fn shg_decide(o1: int, o2: int, o3: int, o4: int, o5: int, dry: int) -> int =
  (o1 == 1 && o2 == 1 && o3 == 1 && o4 == 1 && o5 == 1) ? (dry == 1 ? 0 : 0) : 2;

/// Self-tests pure decision table for --sales-handoff-guard (6/6 checks).
effect(fs_rw, exit_group) fn shg_selftest() -> int =
  let c1 = (shg_decide(1, 1, 1, 1, 1, 1) == 0) ? 1 : 0 in
  let c2 = (shg_decide(1, 1, 1, 1, 1, 0) == 0) ? 1 : 0 in
  let c3 = (shg_decide(0, 1, 1, 1, 1, 1) == 2) ? 1 : 0 in
  let c4 = (shg_decide(1, 0, 1, 1, 1, 1) == 2) ? 1 : 0 in
  let c5 = (shg_decide(1, 1, 0, 1, 1, 0) == 2) ? 1 : 0 in
  let c6 = (shg_decide(1, 1, 1, 1, 0, 1) == 2) ? 1 : 0 in
  let total = c1 + c2 + c3 + c4 + c5 + c6 in
  total == 6 ? (
    let w = sys_write(1, "SHG_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "SHG_SELFTEST=FAIL\n", 18) in
    sys_exit(1 + (w & 0))
  );

/// Parses --sales-handoff-guard CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// State layout: [0]=cur, [8]=dry, [16]=selftest, [24]=err, [32]=has_root, [40]=root_argv_idx, [48]=root_len.
effect(fs_rw, mmap) fn shg_parse_step(i: int, k: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? (
      let u1 = buf_set_u64(st, 8, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    egress_is_selftest_flag(cur) == 1 ? (
      let u1 = buf_set_u64(st, 16, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    shg_is_root_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 32, 1) in
          let u2 = buf_set_u64(st, 40, cur + 1) in
          let u3 = buf_set_u64(st, 48, rl) in
          let u4 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3 + u4) & 0
        )
      )
    ) :
    buf_set_u64(st, 24, 64)
  );

/// Checks one target file using either direct default path or argv-copied root + relative suffix.
effect(fs_rw, mmap) fn shg_check_one(idx: int, mem: int) -> int =
  let st = mem + 16384 in
  let has_root = buf_u64(st, 32) in
  let pbuf = mem + 2048 in
  let sbuf = mem + 4096 in
  has_root == 0 ? (
    let pw = (idx == 1) ? shg_put_def_1(pbuf) :
             (idx == 2) ? shg_put_def_2(pbuf) :
             (idx == 3) ? shg_put_def_3(pbuf) :
             (idx == 4) ? shg_put_def_4(pbuf) :
             shg_put_def_5(pbuf) in
    lgg_file_ok(pbuf + (pw & 0), sbuf)
  ) : (
    let ridx = buf_u64(st, 40) in
    let rl = wc_argv_copy(ridx, pbuf) in
    let dst = pbuf + rl in
    let pw = (idx == 1) ? shg_put_rel_1(dst) :
             (idx == 2) ? shg_put_rel_2(dst) :
             (idx == 3) ? shg_put_rel_3(dst) :
             (idx == 4) ? shg_put_rel_4(dst) :
             shg_put_rel_5(dst) in
    lgg_file_ok(pbuf + (pw & 0), sbuf)
  );

/// Executes the fail-closed read-only --sales-handoff-guard preflight check.
effect(fs_rw, mmap, exit_group) fn shg_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) in
    let up = iterate(shg_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    let err = buf_u64(st, 24 + (up & 0)) in
    err != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? shg_selftest() : (
        let dry = buf_u64(st, 8) in
        let o1 = shg_check_one(1, mem) in
        let o2 = shg_check_one(2, mem) in
        let o3 = shg_check_one(3, mem) in
        let o4 = shg_check_one(4, mem) in
        let o5 = shg_check_one(5, mem) in
        let rc = shg_decide(o1, o2, o3, o4, o5, dry) in
        rc == 0 ? (
          let w = sys_write(1, "status=ok executed=false reason=preflight_ok checks=5/5\n", 56) in
          sys_exit(0 + (w & 0))
        ) : (
          let w = sys_write(2, "status=fail executed=false reason=missing_or_invalid_step\n", 58) in
          sys_exit(2 + (w & 0))
        )
      )
    )
  );


// === --runtime-sweeper-guard (read-only zero-libc preflight for office-logistics-runtime-sweeper.service) ===
/// Exact NUL-terminated match for `--runtime-sweeper-guard` (24 bytes).
effect(mmap) fn rsg_is_mode_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==114 && (cli_argv_byte(idx,3)&255)==117 && (cli_argv_byte(idx,4)&255)==110 && (cli_argv_byte(idx,5)&255)==116 && (cli_argv_byte(idx,6)&255)==105 && (cli_argv_byte(idx,7)&255)==109 && (cli_argv_byte(idx,8)&255)==101 && (cli_argv_byte(idx,9)&255)==45 && (cli_argv_byte(idx,10)&255)==115 && (cli_argv_byte(idx,11)&255)==119 && (cli_argv_byte(idx,12)&255)==101 && (cli_argv_byte(idx,13)&255)==101 && (cli_argv_byte(idx,14)&255)==112 && (cli_argv_byte(idx,15)&255)==101 && (cli_argv_byte(idx,16)&255)==114 && (cli_argv_byte(idx,17)&255)==45 && (cli_argv_byte(idx,18)&255)==103 && (cli_argv_byte(idx,19)&255)==117 && (cli_argv_byte(idx,20)&255)==97 && (cli_argv_byte(idx,21)&255)==114 && (cli_argv_byte(idx,22)&255)==100 && (cli_argv_byte(idx,23)&255)==0) ? 1 : 0;
/// Exact NUL-terminated match for `--registry` (11 bytes).
effect(mmap) fn rsg_is_reg_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==114 && (cli_argv_byte(idx,3)&255)==101 && (cli_argv_byte(idx,4)&255)==103 && (cli_argv_byte(idx,5)&255)==105 && (cli_argv_byte(idx,6)&255)==115 && (cli_argv_byte(idx,7)&255)==116 && (cli_argv_byte(idx,8)&255)==114 && (cli_argv_byte(idx,9)&255)==121 && (cli_argv_byte(idx,10)&255)==0) ? 1 : 0;
/// Exact NUL-terminated match for `--runtime-py` (13 bytes).
effect(mmap) fn rsg_is_rt_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==114 && (cli_argv_byte(idx,3)&255)==117 && (cli_argv_byte(idx,4)&255)==110 && (cli_argv_byte(idx,5)&255)==116 && (cli_argv_byte(idx,6)&255)==105 && (cli_argv_byte(idx,7)&255)==109 && (cli_argv_byte(idx,8)&255)==101 && (cli_argv_byte(idx,9)&255)==45 && (cli_argv_byte(idx,10)&255)==112 && (cli_argv_byte(idx,11)&255)==121 && (cli_argv_byte(idx,12)&255)==0) ? 1 : 0;
/// Writes NUL-terminated string (rsg_put_def_reg) into dst.
effect(mmap) fn rsg_put_def_reg(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 97) + mcr_sb(dst, 2, 48) + mcr_sb(dst, 3, 47) in
  let z1 = mcr_sb(dst, 4, 117) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 114) + mcr_sb(dst, 7, 47) in
  let z2 = mcr_sb(dst, 8, 112) + mcr_sb(dst, 9, 114) + mcr_sb(dst, 10, 111) + mcr_sb(dst, 11, 106) in
  let z3 = mcr_sb(dst, 12, 101) + mcr_sb(dst, 13, 99) + mcr_sb(dst, 14, 116) + mcr_sb(dst, 15, 115) in
  let z4 = mcr_sb(dst, 16, 47) + mcr_sb(dst, 17, 79) + mcr_sb(dst, 18, 102) + mcr_sb(dst, 19, 102) in
  let z5 = mcr_sb(dst, 20, 105) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 32) in
  let z6 = mcr_sb(dst, 24, 77) + mcr_sb(dst, 25, 97) + mcr_sb(dst, 26, 110) + mcr_sb(dst, 27, 97) in
  let z7 = mcr_sb(dst, 28, 103) + mcr_sb(dst, 29, 101) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 47) + mcr_sb(dst, 33, 76) + mcr_sb(dst, 34, 111) + mcr_sb(dst, 35, 103) in
  let z9 = mcr_sb(dst, 36, 105) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 105) in
  let z10 = mcr_sb(dst, 40, 99) + mcr_sb(dst, 41, 115) + mcr_sb(dst, 42, 32) + mcr_sb(dst, 43, 77) in
  let z11 = mcr_sb(dst, 44, 97) + mcr_sb(dst, 45, 110) + mcr_sb(dst, 46, 97) + mcr_sb(dst, 47, 103) in
  let z12 = mcr_sb(dst, 48, 101) + mcr_sb(dst, 49, 114) + mcr_sb(dst, 50, 115) + mcr_sb(dst, 51, 47) in
  let z13 = mcr_sb(dst, 52, 115) + mcr_sb(dst, 53, 104) + mcr_sb(dst, 54, 97) + mcr_sb(dst, 55, 114) in
  let z14 = mcr_sb(dst, 56, 101) + mcr_sb(dst, 57, 100) + mcr_sb(dst, 58, 47) + mcr_sb(dst, 59, 109) in
  let z15 = mcr_sb(dst, 60, 97) + mcr_sb(dst, 61, 110) + mcr_sb(dst, 62, 97) + mcr_sb(dst, 63, 103) in
  let z16 = mcr_sb(dst, 64, 101) + mcr_sb(dst, 65, 114) + mcr_sb(dst, 66, 95) + mcr_sb(dst, 67, 114) in
  let z17 = mcr_sb(dst, 68, 101) + mcr_sb(dst, 69, 103) + mcr_sb(dst, 70, 105) + mcr_sb(dst, 71, 115) in
  let z18 = mcr_sb(dst, 72, 116) + mcr_sb(dst, 73, 114) + mcr_sb(dst, 74, 121) + mcr_sb(dst, 75, 46) in
  let z19 = mcr_sb(dst, 76, 106) + mcr_sb(dst, 77, 115) + mcr_sb(dst, 78, 111) + mcr_sb(dst, 79, 110) in
  let z20 = mcr_sb(dst, 80, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20) & 0;
/// Writes NUL-terminated string (rsg_put_def_rt) into dst.
effect(mmap) fn rsg_put_def_rt(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 103) in
  let z2 = mcr_sb(dst, 8, 105) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 116) + mcr_sb(dst, 11, 105) in
  let z3 = mcr_sb(dst, 12, 99) + mcr_sb(dst, 13, 115) + mcr_sb(dst, 14, 45) + mcr_sb(dst, 15, 109) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 110) + mcr_sb(dst, 18, 97) + mcr_sb(dst, 19, 103) in
  let z5 = mcr_sb(dst, 20, 101) + mcr_sb(dst, 21, 114) + mcr_sb(dst, 22, 45) + mcr_sb(dst, 23, 116) in
  let z6 = mcr_sb(dst, 24, 111) + mcr_sb(dst, 25, 112) + mcr_sb(dst, 26, 111) + mcr_sb(dst, 27, 108) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 103) + mcr_sb(dst, 30, 121) + mcr_sb(dst, 31, 47) in
  let z8 = mcr_sb(dst, 32, 99) + mcr_sb(dst, 33, 117) + mcr_sb(dst, 34, 114) + mcr_sb(dst, 35, 114) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 110) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 47) in
  let z10 = mcr_sb(dst, 40, 79) + mcr_sb(dst, 41, 102) + mcr_sb(dst, 42, 102) + mcr_sb(dst, 43, 105) in
  let z11 = mcr_sb(dst, 44, 99) + mcr_sb(dst, 45, 101) + mcr_sb(dst, 46, 32) + mcr_sb(dst, 47, 77) in
  let z12 = mcr_sb(dst, 48, 97) + mcr_sb(dst, 49, 110) + mcr_sb(dst, 50, 97) + mcr_sb(dst, 51, 103) in
  let z13 = mcr_sb(dst, 52, 101) + mcr_sb(dst, 53, 114) + mcr_sb(dst, 54, 115) + mcr_sb(dst, 55, 47) in
  let z14 = mcr_sb(dst, 56, 76) + mcr_sb(dst, 57, 111) + mcr_sb(dst, 58, 103) + mcr_sb(dst, 59, 105) in
  let z15 = mcr_sb(dst, 60, 115) + mcr_sb(dst, 61, 116) + mcr_sb(dst, 62, 105) + mcr_sb(dst, 63, 99) in
  let z16 = mcr_sb(dst, 64, 115) + mcr_sb(dst, 65, 32) + mcr_sb(dst, 66, 77) + mcr_sb(dst, 67, 97) in
  let z17 = mcr_sb(dst, 68, 110) + mcr_sb(dst, 69, 97) + mcr_sb(dst, 70, 103) + mcr_sb(dst, 71, 101) in
  let z18 = mcr_sb(dst, 72, 114) + mcr_sb(dst, 73, 115) + mcr_sb(dst, 74, 47) + mcr_sb(dst, 75, 115) in
  let z19 = mcr_sb(dst, 76, 104) + mcr_sb(dst, 77, 97) + mcr_sb(dst, 78, 114) + mcr_sb(dst, 79, 101) in
  let z20 = mcr_sb(dst, 80, 100) + mcr_sb(dst, 81, 47) + mcr_sb(dst, 82, 114) + mcr_sb(dst, 83, 117) in
  let z21 = mcr_sb(dst, 84, 110) + mcr_sb(dst, 85, 116) + mcr_sb(dst, 86, 105) + mcr_sb(dst, 87, 109) in
  let z22 = mcr_sb(dst, 88, 101) + mcr_sb(dst, 89, 46) + mcr_sb(dst, 90, 112) + mcr_sb(dst, 91, 121) in
  let z23 = mcr_sb(dst, 92, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23) & 0;

/// Pure decision helper for --runtime-sweeper-guard (0 if both ok, else 2).
fn rsg_decide(reg_ok: int, rt_ok: int, dry: int) -> int =
  (reg_ok == 1 && rt_ok == 1) ? (dry == 1 ? 0 : 0) : 2;

/// Skips leading ASCII whitespace while scanning for JSON object start '{'.
effect(mmap) fn rsg_skip_ws(acc: int, _k: int, b: int) -> int =
  acc < 0 ? acc : (
    let c = buf_byte(b, acc) & 255 in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Checks that registry path is a non-empty regular file (O_NOFOLLOW) starting with '{'.
effect(fs_rw, mmap) fn rsg_reg_ok(path: int, sbuf: int, rbuf: int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 : (
    let fst = sys_fstat(fd, sbuf) in
    (fst != 0) ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let mode = buf_u64(sbuf, 24) & 61440 in
      let fsz = buf_u64(sbuf, 48) in
      (mode != 32768 || fsz <= 0) ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
        let n = sys_read(fd, rbuf, 64) in
        let cl = sys_close(fd) in
        n <= 0 ? (0 + (cl & 0)) : (
          let r = iterate(rsg_skip_ws, n, 0, rbuf) in
          let idx = r < 0 ? (0 - 1 - r) : r in
          (idx < n && (buf_byte(rbuf, idx) & 255) == 123) ? (1 + (cl & 0)) : (0 + (cl & 0))
        )
      )
    )
  );

/// Self-tests pure decision table for --runtime-sweeper-guard (6/6 checks).
effect(fs_rw, exit_group) fn rsg_selftest() -> int =
  let c1 = (rsg_decide(1, 1, 1) == 0) ? 1 : 0 in
  let c2 = (rsg_decide(1, 1, 0) == 0) ? 1 : 0 in
  let c3 = (rsg_decide(0, 1, 1) == 2) ? 1 : 0 in
  let c4 = (rsg_decide(1, 0, 1) == 2) ? 1 : 0 in
  let c5 = (rsg_decide(0, 0, 1) == 2) ? 1 : 0 in
  let c6 = (rsg_decide(0, 1, 0) == 2) ? 1 : 0 in
  let total = c1 + c2 + c3 + c4 + c5 + c6 in
  total == 6 ? (
    let w = sys_write(1, "RSG_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "RSG_SELFTEST=FAIL\n", 18) in
    sys_exit(1 + (w & 0))
  );

/// Parses --runtime-sweeper-guard CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// State layout: [0]=cur, [8]=dry, [16]=selftest, [24]=err, [32]=has_reg, [40]=reg_idx, [48]=has_rt, [56]=rt_idx.
effect(fs_rw, mmap) fn rsg_parse_step(i: int, k: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? (
      let u1 = buf_set_u64(st, 8, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    egress_is_selftest_flag(cur) == 1 ? (
      let u1 = buf_set_u64(st, 16, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    rsg_is_reg_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 32, 1) in
          let u2 = buf_set_u64(st, 40, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    rsg_is_rt_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 48, 1) in
          let u2 = buf_set_u64(st, 56, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    buf_set_u64(st, 24, 64)
  );

/// Executes the fail-closed read-only --runtime-sweeper-guard preflight check.
effect(fs_rw, mmap, exit_group) fn rsg_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(rsg_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    let err = buf_u64(st, 24 + (up & 0)) in
    err != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? rsg_selftest() : (
        let dry = buf_u64(st, 8) in
        let pbuf1 = mem + 2048 in
        let pbuf2 = mem + 3072 in
        let sbuf = mem + 4096 in
        let rbuf = mem + 5120 in
        let r1 = buf_u64(st, 32) == 0 ? rsg_put_def_reg(pbuf1) : wc_argv_copy(buf_u64(st, 40), pbuf1) in
        let r2 = buf_u64(st, 48) == 0 ? rsg_put_def_rt(pbuf2) : wc_argv_copy(buf_u64(st, 56), pbuf2) in
        let ok1 = rsg_reg_ok(pbuf1 + (r1 & 0), sbuf, rbuf) in
        let ok2 = lgg_file_ok(pbuf2 + (r2 & 0), sbuf) in
        let rc = rsg_decide(ok1, ok2, dry) in
        rc == 0 ? (
          let w = sys_write(1, "status=ok executed=false reason=preflight_ok checks=2/2\n", 56) in
          sys_exit(0 + (w & 0))
        ) : (
          let w = sys_write(2, "status=fail executed=false reason=registry_or_runtime_invalid\n", 62) in
          sys_exit(2 + (w & 0))
        )
      )
    )
  );


// === --model-telemetry-guard (read-only zero-libc preflight for office-manager-model-telemetry.service) ===
/// Exact NUL-terminated match for `--model-telemetry-guard` (24 bytes).
effect(mmap) fn mtg_is_mode_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==109 && (cli_argv_byte(idx,3)&255)==111 && (cli_argv_byte(idx,4)&255)==100 && (cli_argv_byte(idx,5)&255)==101 && (cli_argv_byte(idx,6)&255)==108 && (cli_argv_byte(idx,7)&255)==45 && (cli_argv_byte(idx,8)&255)==116 && (cli_argv_byte(idx,9)&255)==101 && (cli_argv_byte(idx,10)&255)==108 && (cli_argv_byte(idx,11)&255)==101 && (cli_argv_byte(idx,12)&255)==109 && (cli_argv_byte(idx,13)&255)==101 && (cli_argv_byte(idx,14)&255)==116 && (cli_argv_byte(idx,15)&255)==114 && (cli_argv_byte(idx,16)&255)==121 && (cli_argv_byte(idx,17)&255)==45 && (cli_argv_byte(idx,18)&255)==103 && (cli_argv_byte(idx,19)&255)==117 && (cli_argv_byte(idx,20)&255)==97 && (cli_argv_byte(idx,21)&255)==114 && (cli_argv_byte(idx,22)&255)==100 && (cli_argv_byte(idx,23)&255)==0) ? 1 : 0;
/// Exact NUL-terminated match for `--script` (9 bytes).
effect(mmap) fn mtg_is_script_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==115 && (cli_argv_byte(idx,3)&255)==99 && (cli_argv_byte(idx,4)&255)==114 && (cli_argv_byte(idx,5)&255)==105 && (cli_argv_byte(idx,6)&255)==112 && (cli_argv_byte(idx,7)&255)==116 && (cli_argv_byte(idx,8)&255)==0) ? 1 : 0;
/// Exact NUL-terminated match for `--role-registry` (16 bytes).
effect(mmap) fn mtg_is_role_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==114 && (cli_argv_byte(idx,3)&255)==111 && (cli_argv_byte(idx,4)&255)==108 && (cli_argv_byte(idx,5)&255)==101 && (cli_argv_byte(idx,6)&255)==45 && (cli_argv_byte(idx,7)&255)==114 && (cli_argv_byte(idx,8)&255)==101 && (cli_argv_byte(idx,9)&255)==103 && (cli_argv_byte(idx,10)&255)==105 && (cli_argv_byte(idx,11)&255)==115 && (cli_argv_byte(idx,12)&255)==116 && (cli_argv_byte(idx,13)&255)==114 && (cli_argv_byte(idx,14)&255)==121 && (cli_argv_byte(idx,15)&255)==0) ? 1 : 0;
/// Writes NUL-terminated string (mtg_put_def_script) into dst.
effect(mmap) fn mtg_put_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 111) + mcr_sb(dst, 6, 102) + mcr_sb(dst, 7, 102) in
  let z2 = mcr_sb(dst, 8, 105) + mcr_sb(dst, 9, 99) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 109) + mcr_sb(dst, 13, 97) + mcr_sb(dst, 14, 110) + mcr_sb(dst, 15, 97) in
  let z4 = mcr_sb(dst, 16, 103) + mcr_sb(dst, 17, 101) + mcr_sb(dst, 18, 114) + mcr_sb(dst, 19, 115) in
  let z5 = mcr_sb(dst, 20, 45) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 111) + mcr_sb(dst, 23, 118) in
  let z6 = mcr_sb(dst, 24, 101) + mcr_sb(dst, 25, 114) + mcr_sb(dst, 26, 110) + mcr_sb(dst, 27, 97) in
  let z7 = mcr_sb(dst, 28, 110) + mcr_sb(dst, 29, 99) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 47) in
  let z8 = mcr_sb(dst, 32, 99) + mcr_sb(dst, 33, 117) + mcr_sb(dst, 34, 114) + mcr_sb(dst, 35, 114) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 110) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 47) in
  let z10 = mcr_sb(dst, 40, 79) + mcr_sb(dst, 41, 102) + mcr_sb(dst, 42, 102) + mcr_sb(dst, 43, 105) in
  let z11 = mcr_sb(dst, 44, 99) + mcr_sb(dst, 45, 101) + mcr_sb(dst, 46, 32) + mcr_sb(dst, 47, 77) in
  let z12 = mcr_sb(dst, 48, 97) + mcr_sb(dst, 49, 110) + mcr_sb(dst, 50, 97) + mcr_sb(dst, 51, 103) in
  let z13 = mcr_sb(dst, 52, 101) + mcr_sb(dst, 53, 114) + mcr_sb(dst, 54, 115) + mcr_sb(dst, 55, 47) in
  let z14 = mcr_sb(dst, 56, 115) + mcr_sb(dst, 57, 104) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 114) in
  let z15 = mcr_sb(dst, 60, 101) + mcr_sb(dst, 61, 100) + mcr_sb(dst, 62, 47) + mcr_sb(dst, 63, 109) in
  let z16 = mcr_sb(dst, 64, 97) + mcr_sb(dst, 65, 110) + mcr_sb(dst, 66, 97) + mcr_sb(dst, 67, 103) in
  let z17 = mcr_sb(dst, 68, 101) + mcr_sb(dst, 69, 114) + mcr_sb(dst, 70, 95) + mcr_sb(dst, 71, 109) in
  let z18 = mcr_sb(dst, 72, 111) + mcr_sb(dst, 73, 100) + mcr_sb(dst, 74, 101) + mcr_sb(dst, 75, 108) in
  let z19 = mcr_sb(dst, 76, 95) + mcr_sb(dst, 77, 116) + mcr_sb(dst, 78, 101) + mcr_sb(dst, 79, 108) in
  let z20 = mcr_sb(dst, 80, 101) + mcr_sb(dst, 81, 109) + mcr_sb(dst, 82, 101) + mcr_sb(dst, 83, 116) in
  let z21 = mcr_sb(dst, 84, 114) + mcr_sb(dst, 85, 121) + mcr_sb(dst, 86, 46) + mcr_sb(dst, 87, 112) in
  let z22 = mcr_sb(dst, 88, 121) + mcr_sb(dst, 89, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0;
/// Writes NUL-terminated string (mtg_put_def_role) into dst.
effect(mmap) fn mtg_put_def_role(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 111) + mcr_sb(dst, 6, 102) + mcr_sb(dst, 7, 102) in
  let z2 = mcr_sb(dst, 8, 105) + mcr_sb(dst, 9, 99) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 109) + mcr_sb(dst, 13, 97) + mcr_sb(dst, 14, 110) + mcr_sb(dst, 15, 97) in
  let z4 = mcr_sb(dst, 16, 103) + mcr_sb(dst, 17, 101) + mcr_sb(dst, 18, 114) + mcr_sb(dst, 19, 115) in
  let z5 = mcr_sb(dst, 20, 45) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 111) + mcr_sb(dst, 23, 118) in
  let z6 = mcr_sb(dst, 24, 101) + mcr_sb(dst, 25, 114) + mcr_sb(dst, 26, 110) + mcr_sb(dst, 27, 97) in
  let z7 = mcr_sb(dst, 28, 110) + mcr_sb(dst, 29, 99) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 47) in
  let z8 = mcr_sb(dst, 32, 99) + mcr_sb(dst, 33, 117) + mcr_sb(dst, 34, 114) + mcr_sb(dst, 35, 114) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 110) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 47) in
  let z10 = mcr_sb(dst, 40, 79) + mcr_sb(dst, 41, 102) + mcr_sb(dst, 42, 102) + mcr_sb(dst, 43, 105) in
  let z11 = mcr_sb(dst, 44, 99) + mcr_sb(dst, 45, 101) + mcr_sb(dst, 46, 32) + mcr_sb(dst, 47, 77) in
  let z12 = mcr_sb(dst, 48, 97) + mcr_sb(dst, 49, 110) + mcr_sb(dst, 50, 97) + mcr_sb(dst, 51, 103) in
  let z13 = mcr_sb(dst, 52, 101) + mcr_sb(dst, 53, 114) + mcr_sb(dst, 54, 115) + mcr_sb(dst, 55, 47) in
  let z14 = mcr_sb(dst, 56, 115) + mcr_sb(dst, 57, 104) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 114) in
  let z15 = mcr_sb(dst, 60, 101) + mcr_sb(dst, 61, 100) + mcr_sb(dst, 62, 47) + mcr_sb(dst, 63, 109) in
  let z16 = mcr_sb(dst, 64, 97) + mcr_sb(dst, 65, 110) + mcr_sb(dst, 66, 97) + mcr_sb(dst, 67, 103) in
  let z17 = mcr_sb(dst, 68, 101) + mcr_sb(dst, 69, 114) + mcr_sb(dst, 70, 95) + mcr_sb(dst, 71, 114) in
  let z18 = mcr_sb(dst, 72, 111) + mcr_sb(dst, 73, 108) + mcr_sb(dst, 74, 101) + mcr_sb(dst, 75, 95) in
  let z19 = mcr_sb(dst, 76, 114) + mcr_sb(dst, 77, 101) + mcr_sb(dst, 78, 103) + mcr_sb(dst, 79, 105) in
  let z20 = mcr_sb(dst, 80, 115) + mcr_sb(dst, 81, 116) + mcr_sb(dst, 82, 114) + mcr_sb(dst, 83, 121) in
  let z21 = mcr_sb(dst, 84, 46) + mcr_sb(dst, 85, 106) + mcr_sb(dst, 86, 115) + mcr_sb(dst, 87, 111) in
  let z22 = mcr_sb(dst, 88, 110) + mcr_sb(dst, 89, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0;

/// Pure decision helper for --model-telemetry-guard (0 if both ok, else 2).
fn mtg_decide(scr_ok: int, role_ok: int, dry: int) -> int =
  (scr_ok == 1 && role_ok == 1) ? (dry == 1 ? 0 : 0) : 2;

/// Self-tests pure decision table for --model-telemetry-guard (6/6 checks).
effect(fs_rw, exit_group) fn mtg_selftest() -> int =
  let c1 = (mtg_decide(1, 1, 1) == 0) ? 1 : 0 in
  let c2 = (mtg_decide(1, 1, 0) == 0) ? 1 : 0 in
  let c3 = (mtg_decide(0, 1, 1) == 2) ? 1 : 0 in
  let c4 = (mtg_decide(1, 0, 1) == 2) ? 1 : 0 in
  let c5 = (mtg_decide(0, 0, 1) == 2) ? 1 : 0 in
  let c6 = (mtg_decide(1, 0, 0) == 2) ? 1 : 0 in
  let total = c1 + c2 + c3 + c4 + c5 + c6 in
  total == 6 ? (
    let w = sys_write(1, "MTG_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "MTG_SELFTEST=FAIL\n", 18) in
    sys_exit(1 + (w & 0))
  );

/// Parses --model-telemetry-guard CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// State layout: [0]=cur, [8]=dry, [16]=selftest, [24]=err, [32]=has_scr, [40]=scr_idx, [48]=has_role, [56]=role_idx.
effect(fs_rw, mmap) fn mtg_parse_step(i: int, k: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? (
      let u1 = buf_set_u64(st, 8, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    egress_is_selftest_flag(cur) == 1 ? (
      let u1 = buf_set_u64(st, 16, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    mtg_is_script_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 32, 1) in
          let u2 = buf_set_u64(st, 40, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    mtg_is_role_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 48, 1) in
          let u2 = buf_set_u64(st, 56, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    buf_set_u64(st, 24, 64)
  );

/// Executes the fail-closed read-only --model-telemetry-guard preflight check.
effect(fs_rw, mmap, exit_group) fn mtg_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(mtg_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    let err = buf_u64(st, 24 + (up & 0)) in
    err != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? mtg_selftest() : (
        let dry = buf_u64(st, 8) in
        let pbuf1 = mem + 2048 in
        let pbuf2 = mem + 3072 in
        let sbuf = mem + 4096 in
        let rbuf = mem + 5120 in
        let r1 = buf_u64(st, 32) == 0 ? mtg_put_def_script(pbuf1) : wc_argv_copy(buf_u64(st, 40), pbuf1) in
        let r2 = buf_u64(st, 48) == 0 ? mtg_put_def_role(pbuf2) : wc_argv_copy(buf_u64(st, 56), pbuf2) in
        let ok1 = lgg_file_ok(pbuf1 + (r1 & 0), sbuf) in
        let ok2 = rsg_reg_ok(pbuf2 + (r2 & 0), sbuf, rbuf) in
        let rc = mtg_decide(ok1, ok2, dry) in
        rc == 0 ? (
          let w = sys_write(1, "status=ok executed=false reason=preflight_ok checks=2/2\n", 56) in
          sys_exit(0 + (w & 0))
        ) : (
          let w = sys_write(2, "status=fail executed=false reason=telemetry_or_registry_invalid\n", 64) in
          sys_exit(2 + (w & 0))
        )
      )
    )
  );


// === --sales-maint-guard (read-only zero-libc preflight for sales-runtime-maintenance.service) ===
/// Exact NUL-terminated match for `--sales-maint-guard` (20 bytes).
effect(mmap) fn smg_is_mode_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==115 && (cli_argv_byte(idx,3)&255)==97 && (cli_argv_byte(idx,4)&255)==108 && (cli_argv_byte(idx,5)&255)==101 && (cli_argv_byte(idx,6)&255)==115 && (cli_argv_byte(idx,7)&255)==45 && (cli_argv_byte(idx,8)&255)==109 && (cli_argv_byte(idx,9)&255)==97 && (cli_argv_byte(idx,10)&255)==105 && (cli_argv_byte(idx,11)&255)==110 && (cli_argv_byte(idx,12)&255)==116 && (cli_argv_byte(idx,13)&255)==45 && (cli_argv_byte(idx,14)&255)==103 && (cli_argv_byte(idx,15)&255)==117 && (cli_argv_byte(idx,16)&255)==97 && (cli_argv_byte(idx,17)&255)==114 && (cli_argv_byte(idx,18)&255)==100 && (cli_argv_byte(idx,19)&255)==0) ? 1 : 0;

/// Exact NUL-terminated match for `--script` (9 bytes).
effect(mmap) fn smg_is_script_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==115 && (cli_argv_byte(idx,3)&255)==99 && (cli_argv_byte(idx,4)&255)==114 && (cli_argv_byte(idx,5)&255)==105 && (cli_argv_byte(idx,6)&255)==112 && (cli_argv_byte(idx,7)&255)==116 && (cli_argv_byte(idx,8)&255)==0) ? 1 : 0;

/// Exact NUL-terminated match for `--dep-check` (12 bytes).
effect(mmap) fn smg_is_dep_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==100 && (cli_argv_byte(idx,3)&255)==101 && (cli_argv_byte(idx,4)&255)==112 && (cli_argv_byte(idx,5)&255)==45 && (cli_argv_byte(idx,6)&255)==99 && (cli_argv_byte(idx,7)&255)==104 && (cli_argv_byte(idx,8)&255)==101 && (cli_argv_byte(idx,9)&255)==99 && (cli_argv_byte(idx,10)&255)==107 && (cli_argv_byte(idx,11)&255)==0) ? 1 : 0;

/// Exact NUL-terminated match for `--role-py` (10 bytes).
effect(mmap) fn smg_is_role_flag(idx: int) -> int =
  ((cli_argv_byte(idx,0)&255)==45 && (cli_argv_byte(idx,1)&255)==45 && (cli_argv_byte(idx,2)&255)==114 && (cli_argv_byte(idx,3)&255)==111 && (cli_argv_byte(idx,4)&255)==108 && (cli_argv_byte(idx,5)&255)==101 && (cli_argv_byte(idx,6)&255)==45 && (cli_argv_byte(idx,7)&255)==112 && (cli_argv_byte(idx,8)&255)==121 && (cli_argv_byte(idx,9)&255)==0) ? 1 : 0;

/// Writes NUL-terminated string (smg_put_def_script) into dst.
effect(mmap) fn smg_put_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 97) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 45) + mcr_sb(dst, 11, 109) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 110) + mcr_sb(dst, 14, 97) + mcr_sb(dst, 15, 103) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 117) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 116) + mcr_sb(dst, 23, 105) in
  let z6 = mcr_sb(dst, 24, 109) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 117) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 101) in
  let z8 = mcr_sb(dst, 32, 110) + mcr_sb(dst, 33, 116) + mcr_sb(dst, 34, 47) + mcr_sb(dst, 35, 79) in
  let z9 = mcr_sb(dst, 36, 102) + mcr_sb(dst, 37, 102) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 99) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 32) + mcr_sb(dst, 42, 77) + mcr_sb(dst, 43, 97) in
  let z11 = mcr_sb(dst, 44, 110) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 103) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 115) + mcr_sb(dst, 50, 47) + mcr_sb(dst, 51, 83) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 108) + mcr_sb(dst, 54, 101) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 32) + mcr_sb(dst, 57, 77) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 110) in
  let z15 = mcr_sb(dst, 60, 97) + mcr_sb(dst, 61, 103) + mcr_sb(dst, 62, 101) + mcr_sb(dst, 63, 114) in
  let z16 = mcr_sb(dst, 64, 115) + mcr_sb(dst, 65, 47) + mcr_sb(dst, 66, 115) + mcr_sb(dst, 67, 104) in
  let z17 = mcr_sb(dst, 68, 97) + mcr_sb(dst, 69, 114) + mcr_sb(dst, 70, 101) + mcr_sb(dst, 71, 100) in
  let z18 = mcr_sb(dst, 72, 47) + mcr_sb(dst, 73, 115) + mcr_sb(dst, 74, 101) + mcr_sb(dst, 75, 108) in
  let z19 = mcr_sb(dst, 76, 102) + mcr_sb(dst, 77, 95) + mcr_sb(dst, 78, 109) + mcr_sb(dst, 79, 97) in
  let z20 = mcr_sb(dst, 80, 105) + mcr_sb(dst, 81, 110) + mcr_sb(dst, 82, 116) + mcr_sb(dst, 83, 101) in
  let z21 = mcr_sb(dst, 84, 110) + mcr_sb(dst, 85, 97) + mcr_sb(dst, 86, 110) + mcr_sb(dst, 87, 99) in
  let z22 = mcr_sb(dst, 88, 101) + mcr_sb(dst, 89, 46) + mcr_sb(dst, 90, 112) + mcr_sb(dst, 91, 121) in
  let z23 = mcr_sb(dst, 92, 0) in
  92 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23) & 0);

/// Writes NUL-terminated string (smg_put_def_dep) into dst.
effect(mmap) fn smg_put_def_dep(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 97) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 45) + mcr_sb(dst, 11, 109) in
  let z3 = mcr_sb(dst, 12, 97) + mcr_sb(dst, 13, 110) + mcr_sb(dst, 14, 97) + mcr_sb(dst, 15, 103) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 114) + mcr_sb(dst, 18, 45) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 117) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 116) + mcr_sb(dst, 23, 105) in
  let z6 = mcr_sb(dst, 24, 109) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 117) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 101) in
  let z8 = mcr_sb(dst, 32, 110) + mcr_sb(dst, 33, 116) + mcr_sb(dst, 34, 47) + mcr_sb(dst, 35, 79) in
  let z9 = mcr_sb(dst, 36, 102) + mcr_sb(dst, 37, 102) + mcr_sb(dst, 38, 105) + mcr_sb(dst, 39, 99) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 32) + mcr_sb(dst, 42, 77) + mcr_sb(dst, 43, 97) in
  let z11 = mcr_sb(dst, 44, 110) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 103) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 115) + mcr_sb(dst, 50, 47) + mcr_sb(dst, 51, 83) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 108) + mcr_sb(dst, 54, 101) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 32) + mcr_sb(dst, 57, 77) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 110) in
  let z15 = mcr_sb(dst, 60, 97) + mcr_sb(dst, 61, 103) + mcr_sb(dst, 62, 101) + mcr_sb(dst, 63, 114) in
  let z16 = mcr_sb(dst, 64, 115) + mcr_sb(dst, 65, 47) + mcr_sb(dst, 66, 115) + mcr_sb(dst, 67, 104) in
  let z17 = mcr_sb(dst, 68, 97) + mcr_sb(dst, 69, 114) + mcr_sb(dst, 70, 101) + mcr_sb(dst, 71, 100) in
  let z18 = mcr_sb(dst, 72, 47) + mcr_sb(dst, 73, 114) + mcr_sb(dst, 74, 117) + mcr_sb(dst, 75, 110) in
  let z19 = mcr_sb(dst, 76, 116) + mcr_sb(dst, 77, 105) + mcr_sb(dst, 78, 109) + mcr_sb(dst, 79, 101) in
  let z20 = mcr_sb(dst, 80, 95) + mcr_sb(dst, 81, 100) + mcr_sb(dst, 82, 101) + mcr_sb(dst, 83, 112) in
  let z21 = mcr_sb(dst, 84, 101) + mcr_sb(dst, 85, 110) + mcr_sb(dst, 86, 100) + mcr_sb(dst, 87, 101) in
  let z22 = mcr_sb(dst, 88, 110) + mcr_sb(dst, 89, 99) + mcr_sb(dst, 90, 121) + mcr_sb(dst, 91, 95) in
  let z23 = mcr_sb(dst, 92, 99) + mcr_sb(dst, 93, 104) + mcr_sb(dst, 94, 101) + mcr_sb(dst, 95, 99) in
  let z24 = mcr_sb(dst, 96, 107) + mcr_sb(dst, 97, 46) + mcr_sb(dst, 98, 112) + mcr_sb(dst, 99, 121) in
  let z25 = mcr_sb(dst, 100, 0) in
  100 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25) & 0);

/// Writes NUL-terminated string (smg_put_def_role) into dst.
effect(mmap) fn smg_put_def_role(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 111) + mcr_sb(dst, 6, 102) + mcr_sb(dst, 7, 102) in
  let z2 = mcr_sb(dst, 8, 105) + mcr_sb(dst, 9, 99) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 109) + mcr_sb(dst, 13, 97) + mcr_sb(dst, 14, 110) + mcr_sb(dst, 15, 97) in
  let z4 = mcr_sb(dst, 16, 103) + mcr_sb(dst, 17, 101) + mcr_sb(dst, 18, 114) + mcr_sb(dst, 19, 115) in
  let z5 = mcr_sb(dst, 20, 45) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 111) + mcr_sb(dst, 23, 118) in
  let z6 = mcr_sb(dst, 24, 101) + mcr_sb(dst, 25, 114) + mcr_sb(dst, 26, 110) + mcr_sb(dst, 27, 97) in
  let z7 = mcr_sb(dst, 28, 110) + mcr_sb(dst, 29, 99) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 47) in
  let z8 = mcr_sb(dst, 32, 99) + mcr_sb(dst, 33, 117) + mcr_sb(dst, 34, 114) + mcr_sb(dst, 35, 114) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 110) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 47) in
  let z10 = mcr_sb(dst, 40, 79) + mcr_sb(dst, 41, 102) + mcr_sb(dst, 42, 102) + mcr_sb(dst, 43, 105) in
  let z11 = mcr_sb(dst, 44, 99) + mcr_sb(dst, 45, 101) + mcr_sb(dst, 46, 32) + mcr_sb(dst, 47, 77) in
  let z12 = mcr_sb(dst, 48, 97) + mcr_sb(dst, 49, 110) + mcr_sb(dst, 50, 97) + mcr_sb(dst, 51, 103) in
  let z13 = mcr_sb(dst, 52, 101) + mcr_sb(dst, 53, 114) + mcr_sb(dst, 54, 115) + mcr_sb(dst, 55, 47) in
  let z14 = mcr_sb(dst, 56, 115) + mcr_sb(dst, 57, 104) + mcr_sb(dst, 58, 97) + mcr_sb(dst, 59, 114) in
  let z15 = mcr_sb(dst, 60, 101) + mcr_sb(dst, 61, 100) + mcr_sb(dst, 62, 47) + mcr_sb(dst, 63, 109) in
  let z16 = mcr_sb(dst, 64, 97) + mcr_sb(dst, 65, 110) + mcr_sb(dst, 66, 97) + mcr_sb(dst, 67, 103) in
  let z17 = mcr_sb(dst, 68, 101) + mcr_sb(dst, 69, 114) + mcr_sb(dst, 70, 95) + mcr_sb(dst, 71, 114) in
  let z18 = mcr_sb(dst, 72, 111) + mcr_sb(dst, 73, 108) + mcr_sb(dst, 74, 101) + mcr_sb(dst, 75, 95) in
  let z19 = mcr_sb(dst, 76, 114) + mcr_sb(dst, 77, 101) + mcr_sb(dst, 78, 103) + mcr_sb(dst, 79, 105) in
  let z20 = mcr_sb(dst, 80, 115) + mcr_sb(dst, 81, 116) + mcr_sb(dst, 82, 114) + mcr_sb(dst, 83, 121) in
  let z21 = mcr_sb(dst, 84, 46) + mcr_sb(dst, 85, 112) + mcr_sb(dst, 86, 121) + mcr_sb(dst, 87, 0) in
  87 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0);

/// Pure decision helper for --sales-maint-guard (0 if all three ok, else 2).
fn smg_decide(scr_ok: int, dep_ok: int, role_ok: int, dry: int) -> int =
  (scr_ok == 1 && dep_ok == 1 && role_ok == 1) ? (dry == 1 ? 0 : 0) : 2;

/// Self-tests pure decision table for --sales-maint-guard (6/6 checks).
effect(fs_rw, exit_group) fn smg_selftest() -> int =
  let c1 = (smg_decide(1, 1, 1, 1) == 0) ? 1 : 0 in
  let c2 = (smg_decide(1, 1, 1, 0) == 0) ? 1 : 0 in
  let c3 = (smg_decide(0, 1, 1, 1) == 2) ? 1 : 0 in
  let c4 = (smg_decide(1, 0, 1, 1) == 2) ? 1 : 0 in
  let c5 = (smg_decide(1, 1, 0, 1) == 2) ? 1 : 0 in
  let c6 = (smg_decide(0, 0, 0, 0) == 2) ? 1 : 0 in
  let total = c1 + c2 + c3 + c4 + c5 + c6 in
  total == 6 ? (
    let w = sys_write(1, "SMG_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "SMG_SELFTEST=FAIL\n", 18) in
    sys_exit(1 + (w & 0))
  );

/// Parses --sales-maint-guard CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// State layout: [0]=cur, [8]=dry, [16]=selftest, [24]=err, [32]=has_scr, [40]=scr_idx, [48]=has_dep, [56]=dep_idx, [64]=has_role, [72]=role_idx.
effect(fs_rw, mmap) fn smg_parse_step(i: int, k: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? (
      let u1 = buf_set_u64(st, 8, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    egress_is_selftest_flag(cur) == 1 ? (
      let u1 = buf_set_u64(st, 16, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    smg_is_script_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 32, 1) in
          let u2 = buf_set_u64(st, 40, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    smg_is_dep_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 48, 1) in
          let u2 = buf_set_u64(st, 56, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    smg_is_role_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 64, 1) in
          let u2 = buf_set_u64(st, 72, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    buf_set_u64(st, 24, 64)
  );

/// Executes the fail-closed read-only --sales-maint-guard preflight check.
effect(fs_rw, mmap, exit_group) fn smg_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let z2 = buf_set_u64(st, 64, 0) | buf_set_u64(st, 72, 0) in
    let up = iterate(smg_parse_step, argc, 0, argc, mem + ((z0 + z1 + z2) & 0)) in
    let err = buf_u64(st, 24 + (up & 0)) in
    err != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? smg_selftest() : (
        let dry = buf_u64(st, 8) in
        let pbuf1 = mem + 2048 in
        let pbuf2 = mem + 3072 in
        let pbuf3 = mem + 4096 in
        let sbuf = mem + 5120 in
        let r1 = buf_u64(st, 32) == 0 ? smg_put_def_script(pbuf1) : wc_argv_copy(buf_u64(st, 40), pbuf1) in
        let r2 = buf_u64(st, 48) == 0 ? smg_put_def_dep(pbuf2) : wc_argv_copy(buf_u64(st, 56), pbuf2) in
        let r3 = buf_u64(st, 64) == 0 ? smg_put_def_role(pbuf3) : wc_argv_copy(buf_u64(st, 72), pbuf3) in
        let ok1 = lgg_file_ok(pbuf1 + (r1 & 0), sbuf) in
        let ok2 = lgg_file_ok(pbuf2 + (r2 & 0), sbuf) in
        let ok3 = lgg_file_ok(pbuf3 + (r3 & 0), sbuf) in
        let rc = smg_decide(ok1, ok2, ok3, dry) in
        rc == 0 ? (
          let w = sys_write(1, "status=ok executed=false reason=preflight_ok checks=3/3\n", 56) in
          sys_exit(0 + (w & 0))
        ) : (
          let w = sys_write(2, "status=fail executed=false reason=maint_or_registry_invalid\n", 60) in
          sys_exit(2 + (w & 0))
        )
      )
    )
  );

/// Checks whether argv[idx] equals "--docker-emergency-preflight" (NUL-terminated).
effect(mmap) fn dep_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
    (buf_byte(p, 2) & 255) == 100 && (buf_byte(p, 3) & 255) == 111 &&
    (buf_byte(p, 4) & 255) == 99 && (buf_byte(p, 5) & 255) == 107 &&
    (buf_byte(p, 6) & 255) == 101 && (buf_byte(p, 7) & 255) == 114 &&
    (buf_byte(p, 8) & 255) == 45 && (buf_byte(p, 9) & 255) == 101 &&
    (buf_byte(p, 10) & 255) == 109 && (buf_byte(p, 11) & 255) == 101 &&
    (buf_byte(p, 12) & 255) == 114 && (buf_byte(p, 13) & 255) == 103 &&
    (buf_byte(p, 14) & 255) == 101 && (buf_byte(p, 15) & 255) == 110 &&
    (buf_byte(p, 16) & 255) == 99 && (buf_byte(p, 17) & 255) == 121 &&
    (buf_byte(p, 18) & 255) == 45 && (buf_byte(p, 19) & 255) == 112 &&
    (buf_byte(p, 20) & 255) == 114 && (buf_byte(p, 21) & 255) == 101 &&
    (buf_byte(p, 22) & 255) == 102 && (buf_byte(p, 23) & 255) == 108 &&
    (buf_byte(p, 24) & 255) == 105 && (buf_byte(p, 25) & 255) == 103 &&
    (buf_byte(p, 26) & 255) == 104 && (buf_byte(p, 27) & 255) == 116 &&
    (buf_byte(p, 28) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals "--tmp-dir" (NUL-terminated).
effect(mmap) fn dep_is_tmp_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
    (buf_byte(p, 2) & 255) == 116 && (buf_byte(p, 3) & 255) == 109 &&
    (buf_byte(p, 4) & 255) == 112 && (buf_byte(p, 5) & 255) == 45 &&
    (buf_byte(p, 6) & 255) == 100 && (buf_byte(p, 7) & 255) == 105 &&
    (buf_byte(p, 8) & 255) == 114 && (buf_byte(p, 9) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals "--pending" (NUL-terminated).
effect(mmap) fn dep_is_pending_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
    (buf_byte(p, 2) & 255) == 112 && (buf_byte(p, 3) & 255) == 101 &&
    (buf_byte(p, 4) & 255) == 110 && (buf_byte(p, 5) & 255) == 100 &&
    (buf_byte(p, 6) & 255) == 105 && (buf_byte(p, 7) & 255) == 110 &&
    (buf_byte(p, 8) & 255) == 103 && (buf_byte(p, 9) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals "--policy" (NUL-terminated).
effect(mmap) fn dep_is_policy_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
    (buf_byte(p, 2) & 255) == 112 && (buf_byte(p, 3) & 255) == 111 &&
    (buf_byte(p, 4) & 255) == 108 && (buf_byte(p, 5) & 255) == 105 &&
    (buf_byte(p, 6) & 255) == 99 && (buf_byte(p, 7) & 255) == 121 &&
    (buf_byte(p, 8) & 255) == 0
  ) ? 1 : 0;

/// Writes default "/tmp" path into dst and returns its length (4).
effect(mmap) fn dep_put_def_tmp(dst: int) -> int =
  let z = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 116) + mcr_sb(dst, 2, 109) + mcr_sb(dst, 3, 112) + mcr_sb(dst, 4, 0) in
  4 + (z & 0);

/// Writes default "/var/lib/server-storage-gc/docker-gc-pending.json" into dst and returns length (49).
effect(mmap) fn dep_put_def_pending(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 100) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 99) + mcr_sb(dst, 30, 107) + mcr_sb(dst, 31, 101) in
  let z8 = mcr_sb(dst, 32, 114) + mcr_sb(dst, 33, 45) + mcr_sb(dst, 34, 103) + mcr_sb(dst, 35, 99) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 112) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 110) in
  let z10 = mcr_sb(dst, 40, 100) + mcr_sb(dst, 41, 105) + mcr_sb(dst, 42, 110) + mcr_sb(dst, 43, 103) in
  let z11 = mcr_sb(dst, 44, 46) + mcr_sb(dst, 45, 106) + mcr_sb(dst, 46, 115) + mcr_sb(dst, 47, 111) in
  let z12 = mcr_sb(dst, 48, 110) + mcr_sb(dst, 49, 0) in
  49 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0);

/// Writes default "/opt/server-storage-gc/policy.yaml" into dst and returns length (34).
effect(mmap) fn dep_put_def_policy(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 112) in
  let z6 = mcr_sb(dst, 24, 111) + mcr_sb(dst, 25, 108) + mcr_sb(dst, 26, 105) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 46) + mcr_sb(dst, 30, 121) + mcr_sb(dst, 31, 97) in
  let z8 = mcr_sb(dst, 32, 109) + mcr_sb(dst, 33, 108) + mcr_sb(dst, 34, 0) in
  34 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0);

/// Returns 1 if byte b is a lowercase ASCII hex digit ('0'-'9' or 'a'-'f').
fn dep_is_lhex(b: int) -> int =
  let v = b & 255 in
  ((v >= 48 && v <= 57) || (v >= 97 && v <= 102)) ? 1 : 0;

/// Checks one byte at name[13+i] for lowercase hex digit during iterate.
effect(mmap) fn dep_hex_step(acc: int, i: int, name: int) -> int =
  acc == 0 ? 0 : dep_is_lhex(buf_byte(name, 13 + i));

/// Matches "^onec-release-([0-9a-f]{40})-image\\.tar\\.gz$" (exact 66 bytes + NUL).
effect(mmap) fn dep_match_export_name(name: int) -> int =
  let p_ok = (
    (buf_byte(name, 0) & 255) == 111 && (buf_byte(name, 1) & 255) == 110 &&
    (buf_byte(name, 2) & 255) == 101 && (buf_byte(name, 3) & 255) == 99 &&
    (buf_byte(name, 4) & 255) == 45 && (buf_byte(name, 5) & 255) == 114 &&
    (buf_byte(name, 6) & 255) == 101 && (buf_byte(name, 7) & 255) == 108 &&
    (buf_byte(name, 8) & 255) == 101 && (buf_byte(name, 9) & 255) == 97 &&
    (buf_byte(name, 10) & 255) == 115 && (buf_byte(name, 11) & 255) == 101 &&
    (buf_byte(name, 12) & 255) == 45
  ) ? 1 : 0 in
  let s_ok = (
    (buf_byte(name, 53) & 255) == 45 && (buf_byte(name, 54) & 255) == 105 &&
    (buf_byte(name, 55) & 255) == 109 && (buf_byte(name, 56) & 255) == 97 &&
    (buf_byte(name, 57) & 255) == 103 && (buf_byte(name, 58) & 255) == 101 &&
    (buf_byte(name, 59) & 255) == 46 && (buf_byte(name, 60) & 255) == 116 &&
    (buf_byte(name, 61) & 255) == 97 && (buf_byte(name, 62) & 255) == 114 &&
    (buf_byte(name, 63) & 255) == 46 && (buf_byte(name, 64) & 255) == 103 &&
    (buf_byte(name, 65) & 255) == 122 && (buf_byte(name, 66) & 255) == 0
  ) ? 1 : 0 in
  (p_ok == 1 && s_ok == 1) ? iterate(dep_hex_step, 40, 1, name) : 0;

/// Fills 40 bytes starting at dst+13 with fill_ch during selftest iterate.
effect(mmap) fn dep_fill_hex_step(acc: int, i: int, dst: int, fill_ch: int) -> int =
  let u = mcr_sb(dst, 13 + i, fill_ch) in
  acc + (u & 0);

/// Writes a synthetic export filename into dst using fill_ch for the 40-char hash.
effect(mmap) fn dep_put_test_name(dst: int, fill_ch: int) -> int =
  let z0 = mcr_sb(dst, 0, 111) + mcr_sb(dst, 1, 110) + mcr_sb(dst, 2, 101) + mcr_sb(dst, 3, 99) in
  let z1 = mcr_sb(dst, 4, 45) + mcr_sb(dst, 5, 114) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 108) in
  let z2 = mcr_sb(dst, 8, 101) + mcr_sb(dst, 9, 97) + mcr_sb(dst, 10, 115) + mcr_sb(dst, 11, 101) in
  let z3 = mcr_sb(dst, 12, 45) in
  let f = iterate(dep_fill_hex_step, 40, 0, dst, fill_ch) in
  let z4 = mcr_sb(dst, 53, 45) + mcr_sb(dst, 54, 105) + mcr_sb(dst, 55, 109) + mcr_sb(dst, 56, 97) in
  let z5 = mcr_sb(dst, 57, 103) + mcr_sb(dst, 58, 101) + mcr_sb(dst, 59, 46) + mcr_sb(dst, 60, 116) in
  let z6 = mcr_sb(dst, 61, 97) + mcr_sb(dst, 62, 114) + mcr_sb(dst, 63, 46) + mcr_sb(dst, 64, 103) in
  let z7 = mcr_sb(dst, 65, 122) + mcr_sb(dst, 66, 0) in
  66 + ((z0 + z1 + z2 + z3 + f + z4 + z5 + z6 + z7) & 0);

/// Runs 7/7 pure-GS unit checks for export filename matching.
effect(fs_rw, mmap, exit_group) fn dep_selftest() -> int =
  let mem = sys_mmap_rw(4096) in
  (mem <= 0) ? sys_exit(1) : (
    let t1 = dep_put_test_name(mem, 97) in
    let c1 = (dep_match_export_name(mem + (t1 & 0)) == 1) ? 1 : 0 in
    let t2 = dep_put_test_name(mem, 48) in
    let c2 = (dep_match_export_name(mem + (t2 & 0)) == 1) ? 1 : 0 in
    let t3 = dep_put_test_name(mem, 65) in
    let c3 = (dep_match_export_name(mem + (t3 & 0)) == 0) ? 1 : 0 in
    let t4 = dep_put_test_name(mem, 97) in
    let b4 = mcr_sb(mem, 52, 45) in
    let c4 = (dep_match_export_name(mem + ((t4 + b4) & 0)) == 0) ? 1 : 0 in
    let t5 = dep_put_test_name(mem, 97) in
    let b5 = mcr_sb(mem, 63, 0) in
    let c5 = (dep_match_export_name(mem + ((t5 + b5) & 0)) == 0) ? 1 : 0 in
    let t6 = dep_put_test_name(mem, 97) in
    let b6 = mcr_sb(mem, 0, 120) in
    let c6 = (dep_match_export_name(mem + ((t6 + b6) & 0)) == 0) ? 1 : 0 in
    let t7 = dep_put_test_name(mem, 97) in
    let b7 = mcr_sb(mem, 66, 120) + mcr_sb(mem, 67, 0) in
    let c7 = (dep_match_export_name(mem + ((t7 + b7) & 0)) == 0) ? 1 : 0 in
    let total = c1 + c2 + c3 + c4 + c5 + c6 + c7 in
    total == 7 ? (
      let w = sys_write(1, "DEP_SELFTEST=7/7\n", 17) in
      sys_exit(0 + (w & 0))
    ) : (
      let w = sys_write(2, "DEP_SELFTEST=FAIL\n", 18) in
      sys_exit(1 + (w & 0))
    )
  );

/// One step of converting a non-negative integer into ASCII digits in reverse order.
effect(mmap) fn dep_fmt_digit_step(v: int, i: int, out: int, len_ptr: int) -> int =
  let cur_len = buf_u64(len_ptr, 0) in
  (v == 0 && cur_len > 0) ? 0 : (
    let q = v / 10 in
    let d = v - q * 10 in
    let u1 = mcr_sb(out, cur_len, 48 + d) in
    let u2 = buf_set_u64(len_ptr, 0, cur_len + 1) in
    q + ((u1 + u2) & 0)
  );

/// Writes unsigned integer v in decimal to stdout using tmp buffer (96 bytes).
effect(fs_rw, mmap) fn dep_write_uint(v: int, tmp: int) -> int =
  let rev = tmp in
  let fwd = tmp + 32 in
  let lptr = tmp + 64 in
  let z = buf_set_u64(lptr, 0, 0) in
  let rem = iterate(dep_fmt_digit_step, 20, v, rev + (z & 0), lptr) in
  let n = buf_u64(lptr, 0) in
  let n2 = (n > 20) ? 20 : n in
  let r0 = n2 > 0 ? mcr_sb(fwd, 0, buf_byte(rev, n2 - 1)) : 0 in
  let r1 = n2 > 1 ? mcr_sb(fwd, 1, buf_byte(rev, n2 - 2)) : 0 in
  let r2 = n2 > 2 ? mcr_sb(fwd, 2, buf_byte(rev, n2 - 3)) : 0 in
  let r3 = n2 > 3 ? mcr_sb(fwd, 3, buf_byte(rev, n2 - 4)) : 0 in
  let r4 = n2 > 4 ? mcr_sb(fwd, 4, buf_byte(rev, n2 - 5)) : 0 in
  let r5 = n2 > 5 ? mcr_sb(fwd, 5, buf_byte(rev, n2 - 6)) : 0 in
  let r6 = n2 > 6 ? mcr_sb(fwd, 6, buf_byte(rev, n2 - 7)) : 0 in
  let r7 = n2 > 7 ? mcr_sb(fwd, 7, buf_byte(rev, n2 - 8)) : 0 in
  let r8 = n2 > 8 ? mcr_sb(fwd, 8, buf_byte(rev, n2 - 9)) : 0 in
  let r9 = n2 > 9 ? mcr_sb(fwd, 9, buf_byte(rev, n2 - 10)) : 0 in
  let r10 = n2 > 10 ? mcr_sb(fwd, 10, buf_byte(rev, n2 - 11)) : 0 in
  let r11 = n2 > 11 ? mcr_sb(fwd, 11, buf_byte(rev, n2 - 12)) : 0 in
  let r12 = n2 > 12 ? mcr_sb(fwd, 12, buf_byte(rev, n2 - 13)) : 0 in
  let r13 = n2 > 13 ? mcr_sb(fwd, 13, buf_byte(rev, n2 - 14)) : 0 in
  let r14 = n2 > 14 ? mcr_sb(fwd, 14, buf_byte(rev, n2 - 15)) : 0 in
  let r15 = n2 > 15 ? mcr_sb(fwd, 15, buf_byte(rev, n2 - 16)) : 0 in
  let r16 = n2 > 16 ? mcr_sb(fwd, 16, buf_byte(rev, n2 - 17)) : 0 in
  let r17 = n2 > 17 ? mcr_sb(fwd, 17, buf_byte(rev, n2 - 18)) : 0 in
  let r18 = n2 > 18 ? mcr_sb(fwd, 18, buf_byte(rev, n2 - 19)) : 0 in
  let r19 = n2 > 19 ? mcr_sb(fwd, 19, buf_byte(rev, n2 - 20)) : 0 in
  let rk = (r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7 + r8 + r9 + r10 + r11 + r12 + r13 + r14 + r15 + r16 + r17 + r18 + r19 + rem) & 0 in
  sys_write(1, fwd + rk, n2);

/// Walks dirents inside one getdents64 buffer (dbuf, nread bytes) and counts matching exports.
effect(mmap) fn dep_scan_buf_step(acc: int, i: int, dbuf: int, nread: int, pos_ptr: int) -> int =
  let pos = buf_u64(pos_ptr, 0) in
  (pos + 20 > nread) ? acc : (
    let lo = buf_byte(dbuf, pos + 16) & 255 in
    let hi = buf_byte(dbuf, pos + 17) & 255 in
    let reclen = lo + hi * 256 in
    (reclen < 20 || pos + reclen > nread) ? acc : (
      let hit = dep_match_export_name(dbuf + pos + 19) in
      let u = buf_set_u64(pos_ptr, 0, pos + reclen) in
      acc + hit + (u & 0)
    )
  );

/// Reads up to 64 getdents64 chunks from dir fd and accumulates matching export count.
effect(fs_rw, mmap) fn dep_scan_batch_step(acc: int, i: int, fd: int, dbuf: int, pos_ptr: int, done_ptr: int) -> int =
  buf_u64(done_ptr, 0) != 0 ? acc : (
    let nread = sys_getdents64(fd, dbuf, 8192) in
    (nread <= 0) ? (
      let u = buf_set_u64(done_ptr, 0, 1) in
      acc + (u & 0)
    ) : (
      let z = buf_set_u64(pos_ptr, 0, 0) in
      iterate(dep_scan_buf_step, 409, acc + (z & 0), dbuf, nread, pos_ptr)
    )
  );

/// Parses --docker-emergency-preflight CLI flags into state at mem+16384 (fail-closed err=64).
/// State layout: [0]=cur, [8]=dry, [16]=selftest, [24]=err, [32]=has_tmp, [40]=tmp_idx, [48]=has_pend, [56]=pend_idx, [64]=has_pol, [72]=pol_idx.
effect(fs_rw, mmap) fn dep_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? (
      let u1 = buf_set_u64(st, 8, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    egress_is_selftest_flag(cur) == 1 ? (
      let u1 = buf_set_u64(st, 16, 1) in
      let u2 = buf_set_u64(st, 0, cur + 1) in
      (u1 + u2) & 0
    ) :
    dep_is_tmp_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 32, 1) in
          let u2 = buf_set_u64(st, 40, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    dep_is_pending_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 48, 1) in
          let u2 = buf_set_u64(st, 56, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    dep_is_policy_flag(cur) == 1 ? (
      cur + 1 >= argc ? buf_set_u64(st, 24, 64) : (
        let rl = wc_argv_copy(cur + 1, mem) in
        wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
          let u1 = buf_set_u64(st, 64, 1) in
          let u2 = buf_set_u64(st, 72, cur + 1) in
          let u3 = buf_set_u64(st, 0, cur + 2) in
          (u1 + u2 + u3) & 0
        )
      )
    ) :
    buf_set_u64(st, 24, 64)
  );

/// Executes the read-only zero-libc --docker-emergency-preflight check.
effect(fs_rw, mmap, exit_group) fn dep_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let z2 = buf_set_u64(st, 64, 0) | buf_set_u64(st, 72, 0) in
    let up = iterate(dep_parse_step, argc, 0, argc, mem + ((z0 + z1 + z2) & 0)) in
    let err = buf_u64(st, 24 + (up & 0)) in
    err != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? dep_selftest() : (
        let tbuf = mem + 2048 in
        let pbuf = mem + 3072 in
        let polbuf = mem + 4096 in
        let sbuf = mem + 5120 in
        let dbuf = mem + 6144 in
        let pos_ptr = mem + 14336 in
        let done_ptr = mem + 14400 in
        let fmt_tmp = mem + 14528 in
        let rt = buf_u64(st, 32) == 0 ? dep_put_def_tmp(tbuf) : wc_argv_copy(buf_u64(st, 40), tbuf) in
        let rp = buf_u64(st, 48) == 0 ? dep_put_def_pending(pbuf) : wc_argv_copy(buf_u64(st, 56), pbuf) in
        let rpol = buf_u64(st, 64) == 0 ? dep_put_def_policy(polbuf) : wc_argv_copy(buf_u64(st, 72), polbuf) in
        let dfd = sys_openat(0 - 100, tbuf + (rt & 0), 720896, 0) in
        (dfd < 0) ? (
          let w = sys_write(2, "status=fail executed=false reason=invalid_tmp_dir\n", 50) in
          sys_exit(64 + (w & 0))
        ) : (
          let zd = buf_set_u64(done_ptr, 0, 0) in
          let exports = iterate(dep_scan_batch_step, 64, 0, dfd, dbuf + (zd & 0), pos_ptr, done_ptr) in
          let cld = sys_close(dfd) in
          let pfd = sys_openat(0 - 100, pbuf + (rp & 0), 655360, 0) in
          let pend_ok = (pfd < 0) ? 0 : (
            let fst = sys_fstat(pfd, sbuf) in
            let clp = sys_close(pfd) in
            (fst != 0) ? (0 + (clp & 0)) : (
              let mode = buf_u64(sbuf, 24) & 61440 in
              (mode == 32768) ? (1 + (clp & 0)) : (0 + (clp & 0))
            )
          ) in
          let pend_bytes = (pend_ok == 1) ? buf_u64(sbuf, 48) : 0 in
          let pol_ok = lgg_file_ok(polbuf + (rpol & 0), sbuf) in
          let w0 = pol_ok == 1 ? sys_write(1, "status=ok executed=false tmp_exports=", 37) : sys_write(1, "status=fail executed=false tmp_exports=", 39) in
          let w1 = dep_write_uint(exports + ((cld + w0) & 0), fmt_tmp) in
          let w2 = sys_write(1, " pending_present=", 17) in
          let w3 = dep_write_uint(pend_ok + ((w1 + w2) & 0), fmt_tmp) in
          let w4 = sys_write(1, " pending_bytes=", 15) in
          let w5 = dep_write_uint(pend_bytes + ((w3 + w4) & 0), fmt_tmp) in
          let w6 = sys_write(1, " policy_ok=", 11) in
          let w7 = dep_write_uint(pol_ok + ((w5 + w6) & 0), fmt_tmp) in
          let w8 = sys_write(1, "\n", 1) in
          sys_exit((pol_ok == 1 ? 0 : 2) + ((w7 + w8) & 0))
        )
      )
    )
  );

/// Checks whether argv[idx] equals '--workspace-stale-preflight'.
effect(mmap) fn wsp_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 119 && (buf_byte(p, 3) & 255) == 111 && (buf_byte(p, 4) & 255) == 114 && (buf_byte(p, 5) & 255) == 107 && (buf_byte(p, 6) & 255) == 115 && (buf_byte(p, 7) & 255) == 112 && (buf_byte(p, 8) & 255) == 97 && (buf_byte(p, 9) & 255) == 99 && (buf_byte(p, 10) & 255) == 101 && (buf_byte(p, 11) & 255) == 45 && (buf_byte(p, 12) & 255) == 115 && (buf_byte(p, 13) & 255) == 116 && (buf_byte(p, 14) & 255) == 97 && (buf_byte(p, 15) & 255) == 108 && (buf_byte(p, 16) & 255) == 101 && (buf_byte(p, 17) & 255) == 45 && (buf_byte(p, 18) & 255) == 112 && (buf_byte(p, 19) & 255) == 114 && (buf_byte(p, 20) & 255) == 101 && (buf_byte(p, 21) & 255) == 102 && (buf_byte(p, 22) & 255) == 108 && (buf_byte(p, 23) & 255) == 105 && (buf_byte(p, 24) & 255) == 103 && (buf_byte(p, 25) & 255) == 104 && (buf_byte(p, 26) & 255) == 116 && (buf_byte(p, 27) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals '--policy'.
effect(mmap) fn wsp_is_policy_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 112 && (buf_byte(p, 3) & 255) == 111 && (buf_byte(p, 4) & 255) == 108 && (buf_byte(p, 5) & 255) == 105 && (buf_byte(p, 6) & 255) == 99 && (buf_byte(p, 7) & 255) == 121 && (buf_byte(p, 8) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals '--state'.
effect(mmap) fn wsp_is_state_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 116 && (buf_byte(p, 4) & 255) == 97 && (buf_byte(p, 5) & 255) == 116 && (buf_byte(p, 6) & 255) == 101 && (buf_byte(p, 7) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals '--cursor'.
effect(mmap) fn wsp_is_cursor_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 99 && (buf_byte(p, 3) & 255) == 117 && (buf_byte(p, 4) & 255) == 114 && (buf_byte(p, 5) & 255) == 115 && (buf_byte(p, 6) & 255) == 111 && (buf_byte(p, 7) & 255) == 114 && (buf_byte(p, 8) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals '--protected'.
effect(mmap) fn wsp_is_prot_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 112 && (buf_byte(p, 3) & 255) == 114 && (buf_byte(p, 4) & 255) == 111 && (buf_byte(p, 5) & 255) == 116 && (buf_byte(p, 6) & 255) == 101 && (buf_byte(p, 7) & 255) == 99 && (buf_byte(p, 8) & 255) == 116 && (buf_byte(p, 9) & 255) == 101 && (buf_byte(p, 10) & 255) == 100 && (buf_byte(p, 11) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals '--retry'.
effect(mmap) fn wsp_is_retry_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 114 && (buf_byte(p, 3) & 255) == 101 && (buf_byte(p, 4) & 255) == 116 && (buf_byte(p, 5) & 255) == 114 && (buf_byte(p, 6) & 255) == 121 && (buf_byte(p, 7) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals '--lock'.
effect(mmap) fn wsp_is_lock_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 108 && (buf_byte(p, 3) & 255) == 111 && (buf_byte(p, 4) & 255) == 99 && (buf_byte(p, 5) & 255) == 107 && (buf_byte(p, 6) & 255) == 0
  ) ? 1 : 0;

/// Checks whether argv[idx] equals '--salvage-dir'.
effect(mmap) fn wsp_is_salv_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : (
    (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 108 && (buf_byte(p, 5) & 255) == 118 && (buf_byte(p, 6) & 255) == 97 && (buf_byte(p, 7) & 255) == 103 && (buf_byte(p, 8) & 255) == 101 && (buf_byte(p, 9) & 255) == 45 && (buf_byte(p, 10) & 255) == 100 && (buf_byte(p, 11) & 255) == 105 && (buf_byte(p, 12) & 255) == 114 && (buf_byte(p, 13) & 255) == 0
  ) ? 1 : 0;

/// Writes default policy.yaml path into dst.
effect(mmap) fn wsp_def_policy(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 112) in
  let z6 = mcr_sb(dst, 24, 111) + mcr_sb(dst, 25, 108) + mcr_sb(dst, 26, 105) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 46) + mcr_sb(dst, 30, 121) + mcr_sb(dst, 31, 97) in
  let z8 = mcr_sb(dst, 32, 109) + mcr_sb(dst, 33, 108) in
  let zend = mcr_sb(dst, 34, 0) in
  34 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + zend) & 0);

/// Writes default workspace-stale-gc.json path into dst.
effect(mmap) fn wsp_def_state(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 119) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 107) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 112) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 99) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 97) in
  let z10 = mcr_sb(dst, 40, 108) + mcr_sb(dst, 41, 101) + mcr_sb(dst, 42, 45) + mcr_sb(dst, 43, 103) in
  let z11 = mcr_sb(dst, 44, 99) + mcr_sb(dst, 45, 46) + mcr_sb(dst, 46, 106) + mcr_sb(dst, 47, 115) in
  let z12 = mcr_sb(dst, 48, 111) + mcr_sb(dst, 49, 110) in
  let zend = mcr_sb(dst, 50, 0) in
  50 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + zend) & 0);

/// Writes default workspace-stale-cursor.json path into dst.
effect(mmap) fn wsp_def_cursor(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 119) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 107) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 112) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 99) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 97) in
  let z10 = mcr_sb(dst, 40, 108) + mcr_sb(dst, 41, 101) + mcr_sb(dst, 42, 45) + mcr_sb(dst, 43, 99) in
  let z11 = mcr_sb(dst, 44, 117) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 115) + mcr_sb(dst, 47, 111) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 46) + mcr_sb(dst, 50, 106) + mcr_sb(dst, 51, 115) in
  let z13 = mcr_sb(dst, 52, 111) + mcr_sb(dst, 53, 110) in
  let zend = mcr_sb(dst, 54, 0) in
  54 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Writes default workspace-stale-protected.json path into dst.
effect(mmap) fn wsp_def_prot(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 119) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 107) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 112) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 99) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 97) in
  let z10 = mcr_sb(dst, 40, 108) + mcr_sb(dst, 41, 101) + mcr_sb(dst, 42, 45) + mcr_sb(dst, 43, 112) in
  let z11 = mcr_sb(dst, 44, 114) + mcr_sb(dst, 45, 111) + mcr_sb(dst, 46, 116) + mcr_sb(dst, 47, 101) in
  let z12 = mcr_sb(dst, 48, 99) + mcr_sb(dst, 49, 116) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 100) in
  let z13 = mcr_sb(dst, 52, 46) + mcr_sb(dst, 53, 106) + mcr_sb(dst, 54, 115) + mcr_sb(dst, 55, 111) in
  let z14 = mcr_sb(dst, 56, 110) in
  let zend = mcr_sb(dst, 57, 0) in
  57 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + zend) & 0);

/// Writes default workspace-stale-retry.json path into dst.
effect(mmap) fn wsp_def_retry(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 119) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 107) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 112) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 99) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 97) in
  let z10 = mcr_sb(dst, 40, 108) + mcr_sb(dst, 41, 101) + mcr_sb(dst, 42, 45) + mcr_sb(dst, 43, 114) in
  let z11 = mcr_sb(dst, 44, 101) + mcr_sb(dst, 45, 116) + mcr_sb(dst, 46, 114) + mcr_sb(dst, 47, 121) in
  let z12 = mcr_sb(dst, 48, 46) + mcr_sb(dst, 49, 106) + mcr_sb(dst, 50, 115) + mcr_sb(dst, 51, 111) in
  let z13 = mcr_sb(dst, 52, 110) in
  let zend = mcr_sb(dst, 53, 0) in
  53 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Writes default workspace-stale lock path into dst.
effect(mmap) fn wsp_def_lock(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 99) in
  let z2 = mcr_sb(dst, 8, 107) + mcr_sb(dst, 9, 47) + mcr_sb(dst, 10, 115) + mcr_sb(dst, 11, 101) in
  let z3 = mcr_sb(dst, 12, 114) + mcr_sb(dst, 13, 118) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 45) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 116) + mcr_sb(dst, 19, 111) in
  let z5 = mcr_sb(dst, 20, 114) + mcr_sb(dst, 21, 97) + mcr_sb(dst, 22, 103) + mcr_sb(dst, 23, 101) in
  let z6 = mcr_sb(dst, 24, 45) + mcr_sb(dst, 25, 103) + mcr_sb(dst, 26, 99) + mcr_sb(dst, 27, 45) in
  let z7 = mcr_sb(dst, 28, 119) + mcr_sb(dst, 29, 111) + mcr_sb(dst, 30, 114) + mcr_sb(dst, 31, 107) in
  let z8 = mcr_sb(dst, 32, 115) + mcr_sb(dst, 33, 112) + mcr_sb(dst, 34, 97) + mcr_sb(dst, 35, 99) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 45) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 108) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 46) in
  let z11 = mcr_sb(dst, 44, 108) + mcr_sb(dst, 45, 111) + mcr_sb(dst, 46, 99) + mcr_sb(dst, 47, 107) in
  let zend = mcr_sb(dst, 48, 0) in
  48 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + zend) & 0);

/// Writes default workspace-salvage directory path into dst.
effect(mmap) fn wsp_def_salv(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 119) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 107) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 112) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 99) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 97) + mcr_sb(dst, 39, 108) in
  let z10 = mcr_sb(dst, 40, 118) + mcr_sb(dst, 41, 97) + mcr_sb(dst, 42, 103) + mcr_sb(dst, 43, 101) in
  let zend = mcr_sb(dst, 44, 0) in
  44 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + zend) & 0);
/// Checks regular non-symlink file via O_RDONLY|O_NOFOLLOW|O_CLOEXEC and returns size (>= min_sz) or -1.
effect(fs_rw, mmap) fn wsp_stat_reg(path: int, sbuf: int, min_sz: int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let fst = sys_fstat(fd, sbuf) in
    let cl = sys_close(fd) in
    fst != 0 ? ((0 - 1) + (cl & 0)) : (
      let mode = buf_u64(sbuf, 24) & 61440 in
      let fsz = buf_u64(sbuf, 48) in
      (mode == 32768 && fsz >= min_sz) ? (fsz + (cl & 0)) : ((0 - 1) + (cl & 0))
    )
  );

/// Pure decision helper: returns 1 iff all 7 workspace-stale preflight checks passed.
fn wsp_all_ok(p: int, s: int, c: int, pr: int, r: int, lk: int, sv: int) -> int =
  (p >= 1 && s >= 1 && c >= 1 && pr >= 1 && r >= 1 && lk == 1 && sv == 1) ? 1 : 0;

/// Runs 6/6 pure-GS unit checks for wsp_all_ok.
effect(fs_rw, exit_group) fn wsp_selftest() -> int =
  let c1 = (wsp_all_ok(10, 10, 10, 10, 10, 1, 1) == 1) ? 1 : 0 in
  let c2 = (wsp_all_ok(0, 10, 10, 10, 10, 1, 1) == 0) ? 1 : 0 in
  let c3 = (wsp_all_ok(10, 0, 10, 10, 10, 1, 1) == 0) ? 1 : 0 in
  let c4 = (wsp_all_ok(10, 10, 10, 10, 10, 0, 1) == 0) ? 1 : 0 in
  let c5 = (wsp_all_ok(10, 10, 10, 10, 10, 1, 0) == 0) ? 1 : 0 in
  let c6 = (wsp_all_ok(1, 1, 1, 1, 1, 1, 1) == 1) ? 1 : 0 in
  let tot = c1 + c2 + c3 + c4 + c5 + c6 in
  tot == 6 ? (
    let w = sys_write(1, "WSP_SELFTEST=6/6\n", 17) in sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "WSP_SELFTEST=FAIL\n", 18) in sys_exit(1 + (w & 0))
  );

/// Parses --workspace-stale-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..80]=has_* [88..136]=idx_*.
effect(fs_rw, mmap) fn wsp_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        wsp_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_state_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 96, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_cursor_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 104, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_prot_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 112, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_retry_flag(cur) == 1 ? ((buf_set_u64(st, 64, 1) + buf_set_u64(st, 120, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_lock_flag(cur) == 1 ? ((buf_set_u64(st, 72, 1) + buf_set_u64(st, 128, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_salv_flag(cur) == 1 ? ((buf_set_u64(st, 80, 1) + buf_set_u64(st, 136, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --workspace-stale-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn wsp_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) | buf_set_u64(st, 64, 0) | buf_set_u64(st, 72, 0) | buf_set_u64(st, 80, 0) in
    let up = iterate(wsp_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? wsp_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let p4 = mem + 5120 in
        let p5 = mem + 6144 in
        let p6 = mem + 7168 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? wsp_def_policy(p0) : wc_argv_copy(buf_u64(st, 88), p0) in
        let u1 = buf_u64(st, 40) == 0 ? wsp_def_state(p1) : wc_argv_copy(buf_u64(st, 96), p1) in
        let u2 = buf_u64(st, 48) == 0 ? wsp_def_cursor(p2) : wc_argv_copy(buf_u64(st, 104), p2) in
        let u3 = buf_u64(st, 56) == 0 ? wsp_def_prot(p3) : wc_argv_copy(buf_u64(st, 112), p3) in
        let u4 = buf_u64(st, 64) == 0 ? wsp_def_retry(p4) : wc_argv_copy(buf_u64(st, 120), p4) in
        let u5 = buf_u64(st, 72) == 0 ? wsp_def_lock(p5) : wc_argv_copy(buf_u64(st, 128), p5) in
        let u6 = buf_u64(st, 80) == 0 ? wsp_def_salv(p6) : wc_argv_copy(buf_u64(st, 136), p6) in
        let dfd = sys_openat(0 - 100, p6 + (u6 & 0), 720896, 0) in
        let sv_ok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 80) == 1 && sv_ok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_salvage_dir\n", 54) in sys_exit(64 + (w & 0))) : (
          let bp = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bs = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bc = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let bpr = wsp_stat_reg(p3 + (u3 & 0), sbuf, 1) in
          let br = wsp_stat_reg(p4 + (u4 & 0), sbuf, 1) in
          let lk = wsp_stat_reg(p5 + (u5 & 0), sbuf, 0) >= 0 ? 1 : 0 in
          let ok = wsp_all_ok(bp, bs, bc, bpr, br, lk, sv_ok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false policy_bytes=", 38) : sys_write(1, "status=fail executed=false policy_bytes=", 40) in
          let w1 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " state_bytes=", 13) + (w1 & 0) in
          let w3 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " cursor_bytes=", 14) + (w3 & 0) in
          let w5 = dep_write_uint(bc >= 0 ? bc : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " protected_bytes=", 17) + (w5 & 0) in
          let w7 = dep_write_uint(bpr >= 0 ? bpr : 0, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, " retry_bytes=", 13) + (w7 & 0) in
          let w9 = dep_write_uint(br >= 0 ? br : 0, ftmp) + (w8 & 0) in
          let w10 = sys_write(1, " lock_ok=", 9) + (w9 & 0) in
          let w11 = dep_write_uint(lk, ftmp) + (w10 & 0) in
          let w12 = sys_write(1, " salvage_dir_ok=", 16) + (w11 & 0) in
          let w13 = dep_write_uint(sv_ok, ftmp) + (w12 & 0) in
          let w14 = sys_write(1, "\n", 1) + (w13 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w14 & 0))
        )
      )
    )
  );


// === --inventory-preflight (read-only zero-libc preflight for server-storage-gc-inventory.service) ===
/// Checks whether argv[idx] equals '--inventory-preflight'.
effect(mmap) fn inv_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 105 && (buf_byte(p, 3) & 255) == 110 && (buf_byte(p, 4) & 255) == 118 && (buf_byte(p, 5) & 255) == 101 && (buf_byte(p, 6) & 255) == 110 && (buf_byte(p, 7) & 255) == 116 && (buf_byte(p, 8) & 255) == 111 && (buf_byte(p, 9) & 255) == 114 && (buf_byte(p, 10) & 255) == 121 && (buf_byte(p, 11) & 255) == 45 && (buf_byte(p, 12) & 255) == 112 && (buf_byte(p, 13) & 255) == 114 && (buf_byte(p, 14) & 255) == 101 && (buf_byte(p, 15) & 255) == 102 && (buf_byte(p, 16) & 255) == 108 && (buf_byte(p, 17) & 255) == 105 && (buf_byte(p, 18) & 255) == 103 && (buf_byte(p, 19) & 255) == 104 && (buf_byte(p, 20) & 255) == 116 && (buf_byte(p, 21) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--script'.
effect(mmap) fn inv_is_script_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 99 && (buf_byte(p, 4) & 255) == 114 && (buf_byte(p, 5) & 255) == 105 && (buf_byte(p, 6) & 255) == 112 && (buf_byte(p, 7) & 255) == 116 && (buf_byte(p, 8) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--backup-gate'.
effect(mmap) fn inv_is_bgate_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 98 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 99 && (buf_byte(p, 5) & 255) == 107 && (buf_byte(p, 6) & 255) == 117 && (buf_byte(p, 7) & 255) == 112 && (buf_byte(p, 8) & 255) == 45 && (buf_byte(p, 9) & 255) == 103 && (buf_byte(p, 10) & 255) == 97 && (buf_byte(p, 11) & 255) == 116 && (buf_byte(p, 12) & 255) == 101 && (buf_byte(p, 13) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--inv-dir'.
effect(mmap) fn inv_is_dir_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 105 && (buf_byte(p, 3) & 255) == 110 && (buf_byte(p, 4) & 255) == 118 && (buf_byte(p, 5) & 255) == 45 && (buf_byte(p, 6) & 255) == 100 && (buf_byte(p, 7) & 255) == 105 && (buf_byte(p, 8) & 255) == 114 && (buf_byte(p, 9) & 255) == 0) ? 1 : 0;

/// Writes default inventory.sh path into dst.
effect(mmap) fn inv_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 105) in
  let z7 = mcr_sb(dst, 28, 110) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 116) + mcr_sb(dst, 33, 111) + mcr_sb(dst, 34, 114) + mcr_sb(dst, 35, 121) in
  let z9 = mcr_sb(dst, 36, 46) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 104) in
  let zend = mcr_sb(dst, 39, 0) in
  39 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + zend) & 0);

/// Writes default policy.yaml path into dst.
effect(mmap) fn inv_def_policy(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 112) in
  let z6 = mcr_sb(dst, 24, 111) + mcr_sb(dst, 25, 108) + mcr_sb(dst, 26, 105) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 46) + mcr_sb(dst, 30, 121) + mcr_sb(dst, 31, 97) in
  let z8 = mcr_sb(dst, 32, 109) + mcr_sb(dst, 33, 108) in
  let zend = mcr_sb(dst, 34, 0) in
  34 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + zend) & 0);

/// Writes default backup-success.json gate path into dst.
effect(mmap) fn inv_def_bgate(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 103) in
  let z7 = mcr_sb(dst, 28, 97) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 47) + mcr_sb(dst, 33, 98) + mcr_sb(dst, 34, 97) + mcr_sb(dst, 35, 99) in
  let z9 = mcr_sb(dst, 36, 107) + mcr_sb(dst, 37, 117) + mcr_sb(dst, 38, 112) + mcr_sb(dst, 39, 45) in
  let z10 = mcr_sb(dst, 40, 115) + mcr_sb(dst, 41, 117) + mcr_sb(dst, 42, 99) + mcr_sb(dst, 43, 99) in
  let z11 = mcr_sb(dst, 44, 101) + mcr_sb(dst, 45, 115) + mcr_sb(dst, 46, 115) + mcr_sb(dst, 47, 46) in
  let z12 = mcr_sb(dst, 48, 106) + mcr_sb(dst, 49, 115) + mcr_sb(dst, 50, 111) + mcr_sb(dst, 51, 110) in
  let zend = mcr_sb(dst, 52, 0) in
  52 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + zend) & 0);

/// Writes default inventory directory path into dst.
effect(mmap) fn inv_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 105) in
  let z7 = mcr_sb(dst, 28, 110) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 116) + mcr_sb(dst, 33, 111) + mcr_sb(dst, 34, 114) + mcr_sb(dst, 35, 121) in
  let zend = mcr_sb(dst, 36, 0) in
  36 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + zend) & 0);

/// Pure decision helper for --inventory-preflight (returns 1 iff all 4 inputs are valid).
fn inv_all_ok(bscr: int, bpol: int, bbg: int, dok: int) -> int =
  (bscr > 0 && bpol > 0 && bbg > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --inventory-preflight decision rules.
effect(fs_rw, exit_group) fn inv_selftest() -> int =
  let c0 = inv_all_ok(23117, 22657, 450, 1) == 1 ? 1 : 0 in
  let c1 = inv_all_ok(0, 22657, 450, 1) == 0 ? 1 : 0 in
  let c2 = inv_all_ok(23117, 0, 450, 1) == 0 ? 1 : 0 in
  let c3 = inv_all_ok(23117, 22657, 0, 1) == 0 ? 1 : 0 in
  let c4 = inv_all_ok(23117, 22657, 450, 0) == 0 ? 1 : 0 in
  let c5 = inv_all_ok(0 - 1, 22657, 450, 1) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "INV_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "INV_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --inventory-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..56]=has_* [64..88]=idx_*.
effect(fs_rw, mmap) fn inv_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        inv_is_bgate_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        inv_is_dir_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --inventory-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn inv_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(inv_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? inv_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? inv_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? inv_def_policy(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? inv_def_bgate(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let u3 = buf_u64(st, 56) == 0 ? inv_def_dir(p3) : wc_argv_copy(buf_u64(st, 88), p3) in
        let dfd = sys_openat(0 - 100, p3 + (u3 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 56) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_inv_dir\n", 50) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bp = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bb = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let ok = inv_all_ok(bs, bp, bb, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " policy_bytes=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " backup_gate_bytes=", 19) + (w3 & 0) in
          let w5 = dep_write_uint(bb >= 0 ? bb : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " inv_dir_ok=", 12) + (w5 & 0) in
          let w7 = dep_write_uint(dok, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, "\n", 1) + (w7 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w8 & 0))
        )
      )
    )
  );


// === --post-delete-restore-preflight (read-only zero-libc preflight for server-storage-gc-post-delete-restore.service) ===
/// Checks whether argv[idx] equals '--post-delete-restore-preflight'.
effect(mmap) fn pdr_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 112 && (buf_byte(p, 3) & 255) == 111 && (buf_byte(p, 4) & 255) == 115 && (buf_byte(p, 5) & 255) == 116 && (buf_byte(p, 6) & 255) == 45 && (buf_byte(p, 7) & 255) == 100 && (buf_byte(p, 8) & 255) == 101 && (buf_byte(p, 9) & 255) == 108 && (buf_byte(p, 10) & 255) == 101 && (buf_byte(p, 11) & 255) == 116 && (buf_byte(p, 12) & 255) == 101 && (buf_byte(p, 13) & 255) == 45 && (buf_byte(p, 14) & 255) == 114 && (buf_byte(p, 15) & 255) == 101 && (buf_byte(p, 16) & 255) == 115 && (buf_byte(p, 17) & 255) == 116 && (buf_byte(p, 18) & 255) == 111 && (buf_byte(p, 19) & 255) == 114 && (buf_byte(p, 20) & 255) == 101 && (buf_byte(p, 21) & 255) == 45 && (buf_byte(p, 22) & 255) == 112 && (buf_byte(p, 23) & 255) == 114 && (buf_byte(p, 24) & 255) == 101 && (buf_byte(p, 25) & 255) == 102 && (buf_byte(p, 26) & 255) == 108 && (buf_byte(p, 27) & 255) == 105 && (buf_byte(p, 28) & 255) == 103 && (buf_byte(p, 29) & 255) == 104 && (buf_byte(p, 30) & 255) == 116 && (buf_byte(p, 31) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--gate'.
effect(mmap) fn pdr_is_gate_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 103 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 116 && (buf_byte(p, 5) & 255) == 101 && (buf_byte(p, 6) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--audit-log'.
effect(mmap) fn pdr_is_audit_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 97 && (buf_byte(p, 3) & 255) == 117 && (buf_byte(p, 4) & 255) == 100 && (buf_byte(p, 5) & 255) == 105 && (buf_byte(p, 6) & 255) == 116 && (buf_byte(p, 7) & 255) == 45 && (buf_byte(p, 8) & 255) == 108 && (buf_byte(p, 9) & 255) == 111 && (buf_byte(p, 10) & 255) == 103 && (buf_byte(p, 11) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--capsules-dir'.
effect(mmap) fn pdr_is_caps_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 99 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 112 && (buf_byte(p, 5) & 255) == 115 && (buf_byte(p, 6) & 255) == 117 && (buf_byte(p, 7) & 255) == 108 && (buf_byte(p, 8) & 255) == 101 && (buf_byte(p, 9) & 255) == 115 && (buf_byte(p, 10) & 255) == 45 && (buf_byte(p, 11) & 255) == 100 && (buf_byte(p, 12) & 255) == 105 && (buf_byte(p, 13) & 255) == 114 && (buf_byte(p, 14) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--proof-dir'.
effect(mmap) fn pdr_is_proof_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 112 && (buf_byte(p, 3) & 255) == 114 && (buf_byte(p, 4) & 255) == 111 && (buf_byte(p, 5) & 255) == 111 && (buf_byte(p, 6) & 255) == 102 && (buf_byte(p, 7) & 255) == 45 && (buf_byte(p, 8) & 255) == 100 && (buf_byte(p, 9) & 255) == 105 && (buf_byte(p, 10) & 255) == 114 && (buf_byte(p, 11) & 255) == 0) ? 1 : 0;

/// Writes default post-delete-restore-audit.py path into dst.
effect(mmap) fn pdr_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 112) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 115) + mcr_sb(dst, 30, 116) + mcr_sb(dst, 31, 45) in
  let z8 = mcr_sb(dst, 32, 100) + mcr_sb(dst, 33, 101) + mcr_sb(dst, 34, 108) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 116) + mcr_sb(dst, 37, 101) + mcr_sb(dst, 38, 45) + mcr_sb(dst, 39, 114) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 115) + mcr_sb(dst, 42, 116) + mcr_sb(dst, 43, 111) in
  let z11 = mcr_sb(dst, 44, 114) + mcr_sb(dst, 45, 101) + mcr_sb(dst, 46, 45) + mcr_sb(dst, 47, 97) in
  let z12 = mcr_sb(dst, 48, 117) + mcr_sb(dst, 49, 100) + mcr_sb(dst, 50, 105) + mcr_sb(dst, 51, 116) in
  let z13 = mcr_sb(dst, 52, 46) + mcr_sb(dst, 53, 112) + mcr_sb(dst, 54, 121) in
  let zend = mcr_sb(dst, 55, 0) in
  55 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Writes default post-delete-restore-verified.json gate path into dst.
effect(mmap) fn pdr_def_gate(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 103) in
  let z7 = mcr_sb(dst, 28, 97) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 47) + mcr_sb(dst, 33, 112) + mcr_sb(dst, 34, 111) + mcr_sb(dst, 35, 115) in
  let z9 = mcr_sb(dst, 36, 116) + mcr_sb(dst, 37, 45) + mcr_sb(dst, 38, 100) + mcr_sb(dst, 39, 101) in
  let z10 = mcr_sb(dst, 40, 108) + mcr_sb(dst, 41, 101) + mcr_sb(dst, 42, 116) + mcr_sb(dst, 43, 101) in
  let z11 = mcr_sb(dst, 44, 45) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 101) + mcr_sb(dst, 47, 115) in
  let z12 = mcr_sb(dst, 48, 116) + mcr_sb(dst, 49, 111) + mcr_sb(dst, 50, 114) + mcr_sb(dst, 51, 101) in
  let z13 = mcr_sb(dst, 52, 45) + mcr_sb(dst, 53, 118) + mcr_sb(dst, 54, 101) + mcr_sb(dst, 55, 114) in
  let z14 = mcr_sb(dst, 56, 105) + mcr_sb(dst, 57, 102) + mcr_sb(dst, 58, 105) + mcr_sb(dst, 59, 101) in
  let z15 = mcr_sb(dst, 60, 100) + mcr_sb(dst, 61, 46) + mcr_sb(dst, 62, 106) + mcr_sb(dst, 63, 115) in
  let z16 = mcr_sb(dst, 64, 111) + mcr_sb(dst, 65, 110) in
  let zend = mcr_sb(dst, 66, 0) in
  66 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + zend) & 0);

/// Writes default audit.jsonl path into dst.
effect(mmap) fn pdr_def_audit(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 103) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 111) + mcr_sb(dst, 10, 112) + mcr_sb(dst, 11, 115) in
  let z3 = mcr_sb(dst, 12, 47) + mcr_sb(dst, 13, 115) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 118) + mcr_sb(dst, 17, 101) + mcr_sb(dst, 18, 114) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 115) + mcr_sb(dst, 21, 116) + mcr_sb(dst, 22, 111) + mcr_sb(dst, 23, 114) in
  let z6 = mcr_sb(dst, 24, 97) + mcr_sb(dst, 25, 103) + mcr_sb(dst, 26, 101) + mcr_sb(dst, 27, 45) in
  let z7 = mcr_sb(dst, 28, 103) + mcr_sb(dst, 29, 99) + mcr_sb(dst, 30, 47) + mcr_sb(dst, 31, 97) in
  let z8 = mcr_sb(dst, 32, 117) + mcr_sb(dst, 33, 100) + mcr_sb(dst, 34, 105) + mcr_sb(dst, 35, 116) in
  let z9 = mcr_sb(dst, 36, 46) + mcr_sb(dst, 37, 106) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 111) in
  let z10 = mcr_sb(dst, 40, 110) + mcr_sb(dst, 41, 108) in
  let zend = mcr_sb(dst, 42, 0) in
  42 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + zend) & 0);

/// Writes default post-delete-restore lock path into dst.
effect(mmap) fn pdr_def_lock(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 99) in
  let z2 = mcr_sb(dst, 8, 107) + mcr_sb(dst, 9, 47) + mcr_sb(dst, 10, 115) + mcr_sb(dst, 11, 101) in
  let z3 = mcr_sb(dst, 12, 114) + mcr_sb(dst, 13, 118) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 45) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 116) + mcr_sb(dst, 19, 111) in
  let z5 = mcr_sb(dst, 20, 114) + mcr_sb(dst, 21, 97) + mcr_sb(dst, 22, 103) + mcr_sb(dst, 23, 101) in
  let z6 = mcr_sb(dst, 24, 45) + mcr_sb(dst, 25, 103) + mcr_sb(dst, 26, 99) + mcr_sb(dst, 27, 45) in
  let z7 = mcr_sb(dst, 28, 112) + mcr_sb(dst, 29, 111) + mcr_sb(dst, 30, 115) + mcr_sb(dst, 31, 116) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 100) + mcr_sb(dst, 34, 101) + mcr_sb(dst, 35, 108) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 116) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 45) in
  let z10 = mcr_sb(dst, 40, 114) + mcr_sb(dst, 41, 101) + mcr_sb(dst, 42, 115) + mcr_sb(dst, 43, 116) in
  let z11 = mcr_sb(dst, 44, 111) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 101) + mcr_sb(dst, 47, 46) in
  let z12 = mcr_sb(dst, 48, 108) + mcr_sb(dst, 49, 111) + mcr_sb(dst, 50, 99) + mcr_sb(dst, 51, 107) in
  let zend = mcr_sb(dst, 52, 0) in
  52 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + zend) & 0);

/// Writes default recovery capsules dir path into dst.
effect(mmap) fn pdr_def_caps(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 114) in
  let z7 = mcr_sb(dst, 28, 101) + mcr_sb(dst, 29, 99) + mcr_sb(dst, 30, 111) + mcr_sb(dst, 31, 118) in
  let z8 = mcr_sb(dst, 32, 101) + mcr_sb(dst, 33, 114) + mcr_sb(dst, 34, 121) + mcr_sb(dst, 35, 47) in
  let z9 = mcr_sb(dst, 36, 99) + mcr_sb(dst, 37, 97) + mcr_sb(dst, 38, 112) + mcr_sb(dst, 39, 115) in
  let z10 = mcr_sb(dst, 40, 117) + mcr_sb(dst, 41, 108) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 115) in
  let zend = mcr_sb(dst, 44, 0) in
  44 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + zend) & 0);

/// Writes default post-delete-restore proof dir path into dst.
effect(mmap) fn pdr_def_proof(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 114) in
  let z7 = mcr_sb(dst, 28, 101) + mcr_sb(dst, 29, 99) + mcr_sb(dst, 30, 111) + mcr_sb(dst, 31, 118) in
  let z8 = mcr_sb(dst, 32, 101) + mcr_sb(dst, 33, 114) + mcr_sb(dst, 34, 121) + mcr_sb(dst, 35, 47) in
  let z9 = mcr_sb(dst, 36, 112) + mcr_sb(dst, 37, 111) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 45) + mcr_sb(dst, 41, 100) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 108) in
  let z11 = mcr_sb(dst, 44, 101) + mcr_sb(dst, 45, 116) + mcr_sb(dst, 46, 101) + mcr_sb(dst, 47, 45) in
  let z12 = mcr_sb(dst, 48, 114) + mcr_sb(dst, 49, 101) + mcr_sb(dst, 50, 115) + mcr_sb(dst, 51, 116) in
  let z13 = mcr_sb(dst, 52, 111) + mcr_sb(dst, 53, 114) + mcr_sb(dst, 54, 101) in
  let zend = mcr_sb(dst, 55, 0) in
  55 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Pure decision helper for --post-delete-restore-preflight (returns 1 iff all 6 inputs are valid).
fn pdr_all_ok(bscr: int, bgate: int, baud: int, lk: int, cok: int, pok: int) -> int =
  (bscr > 0 && bgate > 0 && baud > 0 && lk == 1 && cok == 1 && pok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --post-delete-restore-preflight decision rules.
effect(fs_rw, exit_group) fn pdr_selftest() -> int =
  let c0 = pdr_all_ok(64492, 2697, 32767685, 1, 1, 1) == 1 ? 1 : 0 in
  let c1 = pdr_all_ok(0, 2697, 32767685, 1, 1, 1) == 0 ? 1 : 0 in
  let c2 = pdr_all_ok(64492, 0, 32767685, 1, 1, 1) == 0 ? 1 : 0 in
  let c3 = pdr_all_ok(64492, 2697, 0, 1, 1, 1) == 0 ? 1 : 0 in
  let c4 = pdr_all_ok(64492, 2697, 32767685, 0, 1, 1) == 0 ? 1 : 0 in
  let c5 = pdr_all_ok(64492, 2697, 32767685, 1, 0, 1) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "PDR_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "PDR_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --post-delete-restore-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..72]=has_* [80..120]=idx_*.
effect(fs_rw, mmap) fn pdr_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        pdr_is_gate_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        pdr_is_audit_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 96, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_lock_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 104, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        pdr_is_caps_flag(cur) == 1 ? ((buf_set_u64(st, 64, 1) + buf_set_u64(st, 112, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        pdr_is_proof_flag(cur) == 1 ? ((buf_set_u64(st, 72, 1) + buf_set_u64(st, 120, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --post-delete-restore-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn pdr_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) | buf_set_u64(st, 64, 0) | buf_set_u64(st, 72, 0) in
    let up = iterate(pdr_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? pdr_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let p4 = mem + 5120 in
        let p5 = mem + 6144 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? pdr_def_script(p0) : wc_argv_copy(buf_u64(st, 80), p0) in
        let u1 = buf_u64(st, 40) == 0 ? pdr_def_gate(p1) : wc_argv_copy(buf_u64(st, 88), p1) in
        let u2 = buf_u64(st, 48) == 0 ? pdr_def_audit(p2) : wc_argv_copy(buf_u64(st, 96), p2) in
        let u3 = buf_u64(st, 56) == 0 ? pdr_def_lock(p3) : wc_argv_copy(buf_u64(st, 104), p3) in
        let u4 = buf_u64(st, 64) == 0 ? pdr_def_caps(p4) : wc_argv_copy(buf_u64(st, 112), p4) in
        let u5 = buf_u64(st, 72) == 0 ? pdr_def_proof(p5) : wc_argv_copy(buf_u64(st, 120), p5) in
        let cfd = sys_openat(0 - 100, p4 + (u4 & 0), 720896, 0) in
        let cok = cfd >= 0 ? (1 + (sys_close(cfd) & 0)) : 0 in
        let pfd = sys_openat(0 - 100, p5 + (u5 & 0), 720896, 0) in
        let pok = pfd >= 0 ? (1 + (sys_close(pfd) & 0)) : 0 in
        ((buf_u64(st, 64) == 1 && cok == 0) || (buf_u64(st, 72) == 1 && pok == 0)) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_dir\n", 46) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bg = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let ba = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let lk = wsp_stat_reg(p3 + (u3 & 0), sbuf, 0) >= 0 ? 1 : 0 in
          let ok = pdr_all_ok(bs, bg, ba, lk, cok, pok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " gate_bytes=", 12) + (w1 & 0) in
          let w3 = dep_write_uint(bg >= 0 ? bg : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " audit_bytes=", 13) + (w3 & 0) in
          let w5 = dep_write_uint(ba >= 0 ? ba : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " lock_ok=", 9) + (w5 & 0) in
          let w7 = dep_write_uint(lk, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, " capsules_dir_ok=", 17) + (w7 & 0) in
          let w9 = dep_write_uint(cok, ftmp) + (w8 & 0) in
          let w10 = sys_write(1, " proof_dir_ok=", 14) + (w9 & 0) in
          let w11 = dep_write_uint(pok, ftmp) + (w10 & 0) in
          let w12 = sys_write(1, "\n", 1) + (w11 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w12 & 0))
        )
      )
    )
  );


// === --gh-ws-archive-preflight (read-only zero-libc preflight for server-storage-gc-github-workspace-archive.service) ===
/// Checks whether argv[idx] equals '--gh-ws-archive-preflight'.
effect(mmap) fn gwa_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 103 && (buf_byte(p, 3) & 255) == 104 && (buf_byte(p, 4) & 255) == 45 && (buf_byte(p, 5) & 255) == 119 && (buf_byte(p, 6) & 255) == 115 && (buf_byte(p, 7) & 255) == 45 && (buf_byte(p, 8) & 255) == 97 && (buf_byte(p, 9) & 255) == 114 && (buf_byte(p, 10) & 255) == 99 && (buf_byte(p, 11) & 255) == 104 && (buf_byte(p, 12) & 255) == 105 && (buf_byte(p, 13) & 255) == 118 && (buf_byte(p, 14) & 255) == 101 && (buf_byte(p, 15) & 255) == 45 && (buf_byte(p, 16) & 255) == 112 && (buf_byte(p, 17) & 255) == 114 && (buf_byte(p, 18) & 255) == 101 && (buf_byte(p, 19) & 255) == 102 && (buf_byte(p, 20) & 255) == 108 && (buf_byte(p, 21) & 255) == 105 && (buf_byte(p, 22) & 255) == 103 && (buf_byte(p, 23) & 255) == 104 && (buf_byte(p, 24) & 255) == 116 && (buf_byte(p, 25) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--archive-dir'.
effect(mmap) fn gwa_is_dir_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 97 && (buf_byte(p, 3) & 255) == 114 && (buf_byte(p, 4) & 255) == 99 && (buf_byte(p, 5) & 255) == 104 && (buf_byte(p, 6) & 255) == 105 && (buf_byte(p, 7) & 255) == 118 && (buf_byte(p, 8) & 255) == 101 && (buf_byte(p, 9) & 255) == 45 && (buf_byte(p, 10) & 255) == 100 && (buf_byte(p, 11) & 255) == 105 && (buf_byte(p, 12) & 255) == 114 && (buf_byte(p, 13) & 255) == 0) ? 1 : 0;

/// Writes default github-workspace-archive-scan.py path into dst.
effect(mmap) fn gwa_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 103) in
  let z7 = mcr_sb(dst, 28, 105) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 104) + mcr_sb(dst, 31, 117) in
  let z8 = mcr_sb(dst, 32, 98) + mcr_sb(dst, 33, 45) + mcr_sb(dst, 34, 119) + mcr_sb(dst, 35, 111) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 107) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 112) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 99) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 45) in
  let z11 = mcr_sb(dst, 44, 97) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 99) + mcr_sb(dst, 47, 104) in
  let z12 = mcr_sb(dst, 48, 105) + mcr_sb(dst, 49, 118) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 45) in
  let z13 = mcr_sb(dst, 52, 115) + mcr_sb(dst, 53, 99) + mcr_sb(dst, 54, 97) + mcr_sb(dst, 55, 110) in
  let z14 = mcr_sb(dst, 56, 46) + mcr_sb(dst, 57, 112) + mcr_sb(dst, 58, 121) in
  let zend = mcr_sb(dst, 59, 0) in
  59 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + zend) & 0);

/// Writes default github-workspace-archive-scan.json path into dst.
effect(mmap) fn gwa_def_state(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 103) in
  let z7 = mcr_sb(dst, 28, 105) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 104) + mcr_sb(dst, 31, 117) in
  let z8 = mcr_sb(dst, 32, 98) + mcr_sb(dst, 33, 45) + mcr_sb(dst, 34, 119) + mcr_sb(dst, 35, 111) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 107) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 112) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 99) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 45) in
  let z11 = mcr_sb(dst, 44, 97) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 99) + mcr_sb(dst, 47, 104) in
  let z12 = mcr_sb(dst, 48, 105) + mcr_sb(dst, 49, 118) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 45) in
  let z13 = mcr_sb(dst, 52, 115) + mcr_sb(dst, 53, 99) + mcr_sb(dst, 54, 97) + mcr_sb(dst, 55, 110) in
  let z14 = mcr_sb(dst, 56, 46) + mcr_sb(dst, 57, 106) + mcr_sb(dst, 58, 115) + mcr_sb(dst, 59, 111) in
  let z15 = mcr_sb(dst, 60, 110) in
  let zend = mcr_sb(dst, 61, 0) in
  61 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + zend) & 0);

/// Writes default github-workspace-archive-cursor.json path into dst.
effect(mmap) fn gwa_def_cursor(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 103) in
  let z7 = mcr_sb(dst, 28, 105) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 104) + mcr_sb(dst, 31, 117) in
  let z8 = mcr_sb(dst, 32, 98) + mcr_sb(dst, 33, 45) + mcr_sb(dst, 34, 119) + mcr_sb(dst, 35, 111) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 107) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 112) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 99) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 45) in
  let z11 = mcr_sb(dst, 44, 97) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 99) + mcr_sb(dst, 47, 104) in
  let z12 = mcr_sb(dst, 48, 105) + mcr_sb(dst, 49, 118) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 45) in
  let z13 = mcr_sb(dst, 52, 99) + mcr_sb(dst, 53, 117) + mcr_sb(dst, 54, 114) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 111) + mcr_sb(dst, 57, 114) + mcr_sb(dst, 58, 46) + mcr_sb(dst, 59, 106) in
  let z15 = mcr_sb(dst, 60, 115) + mcr_sb(dst, 61, 111) + mcr_sb(dst, 62, 110) in
  let zend = mcr_sb(dst, 63, 0) in
  63 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + zend) & 0);

/// Writes default github-workspace-archive lock path into dst.
effect(mmap) fn gwa_def_lock(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 99) in
  let z2 = mcr_sb(dst, 8, 107) + mcr_sb(dst, 9, 47) + mcr_sb(dst, 10, 115) + mcr_sb(dst, 11, 101) in
  let z3 = mcr_sb(dst, 12, 114) + mcr_sb(dst, 13, 118) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 45) + mcr_sb(dst, 17, 115) + mcr_sb(dst, 18, 116) + mcr_sb(dst, 19, 111) in
  let z5 = mcr_sb(dst, 20, 114) + mcr_sb(dst, 21, 97) + mcr_sb(dst, 22, 103) + mcr_sb(dst, 23, 101) in
  let z6 = mcr_sb(dst, 24, 45) + mcr_sb(dst, 25, 103) + mcr_sb(dst, 26, 99) + mcr_sb(dst, 27, 45) in
  let z7 = mcr_sb(dst, 28, 103) + mcr_sb(dst, 29, 105) + mcr_sb(dst, 30, 116) + mcr_sb(dst, 31, 104) in
  let z8 = mcr_sb(dst, 32, 117) + mcr_sb(dst, 33, 98) + mcr_sb(dst, 34, 45) + mcr_sb(dst, 35, 119) in
  let z9 = mcr_sb(dst, 36, 111) + mcr_sb(dst, 37, 114) + mcr_sb(dst, 38, 107) + mcr_sb(dst, 39, 115) in
  let z10 = mcr_sb(dst, 40, 112) + mcr_sb(dst, 41, 97) + mcr_sb(dst, 42, 99) + mcr_sb(dst, 43, 101) in
  let z11 = mcr_sb(dst, 44, 45) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 114) + mcr_sb(dst, 47, 99) in
  let z12 = mcr_sb(dst, 48, 104) + mcr_sb(dst, 49, 105) + mcr_sb(dst, 50, 118) + mcr_sb(dst, 51, 101) in
  let z13 = mcr_sb(dst, 52, 46) + mcr_sb(dst, 53, 108) + mcr_sb(dst, 54, 111) + mcr_sb(dst, 55, 99) in
  let z14 = mcr_sb(dst, 56, 107) in
  let zend = mcr_sb(dst, 57, 0) in
  57 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + zend) & 0);

/// Writes default github-workspace-archive dir path into dst.
effect(mmap) fn gwa_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 103) in
  let z7 = mcr_sb(dst, 28, 105) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 104) + mcr_sb(dst, 31, 117) in
  let z8 = mcr_sb(dst, 32, 98) + mcr_sb(dst, 33, 45) + mcr_sb(dst, 34, 119) + mcr_sb(dst, 35, 111) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 107) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 112) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 99) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 45) in
  let z11 = mcr_sb(dst, 44, 97) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 99) + mcr_sb(dst, 47, 104) in
  let z12 = mcr_sb(dst, 48, 105) + mcr_sb(dst, 49, 118) + mcr_sb(dst, 50, 101) in
  let zend = mcr_sb(dst, 51, 0) in
  51 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + zend) & 0);

/// Pure decision helper for --gh-ws-archive-preflight (returns 1 iff all 5 inputs are valid).
fn gwa_all_ok(bscr: int, bst: int, bcur: int, lk: int, dok: int) -> int =
  (bscr > 0 && bst > 0 && bcur > 0 && lk == 1 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --gh-ws-archive-preflight decision rules.
effect(fs_rw, exit_group) fn gwa_selftest() -> int =
  let c0 = gwa_all_ok(16321, 416, 140, 1, 1) == 1 ? 1 : 0 in
  let c1 = gwa_all_ok(0, 416, 140, 1, 1) == 0 ? 1 : 0 in
  let c2 = gwa_all_ok(16321, 0, 140, 1, 1) == 0 ? 1 : 0 in
  let c3 = gwa_all_ok(16321, 416, 0, 1, 1) == 0 ? 1 : 0 in
  let c4 = gwa_all_ok(16321, 416, 140, 0, 1) == 0 ? 1 : 0 in
  let c5 = gwa_all_ok(16321, 416, 140, 1, 0) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "GWA_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "GWA_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --gh-ws-archive-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..64]=has_* [72..104]=idx_*.
effect(fs_rw, mmap) fn gwa_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_state_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_cursor_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_lock_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 96, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        gwa_is_dir_flag(cur) == 1 ? ((buf_set_u64(st, 64, 1) + buf_set_u64(st, 104, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --gh-ws-archive-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn gwa_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) | buf_set_u64(st, 64, 0) in
    let up = iterate(gwa_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? gwa_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let p4 = mem + 5120 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? gwa_def_script(p0) : wc_argv_copy(buf_u64(st, 72), p0) in
        let u1 = buf_u64(st, 40) == 0 ? gwa_def_state(p1) : wc_argv_copy(buf_u64(st, 80), p1) in
        let u2 = buf_u64(st, 48) == 0 ? gwa_def_cursor(p2) : wc_argv_copy(buf_u64(st, 88), p2) in
        let u3 = buf_u64(st, 56) == 0 ? gwa_def_lock(p3) : wc_argv_copy(buf_u64(st, 96), p3) in
        let u4 = buf_u64(st, 64) == 0 ? gwa_def_dir(p4) : wc_argv_copy(buf_u64(st, 104), p4) in
        let dfd = sys_openat(0 - 100, p4 + (u4 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 64) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_archive_dir\n", 54) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bst = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bc = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let lk = wsp_stat_reg(p3 + (u3 & 0), sbuf, 0) >= 0 ? 1 : 0 in
          let ok = gwa_all_ok(bs, bst, bc, lk, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " state_bytes=", 13) + (w1 & 0) in
          let w3 = dep_write_uint(bst >= 0 ? bst : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " cursor_bytes=", 14) + (w3 & 0) in
          let w5 = dep_write_uint(bc >= 0 ? bc : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " lock_ok=", 9) + (w5 & 0) in
          let w7 = dep_write_uint(lk, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, " archive_dir_ok=", 16) + (w7 & 0) in
          let w9 = dep_write_uint(dok, ftmp) + (w8 & 0) in
          let w10 = sys_write(1, "\n", 1) + (w9 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w10 & 0))
        )
      )
    )
  );


// === --gh-ws-consume-preflight (read-only zero-libc preflight for server-storage-gc-github-workspace-consume.service) ===
/// Checks whether argv[idx] equals '--gh-ws-consume-preflight'.
effect(mmap) fn gwc_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 103 && (buf_byte(p, 3) & 255) == 104 && (buf_byte(p, 4) & 255) == 45 && (buf_byte(p, 5) & 255) == 119 && (buf_byte(p, 6) & 255) == 115 && (buf_byte(p, 7) & 255) == 45 && (buf_byte(p, 8) & 255) == 99 && (buf_byte(p, 9) & 255) == 111 && (buf_byte(p, 10) & 255) == 110 && (buf_byte(p, 11) & 255) == 115 && (buf_byte(p, 12) & 255) == 117 && (buf_byte(p, 13) & 255) == 109 && (buf_byte(p, 14) & 255) == 101 && (buf_byte(p, 15) & 255) == 45 && (buf_byte(p, 16) & 255) == 112 && (buf_byte(p, 17) & 255) == 114 && (buf_byte(p, 18) & 255) == 101 && (buf_byte(p, 19) & 255) == 102 && (buf_byte(p, 20) & 255) == 108 && (buf_byte(p, 21) & 255) == 105 && (buf_byte(p, 22) & 255) == 103 && (buf_byte(p, 23) & 255) == 104 && (buf_byte(p, 24) & 255) == 116 && (buf_byte(p, 25) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--scan-state'.
effect(mmap) fn gwc_is_scan_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 99 && (buf_byte(p, 4) & 255) == 97 && (buf_byte(p, 5) & 255) == 110 && (buf_byte(p, 6) & 255) == 45 && (buf_byte(p, 7) & 255) == 115 && (buf_byte(p, 8) & 255) == 116 && (buf_byte(p, 9) & 255) == 97 && (buf_byte(p, 10) & 255) == 116 && (buf_byte(p, 11) & 255) == 101 && (buf_byte(p, 12) & 255) == 0) ? 1 : 0;

/// Writes default github-workspace-consume.py path into dst.
effect(mmap) fn gwc_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 103) in
  let z7 = mcr_sb(dst, 28, 105) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 104) + mcr_sb(dst, 31, 117) in
  let z8 = mcr_sb(dst, 32, 98) + mcr_sb(dst, 33, 45) + mcr_sb(dst, 34, 119) + mcr_sb(dst, 35, 111) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 107) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 112) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 99) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 45) in
  let z11 = mcr_sb(dst, 44, 99) + mcr_sb(dst, 45, 111) + mcr_sb(dst, 46, 110) + mcr_sb(dst, 47, 115) in
  let z12 = mcr_sb(dst, 48, 117) + mcr_sb(dst, 49, 109) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 46) in
  let z13 = mcr_sb(dst, 52, 112) + mcr_sb(dst, 53, 121) in
  let zend = mcr_sb(dst, 54, 0) in
  54 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Writes default github-workspace-consume.json path into dst.
effect(mmap) fn gwc_def_state(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 103) in
  let z7 = mcr_sb(dst, 28, 105) + mcr_sb(dst, 29, 116) + mcr_sb(dst, 30, 104) + mcr_sb(dst, 31, 117) in
  let z8 = mcr_sb(dst, 32, 98) + mcr_sb(dst, 33, 45) + mcr_sb(dst, 34, 119) + mcr_sb(dst, 35, 111) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 107) + mcr_sb(dst, 38, 115) + mcr_sb(dst, 39, 112) in
  let z10 = mcr_sb(dst, 40, 97) + mcr_sb(dst, 41, 99) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 45) in
  let z11 = mcr_sb(dst, 44, 99) + mcr_sb(dst, 45, 111) + mcr_sb(dst, 46, 110) + mcr_sb(dst, 47, 115) in
  let z12 = mcr_sb(dst, 48, 117) + mcr_sb(dst, 49, 109) + mcr_sb(dst, 50, 101) + mcr_sb(dst, 51, 46) in
  let z13 = mcr_sb(dst, 52, 106) + mcr_sb(dst, 53, 115) + mcr_sb(dst, 54, 111) + mcr_sb(dst, 55, 110) in
  let zend = mcr_sb(dst, 56, 0) in
  56 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Pure decision helper for --gh-ws-consume-preflight (returns 1 iff all 4 inputs are valid).
fn gwc_all_ok(bscr: int, bst: int, bsc: int, dok: int) -> int =
  (bscr > 0 && bst > 0 && bsc > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --gh-ws-consume-preflight decision rules.
effect(fs_rw, exit_group) fn gwc_selftest() -> int =
  let c0 = gwc_all_ok(23229, 246, 416, 1) == 1 ? 1 : 0 in
  let c1 = gwc_all_ok(0, 246, 416, 1) == 0 ? 1 : 0 in
  let c2 = gwc_all_ok(23229, 0, 416, 1) == 0 ? 1 : 0 in
  let c3 = gwc_all_ok(23229, 246, 0, 1) == 0 ? 1 : 0 in
  let c4 = gwc_all_ok(23229, 246, 416, 0) == 0 ? 1 : 0 in
  let c5 = gwc_all_ok(0 - 1, 246, 416, 1) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "GWC_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "GWC_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --gh-ws-consume-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..56]=has_* [64..88]=idx_*.
effect(fs_rw, mmap) fn gwc_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_state_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        gwc_is_scan_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        gwa_is_dir_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --gh-ws-consume-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn gwc_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(gwc_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? gwc_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? gwc_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? gwc_def_state(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? gwa_def_state(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let u3 = buf_u64(st, 56) == 0 ? gwa_def_dir(p3) : wc_argv_copy(buf_u64(st, 88), p3) in
        let dfd = sys_openat(0 - 100, p3 + (u3 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 56) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_archive_dir\n", 54) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bst = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bsc = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let ok = gwc_all_ok(bs, bst, bsc, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " state_bytes=", 13) + (w1 & 0) in
          let w3 = dep_write_uint(bst >= 0 ? bst : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " scan_bytes=", 12) + (w3 & 0) in
          let w5 = dep_write_uint(bsc >= 0 ? bsc : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " archive_dir_ok=", 16) + (w5 & 0) in
          let w7 = dep_write_uint(dok, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, "\n", 1) + (w7 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w8 & 0))
        )
      )
    )
  );



// === --ssgc-selftest-preflight (read-only zero-libc preflight for server-storage-gc-selftest.service) ===
/// Checks whether argv[idx] equals '--ssgc-selftest-preflight'.
effect(mmap) fn sst_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 115 && (buf_byte(p, 4) & 255) == 103 && (buf_byte(p, 5) & 255) == 99 && (buf_byte(p, 6) & 255) == 45 && (buf_byte(p, 7) & 255) == 115 && (buf_byte(p, 8) & 255) == 101 && (buf_byte(p, 9) & 255) == 108 && (buf_byte(p, 10) & 255) == 102 && (buf_byte(p, 11) & 255) == 116 && (buf_byte(p, 12) & 255) == 101 && (buf_byte(p, 13) & 255) == 115 && (buf_byte(p, 14) & 255) == 116 && (buf_byte(p, 15) & 255) == 45 && (buf_byte(p, 16) & 255) == 112 && (buf_byte(p, 17) & 255) == 114 && (buf_byte(p, 18) & 255) == 101 && (buf_byte(p, 19) & 255) == 102 && (buf_byte(p, 20) & 255) == 108 && (buf_byte(p, 21) & 255) == 105 && (buf_byte(p, 22) & 255) == 103 && (buf_byte(p, 23) & 255) == 104 && (buf_byte(p, 24) & 255) == 116 && (buf_byte(p, 25) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--policy'.
effect(mmap) fn sst_is_policy_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 112 && (buf_byte(p, 3) & 255) == 111 && (buf_byte(p, 4) & 255) == 108 && (buf_byte(p, 5) & 255) == 105 && (buf_byte(p, 6) & 255) == 99 && (buf_byte(p, 7) & 255) == 121 && (buf_byte(p, 8) & 255) == 0) ? 1 : 0;

/// Checks whether argv[idx] equals '--state-dir'.
effect(mmap) fn sst_is_state_dir_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 116 && (buf_byte(p, 4) & 255) == 97 && (buf_byte(p, 5) & 255) == 116 && (buf_byte(p, 6) & 255) == 101 && (buf_byte(p, 7) & 255) == 45 && (buf_byte(p, 8) & 255) == 100 && (buf_byte(p, 9) & 255) == 105 && (buf_byte(p, 10) & 255) == 114 && (buf_byte(p, 11) & 255) == 0) ? 1 : 0;

/// Writes default '/opt/server-storage-gc/bin/selftest.py' path into dst.
effect(mmap) fn sst_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 115) in
  let z7 = mcr_sb(dst, 28, 101) + mcr_sb(dst, 29, 108) + mcr_sb(dst, 30, 102) + mcr_sb(dst, 31, 116) in
  let z8 = mcr_sb(dst, 32, 101) + mcr_sb(dst, 33, 115) + mcr_sb(dst, 34, 116) + mcr_sb(dst, 35, 46) in
  let z9 = mcr_sb(dst, 36, 112) + mcr_sb(dst, 37, 121) in
  let zend = mcr_sb(dst, 38, 0) in
  38 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + zend) & 0);

/// Writes default '/opt/server-storage-gc/policy.yaml' path into dst.
effect(mmap) fn sst_def_policy(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 112) in
  let z6 = mcr_sb(dst, 24, 111) + mcr_sb(dst, 25, 108) + mcr_sb(dst, 26, 105) + mcr_sb(dst, 27, 99) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 46) + mcr_sb(dst, 30, 121) + mcr_sb(dst, 31, 97) in
  let z8 = mcr_sb(dst, 32, 109) + mcr_sb(dst, 33, 108) in
  let zend = mcr_sb(dst, 34, 0) in
  34 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc/selftest.json' path into dst.
effect(mmap) fn sst_def_state(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 115) in
  let z7 = mcr_sb(dst, 28, 101) + mcr_sb(dst, 29, 108) + mcr_sb(dst, 30, 102) + mcr_sb(dst, 31, 116) in
  let z8 = mcr_sb(dst, 32, 101) + mcr_sb(dst, 33, 115) + mcr_sb(dst, 34, 116) + mcr_sb(dst, 35, 46) in
  let z9 = mcr_sb(dst, 36, 106) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 111) + mcr_sb(dst, 39, 110) in
  let zend = mcr_sb(dst, 40, 0) in
  40 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc' path into dst.
effect(mmap) fn sst_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) in
  let zend = mcr_sb(dst, 26, 0) in
  26 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + zend) & 0);

/// Pure decision helper for --ssgc-selftest-preflight (returns 1 iff all 4 inputs are valid).
fn sst_all_ok(bscr: int, bpol: int, bst: int, dok: int) -> int =
  (bscr > 0 && bpol > 0 && bst > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --ssgc-selftest-preflight decision rules.
effect(fs_rw, exit_group) fn sst_selftest() -> int =
  let c0 = sst_all_ok(272516, 22657, 87203, 1) == 1 ? 1 : 0 in
  let c1 = sst_all_ok(0, 22657, 87203, 1) == 0 ? 1 : 0 in
  let c2 = sst_all_ok(272516, 0, 87203, 1) == 0 ? 1 : 0 in
  let c3 = sst_all_ok(272516, 22657, 0, 1) == 0 ? 1 : 0 in
  let c4 = sst_all_ok(272516, 22657, 87203, 0) == 0 ? 1 : 0 in
  let c5 = sst_all_ok(0 - 1, 22657, 87203, 1) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "SST_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "SST_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --ssgc-selftest-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..56]=has_* [64..88]=idx_*.
effect(fs_rw, mmap) fn sst_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_state_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --ssgc-selftest-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn sst_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(sst_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? sst_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? sst_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? sst_def_policy(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? sst_def_state(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let u3 = buf_u64(st, 56) == 0 ? sst_def_dir(p3) : wc_argv_copy(buf_u64(st, 88), p3) in
        let dfd = sys_openat(0 - 100, p3 + (u3 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 56) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bp = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bst = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let ok = sst_all_ok(bs, bp, bst, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " policy_bytes=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " state_bytes=", 13) + (w3 & 0) in
          let w5 = dep_write_uint(bst >= 0 ? bst : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " state_dir_ok=", 14) + (w5 & 0) in
          let w7 = dep_write_uint(dok, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, "\n", 1) + (w7 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w8 & 0))
        )
      )
    )
  );



// === --workspace-generated-preflight (read-only zero-libc preflight for server-storage-gc-workspace-generated.service) ===
/// Checks whether argv[idx] equals '--workspace-generated-preflight'.
effect(mmap) fn wgg_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 119 && (buf_byte(p, 3) & 255) == 111 && (buf_byte(p, 4) & 255) == 114 && (buf_byte(p, 5) & 255) == 107 && (buf_byte(p, 6) & 255) == 115 && (buf_byte(p, 7) & 255) == 112 && (buf_byte(p, 8) & 255) == 97 && (buf_byte(p, 9) & 255) == 99 && (buf_byte(p, 10) & 255) == 101 && (buf_byte(p, 11) & 255) == 45 && (buf_byte(p, 12) & 255) == 103 && (buf_byte(p, 13) & 255) == 101 && (buf_byte(p, 14) & 255) == 110 && (buf_byte(p, 15) & 255) == 101 && (buf_byte(p, 16) & 255) == 114 && (buf_byte(p, 17) & 255) == 97 && (buf_byte(p, 18) & 255) == 116 && (buf_byte(p, 19) & 255) == 101 && (buf_byte(p, 20) & 255) == 100 && (buf_byte(p, 21) & 255) == 45 && (buf_byte(p, 22) & 255) == 112 && (buf_byte(p, 23) & 255) == 114 && (buf_byte(p, 24) & 255) == 101 && (buf_byte(p, 25) & 255) == 102 && (buf_byte(p, 26) & 255) == 108 && (buf_byte(p, 27) & 255) == 105 && (buf_byte(p, 28) & 255) == 103 && (buf_byte(p, 29) & 255) == 104 && (buf_byte(p, 30) & 255) == 116 && (buf_byte(p, 31) & 255) == 0) ? 1 : 0;

/// Writes default '/opt/server-storage-gc/bin/workspace-generated-gc.py' path into dst.
effect(mmap) fn wgg_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 119) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 107) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 112) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 99) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 103) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 110) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 114) + mcr_sb(dst, 42, 97) + mcr_sb(dst, 43, 116) in
  let z11 = mcr_sb(dst, 44, 101) + mcr_sb(dst, 45, 100) + mcr_sb(dst, 46, 45) + mcr_sb(dst, 47, 103) in
  let z12 = mcr_sb(dst, 48, 99) + mcr_sb(dst, 49, 46) + mcr_sb(dst, 50, 112) + mcr_sb(dst, 51, 121) in
  let zend = mcr_sb(dst, 52, 0) in
  52 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc/workspace-generated-gc.json' path into dst.
effect(mmap) fn wgg_def_state(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 119) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 107) + mcr_sb(dst, 31, 115) in
  let z8 = mcr_sb(dst, 32, 112) + mcr_sb(dst, 33, 97) + mcr_sb(dst, 34, 99) + mcr_sb(dst, 35, 101) in
  let z9 = mcr_sb(dst, 36, 45) + mcr_sb(dst, 37, 103) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 110) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 114) + mcr_sb(dst, 42, 97) + mcr_sb(dst, 43, 116) in
  let z11 = mcr_sb(dst, 44, 101) + mcr_sb(dst, 45, 100) + mcr_sb(dst, 46, 45) + mcr_sb(dst, 47, 103) in
  let z12 = mcr_sb(dst, 48, 99) + mcr_sb(dst, 49, 46) + mcr_sb(dst, 50, 106) + mcr_sb(dst, 51, 115) in
  let z13 = mcr_sb(dst, 52, 111) + mcr_sb(dst, 53, 110) in
  let zend = mcr_sb(dst, 54, 0) in
  54 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Pure decision helper for --workspace-generated-preflight (returns 1 iff all 4 inputs are valid).
fn wgg_all_ok(bscr: int, bpol: int, bst: int, dok: int) -> int =
  (bscr > 0 && bpol > 0 && bst > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --workspace-generated-preflight decision rules.
effect(fs_rw, exit_group) fn wgg_selftest() -> int =
  let c0 = wgg_all_ok(24353, 22657, 768, 1) == 1 ? 1 : 0 in
  let c1 = wgg_all_ok(0, 22657, 768, 1) == 0 ? 1 : 0 in
  let c2 = wgg_all_ok(24353, 0, 768, 1) == 0 ? 1 : 0 in
  let c3 = wgg_all_ok(24353, 22657, 0, 1) == 0 ? 1 : 0 in
  let c4 = wgg_all_ok(24353, 22657, 768, 0) == 0 ? 1 : 0 in
  let c5 = wgg_all_ok(0 - 1, 22657, 768, 1) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "WGG_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "WGG_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --workspace-generated-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..56]=has_* [64..88]=idx_*.
effect(fs_rw, mmap) fn wgg_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_state_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --workspace-generated-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn wgg_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(wgg_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? wgg_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? wgg_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? sst_def_policy(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? wgg_def_state(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let u3 = buf_u64(st, 56) == 0 ? sst_def_dir(p3) : wc_argv_copy(buf_u64(st, 88), p3) in
        let dfd = sys_openat(0 - 100, p3 + (u3 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 56) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bp = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bst = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let ok = wgg_all_ok(bs, bp, bst, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " policy_bytes=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " state_bytes=", 13) + (w3 & 0) in
          let w5 = dep_write_uint(bst >= 0 ? bst : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " state_dir_ok=", 14) + (w5 & 0) in
          let w7 = dep_write_uint(dok, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, "\n", 1) + (w7 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w8 & 0))
        )
      )
    )
  );



// === --mailbox-gh-mirror-preflight (read-only zero-libc preflight for server-storage-gc-mailbox-github-mirror.service) ===
/// Checks whether argv[idx] equals '--mailbox-gh-mirror-preflight'.
effect(mmap) fn mgm_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 109 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 105 && (buf_byte(p, 5) & 255) == 108 && (buf_byte(p, 6) & 255) == 98 && (buf_byte(p, 7) & 255) == 111 && (buf_byte(p, 8) & 255) == 120 && (buf_byte(p, 9) & 255) == 45 && (buf_byte(p, 10) & 255) == 103 && (buf_byte(p, 11) & 255) == 104 && (buf_byte(p, 12) & 255) == 45 && (buf_byte(p, 13) & 255) == 109 && (buf_byte(p, 14) & 255) == 105 && (buf_byte(p, 15) & 255) == 114 && (buf_byte(p, 16) & 255) == 114 && (buf_byte(p, 17) & 255) == 111 && (buf_byte(p, 18) & 255) == 114 && (buf_byte(p, 19) & 255) == 45 && (buf_byte(p, 20) & 255) == 112 && (buf_byte(p, 21) & 255) == 114 && (buf_byte(p, 22) & 255) == 101 && (buf_byte(p, 23) & 255) == 102 && (buf_byte(p, 24) & 255) == 108 && (buf_byte(p, 25) & 255) == 105 && (buf_byte(p, 26) & 255) == 103 && (buf_byte(p, 27) & 255) == 104 && (buf_byte(p, 28) & 255) == 116 && (buf_byte(p, 29) & 255) == 0) ? 1 : 0;

/// Writes default '/opt/server-storage-gc/bin/mailbox-github-mirror.py' path into dst.
effect(mmap) fn mgm_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 97) + mcr_sb(dst, 29, 105) + mcr_sb(dst, 30, 108) + mcr_sb(dst, 31, 98) in
  let z8 = mcr_sb(dst, 32, 111) + mcr_sb(dst, 33, 120) + mcr_sb(dst, 34, 45) + mcr_sb(dst, 35, 103) in
  let z9 = mcr_sb(dst, 36, 105) + mcr_sb(dst, 37, 116) + mcr_sb(dst, 38, 104) + mcr_sb(dst, 39, 117) in
  let z10 = mcr_sb(dst, 40, 98) + mcr_sb(dst, 41, 45) + mcr_sb(dst, 42, 109) + mcr_sb(dst, 43, 105) in
  let z11 = mcr_sb(dst, 44, 114) + mcr_sb(dst, 45, 114) + mcr_sb(dst, 46, 111) + mcr_sb(dst, 47, 114) in
  let z12 = mcr_sb(dst, 48, 46) + mcr_sb(dst, 49, 112) + mcr_sb(dst, 50, 121) in
  let zend = mcr_sb(dst, 51, 0) in
  51 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc/mailbox-github' path into dst.
effect(mmap) fn mgm_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 97) + mcr_sb(dst, 29, 105) + mcr_sb(dst, 30, 108) + mcr_sb(dst, 31, 98) in
  let z8 = mcr_sb(dst, 32, 111) + mcr_sb(dst, 33, 120) + mcr_sb(dst, 34, 45) + mcr_sb(dst, 35, 103) in
  let z9 = mcr_sb(dst, 36, 105) + mcr_sb(dst, 37, 116) + mcr_sb(dst, 38, 104) + mcr_sb(dst, 39, 117) in
  let z10 = mcr_sb(dst, 40, 98) in
  let zend = mcr_sb(dst, 41, 0) in
  41 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + zend) & 0);

/// Pure decision helper for --mailbox-gh-mirror-preflight (returns 1 iff script, policy, and mirror dir are valid).
fn mgm_all_ok(bscr: int, bpol: int, dok: int) -> int =
  (bscr > 0 && bpol > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --mailbox-gh-mirror-preflight decision rules.
effect(fs_rw, exit_group) fn mgm_selftest() -> int =
  let c0 = mgm_all_ok(44940, 22657, 1) == 1 ? 1 : 0 in
  let c1 = mgm_all_ok(0, 22657, 1) == 0 ? 1 : 0 in
  let c2 = mgm_all_ok(44940, 0, 1) == 0 ? 1 : 0 in
  let c3 = mgm_all_ok(44940, 22657, 0) == 0 ? 1 : 0 in
  let c4 = mgm_all_ok(0 - 1, 22657, 1) == 0 ? 1 : 0 in
  let c5 = mgm_all_ok(1, 1, 1) == 1 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "MGM_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "MGM_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --mailbox-gh-mirror-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..48]=has_* [64..80]=idx_*.
effect(fs_rw, mmap) fn mgm_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --mailbox-gh-mirror-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn mgm_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) in
    let up = iterate(mgm_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? mgm_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? mgm_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? sst_def_policy(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? mgm_def_dir(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let dfd = sys_openat(0 - 100, p2 + (u2 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 48) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bp = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let ok = mgm_all_ok(bs, bp, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " policy_bytes=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " mirror_dir_ok=", 15) + (w3 & 0) in
          let w5 = dep_write_uint(dok, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, "\n", 1) + (w5 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w6 & 0))
        )
      )
    )
  );



// === --myvpn-cache-gc-preflight (read-only zero-libc preflight for server-storage-gc-myvpn-cache*.service) ===
/// Checks whether argv[idx] equals '--myvpn-cache-gc-preflight'.
effect(mmap) fn mcg_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 109 && (buf_byte(p, 3) & 255) == 121 && (buf_byte(p, 4) & 255) == 118 && (buf_byte(p, 5) & 255) == 112 && (buf_byte(p, 6) & 255) == 110 && (buf_byte(p, 7) & 255) == 45 && (buf_byte(p, 8) & 255) == 99 && (buf_byte(p, 9) & 255) == 97 && (buf_byte(p, 10) & 255) == 99 && (buf_byte(p, 11) & 255) == 104 && (buf_byte(p, 12) & 255) == 101 && (buf_byte(p, 13) & 255) == 45 && (buf_byte(p, 14) & 255) == 103 && (buf_byte(p, 15) & 255) == 99 && (buf_byte(p, 16) & 255) == 45 && (buf_byte(p, 17) & 255) == 112 && (buf_byte(p, 18) & 255) == 114 && (buf_byte(p, 19) & 255) == 101 && (buf_byte(p, 20) & 255) == 102 && (buf_byte(p, 21) & 255) == 108 && (buf_byte(p, 22) & 255) == 105 && (buf_byte(p, 23) & 255) == 103 && (buf_byte(p, 24) & 255) == 104 && (buf_byte(p, 25) & 255) == 116 && (buf_byte(p, 26) & 255) == 0) ? 1 : 0;

/// Writes default '/opt/server-storage-gc/bin/myvpn-cache-gc.py' path into dst.
effect(mmap) fn mcg_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 112) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 99) + mcr_sb(dst, 34, 97) + mcr_sb(dst, 35, 99) in
  let z9 = mcr_sb(dst, 36, 104) + mcr_sb(dst, 37, 101) + mcr_sb(dst, 38, 45) + mcr_sb(dst, 39, 103) in
  let z10 = mcr_sb(dst, 40, 99) + mcr_sb(dst, 41, 46) + mcr_sb(dst, 42, 112) + mcr_sb(dst, 43, 121) in
  let zend = mcr_sb(dst, 44, 0) in
  44 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc/myvpn-cache-inventory.json' path into dst.
effect(mmap) fn mcg_def_state(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 112) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 99) + mcr_sb(dst, 34, 97) + mcr_sb(dst, 35, 99) in
  let z9 = mcr_sb(dst, 36, 104) + mcr_sb(dst, 37, 101) + mcr_sb(dst, 38, 45) + mcr_sb(dst, 39, 105) in
  let z10 = mcr_sb(dst, 40, 110) + mcr_sb(dst, 41, 118) + mcr_sb(dst, 42, 101) + mcr_sb(dst, 43, 110) in
  let z11 = mcr_sb(dst, 44, 116) + mcr_sb(dst, 45, 111) + mcr_sb(dst, 46, 114) + mcr_sb(dst, 47, 121) in
  let z12 = mcr_sb(dst, 48, 46) + mcr_sb(dst, 49, 106) + mcr_sb(dst, 50, 115) + mcr_sb(dst, 51, 111) in
  let z13 = mcr_sb(dst, 52, 110) in
  let zend = mcr_sb(dst, 53, 0) in
  53 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Pure decision helper for --myvpn-cache-gc-preflight (returns 1 iff all 4 inputs are valid).
fn mcg_all_ok(bscr: int, bpol: int, bst: int, dok: int) -> int =
  (bscr > 0 && bpol > 0 && bst > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --myvpn-cache-gc-preflight decision rules.
effect(fs_rw, exit_group) fn mcg_selftest() -> int =
  let c0 = mcg_all_ok(41745, 22657, 2865, 1) == 1 ? 1 : 0 in
  let c1 = mcg_all_ok(0, 22657, 2865, 1) == 0 ? 1 : 0 in
  let c2 = mcg_all_ok(41745, 0, 2865, 1) == 0 ? 1 : 0 in
  let c3 = mcg_all_ok(41745, 22657, 0, 1) == 0 ? 1 : 0 in
  let c4 = mcg_all_ok(41745, 22657, 2865, 0) == 0 ? 1 : 0 in
  let c5 = mcg_all_ok(0 - 1, 22657, 2865, 1) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "MCG_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "MCG_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --myvpn-cache-gc-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..56]=has_* [64..88]=idx_*.
effect(fs_rw, mmap) fn mcg_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_state_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --myvpn-cache-gc-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn mcg_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(mcg_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? mcg_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? mcg_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? sst_def_policy(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? mcg_def_state(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let u3 = buf_u64(st, 56) == 0 ? sst_def_dir(p3) : wc_argv_copy(buf_u64(st, 88), p3) in
        let dfd = sys_openat(0 - 100, p3 + (u3 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 56) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bp = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bst = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let ok = mcg_all_ok(bs, bp, bst, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " policy_bytes=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " state_bytes=", 13) + (w3 & 0) in
          let w5 = dep_write_uint(bst >= 0 ? bst : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " state_dir_ok=", 14) + (w5 & 0) in
          let w7 = dep_write_uint(dok, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, "\n", 1) + (w7 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w8 & 0))
        )
      )
    )
  );



// === --myvpn-dataset-vault-preflight (read-only zero-libc preflight for server-storage-gc-myvpn-dataset-vault.service) ===
/// Checks whether argv[idx] equals '--myvpn-dataset-vault-preflight'.
effect(mmap) fn mdv_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 109 && (buf_byte(p, 3) & 255) == 121 && (buf_byte(p, 4) & 255) == 118 && (buf_byte(p, 5) & 255) == 112 && (buf_byte(p, 6) & 255) == 110 && (buf_byte(p, 7) & 255) == 45 && (buf_byte(p, 8) & 255) == 100 && (buf_byte(p, 9) & 255) == 97 && (buf_byte(p, 10) & 255) == 116 && (buf_byte(p, 11) & 255) == 97 && (buf_byte(p, 12) & 255) == 115 && (buf_byte(p, 13) & 255) == 101 && (buf_byte(p, 14) & 255) == 116 && (buf_byte(p, 15) & 255) == 45 && (buf_byte(p, 16) & 255) == 118 && (buf_byte(p, 17) & 255) == 97 && (buf_byte(p, 18) & 255) == 117 && (buf_byte(p, 19) & 255) == 108 && (buf_byte(p, 20) & 255) == 116 && (buf_byte(p, 21) & 255) == 45 && (buf_byte(p, 22) & 255) == 112 && (buf_byte(p, 23) & 255) == 114 && (buf_byte(p, 24) & 255) == 101 && (buf_byte(p, 25) & 255) == 102 && (buf_byte(p, 26) & 255) == 108 && (buf_byte(p, 27) & 255) == 105 && (buf_byte(p, 28) & 255) == 103 && (buf_byte(p, 29) & 255) == 104 && (buf_byte(p, 30) & 255) == 116 && (buf_byte(p, 31) & 255) == 0) ? 1 : 0;

/// Writes default '/opt/server-storage-gc/bin/myvpn-dataset-vault-offload.py' path into dst.
effect(mmap) fn mdv_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 112) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 100) + mcr_sb(dst, 34, 97) + mcr_sb(dst, 35, 116) in
  let z9 = mcr_sb(dst, 36, 97) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 45) + mcr_sb(dst, 41, 118) + mcr_sb(dst, 42, 97) + mcr_sb(dst, 43, 117) in
  let z11 = mcr_sb(dst, 44, 108) + mcr_sb(dst, 45, 116) + mcr_sb(dst, 46, 45) + mcr_sb(dst, 47, 111) in
  let z12 = mcr_sb(dst, 48, 102) + mcr_sb(dst, 49, 102) + mcr_sb(dst, 50, 108) + mcr_sb(dst, 51, 111) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 100) + mcr_sb(dst, 54, 46) + mcr_sb(dst, 55, 112) in
  let z14 = mcr_sb(dst, 56, 121) in
  let zend = mcr_sb(dst, 57, 0) in
  57 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc/myvpn-dataset-vault-offload.json' path into dst.
effect(mmap) fn mdv_def_state(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 112) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 100) + mcr_sb(dst, 34, 97) + mcr_sb(dst, 35, 116) in
  let z9 = mcr_sb(dst, 36, 97) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 45) + mcr_sb(dst, 41, 118) + mcr_sb(dst, 42, 97) + mcr_sb(dst, 43, 117) in
  let z11 = mcr_sb(dst, 44, 108) + mcr_sb(dst, 45, 116) + mcr_sb(dst, 46, 45) + mcr_sb(dst, 47, 111) in
  let z12 = mcr_sb(dst, 48, 102) + mcr_sb(dst, 49, 102) + mcr_sb(dst, 50, 108) + mcr_sb(dst, 51, 111) in
  let z13 = mcr_sb(dst, 52, 97) + mcr_sb(dst, 53, 100) + mcr_sb(dst, 54, 46) + mcr_sb(dst, 55, 106) in
  let z14 = mcr_sb(dst, 56, 115) + mcr_sb(dst, 57, 111) + mcr_sb(dst, 58, 110) in
  let zend = mcr_sb(dst, 59, 0) in
  59 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc/myvpn-dataset-vault' path into dst.
effect(mmap) fn mdv_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 112) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 100) + mcr_sb(dst, 34, 97) + mcr_sb(dst, 35, 116) in
  let z9 = mcr_sb(dst, 36, 97) + mcr_sb(dst, 37, 115) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 45) + mcr_sb(dst, 41, 118) + mcr_sb(dst, 42, 97) + mcr_sb(dst, 43, 117) in
  let z11 = mcr_sb(dst, 44, 108) + mcr_sb(dst, 45, 116) in
  let zend = mcr_sb(dst, 46, 0) in
  46 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + zend) & 0);

/// Pure decision helper for --myvpn-dataset-vault-preflight (returns 1 iff all 4 inputs are valid).
fn mdv_all_ok(bscr: int, bpol: int, bst: int, dok: int) -> int =
  (bscr > 0 && bpol > 0 && bst > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --myvpn-dataset-vault-preflight decision rules.
effect(fs_rw, exit_group) fn mdv_selftest() -> int =
  let c0 = mdv_all_ok(12857, 22657, 169, 1) == 1 ? 1 : 0 in
  let c1 = mdv_all_ok(0, 22657, 169, 1) == 0 ? 1 : 0 in
  let c2 = mdv_all_ok(12857, 0, 169, 1) == 0 ? 1 : 0 in
  let c3 = mdv_all_ok(12857, 22657, 0, 1) == 0 ? 1 : 0 in
  let c4 = mdv_all_ok(12857, 22657, 169, 0) == 0 ? 1 : 0 in
  let c5 = mdv_all_ok(0 - 1, 22657, 169, 1) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "MDV_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "MDV_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --myvpn-dataset-vault-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..56]=has_* [64..88]=idx_*.
effect(fs_rw, mmap) fn mdv_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_state_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --myvpn-dataset-vault-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn mdv_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(mdv_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? mdv_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? mdv_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? sst_def_policy(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? mdv_def_state(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let u3 = buf_u64(st, 56) == 0 ? mdv_def_dir(p3) : wc_argv_copy(buf_u64(st, 88), p3) in
        let dfd = sys_openat(0 - 100, p3 + (u3 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 56) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bp = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bst = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let ok = mdv_all_ok(bs, bp, bst, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " policy_bytes=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " state_bytes=", 13) + (w3 & 0) in
          let w5 = dep_write_uint(bst >= 0 ? bst : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " state_dir_ok=", 14) + (w5 & 0) in
          let w7 = dep_write_uint(dok, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, "\n", 1) + (w7 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w8 & 0))
        )
      )
    )
  );



// === --myvpn-source-vault-preflight (read-only zero-libc preflight for server-storage-gc-myvpn-source-vault.service) ===
/// Checks whether argv[idx] equals '--myvpn-source-vault-preflight'.
effect(mmap) fn msv_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 109 && (buf_byte(p, 3) & 255) == 121 && (buf_byte(p, 4) & 255) == 118 && (buf_byte(p, 5) & 255) == 112 && (buf_byte(p, 6) & 255) == 110 && (buf_byte(p, 7) & 255) == 45 && (buf_byte(p, 8) & 255) == 115 && (buf_byte(p, 9) & 255) == 111 && (buf_byte(p, 10) & 255) == 117 && (buf_byte(p, 11) & 255) == 114 && (buf_byte(p, 12) & 255) == 99 && (buf_byte(p, 13) & 255) == 101 && (buf_byte(p, 14) & 255) == 45 && (buf_byte(p, 15) & 255) == 118 && (buf_byte(p, 16) & 255) == 97 && (buf_byte(p, 17) & 255) == 117 && (buf_byte(p, 18) & 255) == 108 && (buf_byte(p, 19) & 255) == 116 && (buf_byte(p, 20) & 255) == 45 && (buf_byte(p, 21) & 255) == 112 && (buf_byte(p, 22) & 255) == 114 && (buf_byte(p, 23) & 255) == 101 && (buf_byte(p, 24) & 255) == 102 && (buf_byte(p, 25) & 255) == 108 && (buf_byte(p, 26) & 255) == 105 && (buf_byte(p, 27) & 255) == 103 && (buf_byte(p, 28) & 255) == 104 && (buf_byte(p, 29) & 255) == 116 && (buf_byte(p, 30) & 255) == 0) ? 1 : 0;

/// Writes default '/opt/server-storage-gc/bin/myvpn-source-vault-offload.py' path into dst.
effect(mmap) fn msv_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 112) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 115) + mcr_sb(dst, 34, 111) + mcr_sb(dst, 35, 117) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 99) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 45) in
  let z10 = mcr_sb(dst, 40, 118) + mcr_sb(dst, 41, 97) + mcr_sb(dst, 42, 117) + mcr_sb(dst, 43, 108) in
  let z11 = mcr_sb(dst, 44, 116) + mcr_sb(dst, 45, 45) + mcr_sb(dst, 46, 111) + mcr_sb(dst, 47, 102) in
  let z12 = mcr_sb(dst, 48, 102) + mcr_sb(dst, 49, 108) + mcr_sb(dst, 50, 111) + mcr_sb(dst, 51, 97) in
  let z13 = mcr_sb(dst, 52, 100) + mcr_sb(dst, 53, 46) + mcr_sb(dst, 54, 112) + mcr_sb(dst, 55, 121) in
  let zend = mcr_sb(dst, 56, 0) in
  56 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc/myvpn-source-vault-offload.json' path into dst.
effect(mmap) fn msv_def_state(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 112) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 115) + mcr_sb(dst, 34, 111) + mcr_sb(dst, 35, 117) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 99) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 45) in
  let z10 = mcr_sb(dst, 40, 118) + mcr_sb(dst, 41, 97) + mcr_sb(dst, 42, 117) + mcr_sb(dst, 43, 108) in
  let z11 = mcr_sb(dst, 44, 116) + mcr_sb(dst, 45, 45) + mcr_sb(dst, 46, 111) + mcr_sb(dst, 47, 102) in
  let z12 = mcr_sb(dst, 48, 102) + mcr_sb(dst, 49, 108) + mcr_sb(dst, 50, 111) + mcr_sb(dst, 51, 97) in
  let z13 = mcr_sb(dst, 52, 100) + mcr_sb(dst, 53, 46) + mcr_sb(dst, 54, 106) + mcr_sb(dst, 55, 115) in
  let z14 = mcr_sb(dst, 56, 111) + mcr_sb(dst, 57, 110) in
  let zend = mcr_sb(dst, 58, 0) in
  58 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + zend) & 0);

/// Writes default '/var/lib/server-storage-gc/myvpn-source-vault' path into dst.
effect(mmap) fn msv_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 118) + mcr_sb(dst, 2, 97) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 105) + mcr_sb(dst, 7, 98) in
  let z2 = mcr_sb(dst, 8, 47) + mcr_sb(dst, 9, 115) + mcr_sb(dst, 10, 101) + mcr_sb(dst, 11, 114) in
  let z3 = mcr_sb(dst, 12, 118) + mcr_sb(dst, 13, 101) + mcr_sb(dst, 14, 114) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 116) + mcr_sb(dst, 18, 111) + mcr_sb(dst, 19, 114) in
  let z5 = mcr_sb(dst, 20, 97) + mcr_sb(dst, 21, 103) + mcr_sb(dst, 22, 101) + mcr_sb(dst, 23, 45) in
  let z6 = mcr_sb(dst, 24, 103) + mcr_sb(dst, 25, 99) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 121) + mcr_sb(dst, 29, 118) + mcr_sb(dst, 30, 112) + mcr_sb(dst, 31, 110) in
  let z8 = mcr_sb(dst, 32, 45) + mcr_sb(dst, 33, 115) + mcr_sb(dst, 34, 111) + mcr_sb(dst, 35, 117) in
  let z9 = mcr_sb(dst, 36, 114) + mcr_sb(dst, 37, 99) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 45) in
  let z10 = mcr_sb(dst, 40, 118) + mcr_sb(dst, 41, 97) + mcr_sb(dst, 42, 117) + mcr_sb(dst, 43, 108) in
  let z11 = mcr_sb(dst, 44, 116) in
  let zend = mcr_sb(dst, 45, 0) in
  45 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + zend) & 0);

/// Pure decision helper for --myvpn-source-vault-preflight (returns 1 iff all 4 inputs are valid).
fn msv_all_ok(bscr: int, bpol: int, bst: int, dok: int) -> int =
  (bscr > 0 && bpol > 0 && bst > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --myvpn-source-vault-preflight decision rules.
effect(fs_rw, exit_group) fn msv_selftest() -> int =
  let c0 = msv_all_ok(13750, 22657, 145, 1) == 1 ? 1 : 0 in
  let c1 = msv_all_ok(0, 22657, 145, 1) == 0 ? 1 : 0 in
  let c2 = msv_all_ok(13750, 0, 145, 1) == 0 ? 1 : 0 in
  let c3 = msv_all_ok(13750, 22657, 0, 1) == 0 ? 1 : 0 in
  let c4 = msv_all_ok(13750, 22657, 145, 0) == 0 ? 1 : 0 in
  let c5 = msv_all_ok(0 - 1, 22657, 145, 1) == 0 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "MSV_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "MSV_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --myvpn-source-vault-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..56]=has_* [64..88]=idx_*.
effect(fs_rw, mmap) fn msv_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        wsp_is_state_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 56, 1) + buf_set_u64(st, 88, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --myvpn-source-vault-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn msv_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) | buf_set_u64(st, 56, 0) in
    let up = iterate(msv_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? msv_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let p3 = mem + 4096 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? msv_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? sst_def_policy(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? msv_def_state(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let u3 = buf_u64(st, 56) == 0 ? msv_def_dir(p3) : wc_argv_copy(buf_u64(st, 88), p3) in
        let dfd = sys_openat(0 - 100, p3 + (u3 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 56) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bp = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let bst = wsp_stat_reg(p2 + (u2 & 0), sbuf, 1) in
          let ok = msv_all_ok(bs, bp, bst, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " policy_bytes=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " state_bytes=", 13) + (w3 & 0) in
          let w5 = dep_write_uint(bst >= 0 ? bst : 0, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, " state_dir_ok=", 14) + (w5 & 0) in
          let w7 = dep_write_uint(dok, ftmp) + (w6 & 0) in
          let w8 = sys_write(1, "\n", 1) + (w7 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w8 & 0))
        )
      )
    )
  );




// === --mailbox-longterm-backup-preflight (read-only zero-libc preflight for server-storage-gc-mailbox-longterm-backup.service) ===
/// Checks whether argv[idx] equals '--mailbox-longterm-backup-preflight'.
effect(mmap) fn mlb_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 109 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 105 && (buf_byte(p, 5) & 255) == 108 && (buf_byte(p, 6) & 255) == 98 && (buf_byte(p, 7) & 255) == 111 && (buf_byte(p, 8) & 255) == 120 && (buf_byte(p, 9) & 255) == 45 && (buf_byte(p, 10) & 255) == 108 && (buf_byte(p, 11) & 255) == 111 && (buf_byte(p, 12) & 255) == 110 && (buf_byte(p, 13) & 255) == 103 && (buf_byte(p, 14) & 255) == 116 && (buf_byte(p, 15) & 255) == 101 && (buf_byte(p, 16) & 255) == 114 && (buf_byte(p, 17) & 255) == 109 && (buf_byte(p, 18) & 255) == 45 && (buf_byte(p, 19) & 255) == 98 && (buf_byte(p, 20) & 255) == 97 && (buf_byte(p, 21) & 255) == 99 && (buf_byte(p, 22) & 255) == 107 && (buf_byte(p, 23) & 255) == 117 && (buf_byte(p, 24) & 255) == 112 && (buf_byte(p, 25) & 255) == 45 && (buf_byte(p, 26) & 255) == 112 && (buf_byte(p, 27) & 255) == 114 && (buf_byte(p, 28) & 255) == 101 && (buf_byte(p, 29) & 255) == 102 && (buf_byte(p, 30) & 255) == 108 && (buf_byte(p, 31) & 255) == 105 && (buf_byte(p, 32) & 255) == 103 && (buf_byte(p, 33) & 255) == 104 && (buf_byte(p, 34) & 255) == 116 && (buf_byte(p, 35) & 255) == 0) ? 1 : 0;

/// Writes default mlb_def_script path into dst buffer and returns byte length.
effect(mmap) fn mlb_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 115) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 114) in
  let z2 = mcr_sb(dst, 8, 118) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 114) + mcr_sb(dst, 11, 45) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 116) + mcr_sb(dst, 14, 111) + mcr_sb(dst, 15, 114) in
  let z4 = mcr_sb(dst, 16, 97) + mcr_sb(dst, 17, 103) + mcr_sb(dst, 18, 101) + mcr_sb(dst, 19, 45) in
  let z5 = mcr_sb(dst, 20, 103) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 47) + mcr_sb(dst, 23, 98) in
  let z6 = mcr_sb(dst, 24, 105) + mcr_sb(dst, 25, 110) + mcr_sb(dst, 26, 47) + mcr_sb(dst, 27, 109) in
  let z7 = mcr_sb(dst, 28, 97) + mcr_sb(dst, 29, 105) + mcr_sb(dst, 30, 108) + mcr_sb(dst, 31, 98) in
  let z8 = mcr_sb(dst, 32, 111) + mcr_sb(dst, 33, 120) + mcr_sb(dst, 34, 45) + mcr_sb(dst, 35, 108) in
  let z9 = mcr_sb(dst, 36, 111) + mcr_sb(dst, 37, 110) + mcr_sb(dst, 38, 103) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 101) + mcr_sb(dst, 41, 114) + mcr_sb(dst, 42, 109) + mcr_sb(dst, 43, 45) in
  let z11 = mcr_sb(dst, 44, 98) + mcr_sb(dst, 45, 97) + mcr_sb(dst, 46, 99) + mcr_sb(dst, 47, 107) in
  let z12 = mcr_sb(dst, 48, 117) + mcr_sb(dst, 49, 112) + mcr_sb(dst, 50, 46) + mcr_sb(dst, 51, 115) in
  let z13 = mcr_sb(dst, 52, 104) in
  let zend = mcr_sb(dst, 53, 0) in
  53 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Pure decision helper for --mailbox-longterm-backup-preflight (returns 1 iff script, policy, and state dir are valid).
fn mlb_all_ok(bscr: int, bpol: int, dok: int) -> int =
  (bscr > 0 && bpol > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --mailbox-longterm-backup-preflight decision rules.
effect(fs_rw, exit_group) fn mlb_selftest() -> int =
  let c0 = mlb_all_ok(3760, 22657, 1) == 1 ? 1 : 0 in
  let c1 = mlb_all_ok(0, 22657, 1) == 0 ? 1 : 0 in
  let c2 = mlb_all_ok(3760, 0, 1) == 0 ? 1 : 0 in
  let c3 = mlb_all_ok(3760, 22657, 0) == 0 ? 1 : 0 in
  let c4 = mlb_all_ok(0 - 1, 22657, 1) == 0 ? 1 : 0 in
  let c5 = mlb_all_ok(1, 1, 1) == 1 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "MLB_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "MLB_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --mailbox-longterm-backup-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32..48]=has_* [64..80]=idx_*.
effect(fs_rw, mmap) fn mlb_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_policy_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 48, 1) + buf_set_u64(st, 80, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --mailbox-longterm-backup-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn mlb_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) | buf_set_u64(st, 48, 0) in
    let up = iterate(mlb_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? mlb_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let p2 = mem + 3072 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? mlb_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? sst_def_policy(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let u2 = buf_u64(st, 48) == 0 ? sst_def_dir(p2) : wc_argv_copy(buf_u64(st, 80), p2) in
        let dfd = sys_openat(0 - 100, p2 + (u2 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 48) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let bp = wsp_stat_reg(p1 + (u1 & 0), sbuf, 1) in
          let ok = mlb_all_ok(bs, bp, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " policy_bytes=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(bp >= 0 ? bp : 0, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, " state_dir_ok=", 14) + (w3 & 0) in
          let w5 = dep_write_uint(dok, ftmp) + (w4 & 0) in
          let w6 = sys_write(1, "\n", 1) + (w5 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w6 & 0))
        )
      )
    )
  );




// === --mexc-browser-park-preflight (read-only zero-libc preflight for mexc-browser-idle-park.service) ===
/// Checks whether argv[idx] equals '--mexc-browser-park-preflight'.
effect(mmap) fn mbp_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 109 && (buf_byte(p, 3) & 255) == 101 && (buf_byte(p, 4) & 255) == 120 && (buf_byte(p, 5) & 255) == 99 && (buf_byte(p, 6) & 255) == 45 && (buf_byte(p, 7) & 255) == 98 && (buf_byte(p, 8) & 255) == 114 && (buf_byte(p, 9) & 255) == 111 && (buf_byte(p, 10) & 255) == 119 && (buf_byte(p, 11) & 255) == 115 && (buf_byte(p, 12) & 255) == 101 && (buf_byte(p, 13) & 255) == 114 && (buf_byte(p, 14) & 255) == 45 && (buf_byte(p, 15) & 255) == 112 && (buf_byte(p, 16) & 255) == 97 && (buf_byte(p, 17) & 255) == 114 && (buf_byte(p, 18) & 255) == 107 && (buf_byte(p, 19) & 255) == 45 && (buf_byte(p, 20) & 255) == 112 && (buf_byte(p, 21) & 255) == 114 && (buf_byte(p, 22) & 255) == 101 && (buf_byte(p, 23) & 255) == 102 && (buf_byte(p, 24) & 255) == 108 && (buf_byte(p, 25) & 255) == 105 && (buf_byte(p, 26) & 255) == 103 && (buf_byte(p, 27) & 255) == 104 && (buf_byte(p, 28) & 255) == 116 && (buf_byte(p, 29) & 255) == 0) ? 1 : 0;

/// Writes default mbp_def_script path into dst buffer and returns byte length.
effect(mmap) fn mbp_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 115) + mcr_sb(dst, 2, 114) + mcr_sb(dst, 3, 118) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 112) + mcr_sb(dst, 6, 114) + mcr_sb(dst, 7, 111) in
  let z2 = mcr_sb(dst, 8, 106) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 99) + mcr_sb(dst, 11, 116) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 47) + mcr_sb(dst, 14, 109) + mcr_sb(dst, 15, 101) in
  let z4 = mcr_sb(dst, 16, 120) + mcr_sb(dst, 17, 99) + mcr_sb(dst, 18, 47) + mcr_sb(dst, 19, 116) in
  let z5 = mcr_sb(dst, 20, 111) + mcr_sb(dst, 21, 111) + mcr_sb(dst, 22, 108) + mcr_sb(dst, 23, 115) in
  let z6 = mcr_sb(dst, 24, 47) + mcr_sb(dst, 25, 98) + mcr_sb(dst, 26, 114) + mcr_sb(dst, 27, 111) in
  let z7 = mcr_sb(dst, 28, 119) + mcr_sb(dst, 29, 115) + mcr_sb(dst, 30, 101) + mcr_sb(dst, 31, 114) in
  let z8 = mcr_sb(dst, 32, 95) + mcr_sb(dst, 33, 105) + mcr_sb(dst, 34, 100) + mcr_sb(dst, 35, 108) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 95) + mcr_sb(dst, 38, 112) + mcr_sb(dst, 39, 97) in
  let z10 = mcr_sb(dst, 40, 114) + mcr_sb(dst, 41, 107) + mcr_sb(dst, 42, 46) + mcr_sb(dst, 43, 112) in
  let z11 = mcr_sb(dst, 44, 121) in
  let zend = mcr_sb(dst, 45, 0) in
  45 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + zend) & 0);

/// Writes default mbp_def_dir path into dst buffer and returns byte length.
effect(mmap) fn mbp_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 115) + mcr_sb(dst, 2, 114) + mcr_sb(dst, 3, 118) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 112) + mcr_sb(dst, 6, 114) + mcr_sb(dst, 7, 111) in
  let z2 = mcr_sb(dst, 8, 106) + mcr_sb(dst, 9, 101) + mcr_sb(dst, 10, 99) + mcr_sb(dst, 11, 116) in
  let z3 = mcr_sb(dst, 12, 115) + mcr_sb(dst, 13, 47) + mcr_sb(dst, 14, 109) + mcr_sb(dst, 15, 101) in
  let z4 = mcr_sb(dst, 16, 120) + mcr_sb(dst, 17, 99) + mcr_sb(dst, 18, 47) + mcr_sb(dst, 19, 116) in
  let z5 = mcr_sb(dst, 20, 111) + mcr_sb(dst, 21, 111) + mcr_sb(dst, 22, 108) + mcr_sb(dst, 23, 115) in
  let zend = mcr_sb(dst, 24, 0) in
  24 + ((z0 + z1 + z2 + z3 + z4 + z5 + zend) & 0);

/// Pure decision helper for --mexc-browser-park-preflight (returns 1 iff script and tools dir are valid).
fn mbp_all_ok(bscr: int, dok: int) -> int =
  (bscr > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --mexc-browser-park-preflight decision rules.
effect(fs_rw, exit_group) fn mbp_selftest() -> int =
  let c0 = mbp_all_ok(21205, 1) == 1 ? 1 : 0 in
  let c1 = mbp_all_ok(0, 1) == 0 ? 1 : 0 in
  let c2 = mbp_all_ok(21205, 0) == 0 ? 1 : 0 in
  let c3 = mbp_all_ok(0 - 1, 1) == 0 ? 1 : 0 in
  let c4 = mbp_all_ok(0, 0) == 0 ? 1 : 0 in
  let c5 = mbp_all_ok(1, 1) == 1 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "MBP_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "MBP_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --mexc-browser-park-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32]=has_script [40]=has_dir [64]=idx_script [72]=idx_dir.
effect(fs_rw, mmap) fn mbp_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --mexc-browser-park-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn mbp_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) in
    let up = iterate(mbp_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? mbp_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? mbp_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? mbp_def_dir(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let dfd = sys_openat(0 - 100, p1 + (u1 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 40) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let ok = mbp_all_ok(bs, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " tools_dir_ok=", 14) + (w1 & 0) in
          let w3 = dep_write_uint(dok, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, "\n", 1) + (w3 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w4 & 0))
        )
      )
    )
  );




// === --mail-gh-sync-preflight (read-only zero-libc preflight for globalsystem-mail-github-sync.service) ===
/// Checks whether argv[idx] equals '--mail-gh-sync-preflight'.
effect(mmap) fn mgs_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 109 && (buf_byte(p, 3) & 255) == 97 && (buf_byte(p, 4) & 255) == 105 && (buf_byte(p, 5) & 255) == 108 && (buf_byte(p, 6) & 255) == 45 && (buf_byte(p, 7) & 255) == 103 && (buf_byte(p, 8) & 255) == 104 && (buf_byte(p, 9) & 255) == 45 && (buf_byte(p, 10) & 255) == 115 && (buf_byte(p, 11) & 255) == 121 && (buf_byte(p, 12) & 255) == 110 && (buf_byte(p, 13) & 255) == 99 && (buf_byte(p, 14) & 255) == 45 && (buf_byte(p, 15) & 255) == 112 && (buf_byte(p, 16) & 255) == 114 && (buf_byte(p, 17) & 255) == 101 && (buf_byte(p, 18) & 255) == 102 && (buf_byte(p, 19) & 255) == 108 && (buf_byte(p, 20) & 255) == 105 && (buf_byte(p, 21) & 255) == 103 && (buf_byte(p, 22) & 255) == 104 && (buf_byte(p, 23) & 255) == 116 && (buf_byte(p, 24) & 255) == 0) ? 1 : 0;

/// Writes default mgs_def_script path into dst buffer and returns byte length.
effect(mmap) fn mgs_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 103) + mcr_sb(dst, 6, 108) + mcr_sb(dst, 7, 111) in
  let z2 = mcr_sb(dst, 8, 98) + mcr_sb(dst, 9, 97) + mcr_sb(dst, 10, 108) + mcr_sb(dst, 11, 115) in
  let z3 = mcr_sb(dst, 12, 121) + mcr_sb(dst, 13, 115) + mcr_sb(dst, 14, 116) + mcr_sb(dst, 15, 101) in
  let z4 = mcr_sb(dst, 16, 109) + mcr_sb(dst, 17, 45) + mcr_sb(dst, 18, 109) + mcr_sb(dst, 19, 97) in
  let z5 = mcr_sb(dst, 20, 105) + mcr_sb(dst, 21, 108) + mcr_sb(dst, 22, 45) + mcr_sb(dst, 23, 112) in
  let z6 = mcr_sb(dst, 24, 108) + mcr_sb(dst, 25, 97) + mcr_sb(dst, 26, 116) + mcr_sb(dst, 27, 102) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 109) + mcr_sb(dst, 31, 47) in
  let z8 = mcr_sb(dst, 32, 99) + mcr_sb(dst, 33, 117) + mcr_sb(dst, 34, 114) + mcr_sb(dst, 35, 114) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 110) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 47) in
  let z10 = mcr_sb(dst, 40, 98) + mcr_sb(dst, 41, 105) + mcr_sb(dst, 42, 110) + mcr_sb(dst, 43, 47) in
  let z11 = mcr_sb(dst, 44, 103) + mcr_sb(dst, 45, 105) + mcr_sb(dst, 46, 116) + mcr_sb(dst, 47, 45) in
  let z12 = mcr_sb(dst, 48, 115) + mcr_sb(dst, 49, 121) + mcr_sb(dst, 50, 110) + mcr_sb(dst, 51, 99) in
  let z13 = mcr_sb(dst, 52, 46) + mcr_sb(dst, 53, 115) + mcr_sb(dst, 54, 104) in
  let zend = mcr_sb(dst, 55, 0) in
  55 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Writes default mgs_def_dir path into dst buffer and returns byte length.
effect(mmap) fn mgs_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 103) + mcr_sb(dst, 6, 108) + mcr_sb(dst, 7, 111) in
  let z2 = mcr_sb(dst, 8, 98) + mcr_sb(dst, 9, 97) + mcr_sb(dst, 10, 108) + mcr_sb(dst, 11, 115) in
  let z3 = mcr_sb(dst, 12, 121) + mcr_sb(dst, 13, 115) + mcr_sb(dst, 14, 116) + mcr_sb(dst, 15, 101) in
  let z4 = mcr_sb(dst, 16, 109) + mcr_sb(dst, 17, 45) + mcr_sb(dst, 18, 109) + mcr_sb(dst, 19, 97) in
  let z5 = mcr_sb(dst, 20, 105) + mcr_sb(dst, 21, 108) + mcr_sb(dst, 22, 45) + mcr_sb(dst, 23, 112) in
  let z6 = mcr_sb(dst, 24, 108) + mcr_sb(dst, 25, 97) + mcr_sb(dst, 26, 116) + mcr_sb(dst, 27, 102) in
  let z7 = mcr_sb(dst, 28, 111) + mcr_sb(dst, 29, 114) + mcr_sb(dst, 30, 109) + mcr_sb(dst, 31, 47) in
  let z8 = mcr_sb(dst, 32, 99) + mcr_sb(dst, 33, 117) + mcr_sb(dst, 34, 114) + mcr_sb(dst, 35, 114) in
  let z9 = mcr_sb(dst, 36, 101) + mcr_sb(dst, 37, 110) + mcr_sb(dst, 38, 116) + mcr_sb(dst, 39, 47) in
  let z10 = mcr_sb(dst, 40, 98) + mcr_sb(dst, 41, 105) + mcr_sb(dst, 42, 110) in
  let zend = mcr_sb(dst, 43, 0) in
  43 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + zend) & 0);

/// Pure decision helper for --mail-gh-sync-preflight (returns 1 iff script and bin dir are valid).
fn mgs_all_ok(bscr: int, dok: int) -> int =
  (bscr > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --mail-gh-sync-preflight decision rules.
effect(fs_rw, exit_group) fn mgs_selftest() -> int =
  let c0 = mgs_all_ok(2857, 1) == 1 ? 1 : 0 in
  let c1 = mgs_all_ok(0, 1) == 0 ? 1 : 0 in
  let c2 = mgs_all_ok(2857, 0) == 0 ? 1 : 0 in
  let c3 = mgs_all_ok(0 - 1, 1) == 0 ? 1 : 0 in
  let c4 = mgs_all_ok(0, 0) == 0 ? 1 : 0 in
  let c5 = mgs_all_ok(1, 1) == 1 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "MGS_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "MGS_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --mail-gh-sync-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32]=has_script [40]=has_dir [64]=idx_script [72]=idx_dir.
effect(fs_rw, mmap) fn mgs_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --mail-gh-sync-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn mgs_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) in
    let up = iterate(mgs_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? mgs_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? mgs_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? mgs_def_dir(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let dfd = sys_openat(0 - 100, p1 + (u1 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 40) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let ok = mgs_all_ok(bs, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " bin_dir_ok=", 12) + (w1 & 0) in
          let w3 = dep_write_uint(dok, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, "\n", 1) + (w3 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w4 & 0))
        )
      )
    )
  );




// === --de3-config-sync-preflight (read-only zero-libc preflight for de3-config-sync.service) ===
/// Checks whether argv[idx] equals '--de3-config-sync-preflight'.
effect(mmap) fn dcs_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 100 && (buf_byte(p, 3) & 255) == 101 && (buf_byte(p, 4) & 255) == 51 && (buf_byte(p, 5) & 255) == 45 && (buf_byte(p, 6) & 255) == 99 && (buf_byte(p, 7) & 255) == 111 && (buf_byte(p, 8) & 255) == 110 && (buf_byte(p, 9) & 255) == 102 && (buf_byte(p, 10) & 255) == 105 && (buf_byte(p, 11) & 255) == 103 && (buf_byte(p, 12) & 255) == 45 && (buf_byte(p, 13) & 255) == 115 && (buf_byte(p, 14) & 255) == 121 && (buf_byte(p, 15) & 255) == 110 && (buf_byte(p, 16) & 255) == 99 && (buf_byte(p, 17) & 255) == 45 && (buf_byte(p, 18) & 255) == 112 && (buf_byte(p, 19) & 255) == 114 && (buf_byte(p, 20) & 255) == 101 && (buf_byte(p, 21) & 255) == 102 && (buf_byte(p, 22) & 255) == 108 && (buf_byte(p, 23) & 255) == 105 && (buf_byte(p, 24) & 255) == 103 && (buf_byte(p, 25) & 255) == 104 && (buf_byte(p, 26) & 255) == 116 && (buf_byte(p, 27) & 255) == 0) ? 1 : 0;

/// Writes default dcs_def_script path into dst buffer and returns byte length.
effect(mmap) fn dcs_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 100) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 51) in
  let z2 = mcr_sb(dst, 8, 45) + mcr_sb(dst, 9, 99) + mcr_sb(dst, 10, 111) + mcr_sb(dst, 11, 110) in
  let z3 = mcr_sb(dst, 12, 102) + mcr_sb(dst, 13, 105) + mcr_sb(dst, 14, 103) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 121) + mcr_sb(dst, 18, 110) + mcr_sb(dst, 19, 99) in
  let z5 = mcr_sb(dst, 20, 47) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 117) + mcr_sb(dst, 23, 114) in
  let z6 = mcr_sb(dst, 24, 114) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 110) + mcr_sb(dst, 27, 116) in
  let z7 = mcr_sb(dst, 28, 47) + mcr_sb(dst, 29, 115) + mcr_sb(dst, 30, 99) + mcr_sb(dst, 31, 114) in
  let z8 = mcr_sb(dst, 32, 105) + mcr_sb(dst, 33, 112) + mcr_sb(dst, 34, 116) + mcr_sb(dst, 35, 115) in
  let z9 = mcr_sb(dst, 36, 47) + mcr_sb(dst, 37, 100) + mcr_sb(dst, 38, 101) + mcr_sb(dst, 39, 51) in
  let z10 = mcr_sb(dst, 40, 45) + mcr_sb(dst, 41, 99) + mcr_sb(dst, 42, 111) + mcr_sb(dst, 43, 110) in
  let z11 = mcr_sb(dst, 44, 102) + mcr_sb(dst, 45, 105) + mcr_sb(dst, 46, 103) + mcr_sb(dst, 47, 45) in
  let z12 = mcr_sb(dst, 48, 115) + mcr_sb(dst, 49, 121) + mcr_sb(dst, 50, 110) + mcr_sb(dst, 51, 99) in
  let z13 = mcr_sb(dst, 52, 46) + mcr_sb(dst, 53, 115) + mcr_sb(dst, 54, 104) in
  let zend = mcr_sb(dst, 55, 0) in
  55 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Writes default dcs_def_dir path into dst buffer and returns byte length.
effect(mmap) fn dcs_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 111) + mcr_sb(dst, 2, 112) + mcr_sb(dst, 3, 116) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 100) + mcr_sb(dst, 6, 101) + mcr_sb(dst, 7, 51) in
  let z2 = mcr_sb(dst, 8, 45) + mcr_sb(dst, 9, 99) + mcr_sb(dst, 10, 111) + mcr_sb(dst, 11, 110) in
  let z3 = mcr_sb(dst, 12, 102) + mcr_sb(dst, 13, 105) + mcr_sb(dst, 14, 103) + mcr_sb(dst, 15, 45) in
  let z4 = mcr_sb(dst, 16, 115) + mcr_sb(dst, 17, 121) + mcr_sb(dst, 18, 110) + mcr_sb(dst, 19, 99) in
  let z5 = mcr_sb(dst, 20, 47) + mcr_sb(dst, 21, 99) + mcr_sb(dst, 22, 117) + mcr_sb(dst, 23, 114) in
  let z6 = mcr_sb(dst, 24, 114) + mcr_sb(dst, 25, 101) + mcr_sb(dst, 26, 110) + mcr_sb(dst, 27, 116) in
  let z7 = mcr_sb(dst, 28, 47) + mcr_sb(dst, 29, 115) + mcr_sb(dst, 30, 99) + mcr_sb(dst, 31, 114) in
  let z8 = mcr_sb(dst, 32, 105) + mcr_sb(dst, 33, 112) + mcr_sb(dst, 34, 116) + mcr_sb(dst, 35, 115) in
  let zend = mcr_sb(dst, 36, 0) in
  36 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + zend) & 0);

/// Pure decision helper for --de3-config-sync-preflight (returns 1 iff script and scripts dir are valid).
fn dcs_all_ok(bscr: int, dok: int) -> int =
  (bscr > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --de3-config-sync-preflight decision rules.
effect(fs_rw, exit_group) fn dcs_selftest() -> int =
  let c0 = dcs_all_ok(10046, 1) == 1 ? 1 : 0 in
  let c1 = dcs_all_ok(0, 1) == 0 ? 1 : 0 in
  let c2 = dcs_all_ok(10046, 0) == 0 ? 1 : 0 in
  let c3 = dcs_all_ok(0 - 1, 1) == 0 ? 1 : 0 in
  let c4 = dcs_all_ok(0, 0) == 0 ? 1 : 0 in
  let c5 = dcs_all_ok(1, 1) == 1 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "DCS_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "DCS_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --de3-config-sync-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32]=has_script [40]=has_dir [64]=idx_script [72]=idx_dir.
effect(fs_rw, mmap) fn dcs_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --de3-config-sync-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn dcs_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) in
    let up = iterate(dcs_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? dcs_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? dcs_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? dcs_def_dir(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let dfd = sys_openat(0 - 100, p1 + (u1 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 40) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let ok = dcs_all_ok(bs, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " scripts_dir_ok=", 16) + (w1 & 0) in
          let w3 = dep_write_uint(dok, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, "\n", 1) + (w3 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w4 & 0))
        )
      )
    )
  );




// === --ripa-links-sync-preflight (read-only zero-libc preflight for slteshka-ripa-counterparty-links-sync.service) ===
/// Checks whether argv[idx] equals '--ripa-links-sync-preflight'.
effect(mmap) fn rls_is_mode_flag(idx: int) -> int =
  let p = cli_argv_ptr(idx) in
  (p == 0) ? 0 : ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 && (buf_byte(p, 2) & 255) == 114 && (buf_byte(p, 3) & 255) == 105 && (buf_byte(p, 4) & 255) == 112 && (buf_byte(p, 5) & 255) == 97 && (buf_byte(p, 6) & 255) == 45 && (buf_byte(p, 7) & 255) == 108 && (buf_byte(p, 8) & 255) == 105 && (buf_byte(p, 9) & 255) == 110 && (buf_byte(p, 10) & 255) == 107 && (buf_byte(p, 11) & 255) == 115 && (buf_byte(p, 12) & 255) == 45 && (buf_byte(p, 13) & 255) == 115 && (buf_byte(p, 14) & 255) == 121 && (buf_byte(p, 15) & 255) == 110 && (buf_byte(p, 16) & 255) == 99 && (buf_byte(p, 17) & 255) == 45 && (buf_byte(p, 18) & 255) == 112 && (buf_byte(p, 19) & 255) == 114 && (buf_byte(p, 20) & 255) == 101 && (buf_byte(p, 21) & 255) == 102 && (buf_byte(p, 22) & 255) == 108 && (buf_byte(p, 23) & 255) == 105 && (buf_byte(p, 24) & 255) == 103 && (buf_byte(p, 25) & 255) == 104 && (buf_byte(p, 26) & 255) == 116 && (buf_byte(p, 27) & 255) == 0) ? 1 : 0;

/// Writes default rls_def_script path into dst buffer and returns byte length.
effect(mmap) fn rls_def_script(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 117) + mcr_sb(dst, 2, 115) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 99) in
  let z2 = mcr_sb(dst, 8, 97) + mcr_sb(dst, 9, 108) + mcr_sb(dst, 10, 47) + mcr_sb(dst, 11, 108) in
  let z3 = mcr_sb(dst, 12, 105) + mcr_sb(dst, 13, 98) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 120) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 99) + mcr_sb(dst, 18, 47) + mcr_sb(dst, 19, 115) in
  let z5 = mcr_sb(dst, 20, 121) + mcr_sb(dst, 21, 110) + mcr_sb(dst, 22, 99) + mcr_sb(dst, 23, 95) in
  let z6 = mcr_sb(dst, 24, 114) + mcr_sb(dst, 25, 105) + mcr_sb(dst, 26, 112) + mcr_sb(dst, 27, 97) in
  let z7 = mcr_sb(dst, 28, 95) + mcr_sb(dst, 29, 99) + mcr_sb(dst, 30, 111) + mcr_sb(dst, 31, 117) in
  let z8 = mcr_sb(dst, 32, 110) + mcr_sb(dst, 33, 116) + mcr_sb(dst, 34, 101) + mcr_sb(dst, 35, 114) in
  let z9 = mcr_sb(dst, 36, 112) + mcr_sb(dst, 37, 97) + mcr_sb(dst, 38, 114) + mcr_sb(dst, 39, 116) in
  let z10 = mcr_sb(dst, 40, 121) + mcr_sb(dst, 41, 95) + mcr_sb(dst, 42, 100) + mcr_sb(dst, 43, 114) in
  let z11 = mcr_sb(dst, 44, 105) + mcr_sb(dst, 45, 118) + mcr_sb(dst, 46, 101) + mcr_sb(dst, 47, 95) in
  let z12 = mcr_sb(dst, 48, 108) + mcr_sb(dst, 49, 105) + mcr_sb(dst, 50, 110) + mcr_sb(dst, 51, 107) in
  let z13 = mcr_sb(dst, 52, 115) + mcr_sb(dst, 53, 46) + mcr_sb(dst, 54, 112) + mcr_sb(dst, 55, 121) in
  let zend = mcr_sb(dst, 56, 0) in
  56 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + zend) & 0);

/// Writes default rls_def_dir path into dst buffer and returns byte length.
effect(mmap) fn rls_def_dir(dst: int) -> int =
  let z0 = mcr_sb(dst, 0, 47) + mcr_sb(dst, 1, 117) + mcr_sb(dst, 2, 115) + mcr_sb(dst, 3, 114) in
  let z1 = mcr_sb(dst, 4, 47) + mcr_sb(dst, 5, 108) + mcr_sb(dst, 6, 111) + mcr_sb(dst, 7, 99) in
  let z2 = mcr_sb(dst, 8, 97) + mcr_sb(dst, 9, 108) + mcr_sb(dst, 10, 47) + mcr_sb(dst, 11, 108) in
  let z3 = mcr_sb(dst, 12, 105) + mcr_sb(dst, 13, 98) + mcr_sb(dst, 14, 101) + mcr_sb(dst, 15, 120) in
  let z4 = mcr_sb(dst, 16, 101) + mcr_sb(dst, 17, 99) in
  let zend = mcr_sb(dst, 18, 0) in
  18 + ((z0 + z1 + z2 + z3 + z4 + zend) & 0);

/// Pure decision helper for --ripa-links-sync-preflight (returns 1 iff script and libexec dir are valid).
fn rls_all_ok(bscr: int, dok: int) -> int =
  (bscr > 0 && dok == 1) ? 1 : 0;

/// Runs 6 deterministic assertions covering --ripa-links-sync-preflight decision rules.
effect(fs_rw, exit_group) fn rls_selftest() -> int =
  let c0 = rls_all_ok(5857, 1) == 1 ? 1 : 0 in
  let c1 = rls_all_ok(0, 1) == 0 ? 1 : 0 in
  let c2 = rls_all_ok(5857, 0) == 0 ? 1 : 0 in
  let c3 = rls_all_ok(0 - 1, 1) == 0 ? 1 : 0 in
  let c4 = rls_all_ok(0, 0) == 0 ? 1 : 0 in
  let c5 = rls_all_ok(1, 1) == 1 ? 1 : 0 in
  let ok = (c0 + c1 + c2 + c3 + c4 + c5 == 6) ? 1 : 0 in
  ok == 1 ? (
    let w = sys_write(1, "RLS_SELFTEST=6/6\n", 17) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "RLS_SELFTEST=FAIL\n", 18) in
    sys_exit(2 + (w & 0))
  );

/// Parses --ripa-links-sync-preflight CLI flags into state buffer at mem+16384 (fail-closed err=64).
/// Layout: [0]=cur [8]=dry [16]=st [24]=err [32]=has_script [40]=has_dir [64]=idx_script [72]=idx_dir.
effect(fs_rw, mmap) fn rls_parse_step(acc: int, i: int, argc: int, mem: int) -> int =
  let st = mem + 16384 in
  let err = buf_u64(st, 24) in
  let cur = buf_u64(st, 0) in
  (err != 0 || cur >= argc) ? 0 : (
    wc_is_dry_run(cur) == 1 ? ((buf_set_u64(st, 8, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    egress_is_selftest_flag(cur) == 1 ? ((buf_set_u64(st, 16, 1) + buf_set_u64(st, 0, cur + 1)) & 0) :
    (cur + 1 >= argc) ? buf_set_u64(st, 24, 64) : (
      let rl = wc_argv_copy(cur + 1, mem) in
      wc_path_safe_abs(mem, rl) == 0 ? buf_set_u64(st, 24, 64) : (
        inv_is_script_flag(cur) == 1 ? ((buf_set_u64(st, 32, 1) + buf_set_u64(st, 64, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        sst_is_state_dir_flag(cur) == 1 ? ((buf_set_u64(st, 40, 1) + buf_set_u64(st, 72, cur + 1) + buf_set_u64(st, 0, cur + 2)) & 0) :
        buf_set_u64(st, 24, 64)
      )
    )
  );

/// Executes read-only zero-libc --ripa-links-sync-preflight on private 32 KiB mmap buffer.
effect(fs_rw, mmap, exit_group) fn rls_run_cli(argc: int) -> int =
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(2) : (
    let st = mem + 16384 in
    let z0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) | buf_set_u64(st, 16, 0) | buf_set_u64(st, 24, 0) in
    let z1 = buf_set_u64(st, 32, 0) | buf_set_u64(st, 40, 0) in
    let up = iterate(rls_parse_step, argc, 0, argc, mem + ((z0 + z1) & 0)) in
    buf_u64(st, 24 + (up & 0)) != 0 ? (let w = sys_write(2, "status=fail executed=false reason=invalid_args\n", 47) in sys_exit(64 + (w & 0))) : (
      buf_u64(st, 16) == 1 ? rls_selftest() : (
        let p0 = mem + 1024 in
        let p1 = mem + 2048 in
        let sbuf = mem + 8192 in
        let ftmp = mem + 9216 in
        let u0 = buf_u64(st, 32) == 0 ? rls_def_script(p0) : wc_argv_copy(buf_u64(st, 64), p0) in
        let u1 = buf_u64(st, 40) == 0 ? rls_def_dir(p1) : wc_argv_copy(buf_u64(st, 72), p1) in
        let dfd = sys_openat(0 - 100, p1 + (u1 & 0), 720896, 0) in
        let dok = dfd >= 0 ? (1 + (sys_close(dfd) & 0)) : 0 in
        (buf_u64(st, 40) == 1 && dok == 0) ? (let w = sys_write(2, "status=fail executed=false reason=invalid_state_dir\n", 52) in sys_exit(64 + (w & 0))) : (
          let bs = wsp_stat_reg(p0 + (u0 & 0), sbuf, 1) in
          let ok = rls_all_ok(bs, dok) in
          let w0 = ok == 1 ? sys_write(1, "status=ok executed=false script_bytes=", 38) : sys_write(1, "status=fail executed=false script_bytes=", 40) in
          let w1 = dep_write_uint(bs >= 0 ? bs : 0, ftmp) + (w0 & 0) in
          let w2 = sys_write(1, " libexec_dir_ok=", 16) + (w1 & 0) in
          let w3 = dep_write_uint(dok, ftmp) + (w2 & 0) in
          let w4 = sys_write(1, "\n", 1) + (w3 & 0) in
          sys_exit((ok == 1 ? 0 : 2) + (w4 & 0))
        )
      )
    )
  );


effect(fs_rw, mmap, fork, execve, wait4, exit_group) fn main() -> int =
  let argc = cli_argc() in
  (argc <= 1) ? run_selftest() :
  (egress_is_help_flag(1) == 1) ? (
    let o = sys_write(1, "usage: gs_egress_exec [--profile <ati-direct-first|gpb-ru-only|leasing-ru-only> [--direct-ok|--direct-down] [--proxy-ok|--proxy-down|--proxy-timeout] | --selftest | --help]\n", 173) in
    sys_exit(0 + (o & 0))
  ) :
  (egress_is_selftest_flag(1) == 1 && argc == 2) ? run_selftest() :
  (egress_is_profile_flag(1) == 1) ? run_profile_cli(argc) :
  (wc_is_wal_compact(1) == 1) ? wc_run_cli(argc) :
  (mcr_is_mode_flag(1) == 1) ? mcr_dispatch(argc) :
  (fsg_is_mode_flag(1) == 1) ? fsg_run_cli(argc) :
  (lgg_is_mode_flag(1) == 1) ? lgg_run_cli(argc) :
  (shg_is_mode_flag(1) == 1) ? shg_run_cli(argc) :
  (rsg_is_mode_flag(1) == 1) ? rsg_run_cli(argc) :
  (mtg_is_mode_flag(1) == 1) ? mtg_run_cli(argc) :
  (smg_is_mode_flag(1) == 1) ? smg_run_cli(argc) :
  (dep_is_mode_flag(1) == 1) ? dep_run_cli(argc) :
  (wsp_is_mode_flag(1) == 1) ? wsp_run_cli(argc) :
  (inv_is_mode_flag(1) == 1) ? inv_run_cli(argc) :
  (pdr_is_mode_flag(1) == 1) ? pdr_run_cli(argc) :
  (gwa_is_mode_flag(1) == 1) ? gwa_run_cli(argc) :
  (gwc_is_mode_flag(1) == 1) ? gwc_run_cli(argc) :
  (sst_is_mode_flag(1) == 1) ? sst_run_cli(argc) :
  (wgg_is_mode_flag(1) == 1) ? wgg_run_cli(argc) :
  (mgm_is_mode_flag(1) == 1) ? mgm_run_cli(argc) :
  (mcg_is_mode_flag(1) == 1) ? mcg_run_cli(argc) :
  (mdv_is_mode_flag(1) == 1) ? mdv_run_cli(argc) :
  (msv_is_mode_flag(1) == 1) ? msv_run_cli(argc) :
  (mlb_is_mode_flag(1) == 1) ? mlb_run_cli(argc) :
  (mbp_is_mode_flag(1) == 1) ? mbp_run_cli(argc) :
  (mgs_is_mode_flag(1) == 1) ? mgs_run_cli(argc) :
  (dcs_is_mode_flag(1) == 1) ? dcs_run_cli(argc) :
  (rls_is_mode_flag(1) == 1) ? rls_run_cli(argc) :
  emit_invalid();
