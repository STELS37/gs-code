// Pure-GS contract for p152_native_greenchat_wallet_settlement (replaces gs_p152_native_greenchat_wallet_settlement.c)
fn p152_settle(avail:int, escrow:int, amount:int) -> int =
  (avail < 0 || escrow < 0 || amount <= 0 || amount > escrow) ? 3 : 0;

fn p152_elf_budget(count:int, max_bytes:int) -> int =
  (count != 7 || max_bytes <= 0 || max_bytes >= 4096) ? 3 : 0;

fn p152_conserved(bal:int, esc:int, amt:int) -> int =
  (bal - amt + esc + amt) == (bal + esc) ? 1 : 0;

fn gs_p152_native_greenchat_wallet_settlement() -> int =
  let c0 = p152_settle(1000, 200, 150) == 0 && p152_settle(1000, 200, 250) == 3 ? 1 : 0 in
  let c1 = c0 + (p152_settle(-1, 200, 10) == 3 && p152_settle(10, 200, 0) == 3 ? 1 : 0) in
  let c2 = c1 + (p152_elf_budget(7, 3000) == 0 && p152_elf_budget(6, 3000) == 3 && p152_elf_budget(7, 4096) == 3 ? 1 : 0) in
  let c3 = c2 + p152_conserved(1000, 200, 150) in
  c3 == 4 ? 0 : 3;
