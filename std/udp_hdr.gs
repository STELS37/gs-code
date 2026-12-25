// std/udp_hdr.gs — RFC 768 UDP 8-Byte Header Framing Contract (Pure-GS)
// Validates non-zero ports [1..65535], udp_len in [8..65535], and fits avail bytes.

fn udp_hdr_len() -> int = 8;
fn udp_ok() -> int = 0;
fn udp_err_port() -> int = -1;
fn udp_err_len() -> int = -2;
fn udp_err_trunc() -> int = -3;

fn udp_validate_hdr(src_port: int, dst_port: int, udp_len: int, avail: int) -> int =
  src_port <= 0 || src_port > 65535 || dst_port <= 0 || dst_port > 65535 ? udp_err_port() :
  (udp_len < udp_hdr_len() || udp_len > 65535 ? udp_err_len() :
  (avail < udp_len ? udp_err_trunc() : udp_ok()));
