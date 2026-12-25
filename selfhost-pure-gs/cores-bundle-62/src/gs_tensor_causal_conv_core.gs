fn dims_valid(channels:int, taps:int, dilation:int) -> int =
  (channels > 0 && taps > 0 && dilation > 0) ? 1 : 0;

fn history_rows(taps:int, dilation:int) -> int =
  (taps - 1) * dilation;

fn weight_count(taps:int, channels:int) -> int =
  taps * channels;

fn state_bytes(taps:int, dilation:int, channels:int) -> int =
  history_rows(taps, dilation) * channels * 4;

fn revision_ok(has_expected:int, expected:int, current:int) -> int =
  (has_expected == 0 || expected == current) ? 1 : 0;

fn retained_rows(m:int, hist_rows:int) -> int =
  m < hist_rows ? m : hist_rows;

fn new_history_bytes(m:int, hist_rows:int, channels:int) -> int =
  retained_rows(m, hist_rows) * channels * 4;

fn step_products(m:int, taps:int, channels:int) -> int =
  m * taps * channels;

fn tap_source_index(i:int, taps:int, t:int, dilation:int, hist_rows:int) -> int =
  let off = (taps - 1 - t) * dilation in
  i >= off ? (1000000 + (i - off)) : (hist_rows + i - off);

fn shared_savings(logical_bytes:int, state_b:int) -> int =
  logical_bytes - state_b;

fn borrow_allowed(is_f32:int, own:int, is_sab:int) -> int =
  (is_f32 == 1 && own == 0 && is_sab == 0) ? 1 : 0;

fn equal_header(same_len:int, same_ch:int, same_taps:int, same_dil:int, same_hist:int, same_w:int) -> int =
  (same_len == 1 && same_ch == 1 && same_taps == 1 && same_dil == 1 && same_hist == 1 && same_w == 1) ? 1 : 0;

fn dispatch(op:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int) -> int =
  op == 1 ? dims_valid(s1, s2, s3) :
  op == 2 ? history_rows(s1, s2) :
  op == 3 ? weight_count(s1, s2) :
  op == 4 ? state_bytes(s1, s2, s3) :
  op == 5 ? revision_ok(s1, s2, s3) :
  op == 6 ? retained_rows(s1, s2) :
  op == 7 ? new_history_bytes(s1, s2, s3) :
  op == 8 ? step_products(s1, s2, s3) :
  op == 9 ? tap_source_index(s1, s2, s3, s4, s5) :
  op == 10 ? shared_savings(s1, s2) :
  op == 11 ? borrow_allowed(s1, s2, s3) :
  op == 12 ? equal_header(s1, s2, s3, s4, s5, s6) :
  (0 - 99);
