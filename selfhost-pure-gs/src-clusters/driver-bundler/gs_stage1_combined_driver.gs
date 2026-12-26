import "std/slice.gs"

// GS Stage-1 Combined Pure-GS Driver
// Bundles gs_compiler_decl + std/sha256 + shared_sha256_pure + hash_io + driver-bundler + driver-core-cli

// Pure-GS canonical compiler effect lattice and diagnostic code declarations.
// Single source of truth for tools/gs-spec-gen/gs_spec_gen.gs.
// Replaces legacy C source inspection with zero-libc pure-GS declarations.

fn EF_TIME() -> int = 8;
fn s1cd_EF_FS_RO() -> int = 16;
fn EF_FS_RW() -> int = 32;
fn EF_NET_TCP() -> int = 64;
fn s1cd_EF_MEM() -> int = 128;
fn EF_PROC() -> int = 256;
fn EF_NET_UDP() -> int = 512;

// Canonical diagnostic codes (44 active E_* codes in compiler order).
fn s1cd_gs_diag_code_count() -> int =
  let d0 = "E_EFFECT_VIOLATION" in
  let d1 = "E_RECURSION" in
  let d2 = "E_UNDEFINED_SYMBOL" in
  let d3 = "E_ARITY" in
  let d4 = "E_USAGE" in
  let d5 = "E_DEP_LIMIT" in
  let d6 = "E_MISSING_FILE" in
  let d7 = "E_MISSING_DEP" in
  let d8 = "E_EFFECT_MISSING" in
  let d9 = "E_MISSING_STAGE" in
  let d10 = "E_S1_PARSE" in
  let d11 = "E_S2_RESOLVE" in
  let d12 = "E_S3_PROJECT" in
  let d13 = "E_BUNDLE_OVERFLOW" in
  let d14 = "E_EFFECT_UNKNOWN" in
  let d15 = "E_S4_EMIT" in
  let d16 = "E_S5_LINK" in
  let d17 = "E_RECURSION_UNBOUNDED" in
  let d18 = "E_ENTRYPOINT" in
  let d19 = "E_IO_READ" in
  let d20 = "E_IO_WRITE" in
  let d21 = "E_IMPORT_DEPTH" in
  let d22 = "E_IMPORT_LIMIT" in
  let d23 = "E_IMPORT_CYCLE" in
  let d24 = "E_IMPORT_MISSING" in
  let d25 = "E_IMPORT_UNKNOWN" in
  let d26 = "E_COMPILE" in
  let d27 = "E_RECORD_SYNTAX" in
  let d28 = "E_RECORD_DUP_NAME" in
  let d29 = "E_RECORD_ALIGN" in
  let d30 = "E_RECORD_DUP_FIELD" in
  let d31 = "E_RECORD_BITFIELD_RANGE" in
  let d32 = "E_RECORD_BITFIELD_OVERLAP" in
  let d33 = "E_RECORD_DUP_VIEW" in
  let d34 = "E_RECORD_UNKNOWN_TYPE" in
  let d35 = "E_RECORD_INDEX_KIND" in
  let d36 = "E_RECORD_UNKNOWN_FIELD" in
  let d37 = "E_DUP_SYMBOL" in
  let d38 = "E_LAUNCHER_MISSING" in
  let d39 = "E_QUERY_BIN_MISSING" in
  let d40 = "E_XRAY_MAP_BIN_MISSING" in
  let d41 = "E_DEDUP_BIN_MISSING" in
  let d42 = "E_PATCH_BIN_MISSING" in
  let d43 = "E_DEDUP_REJECTED" in
  44;

// Canonical GS Standard Library: std/sha256 (ABI v1)
// FIPS 180-4 SHA-256 scalar contract facade + full multi-block byte-stream engine.
// Zero heap, zero libc, explicit modular u32 arithmetic.
//
// Region ABI (2048 i32 words):
//   s[0..7]      : chaining value H[0..7] (unsigned u32 stored as i32 bit pattern)
//   s[8..15]     : working state a..h
//   s[16..31]    : rolling 16-word message schedule W[0..15]
//   s[32..95]    : FIPS 180-4 round constants K[0..63]
//   s[96..127]   : output digest bytes (32 bytes, 0..255, big-endian)
//   s[128..191]  : 64-byte padding scratch block
//   s[192]       : ok (1=success, 0=error)
//   s[193]       : err_code (0=ok, 1=bad_len, 2=bad_byte, 3=bad_region)
//   s[194]       : out_len (32 on success)
//   s[256..1791] : input message bytes (up to 1536 bytes, each 0..255)


fn std_sha256_k_lo(i:int) -> int =
  i==0?1116352408:i==1?1899447441:i==2?3049323471:i==3?3921009573:
  i==4?961987163:i==5?1508970993:i==6?2453635748:i==7?2870763221:
  i==8?3624381080:i==9?310598401:i==10?607225278:i==11?1426881987:
  i==12?1925078388:i==13?2162078206:i==14?2614888103:i==15?3248222580:
  i==16?3835390401:i==17?4022224774:i==18?264347078:i==19?604807628:
  i==20?770255983:i==21?1249150122:i==22?1555081692:i==23?1996064986:
  i==24?2554220882:i==25?2821834349:i==26?2952996808:i==27?3210313671:
  i==28?3336571891:i==29?3584528711:i==30?113926993:338241895;

fn std_sha256_k_hi(i:int) -> int =
  i==32?666307205:i==33?773529912:i==34?1294757372:i==35?1396182291:
  i==36?1695183700:i==37?1986661051:i==38?2177026350:i==39?2456956037:
  i==40?2730485921:i==41?2820302411:i==42?3259730800:i==43?3345764771:
  i==44?3516065817:i==45?3600352804:i==46?4094571909:i==47?275423344:
  i==48?430227734:i==49?506948616:i==50?659060556:i==51?883997877:
  i==52?958139571:i==53?1322822218:i==54?1537002063:i==55?1747873779:
  i==56?1955562222:i==57?2024104815:i==58?2227730452:i==59?2361852424:
  i==60?2428436474:i==61?2756734187:i==62?3204031479:3329325298;

fn std_sha256_k(i:int) -> int = i < 32 ? std_sha256_k_lo(i) : std_sha256_k_hi(i);

fn s1cd_s256_m32(x:int) -> int = x & 4294967295;
fn s1cd_s256_rotr32(x:int, n:int) -> int = s1cd_s256_m32((s1cd_s256_m32(x) >> n) | (s1cd_s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s1cd_s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u16_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8);

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int = rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);

effect(mmap)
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

// ---- FIPS 180-4 SHA-256 ----
effect(mmap)
fn gscdw16_s256_init_k_step(st:int, i:int, c:int) -> int =
  s256_set_u32(c, 320 + i * 4, std_sha256_k(i)) + (st & 0);

effect(mmap)
fn s256_init(c:int) -> int =
  let _k0 = iterate(gscdw16_s256_init_k_step, 64, 0, c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = wr_u64_le(c, 96, 0) in
  let _bl = wr_u64_le(c, 104, 0) in
  (_k0+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
fn s1cd_s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, 32 + i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
fn s1cd_s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = s1cd_s256_rotr32(w15, 7) ^ s1cd_s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s1cd_s256_rotr32(w2, 17) ^ s1cd_s256_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = s256_set_u32(c, 640 + idx * 4, s1cd_s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

effect(mmap)
fn s1cd_s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 128) in let b = s256_get_u32(c, 132) in
  let cv = s256_get_u32(c, 136) in let d = s256_get_u32(c, 140) in
  let e = s256_get_u32(c, 144) in let f = s256_get_u32(c, 148) in
  let g = s256_get_u32(c, 152) in let h = s256_get_u32(c, 156) in
  let S1 = s1cd_s256_rotr32(e, 6) ^ s1cd_s256_rotr32(e, 11) ^ s1cd_s256_rotr32(e, 25) in
  let ch = (e & f) ^ (s1cd_s256_m32(0 - 1 - e) & g) in
  let t1 = s1cd_s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + s256_get_u32(c, 640 + i * 4)) in
  let S0 = s1cd_s256_rotr32(a, 2) ^ s1cd_s256_rotr32(a, 13) ^ s1cd_s256_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = s1cd_s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 156, g) in let _1 = s256_set_u32(c, 152, f) in
  let _2 = s256_set_u32(c, 148, e) in let _3 = s256_set_u32(c, 144, s1cd_s256_m32(d + t1)) in
  let _4 = s256_set_u32(c, 140, cv) in let _5 = s256_set_u32(c, 136, b) in
  let _6 = s256_set_u32(c, 132, a) in let _7 = s256_set_u32(c, 128, s1cd_s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn s256_ldw_ptr_s(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in let o = i * 4 in
  let _s = s256_set_u32(c, 640 + o, s1cd_s256_m32((buf_byte(src, o) << 24) | (buf_byte(src, o + 1) << 16) | (buf_byte(src, o + 2) << 8) | buf_byte(src, o + 3))) in
  src + (_s & 0);
effect(mmap)
fn s256_hv_cp_s(acc:int, i:int, c:int) -> int =
  let _s = s256_set_u32(c, 128 + i * 4, s256_get_u32(c, i * 4)) in acc + (_s & 0);
effect(mmap)
fn s256_hv_add_s(acc:int, i:int, c:int) -> int =
  let o = i * 4 in
  let _s = s256_set_u32(c, o, s1cd_s256_m32(s256_get_u32(c, o) + s256_get_u32(c, 128 + o))) in acc + (_s & 0);
effect(mmap)
fn s256_compress_ptr(c:int, src:int) -> int =
  let _l = iterate(s256_ldw_ptr_s, 16, src, c) in
  let _e = iterate(s1cd_s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let _cp = iterate(s256_hv_cp_s, 8, 0, c + (_e & 0)) in
  let _r = iterate(s1cd_s256_round_step, 64, 0, c + (_cp & 0)) in
  let _ad = iterate(s256_hv_add_s, 8, 0, c + (_r & 0)) in
  _ad & 0;
effect(mmap)
fn s256_compress(c:int) -> int = s256_compress_ptr(c, c + 32);

effect(mmap)
fn s1cd_s256_feed_step(acc:int, i:int, c:int) -> int =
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

effect(mmap)
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = rd_u64_le(c, 96) + n * 8 in
  let _wt = wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(s1cd_s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn s256_final_hex(c:int) -> int =
  let bits = rd_u64_le(c, 96) in
  let bl0 = rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = wr_u64_le(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = wr_u64_le(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = rd_u64_le(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;

// std/hash_io.gs — std/kit Layer 2 SHA-256 wrapper reusing
// selfhost-pure-gs/src-clusters/shared_sha256_pure.gs via std/manifest.tsv.
// Does NOT touch fenced src/selfhost/sha256.gs.

effect(mmap)
fn sha256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
fn sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (rd_u64_le(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(sha256_blk_s, nblk, ptr, ctx) in
     let _wt = wr_u64_le(ctx + (_b & 0), 96, rd_u64_le(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    s256_update(ctx, ptr, n);

effect(mmap)

effect(mmap)
fn wr_u32_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

fn s1cd_lit_flag_dep(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 112) + buf_set_byte(b, 5, 0)) & 0 in
  6 + ((_k0 + _k1) & 0);

// ---- string literals ----
effect(mmap)
fn lit_cmd_bundle(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 98) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 100) + buf_set_byte(b, 6, 108) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 0)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn s1cd_lit_cmd_list_deps(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 45) + buf_set_byte(b, 1, 45) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 115) + buf_set_byte(b, 5, 116) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 100)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 0)) & 0 in
  12 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_usage_ld(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 85) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 97) + buf_set_byte(b, 3, 103)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 101) + buf_set_byte(b, 5, 58) + buf_set_byte(b, 6, 32) + buf_set_byte(b, 7, 103)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 100) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 105) + buf_set_byte(b, 13, 118) + buf_set_byte(b, 14, 101) + buf_set_byte(b, 15, 114)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 95) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 51) + buf_set_byte(b, 19, 46)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 108) + buf_set_byte(b, 22, 102) + buf_set_byte(b, 23, 32)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 45) + buf_set_byte(b, 25, 45) + buf_set_byte(b, 26, 108) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 115) + buf_set_byte(b, 29, 116) + buf_set_byte(b, 30, 45) + buf_set_byte(b, 31, 100)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 101) + buf_set_byte(b, 33, 112) + buf_set_byte(b, 34, 115) + buf_set_byte(b, 35, 32)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 60) + buf_set_byte(b, 37, 115) + buf_set_byte(b, 38, 114) + buf_set_byte(b, 39, 99)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 46) + buf_set_byte(b, 41, 103) + buf_set_byte(b, 42, 115) + buf_set_byte(b, 43, 62)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 10)) & 0 in
  45 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11) & 0);

effect(mmap)
fn s1cd_lit_default_gen(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 108) + buf_set_byte(b, 3, 102)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 45) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 103) + buf_set_byte(b, 15, 115)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 47) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 0)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn s1cd_lit_std_man(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 109) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 102) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 46) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 118)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 0)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn s1cd_lit_std_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 116) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 47)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 0)) & 0 in
  5 + ((_k0 + _k1) & 0);

effect(mmap)
fn s1cd_lit_selfhost_seg(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 47) + buf_set_byte(b, 1, 115) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 108)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 104) + buf_set_byte(b, 6, 111) + buf_set_byte(b, 7, 115)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 116) + buf_set_byte(b, 9, 45) + buf_set_byte(b, 10, 112) + buf_set_byte(b, 11, 117)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 114) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 45) + buf_set_byte(b, 15, 103)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 47) + buf_set_byte(b, 18, 0)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn s1cd_lit_unk_pfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 82) + buf_set_byte(b, 2, 82) + buf_set_byte(b, 3, 58)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 32) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 107)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 111) + buf_set_byte(b, 10, 119) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 32) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 108) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 58) + buf_set_byte(b, 18, 32)) & 0 in
  19 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn s1cd_lit_unk_sfx(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 32) + buf_set_byte(b, 1, 40) + buf_set_byte(b, 2, 116) + buf_set_byte(b, 3, 114)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 121) + buf_set_byte(b, 5, 32) + buf_set_byte(b, 6, 45) + buf_set_byte(b, 7, 45)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 104) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 108) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 41) + buf_set_byte(b, 13, 10)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn s1cd_lit_gs_err(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 71) + buf_set_byte(b, 1, 83) + buf_set_byte(b, 2, 95) + buf_set_byte(b, 3, 69)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 82) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 124)) & 0 in
  7 + ((_k0 + _k1) & 0);

effect(mmap)
fn s1cd_lit_e_depth(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 77)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 68) + buf_set_byte(b, 10, 69) + buf_set_byte(b, 11, 80)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 84) + buf_set_byte(b, 13, 72)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn s1cd_lit_h_depth(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 114) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 117)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 99) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 109) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 116) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 110)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 103) + buf_set_byte(b, 21, 95) + buf_set_byte(b, 22, 100) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 112) + buf_set_byte(b, 25, 116) + buf_set_byte(b, 26, 104)) & 0 in
  27 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn s1cd_lit_e_limit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 77)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 76) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 77)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 73) + buf_set_byte(b, 13, 84)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn s1cd_lit_h_limit(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 116) + buf_set_byte(b, 1, 111) + buf_set_byte(b, 2, 111) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 109) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 110) + buf_set_byte(b, 7, 121)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 111) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 116) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 100) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 109) + buf_set_byte(b, 19, 111)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 100) + buf_set_byte(b, 21, 117) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 101)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 115)) & 0 in
  25 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn s1cd_lit_e_cycle(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 77)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 67) + buf_set_byte(b, 10, 89) + buf_set_byte(b, 11, 67)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 69)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn s1cd_lit_h_cycle(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 98) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 114) + buf_set_byte(b, 9, 99) + buf_set_byte(b, 10, 117) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 109) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 111) + buf_set_byte(b, 19, 114)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn s1cd_lit_e_miss_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 77) + buf_set_byte(b, 3, 73)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 83) + buf_set_byte(b, 5, 83) + buf_set_byte(b, 6, 73) + buf_set_byte(b, 7, 78)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 71) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 73)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 76) + buf_set_byte(b, 13, 69)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn s1cd_lit_h_miss_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 111)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 117) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 95) + buf_set_byte(b, 18, 112) + buf_set_byte(b, 19, 97)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 116) + buf_set_byte(b, 21, 104)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn s1cd_lit_e_miss_imp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 77)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 77) + buf_set_byte(b, 10, 73) + buf_set_byte(b, 11, 83)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 83) + buf_set_byte(b, 13, 73) + buf_set_byte(b, 14, 78) + buf_set_byte(b, 15, 71)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn s1cd_lit_h_miss_imp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 118) + buf_set_byte(b, 1, 101) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 102) + buf_set_byte(b, 5, 121) + buf_set_byte(b, 6, 95) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 109) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 111) + buf_set_byte(b, 11, 114)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 116) + buf_set_byte(b, 13, 95) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 116) + buf_set_byte(b, 17, 104)) & 0 in
  18 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn s1cd_lit_e_unknown(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 77)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 80) + buf_set_byte(b, 5, 79) + buf_set_byte(b, 6, 82) + buf_set_byte(b, 7, 84)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 95) + buf_set_byte(b, 9, 85) + buf_set_byte(b, 10, 78) + buf_set_byte(b, 11, 75)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 78) + buf_set_byte(b, 13, 79) + buf_set_byte(b, 14, 87) + buf_set_byte(b, 15, 78)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn s1cd_lit_h_unknown(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 110) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 102) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 118)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn s1cd_lit_h_mdeps(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 110) + buf_set_byte(b, 9, 105) + buf_set_byte(b, 10, 102) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 116) + buf_set_byte(b, 14, 95) + buf_set_byte(b, 15, 100)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 112) + buf_set_byte(b, 18, 115) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 99) + buf_set_byte(b, 21, 111) + buf_set_byte(b, 22, 108) + buf_set_byte(b, 23, 117)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 109) + buf_set_byte(b, 25, 110)) & 0 in
  26 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0);

effect(mmap)
fn s1cd_lit_h_man_file(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 115) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 100) + buf_set_byte(b, 9, 95) + buf_set_byte(b, 10, 109) + buf_set_byte(b, 11, 97)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 110) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 102) + buf_set_byte(b, 15, 101)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 95) + buf_set_byte(b, 19, 116)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 115) + buf_set_byte(b, 21, 118)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn s1cd_lit_e_ioread(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 69) + buf_set_byte(b, 1, 95) + buf_set_byte(b, 2, 73) + buf_set_byte(b, 3, 79)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 95) + buf_set_byte(b, 5, 82) + buf_set_byte(b, 6, 69) + buf_set_byte(b, 7, 65)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 68)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn s1cd_lit_h_ioread(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 99) + buf_set_byte(b, 1, 104) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 107) + buf_set_byte(b, 5, 95) + buf_set_byte(b, 6, 102) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 108) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 95) + buf_set_byte(b, 11, 112)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 109) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 115) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 111)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 110) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 95) + buf_set_byte(b, 23, 111)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 114) + buf_set_byte(b, 25, 95) + buf_set_byte(b, 26, 115) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 122) + buf_set_byte(b, 29, 101)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

// ---- arena layout (m = 16 MiB) ----
effect(mmap)
fn o_tmp(m:int) -> int = m;
effect(mmap)
fn o_out(m:int) -> int = m + 8192;
effect(mmap)
fn o_stat(m:int) -> int = m + 24576;
effect(mmap)
fn s1cd_o_hdr(m:int) -> int = m + 28672;
// hdr offsets:
//  0: std_cnt
//  8: std_loaded
// 16: mod_cnt
// 24: order_cnt
// 32: stack_top
// 40: err_flag
// 48: entry_norm_ptr
effect(mmap)
fn s1cd_o_root(m:int) -> int = m + 32768;       // 512 B
effect(mmap)
fn s1cd_o_entry(m:int) -> int = m + 33280;      // 512 B
effect(mmap)
fn s1cd_o_pbuf(m:int) -> int = m + 33792;       // 1024 B scratch
effect(mmap)
fn s1cd_o_pbuf2(m:int) -> int = m + 34816;      // 1024 B scratch
effect(mmap)
fn s1cd_o_spec(m:int) -> int = m + 35840;       // 512 B scratch
effect(mmap)
fn s1cd_o_parts(m:int) -> int = m + 36864;      // 32 * 128 = 4096 B
effect(mmap)
fn s1cd_o_order(m:int) -> int = m + 7610368;    // 1024 * 8 = 8192 B
effect(mmap)
fn s1cd_o_std(m:int) -> int = m + 6291456;      // 1024 * 512 = 524288 B (id@0[64], path@64[160], deps@224[256])
effect(mmap)
fn o_mods(m:int) -> int = m + 7077888;     // 1024 * 520 = 532480 B (path@0[512], state@512[8])
effect(mmap)
fn s1cd_o_man(m:int) -> int = m + 6815744;      // 256 KiB manifest buffer
effect(mmap)
fn s1cd_o_stk(m:int) -> int = m + 458752;       // 40 * 1024 = 40 KiB DFS frames
// frame offsets:
//  0..511: path
//  512..575: std_id
//  576: mod_idx
//  584: depth
//  592: stage (0=init/scan, 1=iterate children)
//  600: child_cnt
//  608: child_idx
effect(mmap)
fn o_ch(m:int) -> int = m + 524288;        // 40 * 32 * 768 = 983040 B (path@0[512], std_id@512[64], line@576[8], col@584[8], is_mdep@592[8])
effect(mmap)
fn o_fbuf(m:int) -> int = m + 2097152;     // 4 MiB file buffer
fn fbuf_cap() -> int = 4194304;

// ---- primitive LE/u64 helpers ----
effect(mmap)
fn db_rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);
effect(mmap)
fn db_rd_u64_le(b:int, o:int) -> int =
  db_rd_u32_le(b, o) | (db_rd_u32_le(b, o + 4) << 32);
effect(mmap)
fn db_wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- cstr/buf helpers ----
effect(mmap)
fn cstr_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok != 1 ? ok :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? 0 : (ca == 0 ? 2 : 1);
effect(mmap)
fn cstr_eq(a:int, b:int) -> int =
  iterate(cstr_eq_step, 512, 1, a, b) == 2 ? 1 : 0;

effect(mmap)
fn s1cd_cstr_prefix_step(ok:int, i:int, s:int, p:int) -> int =
  ok != 1 ? ok :
  let cp = buf_byte(p, i) in
  cp == 0 ? 2 : (buf_byte(s, i) == cp ? 1 : 0);
effect(mmap)
fn s1cd_cstr_prefix(s:int, p:int) -> int =
  iterate(s1cd_cstr_prefix_step, 512, 1, s, p) == 2 ? 1 : 0;

effect(mmap)
fn mem_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  acc + (buf_set_byte(dst, i, buf_byte(src, i)) & 0);
effect(mmap)
fn mem_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_copy_step, n, 0, dst, src);

effect(mmap)
fn mem_zero_step(acc:int, i:int, dst:int) -> int =
  acc + (buf_set_byte(dst, i, 0) & 0);
effect(mmap)
fn mem_zero(dst:int, n:int) -> int =
  n <= 0 ? 0 : iterate(mem_zero_step, n, 0, dst);

effect(mmap)
fn s1cd_cstr_copy(dst:int, src:int, cap:int) -> int =
  let n = bslice_cstr_len(src, 4096) in
  let k = n < cap ? n : cap - 1 in
  let _c = mem_copy(dst, src, k) in
  let _z = buf_set_byte(dst, k, 0) in
  k + ((_c + _z) & 0);

effect(mmap)
fn sbuf_raw(b:int, pos:int, src:int, n:int) -> int =
  let _c = mem_copy(b + pos, src, n) in
  pos + n + (_c & 0);
effect(mmap)
fn sbuf_cstr(b:int, pos:int, src:int) -> int =
  sbuf_raw(b, pos, src, bslice_cstr_len(src, 4096));
effect(mmap)
fn sbuf_byte(b:int, pos:int, ch:int) -> int =
  let _w = buf_set_byte(b, pos, ch) in
  pos + 1 + (_w & 0);

effect(mmap)
fn fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let n = st & 63 in
  let v = st >> 6 in
  (v == 0 && n > 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 6) | ((n + 1) + (_w & 0));
effect(mmap)
fn fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  acc + (buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) & 0);
effect(mmap)
fn sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(fmt_u64_rev_step, 24, v << 6, tmp) in
  let n = st & 63 in
  let _c = iterate(fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

effect(write)
fn write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : sys_write(fd, buf, n);

// ---- path normalization & dirname ----
effect(mmap)
fn find_last_slash_step(last:int, i:int, p:int) -> int =
  buf_byte(p, i) == 47 ? i : last;

effect(mmap)
fn s1cd_cstr_dirname(dst:int, src:int) -> int =
  let len = bslice_cstr_len(src, 4096) in
  len == 0 ? (buf_set_byte(dst, 1, 0) & 0) + (buf_set_byte(dst, 0, 46) & 0) :
  let last = iterate(find_last_slash_step, len, -1, src) in
  last < 0 ? ((buf_set_byte(dst, 0, 46) + buf_set_byte(dst, 1, 0)) & 0) :
  last == 0 ? ((buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 0)) & 0) :
  let _c = mem_copy(dst, src, last) in
  let _z = buf_set_byte(dst, last, 0) in
  (_c + _z) & 0;

effect(mmap)
fn s1cd_skip_slash_step(pos:int, _i:int, p:int) -> int =
  buf_byte(p, pos) == 47 ? pos + 1 : pos;
effect(mmap)
fn s1cd_scan_seg_end_step(pos:int, _i:int, p:int) -> int =
  let c = buf_byte(p, pos) in
  (c == 0 || c == 47) ? pos : pos + 1;

effect(mmap)
fn s1cd_norm_seg_step(st:int, _i:int, src:int, parts:int, is_abs:int) -> int =
  // st: pos (bits 0..15) | top (bits 16..31)
  let pos = st & 65535 in
  let top = (st >> 16) & 65535 in
  buf_byte(src, pos) == 0 ? st :
  let s = iterate(s1cd_skip_slash_step, 64, pos, src) in
  buf_byte(src, s) == 0 ? s | (top << 16) :
  let e = iterate(s1cd_scan_seg_end_step, 256, s, src) in
  let slen = e - s in
  (slen == 1 && buf_byte(src, s) == 46) ? (e | (top << 16)) :
  (slen == 2 && buf_byte(src, s) == 46 && buf_byte(src, s + 1) == 46) ?
    (let prev_dd = (top > 0 && buf_byte(parts + (top - 1) * 128, 0) == 46 &&
                    buf_byte(parts + (top - 1) * 128, 1) == 46 &&
                    buf_byte(parts + (top - 1) * 128, 2) == 0) ? 1 : 0 in
     (top > 0 && prev_dd == 0) ? (e | ((top - 1) << 16)) :
     is_abs == 1 ? (e | (top << 16)) :
     top >= 32 ? (e | (top << 16)) :
     (let _c = mem_copy(parts + top * 128, src + s, 2) in
      let _z = buf_set_byte(parts + top * 128, 2, 0) in
      e | (((top + 1) << 16) + ((_c + _z) & 0)))) :
  (top >= 32 || slen >= 128) ? (e | (top << 16)) :
  (let _c = mem_copy(parts + top * 128, src + s, slen) in
   let _z = buf_set_byte(parts + top * 128, slen, 0) in
   e | (((top + 1) << 16) + ((_c + _z) & 0)));

effect(mmap)
fn s1cd_norm_emit_step(pos:int, k:int, dst:int, parts:int) -> int =
  let p0 = k > 0 ? sbuf_byte(dst, pos, 47) : pos in
  sbuf_cstr(dst, p0, parts + k * 128);

effect(mmap)
fn s1cd_cstr_norm_path(m:int, dst:int, src:int) -> int =
  let is_abs = buf_byte(src, 0) == 47 ? 1 : 0 in
  let parts = s1cd_o_parts(m) in
  let st = iterate(s1cd_norm_seg_step, 64, 0, src, parts, is_abs) in
  let top = (st >> 16) & 65535 in
  let p0 = is_abs == 1 ? sbuf_byte(dst, 0, 47) : 0 in
  let p1 = top > 0 ? iterate(s1cd_norm_emit_step, top, p0, dst, parts) : p0 in
  let p2 = p1 == 0 ? sbuf_byte(dst, 0, is_abs == 1 ? 47 : 46) : p1 in
  let _z = buf_set_byte(dst, p2, 0) in
  p2 + (_z & 0);

effect(mmap)
fn s1cd_cstr_join_norm(m:int, dst:int, base_dir:int, rel:int) -> int =
  buf_byte(rel, 0) == 47 ? s1cd_cstr_norm_path(m, dst, rel) :
  let raw = s1cd_o_pbuf2(m) in
  let p0 = sbuf_cstr(raw, 0, base_dir) in
  let p1 = sbuf_byte(raw, p0, 47) in
  let p2 = sbuf_cstr(raw, p1, rel) in
  let _z = buf_set_byte(raw, p2, 0) in
  s1cd_cstr_norm_path(m, dst, raw + (_z & 0));

// ---- structured GS_ERR diagnostics ----
effect(mmap, write)
fn s1cd_emit_gs_err(m:int, code_kind:int, file:int, line:int, col:int) -> int =
  let b = o_out(m) in
  let tmp = o_tmp(m) in
  let p0 = s1cd_lit_gs_err(b) in
  let p1 = code_kind == 1 ? (p0 + s1cd_lit_e_depth(b + p0)) :
           code_kind == 2 ? (p0 + s1cd_lit_e_limit(b + p0)) :
           code_kind == 3 ? (p0 + s1cd_lit_e_cycle(b + p0)) :
           code_kind == 4 ? (p0 + s1cd_lit_e_miss_file(b + p0)) :
           code_kind == 5 ? (p0 + s1cd_lit_e_miss_imp(b + p0)) :
           code_kind == 6 ? (p0 + s1cd_lit_e_unknown(b + p0)) :
           code_kind == 7 ? (p0 + s1cd_lit_e_unknown(b + p0)) :
           (p0 + s1cd_lit_e_ioread(b + p0)) in
  let p2 = sbuf_byte(b, p1, 124) in
  let p3 = sbuf_cstr(b, p2, file) in
  let p4 = sbuf_byte(b, p3, 58) in
  let p5 = sbuf_u64(b, p4, line > 0 ? line : 1, tmp) in
  let p6 = sbuf_byte(b, p5, 58) in
  let p7 = sbuf_u64(b, p6, col > 0 ? col : 1, tmp) in
  let p8 = sbuf_byte(b, p7, 124) in
  let p9 = code_kind == 1 ? (p8 + s1cd_lit_h_depth(b + p8)) :
           code_kind == 2 ? (p8 + s1cd_lit_h_limit(b + p8)) :
           code_kind == 3 ? (p8 + s1cd_lit_h_cycle(b + p8)) :
           code_kind == 4 ? (p8 + s1cd_lit_h_miss_file(b + p8)) :
           code_kind == 5 ? (p8 + s1cd_lit_h_miss_imp(b + p8)) :
           code_kind == 6 ? (p8 + s1cd_lit_h_unknown(b + p8)) :
           code_kind == 7 ? (p8 + s1cd_lit_h_mdeps(b + p8)) :
           (p8 + s1cd_lit_h_ioread(b + p8)) in
  let p10 = sbuf_byte(b, p9, 10) in
  let _w = write_all(2, b, p10) in
  let _ef = db_wr_u64_le(s1cd_o_hdr(m), 40, 1) in
  -1 + ((_w + _ef) & 0);

// ---- file I/O (O_NOFOLLOW) ----
effect(mmap, openat, read, close, fstat)
fn read_loop_step(st:int, _i:int, fd:int, buf:int, target:int) -> int =
  st < 0 ? st :
  st >= target ? st :
  let rem = target - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sys_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);

effect(mmap, openat, read, close, fstat)
fn s1cd_read_file_raw(m:int, path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = db_rd_u64_le(st, 48) in
  sz > cap ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(read_loop_step, 1024, 0, fd, buf, sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  got != sz ? (-2003 + (_cl & 0)) :
  sz + (_cl & 0);

effect(openat, close)
fn s1cd_file_exists_nofollow(path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? 0 : (1 + (sys_close(fd) & 0));

// ---- std/manifest.tsv loader ----
effect(mmap)
fn scan_nl_step(pos:int, _i:int, buf:int, n:int) -> int =
  pos >= n ? n : (buf_byte(buf, pos) == 10 ? pos : pos + 1);
effect(mmap)
fn s1cd_scan_tab_step(pos:int, _i:int, buf:int, n:int) -> int =
  pos >= n ? n : (buf_byte(buf, pos) == 9 ? pos : pos + 1);
effect(mmap)
fn s1cd_ltrim_step(pos:int, _i:int, buf:int, end:int) -> int =
  pos >= end ? end :
  let c = buf_byte(buf, pos) in
  (c == 32 || c == 9) ? pos + 1 : pos;
effect(mmap)
fn s1cd_rtrim_step(pos:int, _i:int, buf:int, start:int) -> int =
  pos <= start ? start :
  let c = buf_byte(buf, pos - 1) in
  (c == 32 || c == 9 || c == 13) ? pos - 1 : pos;

effect(mmap)
fn s1cd_parse_man_line_step(pos:int, _i:int, m:int, mlen:int) -> int =
  let h = s1cd_o_hdr(m) in
  let cnt = db_rd_u64_le(h, 0) in
  (pos >= mlen || cnt >= 1024) ? mlen :
  let man = s1cd_o_man(m) in
  let le0 = iterate(scan_nl_step, 1024, pos, man, mlen) in
  let next_pos = le0 < mlen ? le0 + 1 : mlen in
  let ls = iterate(s1cd_ltrim_step, 64, pos, man, le0) in
  let le = iterate(s1cd_rtrim_step, 64, le0, man, ls) in
  (ls >= le || buf_byte(man, ls) == 35) ? next_pos :
  // Field 0: id
  let f0e = iterate(s1cd_scan_tab_step, 128, ls, man, le) in
  f0e >= le ? next_pos :
  // Field 1: path
  let f1s = f0e + 1 in
  let f1e = iterate(s1cd_scan_tab_step, 256, f1s, man, le) in
  let rec = s1cd_o_std(m) + cnt * 512 in
  let l0 = (f0e - ls) < 63 ? (f0e - ls) : 63 in
  let _c0 = mem_copy(rec, man + ls, l0) in
  let _z0 = buf_set_byte(rec, l0, 0) in
  let l1 = (f1e - f1s) < 159 ? (f1e - f1s) : 159 in
  let _c1 = mem_copy(rec + 64, man + f1s, l1) in
  let _z1 = buf_set_byte(rec + 64, l1, 0) in
  // Skip field 2 & 3 to reach field 4 (deps)
  let f2s = f1e < le ? f1e + 1 : le in
  let f2e = f2s < le ? iterate(s1cd_scan_tab_step, 256, f2s, man, le) : le in
  let f3s = f2e < le ? f2e + 1 : le in
  let f3e = f3s < le ? iterate(s1cd_scan_tab_step, 256, f3s, man, le) : le in
  let f4s = f3e < le ? f3e + 1 : le in
  let f4e = f4s < le ? iterate(s1cd_scan_tab_step, 256, f4s, man, le) : le in
  let _d = f4s < le ?
    (let l4 = (f4e - f4s) < 255 ? (f4e - f4s) : 255 in
     (mem_copy(rec + 224, man + f4s, l4) + buf_set_byte(rec + 224, l4, 0)) & 0) :
    ((buf_set_byte(rec + 224, 0, 45) + buf_set_byte(rec + 224, 1, 0)) & 0) in
  let _wc = db_wr_u64_le(h, 0, cnt + 1) in
  next_pos + ((_c0 + _z0 + _c1 + _z1 + _d + _wc) & 0);

effect(mmap)
fn find_sub_step(found:int, i:int, s:int, slen:int, sub:int, sublen:int) -> int =
  found >= 0 ? found :
  (i + sublen > slen) ? -1 :
  (s1cd_cstr_prefix(s + i, sub) == 1 ? i : -1);

effect(mmap)
fn s1cd_derive_root_from_argv0(m:int) -> int =
  let a0 = cli_argv_ptr(0) in
  let slen = bslice_cstr_len(a0, 4096) in
  let seg = s1cd_o_pbuf2(m) in
  let sublen = s1cd_lit_selfhost_seg(seg) - 1 in
  let idx = slen >= sublen ? iterate(find_sub_step, slen - sublen + 1, -1, a0, slen, seg + (sublen & 0), sublen) : -1 in
  let dst = s1cd_o_root(m) in
  idx > 0 ?
    (let _c = mem_copy(dst, a0, idx) in
     let _z = buf_set_byte(dst, idx, 0) in
     (_c + _z) & 0) :
    ((buf_set_byte(dst, 0, 46) + buf_set_byte(dst, 1, 0)) & 0);

effect(mmap, openat, read, close, fstat)
fn s1cd_load_std_manifest(m:int) -> int =
  let h = s1cd_o_hdr(m) in
  db_rd_u64_le(h, 8) == 1 ? (db_rd_u64_le(h, 0) > 0 ? 1 : 0) :
  let _wl = db_wr_u64_le(h, 8, 1) in
  let _dr = s1cd_derive_root_from_argv0(m) in
  let mp = s1cd_o_pbuf(m) in
  let _mp = s1cd_lit_std_man(mp) in
  let mlen0 = s1cd_cstr_join_norm(m, s1cd_o_pbuf2(m), s1cd_o_root(m) + (_dr & 0), mp + (_mp & 0)) in
  let r0 = s1cd_read_file_raw(m, s1cd_o_pbuf2(m) + (mlen0 & 0), s1cd_o_man(m), 262143) in
  let _fb = r0 < 0 ? ((buf_set_byte(s1cd_o_root(m), 0, 46) + buf_set_byte(s1cd_o_root(m), 1, 0)) & 0) : 0 in
  let mlen = r0 >= 0 ? r0 : s1cd_read_file_raw(m, mp + (_mp & 0), s1cd_o_man(m), 262143) in
  mlen < 0 ? (0 + ((_wl + _dr + _fb) & 0)) :
  let _z = buf_set_byte(s1cd_o_man(m), mlen, 0) in
  let _p = iterate(s1cd_parse_man_line_step, 2048, 0, m, mlen + (_z & 0)) in
  1 + ((_wl + _dr + _fb + _z + _p) & 0);

effect(mmap)
fn s1cd_find_std_step(found:int, i:int, m:int, mod_id:int) -> int =
  found >= 0 ? found : (cstr_eq(s1cd_o_std(m) + i * 512, mod_id) == 1 ? i : -1);
effect(mmap)
fn s1cd_find_std_entry(m:int, mod_id:int) -> int =
  let cnt = db_rd_u64_le(s1cd_o_hdr(m), 0) in
  cnt <= 0 ? -1 : iterate(s1cd_find_std_step, cnt, -1, m, mod_id);

effect(mmap)
fn find_mod_step(found:int, i:int, m:int, path:int) -> int =
  found >= 0 ? found : (cstr_eq(o_mods(m) + i * 520, path) == 1 ? i : -1);
effect(mmap)
fn s1cd_find_or_add_mod(m:int, path:int) -> int =
  let h = s1cd_o_hdr(m) in
  let cnt = db_rd_u64_le(h, 16) in
  let ex = cnt > 0 ? iterate(find_mod_step, cnt, -1, m, path) : -1 in
  ex >= 0 ? ex :
  cnt >= 1024 ? -1 :
  let rec = o_mods(m) + cnt * 520 in
  let _cp = s1cd_cstr_copy(rec, path, 512) in
  let _ws = db_wr_u64_le(rec, 512, 0) in
  let _wc = db_wr_u64_le(h, 16, cnt + 1) in
  cnt + ((_cp + _ws + _wc) & 0);

// ---- import line parser ----
effect(mmap)
fn s1cd_find_cmt_step(end_out:int, k:int, line:int, lim:int) -> int =
  end_out < lim ? end_out :
  (buf_byte(line, k) == 47 && buf_byte(line, k + 1) == 47) ? k : end_out;

effect(mmap)
fn s1cd_parse_import_line(line:int, len:int, spec_out:int, tmp:int) -> int =
  // Returns col (1-based) if matched, 0 otherwise
  let i0 = iterate(s1cd_ltrim_step, 64, 0, line, len) in
  i0 + 7 > len ? 0 :
  (buf_byte(line, i0) == 105 && buf_byte(line, i0 + 1) == 109 &&
   buf_byte(line, i0 + 2) == 112 && buf_byte(line, i0 + 3) == 111 &&
   buf_byte(line, i0 + 4) == 114 && buf_byte(line, i0 + 5) == 116 &&
   (buf_byte(line, i0 + 6) == 32 || buf_byte(line, i0 + 6) == 9)) ?
    (let col = i0 + 1 in
     let i1 = iterate(s1cd_ltrim_step, 64, i0 + 6, line, len) in
     let end0 = (len - i1) > 1 ? iterate(s1cd_find_cmt_step, len - i1 - 1, len, line + i1, len) : len in
     let end1 = iterate(s1cd_rtrim_step, 64, end0, line, i1) in
     let end2 = (end1 > i1 && buf_byte(line, end1 - 1) == 59) ?
       iterate(s1cd_rtrim_step, 64, end1 - 1, line, i1) : end1 in
     let is_q = (end2 >= i1 + 2 &&
                 ((buf_byte(line, i1) == 34 && buf_byte(line, end2 - 1) == 34) ||
                  (buf_byte(line, i1) == 39 && buf_byte(line, end2 - 1) == 39))) ? 1 : 0 in
     let s = is_q == 1 ? i1 + 1 : i1 in
     let e = is_q == 1 ? end2 - 1 : end2 in
     let slen = e > s ? (e - s) : 0 in
     slen == 0 ? 0 :
     let k = slen < 255 ? slen : 255 in
     let _c = mem_copy(spec_out, line + s, k) in
     let _z = buf_set_byte(spec_out, k, 0) in
     col + ((_c + _z) & 0)) : 0;

// ---- explicit-stack DFS resolver ----
effect(mmap)
fn s1cd_ch_ptr(m:int, depth_idx:int, cidx:int) -> int =
  o_ch(m) + (depth_idx * 32 + cidx) * 768;

effect(mmap)
fn s1cd_add_mdep_step(st:int, _i:int, m:int, dm:int, frame:int, sidx:int) -> int =
  // st: dpos
  let pos = st in
  let c0 = buf_byte(dm, pos) in
  c0 == 0 ? pos :
  let p1 = (c0 == 32 || c0 == 9 || c0 == 44) ? pos + 1 : pos in
  buf_byte(dm, p1) == 0 ? p1 :
  (c0 == 32 || c0 == 9 || c0 == 44) ? p1 :
  let pe = iterate(scan_nl_step, 64, p1, dm, 255) in
  // scan until comma or NUL
  let cc = db_rd_u64_le(frame, 600) in
  p1;

effect(mmap, openat, read, close, fstat)
fn s1cd_scan_src_line_step(st:int, _i:int, m:int, flen:int, frame:int, sidx:int, dir_p:int) -> int =
  // st: pos (bits 0..31) | lno (bits 32..63)
  let pos = st & 4294967295 in
  let lno = (st >> 32) + 1 in
  pos >= flen ? st :
  let fb = o_fbuf(m) in
  let le = iterate(scan_nl_step, 4096, pos, fb, flen) in
  let next_pos = le < flen ? le + 1 : flen in
  let cc = db_rd_u64_le(frame, 600) in
  let spec = s1cd_o_spec(m) in
  let col = (cc < 32) ? s1cd_parse_import_line(fb + pos, le - pos, spec, o_tmp(m)) : 0 in
  let _add = col > 0 ?
    (let ch = s1cd_ch_ptr(m, sidx, cc) in
     let pfx = s1cd_o_pbuf(m) in
     let _pl = s1cd_lit_std_pfx(pfx) in
     let is_std = s1cd_cstr_prefix(spec, pfx + (_pl & 0)) in
     is_std == 1 ?
       (s1cd_load_std_manifest(m) == 0 ? s1cd_emit_gs_err(m, 4, pfx, 1, 1) :
        let se = s1cd_find_std_entry(m, spec) in
        se < 0 ? s1cd_emit_gs_err(m, 6, frame, lno, col) :
        let _jn = s1cd_cstr_join_norm(m, ch, s1cd_o_root(m), s1cd_o_std(m) + se * 512 + 64) in
        let _cs = s1cd_cstr_copy(ch + 512, spec, 64) in
        let _wl = db_wr_u64_le(ch, 576, lno) in
        let _wc = db_wr_u64_le(ch, 584, col) in
        let _wn = db_wr_u64_le(frame, 600, cc + 1) in
        (_jn + _cs + _wl + _wc + _wn) & 0) :
       (let _jn = s1cd_cstr_join_norm(m, ch, dir_p, spec) in
        let _zs = buf_set_byte(ch + 512, 0, 0) in
        let _wl = db_wr_u64_le(ch, 576, lno) in
        let _wc = db_wr_u64_le(ch, 584, col) in
        let _wn = db_wr_u64_le(frame, 600, cc + 1) in
        (_jn + _zs + _wl + _wc + _wn) & 0)) : 0 in
  db_rd_u64_le(s1cd_o_hdr(m), 40) != 0 ? flen : (next_pos | (lno << 32) + (_add & 0));

effect(mmap, openat, read, write, close, fstat)
fn s1cd_dfs_step(acc:int, _i:int, m:int) -> int =
  let h = s1cd_o_hdr(m) in
  db_rd_u64_le(h, 40) != 0 ? acc :
  let top = db_rd_u64_le(h, 32) in
  top <= 0 ? acc :
  let sidx = top - 1 in
  let frame = s1cd_o_stk(m) + sidx * 1024 in
  let stage = db_rd_u64_le(frame, 592) in
  stage == 0 ?
    (let midx = db_rd_u64_le(frame, 576) in
     let _ws = db_wr_u64_le(o_mods(m) + midx * 520, 512, 1) in
     let flen = s1cd_read_file_raw(m, frame, o_fbuf(m), fbuf_cap()) in
     flen < 0 ? s1cd_emit_gs_err(m, 8, frame, 1, 1) :
     let dir_p = o_tmp(m) + 2048 in
     let _dn = s1cd_cstr_dirname(dir_p, frame) in
     let _sc = flen > 0 ? iterate(s1cd_scan_src_line_step, 4096, 0, m, flen, frame, sidx, dir_p + (_dn & 0)) : 0 in
     let _st = db_wr_u64_le(frame, 592, 1) in
     let _ci = db_wr_u64_le(frame, 608, 0) in
     acc + ((_ws + _sc + _st + _ci) & 0)) :
    (let ccnt = db_rd_u64_le(frame, 600) in
     let cidx = db_rd_u64_le(frame, 608) in
     cidx >= ccnt ?
       (let midx = db_rd_u64_le(frame, 576) in
        let _wd = db_wr_u64_le(o_mods(m) + midx * 520, 512, 2) in
        let oc = db_rd_u64_le(h, 24) in
        let _wo = oc < 1024 ? (db_wr_u64_le(s1cd_o_order(m), oc * 8, midx) + db_wr_u64_le(h, 24, oc + 1)) & 0 : 0 in
        let _wt = db_wr_u64_le(h, 32, top - 1) in
        acc + ((_wd + _wo + _wt) & 0)) :
       (let _wi = db_wr_u64_le(frame, 608, cidx + 1) in
        let ch = s1cd_ch_ptr(m, sidx, cidx) in
        let depth = db_rd_u64_le(frame, 584) in
        let cl = db_rd_u64_le(ch, 576) in
        let ccol = db_rd_u64_le(ch, 584) in
        depth + 1 > 32 ? s1cd_emit_gs_err(m, 1, frame, cl, ccol) :
        let nmidx = s1cd_find_or_add_mod(m, ch) in
        nmidx < 0 ? s1cd_emit_gs_err(m, 2, frame, cl, ccol) :
        let nst = db_rd_u64_le(o_mods(m) + nmidx * 520, 512) in
        nst == 2 ? (acc + (_wi & 0)) :
        nst == 1 ? s1cd_emit_gs_err(m, 3, frame, cl, ccol) :
        s1cd_file_exists_nofollow(ch) == 0 ? s1cd_emit_gs_err(m, 5, frame, cl, ccol) :
        top >= 40 ? s1cd_emit_gs_err(m, 1, frame, cl, ccol) :
        (let nf = s1cd_o_stk(m) + top * 1024 in
         let _cp = s1cd_cstr_copy(nf, ch, 512) in
         let _cs = s1cd_cstr_copy(nf + 512, ch + 512, 64) in
         let _wm = db_wr_u64_le(nf, 576, nmidx) in
         let _wd = db_wr_u64_le(nf, 584, depth + 1) in
         let _ws = db_wr_u64_le(nf, 592, 0) in
         let _wc = db_wr_u64_le(nf, 600, 0) in
         let _wci = db_wr_u64_le(nf, 608, 0) in
         let _wt = db_wr_u64_le(h, 32, top + 1) in
         acc + ((_wi + _cp + _cs + _wm + _wd + _ws + _wc + _wci + _wt) & 0))));

effect(mmap)
fn s1cd_emit_deps_step(pos:int, i:int, m:int, entry_norm:int) -> int =
  let midx = db_rd_u64_le(s1cd_o_order(m), i * 8) in
  let path = o_mods(m) + midx * 520 in
  cstr_eq(path, entry_norm) == 1 ? pos :
  let p1 = sbuf_cstr(o_out(m), pos, path) in
  sbuf_byte(o_out(m), p1, 10);

effect(mmap, openat, read, write, close, fstat)
fn cmd_list_deps(m:int, src:int) -> int =
  let h = s1cd_o_hdr(m) in
  let _hz = mem_zero(h, 64) in
  let entry_norm = s1cd_o_entry(m) + (_hz & 0) in
  let _en = s1cd_cstr_norm_path(m, entry_norm, src) in
  let en_p = entry_norm + (_en & 0) in
  let emidx = s1cd_find_or_add_mod(m, en_p) in
  emidx < 0 ? (s1cd_emit_gs_err(m, 2, src, 1, 1) & 0) + 1 :
  s1cd_file_exists_nofollow(en_p) == 0 ? (s1cd_emit_gs_err(m, 4, src, 1, 1) & 0) + 1 :
  let f0 = s1cd_o_stk(m) in
  let _cp = s1cd_cstr_copy(f0, en_p, 512) in
  let _z0 = buf_set_byte(f0 + 512, 0, 0) in
  let _wm = db_wr_u64_le(f0, 576, emidx) in
  let _wd = db_wr_u64_le(f0, 584, 0) in
  let _ws = db_wr_u64_le(f0, 592, 0) in
  let _wc = db_wr_u64_le(f0, 600, 0) in
  let _wci = db_wr_u64_le(f0, 608, 0) in
  let _wt = db_wr_u64_le(h, 32, 1) in
  let _run = iterate(s1cd_dfs_step, 2048, 0, m) in
  let _dep = (_hz + _en + _cp + _z0 + _wm + _wd + _ws + _wc + _wci + _wt + _run) & 0 in
  db_rd_u64_le(h, 40) != 0 ? (1 + _dep) :
  let oc = db_rd_u64_le(h, 24) in
  let out_len = oc > 0 ? iterate(s1cd_emit_deps_step, oc, 0, m, entry_norm) : 0 in
  let _w = out_len > 0 ? write_all(1, o_out(m), out_len) : 0 in
  0 + ((_w + _dep) & 0);

effect(mmap)
fn b_has_byte_step(acc:int, i:int, p:int, n:int, target:int) -> int =
  acc != 0 || i >= n ? acc : (buf_byte(p, i) == target ? 1 : 0);

effect(mmap)
fn b_has_byte(p:int, n:int, target:int) -> int =
  n <= 0 ? 0 : iterate(b_has_byte_step, n, 0, p, n, target);

effect(mmap)
fn b_trim_lead_step(acc:int, i:int, p:int, n:int) -> int =
  acc < i || i >= n ? acc :
  let c = buf_byte(p, i) in
  (c == 32 || c == 9) ? acc + 1 : acc;

effect(mmap)
fn b_trim_lead(p:int, n:int) -> int =
  n <= 0 ? 0 : iterate(b_trim_lead_step, n, 0, p, n);

effect(mmap)
fn b_is_fn_open(p:int, n:int) -> int =
  n < 4 ? 0 :
  (buf_byte(p, 0) == 102 && buf_byte(p, 1) == 110 && buf_byte(p, 2) == 32 && b_has_byte(p, n, 40) == 1 && (b_has_byte(p, n, 41) == 0 || b_has_byte(p, n, 61) == 0)) ? 1 : 0;

effect(mmap)
fn b_is_node_attr(p:int, n:int) -> int =
  n < 6 ? 0 :
  (buf_byte(p, 0) == 110 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 100 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 40) ? 1 : 0;

effect(mmap)
fn b_is_law_open(p:int, n:int) -> int =
  (n >= 5 && buf_byte(p, 0) == 108 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 119 && buf_byte(p, 3) == 32) ? 1 :
  (n >= 6 && buf_byte(p, 0) == 101 && buf_byte(p, 1) == 110 && buf_byte(p, 2) == 117 && buf_byte(p, 3) == 109 && buf_byte(p, 4) == 32) ? 1 :
  (n >= 10 && buf_byte(p, 0) == 116 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 112 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 103 && buf_byte(p, 7) == 121 && buf_byte(p, 8) == 32) ? 1 :
  (n >= 9 && buf_byte(p, 0) == 109 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 104 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 110 && buf_byte(p, 6) == 101 && buf_byte(p, 7) == 32) ? 1 : 0;

effect(mmap)
fn b_is_contract_line(p:int, n:int) -> int =
  (n >= 8 && buf_byte(p, 0) == 101 && buf_byte(p, 1) == 110 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 117 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 115 && buf_byte(p, 7) == 32) ? 1 :
  (n >= 9 && buf_byte(p, 0) == 114 && buf_byte(p, 1) == 101 && buf_byte(p, 2) == 113 && buf_byte(p, 3) == 117 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 114 && buf_byte(p, 6) == 101 && buf_byte(p, 7) == 115 && buf_byte(p, 8) == 32) ? 1 : 0;

effect(mmap, write)
fn s1cd_emit_bundle_line_step(pos:int, _i:int, m:int, flen:int, out_fd:int) -> int =
  pos >= flen ? flen :
  let fb = o_fbuf(m) in
  let le = iterate(scan_nl_step, 4096, pos, fb, flen) in
  let next_pos = le < flen ? le + 1 : flen in
  let raw_len = le - pos in
  let llen = (raw_len > 0 && buf_byte(fb + pos, raw_len - 1) == 13) ? raw_len - 1 : raw_len in
  let lp = fb + pos in
  let col = s1cd_parse_import_line(lp, llen, s1cd_o_spec(m), o_tmp(m)) in
  col > 0 ? next_pos :
  let st_p = s1cd_o_hdr(m) + 48 in
  let lw_p = s1cd_o_hdr(m) + 49 in
  let lw = buf_byte(lw_p, 0) in
  lw == 1 ?
    (let _c0 = buf_set_byte(o_tmp(m), 0, 47) in
     let _c1 = buf_set_byte(o_tmp(m), 1, 47) in
     let _c2 = buf_set_byte(o_tmp(m), 2, 32) in
     let _wc = write_all(out_fd, o_tmp(m) + ((_c0 + _c1 + _c2) & 0), 3) in
     let _wl = write_all(out_fd, lp, next_pos - pos) in
     let _s = b_has_byte(lp, llen, 125) == 1 ? buf_set_byte(lw_p, 0, 0) : 0 in
     next_pos + ((_wc + _wl + _s) & 0)) :
  let st = buf_byte(st_p, 0) in
  st == 0 ?
    (b_is_node_attr(lp, llen) == 1 ?
      (let _c0 = buf_set_byte(o_tmp(m), 0, 47) in
       let _c1 = buf_set_byte(o_tmp(m), 1, 47) in
       let _c2 = buf_set_byte(o_tmp(m), 2, 32) in
       let _wc = write_all(out_fd, o_tmp(m) + ((_c0 + _c1 + _c2) & 0), 3) in
       let _wl = write_all(out_fd, lp, next_pos - pos) in
       next_pos + ((_wc + _wl) & 0)) :
     b_is_law_open(lp, llen) == 1 ?
      (let _c0 = buf_set_byte(o_tmp(m), 0, 47) in
       let _c1 = buf_set_byte(o_tmp(m), 1, 47) in
       let _c2 = buf_set_byte(o_tmp(m), 2, 32) in
       let _wc = write_all(out_fd, o_tmp(m) + ((_c0 + _c1 + _c2) & 0), 3) in
       let _wl = write_all(out_fd, lp, next_pos - pos) in
       let _s = b_has_byte(lp, llen, 125) == 0 ? buf_set_byte(lw_p, 0, 1) : 0 in
       next_pos + ((_wc + _wl + _s) & 0)) :
     b_is_fn_open(lp, llen) == 1 ?
      (let _w = write_all(out_fd, lp, llen) in
       let _s = buf_set_byte(st_p, 0, b_has_byte(lp, llen, 41) == 1 ? 2 : 1) in
       next_pos + ((_w + _s) & 0)) :
      (let _w = write_all(out_fd, lp, next_pos - pos) in
       next_pos + (_w & 0))) :
  let off = b_trim_lead(lp, llen) in
  let tp = lp + off in
  let tlen = llen - off in
  let c0 = tlen > 0 ? buf_byte(tp, 0) : 0 in
  let need_sp = (st == 2 || c0 == 61) ? 1 : 0 in
  let _ws = need_sp == 1 ? (let _b = buf_set_byte(o_tmp(m), 0, 32) in write_all(out_fd, o_tmp(m) + (_b & 0), 1)) : 0 in
  let _wt = tlen > 0 ? write_all(out_fd, tp, tlen) : 0 in
  let done = (b_is_contract_line(tp, tlen) == 1) ? 0 : ((c0 == 61 || (b_has_byte(tp, tlen, 61) == 1 && b_has_byte(tp, tlen, 62) == 1)) ? 1 : 0) in
  done == 1 ?
    (let _nb = buf_set_byte(o_tmp(m), 0, 10) in
     let _wn = write_all(out_fd, o_tmp(m) + (_nb & 0), 1) in
     let _s = buf_set_byte(st_p, 0, 0) in
     next_pos + ((_ws + _wt + _wn + _s) & 0)) :
    (let nxt = b_has_byte(tp, tlen, 41) == 1 ? 2 : st in
     let _s = buf_set_byte(st_p, 0, nxt) in
     next_pos + ((_ws + _wt + _s) & 0));

effect(mmap, openat, read, write, close, fstat)
fn s1cd_emit_bundle_path(m:int, path:int, out_fd:int) -> int =
  let flen = s1cd_read_file_raw(m, path, o_fbuf(m), fbuf_cap()) in
  flen < 0 ? s1cd_emit_gs_err(m, 8, path, 1, 1) :
  let _sz = buf_set_byte(s1cd_o_hdr(m) + 48, 0, 0) + buf_set_byte(s1cd_o_hdr(m) + 49, 0, 0) in
  let _wl = flen > 0 ? iterate(s1cd_emit_bundle_line_step, 16384, 0, m, flen, out_fd) : 0 in
  let _nlb = buf_set_byte(o_tmp(m), 0, 10) in
  let _wnl = write_all(out_fd, o_tmp(m) + (_nlb & 0), 1) in
  0 + ((_sz + _wl + _wnl) & 0);

effect(mmap, openat, read, write, close, fstat)
fn s1cd_emit_cli_deps_step(acc:int, i:int, m:int, out_fd:int, argc:int) -> int =
  acc < 0 ? acc :
  let idx = 4 + i * 2 in
  idx + 1 >= argc ? acc :
  let t = o_tmp(m) in
  let _ld = s1cd_lit_flag_dep(t) in
  cstr_eq(cli_argv_ptr(idx), t + (_ld & 0)) == 1 ?
    s1cd_emit_bundle_path(m, cli_argv_ptr(idx + 1), out_fd) + (acc & 0) :
    acc;

effect(mmap, openat, read, write, close, fstat)
fn s1cd_emit_bundle_mod_step(acc:int, i:int, m:int, out_fd:int) -> int =
  acc < 0 ? acc :
  let midx = db_rd_u64_le(s1cd_o_order(m), i * 8) in
  let path = o_mods(m) + midx * 520 in
  s1cd_emit_bundle_path(m, path, out_fd) + (acc & 0);

effect(mmap, openat, read, write, close, fstat)
fn s1cd_cmd_bundle(m:int, src:int, out_path:int, argc:int) -> int =
  let h = s1cd_o_hdr(m) in
  let _hz = mem_zero(h, 64) in
  let entry_norm = s1cd_o_entry(m) + (_hz & 0) in
  let _en = s1cd_cstr_norm_path(m, entry_norm, src) in
  let en_p = entry_norm + (_en & 0) in
  let emidx = s1cd_find_or_add_mod(m, en_p) in
  emidx < 0 ? (s1cd_emit_gs_err(m, 2, src, 1, 1) & 0) + 1 :
  s1cd_file_exists_nofollow(en_p) == 0 ? (s1cd_emit_gs_err(m, 4, src, 1, 1) & 0) + 1 :
  let f0 = s1cd_o_stk(m) in
  let _cp = s1cd_cstr_copy(f0, en_p, 512) in
  let _z0 = buf_set_byte(f0 + 512, 0, 0) in
  let _wm = db_wr_u64_le(f0, 576, emidx) in
  let _wd = db_wr_u64_le(f0, 584, 0) in
  let _ws = db_wr_u64_le(f0, 592, 0) in
  let _wc = db_wr_u64_le(f0, 600, 0) in
  let _wci = db_wr_u64_le(f0, 608, 0) in
  let _wt = db_wr_u64_le(h, 32, 1) in
  let _run = iterate(s1cd_dfs_step, 2048, 0, m) in
  let _dep = (_hz + _en + _cp + _z0 + _wm + _wd + _ws + _wc + _wci + _wt + _run) & 0 in
  db_rd_u64_le(h, 40) != 0 ? (1 + _dep) :
  let out_fd = sys_openat(-100, out_path, 577, 420) in
  out_fd < 0 ? (s1cd_emit_gs_err(m, 8, out_path, 1, 1) & 0) + 1 :
  let ndep = argc >= 6 ? (argc - 4) / 2 : 0 in
  let oc = db_rd_u64_le(h, 24) in
  let er = oc > 0 ? s1cd_emit_bundle_mod_step(0, oc - 1, m, out_fd) : 0 in
  let dr = er < 0 ? er : (ndep > 0 ? iterate(s1cd_emit_cli_deps_step, ndep, 0, m, out_fd, argc) : 0) in
  let br = dr < 0 ? dr : (oc > 1 ? iterate(s1cd_emit_bundle_mod_step, oc - 1, 0, m, out_fd) : 0) in
  let _cl = sys_close(out_fd) in
  (br < 0 ? 1 : 0) + ((_cl + _dep + er + dr) & 0);

// ---- main ----
// Stage 2.2: --diag=json hook and Linux signal syscall bindings contract (gs_rt_proc.s parity).
effect(mmap)
fn s1cd_db_lit_diag_json(b:int) -> int =
  11 + ((db_wr_u64_le(b, 0, 7655388609677372717) +
         buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 111) +
         buf_set_byte(b, 10, 110) + buf_set_byte(b, 11, 0)) & 0);

effect(mmap)
fn s1cd_db_is_diag_json(ptr:int, tmp:int) -> int =
  cstr_eq(ptr, tmp + (s1cd_db_lit_diag_json(tmp) & 0));

fn s1cd_db_sys_rt_sigprocmask_nr() -> int = 14;
fn s1cd_db_sys_signalfd4_nr() -> int = 289;
fn s1cd_db_signal_fd_flags(cloexec:int, nonblock:int) -> int =
  (cloexec == 1 ? 524288 : 0) | (nonblock == 1 ? 2048 : 0);
fn s1cd_db_signal_bindings_ready() -> int =
  (s1cd_db_sys_rt_sigprocmask_nr() == 14 && s1cd_db_sys_signalfd4_nr() == 289 && s1cd_db_signal_fd_flags(1, 1) == 526336) ? 1 : 0;

effect(mmap, openat, read, write, close, fstat, exit_group)
fn db_main(argc_in:int) -> int =
  let m = sys_mmap_rw(16777216) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let t = o_tmp(m) in
  argc < 2 ?
    (let _w = write_all(2, o_out(m), lit_usage_ld(o_out(m))) in sys_exit(2 + (_w & 0))) :
  cstr_eq(cli_argv_ptr(1), t + (s1cd_lit_cmd_list_deps(t) & 0)) == 1 ?
    (argc < 3 ?
      (let _w = write_all(2, o_out(m), lit_usage_ld(o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_list_deps(m, cli_argv_ptr(2)))) :
  cstr_eq(cli_argv_ptr(1), t + (lit_cmd_bundle(t) & 0)) == 1 ?
    (argc < 4 ?
      (let _w = write_all(2, o_out(m), lit_usage_ld(o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(s1cd_cmd_bundle(m, cli_argv_ptr(2), cli_argv_ptr(3), argc))) :
  (let b = o_out(m) in
   let p0 = s1cd_lit_unk_pfx(b) in
   let p1 = sbuf_cstr(b, p0, cli_argv_ptr(1)) in
   let p2 = p1 + s1cd_lit_unk_sfx(b + p1) in
   let _w = write_all(2, b, p2) in sys_exit(2 + (_w & 0)));

// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs


// ---- string literals ----
effect(mmap)
fn s1cd_lit_cmd_verify_stack(b:int) -> int =
  15 + ((wr_u64_le(b, 0, 8747795266263199021) + wr_u64_le(b, 8, 118074580955949)) & 0);

effect(mmap)
fn s1cd_lit_cmd_doctor(b:int) -> int =
  9 + ((wr_u64_le(b, 0, 8245937413158087981) + wr_u64_le(b, 8, 0)) & 0);

effect(mmap)
fn s1cd_lit_cmd_json(b:int) -> int =
  7 + ((wr_u64_le(b, 0, 121424956763437)) & 0);

effect(mmap)
fn s1cd_lit_cmd_sha256(b:int) -> int =
  9 + ((wr_u64_le(b, 0, 3906083645759368493) + wr_u64_le(b, 8, 0)) & 0);

effect(mmap)
fn s1cd_lit_cmd_check_elf64(b:int) -> int =
  14 + ((wr_u64_le(b, 0, 3272818841408974125) + wr_u64_le(b, 8, 224250981477)) & 0);

effect(mmap)
fn s1cd_lit_launcher(b:int) -> int =
  36 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 7959375034532980527) + wr_u64_le(b, 24, 3328846629823670371) + wr_u64_le(b, 32, 6712421)) & 0);

effect(mmap)
fn s1cd_lit_s1(b:int) -> int =
  59 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7578825225730879347) + wr_u64_le(b, 32, 8751179571793327726) + wr_u64_le(b, 40, 8243105109760107053) + wr_u64_le(b, 48, 7290897292518321197) + wr_u64_le(b, 56, 26220)) & 0);

effect(mmap)
fn s1cd_lit_s2(b:int) -> int =
  60 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7578825225730879347) + wr_u64_le(b, 32, 8751179571793327726) + wr_u64_le(b, 40, 7311150271015776813) + wr_u64_le(b, 48, 3348555440025513330) + wr_u64_le(b, 56, 6712421)) & 0);

effect(mmap)
fn s1cd_lit_s3(b:int) -> int =
  51 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 8083227348857742706) + wr_u64_le(b, 32, 8245937412990726002) + wr_u64_le(b, 40, 7290897292518321197) + wr_u64_le(b, 48, 26220)) & 0);

effect(mmap)
fn s1cd_lit_s4(b:int) -> int =
  49 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7290593814440535410) + wr_u64_le(b, 32, 7795012310119246189) + wr_u64_le(b, 40, 7380385139617263209) + wr_u64_le(b, 48, 0)) & 0);

effect(mmap)
fn s1cd_lit_s5(b:int) -> int =
  52 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 3271150899650719279) + wr_u64_le(b, 24, 7290593814440535410) + wr_u64_le(b, 32, 7308056219404297836) + wr_u64_le(b, 40, 3348555440025513330) + wr_u64_le(b, 48, 6712421)) & 0);

effect(mmap)
fn s1cd_lit_usage_sha(b:int) -> int =
  40 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 2334672638660800607) + wr_u64_le(b, 24, 3906083645759368493) + wr_u64_le(b, 32, 738138905234521120)) & 0);

effect(mmap)
fn s1cd_lit_usage_elf(b:int) -> int =
  45 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 2334672638660800607) + wr_u64_le(b, 24, 3272818841408974125) + wr_u64_le(b, 32, 7366798499094359141) + wr_u64_le(b, 40, 43996507241)) & 0);

effect(mmap)
fn s1cd_lit_usage_main(b:int) -> int =
  330 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 8243124629378113641) + wr_u64_le(b, 32, 7161132920528791145) + wr_u64_le(b, 40, 8386669407139363947) + wr_u64_le(b, 48, 8676578501328663151) + wr_u64_le(b, 56, 8389759083182122085) + wr_u64_le(b, 64, 8030879302798745693) + wr_u64_le(b, 72, 2314885530817027438) + wr_u64_le(b, 80, 7598245882448257056) + wr_u64_le(b, 88, 7310027617769514358) + wr_u64_le(b, 96, 7218475394975687519) + wr_u64_le(b, 104, 7597692896546747493) + wr_u64_le(b, 112, 3342641187694601580) + wr_u64_le(b, 120, 8391735784704471911) + wr_u64_le(b, 128, 7375524267127760174) + wr_u64_le(b, 136, 2314861604952826220) + wr_u64_le(b, 144, 6877954443600470048) + wr_u64_le(b, 152, 7160567712646263396) + wr_u64_le(b, 160, 2335517055826358895) + wr_u64_le(b, 168, 8391178552680262957) + wr_u64_le(b, 176, 7022364554200899954) + wr_u64_le(b, 184, 6733560272691357031) + wr_u64_le(b, 192, 2314885530818453514) + wr_u64_le(b, 200, 7311146985113744231) + wr_u64_le(b, 208, 7160553474711838578) + wr_u64_le(b, 216, 8316297128202758508) + wr_u64_le(b, 224, 4332589768105012596) + wr_u64_le(b, 232, 738154275932435059) + wr_u64_le(b, 240, 7430974707511336992) + wr_u64_le(b, 248, 8243124888234385267) + wr_u64_le(b, 256, 7810191068106810207) + wr_u64_le(b, 264, 3630297618525790313) + wr_u64_le(b, 272, 7308332183131797045) + wr_u64_le(b, 280, 2314885530818447934) + wr_u64_le(b, 288, 8532476744453809952) + wr_u64_le(b, 296, 6874026228985066085) + wr_u64_le(b, 304, 7521905474479418467) + wr_u64_le(b, 312, 3919939707482104677) + wr_u64_le(b, 320, 4496119002941890612) + wr_u64_le(b, 328, 10)) & 0);

effect(mmap)
fn s1cd_lit_vs_pass(b:int) -> int =
  33 + ((wr_u64_le(b, 0, 4996261454297387847) + wr_u64_le(b, 8, 4707479178856914770) + wr_u64_le(b, 16, 2329296972264852291) + wr_u64_le(b, 24, 8243109469235798380) + wr_u64_le(b, 32, 61)) & 0);

effect(mmap)
fn s1cd_lit_vs_fail(b:int) -> int =
  33 + ((wr_u64_le(b, 0, 4996261454297387847) + wr_u64_le(b, 8, 4707479178856914770) + wr_u64_le(b, 16, 2327315652143827779) + wr_u64_le(b, 24, 8243109469235798380) + wr_u64_le(b, 32, 61)) & 0);

effect(mmap)
fn s1cd_lit_vs_mid(b:int) -> int =
  14 + ((wr_u64_le(b, 0, 6860516460057534530) + wr_u64_le(b, 8, 67535700782964)) & 0);

effect(mmap)
fn s1cd_lit_vs_tc(b:int) -> int =
  5 + ((wr_u64_le(b, 0, 263661559874)) & 0);

effect(mmap)
fn s1cd_lit_vs_j_pre(b:int) -> int =
  33 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 3276762806965597730) + wr_u64_le(b, 16, 2462380940888994931) + wr_u64_le(b, 24, 4189037551708894323) + wr_u64_le(b, 32, 34)) & 0);

effect(mmap)
fn s1cd_lit_pass(b:int) -> int =
  4 + ((wr_u64_le(b, 0, 1397965136)) & 0);

effect(mmap)
fn s1cd_lit_fail(b:int) -> int =
  4 + ((wr_u64_le(b, 0, 1279869254)) & 0);

effect(mmap)
fn s1cd_lit_vs_j_lb(b:int) -> int =
  19 + ((wr_u64_le(b, 0, 7164793118479494178) + wr_u64_le(b, 8, 7310601558544246120) + wr_u64_le(b, 16, 3809907)) & 0);

effect(mmap)
fn s1cd_lit_vs_j_lz(b:int) -> int =
  22 + ((wr_u64_le(b, 0, 7521977253063565868) + wr_u64_le(b, 8, 6876840936188375653) + wr_u64_le(b, 16, 63919370692972)) & 0);

effect(mmap)
fn s1cd_lit_vs_j_sp(b:int) -> int =
  18 + ((wr_u64_le(b, 0, 8315165955272679980) + wr_u64_le(b, 8, 8389754702135455839) + wr_u64_le(b, 16, 14882)) & 0);

effect(mmap)
fn s1cd_lit_vs_j_sz(b:int) -> int =
  20 + ((wr_u64_le(b, 0, 8315165955272679980) + wr_u64_le(b, 8, 7596551603732445791) + wr_u64_le(b, 16, 975332194)) & 0);

effect(mmap)
fn s1cd_lit_vs_j_sb(b:int) -> int =
  15 + ((wr_u64_le(b, 0, 6860516460057535020) + wr_u64_le(b, 8, 16363427667933538)) & 0);

effect(mmap)
fn s1cd_lit_vs_j_tc(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 2481595954557624876) + wr_u64_le(b, 8, 8762)) & 0);

effect(mmap)
fn s1cd_lit_elf_pass(b:int) -> int =
  27 + ((wr_u64_le(b, 0, 4997411414374501445) + wr_u64_le(b, 8, 4414444942334578514) + wr_u64_le(b, 16, 8392847271558070608) + wr_u64_le(b, 24, 4027237)) & 0);

effect(mmap)
fn s1cd_lit_elf_fail(b:int) -> int =
  27 + ((wr_u64_le(b, 0, 4997411414374501445) + wr_u64_le(b, 8, 4414444942334578514) + wr_u64_le(b, 16, 8392847271439974726) + wr_u64_le(b, 24, 4027237)) & 0);

effect(mmap)
fn s1cd_lit_elf_sha(b:int) -> int =
  8 + ((wr_u64_le(b, 0, 4410771375554851616)) & 0);

effect(mmap)
fn s1cd_lit_err_pre(b:int) -> int =
  4 + ((wr_u64_le(b, 0, 1532121669)) & 0);

effect(mmap)
fn s1cd_lit_err_mid(b:int) -> int =
  3 + ((wr_u64_le(b, 0, 2112093)) & 0);

effect(mmap)
fn s1cd_lit_err_sep(b:int) -> int =
  2 + ((wr_u64_le(b, 0, 8250)) & 0);

effect(mmap)
fn s1cd_lit_err_code(b:int) -> int =
  7 + ((wr_u64_le(b, 0, 17281455619254304)) & 0);

effect(mmap)
fn s1cd_lit_err_suf(b:int) -> int =
  2 + ((wr_u64_le(b, 0, 2601)) & 0);

effect(mmap)
fn s1cd_lit_op_sha(b:int) -> int =
  6 + ((wr_u64_le(b, 0, 59602106411123)) & 0);

effect(mmap)
fn s1cd_lit_op_elf(b:int) -> int =
  11 + ((wr_u64_le(b, 0, 7810699067996334179) + wr_u64_le(b, 8, 3421798)) & 0);

effect(mmap)
fn s1cd_lit_op_vs(b:int) -> int =
  12 + ((wr_u64_le(b, 0, 8299423169076422006) + wr_u64_le(b, 8, 1801675124)) & 0);

effect(mmap)
fn s1cd_lit_e_eperm(b:int) -> int =
  5 + ((wr_u64_le(b, 0, 332092756037)) & 0);

effect(mmap)
fn s1cd_lit_e_enoent(b:int) -> int =
  6 + ((wr_u64_le(b, 0, 92695147007557)) & 0);

effect(mmap)
fn s1cd_lit_e_eio(b:int) -> int =
  3 + ((wr_u64_le(b, 0, 5196101)) & 0);

effect(mmap)
fn s1cd_lit_e_eacces(b:int) -> int =
  6 + ((wr_u64_le(b, 0, 91556946329925)) & 0);

effect(mmap)
fn s1cd_lit_e_eexist(b:int) -> int =
  6 + ((wr_u64_le(b, 0, 92716689540421)) & 0);

effect(mmap)
fn s1cd_lit_e_enotdir(b:int) -> int =
  7 + ((wr_u64_le(b, 0, 23161505911361093)) & 0);

effect(mmap)
fn s1cd_lit_e_eisdir(b:int) -> int =
  6 + ((wr_u64_le(b, 0, 90474632399173)) & 0);

effect(mmap)
fn s1cd_lit_e_einval(b:int) -> int =
  6 + ((wr_u64_le(b, 0, 83843504556357)) & 0);

effect(mmap)
fn s1cd_lit_e_efbig(b:int) -> int =
  5 + ((wr_u64_le(b, 0, 306171758149)) & 0);

effect(mmap)
fn s1cd_lit_e_eloop(b:int) -> int =
  5 + ((wr_u64_le(b, 0, 344927980613)) & 0);

effect(mmap)
fn s1cd_lit_e_sz(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 5569066386289477971) + wr_u64_le(b, 8, 21577)) & 0);

effect(mmap)
fn s1cd_lit_e_sr(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 4995159752470120531) + wr_u64_le(b, 8, 17473)) & 0);

effect(mmap)
fn s1cd_lit_e_io(b:int) -> int =
  8 + ((wr_u64_le(b, 0, 5931049747574902601)) & 0);

// ---- arena layout (m = 8 MiB) ----
effect(mmap)
fn s1cd_o_s256(m:int) -> int = m;
effect(mmap)
fn dcli_o_tmp(m:int) -> int = m + 4096;
effect(mmap)
fn dcli_o_out(m:int) -> int = m + 8192;
effect(mmap)
fn dcli_o_stat(m:int) -> int = m + 24576;
effect(mmap)
fn s1cd_o_tc(m:int) -> int = m + 25600;
effect(mmap)
fn s1cd_o_tc_hex(m:int) -> int = m + 26624;
effect(mmap)
fn s1cd_o_path(m:int) -> int = m + 27648;
effect(mmap)
fn dcli_o_fbuf(m:int) -> int = m + 65536;
fn dcli_fbuf_cap() -> int = 4194304;

// ---- basic buffer & cstr helpers ----
effect(mmap)
fn dcli_cstr_len_step(len:int, i:int, p:int) -> int =
  len < i ? len : (buf_byte(p, i) == 0 ? i : i + 1);
effect(mmap)
fn dcli_cstr_len(p:int) -> int =
  iterate(dcli_cstr_len_step, 4096, 0, p);

effect(mmap)
fn dcli_cstr_eq_step(ok:int, i:int, a:int, b:int) -> int =
  ok != 1 ? ok :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? 0 : (ca == 0 ? 2 : 1);
effect(mmap)
fn dcli_cstr_eq(a:int, b:int) -> int =
  iterate(dcli_cstr_eq_step, 512, 1, a, b) == 2 ? 1 : 0;

effect(mmap)
fn dcli_mem_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  acc + (buf_set_byte(dst, i, buf_byte(src, i)) & 0);
effect(mmap)
fn dcli_mem_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(dcli_mem_copy_step, n, 0, dst, src);

effect(mmap)
fn dcli_sbuf_raw(b:int, pos:int, src:int, n:int) -> int =
  let _c = dcli_mem_copy(b + pos, src, n) in
  pos + n + (_c & 0);

effect(mmap)
fn dcli_sbuf_cstr(b:int, pos:int, src:int) -> int =
  dcli_sbuf_raw(b, pos, src, dcli_cstr_len(src));

effect(mmap)
fn dcli_sbuf_byte(b:int, pos:int, ch:int) -> int =
  let _w = buf_set_byte(b, pos, ch) in
  pos + 1 + (_w & 0);

effect(mmap)
fn dcli_fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let n = st & 63 in
  let v = st >> 6 in
  (v == 0 && n > 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 6) | ((n + 1) + (_w & 0));

effect(mmap)
fn dcli_fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  acc + (buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) & 0);

effect(mmap)
fn dcli_sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(dcli_fmt_u64_rev_step, 24, v << 6, tmp) in
  let n = st & 63 in
  let _c = iterate(dcli_fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

effect(mmap)
fn s1cd_sbuf_i64(dst:int, pos:int, v:int, tmp:int) -> int =
  v < 0 ? dcli_sbuf_u64(dst, dcli_sbuf_byte(dst, pos, 45), 0 - v, tmp) :
  dcli_sbuf_u64(dst, pos, v, tmp);

effect(write)
fn dcli_write_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : sys_write(fd, buf, n);

// ---- ELF64 zero-libc verifier ----
effect(mmap)
fn s1cd_elf_phdr_step(st:int, i:int, fb:int, phoff:int, phentsz:int) -> int =
  st < 0 ? st :
  let pt = rd_u32_le(fb, phoff + i * phentsz) in
  (pt == 2 || pt == 3) ? -1 :
  pt == 1 ? 1 : st;

effect(mmap)
fn s1cd_verify_elf64_zero_libc(fb:int, sz:int) -> int =
  sz < 64 ? 0 :
  (buf_byte(fb, 0) != 127 || buf_byte(fb, 1) != 69 || buf_byte(fb, 2) != 76 || buf_byte(fb, 3) != 70) ? 0 :
  (buf_byte(fb, 4) != 2 || buf_byte(fb, 5) != 1) ? 0 :
  let etype = rd_u16_le(fb, 16) in
  let emach = rd_u16_le(fb, 18) in
  (etype != 2 && etype != 3) ? 0 :
  emach != 62 ? 0 :
  let phoff = rd_u64_le(fb, 32) in
  let phentsz = rd_u16_le(fb, 54) in
  let phnum = rd_u16_le(fb, 56) in
  (phnum == 0 || phentsz < 56) ? 0 :
  (phoff + phnum * phentsz > sz) ? 0 :
  iterate(s1cd_elf_phdr_step, phnum, 0, fb, phoff, phentsz) == 1 ? 1 : 0;

// ---- I/O & SHA-256 ----
effect(mmap, openat, read, close, fstat)
fn dcli_read_loop_step(st:int, _i:int, fd:int, buf:int, target:int) -> int =
  st < 0 ? st :
  st >= target ? st :
  let rem = target - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sys_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);

effect(mmap, openat, read, close, fstat)
fn s1cd_read_file_and_hash(m:int, path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = dcli_o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz > dcli_fbuf_cap() ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(dcli_read_loop_step, 1024, 0, fd, dcli_o_fbuf(m), sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  got != sz ? (-2003 + (_cl & 0)) :
  let c = s1cd_o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, dcli_o_fbuf(m), sz) in
  let _f = s256_final_hex(c) in
  sz + ((_cl + _i + _u + _f) & 0);

effect(mmap)
fn s1cd_emit_errno_name(b:int, pos:int, rc:int) -> int =
  rc == -2002 ? (pos + s1cd_lit_e_sz(b + pos)) :
  rc == -2003 ? (pos + s1cd_lit_e_sr(b + pos)) :
  rc == -2 ? (pos + s1cd_lit_e_enoent(b + pos)) :
  rc == -1 ? (pos + s1cd_lit_e_eperm(b + pos)) :
  rc == -5 ? (pos + s1cd_lit_e_eio(b + pos)) :
  rc == -13 ? (pos + s1cd_lit_e_eacces(b + pos)) :
  rc == -17 ? (pos + s1cd_lit_e_eexist(b + pos)) :
  rc == -20 ? (pos + s1cd_lit_e_enotdir(b + pos)) :
  rc == -21 ? (pos + s1cd_lit_e_eisdir(b + pos)) :
  rc == -22 ? (pos + s1cd_lit_e_einval(b + pos)) :
  rc == -27 ? (pos + s1cd_lit_e_efbig(b + pos)) :
  rc == -40 ? (pos + s1cd_lit_e_eloop(b + pos)) :
  (pos + s1cd_lit_e_io(b + pos));

effect(mmap, write)
fn s1cd_report_io_err(m:int, op_kind:int, path:int, rc:int) -> int =
  let b = dcli_o_out(m) in
  let tmp = dcli_o_tmp(m) in
  let p0 = s1cd_lit_err_pre(b) in
  let p1 = op_kind == 1 ? (p0 + s1cd_lit_op_sha(b + p0)) :
           op_kind == 2 ? (p0 + s1cd_lit_op_elf(b + p0)) :
           (p0 + s1cd_lit_op_vs(b + p0)) in
  let p2 = p1 + s1cd_lit_err_mid(b + p1) in
  let p3 = dcli_sbuf_cstr(b, p2, path) in
  let p4 = p3 + s1cd_lit_err_sep(b + p3) in
  let p5 = s1cd_emit_errno_name(b, p4, rc) in
  let p6 = p5 + s1cd_lit_err_code(b + p5) in
  let p7 = s1cd_sbuf_i64(b, p6, rc, tmp) in
  let p8 = p7 + s1cd_lit_err_suf(b + p7) in
  let _w = dcli_write_all(2, b, p8) in
  1 + (_w & 0);

// ---- cmd_sha256 ----
effect(mmap, openat, read, write, close, fstat)
fn s1cd_cmd_sha256(m:int, path:int) -> int =
  let sz = s1cd_read_file_and_hash(m, path) in
  sz < 0 ? s1cd_report_io_err(m, 1, path, sz) :
  let b = dcli_o_out(m) in
  let p0 = dcli_sbuf_raw(b, 0, s1cd_o_s256(m) + 240, 64) in
  let p1 = dcli_sbuf_byte(b, p0, 32) in
  let p2 = dcli_sbuf_byte(b, p1, 32) in
  let p3 = dcli_sbuf_cstr(b, p2, path) in
  let p4 = dcli_sbuf_byte(b, p3, 10) in
  let _w = dcli_write_all(1, b, p4) in
  0 + (_w & 0);

// ---- cmd_check_elf64 ----
effect(mmap, openat, read, write, close, fstat)
fn s1cd_cmd_check_elf64(m:int, path:int) -> int =
  let sz = s1cd_read_file_and_hash(m, path) in
  sz < 0 ? s1cd_report_io_err(m, 2, path, sz) :
  let ok = s1cd_verify_elf64_zero_libc(dcli_o_fbuf(m), sz) in
  let b = dcli_o_out(m) in
  let p0 = ok == 1 ? s1cd_lit_elf_pass(b) : s1cd_lit_elf_fail(b) in
  let p1 = dcli_sbuf_u64(b, p0, sz, dcli_o_tmp(m)) in
  let p2 = p1 + s1cd_lit_elf_sha(b + p1) in
  let p3 = dcli_sbuf_raw(b, p2, s1cd_o_s256(m) + 240, 16) in
  let p4 = dcli_sbuf_byte(b, p3, 10) in
  let _w = dcli_write_all(1, b, p4) in
  (ok == 1 ? 0 : 1) + (_w & 0);

// ---- cmd_verify_stack ----
effect(mmap)
fn s1cd_load_stage_path(p:int, idx:int) -> int =
  idx == 0 ? s1cd_lit_s1(p) :
  idx == 1 ? s1cd_lit_s2(p) :
  idx == 2 ? s1cd_lit_s3(p) :
  idx == 3 ? s1cd_lit_s4(p) :
  s1cd_lit_s5(p);

effect(mmap, openat, read, close, fstat)
fn s1cd_vs_stage_step(st:int, idx:int, m:int) -> int =
  // st packs: stages_present (bits 0..7) | stages_zero_libc (bits 8..15) | tc_pos (bits 16..31) | total_bytes (bits 32..63)
  let pbuf = s1cd_o_path(m) in
  let _pl = s1cd_load_stage_path(pbuf, idx) in
  let sz = s1cd_read_file_and_hash(m, pbuf + (_pl & 0)) in
  sz < 0 ? st :
  let ok = s1cd_verify_elf64_zero_libc(dcli_o_fbuf(m), sz) in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tcp = (st >> 16) & 65535 in
  let tot = st >> 32 in
  let _cp = dcli_mem_copy(s1cd_o_tc(m) + tcp, s1cd_o_s256(m) + 240, 64) in
  ((sp + 1) | ((szo + ok) << 8) | ((tcp + 64) << 16) | ((tot + sz) << 32)) + (_cp & 0);

effect(mmap, openat, read, write, close, fstat)
fn s1cd_cmd_verify_stack(m:int, json_mode:int) -> int =
  let lpath = s1cd_o_path(m) in
  let _lp = s1cd_lit_launcher(lpath) in
  let lsz = s1cd_read_file_and_hash(m, lpath + (_lp & 0)) in
  lsz < 0 ? s1cd_report_io_err(m, 3, lpath, lsz) :
  let lnch_ok = s1cd_verify_elf64_zero_libc(dcli_o_fbuf(m), lsz) in
  let _cp0 = dcli_mem_copy(s1cd_o_tc(m), s1cd_o_s256(m) + 240, 64) in
  let st0 = (64 << 16) + (_cp0 & 0) in
  let st = iterate(s1cd_vs_stage_step, 5, st0, m) in
  let sp = st & 255 in
  let szo = (st >> 8) & 255 in
  let tcp = (st >> 16) & 65535 in
  let tot = st >> 32 in
  let c = s1cd_o_s256(m) in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c, s1cd_o_tc(m), tcp) in
  let _f = s256_final_hex(c) in
  let ok = (lnch_ok == 1 && sp == 5 && szo == 5) ? 1 : 0 in
  let b = dcli_o_out(m) in
  let tmp = dcli_o_tmp(m) in
  let _dep = (_i + _u + _f) & 0 in
  let len = json_mode == 1 ?
    (let p0 = s1cd_lit_vs_j_pre(b) in
     let p1 = ok == 1 ? (p0 + s1cd_lit_pass(b + p0)) : (p0 + s1cd_lit_fail(b + p0)) in
     let p2 = p1 + s1cd_lit_vs_j_lb(b + p1) in
     let p3 = dcli_sbuf_u64(b, p2, lsz, tmp) in
     let p4 = p3 + s1cd_lit_vs_j_lz(b + p3) in
     let p5 = dcli_sbuf_u64(b, p4, lnch_ok, tmp) in
     let p6 = p5 + s1cd_lit_vs_j_sp(b + p5) in
     let p7 = dcli_sbuf_u64(b, p6, sp, tmp) in
     let p8 = p7 + s1cd_lit_vs_j_sz(b + p7) in
     let p9 = dcli_sbuf_u64(b, p8, szo, tmp) in
     let p10 = p9 + s1cd_lit_vs_j_sb(b + p9) in
     let p11 = dcli_sbuf_u64(b, p10, tot, tmp) in
     let p12 = p11 + s1cd_lit_vs_j_tc(b + p11) in
     let p13 = dcli_sbuf_raw(b, p12, c + 240, 64) in
     let p14 = dcli_sbuf_byte(b, p13, 34) in
     let p15 = dcli_sbuf_byte(b, p14, 125) in
     dcli_sbuf_byte(b, p15, 10)) :
    (let p0 = ok == 1 ? s1cd_lit_vs_pass(b) : s1cd_lit_vs_fail(b) in
     let p1 = dcli_sbuf_u64(b, p0, lsz, tmp) in
     let p2 = p1 + s1cd_lit_vs_mid(b + p1) in
     let p3 = dcli_sbuf_u64(b, p2, tot, tmp) in
     let p4 = p3 + s1cd_lit_vs_tc(b + p3) in
     let p5 = dcli_sbuf_raw(b, p4, c + 240, 12) in
     dcli_sbuf_byte(b, p5, 10)) in
  let _w = dcli_write_all(1, b, len + _dep) in
  (ok == 1 ? 0 : 1) + (_w & 0);

effect(mmap)
fn s1cd_lit_cmd_det_compile(b:int) -> int =
  14 + ((wr_u64_le(b, 0, 8026308938844876077) + wr_u64_le(b, 8, 435610546285)) & 0);

effect(mmap)
fn s1cd_lit_cmd_bootstrap(b:int) -> int =
  12 + ((wr_u64_le(b, 0, 8391178552680262957) + wr_u64_le(b, 8, 7364978)) & 0);

effect(mmap)
fn s1cd_lit_usage_det(b:int) -> int =
  68 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 3275354309934260329) + wr_u64_le(b, 32, 2334391181975056227) + wr_u64_le(b, 40, 4500053901607859004) + wr_u64_le(b, 48, 7810700206465301536) + wr_u64_le(b, 56, 7449354445518814822) + wr_u64_le(b, 64, 679283)) & 0);

effect(mmap)
fn s1cd_lit_def_stages(b:int) -> int =
  17 + ((wr_u64_le(b, 0, 7021802808247545698) + wr_u64_le(b, 8, 8315165955272683376) + wr_u64_le(b, 16, 0)) & 0);

effect(mmap)
fn s1cd_lit_env_pfx(b:int) -> int =
  21 + ((wr_u64_le(b, 0, 5207933879735767879) + wr_u64_le(b, 8, 6867502654630941519) + wr_u64_le(b, 16, 1028802884)) & 0);

effect(mmap)
fn s1cd_lit_suf_d1(b:int) -> int =
  4 + ((wr_u64_le(b, 0, 3236910)) & 0);

effect(mmap)
fn s1cd_lit_suf_d2(b:int) -> int =
  4 + ((wr_u64_le(b, 0, 3302446)) & 0);

effect(mmap)
fn s1cd_lit_atlas_name(b:int) -> int =
  36 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7955940126166573925) + wr_u64_le(b, 16, 8028075781285639283) + wr_u64_le(b, 24, 3347126066503298414) + wr_u64_le(b, 32, 3289971)) & 0);

effect(mmap)
fn s1cd_lit_b_s1(b:int) -> int =
  42 + ((wr_u64_le(b, 0, 8299401247563473262) + wr_u64_le(b, 8, 7955940130210084207) + wr_u64_le(b, 16, 3276776026909074806) + wr_u64_le(b, 24, 3274791361041757538) + wr_u64_le(b, 32, 7810700223645116780) + wr_u64_le(b, 40, 102)) & 0);

effect(mmap)
fn s1cd_lit_b_s2(b:int) -> int =
  43 + ((wr_u64_le(b, 0, 8299401247563473262) + wr_u64_le(b, 8, 7955940130210084207) + wr_u64_le(b, 16, 3276776026909074806) + wr_u64_le(b, 24, 8243124901069940082) + wr_u64_le(b, 32, 7290897292518321197) + wr_u64_le(b, 40, 26220)) & 0);

effect(mmap)
fn s1cd_lit_b_s3(b:int) -> int =
  34 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 8246140827155260261) + wr_u64_le(b, 16, 3274802424726252143) + wr_u64_le(b, 24, 7810700223645116780) + wr_u64_le(b, 32, 102)) & 0);

effect(mmap)
fn s1cd_lit_b_s4(b:int) -> int =
  32 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7882756632221803365) + wr_u64_le(b, 16, 7596496640818836585) + wr_u64_le(b, 24, 28829629451629934)) & 0);

effect(mmap)
fn s1cd_lit_b_s5(b:int) -> int =
  35 + ((wr_u64_le(b, 0, 8227343653525545326) + wr_u64_le(b, 8, 7810699038183875429) + wr_u64_le(b, 16, 8243112814930832742) + wr_u64_le(b, 24, 7290897292518321197) + wr_u64_le(b, 32, 26220)) & 0);

effect(mmap)
fn s1cd_lit_src_s1(b:int) -> int =
  41 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 8462108872506830696) + wr_u64_le(b, 16, 7311152443094819698) + wr_u64_le(b, 24, 8458373049789412462) + wr_u64_le(b, 32, 8315666305825139817) + wr_u64_le(b, 40, 0)) & 0);

effect(mmap)
fn s1cd_lit_src_s2(b:int) -> int =
  42 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 8462108872506830696) + wr_u64_le(b, 16, 7311152443094819698) + wr_u64_le(b, 24, 7309955144809935982) + wr_u64_le(b, 32, 7435005814939348851) + wr_u64_le(b, 40, 115)) & 0);

effect(mmap)
fn s1cd_lit_src_s3(b:int) -> int =
  33 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 7669474516558705263) + wr_u64_le(b, 24, 8315666305993958245) + wr_u64_le(b, 32, 0)) & 0);

effect(mmap)
fn s1cd_lit_src_s4(b:int) -> int =
  31 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 8388356062274941551) + wr_u64_le(b, 24, 126886998074740)) & 0);

effect(mmap)
fn s1cd_lit_src_s5(b:int) -> int =
  34 + ((wr_u64_le(b, 0, 7380385434744091251) + wr_u64_le(b, 8, 7162256330545393512) + wr_u64_le(b, 16, 3271421361140298351) + wr_u64_le(b, 24, 7435005814754929004) + wr_u64_le(b, 32, 115)) & 0);

effect(mmap)
fn s1cd_lit_opt_ord(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 7020664749254716717) + wr_u64_le(b, 8, 108)) & 0);

effect(mmap)
fn s1cd_lit_val_m1(b:int) -> int =
  3 + ((wr_u64_le(b, 0, 12589)) & 0);

effect(mmap)
fn s1cd_lit_opt_reg(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 7957694959391485229) + wr_u64_le(b, 8, 115)) & 0);

effect(mmap)
fn s1cd_lit_val_2(b:int) -> int =
  2 + ((wr_u64_le(b, 0, 50)) & 0);

effect(mmap)
fn s1cd_lit_opt_sca(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 8241987958600838445) + wr_u64_le(b, 8, 115)) & 0);

effect(mmap)
fn s1cd_lit_val_0(b:int) -> int =
  2 + ((wr_u64_le(b, 0, 48)) & 0);

effect(mmap)
fn s1cd_lit_val_8(b:int) -> int =
  2 + ((wr_u64_le(b, 0, 56)) & 0);

effect(mmap)
fn s1cd_lit_opt_geo(b:int) -> int =
  6 + ((wr_u64_le(b, 0, 478442630445)) & 0);

effect(mmap)
fn s1cd_lit_geo_12(b:int) -> int =
  17 + ((wr_u64_le(b, 0, 3185794488126943281) + wr_u64_le(b, 8, 3471211226807415349) + wr_u64_le(b, 16, 0)) & 0);

effect(mmap)
fn s1cd_lit_geo_3(b:int) -> int =
  17 + ((wr_u64_le(b, 0, 3185794488126943281) + wr_u64_le(b, 8, 3471202396320839223) + wr_u64_le(b, 16, 0)) & 0);

effect(mmap)
fn s1cd_lit_geo_4(b:int) -> int =
  18 + ((wr_u64_le(b, 0, 3184666372000526386) + wr_u64_le(b, 8, 3185794488126943281) + wr_u64_le(b, 16, 48)) & 0);

effect(mmap)
fn s1cd_lit_geo_5(b:int) -> int =
  18 + ((wr_u64_le(b, 0, 3184666372000526386) + wr_u64_le(b, 8, 3185787869531945009) + wr_u64_le(b, 16, 48)) & 0);

effect(mmap)
fn s1cd_lit_opt_rr(b:int) -> int =
  16 + ((wr_u64_le(b, 0, 7957694959391485229) + wr_u64_le(b, 8, 32770349001437741)) & 0);

effect(mmap)
fn s1cd_lit_opt_zo(b:int) -> int =
  13 + ((wr_u64_le(b, 0, 8011181849281441069) + wr_u64_le(b, 8, 1684369015)) & 0);

effect(mmap)
fn s1cd_lit_dc_j_pre(b:int) -> int =
  33 + ((wr_u64_le(b, 0, 4189022085448540795) + wr_u64_le(b, 8, 7885630519426507810) + wr_u64_le(b, 16, 8296241989811988848) + wr_u64_le(b, 24, 2466321625225912692) + wr_u64_le(b, 32, 0)) & 0);

effect(mmap)
fn s1cd_lit_dc_j_b(b:int) -> int =
  11 + ((wr_u64_le(b, 0, 8315180351695760418) + wr_u64_le(b, 8, 14882)) & 0);

effect(mmap)
fn s1cd_lit_dc_j_d(b:int) -> int =
  8 + ((wr_u64_le(b, 0, 16363431961829932)) & 0);

effect(mmap)
fn s1cd_lit_dc_j_z(b:int) -> int =
  14 + ((wr_u64_le(b, 0, 7809082816003187244) + wr_u64_le(b, 8, 249685041769)) & 0);

effect(mmap)
fn s1cd_lit_dc_j_s(b:int) -> int =
  12 + ((wr_u64_le(b, 0, 3906083645759365676) + wr_u64_le(b, 8, 2243106)) & 0);

effect(mmap)
fn s1cd_lit_boot_pfx(b:int) -> int =
  19 + ((wr_u64_le(b, 0, 3275074807475827759) + wr_u64_le(b, 8, 8029744607739934064) + wr_u64_le(b, 16, 11636)) & 0);

effect(mmap)
fn s1cd_lit_gen1_name(b:int) -> int =
  5 + ((wr_u64_le(b, 0, 829318503)) & 0);

effect(mmap)
fn s1cd_lit_gen2_name(b:int) -> int =
  5 + ((wr_u64_le(b, 0, 846095719)) & 0);

effect(mmap)
fn s1cd_lit_fp_ok(b:int) -> int =
  16 + ((wr_u64_le(b, 0, 5715172673958988102) + wr_u64_le(b, 8, 9090003528601161)) & 0);

effect(mmap)
fn s1cd_lit_fp_mid(b:int) -> int =
  10 + ((wr_u64_le(b, 0, 3906083645759365186) + wr_u64_le(b, 8, 61)) & 0);

effect(mmap)
fn s1cd_lit_fp_mismatch(b:int) -> int =
  26 + ((wr_u64_le(b, 0, 5715117698377599302) + wr_u64_le(b, 8, 5571877759591140937) + wr_u64_le(b, 16, 8245921731576026177) + wr_u64_le(b, 24, 32)) & 0);

effect(mmap)
fn s1cd_lit_boot_done(b:int) -> int =
  43 + ((wr_u64_le(b, 0, 5784104472570643802) + wr_u64_le(b, 8, 6870596709979016773) + wr_u64_le(b, 16, 6076287494088574291) + wr_u64_le(b, 24, 5932458230726738527) + wr_u64_le(b, 32, 3401660601374560321) + wr_u64_le(b, 40, 2613)) & 0);

effect(mmap)
fn s1cd_lit_boot_fail(b:int) -> int =
  63 + ((wr_u64_le(b, 0, 5006967399033819975) + wr_u64_le(b, 8, 5932458230726738527) + wr_u64_le(b, 16, 8956614303635427393) + wr_u64_le(b, 24, 8458427939285988467) + wr_u64_le(b, 32, 7016452567133875305) + wr_u64_le(b, 40, 7307199781571488884) + wr_u64_le(b, 48, 7306916073211652963) + wr_u64_le(b, 56, 11486510735219)) & 0);


// ---- extended arena layout for --det-compile & --bootstrap ----
fn s1cd_o_av(m:int) -> int = m + 6291456;
fn s1cd_o_ep(m:int) -> int = m + 6292480;
fn s1cd_o_envstr(m:int) -> int = m + 6293504;
fn o_wst(m:int) -> int = m + 6294528;
fn s1cd_o_p1(m:int) -> int = m + 6295552;
fn s1cd_o_p2(m:int) -> int = m + 6296576;
fn s1cd_o_h1(m:int) -> int = m + 6297600;
fn s1cd_o_h2(m:int) -> int = m + 6297728;
fn s1cd_o_dir1(m:int) -> int = m + 6298624;
fn s1cd_o_dir2(m:int) -> int = m + 6299648;
fn s1cd_o_lbin(m:int) -> int = m + 6300672;
fn s1cd_o_work(m:int) -> int = m + 6301696;
fn s1cd_o_srcp(m:int) -> int = m + 6302720;
fn s1cd_o_g1p(m:int) -> int = m + 6303744;
fn s1cd_o_g2p(m:int) -> int = m + 6304768;
fn s1cd_o_sdir(m:int) -> int = m + 6310000;
fn s1cd_o_fb(m:int, slot:int) -> int = m + 6305792 + slot * 256;

effect(mmap)
fn s1cd_cstr_copy_at_step(st:int, idx:int, dst:int, src:int) -> int =
  (st & 1) == 1 ? st :
  let pos = st >> 1 in
  let ch = buf_byte(src, idx) in
  let _w = buf_set_byte(dst, pos + idx, ch) in
  ch == 0 ? (1 | ((pos + idx) << 1)) + (_w & 0) : st + (_w & 0);

effect(mmap)
fn s1cd_cstr_cat_into(dst:int, pos:int, src:int, cap:int) -> int =
  iterate(s1cd_cstr_copy_at_step, cap, pos << 1, dst, src) >> 1;

effect(mmap)
fn s1cd_join_slash(dst:int, a:int, b:int) -> int =
  let p0 = s1cd_cstr_cat_into(dst, 0, a, 512) in
  let _s = buf_set_byte(dst, p0, 47) in
  s1cd_cstr_cat_into(dst, p0 + 1 + (_s & 0), b, 512);

effect(mmap)
fn mem_eq_step(st:int, idx:int, a:int, b:int) -> int =
  st == 0 ? 0 : (buf_byte(a, idx) == buf_byte(b, idx) ? 1 : 0);

effect(mmap)
fn s1cd_mem_eq_n(a:int, b:int, n:int) -> int =
  iterate(mem_eq_step, n, 1, a, b);

effect(mmap, openat, read, write, close, fstat)
fn s1cd_copy_file_nofollow(m:int, src:int, dst:int) -> int =
  let sz = s1cd_read_file_and_hash(m, src) in
  sz < 0 ? sz :
  let wfd = sys_openat(-100, dst, 131649, 384) in
  wfd < 0 ? wfd :
  let w = sys_write(wfd, dcli_o_fbuf(m), sz) in
  let _cw = sys_close(wfd) in
  (w == sz ? sz : -5) + (_cw & 0);

effect(fork, execve, wait4, exit_group, mmap)
fn s1cd_run_child_wait(m:int, path:int, av:int, ep:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? -1 :
  pid == 0 ? (let _ex = sys_execve(path, av, ep) in sys_exit(127 + (_ex & 0))) :
  (let _z = wr_u64_le(o_wst(m), 0, 0) in
   let w = sys_wait4(pid, o_wst(m) + (_z & 0), 0, 0) in
   w < 0 ? -1 :
   (let st = rd_u64_le(o_wst(m), 0) & 65535 in
    (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127))));

effect(mmap)
fn s1cd_set_gen_env(m:int, gen_dir:int) -> int =
  let es = s1cd_o_envstr(m) in
  let _p1 = s1cd_cstr_cat_into(es, s1cd_lit_env_pfx(es) - 1, gen_dir, 512) in
  let ep = s1cd_o_ep(m) in
  (wr_u64_le(ep, 0, es) + wr_u64_le(ep, 8, 0) + _p1) & 0;

effect(mmap)
fn s1cd_load_stage_bin_name(b:int, idx:int) -> int =
  idx == 0 ? s1cd_lit_b_s1(b) : idx == 1 ? s1cd_lit_b_s2(b) : idx == 2 ? s1cd_lit_b_s3(b) : idx == 3 ? s1cd_lit_b_s4(b) : s1cd_lit_b_s5(b);

effect(mmap)
fn s1cd_load_stage_src_name(b:int, idx:int) -> int =
  idx == 0 ? s1cd_lit_src_s1(b) : idx == 1 ? s1cd_lit_src_s2(b) : idx == 2 ? s1cd_lit_src_s3(b) : idx == 3 ? s1cd_lit_src_s4(b) : s1cd_lit_src_s5(b);

effect(mmap)
fn s1cd_copy_extra_arg_step(st:int, i:int, av:int, argc:int) -> int =
  (4 + i) >= argc ? st : (3 + i + 1) + (wr_u64_le(av, (3 + i) * 8, cli_argv_ptr(4 + i)) & 0);

effect(mmap, write)
fn s1cd_emit_det_compile_json(m:int, ok:int, sz:int, det:int, zlibc:int, hptr:int) -> int =
  let b = dcli_o_out(m) in
  let tmp = dcli_o_tmp(m) in
  let p0 = s1cd_lit_dc_j_pre(b) - 1 in
  let p1 = p0 + (ok == 1 ? s1cd_lit_pass(b + p0) : s1cd_lit_fail(b + p0)) in
  let p2 = p1 + s1cd_lit_dc_j_b(b + p1) - 1 in
  let p3 = dcli_sbuf_u64(b, p2, sz, tmp) in
  let p4 = p3 + s1cd_lit_dc_j_d(b + p3) - 1 in
  let p5 = dcli_sbuf_u64(b, p4, det, tmp) in
  let p6 = p5 + s1cd_lit_dc_j_z(b + p5) - 1 in
  let p7 = dcli_sbuf_u64(b, p6, zlibc, tmp) in
  let p8 = p7 + s1cd_lit_dc_j_s(b + p7) - 1 in
  let p9 = ok == 1 ? dcli_sbuf_raw(b, p8, hptr, 64) : p8 in
  let p10 = dcli_sbuf_byte(b, dcli_sbuf_byte(b, dcli_sbuf_byte(b, p9, 34), 125), 10) in
  (ok == 1 ? 0 : 1) + (dcli_write_all(1, b, p10) & 0);

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, rename, exit_group)
fn s1cd_cmd_det_compile(m:int, argc:int) -> int =
  argc < 4 ? (2 + (dcli_write_all(2, dcli_o_out(m), s1cd_lit_usage_det(dcli_o_out(m)) - 1) & 0)) :
  let lbin = s1cd_o_lbin(m) in
  let _lb = s1cd_lit_launcher(lbin) in
  let defg = s1cd_o_work(m) in
  let _dg = s1cd_lit_def_stages(defg) in
  let _env = s1cd_set_gen_env(m, defg + (_dg & 0)) in
  let p1 = s1cd_o_p1(m) in
  let _p1 = s1cd_lit_suf_d1(p1 + s1cd_cstr_cat_into(p1, 0, cli_argv_ptr(3), 512)) in
  let p2 = s1cd_o_p2(m) in
  let _p2 = s1cd_lit_suf_d2(p2 + s1cd_cstr_cat_into(p2, 0, cli_argv_ptr(3), 512)) in
  let av = s1cd_o_av(m) in
  let _a = (wr_u64_le(av, 0, lbin + (_lb & 0)) + wr_u64_le(av, 8, cli_argv_ptr(2)) + wr_u64_le(av, 16, p1 + (_p1 & 0)) + _env) & 0 in
  let next_idx = iterate(s1cd_copy_extra_arg_step, argc - 4, 3, av, argc) in
  let _an = wr_u64_le(av, next_idx * 8, 0) in
  let rc1 = s1cd_run_child_wait(m, lbin, av + (_a + (_an & 0)), s1cd_o_ep(m)) in
  let _a2 = wr_u64_le(av, 16, p2 + (_p2 & 0)) in
  let rc2 = rc1 == 0 ? s1cd_run_child_wait(m, lbin, av + (_a2 & 0), s1cd_o_ep(m)) : -1 in
  (rc1 != 0 || rc2 != 0) ?
    s1cd_emit_det_compile_json(m, 0, 0, 0, 0, s1cd_o_h1(m)) + ((sys_unlinkat(-100, p1, 0) + sys_unlinkat(-100, p2, 0)) & 0) :
  let sz1 = s1cd_read_file_and_hash(m, p1) in
  let _c1 = sz1 > 0 ? dcli_mem_copy(s1cd_o_h1(m), s1cd_o_s256(m) + 240, 64) : 0 in
  let z1 = sz1 > 0 ? s1cd_verify_elf64_zero_libc(dcli_o_fbuf(m), sz1) : 0 in
  let sz2 = s1cd_read_file_and_hash(m, p2) in
  let _c2 = sz2 > 0 ? dcli_mem_copy(s1cd_o_h2(m), s1cd_o_s256(m) + 240, 64) : 0 in
  let z2 = sz2 > 0 ? s1cd_verify_elf64_zero_libc(dcli_o_fbuf(m), sz2) : 0 in
  let det = (sz1 > 0 && sz1 == sz2 && s1cd_mem_eq_n(s1cd_o_h1(m), s1cd_o_h2(m), 64) == 1) ? 1 : 0 in
  let zok = (z1 == 1 && z2 == 1) ? 1 : 0 in
  let ok = (det == 1 && zok == 1) ? 1 : 0 in
  let _u2 = sys_unlinkat(-100, p2, 0) in
  let _fin = ok == 1 ? sys_rename(p1, cli_argv_ptr(3)) : sys_unlinkat(-100, p1, 0) in
  s1cd_emit_det_compile_json(m, ok, sz1 > 0 ? sz1 : 0, det, zok, s1cd_o_h1(m)) + ((_c1 + _c2 + _u2 + _fin) & 0);

effect(mmap)
fn s1cd_lit_cmd_fp(b:int) -> int =
  14 + ((wr_u64_le(b, 0, 3270850797216607533) + wr_u64_le(b, 8, 500068609904)) & 0);

effect(mmap)
fn s1cd_lit_cmd_ld(b:int) -> int =
  12 + ((wr_u64_le(b, 0, 7218553816783531309) + wr_u64_le(b, 8, 7565413)) & 0);

effect(mmap)
fn dcli_lit_usage_ld(b:int) -> int =
  48 + ((wr_u64_le(b, 0, 7431003592361866069) + wr_u64_le(b, 8, 8243124888234385267) + wr_u64_le(b, 16, 7810191068106810207) + wr_u64_le(b, 24, 8391166444056682601) + wr_u64_le(b, 32, 8303547493143372845) + wr_u64_le(b, 40, 2883415140361074)) & 0);


fn s1cd_o_pids(m:int) -> int = m + 6311024;
fn s1cd_o_sarg(m:int, idx:int) -> int = m + 6311552 + idx * 512;

effect(fork, execve, exit_group, mmap)
fn s1cd_spawn_child_async(path:int, av:int, ep:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? -1 :
  pid == 0 ? (let _ex = sys_execve(path, av, ep) in sys_exit(127 + (_ex & 0))) :
  pid;

effect(mmap, openat, read, write, close, fstat, fork, execve, unlinkat, exit_group)
fn s1cd_spawn_stage_step(ok_acc:int, idx:int, m:int, in_gen:int, out_gen:int) -> int =
  let lbin = s1cd_o_lbin(m) in
  let _lb = s1cd_lit_launcher(lbin) in
  let _env = s1cd_set_gen_env(m, in_gen) in
  let srcp = s1cd_o_sarg(m, idx) in
  let _sp = s1cd_load_stage_src_name(srcp, idx) in
  let tmpn = dcli_o_tmp(m) in
  let _bn = s1cd_load_stage_bin_name(tmpn, idx) in
  let outp = s1cd_o_sarg(m, idx + 5) in
  let _op = s1cd_join_slash(outp, out_gen, tmpn + (_bn & 0)) in
  let _rm = sys_unlinkat(-100, outp + (_op & 0), 0) in
  let av = s1cd_o_av(m) in
  let _k = (wr_u64_le(av, 0, lbin + (_lb & 0)) + wr_u64_le(av, 8, srcp + (_sp & 0)) + wr_u64_le(av, 16, outp)
    + wr_u64_le(av, 24, s1cd_o_fb(m, 0) + (s1cd_lit_opt_ord(s1cd_o_fb(m, 0)) & 0))
    + wr_u64_le(av, 32, s1cd_o_fb(m, 1) + (s1cd_lit_val_m1(s1cd_o_fb(m, 1)) & 0))
    + wr_u64_le(av, 40, s1cd_o_fb(m, 2) + (s1cd_lit_opt_reg(s1cd_o_fb(m, 2)) & 0))
    + wr_u64_le(av, 48, s1cd_o_fb(m, 3) + (s1cd_lit_val_2(s1cd_o_fb(m, 3)) & 0))
    + wr_u64_le(av, 56, s1cd_o_fb(m, 4) + (s1cd_lit_opt_sca(s1cd_o_fb(m, 4)) & 0))
    + wr_u64_le(av, 64, s1cd_o_fb(m, 5) + ((idx == 0 ? s1cd_lit_val_2(s1cd_o_fb(m, 5)) : (idx == 1 ? s1cd_lit_val_8(s1cd_o_fb(m, 5)) : s1cd_lit_val_0(s1cd_o_fb(m, 5)))) & 0))
    + wr_u64_le(av, 72, s1cd_o_fb(m, 6) + (s1cd_lit_opt_geo(s1cd_o_fb(m, 6)) & 0))
    + wr_u64_le(av, 80, s1cd_o_fb(m, 7) + (((idx == 0 || idx == 1) ? s1cd_lit_geo_12(s1cd_o_fb(m, 7)) : (idx == 2 ? s1cd_lit_geo_3(s1cd_o_fb(m, 7)) : (idx == 3 ? s1cd_lit_geo_4(s1cd_o_fb(m, 7)) : s1cd_lit_geo_5(s1cd_o_fb(m, 7))))) & 0))
    + wr_u64_le(av, 88, s1cd_o_fb(m, 8) + (s1cd_lit_opt_rr(s1cd_o_fb(m, 8)) & 0))
    + wr_u64_le(av, 96, s1cd_o_fb(m, 9) + (s1cd_lit_opt_zo(s1cd_o_fb(m, 9)) & 0))
    + wr_u64_le(av, 104, 0) + _env + _rm) & 0 in
  let pid = s1cd_spawn_child_async(lbin, av + _k, s1cd_o_ep(m)) in
  let _wp = wr_u64_le(s1cd_o_pids(m), idx * 8, pid) in
  (ok_acc == 1 && pid > 0) ? 1 + (_wp & 0) : 0 + (_wp & 0);

effect(mmap, wait4)
fn s1cd_wait_stage_step(ok_acc:int, idx:int, m:int) -> int =
  let pid = rd_u64_le(s1cd_o_pids(m), idx * 8) in
  pid <= 0 ? 0 :
  let _z = wr_u64_le(o_wst(m), 0, 0) in
  let w = sys_wait4(pid, o_wst(m) + (_z & 0), 0, 0) in
  w < 0 ? 0 :
  let st = rd_u64_le(o_wst(m), 0) & 65535 in
  ((st & 127) == 0 && ((st >> 8) & 255) == 0 && ok_acc == 1) ? 1 : 0;

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, mkdirat, exit_group)
fn s1cd_build_gen_seq(m:int, in_gen:int, out_gen:int) -> int =
  let mk = sys_mkdirat(-100, out_gen, 448) in
  (mk < 0 && mk != -17) ? 0 :
  let an = dcli_o_tmp(m) in
  let _an = s1cd_lit_atlas_name(an) in
  let _j1 = s1cd_join_slash(s1cd_o_p1(m), in_gen, an + (_an & 0)) in
  let _j2 = s1cd_join_slash(s1cd_o_p2(m), out_gen, an + (_an & 0)) in
  s1cd_copy_file_nofollow(m, s1cd_o_p1(m) + (_j1 & 0), s1cd_o_p2(m) + (_j2 & 0)) < 0 ? 0 :
  let sp_ok = iterate(s1cd_spawn_stage_step, 5, 1, m, in_gen, out_gen) in
  let wt_ok = iterate(s1cd_wait_stage_step, 5, sp_ok, m) in
  wt_ok;

effect(mmap)
fn s1cd_ld_match_import(fb:int, pos:int) -> int =
  (buf_byte(fb, pos) == 105 && buf_byte(fb, pos + 1) == 109 && buf_byte(fb, pos + 2) == 112 &&
   buf_byte(fb, pos + 3) == 111 && buf_byte(fb, pos + 4) == 114 && buf_byte(fb, pos + 5) == 116 &&
   buf_byte(fb, pos + 6) == 32) ? 1 : 0;

effect(mmap)
fn s1cd_ld_find_nl_step(st:int, idx:int, fb:int, sz:int) -> int =
  (st & 1) == 1 ? st :
  let pos = st >> 1 in
  (pos + idx >= sz || buf_byte(fb, pos + idx) == 10) ? (1 | ((pos + idx) << 1)) : st;

effect(mmap, write)
fn s1cd_ld_scan_step(pos:int, _i:int, fb:int, sz:int) -> int =
  pos >= sz ? sz :
  let nl = iterate(s1cd_ld_find_nl_step, 512, pos << 1, fb, sz) >> 1 in
  let _w = ((nl - pos) >= 8 && s1cd_ld_match_import(fb, pos) == 1) ? dcli_write_all(1, fb + pos, nl - pos + (nl < sz ? 1 : 0)) : 0 in
  (nl < sz ? nl + 1 : sz) + (_w & 0);

effect(mmap, openat, read, write, close, fstat)
fn dcli_cmd_list_deps(m:int, argc:int) -> int =
  argc < 3 ? (2 + (dcli_write_all(2, dcli_o_out(m), dcli_lit_usage_ld(dcli_o_out(m)) - 1) & 0)) :
  let sz = s1cd_read_file_and_hash(m, cli_argv_ptr(2)) in
  sz < 0 ? 1 :
  let _e = iterate(s1cd_ld_scan_step, 8192, 0, dcli_o_fbuf(m), sz) in
  0 + (_e & 0);


effect(mmap, openat, read, write, close, fstat)
fn s1cd_verify_boot_step(ok_acc:int, idx:int, m:int, gen1:int, gen2:int) -> int =
  ok_acc == 0 ? 0 :
  let bn = dcli_o_tmp(m) in
  let _bn = s1cd_load_stage_bin_name(bn, idx) in
  let _j1 = s1cd_join_slash(s1cd_o_g1p(m), gen1, bn + (_bn & 0)) in
  let _j2 = s1cd_join_slash(s1cd_o_g2p(m), gen2, bn + (_bn & 0)) in
  let sz1 = s1cd_read_file_and_hash(m, s1cd_o_g1p(m) + (_j1 & 0)) in
  let _c1 = sz1 > 0 ? dcli_mem_copy(s1cd_o_h1(m), s1cd_o_s256(m) + 240, 64) : 0 in
  let sz2 = s1cd_read_file_and_hash(m, s1cd_o_g2p(m) + (_j2 & 0)) in
  let _c2 = sz2 > 0 ? dcli_mem_copy(s1cd_o_h2(m), s1cd_o_s256(m) + 240, 64) : 0 in
  let z2 = sz2 > 0 ? s1cd_verify_elf64_zero_libc(dcli_o_fbuf(m), sz2) : 0 in
  let eq = (sz1 > 0 && sz1 == sz2 && z2 == 1 && s1cd_mem_eq_n(s1cd_o_h1(m), s1cd_o_h2(m), 64) == 1) ? 1 : 0 in
  let b = dcli_o_out(m) in
  eq == 0 ?
    (let l2 = dcli_sbuf_byte(b, s1cd_cstr_cat_into(b, s1cd_lit_fp_mismatch(b) - 1, bn, 128), 10) in
     0 + ((_c1 + _c2 + dcli_write_all(2, b, l2)) & 0)) :
  (let l1 = s1cd_cstr_cat_into(b, s1cd_lit_fp_ok(b) - 1, bn, 128) in
   let l3 = dcli_sbuf_u64(b, dcli_sbuf_byte(b, l1, 32), sz2, s1cd_o_p1(m)) in
   let l4 = l3 + s1cd_lit_fp_mid(b + l3) - 1 in
   let l6 = dcli_sbuf_byte(b, dcli_sbuf_raw(b, l4, s1cd_o_h2(m), 64), 10) in
   1 + ((_c1 + _c2 + dcli_write_all(1, b, l6)) & 0));

effect(mmap, unlinkat)
fn s1cd_cleanup_gen_step(_s:int, idx:int, m:int, gdir:int) -> int =
  let bn = dcli_o_tmp(m) in
  let _j = s1cd_join_slash(s1cd_o_p1(m), gdir, bn + (s1cd_load_stage_bin_name(bn, idx) & 0)) in
  sys_unlinkat(-100, s1cd_o_p1(m) + (_j & 0), 0) & 0;

effect(mmap, unlinkat)
fn s1cd_cleanup_gen_dir(m:int, gdir:int) -> int =
  let _r = iterate(s1cd_cleanup_gen_step, 5, 0, m, gdir) in
  let an = dcli_o_tmp(m) in
  let _j = s1cd_join_slash(s1cd_o_p1(m), gdir, an + (s1cd_lit_atlas_name(an) & 0)) in
  (_r + sys_unlinkat(-100, s1cd_o_p1(m) + (_j & 0), 0) + sys_unlinkat(-100, gdir, 512)) & 0;

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, mkdirat, getpid, exit_group)
fn cmd_bootstrap(m:int, argc:int) -> int =
  let sdir = s1cd_o_sdir(m) in
  let _sd = argc >= 3 ? s1cd_cstr_cat_into(sdir, 0, cli_argv_ptr(2), 512) : (s1cd_lit_def_stages(sdir) - 1) in
  let work = s1cd_o_work(m) in
  let _wp1 = dcli_sbuf_u64(work, s1cd_lit_boot_pfx(work) - 1, sys_getpid(), dcli_o_tmp(m)) in
  let _wpz = buf_set_byte(work, _wp1, 0) in
  let _mw = sys_mkdirat(-100, work + (_wpz & 0), 448) in
  (_mw < 0 && _mw != -17) ? 1 :
  let g1 = s1cd_o_dir1(m) in
  let g2 = s1cd_o_dir2(m) in
  let _jg1 = s1cd_join_slash(g1, work, dcli_o_tmp(m) + (s1cd_lit_gen1_name(dcli_o_tmp(m)) & 0)) in
  let _jg2 = s1cd_join_slash(g2, work, dcli_o_tmp(m) + (s1cd_lit_gen2_name(dcli_o_tmp(m)) & 0)) in
  let ok1 = s1cd_build_gen_seq(m, sdir + (_sd & 0), g1 + (_jg1 & 0)) in
  let ok2 = ok1 == 1 ? s1cd_build_gen_seq(m, g1, g2 + (_jg2 & 0)) : 0 in
  let okv = ok2 == 1 ? iterate(s1cd_verify_boot_step, 5, 1, m, g1, g2) :
    (0 + (dcli_write_all(2, dcli_o_out(m), s1cd_lit_boot_fail(dcli_o_out(m)) - 1) & 0)) in
  let _cl = (s1cd_cleanup_gen_dir(m, g2) + s1cd_cleanup_gen_dir(m, g1) + sys_unlinkat(-100, work, 512)) & 0 in
  okv == 1 ? (0 + ((_cl + dcli_write_all(1, dcli_o_out(m), s1cd_lit_boot_done(dcli_o_out(m)) - 1)) & 0)) : (1 + _cl);

// ---- dcli_main ----
// Stage 2.2: --diag=json flag, i64 idiv/mod guards, 7+ arg frame offsets, multiline 64-arg sig check.
effect(mmap)
fn s1cd_lit_cmd_diag_json(b:int) -> int =
  11 + ((wr_u64_le(b, 0, 7655388609677372717) + wr_u32_le(b, 8, 7237491)) & 0);

effect(mmap)
fn s1cd_dcli_is_diag_json(ptr:int, tmp:int) -> int =
  dcli_cstr_eq(ptr, tmp + (s1cd_lit_cmd_diag_json(tmp) & 0));

fn s1cd_dcli_i64_min() -> int = 0 - 9223372036854775807 - 1;
fn s1cd_dcli_idiv_safe(a:int, b:int) -> int =
  b == 0 ? 9001 : (a == s1cd_dcli_i64_min() && b == (0 - 1)) ? 9002 : (a / b);
fn s1cd_dcli_mod_safe(a:int, b:int) -> int =
  b == 0 ? 9001 : (a == s1cd_dcli_i64_min() && b == (0 - 1)) ? 9002 : (a - (a / b) * b);
fn s1cd_dcli_guard_frame(arity:int) -> int = arity <= 0 ? 0 : (((arity + 1) / 2) * 16);
fn s1cd_dcli_arg_stack_offset(arity:int, i:int) -> int =
  i < 6 ? 8 * i : s1cd_dcli_guard_frame(arity) + 8 + 8 * (i - 6);
fn s1cd_dcli_fn_sig_valid_multiline(has_arrow:int, has_eq:int, param_count:int) -> int =
  (has_arrow == 1 && has_eq == 1 && param_count >= 0 && param_count <= 64) ? 1 : 0;

effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, rename, mkdirat, getpid, exit_group)
effect(mmap, openat, read, write, close, fstat, fork, execve, wait4, unlinkat, rename, mkdirat, getpid, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(8388608) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let t = dcli_o_tmp(m) in
  argc < 2 ? sys_exit(s1cd_cmd_verify_stack(m, 0)) :
  let a1 = cli_argv_ptr(1) in
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_verify_stack(t) & 0)) == 1) ?
    (let jm = (argc >= 3 && dcli_cstr_eq(cli_argv_ptr(2), t + 64 + (s1cd_lit_cmd_json(t + 64) & 0)) == 1) ? 1 : 0 in
     sys_exit(s1cd_cmd_verify_stack(m, jm))) :
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_doctor(t) & 0)) == 1) ?
    (let jm = (argc >= 3 && dcli_cstr_eq(cli_argv_ptr(2), t + 64 + (s1cd_lit_cmd_json(t + 64) & 0)) == 1) ? 1 : 0 in
     sys_exit(s1cd_cmd_verify_stack(m, jm))) :
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_json(t) & 0)) == 1) ?
    sys_exit(s1cd_cmd_verify_stack(m, 1)) :
  (s1cd_dcli_is_diag_json(a1, t) == 1) ?
    sys_exit(s1cd_cmd_verify_stack(m, 1)) :
  (dcli_cstr_eq(a1, t + (lit_cmd_bundle(t) & 0)) == 1) ?
    (argc < 4 ? sys_exit(2) : sys_exit(s1cd_cmd_bundle(m, cli_argv_ptr(2), cli_argv_ptr(3), argc))) :
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_det_compile(t) & 0)) == 1) ?
    sys_exit(s1cd_cmd_det_compile(m, argc)) :
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_fp(t) & 0)) == 1) ?
    sys_exit(cmd_bootstrap(m, argc)) :
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_ld(t) & 0)) == 1) ?
    sys_exit(dcli_cmd_list_deps(m, argc)) :
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_bootstrap(t) & 0)) == 1) ?
    sys_exit(cmd_bootstrap(m, argc)) :
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_sha256(t) & 0)) == 1) ?
    (argc < 3 ?
      (let _w = dcli_write_all(2, dcli_o_out(m), s1cd_lit_usage_sha(dcli_o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(s1cd_cmd_sha256(m, cli_argv_ptr(2)))) :
  (dcli_cstr_eq(a1, t + (s1cd_lit_cmd_check_elf64(t) & 0)) == 1) ?
    (argc < 3 ?
      (let _w = dcli_write_all(2, dcli_o_out(m), s1cd_lit_usage_elf(dcli_o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(s1cd_cmd_check_elf64(m, cli_argv_ptr(2)))) :
  (let _w = dcli_write_all(2, dcli_o_out(m), s1cd_lit_usage_main(dcli_o_out(m))) in
   sys_exit(1 + (_w & 0)));
