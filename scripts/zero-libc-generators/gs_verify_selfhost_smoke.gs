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


effect(mmap)
fn sm_set_u32(b:int, off:int, v:int) -> int = s256_set_u32(b, off, v);

effect(mmap)
fn sm_get_u32(b:int, off:int) -> int = s256_get_u32(b, off);

effect(mmap)
fn sm_set_i64(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off + 0, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) >= 0 ? 1 : 0;

effect(mmap)
fn sm_get_i32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn sm_len_step(acc:int, i:int, p:int) -> int =
  acc < i ? acc : (buf_byte(p, i) == 0 ? i : i + 1);

effect(mmap)
fn sm_cstr_len(p:int) -> int = iterate(sm_len_step, 512, 0, p);

effect(mmap)
fn sm_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  _w >= 0 ? acc + 1 : acc;

effect(mmap)
fn sm_copy(dst:int, src:int, n:int) -> int = iterate(sm_copy_step, n, 0, dst, src);

effect(mmap)
fn sm_eq_step(acc:int, i:int, a:int, b:int) -> int =
  acc == 0 ? 0 : (buf_byte(a, i) == buf_byte(b, i) ? 1 : 0);

effect(mmap)
fn sm_mem_eq(a:int, b:int, n:int) -> int = iterate(sm_eq_step, n, 1, a, b);

effect(mmap)
fn sm_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

effect(mmap)
fn sm_is_id0(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

effect(mmap)
fn sm_is_id(c:int) -> int =
  (sm_is_id0(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

effect(mmap)
fn sm_trim_step(n:int, i:int, p:int) -> int =
  n > 1 && buf_byte(p, n - 1) == 47 ? n - 1 : n;

effect(mmap)
fn sm_join(dst:int, root:int, rel:int) -> int =
  let rl = iterate(sm_trim_step, 16, sm_cstr_len(root), root) in
  let sl = sm_cstr_len(rel) in
  let need = (rl > 0 && buf_byte(root, rl - 1) != 47) ? 1 : 0 in
  let _0 = sm_copy(dst, root, rl) in
  let _1 = need == 1 ? buf_set_byte(dst, rl, 47) : 0 in
  let _2 = sm_copy(dst + rl + need, rel, sl) in
  let _3 = buf_set_byte(dst, rl + need + sl, 0) in
  (_0 + _1 + _2 + _3) >= 0 ? (rl + need + sl) : (0 - 1);

effect(read, mmap)
fn sm_read_step(acc:int, i:int, fd:int, buf:int, cap:int) -> int =
  acc < 0 ? acc : (
    let done = acc & 1 in
    let got = acc >> 1 in
    done == 1 || got >= cap ? (got << 1) | 1 : (
      let rem = cap - got in
      let want = rem > 65536 ? 65536 : rem in
      let n = sys_read(fd, buf + got, want) in
      n < 0 ? (0 - 1) : n == 0 ? (got << 1) | 1 : ((got + n) << 1)
    )
  );

effect(read, mmap)
fn sm_read_fd_all(fd:int, buf:int, cap:int) -> int =
  let st = iterate(sm_read_step, 128, 0, fd, buf, cap) in
  st < 0 ? (0 - 1) : (st >> 1);

effect(openat, read, close, mmap)
fn sm_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sm_read_fd_all(fd, buf, cap) in
    let _c = sys_close(fd) in
    _c >= 0 ? n : n
  );

effect(write, mmap)
fn sm_write_step(acc:int, i:int, fd:int, buf:int, len:int) -> int =
  acc < 0 ? acc : acc >= len ? acc : (
    let rem = len - acc in
    let want = rem > 65536 ? 65536 : rem in
    let n = sys_write(fd, buf + acc, want) in
    n <= 0 ? (0 - 1) : acc + n
  );

effect(write, mmap)
fn sm_write_all(fd:int, buf:int, len:int) -> int =
  let w = iterate(sm_write_step, 128, 0, fd, buf, len) in
  w == len ? 0 : (0 - 1);

effect(mmap)
fn sm_elf_ph_step(acc:int, i:int, buf:int, phoff:int, phent:int) -> int =
  let pt = rd_u32_le(buf, phoff + i * phent) in
  let lc = acc & 65535 in
  let ic = (acc >> 16) & 65535 in
  let dc = (acc >> 32) & 65535 in
  (pt == 1 ? lc + 1 : lc) | ((pt == 3 ? ic + 1 : ic) << 16) | ((pt == 2 ? dc + 1 : dc) << 32);

effect(mmap)
fn sm_check_elf(buf:int, len:int) -> int =
  len < 64 ? 0 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 0 :
  (buf_byte(buf, 4) != 2 || buf_byte(buf, 5) != 1 || rd_u16_le(buf, 18) != 62) ? 0 : (
    let phoff = rd_u64_le(buf, 32) in
    let phent = rd_u16_le(buf, 54) in
    let phnum = rd_u16_le(buf, 56) in
    (phent < 56 || phnum == 0 || phoff > len || phent * phnum > len - phoff) ? 0 :
    (1 << 48) | iterate(sm_elf_ph_step, phnum, 0, buf, phoff, phent)
  );

effect(openat, read, write, close, mmap, exit_group)
fn sm_cmd_check_elf(path:int, b:int) -> int =
  let n = sm_read_file(path, b + 65536, 4194304) in
  let info = n > 0 ? sm_check_elf(b + 65536, n) : 0 in
  let lc = info & 65535 in
  let ic = (info >> 16) & 65535 in
  let dc = (info >> 32) & 65535 in
  let ok = ((info >> 48) == 1 && lc > 0 && ic == 0 && dc == 0) ? 1 : 0 in
  let w0 = ok == 1 ? sys_write(1, "{\"ok\":true,\"bytes\":", 19) : sys_write(1, "{\"ok\":false,\"bytes\":", 20) in
  let w1 = sys_write_i64(1, n > 0 ? n : 0) in
  let w2 = sys_write(1, ",\"pt_load\":", 11) in
  let w3 = sys_write_i64(1, lc) in
  let w4 = sys_write(1, ",\"pt_interp\":", 13) in
  let w5 = sys_write_i64(1, ic) in
  let w6 = sys_write(1, ",\"pt_dynamic\":", 14) in
  let w7 = sys_write_i64(1, dc) in
  let w8 = sys_write(1, "}\n", 2) in
  let _w = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 in
  sys_exit((ok == 1 && _w > 0) ? 0 : (_w >= 0 ? 1 : 1));

effect(mmap)
fn sm_hash_buf(b:int, src:int, len:int) -> int =
  let _i = gs_sha256_init(b) in
  let _u = _i >= 0 ? gs_sha256_update(b, src, len) : 0 in
  let _f = _u >= 0 ? gs_sha256_final(b) : 0 in
  (_i + _u + _f) >= 0 ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn sm_cmd_sha256(path:int, b:int) -> int =
  let n = sm_read_file(path, b + 65536, 4194304) in
  n < 0 ? sys_exit(1) : (
    let _h = sm_hash_buf(b, b + 65536, n) in
    let w0 = _h == 1 ? sys_write(1, b + 240, 64) : (0 - 1) in
    let w1 = sys_write(1, "  ", 2) in
    let w2 = sys_write(1, path, sm_cstr_len(path)) in
    let w3 = sys_write_byte(1, 10) in
    let _w = w0 + w1 + w2 + w3 in
    sys_exit(_w >= 0 ? 0 : 1)
  );

effect(mmap)
fn sm_flag_kind(p:int) -> int =
  let l = sm_cstr_len(p) in
  l == 13 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 ? 1 :
  l == 8 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 ? 2 :
  l == 6 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 ? 3 :
  l == 9 && buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 103 ? 4 :
  0;

effect(mmap)
fn sm_put_str_id(b:int, dst:int, id:int) -> int =
  id == 0 ? (
    let _0 = buf_set_byte(b, dst+0, 115) in let _1 = buf_set_byte(b, dst+1, 101) in let _2 = buf_set_byte(b, dst+2, 108) in
    let _3 = buf_set_byte(b, dst+3, 102) in let _4 = buf_set_byte(b, dst+4, 104) in let _5 = buf_set_byte(b, dst+5, 111) in
    let _6 = buf_set_byte(b, dst+6, 115) in let _7 = buf_set_byte(b, dst+7, 116) in let _8 = buf_set_byte(b, dst+8, 45) in
    let _9 = buf_set_byte(b, dst+9, 112) in let _10 = buf_set_byte(b, dst+10, 117) in let _11 = buf_set_byte(b, dst+11, 114) in
    let _12 = buf_set_byte(b, dst+12, 101) in let _13 = buf_set_byte(b, dst+13, 45) in let _14 = buf_set_byte(b, dst+14, 103) in
    let _15 = buf_set_byte(b, dst+15, 115) in let _16 = buf_set_byte(b, dst+16, 47) in let _17 = buf_set_byte(b, dst+17, 103) in
    let _18 = buf_set_byte(b, dst+18, 101) in let _19 = buf_set_byte(b, dst+19, 110) in let _20 = buf_set_byte(b, dst+20, 0) in
    (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20) >= 0 ? (b + dst) : 0
  ) : (
    let _0 = buf_set_byte(b, dst+0, 46) in let _1 = buf_set_byte(b, dst+1, 0) in
    (_0 + _1) >= 0 ? (b + dst) : 0
  );

effect(mmap)
fn sm_put_bname_a(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 110) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 118) in
  let _5 = buf_set_byte(dst, 5, 101) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 111) in
  let _9 = buf_set_byte(dst, 9, 117) in
  let _10 = buf_set_byte(dst, 10, 114) in
  let _11 = buf_set_byte(dst, 11, 99) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 105) in
  let _15 = buf_set_byte(dst, 15, 110) in
  let _16 = buf_set_byte(dst, 16, 118) in
  let _17 = buf_set_byte(dst, 17, 101) in
  let _18 = buf_set_byte(dst, 18, 110) in
  let _19 = buf_set_byte(dst, 19, 116) in
  let _20 = buf_set_byte(dst, 20, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20) >= 0 ? 21 : 21;

effect(mmap)
fn sm_put_bname_b(dst:int) -> int =
  let _0 = buf_set_byte(dst, 21, 114) in
  let _1 = buf_set_byte(dst, 22, 121) in
  let _2 = buf_set_byte(dst, 23, 45) in
  let _3 = buf_set_byte(dst, 24, 98) in
  let _4 = buf_set_byte(dst, 25, 117) in
  let _5 = buf_set_byte(dst, 26, 105) in
  let _6 = buf_set_byte(dst, 27, 108) in
  let _7 = buf_set_byte(dst, 28, 100) in
  let _8 = buf_set_byte(dst, 29, 101) in
  let _9 = buf_set_byte(dst, 30, 114) in
  let _10 = buf_set_byte(dst, 31, 45) in
  let _11 = buf_set_byte(dst, 32, 108) in
  let _12 = buf_set_byte(dst, 33, 105) in
  let _13 = buf_set_byte(dst, 34, 110) in
  let _14 = buf_set_byte(dst, 35, 117) in
  let _15 = buf_set_byte(dst, 36, 120) in
  let _16 = buf_set_byte(dst, 37, 46) in
  let _17 = buf_set_byte(dst, 38, 101) in
  let _18 = buf_set_byte(dst, 39, 108) in
  let _19 = buf_set_byte(dst, 40, 102) in
  let _20 = buf_set_byte(dst, 41, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20) >= 0 ? 21 : 21;

effect(mmap)
fn sm_put_bname(dst:int) -> int = sm_put_bname_a(dst) + sm_put_bname_b(dst);

effect(mmap)
fn sm_put_rname_a(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 110) in
  let _1 = buf_set_byte(dst, 1, 97) in
  let _2 = buf_set_byte(dst, 2, 116) in
  let _3 = buf_set_byte(dst, 3, 105) in
  let _4 = buf_set_byte(dst, 4, 118) in
  let _5 = buf_set_byte(dst, 5, 101) in
  let _6 = buf_set_byte(dst, 6, 45) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 111) in
  let _9 = buf_set_byte(dst, 9, 117) in
  let _10 = buf_set_byte(dst, 10, 114) in
  let _11 = buf_set_byte(dst, 11, 99) in
  let _12 = buf_set_byte(dst, 12, 101) in
  let _13 = buf_set_byte(dst, 13, 45) in
  let _14 = buf_set_byte(dst, 14, 105) in
  let _15 = buf_set_byte(dst, 15, 110) in
  let _16 = buf_set_byte(dst, 16, 118) in
  let _17 = buf_set_byte(dst, 17, 101) in
  let _18 = buf_set_byte(dst, 18, 110) in
  let _19 = buf_set_byte(dst, 19, 116) in
  let _20 = buf_set_byte(dst, 20, 111) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20) >= 0 ? 21 : 21;

effect(mmap)
fn sm_put_rname_b(dst:int) -> int =
  let _0 = buf_set_byte(dst, 21, 114) in
  let _1 = buf_set_byte(dst, 22, 121) in
  let _2 = buf_set_byte(dst, 23, 45) in
  let _3 = buf_set_byte(dst, 24, 114) in
  let _4 = buf_set_byte(dst, 25, 101) in
  let _5 = buf_set_byte(dst, 26, 115) in
  let _6 = buf_set_byte(dst, 27, 111) in
  let _7 = buf_set_byte(dst, 28, 108) in
  let _8 = buf_set_byte(dst, 29, 118) in
  let _9 = buf_set_byte(dst, 30, 101) in
  let _10 = buf_set_byte(dst, 31, 114) in
  let _11 = buf_set_byte(dst, 32, 45) in
  let _12 = buf_set_byte(dst, 33, 108) in
  let _13 = buf_set_byte(dst, 34, 105) in
  let _14 = buf_set_byte(dst, 35, 110) in
  let _15 = buf_set_byte(dst, 36, 117) in
  let _16 = buf_set_byte(dst, 37, 120) in
  let _17 = buf_set_byte(dst, 38, 46) in
  let _18 = buf_set_byte(dst, 39, 101) in
  let _19 = buf_set_byte(dst, 40, 108) in
  let _20 = buf_set_byte(dst, 41, 102) in
  let _21 = buf_set_byte(dst, 42, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21) >= 0 ? 22 : 22;

effect(mmap)
fn sm_put_rname(dst:int) -> int = sm_put_rname_a(dst) + sm_put_rname_b(dst);

effect(openat, read, write, close, mmap, exit_group)
fn sm_smoke_fail(b:int, root:int, gen_dir:int) -> int =
  let bp = b + 2048 in
  let rp = b + 4096 in
  let _l0 = sm_cstr_len(gen_dir) in
  let _0 = sm_copy(bp, gen_dir, _l0) in
  let _1 = buf_set_byte(bp, _l0, 47) in
  let _2 = sm_put_bname(bp + _l0 + 1) in
  let nb = (_0 + _1 + _2) >= 0 ? sm_read_file(bp, b + 65536, 4194304) : 0 in
  let bi = nb > 0 ? sm_check_elf(b + 65536, nb) : 0 in
  let bok = ((bi >> 48) == 1 && (bi & 65535) > 0 && ((bi >> 16) & 65535) == 0 && ((bi >> 32) & 65535) == 0) ? 1 : 0 in
  bok == 0 ? (let w = sys_write(1, "{\"ok\":false,\"error\":\"invalid_builder_elf\"}\n", 43) in sys_exit(w >= 0 ? 1 : 1)) : (
    let _3 = sm_copy(rp, gen_dir, _l0) in
    let _4 = buf_set_byte(rp, _l0, 47) in
    let _5 = sm_put_rname(rp + _l0 + 1) in
    let nr = (_3 + _4 + _5) >= 0 ? sm_read_file(rp, b + 65536, 4194304) : 0 in
    let ri = nr > 0 ? sm_check_elf(b + 65536, nr) : 0 in
    let rok = ((ri >> 48) == 1 && (ri & 65535) > 0 && ((ri >> 16) & 65535) == 0 && ((ri >> 32) & 65535) == 0) ? 1 : 0 in
    rok == 0 ? (let w = sys_write(1, "{\"ok\":false,\"error\":\"invalid_resolver_elf\"}\n", 44) in sys_exit(w >= 0 ? 1 : 1)) :
    sys_exit((_0+_1+_2+_3+_4+_5) >= 0 ? 1 : 1)
  );

effect(mmap)
fn sm_parse_step(acc:int, i:int, b:int, ac:int) -> int =
  let idx = sm_get_u32(b, 1200) in
  let err = sm_get_u32(b, 1204) in
  (err != 0 || idx >= ac) ? acc : (
    let arg = cli_argv_ptr(idx) in
    let fk = sm_flag_kind(arg) in
    fk == 1 && idx + 1 < ac ? (
      let _m = sm_set_u32(b, 1208, 1) in
      let _p = sm_set_i64(b, 1216, cli_argv_ptr(idx + 1)) in
      let _i = sm_set_u32(b, 1200, ac) in
      (_m + _p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 2 && idx + 1 < ac ? (
      let _m = sm_set_u32(b, 1208, 2) in
      let _p = sm_set_i64(b, 1216, cli_argv_ptr(idx + 1)) in
      let _i = sm_set_u32(b, 1200, ac) in
      (_m + _p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 3 && idx + 1 < ac ? (
      let _p = sm_set_i64(b, 1224, cli_argv_ptr(idx + 1)) in
      let _i = sm_set_u32(b, 1200, idx + 2) in
      (_p + _i) >= 0 ? acc + 1 : acc
    ) : fk == 4 && idx + 1 < ac ? (
      let _p = sm_set_i64(b, 1232, cli_argv_ptr(idx + 1)) in
      let _i = sm_set_u32(b, 1200, idx + 2) in
      (_p + _i) >= 0 ? acc + 1 : acc
    ) : (
      let _e = sm_set_u32(b, 1204, 1) in
      _e >= 0 ? acc : acc
    )
  );

effect(write, exit_group)
fn sm_bad_args(x:int) -> int =
  let w = sys_write(2, "ERR: unknown argument\n", 22) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(8388608) in
  let ac = cli_argc() in
  let _i0 = sm_set_u32(b, 1200, 1) in
  let _i1 = sm_set_u32(b, 1204, 0) in
  let _i2 = sm_set_u32(b, 1208, 0) in
  let _i3 = sm_set_i64(b, 1216, 0) in
  let dot = sm_put_str_id(b, 1300, 1) in
  let _i4 = sm_set_i64(b, 1224, dot) in
  let _i5 = sm_set_i64(b, 1232, 0) in
  let _ps = (_i0+_i1+_i2+_i3+_i4+_i5) >= 0 ? iterate(sm_parse_step, 32, 0, b, ac) : 0 in
  let err = _ps >= 0 ? sm_get_u32(b, 1204) : 1 in
  let mode = _ps >= 0 ? sm_get_u32(b, 1208) : 0 in
  let mpath = rd_u64_le(b, 1216) in
  let root = rd_u64_le(b, 1224) in
  let gd0 = rd_u64_le(b, 1232) in
  let def_gd = sm_put_str_id(b, 1400, 0) in
  let gd_buf = b + 1500 in
  let _jl = gd0 == 0 ? sm_join(gd_buf, root, def_gd) : 0 in
  let gen_dir = gd0 != 0 ? gd0 : (_jl >= 0 ? gd_buf : gd_buf) in
  err != 0 ? sm_bad_args(ac) :
  mode == 1 ? sm_cmd_check_elf(mpath, b) :
  mode == 2 ? sm_cmd_sha256(mpath, b) :
  sm_smoke_fail(b, root, gen_dir);
