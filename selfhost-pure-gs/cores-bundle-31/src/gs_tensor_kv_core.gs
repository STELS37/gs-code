// Pure-GS resident branchable KV cache geometry, paging & admission core
// Extracted from gs-code/src/native-tensor-kv.mjs (14,152 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: kv_config_valid(kv_heads, key_width, value_width, page_tokens)
//   1: kv_bytes_per_token(kv_heads, key_width, value_width)
//   2: kv_page_bytes(kv_heads, key_width, value_width, page_tokens)
//   3: kv_logical_bytes(length, kv_heads, key_width, value_width)
//   4: kv_reserved_bytes(pages, kv_heads, key_width, value_width, page_tokens)
//   5: kv_key_offset(head, page_tokens, slot, key_width)
//   6: kv_val_offset(head, page_tokens, slot, value_width)
//   7: kv_take_tokens(page_tokens, slot, remaining)
//   8: kv_truncate_valid(cur_len, new_len, has_exp_rev, exp_rev, cur_rev)
//   9: kv_states_geom_eq(kvh_a, kw_a, vw_a, len_a, kvh_b, kw_b, vw_b, len_b)
//  10: kv_prefix_copy_bytes(slot, kv_heads, key_width, value_width)
//  11: kv_defaults(which)

fn kv_min2(a: int, b: int) -> int = (a <= b) ? a : b;

fn kv_config_valid(kvh: int, kw: int, vw: int, pt: int) -> int =
  (kvh > 0) ? ((kw > 0) ? ((vw > 0) ? ((pt > 0) ? 1 : 0) : 0) : 0) : 0;

fn kv_bytes_per_token(kvh: int, kw: int, vw: int) -> int =
  4 * kvh * (kw + vw);

fn kv_page_bytes(kvh: int, kw: int, vw: int, pt: int) -> int =
  kv_bytes_per_token(kvh, kw, vw) * pt;

fn kv_logical_bytes(length: int, kvh: int, kw: int, vw: int) -> int =
  length * kv_bytes_per_token(kvh, kw, vw);

fn kv_reserved_bytes(pages: int, kvh: int, kw: int, vw: int, pt: int) -> int =
  pages * kv_page_bytes(kvh, kw, vw, pt);

fn kv_slot_offset(head: int, pt: int, slot: int, width: int) -> int =
  (head * pt + slot) * width;

fn kv_take_tokens(pt: int, slot: int, rem: int) -> int =
  (slot >= pt) ? 0 : kv_min2(pt - slot, rem);

fn kv_truncate_valid(cur_len: int, new_len: int, has_exp: int, exp_rev: int, cur_rev: int) -> int =
  (new_len >= 0) ?
    ((new_len <= cur_len) ?
      ((has_exp == 0) ? 1 : ((exp_rev == cur_rev) ? 1 : 0)) : 0) : 0;

fn kv_states_geom_eq(kvh_a: int, kw_a: int, vw_a: int, len_a: int, kvh_b: int, kw_b: int, vw_b: int, len_b: int) -> int =
  (kvh_a == kvh_b) ?
    ((kw_a == kw_b) ?
      ((vw_a == vw_b) ? ((len_a == len_b) ? 1 : 0) : 0) : 0) : 0;

fn kv_prefix_copy_bytes(slot: int, kvh: int, kw: int, vw: int) -> int =
  slot * kv_bytes_per_token(kvh, kw, vw);

fn kv_defaults(which: int) -> int =
  (which == 0) ? 64 : ((which == 1) ? 4 : ((which == 2) ? 0 : -1));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? kv_config_valid(s1, s2, s3, s4) :
  ((op == 1) ? kv_bytes_per_token(s1, s2, s3) :
  ((op == 2) ? kv_page_bytes(s1, s2, s3, s4) :
  ((op == 3) ? kv_logical_bytes(s1, s2, s3, s4) :
  ((op == 4) ? kv_reserved_bytes(s1, s2, s3, s4, s5) :
  ((op == 5) ? kv_slot_offset(s1, s2, s3, s4) :
  ((op == 6) ? kv_slot_offset(s1, s2, s3, s4) :
  ((op == 7) ? kv_take_tokens(s1, s2, s3) :
  ((op == 8) ? kv_truncate_valid(s1, s2, s3, s4, s5) :
  ((op == 9) ? kv_states_geom_eq(s1, s2, s3, s4, s5, s6, s7, 0) :
  ((op == 10) ? kv_prefix_copy_bytes(s1, s2, s3, s4) :
  ((op == 11) ? kv_defaults(s1) : -1)))))))))));
