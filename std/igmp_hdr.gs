// std/igmp_hdr.gs — RFC 2236/3376 IGMPv2/v3 Header Contract (Pure-GS)
// Validates message type (0x11 Query, 0x12 v1R, 0x16 v2R, 0x17 Leave, 0x22 v3R)
// and minimum frame length (8 B for v2/query, 12 B for v3 query/report header).

fn igmp_hdr_min_len() -> int = 8;
fn igmp_v3_min_len() -> int = 12;
fn igmp_ok() -> int = 0;
fn igmp_err_len() -> int = -1;
fn igmp_err_type() -> int = -2;
fn igmp_err_resp() -> int = -3;

fn igmp_type_valid(t: int) -> int =
  t == 17 || t == 18 || t == 22 || t == 23 || t == 34 ? 1 : 0;

fn igmp_validate(msg_type: int, max_resp: int, avail: int) -> int =
  igmp_type_valid(msg_type) == 0 ? igmp_err_type() :
  (avail < (msg_type == 34 ? igmp_v3_min_len() : igmp_hdr_min_len()) ? igmp_err_len() :
  (msg_type == 23 && max_resp != 0 ? igmp_err_resp() : igmp_ok()));
