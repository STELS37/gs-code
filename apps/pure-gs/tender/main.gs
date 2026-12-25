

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
=doc_type<1||doc_type>3||days_since_submit>365?90140:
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
(av_mode==2?101192:
(av_mode==1?101191:101190)))))))));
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
(gf_mode==2?101232:
(gf_mode==1?101231:101230)))))))));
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
(ba_mode==2?101102:
(ba_mode==1?101101:101100)))))))));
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
(bc_mode==2?100952:
(bc_mode==1?100951:100950))))))));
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
(ev_mode==2?100912:
(ev_mode==1?100911:100910)))))))));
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
(bid_kind==2?100752:
(bid_kind==1?100751:100750)))))))));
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
(sec_mode==2?100842:
(sec_mode==1?100841:100840))))))));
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
(el_mode==2?100902:
(el_mode==1?100901:100900))))))));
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
(cp_mode==2?101062:
(cp_mode==1?101061:101060)))))))));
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
(cr_mode==2?100962:
(cr_mode==1?100961:100960)))))))));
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
(cs_mode==2?100892:
(cs_mode==1?100891:100890))))))));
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
(cs_mode==2?101002:
(cs_mode==1?101001:101000)))))))));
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
=cs_mode>2||sgoz_mln>1000||staff_cnt>50?91280:
(edu_verified==0?91281:
((cs_mode==0&&sgoz_mln<100)||(cs_mode==1&&(sgoz_mln<1||sgoz_mln>100))||(cs_mode==2&&sgoz_mln<1)?91282:
(staff_cnt<1||staff_cnt>30?91283:
(reg_approved==0?91284:
(no_conflict==0?91285:
(order_issued==0||eis_linked==0?91286:
(signed_qes==0?91287:
(cs_mode==2?101282:
(cs_mode==1?101281:101280)))))))));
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
(stage_kind==2?100692:
(stage_kind==1?100691:100690))))))))));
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
(ct_mode==2?100932:
(ct_mode==1?100931:100930)))))))));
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
=gz_mode>2||bid_days>60||clearance_level>5?91150:
(closed_grounds_ok==0?91151:
(clearance_level<1?91152:
(bid_days<10?91153:
(ast_goz_etp_ok==0?91154:
(no_open_eis_leak==0?91155:
(fas_agreed==0||crypto_channel_ok==0?91156:
(signed_qes==0?91157:
(gz_mode==2?101152:
(gz_mode==1?101151:101150)))))))));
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
(dc_mode==2?101032:
(dc_mode==1?101031:101030)))))))));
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
(au_mode==2?101092:
(au_mode==1?101091:101090)))))))));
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
(proc_mode==2?100852:
(proc_mode==1?100851:100850)))))))))));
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
(accept_status==2?100812:
(accept_status==1?100811:100810)))))))));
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
(doc_status==2?100732:
(doc_status==1?100731:100730))))))))));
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
(kt_mode==2?101082:
(kt_mode==1?101081:101080)))))))));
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
=pc_mode>2||response_days>60||penalty_pct>100?91200:
(response_days>10?91201:
(penalty_pct>10?91202:
(eis_logged==0?91203:
(calc_attached==0?91204:
(pre_court_kept==0?91205:
(no_double_claim==0||counterparty_notified==0?91206:
(signed_qes==0?91207:
(pc_mode==2?101202:
(pc_mode==1?101201:101200)))))))));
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
(mn_mode==2?101182:
(mn_mode==1?101181:101180)))))))));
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
(es_mode==2?101122:
(es_mode==1?101121:101120)))))))));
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
=em_mode>2||notify_wd>30||scope_pct>200?91210:
(force_majeure_doc==0?91211:
(scope_pct>100?91212:
(notify_wd>1?91213:
(no_open_alt_ok==0?91214:
(price_justified==0?91215:
(eis_notice_ok==0||control_body_ok==0?91216:
(signed_qes==0?91217:
(em_mode==2?101212:
(em_mode==1?101211:101210)))))))));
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
(en_mode==2?101142:
(en_mode==1?101141:101140)))))))));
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
=ex_mode>2||cooling_yrs>10||days_term>60?91320:
(no_affiliation==0?91321:
(cooling_yrs<2?91322:
(days_term<1||days_term>20?91323:
(no_interest_flag==0?91324:
(written_notice_ok==0?91325:
(conclusion_signed==0||eis_attached==0?91326:
(signed_qes==0?91327:
(ex_mode==2?101322:
(ex_mode==1?101321:101320)))))))));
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
(rev_mode==2?100872:
(rev_mode==1?100871:100870))))))))));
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
(fx_mode==2?101162:
(fx_mode==1?101161:101160)))))))));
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
(jp_mode==2?101012:
(jp_mode==1?101011:101010)))))))));
fn ts_life_cycle_contract_art34_16(
lc_mode:int,
term_years:int,
warranty_years:int,
pp1087_listed:int,
separate_cost_ok:int,
tco_calculated:int,
budget_confirmed:int,
kpi_attached:int,
signed_qes:int
)->int
ensures result>=91130&&result<=101132
=lc_mode>2||term_years>50||warranty_years>30?91130:
(pp1087_listed==0?91131:
(term_years<3||term_years>30?91132:
(warranty_years<2?91133:
(separate_cost_ok==0?91134:
(tco_calculated==0?91135:
(budget_confirmed==0||kpi_attached==0?91136:
(signed_qes==0?91137:
(lc_mode==2?101132:
(lc_mode==1?101131:101130)))))))));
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
(nt_mode==2?100942:
(nt_mode==1?100941:100940))))))));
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
(ob_mode==2?100922:
(ob_mode==1?100921:100920))))))));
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
=oc_mode>2||invest_mln>50000||term_years>30?91050:
(invest_mln<100?91051:
(term_years<1||term_years>10?91052:
(rf_localization==0?91053:
(winner_by_contest==0?91054:
(min_invest_secured==0?91055:
(in_offset_registry==0||annual_report_ok==0?91056:
(signed_qes==0?91057:
(oc_mode==2?101052:
(oc_mode==1?101051:101050)))))))));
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
(ps_mode==2?100982:
(ps_mode==1?100981:100980)))))))));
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
=pf_mode>2||index_pct>200||cap_growth_pct>100?91250:
(pp19_allowed==0?91251:
(index_pct<80||index_pct>130?91252:
(cap_growth_pct>30?91253:
(formula_transparent==0?91254:
(lbo_confirmed==0?91255:
(no_hidden_markup==0||eis_published==0?91256:
(signed_qes==0?91257:
(pf_mode==2?101252:
(pf_mode==1?101251:101250)))))))));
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
=ab_mode>2||quorum_bp>10000||dissent_cnt>20?92440:
((ab_mode==1&&quorum_bp<7500)||(ab_mode!=1&&quorum_bp<5000)?92441:
(dissent_cnt>2?92442:
(chair_present==0?92443:
(external_expert_ok==0?92444:
(protocol_dated==0?92445:
(defects_logged==0||eis_attached==0?92446:
(signed_qes==0?92447:
(ab_mode==2?102442:
(ab_mode==1?102441:102440)))))))));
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
=ad_mode>2||resp_days>90||defect_cnt>100?92270:
((ad_mode==1&&resp_days>5)||(ad_mode==0&&resp_days>10)||(ad_mode==2&&resp_days>20)?92271:
((ad_mode!=2&&defect_cnt==0)||(ad_mode==2&&defect_cnt>0)?92272:
(notice_in_writing==0?92273:
(photo_evidence==0?92274:
(commission_act==0?92275:
(deadline_met==0||eis_logged==0?92276:
(signed_qes==0?92277:
(ad_mode==2?102272:
(ad_mode==1?102271:102270)))))))));
fn ts_proc_223fz_advance_guarantee_v115(
ag_mode:int,
adv_bp:int,
cov_bp:int,
bank_in_registry:int,
offset_schedule_ok:int,
irrevocable_ok:int,
no_prior_default:int,
eis_attached:int,
signed_qes:int
)->int
ensures result>=92340&&result<=102342
=ag_mode>2||adv_bp>10000||cov_bp>15000?92340:
((ag_mode==0&&adv_bp>3000)||(ag_mode==1&&adv_bp>5000)||(ag_mode==2&&adv_bp>8000)?92341:
(cov_bp<10000?92342:
(bank_in_registry==0?92343:
(offset_schedule_ok==0?92344:
(irrevocable_ok==0?92345:
(no_prior_default==0||eis_attached==0?92346:
(signed_qes==0?92347:
(ag_mode==2?102342:
(ag_mode==1?102341:102340)))))))));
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
=ap_mode>2||adv_pct>120||sec_pct>120?91530:
(pos_allows==0?91531:
((ap_mode==0&&adv_pct>30)||(ap_mode==1&&adv_pct>50)||(ap_mode==2&&adv_pct>80)?91532:
(sec_pct<adv_pct||sec_pct>100?91533:
(sec_verified==0?91534:
(treasury_account_ok==0?91535:
(milestone_schedule==0||target_spend_clause==0?91536:
(signed_qes==0?91537:
(ap_mode==2?101532:
(ap_mode==1?101531:101530)))))))));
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
(adv_mode==2?101732:
(adv_mode==1?101731:101730)))))))));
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
=adv_mode>2||offset_pct>100||overdue_days>120?92100:
((adv_mode==1&&offset_pct<100)||(adv_mode==0&&offset_pct<25)?92101:
(overdue_days>30||(adv_mode==2&&overdue_days>15)?92102:
(guarantee_active==0?92103:
(invoice_matched==0?92104:
(bank_demand_ok==0?92105:
(penalty_calc_ok==0||eis_updated==0?92106:
(signed_qes==0?92107:
(adv_mode==2?102102:
(adv_mode==1?102101:102100)))))))));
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
=plan_kind>2||pub_days>30||changes_pct>100?91850:
(approved_board==0?91851:
((plan_kind!=1&&pub_days>10)||(plan_kind==1&&pub_days>15)?91852:
((plan_kind==0&&changes_pct>15)||(plan_kind==1&&changes_pct>25)||(plan_kind==2&&changes_pct>10)?91853:
(eis_published==0?91854:
(okpd2_mapped==0?91855:
(budget_synced==0||sme_quota_met==0?91856:
(signed_qes==0?91857:
(plan_kind==2?101852:
(plan_kind==1?101851:101850)))))))));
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
=ac_mode>2||sim_bp>10000||uniq_ips>50?92480:
(sim_bp>8500?92481:
(uniq_ips<2?92482:
(no_shared_ubo==0?92483:
(no_shared_author==0?92484:
(price_step_normal==0?92485:
(timing_spread_ok==0||fas_cleared==0?92486:
(signed_qes==0?92487:
(ac_mode==2?102482:
(ac_mode==1?102481:102480)))))))));
fn ts_proc_223fz_anti_corruption_art3(
ac_mode:int,
risk_score:int,
review_days:int,
declaration_filed:int,
beneficiary_verified:int,
no_kinship_conflict:int,
compliance_signed:int,
audit_logged:int,
signed_qes:int
)->int
ensures result>=91520&&result<=101522
=ac_mode>2||risk_score>120||review_days>30?91520:
(declaration_filed==0?91521:
((ac_mode==0&&risk_score>25)||(ac_mode==1&&risk_score>35)||(ac_mode==2&&risk_score>20)?91522:
(review_days>5?91523:
(beneficiary_verified==0?91524:
(no_kinship_conflict==0?91525:
(compliance_signed==0||audit_logged==0?91526:
(signed_qes==0?91527:
(ac_mode==2?101522:
(ac_mode==1?101521:101520)))))))));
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
(ad_tier==2?101802:
(ad_tier==1?101801:101800)))))))));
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
=ea_mode>2||bid_days>40||step_bps>100?91380:
(sme_only_ok==0?91381:
((ea_mode==1&&bid_days<15)||(ea_mode!=1&&bid_days<7)?91382:
(step_bps<5||step_bps>50?91383:
(etp_accredited==0?91384:
(no_extra_req==0?91385:
(eis_published==0||protocol_signed==0?91386:
(signed_qes==0?91387:
(ea_mode==2?101382:
(ea_mode==1?101381:101380)))))))));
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
=trail_mode>2||cov_pct>100||gap_cnt>50?92190:
((trail_mode==2&&cov_pct<100)||(trail_mode!=2&&cov_pct<95)?92191:
(gap_cnt>0?92192:
(seq_monotonic==0?92193:
(hash_chain_ok==0?92194:
(timestamp_ok==0?92195:
(worm_locked==0||eis_mirrored==0?92196:
(signed_qes==0?92197:
(trail_mode==2?102192:
(trail_mode==1?102191:102190)))))))));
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
=aud_mode>2||event_count>500||gap_hours>72?92010:
((aud_mode==1&&event_count<10)||(aud_mode!=1&&event_count<5)?92011:
((aud_mode==1&&gap_hours>12)||(aud_mode!=1&&gap_hours>24)?92012:
(actor_id_logged==0?92013:
(timestamp_utc_ok==0?92014:
(hash_chain_intact==0?92015:
(attachments_bound==0||export_ready==0?92016:
(signed_qes==0?92017:
(aud_mode==2?102012:
(aud_mode==1?102011:102010)))))))));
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
=esc_mode>2||reserve_pct>100||lock_days>365?92080:
((esc_mode==2&&reserve_pct<30)||(esc_mode!=2&&reserve_pct<15)?92081:
(lock_days>180||(esc_mode==0&&lock_days>90)?92082:
(bank_accredited==0?92083:
(treasury_id_ok==0?92084:
(counterparty_verified==0?92085:
(target_code_ok==0||statement_synced==0?92086:
(signed_qes==0?92087:
(esc_mode==2?102082:
(esc_mode==1?102081:102080)))))))));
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
=be_mode>2||release_bp>10000||hold_days>365?92550:
(release_bp==0?92551:
((be_mode==2&&hold_days<30)||(be_mode==1&&hold_days<5)?92552:
(bank_accredited==0?92553:
(no_lien_freeze==0?92554:
(trigger_doc_ok==0?92555:
(beneficiary_match==0||eis_reconciled==0?92556:
(signed_qes==0?92557:
(be_mode==2?102552:
(be_mode==1?102551:102550)))))))));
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
=bg_kind>2||cover_pct>100||extra_days>120?91740:
(bank_approved==0?91741:
((bg_kind==0&&(cover_pct<1||cover_pct>5))||(bg_kind==1&&(cover_pct<5||cover_pct>30))||(bg_kind==2&&(cover_pct<1||cover_pct>10))?91742:
((bg_kind!=2&&extra_days<30)||(bg_kind==2&&extra_days<60)?91743:
(irrevocable==0?91744:
(registry_eis_ok==0?91745:
(payout_5wd_ok==0||no_forbidden_terms==0?91746:
(signed_qes==0?91747:
(bg_kind==2?101742:
(bg_kind==1?101741:101740)))))))));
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
=cl_mode>2||reply_days>30||req_cnt>10?91590:
(pos_allows==0?91591:
((cl_mode==0&&(reply_days<1||reply_days>3))||(cl_mode==1&&(reply_days<1||reply_days>5))||(cl_mode==2&&(reply_days<2||reply_days>7))?91592:
(req_cnt<1||(cl_mode==0&&req_cnt>3)||(cl_mode!=0&&req_cnt>2)?91593:
(no_essence_change==0?91594:
(equal_terms_ok==0?91595:
(before_deadline==0||eis_logged==0?91596:
(signed_qes==0?91597:
(cl_mode==2?101592:
(cl_mode==1?101591:101590)))))))));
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
=clar_mode>2||req_days_before>30||resp_days>15?91880:
((clar_mode==0&&req_days_before<3)||(clar_mode==2&&req_days_before<5)?91881:
((clar_mode==0&&resp_days>3)||(clar_mode==1&&resp_days>2)||(clar_mode==2&&resp_days>3)?91882:
(anonymous_pub==0?91883:
(eis_published==0?91884:
(scope_no_alter==0?91885:
(deadline_ok==0||archive_logged==0?91886:
(signed_qes==0?91887:
(clar_mode==2?101882:
(clar_mode==1?101881:101880)))))))));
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
=comm_mode>2||quorum_pct>100||protocol_days>30?91860:
(members_present==0?91861:
((comm_mode==1&&quorum_pct<75)||(comm_mode!=1&&quorum_pct<50)?91862:
((comm_mode==0&&protocol_days>3)||(comm_mode==1&&protocol_days>5)||(comm_mode==2&&protocol_days>2)?91863:
(conflict_free==0?91864:
(chair_signed==0?91865:
(eis_logged==0||video_archived==0?91866:
(signed_qes==0?91867:
(comm_mode==2?101862:
(comm_mode==1?101861:101860)))))))));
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
(eval_mode==2?101422:
(eval_mode==1?101421:101420)))))))));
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
=eval_mode>2||weight_sum>150||non_price_pct>100?92000:
(weight_sum!=100?92001:
((eval_mode==0&&non_price_pct>30)||(eval_mode==1&&non_price_pct>50)||(eval_mode==2&&non_price_pct>70)?92002:
(criteria_published==0?92003:
(formula_objective==0?92004:
(scores_documented==0?92005:
(no_tie_unresolved==0||protocol_signed==0?92006:
(signed_qes==0?92007:
(eval_mode==2?102002:
(eval_mode==1?102001:102000)))))))));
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
=ext_kind>2||new_days>60||changes_cnt>10?91820:
(eis_updated==0?91821:
((ext_kind==0&&new_days<3)||(ext_kind==1&&new_days<7)||(ext_kind==2&&new_days<15)?91822:
(changes_cnt<1||changes_cnt>5?91823:
(notice_sent==0?91824:
(no_late_cut==0?91825:
(docs_versioned==0||etp_synced==0?91826:
(signed_qes==0?91827:
(ext_kind==2?101822:
(ext_kind==1?101821:101820)))))))));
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
=pr_mode>2||pub_days>30||quorum_pct>100?91620:
(bids_logged==0?91621:
(pub_days<1||pub_days>3?91622:
((pr_mode!=2&&quorum_pct<50)||(pr_mode==2&&quorum_pct<67)?91623:
(reject_reasons_ok==0?91624:
(scores_recorded==0?91625:
(commission_ok==0||eis_published==0?91626:
(signed_qes==0?91627:
(pr_mode==2?101622:
(pr_mode==1?101621:101620)))))))));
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
=rej_mode>2||reason_code>10||notice_days>15?91940:
(reason_code==0||reason_code>7?91941:
((rej_mode==1&&notice_days>2)||(rej_mode!=1&&notice_days>3)?91942:
(clause_cited==0?91943:
(evidence_attached==0?91944:
(commission_voted==0?91945:
(eis_published==0||bidder_notified==0?91946:
(signed_qes==0?91947:
(rej_mode==2?101942:
(rej_mode==1?101941:101940)))))))));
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
=br_mode>2||return_workdays>60||unblock_hours>120?91650:
(no_forfeit_event==0?91651:
(return_workdays<1||(br_mode<2&&return_workdays>5)||(br_mode==2&&return_workdays>3)?91652:
((br_mode<2&&unblock_hours>24)||(br_mode==2&&unblock_hours>12)?91653:
(protocol_final==0?91654:
(contract_signed_or_cancel==0?91655:
(spec_acct_ok==0||etp_unblocked==0?91656:
(signed_qes==0?91657:
(br_mode==2?101652:
(br_mode==1?101651:101650)))))))));
fn ts_proc_223fz_bid_security_v114(
bs_mode:int,
sec_bp:int,
release_days:int,
nmc_threshold_met:int,
bank_authorized:int,
validity_buffer_ok:int,
no_forfeiture_flag:int,
etp_confirmed:int,
signed_qes:int
)->int
ensures result>=92320&&result<=102322
=bs_mode>2||sec_bp>1000||release_days>60?92320:
(sec_bp<50||sec_bp>500?92321:
((bs_mode==0&&release_days>1)||(bs_mode!=0&&release_days>5)?92322:
(nmc_threshold_met==0?92323:
(bank_authorized==0?92324:
(validity_buffer_ok==0?92325:
(no_forfeiture_flag==0||etp_confirmed==0?92326:
(signed_qes==0?92327:
(bs_mode==2?102322:
(bs_mode==1?102321:102320)))))))));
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
=bw_mode>2||hours_to_close>720||prior_changes>10?91600:
(pos_allows==0?91601:
((bw_mode==0&&hours_to_close<1)||(bw_mode==1&&hours_to_close<2)||(bw_mode==2&&hours_to_close>0)?91602:
((bw_mode!=1&&prior_changes>0)||(bw_mode==1&&prior_changes>3)?91603:
(written_notice==0?91604:
(auth_sig_ok==0?91605:
(no_forfeit_flag==0||etp_logged==0?91606:
(signed_qes==0?91607:
(bw_mode==2?101602:
(bw_mode==1?101601:101600)))))))));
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
=cl_mode>2||notice_days>60||invite_cnt>20?91350:
(basis_verified==0?91351:
((cl_mode==2&&notice_days<7)||(cl_mode!=2&&notice_days<15)?91352:
(invite_cnt<2||invite_cnt>10?91353:
(spec_etp_ok==0?91354:
(no_open_eis_leak==0?91355:
(clearance_ok==0||protocol_closed==0?91356:
(signed_qes==0?91357:
(cl_mode==2?101352:
(cl_mode==1?101351:101350)))))))));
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
=fc_mode>2||delay_days>120||grounds_code>10?91410:
(standing_ok==0?91411:
((fc_mode==0&&delay_days>0)||(fc_mode==1&&delay_days>10)||(fc_mode==2&&delay_days>90)?91412:
(grounds_code<1||grounds_code>6?91413:
(suspend_ordered==0?91414:
(notice_attached==0?91415:
(eis_published==0||fas_deadline_ok==0?91416:
(signed_qes==0?91417:
(fc_mode==2?101412:
(fc_mode==1?101411:101410)))))))));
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
=cmp_stage>2||days_elapsed>60||claim_points>20?91720:
(has_interest==0?91721:
((cmp_stage!=2&&days_elapsed>10)||(cmp_stage==2&&days_elapsed>15)?91722:
(claim_points<1||claim_points>10?91723:
(docs_attached==0?91724:
(not_duplicate==0?91725:
(jurisdiction_ok==0||no_court_stay==0?91726:
(signed_qes==0?91727:
(cmp_stage==2?101722:
(cmp_stage==1?101721:101720)))))))));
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
=ec_mode>2||bid_days>45||stages_cnt>5?91390:
(sme_only_ok==0?91391:
((ec_mode==0&&bid_days<7)||(ec_mode!=0&&bid_days<15)?91392:
(stages_cnt<1||stages_cnt>3?91393:
(criteria_ok==0?91394:
(etp_accredited==0?91395:
(eis_published==0||final_prot_ok==0?91396:
(signed_qes==0?91397:
(ec_mode==2?101392:
(ec_mode==1?101391:101390)))))))));
fn ts_proc_223fz_contract_amend_art4_5(
am_mode:int,
eis_delay_days:int,
delta_pct:int,
position_allows:int,
addendum_signed:int,
justification_ok:int,
budget_ok:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91430&&result<=101432
=am_mode>2||eis_delay_days>30||delta_pct>100?91430:
(position_allows==0?91431:
(eis_delay_days>10?91432:
((am_mode==0&&delta_pct>30)||(am_mode==1&&delta_pct>50)||(am_mode==2&&delta_pct>0)?91433:
(addendum_signed==0?91434:
(justification_ok==0?91435:
(budget_ok==0||eis_published==0?91436:
(signed_qes==0?91437:
(am_mode==2?101432:
(am_mode==1?101431:101430)))))))));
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
=ar_mode>2||retain_years>20||export_hours>240?91630:
(index_complete==0?91631:
((ar_mode==0&&(retain_years<3||retain_years>10))||(ar_mode==1&&(retain_years<5||retain_years>15))||(ar_mode==2&&(retain_years<1||retain_years>10))?91632:
((ar_mode==0&&export_hours>72)||(ar_mode==1&&export_hours>120)||(ar_mode==2&&(export_hours<1||export_hours>24))?91633:
(checksum_valid==0?91634:
(qes_preserved==0?91635:
(access_ctrl_ok==0||backup_verified==0?91636:
(signed_qes==0?91637:
(ar_mode==2?101632:
(ar_mode==1?101631:101630)))))))));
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
=ca_mode>2||retain_yr>20||miss_docs>10?92470:
((ca_mode==1&&retain_yr<10)||(ca_mode!=1&&retain_yr<5)?92471:
(miss_docs>0?92472:
(eis_closed==0?92473:
(bond_released==0?92474:
(penalties_settled==0?92475:
(warranty_logged==0||checksum_sealed==0?92476:
(signed_qes==0?92477:
(ca_mode==2?102472:
(ca_mode==1?102471:102470)))))))));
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
=arc_mode>2||retain_years>20||audit_age_days>400?91990:
((arc_mode==1&&retain_years<10)||(arc_mode!=1&&retain_years<5)?91991:
((arc_mode==2&&audit_age_days>180)||(arc_mode!=2&&audit_age_days>365)?91992:
(index_complete==0?91993:
(sha256_verified==0?91994:
(qes_timestamp_ok==0?91995:
(access_acl_set==0||offsite_backup_ok==0?91996:
(signed_qes==0?91997:
(arc_mode==2?101992:
(arc_mode==1?101991:101990)))))))));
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
=close_mode>2||eis_days>30||unpaid_pct>100?91830:
(all_acts_signed==0?91831:
((close_mode!=2&&eis_days>10)||(close_mode==2&&eis_days>15)?91832:
((close_mode==0&&unpaid_pct>0)||(close_mode==1&&unpaid_pct>5)?91833:
(payments_reconciled==0?91834:
(penalties_settled==0?91835:
(security_returned==0||archive_stored==0?91836:
(signed_qes==0?91837:
(close_mode==2?101832:
(close_mode==1?101831:101830)))))))));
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
=pen_kind>2||overdue_days>365||cap_pct>100?91770:
(claim_sent==0?91771:
(pen_kind==0&&overdue_days<1?91772:
((pen_kind!=1&&cap_pct>10)||(pen_kind==1&&cap_pct>5)?91773:
(calc_attached==0?91774:
(rate_key_ok==0?91775:
(offset_allowed==0||eis_logged==0?91776:
(signed_qes==0?91777:
(pen_kind==2?101772:
(pen_kind==1?101771:101770)))))))));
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
=cr_mode>2||send_days>30||items_cnt>100?91400:
(origin_country_ok==0?91401:
((cr_mode==0&&(send_days<1||send_days>3))||(cr_mode!=0&&(send_days<1||send_days>10))?91402:
(items_cnt<1||items_cnt>50?91403:
(notice_linked==0?91404:
(price_verified==0?91405:
(eis_synced==0||no_overdue_flag==0?91406:
(signed_qes==0?91407:
(cr_mode==2?101402:
(cr_mode==1?101401:101400)))))))));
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
=cr_mode>2||lag_days>60||docs_cnt>50?92310:
((cr_mode==0&&lag_days>3)||(cr_mode!=0&&lag_days>10)?92311:
(docs_cnt==0?92312:
(okpd2_matched==0?92313:
(supplier_inn_ok==0?92314:
(price_matched==0?92315:
(no_draft_errors==0||eis_receipt_ok==0?92316:
(signed_qes==0?92317:
(cr_mode==2?102312:
(cr_mode==1?102311:102310)))))))));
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
=fx_mode>2||hedge_pct>100||drift_bp>5000?92120:
((fx_mode==2&&hedge_pct<70)||(fx_mode==1&&hedge_pct<50)?92121:
(drift_bp>1500||(fx_mode==0&&drift_bp>500)?92122:
(cbr_rate_linked==0?92123:
(treasury_ok==0?92124:
(bank_hedge_ok==0?92125:
(limit_approved==0||eis_disclosed==0?92126:
(signed_qes==0?92127:
(fx_mode==2?102122:
(fx_mode==1?102121:102120)))))))));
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
=cust_mode>2||doc_pct>100||hold_days>60?92130:
((cust_mode==0&&doc_pct<100)||(cust_mode!=0&&doc_pct<90)?92131:
(hold_days>30||(cust_mode==0&&hold_days>14)?92132:
(hs_code_ok==0?92133:
(coo_valid==0?92134:
(duty_paid==0?92135:
(cert_conformity==0||broker_signed==0?92136:
(signed_qes==0?92137:
(cust_mode==2?102132:
(cust_mode==1?102131:102130)))))))));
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
=kii_mode>2||patch_pct>100||audit_days>365?92170:
((kii_mode==2&&patch_pct<100)||(kii_mode!=2&&patch_pct<95)?92171:
(audit_days>180||(kii_mode==2&&audit_days>90)?92172:
(fstec_cert_ok==0?92173:
(fsb_crypto_ok==0?92174:
(soc_connected==0?92175:
(backup_isolated==0||ir_plan_ok==0?92176:
(signed_qes==0?92177:
(kii_mode==2?102172:
(kii_mode==1?102171:102170)))))))));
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
=cy_mode>2||vuln_cnt>50||patch_days>90?92510:
(vuln_cnt>0?92511:
((cy_mode==2&&patch_days>7)||(cy_mode==1&&patch_days>14)||(cy_mode==0&&patch_days>30)?92512:
(fstec_cert_ok==0?92513:
(fsb_crypto_ok==0?92514:
(data_local_ru==0?92515:
(soc_monitoring==0||incident_sla_ok==0?92516:
(signed_qes==0?92517:
(cy_mode==2?102512:
(cy_mode==1?102511:102510)))))))));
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
=pd_mode>2||enc_pct>100||ret_months>120?92160:
((pd_mode!=0&&enc_pct<100)||(pd_mode==0&&enc_pct<90)?92161:
(ret_months==0||(pd_mode==1&&ret_months>36)?92162:
(ru_localized==0?92163:
(rkn_notified==0?92164:
(consent_signed==0?92165:
(dpo_appointed==0||access_logged==0?92166:
(signed_qes==0?92167:
(pd_mode==2?102162:
(pd_mode==1?102161:102160)))))))));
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
=disp_mode>2||evidence_pct>100||resp_days>90?92110:
((disp_mode==2&&evidence_pct<95)||(disp_mode!=2&&evidence_pct<80)?92111:
(resp_days>30||(disp_mode==0&&resp_days>15)?92112:
(legal_signed==0?92113:
(notice_sent==0?92114:
(quantum_verified==0?92115:
(board_approved==0||eis_recorded==0?92116:
(signed_qes==0?92117:
(disp_mode==2?102112:
(disp_mode==1?102111:102110)))))))));
fn ts_proc_223fz_e_store_sme_art3_4(
es_mode:int,
price_mln:int,
post_wd:int,
sme_registry_ok:int,
etp_accredited:int,
no_split_flag:int,
protocol_ok:int,
eis_linked:int,
signed_qes:int
)->int
ensures result>=91340&&result<=101342
=es_mode>2||price_mln>50||post_wd>10?91340:
(sme_registry_ok==0?91341:
(price_mln<1||price_mln>20?91342:
(post_wd<1||post_wd>5?91343:
(etp_accredited==0?91344:
(no_split_flag==0?91345:
(protocol_ok==0||eis_linked==0?91346:
(signed_qes==0?91347:
(es_mode==2?101342:
(es_mode==1?101341:101340)))))))));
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
=rep_mode>2||report_day>31||amend_count>10?91930:
((rep_mode!=2&&report_day>10)||(rep_mode==2&&report_day>20)?91931:
(amend_count>3?91932:
(registry_synced==0?91933:
(totals_reconciled==0?91934:
(sme_split_ok==0?91935:
(nat_regime_ok==0||eis_accepted==0?91936:
(signed_qes==0?91937:
(rep_mode==2?101932:
(rep_mode==1?101931:101930)))))))));
fn ts_proc_223fz_electronic_acceptance_art3_4(
ea_mode:int,
accept_days:int,
pay_days:int,
doc_eis_submitted:int,
no_defects_flag:int,
qty_matches:int,
quality_cert_ok:int,
commission_signed:int,
signed_qes:int
)->int
ensures result>=91470&&result<=101472
=ea_mode>2||accept_days>30||pay_days>30?91470:
(doc_eis_submitted==0?91471:
(accept_days>20?91472:
(pay_days>7?91473:
(no_defects_flag==0?91474:
(qty_matches==0?91475:
(quality_cert_ok==0||commission_signed==0?91476:
(signed_qes==0?91477:
(ea_mode==2?101472:
(ea_mode==1?101471:101470)))))))));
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
=acc_mode>2||match_pct>100||delay_days>60?92090:
((acc_mode==1&&match_pct<100)||(acc_mode!=1&&match_pct<95)?92091:
(delay_days>20||(acc_mode==2&&delay_days>10)?92092:
(spec_ok==0?92093:
(qty_ok==0?92094:
(serial_ok==0?92095:
(marking_ok==0||eis_upd_sent==0?92096:
(signed_qes==0?92097:
(acc_mode==2?102092:
(acc_mode==1?102091:102090)))))))));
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
=ea_mode>2||match_bp>10000||delay_days>60?92450:
(match_bp<9950?92451:
((ea_mode==2&&delay_days>10)||(ea_mode!=2&&delay_days>20)?92452:
(schema_xsd_ok==0?92453:
(vat_code_ok==0?92454:
(okpd2_matched==0?92455:
(counterparty_qes==0||customer_qes==0?92456:
(archive_locked==0?92457:
(ea_mode==2?102452:
(ea_mode==1?102451:102450)))))))));
fn ts_proc_223fz_electronic_act_v86(
act_kind:int,
sign_days:int,
defect_cnt:int,
eis_doc_linked:int,
qty_matches:int,
price_matches:int,
vat_code_ok:int,
commission_ok:int,
signed_qes:int
)->int
ensures result>=91760&&result<=101762
=act_kind>2||sign_days>30||defect_cnt>20?91760:
(eis_doc_linked==0?91761:
((act_kind==0&&sign_days>7)||(act_kind==1&&sign_days>15)||(act_kind==2&&sign_days>10)?91762:
(defect_cnt>0?91763:
(qty_matches==0?91764:
(price_matches==0?91765:
(vat_code_ok==0||commission_ok==0?91766:
(signed_qes==0?91767:
(act_kind==2?101762:
(act_kind==1?101761:101760)))))))));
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
=ei_mode>2||submit_days>60||review_days>60?91610:
(contract_linked==0?91611:
((ei_mode==0&&(submit_days<1||submit_days>5))||(ei_mode==1&&(submit_days<1||submit_days>10))||(ei_mode==2&&(submit_days<1||submit_days>7))?91612:
((ei_mode==1&&(review_days<1||review_days>15))||(ei_mode!=1&&(review_days<1||review_days>10))?91613:
(vat_code_ok==0?91614:
(sum_matches_ok==0?91615:
(docs_attached==0||eis_accepted==0?91616:
(signed_qes==0?91617:
(ei_mode==2?101612:
(ei_mode==1?101611:101610)))))))));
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
=inv_mode>2||issue_days>30||vat_rate_code>5?91980:
((inv_mode!=2&&issue_days>5)||(inv_mode==2&&issue_days>10)?91981:
(vat_rate_code==5?91982:
(xml_schema_ok==0?91983:
(edo_roaming_ok==0?91984:
(po_matched==0?91985:
(marking_codes_ok==0||buyer_accepted==0?91986:
(signed_qes==0?91987:
(inv_mode==2?101982:
(inv_mode==1?101981:101980)))))))));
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
=ep_mode>2||avail_pct>120||resp_sec>120?91510:
(ep_accredited==0?91511:
(avail_pct<99||avail_pct>100?91512:
((ep_mode<2&&resp_sec>10)||(ep_mode==2&&resp_sec>30)?91513:
(gis_ekp_ok==0?91514:
(bid_encrypted==0?91515:
(time_sync_ok==0||audit_log_ok==0?91516:
(signed_qes==0?91517:
(ep_mode==2?101512:
(ep_mode==1?101511:101510)))))))));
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
=esc_mode>2||savings_pct>80||payback_years>15?92020:
((esc_mode==0&&savings_pct<25)||(esc_mode!=0&&savings_pct<15)?92021:
((esc_mode==0&&payback_years>7)||(esc_mode!=0&&payback_years>10)?92022:
(baseline_audited==0?92023:
(metering_installed==0?92024:
(tariff_indexed==0?92025:
(share_split_set==0||eis_registered==0?92026:
(signed_qes==0?92027:
(esc_mode==2?102022:
(esc_mode==1?102021:102020)))))))));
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
=es_mode>2||savings_bp>8000||payback_mo>180?92400:
((es_mode==0&&savings_bp<2000)||(es_mode==1&&savings_bp<1000)||(es_mode==2&&savings_bp<500)?92401:
(payback_mo==0||payback_mo>120?92402:
(baseline_audited==0?92403:
(metering_calibrated==0?92404:
(weather_normalized==0?92405:
(savings_insured==0||eis_report_ok==0?92406:
(signed_qes==0?92407:
(es_mode==2?102402:
(es_mode==1?102401:102400)))))))));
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
=esg_mode>2||esg_score>100||emission_idx>200?92200:
((esg_mode==1&&esg_score<85)||(esg_mode!=1&&esg_score<70)?92201:
(emission_idx>110||(esg_mode==1&&emission_idx>85)?92202:
(eco_cert_ok==0?92203:
(labor_safe_ok==0?92204:
(anti_bribe_ok==0?92205:
(waste_plan_ok==0||report_verified==0?92206:
(signed_qes==0?92207:
(esg_mode==2?102202:
(esg_mode==1?102201:102200)))))))));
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
=esg_mode>2||esg_score>100||co2_delta_bp>10000?92500:
((esg_mode==1&&esg_score<70)||(esg_mode!=1&&esg_score<60)?92501:
(esg_mode!=2&&co2_delta_bp<1000?92502:
(iso14001_valid==0?92503:
(recycling_plan_ok==0?92504:
(labor_rights_ok==0?92505:
(local_content_ok==0||audit_verified==0?92506:
(signed_qes==0?92507:
(esg_mode==2?102502:
(esg_mode==1?102501:102500)))))))));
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
=eval_mode>2||price_weight>100||nonprice_weight>100?91790:
(formula_disclosed==0?91791:
((eval_mode==0&&(price_weight<60||price_weight>90))||(eval_mode==1&&(price_weight<30||price_weight>59))||(eval_mode==2&&(price_weight<10||price_weight>29))?91792:
(price_weight+nonprice_weight!=100?91793:
(thresholds_clear==0?91794:
(no_subjective_cap==0?91795:
(evidence_list_ok==0||eis_doc_published==0?91796:
(signed_qes==0?91797:
(eval_mode==2?101792:
(eval_mode==1?101791:101790)))))))));
fn ts_proc_223fz_fas_appeal_v116(
fa_mode:int,
days_elapsed:int,
claim_items:int,
standing_ok:int,
grounds_documented:int,
eis_stay_logged:int,
customer_notified:int,
dossier_complete:int,
signed_qes:int
)->int
ensures result>=92360&&result<=102362
=fa_mode>2||days_elapsed>90||claim_items>30?92360:
((fa_mode==0&&days_elapsed>10)||(fa_mode==1&&days_elapsed>10)||(fa_mode==2&&days_elapsed>30)?92361:
(claim_items==0?92362:
(standing_ok==0?92363:
(grounds_documented==0?92364:
(eis_stay_logged==0?92365:
(customer_notified==0||dossier_complete==0?92366:
(signed_qes==0?92367:
(fa_mode==2?102362:
(fa_mode==1?102361:102360)))))))));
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
=fm_mode>2||notice_days>60||ext_days>365?92540:
(notice_days>10?92541:
((fm_mode==0&&ext_days>180)||(fm_mode==1&&ext_days>240)||(fm_mode==2&&ext_days>120)?92542:
(tpp_cert_valid==0?92543:
(causal_link_proven==0?92544:
(mitigation_logged==0?92545:
(no_prior_default==0||addendum_drafted==0?92546:
(signed_qes==0?92547:
(fm_mode==2?102542:
(fm_mode==1?102541:102540)))))))));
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
=fw_mode>2||term_months>120||calloff_days>30?91560:
(max_price_fixed==0?91561:
(term_months<1||(fw_mode==0&&term_months>36)||(fw_mode==1&&term_months>60)||(fw_mode==2&&term_months>48)?91562:
((fw_mode!=1&&calloff_days>5)||(fw_mode==1&&calloff_days>10)?91563:
(unit_prices_fixed==0?91564:
(order_form_ok==0?91565:
(eis_published==0||volume_cap_ok==0?91566:
(signed_qes==0?91567:
(fw_mode==2?101562:
(fw_mode==1?101561:101560)))))))));
fn ts_proc_223fz_framework_contract_v91(
fw_mode:int,
util_pct:int,
term_months:int,
price_list_ok:int,
limit_within:int,
order_authorized:int,
budget_reserved:int,
eis_synced:int,
signed_qes:int
)->int
ensures result>=91870&&result<=101872
=fw_mode>2||util_pct>150||term_months>60?91870:
(price_list_ok==0?91871:
(util_pct>100?91872:
((fw_mode==0&&term_months>24)||(fw_mode==1&&term_months>36)||(fw_mode==2&&term_months>48)?91873:
(limit_within==0?91874:
(order_authorized==0?91875:
(budget_reserved==0||eis_synced==0?91876:
(signed_qes==0?91877:
(fw_mode==2?101872:
(fw_mode==1?101871:101870)))))))));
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
=fo_mode>2||util_bp>12000||lead_days>90?92410:
(util_bp>10000?92411:
((fo_mode==2&&lead_days>30)||(fo_mode!=2&&lead_days>15)?92412:
(term_active==0?92413:
(unit_price_locked==0?92414:
(cap_not_exceeded==0?92415:
(rotation_fair==0||eis_logged==0?92416:
(signed_qes==0?92417:
(fo_mode==2?102412:
(fo_mode==1?102411:102410)))))))));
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
=iq_mode>2||dom_bp>10000||min_bp>10000?92390:
(min_bp==0?92392:
(dom_bp<min_bp?92391:
(gisp_registry_ok==0?92393:
(eaeu_origin_ok==0?92394:
(okpd2_mapped==0?92395:
(annual_report_ready==0||eis_published==0?92396:
(signed_qes==0?92397:
(iq_mode==2?102392:
(iq_mode==1?102391:102390)))))))));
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
=ig_mode>2||extra_days>90||amt_pct>50?91460:
(bank_approved==0?91461:
(extra_days<30?91462:
((ig_mode==0&&amt_pct>5)||(ig_mode==1&&amt_pct>30)||(ig_mode==2&&amt_pct>10)?91463:
(in_registry==0?91464:
(irrevocable==0?91465:
(no_unlawful_cond==0||payout_10wd==0?91466:
(signed_qes==0?91467:
(ig_mode==2?101462:
(ig_mode==1?101461:101460)))))))));
fn ts_proc_223fz_innovative_plan_art4(
ip_mode:int,
horizon_yrs:int,
sme_share_pct:int,
criteria_verified:int,
form_pp932_ok:int,
no_period_gap:int,
eis_published:int,
annual_updated:int,
signed_qes:int
)->int
ensures result>=91330&&result<=101332
=ip_mode>2||horizon_yrs>10||sme_share_pct>100?91330:
(criteria_verified==0?91331:
(horizon_yrs<5||horizon_yrs>7?91332:
(sme_share_pct<10?91333:
(form_pp932_ok==0?91334:
(no_period_gap==0?91335:
(eis_published==0||annual_updated==0?91336:
(signed_qes==0?91337:
(ip_mode==2?101332:
(ip_mode==1?101331:101330)))))))));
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
=ib_mode>2||cover_bp>15000||deductible_bp>1000?92260:
((ib_mode==0&&cover_bp<10000)||(ib_mode==1&&cover_bp<5000)||(ib_mode==2&&cover_bp<11000)?92261:
((ib_mode==2&&deductible_bp>100)||(ib_mode!=2&&deductible_bp>300)?92262:
(insurer_licensed==0?92263:
(policy_active==0?92264:
(beneficiary_customer==0?92265:
(premium_paid==0||eis_attached==0?92266:
(signed_qes==0?92267:
(ib_mode==2?102262:
(ib_mode==1?102261:102260)))))))));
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
=ip_mode>2||loc_pct>100||term_months>120?92140:
((ip_mode==0&&loc_pct<85)||(ip_mode!=0&&loc_pct<70)?92141:
(term_months==0||(ip_mode==2&&term_months>36)?92142:
(registry_listed==0?92143:
(author_chain_ok==0?92144:
(escrow_source_ok==0?92145:
(no_encumbrance==0||rospatent_ok==0?92146:
(signed_qes==0?92147:
(ip_mode==2?102142:
(ip_mode==1?102141:102140)))))))));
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
=ip_mode>2||term_mo>180||royalty_bp>5000?92520:
(term_mo<12?92521:
((ip_mode==1&&royalty_bp>0)||(ip_mode!=1&&royalty_bp>2000)?92522:
(exclusive_or_perpetual==0?92523:
(source_escrow_ok==0?92524:
(third_party_cleared==0?92525:
(rospatent_filed==0||indemnity_capped==0?92526:
(signed_qes==0?92527:
(ip_mode==2?102522:
(ip_mode==1?102521:102520)))))))));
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
=jp_mode>2||members_cnt>60||lead_days>60?91550:
(agreement_signed==0?91551:
((jp_mode<2&&(members_cnt<2||members_cnt>50))||(jp_mode==2&&(members_cnt<2||members_cnt>30))?91552:
((jp_mode==0&&lead_days<15)||(jp_mode==1&&lead_days<7)||(jp_mode==2&&lead_days<10)?91553:
(roles_defined==0?91554:
(nmck_allocated==0?91555:
(common_object==0||eis_linked==0?91556:
(signed_qes==0?91557:
(jp_mode==2?101552:
(jp_mode==1?101551:101550)))))))));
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
=lcc_mode>2||span_years>30||om_share_pct>80?92040:
((lcc_mode==0&&(span_years<3||span_years>15))||(lcc_mode==1&&(span_years<5||span_years>25))||(lcc_mode==2&&(span_years<3||span_years>10))?92041:
((lcc_mode==0&&om_share_pct>50)||(lcc_mode==1&&om_share_pct>45)||(lcc_mode==2&&om_share_pct>60)?92042:
(tco_calculated==0?92043:
(sla_defined==0?92044:
(spares_plan_ok==0?92045:
(decommission_clause==0||eis_registered==0?92046:
(signed_qes==0?92047:
(lcc_mode==2?102042:
(lcc_mode==1?102041:102040)))))))));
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
=lcc_mode>2||opex_ratio_bp>10000||horizon_yr>50?92420:
((lcc_mode==0&&(horizon_yr<3||horizon_yr>15))||(lcc_mode==1&&(horizon_yr<10||horizon_yr>40))||(lcc_mode==2&&(horizon_yr<2||horizon_yr>10))?92421:
(opex_ratio_bp>8500?92422:
(capex_verified==0?92423:
(energy_cost_incl==0?92424:
(maint_cost_incl==0?92425:
(disposal_cost_incl==0||discount_rate_ok==0?92426:
(signed_qes==0?92427:
(lcc_mode==2?102422:
(lcc_mode==1?102421:102420)))))))));
fn ts_proc_223fz_localization_audit_v124(
loc_mode:int,
loc_points:int,
audit_age_mo:int,
registry_active:int,
eaeu_origin_ok:int,
bom_disclosed:int,
plant_inspected:int,
no_foreign_control:int,
signed_qes:int
)->int
ensures result>=92530&&result<=102532
=loc_mode>2||loc_points>200||audit_age_mo>48?92530:
((loc_mode==0&&loc_points<70)||(loc_mode==1&&loc_points<90)||(loc_mode==2&&loc_points<50)?92531:
(audit_age_mo>24?92532:
(registry_active==0?92533:
(eaeu_origin_ok==0?92534:
(bom_disclosed==0?92535:
(plant_inspected==0||no_foreign_control==0?92536:
(signed_qes==0?92537:
(loc_mode==2?102532:
(loc_mode==1?102531:102530)))))))));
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
=lp_mode>2||delay_hrs>720||penalty_bp>1500?92240:
((lp_mode==2&&delay_hrs>24)||(lp_mode==1&&delay_hrs>48)||(lp_mode==0&&delay_hrs>168)?92241:
(delay_hrs>12&&penalty_bp<100?92242:
(waybill_ok==0?92243:
(sla_notice_sent==0?92244:
(carrier_fault_logged==0?92245:
(demurrage_capped==0||eis_updated==0?92246:
(signed_qes==0?92247:
(lp_mode==2?102242:
(lp_mode==1?102241:102240)))))))));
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
=can_mode>2||days_before_close>30||publish_hours>72?91950:
((can_mode!=1&&days_before_close<1)?91951:
((can_mode==1&&publish_hours>48)||(can_mode!=1&&publish_hours>24)?91952:
(board_or_head_order==0?91953:
(reason_documented==0?91954:
(eis_updated==0?91955:
(etp_halted==0||security_released==0?91956:
(signed_qes==0?91957:
(can_mode==2?101952:
(can_mode==1?101951:101950)))))))));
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
=sec_mode>2||sec_pct>10||refund_days>30?91900:
((sec_mode==2&&sec_pct>2)||(sec_mode!=2&&sec_pct>5)?91901:
((sec_mode==0&&refund_days>5)||(sec_mode==1&&refund_days>7)||(sec_mode==2&&refund_days>3)?91902:
(amount_blocked==0?91903:
(bank_eligible==0?91904:
(eis_linked==0?91905:
(no_forfeit_event==0||released_on_time==0?91906:
(signed_qes==0?91907:
(sec_mode==2?101902:
(sec_mode==1?101901:101900)))))))));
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
=ls_mode>2||split_cnt>30||agg_nmc_k>500000?92330:
((ls_mode==0&&split_cnt>1)||(ls_mode==1&&split_cnt>5)||(ls_mode==2&&split_cnt>10)?92331:
((ls_mode==0&&agg_nmc_k>10000)||(ls_mode!=0&&agg_nmc_k>100000)?92332:
(okpd2_distinct_ok==0?92333:
(timing_gap_ok==0?92334:
(tech_separation_ok==0?92335:
(competition_preserved==0||legal_memo_ok==0?92336:
(signed_qes==0?92337:
(ls_mode==2?102332:
(ls_mode==1?102331:102330)))))))));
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
=lot_kind>2||repeat_cnt>20||window_days>365?91810:
(okpd2_distinct==0?91811:
((lot_kind==0&&repeat_cnt>2)||(lot_kind==1&&repeat_cnt>4)||(lot_kind==2&&repeat_cnt>6)?91812:
(window_days<30?91813:
(tech_independent==0?91814:
(budget_separate==0?91815:
(no_same_winner==0||fas_risk_cleared==0?91816:
(signed_qes==0?91817:
(lot_kind==2?101812:
(lot_kind==1?101811:101810)))))))));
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
=gate_mode>2||score_pct>100||open_findings>20?92050:
((gate_mode==2&&score_pct<95)||(gate_mode!=2&&score_pct<85)?92051:
(open_findings>0?92052:
(legal_ok==0?92053:
(finance_ok==0?92054:
(security_ok==0?92055:
(eis_sync_ok==0||archive_ready==0?92056:
(signed_qes==0?92057:
(gate_mode==2?102052:
(gate_mode==1?102051:102050)))))))));
fn ts_proc_223fz_monthly_registry_art4_19(
mr_mode:int,
submit_day:int,
contracts_cnt:int,
period_closed:int,
sums_verified:int,
single_sup_split_ok:int,
nat_regime_codes_ok:int,
eis_published:int,
signed_qes:int
)->int
ensures result>=91670&&result<=101672
=mr_mode>2||submit_day>31||contracts_cnt>10000?91670:
(period_closed==0?91671:
(submit_day<1||submit_day>10?91672:
(mr_mode==1&&contracts_cnt<1?91673:
(sums_verified==0?91674:
(single_sup_split_ok==0?91675:
(nat_regime_codes_ok==0||eis_published==0?91676:
(signed_qes==0?91677:
(mr_mode==2?101672:
(mr_mode==1?101671:101670)))))))));
fn ts_proc_223fz_monthly_report_art4_19(
mr_mode:int,
pub_day:int,
ru_quota_pct:int,
registry_synced:int,
addenda_included:int,
no_overdue_flag:int,
eis_published:int,
totals_reconciled:int,
signed_qes:int
)->int
ensures result>=91310&&result<=101312
=mr_mode>2||pub_day>31||ru_quota_pct>100?91310:
(registry_synced==0?91311:
(pub_day<1||pub_day>10?91312:
(mr_mode==2&&ru_quota_pct<50?91313:
(addenda_included==0?91314:
(no_overdue_flag==0?91315:
(eis_published==0||totals_reconciled==0?91316:
(signed_qes==0?91317:
(mr_mode==2?101312:
(mr_mode==1?101311:101310)))))))));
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
=nr_mode>2||share_pct>120||reg_months>60?91490:
(okpd2_checked==0?91491:
((nr_mode==0&&share_pct!=100)||(nr_mode==1&&(share_pct<50||share_pct>100))||(nr_mode==2&&(share_pct<1||share_pct>100))?91492:
(reg_months<1?91493:
(gisp_reg_ok==0?91494:
(eaeu_cert_ok==0?91495:
(price_pref_applied==0||no_exception_misuse==0?91496:
(signed_qes==0?91497:
(nr_mode==2?101492:
(nr_mode==1?101491:101490)))))))));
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
=nr_mode>2||dom_share_pct>100||cert_age_days>365?91840:
(gisp_listed==0?91841:
((nr_mode==0&&dom_share_pct<15)||(nr_mode==1&&dom_share_pct<50)||(nr_mode==2&&dom_share_pct<100)?91842:
(nr_mode==2&&cert_age_days>180?91843:
(st1_valid==0?91844:
(eaes_origin==0?91845:
(no_substitution==0||eis_flagged==0?91846:
(signed_qes==0?91847:
(nr_mode==2?101842:
(nr_mode==1?101841:101840)))))))));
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
=off_mode>2||invest_mln>5000||term_years>15?92030:
((off_mode==0&&invest_mln<100)||(off_mode==1&&invest_mln<50)||(off_mode==2&&invest_mln<30)?92031:
(term_years<3||term_years>10?92032:
(min_invest_met==0?92033:
(domestic_origin_ok==0?92034:
(facility_milestone_set==0?92035:
(penalty_clause_ok==0||eis_published==0?92036:
(signed_qes==0?92037:
(off_mode==2?102032:
(off_mode==1?102031:102030)))))))));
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
=pb_mode>2||bond_bp>10000||buffer_days>180?92350:
((pb_mode==2&&bond_bp<1500)||(pb_mode!=2&&bond_bp<500)?92351:
((pb_mode==0&&buffer_days<15)||(pb_mode!=0&&buffer_days<30)?92352:
(issuer_approved==0?92353:
(no_condition_clauses==0?92354:
(eis_registry_ok==0?92355:
(beneficiary_exact==0||release_rule_ok==0?92356:
(signed_qes==0?92357:
(pb_mode==2?102352:
(pb_mode==1?102351:102350)))))))));
fn ts_proc_223fz_position_art2(
pr_mode:int,
pub_days:int,
methods_cnt:int,
typical_aligned:int,
nmc_rule_ok:int,
no_competition_bar:int,
eis_published:int,
version_current:int,
signed_qes:int
)->int
ensures result>=91290&&result<=101292
=pr_mode>2||pub_days>60||methods_cnt>20?91290:
(typical_aligned==0?91291:
(pub_days<1||pub_days>15?91292:
(methods_cnt<2||methods_cnt>12?91293:
(nmc_rule_ok==0?91294:
(no_competition_bar==0?91295:
(eis_published==0||version_current==0?91296:
(signed_qes==0?91297:
(pr_mode==2?101292:
(pr_mode==1?101291:101290)))))))));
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
=pa_mode>2||publish_days>60||amend_cnt>50?91690:
(law_compliant==0?91691:
(publish_days<1||(pa_mode==0&&publish_days>15)||(pa_mode==1&&publish_days>10)||(pa_mode==2&&publish_days>5)?91692:
((pa_mode==0&&amend_cnt>12)||(pa_mode==1&&amend_cnt>4)||(pa_mode==2&&(amend_cnt<1||amend_cnt>6))?91693:
(owner_approved==0?91694:
(no_restrict_clauses==0?91695:
(single_sup_list_ok==0||eis_published==0?91696:
(signed_qes==0?91697:
(pa_mode==2?101692:
(pa_mode==1?101691:101690)))))))));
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
=audit_mode>2||doc_cov_pct>100||crit_issues>15?92070:
((audit_mode==2&&doc_cov_pct<98)||(audit_mode!=2&&doc_cov_pct<90)?92071:
(crit_issues>0?92072:
(acts_matched==0?92073:
(payment_matched==0?92074:
(edo_verified==0?92075:
(eis_closed==0||claims_clear==0?92076:
(signed_qes==0?92077:
(audit_mode==2?102072:
(audit_mode==1?102071:102070)))))))));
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
=pq_mode>2||min_years>30||eval_days>60?91580:
(pos_allows==0?91581:
((pq_mode==0&&(min_years<1||min_years>5))||(pq_mode==1&&(min_years<2||min_years>10))||(pq_mode==2&&(min_years<3||min_years>15))?91582:
((pq_mode==0&&(eval_days<5||eval_days>15))||(pq_mode==1&&(eval_days<7||eval_days>20))||(pq_mode==2&&(eval_days<10||eval_days>30))?91583:
(criteria_obj==0?91584:
(equal_access_ok==0?91585:
(docs_verified==0||eis_protocol_ok==0?91586:
(signed_qes==0?91587:
(pq_mode==2?101582:
(pq_mode==1?101581:101580)))))))));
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
=pb_mode>2||cv_bp>10000||quote_cnt>30?92490:
(cv_bp>3300?92491:
(pb_mode==0&&quote_cnt<3?92492:
(sources_public==0?92493:
(dates_within_6mo==0?92494:
(vat_normalized==0?92495:
(terms_aligned==0||outliers_trimmed==0?92496:
(signed_qes==0?92497:
(pb_mode==2?102492:
(pb_mode==1?102491:102490)))))))));
fn ts_proc_223fz_price_escalation_v116(
pe_mode:int,
inc_bp:int,
months_since:int,
clause_in_contract:int,
official_stat_source:int,
budget_limit_ok:int,
cfo_approved:int,
eis_addendum_ok:int,
signed_qes:int
)->int
ensures result>=92370&&result<=102372
=pe_mode>2||inc_bp>3000||months_since>60?92370:
((pe_mode==0&&inc_bp>1000)||(pe_mode==1&&inc_bp>1200)||(pe_mode==2&&inc_bp>1500)?92371:
(months_since<12?92372:
(clause_in_contract==0?92373:
(official_stat_source==0?92374:
(budget_limit_ok==0?92375:
(cfo_approved==0||eis_addendum_ok==0?92376:
(signed_qes==0?92377:
(pe_mode==2?102372:
(pe_mode==1?102371:102370)))))))));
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
=pf_mode>2||delta_bp>5000||window_days>365?92230:
((pf_mode==2&&delta_bp>1000)||(pf_mode!=2&&delta_bp>2000)?92231:
(window_days<30||(pf_mode==0&&window_days<90)?92232:
(formula_in_contract==0?92233:
(cap_respected==0?92234:
(index_official==0?92235:
(finance_signed==0||eis_published==0?92236:
(signed_qes==0?92237:
(pf_mode==2?102232:
(pf_mode==1?102231:102230)))))))));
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
=idx_mode>2||index_pct>40||elapsed_months>60?91960:
((idx_mode==0&&index_pct>10)||(idx_mode==1&&index_pct>20)||(idx_mode==2&&index_pct>15)?91961:
((idx_mode==0&&elapsed_months<12)||(idx_mode!=0&&elapsed_months<6)?91962:
(clause_in_contract==0?91963:
(official_source_cited==0?91964:
(budget_covered==0?91965:
(addendum_drafted==0||eis_logged==0?91966:
(signed_qes==0?91967:
(idx_mode==2?101962:
(idx_mode==1?101961:101960)))))))));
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
=pr_mode>2||quotes_cnt>20||spread_pct>100?91710:
(nmcd_positive==0?91711:
((pr_mode==0&&quotes_cnt<3)||(pr_mode!=0&&quotes_cnt<1)?91712:
((pr_mode==0&&spread_pct>33)||(pr_mode==1&&spread_pct>5)||(pr_mode==2&&spread_pct>20)?91713:
(sources_comparable==0?91714:
(no_affiliated_src==0?91715:
(vat_consistent==0||eis_doc_attached==0?91716:
(signed_qes==0?91717:
(pr_mode==2?101712:
(pr_mode==1?101711:101710)))))))));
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
=pr_mode>2||drop_bp>8000||rounds_cnt>10?92290:
((pr_mode==2&&drop_bp>3000)||(pr_mode!=2&&drop_bp>5000)?92291:
((pr_mode!=2&&rounds_cnt==0)||(pr_mode==2&&rounds_cnt>1)?92292:
(scope_unchanged==0?92293:
(equal_notice==0?92294:
(protocol_published==0?92295:
(antidumping_checked==0||eis_updated==0?92296:
(signed_qes==0?92297:
(pr_mode==2?102292:
(pr_mode==1?102291:102290)))))))));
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
=ql_mode>2||sample_cnt>200||defect_bp>2000?92250:
((ql_mode==2&&sample_cnt<10)||(ql_mode!=2&&sample_cnt<3)?92251:
((ql_mode==0&&defect_bp>200)||(ql_mode==1&&defect_bp>100)||(ql_mode==2&&defect_bp>50)?92252:
(accreditation_valid==0?92253:
(protocol_attached==0?92254:
(chain_custody_ok==0?92255:
(calibration_ok==0||eis_published==0?92256:
(signed_qes==0?92257:
(ql_mode==2?102252:
(ql_mode==1?102251:102250)))))))));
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
=rb_mode>2||rounds_cnt>10||round_hours>120?91570:
(pos_allows==0?91571:
((rb_mode<2&&rounds_cnt!=1)||(rb_mode==2&&(rounds_cnt<2||rounds_cnt>5))?91572:
((rb_mode==0&&(round_hours<24||round_hours>72))||(rb_mode==1&&(round_hours<12||round_hours>48))||(rb_mode==2&&(round_hours<4||round_hours>24))?91573:
(equal_access_ok==0?91574:
(no_price_raise==0?91575:
(protocol_timely==0||eis_notified==0?91576:
(signed_qes==0?91577:
(rb_mode==2?101572:
(rb_mode==1?101571:101570)))))))));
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
(reb_mode==2?101892:
(reb_mode==1?101891:101890)))))))));
fn ts_proc_223fz_request_proposals_sme_art3_4(
rp_mode:int,
nmcd_mln:int,
bid_wd:int,
sme_only_ok:int,
criteria_ok:int,
etp_accredited:int,
eis_published:int,
final_prot_ok:int,
signed_qes:int
)->int
ensures result>=91370&&result<=101372
=rp_mode>2||nmcd_mln>30||bid_wd>20?91370:
(sme_only_ok==0?91371:
(nmcd_mln<1||nmcd_mln>15?91372:
(bid_wd<5||bid_wd>12?91373:
(criteria_ok==0?91374:
(etp_accredited==0?91375:
(eis_published==0||final_prot_ok==0?91376:
(signed_qes==0?91377:
(rp_mode==2?101372:
(rp_mode==1?101371:101370)))))))));
fn ts_proc_223fz_request_quotes_sme_art3_4(
rq_mode:int,
nmcd_mln:int,
bid_wd:int,
sme_only_ok:int,
etp_accredited:int,
no_extra_req:int,
eis_published:int,
protocol_signed:int,
signed_qes:int
)->int
ensures result>=91360&&result<=101362
=rq_mode>2||nmcd_mln>20||bid_wd>15?91360:
(sme_only_ok==0?91361:
(nmcd_mln<1||nmcd_mln>7?91362:
(bid_wd<4||bid_wd>10?91363:
(etp_accredited==0?91364:
(no_extra_req==0?91365:
(eis_published==0||protocol_signed==0?91366:
(signed_qes==0?91367:
(rq_mode==2?101362:
(rq_mode==1?101361:101360)))))))));
fn ts_proc_223fz_rnp_223_art5(
rnp_mode:int,
submit_wd:int,
fas_days:int,
grounds_documented:int,
winner_notified:int,
contract_draft_ok:int,
no_force_majeure:int,
eis_extract_attached:int,
signed_qes:int
)->int
ensures result>=91480&&result<=101482
=rnp_mode>2||submit_wd>30||fas_days>60?91480:
(grounds_documented==0?91481:
(submit_wd>10?91482:
(fas_days>10?91483:
(winner_notified==0?91484:
(contract_draft_ok==0?91485:
(no_force_majeure==0||eis_extract_attached==0?91486:
(signed_qes==0?91487:
(rnp_mode==2?101482:
(rnp_mode==1?101481:101480)))))))));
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
=rx_mode>2||months_in_rnp>60||remove_days>30?91700:
(entry_found==0?91701:
((rx_mode==0&&months_in_rnp<24)||(rx_mode!=0&&months_in_rnp>24)?91702:
(remove_days<1||(rx_mode==1&&remove_days>5)||(rx_mode!=1&&remove_days>3)?91703:
(decision_in_force==0?91704:
(no_new_violation==0?91705:
(archive_logged==0||eis_updated==0?91706:
(signed_qes==0?91707:
(rx_mode==2?101702:
(rx_mode==1?101701:101700)))))))));
fn ts_proc_223fz_rnp_inclusion_v117(
rnp_mode:int,
lag_days:int,
evidence_cnt:int,
grounds_valid:int,
supplier_notified:int,
court_or_act_attached:int,
no_force_majeure:int,
fas_packet_ok:int,
signed_qes:int
)->int
ensures result>=92380&&result<=102382
=rnp_mode>2||lag_days>60||evidence_cnt>20?92380:
((rnp_mode==0&&lag_days>30)||(rnp_mode==1&&lag_days>10)||(rnp_mode==2&&lag_days>10)?92381:
(evidence_cnt==0?92382:
(grounds_valid==0?92383:
(supplier_notified==0?92384:
(court_or_act_attached==0?92385:
(no_force_majeure==0||fas_packet_ok==0?92386:
(signed_qes==0?92387:
(rnp_mode==2?102382:
(rnp_mode==1?102381:102380)))))))));
fn ts_proc_223fz_single_source_v113(
ss_mode:int,
nmc_k:int,
grounds_code:int,
memo_approved:int,
market_quotes_ok:int,
in_plan_pz:int,
no_splitting:int,
eis_notice_ok:int,
signed_qes:int
)->int
ensures result>=92300&&result<=102302
=ss_mode>2||nmc_k>500000||grounds_code>50?92300:
((ss_mode==0&&nmc_k>500)||(ss_mode==1&&nmc_k>50000)||(ss_mode==2&&nmc_k>250000)?92301:
(grounds_code==0?92302:
(memo_approved==0?92303:
(market_quotes_ok==0?92304:
(in_plan_pz==0?92305:
(no_splitting==0||eis_notice_ok==0?92306:
(signed_qes==0?92307:
(ss_mode==2?102302:
(ss_mode==1?102301:102300)))))))));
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
=ss_reason>2||nmcd_mln>500||notice_days>30?91780:
(clause_in_reg==0?91781:
(nmcd_mln<1||(ss_reason==1&&nmcd_mln>100)?91782:
(ss_reason!=1&&notice_days<5?91783:
(price_justified==0?91784:
(no_splitting==0?91785:
(sme_checked==0||eis_notice_ok==0?91786:
(signed_qes==0?91787:
(ss_reason==2?101782:
(ss_reason==1?101781:101780)))))))));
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
=ss_mode>2||amount_k>1000||eis_delay_days>30?91440:
(pos_allows==0?91441:
((ss_mode<2&&amount_k>500)||(ss_mode==2&&amount_k>100)?91442:
((ss_mode<2&&eis_delay_days>3)||(ss_mode==2&&eis_delay_days>10)?91443:
(grounds_verified==0?91444:
(price_justified==0?91445:
(no_split_violation==0||eis_published==0?91446:
(signed_qes==0?91447:
(ss_mode==2?101442:
(ss_mode==1?101441:101440)))))))));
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
=sla_mode>2||avail_bp>10000||breach_cnt>50?92150:
((sla_mode==1&&avail_bp<9990)||(sla_mode!=1&&avail_bp<9900)?92151:
(breach_cnt>10||(sla_mode==1&&breach_cnt>2)?92152:
(telemetry_ok==0?92153:
(rca_delivered==0?92154:
(credit_calc_ok==0?92155:
(notice_sent==0||eis_logged==0?92156:
(signed_qes==0?92157:
(sla_mode==2?102152:
(sla_mode==1?102151:102150)))))))));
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
=sp_mode>2||pay_workdays>60||late_days>30?91640:
(sme_registry_ok==0?91641:
(pay_workdays<1||(sp_mode<2&&pay_workdays>7)||(sp_mode==2&&pay_workdays>5)?91642:
(late_days>0?91643:
(acceptance_signed==0?91644:
(bank_details_ok==0?91645:
(no_setoff_abuse==0||eis_paid_logged==0?91646:
(signed_qes==0?91647:
(sp_mode==2?101642:
(sp_mode==1?101641:101640)))))))));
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
=pay_mode>2||pay_days>30||delay_days>30?91920:
((pay_mode==2&&pay_days>5)||(pay_mode!=2&&pay_days>7)?91921:
(delay_days>0?91922:
(act_signed==0?91923:
(invoice_valid==0?91924:
(bank_details_ok==0?91925:
(no_dispute_hold==0||sme_status_verified==0?91926:
(signed_qes==0?91927:
(pay_mode==2?101922:
(pay_mode==1?101921:101920)))))))));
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
=sp_mode>2||sme_pct>120||plan_months>60?91500:
(plan_approved==0?91501:
((sp_mode==0&&(sme_pct<25||sme_pct>100))||(sp_mode==1&&(sme_pct<20||sme_pct>100))||(sp_mode==2&&(sme_pct<5||sme_pct>100))?91502:
(plan_months<12||plan_months>36?91503:
(eis_published==0?91504:
(list_approved==0?91505:
(no_split_evasion==0||annual_report_ok==0?91506:
(signed_qes==0?91507:
(sp_mode==2?101502:
(sp_mode==1?101501:101500)))))))));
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
=ps_mode>2||plan_pct>100||horizon_years>10?91680:
(list_published==0?91681:
((ps_mode==0&&plan_pct<25)||(ps_mode==1&&plan_pct<5)||(ps_mode==2&&plan_pct<15)?91682:
((ps_mode==0&&(horizon_years<1||horizon_years>3))||(ps_mode==1&&(horizon_years<3||horizon_years>7))||(ps_mode==2&&(horizon_years<1||horizon_years>5))?91683:
(okpd2_mapped==0?91684:
(no_split_bypass==0?91685:
(board_approved==0||eis_synced==0?91686:
(signed_qes==0?91687:
(ps_mode==2?101682:
(ps_mode==1?101681:101680)))))))));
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
=sm_mode>2||share_pct>100||pay_wd>30?91270:
(tru_list_eis==0?91271:
((sm_mode==1&&share_pct<20)||(sm_mode!=1&&share_pct<25)?91272:
(pay_wd<1||pay_wd>7?91273:
(annual_rep_feb1==0?91274:
(sme_only_etp==0?91275:
(no_split_flag==0||eis_published==0?91276:
(signed_qes==0?91277:
(sm_mode==2?101272:
(sm_mode==1?101271:101270)))))))));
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
=qr_mode>2||sme_pct>100||report_day>60?91660:
(calc_base_ok==0?91661:
((qr_mode==0&&sme_pct<25)||(qr_mode==1&&sme_pct<20)||(qr_mode==2&&sme_pct<5)?91662:
(report_day<1||report_day>31?91663:
(exclusions_ok==0?91664:
(contracts_reconciled==0?91665:
(no_late_penalty==0||eis_published==0?91666:
(signed_qes==0?91667:
(qr_mode==2?101662:
(qr_mode==1?101661:101660)))))))));
fn ts_proc_223fz_sme_quota_v112(
sq_mode:int,
share_bp:int,
pay_days:int,
sme_registry_ok:int,
declaration_ok:int,
eis_annual_ok:int,
subcontract_cap_ok:int,
no_exemption_abuse:int,
signed_qes:int
)->int
ensures result>=92280&&result<=102282
=sq_mode>2||share_bp>10000||pay_days>60?92280:
((sq_mode==0&&share_bp<2000)||(sq_mode==1&&share_bp<500)||(sq_mode==2&&share_bp<2500)?92281:
(pay_days>7?92282:
(sme_registry_ok==0?92283:
(declaration_ok==0?92284:
(eis_annual_ok==0?92285:
(subcontract_cap_ok==0||no_exemption_abuse==0?92286:
(signed_qes==0?92287:
(sq_mode==2?102282:
(sq_mode==1?102281:102280)))))))));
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
=sc_mode>2||sub_share_bp>10000||sub_count>50?92430:
((sc_mode==0&&sub_share_bp>6000)||(sc_mode==1&&sub_share_bp>4000)||(sc_mode==2&&sub_share_bp>2500)?92431:
(sub_share_bp>0&&sub_count==0?92432:
(consent_granted==0?92433:
(sme_tier_met==0?92434:
(flowdown_clause_ok==0?92435:
(no_rnp_sub==0||eis_disclosed==0?92436:
(signed_qes==0?92437:
(sc_mode==2?102432:
(sc_mode==1?102431:102430)))))))));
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
=sub_mode>2||sub_share_pct>100||chain_depth>5?92060:
((sub_mode==2&&sub_share_pct>40)||(sub_mode!=2&&sub_share_pct>75)?92061:
(chain_depth>3||(sub_mode==2&&chain_depth>2)?92062:
(customer_approved==0?92063:
(rnp_clear==0?92064:
(license_valid==0?92065:
(insurance_ok==0||eis_notified==0?92066:
(signed_qes==0?92067:
(sub_mode==2?102062:
(sub_mode==1?102061:102060)))))))));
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
=sc_mode>2||sub_pct>120||pay_days>30?91450:
(sme_registry_ok==0?91451:
((sc_mode==0&&(sub_pct<5||sub_pct>100))||(sc_mode==1&&(sub_pct<20||sub_pct>100))||(sc_mode==2&&sub_pct!=100)?91452:
(pay_days>7?91453:
(plan_included==0?91454:
(no_evasion==0?91455:
(docs_attached==0||report_filed==0?91456:
(signed_qes==0?91457:
(sc_mode==2?101452:
(sc_mode==1?101451:101450)))))))));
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
=sub_tier>2||sme_share_pct>100||pay_days>30?91750:
(sme_registry_ok==0?91751:
((sub_tier==0&&sme_share_pct<20)||(sub_tier==1&&sme_share_pct<25)||(sub_tier==2&&sme_share_pct<30)?91752:
(pay_days<1||(sub_tier!=1&&pay_days>7)||(sub_tier==1&&pay_days>15)?91753:
(plan_clause_ok==0?91754:
(contract_copy_ok==0?91755:
(no_affiliates==0||eis_report_ok==0?91756:
(signed_qes==0?91757:
(sub_tier==2?101752:
(sub_tier==1?101751:101750)))))))));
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
=tier_mode>2||verified_pct>100||max_hops>8?92210:
((tier_mode==2&&verified_pct<100)||(tier_mode!=2&&verified_pct<90)?92211:
(max_hops>4||(tier_mode==2&&max_hops>2)?92212:
(tax_clear==0?92213:
(rnp_clear==0?92214:
(sanctions_clear==0?92215:
(flow_down_ok==0||eis_declared==0?92216:
(signed_qes==0?92217:
(tier_mode==2?102212:
(tier_mode==1?102211:102210)))))))));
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
=acc_mode>2||valid_months>60||review_days>30?91910:
((acc_mode==0&&valid_months>36)||(acc_mode==1&&valid_months>24)||(acc_mode==2&&valid_months>48)?91911:
((acc_mode==0&&review_days>5)||(acc_mode==1&&review_days>10)||(acc_mode==2&&review_days>15)?91912:
(egrul_verified==0?91913:
(tax_clearance==0?91914:
(no_rnp_record==0?91915:
(exp_confirmed==0||etp_synced==0?91916:
(signed_qes==0?91917:
(acc_mode==2?101912:
(acc_mode==1?101911:101910)))))))));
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
=tp_mode>2||pay_days>60||alloc_bp>12000?92460:
((tp_mode==0&&pay_days>7)||(tp_mode!=0&&pay_days>15)?92461:
(alloc_bp>10000?92462:
(kbk_valid==0?92463:
(igk_matched==0?92464:
(vat_split_ok==0?92465:
(no_offset_debt==0||beneficiary_kyc==0?92466:
(signed_qes==0?92467:
(tp_mode==2?102462:
(tp_mode==1?102461:102460)))))))));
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
=sanc_mode>2||ownership_pct>100||risk_score>100?92180:
((sanc_mode==2&&ownership_pct<95)||(sanc_mode!=2&&ownership_pct<75)?92181:
(risk_score>40||(sanc_mode==2&&risk_score>20)?92182:
(list_clear==0?92183:
(ubo_verified==0?92184:
(bank_clear==0?92185:
(jurisdiction_ok==0||attest_signed==0?92186:
(signed_qes==0?92187:
(sanc_mode==2?102182:
(sanc_mode==1?102181:102180)))))))));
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
=war_mode>2||claim_month>60||fix_days>45?91970:
((war_mode==0&&claim_month>24)||(war_mode==1&&claim_month>36)||(war_mode==2&&claim_month>12)?91971:
((war_mode==0&&fix_days>14)||(war_mode==1&&fix_days>30)||(war_mode==2&&fix_days>7)?91972:
(within_warranty==0?91973:
(defect_act_signed==0?91974:
(photo_evidence==0?91975:
(supplier_notified==0||security_valid==0?91976:
(signed_qes==0?91977:
(war_mode==2?101972:
(war_mode==1?101971:101970)))))))));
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
=wr_mode>2||war_months>120||fix_days>60?91540:
(warranty_clause_ok==0?91541:
((wr_mode==1&&war_months<60)||(wr_mode!=1&&war_months<12)?91542:
((wr_mode==0&&fix_days>14)||(wr_mode==1&&fix_days>30)||(wr_mode==2&&fix_days>5)?91543:
(sec_provided==0?91544:
(defect_act_form==0?91545:
(escalation_path==0||claim_penalty_ok==0?91546:
(signed_qes==0?91547:
(wr_mode==2?101542:
(wr_mode==1?101541:101540)))))))));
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
=wr_mode>2||reserve_bp>2000||claim_cnt>30?92220:
((wr_mode==0&&reserve_bp<500)||(wr_mode==1&&reserve_bp<250)?92221:
(wr_mode==2&&claim_cnt>0?92222:
(bank_guarantee_ok==0?92223:
(term_valid==0?92224:
(defect_log_clear==0?92225:
(act_signed==0||eis_updated==0?92226:
(signed_qes==0?92227:
(wr_mode==2?102222:
(wr_mode==1?102221:102220)))))))));

fn ts_proc_ext_agro_264fz_v142(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92880&&result<=102882
=m>2||t>120||s>10000?92880:(t<1||t>60?92881:((m==1&&s<9450)||(m!=1&&s<8950)?92882:(f0==0?92883:(f1==0?92884:(f2==0?92885:(f3==0||f4==0?92886:(q==0?92887:(m==2?102882:(m==1?102881:102880)))))))));
fn ts_proc_ext_air_96fz_v150(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=93050&&result<=103052
=m>2||t>120||s>10000?93050:(t<1||t>60?93051:((m==2&&s<9850)||(m!=2&&s<9350)?93052:(f0==0?93053:(f1==0?93054:(f2==0?93055:(f3==0||f4==0?93056:(q==0?93057:(m==2?103052:(m==1?103051:103050)))))))));
fn ts_proc_ext_arctic_193fz_v129(
azrf_mode:int,
invest_mo:int,
local_share_bp:int,
azrf_resident_ok:int,
env_arctic_ok:int,
ice_class_ready:int,
minvostok_approved:int,
insurance_active:int,
signed_qes:int
)->int
ensures result>=92630&&result<=102632
=azrf_mode>2||invest_mo>120||local_share_bp>10000?92630:
(invest_mo==0||invest_mo>60?92631:
((azrf_mode==0&&local_share_bp<4000)||(azrf_mode!=0&&local_share_bp<3000)?92632:
(azrf_resident_ok==0?92633:
(env_arctic_ok==0?92634:
(ice_class_ready==0?92635:
(minvostok_approved==0||insurance_active==0?92636:
(signed_qes==0?92637:
(azrf_mode==2?102632:
(azrf_mode==1?102631:102630)))))))));
fn ts_proc_ext_avia_60fz_v138(
av_mode:int,term_mo:int,rel_bp:int,
favt_ok:int,airw_ok:int,met_ok:int,
fire_ok:int,crew_ok:int,qes:int
)->int
ensures result>=92810&&result<=102812
=av_mode>2||term_mo>120||rel_bp>10000?92810:
(term_mo<1||term_mo>60?92811:
((av_mode==0&&rel_bp<9800)||(av_mode!=0&&rel_bp<9400)?92812:
(favt_ok==0?92813:
(airw_ok==0?92814:
(met_ok==0?92815:
(fire_ok==0||crew_ok==0?92816:
(qes==0?92817:
(av_mode==2?102812:
(av_mode==1?102811:102810)))))))));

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
=con_mode>2||term_yr>50||capex_share_bp>10000?92560:
(term_yr<3||term_yr>49?92561:
((con_mode==0&&capex_share_bp<2500)||(con_mode!=0&&capex_share_bp<1500)?92562:
(grantor_approved==0?92563:
(fin_model_audited==0?92564:
(land_rights_ok==0?92565:
(tariff_agreed==0||env_permit_ok==0?92566:
(signed_qes==0?92567:
(con_mode==2?102562:
(con_mode==1?102561:102560)))))))));
fn ts_proc_ext_cult_3612fz_v140(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92850&&result<=102852
=m>2||t>120||s>10000?92850:(t<1||t>60?92851:((m==1&&s<9600)||(m!=1&&s<9100)?92852:(f0==0?92853:(f1==0?92854:(f2==0?92855:(f3==0||f4==0?92856:(q==0?92857:(m==2?102852:(m==1?102851:102850)))))))));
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
=eco_mode>2||permit_mo>120||recycled_bp>10000?92690:
(permit_mo<6||permit_mo>84?92691:
((eco_mode==0&&recycled_bp<3000)||(eco_mode!=0&&recycled_bp<2000)?92692:
(rosprirod_ok==0?92693:
(bref_bat_ok==0?92694:
(eco_monitoring_ok==0?92695:
(limit_compliant==0||util_fee_paid==0?92696:
(signed_qes==0?92697:
(eco_mode==2?102692:
(eco_mode==1?102691:102690)))))))));
fn ts_proc_ext_edu_273fz_v140(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92840&&result<=102842
=m>2||t>120||s>10000?92840:(t<1||t>60?92841:((m==0&&s<9500)||(m!=0&&s<9000)?92842:(f0==0?92843:(f1==0?92844:(f2==0?92845:(f3==0||f4==0?92846:(q==0?92847:(m==2?102842:(m==1?102841:102840)))))))));

fn ts_proc_ext_energy_261fz_v132(
en_mode:int,
payback_mo:int,
saving_bp:int,
energy_audit_ok:int,
metering_ok:int,
class_a_cert:int,
roi_verified:int,
grid_permit_ok:int,
signed_qes:int
)->int
ensures result>=92680&&result<=102682
=en_mode>2||payback_mo>120||saving_bp>10000?92680:
(payback_mo==0||payback_mo>60?92681:
((en_mode==2&&saving_bp<1500)||(en_mode!=2&&saving_bp<2500)?92682:
(energy_audit_ok==0?92683:
(metering_ok==0?92684:
(class_a_cert==0?92685:
(roi_verified==0||grid_permit_ok==0?92686:
(signed_qes==0?92687:
(en_mode==2?102682:
(en_mode==1?102681:102680)))))))));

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
=fr_mode>2||cert_mo>120||rating_bp>10000?92720:
(cert_mo<6||cert_mo>60?92721:
((fr_mode==1&&rating_bp<9500)||(fr_mode!=1&&rating_bp<8800)?92722:
(mchs_cert_ok==0?92723:
(heat_test_pass==0?92724:
(wiring_fr_ok==0?92725:
(backup_pwr_ok==0||maint_log_ok==0?92726:
(signed_qes==0?92727:
(fr_mode==2?102722:
(fr_mode==1?102721:102720)))))))));
fn ts_proc_ext_fish_166fz_v143(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92910&&result<=102912
=m>2||t>120||s>10000?92910:(t<1||t>60?92911:((m==1&&s<9650)||(m!=1&&s<9150)?92912:(f0==0?92913:(f1==0?92914:(f2==0?92915:(f3==0||f4==0?92916:(q==0?92917:(m==2?102912:(m==1?102911:102910)))))))));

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
=food_mode>2||shelf_days>365||temp_bp>10000?92740:
(shelf_days<1||shelf_days>180?92741:
((food_mode==0&&temp_bp<9800)||(food_mode!=0&&temp_bp<9400)?92742:
(vet_cert_ok==0?92743:
(haccp_ok==0?92744:
(gmo_free_ok==0?92745:
(label_ok==0||lab_test_ok==0?92746:
(signed_qes==0?92747:
(food_mode==2?102742:
(food_mode==1?102741:102740)))))))));
fn ts_proc_ext_food_29fz_v148(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=93000&&result<=103002
=m>2||t>120||s>10000?93000:(t<1||t>60?93001:((m==0&&s<9600)||(m!=0&&s<9100)?93002:(f0==0?93003:(f1==0?93004:(f2==0?93005:(f3==0||f4==0?93006:(q==0?93007:(m==2?103002:(m==1?103001:103000)))))))));
fn ts_proc_ext_forest_200fz_v142(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92890&&result<=102892
=m>2||t>120||s>10000?92890:(t<1||t>60?92891:((m==0&&s<9550)||(m!=0&&s<9050)?92892:(f0==0?92893:(f1==0?92894:(f2==0?92895:(f3==0||f4==0?92896:(q==0?92897:(m==2?102892:(m==1?102891:102890)))))))));
fn ts_proc_ext_forest_200fz_v149(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=93030&&result<=103032
=m>2||t>120||s>10000?93030:(t<1||t>60?93031:((m==2&&s<9750)||(m!=2&&s<9250)?93032:(f0==0?93033:(f1==0?93034:(f2==0?93035:(f3==0||f4==0?93036:(q==0?93037:(m==2?103032:(m==1?103031:103030)))))))));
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
=fpv_mode>2||term_yr>60||invest_bp>10000?92620:
(term_yr<1||term_yr>49?92621:
((fpv_mode==1&&invest_bp<3500)||(fpv_mode!=1&&invest_bp<2500)?92622:
(fpv_registry_ok==0?92623:
(customs_free_ok==0?92624:
(capex_committed==0?92625:
(land_allocated==0||corp_dev_approved==0?92626:
(signed_qes==0?92627:
(fpv_mode==2?102622:
(fpv_mode==1?102621:102620)))))))));
fn ts_proc_ext_gas_69fz_v137(
gas_mode:int,term_mo:int,press_bp:int,
rtn_ok:int,odor_ok:int,meter_ok:int,
cathode_ok:int,res_ok:int,qes:int
)->int
ensures result>=92780&&result<=102782
=gas_mode>2||term_mo>120||press_bp>10000?92780:
(term_mo<1||term_mo>60?92781:
((gas_mode==0&&press_bp<9500)||(gas_mode!=0&&press_bp<8500)?92782:
(rtn_ok==0?92783:
(odor_ok==0?92784:
(meter_ok==0?92785:
(cathode_ok==0||res_ok==0?92786:
(qes==0?92787:
(gas_mode==2?102782:
(gas_mode==1?102781:102780)))))))));

fn ts_proc_ext_geod_431fz_v145(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92940&&result<=102942
=m>2||t>120||s>10000?92940:(t<1||t>60?92941:((m==1&&s<9800)||(m!=1&&s<9300)?92942:(f0==0?92943:(f1==0?92944:(f2==0?92945:(f3==0||f4==0?92946:(q==0?92947:(m==2?102942:(m==1?102941:102940)))))))));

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
=ht_mode>2||term_mo>120||eff_bp>10000?92770:
(term_mo<1||term_mo>60?92771:
((ht_mode==0&&eff_bp<8800)||(ht_mode!=0&&eff_bp<8000)?92772:
(tariff_ok==0?92773:
(winter_ready_ok==0?92774:
(metering_ok==0?92775:
(hydro_test_ok==0||reserve_fuel_ok==0?92776:
(signed_qes==0?92777:
(ht_mode==2?102772:
(ht_mode==1?102771:102770)))))))));

fn ts_proc_ext_hunt_209fz_v144(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92920&&result<=102922
=m>2||t>120||s>10000?92920:(t<1||t>60?92921:((m==0&&s<9700)||(m!=0&&s<9200)?92922:(f0==0?92923:(f1==0?92924:(f2==0?92925:(f3==0||f4==0?92926:(q==0?92927:(m==2?102922:(m==1?102921:102920)))))))));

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
=intc_mode>2||term_yr>30||rd_share_bp>10000?92640:
(term_yr<1||term_yr>20?92641:
((intc_mode==1&&rd_share_bp<5000)||(intc_mode!=1&&rd_share_bp<4000)?92642:
(intc_registry_ok==0?92643:
(ip_rights_held==0?92644:
(rd_plan_approved==0?92645:
(lab_space_ok==0||tax_exempt_ok==0?92646:
(signed_qes==0?92647:
(intc_mode==2?102642:
(intc_mode==1?102641:102640)))))))));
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
=med_mode>2||shelf_mo>120||service_bp>10000?92660:
(shelf_mo<12||shelf_mo>96?92661:
((med_mode==1&&service_bp<9500)||(med_mode!=1&&service_bp<8500)?92662:
(roszdrav_reg_ok==0?92663:
(iso_13485_ok==0?92664:
(cold_chain_ok==0?92665:
(clinical_pass==0||warranty_ok==0?92666:
(signed_qes==0?92667:
(med_mode==2?102662:
(med_mode==1?102661:102660)))))))));

fn ts_proc_ext_meteo_113fz_v144(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92930&&result<=102932
=m>2||t>120||s>10000?92930:(t<1||t>60?92931:((m==2&&s<9750)||(m!=2&&s<9250)?92932:(f0==0?92933:(f1==0?92934:(f2==0?92935:(f3==0||f4==0?92936:(q==0?92937:(m==2?102932:(m==1?102931:102930)))))))));

fn ts_proc_ext_metro_102fz_v145(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92950&&result<=102952
=m>2||t>120||s>10000?92950:(t<1||t>60?92951:((m==0&&s<9850)||(m!=0&&s<9350)?92952:(f0==0?92953:(f1==0?92954:(f2==0?92955:(f3==0||f4==0?92956:(q==0?92957:(m==2?102952:(m==1?102951:102950)))))))));

fn ts_proc_ext_metrology_lab_102fz_v146(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92960&&result<=102962
=m>2||t>120||s>10000?92960:(t<1||t>60?92961:((m==2&&s<9900)||(m!=2&&s<9400)?92962:(f0==0?92963:(f1==0?92964:(f2==0?92965:(f3==0||f4==0?92966:(q==0?92967:(m==2?102962:(m==1?102961:102960)))))))));
fn ts_proc_ext_mining_2395fz_v143(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92900&&result<=102902
=m>2||t>120||s>10000?92900:(t<1||t>60?92901:((m==2&&s<9600)||(m!=2&&s<9100)?92902:(f0==0?92903:(f1==0?92904:(f2==0?92905:(f3==0||f4==0?92906:(q==0?92907:(m==2?102902:(m==1?102901:102900)))))))));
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
=nuc_mode>2||license_mo>120||qa_margin_bp>10000?92710:
(license_mo<12||license_mo>96?92711:
((nuc_mode==0&&qa_margin_bp<9000)||(nuc_mode!=0&&qa_margin_bp<8000)?92712:
(rosteh_license_ok==0?92713:
(qa_prog_approved==0?92714:
(seismic_cert_ok==0?92715:
(dosimetry_ok==0||escort_insured==0?92716:
(signed_qes==0?92717:
(nuc_mode==2?102712:
(nuc_mode==1?102711:102710)))))))));
fn ts_proc_ext_offset_223fz_v126(
off_mode:int,
invest_mo:int,
local_share_bp:int,
region_approved:int,
capex_threshold_met:int,
escrow_pledged:int,
jobs_committed:int,
registry_notified:int,
signed_qes:int
)->int
ensures result>=92570&&result<=102572
=off_mode>2||invest_mo>120||local_share_bp>10000?92570:
(invest_mo==0||invest_mo>60?92571:
((off_mode==2&&local_share_bp<4000)||(off_mode!=2&&local_share_bp<5000)?92572:
(region_approved==0?92573:
(capex_threshold_met==0?92574:
(escrow_pledged==0?92575:
(jobs_committed==0||registry_notified==0?92576:
(signed_qes==0?92577:
(off_mode==2?102572:
(off_mode==1?102571:102570)))))))));
fn ts_proc_ext_pharma_61fz_v131(
ph_mode:int,
expiry_mo:int,
price_cap_bp:int,
grls_listed:int,
gmp_cert_ok:int,
mdlp_track_ok:int,
cold_storage_ok:int,
vzhvl_price_ok:int,
signed_qes:int
)->int
ensures result>=92670&&result<=102672
=ph_mode>2||expiry_mo>60||price_cap_bp>10000?92670:
(expiry_mo<6||expiry_mo>48?92671:
((ph_mode==0&&price_cap_bp>9000)||(ph_mode!=0&&price_cap_bp>9800)?92672:
(grls_listed==0?92673:
(gmp_cert_ok==0?92674:
(mdlp_track_ok==0?92675:
(cold_storage_ok==0||vzhvl_price_ok==0?92676:
(signed_qes==0?92677:
(ph_mode==2?102672:
(ph_mode==1?102671:102670)))))))));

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
=ppp_mode>2||term_yr>60||private_equity_bp>10000?92580:
(term_yr<3||term_yr>50?92581:
((ppp_mode==0&&private_equity_bp<2000)||(ppp_mode!=0&&private_equity_bp<1000)?92582:
(partner_selected==0?92583:
(fin_close_ready==0?92584:
(efficiency_assessed==0?92585:
(land_granted==0||budget_limit_ok==0?92586:
(signed_qes==0?92587:
(ppp_mode==2?102582:
(ppp_mode==1?102581:102580)))))))));
fn ts_proc_ext_quar_206fz_v147(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92990&&result<=102992
=m>2||t>120||s>10000?92990:(t<1||t>60?92991:((m==2&&s<9550)||(m!=2&&s<9050)?92992:(f0==0?92993:(f1==0?92994:(f2==0?92995:(f3==0||f4==0?92996:(q==0?92997:(m==2?102992:(m==1?102991:102990)))))))));
fn ts_proc_ext_rail_17fz_v138(
rl_mode:int,term_mo:int,safe_bp:int,
rzd_ok:int,loco_ok:int,sig_ok:int,
brake_ok:int,crew_ok:int,qes:int
)->int
ensures result>=92800&&result<=102802
=rl_mode>2||term_mo>120||safe_bp>10000?92800:
(term_mo<1||term_mo>60?92801:
((rl_mode==1&&safe_bp<9900)||(rl_mode!=1&&safe_bp<9500)?92802:
(rzd_ok==0?92803:
(loco_ok==0?92804:
(sig_ok==0?92805:
(brake_ok==0||crew_ok==0?92806:
(qes==0?92807:
(rl_mode==2?102802:
(rl_mode==1?102801:102800)))))))));

fn ts_proc_ext_river_24fz_v139(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92830&&result<=102832
=m>2||t>120||s>10000?92830:
(t<1||t>60?92831:
((m==1&&s<9700)||(m!=1&&s<9300)?92832:
(f0==0?92833:(f1==0?92834:(f2==0?92835:
(f3==0||f4==0?92836:(q==0?92837:
(m==2?102832:(m==1?102831:102830)))))))));
fn ts_proc_ext_road_257fz_v137(
rd_mode:int,warr_mo:int,comp_bp:int,
diag_ok:int,bit_ok:int,bar_ok:int,
mark_ok:int,drain_ok:int,qes:int
)->int
ensures result>=92790&&result<=102792
=rd_mode>2||warr_mo>120||comp_bp>10000?92790:
(warr_mo<12||warr_mo>96?92791:
((rd_mode==2&&comp_bp<9600)||(rd_mode!=2&&comp_bp<9000)?92792:
(diag_ok==0?92793:
(bit_ok==0?92794:
(bar_ok==0?92795:
(mark_ok==0||drain_ok==0?92796:
(qes==0?92797:
(rd_mode==2?102792:
(rd_mode==1?102791:102790)))))))));

fn ts_proc_ext_sanit_52fz_v146(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92970&&result<=102972
=m>2||t>120||s>10000?92970:(t<1||t>60?92971:((m==1&&s<9950)||(m!=1&&s<9450)?92972:(f0==0?92973:(f1==0?92974:(f2==0?92975:(f3==0||f4==0?92976:(q==0?92977:(m==2?102972:(m==1?102971:102970)))))))));
fn ts_proc_ext_science_127fz_v141(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92870&&result<=102872
=m>2||t>120||s>10000?92870:(t<1||t>60?92871:((m==2&&s<9500)||(m!=2&&s<9000)?92872:(f0==0?92873:(f1==0?92874:(f2==0?92875:(f3==0||f4==0?92876:(q==0?92877:(m==2?102872:(m==1?102871:102870)))))))));
fn ts_proc_ext_sea_81fz_v139(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92820&&result<=102822
=m>2||t>120||s>10000?92820:
(t<1||t>60?92821:
((m==1&&s<9800)||(m!=1&&s<9400)?92822:
(f0==0?92823:(f1==0?92824:(f2==0?92825:
(f3==0||f4==0?92826:(q==0?92827:
(m==2?102822:(m==1?102821:102820)))))))));

fn ts_proc_ext_seed_454fz_v148(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=93010&&result<=103012
=m>2||t>120||s>10000?93010:(t<1||t>60?93011:((m==2&&s<9650)||(m!=2&&s<9150)?93012:(f0==0?93013:(f1==0?93014:(f2==0?93015:(f3==0||f4==0?93016:(q==0?93017:(m==2?103012:(m==1?103011:103010)))))))));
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
=sez_mode>2||term_yr>60||invest_bp>10000?92600:
(term_yr<1||term_yr>49?92601:
((sez_mode==1&&invest_bp<2000)||(sez_mode!=1&&invest_bp<3000)?92602:
(resident_cert_ok==0?92603:
(customs_zone_ok==0?92604:
(capex_plan_approved==0?92605:
(land_lease_ok==0||min_econ_notified==0?92606:
(signed_qes==0?92607:
(sez_mode==2?102602:
(sez_mode==1?102601:102600)))))))));
fn ts_proc_ext_skolkovo_244fz_v130(
sk_mode:int,
grant_mo:int,
cofund_bp:int,
sk_participant_ok:int,
tech_expert_pass:int,
milestone_plan_ok:int,
revenue_cap_ok:int,
annual_report_ok:int,
signed_qes:int
)->int
ensures result>=92650&&result<=102652
=sk_mode>2||grant_mo>60||cofund_bp>10000?92650:
(grant_mo==0||grant_mo>36?92651:
((sk_mode==0&&cofund_bp<2500)||(sk_mode!=0&&cofund_bp<3500)?92652:
(sk_participant_ok==0?92653:
(tech_expert_pass==0?92654:
(milestone_plan_ok==0?92655:
(revenue_cap_ok==0||annual_report_ok==0?92656:
(signed_qes==0?92657:
(sk_mode==2?102652:
(sk_mode==1?102651:102650)))))))));
fn ts_proc_ext_soil_101fz_v151(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=93070&&result<=103072
=m>2||t>120||s>10000?93070:(t<1||t>60?93071:((m==2&&s<9900)||(m!=2&&s<9450)?93072:(f0==0?93073:(f1==0?93074:(f2==0?93075:(f3==0||f4==0?93076:(q==0?93077:(m==2?103072:(m==1?103071:103070)))))))));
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
=spic_mode>2||tech_period_yr>25||localization_bp>10000?92590:
(tech_period_yr<1||tech_period_yr>20?92591:
((spic_mode==2&&localization_bp<3500)||(spic_mode!=2&&localization_bp<5500)?92592:
(tech_listed==0?92593:
(investor_solvency_ok==0?92594:
(region_signed==0?92595:
(minprom_approved==0||tax_stability_ok==0?92596:
(signed_qes==0?92597:
(spic_mode==2?102592:
(spic_mode==1?102591:102590)))))))));

fn ts_proc_ext_sport_329fz_v141(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92860&&result<=102862
=m>2||t>120||s>10000?92860:(t<1||t>60?92861:((m==0&&s<9400)||(m!=0&&s<8900)?92862:(f0==0?92863:(f1==0?92864:(f2==0?92865:(f3==0||f4==0?92866:(q==0?92867:(m==2?102862:(m==1?102861:102860)))))))));

fn ts_proc_ext_subsoil_2395fz_v150(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=93040&&result<=103042
=m>2||t>120||s>10000?93040:(t<1||t>60?93041:((m==0&&s<9800)||(m!=0&&s<9300)?93042:(f0==0?93043:(f1==0?93044:(f2==0?93045:(f3==0||f4==0?93046:(q==0?93047:(m==2?103042:(m==1?103041:103040)))))))));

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
=tel_mode>2||sla_mo>120||uptime_bp>10000?92730:
(sla_mo<3||sla_mo>60?92731:
((tel_mode==0&&uptime_bp<9950)||(tel_mode!=0&&uptime_bp<9500)?92732:
(mincifry_lic_ok==0?92733:
(sorm_compliant==0?92734:
(freq_permit_ok==0?92735:
(redundancy_ok==0||ru_node_only==0?92736:
(signed_qes==0?92737:
(tel_mode==2?102732:
(tel_mode==1?102731:102730)))))))));

fn ts_proc_ext_tor_473fz_v128(
tor_mode:int,
invest_mo:int,
jobs_count:int,
tor_registry_ok:int,
mgmt_co_approved:int,
fin_backing_ok:int,
infra_connected:int,
tax_regime_active:int,
signed_qes:int
)->int
ensures result>=92610&&result<=102612
=tor_mode>2||invest_mo>120||jobs_count>10000?92610:
(invest_mo==0||invest_mo>60?92611:
((tor_mode==2&&jobs_count<25)||(tor_mode!=2&&jobs_count<10)?92612:
(tor_registry_ok==0?92613:
(mgmt_co_approved==0?92614:
(fin_backing_ok==0?92615:
(infra_connected==0||tax_regime_active==0?92616:
(signed_qes==0?92617:
(tor_mode==2?102612:
(tor_mode==1?102611:102610)))))))));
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
=tr_mode>2||cert_mo>120||coverage_bp>10000?92700:
(cert_mo<6||cert_mo>60?92701:
((tr_mode==1&&coverage_bp<9500)||(tr_mode!=1&&coverage_bp<8500)?92702:
(ts_plan_approved==0?92703:
(vuln_assessed==0?92704:
(staff_attested==0?92705:
(access_ctrl_ok==0||cctv_retention_ok==0?92706:
(signed_qes==0?92707:
(tr_mode==2?102702:
(tr_mode==1?102701:102700)))))))));
fn ts_proc_ext_vet_4979fz_v147(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=92980&&result<=102982
=m>2||t>120||s>10000?92980:(t<1||t>60?92981:((m==0&&s<9500)||(m!=0&&s<9000)?92982:(f0==0?92983:(f1==0?92984:(f2==0?92985:(f3==0||f4==0?92986:(q==0?92987:(m==2?102982:(m==1?102981:102980)))))))));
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
=wst_mode>2||haul_mo>120||recyc_bp>10000?92760:
(haul_mo<1||haul_mo>60?92761:
((wst_mode==2&&recyc_bp<8500)||(wst_mode!=2&&recyc_bp<5000)?92762:
(lic_ok==0?92763:
(passport_ok==0?92764:
(fgis_utko_ok==0?92765:
(glonass_ok==0||polygon_ok==0?92766:
(signed_qes==0?92767:
(wst_mode==2?102762:
(wst_mode==1?102761:102760)))))))));
fn ts_proc_ext_waste_89fz_v151(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=93060&&result<=103062
=m>2||t>120||s>10000?93060:(t<1||t>60?93061:((m==0&&s<9850)||(m!=0&&s<9400)?93062:(f0==0?93063:(f1==0?93064:(f2==0?93065:(f3==0||f4==0?93066:(q==0?93067:(m==2?103062:(m==1?103061:103060)))))))));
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
=wat_mode>2||zone_mo>120||purity_bp>10000?92750:
(zone_mo<1||zone_mo>60?92751:
((wat_mode==0&&purity_bp<9900)||(wat_mode!=0&&purity_bp<9200)?92752:
(sanpin_ok==0?92753:
(meter_cal_ok==0?92754:
(discharge_perm_ok==0?92755:
(monitoring_ok==0||backup_well_ok==0?92756:
(signed_qes==0?92757:
(wat_mode==2?102752:
(wat_mode==1?102751:102750)))))))));
fn ts_proc_ext_water_74fz_v149(m:int,t:int,s:int,f0:int,f1:int,f2:int,f3:int,f4:int,q:int)->int
ensures result>=93020&&result<=103022
=m>2||t>120||s>10000?93020:(t<1||t>60?93021:((m==0&&s<9700)||(m!=0&&s<9200)?93022:(f0==0?93023:(f1==0?93024:(f2==0?93025:(f3==0||f4==0?93026:(q==0?93027:(m==2?103022:(m==1?103021:103020)))))))));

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
=regime<1||regime>3||nmck_rub_k<=0||nat_regime_code<0||nat_regime_code>3?90100:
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
(op_mode==2?101112:
(op_mode==1?101111:101110)))))))));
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
=pd_mode>2||nmck_bln>50||reply_wd>10?91300:
(eis_notice_ok==0?91301:
((pd_mode!=2&&nmck_bln<2)||(pd_mode==2&&nmck_bln<1)?91302:
(reply_wd<1||reply_wd>2?91303:
(protocol_signed==0?91304:
(no_threshold_split==0?91305:
(public_access_ok==0||eis_archived==0?91306:
(signed_qes==0?91307:
(pd_mode==2?101302:
(pd_mode==1?101301:101300)))))))));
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
(nr_mode==2?101042:
(nr_mode==1?101041:101040)))))))));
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
=rn_mode>2||unit_pct>200||qty_units>100?91260:
(dept_list_ok==0?91261:
(unit_pct>100?91262:
(qty_units<1||qty_units>50?91263:
(norm_cost_ok==0?91264:
(grbs_approved==0?91265:
(eis_published==0||no_excess_flag==0?91266:
(signed_qes==0?91267:
(rn_mode==2?101262:
(rn_mode==1?101261:101260)))))))));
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
(rn_mode==2?100972:
(rn_mode==1?100971:100970)))))))));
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
(smp_mode==2?100832:
(smp_mode==1?100831:100830))))))))));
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
(contract_term_m<1||contract_term_m>36?91072:
(fee_pct>5?91073:
(no_participant_link==0?91074:
(no_commission_role==0||no_nmck_override==0?91075:
(liability_defined==0?91076:
(signed_qes==0?91077:
(so_mode==2?101072:
(so_mode==1?101071:101070)))))))));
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
=sb_mode>2||sub_share_pct>100||pay_days_wd>60?91170:
(sub_share_pct<25?91171:
(pay_days_wd>7?91172:
(smp_status_ok==0?91173:
(declaration_attached==0?91174:
(no_illegal_cession==0?91175:
(eis_report_ok==0||penalty_clause_ok==0?91176:
(signed_qes==0?91177:
(sb_mode==2?101172:
(sb_mode==1?101171:101170)))))))));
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
=rz_mode>2||months_left>60||etp_count>20?91240:
(months_left<4||months_left>36?91241:
(etp_count<1?91242:
(egrul_verified==0?91243:
(not_offshore==0?91244:
(no_ban_flag==0?91245:
(docs_current==0||etp_synced==0?91246:
(signed_qes==0?91247:
(rz_mode==2?101242:
(rz_mode==1?101241:101240)))))))));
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
(entity_kind==2?100662:
(entity_kind==1?100661:100660))))))))));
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
(wo_mode==2?101222:
(wo_mode==1?101221:101220)))))))));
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
ts_life_cycle_contract_art34_16(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_proc_223fz_position_art2(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==130?
ts_public_discussion_art20(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==131?
ts_proc_223fz_monthly_report_art4_19(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==132?
ts_expert_org_art41(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==133?
ts_proc_223fz_innovative_plan_art4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==134?
ts_proc_223fz_e_store_sme_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==135?
ts_proc_223fz_closed_art3_5(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==136?
ts_proc_223fz_request_quotes_sme_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==137?
ts_proc_223fz_request_proposals_sme_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_proc_223fz_contract_amend_art4_5(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==144?
ts_proc_223fz_single_supplier_art3_6(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==145?
ts_proc_223fz_subcontract_sme_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==146?
ts_proc_223fz_indep_guarantee_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==147?
ts_proc_223fz_electronic_acceptance_art3_4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==148?
ts_proc_223fz_rnp_223_art5(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==149?
ts_proc_223fz_national_regime_pp1875(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==150?
ts_proc_223fz_sme_plan_art4(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==151?
ts_proc_223fz_electronic_operator_art3_3(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==152?
ts_proc_223fz_anti_corruption_art3(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_proc_223fz_monthly_registry_art4_19(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_proc_223fz_electronic_act_v86(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_proc_223fz_framework_contract_v91(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_proc_223fz_sme_quota_v112(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==229?
ts_proc_223fz_price_reduction_v112(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==230?
ts_proc_223fz_single_source_v113(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==231?
ts_proc_223fz_contract_registry_v113(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==232?
ts_proc_223fz_bid_security_v114(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==233?
ts_proc_223fz_lot_splitting_v114(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==234?
ts_proc_223fz_advance_guarantee_v115(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==235?
ts_proc_223fz_performance_bond_v115(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==236?
ts_proc_223fz_fas_appeal_v116(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==237?
ts_proc_223fz_price_escalation_v116(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==238?
ts_proc_223fz_rnp_inclusion_v117(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_proc_223fz_localization_audit_v124(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==254?
ts_proc_223fz_force_majeure_v125(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==255?
ts_proc_223fz_bank_escrow_v125(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==256?
ts_proc_ext_concession_115fz_v126(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==257?
ts_proc_ext_offset_223fz_v126(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==258?
ts_proc_ext_ppp_224fz_v127(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==259?
ts_proc_ext_spic_488fz_v127(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==260?
ts_proc_ext_sez_116fz_v128(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==261?
ts_proc_ext_tor_473fz_v128(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==262?
ts_proc_ext_freeport_212fz_v129(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==263?
ts_proc_ext_arctic_193fz_v129(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==264?
ts_proc_ext_inno_cluster_216fz_v130(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==265?
ts_proc_ext_skolkovo_244fz_v130(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==266?
ts_proc_ext_medtech_323fz_v131(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==267?
ts_proc_ext_pharma_61fz_v131(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==268?
ts_proc_ext_energy_261fz_v132(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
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
ts_proc_ext_sea_81fz_v139(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==283?
ts_proc_ext_river_24fz_v139(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==284?
ts_proc_ext_edu_273fz_v140(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==285?
ts_proc_ext_cult_3612fz_v140(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==286?
ts_proc_ext_sport_329fz_v141(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==287?
ts_proc_ext_science_127fz_v141(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==288?
ts_proc_ext_agro_264fz_v142(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==289?
ts_proc_ext_forest_200fz_v142(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==290?
ts_proc_ext_mining_2395fz_v143(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==291?
ts_proc_ext_fish_166fz_v143(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==292?
ts_proc_ext_hunt_209fz_v144(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==293?
ts_proc_ext_meteo_113fz_v144(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==294?
ts_proc_ext_geod_431fz_v145(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==295?
ts_proc_ext_metro_102fz_v145(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==296?
ts_proc_ext_metrology_lab_102fz_v146(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==297?
ts_proc_ext_sanit_52fz_v146(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==298?
ts_proc_ext_vet_4979fz_v147(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==299?
ts_proc_ext_quar_206fz_v147(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==300?
ts_proc_ext_food_29fz_v148(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==301?
ts_proc_ext_seed_454fz_v148(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==302?
ts_proc_ext_water_74fz_v149(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==303?
ts_proc_ext_forest_200fz_v149(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==304?
ts_proc_ext_subsoil_2395fz_v150(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==305?
ts_proc_ext_air_96fz_v150(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==306?
ts_proc_ext_waste_89fz_v151(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==307?
ts_proc_ext_soil_101fz_v151(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==308?
ts_proc_ext_tpl_gate(93080,0,9880,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==309?
ts_proc_ext_tpl_gate(93090,2,9920,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==310?
ts_proc_ext_tpl_gate(93100,0,9900,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==311?
ts_proc_ext_tpl_gate(93110,2,9940,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==312?
ts_proc_ext_tpl_gate(93120,0,9910,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==313?
ts_proc_ext_tpl_gate(93130,2,9950,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==314?ts_proc_ext_tpl_gate(93140,0,9920,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==315?ts_proc_ext_tpl_gate(93150,2,9960,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==316?ts_proc_ext_tpl_gate(93160,0,9930,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==317?ts_proc_ext_tpl_gate(93170,2,9970,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==318?ts_proc_ext_tpl_gate(93180,0,9940,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==319?ts_proc_ext_tpl_gate(93190,2,9980,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==320?ts_proc_ext_tpl_gate(93200,0,9950,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==321?ts_proc_ext_tpl_gate(93210,2,9985,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==322?ts_proc_ext_tpl_gate(93220,0,9955,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==323?ts_proc_ext_tpl_gate(93230,2,9988,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==324?ts_proc_ext_tpl_gate(93240,0,9960,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==325?ts_proc_ext_tpl_gate(93250,2,9990,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==326?ts_proc_ext_tpl_gate(93260,0,9965,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==327?ts_proc_ext_tpl_gate(93270,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==328?ts_proc_ext_tpl_gate(93280,0,9970,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==329?ts_proc_ext_tpl_gate(93290,2,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==330?ts_proc_ext_tpl_gate(93300,1,9965,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==331?ts_proc_ext_tpl_gate(93310,0,9985,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==332?ts_proc_ext_tpl_gate(93320,2,9975,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==333?ts_proc_ext_tpl_gate(93330,1,9990,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==334?ts_proc_ext_tpl_gate(93340,0,9980,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==335?ts_proc_ext_tpl_gate(93350,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==336?ts_proc_ext_tpl_gate(93360,1,9978,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==337?ts_proc_ext_tpl_gate(93370,0,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==338?ts_proc_ext_tpl_gate(93380,2,9982,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==339?ts_proc_ext_tpl_gate(93390,1,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==340?ts_proc_ext_tpl_gate(93400,0,9984,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==341?ts_proc_ext_tpl_gate(93410,2,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==342?ts_proc_ext_tpl_gate(93420,1,9986,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==343?ts_proc_ext_tpl_gate(93430,0,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==344?ts_proc_ext_tpl_gate(93440,2,9988,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==345?ts_proc_ext_tpl_gate(93450,1,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==346?ts_proc_ext_tpl_gate(93460,0,9982,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==347?ts_proc_ext_tpl_gate(93470,2,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==348?ts_proc_ext_tpl_gate(93480,1,9987,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==349?ts_proc_ext_tpl_gate(93490,0,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==350?ts_proc_ext_tpl_gate(93500,2,9991,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==351?ts_proc_ext_tpl_gate(93510,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==352?ts_proc_ext_tpl_gate(93520,0,9989,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==353?ts_proc_ext_tpl_gate(93530,2,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==354?ts_proc_ext_tpl_gate(93540,1,9988,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==355?ts_proc_ext_tpl_gate(93550,0,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==356?ts_proc_ext_tpl_gate(93560,2,9990,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==357?ts_proc_ext_tpl_gate(93570,1,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==358?ts_proc_ext_tpl_gate(93580,0,9986,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==359?ts_proc_ext_tpl_gate(93590,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==360?ts_proc_ext_tpl_gate(93600,1,9991,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==361?ts_proc_ext_tpl_gate(93610,0,9987,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==362?ts_proc_ext_tpl_gate(93620,2,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==363?ts_proc_ext_tpl_gate(93630,1,9989,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==364?ts_proc_ext_tpl_gate(93640,0,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==365?ts_proc_ext_tpl_gate(93650,2,9990,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==366?ts_proc_ext_tpl_gate(93660,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==367?ts_proc_ext_tpl_gate(93670,0,9991,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==368?ts_proc_ext_tpl_gate(93680,2,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==369?ts_proc_ext_tpl_gate(93690,1,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==370?ts_proc_ext_tpl_gate(93700,0,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==371?ts_proc_ext_tpl_gate(93710,2,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==372?ts_proc_ext_tpl_gate(93720,1,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==373?ts_proc_ext_tpl_gate(93730,0,9988,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==374?ts_proc_ext_tpl_gate(93740,2,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==375?ts_proc_ext_tpl_gate(93750,1,9989,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==376?ts_proc_ext_tpl_gate(93760,0,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==377?ts_proc_ext_tpl_gate(93770,2,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==378?ts_proc_ext_tpl_gate(93780,1,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==379?ts_proc_ext_tpl_gate(93790,0,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==380?ts_proc_ext_tpl_gate(93800,2,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==381?ts_proc_ext_tpl_gate(93810,1,9998,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==382?ts_proc_ext_tpl_gate(93820,0,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==383?ts_proc_ext_tpl_gate(93830,2,9991,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==384?ts_proc_ext_tpl_gate(93840,1,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==385?ts_proc_ext_tpl_gate(93850,0,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==386?ts_proc_ext_tpl_gate(93860,2,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==387?ts_proc_ext_tpl_gate(93870,1,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==388?ts_proc_ext_tpl_gate(93880,0,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==389?ts_proc_ext_tpl_gate(93890,2,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==390?ts_proc_ext_tpl_gate(93900,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==391?ts_proc_ext_tpl_gate(93910,0,9998,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==392?ts_proc_ext_tpl_gate(93920,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==393?ts_proc_ext_tpl_gate(93930,1,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==394?ts_proc_ext_tpl_gate(93940,0,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==395?ts_proc_ext_tpl_gate(93950,2,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==396?ts_proc_ext_tpl_gate(93960,1,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==397?ts_proc_ext_tpl_gate(93970,0,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==398?ts_proc_ext_tpl_gate(93980,2,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==399?ts_proc_ext_tpl_gate(93990,1,9998,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==400?ts_proc_ext_tpl_gate(94000,0,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==401?ts_proc_ext_tpl_gate(94010,2,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==402?ts_proc_ext_tpl_gate(94020,1,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==403?ts_proc_ext_tpl_gate(94030,0,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==404?ts_proc_ext_tpl_gate(94040,2,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==405?ts_proc_ext_tpl_gate(94050,1,9998,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==406?ts_proc_ext_tpl_gate(94060,0,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==407?ts_proc_ext_tpl_gate(94070,2,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==408?ts_proc_ext_tpl_gate(94080,1,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==409?ts_proc_ext_tpl_gate(94090,0,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==410?ts_proc_ext_tpl_gate(94100,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==411?ts_proc_ext_tpl_gate(94110,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==412?ts_proc_ext_tpl_gate(94120,0,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==413?ts_proc_ext_tpl_gate(94130,2,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==414?ts_proc_ext_tpl_gate(94140,1,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==415?ts_proc_ext_tpl_gate(94150,0,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==416?ts_proc_ext_tpl_gate(94160,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==417?ts_proc_ext_tpl_gate(94170,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==418?ts_proc_ext_tpl_gate(94180,0,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==419?ts_proc_ext_tpl_gate(94190,2,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==420?ts_proc_ext_tpl_gate(94200,1,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==421?ts_proc_ext_tpl_gate(94210,0,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==422?ts_proc_ext_tpl_gate(94220,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==423?ts_proc_ext_tpl_gate(94230,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==424?ts_proc_ext_tpl_gate(94240,0,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==425?ts_proc_ext_tpl_gate(94250,2,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==426?ts_proc_ext_tpl_gate(94260,1,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==427?ts_proc_ext_tpl_gate(94270,0,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==428?ts_proc_ext_tpl_gate(94280,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==429?ts_proc_ext_tpl_gate(94290,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==430?ts_proc_ext_tpl_gate(94300,0,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==431?ts_proc_ext_tpl_gate(94310,2,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==432?ts_proc_ext_tpl_gate(94320,1,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==433?ts_proc_ext_tpl_gate(94330,0,9997,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==434?ts_proc_ext_tpl_gate(94340,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==435?ts_proc_ext_tpl_gate(94350,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==436?ts_proc_ext_tpl_gate(94360,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==437?ts_proc_ext_tpl_gate(94370,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==438?ts_proc_ext_tpl_gate(94380,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==439?ts_proc_ext_tpl_gate(94390,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==440?ts_proc_ext_tpl_gate(94400,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==441?ts_proc_ext_tpl_gate(94410,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==442?ts_proc_ext_tpl_gate(94420,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==443?ts_proc_ext_tpl_gate(94430,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==444?ts_proc_ext_tpl_gate(94440,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==445?ts_proc_ext_tpl_gate(94450,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==446?ts_proc_ext_tpl_gate(94460,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==447?ts_proc_ext_tpl_gate(94470,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==448?ts_proc_ext_tpl_gate(94480,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==449?ts_proc_ext_tpl_gate(94490,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==450?ts_proc_ext_tpl_gate(94500,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==451?ts_proc_ext_tpl_gate(94510,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==452?ts_proc_ext_tpl_gate(94520,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==453?ts_proc_ext_tpl_gate(94530,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==454?ts_proc_ext_tpl_gate(94540,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==455?ts_proc_ext_tpl_gate(94550,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==456?ts_proc_ext_tpl_gate(94560,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==457?ts_proc_ext_tpl_gate(94570,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==458?ts_proc_ext_tpl_gate(94580,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==459?ts_proc_ext_tpl_gate(94590,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==460?ts_proc_ext_tpl_gate(94600,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==461?ts_proc_ext_tpl_gate(94610,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==462?ts_proc_ext_tpl_gate(94620,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==463?ts_proc_ext_tpl_gate(94630,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==464?ts_proc_ext_tpl_gate(94640,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==465?ts_proc_ext_tpl_gate(94650,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==466?ts_proc_ext_tpl_gate(94660,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==467?ts_proc_ext_tpl_gate(94670,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==468?ts_proc_ext_tpl_gate(94680,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==469?ts_proc_ext_tpl_gate(94690,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==470?ts_proc_ext_tpl_gate(94700,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==471?ts_proc_ext_tpl_gate(94710,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==472?ts_proc_ext_tpl_gate(94720,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==473?ts_proc_ext_tpl_gate(94730,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==474?ts_proc_ext_tpl_gate(94740,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==475?ts_proc_ext_tpl_gate(94750,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==476?ts_proc_ext_tpl_gate(94760,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==477?ts_proc_ext_tpl_gate(94770,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==478?ts_proc_ext_tpl_gate(94780,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==479?ts_proc_ext_tpl_gate(94790,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==480?ts_proc_ext_tpl_gate(94800,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==481?ts_proc_ext_tpl_gate(94810,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==482?ts_proc_ext_tpl_gate(94820,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==483?ts_proc_ext_tpl_gate(94830,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==484?ts_proc_ext_tpl_gate(94840,2,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==485?ts_proc_ext_tpl_gate(94850,1,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==486?ts_proc_ext_tpl_gate(94860,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==487?ts_proc_ext_tpl_gate(94870,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==488?ts_proc_ext_tpl_gate(94880,2,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==489?ts_proc_ext_tpl_gate(94890,1,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==490?ts_proc_ext_tpl_gate(94900,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==491?ts_proc_ext_tpl_gate(94910,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==492?ts_proc_ext_tpl_gate(94920,2,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==493?ts_proc_ext_tpl_gate(94930,1,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==494?ts_proc_ext_tpl_gate(94940,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==495?ts_proc_ext_tpl_gate(94950,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==496?ts_proc_ext_tpl_gate(94960,2,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==497?ts_proc_ext_tpl_gate(94970,1,9996,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==498?ts_proc_ext_tpl_gate(94980,2,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==499?ts_proc_ext_tpl_gate(94990,1,9995,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==500?ts_proc_ext_tpl_gate(95000,2,9991,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==501?ts_proc_ext_tpl_gate(95010,1,9994,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==502?ts_proc_ext_tpl_gate(95020,2,9990,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==503?ts_proc_ext_tpl_gate(95030,1,9993,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==504?ts_proc_ext_tpl_gate(95040,2,9989,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==505?ts_proc_ext_tpl_gate(95050,1,9992,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==506?ts_proc_ext_tpl_gate(95060,2,9988,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==507?ts_proc_ext_tpl_gate(95070,1,9991,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==508?ts_proc_ext_tpl_gate(95080,2,9987,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==509?ts_proc_ext_tpl_gate(95090,1,9990,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==510?ts_proc_ext_tpl_gate(95100,2,9986,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==511?ts_proc_ext_tpl_gate(95110,1,9989,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==512?ts_proc_ext_tpl_gate(95120,2,9985,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==513?ts_proc_ext_tpl_gate(95130,1,9988,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==514?ts_proc_ext_tpl_gate(95140,2,9984,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==515?ts_proc_ext_tpl_gate(95150,1,9987,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==516?ts_proc_ext_tpl_gate(95160,2,9983,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==517?ts_proc_ext_tpl_gate(95170,1,9986,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==518?ts_proc_ext_tpl_gate(95180,2,9982,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==519?ts_proc_ext_tpl_gate(95190,1,9985,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==520?ts_proc_ext_tpl_gate(95200,2,9981,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==521?ts_proc_ext_tpl_gate(95210,1,9984,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==522?ts_proc_ext_tpl_gate(95220,2,9980,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==523?ts_proc_ext_tpl_gate(95230,1,9983,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==524?ts_proc_ext_tpl_gate(95240,2,9979,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==525?ts_proc_ext_tpl_gate(95250,1,9982,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==526?ts_proc_ext_tpl_gate(95260,2,9978,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==527?ts_proc_ext_tpl_gate(95270,1,9981,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==528?ts_proc_ext_tpl_gate(95280,2,9977,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==529?ts_proc_ext_tpl_gate(95290,1,9980,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==530?ts_proc_ext_tpl_gate(95300,2,9976,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==531?ts_proc_ext_tpl_gate(95310,1,9979,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==532?ts_proc_ext_tpl_gate(95320,2,9975,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==533?ts_proc_ext_tpl_gate(95330,1,9978,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==534?ts_proc_ext_tpl_gate(95340,2,9974,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==535?ts_proc_ext_tpl_gate(95350,1,9977,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==536?ts_proc_ext_tpl_gate(95360,2,9973,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==537?ts_proc_ext_tpl_gate(95370,1,9976,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==538?ts_proc_ext_tpl_gate(95380,2,9972,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==539?ts_proc_ext_tpl_gate(95390,1,9975,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==540?ts_proc_ext_tpl_gate(95400,2,9971,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==541?ts_proc_ext_tpl_gate(95410,1,9974,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==542?ts_proc_ext_tpl_gate(95420,2,9970,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==543?ts_proc_ext_tpl_gate(95430,1,9973,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==544?ts_proc_ext_tpl_gate(95440,2,9969,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==545?ts_proc_ext_tpl_gate(95450,1,9972,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==546?ts_proc_ext_tpl_gate(95460,2,9968,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==547?ts_proc_ext_tpl_gate(95470,1,9971,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==548?ts_proc_ext_tpl_gate(95480,2,9967,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==549?ts_proc_ext_tpl_gate(95490,1,9970,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):90099))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));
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
