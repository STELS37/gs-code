// Pure-GS contract for p138_fragment_snapshot (replaces gs_p138_fragment_snapshot.c)
// Return: 0=retained, 1=invalidate_domain, 3=ERR
fn p138_admit_fragment(bs:int, ep:int, sd:int) -> int =
  (bs < 0 || bs > 1 || ep < 0 || ep > 1 || sd < 0 || sd > 1) ? 3 :
  bs == 0 ? 3 : ep == 0 ? 3 : sd == 0 ? 1 : 0;

// mode: 1=deferred, 2=eager
fn p138_refresh(mode:int) -> int =
  (mode == 1 || mode == 2) ? 0 : 3;

fn gs_p138_fragment_snapshot() -> int =
  let c0 = p138_admit_fragment(1, 1, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p138_admit_fragment(1, 1, 0) == 1 ? 1 : 0) in
  let c2 = c1 + (p138_admit_fragment(0, 1, 1) == 3 && p138_admit_fragment(1, 0, 1) == 3 ? 1 : 0) in
  let c3 = c2 + (p138_refresh(1) == 0 && p138_refresh(2) == 0 && p138_refresh(9) == 3 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
