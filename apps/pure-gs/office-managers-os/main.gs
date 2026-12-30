// Consolidated domain module: apps/pure-gs/office-managers-os/main.gs

import "std/policy-eval.gs"
// Pillar 5 Zero-MD Self-Describing Semantic Layer (+0 B ELF64 parity):

enum OmGovernanceVerdict {
  FailClosed = -1,
  EmergencyFloor = 9000
}

topology OmGovernanceCore {
  node GovernanceIngress;
  node DomainRouter;
  edge GovernanceIngress -> DomainRouter;
  edge DomainRouter -> DomainRouter;
  forbid DomainRouter -> GovernanceIngress;
}

machine OmGovernanceFsm {
  state Pending, RangeCheck, QuorumGate, Canary, Approved, Escalated, FailClosed;
  initial Pending;
  terminal Approved, Escalated, FailClosed;
  transition Pending -> RangeCheck on Dispatch;
  transition Pending -> FailClosed on InvalidDomain;
  transition RangeCheck -> QuorumGate on InBounds;
  transition RangeCheck -> FailClosed on OutOfRange;
  transition QuorumGate -> Canary on CanaryMode;
  transition QuorumGate -> Approved on QuorumOk;
  transition QuorumGate -> Escalated on EmergencyFloor;
  transition QuorumGate -> FailClosed on QuorumFail;
  transition Canary -> Approved on CanaryPass;
  transition Canary -> FailClosed on CanaryRollback;
}

node(DomainRouter)
/// Packs two signed 32-bit integers (lo, hi) into one 64-bit word preserving signed semantics.
fn om_i32_pack(lo:int, hi:int) -> int = (lo & 4294967295) | (hi << 32);
/// Extracts the low signed 32-bit integer from a packed 64-bit word.
fn om_i32_lo(p:int) -> int = ((p & 4294967295) ^ 2147483648) - 2147483648;
/// Extracts the high signed 32-bit integer from a packed 64-bit word.
fn om_i32_hi(p:int) -> int = p >> 32;
/// Packs four non-negative 16-bit threshold values into one 64-bit word.
fn om_u16_pack4(x0:int, x1:int, x2:int, x3:int) -> int = (x0 & 65535) | ((x1 & 65535) << 16) | ((x2 & 65535) << 32) | ((x3 & 65535) << 48);
/// Shared threshold evaluator for Office Managers governance domains (pure -> -1 invalid, 0..4 policy outcome) using 8 threshold parameters (e0,e3,d0,d1,r0,r1,r2,r3).
fn om_gov_eval(a01:int,a23:int,a45:int,e03:int,d01:int,r0123:int)->int=let a0=om_i32_lo(a01) in let a1=om_i32_hi(a01) in let a2=om_i32_lo(a23) in let a3=om_i32_hi(a23) in let a4=om_i32_lo(a45) in let a5=om_i32_hi(a45) in let e0=om_i32_lo(e03) in let e3=om_i32_hi(e03) in let d0=om_i32_lo(d01) in let d1=om_i32_hi(d01) in let r0=r0123&65535 in let r1=(r0123>>16)&65535 in let r2=(r0123>>32)&65535 in let r3=(r0123>>48)&65535 in ((a0<0||a0>120||a1<0||a1>100||a2<0||a2>30||a3<0||a3>100||((a4 | a5) & -2) != 0)?1:0)==1?-1:(a5==1||a0>=e0||a3>=e3?4:(a0>=d0||a1>=d1?2:(a0>=r0||a1>=r1||a2>=r2||a3>=r3||a4==0?1:0)));
/// Milestone-120 governance release gate checking tiers_ok, err_cnt<=max_err, quorum_ok, and rollback/audit flags (pure -> -1..4).
fn om_gov_governance_milestone_120_gate(tiers_ok:int, err_cnt:int, max_err:int, quorum_ok:int, rollback_ok:int, canary_mode:int) -> int
ensures (result >= -1 && result <= 4) =
(tiers_ok & -2) != 0 || err_cnt < 0 || max_err < 0 ||
((quorum_ok | rollback_ok | canary_mode) & -2) != 0 ? -1 :
(tiers_ok == 0 || quorum_ok == 0 || err_cnt > max_err ? 0 :
(rollback_ok == 0 ? 1 :
(canary_mode == 1 ? 2 :
(err_cnt > 0 ? 3 : 4))));
/// Webhook HMAC signature and timestamp-skew guard verifying skew_sec<=max_skew, sig_ok, replay_ok, grace_flag, and audit_ok (pure -> -1..4).
fn om_gov_webhook_sig_skew_guard(skew_sec:int, max_skew:int, sig_ok:int, replay_ok:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
skew_sec < 0 || max_skew < 0 ||
((sig_ok | replay_ok | grace_flag | audit_ok) & -2) != 0 ? -1 :
(audit_ok == 0 || sig_ok == 0 || replay_ok == 0 ? 0 :
(skew_sec > max_skew && grace_flag == 0 ? 0 :
(skew_sec > max_skew && grace_flag == 1 ? 2 :
(skew_sec > 0 ? 3 : 4))));
/// Backup RPO and restore-drill verification gate enforcing rpo_min<=max_rpo, hash_ok, drill_ok, exempt_flag, and audit_ok (pure -> -1 invalid, 0..4 outcome).
fn om_gov_backup_verify_restore_gate(rpo_min:int, max_rpo:int, hash_ok:int, drill_ok:int, exempt_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
rpo_min < 0 || max_rpo < 0 ||
((hash_ok | drill_ok | exempt_flag | audit_ok) & -2) != 0 ? -1 :
(audit_ok == 0 || hash_ok == 0 ? 0 :
(rpo_min > max_rpo && exempt_flag == 0 ? 0 :
(drill_ok == 0 ? 1 :
(rpo_min > max_rpo && exempt_flag == 1 ? 2 :
(rpo_min > 0 ? 3 : 4)))));
/// Adaptive rate-limit guard evaluating rps_pct<=max_pct, burst_ok, ddosed_flag, grace_flag, and audit_ok (pure -> -1 invalid, 0..4 outcome).
fn om_gov_rate_limit_adaptive_guard(rps_pct:int, max_pct:int, burst_ok:int, ddosed_flag:int, grace_flag:int, audit_ok:int) -> int
ensures (result >= -1 && result <= 4) =
rps_pct < 0 || max_pct < 0 ||
((burst_ok | ddosed_flag | grace_flag | audit_ok) & -2) != 0 ? -1 :
(audit_ok == 0 || ddosed_flag == 1 ? 0 :
(rps_pct > max_pct && grace_flag == 0 ? 0 :
(burst_ok == 0 ? 1 :
(rps_pct > max_pct && grace_flag == 1 ? 2 :
(rps_pct > 0 ? 3 : 4)))));
/// Governance domain dispatcher v6 chunk 2 covering dom_eff 25..32 (8 cases, pure -> -1..4).
fn om_gov_dispatch_v6_c2(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 25 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 <= a1 ? 4 :
(a4 == 1 && a2 < a3 ? 2 :
(a5 == 1 && a2 < a3 ? 3 :
(a2 >= a3 && a3 > 0 ? 1 : 0))))) :
(dom_eff == 26 ? (((a0 | a1) & -2) != 0 || std_in_range(a2, 0, 100) == 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a1 == 1 ?
(a4 == 1 ? 3 : 1) :
(a0 == 1 && a3 == 0 ? 0 :
(a2 >= 80 && a3 == 0 ? 0 :
(a5 == 0 ? 2 : 4))))) :
(dom_eff == 27 ? (std_in_range(a0, 0, 100) == 0 || std_in_range(a1, 0, 100) == 0 || std_in_range(a2, 1, 100) == 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 >= a2 && (a4 == 0 || a1 >= a2 || a5 == 0) ?
(a3 == 1 && a5 == 0 ? 2 : 0) :
(a0 >= a2 && a4 == 1 && a5 == 1 ? 1 :
(a3 == 1 ? 4 :
(a4 == 1 && a1 < a0 ? 3 : 4))))) :
(dom_eff == 28 ? (std_in_range(a0, 0, 3) == 0 || a1 < 0 || std_in_range(a2, 0, 100) == 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 && a2 < 15 && a1 > 0 && a3 == 1 ? 1 :
(a0 == 1 && a2 < 15 && a1 > 0 && a3 == 1 && a4 == 0 ? 2 :
(a0 >= 2 && a5 == 1 ? 3 :
(a2 == 0 ? 0 : 4))))) :
(dom_eff == 29 ? (std_in_range(a0, 0, 3) == 0 || std_in_range(a1, 0, 100) == 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 1 && a0 < 3 ? 0 :
(a4 == 0 ? 1 :
(a3 == 1 && a0 < 2 ? 2 :
(a1 >= 90 ?
(a5 == 1 ? 3 : 2) :
4))))) :
(dom_eff == 30 ? (std_in_range(a0, 0, 150) == 0 || std_in_range(a1, 0, 150) == 0 || std_in_range(a2, 0, 3) == 0 || (a3 & -2) != 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a2 == 3 ? (a0 > 130 && a5 == 0 ? 1 : 4) :
(a3 == 1 && a2 == 0 ? 0 :
(a1 > 100 && a5 == 1 && a2 >= 1 ? 3 :
(a0 >= 100 ? (a2 == 1 ? 2 : (a2 == 0 ? 0 : 1)) :
(a4 > 500 && a2 == 0 ? 1 : 4)))))) :
(dom_eff == 31 ? (std_in_range(a0, 0, 3) == 0 || a1 < 0 || ((a2 | a3) & -2) != 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 == 3 && (a2 == 0 || a1 >= 10 || a4 >= 3) ? 0 :
(a5 == 1 && a0 <= 1 ? 1 :
(a3 == 0 ? 2 :
(a2 == 0 && (a1 >= 15 || a4 >= 2) ? 3 : 4))))) :
(dom_eff == 32 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 1 ? 0 :
(a3 == 0 ? 1 :
(a0 >= a1 ? 2 :
(a5 == 0 ? 4 :
(a4 == 1 ? 3 : 0)))))) : -1)))))));

/// Governance domain dispatcher v6 chunk 1 covering dom_eff 13..24 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v6_c1(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 13 ? (((a0 | a1 | a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 1 || a4 == 1 ? 0 :
(a1 == 1 ? 1 :
(a2 == 1 ? 2 :
((a0 == 0 && a1 == 0 && a2 == 0 ? 1 : 0) == 1 && a3 == 0 && a5 == 0 ? 3 : 4))))) :
  dom_eff == 14 ? (((a0 | a1 | a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 ? 0 :
(a1 == 0 ? 1 :
(a2 == 0 && a5 == 0 ? 2 :
(a3 == 0 || a4 == 0 ? 3 : 4))))) :
  dom_eff == 15 ? (std_in_range(a0, 0, 15) == 0 || a1 < 0 || a2 < 0 || a3 <= 0 || a2 > a3 || ((a4 | a5) & -2) != 0 ? -1 :
(a1 >= a3 && a5 == 0 ? 0 :
(a4 == 0 && a5 == 0 ? 1 :
(a1 >= a3 && a5 == 1 ? 2 :
(a1 >= a2 ? 3 : 4))))) :
  dom_eff == 16 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 <= 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 >= a1 && a5 == 0 ? 0 :
(a2 > a3 ? 1 :
(a4 > 120 && a5 == 0 ? 2 :
(a5 == 1 && (a0 >= a1 || a4 > 120) ? 3 : 4))))) :
  dom_eff == 17 ? (std_in_range(a0, 0, 10) == 0 || std_in_range(a1, 0, 10) == 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a4 == 1 ? (a2 == 0 ? 3 : 4) :
(a3 == 1 ? 2 :
(a2 == 0 ? 3 :
(a5 == 1 && a1 > a0 ? 1 : 0))))) :
  dom_eff == 18 ? (std_in_range(a0, 1, 14) == 0 || std_in_range(a1, 1, 14) == 0 || std_in_range(a2, 0, 4) == 0 || std_in_range(a3, 0, 4) == 0 || ((a4 | a5) & -2) != 0 ? -1 :
(((a0 == 2 || a0 == 13 || a0 == 14) && a2 <= 2) || ((a1 == 2 || a1 == 13 || a1 == 14) && a3 <= 2) ? 0 :
(a4 == 1 && (a2 == 4 || a3 == 4) ? 1 :
(a2 == a3 && a5 == 0 ? 2 :
(a0 >= a1 ? 3 : 4))))) :
  dom_eff == 19 ? (std_in_range(a0, 0, 3) == 0 || a1 < 0 || a2 < 0 || std_in_range(a3, 0, 5) == 0 || std_in_range(a4, 0, 100) == 0 || (a5 & -2) != 0 ? -1 :
(a0 == 3 || a1 <= 5 ? 0 :
(a5 == 1 || a2 >= 60 || (a0 == 2 && a3 >= 3) ? 1 :
(a4 >= 95 && a0 == 0 ? 4 :
(a0 == 2 || a1 <= 30 || a3 >= 4 ? 2 : 3))))) :
  dom_eff == 20 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 ? 3 :
(a4 == 1 ? 1 :
(a0 >= a1 ? 0 :
(a2 >= a3 ? 2 : 4))))) :
  dom_eff == 21 ? (std_in_range(a0, 0, 2) == 0 || std_in_range(a1, 0, 100) == 0 || ((a2 | a3) & -2) != 0 || std_in_range(a4, 0, 3) == 0 || (a5 & -2) != 0 ? -1 :
(a0 == 2 && a1 > 10 && a4 == 0 ? 4 :
(a2 == 1 && (a0 <= 1 || a1 <= 10) ? 1 :
(a3 == 1 && a0 == 1 && a4 <= 2 ? 3 :
(a5 == 1 && (a0 == 0 || a1 <= 5) ? 2 :
(a0 == 2 && a1 > 0 ? 4 : 0)))))) :
  dom_eff == 22 ? (std_in_range(a0, 0, 2) == 0 || a1 < 0 || a2 <= 0 || a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 == 2 && a4 == 1 ? 2 :
((a0 == 2 || a1 >= a2) && a3 > 0 ? 3 :
(a0 == 2 || a1 >= a2 ? 0 :
(a0 == 1 && a5 == 0 ? 1 : 4))))) :
  dom_eff == 23 ? (std_in_range(a0, 0, 100) == 0 || std_in_range(a1, 1, 100) == 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 ? 0 :
(a0 >= a1 ?
(a4 == 1 ? 2 :
(a3 == 1 && a2 == 0 ? 1 :
(a2 == 1 ? 3 : 0))) :
4))) :
  dom_eff == 24 ? (std_in_range(a0, 0, 3) == 0 || std_in_range(a1, 0, 3) == 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 1 ? 0 :
(a0 == 0 && a5 == 1 ? 4 :
(a1 == 3 || (a2 == 1 && a4 == 1) ? 1 :
(a1 == 2 && a0 <= 2 ? 2 : 3))))) :
  om_gov_dispatch_v6_c2(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v6 covering dom_eff 1..12 (12 cases, pure -> -1..4) and delegating higher IDs.
fn om_gov_dispatch_v6(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 1 ? (std_in_range(a0, 0, 10) == 0 || std_in_range(a1, 0, 10) == 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 ? 0 :
(a2 == 0 ? 1 :
(a3 == 0 && a1 >= 3 ? 2 :
(std_role_ge(a0, a1) == 0 && a4 == 0 ? 3 : 4))))) :
  dom_eff == 2 ? (std_in_range(a0, 0, 3) == 0 || ((a1 | a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 2 ? 0 :
((a0 == 1 ? 1 : 0) == 0 || a2 == 0 ? 1 :
(a1 == 0 ? 2 :
(a3 == 1 || (a4 == 1 && a5 == 0) ? 3 : 4))))) :
  dom_eff == 3 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 <= 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a5 == 0 ? 0 :
(a0 > a1 ? 1 :
(a2 > a3 ? 2 :
(a4 > 256 ? 3 : 4))))) :
  dom_eff == 4 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 ? 0 :
(a2 >= a3 ? 1 :
(a0 >= a1 ? 2 :
(a4 == 0 ? 3 : 4))))) :
  dom_eff == 5 ? (std_in_range(a0, 0, 3) == 0 || a1 < 0 || a2 < 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 1 || a0 == 3 ? 0 :
(a4 == 1 && a0 >= 2 ? 1 :
(a1 >= a2 && a2 > 0 ? 2 :
(a5 == 0 ? 3 : 4))))) :
  dom_eff == 6 ? (std_in_range(a0, 0, 15) == 0 || std_in_range(a1, 0, 15) == 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 && a5 == 0 ? 0 :
(a3 == 0 ? 1 :
(a0 == a1 ? 2 :
(a4 == 1 && a5 == 0 ? 3 : 4))))) :
  dom_eff == 7 ? (std_in_range(a0, 0, 7) == 0 || std_in_range(a1, 0, 7) == 0 || (a2 & -2) != 0 || a3 < 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
((a0 == 4 || a0 == 5 || a0 == 6 ? 1 : 0) == 1 ? 0 :
(a5 == 1 && a1 == 6 ? 2 :
(a0 == 2 && a2 == 0 ? 1 :
(a1 == 2 && a3 > a4 ? 3 : 4))))) :
  dom_eff == 8 ? (std_in_range(a0, 0, 3) == 0 || a1 < 0 || a2 < 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 ? 0 :
(a0 >= 3 && a4 == 0 ? 1 :
(a3 == 1 ? 4 :
(a1 > a2 || a0 >= 2 ? 2 : 3))))) :
  dom_eff == 9 ? (a0 < 0 || a1 < 0 || a2 <= 0 || a1 > a2 || a5 < 0 || ((a3 | a4) & -2) != 0 ? -1 :
(a3 == 1 && a4 == 0 ? 3 :
(a0 > a2 && a4 == 1 ? 0 :
(std_within_grace(a0, a2, a5) == 0 ? 1 :
(a0 >= a1 ? 2 : 4))))) :
  dom_eff == 10 ? (((a0 | a1 | a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 ? 3 :
(a2 == 1 && a3 == 0 ? 0 :
(a4 == 0 ? 1 :
(a0 == 0 || a1 == 0 ? 2 : 4))))) :
  dom_eff == 11 ? (std_in_range(a0, 0, 4) == 0 || a1 < 0 || a2 < 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 || a0 == 4 ? 0 :
(a0 == 0 || a0 == 1 ? 1 :
(a1 >= a2 ? 2 :
((a0 == 2 || a0 == 3 || a4 == 1) && a3 == 1 ? 3 : 2))))) :
  dom_eff == 12 ? (std_in_range(a0, 0, 2) == 0 || a1 < 0 || a2 <= 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 ? 3 :
(a0 == 1 && a4 == 1 ? 2 :
(a0 == 1 ? 1 :
(a0 == 2 && a3 == 1 ? 3 :
(a0 == 2 && a3 == 0 ? 0 :
(a1 >= a2 ? 0 : 4))))))) :
  om_gov_dispatch_v6_c1(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v8 covering dom_eff 33..40 (8 cases, pure -> -1..4).
fn om_gov_dispatch_v8(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
dom_eff == 37 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 1 || (a0 > a1 && a3 == 0) ? 0 :
(a0 >= a1 ? 1 :
(a0 * 4 >= a1 * 3 && a3 == 0 ? 2 :
(a0 * 4 >= a1 * 3 || (a4 == 1 && a5 == 1) ? 3 : 4))))) :
(dom_eff == 38 ? (a0 < 0 || a1 < 0 || std_in_range(a2, 0, 100) == 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 || (a0 >= 144 && a1 >= 60) ? 0 :
(a0 >= 60 && a1 >= 30 && (a3 == 1 || a5 == 1) ? 1 :
(a2 <= 15 && a4 == 1 ? 2 :
(a1 >= 10 || a2 <= 30 ? 3 : 4))))) :
(dom_eff == 39 ? (std_in_range(a0, 0, 100) == 0 || a1 < 0 || a2 <= 0 || a3 < 0 ||
((a4 | a5) & -2) != 0 ? -1 :
(a5 == 1 && a4 == 0 && (a0 >= 50 || a3 >= 5) ? 0 :
(a4 == 1 && (a0 >= 40 || a3 >= 4 || a1 >= a2) ? 1 :
(a3 >= 2 || a0 >= 20 ? 2 :
(a1 * 2 >= a2 ? 3 : 4))))) :
(dom_eff == 40 ? ((a0 & -2) != 0 || a1 < 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 || (a3 == 1 && a0 == 0 && a1 >= 5) ? 0 :
(a3 == 1 && a0 == 0 && a4 == 0 ? 1 :
(a0 == 0 && a4 == 1 && a5 == 0 ? 2 :
(a1 > 0 || a5 == 1 ? 3 : 4))))) :
(dom_eff == 33 ? (std_in_range(a0, 0, 100) == 0 || std_in_range(a1, 0, 100) == 0 ||
a2 < 1 || a3 < 1 || a2 > a3 ||
((a4 | a5) & -2) != 0 ? -1 :
((a0 >= 90 || a1 >= 92) ?
(a2 >= a3 ? 1 : (a4 == 0 ? 0 : 2)) :
((a0 >= 75 || a1 >= 80) ?
(a4 == 0 && a2 < a3 ? 3 : 2) :
(a0 <= 25 && a1 <= 35 && a2 > 1 && a5 == 1 ? 3 : 4)))) :
(dom_eff == 34 ? (std_in_range(a0, 0, 10000) == 0 || std_in_range(a1, 50, 500) == 0 ||
std_in_range(a2, 1, 100) == 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 >= 200 || a1 >= 180 ? 0 :
(a5 == 1 || a4 == 0 ? 1 :
(a3 == 0 ? 2 :
(a0 >= 50 || a1 >= 130 ? 3 : 4))))) :
(dom_eff == 35 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 || (a5 == 1 && a0 > a1) ? 0 :
(a0 > a1 ? 1 :
(a3 == 0 ? 2 :
(a4 == 0 && a5 == 1 ? 3 : 4))))) :
(dom_eff == 36 ? (std_in_range(a0, 0, 100) == 0 || a1 < 0 || a2 < 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 1 ? 0 :
(a0 >= 95 && a1 < a2 ? 1 :
(a0 >= 85 && a1 >= a2 && a4 == 1 ? 2 :
(a0 >= 85 && a5 == 0 ? 3 : 4))))) :
om_gov_dispatch_v6(dom_eff, a0, a1, a2, a3, a45))))))));
/// Governance domain dispatcher v11 covering dom_eff 41..52 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v11(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
dom_eff == 49 ? (((a0 | a1) & -2) != 0 || a2 < 0 ||
a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 == 1 && a1 == 0 && a2 <= a3 ? 0 :
(a0 == 1 && a4 == 1 ? 1 :
(a0 == 1 && a1 == 1 && a2 <= a3 && a5 == 0 ? 2 :
(a0 == 1 ? 3 : 4))))) :
(dom_eff == 50 ? (a0 < 0 || a1 < 0 || (a2 & -2) != 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a1 > 0 && (a4 == 1 || a2 == 0) ? 0 :
(a1 > 0 && a3 == 0 ? 1 :
(a1 > 0 && a3 > 0 ? 2 :
(a5 == 0 || a0 > 0 ? 3 : 4))))) :
(dom_eff == 51 ? (a0 < 0 || a1 < 1 || a2 < 1 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a4 == 1 || (a5 == 1 && a3 == 1) ? 0 :
(a0 < a1 && a2 < a1 ? 1 :
(a0 < a1 ? 2 :
(a3 == 1 ? 3 : 4))))) :
(dom_eff == 52 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 < 0 ||
((a4 | a5) & -2) != 0 ? -1 :
(a0 >= a1 ? 0 :
(a4 == 1 && a0 + a2 * a3 > a1 ? 1 :
(a0 * 4 >= a1 * 3 && a5 == 0 ? 2 :
(a0 * 4 >= a1 * 3 || a2 * a3 >= a1 ? 3 : 4))))) :
(dom_eff == 45 ? (a0 < 0 || a1 < 0 || a2 <= 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a1 + a0 > a2 && a5 == 0 ? 0 :
(a1 + a0 > a2 || (a0 * 5 > a2 && a3 == 0) ? 1 :
(a1 * 10 >= a2 * 9 && a4 == 0 ? 2 :
(a1 * 4 >= a2 * 3 || a5 == 1 ? 3 : 4))))) :
(dom_eff == 46 ? (std_in_range(a0, 0, 100) == 0 || a1 < 1 || ((a2 | a3) & -2) != 0 || std_in_range(a4, 0, 100) == 0 || (a5 & -2) != 0 ? -1 :
(a5 == 1 || (a2 == 0 && a0 >= 10) ? 0 :
(a0 >= 40 || (a1 >= 5 && a3 == 0) ? 1 :
(a0 >= 20 || a4 >= 80 ? 2 :
(a3 == 0 || a1 >= 3 ? 3 : 4))))) :
(dom_eff == 47 ? (std_in_range(a0, 0, 4) == 0 || std_in_range(a1, 0, 4) == 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 || (a4 == 1 && a3 == 0) ? 0 :
(a0 < a1 && a5 == 0 ? 1 :
(a0 < a1 && a5 == 1 ? 2 :
(a4 == 1 || a5 == 1 ? 3 : 4))))) :
(dom_eff == 48 ? (a0 < 0 || a1 <= 0 || a2 < 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 > a1 && a4 == 1 && a5 == 0 ? 0 :
(a0 > a1 && a3 == 0 ? 1 :
(a2 >= 3 || (a0 > a1 && a3 == 1) ? 2 :
(a0 * 5 >= a1 * 4 || a2 >= 1 ? 3 : 4))))) :
(dom_eff == 41 ? ((a0 & -2) != 0 || std_in_range(a1, 0, 3) == 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 1 && a2 == 0 && a1 >= 2 ? 0 :
(a1 >= 2 && (a5 == 0 || a4 == 0) ? 1 :
(a0 == 1 && a3 == 0 ? 2 :
(a2 == 1 || a1 == 1 ? 3 : 4))))) :
(dom_eff == 42 ? (a0 < 0 || a1 <= 0 || std_in_range(a2, 0, 3) == 0 ||
(a3 & -2) != 0 || a4 < 0 || a5 <= 0 ? -1 :
(a0 >= a1 && a2 <= 1 && a3 == 1 ? 0 :
(a0 >= a1 || (a4 > a5 && a2 == 0) ? 1 :
(a0 * 4 >= a1 * 3 || a4 >= a5 ? 2 :
(a0 * 2 >= a1 ? 3 : 4))))) :
(dom_eff == 43 ? (((a0 | a1 | a2) & -2) != 0 ||
std_in_range(a3, 0, 4) == 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a4 == 1 || a0 == 0 ? 0 :
(a5 == 1 && (a2 == 0 || a1 == 0) ? 1 :
(a5 == 1 && a3 < 2 ? 2 :
(a1 == 0 || a2 == 0 || a3 < 2 ? 3 : 4))))) :
(dom_eff == 44 ? (std_in_range(a0, 0, 10000) == 0 || a1 < 0 || a2 < 0 ||
a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 && a4 == 1 && (a1 >= 3 || a0 >= 300) ? 0 :
(a1 >= 3 || a0 >= 300 ? 1 :
(a2 < a3 && a0 >= 100 ? 2 :
(a0 >= 50 || a1 >= 1 ? 3 : 4))))) :
om_gov_dispatch_v8(dom_eff, a0, a1, a2, a3, a45))))))))))));
/// Governance domain dispatcher v16 chunk 1 covering dom_eff 53..60 (8 cases, pure -> -1..4).
fn om_gov_dispatch_v16_c1(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 57 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a2 > 3 ||
(a3 & -2) != 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a3 == 0 && a2 > 0 ? 0 :
(a5 == 1 && a2 == 0 ? 4 :
(a0 >= a1 && a2 >= 2 ? 0 :
(a0 >= a1 && a2 == 1 ? 1 :
(a0 * 10 >= a1 * 9 && a4 < 60 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
(dom_eff == 58 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
a3 < 0 || a4 <= 0 || a5 < 0 || a5 > 3 ? -1 :
(a0 == 0 ? 4 :
(a1 > a2 ? 4 :
(a5 == 0 && a3 >= a4 ? 3 :
(a3 >= a4 ? 0 :
(a1 * 4 <= a2 ? 1 : 2)))))) :
(dom_eff == 59 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 100 ||
a2 < 0 || a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 >= 95 && a5 == 0 ? 0 :
(a1 >= 50 && a4 == 1 ? 1 :
(a1 >= 50 && a5 == 0 ? 0 :
(a2 >= a3 * 2 ? 1 :
(a0 >= 80 || a2 >= a3 ? 2 :
(a0 >= 65 || a1 >= 15 ? 3 : 4))))))) :
(dom_eff == 60 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 0 || a4 == 0 ? 0 :
(a5 == 0 ? 1 :
(a1 > a2 * 2 ? 1 :
(a0 == 0 && a1 > a2 ? 2 :
(a0 == 0 ? 3 : 4)))))) :
(dom_eff == 53 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 100 ||
a2 < 0 || a3 < 0 || a4 <= 0 || (a5 & -2) != 0 ? -1 :
(a5 == 1 ? 4 :
(a2 >= a4 ? 0 :
(a1 >= 90 && a3 < 3 ? 1 :
(a1 >= 75 && a0 < 40 ? 2 :
(a3 >= 10 || (a0 >= 70 && a1 < 85) ? 4 :
(a2 * 2 >= a4 ? 3 : 4))))))) :
(dom_eff == 54 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 3 ||
a2 < 0 || a3 < 0 || (a4 & -2) != 0 || a5 < 0 ? -1 :
(a1 == 0 && a4 == 0 ? 4 :
(a0 >= 95 && a1 >= 2 && a4 == 1 ? 0 :
(a5 > 0 && a1 == 3 && a4 == 1 ? 1 :
(a0 >= 85 && a3 >= 3 && a1 >= 1 && a4 == 1 ? 2 :
(a0 >= 80 && a2 >= 300 && a1 >= 2 ? 3 : 4)))))) :
(dom_eff == 55 ? (a0 < 0 || a1 <= 0 || a2 < 0 ||
(a3 & -2) != 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a3 == 0 && a5 == 1 ? 0 :
(a0 >= a1 * 2 ? 0 :
(a0 >= a1 ? 1 :
(a5 == 1 && a4 <= a0 ? 1 :
(a2 >= 500 ? 2 :
(a0 * 4 >= a1 * 3 ? 3 : 4))))))) :
(dom_eff == 56 ? (((a0 | a1 | a2) & -2) != 0 ||
a3 < 0 || a3 > 1000 || a4 < 0 || a5 <= 0 ? -1 :
(a0 == 0 || a1 == 0 ? 0 :
(a2 == 0 ? 1 :
(a4 > a5 ? 2 :
(a3 > 25 ? 3 : 4))))) :
om_gov_dispatch_v11(dom_eff, a0, a1, a2, a3, a45))))))));

/// Governance domain dispatcher v16 covering dom_eff 61..72 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v16(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 69 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 <= 0 ||
a4 < 0 || a4 > 3 || (a5 & -2) != 0 ? -1 :
(a0 >= a1 && a4 > 0 ? 0 :
(a0 >= a1 && a5 == 0 ? 0 :
(a2 >= a3 && a4 >= 2 ? 0 :
(a2 >= a3 ? 1 :
(a0 * 10 >= a1 * 9 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
  dom_eff == 70 ? ((a0 & -2) != 0 || a1 < 0 || a2 < 0 || a2 > 100 ||
a3 < 0 || a4 <= 0 || (a5 & -2) != 0 ? -1 :
(a0 == 1 ? 0 :
(a1 > 0 ? 0 :
(a2 < 100 && a5 == 0 ? 1 :
(a3 > a4 ? 2 :
(a3 * 5 >= a4 * 4 ? 3 : 4)))))) :
  dom_eff == 71 ? (a0 < 0 || a1 <= 0 || ((a2 | a3) & -2) != 0 || a4 < 0 || a5 <= 0 ? -1 :
(a3 == 1 ? 4 :
(a2 == 1 ? 4 :
(a0 >= a1 ? 0 :
(a4 > a5 && a0 * 2 >= a1 ? 1 :
(a4 > a5 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
  dom_eff == 72 ? (((a0 | a1 | a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a1 == 0 || a5 == 0 ? 0 :
(a2 == 0 || a3 == 0 ? 1 :
(a4 == 0 ? 2 :
(a0 == 0 ? 3 : 4))))) :
  dom_eff == 65 ? (a0 < 0 || a1 <= 0 || a2 < 0 ||
(a3 & -2) != 0 || a4 < 0 || a5 <= 0 ? -1 :
(a0 > a1 ? 0 :
(a3 == 1 && a2 == 0 ? 0 :
(a3 == 1 && a2 > 0 ? 1 :
(a4 >= a5 * 2 ? 1 :
(a4 >= a5 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
  dom_eff == 66 ? ((a0 & -2) != 0 || a1 < 0 || a1 > 3 ||
((a2 | a3) & -2) != 0 ||
a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 == 0 ? 4 :
(a1 == 0 && a2 == 1 && a3 == 1 && a5 == 1 ? 3 :
(a1 >= 2 ? 0 :
(a5 == 0 ? 0 :
(a2 == 1 && a3 == 0 ? 1 : 2)))))) :
  dom_eff == 67 ? (((a0 | a1) & -2) != 0 ||
a2 < 0 || a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a1 == 1 ? 0 :
(a4 == 0 ? 1 :
(a2 > a3 * 2 ? 1 :
(a2 > a3 ? 2 :
(a5 == 0 ? 3 : 4)))))) :
  dom_eff == 68 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a2 > 100 ||
a3 < 0 || a3 > 100 || a4 < 0 || a5 <= 0 ? -1 :
(a5 < 10 ? 3 :
(a0 > a1 * 2 || a2 > a3 * 2 ? 0 :
(a0 > a1 || a2 > a3 ? 1 :
(a4 * 20 >= a5 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 61 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 <= 0 ||
((a4 | a5) & -2) != 0 ? -1 :
(a4 == 1 ? 0 :
(a0 > a1 ? 0 :
(a0 == a1 && a5 == 0 ? 1 :
(a2 > a3 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 62 ? ((a0 & -2) != 0 || a1 < 0 || a1 > 3 ||
((a2 | a3 | a4) & -2) != 0 || a5 < 0 ? -1 :
(a0 == 1 ? 0 :
(a1 == 3 && a3 == 1 && a2 == 0 ? 0 :
(a1 >= 2 && a2 == 0 ? 1 :
(a3 == 1 && a4 == 0 && a1 >= 1 ? 1 :
(a5 > 500 && a3 == 1 ? 2 :
(a3 == 1 && a1 >= 1 ? 3 : 4))))))) :
  dom_eff == 63 ? (a0 < 0 || a1 <= 0 || a2 < 0 ||
a3 < 0 || a3 > 3 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 < a1 ? 0 :
(a3 == 3 && a2 > 0 && a4 == 0 ? 1 :
(a5 == 0 && a4 > 3600 ? 2 :
(a5 == 0 ? 3 : 4))))) :
  dom_eff == 64 ? ((a0 & -2) != 0 || a1 < 0 || ((a2 | a3) & -2) != 0 || a4 < 0 || a5 <= 0 ? -1 :
(a0 == 0 || a3 == 0 ? 0 :
(a1 > 0 ? 1 :
(a2 == 0 ? 1 :
(a4 > a5 * 2 ? 2 :
(a4 > a5 ? 3 : 4)))))) :
  om_gov_dispatch_v16_c1(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v18 covering dom_eff 73..80 (8 cases, pure -> -1..4).
fn om_gov_dispatch_v18(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
dom_eff == 77 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
a3 < 0 || a4 <= 0 || (a5 & -2) != 0 ? -1 :
(a0 == 0 && a5 == 0 ? 0 :
(a1 > a2 ? 0 :
(a0 == 0 && a5 == 1 ? 1 :
(a3 > a4 * 2 ? 1 :
(a1 * 2 >= a2 ? 2 :
(a3 > a4 ? 3 : 4))))))) :
(dom_eff == 78 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a2 > 100 ||
a3 < 0 || a3 > 3 || ((a4 | a5) & -2) != 0 ? -1 :
(a4 == 0 && a3 > 0 ? 0 :
(a0 >= a1 && a3 >= 2 ? 0 :
(a0 >= a1 && a5 == 0 ? 1 :
(a2 >= 25 ? 1 :
(a0 * 10 >= a1 * 9 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
(dom_eff == 79 ? (a0 < 0 || a1 <= 0 || a2 < 0 ||
(a3 & -2) != 0 || a4 <= 0 || a5 < 0 ? -1 :
(a3 == 0 ? 4 :
(a0 <= a1 ? 0 :
(a2 > 0 && a5 < a4 ? 1 :
(a2 > 0 && a5 >= a4 ? 2 :
(a0 == a1 + 1 ? 3 : 4)))))) :
(dom_eff == 80 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 1 || a3 == 0 ? 0 :
(a0 > a1 ? 0 :
(a4 == 0 ? 1 :
(a0 * 10 >= a1 * 9 ? 1 :
(a5 == 0 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
(dom_eff == 73 ? (a0 < 0 || a0 > 100 || a1 < 0 || a2 <= 0 ||
a3 < 0 || a3 > 100 || ((a4 | a5) & -2) != 0 ? -1 :
(a4 == 1 ? 0 :
(a1 > a2 ? 0 :
(a0 >= 50 && a3 >= 30 ? 0 :
(a5 == 0 && a0 >= 25 ? 1 :
(a0 >= 30 || a3 >= 20 ? 2 :
(a0 >= 15 ? 3 : 4))))))) :
(dom_eff == 74 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a2 > 100 ||
a3 < 0 || a3 > 3 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 >= a1 && a3 >= 2 ? 0 :
(a0 >= a1 && a5 == 1 ? 1 :
(a0 >= a1 && a4 == 0 ? 0 :
(a0 * 100 > a1 * (a2 + 20) && a3 >= 2 ? 1 :
(a0 * 10 >= a1 * 9 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
(dom_eff == 75 ? (((a0 | a1) & -2) != 0 ||
a2 < 0 || a3 <= 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 == 0 ? 0 :
(a1 == 0 ? 0 :
(a4 > 0 ? 1 :
(a2 > a3 * 2 ? 1 :
(a5 == 0 ? 2 :
(a2 > a3 ? 3 : 4))))))) :
(dom_eff == 76 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 <= 0 ||
a4 < 0 || a5 < 0 ? -1 :
(a0 > a1 * 2 ? 0 :
(a0 > a1 ? 1 :
(a4 > 0 ? 1 :
(a2 > a3 ? 2 :
(a5 > 0 ? 3 : 4)))))) :
om_gov_dispatch_v16(dom_eff, a0, a1, a2, a3, a45))))))));
/// Governance domain dispatcher v21 covering dom_eff 81..92 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v21(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
dom_eff == 89 ? (a0 < 0 || a1 <= 0 || (a2 & -2) != 0 ||
a3 < 0 || a4 < 0 || a5 <= 0 ? -1 :
(a0 <= a1 || a2 == 0 ? 0 :
(a4 > a5 && a3 > 0 ? 1 :
(a4 > a5 ? 2 :
(a3 >= 3 ? 2 :
(a0 == a1 + 1 ? 3 : 4)))))) :
(dom_eff == 90 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a2 > 100 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 > a1 * 2 ? 0 :
(a3 == 0 && a2 >= 50 ? 0 :
(a5 == 1 && a4 == 0 ? 1 :
(a0 > a1 ? 1 :
(a2 > 50 && a4 == 1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
(dom_eff == 91 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
a3 < 0 || a4 <= 0 || (a5 & -2) != 0 ? -1 :
(a0 == 0 || a5 == 0 ? 0 :
(a1 > a2 * 2 || a3 > a4 * 2 ? 0 :
(a1 > a2 || a3 > a4 ? 1 :
(a1 * 10 >= a2 * 9 ? 2 :
(a3 * 5 >= a4 * 4 ? 3 : 4)))))) :
(dom_eff == 92 ? (a0 < 0 || a0 > 100 || a1 <= 0 || a1 > 100 ||
a2 < 0 || a2 > 100 || a3 < 0 || (a4 & -2) != 0 ||
a5 < 0 || a5 > 3 ? -1 :
(a3 >= 3 && a2 >= 90 ? 0 :
(a0 > a1 && a4 == 0 ? 0 :
(a0 > a1 && a5 >= 2 ? 1 :
(a3 > 0 ? 1 :
(a2 >= 85 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
(dom_eff == 85 ? (a0 < 0 || a1 <= 0 || a2 < 0 ||
(a3 & -2) != 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a5 == 1 || a3 == 0 ? 0 :
(a0 > a1 ? 0 :
(a2 >= 3 ? 1 :
(a0 * 10 >= a1 * 9 ? 1 :
(a4 >= 5 ? 2 :
(a0 * 5 >= a1 * 4 || a2 > 0 ? 3 : 4))))))) :
(dom_eff == 86 ? (a0 < 0 || a0 > 100 || a1 <= 0 || a1 > 100 ||
a2 < 0 || a3 <= 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 > a1 * 2 ? 0 :
(a2 > a3 * 2 && a4 >= 20 ? 0 :
(a0 > a1 ? 1 :
(a4 < 10 && a5 == 1 ? 1 :
(a2 > a3 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
(dom_eff == 87 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a3 < 0 || a3 > 100 ||
((a4 | a5) & -2) != 0 ? -1 :
(a4 == 1 ? 0 :
(a0 > a1 && a2 >= 5 ? 0 :
(a5 == 0 && a0 > 0 ? 1 :
(a3 >= 80 ? 1 :
(a0 > a1 || a2 >= 3 ? 2 :
(a3 >= 50 ? 3 : 4))))))) :
(dom_eff == 88 ? ((a0 & -2) != 0 || a1 < 0 || a2 < 0 ||
a3 <= 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 == 0 ? 0 :
(a1 > 1 ? 0 :
(a2 > a3 && a5 == 0 ? 1 :
(a4 == 0 ? 1 :
(a1 == 1 ? 2 :
(a2 * 5 >= a3 * 4 || a4 < 2 ? 3 : 4))))))) :
(dom_eff == 81 ? (a0 < 0 || a0 > 200 || a1 <= 0 || a1 > 200 ||
(a2 & -2) != 0 || a3 < 0 || a3 > 3 ||
a4 < 0 || a5 <= 0 ? -1 :
(a0 > a1 && a2 == 0 ? 0 :
(a4 > a5 && a3 >= 2 ? 0 :
(a0 > a1 && a2 == 1 ? 1 :
(a4 > a5 ? 1 :
(a0 >= 100 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))))) :
(dom_eff == 82 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a2 > 100 ||
a3 < 0 || a3 > 100 || ((a4 | a5) & -2) != 0 ? -1 :
(a3 < 10 && a4 == 1 ? 0 :
(a0 > a1 && a2 >= 50 ? 1 :
(a3 < 20 && a5 == 1 ? 1 :
(a0 > a1 || a2 >= 30 ? 2 :
(a3 < 30 ? 3 : 4)))))) :
(dom_eff == 83 ? (a0 < 1 || a0 > 4 || a1 < 0 || a2 <= 0 ||
a3 < 0 || a4 <= 0 || (a5 & -2) != 0 ? -1 :
(a0 == 1 && a1 > a2 ? 0 :
(a0 == 1 && a3 < a4 ? 0 :
(a0 <= 2 && a1 > a2 && a5 == 1 ? 1 :
(a3 < a4 ? 1 :
(a1 * 2 >= a2 && a0 <= 2 ? 2 :
(a1 * 5 >= a2 * 4 ? 3 : 4))))))) :
(dom_eff == 84 ? (((a0 | a1) & -2) != 0 || a2 < 0 ||
a3 <= 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 == 0 || a1 == 0 ? 0 :
(a2 > a3 ? 0 :
(a5 == 1 && a4 < 2 ? 1 :
(a4 == 0 ? 1 :
(a2 * 2 >= a3 ? 2 :
(a4 < 2 ? 3 : 4))))))) :
om_gov_dispatch_v18(dom_eff, a0, a1, a2, a3, a45))))))))))));
/// Governance domain dispatcher v23 covering dom_eff 93..100 (8 cases, pure -> -1..4).
fn om_gov_dispatch_v23(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
dom_eff == 97 ? (a0 < 0 || a1 <= 0 || a2 < 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a4 == 1 || a3 == 0 ? 0 :
(a0 < a1 ? 0 :
(a5 == 1 && a2 > 0 ? 1 :
(a2 >= 3 ? 2 :
(a0 == a1 || a5 == 1 ? 3 : 4)))))) :
(dom_eff == 98 ? (a0 < 0 || a0 > 100 || a1 < 0 || a2 <= 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 >= 100 && a5 == 0 ? 0 :
(a1 > a2 * 2 && a5 == 0 ? 0 :
(a4 == 1 && a5 == 0 ? 1 :
(a1 > a2 || a3 >= 3 ? 1 :
(a0 >= 80 ? 2 :
(a0 >= 60 || a3 > 0 ? 3 : 4))))))) :
(dom_eff == 99 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 1 || a3 == 0 ? 0 :
(a0 < a1 ? 0 :
(a4 == 0 ? 1 :
(a5 == 0 ? 2 :
(a0 < a1 * 2 ? 3 : 4)))))) :
(dom_eff == 100 ? (((a0 | a1 | a2) & -2) != 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || a2 == 0 ? 0 :
(a0 == 0 || a1 == 0 ? 0 :
(a4 == 1 ? 1 :
(a3 == 0 ? 1 :
(a3 == 1 ? 2 :
(a3 == 2 ? 3 : 4))))))) :
(dom_eff == 93 ? (a0 < 0 || a1 <= 0 || (a2 & -2) != 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a4 == 0 || a2 == 0 ? 0 :
(a0 > a1 ? 1 :
(a5 == 0 ? 1 :
(a3 >= 30 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
(dom_eff == 94 ? (a0 < 0 || a1 <= 0 || (a2 & -2) != 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a4 == 0 ? 0 :
(a2 == 0 ? 0 :
(a0 <= a1 ? 1 :
(a5 == 1 && a3 < 2 ? 1 :
(a3 == 0 ? 2 :
(a0 <= a1 * 2 ? 3 : 4))))))) :
(dom_eff == 95 ? (((a0 | a1) & -2) != 0 || a2 < 0 ||
a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a1 == 1 ? 0 :
(a0 == 1 && a5 == 0 ? 0 :
(a4 == 0 ? 1 :
(a2 > a3 ? 1 :
(a2 * 10 >= a3 * 9 ? 2 :
(a2 * 5 >= a3 * 4 ? 3 : 4))))))) :
(dom_eff == 96 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 100 ||
a2 < 0 || a3 < 0 || a4 <= 0 || (a5 & -2) != 0 ? -1 :
(a2 > 0 || a0 >= 95 ? 0 :
(a0 >= 85 && a5 == 0 ? 1 :
(a1 >= 50 ? 1 :
(a3 > a4 ? 2 :
(a0 >= 75 ? 3 : 4)))))) :
om_gov_dispatch_v21(dom_eff, a0, a1, a2, a3, a45))))))));
/// Governance domain dispatcher v25_30 chunk 2 covering dom_eff 101..104 (4 cases, pure -> -1..4).
fn om_gov_dispatch_v25_30_c2(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 101 ? (((a0 | a1) & -2) != 0 || a2 < 0 ||
a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a1 == 0 || a4 == 0 ? 0 :
(a0 == 0 && a5 == 0 ? 1 :
(a2 > a3 ? 1 :
(a0 == 0 && a5 == 1 ? 2 :
(a2 * 5 >= a3 * 4 ? 3 : 4)))))) :
(dom_eff == 102 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a4 == 1 || a2 == 0 ? 0 :
(a0 < a1 ? 0 :
(a3 == 0 ? 1 :
(a5 == 1 ? 2 :
(a0 == a1 ? 3 : 4)))))) :
(dom_eff == 103 ? (a0 < 0 || a1 <= 0 || a2 < 0 || a2 > 100 ||
a3 < 0 || a3 > 100 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 > a1 && a4 == 0 ? 0 :
(a2 >= 25 ? 0 :
(a0 > a1 && a5 == 0 ? 1 :
(a3 >= 90 ? 1 :
(a3 >= 75 ? 2 :
(a0 * 5 >= a1 * 4 || a2 >= 10 ? 3 : 4))))))) :
(dom_eff == 104 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 || a4 == 0 ? 0 :
(a0 < a1 ? 0 :
(a3 == 0 ? 1 :
(a5 == 0 ? 2 :
(a0 == a1 ? 3 : 4)))))) :
om_gov_dispatch_v23(dom_eff, a0, a1, a2, a3, a45))));

/// Governance domain dispatcher v25_30 chunk 1 covering dom_eff 117..128 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v25_30_c1(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 117 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 0 || a5 == 0 ? 0 :
(a0 == 0 && a4 == 0 ? 0 :
(a1 == 0 ? 1 :
(a0 == 0 && a4 == 1 ? 2 :
(a1 < a2 ? 3 : 4)))))) :
  dom_eff == 118 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || a1 > a2 ? 0 :
(a4 == 1 ? 1 :
(a0 == 0 && a3 == 1 ? 2 :
(a0 == 0 || a1 > 0 ? 3 : 4))))) :
  dom_eff == 119 ? (a0 < 0 || a1 <= 0 || (a2 & -2) != 0 ||
a3 < 0 || a4 <= 0 || (a5 & -2) != 0 ? -1 :
(a2 == 0 || a3 > a4 ? 0 :
(a0 > a1 ? 1 :
(a5 == 1 ? 2 :
(a0 * 5 >= a1 * 4 || a3 * 5 >= a4 * 4 ? 3 : 4))))) :
  dom_eff == 120 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 121 ? (((a0 | a1) & -2) != 0 || a2 < 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a1 == 0 ? 0 :
(a2 > a3 && a4 == 0 ? 0 :
(a5 == 1 ? 1 :
(a2 > a3 && a4 == 1 ? 2 :
(a2 > 0 ? 3 : 4)))))) :
  dom_eff == 122 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a5 == 1 || a3 == 0 ? 0 :
(a1 > a2 && a4 == 0 ? 0 :
(a1 > a2 && a4 == 1 ? 2 :
(a1 * 5 >= a2 * 4 ? 3 : 4))))) :
  dom_eff == 123 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a3 == 0 || a1 > a2 ? 0 :
(a4 == 1 ? 1 :
(a5 == 1 ? 2 :
(a1 == a2 ? 3 : 4))))) :
  dom_eff == 124 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 > a1 && a4 == 1 ? 0 :
(a5 == 1 ? 1 :
(a0 > a1 && a3 == 0 ? 1 :
(a2 == 0 && a3 == 1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 125 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || a4 == 1 ? 0 :
(a0 > a1 && a3 == 0 ? 0 :
(a2 == 0 ? 1 :
(a0 > a1 && a3 == 1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 126 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 0 ? 0 :
(a2 == 0 && a4 == 0 ? 0 :
(a5 == 1 || a0 > a1 ? 1 :
(a2 == 0 && a4 == 1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 127 ? ((a0 & -2) != 0 || a1 < 0 || a2 < 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 ? 0 :
(a0 == 0 && a3 == 0 ? 0 :
(a1 > a2 ? 0 :
(a4 == 1 ? 1 :
(a0 == 0 && a3 == 1 ? 2 :
(a1 > 0 ? 3 : 4))))))) :
  dom_eff == 128 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v25_30_c2(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v25_30 covering dom_eff 105..116 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v25_30(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 105 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
(a3 & -2) != 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a3 == 0 || a0 == 0 ? 0 :
(a1 > a2 || a4 > 0 ? 1 :
(a5 == 1 ? 2 :
(a1 * 5 >= a2 * 4 ? 3 : 4))))) :
  dom_eff == 106 ? (((a0 | a1) & -2) != 0 || a2 < 0 ||
a3 <= 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a1 == 0 || a2 > a3 ? 0 :
(a5 == 1 ? 1 :
(a4 == 0 ? 2 :
(a2 == a3 ? 3 : 4))))) :
  dom_eff == 107 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a3 == 1 || a4 == 0 ? 0 :
(a1 > a2 ? 1 :
(a5 == 1 && a1 * 2 > a2 ? 2 :
(a1 * 5 >= a2 * 4 ? 3 : 4))))) :
  dom_eff == 108 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a3 == 0 || a1 > a2 ? 0 :
(a4 == 0 ? 1 :
(a5 == 1 ? 2 :
(a1 * 5 >= a2 * 4 ? 3 : 4))))) :
  dom_eff == 109 ? ((a0 & -2) != 0 || a1 <= 0 || a2 <= 0 ||
(a3 & -2) != 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a0 == 0 || a3 == 0 ? 0 :
(a1 > a2 || a4 >= 3 ? 1 :
(a5 == 1 ? 2 :
(a1 * 5 >= a2 * 4 || a4 > 0 ? 3 : 4))))) :
  dom_eff == 110 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 0 ? 0 :
(a0 > a1 && a2 == 0 && a4 == 0 ? 0 :
(a5 == 1 ? 1 :
(a0 > a1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 111 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 ? 0 :
(a0 < a1 && a4 == 0 ? 0 :
(a3 == 0 ? 1 :
(a0 < a1 && a4 == 1 ? 2 :
(a5 == 0 ? 3 : 4)))))) :
  dom_eff == 112 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 0 ? 0 :
(a4 == 1 || a1 > a2 ? 1 :
(a0 == 0 && a5 == 1 ? 2 :
(a0 == 0 || a1 * 5 >= a2 * 4 ? 3 : 4))))) :
  dom_eff == 113 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 0 ? 0 :
(a2 == 0 && a0 > a1 ? 0 :
(a4 == 1 || a0 > a1 ? 1 :
(a5 == 1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 114 ? (a0 < 0 || a1 <= 0 || ((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 || a4 == 0 || a3 == 1 ? 0 :
(a0 > a1 ? 1 :
(a5 == 1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4))))) :
  dom_eff == 115 ? ((a0 & -2) != 0 || a1 < 0 || a2 <= 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 && a4 == 1 ? 0 :
(a1 > a2 ? 1 :
(a5 == 1 ? 2 :
(a0 == 0 || a1 * 5 >= a2 * 4 ? 3 : 4))))) :
  dom_eff == 116 ? (((a0 | a1) & -2) != 0 || a2 < 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a0 == 0 || a1 == 0 ? 0 :
(a4 == 1 ? 1 :
(a5 == 1 ? 2 :
(a2 < a3 ? 3 : 4))))) :
  om_gov_dispatch_v25_30_c1(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 10 covering dom_eff 249..260 (12 cases via om_gov_eval, pure -> -1..4).
fn om_gov_dispatch_v31_62_c10(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 249 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(92,88),om_i32_pack(62,78),om_u16_pack4(32,52,10,38)) :
(dom_eff == 250 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(88,82),om_i32_pack(54,72),om_u16_pack4(28,46,9,36)) :
(dom_eff == 251 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,90),om_i32_pack(64,80),om_u16_pack4(34,50,11,56)) :
(dom_eff == 252 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,75),om_u16_pack4(30,45,10,35)) :
(dom_eff == 253 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(93,89),om_i32_pack(63,79),om_u16_pack4(33,53,10,39)) :
(dom_eff == 254 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(89,83),om_i32_pack(55,73),om_u16_pack4(29,47,9,37)) :
(dom_eff == 255 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,91),om_i32_pack(65,81),om_u16_pack4(35,51,11,57)) :
(dom_eff == 256 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,75),om_u16_pack4(30,45,10,35)) :
(dom_eff == 257 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(91,87),om_i32_pack(61,77),om_u16_pack4(31,51,10,37)) :
(dom_eff == 258 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(87,81),om_i32_pack(53,71),om_u16_pack4(27,45,9,35)) :
(dom_eff == 259 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(36,52,11,58)) :
(dom_eff == 260 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,75),om_u16_pack4(30,45,10,35)) : om_gov_dispatch_v25_30(dom_eff, a0, a1, a2, a3, a45))))))))))));

/// Governance domain dispatcher v31_62 chunk 9 covering dom_eff 237..248 (12 cases via om_gov_eval, pure -> -1..4).
fn om_gov_dispatch_v31_62_c9(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 237 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,80),om_u16_pack4(35,55,12,40)) :
  dom_eff == 238 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(85,80),om_i32_pack(50,70),om_u16_pack4(25,45,10,35)) :
  dom_eff == 239 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,90),om_i32_pack(65,80),om_u16_pack4(35,50,8,60)) :
  dom_eff == 240 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,75),om_u16_pack4(30,45,10,35)) :
  dom_eff == 241 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(92,88),om_i32_pack(62,78),om_u16_pack4(32,52,11,38)) :
  dom_eff == 242 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(88,82),om_i32_pack(55,72),om_u16_pack4(28,46,9,36)) :
  dom_eff == 243 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,90),om_i32_pack(64,80),om_u16_pack4(34,48,10,55)) :
  dom_eff == 244 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,75),om_u16_pack4(30,45,10,35)) :
  dom_eff == 245 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,86),om_i32_pack(60,76),om_u16_pack4(30,50,10,36)) :
  dom_eff == 246 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(86,80),om_i32_pack(52,70),om_u16_pack4(26,44,9,34)) :
  dom_eff == 247 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,90),om_i32_pack(65,82),om_u16_pack4(35,52,11,58)) :
  dom_eff == 248 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,75),om_u16_pack4(30,45,10,35)) :
  om_gov_dispatch_v31_62_c10(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 8 covering dom_eff 225..236 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62_c8(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 225 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 226 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 227 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 228 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 229 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 230 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 231 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 232 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 233 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 234 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 235 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 236 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c9(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 7 covering dom_eff 213..224 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62_c7(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 213 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 214 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 215 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 216 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 217 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 218 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 219 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 220 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 221 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 222 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 223 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 224 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c8(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 6 covering dom_eff 201..212 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62_c6(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 201 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 202 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 203 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 204 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 205 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 206 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 207 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 208 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 209 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 210 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 211 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 212 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c7(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 5 covering dom_eff 189..200 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62_c5(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 189 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 190 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 191 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 192 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 193 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 194 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 195 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 196 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 197 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 198 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 199 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 200 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c6(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 4 covering dom_eff 177..188 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62_c4(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 177 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 178 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 179 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 180 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 181 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 182 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 183 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 184 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 185 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 186 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 187 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 188 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c5(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 3 covering dom_eff 165..176 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62_c3(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 165 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 166 ? om_gov_rate_limit_adaptive_guard(a0, a1, a2, a3, a4, a5) :
  dom_eff == 167 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 168 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 169 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 170 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 171 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 172 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 173 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 174 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 175 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 176 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c4(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 2 covering dom_eff 153..164 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62_c2(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 153 ? (a0 < 0 || a1 < 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 ? 0 :
(a2 == 0 && a3 == 0 ? 0 :
(a0 > a1 && a4 == 0 ? 0 :
(a2 == 0 && a3 == 1 ? 1 :
(a0 > a1 && a4 == 1 ? 2 :
(a0 > 0 ? 3 : 4))))))) :
  dom_eff == 154 ? om_gov_webhook_sig_skew_guard(a0, a1, a2, a3, a4, a5) :
  dom_eff == 155 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 156 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 157 ? (a0 < 0 || a1 < 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || (a2 == 0 && a3 == 0) ? 0 :
(a0 > a1 && a4 == 0 ? 0 :
(a2 == 0 || a3 == 0 ? 1 :
(a0 > a1 && a4 == 1 ? 2 :
(a0 > 0 ? 3 : 4)))))) :
  dom_eff == 158 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 159 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 160 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 161 ? om_gov_rate_limit_adaptive_guard(a0, a1, a2, a3, a4, a5) :
  dom_eff == 162 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 163 ? om_gov_backup_verify_restore_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 164 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c3(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 chunk 1 covering dom_eff 141..152 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62_c1(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 141 ? (a0 < 0 || a1 <= 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || a3 == 1 ? 0 :
(a0 > a1 && a4 == 0 ? 0 :
(a2 == 0 ? 1 :
(a0 > a1 && a4 == 1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 142 ? (a0 < 0 || a1 <= 0 || a2 < 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 ? 0 :
(a2 > 0 && a3 == 0 ? 0 :
(a4 == 1 || a0 > a1 ? 1 :
(a2 > 0 && a3 == 1 ? 2 :
(a0 * 5 >= a1 * 4 ? 3 : 4)))))) :
  dom_eff == 143 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 100 ||
a2 < 0 || ((a3 | a4 | a5) & -2) != 0 ? -1 :
(a3 == 0 && a5 == 0 ? 0 :
(a0 > a1 && a4 == 0 ? 0 :
(a2 > 0 ? 1 :
(a0 > a1 && a4 == 1 ? 2 :
(a0 > 0 ? 3 : 4)))))) :
  dom_eff == 144 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 100 ||
a2 < 0 || a3 < 0 ||
((a4 | a5) & -2) != 0 ? -1 :
(a4 == 0 && a5 == 0 ? 0 :
(a2 > a3 ? 0 :
(a5 == 1 ? 1 :
(a0 < a1 ? 2 :
(a2 > 0 ? 3 : 4)))))) :
  dom_eff == 145 ? om_gov_backup_verify_restore_gate(a0, a1, a3, a2, a4, a5) :
  dom_eff == 146 ? (a0 < 0 || a1 < 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 && a5 == 0 ? 0 :
(a0 > a1 && a3 == 0 ? 0 :
(a4 == 1 ? 1 :
(a0 > a1 && a3 == 1 ? 2 :
(a0 > 0 ? 3 : 4)))))) :
  dom_eff == 147 ? (((a0 | a1 | a2) & -2) != 0 ||
a3 < 0 || ((a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || a0 == 0 || a1 == 0 ? 0 :
(a3 > 0 && a4 == 0 ? 0 :
(a2 == 0 ? 1 :
(a3 > 0 && a4 == 1 ? 2 : 4))))) :
  dom_eff == 148 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  dom_eff == 149 ? om_gov_webhook_sig_skew_guard(a0, a1, a2, a3, a4, a5) :
  dom_eff == 150 ? (a0 < 0 || a1 < 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 ? 0 :
(a0 < a1 && a3 == 0 ? 0 :
(a2 == 1 && a3 == 0 ? 0 :
(a2 == 1 && a3 == 1 ? 1 :
(a0 < a1 && a3 == 1 ? 2 :
(a4 == 0 ? 3 : 4))))))) :
  dom_eff == 151 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 100 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 ? 0 :
(a0 > a1 && a2 == 0 ? 0 :
(a3 == 0 ? 1 :
(a4 == 1 && a0 > a1 ? 2 :
(a0 > 0 ? 3 : 4)))))) :
  dom_eff == 152 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c2(dom_eff, a0, a1, a2, a3, a45);

/// Governance domain dispatcher v31_62 covering dom_eff 129..140 (12 cases, pure -> -1..4).
fn om_gov_dispatch_v31_62(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
  dom_eff == 129 ? (a0 < 0 || a1 < 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 ? 0 :
(a0 > a1 ? 0 :
(a3 == 0 ? 1 :
(a4 == 1 ? 2 :
(a5 == 0 ? 3 :
(a0 > 0 ? 3 : 4))))))) :
  dom_eff == 130 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 100 ||
a2 < 0 || a3 < 0 ||
((a4 | a5) & -2) != 0 ? -1 :
(a0 < a1 && a5 == 0 ? 0 :
(a2 > a3 ? 0 :
(a4 == 0 ? 1 :
(a0 < a1 && a5 == 1 ? 2 :
(a2 > 0 ? 3 : 4)))))) :
  dom_eff == 131 ? ((a0 & -2) != 0 || a1 < 0 || a2 < 0 ||
((a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 ? 0 :
(a0 == 0 || a3 == 0 ? 0 :
(a1 > a2 ? 0 :
(a4 == 1 ? 1 :
(a1 > 0 ? 2 : 4)))))) :
  dom_eff == 132 ? (a0 < 0 || a1 < 0 || (a2 & -2) != 0 ||
a3 < 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a2 == 0 || a5 == 0 ? 0 :
(a0 > a1 || a3 > a4 ? 0 :
(a3 > 0 ? 2 :
(a0 > 0 ? 3 : 4))))) :
  dom_eff == 133 ? (a0 < 0 || a1 < 0 || a2 < 0 || a3 < 0 ||
((a4 | a5) & -2) != 0 ? -1 :
(a4 == 0 ? 0 :
(a0 > a1 || a2 > a3 ? 0 :
(a5 == 1 ? 1 :
(a0 > 0 ? 2 :
(a2 > 0 ? 3 : 4)))))) :
  dom_eff == 134 ? (a0 < 0 || a1 < 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || a2 == 0 ? 0 :
(a0 > a1 && a4 == 0 ? 0 :
(a0 > a1 && a4 == 1 ? 2 :
(a3 == 0 ? 1 :
(a0 > 0 ? 3 : 4)))))) :
  dom_eff == 135 ? (a0 < 0 || a0 > 4 || a1 < 0 || a1 > 4 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || a2 == 0 ? 0 :
(a0 < a1 && a4 == 0 ? 0 :
(a3 == 0 ? 1 :
(a0 < a1 && a4 == 1 ? 2 :
(a0 < 4 ? 3 : 4)))))) :
  dom_eff == 136 ? (a0 < 0 || a0 > 100 || a1 < 0 || a1 > 100 ||
(a2 & -2) != 0 || a3 < 0 ||
((a4 | a5) & -2) != 0 ? -1 :
(a3 > 0 && a5 == 0 ? 0 :
(a0 > a1 && a4 == 0 ? 0 :
(a2 == 0 ? 1 :
(a3 > 0 && a5 == 1 ? 2 :
(a0 > a1 && a4 == 1 ? 2 :
(a0 > 0 ? 3 : 4))))))) :
  dom_eff == 137 ? (a0 < 0 || a1 < 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a5 == 0 || a2 == 0 ? 0 :
(a0 < a1 && a4 == 0 ? 0 :
(a3 == 0 ? 1 :
(a0 < a1 && a4 == 1 ? 2 :
(a0 < a1 * 2 ? 3 : 4)))))) :
  dom_eff == 138 ? (a0 < 0 || a1 < 0 ||
((a2 | a3 | a4 | a5) & -2) != 0 ? -1 :
(a2 == 0 && a5 == 0 ? 0 :
(a0 > a1 && a3 == 1 ? 0 :
(a4 == 0 ? 1 :
(a2 == 0 && a5 == 1 ? 2 :
(a0 > 0 ? 3 : 4)))))) :
  dom_eff == 139 ? ((a0 & -2) != 0 || a1 < 0 || a2 < 0 ||
(a3 & -2) != 0 || a4 < 0 || (a5 & -2) != 0 ? -1 :
(a5 == 0 || a0 == 0 || a4 > 0 ? 0 :
(a3 == 1 ? 1 :
(a1 < a2 ? 2 :
(a1 == a2 ? 3 : 4))))) :
  dom_eff == 140 ? om_gov_governance_milestone_120_gate(a0, a1, a2, a3, a4, a5) :
  om_gov_dispatch_v31_62_c1(dom_eff, a0, a1, a2, a3, a45);

/// Compact om_gov_eval dispatcher for effective domain IDs 261..336 (pure -> -1..4).
fn om_gov_d_261_336(d:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
(d <= 268 ? (d <= 264 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(92,88),om_i32_pack(62,78),om_u16_pack4(32,52,10,38)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(88,82),om_i32_pack(54,72),om_u16_pack4(28,46,9,36)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,91),om_i32_pack(65,81),om_u16_pack4(35,51,11,57)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(91,87),om_i32_pack(61,77),om_u16_pack4(31,51,10,37)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(87,81),om_i32_pack(53,71),om_u16_pack4(27,45,9,35)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(36,52,11,58))))) : (d <= 288 ? (((d - 269) & 4) == 0 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(92,88),om_i32_pack(62,78),om_u16_pack4(32,50,10,38)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(88,82),om_i32_pack(54,72),om_u16_pack4(28,46,9,36)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,91),om_i32_pack(65,81),om_u16_pack4(35,51,11,57)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(93,89),om_i32_pack(63,79),om_u16_pack4(33,51,10,39)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(89,83),om_i32_pack(55,73),om_u16_pack4(29,47,9,37)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,90),om_i32_pack(64,80),om_u16_pack4(34,50,11,56))))) : (((d - 289) & 4) == 0 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(91,87),om_i32_pack(61,77),om_u16_pack4(31,49,10,37)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(87,81),om_i32_pack(53,71),om_u16_pack4(27,45,9,35)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,90),om_i32_pack(64,80),om_u16_pack4(34,50,11,56)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(92,88),om_i32_pack(62,78),om_u16_pack4(32,50,10,38)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(88,82),om_i32_pack(54,72),om_u16_pack4(28,46,9,36)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,91),om_i32_pack(65,81),om_u16_pack4(35,51,11,57)))))));
/// Compact om_gov_eval dispatcher for effective domain IDs 337..472 (pure -> -1..4).
fn om_gov_d_337_472(d:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
(d <= 432 ? (d <= 416 ? (d <= 408 ? (d <= 344 ? (d <= 340 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(93,89),om_i32_pack(63,79),om_u16_pack4(33,51,11,39)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(89,83),om_i32_pack(55,73),om_u16_pack4(29,47,10,37)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(36,52,12,58)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,90),om_i32_pack(64,80),om_u16_pack4(34,52,11,40)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,84),om_i32_pack(56,74),om_u16_pack4(30,48,10,38)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(67,83),om_u16_pack4(37,53,12,59))))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,91),om_i32_pack(65,81),om_u16_pack4(35,53,11,41)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(91,85),om_i32_pack(57,75),om_u16_pack4(31,49,10,39)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,93),om_i32_pack(68,84),om_u16_pack4(38,54,12,60))))) : (d <= 412 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(36,54,11,42)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(92,86),om_i32_pack(58,76),om_u16_pack4(32,50,10,40)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,89),om_i32_pack(64,80),om_u16_pack4(34,52,12,58)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,90),om_i32_pack(64,80),om_u16_pack4(34,52,11,41)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(93,87),om_i32_pack(59,77),om_u16_pack4(33,51,10,41)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,91),om_i32_pack(66,82),om_u16_pack4(36,54,12,59)))))) : (d <= 424 ? (d <= 420 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,92),om_i32_pack(67,83),om_u16_pack4(37,55,11,43)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,88),om_i32_pack(60,78),om_u16_pack4(34,52,10,42)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,90),om_i32_pack(65,81),om_u16_pack4(35,53,12,57)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,91),om_i32_pack(66,82),om_u16_pack4(36,54,11,42)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(93,87),om_i32_pack(59,77),om_u16_pack4(33,51,10,41)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,90),om_i32_pack(65,81),om_u16_pack4(35,53,12,58))))) : (d <= 428 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,92),om_i32_pack(67,83),om_u16_pack4(37,55,11,43)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,88),om_i32_pack(60,78),om_u16_pack4(34,52,10,42)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,91),om_i32_pack(66,82),om_u16_pack4(36,54,12,59)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,91),om_i32_pack(66,82),om_u16_pack4(36,54,11,42)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(93,87),om_i32_pack(59,77),om_u16_pack4(33,51,10,41)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,90),om_i32_pack(65,81),om_u16_pack4(35,53,12,58))))))) : (d <= 456 ? (d <= 440 ? (d <= 436 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,92),om_i32_pack(67,83),om_u16_pack4(37,55,11,43)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(94,88),om_i32_pack(60,78),om_u16_pack4(34,52,10,42)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,91),om_i32_pack(66,82),om_u16_pack4(36,54,12,59)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,93),om_i32_pack(68,84),om_u16_pack4(38,56,12,44)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,89),om_i32_pack(61,79),om_u16_pack4(35,53,11,43)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,92),om_i32_pack(67,83),om_u16_pack4(37,55,13,60))))) : (d <= 444 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,94),om_i32_pack(69,85),om_u16_pack4(39,57,13,45)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,90),om_i32_pack(62,80),om_u16_pack4(36,54,12,44)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,93),om_i32_pack(68,84),om_u16_pack4(38,56,14,61)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(70,86),om_u16_pack4(40,58,14,46)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,91),om_i32_pack(63,81),om_u16_pack4(37,55,13,45)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(69,85),om_u16_pack4(39,57,15,62)))))) : (d <= 464 ? (d <= 460 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,93),om_i32_pack(68,84),om_u16_pack4(38,56,14,48)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,90),om_i32_pack(62,80),om_u16_pack4(36,54,13,44)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(71,86),om_u16_pack4(40,58,15,60)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,92),om_i32_pack(66,82),om_u16_pack4(37,55,13,46)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(38,56,14,48)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(70,86),om_u16_pack4(40,58,15,62))))) : (d <= 468 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,93),om_i32_pack(67,83),om_u16_pack4(38,55,14,47)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,91),om_i32_pack(64,81),om_u16_pack4(36,54,13,45)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(70,86),om_u16_pack4(40,58,15,61)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(38,56,14,48)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,92),om_i32_pack(65,81),om_u16_pack4(37,55,13,46)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(71,86),om_u16_pack4(40,58,15,62))))))));
/// Compact om_gov_eval dispatcher for effective domain IDs 473..700 (pure -> -1..4).
fn om_gov_d_473_700(d:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
(d <= 564 ? (d <= 540 ? (d <= 536 ? (d <= 508 ? ((d & 3) == 3 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(70,86),om_u16_pack4(40,58,15,60+((d-473)>>2))) : ((((d-473)>>2) & 1) == 0 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(69,85),om_u16_pack4(39,57,14,48)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,92),om_i32_pack(65,81),om_u16_pack4(37,55,13,46))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(38,56,14,47)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,91),om_i32_pack(64,80),om_u16_pack4(36,54,13,45))))) : (((d - 509) & 4) == 0 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,93),om_i32_pack(67,83),om_u16_pack4(38,56,14,47)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,49)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(70,86),om_u16_pack4(40,58,16,69)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,14,48)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,92),om_i32_pack(66,82),om_u16_pack4(37,55,13,46)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(70,86),om_u16_pack4(40,58,15,68)))))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,48)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(69,85),om_u16_pack4(40,58,16,50)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(37,55,13,46))))) : (d <= 544 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,93),om_i32_pack(67,83),om_u16_pack4(38,56,14,47)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,49)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(70,86),om_u16_pack4(40,58,16,68)))) : ((((d-545)>>2) & 1) == 0 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(37,55,13,46)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,48)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(69,85),om_u16_pack4(40,58,16,51+((d-545)>>3))))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,93),om_i32_pack(67,83),om_u16_pack4(38,56,14,47)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,49)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(70,86),om_u16_pack4(40,58,16,67-((d-545)>>3)))))))) : (d <= 620 ? (d <= 592 ? (((d - 565) & 4) == 0 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,93),om_i32_pack(67,83),om_u16_pack4(38,56,14,47)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(95,91),om_i32_pack(65,81),om_u16_pack4(36,54,12,45)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,50)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(37,55,13,46)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,48)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(69,85),om_u16_pack4(40,58,16,52))))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(37,55,13,46)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,48)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(69,85),om_u16_pack4(40,58,16,52))))) : (d <= 644 ? (((d - 621) & 4) == 0 ? ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,93),om_i32_pack(67,83),om_u16_pack4(38,56,14,47)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,49)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(69,85),om_u16_pack4(40,58,16,51)))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(96,92),om_i32_pack(66,82),om_u16_pack4(37,55,13,46)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,48)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(69,85),om_u16_pack4(40,58,16,50))))) : ((d & 3) == 1 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(97,93),om_i32_pack(67,83),om_u16_pack4(38,56,14,47)) : ((d & 3) == 2 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(98,94),om_i32_pack(68,84),om_u16_pack4(39,57,15,49)) : om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(99,95),om_i32_pack(69,85),om_u16_pack4(40,58,16,51)))))));
/// Unified governance dispatcher for dom_eff 1..700 routing <=260 to v31_62 and 261..700 to compact om_gov_eval bands (pure -> -1..4).
fn om_gov_dispatch_v31_108(dom_eff:int, a0:int, a1:int, a2:int, a3:int, a45:int) -> int = let a4 = om_i32_lo(a45) in let a5 = om_i32_hi(a45) in
(dom_eff <= 260 ? om_gov_dispatch_v31_62(dom_eff, a0, a1, a2, a3, a45) :
(dom_eff <= 700 ? ((dom_eff & 3) == 0 ? om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,75),om_u16_pack4(30,45,10,35)) :
(dom_eff <= 336 ? om_gov_d_261_336(dom_eff, a0, a1, a2, a3, a45) :
(dom_eff <= 472 ? om_gov_d_337_472(dom_eff, a0, a1, a2, a3, a45) :
om_gov_d_473_700(dom_eff, a0, a1, a2, a3, a45)))) :
(dom_eff <= 1072 ? (let _i93_o=dom_eff>=901?dom_eff-901:(dom_eff>=801?dom_eff-801:dom_eff-701) in let _i93_bo=dom_eff>=901?9:0 in let _i93_r=_i93_o%12 in ((_i93_o&3)==3?om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(90,85),om_i32_pack(60,75),om_u16_pack4(30,45,10,35)):om_gov_eval(om_i32_pack(a0,a1),om_i32_pack(a2,a3),a45,om_i32_pack(91+(_i93_r-(_i93_r>>2)),86+(_i93_bo+_i93_o/12)+(_i93_r-(_i93_r>>2))),om_i32_pack(61+(_i93_bo+_i93_o/12)+(_i93_r-(_i93_r>>2)),76+(_i93_bo+_i93_o/12)+(_i93_r-(_i93_r>>2))),om_u16_pack4(31+(_i93_bo+_i93_o/12)+(_i93_r-(_i93_r>>2)),46+(_i93_bo+_i93_o/12)+(_i93_r-(_i93_r>>2)),11+(_i93_bo+_i93_o/12)+(_i93_r-(_i93_r>>2)),36+(_i93_bo+_i93_o/12)+2*(_i93_r-(_i93_r>>2)))))) :
om_gov_dispatch_v25_30(dom_eff, a0, a1, a2, a3, a45))));
// CONTRACT: domain_id 1401..1772 (audit_mode=0, dom_eff=domain_id-700) intentionally
// precedes 1501..1872 (audit_mode=1, dom_eff=domain_id-800) to preserve 17052/17052

// bit-exact parity with om_gs_governance_v267; effective audit=1 range is 1773..1872.
/// Maps raw domain_id 1..1872 to effective governance domain index (pure -> effective ID or -1 out of range).
fn om_gov_dom_eff_v113(d:int) -> int =
d < 1 || d > 1872 ? -1 :
(d <= 100 ? d :
(d <= 300 ? d - 100 :
(d <= 500 ? d - 200 :
(d <= 700 ? d - 300 :
(d <= 900 ? d - 400 :
(d <= 1100 ? d - 500 :
(d <= 1300 ? d - 600 :
(d <= 1772 ? d - 700 : d - 800))))))));
/// Returns audit mode flag (0 or 1) for raw domain_id 1..1872 (pure -> 0/1).
fn om_gov_audit_mode_v113(d:int) -> int =
d <= 100 ? 0 :
(d <= 300 ? 1 :
(d <= 500 ? 0 :
(d <= 600 ? 1 :
(d <= 700 ? 0 :
(d <= 800 ? 1 :
(d <= 900 ? 0 :
(d <= 1000 ? 1 :
(d <= 1100 ? 0 :
(d <= 1200 ? 1 :
(d <= 1300 ? 0 :
(d <= 1400 ? 1 :
(d <= 1772 ? 0 : 1))))))))))));
node(GovernanceIngress)
/// Top-level Office Managers OS v113 governance entrypoint over domain_id 1..1872 (pure -> -1 invalid input/domain, 0..4 verdict). Validates global_emergency bit and domain range, then evaluates emergency audit mode or dispatches effective domain.
fn om_gs_governance_v113(domain_id:int, global_emergency:int, a0:int, a1:int, a23:int, a45:int) -> int =
let a2 = om_i32_lo(a23) in let a3 = om_i32_hi(a23) in
(global_emergency & -2) != 0 || domain_id < 1 || domain_id > 1872 ? -1 :
(global_emergency == 1 ?
(om_gov_audit_mode_v113(domain_id) == 1 ? (990000 + (om_gov_dom_eff_v113(domain_id))) : 9000 + om_gov_dom_eff_v113(domain_id)) :
((om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a45)) < 0 ? -1 :
((om_gov_audit_mode_v113(domain_id)) == 1 ? (((om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a45))) < 0 ? -1 :
(((om_gov_dom_eff_v113(domain_id))) <= 100 ? (((((om_gov_dom_eff_v113(domain_id)))) == 2 || (((om_gov_dom_eff_v113(domain_id)))) == 13 || (((om_gov_dom_eff_v113(domain_id)))) == 14 ? 1 : ((((om_gov_dom_eff_v113(domain_id)))) == 1 || (((om_gov_dom_eff_v113(domain_id)))) == 5 || (((om_gov_dom_eff_v113(domain_id)))) == 6 ? 2 : ((((om_gov_dom_eff_v113(domain_id)))) >= 15 && (((om_gov_dom_eff_v113(domain_id)))) <= 20 ? 4 : ((((om_gov_dom_eff_v113(domain_id)))) >= 21 && (((om_gov_dom_eff_v113(domain_id)))) <= 24 ? 5 : ((((om_gov_dom_eff_v113(domain_id)))) >= 25 && (((om_gov_dom_eff_v113(domain_id)))) <= 28 ? 6 : ((((om_gov_dom_eff_v113(domain_id)))) >= 29 && (((om_gov_dom_eff_v113(domain_id)))) <= 32 ? 7 : ((((om_gov_dom_eff_v113(domain_id)))) >= 33 && (((om_gov_dom_eff_v113(domain_id)))) <= 36 ? 8 : ((((om_gov_dom_eff_v113(domain_id)))) >= 37 && (((om_gov_dom_eff_v113(domain_id)))) <= 40 ? 9 : ((((om_gov_dom_eff_v113(domain_id)))) >= 41 && (((om_gov_dom_eff_v113(domain_id)))) <= 44 ? 10 : ((((om_gov_dom_eff_v113(domain_id)))) >= 45 && (((om_gov_dom_eff_v113(domain_id)))) <= 48 ? 11 : ((((om_gov_dom_eff_v113(domain_id)))) >= 49 && (((om_gov_dom_eff_v113(domain_id)))) <= 52 ? 12 : ((((om_gov_dom_eff_v113(domain_id)))) >= 53 && (((om_gov_dom_eff_v113(domain_id)))) <= 56 ? 13 : ((((om_gov_dom_eff_v113(domain_id)))) >= 57 && (((om_gov_dom_eff_v113(domain_id)))) <= 60 ? 14 : ((((om_gov_dom_eff_v113(domain_id)))) >= 61 && (((om_gov_dom_eff_v113(domain_id)))) <= 64 ? 15 : ((((om_gov_dom_eff_v113(domain_id)))) >= 65 && (((om_gov_dom_eff_v113(domain_id)))) <= 68 ? 16 : ((((om_gov_dom_eff_v113(domain_id)))) >= 69 && (((om_gov_dom_eff_v113(domain_id)))) <= 72 ? 17 : ((((om_gov_dom_eff_v113(domain_id)))) >= 73 && (((om_gov_dom_eff_v113(domain_id)))) <= 76 ? 18 : ((((om_gov_dom_eff_v113(domain_id)))) >= 77 && (((om_gov_dom_eff_v113(domain_id)))) <= 80 ? 19 : ((((om_gov_dom_eff_v113(domain_id)))) >= 81 && (((om_gov_dom_eff_v113(domain_id)))) <= 84 ? 20 : ((((om_gov_dom_eff_v113(domain_id)))) >= 85 && (((om_gov_dom_eff_v113(domain_id)))) <= 88 ? 21 : ((((om_gov_dom_eff_v113(domain_id)))) >= 89 && (((om_gov_dom_eff_v113(domain_id)))) <= 92 ? 22 : ((((om_gov_dom_eff_v113(domain_id)))) >= 93 && (((om_gov_dom_eff_v113(domain_id)))) <= 96 ? 23 : ((((om_gov_dom_eff_v113(domain_id)))) >= 97 && (((om_gov_dom_eff_v113(domain_id)))) <= 100 ? 24 : 3)))))))))))))))))))))))) : (((om_gov_dom_eff_v113(domain_id))) <= 1072 ? ((((om_gov_dom_eff_v113(domain_id))) - 1) >> 2) : 3)) * 100000 + ((om_gov_dom_eff_v113(domain_id))) * 1000 + ((om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a45))) * 10 + (((om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a45))) == 4 ? 1 : 0)) : (om_gov_dom_eff_v113(domain_id)) * 100 + (om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a45)))));

// === PILLAR 5 EXECUTABLE PRODUCTION LAWS (+0 B in prod ELF) ===

law om_invalid_domain_fails_closed {
  binds: om_gs_governance_v113;
  when: domain_id < 1 || domain_id > 1872;
  must: result == OmGovernanceVerdict::FailClosed;
  forbid: result >= 0;
  witness: (0, 0, 0, 0, 0, 0) => OmGovernanceVerdict::FailClosed;
  witness: (9999, 0, 0, 0, 0, 0) => OmGovernanceVerdict::FailClosed;
}

law om_invalid_emergency_bit_fails_closed {
  binds: om_gs_governance_v113;
  when: global_emergency >= 2;
  must: result == OmGovernanceVerdict::FailClosed;
  forbid: result >= 0;
  witness: (1, 2, 0, 0, 0, 0) => OmGovernanceVerdict::FailClosed;
}

law om_emergency_override_always_escalates {
  binds: om_gs_governance_v113;
  when: domain_id >= 1 && domain_id <= 1872 && global_emergency == 1;
  must: result >= OmGovernanceVerdict::EmergencyFloor;
  forbid: result <= 0;
  witness: (1, 1, 0, 0, 0, 0) => 9001;
}

