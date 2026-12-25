// Pure-GS contract for p170_test_priority (replaces gs_p170_test_priority.c)
// kind: 1=changed, 2=deleted, 3=ambiguous, 4=missing, 5=unbound, 6=file, 7=sibling, 8=other
fn p170_rank(kind:int) -> int =
  (kind == 1 || kind == 2) ? 1 :
  (kind >= 3 && kind <= 5) ? 2 :
  (kind == 6 || kind == 7) ? 3 :
  kind == 8 ? 4 : 0;

fn p170_catalog_valid(snap_a:int, snap_b:int) -> bool = snap_a == snap_b;

fn gs_p170_test_priority() -> int =
  let c0 = p170_rank(1) == 1 && p170_rank(2) == 1 ? 1 : 0 in
  let c1 = c0 + (p170_rank(3) == 2 && p170_rank(4) == 2 && p170_rank(5) == 2 ? 1 : 0) in
  let c2 = c1 + (p170_rank(6) == 3 && p170_rank(7) == 3 ? 1 : 0) in
  let c3 = c2 + (p170_rank(8) == 4 && p170_rank(9) == 0 ? 1 : 0) in
  let c4 = c3 + (p170_catalog_valid(42, 42) && !p170_catalog_valid(42, 43) ? 1 : 0) in
  c4 == 5 ? 0 : 3;
