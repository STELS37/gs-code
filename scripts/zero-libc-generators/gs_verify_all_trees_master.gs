// Pure-GS ABI v2 zero-libc Provenance Receipt Verifier (replaces gs_verify_provenance.c).
// Embeds reusable FIPS 180-4 streaming SHA-256 (from w25_sha256_stream.gs).
// Buffer layout inside sys_mmap_rw(1048576):
//   b +      0 ..   4095 : SHA-256 ctx (H[0..7], a..h, W[0..15], block, len, pos, digest, hex, K[0..63])
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   8447 : ELF header read buf (4096 B)
//   b +   8448 ..   8959 : temp rel path C-string buf (512 B)
//   b +   8960 ..   9023 : expected 64-hex line digest buf (64 B)
//   b +   9024 ..   9055 : scratch u32 slots (9024=root_fd_enc, 9028=rel_src, 9032=sums_len, 9036=entries, 9040=pass, 9044=fail)
//   b +   9216 ..  74751 : RECEIPTS_SHA256SUMS content (max 65536 B)
//   b +  75776 ..1048575 : target file read chunk buffer (972800 B, streamed in 65536 B chunks)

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
fn gs_sha256_update(c:int, data_buf:int, len:int) -> int =
  let _r = iterate(s256_update_step, len, data_buf, c) in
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

fn rd_u16_le(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn rd_u32_le(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64_le(b:int, off:int) -> int =
  rd_u32_le(b, off) + rd_u32_le(b, off + 4) * 4294967296;

fn is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn ph_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let hl = (acc % 2 == 1 || pt == 1) ? 1 : 0 in
  let hi = (((acc / 2) % 2) == 1 || pt == 3) ? 2 : 0 in
  let hd = (((acc / 4) % 2) == 1 || pt == 2) ? 4 : 0 in
  hl + hi + hd;

fn check_elf_hdr(b:int, got:int) -> int =
  (got < 64) ? 0 :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? 0 :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? 0 :
  (rd_u16_le(b, 4352 + 18) != 62) ? 0 :
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let phnum = rd_u16_le(b, 4352 + 56) in
  (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
  iterate(ph_step, phnum, 0, b) == 1 ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn do_check_elf(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  let zok = (is_reg == 1 && got == want && cl == 0 && check_elf_hdr(b, got) == 1) ? 1 : 0 in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : (w >= 0 ? 1 : 1));

effect(openat, read, close, mmap)
fn hash_fd_stream(fd:int, b:int) -> int =
  let _in = gs_sha256_init(b) in
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 972800) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + 75776, sz) : (0 - 1) in
  let cl = sys_close(fd) in
  (is_reg == 0 || got != sz || cl != 0) ? 0 :
  let _u = got > 0 ? gs_sha256_update(b, b + 75776, got) : 0 in
  let _fn = gs_sha256_final(b) in
  (_in + _u + _fn) >= 0 ? 1 : 1;

effect(openat, read, write, close, mmap, exit_group)
fn do_sha256_cli(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let ok = fd >= 0 ? hash_fd_stream(fd, b) : 0 in
  let w = ok == 1 ? sys_write(1, b + 240, 64) : 0 in
  let nl = ok == 1 ? sys_write_byte(1, 10) : 0 in
  sys_exit((ok == 1 && w == 64 && nl >= 0) ? 0 : (w >= 0 ? 1 : 1));

fn eq_hex64_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 240 + i) == buf_byte(b, 8960 + i)) ? 1 : 0;

effect(mmap)
fn copy_rel_step(acc:int, i:int, b:int) -> int =
  let src = s256_get_u32(b, 9028) in
  let c = buf_byte(b, src + i) in
  let _w = buf_set_byte(b, 8448 + i, c) in
  acc + (_w & 0);

effect(mmap)
fn has_dotdot_step(acc:int, i:int, b:int) -> int =
  let rlen = s256_get_u32(b, 9024) in
  let c0 = buf_byte(b, 8448 + i) in
  let c1 = i + 1 < rlen ? buf_byte(b, 8448 + i + 1) : 0 in
  let prev = i == 0 ? 47 : buf_byte(b, 8448 + i - 1) in
  let next = i + 2 == rlen ? 47 : buf_byte(b, 8448 + i + 2) in
  (acc == 1 || (prev == 47 && c0 == 46 && c1 == 46 && next == 47)) ? 1 : 0;

effect(mmap)
fn check_hex_step(acc:int, i:int, b:int) -> int =
  let c = buf_byte(b, s256_get_u32(b, 9028) + i) in
  let _w = buf_set_byte(b, 8960 + i, c) in
  (acc == 1 && is_hex_lower(c) == 1 && _w >= 0) ? 1 : 0;

fn ends_with_elf(b:int, rlen:int) -> int =
  (rlen >= 4 &&
   buf_byte(b, 8448 + rlen - 4) == 46 &&
   buf_byte(b, 8448 + rlen - 3) == 101 &&
   buf_byte(b, 8448 + rlen - 2) == 108 &&
   buf_byte(b, 8448 + rlen - 1) == 102) ? 1 : 0;

effect(mmap)
fn copy_hdr_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 4352 + i, buf_byte(b, 75776 + i)) in
  acc + (_w & 0);

effect(mmap)
fn verify_elf_extra(b:int, mode:int, sz:int, rlen:int) -> int =
  let is_elf = ends_with_elf(b, rlen) in
  is_elf == 0 ? 0 :
  let _ec = s256_set_u32(b, 9048, s256_get_u32(b, 9048) + 1) in
  let xok = (mode & 73) != 0 ? 1 : 0 in
  let _ex = xok == 1 ? s256_set_u32(b, 9056, s256_get_u32(b, 9056) + 1) : 0 in
  let hlen = sz < 4096 ? sz : 4096 in
  let _ch = iterate(copy_hdr_step, hlen, 0, b) in
  let zok = check_elf_hdr(b, hlen + (_ch & 0)) == 1 ? 1 : 0 in
  let _zl = zok == 1 ? s256_set_u32(b, 9060, s256_get_u32(b, 9060) + 1) : 0 in
  let ef = (xok == 0 ? 1 : 0) + (zok == 0 ? 1 : 0) in
  let _ef = ef > 0 ? s256_set_u32(b, 9044, s256_get_u32(b, 9044) + ef) : 0 in
  (_ec + _ex + _zl + _ef) >= 0 ? 1 : 0;

effect(openat, read, close, mmap)
fn verify_one_entry(b:int, lstart:int, llen:int, dir_fd:int) -> int =
  (llen < 67 || buf_byte(b, lstart + 64) != 32) ? 0 :
  let sp2 = buf_byte(b, lstart + 65) in
  (sp2 != 32 && sp2 != 42) ? 0 :
  let _u0 = s256_set_u32(b, 9028, lstart) in
  let hex_ok = iterate(check_hex_step, 64 + (_u0 & 0), 1, b) in
  hex_ok == 0 ? 0 :
  let rlen = llen - 66 in
  (rlen <= 0 || rlen >= 500) ? 0 :
  let _u1 = s256_set_u32(b, 9028, lstart + 66) in
  let _c0 = iterate(copy_rel_step, rlen + (_u1 & 0), 0, b) in
  let _z0 = buf_set_byte(b, 8448 + rlen, 0) in
  let _u2 = s256_set_u32(b, 9024, rlen) in
  let bad_rel = (buf_byte(b, 8448) == 47 || iterate(has_dotdot_step, rlen + (_c0 + _z0 + _u2) * 0, 0, b) == 1) ? 1 : 0 in
  bad_rel == 1 ? 0 :
  let fd = sys_openat(dir_fd, b + 8448, 0, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz <= 972800) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + 75776, sz) : (0 - 1) in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (is_reg == 0 || got != sz || cl != 0) ? 0 :
  let _in = gs_sha256_init(b) in
  let _u = got > 0 ? gs_sha256_update(b, b + 75776, got) : 0 in
  let _fn = gs_sha256_final(b) in
  let heq = iterate(eq_hex64_step, 64 + ((_in + _u + _fn) >= 0 ? 0 : 0), 1, b) in
  let _ex = verify_elf_extra(b, mode, sz, rlen) in
  (heq == 1 && _ex >= 0) ? 1 : (_ex >= 0 ? 0 : 0);

effect(openat, read, close, mmap)
fn scan_line_step(acc:int, i:int, b:int) -> int =
  let sums_len = s256_get_u32(b, 9032) in
  let lstart = acc in
  let is_eol = (i == sums_len || buf_byte(b, 9216 + i) == 10) ? 1 : 0 in
  is_eol == 0 ? lstart :
  let raw_len = i - lstart in
  let llen = (raw_len > 0 && buf_byte(b, 9216 + i - 1) == 13) ? raw_len - 1 : raw_len in
  let skip = (llen == 0 || buf_byte(b, 9216 + lstart) == 35) ? 1 : 0 in
  let raw_rfd = s256_get_u32(b, 9052) in
  let dir_fd = raw_rfd == 999999 ? (0 - 100) : raw_rfd in
  let _e = skip == 0 ? s256_set_u32(b, 9036, s256_get_u32(b, 9036) + 1) : 0 in
  let vok = skip == 0 ? verify_one_entry(b, 9216 + lstart, llen, dir_fd) : 0 in
  let _p = (skip == 0 && vok == 1) ? s256_set_u32(b, 9040, s256_get_u32(b, 9040) + 1) : 0 in
  let _f = (skip == 0 && vok == 0) ? s256_set_u32(b, 9044, s256_get_u32(b, 9044) + 1) : 0 in
  (i + 1) + ((_e + _p + _f) >= 0 ? 0 : 0);

effect(openat, read, write, close, mmap, exit_group)
fn emit_result(b:int, cd:int) -> int =
  let entries = s256_get_u32(b, 9036) in
  let pass = s256_get_u32(b, 9040) in
  let ec = s256_get_u32(b, 9048) in
  let ex = s256_get_u32(b, 9056) in
  let zl = s256_get_u32(b, 9060) in
  let failed = s256_get_u32(b, 9044) + (cd == 0 ? 0 : 1) in
  let ok = (entries > 0 && failed == 0 && pass == entries && ex == ec && zl == ec) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true,\"entries\":", 15) : sys_write(1, "false,\"entries\":", 16) in
  let w2 = sys_write_i64(1, entries) in
  let w3 = sys_write(1, ",\"pass\":", 8) in
  let w4 = sys_write_i64(1, pass) in
  let w5 = sys_write(1, ",\"elfChecked\":", 14) in
  let w6 = sys_write_i64(1, ec) in
  let w7 = sys_write(1, ",\"execOk\":", 10) in
  let w8 = sys_write_i64(1, ex) in
  let w9 = sys_write(1, ",\"zeroLibc\":", 12) in
  let wa = sys_write_i64(1, zl) in
  let wb = sys_write(1, ",\"failed\":", 10) in
  let wc = sys_write_i64(1, failed) in
  let wd = sys_write(1, "}\n", 2) in
  let wok = (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + wa + wb + wc + wd) > 0 ? 1 : 0 in
  sys_exit((ok == 1 && wok == 1) ? 0 : (wok >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(dir_fd:int, b:int) -> int =
  let mfd = dir_fd >= 0 ? sys_openat(dir_fd, "SHA256SUMS\0", 0, 0) : (0 - 1) in
  let fst = mfd >= 0 ? sys_fstat(mfd, b + 4096) : (0 - 1) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (mfd >= 0 && fst == 0 && sz > 0 && sz <= 65536) ? 1 : 0 in
  let got = ok == 1 ? sys_read(mfd, b + 9216, sz) : 0 in
  let cl = mfd >= 0 ? sys_close(mfd) : 0 in
  (ok == 0 || got != sz || cl != 0) ? (
    let cd = dir_fd >= 0 ? sys_close(dir_fd) : 0 in
    let w = sys_write(1, "{\"ok\":false,\"entries\":0,\"pass\":0,\"elfChecked\":0,\"execOk\":0,\"zeroLibc\":0,\"failed\":1}\n", 84) in
    sys_exit((w + cd) >= 0 ? 1 : 1)
  ) :
  let _r = s256_set_u32(b, 9052, dir_fd < 0 ? 999999 : dir_fd) in
  let _l = s256_set_u32(b, 9032, got) in
  let _e = s256_set_u32(b, 9036, 0) in
  let _p = s256_set_u32(b, 9040, 0) in
  let _f = s256_set_u32(b, 9044, 0) in
  let _ec = s256_set_u32(b, 9048, 0) in
  let _ex = s256_set_u32(b, 9056, 0) in
  let _zl = s256_set_u32(b, 9060, 0) in
  let _s = iterate(scan_line_step, got + 1 + ((_r + _l + _e + _p + _f + _ec + _ex + _zl) >= 0 ? 0 : 0), 0, b) in
  let cd = dir_fd >= 0 ? sys_close(dir_fd) : 0 in
  emit_result(b, cd + ((_s >= 0) ? 0 : 0));

effect(openat, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit(w >= 0 ? 2 : 2);

fn is_flag_c(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99) ? 1 : 0;

fn is_flag_s(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115) ? 1 : 0;

fn is_flag_r(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 111) ? 1 : 0;

fn is_flag_d(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 100 && buf_byte(p, 3) == 105) ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn close_and_verify(rfd:int, dfd:int, b:int) -> int =
  let cr = rfd >= 0 ? sys_close(rfd) : 0 in
  run_verify_dir(cr == 0 ? dfd : (0 - 1), b);

effect(openat, read, write, close, mmap, exit_group)
fn run_root(rfd:int, b:int) -> int =
  close_and_verify(rfd, rfd >= 0 ? sys_openat(rfd, "integration/all-trees-master-gate\0", 65536, 0) : (0 - 1), b);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac == 1 ? run_root(sys_openat(0 - 100, ".\0", 65536, 0), b) :
  ac == 3 && is_flag_c(cli_argv_ptr(1)) == 1 ? do_check_elf(cli_argv_ptr(2), b) :
  ac == 3 && is_flag_s(cli_argv_ptr(1)) == 1 ? do_sha256_cli(cli_argv_ptr(2), b) :
  ac == 3 && is_flag_d(cli_argv_ptr(1)) == 1 ? run_verify_dir(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), b) :
  ac == 3 && is_flag_r(cli_argv_ptr(1)) == 1 ? run_root(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), b) :
  ac == 5 && is_flag_r(cli_argv_ptr(1)) == 1 && is_flag_d(cli_argv_ptr(3)) == 1 ? run_verify_dir(sys_openat(0 - 100, cli_argv_ptr(4), 65536, 0), b) :
  ac == 5 && is_flag_d(cli_argv_ptr(1)) == 1 && is_flag_r(cli_argv_ptr(3)) == 1 ? run_verify_dir(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), b) :
  bad_args(ac);
