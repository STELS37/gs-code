import std/service_descriptor
import std/hex

// Pillar 5 Zero-MD: GSD4 service descriptor + hex even-length encoding guard.
fn solve(max_bytes:int, hbytes:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 in
  let neg = std_hex_dec_len(3) == -1 in
  (pos && neg) ? (max_bytes + std_hex_enc_len(hbytes)) : -1;
