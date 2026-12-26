// cli_compose_lifecycle_guards_pure.gs — src/cli.mjs:20826-20925
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: pre_check_route(conflicts_len, assessment_proven) -> 1=proceed, 2=needs_synth
// mode 2: synth_branch(has_synth, groups_len) -> 0=skip, 1=single_group, 2=mixed_groups
// mode 3: dedup_needed(status_unproven_intent, status_unproven) -> 1/0
// mode 4: active_repair_gate(extended, has_conflict, available) -> 1=none, 2=conflict, 3=exhausted, 4=synth
// mode 5: final_compose_route(lifecycle_ok, preview_only) -> 1=unproven, 2=preview, 3=commit
// mode 6: merge_preview_ok(is_bool) -> 1=ok, 0=throw
fn cli_pre_check(conflicts_len: int, proven: int) -> int =
  conflicts_len == 0 && proven != 0 ? 1 : 2;

fn cli_synth_branch(has_synth: int, groups_len: int) -> int =
  has_synth == 0 || groups_len == 0 ? 0
  : groups_len == 1 ? 1
  : 2;

fn cli_dedup_needed(unp_intent: int, unp: int) -> int =
  unp_intent != 0 || unp != 0 ? 1 : 0;

fn cli_active_gate(extended: int, has_conflict: int, available: int) -> int =
  extended == 0 ? 1
  : has_conflict != 0 ? 2
  : available == 0 ? 3
  : 4;

fn cli_final_route(lc_ok: int, preview_only: int) -> int =
  lc_ok == 0 ? 1
  : preview_only != 0 ? 2
  : 3;

fn cli_merge_preview_ok(is_bool: int) -> int =
  is_bool != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_pre_check(a, b)
  : mode == 2 ? cli_synth_branch(a, b)
  : mode == 3 ? cli_dedup_needed(a, b)
  : mode == 4 ? cli_active_gate(a, b, c)
  : mode == 5 ? cli_final_route(a, b)
  : mode == 6 ? cli_merge_preview_ok(a)
  : 0;
