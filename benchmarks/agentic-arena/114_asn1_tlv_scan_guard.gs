import std/asn1_tlv_scan

// ITU-T X.690 ASN.1 DER TLV header positive + fail-closed indefinite-length guard.
fn solve(decoded_len:int, avail:int) -> int =
  let pos = asn1_tlv_validate(48, decoded_len, decoded_len, avail) in
  let neg = asn1_tlv_validate(48, 128, decoded_len, avail) in
  (pos == 0 && neg == -2) ? (decoded_len + avail) : -1;
