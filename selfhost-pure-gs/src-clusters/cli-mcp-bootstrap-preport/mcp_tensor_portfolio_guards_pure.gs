// Pure-GS zero-libc port of src/mcp-stdio.mjs tensor batch portfolio & LRU capacity guards (W54).
// Mirrors validateBatch and createNativeTensorBatchPortfolio (lines 2225-2244).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: portfolio_samples_ok(samples) -> 1 ok (3..31), 0 reject
//   mode=2: portfolio_gain_bps_ok(min_gain_bps) -> 1 ok (0..9999), 0 reject
//   mode=3: portfolio_batch_ok(case_count) -> 1 ok (>=1), 0 reject
//   mode=4: lru_evict_needed(map_size) -> 1 evict (>128), 0 ok, -1 invalid
//   mode=5: portfolio_config_ok(samples, val_samples, min_gain_bps, memo_bytes, ws_cap_bytes) -> 1 ok, 0 reject

fn portfolio_samples_ok(samples:int) -> int =
  (samples >= 3 && samples <= 31) ? 1 : 0;

fn portfolio_gain_bps_ok(min_gain_bps:int) -> int =
  (min_gain_bps >= 0 && min_gain_bps <= 9999) ? 1 : 0;

fn portfolio_batch_ok(case_count:int) -> int =
  case_count >= 1 ? 1 : 0;

fn lru_evict_needed(map_size:int) -> int =
  map_size < 0 ? -1 : (map_size > 128 ? 1 : 0);

fn portfolio_config_ok(samples:int, val_samples:int, min_gain_bps:int, memo_bytes:int, ws_cap_bytes:int) -> int =
  (portfolio_samples_ok(samples) == 1 &&
   portfolio_samples_ok(val_samples) == 1 &&
   portfolio_gain_bps_ok(min_gain_bps) == 1 &&
   memo_bytes >= 0 &&
   ws_cap_bytes >= 0) ? 1 : 0;

fn selftest() -> int =
  portfolio_samples_ok(3) != 1 ? 1 :
  (portfolio_samples_ok(31) != 1 ? 2 :
  (portfolio_samples_ok(2) != 0 ? 3 :
  (portfolio_samples_ok(32) != 0 ? 4 :
  (portfolio_gain_bps_ok(0) != 1 ? 5 :
  (portfolio_gain_bps_ok(9999) != 1 ? 6 :
  (portfolio_gain_bps_ok(10000) != 0 ? 7 :
  (portfolio_batch_ok(1) != 1 ? 8 :
  (portfolio_batch_ok(0) != 0 ? 9 :
  (lru_evict_needed(128) != 0 ? 10 :
  (lru_evict_needed(129) != 1 ? 11 :
  (portfolio_config_ok(3, 3, 500, 4194304, 1000000) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? portfolio_samples_ok(a) :
  (mode == 2 ? portfolio_gain_bps_ok(a) :
  (mode == 3 ? portfolio_batch_ok(a) :
  (mode == 4 ? lru_evict_needed(a) :
  (mode == 5 ? portfolio_config_ok(a, b, c, d, e) : -99)))));
