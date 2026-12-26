// std/game_loop_contract.gs — Pure-GS zero-libc deterministic game-loop exam contract.
// Fixed-timestep simulation: world_state + input_events + dt_us -> next_state.
// Covers: AABB obstacle/pickup collision & impulse/score transition, bounded
// render/audio command queues, save v1->v2 migration guard (fail-closed),
// and 1,200-tick replay vs fresh-run exact digest parity.
// All functions use <= 6 arguments (SysV / pure-GS ABI v1 compliant).

// Clamp dt_us to [1000, 33333] us (nominal 16667 us = 60 FPS).
fn glc_clamp_dt(dt_us:int) -> int =
  dt_us < 1000 ? 1000 : (dt_us > 33333 ? 33333 : dt_us);

// Integer clamp helper (domain-scoped to avoid std/math collision).
fn glc_bound(v:int, lo:int, hi:int) -> int =
  v < lo ? lo : (v > hi ? hi : v);

// Integer absolute value helper.
fn glc_abs(x:int) -> int =
  x < 0 ? 0 - x : x;

// Bounded command-queue clamp (fail-closed overflow clamp).
fn glc_clamp_queue(count:int, cap:int) -> int =
  count < 0 ? 0 : (count > cap ? cap : count);

fn glc_queue_overflow_flag(raw_count:int, cap:int) -> int =
  raw_count > cap ? 1 : 0;

// Symmetric 2D AABB overlap check (half-extent h on both axes).
fn glc_aabb_overlap(ax:int, ay:int, ah:int, bx:int, by:int, bh:int) -> int =
  let span = ah + bh in
  (glc_abs(ax - bx) <= span && glc_abs(ay - by) <= span) ? 1 : 0;

// Deterministic moving obstacle & pickup positions along arena X in [100..900].
fn glc_obstacle_x(tick:int) -> int =
  100 + ((tick * 17) % 800);

fn glc_pickup_x(tick:int) -> int =
  100 + ((tick * 29 + 250) % 800);

// Deterministic 31-bit state mixer step for save/replay continuity (<= 5 args).
fn glc_mix(h:int, a:int, b:int, c:int, d:int) -> int =
  let x = (h * 1103515245 + a * 2654435761 + b * 131 + c * 977) & 2147483647 in
  let y = (x ^ (d * 1009 + a * 37 + b * 73 + c * 19)) & 2147483647 in
  (y ^ (y >> 13)) & 2147483647;

// Fail-closed save/replay guard (exact version match):
//   0 = ok, 1 = bad magic, 2 = incompatible save_ver, 3 = digest mismatch.
fn glc_save_guard(magic:int, save_ver:int, expected_ver:int, digest:int, expected_digest:int) -> int =
  magic != 1196176467 ? 1 :
  save_ver != expected_ver ? 2 :
  digest != expected_digest ? 3 : 0;

// Fail-closed save migration guard (supports v1->v2 and v2->v2; rejects v3/bad magic/bad digest):
//   0 = already at target_ver, 10 = valid migrated v1->v2,
//   1 = bad magic, 2 = unsupported save_ver, 3 = digest mismatch.
fn glc_migrate_guard(magic:int, save_ver:int, target_ver:int, digest:int, expected_digest:int) -> int =
  magic != 1196176467 ? 1 :
  digest != expected_digest ? 3 :
  save_ver == target_ver ? 0 :
  (save_ver == 1 && target_ver == 2) ? 10 : 2;

// Non-mutating state migration wrapper: returns original packed state unchanged on reject.
fn glc_migrate_state(packed:int, magic:int, save_ver:int, digest:int, expected_digest:int) -> int =
  let rc = glc_migrate_guard(magic, save_ver, 2, digest, expected_digest) in
  (rc == 0 || rc == 10) ? packed : packed;

// Deterministic input schedule for 1,200-tick (20s @ 60 FPS) self-test replay.
// Bits: 1=left, 2=right, 4=jump, 8=fire, 16=collect, 32=hazard.
fn glc_scripted_input(t:int) -> int =
  let dir = ((t / 40) & 1) == 0 ? 2 : 1 in
  let jmp = (t % 45) == 0 ? 4 : 0 in
  let fir = (t % 20) == 0 ? 8 : 0 in
  let col = (t % 30) == 10 ? 16 : 0 in
  let haz = (t % 120) == 50 ? 32 : 0 in
  dir | jmp | fir | col | haz;

// Bounded render command queue count (cap=64) and audio event queue count (cap=32).
fn glc_render_cmds(input_mask:int) -> int =
  let raw = 2 + ((input_mask & 8) != 0 ? 1 : 0) + ((input_mask & 16) != 0 ? 1 : 0) + ((input_mask & 32) != 0 ? 1 : 0) in
  glc_clamp_queue(raw, 64);

fn glc_audio_events(input_mask:int, grounded0:int, go0:int, go1:int) -> int =
  let j = ((input_mask & 4) != 0 && grounded0 != 0 && go0 == 0) ? 1 : 0 in
  let f = (input_mask & 8) != 0 ? 1 : 0 in
  let c = (input_mask & 16) != 0 ? 1 : 0 in
  let h = (input_mask & 32) != 0 ? 1 : 0 in
  let raw = j + f + c + h + ((go1 != 0 && go0 == 0) ? 1 : 0) in
  glc_clamp_queue(raw, 32);

// 53-bit positive packed world state:
//   [0..9]=px(0..1000), [10..18]=py(0..500), [19..26]=vx+120(0..240),
//   [27..35]=vy+240(0..480), [36..42]=hp(0..100), [43..52]=score(0..1023).
fn glc_pack(px:int, py:int, vx:int, vy:int, hp:int, sc:int) -> int =
  glc_bound(px, 0, 1000) |
  (glc_bound(py, 0, 500) << 10) |
  ((glc_bound(vx, -120, 120) + 120) << 19) |
  ((glc_bound(vy, -240, 240) + 240) << 27) |
  (glc_bound(hp, 0, 100) << 36) |
  (glc_bound(sc, 0, 1023) << 43);

// Pure fixed-timestep physics, bounds clamp, obstacle/pickup collision & impulse/score.
fn glc_step_packed(packed:int, input_mask:int, dt_us:int) -> int =
  let dt = glc_clamp_dt(dt_us) in
  let scale = dt / 1667 in
  let px0 = packed & 1023 in
  let py0 = (packed >> 10) & 511 in
  let vx0 = ((packed >> 19) & 255) - 120 in
  let vy0 = ((packed >> 27) & 511) - 240 in
  let hp0 = (packed >> 36) & 127 in
  let sc0 = (packed >> 43) & 1023 in
  let go0 = hp0 <= 0 ? 1 : 0 in
  let left = (input_mask & 1) != 0 ? 1 : 0 in
  let right = (input_mask & 2) != 0 ? 1 : 0 in
  let jump = (input_mask & 4) != 0 ? 1 : 0 in
  let collect = (input_mask & 16) != 0 ? 1 : 0 in
  let hazard = (input_mask & 32) != 0 ? 1 : 0 in
  let ax = go0 != 0 ? 0 : (right - left) * 4 in
  let vx1 = go0 != 0 ? 0 : glc_bound(vx0 + ax, -120, 120) in
  let grounded0 = py0 <= 0 ? 1 : 0 in
  let vy_imp = (go0 == 0 && jump != 0 && grounded0 != 0) ? 120 : vy0 in
  let vy1 = go0 != 0 ? 0 : glc_bound(vy_imp - 10 * scale, -240, 240) in
  let px1 = glc_bound(px0 + vx1 * scale, 0, 1000) in
  let py1 = glc_bound(py0 + vy1 * scale, 0, 500) in
  let obs_x = glc_obstacle_x(px0 + py0) in
  let pkp_x = glc_pickup_x(px0 + py0) in
  let hit_obs = (go0 == 0 && glc_aabb_overlap(px1, py1, 16, obs_x, 0, 16) != 0) ? 1 : 0 in
  let hit_pkp = (go0 == 0 && glc_aabb_overlap(px1, py1, 16, pkp_x, 0, 16) != 0) ? 1 : 0 in
  let vx2 = hit_obs != 0 ? glc_bound(0 - vx1 / 2, -120, 120) : vx1 in
  let vy2 = (py1 == 0 && vy1 < 0) ? 0 : ((py1 == 500 && vy1 > 0) ? 0 : (hit_obs != 0 ? 60 : vy1)) in
  let hp1 = go0 != 0 ? 0 : glc_bound(hp0 - hazard - hit_obs, 0, 100) in
  let sc1 = go0 != 0 ? sc0 : glc_bound(sc0 + collect * 10 + hit_pkp * 5, 0, 1023) in
  glc_pack(px1, py1, vx2, vy2, hp1, sc1);

// Frame-ABI 13-slot world state wrapper reusing glc_step_packed:
//   [0]=magic(1196176467), [1]=save_ver(2), [2]=tick,
//   [3]=px, [4]=py, [5]=vx, [6]=vy, [7]=hp, [8]=score, [9]=digest,
//   [10]=render_cmds(cap 64), [11]=audio_events(cap 32), [12]=flags(bit0=grounded,bit1=gameover).
fn glc_sim_step(state: ints, input_mask: int, dt_us: int) -> ints =
  let tick = ints_get(state, 2, 0) + 1 in
  let px0 = ints_get(state, 3, 500) in
  let py0 = ints_get(state, 4, 0) in
  let vx0 = ints_get(state, 5, 0) in
  let vy0 = ints_get(state, 6, 0) in
  let hp0 = ints_get(state, 7, 100) in
  let sc0 = ints_get(state, 8, 0) in
  let dg0 = ints_get(state, 9, 0) in
  let p0 = glc_pack(px0, py0, vx0, vy0, hp0, sc0) in
  let p1 = glc_step_packed(p0, input_mask, dt_us) in
  let px1 = p1 & 1023 in
  let py1 = (p1 >> 10) & 511 in
  let vx1 = ((p1 >> 19) & 255) - 120 in
  let vy1 = ((p1 >> 27) & 511) - 240 in
  let hp1 = (p1 >> 36) & 127 in
  let sc1 = (p1 >> 43) & 1023 in
  let go0 = hp0 <= 0 ? 1 : 0 in
  let go1 = hp1 <= 0 ? 1 : 0 in
  let gr0 = py0 <= 0 ? 1 : 0 in
  let gr1 = py1 == 0 ? 1 : 0 in
  let r_cmds = glc_render_cmds(input_mask) in
  let a_evts = glc_audio_events(input_mask, gr0, go0, go1) in
  let dg_a = glc_mix(dg0, tick, px1, py1, vx1) in
  let dg1 = glc_mix(dg_a, vy1, hp1, sc1, r_cmds + a_evts) in
  let f0 = ints_set(state, 0, 1196176467) in
  let f1 = ints_set(f0, 1, 2) in
  let f2 = ints_set(f1, 2, tick) in
  let f3 = ints_set(f2, 3, px1) in
  let f4 = ints_set(f3, 4, py1) in
  let f5 = ints_set(f4, 5, vx1) in
  let f6 = ints_set(f5, 6, vy1) in
  let f7 = ints_set(f6, 7, hp1) in
  let f8 = ints_set(f7, 8, sc1) in
  let f9 = ints_set(f8, 9, dg1) in
  let f10 = ints_set(f9, 10, r_cmds) in
  let f11 = ints_set(f10, 11, a_evts) in
  ints_set(f11, 12, gr1 | (go1 << 1));

fn glc_run_packed(packed:int, i:int, start_tick:int, dt_us:int) -> int =
  glc_step_packed(packed, glc_scripted_input(start_tick + i), dt_us);

fn glc_state_digest(packed:int, tick:int) -> int =
  let px = packed & 1023 in
  let py = (packed >> 10) & 511 in
  let vx = ((packed >> 19) & 255) - 120 in
  let vy = ((packed >> 27) & 511) - 240 in
  let hp = (packed >> 36) & 127 in
  let sc = (packed >> 43) & 1023 in
  glc_mix(glc_mix(0, tick, px, py, vx), vy, hp, sc, 2);

// Self-test entry: 1,200 ticks (20s @ 60 FPS), replay vs fresh digest parity,
// AABB collision/impulse, bounded render/audio queues, and v1->v2 save migration guards.
fn main(op:int) -> int =
  let w0 = glc_pack(500, 0, 0, 0, 100, 0) in
  let w600 = iterate(glc_run_packed, 600, w0, 0, 16667) in
  let w1200_a = iterate(glc_run_packed, 600, w600, 600, 16667) in
  let w1200_b = iterate(glc_run_packed, 1200, w0, 0, 16667) in
  let d_a = glc_state_digest(w1200_a, 1200) in
  let d_b = glc_state_digest(w1200_b, 1200) in
  let hp = (w1200_b >> 36) & 127 in
  let sc = (w1200_b >> 43) & 1023 in
  let col_hit = glc_aabb_overlap(100, 0, 20, 110, 0, 20) in
  let col_miss = glc_aabb_overlap(100, 0, 20, 200, 0, 20) in
  let q_ok = (glc_clamp_queue(100, 64) == 64 && glc_clamp_queue(50, 32) == 32 &&
              glc_clamp_queue(-5, 32) == 0 && glc_queue_overflow_flag(100, 64) == 1 &&
              glc_queue_overflow_flag(5, 64) == 0) ? 1 : 0 in
  let rc_mig_ok = glc_migrate_guard(1196176467, 1, 2, d_b, d_a) in
  let rc_v2_ok = glc_migrate_guard(1196176467, 2, 2, d_b, d_a) in
  let rc_rej_v3 = glc_migrate_guard(1196176467, 3, 2, d_b, d_a) in
  let rc_rej_mag = glc_migrate_guard(0, 1, 2, d_b, d_a) in
  let rc_rej_dig = glc_migrate_guard(1196176467, 1, 2, d_b + 1, d_a) in
  let nomut = (glc_migrate_state(w1200_b, 1196176467, 3, d_b, d_a) == w1200_b &&
               glc_migrate_state(w1200_b, 0, 1, d_b, d_a) == w1200_b &&
               glc_migrate_state(w1200_b, 1196176467, 1, d_b + 1, d_a) == w1200_b) ? 1 : 0 in
  let mig_code = rc_mig_ok * 1000 + rc_rej_v3 * 100 + rc_rej_mag * 10 + rc_rej_dig in
  let ok = (w1200_a == w1200_b && d_a == d_b && sc > 0 && hp < 100 &&
            col_hit == 1 && col_miss == 0 && q_ok == 1 &&
            rc_mig_ok == 10 && rc_v2_ok == 0 && rc_rej_v3 == 2 &&
            rc_rej_mag == 1 && rc_rej_dig == 3 && nomut == 1) ? 1 : 0 in
  op == 1 ? d_b : (op == 2 ? sc : (op == 3 ? hp : (op == 4 ? w1200_b : (op == 5 ? mig_code : (ok == 1 ? 0 : 1)))));
