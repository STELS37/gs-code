// Pure-GS Universal Game Core Vertical Slice (x86_64-linux-elf64, zero-libc)
// Strictly uses existing Frame ABI v1 ints-region contract (NO compiler hacks, NO new dialects).
//
// Build:
//   env -i ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
//     examples/universal-game-exam/game_core.gs <out.elf> \
//     --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//
// Pure deterministic simulation contract:
//   WorldState + InputEvents + dt -> VerifiedNewState -> GraphicsCmds, AudioEvents, Output
//
// Modes (buf[0]):
//   0 = STEP (one deterministic tick; fail-closed on invalid dt/input/state)
//   1 = MIGRATE_V1_TO_V2 (SaveV1 -> Verified WorldState V2; fail-closed on bad header/bounds)
//   2 = VALIDATE_STATE (checks WorldState V2 invariants + checksum)
//   3 = SELFTEST (in-ELF deterministic assertion suite)
//
// Error codes (buf[1]):
//   0 = OK
//   1 = ERR_BAD_MODE
//   2 = ERR_INVALID_DT
//   3 = ERR_INVALID_INPUT
//   4 = ERR_STATE_INVARIANT
//   5 = ERR_BAD_SAVE_V1

/// Return the absolute value of signed integer x.
fn w22_game_core_698884_g_abs(x: int) -> int =
  x < 0 ? (0 - x) : x;

/// Clamp integer x into the inclusive range [lo, hi].
fn w22_game_core_698884_g_clamp(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

/// Advance the deterministic game PRNG seed by one step.
fn w22_game_core_698884_g_next_seed(seed: int) -> int =
  let s = seed < 0 ? (0 - seed) : seed in
  let s2 = s % 1000003 in
  (s2 * 757 + 12347) % 1000003;

/// Hash header, tick, arena size, and player position fields.
fn w22_game_core_698884_g_hash_part1(ver: int, tick: int, aw: int, ah: int, px: int, py: int) -> int =
  let h0 = 17 in
  let h1 = (h0 * 31 + ver) % 1000000007 in
  let h2 = (h1 * 31 + tick) % 1000000007 in
  let h3 = (h2 * 31 + aw) % 1000000007 in
  let h4 = (h3 * 31 + ah) % 1000000007 in
  let h5 = (h4 * 31 + px) % 1000000007 in
  (h5 * 31 + py) % 1000000007;

/// Hash health, target position, and score onto a running hash accumulator.
fn w22_game_core_698884_g_hash_part2(h6: int, hp: int, tx: int, ty: int, score: int) -> int =
  let h7 = (h6 * 31 + hp) % 1000000007 in
  let h8 = (h7 * 31 + tx) % 1000000007 in
  let h9 = (h8 * 31 + ty) % 1000000007 in
  (h9 * 31 + score) % 1000000007;

/// Finalize the deterministic state hash with combo, seed, and collected count.
fn w22_game_core_698884_g_hash_fin(h10: int, combo: int, seed: int, cols: int) -> int =
  let h11 = (h10 * 31 + combo) % 1000000007 in
  let h12 = (h11 * 31 + seed) % 1000000007 in
  (h12 * 31 + cols) % 1000000007;

/// Check whether a movement axis input value v is within valid bounds.
fn w22_game_core_698884_g_valid_axis(v: int) -> int =
  (v == -1 || v == 0 || v == 1) ? 1 : 0;

/// Validate version, tick, arena dimensions, and player position bounds.
fn w22_game_core_698884_g_valid_geom(ver: int, tick: int, aw: int, ah: int, px: int, py: int) -> int =
  (ver == 2 &&
   tick >= 0 && tick <= 100000000 &&
   aw > 0 && aw <= 10000 &&
   ah > 0 && ah <= 10000 &&
   px >= 0 && px <= aw &&
   py >= 0 && py <= ah) ? 1 : 0;

/// Validate health and target position bounds against the arena dimensions.
fn w22_game_core_698884_g_valid_target(aw: int, ah: int, hp: int, tx: int, ty: int) -> int =
  (hp >= 0 && hp <= 100 &&
   tx >= 0 && tx <= aw &&
   ty >= 0 && ty <= ah) ? 1 : 0;

/// Validate score, combo, PRNG seed, and collected count bounds.
fn w22_game_core_698884_g_valid_meta(score: int, combo: int, seed: int, cols: int) -> int =
  (score >= 0 && score <= 100000000 &&
   combo >= 0 && combo <= 100000 &&
   seed >= 0 && seed < 1000003 &&
   cols >= 0 && cols <= 100000000) ? 1 : 0;

/// Write error status code into the output buffer and return it.
fn w22_game_core_698884_g_set_err(buf: ints, code: int) -> ints =
  ints_set(ints_set(buf, 1, code), 24, 0);

/// Write header, tick, arena size, and player x coordinate into buf.
fn w22_game_core_698884_g_write_state_head(buf: ints, ver: int, tick: int, aw: int, ah: int, px: int) -> ints =
  let b1 = ints_set(buf, 2, ver) in
  let b2 = ints_set(b1, 3, tick) in
  let b3 = ints_set(b2, 4, aw) in
  let b4 = ints_set(b3, 5, ah) in
  ints_set(b4, 6, px);

/// Write player y, health, target position, and score into buf.
fn w22_game_core_698884_g_write_state_body(buf: ints, py: int, hp: int, tx: int, ty: int, score: int) -> ints =
  let b1 = ints_set(buf, 7, py) in
  let b2 = ints_set(b1, 8, hp) in
  let b3 = ints_set(b2, 9, tx) in
  let b4 = ints_set(b3, 10, ty) in
  ints_set(b4, 11, score);

/// Write combo, seed, collected count, and state hash into buf.
fn w22_game_core_698884_g_write_state_tail(buf: ints, combo: int, seed: int, cols: int, hash: int) -> ints =
  let b1 = ints_set(buf, 12, combo) in
  let b2 = ints_set(b1, 13, seed) in
  let b3 = ints_set(b2, 14, cols) in
  ints_set(b3, 15, hash);

/// Emit arena and player graphics descriptors into buf.
fn w22_game_core_698884_g_write_gfx_arena(buf: ints, aw: int, ah: int, px: int, py: int, hp: int) -> ints =
  let b1 = ints_set(buf, 24, 3) in
  let b2 = ints_set(b1, 25, 1) in
  let b3 = ints_set(b2, 26, aw) in
  let b4 = ints_set(b3, 27, ah) in
  let b5 = ints_set(b4, 28, 2) in
  let b6 = ints_set(b5, 29, px) in
  let b7 = ints_set(b6, 30, py) in
  ints_set(b7, 31, hp);

/// Emit target graphics descriptors and hit flag into buf.
fn w22_game_core_698884_g_write_gfx_target(buf: ints, tx: int, ty: int, hit: int) -> ints =
  let b1 = ints_set(buf, 32, 3) in
  let b2 = ints_set(b1, 33, tx) in
  let b3 = ints_set(b2, 34, ty) in
  ints_set(b3, 35, hit == 1 ? 2 : 1);

/// Emit audio event fields derived from hit and combo counters.
fn w22_game_core_698884_g_write_audio(buf: ints, hit: int, combo: int) -> ints =
  let cnt = hit == 1 ? (combo >= 3 ? 2 : 1) : 0 in
  let ev = hit == 1 ? (combo >= 3 ? 102 : 101) : 0 in
  let vol = hit == 1 ? 80 : 0 in
  let raw_pitch = 440 + combo * 40 in
  let pitch = hit == 1 ? (raw_pitch > 1200 ? 1200 : raw_pitch) : 0 in
  let b1 = ints_set(buf, 40, cnt) in
  let b2 = ints_set(b1, 41, ev) in
  let b3 = ints_set(b2, 42, vol) in
  ints_set(b3, 43, pitch);

/// Execute one deterministic simulation tick over the state buffer.
fn w22_game_core_698884_g_do_step(buf: ints) -> ints =
  let dt = ints_get(buf, 16, 0) in
  let mx = ints_get(buf, 17, 99) in
  let my = ints_get(buf, 18, 99) in
  let act = ints_get(buf, 19, 99) in
  (dt <= 0 || dt > 100) ? w22_game_core_698884_g_set_err(buf, 2) :
  ((w22_game_core_698884_g_valid_axis(mx) == 0 || w22_game_core_698884_g_valid_axis(my) == 0 || (act != 0 && act != 1)) ? w22_game_core_698884_g_set_err(buf, 3) :
  (let ver = ints_get(buf, 2, 0) in
   let tick = ints_get(buf, 3, -1) in
   let aw = ints_get(buf, 4, 0) in
   let ah = ints_get(buf, 5, 0) in
   let px = ints_get(buf, 6, -1) in
   let py = ints_get(buf, 7, -1) in
   let hp = ints_get(buf, 8, -1) in
   let tx = ints_get(buf, 9, -1) in
   let ty = ints_get(buf, 10, -1) in
   let score = ints_get(buf, 11, -1) in
   let combo = ints_get(buf, 12, -1) in
   let seed = ints_get(buf, 13, -1) in
   let cols = ints_get(buf, 14, -1) in
   (w22_game_core_698884_g_valid_geom(ver, tick, aw, ah, px, py) & w22_game_core_698884_g_valid_target(aw, ah, hp, tx, ty) & w22_game_core_698884_g_valid_meta(score, combo, seed, cols)) == 0 ?
     w22_game_core_698884_g_set_err(buf, 4) :
   (let speed = act == 1 ? 2 : 1 in
    let step = (dt * speed) / 2 in
    let eff_step = step < 1 ? 1 : step in
    let npx = w22_game_core_698884_g_clamp(px + mx * eff_step, 0, aw) in
    let npy = w22_game_core_698884_g_clamp(py + my * eff_step, 0, ah) in
    let dx = w22_game_core_698884_g_abs(npx - tx) in
    let dy = w22_game_core_698884_g_abs(npy - ty) in
    let hit = (dx <= 24 && dy <= 24) ? 1 : 0 in
    let nseed1 = hit == 1 ? w22_game_core_698884_g_next_seed(seed) : seed in
    let nseed2 = hit == 1 ? w22_game_core_698884_g_next_seed(nseed1) : seed in
    let ntx = hit == 1 ? (nseed1 % (aw + 1)) : tx in
    let nty = hit == 1 ? (nseed2 % (ah + 1)) : ty in
    let ncombo = hit == 1 ? (combo + 1) : combo in
    let nscore = hit == 1 ? (score + 10 + ncombo * 2) : score in
    let ncols = hit == 1 ? (cols + 1) : cols in
    let ntick = tick + 1 in
    let nhash = w22_game_core_698884_g_hash_fin(w22_game_core_698884_g_hash_part2(w22_game_core_698884_g_hash_part1(ver, ntick, aw, ah, npx, npy), hp, ntx, nty, nscore), ncombo, nseed2, ncols) in
    let b_ok = ints_set(buf, 1, 0) in
    let b_st = w22_game_core_698884_g_write_state_tail(w22_game_core_698884_g_write_state_body(w22_game_core_698884_g_write_state_head(b_ok, ver, ntick, aw, ah, npx), npy, hp, ntx, nty, nscore), ncombo, nseed2, ncols, nhash) in
    let b_gfx = w22_game_core_698884_g_write_gfx_target(w22_game_core_698884_g_write_gfx_arena(b_st, aw, ah, npx, npy, hp), ntx, nty, hit) in
    let b_aud = w22_game_core_698884_g_write_audio(b_gfx, hit, ncombo) in
    let b_o1 = ints_set(b_aud, 48, hit) in
    let b_o2 = ints_set(b_o1, 49, eff_step) in
    let b_o3 = ints_set(b_o2, 50, nhash) in
    ints_set(b_o3, 51, dt))));

/// Validate magic, version, tick, coordinates, and score for a v1 snapshot.
fn w22_game_core_698884_g_valid_v1(magic: int, v1ver: int, v1tick: int, v1x: int, v1y: int, v1score: int) -> int =
  magic != 1446199601 ? 0 :
  (v1ver != 1 ? 0 :
  ((v1tick < 0 || v1tick > 100000000) ? 0 :
  ((v1x < 0 || v1x > 1000) ? 0 :
  ((v1y < 0 || v1y > 1000) ? 0 :
  ((v1score < 0 || v1score > 100000000) ? 0 : 1)))));

/// Migrate a validated v1 game state buffer to the v2 layout.
fn w22_game_core_698884_g_do_migrate_v1_to_v2(buf: ints) -> ints =
  let magic = ints_get(buf, 48, 0) in
  let v1ver = ints_get(buf, 49, 0) in
  let v1tick = ints_get(buf, 50, -1) in
  let v1x = ints_get(buf, 51, -1) in
  let v1y = ints_get(buf, 52, -1) in
  let v1score = ints_get(buf, 53, -1) in
  w22_game_core_698884_g_valid_v1(magic, v1ver, v1tick, v1x, v1y, v1score) == 0 ?
  w22_game_core_698884_g_set_err(buf, 5) :
  (let seed = w22_game_core_698884_g_next_seed(v1tick + v1score + 42) in
   let tx = (seed % 900) + 50 in
   let ty = (w22_game_core_698884_g_next_seed(seed) % 900) + 50 in
   let nhash = w22_game_core_698884_g_hash_fin(w22_game_core_698884_g_hash_part2(w22_game_core_698884_g_hash_part1(2, v1tick, 1000, 1000, v1x, v1y), 100, tx, ty, v1score), 0, seed, 0) in
   let b_ok = ints_set(buf, 1, 0) in
   let b_st = w22_game_core_698884_g_write_state_tail(w22_game_core_698884_g_write_state_body(w22_game_core_698884_g_write_state_head(b_ok, 2, v1tick, 1000, 1000, v1x), v1y, 100, tx, ty, v1score), 0, seed, 0, nhash) in
   let b_m1 = ints_set(b_st, 54, 2) in
   ints_set(b_m1, 55, 1));

/// Validate the incoming game state buffer and report any contract violation.
fn w22_game_core_698884_g_do_validate(buf: ints) -> ints =
  let ver = ints_get(buf, 2, 0) in
  let tick = ints_get(buf, 3, -1) in
  let aw = ints_get(buf, 4, 0) in
  let ah = ints_get(buf, 5, 0) in
  let px = ints_get(buf, 6, -1) in
  let py = ints_get(buf, 7, -1) in
  let hp = ints_get(buf, 8, -1) in
  let tx = ints_get(buf, 9, -1) in
  let ty = ints_get(buf, 10, -1) in
  let score = ints_get(buf, 11, -1) in
  let combo = ints_get(buf, 12, -1) in
  let seed = ints_get(buf, 13, -1) in
  let cols = ints_get(buf, 14, -1) in
  let got_hash = ints_get(buf, 15, -1) in
  let ok_s = (w22_game_core_698884_g_valid_geom(ver, tick, aw, ah, px, py) & w22_game_core_698884_g_valid_target(aw, ah, hp, tx, ty) & w22_game_core_698884_g_valid_meta(score, combo, seed, cols)) in
  let exp_hash = w22_game_core_698884_g_hash_fin(w22_game_core_698884_g_hash_part2(w22_game_core_698884_g_hash_part1(ver, tick, aw, ah, px, py), hp, tx, ty, score), combo, seed, cols) in
  (ok_s == 1 && got_hash == exp_hash) ?
    ints_set(ints_set(buf, 1, 0), 50, exp_hash) :
    w22_game_core_698884_g_set_err(buf, 4);

/// Run the built-in deterministic game core self-test into buf.
fn w22_game_core_698884_g_do_selftest(buf: ints) -> ints =
  let t1 = w22_game_core_698884_g_clamp(-5, 0, 1000) == 0 ? 1 : 0 in
  let t2 = w22_game_core_698884_g_clamp(1200, 0, 1000) == 1000 ? 1 : 0 in
  let t3 = w22_game_core_698884_g_valid_axis(-1) == 1 && w22_game_core_698884_g_valid_axis(2) == 0 ? 1 : 0 in
  let t4 = w22_game_core_698884_g_next_seed(42) == w22_game_core_698884_g_next_seed(42) ? 1 : 0 in
  let t5 = (w22_game_core_698884_g_valid_geom(2, 0, 1000, 1000, 500, 500) & w22_game_core_698884_g_valid_target(1000, 1000, 100, 520, 520) & w22_game_core_698884_g_valid_meta(0, 0, 42, 0)) == 1 ? 1 : 0 in
  let t6 = (w22_game_core_698884_g_valid_geom(1, 0, 1000, 1000, 500, 500) & w22_game_core_698884_g_valid_target(1000, 1000, 100, 520, 520) & w22_game_core_698884_g_valid_meta(0, 0, 42, 0)) == 0 ? 1 : 0 in
  let t7 = (w22_game_core_698884_g_valid_geom(2, 0, 1000, 1000, 1001, 500) & w22_game_core_698884_g_valid_target(1000, 1000, 100, 520, 520) & w22_game_core_698884_g_valid_meta(0, 0, 42, 0)) == 0 ? 1 : 0 in
  let h1 = w22_game_core_698884_g_hash_fin(w22_game_core_698884_g_hash_part2(w22_game_core_698884_g_hash_part1(2, 1, 1000, 1000, 10, 20), 100, 50, 60, 0), 0, 42, 0) in
  let h2 = w22_game_core_698884_g_hash_fin(w22_game_core_698884_g_hash_part2(w22_game_core_698884_g_hash_part1(2, 1, 1000, 1000, 10, 20), 100, 50, 60, 0), 0, 42, 0) in
  let h3 = w22_game_core_698884_g_hash_fin(w22_game_core_698884_g_hash_part2(w22_game_core_698884_g_hash_part1(2, 2, 1000, 1000, 10, 20), 100, 50, 60, 0), 0, 42, 0) in
  let t8 = (h1 == h2 && h1 != h3) ? 1 : 0 in
  let passed = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 in
  ints_set(ints_set(buf, 1, passed == 8 ? 0 : 1), 2, passed);

/// Dispatch the universal game exam command encoded in buf.
fn game_core(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ? w22_game_core_698884_g_do_step(buf) :
  (mode == 1 ? w22_game_core_698884_g_do_migrate_v1_to_v2(buf) :
  (mode == 2 ? w22_game_core_698884_g_do_validate(buf) :
  (mode == 3 ? w22_game_core_698884_g_do_selftest(buf) :
  w22_game_core_698884_g_set_err(buf, 1))));
