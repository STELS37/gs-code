// Pure-GS contract for p153_native_timezone_evidence (replaces gs_p153_native_timezone_evidence.c)
fn p153_emit_evidence(corpus_zones:int, oracle_ok:int) -> int =
  corpus_zones <= 0 ? 3 : oracle_ok != 1 ? 3 : 0;

fn gs_p153_native_timezone_evidence() -> int =
  let c0 = p153_emit_evidence(5, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p153_emit_evidence(0, 1) == 3 && p153_emit_evidence(-1, 1) == 3 ? 1 : 0) in
  let c2 = c1 + (p153_emit_evidence(5, 0) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
