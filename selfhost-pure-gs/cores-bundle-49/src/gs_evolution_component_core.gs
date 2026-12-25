// Pure-GS evolution component recipe validation, gating & scoring core
// Extracted from gs-code/src/evolution-component.mjs (7,705 B, 136 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar

fn mix2(a: int, b: int) -> int =
  a * 1315423911 + b * 2654435761 + 17;

fn identity_mix(sig_h: int, pat_h: int, comp_h: int) -> int =
  mix2(mix2(145, sig_h), mix2(pat_h, comp_h));

fn root_tag(pat_h: int) -> int =
  mix2(1013904223, pat_h);

fn node_needs_decl(is_invoc: int, is_call_op: int, callee_total: int) -> int =
  (is_invoc != 0 && (is_call_op == 0 || callee_total == 0)) ? 1 : 0;

fn entry_needs_decl(cached_hit: int, cached_val: int, any_node: int, any_dep: int) -> int =
  (cached_hit != 0) ? ((cached_val != 0) ? 1 : 0) : ((any_node != 0 || any_dep != 0) ? 1 : 0);

fn is_forward_body(is_call_op: int, arg_count: int, param_count: int, all_match: int) -> int =
  (is_call_op != 0 && arg_count == param_count && all_match != 0) ? 1 : 0;

fn can_unwrap_forward(has_callee: int, child_sig: int, parent_sig: int) -> int =
  (has_callee != 0 && child_sig == parent_sig) ? 1 : 0;

fn unwrap_depth(step1: int, step2: int, step3: int, step4: int) -> int =
  1 + ((step1 != 0) ? (1 + ((step2 != 0) ? (1 + ((step3 != 0) ? (1 + ((step4 != 0) ? 1 : 0)) : 0)) : 0)) : 0);

fn accept_gate(has_a: int, has_b: int, sig_a: int, sig_b: int, target_cnt: int, needs_decl: int, prev_id: int) -> int =
  (has_a != 0 && has_b != 0 && sig_a == sig_b && target_cnt > 0 && needs_decl != 0 && prev_id != 0) ? 1 : 0;

fn accept_gate_ids(has_a: int, has_b: int, sig_a: int, sig_b: int, target_cnt: int, prev_id: int, next_id: int) -> int =
  (has_a != 0 && has_b != 0 && sig_a == sig_b && target_cnt > 0 && prev_id != next_id) ? 1 : 0;

fn non_rel_count(total: int, r0: int, r1: int, r2: int, r3: int) -> int =
  ((total >= 1 && r0 == 0) ? 1 : 0) +
  ((total >= 2 && r1 == 0) ? 1 : 0) +
  ((total >= 3 && r2 == 0) ? 1 : 0) +
  ((total >= 4 && r3 == 0) ? 1 : 0);

fn alt_count(non_rel: int, entries: int) -> int =
  (non_rel > 0 && entries > 0) ? (non_rel * entries) : 0;

fn validate_header(schema_ok: int, rel_flag: int, params: int, in_ok: int, res_ok: int, sig_ok: int, root_ok: int) -> int =
  (schema_ok == 0) ? 1 :
  ((rel_flag != 0) ? 2 :
  ((params != 0) ? 3 :
  ((in_ok == 0) ? 4 :
  ((res_ok == 0) ? 5 :
  ((sig_ok == 0) ? 6 :
  ((root_ok == 0) ? 7 : 0))))));

fn validate_body(has_fn: int, fn_sig_ok: int, comp_ok: int, roots_cnt: int, pat_type_ok: int, rt_ok: int) -> int =
  (has_fn == 0) ? 1 :
  ((fn_sig_ok == 0) ? 2 :
  ((comp_ok == 0) ? 3 :
  ((roots_cnt != 1) ? 4 :
  ((pat_type_ok == 0) ? 5 :
  ((rt_ok == 0) ? 6 : 0)))));

fn contract_status_ok(status_code: int) -> int =
  (status_code == 1 || status_code == 2) ? 1 : 0;

fn verify_decision(decoded_ok: int, contracts_ok: int, goals_proven: int, cert_avail: int, cert_verified: int) -> int =
  (decoded_ok == 0 || contracts_ok == 0 || goals_proven == 0) ? 0 :
  ((cert_avail != 1) ? 1 : ((cert_verified != 0) ? 1 : 0));

fn instantiate_gate(target_rel: int, rec_sig: int, fn_sig: int, rec_root: int, tgt_root: int, rec_pat: int, tgt_pat: int) -> int =
  (target_rel == 0 && rec_sig == fn_sig && rec_root == tgt_root && rec_pat == tgt_pat) ? 1 : 0;

fn ec_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? 145 :
  ((op == 1) ? identity_mix(s1, s2, s3) :
  ((op == 2) ? root_tag(s1) :
  ((op == 3) ? node_needs_decl(s1, s2, s3) :
  ((op == 4) ? entry_needs_decl(s1, s2, s3, s4) :
  ((op == 5) ? is_forward_body(s1, s2, s3, s4) :
  ((op == 6) ? can_unwrap_forward(s1, s2, s3) :
  unwrap_depth(s1, s2, s3, s4)))))));

fn ec_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 8) ? accept_gate_ids(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 9) ? non_rel_count(s1, s2, s3, s4, s5) :
  ((op == 10) ? alt_count(s1, s2) :
  ((op == 11) ? validate_header(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 12) ? validate_body(s1, s2, s3, s4, s5, s6) :
  ((op == 13) ? contract_status_ok(s1) :
  ((op == 14) ? verify_decision(s1, s2, s3, s4, s5) :
  ((op == 15) ? instantiate_gate(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 16) ? accept_gate(s1, s2, s3, s4, s5, s6, s7) : -1))))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? ec_lo(op, s1, s2, s3, s4, s5, s6, s7) : ec_hi(op, s1, s2, s3, s4, s5, s6, s7);
