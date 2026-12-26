// bit-exact parity with om_gs_governance_v267; effective audit=1 range is 1773..1872.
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
fn om_gs_governance_v113(domain_id:int, global_emergency:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int) -> int =
(global_emergency & -2) != 0 || domain_id < 1 || domain_id > 1872 ? -1 :
(global_emergency == 1 ?
(om_gov_audit_mode_v113(domain_id) == 1 ? (990000 + (om_gov_dom_eff_v113(domain_id))) : 9000 + om_gov_dom_eff_v113(domain_id)) :
((om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a4, a5)) < 0 ? -1 :
((om_gov_audit_mode_v113(domain_id)) == 1 ? (((om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a4, a5))) < 0 ? -1 :
(((om_gov_dom_eff_v113(domain_id))) <= 100 ? (((((om_gov_dom_eff_v113(domain_id)))) == 2 || (((om_gov_dom_eff_v113(domain_id)))) == 13 || (((om_gov_dom_eff_v113(domain_id)))) == 14 ? 1 : ((((om_gov_dom_eff_v113(domain_id)))) == 1 || (((om_gov_dom_eff_v113(domain_id)))) == 5 || (((om_gov_dom_eff_v113(domain_id)))) == 6 ? 2 : ((((om_gov_dom_eff_v113(domain_id)))) >= 15 && (((om_gov_dom_eff_v113(domain_id)))) <= 20 ? 4 : ((((om_gov_dom_eff_v113(domain_id)))) >= 21 && (((om_gov_dom_eff_v113(domain_id)))) <= 24 ? 5 : ((((om_gov_dom_eff_v113(domain_id)))) >= 25 && (((om_gov_dom_eff_v113(domain_id)))) <= 28 ? 6 : ((((om_gov_dom_eff_v113(domain_id)))) >= 29 && (((om_gov_dom_eff_v113(domain_id)))) <= 32 ? 7 : ((((om_gov_dom_eff_v113(domain_id)))) >= 33 && (((om_gov_dom_eff_v113(domain_id)))) <= 36 ? 8 : ((((om_gov_dom_eff_v113(domain_id)))) >= 37 && (((om_gov_dom_eff_v113(domain_id)))) <= 40 ? 9 : ((((om_gov_dom_eff_v113(domain_id)))) >= 41 && (((om_gov_dom_eff_v113(domain_id)))) <= 44 ? 10 : ((((om_gov_dom_eff_v113(domain_id)))) >= 45 && (((om_gov_dom_eff_v113(domain_id)))) <= 48 ? 11 : ((((om_gov_dom_eff_v113(domain_id)))) >= 49 && (((om_gov_dom_eff_v113(domain_id)))) <= 52 ? 12 : ((((om_gov_dom_eff_v113(domain_id)))) >= 53 && (((om_gov_dom_eff_v113(domain_id)))) <= 56 ? 13 : ((((om_gov_dom_eff_v113(domain_id)))) >= 57 && (((om_gov_dom_eff_v113(domain_id)))) <= 60 ? 14 : ((((om_gov_dom_eff_v113(domain_id)))) >= 61 && (((om_gov_dom_eff_v113(domain_id)))) <= 64 ? 15 : ((((om_gov_dom_eff_v113(domain_id)))) >= 65 && (((om_gov_dom_eff_v113(domain_id)))) <= 68 ? 16 : ((((om_gov_dom_eff_v113(domain_id)))) >= 69 && (((om_gov_dom_eff_v113(domain_id)))) <= 72 ? 17 : ((((om_gov_dom_eff_v113(domain_id)))) >= 73 && (((om_gov_dom_eff_v113(domain_id)))) <= 76 ? 18 : ((((om_gov_dom_eff_v113(domain_id)))) >= 77 && (((om_gov_dom_eff_v113(domain_id)))) <= 80 ? 19 : ((((om_gov_dom_eff_v113(domain_id)))) >= 81 && (((om_gov_dom_eff_v113(domain_id)))) <= 84 ? 20 : ((((om_gov_dom_eff_v113(domain_id)))) >= 85 && (((om_gov_dom_eff_v113(domain_id)))) <= 88 ? 21 : ((((om_gov_dom_eff_v113(domain_id)))) >= 89 && (((om_gov_dom_eff_v113(domain_id)))) <= 92 ? 22 : ((((om_gov_dom_eff_v113(domain_id)))) >= 93 && (((om_gov_dom_eff_v113(domain_id)))) <= 96 ? 23 : ((((om_gov_dom_eff_v113(domain_id)))) >= 97 && (((om_gov_dom_eff_v113(domain_id)))) <= 100 ? 24 : 3)))))))))))))))))))))))) : (((om_gov_dom_eff_v113(domain_id))) <= 1072 ? ((((om_gov_dom_eff_v113(domain_id))) - 1) >> 2) : 3)) * 100000 + ((om_gov_dom_eff_v113(domain_id))) * 1000 + ((om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a4, a5))) * 10 + (((om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a4, a5))) == 4 ? 1 : 0)) : (om_gov_dom_eff_v113(domain_id)) * 100 + (om_gov_dispatch_v31_108(om_gov_dom_eff_v113(domain_id), a0, a1, a2, a3, a4, a5)))));

// === PILLAR 5 EXECUTABLE PRODUCTION LAWS (+0 B in prod ELF) ===

law om_invalid_domain_fails_closed {
  binds: om_gs_governance_v113;
  when: domain_id < 1 || domain_id > 1872;
  must: result == OmGovernanceVerdict::FailClosed;
  forbid: result >= 0;
  witness: (0, 0, 0, 0, 0, 0, 0, 0) => OmGovernanceVerdict::FailClosed;
  witness: (9999, 0, 0, 0, 0, 0, 0, 0) => OmGovernanceVerdict::FailClosed;
}

law om_invalid_emergency_bit_fails_closed {
  binds: om_gs_governance_v113;
  when: global_emergency >= 2;
  must: result == OmGovernanceVerdict::FailClosed;
  forbid: result >= 0;
  witness: (1, 2, 0, 0, 0, 0, 0, 0) => OmGovernanceVerdict::FailClosed;
}

law om_emergency_override_always_escalates {
  binds: om_gs_governance_v113;
  when: domain_id >= 1 && domain_id <= 1872 && global_emergency == 1;
  must: result >= OmGovernanceVerdict::EmergencyFloor;
  forbid: result <= 0;
  witness: (1, 1, 0, 0, 0, 0, 0, 0) => 9001;
}
