// std/ntp_pkt_hdr.gs — RFC 5905 NTPv3/v4 48-Byte Packet Header Contract (Pure-GS)
// Validates avail >= 48 B, VN (bits 5..3) in 3..4, Mode (bits 2..0) in 1..6,
// and stratum in 0..16 (0=KoD, 1..15=primary/secondary, 16=unsync).

fn ntp_pkt_min_len() -> int = 48;
fn ntp_ok() -> int = 0;
fn ntp_err_len() -> int = -1;
fn ntp_err_ver() -> int = -2;
fn ntp_err_mode() -> int = -3;
fn ntp_err_stratum() -> int = -4;

fn ntp_validate(li_vn_mode: int, stratum: int, avail: int) -> int =
  avail < ntp_pkt_min_len() ? ntp_err_len() :
  let vn = (li_vn_mode >> 3) & 7 in
  let mode = li_vn_mode & 7 in
  (vn < 3 || vn > 4 ? ntp_err_ver() :
  (mode < 1 || mode > 6 ? ntp_err_mode() :
  (stratum < 0 || stratum > 16 ? ntp_err_stratum() : ntp_ok())));
