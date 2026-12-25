// Pillar 5 Zero-MD GameDev ECS Reference Gate
// Contract:
//   system MoveStep reads(Transform, Velocity) writes(Transform) forbids(Inventory)
//   law no_wall_tunneling: abs(new_x - old_x) <= max_step && new_x <= wall_x
//   law gold_conservation: player_gold + shop_gold == total_gold
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   old_x, vx, wall_x, max_step, touched_inventory, player_gold, shop_gold, total_gold
// Return codes:
//   0 = PASS
//   1 = VIOLATION capability:forbids(Inventory)
//   2 = VIOLATION law:no_wall_tunneling
//   3 = VIOLATION law:gold_conservation

fn ecs_abs(x:int) -> int = x < 0 ? (0 - x) : x;

fn ecs_next_x(old_x:int, vx:int, wall_x:int, max_step:int) -> int
  = let raw = old_x + vx in
    let clamped_step = ecs_abs(vx) > max_step ? (vx > 0 ? old_x + max_step : old_x - max_step) : raw in
    clamped_step > wall_x ? wall_x : clamped_step;

fn ecs_tick_eval(
  old_x:int,
  vx:int,
  wall_x:int,
  max_step:int,
  touched_inventory:int,
  player_gold:int,
  shop_gold:int,
  total_gold:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 3
  = (touched_inventory != 0) ? 1 :
    (let new_x = ecs_next_x(old_x, vx, wall_x, max_step) in
    ((ecs_abs(new_x - old_x) > max_step || new_x > wall_x) ? 2 :
    ((player_gold + shop_gold != total_gold) ? 3 : 0)));
