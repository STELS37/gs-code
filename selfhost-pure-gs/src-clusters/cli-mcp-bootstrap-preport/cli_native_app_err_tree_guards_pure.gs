// Pure-GS extraction: src/cli.mjs:18326-18425 (classifyNativeApplicationError & createNativeTreeApplicationState guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn app_err_http_status(err_kind: int, req_code: int) -> int =
  err_kind == 0 ? 403 :
  (err_kind == 1 ? (req_code == 0 ? 409 : (req_code == 1 ? 413 : 400)) :
  (err_kind == 2 ? 409 :
  (err_kind == 3 ? 400 : 500)));

fn app_invoke_receipt_kind(is_preview: int, status_ok: int, has_proj: int, is_applied: int, resp_code: int) -> int =
  (is_preview != 0 && status_ok != 0 && has_proj != 0) ? 1 :
  ((is_preview != 0 || is_applied == 0) ? 0 :
  (resp_code == 4 ? 2 :
  (resp_code != 0 ? 3 : 4)));

fn tree_sync_rebuild(has_head: int, hash_changed: int) -> int =
  (has_head == 0 || hash_changed != 0) ? 1 : 0;

fn tree_demand_stale(pinned: int, rev_match: int, hash_match: int) -> int =
  (pinned != 0 && (rev_match == 0 || hash_match == 0)) ? 1 : 0;

fn tree_view_delta_kind(equal: int, has_patch: int, has_seq: int) -> int =
  equal != 0 ? 0 :
  (has_patch != 0 ? 1 :
  (has_seq != 0 ? 2 : 3));

fn tree_preview_path(status_ok: int, is_pres: int) -> int =
  status_ok == 0 ? 0 : (is_pres != 0 ? 1 : 2);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? app_err_http_status(a, b) :
  op == 1 ? app_invoke_receipt_kind(a, b, c, d, e) :
  op == 2 ? tree_sync_rebuild(a, b) :
  op == 3 ? tree_demand_stale(a, b, c) :
  op == 4 ? tree_view_delta_kind(a, b, c) :
  op == 5 ? tree_preview_path(a, b) : 0;
