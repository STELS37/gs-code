// Pure-GS ABI v2 zero-libc Repository SHA256SUMS Verifier (replaces gs_verify_all_sha256sums.c).
// Buffer layout inside sys_mmap_rw(3145728):
//   b +       0 ..   4095 : SHA-256 ctx (304=rem, 240..303=hex64, 320..575=K[0..63])
//   b +    4096 ..   4351 : stat buf (256 B)
//   b +    4352 ..   8447 : ELF header buf (4096 B)
//   b +    8448 ..   8639 : counters u64:
//                           8448=stack_sp, 8456=manifests, 8464=entries, 8472=failed,
//                           8480=dent_nread, 8488=dent_off, 8496=dir_fd,
//                           8504=sum_len, 8512=sum_pos, 8520=hash_fd, 8528=hash_rem,
//                           8536=elf_sz, 8544=elf_ph, 8552=arg_dir_cnt
//   b +    8704 ..   9215 : cur_dir path (512 B)
//   b +    9216 ..   9727 : child_path (512 B)
//   b +    9728 ..  10239 : manifest_path (512 B)
//   b +   10240 ..  10751 : target_path (512 B)
//   b +   10752 ..  11263 : rel_path (512 B)
//   b +   11264 ..  11327 : exp_hex (64 B)
//   b +   16384 ..  32767 : getdents64 buf (16384 B)
//   b +   32768 ..  98303 : streaming read chunk buf (65536 B)
//   b +  524288 ..1048575 : DFS dir stack (1024 * 512 B)
//   b + 1048576 ..2097151 : SHA256SUMS manifest buf (1048576 B)

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);
fn to_lower_hex(c:int) -> int = (c >= 65 && c <= 70) ? (c + 32) : c;
fn is_hex_char(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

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
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7;

effect(mmap)
fn gs_sha256_init(c:int) -> int =
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _lh = s256_set_u32(c, 192, 0) in let _ll = s256_set_u32(c, 196, 0) in
  let _bl = s256_set_u32(c, 200, 0) in
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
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
  let a = s256_get_u32(c, 32) in let b = s256_get_u32(c, 36) in
  let cc = s256_get_u32(c, 40) in let d = s256_get_u32(c, 44) in
  let e = s256_get_u32(c, 48) in let f = s256_get_u32(c, 52) in
  let g = s256_get_u32(c, 56) in let h = s256_get_u32(c, 60) in
  let j = i & 15 in
  let w = s256_sched_word(c, i) in
  let big1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let ch = g ^ (e & (f ^ g)) in
  let t1 = s256_m32(h + big1 + ch + s256_get_u32(c, 320 + i * 4) + w) in
  let big0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let maj = (a & b) | (cc & (a | b)) in
  let t2 = s256_m32(big0 + maj) in
  let _w = s256_set_u32(c, 64 + j * 4, w) in
  let _h = s256_set_u32(c, 60, g) in let _g = s256_set_u32(c, 56, f) in
  let _f = s256_set_u32(c, 52, e) in let _e = s256_set_u32(c, 48, d + t1) in
  let _d = s256_set_u32(c, 44, cc) in let _c = s256_set_u32(c, 40, b) in
  let _b = s256_set_u32(c, 36, a) in let _a = s256_set_u32(c, 32, t1 + t2) in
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

effect(mmap)
fn inc_u64(b:int, off:int) -> int =
  wr_u64_le(b, off, rd_u64_le(b, off) + 1);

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

fn is_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : is_hex_char(buf_byte(p, i));

fn is_hex64(p:int) -> int =
  iterate(is_hex64_step, 64, 1, p);

fn eq_hex64_ci_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : (to_lower_hex(buf_byte(p, i)) == buf_byte(p - 11264 + 240, i) ? 1 : 0);

fn eq_hex64_ci(b:int) -> int =
  iterate(eq_hex64_ci_step, 64, 1, b + 11264);

fn is_skip_dir(p:int) -> int =
  let c0 = buf_byte(p, 0) in
  let c1 = buf_byte(p, 1) in
  let c2 = buf_byte(p, 2) in
  (c0 == 46 && c1 == 0) ? 1 :
  (c0 == 46 && c1 == 46 && c2 == 0) ? 1 :
  (c0 == 46 && c1 == 103 && c2 == 105 && buf_byte(p, 3) == 116 && buf_byte(p, 4) == 0) ? 1 :
  (c0 == 46 && c1 == 98 && c2 == 117 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 100 && buf_byte(p, 6) == 95 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 109 && buf_byte(p, 9) == 112 && buf_byte(p, 10) == 0) ? 1 :
  (c0 == 110 && c1 == 111 && c2 == 100 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 95 && buf_byte(p, 5) == 109 && buf_byte(p, 6) == 111 && buf_byte(p, 7) == 100 && buf_byte(p, 8) == 117 && buf_byte(p, 9) == 108 && buf_byte(p, 10) == 101 && buf_byte(p, 11) == 115 && buf_byte(p, 12) == 0) ? 1 :
  (c0 == 46 && c1 == 103 && c2 == 115 && buf_byte(p, 3) == 45 && buf_byte(p, 4) == 99 && buf_byte(p, 5) == 97 && buf_byte(p, 6) == 99 && buf_byte(p, 7) == 104 && buf_byte(p, 8) == 101 && buf_byte(p, 9) == 0) ? 1 : 0;

fn is_sha256sums(p:int) -> int =
  (buf_byte(p, 0) == 83 && buf_byte(p, 1) == 72 && buf_byte(p, 2) == 65 &&
   buf_byte(p, 3) == 50 && buf_byte(p, 4) == 53 && buf_byte(p, 5) == 54 &&
   buf_byte(p, 6) == 83 && buf_byte(p, 7) == 85 && buf_byte(p, 8) == 77 &&
   buf_byte(p, 9) == 83 && buf_byte(p, 10) == 0) ? 1 : 0;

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
fn push_stack(b:int, path:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp >= 1024 ? (0 - 1) :
  let l = cstr_len(path) in
  l >= 511 ? (0 - 1) :
  let slot = b + 524288 + sp * 512 in
  let _c = copy_bytes(slot, path, l) in
  let _z = buf_set_byte(slot, l, 0) in
  let _s = wr_u64_le(b, 8448, sp + 1) in
  (_c + _z + _s) >= 0 ? 0 : (0 - 1);

effect(mmap)
fn pop_stack_to_cur(b:int) -> int =
  let sp = rd_u64_le(b, 8448) in
  sp <= 0 ? (0 - 1) :
  let nsp = sp - 1 in
  let slot = b + 524288 + nsp * 512 in
  let l = cstr_len(slot) in
  let _c = copy_bytes(b + 8704, slot, l) in
  let _z = buf_set_byte(b + 8704, l, 0) in
  let _s = wr_u64_le(b, 8448, nsp) in
  (_c + _z + _s) >= 0 ? 0 : (0 - 1);

effect(openat, read, close, mmap)
fn stream_hash_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8520) in
  let rem = rd_u64_le(b, 8528) in
  (fd < 0 || rem <= 0) ? acc :
  let want = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, b + 32768, want) in
  n <= 0 ? wr_u64_le(b, 8528, 0 - 1) :
  let _u = gs_sha256_update(b, b + 32768, n) in
  let _r = wr_u64_le(b, 8528, rem - n) in
  acc + ((_u + _r) & 0);

effect(openat, read, close, mmap)
fn hash_file_path(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz <= 16777216) ? 1 : 0 in
  is_reg == 0 ? (let _c = fd >= 0 ? sys_close(fd) : 0 in (_c & 0) - 1) :
  let _in = gs_sha256_init(b) in
  let _fd = wr_u64_le(b, 8520, fd) in
  let _rm = wr_u64_le(b, 8528, sz) in
  let nsteps = (sz + 65535) / 65536 + 16 in
  let _st = sz > 0 ? iterate(stream_hash_step, nsteps, _in + _fd + _rm, b + ((_in + _fd + _rm) & 0)) : (_in + _fd + _rm) in
  let rem = rd_u64_le(b + (_st & 0), 8528) in
  let _cl = sys_close(fd + ((_st + rem) & 0)) in
  let _fn = rem == 0 ? gs_sha256_final(b + (_cl & 0)) : 0 in
  (rem == 0 && _cl == 0 && (_st + _fn) >= 0) ? 0 : (0 - 1);

effect(write, mmap)
fn emit_fail_detail(b:int, detail:int) -> int =
  let _f = inc_u64(b, 8472) in
  let _0 = sys_write(1, "FAIL ", 5) in
  let _1 = sys_write(1, b + 9728, cstr_len(b + 9728)) in
  let _2 = sys_write(1, " ", 1) in
  let _3 = sys_write(1, detail, cstr_len(detail)) in
  let _4 = sys_write(1, "\n", 1) in
  (_f + _0 + _1 + _2 + _3 + _4) >= 0 ? 0 : 1;

effect(write, mmap)
fn emit_fail_str(b:int, code:int) -> int =
  let _f = inc_u64(b, 8472) in
  let _0 = sys_write(1, "FAIL ", 5) in
  let _1 = sys_write(1, b + 9728, cstr_len(b + 9728)) in
  let _2 = code == 1 ? sys_write(1, " unreadable\n", 12) :
           code == 2 ? sys_write(1, " bad_line\n", 10) :
           code == 3 ? sys_write(1, " empty_path\n", 12) :
           code == 4 ? sys_write(1, " path_too_long\n", 15) :
           sys_write(1, " join_overflow\n", 15) in
  (_f + _0 + _1 + _2) >= 0 ? 0 : 1;

effect(openat, read, close, mmap)
fn read_sum_step(acc:int, i:int, b:int) -> int =
  let fd = rd_u64_le(b, 8520) in
  let got = rd_u64_le(b, 8504) in
  (fd < 0 || got >= 1048575) ? acc :
  let n = sys_read(fd, b + 1048576 + got, 1048575 - got) in
  n <= 0 ? wr_u64_le(b, 8520, 0 - 1) + sys_close(fd) :
  wr_u64_le(b, 8504, got + n);

fn find_nl_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 10 ? i : (0 - 1));

effect(openat, read, write, close, mmap)
fn verify_one_line(b:int, start:int, len:int) -> int =
  let base = b + 1048576 + start in
  let llen = (len > 0 && buf_byte(base, len - 1) == 13) ? (len - 1) : len in
  (llen == 0 || buf_byte(base, 0) == 35) ? 0 :
  (llen < 66 || is_hex64(base) == 0 || buf_byte(base, 64) != 32) ? emit_fail_str(b, 2) :
  let p_off0 = 65 in
  let p_off = (p_off0 < llen && (buf_byte(base, p_off0) == 32 || buf_byte(base, p_off0) == 42)) ? (p_off0 + 1) : p_off0 in
  p_off >= llen ? emit_fail_str(b, 3) :
  let rlen0 = llen - p_off in
  rlen0 >= 511 ? emit_fail_str(b, 4) :
  let skip = (rlen0 >= 2 && buf_byte(base, p_off) == 46 && buf_byte(base, p_off + 1) == 47) ? 2 : 0 in
  let rlen = rlen0 - skip in
  let _ce = copy_bytes(b + 11264, base, 64) in
  let _cr = copy_bytes(b + 10752, base + p_off + skip, rlen) in
  let _zr = buf_set_byte(b + 10752 + (_cr & 0), rlen, 0) in
  let jl = join_into(b + 10240, b + 8704, b + 10752 + ((_ce + _cr + _zr) & 0)) in
  jl < 0 ? emit_fail_str(b, 5) :
  let _en = inc_u64(b, 8464) in
  let hrc = hash_file_path(b + ((jl + _en) & 0), b + 10240 + ((jl + _en) & 0)) in
  hrc != 0 ? emit_fail_detail(b, b + 10752) :
  let ok = eq_hex64_ci(b + (hrc & 0)) in
  let _fl = ok == 1 ? 0 : emit_fail_detail(b, b + 10752) in
  (_ce + _cr + _zr + _en + _fl) >= 0 ? 0 : 1;

effect(openat, read, write, close, mmap)
fn sum_line_step(acc:int, i:int, b:int) -> int =
  let slen = rd_u64_le(b, 8504) in
  let pos = rd_u64_le(b, 8512) in
  pos >= slen ? acc :
  let rem = slen - pos in
  let lim = rem > 512 ? 512 : rem in
  let nl = iterate(find_nl_step, lim, 0 - 1, b + 1048576 + pos) in
  let llen = nl >= 0 ? nl : lim in
  let npos = nl >= 0 ? (pos + nl + 1) : (pos + lim) in
  let _np = wr_u64_le(b, 8512, npos) in
  let _vl = verify_one_line(b, pos, llen) in
  acc + ((_np + _vl) & 0);

effect(openat, read, write, close, mmap)
fn verify_manifest(b:int, mpath:int) -> int =
  let ml = cstr_len(mpath) in
  let _cp = copy_bytes(b + 9728, mpath, ml) in
  let _zm = buf_set_byte(b + 9728 + (_cp & 0), ml, 0) in
  let _im = inc_u64(b + (_zm & 0), 8456) in
  let fd = sys_openat(0 - 100, b + 9728 + ((_cp + _zm + _im) & 0), 655360, 0) in
  fd < 0 ? emit_fail_str(b, 1) :
  let _s0 = wr_u64_le(b, 8504, 0) in
  let _s1 = wr_u64_le(b, 8520, fd) in
  let _rd = iterate(read_sum_step, 128, _cp + _zm + _im + _s0 + _s1, b + ((_cp + _zm + _im + _s0 + _s1) & 0)) in
  let rem_fd = rd_u64_le(b + (_rd & 0), 8520) in
  let _cl = rem_fd >= 0 ? sys_close(rem_fd) : 0 in
  let _p0 = wr_u64_le(b + (_cl & 0), 8512, 0) in
  let _lp = iterate(sum_line_step, 4096, _rd + _cl + _p0, b + ((_rd + _cl + _p0) & 0)) in
  _lp >= 0 ? 0 : 1;

effect(openat, read, write, close, mmap)
fn handle_dent_entry(b:int, name:int, dtype:int) -> int =
  is_skip_dir(name) == 1 ? 0 :
  let jl = join_into(b + 9216, b + 8704, name) in
  jl < 0 ? 0 :
  dtype == 4 ? push_stack(b, b + 9216) :
  ((dtype == 8 || dtype == 0) && is_sha256sums(name) == 1) ? verify_manifest(b, b + 9216) : 0;

effect(openat, read, write, close, mmap)
fn dent_step(acc:int, i:int, b:int) -> int =
  let nread = rd_u64_le(b, 8480) in
  let off = rd_u64_le(b, 8488) in
  off >= nread ? acc :
  let ent = b + 16384 + off in
  let reclen = rd_u16_le(ent, 16) in
  reclen == 0 ? wr_u64_le(b, 8488, nread) :
  let dtype = buf_byte(ent, 18) in
  let _no = wr_u64_le(b, 8488, off + reclen) in
  let _h = handle_dent_entry(b, ent + 19, dtype) in
  acc + ((_no + _h) & 0);

effect(openat, getdents64, read, write, close, mmap)
fn drain_chunk_step(acc:int, i:int, b:int) -> int =
  let dfd = rd_u64_le(b, 8496) in
  dfd < 0 ? acc :
  let nr = sys_getdents64(dfd, b + 16384, 16384) in
  nr <= 0 ? wr_u64_le(b, 8496, 0 - 1) + sys_close(dfd) :
  let _nr = wr_u64_le(b, 8480, nr) in
  let _of = wr_u64_le(b, 8488, 0) in
  let _d = iterate(dent_step, 1024, 0, b) in
  acc + ((_nr + _of + _d) & 0);

effect(openat, getdents64, read, write, close, mmap)
fn scan_one_popped(b:int) -> int =
  let _p = pop_stack_to_cur(b) in
  _p < 0 ? 0 :
  let dfd = sys_openat(0 - 100, b + 8704, 720896, 0) in
  dfd < 0 ? inc_u64(b, 8472) :
  let _fd = wr_u64_le(b, 8496, dfd) in
  let _dr = iterate(drain_chunk_step, 512, 0, b) in
  let rem = rd_u64_le(b, 8496) in
  let _cl = rem >= 0 ? sys_close(rem) : 0 in
  (_fd + _dr + _cl) >= 0 ? 0 : 1;

effect(openat, getdents64, read, write, close, mmap)
fn dfs_step(acc:int, i:int, b:int) -> int =
  rd_u64_le(b, 8448) == 0 ? acc : acc + scan_one_popped(b);

fn ph_count_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let pl = (acc & 65535) + (pt == 1 ? 1 : 0) in
  let pi = ((acc >> 16) & 65535) + (pt == 3 ? 1 : 0) in
  let pd = ((acc >> 32) & 65535) + (pt == 2 ? 1 : 0) in
  pl + (pi << 16) + (pd << 32);

effect(openat, read, write, close, mmap, exit_group)
fn do_check_elf(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (is_reg == 0 || got < 64 || cl != 0) ? sys_exit(1) :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? sys_exit(1) :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? sys_exit(1) :
  let etype = rd_u16_le(b, 4352 + 16) in
  let emach = rd_u16_le(b, 4352 + 18) in
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let phnum = rd_u16_le(b, 4352 + 56) in
  (etype != 2 || emach != 62 || phent < 56 || phnum == 0 || phoff + phnum * phent > got) ? sys_exit(1) :
  let ph = iterate(ph_count_step, phnum, 0, b) in
  let pl = ph & 65535 in
  let pi = (ph >> 16) & 65535 in
  let pd = (ph >> 32) & 65535 in
  (pl >= 1 && pi == 0 && pd == 0) ?
    (let _0 = sys_write(1, "{\"ok\":true,\"bytes\":", 19) in
     let _1 = sys_write_i64(1, sz) in
     let _2 = sys_write(1, ",\"pt_load\":", 11) in
     let _3 = sys_write_i64(1, pl) in
     let _4 = sys_write(1, ",\"pt_interp\":", 13) in
     let _5 = sys_write_i64(1, pi) in
     let _6 = sys_write(1, ",\"pt_dynamic\":", 14) in
     let _7 = sys_write_i64(1, pd) in
     let _8 = sys_write(1, "}\n", 2) in
     sys_exit((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) >= 0 ? 0 : 1)) :
    sys_exit(1);

effect(openat, read, write, close, mmap, exit_group)
fn do_sha256(b:int, path:int) -> int =
  let rc = hash_file_path(b, path) in
  rc != 0 ? sys_exit(1) :
  let _0 = sys_write(1, b + 240, 64) in
  let _1 = sys_write(1, "  ", 2) in
  let _2 = sys_write(1, path, cstr_len(path)) in
  let _3 = sys_write(1, "\n", 1) in
  sys_exit((_0 + _1 + _2 + _3) >= 0 ? 0 : 1);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn emit_summary(b:int) -> int =
  let m = rd_u64_le(b, 8456) in
  let e = rd_u64_le(b, 8464) in
  let f = rd_u64_le(b, 8472) in
  let ok = (m > 0 && e > 0 && f == 0) ? 1 : 0 in
  let _0 = sys_write(1, "{\"ok\":", 6) in
  let _1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let _2 = sys_write(1, ",\"manifests\":", 13) in
  let _3 = sys_write_i64(1, m) in
  let _4 = sys_write(1, ",\"entries\":", 11) in
  let _5 = sys_write_i64(1, e) in
  let _6 = sys_write(1, ",\"failed\":", 10) in
  let _7 = sys_write_i64(1, f) in
  let _8 = sys_write(1, "}\n", 2) in
  let _all = _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 in
  sys_exit((_all >= 0 && ok == 1) ? 0 : (_all >= 0 ? 1 : 1));

fn eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

fn eq_dir_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 100 &&
   buf_byte(a, 3) == 105 && buf_byte(a, 4) == 114 && buf_byte(a, 5) == 0) ? 1 : 0;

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
fn push_dirs_step(acc:int, i:int, b:int) -> int =
  let argc = cli_argc() in
  let idx = 1 + i * 2 in
  (idx + 1 >= argc || acc < 0) ? acc :
  let f = cli_argv_ptr(idx) in
  let v = cli_argv_ptr(idx + 1) in
  eq_dir_flag(f) == 1 ?
    (let _p = push_stack(b, v) in _p >= 0 ? acc + 1 : (0 - 1)) :
    (0 - 1);

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn run_dfs(b:int) -> int =
  let _r = iterate(dfs_step, 4096, 0, b) in
  emit_summary(b + (_r & 0));

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(3145728) in
  b <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let _z0 = wr_u64_le(b, 8448, 0) in
  let _z1 = wr_u64_le(b, 8456, 0) in
  let _z2 = wr_u64_le(b, 8464, 0) in
  let _z3 = wr_u64_le(b, 8472, 0) in
  let _zz = (_z0 + _z1 + _z2 + _z3) & 0 in
  argc == 1 ?
    (let _d0 = buf_set_byte(b + 9216, 0, 46) in let _d1 = buf_set_byte(b + 9216, 1, 0) in
     let _p = push_stack(b, b + 9216 + ((_d0 + _d1 + _zz) & 0)) in
     run_dfs(b + (_p & 0))) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     eq_sha_flag(a1) == 1 ? do_sha256(b, a2) :
     eq_elf_flag(a1) == 1 ? do_check_elf(b, a2) :
     (eq_root_flag(a1) == 1 || eq_dir_flag(a1) == 1) ?
       (let _p = push_stack(b, a2) in run_dfs(b + (_p & 0) + _zz)) :
     sys_exit(2)) :
  (argc > 3 && (argc % 2) == 1) ?
    (let npairs = (argc - 1) / 2 in
     let cnt = iterate(push_dirs_step, npairs, 0, b) in
     cnt > 0 ? run_dfs(b + _zz) : sys_exit(2)) :
  sys_exit(2);
