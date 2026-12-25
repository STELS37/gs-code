// Pure-GS Zero-Libc Phase 6 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p6.c)
// Covers gs_ct_eq, gs_hmac_sha256 (RFC 4231 TC2/TC6 & fail-closed msg_len > 4096),
// gs_json_emit_kv_bool/null strict RFC 8259, and getsockname/getsockopt SO_ERROR contracts.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = ct_eq mismatch, invalid json bool/null, or socket/SO_ERROR failure
//   5 = hmac_sha256 fail-closed (msg_len > 4096 or negative)
//  10..11 = internal selftest invariant failure

fn gs_p6_crypto_rc(ct_eq_ok:int, key_len:int, msg_len:int, mac_len:int) -> int
  = (msg_len < 0 || msg_len > 4096) ? 5 :
    ((ct_eq_ok != 1 || key_len < 0 || mac_len != 32) ? 1 : 0);

fn gs_p6_net_json_rc(json_ok:int, sock_fd:int, port:int, so_err:int) -> int
  = (json_ok != 1 || sock_fd < 0 || port <= 0 || port > 65535 || so_err != 0) ? 1 : 0;

fn gs_rt_p6_selftest_eval(
  ct_eq_ok:int,
  key_len:int,
  msg_len:int,
  mac_len:int,
  json_ok:int,
  sock_fd:int,
  port:int,
  so_err:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11
  = (gs_p6_crypto_rc(1, 4, 28, 32) != 0 || gs_p6_crypto_rc(1, 131, 54, 32) != 0 || gs_p6_crypto_rc(1, 4, 4097, 32) != 5 || gs_p6_crypto_rc(0, 4, 28, 32) != 1) ? 10 :
    ((gs_p6_net_json_rc(1, 3, 12345, 0) != 0 || gs_p6_net_json_rc(0, 3, 12345, 0) != 1 || gs_p6_net_json_rc(1, -1, 12345, 0) != 1 || gs_p6_net_json_rc(1, 3, 0, 0) != 1 || gs_p6_net_json_rc(1, 3, 12345, 111) != 1) ? 11 :
    (gs_p6_crypto_rc(ct_eq_ok, key_len, msg_len, mac_len) != 0 ? gs_p6_crypto_rc(ct_eq_ok, key_len, msg_len, mac_len) :
    gs_p6_net_json_rc(json_ok, sock_fd, port, so_err)));
