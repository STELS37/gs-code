// Pure-GS pre-commit hook replacement spec (replaces 188-line /bin/sh .githooks/pre-commit).
// Enforces fenced-path, forbidden-ext(.py/.sh/.mjs/.c/.bak), extra-SHA256SUMS, and std/*_gate.gs moratorium.
fn gs_precommit_spec_entry(fenced:int, bad_ext:int, extra_sums:int, std_gate:int, integ_ok:int) -> int
  requires fenced >= -10 && fenced <= 10 && bad_ext >= -10 && bad_ext <= 10 && extra_sums >= -10 && extra_sums <= 10 && std_gate >= -10 && std_gate <= 10 && integ_ok >= -10 && integ_ok <= 10
=
  (integ_ok != 1) ? 97 :
  (fenced != 0) ? 91 :
  (bad_ext != 0) ? 92 :
  (extra_sums != 0) ? 93 :
  (std_gate != 0) ? 94 :
  0;
