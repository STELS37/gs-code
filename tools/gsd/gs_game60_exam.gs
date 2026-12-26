// Owner-Locked Master Plan v2.0 Phase 4: Pure-GS Zero-Libc 60 FPS Headless Game-Loop Exam
// Fixed-timestep physics + AABB collision + state checksum over 1,000 frames
// Zero allocations per frame (single pre-allocated 64 KiB mmap arena), <16.67 ms/frame budget.

effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);

effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  wr_u32(w0, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

effect(mmap) fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

effect(mmap) fn wr_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c & 255) in
  off + 1 + (w & 0);

effect(mmap) fn put_u6(b:int, pos:int, x:int) -> int =
  let d5 = (x / 100000) % 10 in
  let d4 = (x / 10000) % 10 in
  let d3 = (x / 1000) % 10 in
  let d2 = (x / 100) % 10 in
  let d1 = (x / 10) % 10 in
  let d0 = x % 10 in
  let p5 = x >= 100000 ? wr_c(b, pos, 48 + d5) : pos in
  let p4 = x >= 10000 ? wr_c(b, p5, 48 + d4) : p5 in
  let p3 = x >= 1000 ? wr_c(b, p4, 48 + d3) : p4 in
  let p2 = x >= 100 ? wr_c(b, p3, 48 + d2) : p3 in
  let p1 = x >= 10 ? wr_c(b, p2, 48 + d1) : p2 in
  wr_c(b, p1, 48 + d0);

fn mix64(x:int) -> int =
  let h1 = (x ^ (x >> 30)) * 4658895280553007687 in
  let h2 = (h1 ^ (h1 >> 27)) * 1072578283113577629 in
  (h2 ^ (h2 >> 31)) & 9223372036854775807;

effect(mmap, clock_gettime) fn now_ns(b:int) -> int =
  let _r = sys_clock_gettime(1, b + 56000) in
  let sec = rd_u64(b + (_r & 0), 56000) in
  let nsec = rd_u64(b + (_r & 0), 56008) in
  sec * 1000000000 + nsec;

// Memory map (64 KiB):
// 0..4095:      64 entities x 64B (+0 x, +8 y, +16 vx, +24 vy, +32 hp, +40 score)
// 8192..16191:  1000 frame durations (ns, u64)
// 20480..20991: counters (+0 collisions, +8 max_ns, +16 sum_ns, +24 over_budget, +32 state_hash)
// 56000..56063: clock_gettime timespec
// 57344..57855: output scratch buffer

effect(mmap) fn ent_get(b:int, i:int, f:int) -> int =
  rd_u64(b, i * 64 + f);

effect(mmap) fn ent_set(b:int, i:int, f:int, v:int) -> int =
  wr_u64(b, i * 64 + f, v);

effect(mmap) fn init_ent_step(acc:int, i:int, b:int) -> int =
  let b1 = ent_set(b, i, 0, (i * 157) % 10000) in
  let b2 = ent_set(b1, i, 8, (i * 233) % 10000) in
  let b3 = ent_set(b2, i, 16, 17 + (i % 13)) in
  let b4 = ent_set(b3, i, 24, 11 + (i % 19)) in
  let b5 = ent_set(b4, i, 32, 100) in
  let b6 = ent_set(b5, i, 40, 0) in
  acc + (b6 & 0);

// Fixed-timestep physics + boundary bounce + AABB proximity collision against entity 0 (player)
effect(mmap) fn tick_ent(b:int, i:int) -> int =
  let x = ent_get(b, i, 0) in
  let y = ent_get(b, i, 8) in
  let vx = ent_get(b, i, 16) in
  let vy = ent_get(b, i, 24) in
  let nx0 = x + vx in
  let ny0 = y + vy in
  let nvx = nx0 >= 10000 ? (10000 - (nx0 - 10000)) : nx0 in
  let nx = nvx % 10000 in
  let ny = ny0 % 10000 in
  let px = ent_get(b, 0, 0) in
  let py = ent_get(b, 0, 8) in
  let dx = nx >= px ? (nx - px) : (px - nx) in
  let dy = ny >= py ? (ny - py) : (py - ny) in
  let hit = (i > 0 && dx < 640 && dy < 640) ? 1 : 0 in
  let b1 = ent_set(b, i, 0, nx) in
  let b2 = ent_set(b1, i, 8, ny) in
  let b3 = hit == 1 ? wr_u64(b2, 20480, rd_u64(b2, 20480) + 1) : b2 in
  mix64(nx ^ (ny << 1) ^ hit ^ i) + (b3 & 0);

// Update 8 entities per group (no nested iterate!)
effect(mmap) fn tick_grp(b:int, base:int) -> int =
  let h0 = tick_ent(b, base + 0) in
  let h1 = tick_ent(b + (h0 & 0), base + 1) in
  let h2 = tick_ent(b + (h1 & 0), base + 2) in
  let h3 = tick_ent(b + (h2 & 0), base + 3) in
  let h4 = tick_ent(b + (h3 & 0), base + 4) in
  let h5 = tick_ent(b + (h4 & 0), base + 5) in
  let h6 = tick_ent(b + (h5 & 0), base + 6) in
  let h7 = tick_ent(b + (h6 & 0), base + 7) in
  mix64(h0 ^ h1 ^ h2 ^ h3 ^ h4 ^ h5 ^ h6 ^ h7);

// One full 60 FPS fixed-timestep frame across all 64 entities
effect(mmap, clock_gettime) fn frame_step(acc_h:int, f:int, b:int) -> int =
  let t0 = now_ns(b) in
  let g0 = tick_grp(b + (t0 & 0), 0) in
  let g1 = tick_grp(b + (g0 & 0), 8) in
  let g2 = tick_grp(b + (g1 & 0), 16) in
  let g3 = tick_grp(b + (g2 & 0), 24) in
  let g4 = tick_grp(b + (g3 & 0), 32) in
  let g5 = tick_grp(b + (g4 & 0), 40) in
  let g6 = tick_grp(b + (g5 & 0), 48) in
  let g7 = tick_grp(b + (g6 & 0), 56) in
  let t1 = now_ns(b + (g7 & 0)) in
  let dt = t1 >= t0 ? (t1 - t0) : 0 in
  let b1 = wr_u64(b, 8192 + f * 8, dt) in
  let cur_max = rd_u64(b1, 20488) in
  let b2 = dt > cur_max ? wr_u64(b1, 20488, dt) : b1 in
  let b3 = wr_u64(b2, 20496, rd_u64(b2, 20496) + dt) in
  let b4 = dt >= 16670000 ? wr_u64(b3, 20504, rd_u64(b3, 20504) + 1) : b3 in
  mix64(acc_h ^ g0 ^ g1 ^ g2 ^ g3 ^ g4 ^ g5 ^ g6 ^ g7 ^ f) + (b4 & 0);

effect(write, mmap) fn emit_report(b:int, h:int, pass:int) -> int =
  let col = rd_u64(b, 20480) in
  let max_us = rd_u64(b, 20488) / 1000 in
  let avg_us = (rd_u64(b, 20496) / 1000) / 1000 in
  let over = rd_u64(b, 20504) in
  let hmod = h % 100000 in
  let base = 57344 in
  let p0 = wr_c(b, base, 71) in   // G
  let p1 = wr_c(b, p0, 54) in     // 6
  let p2 = wr_c(b, p1, 48) in     // 0
  let p3 = wr_c(b, p2, 32) in
  let p4 = wr_c(b, p3, 102) in    // f
  let p5 = wr_c(b, p4, 61) in
  let p6 = put_u6(b, p5, 1000) in
  let p7 = wr_c(b, p6, 32) in
  let p8 = wr_c(b, p7, 104) in    // h
  let p9 = wr_c(b, p8, 61) in
  let p10 = put_u6(b, p9, hmod) in
  let p11 = wr_c(b, p10, 32) in
  let p12 = wr_c(b, p11, 99) in   // c (collisions)
  let p13 = wr_c(b, p12, 61) in
  let p14 = put_u6(b, p13, col) in
  let p15 = wr_c(b, p14, 32) in
  let p16 = wr_c(b, p15, 97) in   // a (avg_us)
  let p17 = wr_c(b, p16, 61) in
  let p18 = put_u6(b, p17, avg_us) in
  let p19 = wr_c(b, p18, 32) in
  let p20 = wr_c(b, p19, 109) in  // m (max_us)
  let p21 = wr_c(b, p20, 61) in
  let p22 = put_u6(b, p21, max_us) in
  let p23 = wr_c(b, p22, 32) in
  let p24 = wr_c(b, p23, 111) in  // o (over_budget frames)
  let p25 = wr_c(b, p24, 61) in
  let p26 = put_u6(b, p25, over) in
  let p27 = wr_c(b, p26, 32) in
  let p28 = wr_c(b, p27, pass == 1 ? 80 : 70) in
  let p29 = wr_c(b, p28, 65) in
  let p30 = wr_c(b, p29, pass == 1 ? 83 : 73) in
  let p31 = wr_c(b, p30, pass == 1 ? 83 : 76) in
  let p32 = wr_c(b, p31, 10) in
  let _w = sys_write(pass == 1 ? 1 : 2, b + base, p32 - base) in
  0 + (_w & 0);

effect(write, clock_gettime, mmap, exit_group) fn run_exam(b:int) -> int =
  let _i = iterate(init_ent_step, 64, 0, b) in
  let h = iterate(frame_step, 1000, 1469598103934665603, b + (_i & 0)) in
  let over = rd_u64(b, 20504) in
  let col = rd_u64(b, 20480) in
  let pass = (over < 10 && col > 0 && h != 0) ? 1 : 0 in
  let _e = emit_report(b, h, pass) in
  (pass == 1 ? 0 : 1) + (_e & 0);

effect(write, clock_gettime, mmap, exit_group) fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let argc = cli_argc() in
  argc < 2 ? run_exam(b) :
  let a1 = cli_argv_ptr(1) in
  (buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 101 && buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 102) ?
    run_exam(b) :
    2;
