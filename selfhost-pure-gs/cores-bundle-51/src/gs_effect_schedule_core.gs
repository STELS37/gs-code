// Pure-GS ordered resource effect scheduling, hazard & authority core
// Extracted from gs-code/src/native-effect-schedule.mjs (7,504 B, 143 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar

fn max2(a: int, b: int) -> int =
  (a >= b) ? a : b;

fn authority_action_allowed(requested: int, reads_ok: int, writes_ok: int) -> int =
  (requested != 0 && reads_ok != 0 && writes_ok != 0) ? 1 : 0;

fn authority_full_read(read_size: int, universe_size: int) -> int =
  (read_size == universe_size) ? 1 : 0;

fn authority_grant_valid(is_obj: int, not_arr: int, keys_ok: int, res_ok: int, acts_ok: int, uniq_res: int, uniq_acts: int) -> int =
  (is_obj != 0 && not_arr != 0 && keys_ok != 0 && res_ok != 0 && acts_ok != 0 && uniq_res != 0 && uniq_acts != 0) ? 1 : 0;

fn wave_id_valid(id: int, effects_len: int, already_assigned: int) -> int =
  (id >= 1 && id <= effects_len && already_assigned == 0) ? 1 : 0;

fn read_hazard_ok(has_frontier: int, last_write: int, wave: int) -> int =
  (has_frontier == 0 || last_write < wave) ? 1 : 0;

fn write_hazard_ok(has_frontier: int, last_write: int, last_read: int, wave: int) -> int =
  (has_frontier == 0 || (last_write < wave && last_read < wave)) ? 1 : 0;

fn next_read_wave(has_writer: int, last_writer: int) -> int =
  (has_writer == 0) ? 0 : (last_writer + 1);

fn next_write_wave(has_writer: int, last_writer: int, has_reader: int, last_reader: int) -> int =
  max2((has_writer == 0) ? 0 : (last_writer + 1), (has_reader == 0) ? 0 : (last_reader + 1));

fn frontier_update(old_val: int, wave: int) -> int =
  max2(old_val, wave);

fn component_id_valid(id: int, prev_id: int, effects_len: int, already_owned: int) -> int =
  (id > prev_id && id <= effects_len && already_owned == 0) ? 1 : 0;

fn component_owner_ok(is_written: int, has_res_owner: int, res_owner: int, cur_owner: int) -> int =
  (is_written == 0 || has_res_owner == 0 || res_owner == cur_owner) ? 1 : 0;

fn union_size_pick_a(size_a: int, size_b: int) -> int =
  (size_a >= size_b) ? 1 : 0;

fn union_new_size(same_root: int, size_a: int, size_b: int) -> int =
  (same_root != 0) ? size_a : (size_a + size_b);

fn max_width4(w0: int, w1: int, w2: int, w3: int) -> int =
  max2(max2(w0, w1), max2(w2, w3));

fn wave_check_gate(inv_ok: int, no_empty: int, all_assigned: int, read_ok: int, write_ok: int) -> int =
  (inv_ok != 0 && no_empty != 0 && all_assigned != 0 && read_ok != 0 && write_ok != 0) ? 1 : 0;

fn es_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? 149 :
  ((op == 1) ? authority_action_allowed(s1, s2, s3) :
  ((op == 2) ? authority_full_read(s1, s2) :
  ((op == 3) ? authority_grant_valid(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 4) ? wave_id_valid(s1, s2, s3) :
  ((op == 5) ? read_hazard_ok(s1, s2, s3) :
  ((op == 6) ? write_hazard_ok(s1, s2, s3, s4) :
  next_read_wave(s1, s2)))))));

fn es_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 8) ? next_write_wave(s1, s2, s3, s4) :
  ((op == 9) ? frontier_update(s1, s2) :
  ((op == 10) ? component_id_valid(s1, s2, s3, s4) :
  ((op == 11) ? component_owner_ok(s1, s2, s3, s4) :
  ((op == 12) ? union_size_pick_a(s1, s2) :
  ((op == 13) ? union_new_size(s1, s2, s3) :
  ((op == 14) ? max_width4(s1, s2, s3, s4) :
  ((op == 15) ? wave_check_gate(s1, s2, s3, s4, s5) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? es_lo(op, s1, s2, s3, s4, s5, s6, s7) : es_hi(op, s1, s2, s3, s4, s5, s6, s7);
