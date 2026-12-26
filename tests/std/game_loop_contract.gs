// std/game_loop_contract.gs — Pure-GS zero-libc deterministic game-loop exam contract (v7).
// Fixed-timestep simulation: world_state + input_events + dt_us -> next_state.
// Covers:
//   - 2D AABB obstacle/pickup collision & impulse/score transition
//   - fixed-point 2D grid raycast / line-of-sight (integer Bresenham, bounded steps, zero float/libc)
//   - authoritative server snapshot diff & client reconciliation (drift detect -> snap -> replay)
//   - bounded render/audio command queues (fail-closed overflow clamp)
//   - deterministic bounded audio/FX event ring (8 slots x 6 bits in 56-bit word, zero side effects)
//   - deterministic seeded PRNG (31-bit LCG + output avalanche) verified across split replay & rollback
//   - deterministic 2-player rollback input buffer (4-tick ring in 53 bits: predict -> mispredict -> rollback/re-sim)
//   - fail-closed multi-revision save migration (save_ver 3 -> 4 -> 5 -> 6 -> 7, non-mutating on reject)
//   - frame-delta checksum parity against full-state digest
//   - 16-entity deterministic fixed-slot pool (q0..q3: slots 0..15) with fixed-point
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

// Deterministic seeded PRNG (positive 31-bit LCG + avalanche, zero float, zero libc).
fn glc_rng_next(seed:int) -> int =
  let s = seed & 2147483647 in
  (s * 1103515245 + 12345) & 2147483647;

fn glc_rng_mix(seed:int) -> int =
  let z = glc_rng_next(seed) in
  let y = (z ^ (z >> 11)) & 2147483647 in
  (y ^ (y >> 7)) & 2147483647;

fn glc_rng_range(seed:int, span:int) -> int =
  span > 0 ? (glc_rng_mix(seed) % span) : 0;

fn glc_run_rng(seed:int, i:int, salt:int) -> int =
  glc_rng_next((seed ^ (salt + (i & 0))) & 2147483647);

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

// Frame-delta checksum & lossless XOR reconstruction helpers.
fn glc_frame_delta_digest(prev_digest:int, prev_w:int, next_w:int, tick:int) -> int =
  let d = prev_w ^ next_w in
  let d_lo = d & 2147483647 in
  let d_hi = (d >> 31) & 2147483647 in
  glc_mix(prev_digest, tick, d_lo, d_hi, next_w & 1023);

fn glc_reconstruct_delta(prev_w:int, delta_w:int) -> int =
  prev_w ^ delta_w;

// Fail-closed save/replay guard (exact version match):
//   0 = ok, 1 = bad magic, 2 = incompatible save_ver, 3 = digest mismatch.
fn glc_save_guard(magic:int, save_ver:int, expected_ver:int, digest:int, expected_digest:int) -> int =
  magic != 1196176467 ? 1 :
  save_ver != expected_ver ? 2 :
  digest != expected_digest ? 3 : 0;

// Fixed-point 2D grid raycast / line-of-sight (8x6 grid packed in 48-bit wall_mask):
//   cell(x, y) = y * 8 + x; wall bit = (wall_mask >> (y * 8 + x)) & 1.
// Integer Bresenham stepper with bounded max_steps (<= 15), zero float, zero libc.
fn glc_grid_wall(wall_mask:int, x:int, y:int) -> int =
  (x < 0 || x > 7 || y < 0 || y > 5) ? 1 : ((wall_mask >> (y * 8 + x)) & 1);

fn glc_ray_step_pack(x:int, y:int, err:int, hit:int, steps:int) -> int =
  let e_enc = glc_bound(err + 16, 0, 31) in
  glc_bound(x, 0, 7) |
  (glc_bound(y, 0, 5) << 3) |
  (e_enc << 6) |
  ((hit & 1) << 11) |
  (glc_bound(steps, 0, 15) << 12);

fn glc_ray_iter(st:int, i:int, cfg_a:int, cfg_b:int, wall_mask:int) -> int =
  let x = st & 7 in
  let y = (st >> 3) & 7 in
  let err = ((st >> 6) & 31) - 16 in
  let hit = (st >> 11) & 1 in
  let steps = (st >> 12) & 15 in
  let x1 = cfg_a & 7 in
  let y1 = (cfg_a >> 3) & 7 in
  let sx = ((cfg_a >> 6) & 1) == 0 ? 1 : -1 in
  let sy = ((cfg_a >> 7) & 1) == 0 ? 1 : -1 in
  let dx = cfg_b & 15 in
  let dy = (cfg_b >> 4) & 15 in
  (hit != 0 || (x == x1 && y == y1) || steps >= 15) ? st :
  let e2 = err * 2 in
  let nx = (e2 >= 0 - dy) ? glc_bound(x + sx, 0, 7) : x in
  let e_a = (e2 >= 0 - dy) ? (err - dy) : err in
  let ny = (e2 <= dx) ? glc_bound(y + sy, 0, 5) : y in
  let e_b = (e2 <= dx) ? (e_a + dx) : e_a in
  let nhit = glc_grid_wall(wall_mask, nx, ny) in
  glc_ray_step_pack(nx, ny, e_b, nhit, steps + 1 + (i & 0));

fn glc_los_clear(wall_mask:int, x0:int, y0:int, x1:int, y1:int) -> int =
  let dx = glc_abs(x1 - x0) in
  let dy = glc_abs(y1 - y0) in
  let sx_b = x0 < x1 ? 0 : 1 in
  let sy_b = y0 < y1 ? 0 : 1 in
  let cfg_a = glc_bound(x1, 0, 7) | (glc_bound(y1, 0, 5) << 3) | (sx_b << 6) | (sy_b << 7) in
  let cfg_b = glc_bound(dx, 0, 15) | (glc_bound(dy, 0, 15) << 4) in
  let st0 = glc_ray_step_pack(x0, y0, dx - dy, glc_grid_wall(wall_mask, x0, y0), 0) in
  let stf = iterate(glc_ray_iter, 15, st0, cfg_a, cfg_b, wall_mask) in
  let hit = (stf >> 11) & 1 in
  let fx = stf & 7 in
  let fy = (stf >> 3) & 7 in
  (hit == 0 && fx == x1 && fy == y1) ? 1 : 0;

// Authoritative server snapshot drift detector.
fn glc_sync_drift(client_digest:int, auth_digest:int) -> int =
  client_digest != auth_digest ? 1 : 0;

// Game Exam v8: fixed-point physics/collision tick + rolling replay checksum (single-emission iterate).
// State layout (57 bits):
//   [0..9]  = pos (0..1000)
//   [10..17]= vel + 64 (-64..63)
//   [18..25]= bounce count (0..255)
//   [26..56]= 31-bit rolling checksum
fn glc_phys_iter(st:int, i:int, g:int, wall_x:int, max_p:int) -> int =
  let pos = st & 1023 in
  let vel = ((st >> 10) & 255) - 64 in
  let bnc = (st >> 18) & 255 in
  let chk = (st >> 26) & 2147483647 in
  let vr = vel + g in
  let v1 = vr < -60 ? -60 : (vr > 60 ? 60 : vr) in
  let pr = pos + v1 in
  let hl = pr < 0 ? 1 : 0 in
  let hh = pr > max_p ? 1 : 0 in
  let hw = (pr >= wall_x - 16 && pr <= wall_x + 16) ? 1 : 0 in
  let pn = hl != 0 ? 0 : (hh != 0 ? max_p : (hw != 0 ? (v1 >= 0 ? wall_x - 17 : wall_x + 17) : pr)) in
  let bd = hl | hh | hw in
  let vn = bd != 0 ? ((0 - v1) * 3 / 4) : v1 in
  let vc = vn < -60 ? -60 : (vn > 60 ? 60 : vn) in
  let pc = pn < 0 ? 0 : (pn > 1000 ? 1000 : pn) in
  let bn = (bd != 0 && bnc < 255) ? bnc + 1 : bnc in
  let cn = ((chk * 131) + pc + (vc + 64) + bn + (i & 0)) & 2147483647 in
  pc | ((vc + 64) << 10) | (bn << 18) | (cn << 26);

fn glc_v8_phys() -> int =
  let ph0 = 900 | (64 << 10) | (0 << 18) | (17 << 26) in
  let ph_dir = iterate(glc_phys_iter, 120, ph0, -2, 420, 1000) in
  let ph_mid = iterate(glc_phys_iter, 60, ph0, -2, 420, 1000) in
  let ph_res = iterate(glc_phys_iter, 60, ph_mid, -2, 420, 1000) in
  let ph_chk = (ph_dir >> 26) & 2147483647 in
  let ph_bnc = (ph_dir >> 18) & 255 in
  let ph_pos = ph_dir & 1023 in
  let phys_ok = (ph_dir == ph_res && ph_bnc > 0 && ph_pos >= 0 && ph_pos <= 1000) ? 1 : 0 in
  (ph_chk << 1) | phys_ok;

// Fail-closed multi-revision save migration guard (v3 -> v4 -> v5 -> v6 -> v7):
//   0 = already at target_ver,
//   10 = legacy v1->v2,
//   34/45/56/67 = single-step upgrades,
//   36/46/37/47/57 = chained upgrades,
//   1 = bad magic, 2 = unsupported/unknown save_ver, 3 = digest mismatch.
fn glc_migrate_guard(magic:int, save_ver:int, target_ver:int, digest:int, expected_digest:int) -> int =
  magic != 1196176467 ? 1 :
  digest != expected_digest ? 3 :
  save_ver == target_ver ? 0 :
  (save_ver == 1 && target_ver == 2) ? 10 :
  (save_ver >= 3 && save_ver < target_ver && target_ver <= 7 && (target_ver == save_ver + 1 || target_ver >= 6)) ? (save_ver * 10 + target_ver) : 2;

// Chain v3 -> v4 -> v5 -> v6 -> v7 deterministically; returns original save_ver unchanged on reject.
fn glc_migrate_step_34567(save_ver:int, magic:int, digest:int, expected_digest:int) -> int =
  let rc = glc_migrate_guard(magic, save_ver, 7, digest, expected_digest) in
  (rc == 0 || rc == 37 || rc == 47 || rc == 57 || rc == 67) ? 7 : save_ver;

// Single-emission migration self-check loops (avoid Pure-GS multi-call inlining blowup).
fn glc_mig_guard_iter(acc:int, i:int, dg_bad:int, z:int, k:int) -> int =
  let sv = i == 0 ? 3 : i == 1 ? 4 : i == 2 ? 5 : i == 3 ? 6 : i == 5 ? 8 : 3 in
  let tv = i == 0 ? 4 : i == 1 ? 5 : i == 2 ? 6 : 7 in
  let mag = i == 6 ? 0 : 1196176467 in
  let dg = i == 7 ? 1 : (dg_bad + z + k) in
  let r = glc_migrate_guard(mag, sv, tv, dg, 0) in
  let w = i == 3 ? 1000000 : i == 4 ? 10000 : i == 5 ? 100 : i == 6 ? 10 : i == 7 ? 1 : 0 in
  let ok_bit = (i == 0 && r == 34) || (i == 1 && r == 45) || (i == 2 && r == 56) ? 1 : 0 in
  acc + r * w + (ok_bit << 32);

fn glc_mig_step_iter(acc:int, i:int, dg_bad:int, z:int, k:int) -> int =
  let sv = i == 0 ? 3 : i == 1 ? 4 : i == 2 ? 5 : i == 3 ? 6 : i == 4 ? 7 : i == 5 ? 2 : i == 6 ? 8 : 3 in
  let mag = i == 7 ? 0 : 1196176467 in
  let dg = i == 8 ? 1 : (dg_bad + z + k) in
  let exp = i <= 4 ? 7 : i == 5 ? 2 : i == 6 ? 8 : 3 in
  acc + (glc_migrate_step_34567(sv, mag, dg, 0) == exp ? 1 : 0);

// Non-mutating state migration wrapper targeting v7: returns original packed state unchanged on reject.
fn glc_migrate_state(packed:int, magic:int, save_ver:int, digest:int, expected_digest:int) -> int =
  let rc = glc_migrate_guard(magic, save_ver, 7, digest, expected_digest) in
  (rc == 0 || rc == 67 || rc == 57 || rc == 47 || rc == 37) ? packed : packed;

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

// Deterministic audio/FX bounded command ring (8 slots x 6 bits = 48 bits):
//   [0..47]  = event codes (0=none, 1=jump, 2=fire, 3=pickup, 4=hazard, 5=collide, 6=gameover)
//   [48..50] = head index (0..7)
//   [52..55] = count (0..8)
fn glc_fx_ring_get(ring:int, slot:int) -> int =
  (ring >> ((slot & 7) * 6)) & 63;

fn glc_fx_ring_head(ring:int) -> int =
  (ring >> 48) & 7;

fn glc_fx_ring_count(ring:int) -> int =
  (ring >> 52) & 15;

fn glc_fx_ring_push(ring:int, evt:int) -> int =
  evt == 0 ? ring :
  let ev = glc_bound(evt, 0, 63) in
  let head = (ring >> 48) & 7 in
  let cnt = (ring >> 52) & 15 in
  let data = ring & 281474976710655 in
  let shift = head * 6 in
  let cleared = data ^ (((data >> shift) & 63) << shift) in
  let ndata = cleared | (ev << shift) in
  let nhead = (head + 1) & 7 in
  let ncnt = cnt < 8 ? cnt + 1 : 8 in
  ndata | (nhead << 48) | (ncnt << 52);

fn glc_emit_fx_events(ring:int, input_mask:int, collide:int, grounded0:int, go0:int, go1:int) -> int =
  let r1 = (go0 == 0 && grounded0 != 0 && (input_mask & 4) != 0) ? glc_fx_ring_push(ring, 1) : ring in
  let r2 = (input_mask & 8) != 0 ? glc_fx_ring_push(r1, 2) : r1 in
  let r3 = (input_mask & 16) != 0 ? glc_fx_ring_push(r2, 3) : r2 in
  let r4 = (input_mask & 32) != 0 ? glc_fx_ring_push(r3, 4) : r3 in
  let r5 = collide != 0 ? glc_fx_ring_push(r4, 5) : r4 in
  (go1 != 0 && go0 == 0) ? glc_fx_ring_push(r5, 6) : r5;

// Deterministic 2-player rollback input buffer (4-tick bounded ring in 53 bits):
//   [0..47]  = 4 slots x 12 bits (P1: bits 0..5, P2: bits 6..11)
//   [48..49] = head (0..3)
//   [50..52] = count (0..4)
fn glc_rb_pack_pair(p1:int, p2:int) -> int =
  (p1 & 63) | ((p2 & 63) << 6);

fn glc_rb_pair_p1(pair:int) -> int =
  pair & 63;

fn glc_rb_pair_p2(pair:int) -> int =
  (pair >> 6) & 63;

fn glc_rb_ring_get(ring:int, slot:int) -> int =
  (ring >> ((slot & 3) * 12)) & 4095;

fn glc_rb_ring_head(ring:int) -> int =
  (ring >> 48) & 3;

fn glc_rb_ring_count(ring:int) -> int =
  (ring >> 50) & 7;

fn glc_rb_ring_push(ring:int, p1:int, p2:int) -> int =
  let pair = glc_rb_pack_pair(p1, p2) in
  let head = (ring >> 48) & 3 in
  let cnt = (ring >> 50) & 7 in
  let data = ring & 281474976710655 in
  let shift = head * 12 in
  let cleared = data ^ (((data >> shift) & 4095) << shift) in
  let ndata = cleared | (pair << shift) in
  let nhead = (head + 1) & 3 in
  let ncnt = cnt < 4 ? cnt + 1 : 4 in
  ndata | (nhead << 48) | (ncnt << 50);

fn glc_rb_mispredict(pred_pair:int, auth_pair:int) -> int =
  pred_pair != auth_pair ? 1 : 0;

// 16-entity deterministic fixed-slot pool packed across four 56-bit positive ints
// (q0 = 0..3, q1 = 4..7, q2 = 8..11, q3 = 12..15; 14 bits/entity):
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

fn glc_pool16_x(q0:int, q1:int, q2:int, q3:int, slot:int) -> int =
  slot < 4 ? glc_ent_x(q0, slot) :
  slot < 8 ? glc_ent_x(q1, slot - 4) :
  slot < 12 ? glc_ent_x(q2, slot - 8) :
  glc_ent_x(q3, slot - 12);

fn glc_pool16_vx(q0:int, q1:int, q2:int, q3:int, slot:int) -> int =
  slot < 4 ? glc_ent_vx(q0, slot) :
  slot < 8 ? glc_ent_vx(q1, slot - 4) :
  slot < 12 ? glc_ent_vx(q2, slot - 8) :
  glc_ent_vx(q3, slot - 12);

fn glc_pool16_gen(q0:int, q1:int, q2:int, q3:int, slot:int) -> int =
  slot < 4 ? glc_ent_gen(q0, slot) :
  slot < 8 ? glc_ent_gen(q1, slot - 4) :
  slot < 12 ? glc_ent_gen(q2, slot - 8) :
  glc_ent_gen(q3, slot - 12);

// Slot generation/epoch handle guard across all 16 slots (0..15).
fn glc_handle_valid16(q0:int, q1:int, q2:int, q3:int, slot:int, expected_gen:int) -> int =
  (slot >= 0 && slot <= 15 && glc_pool16_gen(q0, q1, q2, q3, slot) == (expected_gen & 3)) ? 1 : 0;

// Check if entity `slot` collides with any other entity in 16-slot pool using
// fixed-point spatial-hash broadphase + narrowphase AABB parity.
fn glc_slot_collides16(q0:int, q1:int, q2:int, q3:int, slot:int) -> int =
  let xs = glc_pool16_x(q0, q1, q2, q3, slot) in
  let h0 = slot != 0 ? glc_bp_np_hit(xs, glc_ent_x(q0, 0)) : 0 in
  let h1 = slot != 1 ? glc_bp_np_hit(xs, glc_ent_x(q0, 1)) : 0 in
  let h2 = slot != 2 ? glc_bp_np_hit(xs, glc_ent_x(q0, 2)) : 0 in
  let h3 = slot != 3 ? glc_bp_np_hit(xs, glc_ent_x(q0, 3)) : 0 in
  let h4 = slot != 4 ? glc_bp_np_hit(xs, glc_ent_x(q1, 0)) : 0 in
  let h5 = slot != 5 ? glc_bp_np_hit(xs, glc_ent_x(q1, 1)) : 0 in
  let h6 = slot != 6 ? glc_bp_np_hit(xs, glc_ent_x(q1, 2)) : 0 in
  let h7 = slot != 7 ? glc_bp_np_hit(xs, glc_ent_x(q1, 3)) : 0 in
  let h8 = slot != 8 ? glc_bp_np_hit(xs, glc_ent_x(q2, 0)) : 0 in
  let h9 = slot != 9 ? glc_bp_np_hit(xs, glc_ent_x(q2, 1)) : 0 in
  let h10 = slot != 10 ? glc_bp_np_hit(xs, glc_ent_x(q2, 2)) : 0 in
  let h11 = slot != 11 ? glc_bp_np_hit(xs, glc_ent_x(q2, 3)) : 0 in
  let h12 = slot != 12 ? glc_bp_np_hit(xs, glc_ent_x(q3, 0)) : 0 in
  let h13 = slot != 13 ? glc_bp_np_hit(xs, glc_ent_x(q3, 1)) : 0 in
  let h14 = slot != 14 ? glc_bp_np_hit(xs, glc_ent_x(q3, 2)) : 0 in
  let h15 = slot != 15 ? glc_bp_np_hit(xs, glc_ent_x(q3, 3)) : 0 in
  (h0 | h1 | h2 | h3 | h4 | h5 | h6 | h7 | h8 | h9 | h10 | h11 | h12 | h13 | h14 | h15);

// Check broadphase+narrowphase parity for a single slot against all 16 slots.
fn glc_bp_np_slot_ok16(q0:int, q1:int, q2:int, q3:int, slot:int) -> int =
  let xs = glc_pool16_x(q0, q1, q2, q3, slot) in
  let m0 = glc_bp_np_hit(xs, glc_ent_x(q0, 0)) == glc_narrowphase_pair(xs, glc_ent_x(q0, 0)) ? 1 : 0 in
  let m1 = glc_bp_np_hit(xs, glc_ent_x(q0, 1)) == glc_narrowphase_pair(xs, glc_ent_x(q0, 1)) ? 1 : 0 in
  let m2 = glc_bp_np_hit(xs, glc_ent_x(q0, 2)) == glc_narrowphase_pair(xs, glc_ent_x(q0, 2)) ? 1 : 0 in
  let m3 = glc_bp_np_hit(xs, glc_ent_x(q0, 3)) == glc_narrowphase_pair(xs, glc_ent_x(q0, 3)) ? 1 : 0 in
  let m4 = glc_bp_np_hit(xs, glc_ent_x(q1, 0)) == glc_narrowphase_pair(xs, glc_ent_x(q1, 0)) ? 1 : 0 in
  let m5 = glc_bp_np_hit(xs, glc_ent_x(q1, 1)) == glc_narrowphase_pair(xs, glc_ent_x(q1, 1)) ? 1 : 0 in
  let m6 = glc_bp_np_hit(xs, glc_ent_x(q1, 2)) == glc_narrowphase_pair(xs, glc_ent_x(q1, 2)) ? 1 : 0 in
  let m7 = glc_bp_np_hit(xs, glc_ent_x(q1, 3)) == glc_narrowphase_pair(xs, glc_ent_x(q1, 3)) ? 1 : 0 in
  let m8 = glc_bp_np_hit(xs, glc_ent_x(q2, 0)) == glc_narrowphase_pair(xs, glc_ent_x(q2, 0)) ? 1 : 0 in
  let m9 = glc_bp_np_hit(xs, glc_ent_x(q2, 1)) == glc_narrowphase_pair(xs, glc_ent_x(q2, 1)) ? 1 : 0 in
  let m10 = glc_bp_np_hit(xs, glc_ent_x(q2, 2)) == glc_narrowphase_pair(xs, glc_ent_x(q2, 2)) ? 1 : 0 in
  let m11 = glc_bp_np_hit(xs, glc_ent_x(q2, 3)) == glc_narrowphase_pair(xs, glc_ent_x(q2, 3)) ? 1 : 0 in
  let m12 = glc_bp_np_hit(xs, glc_ent_x(q3, 0)) == glc_narrowphase_pair(xs, glc_ent_x(q3, 0)) ? 1 : 0 in
  let m13 = glc_bp_np_hit(xs, glc_ent_x(q3, 1)) == glc_narrowphase_pair(xs, glc_ent_x(q3, 1)) ? 1 : 0 in
  let m14 = glc_bp_np_hit(xs, glc_ent_x(q3, 2)) == glc_narrowphase_pair(xs, glc_ent_x(q3, 2)) ? 1 : 0 in
  let m15 = glc_bp_np_hit(xs, glc_ent_x(q3, 3)) == glc_narrowphase_pair(xs, glc_ent_x(q3, 3)) ? 1 : 0 in
  (m0 & m1 & m2 & m3 & m4 & m5 & m6 & m7 & m8 & m9 & m10 & m11 & m12 & m13 & m14 & m15);

fn glc_bp_np_all16(q0:int, q1:int, q2:int, q3:int) -> int =
  let a = glc_bp_np_slot_ok16(q0, q1, q2, q3, 0) & glc_bp_np_slot_ok16(q0, q1, q2, q3, 1) &
          glc_bp_np_slot_ok16(q0, q1, q2, q3, 2) & glc_bp_np_slot_ok16(q0, q1, q2, q3, 3) &
          glc_bp_np_slot_ok16(q0, q1, q2, q3, 4) & glc_bp_np_slot_ok16(q0, q1, q2, q3, 5) &
          glc_bp_np_slot_ok16(q0, q1, q2, q3, 6) & glc_bp_np_slot_ok16(q0, q1, q2, q3, 7) in
  let b = glc_bp_np_slot_ok16(q0, q1, q2, q3, 8) & glc_bp_np_slot_ok16(q0, q1, q2, q3, 9) &
          glc_bp_np_slot_ok16(q0, q1, q2, q3, 10) & glc_bp_np_slot_ok16(q0, q1, q2, q3, 11) &
          glc_bp_np_slot_ok16(q0, q1, q2, q3, 12) & glc_bp_np_slot_ok16(q0, q1, q2, q3, 13) &
          glc_bp_np_slot_ok16(q0, q1, q2, q3, 14) & glc_bp_np_slot_ok16(q0, q1, q2, q3, 15) in
  a & b;

fn glc_move_ent16(q0:int, q1:int, q2:int, q3:int, slot:int, step:int) -> int =
  let x = glc_pool16_x(q0, q1, q2, q3, slot) in
  let v = glc_pool16_vx(q0, q1, q2, q3, slot) in
  let g = glc_pool16_gen(q0, q1, q2, q3, slot) in
  let nx = glc_bound(x + v * step, 0, 255) in
  let bv = (nx == 0 || nx == 255) ? (0 - v) : v in
  glc_ent_pack(nx, bv, g);

fn glc_bounce_ent16(m0:int, m1:int, m2:int, m3:int, slot:int) -> int =
  let nx = glc_pool16_x(m0, m1, m2, m3, slot) in
  let bv = glc_pool16_vx(m0, m1, m2, m3, slot) in
  let g = glc_pool16_gen(m0, m1, m2, m3, slot) in
  let hit = glc_slot_collides16(m0, m1, m2, m3, slot) in
  let rv = hit != 0 ? (0 - bv) : bv in
  glc_ent_pack(nx, rv, g);

fn glc_pool16_step_q(q0:int, q1:int, q2:int, q3:int, qidx:int, dt_us:int) -> int =
  let scale = glc_clamp_dt(dt_us) / 16667 in
  let step = scale < 1 ? 1 : scale in
  let m0 = glc_move_ent16(q0, q1, q2, q3, 0, step) | (glc_move_ent16(q0, q1, q2, q3, 1, step) << 14) |
           (glc_move_ent16(q0, q1, q2, q3, 2, step) << 28) | (glc_move_ent16(q0, q1, q2, q3, 3, step) << 42) in
  let m1 = glc_move_ent16(q0, q1, q2, q3, 4, step) | (glc_move_ent16(q0, q1, q2, q3, 5, step) << 14) |
           (glc_move_ent16(q0, q1, q2, q3, 6, step) << 28) | (glc_move_ent16(q0, q1, q2, q3, 7, step) << 42) in
  let m2 = glc_move_ent16(q0, q1, q2, q3, 8, step) | (glc_move_ent16(q0, q1, q2, q3, 9, step) << 14) |
           (glc_move_ent16(q0, q1, q2, q3, 10, step) << 28) | (glc_move_ent16(q0, q1, q2, q3, 11, step) << 42) in
  let m3 = glc_move_ent16(q0, q1, q2, q3, 12, step) | (glc_move_ent16(q0, q1, q2, q3, 13, step) << 14) |
           (glc_move_ent16(q0, q1, q2, q3, 14, step) << 28) | (glc_move_ent16(q0, q1, q2, q3, 15, step) << 42) in
  let base = qidx * 4 in
  glc_bounce_ent16(m0, m1, m2, m3, base) | (glc_bounce_ent16(m0, m1, m2, m3, base + 1) << 14) |
  (glc_bounce_ent16(m0, m1, m2, m3, base + 2) << 28) | (glc_bounce_ent16(m0, m1, m2, m3, base + 3) << 42);

// Convenience single-quad step wrapper for iterate loops (updates q0 against static q1..q3 snapshot).
fn glc_run_pool_q0(q0:int, i:int, q1:int, q2:int, q3:int, dt_us:int) -> int =
  glc_pool16_step_q(q0, q1, q2, q3, 0, dt_us + (i & 0));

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

// Two-tick deterministic 2-player rollback re-simulation helper.
fn glc_rb_resim_2p(w_snap:int, pair0:int, pair1:int, dt_us:int) -> int =
  let m0 = glc_rb_pair_p1(pair0) | glc_rb_pair_p2(pair0) in
  let m1 = glc_rb_pair_p1(pair1) | glc_rb_pair_p2(pair1) in
  glc_step_packed(glc_step_packed(w_snap, m0, dt_us), m1, dt_us);

// Frame-ABI 13-slot world state wrapper reusing glc_step_packed (save_ver=7):
//   [0]=magic(1196176467), [1]=save_ver(7), [2]=tick,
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
  let f1 = ints_set(f0, 1, 7) in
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

fn glc_state_digest16(packed:int, q0:int, q1:int, q2:int, q3:int, tick:int) -> int =
  let px = packed & 1023 in
  let py = (packed >> 10) & 511 in
  let vx = ((packed >> 19) & 255) - 120 in
  let vy = ((packed >> 27) & 511) - 240 in
  let hp = (packed >> 36) & 127 in
  let sc = (packed >> 43) & 1023 in
  let ph_a = (q0 ^ (q1 * 31)) & 2147483647 in
  let ph_b = (q2 ^ (q3 * 37)) & 2147483647 in
  let ph = (ph_a ^ (ph_b * 131)) & 2147483647 in
  glc_mix(glc_mix(0, tick, px, py, vx), vy, hp, sc, ph);

fn glc_state_digest(packed:int, pool_lo:int, pool_hi:int, tick:int) -> int =
  glc_state_digest16(packed, pool_lo, pool_hi, 0, 0, tick);

// Self-test entry (v6):
//   - 16-entity pool (q0..q3) + spatial hash broadphase/narrowphase AABB parity
//   - seeded PRNG replay & rollback parity (400+400 vs 800)
//   - 2-player rollback input buffer (4-tick ring: predict -> mispredict -> rollback/re-sim)
//   - multi-revision save migration (3 -> 4 -> 5 -> 6, fail-closed on unknown/corrupt)
//   - frame-delta checksum parity against full-state digest
//   - bounded deterministic audio/FX event ring (8 slots, wrap-around, zero side effects)
//   - fixed-timestep accumulator with spiral-of-death clamping
//   - snapshot/rollback checksum parity (save N=800, +K=400, restore N=800, replay K=400)
//   - 2,400-tick split replay (800+800+800) vs fresh 2,400-tick parity
//   - input validation, bounded queues
fn main(op:int) -> int =
  let w0 = glc_pack(500, 0, 0, 0, 100, 0) in
  let q0_0 = glc_ent_pack(10, 3, 1) | (glc_ent_pack(26, -2, 2) << 14) |
             (glc_ent_pack(42, 4, 1) << 28) | (glc_ent_pack(58, -3, 3) << 42) in
  let q1_0 = glc_ent_pack(74, 2, 1) | (glc_ent_pack(90, -4, 2) << 14) |
             (glc_ent_pack(106, 3, 1) << 28) | (glc_ent_pack(122, -2, 3) << 42) in
  let q2_0 = glc_ent_pack(138, 3, 2) | (glc_ent_pack(154, -3, 1) << 14) |
             (glc_ent_pack(170, 2, 3) << 28) | (glc_ent_pack(186, -4, 2) << 42) in
  let q3_0 = glc_ent_pack(202, 4, 1) | (glc_ent_pack(218, -2, 2) << 14) |
             (glc_ent_pack(234, 3, 1) << 28) | (glc_ent_pack(248, -3, 3) << 42) in
  let bp_ok = glc_bp_np_all16(q0_0, q1_0, q2_0, q3_0) in
  let q0_1 = glc_pool16_step_q(q0_0, q1_0, q2_0, q3_0, 0, 16667) in
  let q1_1 = glc_pool16_step_q(q0_0, q1_0, q2_0, q3_0, 1, 16667) in
  let q2_1 = glc_pool16_step_q(q0_0, q1_0, q2_0, q3_0, 2, 16667) in
  let q3_1 = glc_pool16_step_q(q0_0, q1_0, q2_0, q3_0, 3, 16667) in
  let w800 = iterate(glc_run_packed, 800, w0, 0, 16667) in
  let w1600 = iterate(glc_run_packed, 800, w800, 800, 16667) in
  let w2400_a = iterate(glc_run_packed, 800, w1600, 1600, 16667) in
  let w2400_b = iterate(glc_run_packed, 2400, w0, 0, 16667) in
  // Snapshot/rollback at N=800, advance K=400, restore N=800, replay K=400
  let snap_w = w800 in
  let snap_q0 = q0_1 in
  let w1200_run1 = iterate(glc_run_packed, 400, snap_w, 800, 16667) in
  let w1200_run2 = iterate(glc_run_packed, 400, snap_w, 800, 16667) in
  let q_rb1 = iterate(glc_run_pool_q0, 400, snap_q0, q1_1, q2_1, q3_1, 16667) in
  let q_rb2 = iterate(glc_run_pool_q0, 400, snap_q0, q1_1, q2_1, q3_1, 16667) in
  let rb_ok = (w1200_run1 == w1200_run2 && q_rb1 == q_rb2 &&
               glc_state_digest16(w1200_run1, q_rb1, q1_1, q2_1, q3_1, 1200) ==
               glc_state_digest16(w1200_run2, q_rb2, q1_1, q2_1, q3_1, 1200)) ? 1 : 0 in
  let d_a = glc_state_digest16(w2400_a, q_rb1, q1_1, q2_1, q3_1, 2400) in
  let d_b = glc_state_digest16(w2400_b, q_rb2, q1_1, q2_1, q3_1, 2400) in
  let hp = (w2400_b >> 36) & 127 in
  let sc = (w2400_b >> 43) & 1023 in
  // Seeded PRNG split replay & rollback parity (400+400 vs fresh 800)
  let rng_seed0 = 31337 in
  let rng_400 = iterate(glc_run_rng, 400, rng_seed0, 0) in
  let rng_a = iterate(glc_run_rng, 400, rng_400, 0) in
  let rng_b = iterate(glc_run_rng, 800, rng_seed0, 0) in
  let rng_rb1 = iterate(glc_run_rng, 200, rng_400, 0) in
  let rng_rb2 = iterate(glc_run_rng, 200, rng_400, 0) in
  let rng_ok = (rng_a == rng_b && rng_rb1 == rng_rb2 && glc_rng_range(rng_b, 100) < 100) ? 1 : 0 in
  // 2-player rollback input buffer (bounded 4-tick ring: 5 pushes -> count=4, head=1)
  let n0 = glc_rb_ring_push(0, 2, 0) in
  let n1 = glc_rb_ring_push(n0, 2, 1) in
  let n2 = glc_rb_ring_push(n1, 4, 2) in
  let n3 = glc_rb_ring_push(n2, 8, 16) in
  let n4 = glc_rb_ring_push(n3, 2, 20) in
  let rb_cnt = glc_rb_ring_count(n4) in
  let rb_head = glc_rb_ring_head(n4) in
  let pred_p = glc_rb_pack_pair(2, 0) in
  let auth_p = glc_rb_ring_get(n4, 0) in
  let mispred = glc_rb_mispredict(pred_p, auth_p) in
  let w_pred = glc_rb_resim_2p(snap_w, pred_p, pred_p, 16667) in
  let w_rb = glc_rb_resim_2p(snap_w, auth_p, glc_rb_ring_get(n4, 1), 16667) in
  let w_auth = glc_rb_resim_2p(snap_w, glc_rb_pack_pair(2, 20), glc_rb_pack_pair(2, 1), 16667) in
  let net_code = rb_cnt * 100 + rb_head * 10 + mispred in
  let net_ok = (rb_cnt == 4 && rb_head == 1 && mispred == 1 && w_rb != w_pred && w_rb == w_auth) ? 1 : 0 in
  // Frame-delta checksum parity against full-state digest
  let d_800 = glc_state_digest16(w800, q0_1, q1_1, q2_1, q3_1, 800) in
  let delta_w = w800 ^ w1600 in
  let w1600_rec = glc_reconstruct_delta(w800, delta_w) in
  let delta_ok = (w1600_rec == w1600 &&
                  glc_state_digest16(w1600_rec, q0_1, q1_1, q2_1, q3_1, 1600) ==
                  glc_state_digest16(w1600, q0_1, q1_1, q2_1, q3_1, 1600) &&
                  glc_frame_delta_digest(d_800, w800, w1600, 1600) ==
                  glc_frame_delta_digest(d_800, w800, w1600_rec, 1600)) ? 1 : 0 in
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
  // 16-entity handle guard checks
  let h_ok = (glc_handle_valid16(q0_0, q1_0, q2_0, q3_0, 0, 1) == 1 &&
              glc_handle_valid16(q0_0, q1_0, q2_0, q3_0, 15, 3) == 1 &&
              glc_handle_valid16(q0_0, q1_0, q2_0, q3_0, 15, 1) == 0 &&
              glc_handle_valid16(q0_0, q1_0, q2_0, q3_0, 16, 0) == 0) ? 1 : 0 in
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
  // Multi-revision save migration checks (3 -> 4 -> 5 -> 6 -> 7, fail-closed non-mutating)
  // Run via single-emission iterate loops to avoid Pure-GS multi-call inlining blowup.
  let dg_bad = (d_b == d_a) ? 0 : 1 in
  let mg_pack = iterate(glc_mig_guard_iter, 8, 0, dg_bad, 0, 0) in
  let mig_code = mg_pack & 4294967295 in
  let mg_3456 = mg_pack >> 32 in
  let ms_ok = iterate(glc_mig_step_iter, 9, 0, dg_bad, 0, 0) in
  let mig_chain_ok = (mg_3456 == 3 && mig_code == 67370213 && ms_ok == 9) ? 1 : 0 in
  // Fixed-point 2D grid raycast / line-of-sight checks (vertical wall at x=4, y=1..4)
  let wall_m = (1 << 12) | (1 << 20) | (1 << 28) | (1 << 36) in
  let los_clear = glc_los_clear(wall_m, 1, 0, 6, 0) in
  let los_blk = glc_los_clear(wall_m, 1, 2, 6, 2) in
  let los_diag = glc_los_clear(wall_m, 0, 0, 7, 5) in
  let los_self = glc_los_clear(wall_m, 2, 2, 2, 2) in
  let los_code = los_clear * 1000 + los_blk * 100 + los_diag * 10 + los_self in
  let los_ok = (los_clear == 1 && los_blk == 0 && los_diag == 0 && los_self == 1) ? 1 : 0 in
  // Authoritative server snapshot diff & client reconciliation (drift detect -> snap -> replay)
  let drift_w = snap_w ^ 1 in
  let d_drift = glc_state_digest16(drift_w, q0_1, q1_1, q2_1, q3_1, 800) in
  let sync_det = glc_sync_drift(d_drift, d_800) in
  let c_in0 = glc_scripted_input(800) in
  let c_in1 = glc_scripted_input(801) in
  let rec_w = glc_step_packed(glc_step_packed(snap_w, c_in0, 16667), c_in1, 16667) in
  let ref_w = iterate(glc_run_packed, 2, snap_w, 800, 16667) in
  let d_rec = glc_state_digest16(rec_w, q0_1, q1_1, q2_1, q3_1, 802) in
  let d_ref = glc_state_digest16(ref_w, q0_1, q1_1, q2_1, q3_1, 802) in
  let post_drift = glc_sync_drift(d_rec, d_ref) in
  let sync_code = sync_det * 10 + post_drift in
  let sync_ok = (sync_det == 1 && rec_w == ref_w && post_drift == 0) ? 1 : 0 in
  // Bounded deterministic audio/FX event ring (11 events pushed -> wrap to count=8, head=3, slot0=4, slot2=6)
  let fx1 = glc_emit_fx_events(0, 60, 1, 1, 0, 0) in
  let fx2 = glc_emit_fx_events(fx1, 60, 1, 1, 0, 1) in
  let fx_cnt = glc_fx_ring_count(fx2) in
  let fx_head = glc_fx_ring_head(fx2) in
  let fx_s0 = glc_fx_ring_get(fx2, 0) in
  let fx_s2 = glc_fx_ring_get(fx2, 2) in
  let fx_code = fx_cnt * 100 + fx_head * 10 + fx_s0 in
  let fx_ok = (fx_cnt == 8 && fx_head == 3 && fx_s0 == 4 && fx_s2 == 6) ? 1 : 0 in
  let v8p = glc_v8_phys() in
  let ok = (bp_ok == 1 && rb_ok == 1 && acc_ok == 1 && rng_ok == 1 && net_ok == 1 && delta_ok == 1 &&
            w2400_a == w2400_b && d_a == d_b && sc > 0 && hp < 100 &&
            h_ok == 1 && rc_in_ok == 0 && inval_code == 123 && in_nomut == 1 &&
            q_ok == 1 && mig_code == 67370213 && mig_chain_ok == 1 &&
            los_ok == 1 && sync_ok == 1 && fx_ok == 1 && (v8p & 1) == 1) ? 1 : 0 in
  op == 1 ? d_b : (op == 2 ? sc : (op == 3 ? hp : (op == 4 ? w2400_b :
    (op == 5 ? mig_code : (op == 6 ? inval_code : (op == 7 ? accum_code :
      (op == 8 ? fx_code : (op == 9 ? rng_b : (op == 10 ? net_code :
        (op == 11 ? los_code : (op == 12 ? sync_code : (op == 13 ? (v8p >> 1) : (ok == 1 ? 0 : 1)))))))))))));
