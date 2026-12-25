import std/json_rpc2_hdr
import std/kafka_api_hdr
import std/ldap_ber_hdr

// Arena v2 expansion (899_jrpc2_kafka_ldap_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  jrpc_validate_request(true, true, false, false) + kafka_validate(a, 18, 2, b) + ldap_validate(48, 7, a, b) + a + b;
