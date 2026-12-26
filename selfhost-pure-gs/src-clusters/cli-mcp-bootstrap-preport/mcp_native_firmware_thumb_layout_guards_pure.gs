fn receipt_matches_decoder(sb_eq: int, sr_eq: int, sw_eq: int, ins_eq: int) -> int =
  (sb_eq == 1 && sr_eq == 1 && sw_eq == 1 && ins_eq == 1) ? 1 : 0;

fn fw_results_bytes(inv_count: int, test_exit: int) -> int =
  (inv_count * 4) + (test_exit != 0 ? 8 : 0);

fn fw_results_no_overlap_stack(result_base: int, results_bytes: int, test_exit: int, stack_top: int, stack_bytes: int) -> int =
  (result_base + results_bytes + (test_exit != 0 ? 8 : 0)) <= (stack_top - stack_bytes) ? 1 : 0;

fn fw_pc_at(vector_bytes: int, half_len: int) -> int =
  vector_bytes + (half_len * 2);

fn fw_thumb_load_enc(dst: int, base: int, offset: int) -> int =
  26624 + ((offset / 4) * 64) + (base * 8) + dst;

fn fw_thumb_store_enc(src: int, base: int, offset: int) -> int =
  24576 + ((offset / 4) * 64) + (base * 8) + src;

fn fw_should_reload_result(is_forwarded: int) -> int =
  is_forwarded == 0 ? 1 : 0;

fn fw_storage_is_private_stack(stack_bytes: int) -> int =
  stack_bytes > 0 ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? 32002 :
  op == 1 ? receipt_matches_decoder(a, b, c, d) :
  op == 2 ? fw_results_bytes(a, b) :
  op == 3 ? fw_results_no_overlap_stack(a, b, c, d, e) :
  op == 4 ? fw_pc_at(a, b) :
  op == 5 ? fw_thumb_load_enc(a, b, c) :
  op == 6 ? fw_thumb_store_enc(a, b, c) :
  op == 7 ? fw_should_reload_result(a) :
  op == 8 ? fw_storage_is_private_stack(a) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e);
