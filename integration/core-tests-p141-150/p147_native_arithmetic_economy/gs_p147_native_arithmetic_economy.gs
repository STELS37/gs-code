// Pure-GS contract for p147_native_arithmetic_economy (replaces gs_p147_native_arithmetic_economy.c)
// returns: net utility >=0? or status codes: -1=err, -2=over_budget
fn p147_net_utility(ben:int, cost:int, bud:int) -> int =
  (cost < 0 || bud < 0) ? -1 :
  cost > bud ? -2 : ben - cost;

fn p147_selected(ben:int, cost:int, bud:int) -> int =
  let u = p147_net_utility(ben, cost, bud) in
  u == -1 ? 3 : u == -2 ? 0 : u > 0 ? 1 : 0;

fn gs_p147_native_arithmetic_economy() -> int =
  let c0 = p147_net_utility(100, 30, 50) == 70 && p147_selected(100, 30, 50) == 1 ? 1 : 0 in
  let c1 = c0 + (p147_net_utility(100, 60, 50) == -2 && p147_selected(100, 60, 50) == 0 ? 1 : 0) in
  let c2 = c1 + (p147_selected(20, 30, 50) == 0 && p147_selected(100, -1, 50) == 3 && p147_selected(100, 10, -5) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
