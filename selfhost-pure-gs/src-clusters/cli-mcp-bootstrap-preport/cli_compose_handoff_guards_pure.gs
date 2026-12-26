// cli_compose_handoff_guards_pure.gs — src/cli.mjs:20726-20825
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: synth_result_route(status_code) -> 1=solution, 2=already_achieved, 3=synthesis_only
// mode 2: conflict_is_body_target(is_body, is_target) -> 1=ok, 0=return_conflicts
// mode 3: handoff_req_valid(is_array, len, ids_ok, preview_bool, synth_bool) -> 1=valid, 0=throw
// mode 4: compose_gate_route(forgotten, blocked, pending, preview_only, lifecycle_req) -> 1..5
// mode 5: retry_err_route(is_stale_rev) -> 1=continue, 0=rethrow
// mode 6: redundancy_valid(invalid_len) -> 1=ok, 0=unproven
fn cli_synth_route(status_code: int) -> int =
  status_code == 1 ? 1
  : status_code == 2 ? 2
  : 3;

fn cli_conflict_ok(is_body: int, is_target: int) -> int =
  is_body != 0 && is_target != 0 ? 1 : 0;

fn cli_handoff_req_valid(is_arr: int, n: int, ids_ok: int, prev_b: int, synth_b: int) -> int =
  is_arr != 0 && n > 0 && ids_ok != 0 && prev_b != 0 && synth_b != 0 ? 1 : 0;

fn cli_compose_gate(forgotten: int, blocked: int, pending: int, prev_only: int, life_req: int) -> int =
  forgotten > 0 ? 1
  : blocked > 0 ? 2
  : (pending == 0 && prev_only == 0) ? (life_req != 0 ? 3 : 4)
  : 5;

fn cli_retry_err(is_stale: int) -> int =
  is_stale != 0 ? 1 : 0;

fn cli_redundancy_ok(invalid_len: int) -> int =
  invalid_len == 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_synth_route(a)
  : mode == 2 ? cli_conflict_ok(a, b)
  : mode == 3 ? cli_handoff_req_valid(a, b, c, d, e)
  : mode == 4 ? cli_compose_gate(a, b, c, d, e)
  : mode == 5 ? cli_retry_err(a)
  : mode == 6 ? cli_redundancy_ok(a)
  : 0;
