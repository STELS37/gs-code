// Pure-GS zero-libc policy gate replacing scripts/test-symbol-edit-rebuild.sh (76 LOC).
// Enforces the end-to-end gs query -> patch -> incremental rebuild -> hash/run parity contract.
// Scalar ABI (6 int64 inputs, 1 int64 result):
//   0  = PASS
//   10 = internal selftest invariant failure
//   11 = query failed or savings_pct out of range (expected 1..100)
//   12 = patch failed (patch_rc != 0)
//   13 = incremental rebuild failed (rebuild_rc != 0)
//   14 = ELF SHA-256 parity mismatch (hash_match != 1)
//   15 = runtime output mismatch (run_match != 1)

fn sym_er_eval(
  query_ok:int,
  savings_pct:int,
  patch_rc:int,
  rebuild_rc:int,
  hash_match:int,
  run_match:int
) -> int
  = (query_ok != 1 || savings_pct < 1 || savings_pct > 100) ? 11 :
    ((patch_rc != 0) ? 12 :
    ((rebuild_rc != 0) ? 13 :
    ((hash_match != 1) ? 14 :
    ((run_match != 1) ? 15 : 0))));

fn symbol_edit_rebuild_gate_eval(
  query_ok:int,
  savings_pct:int,
  patch_rc:int,
  rebuild_rc:int,
  hash_match:int,
  run_match:int
) -> int
  ensures result == 0 || result == 10 || result == 11 || result == 12 || result == 13 || result == 14 || result == 15
  = (sym_er_eval(1, 80, 0, 0, 1, 1) != 0 ||
     sym_er_eval(0, 80, 0, 0, 1, 1) != 11 ||
     sym_er_eval(1, 0, 0, 0, 1, 1) != 11 ||
     sym_er_eval(1, 80, 1, 0, 1, 1) != 12 ||
     sym_er_eval(1, 80, 0, 1, 1, 1) != 13 ||
     sym_er_eval(1, 80, 0, 0, 0, 1) != 14 ||
     sym_er_eval(1, 80, 0, 0, 1, 0) != 15) ? 10 :
    sym_er_eval(query_ok, savings_pct, patch_rc, rebuild_rc, hash_match, run_match);
