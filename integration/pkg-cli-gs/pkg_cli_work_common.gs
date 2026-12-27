// Shared zero-libc helpers for integration/pkg-cli-gs/{gs_pkg_cli,pkg-work}.gs (salt=95901)
import "std/slice.gs"
import "integration/pkg-cli-gs/pkg_cli_common.gs"

/// Masks an integer value to 32 bits.
fn s256_m32(x:int) -> int = x & 4294967295;

/// Rotates a 32-bit value right by the given bit count.
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));

/// Converts a 4-bit nibble to its lowercase hex ASCII byte.
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
/// Reads a 32-bit word from a u32 array buffer by index.
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
/// Writes a 32-bit word into a u32 array buffer by index.
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
/// Reads a 32-bit little-endian integer from memory.
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
/// Reads a 64-bit little-endian integer from memory.
fn rd_u64_le(b:int, o:int) -> int = rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);

effect(mmap)
/// Writes a 64-bit little-endian integer to memory.
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
/// Populates SHA-256 round constants K[0..7].
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Populates SHA-256 round constants K[8..15].
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Populates SHA-256 round constants K[16..23].
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Populates SHA-256 round constants K[24..31].
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Populates SHA-256 round constants K[32..39].
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Populates SHA-256 round constants K[40..47].
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Populates SHA-256 round constants K[48..55].
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Populates SHA-256 round constants K[56..63].
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
/// Initializes the SHA-256 state hash values and round constants.
fn s256_init(c:int) -> int =
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = wr_u64_le(c, 96, 0) in
  let _bl = wr_u64_le(c, 104, 0) in
  (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
/// Loads one big-endian message schedule word W[i] from a block.
fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, 32 + i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
/// Computes one expanded SHA-256 message schedule word W[i].
fn s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = s256_set_u32(c, 640 + idx * 4, s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

effect(mmap)
/// Executes one SHA-256 compression round step.
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 128) in let b = s256_get_u32(c, 132) in
  let cv = s256_get_u32(c, 136) in let d = s256_get_u32(c, 140) in
  let e = s256_get_u32(c, 144) in let f = s256_get_u32(c, 148) in
  let g = s256_get_u32(c, 152) in let h = s256_get_u32(c, 156) in
  let S1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let ch = (e & f) ^ (s256_m32(0 - 1 - e) & g) in
  let t1 = s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + s256_get_u32(c, 640 + i * 4)) in
  let S0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 156, g) in let _1 = s256_set_u32(c, 152, f) in
  let _2 = s256_set_u32(c, 148, e) in let _3 = s256_set_u32(c, 144, s256_m32(d + t1)) in
  let _4 = s256_set_u32(c, 140, cv) in let _5 = s256_set_u32(c, 136, b) in
  let _6 = s256_set_u32(c, 132, a) in let _7 = s256_set_u32(c, 128, s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
/// Feeds bytes into the running SHA-256 hash context.
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = rd_u64_le(c, 96) + n * 8 in
  let _wt = wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
/// Fast-paths feeding a buffer of bytes into SHA-256 state.
fn sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (rd_u64_le(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(s256_blk_s, nblk, ptr, ctx) in
     let _wt = wr_u64_le(ctx + (_b & 0), 96, rd_u64_le(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    s256_update(ctx, ptr, n);

effect(mmap)
/// Zero-pads the trailing SHA-256 block buffer recursively.
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
/// Formats one byte of the SHA-256 digest as two hex characters.
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
/// Initializes the first segment of the PRP lookup pool.
fn init_prp_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429056, 7022078772697526319) in
  let w1 = bslice_put_u64_le_ret(w0, 429064, 29548) in
  let w2 = bslice_put_u64_le_ret(w1, 429072, 7022078772697526319) in
  let w3 = bslice_put_u64_le_ret(w2, 429080, 3346294868894774124) in
  let w4 = bslice_put_u64_le_ret(w3, 429088, 0) in
  let w5 = bslice_put_u64_le_ret(w4, 429096, 7022078772697526319) in
  let w6 = bslice_put_u64_le_ret(w5, 429104, 3109740) in
  let w7 = bslice_put_u64_le_ret(w6, 429112, 474316237358) in
  let w8 = bslice_put_u64_le_ret(w7, 429120, 4189021028785791611) in
  let w9 = bslice_put_u64_le_ret(w8, 429128, 8246140857220036386) in
  let w10 = bslice_put_u64_le_ret(w9, 429136, 3180223452681302127) in
  let w11 = bslice_put_u64_le_ret(w10, 429144, 2482456962322952994) in
  let w12 = bslice_put_u64_le_ret(w11, 429152, 8317990660740227642) in
  let w13 = bslice_put_u64_le_ret(w12, 429160, 7953752912891634789) in
  let w14 = bslice_put_u64_le_ret(w13, 429168, 4189020869821362020) in
  let w15 = bslice_put_u64_le_ret(w14, 429176, 34) in
  let w16 = bslice_put_u64_le_ret(w15, 429184, 8027775661515090978) in
  let w17 = bslice_put_u64_le_ret(w16, 429192, 8531350561545134706) in
  let w18 = bslice_put_u64_le_ret(w17, 429200, 16363406360146793) in
  let w19 = bslice_put_u64_le_ret(w18, 429208, 7310874250626346109) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes the second segment of the PRP lookup pool.
fn init_prp_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429216, 975336563) in
  let w1 = bslice_put_u64_le_ret(w0, 429224, 2685) in
  let w2 = bslice_put_u64_le_ret(w1, 429232, 7022364309382498939) in
  let w3 = bslice_put_u64_le_ret(w2, 429240, 8080056115514275188) in
  let w4 = bslice_put_u64_le_ret(w3, 429248, 2478217241425899378) in
  let w5 = bslice_put_u64_le_ret(w4, 429256, 7164770856388790828) in
  let w6 = bslice_put_u64_le_ret(w5, 429264, 755232796572807016) in
  let w7 = bslice_put_u64_le_ret(w6, 429272, 8531350560016703520) in
  let w8 = bslice_put_u64_le_ret(w7, 429280, 2322206415573840745) in
  let w9 = bslice_put_u64_le_ret(w8, 429288, 0) in
  let w10 = bslice_put_u64_le_ret(w9, 429296, 2314861394662531082) in
  let w11 = bslice_put_u64_le_ret(w10, 429304, 7378707516632426530) in
  let w12 = bslice_put_u64_le_ret(w11, 429312, 37521809630281) in
  let w13 = bslice_put_u64_le_ret(w12, 429320, 175966754) in
  let w14 = bslice_put_u64_le_ret(w13, 429328, 8027775661514969927) in
  let w15 = bslice_put_u64_le_ret(w14, 429336, 7306930285074129010) in
  let w16 = bslice_put_u64_le_ret(w15, 429344, 7309955058905397860) in
  let w17 = bslice_put_u64_le_ret(w16, 429352, 7142820508308890721) in
  let w18 = bslice_put_u64_le_ret(w17, 429360, 7647240184772326005) in
  let w19 = bslice_put_u64_le_ret(w18, 429368, 6998712986654373231) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes the third segment of the PRP lookup pool.
fn init_prp_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429376, 7307502048463840366) in
  let w1 = bslice_put_u64_le_ret(w0, 429384, 751654054884614263) in
  let w2 = bslice_put_u64_le_ret(w1, 429392, 0) in
  let w3 = bslice_put_u64_le_ret(w2, 429400, 2334106421097295433) in
  let w4 = bslice_put_u64_le_ret(w3, 429408, 8462952472512590447) in
  let w5 = bslice_put_u64_le_ret(w4, 429416, 8028264827789014128) in
  let w6 = bslice_put_u64_le_ret(w5, 429424, 7309940795038921333) in
  let w7 = bslice_put_u64_le_ret(w6, 429432, 44634894179) in
  let w8 = bslice_put_u64_le_ret(w7, 429440, 8367798494427701574) in
  let w9 = bslice_put_u64_le_ret(w8, 429448, 7163377007770804335) in
  let w10 = bslice_put_u64_le_ret(w9, 429456, 8243117977749974113) in
  let w11 = bslice_put_u64_le_ret(w10, 429464, 2329283636998924659) in
  let w12 = bslice_put_u64_le_ret(w11, 429472, 8030604370098941815) in
  let w13 = bslice_put_u64_le_ret(w12, 429480, 11460607700848) in
  let w14 = bslice_put_u64_le_ret(w13, 429488, 3978425819141910832) in
  let w15 = bslice_put_u64_le_ret(w14, 429496, 7378413942531504440) in
  let w16 = bslice_put_u64_le_ret(w15, 429504, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16;

effect(mmap)
/// Initializes the full PRP lookup pool buffer.
fn init_prp_pool(b:int) -> int =
  let p0 = init_prp_pool_0(b) in
  let p1 = init_prp_pool_1(b) in
  let p2 = init_prp_pool_2(b) in
  p0 + p1 + p2;

effect(mmap)
/// Copies 64 bytes into a SHA-256 staging buffer in one step.
fn step_s256_cp64(b:int, i:int) -> int =
  let v = buf_byte(b, bslice_get_u64_le(b, 772112) + i) in
  let _w = buf_set_byte(b, bslice_get_u64_le(b, 772120) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
/// Initializes the first segment of the RVC lookup pool.
fn init_rvc_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429568, 8320230340222612015) in
  let w1 = bslice_put_u64_le_ret(w0, 429576, 0) in
  let w2 = bslice_put_u64_le_ret(w1, 429584, 8320230340222612015) in
  let w3 = bslice_put_u64_le_ret(w2, 429592, 47) in
  let w4 = bslice_put_u64_le_ret(w3, 429600, 8320230340222612015) in
  let w5 = bslice_put_u64_le_ret(w4, 429608, 51060407545391) in
  let w6 = bslice_put_u64_le_ret(w5, 429616, 8390321989971440175) in
  let w7 = bslice_put_u64_le_ret(w6, 429624, 115) in
  let w8 = bslice_put_u64_le_ret(w7, 429632, 8390321989971440175) in
  let w9 = bslice_put_u64_le_ret(w8, 429640, 12147) in
  let w10 = bslice_put_u64_le_ret(w9, 429648, 8390321989971440175) in
  let w11 = bslice_put_u64_le_ret(w10, 429656, 13071464331620211) in
  let w12 = bslice_put_u64_le_ret(w11, 429664, 8319683848551211643) in
  let w13 = bslice_put_u64_le_ret(w12, 429672, 7307502048463960610) in
  let w14 = bslice_put_u64_le_ret(w13, 429680, 7309942718126646647) in
  let w15 = bslice_put_u64_le_ret(w14, 429688, 4189020870106507638) in
  let w16 = bslice_put_u64_le_ret(w15, 429696, 34) in
  let w17 = bslice_put_u64_le_ret(w16, 429704, 7953758699403750434) in
  let w18 = bslice_put_u64_le_ret(w17, 429712, 2479358456530954612) in
  let w19 = bslice_put_u64_le_ret(w18, 429720, 8762) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes the second segment of the RVC lookup pool.
fn init_rvc_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429728, 8316308364994948130) in
  let w1 = bslice_put_u64_le_ret(w0, 429736, 249685765993) in
  let w2 = bslice_put_u64_le_ret(w1, 429744, 8245924219001578028) in
  let w3 = bslice_put_u64_le_ret(w2, 429752, 7599372962113468962) in
  let w4 = bslice_put_u64_le_ret(w3, 429760, 63919556094323) in
  let w5 = bslice_put_u64_le_ret(w4, 429768, 8319683848551211643) in
  let w6 = bslice_put_u64_le_ret(w5, 429776, 7307502048463960610) in
  let w7 = bslice_put_u64_le_ret(w6, 429784, 7953675989863916919) in
  let w8 = bslice_put_u64_le_ret(w7, 429792, 2484643539048163427) in
  let w9 = bslice_put_u64_le_ret(w8, 429800, 7957695010998478194) in
  let w10 = bslice_put_u64_le_ret(w9, 429808, 14882) in
  let w11 = bslice_put_u64_le_ret(w10, 429816, 8026661800519019645) in
  let w12 = bslice_put_u64_le_ret(w11, 429824, 6573604485099775590) in
  let w13 = bslice_put_u64_le_ret(w12, 429832, 7953758699403750493) in
  let w14 = bslice_put_u64_le_ret(w13, 429840, 2479358456530954612) in
  let w15 = bslice_put_u64_le_ret(w14, 429848, 8762) in
  let w16 = bslice_put_u64_le_ret(w15, 429856, 7307502048463957026) in
  let w17 = bslice_put_u64_le_ret(w16, 429864, 37633080445303) in
  let w18 = bslice_put_u64_le_ret(w17, 429872, 687394) in
  let w19 = bslice_put_u64_le_ret(w18, 429880, 8319683848551211643) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes the third segment of the RVC lookup pool.
fn init_rvc_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429888, 8098988783378250274) in
  let w1 = bslice_put_u64_le_ret(w0, 429896, 7309942718126646644) in
  let w2 = bslice_put_u64_le_ret(w1, 429904, 4189020870106507638) in
  let w3 = bslice_put_u64_le_ret(w2, 429912, 34) in
  let w4 = bslice_put_u64_le_ret(w3, 429920, 8319683848551211643) in
  let w5 = bslice_put_u64_le_ret(w4, 429928, 8098988783378250274) in
  let w6 = bslice_put_u64_le_ret(w5, 429936, 7309942718126646644) in
  let w7 = bslice_put_u64_le_ret(w6, 429944, 4189032028197579126) in
  let w8 = bslice_put_u64_le_ret(w7, 429952, 8389750278319186476) in
  let w9 = bslice_put_u64_le_ret(w8, 429960, 4189025448170644329) in
  let w10 = bslice_put_u64_le_ret(w9, 429968, 34) in
  let w11 = bslice_put_u64_le_ret(w10, 429976, 7594585633987898402) in
  let w12 = bslice_put_u64_le_ret(w11, 429984, 2484679924669183088) in
  let w13 = bslice_put_u64_le_ret(w12, 429992, 7226438354537440626) in
  let w14 = bslice_put_u64_le_ret(w13, 430000, 2243106) in
  let w15 = bslice_put_u64_le_ret(w14, 430008, 8463496752511724578) in
  let w16 = bslice_put_u64_le_ret(w15, 430016, 7305792289362289267) in
  let w17 = bslice_put_u64_le_ret(w16, 430024, 9033514014241813616) in
  let w18 = bslice_put_u64_le_ret(w17, 430032, 10) in
  let w19 = bslice_put_u64_le_ret(w18, 430040, 5293811390629638690) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes the fourth segment of the RVC lookup pool.
fn init_rvc_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 430048, 8804) in
  let w1 = bslice_put_u64_le_ret(w0, 430056, 7598819836007117602) in
  let w2 = bslice_put_u64_le_ret(w1, 430064, 2466321577946466403) in
  let w3 = bslice_put_u64_le_ret(w2, 430072, 8245940423039799877) in
  let w4 = bslice_put_u64_le_ret(w3, 430080, 8603398620390236267) in
  let w5 = bslice_put_u64_le_ret(w4, 430088, 2334102023183623712) in
  let w6 = bslice_put_u64_le_ret(w5, 430096, 7598542776302595956) in
  let w7 = bslice_put_u64_le_ret(w6, 430104, 7596850692080301171) in
  let w8 = bslice_put_u64_le_ret(w7, 430112, 11516626362723) in
  let w9 = bslice_put_u64_le_ret(w8, 430120, 8245940423039799877) in
  let w10 = bslice_put_u64_le_ret(w9, 430128, 8317990652099108971) in
  let w11 = bslice_put_u64_le_ret(w10, 430136, 7956017156253884517) in
  let w12 = bslice_put_u64_le_ret(w11, 430144, 8533873931993423975) in
  let w13 = bslice_put_u64_le_ret(w12, 430152, 8531350552572423265) in
  let w14 = bslice_put_u64_le_ret(w13, 430160, 11425845568873) in
  let w15 = bslice_put_u64_le_ret(w14, 430168, 8245940423039799877) in
  let w16 = bslice_put_u64_le_ret(w15, 430176, 8317990652099108971) in
  let w17 = bslice_put_u64_le_ret(w16, 430184, 8603398620390236261) in
  let w18 = bslice_put_u64_le_ret(w17, 430192, 2334116329619288608) in
  let w19 = bslice_put_u64_le_ret(w18, 430200, 2334956331002456429) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes the fifth segment of the RVC lookup pool.
fn init_rvc_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 430208, 7309462460549853807) in
  let w1 = bslice_put_u64_le_ret(w0, 430216, 174351730) in
  let w2 = bslice_put_u64_le_ret(w1, 430224, 8245940423039799877) in
  let w3 = bslice_put_u64_le_ret(w2, 430232, 8317990652099108971) in
  let w4 = bslice_put_u64_le_ret(w3, 430240, 7234307576302018661) in
  let w5 = bslice_put_u64_le_ret(w4, 430248, 8318822993961645088) in
  let w6 = bslice_put_u64_le_ret(w5, 430256, 7305794561370256233) in
  let w7 = bslice_put_u64_le_ret(w6, 430264, 7885649433054179433) in
  let w8 = bslice_put_u64_le_ret(w7, 430272, 2948256348857193) in
  let w9 = bslice_put_u64_le_ret(w8, 430280, 8245940423039799877) in
  let w10 = bslice_put_u64_le_ret(w9, 430288, 8603398620390236267) in
  let w11 = bslice_put_u64_le_ret(w10, 430296, 7310309148815483695) in
  let w12 = bslice_put_u64_le_ret(w11, 430304, 2338053650694168864) in
  let w13 = bslice_put_u64_le_ret(w12, 430312, 7521983764435790189) in
  let w14 = bslice_put_u64_le_ret(w13, 430320, 7809651266651582240) in
  let w15 = bslice_put_u64_le_ret(w14, 430328, 2661) in
  let w16 = bslice_put_u64_le_ret(w15, 430336, 8245940423039799877) in
  let w17 = bslice_put_u64_le_ret(w16, 430344, 8603398620390236267) in
  let w18 = bslice_put_u64_le_ret(w17, 430352, 7310309148815483695) in
  let w19 = bslice_put_u64_le_ret(w18, 430360, 7953674037063412768) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
/// Initializes the sixth segment of the RVC lookup pool.
fn init_rvc_pool_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 430368, 7020677651336489059) in
  let w1 = bslice_put_u64_le_ret(w0, 430376, 7308324465885667702) in
  let w2 = bslice_put_u64_le_ret(w1, 430384, 10) in
  w0 + w1 + w2;

effect(mmap)
/// Initializes the full RVC lookup pool buffer.
fn init_rvc_pool(b:int) -> int =
  let p0 = init_rvc_pool_0(b) in
  let p1 = init_rvc_pool_1(b) in
  let p2 = init_rvc_pool_2(b) in
  let p3 = init_rvc_pool_3(b) in
  let p4 = init_rvc_pool_4(b) in
  let p5 = init_rvc_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;

// --- Shared with gs_pkg_cli.gs (salt=102801) ---

effect(mmap)
/// Loads one big-endian message schedule word directly from a pointer.
fn s256_load_w_ptr_step(acc:int, i:int, c:int) -> int =
  let ptr = rd_u64_le(c, 920) in
  let w = s256_get_u32(ptr, i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
/// Compresses a 64-byte SHA-256 block directly from a pointer.
fn s256_compress_ptr(c:int, ptr:int) -> int =
  let _wp = wr_u64_le(c, 920, ptr) in
  let _l = iterate(s256_load_w_ptr_step, 16, 0, c + (_wp & 0)) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_wp + _l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

effect(mmap)
/// Compresses the internal 64-byte SHA-256 block buffer.
fn s256_compress(c:int) -> int = s256_compress_ptr(c, c + 32);

effect(mmap)
/// Feeds input chunks into the SHA-256 context recursively.
fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr_u64_le(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = wr_u64_le(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));
