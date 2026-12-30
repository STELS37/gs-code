// Standalone code gate for GS-NATIVE-SOURCE-PHYSICAL-LINE-ENTRYPOINT-EXACTNESS.
// Verifies 1-based physical line boundary: 16384 exact PASS (1), 16385 fail-closed (-106), invalid bounds (0).

/// Returns the enforced maximum 1-based physical source line for an entrypoint declaration (16384).
fn sibg_line_limit() -> int = 16384;

/// Computes fail-closed entrypoint status given buffer length n, offset pos, 1-based physical line, and prior status.
fn sibg_gate_status(n:int, pos:int, phys_line:int, status:int) -> int =
  status != 1 ? 0 :
  n <= 0 || pos < 0 || pos >= n ? 0 :
  phys_line > sibg_line_limit() ? -106 : 1;

/// Evaluates one of 7 boundary cases (0..6), returning 1 on exact match with contract.
fn sibg_check_case(acc:int, idx:int, dummy:int) -> int =
  let ok =
    idx == 0 ? (sibg_gate_status(16384, 0, 1, 1) == 1 ? 1 : 0) :
    idx == 1 ? (sibg_gate_status(16384, 16383, 16384, 1) == 1 ? 1 : 0) :
    idx == 2 ? (sibg_gate_status(16385, 16384, 16385, 1) == -106 ? 1 : 0) :
    idx == 3 ? (sibg_gate_status(20000, 19999, 20000, 1) == -106 ? 1 : 0) :
    idx == 4 ? (sibg_gate_status(16384, 16384, 16384, 1) == 0 ? 1 : 0) :
    idx == 5 ? (sibg_gate_status(0, 0, 1, 1) == 0 ? 1 : 0) :
    (sibg_gate_status(16384, 100, 100, 0) == 0 ? 1 : 0) in
  acc + ok;

/// Entry point: verify 7/7 physical-line entrypoint exactness boundary cases pass fail-closed contract.
effect(exit_group)
fn main(argc_dummy:int) -> int =
  sys_exit(iterate(sibg_check_case, 7, 0, 0) == 7 ? 0 : 2);
