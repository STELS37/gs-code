// std/quoted_printable.gs — RFC 2045 Quoted-Printable strict validator contract (S1-native pure GS)
// Zero heap, strict uppercase =XX hex, soft line break =\r\n / =\n.


fn qp_is_upper_hex(c: int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70)) ? 1 : 0;

fn qp_len_ok(n: int) -> int =
  (n >= 0 && n <= 65536) ? 1 : 0;
