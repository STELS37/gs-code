// Pure-GS extraction: src/evolution.mjs:9546-9645 (demand scope resize & beginProgram guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn resize_allowed(closed: int, revision_reuse: int) -> int =
  (closed == 0 && revision_reuse != 0) ? 1 : 0;

fn should_clear_identities(budget: int) -> int =
  budget == 0 ? 1 : 0;

fn begin_program_allowed(closed: int, revision_reuse: int) -> int =
  (closed == 0 && revision_reuse != 0) ? 1 : 0;

fn program_hash_changed(hash_eq: int) -> int =
  hash_eq == 0 ? 1 : 0;

fn should_rebuild_plan(sharing: int, budget: int, retain_revisions: int) -> int =
  (sharing != 0 && budget > 0 && retain_revisions == 0) ? 1 : 0;

fn should_reset_indices(same_program_ref: int) -> int =
  same_program_ref == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? resize_allowed(a, b) :
  op == 1 ? should_clear_identities(a) :
  op == 2 ? begin_program_allowed(a, b) :
  op == 3 ? program_hash_changed(a) :
  op == 4 ? should_rebuild_plan(a, b, c) :
  op == 5 ? should_reset_indices(a) :
  99;
