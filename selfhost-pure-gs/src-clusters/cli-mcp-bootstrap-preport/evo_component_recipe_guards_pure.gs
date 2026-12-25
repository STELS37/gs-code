// Pure-GS zero-libc port of src/evolution.mjs component recipe guards (W55).
// Mirrors decodeRecipe & validComponentRecipe (lines 1803-1820).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: header_ok(schema_ok, relative, parameters) -> 1 ok, 0 reject
//   mode=2: types_ok(input_count, all_inputs_valid, result_valid) -> 1 ok, 0 reject
//   mode=3: hashes_ok(sig_match, root_match, id_match) -> 1 ok, 0 reject
//   mode=4: pattern_ok(roots_len, type_match, graph_hash_match) -> 1 ok, 0 reject
//   mode=5: entry_ok(entry_found, fn_sig_match, comp_hash_match) -> 1 ok, 0 reject
//   mode=6: recipe_admit(header_flag, types_flag, hashes_flag, entry_flag, pattern_flag) -> 1 admit, 0 reject

fn header_ok(schema_ok:int, relative:int, parameters:int) -> int =
  (schema_ok != 0 && relative == 0 && parameters == 0) ? 1 : 0;

fn types_ok(input_count:int, all_inputs_valid:int, result_valid:int) -> int =
  (input_count >= 0 && all_inputs_valid != 0 && result_valid != 0) ? 1 : 0;

fn hashes_ok(sig_match:int, root_match:int, id_match:int) -> int =
  (sig_match != 0 && root_match != 0 && id_match != 0) ? 1 : 0;

fn pattern_ok(roots_len:int, type_match:int, graph_hash_match:int) -> int =
  (roots_len == 1 && type_match != 0 && graph_hash_match != 0) ? 1 : 0;

fn entry_ok(entry_found:int, fn_sig_match:int, comp_hash_match:int) -> int =
  (entry_found != 0 && fn_sig_match != 0 && comp_hash_match != 0) ? 1 : 0;

fn recipe_admit(h:int, t:int, ha:int, en:int, p:int) -> int =
  (h != 0 && t != 0 && ha != 0 && en != 0 && p != 0) ? 1 : 0;

fn selftest() -> int =
  header_ok(1, 0, 0) != 1 ? 1 :
  (header_ok(1, 1, 0) != 0 ? 2 :
  (header_ok(1, 0, 1) != 0 ? 3 :
  (header_ok(0, 0, 0) != 0 ? 4 :
  (types_ok(2, 1, 1) != 1 ? 5 :
  (types_ok(2, 0, 1) != 0 ? 6 :
  (hashes_ok(1, 1, 1) != 1 ? 7 :
  (hashes_ok(1, 0, 1) != 0 ? 8 :
  (pattern_ok(1, 1, 1) != 1 ? 9 :
  (pattern_ok(2, 1, 1) != 0 ? 10 :
  (entry_ok(1, 1, 1) != 1 ? 11 :
  (recipe_admit(1, 1, 1, 1, 0) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? header_ok(a, b, c) :
  (mode == 2 ? types_ok(a, b, c) :
  (mode == 3 ? hashes_ok(a, b, c) :
  (mode == 4 ? pattern_ok(a, b, c) :
  (mode == 5 ? entry_ok(a, b, c) :
  (mode == 6 ? recipe_admit(a, b, c, d, e) : -99))))));
