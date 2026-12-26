fn sni_route_alert(match_kind:int, allow_default:int) -> int =
  // match_kind: 0=exact, 1=single_wildcard, 2=multi_wildcard_bad, 3=unmatched
  (match_kind == 0 || match_kind == 1) ? 0 :
  (match_kind == 3 ? (allow_default == 1 ? 0 : 112) : 112);

fn sni_route_http(match_kind:int, allow_default:int) -> int =
  sni_route_alert(match_kind, allow_default) == 0 ? 200 : 421;

// 189..195: NewSessionTicket issuance bounds
fn run_g11a(s:ints) -> ints =
  // 189: lifetime <= 604800 accepted
  let a0 = wr(s, 8132, (nst_lifetime_ok(0)==1 && nst_lifetime_ok(3600)==1 && nst_lifetime_ok(604800)==1) ? 1 : 0) in
  // 190: lifetime > 604800 or negative rejected
  let a1 = wr(a0, 8133, (nst_lifetime_ok(604801)==0 && nst_lifetime_ok(0 - 1)==0) ? 1 : 0) in
  // 191: non-zero ticket_age_add required
  let a2 = wr(a1, 8134, (nst_issue_ok(3600, 12345, 32, 1, 2)==1 && nst_issue_ok(3600, 0, 32, 1, 2)==0) ? 1 : 0) in
  // 192: empty or negative ticket length rejected
  let a3 = wr(a2, 8135, (nst_issue_ok(3600, 9, 0, 1, 2)==0 && nst_issue_ok(3600, 9, 0 - 4, 1, 2)==0 && nst_issue_ok(3600, 9, 1, 1, 2)==1) ? 1 : 0) in
  // 193: distinct sequential nonces accepted
  let a4 = wr(a3, 8136, (nst_issue_ok(604800, 77, 64, 100, 101)==1) ? 1 : 0) in
  // 194: duplicate nonce rejected
  let a5 = wr(a4, 8137, (nst_issue_ok(604800, 77, 64, 100, 100)==0) ? 1 : 0) in
  // 195: live hmac_to PSK derivation distinctness across sequential ticket nonces
  let a6 = wr(wr(a5, 6890, 100), 6891, 101) in
  let a7 = hmac_to(a6, 5280, 32, 6890, 1, 6900) in
  let a8 = hmac_to(a7, 5280, 32, 6891, 1, 6940) in
  let a9 = ct_eq_n_run(a8, 6900, 6940, 32, 6980) in
  not_dst(a9, 6980, 8138);

// 196..202: OCSP stapling status extension
fn run_g11b(s:ints) -> ints =
  // 196: good staple within nextUpdate accepted
  let b0 = wr(s, 8139, (ocsp_ok(1, 1, 0, 1000, 2000)==1 && ocsp_ok(1, 0, 0, 2000, 2000)==1) ? 1 : 0) in
  // 197: revoked (1) and unknown (2) rejected
  let b1 = wr(b0, 8140, (ocsp_ok(1, 0, 1, 1000, 2000)==0 && ocsp_ok(1, 0, 2, 1000, 2000)==0) ? 1 : 0) in
  // 198: stale nextUpdate fail-closed rejected
  let b2 = wr(b1, 8141, (ocsp_ok(1, 1, 0, 2001, 2000)==0 && ocsp_ok(1, 0, 0, 2001, 2000)==0) ? 1 : 0) in
  // 199: missing staple when must_staple=1 rejected
  let b3 = wr(b2, 8142, (ocsp_ok(0, 1, 0, 1000, 2000)==0) ? 1 : 0) in
  // 200: missing staple when must_staple=0 allowed
  let b4 = wr(b3, 8143, (ocsp_ok(0, 0, 0, 1000, 2000)==1) ? 1 : 0) in
  // 201: invalid OCSP status codes rejected
  let b5 = wr(b4, 8144, (ocsp_ok(1, 0, 3, 1000, 2000)==0 && ocsp_ok(1, 0, 0 - 1, 1000, 2000)==0) ? 1 : 0) in
  // 202: OCSP status to HTTP mapping
  wr(b5, 8145, (ocsp_http(ocsp_ok(1, 1, 0, 1000, 2000))==200 &&
                ocsp_http(ocsp_ok(1, 1, 1, 1000, 2000))==403 &&
                ocsp_http(ocsp_ok(0, 1, 0, 1000, 2000))==403 &&
                ocsp_http(ocsp_ok(1, 0, 0, 2001, 2000))==403) ? 1 : 0);

// 203..208: edge-proxy SNI virtual-host routing
fn run_g11c(s:ints) -> ints =
  // 203: exact SNI match -> alert 0, HTTP 200
  let c0 = wr(s, 8146, (sni_route_alert(0, 0)==0 && sni_route_http(0, 0)==200) ? 1 : 0) in
  // 204: single-label wildcard match -> alert 0, HTTP 200
  let c1 = wr(c0, 8147, (sni_route_alert(1, 0)==0 && sni_route_http(1, 0)==200) ? 1 : 0) in
  // 205: multi-label wildcard mismatch -> alert 112, HTTP 421
  let c2 = wr(c1, 8148, (sni_route_alert(2, 1)==112 && sni_route_http(2, 1)==421) ? 1 : 0) in
  // 206: unmatched SNI with allow_default=1 -> fallback 200
  let c3 = wr(c2, 8149, (sni_route_alert(3, 1)==0 && sni_route_http(3, 1)==200) ? 1 : 0) in
  // 207: unmatched SNI strict mode (allow_default=0) -> alert 112 unrecognized_name, HTTP 421
  let c4 = wr(c3, 8150, (sni_route_alert(3, 0)==112 && sni_route_http(3, 0)==421) ? 1 : 0) in
  // 208: live hmac_to vhost routing key distinctness across two SNI hosts
  let c5 = wr(wr(c4, 6990, 1), 6991, 2) in
  let c6 = hmac_to(c5, 5280, 32, 6990, 1, 7000) in
  let c7 = hmac_to(c6, 5280, 32, 6991, 1, 7040) in
  let c8 = ct_eq_n_run(c7, 7000, 7040, 32, 6981) in
  not_dst(c8, 6981, 8151);

// --- Phase 2.5m helpers: Finished transcript, EndOfEarlyData & edge-proxy conn limit ---

fn fin_appdata_alert(fin_seen:int) -> int =
  fin_seen == 1 ? 0 : 10; // 10 = unexpected_message

fn fin_dup_alert(already_complete:int) -> int =
  already_complete == 1 ? 10 : 0;

fn fin_verify_alert(match_ok:int) -> int =
  match_ok == 1 ? 0 : 51; // 51 = decrypt_error

fn eoed_alert(early_accepted:int, encrypted:int, cur_state:int) -> int =
  (early_accepted == 1 && encrypted == 1 && cur_state == 1) ? 0 : 10;

fn ep_conn_http(ip_rate:int, max_rate:int, active:int, max_conns:int) -> int =
  ip_rate > max_rate ? 429 :
  (active >= max_conns ? 503 : 200);

fn ep_conn_release(active:int) -> int =
  active > 0 ? (active - 1) : 0;

// 209..215: strict Finished verify_data transcript check
fn run_g12a(s:ints) -> ints =
  // 209: client vs server finished_key separation via live hmac_to
  let a0 = wr(wr(s, 7090, 99), 7091, 100) in
  let a1 = hmac_to(a0, 5280, 32, 7090, 1, 7100) in
  let a2 = hmac_to(a1, 5320, 32, 7090, 1, 7140) in
  let a3 = ct_eq_n_run(a2, 7100, 7140, 32, 7220) in
  let a4 = not_dst(a3, 7220, 8152) in
  // 210: exact client Finished verify_data match passes
  let a5 = hmac_to(a4, 5280, 32, 7090, 1, 7180) in
  let a6 = ct_eq_n_run(a5, 7100, 7180, 32, 7221) in
  let a7 = wr(a6, 8153, (rd(a6, 7221)==1 && fin_verify_alert(1)==0) ? 1 : 0) in
  // 211: 1-bit flip in Finished verify_data -> alert 51 (decrypt_error)
  let a8 = flip_bit_dst(a7, 7180, 7180) in
  let a9 = ct_eq_n_run(a8, 7100, 7180, 32, 7222) in
  let a10 = wr(a9, 8154, (rd(a9, 7222)==0 && fin_verify_alert(0)==51) ? 1 : 0) in
  // 212: cross-direction replay (server Finished as client Finished) -> alert 51
  let a11 = wr(a10, 8155, (rd(a10, 7220)==0 && fin_verify_alert(rd(a10, 7220))==51) ? 1 : 0) in
  // 213: missing Finished before AppData -> alert 10 (unexpected_message)
  let a12 = wr(a11, 8156, (fin_appdata_alert(0)==10) ? 1 : 0) in
  // 214: AppData after Finished accepted
  let a13 = wr(a12, 8157, (fin_appdata_alert(1)==0) ? 1 : 0) in
  // 215: duplicate Finished after handshake complete -> alert 10
  wr(a13, 8158, (fin_dup_alert(1)==10 && fin_dup_alert(0)==0) ? 1 : 0);

// 216..222: EndOfEarlyData state-machine transition
fn run_g12b(s:ints) -> ints =
  // 216: valid encrypted EndOfEarlyData in 0-RTT state (1 -> 2)
  let b0 = wr(s, 8159, (eoed_alert(1, 1, 1)==0) ? 1 : 0) in
  // 217: out-of-order before ServerHello (state 0) -> alert 10
  let b1 = wr(b0, 8160, (eoed_alert(1, 1, 0)==10) ? 1 : 0) in
  // 218: out-of-order after 1-RTT switch (state 2) -> alert 10
  let b2 = wr(b1, 8161, (eoed_alert(1, 1, 2)==10) ? 1 : 0) in
  // 219: rejected when 0-RTT was not accepted
  let b3 = wr(b2, 8162, (eoed_alert(0, 1, 1)==10) ? 1 : 0) in
  // 220: unencrypted EndOfEarlyData rejected
  let b4 = wr(b3, 8163, (eoed_alert(1, 0, 1)==10) ? 1 : 0) in
  // 221: duplicate EndOfEarlyData rejected
  let b5 = wr(b4, 8164, (eoed_alert(1, 1, 2)==10) ? 1 : 0) in
  // 222: live hmac_to key transition distinctness (0-RTT -> 1-RTT)
  let b6 = wr(wr(b5, 7230, 1), 7231, 2) in
  let b7 = hmac_to(b6, 5280, 32, 7230, 1, 7240) in
  let b8 = hmac_to(b7, 5280, 32, 7231, 1, 7280) in
  let b9 = ct_eq_n_run(b8, 7240, 7280, 32, 7223) in
  not_dst(b9, 7223, 8165);

// 223..228: edge-proxy per-IP rate-limit & concurrent-connection cap
fn run_g12c(s:ints) -> ints =
  // 223: normal request within rate & conn cap -> 200
  let c0 = wr(s, 8166, (ep_conn_http(10, 10, 99, 100)==200) ? 1 : 0) in
  // 224: per-IP rate exceeded -> 429
  let c1 = wr(c0, 8167, (ep_conn_http(11, 10, 5, 100)==429) ? 1 : 0) in
  // 225: concurrent connection cap reached -> 503
  let c2 = wr(c1, 8168, (ep_conn_http(5, 10, 100, 100)==503 && ep_conn_http(5, 10, 105, 100)==503) ? 1 : 0) in
  // 226: rate-limit (429) takes priority over conn-cap (503)
  let c3 = wr(c2, 8169, (ep_conn_http(20, 10, 100, 100)==429) ? 1 : 0) in
  // 227: clean release on close_notify decrements without underflow
  let c4 = wr(c3, 8170, (ep_conn_release(100)==99 && ep_conn_release(1)==0 && ep_conn_release(0)==0) ? 1 : 0) in
  // 228: post-release from cap allows next handshake -> 200
  let after = ep_conn_release(100) in
  wr(c4, 8171, (ep_conn_http(1, 10, after, 100)==200) ? 1 : 0);

// --- Phase 2.5n helpers: KeyUpdate §4.6.3, HRR §4.1.4 & edge-proxy graceful drain ---

fn ku_enum_alert(req:int) -> int =
  (req == 0 || req == 1) ? 0 : 47; // 47 = illegal_parameter

fn ku_peer_reply_needed(req:int) -> int =
  req == 1 ? 1 : 0;

fn ku_state_ok(hs_done:int, req:int, seq_after:int) -> int =
  hs_done != 1 ? 10 : // unexpected_message
  (ku_enum_alert(req) != 0 ? 47 :
   (seq_after == 0 ? 0 : 47));

fn hrr_second_alert(hrr_seen:int) -> int =
  hrr_seen == 0 ? 0 : 10; // 10 = unexpected_message

fn hrr_cookie_ext_alert(required:int, present:int, match_ok:int) -> int =
  required == 0 ? 0 : (present == 0 ? 109 : (match_ok == 1 ? 0 : 47));

fn ep_grace_http(mode:int, is_new_hs:int) -> int =
  // mode: 0=serving, 1=draining, 2=stopped
  mode == 0 ? 200 :
  (mode == 2 ? 503 : (is_new_hs == 1 ? 503 : 200));

fn ep_grace_conn_close(mode:int, is_new_hs:int) -> int =
  ep_grace_http(mode, is_new_hs) == 503 ? 1 : 0;

fn ep_next_drain_mode(cur_mode:int, active_conns:int) -> int =
  (cur_mode == 1 && active_conns == 0) ? 2 : cur_mode;

// 229..235: KeyUpdate RFC 8446 §4.6.3
fn run_g13a(s:ints) -> ints =
  // 229: update_not_requested (0) valid, no reply needed
  let a0 = wr(s, 8172, (ku_enum_alert(0)==0 && ku_peer_reply_needed(0)==0) ? 1 : 0) in
  // 230: update_requested (1) valid, reply required
  let a1 = wr(a0, 8173, (ku_enum_alert(1)==0 && ku_peer_reply_needed(1)==1) ? 1 : 0) in
  // 231: invalid enum -> alert 47 (illegal_parameter)
  let a2 = wr(a1, 8174, (ku_enum_alert(2)==47 && ku_enum_alert(255)==47 && ku_enum_alert(0 - 1)==47) ? 1 : 0) in
  // 232: live hmac_to traffic-key ratchet distinctness across epochs 0 -> 1 -> 2
  let a3 = wr(wr(wr(a2, 7310, 0), 7311, 1), 7312, 2) in
  let a4 = hmac_to(a3, 5280, 32, 7310, 1, 7320) in
  let a5 = hmac_to(a4, 5280, 32, 7311, 1, 7360) in
  let a6 = hmac_to(a5, 5280, 32, 7312, 1, 7400) in
  let a7 = ct_eq_n_run(a6, 7320, 7360, 32, 7440) in
  let a8 = ct_eq_n_run(a7, 7360, 7400, 32, 7441) in
  let a9 = wr(a8, 8175, (rd(a8, 7440)==0 && rd(a8, 7441)==0) ? 1 : 0) in
  // 233: monotonic sequence reset to 0 after epoch bump
  let a10 = wr(a9, 8176, (ku_state_ok(1, 0, 0)==0 && ku_state_ok(1, 1, 0)==0) ? 1 : 0) in
  // 234: non-zero seq_after rejected
  let a11 = wr(a10, 8177, (ku_state_ok(1, 0, 1)==47 && ku_state_ok(1, 1, 42)==47) ? 1 : 0) in
  // 235: KeyUpdate before handshake complete rejected (alert 10)
  wr(a11, 8178, (ku_state_ok(0, 0, 0)==10 && ku_state_ok(0, 1, 0)==10) ? 1 : 0);

// 236..242: HelloRetryRequest RFC 8446 §4.1.4
fn run_g13b(s:ints) -> ints =
  // 236: HRR special random sentinel detected
  let b0 = write_hrr_prefix(s, 7450, 17) in
  let b1 = wr(b0, 8179, (is_hrr_prefix(b0, 7450)==1) ? 1 : 0) in
  // 237: non-HRR random byte rejected
  let b2 = write_hrr_prefix(b1, 7460, 16) in
  let b3 = wr(b2, 8180, (is_hrr_prefix(b2, 7460)==0) ? 1 : 0) in
  // 238: missing required cookie -> alert 109 (missing_extension)
  let b4 = wr(b3, 8181, (hrr_cookie_ext_alert(1, 0, 0)==109 && hrr_cookie_ext_alert(0, 0, 0)==0) ? 1 : 0) in
  // 239: cookie echo mismatch -> alert 47
  let b5 = wr(b4, 8182, (hrr_cookie_ext_alert(1, 1, 0)==47 && hrr_cookie_ext_alert(1, 1, 1)==0) ? 1 : 0) in
  // 240: second HRR rejected -> alert 10 (unexpected_message)
  let b6 = wr(b5, 8183, (hrr_second_alert(0)==0 && hrr_second_alert(1)==10 && hrr_second_alert(2)==10) ? 1 : 0) in
  // 241: retry key_share group must change from initial offer
  let b7 = wr(b6, 8184, (hrr_key_share_change_ok(23, 29)==1 && hrr_key_share_change_ok(29, 29)==0) ? 1 : 0) in
  // 242: unsupported retry group rejected
  wr(b7, 8185, (hrr_key_share_change_ok(29, 255)==0 && key_share_group_ok(255)==0) ? 1 : 0);

// 243..248: edge-proxy graceful drain
fn run_g13c(s:ints) -> ints =
  // 243: draining rejects new handshakes with 503 + Connection: close
  let c0 = wr(s, 8186, (ep_grace_http(1, 1)==503 && ep_grace_conn_close(1, 1)==1) ? 1 : 0) in
  // 244: draining allows in-flight 1-RTT sessions (200, no close)
  let c1 = wr(c0, 8187, (ep_grace_http(1, 0)==200 && ep_grace_conn_close(1, 0)==0) ? 1 : 0) in
  // 245: serving accepts new handshakes (200)
  let c2 = wr(c1, 8188, (ep_grace_http(0, 1)==200 && ep_grace_conn_close(0, 1)==0) ? 1 : 0) in
  // 246: draining stays draining while active_conns > 0
  let c3 = wr(c2, 8189, (ep_next_drain_mode(1, 5)==1 && ep_next_drain_mode(1, 1)==1) ? 1 : 0) in
  // 247: draining transitions to stopped cleanly at active_conns == 0
  let c4 = wr(c3, 8190, (ep_next_drain_mode(1, 0)==2 && ep_next_drain_mode(0, 0)==0) ? 1 : 0) in
  // 248: stopped rejects all traffic with 503 + Connection: close
  wr(c4, 8191, (ep_grace_http(2, 1)==503 && ep_grace_http(2, 0)==503 && ep_grace_conn_close(2, 0)==1) ? 1 : 0);

// --- Phase 2.5o helpers: 0-RTT Ticket-Age Skew Window, Post-Handshake Auth & edge-proxy Keep-Alive ---

fn p25o_abs_diff(a:int, b:int) -> int =
  a >= b ? (a - b) : (b - a);

// Returns 0=accept 0-RTT, 1=reject & fallback to 1-RTT
fn p25o_zrtt_decision(seen_mask:int, ticket_bit:int, client_age_ms:int, server_age_ms:int, max_lifetime_ms:int, max_skew_ms:int) -> int =
  (client_age_ms < 0 || server_age_ms < 0 || max_lifetime_ms <= 0 || max_skew_ms < 0) ? 1 :
  ((client_age_ms > max_lifetime_ms || server_age_ms > max_lifetime_ms) ? 1 :
   (p25o_abs_diff(client_age_ms, server_age_ms) > max_skew_ms ? 1 :
    (((seen_mask & ticket_bit) != 0) ? 1 : 0)));

fn p25o_zrtt_next_seen(seen_mask:int, ticket_bit:int, client_age_ms:int, server_age_ms:int, max_lifetime_ms:int, max_skew_ms:int) -> int =
  p25o_zrtt_decision(seen_mask, ticket_bit, client_age_ms, server_age_ms, max_lifetime_ms, max_skew_ms) == 0 ? (seen_mask | ticket_bit) : seen_mask;

fn p25o_zrtt_fallback_1rtt(decision:int) -> int =
  decision == 1 ? 1 : 0;

// Post-Handshake Auth (RFC 8446 §4.6.2)
// Returns alert code: 0=ok, 10=unexpected_message, 47=illegal_parameter
fn p25o_pha_alert(hs_done:int, pending:int, req_len:int, resp_len:int, ctx_eq:int) -> int =
  (hs_done != 1 || pending != 1) ? 10 :
  ((req_len < 0 || resp_len < 0 || req_len != resp_len) ? 47 :
   ((req_len == 0) ? 0 : (ctx_eq == 1 ? 0 : 47)));

fn p25o_pha_next_pending(hs_done:int, pending:int, req_len:int, resp_len:int, ctx_eq:int) -> int =
  p25o_pha_alert(hs_done, pending, req_len, resp_len, ctx_eq) == 0 ? 0 : pending;

// edge-proxy keep-alive idle timeout & max-requests-per-conn recycling
// Returns 1 if Connection: close must be sent & clean close_notify triggered, else 0 (keep-alive)
fn p25o_ka_should_close(idle_ms:int, timeout_ms:int, reqs_done:int, max_reqs:int) -> int =
  (idle_ms < 0 || timeout_ms <= 0 || reqs_done < 0 || max_reqs <= 0) ? 1 :
  ((idle_ms >= timeout_ms || reqs_done >= max_reqs) ? 1 : 0);

fn p25o_ka_http_status(idle_ms:int, timeout_ms:int, reqs_done:int, max_reqs:int) -> int =
  (idle_ms < 0 || timeout_ms <= 0 || reqs_done < 0 || max_reqs <= 0) ? 400 :
  ((reqs_done > max_reqs) ? 429 : 200);

fn p25o_ka_close_notify(should_close:int) -> int =
  should_close == 1 ? 1 : 0;

// 249..255: 0-RTT anti-replay strike-register & obfuscated ticket-age skew window (|delta_age| <= 10s)
fn run_g14a(s:ints) -> ints =
  // 249: fresh ticket within skew window accepted (delta=500ms <= 10000ms)
  let a0 = wr(s, 8192, (p25o_zrtt_decision(0, 1, 5500, 5000, 604800000, 10000)==0 && p25o_zrtt_fallback_1rtt(0)==0) ? 1 : 0) in
  // 250: exact +/-10s boundary accepted
  let a1 = wr(a0, 8193, (p25o_zrtt_decision(0, 2, 20000, 10000, 604800000, 10000)==0 && p25o_zrtt_decision(0, 4, 10000, 20000, 604800000, 10000)==0) ? 1 : 0) in
  // 251: oversized skew (+/-10001ms) rejected + fallback to 1-RTT
  let d_hi = p25o_zrtt_decision(0, 1, 20001, 10000, 604800000, 10000) in
  let d_lo = p25o_zrtt_decision(0, 1, 10000, 20001, 604800000, 10000) in
  let a2 = wr(a1, 8194, (d_hi==1 && d_lo==1 && p25o_zrtt_fallback_1rtt(d_hi)==1) ? 1 : 0) in
  // 252: expired ticket (>7d lifetime) rejected + fallback to 1-RTT
  let d_exp = p25o_zrtt_decision(0, 1, 604800001, 604800000, 604800000, 10000) in
  let d_exp2 = p25o_zrtt_decision(0, 1, 604800000, 604800001, 604800000, 10000) in
  let a3 = wr(a2, 8195, (d_exp==1 && d_exp2==1 && p25o_zrtt_fallback_1rtt(d_exp)==1) ? 1 : 0) in
  // 253: strike-register replay rejected + fallback to 1-RTT
  let m1 = p25o_zrtt_next_seen(0, 8, 1200, 1000, 604800000, 10000) in
  let d_rep = p25o_zrtt_decision(m1, 8, 1200, 1000, 604800000, 10000) in
  let a4 = wr(a3, 8196, (m1==8 && d_rep==1 && p25o_zrtt_fallback_1rtt(d_rep)==1) ? 1 : 0) in
  // 254: distinct ticket bit still accepted after prior ticket registered
  let m2 = p25o_zrtt_next_seen(m1, 16, 2000, 2100, 604800000, 10000) in
  let a5 = wr(a4, 8197, (m2==24 && p25o_zrtt_decision(m2, 16, 2000, 2100, 604800000, 10000)==1) ? 1 : 0) in
  // 255: negative age / zero lifetime fail-closed + fallback to 1-RTT
  let d_neg = p25o_zrtt_decision(0, 1, 0 - 1, 0, 604800000, 10000) in
  let d_zl = p25o_zrtt_decision(0, 1, 100, 100, 0, 10000) in
  wr(a5, 8198, (d_neg==1 && d_zl==1 && p25o_zrtt_fallback_1rtt(d_neg)==1) ? 1 : 0);

// 256..262: Post-Handshake Authentication (CertificateRequest + certificate_request_context echo)
fn run_g14b(s:ints) -> ints =
  // Prepare 32-byte certificate_request_context at 7500 & echo at 7540
  let b0 = copy_n(s, 5280, 7500, 32) in
  let b1 = copy_n(b0, 5280, 7540, 32) in
  // 256: valid CertificateRequest context echo accepted & clears pending
  let b2 = ct_eq_n_run(b1, 7500, 7540, 32, 7620) in
  let b3 = wr(b2, 8199, (p25o_pha_alert(1, 1, 32, 32, rd(b2, 7620))==0 && p25o_pha_next_pending(1, 1, 32, 32, rd(b2, 7620))==0) ? 1 : 0) in
  // 257: unprompted Certificate (pending=0) -> alert 10 (unexpected_message)
  let b4 = wr(b3, 8200, (p25o_pha_alert(1, 0, 32, 32, 1)==10 && p25o_pha_alert(1, 0, 0, 0, 1)==10) ? 1 : 0) in
  // 258: 1-bit flip in certificate_request_context echo -> alert 47 (illegal_parameter)
  let b5 = flip_bit_dst(b4, 7540, 7540) in
  let b6 = ct_eq_n_run(b5, 7500, 7540, 32, 7621) in
  let b7 = wr(b6, 8201, (p25o_pha_alert(1, 1, 32, 32, rd(b6, 7621))==47 && p25o_pha_next_pending(1, 1, 32, 32, rd(b6, 7621))==1) ? 1 : 0) in
  // 259: context length mismatch -> alert 47
  let b8 = wr(b7, 8202, (p25o_pha_alert(1, 1, 32, 16, 1)==47 && p25o_pha_alert(1, 1, 16, 32, 1)==47 && p25o_pha_alert(1, 1, 8, 0, 1)==47) ? 1 : 0) in
  // 260: pre-1-RTT Certificate (hs_done=0) -> alert 10
  let b9 = wr(b8, 8203, (p25o_pha_alert(0, 1, 32, 32, 1)==10 && p25o_pha_alert(0, 0, 0, 0, 1)==10) ? 1 : 0) in
  // 261: live hmac_to transcript diverges on 1-bit context flip
  let b10 = hmac_to(b9, 5280, 32, 7500, 32, 7640) in
  let b11 = hmac_to(b10, 5280, 32, 7540, 32, 7680) in
  let b12 = ct_eq_n_run(b11, 7640, 7680, 32, 7622) in
  let b13 = not_dst(b12, 7622, 8204) in
  // 262: duplicate Certificate after pending cleared -> alert 10
  let p_after = p25o_pha_next_pending(1, 1, 32, 32, 1) in
  wr(b13, 8205, (p_after==0 && p25o_pha_alert(1, p_after, 32, 32, 1)==10) ? 1 : 0);

// 263..268: edge-proxy keep-alive idle timeout & max-requests-per-conn recycling
fn run_g14c(s:ints) -> ints =
  // 263: within idle timeout & request limit -> keep-alive (no Connection: close, no close_notify)
  let c0 = wr(s, 8206, (p25o_ka_should_close(5000, 30000, 2, 10)==0 && p25o_ka_http_status(5000, 30000, 2, 10)==200 && p25o_ka_close_notify(0)==0) ? 1 : 0) in
  // 264: idle timeout boundary (>= timeout_ms) -> Connection: close + clean close_notify
  let c1 = wr(c0, 8207, (p25o_ka_should_close(30000, 30000, 1, 10)==1 && p25o_ka_should_close(30001, 30000, 1, 10)==1 && p25o_ka_close_notify(1)==1) ? 1 : 0) in
  // 265: exact max_reqs boundary -> 200 with Connection: close + close_notify
  let c2 = wr(c1, 8208, (p25o_ka_should_close(100, 30000, 10, 10)==1 && p25o_ka_http_status(100, 30000, 10, 10)==200 && p25o_ka_close_notify(1)==1) ? 1 : 0) in
  // 266: over max_reqs -> Connection: close + 429 + close_notify
  let c3 = wr(c2, 8209, (p25o_ka_should_close(100, 30000, 11, 10)==1 && p25o_ka_http_status(100, 30000, 11, 10)==429 && p25o_ka_close_notify(1)==1) ? 1 : 0) in
  // 267: negative idle / zero timeout / zero max_reqs fail-closed
  let c4 = wr(c3, 8210, (p25o_ka_should_close(0 - 1, 30000, 1, 10)==1 && p25o_ka_http_status(0 - 1, 30000, 1, 10)==400 && p25o_ka_should_close(10, 0, 1, 10)==1 && p25o_ka_should_close(10, 30000, 1, 0)==1) ? 1 : 0) in
  // 268: sequential recycling progression across 1->2->3 (max_reqs=3)
  let r1 = p25o_ka_should_close(100, 30000, 1, 3) in
  let r2 = p25o_ka_should_close(200, 30000, 2, 3) in
  let r3 = p25o_ka_should_close(300, 30000, 3, 3) in
  wr(c4, 8211, (r1==0 && r2==0 && r3==1 && p25o_ka_close_notify(r3)==1) ? 1 : 0);

// --- Phase 2.5p helpers: ALPN RFC 7301, legacy_session_id_echo & max_early_data_size ---

fn p25p_alpn_alert(offered_mask:int, selected:int) -> int =
  // offered_mask: bit0=h2(1), bit1=http/1.1(2); selected: 1 or 2
  (selected != 1 && selected != 2) ? 120 :
  (((offered_mask & selected) == selected) ? 0 : 120);

fn p25p_alpn_http(offered_mask:int, selected:int) -> int =
  p25p_alpn_alert(offered_mask, selected) == 0 ? 200 : 421;

fn p25p_lsid_echo_alert(c_len:int, e_len:int, bytes_eq:int) -> int =
  (c_len < 0 || c_len > 32 || e_len < 0 || e_len > 32) ? 47 :
  ((c_len != e_len) ? 47 :
   (c_len == 0 ? 0 : (bytes_eq == 1 ? 0 : 47)));

fn p25p_ed_budget_alert(used:int, add_len:int, max_ed:int) -> int =
  (used < 0 || add_len < 0 || max_ed < 0) ? 10 :
  ((used + add_len) <= max_ed ? 0 : 10);

fn p25p_ed_budget_next(used:int, add_len:int, max_ed:int) -> int =
  p25p_ed_budget_alert(used, add_len, max_ed) == 0 ? (used + add_len) : used;

// 269..275: ALPN negotiation (RFC 7301)
fn run_g15a(s:ints) -> ints =
  // 269: h2 exact match
  let a0 = wr(s, 8212, (p25p_alpn_alert(1, 1)==0) ? 1 : 0) in
  // 270: http/1.1 exact match
  let a1 = wr(a0, 8213, (p25p_alpn_alert(2, 2)==0) ? 1 : 0) in
  // 271: dual offer prefers h2
  let a2 = wr(a1, 8214, (alpn_select(3)==1 && p25p_alpn_alert(3, 1)==0) ? 1 : 0) in
  // 272: unsupported protocol -> no_application_protocol alert 120
  let a3 = wr(a2, 8215, (p25p_alpn_alert(4, 4)==120 && p25p_alpn_alert(1, 4)==120) ? 1 : 0) in
  // 273: empty protocol list -> alert 120
  let a4 = wr(a3, 8216, (p25p_alpn_alert(0, 1)==120 && p25p_alpn_alert(0, 0)==120) ? 1 : 0) in
  // 274: server selects unoffered protocol -> alert 120
  let a5 = wr(a4, 8217, (p25p_alpn_alert(2, 1)==120 && p25p_alpn_alert(1, 2)==120) ? 1 : 0) in
  // 275: ALPN alert 120 maps to HTTP 421
  wr(a5, 8218, (p25p_alpn_http(1, 1)==200 && p25p_alpn_http(2, 1)==421 && p25p_alpn_http(0, 0)==421) ? 1 : 0);

// 276..282: legacy_session_id_echo (RFC 8446 §4.1.3)
fn run_g15b(s:ints) -> ints =
  // Prepare 32-byte session ID at 7500 & copy at 7540
  let b0 = copy_n(s, 5280, 7500, 32) in
  let b1 = copy_n(b0, 5280, 7540, 32) in
  // 276: exact 32-byte echo match
  let b2 = ct_eq_n_run(b1, 7500, 7540, 32, 7620) in
  let b3 = wr(b2, 8219, (p25p_lsid_echo_alert(32, 32, rd(b2, 7620))==0) ? 1 : 0) in
  // 277: 1-bit flip in echo -> illegal_parameter alert 47
  let b4 = flip_bit_dst(b3, 7540, 7540) in
  let b5 = ct_eq_n_run(b4, 7500, 7540, 32, 7621) in
  let b6 = wr(b5, 8220, (p25p_lsid_echo_alert(32, 32, rd(b5, 7621))==47) ? 1 : 0) in
  // 278: length mismatch -> alert 47
  let b7 = wr(b6, 8221, (p25p_lsid_echo_alert(32, 16, 1)==47 && p25p_lsid_echo_alert(16, 32, 1)==47) ? 1 : 0) in
  // 279: >32B rejected -> alert 47
  let b8 = wr(b7, 8222, (p25p_lsid_echo_alert(33, 33, 1)==47 && p25p_lsid_echo_alert(32, 33, 1)==47) ? 1 : 0) in
  // 280: negative length rejected -> alert 47
  let b9 = wr(b8, 8223, (p25p_lsid_echo_alert(0 - 1, 0, 1)==47 && p25p_lsid_echo_alert(0, 0 - 1, 1)==47) ? 1 : 0) in
  // 281: empty compat mode (0,0) accepted
  let b10 = wr(b9, 8224, (p25p_lsid_echo_alert(0, 0, 0)==0) ? 1 : 0) in
  // 282: live hmac_to transcript differs when echoed session ID flips 1 bit
  let b11 = hmac_to(b10, 5280, 32, 7500, 32, 7640) in
  let b12 = hmac_to(b11, 5280, 32, 7540, 32, 7680) in
  let b13 = ct_eq_n_run(b12, 7640, 7680, 32, 7622) in
  not_dst(b13, 7622, 8225);

// 283..288: max_early_data_size (RFC 8446 §4.6.1)
fn run_g15c(s:ints) -> ints =
  // 283: within budget accepted
  let c0 = wr(s, 8226, (p25p_ed_budget_alert(0, 4096, 16384)==0 && p25p_ed_budget_next(0, 4096, 16384)==4096) ? 1 : 0) in
  // 284: exact budget boundary accepted
  let c1 = wr(c0, 8227, (p25p_ed_budget_alert(12288, 4096, 16384)==0 && p25p_ed_budget_next(12288, 4096, 16384)==16384) ? 1 : 0) in
  // 285: over-limit rejected -> unexpected_message alert 10
  let c2 = wr(c1, 8228, (p25p_ed_budget_alert(12288, 4097, 16384)==10 && p25p_ed_budget_next(12288, 4097, 16384)==12288) ? 1 : 0) in
  // 286: negative size rejected -> alert 10
  let c3 = wr(c2, 8229, (p25p_ed_budget_alert(0, 0 - 1, 16384)==10 && p25p_ed_budget_alert(0 - 1, 1, 16384)==10) ? 1 : 0) in
  // 287: monotonic counter across 3 sequential 0-RTT records + 4th overflow reject
  let u1 = p25p_ed_budget_next(0, 4000, 16384) in
  let u2 = p25p_ed_budget_next(u1, 8000, 16384) in
  let u3 = p25p_ed_budget_next(u2, 4384, 16384) in
  let c4 = wr(c3, 8230, (u1==4000 && u2==12000 && u3==16384 && p25p_ed_budget_alert(u3, 1, 16384)==10) ? 1 : 0) in
  // 288: zero budget rejects any non-empty early data
  wr(c4, 8231, (p25p_ed_budget_alert(0, 1, 0)==10 && p25p_ed_budget_alert(0, 0, 0)==0) ? 1 : 0);

// --- Phase 2.5q helpers: supported_versions, signature_algorithms_cert & request-smuggling guards ---

// Returns alert code: 0=ok (0x0304 selected), 50=decode_error (empty/odd/invalid len), 70=protocol_version
fn p25q_sv_alert(vec_len:int, offer_mask:int, selected_ver:int) -> int =
  // offer_mask: bit0=0x0304(1), bit1=0x0303(2), bit2=0x0302(4), bit3=0x0301(8)
  (vec_len <= 0 || vec_len > 254 || (vec_len % 2) != 0) ? 50 :
  ((selected_ver != 772) ? 70 :
   (((offer_mask & 1) == 1) ? 0 : 70));

// Returns 1 if scheme is modern allowed TLS 1.3 cert sigalg, else 0
fn p25q_sigalg_ok(scheme:int) -> int =
  // 0x0807=ed25519 (2055), 0x0403=ecdsa_secp256r1_sha256 (1027), 0x0804=rsa_pss_rsae_sha256 (2052)
  (scheme == 2055 || scheme == 1027 || scheme == 2052) ? 1 : 0;

// Returns alert code: 0=ok, 40=handshake_failure
fn p25q_sigalg_alert(s0:int, s1:int) -> int =
  (p25q_sigalg_ok(s0) == 1 || p25q_sigalg_ok(s1) == 1) ? 0 : 40;

// edge-proxy request-smuggling guard
// Returns HTTP status: 200=ok, 400=smuggling/malformed header reject
fn p25q_smuggle_http(has_cl:int, has_te:int, dup_cl:int, cl1:int, cl2:int, bare_cr:int, bare_lf:int) -> int =
  (bare_cr != 0 || bare_lf != 0) ? 400 :
  ((has_cl != 0 && has_te != 0) ? 400 :
   ((dup_cl != 0 && cl1 != cl2) ? 400 :
    ((has_cl != 0 && (cl1 < 0 || cl2 < 0)) ? 400 : 200)));

fn p25q_smuggle_close(status:int) -> int =
  status == 400 ? 1 : 0;

// 289..295: supported_versions (RFC 8446 §4.2.1)
fn run_g16a(s:ints) -> ints =
  // 289: exact TLS 1.3 (0x0304=772) single offer accepted
  let a0 = wr(s, 8232, (p25q_sv_alert(2, 1, 772)==0) ? 1 : 0) in
  // 290: multi-offer [0x0304, 0x0303] selects 0x0304
  let a1 = wr(a0, 8233, (p25q_sv_alert(4, 3, 772)==0) ? 1 : 0) in
  // 291: TLS 1.2-only (0x0303) rejected with protocol_version alert 70
  let a2 = wr(a1, 8234, (p25q_sv_alert(2, 2, 771)==70 && p25q_sv_alert(2, 2, 772)==70) ? 1 : 0) in
  // 292: TLS 1.1-only (0x0302) and TLS 1.0-only (0x0301) rejected with alert 70
  let a3 = wr(a2, 8235, (p25q_sv_alert(2, 4, 770)==70 && p25q_sv_alert(2, 8, 769)==70) ? 1 : 0) in
  // 293: empty vector length (0) rejected with decode_error alert 50
  let a4 = wr(a3, 8236, (p25q_sv_alert(0, 1, 772)==50) ? 1 : 0) in
  // 294: odd vector length (1, 3) rejected with decode_error alert 50
  let a5 = wr(a4, 8237, (p25q_sv_alert(1, 1, 772)==50 && p25q_sv_alert(3, 1, 772)==50) ? 1 : 0) in
  // 295: negative/oversized (>254) vector length -> alert 50
  wr(a5, 8238, (p25q_sv_alert(0 - 2, 1, 772)==50 && p25q_sv_alert(256, 1, 772)==50) ? 1 : 0);

// 296..302: signature_algorithms_cert (RFC 8446 §4.2.3)
fn run_g16b(s:ints) -> ints =
  // 296: ed25519 (0x0807=2055) accepted
  let b0 = wr(s, 8239, (p25q_sigalg_ok(2055)==1 && p25q_sigalg_alert(2055, 0)==0) ? 1 : 0) in
  // 297: ecdsa_secp256r1_sha256 (0x0403=1027) accepted
  let b1 = wr(b0, 8240, (p25q_sigalg_ok(1027)==1 && p25q_sigalg_alert(1027, 0)==0) ? 1 : 0) in
  // 298: rsa_pss_rsae_sha256 (0x0804=2052) accepted
  let b2 = wr(b1, 8241, (p25q_sigalg_ok(2052)==1 && p25q_sigalg_alert(2052, 0)==0) ? 1 : 0) in
  // 299: SHA-1 schemes (0x0201=513, 0x0203=515) rejected with handshake_failure alert 40
  let b3 = wr(b2, 8242, (p25q_sigalg_ok(513)==0 && p25q_sigalg_ok(515)==0 && p25q_sigalg_alert(513, 515)==40) ? 1 : 0) in
  // 300: MD5 (0x0101=257) rejected with alert 40
  let b4 = wr(b3, 8243, (p25q_sigalg_ok(257)==0 && p25q_sigalg_alert(257, 257)==40) ? 1 : 0) in
  // 301: unknown/zero scheme (0x0000) rejected with alert 40
  let b5 = wr(b4, 8244, (p25q_sigalg_ok(0)==0 && p25q_sigalg_alert(0, 65535)==40) ? 1 : 0) in
  // 302: mixed [legacy, modern] succeeds via modern scheme
  wr(b5, 8245, (p25q_sigalg_alert(513, 2055)==0 && p25q_sigalg_alert(257, 1027)==0) ? 1 : 0);

// 303..308: edge-proxy request-smuggling guards
fn run_g16c(s:ints) -> ints =
  // 303: valid Content-Length-only and Transfer-Encoding-only requests accepted (200, no close_notify)
  let s_cl = p25q_smuggle_http(1, 0, 0, 128, 128, 0, 0) in
  let s_te = p25q_smuggle_http(0, 1, 0, 0, 0, 0, 0) in
  let c0 = wr(s, 8246, (s_cl==200 && s_te==200 && p25q_smuggle_close(s_cl)==0) ? 1 : 0) in
  // 304: dual Content-Length + Transfer-Encoding -> HTTP 400 + close_notify
  let s_both = p25q_smuggle_http(1, 1, 0, 10, 10, 0, 0) in
  let c1 = wr(c0, 8247, (s_both==400 && p25q_smuggle_close(s_both)==1) ? 1 : 0) in
  // 305: duplicate conflicting Content-Length -> HTTP 400 + close_notify
  let s_dup = p25q_smuggle_http(1, 0, 1, 10, 20, 0, 0) in
  let c2 = wr(c1, 8248, (s_dup==400 && p25q_smuggle_close(s_dup)==1) ? 1 : 0) in
  // 306: duplicate identical Content-Length allowed (200)
  let s_same = p25q_smuggle_http(1, 0, 1, 42, 42, 0, 0) in
  let c3 = wr(c2, 8249, (s_same==200 && p25q_smuggle_close(s_same)==0) ? 1 : 0) in
  // 307: bare CR or bare LF in header name/value -> HTTP 400 + close_notify
  let s_cr = p25q_smuggle_http(1, 0, 0, 10, 10, 1, 0) in
  let s_lf = p25q_smuggle_http(1, 0, 0, 10, 10, 0, 1) in
  let c4 = wr(c3, 8250, (s_cr==400 && s_lf==400 && p25q_smuggle_close(s_cr)==1 && p25q_smuggle_close(s_lf)==1) ? 1 : 0) in
  // 308: negative Content-Length rejected -> HTTP 400 + close_notify
  let s_neg = p25q_smuggle_http(1, 0, 0, 0 - 1, 0 - 1, 0, 0) in
  wr(c4, 8251, (s_neg==400 && p25q_smuggle_close(s_neg)==1) ? 1 : 0);

// --- Phase 2.5r helpers: key_share, psk_key_exchange_modes & NewSessionTicket bounds ---

// key_share (RFC 8446 §4.2.8): group 29=x25519(32B), 23=secp256r1(65B)
// Returns alert code: 0=ok, 10=unexpected_message (>1 HRR loop), 47=illegal_parameter
fn p25r_ks_alert(group:int, key_len:int, dup_group:int, hrr_count:int) -> int =
  (hrr_count < 0 || hrr_count > 1) ? 10 :
  ((dup_group != 0 || key_len <= 0) ? 47 :
   ((group == 29) ? (key_len == 32 ? 0 : 47) :
    ((group == 23) ? (key_len == 65 ? 0 : 47) : 47)));

// psk_key_exchange_modes (RFC 8446 §4.2.9): 0=psk_ke, 1=psk_dhe_ke
// Returns alert code: 0=ok, 47=illegal_parameter
fn p25r_psk_mode_ok(mode:int, require_pfs:int) -> int =
  (mode == 1) ? 1 : ((mode == 0 && require_pfs == 0) ? 1 : 0);

fn p25r_psk_modes_alert(count:int, m0:int, m1:int, dup_mode:int, require_pfs:int) -> int =
  (count <= 0 || dup_mode != 0) ? 47 :
  ((p25r_psk_mode_ok(m0, require_pfs) == 1 || (count >= 2 && p25r_psk_mode_ok(m1, require_pfs) == 1)) ? 0 : 47);

// NewSessionTicket (RFC 8446 §4.6.1): lifetime in [1, 604800], strictly monotonic ticket_nonce
// Returns alert code: 0=ok, 47=illegal_parameter
fn p25r_nst_alert(lifetime_s:int, prev_nonce:int, cur_nonce:int) -> int =
  (lifetime_s <= 0 || lifetime_s > 604800) ? 47 :
  ((cur_nonce <= prev_nonce || cur_nonce < 0) ? 47 : 0);

fn p25r_nst_next_nonce(lifetime_s:int, prev_nonce:int, cur_nonce:int) -> int =
  p25r_nst_alert(lifetime_s, prev_nonce, cur_nonce) == 0 ? cur_nonce : prev_nonce;

// 309..315: key_share (RFC 8446 §4.2.8)
fn run_g17a(s:ints) -> ints =
  // 309: x25519 (29) with 32B key accepted
  let a0 = wr(s, 8252, (p25r_ks_alert(29, 32, 0, 0)==0) ? 1 : 0) in
  // 310: secp256r1 (23) with 65B uncompressed key accepted
  let a1 = wr(a0, 8253, (p25r_ks_alert(23, 65, 0, 0)==0) ? 1 : 0) in
  // 311: wrong key lengths rejected with illegal_parameter alert 47
  let a2 = wr(a1, 8254, (p25r_ks_alert(29, 31, 0, 0)==47 && p25r_ks_alert(29, 33, 0, 0)==47 && p25r_ks_alert(23, 33, 0, 0)==47) ? 1 : 0) in
  // 312: duplicate group entry rejected with alert 47
  let a3 = wr(a2, 8255, (p25r_ks_alert(29, 32, 1, 0)==47 && p25r_ks_alert(23, 65, 1, 0)==47) ? 1 : 0) in
  // 313: unknown group rejected with alert 47
  let a4 = wr(a3, 8256, (p25r_ks_alert(30, 32, 0, 0)==47 && p25r_ks_alert(0, 32, 0, 0)==47) ? 1 : 0) in
  // 314: single HelloRetryRequest (hrr_count=1) allowed; >1 HRR loop -> unexpected_message alert 10
  let a5 = wr(a4, 8257, (p25r_ks_alert(29, 32, 0, 1)==0 && p25r_ks_alert(29, 32, 0, 2)==10) ? 1 : 0) in
  // 315: negative key_len -> alert 47, negative hrr_count -> alert 10
  wr(a5, 8258, (p25r_ks_alert(29, 0 - 1, 0, 0)==47 && p25r_ks_alert(29, 32, 0, 0 - 1)==10) ? 1 : 0);

// 316..322: psk_key_exchange_modes (RFC 8446 §4.2.9)
fn run_g17b(s:ints) -> ints =
  // 316: psk_dhe_ke (1) allowed with PFS required
  let b0 = wr(s, 8259, (p25r_psk_modes_alert(1, 1, 0, 0, 1)==0) ? 1 : 0) in
  // 317: psk_ke (0) fail-closed rejected when PFS required -> alert 47
  let b1 = wr(b0, 8260, (p25r_psk_modes_alert(1, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 318: psk_ke (0) allowed only when PFS not required
  let b2 = wr(b1, 8261, (p25r_psk_modes_alert(1, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 319: empty mode list -> alert 47
  let b3 = wr(b2, 8262, (p25r_psk_modes_alert(0, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 320: duplicate mode list -> alert 47
  let b4 = wr(b3, 8263, (p25r_psk_modes_alert(2, 1, 1, 1, 1)==47 && p25r_psk_modes_alert(2, 0, 0, 1, 0)==47) ? 1 : 0) in
  // 321: unknown mode value rejected -> alert 47
  let b5 = wr(b4, 8264, (p25r_psk_modes_alert(1, 2, 0, 0, 1)==47 && p25r_psk_modes_alert(1, 0 - 1, 0, 0, 0)==47) ? 1 : 0) in
  // 322: mixed [psk_ke, psk_dhe_ke] succeeds via psk_dhe_ke under PFS
  wr(b5, 8265, (p25r_psk_modes_alert(2, 0, 1, 0, 1)==0) ? 1 : 0);

// 323..328: NewSessionTicket bounds (RFC 8446 §4.6.1)
fn run_g17c(s:ints) -> ints =
  // 323: valid lifetime (3600s) & monotonic nonce accepted
  let c0 = wr(s, 8266, (p25r_nst_alert(3600, 0, 1)==0 && p25r_nst_next_nonce(3600, 0, 1)==1) ? 1 : 0) in
  // 324: exact 7-day boundary (604800s) accepted
  let c1 = wr(c0, 8267, (p25r_nst_alert(604800, 1, 2)==0) ? 1 : 0) in
  // 325: oversized lifetime (604801s) rejected with alert 47
  let c2 = wr(c1, 8268, (p25r_nst_alert(604801, 2, 3)==47) ? 1 : 0) in
  // 326: zero & negative lifetime rejected with alert 47
  let c3 = wr(c2, 8269, (p25r_nst_alert(0, 0, 1)==47 && p25r_nst_alert(0 - 10, 0, 1)==47) ? 1 : 0) in
  // 327: duplicate / decreasing ticket_nonce rejected with alert 47
  let c4 = wr(c3, 8270, (p25r_nst_alert(3600, 5, 5)==47 && p25r_nst_alert(3600, 5, 4)==47) ? 1 : 0) in
  // 328: sequential 3-ticket progression 0->1->2 + replay of 1 rejected
  let n1 = p25r_nst_next_nonce(3600, 0 - 1, 0) in
  let n2 = p25r_nst_next_nonce(3600, n1, 1) in
  let n3 = p25r_nst_next_nonce(3600, n2, 2) in
  wr(c4, 8271, (n1==0 && n2==1 && n3==2 && p25r_nst_alert(3600, n3, 1)==47) ? 1 : 0);

// --- Phase 2.5s helpers: record_size_limit, KeyUpdate & SNI canonicalization ---

// record_size_limit (RFC 8449): valid range [64, 16385]
// Returns alert code: 0=ok, 47=illegal_parameter
fn p25s_rsl_alert(limit:int) -> int =
  (limit < 64 || limit > 16385) ? 47 : 0;

// Record plaintext cap enforcement on negotiated limit
// Returns alert code: 0=ok, 22=record_overflow, 47=illegal_parameter
fn p25s_rsl_pt_alert(limit:int, pt_len:int) -> int =
  (p25s_rsl_alert(limit) != 0) ? 47 :
  ((pt_len < 0) ? 47 :
   (pt_len <= limit ? 0 : 22));

// KeyUpdate (RFC 8446 §4.6.3): request_update in {0, 1}, max_updates DoS cap
// Returns alert code: 0=ok, 10=unexpected_message (cap), 47=illegal_parameter
fn p25s_ku_alert(req_update:int, gen:int, max_updates:int) -> int =
  (req_update != 0 && req_update != 1) ? 47 :
  ((gen < 0 || max_updates <= 0) ? 47 :
   ((gen >= max_updates) ? 10 : 0));

fn p25s_ku_next_gen(req_update:int, gen:int, max_updates:int) -> int =
  p25s_ku_alert(req_update, gen, max_updates) == 0 ? (gen + 1) : gen;

// server_name / SNI canonicalization (RFC 6066)
// Returns alert code: 0=ok, 47=illegal_parameter, 112=unrecognized_name
fn p25s_sni_alert(name_len:int, trailing_dot:int, is_ip:int, has_ctrl:int, host_known:int) -> int =
  (name_len <= 0 || name_len > 253 || is_ip != 0 || has_ctrl != 0) ? 47 :
  ((trailing_dot != 0 || host_known == 0) ? 112 : 0);

// 329..335: record_size_limit (RFC 8449)
fn run_g18a(s:ints) -> ints =
  // 329: typical negotiated limit 4096 accepted
  let a0 = wr(s, 8272, (p25s_rsl_alert(4096)==0) ? 1 : 0) in
  // 330: exact lower/upper boundaries 64 and 16385 accepted
  let a1 = wr(a0, 8273, (p25s_rsl_alert(64)==0 && p25s_rsl_alert(16385)==0) ? 1 : 0) in
  // 331: below lower bound (63, 0, -1) rejected with illegal_parameter alert 47
  let a2 = wr(a1, 8274, (p25s_rsl_alert(63)==47 && p25s_rsl_alert(0)==47 && p25s_rsl_alert(0 - 1)==47) ? 1 : 0) in
  // 332: above upper bound (16386) rejected with alert 47
  let a3 = wr(a2, 8275, (p25s_rsl_alert(16386)==47) ? 1 : 0) in
  // 333: plaintext within negotiated limit accepted
  let a4 = wr(a3, 8276, (p25s_rsl_pt_alert(4096, 4096)==0 && p25s_rsl_pt_alert(64, 64)==0) ? 1 : 0) in
  // 334: plaintext exceeding negotiated limit rejected with record_overflow alert 22
  let a5 = wr(a4, 8277, (p25s_rsl_pt_alert(4096, 4097)==22 && p25s_rsl_pt_alert(64, 65)==22) ? 1 : 0) in
  // 335: negative plaintext length or invalid limit -> alert 47
  wr(a5, 8278, (p25s_rsl_pt_alert(4096, 0 - 1)==47 && p25s_rsl_pt_alert(32, 16)==47) ? 1 : 0);

// 336..342: KeyUpdate (RFC 8446 §4.6.3)
fn run_g18b(s:ints) -> ints =
  // 336: update_not_requested (0) accepted & advances gen
  let b0 = wr(s, 8279, (p25s_ku_alert(0, 0, 64)==0 && p25s_ku_next_gen(0, 0, 64)==1) ? 1 : 0) in
  // 337: update_requested (1) accepted & advances gen
  let b1 = wr(b0, 8280, (p25s_ku_alert(1, 5, 64)==0 && p25s_ku_next_gen(1, 5, 64)==6) ? 1 : 0) in
  // 338: invalid request_update (2, -1) rejected with alert 47
  let b2 = wr(b1, 8281, (p25s_ku_alert(2, 0, 64)==47 && p25s_ku_alert(0 - 1, 0, 64)==47) ? 1 : 0) in
  // 339: max_updates DoS cap reached -> unexpected_message alert 10 & gen frozen
  let b3 = wr(b2, 8282, (p25s_ku_alert(0, 64, 64)==10 && p25s_ku_next_gen(1, 64, 64)==64) ? 1 : 0) in
  // 340: over cap (65 > 64) rejected with alert 10
  let b4 = wr(b3, 8283, (p25s_ku_alert(0, 65, 64)==10) ? 1 : 0) in
  // 341: negative gen or zero max_updates fail-closed -> alert 47
  let b5 = wr(b4, 8284, (p25s_ku_alert(0, 0 - 1, 64)==47 && p25s_ku_alert(0, 0, 0)==47) ? 1 : 0) in
  // 342: sequential 3-update progression 0->1->2->3 (cap=3) + 4th rejected
  let g1 = p25s_ku_next_gen(0, 0, 3) in
  let g2 = p25s_ku_next_gen(1, g1, 3) in
  let g3 = p25s_ku_next_gen(0, g2, 3) in
  wr(b5, 8285, (g1==1 && g2==2 && g3==3 && p25s_ku_alert(0, g3, 3)==10) ? 1 : 0);

// 343..348: server_name / SNI canonicalization (RFC 6066)
fn run_g18c(s:ints) -> ints =
  // 343: valid canonical hostname (1..253B) accepted
  let c0 = wr(s, 8286, (p25s_sni_alert(11, 0, 0, 0, 1)==0 && p25s_sni_alert(253, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 344: empty hostname rejected with alert 47
  let c1 = wr(c0, 8287, (p25s_sni_alert(0, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 345: >253B hostname rejected with alert 47
  let c2 = wr(c1, 8288, (p25s_sni_alert(254, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 346: trailing-dot mismatch & unrecognized host -> alert 112
  let c3 = wr(c2, 8289, (p25s_sni_alert(12, 1, 0, 0, 1)==112 && p25s_sni_alert(11, 0, 0, 0, 0)==112) ? 1 : 0) in
  // 347: IP literal in SNI rejected with alert 47
  let c4 = wr(c3, 8290, (p25s_sni_alert(9, 0, 1, 0, 1)==47) ? 1 : 0) in
  // 348: control / CR / LF bytes in SNI rejected with alert 47
  wr(c4, 8291, (p25s_sni_alert(11, 0, 0, 1, 1)==47 && p25s_sni_alert(11, 1, 0, 1, 1)==47) ? 1 : 0);

// --- Phase 2.5t helpers: supported_versions downgrade sentinel, signature_algorithms & ALPN bounds ---

// supported_versions (RFC 8446 §4.2.1) + downgrade sentinel (RFC 8446 §4.1.3)
// sentinel: 0=none, 1=DOWNGRD\x01 (TLS 1.2), 2=DOWNGRD\x00 (TLS 1.1)
// Returns alert code: 0=ok, 47=illegal_parameter (sentinel), 70=protocol_version
fn p25t_sv_downgrd_alert(offer_mask:int, selected_ver:int, sentinel:int) -> int =
  (sentinel == 1 || sentinel == 2) ? 47 :
  ((selected_ver != 772 || (offer_mask & 1) == 0) ? 70 : 0);

// signature_algorithms (RFC 8446 §4.2.3)
// Modern allowed: 2055 (ed25519), 1027 (ecdsa_secp256r1_sha256), 2052 (rsa_pss_rsae_sha256)
// Legacy rejected (40): 513 (rsa_pkcs1_sha1), 515 (ecdsa_sha1), 1025 (rsa_pkcs1_sha256), 1281 (rsa_pkcs1_sha384)
// Unknown/invalid rejected (47)
fn p25t_sigalg_strict_alert(scheme:int) -> int =
  (scheme == 2055 || scheme == 1027 || scheme == 2052) ? 0 :
  ((scheme == 513 || scheme == 515 || scheme == 1025 || scheme == 1281) ? 40 : 47);

// ALPN (RFC 7301): list non-empty, proto_len in [1, 255], exact match negotiation
// Returns alert code: 0=ok, 47=illegal_parameter, 120=no_application_protocol
fn p25t_alpn_bounds_alert(list_count:int, proto_len:int, offered_mask:int, selected:int) -> int =
  (list_count <= 0 || proto_len <= 0 || proto_len > 255) ? 47 :
  ((selected != 1 && selected != 2) ? 120 :
   (((offered_mask & selected) == selected) ? 0 : 120));

// 349..355: supported_versions & downgrade sentinel bytes
fn run_g19a(s:ints) -> ints =
  // 349: TLS 1.3 (0x0304=772) without sentinel accepted
  let a0 = wr(s, 8292, (p25t_sv_downgrd_alert(1, 772, 0)==0) ? 1 : 0) in
  // 350: multi-offer [0x0304, 0x0303] without sentinel accepted
  let a1 = wr(a0, 8293, (p25t_sv_downgrd_alert(3, 772, 0)==0) ? 1 : 0) in
  // 351: DOWNGRD\x01 sentinel rejected with illegal_parameter alert 47
  let a2 = wr(a1, 8294, (p25t_sv_downgrd_alert(1, 772, 1)==47 && p25t_sv_downgrd_alert(3, 772, 1)==47) ? 1 : 0) in
  // 352: DOWNGRD\x00 sentinel rejected with illegal_parameter alert 47
  let a3 = wr(a2, 8295, (p25t_sv_downgrd_alert(1, 772, 2)==47 && p25t_sv_downgrd_alert(3, 771, 2)==47) ? 1 : 0) in
  // 353: TLS 1.2-only offer rejected with protocol_version alert 70
  let a4 = wr(a3, 8296, (p25t_sv_downgrd_alert(2, 771, 0)==70 && p25t_sv_downgrd_alert(2, 772, 0)==70) ? 1 : 0) in
  // 354: TLS 1.1-only and TLS 1.0-only offers rejected with alert 70
  let a5 = wr(a4, 8297, (p25t_sv_downgrd_alert(4, 770, 0)==70 && p25t_sv_downgrd_alert(8, 769, 0)==70) ? 1 : 0) in
  // 355: empty offer mask rejected with alert 70
  wr(a5, 8298, (p25t_sv_downgrd_alert(0, 772, 0)==70) ? 1 : 0);

// 356..362: signature_algorithms (RFC 8446 §4.2.3)
fn run_g19b(s:ints) -> ints =
  // 356: ed25519 (0x0807=2055) allowed
  let b0 = wr(s, 8299, (p25t_sigalg_strict_alert(2055)==0) ? 1 : 0) in
  // 357: ecdsa_secp256r1_sha256 (0x0403=1027) allowed
  let b1 = wr(b0, 8300, (p25t_sigalg_strict_alert(1027)==0) ? 1 : 0) in
  // 358: rsa_pss_rsae_sha256 (0x0804=2052) allowed
  let b2 = wr(b1, 8301, (p25t_sigalg_strict_alert(2052)==0) ? 1 : 0) in
  // 359: legacy SHA-1 schemes rejected with handshake_failure alert 40
  let b3 = wr(b2, 8302, (p25t_sigalg_strict_alert(513)==40 && p25t_sigalg_strict_alert(515)==40) ? 1 : 0) in
  // 360: PKCS#1 v1.5 schemes rejected with handshake_failure alert 40
  let b4 = wr(b3, 8303, (p25t_sigalg_strict_alert(1025)==40 && p25t_sigalg_strict_alert(1281)==40) ? 1 : 0) in
  // 361: unknown scheme rejected with illegal_parameter alert 47
  let b5 = wr(b4, 8304, (p25t_sigalg_strict_alert(0)==47 && p25t_sigalg_strict_alert(65535)==47) ? 1 : 0) in
  // 362: negative scheme rejected with illegal_parameter alert 47
  wr(b5, 8305, (p25t_sigalg_strict_alert(0 - 1)==47) ? 1 : 0);

// 363..368: ALPN list bounds & negotiation (RFC 7301)
fn run_g19c(s:ints) -> ints =
  // 363: h2 (len=2) exact match accepted
  let c0 = wr(s, 8306, (p25t_alpn_bounds_alert(1, 2, 1, 1)==0) ? 1 : 0) in
  // 364: http/1.1 (len=8) exact match accepted
  let c1 = wr(c0, 8307, (p25t_alpn_bounds_alert(1, 8, 2, 2)==0) ? 1 : 0) in
  // 365: protocol length boundaries 1 and 255 accepted
  let c2 = wr(c1, 8308, (p25t_alpn_bounds_alert(2, 1, 3, 1)==0 && p25t_alpn_bounds_alert(1, 255, 1, 1)==0) ? 1 : 0) in
  // 366: empty list (list_count<=0) rejected with illegal_parameter alert 47
  let c3 = wr(c2, 8309, (p25t_alpn_bounds_alert(0, 2, 1, 1)==47 && p25t_alpn_bounds_alert(0 - 1, 2, 1, 1)==47) ? 1 : 0) in
  // 367: proto_len out of bounds (0, -1, 256) rejected with alert 47
  let c4 = wr(c3, 8310, (p25t_alpn_bounds_alert(1, 0, 1, 1)==47 && p25t_alpn_bounds_alert(1, 256, 1, 1)==47) ? 1 : 0) in
  // 368: mismatch / unoffered protocol rejected with no_application_protocol alert 120
  wr(c4, 8311, (p25t_alpn_bounds_alert(1, 2, 2, 1)==120 && p25t_alpn_bounds_alert(1, 2, 1, 4)==120) ? 1 : 0);

// --- Phase 2.5u helpers: supported_groups, CertificateVerify & HelloRetryRequest ---

// supported_groups (RFC 8446 §4.2.7)
// Allowed: 29 (x25519), 23 (secp256r1), 24 (secp384r1)
// Legacy/FFDHE rejected (40): 256 (ffdhe2048), 257 (ffdhe3072), 22 (secp256k1)
// Unknown/zero/negative rejected (47)
fn p25u_sg_alert(group:int) -> int =
  (group == 29 || group == 23 || group == 24) ? 0 :
  ((group == 256 || group == 257 || group == 22) ? 40 : 47);

// CertificateVerify (RFC 8446 §4.4.3)
// Returns alert code: 0=ok, 47=illegal_parameter, 51=decrypt_error
fn p25u_cv_alert(ctx_ok:int, tr_len:int, sigalg_in_set:int, sig_len:int, sig_ok:int) -> int =
  (ctx_ok != 1 || tr_len < 32 || tr_len > 64 || sigalg_in_set != 1 || sig_len <= 0) ? 47 :
  (sig_ok == 1 ? 0 : 51);

// HelloRetryRequest (RFC 8446 §4.1.4)
// Returns alert code: 0=ok, 10=unexpected_message (2nd HRR loop), 47=illegal_parameter
fn p25u_hrr_alert(magic_ok:int, hrr_count:int, has_cookie:int, group_changed:int) -> int =
  (hrr_count < 0 || hrr_count >= 1) ? 10 :
  ((magic_ok != 1 || (has_cookie == 0 && group_changed == 0)) ? 47 : 0);

fn p25u_hrr_next_count(magic_ok:int, hrr_count:int, has_cookie:int, group_changed:int) -> int =
  p25u_hrr_alert(magic_ok, hrr_count, has_cookie, group_changed) == 0 ? (hrr_count + 1) : hrr_count;

// 369..375: supported_groups (RFC 8446 §4.2.7)
fn run_g20a(s:ints) -> ints =
  // 369: x25519 (0x001d=29) allowed
  let a0 = wr(s, 8312, (p25u_sg_alert(29)==0) ? 1 : 0) in
  // 370: secp256r1 (0x0017=23) allowed
  let a1 = wr(a0, 8313, (p25u_sg_alert(23)==0) ? 1 : 0) in
  // 371: secp384r1 (0x0018=24) allowed
  let a2 = wr(a1, 8314, (p25u_sg_alert(24)==0) ? 1 : 0) in
  // 372: FFDHE legacy groups (256, 257) rejected with handshake_failure alert 40
  let a3 = wr(a2, 8315, (p25u_sg_alert(256)==40 && p25u_sg_alert(257)==40) ? 1 : 0) in
  // 373: legacy secp256k1 (22) rejected with handshake_failure alert 40
  let a4 = wr(a3, 8316, (p25u_sg_alert(22)==40) ? 1 : 0) in
  // 374: unknown group rejected with illegal_parameter alert 47
  let a5 = wr(a4, 8317, (p25u_sg_alert(0)==47 && p25u_sg_alert(65535)==47) ? 1 : 0) in
  // 375: negative group rejected with illegal_parameter alert 47
  wr(a5, 8318, (p25u_sg_alert(0 - 1)==47) ? 1 : 0);

// 376..382: CertificateVerify (RFC 8446 §4.4.3)
fn run_g20b(s:ints) -> ints =
  // 376: valid context, transcript (32B), negotiated scheme, and signature accepted
  let b0 = wr(s, 8319, (p25u_cv_alert(1, 32, 1, 64, 1)==0 && p25u_cv_alert(1, 48, 1, 64, 1)==0) ? 1 : 0) in
  // 377: context string mismatch -> illegal_parameter alert 47
  let b1 = wr(b0, 8320, (p25u_cv_alert(0, 32, 1, 64, 1)==47) ? 1 : 0) in
  // 378: transcript length out of bounds (<32 or >64) -> alert 47
  let b2 = wr(b1, 8321, (p25u_cv_alert(1, 31, 1, 64, 1)==47 && p25u_cv_alert(1, 65, 1, 64, 1)==47) ? 1 : 0) in
  // 379: signature scheme not in negotiated set -> alert 47
  let b3 = wr(b2, 8322, (p25u_cv_alert(1, 32, 0, 64, 1)==47) ? 1 : 0) in
  // 380: empty/negative signature length -> alert 47
  let b4 = wr(b3, 8323, (p25u_cv_alert(1, 32, 1, 0, 1)==47 && p25u_cv_alert(1, 32, 1, 0 - 1, 1)==47) ? 1 : 0) in
  // 381: signature verification mismatch -> decrypt_error alert 51
  let b5 = wr(b4, 8324, (p25u_cv_alert(1, 32, 1, 64, 0)==51) ? 1 : 0) in
  // 382: live hmac_to digest diverges on 1-bit flip -> decrypt_error alert 51
  let b6 = copy_n(b5, 5280, 7500, 32) in
  let b7 = flip_bit_dst(b6, 7500, 7540) in
  let b8 = hmac_to(b7, 5280, 32, 7500, 32, 7640) in
  let b9 = hmac_to(b8, 5280, 32, 7540, 32, 7680) in
  let b10 = ct_eq_n_run(b9, 7640, 7680, 32, 7620) in
  wr(b10, 8325, (p25u_cv_alert(1, 32, 1, 64, rd(b10, 7620))==51) ? 1 : 0);

// 383..388: HelloRetryRequest (RFC 8446 §4.1.4)
fn run_g20c(s:ints) -> ints =
  // 383: valid first HRR with cookie advances count 0->1
  let c0 = wr(s, 8326, (p25u_hrr_alert(1, 0, 1, 0)==0 && p25u_hrr_next_count(1, 0, 1, 0)==1) ? 1 : 0) in
  // 384: valid first HRR with group change advances count 0->1
  let c1 = wr(c0, 8327, (p25u_hrr_alert(1, 0, 0, 1)==0 && p25u_hrr_next_count(1, 0, 0, 1)==1) ? 1 : 0) in
  // 385: second HRR loop rejected with unexpected_message alert 10 & count frozen
  let c2 = wr(c1, 8328, (p25u_hrr_alert(1, 1, 1, 1)==10 && p25u_hrr_next_count(1, 1, 1, 1)==1) ? 1 : 0) in
  // 386: bad HRR magic random rejected with illegal_parameter alert 47
  let c3 = wr(c2, 8329, (p25u_hrr_alert(0, 0, 1, 1)==47) ? 1 : 0) in
  // 387: HRR with neither cookie nor group change rejected with alert 47
  let c4 = wr(c3, 8330, (p25u_hrr_alert(1, 0, 0, 0)==47) ? 1 : 0) in
  // 388: negative hrr_count fail-closed -> alert 10
  wr(c4, 8331, (p25u_hrr_alert(1, 0 - 1, 1, 1)==10) ? 1 : 0);

// --- Phase 2.5v helpers: Finished MAC, EndOfEarlyData & close_notify record closure ---

// Finished MAC verification (RFC 8446 §4.4.4)
// Returns alert code: 0=ok, 10=unexpected_message (no prior CV), 50=decode_error (bad len), 51=decrypt_error
fn p25v_fin_alert(cv_done:int, digest_len:int, mac_ok:int) -> int =
  (cv_done != 1) ? 10 :
  ((digest_len != 32 && digest_len != 48) ? 50 :
   (mac_ok == 1 ? 0 : 51));

// EndOfEarlyData (RFC 8446 §4.5)
// Returns alert code: 0=ok, 10=unexpected_message (not 0-RTT or dup), 50=decode_error (non-empty body)
fn p25v_eoe_alert(early_accepted:int, eoe_seen:int, body_len:int) -> int =
  (early_accepted != 1 || eoe_seen != 0) ? 10 :
  (body_len == 0 ? 0 : 50);

fn p25v_eoe_next_seen(early_accepted:int, eoe_seen:int, body_len:int) -> int =
  p25v_eoe_alert(early_accepted, eoe_seen, body_len) == 0 ? 1 : eoe_seen;

// close_notify & truncation defense (RFC 8446 §6.1)
// Returns: 0=clean_close_notify, 1=open_ok, 2=unexpected_eof, 10=unexpected_message (post-close app_data)
fn p25v_close_status(closed:int, eof_seen:int, app_data:int, alert_level:int, alert_desc:int) -> int =
  (closed == 1 && app_data == 1) ? 10 :
  ((alert_level == 1 && alert_desc == 0) ? 0 :
   ((closed == 0 && eof_seen == 1) ? 2 : 1));

// 389..395: Finished MAC verification (RFC 8446 §4.4.4)
fn run_g21a(s:ints) -> ints =
  // 389: valid SHA-256 (32B) Finished after CertificateVerify
  let a0 = wr(s, 8332, (p25v_fin_alert(1, 32, 1)==0) ? 1 : 0) in
  // 390: valid SHA-384 (48B) Finished after CertificateVerify
  let a1 = wr(a0, 8333, (p25v_fin_alert(1, 48, 1)==0) ? 1 : 0) in
  // 391: missing prior CertificateVerify -> unexpected_message alert 10
  let a2 = wr(a1, 8334, (p25v_fin_alert(0, 32, 1)==10 && p25v_fin_alert(0, 48, 1)==10) ? 1 : 0) in
  // 392: truncated / wrong digest length -> decode_error alert 50
  let a3 = wr(a2, 8335, (p25v_fin_alert(1, 31, 1)==50 && p25v_fin_alert(1, 47, 1)==50 && p25v_fin_alert(1, 0, 1)==50) ? 1 : 0) in
  // 393: negative / oversized digest length -> decode_error alert 50
  let a4 = wr(a3, 8336, (p25v_fin_alert(1, 0 - 1, 1)==50 && p25v_fin_alert(1, 64, 1)==50) ? 1 : 0) in
  // 394: verify_data mismatch -> decrypt_error alert 51
  let a5 = wr(a4, 8337, (p25v_fin_alert(1, 32, 0)==51 && p25v_fin_alert(1, 48, 0)==51) ? 1 : 0) in
  // 395: live hmac_to 1-bit flip in verify_data -> decrypt_error alert 51
  let a6 = copy_n(a5, 5280, 7500, 32) in
  let a7 = flip_bit_dst(a6, 7500, 7540) in
  let a8 = hmac_to(a7, 5280, 32, 7500, 32, 7640) in
  let a9 = hmac_to(a8, 5280, 32, 7540, 32, 7680) in
  let a10 = ct_eq_n_run(a9, 7640, 7680, 32, 7620) in
  wr(a10, 8338, (p25v_fin_alert(1, 32, rd(a10, 7620))==51) ? 1 : 0);

// 396..402: EndOfEarlyData (RFC 8446 §4.5)
fn run_g21b(s:ints) -> ints =
  // 396: valid empty EndOfEarlyData in 0-RTT accepted state
  let b0 = wr(s, 8339, (p25v_eoe_alert(1, 0, 0)==0 && p25v_eoe_next_seen(1, 0, 0)==1) ? 1 : 0) in
  // 397: duplicate EndOfEarlyData -> unexpected_message alert 10
  let s1 = p25v_eoe_next_seen(1, 0, 0) in
  let b1 = wr(b0, 8340, (p25v_eoe_alert(1, s1, 0)==10) ? 1 : 0) in
  // 398: EndOfEarlyData when 0-RTT was not accepted -> alert 10
  let b2 = wr(b1, 8341, (p25v_eoe_alert(0, 0, 0)==10) ? 1 : 0) in
  // 399: non-empty body (1B) -> decode_error alert 50
  let b3 = wr(b2, 8342, (p25v_eoe_alert(1, 0, 1)==50) ? 1 : 0) in
  // 400: negative body_len -> decode_error alert 50
  let b4 = wr(b3, 8343, (p25v_eoe_alert(1, 0, 0 - 1)==50) ? 1 : 0) in
  // 401: invalid state keeps eoe_seen unchanged
  let b5 = wr(b4, 8344, (p25v_eoe_next_seen(1, 0, 4)==0 && p25v_eoe_next_seen(0, 0, 0)==0) ? 1 : 0) in
  // 402: large body_len rejected with alert 50
  wr(b5, 8345, (p25v_eoe_alert(1, 0, 16384)==50) ? 1 : 0);

// 403..408: close_notify & record truncation defense (RFC 8446 §6.1)
fn run_g21c(s:ints) -> ints =
  // 403: clean close_notify (alert_level=1, desc=0) returns clean close (0)
  let c0 = wr(s, 8346, (p25v_close_status(0, 0, 0, 1, 0)==0) ? 1 : 0) in
  // 404: open connection without EOF or close_notify stays open (1)
  let c1 = wr(c0, 8347, (p25v_close_status(0, 0, 0, 0, 0)==1 && p25v_close_status(0, 0, 1, 0, 0)==1) ? 1 : 0) in
  // 405: abrupt EOF truncation without close_notify -> unexpected_eof (2)
  let c2 = wr(c1, 8348, (p25v_close_status(0, 1, 0, 0, 0)==2) ? 1 : 0) in
  // 406: post-close_notify application data rejected -> unexpected_message alert 10
  let c3 = wr(c2, 8349, (p25v_close_status(1, 0, 1, 0, 0)==10 && p25v_close_status(1, 1, 1, 1, 0)==10) ? 1 : 0) in
  // 407: fatal alert_level=2 with desc=0 not treated as clean close_notify
  let c4 = wr(c3, 8350, (p25v_close_status(0, 1, 0, 2, 0)==2) ? 1 : 0) in
  // 408: non-zero alert_desc (e.g. 10) not treated as clean close_notify
  wr(c4, 8351, (p25v_close_status(0, 1, 0, 1, 10)==2) ? 1 : 0);

// --- Phase 2.5w helpers: EncryptedExtensions, Certificate chain bounds & 0-RTT ticket-age window ---

// EncryptedExtensions (RFC 8446 §4.3.1)
// Forbidden inside EE: 51 (key_share), 43 (supported_versions), 13 (signature_algorithms), 41 (pre_shared_key)
// Returns alert code: 0=ok, 47=illegal_parameter
fn p25w_ee_ext_alert(ext_type:int, dup:int) -> int =
  (dup != 0 || ext_type < 0) ? 47 :
  ((ext_type == 51 || ext_type == 43 || ext_type == 13 || ext_type == 41) ? 47 : 0);

// Certificate chain bounds (RFC 8446 §4.4.2)
// Returns alert code: 0=ok, 47=illegal_parameter (non-empty ctx on unsolicited server cert), 50=decode_error
fn p25w_cert_chain_alert(unsolicited:int, ctx_len:int, chain_len:int, cert_size:int) -> int =
  (unsolicited == 1 && ctx_len != 0) ? 47 :
  ((ctx_len < 0 || chain_len <= 0 || chain_len > 10 || cert_size <= 0 || cert_size > 16384) ? 50 : 0);

// 0-RTT anti-replay ticket-age window (RFC 8446 §4.2.11.1 / §8)
fn p25w_abs_diff(a:int, b:int) -> int =
  a >= b ? (a - b) : (b - a);

// Returns 0=accept 0-RTT, 1=reject (stale/skew/replay)
fn p25w_zrtt_age_reject(client_age_ms:int, server_age_ms:int, seen_mask:int, nonce_bit:int) -> int =
  (client_age_ms < 0 || server_age_ms < 0 || nonce_bit <= 0) ? 1 :
  ((p25w_abs_diff(client_age_ms, server_age_ms) > 10000) ? 1 :
   (((seen_mask & nonce_bit) != 0) ? 1 : 0));

fn p25w_zrtt_age_next(client_age_ms:int, server_age_ms:int, seen_mask:int, nonce_bit:int) -> int =
  p25w_zrtt_age_reject(client_age_ms, server_age_ms, seen_mask, nonce_bit) == 0 ? (seen_mask | nonce_bit) : seen_mask;

// 409..415: EncryptedExtensions (RFC 8446 §4.3.1)
fn run_g22a(s:ints) -> ints =
  // 409: allowed EE extensions (server_name=0, alpn=16, record_size_limit=28, early_data=42)
  let a0 = wr(s, 8352, (p25w_ee_ext_alert(0, 0)==0 && p25w_ee_ext_alert(16, 0)==0 && p25w_ee_ext_alert(28, 0)==0 && p25w_ee_ext_alert(42, 0)==0) ? 1 : 0) in
  // 410: key_share (51) forbidden inside EE -> alert 47
  let a1 = wr(a0, 8353, (p25w_ee_ext_alert(51, 0)==47) ? 1 : 0) in
  // 411: supported_versions (43) forbidden inside EE -> alert 47
  let a2 = wr(a1, 8354, (p25w_ee_ext_alert(43, 0)==47) ? 1 : 0) in
  // 412: signature_algorithms (13) forbidden inside EE -> alert 47
  let a3 = wr(a2, 8355, (p25w_ee_ext_alert(13, 0)==47) ? 1 : 0) in
  // 413: pre_shared_key (41) forbidden inside EE -> alert 47
  let a4 = wr(a3, 8356, (p25w_ee_ext_alert(41, 0)==47) ? 1 : 0) in
  // 414: duplicate extension inside EE -> alert 47
  let a5 = wr(a4, 8357, (p25w_ee_ext_alert(16, 1)==47 && p25w_ee_ext_alert(0, 1)==47) ? 1 : 0) in
  // 415: negative ext_type rejected -> alert 47
  wr(a5, 8358, (p25w_ee_ext_alert(0 - 1, 0)==47) ? 1 : 0);

// 416..422: Certificate chain bounds (RFC 8446 §4.4.2)
