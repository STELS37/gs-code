// std/rtcp_hdr.gs — RFC 3550 RTCP Common Header Contract (Pure-GS)
// Validates version==2 (bits 7..6), payload type in 200..204 (SR/RR/SDES/BYE/APP),
// and packet byte length (length_words + 1) * 4 <= avail.

fn rtcp_ok() -> int = 0;
fn rtcp_err_ver() -> int = -1;
fn rtcp_err_pt() -> int = -2;
fn rtcp_err_len() -> int = -3;

fn rtcp_pkt_bytes(len_words: int) -> int =
  (len_words + 1) * 4;

fn rtcp_validate(b0: int, pt: int, len_words: int, avail: int) -> int =
  ((b0 >> 6) & 3) != 2 ? rtcp_err_ver() :
  ((pt < 200 || pt > 204) ? rtcp_err_pt() :
  ((len_words < 0 || avail < rtcp_pkt_bytes(len_words)) ? rtcp_err_len() : rtcp_ok()));
