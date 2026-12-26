// Pure-GS extraction: src/evolution.mjs:7346-7445 (permitGroup + exclusive + tryExclusive guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn permit_enabled(enabled: int, has_first: int, optional: int) -> int =
  enabled == 0 ? 1 : (has_first == 1 ? 2 : (optional == 1 ? 3 : 4));

fn claim_target(count: int, lane_slots: int) -> int =
  count < lane_slots ? count : lane_slots;

fn granted_effective(claims_len: int) -> int =
  claims_len == 0 ? 1 : claims_len;

fn excl_kind_valid(kind_id: int) -> int =
  (kind_id >= 1 && kind_id <= 6) ? 1 : 0;

fn try_excl_route(enabled: int, has_dom: int, rel_null: int) -> int =
  (enabled == 0 || has_dom == 0) ? 1 : (rel_null == 1 ? 0 : 2);

fn permit_ms_cost(elapsed_ms: int, claims_len: int) -> int =
  elapsed_ms * claims_len;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? permit_enabled(a, b, c) :
  op == 1 ? claim_target(a, b) :
  op == 2 ? granted_effective(a) :
  op == 3 ? excl_kind_valid(a) :
  op == 4 ? try_excl_route(a, b, c) :
  op == 5 ? permit_ms_cost(a, b) :
  99;
