// std/sctp_chunk_hdr.gs — RFC 4960/9260 SCTP Common & Chunk Header Contract (Pure-GS)
// Common header is 12 B (non-zero verification tag except INIT type=1).
// Chunk length >= 4 B and padded to 4-byte boundary within available bytes.

import std/hdr_status
import std/netlink_hdr
fn sctp_common_len() -> int = 12;
fn sctp_chunk_padded(len: int) -> int = nl_align4(len);

fn sctp_validate(src_port: int, dst_port: int, vtag: int, chunk_type: int, chunk_len: int, avail: int) -> int =
  src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535 ? gs_hdr_err2() :
  (chunk_type != 1 && vtag == 0 ? gs_hdr_err3() :
  (chunk_len < gs_c_4() || avail < sctp_common_len() + sctp_chunk_padded(chunk_len) ? gs_hdr_err1() : gs_hdr_ok()));
