fn is_valid_page_count(words:int, pages:int) -> int =
  words == 0 ? (pages == 1 ? 1 : 0) :
  (pages >= 1 && (pages * 16384) >= words && ((pages - 1) * 16384) < words) ? 1 : 0;

fn is_reusable_small_arena(pages:int, has_small:int) -> int =
  (pages == 1 && has_small != 0) ? 1 : 0;

fn should_cache_small_arena(pages:int) -> int =
  pages == 1 ? 1 : 0;

fn compute_base_offset(atom_count:int) -> int =
  4 + 2 * atom_count;

fn compute_total_length(atom_count:int, row_count:int) -> int =
  compute_base_offset(atom_count) + 2 * row_count;

fn is_within_buffer_extent(length:int) -> int =
  length <= 1073741823 ? 1 : 0;

fn compute_encoded_byte_size(row_count:int) -> int =
  row_count * 8;

fn compute_row_pair_offset(base:int, row_idx:int, is_label:int) -> int =
  base + 2 * row_idx + (is_label != 0 ? 1 : 0);

fn is_receipt_ok(receipt:int) -> int =
  receipt == 1 ? 1 : 0;

fn classify_status_word(receipt:int, s0:int) -> int =
  receipt != 1 ? 1 :
  s0 == 1 ? 2 :
  s0 != 0 ? 3 : 0;

fn is_order_sensitive(s0:int, s1:int) -> int =
  (s0 == 0 && s1 != 0) ? 1 : 0;

fn is_entry_selectable(selected:int, already_has_key:int) -> int =
  (selected != 0 && already_has_key == 0) ? 1 : 0;

fn is_explicit_selection(selected:int, explicit_len:int) -> int =
  (selected != 0 && selected <= explicit_len) ? 1 : 0;

fn compute_forward_table_slot(key_id:int) -> int =
  2 + key_id;

fn compute_selected_row_idx(selected:int) -> int =
  selected > 0 ? (selected - 1) : (0 - 1);

fn can_reuse_canonical_dict(receipt:int, s0:int, s1:int) -> int =
  (receipt == 1 && s0 == 0 && s1 == 0) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? is_valid_page_count(s1, s2) :
  s0 == 1 ? is_reusable_small_arena(s1, s2) :
  s0 == 2 ? should_cache_small_arena(s1) :
  s0 == 3 ? compute_base_offset(s1) :
  s0 == 4 ? compute_total_length(s1, s2) :
  s0 == 5 ? is_within_buffer_extent(s1) :
  s0 == 6 ? compute_encoded_byte_size(s1) :
  s0 == 7 ? compute_row_pair_offset(s1, s2, s3) :
  s0 == 8 ? is_receipt_ok(s1) :
  s0 == 9 ? classify_status_word(s1, s2) :
  s0 == 10 ? is_order_sensitive(s1, s2) :
  s0 == 11 ? is_entry_selectable(s1, s2) :
  s0 == 12 ? is_explicit_selection(s1, s2) :
  s0 == 13 ? compute_forward_table_slot(s1) :
  s0 == 14 ? compute_selected_row_idx(s1) :
  s0 == 15 ? can_reuse_canonical_dict(s1, s2, s3) :
  0 - 1;
