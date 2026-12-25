fn validate_fn_signature(has_fn:int, req_len:int, has_state:int, inp_cnt:int, exp_inp:int, all_inp_int:int, is_vec:int, st_ints:int, res_int:int, all_cap_int:int) -> int =
  (has_fn == 1 && req_len == 0 && has_state == 1 && inp_cnt == exp_inp &&
   all_inp_int == 1 && all_cap_int == 1 &&
   ((is_vec == 1 && st_ints == 1) || (is_vec == 0 && st_ints == 0 && res_int == 1))) ? 1 : 0;

fn shape_if(a:int, b:int, a_undef:int, b_undef:int, a_self:int, b_self:int) -> int =
  (a_undef == 1 || b_undef == 1) ? 999 :
  (a_self == 1 && b_self == 1) ? 998 :
  (a_self == 1) ? b :
  (b_self == 1) ? a :
  (a == b) ? a : 999;

fn shape_ints_concat(a:int, b:int, a_undef:int, b_undef:int, a_self:int, b_self:int) -> int =
  (a_undef == 0 && b_undef == 0 && a_self == 0 && b_self == 0 && a >= 0 && b >= 0) ?
  (((a + b) > 129) ? 129 : (a + b)) : 999;

fn validate_width(is_vec:int, raw_w:int, is_undef:int, is_self:int) -> int =
  (is_vec == 0) ? 1 :
  (is_undef == 1 || is_self == 1 || raw_w > 128) ? 0 : 1;

fn compute_name_count(width:int, inp_cnt:int, cap_cnt:int) -> int =
  (width >= 0 && width <= 128 && inp_cnt >= 0 && cap_cnt >= 0) ?
  (width + inp_cnt + cap_cnt) : (0 - 1);

fn validate_ints_node(all_int:int, arg_len:int) -> int =
  (all_int == 1 && arg_len >= 0 && arg_len <= 128) ? 1 : 0;

fn validate_ints_concat_node(a_vec:int, b_vec:int, len_a:int, len_b:int) -> int =
  (a_vec == 1 && b_vec == 1 && len_a >= 0 && len_b >= 0 && (len_a + len_b) <= 128) ?
  (len_a + len_b) : (0 - 1);

fn compute_ints_get_target(vec_len:int, idx:int, idx_neg:int, is_exact:int) -> int =
  (is_exact == 0) ? 0 :
  (idx_neg == 0 && idx < vec_len) ? 1 : 2;

fn validate_if_branch_type(cond_bool:int, y_vec:int, n_vec:int, y_len:int, n_len:int, y_t:int, n_t:int) -> int =
  (cond_bool != 1) ? 0 :
  (y_vec == 1 && n_vec == 1 && y_len == n_len) ? 1 :
  (y_vec == 0 && n_vec == 0 && y_t == n_t && (y_t == 1 || y_t == 2)) ? 2 : 0;

fn validate_ring_op(op_code:int, all_int:int) -> int =
  (all_int == 1 && op_code >= 1 && op_code <= 4) ? 1 : 0;

fn validate_cmp_op(op_code:int, all_int:int) -> int =
  (all_int == 1 && op_code >= 1 && op_code <= 6) ? 1 : 0;

fn validate_bool_op(op_code:int, all_bool:int) -> int =
  (all_bool == 1 && op_code >= 1 && op_code <= 5) ? 1 : 0;

fn validate_literal_type(t:int) -> int =
  (t == 1 || t == 2) ? 1 : 0;

fn validate_normalized_output(has_norm:int, is_vec:int, norm_vec:int, norm_int:int, roots_len:int, width:int) -> int =
  (has_norm == 1 && ((is_vec == 1 && norm_vec == 1 && roots_len == width) ||
                     (is_vec == 0 && norm_int == 1))) ? 1 : 0;

fn clamp_concat_width(a:int, b:int) -> int =
  let s = a + b in (s > 129) ? 129 : s;

fn compute_tick_cost(is_concat:int, len_a:int, len_b:int) -> int =
  (is_concat == 1) ? (1 + len_a + len_b) : (1 + len_a);

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? validate_fn_signature(s1, s2, s3, s4, s5, s6, s7, s8, s9, s10) :
  (s0 == 1) ? shape_if(s1, s2, s3, s4, s5, s6) :
  (s0 == 2) ? shape_ints_concat(s1, s2, s3, s4, s5, s6) :
  (s0 == 3) ? validate_width(s1, s2, s3, s4) :
  (s0 == 4) ? compute_name_count(s1, s2, s3) :
  (s0 == 5) ? validate_ints_node(s1, s2) :
  (s0 == 6) ? validate_ints_concat_node(s1, s2, s3, s4) :
  (s0 == 7) ? compute_ints_get_target(s1, s2, s3, s4) :
  (s0 == 8) ? validate_if_branch_type(s1, s2, s3, s4, s5, s6, s7) :
  (s0 == 9) ? validate_ring_op(s1, s2) :
  (s0 == 10) ? validate_cmp_op(s1, s2) :
  (s0 == 11) ? validate_bool_op(s1, s2) :
  (s0 == 12) ? validate_literal_type(s1) :
  (s0 == 13) ? validate_normalized_output(s1, s2, s3, s4, s5, s6) :
  (s0 == 14) ? clamp_concat_width(s1, s2) :
  (s0 == 15) ? compute_tick_cost(s1, s2, s3) : (0 - 1);
