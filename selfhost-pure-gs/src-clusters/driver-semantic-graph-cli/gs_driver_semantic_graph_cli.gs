// Pure-GS Unit 5: gs_driver_semantic_graph_cli.gs
// Ports runtime/gs_driver_p3.c:3531-3987 (Unified Semantic Symbol Graph Agent Loop
// & Cached Zero-Libc Build/Run/Test: query/patch/dedup/build/run/test).
// Zero libc, deterministic ELF64, ZERO new .c files.

// ---- Arena accessors (8 MiB via sys_mmap_rw) ----
fn o_stat(m:int) -> int = m + 0;
fn o_ts(m:int) -> int = m + 160;
fn o_wst(m:int) -> int = m + 192;
fn o_dig(m:int) -> int = m + 224;
fn o_dig2(m:int) -> int = m + 288;
fn o_key16(m:int) -> int = m + 352;
fn o_sregs(m:int) -> int = m + 416;
fn o_argv(m:int) -> int = m + 4096;
fn o_root(m:int) -> int = m + 6144;
fn o_self(m:int) -> int = m + 7168;
fn o_qbin(m:int) -> int = m + 8192;
fn o_dbin(m:int) -> int = m + 9216;
fn o_pbin(m:int) -> int = m + 10240;
fn o_drv(m:int) -> int = m + 11264;
fn o_idx(m:int) -> int = m + 12288;
fn o_cpath(m:int) -> int = m + 13312;
fn o_tpath(m:int) -> int = m + 14336;
fn o_tout(m:int) -> int = m + 15360;
fn o_sk(m:int) -> int = m + 16384;
fn o_sh(m:int) -> int = m + 16640;
fn o_sw(m:int) -> int = m + 16672;
fn o_sb(m:int) -> int = m + 16928;
fn o_kbuf(m:int) -> int = m + 32768;
fn o_out(m:int) -> int = m + 98304;
fn o_lit(m:int) -> int = m + 163840;
fn o_lit2(m:int) -> int = m + 229376;
fn o_fbuf(m:int) -> int = m + 294912;
fn max_file_bytes() -> int = 4194304;

// ---- Low-level byte/word helpers ----
effect(mmap)
fn rd_u16_le(b:int, o:int) -> int =
  buf_byte(b, o) + (buf_byte(b, o + 1) * 256);

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) +
  (buf_byte(b, o + 1) * 256) +
  (buf_byte(b, o + 2) * 65536) +
  (buf_byte(b, o + 3) * 16777216);

effect(mmap)
fn rd_u32_be(b:int, o:int) -> int =
  (buf_byte(b, o) * 16777216) +
  (buf_byte(b, o + 1) * 65536) +
  (buf_byte(b, o + 2) * 256) +
  buf_byte(b, o + 3);

effect(mmap)
fn wr_u32_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn wr_u32_be(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, (v >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, v & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int =
  rd_u32_le(b, o) + (rd_u32_le(b, o + 4) * 4294967296);

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = wr_u32_le(b, o, v & 4294967295) in
  let _1 = wr_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
fn zero_step(i:int, _k:int, b:int, n:int) -> int =
  i >= n ? i :
  (let _s = buf_set_byte(b, i, 0) in i + 1 + (_s & 0));

effect(mmap)
fn zero_mem(b:int, n:int) -> int =
  n <= 0 ? 0 : iterate(zero_step, n, 0, b, n);

effect(mmap)
fn copy_step(i:int, _k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i :
  (let _s = buf_set_byte(dst, i, buf_byte(src, i)) in i + 1 + (_s & 0));

effect(mmap)
fn copy_mem(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(copy_step, n, 0, dst, src, n);

// ---- C-string helpers ----
effect(mmap)
fn cstr_len_step(st:int, _k:int, s:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  let i = st & 4294967295 in
  buf_byte(s, i) == 0 ? (i | (1 << 32)) : (i + 1);

effect(mmap)
fn cstr_len(s:int) -> int =
  s == 0 ? 0 : (iterate(cstr_len_step, 4096, 0, s) & 4294967295);

effect(mmap)
fn cstr_eq_step(st:int, _k:int, a:int, b:int) -> int =
  // st: i (0..31) | state (32..33: 0=cont, 1=eq, 2=neq)
  let s = (st >> 32) & 3 in
  s != 0 ? st :
  let i = st & 4294967295 in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (i | (2 << 32)) :
  ca == 0 ? (i | (1 << 32)) :
  (i + 1);

effect(mmap)
fn cstr_eq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  ((iterate(cstr_eq_step, 4096, 0, a, b) >> 32) & 3) == 1 ? 1 : 0;

effect(mmap)
fn cstr_copy_step(st:int, _k:int, dst:int, src:int, cap:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  let i = st & 4294967295 in
  (i + 1) >= cap ? (let _z = buf_set_byte(dst, i, 0) in (i | (1 << 32)) + (_z & 0)) :
  let c = buf_byte(src, i) in
  c == 0 ? (let _z = buf_set_byte(dst, i, 0) in (i | (1 << 32)) + (_z & 0)) :
  (let _s = buf_set_byte(dst, i, c) in (i + 1) + (_s & 0));

effect(mmap)
fn cstr_copy(dst:int, cap:int, src:int) -> int =
  cap <= 0 ? 0 : (iterate(cstr_copy_step, cap, 0, dst, src, cap) & 4294967295);

effect(mmap)
fn buf_append_bytes(dst:int, pos:int, src:int, n:int) -> int =
  let _c = copy_mem(dst + pos, src, n) in
  pos + n + (_c & 0);

effect(mmap)
fn buf_append_cstr(dst:int, pos:int, src:int) -> int =
  let n = cstr_len(src) in
  buf_append_bytes(dst, pos, src, n);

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
  let st = iterate(write_all_step, 4096, 0, fd, ptr, len) in
  ((st >> 32) & 1) != 0 ? -1 : 0;

// ---- Path helpers ----
effect(mmap)
fn join_path(dst:int, cap:int, dir:int, rel:int) -> int =
  let dl = cstr_len(dir) in
  let rl = cstr_len(rel) in
  (dl == 0 || rl == 0 || (dl + rl + 2) >= cap) ?
    (let _z = buf_set_byte(dst, 0, 0) in 0 + (_z & 0)) :
  let p1 = buf_append_bytes(dst, 0, dir, dl) in
  let p2 = buf_byte(dir, dl - 1) == 47 ? p1 : buf_append_byte(dst, p1, 47) in
  let p3 = buf_append_bytes(dst, p2, rel, rl) in
  let _z = buf_set_byte(dst, p3, 0) in
  p3 + (_z & 0);

effect(mmap)
fn last_slash_step(st:int, _k:int, s:int) -> int =
  // st: i (0..15) | last+1 (16..31) | done (32)
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  let i = st & 65535 in
  let lp = (st >> 16) & 65535 in
  let c = buf_byte(s, i) in
  c == 0 ? (i | (lp << 16) | (1 << 32)) :
  let nlp = c == 47 ? (i + 1) : lp in
  (i + 1) | (nlp << 16);

effect(mmap)
fn dirname_inplace(s:int) -> int =
  let st = iterate(last_slash_step, 1024, 0, s) in
  let lp = (st >> 16) & 65535 in
  lp == 0 ? (let _z = buf_set_byte(s, 0, 0) in 0 + (_z & 0)) :
  lp == 1 ? (let _z = buf_set_byte(s, 1, 0) in 1 + (_z & 0)) :
  (let _z = buf_set_byte(s, lp - 1, 0) in (lp - 1) + (_z & 0));

// ---- Pure-GS SHA-256 ----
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
  0 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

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
fn sha_load_w_step(i:int, _k:int, w:int, blk:int) -> int =
  let _s = wr_u32_le(w, i * 4, rd_u32_be(blk, i * 4)) in
  i + 1 + (_s & 0);

effect(mmap)
fn sha_expand_w_step(i:int, _k:int, w:int) -> int =
  let w15 = rd_u32_le(w, (i - 15) * 4) in
  let w2 = rd_u32_le(w, (i - 2) * 4) in
  let w16 = rd_u32_le(w, (i - 16) * 4) in
  let w7 = rd_u32_le(w, (i - 7) * 4) in
  let s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let val = (w16 + s0 + w7 + s1) & 4294967295 in
  let _s = wr_u32_le(w, i * 4, val) in
  i + 1 + (_s & 0);

effect(mmap)
fn sha_round_step(i:int, _k:int, ktab:int, w:int, rg:int) -> int =
  let a = rd_u32_le(rg, 0) in
  let b = rd_u32_le(rg, 4) in
  let c = rd_u32_le(rg, 8) in
  let d = rd_u32_le(rg, 12) in
  let e = rd_u32_le(rg, 16) in
  let f = rd_u32_le(rg, 20) in
  let g = rd_u32_le(rg, 24) in
  let h = rd_u32_le(rg, 28) in
  let S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + rd_u32_le(ktab, i * 4) + rd_u32_le(w, i * 4)) & 4294967295 in
  let S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) & 4294967295 in
  let maj = ((a & b) ^ (a & c) ^ (b & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let _0 = wr_u32_le(rg, 0, (t1 + t2) & 4294967295) in
  let _1 = wr_u32_le(rg, 4, a) in
  let _2 = wr_u32_le(rg, 8, b) in
  let _3 = wr_u32_le(rg, 12, c) in
  let _4 = wr_u32_le(rg, 16, (d + t1) & 4294967295) in
  let _5 = wr_u32_le(rg, 20, e) in
  let _6 = wr_u32_le(rg, 24, f) in
  let _7 = wr_u32_le(rg, 28, g) in
  i + 1 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn sha_add_h_step(i:int, _k:int, hs:int, rg:int) -> int =
  let _s = wr_u32_le(hs, i * 4, (rd_u32_le(hs, i * 4) + rd_u32_le(rg, i * 4)) & 4294967295) in
  i + 1 + (_s & 0);

effect(mmap)
fn sha_compress(m:int, blk:int) -> int =
  let hs = o_sh(m) in
  let rg = o_sregs(m) in
  let w = o_sw(m) in
  let _l = iterate(sha_load_w_step, 16, 0, w, blk) in
  let _e = iterate(sha_expand_w_step, 48, 16 + (_l & 0), w) in
  let _c = copy_mem(rg, hs, 32 + (_e & 0)) in
  let _r = iterate(sha_round_step, 64, 0 + (_c & 0), o_sk(m), w, rg) in
  let _a = iterate(sha_add_h_step, 8, 0 + (_r & 0), hs, rg) in
  0 + (_a & 0);

effect(mmap)
fn sha_blocks_step(off:int, _k:int, m:int, data:int, len:int) -> int =
  (off + 64) > len ? off :
  (let _c = sha_compress(m, data + off) in off + 64 + (_c & 0));

effect(mmap)
fn sha_store_step(i:int, _k:int, hs:int, out:int) -> int =
  let _w = wr_u32_be(out, i * 4, rd_u32_le(hs, i * 4)) in
  i + 1 + (_w & 0);

effect(mmap)
fn gs_sha256(m:int, data:int, len:int, out:int) -> int =
  let _h = sha_init_h(o_sh(m)) in
  let nblk = len / 64 in
  let off = nblk > 0 ? iterate(sha_blocks_step, nblk, 0 + (_h & 0), m, data, len) : (0 + (_h & 0)) in
  let rem = len - off in
  let blk = o_sb(m) in
  let _z0 = zero_mem(blk, 64) in
  let _cp = copy_mem(blk + (_z0 & 0), data + off, rem) in
  let _80 = buf_set_byte(blk, rem, 128 + (_cp & 0)) in
  let _c1 = rem >= 56 ?
    (let _x = sha_compress(m, blk + (_80 & 0)) in zero_mem(blk + (_x & 0), 64)) :
    (0 + (_80 & 0)) in
  let bits = len * 8 in
  let _l0 = wr_u32_be(blk + (_c1 & 0), 56, (bits >> 32) & 4294967295) in
  let _l1 = wr_u32_be(blk + (_l0 & 0), 60, bits & 4294967295) in
  let _cf = sha_compress(m, blk + (_l1 & 0)) in
  let _sd = iterate(sha_store_step, 8, 0 + (_cf & 0), o_sh(m), out) in
  0 + (_sd & 0);

effect(mmap)
fn hex_step(i:int, _k:int, src:int, dst:int, ht:int) -> int =
  let b = buf_byte(src, i) in
  let _1 = buf_set_byte(dst, i * 2, buf_byte(ht, (b >> 4) & 15)) in
  let _2 = buf_set_byte(dst, (i * 2) + 1, buf_byte(ht, b & 15)) in
  i + 1 + ((_1 + _2) & 0);

effect(mmap)
fn hex_encode(m:int, src:int, n:int, dst:int) -> int =
  let ht = o_lit2(m) in
  let _t = lit_hex(ht) in
  let _h = n > 0 ? iterate(hex_step, n, 0 + (_t & 0), src, dst, ht) : (0 + (_t & 0)) in
  let _z = buf_set_byte(dst, n * 2, 0 + (_h & 0)) in
  (n * 2) + (_z & 0);

// ---- Literals ----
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
fn lit_flag_out(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_flag_compile(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 109) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_strict(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  8 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_flag_index(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 110)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 120) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_arg_gspatch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 103) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 45) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  8 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_proc_self_exe(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 112) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 111)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 47) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 102) + buf_set_byte(b, 10, 47) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 120) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_qbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 81)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 85) + buf_set_byte(b, 5, 69) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 89)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 78)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 68) + buf_set_byte(b, 6, 85) + buf_set_byte(b, 7, 80)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 78)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 80)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 65) + buf_set_byte(b, 5, 84) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 78)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_drvbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 68)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 86) + buf_set_byte(b, 7, 69)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 66) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 78) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_env_repo(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 82)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 80) + buf_set_byte(b, 6, 79) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 79) + buf_set_byte(b, 11, 84)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_rel_qbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 47) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 121) + buf_set_byte(b, 25, 109) + buf_set_byte(b, 26, 98) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 108) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 116)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 111) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 47)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 95) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 121) + buf_set_byte(b, 41, 109) + buf_set_byte(b, 42, 98) + buf_set_byte(b, 43, 111)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 95) + buf_set_byte(b, 46, 113) + buf_set_byte(b, 47, 117)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 101) + buf_set_byte(b, 49, 114) + buf_set_byte(b, 50, 121) + buf_set_byte(b, 51, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 99) + buf_set_byte(b, 53, 111) + buf_set_byte(b, 54, 114) + buf_set_byte(b, 55, 101)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 46) + buf_set_byte(b, 57, 101) + buf_set_byte(b, 58, 108) + buf_set_byte(b, 59, 102)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 0)) & 0 in
  60 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_rel_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 97) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 47) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 121) + buf_set_byte(b, 25, 109) + buf_set_byte(b, 26, 98) + buf_set_byte(b, 27, 111)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 108) + buf_set_byte(b, 29, 45) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 116)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 111) + buf_set_byte(b, 33, 114) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 47)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 95) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 121) + buf_set_byte(b, 41, 109) + buf_set_byte(b, 42, 98) + buf_set_byte(b, 43, 111)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 95) + buf_set_byte(b, 46, 112) + buf_set_byte(b, 47, 97)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 116) + buf_set_byte(b, 49, 99) + buf_set_byte(b, 50, 104) + buf_set_byte(b, 51, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 99) + buf_set_byte(b, 53, 111) + buf_set_byte(b, 54, 114) + buf_set_byte(b, 55, 101)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 46) + buf_set_byte(b, 57, 101) + buf_set_byte(b, 58, 108) + buf_set_byte(b, 59, 102)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 0)) & 0 in
  60 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_rel_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 47) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 45) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 47) + buf_set_byte(b, 19, 103)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 100) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 100) + buf_set_byte(b, 27, 101)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 117) + buf_set_byte(b, 30, 112) + buf_set_byte(b, 31, 46)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 102) + buf_set_byte(b, 35, 0)) & 0 in
  35 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_rel_drvbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 98) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 47) + buf_set_byte(b, 21, 103) + buf_set_byte(b, 22, 115) + buf_set_byte(b, 23, 95)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 100) + buf_set_byte(b, 25, 114) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 118)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 101) + buf_set_byte(b, 29, 114) + buf_set_byte(b, 30, 95) + buf_set_byte(b, 31, 112)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 51) + buf_set_byte(b, 33, 46) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 108)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 102) + buf_set_byte(b, 37, 0)) & 0 in
  37 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0);

effect(mmap)
fn lit_rel_idx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 101) + buf_set_byte(b, 1, 118) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 109) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 110) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 105) + buf_set_byte(b, 21, 99) + buf_set_byte(b, 22, 45) + buf_set_byte(b, 23, 105)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 110) + buf_set_byte(b, 25, 100) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 120)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 46) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 118)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 0)) & 0 in
  32 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0);

effect(mmap)
fn lit_cache_root(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_cache_sym(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cache_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_cache_run(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 103) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 45)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 47) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 109) + buf_set_byte(b, 13, 47) + buf_set_byte(b, 14, 46) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 110) + buf_set_byte(b, 18, 46) + buf_set_byte(b, 19, 101)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 108) + buf_set_byte(b, 21, 102) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_ext_elf(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_ext_tmp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 46) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 109) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  4 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_gs_err(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 124) + buf_set_byte(b, 7, 0)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_gs_err_pos(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 58) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 58) + buf_set_byte(b, 3, 49)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 124) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_e_missing(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 0)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_h_missing(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 104) + buf_set_byte(b, 22, 0)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_e_qbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 81) + buf_set_byte(b, 3, 85)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 89) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 66) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 77) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 78) + buf_set_byte(b, 18, 71) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_qbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 113) + buf_set_byte(b, 17, 117) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 121) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 99) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_e_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 68) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 85) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 66) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 77) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 78) + buf_set_byte(b, 18, 71) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_dbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 116) + buf_set_byte(b, 11, 100)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 117) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 0)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_e_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 80) + buf_set_byte(b, 3, 65)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 84) + buf_set_byte(b, 5, 67) + buf_set_byte(b, 6, 72) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 66) + buf_set_byte(b, 9, 73) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 77) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 83) + buf_set_byte(b, 15, 83)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 78) + buf_set_byte(b, 18, 71) + buf_set_byte(b, 19, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_pbin(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 105) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 103) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 115) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 109)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 98) + buf_set_byte(b, 13, 111) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 95)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 112) + buf_set_byte(b, 17, 97) + buf_set_byte(b, 18, 116) + buf_set_byte(b, 19, 99)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 104) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 99) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_e_dedup_rej(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 68) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 68) + buf_set_byte(b, 5, 85) + buf_set_byte(b, 6, 80) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 82) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 74) + buf_set_byte(b, 11, 69)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 67) + buf_set_byte(b, 13, 84) + buf_set_byte(b, 14, 69) + buf_set_byte(b, 15, 68)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_h_dedup_rej(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 117) + buf_set_byte(b, 2, 110) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 103) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 100) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 97) + buf_set_byte(b, 14, 117) + buf_set_byte(b, 15, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 111) + buf_set_byte(b, 17, 102) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 120)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 0)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_u_query(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 113) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 101) + buf_set_byte(b, 27, 114)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 121) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 46)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 60) + buf_set_byte(b, 41, 115) + buf_set_byte(b, 42, 121) + buf_set_byte(b, 43, 109)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 98) + buf_set_byte(b, 45, 111) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 10) + buf_set_byte(b, 49, 0)) & 0 in
  49 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12) & 0);

effect(mmap)
fn lit_u_patch(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 112) + buf_set_byte(b, 25, 97) + buf_set_byte(b, 26, 116) + buf_set_byte(b, 27, 99)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 104) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 105) + buf_set_byte(b, 33, 108) + buf_set_byte(b, 34, 101) + buf_set_byte(b, 35, 46)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 103) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 62) + buf_set_byte(b, 39, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 60) + buf_set_byte(b, 41, 115) + buf_set_byte(b, 42, 121) + buf_set_byte(b, 43, 109)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 98) + buf_set_byte(b, 45, 111) + buf_set_byte(b, 46, 108) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 32) + buf_set_byte(b, 49, 60) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 120)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 112) + buf_set_byte(b, 53, 101) + buf_set_byte(b, 54, 99) + buf_set_byte(b, 55, 116)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 95) + buf_set_byte(b, 57, 115) + buf_set_byte(b, 58, 104) + buf_set_byte(b, 59, 97)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 50) + buf_set_byte(b, 61, 53) + buf_set_byte(b, 62, 54) + buf_set_byte(b, 63, 62)) & 0 in
  let _k16 = (buf_set_byte(b, 64, 32) + buf_set_byte(b, 65, 60) + buf_set_byte(b, 66, 114) + buf_set_byte(b, 67, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 68, 112) + buf_set_byte(b, 69, 108) + buf_set_byte(b, 70, 46) + buf_set_byte(b, 71, 103)) & 0 in
  let _k18 = (buf_set_byte(b, 72, 115) + buf_set_byte(b, 73, 62) + buf_set_byte(b, 74, 32) + buf_set_byte(b, 75, 91)) & 0 in
  let _k19 = (buf_set_byte(b, 76, 45) + buf_set_byte(b, 77, 45) + buf_set_byte(b, 78, 111) + buf_set_byte(b, 79, 117)) & 0 in
  let _k20 = (buf_set_byte(b, 80, 116) + buf_set_byte(b, 81, 32) + buf_set_byte(b, 82, 60) + buf_set_byte(b, 83, 111)) & 0 in
  let _k21 = (buf_set_byte(b, 84, 117) + buf_set_byte(b, 85, 116) + buf_set_byte(b, 86, 46) + buf_set_byte(b, 87, 101)) & 0 in
  let _k22 = (buf_set_byte(b, 88, 108) + buf_set_byte(b, 89, 102) + buf_set_byte(b, 90, 62) + buf_set_byte(b, 91, 93)) & 0 in
  let _k23 = (buf_set_byte(b, 92, 32) + buf_set_byte(b, 93, 91) + buf_set_byte(b, 94, 102) + buf_set_byte(b, 95, 108)) & 0 in
  let _k24 = (buf_set_byte(b, 96, 97) + buf_set_byte(b, 97, 103) + buf_set_byte(b, 98, 115) + buf_set_byte(b, 99, 46)) & 0 in
  let _k25 = (buf_set_byte(b, 100, 46) + buf_set_byte(b, 101, 46) + buf_set_byte(b, 102, 93) + buf_set_byte(b, 103, 10)) & 0 in
  let _k26 = (buf_set_byte(b, 104, 0)) & 0 in
  104 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26) & 0);

effect(mmap)
fn lit_u_build(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 98) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 105) + buf_set_byte(b, 27, 108)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 100) + buf_set_byte(b, 29, 32) + buf_set_byte(b, 30, 60) + buf_set_byte(b, 31, 115)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 114) + buf_set_byte(b, 33, 99) + buf_set_byte(b, 34, 46) + buf_set_byte(b, 35, 103)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 115) + buf_set_byte(b, 37, 62) + buf_set_byte(b, 38, 32) + buf_set_byte(b, 39, 60)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 117) + buf_set_byte(b, 42, 116) + buf_set_byte(b, 43, 46)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 101) + buf_set_byte(b, 45, 108) + buf_set_byte(b, 46, 102) + buf_set_byte(b, 47, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 32) + buf_set_byte(b, 49, 91) + buf_set_byte(b, 50, 102) + buf_set_byte(b, 51, 108)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 97) + buf_set_byte(b, 53, 103) + buf_set_byte(b, 54, 115) + buf_set_byte(b, 55, 46)) & 0 in
  let _k14 = (buf_set_byte(b, 56, 46) + buf_set_byte(b, 57, 46) + buf_set_byte(b, 58, 93) + buf_set_byte(b, 59, 10)) & 0 in
  let _k15 = (buf_set_byte(b, 60, 0)) & 0 in
  60 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0);

effect(mmap)
fn lit_u_runtest(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 117) + buf_set_byte(b, 26, 110) + buf_set_byte(b, 27, 124)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 116) + buf_set_byte(b, 29, 101) + buf_set_byte(b, 30, 115) + buf_set_byte(b, 31, 116)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 32) + buf_set_byte(b, 33, 60) + buf_set_byte(b, 34, 115) + buf_set_byte(b, 35, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 99) + buf_set_byte(b, 37, 46) + buf_set_byte(b, 38, 103) + buf_set_byte(b, 39, 115)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 62) + buf_set_byte(b, 41, 32) + buf_set_byte(b, 42, 91) + buf_set_byte(b, 43, 102)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 108) + buf_set_byte(b, 45, 97) + buf_set_byte(b, 46, 103) + buf_set_byte(b, 47, 115)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 46) + buf_set_byte(b, 49, 46) + buf_set_byte(b, 50, 46) + buf_set_byte(b, 51, 93)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 10) + buf_set_byte(b, 53, 0)) & 0 in
  53 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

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
fn lit_help_c0(b:int) -> int =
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
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c1(b:int) -> int =
  let _k0 = (buf_set_byte(b, 120, 95) + buf_set_byte(b, 121, 112) + buf_set_byte(b, 122, 51) + buf_set_byte(b, 123, 46)) & 0 in
  let _k1 = (buf_set_byte(b, 124, 101) + buf_set_byte(b, 125, 108) + buf_set_byte(b, 126, 102) + buf_set_byte(b, 127, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 128, 45) + buf_set_byte(b, 129, 45) + buf_set_byte(b, 130, 98) + buf_set_byte(b, 131, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 132, 111) + buf_set_byte(b, 133, 116) + buf_set_byte(b, 134, 115) + buf_set_byte(b, 135, 116)) & 0 in
  let _k4 = (buf_set_byte(b, 136, 114) + buf_set_byte(b, 137, 97) + buf_set_byte(b, 138, 112) + buf_set_byte(b, 139, 32)) & 0 in
  let _k5 = (buf_set_byte(b, 140, 91) + buf_set_byte(b, 141, 115) + buf_set_byte(b, 142, 101) + buf_set_byte(b, 143, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 144, 100) + buf_set_byte(b, 145, 95) + buf_set_byte(b, 146, 103) + buf_set_byte(b, 147, 101)) & 0 in
  let _k7 = (buf_set_byte(b, 148, 110) + buf_set_byte(b, 149, 95) + buf_set_byte(b, 150, 100) + buf_set_byte(b, 151, 105)) & 0 in
  let _k8 = (buf_set_byte(b, 152, 114) + buf_set_byte(b, 153, 93) + buf_set_byte(b, 154, 10) + buf_set_byte(b, 155, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 156, 32) + buf_set_byte(b, 157, 32) + buf_set_byte(b, 158, 32) + buf_set_byte(b, 159, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 160, 32) + buf_set_byte(b, 161, 32) + buf_set_byte(b, 162, 103) + buf_set_byte(b, 163, 115)) & 0 in
  let _k11 = (buf_set_byte(b, 164, 95) + buf_set_byte(b, 165, 100) + buf_set_byte(b, 166, 114) + buf_set_byte(b, 167, 105)) & 0 in
  let _k12 = (buf_set_byte(b, 168, 118) + buf_set_byte(b, 169, 101) + buf_set_byte(b, 170, 114) + buf_set_byte(b, 171, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 172, 112) + buf_set_byte(b, 173, 51) + buf_set_byte(b, 174, 46) + buf_set_byte(b, 175, 101)) & 0 in
  let _k14 = (buf_set_byte(b, 176, 108) + buf_set_byte(b, 177, 102) + buf_set_byte(b, 178, 32) + buf_set_byte(b, 179, 45)) & 0 in
  let _k15 = (buf_set_byte(b, 180, 45) + buf_set_byte(b, 181, 108) + buf_set_byte(b, 182, 105) + buf_set_byte(b, 183, 115)) & 0 in
  let _k16 = (buf_set_byte(b, 184, 116) + buf_set_byte(b, 185, 45) + buf_set_byte(b, 186, 100) + buf_set_byte(b, 187, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 188, 112) + buf_set_byte(b, 189, 115) + buf_set_byte(b, 190, 32) + buf_set_byte(b, 191, 60)) & 0 in
  let _k18 = (buf_set_byte(b, 192, 115) + buf_set_byte(b, 193, 114) + buf_set_byte(b, 194, 99) + buf_set_byte(b, 195, 46)) & 0 in
  let _k19 = (buf_set_byte(b, 196, 103) + buf_set_byte(b, 197, 115) + buf_set_byte(b, 198, 62) + buf_set_byte(b, 199, 10)) & 0 in
  let _k20 = (buf_set_byte(b, 200, 32) + buf_set_byte(b, 201, 32) + buf_set_byte(b, 202, 32) + buf_set_byte(b, 203, 32)) & 0 in
  let _k21 = (buf_set_byte(b, 204, 32) + buf_set_byte(b, 205, 32) + buf_set_byte(b, 206, 32) + buf_set_byte(b, 207, 103)) & 0 in
  let _k22 = (buf_set_byte(b, 208, 115) + buf_set_byte(b, 209, 95) + buf_set_byte(b, 210, 100) + buf_set_byte(b, 211, 114)) & 0 in
  let _k23 = (buf_set_byte(b, 212, 105) + buf_set_byte(b, 213, 118) + buf_set_byte(b, 214, 101) + buf_set_byte(b, 215, 114)) & 0 in
  let _k24 = (buf_set_byte(b, 216, 95) + buf_set_byte(b, 217, 112) + buf_set_byte(b, 218, 51) + buf_set_byte(b, 219, 46)) & 0 in
  let _k25 = (buf_set_byte(b, 220, 101) + buf_set_byte(b, 221, 108) + buf_set_byte(b, 222, 102) + buf_set_byte(b, 223, 32)) & 0 in
  let _k26 = (buf_set_byte(b, 224, 45) + buf_set_byte(b, 225, 45) + buf_set_byte(b, 226, 99) + buf_set_byte(b, 227, 111)) & 0 in
  let _k27 = (buf_set_byte(b, 228, 109) + buf_set_byte(b, 229, 112) + buf_set_byte(b, 230, 105) + buf_set_byte(b, 231, 108)) & 0 in
  let _k28 = (buf_set_byte(b, 232, 101) + buf_set_byte(b, 233, 32) + buf_set_byte(b, 234, 60) + buf_set_byte(b, 235, 115)) & 0 in
  let _k29 = (buf_set_byte(b, 236, 114) + buf_set_byte(b, 237, 99) + buf_set_byte(b, 238, 46) + buf_set_byte(b, 239, 103)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c2(b:int) -> int =
  let _k0 = (buf_set_byte(b, 240, 115) + buf_set_byte(b, 241, 62) + buf_set_byte(b, 242, 32) + buf_set_byte(b, 243, 60)) & 0 in
  let _k1 = (buf_set_byte(b, 244, 111) + buf_set_byte(b, 245, 117) + buf_set_byte(b, 246, 116) + buf_set_byte(b, 247, 46)) & 0 in
  let _k2 = (buf_set_byte(b, 248, 101) + buf_set_byte(b, 249, 108) + buf_set_byte(b, 250, 102) + buf_set_byte(b, 251, 62)) & 0 in
  let _k3 = (buf_set_byte(b, 252, 32) + buf_set_byte(b, 253, 91) + buf_set_byte(b, 254, 102) + buf_set_byte(b, 255, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 256, 97) + buf_set_byte(b, 257, 103) + buf_set_byte(b, 258, 115) + buf_set_byte(b, 259, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 260, 46) + buf_set_byte(b, 261, 46) + buf_set_byte(b, 262, 93) + buf_set_byte(b, 263, 10)) & 0 in
  let _k6 = (buf_set_byte(b, 264, 32) + buf_set_byte(b, 265, 32) + buf_set_byte(b, 266, 32) + buf_set_byte(b, 267, 32)) & 0 in
  let _k7 = (buf_set_byte(b, 268, 32) + buf_set_byte(b, 269, 32) + buf_set_byte(b, 270, 32) + buf_set_byte(b, 271, 103)) & 0 in
  let _k8 = (buf_set_byte(b, 272, 115) + buf_set_byte(b, 273, 95) + buf_set_byte(b, 274, 100) + buf_set_byte(b, 275, 114)) & 0 in
  let _k9 = (buf_set_byte(b, 276, 105) + buf_set_byte(b, 277, 118) + buf_set_byte(b, 278, 101) + buf_set_byte(b, 279, 114)) & 0 in
  let _k10 = (buf_set_byte(b, 280, 95) + buf_set_byte(b, 281, 112) + buf_set_byte(b, 282, 51) + buf_set_byte(b, 283, 46)) & 0 in
  let _k11 = (buf_set_byte(b, 284, 101) + buf_set_byte(b, 285, 108) + buf_set_byte(b, 286, 102) + buf_set_byte(b, 287, 32)) & 0 in
  let _k12 = (buf_set_byte(b, 288, 45) + buf_set_byte(b, 289, 45) + buf_set_byte(b, 290, 100) + buf_set_byte(b, 291, 101)) & 0 in
  let _k13 = (buf_set_byte(b, 292, 116) + buf_set_byte(b, 293, 45) + buf_set_byte(b, 294, 99) + buf_set_byte(b, 295, 111)) & 0 in
  let _k14 = (buf_set_byte(b, 296, 109) + buf_set_byte(b, 297, 112) + buf_set_byte(b, 298, 105) + buf_set_byte(b, 299, 108)) & 0 in
  let _k15 = (buf_set_byte(b, 300, 101) + buf_set_byte(b, 301, 32) + buf_set_byte(b, 302, 60) + buf_set_byte(b, 303, 115)) & 0 in
  let _k16 = (buf_set_byte(b, 304, 114) + buf_set_byte(b, 305, 99) + buf_set_byte(b, 306, 46) + buf_set_byte(b, 307, 103)) & 0 in
  let _k17 = (buf_set_byte(b, 308, 115) + buf_set_byte(b, 309, 62) + buf_set_byte(b, 310, 32) + buf_set_byte(b, 311, 60)) & 0 in
  let _k18 = (buf_set_byte(b, 312, 111) + buf_set_byte(b, 313, 117) + buf_set_byte(b, 314, 116) + buf_set_byte(b, 315, 46)) & 0 in
  let _k19 = (buf_set_byte(b, 316, 101) + buf_set_byte(b, 317, 108) + buf_set_byte(b, 318, 102) + buf_set_byte(b, 319, 62)) & 0 in
  let _k20 = (buf_set_byte(b, 320, 32) + buf_set_byte(b, 321, 91) + buf_set_byte(b, 322, 102) + buf_set_byte(b, 323, 108)) & 0 in
  let _k21 = (buf_set_byte(b, 324, 97) + buf_set_byte(b, 325, 103) + buf_set_byte(b, 326, 115) + buf_set_byte(b, 327, 46)) & 0 in
  let _k22 = (buf_set_byte(b, 328, 46) + buf_set_byte(b, 329, 46) + buf_set_byte(b, 330, 93) + buf_set_byte(b, 331, 10)) & 0 in
  let _k23 = (buf_set_byte(b, 332, 32) + buf_set_byte(b, 333, 32) + buf_set_byte(b, 334, 32) + buf_set_byte(b, 335, 32)) & 0 in
  let _k24 = (buf_set_byte(b, 336, 32) + buf_set_byte(b, 337, 32) + buf_set_byte(b, 338, 32) + buf_set_byte(b, 339, 103)) & 0 in
  let _k25 = (buf_set_byte(b, 340, 115) + buf_set_byte(b, 341, 95) + buf_set_byte(b, 342, 100) + buf_set_byte(b, 343, 114)) & 0 in
  let _k26 = (buf_set_byte(b, 344, 105) + buf_set_byte(b, 345, 118) + buf_set_byte(b, 346, 101) + buf_set_byte(b, 347, 114)) & 0 in
  let _k27 = (buf_set_byte(b, 348, 95) + buf_set_byte(b, 349, 112) + buf_set_byte(b, 350, 51) + buf_set_byte(b, 351, 46)) & 0 in
  let _k28 = (buf_set_byte(b, 352, 101) + buf_set_byte(b, 353, 108) + buf_set_byte(b, 354, 102) + buf_set_byte(b, 355, 32)) & 0 in
  let _k29 = (buf_set_byte(b, 356, 98) + buf_set_byte(b, 357, 117) + buf_set_byte(b, 358, 105) + buf_set_byte(b, 359, 108)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c3(b:int) -> int =
  let _k0 = (buf_set_byte(b, 360, 100) + buf_set_byte(b, 361, 32) + buf_set_byte(b, 362, 60) + buf_set_byte(b, 363, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 364, 114) + buf_set_byte(b, 365, 99) + buf_set_byte(b, 366, 46) + buf_set_byte(b, 367, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 368, 115) + buf_set_byte(b, 369, 62) + buf_set_byte(b, 370, 32) + buf_set_byte(b, 371, 60)) & 0 in
  let _k3 = (buf_set_byte(b, 372, 111) + buf_set_byte(b, 373, 117) + buf_set_byte(b, 374, 116) + buf_set_byte(b, 375, 46)) & 0 in
  let _k4 = (buf_set_byte(b, 376, 101) + buf_set_byte(b, 377, 108) + buf_set_byte(b, 378, 102) + buf_set_byte(b, 379, 62)) & 0 in
  let _k5 = (buf_set_byte(b, 380, 32) + buf_set_byte(b, 381, 91) + buf_set_byte(b, 382, 102) + buf_set_byte(b, 383, 108)) & 0 in
  let _k6 = (buf_set_byte(b, 384, 97) + buf_set_byte(b, 385, 103) + buf_set_byte(b, 386, 115) + buf_set_byte(b, 387, 46)) & 0 in
  let _k7 = (buf_set_byte(b, 388, 46) + buf_set_byte(b, 389, 46) + buf_set_byte(b, 390, 93) + buf_set_byte(b, 391, 10)) & 0 in
  let _k8 = (buf_set_byte(b, 392, 32) + buf_set_byte(b, 393, 32) + buf_set_byte(b, 394, 32) + buf_set_byte(b, 395, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 396, 32) + buf_set_byte(b, 397, 32) + buf_set_byte(b, 398, 32) + buf_set_byte(b, 399, 103)) & 0 in
  let _k10 = (buf_set_byte(b, 400, 115) + buf_set_byte(b, 401, 95) + buf_set_byte(b, 402, 100) + buf_set_byte(b, 403, 114)) & 0 in
  let _k11 = (buf_set_byte(b, 404, 105) + buf_set_byte(b, 405, 118) + buf_set_byte(b, 406, 101) + buf_set_byte(b, 407, 114)) & 0 in
  let _k12 = (buf_set_byte(b, 408, 95) + buf_set_byte(b, 409, 112) + buf_set_byte(b, 410, 51) + buf_set_byte(b, 411, 46)) & 0 in
  let _k13 = (buf_set_byte(b, 412, 101) + buf_set_byte(b, 413, 108) + buf_set_byte(b, 414, 102) + buf_set_byte(b, 415, 32)) & 0 in
  let _k14 = (buf_set_byte(b, 416, 114) + buf_set_byte(b, 417, 117) + buf_set_byte(b, 418, 110) + buf_set_byte(b, 419, 32)) & 0 in
  let _k15 = (buf_set_byte(b, 420, 60) + buf_set_byte(b, 421, 115) + buf_set_byte(b, 422, 114) + buf_set_byte(b, 423, 99)) & 0 in
  let _k16 = (buf_set_byte(b, 424, 46) + buf_set_byte(b, 425, 103) + buf_set_byte(b, 426, 115) + buf_set_byte(b, 427, 62)) & 0 in
  let _k17 = (buf_set_byte(b, 428, 32) + buf_set_byte(b, 429, 91) + buf_set_byte(b, 430, 102) + buf_set_byte(b, 431, 108)) & 0 in
  let _k18 = (buf_set_byte(b, 432, 97) + buf_set_byte(b, 433, 103) + buf_set_byte(b, 434, 115) + buf_set_byte(b, 435, 46)) & 0 in
  let _k19 = (buf_set_byte(b, 436, 46) + buf_set_byte(b, 437, 46) + buf_set_byte(b, 438, 93) + buf_set_byte(b, 439, 10)) & 0 in
  let _k20 = (buf_set_byte(b, 440, 32) + buf_set_byte(b, 441, 32) + buf_set_byte(b, 442, 32) + buf_set_byte(b, 443, 32)) & 0 in
  let _k21 = (buf_set_byte(b, 444, 32) + buf_set_byte(b, 445, 32) + buf_set_byte(b, 446, 32) + buf_set_byte(b, 447, 103)) & 0 in
  let _k22 = (buf_set_byte(b, 448, 115) + buf_set_byte(b, 449, 95) + buf_set_byte(b, 450, 100) + buf_set_byte(b, 451, 114)) & 0 in
  let _k23 = (buf_set_byte(b, 452, 105) + buf_set_byte(b, 453, 118) + buf_set_byte(b, 454, 101) + buf_set_byte(b, 455, 114)) & 0 in
  let _k24 = (buf_set_byte(b, 456, 95) + buf_set_byte(b, 457, 112) + buf_set_byte(b, 458, 51) + buf_set_byte(b, 459, 46)) & 0 in
  let _k25 = (buf_set_byte(b, 460, 101) + buf_set_byte(b, 461, 108) + buf_set_byte(b, 462, 102) + buf_set_byte(b, 463, 32)) & 0 in
  let _k26 = (buf_set_byte(b, 464, 116) + buf_set_byte(b, 465, 101) + buf_set_byte(b, 466, 115) + buf_set_byte(b, 467, 116)) & 0 in
  let _k27 = (buf_set_byte(b, 468, 32) + buf_set_byte(b, 469, 60) + buf_set_byte(b, 470, 115) + buf_set_byte(b, 471, 114)) & 0 in
  let _k28 = (buf_set_byte(b, 472, 99) + buf_set_byte(b, 473, 46) + buf_set_byte(b, 474, 103) + buf_set_byte(b, 475, 115)) & 0 in
  let _k29 = (buf_set_byte(b, 476, 62) + buf_set_byte(b, 477, 32) + buf_set_byte(b, 478, 91) + buf_set_byte(b, 479, 102)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c4(b:int) -> int =
  let _k0 = (buf_set_byte(b, 480, 108) + buf_set_byte(b, 481, 97) + buf_set_byte(b, 482, 103) + buf_set_byte(b, 483, 115)) & 0 in
  let _k1 = (buf_set_byte(b, 484, 46) + buf_set_byte(b, 485, 46) + buf_set_byte(b, 486, 46) + buf_set_byte(b, 487, 93)) & 0 in
  let _k2 = (buf_set_byte(b, 488, 10) + buf_set_byte(b, 489, 32) + buf_set_byte(b, 490, 32) + buf_set_byte(b, 491, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 492, 32) + buf_set_byte(b, 493, 32) + buf_set_byte(b, 494, 32) + buf_set_byte(b, 495, 32)) & 0 in
  let _k4 = (buf_set_byte(b, 496, 103) + buf_set_byte(b, 497, 115) + buf_set_byte(b, 498, 95) + buf_set_byte(b, 499, 100)) & 0 in
  let _k5 = (buf_set_byte(b, 500, 114) + buf_set_byte(b, 501, 105) + buf_set_byte(b, 502, 118) + buf_set_byte(b, 503, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 504, 114) + buf_set_byte(b, 505, 95) + buf_set_byte(b, 506, 112) + buf_set_byte(b, 507, 51)) & 0 in
  let _k7 = (buf_set_byte(b, 508, 46) + buf_set_byte(b, 509, 101) + buf_set_byte(b, 510, 108) + buf_set_byte(b, 511, 102)) & 0 in
  let _k8 = (buf_set_byte(b, 512, 32) + buf_set_byte(b, 513, 113) + buf_set_byte(b, 514, 117) + buf_set_byte(b, 515, 101)) & 0 in
  let _k9 = (buf_set_byte(b, 516, 114) + buf_set_byte(b, 517, 121) + buf_set_byte(b, 518, 32) + buf_set_byte(b, 519, 60)) & 0 in
  let _k10 = (buf_set_byte(b, 520, 102) + buf_set_byte(b, 521, 105) + buf_set_byte(b, 522, 108) + buf_set_byte(b, 523, 101)) & 0 in
  let _k11 = (buf_set_byte(b, 524, 46) + buf_set_byte(b, 525, 103) + buf_set_byte(b, 526, 115) + buf_set_byte(b, 527, 62)) & 0 in
  let _k12 = (buf_set_byte(b, 528, 32) + buf_set_byte(b, 529, 60) + buf_set_byte(b, 530, 115) + buf_set_byte(b, 531, 121)) & 0 in
  let _k13 = (buf_set_byte(b, 532, 109) + buf_set_byte(b, 533, 98) + buf_set_byte(b, 534, 111) + buf_set_byte(b, 535, 108)) & 0 in
  let _k14 = (buf_set_byte(b, 536, 62) + buf_set_byte(b, 537, 10) + buf_set_byte(b, 538, 32) + buf_set_byte(b, 539, 32)) & 0 in
  let _k15 = (buf_set_byte(b, 540, 32) + buf_set_byte(b, 541, 32) + buf_set_byte(b, 542, 32) + buf_set_byte(b, 543, 32)) & 0 in
  let _k16 = (buf_set_byte(b, 544, 32) + buf_set_byte(b, 545, 103) + buf_set_byte(b, 546, 115) + buf_set_byte(b, 547, 95)) & 0 in
  let _k17 = (buf_set_byte(b, 548, 100) + buf_set_byte(b, 549, 114) + buf_set_byte(b, 550, 105) + buf_set_byte(b, 551, 118)) & 0 in
  let _k18 = (buf_set_byte(b, 552, 101) + buf_set_byte(b, 553, 114) + buf_set_byte(b, 554, 95) + buf_set_byte(b, 555, 112)) & 0 in
  let _k19 = (buf_set_byte(b, 556, 51) + buf_set_byte(b, 557, 46) + buf_set_byte(b, 558, 101) + buf_set_byte(b, 559, 108)) & 0 in
  let _k20 = (buf_set_byte(b, 560, 102) + buf_set_byte(b, 561, 32) + buf_set_byte(b, 562, 112) + buf_set_byte(b, 563, 97)) & 0 in
  let _k21 = (buf_set_byte(b, 564, 116) + buf_set_byte(b, 565, 99) + buf_set_byte(b, 566, 104) + buf_set_byte(b, 567, 32)) & 0 in
  let _k22 = (buf_set_byte(b, 568, 60) + buf_set_byte(b, 569, 102) + buf_set_byte(b, 570, 105) + buf_set_byte(b, 571, 108)) & 0 in
  let _k23 = (buf_set_byte(b, 572, 101) + buf_set_byte(b, 573, 46) + buf_set_byte(b, 574, 103) + buf_set_byte(b, 575, 115)) & 0 in
  let _k24 = (buf_set_byte(b, 576, 62) + buf_set_byte(b, 577, 32) + buf_set_byte(b, 578, 60) + buf_set_byte(b, 579, 115)) & 0 in
  let _k25 = (buf_set_byte(b, 580, 121) + buf_set_byte(b, 581, 109) + buf_set_byte(b, 582, 98) + buf_set_byte(b, 583, 111)) & 0 in
  let _k26 = (buf_set_byte(b, 584, 108) + buf_set_byte(b, 585, 62) + buf_set_byte(b, 586, 32) + buf_set_byte(b, 587, 60)) & 0 in
  let _k27 = (buf_set_byte(b, 588, 101) + buf_set_byte(b, 589, 120) + buf_set_byte(b, 590, 112) + buf_set_byte(b, 591, 101)) & 0 in
  let _k28 = (buf_set_byte(b, 592, 99) + buf_set_byte(b, 593, 116) + buf_set_byte(b, 594, 95) + buf_set_byte(b, 595, 115)) & 0 in
  let _k29 = (buf_set_byte(b, 596, 104) + buf_set_byte(b, 597, 97) + buf_set_byte(b, 598, 50) + buf_set_byte(b, 599, 53)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c5(b:int) -> int =
  let _k0 = (buf_set_byte(b, 600, 54) + buf_set_byte(b, 601, 62) + buf_set_byte(b, 602, 32) + buf_set_byte(b, 603, 60)) & 0 in
  let _k1 = (buf_set_byte(b, 604, 114) + buf_set_byte(b, 605, 101) + buf_set_byte(b, 606, 112) + buf_set_byte(b, 607, 108)) & 0 in
  let _k2 = (buf_set_byte(b, 608, 46) + buf_set_byte(b, 609, 103) + buf_set_byte(b, 610, 115) + buf_set_byte(b, 611, 62)) & 0 in
  let _k3 = (buf_set_byte(b, 612, 32) + buf_set_byte(b, 613, 91) + buf_set_byte(b, 614, 45) + buf_set_byte(b, 615, 45)) & 0 in
  let _k4 = (buf_set_byte(b, 616, 111) + buf_set_byte(b, 617, 117) + buf_set_byte(b, 618, 116) + buf_set_byte(b, 619, 32)) & 0 in
  let _k5 = (buf_set_byte(b, 620, 60) + buf_set_byte(b, 621, 111) + buf_set_byte(b, 622, 117) + buf_set_byte(b, 623, 116)) & 0 in
  let _k6 = (buf_set_byte(b, 624, 46) + buf_set_byte(b, 625, 101) + buf_set_byte(b, 626, 108) + buf_set_byte(b, 627, 102)) & 0 in
  let _k7 = (buf_set_byte(b, 628, 62) + buf_set_byte(b, 629, 93) + buf_set_byte(b, 630, 32) + buf_set_byte(b, 631, 91)) & 0 in
  let _k8 = (buf_set_byte(b, 632, 102) + buf_set_byte(b, 633, 108) + buf_set_byte(b, 634, 97) + buf_set_byte(b, 635, 103)) & 0 in
  let _k9 = (buf_set_byte(b, 636, 115) + buf_set_byte(b, 637, 46) + buf_set_byte(b, 638, 46) + buf_set_byte(b, 639, 46)) & 0 in
  let _k10 = (buf_set_byte(b, 640, 93) + buf_set_byte(b, 641, 10) + buf_set_byte(b, 642, 32) + buf_set_byte(b, 643, 32)) & 0 in
  let _k11 = (buf_set_byte(b, 644, 32) + buf_set_byte(b, 645, 32) + buf_set_byte(b, 646, 32) + buf_set_byte(b, 647, 32)) & 0 in
  let _k12 = (buf_set_byte(b, 648, 32) + buf_set_byte(b, 649, 103) + buf_set_byte(b, 650, 115) + buf_set_byte(b, 651, 95)) & 0 in
  let _k13 = (buf_set_byte(b, 652, 100) + buf_set_byte(b, 653, 114) + buf_set_byte(b, 654, 105) + buf_set_byte(b, 655, 118)) & 0 in
  let _k14 = (buf_set_byte(b, 656, 101) + buf_set_byte(b, 657, 114) + buf_set_byte(b, 658, 95) + buf_set_byte(b, 659, 112)) & 0 in
  let _k15 = (buf_set_byte(b, 660, 51) + buf_set_byte(b, 661, 46) + buf_set_byte(b, 662, 101) + buf_set_byte(b, 663, 108)) & 0 in
  let _k16 = (buf_set_byte(b, 664, 102) + buf_set_byte(b, 665, 32) + buf_set_byte(b, 666, 100) + buf_set_byte(b, 667, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 668, 100) + buf_set_byte(b, 669, 117) + buf_set_byte(b, 670, 112) + buf_set_byte(b, 671, 32)) & 0 in
  let _k18 = (buf_set_byte(b, 672, 91) + buf_set_byte(b, 673, 97) + buf_set_byte(b, 674, 114) + buf_set_byte(b, 675, 103)) & 0 in
  let _k19 = (buf_set_byte(b, 676, 115) + buf_set_byte(b, 677, 46) + buf_set_byte(b, 678, 46) + buf_set_byte(b, 679, 46)) & 0 in
  let _k20 = (buf_set_byte(b, 680, 93) + buf_set_byte(b, 681, 10) + buf_set_byte(b, 682, 32) + buf_set_byte(b, 683, 32)) & 0 in
  let _k21 = (buf_set_byte(b, 684, 32) + buf_set_byte(b, 685, 32) + buf_set_byte(b, 686, 32) + buf_set_byte(b, 687, 32)) & 0 in
  let _k22 = (buf_set_byte(b, 688, 32) + buf_set_byte(b, 689, 103) + buf_set_byte(b, 690, 115) + buf_set_byte(b, 691, 95)) & 0 in
  let _k23 = (buf_set_byte(b, 692, 100) + buf_set_byte(b, 693, 114) + buf_set_byte(b, 694, 105) + buf_set_byte(b, 695, 118)) & 0 in
  let _k24 = (buf_set_byte(b, 696, 101) + buf_set_byte(b, 697, 114) + buf_set_byte(b, 698, 95) + buf_set_byte(b, 699, 112)) & 0 in
  let _k25 = (buf_set_byte(b, 700, 51) + buf_set_byte(b, 701, 46) + buf_set_byte(b, 702, 101) + buf_set_byte(b, 703, 108)) & 0 in
  let _k26 = (buf_set_byte(b, 704, 102) + buf_set_byte(b, 705, 32) + buf_set_byte(b, 706, 45) + buf_set_byte(b, 707, 45)) & 0 in
  let _k27 = (buf_set_byte(b, 708, 115) + buf_set_byte(b, 709, 104) + buf_set_byte(b, 710, 97) + buf_set_byte(b, 711, 50)) & 0 in
  let _k28 = (buf_set_byte(b, 712, 53) + buf_set_byte(b, 713, 54) + buf_set_byte(b, 714, 32) + buf_set_byte(b, 715, 60)) & 0 in
  let _k29 = (buf_set_byte(b, 716, 102) + buf_set_byte(b, 717, 105) + buf_set_byte(b, 718, 108) + buf_set_byte(b, 719, 101)) & 0 in
  120 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29) & 0);

effect(mmap)
fn lit_help_c6(b:int) -> int =
  let _k0 = (buf_set_byte(b, 720, 62) + buf_set_byte(b, 721, 10) + buf_set_byte(b, 722, 32) + buf_set_byte(b, 723, 32)) & 0 in
  let _k1 = (buf_set_byte(b, 724, 32) + buf_set_byte(b, 725, 32) + buf_set_byte(b, 726, 32) + buf_set_byte(b, 727, 32)) & 0 in
  let _k2 = (buf_set_byte(b, 728, 32) + buf_set_byte(b, 729, 103) + buf_set_byte(b, 730, 115) + buf_set_byte(b, 731, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 732, 100) + buf_set_byte(b, 733, 114) + buf_set_byte(b, 734, 105) + buf_set_byte(b, 735, 118)) & 0 in
  let _k4 = (buf_set_byte(b, 736, 101) + buf_set_byte(b, 737, 114) + buf_set_byte(b, 738, 95) + buf_set_byte(b, 739, 112)) & 0 in
  let _k5 = (buf_set_byte(b, 740, 51) + buf_set_byte(b, 741, 46) + buf_set_byte(b, 742, 101) + buf_set_byte(b, 743, 108)) & 0 in
  let _k6 = (buf_set_byte(b, 744, 102) + buf_set_byte(b, 745, 32) + buf_set_byte(b, 746, 45) + buf_set_byte(b, 747, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 748, 99) + buf_set_byte(b, 749, 104) + buf_set_byte(b, 750, 101) + buf_set_byte(b, 751, 99)) & 0 in
  let _k8 = (buf_set_byte(b, 752, 107) + buf_set_byte(b, 753, 45) + buf_set_byte(b, 754, 101) + buf_set_byte(b, 755, 108)) & 0 in
  let _k9 = (buf_set_byte(b, 756, 102) + buf_set_byte(b, 757, 54) + buf_set_byte(b, 758, 52) + buf_set_byte(b, 759, 32)) & 0 in
  let _k10 = (buf_set_byte(b, 760, 60) + buf_set_byte(b, 761, 102) + buf_set_byte(b, 762, 105) + buf_set_byte(b, 763, 108)) & 0 in
  let _k11 = (buf_set_byte(b, 764, 101) + buf_set_byte(b, 765, 62) + buf_set_byte(b, 766, 10) + buf_set_byte(b, 767, 32)) & 0 in
  let _k12 = (buf_set_byte(b, 768, 32) + buf_set_byte(b, 769, 32) + buf_set_byte(b, 770, 32) + buf_set_byte(b, 771, 32)) & 0 in
  let _k13 = (buf_set_byte(b, 772, 32) + buf_set_byte(b, 773, 32) + buf_set_byte(b, 774, 103) + buf_set_byte(b, 775, 115)) & 0 in
  let _k14 = (buf_set_byte(b, 776, 95) + buf_set_byte(b, 777, 100) + buf_set_byte(b, 778, 114) + buf_set_byte(b, 779, 105)) & 0 in
  let _k15 = (buf_set_byte(b, 780, 118) + buf_set_byte(b, 781, 101) + buf_set_byte(b, 782, 114) + buf_set_byte(b, 783, 95)) & 0 in
  let _k16 = (buf_set_byte(b, 784, 112) + buf_set_byte(b, 785, 51) + buf_set_byte(b, 786, 46) + buf_set_byte(b, 787, 101)) & 0 in
  let _k17 = (buf_set_byte(b, 788, 108) + buf_set_byte(b, 789, 102) + buf_set_byte(b, 790, 32) + buf_set_byte(b, 791, 45)) & 0 in
  let _k18 = (buf_set_byte(b, 792, 45) + buf_set_byte(b, 793, 118) + buf_set_byte(b, 794, 101) + buf_set_byte(b, 795, 114)) & 0 in
  let _k19 = (buf_set_byte(b, 796, 115) + buf_set_byte(b, 797, 105) + buf_set_byte(b, 798, 111) + buf_set_byte(b, 799, 110)) & 0 in
  let _k20 = (buf_set_byte(b, 800, 10) + buf_set_byte(b, 801, 0)) & 0 in
  81 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _p0 = lit_help_c0(b) in
  let _p1 = lit_help_c1(b + (_p0 & 0)) in
  let _p2 = lit_help_c2(b + (_p1 & 0)) in
  let _p3 = lit_help_c3(b + (_p2 & 0)) in
  let _p4 = lit_help_c4(b + (_p3 & 0)) in
  let _p5 = lit_help_c5(b + (_p4 & 0)) in
  let _p6 = lit_help_c6(b + (_p5 & 0)) in
  801 + ((_p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6) & 0);

effect(mmap)
fn lit_hex(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 48) + buf_set_byte(b, 1, 49) + buf_set_byte(b, 2, 50) + buf_set_byte(b, 3, 51)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 52) + buf_set_byte(b, 5, 53) + buf_set_byte(b, 6, 54) + buf_set_byte(b, 7, 55)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 56) + buf_set_byte(b, 9, 57) + buf_set_byte(b, 10, 97) + buf_set_byte(b, 11, 98)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 99) + buf_set_byte(b, 13, 100) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 102)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_patch_ok(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 80)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 65) + buf_set_byte(b, 5, 84) + buf_set_byte(b, 6, 67) + buf_set_byte(b, 7, 72)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 76) + buf_set_byte(b, 10, 79) + buf_set_byte(b, 11, 79)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 80) + buf_set_byte(b, 13, 61) + buf_set_byte(b, 14, 80) + buf_set_byte(b, 15, 65)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 83) + buf_set_byte(b, 17, 83) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 121) + buf_set_byte(b, 21, 109) + buf_set_byte(b, 22, 98) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 108) + buf_set_byte(b, 25, 61) + buf_set_byte(b, 26, 0)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn lit_patch_dedup(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 100) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 100)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 117) + buf_set_byte(b, 5, 112) + buf_set_byte(b, 6, 61) + buf_set_byte(b, 7, 79)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 75) + buf_set_byte(b, 9, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_kv_key(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 107) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 61) + buf_set_byte(b, 5, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_kv_hit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 99) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 104)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 105) + buf_set_byte(b, 9, 116) + buf_set_byte(b, 10, 61) + buf_set_byte(b, 11, 0)) & 0 in
  11 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_kv_bms(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 98) + buf_set_byte(b, 2, 117) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 100) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 109)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 61) + buf_set_byte(b, 10, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_kv_tms(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 108) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 109)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 61) + buf_set_byte(b, 10, 0)) & 0 in
  10 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_build_hit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 66)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 85) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 76) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 61) + buf_set_byte(b, 9, 67) + buf_set_byte(b, 10, 65) + buf_set_byte(b, 11, 67)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 72) + buf_set_byte(b, 13, 69) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 72)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 73) + buf_set_byte(b, 17, 84) + buf_set_byte(b, 18, 32) + buf_set_byte(b, 19, 107)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 121) + buf_set_byte(b, 22, 61) + buf_set_byte(b, 23, 0)) & 0 in
  23 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_build_ok(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 66)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 85) + buf_set_byte(b, 5, 73) + buf_set_byte(b, 6, 76) + buf_set_byte(b, 7, 68)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 61) + buf_set_byte(b, 9, 79) + buf_set_byte(b, 10, 75) + buf_set_byte(b, 11, 32)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 107) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 121) + buf_set_byte(b, 15, 61)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_kv_deps(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 100) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 61) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

effect(mmap)
fn lit_kv_ems(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 115) + buf_set_byte(b, 6, 101) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 109) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 61)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_kv_zl(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 122) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 111) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 98) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 61) + buf_set_byte(b, 11, 49)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 10) + buf_set_byte(b, 13, 0)) & 0 in
  13 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_test_pass(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 84)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 84) + buf_set_byte(b, 7, 61)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 80) + buf_set_byte(b, 9, 65) + buf_set_byte(b, 10, 83) + buf_set_byte(b, 11, 83)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 121)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 61) + buf_set_byte(b, 17, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_test_fail(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 84)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 69) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 84) + buf_set_byte(b, 7, 61)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 70) + buf_set_byte(b, 9, 65) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 76)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 107) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 121)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 61) + buf_set_byte(b, 17, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_kv_exit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 120) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 61) + buf_set_byte(b, 6, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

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
  // st: i (0..31) | state (32..33: 0=cont, 1=match, 2=nomatch)
  let s = (st >> 32) & 3 in
  s != 0 ? st :
  let i = st & 4294967295 in
  let kc = buf_byte(key, i) in
  kc == 0 ? (buf_byte(entry, i) == 61 ? (i | (1 << 32)) : (i | (2 << 32))) :
  buf_byte(entry, i) != kc ? (i | (2 << 32)) :
  (i + 1);

effect(mmap)
fn env_find_step(st:int, _k:int, envp:int, key:int) -> int =
  // st: idx (0..31) | found (32) | done (33)
  let done = (st >> 33) & 1 in
  done != 0 ? st :
  let idx = st & 4294967295 in
  let ep = rd_u64_le(envp, idx * 8) in
  ep == 0 ? (idx | (1 << 33)) :
  let ks = iterate(key_eq_step, 256, 0, ep, key) in
  ((ks >> 32) & 3) == 1 ? (idx | (1 << 32) | (1 << 33)) :
  (idx + 1);

effect(mmap)
fn env_find(m:int, key:int) -> int =
  let envp = cli_envp() in
  envp == 0 ? 0 :
  let st = iterate(env_find_step, 512, 0, envp, key) in
  ((st >> 32) & 1) == 0 ? 0 :
  let idx = st & 4294967295 in
  let ep = rd_u64_le(envp, idx * 8) in
  ep + cstr_len(key) + 1;

// ---- Filesystem helpers ----
effect(mmap, fstat)
fn file_exists_nofollow(m:int, path:int) -> int =
  let st = o_stat(m) in
  sys_lstat(path, st) != 0 ? 0 :
  ((rd_u32_le(st, 24) & 61440) == 32768) ? 1 : 0;

effect(mmap, fstat)
fn file_is_exec(m:int, path:int) -> int =
  let st = o_stat(m) in
  sys_lstat(path, st) != 0 ? 0 :
  let mode = rd_u32_le(st, 24) in
  ((mode & 61440) == 32768 && (mode & 73) != 0) ? 1 : 0;

effect(read)
fn read_all_step(st:int, _k:int, fd:int, buf:int, cap:int) -> int =
  let done = (st >> 32) & 1 in
  done != 0 ? st :
  let pos = st & 4294967295 in
  pos >= cap ? (pos | (1 << 32)) :
  let n = sys_read(fd, buf + pos, cap - pos) in
  n <= 0 ? (pos | (1 << 32)) : (pos + n);

effect(openat, read, close)
fn read_file_raw(m:int, path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(-100, path, 655360, 0) in
  fd < 0 ? -1 :
  let st = iterate(read_all_step, 1024, 0, fd, buf, cap) in
  let sz = st & 4294967295 in
  let _c = sys_close(fd) in
  sz + (_c & 0);

effect(mmap, openat, read, write, close, rename, unlinkat, chmod)
fn copy_file_raw(m:int, src:int, dst:int) -> int =
  let fb = o_fbuf(m) in
  let sz = read_file_raw(m, src, fb, max_file_bytes()) in
  sz < 0 ? -1 :
  (let tp = o_tpath(m) in
   let ext = o_lit(m) in
   let _e = lit_ext_tmp(ext) in
   let _p0 = cstr_copy(tp, 1024, dst) in
   let _p1 = buf_append_cstr(tp, _p0 + (_e & 0), ext) in
   let _pz = buf_set_byte(tp, _p1, 0) in
   let _u = sys_unlinkat(-100, tp + (_pz & 0), 0) in
   let fd = sys_openat(-100, tp + (_u & 0), 655937, 493) in
   fd < 0 ? -1 :
   (let w = write_all(fd, fb, sz) in
    let _cl = sys_close(fd) in
    w < 0 ? (let _u2 = sys_unlinkat(-100, tp + (_cl & 0), 0) in -1 + (_u2 & 0)) :
    (let _ch = sys_chmod(tp + (_cl & 0), 493) in
     let rn = sys_rename(tp + (_ch & 0), dst) in
     rn < 0 ? (let _u3 = sys_unlinkat(-100, tp, 0) in -1 + (_u3 & 0)) : 0)));

// ---- ELF64 zero-libc verification ----
effect(mmap)
fn check_phdr_step(st:int, i:int, buf:int, sz:int, phoff:int, phent:int) -> int =
  st == 0 ? 0 :
  let off = phoff + (i * phent) in
  (off + 4) > sz ? 0 :
  let pt = rd_u32_le(buf, off) in
  (pt == 3 || pt == 2) ? 0 : 1;

effect(mmap)
fn verify_elf64_zero_libc(buf:int, sz:int) -> int =
  sz < 64 ? 0 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 0 :
  (buf_byte(buf, 4) != 2 || buf_byte(buf, 5) != 1) ? 0 :
  let et = rd_u16_le(buf, 16) in
  (et != 2 && et != 3) ? 0 :
  rd_u16_le(buf, 18) != 62 ? 0 :
  let phoff = rd_u64_le(buf, 32) in
  let phent = rd_u16_le(buf, 54) in
  let phnum = rd_u16_le(buf, 56) in
  (phent < 56 || phnum == 0) ? 0 :
  iterate(check_phdr_step, phnum, 1, buf, sz, phoff, phent);

// ---- Diagnostics ----
effect(mmap, write)
fn emit_gs_err(m:int, dep:int, code_ptr:int, path:int, hint_ptr:int) -> int =
  let ob = o_out(m) in
  let t = o_lit(m) in
  let _0 = lit_gs_err(t + (dep & 0)) in
  let p1 = buf_append_cstr(ob, 0, t + (_0 & 0)) in
  let p2 = buf_append_cstr(ob, p1, code_ptr) in
  let p3 = buf_append_byte(ob, p2, 124) in
  let p4 = buf_append_cstr(ob, p3, path) in
  let _1 = lit_gs_err_pos(t + (p4 & 0)) in
  let p5 = buf_append_cstr(ob, p4, t + (_1 & 0)) in
  let p6 = buf_append_cstr(ob, p5, hint_ptr) in
  let p7 = buf_append_byte(ob, p6, 10) in
  write_all(2, ob, p7);

effect(mmap, write)
fn emit_missing_file(m:int, path:int) -> int =
  let l1 = o_lit(m) + 1024 in
  let l2 = o_lit(m) + 2048 in
  let _c = lit_e_missing(l1) in
  let _h = lit_h_missing(l2 + (_c & 0)) in
  emit_gs_err(m, _h, l1, path, l2);

effect(mmap, write)
fn emit_bin_missing(m:int, kind:int, path:int) -> int =
  let l1 = o_lit(m) + 1024 in
  let l2 = o_lit(m) + 2048 in
  kind == 0 ? (let _c = lit_e_qbin(l1) in let _h = lit_h_qbin(l2 + (_c & 0)) in emit_gs_err(m, _h, l1, path, l2)) :
  kind == 1 ? (let _c = lit_e_dbin(l1) in let _h = lit_h_dbin(l2 + (_c & 0)) in emit_gs_err(m, _h, l1, path, l2)) :
  kind == 2 ? (let _c = lit_e_pbin(l1) in let _h = lit_h_pbin(l2 + (_c & 0)) in emit_gs_err(m, _h, l1, path, l2)) :
  (let _c = lit_e_dedup_rej(l1) in let _h = lit_h_dedup_rej(l2 + (_c & 0)) in emit_gs_err(m, _h, l1, path, l2));

// ---- Process execution ----
effect(mmap, wait4)
fn wait_step(done:int, _k:int, pid:int, wst:int) -> int =
  done != 0 ? done :
  (sys_wait4(pid, wst, 0, 0) < 0 ? 0 : 1);

effect(mmap, fork, execve, wait4, exit_group)
fn run_child_wait(m:int, path:int, av:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? -1 :
  pid == 0 ? (let _ex = sys_execve(path, av, cli_envp()) in sys_exit(127 + (_ex & 0))) :
  (let wst = o_wst(m) in
   let _z = wr_u32_le(wst, 0, 0) in
   let _w = iterate(wait_step, 1024, 0 + (_z & 0), pid, wst) in
   let ws = rd_u32_le(wst, 0 + (_w & 0)) in
   let sig = ws & 127 in
   sig != 0 ? (128 + sig) : ((ws >> 8) & 255));

// ---- Runtime root & sibling resolution ----
effect(mmap, fstat)
fn walk_root_step(found:int, _k:int, m:int, dir:int) -> int =
  found != 0 ? found :
  buf_byte(dir, 0) == 0 ? 0 :
  let rel = o_lit(m) + 4096 in
  let cand = o_tpath(m) in
  let _lr = lit_rel_drvbin(rel) in
  let _jp = join_path(cand, 1024, dir, rel + (_lr & 0)) in
  file_is_exec(m, cand + (_jp & 0)) == 1 ? 1 :
  (let _dn = dirname_inplace(dir) in 0 + (_dn & 0));

effect(mmap, fstat)
fn init_runtime_paths(m:int) -> int =
  let ek = o_lit(m) in
  let _le = lit_env_repo(ek) in
  let ov = env_find(m, ek + (_le & 0)) in
  (ov != 0 && buf_byte(ov, 0) != 0) ? cstr_copy(o_root(m), 1024, ov) :
  let pe = o_lit(m) + 4096 in
  let _lp = lit_proc_self_exe(pe) in
  let self = o_self(m) in
  let n = sys_readlinkat(-100, pe + (_lp & 0), self, 1023) in
  n <= 0 ? (let _z = buf_set_byte(o_root(m), 0, 0) in 0 + (_z & 0)) :
  (let _sz = buf_set_byte(self, n, 0) in
   let _cp = cstr_copy(o_root(m), 1024, self + (_sz & 0)) in
   let _dn = dirname_inplace(o_root(m) + (_cp & 0)) in
   let f = iterate(walk_root_step, 8, 0, m, o_root(m) + (_dn & 0)) in
   f == 0 ? (let _z = buf_set_byte(o_root(m), 0, 0) in 0 + (_z & 0)) : 1);

effect(mmap, fstat)
fn resolve_sibling_tool(m:int, out:int, env_key:int, rel:int) -> int =
  let ov = env_find(m, env_key) in
  (ov != 0 && buf_byte(ov, 0) != 0) ?
    (let _c = cstr_copy(out, 1024, ov) in
     file_is_exec(m, out + (_c & 0)) == 1 ? 0 : -1) :
  (let root = o_root(m) in
   let _j = buf_byte(root, 0) != 0 ? join_path(out, 1024, root, rel) : 0 in
   (_j > 0 && file_is_exec(m, out) == 1) ? 0 :
   (let _c2 = cstr_copy(out, 1024, rel) in
    file_is_exec(m, out + (_c2 & 0)) == 1 ? 0 : -1));

// ---- Cache key & cached build ----
effect(mmap)
fn append_flag_step(pos:int, i:int, kb:int, argc:int, flag_start:int) -> int =
  let idx = flag_start + i in
  idx >= argc ? pos :
  let p1 = buf_append_byte(kb, pos, 0) in
  buf_append_cstr(kb, p1, cli_argv_ptr(idx));

effect(mmap, openat, read, close)
fn compute_build_cache_key(m:int, src:int, argc:int, flag_start:int) -> int =
  let fb = o_fbuf(m) in
  let fsz = read_file_raw(m, src, fb, max_file_bytes()) in
  fsz < 0 ? -1 :
  let d = o_dig(m) in
  let _h1 = gs_sha256(m, fb, fsz, d) in
  let kb = o_kbuf(m) in
  let p1 = buf_append_cstr(kb, 0, src + (_h1 & 0)) in
  let p2 = buf_append_bytes(kb, p1, d, 32) in
  let nf = argc - flag_start in
  let p3 = nf > 0 ? iterate(append_flag_step, nf, p2, kb, argc, flag_start) : p2 in
  let d2 = o_dig2(m) in
  let _h2 = gs_sha256(m, kb, p3, d2) in
  let _hx = hex_encode(m, d2, 8, o_key16(m) + (_h2 & 0)) in
  0 + (_hx & 0);

effect(mmap)
fn build_cache_path(m:int, out:int) -> int =
  let l1 = o_lit(m) in
  let l2 = o_lit(m) + 512 in
  let _p = lit_cache_pfx(l1) in
  let _e = lit_ext_elf(l2 + (_p & 0)) in
  let p1 = buf_append_cstr(out, 0, l1 + (_e & 0)) in
  let p2 = buf_append_cstr(out, p1, o_key16(m)) in
  let p3 = buf_append_cstr(out, p2, l2) in
  let _z = buf_set_byte(out, p3, 0) in
  p3 + (_z & 0);

effect(mmap)
fn fill_argv_step(n:int, i:int, av:int, argc:int, start:int) -> int =
  let idx = start + i in
  (idx >= argc || n >= 39) ? n :
  (let _s = wr_u64_le(av, n * 8, cli_argv_ptr(idx)) in n + 1 + (_s & 0));

effect(mmap)
fn fill_compile_argv(av:int, argc:int, start:int, n0:int) -> int =
  let cnt = argc - start in
  let n = cnt > 0 ? iterate(fill_argv_step, cnt, n0, av, argc, start) : n0 in
  let _z = wr_u64_le(av, n * 8, 0) in
  n + (_z & 0);

effect(mmap, mkdirat)
fn ensure_cache_dirs(m:int) -> int =
  let l1 = o_lit(m) in
  let l2 = o_lit(m) + 512 in
  let _1 = lit_cache_root(l1) in
  let _2 = lit_cache_sym(l2 + (_1 & 0)) in
  let _m1 = sys_mkdirat(-100, l1 + (_2 & 0), 448) in
  let _m2 = sys_mkdirat(-100, l2 + (_m1 & 0), 448) in
  0 + (_m2 & 0);

effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, chmod, fork, execve, wait4, exit_group)
fn cached_build_to(m:int, src:int, out_elf:int, argc:int, flag_start:int) -> int =
  file_exists_nofollow(m, src) == 0 ? (let _e = emit_missing_file(m, src) in -1 + (_e & 0)) :
  compute_build_cache_key(m, src, argc, flag_start) != 0 ? -1 :
  (let _mk = ensure_cache_dirs(m) in
   let cp = o_cpath(m) in
   let _bp = build_cache_path(m, cp + (_mk & 0)) in
   let exists = file_exists_nofollow(m, cp + (_bp & 0)) in
   let hit = exists == 1 ?
     (let sz = read_file_raw(m, cp, o_fbuf(m), max_file_bytes()) in
      (sz > 0 && verify_elf64_zero_libc(o_fbuf(m), sz) == 1) ? 1 : 0) : 0 in
   hit == 1 ?
     (cstr_eq(cp, out_elf) == 1 ? 1 :
      copy_file_raw(m, cp, out_elf) == 0 ? 1 : -1) :
   (let ek = o_lit(m) in
    let rk = o_lit(m) + 512 in
    let _le = lit_env_drvbin(ek) in
    let _lr = lit_rel_drvbin(rk + (_le & 0)) in
    let drv = o_drv(m) in
    resolve_sibling_tool(m, drv, ek + (_lr & 0), rk) != 0 ? -1 :
    (let av = o_argv(m) in
     let cf = o_lit(m) + 1024 in
     let _lc = lit_flag_compile(cf) in
     let _a0 = wr_u64_le(av, 0, drv + (_lc & 0)) in
     let _a1 = wr_u64_le(av, 8, cf) in
     let _a2 = wr_u64_le(av, 16, src) in
     let _a3 = wr_u64_le(av, 24, cp) in
     let _an = fill_compile_argv(av, argc, flag_start + ((_a0 + _a1 + _a2 + _a3) & 0), 4) in
     let ec = run_child_wait(m, drv + (_an & 0), av) in
     ec != 0 ? -1 :
     cstr_eq(cp, out_elf) == 1 ? 0 :
     copy_file_raw(m, cp, out_elf) == 0 ? 0 : -1)));

// ---- Subcommands ----
effect(mmap, write, fstat, execve, exit_group)
fn cmd_symgraph_query(m:int, argc:int) -> int =
  argc < 4 ?
    (let ob = o_out(m) in let n = lit_u_query(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
  (let ek = o_lit(m) in
   let rk = o_lit(m) + 512 in
   let _le = lit_env_qbin(ek) in
   let _lr = lit_rel_qbin(rk + (_le & 0)) in
   let qbin = o_qbin(m) in
   resolve_sibling_tool(m, qbin, ek + (_lr & 0), rk) != 0 ?
     (let _e = emit_bin_missing(m, 0, qbin) in 1 + (_e & 0)) :
   (let qc = o_lit(m) + 1024 in
    let _lq = lit_cmd_query(qc) in
    let av = o_argv(m) in
    let _0 = wr_u64_le(av, 0, qbin + (_lq & 0)) in
    let _1 = wr_u64_le(av, 8, qc) in
    let _2 = wr_u64_le(av, 16, cli_argv_ptr(2)) in
    let _3 = wr_u64_le(av, 24, cli_argv_ptr(3)) in
    let _4 = wr_u64_le(av, 32, 0) in
    let _ex = sys_execve(qbin + ((_0 + _1 + _2 + _3 + _4) & 0), av, cli_envp()) in
    127 + (_ex & 0)));

effect(mmap, write, fstat, execve, exit_group)
fn cmd_symgraph_dedup(m:int, argc:int) -> int =
  let ek = o_lit(m) in
  let rk = o_lit(m) + 512 in
  let _le = lit_env_dbin(ek) in
  let _lr = lit_rel_dbin(rk + (_le & 0)) in
  let dbin = o_dbin(m) in
  resolve_sibling_tool(m, dbin, ek + (_lr & 0), rk) != 0 ?
    (let _e = emit_bin_missing(m, 1, dbin) in 1 + (_e & 0)) :
  (let av = o_argv(m) in
   let _0 = wr_u64_le(av, 0, dbin) in
   let _n = fill_compile_argv(av, argc, 2 + (_0 & 0), 1) in
   let _ex = sys_execve(dbin + (_n & 0), av, cli_envp()) in
   127 + (_ex & 0));

effect(mmap)
fn find_out_step(found:int, i:int, m:int, argc:int) -> int =
  found >= 0 ? found :
  let idx = 6 + i in
  (idx + 1) >= argc ? -1 :
  let f = o_lit(m) + 3072 in
  let _lf = lit_flag_out(f) in
  cstr_eq(cli_argv_ptr(idx), f + (_lf & 0)) == 1 ? idx : -1;

effect(mmap, write, fstat, fork, execve, wait4, exit_group)
fn run_patch_dedup_check(m:int, file:int) -> int =
  let ek = o_lit(m) in
  let rk = o_lit(m) + 512 in
  let _le = lit_env_dbin(ek) in
  let _lr = lit_rel_dbin(rk + (_le & 0)) in
  let dbin = o_dbin(m) in
  resolve_sibling_tool(m, dbin, ek + (_lr & 0), rk) != 0 ? 0 :
  let ir = o_lit(m) + 1024 in
  let _li = lit_rel_idx(ir) in
  let idx = o_idx(m) in
  let root = o_root(m) in
  let _jp = buf_byte(root, 0) != 0 ?
    join_path(idx, 1024, root, ir + (_li & 0)) :
    cstr_copy(idx, 1024, ir + (_li & 0)) in
  file_exists_nofollow(m, idx + (_jp & 0)) == 0 ? 0 :
  let sf = o_lit(m) + 1536 in
  let xf = o_lit(m) + 2048 in
  let _ls = lit_flag_strict(sf) in
  let _lx = lit_flag_index(xf + (_ls & 0)) in
  let av = o_argv(m) in
  let _0 = wr_u64_le(av, 0, dbin + (_lx & 0)) in
  let _1 = wr_u64_le(av, 8, sf) in
  let _2 = wr_u64_le(av, 16, xf) in
  let _3 = wr_u64_le(av, 24, idx) in
  let _4 = wr_u64_le(av, 32, file) in
  let _5 = wr_u64_le(av, 40, 0) in
  let ec = run_child_wait(m, dbin + ((_0 + _1 + _2 + _3 + _4 + _5) & 0), av) in
  ec == 0 ? 0 :
  (let _e = emit_bin_missing(m, 3, file) in (ec > 0 ? ec : 1) + (_e & 0));

effect(mmap, write)
fn emit_patch_ok(m:int, sym:int, has_out:int, hit:int, bms:int, tms:int) -> int =
  let ob = o_out(m) in
  let t = o_lit(m) in
  let _0 = lit_patch_ok(t) in
  let p1 = buf_append_cstr(ob, 0, t + (_0 & 0)) in
  let p2 = buf_append_cstr(ob, p1, sym) in
  let _1 = lit_patch_dedup(t + (p2 & 0)) in
  let p3 = buf_append_cstr(ob, p2, t + (_1 & 0)) in
  let p6 = has_out == 1 ?
    (let _2 = lit_kv_key(t + (p3 & 0)) in
     let q1 = buf_append_cstr(ob, p3, t + (_2 & 0)) in
     let q2 = buf_append_cstr(ob, q1, o_key16(m)) in
     let _3 = lit_kv_hit(t + (q2 & 0)) in
     let q3 = buf_append_cstr(ob, q2, t + (_3 & 0)) in
     let q4 = buf_append_i64(ob, q3, hit) in
     let _4 = lit_kv_bms(t + (q4 & 0)) in
     let q5 = buf_append_cstr(ob, q4, t + (_4 & 0)) in
     buf_append_i64(ob, q5, bms)) : p3 in
  let _5 = lit_kv_tms(t + (p6 & 0)) in
  let p7 = buf_append_cstr(ob, p6, t + (_5 & 0)) in
  let p8 = buf_append_i64(ob, p7, tms) in
  let p9 = buf_append_byte(ob, p8, 10) in
  write_all(1, ob, p9);

effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, chmod, fork, execve, wait4, exit_group)
fn cmd_symgraph_patch(m:int, argc:int) -> int =
  argc < 6 ?
    (let ob = o_out(m) in let n = lit_u_patch(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
  (let t0 = now_ms(m) in
   let file = cli_argv_ptr(2) in
   let sym = cli_argv_ptr(3) in
   let expect = cli_argv_ptr(4) in
   let repl = cli_argv_ptr(5) in
   let nopt = argc - 6 in
   let out_idx = nopt > 0 ? iterate(find_out_step, nopt, -1, m, argc) : -1 in
   let out_elf = out_idx >= 0 ? cli_argv_ptr(out_idx + 1) : 0 in
   let flag_start = out_idx >= 0 ? (out_idx + 2) : argc in
   let ek = o_lit(m) in
   let rk = o_lit(m) + 512 in
   let _le = lit_env_pbin(ek) in
   let _lr = lit_rel_pbin(rk + (_le & 0)) in
   let pbin = o_pbin(m) in
   resolve_sibling_tool(m, pbin, ek + (_lr & 0), rk) != 0 ?
     (let _e = emit_bin_missing(m, 2, pbin) in 1 + (_e & 0)) :
   (let gp = o_lit(m) + 1024 in
    let _lg = lit_arg_gspatch(gp) in
    let av = o_argv(m) in
    let _0 = wr_u64_le(av, 0, pbin + (_lg & 0)) in
    let _1 = wr_u64_le(av, 8, gp) in
    let _2 = wr_u64_le(av, 16, file) in
    let _3 = wr_u64_le(av, 24, sym) in
    let _4 = wr_u64_le(av, 32, expect) in
    let _5 = wr_u64_le(av, 40, repl) in
    let _6 = wr_u64_le(av, 48, 0) in
    let pec = run_child_wait(m, pbin + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), av) in
    pec != 0 ? (pec > 0 ? pec : 1) :
    (let dec = run_patch_dedup_check(m, file) in
     dec != 0 ? dec :
     out_elf == 0 ?
       (let _w = emit_patch_ok(m, sym, 0, 0, 0, now_ms(m) - t0) in 0 + (_w & 0)) :
     (let tb = now_ms(m) in
      let br = cached_build_to(m, file, out_elf, argc, flag_start) in
      br < 0 ? 1 :
      (let _w = emit_patch_ok(m, sym, 1, br, now_ms(m) - tb, now_ms(m) - t0) in 0 + (_w & 0))))));

effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, chmod, fork, execve, wait4, exit_group)
fn cmd_gs_build(m:int, argc:int) -> int =
  argc < 4 ?
    (let ob = o_out(m) in let n = lit_u_build(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
  (let t0 = now_ms(m) in
   let br = cached_build_to(m, cli_argv_ptr(2), cli_argv_ptr(3), argc, 4) in
   br < 0 ? 1 :
   (let ms = now_ms(m) - t0 in
    let ob = o_out(m) in
    let t = o_lit(m) in
    let _0 = br == 1 ? lit_build_hit(t) : lit_build_ok(t) in
    let p1 = buf_append_cstr(ob, 0, t + (_0 & 0)) in
    let p2 = buf_append_cstr(ob, p1, o_key16(m)) in
    let _1 = lit_kv_deps(t + (p2 & 0)) in
    let p3 = buf_append_cstr(ob, p2, t + (_1 & 0)) in
    let p4 = buf_append_i64(ob, p3, 1) in
    let _2 = lit_kv_ems(t + (p4 & 0)) in
    let p5 = buf_append_cstr(ob, p4, t + (_2 & 0)) in
    let p6 = buf_append_i64(ob, p5, ms) in
    let _3 = lit_kv_zl(t + (p6 & 0)) in
    let p7 = buf_append_cstr(ob, p6, t + (_3 & 0)) in
    let _w = write_all(1, ob, p7) in
    0 + (_w & 0)));

effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, chmod, fork, execve, wait4, exit_group)
fn cmd_gs_run_or_test(m:int, argc:int, is_test:int) -> int =
  argc < 3 ?
    (let ob = o_out(m) in let n = lit_u_runtest(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
  (let t0 = now_ms(m) in
   let ro = o_tout(m) in
   let _lr = lit_cache_run(ro) in
   let br = cached_build_to(m, cli_argv_ptr(2), ro + (_lr & 0), argc, 3) in
   br < 0 ? 1 :
   (let ms = now_ms(m) - t0 in
    let cp = o_cpath(m) in
    let av = o_argv(m) in
    let _a0 = wr_u64_le(av, 0, cp) in
    let _a1 = wr_u64_le(av, 8, 0) in
    is_test == 0 ?
      (let _ex = sys_execve(cp + ((_a0 + _a1) & 0), av, cli_envp()) in 127 + (_ex & 0)) :
    (let ec = run_child_wait(m, cp + ((_a0 + _a1) & 0), av) in
     let ob = o_out(m) in
     let t = o_lit(m) in
     let _0 = ec == 0 ? lit_test_pass(t) : lit_test_fail(t) in
     let p1 = buf_append_cstr(ob, 0, t + (_0 & 0)) in
     let p2 = buf_append_cstr(ob, p1, o_key16(m)) in
     let _1 = lit_kv_exit(t + (p2 & 0)) in
     let p3 = buf_append_cstr(ob, p2, t + (_1 & 0)) in
     let p4 = buf_append_i64(ob, p3, ec) in
     let _2 = lit_kv_hit(t + (p4 & 0)) in
     let p5 = buf_append_cstr(ob, p4, t + (_2 & 0)) in
     let p6 = buf_append_i64(ob, p5, br) in
     let _3 = lit_kv_bms(t + (p6 & 0)) in
     let p7 = buf_append_cstr(ob, p6, t + (_3 & 0)) in
     let p8 = buf_append_i64(ob, p7, ms) in
     let p9 = buf_append_byte(ob, p8, 10) in
     let _w = write_all(1, ob, p9) in
     ec + (_w & 0))));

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

effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, chmod, fork, execve, wait4, exit_group)
fn dispatch_cmd(m:int, argc:int, a1:int) -> int =
  let t = o_lit(m) in
  cstr_eq(a1, t + (lit_cmd_query(t) & 0)) == 1 ? cmd_symgraph_query(m, argc) :
  cstr_eq(a1, t + (lit_cmd_qflag(t) & 0)) == 1 ? cmd_symgraph_query(m, argc) :
  cstr_eq(a1, t + (lit_cmd_patch(t) & 0)) == 1 ? cmd_symgraph_patch(m, argc) :
  cstr_eq(a1, t + (lit_cmd_pflag(t) & 0)) == 1 ? cmd_symgraph_patch(m, argc) :
  cstr_eq(a1, t + (lit_cmd_dedup(t) & 0)) == 1 ? cmd_symgraph_dedup(m, argc) :
  cstr_eq(a1, t + (lit_cmd_dflag(t) & 0)) == 1 ? cmd_symgraph_dedup(m, argc) :
  cstr_eq(a1, t + (lit_cmd_build(t) & 0)) == 1 ? cmd_gs_build(m, argc) :
  cstr_eq(a1, t + (lit_cmd_run(t) & 0)) == 1 ? cmd_gs_run_or_test(m, argc, 0) :
  cstr_eq(a1, t + (lit_cmd_test(t) & 0)) == 1 ? cmd_gs_run_or_test(m, argc, 1) :
  cstr_eq(a1, t + (lit_cmd_ver(t) & 0)) == 1 ? (let ob = o_out(m) in let n = lit_version(ob) in let _w = write_all(1, ob, n) in 0 + (_w & 0)) :
  cstr_eq(a1, t + (lit_cmd_vshort(t) & 0)) == 1 ? (let ob = o_out(m) in let n = lit_version(ob) in let _w = write_all(1, ob, n) in 0 + (_w & 0)) :
  cstr_eq(a1, t + (lit_cmd_help(t) & 0)) == 1 ? (let ob = o_out(m) in let n = lit_help(ob) in let _w = write_all(1, ob, n) in 0 + (_w & 0)) :
  cstr_eq(a1, t + (lit_cmd_hshort(t) & 0)) == 1 ? (let ob = o_out(m) in let n = lit_help(ob) in let _w = write_all(1, ob, n) in 0 + (_w & 0)) :
  emit_unknown_flag(m, a1);

effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, chmod, fork, execve, wait4, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(8388608) in
  m <= 0 ? sys_exit(1) :
  (let _sk = sha_init_k(o_sk(m)) in
   let _ir = init_runtime_paths(m + (_sk & 0)) in
   let argc = cli_argc() + (_ir & 0) in
   argc < 2 ?
     (let ob = o_out(m) in let n = lit_help(ob) in let _w = write_all(1, ob, n) in sys_exit(0 + (_w & 0))) :
   sys_exit(dispatch_cmd(m, argc, cli_argv_ptr(1))));
