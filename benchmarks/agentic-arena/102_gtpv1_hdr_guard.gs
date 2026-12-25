import std/gtpv1_hdr

// 3GPP TS 29.281 GTPv1-U header positive + fail-closed version guard.
fn solve(payload_len:int, avail:int) -> int =
  let pos = gtpv1_validate(48, 255, payload_len, avail) in
  let neg = gtpv1_validate(0, 255, payload_len, avail) in
  (pos == 0 && neg == -1) ? (gtpv1_hdr_len(48) + payload_len) : -1;
