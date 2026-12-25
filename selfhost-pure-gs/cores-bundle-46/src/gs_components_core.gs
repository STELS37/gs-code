// Pure-GS native-components declaration validation, identity & binding core
// Extracted from gs-code/src/native-components.mjs (8,572 B, 153 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn nc_compare(a: int, b: int) -> int =
  (a < b) ? (0 - 1) : ((a > b) ? 1 : 0);

fn nc_dep_pair_cmp(name_a: int, id_a: int, name_b: int, id_b: int) -> int =
  (id_a < id_b) ? (0 - 1) :
    ((id_a > id_b) ? 1 :
      nc_compare(name_a, name_b));

fn nc_summary_cache_hit(has_prev: int, prev_size: int, cur_size: int, all_deps_eq: int) -> int =
  (has_prev == 1) ? ((prev_size == cur_size) ? ((all_deps_eq == 1) ? 1 : 0) : 0) : 0;

fn nc_summary_entry_action(cache_hit: int, binding_id_eq: int) -> int =
  (cache_hit == 0) ? 0 :
    ((binding_id_eq == 1) ? 1 : 2);

fn nc_node_rewrite_kind(is_var: int, has_slot: int, is_invoke: int, has_args: int) -> int =
  (is_var == 1) ? ((has_slot == 1) ? 1 : 0) :
    ((is_invoke == 1) ? 2 :
      ((has_args == 1) ? 3 : 0));

fn nc_decl_shape_ok(is_obj: int, is_arr: int, keys_ok: int, params_arr: int, req_int: int, req_nonneg: int) -> int =
  (is_obj != 1) ? 0 :
    ((is_arr == 1) ? 0 :
      ((keys_ok != 1) ? 0 :
        ((params_arr != 1) ? 0 :
          ((req_int != 1) ? 0 :
            ((req_nonneg == 1) ? 1 : 0)))));

fn nc_decl_roots_ok(has_body: int, req_count: int, clauses_len: int) -> int =
  (has_body == 1) ? ((req_count <= clauses_len) ? 1 : 0) : 0;

fn nc_ensures_count(clauses_len: int, req_count: int) -> int =
  (clauses_len >= req_count) ? (clauses_len - req_count) : (0 - 1);

fn nc_interface_eq(p_eq: int, res_eq: int, req_len_eq: int, ens_len_eq: int) -> int =
  (p_eq == 1) ? ((res_eq == 1) ? ((req_len_eq == 1) ? ((ens_len_eq == 1) ? 1 : 0) : 0) : 0) : 0;

fn nc_depends_on_caller(is_changed: int, any_dep_forbidden: int) -> int =
  (is_changed == 1) ? 1 : ((any_dep_forbidden == 1) ? 1 : 0);

fn nc_bind_action(in_bound: int, has_by_id: int, has_cand: int) -> int =
  (in_bound == 1) ? 0 :
    ((has_by_id == 1) ? 1 :
      ((has_cand == 1) ? 2 : 3));

fn nc_name_suffix_needed(colliding: int) -> int =
  (colliding == 1) ? 1 : 0;

fn nc_decl_root_slice_ok(total_roots: int, req_count: int) -> int =
  (total_roots >= (1 + req_count)) ? 1 : 0;

fn nc_decl_ensures_from_roots(total_roots: int, req_count: int) -> int =
  (total_roots >= (1 + req_count)) ? (total_roots - 1 - req_count) : (0 - 1);

fn nc_reused_flag(has_by_id: int, has_cand: int) -> int =
  (has_by_id == 1) ? 1 : ((has_cand == 1) ? 1 : 0);

fn nc_export_closure_count(reused_count: int, emitted_count: int) -> int =
  (emitted_count >= 1) ? emitted_count : (0 - 1);

fn nc_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 0) ? nc_compare(a, b) :
    ((op == 1) ? nc_dep_pair_cmp(a, b, c, d) :
      ((op == 2) ? nc_summary_cache_hit(a, b, c, d) :
        ((op == 3) ? nc_summary_entry_action(a, b) :
          ((op == 4) ? nc_node_rewrite_kind(a, b, c, d) :
            ((op == 5) ? nc_decl_shape_ok(a, b, c, d, e, f) :
              ((op == 6) ? nc_decl_roots_ok(a, b, c) :
                nc_ensures_count(a, b)))))));

fn nc_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 8) ? nc_interface_eq(a, b, c, d) :
    ((op == 9) ? nc_depends_on_caller(a, b) :
      ((op == 10) ? nc_bind_action(a, b, c) :
        ((op == 11) ? nc_name_suffix_needed(a) :
          ((op == 12) ? nc_decl_root_slice_ok(a, b) :
            ((op == 13) ? nc_decl_ensures_from_roots(a, b) :
              ((op == 14) ? nc_reused_flag(a, b) :
                ((op == 15) ? nc_export_closure_count(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? nc_dispatch_lo(op, a, b, c, d, e, f) : nc_dispatch_hi(op, a, b, c, d);
