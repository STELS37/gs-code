// Pure-GS Unit 6 (FULL PARITY): gs_driver_compile_main.gs
// Implements: --compile (with inline RV/effect passes), --det-compile,
// --doctor, --fixed-point, --version/-V, --help/-h, unknown flag,
// and delegation to Units 1/2/5. Zero libc, DET=true, ZERO new .c files.

// ---- Arena layout (16 MiB via sys_mmap_rw) ----
fn o_stat(m:int) -> int = m + 0;
fn o_ts(m:int) -> int = m + 160;
fn o_wst(m:int) -> int = m + 192;
fn o_pipe(m:int) -> int = m + 208;
fn o_dig(m:int) -> int = m + 224;
fn o_dig2(m:int) -> int = m + 288;
fn o_argv(m:int) -> int = m + 512;
fn o_argv2(m:int) -> int = m + 1024;
fn o_envp(m:int) -> int = m + 2304;
fn o_deps(m:int) -> int = m + 2560;
fn o_exe(m:int) -> int = m + 4608;
fn o_dir1(m:int) -> int = m + 5632;
fn o_dir2(m:int) -> int = m + 6656;
fn o_root(m:int) -> int = m + 7680;
fn o_cand(m:int) -> int = m + 8704;
fn o_probe(m:int) -> int = m + 9728;
fn o_lnch(m:int) -> int = m + 10752;
fn o_gdir(m:int) -> int = m + 11776;
fn o_egen(m:int) -> int = m + 12800;
fn o_flags(m:int) -> int = m + 14336;
fn o_r1(m:int) -> int = m + 14848;
fn o_r2(m:int) -> int = m + 15360;
fn o_emask(m:int) -> int = m + 15872;
fn o_rvp(m:int) -> int = m + 16000;
fn o_sk(m:int) -> int = m + 16384;
fn o_sh(m:int) -> int = m + 16640;
fn o_sw(m:int) -> int = m + 16704;
fn o_sb(m:int) -> int = m + 16960;
fn o_out(m:int) -> int = m + 17408;
fn o_lit(m:int) -> int = m + 32768;
fn o_tmp(m:int) -> int = m + 40960;
fn o_fbuf(m:int) -> int = m + 65536;
fn o_fbuf2(m:int) -> int = m + 4259840;
fn o_cap(m:int) -> int = m + 8454144;
fn o_hex(m:int) -> int = m + 10551296;
fn o_hex2(m:int) -> int = m + 10551552;

// ---- Byte / u32 / u64 helpers ----
effect(mmap)
fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn rd_u16_le(p:int, off:int) -> int =
  buf_byte(p, off) | (buf_byte(p, off + 1) << 8);

effect(mmap)
fn rd_u32_le(p:int, off:int) -> int =
  buf_byte(p, off) |
  (buf_byte(p, off + 1) << 8) |
  (buf_byte(p, off + 2) << 16) |
  (buf_byte(p, off + 3) << 24);

effect(mmap)
fn rd_u32_be(p:int, off:int) -> int =
  (buf_byte(p, off) << 24) |
  (buf_byte(p, off + 1) << 16) |
  (buf_byte(p, off + 2) << 8) |
  buf_byte(p, off + 3);

effect(mmap)
fn wr_u32_le(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn wr_u32_be(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off, (v >> 24) & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 16) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 8) & 255) in
  let _3 = buf_set_byte(p, off + 3, v & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u64_le(p:int, off:int) -> int =
  buf_byte(p, off) |
  (buf_byte(p, off + 1) << 8) |
  (buf_byte(p, off + 2) << 16) |
  (buf_byte(p, off + 3) << 24) |
  (buf_byte(p, off + 4) << 32) |
  (buf_byte(p, off + 5) << 40) |
  (buf_byte(p, off + 6) << 48) |
  (buf_byte(p, off + 7) << 56);

effect(mmap)
fn wr_u64_le(p:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(p, off, v & 255) in
  let _1 = buf_set_byte(p, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(p, off + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, off + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(p, off + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, off + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(p, off + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
fn cstr_len_step(acc:int, k:int, p:int) -> int =
  (acc >> 32) != 0 ? acc :
  buf_byte(p, k) == 0 ? (k | (1 << 32)) :
  (k + 1);

effect(mmap)
fn cstr_len(p:int) -> int =
  p == 0 ? 0 :
  (let st = iterate(cstr_len_step, 4096, 0, p) in
   st & 4294967295);

effect(mmap)
fn cstr_eq_step(st:int, k:int, a:int, b:int) -> int =
  (st >> 32) != 0 ? st :
  (let ca = buf_byte(a, k) in
   let cb = buf_byte(b, k) in
   ca != cb ? (2 << 32) :
   ca == 0 ? (1 << 32) :
   (k + 1));

effect(mmap)
fn cstr_eq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let st = iterate(cstr_eq_step, 4096, 0, a, b) in
   (st >> 32) == 1 ? 1 : 0);

effect(mmap)
fn copy_mem_step(st:int, k:int, dst:int, src:int, n:int) -> int =
  k >= n ? st :
  let _s = buf_set_byte(dst, k, buf_byte(src, k)) in
  st + (_s & 0);

effect(mmap)
fn copy_mem(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(copy_mem_step, n, 0, dst, src, n);

effect(mmap)
fn copy_cstr_lim(dst:int, cap:int, src:int) -> int =
  let n = cstr_len(src) in
  (n + 1 > cap) ? buf_set_byte(dst, 0, 0) :
  (let _c = copy_mem(dst, src, n) in
   let _z = buf_set_byte(dst, n, 0) in
   (_c + _z) & 0);

effect(mmap)
fn buf_append_bytes(dst:int, pos:int, src:int, n:int) -> int =
  let _c = copy_mem(dst + pos, src, n) in
  pos + n + (_c & 0);

effect(mmap)
fn buf_append_cstr(dst:int, pos:int, src:int) -> int =
  buf_append_bytes(dst, pos, src, cstr_len(src));

effect(mmap)
fn buf_append_byte(dst:int, pos:int, c:int) -> int =
  let _s = buf_set_byte(dst, pos, c & 255) in
  pos + 1 + (_s & 0);

effect(mmap)
fn dec_rev_step(v:int, k:int, dst:int, pos:int) -> int =
  v == 0 ? 0 :
  (let q = v / 10 in
   let r = v - (q * 10) in
   let _s = buf_set_byte(dst, pos + k, 48 + r) in
   let _z = q == 0 ? buf_set_byte(dst, pos + k + 1, 0) : 0 in
   q + ((_s + _z) & 0));

effect(mmap)
fn dec_len_step(acc:int, k:int, dst:int, pos:int) -> int =
  (acc >> 32) != 0 ? acc :
  buf_byte(dst, pos + k) == 0 ? (k | (1 << 32)) :
  (k + 1);

effect(mmap)
fn dec_digits_rev(dst:int, pos:int, v:int) -> int =
  let _0 = buf_set_byte(dst, pos, 0) in
  let _1 = iterate(dec_rev_step, 24, v + (_0 & 0), dst, pos) in
  let st = iterate(dec_len_step, 24, 0 + (_1 & 0), dst, pos) in
  pos + (st & 4294967295);

effect(mmap)
fn reverse_slice_step(st:int, _k:int, dst:int) -> int =
  let l = st & 4294967295 in
  let r = (st >> 32) & 4294967295 in
  l >= r ? st :
  let a = buf_byte(dst, l) in
  let b = buf_byte(dst, r) in
  let _1 = buf_set_byte(dst, l, b) in
  let _2 = buf_set_byte(dst, r, a) in
  ((l + 1) | ((r - 1) << 32)) + ((_1 + _2) & 0);

effect(mmap)
fn buf_append_i64(dst:int, pos:int, v:int) -> int =
  v == 0 ? buf_append_byte(dst, pos, 48) :
  v < 0 ?
    (let p1 = buf_append_byte(dst, pos, 45) in
     let e = dec_digits_rev(dst, p1, 0 - v) in
     let _r = iterate(reverse_slice_step, 32, p1 | ((e - 1) << 32), dst) in
     e + (_r & 0)) :
  (let e = dec_digits_rev(dst, pos, v) in
   let _r = iterate(reverse_slice_step, 32, pos | ((e - 1) << 32), dst) in
   e + (_r & 0));

effect(mmap)
fn join_path(dst:int, cap:int, a:int, b:int) -> int =
  let al = cstr_len(a) in
  let bl = cstr_len(b) in
  let need_slash = (al > 0 && buf_byte(a, al - 1) != 47) ? 1 : 0 in
  (al + need_slash + bl + 1 > cap) ? buf_set_byte(dst, 0, 0) :
  (let _1 = copy_mem(dst, a, al) in
   let p1 = al + (_1 & 0) in
   let _2 = need_slash == 1 ? buf_set_byte(dst, p1, 47) : 0 in
   let p2 = p1 + need_slash + (_2 & 0) in
   let _3 = copy_mem(dst + p2, b, bl) in
   let _4 = buf_set_byte(dst, p2 + bl, 0) in
   (_3 + _4) & 0);

effect(mmap)
fn append_suffix(dst:int, cap:int, a:int, suf:int) -> int =
  let al = cstr_len(a) in
  let sl = cstr_len(suf) in
  (al + sl + 1 > cap) ? buf_set_byte(dst, 0, 0) :
  (let _1 = copy_mem(dst, a, al) in
   let _2 = copy_mem(dst + al, suf, sl) in
   let _3 = buf_set_byte(dst, al + sl, 0) in
   (_1 + _2 + _3) & 0);

effect(mmap)
fn trim_slash_step(n:int, _k:int, p:int) -> int =
  n <= 1 ? n :
  buf_byte(p, n - 1) != 47 ? n :
  (let _z = buf_set_byte(p, n - 1, 0) in (n - 1) + (_z & 0));

effect(mmap)
fn find_slash_step(n:int, _k:int, p:int) -> int =
  n <= 0 ? 0 :
  buf_byte(p, n - 1) == 47 ? n :
  n - 1;

effect(mmap)
fn dirname_inplace(p:int) -> int =
  let n0 = cstr_len(p) in
  let n1 = iterate(trim_slash_step, 1024, n0, p) in
  let n2 = iterate(find_slash_step, 1024, n1, p) in
  n2 == 0 ?
    (let _0 = buf_set_byte(p, 0, 46) in let _1 = buf_set_byte(p, 1, 0) in 0 + ((_0 + _1) & 0)) :
  n2 == 1 ?
    (let _1 = buf_set_byte(p, 1, 0) in 1 + (_1 & 0)) :
  (let _z = buf_set_byte(p, n2 - 1, 0) in 1 + (_z & 0));

// ---- SHA-256 (pure-GS) ----
fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

effect(mmap)
fn sha_init_k(k:int) -> int =
  let _k0 = (wr_u32_le(k, 0, 1116352408) + wr_u32_le(k, 4, 1899447441) + wr_u32_le(k, 8, 3049323471) + wr_u32_le(k, 12, 3921009573)) & 0 in
  let _k1 = (wr_u32_le(k, 16, 961987163) + wr_u32_le(k, 20, 1508970993) + wr_u32_le(k, 24, 2453635748) + wr_u32_le(k, 28, 2870763221)) & 0 in
  let _k2 = (wr_u32_le(k, 32, 3624381080) + wr_u32_le(k, 36, 310598401) + wr_u32_le(k, 40, 607225278) + wr_u32_le(k, 44, 1426881987)) & 0 in
  let _k3 = (wr_u32_le(k, 48, 1925078388) + wr_u32_le(k, 52, 2162078206) + wr_u32_le(k, 56, 2614888103) + wr_u32_le(k, 60, 3248222580)) & 0 in
  let _k4 = (wr_u32_le(k, 64, 3835390401) + wr_u32_le(k, 68, 4022224774) + wr_u32_le(k, 72, 264347078) + wr_u32_le(k, 76, 604807628)) & 0 in
  let _k5 = (wr_u32_le(k, 80, 770255983) + wr_u32_le(k, 84, 1249150122) + wr_u32_le(k, 88, 1555081692) + wr_u32_le(k, 92, 1996064986)) & 0 in
  let _k6 = (wr_u32_le(k, 96, 2554220882) + wr_u32_le(k, 100, 2821834349) + wr_u32_le(k, 104, 2952996808) + wr_u32_le(k, 108, 3210313671)) & 0 in
  let _k7 = (wr_u32_le(k, 112, 3336571891) + wr_u32_le(k, 116, 3584528711) + wr_u32_le(k, 120, 113926993) + wr_u32_le(k, 124, 338241895)) & 0 in
  let _k8 = (wr_u32_le(k, 128, 666307205) + wr_u32_le(k, 132, 773529912) + wr_u32_le(k, 136, 1294757372) + wr_u32_le(k, 140, 1396182291)) & 0 in
  let _k9 = (wr_u32_le(k, 144, 1695183700) + wr_u32_le(k, 148, 1986661051) + wr_u32_le(k, 152, 2177026350) + wr_u32_le(k, 156, 2456956037)) & 0 in
  let _k10 = (wr_u32_le(k, 160, 2730485921) + wr_u32_le(k, 164, 2820302411) + wr_u32_le(k, 168, 3259730800) + wr_u32_le(k, 172, 3345764771)) & 0 in
  let _k11 = (wr_u32_le(k, 176, 3516065817) + wr_u32_le(k, 180, 3600352804) + wr_u32_le(k, 184, 4094571909) + wr_u32_le(k, 188, 275423344)) & 0 in
  let _k12 = (wr_u32_le(k, 192, 430227734) + wr_u32_le(k, 196, 506948616) + wr_u32_le(k, 200, 659060556) + wr_u32_le(k, 204, 883997877)) & 0 in
  let _k13 = (wr_u32_le(k, 208, 958139571) + wr_u32_le(k, 212, 1322822218) + wr_u32_le(k, 216, 1537002063) + wr_u32_le(k, 220, 1747873779)) & 0 in
  let _k14 = (wr_u32_le(k, 224, 1955562222) + wr_u32_le(k, 228, 2024104815) + wr_u32_le(k, 232, 2227730452) + wr_u32_le(k, 236, 2361852424)) & 0 in
  let _k15 = (wr_u32_le(k, 240, 2428436474) + wr_u32_le(k, 244, 2756734187) + wr_u32_le(k, 248, 3204031479) + wr_u32_le(k, 252, 3329325298)) & 0 in
  (_k0 + _k0 + _k0 + _k0 + _k1 + _k1 + _k1 + _k1 + _k2 + _k2 + _k2 + _k2 + _k3 + _k3 + _k3 + _k3) & 0;

effect(mmap)
fn sha_init_h(h:int) -> int =
  let _0 = wr_u32_le(h, 0, 1779033703) in
  let _1 = wr_u32_le(h, 4, 3144134277) in
  let _2 = wr_u32_le(h, 8, 1013904242) in
  let _3 = wr_u32_le(h, 12, 2773480762) in
  let _4 = wr_u32_le(h, 16, 1359893119) in
  let _5 = wr_u32_le(h, 20, 2600822924) in
  let _6 = wr_u32_le(h, 24, 528734635) in
  let _7 = wr_u32_le(h, 28, 1541459225) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
fn sha_w_load_step(st:int, i:int, w:int, blk:int) -> int =
  let _z = wr_u32_le(w, i * 4, rd_u32_be(blk, i * 4)) in st + (_z & 0);

effect(mmap)
fn sha_w_ext_step(st:int, k:int, w:int) -> int =
  let i = k + 16 in
  let w15 = rd_u32_le(w, (i - 15) * 4) in
  let w2 = rd_u32_le(w, (i - 2) * 4) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
  let v = (rd_u32_le(w, (i - 16) * 4) + s0 + rd_u32_le(w, (i - 7) * 4) + s1) & 4294967295 in
  let _z = wr_u32_le(w, i * 4, v) in
  st + (_z & 0);

effect(mmap)
fn sha_comp_step(st:int, i:int, m:int) -> int =
  let s = o_sh(m) + 32 in
  let a = rd_u32_le(s, 0) in
  let b = rd_u32_le(s, 4) in
  let c = rd_u32_le(s, 8) in
  let d = rd_u32_le(s, 12) in
  let e = rd_u32_le(s, 16) in
  let f = rd_u32_le(s, 20) in
  let g = rd_u32_le(s, 24) in
  let h = rd_u32_le(s, 28) in
  let s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = (h + s1 + ch + rd_u32_le(o_sk(m), i * 4) + rd_u32_le(o_sw(m), i * 4)) & 4294967295 in
  let s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & b) ^ (a & c) ^ (b & c) in
  let t2 = (s0 + maj) & 4294967295 in
  let _0 = wr_u32_le(s, 28, g) in
  let _1 = wr_u32_le(s, 24, f) in
  let _2 = wr_u32_le(s, 20, e) in
  let _3 = wr_u32_le(s, 16, (d + t1) & 4294967295) in
  let _4 = wr_u32_le(s, 12, c) in
  let _5 = wr_u32_le(s, 8, b) in
  let _6 = wr_u32_le(s, 4, a) in
  let _7 = wr_u32_le(s, 0, (t1 + t2) & 4294967295) in
  st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn sha_add_step(st:int, i:int, m:int) -> int =
  let h = o_sh(m) in
  let s = h + 32 in
  let _z = wr_u32_le(h, i * 4, (rd_u32_le(h, i * 4) + rd_u32_le(s, i * 4)) & 4294967295) in
  st + (_z & 0);

effect(mmap)
fn sha_compress_block(m:int, blk:int) -> int =
  let w = o_sw(m) in
  let h = o_sh(m) in
  let s = h + 32 in
  let _l = iterate(sha_w_load_step, 16, 0, w, blk) in
  let _e = iterate(sha_w_ext_step, 48, _l & 0, w) in
  let _cp = copy_mem(s, h, 32) in
  let _c = iterate(sha_comp_step, 64, (_e + _cp) & 0, m) in
  iterate(sha_add_step, 8, _c & 0, m);

effect(mmap)
fn sha_blk_loop_step(st:int, k:int, m:int, data:int, nblk:int) -> int =
  k >= nblk ? st : sha_compress_block(m, data + k * 64);

effect(mmap)
fn zero_step(st:int, k:int, p:int, n:int) -> int =
  k >= n ? st : (let _z = buf_set_byte(p, k, 0) in st + (_z & 0));

effect(mmap)
fn sha_out_step(st:int, i:int, m:int, dig:int) -> int =
  let _z = wr_u32_be(dig, i * 4, rd_u32_le(o_sh(m), i * 4)) in st + (_z & 0);

effect(mmap)
fn sha256_buf(m:int, data:int, dlen:int, dig:int) -> int =
  let _ih = sha_init_h(o_sh(m)) in
  let nfull = dlen / 64 in
  let _fl = nfull > 0 ? iterate(sha_blk_loop_step, nfull, _ih & 0, m, data, nfull) : (_ih & 0) in
  let rem = dlen - (nfull * 64) in
  let pb = o_sb(m) in
  let _z0 = iterate(zero_step, 128, _fl & 0, pb, 128) in
  let _cp = rem > 0 ? copy_mem(pb, data + nfull * 64, rem) : 0 in
  let _80 = buf_set_byte(pb, rem, 128) in
  let tlen = rem >= 56 ? 128 : 64 in
  let bits = dlen * 8 in
  let _bl0 = wr_u32_be(pb, tlen - 8, (bits >> 32) & 4294967295) in
  let _bl1 = wr_u32_be(pb, tlen - 4, bits & 4294967295) in
  let _p1 = sha_compress_block(m + ((_z0 + _cp + _80 + _bl0 + _bl1) & 0), pb) in
  let _p2 = tlen == 128 ? sha_compress_block(m + (_p1 & 0), pb + 64) : 0 in
  iterate(sha_out_step, 8, (_p1 + _p2) & 0, m, dig);

fn hex_ch(n:int) -> int = (n & 15) < 10 ? (48 + (n & 15)) : (87 + (n & 15));

effect(mmap)
fn hex_enc_step(st:int, i:int, src:int, dst:int, n:int) -> int =
  i >= n ? st :
  let v = buf_byte(src, i) in
  let _0 = buf_set_byte(dst, i * 2, hex_ch(v >> 4)) in
  let _1 = buf_set_byte(dst, i * 2 + 1, hex_ch(v)) in
  st + ((_0 + _1) & 0);

effect(mmap)
fn hex_encode(src:int, n:int, dst:int) -> int =
  let _h = iterate(hex_enc_step, n, 0, src, dst, n) in
  let _z = buf_set_byte(dst, n * 2, 0) in
  (_h + _z) & 0;

effect(mmap)
fn mem_eq_step(diff:int, i:int, a:int, b:int, n:int) -> int =
  (diff != 0 || i >= n) ? diff :
  buf_byte(a, i) != buf_byte(b, i) ? 1 : 0;

effect(mmap)
fn mem_eq(a:int, b:int, n:int) -> int =
  iterate(mem_eq_step, n, 0, a, b, n) == 0 ? 1 : 0;

// ---- write_all / read_all ----
effect(write)
fn write_all_step(st:int, _k:int, fd:int, ptr:int, len:int) -> int =
  let err = (st >> 32) & 1 in
  err != 0 ? st :
  let off = st & 4294967295 in
  off >= len ? st :
  let w = sys_write(fd, ptr + off, len - off) in
  w <= 0 ? (off | (1 << 32)) : (off + w);

effect(write)
fn write_all(fd:int, ptr:int, len:int) -> int =
  len <= 0 ? 0 :
  (let st = iterate(write_all_step, 4096, 0, fd, ptr, len) in
   (st >> 32) != 0 ? -1 : 0);

effect(read, mmap)
fn read_all_step(st:int, _k:int, fd:int, dst:int, cap:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  let pos = st & 4294967295 in
  pos >= cap ? (pos | (1 << 32)) :
  (let r = sys_read(fd, dst + pos, cap - pos) in
   r <= 0 ? (pos | (1 << 32)) : (pos + r));

effect(read, mmap)
fn read_all_fd(fd:int, dst:int, cap:int) -> int =
  let st = iterate(read_all_step, 8192, 0, fd, dst, cap) in
  st & 4294967295;

// ---- ELF64 zero-libc verifier ----
effect(mmap)
fn ph_bad_step(bad:int, i:int, buf:int, phoff:int, phentsz:int, phnum:int, sz:int) -> int =
  (bad != 0 || i >= phnum) ? bad :
  let off = phoff + i * phentsz in
  (off + 4 > sz) ? 1 :
  let pt = rd_u32_le(buf, off) in
  (pt == 2 || pt == 3) ? 1 : 0;

effect(mmap)
fn verify_elf64_zero_libc(buf:int, sz:int) -> int =
  sz < 64 ? 0 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 0 :
  buf_byte(buf, 4) != 2 ? 0 :
  (let phoff = rd_u64_le(buf, 32) in
   let phentsz = rd_u16_le(buf, 54) in
   let phnum = rd_u16_le(buf, 56) in
   (phnum == 0 || phentsz < 32 || phoff + phnum * phentsz > sz) ? 0 :
   iterate(ph_bad_step, 64, 0, buf, phoff, phentsz, phnum, sz) == 0 ? 1 : 0);

// ---- Literals ----
effect(mmap)
fn lit_version(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 100)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 118) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 51)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 55) + buf_set_byte(b, 15, 32)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 40) + buf_set_byte(b, 17, 122) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 45) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 32) + buf_set_byte(b, 27, 115)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 109) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 97) + buf_set_byte(b, 33, 112) + buf_set_byte(b, 34, 104) + buf_set_byte(b, 35, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 113) + buf_set_byte(b, 37, 117) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 121) + buf_set_byte(b, 41, 47) + buf_set_byte(b, 42, 112) + buf_set_byte(b, 43, 97)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 116) + buf_set_byte(b, 45, 99) + buf_set_byte(b, 46, 104) + buf_set_byte(b, 47, 47)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 100) + buf_set_byte(b, 49, 101) + buf_set_byte(b, 50, 100) + buf_set_byte(b, 51, 117)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 32) + buf_set_byte(b, 54, 43) + buf_set_byte(b, 55, 32)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 99) + buf_set_byte(b, 57, 97) + buf_set_byte(b, 58, 99) + buf_set_byte(b, 59, 104)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 100) + buf_set_byte(b, 62, 32) + buf_set_byte(b, 63, 105)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 109) + buf_set_byte(b, 65, 112) + buf_set_byte(b, 66, 111) + buf_set_byte(b, 67, 114)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 116) + buf_set_byte(b, 69, 32) + buf_set_byte(b, 70, 115) + buf_set_byte(b, 71, 116)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 100) + buf_set_byte(b, 73, 32) + buf_set_byte(b, 74, 98) + buf_set_byte(b, 75, 117)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 108) + buf_set_byte(b, 78, 100) + buf_set_byte(b, 79, 47)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 114) + buf_set_byte(b, 81, 117) + buf_set_byte(b, 82, 110) + buf_set_byte(b, 83, 47)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 116) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 115) + buf_set_byte(b, 87, 116)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 41) + buf_set_byte(b, 89, 10) + buf_set_byte(b, 90, 0)) & 0 in
  90 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 91) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 45) + buf_set_byte(b, 27, 118)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 105) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 121) + buf_set_byte(b, 33, 45) + buf_set_byte(b, 34, 115) + buf_set_byte(b, 35, 116)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 97) + buf_set_byte(b, 37, 99) + buf_set_byte(b, 38, 107) + buf_set_byte(b, 39, 124)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 45) + buf_set_byte(b, 41, 45) + buf_set_byte(b, 42, 102) + buf_set_byte(b, 43, 105)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 120) + buf_set_byte(b, 45, 101) + buf_set_byte(b, 46, 100) + buf_set_byte(b, 47, 45)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 112) + buf_set_byte(b, 49, 111) + buf_set_byte(b, 50, 105) + buf_set_byte(b, 51, 110)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 116) + buf_set_byte(b, 53, 93) + buf_set_byte(b, 54, 32) + buf_set_byte(b, 55, 91)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 45) + buf_set_byte(b, 57, 45) + buf_set_byte(b, 58, 106) + buf_set_byte(b, 59, 115)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 111) + buf_set_byte(b, 61, 110) + buf_set_byte(b, 62, 93) + buf_set_byte(b, 63, 10)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 32) + buf_set_byte(b, 65, 32) + buf_set_byte(b, 66, 32) + buf_set_byte(b, 67, 32)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 32) + buf_set_byte(b, 69, 32) + buf_set_byte(b, 70, 32) + buf_set_byte(b, 71, 103)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 115) + buf_set_byte(b, 73, 95) + buf_set_byte(b, 74, 100) + buf_set_byte(b, 75, 114)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 118) + buf_set_byte(b, 78, 101) + buf_set_byte(b, 79, 114)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 112) + buf_set_byte(b, 82, 51) + buf_set_byte(b, 83, 46)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 101) + buf_set_byte(b, 85, 108) + buf_set_byte(b, 86, 102) + buf_set_byte(b, 87, 32)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 45) + buf_set_byte(b, 89, 45) + buf_set_byte(b, 90, 100) + buf_set_byte(b, 91, 111)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 99) + buf_set_byte(b, 93, 116) + buf_set_byte(b, 94, 111) + buf_set_byte(b, 95, 114)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 32) + buf_set_byte(b, 97, 91) + buf_set_byte(b, 98, 114) + buf_set_byte(b, 99, 111)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 111) + buf_set_byte(b, 101, 116) + buf_set_byte(b, 102, 93) + buf_set_byte(b, 103, 10)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 32) + buf_set_byte(b, 105, 32) + buf_set_byte(b, 106, 32) + buf_set_byte(b, 107, 32)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 32) + buf_set_byte(b, 109, 32) + buf_set_byte(b, 110, 32) + buf_set_byte(b, 111, 103)) & 0 in
  let _k28 = (buf_set_byte(b, 112, 115) + buf_set_byte(b, 113, 95) + buf_set_byte(b, 114, 100) + buf_set_byte(b, 115, 114)) & 0 in
  let _k29 = (buf_set_byte(b, 116, 105) + buf_set_byte(b, 117, 118) + buf_set_byte(b, 118, 101) + buf_set_byte(b, 119, 114)) & 0 in
  let _k30 = (buf_set_byte(b, 120, 95) + buf_set_byte(b, 121, 112) + buf_set_byte(b, 122, 51) + buf_set_byte(b, 123, 46)) & 0 in
  let _k31 = (buf_set_byte(b, 124, 101) + buf_set_byte(b, 125, 108) + buf_set_byte(b, 126, 102) + buf_set_byte(b, 127, 32)) & 0 in
  let _k32 = (buf_set_byte(b, 128, 45) + buf_set_byte(b, 129, 45) + buf_set_byte(b, 130, 98) + buf_set_byte(b, 131, 111)) & 0 in
  let _k33 = (buf_set_byte(b, 132, 111) + buf_set_byte(b, 133, 116) + buf_set_byte(b, 134, 115) + buf_set_byte(b, 135, 116)) & 0 in
  let _k34 = (buf_set_byte(b, 136, 114) + buf_set_byte(b, 137, 97) + buf_set_byte(b, 138, 112) + buf_set_byte(b, 139, 32)) & 0 in
  let _k35 = (buf_set_byte(b, 140, 91) + buf_set_byte(b, 141, 115) + buf_set_byte(b, 142, 101) + buf_set_byte(b, 143, 101)) & 0 in
  let _k36 = (buf_set_byte(b, 144, 100) + buf_set_byte(b, 145, 95) + buf_set_byte(b, 146, 103) + buf_set_byte(b, 147, 101)) & 0 in
  let _k37 = (buf_set_byte(b, 148, 110) + buf_set_byte(b, 149, 95) + buf_set_byte(b, 150, 100) + buf_set_byte(b, 151, 105)) & 0 in
  let _k38 = (buf_set_byte(b, 152, 114) + buf_set_byte(b, 153, 93) + buf_set_byte(b, 154, 10) + buf_set_byte(b, 155, 32)) & 0 in
  let _k39 = (buf_set_byte(b, 156, 32) + buf_set_byte(b, 157, 32) + buf_set_byte(b, 158, 32) + buf_set_byte(b, 159, 32)) & 0 in
  let _k40 = (buf_set_byte(b, 160, 32) + buf_set_byte(b, 161, 32) + buf_set_byte(b, 162, 103) + buf_set_byte(b, 163, 115)) & 0 in
  let _k41 = (buf_set_byte(b, 164, 95) + buf_set_byte(b, 165, 100) + buf_set_byte(b, 166, 114) + buf_set_byte(b, 167, 105)) & 0 in
  let _k42 = (buf_set_byte(b, 168, 118) + buf_set_byte(b, 169, 101) + buf_set_byte(b, 170, 114) + buf_set_byte(b, 171, 95)) & 0 in
  let _k43 = (buf_set_byte(b, 172, 112) + buf_set_byte(b, 173, 51) + buf_set_byte(b, 174, 46) + buf_set_byte(b, 175, 101)) & 0 in
  let _k44 = (buf_set_byte(b, 176, 108) + buf_set_byte(b, 177, 102) + buf_set_byte(b, 178, 32) + buf_set_byte(b, 179, 45)) & 0 in
  let _k45 = (buf_set_byte(b, 180, 45) + buf_set_byte(b, 181, 108) + buf_set_byte(b, 182, 105) + buf_set_byte(b, 183, 115)) & 0 in
  let _k46 = (buf_set_byte(b, 184, 116) + buf_set_byte(b, 185, 45) + buf_set_byte(b, 186, 100) + buf_set_byte(b, 187, 101)) & 0 in
  let _k47 = (buf_set_byte(b, 188, 112) + buf_set_byte(b, 189, 115) + buf_set_byte(b, 190, 32) + buf_set_byte(b, 191, 60)) & 0 in
  let _k48 = (buf_set_byte(b, 192, 115) + buf_set_byte(b, 193, 114) + buf_set_byte(b, 194, 99) + buf_set_byte(b, 195, 46)) & 0 in
  let _k49 = (buf_set_byte(b, 196, 103) + buf_set_byte(b, 197, 115) + buf_set_byte(b, 198, 62) + buf_set_byte(b, 199, 10)) & 0 in
  let _k50 = (buf_set_byte(b, 200, 32) + buf_set_byte(b, 201, 32) + buf_set_byte(b, 202, 32) + buf_set_byte(b, 203, 32)) & 0 in
  let _k51 = (buf_set_byte(b, 204, 32) + buf_set_byte(b, 205, 32) + buf_set_byte(b, 206, 32) + buf_set_byte(b, 207, 103)) & 0 in
  let _k52 = (buf_set_byte(b, 208, 115) + buf_set_byte(b, 209, 95) + buf_set_byte(b, 210, 100) + buf_set_byte(b, 211, 114)) & 0 in
  let _k53 = (buf_set_byte(b, 212, 105) + buf_set_byte(b, 213, 118) + buf_set_byte(b, 214, 101) + buf_set_byte(b, 215, 114)) & 0 in
  let _k54 = (buf_set_byte(b, 216, 95) + buf_set_byte(b, 217, 112) + buf_set_byte(b, 218, 51) + buf_set_byte(b, 219, 46)) & 0 in
  let _k55 = (buf_set_byte(b, 220, 101) + buf_set_byte(b, 221, 108) + buf_set_byte(b, 222, 102) + buf_set_byte(b, 223, 32)) & 0 in
  let _k56 = (buf_set_byte(b, 224, 45) + buf_set_byte(b, 225, 45) + buf_set_byte(b, 226, 99) + buf_set_byte(b, 227, 111)) & 0 in
  let _k57 = (buf_set_byte(b, 228, 109) + buf_set_byte(b, 229, 112) + buf_set_byte(b, 230, 105) + buf_set_byte(b, 231, 108)) & 0 in
  let _k58 = (buf_set_byte(b, 232, 101) + buf_set_byte(b, 233, 32) + buf_set_byte(b, 234, 60) + buf_set_byte(b, 235, 115)) & 0 in
  let _k59 = (buf_set_byte(b, 236, 114) + buf_set_byte(b, 237, 99) + buf_set_byte(b, 238, 46) + buf_set_byte(b, 239, 103)) & 0 in
  let _k60 = (buf_set_byte(b, 240, 115) + buf_set_byte(b, 241, 62) + buf_set_byte(b, 242, 32) + buf_set_byte(b, 243, 60)) & 0 in
  let _k61 = (buf_set_byte(b, 244, 111) + buf_set_byte(b, 245, 117) + buf_set_byte(b, 246, 116) + buf_set_byte(b, 247, 46)) & 0 in
  let _k62 = (buf_set_byte(b, 248, 101) + buf_set_byte(b, 249, 108) + buf_set_byte(b, 250, 102) + buf_set_byte(b, 251, 62)) & 0 in
  let _k63 = (buf_set_byte(b, 252, 32) + buf_set_byte(b, 253, 91) + buf_set_byte(b, 254, 102) + buf_set_byte(b, 255, 108)) & 0 in
  let _k64 = (buf_set_byte(b, 256, 97) + buf_set_byte(b, 257, 103) + buf_set_byte(b, 258, 115) + buf_set_byte(b, 259, 46)) & 0 in
  let _k65 = (buf_set_byte(b, 260, 46) + buf_set_byte(b, 261, 46) + buf_set_byte(b, 262, 93) + buf_set_byte(b, 263, 10)) & 0 in
  let _k66 = (buf_set_byte(b, 264, 32) + buf_set_byte(b, 265, 32) + buf_set_byte(b, 266, 32) + buf_set_byte(b, 267, 32)) & 0 in
  let _k67 = (buf_set_byte(b, 268, 32) + buf_set_byte(b, 269, 32) + buf_set_byte(b, 270, 32) + buf_set_byte(b, 271, 103)) & 0 in
  let _k68 = (buf_set_byte(b, 272, 115) + buf_set_byte(b, 273, 95) + buf_set_byte(b, 274, 100) + buf_set_byte(b, 275, 114)) & 0 in
  let _k69 = (buf_set_byte(b, 276, 105) + buf_set_byte(b, 277, 118) + buf_set_byte(b, 278, 101) + buf_set_byte(b, 279, 114)) & 0 in
  let _k70 = (buf_set_byte(b, 280, 95) + buf_set_byte(b, 281, 112) + buf_set_byte(b, 282, 51) + buf_set_byte(b, 283, 46)) & 0 in
  let _k71 = (buf_set_byte(b, 284, 101) + buf_set_byte(b, 285, 108) + buf_set_byte(b, 286, 102) + buf_set_byte(b, 287, 32)) & 0 in
  let _k72 = (buf_set_byte(b, 288, 45) + buf_set_byte(b, 289, 45) + buf_set_byte(b, 290, 100) + buf_set_byte(b, 291, 101)) & 0 in
  let _k73 = (buf_set_byte(b, 292, 116) + buf_set_byte(b, 293, 45) + buf_set_byte(b, 294, 99) + buf_set_byte(b, 295, 111)) & 0 in
  let _k74 = (buf_set_byte(b, 296, 109) + buf_set_byte(b, 297, 112) + buf_set_byte(b, 298, 105) + buf_set_byte(b, 299, 108)) & 0 in
  let _k75 = (buf_set_byte(b, 300, 101) + buf_set_byte(b, 301, 32) + buf_set_byte(b, 302, 60) + buf_set_byte(b, 303, 115)) & 0 in
  let _k76 = (buf_set_byte(b, 304, 114) + buf_set_byte(b, 305, 99) + buf_set_byte(b, 306, 46) + buf_set_byte(b, 307, 103)) & 0 in
  let _k77 = (buf_set_byte(b, 308, 115) + buf_set_byte(b, 309, 62) + buf_set_byte(b, 310, 32) + buf_set_byte(b, 311, 60)) & 0 in
  let _k78 = (buf_set_byte(b, 312, 111) + buf_set_byte(b, 313, 117) + buf_set_byte(b, 314, 116) + buf_set_byte(b, 315, 46)) & 0 in
  let _k79 = (buf_set_byte(b, 316, 101) + buf_set_byte(b, 317, 108) + buf_set_byte(b, 318, 102) + buf_set_byte(b, 319, 62)) & 0 in
  let _k80 = (buf_set_byte(b, 320, 32) + buf_set_byte(b, 321, 91) + buf_set_byte(b, 322, 102) + buf_set_byte(b, 323, 108)) & 0 in
  let _k81 = (buf_set_byte(b, 324, 97) + buf_set_byte(b, 325, 103) + buf_set_byte(b, 326, 115) + buf_set_byte(b, 327, 46)) & 0 in
  let _k82 = (buf_set_byte(b, 328, 46) + buf_set_byte(b, 329, 46) + buf_set_byte(b, 330, 93) + buf_set_byte(b, 331, 10)) & 0 in
  let _k83 = (buf_set_byte(b, 332, 32) + buf_set_byte(b, 333, 32) + buf_set_byte(b, 334, 32) + buf_set_byte(b, 335, 32)) & 0 in
  let _k84 = (buf_set_byte(b, 336, 32) + buf_set_byte(b, 337, 32) + buf_set_byte(b, 338, 32) + buf_set_byte(b, 339, 103)) & 0 in
  let _k85 = (buf_set_byte(b, 340, 115) + buf_set_byte(b, 341, 95) + buf_set_byte(b, 342, 100) + buf_set_byte(b, 343, 114)) & 0 in
  let _k86 = (buf_set_byte(b, 344, 105) + buf_set_byte(b, 345, 118) + buf_set_byte(b, 346, 101) + buf_set_byte(b, 347, 114)) & 0 in
  let _k87 = (buf_set_byte(b, 348, 95) + buf_set_byte(b, 349, 112) + buf_set_byte(b, 350, 51) + buf_set_byte(b, 351, 46)) & 0 in
  let _k88 = (buf_set_byte(b, 352, 101) + buf_set_byte(b, 353, 108) + buf_set_byte(b, 354, 102) + buf_set_byte(b, 355, 32)) & 0 in
  let _k89 = (buf_set_byte(b, 356, 98) + buf_set_byte(b, 357, 117) + buf_set_byte(b, 358, 105) + buf_set_byte(b, 359, 108)) & 0 in
  let _k90 = (buf_set_byte(b, 360, 100) + buf_set_byte(b, 361, 32) + buf_set_byte(b, 362, 60) + buf_set_byte(b, 363, 115)) & 0 in
  let _k91 = (buf_set_byte(b, 364, 114) + buf_set_byte(b, 365, 99) + buf_set_byte(b, 366, 46) + buf_set_byte(b, 367, 103)) & 0 in
  let _k92 = (buf_set_byte(b, 368, 115) + buf_set_byte(b, 369, 62) + buf_set_byte(b, 370, 32) + buf_set_byte(b, 371, 60)) & 0 in
  let _k93 = (buf_set_byte(b, 372, 111) + buf_set_byte(b, 373, 117) + buf_set_byte(b, 374, 116) + buf_set_byte(b, 375, 46)) & 0 in
  let _k94 = (buf_set_byte(b, 376, 101) + buf_set_byte(b, 377, 108) + buf_set_byte(b, 378, 102) + buf_set_byte(b, 379, 62)) & 0 in
  let _k95 = (buf_set_byte(b, 380, 32) + buf_set_byte(b, 381, 91) + buf_set_byte(b, 382, 102) + buf_set_byte(b, 383, 108)) & 0 in
  let _k96 = (buf_set_byte(b, 384, 97) + buf_set_byte(b, 385, 103) + buf_set_byte(b, 386, 115) + buf_set_byte(b, 387, 46)) & 0 in
  let _k97 = (buf_set_byte(b, 388, 46) + buf_set_byte(b, 389, 46) + buf_set_byte(b, 390, 93) + buf_set_byte(b, 391, 10)) & 0 in
  let _k98 = (buf_set_byte(b, 392, 32) + buf_set_byte(b, 393, 32) + buf_set_byte(b, 394, 32) + buf_set_byte(b, 395, 32)) & 0 in
  let _k99 = (buf_set_byte(b, 396, 32) + buf_set_byte(b, 397, 32) + buf_set_byte(b, 398, 32) + buf_set_byte(b, 399, 103)) & 0 in
  let _k100 = (buf_set_byte(b, 400, 115) + buf_set_byte(b, 401, 95) + buf_set_byte(b, 402, 100) + buf_set_byte(b, 403, 114)) & 0 in
  let _k101 = (buf_set_byte(b, 404, 105) + buf_set_byte(b, 405, 118) + buf_set_byte(b, 406, 101) + buf_set_byte(b, 407, 114)) & 0 in
  let _k102 = (buf_set_byte(b, 408, 95) + buf_set_byte(b, 409, 112) + buf_set_byte(b, 410, 51) + buf_set_byte(b, 411, 46)) & 0 in
  let _k103 = (buf_set_byte(b, 412, 101) + buf_set_byte(b, 413, 108) + buf_set_byte(b, 414, 102) + buf_set_byte(b, 415, 32)) & 0 in
  let _k104 = (buf_set_byte(b, 416, 114) + buf_set_byte(b, 417, 117) + buf_set_byte(b, 418, 110) + buf_set_byte(b, 419, 32)) & 0 in
  let _k105 = (buf_set_byte(b, 420, 60) + buf_set_byte(b, 421, 115) + buf_set_byte(b, 422, 114) + buf_set_byte(b, 423, 99)) & 0 in
  let _k106 = (buf_set_byte(b, 424, 46) + buf_set_byte(b, 425, 103) + buf_set_byte(b, 426, 115) + buf_set_byte(b, 427, 62)) & 0 in
  let _k107 = (buf_set_byte(b, 428, 32) + buf_set_byte(b, 429, 91) + buf_set_byte(b, 430, 102) + buf_set_byte(b, 431, 108)) & 0 in
  let _k108 = (buf_set_byte(b, 432, 97) + buf_set_byte(b, 433, 103) + buf_set_byte(b, 434, 115) + buf_set_byte(b, 435, 46)) & 0 in
  let _k109 = (buf_set_byte(b, 436, 46) + buf_set_byte(b, 437, 46) + buf_set_byte(b, 438, 93) + buf_set_byte(b, 439, 10)) & 0 in
  let _k110 = (buf_set_byte(b, 440, 32) + buf_set_byte(b, 441, 32) + buf_set_byte(b, 442, 32) + buf_set_byte(b, 443, 32)) & 0 in
  let _k111 = (buf_set_byte(b, 444, 32) + buf_set_byte(b, 445, 32) + buf_set_byte(b, 446, 32) + buf_set_byte(b, 447, 103)) & 0 in
  let _k112 = (buf_set_byte(b, 448, 115) + buf_set_byte(b, 449, 95) + buf_set_byte(b, 450, 100) + buf_set_byte(b, 451, 114)) & 0 in
  let _k113 = (buf_set_byte(b, 452, 105) + buf_set_byte(b, 453, 118) + buf_set_byte(b, 454, 101) + buf_set_byte(b, 455, 114)) & 0 in
  let _k114 = (buf_set_byte(b, 456, 95) + buf_set_byte(b, 457, 112) + buf_set_byte(b, 458, 51) + buf_set_byte(b, 459, 46)) & 0 in
  let _k115 = (buf_set_byte(b, 460, 101) + buf_set_byte(b, 461, 108) + buf_set_byte(b, 462, 102) + buf_set_byte(b, 463, 32)) & 0 in
  let _k116 = (buf_set_byte(b, 464, 116) + buf_set_byte(b, 465, 101) + buf_set_byte(b, 466, 115) + buf_set_byte(b, 467, 116)) & 0 in
  let _k117 = (buf_set_byte(b, 468, 32) + buf_set_byte(b, 469, 60) + buf_set_byte(b, 470, 115) + buf_set_byte(b, 471, 114)) & 0 in
  let _k118 = (buf_set_byte(b, 472, 99) + buf_set_byte(b, 473, 46) + buf_set_byte(b, 474, 103) + buf_set_byte(b, 475, 115)) & 0 in
  let _k119 = (buf_set_byte(b, 476, 62) + buf_set_byte(b, 477, 32) + buf_set_byte(b, 478, 91) + buf_set_byte(b, 479, 102)) & 0 in
  let _k120 = (buf_set_byte(b, 480, 108) + buf_set_byte(b, 481, 97) + buf_set_byte(b, 482, 103) + buf_set_byte(b, 483, 115)) & 0 in
  let _k121 = (buf_set_byte(b, 484, 46) + buf_set_byte(b, 485, 46) + buf_set_byte(b, 486, 46) + buf_set_byte(b, 487, 93)) & 0 in
  let _k122 = (buf_set_byte(b, 488, 10) + buf_set_byte(b, 489, 32) + buf_set_byte(b, 490, 32) + buf_set_byte(b, 491, 32)) & 0 in
  let _k123 = (buf_set_byte(b, 492, 32) + buf_set_byte(b, 493, 32) + buf_set_byte(b, 494, 32) + buf_set_byte(b, 495, 32)) & 0 in
  let _k124 = (buf_set_byte(b, 496, 103) + buf_set_byte(b, 497, 115) + buf_set_byte(b, 498, 95) + buf_set_byte(b, 499, 100)) & 0 in
  let _k125 = (buf_set_byte(b, 500, 114) + buf_set_byte(b, 501, 105) + buf_set_byte(b, 502, 118) + buf_set_byte(b, 503, 101)) & 0 in
  let _k126 = (buf_set_byte(b, 504, 114) + buf_set_byte(b, 505, 95) + buf_set_byte(b, 506, 112) + buf_set_byte(b, 507, 51)) & 0 in
  let _k127 = (buf_set_byte(b, 508, 46) + buf_set_byte(b, 509, 101) + buf_set_byte(b, 510, 108) + buf_set_byte(b, 511, 102)) & 0 in
  let _k128 = (buf_set_byte(b, 512, 32) + buf_set_byte(b, 513, 113) + buf_set_byte(b, 514, 117) + buf_set_byte(b, 515, 101)) & 0 in
  let _k129 = (buf_set_byte(b, 516, 114) + buf_set_byte(b, 517, 121) + buf_set_byte(b, 518, 32) + buf_set_byte(b, 519, 60)) & 0 in
  let _k130 = (buf_set_byte(b, 520, 102) + buf_set_byte(b, 521, 105) + buf_set_byte(b, 522, 108) + buf_set_byte(b, 523, 101)) & 0 in
  let _k131 = (buf_set_byte(b, 524, 46) + buf_set_byte(b, 525, 103) + buf_set_byte(b, 526, 115) + buf_set_byte(b, 527, 62)) & 0 in
  let _k132 = (buf_set_byte(b, 528, 32) + buf_set_byte(b, 529, 60) + buf_set_byte(b, 530, 115) + buf_set_byte(b, 531, 121)) & 0 in
  let _k133 = (buf_set_byte(b, 532, 109) + buf_set_byte(b, 533, 98) + buf_set_byte(b, 534, 111) + buf_set_byte(b, 535, 108)) & 0 in
  let _k134 = (buf_set_byte(b, 536, 62) + buf_set_byte(b, 537, 10) + buf_set_byte(b, 538, 32) + buf_set_byte(b, 539, 32)) & 0 in
  let _k135 = (buf_set_byte(b, 540, 32) + buf_set_byte(b, 541, 32) + buf_set_byte(b, 542, 32) + buf_set_byte(b, 543, 32)) & 0 in
  let _k136 = (buf_set_byte(b, 544, 32) + buf_set_byte(b, 545, 103) + buf_set_byte(b, 546, 115) + buf_set_byte(b, 547, 95)) & 0 in
  let _k137 = (buf_set_byte(b, 548, 100) + buf_set_byte(b, 549, 114) + buf_set_byte(b, 550, 105) + buf_set_byte(b, 551, 118)) & 0 in
  let _k138 = (buf_set_byte(b, 552, 101) + buf_set_byte(b, 553, 114) + buf_set_byte(b, 554, 95) + buf_set_byte(b, 555, 112)) & 0 in
  let _k139 = (buf_set_byte(b, 556, 51) + buf_set_byte(b, 557, 46) + buf_set_byte(b, 558, 101) + buf_set_byte(b, 559, 108)) & 0 in
  let _k140 = (buf_set_byte(b, 560, 102) + buf_set_byte(b, 561, 32) + buf_set_byte(b, 562, 112) + buf_set_byte(b, 563, 97)) & 0 in
  let _k141 = (buf_set_byte(b, 564, 116) + buf_set_byte(b, 565, 99) + buf_set_byte(b, 566, 104) + buf_set_byte(b, 567, 32)) & 0 in
  let _k142 = (buf_set_byte(b, 568, 60) + buf_set_byte(b, 569, 102) + buf_set_byte(b, 570, 105) + buf_set_byte(b, 571, 108)) & 0 in
  let _k143 = (buf_set_byte(b, 572, 101) + buf_set_byte(b, 573, 46) + buf_set_byte(b, 574, 103) + buf_set_byte(b, 575, 115)) & 0 in
  let _k144 = (buf_set_byte(b, 576, 62) + buf_set_byte(b, 577, 32) + buf_set_byte(b, 578, 60) + buf_set_byte(b, 579, 115)) & 0 in
  let _k145 = (buf_set_byte(b, 580, 121) + buf_set_byte(b, 581, 109) + buf_set_byte(b, 582, 98) + buf_set_byte(b, 583, 111)) & 0 in
  let _k146 = (buf_set_byte(b, 584, 108) + buf_set_byte(b, 585, 62) + buf_set_byte(b, 586, 32) + buf_set_byte(b, 587, 60)) & 0 in
  let _k147 = (buf_set_byte(b, 588, 101) + buf_set_byte(b, 589, 120) + buf_set_byte(b, 590, 112) + buf_set_byte(b, 591, 101)) & 0 in
  let _k148 = (buf_set_byte(b, 592, 99) + buf_set_byte(b, 593, 116) + buf_set_byte(b, 594, 95) + buf_set_byte(b, 595, 115)) & 0 in
  let _k149 = (buf_set_byte(b, 596, 104) + buf_set_byte(b, 597, 97) + buf_set_byte(b, 598, 50) + buf_set_byte(b, 599, 53)) & 0 in
  let _k150 = (buf_set_byte(b, 600, 54) + buf_set_byte(b, 601, 62) + buf_set_byte(b, 602, 32) + buf_set_byte(b, 603, 60)) & 0 in
  let _k151 = (buf_set_byte(b, 604, 114) + buf_set_byte(b, 605, 101) + buf_set_byte(b, 606, 112) + buf_set_byte(b, 607, 108)) & 0 in
  let _k152 = (buf_set_byte(b, 608, 46) + buf_set_byte(b, 609, 103) + buf_set_byte(b, 610, 115) + buf_set_byte(b, 611, 62)) & 0 in
  let _k153 = (buf_set_byte(b, 612, 32) + buf_set_byte(b, 613, 91) + buf_set_byte(b, 614, 45) + buf_set_byte(b, 615, 45)) & 0 in
  let _k154 = (buf_set_byte(b, 616, 111) + buf_set_byte(b, 617, 117) + buf_set_byte(b, 618, 116) + buf_set_byte(b, 619, 32)) & 0 in
  let _k155 = (buf_set_byte(b, 620, 60) + buf_set_byte(b, 621, 111) + buf_set_byte(b, 622, 117) + buf_set_byte(b, 623, 116)) & 0 in
  let _k156 = (buf_set_byte(b, 624, 46) + buf_set_byte(b, 625, 101) + buf_set_byte(b, 626, 108) + buf_set_byte(b, 627, 102)) & 0 in
  let _k157 = (buf_set_byte(b, 628, 62) + buf_set_byte(b, 629, 93) + buf_set_byte(b, 630, 32) + buf_set_byte(b, 631, 91)) & 0 in
  let _k158 = (buf_set_byte(b, 632, 102) + buf_set_byte(b, 633, 108) + buf_set_byte(b, 634, 97) + buf_set_byte(b, 635, 103)) & 0 in
  let _k159 = (buf_set_byte(b, 636, 115) + buf_set_byte(b, 637, 46) + buf_set_byte(b, 638, 46) + buf_set_byte(b, 639, 46)) & 0 in
  let _k160 = (buf_set_byte(b, 640, 93) + buf_set_byte(b, 641, 10) + buf_set_byte(b, 642, 32) + buf_set_byte(b, 643, 32)) & 0 in
  let _k161 = (buf_set_byte(b, 644, 32) + buf_set_byte(b, 645, 32) + buf_set_byte(b, 646, 32) + buf_set_byte(b, 647, 32)) & 0 in
  let _k162 = (buf_set_byte(b, 648, 32) + buf_set_byte(b, 649, 103) + buf_set_byte(b, 650, 115) + buf_set_byte(b, 651, 95)) & 0 in
  let _k163 = (buf_set_byte(b, 652, 100) + buf_set_byte(b, 653, 114) + buf_set_byte(b, 654, 105) + buf_set_byte(b, 655, 118)) & 0 in
  let _k164 = (buf_set_byte(b, 656, 101) + buf_set_byte(b, 657, 114) + buf_set_byte(b, 658, 95) + buf_set_byte(b, 659, 112)) & 0 in
  let _k165 = (buf_set_byte(b, 660, 51) + buf_set_byte(b, 661, 46) + buf_set_byte(b, 662, 101) + buf_set_byte(b, 663, 108)) & 0 in
  let _k166 = (buf_set_byte(b, 664, 102) + buf_set_byte(b, 665, 32) + buf_set_byte(b, 666, 100) + buf_set_byte(b, 667, 101)) & 0 in
  let _k167 = (buf_set_byte(b, 668, 100) + buf_set_byte(b, 669, 117) + buf_set_byte(b, 670, 112) + buf_set_byte(b, 671, 32)) & 0 in
  let _k168 = (buf_set_byte(b, 672, 91) + buf_set_byte(b, 673, 97) + buf_set_byte(b, 674, 114) + buf_set_byte(b, 675, 103)) & 0 in
  let _k169 = (buf_set_byte(b, 676, 115) + buf_set_byte(b, 677, 46) + buf_set_byte(b, 678, 46) + buf_set_byte(b, 679, 46)) & 0 in
  let _k170 = (buf_set_byte(b, 680, 93) + buf_set_byte(b, 681, 10) + buf_set_byte(b, 682, 32) + buf_set_byte(b, 683, 32)) & 0 in
  let _k171 = (buf_set_byte(b, 684, 32) + buf_set_byte(b, 685, 32) + buf_set_byte(b, 686, 32) + buf_set_byte(b, 687, 32)) & 0 in
  let _k172 = (buf_set_byte(b, 688, 32) + buf_set_byte(b, 689, 103) + buf_set_byte(b, 690, 115) + buf_set_byte(b, 691, 95)) & 0 in
  let _k173 = (buf_set_byte(b, 692, 100) + buf_set_byte(b, 693, 114) + buf_set_byte(b, 694, 105) + buf_set_byte(b, 695, 118)) & 0 in
  let _k174 = (buf_set_byte(b, 696, 101) + buf_set_byte(b, 697, 114) + buf_set_byte(b, 698, 95) + buf_set_byte(b, 699, 112)) & 0 in
  let _k175 = (buf_set_byte(b, 700, 51) + buf_set_byte(b, 701, 46) + buf_set_byte(b, 702, 101) + buf_set_byte(b, 703, 108)) & 0 in
  let _k176 = (buf_set_byte(b, 704, 102) + buf_set_byte(b, 705, 32) + buf_set_byte(b, 706, 45) + buf_set_byte(b, 707, 45)) & 0 in
  let _k177 = (buf_set_byte(b, 708, 115) + buf_set_byte(b, 709, 104) + buf_set_byte(b, 710, 97) + buf_set_byte(b, 711, 50)) & 0 in
  let _k178 = (buf_set_byte(b, 712, 53) + buf_set_byte(b, 713, 54) + buf_set_byte(b, 714, 32) + buf_set_byte(b, 715, 60)) & 0 in
  let _k179 = (buf_set_byte(b, 716, 102) + buf_set_byte(b, 717, 105) + buf_set_byte(b, 718, 108) + buf_set_byte(b, 719, 101)) & 0 in
  let _k180 = (buf_set_byte(b, 720, 62) + buf_set_byte(b, 721, 10) + buf_set_byte(b, 722, 32) + buf_set_byte(b, 723, 32)) & 0 in
  let _k181 = (buf_set_byte(b, 724, 32) + buf_set_byte(b, 725, 32) + buf_set_byte(b, 726, 32) + buf_set_byte(b, 727, 32)) & 0 in
  let _k182 = (buf_set_byte(b, 728, 32) + buf_set_byte(b, 729, 103) + buf_set_byte(b, 730, 115) + buf_set_byte(b, 731, 95)) & 0 in
  let _k183 = (buf_set_byte(b, 732, 100) + buf_set_byte(b, 733, 114) + buf_set_byte(b, 734, 105) + buf_set_byte(b, 735, 118)) & 0 in
  let _k184 = (buf_set_byte(b, 736, 101) + buf_set_byte(b, 737, 114) + buf_set_byte(b, 738, 95) + buf_set_byte(b, 739, 112)) & 0 in
  let _k185 = (buf_set_byte(b, 740, 51) + buf_set_byte(b, 741, 46) + buf_set_byte(b, 742, 101) + buf_set_byte(b, 743, 108)) & 0 in
  let _k186 = (buf_set_byte(b, 744, 102) + buf_set_byte(b, 745, 32) + buf_set_byte(b, 746, 45) + buf_set_byte(b, 747, 45)) & 0 in
  let _k187 = (buf_set_byte(b, 748, 99) + buf_set_byte(b, 749, 104) + buf_set_byte(b, 750, 101) + buf_set_byte(b, 751, 99)) & 0 in
  let _k188 = (buf_set_byte(b, 752, 107) + buf_set_byte(b, 753, 45) + buf_set_byte(b, 754, 101) + buf_set_byte(b, 755, 108)) & 0 in
  let _k189 = (buf_set_byte(b, 756, 102) + buf_set_byte(b, 757, 54) + buf_set_byte(b, 758, 52) + buf_set_byte(b, 759, 32)) & 0 in
  let _k190 = (buf_set_byte(b, 760, 60) + buf_set_byte(b, 761, 102) + buf_set_byte(b, 762, 105) + buf_set_byte(b, 763, 108)) & 0 in
  let _k191 = (buf_set_byte(b, 764, 101) + buf_set_byte(b, 765, 62) + buf_set_byte(b, 766, 10) + buf_set_byte(b, 767, 32)) & 0 in
  let _k192 = (buf_set_byte(b, 768, 32) + buf_set_byte(b, 769, 32) + buf_set_byte(b, 770, 32) + buf_set_byte(b, 771, 32)) & 0 in
  let _k193 = (buf_set_byte(b, 772, 32) + buf_set_byte(b, 773, 32) + buf_set_byte(b, 774, 103) + buf_set_byte(b, 775, 115)) & 0 in
  let _k194 = (buf_set_byte(b, 776, 95) + buf_set_byte(b, 777, 100) + buf_set_byte(b, 778, 114) + buf_set_byte(b, 779, 105)) & 0 in
  let _k195 = (buf_set_byte(b, 780, 118) + buf_set_byte(b, 781, 101) + buf_set_byte(b, 782, 114) + buf_set_byte(b, 783, 95)) & 0 in
  let _k196 = (buf_set_byte(b, 784, 112) + buf_set_byte(b, 785, 51) + buf_set_byte(b, 786, 46) + buf_set_byte(b, 787, 101)) & 0 in
  let _k197 = (buf_set_byte(b, 788, 108) + buf_set_byte(b, 789, 102) + buf_set_byte(b, 790, 32) + buf_set_byte(b, 791, 45)) & 0 in
  let _k198 = (buf_set_byte(b, 792, 45) + buf_set_byte(b, 793, 118) + buf_set_byte(b, 794, 101) + buf_set_byte(b, 795, 114)) & 0 in
  let _k199 = (buf_set_byte(b, 796, 115) + buf_set_byte(b, 797, 105) + buf_set_byte(b, 798, 111) + buf_set_byte(b, 799, 110)) & 0 in
  let _k200 = (buf_set_byte(b, 800, 10) + buf_set_byte(b, 801, 0)) & 0 in
  801 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50 + _k51 + _k52 + _k53 + _k54 + _k55 + _k56 + _k57 + _k58 + _k59 + _k60 + _k61 + _k62 + _k63 + _k64 + _k65 + _k66 + _k67 + _k68 + _k69 + _k70 + _k71 + _k72 + _k73 + _k74 + _k75 + _k76 + _k77 + _k78 + _k79 + _k80 + _k81 + _k82 + _k83 + _k84 + _k85 + _k86 + _k87 + _k88 + _k89 + _k90 + _k91 + _k92 + _k93 + _k94 + _k95 + _k96 + _k97 + _k98 + _k99 + _k100 + _k101 + _k102 + _k103 + _k104 + _k105 + _k106 + _k107 + _k108 + _k109 + _k110 + _k111 + _k112 + _k113 + _k114 + _k115 + _k116 + _k117 + _k118 + _k119 + _k120 + _k121 + _k122 + _k123 + _k124 + _k125 + _k126 + _k127 + _k128 + _k129 + _k130 + _k131 + _k132 + _k133 + _k134 + _k135 + _k136 + _k137 + _k138 + _k139 + _k140 + _k141 + _k142 + _k143 + _k144 + _k145 + _k146 + _k147 + _k148 + _k149 + _k150 + _k151 + _k152 + _k153 + _k154 + _k155 + _k156 + _k157 + _k158 + _k159 + _k160 + _k161 + _k162 + _k163 + _k164 + _k165 + _k166 + _k167 + _k168 + _k169 + _k170 + _k171 + _k172 + _k173 + _k174 + _k175 + _k176 + _k177 + _k178 + _k179 + _k180 + _k181 + _k182 + _k183 + _k184 + _k185 + _k186 + _k187 + _k188 + _k189 + _k190 + _k191 + _k192 + _k193 + _k194 + _k195 + _k196 + _k197 + _k198 + _k199 + _k200) & 0);

effect(mmap)
fn lit_unk_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 58)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 119) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 58) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_unk_sfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 40) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 41) + buf_set_byte(b, 13, 10) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_u_compile(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 99) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 109) + buf_set_byte(b, 29, 112) + buf_set_byte(b, 30, 105) + buf_set_byte(b, 31, 108)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 32) + buf_set_byte(b, 34, 60) + buf_set_byte(b, 35, 115)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 99) + buf_set_byte(b, 38, 46) + buf_set_byte(b, 39, 103)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 115) + buf_set_byte(b, 41, 62) + buf_set_byte(b, 42, 32) + buf_set_byte(b, 43, 60)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 111) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 116) + buf_set_byte(b, 47, 46)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 108) + buf_set_byte(b, 50, 102) + buf_set_byte(b, 51, 62)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 32) + buf_set_byte(b, 53, 91) + buf_set_byte(b, 54, 102) + buf_set_byte(b, 55, 108)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 97) + buf_set_byte(b, 57, 103) + buf_set_byte(b, 58, 115) + buf_set_byte(b, 59, 46)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 46) + buf_set_byte(b, 61, 46) + buf_set_byte(b, 62, 93) + buf_set_byte(b, 63, 10)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 0)) & 0 in
  64 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16) & 0);

effect(mmap)
fn lit_u_det(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 100) + buf_set_byte(b, 27, 101)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 99) + buf_set_byte(b, 31, 111)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 109) + buf_set_byte(b, 33, 112) + buf_set_byte(b, 34, 105) + buf_set_byte(b, 35, 108)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 32) + buf_set_byte(b, 38, 60) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 46) + buf_set_byte(b, 43, 103)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 115) + buf_set_byte(b, 45, 62) + buf_set_byte(b, 46, 32) + buf_set_byte(b, 47, 60)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 111) + buf_set_byte(b, 49, 117) + buf_set_byte(b, 50, 116) + buf_set_byte(b, 51, 46)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 102) + buf_set_byte(b, 55, 62)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 32) + buf_set_byte(b, 57, 91) + buf_set_byte(b, 58, 102) + buf_set_byte(b, 59, 108)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 97) + buf_set_byte(b, 61, 103) + buf_set_byte(b, 62, 115) + buf_set_byte(b, 63, 46)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 46) + buf_set_byte(b, 65, 46) + buf_set_byte(b, 66, 93) + buf_set_byte(b, 67, 10)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 0)) & 0 in
  68 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17) & 0);

effect(mmap)
fn lit_u_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 115) + buf_set_byte(b, 27, 104)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 97) + buf_set_byte(b, 29, 50) + buf_set_byte(b, 30, 53) + buf_set_byte(b, 31, 54)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 105)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 108) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 10)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 0)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_u_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 99) + buf_set_byte(b, 27, 104)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 99) + buf_set_byte(b, 30, 107) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 54)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 52) + buf_set_byte(b, 37, 32) + buf_set_byte(b, 38, 60) + buf_set_byte(b, 39, 102)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 62)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 10) + buf_set_byte(b, 45, 0)) & 0 in
  45 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_proc_exe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 47) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 47) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 120) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_def_launcher(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 98)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 105) + buf_set_byte(b, 41, 110) + buf_set_byte(b, 42, 47) + buf_set_byte(b, 43, 103)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 115) + buf_set_byte(b, 45, 95) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 97)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 117) + buf_set_byte(b, 49, 110) + buf_set_byte(b, 50, 99) + buf_set_byte(b, 51, 104)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 95) + buf_set_byte(b, 55, 112)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 50) + buf_set_byte(b, 57, 46) + buf_set_byte(b, 58, 101) + buf_set_byte(b, 59, 108)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 102) + buf_set_byte(b, 61, 0)) & 0 in
  61 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_def_gendir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 103)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 110) + buf_set_byte(b, 42, 0)) & 0 in
  42 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_rel_launcher(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 50) + buf_set_byte(b, 14, 46) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 102) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_rel_bin_launcher(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 105) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 110) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 104) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 112) + buf_set_byte(b, 17, 50) + buf_set_byte(b, 18, 46) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 102) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_rel_gen(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_rel_probe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 118) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 108) + buf_set_byte(b, 33, 105) + buf_set_byte(b, 34, 110) + buf_set_byte(b, 35, 117)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 120) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 108)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 102) + buf_set_byte(b, 41, 0)) & 0 in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_rel_core(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 99) + buf_set_byte(b, 38, 111) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 45) + buf_set_byte(b, 42, 99) + buf_set_byte(b, 43, 108)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 105) + buf_set_byte(b, 45, 47) + buf_set_byte(b, 46, 103) + buf_set_byte(b, 47, 115)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 95) + buf_set_byte(b, 49, 100) + buf_set_byte(b, 50, 114) + buf_set_byte(b, 51, 105)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 118) + buf_set_byte(b, 53, 101) + buf_set_byte(b, 54, 114) + buf_set_byte(b, 55, 95)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 99) + buf_set_byte(b, 57, 111) + buf_set_byte(b, 58, 114) + buf_set_byte(b, 59, 101)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 95) + buf_set_byte(b, 61, 99) + buf_set_byte(b, 62, 108) + buf_set_byte(b, 63, 105)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 46) + buf_set_byte(b, 65, 101) + buf_set_byte(b, 66, 108) + buf_set_byte(b, 67, 102)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 0)) & 0 in
  68 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17) & 0);

effect(mmap)
fn lit_rel_bundler(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 98) + buf_set_byte(b, 38, 117) + buf_set_byte(b, 39, 110)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 100) + buf_set_byte(b, 41, 108) + buf_set_byte(b, 42, 101) + buf_set_byte(b, 43, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 47) + buf_set_byte(b, 45, 103) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 95)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 100) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 105) + buf_set_byte(b, 51, 118)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 95) + buf_set_byte(b, 55, 98)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 117) + buf_set_byte(b, 57, 110) + buf_set_byte(b, 58, 100) + buf_set_byte(b, 59, 108)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 114) + buf_set_byte(b, 62, 46) + buf_set_byte(b, 63, 101)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 108) + buf_set_byte(b, 65, 102) + buf_set_byte(b, 66, 0)) & 0 in
  66 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16) & 0);

effect(mmap)
fn lit_rel_sg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 109)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 97) + buf_set_byte(b, 41, 110) + buf_set_byte(b, 42, 116) + buf_set_byte(b, 43, 105)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 99) + buf_set_byte(b, 45, 45) + buf_set_byte(b, 46, 103) + buf_set_byte(b, 47, 114)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 97) + buf_set_byte(b, 49, 112) + buf_set_byte(b, 50, 104) + buf_set_byte(b, 51, 45)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 99) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 47)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 103) + buf_set_byte(b, 57, 115) + buf_set_byte(b, 58, 95) + buf_set_byte(b, 59, 100)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 114) + buf_set_byte(b, 61, 105) + buf_set_byte(b, 62, 118) + buf_set_byte(b, 63, 101)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 114) + buf_set_byte(b, 65, 95) + buf_set_byte(b, 66, 115) + buf_set_byte(b, 67, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 109) + buf_set_byte(b, 69, 97) + buf_set_byte(b, 70, 110) + buf_set_byte(b, 71, 116)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 105) + buf_set_byte(b, 73, 99) + buf_set_byte(b, 74, 95) + buf_set_byte(b, 75, 103)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 114) + buf_set_byte(b, 77, 97) + buf_set_byte(b, 78, 112) + buf_set_byte(b, 79, 104)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 99) + buf_set_byte(b, 82, 108) + buf_set_byte(b, 83, 105)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 46) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 108) + buf_set_byte(b, 87, 102)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 0)) & 0 in
  88 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
fn lit_rel_ef(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 101) + buf_set_byte(b, 38, 102) + buf_set_byte(b, 39, 102)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 101) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 116) + buf_set_byte(b, 43, 45)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 118) + buf_set_byte(b, 45, 101) + buf_set_byte(b, 46, 114) + buf_set_byte(b, 47, 105)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 102) + buf_set_byte(b, 49, 105) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 114)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 47) + buf_set_byte(b, 53, 103) + buf_set_byte(b, 54, 115) + buf_set_byte(b, 55, 95)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 100) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 105) + buf_set_byte(b, 59, 118)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 114) + buf_set_byte(b, 62, 95) + buf_set_byte(b, 63, 101)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 102) + buf_set_byte(b, 65, 102) + buf_set_byte(b, 66, 101) + buf_set_byte(b, 67, 99)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 116) + buf_set_byte(b, 69, 95) + buf_set_byte(b, 70, 118) + buf_set_byte(b, 71, 101)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 114) + buf_set_byte(b, 73, 105) + buf_set_byte(b, 74, 102) + buf_set_byte(b, 75, 105)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 101) + buf_set_byte(b, 77, 114) + buf_set_byte(b, 78, 46) + buf_set_byte(b, 79, 101)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 108) + buf_set_byte(b, 81, 102) + buf_set_byte(b, 82, 0)) & 0 in
  82 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20) & 0);

effect(mmap)
fn lit_rel_rv(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 45) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 47) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 118) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 45) + buf_set_byte(b, 37, 114) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 99)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 114) + buf_set_byte(b, 42, 100) + buf_set_byte(b, 43, 45)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 118) + buf_set_byte(b, 45, 105) + buf_set_byte(b, 46, 101) + buf_set_byte(b, 47, 119)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 47) + buf_set_byte(b, 49, 103) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 95) + buf_set_byte(b, 59, 114)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 99) + buf_set_byte(b, 62, 111) + buf_set_byte(b, 63, 114)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 100) + buf_set_byte(b, 65, 95) + buf_set_byte(b, 66, 118) + buf_set_byte(b, 67, 105)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 101) + buf_set_byte(b, 69, 119) + buf_set_byte(b, 70, 46) + buf_set_byte(b, 71, 101)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 108) + buf_set_byte(b, 73, 102) + buf_set_byte(b, 74, 0)) & 0 in
  74 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18) & 0);

effect(mmap)
fn lit_def_core(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 99)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 111) + buf_set_byte(b, 61, 114) + buf_set_byte(b, 62, 101) + buf_set_byte(b, 63, 45)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 99) + buf_set_byte(b, 65, 108) + buf_set_byte(b, 66, 105) + buf_set_byte(b, 67, 47)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 103) + buf_set_byte(b, 69, 115) + buf_set_byte(b, 70, 95) + buf_set_byte(b, 71, 100)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 114) + buf_set_byte(b, 73, 105) + buf_set_byte(b, 74, 118) + buf_set_byte(b, 75, 101)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 114) + buf_set_byte(b, 77, 95) + buf_set_byte(b, 78, 99) + buf_set_byte(b, 79, 111)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 114) + buf_set_byte(b, 81, 101) + buf_set_byte(b, 82, 95) + buf_set_byte(b, 83, 99)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 108) + buf_set_byte(b, 85, 105) + buf_set_byte(b, 86, 46) + buf_set_byte(b, 87, 101)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 108) + buf_set_byte(b, 89, 102) + buf_set_byte(b, 90, 0)) & 0 in
  90 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
fn lit_def_bundler(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 98)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 117) + buf_set_byte(b, 61, 110) + buf_set_byte(b, 62, 100) + buf_set_byte(b, 63, 108)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 101) + buf_set_byte(b, 65, 114) + buf_set_byte(b, 66, 47) + buf_set_byte(b, 67, 103)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 115) + buf_set_byte(b, 69, 95) + buf_set_byte(b, 70, 100) + buf_set_byte(b, 71, 114)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 105) + buf_set_byte(b, 73, 118) + buf_set_byte(b, 74, 101) + buf_set_byte(b, 75, 114)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 95) + buf_set_byte(b, 77, 98) + buf_set_byte(b, 78, 117) + buf_set_byte(b, 79, 110)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 100) + buf_set_byte(b, 81, 108) + buf_set_byte(b, 82, 101) + buf_set_byte(b, 83, 114)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 46) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 108) + buf_set_byte(b, 87, 102)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 0)) & 0 in
  88 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22) & 0);

effect(mmap)
fn lit_def_sg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 115)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 109) + buf_set_byte(b, 62, 97) + buf_set_byte(b, 63, 110)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 116) + buf_set_byte(b, 65, 105) + buf_set_byte(b, 66, 99) + buf_set_byte(b, 67, 45)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 103) + buf_set_byte(b, 69, 114) + buf_set_byte(b, 70, 97) + buf_set_byte(b, 71, 112)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 104) + buf_set_byte(b, 73, 45) + buf_set_byte(b, 74, 99) + buf_set_byte(b, 75, 108)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 47) + buf_set_byte(b, 78, 103) + buf_set_byte(b, 79, 115)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 100) + buf_set_byte(b, 82, 114) + buf_set_byte(b, 83, 105)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 118) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 114) + buf_set_byte(b, 87, 95)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 115) + buf_set_byte(b, 89, 101) + buf_set_byte(b, 90, 109) + buf_set_byte(b, 91, 97)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 110) + buf_set_byte(b, 93, 116) + buf_set_byte(b, 94, 105) + buf_set_byte(b, 95, 99)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 95) + buf_set_byte(b, 97, 103) + buf_set_byte(b, 98, 114) + buf_set_byte(b, 99, 97)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 112) + buf_set_byte(b, 101, 104) + buf_set_byte(b, 102, 95) + buf_set_byte(b, 103, 99)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 108) + buf_set_byte(b, 105, 105) + buf_set_byte(b, 106, 46) + buf_set_byte(b, 107, 101)) & 0 in
  let _k27 = (buf_set_byte(b, 108, 108) + buf_set_byte(b, 109, 102) + buf_set_byte(b, 110, 0)) & 0 in
  110 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27) & 0);

effect(mmap)
fn lit_def_ef(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 101)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 102) + buf_set_byte(b, 61, 102) + buf_set_byte(b, 62, 101) + buf_set_byte(b, 63, 99)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 116) + buf_set_byte(b, 65, 45) + buf_set_byte(b, 66, 118) + buf_set_byte(b, 67, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 114) + buf_set_byte(b, 69, 105) + buf_set_byte(b, 70, 102) + buf_set_byte(b, 71, 105)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 101) + buf_set_byte(b, 73, 114) + buf_set_byte(b, 74, 47) + buf_set_byte(b, 75, 103)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 115) + buf_set_byte(b, 77, 95) + buf_set_byte(b, 78, 100) + buf_set_byte(b, 79, 114)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 105) + buf_set_byte(b, 81, 118) + buf_set_byte(b, 82, 101) + buf_set_byte(b, 83, 114)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 95) + buf_set_byte(b, 85, 101) + buf_set_byte(b, 86, 102) + buf_set_byte(b, 87, 102)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 101) + buf_set_byte(b, 89, 99) + buf_set_byte(b, 90, 116) + buf_set_byte(b, 91, 95)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 118) + buf_set_byte(b, 93, 101) + buf_set_byte(b, 94, 114) + buf_set_byte(b, 95, 105)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 102) + buf_set_byte(b, 97, 105) + buf_set_byte(b, 98, 101) + buf_set_byte(b, 99, 114)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 46) + buf_set_byte(b, 101, 101) + buf_set_byte(b, 102, 108) + buf_set_byte(b, 103, 102)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 0)) & 0 in
  104 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26) & 0);

effect(mmap)
fn lit_def_rv(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 118)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 106) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 47) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 102) + buf_set_byte(b, 26, 104) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 117) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 45)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 47) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 114) + buf_set_byte(b, 41, 99) + buf_set_byte(b, 42, 45) + buf_set_byte(b, 43, 99)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 117) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 116)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 115) + buf_set_byte(b, 51, 47)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 100) + buf_set_byte(b, 53, 114) + buf_set_byte(b, 54, 105) + buf_set_byte(b, 55, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 101) + buf_set_byte(b, 57, 114) + buf_set_byte(b, 58, 45) + buf_set_byte(b, 59, 114)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 101) + buf_set_byte(b, 61, 99) + buf_set_byte(b, 62, 111) + buf_set_byte(b, 63, 114)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 100) + buf_set_byte(b, 65, 45) + buf_set_byte(b, 66, 118) + buf_set_byte(b, 67, 105)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 101) + buf_set_byte(b, 69, 119) + buf_set_byte(b, 70, 47) + buf_set_byte(b, 71, 103)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 115) + buf_set_byte(b, 73, 95) + buf_set_byte(b, 74, 100) + buf_set_byte(b, 75, 114)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 105) + buf_set_byte(b, 77, 118) + buf_set_byte(b, 78, 101) + buf_set_byte(b, 79, 114)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 95) + buf_set_byte(b, 81, 114) + buf_set_byte(b, 82, 101) + buf_set_byte(b, 83, 99)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 111) + buf_set_byte(b, 85, 114) + buf_set_byte(b, 86, 100) + buf_set_byte(b, 87, 95)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 118) + buf_set_byte(b, 89, 105) + buf_set_byte(b, 90, 101) + buf_set_byte(b, 91, 119)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 46) + buf_set_byte(b, 93, 101) + buf_set_byte(b, 94, 108) + buf_set_byte(b, 95, 102)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 0)) & 0 in
  96 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24) & 0);

effect(mmap)
fn lit_env_lnch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 76)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 65) + buf_set_byte(b, 5, 85) + buf_set_byte(b, 6, 78) + buf_set_byte(b, 7, 67)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 72) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 82) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 80) + buf_set_byte(b, 13, 65) + buf_set_byte(b, 14, 84) + buf_set_byte(b, 15, 72)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_env_gd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 76) + buf_set_byte(b, 6, 70) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 79) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 84) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 71) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 73) + buf_set_byte(b, 18, 82) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_env_nofast(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 78)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 79) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 70) + buf_set_byte(b, 7, 65)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 83) + buf_set_byte(b, 9, 84) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 76)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 65) + buf_set_byte(b, 13, 85) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 67)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 72) + buf_set_byte(b, 17, 69) + buf_set_byte(b, 18, 82) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_env_gd_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 76) + buf_set_byte(b, 6, 70) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 79) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 84) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 71) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 68) + buf_set_byte(b, 17, 73) + buf_set_byte(b, 18, 82) + buf_set_byte(b, 19, 61)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_env_path(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 80) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 84) + buf_set_byte(b, 3, 72)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 61) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_verify(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_json(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 106) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_fixed(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 120) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 116) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_doctor(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  8 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_bootstrap(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_ldeps(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_compile(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 109) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_detcompile(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 109) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_build(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_run(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_cmd_test(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_query(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 113) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_qflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 113) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 121) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_patch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 112) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_pflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 112) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 104) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_dedup(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 100) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_dflag(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 112) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_sha(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 50) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 54)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  8 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 54)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 52) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cmd_ver(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cmd_vshort(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 86) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_cmd_help(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 104) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_cmd_hshort(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_f_ordinal(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_regions(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_scalars(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_boolmask(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 109)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 107) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_geo(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 103) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_f_sres(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 108) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_rres(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 108) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_zown(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 119) + buf_set_byte(b, 9, 110) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_noiso(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_cli(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_f_wrpc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 119) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_fsdir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_crypto(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 121) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_bpf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 109)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 105) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 98)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 45) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 110) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_noimp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 45) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 112)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_gendir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 103) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_leggen(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 103) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_dep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_f_effmask(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 109) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 107) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_chk_eff(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_f_bpf_info(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_f_lower(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 119) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_d_m1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_d_1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 49) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_d_2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 50) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_d_0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 48) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_d_dot(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_d_geo(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 51) + buf_set_byte(b, 1, 50) + buf_set_byte(b, 2, 44) + buf_set_byte(b, 3, 48)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 44) + buf_set_byte(b, 5, 48) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_d_leggen(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 97) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_err_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 124) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_err_mid(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 124) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_err_loc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 58) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 58) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 124) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_ec_miss_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_eh_miss_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 104) + buf_set_byte(b, 22, 10) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_ec_miss_dep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 68) + buf_set_byte(b, 11, 69)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 80) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_eh_miss_dep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 118) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 104) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 98) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 105) + buf_set_byte(b, 25, 108) + buf_set_byte(b, 26, 100) + buf_set_byte(b, 27, 10)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 0)) & 0 in
  28 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_ec_dep_lim(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 68) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 76) + buf_set_byte(b, 7, 73)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 77) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 84) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_eh_dep_lim(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 109) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 120) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 50) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 120) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 100) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 112)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 10) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_ec_lnch_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 76) + buf_set_byte(b, 3, 65)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 85) + buf_set_byte(b, 5, 78) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 69) + buf_set_byte(b, 9, 82) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 77)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 83) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 73)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 78) + buf_set_byte(b, 17, 71) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_eh_lnch_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 71) + buf_set_byte(b, 7, 83)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 76) + buf_set_byte(b, 10, 65) + buf_set_byte(b, 11, 85)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 78) + buf_set_byte(b, 13, 67) + buf_set_byte(b, 14, 72) + buf_set_byte(b, 15, 69)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 82) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 80) + buf_set_byte(b, 19, 65)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 84) + buf_set_byte(b, 21, 72) + buf_set_byte(b, 22, 10) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_ec_eff_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 69) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 70) + buf_set_byte(b, 5, 69) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 77) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 83)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 83) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 71)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_eh_eff_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 45) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 113)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 102)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 102) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 99) + buf_set_byte(b, 27, 116)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 95) + buf_set_byte(b, 29, 102) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 95)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 111) + buf_set_byte(b, 34, 95) + buf_set_byte(b, 35, 111)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 95) + buf_set_byte(b, 38, 102) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 95) + buf_set_byte(b, 41, 114) + buf_set_byte(b, 42, 119) + buf_set_byte(b, 43, 95)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 114) + buf_set_byte(b, 45, 99) + buf_set_byte(b, 46, 95) + buf_set_byte(b, 47, 45)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 50) + buf_set_byte(b, 49, 48) + buf_set_byte(b, 50, 53) + buf_set_byte(b, 51, 10)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 0)) & 0 in
  52 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_suf_r1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 100) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 49) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_suf_r2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 100) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 50) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_det_j0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 45) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 109)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 112) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 44) + buf_set_byte(b, 22, 34) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 117)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 34) + buf_set_byte(b, 30, 58) + buf_set_byte(b, 31, 34)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_det_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 80) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 83) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_det_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 76)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_det_j1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 98)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_det_j2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 34) + buf_set_byte(b, 6, 58) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_det_j3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 98) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 58) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_det_j4(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_det_j5(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 104)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 50) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 54)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_det_j6(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 125) + buf_set_byte(b, 2, 10) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_doc_miss(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 91)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 93) + buf_set_byte(b, 11, 58)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 109) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 32) + buf_set_byte(b, 21, 103) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 122) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 114) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 95) + buf_set_byte(b, 29, 110) + buf_set_byte(b, 30, 111) + buf_set_byte(b, 31, 100)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 95) + buf_set_byte(b, 34, 100) + buf_set_byte(b, 35, 111)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 99) + buf_set_byte(b, 37, 116) + buf_set_byte(b, 38, 111) + buf_set_byte(b, 39, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 46) + buf_set_byte(b, 41, 101) + buf_set_byte(b, 42, 108) + buf_set_byte(b, 43, 102)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 10) + buf_set_byte(b, 45, 0)) & 0 in
  45 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn lit_doc_rel(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 110) + buf_set_byte(b, 11, 47)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 122) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 45) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 45) + buf_set_byte(b, 22, 100) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 99) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 45) + buf_set_byte(b, 29, 103) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 47)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 103) + buf_set_byte(b, 33, 115) + buf_set_byte(b, 34, 95) + buf_set_byte(b, 35, 122)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 114) + buf_set_byte(b, 38, 111) + buf_set_byte(b, 39, 95)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 110) + buf_set_byte(b, 41, 111) + buf_set_byte(b, 42, 100) + buf_set_byte(b, 43, 101)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 95) + buf_set_byte(b, 45, 100) + buf_set_byte(b, 46, 111) + buf_set_byte(b, 47, 99)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 116) + buf_set_byte(b, 49, 111) + buf_set_byte(b, 50, 114) + buf_set_byte(b, 51, 46)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 101) + buf_set_byte(b, 53, 108) + buf_set_byte(b, 54, 102) + buf_set_byte(b, 55, 0)) & 0 in
  55 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_doc_counts(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 110) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 110) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 121) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cache_dir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_fp_dir(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 46) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 118) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 51)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 95) + buf_set_byte(b, 21, 102) + buf_set_byte(b, 22, 112) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_fp_mk1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 76)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 58) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 67) + buf_set_byte(b, 13, 65) + buf_set_byte(b, 14, 67) + buf_set_byte(b, 15, 72)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 69) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 68) + buf_set_byte(b, 19, 73)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 82) + buf_set_byte(b, 21, 10) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_fp_mk2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 70) + buf_set_byte(b, 1, 65) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 76)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 58) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 70) + buf_set_byte(b, 13, 80) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 84)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 77) + buf_set_byte(b, 17, 80) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 68)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 73) + buf_set_byte(b, 21, 82) + buf_set_byte(b, 22, 10) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_fp_err_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 91)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 120) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 45) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 110) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 93)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 58) + buf_set_byte(b, 17, 32) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_fp_err_mid(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 109) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 109) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 116) + buf_set_byte(b, 7, 99)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 32) + buf_set_byte(b, 10, 40) + buf_set_byte(b, 11, 98)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 117) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 61) + buf_set_byte(b, 17, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_fp_err_ref(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 61) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_fp_err_sfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 41) + buf_set_byte(b, 2, 10) + buf_set_byte(b, 3, 0)) & 0 in
  3 + ((_k0) & 0);

effect(mmap)
fn lit_fp_j0(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 120)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 45) + buf_set_byte(b, 15, 112)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 105) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 44) + buf_set_byte(b, 22, 34) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 117)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 34) + buf_set_byte(b, 30, 58) + buf_set_byte(b, 31, 34)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_fp_j1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 104) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 34) + buf_set_byte(b, 14, 58) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_j2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 58)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 53) + buf_set_byte(b, 13, 44) + buf_set_byte(b, 14, 34) + buf_set_byte(b, 15, 122)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 105) + buf_set_byte(b, 22, 98) + buf_set_byte(b, 23, 99)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 117)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 110) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 34) + buf_set_byte(b, 31, 58)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_fp_j3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 53) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 98) + buf_set_byte(b, 9, 121) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 34) + buf_set_byte(b, 14, 58) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_j4(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_j5(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 125) + buf_set_byte(b, 1, 10) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_fp_t_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 69) + buf_set_byte(b, 2, 76) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 72) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 83) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 70) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 88)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 69) + buf_set_byte(b, 13, 68) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 80)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 79) + buf_set_byte(b, 17, 73) + buf_set_byte(b, 18, 78) + buf_set_byte(b, 19, 84)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 61) + buf_set_byte(b, 21, 53) + buf_set_byte(b, 22, 47) + buf_set_byte(b, 23, 53)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 95) + buf_set_byte(b, 25, 80) + buf_set_byte(b, 26, 65) + buf_set_byte(b, 27, 83)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 83) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 109) + buf_set_byte(b, 31, 97)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 116) + buf_set_byte(b, 33, 99) + buf_set_byte(b, 34, 104) + buf_set_byte(b, 35, 101)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 115) + buf_set_byte(b, 37, 61) + buf_set_byte(b, 38, 0)) & 0 in
  38 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_fp_t_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 69) + buf_set_byte(b, 2, 76) + buf_set_byte(b, 3, 70)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 72) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 83) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 70) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 88)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 69) + buf_set_byte(b, 13, 68) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 80)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 79) + buf_set_byte(b, 17, 73) + buf_set_byte(b, 18, 78) + buf_set_byte(b, 19, 84)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 61) + buf_set_byte(b, 21, 70) + buf_set_byte(b, 22, 65) + buf_set_byte(b, 23, 73)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 76) + buf_set_byte(b, 25, 32) + buf_set_byte(b, 26, 109) + buf_set_byte(b, 27, 97)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 99) + buf_set_byte(b, 30, 104) + buf_set_byte(b, 31, 101)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 115) + buf_set_byte(b, 33, 61) + buf_set_byte(b, 34, 0)) & 0 in
  34 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_fp_t1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 53) + buf_set_byte(b, 2, 32) + buf_set_byte(b, 3, 122)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 114) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 98) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 61) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_t2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 53) + buf_set_byte(b, 2, 32) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 97) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 49) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 53) + buf_set_byte(b, 14, 61) + buf_set_byte(b, 15, 0)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_fp_t3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 66) + buf_set_byte(b, 1, 32) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 115)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 61) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_ef_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 70) + buf_set_byte(b, 2, 70) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 67) + buf_set_byte(b, 5, 84) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 77)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 65) + buf_set_byte(b, 9, 83) + buf_set_byte(b, 10, 75) + buf_set_byte(b, 11, 61)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_skip_umg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 85) + buf_set_byte(b, 9, 78) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 70)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 68) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 71) + buf_set_byte(b, 17, 65) + buf_set_byte(b, 18, 84) + buf_set_byte(b, 19, 69)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_skip_ivc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 86) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 82) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 70) + buf_set_byte(b, 13, 89) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 67)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 79) + buf_set_byte(b, 17, 82) + buf_set_byte(b, 18, 69) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_skip_tcg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 84) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 83) + buf_set_byte(b, 11, 84)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 67) + buf_set_byte(b, 14, 79) + buf_set_byte(b, 15, 82)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 80) + buf_set_byte(b, 17, 85) + buf_set_byte(b, 18, 83) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 71) + buf_set_byte(b, 21, 65) + buf_set_byte(b, 22, 84) + buf_set_byte(b, 23, 69)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 0)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_skip_nfa(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 78) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 79)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 76) + buf_set_byte(b, 14, 79) + buf_set_byte(b, 15, 87)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 65) + buf_set_byte(b, 18, 85) + buf_set_byte(b, 19, 68)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 73) + buf_set_byte(b, 21, 84) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_skip_sec(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 82) + buf_set_byte(b, 11, 79)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 76) + buf_set_byte(b, 14, 73) + buf_set_byte(b, 15, 66)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 67) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 83) + buf_set_byte(b, 19, 69)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 67) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 71) + buf_set_byte(b, 23, 65)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 84) + buf_set_byte(b, 25, 69) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_skip_dpg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 68) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 67) + buf_set_byte(b, 11, 83)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 80) + buf_set_byte(b, 14, 65) + buf_set_byte(b, 15, 82)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 84) + buf_set_byte(b, 18, 89) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 71) + buf_set_byte(b, 21, 65) + buf_set_byte(b, 22, 84) + buf_set_byte(b, 23, 69)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 0)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_skip_mcg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 83)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 75) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 84) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 83) + buf_set_byte(b, 11, 84)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 77) + buf_set_byte(b, 14, 74) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 67) + buf_set_byte(b, 18, 79) + buf_set_byte(b, 19, 82)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 69) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 71) + buf_set_byte(b, 23, 65)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 84) + buf_set_byte(b, 25, 69) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_s1_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s2_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 50) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s3_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 51) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s4_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 52) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s5_n(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 83) + buf_set_byte(b, 1, 53) + buf_set_byte(b, 2, 0)) & 0 in
  2 + ((_k0) & 0);

effect(mmap)
fn lit_s1_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 117)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 118) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 98) + buf_set_byte(b, 31, 117)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 100) + buf_set_byte(b, 35, 101)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 114) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 103) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 0)) & 0 in
  40 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_s2_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 111) + buf_set_byte(b, 15, 117)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 99) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 110) + buf_set_byte(b, 22, 118) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 111) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 101)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 115) + buf_set_byte(b, 33, 111) + buf_set_byte(b, 34, 108) + buf_set_byte(b, 35, 118)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 101) + buf_set_byte(b, 37, 114) + buf_set_byte(b, 38, 46) + buf_set_byte(b, 39, 103)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 115) + buf_set_byte(b, 41, 0)) & 0 in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_s3_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 99)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 112) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 106)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 101) + buf_set_byte(b, 25, 99) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 114) + buf_set_byte(b, 29, 46) + buf_set_byte(b, 30, 103) + buf_set_byte(b, 31, 115)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_s4_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 99)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 109) + buf_set_byte(b, 22, 105) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 116) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 114) + buf_set_byte(b, 27, 46)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 103) + buf_set_byte(b, 29, 115) + buf_set_byte(b, 30, 0)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_s5_s(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 102)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 47) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 99)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 114) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 45)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 107)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 46) + buf_set_byte(b, 31, 103)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 115) + buf_set_byte(b, 33, 0)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_s1_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 118) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 114) + buf_set_byte(b, 31, 45)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 108) + buf_set_byte(b, 33, 105) + buf_set_byte(b, 34, 110) + buf_set_byte(b, 35, 117)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 120) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 101) + buf_set_byte(b, 39, 108)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 102) + buf_set_byte(b, 41, 0)) & 0 in
  41 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_s2_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 117) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 99)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 110)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 118) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 121) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 115) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 108) + buf_set_byte(b, 29, 118) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 114)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 45) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 105) + buf_set_byte(b, 35, 110)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 117) + buf_set_byte(b, 37, 120) + buf_set_byte(b, 38, 46) + buf_set_byte(b, 39, 101)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 108) + buf_set_byte(b, 41, 102) + buf_set_byte(b, 42, 0)) & 0 in
  42 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0);

effect(mmap)
fn lit_s3_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 106) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 111) + buf_set_byte(b, 22, 114) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 105) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 117)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 120) + buf_set_byte(b, 29, 46) + buf_set_byte(b, 30, 101) + buf_set_byte(b, 31, 108)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 102) + buf_set_byte(b, 33, 0)) & 0 in
  33 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_s4_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 109)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 116) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 114) + buf_set_byte(b, 21, 45) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 120) + buf_set_byte(b, 27, 46)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 108) + buf_set_byte(b, 30, 102) + buf_set_byte(b, 31, 0)) & 0 in
  31 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn lit_s5_b(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 110) + buf_set_byte(b, 1, 97) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 118) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 102) + buf_set_byte(b, 17, 45) + buf_set_byte(b, 18, 108) + buf_set_byte(b, 19, 105)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 107) + buf_set_byte(b, 22, 101) + buf_set_byte(b, 23, 114)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 108) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 110)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 117) + buf_set_byte(b, 29, 120) + buf_set_byte(b, 30, 46) + buf_set_byte(b, 31, 101)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 108) + buf_set_byte(b, 33, 102) + buf_set_byte(b, 34, 0)) & 0 in
  34 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_s1_sc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 50) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_s2_sc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 56) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_s3_sc(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 48) + buf_set_byte(b, 1, 0)) & 0 in
  1 + ((_k0) & 0);

effect(mmap)
fn lit_s1_g(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 49) + buf_set_byte(b, 1, 48) + buf_set_byte(b, 2, 52) + buf_set_byte(b, 3, 56)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 53) + buf_set_byte(b, 5, 55) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 44)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 53) + buf_set_byte(b, 9, 50) + buf_set_byte(b, 10, 52) + buf_set_byte(b, 11, 50)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 56) + buf_set_byte(b, 13, 56) + buf_set_byte(b, 14, 44) + buf_set_byte(b, 15, 48)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_s3_g(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 49) + buf_set_byte(b, 1, 48) + buf_set_byte(b, 2, 52) + buf_set_byte(b, 3, 56)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 53) + buf_set_byte(b, 5, 55) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 44)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 55) + buf_set_byte(b, 9, 54) + buf_set_byte(b, 10, 48) + buf_set_byte(b, 11, 48)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 48) + buf_set_byte(b, 13, 48) + buf_set_byte(b, 14, 44) + buf_set_byte(b, 15, 48)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_s4_g(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 50) + buf_set_byte(b, 1, 48) + buf_set_byte(b, 2, 57) + buf_set_byte(b, 3, 55)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 49) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 50) + buf_set_byte(b, 7, 44)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 49) + buf_set_byte(b, 9, 48) + buf_set_byte(b, 10, 52) + buf_set_byte(b, 11, 56)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 53) + buf_set_byte(b, 13, 55) + buf_set_byte(b, 14, 54) + buf_set_byte(b, 15, 44)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 48) + buf_set_byte(b, 17, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_s5_g(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 50) + buf_set_byte(b, 1, 48) + buf_set_byte(b, 2, 57) + buf_set_byte(b, 3, 55)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 49) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 50) + buf_set_byte(b, 7, 44)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 49) + buf_set_byte(b, 9, 56) + buf_set_byte(b, 10, 51) + buf_set_byte(b, 11, 53)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 48) + buf_set_byte(b, 13, 49) + buf_set_byte(b, 14, 54) + buf_set_byte(b, 15, 44)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 48) + buf_set_byte(b, 17, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_rv_tmp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 46) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 118) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 114) + buf_set_byte(b, 19, 118)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 46) + buf_set_byte(b, 21, 103) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_rv_tmp2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 47) + buf_set_byte(b, 5, 46) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 118) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 114) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 114) + buf_set_byte(b, 17, 118) + buf_set_byte(b, 18, 46) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 0)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

// ---- Time & Env ----
effect(proc, clock_gettime, mmap)
fn now_ms(m:int) -> int =
  let ts = o_ts(m) in
  let _z0 = wr_u64_le(ts, 0, 0) in
  let _z1 = wr_u64_le(ts, 8, 0) in
  let r = sys_clock_gettime(1, ts + ((_z0 + _z1) & 0)) in
  r < 0 ? 0 : (rd_u64_le(ts, 0) * 1000) + (rd_u64_le(ts, 8) / 1000000);

effect(mmap)
fn key_eq_step(st:int, _k:int, entry:int, key:int) -> int =
  let s = (st >> 32) & 3 in
  s != 0 ? st :
  let i = st & 4294967295 in
  let kc = buf_byte(key, i) in
  kc == 0 ? (buf_byte(entry, i) == 61 ? (i | (1 << 32)) : (i | (2 << 32))) :
  buf_byte(entry, i) == kc ? (i + 1) : (i | (2 << 32));

effect(mmap)
fn env_find_step(res:int, idx:int, envp:int, key:int) -> int =
  res != 0 ? res :
  let ep = rd_u64_le(envp, idx * 8) in
  ep == 0 ? -1 :
  (let st = iterate(key_eq_step, 256, 0, ep, key) in
   (st >> 32) == 1 ? (ep + (st & 4294967295) + 1) : 0);

effect(mmap)
fn env_find(key:int) -> int =
  let envp = cli_envp() in
  envp == 0 ? 0 :
  (let r = iterate(env_find_step, 1024, 0, envp, key) in
   r <= 0 ? 0 : r);

effect(mmap)
fn env_is_one(key:int) -> int =
  let v = env_find(key) in
  v == 0 ? 0 : (buf_byte(v, 0) == 49 && buf_byte(v, 1) == 0 ? 1 : 0);

// ---- FS helpers ----
effect(mmap, openat, fstat, close)
fn file_exists_nofollow(m:int, path:int) -> int =
  path == 0 ? 0 :
  buf_byte(path, 0) == 0 ? 0 :
  (let fd = sys_openat(-100, path, 131072, 0) in
   fd < 0 ? 0 :
   (let sr = sys_fstat(fd, o_stat(m)) in
    let _c = sys_close(fd) in
    sr != 0 ? (0 + (_c & 0)) :
    (((rd_u64_le(o_stat(m), 24) & 61440) == 32768 ? 1 : 0) + (_c & 0))));

effect(mmap, openat, read, fstat, close)
fn read_file_and_hash(m:int, path:int, dst:int, dig:int, hex:int) -> int =
  let fd = sys_openat(-100, path, 655360, 0) in
  fd < 0 ? -1 :
  (let sr = sys_fstat(fd, o_stat(m)) in
   sr != 0 ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
   (let sz = rd_u64_le(o_stat(m), 48) in
    (sz < 0 || sz > 4194304) ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
    (let nr = sz > 0 ? read_all_fd(fd, dst, sz) : 0 in
     let _c = sys_close(fd) in
     nr != sz ? (-1 + (_c & 0)) :
     (let _sh = sha256_buf(m, dst, sz, dig) in
      let _hx = hex_encode(dig, 32, hex) in
      sz + ((_c + _sh + _hx) & 0)))));

// ---- Error emission ----
effect(mmap, write)
fn emit_gs_err_3(m:int, code:int, file:int, hint:int) -> int =
  let ob = o_out(m) in
  let t = o_lit(m) + 1536 in
  let _0 = lit_err_pfx(t) in
  let p1 = buf_append_cstr(ob, 0, t + (_0 & 0)) in
  let p2 = buf_append_cstr(ob, p1, code) in
  let _1 = lit_err_mid(t + (p2 & 0)) in
  let p3 = buf_append_cstr(ob, p2, t + (_1 & 0)) in
  let p4 = buf_append_cstr(ob, p3, file) in
  let _2 = lit_err_loc(t + (p4 & 0)) in
  let p5 = buf_append_cstr(ob, p4, t + (_2 & 0)) in
  let p6 = buf_append_cstr(ob, p5, hint) in
  write_all(2, ob, p6);

effect(mmap, write)
fn emit_unknown_flag(m:int, a1:int) -> int =
  let ob = o_out(m) in
  let t = o_lit(m) in
  let _0 = lit_unk_pfx(t) in
  let p1 = buf_append_cstr(ob, 0, t + (_0 & 0)) in
  let p2 = buf_append_cstr(ob, p1, a1) in
  let _1 = lit_unk_sfx(t + (p2 & 0)) in
  let p3 = buf_append_cstr(ob, p2, t + (_1 & 0)) in
  let _w = write_all(2, ob, p3) in
  2 + (_w & 0);

// ---- init_runtime_paths ----
effect(mmap, openat, read, fstat, close)
fn init_runtime_paths(m:int) -> int =
  let t = o_lit(m) in
  let _z0 = buf_set_byte(o_lnch(m), 0, 0) in
  let _z1 = buf_set_byte(o_gdir(m), 0, 0) in
  let _z2 = buf_set_byte(o_egen(m), 0, 0) in
  let _z3 = buf_set_byte(o_root(m), 0, 0) in
  let _lp = lit_proc_exe(t + ((_z0 + _z1 + _z2 + _z3) & 0)) in
  let rlen = sys_readlinkat(-100, t + (_lp & 0), o_exe(m), 511) in
  let has_parent = (rlen > 0 && rlen < 511) ?
    (let _ze = buf_set_byte(o_exe(m), rlen, 0) in
     let _c1 = copy_cstr_lim(o_dir1(m), 512, o_exe(m) + (_ze & 0)) in
     let _d1 = dirname_inplace(o_dir1(m) + (_c1 & 0)) in
     let _c2 = copy_cstr_lim(o_dir2(m), 512, o_dir1(m) + (_d1 & 0)) in
     let ok2 = dirname_inplace(o_dir2(m) + (_c2 & 0)) in
     ok2 != 0 ?
       (let _cr = copy_cstr_lim(o_root(m), 512, o_dir2(m)) in
        let _dr = dirname_inplace(o_root(m) + (_cr & 0)) in
        1 + (_dr & 0)) : 0) : 0 in
  let _ek = lit_env_lnch(t + (has_parent & 0)) in
  let env_lnch = env_find(t + (_ek & 0)) in
  let lnch_rc = (env_lnch != 0 && buf_byte(env_lnch, 0) != 0) ?
    (let _cl = copy_cstr_lim(o_lnch(m), 512, env_lnch) in
     file_exists_nofollow(m + (_cl & 0), o_lnch(m)) == 1 ? 0 :
       (let _c2 = lit_ec_lnch_miss(t + 64) in
        let _h2 = lit_eh_lnch_miss(t + 128) in
        let _ew = emit_gs_err_3(m + ((_c2 + _h2) & 0), t + 64, o_lnch(m), t + 128) in
        1 + (_ew & 0))) :
    (has_parent == 1 ?
      (let _r1 = lit_rel_launcher(t + 64) in
       let _j1 = join_path(o_cand(m), 512, o_dir1(m), t + 64 + (_r1 & 0)) in
       file_exists_nofollow(m + (_j1 & 0), o_cand(m)) == 1 ?
         (let _cl = copy_cstr_lim(o_lnch(m), 512, o_cand(m)) in 0 + (_cl & 0)) :
       (let _r2 = lit_rel_bin_launcher(t + 128) in
        let _j2 = join_path(o_cand(m), 512, o_dir2(m), t + 128 + (_r2 & 0)) in
        file_exists_nofollow(m + (_j2 & 0), o_cand(m)) == 1 ?
          (let _cl = copy_cstr_lim(o_lnch(m), 512, o_cand(m)) in 0 + (_cl & 0)) :
        (let _dl = lit_def_launcher(t + 192) in
         let _cl = copy_cstr_lim(o_lnch(m), 512, t + 192 + (_dl & 0)) in 0 + (_cl & 0)))) :
      (let _dl = lit_def_launcher(t + 192) in
       let _cl = copy_cstr_lim(o_lnch(m), 512, t + 192 + (_dl & 0)) in 0 + (_cl & 0))) in
  lnch_rc != 0 ? lnch_rc :
  (let _eg = lit_env_gd(t) in
   let env_gd = env_find(t + (_eg & 0)) in
   let _gs = (env_gd != 0 && buf_byte(env_gd, 0) != 0) ?
     copy_cstr_lim(o_gdir(m), 512, env_gd) :
     (has_parent == 1 ?
       (let _rg = lit_rel_gen(t + 64) in
        let _jg = join_path(o_cand(m), 512, o_dir2(m), t + 64 + (_rg & 0)) in
        let _rp = lit_rel_probe(t + 128 + (_jg & 0)) in
        let _jp = join_path(o_probe(m), 512, o_cand(m), t + 128 + (_rp & 0)) in
        file_exists_nofollow(m + (_jp & 0), o_probe(m)) == 1 ?
          copy_cstr_lim(o_gdir(m), 512, o_cand(m)) :
          (let _dg = lit_def_gendir(t + 256) in copy_cstr_lim(o_gdir(m), 512, t + 256 + (_dg & 0)))) :
       (let _dg = lit_def_gendir(t + 256) in copy_cstr_lim(o_gdir(m), 512, t + 256 + (_dg & 0)))) in
   let _gp = lit_env_gd_pfx(t + (_gs & 0)) in
   let p1 = buf_append_cstr(o_egen(m), 0, t + (_gp & 0)) in
   let p2 = buf_append_cstr(o_egen(m), p1, o_gdir(m)) in
   let _ze = buf_set_byte(o_egen(m), p2, 0) in
   0 + (_ze & 0));

// ---- Process helpers ----
effect(fork, execve, wait4, exit_group, mmap)
fn run_child_wait(m:int, path:int, av:int, ep:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? -1 :
  pid == 0 ?
    (let _ex = sys_execve(path, av, ep) in sys_exit(127 + (_ex & 0))) :
  (let _z = wr_u64_le(o_wst(m), 0, 0) in
   let w = sys_wait4(pid, o_wst(m) + (_z & 0), 0, 0) in
   w < 0 ? -1 :
   (let st = rd_u64_le(o_wst(m), 0) & 65535 in
    (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127))));

// Captures child stdout into o_cap(m); writes captured length into rd_u64_le(o_flags(m), 256)
effect(fork, execve, wait4, exit_group, mmap, pipe2, dup2, read, close)
fn run_child_capture_stdout(m:int, path:int, av:int, ep:int) -> int =
  let pp = o_pipe(m) in
  let _pz = wr_u64_le(pp, 0, 0) in
  let pr = sys_pipe2(pp + (_pz & 0), 524288) in
  pr != 0 ? -1 :
  (let rfd = rd_u32_le(pp, 0) in
   let wfd = rd_u32_le(pp, 4) in
   let pid = sys_fork() in
   pid < 0 ?
     (let _c0 = sys_close(rfd) in let _c1 = sys_close(wfd) in -1 + ((_c0 + _c1) & 0)) :
   pid == 0 ?
     (let _c0 = sys_close(rfd) in
      let _d = sys_dup2(wfd, 1) in
      let _c1 = sys_close(wfd) in
      let _ex = sys_execve(path + ((_c0 + _d + _c1) & 0), av, ep) in
      sys_exit(127 + (_ex & 0))) :
   (let _cw = sys_close(wfd) in
    let n = read_all_fd(rfd, o_cap(m), 2097000) in
    let _cr = sys_close(rfd) in
    let _sn = wr_u64_le(o_flags(m), 256, n) in
    let _zn = buf_set_byte(o_cap(m), n, 0) in
    let _zw = wr_u64_le(o_wst(m), 0, 0) in
    let w = sys_wait4(pid, o_wst(m) + ((_cw + _cr + _sn + _zn + _zw) & 0), 0, 0) in
    w < 0 ? -1 :
    (let st = rd_u64_le(o_wst(m), 0) & 65535 in
     (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127)))));

// ---- Resolve sibling cluster binary ----
effect(mmap, openat, fstat, close)
fn resolve_cluster(m:int, dst:int, rel_fn:int, def_fn:int) -> int =
  buf_byte(o_root(m), 0) != 0 ?
    (let _j = join_path(dst, 512, o_root(m), rel_fn) in
     file_exists_nofollow(m + (_j & 0), dst) == 1 ? 0 :
     (let _c = copy_cstr_lim(dst, 512, def_fn) in
      file_exists_nofollow(m + (_c & 0), dst) == 1 ? 0 : -1)) :
  (let _c = copy_cstr_lim(dst, 512, def_fn) in
   file_exists_nofollow(m + (_c & 0), dst) == 1 ? 0 : -1);

effect(mmap)
fn copy_argv_step(st:int, k:int, av:int, argc:int) -> int =
  k >= argc ? st :
  let _w = wr_u64_le(av, k * 8, cli_argv_ptr(k)) in
  st + (_w & 0);

effect(mmap, openat, fstat, close, execve, exit_group)
fn exec_delegate(m:int, argc:int, rel:int, def:int) -> int =
  let dst = o_cand(m) in
  resolve_cluster(m, dst, rel, def) != 0 ? 127 :
  (let n = argc > 250 ? 250 : argc in
   let av = o_argv(m) in
   let _cp = iterate(copy_argv_step, n, 0, av, n) in
   let _z = wr_u64_le(av, n * 8, 0) in
   let _ex = sys_execve(dst + ((_cp + _z) & 0), av, cli_envp()) in
   127 + (_ex & 0));

// ---- Parse EFFECT_MASK=<N> from captured stdout ----
effect(mmap)
fn parse_dec_step(st:int, k:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  let c = buf_byte(p, k) in
  (c >= 48 && c <= 57) ? ((st & 4294967295) * 10 + (c - 48)) :
  ((st & 4294967295) | (1 << 32));

effect(mmap)
fn parse_effect_mask_buf(m:int, buf:int, n:int) -> int =
  n < 13 ? 0 :
  (let t = o_tmp(m) in
   let _l = lit_ef_pfx(t) in
   let ok = mem_eq(buf, t + (_l & 0), 12) in
   ok != 1 ? 0 :
   (let st = iterate(parse_dec_step, 16, 0, buf + 12) in
    st & 4294967295));

// ---- Parse --compile flags (o_flags(m)) ----
effect(mmap)
fn parse_compile_step(st:int, _k:int, m:int, argc:int) -> int =
  let f = o_flags(m) in
  let err = rd_u64_le(f, 144) in
  err != 0 ? st :
  let i = rd_u64_le(f, 152) in
  i >= argc ? st :
  (let a = cli_argv_ptr(i) in
   let t = o_lit(m) in
   let _l0 = lit_f_ordinal(t) in
   (cstr_eq(a, t + (_l0 & 0)) == 1 && i + 1 < argc) ?
     (let _a = wr_u64_le(f, 16, cli_argv_ptr(i + 1)) in let _n = wr_u64_le(f, 152, i + 2) in st + ((_a + _n) & 0)) :
   let _l1 = lit_f_regions(t) in
   (cstr_eq(a, t + (_l1 & 0)) == 1 && i + 1 < argc) ?
     (let _a = wr_u64_le(f, 24, cli_argv_ptr(i + 1)) in let _n = wr_u64_le(f, 152, i + 2) in st + ((_a + _n) & 0)) :
   let _l2 = lit_f_scalars(t) in
   (cstr_eq(a, t + (_l2 & 0)) == 1 && i + 1 < argc) ?
     (let _a = wr_u64_le(f, 32, cli_argv_ptr(i + 1)) in let _n = wr_u64_le(f, 152, i + 2) in st + ((_a + _n) & 0)) :
   let _l3 = lit_f_boolmask(t) in
   (cstr_eq(a, t + (_l3 & 0)) == 1 && i + 1 < argc) ?
     (let _a = wr_u64_le(f, 40, cli_argv_ptr(i + 1)) in let _n = wr_u64_le(f, 152, i + 2) in st + ((_a + _n) & 0)) :
   let _l4 = lit_f_geo(t) in
   (cstr_eq(a, t + (_l4 & 0)) == 1 && i + 1 < argc) ?
     (let _a = wr_u64_le(f, 48, cli_argv_ptr(i + 1)) in let _n = wr_u64_le(f, 152, i + 2) in st + ((_a + _n) & 0)) :
   let _l5 = lit_f_sres(t) in
   cstr_eq(a, t + (_l5 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 56, 1) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l6 = lit_f_rres(t) in
   cstr_eq(a, t + (_l6 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 56, 0) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l7 = lit_f_zown(t) in
   cstr_eq(a, t + (_l7 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 64, 1) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l8 = lit_f_noiso(t) in
   cstr_eq(a, t + (_l8 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 72, 0) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l9 = lit_f_cli(t) in
   cstr_eq(a, t + (_l9 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 80, 1) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l10 = lit_f_wrpc(t) in
   cstr_eq(a, t + (_l10 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 88, 1) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l11 = lit_f_fsdir(t) in
   cstr_eq(a, t + (_l11 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 96, 1) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l12 = lit_f_crypto(t) in
   cstr_eq(a, t + (_l12 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 104, 1) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l13 = lit_f_bpf(t) in
   cstr_eq(a, t + (_l13 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 120, 1) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l14 = lit_f_noimp(t) in
   cstr_eq(a, t + (_l14 & 0)) == 1 ?
     (let _a = wr_u64_le(f, 112, 0) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l15 = lit_f_gendir(t) in
   (cstr_eq(a, t + (_l15 & 0)) == 1 && i + 1 < argc) ?
     (let _a = wr_u64_le(f, 128, cli_argv_ptr(i + 1)) in let _n = wr_u64_le(f, 152, i + 2) in st + ((_a + _n) & 0)) :
   let _l16 = lit_f_leggen(t) in
   cstr_eq(a, t + (_l16 & 0)) == 1 ?
     (let _lg = lit_d_leggen(t + 128) in let _a = wr_u64_le(f, 128, t + 128 + (_lg & 0)) in let _n = wr_u64_le(f, 152, i + 1) in st + ((_a + _n) & 0)) :
   let _l17 = lit_f_dep(t) in
   (cstr_eq(a, t + (_l17 & 0)) == 1 && i + 1 < argc) ?
     (let dc = rd_u64_le(f, 136) in
      dc >= 256 ? (let _e = wr_u64_le(f, 144, 1) in st + (_e & 0)) :
      (let _dp = wr_u64_le(o_deps(m), dc * 8, cli_argv_ptr(i + 1)) in
       let _dc = wr_u64_le(f, 136, dc + 1) in
       let _n = wr_u64_le(f, 152, i + 2) in
       st + ((_dp + _dc + _n) & 0))) :
   (let _e = wr_u64_le(f, 144, 42) in st + (_e & 0)));

effect(mmap, openat, fstat, close, write)
fn check_deps_step(res:int, idx:int, m:int, dc:int) -> int =
  res != 0 ? res :
  idx >= dc ? 0 :
  (let dp = rd_u64_le(o_deps(m), idx * 8) in
   file_exists_nofollow(m, dp) == 1 ? 0 :
   (let t = o_lit(m) in
    let _c = lit_ec_miss_dep(t) in
    let _h = lit_eh_miss_dep(t + 64) in
    let _w = emit_gs_err_3(m, t + (_c & 0), dp, t + 64 + (_h & 0)) in
    1 + (_w & 0)));

// ---- cmd_compile with inline effect verifier (--check-effects / --emit-bpf-info) ----
effect(mmap, openat, read, write, close, fstat, pipe2, dup2, fork, execve, wait4, exit_group)
fn run_effect_check(m:int, src:int) -> int =
  let t = o_tmp(m) in
  let _r = lit_rel_ef(t) in
  let _d = lit_def_ef(t + 512) in
  resolve_cluster(m, o_cand(m), t + (_r & 0), t + 512 + (_d & 0)) != 0 ? 0 :
  (let av = o_argv(m) in
   let _fc = lit_f_chk_eff(t + 1024) in
   let _a0 = wr_u64_le(av, 0, o_cand(m)) in
   let _a1 = wr_u64_le(av, 8, t + 1024 + (_fc & 0)) in
   let _a2 = wr_u64_le(av, 16, src) in
   let _a3 = wr_u64_le(av, 24, 0) in
   let rc = run_child_capture_stdout(m, o_cand(m) + ((_a0 + _a1 + _a2 + _a3) & 0), av, cli_envp()) in
   rc != 0 ? -1 :
   (let n = rd_u64_le(o_flags(m), 256) in
    parse_effect_mask_buf(m, o_cap(m), n)));

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, exit_group)
fn run_bpf_info(m:int, mask:int) -> int =
  let t = o_tmp(m) in
  let _r = lit_rel_ef(t) in
  let _d = lit_def_ef(t + 512) in
  resolve_cluster(m, o_cand(m), t + (_r & 0), t + 512 + (_d & 0)) != 0 ? 0 :
  (let av = o_argv(m) in
   let _fb = lit_f_bpf_info(t + 1024) in
   let ms = o_emask(m) in
   let me = buf_append_i64(ms, 0, mask) in
   let _mz = buf_set_byte(ms, me, 0) in
   let _a0 = wr_u64_le(av, 0, o_cand(m)) in
   let _a1 = wr_u64_le(av, 8, t + 1024 + (_fb & 0)) in
   let _a2 = wr_u64_le(av, 16, ms + (_mz & 0)) in
   let _a3 = wr_u64_le(av, 24, 0) in
   run_child_wait(m, o_cand(m) + ((_a0 + _a1 + _a2 + _a3) & 0), av, cli_envp()));

effect(mmap, openat, read, write, close, fstat, pipe2, dup2, fork, execve, wait4, exit_group)
fn cmd_compile(m:int, argc:int) -> int =
  argc < 4 ?
    (let ob = o_out(m) in let n = lit_u_compile(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
  (let f = o_flags(m) in
   let t = o_lit(m) in
   let _s0 = lit_d_m1(t + 256) in
   let _s1 = lit_d_1(t + 320) in
   let _s2 = lit_d_0(t + 384) in
   let _s3 = lit_d_geo(t + 448) in
   let _0 = wr_u64_le(f, 0, cli_argv_ptr(2) + ((_s0 + _s1 + _s2 + _s3) & 0)) in
   let _1 = wr_u64_le(f, 8, cli_argv_ptr(3)) in
   let _2 = wr_u64_le(f, 16, t + 256) in
   let _3 = wr_u64_le(f, 24, t + 320) in
   let _4 = wr_u64_le(f, 32, t + 384) in
   let _5 = wr_u64_le(f, 40, t + 384) in
   let _6 = wr_u64_le(f, 48, t + 448) in
   let _7 = wr_u64_le(f, 56, 1) in
   let _8 = wr_u64_le(f, 64, 0) in
   let _9 = wr_u64_le(f, 72, 1) in
   let _10 = wr_u64_le(f, 80, 0) in
   let _11 = wr_u64_le(f, 88, 0) in
   let _12 = wr_u64_le(f, 96, 0) in
   let _13 = wr_u64_le(f, 104, 0) in
   let _14 = wr_u64_le(f, 112, 1) in
   let _15 = wr_u64_le(f, 120, 0) in
   let _16 = wr_u64_le(f, 128, o_gdir(m)) in
   let _17 = wr_u64_le(f, 136, 0) in
   let _18 = wr_u64_le(f, 144, 0) in
   let _19 = wr_u64_le(f, 152, 4) in
   let _ps = iterate(parse_compile_step, 256, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19) & 0, m, argc) in
   let err = rd_u64_le(f, 144 + (_ps & 0)) in
   err == 42 ? 42 :
   err == 1 ?
     (let _c = lit_ec_dep_lim(t) in let _h = lit_eh_dep_lim(t + 64) in
      let _w = emit_gs_err_3(m, t + (_c & 0), cli_argv_ptr(2), t + 64 + (_h & 0)) in 1 + (_w & 0)) :
   (let _nf = lit_env_nofast(t) in
    env_is_one(t + (_nf & 0)) == 1 ? 42 :
    (let src = rd_u64_le(f, 0) in
     file_exists_nofollow(m, src) != 1 ?
       (let _c = lit_ec_miss_file(t) in let _h = lit_eh_miss_file(t + 64) in
        let _w = emit_gs_err_3(m, t + (_c & 0), src, t + 64 + (_h & 0)) in 1 + (_w & 0)) :
     (let dc = rd_u64_le(f, 136) in
      let dr = dc > 0 ? iterate(check_deps_step, dc, 0, m, dc) : 0 in
      dr != 0 ? 1 :
      (let emask = run_effect_check(m, src) in
       emask < 0 ? 1 :
       (rd_u64_le(f, 96) == 1 && (emask & 6) == 0) ?
         (let _c = lit_ec_eff_miss(t) in let _h = lit_eh_eff_miss(t + 64) in
          let _w = emit_gs_err_3(m, t + (_c & 0), src, t + 64 + (_h & 0)) in 51 + (_w & 0)) :
       (let av = o_argv(m) in
        let _a0 = wr_u64_le(av, 0, o_lnch(m)) in
        let _a1 = wr_u64_le(av, 8, src) in
        let _a2 = wr_u64_le(av, 16, rd_u64_le(f, 8)) in
        let _fo = lit_f_ordinal(t + 512) in
        let _a3 = wr_u64_le(av, 24, t + 512 + (_fo & 0)) in
        let _a4 = wr_u64_le(av, 32, rd_u64_le(f, 16)) in
        let _fr = lit_f_regions(t + 544) in
        let _a5 = wr_u64_le(av, 40, t + 544 + (_fr & 0)) in
        let _a6 = wr_u64_le(av, 48, rd_u64_le(f, 24)) in
        let _fs = lit_f_scalars(t + 576) in
        let _a7 = wr_u64_le(av, 56, t + 576 + (_fs & 0)) in
        let _a8 = wr_u64_le(av, 64, rd_u64_le(f, 32)) in
        let _fb = lit_f_boolmask(t + 608) in
        let _a9 = wr_u64_le(av, 72, t + 608 + (_fb & 0)) in
        let _a10 = wr_u64_le(av, 80, rd_u64_le(f, 40)) in
        let _fg = lit_f_geo(t + 640) in
        let _a11 = wr_u64_le(av, 88, t + 640 + (_fg & 0)) in
        let _a12 = wr_u64_le(av, 96, rd_u64_le(f, 48)) in
        let _frr = rd_u64_le(f, 56) == 1 ? lit_f_sres(t + 672) : lit_f_rres(t + 672) in
        let _a13 = wr_u64_le(av, 104, t + 672 + (_frr & 0)) in
        let n0 = 14 + ((_a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7 + _a8 + _a9 + _a10 + _a11 + _a12 + _a13) & 0) in
        let n1 = rd_u64_le(f, 64) == 1 ?
          (let _fz = lit_f_zown(t + 704) in let _w = wr_u64_le(av, n0 * 8, t + 704 + (_fz & 0)) in n0 + 1 + (_w & 0)) : n0 in
        let n2 = rd_u64_le(f, 72) == 0 ?
          (let _fi = lit_f_noiso(t + 736) in let _w = wr_u64_le(av, n1 * 8, t + 736 + (_fi & 0)) in n1 + 1 + (_w & 0)) : n1 in
        let n3 = rd_u64_le(f, 80) == 1 ?
          (let _fc = lit_f_cli(t + 768) in let _w = wr_u64_le(av, n2 * 8, t + 768 + (_fc & 0)) in n2 + 1 + (_w & 0)) : n2 in
        let n4 = rd_u64_le(f, 88) == 1 ?
          (let _fw = lit_f_wrpc(t + 800) in let _w = wr_u64_le(av, n3 * 8, t + 800 + (_fw & 0)) in n3 + 1 + (_w & 0)) : n3 in
        let n5 = rd_u64_le(f, 96) == 1 ?
          (let _ff = lit_f_fsdir(t + 832) in let _w = wr_u64_le(av, n4 * 8, t + 832 + (_ff & 0)) in n4 + 1 + (_w & 0)) : n4 in
        let n6 = rd_u64_le(f, 104) == 1 ?
          (let _fy = lit_f_crypto(t + 864) in let _w = wr_u64_le(av, n5 * 8, t + 864 + (_fy & 0)) in n5 + 1 + (_w & 0)) : n5 in
        let n7 = emask != 0 ?
          (let _fe = lit_f_effmask(t + 896) in
           let me = buf_append_i64(o_emask(m), 0, emask) in
           let _mz = buf_set_byte(o_emask(m), me, 0) in
           let _w0 = wr_u64_le(av, n6 * 8, t + 896 + (_fe & 0)) in
           let _w1 = wr_u64_le(av, (n6 + 1) * 8, o_emask(m) + (_mz & 0)) in
           n6 + 2 + ((_w0 + _w1) & 0)) : n6 in
        let _az = wr_u64_le(av, n7 * 8, 0) in
        let _gp = lit_env_gd_pfx(t + 928) in
        let p1 = buf_append_cstr(o_egen(m), 0, t + 928 + (_gp & 0)) in
        let p2 = buf_append_cstr(o_egen(m), p1, rd_u64_le(f, 128)) in
        let _zg = buf_set_byte(o_egen(m), p2, 0) in
        let _ep0 = lit_env_path(t + 1024) in
        let ep = o_envp(m) in
        let _e0 = wr_u64_le(ep, 0, t + 1024 + ((_ep0 + _zg) & 0)) in
        let _e1 = wr_u64_le(ep, 8, o_egen(m)) in
        let _e2 = wr_u64_le(ep, 16, 0) in
        let rc = run_child_wait(m, o_lnch(m) + ((_az + _e0 + _e1 + _e2) & 0), av, ep) in
        rc != 0 ? 1 :
        (rd_u64_le(f, 120) == 1 && rd_u64_le(f, 72) == 1) ?
          (let _bp = run_bpf_info(m, emask) in 0 + (_bp & 0)) : 0))))));

// ---- --det-compile (dual-build determinism + Unit 1 pure-GS SHA-256 + ELF64 JSON) ----
effect(mmap, openat, read, write, close, fstat, pipe2, dup2, fork, execve, wait4, exit_group)
fn core_sha256_file(m:int, path:int, hex:int) -> int =
  let t = o_tmp(m) in
  let _r = lit_rel_core(t) in
  let _d = lit_def_core(t + 512) in
  resolve_cluster(m, o_cand(m), t + (_r & 0), t + 512 + (_d & 0)) != 0 ? -1 :
  (let av = o_argv(m) in
   let _fc = lit_cmd_sha(t + 1024) in
   let _a0 = wr_u64_le(av, 0, o_cand(m)) in
   let _a1 = wr_u64_le(av, 8, t + 1024 + (_fc & 0)) in
   let _a2 = wr_u64_le(av, 16, path) in
   let _a3 = wr_u64_le(av, 24, 0) in
   let rc = run_child_capture_stdout(m, o_cand(m) + ((_a0 + _a1 + _a2 + _a3) & 0), av, cli_envp()) in
   rc != 0 ? -1 :
   (let n = rd_u64_le(o_flags(m), 256) in
    n < 64 ? -1 :
    (let _c = copy_mem(hex, o_cap(m), 64) in
     let _z = buf_set_byte(hex, 64, 0) in
     0 + ((_c + _z) & 0))));

effect(mmap)
fn det_arg_step(st:int, _k:int, m:int, argc:int) -> int =
  let f = o_flags(m) in
  let i = rd_u64_le(f, 152) in
  let n = rd_u64_le(f, 160) in
  (i >= argc || n >= 31) ? st :
  (let a = cli_argv_ptr(i) in
   let t = o_lit(m) in
   let _l0 = lit_f_noimp(t) in
   let _l1 = lit_f_leggen(t + 32) in
   (cstr_eq(a, t + (_l0 & 0)) == 1 || cstr_eq(a, t + 32 + (_l1 & 0)) == 1) ?
     (let _ni = wr_u64_le(f, 152, i + 1) in st + (_ni & 0)) :
   let _l2 = lit_f_gendir(t + 64) in
   let _l3 = lit_f_dep(t + 96) in
   ((cstr_eq(a, t + 64 + (_l2 & 0)) == 1 || cstr_eq(a, t + 96 + (_l3 & 0)) == 1) && i + 1 < argc) ?
     (let _ni = wr_u64_le(f, 152, i + 2) in st + (_ni & 0)) :
   (let _w1 = wr_u64_le(o_argv(m), n * 8, a) in
    let _w2 = wr_u64_le(o_argv2(m), n * 8, a) in
    let _nn = wr_u64_le(f, 160, n + 1) in
    let _ni = wr_u64_le(f, 152, i + 1) in
    st + ((_w1 + _w2 + _nn + _ni) & 0)));

effect(mmap, write)
fn emit_det_json(m:int, ok:int, bytes:int, det:int, zlibc:int, ms:int, hex:int) -> int =
  let ob = o_out(m) in
  let t = o_tmp(m) in
  let _0 = lit_det_j0(t) in
  let p1 = buf_append_cstr(ob, 0, t + (_0 & 0)) in
  let _1 = ok == 1 ? lit_det_pass(t + (p1 & 0)) : lit_det_fail(t + (p1 & 0)) in
  let p2 = buf_append_cstr(ob, p1, t + (_1 & 0)) in
  let _2 = lit_det_j1(t + (p2 & 0)) in
  let p3 = buf_append_cstr(ob, p2, t + (_2 & 0)) in
  let p4 = buf_append_i64(ob, p3, bytes) in
  let _3 = lit_det_j2(t + (p4 & 0)) in
  let p5 = buf_append_cstr(ob, p4, t + (_3 & 0)) in
  let p6 = buf_append_i64(ob, p5, det) in
  let _4 = lit_det_j3(t + (p6 & 0)) in
  let p7 = buf_append_cstr(ob, p6, t + (_4 & 0)) in
  let p8 = buf_append_i64(ob, p7, zlibc) in
  let _5 = lit_det_j4(t + (p8 & 0)) in
  let p9 = buf_append_cstr(ob, p8, t + (_5 & 0)) in
  let p10 = buf_append_i64(ob, p9, ms) in
  let _6 = lit_det_j5(t + (p10 & 0)) in
  let p11 = buf_append_cstr(ob, p10, t + (_6 & 0)) in
  let p12 = ok == 1 ? buf_append_cstr(ob, p11, hex) : p11 in
  let _7 = lit_det_j6(t + (p12 & 0)) in
  let p13 = buf_append_cstr(ob, p12, t + (_7 & 0)) in
  write_all(1, ob, p13);

effect(mmap, openat, read, write, close, fstat, rename, unlinkat, fork, execve, wait4, exit_group, proc, clock_gettime)
fn cmd_det_compile(m:int, argc:int) -> int =
  argc < 4 ?
    (let ob = o_out(m) in let n = lit_u_det(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
  (let src = cli_argv_ptr(2) in
   let out = cli_argv_ptr(3) in
   let t = o_lit(m) in
   file_exists_nofollow(m, src) != 1 ?
     (let _c = lit_ec_miss_file(t) in let _h = lit_eh_miss_file(t + 64) in
      let _w = emit_gs_err_3(m, t + (_c & 0), src, t + 64 + (_h & 0)) in 1 + (_w & 0)) :
   (let _sr1 = lit_suf_r1(t) in
    let _sr2 = lit_suf_r2(t + 32) in
    let _j1 = append_suffix(o_r1(m), 512, out, t + (_sr1 & 0)) in
    let _j2 = append_suffix(o_r2(m), 512, out, t + 32 + (_sr2 & 0)) in
    let _u1 = sys_unlinkat(-100, o_r1(m) + (_j1 & 0), 0) in
    let _u2 = sys_unlinkat(-100, o_r2(m) + (_j2 & 0), 0) in
    let f = o_flags(m) in
    let _a0 = wr_u64_le(o_argv(m), 0, o_lnch(m) + ((_u1 + _u2) & 0)) in
    let _a1 = wr_u64_le(o_argv(m), 8, src) in
    let _a2 = wr_u64_le(o_argv(m), 16, o_r1(m)) in
    let _b0 = wr_u64_le(o_argv2(m), 0, o_lnch(m)) in
    let _b1 = wr_u64_le(o_argv2(m), 8, src) in
    let _b2 = wr_u64_le(o_argv2(m), 16, o_r2(m)) in
    let _fi = wr_u64_le(f, 152, 4) in
    let _fn = wr_u64_le(f, 160, 3) in
    let _ps = iterate(det_arg_step, 128, (_a0 + _a1 + _a2 + _b0 + _b1 + _b2 + _fi + _fn) & 0, m, argc) in
    let n = rd_u64_le(f, 160 + (_ps & 0)) in
    let _za1 = wr_u64_le(o_argv(m), n * 8, 0) in
    let _za2 = wr_u64_le(o_argv2(m), n * 8, 0) in
    let _ep0 = lit_env_path(t + 128) in
    let ep = o_envp(m) in
    let _e0 = wr_u64_le(ep, 0, t + 128 + ((_ep0 + _za1 + _za2) & 0)) in
    let _e1 = wr_u64_le(ep, 8, o_egen(m)) in
    let _e2 = wr_u64_le(ep, 16, 0) in
    let t0 = now_ms(m + ((_e0 + _e1 + _e2) & 0)) in
    let ec1 = run_child_wait(m, o_lnch(m), o_argv(m), ep) in
    let ec2 = run_child_wait(m, o_lnch(m), o_argv2(m), ep) in
    let elapsed = now_ms(m) - t0 in
    let s1 = (ec1 == 0 && ec2 == 0) ? read_file_and_hash(m, o_r1(m), o_fbuf(m), o_dig(m), o_hex(m)) : -1 in
    let s2 = s1 > 0 ? read_file_and_hash(m, o_r2(m), o_fbuf2(m), o_dig2(m), o_hex2(m)) : -1 in
    let hrc = (s1 > 0 && s1 == s2) ? core_sha256_file(m, o_r1(m), o_hex(m)) : -1 in
    let det = (s1 > 0 && s1 == s2 && mem_eq(o_fbuf(m), o_fbuf2(m), s1) == 1 && hrc == 0) ? 1 : 0 in
    let zlibc = s1 > 0 ? verify_elf64_zero_libc(o_fbuf(m), s1) : 0 in
    let _ur2 = sys_unlinkat(-100, o_r2(m), 0) in
    let ok = (det == 1 && zlibc == 1) ? 1 : 0 in
    let ok2 = ok == 1 ?
      (sys_rename(o_r1(m), out) == 0 ? 1 : 0) :
      (let _ur1 = sys_unlinkat(-100, o_r1(m), 0) in 0 + (_ur1 & 0)) in
    let _w = emit_det_json(m + (_ur2 & 0), ok2, s1 > 0 ? s1 : 0, det, zlibc, elapsed, o_hex(m)) in
    (ok2 == 1 ? 0 : 1) + (_w & 0)));

// ---- --doctor [root] ----
effect(mmap, openat, fstat, close, write, fork, execve, wait4, exit_group)
fn cmd_doctor(m:int, argc:int) -> int =
  let t = o_lit(m) in
  let _dd = lit_d_dot(t + 512) in
  let root = argc >= 3 ? cli_argv_ptr(2) : (t + 512 + (_dd & 0)) in
  let _dr = lit_doc_rel(t) in
  let _j = join_path(o_cand(m), 512, root, t + (_dr & 0)) in
  file_exists_nofollow(m + (_j & 0), o_cand(m)) != 1 ?
    (let ob = o_out(m) in let n = lit_doc_miss(ob) in let _w = write_all(2, ob, n) in 1 + (_w & 0)) :
  (let av = o_argv(m) in
   let _a0 = wr_u64_le(av, 0, o_cand(m)) in
   let _a1 = wr_u64_le(av, 8, root) in
   let _a2 = wr_u64_le(av, 16, 0) in
   let rc = run_child_wait(m, o_cand(m) + ((_a0 + _a1 + _a2) & 0), av, cli_envp()) in
   rc == 0 ? 0 : 1);

// ---- --fixed-point [--json] ----
effect(mmap, openat, read, write, close, fstat, mkdirat, unlinkat, fork, execve, wait4, exit_group, proc, clock_gettime)
fn fp_stage_src(t:int, i:int) -> int =
  i == 0 ? (t + (lit_s1_s(t) & 0)) :
  i == 1 ? (t + (lit_s2_s(t) & 0)) :
  i == 2 ? (t + (lit_s3_s(t) & 0)) :
  i == 3 ? (t + (lit_s4_s(t) & 0)) :
  (t + (lit_s5_s(t) & 0));

effect(mmap)
fn fp_stage_bin(t:int, i:int) -> int =
  i == 0 ? (t + (lit_s1_b(t) & 0)) :
  i == 1 ? (t + (lit_s2_b(t) & 0)) :
  i == 2 ? (t + (lit_s3_b(t) & 0)) :
  i == 3 ? (t + (lit_s4_b(t) & 0)) :
  (t + (lit_s5_b(t) & 0));

effect(mmap)
fn fp_stage_sc(t:int, i:int) -> int =
  i == 0 ? (t + (lit_s1_sc(t) & 0)) :
  i == 1 ? (t + (lit_s2_sc(t) & 0)) :
  (t + (lit_s3_sc(t) & 0));

effect(mmap)
fn fp_stage_geo(t:int, i:int) -> int =
  (i == 0 || i == 1) ? (t + (lit_s1_g(t) & 0)) :
  i == 2 ? (t + (lit_s3_g(t) & 0)) :
  i == 3 ? (t + (lit_s4_g(t) & 0)) :
  (t + (lit_s5_g(t) & 0));

effect(mmap)
fn fp_stage_name(t:int, i:int) -> int =
  i == 0 ? (t + (lit_s1_n(t) & 0)) :
  i == 1 ? (t + (lit_s2_n(t) & 0)) :
  i == 2 ? (t + (lit_s3_n(t) & 0)) :
  i == 3 ? (t + (lit_s4_n(t) & 0)) :
  (t + (lit_s5_n(t) & 0));

effect(mmap, openat, read, write, close, fstat, unlinkat, fork, execve, wait4, exit_group)
fn fp_run_one(m:int, i:int) -> int =
  let t = o_tmp(m) in
  let _fp = lit_fp_dir(t) in
  let _b = fp_stage_bin(t + 64, i) in
  let _jo = join_path(o_r1(m), 512, t + (_fp & 0), _b) in
  let _jr = join_path(o_r2(m), 512, o_gdir(m), _b) in
  let _ul = sys_unlinkat(-100, o_r1(m) + ((_jo + _jr) & 0), 0) in
  let s_p = fp_stage_src(t + 256, i) in
  let sc_p = fp_stage_sc(t + 384, i) in
  let g_p = fp_stage_geo(t + 448, i) in
  let av = o_argv(m) in
  let _fo = lit_f_ordinal(t + 512) in
  let _fm1 = lit_d_m1(t + 544) in
  let _fr = lit_f_regions(t + 576) in
  let _f2 = lit_d_2(t + 608) in
  let _fs = lit_f_scalars(t + 640) in
  let _fg = lit_f_geo(t + 672) in
  let _frr = lit_f_rres(t + 704) in
  let _fz = lit_f_zown(t + 736) in
  let _a0 = wr_u64_le(av, 0, o_lnch(m) + (_ul & 0)) in
  let _a1 = wr_u64_le(av, 8, s_p) in
  let _a2 = wr_u64_le(av, 16, o_r1(m)) in
  let _a3 = wr_u64_le(av, 24, t + 512 + (_fo & 0)) in
  let _a4 = wr_u64_le(av, 32, t + 544 + (_fm1 & 0)) in
  let _a5 = wr_u64_le(av, 40, t + 576 + (_fr & 0)) in
  let _a6 = wr_u64_le(av, 48, t + 608 + (_f2 & 0)) in
  let _a7 = wr_u64_le(av, 56, t + 640 + (_fs & 0)) in
  let _a8 = wr_u64_le(av, 64, sc_p) in
  let _a9 = wr_u64_le(av, 72, t + 672 + (_fg & 0)) in
  let _a10 = wr_u64_le(av, 80, g_p) in
  let _a11 = wr_u64_le(av, 88, t + 704 + (_frr & 0)) in
  let _a12 = wr_u64_le(av, 96, t + 736 + (_fz & 0)) in
  let _a13 = wr_u64_le(av, 104, 0) in
  let _ep0 = lit_env_path(t + 768) in
  let ep = o_envp(m) in
  let _e0 = wr_u64_le(ep, 0, t + 768 + ((_ep0 + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7 + _a8 + _a9 + _a10 + _a11 + _a12 + _a13) & 0)) in
  let _e1 = wr_u64_le(ep, 8, o_egen(m)) in
  let _e2 = wr_u64_le(ep, 16, 0) in
  let ec = run_child_wait(m, o_lnch(m) + ((_e0 + _e1 + _e2) & 0), av, ep) in
  let s1 = ec == 0 ? read_file_and_hash(m, o_r1(m), o_fbuf(m), o_dig(m), o_hex(m)) : -1 in
  let s2 = s1 > 0 ? read_file_and_hash(m, o_r2(m), o_fbuf2(m), o_dig2(m), o_hex2(m)) : -1 in
  let zl = s1 > 0 ? verify_elf64_zero_libc(o_fbuf(m), s1) : 0 in
  let eq = (s1 > 0 && s1 == s2 && mem_eq(o_dig(m), o_dig2(m), 32) == 1) ? 1 : 0 in
  let _rm = sys_unlinkat(-100, o_r1(m), 0) in
  let f = o_flags(m) in
  let _sm = eq == 1 ? wr_u64_le(f, 192, rd_u64_le(f, 192) + 1) : 0 in
  let _sz = zl == 1 ? wr_u64_le(f, 200, rd_u64_le(f, 200) + 1) : 0 in
  let _sb = s1 > 0 ? wr_u64_le(f, 208, rd_u64_le(f, 208) + s1) : 0 in
  (eq == 0 && s1 > 0 && s2 > 0) ?
    (let ob = o_out(m) in
     let _p0 = lit_fp_err_pfx(t + 800) in
     let p1 = buf_append_cstr(ob, 0, t + 800 + (_p0 & 0)) in
     let nm = fp_stage_name(t + 864, i) in
     let p2 = buf_append_cstr(ob, p1, nm) in
     let _p1 = lit_fp_err_mid(t + 896) in
     let p3 = buf_append_cstr(ob, p2, t + 896 + (_p1 & 0)) in
     let p4 = buf_append_i64(ob, p3, s1) in
     let _p2 = lit_fp_err_ref(t + 928) in
     let p5 = buf_append_cstr(ob, p4, t + 928 + (_p2 & 0)) in
     let p6 = buf_append_i64(ob, p5, s2) in
     let _p3 = lit_fp_err_sfx(t + 960) in
     let p7 = buf_append_cstr(ob, p6, t + 960 + (_p3 & 0)) in
     write_all(2, ob, p7 + ((_rm + _sm + _sz + _sb) & 0))) :
  ((_rm + _sm + _sz + _sb) & 0);

effect(mmap, openat, read, write, close, fstat, mkdirat, unlinkat, fork, execve, wait4, exit_group, proc, clock_gettime)
fn fp_loop_step(st:int, i:int, m:int) -> int =
  let _r = fp_run_one(m, i) in st + (_r & 0);

effect(mmap, openat, read, write, close, fstat, mkdirat, unlinkat, fork, execve, wait4, exit_group, proc, clock_gettime)
fn cmd_fixed_point(m:int, json_mode:int) -> int =
  let t0 = now_ms(m) in
  let t = o_lit(m) in
  let _c0 = lit_cache_dir(t) in
  let mk1 = sys_mkdirat(-100, t + (_c0 & 0), 448) in
  (mk1 < 0 && mk1 != -17) ?
    (let ob = o_out(m) in let n = lit_fp_mk1(ob) in let _w = write_all(2, ob, n) in 1 + (_w & 0)) :
  (let _f0 = lit_fp_dir(t + 64) in
   let mk2 = sys_mkdirat(-100, t + 64 + (_f0 & 0), 448) in
   (mk2 < 0 && mk2 != -17) ?
     (let ob = o_out(m) in let n = lit_fp_mk2(ob) in let _w = write_all(2, ob, n) in 1 + (_w & 0)) :
   (let f = o_flags(m) in
    let _z0 = wr_u64_le(f, 192, 0) in
    let _z1 = wr_u64_le(f, 200, 0) in
    let _z2 = wr_u64_le(f, 208, 0) in
    let _lp = iterate(fp_loop_step, 5, (_z0 + _z1 + _z2) & 0, m) in
    let matches = rd_u64_le(f, 192 + (_lp & 0)) in
    let elf_ok = rd_u64_le(f, 200) in
    let tot = rd_u64_le(f, 208) in
    let elapsed = now_ms(m) - t0 in
    let ok = (matches == 5 && elf_ok == 5) ? 1 : 0 in
    let ob = o_out(m) in
    let plen = json_mode == 1 ?
      (let _j0 = lit_fp_j0(t) in
       let p1 = buf_append_cstr(ob, 0, t + (_j0 & 0)) in
       let _js = ok == 1 ? lit_det_pass(t + 64) : lit_det_fail(t + 64) in
       let p2 = buf_append_cstr(ob, p1, t + 64 + (_js & 0)) in
       let _j1 = lit_fp_j1(t + 96) in
       let p3 = buf_append_cstr(ob, p2, t + 96 + (_j1 & 0)) in
       let p4 = buf_append_i64(ob, p3, matches) in
       let _j2 = lit_fp_j2(t + 128) in
       let p5 = buf_append_cstr(ob, p4, t + 128 + (_j2 & 0)) in
       let p6 = buf_append_i64(ob, p5, elf_ok) in
       let _j3 = lit_fp_j3(t + 192) in
       let p7 = buf_append_cstr(ob, p6, t + 192 + (_j3 & 0)) in
       let p8 = buf_append_i64(ob, p7, tot) in
       let _j4 = lit_fp_j4(t + 224) in
       let p9 = buf_append_cstr(ob, p8, t + 224 + (_j4 & 0)) in
       let p10 = buf_append_i64(ob, p9, elapsed) in
       let _j5 = lit_fp_j5(t + 256) in
       buf_append_cstr(ob, p10, t + 256 + (_j5 & 0))) :
      (let _tp = ok == 1 ? lit_fp_t_pass(t) : lit_fp_t_fail(t) in
       let p1 = buf_append_cstr(ob, 0, t + (_tp & 0)) in
       let p2 = buf_append_i64(ob, p1, matches) in
       let _t1 = lit_fp_t1(t + 64) in
       let p3 = buf_append_cstr(ob, p2, t + 64 + (_t1 & 0)) in
       let p4 = buf_append_i64(ob, p3, elf_ok) in
       let _t2 = lit_fp_t2(t + 96) in
       let p5 = buf_append_cstr(ob, p4, t + 96 + (_t2 & 0)) in
       let p6 = buf_append_i64(ob, p5, tot) in
       let _t3 = lit_fp_t3(t + 128) in
       let p7 = buf_append_cstr(ob, p6, t + 128 + (_t3 & 0)) in
       let p8 = buf_append_i64(ob, p7, elapsed) in
       buf_append_byte(ob, p8, 10)) in
    let _w = write_all(1, ob, plen) in
    (ok == 1 ? 0 : 1) + (_w & 0)));

// ---- json_mode detector ----
effect(mmap)
fn has_json_flag_step(found:int, i:int, argc:int, jstr:int) -> int =
  (found != 0 || i >= argc) ? found :
  cstr_eq(cli_argv_ptr(i), jstr) == 1 ? 1 : 0;

// ---- gs_driver_main dispatch ----
effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, pipe2, dup2, fork, execve, wait4, exit_group, proc, clock_gettime)
fn dispatch_main(m:int, argc:int, a1:int) -> int =
  let t = o_lit(m) in
  let _lj = lit_cmd_json(t + 3072) in
  let jmode = iterate(has_json_flag_step, argc, 0, argc, t + 3072 + (_lj & 0)) in
  (cstr_eq(a1, t + (lit_cmd_verify(t) & 0)) == 1 || cstr_eq(a1, t + (lit_cmd_json(t) & 0)) == 1) ?
    exec_delegate(m, argc, t + 2048 + (lit_rel_core(t + 2048) & 0), t + 2560 + (lit_def_core(t + 2560) & 0)) :
  cstr_eq(a1, t + (lit_cmd_fixed(t) & 0)) == 1 ?
    cmd_fixed_point(m, jmode) :
  cstr_eq(a1, t + (lit_cmd_doctor(t) & 0)) == 1 ?
    cmd_doctor(m, argc) :
  cstr_eq(a1, t + (lit_cmd_sha(t) & 0)) == 1 ?
    (argc < 3 ? (let ob = o_out(m) in let n = lit_u_sha(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
     exec_delegate(m, argc, t + 2048 + (lit_rel_core(t + 2048) & 0), t + 2560 + (lit_def_core(t + 2560) & 0))) :
  cstr_eq(a1, t + (lit_cmd_elf(t) & 0)) == 1 ?
    (argc < 3 ? (let ob = o_out(m) in let n = lit_u_elf(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
     exec_delegate(m, argc, t + 2048 + (lit_rel_core(t + 2048) & 0), t + 2560 + (lit_def_core(t + 2560) & 0))) :
  cstr_eq(a1, t + (lit_cmd_ldeps(t) & 0)) == 1 ?
    exec_delegate(m, argc, t + 2048 + (lit_rel_bundler(t + 2048) & 0), t + 2560 + (lit_def_bundler(t + 2560) & 0)) :
  cstr_eq(a1, t + (lit_cmd_compile(t) & 0)) == 1 ?
    cmd_compile(m, argc) :
  cstr_eq(a1, t + (lit_cmd_detcompile(t) & 0)) == 1 ?
    cmd_det_compile(m, argc) :
  (cstr_eq(a1, t + (lit_cmd_build(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_run(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_test(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_query(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_qflag(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_patch(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_pflag(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_dedup(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_dflag(t) & 0)) == 1) ?
    exec_delegate(m, argc, t + 2048 + (lit_rel_sg(t + 2048) & 0), t + 2560 + (lit_def_sg(t + 2560) & 0)) :
  (cstr_eq(a1, t + (lit_cmd_ver(t) & 0)) == 1 || cstr_eq(a1, t + (lit_cmd_vshort(t) & 0)) == 1) ?
    (let ob = o_out(m) in let n = lit_version(ob) in let _w = write_all(1, ob, n) in 0 + (_w & 0)) :
  (cstr_eq(a1, t + (lit_cmd_help(t) & 0)) == 1 || cstr_eq(a1, t + (lit_cmd_hshort(t) & 0)) == 1) ?
    (let ob = o_out(m) in let n = lit_help(ob) in let _w = write_all(1, ob, n) in 0 + (_w & 0)) :
  emit_unknown_flag(m, a1);

effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, pipe2, dup2, fork, execve, wait4, exit_group, proc, clock_gettime)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(16777216) in
  m <= 0 ? sys_exit(1) :
  (let _sk = sha_init_k(o_sk(m)) in
   let ir = init_runtime_paths(m + (_sk & 0)) in
   ir != 0 ? sys_exit(1) :
   (let argc = cli_argc() in
    argc < 2 ?
      (let t = o_lit(m) in
       sys_exit(exec_delegate(m, argc, t + 2048 + (lit_rel_core(t + 2048) & 0), t + 2560 + (lit_def_core(t + 2560) & 0)))) :
    sys_exit(dispatch_main(m, argc, cli_argv_ptr(1)))));
