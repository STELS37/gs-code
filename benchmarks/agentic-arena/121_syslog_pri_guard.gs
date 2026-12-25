import std/syslog_pri

// RFC 5424 Syslog PRI encode/validate positive + fail-closed out-of-range guard.
fn solve(facility:int, severity:int) -> int =
  let pri = slg_encode_pri(facility, severity) in
  let pos = slg_validate_pri(pri) in
  let neg = slg_validate_pri(192) in
  (pos == 0 && neg == -1) ? pri : -1;
