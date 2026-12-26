fn shared_verified_byte_index(shared_size: int, ordinal: int) -> int =
  (shared_size + ordinal) / 8;

fn copy_hashes_target_ok(is_buf: int, target_len: int, shared_size: int, local_size: int, key_size: int) -> int =
  (is_buf == 1 && target_len == (shared_size + local_size) * key_size) ? 1 : 0;

fn append_recovered_len_ok(is_buf: int, bytes_len: int, key_size: int) -> int =
  (is_buf == 1 && key_size > 0 && (bytes_len % key_size) == 0) ? 1 : 0;

fn establish_ordinal_route(is_nat: int, ordinal: int, shared_size: int, local_size: int) -> int =
  (is_nat != 1 || ordinal >= (shared_size + local_size)) ? 0 :
  ordinal < shared_size ? 1 : 2;

fn sorted_source_stable_ok(cur_size: int, tail: int, same_prefix: int, cur_shared_size: int, base: int) -> int =
  (cur_size == tail && same_prefix == 1 && cur_shared_size == base) ? 1 : 0;

fn sorted_merge_step(has_a: int, has_b: int, cmp_code: int) -> int =
  (has_a == 0 && has_b == 0) ? 0 :
  (has_a == 1 && (has_b == 0 || cmp_code == 0)) ? 1 :
  (has_a == 1 && has_b == 1 && cmp_code == 1) ? 3 : 2;

fn sorted_local_range_ok(hi: int, lo: int) -> int =
  (hi == 0 && lo <= 4294967295) ? 1 : 0;

fn location_allocated_bytes(key_bytes: int, slot_bytes: int, local_verif_bytes: int, scratch_bytes: int, file_alloc_bytes: int) -> int =
  key_bytes + slot_bytes + local_verif_bytes + scratch_bytes + file_alloc_bytes;

fn cli_native_shared_location_merge_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? shared_verified_byte_index(a, b) :
  op == 2 ? copy_hashes_target_ok(a, b, c, d, e) :
  op == 3 ? append_recovered_len_ok(a, b, c) :
  op == 4 ? establish_ordinal_route(a, b, c, d) :
  op == 5 ? sorted_source_stable_ok(a, b, c, d, e) :
  op == 6 ? sorted_merge_step(a, b, c) :
  op == 7 ? sorted_local_range_ok(a, b) :
  op == 8 ? location_allocated_bytes(a, b, c, d, e) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  cli_native_shared_location_merge_dispatch(op, a, b, c, d, e, f, g);
