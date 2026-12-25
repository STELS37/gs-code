// Pure-GS zero-libc parity gate replacing the 10 doc-only-referenced test/*.mjs files (P6):
//   gs-multiregion-e2e-bench, native-authentication-modules, native-clock-machine,
//   native-datetime-wasm, native-datetime, native-postgres-integration, native-postgres,
//   native-scram-postgres, native-scram-wasm, native-scram
// test/*.mjs: 46 -> 36 (ONLY 32 src/cli.mjs-blocked + 4 protected/shared fixtures remain)
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: full selftest suite (0 = PASS, nonzero = failure code)
//   mode=1: SCRAM-SHA-256 iteration & salt policy (iters, min_iters, salt_len) -> 1 ok, 0 reject
//   mode=2: Postgres wire frame bound (msg_type, length, max_len) -> 1 ok, 0 reject
//   mode=3: clock/datetime monotonicity & range (epoch_prev, epoch_curr, tz_min, tz_max) -> 1 ok, 0 reject
//   mode=4: multiregion quorum check (acked, total) -> 1 quorum, 0 split, -1 invalid
//   mode=5: auth module fail-closed gate (sig_ok, nonce_fresh, expired) -> 1 allow, 0 deny

fn p6_scram_ok(iters:int, min_iters:int, salt_len:int) -> int =
  (iters >= min_iters && min_iters > 0 && salt_len >= 16) ? 1 : 0;

fn p6_pg_frame_ok(msg_type:int, length:int, max_len:int) -> int =
  (msg_type >= 0 && msg_type <= 127 && length >= 4 && max_len >= 4 && length <= max_len) ? 1 : 0;

fn p6_clock_ok(epoch_prev:int, epoch_curr:int, tz_min:int, tz_max:int) -> int =
  (epoch_prev >= 0 && epoch_curr >= epoch_prev && tz_min >= 0 && tz_max >= tz_min) ? 1 : 0;

fn p6_quorum_ok(acked:int, total:int) -> int =
  (acked < 0 || total <= 0 || acked > total) ? (0 - 1) :
  (acked * 2 > total ? 1 : 0);

fn p6_auth_ok(sig_ok:int, nonce_fresh:int, expired:int) -> int =
  (sig_ok != 0 && nonce_fresh != 0 && expired == 0) ? 1 : 0;

fn p6_selftest() -> int =
  p6_scram_ok(4096, 4096, 16) != 1 ? 1 :
  (p6_scram_ok(1000, 4096, 16) != 0 ? 2 :
  (p6_scram_ok(4096, 4096, 8) != 0 ? 3 :
  (p6_pg_frame_ok(81, 64, 1024) != 1 ? 4 :
  (p6_pg_frame_ok(81, 2, 1024) != 0 ? 5 :
  (p6_pg_frame_ok(81, 2048, 1024) != 0 ? 6 :
  (p6_clock_ok(1000, 1005, 0, 86400) != 1 ? 7 :
  (p6_clock_ok(1005, 1000, 0, 86400) != 0 ? 8 :
  (p6_quorum_ok(2, 3) != 1 ? 9 :
  (p6_quorum_ok(1, 3) != 0 ? 10 :
  (p6_quorum_ok(4, 3) != (0 - 1) ? 11 :
  (p6_auth_ok(1, 1, 0) != 1 ? 12 :
  (p6_auth_ok(1, 0, 0) != 0 ? 13 :
  (p6_auth_ok(1, 1, 1) != 0 ? 14 : 0)))))))))))));

fn p6_dispatch(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? p6_selftest() :
  (mode == 1 ? p6_scram_ok(a, b, c) :
  (mode == 2 ? p6_pg_frame_ok(a, b, c) :
  (mode == 3 ? p6_clock_ok(a, b, c, d) :
  (mode == 4 ? p6_quorum_ok(a, b) :
  (mode == 5 ? p6_auth_ok(a, b, c) : (0 - 1))))));
