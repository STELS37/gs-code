// std/ntp_packet.gs — RFC 5905 NTPv4 48-Byte Packet Header Contract (Pure-GS)
// Validates packet_len>=48, LI in 0..3, VN in 3..4, Mode in 1..6, Stratum in 0..16.

fn ntp_min_len() -> int = 48;
fn ntp_ok() -> int = 0;
fn ntp_err_len() -> int = -1;
fn ntp_err_li() -> int = -2;
fn ntp_err_ver() -> int = -3;
fn ntp_err_mode() -> int = -4;
fn ntp_err_stratum() -> int = -5;

fn ntp_validate_header(pkt_len: int, li: int, vn: int, mode: int, stratum: int) -> int =
  pkt_len < ntp_min_len() ? ntp_err_len() :
  (li < 0 || li > 3 ? ntp_err_li() :
  (vn != 3 && vn != 4 ? ntp_err_ver() :
  (mode < 1 || mode > 6 ? ntp_err_mode() :
  (stratum < 0 || stratum > 16 ? ntp_err_stratum() : ntp_ok()))));
