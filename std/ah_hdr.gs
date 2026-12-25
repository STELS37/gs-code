// std/ah_hdr.gs — RFC 4302 IPsec AH Header Contract (Pure-GS)
// Validates reserved==0, SPI >= 256, payload_len >= 1, total bytes = (payload_len + 2) * 4 <= avail.

fn ah_ok() -> int = 0;
fn ah_err_rsv() -> int = -1;
fn ah_err_spi() -> int = -2;
fn ah_err_len() -> int = -3;

fn ah_total_bytes(payload_len: int) -> int =
  (payload_len + 2) * 4;

fn ah_validate(payload_len: int, reserved: int, spi: int, avail: int) -> int =
  reserved != 0 ? ah_err_rsv() :
  ((spi < 256 || spi > 4294967295) ? ah_err_spi() :
  ((payload_len < 1 || avail < ah_total_bytes(payload_len)) ? ah_err_len() : ah_ok()));
