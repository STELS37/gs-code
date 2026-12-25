// Pure-GS zero-libc port of src/cli.mjs capture-receipt & workspace guards (W89).
// Mirrors lines 13605-13682 (merged src/engine.mjs). All flag args are unsigned.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: make_receipt_ok(has_root, comp_len, any_missing_obs) -> 1 ok, 0 null
//   mode=2: bind_header_ok(schema_ok, key_match, impl_match, snap_match, is_array, comp_len) -> 1 ok, 0 null
//   mode=3: bind_entry_ok(has_readers, files_is_array, key_is_str, is_dup, has_obs) -> 1 ok, 0 null
//   mode=4: rel_file_ok(nonempty, has_backslash, is_abs, is_norm, has_dotdot, is_dot) -> 1 ok, 0 invalid
//   mode=5: within_ws_ok(is_dotdot, starts_dotdot_sep, is_abs) -> 1 ok, 0 outside
//   mode=6: routes_shape_ok(is_undef, is_obj, has_unknown_key) -> 1 ok, 0 invalid
//   mode=7: default_route_ok(is_undef, id_known) -> 1 ok, 0 unknown
//   mode=8: origin_binding_ok(proto_http_or_https, origin_exact, id_known) -> 1 ok, 0 invalid
//   mode=9: ws_cmp(lt, gt) -> 0 eq, 1 gt, 2 lt (unsigned encoding)

fn make_receipt_ok(has_root:int, comp_len:int, any_missing_obs:int) -> int =
  (has_root != 0 && comp_len > 0 && any_missing_obs == 0) ? 1 : 0;

fn bind_header_ok(schema_ok:int, key_match:int, impl_match:int, snap_match:int, is_array:int, comp_len:int) -> int =
  (schema_ok != 0 && key_match != 0 && impl_match != 0 && snap_match != 0 && is_array != 0 && comp_len > 0) ? 1 : 0;

fn bind_entry_ok(has_readers:int, files_is_array:int, key_is_str:int, is_dup:int, has_obs:int) -> int =
  (has_readers != 0 && files_is_array != 0 && key_is_str != 0 && is_dup == 0 && has_obs != 0) ? 1 : 0;

fn rel_file_ok(nonempty:int, has_backslash:int, is_abs:int, is_norm:int, has_dotdot:int, is_dot:int) -> int =
  (nonempty != 0 && has_backslash == 0 && is_abs == 0 && is_norm != 0 && has_dotdot == 0 && is_dot == 0) ? 1 : 0;

fn within_ws_ok(is_dotdot:int, starts_dotdot_sep:int, is_abs:int) -> int =
  (is_dotdot == 0 && starts_dotdot_sep == 0 && is_abs == 0) ? 1 : 0;

fn routes_shape_ok(is_undef:int, is_obj:int, has_unknown_key:int) -> int =
  is_undef != 0 ? 1 : ((is_obj != 0 && has_unknown_key == 0) ? 1 : 0);

fn default_route_ok(is_undef:int, id_known:int) -> int =
  (is_undef != 0 || id_known != 0) ? 1 : 0;

fn origin_binding_ok(proto_ok:int, origin_exact:int, id_known:int) -> int =
  (proto_ok != 0 && origin_exact != 0 && id_known != 0) ? 1 : 0;

fn ws_cmp(lt:int, gt:int) -> int =
  lt != 0 ? 2 : (gt != 0 ? 1 : 0);

fn selftest() -> int =
  make_receipt_ok(1, 2, 0) != 1 ? 1 :
  (make_receipt_ok(1, 0, 0) != 0 ? 2 :
  (make_receipt_ok(1, 2, 1) != 0 ? 3 :
  (bind_header_ok(1, 1, 1, 1, 1, 1) != 1 ? 4 :
  (bind_header_ok(1, 0, 1, 1, 1, 1) != 0 ? 5 :
  (bind_entry_ok(1, 1, 1, 0, 1) != 1 ? 6 :
  (bind_entry_ok(1, 1, 1, 1, 1) != 0 ? 7 :
  (rel_file_ok(1, 0, 0, 1, 0, 0) != 1 ? 8 :
  (rel_file_ok(1, 0, 0, 1, 1, 0) != 0 ? 9 :
  (within_ws_ok(0, 0, 0) != 1 ? 10 :
  (within_ws_ok(0, 1, 0) != 0 ? 11 :
  (routes_shape_ok(1, 0, 1) != 1 ? 12 :
  (routes_shape_ok(0, 1, 1) != 0 ? 13 :
  (default_route_ok(0, 0) != 0 ? 14 :
  (origin_binding_ok(1, 1, 0) != 0 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? make_receipt_ok(a, b, c) :
  (mode == 2 ? bind_header_ok(a, b, c, d, e, f) :
  (mode == 3 ? bind_entry_ok(a, b, c, d, e) :
  (mode == 4 ? rel_file_ok(a, b, c, d, e, f) :
  (mode == 5 ? within_ws_ok(a, b, c) :
  (mode == 6 ? routes_shape_ok(a, b, c) :
  (mode == 7 ? default_route_ok(a, b) :
  (mode == 8 ? origin_binding_ok(a, b, c) :
  (mode == 9 ? ws_cmp(a, b) : -99)))))))));
