import std/gpt_hdr_check

// UEFI GPT header positive + fail-closed short header-size guard.
fn solve(hsz:int, blk:int) -> int =
  let pos = gpt_hdr_validate(541673029, 1414676816, 65536, hsz, blk, blk) in
  let neg = gpt_hdr_validate(541673029, 1414676816, 65536, 91, blk, blk) in
  (pos == 0 && neg == -5) ? (blk + hsz) : -1;
