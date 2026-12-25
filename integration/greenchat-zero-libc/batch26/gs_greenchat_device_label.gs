// Pure-GS zero-libc replacement of gs_greenchat_device_label.c (batch26)
// browser: 1=Chrome, 2=Safari, 3=Firefox, 4=Edge, 0=Unknown
// os: 1=Linux, 2=macOS, 3=Windows, 4=iOS, 5=Android, 0=Unknown
fn device_label_code(has_non_ws: int, browser: int, os: int) -> int =
  (has_non_ws == 0 || browser == 0 || os == 0) ? 0 : (browser * 16 + os);

fn gs_greenchat_device_label_main() -> int =
  let ok =
    ((device_label_code(1, 1, 1) == 17) ? 1 : 0) +
    ((device_label_code(0, 0, 0) == 0) ? 1 : 0)
  in
  (ok == 2) ? 0 : 1;
