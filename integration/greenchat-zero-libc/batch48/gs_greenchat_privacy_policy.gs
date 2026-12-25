// Pure-GS zero-libc replacement of gs_greenchat_privacy_policy.c (batch48)
// key_tag: 1=last_seen..find_by_name|calls, 2=find_by_phone|find_by_email|birthday,
//          3=who_can_message, 4=read_receipts|typing_indicator, 5=forward_privacy|incognito_mode, 0=unknown
// val_tag: 1=everyone|contacts, 2=nobody, 3=on|off, 0=bogus
fn privacy_default_code(key_tag: int) -> int =
  (key_tag == 1 || key_tag == 3) ? 1 :
  ((key_tag == 2) ? 2 :
  ((key_tag == 4) ? 4 :
  ((key_tag == 5) ? 5 : 0)));

fn is_allowed_value(key_tag: int, val_tag: int) -> int =
  (key_tag == 4 || key_tag == 5) ? ((val_tag == 3) ? 1 : 0) :
  ((key_tag == 3) ? ((val_tag == 1) ? 1 : 0) :
  ((val_tag == 1 || val_tag == 2) ? 1 : 0));

fn privacy_effective_stored(key_tag: int, val_tag: int, stored_state: int) -> int =
  (stored_state == 0) ? 0 :
  ((stored_state == 1 && is_allowed_value(key_tag, val_tag) == 1) ? 1 :
  ((key_tag == 3) ? 2 :
  ((key_tag == 4) ? 3 :
  ((key_tag == 5) ? 4 : 5))));

fn gs_greenchat_privacy_policy_main() -> int =
  let ok =
    ((privacy_default_code(1) == 1) ? 1 : 0) +
    ((privacy_default_code(2) == 2) ? 1 : 0) +
    ((privacy_default_code(4) == 4) ? 1 : 0) +
    ((privacy_default_code(5) == 5) ? 1 : 0) +
    ((privacy_default_code(0) == 0) ? 1 : 0) +
    ((privacy_effective_stored(3, 2, 1) == 2) ? 1 : 0) +
    ((privacy_effective_stored(4, 0, 2) == 3) ? 1 : 0) +
    ((privacy_effective_stored(5, 3, 1) == 1) ? 1 : 0) +
    ((privacy_effective_stored(1, 0, 0) == 0) ? 1 : 0) +
    ((privacy_effective_stored(1, 0, 2) == 5) ? 1 : 0)
  in
  (ok == 10) ? 0 : 1;
