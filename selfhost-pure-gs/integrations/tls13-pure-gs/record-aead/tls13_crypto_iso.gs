// Isolated Pure-GS Zero-Libc Crypto Primitives for TLS 1.3 Record AEAD
// Implements FIPS 180-4 SHA-256, RFC 2104 HMAC-SHA256, RFC 5869 HKDF-SHA256,
// RFC 8439 ChaCha20 (block + stream XOR), and RFC 8439 Poly1305 (5x26-bit limbs).
// Zero dependency on std/{sha256,chacha20,poly1305} to avoid colliding with
// parallel restoration work in std/.
//
// Disjoint workspace inside s:ints (words 0..2047):
//   0..511    : SHA-256 (H=0..7, V=8..15, W=16..79, BLK=80..143, K=144..207, TMP=208..215, DIG=224..255)
//   512..1023 : HMAC-SHA256 (K0=512..575, IPAD=576..639, OPAD=640..703, BUF=704..1023)
//   1024..1535: HKDF-SHA256 (PRK=1024..1055, T=1056..1087, IN=1088..1343, OKM=1344..1407)
//   1536..1791: ChaCha20 (INIT=1536..1551, WORK=1552..1567, KS=1568..1631)
//   1792..2047: Poly1305 (R=1792..1796, S=1797..1800, H=1801..1805, S5=1806..1809, BLK=1816..1831, TAG=1832..1847)

fn iso_u8(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn iso_w8(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn iso_m32(x:int) -> int = x & 4294967295;
fn iso_i32(x:int) -> int =
  let v = x & 4294967295 in v >= 2147483648 ? v - 4294967296 : v;
fn iso_get_u32(s:ints, o:int, d:int) -> int = ints_get(s, o, d) & 4294967295;
fn iso_set_u32(s:ints, o:int, v:int) -> ints = ints_set(s, o, iso_i32(v));

fn iso_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);
fn iso_zero_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn iso_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(iso_copy_step, n, s, src, dst);
fn iso_zero(s:ints, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(iso_zero_step, n, s, dst);

fn iso_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (iso_u8(s, a + i) ^ iso_u8(s, b + i));
fn iso_ct_eq(s:ints, a:int, b:int, n:int) -> int =
  iterate(iso_eq_step, n, 0, s, a, b) == 0 ? 1 : 0;

fn iso_load_be32(s:ints, o:int) -> int =
  ((iso_u8(s, o) << 24) | (iso_u8(s, o + 1) << 16) | (iso_u8(s, o + 2) << 8) | iso_u8(s, o + 3)) & 4294967295;

fn iso_store_be32(s:ints, o:int, v:int) -> ints =
  let x = v & 4294967295 in
  iso_w8(iso_w8(iso_w8(iso_w8(s, o, x >> 24), o + 1, x >> 16), o + 2, x >> 8), o + 3, x);

fn iso_load_le32(s:ints, o:int) -> int =
  (iso_u8(s, o) | (iso_u8(s, o + 1) << 8) | (iso_u8(s, o + 2) << 16) | (iso_u8(s, o + 3) << 24)) & 4294967295;

fn iso_store_le32(s:ints, o:int, v:int) -> ints =
  let x = v & 4294967295 in
  iso_w8(iso_w8(iso_w8(iso_w8(s, o, x), o + 1, x >> 8), o + 2, x >> 16), o + 3, x >> 24);

fn iso_store_le64(s:ints, o:int, v:int) -> ints =
  iso_store_le32(iso_store_le32(s, o, v), o + 4, (v >> 32) & 4294967295);

fn iso_rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn iso_rotl32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u << n) | (u >> (32 - n))) & 4294967295;

// =========================================================================
// FIPS 180-4 SHA-256 (s[0..255])
// =========================================================================
fn sha_init_k0(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    144, 1116352408), 145, 1899447441), 146, -1245643825), 147, -373957723),
    148, 961987163),  149, 1508970993), 150, -1841331548), 151, -1424204075);
fn sha_init_k1(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    152, -670586216), 153, 310598401),  154, 607225278),  155, 1426881987),
    156, 1925078388), 157, -2132889090), 158, -1680079193), 159, -1046744716);
fn sha_init_k2(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    160, -459576895), 161, -272742522), 162, 264347078),  163, 604807628),
    164, 770255983),  165, 1249150122), 166, 1555081692), 167, 1996064986);
fn sha_init_k3(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    168, -1740746414), 169, -1473132947), 170, -1341970488), 171, -1084653625),
    172, -958395405), 173, -710438585), 174, 113926993),  175, 338241895);
fn sha_init_k4(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    176, 666307205),  177, 773529912),  178, 1294757372), 179, 1396182291),
    180, 1695183700), 181, 1986661051), 182, -2117940946), 183, -1838011259);
fn sha_init_k5(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    184, -1564481375), 185, -1474664885), 186, -1035236496), 187, -949202525),
    188, -778901479), 189, -694614492), 190, -200395387), 191, 275423344);
fn sha_init_k6(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    192, 430227734),  193, 506948616),  194, 659060556),  195, 883997877),
    196, 958139571),  197, 1322822218), 198, 1537002063), 199, 1747873779);
fn sha_init_k7(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    200, 1955562222), 201, 2024104815), 202, -2067236844), 203, -1933114872),
    204, -1866530822), 205, -1538233109), 206, -1090935817), 207, -965641998);

fn sha_init_h(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    0, 1779033703), 1, -1150833019), 2, 1013904242), 3, -1521486534),
    4, 1359893119), 5, -1694144372), 6, 528734635),  7, 1541459225);

fn sha_init(s:ints) -> ints =
  sha_init_h(sha_init_k7(sha_init_k6(sha_init_k5(sha_init_k4(sha_init_k3(sha_init_k2(sha_init_k1(sha_init_k0(s)))))))));

fn sha_load_w_step(s:ints, i:int) -> ints =
  iso_set_u32(s, 16 + i, iso_load_be32(s, 80 + i * 4));

fn sha_ext_w_step(s:ints, idx:int) -> ints =
  let i = idx + 16 in
  let w15 = iso_get_u32(s, 16 + i - 15, 0) in
  let w2  = iso_get_u32(s, 16 + i - 2, 0) in
  let w16 = iso_get_u32(s, 16 + i - 16, 0) in
  let w7  = iso_get_u32(s, 16 + i - 7, 0) in
  let s0 = iso_rotr32(w15, 7) ^ iso_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = iso_rotr32(w2, 17) ^ iso_rotr32(w2, 19) ^ (w2 >> 10) in
  iso_set_u32(s, 16 + i, (w16 + s0 + w7 + s1) & 4294967295);

fn sha_round_step(s:ints, i:int) -> ints =
  let a = iso_get_u32(s, 8, 0) in
  let b = iso_get_u32(s, 9, 0) in
  let c = iso_get_u32(s, 10, 0) in
  let d = iso_get_u32(s, 11, 0) in
  let e = iso_get_u32(s, 12, 0) in
  let f = iso_get_u32(s, 13, 0) in
  let g = iso_get_u32(s, 14, 0) in
  let h = iso_get_u32(s, 15, 0) in
  let S1 = iso_rotr32(e, 6) ^ iso_rotr32(e, 11) ^ iso_rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = (h + S1 + ch + iso_get_u32(s, 144 + i, 0) + iso_get_u32(s, 16 + i, 0)) & 4294967295 in
  let S0 = iso_rotr32(a, 2) ^ iso_rotr32(a, 13) ^ iso_rotr32(a, 22) in
  let maj = (a & b) ^ (a & c) ^ (b & c) in
  let t2 = (S0 + maj) & 4294967295 in
  iso_set_u32(iso_set_u32(iso_set_u32(iso_set_u32(iso_set_u32(iso_set_u32(iso_set_u32(iso_set_u32(s,
    15, g), 14, f), 13, e), 12, (d + t1) & 4294967295),
    11, c), 10, b), 9, a),  8, (t1 + t2) & 4294967295);

fn sha_copy_h_to_v(s:ints, i:int) -> ints =
  iso_set_u32(s, 8 + i, iso_get_u32(s, i, 0));

fn sha_add_v_to_h(s:ints, i:int) -> ints =
  iso_set_u32(s, i, (iso_get_u32(s, i, 0) + iso_get_u32(s, 8 + i, 0)) & 4294967295);

fn sha_compress_blk(s:ints) -> ints =
  let s0 = iterate(sha_load_w_step, 16, s) in
  let s1 = iterate(sha_ext_w_step, 48, s0) in
  let s2 = iterate(sha_copy_h_to_v, 8, s1) in
  let s3 = iterate(sha_round_step, 64, s2) in
  iterate(sha_add_v_to_h, 8, s3);

// Load byte at message index `pos` with SHA-256 padding for message of length `msg_len`
fn sha_pad_len_byte(msg_len:int, pos:int, total_len:int) -> int =
  let bit_len = msg_len * 8 in
  let sh = (total_len - 1 - pos) * 8 in
  (bit_len >> sh) & 255;

fn sha_fill_blk_step(s:ints, j:int, msg_off:int, msg_len:int, base_pos:int, total_len:int) -> ints =
  let pos = base_pos + j in
  let b = pos < msg_len ? iso_u8(s, msg_off + pos) :
          pos == msg_len ? 128 :
          pos < total_len - 8 ? 0 :
          sha_pad_len_byte(msg_len, pos, total_len) in
  iso_w8(s, 80 + j, b);

fn sha_blk_loop_step(s:ints, bi:int, msg_off:int, msg_len:int, total_len:int) -> ints =
  sha_compress_blk(iterate(sha_fill_blk_step, 64, s, msg_off, msg_len, bi * 64, total_len));

fn sha_emit_step(s:ints, i:int, out_off:int) -> ints =
  iso_store_be32(s, out_off + i * 4, iso_get_u32(s, i, 0));

fn sha_run_blocks(s:ints, msg_off:int, msg_len:int, nblk:int, out_off:int) -> ints =
  let s1 = iterate(sha_blk_loop_step, nblk, s, msg_off, msg_len, nblk * 64) in
  iterate(sha_emit_step, 8, s1, out_off);

fn iso_sha256_run(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  sha_run_blocks(sha_init(s), msg_off, msg_len, (msg_len + 72) / 64, out_off);

// =========================================================================
// RFC 2104 HMAC-SHA256 (s[512..1023], max msg_len <= 256 B)
// =========================================================================
fn hmac_xor_step(s:ints, i:int) -> ints =
  let kb = iso_u8(s, 512 + i) in
  iso_w8(iso_w8(s, 576 + i, kb ^ 54), 640 + i, kb ^ 92);

fn hmac_prep_key(s:ints, key_off:int, key_len:int) -> ints =
  let s0 = iso_zero(s, 512, 64) in
  key_len > 64 ? iso_sha256_run(s0, key_off, key_len, 512) : iso_copy(s0, key_off, 512, key_len);

fn iso_hmac_sha256(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int, out_off:int) -> ints =
  let s0 = iterate(hmac_xor_step, 64, hmac_prep_key(s, key_off, key_len)) in
  let s1 = iso_copy(iso_copy(s0, 576, 704, 64), msg_off, 768, msg_len) in
  let s2 = iso_sha256_run(s1, 704, 64 + msg_len, 224) in
  let s3 = iso_copy(iso_copy(s2, 640, 704, 64), 224, 768, 32) in
  iso_sha256_run(s3, 704, 96, out_off);

// =========================================================================
// RFC 5869 HKDF-SHA256 (s[1024..1535], max info_len <= 192 B, out_len <= 64 B)
// =========================================================================
fn iso_hkdf_extract(s:ints, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int, prk_off:int) -> ints =
  let s0 = salt_len == 0 ? iso_zero(s, 1024, 32) : s in
  let eff_salt = salt_len == 0 ? 1024 : salt_off in
  let eff_len = salt_len == 0 ? 32 : salt_len in
  iso_hmac_sha256(s0, eff_salt, eff_len, ikm_off, ikm_len, prk_off);

fn hkdf_block_step(s:ints, bi:int, info_off:int, info_len:int) -> ints =
  let prev_len = bi == 0 ? 0 : 32 in
  let s0 = bi == 0 ? s : iso_copy(s, 1056, 1088, 32) in
  let s1 = iso_copy(s0, info_off, 1088 + prev_len, info_len) in
  let s2 = iso_w8(s1, 1088 + prev_len + info_len, bi + 1) in
  let s3 = iso_hmac_sha256(s2, 1024, 32, 1088, prev_len + info_len + 1, 1056) in
  iso_copy(s3, 1056, 1344 + bi * 32, 32);

fn iso_hkdf_expand(s:ints, prk_off:int, info_off:int, info_len:int, out_len:int, okm_off:int) -> ints =
  let nblk = (out_len + 31) / 32 in
  let s0 = iso_copy(s, prk_off, 1024, 32) in
  let s1 = iterate(hkdf_block_step, nblk, s0, info_off, info_len) in
  iso_copy(s1, 1344, okm_off, out_len);

// =========================================================================
// RFC 8439 §2.3-2.4 ChaCha20 (s[1536..1791])
// =========================================================================
fn cc_qround(s:ints, a:int, b:int, c:int, d:int) -> ints =
  let va = iso_get_u32(s, 1552 + a, 0) in
  let vb = iso_get_u32(s, 1552 + b, 0) in
  let vc = iso_get_u32(s, 1552 + c, 0) in
  let vd = iso_get_u32(s, 1552 + d, 0) in
  let a1 = (va + vb) & 4294967295 in
  let d1 = iso_rotl32(vd ^ a1, 16) in
  let c1 = (vc + d1) & 4294967295 in
  let b1 = iso_rotl32(vb ^ c1, 12) in
  let a2 = (a1 + b1) & 4294967295 in
  let d2 = iso_rotl32(d1 ^ a2, 8) in
  let c2 = (c1 + d2) & 4294967295 in
  let b2 = iso_rotl32(b1 ^ c2, 7) in
  iso_set_u32(iso_set_u32(iso_set_u32(iso_set_u32(s, 1552 + a, a2), 1552 + b, b2), 1552 + c, c2), 1552 + d, d2);

fn cc_dbl_round(s:ints, i:int) -> ints =
  let s0 = cc_qround(s, 0, 4, 8, 12) in
  let s1 = cc_qround(s0, 1, 5, 9, 13) in
  let s2 = cc_qround(s1, 2, 6, 10, 14) in
  let s3 = cc_qround(s2, 3, 7, 11, 15) in
  let s4 = cc_qround(s3, 0, 5, 10, 15) in
  let s5 = cc_qround(s4, 1, 6, 11, 12) in
  let s6 = cc_qround(s5, 2, 7, 8, 13) in
  cc_qround(s6, 3, 4, 9, 14);

fn cc_copy_init_to_work(s:ints, i:int) -> ints =
  iso_set_u32(s, 1552 + i, iso_get_u32(s, 1536 + i, 0));

fn cc_add_init_emit(s:ints, i:int, out_off:int) -> ints =
  let v = (iso_get_u32(s, 1552 + i, 0) + iso_get_u32(s, 1536 + i, 0)) & 4294967295 in
  iso_store_le32(s, out_off + i * 4, v);

fn cc_load_key_step(s:ints, i:int, key_off:int) -> ints =
  iso_set_u32(s, 1536 + 4 + i, iso_load_le32(s, key_off + i * 4));

fn iso_chacha20_block(s:ints, key_off:int, counter:int, nonce_off:int, out_off:int) -> ints =
  let s0 = iso_set_u32(iso_set_u32(iso_set_u32(iso_set_u32(s,
    1536, 1634760805), 1537, 857760878), 1538, 2036477234), 1539, 1797285236) in
  let s1 = iterate(cc_load_key_step, 8, s0, key_off) in
  let s2 = iso_set_u32(iso_set_u32(iso_set_u32(iso_set_u32(s1,
    1548, counter & 4294967295),
    1549, iso_load_le32(s1, nonce_off)),
    1550, iso_load_le32(s1, nonce_off + 4)),
    1551, iso_load_le32(s1, nonce_off + 8)) in
  let s3 = iterate(cc_copy_init_to_work, 16, s2) in
  let s4 = iterate(cc_dbl_round, 10, s3) in
  iterate(cc_add_init_emit, 16, s4, out_off);

fn cc_xor_byte_step(s:ints, i:int, in_off:int, out_off:int, base:int) -> ints =
  iso_w8(s, out_off + base + i, iso_u8(s, in_off + base + i) ^ iso_u8(s, 1568 + i));

fn cc_xor_blk_step(s:ints, bi:int, key_off:int, counter:int, nonce_off:int, in_off:int, total_len:int, out_off:int) -> ints =
  let base = bi * 64 in
  let rem = total_len - base in
  let take = rem > 64 ? 64 : rem in
  let s0 = iso_chacha20_block(s, key_off, counter + bi, nonce_off, 1568) in
  iterate(cc_xor_byte_step, take, s0, in_off, out_off, base);

fn iso_chacha20_xor(s:ints, key_off:int, counter:int, nonce_off:int, in_off:int, len:int, out_off:int) -> ints =
  len <= 0 ? s :
  let nblk = (len + 63) / 64 in
  iterate(cc_xor_blk_step, nblk, s, key_off, counter, nonce_off, in_off, len, out_off);

// =========================================================================
// RFC 8439 §2.5 Poly1305 (5x26-bit limbs, s[1792..1847])
// =========================================================================
fn poly_init_key(s:ints, key_off:int) -> ints =
  let t0 = iso_load_le32(s, key_off) & 268435455 in
  let t1 = iso_load_le32(s, key_off + 4) & 268435452 in
  let t2 = iso_load_le32(s, key_off + 8) & 268435452 in
  let t3 = iso_load_le32(s, key_off + 12) & 268435452 in
  let r0 = t0 & 67108863 in
  let r1 = ((t0 >> 26) | (t1 << 6)) & 67108863 in
  let r2 = ((t1 >> 20) | (t2 << 12)) & 67108863 in
  let r3 = ((t2 >> 14) | (t3 << 18)) & 67108863 in
  let r4 = (t3 >> 8) & 67108863 in
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(s,
    1792, r0), 1793, r1), 1794, r2), 1795, r3), 1796, r4) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0,
    1806, r1 * 5), 1807, r2 * 5), 1808, r3 * 5), 1809, r4 * 5) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1,
    1797, iso_i32(iso_load_le32(s1, key_off + 16))),
    1798, iso_i32(iso_load_le32(s1, key_off + 20))),
    1799, iso_i32(iso_load_le32(s1, key_off + 24))),
    1800, iso_i32(iso_load_le32(s1, key_off + 28))) in
  ints_set(ints_set(ints_set(ints_set(ints_set(s2,
    1801, 0), 1802, 0), 1803, 0), 1804, 0), 1805, 0);

fn poly_process_blk(s:ints, hibit:int) -> ints =
  let m0 = iso_load_le32(s, 1816) in
  let m1 = iso_load_le32(s, 1820) in
  let m2 = iso_load_le32(s, 1824) in
  let m3 = iso_load_le32(s, 1828) in
  let h0 = ints_get(s, 1801, 0) + (m0 & 67108863) in
  let h1 = ints_get(s, 1802, 0) + (((m0 >> 26) | (m1 << 6)) & 67108863) in
  let h2 = ints_get(s, 1803, 0) + (((m1 >> 20) | (m2 << 12)) & 67108863) in
  let h3 = ints_get(s, 1804, 0) + (((m2 >> 14) | (m3 << 18)) & 67108863) in
  let h4 = ints_get(s, 1805, 0) + ((m3 >> 8) & 16777215) + hibit in
  let r0 = ints_get(s, 1792, 0) in
  let r1 = ints_get(s, 1793, 0) in
  let r2 = ints_get(s, 1794, 0) in
  let r3 = ints_get(s, 1795, 0) in
  let r4 = ints_get(s, 1796, 0) in
  let s1 = ints_get(s, 1806, 0) in
  let s2 = ints_get(s, 1807, 0) in
  let s3 = ints_get(s, 1808, 0) in
  let s4 = ints_get(s, 1809, 0) in
  let d0 = h0*r0 + h1*s4 + h2*s3 + h3*s2 + h4*s1 in
  let d1 = h0*r1 + h1*r0 + h2*s4 + h3*s3 + h4*s2 in
  let d2 = h0*r2 + h1*r1 + h2*r0 + h3*s4 + h4*s3 in
  let d3 = h0*r3 + h1*r2 + h2*r1 + h3*r0 + h4*s4 in
  let d4 = h0*r4 + h1*r3 + h2*r2 + h3*r1 + h4*r0 in
  let c0 = d0 >> 26 in let nh0 = d0 & 67108863 in
  let d1c = d1 + c0 in let c1 = d1c >> 26 in let nh1 = d1c & 67108863 in
  let d2c = d2 + c1 in let c2 = d2c >> 26 in let nh2 = d2c & 67108863 in
  let d3c = d3 + c2 in let c3 = d3c >> 26 in let nh3 = d3c & 67108863 in
  let d4c = d4 + c3 in let c4 = d4c >> 26 in let nh4 = d4c & 67108863 in
  let fh0 = nh0 + c4 * 5 in let c5 = fh0 >> 26 in
  ints_set(ints_set(ints_set(ints_set(ints_set(s,
    1801, fh0 & 67108863),
    1802, nh1 + c5),
    1803, nh2),
    1804, nh3),
    1805, nh4);

fn poly_blk_step(s:ints, bi:int, msg_off:int, msg_len:int) -> ints =
  let base = bi * 16 in
  let rem = msg_len - base in
  let take = rem >= 16 ? 16 : rem in
  let s0 = iso_zero(s, 1816, 16) in
  let s1 = iso_copy(s0, msg_off + base, 1816, take) in
  let s2 = take < 16 ? iso_w8(s1, 1816 + take, 1) : s1 in
  let hibit = take == 16 ? 16777216 : 0 in
  poly_process_blk(s2, hibit);

fn poly_finish(s:ints, tag_off:int) -> ints =
  let h0 = ints_get(s, 1801, 0) in
  let h1 = ints_get(s, 1802, 0) in
  let h2 = ints_get(s, 1803, 0) in
  let h3 = ints_get(s, 1804, 0) in
  let h4 = ints_get(s, 1805, 0) in
  let c1 = h1 >> 26 in let h1a = h1 & 67108863 in
  let h2a = h2 + c1 in let c2 = h2a >> 26 in let h2b = h2a & 67108863 in
  let h3a = h3 + c2 in let c3 = h3a >> 26 in let h3b = h3a & 67108863 in
  let h4a = h4 + c3 in let c4 = h4a >> 26 in let h4b = h4a & 67108863 in
  let h0a = h0 + c4 * 5 in let c0 = h0a >> 26 in let h0b = h0a & 67108863 in
  let h1b = h1a + c0 in
  // Compute g = h + 5 - 2^130
  let g0 = h0b + 5 in let gc0 = g0 >> 26 in let g0m = g0 & 67108863 in
  let g1 = h1b + gc0 in let gc1 = g1 >> 26 in let g1m = g1 & 67108863 in
  let g2 = h2b + gc1 in let gc2 = g2 >> 26 in let g2m = g2 & 67108863 in
  let g3 = h3b + gc2 in let gc3 = g3 >> 26 in let g3m = g3 & 67108863 in
  let g4 = h4b + gc3 - 67108864 in
  // mask = all-1s if g4 >= 0 else 0
  let use_g = g4 >= 0 ? 1 : 0 in
  let f0 = use_g == 1 ? g0m : h0b in
  let f1 = use_g == 1 ? g1m : h1b in
  let f2 = use_g == 1 ? g2m : h2b in
  let f3 = use_g == 1 ? g3m : h3b in
  let f4 = use_g == 1 ? g4  : h4b in
  // Convert 5x26-bit to 4x32-bit LE
  let w0 = (f0 | (f1 << 26)) & 4294967295 in
  let w1 = ((f1 >> 6) | (f2 << 20)) & 4294967295 in
  let w2 = ((f2 >> 12) | (f3 << 14)) & 4294967295 in
  let w3 = ((f3 >> 18) | (f4 << 8)) & 4294967295 in
  // Add s_key mod 2^128
  let p0 = w0 + iso_get_u32(s, 1797, 0) in let pc0 = p0 >> 32 in
  let p1 = w1 + iso_get_u32(s, 1798, 0) + pc0 in let pc1 = p1 >> 32 in
  let p2 = w2 + iso_get_u32(s, 1799, 0) + pc1 in let pc2 = p2 >> 32 in
  let p3 = w3 + iso_get_u32(s, 1800, 0) + pc2 in
  iso_store_le32(iso_store_le32(iso_store_le32(iso_store_le32(s,
    tag_off, p0), tag_off + 4, p1), tag_off + 8, p2), tag_off + 12, p3);

fn iso_poly1305_mac(s:ints, key_off:int, msg_off:int, msg_len:int, tag_off:int) -> ints =
  let nblk = msg_len <= 0 ? 0 : (msg_len + 15) / 16 in
  let s0 = poly_init_key(s, key_off) in
  let s1 = iterate(poly_blk_step, nblk, s0, msg_off, msg_len) in
  poly_finish(s1, tag_off);
