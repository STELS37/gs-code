// evo_record_demand_plan_guards_pure.gs — src/evolution.mjs:17846-17945
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: collapse_whole(has_whole, path_len, paths_size) -> 1/0
// mode 2: op_route(is_var, is_fld, is_rec_nw, is_if, is_log, is_sg_nw, has_adm) -> 1..7 or 0
// mode 3: if_branch_demand(choice_k, is_then) -> 1/0 (choice_k: 0=undef, 1=true, 2=false)
// mode 4: logic_rhs_demand(choice_k, is_and) -> 1/0
// mode 5: cache_eligible(has_inv, has_sel) -> 1/0
// mode 6: sink_eligible(coll_len) -> 1/0
fn evo_collapse_whole(hw: int, plen: int, psize: int) -> int =
  hw != 0 || plen == 0 || psize >= 32 || plen > 64 ? 1 : 0;

fn evo_op_route(is_v: int, is_f: int, is_r: int, is_i: int, is_l: int, is_sg: int, has_a: int) -> int =
  is_v != 0 ? 1
  : is_f != 0 ? 2
  : is_r != 0 ? 3
  : is_i != 0 ? 4
  : is_l != 0 ? 5
  : is_sg != 0 ? 6
  : has_a != 0 ? 7
  : 0;

fn evo_if_branch(ck: int, is_then: int) -> int =
  is_then != 0 ? (ck != 2 ? 1 : 0) : (ck != 1 ? 1 : 0);

fn evo_logic_rhs(ck: int, is_and: int) -> int =
  ck == 0 ? 1
  : is_and != 0 ? (ck == 1 ? 1 : 0)
  : (ck == 2 ? 1 : 0);

fn evo_cache_elig(has_i: int, has_s: int) -> int =
  has_i == 0 && has_s == 0 ? 1 : 0;

fn evo_sink_elig(clen: int) -> int =
  clen > 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_collapse_whole(a, b, c)
  : mode == 2 ? evo_op_route(a, b, c, d, e, f, g)
  : mode == 3 ? evo_if_branch(a, b)
  : mode == 4 ? evo_logic_rhs(a, b)
  : mode == 5 ? evo_cache_elig(a, b)
  : mode == 6 ? evo_sink_elig(a)
  : 0;
