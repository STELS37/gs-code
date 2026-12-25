// Pure-GS contract for p166_test_runner (replaces gs_p166_test_runner.c)
// path_kind: 1=integration/vscode*, 2=test/*, 3=other
fn p166_selected(path_kind:int) -> bool = path_kind == 2;

// opt_kind: 1=--test-concurrency=1, 2=--test-reporter=tap, other=invalid
fn p166_opt_valid(opt_kind:int) -> bool = opt_kind == 1 || opt_kind == 2;

fn gs_p166_test_runner() -> int =
  let c0 = !p166_selected(1) ? 1 : 0 in
  let c1 = c0 + (p166_selected(2) ? 1 : 0) in
  let c2 = c1 + (!p166_selected(3) ? 1 : 0) in
  let c3 = c2 + (p166_opt_valid(1) && p166_opt_valid(2) && !p166_opt_valid(0) && !p166_opt_valid(3) ? 1 : 0) in
  c3 == 4 ? 0 : 3;
