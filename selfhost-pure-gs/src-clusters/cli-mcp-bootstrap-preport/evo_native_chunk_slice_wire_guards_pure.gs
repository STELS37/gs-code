fn slice_chunk_span(i: int, prev_end: int, end: int, keys_len: int, start: int) -> int =
  (end <= (i != 0 ? prev_end : 0)) ? 0 :
  (((keys_len < (end - (i != 0 ? prev_end : 0)) ? keys_len : (end - (i != 0 ? prev_end : 0)))
    > (start > (i != 0 ? prev_end : 0) ? (start - (i != 0 ? prev_end : 0)) : 0))
    ? ((keys_len < (end - (i != 0 ? prev_end : 0)) ? keys_len : (end - (i != 0 ? prev_end : 0)))
       - (start > (i != 0 ? prev_end : 0) ? (start - (i != 0 ? prev_end : 0)) : 0))
    : 0);

fn locate_pos(has_chunk: int, i: int, prev_end: int, local: int) -> int =
  has_chunk == 0 ? 0 : (((i != 0 ? prev_end : 0) + local) + 1);

fn observe_occ(has_entry: int, i: int, prev_raw_end: int, local_first: int, count: int) -> int =
  has_entry == 0 ? 0 : ((((i != 0 ? prev_raw_end : 0) + local_first) * 1000) + count + 1);

fn order_kind(asc: int, desc: int) -> int =
  asc != 0 ? 1 : (desc != 0 ? 2 : 0);

fn order_combine(a_len: int, a_ord: int, b_len: int, b_ord: int, a_last: int, b_first: int) -> int =
  ((a_len == 1 || a_ord == 1) && (b_len == 1 || b_ord == 1) && a_last < b_first) ? 1 :
  (((a_len == 1 || a_ord == 2) && (b_len == 1 || b_ord == 2) && a_last > b_first) ? 2 : 0);

fn indexed_frozen_mode(is_frozen: int, has_prev: int) -> int =
  is_frozen == 0 ? 0 : (has_prev != 0 ? 2 : 1);

fn wire_prim_ok(type_kind: int, is_dec: int, is_bool: int, is_str: int, is_arr: int) -> int =
  type_kind == 0 ? (is_dec != 0 ? 1 : 0) :
  (type_kind == 1 ? (is_bool != 0 ? 1 : 0) :
  (type_kind == 2 ? (is_str != 0 ? 1 : 0) :
  (type_kind == 3 ? (is_arr != 0 ? 1 : 0) : 0)));

fn codec_mode(is_ints: int, has_elem_type: int, typed: int) -> int =
  is_ints != 0 ? 3 : (has_elem_type == 0 ? 0 : (typed != 0 ? 2 : 1));

fn array_base_bytes(start: int, end: int) -> int =
  end > start ? (2 + (end - start - 1)) : 2;

fn evo_chunk_slice_wire(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? slice_chunk_span(a, b, c, d, e) :
  (op == 1 ? locate_pos(a, b, c, d) :
  (op == 2 ? observe_occ(a, b, c, d, e) :
  (op == 3 ? order_kind(a, b) :
  (op == 4 ? order_combine(a, b, c, d, e, f) :
  (op == 5 ? indexed_frozen_mode(a, b) :
  (op == 6 ? wire_prim_ok(a, b, c, d, e) :
  (op == 7 ? codec_mode(a, b, c) :
  array_base_bytes(a, b)))))))));
