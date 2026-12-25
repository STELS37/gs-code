// std/quic_varint_pkt.gs — Canonical RFC 9000 QUIC VarInt, Long & Short Header Contract (Pure-GS)
// Validates 2-bit length prefix (1/2/4/8B), minimal encoding, DCID/SCID<=20 bytes, and 1-RTT short header.

import std/hdr_status
fn quic_min_initial_udp() -> int = 1200;
fn quic_ok() -> int = 0;
fn quic_varint_len_from_top2(top2: int) -> int =
  top2 == 0 ? 1 : (top2 == 1 ? 2 : (top2 == 2 ? 4 : (top2 == 3 ? 8 : gs_hdr_err1())));

fn quic_varint_min_bytes(val: int) -> int =
  val < 0 ? gs_hdr_err3() :
  (val <= 63 ? 1 : (val <= 16383 ? 2 : (val <= 1073741823 ? 4 : 8)));

fn quic_validate_long_hdr(first_byte: int, dcid_len: int, scid_len: int, pkt_type: int, udp_len: int) -> int =
  (first_byte & 192) != 192 ? gs_hdr_err4() :
  (dcid_len < 0 || dcid_len > gs_c_20() || scid_len < 0 || scid_len > gs_c_20() ? gs_hdr_err2() :
  (pkt_type == 0 && udp_len < quic_min_initial_udp() ? gs_hdr_err3() : quic_ok()));

// 1-RTT Short Header validator (merged from quic_short_hdr.gs; preserves -1 form/-2 fixed/-3 dcid/-4 pn/-5 len codes).
fn quic_short_validate(b0: int, dcid_len: int, avail: int) -> int =
  let pn_len = (b0 & 3) + 1 in
  ((b0 >> 7) & 1) != 0 ? -1 :
  (((b0 >> 6) & 1) != 1 ? -2 :
  ((dcid_len < 0 || dcid_len > gs_c_20()) ? -3 :
  ((pn_len < 1 || pn_len > 4) ? -4 :
  (avail < 1 + dcid_len + pn_len ? -5 : quic_ok()))));
