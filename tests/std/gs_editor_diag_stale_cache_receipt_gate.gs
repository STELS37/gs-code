// Pure-GS zero-libc W^X roadmap gate for GS-EDITOR-DIAG-STALE-CACHE-RECEIPT.

/// Return 1 when cached receipt context epoch and key match live evaluation context.
fn edscr_replay_ok(ctx_epoch:int, live_epoch:int, key_ok:int) -> int =
  (ctx_epoch == live_epoch && key_ok == 1) ? 1 : 0;

/// Return 1 when a stale context epoch or bad key causes cache replay rejection.
fn edscr_reject_stale(ctx_epoch:int, live_epoch:int, key_ok:int) -> int =
  (ctx_epoch != live_epoch || key_ok == 0) ? 1 : 0;

/// Accumulate valid exact replay receipt checks across matching epochs.
fn edscr_pos_step(acc:int, i:int, base:int) -> int =
  acc + edscr_replay_ok(base + i, base + i, 1);

/// Accumulate stale context rejection checks across drifted epochs.
fn edscr_neg_step(acc:int, i:int, base:int) -> int =
  acc + edscr_reject_stale(base + i, base + i + 1, 1);

/// Verify exact cache replay acceptance and stale receipt rejection.
fn edscr_check(limit:int) -> int =
  let pos = iterate(edscr_pos_step, limit, 0, 100) in
  let neg = iterate(edscr_neg_step, limit, 0, 100) in
  let bad_key = edscr_reject_stale(100, 100, 0) in
  (pos == limit && neg == limit && bad_key == 1) ? 1 : 0;

/// Entry point executing gs-editor-diag-stale-cache-receipt-gate and returning 0 on pass.
effect(pure) fn main() -> int =
  edscr_check(16) == 1 ? 0 : 1;
