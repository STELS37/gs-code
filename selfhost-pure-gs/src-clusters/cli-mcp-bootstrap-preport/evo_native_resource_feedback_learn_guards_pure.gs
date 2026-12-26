fn replay_trim_needed(shadow_bytes: int, budget: int) -> int =
  shadow_bytes > budget ? 1 : 0;

fn learn_eligible(scoped_inf: int, active_pins: int, other_bytes: int, replayable: int, bytes: int, meta_ok: int) -> int =
  (scoped_inf == 1 && active_pins == 0 && other_bytes == 0 && replayable == 1 && bytes > 0 && meta_ok == 1) ? 1 : 0;

fn feedback_should_activate(used: int, budget: int) -> int =
  used > budget ? 1 : 0;

fn window_next_index(win_idx: int, feedback_window: int) -> int =
  feedback_window > 0 ? ((win_idx + 1) % feedback_window) : 0;

fn feedback_epoch_check(epoch_samples: int) -> int =
  (epoch_samples >= 16 && (epoch_samples % 8) == 0) ? 1 : 0;

fn feedback_should_switch(alt_recent_ns: int, cur_recent_ns: int) -> int =
  (alt_recent_ns * 10 < cur_recent_ns * 9) ? 1 : 0;

fn meta_cap_exceeded(resident_len: int, feedback_entries: int) -> int =
  resident_len > feedback_entries ? 1 : 0;

fn trim_should_run(trimming: int, used: int, budget: int) -> int =
  (trimming == 0 && used > budget) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  op == 0 ? 31701 :
  op == 1 ? replay_trim_needed(a, b) :
  op == 2 ? learn_eligible(a, b, c, d, e, f) :
  op == 3 ? feedback_should_activate(a, b) :
  op == 4 ? window_next_index(a, b) :
  op == 5 ? feedback_epoch_check(a) :
  op == 6 ? feedback_should_switch(a, b) :
  op == 7 ? meta_cap_exceeded(a, b) :
  op == 8 ? trim_should_run(a, b, c) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f);
