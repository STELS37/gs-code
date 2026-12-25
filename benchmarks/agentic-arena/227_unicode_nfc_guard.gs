import std/unicode-nfc

// Unicode NFC Hangul SBase + ok/oom status enum invariant.
fn solve(sbase:int, ok_st:int) -> int =
  (std_nfc_hangul_sbase() == sbase && std_nfc_status_ok() == ok_st && std_nfc_status_oom() == 3) ? (sbase + ok_st + std_nfc_status_oom()) : -1;
