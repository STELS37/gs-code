// Pure-GS Zero-Libc TLS 1.3 Record Layer & ChaCha20-Poly1305 AEAD (0x1303)
// RFC 8446 §5.1-5.2 + RFC 8439 §2.8. Reuses std/chacha20, std/poly1305, std/binary.
// Strict single-use linear `ints` passing for gs_driver_p3.elf.
//
// Internal scratch layout (disjoint from std/hkdf 2048..4063):
//   s[4200..4211] : 12-byte per-record nonce (iv XOR seq_be64)
//   s[4216..4247] : 32-byte Poly1305 one-time key (OTK)
//   s[4256..4287] : 32-byte key copy
//   s[4288..4299] : 12-byte iv copy
//   s[4304..4319] : 16-byte computed Poly1305 tag
//   s[4320..4351] : 32-byte zero buffer
//   s[4352..4799] : mac_data staging (448 B)
//   s[4800..7800] : caller-owned buffers
import std/binary
import std/chacha20
import std/poly1305

fn tr_u8(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn tr_w8(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn tr_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);
fn tr_zero_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn tr_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(tr_copy_step, n, s, src, dst);
fn tr_zero(s:ints, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(tr_zero_step, n, s, dst);

fn tr_fail(s:ints, status_off:int, code:int) -> ints =
  ints_set(ints_set(s, status_off, 0), status_off + 1, code);

fn tr_store_le64(s:ints, dst:int, v:int) -> ints =
  tr_w8(tr_w8(tr_w8(tr_w8(tr_w8(tr_w8(tr_w8(tr_w8(s,
    dst, v & 255),
    dst + 1, (v >> 8) & 255),
    dst + 2, (v >> 16) & 255),
    dst + 3, (v >> 24) & 255),
    dst + 4, (v >> 32) & 255),
    dst + 5, (v >> 40) & 255),
    dst + 6, (v >> 48) & 255),
    dst + 7, (v >> 56) & 255);

// RFC 8446 §5.3: nonce = iv XOR padded_be64(seq_num)
fn tr_nonce_step(s:ints, i:int, iv_off:int, seq:int, out_off:int) -> ints =
  let shift = i < 4 ? 0 : ((11 - i) * 8) in
  let sb = i < 4 ? 0 : ((seq >> shift) & 255) in
  tr_w8(s, out_off + i, tr_u8(s, iv_off + i) ^ sb);

fn tls13_make_nonce(s:ints, iv_off:int, seq:int, out_off:int) -> ints =
  iterate(tr_nonce_step, 12, s, iv_off, seq, out_off);

fn tr_pad16(n:int) -> int =
  let r = n & 15 in r == 0 ? 0 : (16 - r);

// Build RFC 8439 §2.8 mac_data into s[4352..]:
//   aad || pad16(aad) || ct || pad16(ct) || le64(aad_len) || le64(ct_len)
fn tr_build_mac_data(s:ints, aad_off:int, aad_len:int, ct_off:int, ct_len:int) -> ints =
  let pa = tr_pad16(aad_len) in
  let pc = tr_pad16(ct_len) in
  let o1 = 4352 + aad_len in
  let o2 = o1 + pa in
  let o3 = o2 + ct_len in
  let o4 = o3 + pc in
  let s0 = tr_copy(s, aad_off, 4352, aad_len) in
  let s1 = tr_zero(s0, o1, pa) in
  let s2 = tr_copy(s1, ct_off, o2, ct_len) in
  let s3 = tr_zero(s2, o3, pc) in
  tr_store_le64(tr_store_le64(s3, o4, aad_len), o4 + 8, ct_len);

fn tr_ct_diff_step(acc:int, i:int, s:ints, a_off:int, b_off:int) -> int =
  acc | (tr_u8(s, a_off + i) ^ tr_u8(s, b_off + i));

fn tr_ct_eq_16(s:ints, a_off:int, b_off:int) -> int =
  iterate(tr_ct_diff_step, 16, 0, s, a_off, b_off) == 0 ? 1 : 0;

// Derive Poly1305 OTK = ChaCha20Block(key=4256, counter=0, nonce=4200)[0..31] into s[4216..4247].
fn tr_derive_otk(s:ints) -> ints =
  let s0 = std_chacha20_block_run(s, 4256, 32, 0, 4200, 12) in
  ints_get(s0, 192, 0) != 1 ? s0 : tr_copy(s0, 32, 4216, 32);

fn tr_seal_tag(s:ints, ct_off:int, ct_len:int, tag_out_off:int, aad_len:int, status_off:int) -> ints =
  let mac_len = aad_len + tr_pad16(aad_len) + ct_len + tr_pad16(ct_len) + 16 in
  let s0 = std_poly1305_mac_run(s, 4216, 32, 4352, mac_len) in
  ints_get(s0, 192, 0) != 1 ? tr_fail(s0, status_off, 2) :
  let s1 = tr_copy(s0, 96, tag_out_off, 16) in
  ints_set(ints_set(ints_set(s1, status_off, 1), status_off + 1, 0), status_off + 2, ct_len + 16);

fn tr_seal_after_enc(s:ints, aad_off:int, aad_len:int, ct_off:int, pt_len:int, tag_out_off:int, status_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? tr_fail(s, status_off, 1) :
  tr_seal_tag(tr_build_mac_data(s, aad_off, aad_len, ct_off, pt_len), ct_off, pt_len, tag_out_off, aad_len, status_off);

fn tr_seal_after_otk(s:ints, aad_off:int, aad_len:int, pt_off:int, pt_len:int, ct_off:int, tag_out_off:int, status_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? tr_fail(s, status_off, 1) :
  tr_seal_after_enc(
    std_chacha20_xor_run(s, 4256, 32, 1, 4200, 12, pt_off, pt_len, ct_off),
    aad_off, aad_len, ct_off, pt_len, tag_out_off, status_off);

// RFC 8439 §2.8 AEAD ChaCha20-Poly1305 Seal (max mac_data = 448 B).
// status_off[0]=ok(1/0), [1]=err(0=ok,1=param,2=crypto), [2]=ct_len+16
fn tls13_aead_seal(s:ints, key_off:int, nonce_off:int, aad_off:int, aad_len:int, pt_off:int, pt_len:int, ct_off:int, tag_out_off:int, status_off:int) -> ints =
  let mac_len = aad_len + tr_pad16(aad_len) + pt_len + tr_pad16(pt_len) + 16 in
  (aad_len < 0 || pt_len < 0 || mac_len > 448) ? tr_fail(s, status_off, 1) :
  let s0 = tr_copy(tr_copy(s, key_off, 4256, 32), nonce_off, 4200, 12) in
  tr_seal_after_otk(tr_derive_otk(s0), aad_off, aad_len, pt_off, pt_len, ct_off, tag_out_off, status_off);

fn tr_open_decrypt(s:ints, ct_off:int, ct_len:int, pt_out_off:int, status_off:int) -> ints =
  let s0 = std_chacha20_xor_run(s, 4256, 32, 1, 4200, 12, ct_off, ct_len, pt_out_off) in
  ints_get(s0, 192, 0) != 1 ? tr_fail(s0, status_off, 2) :
  ints_set(ints_set(ints_set(s0, status_off, 1), status_off + 1, 0), status_off + 2, ct_len);

fn tr_open_verify(s:ints, ct_off:int, ct_len:int, tag_off:int, pt_out_off:int, status_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? tr_fail(s, status_off, 2) :
  tr_ct_eq_16(s, 96, tag_off) == 1 ? tr_open_decrypt(s, ct_off, ct_len, pt_out_off, status_off) :
  tr_fail(s, status_off, 3); // err 3 = AEAD tag mismatch

fn tr_open_after_otk(s:ints, aad_off:int, aad_len:int, ct_off:int, ct_len:int, tag_off:int, pt_out_off:int, status_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? tr_fail(s, status_off, 1) :
  let mac_len = aad_len + tr_pad16(aad_len) + ct_len + tr_pad16(ct_len) + 16 in
  let s0 = tr_build_mac_data(s, aad_off, aad_len, ct_off, ct_len) in
  tr_open_verify(std_poly1305_mac_run(s0, 4216, 32, 4352, mac_len), ct_off, ct_len, tag_off, pt_out_off, status_off);

// RFC 8439 §2.8 AEAD ChaCha20-Poly1305 Open (fail-closed on tag mismatch, err=3).
fn tls13_aead_open(s:ints, key_off:int, nonce_off:int, aad_off:int, aad_len:int, ct_off:int, ct_len:int, tag_off:int, pt_out_off:int, status_off:int) -> ints =
  let mac_len = aad_len + tr_pad16(aad_len) + ct_len + tr_pad16(ct_len) + 16 in
  (aad_len < 0 || ct_len < 0 || mac_len > 448) ? tr_fail(s, status_off, 1) :
  let s0 = tr_copy(tr_copy(s, key_off, 4256, 32), nonce_off, 4200, 12) in
  tr_open_after_otk(tr_derive_otk(s0), aad_off, aad_len, ct_off, ct_len, tag_off, pt_out_off, status_off);

// TLS 1.3 Record Seal: builds inner = payload || content_type || zeros(pad_len),
// AAD = [23, 0x03, 0x03, hi(inner_len+16), lo(inner_len+16)], outputs AAD || ct || tag.
// status_off[0]=ok, [1]=err, [2]=total_record_len (5 + inner_len + 16).
fn tr_rec_seal_finish(s:ints, total_len:int, status_off:int) -> ints =
  ints_get(s, status_off, 0) != 1 ? s : ints_set(s, status_off + 2, total_len);

fn tls13_record_seal(s:ints, key_off:int, iv_off:int, seq:int, content_type:int, pt_off:int, pt_len:int, pad_len:int, rec_out_off:int, status_off:int) -> ints =
  let inner_len = pt_len + 1 + pad_len in
  let frag_len = inner_len + 16 in
  (pt_len < 0 || pad_len < 0 || frag_len > 368 || content_type <= 0 || content_type > 255) ?
    tr_fail(s, status_off, 1) :
  // Stage inner plaintext at s[rec_out_off + 5 ..] temporarily (in-place encrypt).
  let s0 = tr_w8(tr_w8(tr_w8(tr_w8(tr_w8(s,
    rec_out_off, 23), rec_out_off + 1, 3), rec_out_off + 2, 3),
    rec_out_off + 3, (frag_len >> 8) & 255), rec_out_off + 4, frag_len & 255) in
  let s1 = tr_copy(s0, pt_off, rec_out_off + 5, pt_len) in
  let s2 = tr_w8(s1, rec_out_off + 5 + pt_len, content_type) in
  let s3 = tr_zero(s2, rec_out_off + 6 + pt_len, pad_len) in
  let s4 = tls13_make_nonce(s3, iv_off, seq, 4288) in
  tr_rec_seal_finish(
    tls13_aead_seal(s4, key_off, 4288, rec_out_off, 5, rec_out_off + 5, inner_len, rec_out_off + 5, rec_out_off + 5 + inner_len, status_off),
    5 + frag_len, status_off);

// Find last non-zero byte in s[off..off+n-1]. Returns index (0..n-1) or -1 if all zero.
fn tr_find_ct_step(acc:int, i:int, s:ints, off:int) -> int =
  tr_u8(s, off + i) != 0 ? i : acc;

fn tr_strip_inner(s:ints, out_off:int, inner_len:int, status_off:int) -> ints =
  ints_get(s, status_off, 0) != 1 ? s :
  let idx = iterate(tr_find_ct_step, inner_len, -1, s, out_off) in
  idx < 0 ? tr_fail(s, status_off, 5) : // err 5 = missing inner content type (all zero)
  let ct = tr_u8(s, out_off + idx) in
  ints_set(ints_set(ints_set(ints_set(s, status_off, 1), status_off + 1, 0), status_off + 2, idx), status_off + 3, ct);

// TLS 1.3 Record Open (fail-closed):
//   status_off[0]=ok(1/0), [1]=err(0=ok, 1=bad_len, 3=tag_mismatch, 4=bad_hdr, 5=no_inner_ct)
//   status_off[2]=payload_len, [3]=inner_content_type
fn tls13_record_open(s:ints, key_off:int, iv_off:int, seq:int, rec_off:int, rec_len:int, pt_out_off:int, status_off:int) -> ints =
  rec_len < 22 ? tr_fail(s, status_off, 1) :
  let rtype = tr_u8(s, rec_off) in
  let vhi = tr_u8(s, rec_off + 1) in
  let vlo = tr_u8(s, rec_off + 2) in
  let frag_len = (tr_u8(s, rec_off + 3) << 8) | tr_u8(s, rec_off + 4) in
  (rtype != 23 || vhi != 3 || vlo != 3) ? tr_fail(s, status_off, 4) :
  frag_len != rec_len - 5 ? tr_fail(s, status_off, 1) :
  let inner_len = frag_len - 16 in
  let s0 = tls13_make_nonce(s, iv_off, seq, 4288) in
  tr_strip_inner(
    tls13_aead_open(s0, key_off, 4288, rec_off, 5, rec_off + 5, inner_len, rec_off + 5 + inner_len, pt_out_off, status_off),
    pt_out_off, inner_len, status_off);
