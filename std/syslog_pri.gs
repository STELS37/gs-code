// std/syslog_pri.gs — RFC 5424 Syslog PRI Value (0..191) Contract (Pure-GS)
// PRI = facility*8 + severity; facility in [0..23], severity in [0..7].

fn slg_ok() -> int = 0;
fn slg_err_pri() -> int = -1;

fn slg_validate_pri(pri: int) -> int =
  pri < 0 || pri > 191 ? slg_err_pri() : slg_ok();

fn slg_facility(pri: int) -> int =
  pri < 0 || pri > 191 ? slg_err_pri() : pri >> 3;

fn slg_severity(pri: int) -> int =
  pri < 0 || pri > 191 ? slg_err_pri() : pri & 7;

fn slg_encode_pri(facility: int, severity: int) -> int =
  facility < 0 || facility > 23 || severity < 0 || severity > 7 ? slg_err_pri() :
  (facility << 3) | severity;
