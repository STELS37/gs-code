// Pure-GS zero-libc replacement of gs_greenchat_message_contract.c (batch21)
fn mime_prefix_match(mime_kind: int, want_kind: int) -> int =
  (mime_kind == want_kind && want_kind > 0) ? 1 : 0;

fn is_pos_safe_int(v: int) -> int =
  (v >= 1 && v <= 9007199254740991) ? 1 : 0;

fn gs_greenchat_message_contract_main() -> int =
  let ok =
    ((mime_prefix_match(1, 1) == 1) ? 1 : 0) +
    ((mime_prefix_match(2, 1) == 0) ? 1 : 0) +
    ((is_pos_safe_int(9007199254740991) == 1) ? 1 : 0) +
    ((is_pos_safe_int(9007199254740992) == 0) ? 1 : 0)
  in
  (ok == 4) ? 0 : 1;
