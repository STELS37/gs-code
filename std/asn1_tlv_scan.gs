// std/asn1_tlv_scan.gs — ITU-T X.690 ASN.1 DER TLV Header Contract (Pure-GS)
// Validates non-zero tag, short form (len_byte < 128) or long form (1..4 len octets),
// rejects indefinite length (0x80) and reserved 0xFF, checks total bytes <= avail.

import std/hdr_status
fn asn1_tlv_validate(tag: int, len_byte: int, decoded_len: int, avail: int) -> int =
  (tag <= 0 || tag > 254) ? gs_hdr_err1() :
  ((len_byte == 128 || len_byte == 255) ? gs_hdr_err2() :
  let hdr_len = len_byte < 128 ? 2 : 2 + (len_byte & 127) in
  ((len_byte >= 128 && (len_byte & 127) > 4) ? gs_hdr_err2() :
  ((decoded_len < 0 || avail < hdr_len + decoded_len) ? gs_hdr_err3() : gs_hdr_ok())));
