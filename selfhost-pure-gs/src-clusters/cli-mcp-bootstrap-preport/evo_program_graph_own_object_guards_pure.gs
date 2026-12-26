// Pure-GS port of src/evolution.mjs:18746-18845 (W243)
// importNativeProgramGraph, encodeProgramObjects, ownObjectData guards
fn import_graph_valid(is_wire: int, root_h: int, sem_h: int, is_arr: int, no_extra: int) -> int =
  (is_wire != 0 && root_h != 0 && sem_h != 0 && is_arr != 0 && no_extra != 0) ? 1 : 0;

fn graph_item_valid(is_arr: int, len: int, is_hash: int, not_dup: int, h_match: int) -> int =
  (is_arr != 0 && len == 2 && is_hash != 0 && not_dup != 0 && h_match != 0) ? 1 : 0;

fn store_object_action(seen: int, inserted: int) -> int =
  seen != 0 ? 0 : (inserted != 0 ? 1 : 2);

fn expr_cache_hit(has_expr: int) -> int = has_expr != 0 ? 1 : 0;

fn fn_reuse_action(has_prior: int, seen: int) -> int =
  has_prior == 0 ? 0 : (seen != 0 ? 1 : 2);

fn own_root_valid(owned: int, truthy: int, is_obj: int, is_proxy: int, is_arr: int) -> int =
  owned != 0 ? 2 : ((truthy != 0 && is_obj != 0 && is_proxy == 0 && is_arr == 0) ? 1 : 0);

fn own_scalar_ok(is_null: int, is_undef: int, is_str: int, is_bool: int, is_fin: int) -> int =
  (is_null != 0 || is_undef != 0 || is_str != 0 || is_bool != 0 || is_fin != 0) ? 1 : 0;

fn own_value_action(is_obj: int, is_proxy: int, is_map: int, is_own: int, is_act: int) -> int =
  (is_obj == 0 || is_proxy != 0) ? 0 :
  (is_map != 0 ? 1 : (is_own != 0 ? 2 : (is_act != 0 ? 0 : 3)));

fn own_proto_ok(is_arr: int, proto_arr: int, proto_obj: int, proto_null: int) -> int =
  is_arr != 0 ? (proto_arr != 0 ? 1 : 0) : ((proto_obj != 0 || proto_null != 0) ? 1 : 0);

fn dense_array_ok(keys_len: int, arr_len: int, last_is_len: int, idx_ok: int) -> int =
  (keys_len == arr_len + 1 && last_is_len != 0 && idx_ok != 0) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? import_graph_valid(a, b, c, d, e) :
  mode == 1 ? graph_item_valid(a, b, c, d, e) :
  mode == 2 ? store_object_action(a, b) :
  mode == 3 ? expr_cache_hit(a) :
  mode == 4 ? fn_reuse_action(a, b) :
  mode == 5 ? own_root_valid(a, b, c, d, e) :
  mode == 6 ? own_scalar_ok(a, b, c, d, e) :
  mode == 7 ? own_value_action(a, b, c, d, e) :
  mode == 8 ? own_proto_ok(a, b, c, d) :
  mode == 9 ? dense_array_ok(a, b, c, d) :
  999;
