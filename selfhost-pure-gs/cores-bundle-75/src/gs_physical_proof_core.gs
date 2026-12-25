fn use_indexed_proof(has_param_limits:int) -> int =
  has_param_limits != 0 ? 1 : 0;

fn is_exclusive_cell(mode_code:int) -> int =
  mode_code == 1 ? 1 : 0;

fn is_trace_len_match(exp_len:int, act_len:int) -> int =
  exp_len == act_len ? 1 : 0;

fn is_trace_entry_match(exp_op:int, act_op:int, exp_addr:int, act_addr:int) -> int =
  (exp_op == act_op && exp_addr == act_addr) ? 1 : 0;

fn is_state_coverage_match(exp_size:int, act_size:int, missing_count:int) -> int =
  (exp_size == act_size && missing_count == 0) ? 1 : 0;

fn count_observation_pairs(state_size:int, trace_len:int) -> int =
  1 + state_size + trace_len;

fn count_symbol_names(param_count:int, state_size:int, load_trace_count:int) -> int =
  param_count + state_size + load_trace_count;

fn is_load_observable(op_code:int) -> int =
  op_code == 1 ? 1 : 0;

fn is_pair_identity_match(exp_id:int, act_id:int) -> int =
  exp_id == act_id ? 1 : 0;

fn classify_proof_mismatch(trace_len_ok:int, trace_entry_ok:int, cov_ok:int, all_pairs_ok:int) -> int =
  (trace_len_ok == 0 || trace_entry_ok == 0) ? 1 :
  cov_ok == 0 ? 2 :
  all_pairs_ok == 0 ? 3 : 0;

fn has_effect_count_drift(src_loads:int, act_loads:int, src_stores:int, act_stores:int) -> int =
  (src_loads == act_loads && src_stores == act_stores) ? 0 : 1;

fn compute_total_effects(loads:int, stores:int) -> int =
  loads + stores;

fn is_proof_verified(trace_ok:int, cov_ok:int, pairs_ok:int) -> int =
  (trace_ok != 0 && cov_ok != 0 && pairs_ok != 0) ? 1 : 0;

fn classify_proof_path(has_param_limits:int, trace_len:int, state_size:int) -> int =
  has_param_limits != 0 ? 0 :
  (trace_len == 0 && state_size == 0) ? 1 : 2;

fn is_word_width_32(bits:int) -> int =
  bits == 32 ? 1 : 0;

fn compute_observation_index(kind:int, state_size:int, idx:int) -> int =
  kind == 0 ? 0 :
  kind == 1 ? (1 + idx) :
  kind == 2 ? (1 + state_size + idx) : (0 - 1);

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? use_indexed_proof(s1) :
  s0 == 1 ? is_exclusive_cell(s1) :
  s0 == 2 ? is_trace_len_match(s1, s2) :
  s0 == 3 ? is_trace_entry_match(s1, s2, s3, s4) :
  s0 == 4 ? is_state_coverage_match(s1, s2, s3) :
  s0 == 5 ? count_observation_pairs(s1, s2) :
  s0 == 6 ? count_symbol_names(s1, s2, s3) :
  s0 == 7 ? is_load_observable(s1) :
  s0 == 8 ? is_pair_identity_match(s1, s2) :
  s0 == 9 ? classify_proof_mismatch(s1, s2, s3, s4) :
  s0 == 10 ? has_effect_count_drift(s1, s2, s3, s4) :
  s0 == 11 ? compute_total_effects(s1, s2) :
  s0 == 12 ? is_proof_verified(s1, s2, s3) :
  s0 == 13 ? classify_proof_path(s1, s2, s3) :
  s0 == 14 ? is_word_width_32(s1) :
  s0 == 15 ? compute_observation_index(s1, s2, s3) :
  0 - 1;
