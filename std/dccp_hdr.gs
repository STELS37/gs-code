// std/dccp_hdr.gs — RFC 4340 DCCP Header Contract (Pure-GS)
// Validates src/dst ports in 1..65535, data_offset >= 3 (12 B minimum),
// pkt_type in 0..9, and avail >= data_offset * 4.

fn dccp_ok() -> int = 0;
fn dccp_err_port() -> int = -1;
fn dccp_err_doff() -> int = -2;
fn dccp_err_type() -> int = -3;
fn dccp_err_len() -> int = -4;

fn dccp_validate(src_port: int, dst_port: int, doff: int, pkt_type: int, avail: int) -> int =
  (src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535) ? dccp_err_port() :
  (doff < 3 ? dccp_err_doff() :
  ((pkt_type < 0 || pkt_type > 9) ? dccp_err_type() :
  (avail < doff * 4 ? dccp_err_len() : dccp_ok())));
