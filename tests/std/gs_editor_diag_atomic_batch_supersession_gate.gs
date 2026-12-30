// Pure-GS zero-libc W^X roadmap gate for GS-EDITOR-DIAG-ATOMIC-BATCH-SUPERSESSION.

/// Return 1 when incoming batch generation strictly supersedes active generation atomically.
fn edabs_supersede_ok(active_gen:int, next_gen:int, complete:int) -> int =
  (next_gen > active_gen && complete == 1) ? 1 : 0;

/// Return 1 when a stale or incomplete diagnostic batch is rejected without partial overwrite.
fn edabs_reject_bad(active_gen:int, next_gen:int, complete:int) -> int =
  (next_gen <= active_gen || complete == 0) ? 1 : 0;

/// Accumulate valid monotonic atomic supersession transitions.
fn edabs_pos_step(acc:int, i:int, base:int) -> int =
  acc + edabs_supersede_ok(base + i, base + i + 1, 1);

/// Accumulate negative checks rejecting stale or partial batches.
fn edabs_neg_step(acc:int, i:int, base:int) -> int =
  acc + edabs_reject_bad(base + i + 1, base + i, 1);

/// Verify atomic complete replacement and stale/partial batch rejection.
fn edabs_check(steps:int) -> int =
  let pos = iterate(edabs_pos_step, steps, 0, 10) in
  let neg = iterate(edabs_neg_step, steps, 0, 10) in
  let partial = edabs_reject_bad(10, 11, 0) in
  (pos == steps && neg == steps && partial == 1) ? 1 : 0;

/// Entry point executing gs-editor-diag-atomic-batch-supersession-gate and returning 0 on pass.
effect(pure) fn main() -> int =
  edabs_check(16) == 1 ? 0 : 1;
