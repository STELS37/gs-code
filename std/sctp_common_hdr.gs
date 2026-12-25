// std/sctp_common_hdr.gs — RFC 9260 SCTP 12-Byte Common Header Contract (Pure-GS)
// Validates src_port & dst_port in 1..65535, avail >= 12, and non-zero CRC32C guard flag.

fn sctp_hdr_len() -> int = 12;
fn sctp_chdr_ok() -> int = 0;
fn sctp_chdr_err_port() -> int = -1;
fn sctp_chdr_err_len() -> int = -2;
fn sctp_chdr_err_crc() -> int = -3;

fn sctp_common_validate(src_port: int, dst_port: int, crc_ok: int, avail: int) -> int =
  avail < sctp_hdr_len() ? sctp_chdr_err_len() :
  ((src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535) ? sctp_chdr_err_port() :
  (crc_ok != 1 ? sctp_chdr_err_crc() : sctp_chdr_ok()));
