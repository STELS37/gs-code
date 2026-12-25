import std/policy-eval

fn ts_r4_tail3(a0:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int) -> int = a3==0?base+3:ts_r4_tail4(a0,a4,a5,a6,a7,a8,base);
fn ts_r4_tail4(a0:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int) -> int = a4==0?base+4:(a5==0?base+5:(a6==0||a7==0?base+6:(a8==0?base+7:(a0==2?base+10002:(a0==1?base+10001:base+10000)))));
fn ts_r4_ok(m:int, ok0:int) -> int = m==2?ok0+2:(m==1?ok0+1:ok0);
fn ts_r4_hdr20(a0:int, a1:int, a2:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int, k6:int) -> int = a0>2||a1>k0||a2>10000?base:(a1<k1||a1>k2?base+1:((a0==k3&&a2<k4)||(a0!=k5&&a2<k6)?base+2:-1));
fn ts_r4_tpl_1(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>10000?base: (a1==0||a1>k1?base+1: ((a0==k2&&a2<k3)||(a0!=k4&&a2<k5)?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
fn ts_r4_tpl_2(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: (a1<1||a1>k2?base+2: (a2<k3||a2>k4?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
fn ts_r4_tpl_3(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==0&&a1>k2)||(a0==1&&a1>k3)||(a0==2&&a1>k4)?base+1: (a2==0?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
fn ts_r4_tpl_4(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: (a1<k2||a1>k3?base+2: (a2<k4?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
fn ts_r4_tpl_5(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==0&&a1>k2)||(a0==1&&a1>k3)||(a0==2&&a1>k4)?base+1: (a2<k5?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
fn ts_r4_tpl_6(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: ((a0==0&&a1>k2)||(a0==1&&a1>k3)||(a0==2&&a1>k4)?base+2: (a2>k5?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
fn ts_r4_tpl_7(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: (a1<k2||a1>k3?base+1: ((a0==0&&a2>k4)||(a0!=0&&a2>k5)?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
fn ts_r4_tpl_8(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: (a3==0?base+1: (a1>k2?base+2: ((a0==0&&a2>k3)||(a0==1&&a2>k4)||(a0==2&&a2>k5)?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
fn ts_r4_tpl_9(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int) -> int = a0>2||a1>30||a2>k0?base: (a3==0?base+1: (a1>k1?base+2: (a2>k2?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
fn ts_r4_tpl_10(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int, k3:int, k4:int, k5:int) -> int = a0>2||a1>k0||a2>k1?base: ((a0==0&&a1<k2)||(a0==1&&a1<k3)||(a0==2&&a1<k4)?base+1: (a2>k5?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));
fn ts_r4_tpl_11(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int, k2:int) -> int = a0>2||a1>31||a2>k0?base: (a3==0?base+1: (a1<1||a1>10?base+2: (a0==k1&&a2<k2?base+3: ts_r4_tail4(a0,a4,a5,a6,a7,a8,base))));
fn ts_r4_tpl_12(a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, base:int, k0:int, k1:int) -> int = a0>2||a1>120||a2>10000?base: (a1<1||a1>60?base+1: ((a0==1&&a2<k0)||(a0!=1&&a2<k1)?base+2: ts_r4_tail3(a0,a3,a4,a5,a6,a7,a8,base)));

fn ts_acceptance_docs(
doc_type:int,
days_since_submit:int,
defect_count:int,
is_eis_signed:int,
has_motivated_reject:int,
is_smp:int,
ks3_matches_ks2:int,
vat_matches_contract:int,
payment_received:int
)->int
ensures result>=90140&&result<=100143
=std_in_range(doc_type,1,3)==0||days_since_submit>365?90140:
(is_eis_signed==0?90141:
(doc_type==2&&ks3_matches_ks2==0?90142:
(vat_matches_contract==0?90143:
(defect_count>0?
(has_motivated_reject==1?90144:90145):
(payment_received==1?100140:
(is_smp==1&&days_since_submit>7?90146:
(is_smp==0&&days_since_submit>10?90147:
(doc_type==1?100141:
(doc_type==2?100142:100143)))))))));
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
fn ts_advance_payment_limits_art96(
av_mode:int,
advance_pct:int,
security_pct:int,
budget_limit_ok:int,
treasury_acct_ok:int,
no_debt_flag:int,
purpose_locked:int,
eis_clause_ok:int,
signed_qes:int
)->int
ensures result>=91190&&result<=101192
=av_mode>2||advance_pct>100||security_pct>100?91190:
((av_mode==0&&advance_pct>30)||(av_mode==1&&advance_pct>50)?91191:
(advance_pct>0&&security_pct<advance_pct?91192:
(budget_limit_ok==0?91193:
(av_mode==1&&treasury_acct_ok==0?91194:
(no_debt_flag==0?91195:
(purpose_locked==0||eis_clause_ok==0?91196:
(signed_qes==0?91197:
ts_r4_ok(av_mode,101190))))))));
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
fn ts_anti_dumping_good_faith_art37(
gf_mode:int,
drop_pct:int,
exec_contracts:int,
max_contract_20pct_ok:int,
no_penalties_3y:int,
eis_registry_ok:int,
no_rnp_flag:int,
sec_1_5x_ok:int,
signed_qes:int
)->int
ensures result>=91230&&result<=101232
=gf_mode>2||drop_pct>100||exec_contracts>20?91230:
(gf_mode==0&&drop_pct>=25&&exec_contracts<3?91231:
(gf_mode==0&&drop_pct>=25&&max_contract_20pct_ok==0?91232:
(gf_mode==0&&drop_pct>=25&&no_penalties_3y==0?91233:
(eis_registry_ok==0?91234:
(no_rnp_flag==0?91235:
(gf_mode==1&&drop_pct>=25&&sec_1_5x_ok==0?91236:
(signed_qes==0?91237:
ts_r4_ok(gf_mode,101230))))))));
fn ts_antidumping_15m_3c_20pct_art37(
nmck_million:int,
price_drop_bps:int,
contracts_3y_count:int,
has_sec_1_5x_ok:int,
has_turnover_20pct_ok:int,
has_no_penalty_ok:int,
has_life_support_goods:int,
has_justification_ok:int,
has_registry_proof_ok:int
)->int
ensures result>=90770&&result<=100772
=nmck_million>500||price_drop_bps>10000||contracts_3y_count>20?90770:
(price_drop_bps<2500?100770:
(has_life_support_goods==1&&has_justification_ok==0?90771:
(nmck_million>15&&has_sec_1_5x_ok==0?90772:
(nmck_million>15?100771:
(has_sec_1_5x_ok==1?100771:
(contracts_3y_count<3?90773:
(has_turnover_20pct_ok==0?90774:
(has_no_penalty_ok==0?90775:
(has_registry_proof_ok==0?90776:100772)))))))));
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
fn ts_auction_bidding(
nmck_rub_k:int,
bid_rub_k:int,
cost_floor_rub_k:int,
is_44fz:int,
has_good_faith:int,
has_15x_security:int,
is_vital_goods:int,
has_justification:int,
step_ok:int
)->int
ensures result>=90130&&result<=100133
=nmck_rub_k<=0||bid_rub_k<=0||cost_floor_rub_k<0||bid_rub_k>nmck_rub_k?90130:
(step_ok==0?90131:
(bid_rub_k<cost_floor_rub_k?90132:
(is_44fz==0?100133:
(bid_rub_k*4<=nmck_rub_k*3?
(is_vital_goods==1&&has_justification==0?90133:
(nmck_rub_k>15000?
(has_15x_security==1?100132:90134):
(has_15x_security==1?100132:
(has_good_faith==1?100131:90135)))):
100130))));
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
fn ts_bank_accompaniment_art35(
ba_mode:int,
contract_sum_mln:int,
subcontract_cnt:int,
bank_authorized:int,
separate_account_ok:int,
purpose_verified:int,
eis_report_ok:int,
no_sanctions_block:int,
signed_qes:int
)->int
ensures result>=91100&&result<=101102
=ba_mode>2||contract_sum_mln>10000||subcontract_cnt>100?91100:
(bank_authorized==0?91101:
(ba_mode==1&&separate_account_ok==0?91102:
(ba_mode!=1&&contract_sum_mln>=5000?91103:
(ba_mode!=2&&purpose_verified==0?91104:
(eis_report_ok==0?91105:
(no_sanctions_block==0?91106:
(signed_qes==0?91107:
ts_r4_ok(ba_mode,101100))))))));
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
fn ts_bid_composition_nodup_art43(
bc_mode:int,
bids_by_participant:int,
docs_attached_cnt:int,
has_consent_and_specs:int,
has_art31_declaration:int,
has_license_sro:int,
has_qes_signed:int,
has_participant_id_info:int,
has_no_withdrawn_conflict:int
)->int
ensures result>=90950&&result<=100952
=bc_mode>2||bids_by_participant>10||docs_attached_cnt>50?90950:
(bids_by_participant>1||has_no_withdrawn_conflict==0?90951:
(has_consent_and_specs==0?90952:
(has_art31_declaration==0?90953:
(has_qes_signed==0||has_participant_id_info==0?90954:
(bc_mode==1&&has_license_sro==0?90955:
(docs_attached_cnt==0?90956:
ts_r4_ok(bc_mode,100950)))))));
fn ts_bid_eval_weights_art32(
ev_mode:int,
price_weight_pct:int,
total_weight_pct:int,
has_unlisted_criterion:int,
has_objective_scale:int,
has_min_2_criteria:int,
has_formula_published:int,
has_nonprice_justified:int,
has_max_limit_respected:int
)->int
ensures result>=90910&&result<=100912
=ev_mode>2||price_weight_pct>100||total_weight_pct>200?90910:
(has_unlisted_criterion==1?90911:
(total_weight_pct!=100?90912:
(ev_mode==0&&price_weight_pct<60?90913:
(ev_mode==1&&price_weight_pct<40?90914:
(has_objective_scale==0||has_formula_published==0?90915:
(has_min_2_criteria==0?90916:
(has_max_limit_respected==0||has_nonprice_justified==0?90917:
ts_r4_ok(ev_mode,100910))))))));
fn ts_bid_req_sec_truth_art43(
bid_kind:int,
bid_sec_bps:int,
completeness_score:int,
has_sec_required:int,
has_sec_deposited:int,
has_false_info:int,
has_part1_docs_ok:int,
has_tech_proposal_ok:int,
has_price_and_eds_ok:int
)->int
ensures result>=90750&&result<=100752
=bid_kind>2||bid_sec_bps>1000||completeness_score>100?90750:
(has_false_info==1?90751:
(has_sec_required==1&&(bid_sec_bps<50||bid_sec_bps>500)?90752:
(has_sec_required==1&&has_sec_deposited==0?90753:
(has_part1_docs_ok==0?90754:
(has_tech_proposal_ok==0?90755:
(has_price_and_eds_ok==0?90756:
(completeness_score<100?90757:
ts_r4_ok(bid_kind,100750))))))));
fn ts_bid_sec_spec_acc_1h_art44(
sec_mode:int,
sec_bps:int,
nmck_million:int,
is_bank_approved:int,
has_block_1h_ok:int,
has_guar_erz_ok:int,
has_return_1wd_ok:int,
has_3_rejects_qtr:int,
has_amount_required:int
)->int
ensures result>=90840&&result<=100842
=sec_mode>2||sec_bps>1000||nmck_million>500?90840:
(sec_mode<=1&&is_bank_approved==0?90841:
(sec_mode<=1&&has_amount_required==1&&nmck_million>=1&&(sec_bps<50||sec_bps>500||(nmck_million<=20&&sec_bps>100))?90842:
(sec_mode==0&&has_amount_required==1&&nmck_million>=1&&has_block_1h_ok==0?90843:
(sec_mode==1&&has_amount_required==1&&nmck_million>=1&&has_guar_erz_ok==0?90844:
(sec_mode==2&&has_3_rejects_qtr==1?90845:
(sec_mode==2&&has_3_rejects_qtr==0&&has_return_1wd_ok==0?90846:
ts_r4_ok(sec_mode,100840)))))));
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
fn ts_bidder_elig_art31(
el_mode:int,
tax_debt_rub:int,
rnp_flag_days:int,
is_in_liquidation:int,
is_suspended_court:int,
has_disqualification:int,
has_rnp_ban_req:int,
has_license_ok:int,
has_conflict_of_interest:int
)->int
ensures result>=90900&&result<=100902
=el_mode>2||tax_debt_rub>500000||rnp_flag_days>730?90900:
(is_in_liquidation==1?90901:
(is_suspended_court==1?90902:
(tax_debt_rub>1000?90903:
(has_disqualification==1||has_conflict_of_interest==1?90904:
((el_mode==1||has_rnp_ban_req==1)&&rnp_flag_days>0?90905:
(el_mode==2&&has_license_ok==0?90906:
ts_r4_ok(el_mode,100900)))))));
fn ts_centralized_procurement_art26(
cp_mode:int,
request_delay_wd:int,
nmck_delta_pct:int,
authority_act_ok:int,
order_split_ok:int,
no_self_contract:int,
ikz_verified:int,
eis_notice_ok:int,
signed_qes:int
)->int
ensures result>=91060&&result<=101062
=cp_mode>2||request_delay_wd>60||nmck_delta_pct>100?91060:
(authority_act_ok==0?91061:
(order_split_ok==0||(cp_mode==0&&no_self_contract==0)?91062:
(ikz_verified==0?91063:
(nmck_delta_pct>0?91064:
(request_delay_wd>5?91065:
(eis_notice_ok==0?91066:
(signed_qes==0?91067:
ts_r4_ok(cp_mode,101060))))))));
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
fn ts_commission_quorum_art39(
total_members:int,
present_members:int,
conflict_count:int,
chair_present:int,
order_issued:int,
majority_trained:int,
protocol_signed:int,
no_interested_party:int,
votes_valid:int
)->int
ensures result>=90990&&result<=100991
=total_members>50||present_members>50||present_members>total_members||conflict_count>50?90990:
(total_members<3?90991:
(present_members+present_members<total_members?90992:
(conflict_count>0||no_interested_party==0?90993:
(order_issued==0||chair_present==0?90994:
(majority_trained==0?90995:
(protocol_signed==0?90996:
(votes_valid==0?90997:
(present_members==total_members?100991:100990))))))));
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
fn ts_contract_registry_5wd_art103(
cr_mode:int,
send_wd:int,
amount_delta_pct:int,
has_ikz_and_sum:int,
has_treasury_check:int,
has_e_acceptance_doc:int,
has_amend_term_basis:int,
has_supplier_ok_info:int,
has_unique_registry_num:int
)->int
ensures result>=90960&&result<=100962
=cr_mode>2||send_wd>60||amount_delta_pct>200?90960:
(has_ikz_and_sum==0?90961:
(amount_delta_pct>0?90962:
(has_supplier_ok_info==0?90963:
(send_wd>5?90964:
(cr_mode==1&&has_amend_term_basis==0?90965:
(cr_mode==2&&has_e_acceptance_doc==0?90966:
(has_treasury_check==0||has_unique_registry_num==0?90967:
ts_r4_ok(cr_mode,100960))))))));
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
fn ts_contract_sec_return_art96(
cs_mode:int,
sec_bps:int,
days_or_months:int,
is_smp_contract:int,
is_indep_guarantee:int,
has_good_faith_proof:int,
has_obligations_done:int,
has_drop_25pct:int,
has_sec_15x_ok:int
)->int
ensures result>=90890&&result<=100892
=cs_mode>2||sec_bps>6000||days_or_months>90?90890:
(cs_mode==0&&(sec_bps<50||sec_bps>3000)?90891:
(cs_mode==0&&is_indep_guarantee==1&&days_or_months<1?90892:
(cs_mode==1&&has_obligations_done==0?90893:
(cs_mode==1&&is_smp_contract==1&&days_or_months>15?90894:
(cs_mode==1&&is_smp_contract==0&&days_or_months>30?90895:
(cs_mode==2&&has_drop_25pct==1&&has_sec_15x_ok==0&&has_good_faith_proof==0?90896:
ts_r4_ok(cs_mode,100890)))))));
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
fn ts_contract_service_100m_art38(
cs_mode:int,
sgoz_mln:int,
staff_count:int,
has_regulation:int,
has_prof_edu:int,
no_conflict:int,
assigned_order:int,
eis_role_active:int,
qes_valid:int
)->int
ensures result>=91000&&result<=101002
=cs_mode>2||sgoz_mln>5000||staff_count>100?91000:
(cs_mode==0&&sgoz_mln>100?91001:
(staff_count<1?91002:
(has_regulation==0||assigned_order==0?91003:
(has_prof_edu==0?91004:
(no_conflict==0?91005:
(eis_role_active==0?91006:
(qes_valid==0?91007:
ts_r4_ok(cs_mode,101000))))))));
fn ts_contract_service_art38(
cs_mode:int,
sgoz_mln:int,
staff_cnt:int,
edu_verified:int,
reg_approved:int,
no_conflict:int,
order_issued:int,
eis_linked:int,
signed_qes:int
)->int
ensures result>=91280&&result<=101282
= cs_mode>2||sgoz_mln>1000||staff_cnt>50?91280: (edu_verified==0?91281: ((cs_mode==0&&sgoz_mln<100)||(cs_mode==1&&(sgoz_mln<1||sgoz_mln>100))||(cs_mode==2&&sgoz_mln<1)?91282: (std_in_range(staff_cnt,1,30)==0?91283: ts_r4_tail4(cs_mode,reg_approved,no_conflict,order_issued,eis_linked,signed_qes,91280))));
fn ts_contract_sign_2_5_1d_art51(
stage_kind:int,
elapsed_wd:int,
disagree_count:int,
has_sec_attached:int,
has_antidumping_ok:int,
has_eds_valid:int,
is_disagree_within_5d:int,
is_reissue_within_2d:int,
not_evaded_rnp:int
)->int
ensures result>=90690&&result<=100693
=stage_kind>3||elapsed_wd>30||disagree_count>5?90690:
(disagree_count>1?90691:
(not_evaded_rnp==0?90692:
(stage_kind==0&&elapsed_wd>2?90693:
(stage_kind==1&&elapsed_wd>5?90694:
(stage_kind==2&&elapsed_wd>2?90695:
(stage_kind==3&&elapsed_wd>1?90696:
(has_sec_attached==0||has_antidumping_ok==0||has_eds_valid==0||is_disagree_within_5d==0||is_reissue_within_2d==0?90697:
(stage_kind==3?100693:
ts_r4_ok(stage_kind,100690)))))))));
fn ts_contract_terms_1_300_7wd_art34(
ct_mode:int,
key_rate_bps:int,
pay_wd:int,
has_1_300_clause:int,
has_fixed_fine_clause:int,
has_firm_price_clause:int,
has_stage_schedule:int,
has_force_majeure_ok:int,
is_electronic_proc:int
)->int
ensures result>=90930&&result<=100932
=ct_mode>2||key_rate_bps>5000||pay_wd>60?90930:
(has_firm_price_clause==0?90931:
(ct_mode==0&&(has_1_300_clause==0||key_rate_bps==0)?90932:
(ct_mode==0&&has_fixed_fine_clause==0?90933:
(ct_mode==0&&has_force_majeure_ok==0?90934:
(ct_mode==1&&is_electronic_proc==1&&pay_wd>7?90935:
(ct_mode==1&&is_electronic_proc==0&&pay_wd>10?90936:
(ct_mode==2&&has_stage_schedule==0?90937:
ts_r4_ok(ct_mode,100930))))))));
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
fn ts_validate_date(
is_empty:int,
has_tz:int,
is_upper_z:int,
is_lower_z:int,
has_ws:int,
invalid_leap:int
)->int
ensures result>=90020&&result<=100021
=is_empty==1?90022:
(invalid_leap==1?90021:
(has_tz==0&&is_upper_z==0&&is_lower_z==0?90020:
(has_ws==1||is_lower_z==1?100021:100020)));
fn ts_deadline_escalation(
hours_left:int,
is_expired:int,
kep_ready:int,
docs_ready:int
)->int
ensures result>=90090&&result<=100094
=is_expired==1||hours_left<=0?90090:
(hours_left<=24&&kep_ready==0?90091:
(hours_left<=6?
(kep_ready==1&&docs_ready==1?100094:100093):
(hours_left<=24?100092:
(hours_left<=48?100091:100090))));
fn ts_defense_goz_closed_art111(
gz_mode:int,
bid_days:int,
clearance_level:int,
closed_grounds_ok:int,
ast_goz_etp_ok:int,
no_open_eis_leak:int,
fas_agreed:int,
crypto_channel_ok:int,
signed_qes:int
)->int
ensures result>=91150&&result<=101152
= gz_mode>2||bid_days>60||clearance_level>5?91150: (closed_grounds_ok==0?91151: (clearance_level<1?91152: (bid_days<10?91153: ts_r4_tail4(gz_mode,ast_goz_etp_ok,no_open_eis_leak,fas_agreed,crypto_channel_ok,signed_qes,91150))));
fn ts_dept_public_control_art100_102(
dc_mode:int,
violations_found:int,
response_wd:int,
reg_approved:int,
plan_published:int,
act_signed:int,
sent_to_control:int,
remedy_done:int,
public_report_ok:int
)->int
ensures result>=91030&&result<=101032
=dc_mode>2||violations_found>100||response_wd>60?91030:
(dc_mode!=1&&reg_approved==0?91031:
(dc_mode!=1&&plan_published==0?91032:
(act_signed==0?91033:
(response_wd>15?91034:
(violations_found>0&&sent_to_control==0?91035:
(violations_found>0&&remedy_done==0?91036:
(public_report_ok==0?91037:
ts_r4_ok(dc_mode,101030))))))));
fn ts_e_procurement_audit_art98(
au_mode:int,
findings_cnt:int,
remedy_days:int,
mandate_ok:int,
eis_data_complete:int,
pricing_verified:int,
report_published:int,
remedy_plan_ok:int,
signed_qes:int
)->int
ensures result>=91090&&result<=101092
=au_mode>2||findings_cnt>100||remedy_days>120?91090:
(mandate_ok==0?91091:
(eis_data_complete==0?91092:
(pricing_verified==0?91093:
(remedy_days>30?91094:
(findings_cnt>0&&remedy_plan_ok==0?91095:
(report_published==0?91096:
(signed_qes==0?91097:
ts_r4_ok(au_mode,101090))))))));
fn ts_eauction_kot_step_art49_50(
proc_mode:int,
step_bps:int,
step_rub:int,
is_within_4min_window:int,
is_within_5h_cap:int,
is_not_own_best_bid:int,
has_2wd_proto_ok:int,
has_1wd_kot_proto_ok:int,
has_single_offer_ok:int
)->int
ensures result>=90850&&result<=100853
=proc_mode>3||step_bps>1000||step_rub>100000?90850:
(proc_mode==0&&(step_bps<50||step_bps>500)?90851:
(proc_mode==0&&step_rub<100?90852:
(proc_mode==0&&is_within_4min_window==0?90853:
(proc_mode==0&&is_within_5h_cap==0?90854:
((proc_mode==0&&(is_not_own_best_bid==0||has_single_offer_ok==0))||(proc_mode==2&&has_single_offer_ok==0)?90855:
(proc_mode==1&&(step_bps>2||has_2wd_proto_ok==0)?90856:
(proc_mode==2&&step_rub>10?90857:
(proc_mode==3&&(step_bps>1||has_1wd_kot_proto_ok==0)?90858:
(proc_mode==3?100853:
ts_r4_ok(proc_mode,100850))))))))));
fn ts_eauction_step_05_5_4m_art49(
bid_mode:int,
step_bps:int,
ext_seconds:int,
is_price_floor_zero:int,
is_self_outbid:int,
is_above_nmck:int,
has_total_cap_ok:int,
has_protocol_ok:int,
is_min_drop_ok:int
)->int
ensures result>=90670&&result<=100673
=bid_mode>2||step_bps>10000||ext_seconds>600?90670:
(step_bps<50||step_bps>500?90671:
(ext_seconds>240?90672:
(is_self_outbid==1?90673:
(bid_mode==0&&is_above_nmck==1?90674:
(bid_mode==0&&is_price_floor_zero==1?90675:
(is_min_drop_ok==0?90676:
(has_total_cap_ok==0||has_protocol_ok==0?90677:
(bid_mode==2?100672:
(bid_mode==1?100671:
(ext_seconds==240?100673:100670))))))))));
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
fn ts_eis_accept_20wd_7wd_pay_art94(
accept_status:int,
accept_wd:int,
pay_wd:int,
has_eis_epd_signed:int,
has_ext_expert_req:int,
has_expert_conclusion:int,
has_refusal_reasons:int,
has_qty_qual_match:int,
has_penalty_offset_ok:int
)->int
ensures result>=90810&&result<=100812
=accept_status>2||accept_wd>60||pay_wd>40?90810:
(accept_wd>20?90811:
(has_ext_expert_req==1&&has_expert_conclusion==0?90812:
(accept_status==0&&has_qty_qual_match==0?90813:
((accept_status==1||accept_status==2)&&has_refusal_reasons==0?90814:
(has_eis_epd_signed==0?90815:
((accept_status==0||accept_status==1)&&pay_wd>7?90816:
(has_penalty_offset_ok==0?90817:
ts_r4_ok(accept_status,100810))))))));
fn ts_eis_accept_expert_20d_art94(
doc_status:int,
elapsed_wd:int,
expert_kind:int,
has_eis_doc_signed:int,
has_expert_conclusion:int,
has_act_match_contract:int,
has_refusal_grounds:int,
has_eds_valid:int,
has_pay_term_7wd_ok:int
)->int
ensures result>=90730&&result<=100733
=doc_status>3||elapsed_wd>60||expert_kind>2?90730:
(elapsed_wd>20?90731:
(expert_kind==1&&has_expert_conclusion==0?90732:
((doc_status==0||doc_status==3)&&has_act_match_contract==0?90733:
(doc_status==2&&has_refusal_grounds==0?90734:
(doc_status==1&&has_refusal_grounds==0?90737:
(has_eis_doc_signed==0||has_eds_valid==0?90735:
((doc_status==0||doc_status==1)&&has_pay_term_7wd_ok==0?90736:
(doc_status==3?100733:
ts_r4_ok(doc_status,100730)))))))));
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
fn ts_eis_catalog_ktru_art23(
kt_mode:int,
ikz_len:int,
extra_specs_cnt:int,
ikz_year_ok:int,
ktru_code_active:int,
extra_justified:int,
no_brand_lock:int,
eis_linked:int,
signed_qes:int
)->int
ensures result>=91080&&result<=101082
=kt_mode>2||ikz_len>60||extra_specs_cnt>50?91080:
(ikz_len!=36?91081:
(ikz_year_ok==0?91082:
(ktru_code_active==0?91083:
(kt_mode==0&&extra_specs_cnt>0&&extra_justified==0?91084:
(no_brand_lock==0?91085:
(eis_linked==0?91086:
(signed_qes==0?91087:
ts_r4_ok(kt_mode,101080))))))));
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
fn ts_electronic_appeal_pre_court_art107(
pc_mode:int,
response_days:int,
penalty_pct:int,
eis_logged:int,
calc_attached:int,
pre_court_kept:int,
no_double_claim:int,
counterparty_notified:int,
signed_qes:int
)->int
ensures result>=91200&&result<=101202
= pc_mode>2||response_days>60||penalty_pct>100?91200: (response_days>10?91201: (penalty_pct>10?91202: ts_r4_tail3(pc_mode,eis_logged,calc_attached,pre_court_kept,no_double_claim,counterparty_notified,signed_qes,91200)));
fn ts_electronic_monitoring_art97(
mn_mode:int,
delay_days:int,
anomaly_score:int,
eis_data_complete:int,
nmck_agg_ok:int,
report_published:int,
interagency_sync_ok:int,
no_critical_flag:int,
signed_qes:int
)->int
ensures result>=91180&&result<=101182
=mn_mode>2||delay_days>90||anomaly_score>100?91180:
(eis_data_complete==0?91181:
(nmck_agg_ok==0?91182:
(delay_days>15?91183:
(anomaly_score>40?91184:
(report_published==0?91185:
(interagency_sync_ok==0||no_critical_flag==0?91186:
(signed_qes==0?91187:
ts_r4_ok(mn_mode,101180))))))));
fn ts_electronic_store_art93_12(
es_mode:int,
price_k_rub:int,
review_days:int,
ktru_matched:int,
pre_offer_exists:int,
auto_ranking_ok:int,
single_object_ok:int,
etp_published:int,
signed_qes:int
)->int
ensures result>=91120&&result<=101122
=es_mode>2||price_k_rub>20000||review_days>30?91120:
(price_k_rub>5000?91121:
(ktru_matched==0?91122:
(pre_offer_exists==0?91123:
(review_days>1?91124:
(auto_ranking_ok==0?91125:
(single_object_ok==0?91126:
(etp_published==0||signed_qes==0?91127:
ts_r4_ok(es_mode,101120))))))));
fn ts_emergency_force_majeure_art93_9(
em_mode:int,
notify_wd:int,
scope_pct:int,
force_majeure_doc:int,
no_open_alt_ok:int,
price_justified:int,
eis_notice_ok:int,
control_body_ok:int,
signed_qes:int
)->int
ensures result>=91210&&result<=101212
= em_mode>2||notify_wd>30||scope_pct>200?91210: (force_majeure_doc==0?91211: (scope_pct>100?91212: (notify_wd>1?91213: ts_r4_tail4(em_mode,no_open_alt_ok,price_justified,eis_notice_ok,control_body_ok,signed_qes,91210))));
fn ts_validate_encoding(
field_len:int,
max_len:int,
is_empty:int,
has_ctrl_byte:int
)->int
ensures result>=90030&&result<=100030
=is_empty==1||field_len<=0?90030:
(has_ctrl_byte==1?90031:
(field_len>max_len?90032:100030));
fn ts_validate_eds(
thumbprint_len:int,
is_valid_hex:int
)->int
ensures result>=90040&&result<=100040
=is_valid_hex==1&&thumbprint_len>=32&&thumbprint_len<=40?100040:90040;
fn ts_validate_html_origin(
limit_val:int,
is_bool:int,
origin_verified:int
)->int
ensures result>=90060&&result<=100060
=origin_verified==0?90060:
(is_bool==1||limit_val<1||limit_val>200?90061:100060);
fn ts_energy_service_contract_art108(
en_mode:int,
saving_pct:int,
payback_years:int,
baseline_verified:int,
meters_installed:int,
independent_audit_ok:int,
no_double_funding:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91140&&result<=101142
=en_mode>2||saving_pct>100||payback_years>25?91140:
(saving_pct<10?91141:
(payback_years<1||payback_years>10?91142:
(baseline_verified==0?91143:
(meters_installed==0?91144:
(independent_audit_ok==0?91145:
(no_double_funding==0?91146:
(eis_published==0||signed_qes==0?91147:
ts_r4_ok(en_mode,101140))))))));
fn ts_escrow_payment_schedule(
cash_gap_rub_k:int,
contract_val_rub_k:int,
retention_bps:int,
escrow_enabled:int,
advance_allowed:int,
stages_defined:int,
credit_line_ready:int,
late_pay_clause_ok:int,
is_44fz:int
)->int
ensures result>=90200&&result<=100203
=contract_val_rub_k<=0||retention_bps>5000?90200:
(stages_defined==0?90201:
(retention_bps>1500?90202:
(is_44fz==1&&escrow_enabled==0&&contract_val_rub_k>=50000?90203:
(is_44fz==1&&late_pay_clause_ok==0?90205:
(cash_gap_rub_k*10>contract_val_rub_k*3?
(credit_line_ready==1?100203:90204):
(cash_gap_rub_k==0&&advance_allowed==1?100202:
(escrow_enabled==1&&retention_bps<=500?100201:100200)))))));
fn ts_expert_org_art41(
ex_mode:int,
cooling_yrs:int,
days_term:int,
no_affiliation:int,
no_interest_flag:int,
written_notice_ok:int,
conclusion_signed:int,
eis_attached:int,
signed_qes:int
)->int
ensures result>=91320&&result<=101322
= ex_mode>2||cooling_yrs>10||days_term>60?91320: (no_affiliation==0?91321: (cooling_yrs<2?91322: (days_term<1||days_term>20?91323: ts_r4_tail4(ex_mode,no_interest_flag,written_notice_ok,conclusion_signed,eis_attached,signed_qes,91320))));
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
fn ts_fas_appeal_proc_art105(
stage_mode:int,
days_after_event:int,
review_days_elapsed:int,
is_filed_via_eis:int,
has_kep_signature:int,
is_contract_signed:int,
is_bidder_eligible:int,
is_universal_prequal_ok:int,
is_complaint_withdrawn:int
)->int
ensures result>=90440&&result<=100443
=stage_mode>2||days_after_event>60||review_days_elapsed>30?90440:
(is_complaint_withdrawn==1?100440:
(is_filed_via_eis==0||has_kep_signature==0?90441:
(is_contract_signed==1?90442:
(is_bidder_eligible==0||is_universal_prequal_ok==0?90443:
((stage_mode==1||stage_mode==2)&&days_after_event>5?90444:
(review_days_elapsed>5?90445:
(stage_mode==0?100441:
(stage_mode==2?100442:100443))))))));
fn ts_fas_complaint_5wd_art105(
cmp_mode:int,
wd_after_proto:int,
days_to_deadline:int,
has_req_details_ok:int,
is_not_duplicate:int,
has_eis_submission:int,
is_before_contract:int,
has_legit_interest:int,
has_deadline_active:int
)->int
ensures result>=90860&&result<=100861
=cmp_mode>2||wd_after_proto>60||days_to_deadline>60?90860:
(has_req_details_ok==0?90861:
(is_not_duplicate==0?90862:
(has_eis_submission==0?90863:
(cmp_mode==2||is_before_contract==0?90864:
(has_legit_interest==0?90865:
(cmp_mode==0&&wd_after_proto>5?90866:
(cmp_mode==1&&has_deadline_active==0?90867:
(cmp_mode==1?100861:100860))))))));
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
fn ts_fas_complaint_v2_art105(
complaint_stage:int,
elapsed_days:int,
jurisdiction_code:int,
has_qualified_eds:int,
has_standing_or_bid:int,
has_norm_citation:int,
has_evidence_attached:int,
is_eis_filed:int,
is_repeat_same_grounds:int
)->int
ensures result>=90570&&result<=100571
=complaint_stage>3||elapsed_days>90||jurisdiction_code>2?90570:
(complaint_stage==3?90571:
(jurisdiction_code==2?90572:
(is_repeat_same_grounds==1?90573:
(is_eis_filed==0?90574:
(has_qualified_eds==0?90575:
(complaint_stage>=1&&has_standing_or_bid==0?90576:
(complaint_stage==1&&elapsed_days>5?90577:
(has_norm_citation==0||has_evidence_attached==0?90578:
(jurisdiction_code==0?100570:100571)))))))));
fn ts_fas_review_5wd_3wd_3m_art106(
rev_mode:int,
wd_elapsed:int,
months_elapsed:int,
is_contract_suspended:int,
has_merits_found:int,
has_decision_in_eis:int,
has_notice_parties_ok:int,
has_prescription_issued:int,
has_appeal_filed:int
)->int
ensures result>=90870&&result<=100872
=rev_mode>2||wd_elapsed>60||months_elapsed>24?90870:
(rev_mode==0&&has_notice_parties_ok==0?90871:
(rev_mode==0&&wd_elapsed>5?90872:
(rev_mode==0&&is_contract_suspended==0?90873:
(rev_mode==1&&has_merits_found==1&&has_prescription_issued==0?90874:
(rev_mode==1&&wd_elapsed>3?90875:
(rev_mode==1&&has_decision_in_eis==0?90876:
(rev_mode==2&&months_elapsed>3?90877:
(rev_mode==2&&has_appeal_filed==0?90878:
ts_r4_ok(rev_mode,100870)))))))));
fn ts_foreign_currency_contract_art34(
fx_mode:int,
currency_code:int,
rate_buffer_pct:int,
resident_flag_ok:int,
cb_rate_date_ok:int,
no_banned_index:int,
treasury_ok:int,
eis_clause_ok:int,
signed_qes:int
)->int
ensures result>=91160&&result<=101162
=fx_mode>2||currency_code>2||rate_buffer_pct>50?91160:
(fx_mode==0&&currency_code!=0?91161:
(fx_mode!=0&&rate_buffer_pct>10?91162:
(resident_flag_ok==0?91163:
(fx_mode!=0&&cb_rate_date_ok==0?91164:
(no_banned_index==0?91165:
(treasury_ok==0||eis_clause_ok==0?91166:
(signed_qes==0?91167:
ts_r4_ok(fx_mode,101160))))))));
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
fn ts_joint_procurement_art25(
jp_mode:int,
customer_count:int,
agreement_age_d:int,
has_agreement:int,
same_object_ktru:int,
organizer_authorized:int,
separate_contracts:int,
equal_terms_verified:int,
nmck_sum_ok:int
)->int
ensures result>=91010&&result<=101012
=jp_mode>2||customer_count>100||agreement_age_d>3650?91010:
(has_agreement==0||agreement_age_d==0?91011:
(customer_count<2?91012:
(same_object_ktru==0?91013:
(organizer_authorized==0?91014:
(equal_terms_verified==0?91015:
(separate_contracts==0?91016:
(nmck_sum_ok==0?91017:
ts_r4_ok(jp_mode,101010))))))));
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
fn ts_validate_money(
amount_kopecks:int,
vat_net_kopecks:int,
is_empty:int,
is_bool:int,
is_nan_inf:int,
is_negative:int,
has_ru_fmt:int,
has_currency:int,
has_vat_check:int,
is_overflow:int
)->int
ensures result>=90010&&result<=100012
=is_bool==1||is_empty==1?90010:
(is_nan_inf==1?90012:
(is_overflow==1||amount_kopecks>100000000000000?90013:
(is_negative==1||amount_kopecks<=0?90011:
(has_vat_check==1?
(vat_net_kopecks*120==amount_kopecks*100?100012:90014):
(has_ru_fmt==1||has_currency==1?100011:100010)))));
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
fn ts_nmck_cv33_outlier_art22(
quote_count:int,
cv_bps:int,
outlier_spread_bps:int,
has_outlier_trimmed:int,
is_same_conditions:int,
is_rnp_excluded:int,
has_validity_term:int,
is_priority_method:int,
has_doc_calc:int
)->int
ensures result>=90630&&result<=100633
=quote_count>20||cv_bps>10000||outlier_spread_bps>10000?90630:
(quote_count<3?90631:
(is_same_conditions==0||is_rnp_excluded==0?90632:
(has_validity_term==0?90633:
(outlier_spread_bps>2500&&has_outlier_trimmed==0?90634:
(cv_bps>3300?90635:
(has_doc_calc==0?90636:
(is_priority_method==0?100630:
(has_outlier_trimmed==1?100631:
(cv_bps<=1500?100632:100633)))))))));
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
fn ts_notice_ikz_ktru_7_15d_art42(
proc_kind:int,
bid_days:int,
ikz_digits:int,
has_ktru_match:int,
has_nmck_justif:int,
has_contract_draft:int,
has_tech_spec:int,
has_sec_terms:int,
has_clarif_ok:int
)->int
ensures result>=90640&&result<=100643
=proc_kind>2||bid_days>90||ikz_digits>60?90640:
(ikz_digits!=36?90641:
(proc_kind==0&&bid_days<7?90642:
(proc_kind==1&&bid_days<15?90643:
(proc_kind==2&&bid_days<4?90644:
(has_ktru_match==0?90645:
(has_nmck_justif==0||has_contract_draft==0||has_tech_spec==0?90646:
(has_sec_terms==0||has_clarif_ok==0?90647:
(proc_kind==2?100640:
(proc_kind==0?100641:
(bid_days>=20?100643:100642))))))))));
fn ts_notice_ikz_nmck_7_15d_art42(
nt_mode:int,
nmck_million:int,
lead_days:int,
has_ikz_code:int,
has_nmck_justified:int,
has_etp_venue_set:int,
has_clarif_3d_ok:int,
has_draft_contract:int,
has_extend_notice_ok:int
)->int
ensures result>=90940&&result<=100942
=nt_mode>2||nmck_million>1000||lead_days>90?90940:
(has_ikz_code==0||has_nmck_justified==0?90941:
(has_etp_venue_set==0||has_draft_contract==0?90942:
(nt_mode==0&&nmck_million<=300&&lead_days<7?90943:
(nt_mode==0&&nmck_million>300&&lead_days<15?90944:
(nt_mode==1&&(lead_days<3||has_clarif_3d_ok==0)?90945:
(nt_mode==2&&has_extend_notice_ok==0?90946:
ts_r4_ok(nt_mode,100940)))))));
fn ts_object_desc_ktru_art33(
ob_mode:int,
equiv_params_cnt:int,
ktru_extra_cnt:int,
has_trademark:int,
has_or_equivalent:int,
is_new_goods_req:int,
has_gost_or_ktru_ref:int,
has_extra_justification:int,
has_single_lot_compat:int
)->int
ensures result>=90920&&result<=100922
=ob_mode>2||equiv_params_cnt>20||ktru_extra_cnt>10?90920:
(ob_mode==0&&has_trademark==1&&has_or_equivalent==0?90921:
(ob_mode==0&&has_trademark==1&&equiv_params_cnt==0?90922:
(ob_mode==1&&has_single_lot_compat==0?90923:
(has_gost_or_ktru_ref==0?90924:
(ob_mode==0&&is_new_goods_req==0?90925:
(ob_mode==2&&ktru_extra_cnt>0&&has_extra_justification==0?90926:
ts_r4_ok(ob_mode,100920)))))));
fn ts_object_desc_tm_range_art33(
tm_mode:int,
range_kind:int,
param_count:int,
has_equiv_phrase:int,
has_equiv_params:int,
has_gost_ref:int,
has_new_goods_req:int,
has_restrict_comp:int,
has_ktru_extra_justif:int
)->int
ensures result>=90650&&result<=100653
=tm_mode>3||range_kind>3||param_count>200?90650:
(param_count==0?90651:
(has_restrict_comp==1?90652:
(tm_mode==2||(tm_mode==1&&(has_equiv_phrase==0||has_equiv_params==0))?90653:
(range_kind==2||range_kind==3?90654:
(range_kind==1&&has_ktru_extra_justif==0?90655:
(has_gost_ref==0||has_new_goods_req==0?90656:
(tm_mode==3?100650:
(tm_mode==1?100651:
(range_kind==0?100652:100653)))))))));
fn ts_offset_contract_100m_art111_4(
oc_mode:int,
invest_mln:int,
term_years:int,
rf_localization:int,
winner_by_contest:int,
min_invest_secured:int,
in_offset_registry:int,
annual_report_ok:int,
signed_qes:int
)->int
ensures result>=91050&&result<=101052
= oc_mode>2||invest_mln>50000||term_years>30?91050: (invest_mln<100?91051: (term_years<1||term_years>10?91052: ts_r4_tail3(oc_mode,rf_localization,winner_by_contest,min_invest_secured,in_offset_registry,annual_report_ok,signed_qes,91050)));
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
fn ts_plan_schedule_10wd_1d_art16(
ps_mode:int,
approve_wd:int,
amend_lead_d:int,
has_ikz:int,
within_lbo:int,
published_eis:int,
okpd2_match:int,
amend_reason_ok:int,
signed_qes:int
)->int
ensures result>=90980&&result<=100982
=ps_mode>2||approve_wd>60||amend_lead_d>60?90980:
(has_ikz==0?90981:
(within_lbo==0?90982:
(okpd2_match==0?90983:
(ps_mode==0&&approve_wd>10?90984:
(ps_mode==1&&(amend_lead_d<1||amend_reason_ok==0)?90985:
(ps_mode!=2&&published_eis==0?90986:
(signed_qes==0?90987:
ts_r4_ok(ps_mode,100980))))))));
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
fn ts_price_formula_index_art34_2(
pf_mode:int,
index_pct:int,
cap_growth_pct:int,
pp19_allowed:int,
formula_transparent:int,
lbo_confirmed:int,
no_hidden_markup:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91250&&result<=101252
= pf_mode>2||index_pct>200||cap_growth_pct>100?91250: (pp19_allowed==0?91251: (index_pct<80||index_pct>130?91252: (cap_growth_pct>30?91253: ts_r4_tail4(pf_mode,formula_transparent,lbo_confirmed,no_hidden_markup,eis_published,signed_qes,91250))));
fn ts_proc_223fz_acceptance_board_v120(
ab_mode:int,
quorum_bp:int,
dissent_cnt:int,
chair_present:int,
external_expert_ok:int,
protocol_dated:int,
defects_logged:int,
eis_attached:int,
signed_qes:int
)->int
ensures result>=92440&&result<=102442
= ab_mode>2||quorum_bp>10000||dissent_cnt>20?92440: ((ab_mode==1&&quorum_bp<7500)||(ab_mode!=1&&quorum_bp<5000)?92441: (dissent_cnt>2?92442: ts_r4_tail3(ab_mode,chair_present,external_expert_ok,protocol_dated,defects_logged,eis_attached,signed_qes,92440)));
fn ts_proc_223fz_acceptance_dispute_v111(
ad_mode:int,
resp_days:int,
defect_cnt:int,
notice_in_writing:int,
photo_evidence:int,
commission_act:int,
deadline_met:int,
eis_logged:int,
signed_qes:int
)->int
ensures result>=92270&&result<=102272
= ad_mode>2||resp_days>90||defect_cnt>100?92270: ((ad_mode==1&&resp_days>5)||(ad_mode==0&&resp_days>10)||(ad_mode==2&&resp_days>20)?92271: ((ad_mode!=2&&defect_cnt==0)||(ad_mode==2&&defect_cnt>0)?92272: ts_r4_tail3(ad_mode,notice_in_writing,photo_evidence,commission_act,deadline_met,eis_logged,signed_qes,92270)));
fn ts_proc_223fz_advance_payment_art3(
ap_mode:int,
adv_pct:int,
sec_pct:int,
pos_allows:int,
sec_verified:int,
treasury_account_ok:int,
milestone_schedule:int,
target_spend_clause:int,
signed_qes:int
)->int
ensures result>=91530&&result<=101532
= ap_mode>2||adv_pct>120||sec_pct>120?91530: (pos_allows==0?91531: ((ap_mode==0&&adv_pct>30)||(ap_mode==1&&adv_pct>50)||(ap_mode==2&&adv_pct>80)?91532: (sec_pct<adv_pct||sec_pct>100?91533: ts_r4_tail4(ap_mode,sec_verified,treasury_account_ok,milestone_schedule,target_spend_clause,signed_qes,91530))));
fn ts_proc_223fz_advance_payment_v84(
adv_mode:int,
adv_pct:int,
pay_days:int,
contract_signed:int,
guarantee_valid:int,
treasury_escrow:int,
budget_limit_ok:int,
no_overdue_debt:int,
signed_qes:int
)->int
ensures result>=91730&&result<=101732
=adv_mode>2||adv_pct>100||pay_days>60?91730:
(contract_signed==0?91731:
((adv_mode==0&&adv_pct>30)||(adv_mode==1&&adv_pct>50)||(adv_mode==2&&adv_pct>80)?91732:
(pay_days<1||(adv_mode!=2&&pay_days>15)||(adv_mode==2&&pay_days>30)?91733:
(guarantee_valid==0?91734:
(adv_mode!=0&&treasury_escrow==0?91735:
(budget_limit_ok==0||no_overdue_debt==0?91736:
(signed_qes==0?91737:
ts_r4_ok(adv_mode,101730))))))));
fn ts_proc_223fz_advance_recovery_v103(
adv_mode:int,
offset_pct:int,
overdue_days:int,
guarantee_active:int,
invoice_matched:int,
bank_demand_ok:int,
penalty_calc_ok:int,
eis_updated:int,
signed_qes:int
)->int
ensures result>=92100&&result<=102102
= adv_mode>2||offset_pct>100||overdue_days>120?92100: ((adv_mode==1&&offset_pct<100)||(adv_mode==0&&offset_pct<25)?92101: (overdue_days>30||(adv_mode==2&&overdue_days>15)?92102: ts_r4_tail3(adv_mode,guarantee_active,invoice_matched,bank_demand_ok,penalty_calc_ok,eis_updated,signed_qes,92100)));
fn ts_proc_223fz_annual_plan_v90(
plan_kind:int,
pub_days:int,
changes_pct:int,
approved_board:int,
eis_published:int,
okpd2_mapped:int,
budget_synced:int,
sme_quota_met:int,
signed_qes:int
)->int
ensures result>=91850&&result<=101852
= plan_kind>2||pub_days>30||changes_pct>100?91850: (approved_board==0?91851: ((plan_kind!=1&&pub_days>10)||(plan_kind==1&&pub_days>15)?91852: ((plan_kind==0&&changes_pct>15)||(plan_kind==1&&changes_pct>25)||(plan_kind==2&&changes_pct>10)?91853: ts_r4_tail4(plan_kind,eis_published,okpd2_mapped,budget_synced,sme_quota_met,signed_qes,91850))));
fn ts_proc_223fz_anti_collusion_v122(
ac_mode:int,
sim_bp:int,
uniq_ips:int,
no_shared_ubo:int,
no_shared_author:int,
price_step_normal:int,
timing_spread_ok:int,
fas_cleared:int,
signed_qes:int
)->int
ensures result>=92480&&result<=102482
= ac_mode>2||sim_bp>10000||uniq_ips>50?92480: (sim_bp>8500?92481: (uniq_ips<2?92482: ts_r4_tail3(ac_mode,no_shared_ubo,no_shared_author,price_step_normal,timing_spread_ok,fas_cleared,signed_qes,92480)));
fn ts_proc_223fz_anti_dumping_v88(
ad_tier:int,
drop_pct:int,
sec_mult:int,
good_faith_ok:int,
cost_calc_ok:int,
guarantee_valid:int,
no_advance_rule:int,
commission_ack:int,
signed_qes:int
)->int
ensures result>=91800&&result<=101802
=ad_tier>2||drop_pct>100||sec_mult>10?91800:
(good_faith_ok==0?91801:
((ad_tier==0&&drop_pct>24)||(ad_tier==1&&(drop_pct<25||drop_pct>40))||(ad_tier==2&&(drop_pct<41||drop_pct>95))?91802:
((ad_tier==0&&sec_mult<1)||(ad_tier==1&&sec_mult<2)||(ad_tier==2&&sec_mult<3)?91803:
(ad_tier!=0&&cost_calc_ok==0?91804:
(guarantee_valid==0?91805:
(no_advance_rule==0||commission_ack==0?91806:
(signed_qes==0?91807:
ts_r4_ok(ad_tier,101800))))))));
fn ts_proc_223fz_auction_sme_art3_4(
ea_mode:int,
bid_days:int,
step_bps:int,
sme_only_ok:int,
etp_accredited:int,
no_extra_req:int,
eis_published:int,
protocol_signed:int,
signed_qes:int
)->int
ensures result>=91380&&result<=101382
= ea_mode>2||bid_days>40||step_bps>100?91380: (sme_only_ok==0?91381: ((ea_mode==1&&bid_days<15)||(ea_mode!=1&&bid_days<7)?91382: (step_bps<5||step_bps>50?91383: ts_r4_tail4(ea_mode,etp_accredited,no_extra_req,eis_published,protocol_signed,signed_qes,91380))));
fn ts_proc_223fz_audit_trail_v107(
trail_mode:int,
cov_pct:int,
gap_cnt:int,
seq_monotonic:int,
hash_chain_ok:int,
timestamp_ok:int,
worm_locked:int,
eis_mirrored:int,
signed_qes:int
)->int
ensures result>=92190&&result<=102192
= trail_mode>2||cov_pct>100||gap_cnt>50?92190: ((trail_mode==2&&cov_pct<100)||(trail_mode!=2&&cov_pct<95)?92191: (gap_cnt>0?92192: ts_r4_tail3(trail_mode,seq_monotonic,hash_chain_ok,timestamp_ok,worm_locked,eis_mirrored,signed_qes,92190)));
fn ts_proc_223fz_audit_trail_v98(
aud_mode:int,
event_count:int,
gap_hours:int,
actor_id_logged:int,
timestamp_utc_ok:int,
hash_chain_intact:int,
attachments_bound:int,
export_ready:int,
signed_qes:int
)->int
ensures result>=92010&&result<=102012
= aud_mode>2||event_count>500||gap_hours>72?92010: ((aud_mode==1&&event_count<10)||(aud_mode!=1&&event_count<5)?92011: ((aud_mode==1&&gap_hours>12)||(aud_mode!=1&&gap_hours>24)?92012: ts_r4_tail3(aud_mode,actor_id_logged,timestamp_utc_ok,hash_chain_intact,attachments_bound,export_ready,signed_qes,92010)));
fn ts_proc_223fz_bank_escrow_v102(
esc_mode:int,
reserve_pct:int,
lock_days:int,
bank_accredited:int,
treasury_id_ok:int,
counterparty_verified:int,
target_code_ok:int,
statement_synced:int,
signed_qes:int
)->int
ensures result>=92080&&result<=102082
= esc_mode>2||reserve_pct>100||lock_days>365?92080: ((esc_mode==2&&reserve_pct<30)||(esc_mode!=2&&reserve_pct<15)?92081: (lock_days>180||(esc_mode==0&&lock_days>90)?92082: ts_r4_tail3(esc_mode,bank_accredited,treasury_id_ok,counterparty_verified,target_code_ok,statement_synced,signed_qes,92080)));
fn ts_proc_223fz_bank_escrow_v125(
be_mode:int,
release_bp:int,
hold_days:int,
bank_accredited:int,
no_lien_freeze:int,
trigger_doc_ok:int,
beneficiary_match:int,
eis_reconciled:int,
signed_qes:int
)->int
ensures result>=92550&&result<=102552
= be_mode>2||release_bp>10000||hold_days>365?92550: (release_bp==0?92551: ((be_mode==2&&hold_days<30)||(be_mode==1&&hold_days<5)?92552: ts_r4_tail3(be_mode,bank_accredited,no_lien_freeze,trigger_doc_ok,beneficiary_match,eis_reconciled,signed_qes,92550)));
fn ts_proc_223fz_bank_guarantee_v85(
bg_kind:int,
cover_pct:int,
extra_days:int,
bank_approved:int,
irrevocable:int,
registry_eis_ok:int,
payout_5wd_ok:int,
no_forbidden_terms:int,
signed_qes:int
)->int
ensures result>=91740&&result<=101742
= bg_kind>2||cover_pct>100||extra_days>120?91740: (bank_approved==0?91741: ((bg_kind==0&&(cover_pct<1||cover_pct>5))||(bg_kind==1&&(cover_pct<5||cover_pct>30))||(bg_kind==2&&(cover_pct<1||cover_pct>10))?91742: ((bg_kind!=2&&extra_days<30)||(bg_kind==2&&extra_days<60)?91743: ts_r4_tail4(bg_kind,irrevocable,registry_eis_ok,payout_5wd_ok,no_forbidden_terms,signed_qes,91740))));
fn ts_proc_223fz_bid_clarification_art3_2(
cl_mode:int,
reply_days:int,
req_cnt:int,
pos_allows:int,
no_essence_change:int,
equal_terms_ok:int,
before_deadline:int,
eis_logged:int,
signed_qes:int
)->int
ensures result>=91590&&result<=101592
= cl_mode>2||reply_days>30||req_cnt>10?91590: (pos_allows==0?91591: ((cl_mode==0&&(reply_days<1||reply_days>3))||(cl_mode==1&&(reply_days<1||reply_days>5))||(cl_mode==2&&(reply_days<2||reply_days>7))?91592: (req_cnt<1||(cl_mode==0&&req_cnt>3)||(cl_mode!=0&&req_cnt>2)?91593: ts_r4_tail4(cl_mode,no_essence_change,equal_terms_ok,before_deadline,eis_logged,signed_qes,91590))));
fn ts_proc_223fz_bid_clarification_v92(
clar_mode:int,
req_days_before:int,
resp_days:int,
anonymous_pub:int,
eis_published:int,
scope_no_alter:int,
deadline_ok:int,
archive_logged:int,
signed_qes:int
)->int
ensures result>=91880&&result<=101882
= clar_mode>2||req_days_before>30||resp_days>15?91880: ((clar_mode==0&&req_days_before<3)||(clar_mode==2&&req_days_before<5)?91881: ((clar_mode==0&&resp_days>3)||(clar_mode==1&&resp_days>2)||(clar_mode==2&&resp_days>3)?91882: ts_r4_tail3(clar_mode,anonymous_pub,eis_published,scope_no_alter,deadline_ok,archive_logged,signed_qes,91880)));
fn ts_proc_223fz_bid_commission_v91(
comm_mode:int,
quorum_pct:int,
protocol_days:int,
members_present:int,
conflict_free:int,
chair_signed:int,
eis_logged:int,
video_archived:int,
signed_qes:int
)->int
ensures result>=91860&&result<=101862
= comm_mode>2||quorum_pct>100||protocol_days>30?91860: (members_present==0?91861: ((comm_mode==1&&quorum_pct<75)||(comm_mode!=1&&quorum_pct<50)?91862: ((comm_mode==0&&protocol_days>3)||(comm_mode==1&&protocol_days>5)||(comm_mode==2&&protocol_days>2)?91863: ts_r4_tail4(comm_mode,conflict_free,chair_signed,eis_logged,video_archived,signed_qes,91860))));
fn ts_proc_223fz_bid_eval_art3_2(
eval_mode:int,
price_weight_pct:int,
nonprice_weight_pct:int,
criteria_published:int,
formula_disclosed:int,
docs_verified:int,
commission_quorum:int,
protocol_timely:int,
signed_qes:int
)->int
ensures result>=91420&&result<=101422
=eval_mode>2||price_weight_pct>120||nonprice_weight_pct>120?91420:
(criteria_published==0?91421:
((price_weight_pct+nonprice_weight_pct!=100)||(eval_mode==0&&price_weight_pct!=100)||(eval_mode>0&&(price_weight_pct==0||nonprice_weight_pct==0))?91422:
(formula_disclosed==0?91423:
(docs_verified==0?91424:
(commission_quorum==0?91425:
(protocol_timely==0?91426:
(signed_qes==0?91427:
ts_r4_ok(eval_mode,101420))))))));
fn ts_proc_223fz_bid_evaluation_v98(
eval_mode:int,
weight_sum:int,
non_price_pct:int,
criteria_published:int,
formula_objective:int,
scores_documented:int,
no_tie_unresolved:int,
protocol_signed:int,
signed_qes:int
)->int
ensures result>=92000&&result<=102002
= eval_mode>2||weight_sum>150||non_price_pct>100?92000: (weight_sum!=100?92001: ((eval_mode==0&&non_price_pct>30)||(eval_mode==1&&non_price_pct>50)||(eval_mode==2&&non_price_pct>70)?92002: ts_r4_tail3(eval_mode,criteria_published,formula_objective,scores_documented,no_tie_unresolved,protocol_signed,signed_qes,92000)));
fn ts_proc_223fz_bid_extension_v89(
ext_kind:int,
new_days:int,
changes_cnt:int,
eis_updated:int,
notice_sent:int,
no_late_cut:int,
docs_versioned:int,
etp_synced:int,
signed_qes:int
)->int
ensures result>=91820&&result<=101822
= ext_kind>2||new_days>60||changes_cnt>10?91820: (eis_updated==0?91821: ((ext_kind==0&&new_days<3)||(ext_kind==1&&new_days<7)||(ext_kind==2&&new_days<15)?91822: (changes_cnt<1||changes_cnt>5?91823: ts_r4_tail4(ext_kind,notice_sent,no_late_cut,docs_versioned,etp_synced,signed_qes,91820))));
fn ts_proc_223fz_bid_opening_protocol_art3_2(
pr_mode:int,
pub_days:int,
quorum_pct:int,
bids_logged:int,
reject_reasons_ok:int,
scores_recorded:int,
commission_ok:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91620&&result<=101622
= pr_mode>2||pub_days>30||quorum_pct>100?91620: (bids_logged==0?91621: (std_in_range(pub_days,1,3)==0?91622: ((pr_mode!=2&&quorum_pct<50)||(pr_mode==2&&quorum_pct<67)?91623: ts_r4_tail4(pr_mode,reject_reasons_ok,scores_recorded,commission_ok,eis_published,signed_qes,91620))));
fn ts_proc_223fz_bid_rejection_v95(
rej_mode:int,
reason_code:int,
notice_days:int,
clause_cited:int,
evidence_attached:int,
commission_voted:int,
eis_published:int,
bidder_notified:int,
signed_qes:int
)->int
ensures result>=91940&&result<=101942
= rej_mode>2||reason_code>10||notice_days>15?91940: (reason_code==0||reason_code>7?91941: ((rej_mode==1&&notice_days>2)||(rej_mode!=1&&notice_days>3)?91942: ts_r4_tail3(rej_mode,clause_cited,evidence_attached,commission_voted,eis_published,bidder_notified,signed_qes,91940)));
fn ts_proc_223fz_bid_security_return_art3_2(
br_mode:int,
return_workdays:int,
unblock_hours:int,
no_forfeit_event:int,
protocol_final:int,
contract_signed_or_cancel:int,
spec_acct_ok:int,
etp_unblocked:int,
signed_qes:int
)->int
ensures result>=91650&&result<=101652
= br_mode>2||return_workdays>60||unblock_hours>120?91650: (no_forfeit_event==0?91651: (return_workdays<1||(br_mode<2&&return_workdays>5)||(br_mode==2&&return_workdays>3)?91652: ((br_mode<2&&unblock_hours>24)||(br_mode==2&&unblock_hours>12)?91653: ts_r4_tail4(br_mode,protocol_final,contract_signed_or_cancel,spec_acct_ok,etp_unblocked,signed_qes,91650))));
fn ts_proc_223fz_bid_withdrawal_art3_2(
bw_mode:int,
hours_to_close:int,
prior_changes:int,
pos_allows:int,
written_notice:int,
auth_sig_ok:int,
no_forfeit_flag:int,
etp_logged:int,
signed_qes:int
)->int
ensures result>=91600&&result<=101602
= bw_mode>2||hours_to_close>720||prior_changes>10?91600: (pos_allows==0?91601: ((bw_mode==0&&hours_to_close<1)||(bw_mode==1&&hours_to_close<2)||(bw_mode==2&&hours_to_close>0)?91602: ((bw_mode!=1&&prior_changes>0)||(bw_mode==1&&prior_changes>3)?91603: ts_r4_tail4(bw_mode,written_notice,auth_sig_ok,no_forfeit_flag,etp_logged,signed_qes,91600))));
fn ts_proc_223fz_closed_art3_5(
cl_mode:int,
notice_days:int,
invite_cnt:int,
basis_verified:int,
spec_etp_ok:int,
no_open_eis_leak:int,
clearance_ok:int,
protocol_closed:int,
signed_qes:int
)->int
ensures result>=91350&&result<=101352
= cl_mode>2||notice_days>60||invite_cnt>20?91350: (basis_verified==0?91351: ((cl_mode==2&&notice_days<7)||(cl_mode!=2&&notice_days<15)?91352: (invite_cnt<2||invite_cnt>10?91353: ts_r4_tail4(cl_mode,spec_etp_ok,no_open_eis_leak,clearance_ok,protocol_closed,signed_qes,91350))));
fn ts_proc_223fz_complaint_fas_art3(
fc_mode:int,
delay_days:int,
grounds_code:int,
standing_ok:int,
suspend_ordered:int,
notice_attached:int,
eis_published:int,
fas_deadline_ok:int,
signed_qes:int
)->int
ensures result>=91410&&result<=101412
= fc_mode>2||delay_days>120||grounds_code>10?91410: (standing_ok==0?91411: ((fc_mode==0&&delay_days>0)||(fc_mode==1&&delay_days>10)||(fc_mode==2&&delay_days>90)?91412: (grounds_code<1||grounds_code>6?91413: ts_r4_tail4(fc_mode,suspend_ordered,notice_attached,eis_published,fas_deadline_ok,signed_qes,91410))));
fn ts_proc_223fz_complaint_fas_v84(
cmp_stage:int,
days_elapsed:int,
claim_points:int,
has_interest:int,
docs_attached:int,
not_duplicate:int,
jurisdiction_ok:int,
no_court_stay:int,
signed_qes:int
)->int
ensures result>=91720&&result<=101722
= cmp_stage>2||days_elapsed>60||claim_points>20?91720: (has_interest==0?91721: ((cmp_stage!=2&&days_elapsed>10)||(cmp_stage==2&&days_elapsed>15)?91722: (claim_points<1||claim_points>10?91723: ts_r4_tail4(cmp_stage,docs_attached,not_duplicate,jurisdiction_ok,no_court_stay,signed_qes,91720))));
fn ts_proc_223fz_contest_sme_art3_4(
ec_mode:int,
bid_days:int,
stages_cnt:int,
sme_only_ok:int,
criteria_ok:int,
etp_accredited:int,
eis_published:int,
final_prot_ok:int,
signed_qes:int
)->int
ensures result>=91390&&result<=101392
= ec_mode>2||bid_days>45||stages_cnt>5?91390: (sme_only_ok==0?91391: ((ec_mode==0&&bid_days<7)||(ec_mode!=0&&bid_days<15)?91392: (std_in_range(stages_cnt,1,3)==0?91393: ts_r4_tail4(ec_mode,criteria_ok,etp_accredited,eis_published,final_prot_ok,signed_qes,91390))));
fn ts_proc_223fz_contract_archive_art4_1(
ar_mode:int,
retain_years:int,
export_hours:int,
index_complete:int,
checksum_valid:int,
qes_preserved:int,
access_ctrl_ok:int,
backup_verified:int,
signed_qes:int
)->int
ensures result>=91630&&result<=101632
= ar_mode>2||retain_years>20||export_hours>240?91630: (index_complete==0?91631: ((ar_mode==0&&(retain_years<3||retain_years>10))||(ar_mode==1&&(retain_years<5||retain_years>15))||(ar_mode==2&&(retain_years<1||retain_years>10))?91632: ((ar_mode==0&&export_hours>72)||(ar_mode==1&&export_hours>120)||(ar_mode==2&&(export_hours<1||export_hours>24))?91633: ts_r4_tail4(ar_mode,checksum_valid,qes_preserved,access_ctrl_ok,backup_verified,signed_qes,91630))));
fn ts_proc_223fz_contract_archive_v121(
ca_mode:int,
retain_yr:int,
miss_docs:int,
eis_closed:int,
bond_released:int,
penalties_settled:int,
warranty_logged:int,
checksum_sealed:int,
signed_qes:int
)->int
ensures result>=92470&&result<=102472
= ca_mode>2||retain_yr>20||miss_docs>10?92470: ((ca_mode==1&&retain_yr<10)||(ca_mode!=1&&retain_yr<5)?92471: (miss_docs>0?92472: ts_r4_tail3(ca_mode,eis_closed,bond_released,penalties_settled,warranty_logged,checksum_sealed,signed_qes,92470)));
fn ts_proc_223fz_contract_archive_v97(
arc_mode:int,
retain_years:int,
audit_age_days:int,
index_complete:int,
sha256_verified:int,
qes_timestamp_ok:int,
access_acl_set:int,
offsite_backup_ok:int,
signed_qes:int
)->int
ensures result>=91990&&result<=101992
= arc_mode>2||retain_years>20||audit_age_days>400?91990: ((arc_mode==1&&retain_years<10)||(arc_mode!=1&&retain_years<5)?91991: ((arc_mode==2&&audit_age_days>180)||(arc_mode!=2&&audit_age_days>365)?91992: ts_r4_tail3(arc_mode,index_complete,sha256_verified,qes_timestamp_ok,access_acl_set,offsite_backup_ok,signed_qes,91990)));
fn ts_proc_223fz_contract_close_v89(
close_mode:int,
eis_days:int,
unpaid_pct:int,
all_acts_signed:int,
payments_reconciled:int,
penalties_settled:int,
security_returned:int,
archive_stored:int,
signed_qes:int
)->int
ensures result>=91830&&result<=101832
= close_mode>2||eis_days>30||unpaid_pct>100?91830: (all_acts_signed==0?91831: ((close_mode!=2&&eis_days>10)||(close_mode==2&&eis_days>15)?91832: ((close_mode==0&&unpaid_pct>0)||(close_mode==1&&unpaid_pct>5)?91833: ts_r4_tail4(close_mode,payments_reconciled,penalties_settled,security_returned,archive_stored,signed_qes,91830))));
fn ts_proc_223fz_contract_penalty_v86(
pen_kind:int,
overdue_days:int,
cap_pct:int,
claim_sent:int,
calc_attached:int,
rate_key_ok:int,
offset_allowed:int,
eis_logged:int,
signed_qes:int
)->int
ensures result>=91770&&result<=101772
= pen_kind>2||overdue_days>365||cap_pct>100?91770: (claim_sent==0?91771: (pen_kind==0&&overdue_days<1?91772: ((pen_kind!=1&&cap_pct>10)||(pen_kind==1&&cap_pct>5)?91773: ts_r4_tail4(pen_kind,calc_attached,rate_key_ok,offset_allowed,eis_logged,signed_qes,91770))));
fn ts_proc_223fz_contract_registry_art4_1(
cr_mode:int,
send_days:int,
items_cnt:int,
origin_country_ok:int,
notice_linked:int,
price_verified:int,
eis_synced:int,
no_overdue_flag:int,
signed_qes:int
)->int
ensures result>=91400&&result<=101402
= cr_mode>2||send_days>30||items_cnt>100?91400: (origin_country_ok==0?91401: ((cr_mode==0&&(send_days<1||send_days>3))||(cr_mode!=0&&(send_days<1||send_days>10))?91402: (items_cnt<1||items_cnt>50?91403: ts_r4_tail4(cr_mode,notice_linked,price_verified,eis_synced,no_overdue_flag,signed_qes,91400))));
fn ts_proc_223fz_contract_registry_v113(
cr_mode:int,
lag_days:int,
docs_cnt:int,
okpd2_matched:int,
supplier_inn_ok:int,
price_matched:int,
no_draft_errors:int,
eis_receipt_ok:int,
signed_qes:int
)->int
ensures result>=92310&&result<=102312
= cr_mode>2||lag_days>60||docs_cnt>50?92310: ((cr_mode==0&&lag_days>3)||(cr_mode!=0&&lag_days>10)?92311: (docs_cnt==0?92312: ts_r4_tail3(cr_mode,okpd2_matched,supplier_inn_ok,price_matched,no_draft_errors,eis_receipt_ok,signed_qes,92310)));
fn ts_proc_223fz_currency_hedge_v104(
fx_mode:int,
hedge_pct:int,
drift_bp:int,
cbr_rate_linked:int,
treasury_ok:int,
bank_hedge_ok:int,
limit_approved:int,
eis_disclosed:int,
signed_qes:int
)->int
ensures result>=92120&&result<=102122
= fx_mode>2||hedge_pct>100||drift_bp>5000?92120: ((fx_mode==2&&hedge_pct<70)||(fx_mode==1&&hedge_pct<50)?92121: (drift_bp>1500||(fx_mode==0&&drift_bp>500)?92122: ts_r4_tail3(fx_mode,cbr_rate_linked,treasury_ok,bank_hedge_ok,limit_approved,eis_disclosed,signed_qes,92120)));
fn ts_proc_223fz_customs_clearance_v104(
cust_mode:int,
doc_pct:int,
hold_days:int,
hs_code_ok:int,
coo_valid:int,
duty_paid:int,
cert_conformity:int,
broker_signed:int,
signed_qes:int
)->int
ensures result>=92130&&result<=102132
= cust_mode>2||doc_pct>100||hold_days>60?92130: ((cust_mode==0&&doc_pct<100)||(cust_mode!=0&&doc_pct<90)?92131: (hold_days>30||(cust_mode==0&&hold_days>14)?92132: ts_r4_tail3(cust_mode,hs_code_ok,coo_valid,duty_paid,cert_conformity,broker_signed,signed_qes,92130)));
fn ts_proc_223fz_cyber_compliance_v106(
kii_mode:int,
patch_pct:int,
audit_days:int,
fstec_cert_ok:int,
fsb_crypto_ok:int,
soc_connected:int,
backup_isolated:int,
ir_plan_ok:int,
signed_qes:int
)->int
ensures result>=92170&&result<=102172
= kii_mode>2||patch_pct>100||audit_days>365?92170: ((kii_mode==2&&patch_pct<100)||(kii_mode!=2&&patch_pct<95)?92171: (audit_days>180||(kii_mode==2&&audit_days>90)?92172: ts_r4_tail3(kii_mode,fstec_cert_ok,fsb_crypto_ok,soc_connected,backup_isolated,ir_plan_ok,signed_qes,92170)));
fn ts_proc_223fz_cyber_compliance_v123(
cy_mode:int,
vuln_cnt:int,
patch_days:int,
fstec_cert_ok:int,
fsb_crypto_ok:int,
data_local_ru:int,
soc_monitoring:int,
incident_sla_ok:int,
signed_qes:int
)->int
ensures result>=92510&&result<=102512
= cy_mode>2||vuln_cnt>50||patch_days>90?92510: (vuln_cnt>0?92511: ((cy_mode==2&&patch_days>7)||(cy_mode==1&&patch_days>14)||(cy_mode==0&&patch_days>30)?92512: ts_r4_tail3(cy_mode,fstec_cert_ok,fsb_crypto_ok,data_local_ru,soc_monitoring,incident_sla_ok,signed_qes,92510)));
fn ts_proc_223fz_data_privacy_v106(
pd_mode:int,
enc_pct:int,
ret_months:int,
ru_localized:int,
rkn_notified:int,
consent_signed:int,
dpo_appointed:int,
access_logged:int,
signed_qes:int
)->int
ensures result>=92160&&result<=102162
= pd_mode>2||enc_pct>100||ret_months>120?92160: ((pd_mode!=0&&enc_pct<100)||(pd_mode==0&&enc_pct<90)?92161: (ret_months==0||(pd_mode==1&&ret_months>36)?92162: ts_r4_tail3(pd_mode,ru_localized,rkn_notified,consent_signed,dpo_appointed,access_logged,signed_qes,92160)));
fn ts_proc_223fz_dispute_settlement_v103(
disp_mode:int,
evidence_pct:int,
resp_days:int,
legal_signed:int,
notice_sent:int,
quantum_verified:int,
board_approved:int,
eis_recorded:int,
signed_qes:int
)->int
ensures result>=92110&&result<=102112
= disp_mode>2||evidence_pct>100||resp_days>90?92110: ((disp_mode==2&&evidence_pct<95)||(disp_mode!=2&&evidence_pct<80)?92111: (resp_days>30||(disp_mode==0&&resp_days>15)?92112: ts_r4_tail3(disp_mode,legal_signed,notice_sent,quantum_verified,board_approved,eis_recorded,signed_qes,92110)));
fn ts_proc_223fz_eis_report_v94(
rep_mode:int,
report_day:int,
amend_count:int,
registry_synced:int,
totals_reconciled:int,
sme_split_ok:int,
nat_regime_ok:int,
eis_accepted:int,
signed_qes:int
)->int
ensures result>=91930&&result<=101932
= rep_mode>2||report_day>31||amend_count>10?91930: ((rep_mode!=2&&report_day>10)||(rep_mode==2&&report_day>20)?91931: (amend_count>3?91932: ts_r4_tail3(rep_mode,registry_synced,totals_reconciled,sme_split_ok,nat_regime_ok,eis_accepted,signed_qes,91930)));
fn ts_proc_223fz_electronic_acceptance_v102(
acc_mode:int,
match_pct:int,
delay_days:int,
spec_ok:int,
qty_ok:int,
serial_ok:int,
marking_ok:int,
eis_upd_sent:int,
signed_qes:int
)->int
ensures result>=92090&&result<=102092
= acc_mode>2||match_pct>100||delay_days>60?92090: ((acc_mode==1&&match_pct<100)||(acc_mode!=1&&match_pct<95)?92091: (delay_days>20||(acc_mode==2&&delay_days>10)?92092: ts_r4_tail3(acc_mode,spec_ok,qty_ok,serial_ok,marking_ok,eis_upd_sent,signed_qes,92090)));
fn ts_proc_223fz_electronic_act_v120(
ea_mode:int,
match_bp:int,
delay_days:int,
schema_xsd_ok:int,
vat_code_ok:int,
okpd2_matched:int,
counterparty_qes:int,
customer_qes:int,
archive_locked:int
)->int
ensures result>=92450&&result<=102452
= ea_mode>2||match_bp>10000||delay_days>60?92450: (match_bp<9950?92451: ((ea_mode==2&&delay_days>10)||(ea_mode!=2&&delay_days>20)?92452: ts_r4_tail3(ea_mode,schema_xsd_ok,vat_code_ok,okpd2_matched,counterparty_qes,customer_qes,archive_locked,92450)));
fn ts_proc_223fz_electronic_invoice_eis(
ei_mode:int,
submit_days:int,
review_days:int,
contract_linked:int,
vat_code_ok:int,
sum_matches_ok:int,
docs_attached:int,
eis_accepted:int,
signed_qes:int
)->int
ensures result>=91610&&result<=101612
= ei_mode>2||submit_days>60||review_days>60?91610: (contract_linked==0?91611: ((ei_mode==0&&(submit_days<1||submit_days>5))||(ei_mode==1&&(submit_days<1||submit_days>10))||(ei_mode==2&&(submit_days<1||submit_days>7))?91612: ((ei_mode==1&&(review_days<1||review_days>15))||(ei_mode!=1&&(review_days<1||review_days>10))?91613: ts_r4_tail4(ei_mode,vat_code_ok,sum_matches_ok,docs_attached,eis_accepted,signed_qes,91610))));
fn ts_proc_223fz_electronic_invoice_v97(
inv_mode:int,
issue_days:int,
vat_rate_code:int,
xml_schema_ok:int,
edo_roaming_ok:int,
po_matched:int,
marking_codes_ok:int,
buyer_accepted:int,
signed_qes:int
)->int
ensures result>=91980&&result<=101982
= inv_mode>2||issue_days>30||vat_rate_code>5?91980: ((inv_mode!=2&&issue_days>5)||(inv_mode==2&&issue_days>10)?91981: (vat_rate_code==5?91982: ts_r4_tail3(inv_mode,xml_schema_ok,edo_roaming_ok,po_matched,marking_codes_ok,buyer_accepted,signed_qes,91980)));
fn ts_proc_223fz_electronic_operator_art3_3(
ep_mode:int,
avail_pct:int,
resp_sec:int,
ep_accredited:int,
gis_ekp_ok:int,
bid_encrypted:int,
time_sync_ok:int,
audit_log_ok:int,
signed_qes:int
)->int
ensures result>=91510&&result<=101512
= ep_mode>2||avail_pct>120||resp_sec>120?91510: (ep_accredited==0?91511: (avail_pct<99||avail_pct>100?91512: ((ep_mode<2&&resp_sec>10)||(ep_mode==2&&resp_sec>30)?91513: ts_r4_tail4(ep_mode,gis_ekp_ok,bid_encrypted,time_sync_ok,audit_log_ok,signed_qes,91510))));
fn ts_proc_223fz_energy_contract_v99(
esc_mode:int,
savings_pct:int,
payback_years:int,
baseline_audited:int,
metering_installed:int,
tariff_indexed:int,
share_split_set:int,
eis_registered:int,
signed_qes:int
)->int
ensures result>=92020&&result<=102022
= esc_mode>2||savings_pct>80||payback_years>15?92020: ((esc_mode==0&&savings_pct<25)||(esc_mode!=0&&savings_pct<15)?92021: ((esc_mode==0&&payback_years>7)||(esc_mode!=0&&payback_years>10)?92022: ts_r4_tail3(esc_mode,baseline_audited,metering_installed,tariff_indexed,share_split_set,eis_registered,signed_qes,92020)));
fn ts_proc_223fz_energy_service_v118(
es_mode:int,
savings_bp:int,
payback_mo:int,
baseline_audited:int,
metering_calibrated:int,
weather_normalized:int,
savings_insured:int,
eis_report_ok:int,
signed_qes:int
)->int
ensures result>=92400&&result<=102402
= es_mode>2||savings_bp>8000||payback_mo>180?92400: ((es_mode==0&&savings_bp<2000)||(es_mode==1&&savings_bp<1000)||(es_mode==2&&savings_bp<500)?92401: (payback_mo==0||payback_mo>120?92402: ts_r4_tail3(es_mode,baseline_audited,metering_calibrated,weather_normalized,savings_insured,eis_report_ok,signed_qes,92400)));
fn ts_proc_223fz_esg_compliance_v108(
esg_mode:int,
esg_score:int,
emission_idx:int,
eco_cert_ok:int,
labor_safe_ok:int,
anti_bribe_ok:int,
waste_plan_ok:int,
report_verified:int,
signed_qes:int
)->int
ensures result>=92200&&result<=102202
= esg_mode>2||esg_score>100||emission_idx>200?92200: ((esg_mode==1&&esg_score<85)||(esg_mode!=1&&esg_score<70)?92201: (emission_idx>110||(esg_mode==1&&emission_idx>85)?92202: ts_r4_tail3(esg_mode,eco_cert_ok,labor_safe_ok,anti_bribe_ok,waste_plan_ok,report_verified,signed_qes,92200)));
fn ts_proc_223fz_esg_scoring_v123(
esg_mode:int,
esg_score:int,
co2_delta_bp:int,
iso14001_valid:int,
recycling_plan_ok:int,
labor_rights_ok:int,
local_content_ok:int,
audit_verified:int,
signed_qes:int
)->int
ensures result>=92500&&result<=102502
= esg_mode>2||esg_score>100||co2_delta_bp>10000?92500: ((esg_mode==1&&esg_score<70)||(esg_mode!=1&&esg_score<60)?92501: (esg_mode!=2&&co2_delta_bp<1000?92502: ts_r4_tail3(esg_mode,iso14001_valid,recycling_plan_ok,labor_rights_ok,local_content_ok,audit_verified,signed_qes,92500)));
fn ts_proc_223fz_eval_criteria_v87(
eval_mode:int,
price_weight:int,
nonprice_weight:int,
formula_disclosed:int,
thresholds_clear:int,
no_subjective_cap:int,
evidence_list_ok:int,
eis_doc_published:int,
signed_qes:int
)->int
ensures result>=91790&&result<=101792
= eval_mode>2||price_weight>100||nonprice_weight>100?91790: (formula_disclosed==0?91791: ((eval_mode==0&&(price_weight<60||price_weight>90))||(eval_mode==1&&(price_weight<30||price_weight>59))||(eval_mode==2&&(price_weight<10||price_weight>29))?91792: (price_weight+nonprice_weight!=100?91793: ts_r4_tail4(eval_mode,thresholds_clear,no_subjective_cap,evidence_list_ok,eis_doc_published,signed_qes,91790))));
fn ts_proc_223fz_force_majeure_v125(
fm_mode:int,
notice_days:int,
ext_days:int,
tpp_cert_valid:int,
causal_link_proven:int,
mitigation_logged:int,
no_prior_default:int,
addendum_drafted:int,
signed_qes:int
)->int
ensures result>=92540&&result<=102542
= fm_mode>2||notice_days>60||ext_days>365?92540: (notice_days>10?92541: ((fm_mode==0&&ext_days>180)||(fm_mode==1&&ext_days>240)||(fm_mode==2&&ext_days>120)?92542: ts_r4_tail3(fm_mode,tpp_cert_valid,causal_link_proven,mitigation_logged,no_prior_default,addendum_drafted,signed_qes,92540)));
fn ts_proc_223fz_framework_contract_art3(
fw_mode:int,
term_months:int,
calloff_days:int,
max_price_fixed:int,
unit_prices_fixed:int,
order_form_ok:int,
eis_published:int,
volume_cap_ok:int,
signed_qes:int
)->int
ensures result>=91560&&result<=101562
= fw_mode>2||term_months>120||calloff_days>30?91560: (max_price_fixed==0?91561: (term_months<1||(fw_mode==0&&term_months>36)||(fw_mode==1&&term_months>60)||(fw_mode==2&&term_months>48)?91562: ((fw_mode!=1&&calloff_days>5)||(fw_mode==1&&calloff_days>10)?91563: ts_r4_tail4(fw_mode,unit_prices_fixed,order_form_ok,eis_published,volume_cap_ok,signed_qes,91560))));
fn ts_proc_223fz_framework_order_v118(
fo_mode:int,
util_bp:int,
lead_days:int,
term_active:int,
unit_price_locked:int,
cap_not_exceeded:int,
rotation_fair:int,
eis_logged:int,
signed_qes:int
)->int
ensures result>=92410&&result<=102412
= fo_mode>2||util_bp>12000||lead_days>90?92410: (util_bp>10000?92411: ((fo_mode==2&&lead_days>30)||(fo_mode!=2&&lead_days>15)?92412: ts_r4_tail3(fo_mode,term_active,unit_price_locked,cap_not_exceeded,rotation_fair,eis_logged,signed_qes,92410)));
fn ts_proc_223fz_import_quota_v117(
iq_mode:int,
dom_bp:int,
min_bp:int,
gisp_registry_ok:int,
eaeu_origin_ok:int,
okpd2_mapped:int,
annual_report_ready:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=92390&&result<=102392
= iq_mode>2||dom_bp>10000||min_bp>10000?92390: (min_bp==0?92392: (dom_bp<min_bp?92391: ts_r4_tail3(iq_mode,gisp_registry_ok,eaeu_origin_ok,okpd2_mapped,annual_report_ready,eis_published,signed_qes,92390)));
fn ts_proc_223fz_indep_guarantee_art3_4(
ig_mode:int,
extra_days:int,
amt_pct:int,
bank_approved:int,
in_registry:int,
irrevocable:int,
no_unlawful_cond:int,
payout_10wd:int,
signed_qes:int
)->int
ensures result>=91460&&result<=101462
= ig_mode>2||extra_days>90||amt_pct>50?91460: (bank_approved==0?91461: (extra_days<30?91462: ((ig_mode==0&&amt_pct>5)||(ig_mode==1&&amt_pct>30)||(ig_mode==2&&amt_pct>10)?91463: ts_r4_tail4(ig_mode,in_registry,irrevocable,no_unlawful_cond,payout_10wd,signed_qes,91460))));
fn ts_proc_223fz_insurance_bond_v111(
ib_mode:int,
cover_bp:int,
deductible_bp:int,
insurer_licensed:int,
policy_active:int,
beneficiary_customer:int,
premium_paid:int,
eis_attached:int,
signed_qes:int
)->int
ensures result>=92260&&result<=102262
= ib_mode>2||cover_bp>15000||deductible_bp>1000?92260: ((ib_mode==0&&cover_bp<10000)||(ib_mode==1&&cover_bp<5000)||(ib_mode==2&&cover_bp<11000)?92261: ((ib_mode==2&&deductible_bp>100)||(ib_mode!=2&&deductible_bp>300)?92262: ts_r4_tail3(ib_mode,insurer_licensed,policy_active,beneficiary_customer,premium_paid,eis_attached,signed_qes,92260)));
fn ts_proc_223fz_ip_licensing_v105(
ip_mode:int,
loc_pct:int,
term_months:int,
registry_listed:int,
author_chain_ok:int,
escrow_source_ok:int,
no_encumbrance:int,
rospatent_ok:int,
signed_qes:int
)->int
ensures result>=92140&&result<=102142
= ip_mode>2||loc_pct>100||term_months>120?92140: ((ip_mode==0&&loc_pct<85)||(ip_mode!=0&&loc_pct<70)?92141: (term_months==0||(ip_mode==2&&term_months>36)?92142: ts_r4_tail3(ip_mode,registry_listed,author_chain_ok,escrow_source_ok,no_encumbrance,rospatent_ok,signed_qes,92140)));
fn ts_proc_223fz_ip_licensing_v124(
ip_mode:int,
term_mo:int,
royalty_bp:int,
exclusive_or_perpetual:int,
source_escrow_ok:int,
third_party_cleared:int,
rospatent_filed:int,
indemnity_capped:int,
signed_qes:int
)->int
ensures result>=92520&&result<=102522
= ip_mode>2||term_mo>180||royalty_bp>5000?92520: (term_mo<12?92521: ((ip_mode==1&&royalty_bp>0)||(ip_mode!=1&&royalty_bp>2000)?92522: ts_r4_tail3(ip_mode,exclusive_or_perpetual,source_escrow_ok,third_party_cleared,rospatent_filed,indemnity_capped,signed_qes,92520)));
fn ts_proc_223fz_joint_procurement_art3(
jp_mode:int,
members_cnt:int,
lead_days:int,
agreement_signed:int,
roles_defined:int,
nmck_allocated:int,
common_object:int,
eis_linked:int,
signed_qes:int
)->int
ensures result>=91550&&result<=101552
= jp_mode>2||members_cnt>60||lead_days>60?91550: (agreement_signed==0?91551: ((jp_mode<2&&(members_cnt<2||members_cnt>50))||(jp_mode==2&&(members_cnt<2||members_cnt>30))?91552: ((jp_mode==0&&lead_days<15)||(jp_mode==1&&lead_days<7)||(jp_mode==2&&lead_days<10)?91553: ts_r4_tail4(jp_mode,roles_defined,nmck_allocated,common_object,eis_linked,signed_qes,91550))));
fn ts_proc_223fz_lifecycle_contract_v100(
lcc_mode:int,
span_years:int,
om_share_pct:int,
tco_calculated:int,
sla_defined:int,
spares_plan_ok:int,
decommission_clause:int,
eis_registered:int,
signed_qes:int
)->int
ensures result>=92040&&result<=102042
= lcc_mode>2||span_years>30||om_share_pct>80?92040: ((lcc_mode==0&&(span_years<3||span_years>15))||(lcc_mode==1&&(span_years<5||span_years>25))||(lcc_mode==2&&(span_years<3||span_years>10))?92041: ((lcc_mode==0&&om_share_pct>50)||(lcc_mode==1&&om_share_pct>45)||(lcc_mode==2&&om_share_pct>60)?92042: ts_r4_tail3(lcc_mode,tco_calculated,sla_defined,spares_plan_ok,decommission_clause,eis_registered,signed_qes,92040)));
fn ts_proc_223fz_lifecycle_cost_v119(
lcc_mode:int,
opex_ratio_bp:int,
horizon_yr:int,
capex_verified:int,
energy_cost_incl:int,
maint_cost_incl:int,
disposal_cost_incl:int,
discount_rate_ok:int,
signed_qes:int
)->int
ensures result>=92420&&result<=102422
= lcc_mode>2||opex_ratio_bp>10000||horizon_yr>50?92420: ((lcc_mode==0&&(horizon_yr<3||horizon_yr>15))||(lcc_mode==1&&(horizon_yr<10||horizon_yr>40))||(lcc_mode==2&&(horizon_yr<2||horizon_yr>10))?92421: (opex_ratio_bp>8500?92422: ts_r4_tail3(lcc_mode,capex_verified,energy_cost_incl,maint_cost_incl,disposal_cost_incl,discount_rate_ok,signed_qes,92420)));
fn ts_proc_223fz_logistics_penalty_v110(
lp_mode:int,
delay_hrs:int,
penalty_bp:int,
waybill_ok:int,
sla_notice_sent:int,
carrier_fault_logged:int,
demurrage_capped:int,
eis_updated:int,
signed_qes:int
)->int
ensures result>=92240&&result<=102242
= lp_mode>2||delay_hrs>720||penalty_bp>1500?92240: ((lp_mode==2&&delay_hrs>24)||(lp_mode==1&&delay_hrs>48)||(lp_mode==0&&delay_hrs>168)?92241: (delay_hrs>12&&penalty_bp<100?92242: ts_r4_tail3(lp_mode,waybill_ok,sla_notice_sent,carrier_fault_logged,demurrage_capped,eis_updated,signed_qes,92240)));
fn ts_proc_223fz_lot_cancel_v95(
can_mode:int,
days_before_close:int,
publish_hours:int,
board_or_head_order:int,
reason_documented:int,
eis_updated:int,
etp_halted:int,
security_released:int,
signed_qes:int
)->int
ensures result>=91950&&result<=101952
= can_mode>2||days_before_close>30||publish_hours>72?91950: ((can_mode!=1&&days_before_close<1)?91951: ((can_mode==1&&publish_hours>48)||(can_mode!=1&&publish_hours>24)?91952: ts_r4_tail3(can_mode,board_or_head_order,reason_documented,eis_updated,etp_halted,security_released,signed_qes,91950)));
fn ts_proc_223fz_lot_guarantee_v93(
sec_mode:int,
sec_pct:int,
refund_days:int,
amount_blocked:int,
bank_eligible:int,
eis_linked:int,
no_forfeit_event:int,
released_on_time:int,
signed_qes:int
)->int
ensures result>=91900&&result<=101902
= sec_mode>2||sec_pct>10||refund_days>30?91900: ((sec_mode==2&&sec_pct>2)||(sec_mode!=2&&sec_pct>5)?91901: ((sec_mode==0&&refund_days>5)||(sec_mode==1&&refund_days>7)||(sec_mode==2&&refund_days>3)?91902: ts_r4_tail3(sec_mode,amount_blocked,bank_eligible,eis_linked,no_forfeit_event,released_on_time,signed_qes,91900)));
fn ts_proc_223fz_lot_splitting_v114(
ls_mode:int,
split_cnt:int,
agg_nmc_k:int,
okpd2_distinct_ok:int,
timing_gap_ok:int,
tech_separation_ok:int,
competition_preserved:int,
legal_memo_ok:int,
signed_qes:int
)->int
ensures result>=92330&&result<=102332
= ls_mode>2||split_cnt>30||agg_nmc_k>500000?92330: ((ls_mode==0&&split_cnt>1)||(ls_mode==1&&split_cnt>5)||(ls_mode==2&&split_cnt>10)?92331: ((ls_mode==0&&agg_nmc_k>10000)||(ls_mode!=0&&agg_nmc_k>100000)?92332: ts_r4_tail3(ls_mode,okpd2_distinct_ok,timing_gap_ok,tech_separation_ok,competition_preserved,legal_memo_ok,signed_qes,92330)));
fn ts_proc_223fz_lot_splitting_v88(
lot_kind:int,
repeat_cnt:int,
window_days:int,
okpd2_distinct:int,
tech_independent:int,
budget_separate:int,
no_same_winner:int,
fas_risk_cleared:int,
signed_qes:int
)->int
ensures result>=91810&&result<=101812
= lot_kind>2||repeat_cnt>20||window_days>365?91810: (okpd2_distinct==0?91811: ((lot_kind==0&&repeat_cnt>2)||(lot_kind==1&&repeat_cnt>4)||(lot_kind==2&&repeat_cnt>6)?91812: (window_days<30?91813: ts_r4_tail4(lot_kind,tech_independent,budget_separate,no_same_winner,fas_risk_cleared,signed_qes,91810))));
fn ts_proc_223fz_master_compliance_v100(
gate_mode:int,
score_pct:int,
open_findings:int,
legal_ok:int,
finance_ok:int,
security_ok:int,
eis_sync_ok:int,
archive_ready:int,
signed_qes:int
)->int
ensures result>=92050&&result<=102052
= gate_mode>2||score_pct>100||open_findings>20?92050: ((gate_mode==2&&score_pct<95)||(gate_mode!=2&&score_pct<85)?92051: (open_findings>0?92052: ts_r4_tail3(gate_mode,legal_ok,finance_ok,security_ok,eis_sync_ok,archive_ready,signed_qes,92050)));
fn ts_proc_223fz_national_regime_pp1875(
nr_mode:int,
share_pct:int,
reg_months:int,
okpd2_checked:int,
gisp_reg_ok:int,
eaeu_cert_ok:int,
price_pref_applied:int,
no_exception_misuse:int,
signed_qes:int
)->int
ensures result>=91490&&result<=101492
= nr_mode>2||share_pct>120||reg_months>60?91490: (okpd2_checked==0?91491: ((nr_mode==0&&share_pct!=100)||(nr_mode==1&&(share_pct<50||share_pct>100))||(nr_mode==2&&(share_pct<1||share_pct>100))?91492: (reg_months<1?91493: ts_r4_tail4(nr_mode,gisp_reg_ok,eaeu_cert_ok,price_pref_applied,no_exception_misuse,signed_qes,91490))));
fn ts_proc_223fz_national_regime_v90(
nr_mode:int,
dom_share_pct:int,
cert_age_days:int,
gisp_listed:int,
st1_valid:int,
eaes_origin:int,
no_substitution:int,
eis_flagged:int,
signed_qes:int
)->int
ensures result>=91840&&result<=101842
= nr_mode>2||dom_share_pct>100||cert_age_days>365?91840: (gisp_listed==0?91841: ((nr_mode==0&&dom_share_pct<15)||(nr_mode==1&&dom_share_pct<50)||(nr_mode==2&&dom_share_pct<100)?91842: (nr_mode==2&&cert_age_days>180?91843: ts_r4_tail4(nr_mode,st1_valid,eaes_origin,no_substitution,eis_flagged,signed_qes,91840))));
fn ts_proc_223fz_offset_contract_v99(
off_mode:int,
invest_mln:int,
term_years:int,
min_invest_met:int,
domestic_origin_ok:int,
facility_milestone_set:int,
penalty_clause_ok:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=92030&&result<=102032
= off_mode>2||invest_mln>5000||term_years>15?92030: ((off_mode==0&&invest_mln<100)||(off_mode==1&&invest_mln<50)||(off_mode==2&&invest_mln<30)?92031: (term_years<3||term_years>10?92032: ts_r4_tail3(off_mode,min_invest_met,domestic_origin_ok,facility_milestone_set,penalty_clause_ok,eis_published,signed_qes,92030)));
fn ts_proc_223fz_performance_bond_v115(
pb_mode:int,
bond_bp:int,
buffer_days:int,
issuer_approved:int,
no_condition_clauses:int,
eis_registry_ok:int,
beneficiary_exact:int,
release_rule_ok:int,
signed_qes:int
)->int
ensures result>=92350&&result<=102352
= pb_mode>2||bond_bp>10000||buffer_days>180?92350: ((pb_mode==2&&bond_bp<1500)||(pb_mode!=2&&bond_bp<500)?92351: ((pb_mode==0&&buffer_days<15)||(pb_mode!=0&&buffer_days<30)?92352: ts_r4_tail3(pb_mode,issuer_approved,no_condition_clauses,eis_registry_ok,beneficiary_exact,release_rule_ok,signed_qes,92350)));
fn ts_proc_223fz_position_audit_v82(
pa_mode:int,
publish_days:int,
amend_cnt:int,
law_compliant:int,
owner_approved:int,
no_restrict_clauses:int,
single_sup_list_ok:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91690&&result<=101692
= pa_mode>2||publish_days>60||amend_cnt>50?91690: (law_compliant==0?91691: (publish_days<1||(pa_mode==0&&publish_days>15)||(pa_mode==1&&publish_days>10)||(pa_mode==2&&publish_days>5)?91692: ((pa_mode==0&&amend_cnt>12)||(pa_mode==1&&amend_cnt>4)||(pa_mode==2&&(amend_cnt<1||amend_cnt>6))?91693: ts_r4_tail4(pa_mode,owner_approved,no_restrict_clauses,single_sup_list_ok,eis_published,signed_qes,91690))));
fn ts_proc_223fz_post_award_audit_v101(
audit_mode:int,
doc_cov_pct:int,
crit_issues:int,
acts_matched:int,
payment_matched:int,
edo_verified:int,
eis_closed:int,
claims_clear:int,
signed_qes:int
)->int
ensures result>=92070&&result<=102072
= audit_mode>2||doc_cov_pct>100||crit_issues>15?92070: ((audit_mode==2&&doc_cov_pct<98)||(audit_mode!=2&&doc_cov_pct<90)?92071: (crit_issues>0?92072: ts_r4_tail3(audit_mode,acts_matched,payment_matched,edo_verified,eis_closed,claims_clear,signed_qes,92070)));
fn ts_proc_223fz_prequalification_art3_2(
pq_mode:int,
min_years:int,
eval_days:int,
pos_allows:int,
criteria_obj:int,
equal_access_ok:int,
docs_verified:int,
eis_protocol_ok:int,
signed_qes:int
)->int
ensures result>=91580&&result<=101582
= pq_mode>2||min_years>30||eval_days>60?91580: (pos_allows==0?91581: ((pq_mode==0&&(min_years<1||min_years>5))||(pq_mode==1&&(min_years<2||min_years>10))||(pq_mode==2&&(min_years<3||min_years>15))?91582: ((pq_mode==0&&(eval_days<5||eval_days>15))||(pq_mode==1&&(eval_days<7||eval_days>20))||(pq_mode==2&&(eval_days<10||eval_days>30))?91583: ts_r4_tail4(pq_mode,criteria_obj,equal_access_ok,docs_verified,eis_protocol_ok,signed_qes,91580))));
fn ts_proc_223fz_price_benchmark_v122(
pb_mode:int,
cv_bp:int,
quote_cnt:int,
sources_public:int,
dates_within_6mo:int,
vat_normalized:int,
terms_aligned:int,
outliers_trimmed:int,
signed_qes:int
)->int
ensures result>=92490&&result<=102492
= pb_mode>2||cv_bp>10000||quote_cnt>30?92490: (cv_bp>3300?92491: (pb_mode==0&&quote_cnt<3?92492: ts_r4_tail3(pb_mode,sources_public,dates_within_6mo,vat_normalized,terms_aligned,outliers_trimmed,signed_qes,92490)));
fn ts_proc_223fz_price_formula_v109(
pf_mode:int,
delta_bp:int,
window_days:int,
formula_in_contract:int,
cap_respected:int,
index_official:int,
finance_signed:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=92230&&result<=102232
= pf_mode>2||delta_bp>5000||window_days>365?92230: ((pf_mode==2&&delta_bp>1000)||(pf_mode!=2&&delta_bp>2000)?92231: (window_days<30||(pf_mode==0&&window_days<90)?92232: ts_r4_tail3(pf_mode,formula_in_contract,cap_respected,index_official,finance_signed,eis_published,signed_qes,92230)));
fn ts_proc_223fz_price_indexation_v96(
idx_mode:int,
index_pct:int,
elapsed_months:int,
clause_in_contract:int,
official_source_cited:int,
budget_covered:int,
addendum_drafted:int,
eis_logged:int,
signed_qes:int
)->int
ensures result>=91960&&result<=101962
= idx_mode>2||index_pct>40||elapsed_months>60?91960: ((idx_mode==0&&index_pct>10)||(idx_mode==1&&index_pct>20)||(idx_mode==2&&index_pct>15)?91961: ((idx_mode==0&&elapsed_months<12)||(idx_mode!=0&&elapsed_months<6)?91962: ts_r4_tail3(idx_mode,clause_in_contract,official_source_cited,budget_covered,addendum_drafted,eis_logged,signed_qes,91960)));
fn ts_proc_223fz_price_rationale_v83(
pr_mode:int,
quotes_cnt:int,
spread_pct:int,
nmcd_positive:int,
sources_comparable:int,
no_affiliated_src:int,
vat_consistent:int,
eis_doc_attached:int,
signed_qes:int
)->int
ensures result>=91710&&result<=101712
= pr_mode>2||quotes_cnt>20||spread_pct>100?91710: (nmcd_positive==0?91711: ((pr_mode==0&&quotes_cnt<3)||(pr_mode!=0&&quotes_cnt<1)?91712: ((pr_mode==0&&spread_pct>33)||(pr_mode==1&&spread_pct>5)||(pr_mode==2&&spread_pct>20)?91713: ts_r4_tail4(pr_mode,sources_comparable,no_affiliated_src,vat_consistent,eis_doc_attached,signed_qes,91710))));
fn ts_proc_223fz_price_reduction_v112(
pr_mode:int,
drop_bp:int,
rounds_cnt:int,
scope_unchanged:int,
equal_notice:int,
protocol_published:int,
antidumping_checked:int,
eis_updated:int,
signed_qes:int
)->int
ensures result>=92290&&result<=102292
= pr_mode>2||drop_bp>8000||rounds_cnt>10?92290: ((pr_mode==2&&drop_bp>3000)||(pr_mode!=2&&drop_bp>5000)?92291: ((pr_mode!=2&&rounds_cnt==0)||(pr_mode==2&&rounds_cnt>1)?92292: ts_r4_tail3(pr_mode,scope_unchanged,equal_notice,protocol_published,antidumping_checked,eis_updated,signed_qes,92290)));
fn ts_proc_223fz_quality_lab_v110(
ql_mode:int,
sample_cnt:int,
defect_bp:int,
accreditation_valid:int,
protocol_attached:int,
chain_custody_ok:int,
calibration_ok:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=92250&&result<=102252
= ql_mode>2||sample_cnt>200||defect_bp>2000?92250: ((ql_mode==2&&sample_cnt<10)||(ql_mode!=2&&sample_cnt<3)?92251: ((ql_mode==0&&defect_bp>200)||(ql_mode==1&&defect_bp>100)||(ql_mode==2&&defect_bp>50)?92252: ts_r4_tail3(ql_mode,accreditation_valid,protocol_attached,chain_custody_ok,calibration_ok,eis_published,signed_qes,92250)));
fn ts_proc_223fz_rebidding_step_art3_2(
rb_mode:int,
rounds_cnt:int,
round_hours:int,
pos_allows:int,
equal_access_ok:int,
no_price_raise:int,
protocol_timely:int,
eis_notified:int,
signed_qes:int
)->int
ensures result>=91570&&result<=101572
= rb_mode>2||rounds_cnt>10||round_hours>120?91570: (pos_allows==0?91571: ((rb_mode<2&&rounds_cnt!=1)||(rb_mode==2&&(rounds_cnt<2||rounds_cnt>5))?91572: ((rb_mode==0&&(round_hours<24||round_hours>72))||(rb_mode==1&&(round_hours<12||round_hours>48))||(rb_mode==2&&(round_hours<4||round_hours>24))?91573: ts_r4_tail4(rb_mode,equal_access_ok,no_price_raise,protocol_timely,eis_notified,signed_qes,91570))));
fn ts_proc_223fz_rebidding_v92(
reb_mode:int,
round_no:int,
notice_hours:int,
allowed_by_reg:int,
equal_access:int,
price_improved:int,
no_spec_downgrade:int,
protocol_logged:int,
signed_qes:int
)->int
ensures result>=91890&&result<=101892
=reb_mode>2||round_no>5||notice_hours>168?91890:
(allowed_by_reg==0?91891:
((reb_mode==0&&round_no>1)||(reb_mode==1&&round_no>2)||(reb_mode==2&&round_no>3)?91892:
((reb_mode==2&&notice_hours<12)||(reb_mode!=2&&notice_hours<24)?91893:
(equal_access==0?91894:
(price_improved==0||no_spec_downgrade==0?91895:
(protocol_logged==0?91896:
(signed_qes==0?91897:
ts_r4_ok(reb_mode,101890))))))));
fn ts_proc_223fz_rnp_exclusion_v83(
rx_mode:int,
months_in_rnp:int,
remove_days:int,
entry_found:int,
decision_in_force:int,
no_new_violation:int,
archive_logged:int,
eis_updated:int,
signed_qes:int
)->int
ensures result>=91700&&result<=101702
= rx_mode>2||months_in_rnp>60||remove_days>30?91700: (entry_found==0?91701: ((rx_mode==0&&months_in_rnp<24)||(rx_mode!=0&&months_in_rnp>24)?91702: (remove_days<1||(rx_mode==1&&remove_days>5)||(rx_mode!=1&&remove_days>3)?91703: ts_r4_tail4(rx_mode,decision_in_force,no_new_violation,archive_logged,eis_updated,signed_qes,91700))));
fn ts_proc_223fz_single_source_v87(
ss_reason:int,
nmcd_mln:int,
notice_days:int,
clause_in_reg:int,
price_justified:int,
no_splitting:int,
sme_checked:int,
eis_notice_ok:int,
signed_qes:int
)->int
ensures result>=91780&&result<=101782
= ss_reason>2||nmcd_mln>500||notice_days>30?91780: (clause_in_reg==0?91781: (nmcd_mln<1||(ss_reason==1&&nmcd_mln>100)?91782: (ss_reason!=1&&notice_days<5?91783: ts_r4_tail4(ss_reason,price_justified,no_splitting,sme_checked,eis_notice_ok,signed_qes,91780))));
fn ts_proc_223fz_single_supplier_art3_6(
ss_mode:int,
amount_k:int,
eis_delay_days:int,
pos_allows:int,
grounds_verified:int,
price_justified:int,
no_split_violation:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91440&&result<=101442
= ss_mode>2||amount_k>1000||eis_delay_days>30?91440: (pos_allows==0?91441: ((ss_mode<2&&amount_k>500)||(ss_mode==2&&amount_k>100)?91442: ((ss_mode<2&&eis_delay_days>3)||(ss_mode==2&&eis_delay_days>10)?91443: ts_r4_tail4(ss_mode,grounds_verified,price_justified,no_split_violation,eis_published,signed_qes,91440))));
fn ts_proc_223fz_sla_penalties_v105(
sla_mode:int,
avail_bp:int,
breach_cnt:int,
telemetry_ok:int,
rca_delivered:int,
credit_calc_ok:int,
notice_sent:int,
eis_logged:int,
signed_qes:int
)->int
ensures result>=92150&&result<=102152
= sla_mode>2||avail_bp>10000||breach_cnt>50?92150: ((sla_mode==1&&avail_bp<9990)||(sla_mode!=1&&avail_bp<9900)?92151: (breach_cnt>10||(sla_mode==1&&breach_cnt>2)?92152: ts_r4_tail3(sla_mode,telemetry_ok,rca_delivered,credit_calc_ok,notice_sent,eis_logged,signed_qes,92150)));
fn ts_proc_223fz_sme_payment_term_art3_4(
sp_mode:int,
pay_workdays:int,
late_days:int,
sme_registry_ok:int,
acceptance_signed:int,
bank_details_ok:int,
no_setoff_abuse:int,
eis_paid_logged:int,
signed_qes:int
)->int
ensures result>=91640&&result<=101642
= sp_mode>2||pay_workdays>60||late_days>30?91640: (sme_registry_ok==0?91641: (pay_workdays<1||(sp_mode<2&&pay_workdays>7)||(sp_mode==2&&pay_workdays>5)?91642: (late_days>0?91643: ts_r4_tail4(sp_mode,acceptance_signed,bank_details_ok,no_setoff_abuse,eis_paid_logged,signed_qes,91640))));
fn ts_proc_223fz_sme_payment_v94(
pay_mode:int,
pay_days:int,
delay_days:int,
act_signed:int,
invoice_valid:int,
bank_details_ok:int,
no_dispute_hold:int,
sme_status_verified:int,
signed_qes:int
)->int
ensures result>=91920&&result<=101922
= pay_mode>2||pay_days>30||delay_days>30?91920: ((pay_mode==2&&pay_days>5)||(pay_mode!=2&&pay_days>7)?91921: (delay_days>0?91922: ts_r4_tail3(pay_mode,act_signed,invoice_valid,bank_details_ok,no_dispute_hold,sme_status_verified,signed_qes,91920)));
fn ts_proc_223fz_sme_plan_art4(
sp_mode:int,
sme_pct:int,
plan_months:int,
plan_approved:int,
eis_published:int,
list_approved:int,
no_split_evasion:int,
annual_report_ok:int,
signed_qes:int
)->int
ensures result>=91500&&result<=101502
= sp_mode>2||sme_pct>120||plan_months>60?91500: (plan_approved==0?91501: ((sp_mode==0&&(sme_pct<25||sme_pct>100))||(sp_mode==1&&(sme_pct<20||sme_pct>100))||(sp_mode==2&&(sme_pct<5||sme_pct>100))?91502: (plan_months<12||plan_months>36?91503: ts_r4_tail4(sp_mode,eis_published,list_approved,no_split_evasion,annual_report_ok,signed_qes,91500))));
fn ts_proc_223fz_sme_plan_share_v82(
ps_mode:int,
plan_pct:int,
horizon_years:int,
list_published:int,
okpd2_mapped:int,
no_split_bypass:int,
board_approved:int,
eis_synced:int,
signed_qes:int
)->int
ensures result>=91680&&result<=101682
= ps_mode>2||plan_pct>100||horizon_years>10?91680: (list_published==0?91681: ((ps_mode==0&&plan_pct<25)||(ps_mode==1&&plan_pct<5)||(ps_mode==2&&plan_pct<15)?91682: ((ps_mode==0&&(horizon_years<1||horizon_years>3))||(ps_mode==1&&(horizon_years<3||horizon_years>7))||(ps_mode==2&&(horizon_years<1||horizon_years>5))?91683: ts_r4_tail4(ps_mode,okpd2_mapped,no_split_bypass,board_approved,eis_synced,signed_qes,91680))));
fn ts_proc_223fz_sme_quota_art3_4(
sm_mode:int,
share_pct:int,
pay_wd:int,
tru_list_eis:int,
annual_rep_feb1:int,
sme_only_etp:int,
no_split_flag:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91270&&result<=101272
= sm_mode>2||share_pct>100||pay_wd>30?91270: (tru_list_eis==0?91271: ((sm_mode==1&&share_pct<20)||(sm_mode!=1&&share_pct<25)?91272: (pay_wd<1||pay_wd>7?91273: ts_r4_tail4(sm_mode,annual_rep_feb1,sme_only_etp,no_split_flag,eis_published,signed_qes,91270))));
fn ts_proc_223fz_sme_quota_report_art4(
qr_mode:int,
sme_pct:int,
report_day:int,
calc_base_ok:int,
exclusions_ok:int,
contracts_reconciled:int,
no_late_penalty:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91660&&result<=101662
= qr_mode>2||sme_pct>100||report_day>60?91660: (calc_base_ok==0?91661: ((qr_mode==0&&sme_pct<25)||(qr_mode==1&&sme_pct<20)||(qr_mode==2&&sme_pct<5)?91662: (std_in_range(report_day,1,31)==0?91663: ts_r4_tail4(qr_mode,exclusions_ok,contracts_reconciled,no_late_penalty,eis_published,signed_qes,91660))));
fn ts_proc_223fz_subcontract_cap_v119(
sc_mode:int,
sub_share_bp:int,
sub_count:int,
consent_granted:int,
sme_tier_met:int,
flowdown_clause_ok:int,
no_rnp_sub:int,
eis_disclosed:int,
signed_qes:int
)->int
ensures result>=92430&&result<=102432
= sc_mode>2||sub_share_bp>10000||sub_count>50?92430: ((sc_mode==0&&sub_share_bp>6000)||(sc_mode==1&&sub_share_bp>4000)||(sc_mode==2&&sub_share_bp>2500)?92431: (sub_share_bp>0&&sub_count==0?92432: ts_r4_tail3(sc_mode,consent_granted,sme_tier_met,flowdown_clause_ok,no_rnp_sub,eis_disclosed,signed_qes,92430)));
fn ts_proc_223fz_subcontract_control_v101(
sub_mode:int,
sub_share_pct:int,
chain_depth:int,
customer_approved:int,
rnp_clear:int,
license_valid:int,
insurance_ok:int,
eis_notified:int,
signed_qes:int
)->int
ensures result>=92060&&result<=102062
= sub_mode>2||sub_share_pct>100||chain_depth>5?92060: ((sub_mode==2&&sub_share_pct>40)||(sub_mode!=2&&sub_share_pct>75)?92061: (chain_depth>3||(sub_mode==2&&chain_depth>2)?92062: ts_r4_tail3(sub_mode,customer_approved,rnp_clear,license_valid,insurance_ok,eis_notified,signed_qes,92060)));
fn ts_proc_223fz_subcontract_sme_art3_4(
sc_mode:int,
sub_pct:int,
pay_days:int,
sme_registry_ok:int,
plan_included:int,
no_evasion:int,
docs_attached:int,
report_filed:int,
signed_qes:int
)->int
ensures result>=91450&&result<=101452
= sc_mode>2||sub_pct>120||pay_days>30?91450: (sme_registry_ok==0?91451: ((sc_mode==0&&(sub_pct<5||sub_pct>100))||(sc_mode==1&&(sub_pct<20||sub_pct>100))||(sc_mode==2&&sub_pct!=100)?91452: (pay_days>7?91453: ts_r4_tail4(sc_mode,plan_included,no_evasion,docs_attached,report_filed,signed_qes,91450))));
fn ts_proc_223fz_subcontract_sme_v85(
sub_tier:int,
sme_share_pct:int,
pay_days:int,
sme_registry_ok:int,
plan_clause_ok:int,
contract_copy_ok:int,
no_affiliates:int,
eis_report_ok:int,
signed_qes:int
)->int
ensures result>=91750&&result<=101752
= sub_tier>2||sme_share_pct>100||pay_days>30?91750: (sme_registry_ok==0?91751: ((sub_tier==0&&sme_share_pct<20)||(sub_tier==1&&sme_share_pct<25)||(sub_tier==2&&sme_share_pct<30)?91752: (pay_days<1||(sub_tier!=1&&pay_days>7)||(sub_tier==1&&pay_days>15)?91753: ts_r4_tail4(sub_tier,plan_clause_ok,contract_copy_ok,no_affiliates,eis_report_ok,signed_qes,91750))));
fn ts_proc_223fz_subcontractor_chain_v108(
tier_mode:int,
verified_pct:int,
max_hops:int,
tax_clear:int,
rnp_clear:int,
sanctions_clear:int,
flow_down_ok:int,
eis_declared:int,
signed_qes:int
)->int
ensures result>=92210&&result<=102212
= tier_mode>2||verified_pct>100||max_hops>8?92210: ((tier_mode==2&&verified_pct<100)||(tier_mode!=2&&verified_pct<90)?92211: (max_hops>4||(tier_mode==2&&max_hops>2)?92212: ts_r4_tail3(tier_mode,tax_clear,rnp_clear,sanctions_clear,flow_down_ok,eis_declared,signed_qes,92210)));
fn ts_proc_223fz_supplier_accreditation_v93(
acc_mode:int,
valid_months:int,
review_days:int,
egrul_verified:int,
tax_clearance:int,
no_rnp_record:int,
exp_confirmed:int,
etp_synced:int,
signed_qes:int
)->int
ensures result>=91910&&result<=101912
= acc_mode>2||valid_months>60||review_days>30?91910: ((acc_mode==0&&valid_months>36)||(acc_mode==1&&valid_months>24)||(acc_mode==2&&valid_months>48)?91911: ((acc_mode==0&&review_days>5)||(acc_mode==1&&review_days>10)||(acc_mode==2&&review_days>15)?91912: ts_r4_tail3(acc_mode,egrul_verified,tax_clearance,no_rnp_record,exp_confirmed,etp_synced,signed_qes,91910)));
fn ts_proc_223fz_treasury_pay_v121(
tp_mode:int,
pay_days:int,
alloc_bp:int,
kbk_valid:int,
igk_matched:int,
vat_split_ok:int,
no_offset_debt:int,
beneficiary_kyc:int,
signed_qes:int
)->int
ensures result>=92460&&result<=102462
= tp_mode>2||pay_days>60||alloc_bp>12000?92460: ((tp_mode==0&&pay_days>7)||(tp_mode!=0&&pay_days>15)?92461: (alloc_bp>10000?92462: ts_r4_tail3(tp_mode,kbk_valid,igk_matched,vat_split_ok,no_offset_debt,beneficiary_kyc,signed_qes,92460)));
fn ts_proc_223fz_vendor_sanctions_v107(
sanc_mode:int,
ownership_pct:int,
risk_score:int,
list_clear:int,
ubo_verified:int,
bank_clear:int,
jurisdiction_ok:int,
attest_signed:int,
signed_qes:int
)->int
ensures result>=92180&&result<=102182
= sanc_mode>2||ownership_pct>100||risk_score>100?92180: ((sanc_mode==2&&ownership_pct<95)||(sanc_mode!=2&&ownership_pct<75)?92181: (risk_score>40||(sanc_mode==2&&risk_score>20)?92182: ts_r4_tail3(sanc_mode,list_clear,ubo_verified,bank_clear,jurisdiction_ok,attest_signed,signed_qes,92180)));
fn ts_proc_223fz_warranty_claim_v96(
war_mode:int,
claim_month:int,
fix_days:int,
within_warranty:int,
defect_act_signed:int,
photo_evidence:int,
supplier_notified:int,
security_valid:int,
signed_qes:int
)->int
ensures result>=91970&&result<=101972
= war_mode>2||claim_month>60||fix_days>45?91970: ((war_mode==0&&claim_month>24)||(war_mode==1&&claim_month>36)||(war_mode==2&&claim_month>12)?91971: ((war_mode==0&&fix_days>14)||(war_mode==1&&fix_days>30)||(war_mode==2&&fix_days>7)?91972: ts_r4_tail3(war_mode,within_warranty,defect_act_signed,photo_evidence,supplier_notified,security_valid,signed_qes,91970)));
fn ts_proc_223fz_warranty_obligation_art3(
wr_mode:int,
war_months:int,
fix_days:int,
warranty_clause_ok:int,
sec_provided:int,
defect_act_form:int,
escalation_path:int,
claim_penalty_ok:int,
signed_qes:int
)->int
ensures result>=91540&&result<=101542
= wr_mode>2||war_months>120||fix_days>60?91540: (warranty_clause_ok==0?91541: ((wr_mode==1&&war_months<60)||(wr_mode!=1&&war_months<12)?91542: ((wr_mode==0&&fix_days>14)||(wr_mode==1&&fix_days>30)||(wr_mode==2&&fix_days>5)?91543: ts_r4_tail4(wr_mode,sec_provided,defect_act_form,escalation_path,claim_penalty_ok,signed_qes,91540))));
fn ts_proc_223fz_warranty_reserve_v109(
wr_mode:int,
reserve_bp:int,
claim_cnt:int,
bank_guarantee_ok:int,
term_valid:int,
defect_log_clear:int,
act_signed:int,
eis_updated:int,
signed_qes:int
)->int
ensures result>=92220&&result<=102222
= wr_mode>2||reserve_bp>2000||claim_cnt>30?92220: ((wr_mode==0&&reserve_bp<500)||(wr_mode==1&&reserve_bp<250)?92221: (wr_mode==2&&claim_cnt>0?92222: ts_r4_tail3(wr_mode,bank_guarantee_ok,term_valid,defect_log_clear,act_signed,eis_updated,signed_qes,92220)));

fn ts_proc_ext_tpl4(b:int,mc:int,s1:int,s0:int,m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
=m>2||t>120||s>10000?b:(t<1||t>60?b+1:((m==mc&&s<s1)||(m!=mc&&s<s0)?b+2:(f0==0?b+3:(f1==0?b+4:(f2==0?b+5:(f3==0||f4==0?b+6:(q==0?b+7:(m==2?b+10002:(m==1?b+10001:b+10000)))))))));
fn ts_proc_ext_avia_60fz_v138(
av_mode:int,term_mo:int,rel_bp:int,
favt_ok:int,airw_ok:int,met_ok:int,
fire_ok:int,crew_ok:int,qes:int
)->int
ensures result>=92810&&result<=102812
= let r = ts_r4_hdr20(av_mode,term_mo,rel_bp,92810,120,1,60,0,9800,0,9400) in r >= 0 ? r : ts_r4_tail3(av_mode,favt_ok,airw_ok,met_ok,fire_ok,crew_ok,qes,92810);

fn ts_proc_ext_concession_115fz_v126(
con_mode:int,
term_yr:int,
capex_share_bp:int,
grantor_approved:int,
fin_model_audited:int,
land_rights_ok:int,
tariff_agreed:int,
env_permit_ok:int,
signed_qes:int
)->int
ensures result>=92560&&result<=102562
= let r = ts_r4_hdr20(con_mode,term_yr,capex_share_bp,92560,50,3,49,0,2500,0,1500) in r >= 0 ? r : ts_r4_tail3(con_mode,grantor_approved,fin_model_audited,land_rights_ok,tariff_agreed,env_permit_ok,signed_qes,92560);
fn ts_proc_ext_ecology_7fz_v132(
eco_mode:int,
permit_mo:int,
recycled_bp:int,
rosprirod_ok:int,
bref_bat_ok:int,
eco_monitoring_ok:int,
limit_compliant:int,
util_fee_paid:int,
signed_qes:int
)->int
ensures result>=92690&&result<=102692
= let r = ts_r4_hdr20(eco_mode,permit_mo,recycled_bp,92690,120,6,84,0,3000,0,2000) in r >= 0 ? r : ts_r4_tail3(eco_mode,rosprirod_ok,bref_bat_ok,eco_monitoring_ok,limit_compliant,util_fee_paid,signed_qes,92690);

fn ts_proc_ext_fire_123fz_v134(
fr_mode:int,
cert_mo:int,
rating_bp:int,
mchs_cert_ok:int,
heat_test_pass:int,
wiring_fr_ok:int,
backup_pwr_ok:int,
maint_log_ok:int,
signed_qes:int
)->int
ensures result>=92720&&result<=102722
= let r = ts_r4_hdr20(fr_mode,cert_mo,rating_bp,92720,120,6,60,1,9500,1,8800) in r >= 0 ? r : ts_r4_tail3(fr_mode,mchs_cert_ok,heat_test_pass,wiring_fr_ok,backup_pwr_ok,maint_log_ok,signed_qes,92720);

fn ts_proc_ext_food_29fz_v135(
food_mode:int,
shelf_days:int,
temp_bp:int,
vet_cert_ok:int,
haccp_ok:int,
gmo_free_ok:int,
label_ok:int,
lab_test_ok:int,
signed_qes:int
)->int
ensures result>=92740&&result<=102742
= let r = ts_r4_hdr20(food_mode,shelf_days,temp_bp,92740,365,1,180,0,9800,0,9400) in r >= 0 ? r : ts_r4_tail3(food_mode,vet_cert_ok,haccp_ok,gmo_free_ok,label_ok,lab_test_ok,signed_qes,92740);
fn ts_proc_ext_freeport_212fz_v129(
fpv_mode:int,
term_yr:int,
invest_bp:int,
fpv_registry_ok:int,
customs_free_ok:int,
capex_committed:int,
land_allocated:int,
corp_dev_approved:int,
signed_qes:int
)->int
ensures result>=92620&&result<=102622
= let r = ts_r4_hdr20(fpv_mode,term_yr,invest_bp,92620,60,1,49,1,3500,1,2500) in r >= 0 ? r : ts_r4_tail3(fpv_mode,fpv_registry_ok,customs_free_ok,capex_committed,land_allocated,corp_dev_approved,signed_qes,92620);
fn ts_proc_ext_gas_69fz_v137(
gas_mode:int,term_mo:int,press_bp:int,
rtn_ok:int,odor_ok:int,meter_ok:int,
cathode_ok:int,res_ok:int,qes:int
)->int
ensures result>=92780&&result<=102782
= let r = ts_r4_hdr20(gas_mode,term_mo,press_bp,92780,120,1,60,0,9500,0,8500) in r >= 0 ? r : ts_r4_tail3(gas_mode,rtn_ok,odor_ok,meter_ok,cathode_ok,res_ok,qes,92780);

fn ts_proc_ext_heat_190fz_v136(
ht_mode:int,
term_mo:int,
eff_bp:int,
tariff_ok:int,
winter_ready_ok:int,
metering_ok:int,
hydro_test_ok:int,
reserve_fuel_ok:int,
signed_qes:int
)->int
ensures result>=92770&&result<=102772
= let r = ts_r4_hdr20(ht_mode,term_mo,eff_bp,92770,120,1,60,0,8800,0,8000) in r >= 0 ? r : ts_r4_tail3(ht_mode,tariff_ok,winter_ready_ok,metering_ok,hydro_test_ok,reserve_fuel_ok,signed_qes,92770);

fn ts_proc_ext_inno_cluster_216fz_v130(
intc_mode:int,
term_yr:int,
rd_share_bp:int,
intc_registry_ok:int,
ip_rights_held:int,
rd_plan_approved:int,
lab_space_ok:int,
tax_exempt_ok:int,
signed_qes:int
)->int
ensures result>=92640&&result<=102642
= let r = ts_r4_hdr20(intc_mode,term_yr,rd_share_bp,92640,30,1,20,1,5000,1,4000) in r >= 0 ? r : ts_r4_tail3(intc_mode,intc_registry_ok,ip_rights_held,rd_plan_approved,lab_space_ok,tax_exempt_ok,signed_qes,92640);
fn ts_proc_ext_medtech_323fz_v131(
med_mode:int,
shelf_mo:int,
service_bp:int,
roszdrav_reg_ok:int,
iso_13485_ok:int,
cold_chain_ok:int,
clinical_pass:int,
warranty_ok:int,
signed_qes:int
)->int
ensures result>=92660&&result<=102662
= let r = ts_r4_hdr20(med_mode,shelf_mo,service_bp,92660,120,12,96,1,9500,1,8500) in r >= 0 ? r : ts_r4_tail3(med_mode,roszdrav_reg_ok,iso_13485_ok,cold_chain_ok,clinical_pass,warranty_ok,signed_qes,92660);

fn ts_proc_ext_nuclear_170fz_v133(
nuc_mode:int,
license_mo:int,
qa_margin_bp:int,
rosteh_license_ok:int,
qa_prog_approved:int,
seismic_cert_ok:int,
dosimetry_ok:int,
escort_insured:int,
signed_qes:int
)->int
ensures result>=92710&&result<=102712
= let r = ts_r4_hdr20(nuc_mode,license_mo,qa_margin_bp,92710,120,12,96,0,9000,0,8000) in r >= 0 ? r : ts_r4_tail3(nuc_mode,rosteh_license_ok,qa_prog_approved,seismic_cert_ok,dosimetry_ok,escort_insured,signed_qes,92710);

fn ts_proc_ext_ppp_224fz_v127(
ppp_mode:int,
term_yr:int,
private_equity_bp:int,
partner_selected:int,
fin_close_ready:int,
efficiency_assessed:int,
land_granted:int,
budget_limit_ok:int,
signed_qes:int
)->int
ensures result>=92580&&result<=102582
= let r = ts_r4_hdr20(ppp_mode,term_yr,private_equity_bp,92580,60,3,50,0,2000,0,1000) in r >= 0 ? r : ts_r4_tail3(ppp_mode,partner_selected,fin_close_ready,efficiency_assessed,land_granted,budget_limit_ok,signed_qes,92580);
fn ts_proc_ext_rail_17fz_v138(
rl_mode:int,term_mo:int,safe_bp:int,
rzd_ok:int,loco_ok:int,sig_ok:int,
brake_ok:int,crew_ok:int,qes:int
)->int
ensures result>=92800&&result<=102802
= let r = ts_r4_hdr20(rl_mode,term_mo,safe_bp,92800,120,1,60,1,9900,1,9500) in r >= 0 ? r : ts_r4_tail3(rl_mode,rzd_ok,loco_ok,sig_ok,brake_ok,crew_ok,qes,92800);

fn ts_proc_ext_road_257fz_v137(
rd_mode:int,warr_mo:int,comp_bp:int,
diag_ok:int,bit_ok:int,bar_ok:int,
mark_ok:int,drain_ok:int,qes:int
)->int
ensures result>=92790&&result<=102792
= let r = ts_r4_hdr20(rd_mode,warr_mo,comp_bp,92790,120,12,96,2,9600,2,9000) in r >= 0 ? r : ts_r4_tail3(rd_mode,diag_ok,bit_ok,bar_ok,mark_ok,drain_ok,qes,92790);

fn ts_proc_ext_sez_116fz_v128(
sez_mode:int,
term_yr:int,
invest_bp:int,
resident_cert_ok:int,
customs_zone_ok:int,
capex_plan_approved:int,
land_lease_ok:int,
min_econ_notified:int,
signed_qes:int
)->int
ensures result>=92600&&result<=102602
= let r = ts_r4_hdr20(sez_mode,term_yr,invest_bp,92600,60,1,49,1,2000,1,3000) in r >= 0 ? r : ts_r4_tail3(sez_mode,resident_cert_ok,customs_zone_ok,capex_plan_approved,land_lease_ok,min_econ_notified,signed_qes,92600);
fn ts_proc_ext_spic_488fz_v127(
spic_mode:int,
tech_period_yr:int,
localization_bp:int,
tech_listed:int,
investor_solvency_ok:int,
region_signed:int,
minprom_approved:int,
tax_stability_ok:int,
signed_qes:int
)->int
ensures result>=92590&&result<=102592
= let r = ts_r4_hdr20(spic_mode,tech_period_yr,localization_bp,92590,25,1,20,2,3500,2,5500) in r >= 0 ? r : ts_r4_tail3(spic_mode,tech_listed,investor_solvency_ok,region_signed,minprom_approved,tax_stability_ok,signed_qes,92590);

fn ts_proc_ext_telecom_126fz_v134(
tel_mode:int,
sla_mo:int,
uptime_bp:int,
mincifry_lic_ok:int,
sorm_compliant:int,
freq_permit_ok:int,
redundancy_ok:int,
ru_node_only:int,
signed_qes:int
)->int
ensures result>=92730&&result<=102732
= let r = ts_r4_hdr20(tel_mode,sla_mo,uptime_bp,92730,120,3,60,0,9950,0,9500) in r >= 0 ? r : ts_r4_tail3(tel_mode,mincifry_lic_ok,sorm_compliant,freq_permit_ok,redundancy_ok,ru_node_only,signed_qes,92730);

fn ts_proc_ext_transport_16fz_v133(
tr_mode:int,
cert_mo:int,
coverage_bp:int,
ts_plan_approved:int,
vuln_assessed:int,
staff_attested:int,
access_ctrl_ok:int,
cctv_retention_ok:int,
signed_qes:int
)->int
ensures result>=92700&&result<=102702
= let r = ts_r4_hdr20(tr_mode,cert_mo,coverage_bp,92700,120,6,60,1,9500,1,8500) in r >= 0 ? r : ts_r4_tail3(tr_mode,ts_plan_approved,vuln_assessed,staff_attested,access_ctrl_ok,cctv_retention_ok,signed_qes,92700);
fn ts_proc_ext_waste_89fz_v136(
wst_mode:int,
haul_mo:int,
recyc_bp:int,
lic_ok:int,
passport_ok:int,
fgis_utko_ok:int,
glonass_ok:int,
polygon_ok:int,
signed_qes:int
)->int
ensures result>=92760&&result<=102762
= let r = ts_r4_hdr20(wst_mode,haul_mo,recyc_bp,92760,120,1,60,2,8500,2,5000) in r >= 0 ? r : ts_r4_tail3(wst_mode,lic_ok,passport_ok,fgis_utko_ok,glonass_ok,polygon_ok,signed_qes,92760);
fn ts_proc_ext_water_416fz_v135(
wat_mode:int,
zone_mo:int,
purity_bp:int,
sanpin_ok:int,
meter_cal_ok:int,
discharge_perm_ok:int,
monitoring_ok:int,
backup_well_ok:int,
signed_qes:int
)->int
ensures result>=92750&&result<=102752
= let r = ts_r4_hdr20(wat_mode,zone_mo,purity_bp,92750,120,1,60,0,9900,0,9200) in r >= 0 ? r : ts_r4_tail3(wat_mode,sanpin_ok,meter_cal_ok,discharge_perm_ok,monitoring_ok,backup_well_ok,signed_qes,92750);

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
fn ts_procurement_info_privacy_art7(
op_mode:int,
publish_delay_wd:int,
doc_pages:int,
eis_accessible:int,
free_of_charge:int,
secrecy_compliant:int,
info_up_to_date:int,
no_broken_links:int,
signed_qes:int
)->int
ensures result>=91110&&result<=101112
=op_mode>2||publish_delay_wd>60||doc_pages>1000?91110:
(op_mode==0&&eis_accessible==0?91111:
(free_of_charge==0?91112:
(secrecy_compliant==0?91113:
(publish_delay_wd>3?91114:
(info_up_to_date==0?91115:
(no_broken_links==0?91116:
(signed_qes==0?91117:
ts_r4_ok(op_mode,101110))))))));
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
fn ts_public_discussion_art20(
pd_mode:int,
nmck_bln:int,
reply_wd:int,
eis_notice_ok:int,
protocol_signed:int,
no_threshold_split:int,
public_access_ok:int,
eis_archived:int,
signed_qes:int
)->int
ensures result>=91300&&result<=101302
= pd_mode>2||nmck_bln>50||reply_wd>10?91300: (eis_notice_ok==0?91301: ((pd_mode!=2&&nmck_bln<2)||(pd_mode==2&&nmck_bln<1)?91302: (reply_wd<1||reply_wd>2?91303: ts_r4_tail4(pd_mode,protocol_signed,no_threshold_split,public_access_ok,eis_archived,signed_qes,91300))));
fn ts_rationing_art19(
nr_mode:int,
price_pct:int,
qty_pct:int,
act_approved:int,
published_eis:int,
limit_set:int,
no_excess_props:int,
cost_calc_ok:int,
signed_qes:int
)->int
ensures result>=91040&&result<=101042
=nr_mode>2||price_pct>300||qty_pct>300?91040:
(act_approved==0||limit_set==0?91041:
(published_eis==0?91042:
(price_pct>100?91043:
(qty_pct>100?91044:
(no_excess_props==0?91045:
(cost_calc_ok==0?91046:
(signed_qes==0?91047:
ts_r4_ok(nr_mode,101040))))))));
fn ts_rationing_procurement_art19(
rn_mode:int,
unit_pct:int,
qty_units:int,
dept_list_ok:int,
norm_cost_ok:int,
grbs_approved:int,
eis_published:int,
no_excess_flag:int,
signed_qes:int
)->int
ensures result>=91260&&result<=101262
= rn_mode>2||unit_pct>200||qty_units>100?91260: (dept_list_ok==0?91261: (unit_pct>100?91262: (qty_units<1||qty_units>50?91263: ts_r4_tail4(rn_mode,norm_cost_ok,grbs_approved,eis_published,no_excess_flag,signed_qes,91260))));
fn ts_rfq_10m_4d_1d_art50(
nmck_mln_x10:int,
bid_workdays:int,
sign_workdays:int,
has_single_part:int,
no_clarif_allowed:int,
has_annual_quota_ok:int,
has_no_disagreements:int,
has_sec_if_req:int,
is_protocol_timely:int
)->int
ensures result>=90680&&result<=100683
=nmck_mln_x10>500||bid_workdays>30||sign_workdays>10?90680:
(nmck_mln_x10>100?90681:
(bid_workdays<4?90682:
(sign_workdays>1?90683:
(has_annual_quota_ok==0?90684:
(no_clarif_allowed==0||has_no_disagreements==0?90685:
(has_single_part==0?90686:
(has_sec_if_req==0||is_protocol_timely==0?90687:
(nmck_mln_x10==100?100681:
(bid_workdays==4?100680:
(sign_workdays==0?100682:100683))))))))));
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
fn ts_rnp_eligibility_art31(
rnp_entries:int,
tax_debt_bps:int,
offshore_share_bps:int,
is_disqualified:int,
has_conflict_of_interest:int,
is_bankrupt_or_liquidating:int,
has_criminal_record:int,
rnp_appealed_stay:int,
tax_debt_appealed:int
)->int
ensures result>=90270&&result<=100273
=rnp_entries>100||tax_debt_bps>10000||offshore_share_bps>10000?90270:
(rnp_entries>0&&rnp_appealed_stay==0?90271:
(is_disqualified==1||is_bankrupt_or_liquidating==1?90272:
(has_conflict_of_interest==1?90273:
(has_criminal_record==1||offshore_share_bps>0?90274:
(tax_debt_bps>2500&&tax_debt_appealed==0?90275:
(rnp_entries>0?100273:
(tax_debt_bps>2500?100272:
(tax_debt_bps>0?100271:100270))))))));
fn ts_rnp_grounds_24m_art104(
rn_mode:int,
months_in_rnp:int,
fas_send_wd:int,
has_evasion_or_term:int,
has_court_or_fas_excl:int,
has_notice_rnp_ban:int,
is_currently_in_rnp:int,
has_force_majeure_excuse:int,
has_required_docs_ok:int
)->int
ensures result>=90970&&result<=100972
=rn_mode>2||months_in_rnp>60||fas_send_wd>30?90970:
(rn_mode==0&&has_evasion_or_term==0?90971:
(rn_mode==0&&has_force_majeure_excuse==1?90972:
(rn_mode==0&&has_required_docs_ok==0?90973:
(rn_mode==0&&fas_send_wd>3?90974:
(rn_mode==0&&months_in_rnp>24?90975:
(rn_mode==1&&months_in_rnp<24&&has_court_or_fas_excl==0?90976:
(rn_mode==2&&has_notice_rnp_ban==1&&is_currently_in_rnp==1?90977:
ts_r4_ok(rn_mode,100970))))))));
fn ts_rnp_inclusion_2y_art104(
rnp_ground:int,
days_since_entry:int,
send_delay_bdays:int,
has_fas_decision:int,
has_force_majeure_proof:int,
has_sanctions_exemption:int,
is_court_stay_active:int,
is_excluded_early_order:int,
is_appeal_filed:int
)->int
ensures result>=90590&&result<=100593
=rnp_ground>3||days_since_entry>1500||send_delay_bdays>60?90590:
(rnp_ground==0?100590:
(has_force_majeure_proof==1||has_sanctions_exemption==1?100591:
(is_excluded_early_order==1||is_court_stay_active==1?100592:
(has_fas_decision==1&&days_since_entry>=730?100593:
(has_fas_decision==1?90591:
(rnp_ground==1&&send_delay_bdays>3?90592:
(rnp_ground>=2&&send_delay_bdays>2?90593:90594)))))));
fn ts_rnp_term_eval_2604(
rnp_days_in_list:int,
price_weight_bps:int,
non_price_weight_bps:int,
is_rnp_included:int,
is_fas_review_within_5d:int,
is_court_excluded:int,
is_criteria_check_mode:int,
has_min_price_rule_ok:int,
is_evasion_confirmed:int
)->int
ensures result>=90350&&result<=100353
=rnp_days_in_list>1500||price_weight_bps>10000||non_price_weight_bps>10000?90350:
(is_criteria_check_mode==1?
(price_weight_bps+non_price_weight_bps!=10000?90353:
(has_min_price_rule_ok==0?90354:100353)):
(is_rnp_included==0?100350:
(is_court_excluded==1?100352:
(rnp_days_in_list>=730?100351:
(is_fas_review_within_5d==0?90351:
(is_evasion_confirmed==1?90352:90355))))));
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
fn ts_smp_quota_25pct_20m_art30(
smp_mode:int,
nmck_million:int,
share_bps:int,
is_smp_sono_status:int,
has_smp_declaration:int,
has_subcontract_clause:int,
has_eis_report_apr1:int,
has_pay_7wd_smp_ok:int,
has_no_exception_art30:int
)->int
ensures result>=90830&&result<=100832
=smp_mode>2||nmck_million>500||share_bps>10000?90830:
(smp_mode==0&&nmck_million>20?90831:
(smp_mode==0&&(is_smp_sono_status==0||has_smp_declaration==0)?90832:
(smp_mode==0&&has_pay_7wd_smp_ok==0?90833:
(smp_mode==1&&has_subcontract_clause==0?90834:
(smp_mode==1&&share_bps<500?90835:
(smp_mode==1&&is_smp_sono_status==0?90832:
(smp_mode==2&&has_eis_report_apr1==0?90836:
(smp_mode==2&&share_bps<2500?90837:
ts_r4_ok(smp_mode,100830)))))))));
fn ts_specialized_org_art40(
so_mode:int,
fee_pct:int,
contract_term_m:int,
has_service_contract:int,
no_participant_link:int,
no_commission_role:int,
no_nmck_override:int,
liability_defined:int,
signed_qes:int
)->int
ensures result>=91070&&result<=101072
=so_mode>2||fee_pct>100||contract_term_m>60?91070:
(has_service_contract==0?91071:
(std_in_range(contract_term_m,1,36)==0?91072:
(fee_pct>5?91073:
(no_participant_link==0?91074:
(no_commission_role==0||no_nmck_override==0?91075:
(liability_defined==0?91076:
(signed_qes==0?91077:
ts_r4_ok(so_mode,101070))))))));
fn ts_subcontract_smp_25pct_art30(
sb_mode:int,
sub_share_pct:int,
pay_days_wd:int,
smp_status_ok:int,
declaration_attached:int,
no_illegal_cession:int,
eis_report_ok:int,
penalty_clause_ok:int,
signed_qes:int
)->int
ensures result>=91170&&result<=101172
= sb_mode>2||sub_share_pct>100||pay_days_wd>60?91170: (sub_share_pct<25?91171: (pay_days_wd>7?91172: ts_r4_tail3(sb_mode,smp_status_ok,declaration_attached,no_illegal_cession,eis_report_ok,penalty_clause_ok,signed_qes,91170)));
fn ts_supplier_registry_eruz_art24_2(
rz_mode:int,
months_left:int,
etp_count:int,
egrul_verified:int,
not_offshore:int,
no_ban_flag:int,
docs_current:int,
etp_synced:int,
signed_qes:int
)->int
ensures result>=91240&&result<=101242
= rz_mode>2||months_left>60||etp_count>20?91240: (months_left<4||months_left>36?91241: (etp_count<1?91242: ts_r4_tail3(rz_mode,egrul_verified,not_offshore,no_ban_flag,docs_current,etp_synced,signed_qes,91240)));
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
fn ts_unified_req_sro_lic_art31(
entity_kind:int,
tax_debt_pct_bps:int,
rnp_status:int,
is_liquidating:int,
is_suspended:int,
has_sro_valid:int,
has_license_valid:int,
no_conflict_interest:int,
no_offshore_reg:int
)->int
ensures result>=90660&&result<=100663
=entity_kind>3||tax_debt_pct_bps>10000||rnp_status>2?90660:
(is_liquidating==1||is_suspended==1?90661:
(tax_debt_pct_bps>2500?90662:
(rnp_status==1?90663:
(no_conflict_interest==0||no_offshore_reg==0?90664:
((entity_kind==1||entity_kind==3)&&has_sro_valid==0?90665:
((entity_kind==2||entity_kind==3)&&has_license_valid==0?90666:
(rnp_status==2?90667:
(entity_kind==3?100663:
ts_r4_ok(entity_kind,100660)))))))));
fn ts_unilateral_term_10d_30d_art95(
term_party:int,
remedy_elapsed_days:int,
notice_elapsed_days:int,
has_eis_notice_ok:int,
has_cure_completed:int,
has_contract_ground:int,
has_appeal_filed:int,
has_appeal_in_term:int,
has_expertise_before_term:int
)->int
ensures result>=90780&&result<=100782
=term_party>2||remedy_elapsed_days>60||notice_elapsed_days>90?90780:
(has_contract_ground==0?90781:
(has_eis_notice_ok==0?90782:
(term_party==0&&has_expertise_before_term==0?90783:
(notice_elapsed_days>30?90784:
(has_appeal_filed==1&&has_appeal_in_term==0?90785:
(has_cure_completed==1&&remedy_elapsed_days<=10?100781:
(remedy_elapsed_days<10?90786:
(has_appeal_filed==1?100782:100780))))))));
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
fn ts_validate_url(
slug_len:int,
proc_id_digits:int,
is_https:int,
host_present:int,
host_is_b2b:int,
is_unsafe_path:int,
is_market_next:int
)->int
ensures result>=90001&&result<=100003
=host_present==0?90001:
(is_unsafe_path==1?90002:
(is_https==0?90003:
(host_is_b2b==0?90004:
(slug_len<1||slug_len>66||proc_id_digits<5||proc_id_digits>20?90005:
(is_market_next==1?100002:
(slug_len==1?100003:100001))))));
fn ts_warranty_obligations_sec_art96(
wo_mode:int,
sec_pct:int,
extra_months:int,
form_allowed:int,
registry_ok:int,
return_30d_ok:int,
no_dispute_flag:int,
eis_clause_ok:int,
signed_qes:int
)->int
ensures result>=91220&&result<=101222
=wo_mode>2||sec_pct>50||extra_months>12?91220:
(sec_pct>10?91221:
(wo_mode!=2&&extra_months<1?91222:
(form_allowed==0?91223:
(wo_mode==0&&registry_ok==0?91224:
(return_30d_ok==0?91225:
(no_dispute_flag==0||eis_clause_ok==0?91226:
(signed_qes==0?91227:
ts_r4_ok(wo_mode,101220))))))));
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
fn ts_proc_ext_tpl_gate(b0:int,mh:int,sh:int,m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
  =m>2||t>120||s>10000?b0:(t<1||t>60?b0+1:((m==mh&&s<sh)||(m!=mh&&s<sh-400)?b0+2:(f0==0?b0+3:(f1==0?b0+4:(f2==0?b0+5:(f3==0||f4==0?b0+6:(q==0?b0+7:(m==2?b0+10002:(m==1?b0+10001:b0+10000)))))))));

fn ts_tpl_a1(c:int)->int=let e=c&9223372036854775806 in let v=e<=328?0:(e<=432?((e%6)/2+1)%3:2) in ((c&1)==0?v:(v+2)%3);
fn ts_tpl_a2(c:int)->int=c>=435?((c&3)==3?9995:((c&3)==0?9992:((c&3)==1?9995:9992))):(c==337||c==345||c==355||c==368||c==377||c==384||c==389||c==393||c==397||c==403||c==409||c==415||c==421||c==425||c==431?9996:(c==329||c==341||c==353||c==364||c==372||c==378||c==386||c==394||c==400||c==406||c==412||c==418||c==426||c==432?9994:(c==327||c==335||c==343||c==359||c==369||c==376||c==385||c==392||c==410||c==416||c==422||c==428||c==434?9992:(c==339||c==357||c==371||c==379||c==387||c==395||c==401||c==407||c==413||c==419||c==427||c==433?9997:(c==347||c==351||c==366||c==374||c==382||c==390||c==398||c==404||c==411||c==417||c==423||c==429?9995:(c==349||c==362||c==370||c==380||c==388||c==396||c==402||c==408||c==414||c==420||c==424||c==430?9993:(c==323||c==344||c==354||c==373?9988:(c==325||c==333||c==356||c==365?9990:(c==350||c==360||c==367||c==383?9991:(c==381||c==391||c==399||c==405?9998:(c==352||c==363||c==375?9989:(c==309||c==314?9920:(c==311||c==318?9940:(c==313||c==320?9950:(c==315||c==324?9960:(c==317||c==328?9970:(c==319||c==334?9980:(c==321||c==331?9985:(c==326||c==330?9965:(c==338||c==346?9982:(c==342||c==358?9986:(c==348||c==361?9987:(c==308?9880:(c==310?9900:(c==312?9910:(c==316?9930:(c==322?9955:(c==332?9975:(c==336?9978:9984)))))))))))))))))))))))))))));
fn ts_dispatch_hi_v223(
category:int,
a:int,
b:int,
c:int,
has_tz:int,
is_upper_z:int,
is_lower_z:int,
has_ws:int,
invalid_leap:int,
is_empty:int
)->int
=(category==40?
ts_unified_req_rnp_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==41?
ts_contract_sec_ad_art37_96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==42?
ts_notice_clarif_art42_49_50(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==43?
ts_eis_acceptance_pay_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==44?
ts_fas_appeal_proc_art105(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==45?
ts_audit_control_art99_101(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==46?
ts_single_supplier_art93(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==47?
ts_amend_term_combined_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==48?
ts_nat_regime_quotas_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==49?
ts_uis_disabled_smp_art28_30(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==50?
ts_unified_req_rnp_v2_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==51?
ts_contract_sec_ad_ig_art96_37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==52?
ts_eis_expertise_pay_v2_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==53?
ts_notice_bid_reject_art42_43_48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==54?
ts_nmck_calc_art22(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==55?
ts_contract_terms_escrow_art34_35(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==56?
ts_contract_amend_term_v2_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==57?
ts_fas_complaint_v2_art105(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==58?
ts_bid_sec_spec_acct_art44(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==59?
ts_rnp_inclusion_2y_art104(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==60?
ts_contract_sec_term_1_5x_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==61?
ts_penalty_1042_delay_art34(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==62?
ts_antidumping_25pct_art37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==63?
ts_nmck_cv33_outlier_art22(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==64?
ts_notice_ikz_ktru_7_15d_art42(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==65?
ts_object_desc_tm_range_art33(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==66?
ts_unified_req_sro_lic_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==67?
ts_eauction_step_05_5_4m_art49(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==68?
ts_rfq_10m_4d_1d_art50(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==69?
ts_contract_sign_2_5_1d_art51(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==70?
ts_econtest_weights_100_2d_art48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==71?
ts_failed_proc_0_1_10d_art52(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==72?
ts_contract_amend_10pct_fm_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==73?
ts_eis_accept_expert_20d_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==74?
ts_contract_sec_guar_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==75?
ts_bid_req_sec_truth_art43(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==76?
ts_rnp_blacklist_2y_20wd_art104(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==77?
ts_antidumping_15m_3c_20pct_art37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==78?
ts_unilateral_term_10d_30d_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==79?
ts_penalty_fine_1042_keyrate_art34(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==80?
ts_notice_clarif_7_15_3_2d_art42_48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==81?
ts_eis_accept_20wd_7wd_pay_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==82?
ts_nat_regime_second_out_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==83?
ts_smp_quota_25pct_20m_art30(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==84?
ts_bid_sec_spec_acc_1h_art44(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==85?
ts_eauction_kot_step_art49_50(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==86?
ts_fas_complaint_5wd_art105(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==87?
ts_fas_review_5wd_3wd_3m_art106(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==88?
ts_contract_amend_term_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==89?
ts_contract_sec_return_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==90?
ts_bidder_elig_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==91?
ts_bid_eval_weights_art32(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==92?
ts_object_desc_ktru_art33(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==93?
ts_contract_terms_1_300_7wd_art34(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==94?
ts_notice_ikz_nmck_7_15d_art42(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==95?
ts_bid_composition_nodup_art43(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==96?
ts_contract_registry_5wd_art103(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==97?
ts_rnp_grounds_24m_art104(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==98?
ts_plan_schedule_10wd_1d_art16(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==99?
ts_commission_quorum_art39(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==100?
ts_contract_service_100m_art38(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==101?
ts_joint_procurement_art25(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==102?
ts_public_discussion_2b_art20(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==103?
ts_dept_public_control_art100_102(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==104?
ts_rationing_art19(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==105?
ts_offset_contract_100m_art111_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==106?
ts_centralized_procurement_art26(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==107?
ts_specialized_org_art40(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==108?
ts_eis_catalog_ktru_art23(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==109?
ts_e_procurement_audit_art98(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==110?
ts_bank_accompaniment_art35(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==111?
ts_procurement_info_privacy_art7(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==112?
ts_electronic_store_art93_12(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==113?
ts_r4_tpl_4(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91130, 50, 30, 3, 30, 2):
(category==114?
ts_energy_service_contract_art108(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==115?
ts_defense_goz_closed_art111(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==116?
ts_foreign_currency_contract_art34(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==117?
ts_subcontract_smp_25pct_art30(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==118?
ts_electronic_monitoring_art97(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==119?
ts_advance_payment_limits_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==120?
ts_electronic_appeal_pre_court_art107(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==121?
ts_emergency_force_majeure_art93_9(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==122?
ts_warranty_obligations_sec_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==123?
ts_anti_dumping_good_faith_art37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==124?
ts_supplier_registry_eruz_art24_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==125?
ts_price_formula_index_art34_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==126?
ts_rationing_procurement_art19(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==127?
ts_proc_223fz_sme_quota_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==128?
ts_contract_service_art38(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==129?
ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91290, 60, 20, 15, 2, 12):
(category==130?
ts_public_discussion_art20(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==131?
ts_r4_tpl_11(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91310, 100, 2, 50):
(category==132?
ts_expert_org_art41(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==133?
ts_r4_tpl_4(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91330, 10, 100, 5, 7, 10):
(category==134?
ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91340, 50, 10, 20, 1, 5):
(category==135?
ts_proc_223fz_closed_art3_5(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==136?
ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91360, 20, 15, 7, 4, 10):
(category==137?
ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91370, 30, 20, 15, 5, 12):
(category==138?
ts_proc_223fz_auction_sme_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==139?
ts_proc_223fz_contest_sme_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==140?
ts_proc_223fz_contract_registry_art4_1(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==141?
ts_proc_223fz_complaint_fas_art3(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==142?
ts_proc_223fz_bid_eval_art3_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==143?
ts_r4_tpl_8(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91430, 30, 100, 10, 30, 50, 0):
(category==144?
ts_proc_223fz_single_supplier_art3_6(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==145?
ts_proc_223fz_subcontract_sme_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==146?
ts_proc_223fz_indep_guarantee_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==147?
ts_r4_tpl_9(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91470, 30, 20, 7):
(category==148?
ts_r4_tpl_9(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91480, 60, 10, 10):
(category==149?
ts_proc_223fz_national_regime_pp1875(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==150?
ts_proc_223fz_sme_plan_art4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==151?
ts_proc_223fz_electronic_operator_art3_3(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==152?
ts_r4_tpl_6(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91520, 120, 30, 25, 35, 20, 5):
(category==153?
ts_proc_223fz_advance_payment_art3(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==154?
ts_proc_223fz_warranty_obligation_art3(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==155?
ts_proc_223fz_joint_procurement_art3(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==156?
ts_proc_223fz_framework_contract_art3(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==157?
ts_proc_223fz_rebidding_step_art3_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==158?
ts_proc_223fz_prequalification_art3_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==159?
ts_proc_223fz_bid_clarification_art3_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==160?
ts_proc_223fz_bid_withdrawal_art3_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==161?
ts_proc_223fz_electronic_invoice_eis(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==162?
ts_proc_223fz_bid_opening_protocol_art3_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==163?
ts_proc_223fz_contract_archive_art4_1(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==164?
ts_proc_223fz_sme_payment_term_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==165?
ts_proc_223fz_bid_security_return_art3_2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==166?
ts_proc_223fz_sme_quota_report_art4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==167?
ts_r4_tpl_11(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91670, 10000, 1, 1):
(category==168?
ts_proc_223fz_sme_plan_share_v82(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==169?
ts_proc_223fz_position_audit_v82(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==170?
ts_proc_223fz_rnp_exclusion_v83(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==171?
ts_proc_223fz_price_rationale_v83(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==172?
ts_proc_223fz_complaint_fas_v84(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==173?
ts_proc_223fz_advance_payment_v84(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==174?
ts_proc_223fz_bank_guarantee_v85(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==175?
ts_proc_223fz_subcontract_sme_v85(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==176?
ts_r4_tpl_6(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91760, 30, 20, 7, 15, 10, 0):
(category==177?
ts_proc_223fz_contract_penalty_v86(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==178?
ts_proc_223fz_single_source_v87(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==179?
ts_proc_223fz_eval_criteria_v87(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==180?
ts_proc_223fz_anti_dumping_v88(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==181?
ts_proc_223fz_lot_splitting_v88(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==182?
ts_proc_223fz_bid_extension_v89(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==183?
ts_proc_223fz_contract_close_v89(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==184?
ts_proc_223fz_national_regime_v90(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==185?
ts_proc_223fz_annual_plan_v90(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==186?
ts_proc_223fz_bid_commission_v91(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==187?
ts_r4_tpl_8(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91870, 150, 60, 100, 24, 36, 48):
(category==188?
ts_proc_223fz_bid_clarification_v92(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==189?
ts_proc_223fz_rebidding_v92(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==190?
ts_proc_223fz_lot_guarantee_v93(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==191?
ts_proc_223fz_supplier_accreditation_v93(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==192?
ts_proc_223fz_sme_payment_v94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==193?
ts_proc_223fz_eis_report_v94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==194?
ts_proc_223fz_bid_rejection_v95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==195?
ts_proc_223fz_lot_cancel_v95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==196?
ts_proc_223fz_price_indexation_v96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==197?
ts_proc_223fz_warranty_claim_v96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==198?
ts_proc_223fz_electronic_invoice_v97(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==199?
ts_proc_223fz_contract_archive_v97(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==200?
ts_proc_223fz_bid_evaluation_v98(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==201?
ts_proc_223fz_audit_trail_v98(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==202?
ts_proc_223fz_energy_contract_v99(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==203?
ts_proc_223fz_offset_contract_v99(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==204?
ts_proc_223fz_lifecycle_contract_v100(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==205?
ts_proc_223fz_master_compliance_v100(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==206?
ts_proc_223fz_subcontract_control_v101(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==207?
ts_proc_223fz_post_award_audit_v101(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==208?
ts_proc_223fz_bank_escrow_v102(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==209?
ts_proc_223fz_electronic_acceptance_v102(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==210?
ts_proc_223fz_advance_recovery_v103(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==211?
ts_proc_223fz_dispute_settlement_v103(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==212?
ts_proc_223fz_currency_hedge_v104(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==213?
ts_proc_223fz_customs_clearance_v104(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==214?
ts_proc_223fz_ip_licensing_v105(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==215?
ts_proc_223fz_sla_penalties_v105(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==216?
ts_proc_223fz_data_privacy_v106(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==217?
ts_proc_223fz_cyber_compliance_v106(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==218?
ts_proc_223fz_vendor_sanctions_v107(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==219?
ts_proc_223fz_audit_trail_v107(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==220?
ts_proc_223fz_esg_compliance_v108(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==221?
ts_proc_223fz_subcontractor_chain_v108(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==222?
ts_proc_223fz_warranty_reserve_v109(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==223?
ts_proc_223fz_price_formula_v109(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==224?
ts_proc_223fz_logistics_penalty_v110(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==225?
ts_proc_223fz_quality_lab_v110(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==226?
ts_proc_223fz_insurance_bond_v111(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==227?
ts_proc_223fz_acceptance_dispute_v111(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==228?
ts_r4_tpl_10(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92280, 10000, 60, 2000, 500, 2500, 7):
(category==229?
ts_proc_223fz_price_reduction_v112(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==230?
ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92300, 500000, 50, 500, 50000, 250000):
(category==231?
ts_proc_223fz_contract_registry_v113(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==232?
ts_r4_tpl_7(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92320, 1000, 60, 50, 500, 1, 5):
(category==233?
ts_proc_223fz_lot_splitting_v114(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==234?
ts_r4_tpl_5(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92340, 10000, 15000, 3000, 5000, 8000, 10000):
(category==235?
ts_proc_223fz_performance_bond_v115(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==236?
ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92360, 90, 30, 10, 10, 30):
(category==237?
ts_r4_tpl_5(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92370, 3000, 60, 1000, 1200, 1500, 12):
(category==238?
ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92380, 60, 20, 30, 10, 10):
(category==239?
ts_proc_223fz_import_quota_v117(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==240?
ts_proc_223fz_energy_service_v118(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==241?
ts_proc_223fz_framework_order_v118(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==242?
ts_proc_223fz_lifecycle_cost_v119(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==243?
ts_proc_223fz_subcontract_cap_v119(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==244?
ts_proc_223fz_acceptance_board_v120(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==245?
ts_proc_223fz_electronic_act_v120(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==246?
ts_proc_223fz_treasury_pay_v121(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==247?
ts_proc_223fz_contract_archive_v121(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==248?
ts_proc_223fz_anti_collusion_v122(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==249?
ts_proc_223fz_price_benchmark_v122(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==250?
ts_proc_223fz_esg_scoring_v123(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==251?
ts_proc_223fz_cyber_compliance_v123(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==252?
ts_proc_223fz_ip_licensing_v124(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==253?
ts_r4_tpl_10(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92530, 200, 48, 70, 90, 50, 24):
(category==254?
ts_proc_223fz_force_majeure_v125(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==255?
ts_proc_223fz_bank_escrow_v125(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==256?
ts_proc_ext_concession_115fz_v126(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==257?
ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92570, 120, 60, 2, 4000, 2, 5000):
(category==258?
ts_proc_ext_ppp_224fz_v127(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==259?
ts_proc_ext_spic_488fz_v127(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==260?
ts_proc_ext_sez_116fz_v128(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==261?
ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92610, 120, 60, 2, 25, 2, 10):
(category==262?
ts_proc_ext_freeport_212fz_v129(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==263?
ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92630, 120, 60, 0, 4000, 0, 3000):
(category==264?
ts_proc_ext_inno_cluster_216fz_v130(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==265?
ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92650, 60, 36, 0, 2500, 0, 3500):
(category==266?
ts_proc_ext_medtech_323fz_v131(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==267?
ts_r4_tpl_7(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92670, 60, 10000, 6, 48, 9000, 9800):
(category==268?
ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92680, 120, 60, 2, 1500, 2, 2500):
(category==269?
ts_proc_ext_ecology_7fz_v132(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==270?
ts_proc_ext_transport_16fz_v133(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==271?
ts_proc_ext_nuclear_170fz_v133(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==272?
ts_proc_ext_fire_123fz_v134(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==273?
ts_proc_ext_telecom_126fz_v134(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==274?
ts_proc_ext_food_29fz_v135(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==275?
ts_proc_ext_water_416fz_v135(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==276?
ts_proc_ext_waste_89fz_v136(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==277?
ts_proc_ext_heat_190fz_v136(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==278?
ts_proc_ext_gas_69fz_v137(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==279?
ts_proc_ext_road_257fz_v137(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==280?
ts_proc_ext_rail_17fz_v138(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==281?
ts_proc_ext_avia_60fz_v138(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==282?
ts_r4_tpl_12(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92820, 9800, 9400):
(category==283?
ts_r4_tpl_12(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92830, 9700, 9300):
(category==284?
ts_proc_ext_tpl4(92840,0,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==285?
ts_proc_ext_tpl4(92850,1,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==286?
ts_proc_ext_tpl4(92860,0,9400,8900,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==287?
ts_proc_ext_tpl4(92870,2,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==288?
ts_proc_ext_tpl4(92880,1,9450,8950,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==289?
ts_proc_ext_tpl4(92890,0,9550,9050,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==290?
ts_proc_ext_tpl4(92900,2,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==291?
ts_proc_ext_tpl4(92910,1,9650,9150,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==292?
ts_proc_ext_tpl4(92920,0,9700,9200,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==293?
ts_proc_ext_tpl4(92930,2,9750,9250,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==294?
ts_proc_ext_tpl4(92940,1,9800,9300,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==295?
ts_proc_ext_tpl4(92950,0,9850,9350,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==296?
ts_proc_ext_tpl4(92960,2,9900,9400,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==297?
ts_proc_ext_tpl4(92970,1,9950,9450,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==298?
ts_proc_ext_tpl4(92980,0,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==299?
ts_proc_ext_tpl4(92990,2,9550,9050,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==300?
ts_proc_ext_tpl4(93000,0,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==301?
ts_proc_ext_tpl4(93010,2,9650,9150,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==302?
ts_proc_ext_tpl4(93020,0,9700,9200,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==303?
ts_proc_ext_tpl4(93030,2,9750,9250,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==304?
ts_proc_ext_tpl4(93040,0,9800,9300,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==305?
ts_proc_ext_tpl4(93050,2,9850,9350,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==306?
ts_proc_ext_tpl4(93060,0,9850,9400,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==307?
ts_proc_ext_tpl4(93070,2,9900,9450,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category>=308&&category<=495?ts_proc_ext_tpl_gate(90000+category*10,ts_tpl_a1(category),ts_tpl_a2(category),a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):((category>=496&&category<=677)?(let q0=category-496 in let hm=(q0>=128?64:0) in let qm=q0-hm-hm in let h0=(qm>=64?32:0) in let q1=qm-h0-h0 in let h1=(q1>=32?16:0) in let q2=q1-h1-h1 in let h2=(q2>=16?8:0) in let q3=q2-h2-h2 in let h3=(q3>=8?4:0) in let q4=q3-h3-h3 in let h4=(q4>=4?2:0) in let q5=q4-h4-h4 in let h5=(q5>=2?1:0) in let odd=q5-h5-h5 in let half=hm+h0+h1+h2+h3+h4+h5 in ts_proc_ext_tpl_gate(94960+q0*10,2-odd,9993-half+odd*3,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty)):90099))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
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
ts_validate_url(b,c,is_https,host_present,host_is_b2b,is_unsafe_path,is_market_next):
(category==2?
ts_validate_money(a,b,is_empty,is_bool,is_nan_inf,is_negative,has_ru_fmt,has_currency,has_vat_check,is_overflow):
(category==3?
ts_validate_date(is_empty,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap):
(category==4?
ts_validate_encoding(a,c,is_empty,has_ctrl_byte):
(category==5?
(is_empty==1?100050:90050):
(category==6?
ts_validate_html_origin(a,is_bool,origin_verified):
(category==7?
ts_validate_eds(a,is_valid_hex):
(category==8?
ts_score_lot(a,b,c,ts_flags):
(category==9?
ts_risk_matrix(a,b,has_tz,is_upper_z,is_lower_z):
(category==10?
ts_deadline_escalation(a,has_tz,is_upper_z,is_lower_z):
(category==11?
ts_procurement_compliance(b,a,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==12?
ts_contract_execution(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==13?
ts_auction_bidding(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==14?
ts_acceptance_docs(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_escrow_payment_schedule(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_rnp_eligibility_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_rnp_term_eval_2604(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==36?
ts_penalty_1042_tiers(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==37?
ts_nat_regime_priority_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==38?
ts_indep_guarantee_1005(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==39?
ts_amendment_thresholds_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):ts_dispatch_hi_v223(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty)))))))))))))))))))))))))))))))))))))));
