// Pure-GS zero-libc replacement of gs_greenchat_p2p_merchant_schedule.c (batch23)
// tz_tag: 1=IANA region/city (e.g. Europe/Moscow), 2=UTC, 0=offset/Etc-GMT/invalid
fn tz_admitted(tz_tag: int) -> int =
  (tz_tag == 1 || tz_tag == 2) ? 1 : 0;

fn gs_greenchat_p2p_merchant_schedule_main() -> int =
  let ok =
    ((tz_admitted(1) == 1) ? 1 : 0) +
    ((tz_admitted(0) == 0) ? 1 : 0) +
    ((tz_admitted(2) == 1) ? 1 : 0)
  in
  (ok == 3) ? 0 : 1;
