// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-owned-graph.mjs (20,031 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: check_multi_region_sig(res_type, ints_cnt, bad_param_cnt, is_total) -> 1=candidate, 0=no
//   mode 1: tick_work_ok(work) -> 1 if work + 1 <= 8192 else 0
//   mode 2: check_expand_depth(depth) -> 1 if depth <= 64 else 0
//   mode 3: demand_path_dominance(has_whole, path_len, paths_size) -> 2=already_whole, 1=collapse_whole, 0=add_narrow
//   mode 4: required_arg_mode(op_id) -> 0=if_intersect, 1=first_only(and/or), 2=union_all
//   mode 5: if_branch_demand(choice_state) -> bitmask 1=then, 2=else, 3=both
//   mode 6: bool_rhs_demand(is_and, choice_state) -> 1 if RHS demanded else 0
//   mode 7: check_scalar_sink_eligible(collections_len, has_opt_nonvar) -> 1=eligible, 0=no
//   mode 8: check_pure_scalar_op(op_id) -> 1 if 0 <= op_id <= 15 else 0
//   mode 9: check_expand_call_eligible(is_call, is_scalar_res, all_scalar, has_seq_arg, has_req, is_total, bad_param) -> 1=ok, 0=no

fn check_multi_region_sig(res_type: int, ints_cnt: int, bad_param_cnt: int, is_total: int) -> int =
  (is_total == 0) ? 0 :
  (res_type > 2) ? 0 :
  (bad_param_cnt != 0) ? 0 :
  (ints_cnt > 1) ? 1 : 0;

fn tick_work_ok(work: int) -> int =
  ((work + 1) <= 8192) ? 1 : 0;

fn check_expand_depth(depth: int) -> int =
  (depth <= 64) ? 1 : 0;

fn demand_path_dominance(has_whole: int, path_len: int, paths_size: int) -> int =
  (has_whole != 0) ? 2 :
  (path_len == 0) ? 1 :
  (paths_size >= 32) ? 1 :
  (path_len > 64) ? 1 : 0;

fn required_arg_mode(op_id: int) -> int =
  (op_id == 0) ? 0 :
  (op_id == 1) ? 1 :
  (op_id == 2) ? 1 : 2;

fn if_branch_demand(choice_state: int) -> int =
  (choice_state == 1) ? 1 :
  (choice_state == 2) ? 2 : 3;

fn bool_rhs_demand(is_and: int, choice_state: int) -> int =
  (choice_state == 0) ? 1 :
  (is_and != 0) ? ((choice_state == 1) ? 1 : 0) :
  ((choice_state == 2) ? 1 : 0);

fn check_scalar_sink_eligible(collections_len: int, has_opt_nonvar: int) -> int =
  (collections_len == 0) ? 0 :
  (has_opt_nonvar != 0) ? 0 : 1;

fn check_pure_scalar_op(op_id: int) -> int =
  (op_id <= 15) ? 1 : 0;

fn check_expand_call_eligible(is_call: int, is_scalar_res: int, all_scalar: int, has_seq_arg: int, has_req: int, is_total: int, bad_param: int) -> int =
  (is_call == 0) ? 0 :
  (is_scalar_res == 0) ? 0 :
  (((all_scalar != 0) ? 1 : ((has_seq_arg != 0) ? 1 : 0)) == 0) ? 0 :
  (has_req != 0) ? 0 :
  (is_total == 0) ? 0 :
  (bad_param != 0) ? 0 : 1;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? check_multi_region_sig(s1, s2, s3, s4) :
  (mode == 1) ? tick_work_ok(s1) :
  (mode == 2) ? check_expand_depth(s1) :
  (mode == 3) ? demand_path_dominance(s1, s2, s3) :
  (mode == 4) ? required_arg_mode(s1) :
  (mode == 5) ? if_branch_demand(s1) :
  (mode == 6) ? bool_rhs_demand(s1, s2) :
  (mode == 7) ? check_scalar_sink_eligible(s1, s2) :
  (mode == 8) ? check_pure_scalar_op(s1) :
  (mode == 9) ? check_expand_call_eligible(s1, s2, s3, s4, s5, s6, s7) : (0 - 1);
