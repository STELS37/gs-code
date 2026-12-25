// Pure-GS deterministic core for integration/native-app/chromium.mjs
// Batch 50 (legacy-convergence/b50)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn is_deadline_expired(now_ms:int, start_ms:int, timeout_ms:int) -> int =
  (timeout_ms >= 0 && now_ms >= start_ms + timeout_ms) ? 1 : 0;

fn default_until_timeout_ms() -> int = 12000;

fn default_cdp_timeout_ms() -> int = 10000;

fn default_poll_delay_ms() -> int = 50;

fn close_signal_stage(is_running:int, ws_open:int, elapsed_ms:int) -> int =
  is_running == 0 ? 0 :
  (ws_open != 0 && elapsed_ms < 2000) ? 1 :
  elapsed_ms < 4000 ? 2 :
  3;

fn is_valid_port(port:int) -> int =
  (port >= 1 && port <= 65535) ? 1 : 0;

fn needs_no_sandbox(uid:int) -> int =
  uid == 0 ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5003 :
  s0 == 1 ? is_deadline_expired(s1, s2, s3) :
  s0 == 2 ? default_until_timeout_ms() :
  s0 == 3 ? default_cdp_timeout_ms() :
  s0 == 4 ? default_poll_delay_ms() :
  s0 == 5 ? close_signal_stage(s1, s2, s3) :
  s0 == 6 ? is_valid_port(s1) :
  s0 == 7 ? needs_no_sandbox(s1) :
  0 - 1;
