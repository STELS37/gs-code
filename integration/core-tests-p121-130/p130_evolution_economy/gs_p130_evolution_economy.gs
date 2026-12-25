// Pure-GS contract for p130_evolution_economy (replaces gs_p130_evolution_economy.c)
// mode: 1=first, 2=reuse, 3=fresh
fn p130_observe(mode:int, wall_ns:int, ev_bytes:int) -> int =
  (mode < 1 || mode > 3 || wall_ns <= 0 || ev_bytes <= 0) ? 3 : 0;

// kind: 0=timing(excluded->0), 1=proposal|2=experiment|3=evidence(included->1), else 3
fn p130_bundle_check(kind:int) -> int =
  kind == 0 ? 0 :
  (kind == 1 || kind == 2 || kind == 3) ? 1 : 3;

fn gs_p130_evolution_economy() -> int =
  let c0 = p130_observe(1, 1000, 128) == 0 && p130_observe(2, 500, 64) == 0 && p130_observe(3, 900, 256) == 0 ? 1 : 0 in
  let c1 = c0 + (p130_observe(0, 1000, 128) == 3 && p130_observe(1, 0, 128) == 3 && p130_observe(1, 1000, -1) == 3 ? 1 : 0) in
  let c2 = c1 + (p130_bundle_check(0) == 0 && p130_bundle_check(1) == 1 && p130_bundle_check(2) == 1 && p130_bundle_check(3) == 1 && p130_bundle_check(9) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
