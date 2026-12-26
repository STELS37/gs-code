// Slteshka Migration v4 — Module 1: Compact Flat Bitfield Codec Helpers
// Pure zero-libc GS (no /, no %, no libc, zero dead helpers)

fn slt_sub_if(x:int, p:int) -> int = x >= p ? x - p : x;

fn slt_shr6_u12(x:int) -> int =
  let r1 = slt_sub_if(x, 2048) in
  let b5 = r1 != x ? 1 : 0 in
  let r2 = slt_sub_if(r1, 1024) in
  let b4 = r2 != r1 ? 1 : 0 in
  let r3 = slt_sub_if(r2, 512) in
  let b3 = r3 != r2 ? 1 : 0 in
  let r4 = slt_sub_if(r3, 256) in
  let b2 = r4 != r3 ? 1 : 0 in
  let r5 = slt_sub_if(r4, 128) in
  let b1 = r5 != r4 ? 1 : 0 in
  let b0 = r5 >= 64 ? 1 : 0 in
  b5 * 32 + b4 * 16 + b3 * 8 + b2 * 4 + b1 * 2 + b0;

fn slt_pick_v3(cur:int, dom:int, code:int) -> int =
  cur != 0 ? cur : (code != 0 ? dom * 10000 + code * 100 : 0);

fn slt_pick_gate_v3(cur:int, gid:int, code:int, limit:int) -> int =
  cur != 0 ? cur : (code < limit ? (10 + gid) * 10000 + code * 100 : 0);
// Slteshka Migration v2 — Module 2: Multi-Tenant RBAC & MFA Step-Up Gate
// Parity with slteshka_tenant_rbac_gate.gs
// Return: 0 = ALLOW, 1..6 = DENY reason code

fn slt_rbac_eval(
  same_tenant:int,
  valid_ids:int,
  actor_role:int,
  required_role:int,
  tenant_state:int,
  is_write:int,
  mfa_verified:int
) -> int
  ensures result >= 0 && result <= 6
  = (valid_ids == 0 || actor_role > 4 || required_role > 4 || tenant_state > 2) ? 1 :
    (same_tenant == 0 ? 2 :
    (tenant_state == 0 ? 3 :
    (tenant_state == 2 && is_write == 1 ? 4 :
    (actor_role < required_role ? 5 :
    (is_write == 1 && required_role >= 3 && mfa_verified == 0 ? 6 : 0)))));
// Slteshka Migration v2 — Module 3: Session Token Expiry, Idle & Rotation Gate
// Parity with slteshka_session_token_gate.gs
// Return: 0 = ALLOW, 2..6 = DENY reason code

fn slt_session_eval(
  revoked:int,
  clock_ok:int,
  ver_ok:int,
  expired:int,
  idle_exceeded:int
) -> int
  ensures result >= 0 && result <= 6
  = revoked == 1 ? 2 :
    (clock_ok == 0 ? 3 :
    (ver_ok == 0 ? 4 :
    (expired == 1 ? 5 :
    (idle_exceeded == 1 ? 6 : 0))));
// Slteshka Migration v2 — Module 4: Idempotency Replay & Rate-Limit Burst Quota
// Parity with slteshka_idempotency_replay.gs and slteshka_rate_limit_quota.gs
// Return: 0 = ALLOW, >0 = DENY reason code

fn slt_idempotency_eval(
  entry_status:int,
  is_expired:int,
  same_hash:int,
  ttl_valid:int
) -> int
  ensures result >= 0 && result <= 3
  = ttl_valid == 0 ? 1 :
    ((entry_status == 1 || entry_status == 2) && is_expired == 0 && same_hash == 0 ? 2 :
    (entry_status == 1 && is_expired == 0 && same_hash == 1 ? 3 : 0));

fn slt_quota_eval(
  used_count:int,
  req_cost:int,
  limit_cap:int,
  burst_cap:int,
  is_reset:int,
  clock_ok:int
) -> int
  ensures result >= 0 && result <= 3
  = (req_cost == 0 || limit_cap == 0) ? 1 :
    (clock_ok == 0 ? 2 :
    (let eff_used = is_reset == 1 ? 0 : used_count in
     let next_used = eff_used + req_cost in
     let total_cap = limit_cap + burst_cap in
     next_used > total_cap ? 3 : 0));
// Slteshka Migration v2 — Module 5: Webhook HMAC/Skew & Approval Quorum Gates
// Parity with slteshka_webhook_hmac_gate.gs and slteshka_approval_quorum_gate.gs
// Return: 0 = ALLOW, >0 = DENY reason code

fn slt_webhook_eval(
  endpoint_active:int,
  ip_allowed:int,
  sig_match:int,
  skew_ok:int,
  size_tier:int
) -> int
  ensures result >= 0 && result <= 6
  = endpoint_active == 0 ? 2 :
    (ip_allowed == 0 ? 3 :
    (sig_match == 0 ? 4 :
    (skew_ok == 0 ? 5 :
    (size_tier == 3 ? 6 : 0))));

fn slt_quorum_eval(
  expired:int,
  has_veto:int,
  approvals:int,
  required:int,
  risk_level:int,
  flags:int
) -> int
  ensures result >= 0 && result <= 5
  = required == 0 ? 1 :
    (expired == 1 ? 2 :
    (has_veto == 1 ? 3 :
    (flags == 1 && risk_level >= 2 ? 4 :
    (let break_glass = (flags == 2 || flags == 3) ? 1 : 0 in
     let eff_req = (break_glass == 1 && required > 1) ? 1 : required in
     approvals < eff_req ? 5 : 0))));
// Slteshka Migration v2 — Module 6: Packed Security Policy Gates #105-#116
// Derived from slteshka_security_engine_v2.gs (12 gates, 3 packed 24-bit words)

fn slt_eval_gate_v3(gid:int, bits:int) -> int
  ensures result >= 0 && result <= 5
  = let b5 = bits >= 32 ? 1 : 0 in
    let r1 = b5 == 1 ? bits - 32 : bits in
    let b4 = r1 >= 16 ? 1 : 0 in
    let r2 = b4 == 1 ? r1 - 16 : r1 in
    let b3 = r2 >= 8 ? 1 : 0 in
    let r3 = b3 == 1 ? r2 - 8 : r2 in
    let b2 = r3 >= 4 ? 1 : 0 in
    let r4 = b2 == 1 ? r3 - 4 : r3 in
    let b1 = r4 >= 2 ? 1 : 0 in
    let b0 = b1 == 1 ? r4 - 2 : r4 in
    gid == 1 ? (b1 == 1 ? 0 : (b0 == 1 ? 1 : (b5 == 1 ? 2 : (b3 == 0 ? 3 : (b2 == 0 || b4 == 0 ? 4 : 5))))) :
    (gid == 2 ? (b3 == 0 ? 0 : (b1 == 0 ? 1 : (b2 == 0 ? 2 : (b0 == 0 ? 3 : (b4 == 0 || b5 == 0 ? 4 : 5))))) :
    (gid == 3 ? (b0 == 0 ? 0 : (b4 == 1 ? 1 : (b1 == 0 ? 2 : (b2 == 0 && b3 == 0 ? 3 : (b5 == 0 ? 4 : 5))))) :
    (gid == 4 ? (b0 == 1 && b1 == 0 ? 0 : (b2 == 0 ? 1 : (b4 == 0 ? 2 : (b3 == 1 ? 3 : (b5 == 0 ? 4 : 5))))) :
    (gid == 5 ? (b0 == 1 && b1 == 0 ? 0 : (b2 == 0 ? 1 : (b3 == 0 ? 2 : (b4 == 0 ? 3 : (b5 == 0 ? 4 : 5))))) :
    (gid == 6 ? (b5 == 0 ? 0 : (b2 == 0 ? 1 : (b0 == 0 ? 2 : (b1 == 1 ? 3 : (b4 == 0 || b3 == 0 ? 4 : 5))))) :
    (gid == 7 ? (b1 == 1 ? 0 : (b4 == 1 ? 1 : (b0 == 0 ? 2 : (b2 == 1 && b3 == 0 ? 3 : (b5 == 0 ? 4 : 5))))) :
    (gid == 8 ? (b0 == 0 ? 0 : (b5 == 0 ? 1 : (b1 == 0 ? 2 : (b2 == 0 ? 3 : (b3 == 0 || b4 == 0 ? 4 : 5))))) :
    (gid == 9 ? (b4 == 1 ? 0 : (b0 == 0 || b5 == 0 ? 1 : (b1 == 0 ? 2 : (b2 == 0 ? 3 : (b3 == 1 ? 4 : 5))))) :
    (gid == 10 ? (b4 == 1 ? 0 : (b0 == 0 || b1 == 0 ? 1 : (b5 == 0 ? 2 : (b2 == 0 ? 3 : (b3 == 0 ? 4 : 5))))) :
    (gid == 11 ? (b0 == 1 ? 0 : (b1 == 1 ? 1 : (b5 == 1 ? 2 : (b2 == 0 ? 3 : (b3 == 0 || b4 == 0 ? 4 : 5))))) :
    (b2 == 0 ? 0 : (b0 == 0 || b1 == 0 ? 1 : (b4 == 1 ? 2 : (b3 == 0 ? 3 : (b5 == 0 ? 4 : 5)))))))))))))));

fn slt_quad_step_v3(cur:int, base_gid:int, word:int, limit:int) -> int =
  let w1 = slt_sub_if(word, 8388608) in
  let b11 = w1 != word ? 1 : 0 in
  let w2 = slt_sub_if(w1, 4194304) in
  let b10 = w2 != w1 ? 1 : 0 in
  let w3 = slt_sub_if(w2, 2097152) in
  let b9 = w3 != w2 ? 1 : 0 in
  let w4 = slt_sub_if(w3, 1048576) in
  let b8 = w4 != w3 ? 1 : 0 in
  let w5 = slt_sub_if(w4, 524288) in
  let b7 = w5 != w4 ? 1 : 0 in
  let lo18 = slt_sub_if(w5, 262144) in
  let b6 = lo18 != w5 ? 1 : 0 in
  let x1 = slt_sub_if(lo18, 131072) in
  let b5 = x1 != lo18 ? 1 : 0 in
  let x2 = slt_sub_if(x1, 65536) in
  let b4 = x2 != x1 ? 1 : 0 in
  let x3 = slt_sub_if(x2, 32768) in
  let b3 = x3 != x2 ? 1 : 0 in
  let x4 = slt_sub_if(x3, 16384) in
  let b2 = x4 != x3 ? 1 : 0 in
  let x5 = slt_sub_if(x4, 8192) in
  let b1 = x5 != x4 ? 1 : 0 in
  let lo12 = slt_sub_if(x5, 4096) in
  let b0 = lo12 != x5 ? 1 : 0 in
  let g3 = b5 * 32 + b4 * 16 + b3 * 8 + b2 * 4 + b1 * 2 + b0 in
  let g4 = b11 * 32 + b10 * 16 + b9 * 8 + b8 * 4 + b7 * 2 + b6 in
  let g2 = slt_shr6_u12(lo12) in
  let g1 = lo12 - g2 * 64 in
  let s1 = slt_pick_gate_v3(cur, base_gid, slt_eval_gate_v3(base_gid, g1), limit) in
  let s2 = slt_pick_gate_v3(s1, base_gid + 1, slt_eval_gate_v3(base_gid + 1, g2), limit) in
  let s3 = slt_pick_gate_v3(s2, base_gid + 2, slt_eval_gate_v3(base_gid + 2, g3), limit) in
  slt_pick_gate_v3(s3, base_gid + 3, slt_eval_gate_v3(base_gid + 3, g4), limit);
// Slteshka Migration v2 — Entry Module: Unified Security & Access-Control Engine v3
// Combines 6 core domain gates (RBAC, Session, Idempotency, Quota, Webhook, Quorum)
// + 12 packed policy gates (#105-#116) into a single pure zero-libc ELF64.
//
// Input ABI (6 non-negative int64 scalars via stdin LE, 48 bytes):
//   0: rbac_word           (0..16777215)
//   1: quota_webhook_word  (0..16777215)
//   2: quorum_word         (0..131071, bits 17..23 reserved=0)
//   3: g1_4                (0..16777215)  [#105-#108]
//   4: g5_8                (0..16777215)  [#109-#112]
//   5: g9_12               (0..16777215)  [#113-#116]
//
// Output Contract (versioned v3):
//   99000   = ERR_INVALID_INPUT (fail-closed)
//   DENY    = 3000000 + domain_id * 10000 + code * 100 + 0
//   ALLOW   = 3000000 + adv_dom   * 10000 + code * 100 + 1
//   CLEAN   = 3000051

fn slt_finalize_v3(deny:int, adv:int, enforce:int) -> int =
  enforce == 1 ?
    (deny != 0 ? 3000000 + deny : (adv != 0 ? 3000001 + adv : 3000051)) :
    (adv != 0 ? 3000001 + adv : 3000051);

fn slt_eval_rbac_sess_idem(rbac_word:int) -> int =
  let w1 = slt_sub_if(rbac_word, 8388608) in
  let b11 = w1 != rbac_word ? 1 : 0 in
  let w2 = slt_sub_if(w1, 4194304) in
  let b10 = w2 != w1 ? 1 : 0 in
  let w3 = slt_sub_if(w2, 2097152) in
  let b9 = w3 != w2 ? 1 : 0 in
  let w4 = slt_sub_if(w3, 1048576) in
  let b8 = w4 != w3 ? 1 : 0 in
  let w5 = slt_sub_if(w4, 524288) in
  let b7 = w5 != w4 ? 1 : 0 in
  let lo18 = slt_sub_if(w5, 262144) in
  let b6 = lo18 != w5 ? 1 : 0 in
  let x1 = slt_sub_if(lo18, 131072) in
  let b5 = x1 != lo18 ? 1 : 0 in
  let x2 = slt_sub_if(x1, 65536) in
  let b4 = x2 != x1 ? 1 : 0 in
  let x3 = slt_sub_if(x2, 32768) in
  let b3 = x3 != x2 ? 1 : 0 in
  let x4 = slt_sub_if(x3, 16384) in
  let b2 = x4 != x3 ? 1 : 0 in
  let x5 = slt_sub_if(x4, 8192) in
  let b1 = x5 != x4 ? 1 : 0 in
  let lo12 = slt_sub_if(x5, 4096) in
  let b0 = lo12 != x5 ? 1 : 0 in
  let g2 = slt_shr6_u12(lo12) in
  let g1 = lo12 - g2 * 64 in
  let a_r1 = slt_sub_if(g1, 32) in
  let a_role_lo = a_r1 != g1 ? 1 : 0 in
  let a_r2 = slt_sub_if(a_r1, 16) in
  let a_role_1 = a_r2 != a_r1 ? 1 : 0 in
  let a_r3 = slt_sub_if(a_r2, 8) in
  let a_role_0 = a_r3 != a_r2 ? 1 : 0 in
  let a_r4 = slt_sub_if(a_r3, 4) in
  let a_role_hi = a_r4 != a_r3 ? 1 : 0 in
  let same_tenant = slt_sub_if(a_r4, 2) in
  let valid_ids = same_tenant != a_r4 ? 1 : 0 in
  let g2a = slt_sub_if(g2, 32) in
  let mfa_v = g2a != g2 ? 1 : 0 in
  let g2b = slt_sub_if(g2a, 16) in
  let is_wr = g2b != g2a ? 1 : 0 in
  let g2c = slt_sub_if(g2b, 8) in
  let t_st1 = g2c != g2b ? 1 : 0 in
  let t_st0 = g2c >= 4 ? 1 : 0 in
  let req_hi = g2c - t_st0 * 4 in
  let actor_role = a_role_1 * 4 + a_role_0 * 2 + a_role_hi in
  let required_role = req_hi * 2 + a_role_lo in
  let c1 = slt_rbac_eval(same_tenant, valid_ids, actor_role, required_role, t_st1 * 2 + t_st0, is_wr, mfa_v) in
  let c2 = slt_session_eval(b0, b4, b3, b1, b2) in
  let c3 = slt_idempotency_eval(b8 * 2 + b7, b9, b10, b11) in
  let p1 = slt_pick_v3(0, 1, c1) in
  let p2 = slt_pick_v3(p1, 2, c2) in
  slt_pick_v3(p2, 3, c3);

fn slt_eval_quota_wh_quorum(qw_word:int, qm_lo:int) -> int =
  let w22 = slt_sub_if(qw_word, 8388608) in
  let q_b23 = w22 != qw_word ? 1 : 0 in
  let w21 = slt_sub_if(w22, 4194304) in
  let q_b22 = w21 != w22 ? 1 : 0 in
  let w20 = slt_sub_if(w21, 2097152) in
  let q_b21 = w20 != w21 ? 1 : 0 in
  let w19 = slt_sub_if(w20, 1048576) in
  let q_b20 = w19 != w20 ? 1 : 0 in
  let w18 = slt_sub_if(w19, 524288) in
  let q_b19 = w18 != w19 ? 1 : 0 in
  let w17 = slt_sub_if(w18, 262144) in
  let q_b18 = w17 != w18 ? 1 : 0 in
  let w16 = slt_sub_if(w17, 131072) in
  let q_b17 = w16 != w17 ? 1 : 0 in
  let lo16 = slt_sub_if(w16, 65536) in
  let q_b16 = lo16 != w16 ? 1 : 0 in
  let u14 = slt_sub_if(lo16, 32768) in
  let q_b15 = u14 != lo16 ? 1 : 0 in
  let u13 = slt_sub_if(u14, 16384) in
  let q_b14 = u13 != u14 ? 1 : 0 in
  let u12 = slt_sub_if(u13, 8192) in
  let q_b13 = u12 != u13 ? 1 : 0 in
  let lo12 = slt_sub_if(u12, 4096) in
  let q_b12 = lo12 != u12 ? 1 : 0 in
  let hi6 = slt_shr6_u12(lo12) in
  let used_count = lo12 - hi6 * 64 in
  let h1 = slt_sub_if(hi6, 32) in
  let q_b11 = h1 != hi6 ? 1 : 0 in
  let req_cost = slt_sub_if(h1, 16) in
  let q_b10 = req_cost != h1 ? 1 : 0 in
  let limit_cap = q_b15 * 32 + q_b14 * 16 + q_b13 * 8 + q_b12 * 4 + q_b11 * 2 + q_b10 in
  let burst_cap = q_b18 * 4 + q_b17 * 2 + q_b16 in
  let c4 = slt_quota_eval(used_count, req_cost, limit_cap, burst_cap, q_b19, q_b20) in
  let m13 = slt_sub_if(qm_lo, 16384) in
  let m_b14 = m13 != qm_lo ? 1 : 0 in
  let m12 = slt_sub_if(m13, 8192) in
  let m_b13 = m12 != m13 ? 1 : 0 in
  let lo12m = slt_sub_if(m12, 4096) in
  let m_b12 = lo12m != m12 ? 1 : 0 in
  let mhi = slt_shr6_u12(lo12m) in
  let mlo = lo12m - mhi * 64 in
  let ml4 = slt_sub_if(mlo, 32) in
  let mb5 = ml4 != mlo ? 1 : 0 in
  let ml3 = slt_sub_if(ml4, 16) in
  let mb4 = ml3 != ml4 ? 1 : 0 in
  let ml2 = slt_sub_if(ml3, 8) in
  let mb3 = ml2 != ml3 ? 1 : 0 in
  let ml1 = slt_sub_if(ml2, 4) in
  let mb2 = ml1 != ml2 ? 1 : 0 in
  let mb0 = slt_sub_if(ml1, 2) in
  let mb1 = mb0 != ml1 ? 1 : 0 in
  let c5 = slt_webhook_eval(q_b21, q_b22, q_b23, mb0, mb2 * 2 + mb1) in
  let p4 = slt_pick_v3(0, 4, c4) in
  slt_pick_v3(p4, 5, c5);

fn slt_eval_quorum_only(qm_lo:int) -> int =
  let m13 = slt_sub_if(qm_lo, 16384) in
  let m_b14 = m13 != qm_lo ? 1 : 0 in
  let m12 = slt_sub_if(m13, 8192) in
  let m_b13 = m12 != m13 ? 1 : 0 in
  let lo12 = slt_sub_if(m12, 4096) in
  let m_b12 = lo12 != m12 ? 1 : 0 in
  let hi6 = slt_shr6_u12(lo12) in
  let lo6 = lo12 - hi6 * 64 in
  let l4 = slt_sub_if(lo6, 32) in
  let m_b5 = l4 != lo6 ? 1 : 0 in
  let l3 = slt_sub_if(l4, 16) in
  let m_b4 = l3 != l4 ? 1 : 0 in
  let l2 = slt_sub_if(l3, 8) in
  let m_b3 = l2 != l3 ? 1 : 0 in
  let l1 = slt_sub_if(l2, 4) in
  let m_b2 = l1 != l2 ? 1 : 0 in
  let m_b0 = slt_sub_if(l1, 2) in
  let m_b1 = m_b0 != l1 ? 1 : 0 in
  let h4 = slt_sub_if(hi6, 32) in
  let m_b11 = h4 != hi6 ? 1 : 0 in
  let h3 = slt_sub_if(h4, 16) in
  let m_b10 = h3 != h4 ? 1 : 0 in
  let h2 = slt_sub_if(h3, 8) in
  let m_b9 = h2 != h3 ? 1 : 0 in
  let h1 = slt_sub_if(h2, 4) in
  let m_b8 = h1 != h2 ? 1 : 0 in
  let m_b6 = slt_sub_if(h1, 2) in
  let m_b7 = m_b6 != h1 ? 1 : 0 in
  let wh_skew_tier = m_b2 * 2 + m_b1 in
  let approvals = m_b7 * 4 + m_b6 * 2 + m_b5 in
  let required = m_b10 * 4 + m_b9 * 2 + m_b8 in
  let risk_level = m_b12 * 2 + m_b11 in
  let flags = m_b14 * 2 + m_b13 in
  slt_quorum_eval(m_b3, m_b4, approvals, required, risk_level, flags) + wh_skew_tier * 0 + m_b0 * 0;

// Slteshka Migration v4/v5 — Module 7: Compact Flat DLP / Secret-Leak & Anomaly Scoring
// Parity with slteshka_export_dlp_gate.gs (#70) & slteshka_session_anomaly_gate.gs (#69)
// Strictly flat fn helpers (no /, no %, no libc), direct peel via mod_codec::slt_sub_if

fn slt_eval_dlp_hi(w:int) -> int =
  let w1 = slt_sub_if(w, 8589934592) in
  let w2 = slt_sub_if(w1, 4294967296) in
  let w3 = slt_sub_if(w2, 2147483648) in
  let w4 = slt_sub_if(w3, 1073741824) in
  let w5 = slt_sub_if(w4, 536870912) in
  let w6 = slt_sub_if(w5, 268435456) in
  let w7 = slt_sub_if(w6, 134217728) in
  let w8 = slt_sub_if(w7, 67108864) in
  let w9 = slt_sub_if(w8, 33554432) in
  let w10 = slt_sub_if(w9, 16777216) in
  let w11 = slt_sub_if(w10, 8388608) in
  let w12 = slt_sub_if(w11, 4194304) in
  let w13 = slt_sub_if(w12, 2097152) in
  let w14 = slt_sub_if(w13, 1048576) in
  let c7 = w9 != w8 ? 5 :
    (w14 >= 524288 ? 1 :
    (w14 == w13 ? 2 :
    (w13 != w12 && w12 == w11 && w11 == w10 ? 3 :
    (w10 != w9 && w11 == w10 ? 4 : 0)))) in
  c7 != 0 ? 70000 + c7 * 100 :
    let eff_risk = (w6 != w5 ? 40 : 0) + (w7 != w6 ? 20 : 0) + (w8 != w7 ? 10 : 0) + (w4 != w3 ? 20 : 0) + (w3 != w2 ? 25 : 0) + (w2 != w1 ? 30 : 0) + (w1 != w ? 15 : 0) in
    let c8 = w5 != w4 ? 1 : (eff_risk >= 70 ? 3 : (eff_risk >= 40 ? 2 : 0)) in
    c8 != 0 ? 80000 + c8 * 100 : 0;

fn slt_mask_lo19(w:int) -> int =
  let w1 = slt_sub_if(w, 8589934592) in
  let w2 = slt_sub_if(w1, 4294967296) in
  let w3 = slt_sub_if(w2, 2147483648) in
  let w4 = slt_sub_if(w3, 1073741824) in
  let w5 = slt_sub_if(w4, 536870912) in
  let w6 = slt_sub_if(w5, 268435456) in
  let w7 = slt_sub_if(w6, 134217728) in
  let w8 = slt_sub_if(w7, 67108864) in
  let w9 = slt_sub_if(w8, 33554432) in
  let w10 = slt_sub_if(w9, 16777216) in
  let w11 = slt_sub_if(w10, 8388608) in
  let w12 = slt_sub_if(w11, 4194304) in
  let w13 = slt_sub_if(w12, 2097152) in
  let w14 = slt_sub_if(w13, 1048576) in
  slt_sub_if(w14, 524288);
// Slteshka Migration v5 — Module 8: Compact Flat Egress/Exfil & Artifact Signing Gates
// Parity with slteshka_k8s_netpol_egress_gate.gs + exfil volume window (Domain 9)
// and slteshka_artifact_signing_gate.gs (Domain 10)
// Strictly flat fn helpers (no /, no %, no libc), direct peel via mod_codec::slt_sub_if

fn slt_eval_v5_hi(w:int) -> int =
  let w1 = slt_sub_if(w, 281474976710656) in
  let w2 = slt_sub_if(w1, 140737488355328) in
  let w3 = slt_sub_if(w2, 70368744177664) in
  let w4 = slt_sub_if(w3, 35184372088832) in
  let w5 = slt_sub_if(w4, 17592186044416) in
  let w6 = slt_sub_if(w5, 8796093022208) in
  let w7 = slt_sub_if(w6, 4398046511104) in
  let w8 = slt_sub_if(w7, 2199023255552) in
  let w9 = slt_sub_if(w8, 1099511627776) in
  let w10 = slt_sub_if(w9, 549755813888) in
  let w11 = slt_sub_if(w10, 274877906944) in
  let w12 = slt_sub_if(w11, 137438953472) in
  let c9 = w12 < 68719476736 ? 1 :
    (w8 != w7 ? 2 :
    (w12 == w11 ? 3 :
    (w11 != w10 ? 4 :
    (w10 == w9 ? 5 :
    (w9 == w8 ? 6 :
    (w7 != w6 ? 7 : 0)))))) in
  c9 != 0 ? 90000 + c9 * 100 :
    let c10 = w4 != w3 ? 1 :
      (w1 != w && (w6 == w5 || w5 == w4) ? 2 :
      (w6 == w5 && w2 != w1 ? 3 :
      (w6 != w5 && w5 == w4 ? 4 :
      (w6 == w5 ? 5 :
      (w3 != w2 ? 6 : 0))))) in
    c10 != 0 ? 100000 + c10 * 100 : 0;

fn slt_mask_lo35(w:int) -> int =
  let w1 = slt_sub_if(w, 281474976710656) in
  let w2 = slt_sub_if(w1, 140737488355328) in
  let w3 = slt_sub_if(w2, 70368744177664) in
  let w4 = slt_sub_if(w3, 35184372088832) in
  let w5 = slt_sub_if(w4, 17592186044416) in
  let w6 = slt_sub_if(w5, 8796093022208) in
  let w7 = slt_sub_if(w6, 4398046511104) in
  let w8 = slt_sub_if(w7, 2199023255552) in
  let w9 = slt_sub_if(w8, 1099511627776) in
  let w10 = slt_sub_if(w9, 549755813888) in
  let w11 = slt_sub_if(w10, 274877906944) in
  let w12 = slt_sub_if(w11, 137438953472) in
  let w13 = slt_sub_if(w12, 68719476736) in
  slt_sub_if(w13, 34359738368);
// Slteshka Migration v6 — Module 9: Compact Flat Privilege Escalation & Runtime Integrity
// Domain 11: RBAC & privilege escalation detector (role change, sudo/root flags, temp token expiry)
// Domain 12: runtime/image integrity control (digest mismatch, unsigned layer, drift detector)
// Strictly flat fn helpers (no /, no %, no libc), direct peel via mod_codec::slt_sub_if
// Encoded as 230000 + c11*100 and 240000 + c12*100 (collision-free with gates g1..g12 in 110000..220500)

fn slt_eval_v6_hi(w:int) -> int
  ensures result >= 0 && result <= 240500
  =
  let w1 = slt_sub_if(w, 2305843009213693952) in
  let w2 = slt_sub_if(w1, 1152921504606846976) in
  let w3 = slt_sub_if(w2, 576460752303423488) in
  let w4 = slt_sub_if(w3, 288230376151711744) in
  let w5 = slt_sub_if(w4, 144115188075855872) in
  let w6 = slt_sub_if(w5, 72057594037927936) in
  let w7 = slt_sub_if(w6, 36028797018963968) in
  let w8 = slt_sub_if(w7, 18014398509481984) in
  let w9 = slt_sub_if(w8, 9007199254740992) in
  let w10 = slt_sub_if(w9, 4503599627370496) in
  let c11 = w8 != w7 && w7 == w6 ? 1 :
    (w6 != w5 ? 2 :
    (w10 >= 2251799813685248 && w10 != w9 && w7 == w6 ? 3 :
    (w9 != w8 && w7 == w6 ? 4 :
    (w10 >= 2251799813685248 && w10 != w9 ? 5 :
    (w9 != w8 || w8 != w7 ? 6 : 0))))) in
  c11 != 0 ? 230000 + c11 * 100 :
    let c12 = w5 == w4 ? 1 :
      (w4 == w3 ? 2 :
      (w3 != w2 ? 3 :
      (w1 == w ? 4 :
      (w2 == w1 ? 5 : 0)))) in
    c12 != 0 ? 240000 + c12 * 100 : 0;

fn slt_mask_lo50(w:int) -> int
  ensures result >= 0
  =
  let w1 = slt_sub_if(w, 2305843009213693952) in
  let w2 = slt_sub_if(w1, 1152921504606846976) in
  let w3 = slt_sub_if(w2, 576460752303423488) in
  let w4 = slt_sub_if(w3, 288230376151711744) in
  let w5 = slt_sub_if(w4, 144115188075855872) in
  let w6 = slt_sub_if(w5, 72057594037927936) in
  let w7 = slt_sub_if(w6, 36028797018963968) in
  let w8 = slt_sub_if(w7, 18014398509481984) in
  let w9 = slt_sub_if(w8, 9007199254740992) in
  let w10 = slt_sub_if(w9, 4503599627370496) in
  let w11 = slt_sub_if(w10, 2251799813685248) in
  slt_sub_if(w11, 1125899906842624);
// Slteshka Migration v7 — Module 10: Compact Flat SBOM Integrity & Burst Auto-Quarantine
// Domain 13 (250100..250600): rbac_word bits 26..31 (enabled by rbac_word bit 25 = 33554432)
// Domain 14 (260100..260500): quota_webhook_word bits 26..31 (enabled by qw bit 25 = 33554432)
// Strictly flat fn helpers (no /, no %, no libc), direct peel via mod_codec::slt_sub_if

fn slt_eval_d13_sbom(w:int) -> int
  ensures result >= 0 && result <= 250600
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c13 = w5 == w4 ? 1 :
    (w2 != w1 ? 2 :
    (w5 < 67108864 ? 3 :
    (w4 == w3 ? 4 :
    (w3 == w2 ? 5 :
    (w1 == w ? 6 : 0))))) in
  c13 != 0 ? 250000 + c13 * 100 : 0;

fn slt_eval_d14_quarantine(w:int) -> int
  ensures result >= 0 && result <= 260500
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c14 = w5 != w4 && w1 == w ? 1 :
    (w4 != w3 && w1 == w ? 2 :
    (w5 < 67108864 ? 0 : (w2 != w1 ? 3 : 4))) in
  c14 != 0 ? 260000 + c14 * 100 : (w3 != w2 ? 260500 : 0);

fn slt_mask_lo25_u32(w:int) -> int
  ensures result >= 0
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let w6 = slt_sub_if(w5, 67108864) in
  slt_sub_if(w6, 33554432);
// Slteshka Migration v8 — Module 11: Compact Flat mTLS Key Rotation & Tenant Egress Rate-Cap
// Domain 15 (270100..270600): g1_4 bits 26..31 (enabled by g1_4 bit 25 = 33554432)
// Domain 16 (280100..280600): g5_8 bits 26..31 (enabled by g5_8 bit 25 = 33554432)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d15_mtls(w:int) -> int
  ensures result >= 0 && result <= 270600
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c15 = w4 != w3 ? 1 :
    (w5 < 67108864 ? 2 :
    (w5 == w4 ? 3 :
    (w1 == w ? 4 :
    (w3 != w2 ? 5 :
    (w2 != w1 ? 6 : 0))))) in
  c15 != 0 ? 270000 + c15 * 100 : 0;

fn slt_eval_d16_egress_cap(w:int) -> int
  ensures result >= 0 && result <= 280600
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c16 = w2 != w1 ? 1 :
    (w5 < 67108864 && w1 == w ? 2 :
    (w5 == w4 ? 3 :
    (w4 != w3 ? 4 :
    (w3 != w2 ? 5 :
    (w5 < 67108864 ? 6 : 0))))) in
  c16 != 0 ? 280000 + c16 * 100 : 0;
// Slteshka Migration v9 — Module 12: Compact Flat Config Drift-Lock & Anti-Bruteforce Guard
// Domain 17 (290100..290300): g9_12 bits 26..28 (cfg_sig_ok, cfg_hash_ok, drift_lock_broken)
// Domain 18 (300100..300300): g9_12 bits 29..31 (subnet_blocked, cred_stuffing, auth_cooldown)
// Enabled by g9_12 bit 25 = 33554432; bit 24 = 16777216 is sentinel -> 99000
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d17_cfg_drift(w:int) -> int
  ensures result >= 0 && result <= 290300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c17 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 != w3 ? 3 : 0)) in
  c17 != 0 ? 290000 + c17 * 100 : 0;

fn slt_eval_d18_bruteforce(w:int) -> int
  ensures result >= 0 && result <= 300300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c18 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c18 != 0 ? 300000 + c18 * 100 : 0;
// Slteshka Migration v10 — Module 13: Compact Flat SSRF/DNS-Pinning & Egress DLP Secret-Redaction Guard
// ABI extension: 7th scalar v10_word (0 = disabled exact v9 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 19 (310100..310300): v10_word bits 1..3 (ssrf_metadata_hit, ssrf_private_net, dns_pin_ok)
// Domain 20 (320100..320300): v10_word bits 4..6 (secret_leak_hit, payload_signed_ok, redaction_ok)
// Strictly flat fn helpers (no /, no %, no libc)

fn slt_eval_v10_valid(w:int) -> int
  ensures result == 0 || result == 1
  =
  w == 0 ? 1 :
  (w < 0 || w > 127 ? 0 :
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  u6 == 1 ? 1 : 0);

fn slt_eval_d19_ssrf(w:int) -> int
  ensures result >= 0 && result <= 310300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c19 = u6 != u5 ? 1 :
    (u5 != u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c19 != 0 ? 310000 + c19 * 100 : 0;

fn slt_eval_d20_dlp_redact(w:int) -> int
  ensures result >= 0 && result <= 320300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c20 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c20 != 0 ? 320000 + c20 * 100 : 0;
// Slteshka Migration v11 — Module 14: Compact Flat Supply-Chain Hash-Pinning & Kill-Switch Burst Guard
// Reuses 7th scalar v10_word bits 25..31 (bit 25 = 33554432 enables v11; bit 24 & bits 7..23 must be 0 -> 99000)
// Domain 21 (330100..330300): v10_word bits 26..28 (artifact_signed_ok, hash_pin_ok, provenance_ok)
// Domain 22 (340100..340300): v10_word bits 29..31 (kill_switch_on, anomaly_burst, ks_cooldown_active)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d21_supply_pin(w:int) -> int
  ensures result >= 0 && result <= 330300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c21 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c21 != 0 ? 330000 + c21 * 100 : 0;

fn slt_eval_d22_killswitch(w:int) -> int
  ensures result >= 0 && result <= 340300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c22 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c22 != 0 ? 340000 + c22 * 100 : 0;
// Slteshka Migration v12 — Module 15: Compact Flat CRL/OCSP-Stapling & Cross-Tenant Sandbox Guard
// ABI extension: 8th scalar v12_word (0 = disabled exact v11 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 23 (350100..350300): v12_word bits 1..3 (crl_revoked, ocsp_staple_ok, pin_epoch_ok)
// Domain 24 (360100..360300): v12_word bits 4..6 (cross_tenant_hit, sandbox_bound_ok, ns_isolated_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d23_crl_ocsp(w:int) -> int
  ensures result >= 0 && result <= 350300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c23 = u6 != u5 ? 1 :
    (u5 == u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c23 != 0 ? 350000 + c23 * 100 : 0;

fn slt_eval_d24_tenant_sandbox(w:int) -> int
  ensures result >= 0 && result <= 360300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c24 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c24 != 0 ? 360000 + c24 * 100 : 0;
// Slteshka Migration v13 — Module 16: Compact Flat Integrity/Attestation Gate & Rate-Burst Containment
// Reuses 8th scalar v12_word bits 25..31 (bit 25 = 33554432 enables v13; bit 24 & bits 7..23 must be 0 -> 99000)
// Domain 25 (370100..370300): v12_word bits 26..28 (attest_sig_ok, pcr_quote_ok, enclave_fresh_ok)
// Domain 26 (380100..380300): v12_word bits 29..31 (burst_contain_on, rate_anomaly_hit, quarantine_hold)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d25_attest(w:int) -> int
  ensures result >= 0 && result <= 370300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c25 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c25 != 0 ? 370000 + c25 * 100 : 0;

fn slt_eval_d26_burst_contain(w:int) -> int
  ensures result >= 0 && result <= 380300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c26 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c26 != 0 ? 380000 + c26 * 100 : 0;
// Slteshka Migration v14 — Module 17: Compact Flat Policy-Drift/Sig-Lock & Exfil-Channel Guard
// ABI extension: 9th scalar v14_word (0 = disabled exact v13 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 27 (390100..390300): v14_word bits 1..3 (pol_drift_hit, cfg_sig_lock_ok, pol_epoch_ok)
// Domain 28 (400100..400300): v14_word bits 4..6 (exfil_chan_hit, out_win_ok, dns_tunnel_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d27_policy_drift(w:int) -> int
  ensures result >= 0 && result <= 390300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c27 = u6 != u5 ? 1 :
    (u5 == u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c27 != 0 ? 390000 + c27 * 100 : 0;

fn slt_eval_d28_exfil_win(w:int) -> int
  ensures result >= 0 && result <= 400300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c28 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c28 != 0 ? 400000 + c28 * 100 : 0;
// Slteshka Migration v15 — Module 18: Compact Flat SBOM Hash-Pin/Provenance & Syscall-Budget/Priv-Drop Guard
// Reuses 9th scalar v14_word bits 25..31 (bit 25 = 33554432 enables v15; bit 24 & bits 7..23 must be 0 -> 99000)
// Domain 29 (410100..410300): v14_word bits 26..28 (sbom_pin_ok, build_prov_ok, repro_hash_ok)
// Domain 30 (420100..420300): v14_word bits 29..31 (syscall_over, priv_drop_miss, seccomp_breach)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d29_sbom_prov(w:int) -> int
  ensures result >= 0 && result <= 410300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c29 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c29 != 0 ? 410000 + c29 * 100 : 0;

fn slt_eval_d30_syscall_priv(w:int) -> int
  ensures result >= 0 && result <= 420300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c30 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c30 != 0 ? 420000 + c30 * 100 : 0;
// Slteshka Migration v16 — Module 19: Compact Flat Memory-Integrity/ROP-Canary & IPC-Boundary/Peer-Cred Seal
// ABI extension: 10th scalar v16_word (0 = disabled exact v15 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 31 (430100..430300): v16_word bits 1..3 (rop_canary_bad, stack_guard_ok, cfi_seal_ok)
// Domain 32 (440100..440300): v16_word bits 4..6 (ipc_bound_hit, peer_cred_ok, sbx_epoch_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d31_mem_rop(w:int) -> int
  ensures result >= 0 && result <= 430300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c31 = u6 != u5 ? 1 :
    (u5 == u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c31 != 0 ? 430000 + c31 * 100 : 0;

fn slt_eval_d32_ipc_seal(w:int) -> int
  ensures result >= 0 && result <= 440300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c32 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c32 != 0 ? 440000 + c32 * 100 : 0;
// Slteshka Migration v17 — Module 20: Compact Flat Audit-Chain/Log-Seal & Key-Rotation/Replay-Window Guard
// Reuses 10th scalar v16_word bits 25..31 (bit 25 = 33554432 enables v17; bits 7..24 must be 0 -> 99000)
// Domain 33 (450100..450300): v16_word bits 26..28 (audit_chain_ok, log_seal_ok, seq_lock_ok)
// Domain 34 (460100..460300): v16_word bits 29..31 (keyrot_overdue, nonce_reuse, replay_win_hit)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d33_audit_chain(w:int) -> int
  ensures result >= 0 && result <= 450300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c33 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c33 != 0 ? 450000 + c33 * 100 : 0;

fn slt_eval_d34_keyrot_replay(w:int) -> int
  ensures result >= 0 && result <= 460300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c34 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c34 != 0 ? 460000 + c34 * 100 : 0;
// Slteshka Migration v18 — Module 21: Compact Flat Firmware/Measured-Boot PCR & Enclave-Attest Guard
// ABI extension: 11th scalar v18_word (0 = disabled exact v17 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 35 (470100..470300): v18_word bits 1..3 (pcr_chain_ok, sboot_lock_ok, fw_sig_ok)
// Domain 36 (480100..480300): v18_word bits 4..6 (enclave_dbg_on, quote_fresh_ok, tcb_rev_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d35_fw_pcr(w:int) -> int
  ensures result >= 0 && result <= 470300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c35 = u6 == u5 ? 1 :
    (u5 == u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c35 != 0 ? 470000 + c35 * 100 : 0;

fn slt_eval_d36_enclave_attest(w:int) -> int
  ensures result >= 0 && result <= 480300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c36 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c36 != 0 ? 480000 + c36 * 100 : 0;
// Slteshka Migration v19 — Module 22: Compact Flat Kmod/eBPF Verifier & DMA/IOMMU Isolation Guard
// Reuses 11th scalar v18_word bits 25..31 (bit 25 = 33554432 enables v19; bits 7..24 must be 0 -> 99000)
// Domain 37 (490100..490300): v18_word bits 26..28 (ebpf_verif_ok, kmod_sig_ok, kmod_lock_ok)
// Domain 38 (500100..500300): v18_word bits 29..31 (iommu_bypass, dma_remap_miss, pcie_pt_breach)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d37_kmod_ebpf(w:int) -> int
  ensures result >= 0 && result <= 490300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c37 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c37 != 0 ? 490000 + c37 * 100 : 0;

fn slt_eval_d38_iommu_dma(w:int) -> int
  ensures result >= 0 && result <= 500300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c38 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c38 != 0 ? 500000 + c38 * 100 : 0;
// Slteshka Migration v20 — Module 23: Compact Flat TLS-Pin/mTLS-Expiry & HW-Watchdog/Tamper Guard
// ABI extension: 12th scalar v20_word (0 = disabled exact v19 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 39 (510100..510300): v20_word bits 1..3 (tls_pin_ok, mtls_exp_ok, cipher_ok)
// Domain 40 (520100..520300): v20_word bits 4..6 (tamper_latch, wdt_ok, thermal_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d39_tls_egress(w:int) -> int
  ensures result >= 0 && result <= 510300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c39 = u6 == u5 ? 1 :
    (u5 == u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c39 != 0 ? 510000 + c39 * 100 : 0;

fn slt_eval_d40_hw_wdt(w:int) -> int
  ensures result >= 0 && result <= 520300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c40 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c40 != 0 ? 520000 + c40 * 100 : 0;
// Slteshka Migration v21 — Module 24: Compact Flat Cgroup-v2/Namespace & Sigstore/Rekor Freshness Guard
// Reuses 12th scalar v20_word bits 25..31 (bit 25 = 33554432 enables v21; bits 7..24 must be 0 -> 99000)
// Domain 41 (530100..530300): v20_word bits 26..28 (cgroup2_ok, ns_iso_ok, cap_drop_ok)
// Domain 42 (540100..540300): v20_word bits 29..31 (rekor_stale, cosign_bad, slsa_miss)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d41_cgroup_ns(w:int) -> int
  ensures result >= 0 && result <= 530300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c41 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c41 != 0 ? 530000 + c41 * 100 : 0;

fn slt_eval_d42_sigstore_rekor(w:int) -> int
  ensures result >= 0 && result <= 540300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c42 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c42 != 0 ? 540000 + c42 * 100 : 0;
// Slteshka Migration v22 — Module 25: Compact Flat MTE/PAC/Shadow-Stack & Secrets-Zeroize/Constant-Time Guard
// ABI extension: 13th scalar v22_word (0 = disabled exact v21 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 43 (550100..550300): v22_word bits 1..3 (mte_tag_ok, pac_sig_ok, shstk_ok)
// Domain 44 (560100..560300): v22_word bits 4..6 (zeroize_miss, ct_ok, cflush_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d43_mte_pac(w:int) -> int
  ensures result >= 0 && result <= 550300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c43 = u6 == u5 ? 1 :
    (u5 == u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c43 != 0 ? 550000 + c43 * 100 : 0;

fn slt_eval_d44_zeroize_ct(w:int) -> int
  ensures result >= 0 && result <= 560300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c44 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c44 != 0 ? 560000 + c44 * 100 : 0;
// Slteshka Migration v23 — Module 26: Compact Flat TEE Attestation/Quote & Merkle-Log/Clock-Rollback Guard
// Reuses 13th scalar v22_word bits 25..31 (bit 25 = 33554432 enables v23; bits 7..24 must be 0 -> 99000)
// Domain 45 (570100..570300): v22_word bits 26..28 (tee_att_ok, tee_qt_ok, tee_mrs_ok)
// Domain 46 (580100..580300): v22_word bits 29..31 (merkle_bad, clk_rollbk, log_trunc)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d45_tee_attest(w:int) -> int
  ensures result >= 0 && result <= 570300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c45 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c45 != 0 ? 570000 + c45 * 100 : 0;

fn slt_eval_d46_merkle_clock(w:int) -> int
  ensures result >= 0 && result <= 580300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c46 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c46 != 0 ? 580000 + c46 * 100 : 0;
// Slteshka Migration v24 — Module 27: Compact Flat Post-Quantum/Hybrid-KEM & Live-Patch/Kernel-Taint Guard
// Adds 14th scalar v24_word (0 = exact v23 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 47 (590100..590300): v24_word bits 1..3 (pqc_kem_ok, hyb_kex_ok, pq_sig_ok)
// Domain 48 (600100..600300): v24_word bits 4..6 (lp_sig_miss, ktaint_ok, rt_att_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d47_pqc_kem(w:int) -> int
  ensures result >= 0 && result <= 590300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c47 = u6 == u5 ? 1 :
    (u5 == u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c47 != 0 ? 590000 + c47 * 100 : 0;

fn slt_eval_d48_livepatch_taint(w:int) -> int
  ensures result >= 0 && result <= 600300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c48 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c48 != 0 ? 600000 + c48 * 100 : 0;
// Slteshka Migration v25 — Module 28 (Jubilee 50 Domains): Compact Flat SBOM/SLSA Reproducible-Build & Cross-Border Residency/DLP Watermark Guard
// Reuses 14th scalar v24_word bits 25..31 (bit 25 = 33554432 enables v25; bits 7..24 must be 0 -> 99000)
// Domain 49 (610100..610300): v24_word bits 26..28 (sbom_ok, slsa_ok, repro_ok)
// Domain 50 (620100..620300): v24_word bits 29..31 (res_viol, wm_miss, m50_lock)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d49_slsa_repro(w:int) -> int
  ensures result >= 0 && result <= 610300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c49 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c49 != 0 ? 610000 + c49 * 100 : 0;

fn slt_eval_d50_residency_wm(w:int) -> int
  ensures result >= 0 && result <= 620300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c50 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c50 != 0 ? 620000 + c50 * 100 : 0;
// Slteshka Migration v26 — Module 29 (52 Domains): Compact Flat GPU/DMA IOMMU/PCIe-ACS & eBPF/LSM Hook Tamper Guard
// Adds 15th scalar v26_word (0 = exact v25 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 51 (630100..630300): v26_word bits 1..3 (gpu_iommu_ok, dma_iso_ok, pcie_acs_ok)
// Domain 52 (640100..640300): v26_word bits 4..6 (ebpf_vrf_bad, lsm_hook_ok, bpf_sig_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d51_gpu_iommu(w:int) -> int
  ensures result >= 0 && result <= 630300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let u4 = slt_sub_if(u3, 8) in
  let u5 = slt_sub_if(u4, 4) in
  let u6 = slt_sub_if(u5, 2) in
  let c51 = u6 == u5 ? 1 :
    (u5 == u4 ? 2 :
    (u4 == u3 ? 3 : 0)) in
  c51 != 0 ? 630000 + c51 * 100 : 0;

fn slt_eval_d52_ebpf_lsm(w:int) -> int
  ensures result >= 0 && result <= 640300
  =
  let u1 = slt_sub_if(w, 64) in
  let u2 = slt_sub_if(u1, 32) in
  let u3 = slt_sub_if(u2, 16) in
  let c52 = u3 != u2 ? 1 :
    (u2 == u1 ? 2 :
    (u1 == w ? 3 : 0)) in
  c52 != 0 ? 640000 + c52 * 100 : 0;
// Slteshka Migration v27 — Module 30 (54 Domains): Compact Flat HSM/KMS Rotation-Epoch & DNSSEC/mTLS Staple Guard
// Reuses 15th scalar v26_word bits 25..31 (bit 25 = 33554432 enables v27; bits 7..24 must be 0 -> 99000)
// Domain 53 (650100..650300): v26_word bits 26..28 (hsm_ep_ok, kms_rot_ok, split_q_ok)
// Domain 54 (660100..660300): v26_word bits 29..31 (dnssec_bad, staple_exp, tls_dg)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d53_hsm_kms(w:int) -> int
  ensures result >= 0 && result <= 650300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let w4 = slt_sub_if(w3, 268435456) in
  let w5 = slt_sub_if(w4, 134217728) in
  let c53 = w5 < 67108864 ? 1 :
    (w5 == w4 ? 2 :
    (w4 == w3 ? 3 : 0)) in
  c53 != 0 ? 650000 + c53 * 100 : 0;

fn slt_eval_d54_dnssec_staple(w:int) -> int
  ensures result >= 0 && result <= 660300
  =
  let w1 = slt_sub_if(w, 2147483648) in
  let w2 = slt_sub_if(w1, 1073741824) in
  let w3 = slt_sub_if(w2, 536870912) in
  let c54 = w3 != w2 ? 1 :
    (w2 != w1 ? 2 :
    (w1 != w ? 3 : 0)) in
  c54 != 0 ? 660000 + c54 * 100 : 0;
// Slteshka Migration v28 — Module 31 (56 Domains): Compact Flat Seccomp-BPF/UserNS & Confidential-Computing Quote Guard
// Reuses 15th scalar v26_word bits 33..39 (bit 33 = 8589934592 enables v28; bit 32 = 4294967296 stays fail-closed -> 99000)
// Keeps 15-scalar ABI (120 B stdin) due to S5 hard cap (--scalars <= 15); 100% exact 2,432/2,432 v27 compatibility
// Domain 55 (670100..670300): v26_word bits 34..36 (seccomp_ok, userns_ok, rootless_ok)
// Domain 56 (680100..680300): v26_word bits 37..39 (cc_qt_stale, cc_meas_ok, cc_tcb_ok)
// Strictly flat fn helpers (no /, no %, no libc)

fn slt_mask_lo33(w:int) -> int
  ensures result >= 0 && result <= 8589934591
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let a6 = slt_sub_if(a5, 17179869184) in
  slt_sub_if(a6, 8589934592);

fn slt_eval_d55_seccomp_userns(w:int) -> int
  ensures result >= 0 && result <= 670300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c55 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c55 != 0 ? 670000 + c55 * 100 : 0;

fn slt_eval_d56_cc_attest(w:int) -> int
  ensures result >= 0 && result <= 680300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let c56 = a3 != a2 ? 1 :
    (a2 == a1 ? 2 :
    (a1 == w ? 3 : 0)) in
  c56 != 0 ? 680000 + c56 * 100 : 0;
// Slteshka Migration v29 — Module 32 (58 Domains): Compact Flat CXL/SPDM IDE & IMA/EVM Verity Guard
// Reuses 15th scalar v26_word bits 41..47 (bit 41 = 2199023255552 enables v29; bit 40 = 1099511627776 stays fail-closed -> 99000)
// Keeps 15-scalar ABI (120 B stdin) due to S5 hard cap (--scalars <= 15); 100% exact 2,518/2,518 v28 compatibility
// Domain 57 (690100..690300): v26_word bits 42..44 (cxl_ide_ok, spdm_ok, pcie_aer_ok)
// Domain 58 (700100..700300): v26_word bits 45..47 (ima_mismatch, evm_ok, verity_ok)
// Strictly flat fn helpers (no /, no %, no libc)

fn slt_mask_lo41(w:int) -> int
  ensures result >= 0 && result <= 2199023255551
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let a6 = slt_sub_if(a5, 4398046511104) in
  slt_sub_if(a6, 2199023255552);

fn slt_eval_d57_cxl_spdm(w:int) -> int
  ensures result >= 0 && result <= 690300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c57 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c57 != 0 ? 690000 + c57 * 100 : 0;

fn slt_eval_d58_ima_verity(w:int) -> int
  ensures result >= 0 && result <= 700300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let c58 = a3 != a2 ? 1 :
    (a2 == a1 ? 2 :
    (a1 == w ? 3 : 0)) in
  c58 != 0 ? 700000 + c58 * 100 : 0;
// Slteshka Migration v30 (Jubilee 60 Domains) — Module 33: Compact Flat HW-RoT/Fuse & PQC-Audit/AirGap Quorum Guard
// Reuses 15th scalar v26_word bits 49..55 (bit 49 = 562949953421312 enables v30; bit 48 = 281474976710656 stays fail-closed -> 99000)
// Keeps 15-scalar ABI (120 B stdin) due to S5 hard cap (--scalars <= 15); 100% exact 2,604/2,604 v29 compatibility
// Domain 59 (710100..710300): v26_word bits 50..52 (rot_ok, rollback_ok, fuse_ok)
// Domain 60 (720100..720300): v26_word bits 53..55 (pqc_sig_stale, airgap_ok, recov_quorum_ok)
// Strictly flat fn helpers (no /, no %, no libc; safely within positive signed int64)

fn slt_mask_lo49(w:int) -> int
  ensures result >= 0 && result <= 562949953421311
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let a6 = slt_sub_if(a5, 1125899906842624) in
  slt_sub_if(a6, 562949953421312);

fn slt_eval_d59_rot_fuse(w:int) -> int
  ensures result >= 0 && result <= 710300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c59 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c59 != 0 ? 710000 + c59 * 100 : 0;

fn slt_eval_d60_pqc_airgap(w:int) -> int
  ensures result >= 0 && result <= 720300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let c60 = a3 != a2 ? 1 :
    (a2 == a1 ? 2 :
    (a1 == w ? 3 : 0)) in
  c60 != 0 ? 720000 + c60 * 100 : 0;
// Slteshka Migration v31 (62 Domains) — Module 34: Compact Flat Kernel Lockdown/ModSig & SPIFFE/SVID Guard
// Safe overflow-free expansion: v26_word bit 56 (72057594037927936) stays fail-closed -> 99000
// Reuses free upper bits of 14th scalar v24_word bits 33..39 (bit 33 = 8589934592 enables v31; bit 32 = 4294967296 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo33 from mod_seccomp_cc_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 61 (730100..730300): v24_word bits 34..36 (lockdown_ok, modsig_ok, ebpf_hard_ok)
// Domain 62 (740100..740300): v24_word bits 37..39 (svid_stale, spiffe_pin_ok, rev_feed_ok)
// Strictly flat fn helpers (no /, no %, no libc; zero signed int64 overflow risk)

fn slt_eval_d61_lockdown_modsig(w:int) -> int
  ensures result >= 0 && result <= 730300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c61 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c61 != 0 ? 730000 + c61 * 100 : 0;

fn slt_eval_d62_spiffe_svid(w:int) -> int
  ensures result >= 0 && result <= 740300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let c62 = a3 != a2 ? 1 :
    (a2 == a1 ? 2 :
    (a1 == w ? 3 : 0)) in
  c62 != 0 ? 740000 + c62 * 100 : 0;
// Slteshka Migration v32 (64 Domains) — Module 35: Compact Flat AI-Enclave/Weight-Pin & KASAN/ECC Containment Guard
// Reuses free upper bits of 14th scalar v24_word bits 41..47 (bit 41 = 2199023255552 enables v32; bit 40 = 1099511627776 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo41 from mod_cxl_ima_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 63 (750100..750300): v24_word bits 42..44 (ai_enc_ok, weight_pin_ok, prompt_iso_ok)
// Domain 64 (760100..760300): v24_word bits 45..47 (kasan_hit, hw_ecc_ok, panic_seal_ok)
// Strictly flat fn helpers (no /, no %, no libc; zero signed int64 overflow risk)

fn slt_eval_d63_ai_enclave(w:int) -> int
  ensures result >= 0 && result <= 750300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c63 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c63 != 0 ? 750000 + c63 * 100 : 0;

fn slt_eval_d64_kasan_ecc(w:int) -> int
  ensures result >= 0 && result <= 760300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let c64 = a3 != a2 ? 1 :
    (a2 == a1 ? 2 :
    (a1 == w ? 3 : 0)) in
  c64 != 0 ? 760000 + c64 * 100 : 0;
// Slteshka Migration v33 (66 Domains) — Module 36: Compact Flat Multi-Cloud KMS/BYOK & Schema-Drift/Nonce Guard
// Reuses free upper bits of 14th scalar v24_word bits 49..55 (bit 49 = 562949953421312 enables v33; bit 48 = 281474976710656 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo49 from mod_rot_pqc60_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 65 (770100..770300): v24_word bits 50..52 (kms_env_ok, byok_pin_ok, geo_kms_ok)
// Domain 66 (780100..780300): v24_word bits 53..55 (schema_drift, nonce_ok, rate_burst_ok)
// Strictly flat fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d65_kms_byok(w:int) -> int
  ensures result >= 0 && result <= 770300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c65 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c65 != 0 ? 770000 + c65 * 100 : 0;

fn slt_eval_d66_schema_nonce(w:int) -> int
  ensures result >= 0 && result <= 780300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let c66 = a3 != a2 ? 1 :
    (a2 == a1 ? 2 :
    (a1 == w ? 3 : 0)) in
  c66 != 0 ? 780000 + c66 * 100 : 0;

// Slteshka Migration v34 (68 Domains) — Module 37: Compact Flat Cosign/Rekor & Raft Split-Brain Fence Guard
// Safe overflow-free expansion: v24_word bit 56 & v26_word bit 56 stay fail-closed -> 99000
