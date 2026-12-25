// Pure-GS zero-libc replacement of gs_greenchat_message_request_contract.c (batch45)
// kind: 1=photo, 2=video, 3=voice, 4=audio, 5=note|contact|location, 0=other
// mime_kind: 1=image/, 2=video/, 3=audio/, 0=other
fn msg_kind_mime_check(kind: int, mime_kind: int) -> int =
  (kind == 1 && mime_kind != 1) ? 1 :
  ((kind == 2 && mime_kind != 2) ? 2 :
  ((kind == 3 && mime_kind != 3) ? 3 :
  ((kind == 4 && mime_kind != 3) ? 4 : 0)));

fn msg_physical_kind(kind: int) -> int =
  (kind == 5) ? 1 : ((kind == 4) ? 2 : 0);

fn msg_token_bounds(n: int, st: int, en: int, mode: int) -> int =
  (n > 1048575) ? (0 - 1) :
  ((st < 0) ? ((mode == 1) ? (0 - 1) : 0) :
  ((mode == 1 && ((en - st) < 1 || (en - st) > 64)) ? (0 - 1) :
  (st * 1048576 + en)));

fn gs_greenchat_message_request_contract_main() -> int =
  let ok =
    ((msg_kind_mime_check(1, 1) == 0) ? 1 : 0) +
    ((msg_kind_mime_check(1, 2) == 1) ? 1 : 0) +
    ((msg_kind_mime_check(3, 0) == 3) ? 1 : 0) +
    ((msg_physical_kind(5) == 1 && msg_physical_kind(4) == 2 && msg_physical_kind(1) == 0) ? 1 : 0) +
    ((msg_token_bounds(6, 2, 5, 0) == (2 * 1048576 + 5)) ? 1 : 0) +
    ((msg_token_bounds(3, 0 - 1, 0, 1) == (0 - 1)) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
