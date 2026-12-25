import std/unicode
import std/unicode-nfc

// Cross-module: Unicode ASCII/BMP scalar bound + NFC Hangul SBase status invariant.
fn solve(ch:int, max_cp:int) -> int =
  let pos = std_unicode_is_ascii(ch) == 1 && std_unicode_is_bmp(ch) == 1 && std_unicode_max_scalar() == max_cp && std_nfc_status_oom() == 3 in
  let neg = std_unicode_is_ascii(200) == 0 in
  (pos && neg) ? (ch + max_cp + std_nfc_hangul_sbase() + std_nfc_status_ok() + std_nfc_status_oom()) : -1;
