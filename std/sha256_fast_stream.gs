import "std/binary.gs"
// std/sha256_fast_stream.gs
// Reusable pure-GS zero-libc 8x register-unrolled streaming SHA-256 kernel over mmap buffers.
// Uses buf_u64/buf_set_u64 with 4x message-schedule expansion and 8x round unrolling.

effect(mmap) fn s256f_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn s256f_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// [sha256 fast stream] s256f u32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn s256f_u32(x:int) -> int = x & 4294967295;

effect(mmap) fn s256f_zero_s(b:int, i:int, u:int) -> int =
  let vw = s256f_sb(b, i, 0) in b + ((vw + u) & 0);
effect(mmap) fn s256f_zero(b:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(s256f_zero_s, n, b, 0) & 0);

/// [sha256 fast stream] s256f k32 lo. Params: (i). Returns: int (negative/non-zero signals contract error).
fn s256f_k32_lo(i:int) -> int =
  i==0?1116352408:i==1?1899447441:i==2?3049323471:i==3?3921009573:
  i==4?961987163:i==5?1508970993:i==6?2453635748:i==7?2870763221:
  i==8?3624381080:i==9?310598401:i==10?607225278:i==11?1426881987:
  i==12?1925078388:i==13?2162078206:i==14?2614888103:i==15?3248222580:
  i==16?3835390401:i==17?4022224774:i==18?264347078:i==19?604807628:
  i==20?770255983:i==21?1249150122:i==22?1555081692:i==23?1996064986:
  i==24?2554220882:i==25?2821834349:i==26?2952996808:i==27?3210313671:
  i==28?3336571891:i==29?3584528711:i==30?113926993:338241895;

/// [sha256 fast stream] s256f k32 hi. Params: (i). Returns: int (negative/non-zero signals contract error).
fn s256f_k32_hi(i:int) -> int =
  i==32?666307205:i==33?773529912:i==34?1294757372:i==35?1396182291:
  i==36?1695183700:i==37?1986661051:i==38?2177026350:i==39?2456956037:
  i==40?2730485921:i==41?2820302411:i==42?3259730800:i==43?3345764771:
  i==44?3516065817:i==45?3600352804:i==46?4094571909:i==47?275423344:
  i==48?430227734:i==49?506948616:i==50?659060556:i==51?883997877:
  i==52?958139571:i==53?1322822218:i==54?1537002063:i==55?1747873779:
  i==56?1955562222:i==57?2024104815:i==58?2227730452:i==59?2361852424:
  i==60?2428436474:i==61?2756734187:i==62?3204031479:3329325298;

/// [sha256 fast stream] s256f k32. Params: (i). Returns: int (negative/non-zero signals contract error).
fn s256f_k32(i:int) -> int = i < 32 ? s256f_k32_lo(i) : s256f_k32_hi(i);

effect(mmap) fn s256f_init_kbuf_s(kbuf:int, i:int, u:int) -> int =
  let vw = buf_set_u64(kbuf, i << 3, s256f_k32(i)) in kbuf + ((vw + u) & 0);

effect(mmap) fn s256f_init_kbuf_at(kbuf:int) -> int =
  let vi = iterate(s256f_init_kbuf_s, 64, kbuf, 0) in
  kbuf + (vi & 0);

effect(mmap) fn s256f_init_kbuf() -> int =
  s256f_init_kbuf_at(sys_mmap_rw(512));

effect(mmap) fn s256f_exp_4x_s(w:int, i:int, u:int) -> int =
  let o0 = (16 + (i << 2)) << 3 in
  let x0a = buf_u64(w, o0 - 120) in
  let s0a = (((x0a >> 7) | (x0a << 25)) ^ ((x0a >> 18) | (x0a << 14)) ^ (x0a >> 3)) & 4294967295 in
  let x0b = buf_u64(w, o0 - 16) in
  let s1a = (((x0b >> 17) | (x0b << 15)) ^ ((x0b >> 19) | (x0b << 13)) ^ (x0b >> 10)) & 4294967295 in
  let w0 = (buf_u64(w, o0 - 128) + s0a + buf_u64(w, o0 - 56) + s1a) & 4294967295 in
  let v0 = buf_set_u64(w, o0, w0) in
  let o1 = o0 + 8 in
  let x1a = buf_u64(w, o1 - 120) in
  let s0b = (((x1a >> 7) | (x1a << 25)) ^ ((x1a >> 18) | (x1a << 14)) ^ (x1a >> 3)) & 4294967295 in
  let x1b = buf_u64(w, o1 - 16) in
  let s1b = (((x1b >> 17) | (x1b << 15)) ^ ((x1b >> 19) | (x1b << 13)) ^ (x1b >> 10)) & 4294967295 in
  let w1 = (buf_u64(w, o1 - 128) + s0b + buf_u64(w, o1 - 56) + s1b) & 4294967295 in
  let v1 = buf_set_u64(w, o1, w1) in
  let o2 = o0 + 16 in
  let x2a = buf_u64(w, o2 - 120) in
  let s0c = (((x2a >> 7) | (x2a << 25)) ^ ((x2a >> 18) | (x2a << 14)) ^ (x2a >> 3)) & 4294967295 in
  let x2b = buf_u64(w, o2 - 16) in
  let s1c = (((x2b >> 17) | (x2b << 15)) ^ ((x2b >> 19) | (x2b << 13)) ^ (x2b >> 10)) & 4294967295 in
  let w2 = (buf_u64(w, o2 - 128) + s0c + buf_u64(w, o2 - 56) + s1c) & 4294967295 in
  let v2 = buf_set_u64(w, o2, w2) in
  let o3 = o0 + 24 in
  let x3a = buf_u64(w, o3 - 120) in
  let s0d = (((x3a >> 7) | (x3a << 25)) ^ ((x3a >> 18) | (x3a << 14)) ^ (x3a >> 3)) & 4294967295 in
  let x3b = buf_u64(w, o3 - 16) in
  let s1d = (((x3b >> 17) | (x3b << 15)) ^ ((x3b >> 19) | (x3b << 13)) ^ (x3b >> 10)) & 4294967295 in
  let w3 = (buf_u64(w, o3 - 128) + s0d + buf_u64(w, o3 - 56) + s1d) & 4294967295 in
  let v3 = buf_set_u64(w, o3, w3) in
  w + ((v0 + v1 + v2 + v3 + u) & 0);

effect(mmap) fn s256f_rnd_8x_s(ctx:int, i:int, wk:int) -> int =
  let w = buf_u64(wk, 0) in
  let k = buf_u64(wk, 8) in
  let o = i << 6 in
  let a0 = buf_u64(ctx, 64) in let b0 = buf_u64(ctx, 72) in
  let c0 = buf_u64(ctx, 80) in let d0 = buf_u64(ctx, 88) in
  let e0 = buf_u64(ctx, 96) in let f0 = buf_u64(ctx, 104) in
  let g0 = buf_u64(ctx, 112) in let h0 = buf_u64(ctx, 120) in
  let t1_0 = (h0 + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + ((e0 & f0) ^ ((e0 ^ 4294967295) & g0)) + buf_u64(k, o) + buf_u64(w, o)) & 4294967295 in
  let t2_0 = ((((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & b0) ^ (a0 & c0) ^ (b0 & c0))) & 4294967295 in
  let a1 = (t1_0 + t2_0) & 4294967295 in let e1 = (d0 + t1_0) & 4294967295 in
  let t1_1 = (g0 + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + ((e1 & e0) ^ ((e1 ^ 4294967295) & f0)) + buf_u64(k, o + 8) + buf_u64(w, o + 8)) & 4294967295 in
  let t2_1 = ((((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & a0) ^ (a1 & b0) ^ (a0 & b0))) & 4294967295 in
  let a2 = (t1_1 + t2_1) & 4294967295 in let e2 = (c0 + t1_1) & 4294967295 in
  let t1_2 = (f0 + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + ((e2 & e1) ^ ((e2 ^ 4294967295) & e0)) + buf_u64(k, o + 16) + buf_u64(w, o + 16)) & 4294967295 in
  let t2_2 = ((((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295 in
  let a3 = (t1_2 + t2_2) & 4294967295 in let e3 = (b0 + t1_2) & 4294967295 in
  let t1_3 = (e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + ((e3 & e2) ^ ((e3 ^ 4294967295) & e1)) + buf_u64(k, o + 24) + buf_u64(w, o + 24)) & 4294967295 in
  let t2_3 = ((((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295 in
  let a4 = (t1_3 + t2_3) & 4294967295 in let e4 = (a0 + t1_3) & 4294967295 in
  let t1_4 = (e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + ((e4 & e3) ^ ((e4 ^ 4294967295) & e2)) + buf_u64(k, o + 32) + buf_u64(w, o + 32)) & 4294967295 in
  let t2_4 = ((((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295 in
  let a5 = (t1_4 + t2_4) & 4294967295 in let e5 = (a1 + t1_4) & 4294967295 in
  let t1_5 = (e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + ((e5 & e4) ^ ((e5 ^ 4294967295) & e3)) + buf_u64(k, o + 40) + buf_u64(w, o + 40)) & 4294967295 in
  let t2_5 = ((((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295 in
  let a6 = (t1_5 + t2_5) & 4294967295 in let e6 = (a2 + t1_5) & 4294967295 in
  let t1_6 = (e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + ((e6 & e5) ^ ((e6 ^ 4294967295) & e4)) + buf_u64(k, o + 48) + buf_u64(w, o + 48)) & 4294967295 in
  let t2_6 = ((((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295 in
  let a7 = (t1_6 + t2_6) & 4294967295 in let e7 = (a3 + t1_6) & 4294967295 in
  let t1_7 = (e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + ((e7 & e6) ^ ((e7 ^ 4294967295) & e5)) + buf_u64(k, o + 56) + buf_u64(w, o + 56)) & 4294967295 in
  let t2_7 = ((((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & a6) ^ (a7 & a5) ^ (a6 & a5))) & 4294967295 in
  let a8 = (t1_7 + t2_7) & 4294967295 in let e8 = (a4 + t1_7) & 4294967295 in
  let vw = buf_set_u64(ctx, 64, a8) + buf_set_u64(ctx, 72, a7) + buf_set_u64(ctx, 80, a6) +
           buf_set_u64(ctx, 88, a5) + buf_set_u64(ctx, 96, e8) + buf_set_u64(ctx, 104, e7) +
           buf_set_u64(ctx, 112, e6) + buf_set_u64(ctx, 120, e5) in
  ctx + (vw & 0);

effect(mmap) fn s256f_rnd_16x_s(ctx:int, i:int, wk:int) -> int =
  let c1 = s256f_rnd_8x_s(ctx, i << 1, wk) in
  s256f_rnd_8x_s(c1, (i << 1) + 1, wk);

effect(mmap) fn s256f_compress(ctx:int, wk:int, blk:int) -> int =
  let w = buf_u64(wk, 0) in
  let q0 = buf_u64(blk, 0) in let q1 = buf_u64(blk, 8) in
  let q2 = buf_u64(blk, 16) in let q3 = buf_u64(blk, 24) in
  let q4 = buf_u64(blk, 32) in let q5 = buf_u64(blk, 40) in
  let q6 = buf_u64(blk, 48) in let q7 = buf_u64(blk, 56) in
  let v1 = buf_set_u64(w, 0, std_bin_bswap32(q0 & 4294967295)) + buf_set_u64(w, 8, std_bin_bswap32((q0 >> 32) & 4294967295)) +
           buf_set_u64(w, 16, std_bin_bswap32(q1 & 4294967295)) + buf_set_u64(w, 24, std_bin_bswap32((q1 >> 32) & 4294967295)) +
           buf_set_u64(w, 32, std_bin_bswap32(q2 & 4294967295)) + buf_set_u64(w, 40, std_bin_bswap32((q2 >> 32) & 4294967295)) +
           buf_set_u64(w, 48, std_bin_bswap32(q3 & 4294967295)) + buf_set_u64(w, 56, std_bin_bswap32((q3 >> 32) & 4294967295)) +
           buf_set_u64(w, 64, std_bin_bswap32(q4 & 4294967295)) + buf_set_u64(w, 72, std_bin_bswap32((q4 >> 32) & 4294967295)) +
           buf_set_u64(w, 80, std_bin_bswap32(q5 & 4294967295)) + buf_set_u64(w, 88, std_bin_bswap32((q5 >> 32) & 4294967295)) +
           buf_set_u64(w, 96, std_bin_bswap32(q6 & 4294967295)) + buf_set_u64(w, 104, std_bin_bswap32((q6 >> 32) & 4294967295)) +
           buf_set_u64(w, 112, std_bin_bswap32(q7 & 4294967295)) + buf_set_u64(w, 120, std_bin_bswap32((q7 >> 32) & 4294967295)) in
  let v2 = iterate(s256f_exp_4x_s, 12, w + (v1 & 0), 0) in
  let vc = buf_set_u64(ctx, 64, buf_u64(ctx, 0)) + buf_set_u64(ctx, 72, buf_u64(ctx, 8)) +
           buf_set_u64(ctx, 80, buf_u64(ctx, 16)) + buf_set_u64(ctx, 88, buf_u64(ctx, 24)) +
           buf_set_u64(ctx, 96, buf_u64(ctx, 32)) + buf_set_u64(ctx, 104, buf_u64(ctx, 40)) +
           buf_set_u64(ctx, 112, buf_u64(ctx, 48)) + buf_set_u64(ctx, 120, buf_u64(ctx, 56)) in
  let v4 = iterate(s256f_rnd_16x_s, 4, ctx + ((v2 + vc) & 0), wk) in
  let va = buf_set_u64(ctx, 0, s256f_u32(buf_u64(ctx, 0) + buf_u64(ctx, 64))) +
           buf_set_u64(ctx, 8, s256f_u32(buf_u64(ctx, 8) + buf_u64(ctx, 72))) +
           buf_set_u64(ctx, 16, s256f_u32(buf_u64(ctx, 16) + buf_u64(ctx, 80))) +
           buf_set_u64(ctx, 24, s256f_u32(buf_u64(ctx, 24) + buf_u64(ctx, 88))) +
           buf_set_u64(ctx, 32, s256f_u32(buf_u64(ctx, 32) + buf_u64(ctx, 96))) +
           buf_set_u64(ctx, 40, s256f_u32(buf_u64(ctx, 40) + buf_u64(ctx, 104))) +
           buf_set_u64(ctx, 48, s256f_u32(buf_u64(ctx, 48) + buf_u64(ctx, 112))) +
           buf_set_u64(ctx, 56, s256f_u32(buf_u64(ctx, 56) + buf_u64(ctx, 120))) in
  0 + ((v1 + v2 + vc + v4 + va) & 0);

effect(mmap) fn s256f_blk_fast_s(ctx:int, i:int, wk:int) -> int =
  s256f_compress(ctx, wk, buf_u64(ctx, 128) + (i << 6)) + ctx;

effect(mmap) fn s256f_init_h(ctx:int) -> int =
  buf_set_u64(ctx, 0, 1779033703) + buf_set_u64(ctx, 8, 3144134277) +
  buf_set_u64(ctx, 16, 1013904242) + buf_set_u64(ctx, 24, 2773480762) +
  buf_set_u64(ctx, 32, 1359893119) + buf_set_u64(ctx, 40, 2600822924) +
  buf_set_u64(ctx, 48, 528734635) + buf_set_u64(ctx, 56, 1541459225);

effect(mmap) fn s256f_memcopy_u64_s(dst:int, i:int, src:int) -> int =
  let o = i << 3 in
  let vw = buf_set_u64(dst, o, buf_u64(src, o)) in dst + (vw & 0);

effect(mmap) fn s256f_memcopy_s(dst:int, i:int, src:int) -> int =
  let vw = s256f_sb(dst, i, s256f_ub(src, i)) in dst + (vw & 0);

effect(mmap) fn s256f_memcopy(dst:int, src:int, n:int) -> int =
  let nq = n >> 3 in
  let vq = (nq > 0) ? (iterate(s256f_memcopy_u64_s, nq, dst, src) & 0) : 0 in
  let pos = nq << 3 in
  let rem = n - pos in
  let vr = (rem > 0) ? (iterate(s256f_memcopy_s, rem, dst + pos, src + pos) & 0) : 0 in
  0 + ((vq + vr) & 0);

/// [sha256 fast stream] s256f arena bytes. Returns: int (required caller arena size in bytes).
fn s256f_arena_bytes() -> int = 1280;

effect(mmap)
/// [sha256 fast stream] s256f arena init. Params: (arena). Returns: int (initialized arena pointer).
fn s256f_arena_init(arena:int) -> int =
  let k = s256f_init_kbuf_at(arena + 672) in
  let v = buf_set_u64(arena + 1184, 0, arena + 160) + buf_set_u64(arena + 1184, 8, k) in
  arena + (v & 0);

effect(mmap)
/// [sha256 fast stream] s256f digest buf arena. Params: (arena, data, len, out32). Returns: int (0 on ok).
fn s256f_digest_buf_arena(arena:int, data:int, len:int, out32:int) -> int =
  let ctx = arena in
  let wk = arena + 1184 in
  let blk = arena + 1200 in
  let vi = s256f_init_h(ctx) + buf_set_u64(ctx, 128, data) in
  let nblk = len >> 6 in
  let vb = (nblk > 0) ? (iterate(s256f_blk_fast_s, nblk, ctx, wk) & 0) : 0 in
  let off = nblk << 6 in
  let rem = len - off in
  let vz = s256f_zero(blk, 64) in
  let vcp = (rem > 0) ? s256f_memcopy(blk, data + off, rem) : 0 in
  let vp = s256f_sb(blk, rem, 128) in
  let vov = (rem >= 56) ? (s256f_compress(ctx, wk, blk) + s256f_zero(blk, 64)) : 0 in
  let bits = len << 3 in
  let vl = std_bin_put_u64_be(blk, 56, bits) in
  let vf = s256f_compress(ctx, wk, blk) in
  let vout = buf_set_u64(ctx, 64, std_bin_bswap32(buf_u64(ctx, 0)) | (std_bin_bswap32(buf_u64(ctx, 8)) << 32)) +
             buf_set_u64(ctx, 72, std_bin_bswap32(buf_u64(ctx, 16)) | (std_bin_bswap32(buf_u64(ctx, 24)) << 32)) +
             buf_set_u64(ctx, 80, std_bin_bswap32(buf_u64(ctx, 32)) | (std_bin_bswap32(buf_u64(ctx, 40)) << 32)) +
             buf_set_u64(ctx, 88, std_bin_bswap32(buf_u64(ctx, 48)) | (std_bin_bswap32(buf_u64(ctx, 56)) << 32)) in
  let vc = s256f_memcopy(out32, ctx + 64, 32) in
  0 + ((vi + vb + vz + vcp + vp + vov + vl + vf + vout + vc) & 0);

effect(mmap) fn s256f_digest_buf(data:int, len:int, out32:int) -> int =
  s256f_digest_buf_arena(s256f_arena_init(sys_mmap_rw(1280)), data, len, out32);
