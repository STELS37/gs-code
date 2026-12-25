// std/asn1_tlv_scan.gs — ITU-T X.690 ASN.1 DER TLV Header Contract (Pure-GS)
// Validates non-zero tag, short form (len_byte < 128) or long form (1..4 len octets),
// rejects indefinite length (0x80) and reserved 0xFF, checks total bytes <= avail.

fn asn1_ok() -> int = 0;
fn asn1_err_tag() -> int = -1;
fn asn1_err_len_form() -> int = -2;
fn asn1_err_bounds() -> int = -3;

fn asn1_tlv_validate(tag: int, len_byte: int, decoded_len: int, avail: int) -> int =
  (tag <= 0 || tag > 254) ? asn1_err_tag() :
  ((len_byte == 128 || len_byte == 255) ? asn1_err_len_form() :
  let hdr_len = len_byte < 128 ? 2 : 2 + (len_byte & 127) in
  ((len_byte >= 128 && (len_byte & 127) > 4) ? asn1_err_len_form() :
  ((decoded_len < 0 || avail < hdr_len + decoded_len) ? asn1_err_bounds() : asn1_ok())));
