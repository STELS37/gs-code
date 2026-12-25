// std/radius_hdr.gs — RFC 2865 RADIUS 20-Byte Packet Header Contract (Pure-GS)
// Validates code in {1..5,11..13}, length in 20..4096 (<= avail).

fn radius_min_len() -> int = 20;
fn radius_max_len() -> int = 4096;
fn radius_ok() -> int = 0;
fn radius_err_code() -> int = -1;
fn radius_err_len() -> int = -2;

fn radius_code_ok(c: int) -> int =
  (c >= 1 && c <= 5) || (c >= 11 && c <= 13) ? 1 : 0;

fn radius_validate(code: int, pkt_len: int, avail: int) -> int =
  radius_code_ok(code) == 0 ? radius_err_code() :
  ((pkt_len < radius_min_len() || pkt_len > radius_max_len() || pkt_len > avail) ? radius_err_len() : radius_ok());
