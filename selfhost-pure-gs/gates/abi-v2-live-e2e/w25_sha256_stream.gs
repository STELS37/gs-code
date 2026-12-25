// Reusable pure-GS streaming FIPS 180-4 SHA-256 module for ABI v2 (zero-libc, C-FREEZE).
// State layout inside a single sys_mmap_rw(4096) buffer `ctx`:
//   ctx +   0 ..  31 : H[0..7] chaining digest words (big-endian u32)
//   ctx +  32 ..  63 : working state a..h (big-endian u32)
//   ctx +  64 .. 127 : rolling 16-word message schedule W[0..15] (big-endian u32)
//   ctx + 128 .. 191 : pending 64-byte input block buffer
//   ctx + 192 .. 199 : total message length in bytes (64-bit big-endian u32 hi, u32 lo)
//   ctx + 200 .. 203 : pending bytes in block buffer (0..63, big-endian u32)
//   ctx + 204 .. 207 : scratch update data_buf ptr (low 32 bits unused; passed via ctx-independent regs? No, stored as 2x u32)
//   ctx + 208 .. 239 : final 32-byte raw digest (written by gs_sha256_final)
//   ctx + 240 .. 303 : final 64-byte lowercase ASCII hex digest (written by gs_sha256_hex)
//   ctx + 320 .. 575 : FIPS 180-4 round constants K[0..63] (big-endian u32)

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) >= 0 ? 0 : 1;

effect(mmap)
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in
  let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in
  let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in
  let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in
  let _7 = s256_set_u32(c, 348, 2870763221) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in
  let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in
  let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in
  let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in
  let _7 = s256_set_u32(c, 380, 3248222580) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in
  let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in
  let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in
  let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in
  let _7 = s256_set_u32(c, 412, 1996064986) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in
  let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in
  let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in
  let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in
  let _7 = s256_set_u32(c, 444, 338241895) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in
  let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in
  let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in
  let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in
  let _7 = s256_set_u32(c, 476, 2456956037) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in
  let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in
  let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in
  let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in
  let _7 = s256_set_u32(c, 508, 275423344) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in
  let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in
  let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in
  let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in
  let _7 = s256_set_u32(c, 540, 1747873779) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in
  let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in
  let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in
  let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in
  let _7 = s256_set_u32(c, 572, 3329325298) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn gs_sha256_init(c:int) -> int =
  let _h0 = s256_set_u32(c, 0, 1779033703) in
  let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in
  let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in
  let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in
  let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _lh = s256_set_u32(c, 192, 0) in
  let _ll = s256_set_u32(c, 196, 0) in
  let _bl = s256_set_u32(c, 200, 0) in
  let _k0 = s256_init_k0(c) in
  let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in
  let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in
  let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in
  let _k7 = s256_init_k7(c) in
  _h0 + _h1 + _h2 + _h3 + _h4 + _h5 + _h6 + _h7 + _lh + _ll + _bl + _k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7;

effect(mmap)
fn s256_copy_iv_step(acc:int, i:int, c:int) -> int =
  let _w = s256_set_u32(c, 32 + i * 4, s256_get_u32(c, i * 4)) in
  acc + _w;

effect(mmap)
fn s256_acc_step(acc:int, i:int, c:int) -> int =
  let _w = s256_set_u32(c, i * 4, s256_get_u32(c, i * 4) + s256_get_u32(c, 32 + i * 4)) in
  acc + _w;

effect(mmap)
fn s256_sched_word(c:int, i:int) -> int =
  i < 16 ? s256_get_u32(c, 128 + (i & 15) * 4) :
  let w15 = s256_get_u32(c, 64 + ((i - 15) & 15) * 4) in
  let w2 = s256_get_u32(c, 64 + ((i - 2) & 15) * 4) in
  let s0 = s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10) in
  s256_m32(s256_get_u32(c, 64 + (i & 15) * 4) + s0 + s256_get_u32(c, 64 + ((i - 7) & 15) * 4) + s1);

effect(mmap)
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 32) in
  let b = s256_get_u32(c, 36) in
  let cc = s256_get_u32(c, 40) in
  let d = s256_get_u32(c, 44) in
  let e = s256_get_u32(c, 48) in
  let f = s256_get_u32(c, 52) in
  let g = s256_get_u32(c, 56) in
  let h = s256_get_u32(c, 60) in
  let j = i & 15 in
  let w = s256_sched_word(c, i) in
  let big1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let ch = g ^ (e & (f ^ g)) in
  let t1 = s256_m32(h + big1 + ch + s256_get_u32(c, 320 + i * 4) + w) in
  let big0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let maj = (a & b) | (cc & (a | b)) in
  let t2 = s256_m32(big0 + maj) in
  let _w = s256_set_u32(c, 64 + j * 4, w) in
  let _h = s256_set_u32(c, 60, g) in
  let _g = s256_set_u32(c, 56, f) in
  let _f = s256_set_u32(c, 52, e) in
  let _e = s256_set_u32(c, 48, d + t1) in
  let _d = s256_set_u32(c, 44, cc) in
  let _c = s256_set_u32(c, 40, b) in
  let _b = s256_set_u32(c, 36, a) in
  let _a = s256_set_u32(c, 32, t1 + t2) in
  acc + _w + _h + _g + _f + _e + _d + _c + _b + _a;

effect(mmap)
fn gs_sha256_compress(c:int) -> int =
  let _1 = iterate(s256_copy_iv_step, 8, 0, c) in
  let _2 = iterate(s256_round_step, 64, _1, c) in
  let _3 = iterate(s256_acc_step, 8, _2, c) in
  _3;

effect(mmap)
fn gs_sha256_update_byte(c:int, byte_val:int) -> int =
  let pos = s256_get_u32(c, 200) in
  let _wb = buf_set_byte(c, 128 + pos, byte_val & 255) in
  let lo = s256_get_u32(c, 196) in
  let nlo = s256_m32(lo + 1) in
  let _ll = s256_set_u32(c, 196, nlo) in
  let _lh = nlo == 0 ? s256_set_u32(c, 192, s256_get_u32(c, 192) + 1) : 0 in
  let npos = pos + 1 in
  let _st = npos == 64 ?
    (let _cm = gs_sha256_compress(c) in
     _cm + s256_set_u32(c, 200, 0)) :
    s256_set_u32(c, 200, npos) in
  (_wb + _ll + _lh + _st) >= 0 ? 0 : 1;

effect(mmap)
fn s256_update_step(acc:int, i:int, c:int) -> int =
  let _u = gs_sha256_update_byte(c, buf_byte(acc, i)) in
  acc + (_u & 0);

effect(mmap)
fn gs_sha256_update(c:int, data_buf:int, len:int) -> int =
  let _r = iterate(s256_update_step, len, data_buf, c) in
  _r >= 0 ? 0 : 1;

effect(mmap)
fn s256_zero_step(acc:int, i:int, c:int) -> int =
  let _w = buf_set_byte(c, 128 + i, 0) in
  acc + (_w & 0);

effect(mmap)
fn s256_copy_out_step(acc:int, i:int, c:int) -> int =
  let _w = buf_set_byte(c, 208 + i, buf_byte(c, i)) in
  acc;

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, (i >> 3) * 4) in
  let sh = (7 - (i & 7)) * 4 in
  let _w = buf_set_byte(c, 240 + i, s256_hex_nib(w >> sh)) in
  acc;

effect(mmap)
fn gs_sha256_final(c:int) -> int =
  let hi = s256_get_u32(c, 192) in
  let lo = s256_get_u32(c, 196) in
  let bit_hi = s256_m32((hi << 3) | (lo >> 29)) in
  let bit_lo = s256_m32(lo << 3) in
  let pos = s256_get_u32(c, 200) in
  let _p = buf_set_byte(c, 128 + pos, 128) in
  let pos1 = pos + 1 in
  let _z1 = pos1 < 64 ? iterate(s256_zero_step, 64 - pos1, _p, c + pos1) : _p in
  let _sp = pos1 > 56 ?
    (let _cm = gs_sha256_compress(c + (_z1 & 0)) in
     iterate(s256_zero_step, 64, _cm, c)) :
    _z1 in
  let _bl1 = s256_set_u32(c, 184, bit_hi) in
  let _bl2 = s256_set_u32(c, 188, bit_lo) in
  let _cm2 = gs_sha256_compress(c) in
  let _o = iterate(s256_copy_out_step, 32, _sp + _bl1 + _bl2 + _cm2, c) in
  let _hx = iterate(s256_hex_step, 64, _o, c) in
  _hx;

// CLI E2E harness: streams argv[1] in chunks of chunk_sz (optional argv[2], default 17B)
// and prints the 64-byte lowercase hex SHA-256 digest + newline.
effect(openat, read, write, close, mmap)
fn s256_cli_run(path:int) -> int =
  let ctx = sys_mmap_rw(4096) in
  let dbuf = ctx > 0 ? ctx + 1024 : 0 in
  let _in = ctx > 0 ? gs_sha256_init(ctx) : 0 in
  let fd = ctx > 0 ? sys_openat(0 - 100, path, 0, 0) : (0 - 1) in
  let n0 = fd >= 0 ? sys_read(fd, dbuf, 2048) : (0 - 1) in
  // Stream in 17-byte unaligned slices to exercise carry across update() calls.
  let c1 = (n0 > 0) ? (n0 < 17 ? n0 : 17) : 0 in
  let _u1 = c1 > 0 ? gs_sha256_update(ctx, dbuf, c1) : 0 in
  let rem1 = n0 - c1 in
  let c2 = rem1 > 0 ? (rem1 < 64 ? rem1 : 64) : 0 in
  let _u2 = c2 > 0 ? gs_sha256_update(ctx, dbuf + c1, c2) : 0 in
  let rem2 = rem1 - c2 in
  let _u3 = rem2 > 0 ? gs_sha256_update(ctx, dbuf + c1 + c2, rem2) : 0 in
  let _cl = fd >= 0 ? sys_close(fd) : (0 - 1) in
  let _fn = (ctx > 0 && fd >= 0 && n0 >= 0) ? gs_sha256_final(ctx) : 0 in
  let _w = (ctx > 0 && fd >= 0 && n0 >= 0 && ((_in + _u1 + _u2 + _u3 + _fn) | 1) != 0) ? sys_write(1, ctx + 240, 64) : (0 - 1) in
  let _nl = _w >= 0 ? sys_write_byte(1, 10) : (0 - 1) in
  (ctx > 0 && fd >= 0 && n0 >= 0 && _cl == 0 && _w == 64 && _nl >= 0) ? 0 : 25;

effect(openat, read, write, close, mmap, exit_group)
fn w25_sha256_stream(x:int) -> int =
  let ac = cli_argc() in
  let rc = ac < 2 ? 2 : s256_cli_run(cli_argv_ptr(1)) in
  sys_exit(rc);
