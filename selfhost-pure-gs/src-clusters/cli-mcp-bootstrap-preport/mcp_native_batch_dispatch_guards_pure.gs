// Pure-GS zero-libc port of src/mcp-stdio.mjs chooseDispatch & runNativePhysicalBatchNative guards (W75).
// Mirrors lines 1988-2058.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: workers_valid(is_auto, is_safe_int, workers) -> 1 valid, 0 invalid
//   mode=2: strategy_valid(strategy_code) -> 1 valid (0..3), 0 invalid
//   mode=3: use_serial_dispatch(strategy_code, limit, is_auto_workers, work) -> 1 serial, 0 parallel
//   mode=4: lane_count(limit, num_components) -> min(limit, num_components)
//   mode=5: chosen_strategy(strategy_code, comp_slots, wave_slots) -> 2 waves, 3 components
//   mode=6: native_runner_allowed(is_linux_x64, target_ok, has_observable) -> 0 ok, 1 host, 2 target, 3 obs

fn workers_valid(is_auto:int, is_safe_int:int, workers:int) -> int =
  is_auto != 0 ? 1 : ((is_safe_int != 0 && workers >= 1) ? 1 : 0);

fn strategy_valid(strategy_code:int) -> int =
  (strategy_code >= 0 && strategy_code <= 3) ? 1 : 0;

fn use_serial_dispatch(strategy_code:int, limit:int, is_auto_workers:int, work:int) -> int =
  (strategy_code == 1 || limit <= 1 || (strategy_code == 0 && is_auto_workers != 0 && work < 50000 * limit)) ? 1 : 0;

fn lane_count(limit:int, num_components:int) -> int =
  (limit <= 0 || num_components <= 0) ? 0 : (limit < num_components ? limit : num_components);

fn chosen_strategy(strategy_code:int, comp_slots:int, wave_slots:int) -> int =
  strategy_code == 0 ? (comp_slots <= wave_slots ? 3 : 2) : strategy_code;

fn native_runner_allowed(is_linux_x64:int, target_ok:int, has_observable:int) -> int =
  is_linux_x64 == 0 ? 1 :
  (target_ok == 0 ? 2 :
  (has_observable != 0 ? 3 : 0));

fn selftest() -> int =
  workers_valid(1, 0, 0) != 1 ? 1 :
  (workers_valid(0, 1, 4) != 1 ? 2 :
  (workers_valid(0, 1, 0) != 0 ? 3 :
  (strategy_valid(0) != 1 ? 4 :
  (strategy_valid(3) != 1 ? 5 :
  (strategy_valid(4) != 0 ? 6 :
  (use_serial_dispatch(1, 4, 0, 999999) != 1 ? 7 :
  (use_serial_dispatch(0, 4, 1, 100000) != 1 ? 8 :
  (use_serial_dispatch(0, 4, 1, 200000) != 0 ? 9 :
  (lane_count(4, 2) != 2 ? 10 :
  (chosen_strategy(0, 3, 5) != 3 ? 11 :
  (chosen_strategy(0, 6, 5) != 2 ? 12 :
  (native_runner_allowed(0, 1, 0) != 1 ? 13 :
  (native_runner_allowed(1, 1, 1) != 3 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? workers_valid(a, b, c) :
  (mode == 2 ? strategy_valid(a) :
  (mode == 3 ? use_serial_dispatch(a, b, c, d) :
  (mode == 4 ? lane_count(a, b) :
  (mode == 5 ? chosen_strategy(a, b, c) :
  (mode == 6 ? native_runner_allowed(a, b, c) : -99))))));
