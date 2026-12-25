// std/tcp_hdr.gs — RFC 9293 TCP Header Framing & Flag Sanity Contract (Pure-GS)
// Validates data_off in [5..15], fits avail, non-zero ports, rejects illegal SYN+FIN / SYN+RST.

fn tcp_ok() -> int = 0;
fn tcp_err_port() -> int = -1;
fn tcp_err_off() -> int = -2;
fn tcp_err_flags() -> int = -3;
fn tcp_err_trunc() -> int = -4;

fn tcp_validate_hdr(src_port: int, dst_port: int, data_off: int, flags: int, avail: int) -> int =
  src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535 ? tcp_err_port() :
  (data_off < 5 || data_off > 15 ? tcp_err_off() :
  (avail < data_off * 4 ? tcp_err_trunc() :
  (((flags & 3) == 3) || ((flags & 6) == 6) ? tcp_err_flags() : tcp_ok())));
