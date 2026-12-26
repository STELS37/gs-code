// Pure-GS Unit 6 (FULL PARITY): gs_driver_compile_main.gs
// Implements: --compile (with inline RV/effect passes), --det-compile,
// --doctor, --fixed-point, --version/-V, --help/-h, unknown flag,
// and delegation to Units 1/2/5. Zero libc, DET=true, ZERO new .c files.
// Literal tables: --dep selfhost-pure-gs/src-clusters/driver-compile-main/gs_driver_compile_lits_{a,b,c}.gs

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

// ---- Literals (split into gs_driver_compile_lits_{a,b,c}.gs; pass via --dep) ----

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
