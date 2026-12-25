// std/coap_hdr.gs — RFC 7252 CoAP 4-Byte Fixed Header Contract (Pure-GS)
// Validates avail >= 4 + token_len, version==1 (bits 7..6), type in 0..3, token_len <= 8.

fn coap_hdr_min_len() -> int = 4;
fn coap_ok() -> int = 0;
fn coap_err_len() -> int = -1;
fn coap_err_ver() -> int = -2;
fn coap_err_tkl() -> int = -3;
fn coap_err_code() -> int = -4;

fn coap_validate(b0: int, code: int, avail: int) -> int =
  let ver = (b0 >> 6) & 3 in
  let tkl = b0 & 15 in
  ver != 1 ? coap_err_ver() :
  (tkl > 8 ? coap_err_tkl() :
  ((code < 0 || code > 255) ? coap_err_code() :
  (avail < coap_hdr_min_len() + tkl ? coap_err_len() : coap_ok())));
