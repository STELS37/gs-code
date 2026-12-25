// Pure-GS contract for p135_evolution_exchange (replaces gs_p135_evolution_exchange.c)
fn p135_admit_record(pub:int, prf:int, dep:int) -> int =
  (pub < 0 || pub > 1 || prf < 0 || prf > 1 || dep < 0 || dep > 1) ? 3 :
  (pub == 1 && prf == 1 && dep == 1) ? 0 : 3;

fn p135_retry_pull(total:int, imported:int) -> int =
  (total < 0 || total > 9 || imported < 0 || imported > 9 || imported > total) ? -1 :
  total - imported;

fn gs_p135_evolution_exchange() -> int =
  let c0 = p135_admit_record(1, 1, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p135_admit_record(0, 1, 1) == 3 && p135_admit_record(1, 0, 1) == 3 ? 1 : 0) in
  let c2 = c1 + (p135_admit_record(1, 1, 0) == 3 ? 1 : 0) in
  let c3 = c2 + (p135_retry_pull(5, 2) == 3 && p135_retry_pull(3, 4) == -1 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
