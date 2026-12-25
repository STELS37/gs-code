// Pure-GS zero-libc port of src/cli.mjs agent-index readSource/find/trace guards (W86).
// Mirrors lines 13257-13335. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: readsource_range_ok(text_len, start, has_end, end_val, max_chars) -> 1 valid, 0 invalid
//   mode=2: readsource_stop_pos(start, req_end, max_chars, is_surrogate_split) -> stop offset
//   mode=3: find_match_kind_ok(match_kind) -> 1 valid (0=exact, 1=prefix, 2=contains), 0 invalid
//   mode=4: find_pos_ok(has_pos, has_file) -> 1 valid, 0 invalid
//   mode=5: trace_dir_ok(dir_kind) -> 1 valid (0=forward, 1=backward), 0 invalid
//   mode=6: has_next_start(stop_pos, req_end) -> 1 more, 0 done

fn readsource_range_ok(text_len:int, start:int, has_end:int, end_val:int, max_chars:int) -> int =
  (start < 0 || start > text_len || max_chars < 1 || max_chars > 16000) ? 0 :
  (has_end == 0 ? 1 :
  ((end_val >= start && end_val <= text_len) ? 1 : 0));

fn readsource_stop_adjust(start:int, req_end:int, raw_stop:int, is_surrogate_split:int) -> int =
  (raw_stop < req_end && raw_stop > start && is_surrogate_split != 0) ?
    (raw_stop - start == 1 ? raw_stop + 1 : raw_stop - 1) :
    raw_stop;

fn readsource_stop_pos(start:int, req_end:int, max_chars:int, is_surrogate_split:int) -> int =
  readsource_stop_adjust(start, req_end, req_end < start + max_chars ? req_end : start + max_chars, is_surrogate_split);

fn find_match_kind_ok(match_kind:int) -> int =
  (match_kind >= 0 && match_kind <= 2) ? 1 : 0;

fn find_pos_ok(has_pos:int, has_file:int) -> int =
  (has_pos == 0 || has_file != 0) ? 1 : 0;

fn trace_dir_ok(dir_kind:int) -> int =
  (dir_kind == 0 || dir_kind == 1) ? 1 : 0;

fn has_next_start(stop_pos:int, req_end:int) -> int =
  stop_pos < req_end ? 1 : 0;

fn selftest() -> int =
  readsource_range_ok(100, 0, 0, 0, 4000) != 1 ? 1 :
  (readsource_range_ok(100, 101, 0, 0, 4000) != 0 ? 2 :
  (readsource_range_ok(100, 20, 1, 10, 4000) != 0 ? 3 :
  (readsource_range_ok(100, 20, 1, 50, 16001) != 0 ? 4 :
  (readsource_range_ok(100, 20, 1, 50, 4000) != 1 ? 5 :
  (readsource_stop_pos(0, 100, 20, 0) != 20 ? 6 :
  (readsource_stop_pos(0, 100, 20, 1) != 19 ? 7 :
  (readsource_stop_pos(0, 100, 1, 1) != 2 ? 8 :
  (readsource_stop_pos(80, 100, 50, 1) != 100 ? 9 :
  (find_match_kind_ok(0) != 1 ? 10 :
  (find_match_kind_ok(3) != 0 ? 11 :
  (find_pos_ok(1, 0) != 0 ? 12 :
  (find_pos_ok(1, 1) != 1 ? 13 :
  (trace_dir_ok(2) != 0 ? 14 :
  (has_next_start(19, 100) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? readsource_range_ok(a, b, c, d, e) :
  (mode == 2 ? readsource_stop_pos(a, b, c, d) :
  (mode == 3 ? find_match_kind_ok(a) :
  (mode == 4 ? find_pos_ok(a, b) :
  (mode == 5 ? trace_dir_ok(a) :
  (mode == 6 ? has_next_start(a, b) : -99))))));
