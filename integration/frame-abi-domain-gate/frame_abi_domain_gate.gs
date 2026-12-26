// integration/frame-abi-domain-gate/frame_abi_domain_gate.gs
// Standalone Pure-GS Zero-Libc Gate replacing scripts/test-frame-abi-signed-i64-proto.py.
// Compile to /tmp/*.elf (preserves ELF=7 in git).
// Verifies Frame-ABI v1 unsigned u32 domain [0, 4294967295] + 2 independent contexts
// (games: hp - dmg, servers_and_db: balance + delta) + fail-closed out-of-domain guard.
// Fail-closed codes: 0=PASS, 941=u32 guard, 942=games ctx, 943=db ctx, 944=min_contexts.

fn u32_in_domain(x: int) -> int =
  (x >= 0 && x <= 4294967295) ? 1 : 0;

fn game_hp_step(hp: int, dmg: int) -> int =
  (u32_in_domain(hp) == 1 && u32_in_domain(dmg) == 1) ? (hp - dmg) : -999999;

fn db_ledger_apply(balance: int, delta: int) -> int =
  (u32_in_domain(balance) == 1 && u32_in_domain(delta) == 1) ? (balance + delta) : -999999;

fn check_u32_guard() -> int =
  (u32_in_domain(0) == 1 &&
   u32_in_domain(4294967295) == 1 &&
   u32_in_domain(-1) == 0 &&
   u32_in_domain(4294967296) == 0) ? 1 : 0;

fn check_games() -> int =
  (game_hp_step(100, 37) == 63 &&
   game_hp_step(10, 25) == -15 &&
   game_hp_step(-1, 5) == -999999) ? 1 : 0;

fn check_db() -> int =
  (db_ledger_apply(1000, 250) == 1250 &&
   db_ledger_apply(4294967295, 1) == 4294967296 &&
   db_ledger_apply(4294967296, 1) == -999999) ? 1 : 0;

fn min_contexts_ok(n: int) -> int = (n >= 2) ? 1 : 0;

fn frame_abi_domain_gate() -> int =
  (check_u32_guard() != 1) ? 941 :
  ((check_games() != 1) ? 942 :
  ((check_db() != 1) ? 943 :
  ((min_contexts_ok(2) != 1 || min_contexts_ok(1) != 0) ? 944 : 0)));
