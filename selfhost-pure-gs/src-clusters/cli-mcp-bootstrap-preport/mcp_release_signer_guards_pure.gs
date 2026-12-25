// Pure-GS zero-libc port of src/mcp-stdio.mjs release signer/verify dispatch guards (W87).
// Mirrors lines 2652-2725. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: sig_provider_ok(provider_kind) -> 1 valid (0=host, 1=gs), 0 unknown
//   mode=2: verify_sig_dispatch(sig_len_eq, is_gs_backend, is_ml65, is_ed25519, node_ml65_native) -> 0=bad_len, 1=native_gs, 2=node_verify, 3=openssl_fallback
//   mode=3: signer_identity_action(is_native_signer, is_priv_key, is_exact_ml65_file, is_abs_path) -> 0=invalid, 1=native, 2=key_object, 3=host_key_file
//   mode=4: sign_req_ok(keys_is_arr, keys_len) -> 1 ok, 0 invalid
//   mode=5: verify_ctx_ok(channel_nonempty, min_rev_ok, keys_is_arr) -> 1 ok, 0 invalid
//   mode=6: signer_usable(closed) -> 1 usable, 0 closed

fn sig_provider_ok(provider_kind:int) -> int =
  (provider_kind == 0 || provider_kind == 1) ? 1 : 0;

fn verify_sig_dispatch(sig_len_eq:int, is_gs_backend:int, is_ml65:int, is_ed25519:int, node_ml65_native:int) -> int =
  sig_len_eq == 0 ? 0 :
  ((is_gs_backend != 0 && is_ml65 != 0) ? 1 :
  ((is_ed25519 != 0 || node_ml65_native != 0) ? 2 : 3));

fn signer_identity_action(is_native_signer:int, is_priv_key:int, is_exact_ml65_file:int, is_abs_path:int) -> int =
  is_native_signer != 0 ? 1 :
  (is_priv_key != 0 ? 2 :
  ((is_exact_ml65_file != 0 && is_abs_path != 0) ? 3 : 0));

fn sign_req_ok(keys_is_arr:int, keys_len:int) -> int =
  (keys_is_arr != 0 && keys_len > 0) ? 1 : 0;

fn verify_ctx_ok(channel_nonempty:int, min_rev_ok:int, keys_is_arr:int) -> int =
  (channel_nonempty != 0 && min_rev_ok != 0 && keys_is_arr != 0) ? 1 : 0;

fn signer_usable(closed:int) -> int =
  closed == 0 ? 1 : 0;

fn selftest() -> int =
  sig_provider_ok(0) != 1 ? 1 :
  (sig_provider_ok(1) != 1 ? 2 :
  (sig_provider_ok(2) != 0 ? 3 :
  (verify_sig_dispatch(0, 1, 1, 0, 0) != 0 ? 4 :
  (verify_sig_dispatch(1, 1, 1, 0, 0) != 1 ? 5 :
  (verify_sig_dispatch(1, 0, 0, 1, 0) != 2 ? 6 :
  (verify_sig_dispatch(1, 0, 1, 0, 1) != 2 ? 7 :
  (verify_sig_dispatch(1, 0, 1, 0, 0) != 3 ? 8 :
  (signer_identity_action(1, 0, 0, 0) != 1 ? 9 :
  (signer_identity_action(0, 1, 0, 0) != 2 ? 10 :
  (signer_identity_action(0, 0, 1, 1) != 3 ? 11 :
  (signer_identity_action(0, 0, 1, 0) != 0 ? 12 :
  (sign_req_ok(1, 2) != 1 ? 13 :
  (verify_ctx_ok(1, 1, 1) != 1 ? 14 :
  (signer_usable(1) != 0 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? sig_provider_ok(a) :
  (mode == 2 ? verify_sig_dispatch(a, b, c, d, e) :
  (mode == 3 ? signer_identity_action(a, b, c, d) :
  (mode == 4 ? sign_req_ok(a, b) :
  (mode == 5 ? verify_ctx_ok(a, b, c) :
  (mode == 6 ? signer_usable(a) : -99))))));
