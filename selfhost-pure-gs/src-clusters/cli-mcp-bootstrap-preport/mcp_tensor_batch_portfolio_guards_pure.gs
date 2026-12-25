// Pure-GS zero-libc port of src/mcp-stdio.mjs exact/validateBatch/createNativeTensorBatchPortfolio guards (W81).
// Mirrors lines 2217-2285.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: exact_match_ok(sem_hash_eq, out_count_eq, all_outputs_eq) -> 1 match, 0 mismatch
//   mode=2: validate_batch_ok(is_array, len) -> len if valid else 0
//   mode=3: portfolio_params_ok(samples, val_samples, min_gain_bps) -> 1 valid, 0 fail
//   mode=4: lru_evict_needed(map_size) -> 1 evict (>128), 0 keep
//   mode=5: route_memo_retention(has_memo, memo_bytes) -> retentionBytes (>=0)
//   mode=6: route_placement_action(has_config, is_planned) -> 0=none, 1=add_route, 2=reject

fn exact_match_ok(sem_hash_eq:int, out_count_eq:int, all_outputs_eq:int) -> int =
  (sem_hash_eq != 0 && out_count_eq != 0 && all_outputs_eq != 0) ? 1 : 0;

fn validate_batch_ok(is_array:int, len:int) -> int =
  (is_array != 0 && len > 0) ? len : 0;

fn portfolio_params_ok(samples:int, val_samples:int, min_gain_bps:int) -> int =
  (samples >= 3 && samples <= 31 && val_samples >= 3 && val_samples <= 31 && min_gain_bps >= 0 && min_gain_bps <= 9999) ? 1 : 0;

fn lru_evict_needed(map_size:int) -> int =
  map_size > 128 ? 1 : 0;

fn route_memo_retention(has_memo:int, memo_bytes:int) -> int =
  (has_memo != 0 && memo_bytes >= 0) ? memo_bytes : 0;

fn route_placement_action(has_config:int, is_planned:int) -> int =
  has_config == 0 ? 0 : (is_planned != 0 ? 1 : 2);

fn selftest() -> int =
  exact_match_ok(1, 1, 1) != 1 ? 1 :
  (exact_match_ok(0, 1, 1) != 0 ? 2 :
  (exact_match_ok(1, 0, 1) != 0 ? 3 :
  (exact_match_ok(1, 1, 0) != 0 ? 4 :
  (validate_batch_ok(1, 4) != 4 ? 5 :
  (validate_batch_ok(1, 0) != 0 ? 6 :
  (validate_batch_ok(0, 4) != 0 ? 7 :
  (portfolio_params_ok(3, 3, 500) != 1 ? 8 :
  (portfolio_params_ok(2, 3, 500) != 0 ? 9 :
  (portfolio_params_ok(3, 32, 500) != 0 ? 10 :
  (portfolio_params_ok(3, 3, 10000) != 0 ? 11 :
  (lru_evict_needed(128) != 0 ? 12 :
  (lru_evict_needed(129) != 1 ? 13 :
  (route_memo_retention(1, 4194304) != 4194304 ? 14 :
  (route_placement_action(1, 0) != 2 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? exact_match_ok(a, b, c) :
  (mode == 2 ? validate_batch_ok(a, b) :
  (mode == 3 ? portfolio_params_ok(a, b, c) :
  (mode == 4 ? lru_evict_needed(a) :
  (mode == 5 ? route_memo_retention(a, b) :
  (mode == 6 ? route_placement_action(a, b) : -99))))));
