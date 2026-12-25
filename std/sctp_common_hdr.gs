// std/sctp_common_hdr.gs — RFC 9260 SCTP 12-Byte Common Header Contract (Pure-GS)
// Validates src_port & dst_port in 1..65535, avail >= 12, and non-zero CRC32C guard flag.

import std/hdr_status
fn sctp_hdr_len() -> int = 12;

fn sctp_common_validate(src_port: int, dst_port: int, crc_ok: int, avail: int) -> int =
  avail < sctp_hdr_len() ? gs_hdr_err2() :
  ((src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535) ? gs_hdr_err1() :
  (crc_ok != 1 ? gs_hdr_err3() : gs_hdr_ok()));
