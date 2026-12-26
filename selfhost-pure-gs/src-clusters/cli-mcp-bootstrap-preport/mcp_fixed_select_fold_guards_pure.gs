// mcp_fixed_select_fold_guards_pure.gs — src/mcp-stdio.mjs:9586-9685
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: select_route(same_type, same_ref, lit_bool, cond_val, seq_a, seq_b, kind_match)
//         -> 0=fail, 1=return_a, 2=return_b, 3=seq_choice, 4=coord_select
// mode 2: tag_test_route(is_variant, name_eq, is_choice, ordinal_ok)
//         -> 0=fail, 1=lit_true, 2=lit_false, 3=choice_select, 4=eq_tag
// mode 3: compare_route(same_ref, is_scalar, has_seq, has_fields, has_cases, var_a, var_b)
//         -> 0=fail, 1=lit_true, 2=scalar_eq, 3=seq_eq, 4=fields_and, 5=cases_eq, 6=variant_pair
// mode 4: int_bin_fold(op, x, y)  op: 1=add, 2=sub(>=0), 3=eq, 4=lt, 5=gt, 6=gte, 7=lte
// mode 5: both_route(same_ref, a_is_lit, a_val) -> 1=return_a, 2=return_b, 3=term_and
fn mcp_select_route(same_type: int, same_ref: int, lit_bool: int, cond_val: int, seq_a: int, seq_b: int, kind_match: int) -> int =
  same_type == 0 ? 0
  : same_ref != 0 ? 1
  : lit_bool != 0 ? (cond_val != 0 ? 1 : 2)
  : (seq_a != 0 || seq_b != 0) ? (seq_a != 0 && seq_b != 0 ? 3 : 0)
  : kind_match == 0 ? 0
  : 4;

fn mcp_tag_test_route(is_variant: int, name_eq: int, is_choice: int, ordinal_ok: int) -> int =
  is_variant != 0 ? (name_eq != 0 ? 1 : 2)
  : is_choice != 0 ? 3
  : ordinal_ok != 0 ? 4
  : 0;

fn mcp_compare_route(same_ref: int, is_scalar: int, has_seq: int, has_fields: int, has_cases: int, var_a: int, var_b: int) -> int =
  same_ref != 0 ? 1
  : is_scalar != 0 ? 2
  : has_seq != 0 ? 3
  : has_fields != 0 ? 4
  : has_cases == 0 ? 0
  : (var_a != 0 && var_b != 0) ? 6
  : (var_a != 0 || var_b != 0) ? 0
  : 5;

fn mcp_int_bin_fold(op: int, x: int, y: int) -> int =
  op == 1 ? x + y
  : op == 2 ? (x >= y ? x - y : 0)
  : op == 3 ? (x == y ? 1 : 0)
  : op == 4 ? (x < y ? 1 : 0)
  : op == 5 ? (x > y ? 1 : 0)
  : op == 6 ? (x >= y ? 1 : 0)
  : op == 7 ? (x <= y ? 1 : 0)
  : 0;

fn mcp_both_route(same_ref: int, a_is_lit: int, a_val: int) -> int =
  same_ref != 0 ? 1
  : a_is_lit != 0 ? (a_val != 0 ? 2 : 1)
  : 3;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? mcp_select_route(a, b, c, d, e, f, g)
  : mode == 2 ? mcp_tag_test_route(a, b, c, d)
  : mode == 3 ? mcp_compare_route(a, b, c, d, e, f, g)
  : mode == 4 ? mcp_int_bin_fold(a, b, c)
  : mode == 5 ? mcp_both_route(a, b, c)
  : 0;
