// Canonical GS Standard Library: std/unicode-nfc (ABI v1)
// Scalar contract facade matching src/selfhost/unicode-nfc.gs (no duplicated engine).
import std/unicode

fn std_nfc_status_ok() -> int = 1;
fn std_nfc_status_oom() -> int = 3;
fn std_nfc_hangul_sbase() -> int = 44032;
fn std_nfc_hangul_scount() -> int = 11172;

fn std_nfc_is_hangul_syllable(c:int) -> int =
  (std_unicode_is_bmp(c) != 0 && c >= std_nfc_hangul_sbase() && c < std_nfc_hangul_sbase() + std_nfc_hangul_scount()) ? 1 : 0;
