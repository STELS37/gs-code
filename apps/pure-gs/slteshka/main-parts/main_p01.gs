import std/bits
// Pillar 5 Zero-MD Self-Describing Semantic Layer (+0 B ELF64 parity):

enum SlteshkaVerdict {
  NegWordReject = 99000,
  ZeroBaseline = 3010101
}

topology SlteshkaCore {
  node SecurityIngress;
  node PolicyEvaluators;
  edge SecurityIngress -> PolicyEvaluators;
  edge PolicyEvaluators -> PolicyEvaluators;
  forbid PolicyEvaluators -> SecurityIngress;
}

machine SlteshkaSecurityFsm {
  state RequestIn, TenantRbac, MfaStepUp, QuotaCheck, Allowed, Denied;
  initial RequestIn;
  terminal Allowed, Denied;
  transition RequestIn -> TenantRbac on ValidWord;
  transition RequestIn -> Denied on NegWordReject;
  transition TenantRbac -> MfaStepUp on WriteHighRole;
  transition TenantRbac -> QuotaCheck on ReadOrLowRole;
  transition TenantRbac -> Denied on RbacDeny;
  transition MfaStepUp -> QuotaCheck on MfaVerified;
  transition MfaStepUp -> Denied on MfaMissing;
  transition QuotaCheck -> Allowed on WithinQuota;
  transition QuotaCheck -> Denied on QuotaExceeded;
}

// Slteshka Migration v4 — Module 1: Compact Flat Bitfield Codec Helpers
// Pure zero-libc GS (no /, no %, no libc, zero dead helpers)

fn slt_shr6_u12(x:int) -> int = x >= 4096 ? 63 : (x >= 0 ? x >> 6 : 0);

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

// Slteshka Migration v2 — Module 4: Idempotency Replay & Rate-Limit Burst Quota
// Parity with slteshka_idempotency_replay.gs and slteshka_rate_limit_quota.gs
// Return: 0 = ALLOW, >0 = DENY reason code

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
  let hi = word >= 16777216 ? 1 : 0 in
  let g3 = word < 0 ? 0 : (hi != 0 ? 63 : (std_bit_extract(word, 12, 63))) in
  let g4 = word < 0 ? 0 : (hi != 0 ? 63 : (std_bit_extract(word, 18, 63))) in
  let lo12 = word < 0 ? word : (hi != 0 ? word - 16773120 : (word & 4095)) in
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
  let hi = rbac_word >= 16777216 ? 1 : 0 in
  let q12 = rbac_word < 0 ? 0 : (hi != 0 ? 4095 : (rbac_word >> 12)) in
  let b0 = q12 & 1 in
  let b1 = std_bit_get(q12, 1) in
  let b2 = std_bit_get(q12, 2) in
  let b3 = std_bit_get(q12, 3) in
  let b4 = std_bit_get(q12, 4) in
  let b7 = std_bit_get(q12, 7) in
  let b8 = std_bit_get(q12, 8) in
  let b9 = std_bit_get(q12, 9) in
  let b10 = std_bit_get(q12, 10) in
  let b11 = std_bit_get(q12, 11) in
  let lo12 = rbac_word < 0 ? rbac_word : (hi != 0 ? rbac_word - 16773120 : (rbac_word & 4095)) in
  let g2 = slt_shr6_u12(lo12) in
  let g1 = lo12 - g2 * 64 in
  let g1_hi = g1 >= 64 ? 1 : 0 in
  let g1q = g1 < 0 ? 0 : (g1_hi != 0 ? 63 : g1) in
  let a_role_lo = std_bit_get(g1q, 5) in
  let a_role_1 = std_bit_get(g1q, 4) in
  let a_role_0 = std_bit_get(g1q, 3) in
  let a_role_hi = std_bit_get(g1q, 2) in
  let valid_ids = std_bit_get(g1q, 1) in
  let same_tenant = g1 < 0 ? g1 : (g1_hi != 0 ? g1 - 62 : (g1 & 1)) in
  let g2_hi = g2 >= 64 ? 1 : 0 in
  let g2q = g2 < 0 ? 0 : (g2_hi != 0 ? 63 : g2) in
  let mfa_v = std_bit_get(g2q, 5) in
  let is_wr = std_bit_get(g2q, 4) in
  let t_st1 = std_bit_get(g2q, 3) in
  let g2c = g2 < 0 ? g2 : (g2_hi != 0 ? g2 - 56 : (g2 & 7)) in
  let t_st0 = g2c >= 4 ? 1 : 0 in
  let req_hi = g2c - t_st0 * 4 in
  let actor_role = a_role_1 * 4 + a_role_0 * 2 + a_role_hi in
  let required_role = req_hi * 2 + a_role_lo in
  let c1 = slt_rbac_eval(same_tenant, valid_ids, actor_role, required_role, t_st1 * 2 + t_st0, is_wr, mfa_v) in
  let c2 = (b0 == 1 ? 2 :
    (b4 == 0 ? 3 :
    (b3 == 0 ? 4 :
    (b1 == 1 ? 5 :
    (b2 == 1 ? 6 : 0))))) in
  let c3 = (b11 == 0 ? 1 :
    (((b8 * 2 + b7) == 1 || (b8 * 2 + b7) == 2) && b9 == 0 && b10 == 0 ? 2 :
    ((b8 * 2 + b7) == 1 && b9 == 0 && b10 == 1 ? 3 : 0))) in
  let p1 = slt_pick_v3(0, 1, c1) in
  let p2 = slt_pick_v3(p1, 2, c2) in
  slt_pick_v3(p2, 3, c3);

fn slt_eval_quota_wh_quorum(qw_word:int, qm_lo:int) -> int =
  let q_b23 = qw_word >= 0 ? std_bit_get(qw_word, 23) : 0 in
  let q_b22 = qw_word >= 0 ? std_bit_get(qw_word, 22) : 0 in
  let q_b21 = qw_word >= 0 ? std_bit_get(qw_word, 21) : 0 in
  let q_b20 = qw_word >= 0 ? std_bit_get(qw_word, 20) : 0 in
  let q_b19 = qw_word >= 0 ? std_bit_get(qw_word, 19) : 0 in
  let q_b18 = qw_word >= 0 ? std_bit_get(qw_word, 18) : 0 in
  let q_b17 = qw_word >= 0 ? std_bit_get(qw_word, 17) : 0 in
  let q_b16 = qw_word >= 0 ? std_bit_get(qw_word, 16) : 0 in
  let q_b15 = qw_word >= 0 ? std_bit_get(qw_word, 15) : 0 in
  let q_b14 = qw_word >= 0 ? std_bit_get(qw_word, 14) : 0 in
  let q_b13 = qw_word >= 0 ? std_bit_get(qw_word, 13) : 0 in
  let q_b12 = qw_word >= 0 ? std_bit_get(qw_word, 12) : 0 in
  let lo12 = qw_word >= 0 ? qw_word & 4095 : qw_word in
  let used_count = qw_word >= 0 ? qw_word & 63 : lo12 in
  let req_cost = qw_word >= 0 ? (qw_word >> 6) & 15 : 0 in
  let limit_cap = qw_word >= 0 ? std_bit_extract(qw_word, 10, 63) : 0 in
  let burst_cap = qw_word >= 0 ? (qw_word >> 16) & 7 : 0 in
  let c4 = slt_quota_eval(used_count, req_cost, limit_cap, burst_cap, q_b19, q_b20) in
  let mb0 = qm_lo >= 0 && qm_lo < 32768 ? qm_lo & 1 : 0 in
  let mb12 = qm_lo >= 0 && qm_lo < 32768 ? (qm_lo >> 1) & 3 : 0 in
  let c5 = (q_b21 == 0 ? 2 :
    (q_b22 == 0 ? 3 :
    (q_b23 == 0 ? 4 :
    (mb0 == 0 ? 5 :
    (mb12 == 3 ? 6 : 0))))) in
  let p4 = slt_pick_v3(0, 4, c4) in
  slt_pick_v3(p4, 5, c5);

fn slt_eval_quorum_only(qm_lo:int) -> int =
  let b = qm_lo >= 0 && qm_lo < 32768 ? qm_lo : 0 in
  let m_b3 = std_bit_get(b, 3) in
  let m_b4 = std_bit_get(b, 4) in
  let approvals = (b >> 5) & 7 in
  let required = (b >> 8) & 7 in
  let risk_level = (b >> 11) & 3 in
  let flags = (b >> 13) & 3 in
  slt_quorum_eval(m_b3, m_b4, approvals, required, risk_level, flags);

// Slteshka Migration v4/v5 — Module 7: Compact Flat DLP / Secret-Leak & Anomaly Scoring
// Parity with slteshka_export_dlp_gate.gs (#70) & slteshka_session_anomaly_gate.gs (#69)
// Strictly flat fn helpers (no /, no %, no libc), direct peel via mod_codec::slt_sub_if

fn slt_eval_dlp_hi(w:int) -> int =
  let b = w >= 0 && w < 17179869184 ? w : 0 in
  let c7 = (b & 33554432) != 0 ? 5 :
    ((b & 524288) != 0 ? 1 :
    ((b & 1048576) == 0 ? 2 :
    ((b & 2097152) != 0 && (b & 4194304) == 0 && (b & 8388608) == 0 ? 3 :
    ((b & 16777216) != 0 && (b & 8388608) == 0 ? 4 : 0)))) in
  w >= 0 && w < 17179869184 ?
    (c7 != 0 ? 70000 + c7 * 100 :
      let eff_risk = ((b & 268435456) != 0 ? 40 : 0) + ((b & 134217728) != 0 ? 20 : 0) + ((b & 67108864) != 0 ? 10 : 0) + ((b & 1073741824) != 0 ? 20 : 0) + ((b & 2147483648) != 0 ? 25 : 0) + ((b & 4294967296) != 0 ? 30 : 0) + ((b & 8589934592) != 0 ? 15 : 0) in
      let c8 = (b & 536870912) != 0 ? 1 : (eff_risk >= 70 ? 3 : (eff_risk >= 40 ? 2 : 0)) in
      c8 != 0 ? 80000 + c8 * 100 : 0) :
    (w < 0 ? 70200 : 70500);

fn slt_mask_lo19(w:int) -> int = w >= 0 && w < 17179869184 ? w & 524287 : (w < 0 ? w : w - 17179344896);
// Slteshka Migration v5 — Module 8: Compact Flat Egress/Exfil & Artifact Signing Gates
// Parity with slteshka_k8s_netpol_egress_gate.gs + exfil volume window (Domain 9)
// and slteshka_artifact_signing_gate.gs (Domain 10)
// Strictly flat fn helpers (no /, no %, no libc), direct peel via mod_codec::slt_sub_if

fn slt_eval_v5_hi(w:int) -> int =
  let b = w >= 0 && w < 562949953421312 ? w : 0 in
  let c9 = (b & 68719476736) == 0 ? 1 :
    ((b & 2199023255552) != 0 ? 2 :
    ((b & 137438953472) == 0 ? 3 :
    ((b & 274877906944) != 0 ? 4 :
    ((b & 549755813888) == 0 ? 5 :
    ((b & 1099511627776) == 0 ? 6 :
    ((b & 4398046511104) != 0 ? 7 : 0)))))) in
  w >= 0 && w < 562949953421312 ?
    (c9 != 0 ? 90000 + c9 * 100 :
      let c10 = (b & 35184372088832) != 0 ? 1 :
        ((b & 281474976710656) != 0 && ((b & 8796093022208) == 0 || (b & 17592186044416) == 0) ? 2 :
        ((b & 8796093022208) == 0 && (b & 140737488355328) != 0 ? 3 :
        ((b & 8796093022208) != 0 && (b & 17592186044416) == 0 ? 4 :
        ((b & 8796093022208) == 0 ? 5 :
        ((b & 70368744177664) != 0 ? 6 : 0))))) in
      c10 != 0 ? 100000 + c10 * 100 : 0) :
    (w < 0 ? 90100 : 90200);

fn slt_mask_lo35(w:int) -> int = w >= 0 && w < 562949953421312 ? w & 34359738367 : (w < 0 ? w : w - 562915593682944);
// Slteshka Migration v6 — Module 9: Compact Flat Privilege Escalation & Runtime Integrity
// Domain 11: RBAC & privilege escalation detector (role change, sudo/root flags, temp token expiry)
// Domain 12: runtime/image integrity control (digest mismatch, unsigned layer, drift detector)
// Strictly flat fn helpers (no /, no %, no libc), direct peel via mod_codec::slt_sub_if
// Encoded as 230000 + c11*100 and 240000 + c12*100 (collision-free with gates g1..g12 in 110000..220500)

fn slt_eval_v6_hi(w:int) -> int
  ensures result >= 0 && result <= 240500
  =
  let b = w >= 0 && w < 4611686018427387904 ? w : 0 in
  let c11 = (b & 18014398509481984) != 0 && (b & 36028797018963968) == 0 ? 1 :
    ((b & 72057594037927936) != 0 ? 2 :
    ((b & 2251799813685248) != 0 && (b & 4503599627370496) != 0 && (b & 36028797018963968) == 0 ? 3 :
    ((b & 9007199254740992) != 0 && (b & 36028797018963968) == 0 ? 4 :
    ((b & 2251799813685248) != 0 && (b & 4503599627370496) != 0 ? 5 :
    ((b & 9007199254740992) != 0 || (b & 18014398509481984) != 0 ? 6 : 0))))) in
  w >= 0 && w < 4611686018427387904 ?
    (c11 != 0 ? 230000 + c11 * 100 :
      let c12 = (b & 144115188075855872) == 0 ? 1 :
        ((b & 288230376151711744) == 0 ? 2 :
        ((b & 576460752303423488) != 0 ? 3 :
        ((b & 2305843009213693952) == 0 ? 4 :
        ((b & 1152921504606846976) == 0 ? 5 : 0)))) in
      c12 != 0 ? 240000 + c12 * 100 : 0) :
    (w < 0 ? 240100 : 230200);

fn slt_mask_lo50(w:int) -> int
  ensures result >= 0
  = w >= 0 && w < 4611686018427387904 ? w & 1125899906842623 : (w < 0 ? w : w - 4610560118520545280);
// Slteshka Migration v7 — Module 10: Compact Flat SBOM Integrity & Burst Auto-Quarantine
// Domain 13 (250100..250600): rbac_word bits 26..31 (enabled by rbac_word bit 25 = 33554432)
// Domain 14 (260100..260500): quota_webhook_word bits 26..31 (enabled by qw bit 25 = 33554432)
// Strictly flat fn helpers (no /, no %, no libc), direct peel via mod_codec::slt_sub_if

fn slt_eval_d13_sbom(w:int) -> int
  ensures result >= 0 && result <= 250600
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 250100 :
  (q >= 64 ? 250200 :
  ((q & 2) == 0 ? 250100 :
  ((q & 16) != 0 ? 250200 :
  ((q & 1) == 0 ? 250300 :
  ((q & 4) == 0 ? 250400 :
  ((q & 8) == 0 ? 250500 :
  ((q & 32) == 0 ? 250600 : 0)))))));

fn slt_eval_d14_quarantine(w:int) -> int
  ensures result >= 0 && result <= 260500
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 0 :
  (q >= 64 ? 260300 :
  ((q & 2) != 0 && (q & 32) == 0 ? 260100 :
  ((q & 4) != 0 && (q & 32) == 0 ? 260200 :
  ((q & 1) == 0 ? ((q & 8) != 0 ? 260500 : 0) :
  ((q & 16) != 0 ? 260300 : 260400)))));

fn slt_mask_lo25_u32(w:int) -> int
  ensures result >= 0
  = w >= 0 && w < 4294967296 ? w & 33554431 : (w < 0 ? w : w - 4261412864);
// Slteshka Migration v8 — Module 11: Compact Flat mTLS Key Rotation & Tenant Egress Rate-Cap
// Domain 15 (270100..270600): g1_4 bits 26..31 (enabled by g1_4 bit 25 = 33554432)
// Domain 16 (280100..280600): g5_8 bits 26..31 (enabled by g5_8 bit 25 = 33554432)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d15_mtls(w:int) -> int
  ensures result >= 0 && result <= 270600
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 270200 :
  (q >= 64 ? 270100 :
  ((q & 4) != 0 ? 270100 :
  ((q & 1) == 0 ? 270200 :
  ((q & 2) == 0 ? 270300 :
  ((q & 32) == 0 ? 270400 :
  ((q & 8) != 0 ? 270500 :
  ((q & 16) != 0 ? 270600 : 0)))))));

fn slt_eval_d16_egress_cap(w:int) -> int
  ensures result >= 0 && result <= 280600
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 280200 :
  (q >= 64 ? 280100 :
  ((q & 16) != 0 ? 280100 :
  ((q & 1) == 0 && (q & 32) == 0 ? 280200 :
  ((q & 2) == 0 ? 280300 :
  ((q & 4) != 0 ? 280400 :
  ((q & 8) != 0 ? 280500 :
  ((q & 1) == 0 ? 280600 : 0)))))));
// Slteshka Migration v9 — Module 12: Compact Flat Config Drift-Lock & Anti-Bruteforce Guard
// Domain 17 (290100..290300): g9_12 bits 26..28 (cfg_sig_ok, cfg_hash_ok, drift_lock_broken)
// Domain 18 (300100..300300): g9_12 bits 29..31 (subnet_blocked, cred_stuffing, auth_cooldown)
// Enabled by g9_12 bit 25 = 33554432; bit 24 = 16777216 is sentinel -> 99000
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d17_cfg_drift(w:int) -> int
  ensures result >= 0 && result <= 290300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 290100 :
  (q >= 64 ? 290300 :
  ((q & 1) == 0 ? 290100 :
  ((q & 2) == 0 ? 290200 :
  ((q & 4) != 0 ? 290300 : 0))));

fn slt_eval_d18_bruteforce(w:int) -> int
  ensures result >= 0 && result <= 300300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 300100 :
  ((q & 1) != 0 ? 300100 :
  ((q & 2) != 0 ? 300200 :
  ((q & 4) != 0 ? 300300 : 0))));
// Slteshka Migration v10 — Module 13: Compact Flat SSRF/DNS-Pinning & Egress DLP Secret-Redaction Guard
// ABI extension: 7th scalar v10_word (0 = disabled exact v9 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 19 (310100..310300): v10_word bits 1..3 (ssrf_metadata_hit, ssrf_private_net, dns_pin_ok)
// Domain 20 (320100..320300): v10_word bits 4..6 (secret_leak_hit, payload_signed_ok, redaction_ok)
// Strictly flat fn helpers (no /, no %, no libc)

fn slt_eval_v10_valid(w:int) -> int
  ensures result == 0 || result == 1
  =
  w == 0 ? 1 :
  (w < 0 || w > 127 ? 0 : (w & 1));

fn slt_eval_d19_ssrf(w:int) -> int
  ensures result >= 0 && result <= 310300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c19 = (b & 2) != 0 ? 1 :
    ((b & 4) != 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c19 != 0 ? 310000 + c19 * 100 : 0;

fn slt_eval_d20_dlp_redact(w:int) -> int
  ensures result >= 0 && result <= 320300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 320200 :
  (q >= 8 ? 320100 :
  ((q & 1) != 0 ? 320100 :
  ((q & 2) == 0 ? 320200 :
  ((q & 4) == 0 ? 320300 : 0))));
// Slteshka Migration v11 — Module 14: Compact Flat Supply-Chain Hash-Pinning & Kill-Switch Burst Guard
// Reuses 7th scalar v10_word bits 25..31 (bit 25 = 33554432 enables v11; bit 24 & bits 7..23 must be 0 -> 99000)
// Domain 21 (330100..330300): v10_word bits 26..28 (artifact_signed_ok, hash_pin_ok, provenance_ok)
// Domain 22 (340100..340300): v10_word bits 29..31 (kill_switch_on, anomaly_burst, ks_cooldown_active)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d21_supply_pin(w:int) -> int
  ensures result >= 0 && result <= 330300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 330100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 330100 :
  ((q & 2) == 0 ? 330200 :
  ((q & 4) == 0 ? 330300 : 0))));

fn slt_eval_d22_killswitch(w:int) -> int
  ensures result >= 0 && result <= 340300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 340100 :
  ((q & 1) != 0 ? 340100 :
  ((q & 2) != 0 ? 340200 :
  ((q & 4) != 0 ? 340300 : 0))));
// Slteshka Migration v12 — Module 15: Compact Flat CRL/OCSP-Stapling & Cross-Tenant Sandbox Guard
// ABI extension: 8th scalar v12_word (0 = disabled exact v11 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 23 (350100..350300): v12_word bits 1..3 (crl_revoked, ocsp_staple_ok, pin_epoch_ok)
// Domain 24 (360100..360300): v12_word bits 4..6 (cross_tenant_hit, sandbox_bound_ok, ns_isolated_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d23_crl_ocsp(w:int) -> int
  ensures result >= 0 && result <= 350300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c23 = (b & 2) != 0 ? 1 :
    ((b & 4) == 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c23 != 0 ? 350000 + c23 * 100 : 0;

fn slt_eval_d24_tenant_sandbox(w:int) -> int
  ensures result >= 0 && result <= 360300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 360200 :
  (q >= 8 ? 360100 :
  ((q & 1) != 0 ? 360100 :
  ((q & 2) == 0 ? 360200 :
  ((q & 4) == 0 ? 360300 : 0))));
// Slteshka Migration v13 — Module 16: Compact Flat Integrity/Attestation Gate & Rate-Burst Containment
// Reuses 8th scalar v12_word bits 25..31 (bit 25 = 33554432 enables v13; bit 24 & bits 7..23 must be 0 -> 99000)
// Domain 25 (370100..370300): v12_word bits 26..28 (attest_sig_ok, pcr_quote_ok, enclave_fresh_ok)
// Domain 26 (380100..380300): v12_word bits 29..31 (burst_contain_on, rate_anomaly_hit, quarantine_hold)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d25_attest(w:int) -> int
  ensures result >= 0 && result <= 370300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 370100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 370100 :
  ((q & 2) == 0 ? 370200 :
  ((q & 4) == 0 ? 370300 : 0))));

fn slt_eval_d26_burst_contain(w:int) -> int
  ensures result >= 0 && result <= 380300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 380100 :
  ((q & 1) != 0 ? 380100 :
  ((q & 2) != 0 ? 380200 :
  ((q & 4) != 0 ? 380300 : 0))));
// Slteshka Migration v14 — Module 17: Compact Flat Policy-Drift/Sig-Lock & Exfil-Channel Guard
// ABI extension: 9th scalar v14_word (0 = disabled exact v13 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 27 (390100..390300): v14_word bits 1..3 (pol_drift_hit, cfg_sig_lock_ok, pol_epoch_ok)
// Domain 28 (400100..400300): v14_word bits 4..6 (exfil_chan_hit, out_win_ok, dns_tunnel_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d27_policy_drift(w:int) -> int
  ensures result >= 0 && result <= 390300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c27 = (b & 2) != 0 ? 1 :
    ((b & 4) == 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c27 != 0 ? 390000 + c27 * 100 : 0;

fn slt_eval_d28_exfil_win(w:int) -> int
  ensures result >= 0 && result <= 400300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 400200 :
  (q >= 8 ? 400100 :
  ((q & 1) != 0 ? 400100 :
  ((q & 2) == 0 ? 400200 :
  ((q & 4) == 0 ? 400300 : 0))));
// Slteshka Migration v15 — Module 18: Compact Flat SBOM Hash-Pin/Provenance & Syscall-Budget/Priv-Drop Guard
// Reuses 9th scalar v14_word bits 25..31 (bit 25 = 33554432 enables v15; bit 24 & bits 7..23 must be 0 -> 99000)
// Domain 29 (410100..410300): v14_word bits 26..28 (sbom_pin_ok, build_prov_ok, repro_hash_ok)
// Domain 30 (420100..420300): v14_word bits 29..31 (syscall_over, priv_drop_miss, seccomp_breach)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d29_sbom_prov(w:int) -> int
  ensures result >= 0 && result <= 410300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 410100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 410100 :
  ((q & 2) == 0 ? 410200 :
  ((q & 4) == 0 ? 410300 : 0))));

fn slt_eval_d30_syscall_priv(w:int) -> int
  ensures result >= 0 && result <= 420300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 420100 :
  ((q & 1) != 0 ? 420100 :
  ((q & 2) != 0 ? 420200 :
  ((q & 4) != 0 ? 420300 : 0))));
// Slteshka Migration v16 — Module 19: Compact Flat Memory-Integrity/ROP-Canary & IPC-Boundary/Peer-Cred Seal
// ABI extension: 10th scalar v16_word (0 = disabled exact v15 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 31 (430100..430300): v16_word bits 1..3 (rop_canary_bad, stack_guard_ok, cfi_seal_ok)
// Domain 32 (440100..440300): v16_word bits 4..6 (ipc_bound_hit, peer_cred_ok, sbx_epoch_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d31_mem_rop(w:int) -> int
  ensures result >= 0 && result <= 430300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c31 = (b & 2) != 0 ? 1 :
    ((b & 4) == 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c31 != 0 ? 430000 + c31 * 100 : 0;

fn slt_eval_d32_ipc_seal(w:int) -> int
  ensures result >= 0 && result <= 440300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 440200 :
  (q >= 8 ? 440100 :
  ((q & 1) != 0 ? 440100 :
  ((q & 2) == 0 ? 440200 :
  ((q & 4) == 0 ? 440300 : 0))));
// Slteshka Migration v17 — Module 20: Compact Flat Audit-Chain/Log-Seal & Key-Rotation/Replay-Window Guard
// Reuses 10th scalar v16_word bits 25..31 (bit 25 = 33554432 enables v17; bits 7..24 must be 0 -> 99000)
// Domain 33 (450100..450300): v16_word bits 26..28 (audit_chain_ok, log_seal_ok, seq_lock_ok)
// Domain 34 (460100..460300): v16_word bits 29..31 (keyrot_overdue, nonce_reuse, replay_win_hit)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d33_audit_chain(w:int) -> int
  ensures result >= 0 && result <= 450300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 450100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 450100 :
  ((q & 2) == 0 ? 450200 :
  ((q & 4) == 0 ? 450300 : 0))));

fn slt_eval_d34_keyrot_replay(w:int) -> int
  ensures result >= 0 && result <= 460300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 460100 :
  ((q & 1) != 0 ? 460100 :
  ((q & 2) != 0 ? 460200 :
  ((q & 4) != 0 ? 460300 : 0))));
// Slteshka Migration v18 — Module 21: Compact Flat Firmware/Measured-Boot PCR & Enclave-Attest Guard
// ABI extension: 11th scalar v18_word (0 = disabled exact v17 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 35 (470100..470300): v18_word bits 1..3 (pcr_chain_ok, sboot_lock_ok, fw_sig_ok)
// Domain 36 (480100..480300): v18_word bits 4..6 (enclave_dbg_on, quote_fresh_ok, tcb_rev_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d35_fw_pcr(w:int) -> int
  ensures result >= 0 && result <= 470300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c35 = (b & 2) == 0 ? 1 :
    ((b & 4) == 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c35 != 0 ? 470000 + c35 * 100 : 0;

fn slt_eval_d36_enclave_attest(w:int) -> int
  ensures result >= 0 && result <= 480300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 480200 :
  (q >= 8 ? 480100 :
  ((q & 1) != 0 ? 480100 :
  ((q & 2) == 0 ? 480200 :
  ((q & 4) == 0 ? 480300 : 0))));
// Slteshka Migration v19 — Module 22: Compact Flat Kmod/eBPF Verifier & DMA/IOMMU Isolation Guard
// Reuses 11th scalar v18_word bits 25..31 (bit 25 = 33554432 enables v19; bits 7..24 must be 0 -> 99000)
// Domain 37 (490100..490300): v18_word bits 26..28 (ebpf_verif_ok, kmod_sig_ok, kmod_lock_ok)
// Domain 38 (500100..500300): v18_word bits 29..31 (iommu_bypass, dma_remap_miss, pcie_pt_breach)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d37_kmod_ebpf(w:int) -> int
  ensures result >= 0 && result <= 490300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 490100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 490100 :
  ((q & 2) == 0 ? 490200 :
  ((q & 4) == 0 ? 490300 : 0))));

fn slt_eval_d38_iommu_dma(w:int) -> int
  ensures result >= 0 && result <= 500300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 500100 :
  ((q & 1) != 0 ? 500100 :
  ((q & 2) != 0 ? 500200 :
  ((q & 4) != 0 ? 500300 : 0))));
// Slteshka Migration v20 — Module 23: Compact Flat TLS-Pin/mTLS-Expiry & HW-Watchdog/Tamper Guard
// ABI extension: 12th scalar v20_word (0 = disabled exact v19 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 39 (510100..510300): v20_word bits 1..3 (tls_pin_ok, mtls_exp_ok, cipher_ok)
// Domain 40 (520100..520300): v20_word bits 4..6 (tamper_latch, wdt_ok, thermal_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d39_tls_egress(w:int) -> int
  ensures result >= 0 && result <= 510300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c39 = (b & 2) == 0 ? 1 :
    ((b & 4) == 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c39 != 0 ? 510000 + c39 * 100 : 0;

fn slt_eval_d40_hw_wdt(w:int) -> int
  ensures result >= 0 && result <= 520300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 520200 :
  (q >= 8 ? 520100 :
  ((q & 1) != 0 ? 520100 :
  ((q & 2) == 0 ? 520200 :
  ((q & 4) == 0 ? 520300 : 0))));
// Slteshka Migration v21 — Module 24: Compact Flat Cgroup-v2/Namespace & Sigstore/Rekor Freshness Guard
// Reuses 12th scalar v20_word bits 25..31 (bit 25 = 33554432 enables v21; bits 7..24 must be 0 -> 99000)
// Domain 41 (530100..530300): v20_word bits 26..28 (cgroup2_ok, ns_iso_ok, cap_drop_ok)
// Domain 42 (540100..540300): v20_word bits 29..31 (rekor_stale, cosign_bad, slsa_miss)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d41_cgroup_ns(w:int) -> int
  ensures result >= 0 && result <= 530300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 530100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 530100 :
  ((q & 2) == 0 ? 530200 :
  ((q & 4) == 0 ? 530300 : 0))));

fn slt_eval_d42_sigstore_rekor(w:int) -> int
  ensures result >= 0 && result <= 540300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 540100 :
  ((q & 1) != 0 ? 540100 :
  ((q & 2) != 0 ? 540200 :
  ((q & 4) != 0 ? 540300 : 0))));
// Slteshka Migration v22 — Module 25: Compact Flat MTE/PAC/Shadow-Stack & Secrets-Zeroize/Constant-Time Guard
// ABI extension: 13th scalar v22_word (0 = disabled exact v21 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 43 (550100..550300): v22_word bits 1..3 (mte_tag_ok, pac_sig_ok, shstk_ok)
// Domain 44 (560100..560300): v22_word bits 4..6 (zeroize_miss, ct_ok, cflush_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d43_mte_pac(w:int) -> int
  ensures result >= 0 && result <= 550300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c43 = (b & 2) == 0 ? 1 :
    ((b & 4) == 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c43 != 0 ? 550000 + c43 * 100 : 0;

fn slt_eval_d44_zeroize_ct(w:int) -> int
  ensures result >= 0 && result <= 560300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 560200 :
  (q >= 8 ? 560100 :
  ((q & 1) != 0 ? 560100 :
  ((q & 2) == 0 ? 560200 :
  ((q & 4) == 0 ? 560300 : 0))));
// Slteshka Migration v23 — Module 26: Compact Flat TEE Attestation/Quote & Merkle-Log/Clock-Rollback Guard
// Reuses 13th scalar v22_word bits 25..31 (bit 25 = 33554432 enables v23; bits 7..24 must be 0 -> 99000)
// Domain 45 (570100..570300): v22_word bits 26..28 (tee_att_ok, tee_qt_ok, tee_mrs_ok)
// Domain 46 (580100..580300): v22_word bits 29..31 (merkle_bad, clk_rollbk, log_trunc)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d45_tee_attest(w:int) -> int
  ensures result >= 0 && result <= 570300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 570100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 570100 :
  ((q & 2) == 0 ? 570200 :
  ((q & 4) == 0 ? 570300 : 0))));

fn slt_eval_d46_merkle_clock(w:int) -> int
  ensures result >= 0 && result <= 580300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 580100 :
  ((q & 1) != 0 ? 580100 :
  ((q & 2) != 0 ? 580200 :
  ((q & 4) != 0 ? 580300 : 0))));
// Slteshka Migration v24 — Module 27: Compact Flat Post-Quantum/Hybrid-KEM & Live-Patch/Kernel-Taint Guard
// Adds 14th scalar v24_word (0 = exact v23 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 47 (590100..590300): v24_word bits 1..3 (pqc_kem_ok, hyb_kex_ok, pq_sig_ok)
// Domain 48 (600100..600300): v24_word bits 4..6 (lp_sig_miss, ktaint_ok, rt_att_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d47_pqc_kem(w:int) -> int
  ensures result >= 0 && result <= 590300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c47 = (b & 2) == 0 ? 1 :
    ((b & 4) == 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c47 != 0 ? 590000 + c47 * 100 : 0;

fn slt_eval_d48_livepatch_taint(w:int) -> int
  ensures result >= 0 && result <= 600300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 600200 :
  (q >= 8 ? 600100 :
  ((q & 1) != 0 ? 600100 :
  ((q & 2) == 0 ? 600200 :
  ((q & 4) == 0 ? 600300 : 0))));
// Slteshka Migration v25 — Module 28 (Jubilee 50 Domains): Compact Flat SBOM/SLSA Reproducible-Build & Cross-Border Residency/DLP Watermark Guard
// Reuses 14th scalar v24_word bits 25..31 (bit 25 = 33554432 enables v25; bits 7..24 must be 0 -> 99000)
// Domain 49 (610100..610300): v24_word bits 26..28 (sbom_ok, slsa_ok, repro_ok)
// Domain 50 (620100..620300): v24_word bits 29..31 (res_viol, wm_miss, m50_lock)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d49_slsa_repro(w:int) -> int
  ensures result >= 0 && result <= 610300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 610100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 610100 :
  ((q & 2) == 0 ? 610200 :
  ((q & 4) == 0 ? 610300 : 0))));

fn slt_eval_d50_residency_wm(w:int) -> int
  ensures result >= 0 && result <= 620300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 620100 :
  ((q & 1) != 0 ? 620100 :
  ((q & 2) != 0 ? 620200 :
  ((q & 4) != 0 ? 620300 : 0))));
// Slteshka Migration v26 — Module 29 (52 Domains): Compact Flat GPU/DMA IOMMU/PCIe-ACS & eBPF/LSM Hook Tamper Guard
// Adds 15th scalar v26_word (0 = exact v25 passthrough; odd 1..127 = enabled; else -> 99000)
// Domain 51 (630100..630300): v26_word bits 1..3 (gpu_iommu_ok, dma_iso_ok, pcie_acs_ok)
// Domain 52 (640100..640300): v26_word bits 4..6 (ebpf_vrf_bad, lsm_hook_ok, bpf_sig_ok)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_ssrf_egress_dlp::slt_eval_v10_valid

fn slt_eval_d51_gpu_iommu(w:int) -> int
  ensures result >= 0 && result <= 630300
  =
  let b = w >= 0 && w < 128 ? w : (w < 0 ? 0 : 127) in
  let c51 = (b & 2) == 0 ? 1 :
    ((b & 4) == 0 ? 2 :
    ((b & 8) == 0 ? 3 : 0)) in
  c51 != 0 ? 630000 + c51 * 100 : 0;

fn slt_eval_d52_ebpf_lsm(w:int) -> int
  ensures result >= 0 && result <= 640300
  =
  let q = w < 0 ? -1 : (w >> 4) in
  q < 0 ? 640200 :
  (q >= 8 ? 640100 :
  ((q & 1) != 0 ? 640100 :
  ((q & 2) == 0 ? 640200 :
  ((q & 4) == 0 ? 640300 : 0))));
// Slteshka Migration v27 — Module 30 (54 Domains): Compact Flat HSM/KMS Rotation-Epoch & DNSSEC/mTLS Staple Guard
// Reuses 15th scalar v26_word bits 25..31 (bit 25 = 33554432 enables v27; bits 7..24 must be 0 -> 99000)
// Domain 53 (650100..650300): v26_word bits 26..28 (hsm_ep_ok, kms_rot_ok, split_q_ok)
// Domain 54 (660100..660300): v26_word bits 29..31 (dnssec_bad, staple_exp, tls_dg)
// Strictly flat fn helpers (no /, no %, no libc), reuses mod_sbom_quarantine::slt_mask_lo25_u32

fn slt_eval_d53_hsm_kms(w:int) -> int
  ensures result >= 0 && result <= 650300
  =
  let q = w < 0 ? -1 : (w >> 26) in
  q < 0 ? 650100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 650100 :
  ((q & 2) == 0 ? 650200 :
  ((q & 4) == 0 ? 650300 : 0))));

fn slt_eval_d54_dnssec_staple(w:int) -> int
  ensures result >= 0 && result <= 660300
  =
  let q = w < 0 ? -1 : (w >> 29) in
  q < 0 ? 0 :
  (q >= 8 ? 660100 :
  ((q & 1) != 0 ? 660100 :
  ((q & 2) != 0 ? 660200 :
  ((q & 4) != 0 ? 660300 : 0))));
// Slteshka Migration v28 — Module 31 (56 Domains): Compact Flat Seccomp-BPF/UserNS & Confidential-Computing Quote Guard
// Reuses 15th scalar v26_word bits 33..39 (bit 33 = 8589934592 enables v28; bit 32 = 4294967296 stays fail-closed -> 99000)
// Keeps 15-scalar ABI (120 B stdin) due to S5 hard cap (--scalars <= 15); 100% exact 2,432/2,432 v27 compatibility
// Domain 55 (670100..670300): v26_word bits 34..36 (seccomp_ok, userns_ok, rootless_ok)
// Domain 56 (680100..680300): v26_word bits 37..39 (cc_qt_stale, cc_meas_ok, cc_tcb_ok)
// Strictly flat fn helpers (no /, no %, no libc)

fn slt_mask_lo33(w:int) -> int
  ensures result >= 0 && result <= 8589934591
  = w >= 0 && w < 1099511627776 ? w & 8589934591 : (w < 0 ? w : w - 1090921693184);

fn slt_eval_d55_seccomp_userns(w:int) -> int
  ensures result >= 0 && result <= 670300
  =
  let q = w < 0 ? -1 : (w >> 34) in
  q < 0 ? 670100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 670100 :
  ((q & 2) == 0 ? 670200 :
  ((q & 4) == 0 ? 670300 : 0))));

fn slt_eval_d56_cc_attest(w:int) -> int
  ensures result >= 0 && result <= 680300
  =
  let q = w < 0 ? -1 : (w >> 37) in
  q < 0 ? 680200 :
  (q >= 8 ? 680100 :
  ((q & 1) != 0 ? 680100 :
  ((q & 2) == 0 ? 680200 :
  ((q & 4) == 0 ? 680300 : 0))));
// Slteshka Migration v29 — Module 32 (58 Domains): Compact Flat CXL/SPDM IDE & IMA/EVM Verity Guard
// Reuses 15th scalar v26_word bits 41..47 (bit 41 = 2199023255552 enables v29; bit 40 = 1099511627776 stays fail-closed -> 99000)
// Keeps 15-scalar ABI (120 B stdin) due to S5 hard cap (--scalars <= 15); 100% exact 2,518/2,518 v28 compatibility
// Domain 57 (690100..690300): v26_word bits 42..44 (cxl_ide_ok, spdm_ok, pcie_aer_ok)
// Domain 58 (700100..700300): v26_word bits 45..47 (ima_mismatch, evm_ok, verity_ok)
// Strictly flat fn helpers (no /, no %, no libc)

fn slt_mask_lo41(w:int) -> int
  ensures result >= 0 && result <= 2199023255551
  = w >= 0 && w < 281474976710656 ? w & 2199023255551 : (w < 0 ? w : w - 279275953455104);

fn slt_eval_d57_cxl_spdm(w:int) -> int
  ensures result >= 0 && result <= 690300
  =
  let q = w < 0 ? -1 : (w >> 42) in
  q < 0 ? 690100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 690100 :
  ((q & 2) == 0 ? 690200 :
  ((q & 4) == 0 ? 690300 : 0))));

fn slt_eval_d58_ima_verity(w:int) -> int
  ensures result >= 0 && result <= 700300
  =
  let q = w < 0 ? -1 : (w >> 45) in
  q < 0 ? 700200 :
  (q >= 8 ? 700100 :
  ((q & 1) != 0 ? 700100 :
  ((q & 2) == 0 ? 700200 :
  ((q & 4) == 0 ? 700300 : 0))));
// Slteshka Migration v30 (Jubilee 60 Domains) — Module 33: Compact Flat HW-RoT/Fuse & PQC-Audit/AirGap Quorum Guard
// Reuses 15th scalar v26_word bits 49..55 (bit 49 = 562949953421312 enables v30; bit 48 = 281474976710656 stays fail-closed -> 99000)
// Keeps 15-scalar ABI (120 B stdin) due to S5 hard cap (--scalars <= 15); 100% exact 2,604/2,604 v29 compatibility
// Domain 59 (710100..710300): v26_word bits 50..52 (rot_ok, rollback_ok, fuse_ok)
// Domain 60 (720100..720300): v26_word bits 53..55 (pqc_sig_stale, airgap_ok, recov_quorum_ok)
// Strictly flat fn helpers (no /, no %, no libc; safely within positive signed int64)

fn slt_mask_lo49(w:int) -> int
  ensures result >= 0 && result <= 562949953421311
  = w >= 0 && w < 72057594037927936 ? w & 562949953421311 : (w < 0 ? w : w - 71494644084506624);

fn slt_eval_d59_rot_fuse(w:int) -> int
  ensures result >= 0 && result <= 710300
  =
  let q = w < 0 ? -1 : (w >> 50) in
  q < 0 ? 710100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 710100 :
  ((q & 2) == 0 ? 710200 :
  ((q & 4) == 0 ? 710300 : 0))));

fn slt_eval_d60_pqc_airgap(w:int) -> int
  ensures result >= 0 && result <= 720300
  =
  let q = w < 0 ? -1 : (w >> 53) in
  q < 0 ? 720200 :
  (q >= 8 ? 720100 :
  ((q & 1) != 0 ? 720100 :
  ((q & 2) == 0 ? 720200 :
  ((q & 4) == 0 ? 720300 : 0))));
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
  let q = w < 0 ? -1 : (w >> 34) in
  q < 0 ? 730100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 730100 :
  ((q & 2) == 0 ? 730200 :
  ((q & 4) == 0 ? 730300 : 0))));

fn slt_eval_d62_spiffe_svid(w:int) -> int
  ensures result >= 0 && result <= 740300
  =
  let q = w < 0 ? -1 : (w >> 37) in
  q < 0 ? 740200 :
  (q >= 8 ? 740100 :
  ((q & 1) != 0 ? 740100 :
  ((q & 2) == 0 ? 740200 :
  ((q & 4) == 0 ? 740300 : 0))));
// Slteshka Migration v32 (64 Domains) — Module 35: Compact Flat AI-Enclave/Weight-Pin & KASAN/ECC Containment Guard
// Reuses free upper bits of 14th scalar v24_word bits 41..47 (bit 41 = 2199023255552 enables v32; bit 40 = 1099511627776 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo41 from mod_cxl_ima_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 63 (750100..750300): v24_word bits 42..44 (ai_enc_ok, weight_pin_ok, prompt_iso_ok)
// Domain 64 (760100..760300): v24_word bits 45..47 (kasan_hit, hw_ecc_ok, panic_seal_ok)
// Strictly flat fn helpers (no /, no %, no libc; zero signed int64 overflow risk)

fn slt_eval_d63_ai_enclave(w:int) -> int
  ensures result >= 0 && result <= 750300
  =
  let q = w < 0 ? -1 : (w >> 42) in
  q < 0 ? 750100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 750100 :
  ((q & 2) == 0 ? 750200 :
  ((q & 4) == 0 ? 750300 : 0))));

fn slt_eval_d64_kasan_ecc(w:int) -> int
  ensures result >= 0 && result <= 760300
  =
  let q = w < 0 ? -1 : (w >> 45) in
  q < 0 ? 760200 :
  (q >= 8 ? 760100 :
  ((q & 1) != 0 ? 760100 :
  ((q & 2) == 0 ? 760200 :
  ((q & 4) == 0 ? 760300 : 0))));
// Slteshka Migration v33 (66 Domains) — Module 36: Compact Flat Multi-Cloud KMS/BYOK & Schema-Drift/Nonce Guard
// Reuses free upper bits of 14th scalar v24_word bits 49..55 (bit 49 = 562949953421312 enables v33; bit 48 = 281474976710656 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo49 from mod_rot_pqc60_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 65 (770100..770300): v24_word bits 50..52 (kms_env_ok, byok_pin_ok, geo_kms_ok)
// Domain 66 (780100..780300): v24_word bits 53..55 (schema_drift, nonce_ok, rate_burst_ok)
// Strictly flat fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d65_kms_byok(w:int) -> int
  ensures result >= 0 && result <= 770300
  =
  let q = w < 0 ? -1 : (w >> 50) in
  q < 0 ? 770100 :
  (q >= 64 ? 0 :
  ((q & 1) == 0 ? 770100 :
  ((q & 2) == 0 ? 770200 :
  ((q & 4) == 0 ? 770300 : 0))));

fn slt_eval_d66_schema_nonce(w:int) -> int
  ensures result >= 0 && result <= 780300
  =
  let q = w < 0 ? -1 : (w >> 53) in
  q < 0 ? 780200 :
  (q >= 8 ? 780100 :
  ((q & 1) != 0 ? 780100 :
  ((q & 2) == 0 ? 780200 :
  ((q & 4) == 0 ? 780300 : 0))));

// Slteshka Migration v34 (68 Domains) — Module 37: Compact Flat Cosign/Rekor & Raft Split-Brain Fence Guard
// Safe overflow-free expansion: v24_word bit 56 & v26_word bit 56 stay fail-closed -> 99000
// Reuses free upper bits of 13th scalar v22_word bits 33..39 (bit 33 = 8589934592 enables v34; bit 32 = 4294967296 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo33 from mod_seccomp_cc_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 67 (790100..790300): v22_word bits 34..36 (cosign_ok, rekor_inc_ok, sbom_diff_ok)
// Domain 68 (800100..800300): v22_word bits 37..39 (split_brain, lease_ok, fencing_tok_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d67_d68_cosign_raft(w:int) -> int
  ensures result >= 0 && result <= 800300
  =
  let q = w < 0 ? -1 : (w >> 34) in
  q < 0 ? 790100 :
  (q >= 64 ? 800100 :
  ((q & 1) == 0 ? 790100 :
  ((q & 2) == 0 ? 790200 :
  ((q & 4) == 0 ? 790300 :
  ((q & 8) != 0 ? 800100 :
  ((q & 16) == 0 ? 800200 :
  ((q & 32) == 0 ? 800300 : 0)))))));


// Slteshka Migration v35 (70 Domains — Jubilee) — Module 38: Compact Flat eBPF XDP/Ringbuf & TPM 2.0 PCR Quote Fence
// Safe overflow-free expansion: v24_word bit 56, v26_word bit 56 & v22_word bit 32 stay fail-closed -> 99000
// Reuses free upper bits of 13th scalar v22_word bits 41..47 (bit 41 = 2199023255552 enables v35; bit 40 = 1099511627776 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo41 from mod_cxl_ima_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 69 (810100..810300): v22_word bits 42..44 (ebpf_xdp_ok, ringbuf_ok, btf_pin_ok)
// Domain 70 (820100..820300): v22_word bits 45..47 (pcr_mismatch, tpm_quote_ok, boot_cnt_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d69_d70_ebpf_tpm(w:int) -> int
  ensures result >= 0 && result <= 820300
  =
  let q = w < 0 ? -1 : (w >> 42) in
  q < 0 ? 810100 :
  (q >= 64 ? 820100 :
  ((q & 1) == 0 ? 810100 :
  ((q & 2) == 0 ? 810200 :
  ((q & 4) == 0 ? 810300 :
  ((q & 8) != 0 ? 820100 :
  ((q & 16) == 0 ? 820200 :
  ((q & 32) == 0 ? 820300 : 0)))))));


// Slteshka Migration v36 (72 Domains) — Module 39: Compact Flat DNSSEC/RPKI & IAM JIT/Break-Glass Fence
// Safe overflow-free expansion: v22_word bits 32/40/48/56 & v24_word/v26_word bit 56 stay fail-closed -> 99000
// Reuses free upper bits of 13th scalar v22_word bits 49..55 (bit 49 = 562949953421312 enables v36; bit 48 = 281474976710656 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo49 from mod_rot_pqc60_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 71 (830100..830300): v22_word bits 50..52 (dnssec_rpki_ok, doh_pin_ok, split_hz_ok)
// Domain 72 (840100..840300): v22_word bits 53..55 (jit_leak, break_glass_ok, audit_lock_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d71_d72_dns_iam(w:int) -> int
  ensures result >= 0 && result <= 840300
  =
  let q = w < 0 ? -1 : (w >> 50) in
  q < 0 ? 830100 :
  (q >= 64 ? 840100 :
  ((q & 1) == 0 ? 830100 :
  ((q & 2) == 0 ? 830200 :
  ((q & 4) == 0 ? 830300 :
  ((q & 8) != 0 ? 840100 :
  ((q & 16) == 0 ? 840200 :
  ((q & 32) == 0 ? 840300 : 0)))))));


// Slteshka Migration v37 (74 Domains) — Module 40: Compact Flat OTLP PII-Scrub/Span-Sig & WASM Sandbox Fence
// Safe overflow-free expansion: v20_word bit 32 & v22_word/v24_word/v26_word bits 32/40/48/56 stay fail-closed -> 99000
// Reuses free upper bits of 12th scalar v20_word bits 33..39 (bit 33 = 8589934592 enables v37; bit 32 = 4294967296 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo33 from mod_seccomp_cc_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 73 (850100..850300): v20_word bits 34..36 (otlp_scrub_ok, span_sig_ok, collector_tls_ok)
// Domain 74 (860100..860300): v20_word bits 37..39 (wasm_escape, fuel_cap_ok, import_acl_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d73_d74_otlp_wasm(w:int) -> int
  ensures result >= 0 && result <= 860300
  =
  let q = w < 0 ? -1 : (w >> 34) in
  q < 0 ? 850100 :
  (q >= 64 ? 860100 :
  ((q & 1) == 0 ? 850100 :
  ((q & 2) == 0 ? 850200 :
  ((q & 4) == 0 ? 850300 :
  ((q & 8) != 0 ? 860100 :
  ((q & 16) == 0 ? 860200 :
  ((q & 32) == 0 ? 860300 : 0)))))));

// Slteshka Migration v38 (76 Domains) — Module 41: Compact Flat FIPS 140-3 & gRPC/HTTP2 Guard
// Safe overflow-free expansion: v20_word bits 32/40/48/56 & v22/v24/v26 bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 12th scalar v20_word bits 41..47 (bit 41 = 2199023255552 enables v38; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41 and slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 75 (870100..870300): v20_word bits 42..44 (fips_selftest_ok, cipher_approved_ok, entropy_src_ok)
// Domain 76 (880100..880300): v20_word bits 45..47 (grpc_smuggle, reflection_off_ok, header_cap_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d75_d76_fips_grpc(w:int) -> int
  ensures result >= 0 && result <= 880300
  =
  let q = w < 0 ? -1 : (w >> 42) in
  q < 0 ? 870100 :
  (q >= 64 ? 880100 :
  ((q & 1) == 0 ? 870100 :
  ((q & 2) == 0 ? 870200 :
  ((q & 4) == 0 ? 870300 :
  ((q & 8) != 0 ? 880100 :
  ((q & 16) == 0 ? 880200 :
  ((q & 32) == 0 ? 880300 : 0)))))));
// Slteshka Migration v39 (78 Domains) — Module 42: Compact Flat SRI/CSP-Nonce & QUIC/HTTP3 Guard
// Safe overflow-free expansion: v20_word bits 32/40/48/56 & v22/v24/v26 bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 12th scalar v20_word bits 49..55 (bit 49 = 562949953421312 enables v39; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, and slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 77 (890100..890300): v20_word bits 50..52 (sri_hash_ok, csp_nonce_ok, script_strict_ok)
// Domain 78 (900100..900300): v20_word bits 53..55 (quic_replay, amp_cap_ok, token_rot_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d77_d78_sri_quic(w:int) -> int
  ensures result >= 0 && result <= 900300
  =
  let q = w < 0 ? -1 : (w >> 50) in
  q < 0 ? 890100 :
  (q >= 64 ? 900100 :
  ((q & 1) == 0 ? 890100 :
  ((q & 2) == 0 ? 890200 :
  ((q & 4) == 0 ? 890300 :
  ((q & 8) != 0 ? 900100 :
  ((q & 16) == 0 ? 900200 :
  ((q & 32) == 0 ? 900300 : 0)))))));
// Slteshka Migration v40 (Jubilee 80 Domains) — Module 43: Compact Flat BGP RPKI/ASPA & FW Anti-Rollback Guard
// Safe overflow-free expansion: v10_word bit 32 & 40 & v20/v22/v24/v26 boundary bits stay fail-closed -> 99000
// Uses free upper bits of 7th scalar v10_word bits 33..39 (bit 33 = 8589934592 enables v40; bit 32 = 4294967296 fail-closed -> 99000)
// Reuses existing slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 79 (910100..910300): v10_word bits 34..36 (rpki_rov_ok, aspa_path_ok, prefix_len_ok)
// Domain 80 (920100..920300): v10_word bits 37..39 (rollback_hit, ucode_sig_ok, nv_counter_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d79_d80_bgp_fw(w:int) -> int
  ensures result >= 0 && result <= 920300
  =
  let q = w < 0 ? -1 : (w >> 34) in
  q < 0 ? 910100 :
  (q >= 64 ? 920100 :
  ((q & 1) == 0 ? 910100 :
  ((q & 2) == 0 ? 910200 :
  ((q & 4) == 0 ? 910300 :
  ((q & 8) != 0 ? 920100 :
  ((q & 16) == 0 ? 920200 :
  ((q & 32) == 0 ? 920300 : 0)))))));
// Slteshka Migration v41 (82 Domains) — Module 44: Compact Flat OAuth2.1 PKCE/DPoP & SAML/OIDC Guard
// Safe overflow-free expansion: v10_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 7th scalar v10_word bits 41..47 (bit 41 = 2199023255552 enables v41; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41 and slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 81 (930100..930300): v10_word bits 42..44 (pkce_s256_ok, dpop_proof_ok, jti_fresh_ok)
// Domain 82 (940100..940300): v10_word bits 45..47 (xml_wrap_hit, aud_pin_ok, iss_pin_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d81_d82_oauth_saml(w:int) -> int
  ensures result >= 0 && result <= 940300
  =
  let q = w < 0 ? -1 : (w >> 42) in
  q < 0 ? 930100 :
  (q >= 64 ? 940100 :
  ((q & 1) == 0 ? 930100 :
  ((q & 2) == 0 ? 930200 :
  ((q & 4) == 0 ? 930300 :
  ((q & 8) != 0 ? 940100 :
  ((q & 16) == 0 ? 940200 :
  ((q & 32) == 0 ? 940300 : 0)))))));
// Slteshka Migration v42 (84 Domains) — Module 45: Compact Flat SCIM2.0 & LDAP/LDAPS Guard
// Safe overflow-free expansion: v10_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 7th scalar v10_word bits 49..55 (bit 49 = 562949953421312 enables v42; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, and slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 83 (950100..950300): v10_word bits 50..52 (scim_auth_ok, deprov_sla_ok, role_diff_ok)
// Domain 84 (960100..960300): v10_word bits 53..55 (ldap_inject, anon_off_ok, ldaps_pin_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v42_v10_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v42_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v42_lo25(w:int) -> int =
  let u = slt_v42_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d83_d84_scim_ldap(w:int) -> int
  ensures result >= 0 && result <= 960300
  =
  let q = w < 0 ? -1 : (w >> 50) in
  q < 0 ? 950100 :
  (q >= 64 ? 960100 :
  ((q & 1) == 0 ? 950100 :
  ((q & 2) == 0 ? 950200 :
  ((q & 4) == 0 ? 950300 :
  ((q & 8) != 0 ? 960100 :
  ((q & 16) == 0 ? 960200 :
  ((q & 32) == 0 ? 960300 : 0)))))));
// Slteshka Migration v43 (86 Domains) — Module 46: Compact Flat CSP/SRI & CORS/CSRF Guard
// Safe overflow-free expansion: v12_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 8th scalar v12_word bits 33..39 (bit 33 = 8589934592 enables v43; bit 32 = 4294967296 fail-closed -> 99000)
// Reuses existing slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 85 (970100..970300): v12_word bits 34..36 (csp_strict_ok, nonce_rot_ok, frame_anc_ok)
// Domain 86 (980100..980300): v12_word bits 37..39 (cors_wild, csrf_tok_ok, samesite_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)


fn slt_eval_d85_d86_csp_cors(w:int) -> int
  ensures result >= 0 && result <= 980300
  =
  let q = w < 0 ? -1 : (w >> 34) in
  q < 0 ? 970100 :
  (q >= 64 ? 980100 :
  ((q & 1) == 0 ? 970100 :
  ((q & 2) == 0 ? 970200 :
  ((q & 4) == 0 ? 970300 :
  ((q & 8) != 0 ? 980100 :
  ((q & 16) == 0 ? 980200 :
  ((q & 32) == 0 ? 980300 : 0)))))));

// Slteshka Migration v44 (88 Domains) — Module 47: Compact Flat GraphQL & WebSocket Guard
// Safe overflow-free expansion: v12_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 8th scalar v12_word bits 41..47 (bit 41 = 2199023255552 enables v44; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41, slt_mask_lo33, and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 87 (990100..990300): v12_word bits 42..44 (gql_depth_ok, gql_cost_ok, gql_intro_off)
// Domain 88 (1000100..1000300): v12_word bits 45..47 (ws_cswsh_hit, ws_rate_ok, ws_frag_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)




fn slt_eval_d87_d88_gql_ws(w:int) -> int
  ensures result >= 0 && result <= 1000300
  =
  let q = w < 0 ? -1 : (w >> 42) in
  q < 0 ? 990100 :
  (q >= 64 ? 1000100 :
  ((q & 1) == 0 ? 990100 :
  ((q & 2) == 0 ? 990200 :
  ((q & 4) == 0 ? 990300 :
  ((q & 8) != 0 ? 1000100 :
  ((q & 16) == 0 ? 1000200 :
  ((q & 32) == 0 ? 1000300 : 0)))))));

// Slteshka Migration v45 (90 Domains) — Module 48: Compact Flat JWT & Webhook Replay Guard
// Safe overflow-free expansion: v12_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 8th scalar v12_word bits 49..55 (bit 49 = 562949953421312 enables v45; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, slt_mask_lo33, and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 89 (1010100..1010300): v12_word bits 50..52 (jwt_alg_ok, jwt_kid_ok, jwt_exp_ok)
// Domain 90 (1020100..1020300): v12_word bits 53..55 (wh_replay, wh_hmac_ok, wh_skew_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)




