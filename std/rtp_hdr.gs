// std/rtp_hdr.gs — RFC 3550 RTP 12-Byte Fixed Header Contract (Pure-GS)
// Validates version==2 (bits 7..6), CSRC count (bits 3..0 <= 15),
// payload type (0..127), and avail >= 12 + csrc_count*4.

fn rtp_base_len() -> int = 12;
fn rtp_ok() -> int = 0;
fn rtp_err_ver() -> int = -1;
fn rtp_err_pt() -> int = -2;
fn rtp_err_len() -> int = -3;

fn rtp_hdr_len(b0: int) -> int =
  rtp_base_len() + ((b0 & 15) * 4);

fn rtp_validate(b0: int, pt: int, avail: int) -> int =
  ((b0 >> 6) & 3) != 2 ? rtp_err_ver() :
  ((pt < 0 || pt > 127) ? rtp_err_pt() :
  (avail < rtp_hdr_len(b0) ? rtp_err_len() : rtp_ok()));
