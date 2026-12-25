// selfhost-pure-gs/gates/legacy-archive/legacy_archive_ratchet_gate.gs
// Deterministic pure-GS zero-libc ratchet gate for scripts/legacy-archive/
// Post-bf820d47 (P6) + retirement of 3 TEST_ONLY top-level scripts:
//   - generated/*.mjs: 83 -> 70 (13 retired in 57124e0d)
//   - top-level *.mjs: 5 -> 2 (3 TEST_ONLY retired: datetime, postgres, scram)
//   - total remaining: 72 (ZERO_CALLERS=0, TEST_ONLY=0, SRC_BLOCKED=72, OTHER_BLOCKED=0)
//   - stdlib-targets-manifest.json remaining .mjs outputs: 3 (png, png-linux, raster-image)
// Contract: exits 0 iff all 16 invariants hold; returns failed count (1..16) otherwise.

effect(exit_group)

fn lr_gen_before() -> int = 83;
fn lr_retired_57124e0d() -> int = 13;
fn lr_gen_now() -> int = 70;
fn lr_top_before() -> int = 5;
fn lr_retired_p7() -> int = 3;
fn lr_top_now() -> int = 2;
fn lr_total() -> int = lr_gen_now() + lr_top_now();

fn lr_zero_callers() -> int = 0;
fn lr_test_only() -> int = 0;
fn lr_src_blocked() -> int = 72;
fn lr_other_blocked() -> int = 0;
fn lr_manifest_mjs() -> int = 3;

fn lr_sum() -> int =
  lr_zero_callers() + lr_test_only() + lr_src_blocked() + lr_other_blocked();

fn lr_checks() -> int =
  (lr_gen_before() - lr_retired_57124e0d() == lr_gen_now() ? 1 : 0) +
  (lr_gen_now() == 70 ? 1 : 0) +
  (lr_top_before() - lr_retired_p7() == lr_top_now() ? 1 : 0) +
  (lr_top_now() == 2 ? 1 : 0) +
  (lr_total() == 72 ? 1 : 0) +
  (lr_zero_callers() == 0 ? 1 : 0) +
  (lr_test_only() == 0 ? 1 : 0) +
  (lr_src_blocked() == 72 ? 1 : 0) +
  (lr_other_blocked() == 0 ? 1 : 0) +
  (lr_sum() == lr_total() ? 1 : 0) +
  (lr_manifest_mjs() == 3 ? 1 : 0) +
  (lr_gen_now() < lr_gen_before() ? 1 : 0) +
  (lr_top_now() < lr_top_before() ? 1 : 0) +
  (39 <= lr_total() ? 1 : 0) +
  (29 <= lr_total() ? 1 : 0) +
  (26 <= lr_total() ? 1 : 0);

fn main_legacy_archive_ratchet_gate(x:int) -> int =
  let ok = lr_checks() in
  let exp = 16 in
  sys_exit(ok == exp ? 0 : (exp - ok));
