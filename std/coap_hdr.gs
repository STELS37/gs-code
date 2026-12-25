// std/coap_hdr.gs — RFC 7252 CoAP 4-Byte Fixed Header Contract (Pure-GS)
// Validates avail >= 4 + token_len, version==1 (bits 7..6), type in 0..3, token_len <= 8.

import std/hdr_status
fn coap_hdr_min_len() -> int = 4;

fn coap_validate(b0: int, code: int, avail: int) -> int =
  let ver = (b0 >> 6) & 3 in
  let tkl = b0 & 15 in
  ver != 1 ? gs_hdr_err2() :
  (tkl > 8 ? gs_hdr_err3() :
  ((code < 0 || code > 255) ? gs_hdr_err4() :
  (avail < coap_hdr_min_len() + tkl ? gs_hdr_err1() : gs_hdr_ok())));
