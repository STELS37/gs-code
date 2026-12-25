// Pure-GS contract for p155_test_coverage (replaces gs_p155_test_coverage.c)
fn p155_bind_decl(snap_ok:int, hash_ok:int, file_code:int, line:int) -> int =
  (snap_ok != 1 || hash_ok != 1 || line <= 0) ? 3 :
  (file_code == 1 && line == 2) ? 0 :
  (file_code == 2 && line == 5) ? 0 : 3;

fn gs_p155_test_coverage() -> int =
  let c0 = p155_bind_decl(1, 1, 1, 2) == 0 && p155_bind_decl(1, 1, 2, 5) == 0 ? 1 : 0 in
  let c1 = c0 + (p155_bind_decl(0, 1, 1, 2) == 3 && p155_bind_decl(1, 0, 1, 2) == 3 ? 1 : 0) in
  let c2 = c1 + (p155_bind_decl(1, 1, 1, 0) == 3 && p155_bind_decl(1, 1, 3, 2) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
