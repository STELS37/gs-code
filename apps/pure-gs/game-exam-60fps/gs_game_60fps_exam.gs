// apps/pure-gs/game-exam-60fps/gs_game_60fps_exam.gs
// Phase 4 Product B: 60 FPS Deterministic Game Engine Exam (Zero-Libc Pure-GS)
// 600 fixed-timestep frames (10.0s @ 60 Hz), 64 physics entities (Q16.16 kinematics + elastic bounce),
// 320x180 RGBA software framebuffer rasterizer (57,600 px) + bit-exact 64-bit frame hash.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn w28_g60_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes the low 8 bits of v into buffer b at offset o.
effect(mmap) fn w28_g60_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// Reads a little-endian 64-bit integer from buffer b at offset o.
effect(mmap) fn w28_g60_rd64(b:int, o:int) -> int =
  w28_g60_ub(b, o) | (w28_g60_ub(b, o + 1) << 8) | (w28_g60_ub(b, o + 2) << 16) | (w28_g60_ub(b, o + 3) << 24) |
  (w28_g60_ub(b, o + 4) << 32) | (w28_g60_ub(b, o + 5) << 40) | (w28_g60_ub(b, o + 6) << 48) | (w28_g60_ub(b, o + 7) << 56);

/// Writes a little-endian 64-bit integer v into buffer b at offset o.
effect(mmap) fn w28_g60_wr64(b:int, o:int, v:int) -> int =
  (w28_g60_sb(b, o, v & 255) + w28_g60_sb(b, o + 1, (v >> 8) & 255) +
   w28_g60_sb(b, o + 2, (v >> 16) & 255) + w28_g60_sb(b, o + 3, (v >> 24) & 255) +
   w28_g60_sb(b, o + 4, (v >> 32) & 255) + w28_g60_sb(b, o + 5, (v >> 40) & 255) +
   w28_g60_sb(b, o + 6, (v >> 48) & 255) + w28_g60_sb(b, o + 7, (v >> 56) & 255)) & 0;

/// Writes a little-endian 32-bit integer v into buffer b at offset o.
effect(mmap) fn w28_g60_wr32(b:int, o:int, v:int) -> int =
  (w28_g60_sb(b, o, v & 255) + w28_g60_sb(b, o + 1, (v >> 8) & 255) +
   w28_g60_sb(b, o + 2, (v >> 16) & 255) + w28_g60_sb(b, o + 3, (v >> 24) & 255)) & 0;

// Arena (512 KiB):
//   0..4095       : scratch / stats / output
//   4096..6143    : 64 entities * 32 B (x, y, vx, vy in Q8.8 fixed-point; bounds: x in 0..79872 (312<<8), y in 0..44032 (172<<8))
//   8192..238591  : 320x180x4 = 230,400 B RGBA framebuffer

/// Initializes one entity state slot in exam memory.
effect(mmap) fn w28_g60_init_ent_step(acc:int, i:int, mem:int) -> int =
  let e = mem + 4096 + i * 32 in
  let x = ((i * 37) % 280 + 16) << 8 in
  let y = ((i * 23) % 140 + 16) << 8 in
  let vx = ((i % 7) - 3) * 96 + 48 in
  let vy = ((i % 5) - 2) * 80 in
  let u = w28_g60_wr64(e, 0, x) + w28_g60_wr64(e, 8, y) + w28_g60_wr64(e, 16, vx) + w28_g60_wr64(e, 24, vy) in
  acc + (u & 0);

// Rasterize 4x4 sprite at (px, py) into 320x180 RGBA framebuffer
/// Draws one horizontal sprite pixel row into framebuffer fb at (px, py).
effect(mmap) fn draw_row(fb:int, px:int, py:int, col:int) -> int =
  let off = (py * 320 + px) * 4 in
  (w28_g60_wr32(fb, off, col) + w28_g60_wr32(fb, off + 4, col) + w28_g60_wr32(fb, off + 8, col) + w28_g60_wr32(fb, off + 12, col)) & 0;

/// Draws a 2D sprite block into framebuffer fb at (px, py) with color col.
effect(mmap) fn draw_sprite(fb:int, px:int, py:int, col:int) -> int =
  (draw_row(fb, px, py, col) + draw_row(fb, px, py + 1, col) +
   draw_row(fb, px, py + 2, col) + draw_row(fb, px, py + 3, col)) & 0;

// Physics + raster step for entity i (fixed dt = 1/60s, gravity = +12 Q8.8/frame)
/// Advances one entity simulation tick and folds its state into hash h.
effect(mmap) fn ent_step(h:int, i:int, mem:int) -> int =
  let e = mem + 4096 + i * 32 in
  let x = w28_g60_rd64(e, 0) in
  let y = w28_g60_rd64(e, 8) in
  let vx = w28_g60_rd64(e, 16) in
  let vy = w28_g60_rd64(e, 24) + 12 in
  let nx0 = x + vx in
  let ny0 = y + vy in
  let nvx = (nx0 < 0 || nx0 > 79872) ? (0 - vx) : vx in
  let nx = nx0 < 0 ? 0 : (nx0 > 79872 ? 79872 : nx0) in
  let nvy = (ny0 < 0 || ny0 > 44032) ? (0 - ((vy * 15) / 16)) : vy in
  let ny = ny0 < 0 ? 0 : (ny0 > 44032 ? 44032 : ny0) in
  let uw = w28_g60_wr64(e, 0, nx) + w28_g60_wr64(e, 8, ny) + w28_g60_wr64(e, 16, nvx) + w28_g60_wr64(e, 24, nvy) in
  let px = (nx >> 8) & 511 in
  let py = (ny >> 8) & 255 in
  let col = (255 << 24) | (((i * 29) & 255) << 16) | (((i * 53) & 255) << 8) | ((i * 97) & 255) in
  let ud = draw_sprite(mem + 8192, px, py, col) in
  (((h ^ ((nx << 16) | ny)) * 1099511628211) & 9223372036854775807) + ((uw + ud) & 0);

// Sample 64 framebuffer words per frame into rolling deterministic frame hash
/// Folds one framebuffer pixel word into running frame hash h.
effect(mmap) fn fb_hash_step(h:int, i:int, mem:int) -> int =
  let w = w28_g60_rd64(mem + 8192, i * 3584) in
  ((h ^ w) * 1099511628211) & 9223372036854775807;

/// Runs one simulated 60fps exam frame and updates checksum h.
effect(mmap) fn w28_g60_frame_step(h:int, f:int, mem:int) -> int =
  let h1 = iterate(ent_step, 64, h ^ f, mem) in
  iterate(fb_hash_step, 64, h1, mem);

effect(mmap, time, clock_gettime)
/// Converts a timespec pointer ts to microseconds.
fn w23_gs_game_60fps_exam_d84a64_now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  w28_g60_rd64(ts, 0) * 1000000 + (w28_g60_rd64(ts, 8) / 1000) + (r & 0);

/// Converts a 4-bit nibble n (0..15) to its lowercase ASCII hex byte.
effect(mmap) fn w28_g60_hex_ch(n:int) -> int =
  let d = n & 15 in d < 10 ? (48 + d) : (87 + d);

/// Writes one hex nibble of the 64-bit value into memory buffer.
effect(mmap) fn w28_g60_fmt_hex16_step(pos:int, i:int, mem:int) -> int =
  let dst = w28_g60_rd64(mem, 128) in
  let v = w28_g60_rd64(mem, 136) in
  let u = w28_g60_sb(dst, pos, w28_g60_hex_ch(v >> ((15 - i) * 4))) in
  pos + 1 + (u & 0);

/// Appends a 16-digit lowercase hex representation of v at dst + pos.
effect(mmap) fn w28_g60_append_hex16(mem:int, dst:int, pos:int, v:int) -> int =
  let u = w28_g60_wr64(mem, 128, dst) + w28_g60_wr64(mem, 136, v) in
  iterate(w28_g60_fmt_hex16_step, 16, pos + (u & 0), mem);

/// Extracts one decimal digit during integer-to-ASCII conversion.
effect(mmap) fn w28_g60_dec_step(st:int, i:int, mem:int) -> int =
  let v = st >> 8 in
  let c = st & 255 in
  (v == 0 && c > 0) ? st : (
    let d = v - (v / 10) * 10 in
    let u = w28_g60_sb(mem + 512, c, 48 + d) in
    ((v / 10) << 8) | (c + 1) + (u & 0)
  );

/// Reverses extracted decimal digits into forward ASCII order.
effect(mmap) fn w28_g60_rev_step(acc:int, i:int, mem:int) -> int =
  let dst = w28_g60_rd64(mem, 256) in
  let cnt = w28_g60_rd64(mem, 264) in
  acc + w28_g60_sb(dst, i, w28_g60_ub(mem + 512, cnt - 1 - i));

/// Appends unsigned decimal integer val at dst + pos.
effect(mmap) fn w28_g60_append_dec(mem:int, dst:int, pos:int, val:int) -> int =
  let v = val < 0 ? 0 : val in
  let st = iterate(w28_g60_dec_step, 18, v << 8, mem) in
  let cnt = st & 255 in
  let u = w28_g60_wr64(mem, 256, dst + pos) + w28_g60_wr64(mem, 264, cnt) in
  let r = iterate(w28_g60_rev_step, cnt, 0 + (u & 0), mem) in
  pos + cnt + (r & 0);

effect(mmap, time, clock_gettime, write, exit_group)
/// Runs the 60fps game loop benchmark and emits checksum and timing report.
fn main(unused:int) -> int =
  let mem = sys_mmap_rw(524288) in
  mem <= 0 ? sys_exit(1) : (
    let ui = iterate(w28_g60_init_ent_step, 64, 0, mem) in
    let t0 = w23_gs_game_60fps_exam_d84a64_now_us(mem + 64) in
    let fhash = iterate(w28_g60_frame_step, 600, 2166136261 + (ui & 0), mem) in
    let t1 = w23_gs_game_60fps_exam_d84a64_now_us(mem + 80) in
    let el = t1 - t0 in
    let el_safe = el <= 0 ? 1 : el in
    let avg_us = el_safe / 600 in
    let fps = (600 * 1000000) / el_safe in
    // Fail-closed 60 FPS exam: must sustain >= 60 FPS (avg_frame_us < 16666)
    avg_us >= 16666 ? sys_exit(2) : (
      let o = mem + 1024 in
      // "GS_GAME_60FPS_PASS frames=600 entities=64 res=320x180 elapsed_us="
      let h0 = w28_g60_sb(o, 0, 71) + w28_g60_sb(o, 1, 83) + w28_g60_sb(o, 2, 95) + w28_g60_sb(o, 3, 71) +
               w28_g60_sb(o, 4, 65) + w28_g60_sb(o, 5, 77) + w28_g60_sb(o, 6, 69) + w28_g60_sb(o, 7, 95) +
               w28_g60_sb(o, 8, 54) + w28_g60_sb(o, 9, 48) + w28_g60_sb(o, 10, 70) + w28_g60_sb(o, 11, 80) +
               w28_g60_sb(o, 12, 83) + w28_g60_sb(o, 13, 95) + w28_g60_sb(o, 14, 80) + w28_g60_sb(o, 15, 65) +
               w28_g60_sb(o, 16, 83) + w28_g60_sb(o, 17, 83) + w28_g60_sb(o, 18, 32) + w28_g60_sb(o, 19, 102) +
               w28_g60_sb(o, 20, 114) + w28_g60_sb(o, 21, 97) + w28_g60_sb(o, 22, 109) + w28_g60_sb(o, 23, 101) +
               w28_g60_sb(o, 24, 115) + w28_g60_sb(o, 25, 61) + w28_g60_sb(o, 26, 54) + w28_g60_sb(o, 27, 48) +
               w28_g60_sb(o, 28, 48) + w28_g60_sb(o, 29, 32) + w28_g60_sb(o, 30, 101) + w28_g60_sb(o, 31, 110) +
               w28_g60_sb(o, 32, 116) + w28_g60_sb(o, 33, 105) + w28_g60_sb(o, 34, 116) + w28_g60_sb(o, 35, 105) +
               w28_g60_sb(o, 36, 101) + w28_g60_sb(o, 37, 115) + w28_g60_sb(o, 38, 61) + w28_g60_sb(o, 39, 54) +
               w28_g60_sb(o, 40, 52) + w28_g60_sb(o, 41, 32) + w28_g60_sb(o, 42, 101) + w28_g60_sb(o, 43, 108) +
               w28_g60_sb(o, 44, 97) + w28_g60_sb(o, 45, 112) + w28_g60_sb(o, 46, 115) + w28_g60_sb(o, 47, 101) +
               w28_g60_sb(o, 48, 100) + w28_g60_sb(o, 49, 95) + w28_g60_sb(o, 50, 117) + w28_g60_sb(o, 51, 115) +
               w28_g60_sb(o, 52, 61) in
      let p1 = w28_g60_append_dec(mem, o, 53 + (h0 & 0), el_safe) in
      let u1 = w28_g60_sb(o, p1, 32) + w28_g60_sb(o, p1 + 1, 97) + w28_g60_sb(o, p1 + 2, 118) + w28_g60_sb(o, p1 + 3, 103) +
               w28_g60_sb(o, p1 + 4, 95) + w28_g60_sb(o, p1 + 5, 117) + w28_g60_sb(o, p1 + 6, 115) + w28_g60_sb(o, p1 + 7, 61) in
      let p2 = w28_g60_append_dec(mem, o, p1 + 8 + (u1 & 0), avg_us) in
      let u2 = w28_g60_sb(o, p2, 32) + w28_g60_sb(o, p2 + 1, 102) + w28_g60_sb(o, p2 + 2, 112) + w28_g60_sb(o, p2 + 3, 115) + w28_g60_sb(o, p2 + 4, 61) in
      let p3 = w28_g60_append_dec(mem, o, p2 + 5 + (u2 & 0), fps) in
      let u3 = w28_g60_sb(o, p3, 32) + w28_g60_sb(o, p3 + 1, 104) + w28_g60_sb(o, p3 + 2, 97) + w28_g60_sb(o, p3 + 3, 115) + w28_g60_sb(o, p3 + 4, 104) + w28_g60_sb(o, p3 + 5, 61) in
      let p4 = w28_g60_append_hex16(mem, o, p3 + 6 + (u3 & 0), fhash) in
      let u4 = w28_g60_sb(o, p4, 10) in
      let w = sys_write(1, o, p4 + 1 + (u4 & 0)) in
      sys_exit(w == p4 + 1 ? 0 : 3)
    )
  );
