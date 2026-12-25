// std/esp_hdr.gs — RFC 4303 IPsec ESP 8-Byte Header Contract (Pure-GS)
// Validates avail >= 8 + iv_len + icv_len, SPI >= 256 (0..255 reserved per RFC 4303),
// and iv_len in 0..32, icv_len in 0..32.

import std/hdr_status
fn esp_hdr_len() -> int = 8;

fn esp_validate(spi: int, iv_len: int, icv_len: int, avail: int) -> int =
  (spi < 256 || spi > 4294967295) ? gs_hdr_err1() :
  ((iv_len < 0 || iv_len > 32 || icv_len < 0 || icv_len > 32 || avail < esp_hdr_len() + iv_len + icv_len) ? gs_hdr_err2() : gs_hdr_ok());
