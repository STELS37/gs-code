fn is_valid_size(n:int) -> int =
  n >= 0 ? 1 : 0;

fn validate_prefetch_budget(bytes:int, depth:int, reqs:int) -> int =
  (bytes >= 0 && depth >= 0 && reqs >= 0) ? 1 : 0;

fn validate_pipeline_config(bytes:int, depth:int, reqs:int, layer_count:int, has_prefetch:int, has_check:int) -> int =
  (validate_prefetch_budget(bytes, depth, reqs) != 0 && layer_count >= 0 && has_prefetch != 0 && has_check != 0) ? 1 : 0;

fn is_valid_ordered_stage(stage_i:int, expected_idx:int, layer_count:int) -> int =
  (stage_i == expected_idx && stage_i < layer_count) ? 1 : 0;

fn should_prefetch(prefetch_bytes:int, prefetch_reqs:int) -> int =
  (prefetch_bytes != 0 && prefetch_reqs != 0) ? 1 : 0;

fn prefetch_window_end(stage_i:int, depth:int, layer_count:int) -> int =
  let cand = stage_i + 1 + depth in
  cand < layer_count ? cand : layer_count;

fn prefetch_window_len(stage_i:int, depth:int, layer_count:int) -> int =
  let end = prefetch_window_end(stage_i, depth, layer_count) in
  let start = stage_i + 1 in
  end > start ? (end - start) : 0;

fn update_peak_lookahead(current_peak:int, stage_j:int, stage_i:int) -> int =
  let dist = stage_j > stage_i ? (stage_j - stage_i) : 0 in
  dist > current_peak ? dist : current_peak;

fn is_stage_complete(index:int, layer_count:int) -> int =
  index == layer_count ? 1 : 0;

fn should_track_batch(already_pending:int, requested_reads:int) -> int =
  (already_pending == 0 && requested_reads != 0) ? 1 : 0;

fn should_close_batch_immediately(already_pending:int, requested_reads:int) -> int =
  (already_pending == 0 && requested_reads == 0) ? 1 : 0;

fn should_push_admission(requested_reads:int, has_admitted:int) -> int =
  (requested_reads != 0 && has_admitted != 0) ? 1 : 0;

fn default_prefetch_bytes() -> int =
  33554432;

fn default_prefetch_depth() -> int =
  1;

fn default_prefetch_requests() -> int =
  32;

fn classify_pipeline_step(stage_i:int, expected_idx:int, layer_count:int, has_pending:int, prefetch_bytes:int, prefetch_reqs:int) -> int =
  is_valid_ordered_stage(stage_i, expected_idx, layer_count) == 0 ? 0 :
  let pf = should_prefetch(prefetch_bytes, prefetch_reqs) in
  (has_pending != 0 && pf != 0) ? 1 :
  has_pending != 0 ? 2 :
  pf != 0 ? 3 : 4;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? is_valid_size(s1) :
  s0 == 1 ? validate_prefetch_budget(s1, s2, s3) :
  s0 == 2 ? validate_pipeline_config(s1, s2, s3, s4, s5, s6) :
  s0 == 3 ? is_valid_ordered_stage(s1, s2, s3) :
  s0 == 4 ? should_prefetch(s1, s2) :
  s0 == 5 ? prefetch_window_end(s1, s2, s3) :
  s0 == 6 ? prefetch_window_len(s1, s2, s3) :
  s0 == 7 ? update_peak_lookahead(s1, s2, s3) :
  s0 == 8 ? is_stage_complete(s1, s2) :
  s0 == 9 ? should_track_batch(s1, s2) :
  s0 == 10 ? should_close_batch_immediately(s1, s2) :
  s0 == 11 ? should_push_admission(s1, s2) :
  s0 == 12 ? default_prefetch_bytes() :
  s0 == 13 ? default_prefetch_depth() :
  s0 == 14 ? default_prefetch_requests() :
  s0 == 15 ? classify_pipeline_step(s1, s2, s3, s4, s5, s6) :
  0 - 1;
