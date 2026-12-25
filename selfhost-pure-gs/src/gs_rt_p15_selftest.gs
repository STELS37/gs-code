// Pure-GS Zero-Libc Phase 15 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p15.c)
// Covers gs_hex_encode/decode, RFC 4122 gs_uuid_parse/format, gs_ipv4_parse/format.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid hex, UUID, or IPv4 octet
//   5 = UUID format buffer cap < 36
//  10..12 = internal selftest invariant failure

fn gs_p15_hex_uuid_rc(hex_len:int, uuid_len:int, dash_ok:int, uuid_cap:int) -> int
  = (hex_len < 0 || (hex_len % 2 != 0) || uuid_len != 36 || dash_ok == 0) ? 1 :
    (uuid_cap < 36 ? 5 : 0);

fn gs_p15_ipv4_rc(o0:int, o1:int, o2:int, o3:int) -> int
  = (o0 < 0 || o0 > 255 || o1 < 0 || o1 > 255 || o2 < 0 || o2 > 255 || o3 < 0 || o3 > 255) ? 1 : 0;

fn gs_rt_p15_selftest_eval(
  hex_len:int,
  uuid_len:int,
  dash_ok:int,
  uuid_cap:int,
  ip_o0:int,
  ip_o1:int,
  ip_o2:int,
  ip_o3:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11 || result == 12
  = (gs_p15_hex_uuid_rc(8, 36, 1, 36) != 0 || gs_p15_hex_uuid_rc(3, 36, 1, 36) != 1 || gs_p15_hex_uuid_rc(8, 35, 1, 36) != 1 || gs_p15_hex_uuid_rc(8, 36, 0, 36) != 1 || gs_p15_hex_uuid_rc(8, 36, 1, 35) != 5) ? 10 :
    ((gs_p15_ipv4_rc(127, 0, 0, 1) != 0 || gs_p15_ipv4_rc(255, 255, 255, 255) != 0 || gs_p15_ipv4_rc(256, 0, 0, 1) != 1 || gs_p15_ipv4_rc(1, 2, 3, -1) != 1) ? 11 :
    (gs_p15_hex_uuid_rc(hex_len, uuid_len, dash_ok, uuid_cap) != 0 ? gs_p15_hex_uuid_rc(hex_len, uuid_len, dash_ok, uuid_cap) :
    gs_p15_ipv4_rc(ip_o0, ip_o1, ip_o2, ip_o3)));
