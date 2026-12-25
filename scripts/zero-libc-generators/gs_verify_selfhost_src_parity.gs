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

effect(mmap)
fn check_hdr_at(b:int, sz:int, dst_off:int) -> int =
  let hlen = sz < 4096 ? sz : 4096 in
  let _ch = iterate(copy_elf_hdr_step, hlen + dst_off * 0, dst_off, b) in
  check_elf_hdr(b, hlen + (_ch & 0)) == 1 ? sz : (0 - 1);

effect(openat, read, close, mmap)
fn hash_fd_at(fd:int, b:int, slot:int, is_elf:int) -> int =
  let dst_off = slot == 0 ? 16384 : 524288 in
  let dig_off = slot == 0 ? 8448 : 8480 in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz <= 450000) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + dst_off, sz) : (0 - 1) in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (is_reg == 0 || got != sz || cl != 0) ? (0 - 1) :
  let _in = gs_sha256_init(b) in
  let _u = got > 0 ? gs_sha256_update(b, b + dst_off, got) : 0 in
  let _fn = gs_sha256_final(b) in
  let _cp = iterate(copy_dig_step, 32 + ((_in + _u + _fn) >= 0 ? 0 : 0), dig_off, b) in
  is_elf == 1 ? check_hdr_at(b, sz + (_cp & 0), dst_off) : (sz + (_cp & 0));

effect(mmap)
fn copy_dig_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, acc + i, buf_byte(b, 208 + i)) in
  acc + (_w & 0);

effect(mmap)
fn copy_elf_hdr_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 4352 + i, buf_byte(b, acc + i)) in
  acc + (_w & 0);

fn eq_dig32_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 8448 + i) == buf_byte(b, 8480 + i)) ? 1 : 0;

effect(openat, read, close, mmap)
fn cmp_pair_fds(fa:int, fb:int, b:int, is_elf:int) -> int =
  let sa = hash_fd_at(fa, b, 0, is_elf) in
  let sb = hash_fd_at(fb, b, 1, is_elf) in
  (sa >= 0 && sb >= 0 && sa == sb && iterate(eq_dig32_step, 32, 1, b) == 1) ? sa : (0 - 1);

effect(openat, read, write, close, mmap, exit_group)
fn do_sha256_cli(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let sz = hash_fd_at(fd, b, 0, 0) in
  let w = sz >= 0 ? sys_write(1, b + 240, 64) : 0 in
  let nl = sz >= 0 ? sys_write_byte(1, 10) : 0 in
  sys_exit((sz >= 0 && w == 64 && nl >= 0) ? 0 : (w >= 0 ? 1 : 1));


effect(mmap)
fn sp_len_step(acc:int, i:int, p:int) -> int =
  acc < i ? acc : (buf_byte(p, i) == 0 ? i : i + 1);

effect(mmap)
fn sp_cstr_len(p:int) -> int = iterate(sp_len_step, 512, 0, p);

effect(mmap)
fn sp_trim_step(n:int, i:int, p:int) -> int =
  n > 1 && buf_byte(p, n - 1) == 47 ? n - 1 : n;

effect(mmap)
fn sp_trim_slash(p:int, n:int) -> int = iterate(sp_trim_step, 16, n, p);

effect(mmap)
fn sp_copy_step(acc:int, i:int, b:int, dst:int, src:int) -> int =
  let _w = buf_set_byte(b, dst + i, buf_byte(src, i)) in
  _w >= 0 ? acc + 1 : acc;

effect(mmap)
fn sp_eq_step(acc:int, i:int, a:int, b:int) -> int =
  acc == 0 ? 0 : (buf_byte(a, i) == buf_byte(b, i) ? 1 : 0);


effect(mmap)
fn sp_put_n0(b:int, p:int) -> int =
  let _0 = buf_set_byte(b, p + 0, 115) in let _1 = buf_set_byte(b, p + 1, 111) in let _2 = buf_set_byte(b, p + 2, 117) in let _3 = buf_set_byte(b, p + 3, 114) in
  let _4 = buf_set_byte(b, p + 4, 99) in let _5 = buf_set_byte(b, p + 5, 101) in let _6 = buf_set_byte(b, p + 6, 45) in let _7 = buf_set_byte(b, p + 7, 105) in
  let _8 = buf_set_byte(b, p + 8, 110) in let _9 = buf_set_byte(b, p + 9, 118) in let _10 = buf_set_byte(b, p + 10, 101) in let _11 = buf_set_byte(b, p + 11, 110) in
  let _12 = buf_set_byte(b, p + 12, 116) in let _13 = buf_set_byte(b, p + 13, 111) in let _14 = buf_set_byte(b, p + 14, 114) in let _15 = buf_set_byte(b, p + 15, 121) in
  let _16 = buf_set_byte(b, p + 16, 45) in let _17 = buf_set_byte(b, p + 17, 98) in let _18 = buf_set_byte(b, p + 18, 117) in let _19 = buf_set_byte(b, p + 19, 105) in
  let _20 = buf_set_byte(b, p + 20, 108) in let _21 = buf_set_byte(b, p + 21, 100) in let _22 = buf_set_byte(b, p + 22, 101) in let _23 = buf_set_byte(b, p + 23, 114) in
  let _24 = buf_set_byte(b, p + 24, 46) in let _25 = buf_set_byte(b, p + 25, 103) in let _26 = buf_set_byte(b, p + 26, 115) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26) >= 0 ? 27 : 27;

effect(mmap)
fn sp_put_n1(b:int, p:int) -> int =
  let _0 = buf_set_byte(b, p + 0, 115) in let _1 = buf_set_byte(b, p + 1, 111) in let _2 = buf_set_byte(b, p + 2, 117) in let _3 = buf_set_byte(b, p + 3, 114) in
  let _4 = buf_set_byte(b, p + 4, 99) in let _5 = buf_set_byte(b, p + 5, 101) in let _6 = buf_set_byte(b, p + 6, 45) in let _7 = buf_set_byte(b, p + 7, 105) in
  let _8 = buf_set_byte(b, p + 8, 110) in let _9 = buf_set_byte(b, p + 9, 118) in let _10 = buf_set_byte(b, p + 10, 101) in let _11 = buf_set_byte(b, p + 11, 110) in
  let _12 = buf_set_byte(b, p + 12, 116) in let _13 = buf_set_byte(b, p + 13, 111) in let _14 = buf_set_byte(b, p + 14, 114) in let _15 = buf_set_byte(b, p + 15, 121) in
  let _16 = buf_set_byte(b, p + 16, 45) in let _17 = buf_set_byte(b, p + 17, 114) in let _18 = buf_set_byte(b, p + 18, 101) in let _19 = buf_set_byte(b, p + 19, 115) in
  let _20 = buf_set_byte(b, p + 20, 111) in let _21 = buf_set_byte(b, p + 21, 108) in let _22 = buf_set_byte(b, p + 22, 118) in let _23 = buf_set_byte(b, p + 23, 101) in
  let _24 = buf_set_byte(b, p + 24, 114) in let _25 = buf_set_byte(b, p + 25, 46) in let _26 = buf_set_byte(b, p + 26, 103) in let _27 = buf_set_byte(b, p + 27, 115) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27) >= 0 ? 28 : 28;

effect(mmap)
fn sp_put_n2(b:int, p:int) -> int =
  let _0 = buf_set_byte(b, p + 0, 114) in let _1 = buf_set_byte(b, p + 1, 101) in let _2 = buf_set_byte(b, p + 2, 99) in let _3 = buf_set_byte(b, p + 3, 111) in
  let _4 = buf_set_byte(b, p + 4, 114) in let _5 = buf_set_byte(b, p + 5, 100) in let _6 = buf_set_byte(b, p + 6, 45) in let _7 = buf_set_byte(b, p + 7, 112) in
  let _8 = buf_set_byte(b, p + 8, 114) in let _9 = buf_set_byte(b, p + 9, 111) in let _10 = buf_set_byte(b, p + 10, 106) in let _11 = buf_set_byte(b, p + 11, 101) in
  let _12 = buf_set_byte(b, p + 12, 99) in let _13 = buf_set_byte(b, p + 13, 116) in let _14 = buf_set_byte(b, p + 14, 111) in let _15 = buf_set_byte(b, p + 15, 114) in
  let _16 = buf_set_byte(b, p + 16, 46) in let _17 = buf_set_byte(b, p + 17, 103) in let _18 = buf_set_byte(b, p + 18, 115) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18) >= 0 ? 19 : 19;

effect(mmap)
fn sp_put_n3(b:int, p:int) -> int =
  let _0 = buf_set_byte(b, p + 0, 114) in let _1 = buf_set_byte(b, p + 1, 101) in let _2 = buf_set_byte(b, p + 2, 99) in let _3 = buf_set_byte(b, p + 3, 111) in
  let _4 = buf_set_byte(b, p + 4, 114) in let _5 = buf_set_byte(b, p + 5, 100) in let _6 = buf_set_byte(b, p + 6, 45) in let _7 = buf_set_byte(b, p + 7, 101) in
  let _8 = buf_set_byte(b, p + 8, 109) in let _9 = buf_set_byte(b, p + 9, 105) in let _10 = buf_set_byte(b, p + 10, 116) in let _11 = buf_set_byte(b, p + 11, 116) in
  let _12 = buf_set_byte(b, p + 12, 101) in let _13 = buf_set_byte(b, p + 13, 114) in let _14 = buf_set_byte(b, p + 14, 46) in let _15 = buf_set_byte(b, p + 15, 103) in
  let _16 = buf_set_byte(b, p + 16, 115) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) >= 0 ? 17 : 17;

effect(mmap)
fn sp_put_n4(b:int, p:int) -> int =
  let _0 = buf_set_byte(b, p + 0, 114) in let _1 = buf_set_byte(b, p + 1, 101) in let _2 = buf_set_byte(b, p + 2, 99) in let _3 = buf_set_byte(b, p + 3, 111) in
  let _4 = buf_set_byte(b, p + 4, 114) in let _5 = buf_set_byte(b, p + 5, 100) in let _6 = buf_set_byte(b, p + 6, 45) in let _7 = buf_set_byte(b, p + 7, 101) in
  let _8 = buf_set_byte(b, p + 8, 108) in let _9 = buf_set_byte(b, p + 9, 102) in let _10 = buf_set_byte(b, p + 10, 45) in let _11 = buf_set_byte(b, p + 11, 108) in
  let _12 = buf_set_byte(b, p + 12, 105) in let _13 = buf_set_byte(b, p + 13, 110) in let _14 = buf_set_byte(b, p + 14, 107) in let _15 = buf_set_byte(b, p + 15, 101) in
  let _16 = buf_set_byte(b, p + 16, 114) in let _17 = buf_set_byte(b, p + 17, 46) in let _18 = buf_set_byte(b, p + 18, 103) in let _19 = buf_set_byte(b, p + 19, 115) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19) >= 0 ? 20 : 20;

effect(mmap)
fn sp_join_id(b:int, dst:int, root_p:int, name_id:int) -> int =
  let rl = sp_trim_slash(root_p, sp_cstr_len(root_p)) in
  let need_s = (rl == 1 && buf_byte(root_p, 0) == 47) ? 0 : 1 in
  let _0 = iterate(sp_copy_step, rl, 0, b, dst, root_p) in
  let p1 = dst + rl in
  let _1 = need_s == 1 ? buf_set_byte(b, p1, 47) : 0 in
  let p2 = p1 + need_s in
  let _m0 = buf_set_byte(b, p2 + 0, 115) in let _m1 = buf_set_byte(b, p2 + 1, 101) in let _m2 = buf_set_byte(b, p2 + 2, 108) in
  let _m3 = buf_set_byte(b, p2 + 3, 102) in let _m4 = buf_set_byte(b, p2 + 4, 104) in let _m5 = buf_set_byte(b, p2 + 5, 111) in
  let _m6 = buf_set_byte(b, p2 + 6, 115) in let _m7 = buf_set_byte(b, p2 + 7, 116) in let _m8 = buf_set_byte(b, p2 + 8, 45) in
  let _m9 = buf_set_byte(b, p2 + 9, 112) in let _m10 = buf_set_byte(b, p2 + 10, 117) in let _m11 = buf_set_byte(b, p2 + 11, 114) in
  let _m12 = buf_set_byte(b, p2 + 12, 101) in let _m13 = buf_set_byte(b, p2 + 13, 45) in let _m14 = buf_set_byte(b, p2 + 14, 103) in
  let _m15 = buf_set_byte(b, p2 + 15, 115) in let _m16 = buf_set_byte(b, p2 + 16, 47) in let _m17 = buf_set_byte(b, p2 + 17, 115) in
  let _m18 = buf_set_byte(b, p2 + 18, 114) in let _m19 = buf_set_byte(b, p2 + 19, 99) in let _m20 = buf_set_byte(b, p2 + 20, 47) in
  let p3 = p2 + 21 in
  let _n = name_id == 0 ? sp_put_n0(b, p3) : name_id == 1 ? sp_put_n1(b, p3) : name_id == 2 ? sp_put_n2(b, p3) : name_id == 3 ? sp_put_n3(b, p3) : sp_put_n4(b, p3) in
  let p4 = p3 + _n in
  let _z = buf_set_byte(b, p4, 0) in
  (_0 + _1 + _m0 + _m1 + _m2 + _m3 + _m4 + _m5 + _m6 + _m7 + _m8 + _m9 + _m10 + _m11 + _m12 + _m13 + _m14 + _m15 + _m16 + _m17 + _m18 + _m19 + _m20 + _z) >= 0 ? (p4 - dst) : (0 - 1);

effect(mmap)
fn sp_put_rel_id(b:int, dst:int, name_id:int) -> int =
  let _0 = buf_set_byte(b, dst + 0, 46) in let _1 = buf_set_byte(b, dst + 1, 46) in let _2 = buf_set_byte(b, dst + 2, 47) in
  let _3 = buf_set_byte(b, dst + 3, 46) in let _4 = buf_set_byte(b, dst + 4, 46) in let _5 = buf_set_byte(b, dst + 5, 47) in
  let _6 = buf_set_byte(b, dst + 6, 115) in let _7 = buf_set_byte(b, dst + 7, 114) in let _8 = buf_set_byte(b, dst + 8, 99) in
  let _9 = buf_set_byte(b, dst + 9, 47) in let _10 = buf_set_byte(b, dst + 10, 115) in let _11 = buf_set_byte(b, dst + 11, 101) in
  let _12 = buf_set_byte(b, dst + 12, 108) in let _13 = buf_set_byte(b, dst + 13, 102) in let _14 = buf_set_byte(b, dst + 14, 104) in
  let _15 = buf_set_byte(b, dst + 15, 111) in let _16 = buf_set_byte(b, dst + 16, 115) in let _17 = buf_set_byte(b, dst + 17, 116) in
  let _18 = buf_set_byte(b, dst + 18, 47) in
  let nl = name_id == 0 ? sp_put_n0(b, dst + 19) : name_id == 1 ? sp_put_n1(b, dst + 19) : name_id == 2 ? sp_put_n2(b, dst + 19) : name_id == 3 ? sp_put_n3(b, dst + 19) : sp_put_n4(b, dst + 19) in
  let _z = buf_set_byte(b, dst + 19 + nl, 0) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _z) >= 0 ? (19 + nl) : (0 - 1);

effect(openat, read, close, mmap, fs_rw)
fn sp_check_symlink(b:int, root_p:int, name_id:int) -> int =
  let pl = sp_join_id(b, 9216, root_p, name_id) in
  let rl = pl > 0 ? sys_readlink(b + 9216, b + 10240, 1023) : (0 - 1) in
  rl <= 0 ? (0 - 1) : (
    let el = sp_put_rel_id(b, 11264, name_id) in
    (el == rl && iterate(sp_eq_step, rl, 1, b + 10240, b + 11264) == 1) ? 1 : 0
  );

effect(openat, read, close, mmap, fs_rw)
fn sp_check_one(b:int, root_p:int, da:int, db:int, name_id:int) -> int =
  let _pn = name_id == 0 ? sp_put_n0(b, 12288) : name_id == 1 ? sp_put_n1(b, 12288) : name_id == 2 ? sp_put_n2(b, 12288) : name_id == 3 ? sp_put_n3(b, 12288) : sp_put_n4(b, 12288) in
  let _pz = buf_set_byte(b, 12288 + _pn, 0) in
  let fa = _pz >= 0 ? sys_openat(da, b + 12288, 131072, 0) : (0 - 1) in
  let sa = fa >= 0 ? hash_fd_at(fa, b, 0, 0) : (0 - 1) in
  sa <= 0 ? s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1) : (
    let sl = sp_check_symlink(b, root_p, name_id) in
    sl == 1 ? (
      let _m = s256_set_u32(b, 9024, s256_get_u32(b, 9024) + 1) in
      let _t = s256_set_u32(b, 9028, s256_get_u32(b, 9028) + sa) in
      (_m + _t) >= 0 ? 1 : 0
    ) : sl == 0 ? s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1) : (
      let fb = sys_openat(db, b + 12288, 131072, 0) in
      let sb = fb >= 0 ? hash_fd_at(fb, b, 1, 0) : (0 - 1) in
      let eq = (sb == sa && iterate(eq_dig32_step, 32, 1, b) == 1) ? 1 : 0 in
      eq == 1 ? (
        let _m = s256_set_u32(b, 9024, s256_get_u32(b, 9024) + 1) in
        let _t = s256_set_u32(b, 9028, s256_get_u32(b, 9028) + sa) in
        (_m + _t) >= 0 ? 1 : 0
      ) : s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1)
    )
  );

effect(openat, read, close, mmap)
fn sp_check_sha_gs(b:int, da:int) -> int =
  let f = sys_openat(da, "sha256.gs\0", 131072, 0) in
  let sz = f >= 0 ? hash_fd_at(f, b, 0, 0) : (0 - 1) in
  sz > 0 ? s256_set_u32(b, 9036, 1) : s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1);

effect(openat, read, write, close, mmap, fs_rw, exit_group)
fn sp_emit(b:int) -> int =
  let matched = s256_get_u32(b, 9024) in
  let tbytes = s256_get_u32(b, 9028) in
  let failed = s256_get_u32(b, 9032) in
  let sgs = s256_get_u32(b, 9036) in
  let ok = (failed == 0 && matched == 5 && sgs == 1) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true,\"matched\":", 15) : sys_write(1, "false,\"matched\":", 16) in
  let w2 = sys_write_i64(1, matched) in
  let w3 = sgs == 1 ? sys_write(1, ",\"sha256GsOk\":true", 18) : sys_write(1, ",\"sha256GsOk\":false", 19) in
  let w4 = sys_write(1, ",\"totalBytes\":", 14) in
  let w5 = sys_write_i64(1, tbytes) in
  let w6 = sys_write(1, ",\"failed\":", 10) in
  let w7 = sys_write_i64(1, failed) in
  let w8 = sys_write(1, "}\n", 2) in
  let _w = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 in
  sys_exit((ok == 1 && _w > 0) ? 0 : (_w >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, fs_rw, exit_group)
fn sp_run_root(root_p:int, b:int) -> int =
  let _z0 = s256_set_u32(b, 9024, 0) in
  let _z1 = s256_set_u32(b, 9028, 0) in
  let _z2 = s256_set_u32(b, 9032, 0) in
  let _z3 = s256_set_u32(b, 9036, 0) in
  let rfd = sys_openat(0 - 100, root_p, 65536, 0) in
  let da = rfd >= 0 ? sys_openat(rfd, "src/selfhost\0", 65536, 0) : (0 - 1) in
  let db = rfd >= 0 ? sys_openat(rfd, "selfhost-pure-gs/src\0", 65536, 0) : (0 - 1) in
  let _c0 = rfd >= 0 ? sys_close(rfd) : 0 in
  let _0 = (da >= 0 && db >= 0) ? sp_check_one(b, root_p, da, db, 0) : s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1) in
  let _1 = (da >= 0 && db >= 0) ? sp_check_one(b, root_p, da, db, 1) : s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1) in
  let _2 = (da >= 0 && db >= 0) ? sp_check_one(b, root_p, da, db, 2) : s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1) in
  let _3 = (da >= 0 && db >= 0) ? sp_check_one(b, root_p, da, db, 3) : s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1) in
  let _4 = (da >= 0 && db >= 0) ? sp_check_one(b, root_p, da, db, 4) : s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1) in
  let _5 = da >= 0 ? sp_check_sha_gs(b, da) : s256_set_u32(b, 9032, s256_get_u32(b, 9032) + 1) in
  let _ca = da >= 0 ? sys_close(da) : 0 in
  let _cb = db >= 0 ? sys_close(db) : 0 in
  sp_emit(b + ((_z0 + _z1 + _z2 + _z3 + _c0 + _0 + _1 + _2 + _3 + _4 + _5 + _ca + _cb) >= 0 ? 0 : 0));

effect(openat, read, write, close, mmap, exit_group)
fn sp_bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit(w >= 0 ? 2 : 2);

effect(mmap)
fn sp_is_flag(p:int, c2:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == c2) ? 1 : 0;

effect(openat, read, write, close, mmap, fs_rw, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let _d0 = buf_set_byte(b, 13312, 46) in
  let _d1 = buf_set_byte(b, 13313, 0) in
  let ac = cli_argc() in
  ac == 1 ? sp_run_root(b + 13312, b + ((_d0 + _d1) >= 0 ? 0 : 0)) :
  ac == 3 && sp_is_flag(cli_argv_ptr(1), 99) == 1 ? do_check_elf(cli_argv_ptr(2), b) :
  ac == 3 && sp_is_flag(cli_argv_ptr(1), 115) == 1 ? do_sha256_cli(cli_argv_ptr(2), b) :
  ac == 3 && sp_is_flag(cli_argv_ptr(1), 114) == 1 ? sp_run_root(cli_argv_ptr(2), b) :
  sp_bad_args(ac);
