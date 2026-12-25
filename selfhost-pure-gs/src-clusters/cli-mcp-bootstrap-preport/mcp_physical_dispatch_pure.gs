// Pure-GS zero-libc port of src/mcp-stdio.mjs chooseDispatch (W56).
// Mirrors lines 1988-2005 (worker clamping, serial threshold, components vs waves).
// Strategy codes: 0=auto, 1=serial, 2=waves, 3=components.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: limit_workers(workers_auto, req_workers, avail_par, max_width) -> clamped workers or -1
//   mode=2: est_work(invocations, instructions) -> invocations * instructions or -1
//   mode=3: force_serial(strategy_code, workers_auto, limit, work) -> 1 serial, 0 parallel, -1 invalid
//   mode=4: choose_strategy(strategy_code, workers_auto, limit, work, comp_slots, wave_slots) -> 1/2/3 or -1
//   mode=5: chosen_workers(chosen_strategy, lanes_len, limit) -> worker count or -1

fn min2(x:int, y:int) -> int = x <= y ? x : y;

fn limit_workers(workers_auto:int, req_workers:int, avail_par:int, max_width:int) -> int =
  (avail_par < 1 || max_width < 1 || (workers_auto == 0 && req_workers < 1)) ? -1 :
  min2(workers_auto != 0 ? avail_par : req_workers, min2(avail_par, max_width));

fn est_work(invocations:int, instructions:int) -> int =
  (invocations < 0 || instructions < 0) ? -1 : (invocations * instructions);

fn force_serial(strategy_code:int, workers_auto:int, limit:int, work:int) -> int =
  (strategy_code < 0 || strategy_code > 3 || limit < 1 || work < 0) ? -1 :
  ((strategy_code == 1 || limit == 1 || (strategy_code == 0 && workers_auto != 0 && work < 50000 * limit)) ? 1 : 0);

fn choose_strategy(strategy_code:int, workers_auto:int, limit:int, work:int, comp_slots:int, wave_slots:int) -> int =
  (strategy_code < 0 || strategy_code > 3 || limit < 1 || work < 0 || comp_slots < 0 || wave_slots < 0) ? -1 :
  (force_serial(strategy_code, workers_auto, limit, work) == 1 ? 1 :
  (strategy_code == 0 ? (comp_slots <= wave_slots ? 3 : 2) : strategy_code));

fn chosen_workers(chosen_strategy:int, lanes_len:int, limit:int) -> int =
  (limit < 1 || lanes_len < 0) ? -1 :
  (chosen_strategy == 1 ? 1 :
  (chosen_strategy == 3 ? lanes_len :
  (chosen_strategy == 2 ? limit : -1)));

fn selftest() -> int =
  limit_workers(1, 0, 8, 4) != 4 ? 1 :
  (limit_workers(0, 2, 8, 4) != 2 ? 2 :
  (limit_workers(0, 0, 8, 4) != -1 ? 3 :
  (est_work(100, 250) != 25000 ? 4 :
  (force_serial(0, 1, 4, 199999) != 1 ? 5 :
  (force_serial(0, 1, 4, 200000) != 0 ? 6 :
  (force_serial(0, 0, 4, 100) != 0 ? 7 :
  (force_serial(2, 1, 1, 999999) != 1 ? 8 :
  (choose_strategy(0, 1, 4, 300000, 5, 5) != 3 ? 9 :
  (choose_strategy(0, 1, 4, 300000, 6, 5) != 2 ? 10 :
  (chosen_workers(3, 3, 4) != 3 ? 11 :
  (chosen_workers(2, 3, 4) != 4 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? limit_workers(a, b, c, d) :
  (mode == 2 ? est_work(a, b) :
  (mode == 3 ? force_serial(a, b, c, d) :
  (mode == 4 ? choose_strategy(a, b, c, d, e, f) :
  (mode == 5 ? chosen_workers(a, b, c) : -99)))));
