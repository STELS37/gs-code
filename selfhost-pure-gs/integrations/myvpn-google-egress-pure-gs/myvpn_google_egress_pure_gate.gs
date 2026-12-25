// Pure-GS Zero-Libc Policy Core for de2-netcup MyVPN Google Egress Router
// Mirrors deterministic contracts of /srv/projects/vpn/servers/de/google-egress-router.py
// Zero-libc Region ABI (stdin: i64 count=16 + 16 x i32 LE; stdout: 16 x i32 LE):
//   gs_driver_p3.elf --det-compile myvpn_google_egress_pure_gate.gs myvpn_google_egress_pure_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
//
// Invariants matched from google-egress-router.py:
//   FAIL_THRESHOLD = 2, QUARANTINE_SECONDS = 180, TRANSIENT_COOLDOWN = 30
//   HANDSHAKE_MAX_AGE = 300, TABLE_ID = 201, RULE_PRIORITY = 49
//   Hard curl_rc (TLS/cert): 51, 58, 60, 77, 83, 90, 91
//   Transient curl_rc: 6, 7, 28, 52, 55, 56
//
// Input words [0..15]:
//   [0]  now_ts
//   [1]  prev_exit_id (0=none, 1..5=provider, 99=warp)
//   [2]  prev_failures (>= 0)
//   [3]  cand_exit_id (1..5)
//   [4]  cand_expected_country (1..9)
//   [5]  cand_quarantine_until (>= 0)
//   [6]  cand_ns_country (0=UNKNOWN, 1..9)
//   [7]  cand_e2e_country (0=UNKNOWN, 1..9)
//   [8]  cand_http_packed (bit0=ns_ok, bit1=e2e_ok, bit2=google_204, bit3=gstatic_204, bit4=gemini_ok, bit5=play_ok, bit6=terms_ok)
//   [9]  cand_curl_rc (0=ok)
//   [10] cand_handshake_age_s (>= 0)
//   [11] policy_flags (bit0=strict_country_only, bit1=warp_direct_ok, bit2=warp_e2e_ok, bit3=warp_country_allowed, bit4=e2e_attempted, bit5=backup_available)
//   [12] table_id (must be 201)
//   [13] rule_priority (must be 49)
//   [14] cand_latency_ms (>= 0)
//   [15] reserved (must be 0)
//
// Output words [0..15]:
//   [0]  verdict (0=OK, 8101=invalid_input, 8102=strict_unavail, 8103=hard_identity_fail, 8104=handshake_stale, 8105=http_suite_fail, 8106=warp_unverified, 8107=table_or_rule_drift)
//   [1]  health_state (0=HEALTHY, 1=DEGRADED, 2=FALLBACK_WARP, 3=UNAVAILABLE)
//   [2]  next_active_exit_id (1..5, 99=warp, 0=none)
//   [3]  next_failures
//   [4]  cooldown_s (0, 30, 180)
//   [5]  next_quarantine_until
//   [6]  hard_identity_fail (0/1)
//   [7]  deactivate_now (0/1)
//   [8]  health_score (0..1000)
//   [9]  country_verdict (0=MATCH, 1=UNKNOWN, 2=MISMATCH_NS, 3=MISMATCH_E2E, 4=MISMATCH_BOTH)
//   [10] switched (0/1)
//   [11] skip_quarantined (0/1)
//   [12] fallback_kind (0=none, 1=verified_warp, 2=unavailable, 3=strict_country_unavailable)
//   [13] grace_kept (0/1)
//   [14] magic (20149)
//   [15] reserved (0)

fn eg_is_hard_curl(rc: int) -> int =
  rc == 51 || rc == 58 || rc == 60 || rc == 77 || rc == 83 || rc == 90 || rc == 91 ? 1 : 0;

fn eg_is_transient_curl(rc: int) -> int =
  rc == 6 || rc == 7 || rc == 28 || rc == 52 || rc == 55 || rc == 56 ? 1 : 0;

fn eg_valid_exit(eid: int) -> int =
  eid >= 1 && eid <= 5 ? 1 : 0;

fn eg_valid_prev_exit(eid: int) -> int =
  eid == 0 || eid == 99 || (eid >= 1 && eid <= 5) ? 1 : 0;

fn eg_country_verdict(exp: int, ns_c: int, e2e_c: int) -> int =
  let ns_bad = ns_c != 0 && ns_c != exp ? 1 : 0 in
  let e2e_bad = e2e_c != 0 && e2e_c != exp ? 1 : 0 in
  ns_bad == 1 && e2e_bad == 1 ? 4 :
  (ns_bad == 1 ? 2 :
  (e2e_bad == 1 ? 3 :
  (ns_c == exp && e2e_c == exp ? 0 : 1)));

fn eg_latency_penalty(lat_ms: int) -> int =
  lat_ms <= 100 ? 0 :
  (lat_ms >= 2100 ? 400 : (lat_ms - 100) / 5);

fn eg_handshake_penalty(age_s: int) -> int =
  age_s <= 60 ? 0 :
  (age_s >= 300 ? 240 : age_s - 60);

fn eg_health_score(all_ok: int, hard_fail: int, skip_q: int, age_s: int, lat_ms: int) -> int =
  all_ok == 0 || hard_fail == 1 || skip_q == 1 ? 0 :
  let raw = 1000 - eg_handshake_penalty(age_s) - eg_latency_penalty(lat_ms) in
  raw < 100 ? 100 : raw;

fn eg_cooldown_s(hard_fail: int, e2e_attempted: int, curl_rc: int) -> int =
  hard_fail == 1 ? 180 :
  (e2e_attempted == 1 || eg_is_transient_curl(curl_rc) == 1 ? 30 : 180);

fn myvpn_google_egress_eval(buf: ints) -> ints =
  let now_ts = ints_get(buf, 0, 0) in
  let prev_id = ints_get(buf, 1, 0) in
  let prev_fail = ints_get(buf, 2, 0) in
  let cand_id = ints_get(buf, 3, 0) in
  let exp_c = ints_get(buf, 4, 0) in
  let q_until = ints_get(buf, 5, 0) in
  let ns_c = ints_get(buf, 6, 0) in
  let e2e_c = ints_get(buf, 7, 0) in
  let http_p = ints_get(buf, 8, 0) in
  let curl_rc = ints_get(buf, 9, 0) in
  let age_s = ints_get(buf, 10, 0) in
  let flags = ints_get(buf, 11, 0) in
  let tbl_id = ints_get(buf, 12, 0) in
  let rule_prio = ints_get(buf, 13, 0) in
  let lat_ms = ints_get(buf, 14, 0) in
  let rsv = ints_get(buf, 15, 0) in
  let invalid_in =
    now_ts < 0 || prev_fail < 0 || q_until < 0 || age_s < 0 || lat_ms < 0 || rsv != 0 ||
    eg_valid_prev_exit(prev_id) == 0 || eg_valid_exit(cand_id) == 0 ||
    exp_c < 1 || exp_c > 9 || ns_c < 0 || ns_c > 9 || e2e_c < 0 || e2e_c > 9 ||
    curl_rc < 0 ? 1 : 0 in
  let drift = tbl_id != 201 || rule_prio != 49 ? 1 : 0 in
  let strict = flags & 1 in
  let warp_ok = ((flags >> 1) & 1) == 1 && ((flags >> 2) & 1) == 1 && ((flags >> 3) & 1) == 1 ? 1 : 0 in
  let e2e_att = (flags >> 4) & 1 in
  let has_backup = (flags >> 5) & 1 in
  let skip_q = invalid_in == 0 && drift == 0 && cand_id != prev_id && now_ts < q_until ? 1 : 0 in
  let http_ok = (http_p & 127) == 127 ? 1 : 0 in
  let c_verd = eg_country_verdict(exp_c, ns_c, e2e_c) in
  let country_bad = c_verd >= 2 ? 1 : 0 in
  let hard_curl = eg_is_hard_curl(curl_rc) in
  let hard_fail = invalid_in == 0 && drift == 0 && skip_q == 0 && (country_bad == 1 || hard_curl == 1) ? 1 : 0 in
  let age_stale = age_s > 300 ? 1 : 0 in
  let cand_ok = invalid_in == 0 && drift == 0 && skip_q == 0 && hard_fail == 0 && http_ok == 1 && c_verd == 0 && age_stale == 0 && curl_rc == 0 ? 1 : 0 in
  let is_prev = cand_id == prev_id ? 1 : 0 in
  let grace_kept = cand_ok == 0 && invalid_in == 0 && drift == 0 && skip_q == 0 && hard_fail == 0 && is_prev == 1 && (prev_fail + 1) < 2 ? 1 : 0 in
  let need_fb = cand_ok == 0 && grace_kept == 0 && invalid_in == 0 && drift == 0 && has_backup == 0 ? 1 : 0 in
  let warp_used = need_fb == 1 && warp_ok == 1 ? 1 : 0 in
  let unavail = need_fb == 1 && warp_ok == 0 ? 1 : 0 in
  let next_id =
    invalid_in == 1 || drift == 1 ? 0 :
    (cand_ok == 1 ? cand_id :
    (grace_kept == 1 ? prev_id :
    (warp_used == 1 ? 99 :
    (has_backup == 1 && hard_fail == 0 ? 0 : 0)))) in
  let health_st =
    invalid_in == 1 || drift == 1 ? 3 :
    (cand_ok == 1 ? 0 :
    (grace_kept == 1 ? 1 :
    (warp_used == 1 ? 2 : 3))) in
  let next_fail =
    invalid_in == 1 || drift == 1 ? prev_fail :
    (cand_ok == 1 || warp_used == 1 ? 0 :
    (is_prev == 1 ? prev_fail + 1 : prev_fail)) in
  let cd_s =
    invalid_in == 1 || drift == 1 || cand_ok == 1 || grace_kept == 1 || skip_q == 1 ? 0 :
    eg_cooldown_s(hard_fail, e2e_att, curl_rc) in
  let next_q = cd_s > 0 ? now_ts + cd_s : 0 in
  let deact =
    invalid_in == 1 || drift == 1 || hard_fail == 1 || unavail == 1 ? 1 : 0 in
  let fb_kind =
    warp_used == 1 ? 1 :
    (unavail == 1 ? (strict == 1 ? 3 : 2) : 0) in
  let score = eg_health_score(cand_ok, hard_fail, skip_q, age_s, lat_ms) in
  let verdict =
    invalid_in == 1 ? 8101 :
    (drift == 1 ? 8107 :
    (hard_fail == 1 ? 8103 :
    (cand_ok == 1 || grace_kept == 1 || warp_used == 1 ? 0 :
    (unavail == 1 && strict == 1 ? 8102 :
    (age_stale == 1 ? 8104 :
    (http_ok == 0 ? 8105 :
    (unavail == 1 ? 8106 : 0))))))) in
  let sw = prev_id != next_id ? 1 : 0 in
  let b0 = ints_set(buf, 0, verdict) in
  let b1 = ints_set(b0, 1, health_st) in
  let b2 = ints_set(b1, 2, next_id) in
  let b3 = ints_set(b2, 3, next_fail) in
  let b4 = ints_set(b3, 4, cd_s) in
  let b5 = ints_set(b4, 5, next_q) in
  let b6 = ints_set(b5, 6, hard_fail) in
  let b7 = ints_set(b6, 7, deact) in
  let b8 = ints_set(b7, 8, score) in
  let b9 = ints_set(b8, 9, c_verd) in
  let b10 = ints_set(b9, 10, sw) in
  let b11 = ints_set(b10, 11, skip_q) in
  let b12 = ints_set(b11, 12, fb_kind) in
  let b13 = ints_set(b12, 13, grace_kept) in
  let b14 = ints_set(b13, 14, 20149) in
  ints_set(b14, 15, 0);
