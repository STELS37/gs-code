// std/tlv_ber.gs — ITU-T X.690 BER/TLV length & tag validator contract (S1-native pure GS)
// Zero heap, rejects indefinite (0x80) & overlong length.

fn ber_ok() -> int = 0;
fn ber_err_bounds() -> int = -1;
fn ber_err_indefinite() -> int = -2;
fn ber_err_overlong() -> int = -3;
fn ber_err_tag() -> int = -4;
fn ber_max_len_bytes() -> int = 4;

fn ber_tag_class(tag: int) -> int = (tag >> 6) & 3;

fn ber_tag_constructed(tag: int) -> int =
  ((tag & 32) != 0) ? 1 : 0;

fn ber_len_bytes_ok(n: int) -> int =
  (n >= 1 && n <= ber_max_len_bytes()) ? 1 : 0;
