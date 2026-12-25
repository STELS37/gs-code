// std/ntp_packet.gs — Canonical RFC 5905 NTPv3/v4 48-Byte Packet Header Contract (Pure-GS)
// Validates packet_len/avail >= 48, LI in 0..3, VN in 3..4, Mode in 1..6, Stratum in 0..16.

import std/hdr_status
fn ntp_min_len() -> int = 48;

fn ntp_validate_header(pkt_len: int, li: int, vn: int, mode: int, stratum: int) -> int =
  pkt_len < ntp_min_len() ? gs_hdr_err1() :
  (li < 0 || li > 3 ? gs_hdr_err2() :
  (vn != 3 && vn != 4 ? gs_hdr_err3() :
  (mode < 1 || mode > 6 ? gs_hdr_err4() :
  (stratum < 0 || stratum > 16 ? gs_hdr_err5() : gs_hdr_ok()))));

// Packed LI_VN_MODE byte form (merged from ntp_pkt_hdr.gs; preserves -1/-2/-3/-4 codes).
fn ntp_validate(li_vn_mode: int, stratum: int, avail: int) -> int =
  let rc = ntp_validate_header(avail, (li_vn_mode >> 6) & 3, (li_vn_mode >> 3) & 7, li_vn_mode & 7, stratum) in
  rc <= -3 ? rc + 1 : rc;
