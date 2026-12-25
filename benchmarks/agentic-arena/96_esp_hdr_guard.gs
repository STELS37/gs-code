import std/esp_hdr

// RFC 4303 IPsec ESP header positive + fail-closed reserved-SPI guard.
fn solve(spi:int, avail:int) -> int =
  let pos = esp_validate(spi, 8, 16, avail) in
  let neg = esp_validate(10, 8, 16, avail) in
  (pos == 0 && neg == -1) ? (spi + avail) : -1;
