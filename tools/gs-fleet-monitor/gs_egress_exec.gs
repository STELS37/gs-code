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

effect(fs_rw, mmap, execve) fn main() -> int =
  let argc = cli_argc() in
  (argc <= 1) ? run_selftest() :
  (egress_is_help_flag(1) == 1) ? (
    let o = sys_write(1, "usage: gs_egress_exec [--profile <ati-direct-first|gpb-ru-only|leasing-ru-only> [--direct-ok|--direct-down] [--proxy-ok|--proxy-down|--proxy-timeout] | --selftest | --help]\n", 173) in
    sys_exit(0 + (o & 0))
  ) :
  (egress_is_selftest_flag(1) == 1 && argc == 2) ? run_selftest() :
  (egress_is_profile_flag(1) == 1) ? run_profile_cli(argc) :
  (wc_is_wal_compact(1) == 1) ? wc_run_cli(argc) :
  emit_invalid();
