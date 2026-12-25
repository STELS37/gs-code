// Pure-GS zero-libc port of src/mcp-stdio.mjs dispatch, JSON-RPC 2.0 classification,
// and tensor budget violation checks (W48 monolith cutover).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: self-test suite (0=PASS, 1..20=fail code)
//   mode=1: choose_dispatch_strategy(strategy_in, workers, avail_par, max_width, invocations, instructions, comp_slots, wave_slots)
//           strategy_in: 0=auto, 1=serial, 2=waves, 3=components; workers: 0=auto, >=1 explicit
//           returns: 1=serial, 2=waves, 3=components, -1=invalid strategy, -2=invalid workers, -3=invalid dims
//   mode=2: choose_dispatch_workers(strategy_in, workers, avail_par, max_width, invocations, instructions, comp_count, wave_slots)
//   mode=3: jsonrpc_classify(jsonrpc_ok, has_id, is_notif, method_id, tool_found, schema_ok, handler_ok)
//           returns: -32600 Invalid Request, -32601 Method/Tool not found, 0 notification, 1 ping, 2 init, 3 list, 4 call ok, 5 call isError
//   mode=4: tensor_budget_mask(nonfinite_mismatch, max_abs, lim_max_abs, rmse, lim_rmse, l2, lim_l2)
//           returns: 0=OK, bit0=nonfinite, bit1=maxAbs, bit2=rmse, bit3=l2

fn min2(x:int, y:int) -> int = x <= y ? x : y;

fn disp_limit(workers:int, avail_par:int, max_width:int) -> int =
  min2(min2(workers == 0 ? avail_par : workers, avail_par), max_width);

fn choose_dispatch_strategy(strategy_in:int, workers:int, avail_par:int, max_width:int, invocations:int, instructions:int, comp_slots:int, wave_slots:int) -> int =
  workers < 0 ? -2 :
  ((strategy_in < 0 || strategy_in > 3) ? -1 :
  ((avail_par < 1 || max_width < 1 || invocations < 0 || instructions < 0 || comp_slots < 0 || wave_slots < 0) ? -3 :
  let lim = disp_limit(workers, avail_par, max_width),
      work = invocations * instructions in
  ((strategy_in == 1 || lim == 1 || (strategy_in == 0 && workers == 0 && work < 50000 * lim)) ? 1 :
  (strategy_in == 0 ? (comp_slots <= wave_slots ? 3 : 2) : strategy_in))));

fn choose_dispatch_workers(strategy_in:int, workers:int, avail_par:int, max_width:int, invocations:int, instructions:int, comp_count:int, wave_slots:int) -> int =
  workers < 0 ? -2 :
  ((strategy_in < 0 || strategy_in > 3) ? -1 :
  ((avail_par < 1 || max_width < 1 || invocations < 0 || instructions < 0 || comp_count < 0 || wave_slots < 0) ? -3 :
  let lim = disp_limit(workers, avail_par, max_width),
      work = invocations * instructions in
  ((strategy_in == 1 || lim == 1 || (strategy_in == 0 && workers == 0 && work < 50000 * lim)) ? 1 :
  ((strategy_in == 3 || (strategy_in == 0 && comp_count <= wave_slots)) ? min2(lim, comp_count) : lim))));

fn jsonrpc_classify(jsonrpc_ok:int, has_id:int, is_notif:int, method_id:int, tool_found:int, schema_ok:int, handler_ok:int) -> int =
  jsonrpc_ok == 0 ? -32600 :
  ((is_notif != 0 || has_id == 0) ? 0 :
  (method_id == 1 ? 1 :
  (method_id == 2 ? 2 :
  (method_id == 3 ? 3 :
  (method_id == 4 ? (tool_found == 0 ? -32601 : ((schema_ok == 0 || handler_ok == 0) ? 5 : 4)) :
  -32601)))));

fn tensor_budget_mask(nonfinite_mismatch:int, max_abs:int, lim_max_abs:int, rmse:int, lim_rmse:int, l2:int, lim_l2:int) -> int =
  (nonfinite_mismatch != 0 ? 1 : 0) +
  (max_abs > lim_max_abs ? 2 : 0) +
  (rmse > lim_rmse ? 4 : 0) +
  (l2 > lim_l2 ? 8 : 0);

fn selftest() -> int =
  choose_dispatch_strategy(0, 0, 8, 8, 10, 1000, 2, 3) != 1 ? 1 :
  (choose_dispatch_strategy(0, 0, 4, 4, 1000, 1000, 5, 8) != 3 ? 2 :
  (choose_dispatch_strategy(0, 0, 4, 4, 1000, 1000, 9, 8) != 2 ? 3 :
  (choose_dispatch_strategy(1, 4, 4, 4, 1000, 1000, 5, 8) != 1 ? 4 :
  (choose_dispatch_strategy(2, 4, 4, 4, 1000, 1000, 5, 8) != 2 ? 5 :
  (choose_dispatch_strategy(3, 4, 4, 4, 1000, 1000, 5, 8) != 3 ? 6 :
  (choose_dispatch_strategy(4, 0, 4, 4, 10, 10, 1, 1) != -1 ? 7 :
  (choose_dispatch_strategy(0, -1, 4, 4, 10, 10, 1, 1) != -2 ? 8 :
  (choose_dispatch_strategy(0, 0, 0, 4, 10, 10, 1, 1) != -3 ? 9 :
  (choose_dispatch_workers(0, 0, 8, 4, 1000, 1000, 2, 5) != 2 ? 10 :
  (choose_dispatch_workers(2, 6, 8, 4, 1000, 1000, 2, 5) != 4 ? 11 :
  (jsonrpc_classify(0, 1, 0, 1, 1, 1, 1) != -32600 ? 12 :
  (jsonrpc_classify(1, 0, 0, 1, 1, 1, 1) != 0 ? 13 :
  (jsonrpc_classify(1, 1, 1, 2, 1, 1, 1) != 0 ? 14 :
  (jsonrpc_classify(1, 1, 0, 1, 0, 0, 0) != 1 ? 15 :
  (jsonrpc_classify(1, 1, 0, 2, 0, 0, 0) != 2 ? 16 :
  (jsonrpc_classify(1, 1, 0, 3, 0, 0, 0) != 3 ? 17 :
  (jsonrpc_classify(1, 1, 0, 4, 0, 1, 1) != -32601 ? 18 :
  (jsonrpc_classify(1, 1, 0, 4, 1, 0, 1) != 5 ? 19 :
  (jsonrpc_classify(1, 1, 0, 4, 1, 1, 1) != 4 ? 20 :
  (tensor_budget_mask(0, 10, 10, 5, 10, 2, 10) != 0 ? 21 :
  (tensor_budget_mask(1, 11, 10, 5, 10, 12, 10) != 11 ? 22 : 0)))))))))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? choose_dispatch_strategy(a, b, c, d, e, f, g, g) :
  (mode == 2 ? choose_dispatch_workers(a, b, c, d, e, f, g, g) :
  (mode == 3 ? jsonrpc_classify(a, b, c, d, e, f, g) :
  (mode == 4 ? tensor_budget_mask(a, b, c, d, e, f, g) : -99))));
