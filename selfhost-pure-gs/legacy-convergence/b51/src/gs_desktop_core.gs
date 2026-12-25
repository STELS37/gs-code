// Pure-GS deterministic core for integration/native-app/desktop.mjs
// Batch 51 (legacy-convergence/b51)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn scenario_count() -> int = 8;

fn expected_revision(scenario_id:int) -> int =
  scenario_id == 0 ? 3 :
  scenario_id == 1 ? 9 :
  scenario_id == 2 ? 7 :
  scenario_id == 3 ? 4 :
  scenario_id == 4 ? 3 :
  scenario_id == 5 ? 3 :
  scenario_id == 6 ? 3 :
  scenario_id == 7 ? 3 :
  0 - 1;

fn reopen_parity(rev_before:int, rev_after:int, expected_rev:int) -> int =
  (rev_before == expected_rev && rev_after == expected_rev) ? 1 : 0;

fn ledger_transfer_ok(init_bal:int, init_sav:int, final_bal:int, final_sav:int) -> int =
  (final_bal >= 0 && final_sav >= 0 && init_bal + init_sav == final_bal + final_sav) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5103 :
  s0 == 1 ? scenario_count() :
  s0 == 2 ? expected_revision(s1) :
  s0 == 3 ? reopen_parity(s1, s2, s3) :
  s0 == 4 ? ledger_transfer_ok(s1, s2, s3, s4) :
  0 - 1;
