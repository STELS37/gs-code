// Pure-GS extraction: src/cli.mjs:18426-18525 (tree receipt & openNativeCheckpointQuery guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn tree_apply_resp_mode(is_applied: int, resp_code: int) -> int =
  is_applied == 0 ? 0 :
  (resp_code == 4 ? 1 :
  (resp_code == 0 ? 2 : 3));

fn tree_field_delta_kind(has_patch: int, has_seq: int) -> int =
  has_patch != 0 ? 2 : (has_seq != 0 ? 1 : 0);

fn ckpt_schema_ok(model_match: int, names_len: int, fields_size: int, any_missing: int, any_bad_type: int) -> int =
  (model_match != 0 && names_len == fields_size && any_missing == 0 && any_bad_type == 0) ? 1 : 0;

fn ckpt_field_storage_mode(has_paged: int, is_ints: int) -> int =
  has_paged == 0 ? 0 : (is_ints != 0 ? 1 : 2);

fn ckpt_current_ok(inv_checked: int, names_len: int, gen: int, all_contig: int, gen_is_file: int, next_enoent: int) -> int =
  (inv_checked == 0 && (names_len != gen + 1 || all_contig == 0)) ? 0 :
  ((gen_is_file != 0 && next_enoent != 0) ? 1 : 0);

fn ckpt_demand_contract_ok(model_match: int, views_len_match: int, views_all_match: int) -> int =
  (model_match != 0 && views_len_match != 0 && views_all_match != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? tree_apply_resp_mode(a, b) :
  op == 1 ? tree_field_delta_kind(a, b) :
  op == 2 ? ckpt_schema_ok(a, b, c, d, e) :
  op == 3 ? ckpt_field_storage_mode(a, b) :
  op == 4 ? ckpt_current_ok(a, b, c, d, e, f) :
  op == 5 ? ckpt_demand_contract_ok(a, b, c) : 0;
