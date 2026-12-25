// std/ah_hdr.gs — RFC 4302 IPsec AH Header Contract (Pure-GS)
// Validates reserved==0, SPI >= 256, payload_len >= 1, total bytes = (payload_len + 2) * 4 <= avail.

import std/hdr_status
fn ah_total_bytes(payload_len: int) -> int =
  (payload_len + 2) * 4;

fn ah_validate(payload_len: int, reserved: int, spi: int, avail: int) -> int =
  reserved != 0 ? gs_hdr_err1() :
  ((spi < 256 || spi > 4294967295) ? gs_hdr_err2() :
  ((payload_len < 1 || avail < ah_total_bytes(payload_len)) ? gs_hdr_err3() : gs_hdr_ok()));
