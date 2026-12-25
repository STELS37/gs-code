import std/asn1_der
import std/asn1_tlv_scan

// Arena v2 expansion (871_asn1_der_tlv_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_asn1_der_is_constructed(a) == 1 && std_asn1_der_len_is_short(b) == 1 && std_asn1_der_len_is_indefinite(128) == 1 in
  let tk = asn1_tlv_validate(a, b, b, 32) == 0 && asn1_tlv_validate(a, 128, 0, 32) == -2 && asn1_tlv_validate(0, b, b, 32) == -1 in
  (ok && tk) ? (a + b) : -1;
