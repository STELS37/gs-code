// Pure-GS Zero-Libc Object-Reuse & Office-Managers Bridge Gate (Wave 9, 16-scalar)
// Replaces invariants of integration/native-program-object-reuse/*.py
// and integration/office-managers/{bench_bridge,gs_bridge}.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1281..1288:
//   1281: invalid s32-length-prefixed stdin framing
//   1282: stdout framing != 8 bytes
//   1283: entry allowlist violation
//   1284: strict int (non-bool) or s32 bounds violation
//   1285: manifest SHA256 verification failed
//   1286: clean empty env={} or explicit timeout missing
//   1287: object-reuse guard or suite binding failed
//   1288: bridge benchmark parity or fail-closed check failed

fn gs_reuse_om_bridge_gate_w9_eval(
  stdin_frame_ok:int,
  stdout_bytes:int,
  allowlist_ok:int,
  strict_int_ok:int,
  s32_bounds_ok:int,
  manifest_sha_ok:int,
  clean_env_ok:int,
  timeout_ok:int,
  reuse_guard_ok:int,
  suite_bound_ok:int,
  integrate_ok:int,
  bench_parity_ok:int,
  fail_closed_ok:int,
  zero_dep_ok:int,
  n_args:int,
  max_args:int
) -> int
  ensures result == 0 || (result >= 1281 && result <= 1288)
  = stdin_frame_ok != 1 || n_args < 0 || n_args > max_args ? 1281 :
    (stdout_bytes != 8 ? 1282 :
    (allowlist_ok != 1 ? 1283 :
    (strict_int_ok != 1 || s32_bounds_ok != 1 ? 1284 :
    (manifest_sha_ok != 1 ? 1285 :
    (clean_env_ok != 1 || timeout_ok != 1 ? 1286 :
    (reuse_guard_ok != 1 || suite_bound_ok != 1 || integrate_ok != 1 ? 1287 :
    (bench_parity_ok != 1 || fail_closed_ok != 1 || zero_dep_ok != 1 ? 1288 : 0)))))));
