// Phase 4 GS Code Revolution: Pure-GS Zero-Libc 60 FPS (16,666 us) Game-Loop Skeleton
// Strictly pure-GS, zero .c, zero .s, zero heap allocations per frame (single 64 KiB mmap arena).
//
// Features:
// - Fixed timestep: DT_US = 16666 us (60 FPS), 600 ticks = 10s virtual time
// - Deterministic 16x16 tilemap (floor/wall/coin/hazard) + 16-entity table + 64-slot input ring
// - Dual serializable frame buffer: 16x16 ASCII viewport + 16x16 RGBA8888 + draw-command ring
// - Built-in 600-tick selftest: exact p99/avg/max latency, over_budget, state_hash & frame_hash
//
// Arena layout (65536 bytes):
//   0..255       : 16x16 tilemap (1 B/tile: 0=floor, 1=wall, 2=coin, 3=hazard)
//   1024..2047   : 16 entities x 64 B (+0 x, +8 y, +16 vx, +24 vy, +32 hp, +40 score, +48 kind, +56 flags)
//   2048..3071   : 64-slot deterministic input ring x 16 B (+0 dt_us, +4 dx, +8 dy, +12 act)
//   4096..4351   : 16x16 ASCII frame buffer (256 B)
//   4352..5375   : 16x16 RGBA8888 framebuffer (1024 B)
//   5376..5887   : draw-command buffer header + up to 31 cmds x 16 B
//   8192..12991  : 600 frame durations (u64 ns)
//   16384..16895 : counters (+0 ticks, +8 cols, +16 coins, +24 max_ns, +32 sum_ns, +40 over, +48 p99_ns, +56 state_h, +64 frame_h)
//   20480..20535 : top-7 frame durations for exact p99 (index 593 = 6th largest of 600)
//   56000..56063 : clock_gettime timespec
//   57344..59391 : stdout formatting buffer

/// Writes a 32-bit integer in little-endian order.
effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);

/// Writes a 64-bit integer in little-endian order.
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  wr_u32(w0, off + 4, (v >> 32) & 4294967295);

/// Reads a 32-bit integer in little-endian order.
effect(mmap) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Reads a 64-bit integer in little-endian order.
effect(mmap) fn rd_u64(b:int, off:int) -> int = buf_u64(b, off);

/// Writes a single byte into the output buffer.
effect(mmap) fn wr_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c & 255) in
  off + 1 + (w & 0);

/// Append the low eight decimal digits; values below 100000000 omit leading zeroes,
/// larger supplied nonnegative values retain the entire padded eight-digit suffix.
effect(mmap) fn put_u_chunk(b:int, pos:int, v:int) -> int =
  let d7 = (v / 10000000) % 10 in
  let d6 = (v / 1000000) % 10 in
  let d5 = (v / 100000) % 10 in
  let d4 = (v / 10000) % 10 in
  let d3 = (v / 1000) % 10 in
  let d2 = (v / 100) % 10 in
  let d1 = (v / 10) % 10 in
  let d0 = v % 10 in
  let p7 = v >= 10000000 ? wr_c(b, pos, 48 + d7) : pos in
  let p6 = v >= 1000000 ? wr_c(b, p7, 48 + d6) : p7 in
  let p5 = v >= 100000 ? wr_c(b, p6, 48 + d5) : p6 in
  let p4 = v >= 10000 ? wr_c(b, p5, 48 + d4) : p5 in
  let p3 = v >= 1000 ? wr_c(b, p4, 48 + d3) : p4 in
  let p2 = v >= 100 ? wr_c(b, p3, 48 + d2) : p3 in
  let p1 = v >= 10 ? wr_c(b, p2, 48 + d1) : p2 in
  wr_c(b, p1, 48 + d0);

/// Append canonical decimal ASCII for a nonnegative signed-i64; legacy negatives clamp to zero.
/// The caller provides 19 backed bytes. At most three eight-digit chunks are needed;
/// the highest is unpadded and each lower chunk is padded to exactly eight digits.
effect(mmap) fn put_u(b:int, pos:int, x:int) -> int =
  let v = x < 0 ? 0 : x in
  v < 100000000 ? put_u_chunk(b, pos, v) :
  let hi = v / 100000000 in
  let start = hi < 100000000 ? put_u_chunk(b, pos, hi) :
    let top = put_u_chunk(b, pos, hi / 100000000) in
    put_u_chunk(b, top, hi) in
  put_u_chunk(b, start, v);

/// Formats a 64-bit integer as 16 lowercase hexadecimal characters.
effect(mmap) fn put_hex64(b:int, pos:int, x:int) -> int =
  let d0 = (x >> 60) & 15 in let c0 = d0 < 10 ? 48 + d0 : 87 + d0 in
  let d1 = (x >> 56) & 15 in let c1 = d1 < 10 ? 48 + d1 : 87 + d1 in
  let d2 = (x >> 52) & 15 in let c2 = d2 < 10 ? 48 + d2 : 87 + d2 in
  let d3 = (x >> 48) & 15 in let c3 = d3 < 10 ? 48 + d3 : 87 + d3 in
  let d4 = (x >> 44) & 15 in let c4 = d4 < 10 ? 48 + d4 : 87 + d4 in
  let d5 = (x >> 40) & 15 in let c5 = d5 < 10 ? 48 + d5 : 87 + d5 in
  let d6 = (x >> 36) & 15 in let c6 = d6 < 10 ? 48 + d6 : 87 + d6 in
  let d7 = (x >> 32) & 15 in let c7 = d7 < 10 ? 48 + d7 : 87 + d7 in
  let d8 = (x >> 28) & 15 in let c8 = d8 < 10 ? 48 + d8 : 87 + d8 in
  let d9 = (x >> 24) & 15 in let c9 = d9 < 10 ? 48 + d9 : 87 + d9 in
  let d10 = (x >> 20) & 15 in let c10 = d10 < 10 ? 48 + d10 : 87 + d10 in
  let d11 = (x >> 16) & 15 in let c11 = d11 < 10 ? 48 + d11 : 87 + d11 in
  let d12 = (x >> 12) & 15 in let c12 = d12 < 10 ? 48 + d12 : 87 + d12 in
  let d13 = (x >> 8) & 15 in let c13 = d13 < 10 ? 48 + d13 : 87 + d13 in
  let d14 = (x >> 4) & 15 in let c14 = d14 < 10 ? 48 + d14 : 87 + d14 in
  let d15 = x & 15 in let c15 = d15 < 10 ? 48 + d15 : 87 + d15 in
  let p0 = wr_c(b, pos, c0) in
  let p1 = wr_c(b, p0, c1) in
  let p2 = wr_c(b, p1, c2) in
  let p3 = wr_c(b, p2, c3) in
  let p4 = wr_c(b, p3, c4) in
  let p5 = wr_c(b, p4, c5) in
  let p6 = wr_c(b, p5, c6) in
  let p7 = wr_c(b, p6, c7) in
  let p8 = wr_c(b, p7, c8) in
  let p9 = wr_c(b, p8, c9) in
  let p10 = wr_c(b, p9, c10) in
  let p11 = wr_c(b, p10, c11) in
  let p12 = wr_c(b, p11, c12) in
  let p13 = wr_c(b, p12, c13) in
  let p14 = wr_c(b, p13, c14) in
  wr_c(b, p14, c15);

/// Applies a 64-bit mixing hash function for deterministic state checksums.
fn w23_main_a3c913_mix64(x:int) -> int =
  let h1 = (x ^ (x >> 30)) * 4658895280553007687 in
  let h2 = (h1 ^ (h1 >> 27)) * 1072578283113577629 in
  (h2 ^ (h2 >> 31)) & 9223372036854775807;

/// Returns the current monotonic clock timestamp in nanoseconds.
effect(mmap, clock_gettime) fn now_ns(b:int) -> int =
  let _r = sys_clock_gettime(1, b + 56000) in
  let sec = rd_u64(b + (_r & 0), 56000) in
  let nsec = rd_u64(b + (_r & 0), 56008) in
  sec * 1000000000 + nsec;

// Tile helpers (16x16 map at offset 0)
/// Reads a map tile value at the given grid coordinates.
effect(mmap) fn tile_get(b:int, tx:int, ty:int) -> int =
  buf_byte(b, (ty & 15) * 16 + (tx & 15));

/// Writes a map tile value at the given grid coordinates.
effect(mmap) fn tile_set(b:int, tx:int, ty:int, v:int) -> int =
  let w = buf_set_byte(b, (ty & 15) * 16 + (tx & 15), v & 255) in
  b + (w & 0);

// Entity helpers (16 entities x 64 B at offset 1024)
/// Reads an entity field value by entity index and field offset.
effect(mmap) fn ent_get(b:int, i:int, f:int) -> int =
  rd_u64(b, 1024 + i * 64 + f);

/// Writes an entity field value by entity index and field offset.
effect(mmap) fn ent_set(b:int, i:int, f:int, v:int) -> int =
  wr_u64(b, 1024 + i * 64 + f, v);

// Init tilemap (walls on border, deterministic coins and hazards inside)
/// Initializes tile map cells recursively for the game arena.
effect(mmap) fn init_tile_step(acc:int, idx:int, b:int) -> int =
  let tx = idx & 15 in
  let ty = (idx >> 4) & 15 in
  let border = (tx == 0 || tx == 15 || ty == 0 || ty == 15) ? 1 : 0 in
  let pillar = ((tx == 5 || tx == 10) && (ty == 5 || ty == 10)) ? 1 : 0 in
  let coin = (border == 0 && pillar == 0 && ((tx * 7 + ty * 11) % 9 == 0)) ? 1 : 0 in
  let hazard = (border == 0 && pillar == 0 && coin == 0 && ((tx * 13 + ty * 5) % 17 == 0)) ? 1 : 0 in
  let tv = (border == 1 || pillar == 1) ? 1 : (coin == 1 ? 2 : (hazard == 1 ? 3 : 0)) in
  let w = buf_set_byte(b, idx, tv) in
  acc + (w & 0);

// Init 16 entities (entity 0 = player in center, others = actors)
/// Initializes simulated game entities recursively.
effect(mmap) fn init_ent_step(acc:int, i:int, b:int) -> int =
  let x = i == 0 ? 800 : 200 + ((i * 197) % 1200) in
  let y = i == 0 ? 800 : 200 + ((i * 251) % 1200) in
  let vx = i == 0 ? 23 : (11 + (i % 13)) in
  let vy = i == 0 ? 17 : (9 + (i % 11)) in
  let kind = i == 0 ? 1 : 2 in
  let b1 = ent_set(b, i, 0, x) in
  let b2 = ent_set(b1, i, 8, y) in
  let b3 = ent_set(b2, i, 16, vx) in
  let b4 = ent_set(b3, i, 24, vy) in
  let b5 = ent_set(b4, i, 32, 100) in
  let b6 = ent_set(b5, i, 40, 0) in
  let b7 = ent_set(b6, i, 48, kind) in
  let b8 = ent_set(b7, i, 56, 1) in
  acc + (b8 & 0);

// Init 64-slot deterministic input ring buffer at offset 2048 (dt_us=16666)
/// Initializes synthetic input events recursively.
effect(mmap) fn init_inp_step(acc:int, slot:int, b:int) -> int =
  let off = 2048 + slot * 16 in
  let dx = (slot % 3) - 1 in
  let dy = ((slot / 3) % 3) - 1 in
  let act = (slot & 7) == 0 ? 1 : 0 in
  let b1 = wr_u32(b, off, 16666) in
  let b2 = wr_u32(b1, off + 4, dx + 1) in
  let b3 = wr_u32(b2, off + 8, dy + 1) in
  let b4 = wr_u32(b3, off + 12, act) in
  acc + (b4 & 0);

// Fixed-timestep update for one entity in world space [100..1499] (tile = pos / 100)
/// Advances simulation state for a single entity.
effect(mmap) fn tick_ent(b:int, i:int, tick:int) -> int =
  let x = ent_get(b, i, 0) in
  let y = ent_get(b, i, 8) in
  let vx = ent_get(b, i, 16) in
  let vy = ent_get(b, i, 24) in
  let inp_off = 2048 + (tick & 63) * 16 in
  let idx_dx = i == 0 ? (rd_u32(b, inp_off + 4) - 1) : 0 in
  let idx_dy = i == 0 ? (rd_u32(b, inp_off + 8) - 1) : 0 in
  let nx0 = x + vx + idx_dx * 7 in
  let ny0 = y + vy + idx_dy * 5 in
  // Reflect inside [100..1499]
  let nx = nx0 < 100 ? (200 - nx0) : (nx0 > 1499 ? (2998 - nx0) : nx0) in
  let ny = ny0 < 100 ? (200 - ny0) : (ny0 > 1499 ? (2998 - ny0) : ny0) in
  let nvx = (nx0 < 100 || nx0 > 1499) ? (0 - vx) : vx in
  let nvy = (ny0 < 100 || ny0 > 1499) ? (0 - vy) : vy in
  // Tile lookup & collision (wall = bounce back, coin = collect, hazard = hp-1)
  let tx = (nx / 100) & 15 in
  let ty = (ny / 100) & 15 in
  let tv = tile_get(b, tx, ty) in
  let fx = tv == 1 ? x : nx in
  let fy = tv == 1 ? y : ny in
  let fvx = tv == 1 ? (0 - nvx) : nvx in
  let fvy = tv == 1 ? (0 - nvy) : nvy in
  let got_coin = (i == 0 && tv == 2) ? 1 : 0 in
  let b0 = got_coin == 1 ? tile_set(b, tx, ty, 0) : b in
  let b1 = got_coin == 1 ? wr_u64(b0, 16400, rd_u64(b0, 16400) + 1) : b0 in
  let hp = ent_get(b1, i, 32) in
  let nhp = (tv == 3 && hp > 1) ? (hp - 1) : hp in
  let score = ent_get(b1, i, 40) + got_coin * 10 in
  // AABB proximity collision against player (entity 0)
  let px = ent_get(b1, 0, 0) in
  let py = ent_get(b1, 0, 8) in
  let dx = fx >= px ? (fx - px) : (px - fx) in
  let dy = fy >= py ? (fy - py) : (py - fy) in
  let hit = (i > 0 && dx < 120 && dy < 120) ? 1 : 0 in
  let b2 = hit == 1 ? wr_u64(b1, 16392, rd_u64(b1, 16392) + 1) : b1 in
  let b3 = ent_set(b2, i, 0, fx) in
  let b4 = ent_set(b3, i, 8, fy) in
  let b5 = ent_set(b4, i, 16, fvx) in
  let b6 = ent_set(b5, i, 24, fvy) in
  let b7 = ent_set(b6, i, 32, nhp) in
  let b8 = ent_set(b7, i, 40, score) in
  w23_main_a3c913_mix64(fx ^ (fy << 1) ^ (nhp << 2) ^ (score << 3) ^ hit ^ i) + (b8 & 0);

// Update 8 entities per group (no nested iterate)
/// Advances simulation state for a group of entities.
effect(mmap) fn tick_grp(b:int, base:int, tick:int) -> int =
  let h0 = tick_ent(b, base + 0, tick) in
  let h1 = tick_ent(b + (h0 & 0), base + 1, tick) in
  let h2 = tick_ent(b + (h1 & 0), base + 2, tick) in
  let h3 = tick_ent(b + (h2 & 0), base + 3, tick) in
  let h4 = tick_ent(b + (h3 & 0), base + 4, tick) in
  let h5 = tick_ent(b + (h4 & 0), base + 5, tick) in
  let h6 = tick_ent(b + (h5 & 0), base + 6, tick) in
  let h7 = tick_ent(b + (h6 & 0), base + 7, tick) in
  w23_main_a3c913_mix64(h0 ^ h1 ^ h2 ^ h3 ^ h4 ^ h5 ^ h6 ^ h7);

// Serialize tilemap into 16x16 ASCII (offset 4096) and 16x16 RGBA8888 (offset 4352)
/// Renders a row of map tiles into the ASCII frame buffer.
effect(mmap) fn render_tile_step(acc:int, idx:int, b:int) -> int =
  let tv = buf_byte(b, idx) in
  let ch = tv == 1 ? 35 : (tv == 2 ? 42 : (tv == 3 ? 94 : 46)) in // # * ^ .
  let w0 = buf_set_byte(b, 4096 + idx, ch) in
  let rgba = tv == 1 ? 4284703844 : (tv == 2 ? 4294956800 : (tv == 3 ? 4293932070 : 4279308561)) in
  let b1 = wr_u32(b + (w0 & 0), 4352 + idx * 4, rgba) in
  w23_main_a3c913_mix64(acc ^ ch ^ rgba ^ idx) + (b1 & 0);

// Stamp one entity onto ASCII + RGBA8888 + command buffer (offset 5376 + 16*(i+1))
/// Draws an entity marker into the ASCII frame buffer.
effect(mmap) fn render_ent(b:int, i:int) -> int =
  let x = ent_get(b, i, 0) in
  let y = ent_get(b, i, 8) in
  let tx = (x / 100) & 15 in
  let ty = (y / 100) & 15 in
  let idx = ty * 16 + tx in
  let ch = i == 0 ? 64 : 111 in // '@' player, 'o' actor
  let rgba = i == 0 ? 4282924800 : 4282682111 in // green / blue
  let w0 = buf_set_byte(b, 4096 + idx, ch) in
  let b1 = wr_u32(b + (w0 & 0), 4352 + idx * 4, rgba) in
  let coff = 5376 + 16 + i * 16 in
  let b2 = wr_u32(b1, coff, i == 0 ? 1 : 2) in
  let b3 = wr_u32(b2, coff + 4, tx) in
  let b4 = wr_u32(b3, coff + 8, ty) in
  let b5 = wr_u32(b4, coff + 12, rgba) in
  w23_main_a3c913_mix64(idx ^ ch ^ rgba ^ i) + (b5 & 0);

// Serialize full frame + draw-command header
/// Renders the complete game arena and entities into the frame buffer.
effect(mmap) fn render_frame(b:int, tick:int) -> int =
  let b0 = wr_u32(b, 5376, 1196444465) in // 'G4FM' magic
  let b1 = wr_u32(b0, 5380, tick) in
  let b2 = wr_u32(b1, 5384, 16) in         // width=16, height=16 implicit
  let b3 = wr_u32(b2, 5388, 16) in         // 16 entity draw cmds
  let h0 = render_ent(b3, 0) in
  let h1 = render_ent(b3 + (h0 & 0), 1) in
  let h2 = render_ent(b3 + (h1 & 0), 2) in
  let h3 = render_ent(b3 + (h2 & 0), 3) in
  let h4 = render_ent(b3 + (h3 & 0), 4) in
  let h5 = render_ent(b3 + (h4 & 0), 5) in
  let h6 = render_ent(b3 + (h5 & 0), 6) in
  let h7 = render_ent(b3 + (h6 & 0), 7) in
  let h8 = render_ent(b3 + (h7 & 0), 8) in
  let h9 = render_ent(b3 + (h8 & 0), 9) in
  let h10 = render_ent(b3 + (h9 & 0), 10) in
  let h11 = render_ent(b3 + (h10 & 0), 11) in
  let h12 = render_ent(b3 + (h11 & 0), 12) in
  let h13 = render_ent(b3 + (h12 & 0), 13) in
  let h14 = render_ent(b3 + (h13 & 0), 14) in
  let h15 = render_ent(b3 + (h14 & 0), 15) in
  w23_main_a3c913_mix64(tick ^ h0 ^ h1 ^ h2 ^ h3 ^ h4 ^ h5 ^ h6 ^ h7 ^ h8 ^ h9 ^ h10 ^ h11 ^ h12 ^ h13 ^ h14 ^ h15);

// Insert sample duration into descending top-7 array at offset 20480 (index 6 = exact p99 of 600)
/// Inserts a frame latency sample into the top-7 tracking array.
effect(mmap) fn top7_insert(b:int, dt:int) -> int =
  let v0 = rd_u64(b, 20480) in
  let v1 = rd_u64(b, 20488) in
  let v2 = rd_u64(b, 20496) in
  let v3 = rd_u64(b, 20504) in
  let v4 = rd_u64(b, 20512) in
  let v5 = rd_u64(b, 20520) in
  let v6 = rd_u64(b, 20528) in
  let b1 = dt > v0 ?
    wr_u64(wr_u64(wr_u64(wr_u64(wr_u64(wr_u64(wr_u64(b, 20480, dt), 20488, v0), 20496, v1), 20504, v2), 20512, v3), 20520, v4), 20528, v5) :
  dt > v1 ?
    wr_u64(wr_u64(wr_u64(wr_u64(wr_u64(wr_u64(b, 20488, dt), 20496, v1), 20504, v2), 20512, v3), 20520, v4), 20528, v5) :
  dt > v2 ?
    wr_u64(wr_u64(wr_u64(wr_u64(wr_u64(b, 20496, dt), 20504, v2), 20512, v3), 20520, v4), 20528, v5) :
  dt > v3 ?
    wr_u64(wr_u64(wr_u64(wr_u64(b, 20504, dt), 20512, v3), 20520, v4), 20528, v5) :
  dt > v4 ?
    wr_u64(wr_u64(wr_u64(b, 20512, dt), 20520, v4), 20528, v5) :
  dt > v5 ?
    wr_u64(wr_u64(b, 20520, dt), 20528, v5) :
  dt > v6 ?
    wr_u64(b, 20528, dt) : b;
  b1;

// One deterministic 60 FPS frame tick
/// Executes one game-loop tick, render, and hash step.
effect(mmap, clock_gettime) fn frame_step(acc_h:int, tick:int, b:int) -> int =
  let t0 = now_ns(b) in
  let g0 = tick_grp(b + (t0 & 0), 0, tick) in
  let g1 = tick_grp(b + (g0 & 0), 8, tick) in
  let rf = render_frame(b + (g1 & 0), tick) in
  let t1 = now_ns(b + (rf & 0)) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let b1 = wr_u64(b, 8192 + tick * 8, dt) in
  let b2 = top7_insert(b1, dt) in
  let cur_max = rd_u64(b2, 16408) in
  let b3 = dt > cur_max ? wr_u64(b2, 16408, dt) : b2 in
  let b4 = wr_u64(b3, 16416, rd_u64(b3, 16416) + dt) in
  let b5 = dt >= 16666000 ? wr_u64(b4, 16424, rd_u64(b4, 16424) + 1) : b4 in
  let b6 = wr_u64(b5, 16384, tick + 1) in
  w23_main_a3c913_mix64(acc_h ^ g0 ^ g1 ^ rf ^ tick) + (b6 & 0);

// Hash final serialized RGBA8888 + ASCII + command buffer
/// Folds one frame buffer segment into the running frame hash.
effect(mmap) fn hash_frame_step(acc:int, idx:int, b:int) -> int =
  let w = rd_u32(b, 4096 + idx * 4) in
  w23_main_a3c913_mix64(acc ^ w ^ idx);

/// Writes one rendered ASCII frame row to stdout.
effect(write, mmap) fn emit_ascii_row(b:int, row:int) -> int =
  let _w = sys_write(1, b + 4096 + row * 16, 16) in
  let nl = buf_set_byte(b, 57344, 10) in
  let _n = sys_write(1, b + 57344 + (nl & 0), 1) in
  0 + ((_w + _n) & 0);

/// Writes the complete rendered ASCII frame to stdout.
effect(write, mmap) fn emit_ascii_frame(b:int) -> int =
  let r0 = emit_ascii_row(b, 0) in
  let r1 = emit_ascii_row(b + (r0 & 0), 1) in
  let r2 = emit_ascii_row(b + (r1 & 0), 2) in
  let r3 = emit_ascii_row(b + (r2 & 0), 3) in
  let r4 = emit_ascii_row(b + (r3 & 0), 4) in
  let r5 = emit_ascii_row(b + (r4 & 0), 5) in
  let r6 = emit_ascii_row(b + (r5 & 0), 6) in
  let r7 = emit_ascii_row(b + (r6 & 0), 7) in
  let r8 = emit_ascii_row(b + (r7 & 0), 8) in
  let r9 = emit_ascii_row(b + (r8 & 0), 9) in
  let r10 = emit_ascii_row(b + (r9 & 0), 10) in
  let r11 = emit_ascii_row(b + (r10 & 0), 11) in
  let r12 = emit_ascii_row(b + (r11 & 0), 12) in
  let r13 = emit_ascii_row(b + (r12 & 0), 13) in
  let r14 = emit_ascii_row(b + (r13 & 0), 14) in
  let r15 = emit_ascii_row(b + (r14 & 0), 15) in
  0 + ((r0+r1+r2+r3+r4+r5+r6+r7+r8+r9+r10+r11+r12+r13+r14+r15) & 0);

/// Formats and prints the game-loop performance and checksum report.
effect(write, mmap) fn emit_report(b:int, state_h:int, frame_h:int, pass:int) -> int =
  let ticks = rd_u64(b, 16384) in
  let cols = rd_u64(b, 16392) in
  let coins = rd_u64(b, 16400) in
  let max_us = rd_u64(b, 16408) / 1000 in
  let avg_us = (rd_u64(b, 16416) / 600) / 1000 in
  let over = rd_u64(b, 16424) in
  let p99_us = rd_u64(b, 20528) / 1000 in
  let base = 57344 in
  // "GL60 dt=16666 ticks=600 avg_us=... p99_us=... max_us=... over=... cols=... coins=... state_h=... frame_h=... PASS\n"
  let p = wr_c(b, base, 71) in
  let p = wr_c(b, p, 76) in
  let p = wr_c(b, p, 54) in
  let p = wr_c(b, p, 48) in
  let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 100) in let p = wr_c(b, p, 116) in let p = wr_c(b, p, 61) in let p = put_u(b, p, 16666) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 116) in let p = wr_c(b, p, 61) in let p = put_u(b, p, ticks) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 97) in let p = wr_c(b, p, 118) in let p = wr_c(b, p, 103) in let p = wr_c(b, p, 61) in let p = put_u(b, p, avg_us) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 112) in let p = wr_c(b, p, 57) in let p = wr_c(b, p, 57) in let p = wr_c(b, p, 61) in let p = put_u(b, p, p99_us) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 109) in let p = wr_c(b, p, 97) in let p = wr_c(b, p, 120) in let p = wr_c(b, p, 61) in let p = put_u(b, p, max_us) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 111) in let p = wr_c(b, p, 118) in let p = wr_c(b, p, 101) in let p = wr_c(b, p, 114) in let p = wr_c(b, p, 61) in let p = put_u(b, p, over) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 99) in let p = wr_c(b, p, 111) in let p = wr_c(b, p, 108) in let p = wr_c(b, p, 61) in let p = put_u(b, p, cols) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 99) in let p = wr_c(b, p, 111) in let p = wr_c(b, p, 105) in let p = wr_c(b, p, 110) in let p = wr_c(b, p, 61) in let p = put_u(b, p, coins) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 115) in let p = wr_c(b, p, 104) in let p = wr_c(b, p, 61) in let p = put_hex64(b, p, state_h) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, 102) in let p = wr_c(b, p, 104) in let p = wr_c(b, p, 61) in let p = put_hex64(b, p, frame_h) in let p = wr_c(b, p, 32) in
  let p = wr_c(b, p, pass == 1 ? 80 : 70) in
  let p = wr_c(b, p, 65) in
  let p = wr_c(b, p, pass == 1 ? 83 : 73) in
  let p = wr_c(b, p, pass == 1 ? 83 : 76) in
  let p = wr_c(b, p, 10) in
  let _w = sys_write(pass == 1 ? 1 : 2, b + base, p - base) in
  0 + (_w & 0);

/// Runs the configured number of fixed-step game loop frames.
effect(write, clock_gettime, mmap, exit_group) fn run_loop(b:int, show_frame:int) -> int =
  let _t = iterate(init_tile_step, 256, 0, b) in
  let _e = iterate(init_ent_step, 16, 0, b + (_t & 0)) in
  let _i = iterate(init_inp_step, 64, 0, b + (_e & 0)) in
  let _r0 = iterate(render_tile_step, 256, 1469598103934665603, b + (_i & 0)) in
  let state_h = iterate(frame_step, 600, 1469598103934665603, b + (_r0 & 0)) in
  let _r1 = iterate(render_tile_step, 256, 1469598103934665603, b + (state_h & 0)) in
  let _rf = render_frame(b + (_r1 & 0), 600) in
  let frame_h = iterate(hash_frame_step, 448, 1469598103934665603, b + (_rf & 0)) in
  let b1 = wr_u64(b, 16432, rd_u64(b, 20528)) in
  let b2 = wr_u64(b1, 16440, state_h) in
  let b3 = wr_u64(b2, 16448, frame_h) in
  let over = rd_u64(b3, 16424) in
  let p99_ns = rd_u64(b3, 20528) in
  let cols = rd_u64(b3, 16392) in
  let pass = (over == 0 && p99_ns < 16666000 && cols > 0 && state_h != 0 && frame_h != 0) ? 1 : 0 in
  let _af = show_frame == 1 ? emit_ascii_frame(b3) : 0 in
  let _rep = emit_report(b3 + (_af & 0), state_h, frame_h, pass) in
  (pass == 1 ? 0 : 1) + (_rep & 0);

/// Bounded C-string length helper for safe u64 CLI flag matching.
fn gl_cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : (0 - 1));

/// Entry point for the pure-GS game-loop benchmark and demo.
effect(write, clock_gettime, mmap, exit_group) fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let argc = cli_argc() in
  argc < 2 ? run_loop(b, 0) :
  let a1 = cli_argv_ptr(1) in
  let a1_len = a1 == 0 ? (0 - 1) : iterate(gl_cstr_len_step, 16, 0 - 1, a1) in
  (a1_len == 10 && buf_u64(a1, 0) == 7310580710873705773 && buf_u64(a1, 3) == 32777976880196709) ?
    run_loop(b, 0) :
  (a1_len == 7 && buf_u64(a1, 0) == 28549237946330413) ?
    run_loop(b, 1) :
    2;
