// Pure-GS extraction: src/cli.mjs:16426-16525 (generateResidentTypeScriptBridge guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn resident_receipt_ok(has_receipt: int, is_verified: int, has_resident: int) -> int =
  (has_receipt == 1 && is_verified == 1 && has_resident == 1) ? 1 : 0;

fn safe_int_guard_needed(js_number: int, is_int: int) -> int =
  (js_number == 1 && is_int == 1) ? 1 : 0;

fn encode_bucket(slot_type: int) -> int =
  slot_type == 1 ? 1 : (slot_type == 2 ? 2 : 0);

fn decode_mode(result_type: int, result_js_number: int) -> int =
  result_type == 1 ? 1 : (result_type == 2 ? 2 : (result_js_number == 1 ? 3 : 4));

fn all_list_sep(has_items: int) -> int =
  has_items == 1 ? 1 : 0;

fn records_mode(has_input_params: int, has_flat_params: int) -> int =
  (has_input_params == 1 && has_flat_params == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? resident_receipt_ok(a, b, c) :
  op == 1 ? safe_int_guard_needed(a, b) :
  op == 2 ? encode_bucket(a) :
  op == 3 ? decode_mode(a, b) :
  op == 4 ? all_list_sep(a) :
  op == 5 ? records_mode(a, b) :
  99;
