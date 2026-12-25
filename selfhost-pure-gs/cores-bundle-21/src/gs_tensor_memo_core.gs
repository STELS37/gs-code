// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-tensor-memo.mjs (19,378 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: check_memo_config(policy_id) -> 1 if 0(eager) or 1(adaptive) else 0
//   mode 1: eager_entry_bytes(key_len) -> 128 + 2 * key_len
//   mode 2: insert_fits(closed, size, max_bytes, max_entries) -> 1=fits, 0=skip
//   mode 3: publish_admit(closed, has_payload, rec_bytes, val_bytes, max_bytes) -> 1=ok, 0=reject
//   mode 4: sketch_should_alloc(has_sketch, sketch_cap, cur_bytes, max_bytes) -> 1=alloc, 0=no
//   mode 5: sketch_should_age(obs, sketch_len) -> 1 if obs + 1 >= sketch_len * 4 else 0
//   mode 6: sketch_freq_inc(cur_freq) -> min(15, cur_freq + 1)
//   mode 7: adaptive_metadata_bytes(key_len, ev_cnt, origin_len) -> 192 + 2*key_len + 16*ev_cnt + 2*origin_len
//   mode 8: adaptive_admit_compute(compute_ns, min_cost_ns) -> 1 if compute_ns > min_cost_ns else 0
//   mode 9: victim_loop_continue(cur_bytes, req_bytes, freed, max_bytes, rec_cnt, popped_cnt, max_entries) -> 1=continue, 0=stop

fn check_memo_config(policy_id: int) -> int =
  (policy_id <= 1) ? 1 : 0;

fn eager_entry_bytes(key_len: int) -> int =
  128 + (2 * key_len);

fn insert_fits(closed: int, size: int, max_bytes: int, max_entries: int) -> int =
  (closed != 0) ? 0 :
  (max_entries == 0) ? 0 :
  (size <= max_bytes) ? 1 : 0;

fn publish_admit(closed: int, has_payload: int, rec_bytes: int, val_bytes: int, max_bytes: int) -> int =
  (closed != 0) ? 0 :
  (has_payload != 0) ? 0 :
  ((rec_bytes + val_bytes) <= max_bytes) ? 1 : 0;

fn sketch_should_alloc(has_sketch: int, sketch_cap: int, cur_bytes: int, max_bytes: int) -> int =
  (has_sketch != 0) ? 0 :
  (sketch_cap < 16) ? 0 :
  ((cur_bytes + sketch_cap) <= max_bytes) ? 1 : 0;

fn sketch_should_age(obs: int, sketch_len: int) -> int =
  ((obs + 1) >= (sketch_len * 4)) ? 1 : 0;

fn sketch_freq_inc(cur_freq: int) -> int =
  (cur_freq < 15) ? (cur_freq + 1) : 15;

fn adaptive_metadata_bytes(key_len: int, ev_cnt: int, origin_len: int) -> int =
  192 + (2 * key_len) + (16 * ev_cnt) + (2 * origin_len);

fn adaptive_admit_compute(compute_ns: int, min_cost_ns: int) -> int =
  (compute_ns > min_cost_ns) ? 1 : 0;

fn victim_loop_continue(cur_bytes: int, req_bytes: int, freed: int, max_bytes: int, rec_cnt: int, popped_cnt: int, max_entries: int) -> int =
  ((cur_bytes + req_bytes) > (max_bytes + freed)) ? 1 :
  (rec_cnt >= (max_entries + popped_cnt)) ? 1 : 0;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? check_memo_config(s1) :
  (mode == 1) ? eager_entry_bytes(s1) :
  (mode == 2) ? insert_fits(s1, s2, s3, s4) :
  (mode == 3) ? publish_admit(s1, s2, s3, s4, s5) :
  (mode == 4) ? sketch_should_alloc(s1, s2, s3, s4) :
  (mode == 5) ? sketch_should_age(s1, s2) :
  (mode == 6) ? sketch_freq_inc(s1) :
  (mode == 7) ? adaptive_metadata_bytes(s1, s2, s3) :
  (mode == 8) ? adaptive_admit_compute(s1, s2) :
  (mode == 9) ? victim_loop_continue(s1, s2, s3, s4, s5, s6, s7) : (0 - 1);
