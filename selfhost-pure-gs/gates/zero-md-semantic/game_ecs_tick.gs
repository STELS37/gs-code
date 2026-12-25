// Pillar 5 Zero-MD Self-Describing Program #2: Deterministic GameDev ECS Tick.
// Demonstrates Region-ABI Data-Oriented ECS + Machine + Topology + Gameplay Laws.

enum EntityState {
  Alive = 0,
  Stunned = 1,
  Dead = 2
};

record EntityTick {
  pos_x: int;
  vel_x: int;
  wall_x: int;
  state: int;
  atk_power: int;
  target_hp: int;
  out_pos_x: int;
  out_damage: int;
  out_target_hp: int;
};

machine CombatLifecycle {
  state Alive, Stunned, Dead;
  initial Alive;
  terminal Dead;
  transition Alive -> Stunned;
  transition Alive -> Dead;
  transition Stunned -> Alive;
  transition Stunned -> Dead;
};

topology GameLoop {
  node Physics   [effect(pure)];
  node Combat    [effect(pure)];
  node TickRoot  [effect(stdin, stdout)];
  edge TickRoot -> Physics;
  edge TickRoot -> Combat;
  forbid Physics -> Combat;
};

// Gameplay Law #1: Dead or stunned entities MUST deal zero damage
law dead_cannot_attack {
  binds: compute_damage;
  when: st == EntityState::Dead || st == EntityState::Stunned;
  must: result == 0;
  forbid: result > 0;
  witness: (EntityState::Dead, 50) => 0;
  witness: (EntityState::Stunned, 50) => 0;
  witness: (EntityState::Alive, 50) => 50;
};

// Gameplay Law #2: Entity position MUST NEVER tunnel past wall_x
law no_wall_tunneling {
  binds: step_physics;
  when: pos_x <= wall_x;
  must: result <= wall_x;
  forbid: result > wall_x;
  witness: (10, 5, 100) => 15;
  witness: (95, 20, 100) => 100;
  witness: (100, 10, 100) => 100;
};

node(Physics)
effect(pure)
fn step_physics(pos_x: int, vel_x: int, wall_x: int) -> int =
  let raw_x = pos_x + vel_x in
  raw_x > wall_x ? wall_x : (raw_x < 0 ? 0 : raw_x);

node(Combat)
effect(pure)
fn compute_damage(st: int, atk_power: int) -> int =
  match (st) {
    EntityState::Alive => (atk_power > 0 ? atk_power : 0),
    EntityState::Stunned => 0,
    EntityState::Dead => 0
  };

node(TickRoot)
effect(stdin, stdout)
fn ecs_tick(e: ints) -> ints =
  let px = EntityTick::get_pos_x(e) in
  let vx = EntityTick::get_vel_x(e) in
  let wx = EntityTick::get_wall_x(e) in
  let st = EntityTick::get_state(e) in
  let atk = EntityTick::get_atk_power(e) in
  let thp = EntityTick::get_target_hp(e) in
  let nx = step_physics(px, vx, wx) in
  let dmg = compute_damage(st, atk) in
  let nhp = thp - dmg in
  let clamped_hp = nhp < 0 ? 0 : nhp in
  let e1 = EntityTick::set_out_pos_x(e, nx) in
  let e2 = EntityTick::set_out_damage(e1, dmg) in
  EntityTick::set_out_target_hp(e2, clamped_hp);
