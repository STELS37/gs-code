// Pure-GS extraction: src/evolution.mjs:9346-9445 (tuple lookup & logical value byte accounting guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn can_serialize_tuple(limit: int) -> int =
  limit >= 2 ? 1 : 0;

fn find_tuple_active(budget: int) -> int =
  budget != 0 ? 1 : 0;

fn tuple_array_candidate(len: int, is_obj: int, is_frozen: int) -> int =
  (len == 1 && is_obj != 0 && is_frozen != 0) ? 1 : 0;

fn tuple_lookup_route(has_known: int, has_key: int, has_tuple: int) -> int =
  has_known != 0 ? 1 : (has_key == 0 ? 0 : (has_tuple != 0 ? 2 : 3));

fn bigint_value_bytes(hex_len: int) -> int =
  32 + ((hex_len + 1) / 2);

fn string_value_bytes(str_len: int) -> int =
  32 + 2 * str_len;

fn seq_header_bytes(arr_len: int) -> int =
  32 + 8 * arr_len;

fn add_within_limit(total: int, delta: int, limit: int) -> int =
  (total + delta) <= limit ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? can_serialize_tuple(a) :
  op == 1 ? find_tuple_active(a) :
  op == 2 ? tuple_array_candidate(a, b, c) :
  op == 3 ? tuple_lookup_route(a, b, c) :
  op == 4 ? bigint_value_bytes(a) :
  op == 5 ? string_value_bytes(a) :
  op == 6 ? seq_header_bytes(a) :
  op == 7 ? add_within_limit(a, b, c) :
  99;
