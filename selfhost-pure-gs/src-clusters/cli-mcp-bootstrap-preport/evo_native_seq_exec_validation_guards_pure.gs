fn lineage_prune_target(limit: int, bytes: int) -> int =
  limit >= (bytes + 128) ? (limit - bytes - 128) : 0;

fn seq_req_mode_ok(has_init: int, has_base: int, has_deltas: int, has_reqs: int, reqs_len: int) -> int =
  (has_init != has_base && has_deltas == 1 && has_reqs == 1 && reqs_len > 0) ? 1 : 0;

fn seq_base_rev_ok(has_committed: int, rev_safe: int, base_rev: int, committed_rev: int) -> int =
  (has_committed == 1 && rev_safe == 1 && base_rev == committed_rev) ? 1 : 0;

fn seq_binding_ok(named: int, has_param: int, has_bindings: int, bindings_len: int) -> int =
  ((named == 1 && has_param == 0 && has_bindings == 1 && bindings_len > 0) ||
   (named == 0 && has_bindings == 0 && has_param == 1)) ? 1 : 0;

fn obs_workspace_bytes(budget: int) -> int =
  (budget / 64) < 32768 ? (budget / 64) : 32768;

fn obs_workspace_admit(bytes: int) -> int =
  bytes >= 1024 ? 1 : 0;

fn obs_validation_capacity(lease_bytes: int) -> int =
  lease_bytes / 256;

fn obs_field_fact_limit(lease_bytes: int) -> int =
  lease_bytes / 2;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32401 :
  op == 1 ? lineage_prune_target(a, b) :
  op == 2 ? seq_req_mode_ok(a, b, c, d, e) :
  op == 3 ? seq_base_rev_ok(a, b, c, d) :
  op == 4 ? seq_binding_ok(a, b, c, d) :
  op == 5 ? obs_workspace_bytes(a) :
  op == 6 ? obs_workspace_admit(a) :
  op == 7 ? obs_validation_capacity(a) :
  op == 8 ? obs_field_fact_limit(a) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
