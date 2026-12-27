import "std/policy-eval.gs"
// Pillar 5 Zero-MD Self-Describing Semantic Layer (+0 B ELF64 parity):

enum TenderVerdict {
  OobSentinel = 90099
}

topology TenderCore {
  node TenderIngress;
  node CategoryDispatch;
  edge TenderIngress -> CategoryDispatch;
  edge CategoryDispatch -> CategoryDispatch;
  forbid CategoryDispatch -> TenderIngress;
}

machine TenderLifecycleFsm {
  state Submitted, BoundsCheck, ExpertiseGate, AcceptanceCheck, Approved, Refused, OobRejected;
  initial Submitted;
  terminal Approved, Refused, OobRejected;
  transition Submitted -> BoundsCheck on DecodeCategory;
  transition Submitted -> OobRejected on OobCategory;
  transition BoundsCheck -> ExpertiseGate on TermsValid;
  transition BoundsCheck -> OobRejected on OutOfRange;
  transition ExpertiseGate -> AcceptanceCheck on ExpertiseOk;
  transition ExpertiseGate -> Refused on MissingExpertise;
  transition AcceptanceCheck -> Approved on EisSigned;
  transition AcceptanceCheck -> Refused on MotivatedRefusal;
}

node(CategoryDispatch)
/// Tender: ts r4 tail3 over 8 parameters returning int.
fn ts_r4_tail3(a0:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int) -> int = a3==0?base+3:ts_r4_tail4(a0,a4,a5,a6,a7,a8,base);
/// Tender: ts r4 tail4 over 7 parameters returning int.
fn ts_r4_tail4(a0:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int) -> int = a4==0?base+4:(a5==0?base+5:(a6==0||a7==0?base+6:(a8==0?base+7:(a0==2?base+10002:(a0==1?base+10001:base+10000)))));
/// Tender: ts r4 ok over (m, ok0) returning int.
fn ts_r4_ok(m:int, ok0:int) -> int = m==2?ok0+2:(m==1?ok0+1:ok0);
/// Tender: ts r4 hdr20 over 11 parameters returning int.
fn ts_r4_hdr20(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int) -> int = a0>2||a1>k0||a2>10000?base:(a1<k1||a1>k2?base+1:((a0==k3&&a2<k4)||(a0!=k5&&a2<k6)?base+2:-1));
/// Tender: ts r5 hdr 1 over 13 parameters returning int.
fn ts_r5_hdr_1(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int, k7:int, k8:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==k2&&a1<k3)||(a0!=k4&&a1<k5)?base+1: (a2>k6||(a0==k7&&a2>k8)?base+2: -1));
/// Tender: ts r5 hdr 2 over 11 parameters returning int.
fn ts_r5_hdr_2(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==k2&&a1<k3)||(a0!=k4&&a1<k5)?base+1: (a2>k6?base+2: -1));
/// Tender: ts r5 hdr 3 over 13 parameters returning int.
fn ts_r5_hdr_3(a0:int, a1:int, a2:int, a3:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int, k7:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: ((a0==k2&&a1<k3)||(a0!=k4&&a1<k5)?base+2: (a2<k6||a2>k7?base+3: -1)));
/// Tender: ts r5 hdr 4 over 14 parameters returning int.
fn ts_r5_hdr_4(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int, k7:int, k8:int, k9:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==k2&&a1<k3)||(a0!=k4&&a1<k5)?base+1: ((a0==k6&&a2>k7)||(a0!=k8&&a2>k9)?base+2: -1));
/// Tender: ts r5 hdr 5 over 14 parameters returning int.
fn ts_r5_hdr_5(a0:int, a1:int, a2:int, a3:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int, k7:int, k8:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: ((a0==k2&&a1<k3)||(a0!=k4&&a1<k5)?base+2: ((a0==0&&a2>k6)||(a0==1&&a2>k7)||(a0==2&&a2>k8)?base+3: -1)));
/// Tender: ts r5 hdr 6 over 12 parameters returning int.
fn ts_r5_hdr_6(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int, k7:int) -> int = a0>2||a1>100||a2>k0?base: ((a0==k1&&a1<k2)||(a0==k3&&a1<k4)?base+1: (a2>k5||(a0==k6&&a2>k7)?base+2: -1));
/// Tender: ts r5 hdr 7 over 12 parameters returning int.
fn ts_r5_hdr_7(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int, k7:int) -> int = a0>2||a1>k0||a2>k1?base: (a1>k2?base+1: ((a0==k3&&a2>k4)||(a0==1&&a2>k5)||(a0==k6&&a2>k7)?base+2: -1));
/// Tender: ts r5 hdr 8 over 11 parameters returning int.
fn ts_r5_hdr_8(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int) -> int = a0>2||a1>k0||a2>k1?base: (a1<k2?base+1: ((a0==k3&&a2>k4)||(a0!=k5&&a2>k6)?base+2: -1));
/// Tender: ts r5 hdr 9 over 11 parameters returning int.
fn ts_r5_hdr_9(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==k2&&a1>k3)||(a0!=k4&&a1>k5)?base+1: (a2>k6?base+2: -1));
/// Tender: ts r5 hdr 10 over 11 parameters returning int.
fn ts_r5_hdr_10(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int) -> int = a0>2||a1>60||a2>k0?base: ((a0==0&&a1>k1)||(a0==1&&a1>k2)||(a0==2&&a1>k3)?base+1: ((a0==0&&a2>k4)||(a0==1&&a2>k5)||(a0==2&&a2>k6)?base+2: -1));

/// Tender: ts r4 tpl 1 over 16 parameters returning int.
fn ts_r4_tpl_1(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>10000?base: (a1==0||a1>k1?base+1: ((a0==k2&&a2<k3)||(a0!=k4&&a2<k5)?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
/// Tender: ts r4 tpl 2 over 15 parameters returning int.
fn ts_r4_tpl_2(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: (a1<1||a1>k2?base+2: (a2<k3||a2>k4?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
/// Tender: ts r4 tpl 3 over 15 parameters returning int.
fn ts_r4_tpl_3(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==0&&a1>k2)||(a0==1&&a1>k3)||(a0==2&&a1>k4)?base+1: (a2==0?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
/// Tender: ts r4 tpl 4 over 15 parameters returning int.
fn ts_r4_tpl_4(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: (a1<k2||a1>k3?base+2: (a2<k4?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
/// Tender: ts r4 tpl 5 over 16 parameters returning int.
fn ts_r4_tpl_5(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==0&&a1>k2)||(a0==1&&a1>k3)||(a0==2&&a1>k4)?base+1: (a2<k5?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
/// Tender: ts r4 tpl 6 over 16 parameters returning int.
fn ts_r4_tpl_6(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: ((a0==0&&a1>k2)||(a0==1&&a1>k3)||(a0==2&&a1>k4)?base+2: (a2>k5?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
/// Tender: ts r4 tpl 7 over 16 parameters returning int.
fn ts_r4_tpl_7(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: (a1<k2||a1>k3?base+1: ((a0==0&&a2>k4)||(a0!=0&&a2>k5)?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
/// Tender: ts r4 tpl 8 over 16 parameters returning int.
fn ts_r4_tpl_8(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: (a1>k2?base+2: ((a0==0&&a2>k3)||(a0==1&&a2>k4)||(a0==2&&a2>k5)?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
/// Tender: ts r4 tpl 9 over 13 parameters returning int.
fn ts_r4_tpl_9(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int) -> int = a0>2||a1>30||a2>k0?base: (a3==0?base+1: (a1>k1?base+2: (a2>k2?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
/// Tender: ts r4 tpl 10 over 16 parameters returning int.
fn ts_r4_tpl_10(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==0&&a1<k2)||(a0==1&&a1<k3)||(a0==2&&a1<k4)?base+1: (a2>k5?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
/// Tender: ts r4 tpl 11 over 13 parameters returning int.
fn ts_r4_tpl_11(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int) -> int = a0>2||a1>31||a2>k0?base: (a3==0?base+1: (a1<1||a1>10?base+2: (a0==k1&&a2<k2?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
/// Tender: ts r4 tpl 12 over 12 parameters returning int.
fn ts_r4_tpl_12(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int) -> int = a0>2||a1>120||a2>10000?base: (a1<1||a1>60?base+1: ((a0==1&&a2<k0)||(a0!=1&&a2<k1)?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));

/// Tender: ts acceptance payterm art94 over 9 parameters returning int.
fn ts_acceptance_payterm_art94(
pay_days:int,
accepted_pct_bps:int,
expertise_type:int,
is_eis_el_act:int,
has_expertise_report:int,
is_partial_allowed:int,
has_mot_refusal:int,
is_signed_in_eis:int,
is_stage_complete:int
)->int
ensures result>=90310&&result<=100313
=pay_days>180||accepted_pct_bps>10000||expertise_type>3?90310:
(expertise_type==1&&has_expertise_report==0?90311:
(accepted_pct_bps>0&&accepted_pct_bps<10000&&is_partial_allowed==0&&has_mot_refusal==0?90312:
(is_stage_complete==1&&is_signed_in_eis==0&&has_mot_refusal==0?90313:
(is_signed_in_eis==1&&is_eis_el_act==1&&pay_days>7?90314:
(is_signed_in_eis==1&&is_eis_el_act==0&&pay_days>10?90315:
(has_mot_refusal==1?100310:
(accepted_pct_bps>0&&accepted_pct_bps<10000&&is_partial_allowed==1&&is_signed_in_eis==1?100311:
(is_signed_in_eis==1&&is_eis_el_act==1&&pay_days<=7&&accepted_pct_bps==10000?100312:100313))))))));

/// Tender: ts amend term combined art95 over 9 parameters returning int.
fn ts_amend_term_combined_art95(
action_mode:int,
delta_pct_bps:int,
wait_days_since_eis:int,
is_construction:int,
is_price_decrease_only:int,
is_material_breach:int,
is_defect_cured_in_10d:int,
has_written_eis_notice:int,
is_rnp_notify_2d_ok:int
)->int
ensures result>=90470&&result<=100473
=action_mode>1||delta_pct_bps>5000||wait_days_since_eis>60?90470:
(has_written_eis_notice==0?90471:
(action_mode==1&&is_material_breach==0?90472:
(action_mode==1&&is_defect_cured_in_10d==1?100470:
(action_mode==1&&wait_days_since_eis<10?90473:
(action_mode==1&&is_rnp_notify_2d_ok==0?90474:
(action_mode==1?100471:
(is_price_decrease_only==0&&((is_construction==0&&delta_pct_bps>1000)||(is_construction==1&&delta_pct_bps>3000))?90475:
(is_price_decrease_only==1?100472:100473))))))));
/// Tender: ts amendment thresholds art95 over 9 parameters returning int.
fn ts_amendment_thresholds_art95(
law_mode:int,
delta_pct_bps:int,
eis_pub_delay_days:int,
is_price_up:int,
is_construction_work:int,
is_essential_term_changed:int,
has_written_addendum:int,
has_budget_limit_ok:int,
is_policy_allowed_223:int
)->int
ensures result>=90390&&result<=100393
=law_mode>1||delta_pct_bps>5000||eis_pub_delay_days>60?90390:
(has_written_addendum==0?90391:
(law_mode==1&&is_policy_allowed_223==0?90392:
(law_mode==0&&is_essential_term_changed==1?90393:
((law_mode==0&&is_construction_work==0&&delta_pct_bps>1000)||(law_mode==0&&is_construction_work==1&&delta_pct_bps>3000)||(law_mode==1&&delta_pct_bps>3000)?90394:
(has_budget_limit_ok==0||eis_pub_delay_days>5?90395:
(is_price_up==0&&delta_pct_bps==0?100390:
(law_mode==1?100391:
(is_construction_work==1&&delta_pct_bps>1000?100392:100393))))))));

/// Tender: ts antidumping 25pct art37 over 9 parameters returning int.
fn ts_antidumping_25pct_art37(
nmck_tier:int,
drop_bps:int,
sec_mult_bps:int,
has_1_5x_sec:int,
has_goodfaith_3c:int,
has_price_justification:int,
is_advance_paid:int,
goodfaith_price_ok:int,
rnp_clean:int
)->int
ensures result>=90620&&result<=100623
=nmck_tier>2||drop_bps>10000||sec_mult_bps>10000?90620:
(drop_bps<2500?100620:
(is_advance_paid==1?90621:
(nmck_tier==2&&has_price_justification==0?90622:
(nmck_tier==1&&(has_1_5x_sec==0||sec_mult_bps<1500)?90623:
(nmck_tier==0&&has_1_5x_sec==0&&has_goodfaith_3c==0?90624:
(nmck_tier==0&&has_1_5x_sec==0&&has_goodfaith_3c==1&&goodfaith_price_ok==0?90625:
(rnp_clean==0?90626:
(nmck_tier==2?100621:
(has_1_5x_sec==1?100622:100623)))))))));
/// Tender: ts antidumping 44fz over 9 parameters returning int.
fn ts_antidumping_44fz(
nmck_k:int,
bid_drop_bps:int,
sec_mult_bps:int,
has_good_faith:int,
has_price_justification:int,
is_life_support:int,
has_enhanced_sec:int,
is_advance_zero:int,
has_bank_guarantee_ok:int
)->int
ensures result>=90240&&result<=100243
=nmck_k==0||nmck_k>100000000||bid_drop_bps>10000||sec_mult_bps>50000?90240:
(bid_drop_bps<2500?100240:
(has_bank_guarantee_ok==0?90241:
(is_life_support==1&&has_price_justification==0?90242:
(nmck_k>15000&&has_enhanced_sec==0?90243:
(nmck_k<=15000&&has_enhanced_sec==0&&has_good_faith==0?90244:
(has_enhanced_sec==1&&sec_mult_bps<15000?90245:
(has_enhanced_sec==0?100241:
(is_advance_zero==1?100243:100242))))))));
/// Tender: ts antidumping goodfaith art37 over 9 parameters returning int.
fn ts_antidumping_goodfaith_art37(
price_drop_bps:int,
good_faith_contracts:int,
max_prev_pct_bps:int,
nmck_over_15m:int,
has_15x_security:int,
has_advance_payment:int,
has_penalties_in_3y:int,
has_price_calc_proof:int,
is_life_goods:int
)->int
ensures result>=90340&&result<=100343
=price_drop_bps>10000||good_faith_contracts>50||max_prev_pct_bps>20000?90340:
(price_drop_bps<2500?100340:
(has_advance_payment==1?90341:
(is_life_goods==1&&has_price_calc_proof==0?90342:
(nmck_over_15m==1&&has_15x_security==0?90343:
(has_15x_security==1&&has_price_calc_proof==1?100343:
(has_15x_security==1?100342:
(good_faith_contracts<3?90344:
(max_prev_pct_bps<2000||has_penalties_in_3y==1?90345:100341))))))));
/// Tender: ts audit control art99 101 over 9 parameters returning int.
fn ts_audit_control_art99_101(
control_body:int,
presc_days_left:int,
report_delay_days:int,
has_prescription:int,
is_prescription_executed:int,
has_court_stay:int,
is_admin_fine_risk:int,
has_eis_control_pass:int,
is_audit_act_signed:int
)->int
ensures result>=90450&&result<=100453
=control_body>2||presc_days_left>90||report_delay_days>30?90450:
(control_body==0&&has_eis_control_pass==0?90451:
(has_prescription==1&&has_court_stay==1?100450:
(has_prescription==1&&is_prescription_executed==0&&presc_days_left==0?90452:
(report_delay_days>5?90453:
(has_prescription==1&&is_prescription_executed==0&&is_admin_fine_risk==1?90454:
(is_audit_act_signed==0?90455:
(has_prescription==1&&is_prescription_executed==1?100451:
(control_body==0?100452:100453))))))));

/// Tender: ts bank guarantee over 9 parameters returning int.
fn ts_bank_guarantee(
bg_amount_rub_k:int,
req_amount_rub_k:int,
fee_bps:int,
is_irrevocable:int,
in_minfin_registry:int,
bank_rating_high:int,
term_covers_30d:int,
in_eis_registry:int,
no_dispute_clause_ok:int
)->int
ensures result>=90160&&result<=100163
=bg_amount_rub_k<=0||req_amount_rub_k<=0?90160:
(is_irrevocable==0?90161:
(in_minfin_registry==0?90162:
(bg_amount_rub_k<req_amount_rub_k?90163:
(term_covers_30d==0?90164:
(in_eis_registry==0?90165:
(no_dispute_clause_ok==0?90166:
(fee_bps>600?90167:
(bank_rating_high==1&&fee_bps<=150?100163:
(bg_amount_rub_k*10>=req_amount_rub_k*11?100162:
(bank_rating_high==1&&fee_bps<=250?100161:100160))))))))));

/// Tender: ts bid sec spec acct art44 over 9 parameters returning int.
fn ts_bid_sec_spec_acct_art44(
sec_mode:int,
sec_rate_bps:int,
block_status:int,
is_spec_acct_open:int,
has_sufficient_funds:int,
ig_in_eis_ok:int,
is_release_within_1h:int,
is_nmck_over_1m:int,
is_bid_withdrawn_on_time:int
)->int
ensures result>=90580&&result<=100583
=sec_mode>3||sec_rate_bps>10000||block_status>4?90580:
(block_status==3?90581:
(block_status==4?90582:
(sec_mode>=2?100580:
(is_nmck_over_1m==1&&(sec_rate_bps<50||sec_rate_bps>500)?90583:
(sec_mode==0&&is_spec_acct_open==0?90584:
(sec_mode==0&&block_status<=1&&has_sufficient_funds==0?90585:
(sec_mode==1&&ig_in_eis_ok==0?90586:
(block_status==2&&is_release_within_1h==0?90587:
(is_bid_withdrawn_on_time==1&&block_status==2?100581:
(block_status==2?100582:100583))))))))));

/// Tender: ts claims reserves over 9 parameters returning int.
fn ts_claims_reserves(
claim_amount_rub_k:int,
reserve_rub_k:int,
notice_days_left:int,
notice_sent_ontime:int,
liability_cap_present:int,
has_force_majeure:int,
counsel_engaged:int,
evidence_pack_ready:int,
settlement_offered:int
)->int
ensures result>=90210&&result<=100213
=notice_days_left>365?90210:
(claim_amount_rub_k==0?100210:
(notice_sent_ontime==0&&notice_days_left==0?90211:
(notice_sent_ontime==0&&notice_days_left<=3?90215:
(claim_amount_rub_k>=5000&&counsel_engaged==0?90213:
(evidence_pack_ready==0?90214:
(reserve_rub_k<claim_amount_rub_k&&has_force_majeure==0&&liability_cap_present==0?90212:
(settlement_offered==1?100212:
(reserve_rub_k>=claim_amount_rub_k?100211:100213))))))));
/// Tender: ts contract amend 10pct fm art95 over 9 parameters returning int.
fn ts_contract_amend_10pct_fm_art95(
amend_kind:int,
delta_price_bps:int,
delta_vol_bps:int,
is_proportional:int,
has_doc_clause:int,
has_fm_cert:int,
has_eis_pub_ok:int,
has_sec_adjusted:int,
no_subject_change:int
)->int
ensures result>=90720&&result<=100723
=amend_kind>3||delta_price_bps>5000||delta_vol_bps>5000?90720:
(no_subject_change==0?90721:
(amend_kind==0&&has_doc_clause==0?90722:
(amend_kind==0&&(delta_price_bps>1000||delta_vol_bps>1000)?90723:
(amend_kind==0&&is_proportional==0?90724:
(amend_kind==2&&has_fm_cert==0?90725:
(amend_kind==3&&delta_price_bps>3000?90726:
(has_eis_pub_ok==0||has_sec_adjusted==0?90727:
(amend_kind==1?100720:
(amend_kind==2?100722:
(amend_kind==3?100723:100721))))))))));
/// Tender: ts contract amend term art95 over 9 parameters returning int.
fn ts_contract_amend_term_art95(
ct_mode:int,
delta_bps:int,
days_val:int,
is_bilateral_ok:int,
has_eis_3wd_ok:int,
has_legal_succession:int,
has_termination_right:int,
has_notice_delivered:int,
is_cured_in_10d:int
)->int
ensures result>=90880&&result<=100883
=ct_mode>2||delta_bps>5000||days_val>60?90880:
(ct_mode==0&&delta_bps>1000?90881:
(ct_mode==0&&is_bilateral_ok==0?90882:
(has_eis_3wd_ok==0?90883:
(ct_mode==1&&has_termination_right==0?90884:
(ct_mode==1&&has_notice_delivered==0?90885:
(ct_mode==1&&is_cured_in_10d==0&&days_val<10?90886:
(ct_mode==2&&has_legal_succession==0?90887:
(ct_mode==2?100883:
(ct_mode==1&&is_cured_in_10d==1?100882:
(ct_mode==1?100881:100880))))))))));
/// Tender: ts contract amend term v2 art95 over 9 parameters returning int.
fn ts_contract_amend_term_v2_art95(
action_code:int,
price_delta_bps:int,
notice_days:int,
has_written_agreement:int,
has_eis_notice_pub:int,
has_cause_proof:int,
is_violation_cured:int,
is_rnp_sent_2bd:int,
is_term_allowed_by_contract:int
)->int
ensures result>=90560&&result<=100563
=action_code>3||price_delta_bps>10000||notice_days>90?90560:
(action_code<=2&&has_written_agreement==0?90561:
(action_code==0&&price_delta_bps>1000?90562:
(action_code==1&&price_delta_bps>3000?90563:
(action_code==2&&has_cause_proof==0?90564:
(action_code==3&&is_term_allowed_by_contract==0?90565:
(action_code==3&&has_eis_notice_pub==0?90566:
(action_code==3&&notice_days<10?90567:
(action_code==3&&is_violation_cured==0&&is_rnp_sent_2bd==0?90568:
(action_code==3&&is_violation_cured==1?100560:
(action_code==3?100561:
(action_code==2?100562:100563)))))))))));
/// Tender: ts contract amendment art95 over 9 parameters returning int.
fn ts_contract_amendment_art95(
price_delta_bps:int,
qty_delta_bps:int,
amendment_seq:int,
is_essential_term_changed:int,
is_price_decrease_only:int,
has_mutual_agreement:int,
published_in_eis:int,
is_construction_30pct:int,
has_sec_adjusted:int
)->int
ensures result>=90290&&result<=100293
=price_delta_bps>10000||qty_delta_bps>10000||amendment_seq==0||amendment_seq>50?90290:
(has_mutual_agreement==0?90291:
(is_price_decrease_only==0&&((is_construction_30pct==0&&price_delta_bps>1000)||(is_construction_30pct==1&&price_delta_bps>3000))?90292:
(is_construction_30pct==0&&qty_delta_bps>1000?90293:
(is_price_decrease_only==0&&price_delta_bps>0&&has_sec_adjusted==0?90294:
(published_in_eis==0?90295:
(is_price_decrease_only==1&&is_essential_term_changed==0?100290:
(is_construction_30pct==1&&price_delta_bps<=3000?100291:
(price_delta_bps<=1000&&qty_delta_bps<=1000&&is_essential_term_changed==0?100292:100293))))))));
/// Tender: ts contract execution over 9 parameters returning int.
fn ts_contract_execution(
price_rub_k:int,
delay_days:int,
key_rate_bps:int,
is_supplier_fault:int,
is_smp:int,
warranty_required:int,
warranty_provided:int,
violation_type:int,
repeat_violation:int
)->int
ensures result>=90120&&result<=100127
=price_rub_k<=0||delay_days<0||key_rate_bps<0?90120:
(warranty_required==1&&warranty_provided==0?90121:
(repeat_violation==1?90122:
(violation_type==1?
(is_supplier_fault==0?100121:
(price_rub_k<=3000?100122:
(price_rub_k<=50000?100123:100124))):
(delay_days==0?100120:
(is_supplier_fault==0?100121:
let pen_idx=delay_days*key_rate_bps in
pen_idx>=300000?
(is_smp==1?90123:90124):
(pen_idx>=150000?100126:
(pen_idx>=30000?100125:100127)))))));

/// Tender: ts contract sec ad art37 96 over 9 parameters returning int.
fn ts_contract_sec_ad_art37_96(
price_drop_bps:int,
base_sec_bps:int,
provided_sec_bps:int,
is_nmck_over_15m:int,
has_good_faith_3y:int,
is_advance_payment:int,
is_state_enterprise:int,
is_smp_exempt_goodfaith:int,
is_cash_or_ig_valid:int
)->int
ensures result>=90410&&result<=100413
=price_drop_bps>10000||base_sec_bps>3000||provided_sec_bps>5000?90410:
(is_state_enterprise==1||(is_smp_exempt_goodfaith==1&&price_drop_bps<2500)?100410:
(price_drop_bps>=2500&&is_advance_payment==1?90411:
(is_cash_or_ig_valid==0?90412:
(price_drop_bps>=2500&&is_nmck_over_15m==1&&provided_sec_bps*2<base_sec_bps*3?90413:
(price_drop_bps>=2500&&is_nmck_over_15m==0&&has_good_faith_3y==0&&provided_sec_bps*2<base_sec_bps*3?90414:
(provided_sec_bps<base_sec_bps?90415:
(price_drop_bps>=2500&&provided_sec_bps*2>=base_sec_bps*3?100411:
(price_drop_bps>=2500&&has_good_faith_3y==1?100412:100413))))))));
/// Tender: ts contract sec ad ig art96 37 over 9 parameters returning int.
fn ts_contract_sec_ad_ig_art96_37(
sec_type:int,
price_drop_bps:int,
provided_sec_bps:int,
ig_in_eis_registry:int,
ig_irrevocable_term_ok:int,
ig_bank_approved:int,
is_nmck_over_15m:int,
has_goodfaith_3_contracts:int,
sec_1_5x_satisfied:int
)->int
ensures result>=90510&&result<=100513
=sec_type>3||price_drop_bps>10000||provided_sec_bps>10000?90510:
(sec_type==3?100510:
(sec_type==2?100511:
(sec_type==1&&ig_bank_approved==0?90511:
(sec_type==1&&ig_in_eis_registry==0?90512:
(sec_type==1&&ig_irrevocable_term_ok==0?90513:
(price_drop_bps>=2500&&is_nmck_over_15m==1&&sec_1_5x_satisfied==0?90514:
(price_drop_bps>=2500&&is_nmck_over_15m==0&&sec_1_5x_satisfied==0&&has_goodfaith_3_contracts==0?90515:
(provided_sec_bps<500?90516:
(price_drop_bps>=2500?100512:100513)))))))));
/// Tender: ts contract sec guar art96 over 9 parameters returning int.
fn ts_contract_sec_guar_art96(
sec_kind:int,
base_sec_bps:int,
provided_bps:int,
is_dumping_over_25:int,
has_bank_registry_ok:int,
has_good_faith_3y:int,
has_irrevocable_term_ok:int,
has_advance_ge_sec:int,
has_deposit_received:int
)->int
ensures result>=90740&&result<=100742
=sec_kind>2||base_sec_bps>4000||provided_bps>6000?90740:
(sec_kind==2&&has_good_faith_3y==0?90741:
(sec_kind==2&&has_advance_ge_sec==1?90747:
(sec_kind==2?100742:
(base_sec_bps<50||base_sec_bps>3000?90742:
(is_dumping_over_25==1&&(2*provided_bps<3*base_sec_bps)?90743:
(provided_bps<base_sec_bps?90744:
(sec_kind==0&&(has_bank_registry_ok==0||has_irrevocable_term_ok==0)?90745:
(sec_kind==1&&has_deposit_received==0?90746:
(sec_kind==1?100741:100740)))))))));

/// Tender: ts contract sec term 1 5x art96 over 9 parameters returning int.
fn ts_contract_sec_term_1_5x_art96(
sec_kind:int,
ig_tail_days:int,
sec_bps:int,
is_dumping_25pct:int,
is_nmck_over_15m:int,
has_1_5x_sec:int,
has_goodfaith_proof:int,
ig_irrevocable_eis:int,
is_stage_release_ok:int
)->int
ensures result>=90600&&result<=100603
=sec_kind>3||ig_tail_days>180||sec_bps>10000?90600:
(sec_kind==3?100600:
(sec_kind==2?100601:
(sec_kind==1&&ig_tail_days<30?90601:
(sec_kind==1&&ig_irrevocable_eis==0?90602:
(is_dumping_25pct==1&&is_nmck_over_15m==1&&(has_1_5x_sec==0||sec_bps<1000)?90603:
(is_dumping_25pct==1&&is_nmck_over_15m==0&&has_1_5x_sec==0&&has_goodfaith_proof==0?90604:
(is_dumping_25pct==0&&(sec_bps<500||sec_bps>3000)?90605:
(is_dumping_25pct==0&&is_stage_release_ok==0?90606:
(is_dumping_25pct==1?100602:100603)))))))));

/// Tender: ts contract terms escrow art34 35 over 9 parameters returning int.
fn ts_contract_terms_escrow_art34_35(
support_mode:int,
stage_count:int,
advance_bps:int,
has_penalty_clause:int,
has_acceptance_schedule:int,
has_fixed_price_clause:int,
has_liability_terms:int,
is_special_account_open:int,
is_stage_sum_balanced:int
)->int
ensures result>=90550&&result<=100552
=support_mode>3||stage_count>120||advance_bps>10000?90550:
(has_fixed_price_clause==0?90551:
(has_penalty_clause==0?90552:
(has_liability_terms==0?90553:
(has_acceptance_schedule==0?90554:
(stage_count==0?90555:
(is_stage_sum_balanced==0?90556:
(advance_bps>3000&&support_mode!=2&&support_mode!=3?90557:
(support_mode>0&&is_special_account_open==0?90558:
(support_mode==0?100550:
(support_mode==1?100551:100552))))))))));
/// Tender: ts counterparty antitrust over 9 parameters returning int.
fn ts_counterparty_antitrust(
court_claims_count:int,
win_rate_pct:int,
shared_signals_score:int,
in_rnp_active:int,
in_rnp_history:int,
is_affiliated_customer:int,
is_affiliated_competitor:int,
tax_debt_critical:int,
sanctioned_entity:int
)->int
ensures result>=90170&&result<=100173
=win_rate_pct>100||shared_signals_score>100?90170:
(in_rnp_active==1?90171:
(sanctioned_entity==1?90172:
(is_affiliated_customer==1?90173:
(tax_debt_critical==1?90174:
(is_affiliated_competitor==1||shared_signals_score>=50||(win_rate_pct>=85&&shared_signals_score>=25)?90175:
(court_claims_count>=10?90176:
(court_claims_count>=5||shared_signals_score>=15?100172:
(in_rnp_history==1||court_claims_count>=1||win_rate_pct>=70?100171:
(shared_signals_score==0&&win_rate_pct<=60?100173:100170)))))))));
/// Tender: ts econtest weights 100 2d art48 over 9 parameters returning int.
fn ts_econtest_weights_100_2d_art48(
proc_mode:int,
price_weight_pct:int,
nonprice_sum_pct:int,
eval_wd_ok:int,
has_min_2_criteria:int,
has_final_price_ok:int,
has_protocol_ok:int,
has_qual_formula_ok:int,
no_arbitrary_score:int
)->int
ensures result>=90700&&result<=100703
=proc_mode>2||price_weight_pct>100||nonprice_sum_pct>100?90700:
(price_weight_pct+nonprice_sum_pct!=100?90701:
((proc_mode==0||proc_mode==2)&&price_weight_pct<30?90702:
(proc_mode==1&&price_weight_pct<20?90703:
(has_min_2_criteria==0?90704:
(eval_wd_ok==0?90705:
(has_qual_formula_ok==0||no_arbitrary_score==0?90706:
(has_final_price_ok==0||has_protocol_ok==0?90707:
(price_weight_pct>=70?100703:
(proc_mode==1?100700:
(proc_mode==2?100702:100701))))))))));

/// Tender: ts eis acceptance pay art94 over 9 parameters returning int.
fn ts_eis_acceptance_pay_art94(
acceptance_days:int,
pay_days:int,
eis_doc_delay_days:int,
is_electronic_eis:int,
has_external_expertise:int,
is_expertise_required:int,
is_motivated_refusal:int,
has_kep_signature:int,
is_partial_stage_ok:int
)->int
ensures result>=90430&&result<=100433
=acceptance_days>60||pay_days>60||eis_doc_delay_days>30?90430:
(is_electronic_eis==1&&has_kep_signature==0?90431:
(is_expertise_required==1&&has_external_expertise==0?90432:
(acceptance_days>20?90433:
(is_motivated_refusal==1?100430:
((is_electronic_eis==1&&pay_days>7)||(is_electronic_eis==0&&pay_days>10)?90434:
(eis_doc_delay_days>5?90435:
(is_partial_stage_ok==1?100431:
(is_electronic_eis==1?100432:100433))))))));

/// Tender: ts eis expertise pay v2 art94 over 9 parameters returning int.
fn ts_eis_expertise_pay_v2_art94(
doc_stage:int,
pay_elapsed_bdays:int,
accept_elapsed_bdays:int,
has_expert_conclusion:int,
is_external_expertise_req:int,
has_qualified_eds_both:int,
is_eis_epd_used:int,
is_penalty_offset_applied:int,
is_paid_in_full:int
)->int
ensures result>=90520&&result<=100523
=doc_stage>4||pay_elapsed_bdays>365||accept_elapsed_bdays>365?90520:
(doc_stage==4?90521:
(doc_stage>=2&&is_external_expertise_req==1&&has_expert_conclusion==0?90522:
(doc_stage>=1&&doc_stage<=2&&accept_elapsed_bdays>20?90523:
(doc_stage==3&&has_qualified_eds_both==0?90524:
(doc_stage==3&&is_paid_in_full==0&&is_eis_epd_used==1&&pay_elapsed_bdays>7?90525:
(doc_stage==3&&is_paid_in_full==0&&is_eis_epd_used==0&&pay_elapsed_bdays>10?90526:
(doc_stage==0?100520:
(doc_stage==1||doc_stage==2?100521:
(is_paid_in_full==1&&is_penalty_offset_applied==1?100522:100523)))))))));

/// Tender: ts failed proc 0 1 10d art52 over 9 parameters returning int.
fn ts_failed_proc_0_1_10d_art52(
valid_bid_count:int,
ext_days:int,
outcome_mode:int,
is_admitted_ok:int,
has_control_approval:int,
has_plan_updated:int,
has_protocol_pub:int,
no_price_increase:int,
is_nmck_unchanged:int
)->int
ensures result>=90710&&result<=100713
=valid_bid_count>20||ext_days>30||outcome_mode>3?90710:
(valid_bid_count>=2&&outcome_mode!=3?90711:
(valid_bid_count<=1&&outcome_mode==3?90711:
(valid_bid_count==0&&outcome_mode==0?90717:
(valid_bid_count==1&&outcome_mode==0&&is_admitted_ok==0?90712:
(outcome_mode==1&&ext_days<10?90713:
(valid_bid_count==1&&outcome_mode==0&&has_control_approval==0?90714:
(no_price_increase==0||is_nmck_unchanged==0?90715:
(has_plan_updated==0||has_protocol_pub==0?90716:
(outcome_mode==3?100710:
(outcome_mode==0?100711:
(outcome_mode==1?100712:100713)))))))))));
/// Tender: ts fas complaint art105 over 9 parameters returning int.
fn ts_fas_complaint_art105(
days_after_protocol:int,
complaint_stage:int,
participant_type:int,
submitted_via_eis:int,
has_mandatory_requisites:int,
signed_with_kep:int,
is_contract_signed:int,
is_prior_court_ruling:int,
is_special_prequal_ok:int
)->int
ensures result>=90330&&result<=100333
=days_after_protocol>365||complaint_stage>3||participant_type>3?90330:
(submitted_via_eis==0||signed_with_kep==0?90331:
(has_mandatory_requisites==0?90332:
(is_prior_court_ruling==1?90333:
(is_contract_signed==1||complaint_stage==3?90334:
((complaint_stage==1&&days_after_protocol>5)||(complaint_stage>0&&participant_type==0)?90335:
(complaint_stage==0&&is_special_prequal_ok==1?100330:
(complaint_stage==1&&participant_type==1?100331:
(complaint_stage==2&&participant_type==1?100332:100333))))))));
/// Tender: ts import substitution over 9 parameters returning int.
fn ts_import_substitution(
localization_pct:int,
min_loc_pct:int,
regime_mode:int,
in_minpromtorg_reg:int,
has_st1_cert:int,
is_eaeu_origin:int,
foreign_exception_ok:int,
reg_number_valid:int,
radio_electronic_level1:int
)->int
ensures result>=90220&&result<=100223
=localization_pct>100||min_loc_pct>100||regime_mode>3?90220:
(in_minpromtorg_reg==1&&reg_number_valid==0?90223:
(foreign_exception_ok==1?100221:
(regime_mode==1&&is_eaeu_origin==0?90221:
(regime_mode==1&&in_minpromtorg_reg==0?90222:
(regime_mode==2&&has_st1_cert==0&&in_minpromtorg_reg==0?90224:
(localization_pct<min_loc_pct?90225:
(in_minpromtorg_reg==1&&radio_electronic_level1==1?100223:
(regime_mode==3&&is_eaeu_origin==1&&(in_minpromtorg_reg==1||has_st1_cert==1)?100222:100220))))))));
/// Tender: ts indep guarantee 1005 over 9 parameters returning int.
fn ts_indep_guarantee_1005(
extra_term_days:int,
payout_days:int,
guarantee_pct_bps:int,
is_irrevocable:int,
in_eis_registry:int,
has_bank_license_ok:int,
has_unconditional_clause:int,
is_bid_security_mode:int,
has_penalty_clause_ok:int
)->int
ensures result>=90380&&result<=100383
=extra_term_days>365||payout_days>30||guarantee_pct_bps>10000?90380:
(guarantee_pct_bps==0&&is_bid_security_mode==0?100380:
(has_bank_license_ok==0?90381:
(in_eis_registry==0?90382:
(is_irrevocable==0?90383:
((is_bid_security_mode==1&&extra_term_days<60)||(is_bid_security_mode==0&&extra_term_days<30)?90384:
(payout_days==0||payout_days>10||has_unconditional_clause==0||has_penalty_clause_ok==0?90385:
(is_bid_security_mode==1?100381:
(guarantee_pct_bps>=3000?100382:100383))))))));
/// Tender: ts indep guarantee art45 over 9 parameters returning int.
fn ts_indep_guarantee_art45(
tail_days:int,
amount_bps:int,
claim_pay_days:int,
is_irrevocable:int,
in_eis_registry:int,
has_mandatory_terms:int,
issuer_approved:int,
is_contract_sec:int,
has_auto_indisputable:int
)->int
ensures result>=90260&&result<=100263
=tail_days>3650||amount_bps>20000||claim_pay_days==0||claim_pay_days>30?90260:
(is_irrevocable==0?90261:
(in_eis_registry==0?90262:
(issuer_approved==0||has_mandatory_terms==0?90263:
(tail_days<30?90264:
(amount_bps<10000||claim_pay_days>10?90265:
(amount_bps>=15000&&tail_days>=60&&has_auto_indisputable==1?100263:
(is_contract_sec==1&&has_auto_indisputable==1?100262:
(is_contract_sec==0&&claim_pay_days<=5?100261:100260))))))));

/// Tender: ts logistics sla over 9 parameters returning int.
fn ts_logistics_sla(
transit_days:int,
contract_days:int,
distance_km:int,
cargo_insured:int,
winter_season_risk:int,
carrier_sla_verified:int,
customs_required:int,
customs_ready:int,
cold_chain_ok:int
)->int
ensures result>=90190&&result<=100193
=contract_days<=0||transit_days>365?90190:
(transit_days>contract_days?90191:
(customs_required==1&&customs_ready==0?90192:
(cold_chain_ok==0?90193:
(cargo_insured==0&&distance_km>=500?90194:
let buf=contract_days-transit_days in
winter_season_risk==1&&buf<5?90195:
(carrier_sla_verified==0&&buf<3?90196:
(distance_km<500&&transit_days<=3&&buf>=1?100193:
(buf>=7&&carrier_sla_verified==1?100191:
(buf>=2&&cargo_insured==1&&carrier_sla_verified==1&&winter_season_risk==0?100192:100190))))))));
/// Tender: ts score lot over (margin_bps, nmck_rub_k, bid_sec_bps, contract_sec_bps) returning int.
fn ts_score_lot(
margin_bps:int,
nmck_rub_k:int,
bid_sec_bps:int,
contract_sec_bps:int
)->int
ensures result>=90070&&result<=100073
=nmck_rub_k<=0||margin_bps<0||margin_bps>10000?90071:
(bid_sec_bps>500||contract_sec_bps>3000?90070:
let m_pts=margin_bps>=2500?45:(margin_bps>=1500?35:(margin_bps>=800?20:0))in
let n_pts=nmck_rub_k>=50000?25:(nmck_rub_k>=5000?20:10)in
let s_pts=bid_sec_bps<=100&&contract_sec_bps<=1000?30:
(bid_sec_bps<=300&&contract_sec_bps<=2000?15:5)in
let total=m_pts+n_pts+s_pts in
margin_bps<500?100070:
(total>=85?100073:(total>=65?100072:100071)));
/// Tender: ts nat regime priority art14 over 9 parameters returning int.
fn ts_nat_regime_priority_art14(
regime_mode:int,
eaeu_bids_count:int,
pref_delta_bps:int,
is_bid_eaeu:int,
has_registry_entry:int,
has_exception_approved:int,
is_mixed_lot:int,
has_country_decl:int,
is_software_regime:int
)->int
ensures result>=90370&&result<=100373
=regime_mode>3||eaeu_bids_count>50||pref_delta_bps>5000?90370:
(regime_mode==0?100370:
(is_mixed_lot==1?90371:
(is_software_regime==1&&has_registry_entry==0?90375:
(regime_mode==1&&has_exception_approved==1?100371:
(regime_mode==1&&(is_bid_eaeu==0||has_registry_entry==0)?90372:
(regime_mode==2&&eaeu_bids_count>=1&&(is_bid_eaeu==0||has_registry_entry==0)?90373:
(is_bid_eaeu==1&&has_country_decl==0?90374:
(regime_mode==3&&is_bid_eaeu==1&&pref_delta_bps>=1500?100372:100373))))))));
/// Tender: ts nat regime quotas art14 over 9 parameters returning int.
fn ts_nat_regime_quotas_art14(
rule_type:int,
achieved_share_bps:int,
required_quota_bps:int,
is_eaeu_origin:int,
has_minpromtorg_reg:int,
has_quota_justification:int,
has_eis_annual_report:int,
is_ban_exception:int,
is_mixed_okpd_lot:int
)->int
ensures result>=90480&&result<=100483
=rule_type>3||achieved_share_bps>10000||required_quota_bps>10000?90480:
(rule_type==0?100480:
(is_mixed_okpd_lot==1?90481:
(rule_type==1&&is_ban_exception==1?100481:
(rule_type==1&&(is_eaeu_origin==0||has_minpromtorg_reg==0)?90482:
(rule_type==2&&is_eaeu_origin==1&&has_minpromtorg_reg==0?90483:
(rule_type==3&&has_eis_annual_report==0?90485:
(rule_type==3&&achieved_share_bps<required_quota_bps&&has_quota_justification==0?90484:
(rule_type==3&&achieved_share_bps<required_quota_bps?100482:100483))))))));
/// Tender: ts nat regime second out art14 over 9 parameters returning int.
fn ts_nat_regime_second_out_art14(
nr_mode:int,
eaeu_bids_count:int,
pref_bps:int,
is_eaeu_origin:int,
has_origin_cert_ok:int,
has_ban_exception:int,
has_distinct_manufacturers:int,
is_mixed_lot:int,
has_country_declared:int
)->int
ensures result>=90820&&result<=100822
=nr_mode>3||eaeu_bids_count>20||pref_bps>3000?90820:
(has_country_declared==0?90821:
(is_mixed_lot==1?90822:
(nr_mode==0&&is_eaeu_origin==0&&has_ban_exception==0?90823:
(nr_mode==0&&is_eaeu_origin==1&&has_origin_cert_ok==0?90824:
(nr_mode==1&&eaeu_bids_count>=1&&is_eaeu_origin==0&&has_distinct_manufacturers==1?90825:
(nr_mode==1&&is_eaeu_origin==1&&has_origin_cert_ok==0?90824:
(nr_mode==2&&is_eaeu_origin==1&&pref_bps==0?90826:
(nr_mode==2&&is_eaeu_origin==1&&has_origin_cert_ok==0?90824:
(nr_mode==2&&is_eaeu_origin==1?100821:
(nr_mode==1?100822:100820))))))))));
/// Tender: ts national regime 1875 over 9 parameters returning int.
fn ts_national_regime_1875(
origin_share_bps:int,
min_share_bps:int,
regime_type:int,
in_rpp_registry:int,
has_reg_number:int,
has_minpromtorg_permit:int,
has_ru_competing_bid:int,
is_foreign_origin:int,
has_country_decl:int
)->int
ensures result>=90280&&result<=100283
=origin_share_bps>10000||min_share_bps>10000||regime_type>3?90280:
(regime_type==0?100280:
(has_country_decl==0?90281:
(in_rpp_registry==1&&has_reg_number==0?90282:
(regime_type==1&&is_foreign_origin==1&&has_minpromtorg_permit==0?90283:
(regime_type==2&&is_foreign_origin==1&&has_ru_competing_bid==1?90284:
(regime_type!=3&&origin_share_bps<min_share_bps&&has_minpromtorg_permit==0?90285:
((regime_type==1&&has_minpromtorg_permit==1)||(regime_type==2&&is_foreign_origin==1&&has_ru_competing_bid==0)?100281:
(regime_type==3&&is_foreign_origin==0?100282:
(in_rpp_registry==1&&has_reg_number==1&&origin_share_bps>=min_share_bps?100283:100280)))))))));
/// Tender: ts nmck calc art22 over 9 parameters returning int.
fn ts_nmck_calc_art22(
method_code:int,
variation_coeff_bps:int,
quote_count:int,
has_source_docs:int,
is_identical_goods:int,
has_inflation_adj:int,
has_state_expertise:int,
is_price_within_limit:int,
has_nmck_justification_sign:int
)->int
ensures result>=90541&&result<=100542
=method_code>4||variation_coeff_bps>10000||quote_count>100?90541:
(has_source_docs==0?90542:
(has_nmck_justification_sign==0?90543:
(method_code==0&&quote_count<3?90544:
(method_code==0&&variation_coeff_bps>3300?90545:
(is_price_within_limit==0?90546:
(method_code==3&&has_state_expertise==0?90547:
(method_code==4&&has_inflation_adj==0?90548:
(method_code==0&&is_identical_goods==1?100540:
(method_code==0?100541:100542)))))))));
/// Tender: ts notice bid reject art42 43 48 over 9 parameters returning int.
fn ts_notice_bid_reject_art42_43_48(
proc_type:int,
notice_lead_days:int,
reject_code:int,
has_nmck_justification:int,
has_contract_draft:int,
has_tech_spec_okpd:int,
is_bid_signed_eds:int,
is_submitted_before_deadline:int,
has_bid_security_ok:int
)->int
ensures result>=90530&&result<=100530
=proc_type>3||notice_lead_days>180||reject_code>5?90530:
(has_nmck_justification==0||has_contract_draft==0||has_tech_spec_okpd==0?90531:
((proc_type==0&&notice_lead_days<7)||(proc_type==1&&notice_lead_days<15)||(proc_type==2&&notice_lead_days<4)?90532:
(is_submitted_before_deadline==0?90533:
(is_bid_signed_eds==0?90534:
(has_bid_security_ok==0?90535:
(reject_code==1?90536:
(reject_code==2?90537:
(reject_code==3?90538:
(reject_code==4?90539:
(reject_code==5?90540:100530))))))))));
/// Tender: ts notice clarif 7 15 3 2d art42 48 over 9 parameters returning int.
fn ts_notice_clarif_7_15_3_2d_art42_48(
proc_mode:int,
lead_days:int,
req_days_before_end:int,
has_clarif_req:int,
has_answer_in_2d:int,
has_no_essence_change:int,
has_notice_amend:int,
has_deadline_ext_ok:int,
has_eis_pub_ok:int
)->int
ensures result>=90800&&result<=100802
=proc_mode>3||lead_days>90||req_days_before_end>30?90800:
(has_eis_pub_ok==0?90801:
(proc_mode==0&&lead_days<7?90802:
((proc_mode==1||proc_mode==2)&&lead_days<15?90803:
(proc_mode==3&&lead_days<4?90804:
(has_clarif_req==1&&req_days_before_end<3?90805:
(has_clarif_req==1&&has_answer_in_2d==0?90806:
(has_clarif_req==1&&has_no_essence_change==0?90807:
(has_notice_amend==1&&has_deadline_ext_ok==0?90807:
(has_clarif_req==1?100801:
(has_notice_amend==1?100802:100800))))))))));
/// Tender: ts notice clarif art42 49 50 over 9 parameters returning int.
fn ts_notice_clarif_art42_49_50(
proc_type:int,
notice_days:int,
clarif_days_left:int,
is_nmck_over_300m:int,
is_construction_over_2b:int,
has_clarif_request:int,
is_clarif_answered_in_2d:int,
is_notice_amended:int,
is_ext_applied_ok:int
)->int
ensures result>=90420&&result<=100423
=proc_type>2||notice_days>90||clarif_days_left>30?90420:
(is_notice_amended==1&&is_ext_applied_ok==0?90421:
(has_clarif_request==1&&clarif_days_left<3?90422:
(has_clarif_request==1&&is_clarif_answered_in_2d==0?90423:
(proc_type==0&&(((is_nmck_over_300m==1||is_construction_over_2b==1)&&notice_days<15)||notice_days<7)?90424:
((proc_type==1&&notice_days<15)||(proc_type==2&&notice_days<4)?90425:
(proc_type==2?100420:
(has_clarif_request==1?100421:
(is_notice_amended==1?100422:100423))))))));
/// Tender: ts penalty 1042 delay art34 over 9 parameters returning int.
fn ts_penalty_1042_delay_art34(
penalty_kind:int,
delay_days:int,
fine_rate_bps:int,
is_key_rate_applied:int,
is_force_majeure:int,
is_customer_fault:int,
is_written_claim_sent:int,
is_smp_contract:int,
is_writeoff_eligible_783:int
)->int
ensures result>=90610&&result<=100613
=penalty_kind>3||delay_days>1000||fine_rate_bps>10000?90610:
(penalty_kind==0?100610:
(is_force_majeure==1||is_customer_fault==1?100611:
(is_written_claim_sent==0?90611:
(penalty_kind==1&&delay_days==0?90612:
(penalty_kind==1&&is_key_rate_applied==0?90613:
(penalty_kind>=2&&fine_rate_bps>1000?90614:
(penalty_kind>=2&&is_smp_contract==1&&fine_rate_bps>100?90615:
(is_writeoff_eligible_783==1&&fine_rate_bps<=500?100612:100613))))))));
/// Tender: ts penalty 1042 tiers over 9 parameters returning int.
fn ts_penalty_1042_tiers(
contract_tier:int,
delay_days:int,
penalty_bps:int,
is_supplier_breach:int,
is_non_monetary:int,
is_smp_contract:int,
is_force_majeure:int,
has_written_claim:int,
is_price_increase_bid:int
)->int
ensures result>=90360&&result<=100363
=contract_tier>4||delay_days>3650||penalty_bps>20000?90360:
(is_force_majeure==1?100361:
(delay_days==0&&is_non_monetary==0&&penalty_bps==0?100360:
(has_written_claim==0&&(delay_days>0||is_non_monetary==1)?90361:
(penalty_bps>10000?90362:
(is_non_monetary==1?90363:
(is_supplier_breach==1&&is_smp_contract==1&&penalty_bps>500?90364:
(penalty_bps<=500&&is_price_increase_bid==0&&delay_days==0?100362:
(is_supplier_breach==0&&delay_days==0&&penalty_bps<=500?100363:90365))))))));
/// Tender: ts penalty delay calc over 9 parameters returning int.
fn ts_penalty_delay_calc(
delay_days:int,
penalty_bps:int,
cap_bps:int,
is_force_majeure:int,
has_fixed_fine:int,
notice_sent:int,
writeoff_eligible:int,
is_partial_delivery:int,
debt_disputed:int
)->int
ensures result>=90250&&result<=100253
=delay_days>3650||penalty_bps>20000||cap_bps==0||cap_bps>10000?90250:
(delay_days==0&&has_fixed_fine==0&&penalty_bps==0?100250:
(is_force_majeure==1?100251:
(delay_days==0&&has_fixed_fine==0&&penalty_bps>0?90254:
(notice_sent==0?90251:
(penalty_bps>cap_bps?90252:
(is_partial_delivery==1&&delay_days>0&&penalty_bps==0?90255:
(debt_disputed==1&&penalty_bps>=500?90253:
(writeoff_eligible==1&&penalty_bps<=500?100252:100253))))))));
/// Tender: ts penalty fine 1042 keyrate art34 over 9 parameters returning int.
fn ts_penalty_fine_1042_keyrate_art34(
penalty_kind:int,
key_rate_bps:int,
delay_or_tier:int,
has_penalty_clause:int,
has_debt_gt_penalty:int,
has_fixed_threshold_ok:int,
has_keyrate_date_ok:int,
has_force_majeure:int,
has_writeoff_783_ok:int
)->int
ensures result>=90790&&result<=100792
=penalty_kind>3||key_rate_bps>3000||delay_or_tier>5000?90790:
(has_penalty_clause==0?90791:
(has_force_majeure==1?100791:
(penalty_kind==0&&(key_rate_bps==0||has_keyrate_date_ok==0)?90792:
(penalty_kind==0&&delay_or_tier>365?90793:
(penalty_kind==0&&delay_or_tier==0?100790:
(penalty_kind!=0&&has_fixed_threshold_ok==0?90794:
(penalty_kind!=0&&has_debt_gt_penalty==0?90795:
(has_writeoff_783_ok==1?100792:100790))))))));

/// Tender: ts portfolio budget over 9 parameters returning int.
fn ts_portfolio_budget(
total_locked_rub_k:int,
new_lot_sec_rub_k:int,
budget_limit_rub_k:int,
has_bank_guarantee:int,
has_rnp_risk:int,
active_lots_ge_5:int,
single_customer_conc:int,
cash_reserve_ok:int,
smp_limit_ok:int
)->int
ensures result>=90150&&result<=100153
=budget_limit_rub_k<=0?90150:
(has_rnp_risk==1?90151:
(cash_reserve_ok==0?90153:
(smp_limit_ok==0?90154:
let used=total_locked_rub_k+new_lot_sec_rub_k in
used>budget_limit_rub_k?
(has_bank_guarantee==1?100153:90152):
(used*10>budget_limit_rub_k*8||(active_lots_ge_5==1&&single_customer_conc==1)?100152:
(used*2>budget_limit_rub_k||single_customer_conc==1?100151:100150)))));

/// Tender: ts proc ext tpl4 over 13 parameters returning int.
fn ts_proc_ext_tpl4(b:int,mc:int,s1:int,s0:int,m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
=m>2||t>120||s>10000?b:(t<1||t>60?b+1:((m==mc&&s<s1)||(m!=mc&&s<s0)?b+2:(f0==0?b+3:(f1==0?b+4:(f2==0?b+5:(f3==0||f4==0?b+6:(q==0?b+7:(m==2?b+10002:(m==1?b+10001:b+10000)))))))));

/// Tender: ts procurement compliance over 9 parameters returning int.
fn ts_procurement_compliance(
regime:int,
nmck_rub_k:int,
nat_regime_code:int,
is_origin_ru_eaeu:int,
is_smp_sonko:int,
smp_only:int,
license_required:int,
has_license:int,
sec_exempt_smp:int
)->int
ensures result>=90100&&result<=100103
=std_in_range(regime,1,3)==0||nmck_rub_k<=0||nat_regime_code<0||nat_regime_code>3?90100:
(license_required==1&&has_license==0?90105:
(regime==3?100103:
(smp_only==1&&is_smp_sonko==0?90103:
(regime==1&&smp_only==1&&nmck_rub_k>20000?90104:
(nat_regime_code==1&&is_origin_ru_eaeu==0?90101:
(nat_regime_code==2&&is_origin_ru_eaeu==0?90102:
(regime==1&&is_smp_sonko==1&&sec_exempt_smp==1?100102:
(nat_regime_code==3&&is_origin_ru_eaeu==1?100101:100100))))))));

/// Tender: ts public discussion 2b art20 over 9 parameters returning int.
fn ts_public_discussion_2b_art20(
pd_mode:int,
nmck_bln:int,
stage_days:int,
published_eis:int,
protocol_placed:int,
customer_replies_ok:int,
no_discrim_terms:int,
schedule_updated:int,
signed_qes:int
)->int
ensures result>=91020&&result<=101022
=pd_mode>2||nmck_bln>500||stage_days>60?91020:
(pd_mode!=2&&nmck_bln>=2&&published_eis==0?91021:
(pd_mode!=2&&nmck_bln>=2&&stage_days<5?91022:
(pd_mode!=2&&nmck_bln>=2&&protocol_placed==0?91023:
(pd_mode!=2&&nmck_bln>=2&&customer_replies_ok==0?91024:
(no_discrim_terms==0?91025:
(pd_mode!=2&&nmck_bln>=2&&schedule_updated==0?91026:
(signed_qes==0?91027:
(pd_mode==2?101022:
(nmck_bln>=2?101021:101020)))))))));

/// Tender: ts risk matrix over 5 parameters returning int.
fn ts_risk_matrix(
delivery_days:int,
penalty_bps:int,
rnp_required:int,
has_advance:int,
no_subcontract:int
)->int
ensures result>=90080&&result<=100083
=rnp_required==1?90080:
(penalty_bps>=1000?90081:
let d_risk=delivery_days<7?3:(delivery_days<15?2:(delivery_days<30?1:0))in
let p_risk=penalty_bps>=500?2:(penalty_bps>=200?1:0)in
let s_risk=no_subcontract==1?1:0 in
let adv_bonus=has_advance==1?1:0 in
let raw=d_risk+p_risk+s_risk in
let net=raw>adv_bonus?raw-adv_bonus:0 in
net>=4?100083:(net>=3?100082:(net>=1?100081:100080)));
/// Tender: ts rnp blacklist 2y 20wd art104 over 9 parameters returning int.
fn ts_rnp_blacklist_2y_20wd_art104(
rnp_ground:int,
days_since_event_wd:int,
months_in_rnp:int,
has_fas_decision:int,
has_notice_sent_3wd:int,
has_supplier_objection_ok:int,
is_currently_in_rnp:int,
is_rnp_ban_in_notice:int,
has_valid_court_stay:int
)->int
ensures result>=90760&&result<=100762
=rnp_ground>3||days_since_event_wd>60||months_in_rnp>48?90760:
(rnp_ground==3&&is_currently_in_rnp==1&&is_rnp_ban_in_notice==1&&months_in_rnp<24&&has_valid_court_stay==0?90761:
(rnp_ground==3&&months_in_rnp>=24?100762:
(rnp_ground==3?100760:
(days_since_event_wd>20?90762:
(has_notice_sent_3wd==0?90763:
(has_supplier_objection_ok==1?100761:
(has_fas_decision==0?90764:
(months_in_rnp>=24?90765:
(has_valid_court_stay==1?90766:90767)))))))));
/// Tender: ts security release art96 over 9 parameters returning int.
fn ts_security_release_art96(
sec_rate_bps:int,
return_days:int,
warranty_sec_bps:int,
is_smp_sono:int,
has_smp_3contracts:int,
is_money_deposit:int,
is_obligation_done:int,
has_active_claim:int,
is_sec_valid:int
)->int
ensures result>=90300&&result<=100303
=sec_rate_bps>3000||return_days>365||warranty_sec_bps>1000?90300:
(is_smp_sono==1&&has_smp_3contracts==1?100300:
(is_sec_valid==0?90301:
(sec_rate_bps<50?90304:
(is_obligation_done==1&&is_money_deposit==1&&is_smp_sono==1&&return_days>15&&has_active_claim==0?90302:
(is_obligation_done==1&&is_money_deposit==1&&is_smp_sono==0&&return_days>30&&has_active_claim==0?90303:
(is_obligation_done==1&&has_active_claim==1&&warranty_sec_bps>0?90305:
(is_obligation_done==1&&is_money_deposit==1&&has_active_claim==0?100301:
(warranty_sec_bps>0&&has_active_claim==0?100302:100303))))))));
/// Tender: ts single supplier art93 over 9 parameters returning int.
fn ts_single_supplier_art93(
basis_code:int,
amount_k_rub:int,
annual_share_bps:int,
is_electronic_shelf:int,
is_under_2m_alt:int,
has_price_justification:int,
has_control_notice_1d:int,
has_split_risk:int,
is_natural_monopoly:int
)->int
ensures result>=90460&&result<=100463
=basis_code>3||amount_k_rub>50000||annual_share_bps>10000?90460:
(has_split_risk==1?90461:
((basis_code==0&&is_electronic_shelf==0&&amount_k_rub>600)||(basis_code==0&&is_electronic_shelf==1&&amount_k_rub>5000)||(basis_code==1&&amount_k_rub>600)?90462:
(((basis_code==0&&annual_share_bps>500)||(basis_code==1&&annual_share_bps>1000))&&is_under_2m_alt==0?90463:
(basis_code==2&&(has_price_justification==0||has_control_notice_1d==0)?90464:
(basis_code==3&&is_natural_monopoly==0?90465:
(basis_code==2?100460:
(basis_code==3?100461:
(basis_code==0&&is_electronic_shelf==1?100462:100463))))))));

/// Tender: ts tax accounting audit over 9 parameters returning int.
fn ts_tax_accounting_audit(
vat_gap_bps:int,
egrul_age_months:int,
tax_burden_bps:int,
okved_matches:int,
egrul_clean_addr:int,
egrul_director_ok:int,
no_bank_freeze:int,
vat_payer_active:int,
reports_filed_ontime:int
)->int
ensures result>=90180&&result<=100183
=vat_gap_bps>10000||tax_burden_bps>5000?90180:
(no_bank_freeze==0?90181:
(vat_gap_bps>=300?90182:
(egrul_clean_addr==0?90183:
(egrul_director_ok==0?90184:
(okved_matches==0?90185:
(reports_filed_ontime==0?90186:
(egrul_age_months<6&&tax_burden_bps<200?90187:
(vat_payer_active==0&&vat_gap_bps==0&&egrul_age_months>=12?100183:
(vat_gap_bps==0&&tax_burden_bps>=800&&egrul_age_months>=36?100182:
(vat_gap_bps<=50&&egrul_age_months>=24&&vat_payer_active==1?100181:100180))))))))));
/// Tender: ts uis disabled smp art28 30 over 9 parameters returning int.
fn ts_uis_disabled_smp_art28_30(
pref_group:int,
price_pref_bps:int,
smp_sgoz_share_bps:int,
is_eligible_participant:int,
has_declaration_ok:int,
has_subcontract_clause:int,
is_nmck_over_20m:int,
is_eis_smp_report_ok:int,
is_list_item_match:int
)->int
ensures result>=90490&&result<=100493
=pref_group>3||price_pref_bps>3000||smp_sgoz_share_bps>10000?90490:
(pref_group==0?100490:
(is_eligible_participant==0||has_declaration_ok==0?90491:
((pref_group==1||pref_group==2)&&is_list_item_match==0?90492:
((pref_group==1||pref_group==2)&&price_pref_bps>1500?90493:
(pref_group==1||pref_group==2?100491:
(is_nmck_over_20m==1&&has_subcontract_clause==0?90494:
(smp_sgoz_share_bps<2500||is_eis_smp_report_ok==0?90495:
(is_nmck_over_20m==1?100492:100493))))))));
/// Tender: ts unified req rnp art31 over 9 parameters returning int.
fn ts_unified_req_rnp_art31(
tax_debt_rub_k:int,
balance_25pct_k:int,
rnp_months_left:int,
in_bankruptcy_or_liq:int,
has_admin_offense_1928:int,
has_conflict_of_interest:int,
is_offshore_company:int,
has_required_license:int,
is_rnp_check_required:int
)->int
ensures result>=90400&&result<=100403
=tax_debt_rub_k>100000||balance_25pct_k>100000||rnp_months_left>36?90400:
(in_bankruptcy_or_liq==1?90401:
(is_offshore_company==1||has_conflict_of_interest==1?90402:
(has_admin_offense_1928==1||has_required_license==0?90403:
(is_rnp_check_required==1&&rnp_months_left>0?90404:
(tax_debt_rub_k>balance_25pct_k?90405:
(is_rnp_check_required==0&&rnp_months_left>0?100401:
(tax_debt_rub_k==0&&rnp_months_left==0?100400:
(tax_debt_rub_k>0?100402:100403))))))));
/// Tender: ts unified req rnp v2 art31 over 9 parameters returning int.
fn ts_unified_req_rnp_v2_art31(
participant_type:int,
tax_debt_bps:int,
rnp_record_code:int,
is_offshore_or_foreign_agent:int,
has_conflict_of_interest:int,
has_economic_conviction:int,
has_required_license:int,
extra_req_required:int,
extra_req_confirmed:int
)->int
ensures result>=90500&&result<=100502
=participant_type>2||tax_debt_bps>10000||rnp_record_code>3?90500:
(rnp_record_code==1?90501:
(rnp_record_code==2?90502:
(rnp_record_code==3?90503:
(is_offshore_or_foreign_agent==1?90504:
(has_conflict_of_interest==1?90505:
(has_economic_conviction==1?90506:
(tax_debt_bps>2500?90507:
(has_required_license==0?90508:
(extra_req_required==1&&extra_req_confirmed==0?90509:
(extra_req_required==1?100501:
(tax_debt_bps>0?100502:100500)))))))))));

/// Tender: ts unilateral termination art95 over 9 parameters returning int.
fn ts_unilateral_termination_art95(
days_since_notice:int,
violation_severity:int,
rnp_send_days:int,
clause_in_contract:int,
notice_sent_eis:int,
violation_cured:int,
is_customer_initiated:int,
has_expert_evidence:int,
is_repeat_violation:int
)->int
ensures result>=90320&&result<=100323
=days_since_notice>365||violation_severity>3||rnp_send_days>30?90320:
(clause_in_contract==0?90321:
(notice_sent_eis==0?90322:
(violation_severity==0?90325:
(is_customer_initiated==1&&violation_severity>=2&&has_expert_evidence==0?90323:
(violation_cured==1&&is_repeat_violation==0?100320:
(days_since_notice<10?100321:
(is_customer_initiated==1&&rnp_send_days>2?90324:
(is_customer_initiated==1?100322:100323))))))));
/// Tender: ts warranty tco over 9 parameters returning int.
fn ts_warranty_tco(
repair_sla_hours:int,
max_sla_hours:int,
deposit_coverage_bps:int,
spare_parts_in_stock:int,
has_downtime_penalty:int,
service_center_local:int,
extended_warranty_3y:int,
swap_fund_available:int,
tco_model_verified:int
)->int
ensures result>=90230&&result<=100233
=repair_sla_hours==0||max_sla_hours==0||repair_sla_hours>720||max_sla_hours>720?90230:
(tco_model_verified==0?90231:
(repair_sla_hours>max_sla_hours&&swap_fund_available==0?90232:
(spare_parts_in_stock==0&&has_downtime_penalty==1&&swap_fund_available==0?90233:
(service_center_local==0&&max_sla_hours<=48?90234:
(deposit_coverage_bps<10000?90235:
(extended_warranty_3y==1&&spare_parts_in_stock==1&&deposit_coverage_bps>=12000?100233:
(swap_fund_available==1?100232:
(spare_parts_in_stock==1&&service_center_local==1?100231:100230))))))));

// Unified pure-GS parameterized gate for ext_cat template family (100% bit-exact, 0 div/mod)
/// Tender: ts proc ext tpl gate over 12 parameters returning int.
fn ts_proc_ext_tpl_gate(b0:int,mh:int,sh:int,m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
  =m>2||t>120||s>10000?b0:(t<1||t>60?b0+1:((m==mh&&s<sh)||(m!=mh&&s<sh-400)?b0+2:(f0==0?b0+3:(f1==0?b0+4:(f2==0?b0+5:(f3==0||f4==0?b0+6:(q==0?b0+7:(m==2?b0+10002:(m==1?b0+10001:b0+10000)))))))));

/// Tender: ts tpl a1 over (c) returning int.
fn ts_tpl_a1(c:int)->int=let e=c&9223372036854775806 in let v=e<=328?0:(e<=432?((e%6)/2+1)%3:2) in ((c&1)==0?v:(v+2)%3);
/// Tender: ts tpl a2 c2 over (c) returning int.
fn ts_tpl_a2_c2(c:int) -> int =
  c==310?9900:(c==312?9910:(c==316?9930:(c==322?9955:(c==332?9975:(c==336?9978:9984)))));

/// Tender: ts tpl a2 c1 over (c) returning int.
fn ts_tpl_a2_c1(c:int) -> int =
  c==309||c==314?9920:
  c==311||c==318?9940:
  c==313||c==320?9950:
  c==315||c==324?9960:
  c==317||c==328?9970:
  c==319||c==334?9980:
  c==321||c==331?9985:
  c==326||c==330?9965:
  c==338||c==346?9982:
  c==342||c==358?9986:
  c==348||c==361?9987:
  c==308?9880:
  ts_tpl_a2_c2(c);

/// Tender: ts tpl a2 over (c) returning int.
fn ts_tpl_a2(c:int) -> int =
  c>=435?((c&3)==3?9995:((c&3)==0?9992:((c&3)==1?9995:9992))):
  c==337||c==345||c==355||c==368||c==377||c==384||c==389||c==393||c==397||c==403||c==409||c==415||c==421||c==425||c==431?9996:
  c==329||c==341||c==353||c==364||c==372||c==378||c==386||c==394||c==400||c==406||c==412||c==418||c==426||c==432?9994:
  c==327||c==335||c==343||c==359||c==369||c==376||c==385||c==392||c==410||c==416||c==422||c==428||c==434?9992:
  c==339||c==357||c==371||c==379||c==387||c==395||c==401||c==407||c==413||c==419||c==427||c==433?9997:
  c==347||c==351||c==366||c==374||c==382||c==390||c==398||c==404||c==411||c==417||c==423||c==429?9995:
  c==349||c==362||c==370||c==380||c==388||c==396||c==402||c==408||c==414||c==420||c==424||c==430?9993:
  c==323||c==344||c==354||c==373?9988:
  c==325||c==333||c==356||c==365?9990:
  c==350||c==360||c==367||c==383?9991:
  c==381||c==391||c==399||c==405?9998:
  c==352||c==363||c==375?9989:
  ts_tpl_a2_c1(c);

/// Tender: ts r6 disp 0 c3 over 10 parameters returning int.
fn ts_r6_disp_0_c3(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==76?ts_rnp_blacklist_2y_20wd_art104(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==77?(a>500||b>10000||c>20?90770:
(b<2500?100770:
(has_ws==1&&invalid_leap==0?90771:
(a>15&&has_tz==0?90772:
(a>15?100771:
(has_tz==1?100771:
(c<3?90773:
(is_upper_z==0?90774:
(is_lower_z==0?90775:
(is_empty==0?90776:100772)))))))))):(category==78?(a>2||b>60||c>90?90780:
(is_lower_z==0?90781:
(has_tz==0?90782:
(a==0&&is_empty==0?90783:
(c>30?90784:
(has_ws==1&&invalid_leap==0?90785:
(is_upper_z==1&&b<=10?100781:
(b<10?90786:
(has_ws==1?100782:100780))))))))):(category==79?ts_penalty_fine_1042_keyrate_art34(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==80?ts_notice_clarif_7_15_3_2d_art42_48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==81?a>2||b>60||c>40?90810:
(b>20?90811:
(is_upper_z==1&&is_lower_z==0?90812:
(a==0&&invalid_leap==0?90813:
((a==1||a==2)&&has_ws==0?90814:
(has_tz==0?90815:
((a==0||a==1)&&c>7?90816:
(is_empty==0?90817:
ts_r4_ok(a,100810)))))))):(category==82?ts_nat_regime_second_out_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==83?a>2||b>500||c>10000?90830:
(a==0&&b>20?90831:
(a==0&&(has_tz==0||is_upper_z==0)?90832:
(a==0&&invalid_leap==0?90833:
(a==1&&is_lower_z==0?90834:
(a==1&&c<500?90835:
(a==1&&has_tz==0?90832:
(a==2&&has_ws==0?90836:
(a==2&&c<2500?90837:
ts_r4_ok(a,100830))))))))):(category==84?a>2||b>1000||c>500?90840:
(a<=1&&has_tz==0?90841:
(a<=1&&is_empty==1&&c>=1&&(b<50||b>500||(c<=20&&b>100))?90842:
(a==0&&is_empty==1&&c>=1&&is_upper_z==0?90843:
(a==1&&is_empty==1&&c>=1&&is_lower_z==0?90844:
(a==2&&invalid_leap==1?90845:
(a==2&&invalid_leap==0&&has_ws==0?90846:
ts_r4_ok(a,100840))))))):(category==85?a>3||b>1000||c>100000?90850:
(a==0&&(b<50||b>500)?90851:
(a==0&&c<100?90852:
(a==0&&has_tz==0?90853:
(a==0&&is_upper_z==0?90854:
((a==0&&(is_lower_z==0||is_empty==0))||(a==2&&is_empty==0)?90855:
(a==1&&(b>2||has_ws==0)?90856:
(a==2&&c>10?90857:
(a==3&&(b>1||invalid_leap==0)?90858:
(a==3?100853:
ts_r4_ok(a,100850)))))))))):ts_r6_disp_0b(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty))))))))));

/// Tender: ts r6 disp 0 c2 over 10 parameters returning int.
fn ts_r6_disp_0_c2(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==64?(a>2||b>90||c>60?90640:
(c!=36?90641:
(a==0&&b<7?90642:
(a==1&&b<15?90643:
(a==2&&b<4?90644:
(has_tz==0?90645:
(is_upper_z==0||is_lower_z==0||has_ws==0?90646:
(invalid_leap==0||is_empty==0?90647:
(a==2?100640:
(a==0?100641:
(b>=20?100643:100642))))))))))):
  category==65?(a>3||b>3||c>200?90650:
(c==0?90651:
(invalid_leap==1?90652:
(a==2||(a==1&&(has_tz==0||is_upper_z==0))?90653:
(b==2||b==3?90654:
(b==1&&is_empty==0?90655:
(is_lower_z==0||has_ws==0?90656:
(a==3?100650:
(a==1?100651:
(b==0?100652:100653)))))))))):
  category==66?a>3||b>10000||c>2?90660:
(has_tz==1||is_upper_z==1?90661:
(b>2500?90662:
(c==1?90663:
(invalid_leap==0||is_empty==0?90664:
((a==1||a==3)&&is_lower_z==0?90665:
((a==2||a==3)&&has_ws==0?90666:
(c==2?90667:
(a==3?100663:
ts_r4_ok(a,100660))))))))):
  category==67?(a>2||b>10000||c>600?90670:
(b<50||b>500?90671:
(c>240?90672:
(is_upper_z==1?90673:
(a==0&&is_lower_z==1?90674:
(a==0&&has_tz==1?90675:
(is_empty==0?90676:
(has_ws==0||invalid_leap==0?90677:
(a==2?100672:
(a==1?100671:
(c==240?100673:100670))))))))))):
  category==68?(a>500||b>30||c>10?90680:
(a>100?90681:
(b<4?90682:
(c>1?90683:
(is_lower_z==0?90684:
(is_upper_z==0||has_ws==0?90685:
(has_tz==0?90686:
(invalid_leap==0||is_empty==0?90687:
(a==100?100681:
(b==4?100680:
(c==0?100682:100683))))))))))):
  category==69?a>3||b>30||c>5?90690:
(c>1?90691:
(is_empty==0?90692:
(a==0&&b>2?90693:
(a==1&&b>5?90694:
(a==2&&b>2?90695:
(a==3&&b>1?90696:
(has_tz==0||is_upper_z==0||is_lower_z==0||has_ws==0||invalid_leap==0?90697:
(a==3?100693:
ts_r4_ok(a,100690))))))))):
  category==70?ts_econtest_weights_100_2d_art48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==71?ts_failed_proc_0_1_10d_art52(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==72?ts_contract_amend_10pct_fm_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==73?a>3||b>60||c>2?90730:
(b>20?90731:
(c==1&&is_upper_z==0?90732:
((a==0||a==3)&&is_lower_z==0?90733:
(a==2&&has_ws==0?90734:
(a==1&&has_ws==0?90737:
(has_tz==0||invalid_leap==0?90735:
((a==0||a==1)&&is_empty==0?90736:
(a==3?100733:
ts_r4_ok(a,100730))))))))):
  category==74?ts_contract_sec_guar_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==75?a>2||b>1000||c>100?90750:
(is_lower_z==1?90751:
(has_tz==1&&(b<50||b>500)?90752:
(has_tz==1&&is_upper_z==0?90753:
(has_ws==0?90754:
(invalid_leap==0?90755:
(is_empty==0?90756:
(c<100?90757:
ts_r4_ok(a,100750)))))))):
  ts_r6_disp_0_c3(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 0 c1 over 10 parameters returning int.
fn ts_r6_disp_0_c1(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==52?ts_eis_expertise_pay_v2_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==53?ts_notice_bid_reject_art42_43_48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==54?ts_nmck_calc_art22(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==55?ts_contract_terms_escrow_art34_35(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==56?ts_contract_amend_term_v2_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==57?(a>3||b>90||c>2?90570:
(a==3?90571:
(c==2?90572:
(is_empty==1?90573:
(invalid_leap==0?90574:
(has_tz==0?90575:
(a>=1&&is_upper_z==0?90576:
(a==1&&b>5?90577:
(is_lower_z==0||has_ws==0?90578:
(c==0?100570:100571)))))))))):
  category==58?ts_bid_sec_spec_acct_art44(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==59?(a>3||b>1500||c>60?90590:
(a==0?100590:
(is_upper_z==1||is_lower_z==1?100591:
(invalid_leap==1||has_ws==1?100592:
(has_tz==1&&b>=730?100593:
(has_tz==1?90591:
(a==1&&c>3?90592:
(a>=2&&c>2?90593:90594)))))))):
  category==60?ts_contract_sec_term_1_5x_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==61?ts_penalty_1042_delay_art34(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==62?ts_antidumping_25pct_art37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==63?(a>20||b>10000||c>10000?90630:
(a<3?90631:
(is_upper_z==0||is_lower_z==0?90632:
(has_ws==0?90633:
(c>2500&&has_tz==0?90634:
(b>3300?90635:
(is_empty==0?90636:
(invalid_leap==0?100630:
(has_tz==1?100631:
(b<=1500?100632:100633)))))))))):
  ts_r6_disp_0_c2(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 0 over 10 parameters returning int.
fn ts_r6_disp_0(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==40?ts_unified_req_rnp_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==41?ts_contract_sec_ad_art37_96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==42?ts_notice_clarif_art42_49_50(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==43?ts_eis_acceptance_pay_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==44?(a>2||b>60||c>30?90440:
(is_empty==1?100440:
(has_tz==0||is_upper_z==0?90441:
(is_lower_z==1?90442:
(has_ws==0||invalid_leap==0?90443:
((a==1||a==2)&&b>5?90444:
(c>5?90445:
(a==0?100441:
(a==2?100442:100443))))))))):
  category==45?ts_audit_control_art99_101(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==46?ts_single_supplier_art93(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==47?ts_amend_term_combined_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==48?ts_nat_regime_quotas_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==49?ts_uis_disabled_smp_art28_30(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==50?ts_unified_req_rnp_v2_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==51?ts_contract_sec_ad_ig_art96_37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  ts_r6_disp_0_c1(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 0b c1 over 10 parameters returning int.
fn ts_r6_disp_0b_c1(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==98?a>2||b>60||c>60?90980:
(has_tz==0?90981:
(is_upper_z==0?90982:
(has_ws==0?90983:
(a==0&&b>10?90984:
(a==1&&(c<1||invalid_leap==0)?90985:
(a!=2&&is_lower_z==0?90986:
(is_empty==0?90987:
ts_r4_ok(a,100980)))))))):(category==99?(a>50||b>50||b>a||c>50?90990:
(a<3?90991:
(b+b<a?90992:
(c>0||invalid_leap==0?90993:
(is_upper_z==0||has_tz==0?90994:
(is_lower_z==0?90995:
(has_ws==0?90996:
(is_empty==0?90997:
(b==a?100991:100990))))))))):(category==100?a>2||b>5000||c>100?91000:
(a==0&&b>100?91001:
(c<1?91002:
(has_tz==0||has_ws==0?91003:
(is_upper_z==0?91004:
(is_lower_z==0?91005:
(invalid_leap==0?91006:
(is_empty==0?91007:
ts_r4_ok(a,101000)))))))):(category==101?a>2||b>100||c>3650?91010:
(has_tz==0||c==0?91011:
(b<2?91012:
(is_upper_z==0?91013:
(is_lower_z==0?91014:
(invalid_leap==0?91015:
(has_ws==0?91016:
(is_empty==0?91017:
ts_r4_ok(a,101010)))))))):(category==102?ts_public_discussion_2b_art20(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==103?a>2||b>100||c>60?91030:
(a!=1&&has_tz==0?91031:
(a!=1&&is_upper_z==0?91032:
(is_lower_z==0?91033:
(c>15?91034:
(b>0&&has_ws==0?91035:
(b>0&&invalid_leap==0?91036:
(is_empty==0?91037:
ts_r4_ok(a,101030)))))))):(category==104?a>2||b>300||c>300?91040:
(has_tz==0||is_lower_z==0?91041:
(is_upper_z==0?91042:
(b>100?91043:
(c>100?91044:
(has_ws==0?91045:
(invalid_leap==0?91046:
(is_empty==0?91047:
ts_r4_ok(a,101040)))))))):(category==105?a>2||b>50000||c>30?91050: (b<100?91051: (c<1||c>10?91052: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91050))):(category==106?a>2||b>60||c>100?91060:
(has_tz==0?91061:
(is_upper_z==0||(a==0&&is_lower_z==0)?91062:
(has_ws==0?91063:
(c>0?91064:
(b>5?91065:
(invalid_leap==0?91066:
(is_empty==0?91067:
ts_r4_ok(a,101060)))))))):ts_r6_disp_1(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty)))))))));

/// Tender: ts r6 disp 0b over 10 parameters returning int.
fn ts_r6_disp_0b(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==86?(a>2||b>60||c>60?90860:
(has_tz==0?90861:
(is_upper_z==0?90862:
(is_lower_z==0?90863:
(a==2||has_ws==0?90864:
(invalid_leap==0?90865:
(a==0&&b>5?90866:
(a==1&&is_empty==0?90867:
(a==1?100861:100860))))))))):
  category==87?a>2||b>60||c>24?90870:
(a==0&&has_ws==0?90871:
(a==0&&b>5?90872:
(a==0&&has_tz==0?90873:
(a==1&&is_upper_z==1&&invalid_leap==0?90874:
(a==1&&b>3?90875:
(a==1&&is_lower_z==0?90876:
(a==2&&c>3?90877:
(a==2&&is_empty==0?90878:
ts_r4_ok(a,100870))))))))):
  category==88?ts_contract_amend_term_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==89?a>2||b>6000||c>90?90890:
(a==0&&(b<50||b>3000)?90891:
(a==0&&is_upper_z==1&&c<1?90892:
(a==1&&has_ws==0?90893:
(a==1&&has_tz==1&&c>15?90894:
(a==1&&has_tz==0&&c>30?90895:
(a==2&&invalid_leap==1&&is_empty==0&&is_lower_z==0?90896:
ts_r4_ok(a,100890))))))):
  category==90?a>2||b>500000||c>730?90900:
(has_tz==1?90901:
(is_upper_z==1?90902:
(b>1000?90903:
(is_lower_z==1||is_empty==1?90904:
((a==1||has_ws==1)&&c>0?90905:
(a==2&&invalid_leap==0?90906:
ts_r4_ok(a,100900))))))):
  category==91?a>2||b>100||c>200?90910:
(has_tz==1?90911:
(c!=100?90912:
(a==0&&b<60?90913:
(a==1&&b<40?90914:
(is_upper_z==0||has_ws==0?90915:
(is_lower_z==0?90916:
(is_empty==0||invalid_leap==0?90917:
ts_r4_ok(a,100910)))))))):
  category==92?a>2||b>20||c>10?90920:
(a==0&&has_tz==1&&is_upper_z==0?90921:
(a==0&&has_tz==1&&b==0?90922:
(a==1&&is_empty==0?90923:
(has_ws==0?90924:
(a==0&&is_lower_z==0?90925:
(a==2&&c>0&&invalid_leap==0?90926:
ts_r4_ok(a,100920))))))):
  category==93?a>2||b>5000||c>60?90930:
(is_lower_z==0?90931:
(a==0&&(has_tz==0||b==0)?90932:
(a==0&&is_upper_z==0?90933:
(a==0&&invalid_leap==0?90934:
(a==1&&is_empty==1&&c>7?90935:
(a==1&&is_empty==0&&c>10?90936:
(a==2&&has_ws==0?90937:
ts_r4_ok(a,100930)))))))):
  category==94?a>2||b>1000||c>90?90940:
(has_tz==0||is_upper_z==0?90941:
(is_lower_z==0||invalid_leap==0?90942:
(a==0&&b<=300&&c<7?90943:
(a==0&&b>300&&c<15?90944:
(a==1&&(c<3||has_ws==0)?90945:
(a==2&&is_empty==0?90946:
ts_r4_ok(a,100940))))))):
  category==95?a>2||b>10||c>50?90950:
(b>1||is_empty==0?90951:
(has_tz==0?90952:
(is_upper_z==0?90953:
(has_ws==0||invalid_leap==0?90954:
(a==1&&is_lower_z==0?90955:
(c==0?90956:
ts_r4_ok(a,100950))))))):
  category==96?a>2||b>60||c>200?90960:
(has_tz==0?90961:
(c>0?90962:
(invalid_leap==0?90963:
(b>5?90964:
(a==1&&has_ws==0?90965:
(a==2&&is_lower_z==0?90966:
(is_upper_z==0||is_empty==0?90967:
ts_r4_ok(a,100960)))))))):
  category==97?a>2||b>60||c>30?90970:
(a==0&&has_tz==0?90971:
(a==0&&invalid_leap==1?90972:
(a==0&&is_empty==0?90973:
(a==0&&c>3?90974:
(a==0&&b>24?90975:
(a==1&&b<24&&is_upper_z==0?90976:
(a==2&&is_lower_z==1&&has_ws==1?90977:
ts_r4_ok(a,100970)))))))):
  ts_r6_disp_0b_c1(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 1 c5 over 10 parameters returning int.
fn ts_r6_disp_1_c5(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==167?ts_r4_tpl_11(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91670, 10000, 1, 1):(category==168?a>2||b>100||c>10?91680: (has_tz==0?91681: ((a==0&&b<25)||(a==1&&b<5)||(a==2&&b<15)?91682: ((a==0&&(c<1||c>3))||(a==1&&(c<3||c>7))||(a==2&&(c<1||c>5))?91683: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91680)))):(category==169?a>2||b>60||c>50?91690: (has_tz==0?91691: (b<1||(a==0&&b>15)||(a==1&&b>10)||(a==2&&b>5)?91692: ((a==0&&c>12)||(a==1&&c>4)||(a==2&&(c<1||c>6))?91693: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91690)))):(category==170?a>2||b>60||c>30?91700: (has_tz==0?91701: ((a==0&&b<24)||(a!=0&&b>24)?91702: (c<1||(a==1&&c>5)||(a!=1&&c>3)?91703: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91700)))):(category==171?let r = ts_r5_hdr_5(a, b, c, has_tz, 91710, 20, 100, 0, 3, 0, 1, 33, 5, 20) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91710):(category==172?a>2||b>60||c>20?91720: (has_tz==0?91721: ((a!=2&&b>10)||(a==2&&b>15)?91722: (c<1||c>10?91723: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91720)))):(category==173?a>2||b>100||c>60?91730:
(has_tz==0?91731:
((a==0&&b>30)||(a==1&&b>50)||(a==2&&b>80)?91732:
(c<1||(a!=2&&c>15)||(a==2&&c>30)?91733:
(is_upper_z==0?91734:
(a!=0&&is_lower_z==0?91735:
(has_ws==0||invalid_leap==0?91736:
(is_empty==0?91737:
ts_r4_ok(a,101730)))))))):ts_r6_disp_2(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty)))))));

/// Tender: ts r6 disp 1 c4 over 10 parameters returning int.
fn ts_r6_disp_1_c4(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==155?a>2||b>60||c>60?91550: (has_tz==0?91551: ((a<2&&(b<2||b>50))||(a==2&&(b<2||b>30))?91552: ((a==0&&c<15)||(a==1&&c<7)||(a==2&&c<10)?91553: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91550)))):
  category==156?a>2||b>120||c>30?91560: (has_tz==0?91561: (b<1||(a==0&&b>36)||(a==1&&b>60)||(a==2&&b>48)?91562: ((a!=1&&c>5)||(a==1&&c>10)?91563: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91560)))):
  category==157?a>2||b>10||c>120?91570: (has_tz==0?91571: ((a<2&&b!=1)||(a==2&&(b<2||b>5))?91572: ((a==0&&(c<24||c>72))||(a==1&&(c<12||c>48))||(a==2&&(c<4||c>24))?91573: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91570)))):
  category==158?a>2||b>30||c>60?91580: (has_tz==0?91581: ((a==0&&(b<1||b>5))||(a==1&&(b<2||b>10))||(a==2&&(b<3||b>15))?91582: ((a==0&&(c<5||c>15))||(a==1&&(c<7||c>20))||(a==2&&(c<10||c>30))?91583: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91580)))):
  category==159?a>2||b>30||c>10?91590: (has_tz==0?91591: ((a==0&&(b<1||b>3))||(a==1&&(b<1||b>5))||(a==2&&(b<2||b>7))?91592: (c<1||(a==0&&c>3)||(a!=0&&c>2)?91593: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91590)))):
  category==160?a>2||b>720||c>10?91600: (has_tz==0?91601: ((a==0&&b<1)||(a==1&&b<2)||(a==2&&b>0)?91602: ((a!=1&&c>0)||(a==1&&c>3)?91603: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91600)))):
  category==161?a>2||b>60||c>60?91610: (has_tz==0?91611: ((a==0&&(b<1||b>5))||(a==1&&(b<1||b>10))||(a==2&&(b<1||b>7))?91612: ((a==1&&(c<1||c>15))||(a!=1&&(c<1||c>10))?91613: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91610)))):
  category==162?a>2||b>30||c>100?91620: (has_tz==0?91621: (std_in_range(b,1,3)==0?91622: ((a!=2&&c<50)||(a==2&&c<67)?91623: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91620)))):
  category==163?a>2||b>20||c>240?91630: (has_tz==0?91631: ((a==0&&(b<3||b>10))||(a==1&&(b<5||b>15))||(a==2&&(b<1||b>10))?91632: ((a==0&&c>72)||(a==1&&c>120)||(a==2&&(c<1||c>24))?91633: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91630)))):
  category==164?a>2||b>60||c>30?91640: (has_tz==0?91641: (b<1||(a<2&&b>7)||(a==2&&b>5)?91642: (c>0?91643: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91640)))):
  category==165?a>2||b>60||c>120?91650: (has_tz==0?91651: (b<1||(a<2&&b>5)||(a==2&&b>3)?91652: ((a<2&&c>24)||(a==2&&c>12)?91653: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91650)))):
  category==166?a>2||b>100||c>60?91660: (has_tz==0?91661: ((a==0&&b<25)||(a==1&&b<20)||(a==2&&b<5)?91662: (std_in_range(c,1,31)==0?91663: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91660)))):
  ts_r6_disp_1_c5(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 1 c3 over 10 parameters returning int.
fn ts_r6_disp_1_c3(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==143?ts_r4_tpl_8(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91430, 30, 100, 10, 30, 50, 0):
  category==144?a>2||b>1000||c>30?91440: (has_tz==0?91441: ((a<2&&b>500)||(a==2&&b>100)?91442: ((a<2&&c>3)||(a==2&&c>10)?91443: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91440)))):
  category==145?a>2||b>120||c>30?91450: (has_tz==0?91451: ((a==0&&(b<5||b>100))||(a==1&&(b<20||b>100))||(a==2&&b!=100)?91452: (c>7?91453: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91450)))):
  category==146?a>2||b>90||c>50?91460: (has_tz==0?91461: (b<30?91462: ((a==0&&c>5)||(a==1&&c>30)||(a==2&&c>10)?91463: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91460)))):
  category==147?ts_r4_tpl_9(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91470, 30, 20, 7):
  category==148?ts_r4_tpl_9(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91480, 60, 10, 10):
  category==149?a>2||b>120||c>60?91490: (has_tz==0?91491: ((a==0&&b!=100)||(a==1&&(b<50||b>100))||(a==2&&(b<1||b>100))?91492: (c<1?91493: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91490)))):
  category==150?a>2||b>120||c>60?91500: (has_tz==0?91501: ((a==0&&(b<25||b>100))||(a==1&&(b<20||b>100))||(a==2&&(b<5||b>100))?91502: (c<12||c>36?91503: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91500)))):
  category==151?a>2||b>120||c>120?91510: (has_tz==0?91511: (b<99||b>100?91512: ((a<2&&c>10)||(a==2&&c>30)?91513: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91510)))):
  category==152?ts_r4_tpl_6(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91520, 120, 30, 25, 35, 20, 5):
  category==153?a>2||b>120||c>120?91530: (has_tz==0?91531: ((a==0&&b>30)||(a==1&&b>50)||(a==2&&b>80)?91532: (c<b||c>100?91533: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91530)))):
  category==154?let r = ts_r5_hdr_5(a, b, c, has_tz, 91540, 120, 60, 1, 60, 1, 12, 14, 30, 5) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91540):
  ts_r6_disp_1_c4(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 1 c2 over 10 parameters returning int.
fn ts_r6_disp_1_c2(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==131?ts_r4_tpl_11(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91310, 100, 2, 50):
  category==132?a>2||b>10||c>60?91320: (has_tz==0?91321: (b<2?91322: (c<1||c>20?91323: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91320)))):
  category==133?ts_r4_tpl_4(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91330, 10, 100, 5, 7, 10):
  category==134?ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91340, 50, 10, 20, 1, 5):
  category==135?let r = ts_r5_hdr_3(a, b, c, has_tz, 91350, 60, 20, 2, 7, 2, 15, 2, 10) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91350):
  category==136?ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91360, 20, 15, 7, 4, 10):
  category==137?ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91370, 30, 20, 15, 5, 12):
  category==138?let r = ts_r5_hdr_3(a, b, c, has_tz, 91380, 40, 100, 1, 15, 1, 7, 5, 50) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91380):
  category==139?a>2||b>45||c>5?91390: (has_tz==0?91391: ((a==0&&b<7)||(a!=0&&b<15)?91392: (std_in_range(c,1,3)==0?91393: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91390)))):
  category==140?a>2||b>30||c>100?91400: (has_tz==0?91401: ((a==0&&(b<1||b>3))||(a!=0&&(b<1||b>10))?91402: (c<1||c>50?91403: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91400)))):
  category==141?a>2||b>120||c>10?91410: (has_tz==0?91411: ((a==0&&b>0)||(a==1&&b>10)||(a==2&&b>90)?91412: (c<1||c>6?91413: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91410)))):
  category==142?a>2||b>120||c>120?91420:
(has_tz==0?91421:
((b+c!=100)||(a==0&&b!=100)||(a>0&&(b==0||c==0))?91422:
(is_upper_z==0?91423:
(is_lower_z==0?91424:
(has_ws==0?91425:
(invalid_leap==0?91426:
(is_empty==0?91427:
ts_r4_ok(a,101420)))))))):
  ts_r6_disp_1_c3(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 1 c1 over 10 parameters returning int.
fn ts_r6_disp_1_c1(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==119?a>2||b>100||c>100?91190:
((a==0&&b>30)||(a==1&&b>50)?91191:
(b>0&&c<b?91192:
(has_tz==0?91193:
(a==1&&is_upper_z==0?91194:
(is_lower_z==0?91195:
(has_ws==0||invalid_leap==0?91196:
(is_empty==0?91197:
ts_r4_ok(a,101190)))))))):
  category==120?a>2||b>60||c>100?91200: (b>10?91201: (c>10?91202: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91200))):
  category==121?a>2||b>30||c>200?91210: (has_tz==0?91211: (c>100?91212: (b>1?91213: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91210)))):
  category==122?a>2||b>50||c>12?91220:
(b>10?91221:
(a!=2&&c<1?91222:
(has_tz==0?91223:
(a==0&&is_upper_z==0?91224:
(is_lower_z==0?91225:
(has_ws==0||invalid_leap==0?91226:
(is_empty==0?91227:
ts_r4_ok(a,101220)))))))):
  category==123?a>2||b>100||c>20?91230:
(a==0&&b>=25&&c<3?91231:
(a==0&&b>=25&&has_tz==0?91232:
(a==0&&b>=25&&is_upper_z==0?91233:
(is_lower_z==0?91234:
(has_ws==0?91235:
(a==1&&b>=25&&invalid_leap==0?91236:
(is_empty==0?91237:
ts_r4_ok(a,101230)))))))):
  category==124?a>2||b>60||c>20?91240: (b<4||b>36?91241: (c<1?91242: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91240))):
  category==125?a>2||b>200||c>100?91250: (has_tz==0?91251: (b<80||b>130?91252: (c>30?91253: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91250)))):
  category==126?a>2||b>200||c>100?91260: (has_tz==0?91261: (b>100?91262: (c<1||c>50?91263: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91260)))):
  category==127?let r = ts_r5_hdr_3(a, b, c, has_tz, 91270, 100, 30, 1, 20, 1, 25, 1, 7) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91270):
  category==128?a>2||b>1000||c>50?91280: (has_tz==0?91281: ((a==0&&b<100)||(a==1&&(b<1||b>100))||(a==2&&b<1)?91282: (std_in_range(c,1,30)==0?91283: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91280)))):
  category==129?ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91290, 60, 20, 15, 2, 12):
  category==130?a>2||b>50||c>10?91300: (has_tz==0?91301: ((a!=2&&b<2)||(a==2&&b<1)?91302: (c<1||c>2?91303: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91300)))):
  ts_r6_disp_1_c2(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 1 over 10 parameters returning int.
fn ts_r6_disp_1(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==107?a>2||b>100||c>60?91070:
(has_tz==0?91071:
(std_in_range(c,1,36)==0?91072:
(b>5?91073:
(is_upper_z==0?91074:
(is_lower_z==0||has_ws==0?91075:
(invalid_leap==0?91076:
(is_empty==0?91077:
ts_r4_ok(a,101070)))))))):
  category==108?a>2||b>60||c>50?91080:
(b!=36?91081:
(has_tz==0?91082:
(is_upper_z==0?91083:
(a==0&&c>0&&is_lower_z==0?91084:
(has_ws==0?91085:
(invalid_leap==0?91086:
(is_empty==0?91087:
ts_r4_ok(a,101080)))))))):
  category==109?a>2||b>100||c>120?91090:
(has_tz==0?91091:
(is_upper_z==0?91092:
(is_lower_z==0?91093:
(c>30?91094:
(b>0&&invalid_leap==0?91095:
(has_ws==0?91096:
(is_empty==0?91097:
ts_r4_ok(a,101090)))))))):
  category==110?a>2||b>10000||c>100?91100:
(has_tz==0?91101:
(a==1&&is_upper_z==0?91102:
(a!=1&&b>=5000?91103:
(a!=2&&is_lower_z==0?91104:
(has_ws==0?91105:
(invalid_leap==0?91106:
(is_empty==0?91107:
ts_r4_ok(a,101100)))))))):
  category==111?a>2||b>60||c>1000?91110:
(a==0&&has_tz==0?91111:
(is_upper_z==0?91112:
(is_lower_z==0?91113:
(b>3?91114:
(has_ws==0?91115:
(invalid_leap==0?91116:
(is_empty==0?91117:
ts_r4_ok(a,101110)))))))):
  category==112?a>2||b>20000||c>30?91120:
(b>5000?91121:
(has_tz==0?91122:
(is_upper_z==0?91123:
(c>1?91124:
(is_lower_z==0?91125:
(has_ws==0?91126:
(invalid_leap==0||is_empty==0?91127:
ts_r4_ok(a,101120)))))))):
  category==113?ts_r4_tpl_4(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91130, 50, 30, 3, 30, 2):
  category==114?a>2||b>100||c>25?91140:
(b<10?91141:
(c<1||c>10?91142:
(has_tz==0?91143:
(is_upper_z==0?91144:
(is_lower_z==0?91145:
(has_ws==0?91146:
(invalid_leap==0||is_empty==0?91147:
ts_r4_ok(a,101140)))))))):
  category==115?a>2||b>60||c>5?91150: (has_tz==0?91151: (c<1?91152: (b<10?91153: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91150)))):
  category==116?a>2||b>2||c>50?91160:
(a==0&&b!=0?91161:
(a!=0&&c>10?91162:
(has_tz==0?91163:
(a!=0&&is_upper_z==0?91164:
(is_lower_z==0?91165:
(has_ws==0||invalid_leap==0?91166:
(is_empty==0?91167:
ts_r4_ok(a,101160)))))))):
  category==117?a>2||b>100||c>60?91170: (b<25?91171: (c>7?91172: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91170))):
  category==118?a>2||b>90||c>100?91180:
(has_tz==0?91181:
(is_upper_z==0?91182:
(b>15?91183:
(c>40?91184:
(is_lower_z==0?91185:
(has_ws==0||invalid_leap==0?91186:
(is_empty==0?91187:
ts_r4_ok(a,101180)))))))):
  ts_r6_disp_1_c1(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);


/// Tender: ts r6 disp 2 c5 over 10 parameters returning int.
fn ts_r6_disp_2_c5(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==234?ts_r4_tpl_5(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92340, 10000, 15000, 3000, 5000, 8000, 10000):(category==235?a>2||b>10000||c>180?92350: ((a==2&&b<1500)||(a!=2&&b<500)?92351: ((a==0&&c<15)||(a!=0&&c<30)?92352: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92350))):(category==236?ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92360, 90, 30, 10, 10, 30):(category==237?ts_r4_tpl_5(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92370, 3000, 60, 1000, 1200, 1500, 12):(category==238?ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92380, 60, 20, 30, 10, 10):(category==239?a>2||b>10000||c>10000?92390: (c==0?92392: (b<c?92391: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92390))):(category==240?a>2||b>8000||c>180?92400: ((a==0&&b<2000)||(a==1&&b<1000)||(a==2&&b<500)?92401: (c==0||c>120?92402: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92400))):ts_r6_disp_3(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty)))))));

/// Tender: ts r6 disp 2 c4 over 10 parameters returning int.
fn ts_r6_disp_2_c4(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==222?a>2||b>2000||c>30?92220: ((a==0&&b<500)||(a==1&&b<250)?92221: (a==2&&c>0?92222: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92220))):
  category==223?a>2||b>5000||c>365?92230: ((a==2&&b>1000)||(a!=2&&b>2000)?92231: (c<30||(a==0&&c<90)?92232: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92230))):
  category==224?a>2||b>720||c>1500?92240: ((a==2&&b>24)||(a==1&&b>48)||(a==0&&b>168)?92241: (b>12&&c<100?92242: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92240))):
  category==225?a>2||b>200||c>2000?92250: ((a==2&&b<10)||(a!=2&&b<3)?92251: ((a==0&&c>200)||(a==1&&c>100)||(a==2&&c>50)?92252: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92250))):
  category==226?a>2||b>15000||c>1000?92260: ((a==0&&b<10000)||(a==1&&b<5000)||(a==2&&b<11000)?92261: ((a==2&&c>100)||(a!=2&&c>300)?92262: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92260))):
  category==227?a>2||b>90||c>100?92270: ((a==1&&b>5)||(a==0&&b>10)||(a==2&&b>20)?92271: ((a!=2&&c==0)||(a==2&&c>0)?92272: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92270))):
  category==228?ts_r4_tpl_10(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92280, 10000, 60, 2000, 500, 2500, 7):
  category==229?a>2||b>8000||c>10?92290: ((a==2&&b>3000)||(a!=2&&b>5000)?92291: ((a!=2&&c==0)||(a==2&&c>1)?92292: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92290))):
  category==230?ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92300, 500000, 50, 500, 50000, 250000):
  category==231?a>2||b>60||c>50?92310: ((a==0&&b>3)||(a!=0&&b>10)?92311: (c==0?92312: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92310))):
  category==232?ts_r4_tpl_7(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92320, 1000, 60, 50, 500, 1, 5):
  category==233?a>2||b>30||c>500000?92330: ((a==0&&b>1)||(a==1&&b>5)||(a==2&&b>10)?92331: ((a==0&&c>10000)||(a!=0&&c>100000)?92332: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92330))):
  ts_r6_disp_2_c5(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 2 c3 over 10 parameters returning int.
fn ts_r6_disp_2_c3(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==210?let r = ts_r5_hdr_6(a, b, c, 92100, 120, 1, 100, 0, 25, 30, 2, 15) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92100):
  category==211?let r = ts_r5_hdr_1(a, b, c, 92110, 100, 90, 2, 95, 2, 80, 30, 0, 15) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92110):
  category==212?let r = ts_r5_hdr_6(a, b, c, 92120, 5000, 2, 70, 1, 50, 1500, 0, 500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92120):
  category==213?let r = ts_r5_hdr_1(a, b, c, 92130, 100, 60, 0, 100, 0, 90, 30, 0, 14) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92130):
  category==214?a>2||b>100||c>120?92140: ((a==0&&b<85)||(a!=0&&b<70)?92141: (c==0||(a==2&&c>36)?92142: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92140))):
  category==215?let r = ts_r5_hdr_1(a, b, c, 92150, 10000, 50, 1, 9990, 1, 9900, 10, 1, 2) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92150):
  category==216?a>2||b>100||c>120?92160: ((a!=0&&b<100)||(a==0&&b<90)?92161: (c==0||(a==1&&c>36)?92162: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92160))):
  category==217?let r = ts_r5_hdr_1(a, b, c, 92170, 100, 365, 2, 100, 2, 95, 180, 2, 90) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92170):
  category==218?let r = ts_r5_hdr_1(a, b, c, 92180, 100, 100, 2, 95, 2, 75, 40, 2, 20) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92180):
  category==219?let r = ts_r5_hdr_2(a, b, c, 92190, 100, 50, 2, 100, 2, 95, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92190):
  category==220?let r = ts_r5_hdr_1(a, b, c, 92200, 100, 200, 1, 85, 1, 70, 110, 1, 85) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92200):
  category==221?let r = ts_r5_hdr_1(a, b, c, 92210, 100, 8, 2, 100, 2, 90, 4, 2, 2) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92210):
  ts_r6_disp_2_c4(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 2 c2 over 10 parameters returning int.
fn ts_r6_disp_2_c2(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==198?a>2||b>30||c>5?91980: ((a!=2&&b>5)||(a==2&&b>10)?91981: (c==5?91982: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91980))):
  category==199?let r = ts_r5_hdr_4(a, b, c, 91990, 20, 400, 1, 10, 1, 5, 2, 180, 2, 365) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91990):
  category==200?a>2||b>150||c>100?92000: (b!=100?92001: ((a==0&&c>30)||(a==1&&c>50)||(a==2&&c>70)?92002: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92000))):
  category==201?let r = ts_r5_hdr_4(a, b, c, 92010, 500, 72, 1, 10, 1, 5, 1, 12, 1, 24) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92010):
  category==202?let r = ts_r5_hdr_4(a, b, c, 92020, 80, 15, 0, 25, 0, 15, 0, 7, 0, 10) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92020):
  category==203?a>2||b>5000||c>15?92030: ((a==0&&b<100)||(a==1&&b<50)||(a==2&&b<30)?92031: (c<3||c>10?92032: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92030))):
  category==204?a>2||b>30||c>80?92040: ((a==0&&(b<3||b>15))||(a==1&&(b<5||b>25))||(a==2&&(b<3||b>10))?92041: ((a==0&&c>50)||(a==1&&c>45)||(a==2&&c>60)?92042: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92040))):
  category==205?let r = ts_r5_hdr_2(a, b, c, 92050, 100, 20, 2, 95, 2, 85, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92050):
  category==206?a>2||b>100||c>5?92060: ((a==2&&b>40)||(a!=2&&b>75)?92061: (c>3||(a==2&&c>2)?92062: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92060))):
  category==207?let r = ts_r5_hdr_2(a, b, c, 92070, 100, 15, 2, 98, 2, 90, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92070):
  category==208?let r = ts_r5_hdr_1(a, b, c, 92080, 100, 365, 2, 30, 2, 15, 180, 0, 90) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92080):
  category==209?let r = ts_r5_hdr_1(a, b, c, 92090, 100, 60, 1, 100, 1, 95, 20, 2, 10) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92090):
  ts_r6_disp_2_c3(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 2 c1 over 10 parameters returning int.
fn ts_r6_disp_2_c1(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==186?let r = ts_r5_hdr_5(a, b, c, has_tz, 91860, 100, 30, 1, 75, 1, 50, 3, 5, 2) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91860):
  category==187?ts_r4_tpl_8(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91870, 150, 60, 100, 24, 36, 48):
  category==188?a>2||b>30||c>15?91880: ((a==0&&b<3)||(a==2&&b<5)?91881: ((a==0&&c>3)||(a==1&&c>2)||(a==2&&c>3)?91882: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91880))):
  category==189?a>2||b>5||c>168?91890:
(has_tz==0?91891:
((a==0&&b>1)||(a==1&&b>2)||(a==2&&b>3)?91892:
((a==2&&c<12)||(a!=2&&c<24)?91893:
(is_upper_z==0?91894:
(is_lower_z==0||has_ws==0?91895:
(invalid_leap==0?91896:
(is_empty==0?91897:
ts_r4_ok(a,101890)))))))):
  category==190?a>2||b>10||c>30?91900: ((a==2&&b>2)||(a!=2&&b>5)?91901: ((a==0&&c>5)||(a==1&&c>7)||(a==2&&c>3)?91902: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91900))):
  category==191?let r = ts_r5_hdr_10(a, b, c, 91910, 30, 36, 24, 48, 5, 10, 15) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91910):
  category==192?let r = ts_r5_hdr_9(a, b, c, 91920, 30, 30, 2, 5, 2, 7, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91920):
  category==193?a>2||b>31||c>10?91930: ((a!=2&&b>10)||(a==2&&b>20)?91931: (c>3?91932: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91930))):
  category==194?a>2||b>10||c>15?91940: (b==0||b>7?91941: ((a==1&&c>2)||(a!=1&&c>3)?91942: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91940))):
  category==195?a>2||b>30||c>72?91950: ((a!=1&&b<1)?91951: ((a==1&&c>48)||(a!=1&&c>24)?91952: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91950))):
  category==196?a>2||b>40||c>60?91960: ((a==0&&b>10)||(a==1&&b>20)||(a==2&&b>15)?91961: ((a==0&&c<12)||(a!=0&&c<6)?91962: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91960))):
  category==197?let r = ts_r5_hdr_10(a, b, c, 91970, 45, 24, 36, 12, 14, 30, 7) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91970):
  ts_r6_disp_2_c2(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 2 over 10 parameters returning int.
fn ts_r6_disp_2(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==174?a>2||b>100||c>120?91740: (has_tz==0?91741: ((a==0&&(b<1||b>5))||(a==1&&(b<5||b>30))||(a==2&&(b<1||b>10))?91742: ((a!=2&&c<30)||(a==2&&c<60)?91743: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91740)))):
  category==175?a>2||b>100||c>30?91750: (has_tz==0?91751: ((a==0&&b<20)||(a==1&&b<25)||(a==2&&b<30)?91752: (c<1||(a!=1&&c>7)||(a==1&&c>15)?91753: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91750)))):
  category==176?ts_r4_tpl_6(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91760, 30, 20, 7, 15, 10, 0):
  category==177?a>2||b>365||c>100?91770: (has_tz==0?91771: (a==0&&b<1?91772: ((a!=1&&c>10)||(a==1&&c>5)?91773: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91770)))):
  category==178?a>2||b>500||c>30?91780: (has_tz==0?91781: (b<1||(a==1&&b>100)?91782: (a!=1&&c<5?91783: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91780)))):
  category==179?a>2||b>100||c>100?91790: (has_tz==0?91791: ((a==0&&(b<60||b>90))||(a==1&&(b<30||b>59))||(a==2&&(b<10||b>29))?91792: (b+c!=100?91793: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91790)))):
  category==180?a>2||b>100||c>10?91800:
(has_tz==0?91801:
((a==0&&b>24)||(a==1&&(b<25||b>40))||(a==2&&(b<41||b>95))?91802:
((a==0&&c<1)||(a==1&&c<2)||(a==2&&c<3)?91803:
(a!=0&&is_upper_z==0?91804:
(is_lower_z==0?91805:
(has_ws==0||invalid_leap==0?91806:
(is_empty==0?91807:
ts_r4_ok(a,101800)))))))):
  category==181?a>2||b>20||c>365?91810: (has_tz==0?91811: ((a==0&&b>2)||(a==1&&b>4)||(a==2&&b>6)?91812: (c<30?91813: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91810)))):
  category==182?a>2||b>60||c>10?91820: (has_tz==0?91821: ((a==0&&b<3)||(a==1&&b<7)||(a==2&&b<15)?91822: (c<1||c>5?91823: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91820)))):
  category==183?a>2||b>30||c>100?91830: (has_tz==0?91831: ((a!=2&&b>10)||(a==2&&b>15)?91832: ((a==0&&c>0)||(a==1&&c>5)?91833: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91830)))):
  category==184?a>2||b>100||c>365?91840: (has_tz==0?91841: ((a==0&&b<15)||(a==1&&b<50)||(a==2&&b<100)?91842: (a==2&&c>180?91843: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91840)))):
  category==185?a>2||b>30||c>100?91850: (has_tz==0?91851: ((a!=1&&b>10)||(a==1&&b>15)?91852: ((a==0&&c>15)||(a==1&&c>25)||(a==2&&c>10)?91853: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91850)))):
  ts_r6_disp_2_c1(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);


/// Tender: ts r6 disp 3 c5 over 10 parameters returning int.
fn ts_r6_disp_3_c5(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==301?ts_proc_ext_tpl4(93010,2,9650,9150,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==302?ts_proc_ext_tpl4(93020,0,9700,9200,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==303?ts_proc_ext_tpl4(93030,2,9750,9250,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==304?ts_proc_ext_tpl4(93040,0,9800,9300,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==305?ts_proc_ext_tpl4(93050,2,9850,9350,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==306?ts_proc_ext_tpl4(93060,0,9850,9400,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==307?ts_proc_ext_tpl4(93070,2,9900,9450,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):category>=308&&category<=495?ts_proc_ext_tpl_gate(90000+category*10,ts_tpl_a1(category),ts_tpl_a2(category),a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):((category>=496&&category<=677)?(let q0=category-496, half=q0/2, odd=q0%2 in ts_proc_ext_tpl_gate(94960+q0*10,2-odd,9993-half+odd*3,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty)):90099)))))));

/// Tender: ts r6 disp 3 c4 over 10 parameters returning int.
fn ts_r6_disp_3_c4(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==289?ts_proc_ext_tpl4(92890,0,9550,9050,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==290?ts_proc_ext_tpl4(92900,2,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==291?ts_proc_ext_tpl4(92910,1,9650,9150,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==292?ts_proc_ext_tpl4(92920,0,9700,9200,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==293?ts_proc_ext_tpl4(92930,2,9750,9250,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==294?ts_proc_ext_tpl4(92940,1,9800,9300,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==295?ts_proc_ext_tpl4(92950,0,9850,9350,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==296?ts_proc_ext_tpl4(92960,2,9900,9400,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==297?ts_proc_ext_tpl4(92970,1,9950,9450,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==298?ts_proc_ext_tpl4(92980,0,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==299?ts_proc_ext_tpl4(92990,2,9550,9050,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==300?ts_proc_ext_tpl4(93000,0,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  ts_r6_disp_3_c5(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 3 c3 over 10 parameters returning int.
fn ts_r6_disp_3_c3(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==277?let r = ts_r4_hdr20(a,b,c,92770,120,1,60,0,8800,0,8000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92770):
  category==278?let r = ts_r4_hdr20(a,b,c,92780,120,1,60,0,9500,0,8500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92780):
  category==279?let r = ts_r4_hdr20(a,b,c,92790,120,12,96,2,9600,2,9000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92790):
  category==280?let r = ts_r4_hdr20(a,b,c,92800,120,1,60,1,9900,1,9500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92800):
  category==281?let r = ts_r4_hdr20(a,b,c,92810,120,1,60,0,9800,0,9400) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92810):
  category==282?ts_r4_tpl_12(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92820, 9800, 9400):
  category==283?ts_r4_tpl_12(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92830, 9700, 9300):
  category==284?ts_proc_ext_tpl4(92840,0,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==285?ts_proc_ext_tpl4(92850,1,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==286?ts_proc_ext_tpl4(92860,0,9400,8900,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==287?ts_proc_ext_tpl4(92870,2,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  category==288?ts_proc_ext_tpl4(92880,1,9450,8950,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
  ts_r6_disp_3_c4(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 3 c2 over 10 parameters returning int.
fn ts_r6_disp_3_c2(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==265?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92650, 60, 36, 0, 2500, 0, 3500):
  category==266?let r = ts_r4_hdr20(a,b,c,92660,120,12,96,1,9500,1,8500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92660):
  category==267?ts_r4_tpl_7(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92670, 60, 10000, 6, 48, 9000, 9800):
  category==268?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92680, 120, 60, 2, 1500, 2, 2500):
  category==269?let r = ts_r4_hdr20(a,b,c,92690,120,6,84,0,3000,0,2000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92690):
  category==270?let r = ts_r4_hdr20(a,b,c,92700,120,6,60,1,9500,1,8500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92700):
  category==271?let r = ts_r4_hdr20(a,b,c,92710,120,12,96,0,9000,0,8000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92710):
  category==272?let r = ts_r4_hdr20(a,b,c,92720,120,6,60,1,9500,1,8800) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92720):
  category==273?let r = ts_r4_hdr20(a,b,c,92730,120,3,60,0,9950,0,9500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92730):
  category==274?let r = ts_r4_hdr20(a,b,c,92740,365,1,180,0,9800,0,9400) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92740):
  category==275?let r = ts_r4_hdr20(a,b,c,92750,120,1,60,0,9900,0,9200) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92750):
  category==276?let r = ts_r4_hdr20(a,b,c,92760,120,1,60,2,8500,2,5000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92760):
  ts_r6_disp_3_c3(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 3 c1 over 10 parameters returning int.
fn ts_r6_disp_3_c1(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==253?ts_r4_tpl_10(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92530, 200, 48, 70, 90, 50, 24):
  category==254?let r = ts_r5_hdr_7(a, b, c, 92540, 60, 365, 10, 0, 180, 240, 2, 120) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92540):
  category==255?a>2||b>10000||c>365?92550: (b==0?92551: ((a==2&&c<30)||(a==1&&c<5)?92552: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92550))):
  category==256?let r = ts_r4_hdr20(a,b,c,92560,50,3,49,0,2500,0,1500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92560):
  category==257?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92570, 120, 60, 2, 4000, 2, 5000):
  category==258?let r = ts_r4_hdr20(a,b,c,92580,60,3,50,0,2000,0,1000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92580):
  category==259?let r = ts_r4_hdr20(a,b,c,92590,25,1,20,2,3500,2,5500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92590):
  category==260?let r = ts_r4_hdr20(a,b,c,92600,60,1,49,1,2000,1,3000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92600):
  category==261?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92610, 120, 60, 2, 25, 2, 10):
  category==262?let r = ts_r4_hdr20(a,b,c,92620,60,1,49,1,3500,1,2500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92620):
  category==263?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92630, 120, 60, 0, 4000, 0, 3000):
  category==264?let r = ts_r4_hdr20(a,b,c,92640,30,1,20,1,5000,1,4000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92640):
  ts_r6_disp_3_c2(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);

/// Tender: ts r6 disp 3 over 10 parameters returning int.
fn ts_r6_disp_3(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int =
  category==241?a>2||b>12000||c>90?92410: (b>10000?92411: ((a==2&&c>30)||(a!=2&&c>15)?92412: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92410))):
  category==242?a>2||b>10000||c>50?92420: ((a==0&&(c<3||c>15))||(a==1&&(c<10||c>40))||(a==2&&(c<2||c>10))?92421: (b>8500?92422: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92420))):
  category==243?a>2||b>10000||c>50?92430: ((a==0&&b>6000)||(a==1&&b>4000)||(a==2&&b>2500)?92431: (b>0&&c==0?92432: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92430))):
  category==244?let r = ts_r5_hdr_2(a, b, c, 92440, 10000, 20, 1, 7500, 1, 5000, 2) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92440):
  category==245?let r = ts_r5_hdr_8(a, b, c, 92450, 10000, 60, 9950, 2, 10, 2, 20) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92450):
  category==246?let r = ts_r5_hdr_9(a, b, c, 92460, 60, 12000, 0, 7, 0, 15, 10000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92460):
  category==247?let r = ts_r5_hdr_2(a, b, c, 92470, 20, 10, 1, 10, 1, 5, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92470):
  category==248?a>2||b>10000||c>50?92480: (b>8500?92481: (c<2?92482: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92480))):
  category==249?a>2||b>10000||c>30?92490: (b>3300?92491: (a==0&&c<3?92492: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92490))):
  category==250?a>2||b>100||c>10000?92500: ((a==1&&b<70)||(a!=1&&b<60)?92501: (a!=2&&c<1000?92502: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92500))):
  category==251?let r = ts_r5_hdr_7(a, b, c, 92510, 50, 90, 0, 2, 7, 14, 0, 30) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92510):
  category==252?let r = ts_r5_hdr_8(a, b, c, 92520, 180, 5000, 12, 1, 0, 1, 2000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92520):
  ts_r6_disp_3_c1(category, a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty);


node(TenderIngress)
/// Tender: ts engine v28 over 6 parameters returning int.
fn ts_engine_v28(
category:int,
a:int,
b:int,
c:int,
ts_flags:int,
meta_flags:int
)->int=
let is_market_next=ts_flags>=1024?1:0 in
let t1=is_market_next==1?ts_flags-1024:ts_flags in
let is_unsafe_path=t1>=512?1:0 in
let t2=is_unsafe_path==1?t1-512:t1 in
let host_is_b2b=t2>=256?1:0 in
let t3=host_is_b2b==1?t2-256:t2 in
let host_present=t3>=128?1:0 in
let t4=host_present==1?t3-128:t3 in
let is_https=t4>=64?1:0 in
let t5=is_https==1?t4-64:t4 in
let is_empty=t5>=32?1:0 in
let t6=is_empty==1?t5-32:t5 in
let invalid_leap=t6>=16?1:0 in
let t7=invalid_leap==1?t6-16:t6 in
let has_ws=t7>=8?1:0 in
let t8=has_ws==1?t7-8:t7 in
let is_lower_z=t8>=4?1:0 in
let t9=is_lower_z==1?t8-4:t8 in
let is_upper_z=t9>=2?1:0 in
let t10=is_upper_z==1?t9-2:t9 in
let has_tz=t10>=1?1:0 in
let is_overflow=meta_flags>=512?1:0 in
let m1=is_overflow==1?meta_flags-512:meta_flags in
let has_vat_check=m1>=256?1:0 in
let m2=has_vat_check==1?m1-256:m1 in
let origin_verified=m2>=128?1:0 in
let m3=origin_verified==1?m2-128:m2 in
let is_valid_hex=m3>=64?1:0 in
let m4=is_valid_hex==1?m3-64:m3 in
let has_ctrl_byte=m4>=32?1:0 in
let m5=has_ctrl_byte==1?m4-32:m4 in
let has_currency=m5>=16?1:0 in
let m6=has_currency==1?m5-16:m5 in
let has_ru_fmt=m6>=8?1:0 in
let m7=has_ru_fmt==1?m6-8:m6 in
let is_negative=m7>=4?1:0 in
let m8=is_negative==1?m7-4:m7 in
let is_nan_inf=m8>=2?1:0 in
let m9=is_nan_inf==1?m8-2:m8 in
let is_bool=m9>=1?1:0 in
category==1?
(host_present==0?90001:
(is_unsafe_path==1?90002:
(is_https==0?90003:
(host_is_b2b==0?90004:
(b<1||b>66||c<5||c>20?90005:
(is_market_next==1?100002:
(b==1?100003:100001))))))):
(category==2?
(is_bool==1||is_empty==1?90010:
(is_nan_inf==1?90012:
(is_overflow==1||a>100000000000000?90013:
(is_negative==1||a<=0?90011:
(has_vat_check==1?
(b*120==a*100?100012:90014):
(has_ru_fmt==1||has_currency==1?100011:100010)))))):
(category==3?
(is_empty==1?90022:
(invalid_leap==1?90021:
(has_tz==0&&is_upper_z==0&&is_lower_z==0?90020:
(has_ws==1||is_lower_z==1?100021:100020)))):
(category==4?
(is_empty==1||a<=0?90030:
(has_ctrl_byte==1?90031:
(a>c?90032:100030))):
(category==5?
(is_empty==1?100050:90050):
(category==6?
(origin_verified==0?90060:
(is_bool==1||a<1||a>200?90061:100060)):
(category==7?
(is_valid_hex==1&&a>=32&&a<=40?100040:90040):
(category==8?
ts_score_lot(a,b,c,ts_flags):
(category==9?
ts_risk_matrix(a,b,has_tz,is_upper_z,is_lower_z):
(category==10?
(has_tz==1||a<=0?90090:
(a<=24&&is_upper_z==0?90091:
(a<=6?
(is_upper_z==1&&is_lower_z==1?100094:100093):
(a<=24?100092:
(a<=48?100091:100090))))):
(category==11?
ts_procurement_compliance(b,a,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==12?
ts_contract_execution(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==13?
(a<=0||b<=0||c<0||b>a?90130:
(is_empty==0?90131:
(b<c?90132:
(has_tz==0?100133:
(b*4<=a*3?
(has_ws==1&&invalid_leap==0?90133:
(a>15000?
(is_lower_z==1?100132:90134):
(is_lower_z==1?100132:
(is_upper_z==1?100131:90135)))):
100130))))):
(category==14?
(std_in_range(a,1,3)==0||b>365?90140:
(has_tz==0?90141:
(a==2&&has_ws==0?90142:
(invalid_leap==0?90143:
(c>0?
(is_upper_z==1?90144:90145):
(is_empty==1?100140:
(is_lower_z==1&&b>7?90146:
(is_lower_z==0&&b>10?90147:
(a==1?100141:
(a==2?100142:100143)))))))))):
(category==15?
ts_portfolio_budget(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==16?
ts_bank_guarantee(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==17?
ts_counterparty_antitrust(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==18?
ts_tax_accounting_audit(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==19?
ts_logistics_sla(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==20?
(b<=0||c>5000?90200:
(is_lower_z==0?90201:
(c>1500?90202:
(is_empty==1&&has_tz==0&&b>=50000?90203:
(is_empty==1&&invalid_leap==0?90205:
(a*10>b*3?
(has_ws==1?100203:90204):
(a==0&&is_upper_z==1?100202:
(has_tz==1&&c<=500?100201:100200)))))))):
(category==21?
ts_claims_reserves(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==22?
ts_import_substitution(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==23?
ts_warranty_tco(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==24?
ts_antidumping_44fz(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==25?
ts_penalty_delay_calc(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==26?
ts_indep_guarantee_art45(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==27?
(a>100||b>10000||c>10000?90270:
(a>0&&invalid_leap==0?90271:
(has_tz==1||is_lower_z==1?90272:
(is_upper_z==1?90273:
(has_ws==1||c>0?90274:
(b>2500&&is_empty==0?90275:
(a>0?100273:
(b>2500?100272:
(b>0?100271:100270))))))))):
(category==28?
ts_national_regime_1875(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==29?
ts_contract_amendment_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==30?
ts_security_release_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==31?
ts_acceptance_payterm_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==32?
ts_unilateral_termination_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==33?
ts_fas_complaint_art105(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==34?
ts_antidumping_goodfaith_art37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==35?
(a>1500||b>10000||c>10000?90350:
(has_ws==1?
(b+c!=10000?90353:
(invalid_leap==0?90354:100353)):
(has_tz==0?100350:
(is_lower_z==1?100352:
(a>=730?100351:
(is_upper_z==0?90351:
(is_empty==1?90352:90355))))))):
(category==36?
ts_penalty_1042_tiers(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==37?
ts_nat_regime_priority_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==38?
ts_indep_guarantee_1005(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==39?
ts_amendment_thresholds_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(ts_r6_disp_0(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty))))))))))))))))))))))))))))))))))))))));

// === PILLAR 5 EXECUTABLE PRODUCTION LAWS (+0 B in prod ELF) ===

law tender_oob_category_fails_closed {
  binds: ts_engine_v28;
  when: category <= 0 || category > 677;
  must: result == TenderVerdict::OobSentinel;
  forbid: result == 0;
  witness: (0, 0, 0, 0, 0, 0) => TenderVerdict::OobSentinel;
  witness: (-5, 0, 0, 0, 0, 0) => TenderVerdict::OobSentinel;
  witness: (999, 0, 0, 0, 0, 0) => TenderVerdict::OobSentinel;
}
