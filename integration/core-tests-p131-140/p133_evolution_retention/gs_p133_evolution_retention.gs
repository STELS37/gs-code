// Pure-GS contract for p133_evolution_retention (replaces gs_p133_evolution_retention.c)
// state: 1=live, 2=obsolete, 3=retired, 4=recalled
fn p133_cas_access(st:int, is_write:int, has_dep:int) -> int =
  (is_write < 0 || is_write > 1 || has_dep < 0 || has_dep > 1) ? 3 :
  st == 1 ? 0 :
  st == 2 ? (has_dep == 1 ? 0 : (is_write == 1 ? 3 : 0)) :
  (st == 3 || st == 4) ? (is_write == 1 ? 3 : 0) : 3;

// mode: 1=pre_checkpoint, 2=clean
fn p133_recover(mode:int) -> int =
  (mode == 1 || mode == 2) ? 0 : 3;

fn gs_p133_evolution_retention() -> int =
  let c0 = p133_cas_access(1, 0, 0) == 0 && p133_cas_access(1, 1, 0) == 0 ? 1 : 0 in
  let c1 = c0 + (p133_cas_access(2, 1, 1) == 0 && p133_cas_access(2, 1, 0) == 3 ? 1 : 0) in
  let c2 = c1 + (p133_cas_access(2, 0, 0) == 0 ? 1 : 0) in
  let c3 = c2 + (p133_cas_access(3, 1, 0) == 3 && p133_cas_access(4, 0, 0) == 0 ? 1 : 0) in
  let c4 = c3 + (p133_recover(1) == 0 && p133_recover(2) == 0 && p133_recover(9) == 3 ? 1 : 0) in
  c4 == 5 ? 0 : 3;
