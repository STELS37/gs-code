// Pure-GS extraction: src/cli.mjs:17526-17625 (buildPresentation tail, refresh, createNativeTerminalSession)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn node_hidden(has_when: int, val_truthy: int) -> int =
  (has_when != 0 && val_truthy == 0) ? 1 : 0;

fn refresh_sparse(pres_demand: int, demand_is_full: int) -> int =
  (pres_demand != 0 && demand_is_full == 0) ? 1 : 0;

fn refresh_rebuild(contract_hash_eq: int, remote_demand: int, sparse: int) -> int =
  (contract_hash_eq == 0 || remote_demand != sparse) ? 1 : 0;

fn refresh_hash_ok(model_hash_eq: int, contract_hash_eq: int) -> int =
  (model_hash_eq != 0 && contract_hash_eq != 0) ? 1 : 0;

fn refresh_apply_mode(rebuild: int, sparse: int) -> int =
  rebuild != 0 ? 2 :
  sparse != 0 ? 1 : 0;

fn terminal_visit_skip(has_when: int, val_truthy: int) -> int =
  (has_when != 0 && val_truthy == 0) ? 1 : 0;

fn terminal_node_kind(kind_code: int) -> int =
  kind_code == 1 ? 1 :
  (kind_code == 2 || kind_code == 3 || kind_code == 4) ? 2 :
  kind_code == 5 ? 3 : 0;

fn affine_kind_polygon(has_transform: int, has_matrix: int, is_line: int) -> int =
  (has_transform != 0 && has_matrix == 0 && is_line == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? node_hidden(a, b) :
  op == 1 ? refresh_sparse(a, b) :
  op == 2 ? refresh_rebuild(a, b, c) :
  op == 3 ? refresh_hash_ok(a, b) :
  op == 4 ? refresh_apply_mode(a, b) :
  op == 5 ? terminal_visit_skip(a, b) :
  op == 6 ? terminal_node_kind(a) :
  op == 7 ? affine_kind_polygon(a, b, c) : 0;
