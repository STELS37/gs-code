// std/rtp_hdr.gs — RFC 3550 RTP 12-Byte Fixed Header Contract (Pure-GS)
// Validates version==2 (bits 7..6), CSRC count (bits 3..0 <= 15),
// payload type (0..127), and avail >= 12 + csrc_count*4.

import std/hdr_status
fn rtp_base_len() -> int = 12;

fn rtp_hdr_len(b0: int) -> int =
  rtp_base_len() + ((b0 & 15) * 4);

fn rtp_validate(b0: int, pt: int, avail: int) -> int =
  ((b0 >> 6) & 3) != 2 ? gs_hdr_err1() :
  ((pt < 0 || pt > 127) ? gs_hdr_err2() :
  (avail < rtp_hdr_len(b0) ? gs_hdr_err3() : gs_hdr_ok()));
