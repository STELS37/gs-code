fn storage_const(sel:int) -> int =
  (sel == 0) ? 4 :
  (sel == 1) ? 8 :
  (sel == 2) ? 1073741808 :
  (sel == 3) ? 64 :
  (sel == 4) ? 65536 :
  (sel == 5) ? 4294967295 : (0 - 1);

fn compute_required_words(high:int, records:int, free_rec:int) -> int =
  let deficit = (records > free_rec) ? (records - free_rec) : 0 in
  high + 4 * deficit;

fn is_capacity_exceeded(required:int) -> int =
  (required > 1073741808) ? 1 : 0;

fn needs_grow(has_words:int, required:int, cur_len:int) -> int =
  (has_words == 1 && required <= cur_len) ? 0 : 1;

fn compute_grow_size(required:int, cur_len:int) -> int =
  let dbl = cur_len * 2 in
  let m1 = (required > 64) ? required : 64 in
  let m2 = (dbl > m1) ? dbl : m1 in
  (m2 > 1073741808) ? 1073741808 : m2;

fn claim_alloc_kind(freelist_head:int) -> int =
  (freelist_head != 0) ? 1 : 0;

fn compute_next_high(freelist_head:int, high:int) -> int =
  (freelist_head != 0) ? high : (high + 4);

fn compute_next_free_claim(freelist_head:int, free_cnt:int) -> int =
  (freelist_head != 0 && free_cnt > 0) ? (free_cnt - 1) : free_cnt;

fn compute_next_free_recycle(free_cnt:int) -> int =
  free_cnt + 1;

fn can_admit_owner(count:int) -> int =
  (count > 0 && count < 4294967295) ? 1 : 0;

fn check_machine_ok(call_ret:int, err_word:int) -> int =
  (call_ret != 0 && err_word == 0) ? 1 : 0;

fn compute_initial_budget(child_cnt:int) -> int =
  let b = (child_cnt < 1) ? 1 : child_cnt in
  (b > 65536) ? 65536 : b;

fn compute_next_budget(budget:int) -> int =
  let d = budget * 2 in
  (d > 65536) ? 65536 : d;

fn needs_drain_loop(work_head:int, pending_head:int) -> int =
  (work_head != 0 || pending_head != 0) ? 1 : 0;

fn should_release_empty(live:int, has_words:int) -> int =
  (live == 0 && has_words == 1) ? 1 : 0;

fn compute_peak_bytes(peak_words:int) -> int =
  peak_words * 4;

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? storage_const(s1) :
  (s0 == 1) ? compute_required_words(s1, s2, s3) :
  (s0 == 2) ? is_capacity_exceeded(s1) :
  (s0 == 3) ? needs_grow(s1, s2, s3) :
  (s0 == 4) ? compute_grow_size(s1, s2) :
  (s0 == 5) ? claim_alloc_kind(s1) :
  (s0 == 6) ? compute_next_high(s1, s2) :
  (s0 == 7) ? compute_next_free_claim(s1, s2) :
  (s0 == 8) ? compute_next_free_recycle(s1) :
  (s0 == 9) ? can_admit_owner(s1) :
  (s0 == 10) ? check_machine_ok(s1, s2) :
  (s0 == 11) ? compute_initial_budget(s1) :
  (s0 == 12) ? compute_next_budget(s1) :
  (s0 == 13) ? needs_drain_loop(s1, s2) :
  (s0 == 14) ? should_release_empty(s1, s2) :
  (s0 == 15) ? compute_peak_bytes(s1) : (0 - 1);
