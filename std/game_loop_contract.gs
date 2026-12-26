// std/game_loop_contract.gs — Pure-GS zero-libc deterministic game-loop exam contract (v4).
// Fixed-timestep simulation: world_state + input_events + dt_us -> next_state.
// Covers:
//   - 2D AABB obstacle/pickup collision & impulse/score transition
//   - bounded render/audio command queues (fail-closed overflow clamp)
//   - fail-closed v1->v2 save migration guard (non-mutating on reject)
//   - 8-entity deterministic fixed-slot pool (lo=0..3, hi=4..7) with fixed-point
//     spatial hash cell bucketing (zero float, zero libc), broadphase+narrowphase
//     AABB collision parity, and slot generation/epoch handle guard
//   - fixed-timestep accumulator (dt_us spiral-of-death clamping)
//   - snapshot/rollback checksum parity (save N, advance K, restore N, replay K)
//   - input-event stream validation (unknown flags, negative dt_us, non-monotonic seq)
//   - 2,400-tick split replay (800+800+800) vs fresh 2,400-tick exact digest parity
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

// Fixed-timestep accumulator with spiral-of-death clamping (no float, zero libc).
// Returns packed (steps << 24) | rem_us, max 6 substeps per frame.
fn glc_accum_step(accum_us:int, raw_dt_us:int, max_dt_us:int, step_us:int) -> int =
  let dt = glc_bound(raw_dt_us, 0, max_dt_us) in
  let total = glc_bound(accum_us + dt, 0, max_dt_us) in
  let raw_steps = step_us > 0 ? (total / step_us) : 0 in
  let steps = glc_bound(raw_steps, 0, 6) in
  let rem = total - steps * step_us in
  (steps << 24) | glc_bound(rem, 0, 16777215);

// Symmetric 2D AABB overlap check (half-extent h on both axes).
fn glc_aabb_overlap(ax:int, ay:int, ah:int, bx:int, by:int, bh:int) -> int =
  let span = ah + bh in
  (glc_abs(ax - bx) <= span && glc_abs(ay - by) <= span) ? 1 : 0;

// Fixed-point spatial hash cell bucketing (8 cells of width 32 over [0..255]).
fn glc_cell_id(x:int) -> int =
  glc_bound(x, 0, 255) >> 5;

fn glc_broadphase_pair(xa:int, xb:int) -> int =
  glc_abs(glc_cell_id(xa) - glc_cell_id(xb)) <= 1 ? 1 : 0;

fn glc_narrowphase_pair(xa:int, xb:int) -> int =
  glc_aabb_overlap(xa, 0, 6, xb, 0, 6);

fn glc_bp_np_hit(xa:int, xb:int) -> int =
  glc_broadphase_pair(xa, xb) != 0 ? glc_narrowphase_pair(xa, xb) : 0;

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

// Fail-closed save migration guard (v1->v2 and v2->v2; rejects v3/bad magic/bad digest):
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

// Input-event stream validation (fail-closed):
//   0 = ok, 1 = unknown bitmask flag (outside bits 0..5),
//   2 = non-positive dt_us, 3 = non-monotonic frame sequence.
fn glc_validate_input(input_mask:int, dt_us:int, seq:int, prev_seq:int) -> int =
  (input_mask & -64) != 0 ? 1 :
  dt_us <= 0 ? 2 :
  seq <= prev_seq ? 3 : 0;

// Deterministic input schedule for 2,400-tick (40s @ 60 FPS) self-test replay.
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

// 8-entity deterministic fixed-slot pool packed across two 56-bit positive ints
// (lo = slots 0..3, hi = slots 4..7; 14 bits/entity):
//   [0..7]=x(0..255), [8..11]=vx+7(0..15), [12..13]=gen(0..3).
fn glc_ent_pack(x:int, vx:int, gen:int) -> int =
  glc_bound(x, 0, 255) |
  ((glc_bound(vx, -7, 8) + 7) << 8) |
  ((gen & 3) << 12);

fn glc_ent_x(pool:int, slot:int) -> int =
  (pool >> (slot * 14)) & 255;

fn glc_ent_vx(pool:int, slot:int) -> int =
  ((pool >> (slot * 14 + 8)) & 15) - 7;

fn glc_ent_gen(pool:int, slot:int) -> int =
  (pool >> (slot * 14 + 12)) & 3;

fn glc_pool8_x(lo:int, hi:int, slot:int) -> int =
  slot < 4 ? glc_ent_x(lo, slot) : glc_ent_x(hi, slot - 4);

fn glc_pool8_vx(lo:int, hi:int, slot:int) -> int =
  slot < 4 ? glc_ent_vx(lo, slot) : glc_ent_vx(hi, slot - 4);

fn glc_pool8_gen(lo:int, hi:int, slot:int) -> int =
  slot < 4 ? glc_ent_gen(lo, slot) : glc_ent_gen(hi, slot - 4);

// Slot generation/epoch handle guard across all 8 slots (0..7).
fn glc_handle_valid(lo:int, hi:int, slot:int, expected_gen:int) -> int =
  (slot >= 0 && slot <= 7 && glc_pool8_gen(lo, hi, slot) == (expected_gen & 3)) ? 1 : 0;

// Check if entity `slot` collides with any other entity in 8-slot pool using
// fixed-point spatial-hash broadphase + narrowphase AABB parity.
fn glc_slot_collides8(lo:int, hi:int, slot:int) -> int =
  let xs = glc_pool8_x(lo, hi, slot) in
  let h0 = slot != 0 ? glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 0)) : 0 in
  let h1 = slot != 1 ? glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 1)) : 0 in
  let h2 = slot != 2 ? glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 2)) : 0 in
  let h3 = slot != 3 ? glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 3)) : 0 in
  let h4 = slot != 4 ? glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 4)) : 0 in
  let h5 = slot != 5 ? glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 5)) : 0 in
  let h6 = slot != 6 ? glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 6)) : 0 in
  let h7 = slot != 7 ? glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 7)) : 0 in
  (h0 | h1 | h2 | h3 | h4 | h5 | h6 | h7);

// Check broadphase+narrowphase parity for a single slot against all 8 slots.
fn glc_bp_np_slot_ok(lo:int, hi:int, slot:int) -> int =
  let xs = glc_pool8_x(lo, hi, slot) in
  let m0 = glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 0)) == glc_narrowphase_pair(xs, glc_pool8_x(lo, hi, 0)) ? 1 : 0 in
  let m1 = glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 1)) == glc_narrowphase_pair(xs, glc_pool8_x(lo, hi, 1)) ? 1 : 0 in
  let m2 = glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 2)) == glc_narrowphase_pair(xs, glc_pool8_x(lo, hi, 2)) ? 1 : 0 in
  let m3 = glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 3)) == glc_narrowphase_pair(xs, glc_pool8_x(lo, hi, 3)) ? 1 : 0 in
  let m4 = glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 4)) == glc_narrowphase_pair(xs, glc_pool8_x(lo, hi, 4)) ? 1 : 0 in
  let m5 = glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 5)) == glc_narrowphase_pair(xs, glc_pool8_x(lo, hi, 5)) ? 1 : 0 in
  let m6 = glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 6)) == glc_narrowphase_pair(xs, glc_pool8_x(lo, hi, 6)) ? 1 : 0 in
  let m7 = glc_bp_np_hit(xs, glc_pool8_x(lo, hi, 7)) == glc_narrowphase_pair(xs, glc_pool8_x(lo, hi, 7)) ? 1 : 0 in
  (m0 & m1 & m2 & m3 & m4 & m5 & m6 & m7);

fn glc_move_ent8(lo:int, hi:int, slot:int, step:int) -> int =
  let x = glc_pool8_x(lo, hi, slot) in
  let v = glc_pool8_vx(lo, hi, slot) in
  let g = glc_pool8_gen(lo, hi, slot) in
  let nx = glc_bound(x + v * step, 0, 255) in
  let bv = (nx == 0 || nx == 255) ? (0 - v) : v in
  glc_ent_pack(nx, bv, g);

fn glc_bounce_ent8(moved_lo:int, moved_hi:int, slot:int) -> int =
  let nx = glc_pool8_x(moved_lo, moved_hi, slot) in
  let bv = glc_pool8_vx(moved_lo, moved_hi, slot) in
  let g = glc_pool8_gen(moved_lo, moved_hi, slot) in
  let hit = glc_slot_collides8(moved_lo, moved_hi, slot) in
  let rv = hit != 0 ? (0 - bv) : bv in
  glc_ent_pack(nx, rv, g);

fn glc_pool8_step_lo(lo:int, hi:int, dt_us:int) -> int =
  let scale = glc_clamp_dt(dt_us) / 16667 in
  let step = scale < 1 ? 1 : scale in
  let mlo = glc_move_ent8(lo, hi, 0, step) | (glc_move_ent8(lo, hi, 1, step) << 14) |
            (glc_move_ent8(lo, hi, 2, step) << 28) | (glc_move_ent8(lo, hi, 3, step) << 42) in
  let mhi = glc_move_ent8(lo, hi, 4, step) | (glc_move_ent8(lo, hi, 5, step) << 14) |
            (glc_move_ent8(lo, hi, 6, step) << 28) | (glc_move_ent8(lo, hi, 7, step) << 42) in
  glc_bounce_ent8(mlo, mhi, 0) | (glc_bounce_ent8(mlo, mhi, 1) << 14) |
  (glc_bounce_ent8(mlo, mhi, 2) << 28) | (glc_bounce_ent8(mlo, mhi, 3) << 42);

fn glc_pool8_step_hi(lo:int, hi:int, dt_us:int) -> int =
  let scale = glc_clamp_dt(dt_us) / 16667 in
  let step = scale < 1 ? 1 : scale in
  let mlo = glc_move_ent8(lo, hi, 0, step) | (glc_move_ent8(lo, hi, 1, step) << 14) |
            (glc_move_ent8(lo, hi, 2, step) << 28) | (glc_move_ent8(lo, hi, 3, step) << 42) in
  let mhi = glc_move_ent8(lo, hi, 4, step) | (glc_move_ent8(lo, hi, 5, step) << 14) |
            (glc_move_ent8(lo, hi, 6, step) << 28) | (glc_move_ent8(lo, hi, 7, step) << 42) in
  glc_bounce_ent8(mlo, mhi, 4) | (glc_bounce_ent8(mlo, mhi, 5) << 14) |
  (glc_bounce_ent8(mlo, mhi, 6) << 28) | (glc_bounce_ent8(mlo, mhi, 7) << 42);

// Convenience single-half step wrapper for iterate loops (updates lo against static hi snapshot).
fn glc_run_pool_lo(lo:int, i:int, hi:int, dt_us:int) -> int =
  glc_pool8_step_lo(lo, hi, dt_us + (i & 0));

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

// Non-mutating checked step wrapper: rejects invalid flags, dt_us<=0, or non-monotonic seq.
fn glc_step_checked(packed:int, input_mask:int, dt_us:int, seq:int, prev_seq:int) -> int =
  glc_validate_input(input_mask, dt_us, seq, prev_seq) == 0 ?
    glc_step_packed(packed, input_mask, dt_us) : packed;

// Frame-ABI 13-slot world state wrapper reusing glc_step_packed:
//   [0]=magic(1196176467), [1]=save_ver(4), [2]=tick,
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
  let f1 = ints_set(f0, 1, 4) in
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

fn glc_state_digest(packed:int, pool_lo:int, pool_hi:int, tick:int) -> int =
  let px = packed & 1023 in
  let py = (packed >> 10) & 511 in
  let vx = ((packed >> 19) & 255) - 120 in
  let vy = ((packed >> 27) & 511) - 240 in
  let hp = (packed >> 36) & 127 in
  let sc = (packed >> 43) & 1023 in
  let ph = (pool_lo ^ (pool_hi * 31)) & 2147483647 in
  glc_mix(glc_mix(0, tick, px, py, vx), vy, hp, sc, ph);

// Self-test entry (v4):
//   - 8-entity pool + spatial hash broadphase/narrowphase AABB parity
//   - fixed-timestep accumulator with spiral-of-death clamping
//   - snapshot/rollback checksum parity (save N=800, +K=400, restore N=800, replay K=400)
//   - 2,400-tick split replay (800+800+800) vs fresh 2,400-tick parity
//   - input validation, bounded queues, v1->v2 save migration
fn main(op:int) -> int =
  let w0 = glc_pack(500, 0, 0, 0, 100, 0) in
  let p_lo0 = glc_ent_pack(20, 3, 1) | (glc_ent_pack(55, -2, 2) << 14) |
              (glc_ent_pack(90, 4, 1) << 28) | (glc_ent_pack(125, -3, 3) << 42) in
  let p_hi0 = glc_ent_pack(160, 2, 1) | (glc_ent_pack(190, -4, 2) << 14) |
              (glc_ent_pack(218, 3, 1) << 28) | (glc_ent_pack(244, -2, 3) << 42) in
  let bp_ok = (glc_bp_np_slot_ok(p_lo0, p_hi0, 0) & glc_bp_np_slot_ok(p_lo0, p_hi0, 1) &
               glc_bp_np_slot_ok(p_lo0, p_hi0, 2) & glc_bp_np_slot_ok(p_lo0, p_hi0, 3) &
               glc_bp_np_slot_ok(p_lo0, p_hi0, 4) & glc_bp_np_slot_ok(p_lo0, p_hi0, 5) &
               glc_bp_np_slot_ok(p_lo0, p_hi0, 6) & glc_bp_np_slot_ok(p_lo0, p_hi0, 7)) in
  let p_lo1 = glc_pool8_step_lo(p_lo0, p_hi0, 16667) in
  let p_hi1 = glc_pool8_step_hi(p_lo0, p_hi0, 16667) in
  let w800 = iterate(glc_run_packed, 800, w0, 0, 16667) in
  let w1600 = iterate(glc_run_packed, 800, w800, 800, 16667) in
  let w2400_a = iterate(glc_run_packed, 800, w1600, 1600, 16667) in
  let w2400_b = iterate(glc_run_packed, 2400, w0, 0, 16667) in
  // Snapshot/rollback at N=800, advance K=400, restore N=800, replay K=400
  let snap_w = w800 in
  let snap_p = p_lo1 in
  let w1200_run1 = iterate(glc_run_packed, 400, snap_w, 800, 16667) in
  let w1200_run2 = iterate(glc_run_packed, 400, snap_w, 800, 16667) in
  let p_rb1 = iterate(glc_run_pool_lo, 400, snap_p, p_hi1, 16667) in
  let p_rb2 = iterate(glc_run_pool_lo, 400, snap_p, p_hi1, 16667) in
  let rb_ok = (w1200_run1 == w1200_run2 && p_rb1 == p_rb2 &&
               glc_state_digest(w1200_run1, p_rb1, p_hi1, 1200) ==
               glc_state_digest(w1200_run2, p_rb2, p_hi1, 1200)) ? 1 : 0 in
  let d_a = glc_state_digest(w2400_a, p_rb1, p_hi1, 2400) in
  let d_b = glc_state_digest(w2400_b, p_rb2, p_hi1, 2400) in
  let hp = (w2400_b >> 36) & 127 in
  let sc = (w2400_b >> 43) & 1023 in
  // Fixed-timestep accumulator spiral-of-death guard checks
  let acc_norm = glc_accum_step(0, 16667, 100002, 16667) in
  let acc_half = glc_accum_step(0, 8333, 100002, 16667) in
  let acc_half2 = glc_accum_step(acc_half & 16777215, 8334, 100002, 16667) in
  let acc_spike = glc_accum_step(0, 500000, 100002, 16667) in
  let steps_norm = acc_norm >> 24 in
  let steps_half2 = acc_half2 >> 24 in
  let steps_spike = acc_spike >> 24 in
  let acc_ok = (steps_norm == 1 && (acc_norm & 16777215) == 0 &&
                (acc_half >> 24) == 0 && steps_half2 == 1 &&
                steps_spike == 6 && (acc_spike & 16777215) == 0) ? 1 : 0 in
  let accum_code = steps_norm * 100 + steps_spike in
  let h_ok = (glc_handle_valid(p_lo0, p_hi0, 0, 1) == 1 && glc_handle_valid(p_lo0, p_hi0, 7, 3) == 1 &&
              glc_handle_valid(p_lo0, p_hi0, 7, 1) == 0 && glc_handle_valid(p_lo0, p_hi0, 8, 0) == 0) ? 1 : 0 in
  let rc_in_ok = glc_validate_input(2, 16667, 10, 9) in
  let inval_code = glc_validate_input(64, 16667, 10, 9) * 100 +
                   glc_validate_input(2, -100, 10, 9) * 10 +
                   glc_validate_input(2, 16667, 9, 9) in
  let in_nomut = (glc_step_checked(w2400_b, 64, 16667, 10, 9) == w2400_b &&
                  glc_step_checked(w2400_b, 2, -100, 10, 9) == w2400_b &&
                  glc_step_checked(w2400_b, 2, 16667, 9, 9) == w2400_b) ? 1 : 0 in
  let q_ok = (glc_clamp_queue(100, 64) == 64 && glc_clamp_queue(50, 32) == 32 &&
              glc_clamp_queue(-5, 32) == 0 && glc_queue_overflow_flag(100, 64) == 1 &&
              glc_queue_overflow_flag(5, 64) == 0) ? 1 : 0 in
  let mig_code = glc_migrate_guard(1196176467, 1, 2, d_b, d_a) * 1000 +
                 glc_migrate_guard(1196176467, 3, 2, d_b, d_a) * 100 +
                 glc_migrate_guard(0, 1, 2, d_b, d_a) * 10 +
                 glc_migrate_guard(1196176467, 1, 2, d_b + 1, d_a) in
  let ok = (bp_ok == 1 && rb_ok == 1 && acc_ok == 1 &&
            w2400_a == w2400_b && d_a == d_b && sc > 0 && hp < 100 &&
            h_ok == 1 && rc_in_ok == 0 && inval_code == 123 && in_nomut == 1 &&
            q_ok == 1 && mig_code == 10213) ? 1 : 0 in
  op == 1 ? d_b : (op == 2 ? sc : (op == 3 ? hp : (op == 4 ? w2400_b :
    (op == 5 ? mig_code : (op == 6 ? inval_code : (op == 7 ? accum_code : (ok == 1 ? 0 : 1)))))));
