import std/ip
// std/ipv4_hdr.gs — RFC 791 IPv4 Header Framing & Bounds Contract (Pure-GS)
// Validates version==4, IHL in [5..15], total_len >= IHL*4, fits avail buffer.

fn ip4_ok() -> int = 0;
fn ip4_err_ver() -> int = -1;
fn ip4_err_ihl() -> int = -2;
fn ip4_err_len() -> int = -3;
fn ip4_err_trunc() -> int = -4;

fn ip4_validate_hdr(ver_ihl: int, total_len: int, avail: int) -> int =
  ((ver_ihl >> 4) & 15) != 4 ? ip4_err_ver() :
  ((ver_ihl & 15) < 5 || (ver_ihl & 15) > 15 ? ip4_err_ihl() :
  (total_len < (ver_ihl & 15) * 4 ? ip4_err_len() :
  (avail < total_len ? ip4_err_trunc() : ip4_ok())));

fn ip4_hdr_bytes(ver_ihl: int) -> int = (ver_ihl & 15) * 4;
