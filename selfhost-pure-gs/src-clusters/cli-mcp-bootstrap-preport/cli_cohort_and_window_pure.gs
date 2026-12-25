// Pure-GS zero-libc port of src/cli.mjs collection window, demand range, and version record guards (W49).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: self-test suite (0=PASS, 1..14=fail code)
//   mode=1: window_bounds_ok(length, start, keys_len, loc_len) -> 1 ok, 0 reject
//   mode=2: demand_range_ok(start, end, count) -> 1 ok, 0 reject
//   mode=3: version_transition_ok(is_initial, adopted, revision, parent_is_null, origin_is_null) -> 1 ok, 0 reject
//   mode=4: state_identity_ok(identity_id) -> 1 ok (v1/v2), 0 reject

fn window_bounds_ok(length:int, start:int, keys_len:int, loc_len:int) -> int =
  (length >= 0 && length <= 4294967295 &&
   start >= 0 && start <= length &&
   keys_len >= 0 && keys_len <= length - start &&
   loc_len >= 0) ? 1 : 0;

fn demand_range_ok(start:int, end_i:int, count:int) -> int =
  (start >= 0 && end_i >= 0 && count >= 0 && start <= end_i && end_i <= count) ? 1 : 0;

fn version_transition_ok(is_initial:int, adopted:int, revision:int, parent_is_null:int, origin_is_null:int) -> int =
  revision < 0 ? 0 :
  (is_initial != 0
    ? ((parent_is_null != 0 && origin_is_null != 0 && (adopted != 0 || revision == 0)) ? 1 : 0)
    : ((parent_is_null == 0 && adopted == 0) ? 1 : 0));

fn state_identity_ok(identity_id:int) -> int =
  (identity_id == 1 || identity_id == 2) ? 1 : 0;

fn selftest() -> int =
  window_bounds_ok(100, 10, 90, 5) != 1 ? 1 :
  (window_bounds_ok(100, 10, 91, 0) != 0 ? 2 :
  (window_bounds_ok(4294967296, 0, 0, 0) != 0 ? 3 :
  (window_bounds_ok(100, 101, 0, 0) != 0 ? 4 :
  (demand_range_ok(0, 10, 10) != 1 ? 5 :
  (demand_range_ok(11, 10, 20) != 0 ? 6 :
  (demand_range_ok(0, 21, 20) != 0 ? 7 :
  (version_transition_ok(1, 0, 0, 1, 1) != 1 ? 8 :
  (version_transition_ok(1, 0, 1, 1, 1) != 0 ? 9 :
  (version_transition_ok(1, 1, 5, 1, 1) != 1 ? 10 :
  (version_transition_ok(0, 1, 5, 0, 1) != 0 ? 11 :
  (version_transition_ok(0, 0, 2, 0, 0) != 1 ? 12 :
  (state_identity_ok(2) != 1 ? 13 :
  (state_identity_ok(3) != 0 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? window_bounds_ok(a, b, c, d) :
  (mode == 2 ? demand_range_ok(a, b, c) :
  (mode == 3 ? version_transition_ok(a, b, c, d, e) :
  (mode == 4 ? state_identity_ok(a) : -99))));
