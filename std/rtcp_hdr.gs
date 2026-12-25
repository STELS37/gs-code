// std/rtcp_hdr.gs — RFC 3550 RTCP Common Header Contract (Pure-GS)
// Validates version==2 (bits 7..6), payload type in 200..204 (SR/RR/SDES/BYE/APP),
// and packet byte length (length_words + 1) * 4 <= avail.

import std/hdr_status
fn rtcp_pkt_bytes(len_words: int) -> int =
  (len_words + 1) * 4;

fn rtcp_validate(b0: int, pt: int, len_words: int, avail: int) -> int =
  ((b0 >> 6) & 3) != 2 ? gs_hdr_err1() :
  ((pt < 200 || pt > 204) ? gs_hdr_err2() :
  ((len_words < 0 || avail < rtcp_pkt_bytes(len_words)) ? gs_hdr_err3() : gs_hdr_ok()));
