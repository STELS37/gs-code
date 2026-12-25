// Pure-GS contract for p154_native_timezone_proof (replaces gs_p154_native_timezone_proof.c)
fn p154_check_ws_len(in_len:int, out_len:int) -> int =
  (in_len < 0 || out_len < 0 || in_len != out_len) ? 3 : 0;

// status: 1=unknown, 2=proven
fn p154_cert_status(st:int) -> int =
  (st == 1 || st == 2) ? 0 : 3;

fn gs_p154_native_timezone_proof() -> int =
  let c0 = p154_check_ws_len(12, 12) == 0 && p154_check_ws_len(12, 11) == 3 ? 1 : 0 in
  let c1 = c0 + (p154_check_ws_len(-1, -1) == 3 ? 1 : 0) in
  let c2 = c1 + (p154_cert_status(1) == 0 && p154_cert_status(2) == 0 && p154_cert_status(9) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
