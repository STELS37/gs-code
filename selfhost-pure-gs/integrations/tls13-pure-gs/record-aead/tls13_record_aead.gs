// Pure-GS Zero-Libc TLS 1.3 Full Key Schedule & Record AEAD Layer
// RFC 8446 §5.1-5.3, §7.1-7.2 + RFC 8439 §2.8 ChaCha20-Poly1305 (0x1303).
// Composes isolated tls13_crypto_iso.gs (zero dependency on clobbered std/ crypto).
//
// Disjoint workspace inside s:ints (words 2048..4095):
//   2048..2079 : zero32
//   2080..2111 : empty_hash = SHA256("")
//   2112..2143 : derived intermediate (32 B)
//   2144..2175 : early_secret (32 B)
//   2176..2207 : hs_secret (32 B)
//   2208..2239 : master_secret (32 B)
//   2240..2559 : HkdfLabel staging (320 B)
//   2560..2623 : label staging (64 B)
//   2624..2687 : ctx staging (64 B)
//   2688..2751 : secret staging (64 B)
//   3072..3083 : per-record 12-byte nonce
//   3088..3119 : Poly1305 one-time key (32 B)
//   3120..3151 : key copy (32 B)
//   3152..3163 : iv copy (12 B)
//   3168..3183 : computed Poly1305 tag (16 B)
//   3200..3967 : mac_data staging (768 B)

fn t13a_fail(s:ints, st_off:int, code:int) -> ints =
  ints_set(ints_set(s, st_off, 0), st_off + 1, code);

fn t13a_ok(s:ints, st_off:int, len_val:int) -> ints =
  ints_set(ints_set(ints_set(s, st_off, 1), st_off + 1, 0), st_off + 2, len_val);

// =========================================================================
// RFC 8446 §7.1 Key Schedule
// =========================================================================
fn t13a_write_prefix_tls13(s:ints, off:int) -> ints =
  // "tls13 " = [116, 108, 115, 49, 51, 32]
  iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(s,
    off, 116), off + 1, 108), off + 2, 115),
    off + 3, 49), off + 4, 51), off + 5, 32);

// HkdfLabel = uint16(out_len) || uint8(6+label_len) || "tls13 " || label || uint8(ctx_len) || ctx
fn t13a_hkdf_expand_label(s:ints, secret_off:int, label_off:int, label_len:int, ctx_off:int, ctx_len:int, out_len:int, out_off:int) -> ints =
  let full_lbl_len = 6 + label_len in
  let info_len = 2 + 1 + full_lbl_len + 1 + ctx_len in
  let s0 = iso_w8(iso_w8(iso_w8(s,
    2240, (out_len >> 8) & 255),
    2241, out_len & 255),
    2242, full_lbl_len & 255) in
  let s1 = t13a_write_prefix_tls13(s0, 2243) in
  let s2 = iso_copy(s1, label_off, 2249, label_len) in
  let s3 = iso_w8(s2, 2249 + label_len, ctx_len & 255) in
  let s4 = iso_copy(s3, ctx_off, 2250 + label_len, ctx_len) in
  iso_hkdf_expand(s4, secret_off, 2240, info_len, out_len, out_off);

fn t13a_derive_secret(s:ints, secret_off:int, label_off:int, label_len:int, tx_hash_off:int, out_off:int) -> ints =
  t13a_hkdf_expand_label(s, secret_off, label_off, label_len, tx_hash_off, 32, 32, out_off);

// Label helper writers (into 2560..2575)
fn t13a_lbl_derived(s:ints) -> ints =
  // "derived" (7)
  iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(s,
    2560, 100), 2561, 101), 2562, 114), 2563, 105),
    2564, 118), 2565, 101), 2566, 100);

fn t13a_lbl_key(s:ints) -> ints =
  // "key" (3)
  iso_w8(iso_w8(iso_w8(s, 2560, 107), 2561, 101), 2562, 121);

fn t13a_lbl_iv(s:ints) -> ints =
  // "iv" (2)
  iso_w8(iso_w8(s, 2560, 105), 2561, 118);

fn t13a_lbl_finished(s:ints) -> ints =
  // "finished" (8)
  iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(s,
    2560, 102), 2561, 105), 2562, 110), 2563, 105),
    2564, 115), 2565, 104), 2566, 101), 2567, 100);

fn t13a_lbl_traffic_upd(s:ints) -> ints =
  // "traffic upd" (11)
  iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(s,
    2560, 116), 2561, 114), 2562, 97), 2563, 102),
    2564, 102), 2565, 105), 2566, 99), 2567, 32),
    2568, 117), 2569, 112), 2570, 100);

fn t13a_init_empty_hash(s:ints) -> ints =
  let s0 = iso_zero(s, 2048, 32) in
  iso_sha256_run(s0, 2048, 0, 2080);

// Early Secret = HKDF-Extract(0, PSK) where PSK=0^32 when has_psk==0
fn t13a_early_secret(s:ints, psk_off:int, has_psk:int, out_off:int) -> ints =
  let s0 = iso_zero(s, 2048, 32) in
  let ikm = has_psk == 1 ? psk_off : 2048 in
  iso_hkdf_extract(s0, 2048, 32, ikm, 32, out_off);

// Handshake Secret = HKDF-Extract(Derive-Secret(early, "derived", SHA256("")), ECDHE)
fn t13a_handshake_secret(s:ints, early_off:int, ecdhe_off:int, out_off:int) -> ints =
  let s0 = t13a_init_empty_hash(s) in
  let s1 = t13a_lbl_derived(s0) in
  let s2 = t13a_derive_secret(s1, early_off, 2560, 7, 2080, 2112) in
  iso_hkdf_extract(s2, 2112, 32, ecdhe_off, 32, out_off);

// Master Secret = HKDF-Extract(Derive-Secret(hs, "derived", SHA256("")), 0^32)
fn t13a_master_secret(s:ints, hs_off:int, out_off:int) -> ints =
  let s0 = t13a_init_empty_hash(s) in
  let s1 = t13a_lbl_derived(s0) in
  let s2 = t13a_derive_secret(s1, hs_off, 2560, 7, 2080, 2112) in
  iso_hkdf_extract(s2, 2112, 32, 2048, 32, out_off);

// Derive 32-byte ChaCha20 key and 12-byte IV from a traffic secret
fn t13a_derive_key_iv(s:ints, traffic_secret_off:int, key_out_off:int, iv_out_off:int) -> ints =
  let s0 = t13a_hkdf_expand_label(t13a_lbl_key(s), traffic_secret_off, 2560, 3, 2624, 0, 32, key_out_off) in
  t13a_hkdf_expand_label(t13a_lbl_iv(s0), traffic_secret_off, 2560, 2, 2624, 0, 12, iv_out_off);

// Derive 32-byte finished_key
fn t13a_derive_finished_key(s:ints, base_secret_off:int, fk_out_off:int) -> ints =
  t13a_hkdf_expand_label(t13a_lbl_finished(s), base_secret_off, 2560, 8, 2624, 0, 32, fk_out_off);

// verify_data = HMAC-SHA256(finished_key, transcript_hash)
fn t13a_finished_verify(s:ints, fk_off:int, tx_hash_off:int, out_off:int) -> ints =
  iso_hmac_sha256(s, fk_off, 32, tx_hash_off, 32, out_off);

// RFC 8446 §7.2 KeyUpdate: next_secret = HKDF-Expand-Label(curr_secret, "traffic upd", "", 32)
fn t13a_key_update(s:ints, traffic_secret_off:int, out_off:int) -> ints =
  t13a_hkdf_expand_label(t13a_lbl_traffic_upd(s), traffic_secret_off, 2560, 11, 2624, 0, 32, out_off);

// =========================================================================
// RFC 8446 §5.1-5.3 Record Layer + RFC 8439 §2.8 ChaCha20-Poly1305 AEAD
// =========================================================================
fn t13a_nonce_step(s:ints, i:int, iv_off:int, seq:int, out_off:int) -> ints =
  let shift = i < 4 ? 0 : ((11 - i) * 8) in
  let sb = i < 4 ? 0 : ((seq >> shift) & 255) in
  iso_w8(s, out_off + i, iso_u8(s, iv_off + i) ^ sb);

// RFC 8446 §5.3: per-record nonce = iv XOR padded_be64(seq_num)
fn t13a_make_nonce(s:ints, iv_off:int, seq:int, out_off:int) -> ints =
  iterate(t13a_nonce_step, 12, s, iv_off, seq, out_off);

fn t13a_pad16(n:int) -> int =
  let r = n & 15 in r == 0 ? 0 : (16 - r);

// mac_data = aad || pad16(aad) || ct || pad16(ct) || le64(aad_len) || le64(ct_len) -> s[3200..]
fn t13a_build_mac_data(s:ints, aad_off:int, aad_len:int, ct_off:int, ct_len:int) -> ints =
  let pa = t13a_pad16(aad_len) in
  let pc = t13a_pad16(ct_len) in
  let o1 = 3200 + aad_len in
  let o2 = o1 + pa in
  let o3 = o2 + ct_len in
  let o4 = o3 + pc in
  let s0 = iso_copy(s, aad_off, 3200, aad_len) in
  let s1 = iso_zero(s0, o1, pa) in
  let s2 = iso_copy(s1, ct_off, o2, ct_len) in
  let s3 = iso_zero(s2, o3, pc) in
  iso_store_le64(iso_store_le64(s3, o4, aad_len), o4 + 8, ct_len);

// Derive Poly1305 OTK = ChaCha20Block(key=3120, counter=0, nonce=3072)[0..31] -> s[3088..3119]
fn t13a_derive_otk(s:ints) -> ints =
  let s0 = iso_chacha20_block(s, 3120, 0, 3072, 1568) in
  iso_copy(s0, 1568, 3088, 32);

// RFC 8439 §2.8 AEAD ChaCha20-Poly1305 Seal (max mac_data = 768 B)
fn t13a_aead_seal(s:ints, key_off:int, nonce_off:int, aad_off:int, aad_len:int, pt_off:int, pt_len:int, ct_off:int, tag_off:int, st_off:int) -> ints =
  let mac_len = aad_len + t13a_pad16(aad_len) + pt_len + t13a_pad16(pt_len) + 16 in
  (aad_len < 0 || pt_len < 0 || mac_len > 768) ? t13a_fail(s, st_off, 1) :
  let s0 = iso_copy(iso_copy(s, key_off, 3120, 32), nonce_off, 3072, 12) in
  let s1 = t13a_derive_otk(s0) in
  let s2 = iso_chacha20_xor(s1, 3120, 1, 3072, pt_off, pt_len, ct_off) in
  let s3 = t13a_build_mac_data(s2, aad_off, aad_len, ct_off, pt_len) in
  let s4 = iso_poly1305_mac(s3, 3088, 3200, mac_len, tag_off) in
  t13a_ok(s4, st_off, pt_len + 16);

// RFC 8439 §2.8 AEAD ChaCha20-Poly1305 Open (fail-closed, constant-time tag verify, err=3)
fn t13a_aead_open_after_verify(s:ints, ct_off:int, ct_len:int, tag_off:int, pt_off:int, st_off:int) -> ints =
  iso_ct_eq(s, 3168, tag_off, 16) != 1 ? t13a_fail(s, st_off, 3) :
  let s0 = iso_chacha20_xor(s, 3120, 1, 3072, ct_off, ct_len, pt_off) in
  t13a_ok(s0, st_off, ct_len);

fn t13a_aead_open(s:ints, key_off:int, nonce_off:int, aad_off:int, aad_len:int, ct_off:int, ct_len:int, tag_off:int, pt_off:int, st_off:int) -> ints =
  let mac_len = aad_len + t13a_pad16(aad_len) + ct_len + t13a_pad16(ct_len) + 16 in
  (aad_len < 0 || ct_len < 0 || mac_len > 768) ? t13a_fail(s, st_off, 1) :
  let s0 = iso_copy(iso_copy(s, key_off, 3120, 32), nonce_off, 3072, 12) in
  let s1 = t13a_derive_otk(s0) in
  let s2 = t13a_build_mac_data(s1, aad_off, aad_len, ct_off, ct_len) in
  let s3 = iso_poly1305_mac(s2, 3088, 3200, mac_len, 3168) in
  t13a_aead_open_after_verify(s3, ct_off, ct_len, tag_off, pt_off, st_off);

// TLS 1.3 TLSCiphertext Seal:
//   header = [23, 0x03, 0x03, hi(inner_len+16), lo(inner_len+16)]
//   inner  = pt || inner_ct || zeros(pad_len)
//   out    = header || AEAD_Encrypt(inner) || tag
//   st_off[0]=1, [1]=0, [2]=total_record_len (5 + inner_len + 16)
fn t13a_rec_seal_done(s:ints, total_len:int, st_off:int) -> ints =
  ints_get(s, st_off, 0) != 1 ? s : ints_set(s, st_off + 2, total_len);

fn t13a_record_seal(s:ints, key_off:int, iv_off:int, seq:int, inner_ct:int, pt_off:int, pt_len:int, pad_len:int, rec_out_off:int, st_off:int) -> ints =
  let inner_len = pt_len + 1 + pad_len in
  let frag_len = inner_len + 16 in
  (pt_len < 0 || pad_len < 0 || frag_len > 640 || inner_ct <= 0 || inner_ct > 255) ?
    t13a_fail(s, st_off, 1) :
  let s0 = iso_w8(iso_w8(iso_w8(iso_w8(iso_w8(s,
    rec_out_off, 23), rec_out_off + 1, 3), rec_out_off + 2, 3),
    rec_out_off + 3, (frag_len >> 8) & 255), rec_out_off + 4, frag_len & 255) in
  let s1 = iso_copy(s0, pt_off, rec_out_off + 5, pt_len) in
  let s2 = iso_w8(s1, rec_out_off + 5 + pt_len, inner_ct) in
  let s3 = iso_zero(s2, rec_out_off + 6 + pt_len, pad_len) in
  let s4 = t13a_make_nonce(s3, iv_off, seq, 3072) in
  t13a_rec_seal_done(
    t13a_aead_seal(s4, key_off, 3072, rec_out_off, 5, rec_out_off + 5, inner_len, rec_out_off + 5, rec_out_off + 5 + inner_len, st_off),
    5 + frag_len, st_off);

// Find last non-zero byte in s[off..off+n-1]. Returns index (0..n-1) or -1 if all zero.
fn t13a_find_ct_step(acc:int, i:int, s:ints, off:int) -> int =
  iso_u8(s, off + i) != 0 ? i : acc;

fn t13a_strip_inner(s:ints, out_off:int, inner_len:int, st_off:int) -> ints =
  ints_get(s, st_off, 0) != 1 ? s :
  let idx = iterate(t13a_find_ct_step, inner_len, -1, s, out_off) in
  idx < 0 ? t13a_fail(s, st_off, 5) :
  let ct = iso_u8(s, out_off + idx) in
  ints_set(ints_set(ints_set(ints_set(s, st_off, 1), st_off + 1, 0), st_off + 2, idx), st_off + 3, ct);

// TLS 1.3 TLSCiphertext Open (fail-closed):
//   st_off[0]=ok(1/0), [1]=err(0=ok, 1=bad_len, 3=tag_mismatch, 4=bad_hdr, 5=no_inner_ct)
//   st_off[2]=payload_len, [3]=inner_content_type
fn t13a_record_open(s:ints, key_off:int, iv_off:int, seq:int, rec_off:int, rec_len:int, pt_out_off:int, st_off:int) -> ints =
  rec_len < 22 ? t13a_fail(s, st_off, 1) :
  let rtype = iso_u8(s, rec_off) in
  let vhi = iso_u8(s, rec_off + 1) in
  let vlo = iso_u8(s, rec_off + 2) in
  let frag_len = (iso_u8(s, rec_off + 3) << 8) | iso_u8(s, rec_off + 4) in
  (rtype != 23 || vhi != 3 || vlo != 3) ? t13a_fail(s, st_off, 4) :
  frag_len != rec_len - 5 ? t13a_fail(s, st_off, 1) :
  let inner_len = frag_len - 16 in
  let s0 = t13a_make_nonce(s, iv_off, seq, 3072) in
  t13a_strip_inner(
    t13a_aead_open(s0, key_off, 3072, rec_off, 5, rec_off + 5, inner_len, rec_off + 5 + inner_len, pt_out_off, st_off),
    pt_out_off, inner_len, st_off);
