import std/math
// std/quoted_printable.gs — RFC 2045 Quoted-Printable strict validator & decoder
// Pure GS module contract: zero heap, strict uppercase =XX hex, soft line break =\r\n / =\n.
// Status: QP_OK=0, QP_ERR_HEX=-1, QP_ERR_TRUNC=-2, QP_ERR_CTRL=-3, QP_ERR_BOUNDS=-4, QP_MAX_LEN=65536

fn qp_is_upper_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70)) ? 1 : 0;

fn qp_len_ok(n:int) -> int =
  (n >= 0 && n <= 65536) ? 1 : 0;
