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

effect(fs_rw) fn main() -> int =
  let argc = cli_argc() in
  (argc <= 1) ? run_selftest() :
  (egress_is_help_flag(1) == 1) ? (
    let o = sys_write(1, "usage: gs_egress_exec [--profile <ati-direct-first|gpb-ru-only|leasing-ru-only> [--direct-ok|--direct-down] [--proxy-ok|--proxy-down|--proxy-timeout] | --selftest | --help]\n", 173) in
    sys_exit(0 + (o & 0))
  ) :
  (egress_is_selftest_flag(1) == 1 && argc == 2) ? run_selftest() :
  (egress_is_profile_flag(1) == 1) ? run_profile_cli(argc) :
  emit_invalid();
