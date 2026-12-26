// Pure-GS extraction: src/cli.mjs:18626-18725 (demand window & native app host guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn window_validate_ok(exact_ok: int, has_remote: int, not_seen: int, start_nat: int, count_pos: int) -> int =
  (exact_ok != 0 && has_remote != 0 && not_seen != 0 && start_nat != 0 && count_pos != 0) ? 1 : 0;

fn window_anchor_ok(has_anchor: int, exact_ok: int, valid_key: int, offset_nat: int, offset_lt_count: int) -> int =
  has_anchor == 0 ? 1 :
  ((exact_ok != 0 && valid_key != 0 && offset_nat != 0 && offset_lt_count != 0) ? 1 : 0);

fn window_slice_len(req_count: int, length: int, start: int) -> int =
  start >= length ? 0 :
  (req_count < (length - start) ? req_count : (length - start));

fn host_store_path_ok(is_str: int, not_memory: int) -> int =
  (is_str != 0 && not_memory != 0) ? 1 : 0;

fn host_backend_ok(has_backend: int, is_tree: int, has_startup_ckpt: int) -> int =
  ((has_backend == 0 || is_tree != 0) && has_startup_ckpt == 0) ? 1 : 0;

fn host_owner_status(is_acquired: int) -> int =
  is_acquired != 0 ? 1 : 0;

fn gen_genesis_ok(has_prior: int, matches: int) -> int =
  (has_prior == 0 || matches != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? window_validate_ok(a, b, c, d, e) :
  op == 1 ? window_anchor_ok(a, b, c, d, e) :
  op == 2 ? window_slice_len(a, b, c) :
  op == 3 ? host_store_path_ok(a, b) :
  op == 4 ? host_backend_ok(a, b, c) :
  op == 5 ? host_owner_status(a) :
  op == 6 ? gen_genesis_ok(a, b) : 0;
