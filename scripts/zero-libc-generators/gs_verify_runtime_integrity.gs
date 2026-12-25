// Pure-GS ABI v2 zero-libc Runtime Integrity Verifier (replaces gs_verify_runtime_integrity.c).
// Buffer layout inside sys_mmap_rw(1048576):
//   b +      0 ..   4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   8447 : ELF header buf (4096 B)
//   b +   8448 ..   8575 : counters u64:
//                          8448=rt_mods, 8456=sha_entries, 8464=elf_checked,
//                          8472=forbidden, 8480=failed, 8488=sums_len,
//                          8496=sums_pos, 8504=dent_nread, 8512=dent_off,
//                          8520=dir_fd, 8528=hash_fd, 8536=hash_rem,
//                          8544=root_ptr, 8552=tmp_len
//   b +   8704 ..   9215 : rt_dir path (512 B)
//   b +   9216 ..   9727 : tmp path (512 B)
//   b +   9728 ..  10239 : tmp name (512 B)
//   b +  10240 ..  10751 : exp_hex (64 B) + relpath (256 B)
//   b +  16384 ..  32767 : getdents64 buf (16384 B)
//   b +  32768 .. 163839 : SHA256SUMS buf (131072 B)
//   b + 163840 .. 229375 : streaming read chunk buf (65536 B)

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
  iterate(s256_acc_step, 8, _2, c);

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
    (let _cm = gs_sha256_compress(c) in _cm + s256_set_u32(c, 200, 0)) :
    s256_set_u32(c, 200, npos) in
  (_wb + _ll + _lh + _st) >= 0 ? 0 : 1;

effect(mmap)
fn s256_update_step(acc:int, i:int, c:int) -> int =
  let _u = gs_sha256_update_byte(c, buf_byte(acc, i)) in
  acc + (_u & 0);

effect(mmap)
fn s256_chunk_step(acc:int, i:int, c:int) -> int =
  let rem = s256_get_u32(c, 304) in
  let n = rem > 65536 ? 65536 : rem in
  let _r = n > 0 ? iterate(s256_update_step, n, acc, c) : 0 in
  let _w = s256_set_u32(c, 304, rem - n) in
  acc + n + ((_r + _w) & 0);

effect(mmap)
fn gs_sha256_update(c:int, data_buf:int, len:int) -> int =
  let _s = s256_set_u32(c, 304, len) in
  let nchunks = (len + 65535) / 65536 in
  let _r = nchunks > 0 ? iterate(s256_chunk_step, nchunks, data_buf + (_s & 0), c) : 0 in
  _r >= 0 ? 0 : 1;

effect(mmap)
fn s256_zero_step(acc:int, i:int, c:int) -> int =
  let _w = buf_set_byte(c, 128 + i, 0) in
  acc + (_w & 0);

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
    (let _cm = gs_sha256_compress(c + (_z1 & 0)) in iterate(s256_zero_step, 64, _cm, c)) :
    _z1 in
  let _bl1 = s256_set_u32(c, 184, bit_hi) in
  let _bl2 = s256_set_u32(c, 188, bit_lo) in
  let _cm2 = gs_sha256_compress(c) in
  iterate(s256_hex_step, 64, _sp + _bl1 + _bl2 + _cm2, c);

fn rd_u16_le(b:int, o:int) -> int =
  buf_byte(b, o) + buf_byte(b, o + 1) * 256;

fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) + buf_byte(b, o + 1) * 256 + buf_byte(b, o + 2) * 65536 + buf_byte(b, o + 3) * 16777216;

fn rd_u64_le(b:int, o:int) -> int =
  rd_u32_le(b, o) + rd_u32_le(b, o + 4) * 4294967296;

effect(mmap)
fn wr_u32_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) >= 0 ? 0 : 1;

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = wr_u32_le(b, o, v & 4294967295) in
  let _1 = wr_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) >= 0 ? 0 : 1;

fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : (0 - 1));

fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 512, 0 - 1, p) in
  r < 0 ? 512 : r;

effect(mmap)
fn copy_bytes_step(acc:int, i:int, src:int) -> int =
  let _w = buf_set_byte(acc, i, buf_byte(src, i)) in
  acc + (_w & 0);

effect(mmap)
fn copy_bytes(dst:int, src:int, len:int) -> int =
  let _r = len > 0 ? iterate(copy_bytes_step, len, dst, src) : 0 in
  _r >= 0 ? 0 : 1;

fn is_dot_or_dotdot(p:int) -> int =
  let c0 = buf_byte(p, 0) in
  let c1 = buf_byte(p, 1) in
  let c2 = buf_byte(p, 2) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

fn eq_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : (buf_byte(p, i) == buf_byte(p - 10240 + 240, i) ? 1 : 0);

fn eq_hex64(b:int, exp_off:int) -> int =
  iterate(eq_hex64_step, 64, 1, b + exp_off);

fn ends3(p:int, c0:int, c1:int, c2:int) -> int =
  let l = cstr_len(p) in
  l < 3 ? 0 :
  (buf_byte(p, l - 3) == c0 && buf_byte(p, l - 2) == c1 && buf_byte(p, l - 1) == c2) ? 1 : 0;

fn ends4(p:int, c0:int, c1:int, c2:int, c3:int) -> int =
  let l = cstr_len(p) in
  l < 4 ? 0 :
  (buf_byte(p, l - 4) == c0 && buf_byte(p, l - 3) == c1 && buf_byte(p, l - 2) == c2 && buf_byte(p, l - 1) == c3) ? 1 : 0;

fn has_mcpbackup_step(acc:int, i:int, p:int) -> int =
  acc == 1 ? 1 :
  (buf_byte(p, i) == 46 && buf_byte(p, i + 1) == 109 && buf_byte(p, i + 2) == 99 &&
   buf_byte(p, i + 3) == 112 && buf_byte(p, i + 4) == 98 && buf_byte(p, i + 5) == 97 &&
   buf_byte(p, i + 6) == 99 && buf_byte(p, i + 7) == 107 && buf_byte(p, i + 8) == 117 &&
   buf_byte(p, i + 9) == 112 && buf_byte(p, i + 10) == 46) ? 1 : 0;

fn is_forbidden(p:int) -> int =
  ends3(p, 46, 106, 115) == 1 ? 1 :
  ends4(p, 46, 109, 106, 115) == 1 ? 1 :
  ends4(p, 46, 99, 106, 115) == 1 ? 1 :
  ends3(p, 46, 116, 115) == 1 ? 1 :
  ends3(p, 46, 112, 121) == 1 ? 1 :
  ends4(p, 46, 112, 121, 99) == 1 ? 1 :
  let l = cstr_len(p) in
  l < 11 ? 0 : iterate(has_mcpbackup_step, l - 10, 0, p);

fn is_elf_ext(p:int) -> int =
  ends4(p, 46, 101, 108, 102);

effect(mmap)
fn join_into(dst:int, dir:int, name:int) -> int =
  let dl = cstr_len(dir) in
  let nl = cstr_len(name) in
  let dl1 = (dl > 1 && buf_byte(dir, dl - 1) == 47) ? (dl - 1) : dl in
  let need = (dl1 > 0 && buf_byte(dir, dl1 - 1) != 47) ? 1 : 0 in
  let total = dl1 + need + nl in
  total >= 511 ? (0 - 1) :
  let _c0 = copy_bytes(dst, dir, dl1) in
  let _sl = need == 1 ? buf_set_byte(dst, dl1, 47) : 0 in
  let _c1 = copy_bytes(dst + dl1 + need, name, nl) in
  let _z = buf_set_byte(dst, total, 0) in
  (_c0 + _sl + _c1 + _z) >= 0 ? total : (0 - 1);

effect(mmap)
fn inc_u64(b:int, off:int) -> int =
  wr_u64_le(b, off, rd_u64_le(b, off) + 1);

fn ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(openat, read, close, mmap)
fn check_elf64_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fd1 = fd >= 0 ? fd : sys_openat(0 - 100, path, 0, 0) in
  let fst = fd1 >= 0 ? sys_fstat(fd1, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd1 >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd1, b + 4352, want) : 0 in
  let cl = fd1 >= 0 ? sys_close(fd1) : 0 in
  (is_reg == 0 || got < 64 || cl != 0) ? 0 :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? 0 :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? 0 :
  let emach = rd_u16_le(b, 4352 + 18) in
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let phnum = rd_u16_le(b, 4352 + 56) in
  (emach != 62 || phent < 56 || phnum == 0 || phoff + phnum * phent > got) ? 0 :
  let ph = iterate(ph_count_step, phnum, 0, b) in
  ((ph & 65535) >= 1 && ((ph >> 16) & 65535) == 0 && ((ph >> 32) & 65535) == 0) ? 1 : 0;

effect(openat, read, close, mmap)
fn stream_hash_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8528) in
  let rem = rd_u64_le(b, 8536) in
  (fd < 0 || rem <= 0) ? acc :
  let want = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, b + 163840, want) in
  n <= 0 ? (wr_u64_le(b, 8536, 0 - 1)) :
  let _u = gs_sha256_update(b, b + 163840, n) in
  let _r = wr_u64_le(b, 8536, rem - n) in
  acc + ((_u + _r) & 0);

effect(openat, read, close, mmap)
fn hash_file_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz < 4194304) ? 1 : 0 in
  is_reg == 0 ? (let _c = fd >= 0 ? sys_close(fd) : 0 in (_c & 0) - 1) :
  let _in = gs_sha256_init(b) in
  let _fd = wr_u64_le(b, 8528, fd) in
  let _rm = wr_u64_le(b, 8536, sz) in
  let nsteps = (sz + 65535) / 65536 + 16 in
  let _st = sz > 0 ? iterate(stream_hash_step, nsteps, _in + _fd + _rm, b + ((_in + _fd + _rm) & 0)) : (_in + _fd + _rm) in
  let rem = rd_u64_le(b + (_st & 0), 8536) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  let _fn = rem == 0 ? gs_sha256_final(b + (_cl & 0)) : 0 in
  (rem == 0 && _cl == 0 && (_st + _fn) >= 0) ? 0 : (0 - 1);

effect(openat, read, close, mmap)
fn check_rt_mod(b:int, name:int) -> int =
  let jl = join_into(b + 9216, b + 8704, name) in
  jl < 0 ? inc_u64(b, 8480) :
  let fd = sys_openat(0 - 100, b + 9216, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let _cl = fd >= 0 ? sys_close(fd) : 0 in
  (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz > 0 && _cl == 0) ?
    inc_u64(b, 8448) : inc_u64(b, 8480);

effect(mmap)
fn write_mod_name_0(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 103) in let _1 = buf_set_byte(p, 1, 115) in
  let _2 = buf_set_byte(p, 2, 95) in let _3 = buf_set_byte(p, 3, 114) in
  let _4 = buf_set_byte(p, 4, 116) in let _5 = buf_set_byte(p, 5, 95) in
  (_0 + _1 + _2 + _3 + _4 + _5) >= 0 ? 0 : 1;

effect(mmap)
fn write_dot_s(p:int, off:int) -> int =
  let _0 = buf_set_byte(p, off, 46) in let _1 = buf_set_byte(p, off + 1, 115) in
  let _2 = buf_set_byte(p, off + 2, 0) in
  (_0 + _1 + _2) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn check_all_rt_mods(b:int) -> int =
  let p = b + 9728 in
  let _pre = write_mod_name_0(p) in
  let _a0 = buf_set_byte(p, 6, 97) in let _a1 = buf_set_byte(p, 7, 114) in let _a2 = buf_set_byte(p, 8, 101) in let _a3 = buf_set_byte(p, 9, 110) in let _a4 = buf_set_byte(p, 10, 97) in let _a5 = write_dot_s(p, 11) in
  let _r0 = check_rt_mod(b, p + (_pre + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 & 0)) in
  let _b0 = buf_set_byte(p, 6, 99) in let _b1 = buf_set_byte(p, 7, 114) in let _b2 = buf_set_byte(p, 8, 121) in let _b3 = buf_set_byte(p, 9, 112) in let _b4 = buf_set_byte(p, 10, 116) in let _b5 = buf_set_byte(p, 11, 111) in let _b6 = write_dot_s(p, 12) in
  let _r1 = check_rt_mod(b, p + (_r0 + _b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 & 0)) in
  let _c0 = buf_set_byte(p, 6, 102) in let _c1 = buf_set_byte(p, 7, 115) in let _c2 = write_dot_s(p, 8) in
  let _r2 = check_rt_mod(b, p + (_r1 + _c0 + _c1 + _c2 & 0)) in
  let _d0 = buf_set_byte(p, 6, 104) in let _d1 = buf_set_byte(p, 7, 116) in let _d2 = buf_set_byte(p, 8, 116) in let _d3 = buf_set_byte(p, 9, 112) in let _d4 = write_dot_s(p, 10) in
  let _r3 = check_rt_mod(b, p + (_r2 + _d0 + _d1 + _d2 + _d3 + _d4 & 0)) in
  let _e0 = buf_set_byte(p, 6, 106) in let _e1 = buf_set_byte(p, 7, 115) in let _e2 = buf_set_byte(p, 8, 111) in let _e3 = buf_set_byte(p, 9, 110) in let _e4 = write_dot_s(p, 10) in
  let _r4 = check_rt_mod(b, p + (_r3 + _e0 + _e1 + _e2 + _e3 + _e4 & 0)) in
  let _f0 = buf_set_byte(p, 6, 110) in let _f1 = buf_set_byte(p, 7, 101) in let _f2 = buf_set_byte(p, 8, 116) in let _f3 = write_dot_s(p, 9) in
  let _r5 = check_rt_mod(b, p + (_r4 + _f0 + _f1 + _f2 + _f3 & 0)) in
  let _g0 = buf_set_byte(p, 6, 112) in let _g1 = buf_set_byte(p, 7, 114) in let _g2 = buf_set_byte(p, 8, 111) in let _g3 = buf_set_byte(p, 9, 99) in let _g4 = write_dot_s(p, 10) in
  let _r6 = check_rt_mod(b, p + (_r5 + _g0 + _g1 + _g2 + _g3 + _g4 & 0)) in
  _r6 >= 0 ? 0 : 1;

effect(mmap)
fn find_nl_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 10 ? i : (0 - 1));

effect(openat, read, close, mmap)
fn verify_one_sum_line(b:int, start:int, len:int) -> int =
  let base = b + 32768 + start in
  let len1 = (len > 0 && buf_byte(base, len - 1) == 13) ? (len - 1) : len in
  (len1 == 0 || buf_byte(base, 0) == 35) ? 0 :
  (len1 < 67 || buf_byte(base, 64) != 32) ? inc_u64(b, 8480) :
  let foff0 = 65 in
  let foff = (foff0 < len1 && (buf_byte(base, foff0) == 32 || buf_byte(base, foff0) == 42)) ? (foff0 + 1) : foff0 in
  let flen = len1 - foff in
  (flen <= 0 || flen >= 255) ? inc_u64(b, 8480) :
  let _ce = copy_bytes(b + 10240, base, 64) in
  let _cf = copy_bytes(b + 10304, base + foff, flen) in
  let _zf = buf_set_byte(b + 10304 + (_cf & 0), flen, 0) in
  let jl = join_into(b + 9216, b + 8704, b + 10304 + ((_ce + _cf + _zf) & 0)) in
  jl < 0 ? inc_u64(b, 8480) :
  let hrc = hash_file_path(b + (jl & 0), b + 9216 + (jl & 0)) in
  hrc != 0 ? inc_u64(b, 8480) :
  let _en = inc_u64(b, 8456) in
  let ok = eq_hex64(b + ((hrc + _en) & 0), 10240) in
  let _fl = ok == 1 ? 0 : inc_u64(b, 8480) in
  (_ce + _cf + _zf + _en + _fl) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn sums_line_step(acc:int, i:int, b:int) -> int =
  let ssz = rd_u64_le(b, 8488) in
  let pos = rd_u64_le(b, 8496) in
  pos >= ssz ? acc :
  let rem = ssz - pos in
  let lim = rem > 512 ? 512 : rem in
  let nl = iterate(find_nl_step, lim, 0 - 1, b + 32768 + pos) in
  let llen = nl >= 0 ? nl : lim in
  let npos = nl >= 0 ? (pos + nl + 1) : (pos + lim) in
  let _np = wr_u64_le(b, 8496, npos) in
  let _vl = verify_one_sum_line(b, pos, llen) in
  acc + ((_np + _vl) & 0);

effect(openat, read, close, mmap)
fn read_sums_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8528) in
  let got = rd_u64_le(b, 8488) in
  (fd < 0 || got >= 131071) ? acc :
  let n = sys_read(fd, b + 32768 + got, 131071 - got) in
  n <= 0 ? wr_u64_le(b, 8528, 0 - 1) + sys_close(fd) :
  wr_u64_le(b, 8488, got + n);

effect(mmap)
fn write_sha256sums_name(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 83) in let _1 = buf_set_byte(p, 1, 72) in
  let _2 = buf_set_byte(p, 2, 65) in let _3 = buf_set_byte(p, 3, 50) in
  let _4 = buf_set_byte(p, 4, 53) in let _5 = buf_set_byte(p, 5, 54) in
  let _6 = buf_set_byte(p, 6, 83) in let _7 = buf_set_byte(p, 7, 85) in
  let _8 = buf_set_byte(p, 8, 77) in let _9 = buf_set_byte(p, 9, 83) in
  let _z = buf_set_byte(p, 10, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _z) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn verify_sums(b:int) -> int =
  let _wn = write_sha256sums_name(b + 9728) in
  let jl = join_into(b + 9216, b + 8704, b + 9728 + (_wn & 0)) in
  jl < 0 ? inc_u64(b, 8480) :
  let fd = sys_openat(0 - 100, b + 9216 + (jl & 0), 655360, 0) in
  fd < 0 ? inc_u64(b, 8480) :
  let _s0 = wr_u64_le(b, 8488, 0) in
  let _s1 = wr_u64_le(b, 8528, fd) in
  let _rd = iterate(read_sums_step, 64, _wn + _s0 + _s1, b + ((_wn + _s0 + _s1) & 0)) in
  let rem_fd = rd_u64_le(b + (_rd & 0), 8528) in
  let _cl = rem_fd >= 0 ? sys_close(rem_fd) : 0 in
  let ssz = rd_u64_le(b + (_cl & 0), 8488) in
  ssz <= 0 ? inc_u64(b, 8480) :
  let _p0 = wr_u64_le(b, 8496, 0) in
  let _lp = iterate(sums_line_step, 1024, _rd + _cl + _p0, b + ((_rd + _cl + _p0) & 0)) in
  let ent = rd_u64_le(b + (_lp & 0), 8456) in
  let _z = ent == 0 ? inc_u64(b, 8480) : 0 in
  (_lp + _z) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn handle_dent(b:int, name:int) -> int =
  is_dot_or_dotdot(name) == 1 ? 0 :
  is_forbidden(name) == 1 ? inc_u64(b, 8472) :
  is_elf_ext(name) == 0 ? 0 :
  let jl = join_into(b + 9216, b + 8704, name) in
  jl < 0 ? inc_u64(b, 8480) :
  let _ec = inc_u64(b, 8464) in
  let ok = check_elf64_path(b, b + 9216) in
  let _fl = ok == 1 ? 0 : inc_u64(b, 8480) in
  (_ec + _fl) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn dent_step(acc:int, i:int, b:int) -> int =
  let nread = rd_u64_le(b, 8504) in
  let off = rd_u64_le(b, 8512) in
  off >= nread ? acc :
  let ent = b + 16384 + off in
  let reclen = rd_u16_le(ent, 16) in
  reclen == 0 ? wr_u64_le(b, 8512, nread) :
  let _no = wr_u64_le(b, 8512, off + reclen) in
  let _h = handle_dent(b, ent + 19) in
  acc + ((_no + _h) & 0);

effect(openat, getdents64, read, close, mmap)
fn scan_dir_chunk_step(acc:int, i:int, b:int) -> int =
  let dfd = rd_u64_le(b, 8520) in
  dfd < 0 ? acc :
  let nr = sys_getdents64(dfd, b + 16384, 16384) in
  nr < 0 ? inc_u64(b, 8480) + wr_u64_le(b, 8520, 0 - 1) + sys_close(dfd) :
  nr == 0 ? wr_u64_le(b, 8520, 0 - 1) + sys_close(dfd) :
  let _nr = wr_u64_le(b, 8504, nr) in
  let _of = wr_u64_le(b, 8512, 0) in
  let _d = iterate(dent_step, 1024, 0, b) in
  acc + ((_nr + _of + _d) & 0);

effect(openat, getdents64, read, close, mmap)
fn scan_rt_dir(b:int) -> int =
  let dfd = sys_openat(0 - 100, b + 8704, 720896, 0) in
  dfd < 0 ? inc_u64(b, 8480) :
  let _fd = wr_u64_le(b, 8520, dfd) in
  let _dr = iterate(scan_dir_chunk_step, 256, _fd, b) in
  let rem = rd_u64_le(b, 8520) in
  let _cl = rem >= 0 ? sys_close(rem) : 0 in
  (_dr + _cl) >= 0 ? 0 : 1;

effect(mmap)
fn write_rt_rel(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 115) in let _1 = buf_set_byte(p, 1, 101) in
  let _2 = buf_set_byte(p, 2, 108) in let _3 = buf_set_byte(p, 3, 102) in
  let _4 = buf_set_byte(p, 4, 104) in let _5 = buf_set_byte(p, 5, 111) in
  let _6 = buf_set_byte(p, 6, 115) in let _7 = buf_set_byte(p, 7, 116) in
  let _8 = buf_set_byte(p, 8, 45) in let _9 = buf_set_byte(p, 9, 112) in
  let _10 = buf_set_byte(p, 10, 117) in let _11 = buf_set_byte(p, 11, 114) in
  let _12 = buf_set_byte(p, 12, 101) in let _13 = buf_set_byte(p, 13, 45) in
  let _14 = buf_set_byte(p, 14, 103) in let _15 = buf_set_byte(p, 15, 115) in
  let _16 = buf_set_byte(p, 16, 47) in let _17 = buf_set_byte(p, 17, 114) in
  let _18 = buf_set_byte(p, 18, 117) in let _19 = buf_set_byte(p, 19, 110) in
  let _20 = buf_set_byte(p, 20, 116) in let _21 = buf_set_byte(p, 21, 105) in
  let _22 = buf_set_byte(p, 22, 109) in let _23 = buf_set_byte(p, 23, 101) in
  let _z = buf_set_byte(p, 24, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _z) >= 0 ? 0 : 1;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_root(b:int, root:int) -> int =
  let _z0 = wr_u64_le(b, 8448, 0) in
  let _z1 = wr_u64_le(b, 8456, 0) in
  let _z2 = wr_u64_le(b, 8464, 0) in
  let _z3 = wr_u64_le(b, 8472, 0) in
  let _z4 = wr_u64_le(b, 8480, 0) in
  let _wr = write_rt_rel(b + 9728 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0)) in
  let jl = join_into(b + 8704, root, b + 9728 + (_wr & 0)) in
  jl < 0 ? sys_exit(1) :
  let _m = check_all_rt_mods(b + (jl & 0)) in
  let _s = verify_sums(b + (_m & 0)) in
  let _d = scan_rt_dir(b + (_s & 0)) in
  let rt_mods = rd_u64_le(b + (_d & 0), 8448) in
  let sha_ent = rd_u64_le(b + (_d & 0), 8456) in
  let elf_chk = rd_u64_le(b + (_d & 0), 8464) in
  let forb = rd_u64_le(b + (_d & 0), 8472) in
  let _fe = (forb > 0 || elf_chk == 0) ? inc_u64(b, 8480) : 0 in
  let failed = rd_u64_le(b, 8480) in
  let ok = (failed == 0 && rt_mods == 7 && sha_ent > 0 && elf_chk > 0 && forb == 0) ? 1 : 0 in
  let _w0 = sys_write(1, "{\"ok\":", 6) in
  let _w1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _w2 = sys_write(1, ",\"rtMods\":", 10) in
  let _w3 = sys_write_i64(1, rt_mods) in
  let _w4 = sys_write(1, ",\"shaEntries\":", 14) in
  let _w5 = sys_write_i64(1, sha_ent) in
  let _w6 = sys_write(1, ",\"elfChecked\":", 14) in
  let _w7 = sys_write_i64(1, elf_chk) in
  let _w8 = sys_write(1, ",\"forbidden\":", 13) in
  let _w9 = sys_write_i64(1, forb) in
  let _w10 = sys_write(1, ",\"failed\":", 10) in
  let _w11 = sys_write_i64(1, failed) in
  let _w12 = sys_write(1, "}\n", 2) in
  let _fl_all = _z0 + _z1 + _z2 + _z3 + _z4 + _wr + _m + _s + _d + _fe + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 in
  sys_exit((_fl_all >= 0 && ok == 1) ? 0 : (_fl_all >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn do_check_elf(b:int, path:int) -> int =
  let ok = check_elf64_path(b, path) in
  let w = ok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((ok == 1 && w > 0) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn do_sha256(b:int, path:int) -> int =
  let rc = hash_file_path(b, path) in
  rc != 0 ? sys_exit(1) :
  let _w0 = sys_write(1, b + 240, 64) in
  let _w1 = sys_write(1, "\n", 1) in
  sys_exit((_w0 == 64 && _w1 == 1) ? 0 : 1);

fn eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

fn eq_elf_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 101 && buf_byte(a, 5) == 99 &&
   buf_byte(a, 6) == 107 && buf_byte(a, 7) == 45 && buf_byte(a, 8) == 101 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 102 && buf_byte(a, 11) == 54 &&
   buf_byte(a, 12) == 52 && buf_byte(a, 13) == 0) ? 1 : 0;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit((w >= 0 && x >= 0) ? 2 : 2);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9728, 0, 46) in let _d1 = buf_set_byte(b + 9728, 1, 0) in
     run_root(b, b + 9728 + ((_d0 + _d1) & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     eq_root_flag(a1) == 1 ? run_root(b, a2) :
     eq_sha_flag(a1) == 1 ? do_sha256(b, a2) :
     eq_elf_flag(a1) == 1 ? do_check_elf(b, a2) :
     bad_args(x)) :
  bad_args(x);
