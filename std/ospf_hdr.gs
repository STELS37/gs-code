// std/ospf_hdr.gs — RFC 2328 OSPFv2 24-Byte Common Header Contract (Pure-GS)
// Validates version==2, msg_type in 1..5 (Hello/DBD/LSR/LSU/LSAck),
// packet_len >= 24 and <= avail, and au_type in 0..2 (Null/Simple/Crypto).

fn ospf_hdr_len() -> int = 24;
fn ospf_ok() -> int = 0;
fn ospf_err_ver() -> int = -1;
fn ospf_err_type() -> int = -2;
fn ospf_err_len() -> int = -3;
fn ospf_err_auth() -> int = -4;

fn ospf_validate(ver: int, msg_type: int, pkt_len: int, au_type: int, avail: int) -> int =
  ver != 2 ? ospf_err_ver() :
  (msg_type < 1 || msg_type > 5 ? ospf_err_type() :
  (pkt_len < ospf_hdr_len() || pkt_len > avail ? ospf_err_len() :
  (au_type < 0 || au_type > 2 ? ospf_err_auth() : ospf_ok())));
