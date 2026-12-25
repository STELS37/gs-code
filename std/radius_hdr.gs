// std/radius_hdr.gs — RFC 2865 RADIUS 20-Byte Packet Header Contract (Pure-GS)
// Validates code in {1..5,11..13}, length in 20..4096 (<= avail).

import std/hdr_status
fn radius_min_len() -> int = 20;
fn radius_max_len() -> int = 4096;

fn radius_code_ok(c: int) -> int =
  (c >= 1 && c <= 5) || (c >= 11 && c <= 13) ? 1 : 0;

fn radius_validate(code: int, pkt_len: int, avail: int) -> int =
  radius_code_ok(code) == 0 ? gs_hdr_err1() :
  ((pkt_len < radius_min_len() || pkt_len > radius_max_len() || pkt_len > avail) ? gs_hdr_err2() : gs_hdr_ok());
