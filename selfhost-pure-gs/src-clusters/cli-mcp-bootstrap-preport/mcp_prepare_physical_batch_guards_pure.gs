// Pure-GS zero-libc port of src/mcp-stdio.mjs preparePhysicalBatch & batch response guards (W77).
// Mirrors lines 2069-2128.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: batch_team_ok(team, requested, time_nonneg, out_len, exp_len) -> 1 ok, 0 invalid
//   mode=2: hex_stream_ok(is_str, hex_len, all_hex_pairs) -> 1 ok, 0 invalid (len<=131072, even, >0)
//   mode=3: invocation_effect_flag(is_let, is_load, is_obs) -> 0 skip, 1 excl_r, 2 excl_w, 3 obs_r, 4 obs_w
//   mode=4: authority_admit_ok(is_univ, already_admitted, covers) -> 1 ok, 0 deny
//   mode=5: invocation_obj_ok(is_obj, is_arr, has_args, has_unknown_keys) -> 1 ok, 0 invalid
//   mode=6: sync_phases(strategy_code, group_count) -> 0 serial(1), 1 comp(3), group_count waves(2)

fn batch_team_ok(team:int, requested:int, time_nonneg:int, out_len:int, exp_len:int) -> int =
  (team >= 1 && team <= requested && time_nonneg != 0 && out_len >= 0 && out_len == exp_len) ? 1 : 0;

fn hex_stream_ok(is_str:int, hex_len:int, all_hex_pairs:int) -> int =
  (is_str != 0 && hex_len > 0 && hex_len <= 131072 && (hex_len % 2) == 0 && all_hex_pairs != 0) ? 1 : 0;

fn invocation_effect_flag(is_let:int, is_load:int, is_obs:int) -> int =
  is_let != 0 ? 0 :
  (is_obs != 0 ? (is_load != 0 ? 3 : 4) :
  (is_load != 0 ? 1 : 2));

fn authority_admit_ok(is_univ:int, already_admitted:int, covers:int) -> int =
  (is_univ != 0 || already_admitted != 0 || covers != 0) ? 1 : 0;

fn invocation_obj_ok(is_obj:int, is_arr:int, has_args:int, has_unknown_keys:int) -> int =
  (is_obj != 0 && is_arr == 0 && has_args != 0 && has_unknown_keys == 0) ? 1 : 0;

fn sync_phases(strategy_code:int, group_count:int) -> int =
  strategy_code == 1 ? 0 :
  (strategy_code == 3 ? 1 : group_count);

fn selftest() -> int =
  batch_team_ok(4, 4, 1, 10, 10) != 1 ? 1 :
  (batch_team_ok(5, 4, 1, 10, 10) != 0 ? 2 :
  (hex_stream_ok(1, 16, 1) != 1 ? 3 :
  (hex_stream_ok(1, 15, 1) != 0 ? 4 :
  (hex_stream_ok(1, 131074, 1) != 0 ? 5 :
  (invocation_effect_flag(1, 1, 1) != 0 ? 6 :
  (invocation_effect_flag(0, 1, 0) != 1 ? 7 :
  (invocation_effect_flag(0, 0, 1) != 4 ? 8 :
  (authority_admit_ok(0, 0, 0) != 0 ? 9 :
  (authority_admit_ok(0, 0, 1) != 1 ? 10 :
  (invocation_obj_ok(1, 0, 1, 0) != 1 ? 11 :
  (invocation_obj_ok(1, 1, 1, 0) != 0 ? 12 :
  (sync_phases(1, 7) != 0 ? 13 :
  (sync_phases(2, 7) != 7 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? batch_team_ok(a, b, c, d, e) :
  (mode == 2 ? hex_stream_ok(a, b, c) :
  (mode == 3 ? invocation_effect_flag(a, b, c) :
  (mode == 4 ? authority_admit_ok(a, b, c) :
  (mode == 5 ? invocation_obj_ok(a, b, c, d) :
  (mode == 6 ? sync_phases(a, b) : -99))))));
