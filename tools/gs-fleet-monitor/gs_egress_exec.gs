// tools/gs-fleet-monitor/gs_egress_exec.gs
// Canonical pure-GS zero-libc egress profile validator & runner contract.
// Salt: 131221 (GS-CANON-EGRESS-EXEC-PROFILES-V1)
// Replaces manual paired systemd drop-ins (20-socks5-proxy.conf + 30-direct-egress.conf).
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
  e0 | e1 | e2 | e3 | e4 | e5 | e6 | e7 | e8 | e9 | e10 | e11 | e12 | e13 | z;

effect(fs_rw) fn main() -> int =
  let mask = egress_selftest(131221) in
  (mask != 0) ? (
    let e = sys_write(2, "GS_EGRESS_EXEC=SELFTEST_FAIL\n", 29) in
    sys_exit(2 + (e & 0))
  ) : (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-egress-exec\",\"salt\":131221,\"profiles\":3,\"assertions\":14,\"codes\":[\"direct_ok\",\"proxy_ok\",\"direct_fallback\",\"proxy_timeout\",\"ru_only_refused\"]}\n", 164) in
    sys_exit(0 + (o & 0))
  );
