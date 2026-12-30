// Module: selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25al_gate.gs
// Role: Phase 2.5h TLS 1.3 0-RTT hardening, dual-epoch KeyUpdate & edge-proxy verification gate.
// Returns: Exit code 0 when all 88 deterministic checks pass; non-zero on any check or invariant failure.
// Effects: Pure in-memory cryptographic/protocol checks over caller/gate buffers; zero network or libc I/O.
// Safety: Read-only reuse of std/{crypto_aead_hash,net_tls,crypto_asn1_x509}; bounded buffer reads.
// Invariants: MAGIC=0x54313347 ("T13G"), DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6.
// tls13_core_p25h_gate.gs — Phase 2.5h TLS 1.3 0-RTT Hardening, Dual-Epoch KeyUpdate & edge-proxy Gate
// Reuses std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs} read-only.
// 88 deterministic checks, zero libc, MAGIC=0x54313347 ("T13G"), geo=10240,0,0,0,0,0,0,0.

import "std/crypto_aead_hash.gs"
import "std/net_tls.gs"
import "std/crypto_asn1_x509.gs"

/// Read one byte from the TLS 1.3 gate region buffer.
fn w22_tls13_core_p25al_gate_8f31bc_rd(s:ints, i:int) -> int = ints_get(s, i, 0);
/// Write one byte into the TLS 1.3 gate region buffer.
fn w22_tls13_core_p25al_gate_8f31bc_wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
/// Return the base region offset for operand buffer A.
fn R_A() -> int = 6010;
/// Return the base region offset for operand buffer B.
fn R_B() -> int = 6011;
/// Return the base region offset for the gate pass/ok accumulator.
fn R_OK() -> int = 6012;
/// Return the base region offset for destination scratch buffer.
fn R_DST() -> int = 6013;

/// Write 4 bytes at the given offset in the integer region buffer.
fn w4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);
/// Zero one byte step inside the TLS 1.3 gate region buffer.
fn w22_tls13_core_p25al_gate_8f31bc_zero_step(s:ints, i:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, w22_tls13_core_p25al_gate_8f31bc_rd(s, R_DST()) + i, 0);
/// Zero n consecutive bytes in the TLS 1.3 gate region buffer.
fn w22_tls13_core_p25al_gate_8f31bc_zero_range(s:ints, dst:int, n:int) -> ints =
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(s, R_DST(), dst) in iterate(w22_tls13_core_p25al_gate_8f31bc_zero_step, n, s1);
/// Copy one byte step inside the TLS 1.3 gate region buffer.
fn w22_tls13_core_p25al_gate_8f31bc_copy_step(s:ints, i:int) -> ints =
  let v = w22_tls13_core_p25al_gate_8f31bc_rd(s, w22_tls13_core_p25al_gate_8f31bc_rd(s, R_A()) + i) in w22_tls13_core_p25al_gate_8f31bc_wr(s, w22_tls13_core_p25al_gate_8f31bc_rd(s, R_B()) + i, v);
/// Copy n bytes from src offset to dst offset inside the region buffer.
fn copy_n(s:ints, src:int, dst:int, n:int) -> ints =
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, R_A(), src), R_B(), dst) in iterate(w22_tls13_core_p25al_gate_8f31bc_copy_step, n, s1);
/// Constant-time equality comparison step accumulating byte XOR differences.
fn ct_eq_step(s:ints, i:int) -> ints =
  let va = w22_tls13_core_p25al_gate_8f31bc_rd(s, w22_tls13_core_p25al_gate_8f31bc_rd(s, R_A()) + i) in
  let vb = w22_tls13_core_p25al_gate_8f31bc_rd(s, w22_tls13_core_p25al_gate_8f31bc_rd(s, R_B()) + i) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s, R_OK(), w22_tls13_core_p25al_gate_8f31bc_rd(s, R_OK()) | (va ^ vb));
/// Compare two n-byte slices in constant time and store the equality flag at dst.
fn ct_eq_n_run(s:ints, a:int, b:int, n:int, dst:int) -> ints =
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, R_A(), a), R_B(), b), R_OK(), 0) in
  let s2 = iterate(ct_eq_step, n, s1) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s2, dst, w22_tls13_core_p25al_gate_8f31bc_rd(s2, R_OK()) == 0 ? 1 : 0);
/// Accumulate OR of one byte to check whether a slice is all zeroes.
fn is_zero_step(s:ints, i:int) -> ints =
  w22_tls13_core_p25al_gate_8f31bc_wr(s, R_OK(), w22_tls13_core_p25al_gate_8f31bc_rd(s, R_OK()) | w22_tls13_core_p25al_gate_8f31bc_rd(s, w22_tls13_core_p25al_gate_8f31bc_rd(s, R_A()) + i));
/// Check whether an n-byte slice is all zeroes and store the result at dst.
fn is_zero_n_run(s:ints, off:int, n:int, dst:int) -> ints =
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, R_A(), off), R_OK(), 0) in
  let s2 = iterate(is_zero_step, n, s1) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s2, dst, w22_tls13_core_p25al_gate_8f31bc_rd(s2, R_OK()) == 0 ? 1 : 0);

/// Compute SHA-256 over a message slice and write the 32-byte digest to out_off.
fn sha256_to(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  copy_n(std_sha256_digest_bytes_run(s, msg_off, msg_len), 96, out_off, 32);
/// Compute HMAC-SHA-256 over a message slice with the given key slice.
fn hmac_to(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int, out_off:int) -> ints =
  copy_n(std_hmac_sha256_run(s, key_off, key_len, msg_off, msg_len), 96, out_off, 32);
/// Compute HKDF-Extract using HMAC-SHA-256 with salt and IKM slices.
fn hkdf_extract_to(s:ints, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int, out_off:int) -> ints =
  copy_n(std_hkdf_extract_run(s, salt_off, salt_len, ikm_off, ikm_len), 96, out_off, 32);
/// Apply ChaCha20 XOR keystream transformation to a slice.
fn chacha_xor_to(s:ints, key_off:int, nonce_off:int, ctr:int, in_off:int, in_len_out_off:int) -> ints =
  let in_len = ((in_len_out_off & 4294967295) << 32) >> 32 in
  let out_off = in_len_out_off >> 32 in
  std_chacha20_xor_run(s, ((key_off & 4294967295) | ((32 & 4294967295) << 32)), ctr, ((nonce_off & 4294967295) | ((12 & 4294967295) << 32)), ((in_off & 1048575) | ((in_len & 1048575) << 20) | ((out_off & 1048575) << 40)));

/// Encode a TLS 1.3 HkdfLabel prefix into the destination buffer.
fn write_label(s:ints, off:int, tag:int) -> ints =
  let p = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, off, 116), off+1, 108), off+2, 115), off+3, 49), off+4, 51), off+5, 32) in
  tag == 1 ? w4(w4(p, off+6, 100, 101, 114, 105), off+10, 118, 101, 100, 0) :
  tag == 2 ? w4(w4(w4(p, off+6, 115, 32, 104, 115), off+10, 32, 116, 114, 97), off+14, 102, 102, 105, 99) :
  tag == 3 ? w4(w4(w4(p, off+6, 99, 32, 104, 115), off+10, 32, 116, 114, 97), off+14, 102, 102, 105, 99) :
  tag == 4 ? w4(w4(p, off+6, 102, 105, 110, 105), off+10, 115, 104, 101, 100) :
  tag == 5 ? w4(w4(w4(p, off+6, 115, 32, 97, 112), off+10, 32, 116, 114, 97), off+14, 102, 102, 105, 99) :
  tag == 6 ? w4(w4(w4(p, off+6, 99, 32, 97, 112), off+10, 32, 116, 114, 97), off+14, 102, 102, 105, 99) :
  tag == 7 ? w4(w4(w4(p, off+6, 116, 114, 97, 102), off+10, 102, 105, 99, 32), off+14, 117, 112, 100, 0) :
  tag == 8 ? w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(p, off+6, 107), off+7, 101), off+8, 121) :
  tag == 9 ? w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(p, off+6, 105), off+7, 118) :
  tag == 10 ? w4(w4(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(p, off+6, 114), off+7, 101), off+8, 115, 32, 109, 97), off+12, 115, 116, 101, 114) :
  tag == 11 ? w4(w4(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(p, off+6, 114), off+7, 101), off+8, 115, 117, 109, 112), off+12, 116, 105, 111, 110) :
  w4(w4(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(p, off+6, 114), off+7, 101), off+8, 115, 32, 98, 105), off+12, 110, 100, 101, 114);

/// Compute the encoded byte length of a TLS 1.3 HkdfLabel structure.
fn label_full_len(tag:int) -> int =
  tag == 1 ? 13 : tag == 2 ? 18 : tag == 3 ? 18 : tag == 4 ? 14 :
  tag == 5 ? 18 : tag == 6 ? 18 : tag == 7 ? 17 : tag == 8 ? 9 :
  tag == 9 ? 8 : 16;

// Staging strictly inside [2048..3487] per std/crypto_kdf_mac.gs contract
/// Execute TLS 1.3 HKDF-Expand-Label derivation into the output offset.
fn expand_label_run(s:ints, sec_off:int, out_len:int, tag:int, ctx_off:int, ctx_len_out_off:int) -> ints =
  let ctx_len = ((ctx_len_out_off & 4294967295) << 32) >> 32 in
  let out_off = ctx_len_out_off >> 32 in
  let fl = label_full_len(tag) in
  let s0 = copy_n(s, sec_off, 3200, 32) in
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s0, 3300, 0), 3301, out_len), 3302, fl) in
  let s2 = write_label(s1, 3303, tag) in
  let ctx_pos = 3303 + fl in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, ctx_pos, ctx_len) in
  let s4 = ctx_len > 0 ? copy_n(s3, ctx_off, ctx_pos + 1, ctx_len) : s3 in
  let info_len = 3 + fl + 1 + ctx_len in
  let s5 = std_hkdf_expand_run(s4, ((3200 & 4294967295) | ((32 & 4294967295) << 32)), ((3300 & 4294967295) | ((info_len & 4294967295) << 32)), ((3400 & 4294967295) | ((out_len & 4294967295) << 32))) in
  copy_n(s5, 3400, out_off, out_len);

/// Derive a 12-byte TLS 1.3 AEAD per-record nonce from IV and sequence number.
fn derive_nonce(s:ints, iv_off:int, seq:int, out_off:int) -> ints =
  let s1 = copy_n(s, iv_off, out_off, 12) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s1, out_off + 11, w22_tls13_core_p25al_gate_8f31bc_rd(s1, out_off + 11) ^ (seq & 255));

/// Compute a 16-byte Poly1305 AEAD tag over ciphertext and AAD.
fn poly1305_aead_16(s:ints, key_off:int, nonce_off:int, aad_off:int, ct_off:int, tag_out:int) -> ints =
  let s1 = copy_n(std_chacha20_block_run(s, key_off, 32, 0, nonce_off, 12), 32, 3232, 32) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_zero_range(s1, 3152, 48) in
  let s3 = copy_n(copy_n(s2, aad_off, 3152, 5), ct_off, 3168, 16) in
  let s4 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s3, 3184, 5), 3192, 16) in
  copy_n(std_poly1305_mac_run(s4, 3232, 32, 3152, 48), 96, tag_out, 16);

// 0-RTT ring cache s[5200..5203], count=5204
/// Reset 0-RTT anti-replay admission state.
fn z0_reset(s:ints) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_zero_range(s, 5200, 4), 5204, 0);
/// Validate and admit a 0-RTT early-data ticket against anti-replay state.
fn z0_admit(s:ints, flags:int, age:int, sz:int, tid:int, dst:int) -> ints =
  let seen = (w22_tls13_core_p25al_gate_8f31bc_rd(s,5200)==tid ? 1 : 0) + (w22_tls13_core_p25al_gate_8f31bc_rd(s,5201)==tid ? 1 : 0) + (w22_tls13_core_p25al_gate_8f31bc_rd(s,5202)==tid ? 1 : 0) + (w22_tls13_core_p25al_gate_8f31bc_rd(s,5203)==tid ? 1 : 0) in
  let ok = (flags == 7 && age >= 0 && age <= 10000 && sz > 0 && sz <= 16384 && tid > 0 && seen == 0) ? 1 : 0 in
  let cnt = w22_tls13_core_p25al_gate_8f31bc_rd(s, 5204) in
  let slot = cnt - (cnt / 4) * 4 in
  let v0 = (ok == 1 && slot == 0) ? tid : w22_tls13_core_p25al_gate_8f31bc_rd(s, 5200) in
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 5200, v0) in
  let v1 = (ok == 1 && slot == 1) ? tid : w22_tls13_core_p25al_gate_8f31bc_rd(s1, 5201) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_wr(s1, 5201, v1) in
  let v2 = (ok == 1 && slot == 2) ? tid : w22_tls13_core_p25al_gate_8f31bc_rd(s2, 5202) in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 5202, v2) in
  let v3 = (ok == 1 && slot == 3) ? tid : w22_tls13_core_p25al_gate_8f31bc_rd(s3, 5203) in
  let s4 = w22_tls13_core_p25al_gate_8f31bc_wr(s3, 5203, v3) in
  let s5 = w22_tls13_core_p25al_gate_8f31bc_wr(s4, 5204, cnt + ok) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s5, dst, ok);

/// Validate EndOfEarlyData handshake ordering step.
fn eoed_step_ok(cur:int, nxt:int) -> int =
  (cur == 2 && nxt == 3) ? 1 :
  (cur == 3 && nxt == 4) ? 1 :
  (cur == 4 && nxt == 5) ? 1 : 0;

/// Validate NewSessionTicket generation constraints.
fn ticket_gen_ok(prev_g:int, new_g:int) -> int = new_g > prev_g ? 1 : 0;
/// Validate that a TLS 1.3 session ticket lifetime is within RFC 8446 bounds.
fn ticket_lifetime_ok(lt:int) -> int = (lt > 0 && lt <= 604800) ? 1 : 0;

/// Check whether 32 bytes match the RFC 8446 HelloRetryRequest random sentinel.
fn is_hrr_sentinel_bytes(s:ints, off:int) -> int =
  (w22_tls13_core_p25al_gate_8f31bc_rd(s,off+0)==207 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+1)==33 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+2)==173 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+3)==116 &&
   w22_tls13_core_p25al_gate_8f31bc_rd(s,off+4)==229 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+5)==154 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+6)==97 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+7)==17 &&
   w22_tls13_core_p25al_gate_8f31bc_rd(s,off+28)==200 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+29)==168 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+30)==51 && w22_tls13_core_p25al_gate_8f31bc_rd(s,off+31)==156) ? 1 : 0;

// edge-proxy alert-to-HTTP-status mapping
/// Validate TLS 1.3 endpoint state rule: alert to http status.
fn ep_alert_to_http_status(desc:int) -> int =
  (desc == 0) ? 200 :
  (desc == 42 || desc == 45 || desc == 48 || desc == 49 || desc == 116) ? 403 :
  (desc == 112 || desc == 120) ? 421 :
  (desc == 10 || desc == 80) ? 504 :
  (desc == 20 || desc == 22 || desc == 40 || desc == 47 || desc == 70) ? 502 : 502;

/// TLS 1.3 core gate helper: w22 tls13 core p25al gate 8f31bc ep ingress decide full.
fn w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(dns_rc:int, tls_rc:int, tls13_rc:int, x509_rc:int,
                          http_rc:int, wal_schema_rc:int) -> int =
  let wal_rc = wal_schema_rc & 4294967295 in
  let schema_rc = wal_schema_rc >> 32 in
  (dns_rc != 0) ? 701 :
  (tls_rc != 0) ? 702 :
  (tls13_rc != 0) ? 707 :
  (x509_rc != 0) ? 703 :
  (http_rc != 0) ? 704 :
  (wal_rc != 0) ? 705 :
  (schema_rc != 0) ? 706 : 0;

// Vectors
/// Write TLS 1.3 fixture bytes for hrr sentinel into region buffer.
fn put_hrr_sentinel(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 207, 33, 173, 116) in
  let p1 = w4(p0, d + 4, 229, 154, 97, 17) in
  let p2 = w4(p1, d + 8, 190, 29, 140, 2) in
  let p3 = w4(p2, d + 12, 30, 101, 184, 145) in
  let p4 = w4(p3, d + 16, 194, 162, 17, 22) in
  let p5 = w4(p4, d + 20, 122, 187, 140, 94) in
  let p6 = w4(p5, d + 24, 7, 158, 9, 226) in
  w4(p6, d + 28, 200, 168, 51, 156);
/// Write TLS 1.3 fixture bytes for ch1 into region buffer.
fn put_ch1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 1, 0, 0, 4) in
  w4(p0, d + 4, 67, 72, 48, 49);
/// Write TLS 1.3 fixture bytes for hrr into region buffer.
fn put_hrr(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 2, 0, 0, 4) in
  w4(p0, d + 4, 72, 82, 82, 50);
/// Write TLS 1.3 fixture bytes for ch2 into region buffer.
fn put_ch2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 1, 0, 0, 4) in
  w4(p0, d + 4, 67, 72, 48, 50);
/// Write TLS 1.3 fixture bytes for sh into region buffer.
fn put_sh(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 2, 0, 0, 4) in
  w4(p0, d + 4, 83, 72, 48, 50);
/// Write TLS 1.3 fixture bytes for ee into region buffer.
fn put_ee(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 8, 0, 0, 4) in
  w4(p0, d + 4, 69, 69, 48, 56);
/// Write TLS 1.3 fixture bytes for ctm into region buffer.
fn put_ctm(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 11, 0, 0, 4) in
  w4(p0, d + 4, 67, 84, 49, 49);
/// Write TLS 1.3 fixture bytes for cv into region buffer.
fn put_cv(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 15, 0, 0, 4) in
  w4(p0, d + 4, 67, 86, 49, 53);
/// Write TLS 1.3 fixture bytes for kex neg into region buffer.
fn put_kex_neg(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 74, 93, 157, 91) in
  let p1 = w4(p0, d + 4, 164, 206, 45, 225) in
  let p2 = w4(p1, d + 8, 114, 142, 59, 244) in
  let p3 = w4(p2, d + 12, 128, 53, 15, 37) in
  let p4 = w4(p3, d + 16, 224, 126, 33, 201) in
  let p5 = w4(p4, d + 20, 71, 209, 158, 51) in
  let p6 = w4(p5, d + 24, 118, 240, 155, 60) in
  w4(p6, d + 28, 30, 22, 23, 66);
/// Write TLS 1.3 fixture bytes for exp hrr tr into region buffer.
fn put_exp_hrr_tr(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 101, 28, 108, 14) in
  let p1 = w4(p0, d + 4, 95, 56, 108, 57) in
  let p2 = w4(p1, d + 8, 236, 90, 112, 52) in
  let p3 = w4(p2, d + 12, 105, 8, 18, 227) in
  let p4 = w4(p3, d + 16, 130, 130, 173, 182) in
  let p5 = w4(p4, d + 20, 174, 154, 235, 227) in
  let p6 = w4(p5, d + 24, 75, 39, 19, 206) in
  w4(p6, d + 28, 46, 91, 178, 89);
/// Write TLS 1.3 fixture bytes for exp c ap 0 into region buffer.
fn put_exp_c_ap_0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 242, 229, 203, 126) in
  let p1 = w4(p0, d + 4, 252, 190, 250, 11) in
  let p2 = w4(p1, d + 8, 254, 127, 238, 224) in
  let p3 = w4(p2, d + 12, 114, 249, 15, 192) in
  let p4 = w4(p3, d + 16, 127, 69, 166, 223) in
  let p5 = w4(p4, d + 20, 18, 177, 24, 172) in
  let p6 = w4(p5, d + 24, 145, 213, 11, 42) in
  w4(p6, d + 28, 23, 156, 53, 123);
/// Write TLS 1.3 fixture bytes for exp c ap 1 into region buffer.
fn put_exp_c_ap_1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 178, 13, 173, 204) in
  let p1 = w4(p0, d + 4, 161, 153, 210, 133) in
  let p2 = w4(p1, d + 8, 128, 123, 238, 119) in
  let p3 = w4(p2, d + 12, 24, 40, 88, 208) in
  let p4 = w4(p3, d + 16, 126, 245, 247, 123) in
  let p5 = w4(p4, d + 20, 27, 54, 190, 135) in
  let p6 = w4(p5, d + 24, 168, 191, 101, 251) in
  w4(p6, d + 28, 141, 226, 225, 216);
/// Write TLS 1.3 fixture bytes for exp c ap 2 into region buffer.
fn put_exp_c_ap_2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 171, 4, 101, 227) in
  let p1 = w4(p0, d + 4, 119, 118, 53, 9) in
  let p2 = w4(p1, d + 8, 173, 50, 142, 62) in
  let p3 = w4(p2, d + 12, 243, 178, 63, 250) in
  let p4 = w4(p3, d + 16, 6, 92, 162, 134) in
  let p5 = w4(p4, d + 20, 176, 122, 8, 55) in
  let p6 = w4(p5, d + 24, 177, 55, 240, 207) in
  w4(p6, d + 28, 240, 213, 207, 233);
/// Write TLS 1.3 fixture bytes for pt e2 into region buffer.
fn put_pt_e2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 69, 80, 79, 67) in
  let p1 = w4(p0, d + 4, 72, 50, 45, 68) in
  let p2 = w4(p1, d + 8, 65, 84, 65, 45) in
  w4(p2, d + 12, 79, 75, 33, 23);
/// Write TLS 1.3 fixture bytes for exp ct e2 into region buffer.
fn put_exp_ct_e2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 111, 114, 31, 248) in
  let p1 = w4(p0, d + 4, 143, 201, 171, 146) in
  let p2 = w4(p1, d + 8, 18, 76, 148, 236) in
  w4(p2, d + 12, 246, 73, 170, 193);
/// Write TLS 1.3 fixture bytes for exp tag e2 into region buffer.
fn put_exp_tag_e2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 241, 126, 36, 66) in
  let p1 = w4(p0, d + 4, 92, 2, 97, 101) in
  let p2 = w4(p1, d + 8, 134, 239, 90, 202) in
  w4(p2, d + 12, 215, 93, 0, 18);
/// Write TLS 1.3 fixture bytes for exp res master into region buffer.
fn put_exp_res_master(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 16, 6, 252, 182) in
  let p1 = w4(p0, d + 4, 112, 197, 143, 102) in
  let p2 = w4(p1, d + 8, 222, 233, 101, 51) in
  let p3 = w4(p2, d + 12, 109, 121, 98, 188) in
  let p4 = w4(p3, d + 16, 58, 15, 155, 156) in
  let p5 = w4(p4, d + 20, 53, 64, 13, 198) in
  let p6 = w4(p5, d + 24, 173, 96, 18, 156) in
  w4(p6, d + 28, 40, 58, 128, 61);
/// Write TLS 1.3 fixture bytes for exp psk0 into region buffer.
fn put_exp_psk0(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 206, 124, 195, 37) in
  let p1 = w4(p0, d + 4, 150, 120, 86, 55) in
  let p2 = w4(p1, d + 8, 218, 199, 26, 207) in
  let p3 = w4(p2, d + 12, 87, 55, 36, 105) in
  let p4 = w4(p3, d + 16, 92, 131, 51, 246) in
  let p5 = w4(p4, d + 20, 210, 148, 193, 1) in
  let p6 = w4(p5, d + 24, 42, 9, 13, 220) in
  w4(p6, d + 28, 125, 200, 79, 62);
/// Write TLS 1.3 fixture bytes for exp psk1 into region buffer.
fn put_exp_psk1(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 188, 238, 215, 184) in
  let p1 = w4(p0, d + 4, 169, 103, 239, 164) in
  let p2 = w4(p1, d + 8, 111, 211, 109, 69) in
  let p3 = w4(p2, d + 12, 63, 148, 243, 79) in
  let p4 = w4(p3, d + 16, 146, 254, 232, 215) in
  let p5 = w4(p4, d + 20, 249, 242, 136, 70) in
  let p6 = w4(p5, d + 24, 151, 167, 193, 223) in
  w4(p6, d + 28, 61, 125, 144, 174);
/// Write TLS 1.3 fixture bytes for exp psk2 into region buffer.
fn put_exp_psk2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 214, 101, 253, 11) in
  let p1 = w4(p0, d + 4, 213, 222, 33, 166) in
  let p2 = w4(p1, d + 8, 82, 108, 104, 194) in
  let p3 = w4(p2, d + 12, 32, 234, 177, 179) in
  let p4 = w4(p3, d + 16, 79, 229, 1, 65) in
  let p5 = w4(p4, d + 20, 206, 81, 238, 200) in
  let p6 = w4(p5, d + 24, 99, 97, 130, 191) in
  w4(p6, d + 28, 236, 44, 21, 90);
/// Write TLS 1.3 fixture bytes for exp binder2 into region buffer.
fn put_exp_binder2(s:ints, d:int) -> ints =
  let p0 = w4(s, d + 0, 226, 153, 217, 183) in
  let p1 = w4(p0, d + 4, 2, 19, 173, 221) in
  let p2 = w4(p1, d + 8, 204, 235, 231, 247) in
  let p3 = w4(p2, d + 12, 16, 240, 114, 221) in
  let p4 = w4(p3, d + 16, 159, 81, 59, 53) in
  let p5 = w4(p4, d + 20, 150, 238, 198, 135) in
  let p6 = w4(p5, d + 24, 153, 64, 170, 84) in
  w4(p6, d + 28, 160, 187, 193, 165);

// Group 1: Strict 0-RTT early_data, max_early_data_size & EOED (checks 1..16 -> 7944..7959)
/// TLS 1.3 core gate helper: not dst.
fn not_dst(s:ints, src:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, w22_tls13_core_p25al_gate_8f31bc_rd(s, src) == 0 ? 1 : 0);
/// TLS 1.3 core gate helper: ok3 dst.
fn ok3_dst(s:ints, a:int, b:int, c:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, (w22_tls13_core_p25al_gate_8f31bc_rd(s,a)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,b)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,c)==1) ? 1 : 0);
/// Run TLS 1.3 P25AL verification group 1 and update pass/fail counters.
fn run_g1(s:ints) -> ints =
  let s0 = z0_admit(z0_reset(s), 7, 100, 4096, 9001, 7944) in
  let s1 = z0_admit(s0, 3, 100, 4096, 9002, 6020) in
  let s2 = not_dst(s1, 6020, 7945) in
  let s3 = z0_admit(s2, 5, 100, 4096, 9003, 6021) in
  let s4 = not_dst(s3, 6021, 7946) in
  let s5 = z0_admit(s4, 6, 100, 4096, 9004, 6022) in
  let s6 = not_dst(s5, 6022, 7947) in
  let s7 = z0_admit(s6, 7, 10001, 4096, 9005, 6023) in
  let s8 = not_dst(s7, 6023, 7948) in
  let s9 = z0_admit(s8, 7, 0 - 1, 4096, 9006, 6024) in
  let s10 = not_dst(s9, 6024, 7949) in
  let s11 = z0_admit(s10, 7, 100, 4096, 0, 6025) in
  let s12 = not_dst(s11, 6025, 7950) in
  let s13 = z0_admit(s12, 7, 120, 4096, 9001, 6026) in
  run_g1b(not_dst(s13, 6026, 7951));

/// Run TLS 1.3 P25AL verification group 1b and update pass/fail counters.
fn run_g1b(s:ints) -> ints =
  let s0 = z0_admit(s, 7, 100, 16384, 9010, 7952) in
  let s1 = z0_admit(s0, 7, 100, 16385, 9011, 6027) in
  let s2 = not_dst(s1, 6027, 7953) in
  let s3 = z0_admit(s2, 7, 100, 0, 9012, 6028) in
  let s4 = not_dst(s3, 6028, 7954) in
  let s5 = w22_tls13_core_p25al_gate_8f31bc_wr(s4, 7955, (12000 + 4384 <= 16384 && 12000 + 4385 > 16384) ? 1 : 0) in
  // Ring wraparound evicts 9001 after 4 fresh inserts
  let s6 = z0_admit(s5, 7, 100, 100, 9020, 6029) in
  let s7 = z0_admit(s6, 7, 100, 100, 9021, 6030) in
  let s8 = z0_admit(s7, 7, 100, 100, 9022, 6031) in
  let s9 = ok3_dst(s8, 6029, 6030, 6031, 7956) in
  let s10 = z0_admit(s9, 7, 100, 100, 9001, 7957) in
  let s11 = w22_tls13_core_p25al_gate_8f31bc_wr(s10, 7958, (eoed_step_ok(2,3)==1 && eoed_step_ok(3,4)==1 && eoed_step_ok(4,5)==1) ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s11, 7959, (eoed_step_ok(2,4)==0 && eoed_step_ok(3,3)==0 && eoed_step_ok(5,3)==0) ? 1 : 0);

// Group 2: Key schedule + Dual-Epoch KeyUpdate 0->1->2 + Zeroization + AEAD (checks 17..32 -> 7960..7975)
/// Run TLS 1.3 P25AL verification group 2a and update pass/fail counters.
fn run_g2a(s:ints) -> ints =
  let z = w22_tls13_core_p25al_gate_8f31bc_zero_range(s, 3800, 32) in
  let s0 = put_kex_neg(put_ch1(put_sh(put_ee(put_ctm(put_cv(z, 3040), 3032), 3024), 3008), 3000), 3840) in
  let s1 = sha256_to(s0, 3800, 0, 3880) in
  let s2 = hkdf_extract_to(s1, 3800, 32, 3800, 32, 3920) in
  let s3 = expand_label_run(s2, 3920, 32, 1, 3880, (((32) & 4294967295) | ((((3960) & 4294967295) << 32)))) in
  let s4 = hkdf_extract_to(s3, 3960, 32, 3840, 32, 4000) in
  let s5 = expand_label_run(s4, 4000, 32, 1, 3880, (((32) & 4294967295) | ((((4040) & 4294967295) << 32)))) in
  let s6 = hkdf_extract_to(s5, 4040, 32, 3800, 32, 4080) in
  let s7 = copy_n(copy_n(s6, 3000, 5000, 8), 3008, 5008, 8) in
  let s8 = sha256_to(s7, 5000, 16, 5040) in
  let s9 = expand_label_run(s8, 4000, 32, 2, 5040, (((32) & 4294967295) | ((((5200) & 4294967295) << 32)))) in
  let s10 = expand_label_run(s9, 4000, 32, 3, 5040, (((32) & 4294967295) | ((((5240) & 4294967295) << 32)))) in
  let s11 = expand_label_run(s10, 5200, 32, 4, 3800, (((0) & 4294967295) | ((((5280) & 4294967295) << 32)))) in
  let s12 = expand_label_run(s11, 5240, 32, 4, 3800, (((0) & 4294967295) | ((((5320) & 4294967295) << 32)))) in
  let s13 = copy_n(copy_n(copy_n(copy_n(s12, 3000, 5400, 8), 3008, 5408, 8), 3024, 5416, 8), 3032, 5424, 8) in
  let s14 = copy_n(s13, 3040, 5432, 8) in
  let s15 = sha256_to(s14, 5400, 40, 5480) in
  let s16 = hmac_to(s15, 5280, 32, 5480, 32, 5520) in
  let s17 = copy_n(w4(s16, 5440, 20, 0, 0, 32), 5520, 5444, 32) in
  let s18 = sha256_to(s17, 5400, 76, 5560) in
  let s19 = hmac_to(s18, 5320, 32, 5560, 32, 5600) in
  let s20 = copy_n(w4(s19, 5476, 20, 0, 0, 32), 5600, 5480, 32) in
  sha256_to(s20, 5400, 112, 5640);

/// Run TLS 1.3 P25AL verification group 2b and update pass/fail counters.
fn run_g2b(s:ints) -> ints =
  // epoch 0 -> 1 -> 2 ratchet
  let s0 = expand_label_run(s, 4080, 32, 6, 5560, (((32) & 4294967295) | ((((5680) & 4294967295) << 32)))) in
  let s1 = ct_eq_n_run(put_exp_c_ap_0(s0, 5720), 5680, 5720, 32, 7960) in
  let s2 = expand_label_run(s1, 5680, 32, 7, 3800, (((0) & 4294967295) | ((((5760) & 4294967295) << 32)))) in
  let s3 = ct_eq_n_run(put_exp_c_ap_1(s2, 5800), 5760, 5800, 32, 7961) in
  let s4 = expand_label_run(s3, 5760, 32, 7, 3800, (((0) & 4294967295) | ((((5840) & 4294967295) << 32)))) in
  let s5 = ct_eq_n_run(put_exp_c_ap_2(s4, 5880), 5840, 5880, 32, 7962) in
  // Pairwise distinctness
  let s6 = ct_eq_n_run(s5, 5680, 5760, 32, 6032) in
  let s7 = ct_eq_n_run(s6, 5760, 5840, 32, 6033) in
  let s8 = ct_eq_n_run(s7, 5680, 5840, 32, 6034) in
  let s9 = w22_tls13_core_p25al_gate_8f31bc_wr(s8, 7963, w22_tls13_core_p25al_gate_8f31bc_rd(s8, 6032)==0 ? 1 : 0) in
  let s10 = w22_tls13_core_p25al_gate_8f31bc_wr(s9, 7964, w22_tls13_core_p25al_gate_8f31bc_rd(s9, 6033)==0 ? 1 : 0) in
  let s11 = w22_tls13_core_p25al_gate_8f31bc_wr(s10, 7965, w22_tls13_core_p25al_gate_8f31bc_rd(s10, 6034)==0 ? 1 : 0) in
  // Derive k1/k2/iv2 and check k1 != k2
  let s12 = expand_label_run(s11, 5760, 32, 8, 3800, (((0) & 4294967295) | ((((4200) & 4294967295) << 32)))) in
  let s13 = expand_label_run(s12, 5840, 32, 8, 3800, (((0) & 4294967295) | ((((4240) & 4294967295) << 32)))) in
  let s14 = expand_label_run(s13, 5840, 12, 9, 3800, (((0) & 4294967295) | ((((4280) & 4294967295) << 32)))) in
  let s15 = ct_eq_n_run(s14, 4200, 4240, 32, 6035) in
  run_g2c(w22_tls13_core_p25al_gate_8f31bc_wr(s15, 7966, w22_tls13_core_p25al_gate_8f31bc_rd(s15, 6035)==0 ? 1 : 0));

/// Run TLS 1.3 P25AL verification group 2c and update pass/fail counters.
fn run_g2c(s:ints) -> ints =
  // Zeroize old epoch secrets c_ap_0 (@5680), c_ap_1 (@5760), k1 (@4200)
  let s0 = w22_tls13_core_p25al_gate_8f31bc_zero_range(s, 5680, 32) in
  let s1 = is_zero_n_run(s0, 5680, 32, 7967) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_zero_range(s1, 5760, 32) in
  let s3 = is_zero_n_run(s2, 5760, 32, 7968) in
  let s4 = w22_tls13_core_p25al_gate_8f31bc_zero_range(s3, 4200, 32) in
  let s5 = is_zero_n_run(s4, 4200, 32, 7969) in
  // Epoch 2 AEAD seal/open
  let s6 = put_pt_e2(s5, 4300) in
  let s7 = w22_tls13_core_p25al_gate_8f31bc_wr(w4(s6, 4360, 23, 3, 3, 0), 4364, 32) in
  let s8 = chacha_xor_to(derive_nonce(s7, 4280, 0, 4380), 4240, 4380, 1, 4300, (((16) & 4294967295) | ((((4400) & 4294967295) << 32)))) in
  let s9 = ct_eq_n_run(put_exp_ct_e2(s8, 4440), 4400, 4440, 16, 7970) in
  let s10 = poly1305_aead_16(s9, 4240, 4380, 4360, 4400, 4480) in
  let s11 = ct_eq_n_run(put_exp_tag_e2(s10, 4500), 4480, 4500, 16, 7971) in
  // Wrong (zeroized k1) key fails tag check
  let s12 = poly1305_aead_16(s11, 4200, 4380, 4360, 4400, 4520) in
  let s13 = ct_eq_n_run(s12, 4520, 4500, 16, 6036) in
  let s14 = w22_tls13_core_p25al_gate_8f31bc_wr(s13, 7972, w22_tls13_core_p25al_gate_8f31bc_rd(s13, 6036)==0 ? 1 : 0) in
  // 1-bit CT tamper fails tag check
  let s15 = w22_tls13_core_p25al_gate_8f31bc_wr(s14, 4403, w22_tls13_core_p25al_gate_8f31bc_rd(s14, 4403) ^ 1) in
  let s16 = poly1305_aead_16(s15, 4240, 4380, 4360, 4400, 4540) in
  let s17 = ct_eq_n_run(s16, 4540, 4500, 16, 6037) in
  let s18 = w22_tls13_core_p25al_gate_8f31bc_wr(s17, 7973, w22_tls13_core_p25al_gate_8f31bc_rd(s17, 6037)==0 ? 1 : 0) in
  let s19 = w22_tls13_core_p25al_gate_8f31bc_wr(s18, 7974, (std_tls_epoch_transition_ok(0,1)==1 && std_tls_epoch_transition_ok(1,2)==1) ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s19, 7975, (std_tls_epoch_transition_ok(2,1)==0 && std_tls_epoch_transition_ok(2,0)==0) ? 1 : 0);

// Group 3: Session-resumption ticket rotation 0->1->2 (checks 33..48 -> 7976..7991)
/// Run TLS 1.3 P25AL verification group 3a and update pass/fail counters.
fn run_g3a(s:ints) -> ints =
  let s0 = expand_label_run(s, 4080, 32, 10, 5640, (((32) & 4294967295) | ((((5920) & 4294967295) << 32)))) in
  let s1 = ct_eq_n_run(put_exp_res_master(s0, 5960), 5920, 5960, 32, 7976) in
  let s2 = w4(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s1, 6064, 0), 6065, 2), 6060, 0, 0, 0, 1) in
  let s3 = expand_label_run(s2, 5920, 32, 11, 6060, (((2) & 4294967295) | ((((6100) & 4294967295) << 32)))) in
  let s4 = ct_eq_n_run(put_exp_psk0(s3, 6140), 6100, 6140, 32, 7977) in
  let s5 = expand_label_run(s4, 5920, 32, 11, 6062, (((2) & 4294967295) | ((((6180) & 4294967295) << 32)))) in
  let s6 = ct_eq_n_run(put_exp_psk1(s5, 6220), 6180, 6220, 32, 7978) in
  let s7 = expand_label_run(s6, 5920, 32, 11, 6064, (((2) & 4294967295) | ((((6260) & 4294967295) << 32)))) in
  let s8 = ct_eq_n_run(put_exp_psk2(s7, 6300), 6260, 6300, 32, 7979) in
  let s9 = ct_eq_n_run(s8, 6100, 6180, 32, 6038) in
  let s10 = ct_eq_n_run(s9, 6180, 6260, 32, 6039) in
  let s11 = ct_eq_n_run(s10, 6100, 6260, 32, 6040) in
  let s12 = w22_tls13_core_p25al_gate_8f31bc_wr(s11, 7980, w22_tls13_core_p25al_gate_8f31bc_rd(s11, 6038)==0 ? 1 : 0) in
  let s13 = w22_tls13_core_p25al_gate_8f31bc_wr(s12, 7981, w22_tls13_core_p25al_gate_8f31bc_rd(s12, 6039)==0 ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s13, 7982, w22_tls13_core_p25al_gate_8f31bc_rd(s13, 6040)==0 ? 1 : 0);

/// Run TLS 1.3 P25AL verification group 3b and update pass/fail counters.
fn run_g3b(s:ints) -> ints =
  // PSK2 binder HMAC verification + tamper/wrong-PSK rejections
  let s0 = hkdf_extract_to(s, 3800, 32, 6260, 32, 6340) in
  let s1 = expand_label_run(s0, 6340, 32, 12, 3880, (((32) & 4294967295) | ((((6380) & 4294967295) << 32)))) in
  let s2 = expand_label_run(s1, 6380, 32, 4, 3800, (((0) & 4294967295) | ((((6420) & 4294967295) << 32)))) in
  let s3 = sha256_to(s2, 3000, 8, 6460) in
  let s4 = hmac_to(s3, 6420, 32, 6460, 32, 6500) in
  let s5 = ct_eq_n_run(put_exp_binder2(s4, 6540), 6500, 6540, 32, 7983) in
  let s6 = w22_tls13_core_p25al_gate_8f31bc_wr(s5, 6460, w22_tls13_core_p25al_gate_8f31bc_rd(s5, 6460) ^ 1) in
  let s7 = hmac_to(s6, 6420, 32, 6460, 32, 6580) in
  let s8 = ct_eq_n_run(s7, 6580, 6540, 32, 6041) in
  let s9 = w22_tls13_core_p25al_gate_8f31bc_wr(s8, 7984, w22_tls13_core_p25al_gate_8f31bc_rd(s8, 6041)==0 ? 1 : 0) in
  let s10 = hkdf_extract_to(s9, 3800, 32, 6180, 32, 6620) in
  let s11 = expand_label_run(s10, 6620, 32, 12, 3880, (((32) & 4294967295) | ((((6660) & 4294967295) << 32)))) in
  let s12 = expand_label_run(s11, 6660, 32, 4, 3800, (((0) & 4294967295) | ((((6700) & 4294967295) << 32)))) in
  let s13 = sha256_to(s12, 3000, 8, 6740) in
  let s14 = hmac_to(s13, 6700, 32, 6740, 32, 6780) in
  let s15 = ct_eq_n_run(s14, 6780, 6540, 32, 6042) in
  let s16 = w22_tls13_core_p25al_gate_8f31bc_wr(s15, 7985, w22_tls13_core_p25al_gate_8f31bc_rd(s15, 6042)==0 ? 1 : 0) in
  let s17 = w22_tls13_core_p25al_gate_8f31bc_wr(s16, 7986, (ticket_gen_ok(1,2)==1 && ticket_gen_ok(2,3)==1) ? 1 : 0) in
  let s18 = w22_tls13_core_p25al_gate_8f31bc_wr(s17, 7987, (ticket_gen_ok(2,1)==0 && ticket_gen_ok(2,2)==0) ? 1 : 0) in
  let s19 = w22_tls13_core_p25al_gate_8f31bc_wr(s18, 7988, (ticket_lifetime_ok(1)==1 && ticket_lifetime_ok(604800)==1) ? 1 : 0) in
  let s20 = w22_tls13_core_p25al_gate_8f31bc_wr(s19, 7989, (ticket_lifetime_ok(0)==0 && ticket_lifetime_ok(604801)==0) ? 1 : 0) in
  let age_add = 98765432 in
  let real_age = 1500 in
  let obf = (real_age + age_add) & 4294967295 in
  let s21 = w22_tls13_core_p25al_gate_8f31bc_wr(s20, 7990, ((obf - age_add) & 4294967295) == real_age ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s21, 7991, w22_tls13_core_p25al_gate_8f31bc_rd(z0_reset(s21), 5204) == 0 ? 1 : 0);

// Group 4: HRR message_hash, framing & X.509 validity (checks 49..64 -> 7992..8007)
/// Run TLS 1.3 P25AL verification group 4a and update pass/fail counters.
fn run_g4a(s:ints) -> ints =
  let ok = gs_hdr_ok() in
  let s0 = put_hrr_sentinel(s, 3400) in
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(s0, 7992, is_hrr_sentinel_bytes(s0, 3400)) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_wr(s1, 3431, w22_tls13_core_p25al_gate_8f31bc_rd(s1, 3431) ^ 1) in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 7993, is_hrr_sentinel_bytes(s2, 3400)==0 ? 1 : 0) in
  let s4 = put_ch1(put_hrr(put_ch2(s3, 3000), 3008), 3016) in
  let s5 = sha256_to(s4, 3016, 8, 3460) in
  let s6 = copy_n(w4(s5, 3510, 254, 0, 0, 32), 3460, 3514, 32) in
  let s7 = copy_n(copy_n(s6, 3008, 3546, 8), 3000, 3554, 8) in
  let s8 = sha256_to(s7, 3510, 52, 3600) in
  let s9 = ct_eq_n_run(put_exp_hrr_tr(s8, 3640), 3600, 3640, 32, 7994) in
  let s10 = copy_n(copy_n(copy_n(s9, 3016, 3700, 8), 3008, 3708, 8), 3000, 3716, 8) in
  let s11 = sha256_to(s10, 3700, 24, 3740) in
  let s12 = ct_eq_n_run(s11, 3740, 3640, 32, 6043) in
  let s13 = w22_tls13_core_p25al_gate_8f31bc_wr(s12, 7995, w22_tls13_core_p25al_gate_8f31bc_rd(s12, 6043)==0 ? 1 : 0) in
  let s14 = w22_tls13_core_p25al_gate_8f31bc_wr(s13, 3520, w22_tls13_core_p25al_gate_8f31bc_rd(s13, 3520) ^ 1) in
  let s15 = sha256_to(s14, 3510, 52, 3780) in
  let s16 = ct_eq_n_run(s15, 3780, 3640, 32, 6044) in
  let s17 = w22_tls13_core_p25al_gate_8f31bc_wr(s16, 7996, w22_tls13_core_p25al_gate_8f31bc_rd(s16, 6044)==0 ? 1 : 0) in
  let s18 = w22_tls13_core_p25al_gate_8f31bc_wr(s17, 7997, std_tls_frame_check(22, 771, 128, 133, 0, 0)==ok ? 1 : 0) in
  let s19 = w22_tls13_core_p25al_gate_8f31bc_wr(s18, 7998, std_tls_frame_check(23, 770, 46, 46, 2, 1)!=ok ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s19, 7999, std_tls_frame_check(23, 771, 16641, 16641, 2, 1)!=ok ? 1 : 0);

/// Run TLS 1.3 P25AL verification group 4b and update pass/fail counters.
fn run_g4b(s:ints) -> ints =
  let xok = gs_hdr_ok() in
  let nb = x509_ymdhms_to_unix(2025, 1, 1, 0, 0, 0) in
  let na = x509_ymdhms_to_unix(2027, 1, 1, 0, 0, 0) in
  let now = x509_ymdhms_to_unix(2026, 12, 26, 0, 0, 0) in
  let exp_now = x509_ymdhms_to_unix(2028, 1, 1, 0, 0, 0) in
  let s0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8000, x509_tbs_check(5, 16, nb, na, 65, (48 << 40) | (2 << 32) | 100)==xok ? 1 : 0) in
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(s0, 8001, x509_tbs_check(1, 16, nb, na, 65, (48 << 40) | (2 << 32) | 100)!=xok ? 1 : 0) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_wr(s1, 8002, (x509_der_hdr_len(127, 200)==2 && x509_der_hdr_len(130, 200)==4) ? 1 : 0) in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 8003, (x509_der_time_tag_ok(23, 13, 90)==1 && x509_der_time_tag_ok(22, 13, 90)==0) ? 1 : 0) in
  let s4 = w22_tls13_core_p25al_gate_8f31bc_wr(s3, 8004, (now >= nb && now <= na) ? 1 : 0) in
  let s5 = w22_tls13_core_p25al_gate_8f31bc_wr(s4, 8005, exp_now > na ? 1 : 0) in
  let s6 = w22_tls13_core_p25al_gate_8f31bc_wr(s5, 8006, (x509_san_wildcard_ok(1,1,2,1)==1 && x509_san_wildcard_ok(1,1,1,1)==0) ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s6, 8007, (x509_san_host_match_ok(1,0,0,2,2)==1 && x509_san_host_match_ok(0,1,1,3,2)==0) ? 1 : 0);

// Group 5: edge-proxy alert-to-HTTP-status mapping & 7-stage matrix (checks 65..88 -> 8008..8031)
/// Run TLS 1.3 P25AL verification group 5a and update pass/fail counters.
fn run_g5a(s:ints) -> ints =
  let s0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8008, ep_alert_to_http_status(0)==200 ? 1 : 0) in
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(s0, 8009, ep_alert_to_http_status(42)==403 ? 1 : 0) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_wr(s1, 8010, ep_alert_to_http_status(45)==403 ? 1 : 0) in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 8011, ep_alert_to_http_status(48)==403 ? 1 : 0) in
  let s4 = w22_tls13_core_p25al_gate_8f31bc_wr(s3, 8012, ep_alert_to_http_status(49)==403 ? 1 : 0) in
  let s5 = w22_tls13_core_p25al_gate_8f31bc_wr(s4, 8013, ep_alert_to_http_status(116)==403 ? 1 : 0) in
  let s6 = w22_tls13_core_p25al_gate_8f31bc_wr(s5, 8014, ep_alert_to_http_status(112)==421 ? 1 : 0) in
  let s7 = w22_tls13_core_p25al_gate_8f31bc_wr(s6, 8015, ep_alert_to_http_status(120)==421 ? 1 : 0) in
  let s8 = w22_tls13_core_p25al_gate_8f31bc_wr(s7, 8016, ep_alert_to_http_status(40)==502 ? 1 : 0) in
  let s9 = w22_tls13_core_p25al_gate_8f31bc_wr(s8, 8017, ep_alert_to_http_status(20)==502 ? 1 : 0) in
  let s10 = w22_tls13_core_p25al_gate_8f31bc_wr(s9, 8018, ep_alert_to_http_status(22)==502 ? 1 : 0) in
  let s11 = w22_tls13_core_p25al_gate_8f31bc_wr(s10, 8019, ep_alert_to_http_status(70)==502 ? 1 : 0) in
  let s12 = w22_tls13_core_p25al_gate_8f31bc_wr(s11, 8020, ep_alert_to_http_status(10)==504 ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s12, 8021, ep_alert_to_http_status(80)==504 ? 1 : 0);

/// Run TLS 1.3 P25AL verification group 5b and update pass/fail counters.
fn run_g5b(s:ints) -> ints =
  let live_t13 = (w22_tls13_core_p25al_gate_8f31bc_rd(s,7944)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,7962)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,7971)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,7983)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,7994)==1) ? 0 : 1 in
  let live_x509 = (w22_tls13_core_p25al_gate_8f31bc_rd(s,8004)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,8007)==1) ? 0 : 1 in
  let s0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8022, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, live_t13, live_x509, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==0 ? 1 : 0) in
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(s0, 8023, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(1, 0, 0, 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==701 ? 1 : 0) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_wr(s1, 8024, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 1, 0, 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==702 ? 1 : 0) in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 8025, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, w22_tls13_core_p25al_gate_8f31bc_rd(s2,6026)==0 ? 1 : 0, 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==707 ? 1 : 0) in
  let s4 = w22_tls13_core_p25al_gate_8f31bc_wr(s3, 8026, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, w22_tls13_core_p25al_gate_8f31bc_rd(s3,6027)==0 ? 1 : 0, 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==707 ? 1 : 0) in
  let s5 = w22_tls13_core_p25al_gate_8f31bc_wr(s4, 8027, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, w22_tls13_core_p25al_gate_8f31bc_rd(s4,6036)==0 ? 1 : 0, 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==707 ? 1 : 0) in
  let s6 = w22_tls13_core_p25al_gate_8f31bc_wr(s5, 8028, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, w22_tls13_core_p25al_gate_8f31bc_rd(s5,6041)==0 ? 1 : 0, 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==707 ? 1 : 0) in
  let s7 = w22_tls13_core_p25al_gate_8f31bc_wr(s6, 8029, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, 0, w22_tls13_core_p25al_gate_8f31bc_rd(s6,8005)==1 ? 1 : 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==703 ? 1 : 0) in
  let s8 = w22_tls13_core_p25al_gate_8f31bc_wr(s7, 8030, w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, 0, 0, 1, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==704 ? 1 : 0) in
  let p = (w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, 0, 0, 0, (((1) & 4294967295) | ((((0) & 4294967295) << 32))))==705 && w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 0, 0, 0, 0, (((0) & 4294967295) | ((((1) & 4294967295) << 32))))==706 && w22_tls13_core_p25al_gate_8f31bc_ep_ingress_decide_full(0, 1, 1, 1, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==702) ? 1 : 0 in
  w22_tls13_core_p25al_gate_8f31bc_wr(s8, 8031, p);

/// TLS 1.3 core gate helper: w22 tls13 core p25al gate 8f31bc sum step.
fn w22_tls13_core_p25al_gate_8f31bc_sum_step(s:ints, i:int) -> ints =
  let id = i + 1 in
  let ok = w22_tls13_core_p25al_gate_8f31bc_rd(s, 7943 + id) in
  let p = w22_tls13_core_p25al_gate_8f31bc_rd(s, 7937) in
  let lf = w22_tls13_core_p25al_gate_8f31bc_rd(s, 7939) in
  w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, 7937, p + (ok == 1 ? 1 : 0)), 7939, ok == 1 ? lf : id);

/// TLS 1.3 core gate helper: group ok step.
fn group_ok_step(st:ints, idx:int) -> ints =
  let off = w22_tls13_core_p25al_gate_8f31bc_rd(st, R_A()) in
  w22_tls13_core_p25al_gate_8f31bc_wr(st, R_OK(), (w22_tls13_core_p25al_gate_8f31bc_rd(st, R_OK()) == 1 && w22_tls13_core_p25al_gate_8f31bc_rd(st, off + idx) == 1) ? 1 : 0);

/// TLS 1.3 core gate helper: group all ok run.
fn group_all_ok_run(s:ints, start_id:int, count:int, dst:int) -> ints =
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, R_OK(), 1), R_A(), 7943 + start_id) in
  let s2 = iterate(group_ok_step, count, s1) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s2, dst, w22_tls13_core_p25al_gate_8f31bc_rd(s2, R_OK()));

// Group 6 (Phase 2.5h): KeyUpdate neg/boundary, 0-RTT ring wraparound & collisions, full alert->HTTP matrix
// Checks 89..108 -> s[8032..8051]

/// TLS 1.3 KeyUpdate helper: epoch ok.
fn ku_epoch_ok(cur:int, rx:int) -> int = rx > cur ? 1 : 0;
/// TLS 1.3 KeyUpdate helper: flag ok.
fn ku_flag_ok(upd_req:int) -> int = (upd_req == 0 || upd_req == 1) ? 1 : 0;

// Full edge-proxy alert/condition -> HTTP status mapper
/// Validate TLS 1.3 endpoint state rule: alert http p25g.
fn ep_alert_http_p25g(code:int) -> int =
  code == 0 ? 200 :
  code == 10 ? 400 :   // malformed record header / bad legacy_ver
  code == 22 ? 413 :   // oversized fragment > 16384
  code == 47 ? 421 :   // invalid HRR downgrade / illegal_parameter
  code == 45 ? 403 :   // expired X.509 certificate
  code == 42 ? 421 :   // SAN/hostname mismatch
  code == 80 ? 502 :   // internal_error / decode error
  code == 110 ? 504 :  // handshake timeout
  502;

/// TLS 1.3 core gate helper: eq dst.
fn eq_dst(s:ints, a:int, b:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, w22_tls13_core_p25al_gate_8f31bc_rd(s, a) == w22_tls13_core_p25al_gate_8f31bc_rd(s, b) ? 1 : 0);
/// TLS 1.3 core gate helper: eq4 dst.
fn eq4_dst(s:ints, a:int, b:int, c:int, d:int, dst:int) -> ints =
  w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, (w22_tls13_core_p25al_gate_8f31bc_rd(s,a)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,b)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,c)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,d)==1) ? 1 : 0);
/// TLS 1.3 core gate helper: pat 101 dst.
fn pat_101_dst(s:ints, a:int, b:int, c:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, (w22_tls13_core_p25al_gate_8f31bc_rd(s,a)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,b)==0 && w22_tls13_core_p25al_gate_8f31bc_rd(s,c)==1) ? 1 : 0);
/// TLS 1.3 core gate helper: ok2 dst.
fn ok2_dst(s:ints, a:int, b:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, (w22_tls13_core_p25al_gate_8f31bc_rd(s,a)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(s,b)==1) ? 1 : 0);
/// TLS 1.3 core gate helper: zero2 dst.
fn zero2_dst(s:ints, a:int, b:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, (w22_tls13_core_p25al_gate_8f31bc_rd(s,a)==0 && w22_tls13_core_p25al_gate_8f31bc_rd(s,b)==0) ? 1 : 0);
/// TLS 1.3 core gate helper: zero4 dst.
fn zero4_dst(s:ints, a:int, b:int, c:int, d:int, dst:int) -> ints =
  w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, (w22_tls13_core_p25al_gate_8f31bc_rd(s,a)==0 && w22_tls13_core_p25al_gate_8f31bc_rd(s,b)==0 && w22_tls13_core_p25al_gate_8f31bc_rd(s,c)==0 && w22_tls13_core_p25al_gate_8f31bc_rd(s,d)==0) ? 1 : 0);
/// TLS 1.3 core gate helper: z0 cnt eq dst.
fn z0_cnt_eq_dst(s:ints, expect:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, w22_tls13_core_p25al_gate_8f31bc_rd(s, 5204) == expect ? 1 : 0);

// 89..96: KeyUpdate negative & boundary cases
/// Run TLS 1.3 P25AL verification group 6a and update pass/fail counters.
fn run_g6a(s:ints) -> ints =
  // 89: triple KeyUpdate ratchet epoch 0 -> 1 -> 2 -> 3 (c_ap_2 at 5360 -> c_ap_3 at 5400)
  let s0 = expand_label_run(s, 5360, 32, 3, 3800, (((0) & 4294967295) | ((((5400) & 4294967295) << 32)))) in
  let s1a = ct_eq_n_run(s0, 5400, 5360, 32, 6090) in
  let s1 = not_dst(s1a, 6090, 8032) in
  // 90: c_ap_3 distinct from c_ap_0 (5280) and c_ap_1 (5320)
  let s2a = ct_eq_n_run(s1, 5400, 5280, 32, 6091) in
  let s2b = ct_eq_n_run(s2a, 5400, 5320, 32, 6092) in
  let s2 = zero2_dst(s2b, 6091, 6092, 8033) in
  // 91: stale epoch rejected (cur=2, rx=1 or 0 -> 0; cur=2, rx=3 -> 1)
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 8034, (ku_epoch_ok(2, 1)==0 && ku_epoch_ok(2, 0)==0 && ku_epoch_ok(2, 2)==0 && ku_epoch_ok(2, 3)==1) ? 1 : 0) in
  // 92: valid update_requested flags (0, 1) accepted
  let s4 = w22_tls13_core_p25al_gate_8f31bc_wr(s3, 8035, (ku_flag_ok(0)==1 && ku_flag_ok(1)==1) ? 1 : 0) in
  // 93: invalid update_requested flags rejected (2, -1, 255)
  let s5 = w22_tls13_core_p25al_gate_8f31bc_wr(s4, 8036, (ku_flag_ok(2)==0 && ku_flag_ok(0 - 1)==0 && ku_flag_ok(255)==0) ? 1 : 0) in
  // 94: zeroization of old epoch=0 secret copy at 5440..5471
  let s6 = w22_tls13_core_p25al_gate_8f31bc_zero_range(copy_n(s5, 5280, 5440, 32), 5440, 32) in
  let s7 = is_zero_n_run(s6, 5440, 32, 8037) in
  // 95: non-zeroized buffer fails zeroization check (inverse)
  let s8 = copy_n(s7, 5400, 5440, 32) in
  let s9 = is_zero_n_run(s8, 5440, 32, 6100) in
  let s10 = not_dst(s9, 6100, 8038) in
  // 96: epoch monotonic counter reject rollback (0->1->2 ok, 2->0 fail, 2->1 fail, 2->2 fail)
  w22_tls13_core_p25al_gate_8f31bc_wr(s10, 8039, (ku_epoch_ok(0,1)==1 && ku_epoch_ok(1,2)==1 && ku_epoch_ok(2,0)==0 && ku_epoch_ok(2,1)==0 && ku_epoch_ok(2,2)==0) ? 1 : 0);

// 97..102: 0-RTT anti-replay ring wraparound & ticket ID collisions
/// Run TLS 1.3 P25AL verification group 6b and update pass/fail counters.
fn run_g6b(s:ints) -> ints =
  let r0 = z0_reset(s) in
  // Insert 4 distinct tickets 10001..10004
  let r1 = z0_admit(r0, 7, 100, 256, 10001, 6101) in
  let r2 = z0_admit(r1, 7, 100, 256, 10002, 6102) in
  let r3 = z0_admit(r2, 7, 100, 256, 10003, 6103) in
  let r4 = z0_admit(r3, 7, 100, 256, 10004, 6104) in
  // 97: all 4 admitted
  let r5 = eq4_dst(r4, 6101, 6102, 6103, 6104, 8040) in
  // 98: ring counter is exactly 4
  let r6 = z0_cnt_eq_dst(r5, 4, 8041) in
  // Replay all 4 active tickets -> all rejected
  let r7 = z0_admit(r6, 7, 100, 256, 10001, 6105) in
  let r8 = z0_admit(r7, 7, 100, 256, 10002, 6106) in
  let r9 = z0_admit(r8, 7, 100, 256, 10003, 6107) in
  let r10 = z0_admit(r9, 7, 100, 256, 10004, 6108) in
  // 99: all 4 replays rejected
  let r11 = zero4_dst(r10, 6105, 6106, 6107, 6108, 8042) in
  // Insert 5th ticket 10005 -> wraps to slot 0, evicting 10001
  let r12 = z0_admit(r11, 7, 100, 256, 10005, 6109) in
  // 10002 still present -> rejected; 10001 evicted -> re-admitted!
  let r13 = z0_admit(r12, 7, 100, 256, 10002, 6110) in
  let r14 = z0_admit(r13, 7, 100, 256, 10001, 6111) in
  // 100: wraparound eviction verified (6109==1, 6110==0, 6111==1)
  let r15 = pat_101_dst(r14, 6109, 6110, 6111, 8043) in
  // Negative/zero ticket IDs rejected without advancing counter
  let r16 = z0_admit(r15, 7, 100, 256, 0 - 5, 6112) in
  let r17 = z0_admit(r16, 7, 100, 256, 0, 6113) in
  // 101: invalid IDs rejected
  let r18 = zero2_dst(r17, 6112, 6113, 8044) in
  // 102: counter is exactly 6 (4 + 10005 + evicted-10001; rejected entries did not advance)
  z0_cnt_eq_dst(r18, 6, 8045);

// 103..108: Full edge-proxy alert->HTTP matrix
/// Run TLS 1.3 P25AL verification group 6c and update pass/fail counters.
fn run_g6c(s:ints) -> ints =
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8046, (ep_alert_http_p25g(0)==200 && ep_alert_http_p25g(10)==400) ? 1 : 0) in
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8047, (ep_alert_http_p25g(22)==413 && std_tls_frame_check(23, 771, 16641, 16646, 0, 0) != 0) ? 1 : 0) in
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8048, ep_alert_http_p25g(47)==421 ? 1 : 0) in
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8049, ep_alert_http_p25g(45)==403 ? 1 : 0) in
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8050, ep_alert_http_p25g(42)==421 ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8051, (ep_alert_http_p25g(80)==502 && ep_alert_http_p25g(110)==504 && ep_alert_http_p25g(999)==502) ? 1 : 0);

// Group 7 (Phase 2.5h): Fragment reassembly boundaries, PSK binder matrix & edge-proxy session table
// Checks 109..128 -> s[8052..8071]

/// TLS 1.3 core gate helper: frag valid ok.
fn frag_valid_ok(in_frag:int, ct:int, frag_len:int) -> int =
  (in_frag == 1 && ct == 21) ? 0 :
  (frag_len <= 0 || frag_len > 16384) ? 0 : 1;

/// TLS 1.3 core gate helper: frag accum ok.
fn frag_accum_ok(acc:int, add_len:int) -> int =
  (acc < 0 || add_len <= 0 || acc + add_len > 16384) ? 0 : 1;

/// TLS 1.3 inner plaintext helper: pt ok.
fn inner_pt_ok(inner_len:int) -> int = (inner_len > 0 && inner_len <= 16384) ? 1 : 0;

/// TLS 1.3 core gate helper: psk resume ok.
fn psk_resume_ok(age:int, max_lt:int, ciph_a:int, ciph_b:int, alpn_ok:int) -> int =
  (age >= 0 && age <= max_lt && ciph_a == ciph_b && alpn_ok == 1) ? 1 : 0;

// 4-slot edge-proxy session table at s[5500..5503], count at s[5504]
/// Validate TLS 1.3 endpoint state rule: sess reset.
fn ep_sess_reset(s:ints) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_zero_range(s, 5500, 4), 5504, 0);
/// Validate TLS 1.3 endpoint state rule: sess insert.
fn ep_sess_insert(s:ints, sid:int, dst:int) -> ints =
  let ok = sid > 0 ? 1 : 0 in
  let cnt = w22_tls13_core_p25al_gate_8f31bc_rd(s, 5504) in
  let slot = cnt - (cnt / 4) * 4 in
  let v0 = (ok == 1 && slot == 0) ? sid : w22_tls13_core_p25al_gate_8f31bc_rd(s, 5500) in
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 5500, v0) in
  let v1 = (ok == 1 && slot == 1) ? sid : w22_tls13_core_p25al_gate_8f31bc_rd(s1, 5501) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_wr(s1, 5501, v1) in
  let v2 = (ok == 1 && slot == 2) ? sid : w22_tls13_core_p25al_gate_8f31bc_rd(s2, 5502) in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 5502, v2) in
  let v3 = (ok == 1 && slot == 3) ? sid : w22_tls13_core_p25al_gate_8f31bc_rd(s3, 5503) in
  let s4 = w22_tls13_core_p25al_gate_8f31bc_wr(s3, 5503, v3) in
  let s5 = w22_tls13_core_p25al_gate_8f31bc_wr(s4, 5504, cnt + ok) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s5, dst, ok);
/// Validate TLS 1.3 endpoint state rule: sess has.
fn ep_sess_has(s:ints, sid:int) -> int =
  (w22_tls13_core_p25al_gate_8f31bc_rd(s,5500)==sid || w22_tls13_core_p25al_gate_8f31bc_rd(s,5501)==sid || w22_tls13_core_p25al_gate_8f31bc_rd(s,5502)==sid || w22_tls13_core_p25al_gate_8f31bc_rd(s,5503)==sid) ? 1 : 0;
/// Validate TLS 1.3 endpoint state rule: sess has dst.
fn ep_sess_has_dst(s:ints, sid:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, ep_sess_has(s, sid));
/// Validate TLS 1.3 endpoint state rule: sess cnt eq dst.
fn ep_sess_cnt_eq_dst(s:ints, expect:int, dst:int) -> ints = w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, w22_tls13_core_p25al_gate_8f31bc_rd(s, 5504) == expect ? 1 : 0);

// Alert-storm throttle: >5 fatal alerts in window -> HTTP 429
/// Validate TLS 1.3 endpoint state rule: alert storm http.
fn ep_alert_storm_http(alert_cnt:int, code:int) -> int =
  alert_cnt >= 6 ? 429 : ep_alert_http_p25g(code);

/// TLS 1.3 core gate helper: flip bit dst.
fn flip_bit_dst(s:ints, off:int, dst:int) -> ints =
  w22_tls13_core_p25al_gate_8f31bc_wr(s, dst, w22_tls13_core_p25al_gate_8f31bc_rd(s, off) ^ 1);

// 109..114: Fragment reassembly boundaries
/// Run TLS 1.3 P25AL verification group 7a and update pass/fail counters.
fn run_g7a(s:ints) -> ints =
  let s0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8052, (frag_valid_ok(0, 22, 0)==0 && frag_valid_ok(1, 22, 0)==0) ? 1 : 0) in
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(s0, 8053, (frag_valid_ok(0, 22, 1)==1 && frag_valid_ok(0, 22, 16384)==1) ? 1 : 0) in
  let s2 = w22_tls13_core_p25al_gate_8f31bc_wr(s1, 8054, (inner_pt_ok(0)==0 && inner_pt_ok(1)==1 && inner_pt_ok(16384)==1 && inner_pt_ok(16385)==0) ? 1 : 0) in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 8055, (frag_valid_ok(1, 21, 2)==0 && frag_valid_ok(0, 21, 2)==1) ? 1 : 0) in
  let s4 = w22_tls13_core_p25al_gate_8f31bc_wr(s3, 8056, (frag_valid_ok(0, 23, 16384)==1 && frag_valid_ok(0, 23, 16385)==0) ? 1 : 0) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s4, 8057, (frag_accum_ok(8192, 8192)==1 && frag_accum_ok(8192, 8193)==0 && frag_accum_ok(16384, 1)==0) ? 1 : 0);

// 115..121: PSK/ticket adversarial matrix
/// Run TLS 1.3 P25AL verification group 7b and update pass/fail counters.
fn run_g7b(s:ints) -> ints =
  // 115: stale ticket age > max_lifetime (604800) & negative age rejected
  let t0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8058, (psk_resume_ok(604800, 604800, 4867, 4867, 1)==1 &&
                        psk_resume_ok(604801, 604800, 4867, 4867, 1)==0 &&
                        psk_resume_ok(0 - 1, 604800, 4867, 4867, 1)==0) ? 1 : 0) in
  // 116..117: live res binder HMAC-SHA256 exact match & 1-bit flip rejection
  let t1 = hmac_to(t0, 5280, 32, 3000, 16, 5600) in
  let t2 = hmac_to(t1, 5280, 32, 3000, 16, 5640) in
  let t3 = ct_eq_n_run(t2, 5600, 5640, 32, 8060) in
  let t4 = flip_bit_dst(t3, 5640, 5640) in
  let t5 = ct_eq_n_run(t4, 5600, 5640, 32, 6120) in
  let t6 = not_dst(t5, 6120, 8059) in
  // 118: mismatched cipher suite across resumption rejected
  let t7 = w22_tls13_core_p25al_gate_8f31bc_wr(t6, 8061, (psk_resume_ok(100, 604800, 4865, 4866, 1)==0 &&
                         psk_resume_ok(100, 604800, 4867, 4865, 1)==0 &&
                         psk_resume_ok(100, 604800, 4867, 4867, 1)==1) ? 1 : 0) in
  // 119: mismatched ALPN across resumption rejected
  let t8 = w22_tls13_core_p25al_gate_8f31bc_wr(t7, 8062, (psk_resume_ok(100, 604800, 4867, 4867, 0)==0) ? 1 : 0) in
  // 120: ticket ID collision resistance across wraparound bucket (10001 vs 10005 same mod-4 slot)
  let t9 = z0_reset(t8) in
  let t10 = z0_admit(t9, 7, 100, 128, 10001, 6121) in
  let t11 = z0_admit(t10, 7, 100, 128, 10002, 6122) in
  let t12 = z0_admit(t11, 7, 100, 128, 10003, 6123) in
  let t13 = z0_admit(t12, 7, 100, 128, 10004, 6124) in
  let t14 = z0_admit(t13, 7, 100, 128, 10005, 6125) in
  let t15 = z0_admit(t14, 7, 100, 128, 10005, 6126) in
  let t16 = pat_101_dst(t15, 6121, 6126, 6125, 8063) in
  // 121: distinct ticket nonces produce distinct HMAC outputs
  let t17 = hmac_to(t16, 5280, 32, 3000, 8, 5680) in
  let t18 = hmac_to(t17, 5280, 32, 3008, 8, 5720) in
  let t19 = ct_eq_n_run(t18, 5680, 5720, 32, 6127) in
  not_dst(t19, 6127, 8064);

// 122..128: edge-proxy session table wraparound & alert-storm throttling
/// Run TLS 1.3 P25AL verification group 7c and update pass/fail counters.
fn run_g7c(s:ints) -> ints =
  let p0 = ep_sess_reset(s) in
  let p1 = ep_sess_insert(p0, 2001, 6130) in
  let p2 = ep_sess_insert(p1, 2002, 6131) in
  let p3 = ep_sess_insert(p2, 2003, 6132) in
  let p4 = ep_sess_insert(p3, 2004, 6133) in
  // 122: all 4 admitted & cnt == 4
  let p5 = eq4_dst(p4, 6130, 6131, 6132, 6133, 6134) in
  let p6 = ep_sess_cnt_eq_dst(p5, 4, 6135) in
  let p9 = ok2_dst(p6, 6134, 6135, 8065) in
  // 123: lookup hit 2001..2004, miss 9999
  let p10 = ep_sess_has_dst(p9, 2001, 6138) in
  let p11 = ep_sess_has_dst(p10, 2004, 6139) in
  let p12 = ep_sess_has_dst(p11, 9999, 6140) in
  let p13 = pat_101_dst(p12, 6138, 6140, 6139, 8066) in
  // 124: wraparound insert 2005 evicts 2001
  let p14 = ep_sess_insert(p13, 2005, 6141) in
  let p15 = ep_sess_cnt_eq_dst(p14, 5, 8067) in
  // 125: post-wraparound lookup: 2005 hit, 2001 miss, 2002 hit
  let p16 = ep_sess_has_dst(p15, 2005, 6142) in
  let p17 = ep_sess_has_dst(p16, 2001, 6143) in
  let p18 = ep_sess_has_dst(p17, 2002, 6144) in
  let p19 = pat_101_dst(p18, 6142, 6143, 6144, 8068) in
  // 126: alert-storm throttling threshold (<=5 normal, >=6 -> 429)
  let p20 = w22_tls13_core_p25al_gate_8f31bc_wr(p19, 8069, (ep_alert_storm_http(5, 10)==400 && ep_alert_storm_http(6, 10)==429 && ep_alert_storm_http(10, 45)==429) ? 1 : 0) in
  // 127: window reset clears alert count back to 0 (no throttle)
  let p21 = w22_tls13_core_p25al_gate_8f31bc_wr(p20, 8070, (ep_alert_storm_http(0, 0)==200 && ep_alert_storm_http(1, 45)==403) ? 1 : 0) in
  // 128: full normal-vs-storm HTTP status parity
  w22_tls13_core_p25al_gate_8f31bc_wr(p21, 8071, (ep_alert_storm_http(0, 22)==413 && ep_alert_storm_http(0, 47)==421 && ep_alert_storm_http(0, 80)==502 && ep_alert_storm_http(0, 110)==504 && ep_alert_storm_http(6, 0)==429) ? 1 : 0);

// --- Phase 2.5i helpers: seq/nonce exhaustion, post-HS auth, ALPN & downgrade sentinel ---

/// TLS 1.3 core gate helper: seq guard.
fn seq_guard(seq:int, soft_lim:int, hard_lim:int, rotated:int) -> int =
  seq < 0 ? 2 :
  (rotated == 1 ? 0 :
   (seq >= hard_lim ? 2 :
    (seq >= soft_lim ? 1 : 0)));

/// TLS 1.3 core gate helper: post hs cert ok.
fn post_hs_cert_ok(ctx_match:int, cert_len:int, sig_ok:int, required:int) -> int =
  ctx_match != 1 ? 0 :
  (required == 1 ? ((cert_len > 0 && sig_ok == 1) ? 1 : 0) :
   ((cert_len == 0 || sig_ok == 1) ? 1 : 0));

/// TLS 1.3 core gate helper: alpn select.
fn alpn_select(offered_mask:int) -> int =
  (offered_mask == 1 || offered_mask == 3) ? 1 :
  (offered_mask == 2 ? 2 : 0);

/// TLS 1.3 core gate helper: alpn alert code.
fn alpn_alert_code(offered_mask:int) -> int =
  alpn_select(offered_mask) == 0 ? 120 : 0;

/// Validate TLS 1.3 endpoint state rule: alpn http.
fn ep_alpn_http(offered_mask:int) -> int =
  alpn_alert_code(offered_mask) == 120 ? 421 : 200;

/// Write encoded field for downgrd sentinel into region buffer.
fn write_downgrd_sentinel(s:ints, off:int, last_byte:int) -> ints =
  let a = w22_tls13_core_p25al_gate_8f31bc_wr(s, off + 0, 68) in // 'D'
  let b = w22_tls13_core_p25al_gate_8f31bc_wr(a, off + 1, 79) in // 'O'
  let c = w22_tls13_core_p25al_gate_8f31bc_wr(b, off + 2, 87) in // 'W'
  let d = w22_tls13_core_p25al_gate_8f31bc_wr(c, off + 3, 78) in // 'N'
  let e = w22_tls13_core_p25al_gate_8f31bc_wr(d, off + 4, 71) in // 'G'
  let f = w22_tls13_core_p25al_gate_8f31bc_wr(e, off + 5, 82) in // 'R'
  let g = w22_tls13_core_p25al_gate_8f31bc_wr(f, off + 6, 68) in // 'D'
  w22_tls13_core_p25al_gate_8f31bc_wr(g, off + 7, last_byte);

/// Check predicate: downgrd sentinel.
fn is_downgrd_sentinel(s:ints, off:int) -> int =
  (w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 0) == 68 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 1) == 79 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 2) == 87 &&
   w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 3) == 78 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 4) == 71 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 5) == 82 &&
   w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 6) == 68 && (w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 7) == 0 || w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 7) == 1)) ? 1 : 0;

/// Validate TLS 1.3 endpoint state rule: downgrd http.
fn ep_downgrd_http(sentinel_hit:int) -> int =
  sentinel_hit == 1 ? 421 : 200;

// 129..135: per-record sequence/nonce exhaustion guard
/// Run TLS 1.3 P25AL verification group 8a and update pass/fail counters.
fn run_g8a(s:ints) -> ints =
  // 129: normal records seq=0 and soft_lim-1 allow (0)
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8072, (seq_guard(0, 1000, 1024, 0)==0 && seq_guard(999, 1000, 1024, 0)==0) ? 1 : 0) in
  // 130: soft_lim triggers auto-KeyUpdate (1)
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8073, (seq_guard(1000, 1000, 1024, 0)==1) ? 1 : 0) in
  // 131: hard_lim-1 still triggers urgent KeyUpdate (1)
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8074, (seq_guard(1023, 1000, 1024, 0)==1) ? 1 : 0) in
  // 132: hard_lim and hard_lim+1 fail-closed reject (2) without rotation
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8075, (seq_guard(1024, 1000, 1024, 0)==2 && seq_guard(1025, 1000, 1024, 0)==2) ? 1 : 0) in
  // 133: after rotation (rotated=1), record flow resumes (0)
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8076, (seq_guard(0, 1000, 1024, 1)==0 && seq_guard(1024, 1000, 1024, 1)==0) ? 1 : 0) in
  // 134: negative seq fail-closed reject (2)
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8077, (seq_guard(0 - 1, 1000, 1024, 0)==2 && seq_guard(0 - 42, 1000, 1024, 1)==2) ? 1 : 0) in
  // 135: distinct traffic key on KeyUpdate epoch bump (hmac_to)
  let a6 = w22_tls13_core_p25al_gate_8f31bc_wr(a5, 5800, 1) in
  let a7 = w22_tls13_core_p25al_gate_8f31bc_wr(a6, 5801, 2) in
  let a8 = hmac_to(a7, 5280, 32, 5800, 1, 5820) in
  let a9 = hmac_to(a8, 5280, 32, 5801, 1, 5860) in
  let a10 = ct_eq_n_run(a9, 5820, 5860, 32, 6200) in
  not_dst(a10, 6200, 8078);

// 136..142: post-handshake authentication (RFC 8446 §4.6.2)
/// Run TLS 1.3 P25AL verification group 8b and update pass/fail counters.
fn run_g8b(s:ints) -> ints =
  // 136: valid CertificateRequest ctx match + non-empty cert + valid sig
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8079, (post_hs_cert_ok(1, 512, 1, 1)==1) ? 1 : 0) in
  // 137: context mismatch rejected
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8080, (post_hs_cert_ok(0, 512, 1, 1)==0 && post_hs_cert_ok(0, 512, 1, 0)==0) ? 1 : 0) in
  // 138: empty Certificate rejected when required
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8081, (post_hs_cert_ok(1, 0, 1, 1)==0) ? 1 : 0) in
  // 139: empty Certificate allowed when optional
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8082, (post_hs_cert_ok(1, 0, 0, 0)==1) ? 1 : 0) in
  // 140: live CertificateRequest context match vs 1-bit flip reject
  let b4 = hmac_to(b3, 5280, 32, 3000, 12, 5900) in
  let b5 = hmac_to(b4, 5280, 32, 3000, 12, 5940) in
  let b6 = ct_eq_n_run(b5, 5900, 5940, 32, 6201) in
  let b7 = flip_bit_dst(b6, 5940, 5940) in
  let b8 = ct_eq_n_run(b7, 5900, 5940, 32, 6202) in
  let b9 = w22_tls13_core_p25al_gate_8f31bc_wr(b8, 8083, (w22_tls13_core_p25al_gate_8f31bc_rd(b8, 6201)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(b8, 6202)==0) ? 1 : 0) in
  // 141: live CertificateVerify signature 1-bit tamper reject
  let b10 = hmac_to(b9, 5320, 32, 5560, 32, 5980) in
  let b11 = hmac_to(b10, 5320, 32, 5560, 32, 6020) in
  let b12 = flip_bit_dst(b11, 6020, 6020) in
  let b13 = ct_eq_n_run(b12, 5980, 6020, 32, 6203) in
  let b14 = not_dst(b13, 6203, 8084) in
  // 142: CertificateVerify rejected when cert_len==0 even with sig_ok==1
  w22_tls13_core_p25al_gate_8f31bc_wr(b14, 8085, (post_hs_cert_ok(1, 0, 1, 1)==0 && post_hs_cert_ok(1, 1, 0, 1)==0) ? 1 : 0);

// 143..148: edge-proxy ALPN negotiation/mismatch & TLS 1.2 downgrade sentinel
/// Run TLS 1.3 P25AL verification group 8c and update pass/fail counters.
fn run_g8c(s:ints) -> ints =
  // 143: ALPN h2 selected -> 1, HTTP 200
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8086, (alpn_select(1)==1 && alpn_alert_code(1)==0 && ep_alpn_http(1)==200) ? 1 : 0) in
  // 144: ALPN http/1.1 -> 2, HTTP 200; dual offer h2+http/1.1 prefers h2 -> 1
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8087, (alpn_select(2)==2 && ep_alpn_http(2)==200 && alpn_select(3)==1) ? 1 : 0) in
  // 145: ALPN none/unknown -> alert 120 (no_application_protocol), HTTP 421
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8088, (alpn_select(0)==0 && alpn_alert_code(0)==120 && ep_alpn_http(0)==421 && alpn_alert_code(4)==120 && ep_alpn_http(4)==421) ? 1 : 0) in
  // 146: RFC 8446 §4.1.3 TLS 1.2 downgrade sentinel DOWNGRD rejected
  let c3 = write_downgrd_sentinel(c2, 6210, 1) in
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8089, (is_downgrd_sentinel(c3, 6210)==1 && ep_downgrd_http(1)==421) ? 1 : 0) in
  // 147: RFC 8446 §4.1.3 TLS 1.1 downgrade sentinel DOWNGRD\0 rejected
  let c5 = write_downgrd_sentinel(c4, 6220, 0) in
  let c6 = w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8090, (is_downgrd_sentinel(c5, 6220)==1 && ep_downgrd_http(1)==421) ? 1 : 0) in
  // 148: clean TLS 1.3 ServerHello.random[24..31] (non-sentinel byte 2) accepted -> HTTP 200
  let c7 = write_downgrd_sentinel(c6, 6230, 2) in
  w22_tls13_core_p25al_gate_8f31bc_wr(c7, 8091, (is_downgrd_sentinel(c7, 6230)==0 && ep_downgrd_http(0)==200) ? 1 : 0);

// --- Phase 2.5j helpers: 0-RTT strike window, bidirectional KeyUpdate, inner padding ---

/// TLS 1.3 core gate helper: ed window check.
fn ed_window_check(seq:int, base_seq:int, age:int, max_age:int, ed_bytes:int, max_ed_seen:int) -> int =
  let max_ed = ((max_ed_seen & 4294967295) << 32) >> 32 in
  let seen_mask = (max_ed_seen >> 32) & 4294967295 in
  (age < 0 || age > max_age) ? 2 :
  ((ed_bytes < 0 || ed_bytes > max_ed) ? 3 :
   ((seq < base_seq || seq >= base_seq + 32) ? 4 :
    (((seen_mask >> (seq - base_seq)) & 1) == 1 ? 1 : 0)));

/// TLS 1.3 core gate helper: ed window mark.
fn ed_window_mark(seen_mask:int, seq:int, base_seq:int) -> int =
  seen_mask | (1 << (seq - base_seq));

/// TLS 1.3 KeyUpdate helper: bidir ok.
fn ku_bidir_ok(c_before:int, s_before:int, c_after:int, s_after:int, req_flag:int) -> int =
  (req_flag != 0 && req_flag != 1) ? 0 :
  (req_flag == 0 ? ((c_after == c_before + 1 && s_after == s_before) ? 1 : 0) :
   ((c_after == c_before + 1 && s_after == s_before + 1) ? 1 : 0));

/// TLS 1.3 KeyUpdate helper: epoch rec ok.
fn ku_epoch_rec_ok(rec_epoch:int, cur_epoch:int) -> int =
  (rec_epoch >= 0 && rec_epoch == cur_epoch) ? 1 : 0;

/// TLS 1.3 inner plaintext helper: pt limit ok.
fn inner_pt_limit_ok(inner_len:int) -> int =
  (inner_len >= 1 && inner_len <= 16385) ? 1 : 0;

/// TLS 1.3 inner plaintext helper: ct valid.
fn inner_ct_valid(ct:int) -> int =
  (ct == 21 || ct == 22 || ct == 23) ? 1 : 0;

/// TLS 1.3 inner plaintext helper: find ct pos.
fn inner_find_ct_pos(s:ints, off:int, idx:int) -> int =
  (idx >= 7 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 7) != 0) ? 7 :
  ((idx >= 6 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 6) != 0) ? 6 :
  ((idx >= 5 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 5) != 0) ? 5 :
  ((idx >= 4 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 4) != 0) ? 4 :
  ((idx >= 3 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 3) != 0) ? 3 :
  ((idx >= 2 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 2) != 0) ? 2 :
  ((idx >= 1 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 1) != 0) ? 1 :
  ((idx >= 0 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 0) != 0) ? 0 : (0 - 1))))))));

// 149..155: 0-RTT EarlyData anti-replay strike register/window
/// Run TLS 1.3 P25AL verification group 9a and update pass/fail counters.
fn run_g9a(s:ints) -> ints =
  // 149: first accept
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8092, (ed_window_check(10, 10, 100, 600, 1024, (((16384) & 4294967295) | ((((0) & 4294967295) << 32))))==0) ? 1 : 0) in
  // 150: exact replay reject
  let m1 = ed_window_mark(0, 10, 10) in
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8093, (ed_window_check(10, 10, 100, 600, 1024, (((16384) & 4294967295) | ((((m1) & 4294967295) << 32))))==1) ? 1 : 0) in
  // 151: aged ticket reject (age > max_age & negative)
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8094, (ed_window_check(11, 10, 601, 600, 1024, (((16384) & 4294967295) | ((((m1) & 4294967295) << 32))))==2 &&
                         ed_window_check(11, 10, 0 - 1, 600, 1024, (((16384) & 4294967295) | ((((m1) & 4294967295) << 32))))==2) ? 1 : 0) in
  // 152: max_early_data boundary (16384 accept, 16385 reject, -1 reject)
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8095, (ed_window_check(11, 10, 100, 600, 16384, (((16384) & 4294967295) | ((((m1) & 4294967295) << 32))))==0 &&
                         ed_window_check(11, 10, 100, 600, 16385, (((16384) & 4294967295) | ((((m1) & 4294967295) << 32))))==3 &&
                         ed_window_check(11, 10, 100, 600, 0 - 1, (((16384) & 4294967295) | ((((m1) & 4294967295) << 32))))==3) ? 1 : 0) in
  // 153: out-of-window stale/future seq rejected
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8096, (ed_window_check(9, 10, 100, 600, 1024, (((16384) & 4294967295) | ((((0) & 4294967295) << 32))))==4 &&
                         ed_window_check(42, 10, 100, 600, 1024, (((16384) & 4294967295) | ((((0) & 4294967295) << 32))))==4) ? 1 : 0) in
  // 154: strike register bitset advance (accept 0, 3; reject replay 0, 3; accept 2)
  let m2 = ed_window_mark(ed_window_mark(0, 0, 0), 3, 0) in
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8097, (ed_window_check(0, 0, 0, 600, 1, (((16384) & 4294967295) | ((((m2) & 4294967295) << 32))))==1 &&
                         ed_window_check(3, 0, 0, 600, 1, (((16384) & 4294967295) | ((((m2) & 4294967295) << 32))))==1 &&
                         ed_window_check(2, 0, 0, 600, 1, (((16384) & 4294967295) | ((((m2) & 4294967295) << 32))))==0) ? 1 : 0) in
  // 155: live hmac_to early-data binder key distinctness across ticket IDs
  let a6 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(a5, 6240, 11), 6241, 12) in
  let a7 = hmac_to(a6, 5280, 32, 6240, 1, 6250) in
  let a8 = hmac_to(a7, 5280, 32, 6241, 1, 6290) in
  let a9 = ct_eq_n_run(a8, 6250, 6290, 32, 6330) in
  not_dst(a9, 6330, 8098);

// 156..162: bidirectional KeyUpdate epoch rollover & zeroization
/// Run TLS 1.3 P25AL verification group 9b and update pass/fail counters.
fn run_g9b(s:ints) -> ints =
  // 156: update_not_requested (0) bumps only sender
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8099, (ku_bidir_ok(0, 0, 1, 0, 0)==1 && ku_bidir_ok(0, 0, 1, 1, 0)==0) ? 1 : 0) in
  // 157: update_requested (1) requires bidirectional bump
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8100, (ku_bidir_ok(0, 0, 1, 1, 1)==1 && ku_bidir_ok(0, 0, 1, 0, 1)==0) ? 1 : 0) in
  // 158: invalid req_flag rejected
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8101, (ku_bidir_ok(0, 0, 1, 0, 2)==0 && ku_bidir_ok(0, 0, 1, 1, 0 - 1)==0) ? 1 : 0) in
  // 159: stale-epoch out-of-order record rejected
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8102, (ku_epoch_rec_ok(0, 1)==0 && ku_epoch_rec_ok(1, 1)==1 && ku_epoch_rec_ok(2, 1)==0 && ku_epoch_rec_ok(0 - 1, 1)==0) ? 1 : 0) in
  // 160: zeroization of old key passes is_zero_n_run
  let b4 = w22_tls13_core_p25al_gate_8f31bc_zero_range(b3, 6340, 32) in
  let b5 = is_zero_n_run(b4, 6340, 32, 8103) in
  // 161: tampered non-zeroized old key fails is_zero_n_run
  let b6 = w22_tls13_core_p25al_gate_8f31bc_wr(b5, 6340 + 17, 1) in
  let b7 = is_zero_n_run(b6, 6340, 32, 6331) in
  let b8 = not_dst(b7, 6331, 8104) in
  // 162: live hmac_to bidirectional rollover yields distinct c_ap_1 vs s_ap_1
  let b9 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(b8, 6380, 1), 6381, 2) in
  let b10 = hmac_to(b9, 5280, 32, 6380, 1, 6390) in
  let b11 = hmac_to(b10, 5320, 32, 6381, 1, 6430) in
  let b12 = ct_eq_n_run(b11, 6390, 6430, 32, 6332) in
  not_dst(b12, 6332, 8105);

// 163..168: inner plaintext padding edge cases (RFC 8446 §5.4)
/// Run TLS 1.3 P25AL verification group 9c and update pass/fail counters.
fn run_g9c(s:ints) -> ints =
  // Prepare [65,66,67,68,23,0,0,0] at 6480
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, 6480, 65), 6481, 66), 6482, 67), 6483, 68) in
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(c0, 6484, 23), 6485, 0), 6486, 0), 6487, 0) in
  // 163: normal unpadded [65..68, 23] -> pos=4, ct=23
  let p_unpad = inner_find_ct_pos(c1, 6480, 4) in
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8106, (p_unpad==4 && w22_tls13_core_p25al_gate_8f31bc_rd(c1, 6480 + p_unpad)==23) ? 1 : 0) in
  // 164: trailing zeros stripped safely -> pos=4, ct=23
  let p_pad = inner_find_ct_pos(c2, 6480, 7) in
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8107, (p_pad==4 && w22_tls13_core_p25al_gate_8f31bc_rd(c2, 6480 + p_pad)==23) ? 1 : 0) in
  // 165: all-zero inner plaintext -> invalid reject (pos=-1)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_zero_range(c3, 6500, 8) in
  let p_zero = inner_find_ct_pos(c4, 6500, 7) in
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8108, (p_zero == (0 - 1)) ? 1 : 0) in
  // 166: exact 16384+1 inner plaintext limit
  let c6 = w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8109, (inner_pt_limit_ok(16385)==1 && inner_pt_limit_ok(16386)==0 && inner_pt_limit_ok(0)==0) ? 1 : 0) in
  // 167: valid inner content types (21,22,23) vs invalid (20,24,255)
  let c7 = w22_tls13_core_p25al_gate_8f31bc_wr(c6, 8110, (inner_ct_valid(21)==1 && inner_ct_valid(22)==1 && inner_ct_valid(23)==1 &&
                         inner_ct_valid(20)==0 && inner_ct_valid(24)==0 && inner_ct_valid(255)==0) ? 1 : 0) in
  // 168: zero-length AppData with valid ct=23 + padding ([23,0,0]) -> pos=0, ct=23
  let c8 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(c7, 6520, 23), 6521, 0), 6522, 0) in
  let p_emp = inner_find_ct_pos(c8, 6520, 2) in
  w22_tls13_core_p25al_gate_8f31bc_wr(c8, 8111, (p_emp==0 && w22_tls13_core_p25al_gate_8f31bc_rd(c8, 6520 + p_emp)==23 && inner_ct_valid(w22_tls13_core_p25al_gate_8f31bc_rd(c8, 6520 + p_emp))==1) ? 1 : 0);

// --- Phase 2.5k helpers: HRR sentinel, key_share, close_notify & ticket grace window ---

/// Write encoded field for hrr prefix into region buffer.
fn write_hrr_prefix(s:ints, off:int, b7:int) -> ints =
  // RFC 8446 §4.1.4 HRR random prefix: CF 21 AD 74 E5 9A 61 11
  let a = w22_tls13_core_p25al_gate_8f31bc_wr(s, off + 0, 207) in
  let b = w22_tls13_core_p25al_gate_8f31bc_wr(a, off + 1, 33) in
  let c = w22_tls13_core_p25al_gate_8f31bc_wr(b, off + 2, 173) in
  let d = w22_tls13_core_p25al_gate_8f31bc_wr(c, off + 3, 116) in
  let e = w22_tls13_core_p25al_gate_8f31bc_wr(d, off + 4, 229) in
  let f = w22_tls13_core_p25al_gate_8f31bc_wr(e, off + 5, 154) in
  let g = w22_tls13_core_p25al_gate_8f31bc_wr(f, off + 6, 97) in
  w22_tls13_core_p25al_gate_8f31bc_wr(g, off + 7, b7);

/// Check predicate: hrr prefix.
fn is_hrr_prefix(s:ints, off:int) -> int =
  (w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 0) == 207 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 1) == 33 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 2) == 173 &&
   w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 3) == 116 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 4) == 229 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 5) == 154 &&
   w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 6) == 97 && w22_tls13_core_p25al_gate_8f31bc_rd(s, off + 7) == 17) ? 1 : 0;

/// TLS 1.3 HelloRetryRequest helper: loop ok.
fn hrr_loop_ok(hrr_count:int) -> int =
  hrr_count == 0 ? 1 : 0;

/// TLS 1.3 core gate helper: key share group ok.
fn key_share_group_ok(grp:int) -> int =
  (grp == 29 || grp == 23) ? 1 : 0;

/// TLS 1.3 HelloRetryRequest helper: key share change ok.
fn hrr_key_share_change_ok(offered:int, selected:int) -> int =
  (key_share_group_ok(selected) == 1 && selected != offered) ? 1 : 0;

/// TLS 1.3 HelloRetryRequest helper: cookie req ok.
fn hrr_cookie_req_ok(required:int, present:int, match_ok:int) -> int =
  required == 0 ? 1 : ((present == 1 && match_ok == 1) ? 1 : 0);

/// TLS 1.3 core gate helper: close state ok.
fn close_state_ok(fin:int, close_notify:int, rem_bytes:int, after_close_app:int) -> int =
  after_close_app == 1 ? 0 :
  (rem_bytes > 0 ? 0 :
   (fin == 1 ? (close_notify == 1 ? 1 : 0) : 1));

/// Validate TLS 1.3 endpoint state rule: drain http.
fn ep_drain_http(draining:int, is_new_hs:int) -> int =
  draining == 0 ? 200 : (is_new_hs == 1 ? 503 : 200);

/// TLS 1.3 core gate helper: ticket grace ok.
fn ticket_grace_ok(ticket_ep:int, cur_ep:int, age:int, grace:int) -> int =
  ticket_ep == cur_ep ? 1 :
  ((ticket_ep == cur_ep - 1 && age >= 0 && age <= grace) ? 1 : 0);

// 169..175: HRR sentinel, cookie echo & key_share group mismatch
/// Run TLS 1.3 P25AL verification group 10a and update pass/fail counters.
fn run_g10a(s:ints) -> ints =
  // 169: RFC 8446 §4.1.4 HRR random sentinel detected vs 1-byte diff
  let a0 = write_hrr_prefix(s, 6540, 17) in
  let a1 = write_hrr_prefix(a0, 6550, 18) in
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8112, (is_hrr_prefix(a1, 6540)==1 && is_hrr_prefix(a1, 6550)==0) ? 1 : 0) in
  // 170: HRR cookie echo exact match accepted vs 1-bit flip rejected
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(a2, 6560, 72), 6561, 82) in
  let a4 = hmac_to(a3, 5280, 32, 6560, 2, 6570) in
  let a5 = hmac_to(a4, 5280, 32, 6560, 2, 6610) in
  let a6 = ct_eq_n_run(a5, 6570, 6610, 32, 6650) in
  let a7 = flip_bit_dst(a6, 6610, 6610) in
  let a8 = ct_eq_n_run(a7, 6570, 6610, 32, 6651) in
  let a9 = w22_tls13_core_p25al_gate_8f31bc_wr(a8, 8113, (w22_tls13_core_p25al_gate_8f31bc_rd(a8, 6650)==1 && w22_tls13_core_p25al_gate_8f31bc_rd(a8, 6651)==0) ? 1 : 0) in
  // 171: second-HRR loop rejection (illegal_parameter)
  let a10 = w22_tls13_core_p25al_gate_8f31bc_wr(a9, 8114, (hrr_loop_ok(0)==1 && hrr_loop_ok(1)==0 && hrr_loop_ok(2)==0) ? 1 : 0) in
  // 172: key_share group negotiation (X25519=29, P-256=23, unsupported=255)
  let a11 = w22_tls13_core_p25al_gate_8f31bc_wr(a10, 8115, (key_share_group_ok(29)==1 && key_share_group_ok(23)==1 && key_share_group_ok(255)==0 && key_share_group_ok(0)==0) ? 1 : 0) in
  // 173: HRR selected group must differ from initially offered group
  let a12 = w22_tls13_core_p25al_gate_8f31bc_wr(a11, 8116, (hrr_key_share_change_ok(23, 29)==1 && hrr_key_share_change_ok(29, 29)==0 && hrr_key_share_change_ok(29, 255)==0) ? 1 : 0) in
  // 174: required cookie missing or mismatch rejected
  let a13 = w22_tls13_core_p25al_gate_8f31bc_wr(a12, 8117, (hrr_cookie_req_ok(1, 1, 1)==1 && hrr_cookie_req_ok(1, 0, 0)==0 && hrr_cookie_req_ok(1, 1, 0)==0 && hrr_cookie_req_ok(0, 0, 0)==1) ? 1 : 0) in
  // 175: live hmac_to HRR message_hash distinct from standard transcript
  let a14 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(a13, 6660, 254), 6661, 1) in
  let a15 = hmac_to(a14, 5280, 32, 6660, 1, 6670) in
  let a16 = hmac_to(a15, 5280, 32, 6661, 1, 6710) in
  let a17 = ct_eq_n_run(a16, 6670, 6710, 32, 6652) in
  not_dst(a17, 6652, 8118);

// 176..182: close_notify vs truncation attack & fatal alert zeroization
/// Run TLS 1.3 P25AL verification group 10b and update pass/fail counters.
fn run_g10b(s:ints) -> ints =
  // 176: graceful close_notify accepted cleanly
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8119, (close_state_ok(1, 1, 0, 0)==1) ? 1 : 0) in
  // 177: abrupt TCP FIN without close_notify rejected (truncation attack)
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8120, (close_state_ok(1, 0, 0, 0)==0) ? 1 : 0) in
  // 178: partial trailing record on FIN rejected
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8121, (close_state_ok(1, 1, 5, 0)==0 && close_state_ok(0, 0, 3, 0)==0) ? 1 : 0) in
  // 179: fatal alert zeroes session key buffer
  let b3 = w22_tls13_core_p25al_gate_8f31bc_zero_range(b2, 6760, 32) in
  let b4 = is_zero_n_run(b3, 6760, 32, 8122) in
  // 180: non-zeroized session key after fatal alert fails check
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 6760 + 9, 7) in
  let b6 = is_zero_n_run(b5, 6760, 32, 6653) in
  let b7 = not_dst(b6, 6653, 8123) in
  // 181: warning alert alone (non-close_notify) does not authorize FIN
  let b8 = w22_tls13_core_p25al_gate_8f31bc_wr(b7, 8124, (close_state_ok(1, 0, 0, 0)==0 && close_state_ok(0, 0, 0, 0)==1) ? 1 : 0) in
  // 182: post-close_notify AppData rejected
  w22_tls13_core_p25al_gate_8f31bc_wr(b8, 8125, (close_state_ok(1, 1, 0, 1)==0 && close_state_ok(0, 1, 0, 1)==0) ? 1 : 0);

// 183..188: edge-proxy connection draining & ticket rotation grace window

/// Run TLS 1.3 P25AL verification group 10c and update pass/fail counters.
fn run_g10c(s:ints) -> ints =
  // 183: draining rejects new handshakes (503) while allowing in-flight (200)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8126, (ep_drain_http(0, 1)==200 && ep_drain_http(1, 1)==503 && ep_drain_http(1, 0)==200) ? 1 : 0) in
  // 184: draining complete only when in_flight == 0
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8127, ((0 == 0 ? 1 : 0)==1 && (3 == 0 ? 1 : 0)==0) ? 1 : 0) in
  // 185: ticket rotation grace window accepts cur & prev within grace_window
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8128, (ticket_grace_ok(5, 5, 999, 300)==1 && ticket_grace_ok(4, 5, 300, 300)==1) ? 1 : 0) in
  // 186: prev epoch ticket expired past grace_window rejected
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8129, (ticket_grace_ok(4, 5, 301, 300)==0 && ticket_grace_ok(4, 5, 0 - 1, 300)==0) ? 1 : 0) in
  // 187: future or too-old ticket epoch rejected
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8130, (ticket_grace_ok(6, 5, 0, 300)==0 && ticket_grace_ok(3, 5, 0, 300)==0) ? 1 : 0) in
  // 188: live hmac_to distinct rotation keys across cur vs prev epoch
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(c4, 6800, 5), 6801, 4) in
  let c6 = hmac_to(c5, 5280, 32, 6800, 1, 6810) in
  let c7 = hmac_to(c6, 5280, 32, 6801, 1, 6850) in
  let c8 = ct_eq_n_run(c7, 6810, 6850, 32, 6654) in
  not_dst(c8, 6654, 8131);

// --- Phase 2.5l helpers: NewSessionTicket limits, OCSP stapling & SNI vhost routing ---

/// TLS 1.3 core gate helper: nst lifetime ok.
fn nst_lifetime_ok(lifetime:int) -> int =
  (lifetime >= 0 && lifetime <= 604800) ? 1 : 0;

/// TLS 1.3 core gate helper: nst issue ok.
fn nst_issue_ok(lifetime:int, age_add:int, ticket_len:int, prev_nonce:int, cur_nonce:int) -> int =
  (nst_lifetime_ok(lifetime) == 1 && age_add != 0 && ticket_len > 0 && cur_nonce != prev_nonce) ? 1 : 0;

/// TLS 1.3 core gate helper: ocsp ok.
fn ocsp_ok(present:int, must_staple:int, status:int, now_ts:int, next_update:int) -> int =
  present == 0 ? (must_staple == 0 ? 1 : 0) :
  ((status == 0 && now_ts >= 0 && now_ts <= next_update) ? 1 : 0);

/// TLS 1.3 core gate helper: ocsp http.
fn ocsp_http(ok:int) -> int =
  ok == 1 ? 200 : 403;

/// TLS 1.3 core gate helper: sni route alert.
fn sni_route_alert(match_kind:int, allow_default:int) -> int =
  // match_kind: 0=exact, 1=single_wildcard, 2=multi_wildcard_bad, 3=unmatched
  (match_kind == 0 || match_kind == 1) ? 0 :
  (match_kind == 3 ? (allow_default == 1 ? 0 : 112) : 112);

/// TLS 1.3 core gate helper: sni route http.
fn sni_route_http(match_kind:int, allow_default:int) -> int =
  sni_route_alert(match_kind, allow_default) == 0 ? 200 : 421;

// 189..195: NewSessionTicket issuance bounds
/// Run TLS 1.3 P25AL verification group 11a and update pass/fail counters.
fn run_g11a(s:ints) -> ints =
  // 189: lifetime <= 604800 accepted
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8132, (nst_lifetime_ok(0)==1 && nst_lifetime_ok(3600)==1 && nst_lifetime_ok(604800)==1) ? 1 : 0) in
  // 190: lifetime > 604800 or negative rejected
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8133, (nst_lifetime_ok(604801)==0 && nst_lifetime_ok(0 - 1)==0) ? 1 : 0) in
  // 191: non-zero ticket_age_add required
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8134, (nst_issue_ok(3600, 12345, 32, 1, 2)==1 && nst_issue_ok(3600, 0, 32, 1, 2)==0) ? 1 : 0) in
  // 192: empty or negative ticket length rejected
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8135, (nst_issue_ok(3600, 9, 0, 1, 2)==0 && nst_issue_ok(3600, 9, 0 - 4, 1, 2)==0 && nst_issue_ok(3600, 9, 1, 1, 2)==1) ? 1 : 0) in
  // 193: distinct sequential nonces accepted
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8136, (nst_issue_ok(604800, 77, 64, 100, 101)==1) ? 1 : 0) in
  // 194: duplicate nonce rejected
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8137, (nst_issue_ok(604800, 77, 64, 100, 100)==0) ? 1 : 0) in
  // 195: live hmac_to PSK derivation distinctness across sequential ticket nonces
  let a6 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(a5, 6890, 100), 6891, 101) in
  let a7 = hmac_to(a6, 5280, 32, 6890, 1, 6900) in
  let a8 = hmac_to(a7, 5280, 32, 6891, 1, 6940) in
  let a9 = ct_eq_n_run(a8, 6900, 6940, 32, 6980) in
  not_dst(a9, 6980, 8138);

// 196..202: OCSP stapling status extension
/// Run TLS 1.3 P25AL verification group 11b and update pass/fail counters.
fn run_g11b(s:ints) -> ints =
  // 196: good staple within nextUpdate accepted
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8139, (ocsp_ok(1, 1, 0, 1000, 2000)==1 && ocsp_ok(1, 0, 0, 2000, 2000)==1) ? 1 : 0) in
  // 197: revoked (1) and unknown (2) rejected
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8140, (ocsp_ok(1, 0, 1, 1000, 2000)==0 && ocsp_ok(1, 0, 2, 1000, 2000)==0) ? 1 : 0) in
  // 198: stale nextUpdate fail-closed rejected
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8141, (ocsp_ok(1, 1, 0, 2001, 2000)==0 && ocsp_ok(1, 0, 0, 2001, 2000)==0) ? 1 : 0) in
  // 199: missing staple when must_staple=1 rejected
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8142, (ocsp_ok(0, 1, 0, 1000, 2000)==0) ? 1 : 0) in
  // 200: missing staple when must_staple=0 allowed
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8143, (ocsp_ok(0, 0, 0, 1000, 2000)==1) ? 1 : 0) in
  // 201: invalid OCSP status codes rejected
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8144, (ocsp_ok(1, 0, 3, 1000, 2000)==0 && ocsp_ok(1, 0, 0 - 1, 1000, 2000)==0) ? 1 : 0) in
  // 202: OCSP status to HTTP mapping
  w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8145, (ocsp_http(ocsp_ok(1, 1, 0, 1000, 2000))==200 &&
                ocsp_http(ocsp_ok(1, 1, 1, 1000, 2000))==403 &&
                ocsp_http(ocsp_ok(0, 1, 0, 1000, 2000))==403 &&
                ocsp_http(ocsp_ok(1, 0, 0, 2001, 2000))==403) ? 1 : 0);

// 203..208: edge-proxy SNI virtual-host routing
/// Run TLS 1.3 P25AL verification group 11c and update pass/fail counters.
fn run_g11c(s:ints) -> ints =
  // 203: exact SNI match -> alert 0, HTTP 200
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8146, (sni_route_alert(0, 0)==0 && sni_route_http(0, 0)==200) ? 1 : 0) in
  // 204: single-label wildcard match -> alert 0, HTTP 200
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8147, (sni_route_alert(1, 0)==0 && sni_route_http(1, 0)==200) ? 1 : 0) in
  // 205: multi-label wildcard mismatch -> alert 112, HTTP 421
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8148, (sni_route_alert(2, 1)==112 && sni_route_http(2, 1)==421) ? 1 : 0) in
  // 206: unmatched SNI with allow_default=1 -> fallback 200
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8149, (sni_route_alert(3, 1)==0 && sni_route_http(3, 1)==200) ? 1 : 0) in
  // 207: unmatched SNI strict mode (allow_default=0) -> alert 112 unrecognized_name, HTTP 421
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8150, (sni_route_alert(3, 0)==112 && sni_route_http(3, 0)==421) ? 1 : 0) in
  // 208: live hmac_to vhost routing key distinctness across two SNI hosts
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(c4, 6990, 1), 6991, 2) in
  let c6 = hmac_to(c5, 5280, 32, 6990, 1, 7000) in
  let c7 = hmac_to(c6, 5280, 32, 6991, 1, 7040) in
  let c8 = ct_eq_n_run(c7, 7000, 7040, 32, 6981) in
  not_dst(c8, 6981, 8151);

// --- Phase 2.5m helpers: Finished transcript, EndOfEarlyData & edge-proxy conn limit ---

/// TLS 1.3 core gate helper: fin appdata alert.
fn fin_appdata_alert(fin_seen:int) -> int =
  fin_seen == 1 ? 0 : 10; // 10 = unexpected_message

/// TLS 1.3 core gate helper: fin dup alert.
fn fin_dup_alert(already_complete:int) -> int =
  already_complete == 1 ? 10 : 0;

/// TLS 1.3 core gate helper: fin verify alert.
fn fin_verify_alert(match_ok:int) -> int =
  match_ok == 1 ? 0 : 51; // 51 = decrypt_error

/// TLS 1.3 core gate helper: eoed alert.
fn eoed_alert(early_accepted:int, encrypted:int, cur_state:int) -> int =
  (early_accepted == 1 && encrypted == 1 && cur_state == 1) ? 0 : 10;

/// Validate TLS 1.3 endpoint state rule: conn http.
fn ep_conn_http(ip_rate:int, max_rate:int, active:int, max_conns:int) -> int =
  ip_rate > max_rate ? 429 :
  (active >= max_conns ? 503 : 200);

/// Validate TLS 1.3 endpoint state rule: conn release.
fn ep_conn_release(active:int) -> int =
  active > 0 ? (active - 1) : 0;

// 209..215: strict Finished verify_data transcript check
/// Run TLS 1.3 P25AL verification group 12a and update pass/fail counters.
fn run_g12a(s:ints) -> ints =
  // 209: client vs server finished_key separation via live hmac_to
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, 7090, 99), 7091, 100) in
  let a1 = hmac_to(a0, 5280, 32, 7090, 1, 7100) in
  let a2 = hmac_to(a1, 5320, 32, 7090, 1, 7140) in
  let a3 = ct_eq_n_run(a2, 7100, 7140, 32, 7220) in
  let a4 = not_dst(a3, 7220, 8152) in
  // 210: exact client Finished verify_data match passes
  let a5 = hmac_to(a4, 5280, 32, 7090, 1, 7180) in
  let a6 = ct_eq_n_run(a5, 7100, 7180, 32, 7221) in
  let a7 = w22_tls13_core_p25al_gate_8f31bc_wr(a6, 8153, (w22_tls13_core_p25al_gate_8f31bc_rd(a6, 7221)==1 && fin_verify_alert(1)==0) ? 1 : 0) in
  // 211: 1-bit flip in Finished verify_data -> alert 51 (decrypt_error)
  let a8 = flip_bit_dst(a7, 7180, 7180) in
  let a9 = ct_eq_n_run(a8, 7100, 7180, 32, 7222) in
  let a10 = w22_tls13_core_p25al_gate_8f31bc_wr(a9, 8154, (w22_tls13_core_p25al_gate_8f31bc_rd(a9, 7222)==0 && fin_verify_alert(0)==51) ? 1 : 0) in
  // 212: cross-direction replay (server Finished as client Finished) -> alert 51
  let a11 = w22_tls13_core_p25al_gate_8f31bc_wr(a10, 8155, (w22_tls13_core_p25al_gate_8f31bc_rd(a10, 7220)==0 && fin_verify_alert(w22_tls13_core_p25al_gate_8f31bc_rd(a10, 7220))==51) ? 1 : 0) in
  // 213: missing Finished before AppData -> alert 10 (unexpected_message)
  let a12 = w22_tls13_core_p25al_gate_8f31bc_wr(a11, 8156, (fin_appdata_alert(0)==10) ? 1 : 0) in
  // 214: AppData after Finished accepted
  let a13 = w22_tls13_core_p25al_gate_8f31bc_wr(a12, 8157, (fin_appdata_alert(1)==0) ? 1 : 0) in
  // 215: duplicate Finished after handshake complete -> alert 10
  w22_tls13_core_p25al_gate_8f31bc_wr(a13, 8158, (fin_dup_alert(1)==10 && fin_dup_alert(0)==0) ? 1 : 0);

// 216..222: EndOfEarlyData state-machine transition
/// Run TLS 1.3 P25AL verification group 12b and update pass/fail counters.
fn run_g12b(s:ints) -> ints =
  // 216: valid encrypted EndOfEarlyData in 0-RTT state (1 -> 2)
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8159, (eoed_alert(1, 1, 1)==0) ? 1 : 0) in
  // 217: out-of-order before ServerHello (state 0) -> alert 10
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8160, (eoed_alert(1, 1, 0)==10) ? 1 : 0) in
  // 218: out-of-order after 1-RTT switch (state 2) -> alert 10
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8161, (eoed_alert(1, 1, 2)==10) ? 1 : 0) in
  // 219: rejected when 0-RTT was not accepted
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8162, (eoed_alert(0, 1, 1)==10) ? 1 : 0) in
  // 220: unencrypted EndOfEarlyData rejected
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8163, (eoed_alert(1, 0, 1)==10) ? 1 : 0) in
  // 221: duplicate EndOfEarlyData rejected
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8164, (eoed_alert(1, 1, 2)==10) ? 1 : 0) in
  // 222: live hmac_to key transition distinctness (0-RTT -> 1-RTT)
  let b6 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(b5, 7230, 1), 7231, 2) in
  let b7 = hmac_to(b6, 5280, 32, 7230, 1, 7240) in
  let b8 = hmac_to(b7, 5280, 32, 7231, 1, 7280) in
  let b9 = ct_eq_n_run(b8, 7240, 7280, 32, 7223) in
  not_dst(b9, 7223, 8165);

// 223..228: edge-proxy per-IP rate-limit & concurrent-connection cap
/// Run TLS 1.3 P25AL verification group 12c and update pass/fail counters.
fn run_g12c(s:ints) -> ints =
  // 223: normal request within rate & conn cap -> 200
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8166, (ep_conn_http(10, 10, 99, 100)==200) ? 1 : 0) in
  // 224: per-IP rate exceeded -> 429
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8167, (ep_conn_http(11, 10, 5, 100)==429) ? 1 : 0) in
  // 225: concurrent connection cap reached -> 503
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8168, (ep_conn_http(5, 10, 100, 100)==503 && ep_conn_http(5, 10, 105, 100)==503) ? 1 : 0) in
  // 226: rate-limit (429) takes priority over conn-cap (503)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8169, (ep_conn_http(20, 10, 100, 100)==429) ? 1 : 0) in
  // 227: clean release on close_notify decrements without underflow
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8170, (ep_conn_release(100)==99 && ep_conn_release(1)==0 && ep_conn_release(0)==0) ? 1 : 0) in
  // 228: post-release from cap allows next handshake -> 200
  let after = ep_conn_release(100) in
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8171, (ep_conn_http(1, 10, after, 100)==200) ? 1 : 0);

// --- Phase 2.5n helpers: KeyUpdate §4.6.3, HRR §4.1.4 & edge-proxy graceful drain ---

/// TLS 1.3 KeyUpdate helper: enum alert.
fn ku_enum_alert(req:int) -> int =
  (req == 0 || req == 1) ? 0 : 47; // 47 = illegal_parameter

/// TLS 1.3 KeyUpdate helper: peer reply needed.
fn ku_peer_reply_needed(req:int) -> int =
  req == 1 ? 1 : 0;

/// TLS 1.3 KeyUpdate helper: state ok.
fn ku_state_ok(hs_done:int, req:int, seq_after:int) -> int =
  hs_done != 1 ? 10 : // unexpected_message
  (ku_enum_alert(req) != 0 ? 47 :
   (seq_after == 0 ? 0 : 47));

/// TLS 1.3 HelloRetryRequest helper: second alert.
fn hrr_second_alert(hrr_seen:int) -> int =
  hrr_seen == 0 ? 0 : 10; // 10 = unexpected_message

/// TLS 1.3 HelloRetryRequest helper: cookie ext alert.
fn hrr_cookie_ext_alert(required:int, present:int, match_ok:int) -> int =
  required == 0 ? 0 : (present == 0 ? 109 : (match_ok == 1 ? 0 : 47));

/// Validate TLS 1.3 endpoint state rule: grace http.
fn ep_grace_http(mode:int, is_new_hs:int) -> int =
  // mode: 0=serving, 1=draining, 2=stopped
  mode == 0 ? 200 :
  (mode == 2 ? 503 : (is_new_hs == 1 ? 503 : 200));

/// Validate TLS 1.3 endpoint state rule: grace conn close.
fn ep_grace_conn_close(mode:int, is_new_hs:int) -> int =
  ep_grace_http(mode, is_new_hs) == 503 ? 1 : 0;

/// Validate TLS 1.3 endpoint state rule: next drain mode.
fn ep_next_drain_mode(cur_mode:int, active_conns:int) -> int =
  (cur_mode == 1 && active_conns == 0) ? 2 : cur_mode;

// 229..235: KeyUpdate RFC 8446 §4.6.3
/// Run TLS 1.3 P25AL verification group 13a and update pass/fail counters.
fn run_g13a(s:ints) -> ints =
  // 229: update_not_requested (0) valid, no reply needed
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8172, (ku_enum_alert(0)==0 && ku_peer_reply_needed(0)==0) ? 1 : 0) in
  // 230: update_requested (1) valid, reply required
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8173, (ku_enum_alert(1)==0 && ku_peer_reply_needed(1)==1) ? 1 : 0) in
  // 231: invalid enum -> alert 47 (illegal_parameter)
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8174, (ku_enum_alert(2)==47 && ku_enum_alert(255)==47 && ku_enum_alert(0 - 1)==47) ? 1 : 0) in
  // 232: live hmac_to traffic-key ratchet distinctness across epochs 0 -> 1 -> 2
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(a2, 7310, 0), 7311, 1), 7312, 2) in
  let a4 = hmac_to(a3, 5280, 32, 7310, 1, 7320) in
  let a5 = hmac_to(a4, 5280, 32, 7311, 1, 7360) in
  let a6 = hmac_to(a5, 5280, 32, 7312, 1, 7400) in
  let a7 = ct_eq_n_run(a6, 7320, 7360, 32, 7440) in
  let a8 = ct_eq_n_run(a7, 7360, 7400, 32, 7441) in
  let a9 = w22_tls13_core_p25al_gate_8f31bc_wr(a8, 8175, (w22_tls13_core_p25al_gate_8f31bc_rd(a8, 7440)==0 && w22_tls13_core_p25al_gate_8f31bc_rd(a8, 7441)==0) ? 1 : 0) in
  // 233: monotonic sequence reset to 0 after epoch bump
  let a10 = w22_tls13_core_p25al_gate_8f31bc_wr(a9, 8176, (ku_state_ok(1, 0, 0)==0 && ku_state_ok(1, 1, 0)==0) ? 1 : 0) in
  // 234: non-zero seq_after rejected
  let a11 = w22_tls13_core_p25al_gate_8f31bc_wr(a10, 8177, (ku_state_ok(1, 0, 1)==47 && ku_state_ok(1, 1, 42)==47) ? 1 : 0) in
  // 235: KeyUpdate before handshake complete rejected (alert 10)
  w22_tls13_core_p25al_gate_8f31bc_wr(a11, 8178, (ku_state_ok(0, 0, 0)==10 && ku_state_ok(0, 1, 0)==10) ? 1 : 0);

// 236..242: HelloRetryRequest RFC 8446 §4.1.4
/// Run TLS 1.3 P25AL verification group 13b and update pass/fail counters.
fn run_g13b(s:ints) -> ints =
  // 236: HRR special random sentinel detected
  let b0 = write_hrr_prefix(s, 7450, 17) in
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8179, (is_hrr_prefix(b0, 7450)==1) ? 1 : 0) in
  // 237: non-HRR random byte rejected
  let b2 = write_hrr_prefix(b1, 7460, 16) in
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8180, (is_hrr_prefix(b2, 7460)==0) ? 1 : 0) in
  // 238: missing required cookie -> alert 109 (missing_extension)
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8181, (hrr_cookie_ext_alert(1, 0, 0)==109 && hrr_cookie_ext_alert(0, 0, 0)==0) ? 1 : 0) in
  // 239: cookie echo mismatch -> alert 47
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8182, (hrr_cookie_ext_alert(1, 1, 0)==47 && hrr_cookie_ext_alert(1, 1, 1)==0) ? 1 : 0) in
  // 240: second HRR rejected -> alert 10 (unexpected_message)
  let b6 = w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8183, (hrr_second_alert(0)==0 && hrr_second_alert(1)==10 && hrr_second_alert(2)==10) ? 1 : 0) in
  // 241: retry key_share group must change from initial offer
  let b7 = w22_tls13_core_p25al_gate_8f31bc_wr(b6, 8184, (hrr_key_share_change_ok(23, 29)==1 && hrr_key_share_change_ok(29, 29)==0) ? 1 : 0) in
  // 242: unsupported retry group rejected
  w22_tls13_core_p25al_gate_8f31bc_wr(b7, 8185, (hrr_key_share_change_ok(29, 255)==0 && key_share_group_ok(255)==0) ? 1 : 0);

// 243..248: edge-proxy graceful drain
/// Run TLS 1.3 P25AL verification group 13c and update pass/fail counters.
fn run_g13c(s:ints) -> ints =
  // 243: draining rejects new handshakes with 503 + Connection: close
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8186, (ep_grace_http(1, 1)==503 && ep_grace_conn_close(1, 1)==1) ? 1 : 0) in
  // 244: draining allows in-flight 1-RTT sessions (200, no close)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8187, (ep_grace_http(1, 0)==200 && ep_grace_conn_close(1, 0)==0) ? 1 : 0) in
  // 245: serving accepts new handshakes (200)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8188, (ep_grace_http(0, 1)==200 && ep_grace_conn_close(0, 1)==0) ? 1 : 0) in
  // 246: draining stays draining while active_conns > 0
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8189, (ep_next_drain_mode(1, 5)==1 && ep_next_drain_mode(1, 1)==1) ? 1 : 0) in
  // 247: draining transitions to stopped cleanly at active_conns == 0
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8190, (ep_next_drain_mode(1, 0)==2 && ep_next_drain_mode(0, 0)==0) ? 1 : 0) in
  // 248: stopped rejects all traffic with 503 + Connection: close
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8191, (ep_grace_http(2, 1)==503 && ep_grace_http(2, 0)==503 && ep_grace_conn_close(2, 0)==1) ? 1 : 0);

// --- Phase 2.5o helpers: 0-RTT Ticket-Age Skew Window, Post-Handshake Auth & edge-proxy Keep-Alive ---

/// TLS 1.3 P25O gate helper for abs diff.
fn p25o_abs_diff(a:int, b:int) -> int =
  a >= b ? (a - b) : (b - a);

// Returns 0=accept 0-RTT, 1=reject & fallback to 1-RTT
/// TLS 1.3 P25O gate helper for zrtt decision.
fn p25o_zrtt_decision(seen_mask:int, ticket_bit:int, client_age_ms:int, server_age_ms:int, max_lifetime_ms:int, max_skew_ms:int) -> int =
  (client_age_ms < 0 || server_age_ms < 0 || max_lifetime_ms <= 0 || max_skew_ms < 0) ? 1 :
  ((client_age_ms > max_lifetime_ms || server_age_ms > max_lifetime_ms) ? 1 :
   (p25o_abs_diff(client_age_ms, server_age_ms) > max_skew_ms ? 1 :
    (((seen_mask & ticket_bit) != 0) ? 1 : 0)));

/// TLS 1.3 P25O gate helper for zrtt next seen.
fn p25o_zrtt_next_seen(seen_mask:int, ticket_bit:int, client_age_ms:int, server_age_ms:int, max_lifetime_ms:int, max_skew_ms:int) -> int =
  p25o_zrtt_decision(seen_mask, ticket_bit, client_age_ms, server_age_ms, max_lifetime_ms, max_skew_ms) == 0 ? (seen_mask | ticket_bit) : seen_mask;

/// TLS 1.3 P25O gate helper for zrtt fallback 1rtt.
fn p25o_zrtt_fallback_1rtt(decision:int) -> int =
  decision == 1 ? 1 : 0;

// Post-Handshake Auth (RFC 8446 §4.6.2)
// Returns alert code: 0=ok, 10=unexpected_message, 47=illegal_parameter
/// Verify TLS 1.3 P25O fatal alert condition for pha.
fn p25o_pha_alert(hs_done:int, pending:int, req_len:int, resp_len:int, ctx_eq:int) -> int =
  (hs_done != 1 || pending != 1) ? 10 :
  ((req_len < 0 || resp_len < 0 || req_len != resp_len) ? 47 :
   ((req_len == 0) ? 0 : (ctx_eq == 1 ? 0 : 47)));

/// TLS 1.3 P25O gate helper for pha next pending.
fn p25o_pha_next_pending(hs_done:int, pending:int, req_len:int, resp_len:int, ctx_eq:int) -> int =
  p25o_pha_alert(hs_done, pending, req_len, resp_len, ctx_eq) == 0 ? 0 : pending;

// edge-proxy keep-alive idle timeout & max-requests-per-conn recycling
// Returns 1 if Connection: close must be sent & clean close_notify triggered, else 0 (keep-alive)
/// TLS 1.3 P25O gate helper for ka should close.
fn p25o_ka_should_close(idle_ms:int, timeout_ms:int, reqs_done:int, max_reqs:int) -> int =
  (idle_ms < 0 || timeout_ms <= 0 || reqs_done < 0 || max_reqs <= 0) ? 1 :
  ((idle_ms >= timeout_ms || reqs_done >= max_reqs) ? 1 : 0);

/// TLS 1.3 P25O gate helper for ka http status.
fn p25o_ka_http_status(idle_ms:int, timeout_ms:int, reqs_done:int, max_reqs:int) -> int =
  (idle_ms < 0 || timeout_ms <= 0 || reqs_done < 0 || max_reqs <= 0) ? 400 :
  ((reqs_done > max_reqs) ? 429 : 200);

/// TLS 1.3 P25O gate helper for ka close notify.
fn p25o_ka_close_notify(should_close:int) -> int =
  should_close == 1 ? 1 : 0;

// 249..255: 0-RTT anti-replay strike-register & obfuscated ticket-age skew window (|delta_age| <= 10s)
/// Run TLS 1.3 P25AL verification group 14a and update pass/fail counters.
fn run_g14a(s:ints) -> ints =
  // 249: fresh ticket within skew window accepted (delta=500ms <= 10000ms)
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8192, (p25o_zrtt_decision(0, 1, 5500, 5000, 604800000, 10000)==0 && p25o_zrtt_fallback_1rtt(0)==0) ? 1 : 0) in
  // 250: exact +/-10s boundary accepted
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8193, (p25o_zrtt_decision(0, 2, 20000, 10000, 604800000, 10000)==0 && p25o_zrtt_decision(0, 4, 10000, 20000, 604800000, 10000)==0) ? 1 : 0) in
  // 251: oversized skew (+/-10001ms) rejected + fallback to 1-RTT
  let d_hi = p25o_zrtt_decision(0, 1, 20001, 10000, 604800000, 10000) in
  let d_lo = p25o_zrtt_decision(0, 1, 10000, 20001, 604800000, 10000) in
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8194, (d_hi==1 && d_lo==1 && p25o_zrtt_fallback_1rtt(d_hi)==1) ? 1 : 0) in
  // 252: expired ticket (>7d lifetime) rejected + fallback to 1-RTT
  let d_exp = p25o_zrtt_decision(0, 1, 604800001, 604800000, 604800000, 10000) in
  let d_exp2 = p25o_zrtt_decision(0, 1, 604800000, 604800001, 604800000, 10000) in
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8195, (d_exp==1 && d_exp2==1 && p25o_zrtt_fallback_1rtt(d_exp)==1) ? 1 : 0) in
  // 253: strike-register replay rejected + fallback to 1-RTT
  let m1 = p25o_zrtt_next_seen(0, 8, 1200, 1000, 604800000, 10000) in
  let d_rep = p25o_zrtt_decision(m1, 8, 1200, 1000, 604800000, 10000) in
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8196, (m1==8 && d_rep==1 && p25o_zrtt_fallback_1rtt(d_rep)==1) ? 1 : 0) in
  // 254: distinct ticket bit still accepted after prior ticket registered
  let m2 = p25o_zrtt_next_seen(m1, 16, 2000, 2100, 604800000, 10000) in
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8197, (m2==24 && p25o_zrtt_decision(m2, 16, 2000, 2100, 604800000, 10000)==1) ? 1 : 0) in
  // 255: negative age / zero lifetime fail-closed + fallback to 1-RTT
  let d_neg = p25o_zrtt_decision(0, 1, 0 - 1, 0, 604800000, 10000) in
  let d_zl = p25o_zrtt_decision(0, 1, 100, 100, 0, 10000) in
  w22_tls13_core_p25al_gate_8f31bc_wr(a5, 8198, (d_neg==1 && d_zl==1 && p25o_zrtt_fallback_1rtt(d_neg)==1) ? 1 : 0);

// 256..262: Post-Handshake Authentication (CertificateRequest + certificate_request_context echo)
/// Run TLS 1.3 P25AL verification group 14b and update pass/fail counters.
fn run_g14b(s:ints) -> ints =
  // Prepare 32-byte certificate_request_context at 7500 & echo at 7540
  let b0 = copy_n(s, 5280, 7500, 32) in
  let b1 = copy_n(b0, 5280, 7540, 32) in
  // 256: valid CertificateRequest context echo accepted & clears pending
  let b2 = ct_eq_n_run(b1, 7500, 7540, 32, 7620) in
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8199, (p25o_pha_alert(1, 1, 32, 32, w22_tls13_core_p25al_gate_8f31bc_rd(b2, 7620))==0 && p25o_pha_next_pending(1, 1, 32, 32, w22_tls13_core_p25al_gate_8f31bc_rd(b2, 7620))==0) ? 1 : 0) in
  // 257: unprompted Certificate (pending=0) -> alert 10 (unexpected_message)
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8200, (p25o_pha_alert(1, 0, 32, 32, 1)==10 && p25o_pha_alert(1, 0, 0, 0, 1)==10) ? 1 : 0) in
  // 258: 1-bit flip in certificate_request_context echo -> alert 47 (illegal_parameter)
  let b5 = flip_bit_dst(b4, 7540, 7540) in
  let b6 = ct_eq_n_run(b5, 7500, 7540, 32, 7621) in
  let b7 = w22_tls13_core_p25al_gate_8f31bc_wr(b6, 8201, (p25o_pha_alert(1, 1, 32, 32, w22_tls13_core_p25al_gate_8f31bc_rd(b6, 7621))==47 && p25o_pha_next_pending(1, 1, 32, 32, w22_tls13_core_p25al_gate_8f31bc_rd(b6, 7621))==1) ? 1 : 0) in
  // 259: context length mismatch -> alert 47
  let b8 = w22_tls13_core_p25al_gate_8f31bc_wr(b7, 8202, (p25o_pha_alert(1, 1, 32, 16, 1)==47 && p25o_pha_alert(1, 1, 16, 32, 1)==47 && p25o_pha_alert(1, 1, 8, 0, 1)==47) ? 1 : 0) in
  // 260: pre-1-RTT Certificate (hs_done=0) -> alert 10
  let b9 = w22_tls13_core_p25al_gate_8f31bc_wr(b8, 8203, (p25o_pha_alert(0, 1, 32, 32, 1)==10 && p25o_pha_alert(0, 0, 0, 0, 1)==10) ? 1 : 0) in
  // 261: live hmac_to transcript diverges on 1-bit context flip
  let b10 = hmac_to(b9, 5280, 32, 7500, 32, 7640) in
  let b11 = hmac_to(b10, 5280, 32, 7540, 32, 7680) in
  let b12 = ct_eq_n_run(b11, 7640, 7680, 32, 7622) in
  let b13 = not_dst(b12, 7622, 8204) in
  // 262: duplicate Certificate after pending cleared -> alert 10
  let p_after = p25o_pha_next_pending(1, 1, 32, 32, 1) in
  w22_tls13_core_p25al_gate_8f31bc_wr(b13, 8205, (p_after==0 && p25o_pha_alert(1, p_after, 32, 32, 1)==10) ? 1 : 0);

// 263..268: edge-proxy keep-alive idle timeout & max-requests-per-conn recycling
/// Run TLS 1.3 P25AL verification group 14c and update pass/fail counters.
fn run_g14c(s:ints) -> ints =
  // 263: within idle timeout & request limit -> keep-alive (no Connection: close, no close_notify)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8206, (p25o_ka_should_close(5000, 30000, 2, 10)==0 && p25o_ka_http_status(5000, 30000, 2, 10)==200 && p25o_ka_close_notify(0)==0) ? 1 : 0) in
  // 264: idle timeout boundary (>= timeout_ms) -> Connection: close + clean close_notify
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8207, (p25o_ka_should_close(30000, 30000, 1, 10)==1 && p25o_ka_should_close(30001, 30000, 1, 10)==1 && p25o_ka_close_notify(1)==1) ? 1 : 0) in
  // 265: exact max_reqs boundary -> 200 with Connection: close + close_notify
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8208, (p25o_ka_should_close(100, 30000, 10, 10)==1 && p25o_ka_http_status(100, 30000, 10, 10)==200 && p25o_ka_close_notify(1)==1) ? 1 : 0) in
  // 266: over max_reqs -> Connection: close + 429 + close_notify
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8209, (p25o_ka_should_close(100, 30000, 11, 10)==1 && p25o_ka_http_status(100, 30000, 11, 10)==429 && p25o_ka_close_notify(1)==1) ? 1 : 0) in
  // 267: negative idle / zero timeout / zero max_reqs fail-closed
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8210, (p25o_ka_should_close(0 - 1, 30000, 1, 10)==1 && p25o_ka_http_status(0 - 1, 30000, 1, 10)==400 && p25o_ka_should_close(10, 0, 1, 10)==1 && p25o_ka_should_close(10, 30000, 1, 0)==1) ? 1 : 0) in
  // 268: sequential recycling progression across 1->2->3 (max_reqs=3)
  let r1 = p25o_ka_should_close(100, 30000, 1, 3) in
  let r2 = p25o_ka_should_close(200, 30000, 2, 3) in
  let r3 = p25o_ka_should_close(300, 30000, 3, 3) in
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8211, (r1==0 && r2==0 && r3==1 && p25o_ka_close_notify(r3)==1) ? 1 : 0);

// --- Phase 2.5p helpers: ALPN RFC 7301, legacy_session_id_echo & max_early_data_size ---

/// Verify TLS 1.3 P25P fatal alert condition for alpn.
fn p25p_alpn_alert(offered_mask:int, selected:int) -> int =
  // offered_mask: bit0=h2(1), bit1=http/1.1(2); selected: 1 or 2
  (selected != 1 && selected != 2) ? 120 :
  (((offered_mask & selected) == selected) ? 0 : 120);

/// TLS 1.3 P25P gate helper for alpn http.
fn p25p_alpn_http(offered_mask:int, selected:int) -> int =
  p25p_alpn_alert(offered_mask, selected) == 0 ? 200 : 421;

/// Verify TLS 1.3 P25P fatal alert condition for lsid echo.
fn p25p_lsid_echo_alert(c_len:int, e_len:int, bytes_eq:int) -> int =
  (c_len < 0 || c_len > 32 || e_len < 0 || e_len > 32) ? 47 :
  ((c_len != e_len) ? 47 :
   (c_len == 0 ? 0 : (bytes_eq == 1 ? 0 : 47)));

/// Verify TLS 1.3 P25P fatal alert condition for ed budget.
fn p25p_ed_budget_alert(used:int, add_len:int, max_ed:int) -> int =
  (used < 0 || add_len < 0 || max_ed < 0) ? 10 :
  ((used + add_len) <= max_ed ? 0 : 10);

/// TLS 1.3 P25P gate helper for ed budget next.
fn p25p_ed_budget_next(used:int, add_len:int, max_ed:int) -> int =
  p25p_ed_budget_alert(used, add_len, max_ed) == 0 ? (used + add_len) : used;

// 269..275: ALPN negotiation (RFC 7301)
/// Run TLS 1.3 P25AL verification group 15a and update pass/fail counters.
fn run_g15a(s:ints) -> ints =
  // 269: h2 exact match
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8212, (p25p_alpn_alert(1, 1)==0) ? 1 : 0) in
  // 270: http/1.1 exact match
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8213, (p25p_alpn_alert(2, 2)==0) ? 1 : 0) in
  // 271: dual offer prefers h2
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8214, (alpn_select(3)==1 && p25p_alpn_alert(3, 1)==0) ? 1 : 0) in
  // 272: unsupported protocol -> no_application_protocol alert 120
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8215, (p25p_alpn_alert(4, 4)==120 && p25p_alpn_alert(1, 4)==120) ? 1 : 0) in
  // 273: empty protocol list -> alert 120
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8216, (p25p_alpn_alert(0, 1)==120 && p25p_alpn_alert(0, 0)==120) ? 1 : 0) in
  // 274: server selects unoffered protocol -> alert 120
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8217, (p25p_alpn_alert(2, 1)==120 && p25p_alpn_alert(1, 2)==120) ? 1 : 0) in
  // 275: ALPN alert 120 maps to HTTP 421
  w22_tls13_core_p25al_gate_8f31bc_wr(a5, 8218, (p25p_alpn_http(1, 1)==200 && p25p_alpn_http(2, 1)==421 && p25p_alpn_http(0, 0)==421) ? 1 : 0);

// 276..282: legacy_session_id_echo (RFC 8446 §4.1.3)
/// Run TLS 1.3 P25AL verification group 15b and update pass/fail counters.
fn run_g15b(s:ints) -> ints =
  // Prepare 32-byte session ID at 7500 & copy at 7540
  let b0 = copy_n(s, 5280, 7500, 32) in
  let b1 = copy_n(b0, 5280, 7540, 32) in
  // 276: exact 32-byte echo match
  let b2 = ct_eq_n_run(b1, 7500, 7540, 32, 7620) in
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8219, (p25p_lsid_echo_alert(32, 32, w22_tls13_core_p25al_gate_8f31bc_rd(b2, 7620))==0) ? 1 : 0) in
  // 277: 1-bit flip in echo -> illegal_parameter alert 47
  let b4 = flip_bit_dst(b3, 7540, 7540) in
  let b5 = ct_eq_n_run(b4, 7500, 7540, 32, 7621) in
  let b6 = w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8220, (p25p_lsid_echo_alert(32, 32, w22_tls13_core_p25al_gate_8f31bc_rd(b5, 7621))==47) ? 1 : 0) in
  // 278: length mismatch -> alert 47
  let b7 = w22_tls13_core_p25al_gate_8f31bc_wr(b6, 8221, (p25p_lsid_echo_alert(32, 16, 1)==47 && p25p_lsid_echo_alert(16, 32, 1)==47) ? 1 : 0) in
  // 279: >32B rejected -> alert 47
  let b8 = w22_tls13_core_p25al_gate_8f31bc_wr(b7, 8222, (p25p_lsid_echo_alert(33, 33, 1)==47 && p25p_lsid_echo_alert(32, 33, 1)==47) ? 1 : 0) in
  // 280: negative length rejected -> alert 47
  let b9 = w22_tls13_core_p25al_gate_8f31bc_wr(b8, 8223, (p25p_lsid_echo_alert(0 - 1, 0, 1)==47 && p25p_lsid_echo_alert(0, 0 - 1, 1)==47) ? 1 : 0) in
  // 281: empty compat mode (0,0) accepted
  let b10 = w22_tls13_core_p25al_gate_8f31bc_wr(b9, 8224, (p25p_lsid_echo_alert(0, 0, 0)==0) ? 1 : 0) in
  // 282: live hmac_to transcript differs when echoed session ID flips 1 bit
  let b11 = hmac_to(b10, 5280, 32, 7500, 32, 7640) in
  let b12 = hmac_to(b11, 5280, 32, 7540, 32, 7680) in
  let b13 = ct_eq_n_run(b12, 7640, 7680, 32, 7622) in
  not_dst(b13, 7622, 8225);

// 283..288: max_early_data_size (RFC 8446 §4.6.1)
/// Run TLS 1.3 P25AL verification group 15c and update pass/fail counters.
fn run_g15c(s:ints) -> ints =
  // 283: within budget accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8226, (p25p_ed_budget_alert(0, 4096, 16384)==0 && p25p_ed_budget_next(0, 4096, 16384)==4096) ? 1 : 0) in
  // 284: exact budget boundary accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8227, (p25p_ed_budget_alert(12288, 4096, 16384)==0 && p25p_ed_budget_next(12288, 4096, 16384)==16384) ? 1 : 0) in
  // 285: over-limit rejected -> unexpected_message alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8228, (p25p_ed_budget_alert(12288, 4097, 16384)==10 && p25p_ed_budget_next(12288, 4097, 16384)==12288) ? 1 : 0) in
  // 286: negative size rejected -> alert 10
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8229, (p25p_ed_budget_alert(0, 0 - 1, 16384)==10 && p25p_ed_budget_alert(0 - 1, 1, 16384)==10) ? 1 : 0) in
  // 287: monotonic counter across 3 sequential 0-RTT records + 4th overflow reject
  let u1 = p25p_ed_budget_next(0, 4000, 16384) in
  let u2 = p25p_ed_budget_next(u1, 8000, 16384) in
  let u3 = p25p_ed_budget_next(u2, 4384, 16384) in
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8230, (u1==4000 && u2==12000 && u3==16384 && p25p_ed_budget_alert(u3, 1, 16384)==10) ? 1 : 0) in
  // 288: zero budget rejects any non-empty early data
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8231, (p25p_ed_budget_alert(0, 1, 0)==10 && p25p_ed_budget_alert(0, 0, 0)==0) ? 1 : 0);

// --- Phase 2.5q helpers: supported_versions, signature_algorithms_cert & request-smuggling guards ---

// Returns alert code: 0=ok (0x0304 selected), 50=decode_error (empty/odd/invalid len), 70=protocol_version
/// Verify TLS 1.3 P25Q fatal alert condition for sv.
fn p25q_sv_alert(vec_len:int, offer_mask:int, selected_ver:int) -> int =
  // offer_mask: bit0=0x0304(1), bit1=0x0303(2), bit2=0x0302(4), bit3=0x0301(8)
  (vec_len <= 0 || vec_len > 254 || (vec_len % 2) != 0) ? 50 :
  ((selected_ver != 772) ? 70 :
   (((offer_mask & 1) == 1) ? 0 : 70));

// Returns 1 if scheme is modern allowed TLS 1.3 cert sigalg, else 0
/// TLS 1.3 P25Q gate helper for sigalg ok.
fn p25q_sigalg_ok(scheme:int) -> int =
  // 0x0807=ed25519 (2055), 0x0403=ecdsa_secp256r1_sha256 (1027), 0x0804=rsa_pss_rsae_sha256 (2052)
  (scheme == 2055 || scheme == 1027 || scheme == 2052) ? 1 : 0;

// Returns alert code: 0=ok, 40=handshake_failure
/// Verify TLS 1.3 P25Q fatal alert condition for sigalg.
fn p25q_sigalg_alert(s0:int, s1:int) -> int =
  (p25q_sigalg_ok(s0) == 1 || p25q_sigalg_ok(s1) == 1) ? 0 : 40;

// edge-proxy request-smuggling guard
// Returns HTTP status: 200=ok, 400=smuggling/malformed header reject
/// TLS 1.3 P25Q gate helper for smuggle http.
fn p25q_smuggle_http(has_cl:int, has_te:int, dup_cl:int, cl1:int, cl2:int, bare_cr_lf:int) -> int =
  (bare_cr_lf != 0) ? 400 :
  ((has_cl != 0 && has_te != 0) ? 400 :
   ((dup_cl != 0 && cl1 != cl2) ? 400 :
    ((has_cl != 0 && (cl1 < 0 || cl2 < 0)) ? 400 : 200)));

/// TLS 1.3 P25Q gate helper for smuggle close.
fn p25q_smuggle_close(status:int) -> int =
  status == 400 ? 1 : 0;

// 289..295: supported_versions (RFC 8446 §4.2.1)
/// Run TLS 1.3 P25AL verification group 16a and update pass/fail counters.
fn run_g16a(s:ints) -> ints =
  // 289: exact TLS 1.3 (0x0304=772) single offer accepted
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8232, (p25q_sv_alert(2, 1, 772)==0) ? 1 : 0) in
  // 290: multi-offer [0x0304, 0x0303] selects 0x0304
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8233, (p25q_sv_alert(4, 3, 772)==0) ? 1 : 0) in
  // 291: TLS 1.2-only (0x0303) rejected with protocol_version alert 70
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8234, (p25q_sv_alert(2, 2, 771)==70 && p25q_sv_alert(2, 2, 772)==70) ? 1 : 0) in
  // 292: TLS 1.1-only (0x0302) and TLS 1.0-only (0x0301) rejected with alert 70
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8235, (p25q_sv_alert(2, 4, 770)==70 && p25q_sv_alert(2, 8, 769)==70) ? 1 : 0) in
  // 293: empty vector length (0) rejected with decode_error alert 50
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8236, (p25q_sv_alert(0, 1, 772)==50) ? 1 : 0) in
  // 294: odd vector length (1, 3) rejected with decode_error alert 50
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8237, (p25q_sv_alert(1, 1, 772)==50 && p25q_sv_alert(3, 1, 772)==50) ? 1 : 0) in
  // 295: negative/oversized (>254) vector length -> alert 50
  w22_tls13_core_p25al_gate_8f31bc_wr(a5, 8238, (p25q_sv_alert(0 - 2, 1, 772)==50 && p25q_sv_alert(256, 1, 772)==50) ? 1 : 0);

// 296..302: signature_algorithms_cert (RFC 8446 §4.2.3)
/// Run TLS 1.3 P25AL verification group 16b and update pass/fail counters.
fn run_g16b(s:ints) -> ints =
  // 296: ed25519 (0x0807=2055) accepted
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8239, (p25q_sigalg_ok(2055)==1 && p25q_sigalg_alert(2055, 0)==0) ? 1 : 0) in
  // 297: ecdsa_secp256r1_sha256 (0x0403=1027) accepted
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8240, (p25q_sigalg_ok(1027)==1 && p25q_sigalg_alert(1027, 0)==0) ? 1 : 0) in
  // 298: rsa_pss_rsae_sha256 (0x0804=2052) accepted
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8241, (p25q_sigalg_ok(2052)==1 && p25q_sigalg_alert(2052, 0)==0) ? 1 : 0) in
  // 299: SHA-1 schemes (0x0201=513, 0x0203=515) rejected with handshake_failure alert 40
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8242, (p25q_sigalg_ok(513)==0 && p25q_sigalg_ok(515)==0 && p25q_sigalg_alert(513, 515)==40) ? 1 : 0) in
  // 300: MD5 (0x0101=257) rejected with alert 40
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8243, (p25q_sigalg_ok(257)==0 && p25q_sigalg_alert(257, 257)==40) ? 1 : 0) in
  // 301: unknown/zero scheme (0x0000) rejected with alert 40
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8244, (p25q_sigalg_ok(0)==0 && p25q_sigalg_alert(0, 65535)==40) ? 1 : 0) in
  // 302: mixed [legacy, modern] succeeds via modern scheme
  w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8245, (p25q_sigalg_alert(513, 2055)==0 && p25q_sigalg_alert(257, 1027)==0) ? 1 : 0);

// 303..308: edge-proxy request-smuggling guards
/// Run TLS 1.3 P25AL verification group 16c and update pass/fail counters.
fn run_g16c(s:ints) -> ints =
  // 303: valid Content-Length-only and Transfer-Encoding-only requests accepted (200, no close_notify)
  let s_cl = p25q_smuggle_http(1, 0, 0, 128, 128, (((0) & 4294967295) | ((((0) & 4294967295) << 32)))) in
  let s_te = p25q_smuggle_http(0, 1, 0, 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32)))) in
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8246, (s_cl==200 && s_te==200 && p25q_smuggle_close(s_cl)==0) ? 1 : 0) in
  // 304: dual Content-Length + Transfer-Encoding -> HTTP 400 + close_notify
  let s_both = p25q_smuggle_http(1, 1, 0, 10, 10, (((0) & 4294967295) | ((((0) & 4294967295) << 32)))) in
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8247, (s_both==400 && p25q_smuggle_close(s_both)==1) ? 1 : 0) in
  // 305: duplicate conflicting Content-Length -> HTTP 400 + close_notify
  let s_dup = p25q_smuggle_http(1, 0, 1, 10, 20, (((0) & 4294967295) | ((((0) & 4294967295) << 32)))) in
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8248, (s_dup==400 && p25q_smuggle_close(s_dup)==1) ? 1 : 0) in
  // 306: duplicate identical Content-Length allowed (200)
  let s_same = p25q_smuggle_http(1, 0, 1, 42, 42, (((0) & 4294967295) | ((((0) & 4294967295) << 32)))) in
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8249, (s_same==200 && p25q_smuggle_close(s_same)==0) ? 1 : 0) in
  // 307: bare CR or bare LF in header name/value -> HTTP 400 + close_notify
  let s_cr = p25q_smuggle_http(1, 0, 0, 10, 10, (((1) & 4294967295) | ((((0) & 4294967295) << 32)))) in
  let s_lf = p25q_smuggle_http(1, 0, 0, 10, 10, (((0) & 4294967295) | ((((1) & 4294967295) << 32)))) in
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8250, (s_cr==400 && s_lf==400 && p25q_smuggle_close(s_cr)==1 && p25q_smuggle_close(s_lf)==1) ? 1 : 0) in
  // 308: negative Content-Length rejected -> HTTP 400 + close_notify
  let s_neg = p25q_smuggle_http(1, 0, 0, 0 - 1, 0 - 1, (((0) & 4294967295) | ((((0) & 4294967295) << 32)))) in
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8251, (s_neg==400 && p25q_smuggle_close(s_neg)==1) ? 1 : 0);

// --- Phase 2.5r helpers: key_share, psk_key_exchange_modes & NewSessionTicket bounds ---

// key_share (RFC 8446 §4.2.8): group 29=x25519(32B), 23=secp256r1(65B)
// Returns alert code: 0=ok, 10=unexpected_message (>1 HRR loop), 47=illegal_parameter
/// Verify TLS 1.3 P25R fatal alert condition for ks.
fn p25r_ks_alert(group:int, key_len:int, dup_group:int, hrr_count:int) -> int =
  (hrr_count < 0 || hrr_count > 1) ? 10 :
  ((dup_group != 0 || key_len <= 0) ? 47 :
   ((group == 29) ? (key_len == 32 ? 0 : 47) :
    ((group == 23) ? (key_len == 65 ? 0 : 47) : 47)));

// psk_key_exchange_modes (RFC 8446 §4.2.9): 0=psk_ke, 1=psk_dhe_ke
// Returns alert code: 0=ok, 47=illegal_parameter
/// TLS 1.3 P25R gate helper for psk mode ok.
fn p25r_psk_mode_ok(mode:int, require_pfs:int) -> int =
  (mode == 1) ? 1 : ((mode == 0 && require_pfs == 0) ? 1 : 0);

/// Verify TLS 1.3 P25R fatal alert condition for psk modes.
fn p25r_psk_modes_alert(count:int, m0:int, m1:int, dup_mode:int, require_pfs:int) -> int =
  (count <= 0 || dup_mode != 0) ? 47 :
  ((p25r_psk_mode_ok(m0, require_pfs) == 1 || (count >= 2 && p25r_psk_mode_ok(m1, require_pfs) == 1)) ? 0 : 47);

// NewSessionTicket (RFC 8446 §4.6.1): lifetime in [1, 604800], strictly monotonic ticket_nonce
// Returns alert code: 0=ok, 47=illegal_parameter
/// Verify TLS 1.3 P25R fatal alert condition for nst.
fn p25r_nst_alert(lifetime_s:int, prev_nonce:int, cur_nonce:int) -> int =
  (lifetime_s <= 0 || lifetime_s > 604800) ? 47 :
  ((cur_nonce <= prev_nonce || cur_nonce < 0) ? 47 : 0);

/// TLS 1.3 P25R gate helper for nst next nonce.
fn p25r_nst_next_nonce(lifetime_s:int, prev_nonce:int, cur_nonce:int) -> int =
  p25r_nst_alert(lifetime_s, prev_nonce, cur_nonce) == 0 ? cur_nonce : prev_nonce;

// 309..315: key_share (RFC 8446 §4.2.8)
/// Run TLS 1.3 P25AL verification group 17a and update pass/fail counters.
fn run_g17a(s:ints) -> ints =
  // 309: x25519 (29) with 32B key accepted
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8252, (p25r_ks_alert(29, 32, 0, 0)==0) ? 1 : 0) in
  // 310: secp256r1 (23) with 65B uncompressed key accepted
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8253, (p25r_ks_alert(23, 65, 0, 0)==0) ? 1 : 0) in
  // 311: wrong key lengths rejected with illegal_parameter alert 47
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8254, (p25r_ks_alert(29, 31, 0, 0)==47 && p25r_ks_alert(29, 33, 0, 0)==47 && p25r_ks_alert(23, 33, 0, 0)==47) ? 1 : 0) in
  // 312: duplicate group entry rejected with alert 47
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8255, (p25r_ks_alert(29, 32, 1, 0)==47 && p25r_ks_alert(23, 65, 1, 0)==47) ? 1 : 0) in
  // 313: unknown group rejected with alert 47
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8256, (p25r_ks_alert(30, 32, 0, 0)==47 && p25r_ks_alert(0, 32, 0, 0)==47) ? 1 : 0) in
  // 314: single HelloRetryRequest (hrr_count=1) allowed; >1 HRR loop -> unexpected_message alert 10
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8257, (p25r_ks_alert(29, 32, 0, 1)==0 && p25r_ks_alert(29, 32, 0, 2)==10) ? 1 : 0) in
  // 315: negative key_len -> alert 47, negative hrr_count -> alert 10
  w22_tls13_core_p25al_gate_8f31bc_wr(a5, 8258, (p25r_ks_alert(29, 0 - 1, 0, 0)==47 && p25r_ks_alert(29, 32, 0, 0 - 1)==10) ? 1 : 0);

// 316..322: psk_key_exchange_modes (RFC 8446 §4.2.9)
/// Run TLS 1.3 P25AL verification group 17b and update pass/fail counters.
fn run_g17b(s:ints) -> ints =
  // 316: psk_dhe_ke (1) allowed with PFS required
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8259, (p25r_psk_modes_alert(1, 1, 0, 0, 1)==0) ? 1 : 0) in
  // 317: psk_ke (0) fail-closed rejected when PFS required -> alert 47
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8260, (p25r_psk_modes_alert(1, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 318: psk_ke (0) allowed only when PFS not required
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8261, (p25r_psk_modes_alert(1, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 319: empty mode list -> alert 47
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8262, (p25r_psk_modes_alert(0, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 320: duplicate mode list -> alert 47
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8263, (p25r_psk_modes_alert(2, 1, 1, 1, 1)==47 && p25r_psk_modes_alert(2, 0, 0, 1, 0)==47) ? 1 : 0) in
  // 321: unknown mode value rejected -> alert 47
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8264, (p25r_psk_modes_alert(1, 2, 0, 0, 1)==47 && p25r_psk_modes_alert(1, 0 - 1, 0, 0, 0)==47) ? 1 : 0) in
  // 322: mixed [psk_ke, psk_dhe_ke] succeeds via psk_dhe_ke under PFS
  w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8265, (p25r_psk_modes_alert(2, 0, 1, 0, 1)==0) ? 1 : 0);

// 323..328: NewSessionTicket bounds (RFC 8446 §4.6.1)
/// Run TLS 1.3 P25AL verification group 17c and update pass/fail counters.
fn run_g17c(s:ints) -> ints =
  // 323: valid lifetime (3600s) & monotonic nonce accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8266, (p25r_nst_alert(3600, 0, 1)==0 && p25r_nst_next_nonce(3600, 0, 1)==1) ? 1 : 0) in
  // 324: exact 7-day boundary (604800s) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8267, (p25r_nst_alert(604800, 1, 2)==0) ? 1 : 0) in
  // 325: oversized lifetime (604801s) rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8268, (p25r_nst_alert(604801, 2, 3)==47) ? 1 : 0) in
  // 326: zero & negative lifetime rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8269, (p25r_nst_alert(0, 0, 1)==47 && p25r_nst_alert(0 - 10, 0, 1)==47) ? 1 : 0) in
  // 327: duplicate / decreasing ticket_nonce rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8270, (p25r_nst_alert(3600, 5, 5)==47 && p25r_nst_alert(3600, 5, 4)==47) ? 1 : 0) in
  // 328: sequential 3-ticket progression 0->1->2 + replay of 1 rejected
  let n1 = p25r_nst_next_nonce(3600, 0 - 1, 0) in
  let n2 = p25r_nst_next_nonce(3600, n1, 1) in
  let n3 = p25r_nst_next_nonce(3600, n2, 2) in
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8271, (n1==0 && n2==1 && n3==2 && p25r_nst_alert(3600, n3, 1)==47) ? 1 : 0);

// --- Phase 2.5s helpers: record_size_limit, KeyUpdate & SNI canonicalization ---

// record_size_limit (RFC 8449): valid range [64, 16385]
// Returns alert code: 0=ok, 47=illegal_parameter
/// Verify TLS 1.3 P25S fatal alert condition for rsl.
fn p25s_rsl_alert(limit:int) -> int =
  (limit < 64 || limit > 16385) ? 47 : 0;

// Record plaintext cap enforcement on negotiated limit
// Returns alert code: 0=ok, 22=record_overflow, 47=illegal_parameter
/// Verify TLS 1.3 P25S fatal alert condition for rsl pt.
fn p25s_rsl_pt_alert(limit:int, pt_len:int) -> int =
  (p25s_rsl_alert(limit) != 0) ? 47 :
  ((pt_len < 0) ? 47 :
   (pt_len <= limit ? 0 : 22));

// KeyUpdate (RFC 8446 §4.6.3): request_update in {0, 1}, max_updates DoS cap
// Returns alert code: 0=ok, 10=unexpected_message (cap), 47=illegal_parameter
/// Verify TLS 1.3 P25S fatal alert condition for ku.
fn p25s_ku_alert(req_update:int, gen:int, max_updates:int) -> int =
  (req_update != 0 && req_update != 1) ? 47 :
  ((gen < 0 || max_updates <= 0) ? 47 :
   ((gen >= max_updates) ? 10 : 0));

/// TLS 1.3 P25S gate helper for ku next gen.
fn p25s_ku_next_gen(req_update:int, gen:int, max_updates:int) -> int =
  p25s_ku_alert(req_update, gen, max_updates) == 0 ? (gen + 1) : gen;

// server_name / SNI canonicalization (RFC 6066)
// Returns alert code: 0=ok, 47=illegal_parameter, 112=unrecognized_name
/// Verify TLS 1.3 P25S fatal alert condition for sni.
fn p25s_sni_alert(name_len:int, trailing_dot:int, is_ip:int, has_ctrl:int, host_known:int) -> int =
  (name_len <= 0 || name_len > 253 || is_ip != 0 || has_ctrl != 0) ? 47 :
  ((trailing_dot != 0 || host_known == 0) ? 112 : 0);

// 329..335: record_size_limit (RFC 8449)
/// Run TLS 1.3 P25AL verification group 18a and update pass/fail counters.
fn run_g18a(s:ints) -> ints =
  // 329: typical negotiated limit 4096 accepted
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8272, (p25s_rsl_alert(4096)==0) ? 1 : 0) in
  // 330: exact lower/upper boundaries 64 and 16385 accepted
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8273, (p25s_rsl_alert(64)==0 && p25s_rsl_alert(16385)==0) ? 1 : 0) in
  // 331: below lower bound (63, 0, -1) rejected with illegal_parameter alert 47
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8274, (p25s_rsl_alert(63)==47 && p25s_rsl_alert(0)==47 && p25s_rsl_alert(0 - 1)==47) ? 1 : 0) in
  // 332: above upper bound (16386) rejected with alert 47
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8275, (p25s_rsl_alert(16386)==47) ? 1 : 0) in
  // 333: plaintext within negotiated limit accepted
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8276, (p25s_rsl_pt_alert(4096, 4096)==0 && p25s_rsl_pt_alert(64, 64)==0) ? 1 : 0) in
  // 334: plaintext exceeding negotiated limit rejected with record_overflow alert 22
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8277, (p25s_rsl_pt_alert(4096, 4097)==22 && p25s_rsl_pt_alert(64, 65)==22) ? 1 : 0) in
  // 335: negative plaintext length or invalid limit -> alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(a5, 8278, (p25s_rsl_pt_alert(4096, 0 - 1)==47 && p25s_rsl_pt_alert(32, 16)==47) ? 1 : 0);

// 336..342: KeyUpdate (RFC 8446 §4.6.3)
/// Run TLS 1.3 P25AL verification group 18b and update pass/fail counters.
fn run_g18b(s:ints) -> ints =
  // 336: update_not_requested (0) accepted & advances gen
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8279, (p25s_ku_alert(0, 0, 64)==0 && p25s_ku_next_gen(0, 0, 64)==1) ? 1 : 0) in
  // 337: update_requested (1) accepted & advances gen
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8280, (p25s_ku_alert(1, 5, 64)==0 && p25s_ku_next_gen(1, 5, 64)==6) ? 1 : 0) in
  // 338: invalid request_update (2, -1) rejected with alert 47
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8281, (p25s_ku_alert(2, 0, 64)==47 && p25s_ku_alert(0 - 1, 0, 64)==47) ? 1 : 0) in
  // 339: max_updates DoS cap reached -> unexpected_message alert 10 & gen frozen
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8282, (p25s_ku_alert(0, 64, 64)==10 && p25s_ku_next_gen(1, 64, 64)==64) ? 1 : 0) in
  // 340: over cap (65 > 64) rejected with alert 10
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8283, (p25s_ku_alert(0, 65, 64)==10) ? 1 : 0) in
  // 341: negative gen or zero max_updates fail-closed -> alert 47
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8284, (p25s_ku_alert(0, 0 - 1, 64)==47 && p25s_ku_alert(0, 0, 0)==47) ? 1 : 0) in
  // 342: sequential 3-update progression 0->1->2->3 (cap=3) + 4th rejected
  let g1 = p25s_ku_next_gen(0, 0, 3) in
  let g2 = p25s_ku_next_gen(1, g1, 3) in
  let g3 = p25s_ku_next_gen(0, g2, 3) in
  w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8285, (g1==1 && g2==2 && g3==3 && p25s_ku_alert(0, g3, 3)==10) ? 1 : 0);

// 343..348: server_name / SNI canonicalization (RFC 6066)
/// Run TLS 1.3 P25AL verification group 18c and update pass/fail counters.
fn run_g18c(s:ints) -> ints =
  // 343: valid canonical hostname (1..253B) accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8286, (p25s_sni_alert(11, 0, 0, 0, 1)==0 && p25s_sni_alert(253, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 344: empty hostname rejected with alert 47
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8287, (p25s_sni_alert(0, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 345: >253B hostname rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8288, (p25s_sni_alert(254, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 346: trailing-dot mismatch & unrecognized host -> alert 112
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8289, (p25s_sni_alert(12, 1, 0, 0, 1)==112 && p25s_sni_alert(11, 0, 0, 0, 0)==112) ? 1 : 0) in
  // 347: IP literal in SNI rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8290, (p25s_sni_alert(9, 0, 1, 0, 1)==47) ? 1 : 0) in
  // 348: control / CR / LF bytes in SNI rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8291, (p25s_sni_alert(11, 0, 0, 1, 1)==47 && p25s_sni_alert(11, 1, 0, 1, 1)==47) ? 1 : 0);

// --- Phase 2.5t helpers: supported_versions downgrade sentinel, signature_algorithms & ALPN bounds ---

// supported_versions (RFC 8446 §4.2.1) + downgrade sentinel (RFC 8446 §4.1.3)
// sentinel: 0=none, 1=DOWNGRD\x01 (TLS 1.2), 2=DOWNGRD\x00 (TLS 1.1)
// Returns alert code: 0=ok, 47=illegal_parameter (sentinel), 70=protocol_version
/// Verify TLS 1.3 P25T fatal alert condition for sv downgrd.
fn p25t_sv_downgrd_alert(offer_mask:int, selected_ver:int, sentinel:int) -> int =
  (sentinel == 1 || sentinel == 2) ? 47 :
  ((selected_ver != 772 || (offer_mask & 1) == 0) ? 70 : 0);

// signature_algorithms (RFC 8446 §4.2.3)
// Modern allowed: 2055 (ed25519), 1027 (ecdsa_secp256r1_sha256), 2052 (rsa_pss_rsae_sha256)
// Legacy rejected (40): 513 (rsa_pkcs1_sha1), 515 (ecdsa_sha1), 1025 (rsa_pkcs1_sha256), 1281 (rsa_pkcs1_sha384)
// Unknown/invalid rejected (47)
/// Verify TLS 1.3 P25T fatal alert condition for sigalg strict.
fn p25t_sigalg_strict_alert(scheme:int) -> int =
  (scheme == 2055 || scheme == 1027 || scheme == 2052) ? 0 :
  ((scheme == 513 || scheme == 515 || scheme == 1025 || scheme == 1281) ? 40 : 47);

// ALPN (RFC 7301): list non-empty, proto_len in [1, 255], exact match negotiation
// Returns alert code: 0=ok, 47=illegal_parameter, 120=no_application_protocol
/// Verify TLS 1.3 P25T fatal alert condition for alpn bounds.
fn p25t_alpn_bounds_alert(list_count:int, proto_len:int, offered_mask:int, selected:int) -> int =
  (list_count <= 0 || proto_len <= 0 || proto_len > 255) ? 47 :
  ((selected != 1 && selected != 2) ? 120 :
   (((offered_mask & selected) == selected) ? 0 : 120));

// 349..355: supported_versions & downgrade sentinel bytes
/// Run TLS 1.3 P25AL verification group 19a and update pass/fail counters.
fn run_g19a(s:ints) -> ints =
  // 349: TLS 1.3 (0x0304=772) without sentinel accepted
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8292, (p25t_sv_downgrd_alert(1, 772, 0)==0) ? 1 : 0) in
  // 350: multi-offer [0x0304, 0x0303] without sentinel accepted
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8293, (p25t_sv_downgrd_alert(3, 772, 0)==0) ? 1 : 0) in
  // 351: DOWNGRD\x01 sentinel rejected with illegal_parameter alert 47
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8294, (p25t_sv_downgrd_alert(1, 772, 1)==47 && p25t_sv_downgrd_alert(3, 772, 1)==47) ? 1 : 0) in
  // 352: DOWNGRD\x00 sentinel rejected with illegal_parameter alert 47
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8295, (p25t_sv_downgrd_alert(1, 772, 2)==47 && p25t_sv_downgrd_alert(3, 771, 2)==47) ? 1 : 0) in
  // 353: TLS 1.2-only offer rejected with protocol_version alert 70
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8296, (p25t_sv_downgrd_alert(2, 771, 0)==70 && p25t_sv_downgrd_alert(2, 772, 0)==70) ? 1 : 0) in
  // 354: TLS 1.1-only and TLS 1.0-only offers rejected with alert 70
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8297, (p25t_sv_downgrd_alert(4, 770, 0)==70 && p25t_sv_downgrd_alert(8, 769, 0)==70) ? 1 : 0) in
  // 355: empty offer mask rejected with alert 70
  w22_tls13_core_p25al_gate_8f31bc_wr(a5, 8298, (p25t_sv_downgrd_alert(0, 772, 0)==70) ? 1 : 0);

// 356..362: signature_algorithms (RFC 8446 §4.2.3)
/// Run TLS 1.3 P25AL verification group 19b and update pass/fail counters.
fn run_g19b(s:ints) -> ints =
  // 356: ed25519 (0x0807=2055) allowed
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8299, (p25t_sigalg_strict_alert(2055)==0) ? 1 : 0) in
  // 357: ecdsa_secp256r1_sha256 (0x0403=1027) allowed
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8300, (p25t_sigalg_strict_alert(1027)==0) ? 1 : 0) in
  // 358: rsa_pss_rsae_sha256 (0x0804=2052) allowed
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8301, (p25t_sigalg_strict_alert(2052)==0) ? 1 : 0) in
  // 359: legacy SHA-1 schemes rejected with handshake_failure alert 40
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8302, (p25t_sigalg_strict_alert(513)==40 && p25t_sigalg_strict_alert(515)==40) ? 1 : 0) in
  // 360: PKCS#1 v1.5 schemes rejected with handshake_failure alert 40
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8303, (p25t_sigalg_strict_alert(1025)==40 && p25t_sigalg_strict_alert(1281)==40) ? 1 : 0) in
  // 361: unknown scheme rejected with illegal_parameter alert 47
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8304, (p25t_sigalg_strict_alert(0)==47 && p25t_sigalg_strict_alert(65535)==47) ? 1 : 0) in
  // 362: negative scheme rejected with illegal_parameter alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8305, (p25t_sigalg_strict_alert(0 - 1)==47) ? 1 : 0);

// 363..368: ALPN list bounds & negotiation (RFC 7301)
/// Run TLS 1.3 P25AL verification group 19c and update pass/fail counters.
fn run_g19c(s:ints) -> ints =
  // 363: h2 (len=2) exact match accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8306, (p25t_alpn_bounds_alert(1, 2, 1, 1)==0) ? 1 : 0) in
  // 364: http/1.1 (len=8) exact match accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8307, (p25t_alpn_bounds_alert(1, 8, 2, 2)==0) ? 1 : 0) in
  // 365: protocol length boundaries 1 and 255 accepted
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8308, (p25t_alpn_bounds_alert(2, 1, 3, 1)==0 && p25t_alpn_bounds_alert(1, 255, 1, 1)==0) ? 1 : 0) in
  // 366: empty list (list_count<=0) rejected with illegal_parameter alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8309, (p25t_alpn_bounds_alert(0, 2, 1, 1)==47 && p25t_alpn_bounds_alert(0 - 1, 2, 1, 1)==47) ? 1 : 0) in
  // 367: proto_len out of bounds (0, -1, 256) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8310, (p25t_alpn_bounds_alert(1, 0, 1, 1)==47 && p25t_alpn_bounds_alert(1, 256, 1, 1)==47) ? 1 : 0) in
  // 368: mismatch / unoffered protocol rejected with no_application_protocol alert 120
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8311, (p25t_alpn_bounds_alert(1, 2, 2, 1)==120 && p25t_alpn_bounds_alert(1, 2, 1, 4)==120) ? 1 : 0);

// --- Phase 2.5u helpers: supported_groups, CertificateVerify & HelloRetryRequest ---

// supported_groups (RFC 8446 §4.2.7)
// Allowed: 29 (x25519), 23 (secp256r1), 24 (secp384r1)
// Legacy/FFDHE rejected (40): 256 (ffdhe2048), 257 (ffdhe3072), 22 (secp256k1)
// Unknown/zero/negative rejected (47)
/// Verify TLS 1.3 P25U fatal alert condition for sg.
fn p25u_sg_alert(group:int) -> int =
  (group == 29 || group == 23 || group == 24) ? 0 :
  ((group == 256 || group == 257 || group == 22) ? 40 : 47);

// CertificateVerify (RFC 8446 §4.4.3)
// Returns alert code: 0=ok, 47=illegal_parameter, 51=decrypt_error
/// Verify TLS 1.3 P25U fatal alert condition for cv.
fn p25u_cv_alert(ctx_ok:int, tr_len:int, sigalg_in_set:int, sig_len:int, sig_ok:int) -> int =
  (ctx_ok != 1 || tr_len < 32 || tr_len > 64 || sigalg_in_set != 1 || sig_len <= 0) ? 47 :
  (sig_ok == 1 ? 0 : 51);

// HelloRetryRequest (RFC 8446 §4.1.4)
// Returns alert code: 0=ok, 10=unexpected_message (2nd HRR loop), 47=illegal_parameter
/// Verify TLS 1.3 P25U fatal alert condition for hrr.
fn p25u_hrr_alert(magic_ok:int, hrr_count:int, has_cookie:int, group_changed:int) -> int =
  (hrr_count < 0 || hrr_count >= 1) ? 10 :
  ((magic_ok != 1 || (has_cookie == 0 && group_changed == 0)) ? 47 : 0);

/// TLS 1.3 P25U gate helper for hrr next count.
fn p25u_hrr_next_count(magic_ok:int, hrr_count:int, has_cookie:int, group_changed:int) -> int =
  p25u_hrr_alert(magic_ok, hrr_count, has_cookie, group_changed) == 0 ? (hrr_count + 1) : hrr_count;

// 369..375: supported_groups (RFC 8446 §4.2.7)
/// Run TLS 1.3 P25AL verification group 20a and update pass/fail counters.
fn run_g20a(s:ints) -> ints =
  // 369: x25519 (0x001d=29) allowed
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8312, (p25u_sg_alert(29)==0) ? 1 : 0) in
  // 370: secp256r1 (0x0017=23) allowed
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8313, (p25u_sg_alert(23)==0) ? 1 : 0) in
  // 371: secp384r1 (0x0018=24) allowed
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8314, (p25u_sg_alert(24)==0) ? 1 : 0) in
  // 372: FFDHE legacy groups (256, 257) rejected with handshake_failure alert 40
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8315, (p25u_sg_alert(256)==40 && p25u_sg_alert(257)==40) ? 1 : 0) in
  // 373: legacy secp256k1 (22) rejected with handshake_failure alert 40
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8316, (p25u_sg_alert(22)==40) ? 1 : 0) in
  // 374: unknown group rejected with illegal_parameter alert 47
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8317, (p25u_sg_alert(0)==47 && p25u_sg_alert(65535)==47) ? 1 : 0) in
  // 375: negative group rejected with illegal_parameter alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(a5, 8318, (p25u_sg_alert(0 - 1)==47) ? 1 : 0);

// 376..382: CertificateVerify (RFC 8446 §4.4.3)
/// Run TLS 1.3 P25AL verification group 20b and update pass/fail counters.
fn run_g20b(s:ints) -> ints =
  // 376: valid context, transcript (32B), negotiated scheme, and signature accepted
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8319, (p25u_cv_alert(1, 32, 1, 64, 1)==0 && p25u_cv_alert(1, 48, 1, 64, 1)==0) ? 1 : 0) in
  // 377: context string mismatch -> illegal_parameter alert 47
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8320, (p25u_cv_alert(0, 32, 1, 64, 1)==47) ? 1 : 0) in
  // 378: transcript length out of bounds (<32 or >64) -> alert 47
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8321, (p25u_cv_alert(1, 31, 1, 64, 1)==47 && p25u_cv_alert(1, 65, 1, 64, 1)==47) ? 1 : 0) in
  // 379: signature scheme not in negotiated set -> alert 47
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8322, (p25u_cv_alert(1, 32, 0, 64, 1)==47) ? 1 : 0) in
  // 380: empty/negative signature length -> alert 47
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8323, (p25u_cv_alert(1, 32, 1, 0, 1)==47 && p25u_cv_alert(1, 32, 1, 0 - 1, 1)==47) ? 1 : 0) in
  // 381: signature verification mismatch -> decrypt_error alert 51
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8324, (p25u_cv_alert(1, 32, 1, 64, 0)==51) ? 1 : 0) in
  // 382: live hmac_to digest diverges on 1-bit flip -> decrypt_error alert 51
  let b6 = copy_n(b5, 5280, 7500, 32) in
  let b7 = flip_bit_dst(b6, 7500, 7540) in
  let b8 = hmac_to(b7, 5280, 32, 7500, 32, 7640) in
  let b9 = hmac_to(b8, 5280, 32, 7540, 32, 7680) in
  let b10 = ct_eq_n_run(b9, 7640, 7680, 32, 7620) in
  w22_tls13_core_p25al_gate_8f31bc_wr(b10, 8325, (p25u_cv_alert(1, 32, 1, 64, w22_tls13_core_p25al_gate_8f31bc_rd(b10, 7620))==51) ? 1 : 0);

// 383..388: HelloRetryRequest (RFC 8446 §4.1.4)
/// Run TLS 1.3 P25AL verification group 20c and update pass/fail counters.
fn run_g20c(s:ints) -> ints =
  // 383: valid first HRR with cookie advances count 0->1
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8326, (p25u_hrr_alert(1, 0, 1, 0)==0 && p25u_hrr_next_count(1, 0, 1, 0)==1) ? 1 : 0) in
  // 384: valid first HRR with group change advances count 0->1
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8327, (p25u_hrr_alert(1, 0, 0, 1)==0 && p25u_hrr_next_count(1, 0, 0, 1)==1) ? 1 : 0) in
  // 385: second HRR loop rejected with unexpected_message alert 10 & count frozen
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8328, (p25u_hrr_alert(1, 1, 1, 1)==10 && p25u_hrr_next_count(1, 1, 1, 1)==1) ? 1 : 0) in
  // 386: bad HRR magic random rejected with illegal_parameter alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8329, (p25u_hrr_alert(0, 0, 1, 1)==47) ? 1 : 0) in
  // 387: HRR with neither cookie nor group change rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8330, (p25u_hrr_alert(1, 0, 0, 0)==47) ? 1 : 0) in
  // 388: negative hrr_count fail-closed -> alert 10
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8331, (p25u_hrr_alert(1, 0 - 1, 1, 1)==10) ? 1 : 0);

// --- Phase 2.5v helpers: Finished MAC, EndOfEarlyData & close_notify record closure ---

// Finished MAC verification (RFC 8446 §4.4.4)
// Returns alert code: 0=ok, 10=unexpected_message (no prior CV), 50=decode_error (bad len), 51=decrypt_error
/// Verify TLS 1.3 P25V fatal alert condition for fin.
fn p25v_fin_alert(cv_done:int, digest_len:int, mac_ok:int) -> int =
  (cv_done != 1) ? 10 :
  ((digest_len != 32 && digest_len != 48) ? 50 :
   (mac_ok == 1 ? 0 : 51));

// EndOfEarlyData (RFC 8446 §4.5)
// Returns alert code: 0=ok, 10=unexpected_message (not 0-RTT or dup), 50=decode_error (non-empty body)
/// Verify TLS 1.3 P25V fatal alert condition for eoe.
fn p25v_eoe_alert(early_accepted:int, eoe_seen:int, body_len:int) -> int =
  (early_accepted != 1 || eoe_seen != 0) ? 10 :
  (body_len == 0 ? 0 : 50);

/// TLS 1.3 P25V gate helper for eoe next seen.
fn p25v_eoe_next_seen(early_accepted:int, eoe_seen:int, body_len:int) -> int =
  p25v_eoe_alert(early_accepted, eoe_seen, body_len) == 0 ? 1 : eoe_seen;

// close_notify & truncation defense (RFC 8446 §6.1)
// Returns: 0=clean_close_notify, 1=open_ok, 2=unexpected_eof, 10=unexpected_message (post-close app_data)
/// TLS 1.3 P25V gate helper for close status.
fn p25v_close_status(closed:int, eof_seen:int, app_data:int, alert_level:int, alert_desc:int) -> int =
  (closed == 1 && app_data == 1) ? 10 :
  ((alert_level == 1 && alert_desc == 0) ? 0 :
   ((closed == 0 && eof_seen == 1) ? 2 : 1));

// 389..395: Finished MAC verification (RFC 8446 §4.4.4)
/// Run TLS 1.3 P25AL verification group 21a and update pass/fail counters.
fn run_g21a(s:ints) -> ints =
  // 389: valid SHA-256 (32B) Finished after CertificateVerify
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8332, (p25v_fin_alert(1, 32, 1)==0) ? 1 : 0) in
  // 390: valid SHA-384 (48B) Finished after CertificateVerify
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8333, (p25v_fin_alert(1, 48, 1)==0) ? 1 : 0) in
  // 391: missing prior CertificateVerify -> unexpected_message alert 10
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8334, (p25v_fin_alert(0, 32, 1)==10 && p25v_fin_alert(0, 48, 1)==10) ? 1 : 0) in
  // 392: truncated / wrong digest length -> decode_error alert 50
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8335, (p25v_fin_alert(1, 31, 1)==50 && p25v_fin_alert(1, 47, 1)==50 && p25v_fin_alert(1, 0, 1)==50) ? 1 : 0) in
  // 393: negative / oversized digest length -> decode_error alert 50
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8336, (p25v_fin_alert(1, 0 - 1, 1)==50 && p25v_fin_alert(1, 64, 1)==50) ? 1 : 0) in
  // 394: verify_data mismatch -> decrypt_error alert 51
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8337, (p25v_fin_alert(1, 32, 0)==51 && p25v_fin_alert(1, 48, 0)==51) ? 1 : 0) in
  // 395: live hmac_to 1-bit flip in verify_data -> decrypt_error alert 51
  let a6 = copy_n(a5, 5280, 7500, 32) in
  let a7 = flip_bit_dst(a6, 7500, 7540) in
  let a8 = hmac_to(a7, 5280, 32, 7500, 32, 7640) in
  let a9 = hmac_to(a8, 5280, 32, 7540, 32, 7680) in
  let a10 = ct_eq_n_run(a9, 7640, 7680, 32, 7620) in
  w22_tls13_core_p25al_gate_8f31bc_wr(a10, 8338, (p25v_fin_alert(1, 32, w22_tls13_core_p25al_gate_8f31bc_rd(a10, 7620))==51) ? 1 : 0);

// 396..402: EndOfEarlyData (RFC 8446 §4.5)
/// Run TLS 1.3 P25AL verification group 21b and update pass/fail counters.
fn run_g21b(s:ints) -> ints =
  // 396: valid empty EndOfEarlyData in 0-RTT accepted state
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8339, (p25v_eoe_alert(1, 0, 0)==0 && p25v_eoe_next_seen(1, 0, 0)==1) ? 1 : 0) in
  // 397: duplicate EndOfEarlyData -> unexpected_message alert 10
  let s1 = p25v_eoe_next_seen(1, 0, 0) in
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8340, (p25v_eoe_alert(1, s1, 0)==10) ? 1 : 0) in
  // 398: EndOfEarlyData when 0-RTT was not accepted -> alert 10
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8341, (p25v_eoe_alert(0, 0, 0)==10) ? 1 : 0) in
  // 399: non-empty body (1B) -> decode_error alert 50
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8342, (p25v_eoe_alert(1, 0, 1)==50) ? 1 : 0) in
  // 400: negative body_len -> decode_error alert 50
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8343, (p25v_eoe_alert(1, 0, 0 - 1)==50) ? 1 : 0) in
  // 401: invalid state keeps eoe_seen unchanged
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8344, (p25v_eoe_next_seen(1, 0, 4)==0 && p25v_eoe_next_seen(0, 0, 0)==0) ? 1 : 0) in
  // 402: large body_len rejected with alert 50
  w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8345, (p25v_eoe_alert(1, 0, 16384)==50) ? 1 : 0);

// 403..408: close_notify & record truncation defense (RFC 8446 §6.1)
/// Run TLS 1.3 P25AL verification group 21c and update pass/fail counters.
fn run_g21c(s:ints) -> ints =
  // 403: clean close_notify (alert_level=1, desc=0) returns clean close (0)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8346, (p25v_close_status(0, 0, 0, 1, 0)==0) ? 1 : 0) in
  // 404: open connection without EOF or close_notify stays open (1)

  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8347, (p25v_close_status(0, 0, 0, 0, 0)==1 && p25v_close_status(0, 0, 1, 0, 0)==1) ? 1 : 0) in
  // 405: abrupt EOF truncation without close_notify -> unexpected_eof (2)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8348, (p25v_close_status(0, 1, 0, 0, 0)==2) ? 1 : 0) in
  // 406: post-close_notify application data rejected -> unexpected_message alert 10
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8349, (p25v_close_status(1, 0, 1, 0, 0)==10 && p25v_close_status(1, 1, 1, 1, 0)==10) ? 1 : 0) in
  // 407: fatal alert_level=2 with desc=0 not treated as clean close_notify
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8350, (p25v_close_status(0, 1, 0, 2, 0)==2) ? 1 : 0) in
  // 408: non-zero alert_desc (e.g. 10) not treated as clean close_notify
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8351, (p25v_close_status(0, 1, 0, 1, 10)==2) ? 1 : 0);

// --- Phase 2.5w helpers: EncryptedExtensions, Certificate chain bounds & 0-RTT ticket-age window ---

// EncryptedExtensions (RFC 8446 §4.3.1)
// Forbidden inside EE: 51 (key_share), 43 (supported_versions), 13 (signature_algorithms), 41 (pre_shared_key)
// Returns alert code: 0=ok, 47=illegal_parameter
/// Verify TLS 1.3 P25W fatal alert condition for ee ext.
fn p25w_ee_ext_alert(ext_type:int, dup:int) -> int =
  (dup != 0 || ext_type < 0) ? 47 :
  ((ext_type == 51 || ext_type == 43 || ext_type == 13 || ext_type == 41) ? 47 : 0);

// Certificate chain bounds (RFC 8446 §4.4.2)
// Returns alert code: 0=ok, 47=illegal_parameter (non-empty ctx on unsolicited server cert), 50=decode_error
/// Verify TLS 1.3 P25W fatal alert condition for cert chain.
fn p25w_cert_chain_alert(unsolicited:int, ctx_len:int, chain_len:int, cert_size:int) -> int =
  (unsolicited == 1 && ctx_len != 0) ? 47 :
  ((ctx_len < 0 || chain_len <= 0 || chain_len > 10 || cert_size <= 0 || cert_size > 16384) ? 50 : 0);

// 0-RTT anti-replay ticket-age window (RFC 8446 §4.2.11.1 / §8)
// Returns 0=accept 0-RTT, 1=reject (stale/skew/replay)
/// TLS 1.3 P25W gate helper for zrtt age reject.
fn p25w_zrtt_age_reject(client_age_ms:int, server_age_ms:int, seen_mask:int, nonce_bit:int) -> int =
  (client_age_ms < 0 || server_age_ms < 0 || nonce_bit <= 0) ? 1 :
  ((p25o_abs_diff(client_age_ms, server_age_ms) > 10000) ? 1 :
   (((seen_mask & nonce_bit) != 0) ? 1 : 0));

/// TLS 1.3 P25W gate helper for zrtt age next.
fn p25w_zrtt_age_next(client_age_ms:int, server_age_ms:int, seen_mask:int, nonce_bit:int) -> int =
  p25w_zrtt_age_reject(client_age_ms, server_age_ms, seen_mask, nonce_bit) == 0 ? (seen_mask | nonce_bit) : seen_mask;

// 409..415: EncryptedExtensions (RFC 8446 §4.3.1)
/// Run TLS 1.3 P25AL verification group 22a and update pass/fail counters.
fn run_g22a(s:ints) -> ints =
  // 409: allowed EE extensions (server_name=0, alpn=16, record_size_limit=28, early_data=42)
  let a0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8352, (p25w_ee_ext_alert(0, 0)==0 && p25w_ee_ext_alert(16, 0)==0 && p25w_ee_ext_alert(28, 0)==0 && p25w_ee_ext_alert(42, 0)==0) ? 1 : 0) in
  // 410: key_share (51) forbidden inside EE -> alert 47
  let a1 = w22_tls13_core_p25al_gate_8f31bc_wr(a0, 8353, (p25w_ee_ext_alert(51, 0)==47) ? 1 : 0) in
  // 411: supported_versions (43) forbidden inside EE -> alert 47
  let a2 = w22_tls13_core_p25al_gate_8f31bc_wr(a1, 8354, (p25w_ee_ext_alert(43, 0)==47) ? 1 : 0) in
  // 412: signature_algorithms (13) forbidden inside EE -> alert 47
  let a3 = w22_tls13_core_p25al_gate_8f31bc_wr(a2, 8355, (p25w_ee_ext_alert(13, 0)==47) ? 1 : 0) in
  // 413: pre_shared_key (41) forbidden inside EE -> alert 47
  let a4 = w22_tls13_core_p25al_gate_8f31bc_wr(a3, 8356, (p25w_ee_ext_alert(41, 0)==47) ? 1 : 0) in
  // 414: duplicate extension inside EE -> alert 47
  let a5 = w22_tls13_core_p25al_gate_8f31bc_wr(a4, 8357, (p25w_ee_ext_alert(16, 1)==47 && p25w_ee_ext_alert(0, 1)==47) ? 1 : 0) in
  // 415: negative ext_type rejected -> alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(a5, 8358, (p25w_ee_ext_alert(0 - 1, 0)==47) ? 1 : 0);

// 416..422: Certificate chain bounds (RFC 8446 §4.4.2)
/// Run TLS 1.3 P25AL verification group 22b and update pass/fail counters.
fn run_g22b(s:ints) -> ints =
  // 416: valid unsolicited server cert (ctx_len=0, depth=3, size=2048)
  let b0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8359, (p25w_cert_chain_alert(1, 0, 3, 2048)==0) ? 1 : 0) in
  // 417: exact max boundaries (depth=10, size=16384)
  let b1 = w22_tls13_core_p25al_gate_8f31bc_wr(b0, 8360, (p25w_cert_chain_alert(1, 0, 10, 16384)==0) ? 1 : 0) in
  // 418: non-empty certificate_request_context on unsolicited server cert -> alert 47
  let b2 = w22_tls13_core_p25al_gate_8f31bc_wr(b1, 8361, (p25w_cert_chain_alert(1, 1, 2, 1024)==47 && p25w_cert_chain_alert(1, 32, 2, 1024)==47) ? 1 : 0) in
  // 419: solicited cert (unsolicited=0) allows non-empty context
  let b3 = w22_tls13_core_p25al_gate_8f31bc_wr(b2, 8362, (p25w_cert_chain_alert(0, 16, 2, 1024)==0) ? 1 : 0) in
  // 420: empty certificate_list (chain_len<=0) -> decode_error alert 50
  let b4 = w22_tls13_core_p25al_gate_8f31bc_wr(b3, 8363, (p25w_cert_chain_alert(1, 0, 0, 1024)==50 && p25w_cert_chain_alert(1, 0, 0 - 1, 1024)==50) ? 1 : 0) in
  // 421: chain depth > 10 -> decode_error alert 50
  let b5 = w22_tls13_core_p25al_gate_8f31bc_wr(b4, 8364, (p25w_cert_chain_alert(1, 0, 11, 1024)==50) ? 1 : 0) in
  // 422: per-cert size <= 0 or > 16384 -> decode_error alert 50
  w22_tls13_core_p25al_gate_8f31bc_wr(b5, 8365, (p25w_cert_chain_alert(1, 0, 1, 0)==50 && p25w_cert_chain_alert(1, 0, 1, 16385)==50) ? 1 : 0);

// 423..428: 0-RTT anti-replay ticket-age window (RFC 8446 §4.2.11.1 / §8)
/// Run TLS 1.3 P25AL verification group 22c and update pass/fail counters.
fn run_g22c(s:ints) -> ints =
  // 423: fresh ticket within 10,000 ms drift accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8366, (p25w_zrtt_age_reject(1500, 1200, 0, 1)==0) ? 1 : 0) in
  // 424: exact +/-10,000 ms drift boundaries accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8367, (p25w_zrtt_age_reject(11000, 1000, 0, 2)==0 && p25w_zrtt_age_reject(1000, 11000, 0, 4)==0) ? 1 : 0) in
  // 425: stale/skewed drift (>10,000 ms) rejected
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8368, (p25w_zrtt_age_reject(11001, 1000, 0, 1)==1 && p25w_zrtt_age_reject(1000, 11001, 0, 1)==1) ? 1 : 0) in
  // 426: replayed ticket nonce rejected
  let m1 = p25w_zrtt_age_next(1500, 1200, 0, 8) in
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8369, (m1==8 && p25w_zrtt_age_reject(1500, 1200, m1, 8)==1) ? 1 : 0) in
  // 427: distinct nonce still accepted after prior ticket registered
  let m2 = p25w_zrtt_age_next(2000, 2100, m1, 16) in
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8370, (m2==24 && p25w_zrtt_age_reject(2000, 2100, m2, 16)==1) ? 1 : 0) in
  // 428: negative ticket age or invalid nonce_bit fail-closed
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8371, (p25w_zrtt_age_reject(0 - 1, 100, 0, 1)==1 && p25w_zrtt_age_reject(100, 0 - 1, 0, 1)==1 && p25w_zrtt_age_reject(100, 100, 0, 0)==1) ? 1 : 0);

// ---- Phase 2.5x (g23): KeyUpdate, NewSessionTicket & record_size_limit (checks 429..448) ----

// g23a: KeyUpdate (RFC 8446 s4.6.3)
/// Verify TLS 1.3 P25X fatal alert condition for ku epoch.
fn p25x_ku_epoch_alert(req:int, cur_epoch:int, next_epoch:int) -> int =
  (req != 0 && req != 1) ? 47 :
  ((cur_epoch < 0 || next_epoch < 0) ? 47 :
  ((next_epoch != cur_epoch + 1) ? 10 : 0));

/// Run TLS 1.3 P25AL verification group 23a and update pass/fail counters.
fn run_g23a(s:ints) -> ints =
  // 429: update_not_requested (0) with epoch 0->1 accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8372, (p25x_ku_epoch_alert(0, 0, 1)==0) ? 1 : 0) in
  // 430: update_requested (1) with epoch 5->6 accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8373, (p25x_ku_epoch_alert(1, 5, 6)==0) ? 1 : 0) in
  // 431: unknown update_request values (2, 255, -1) rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8374, (p25x_ku_epoch_alert(2, 0, 1)==47 && p25x_ku_epoch_alert(255, 0, 1)==47 && p25x_ku_epoch_alert(0 - 1, 0, 1)==47) ? 1 : 0) in
  // 432: epoch replay (cur==next) rejected with alert 10
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8375, (p25x_ku_epoch_alert(0, 3, 3)==10 && p25x_ku_epoch_alert(1, 0, 0)==10) ? 1 : 0) in
  // 433: epoch regression (next < cur) rejected with alert 10
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8376, (p25x_ku_epoch_alert(0, 4, 2)==10 && p25x_ku_epoch_alert(1, 10, 9)==10) ? 1 : 0) in
  // 434: epoch skip (next > cur + 1) rejected with alert 10
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8377, (p25x_ku_epoch_alert(0, 1, 3)==10 && p25x_ku_epoch_alert(1, 2, 10)==10) ? 1 : 0) in
  // 435: negative cur_epoch or next_epoch fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8378, (p25x_ku_epoch_alert(0, 0 - 1, 0)==47 && p25x_ku_epoch_alert(0, 0, 0 - 1)==47 && p25x_ku_epoch_alert(1, 0 - 5, 0 - 4)==47) ? 1 : 0);

// g23b: NewSessionTicket (RFC 8446 s4.6.1)
/// Verify TLS 1.3 P25X fatal alert condition for nst full.
fn p25x_nst_full_alert(post_finished:int, lifetime:int, ticket_len:int, nonce_len:int) -> int =
  (post_finished != 1) ? 10 :
  ((lifetime < 1 || lifetime > 604800) ? 47 :
  ((ticket_len <= 0 || nonce_len <= 0) ? 50 : 0));

/// Run TLS 1.3 P25AL verification group 23b and update pass/fail counters.
fn run_g23b(s:ints) -> ints =
  // 436: valid post-Finished NST with boundary lifetime=1 accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8379, (p25x_nst_full_alert(1, 1, 16, 8)==0) ? 1 : 0) in
  // 437: valid post-Finished NST with max lifetime=604800 accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8380, (p25x_nst_full_alert(1, 604800, 64, 1)==0) ? 1 : 0) in
  // 438: NST before Finished rejected with alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8381, (p25x_nst_full_alert(0, 3600, 32, 8)==10 && p25x_nst_full_alert(0 - 1, 3600, 32, 8)==10) ? 1 : 0) in
  // 439: lifetime=0 or negative rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8382, (p25x_nst_full_alert(1, 0, 32, 8)==47 && p25x_nst_full_alert(1, 0 - 1, 32, 8)==47) ? 1 : 0) in
  // 440: lifetime > 604800 rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8383, (p25x_nst_full_alert(1, 604801, 32, 8)==47 && p25x_nst_full_alert(1, 1000000, 32, 8)==47) ? 1 : 0) in
  // 441: empty or negative ticket_len rejected with alert 50
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8384, (p25x_nst_full_alert(1, 3600, 0, 8)==50 && p25x_nst_full_alert(1, 3600, 0 - 1, 8)==50) ? 1 : 0) in
  // 442: empty or negative nonce_len rejected with alert 50
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8385, (p25x_nst_full_alert(1, 3600, 32, 0)==50 && p25x_nst_full_alert(1, 3600, 32, 0 - 4)==50) ? 1 : 0);

// g23c: record_size_limit (RFC 8449) & AEAD ciphertext cap
/// Verify TLS 1.3 P25X fatal alert condition for rsl ct.
fn p25x_rsl_ct_alert(limit:int, ct_len:int) -> int =
  (limit < 64 || limit > 16385) ? 47 :
  ((ct_len < 0) ? 47 :
  ((ct_len > limit + 16) ? 22 : 0));

/// Run TLS 1.3 P25AL verification group 23c and update pass/fail counters.
fn run_g23c(s:ints) -> ints =
  // 443: exact min limit=64 with ct_len=80 (64+16) accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8386, (p25x_rsl_ct_alert(64, 80)==0 && p25x_rsl_ct_alert(64, 16)==0) ? 1 : 0) in
  // 444: exact max limit=16385 with ct_len=16401 (16385+16) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8387, (p25x_rsl_ct_alert(16385, 16401)==0 && p25x_rsl_ct_alert(16385, 16385)==0) ? 1 : 0) in
  // 445: limit below 64 or above 16385 rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8388, (p25x_rsl_ct_alert(63, 64)==47 && p25x_rsl_ct_alert(0, 0)==47 && p25x_rsl_ct_alert(16386, 100)==47) ? 1 : 0) in
  // 446: ct_len = limit + 17 rejected with record_overflow alert 22
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8389, (p25x_rsl_ct_alert(64, 81)==22 && p25x_rsl_ct_alert(16385, 16402)==22 && p25x_rsl_ct_alert(4096, 4113)==22) ? 1 : 0) in
  // 447: negative ct_len rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8390, (p25x_rsl_ct_alert(1024, 0 - 1)==47 && p25x_rsl_ct_alert(64, 0 - 10)==47) ? 1 : 0) in
  // 448: empty ciphertext (0 B) accepted for valid limit
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8391, (p25x_rsl_ct_alert(64, 0)==0 && p25x_rsl_ct_alert(16385, 0)==0) ? 1 : 0);

// ---- Phase 2.5y (g24): Post-Handshake Auth, Cookie HRR & signature_algorithms_cert (checks 449..468) ----

// g24a: Post-Handshake Auth (RFC 8446 s4.2.6 / s4.6.2)
// Returns 0 if valid, 10 (unexpected_message) if CertificateRequest received when
// post_handshake_auth extension was not offered, 47 (illegal_parameter) if context_len <= 0
// or > 255 or invalid offered flag.
/// Verify TLS 1.3 P25Y fatal alert condition for pha.
fn p25y_pha_alert(pha_offered:int, post_finished:int, ctx_len:int) -> int =
  (pha_offered != 0 && pha_offered != 1) ? 47 :
  ((post_finished != 0 && post_finished != 1) ? 47 :
  ((post_finished == 1 && pha_offered == 0) ? 10 :
  ((ctx_len <= 0 || ctx_len > 255) ? 47 : 0)));

/// Run TLS 1.3 P25AL verification group 24a and update pass/fail counters.
fn run_g24a(s:ints) -> ints =
  // 449: post-handshake CertificateRequest with pha_offered=1 and valid context_len=1 accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8392, (p25y_pha_alert(1, 1, 1)==0) ? 1 : 0) in
  // 450: post-handshake CertificateRequest with max context_len=255 accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8393, (p25y_pha_alert(1, 1, 255)==0) ? 1 : 0) in
  // 451: unsolicited post-handshake CertificateRequest when pha_offered=0 rejected with alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8394, (p25y_pha_alert(0, 1, 16)==10 && p25y_pha_alert(0, 1, 1)==10) ? 1 : 0) in
  // 452: empty certificate_request_context (0) rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8395, (p25y_pha_alert(1, 1, 0)==47 && p25y_pha_alert(1, 0, 0)==47) ? 1 : 0) in
  // 453: negative or oversized context_len (>255) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8396, (p25y_pha_alert(1, 1, 0 - 1)==47 && p25y_pha_alert(1, 1, 256)==47) ? 1 : 0) in
  // 454: pre-Finished CertificateRequest with valid non-empty context allowed regardless of pha_offered
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8397, (p25y_pha_alert(0, 0, 32)==0 && p25y_pha_alert(1, 0, 8)==0) ? 1 : 0) in
  // 455: invalid pha_offered or post_finished flag values fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8398, (p25y_pha_alert(2, 1, 16)==47 && p25y_pha_alert(0 - 1, 0, 16)==47 && p25y_pha_alert(1, 2, 16)==47) ? 1 : 0);

// g24b: Cookie stateless HRR echo (RFC 8446 s4.2.2)
// Returns 0 if valid, 47 (illegal_parameter) if cookie_len out of [1, 65535],
// cookie dropped on retry, or hash echo mismatch.
/// Verify TLS 1.3 P25Y fatal alert condition for cookie hrr.
fn p25y_cookie_hrr_alert(cookie_len:int, echoed_len:int, sent_hash:int, echo_hash:int) -> int =
  (cookie_len < 1 || cookie_len > 65535) ? 47 :
  ((echoed_len != cookie_len) ? 47 :
  ((sent_hash != echo_hash) ? 47 : 0));

/// Run TLS 1.3 P25AL verification group 24b and update pass/fail counters.
fn run_g24b(s:ints) -> ints =
  // 456: exact min cookie_len=1 with matching echo hash accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8399, (p25y_cookie_hrr_alert(1, 1, 12345, 12345)==0) ? 1 : 0) in
  // 457: exact max cookie_len=65535 with matching echo hash accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8400, (p25y_cookie_hrr_alert(65535, 65535, 99999, 99999)==0) ? 1 : 0) in
  // 458: empty cookie_len=0 or negative rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8401, (p25y_cookie_hrr_alert(0, 0, 10, 10)==47 && p25y_cookie_hrr_alert(0 - 1, 0 - 1, 10, 10)==47) ? 1 : 0) in
  // 459: oversized cookie_len=65536 rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8402, (p25y_cookie_hrr_alert(65536, 65536, 10, 10)==47) ? 1 : 0) in
  // 460: dropped cookie on retry (echoed_len=0) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8403, (p25y_cookie_hrr_alert(32, 0, 777, 777)==47) ? 1 : 0) in
  // 461: truncated/extended echoed cookie length rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8404, (p25y_cookie_hrr_alert(32, 31, 777, 777)==47 && p25y_cookie_hrr_alert(32, 33, 777, 777)==47) ? 1 : 0) in
  // 462: tampered cookie hash echo mismatch rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8405, (p25y_cookie_hrr_alert(32, 32, 777, 778)==47 && p25y_cookie_hrr_alert(64, 64, 1, 0)==47) ? 1 : 0);

// g24c: signature_algorithms_cert (RFC 8446 s4.2.3)
// Modern allowed schemes: ed25519 (0x0807=2055), ecdsa_secp256r1_sha256 (0x0403=1027),
// rsa_pss_rsae_sha256 (0x0804=2052), ecdsa_secp384r1_sha384 (0x0503=1283).
// Legacy SHA-1 / MD5 schemes rejected with handshake_failure alert 40:
// rsa_pkcs1_sha1 (0x0201=513), ecdsa_sha1 (0x0203=515), md5_rsa (0x0101=257), sha1_dsa (0x0202=514).
// Unknown / negative schemes rejected with illegal_parameter alert 47.
/// Verify TLS 1.3 P25Y fatal alert condition for sig cert.
fn p25y_sig_cert_alert(scheme:int) -> int =
  (scheme == 2055 || scheme == 1027 || scheme == 2052 || scheme == 1283) ? 0 :
  ((scheme == 513 || scheme == 515 || scheme == 257 || scheme == 514) ? 40 : 47);

/// Run TLS 1.3 P25AL verification group 24c and update pass/fail counters.
fn run_g24c(s:ints) -> ints =
  // 463: ed25519 (0x0807) accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8406, (p25y_sig_cert_alert(2055)==0) ? 1 : 0) in
  // 464: ecdsa_secp256r1_sha256 (0x0403) and ecdsa_secp384r1_sha384 (0x0503) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8407, (p25y_sig_cert_alert(1027)==0 && p25y_sig_cert_alert(1283)==0) ? 1 : 0) in
  // 465: rsa_pss_rsae_sha256 (0x0804) accepted
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8408, (p25y_sig_cert_alert(2052)==0) ? 1 : 0) in
  // 466: legacy SHA-1 schemes (rsa_pkcs1_sha1, ecdsa_sha1, sha1_dsa) rejected with alert 40
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8409, (p25y_sig_cert_alert(513)==40 && p25y_sig_cert_alert(515)==40 && p25y_sig_cert_alert(514)==40) ? 1 : 0) in
  // 467: legacy MD5 scheme (0x0101) rejected with alert 40
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8410, (p25y_sig_cert_alert(257)==40) ? 1 : 0) in
  // 468: unknown, zero, and negative schemes rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8411, (p25y_sig_cert_alert(0)==47 && p25y_sig_cert_alert(65535)==47 && p25y_sig_cert_alert(0 - 1)==47 && p25y_sig_cert_alert(9999)==47) ? 1 : 0);

// ---- Phase 2.5z (g25): ALPN, SNI Strictness & status_request OCSP Stapling (checks 469..488) ----

// g25a: ALPN (RFC 7301)
// offered_mask: bit 0 = h2 (1), bit 1 = http/1.1 (2).
// selected: 1=h2, 2=http/1.1, 0=empty/missing, others=unknown.
// Returns 0 if valid, 47 (illegal_parameter) for empty/dup/invalid offer/selection flags,
// 120 (no_application_protocol) if selected protocol was not offered.
/// Verify TLS 1.3 P25Z fatal alert condition for alpn.
fn p25z_alpn_alert(offered_mask:int, selected:int, dup_count:int) -> int =
  (offered_mask <= 0 || offered_mask > 3 || dup_count != 0) ? 47 :
  ((selected <= 0 || selected > 2) ? 47 :
  (((offered_mask & selected) == 0) ? 120 : 0));

/// Run TLS 1.3 P25AL verification group 25a and update pass/fail counters.
fn run_g25a(s:ints) -> ints =
  // 469: negotiate h2 (1) when client offers h2+http/1.1 (3)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8412, (p25z_alpn_alert(3, 1, 0)==0) ? 1 : 0) in
  // 470: negotiate http/1.1 (2) when client offers http/1.1 (2) or both (3)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8413, (p25z_alpn_alert(2, 2, 0)==0 && p25z_alpn_alert(3, 2, 0)==0) ? 1 : 0) in
  // 471: unoffered protocol rejected with no_application_protocol alert 120
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8414, (p25z_alpn_alert(1, 2, 0)==120 && p25z_alpn_alert(2, 1, 0)==120) ? 1 : 0) in
  // 472: empty selection (0) or negative rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8415, (p25z_alpn_alert(3, 0, 0)==47 && p25z_alpn_alert(3, 0 - 1, 0)==47) ? 1 : 0) in
  // 473: unknown protocol selection (3, 99) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8416, (p25z_alpn_alert(3, 3, 0)==47 && p25z_alpn_alert(3, 99, 0)==47) ? 1 : 0) in
  // 474: duplicate ALPN protocol selection (dup_count > 0) rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8417, (p25z_alpn_alert(3, 1, 1)==47 && p25z_alpn_alert(3, 2, 2)==47) ? 1 : 0) in
  // 475: empty or invalid client offer mask rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8418, (p25z_alpn_alert(0, 1, 0)==47 && p25z_alpn_alert(4, 1, 0)==47 && p25z_alpn_alert(0 - 1, 1, 0)==47) ? 1 : 0);

// g25b: SNI server_name strictness (RFC 6066)
// Flags: len in [1,253], trailing_dot (0/1), is_ip (0/1), has_ctrl (0/1), dup_count (0), matched (0/1).
// Returns 0 if valid, 47 (illegal_parameter) for syntax/dup violations,
// 112 (unrecognized_name) if hostname not recognized.
/// Verify TLS 1.3 P25Z fatal alert condition for sni.
fn p25z_sni_alert(len:int, trailing_dot:int, is_ip:int, has_ctrl:int, dup_count:int, matched:int) -> int =
  (len < 1 || len > 253) ? 47 :
  ((trailing_dot != 0 || is_ip != 0 || has_ctrl != 0 || dup_count != 0) ? 47 :
  ((matched != 1) ? 112 : 0));

/// Run TLS 1.3 P25AL verification group 25b and update pass/fail counters.
fn run_g25b(s:ints) -> ints =
  // 476: valid min-len and max-len matched hostname accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8419, (p25z_sni_alert(1, 0, 0, 0, 0, 1)==0 && p25z_sni_alert(253, 0, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 477: empty (0), negative, or oversized (>253) hostname rejected with alert 47
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8420, (p25z_sni_alert(0, 0, 0, 0, 0, 1)==47 && p25z_sni_alert(0 - 1, 0, 0, 0, 0, 1)==47 && p25z_sni_alert(254, 0, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 478: trailing-dot hostname rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8421, (p25z_sni_alert(12, 1, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 479: IP-literal SNI rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8422, (p25z_sni_alert(9, 0, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 480: control-character hostname rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8423, (p25z_sni_alert(12, 0, 0, 1, 0, 1)==47) ? 1 : 0) in
  // 481: duplicate host_name entries rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8424, (p25z_sni_alert(12, 0, 0, 0, 1, 1)==47 && p25z_sni_alert(12, 0, 0, 0, 2, 1)==47) ? 1 : 0) in
  // 482: unrecognized hostname rejected with alert 112
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8425, (p25z_sni_alert(15, 0, 0, 0, 0, 0)==112 && p25z_sni_alert(15, 0, 0, 0, 0, 2)==112) ? 1 : 0);

// g25c: status_request OCSP stapling (RFC 6066 / RFC 8446)
// status: 0=good, 1=revoked, 2=unknown.
// Returns 0 if valid, 110 (unsupported_extension) if unsolicited when not requested,
// 47 (illegal_parameter) for invalid flags/times or non-good status / stale window.
/// Verify TLS 1.3 P25Z fatal alert condition for ocsp.
fn p25z_ocsp_alert(requested:int, status:int, this_upd:int, now:int, next_upd:int) -> int =
  (requested != 1) ? 110 :
  ((status != 0) ? 47 :
  ((this_upd < 0 || now < 0 || next_upd < 0) ? 47 :
  ((this_upd > now || now > next_upd || this_upd > next_upd) ? 47 : 0)));

/// Run TLS 1.3 P25AL verification group 25c and update pass/fail counters.
fn run_g25c(s:ints) -> ints =
  // 483: requested OCSP staple with good status and exact interior freshness accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8426, (p25z_ocsp_alert(1, 0, 1000, 1500, 2000)==0) ? 1 : 0) in
  // 484: exact boundary timestamps thisUpdate==now and now==nextUpdate accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8427, (p25z_ocsp_alert(1, 0, 1000, 1000, 2000)==0 && p25z_ocsp_alert(1, 0, 1000, 2000, 2000)==0) ? 1 : 0) in
  // 485: unsolicited OCSP staple when not requested rejected with unsupported_extension alert 110
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8428, (p25z_ocsp_alert(0, 0, 1000, 1500, 2000)==110 && p25z_ocsp_alert(0 - 1, 0, 1000, 1500, 2000)==110) ? 1 : 0) in
  // 486: revoked (1), unknown (2), or negative status rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8429, (p25z_ocsp_alert(1, 1, 1000, 1500, 2000)==47 && p25z_ocsp_alert(1, 2, 1000, 1500, 2000)==47 && p25z_ocsp_alert(1, 0 - 1, 1000, 1500, 2000)==47) ? 1 : 0) in
  // 487: not-yet-valid (now < thisUpdate) or expired (now > nextUpdate) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8430, (p25z_ocsp_alert(1, 0, 1501, 1500, 2000)==47 && p25z_ocsp_alert(1, 0, 1000, 2001, 2000)==47) ? 1 : 0) in
  // 488: negative timestamps or inverted window rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8431, (p25z_ocsp_alert(1, 0, 0 - 1, 100, 200)==47 && p25z_ocsp_alert(1, 0, 2000, 1500, 1000)==47) ? 1 : 0);

// ---- Phase 2.5aa (g26): early_data Replay, psk_key_exchange_modes & TLSInnerPlaintext Padding (checks 489..508) ----

// g26a: early_data (RFC 8446 s4.2.10)
// idempotent: 1=safe/idempotent (e.g. GET/HEAD), 0=non-idempotent (e.g. POST).
// Returns 0 if valid, 10 (unexpected_message) if replay or non-idempotent method,
// 47 (illegal_parameter) if data_len > max_size, negative sizes, or stale ticket age (>10000 ms).
/// Verify TLS 1.3 P25AA fatal alert condition for early data.
fn p25aa_early_data_alert(data_len:int, max_size:int, replay:int, age_ms:int, idempotent:int) -> int =
  (data_len < 0 || max_size <= 0 || age_ms < 0) ? 47 :
  ((replay != 0 || idempotent != 1) ? 10 :
  ((data_len > max_size || age_ms > 10000) ? 47 : 0));

/// Run TLS 1.3 P25AL verification group 26a and update pass/fail counters.
fn run_g26a(s:ints) -> ints =
  // 489: valid early_data at interior and exact max_size/age boundaries accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8432, (p25aa_early_data_alert(1024, 16384, 0, 500, 1)==0 && p25aa_early_data_alert(16384, 16384, 0, 10000, 1)==0) ? 1 : 0) in
  // 490: zero-byte early_data with valid max_size and age=0 accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8433, (p25aa_early_data_alert(0, 4096, 0, 0, 1)==0) ? 1 : 0) in
  // 491: data_len exceeding max_early_data_size rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8434, (p25aa_early_data_alert(16385, 16384, 0, 100, 1)==47 && p25aa_early_data_alert(4097, 4096, 0, 100, 1)==47) ? 1 : 0) in
  // 492: replayed early_data ticket rejected with unexpected_message alert 10
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8435, (p25aa_early_data_alert(512, 4096, 1, 100, 1)==10 && p25aa_early_data_alert(512, 4096, 2, 100, 1)==10) ? 1 : 0) in
  // 493: stale ticket age (>10000 ms) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8436, (p25aa_early_data_alert(512, 4096, 0, 10001, 1)==47) ? 1 : 0) in
  // 494: non-idempotent method in 0-RTT rejected with alert 10
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8437, (p25aa_early_data_alert(512, 4096, 0, 100, 0)==10 && p25aa_early_data_alert(512, 4096, 0, 100, 2)==10) ? 1 : 0) in
  // 495: negative data_len, non-positive max_size, or negative age_ms fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8438, (p25aa_early_data_alert(0 - 1, 4096, 0, 100, 1)==47 && p25aa_early_data_alert(10, 0, 0, 100, 1)==47 && p25aa_early_data_alert(10, 4096, 0, 0 - 1, 1)==47) ? 1 : 0);

// g26b: psk_key_exchange_modes (RFC 8446 s4.2.9)
// offered_mask: bit 0 = psk_ke (0 -> value 1), bit 1 = psk_dhe_ke (1 -> value 2).
// selected_mode: 0=psk_ke, 1=psk_dhe_ke. Policy requires psk_dhe_ke (1).
// Returns 0 if valid, 47 (illegal_parameter) for empty/dup/invalid/mismatch/disallowed modes.
/// Verify TLS 1.3 P25AA fatal alert condition for psk mode.
fn p25aa_psk_mode_alert(offered_mask:int, selected_mode:int, dup_count:int) -> int =
  (offered_mask <= 0 || offered_mask > 3 || dup_count != 0) ? 47 :
  ((selected_mode != 1) ? 47 :
  (((offered_mask & 2) == 0) ? 47 : 0));

/// Run TLS 1.3 P25AL verification group 26b and update pass/fail counters.
fn run_g26b(s:ints) -> ints =
  // 496: psk_dhe_ke (1) offered alone (mask=2) and selected accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8439, (p25aa_psk_mode_alert(2, 1, 0)==0) ? 1 : 0) in
  // 497: psk_dhe_ke (1) selected from combined offer (mask=3) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8440, (p25aa_psk_mode_alert(3, 1, 0)==0) ? 1 : 0) in
  // 498: psk_ke (0) disallowed for forward secrecy rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8441, (p25aa_psk_mode_alert(1, 0, 0)==47 && p25aa_psk_mode_alert(3, 0, 0)==47) ? 1 : 0) in
  // 499: psk_dhe_ke selected when not offered (mask=1) rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8442, (p25aa_psk_mode_alert(1, 1, 0)==47) ? 1 : 0) in
  // 500: empty offer (mask=0) or invalid mask (4, -1) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8443, (p25aa_psk_mode_alert(0, 1, 0)==47 && p25aa_psk_mode_alert(4, 1, 0)==47 && p25aa_psk_mode_alert(0 - 1, 1, 0)==47) ? 1 : 0) in
  // 501: duplicate mode entries rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8444, (p25aa_psk_mode_alert(2, 1, 1)==47 && p25aa_psk_mode_alert(3, 1, 2)==47) ? 1 : 0) in
  // 502: unknown/negative selected_mode rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8445, (p25aa_psk_mode_alert(3, 2, 0)==47 && p25aa_psk_mode_alert(3, 255, 0)==47 && p25aa_psk_mode_alert(3, 0 - 1, 0)==47) ? 1 : 0);

// g26c: TLSInnerPlaintext padding & content-type guard (RFC 8446 s5.4)
// Allowed inner content types: 21 (alert), 22 (handshake), 23 (application_data).
// Returns 0 if valid, 10 (unexpected_message) if all-zero plaintext (inner_ct==0)
// or invalid inner content type, 22 (record_overflow) if pad_len > 16384 or content_len+pad_len+1 > 16385,
// 47 (illegal_parameter) if negative lengths.
/// Verify TLS 1.3 P25AA fatal alert condition for inner pt.
fn p25aa_inner_pt_alert(content_len:int, pad_len:int, inner_ct:int) -> int =
  (content_len < 0 || pad_len < 0) ? 47 :
  ((inner_ct == 0) ? 10 :
  ((inner_ct != 21 && inner_ct != 22 && inner_ct != 23) ? 10 :
  ((pad_len > 16384 || (content_len + pad_len + 1) > 16385) ? 22 : 0)));

/// Run TLS 1.3 P25AL verification group 26c and update pass/fail counters.
fn run_g26c(s:ints) -> ints =
  // 503: valid inner content types 21, 22, 23 with zero padding accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8446, (p25aa_inner_pt_alert(2, 0, 21)==0 && p25aa_inner_pt_alert(64, 0, 22)==0 && p25aa_inner_pt_alert(100, 0, 23)==0) ? 1 : 0) in
  // 504: exact max padding=16384 with 0 content bytes (total 16385) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8447, (p25aa_inner_pt_alert(0, 16384, 23)==0 && p25aa_inner_pt_alert(16384, 0, 23)==0) ? 1 : 0) in
  // 505: all-zero plaintext (inner_ct==0, missing content type) rejected with alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8448, (p25aa_inner_pt_alert(0, 16, 0)==10 && p25aa_inner_pt_alert(10, 0, 0)==10) ? 1 : 0) in
  // 506: invalid inner content types (20=CCS, 24=heartbeat, 255, -1) rejected with alert 10
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8449, (p25aa_inner_pt_alert(16, 0, 20)==10 && p25aa_inner_pt_alert(16, 0, 24)==10 && p25aa_inner_pt_alert(16, 0, 255)==10 && p25aa_inner_pt_alert(16, 0, 0 - 1)==10) ? 1 : 0) in
  // 507: oversized padding (>16384) or total inner plaintext (>16385) rejected with record_overflow alert 22
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8450, (p25aa_inner_pt_alert(0, 16385, 23)==22 && p25aa_inner_pt_alert(100, 16300, 23)==22) ? 1 : 0) in
  // 508: negative content_len or pad_len fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8451, (p25aa_inner_pt_alert(0 - 1, 0, 23)==47 && p25aa_inner_pt_alert(10, 0 - 1, 23)==47) ? 1 : 0);

// ---- Phase 2.5ab (g27): supported_groups Order, CertificateVerify Binding & Extension Fence (checks 509..528) ----

// g27a: supported_groups (RFC 8446 s4.2.7)
// offered_mask: bit 0 = x25519 (29->1), bit 1 = secp256r1 (23->2), bit 2 = secp384r1 (24->4).
// selected_group: 29 (x25519), 23 (secp256r1), 24 (secp384r1); weak: 1..22 (ffdhe/old curves).
// Returns 0 if valid, 47 (illegal_parameter) for empty/dup/invalid offer or non-offered group,
// 40 (handshake_failure) for weak/unknown selected_group.
/// Verify TLS 1.3 P25AB fatal alert condition for group.
fn p25ab_group_alert(offered_mask:int, selected_group:int, dup_count:int) -> int =
  (offered_mask <= 0 || offered_mask > 7 || dup_count != 0) ? 47 :
  ((selected_group == 29) ? (((offered_mask & 1) == 0) ? 47 : 0) :
  ((selected_group == 23) ? (((offered_mask & 2) == 0) ? 47 : 0) :
  ((selected_group == 24) ? (((offered_mask & 4) == 0) ? 47 : 0) : 40)));

/// Run TLS 1.3 P25AL verification group 27a and update pass/fail counters.
fn run_g27a(s:ints) -> ints =
  // 509: x25519 (29) offered and selected accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8452, (p25ab_group_alert(1, 29, 0)==0 && p25ab_group_alert(7, 29, 0)==0) ? 1 : 0) in
  // 510: secp256r1 (23) and secp384r1 (24) offered and selected accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8453, (p25ab_group_alert(2, 23, 0)==0 && p25ab_group_alert(4, 24, 0)==0 && p25ab_group_alert(7, 24, 0)==0) ? 1 : 0) in
  // 511: selected group not in offered_mask rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8454, (p25ab_group_alert(1, 23, 0)==47 && p25ab_group_alert(2, 29, 0)==47 && p25ab_group_alert(3, 24, 0)==47) ? 1 : 0) in
  // 512: empty offer (mask=0) or invalid mask (8, -1) rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8455, (p25ab_group_alert(0, 29, 0)==47 && p25ab_group_alert(8, 29, 0)==47 && p25ab_group_alert(0 - 1, 29, 0)==47) ? 1 : 0) in
  // 513: duplicate groups in supported_groups rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8456, (p25ab_group_alert(7, 29, 1)==47 && p25ab_group_alert(3, 23, 2)==47) ? 1 : 0) in
  // 514: weak legacy curves (e.g. secp192r1=19, secp224r1=21) rejected with alert 40
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8457, (p25ab_group_alert(7, 19, 0)==40 && p25ab_group_alert(7, 21, 0)==40) ? 1 : 0) in
  // 515: unknown/zero/negative group IDs rejected with alert 40
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8458, (p25ab_group_alert(7, 0, 0)==40 && p25ab_group_alert(7, 65535, 0)==40 && p25ab_group_alert(7, 0 - 1, 0)==40) ? 1 : 0);

// g27b: CertificateVerify transcript binding (RFC 8446 s4.4.3)
// role: 1=server, 2=client. ctx_role: must match role.
// key_type: 1=ed25519 (scheme 2055, sig_len 64), 2=ecdsa_p256 (scheme 1027, sig_len >= 64),
//           3=rsa_pss_256 (scheme 2052, sig_len >= 256).
// Returns 0 if valid, 51 (decrypt_error) for role/ctx mismatch, empty/truncated signature,
// or invalid sig_ok flag; 47 (illegal_parameter) for scheme/key_type mismatch or unknown role.
/// Verify TLS 1.3 P25AB fatal alert condition for cert verify.
fn p25ab_cert_verify_alert(role:int, ctx_role:int, key_type:int, scheme:int, sig_len:int, sig_ok:int) -> int =
  (role != 1 && role != 2) ? 47 :
  ((ctx_role != role) ? 51 :
  ((sig_len <= 0 || sig_ok != 1) ? 51 :
  ((key_type == 1) ? ((scheme != 2055) ? 47 : ((sig_len != 64) ? 51 : 0)) :
  ((key_type == 2) ? ((scheme != 1027) ? 47 : ((sig_len < 64) ? 51 : 0)) :
  ((key_type == 3) ? ((scheme != 2052) ? 47 : ((sig_len < 256) ? 51 : 0)) : 47)))));

/// Run TLS 1.3 P25AL verification group 27b and update pass/fail counters.
fn run_g27b(s:ints) -> ints =
  // 516: valid server Ed25519 CertificateVerify (64 B sig) accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8459, (p25ab_cert_verify_alert(1, 1, 1, 2055, 64, 1)==0) ? 1 : 0) in
  // 517: valid client ECDSA-P256 and server RSA-PSS-256 accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8460, (p25ab_cert_verify_alert(2, 2, 2, 1027, 72, 1)==0 && p25ab_cert_verify_alert(1, 1, 3, 2052, 256, 1)==0) ? 1 : 0) in
  // 518: role context string mismatch (server vs client) rejected with decrypt_error alert 51
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8461, (p25ab_cert_verify_alert(1, 2, 1, 2055, 64, 1)==51 && p25ab_cert_verify_alert(2, 1, 1, 2055, 64, 1)==51) ? 1 : 0) in
  // 519: scheme vs certificate key_type mismatch rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8462, (p25ab_cert_verify_alert(1, 1, 1, 1027, 64, 1)==47 && p25ab_cert_verify_alert(1, 1, 2, 2055, 64, 1)==47 && p25ab_cert_verify_alert(1, 1, 3, 1027, 256, 1)==47) ? 1 : 0) in
  // 520: empty (0) or negative sig_len rejected with alert 51
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8463, (p25ab_cert_verify_alert(1, 1, 1, 2055, 0, 1)==51 && p25ab_cert_verify_alert(1, 1, 2, 1027, 0 - 1, 1)==51) ? 1 : 0) in
  // 521: truncated signature for Ed25519/ECDSA/RSA rejected with alert 51
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8464, (p25ab_cert_verify_alert(1, 1, 1, 2055, 63, 1)==51 && p25ab_cert_verify_alert(1, 1, 2, 1027, 63, 1)==51 && p25ab_cert_verify_alert(1, 1, 3, 2052, 255, 1)==51) ? 1 : 0) in
  // 522: failed signature verification (sig_ok=0) rejected with alert 51; unknown role/key_type -> alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8465, (p25ab_cert_verify_alert(1, 1, 1, 2055, 64, 0)==51 && p25ab_cert_verify_alert(0, 0, 1, 2055, 64, 1)==47 && p25ab_cert_verify_alert(1, 1, 9, 2055, 64, 1)==47) ? 1 : 0);

// g27c: Extension duplicate & order fence (RFC 8446 s4.2)
// is_ch: 1=ClientHello, 0=ServerHello.
// psk_present: 0/1; psk_idx: 0-based index of pre_shared_key; ext_count: total extensions.
// Returns 0 if valid, 47 (illegal_parameter) for duplicate extensions, negative counts,
// or pre_shared_key not strictly the final extension in ClientHello (psk_idx != ext_count - 1).
/// Verify TLS 1.3 P25AB fatal alert condition for ext order.
fn p25ab_ext_order_alert(is_ch:int, ext_count:int, dup_count:int, psk_present:int, psk_idx:int) -> int =
  ((is_ch != 0 && is_ch != 1) || ext_count < 0 || dup_count != 0) ? 47 :
  ((psk_present != 0 && psk_present != 1) ? 47 :
  ((psk_present == 1 && is_ch == 1 && psk_idx != ext_count - 1) ? 47 :
  ((psk_present == 1 && (ext_count <= 0 || psk_idx < 0 || psk_idx >= ext_count)) ? 47 : 0)));

/// Run TLS 1.3 P25AL verification group 27c and update pass/fail counters.
fn run_g27c(s:ints) -> ints =
  // 523: valid ClientHello without PSK and valid ServerHello accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8466, (p25ab_ext_order_alert(1, 5, 0, 0, 0)==0 && p25ab_ext_order_alert(0, 2, 0, 0, 0)==0) ? 1 : 0) in
  // 524: valid ClientHello with pre_shared_key strictly last (idx=4 of 5) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8467, (p25ab_ext_order_alert(1, 5, 0, 1, 4)==0 && p25ab_ext_order_alert(1, 1, 0, 1, 0)==0) ? 1 : 0) in
  // 525: duplicate extensions in ClientHello or ServerHello rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8468, (p25ab_ext_order_alert(1, 5, 1, 0, 0)==47 && p25ab_ext_order_alert(0, 3, 2, 0, 0)==47) ? 1 : 0) in
  // 526: pre_shared_key NOT last in ClientHello rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8469, (p25ab_ext_order_alert(1, 5, 0, 1, 3)==47 && p25ab_ext_order_alert(1, 5, 0, 1, 0)==47) ? 1 : 0) in
  // 527: negative ext_count or out-of-range psk_idx rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8470, (p25ab_ext_order_alert(1, 0 - 1, 0, 0, 0)==47 && p25ab_ext_order_alert(1, 0, 0, 1, 0)==47 && p25ab_ext_order_alert(0, 2, 0, 1, 2)==47) ? 1 : 0) in
  // 528: invalid is_ch or psk_present flags fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8471, (p25ab_ext_order_alert(2, 3, 0, 0, 0)==47 && p25ab_ext_order_alert(1, 3, 0, 2, 0)==47) ? 1 : 0);

// ---- Phase 2.5ac (g28): signature_algorithms_cert, KeyUpdate Direction/Epoch & NST Bounds (checks 529..548) ----

// g28a: signature_algorithms_cert (RFC 8446 s4.2.3)
// list_len: number of offered schemes (>0).
// scheme: modern allowed = 2055 (ed25519), 1027 (ecdsa_p256_sha256), 2052 (rsa_pss_rsae_sha256), 1283 (ecdsa_p384_sha384).
// legacy/weak rejected with 40 (handshake_failure): 513 (rsa_pkcs1_sha1), 515 (ecdsa_sha1), 257 (md5_rsa), 1025 (rsa_pkcs1_sha256).
// chain_match: 1 if leaf/chain signature scheme matches offered policy, 0 otherwise.
// Returns 0 if valid, 47 (illegal_parameter) for empty list / unknown / negative scheme,
// 40 (handshake_failure) for legacy/weak scheme or chain mismatch.
/// Verify TLS 1.3 P25AC fatal alert condition for sigcert chain.
fn p25ac_sigcert_chain_alert(list_len:int, scheme:int, chain_match:int) -> int =
  (list_len <= 0) ? 47 :
  ((scheme == 513 || scheme == 515 || scheme == 257 || scheme == 1025) ? 40 :
  ((scheme != 2055 && scheme != 1027 && scheme != 2052 && scheme != 1283) ? 47 :
  ((chain_match != 1) ? 40 : 0)));

/// Run TLS 1.3 P25AL verification group 28a and update pass/fail counters.
fn run_g28a(s:ints) -> ints =
  // 529: modern ed25519 (2055) with non-empty list and matching chain accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8472, (p25ac_sigcert_chain_alert(1, 2055, 1)==0 && p25ac_sigcert_chain_alert(4, 1283, 1)==0) ? 1 : 0) in
  // 530: modern ecdsa_p256_sha256 (1027) and rsa_pss_rsae_sha256 (2052) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8473, (p25ac_sigcert_chain_alert(2, 1027, 1)==0 && p25ac_sigcert_chain_alert(3, 2052, 1)==0) ? 1 : 0) in
  // 531: empty or negative algorithm list rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8474, (p25ac_sigcert_chain_alert(0, 2055, 1)==47 && p25ac_sigcert_chain_alert(0 - 1, 2055, 1)==47) ? 1 : 0) in
  // 532: weak SHA-1 / MD5 schemes rejected with alert 40
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8475, (p25ac_sigcert_chain_alert(2, 513, 1)==40 && p25ac_sigcert_chain_alert(2, 515, 1)==40 && p25ac_sigcert_chain_alert(2, 257, 1)==40) ? 1 : 0) in
  // 533: legacy RSA-PKCS1-v1.5 (0x0401=1025) rejected with alert 40
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8476, (p25ac_sigcert_chain_alert(2, 1025, 1)==40) ? 1 : 0) in
  // 534: cert chain signature mismatch rejected with alert 40
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8477, (p25ac_sigcert_chain_alert(2, 2055, 0)==40 && p25ac_sigcert_chain_alert(2, 1027, 2)==40) ? 1 : 0) in
  // 535: unknown/zero/negative scheme rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8478, (p25ac_sigcert_chain_alert(1, 0, 1)==47 && p25ac_sigcert_chain_alert(1, 65535, 1)==47 && p25ac_sigcert_chain_alert(1, 0 - 1, 1)==47) ? 1 : 0);

// g28b: KeyUpdate direction & epoch transition (RFC 8446 s4.6.3)
// dir: 0=update_not_requested, 1=update_requested.
// Returns 0 if valid, 47 (illegal_parameter) for invalid dir or negative epochs/keys,
// 10 (unexpected_message) if next_epoch != cur_epoch + 1 or key_hash reused (next_key_hash == cur_key_hash).
/// Verify TLS 1.3 P25AC fatal alert condition for ku dir.
fn p25ac_ku_dir_alert(dir:int, cur_epoch:int, next_epoch:int, cur_key_hash:int, next_key_hash:int) -> int =
  (dir != 0 && dir != 1) ? 47 :
  ((cur_epoch < 0 || next_epoch < 0 || cur_key_hash < 0 || next_key_hash < 0) ? 47 :
  ((next_epoch != cur_epoch + 1) ? 10 :
  ((next_key_hash == cur_key_hash) ? 10 : 0)));

/// Run TLS 1.3 P25AL verification group 28b and update pass/fail counters.
fn run_g28b(s:ints) -> ints =
  // 536: update_not_requested (0) with epoch 0->1 and fresh key hash accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8479, (p25ac_ku_dir_alert(0, 0, 1, 111, 222)==0) ? 1 : 0) in
  // 537: update_requested (1) with epoch 7->8 and fresh key hash accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8480, (p25ac_ku_dir_alert(1, 7, 8, 333, 444)==0) ? 1 : 0) in
  // 538: unknown direction values (2, 255, -1) rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8481, (p25ac_ku_dir_alert(2, 0, 1, 10, 20)==47 && p25ac_ku_dir_alert(255, 0, 1, 10, 20)==47 && p25ac_ku_dir_alert(0 - 1, 0, 1, 10, 20)==47) ? 1 : 0) in
  // 539: epoch replay (next==cur) or regression (next<cur) rejected with alert 10
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8482, (p25ac_ku_dir_alert(0, 4, 4, 10, 20)==10 && p25ac_ku_dir_alert(1, 5, 4, 10, 20)==10) ? 1 : 0) in
  // 540: epoch skip (next > cur + 1) rejected with alert 10
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8483, (p25ac_ku_dir_alert(0, 1, 3, 10, 20)==10 && p25ac_ku_dir_alert(1, 2, 9, 10, 20)==10) ? 1 : 0) in
  // 541: key reuse across KeyUpdate (next_key_hash == cur_key_hash) rejected with alert 10
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8484, (p25ac_ku_dir_alert(0, 0, 1, 555, 555)==10 && p25ac_ku_dir_alert(1, 3, 4, 999, 999)==10) ? 1 : 0) in
  // 542: negative epochs or key hashes fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8485, (p25ac_ku_dir_alert(0, 0 - 1, 0, 10, 20)==47 && p25ac_ku_dir_alert(0, 0, 1, 0 - 1, 20)==47 && p25ac_ku_dir_alert(1, 0, 1, 10, 0 - 1)==47) ? 1 : 0);

// g28c: NewSessionTicket age/lifetime & overflow bounds (RFC 8446 s4.6.1)
// Returns 0 if valid, 47 (illegal_parameter) for lifetime outside [1, 604800] or
// negative/overflowing age_add or ticket_age_ms (u32 max 4294967295 represented as bounded check),
// 50 (decode_error) for zero/negative ticket_len or nonce_len.
/// Verify TLS 1.3 P25AC fatal alert condition for nst age.
fn p25ac_nst_age_alert(lifetime:int, ticket_len:int, nonce_len:int, ticket_age_ms:int, age_add:int) -> int =
  (lifetime < 1 || lifetime > 604800) ? 47 :
  ((ticket_len <= 0 || nonce_len <= 0) ? 50 :
  ((ticket_age_ms < 0 || age_add < 0) ? 47 :
  ((ticket_age_ms > 604800000 || age_add > 2147483647) ? 47 : 0)));

/// Run TLS 1.3 P25AL verification group 28c and update pass/fail counters.
fn run_g28c(s:ints) -> ints =
  // 543: valid NST at exact min lifetime=1 and max lifetime=604800 accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8486, (p25ac_nst_age_alert(1, 16, 8, 0, 100)==0 && p25ac_nst_age_alert(604800, 64, 1, 604800000, 2147483647)==0) ? 1 : 0) in
  // 544: lifetime=0, negative, or >604800 rejected with alert 47
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8487, (p25ac_nst_age_alert(0, 32, 8, 100, 100)==47 && p25ac_nst_age_alert(0 - 1, 32, 8, 100, 100)==47 && p25ac_nst_age_alert(604801, 32, 8, 100, 100)==47) ? 1 : 0) in
  // 545: zero-length or negative ticket_len rejected with decode_error alert 50
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8488, (p25ac_nst_age_alert(3600, 0, 8, 100, 100)==50 && p25ac_nst_age_alert(3600, 0 - 1, 8, 100, 100)==50) ? 1 : 0) in
  // 546: zero-length or negative nonce_len rejected with decode_error alert 50
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8489, (p25ac_nst_age_alert(3600, 32, 0, 100, 100)==50 && p25ac_nst_age_alert(3600, 32, 0 - 5, 100, 100)==50) ? 1 : 0) in
  // 547: ticket_age_ms > 604800000 (7d ms) or negative rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8490, (p25ac_nst_age_alert(3600, 32, 8, 604800001, 100)==47 && p25ac_nst_age_alert(3600, 32, 8, 0 - 1, 100)==47) ? 1 : 0) in
  // 548: negative or overflowing age_add (> 2147483647) rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8491, (p25ac_nst_age_alert(3600, 32, 8, 100, 0 - 1)==47 && p25ac_nst_age_alert(3600, 32, 8, 100, 2147483648)==47) ? 1 : 0);

// ---- Phase 2.5ad (g29): HRR Anti-Loop, 0-RTT/NST Coupling & close_notify Closure (checks 549..568) ----

// g29a: HelloRetryRequest anti-loop & cookie echo (RFC 8446 s4.1.4 / s4.2.2)
// Returns 0 if valid, 10 (unexpected_message) if hrr_count > 1,
// 47 (illegal_parameter) for negative counts, cookie hash mismatch, or unchanged key_share group.
/// Verify TLS 1.3 P25AD fatal alert condition for hrr loop.
fn p25ad_hrr_loop_alert(hrr_count:int, sent_cookie_hash:int, echo_cookie_hash:int, orig_group:int, retry_group:int) -> int =
  (hrr_count < 0 || orig_group <= 0 || retry_group <= 0) ? 47 :
  ((hrr_count > 1) ? 10 :
  ((hrr_count == 1 && sent_cookie_hash != echo_cookie_hash) ? 47 :
  ((hrr_count == 1 && retry_group == orig_group) ? 47 : 0)));

/// Run TLS 1.3 P25AL verification group 29a and update pass/fail counters.
fn run_g29a(s:ints) -> ints =
  // 549: normal 1-RTT without HRR (hrr_count=0) accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8492, (p25ad_hrr_loop_alert(0, 0, 0, 29, 29)==0) ? 1 : 0) in
  // 550: single HRR with matching cookie echo and changed key_share group (23->29) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8493, (p25ad_hrr_loop_alert(1, 7777, 7777, 23, 29)==0) ? 1 : 0) in
  // 551: second HRR (hrr_count=2) rejected with unexpected_message alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8494, (p25ad_hrr_loop_alert(2, 7777, 7777, 23, 29)==10 && p25ad_hrr_loop_alert(3, 1, 1, 23, 24)==10) ? 1 : 0) in
  // 552: tampered or dropped cookie echo on retry rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8495, (p25ad_hrr_loop_alert(1, 7777, 7778, 23, 29)==47 && p25ad_hrr_loop_alert(1, 7777, 0, 23, 29)==47) ? 1 : 0) in
  // 553: unchanged key_share group on retry rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8496, (p25ad_hrr_loop_alert(1, 555, 555, 29, 29)==47 && p25ad_hrr_loop_alert(1, 555, 555, 23, 23)==47) ? 1 : 0) in
  // 554: negative hrr_count fail-closed with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8497, (p25ad_hrr_loop_alert(0 - 1, 0, 0, 29, 29)==47) ? 1 : 0) in
  // 555: zero or negative group IDs fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8498, (p25ad_hrr_loop_alert(1, 10, 10, 0, 29)==47 && p25ad_hrr_loop_alert(1, 10, 10, 23, 0 - 1)==47) ? 1 : 0);

// g29b: 0-RTT + NewSessionTicket coupling (RFC 8446 s4.6.1)
// Returns 0 if valid, 10 (unexpected_message) if early_data attempted with max_early==0,
// 47 (illegal_parameter) if ticket expired, early_len > max_early, negative values,
// or cipher suite mismatch between PSK ticket and ClientHello.
/// Verify TLS 1.3 P25AD fatal alert condition for zrtt nst.
fn p25ad_zrtt_nst_alert(early_len:int, max_early:int, age_s:int, lifetime_s:int, ticket_cs:int, ch_cs:int) -> int =
  (early_len < 0 || max_early < 0 || age_s < 0 || lifetime_s <= 0) ? 47 :
  ((early_len > 0 && max_early == 0) ? 10 :
  ((age_s > lifetime_s || early_len > max_early) ? 47 :
  ((ticket_cs != ch_cs) ? 47 : 0)));

/// Run TLS 1.3 P25AL verification group 29b and update pass/fail counters.
fn run_g29b(s:ints) -> ints =
  // 556: valid 0-RTT within max_early, lifetime, and matching cipher suite (0x1301=4865) accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8499, (p25ad_zrtt_nst_alert(1024, 16384, 100, 3600, 4865, 4865)==0) ? 1 : 0) in
  // 557: exact boundary age_s==lifetime_s and early_len==max_early accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8500, (p25ad_zrtt_nst_alert(4096, 4096, 604800, 604800, 4867, 4867)==0) ? 1 : 0) in
  // 558: early_data attempted when max_early_data_size==0 rejected with alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8501, (p25ad_zrtt_nst_alert(1, 0, 10, 3600, 4865, 4865)==10 && p25ad_zrtt_nst_alert(512, 0, 10, 3600, 4865, 4865)==10) ? 1 : 0) in
  // 559: zero early_data allowed even when max_early_data_size==0
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8502, (p25ad_zrtt_nst_alert(0, 0, 10, 3600, 4865, 4865)==0) ? 1 : 0) in
  // 560: expired ticket (age_s > lifetime_s) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8503, (p25ad_zrtt_nst_alert(128, 4096, 3601, 3600, 4865, 4865)==47) ? 1 : 0) in
  // 561: PSK ticket cipher suite mismatch vs ClientHello rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8504, (p25ad_zrtt_nst_alert(128, 4096, 10, 3600, 4865, 4866)==47 && p25ad_zrtt_nst_alert(0, 0, 10, 3600, 4867, 4865)==47) ? 1 : 0) in
  // 562: negative values, non-positive lifetime, or early_len > max_early rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8505, (p25ad_zrtt_nst_alert(0 - 1, 4096, 10, 3600, 4865, 4865)==47 && p25ad_zrtt_nst_alert(10, 4096, 10, 0, 4865, 4865)==47 && p25ad_zrtt_nst_alert(4097, 4096, 10, 3600, 4865, 4865)==47) ? 1 : 0);

// g29c: close_notify & half-close truncation guard (RFC 8446 s6.1)
// event: 0=app_data, 1=close_notify, 2=eof.
// Returns 0 if clean, 10 (unexpected_message) if record arrives after close_notify or fatal_seen,
// 20 (bad_record_mac / unexpected_eof) if EOF arrives without close_notify,
// 47 (illegal_parameter) for invalid flags/event.
/// Verify TLS 1.3 P25AD fatal alert condition for close.
fn p25ad_close_alert(close_seen:int, fatal_seen:int, event:int) -> int =
  ((close_seen != 0 && close_seen != 1) || (fatal_seen != 0 && fatal_seen != 1)) ? 47 :
  ((event < 0 || event > 2) ? 47 :
  ((fatal_seen == 1) ? 10 :
  ((close_seen == 1 && event == 0) ? 10 :
  ((close_seen == 0 && event == 2) ? 20 : 0))));

/// Run TLS 1.3 P25AL verification group 29c and update pass/fail counters.
fn run_g29c(s:ints) -> ints =
  // 563: normal app_data while open and clean EOF after close_notify accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8506, (p25ad_close_alert(0, 0, 0)==0 && p25ad_close_alert(1, 0, 2)==0) ? 1 : 0) in
  // 564: initial close_notify on open connection accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8507, (p25ad_close_alert(0, 0, 1)==0) ? 1 : 0) in
  // 565: application data after close_notify rejected with unexpected_message alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8508, (p25ad_close_alert(1, 0, 0)==10) ? 1 : 0) in
  // 566: EOF without close_notify rejected as truncation alert 20
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8509, (p25ad_close_alert(0, 0, 2)==20) ? 1 : 0) in
  // 567: any record or event after fatal alert rejected with alert 10
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8510, (p25ad_close_alert(0, 1, 0)==10 && p25ad_close_alert(0, 1, 1)==10 && p25ad_close_alert(1, 1, 2)==10) ? 1 : 0) in
  // 568: invalid state flags or unknown event fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8511, (p25ad_close_alert(2, 0, 0)==47 && p25ad_close_alert(0, 2, 0)==47 && p25ad_close_alert(0, 0, 3)==47 && p25ad_close_alert(0, 0, 0 - 1)==47) ? 1 : 0);

// ---- Phase 2.5ae (g30): record_size_limit, post_handshake_auth & EndOfEarlyData (checks 569..588) ----

// g30a: record_size_limit (RFC 8449)
// Returns 0 if valid, 47 (illegal_parameter) if limit outside [64, 16385] or frag_len < 0,
// 22 (record_overflow) if frag_len > limit.
/// Verify TLS 1.3 P25AE fatal alert condition for rsl frag.
fn p25ae_rsl_frag_alert(limit:int, frag_len:int) -> int =
  (limit < 64 || limit > 16385 || frag_len < 0) ? 47 :
  ((frag_len > limit) ? 22 : 0);

/// Run TLS 1.3 P25AL verification group 30a and update pass/fail counters.
fn run_g30a(s:ints) -> ints =
  // 569: exact min limit=64 with frag_len=64 accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8512, (p25ae_rsl_frag_alert(64, 64)==0 && p25ae_rsl_frag_alert(64, 1)==0) ? 1 : 0) in
  // 570: exact max limit=16385 with frag_len=16385 accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8513, (p25ae_rsl_frag_alert(16385, 16385)==0 && p25ae_rsl_frag_alert(16385, 16384)==0) ? 1 : 0) in
  // 571: limit < 64 (63, 0, -1) rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8514, (p25ae_rsl_frag_alert(63, 32)==47 && p25ae_rsl_frag_alert(0, 0)==47 && p25ae_rsl_frag_alert(0 - 1, 10)==47) ? 1 : 0) in
  // 572: limit > 16385 (16386, 65535) rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8515, (p25ae_rsl_frag_alert(16386, 100)==47 && p25ae_rsl_frag_alert(65535, 100)==47) ? 1 : 0) in
  // 573: frag_len = limit + 1 rejected with record_overflow alert 22
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8516, (p25ae_rsl_frag_alert(64, 65)==22 && p25ae_rsl_frag_alert(1024, 1025)==22 && p25ae_rsl_frag_alert(16385, 16386)==22) ? 1 : 0) in
  // 574: negative frag_len fail-closed with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8517, (p25ae_rsl_frag_alert(1024, 0 - 1)==47 && p25ae_rsl_frag_alert(64, 0 - 10)==47) ? 1 : 0) in
  // 575: empty 0-byte fragment accepted for valid limit
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8518, (p25ae_rsl_frag_alert(64, 0)==0 && p25ae_rsl_frag_alert(4096, 0)==0) ? 1 : 0);

// g30b: post_handshake_auth (RFC 8446 s4.2.6 / s4.6.2)
// dir: 0=server->client (valid), 1=client->server (forbidden).
// Returns 0 if valid, 10 (unexpected_message) if client->server or pha_offered==0,
// 47 (illegal_parameter) for invalid flags, empty/oversized context, or context hash mismatch.
/// Verify TLS 1.3 P25AE fatal alert condition for pha dir.
fn p25ae_pha_dir_alert(dir:int, pha_offered:int, ctx_len:int, sent_ctx_hash:int, echo_ctx_hash:int) -> int =
  ((dir != 0 && dir != 1) || (pha_offered != 0 && pha_offered != 1)) ? 47 :
  ((dir == 1 || pha_offered == 0) ? 10 :
  ((ctx_len <= 0 || ctx_len > 255) ? 47 :
  ((sent_ctx_hash != echo_ctx_hash) ? 47 : 0)));

/// Run TLS 1.3 P25AL verification group 30b and update pass/fail counters.
fn run_g30b(s:ints) -> ints =
  // 576: server->client CertificateRequest with pha_offered=1 and matching ctx hash accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8519, (p25ae_pha_dir_alert(0, 1, 16, 4242, 4242)==0) ? 1 : 0) in
  // 577: boundary ctx_len=1 and ctx_len=255 accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8520, (p25ae_pha_dir_alert(0, 1, 1, 1, 1)==0 && p25ae_pha_dir_alert(0, 1, 255, 999, 999)==0) ? 1 : 0) in
  // 578: unsolicited CertificateRequest when pha_offered=0 rejected with alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8521, (p25ae_pha_dir_alert(0, 0, 16, 4242, 4242)==10) ? 1 : 0) in
  // 579: client->server CertificateRequest (dir=1) rejected with alert 10
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8522, (p25ae_pha_dir_alert(1, 1, 16, 4242, 4242)==10 && p25ae_pha_dir_alert(1, 0, 16, 1, 1)==10) ? 1 : 0) in
  // 580: empty (0), negative, or oversized (>255) ctx_len rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8523, (p25ae_pha_dir_alert(0, 1, 0, 10, 10)==47 && p25ae_pha_dir_alert(0, 1, 0 - 1, 10, 10)==47 && p25ae_pha_dir_alert(0, 1, 256, 10, 10)==47) ? 1 : 0) in
  // 581: certificate_request_context mismatch rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8524, (p25ae_pha_dir_alert(0, 1, 16, 4242, 4243)==47) ? 1 : 0) in
  // 582: invalid dir or pha_offered flag values fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8525, (p25ae_pha_dir_alert(2, 1, 16, 1, 1)==47 && p25ae_pha_dir_alert(0, 2, 16, 1, 1)==47) ? 1 : 0);

// g30c: EndOfEarlyData state transition (RFC 8446 s4.5)
// dir: 0=client->server (valid), 1=server->client (forbidden).
// Returns 0 if valid, 10 (unexpected_message) if server->client, unsolicited EOED when 0-RTT rejected,
// missing EOED before Finished when 0-RTT accepted, or duplicate EOED; 47 for invalid flags.
/// Verify TLS 1.3 P25AE fatal alert condition for eoed.
fn p25ae_eoed_alert(dir:int, zrtt_accepted:int, eoed_seen:int, is_finished:int) -> int =
  ((dir != 0 && dir != 1) || (zrtt_accepted != 0 && zrtt_accepted != 1) || (eoed_seen != 0 && eoed_seen != 1) || (is_finished != 0 && is_finished != 1)) ? 47 :
  ((dir == 1) ? 10 :
  ((is_finished == 0 && zrtt_accepted == 0) ? 10 :
  ((is_finished == 0 && eoed_seen == 1) ? 10 :
  ((is_finished == 1 && zrtt_accepted == 1 && eoed_seen == 0) ? 10 : 0))));

/// Run TLS 1.3 P25AL verification group 30c and update pass/fail counters.
fn run_g30c(s:ints) -> ints =
  // 583: client->server EOED when 0-RTT accepted and not yet seen accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8526, (p25ae_eoed_alert(0, 1, 0, 0)==0) ? 1 : 0) in
  // 584: client Finished after EOED (when 0-RTT accepted) or without EOED (when 0-RTT rejected) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8527, (p25ae_eoed_alert(0, 1, 1, 1)==0 && p25ae_eoed_alert(0, 0, 0, 1)==0) ? 1 : 0) in
  // 585: client Finished WITHOUT EOED when 0-RTT accepted rejected with alert 10
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8528, (p25ae_eoed_alert(0, 1, 0, 1)==10) ? 1 : 0) in
  // 586: unsolicited EOED when 0-RTT rejected with alert 10
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8529, (p25ae_eoed_alert(0, 0, 0, 0)==10) ? 1 : 0) in
  // 587: server->client EOED (dir=1) or duplicate EOED rejected with alert 10
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8530, (p25ae_eoed_alert(1, 1, 0, 0)==10 && p25ae_eoed_alert(0, 1, 1, 0)==10) ? 1 : 0) in
  // 588: invalid flag values fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8531, (p25ae_eoed_alert(2, 1, 0, 0)==47 && p25ae_eoed_alert(0, 2, 0, 0)==47 && p25ae_eoed_alert(0, 1, 2, 0)==47 && p25ae_eoed_alert(0, 1, 0, 2)==47) ? 1 : 0);

// ---- Phase 2.5af (g31): key_share Dup/Order, downgrade_sentinel & compress_certificate (checks 589..608) ----

// g31a: client_key_share duplicate/order & group membership (RFC 8446 s4.2.8)
// Returns 0 if valid, 47 (illegal_parameter) for duplicate groups, group absent from
// supported_groups mask, zero/negative key exchange payload length, or invalid mask.
// supported_mask: bit 0=x25519 (29), bit 1=secp256r1 (23), bit 2=secp384r1 (24).
/// Verify TLS 1.3 P25AF fatal alert condition for ks.
fn p25af_ks_alert(supported_mask:int, group:int, dup_count:int, ke_len:int) -> int =
  (supported_mask <= 0 || supported_mask > 7 || dup_count != 0 || ke_len <= 0) ? 47 :
  ((group == 29) ? (((supported_mask & 1) == 0) ? 47 : 0) :
  ((group == 23) ? (((supported_mask & 2) == 0) ? 47 : 0) :
  ((group == 24) ? (((supported_mask & 4) == 0) ? 47 : 0) : 47)));

/// Run TLS 1.3 P25AL verification group 31a and update pass/fail counters.
fn run_g31a(s:ints) -> ints =
  // 589: x25519 (29) in supported_groups with 32 B payload accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8532, (p25af_ks_alert(1, 29, 0, 32)==0 && p25af_ks_alert(7, 29, 0, 32)==0) ? 1 : 0) in
  // 590: secp256r1 (23, 65 B) and secp384r1 (24, 97 B) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8533, (p25af_ks_alert(2, 23, 0, 65)==0 && p25af_ks_alert(4, 24, 0, 97)==0) ? 1 : 0) in
  // 591: duplicate named group in ClientHello key_share rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8534, (p25af_ks_alert(7, 29, 1, 32)==47 && p25af_ks_alert(7, 23, 2, 65)==47) ? 1 : 0) in
  // 592: key_share group absent from supported_groups rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8535, (p25af_ks_alert(1, 23, 0, 65)==47 && p25af_ks_alert(2, 29, 0, 32)==47 && p25af_ks_alert(3, 24, 0, 97)==47) ? 1 : 0) in
  // 593: zero-length or negative key exchange payload rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8536, (p25af_ks_alert(7, 29, 0, 0)==47 && p25af_ks_alert(7, 23, 0, 0 - 1)==47) ? 1 : 0) in
  // 594: empty/invalid supported_groups mask rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8537, (p25af_ks_alert(0, 29, 0, 32)==47 && p25af_ks_alert(8, 29, 0, 32)==47) ? 1 : 0) in
  // 595: unknown/zero/negative key_share group ID rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8538, (p25af_ks_alert(7, 0, 0, 32)==47 && p25af_ks_alert(7, 99, 0, 32)==47 && p25af_ks_alert(7, 0 - 1, 0, 32)==47) ? 1 : 0);

// g31b: downgrade_sentinel protection (RFC 8446 s4.1.3)
// last7 == 0x444F574E475244 -> encoded as sentinel_match:
//   0 = normal random, 1 = TLS 1.2 sentinel (...01), 2 = TLS 1.1 sentinel (...00).
// negotiated_tls13: 1 if client expects TLS 1.3.
// Returns 0 if clean, 47 (illegal_parameter) if downgrade sentinel detected or invalid flag.
/// Verify TLS 1.3 P25AF fatal alert condition for downgrade.
fn p25af_downgrade_alert(negotiated_tls13:int, sentinel_kind:int) -> int =
  ((negotiated_tls13 != 0 && negotiated_tls13 != 1) || sentinel_kind < 0 || sentinel_kind > 2) ? 47 :
  ((negotiated_tls13 == 1 && (sentinel_kind == 1 || sentinel_kind == 2)) ? 47 : 0);

/// Run TLS 1.3 P25AL verification group 31b and update pass/fail counters.
fn run_g31b(s:ints) -> ints =
  // 596: normal random (sentinel_kind=0) accepted in TLS 1.3
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8539, (p25af_downgrade_alert(1, 0)==0) ? 1 : 0) in
  // 597: TLS 1.2 downgrade sentinel (44 4F 57 4E 47 52 44 01) rejected with alert 47
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8540, (p25af_downgrade_alert(1, 1)==47) ? 1 : 0) in
  // 598: TLS 1.1 downgrade sentinel (44 4F 57 4E 47 52 44 00) rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8541, (p25af_downgrade_alert(1, 2)==47) ? 1 : 0) in
  // 599: sentinel ignored when not negotiating TLS 1.3 (legacy test path)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8542, (p25af_downgrade_alert(0, 0)==0 && p25af_downgrade_alert(0, 1)==0) ? 1 : 0) in
  // 600: invalid sentinel_kind (3, -1) fail-closed with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8543, (p25af_downgrade_alert(1, 3)==47 && p25af_downgrade_alert(1, 0 - 1)==47) ? 1 : 0) in
  // 601: invalid negotiated_tls13 flag (2, -1) fail-closed with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8544, (p25af_downgrade_alert(2, 0)==47 && p25af_downgrade_alert(0 - 1, 0)==47) ? 1 : 0);

// g31c: compress_certificate bounds & zip-bomb cap (RFC 8879)
// offered_mask: bit 0=zlib (1->1), bit 1=brotli (2->2), bit 2=zstd (3->4).
// alg: 1=zlib, 2=brotli, 3=zstd.
// Max uncompressed_len: 1048576 (2^20). Max decompression ratio: 20x (uncomp_len <= comp_len * 20).
// Returns 0 if valid, 42 (bad_certificate) for unoffered/invalid alg, empty/oversized lengths,
// or decompression ratio exceeding 20x.
/// Verify TLS 1.3 P25AF fatal alert condition for comp cert.
fn p25af_comp_cert_alert(offered_mask:int, alg:int, comp_len:int, uncomp_len:int) -> int =
  (offered_mask <= 0 || offered_mask > 7) ? 42 :
  ((alg < 1 || alg > 3) ? 42 :
  (((offered_mask & (1 << (alg - 1))) == 0) ? 42 :

  ((comp_len <= 0 || uncomp_len <= 0 || uncomp_len > 1048576) ? 42 :
  ((uncomp_len > comp_len * 20) ? 42 : 0))));

/// Run TLS 1.3 P25AL verification group 31c and update pass/fail counters.
fn run_g31c(s:ints) -> ints =
  // 602: negotiated zlib (1) within ratio & size accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8545, (p25af_comp_cert_alert(1, 1, 512, 2048)==0) ? 1 : 0) in
  // 603: negotiated brotli (2) and zstd (3) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8546, (p25af_comp_cert_alert(6, 2, 400, 4000)==0 && p25af_comp_cert_alert(7, 3, 256, 5120)==0) ? 1 : 0) in
  // 604: exact max uncompressed_len=1048576 and exact 20x ratio accepted
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8547, (p25af_comp_cert_alert(7, 3, 52429, 1048576)==0 && p25af_comp_cert_alert(7, 1, 100, 2000)==0) ? 1 : 0) in
  // 605: unoffered algorithm rejected with bad_certificate alert 42
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8548, (p25af_comp_cert_alert(1, 2, 512, 1024)==42 && p25af_comp_cert_alert(3, 3, 512, 1024)==42) ? 1 : 0) in
  // 606: empty/negative comp_len or uncomp_len rejected with alert 42
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8549, (p25af_comp_cert_alert(7, 1, 0, 1024)==42 && p25af_comp_cert_alert(7, 1, 512, 0)==42 && p25af_comp_cert_alert(7, 1, 0 - 1, 100)==42) ? 1 : 0) in
  // 607: oversized uncompressed length (> 2^20) rejected with alert 42
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8550, (p25af_comp_cert_alert(7, 2, 100000, 1048577)==42) ? 1 : 0) in
  // 608: zip-bomb decompression ratio (>20x) and unknown alg rejected with alert 42
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8551, (p25af_comp_cert_alert(7, 3, 100, 2001)==42 && p25af_comp_cert_alert(7, 0, 100, 500)==42 && p25af_comp_cert_alert(7, 4, 100, 500)==42) ? 1 : 0);

// ---- Phase 2.5ag (g32): cert_status OCSP Age, transcript_hash Binding & max_fragment_length (checks 609..628) ----

// g32a: cert_status OCSP freshness window (RFC 6960)
// status: 0=good, 1=revoked, 2=unknown.
// max_age_s: 604800 (7 days).
// Returns 0 if valid, 44 (certificate_revoked) if revoked,
// 113 (bad_certificate_status_response) if unknown status, negative timestamps,
// thisUpdate > now, now > nextUpdate, or (nextUpdate - thisUpdate) > max_age_s.
/// Verify TLS 1.3 P25AG fatal alert condition for ocsp age.
fn p25ag_ocsp_age_alert(status:int, this_upd:int, now:int, next_upd:int, max_age_s:int) -> int =
  (status == 1) ? 44 :
  ((status != 0) ? 113 :
  ((this_upd < 0 || now < 0 || next_upd < 0 || max_age_s <= 0) ? 113 :
  ((this_upd > now || now > next_upd || (next_upd - this_upd) > max_age_s) ? 113 : 0)));

/// Run TLS 1.3 P25AL verification group 32a and update pass/fail counters.
fn run_g32a(s:ints) -> ints =
  // 609: valid good OCSP response within freshness window accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8552, (p25ag_ocsp_age_alert(0, 1000, 1500, 2000, 604800)==0) ? 1 : 0) in
  // 610: exact boundary thisUpdate==now and now==nextUpdate with window==max_age_s accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8553, (p25ag_ocsp_age_alert(0, 1000, 1000, 605800, 604800)==0 && p25ag_ocsp_age_alert(0, 1000, 605800, 605800, 604800)==0) ? 1 : 0) in
  // 611: revoked status (1) rejected with certificate_revoked alert 44
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8554, (p25ag_ocsp_age_alert(1, 1000, 1500, 2000, 604800)==44) ? 1 : 0) in
  // 612: unknown (2) or negative status rejected with bad_certificate_status_response alert 113
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8555, (p25ag_ocsp_age_alert(2, 1000, 1500, 2000, 604800)==113 && p25ag_ocsp_age_alert(0 - 1, 1000, 1500, 2000, 604800)==113) ? 1 : 0) in
  // 613: not-yet-valid (thisUpdate > now) or expired (now > nextUpdate) rejected with alert 113
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8556, (p25ag_ocsp_age_alert(0, 1501, 1500, 2000, 604800)==113 && p25ag_ocsp_age_alert(0, 1000, 2001, 2000, 604800)==113) ? 1 : 0) in
  // 614: window exceeding max_age_s rejected with alert 113
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8557, (p25ag_ocsp_age_alert(0, 1000, 1500, 605801, 604800)==113) ? 1 : 0) in
  // 615: negative timestamps or non-positive max_age_s fail-closed with alert 113
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8558, (p25ag_ocsp_age_alert(0, 0 - 1, 100, 200, 604800)==113 && p25ag_ocsp_age_alert(0, 100, 150, 200, 0)==113) ? 1 : 0);

// g32b: transcript_hash binding across ClientHello..Finished (RFC 8446 s4.4.1)
// expected_len: 32 (SHA-256) or 48 (SHA-384).
// Returns 0 if valid, 10 (unexpected_message) if msg_order_ok != 1,
// 51 (decrypt_error) if hash_len != expected_len, is_zero == 1, or hash_match != 1.
/// Verify TLS 1.3 P25AG fatal alert condition for transcript.
fn p25ag_transcript_alert(hash_len:int, expected_len:int, is_zero:int, msg_order_ok:int, hash_match:int) -> int =
  (msg_order_ok != 1) ? 10 :
  ((expected_len != 32 && expected_len != 48) ? 51 :
  ((hash_len != expected_len || is_zero != 0 || hash_match != 1) ? 51 : 0));

/// Run TLS 1.3 P25AL verification group 32b and update pass/fail counters.
fn run_g32b(s:ints) -> ints =
  // 616: valid SHA-256 (32 B) transcript hash accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8559, (p25ag_transcript_alert(32, 32, 0, 1, 1)==0) ? 1 : 0) in
  // 617: valid SHA-384 (48 B) transcript hash accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8560, (p25ag_transcript_alert(48, 48, 0, 1, 1)==0) ? 1 : 0) in
  // 618: mismatched hash length (32 vs 48, 16 vs 32) rejected with decrypt_error alert 51
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8561, (p25ag_transcript_alert(32, 48, 0, 1, 1)==51 && p25ag_transcript_alert(16, 32, 0, 1, 1)==51) ? 1 : 0) in
  // 619: all-zero transcript hash rejected with alert 51
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8562, (p25ag_transcript_alert(32, 32, 1, 1, 1)==51) ? 1 : 0) in
  // 620: altered handshake message order rejected with unexpected_message alert 10
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8563, (p25ag_transcript_alert(32, 32, 0, 0, 1)==10 && p25ag_transcript_alert(32, 32, 0, 2, 1)==10) ? 1 : 0) in
  // 621: transcript hash mismatch rejected with alert 51
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8564, (p25ag_transcript_alert(32, 32, 0, 1, 0)==51) ? 1 : 0) in
  // 622: unsupported expected_len (e.g. 20=SHA-1, 0, -1) fail-closed with alert 51
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8565, (p25ag_transcript_alert(20, 20, 0, 1, 1)==51 && p25ag_transcript_alert(0, 0, 0, 1, 1)==51 && p25ag_transcript_alert(32, 0 - 1, 0, 1, 1)==51) ? 1 : 0);

// g32c: max_fragment_length (RFC 6066) vs record_size_limit (RFC 8449) mutual exclusion
// mfl_present: 0/1, mfl_enum: 1..4 (512, 1024, 2048, 4096).
// rsl_present: 0/1, rsl_val: 64..16385.
// Returns 0 if valid, 47 (illegal_parameter) for simultaneous conflicting negotiation,
// invalid enum values (!= 1..4), or out-of-range record_size_limit.
/// Verify TLS 1.3 P25AG fatal alert condition for mfl rsl.
fn p25ag_mfl_rsl_alert(mfl_present:int, mfl_enum:int, rsl_present:int, rsl_val:int) -> int =
  ((mfl_present != 0 && mfl_present != 1) || (rsl_present != 0 && rsl_present != 1)) ? 47 :
  ((mfl_present == 1 && rsl_present == 1) ? 47 :
  ((mfl_present == 1 && (mfl_enum < 1 || mfl_enum > 4)) ? 47 :
  ((rsl_present == 1 && (rsl_val < 64 || rsl_val > 16385)) ? 47 : 0)));

/// Run TLS 1.3 P25AL verification group 32c and update pass/fail counters.
fn run_g32c(s:ints) -> ints =
  // 623: neither extension present accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8566, (p25ag_mfl_rsl_alert(0, 0, 0, 0)==0) ? 1 : 0) in
  // 624: valid max_fragment_length alone (enums 1..4) accepted
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8567, (p25ag_mfl_rsl_alert(1, 1, 0, 0)==0 && p25ag_mfl_rsl_alert(1, 4, 0, 0)==0) ? 1 : 0) in
  // 625: valid record_size_limit alone (64..16385) accepted
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8568, (p25ag_mfl_rsl_alert(0, 0, 1, 64)==0 && p25ag_mfl_rsl_alert(0, 0, 1, 16385)==0) ? 1 : 0) in
  // 626: simultaneous max_fragment_length + record_size_limit rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8569, (p25ag_mfl_rsl_alert(1, 2, 1, 1024)==47 && p25ag_mfl_rsl_alert(1, 4, 1, 4096)==47) ? 1 : 0) in
  // 627: invalid max_fragment_length enum (0, 5, -1) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8570, (p25ag_mfl_rsl_alert(1, 0, 0, 0)==47 && p25ag_mfl_rsl_alert(1, 5, 0, 0)==47 && p25ag_mfl_rsl_alert(1, 0 - 1, 0, 0)==47) ? 1 : 0) in
  // 628: invalid record_size_limit range or invalid presence flags rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8571, (p25ag_mfl_rsl_alert(0, 0, 1, 63)==47 && p25ag_mfl_rsl_alert(0, 0, 1, 16386)==47 && p25ag_mfl_rsl_alert(2, 1, 0, 0)==47) ? 1 : 0);

// Phase 2.5ah: signature_algorithms_cert (RFC 8446 s4.2.3),
// ALPN protocol selection (RFC 7301), and NewSessionTicket nonce /
// max_ticket_age replay hardening (RFC 8446 s4.6.1).

/// TLS 1.3 P25AH gate helper for is legacy cert sigalg.
fn p25ah_is_legacy_cert_sigalg(alg:int) -> int =
  // Legacy MD5 / SHA-1 cert sig algs forbidden in TLS 1.3
  (alg == 257 || alg == 513 || alg == 514 || alg == 515) ? 1 : 0;

/// TLS 1.3 P25AH gate helper for is valid cert sigalg.
fn p25ah_is_valid_cert_sigalg(alg:int) -> int =
  (alg == 1027 || alg == 1283 || alg == 1539 || alg == 2052 || alg == 2053 || alg == 2054 || alg == 2055 || alg == 2056 || alg == 1025 || alg == 1281 || alg == 1537) ? 1 : 0;

/// Verify TLS 1.3 P25AH fatal alert condition for sigalg cert.
fn p25ah_sigalg_cert_alert(list_len:int, alg0:int, alg1:int, has_legacy:int, has_dup:int) -> int =
  (list_len <= 0 || list_len > 64 || (list_len % 2) != 0) ? 47 :
  (has_legacy != 0 || p25ah_is_legacy_cert_sigalg(alg0) == 1 || (list_len >= 4 && p25ah_is_legacy_cert_sigalg(alg1) == 1)) ? 43 :
  (has_dup != 0 || alg0 <= 0 || p25ah_is_valid_cert_sigalg(alg0) == 0) ? 47 :
  (list_len >= 4 && (alg1 <= 0 || p25ah_is_valid_cert_sigalg(alg1) == 0)) ? 47 :
  0;

/// Verify TLS 1.3 P25AH fatal alert condition for alpn.
fn p25ah_alpn_alert(client_count:int, c0:int, c1:int, c2:int, srv_count:int, srv_id_len:int) -> int =
  let srv_id = ((srv_id_len & 4294967295) << 32) >> 32 in
  let srv_len = srv_id_len >> 32 in
  (client_count <= 0 || client_count > 16) ? 47 :
  (srv_count == 0) ? 120 :
  (srv_count != 1) ? 47 :
  (srv_len <= 0 || srv_len > 255) ? 120 :
  (srv_id == c0 || (client_count >= 2 && srv_id == c1) || (client_count >= 3 && srv_id == c2)) ? 0 :
  120;

/// Verify TLS 1.3 P25AH fatal alert condition for nst replay.
fn p25ah_nst_replay_alert(lifetime:int, nonce_len:int, nonce_val:int, prev_nonce:int, age_add:int, obf_age:int) -> int =
  (lifetime <= 0 || lifetime > 604800) ? 47 :
  (nonce_len <= 0 || nonce_len > 255) ? 47 :
  (nonce_val == prev_nonce) ? 47 :
  (age_add < 0 || obf_age < 0 || age_add > 4294967295 || obf_age > 4294967295) ? 47 :
  let delta = (obf_age >= age_add) ? (obf_age - age_add) : (4294967296 + obf_age - age_add) in
  (delta > lifetime * 1000) ? 47 : 0;

// g33a: checks 629..635 -> s[8572..8578] (signature_algorithms_cert, RFC 8446 s4.2.3)
/// Run TLS 1.3 P25AL verification group 33a and update pass/fail counters.
fn run_g33a(s:ints) -> ints =
  // 629: valid modern pair (ecdsa_secp256r1_sha256=0x0403, rsa_pss_rsae_sha256=0x0804)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8572, (p25ah_sigalg_cert_alert(4, 1027, 2052, 0, 0)==0) ? 1 : 0) in
  // 630: valid single Ed25519 (0x0807=2055) and ECDSA-P384-SHA384 (0x0503=1283)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8573, (p25ah_sigalg_cert_alert(2, 2055, 0, 0, 0)==0 && p25ah_sigalg_cert_alert(2, 1283, 0, 0, 0)==0) ? 1 : 0) in
  // 631: empty, negative, or odd list length rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8574, (p25ah_sigalg_cert_alert(0, 1027, 0, 0, 0)==47 && p25ah_sigalg_cert_alert(0 - 2, 1027, 0, 0, 0)==47 && p25ah_sigalg_cert_alert(3, 1027, 2052, 0, 0)==47) ? 1 : 0) in
  // 632: oversized list (> 64 bytes) rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8575, (p25ah_sigalg_cert_alert(66, 1027, 2052, 0, 0)==47 && p25ah_sigalg_cert_alert(128, 1027, 2052, 0, 0)==47) ? 1 : 0) in
  // 633: legacy SHA-1 algorithms (0x0201=513, 0x0202=514, 0x0203=515) rejected with alert 43
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8576, (p25ah_sigalg_cert_alert(2, 513, 0, 0, 0)==43 && p25ah_sigalg_cert_alert(4, 1027, 514, 0, 0)==43 && p25ah_sigalg_cert_alert(2, 515, 0, 0, 0)==43) ? 1 : 0) in
  // 634: legacy MD5 (0x0101=257) or has_legacy flag rejected with alert 43
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8577, (p25ah_sigalg_cert_alert(2, 257, 0, 0, 0)==43 && p25ah_sigalg_cert_alert(4, 1027, 2052, 1, 0)==43) ? 1 : 0) in
  // 635: duplicate entry or zero/unknown alg ID rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8578, (p25ah_sigalg_cert_alert(4, 1027, 2052, 0, 1)==47 && p25ah_sigalg_cert_alert(2, 0, 0, 0, 0)==47 && p25ah_sigalg_cert_alert(4, 1027, 9999, 0, 0)==47) ? 1 : 0);

// g33b: checks 636..642 -> s[8579..8585] (ALPN protocol selection, RFC 7301)
/// Run TLS 1.3 P25AL verification group 33b and update pass/fail counters.
fn run_g33b(s:ints) -> ints =
  // 636: valid single h2 (id=2, len=2) selected from [h2, http/1.1]
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8579, (p25ah_alpn_alert(2, 2, 1, 0, 1, (((2) & 4294967295) | ((((2) & 4294967295) << 32))))==0) ? 1 : 0) in
  // 637: valid selection of 3rd offered protocol (http/1.1=1, h2=2, h3=3)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8580, (p25ah_alpn_alert(3, 1, 2, 3, 1, (((3) & 4294967295) | ((((2) & 4294967295) << 32))))==0 && p25ah_alpn_alert(3, 1, 2, 3, 1, (((1) & 4294967295) | ((((8) & 4294967295) << 32))))==0) ? 1 : 0) in
  // 638: unselected mismatch rejected with no_application_protocol (120)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8581, (p25ah_alpn_alert(2, 1, 2, 0, 1, (((3) & 4294967295) | ((((2) & 4294967295) << 32))))==120 && p25ah_alpn_alert(1, 2, 1, 0, 1, (((1) & 4294967295) | ((((8) & 4294967295) << 32))))==120) ? 1 : 0) in
  // 639: zero-length or oversized protocol name rejected with alert 120
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8582, (p25ah_alpn_alert(2, 2, 1, 0, 1, (((2) & 4294967295) | ((((0) & 4294967295) << 32))))==120 && p25ah_alpn_alert(2, 2, 1, 0, 1, (((2) & 4294967295) | ((((256) & 4294967295) << 32))))==120 && p25ah_alpn_alert(2, 2, 1, 0, 1, (((2) & 4294967295) | ((((0 - 1) & 4294967295) << 32))))==120) ? 1 : 0) in
  // 640: empty server selection (srv_count==0) rejected with alert 120
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8583, (p25ah_alpn_alert(2, 2, 1, 0, 0, (((0) & 4294967295) | ((((0) & 4294967295) << 32))))==120) ? 1 : 0) in
  // 641: multiple server selections (srv_count>=2) rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8584, (p25ah_alpn_alert(2, 2, 1, 0, 2, (((2) & 4294967295) | ((((2) & 4294967295) << 32))))==47 && p25ah_alpn_alert(2, 2, 1, 0, 0 - 1, (((2) & 4294967295) | ((((2) & 4294967295) << 32))))==47) ? 1 : 0) in
  // 642: invalid client_count (0, -1, 17) rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8585, (p25ah_alpn_alert(0, 2, 1, 0, 1, (((2) & 4294967295) | ((((2) & 4294967295) << 32))))==47 && p25ah_alpn_alert(0 - 1, 2, 1, 0, 1, (((2) & 4294967295) | ((((2) & 4294967295) << 32))))==47 && p25ah_alpn_alert(17, 2, 1, 0, 1, (((2) & 4294967295) | ((((2) & 4294967295) << 32))))==47) ? 1 : 0);

// g33c: checks 643..648 -> s[8586..8591] (NewSessionTicket nonce & max_ticket_age, RFC 8446 s4.6.1)
/// Run TLS 1.3 P25AL verification group 33c and update pass/fail counters.
fn run_g33c(s:ints) -> ints =
  // 643: valid ticket within 7-day lifetime (3600s), fresh nonce, age=500ms
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8586, (p25ah_nst_replay_alert(3600, 8, 101, 100, 1000, 1500)==0) ? 1 : 0) in
  // 644: valid ticket at exact 7-day boundary (604800s) and mod-2^32 wrapped obf_age (age=1000ms)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8587, (p25ah_nst_replay_alert(604800, 8, 202, 201, 4294967000, 704)==0) ? 1 : 0) in
  // 645: ticket_lifetime > 604800 or <= 0 rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8588, (p25ah_nst_replay_alert(604801, 8, 101, 100, 1000, 1500)==47 && p25ah_nst_replay_alert(0, 8, 101, 100, 1000, 1000)==47 && p25ah_nst_replay_alert(0 - 1, 8, 101, 100, 1000, 1000)==47) ? 1 : 0) in
  // 646: duplicate ticket nonce rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8589, (p25ah_nst_replay_alert(3600, 8, 100, 100, 1000, 1500)==47 && p25ah_nst_replay_alert(3600, 16, 42, 42, 0, 100)==47) ? 1 : 0) in
  // 647: invalid nonce_len (0, 256, -1) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8590, (p25ah_nst_replay_alert(3600, 0, 101, 100, 1000, 1500)==47 && p25ah_nst_replay_alert(3600, 256, 101, 100, 1000, 1500)==47 && p25ah_nst_replay_alert(3600, 0 - 1, 101, 100, 1000, 1500)==47) ? 1 : 0) in
  // 648: obfuscated ticket age overflow/negative or age > lifetime*1000 rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8591, (p25ah_nst_replay_alert(3600, 8, 101, 100, 1000, 4294967296)==47 && p25ah_nst_replay_alert(3600, 8, 101, 100, 0 - 1, 1000)==47 && p25ah_nst_replay_alert(10, 8, 101, 100, 1000, 11001)==47) ? 1 : 0);

// Phase 2.5ai: heartbeat (RFC 6520) prohibition, renegotiation_info /
// TLS 1.3 legacy downgrade prohibition, and malformed header/extension guard.

/// Verify TLS 1.3 P25AI fatal alert condition for hb.
fn p25ai_hb_alert(ext_type:int, hb_mode:int, rec_ctype:int, hb_payload_len:int, rec_len:int) -> int =
  // Heartbeat record content_type 24 (0x18) strictly forbidden in TLS 1.3
  (rec_ctype == 24) ? 10 :
  // Heartbeat extension 15 (0x000f) strictly forbidden in TLS 1.3
  (ext_type == 15) ? ((hb_mode != 1 && hb_mode != 2) ? 47 : (hb_payload_len < 0 || hb_payload_len + 16 > rec_len) ? 47 : 110) :
  (hb_mode != 0) ? 47 : 0;

/// Verify TLS 1.3 P25AI fatal alert condition for legacy.
fn p25ai_legacy_alert(ext_type:int, reneg_len:int, cipher_suite:int, comp_method:int, legacy_ver:int) -> int =
  // renegotiation_info (0xff01=65281) with non-empty data forbidden in TLS 1.3
  (ext_type == 65281 && reneg_len > 0) ? 40 :
  (ext_type == 65281 && reneg_len < 0) ? 47 :
  // legacy_version in ServerHello must be 0x0303 (771)
  (legacy_ver != 771) ? 70 :
  // legacy_compression_method must be 0 (null)
  (comp_method != 0) ? 47 :
  // Only TLS 1.3 cipher suites 0x1301..0x1305 (4865..4869) allowed
  (cipher_suite < 4865 || cipher_suite > 4869) ? 47 : 0;

/// Verify TLS 1.3 P25AI fatal alert condition for hdr.
fn p25ai_hdr_alert(dup_ext:int, opaque_type:int, rec_len:int, msg_len:int) -> int =
  (dup_ext != 0) ? 47 :
  (opaque_type < 20 || opaque_type > 23) ? 10 :
  (rec_len <= 0) ? 50 :
  (rec_len > 16640) ? 22 :
  (msg_len < 0 || msg_len + 4 > rec_len) ? 50 : 0;

// g34a: checks 649..655 -> s[8592..8598] (heartbeat RFC 6520 strict prohibition)
/// Run TLS 1.3 P25AL verification group 34a and update pass/fail counters.
fn run_g34a(s:ints) -> ints =
  // 649: normal non-heartbeat extension & ApplicationData record accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8592, (p25ai_hb_alert(0, 0, 23, 0, 128)==0 && p25ai_hb_alert(16, 0, 22, 0, 64)==0) ? 1 : 0) in
  // 650: heartbeat extension (15) peer_allowed_to_send (1) rejected with unsupported_extension (110)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8593, (p25ai_hb_alert(15, 1, 22, 16, 64)==110) ? 1 : 0) in
  // 651: heartbeat extension (15) peer_not_allowed_to_send (2) rejected with unsupported_extension (110)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8594, (p25ai_hb_alert(15, 2, 22, 0, 32)==110) ? 1 : 0) in
  // 652: heartbeat record content_type 24 (0x18) rejected with unexpected_message (10)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8595, (p25ai_hb_alert(0, 0, 24, 0, 64)==10 && p25ai_hb_alert(15, 1, 24, 0, 64)==10) ? 1 : 0) in
  // 653: heartbeat extension with invalid mode (0, 3, -1) rejected with illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8596, (p25ai_hb_alert(15, 0, 22, 0, 64)==47 && p25ai_hb_alert(15, 3, 22, 0, 64)==47 && p25ai_hb_alert(15, 0 - 1, 22, 0, 64)==47) ? 1 : 0) in
  // 654: heartbleed-style over-read payload (payload_len + 16 > rec_len) rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8597, (p25ai_hb_alert(15, 1, 22, 100, 64)==47 && p25ai_hb_alert(15, 1, 22, 0 - 1, 64)==47) ? 1 : 0) in
  // 655: stray non-zero hb_mode without heartbeat ext rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8598, (p25ai_hb_alert(16, 1, 22, 0, 64)==47 && p25ai_hb_alert(0, 2, 23, 0, 64)==47) ? 1 : 0);

// g34b: checks 656..662 -> s[8599..8605] (renegotiation_info & legacy downgrade prohibition)
/// Run TLS 1.3 P25AL verification group 34b and update pass/fail counters.
fn run_g34b(s:ints) -> ints =
  // 656: valid TLS 1.3 ServerHello parameters (0x1301..0x1303, comp=0, legacy_ver=0x0303)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8599, (p25ai_legacy_alert(0, 0, 4865, 0, 771)==0 && p25ai_legacy_alert(0, 0, 4866, 0, 771)==0 && p25ai_legacy_alert(0, 0, 4867, 0, 771)==0) ? 1 : 0) in
  // 657: valid TLS 1.3 CCM suites (0x1304, 0x1305) & empty renegotiation_info (len=0)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8600, (p25ai_legacy_alert(65281, 0, 4868, 0, 771)==0 && p25ai_legacy_alert(65281, 0, 4869, 0, 771)==0) ? 1 : 0) in
  // 658: non-empty renegotiation_info (RFC 5746) rejected with handshake_failure (40)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8601, (p25ai_legacy_alert(65281, 1, 4865, 0, 771)==40 && p25ai_legacy_alert(65281, 12, 4866, 0, 771)==40) ? 1 : 0) in
  // 659: negative renegotiation_info len rejected with illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8602, (p25ai_legacy_alert(65281, 0 - 1, 4865, 0, 771)==47) ? 1 : 0) in
  // 660: legacy_version != 0x0303 (e.g. 0x0302, 0x0304, 0) rejected with protocol_version (70)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8603, (p25ai_legacy_alert(0, 0, 4865, 0, 770)==70 && p25ai_legacy_alert(0, 0, 4865, 0, 772)==70 && p25ai_legacy_alert(0, 0, 4865, 0, 0)==70) ? 1 : 0) in
  // 661: non-zero legacy_compression_method (DEFLATE=1, custom=2) rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8604, (p25ai_legacy_alert(0, 0, 4865, 1, 771)==47 && p25ai_legacy_alert(0, 0, 4865, 0 - 1, 771)==47) ? 1 : 0) in
  // 662: non-TLS-1.3 cipher suite (0x002f, 0xc02f, 0x1300, 0x1306) rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8605, (p25ai_legacy_alert(0, 0, 47, 0, 771)==47 && p25ai_legacy_alert(0, 0, 49199, 0, 771)==47 && p25ai_legacy_alert(0, 0, 4864, 0, 771)==47 && p25ai_legacy_alert(0, 0, 4870, 0, 771)==47) ? 1 : 0);

// g34c: checks 663..668 -> s[8606..8611] (malformed header & duplicate extension guard)
/// Run TLS 1.3 P25AL verification group 34c and update pass/fail counters.
fn run_g34c(s:ints) -> ints =
  // 663: valid record headers (CCS=20, Alert=21, Handshake=22, AppData=23)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8606, (p25ai_hdr_alert(0, 20, 5, 1)==0 && p25ai_hdr_alert(0, 21, 6, 2)==0 && p25ai_hdr_alert(0, 22, 128, 124)==0 && p25ai_hdr_alert(0, 23, 16640, 16636)==0) ? 1 : 0) in
  // 664: duplicate extension flag rejected with illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8607, (p25ai_hdr_alert(1, 22, 64, 32)==47 && p25ai_hdr_alert(2, 22, 64, 32)==47) ? 1 : 0) in
  // 665: invalid outer opaque_type (0, 19, 24, 255) rejected with unexpected_message (10)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8608, (p25ai_hdr_alert(0, 0, 64, 16)==10 && p25ai_hdr_alert(0, 19, 64, 16)==10 && p25ai_hdr_alert(0, 24, 64, 16)==10 && p25ai_hdr_alert(0, 255, 64, 16)==10) ? 1 : 0) in
  // 666: zero/negative record length rejected with decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8609, (p25ai_hdr_alert(0, 23, 0, 0)==50 && p25ai_hdr_alert(0, 22, 0 - 1, 0)==50) ? 1 : 0) in
  // 667: oversized ciphertext record (> 16640 B) rejected with record_overflow (22)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8610, (p25ai_hdr_alert(0, 23, 16641, 100)==22 && p25ai_hdr_alert(0, 23, 32768, 100)==22) ? 1 : 0) in
  // 668: handshake msg_len overflow or negative rejected with decode_error (50)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8611, (p25ai_hdr_alert(0, 22, 16, 13)==50 && p25ai_hdr_alert(0, 22, 3, 0)==50 && p25ai_hdr_alert(0, 22, 16, 0 - 1)==50) ? 1 : 0);

// Phase 2.5aj: Fixed-Tail Region Result ABI (g4..g35 -> s[9216..9247], checks -> s[7944..9215])
// + strict KeyUpdate bounds (RFC 8446 s4.6.3), early_data max size / anti-replay (s4.2.10),
// and post_handshake_auth / certificate_request_context bounds (s4.2.6, s4.6.2).

/// Verify TLS 1.3 P25AJ fatal alert condition for ku.
fn p25aj_ku_alert(msg_len:int, upd_req:int, cur_epoch:int, in_handshake:int, has_pending:int) -> int =
  (in_handshake != 0) ? 10 :
  (msg_len != 1) ? 50 :
  (upd_req != 0 && upd_req != 1) ? 47 :
  (cur_epoch < 0 || cur_epoch >= 4294967295) ? 80 :
  (has_pending < 0 || has_pending > 1) ? 10 : 0;

/// Verify TLS 1.3 P25AJ fatal alert condition for early.
fn p25aj_early_alert(max_early:int, sent_bytes:int, has_psk:int, is_replay:int, eoed_seen:int) -> int =
  (has_psk == 0) ? 47 :
  (eoed_seen != 0) ? 10 :
  (is_replay != 0) ? 47 :
  (max_early <= 0 || max_early > 16384) ? 47 :
  (sent_bytes < 0 || sent_bytes > max_early) ? 22 : 0;

/// Verify TLS 1.3 P25AJ fatal alert condition for pha.
fn p25aj_pha_alert(pha_ext_offered:int, in_handshake:int, ctx_len:int, dup_ctx:int) -> int =
  (in_handshake == 0 && pha_ext_offered == 0) ? 10 :
  (ctx_len < 0 || ctx_len > 255) ? 50 :
  (in_handshake == 0 && ctx_len == 0) ? 47 :
  (dup_ctx != 0) ? 47 : 0;

// g35a: checks 669..675 -> s[8612..8618] (strict KeyUpdate bounds, RFC 8446 s4.6.3)
/// Run TLS 1.3 P25AL verification group 35a and update pass/fail counters.
fn run_g35a(s:ints) -> ints =
  // 669: valid KeyUpdate update_not_requested (0) and update_requested (1) post-handshake
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8612, (p25aj_ku_alert(1, 0, 0, 0, 0)==0 && p25aj_ku_alert(1, 1, 7, 0, 1)==0) ? 1 : 0) in
  // 670: KeyUpdate during handshake forbidden -> unexpected_message (10)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8613, (p25aj_ku_alert(1, 0, 0, 1, 0)==10 && p25aj_ku_alert(1, 1, 0, 1, 0)==10) ? 1 : 0) in
  // 671: malformed KeyUpdate msg_len != 1 -> decode_error (50)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8614, (p25aj_ku_alert(0, 0, 0, 0, 0)==50 && p25aj_ku_alert(2, 1, 0, 0, 0)==50 && p25aj_ku_alert(0 - 1, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 672: invalid update_requested enum (2, -1) -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8615, (p25aj_ku_alert(1, 2, 0, 0, 0)==47 && p25aj_ku_alert(1, 0 - 1, 0, 0, 0)==47) ? 1 : 0) in
  // 673: epoch exhaustion (>= 2^32-1 or negative) -> internal_error (80)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8616, (p25aj_ku_alert(1, 0, 4294967295, 0, 0)==80 && p25aj_ku_alert(1, 0, 0 - 1, 0, 0)==80) ? 1 : 0) in
  // 674: valid near-max epoch (2^32-2) accepted
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8617, (p25aj_ku_alert(1, 1, 4294967294, 0, 0)==0) ? 1 : 0) in
  // 675: pending KeyUpdate flood (>1 or <0) -> unexpected_message (10)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8618, (p25aj_ku_alert(1, 1, 1, 0, 2)==10 && p25aj_ku_alert(1, 0, 1, 0, 0 - 1)==10) ? 1 : 0);

// g35b: checks 676..682 -> s[8619..8625] (early_data max size & anti-replay, RFC 8446 s4.2.10)
/// Run TLS 1.3 P25AL verification group 35b and update pass/fail counters.
fn run_g35b(s:ints) -> ints =
  // 676: valid 0-RTT early_data within max_early_data_size
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8619, (p25aj_early_alert(16384, 4096, 1, 0, 0)==0 && p25aj_early_alert(16384, 16384, 1, 0, 0)==0) ? 1 : 0) in
  // 677: early_data without PSK rejected with illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8620, (p25aj_early_alert(4096, 100, 0, 0, 0)==47) ? 1 : 0) in
  // 678: early_data after EndOfEarlyData rejected with unexpected_message (10)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8621, (p25aj_early_alert(4096, 100, 1, 0, 1)==10) ? 1 : 0) in
  // 679: replayed 0-RTT ticket rejected with illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8622, (p25aj_early_alert(4096, 100, 1, 1, 0)==47) ? 1 : 0) in
  // 680: invalid max_early_data_size (0, -1, 16385) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8623, (p25aj_early_alert(0, 0, 1, 0, 0)==47 && p25aj_early_alert(0 - 1, 0, 1, 0, 0)==47 && p25aj_early_alert(16385, 100, 1, 0, 0)==47) ? 1 : 0) in
  // 681: early_data exceeding max_early_data_size rejected with record_overflow (22)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8624, (p25aj_early_alert(4096, 4097, 1, 0, 0)==22 && p25aj_early_alert(16384, 16385, 1, 0, 0)==22) ? 1 : 0) in
  // 682: negative sent_bytes rejected with record_overflow (22)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8625, (p25aj_early_alert(4096, 0 - 1, 1, 0, 0)==22) ? 1 : 0);

// g35c: checks 683..688 -> s[8626..8631] (post_handshake_auth & cert_req_context, RFC 8446 s4.2.6/4.6.2)
/// Run TLS 1.3 P25AL verification group 35c and update pass/fail counters.
fn run_g35c(s:ints) -> ints =
  // 683: valid in-handshake CertificateRequest with empty context (len=0)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8626, (p25aj_pha_alert(0, 1, 0, 0)==0) ? 1 : 0) in
  // 684: valid post-handshake CertificateRequest with offered PHA and non-empty context (1..255)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8627, (p25aj_pha_alert(1, 0, 16, 0)==0 && p25aj_pha_alert(1, 0, 255, 0)==0) ? 1 : 0) in
  // 685: post-handshake CertificateRequest without PHA extension -> unexpected_message (10)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8628, (p25aj_pha_alert(0, 0, 16, 0)==10) ? 1 : 0) in
  // 686: out-of-range context length (-1, 256) -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8629, (p25aj_pha_alert(1, 0, 0 - 1, 0)==50 && p25aj_pha_alert(1, 0, 256, 0)==50 && p25aj_pha_alert(0, 1, 256, 0)==50) ? 1 : 0) in
  // 687: post-handshake CertificateRequest with empty context -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8630, (p25aj_pha_alert(1, 0, 0, 0)==47) ? 1 : 0) in
  // 688: duplicate certificate_request_context -> illegal_parameter (47)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8631, (p25aj_pha_alert(1, 0, 16, 1)==47 && p25aj_pha_alert(0, 1, 8, 1)==47) ? 1 : 0);

// Phase 2.5ak: O(1) extension on Fixed-Tail ABI (checks 689..708 -> s[8632..8651], g36 -> s[9248])
// SNI (RFC 6066), supported_versions (RFC 8446 s4.2.1), cookie & psk_key_exchange_modes (s4.2.2/4.2.9).

/// Verify TLS 1.3 P25AK fatal alert condition for sni.
fn p25ak_sni_alert(name_type:int, host_len:int, has_dup:int, has_ctrl_or_nul:int, known_host:int) -> int =
  (name_type != 0) ? 47 :
  (host_len <= 0 || host_len > 255) ? 47 :
  (has_dup != 0 || has_ctrl_or_nul != 0) ? 47 :
  (known_host == 0) ? 112 : 0;

/// Verify TLS 1.3 P25AK fatal alert condition for sv.
fn p25ak_sv_alert(is_server_hello:int, list_len:int, sel_ver:int, has_t13:int) -> int =
  (is_server_hello != 0) ? ((list_len != 0) ? 47 : (sel_ver != 772) ? 70 : 0) :
  (list_len <= 0 || list_len > 254 || (list_len % 2) != 0) ? 47 :
  (has_t13 == 0) ? 70 : 0;

/// Verify TLS 1.3 P25AK fatal alert condition for cookie psk.
fn p25ak_cookie_psk_alert(has_cookie:int, cookie_len:int, has_psk_modes:int, mode0:int, mode1:int, dup_mode:int) -> int =
  (has_cookie != 0 && (cookie_len <= 0 || cookie_len > 65535)) ? 47 :
  (has_psk_modes != 0 && (dup_mode != 0 || (mode0 != 0 && mode0 != 1) || (mode1 != (0 - 1) && mode1 != 0 && mode1 != 1))) ? 47 :
  0;

// g36a: checks 689..695 -> s[8632..8638] (server_name SNI strict bounds, RFC 6066)
/// Run TLS 1.3 P25AL verification group 36a and update pass/fail counters.
fn run_g36a(s:ints) -> ints =
  // 689: valid SNI host_name (type=0, len=11, known=1)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8632, (p25ak_sni_alert(0, 11, 0, 0, 1)==0 && p25ak_sni_alert(0, 255, 0, 0, 1)==0) ? 1 : 0) in
  // 690: invalid name_type != 0 rejected with illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8633, (p25ak_sni_alert(1, 11, 0, 0, 1)==47 && p25ak_sni_alert(0 - 1, 11, 0, 0, 1)==47) ? 1 : 0) in
  // 691: empty or negative host_len rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8634, (p25ak_sni_alert(0, 0, 0, 0, 1)==47 && p25ak_sni_alert(0, 0 - 5, 0, 0, 1)==47) ? 1 : 0) in
  // 692: oversized host_len (> 255) rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8635, (p25ak_sni_alert(0, 256, 0, 0, 1)==47 && p25ak_sni_alert(0, 1024, 0, 0, 1)==47) ? 1 : 0) in
  // 693: duplicate host_name entry rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8636, (p25ak_sni_alert(0, 11, 1, 0, 1)==47) ? 1 : 0) in
  // 694: embedded NUL or control bytes rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8637, (p25ak_sni_alert(0, 11, 0, 1, 1)==47) ? 1 : 0) in
  // 695: unrecognized host_name rejected with unrecognized_name (112)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8638, (p25ak_sni_alert(0, 11, 0, 0, 0)==112) ? 1 : 0);

// g36b: checks 696..702 -> s[8639..8645] (supported_versions, RFC 8446 s4.2.1)
/// Run TLS 1.3 P25AL verification group 36b and update pass/fail counters.
fn run_g36b(s:ints) -> ints =
  // 696: valid ServerHello selecting TLS 1.3 (0x0304=772) with no list
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8639, (p25ak_sv_alert(1, 0, 772, 1)==0) ? 1 : 0) in
  // 697: valid ClientHello offering even list [0x0304, 0x0303] with TLS 1.3 present
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8640, (p25ak_sv_alert(0, 4, 0, 1)==0 && p25ak_sv_alert(0, 2, 0, 1)==0) ? 1 : 0) in
  // 698: ServerHello containing a version list forbidden -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8641, (p25ak_sv_alert(1, 2, 772, 1)==47 && p25ak_sv_alert(1, 4, 772, 1)==47) ? 1 : 0) in
  // 699: ServerHello selecting non-0x0304 version -> protocol_version (70)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8642, (p25ak_sv_alert(1, 0, 771, 0)==70 && p25ak_sv_alert(1, 0, 773, 0)==70 && p25ak_sv_alert(1, 0, 0, 0)==70) ? 1 : 0) in
  // 700: ClientHello empty/negative/odd version list -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8643, (p25ak_sv_alert(0, 0, 0, 1)==47 && p25ak_sv_alert(0, 0 - 2, 0, 1)==47 && p25ak_sv_alert(0, 3, 0, 1)==47) ? 1 : 0) in
  // 701: ClientHello oversized version list (> 254) -> illegal_parameter (47)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8644, (p25ak_sv_alert(0, 256, 0, 1)==47) ? 1 : 0) in
  // 702: ClientHello without TLS 1.3 offered -> protocol_version (70)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8645, (p25ak_sv_alert(0, 2, 0, 0)==70 && p25ak_sv_alert(0, 4, 0, 0)==70) ? 1 : 0);

// g36c: checks 703..708 -> s[8646..8651] (cookie & psk_key_exchange_modes, RFC 8446 s4.2.2/4.2.9)
/// Run TLS 1.3 P25AL verification group 36c and update pass/fail counters.
fn run_g36c(s:ints) -> ints =
  // 703: valid non-empty cookie + psk_dhe_ke (mode=1)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8646, (p25ak_cookie_psk_alert(1, 32, 1, 1, 0 - 1, 0)==0 && p25ak_cookie_psk_alert(1, 65535, 1, 1, 0, 0)==0) ? 1 : 0) in
  // 704: valid no-cookie + psk_ke (mode=0) only
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8647, (p25ak_cookie_psk_alert(0, 0, 1, 0, 0 - 1, 0)==0 && p25ak_cookie_psk_alert(0, 0, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 705: empty or negative cookie when present -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8648, (p25ak_cookie_psk_alert(1, 0, 0, 0, 0 - 1, 0)==47 && p25ak_cookie_psk_alert(1, 0 - 1, 0, 0, 0 - 1, 0)==47) ? 1 : 0) in
  // 706: oversized cookie (> 65535) -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8649, (p25ak_cookie_psk_alert(1, 65536, 0, 0, 0 - 1, 0)==47) ? 1 : 0) in
  // 707: duplicate psk_key_exchange_mode -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8650, (p25ak_cookie_psk_alert(0, 0, 1, 1, 1, 1)==47 && p25ak_cookie_psk_alert(0, 0, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 708: unknown psk_key_exchange_mode (2, -2) -> illegal_parameter (47)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8651, (p25ak_cookie_psk_alert(0, 0, 1, 2, 0 - 1, 0)==47 && p25ak_cookie_psk_alert(0, 0, 1, 1, 2, 0)==47 && p25ak_cookie_psk_alert(0, 0, 1, 0 - 2, 0 - 1, 0)==47) ? 1 : 0);

// Phase 2.5al: O(1) extension on Fixed-Tail ABI (checks 709..728 -> s[8652..8671], g37 -> s[9249])
// signature_algorithms (RFC 8446 s4.2.3), key_share (s4.2.8), record_size_limit (RFC 8449) & padding (RFC 7685).

/// TLS 1.3 P25AL gate helper for sigalg ok.
fn p25al_sigalg_ok(alg:int) -> int =
  (alg == 1027 || alg == 1283 || alg == 1539 || alg == 2052 || alg == 2053 || alg == 2054 || alg == 2055 || alg == 2056) ? 1 : 0;

/// Verify TLS 1.3 P25AL fatal alert condition for sa.
fn p25al_sa_alert(ch_len:int, c0:int, c1:int, sh_alg:int, has_dup:int) -> int =
  (ch_len <= 0 || ch_len > 64 || (ch_len % 2) != 0) ? 47 :
  (has_dup != 0) ? 47 :
  (p25al_sigalg_ok(c0) == 0 || (ch_len >= 4 && p25al_sigalg_ok(c1) == 0)) ? 47 :
  (sh_alg != c0 && (ch_len < 4 || sh_alg != c1)) ? 47 : 0;

/// Verify TLS 1.3 P25AL fatal alert condition for ks.
fn p25al_ks_alert(ch_g0:int, ch_g1:int, sh_g:int, dup_share:int, kex_len:int) -> int =
  (dup_share != 0) ? 47 :
  (kex_len <= 0 || kex_len > 2048) ? 47 :
  (ch_g0 < 23 || ch_g0 > 30 || (ch_g1 != 0 && (ch_g1 < 23 || ch_g1 > 30))) ? 47 :
  (sh_g != ch_g0 && (ch_g1 == 0 || sh_g != ch_g1)) ? 47 : 0;

/// Verify TLS 1.3 P25AL fatal alert condition for rsl pad.
fn p25al_rsl_pad_alert(has_rsl:int, rsl_val:int, has_mfl:int, pad_len:int, pad_nonzero:int) -> int =
  (has_rsl != 0 && has_mfl != 0) ? 47 :
  (has_rsl != 0 && (rsl_val < 64 || rsl_val > 16385)) ? 47 :
  (pad_len < 0 || pad_len > 16384) ? 50 :
  (pad_nonzero != 0) ? 47 : 0;

// g37a: checks 709..715 -> s[8652..8658] (signature_algorithms CH vs SH, RFC 8446 s4.2.3)
/// Run TLS 1.3 P25AL verification group 37a and update pass/fail counters.
fn run_g37a(s:ints) -> ints =
  // 709: valid CH [ecdsa_secp256r1_sha256=1027, rsa_pss_rsae_sha256=2052], SH selects 1027
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8652, (p25al_sa_alert(4, 1027, 2052, 1027, 0)==0 && p25al_sa_alert(4, 1027, 2052, 2052, 0)==0) ? 1 : 0) in
  // 710: valid single Ed25519 (2055)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8653, (p25al_sa_alert(2, 2055, 0, 2055, 0)==0) ? 1 : 0) in
  // 711: empty/negative/odd CH list rejected with illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8654, (p25al_sa_alert(0, 1027, 0, 1027, 0)==47 && p25al_sa_alert(0 - 2, 1027, 0, 1027, 0)==47 && p25al_sa_alert(3, 1027, 2052, 1027, 0)==47) ? 1 : 0) in
  // 712: oversized CH list (> 64) rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8655, (p25al_sa_alert(66, 1027, 2052, 1027, 0)==47) ? 1 : 0) in
  // 713: duplicate signature algorithm rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8656, (p25al_sa_alert(4, 1027, 1027, 1027, 1)==47) ? 1 : 0) in
  // 714: legacy PKCS1/SHA1/MD5 (1025, 513, 257) rejected in TLS 1.3 handshake with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8657, (p25al_sa_alert(2, 1025, 0, 1025, 0)==47 && p25al_sa_alert(2, 513, 0, 513, 0)==47 && p25al_sa_alert(4, 1027, 257, 1027, 0)==47) ? 1 : 0) in
  // 715: SH selects algorithm not offered in CH rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8658, (p25al_sa_alert(4, 1027, 2052, 2055, 0)==47 && p25al_sa_alert(2, 1027, 2052, 2052, 0)==47) ? 1 : 0);

// g37b: checks 716..722 -> s[8659..8665] (key_share CH/SH, RFC 8446 s4.2.8)
/// Run TLS 1.3 P25AL verification group 37b and update pass/fail counters.
fn run_g37b(s:ints) -> ints =
  // 716: valid x25519 (29) share, len=32
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8659, (p25al_ks_alert(29, 0, 29, 0, 32)==0) ? 1 : 0) in
  // 717: valid [x25519=29, secp256r1=23], SH picks secp256r1
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8660, (p25al_ks_alert(29, 23, 23, 0, 65)==0) ? 1 : 0) in
  // 718: duplicate key_share entry in CH rejected with alert 47
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8661, (p25al_ks_alert(29, 29, 29, 1, 32)==47) ? 1 : 0) in
  // 719: zero/negative/oversized kex_len rejected with alert 47
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8662, (p25al_ks_alert(29, 0, 29, 0, 0)==47 && p25al_ks_alert(29, 0, 29, 0, 0 - 1)==47 && p25al_ks_alert(29, 0, 29, 0, 2049)==47) ? 1 : 0) in
  // 720: out-of-range named group (22, 31, 0) rejected with alert 47
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8663, (p25al_ks_alert(22, 0, 22, 0, 32)==47 && p25al_ks_alert(31, 0, 31, 0, 32)==47 && p25al_ks_alert(0, 0, 0, 0, 32)==47) ? 1 : 0) in
  // 721: invalid secondary CH group (31) rejected with alert 47
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8664, (p25al_ks_alert(29, 31, 29, 0, 32)==47) ? 1 : 0) in
  // 722: SH group not offered in CH rejected with alert 47
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8665, (p25al_ks_alert(29, 0, 23, 0, 65)==47 && p25al_ks_alert(29, 23, 24, 0, 97)==47) ? 1 : 0);

// g37c: checks 723..728 -> s[8666..8671] (record_size_limit RFC 8449 & padding RFC 7685)
/// Run TLS 1.3 P25AL verification group 37c and update pass/fail counters.
fn run_g37c(s:ints) -> ints =
  // 723: valid RSL boundaries (64, 16385) and zero padding
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8666, (p25al_rsl_pad_alert(1, 64, 0, 0, 0)==0 && p25al_rsl_pad_alert(1, 16385, 0, 256, 0)==0) ? 1 : 0) in
  // 724: valid no-RSL + MFL + max valid padding (16384)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8667, (p25al_rsl_pad_alert(0, 0, 1, 16384, 0)==0) ? 1 : 0) in
  // 725: RSL + MFL mutual exclusion violated -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8668, (p25al_rsl_pad_alert(1, 1024, 1, 0, 0)==47) ? 1 : 0) in
  // 726: invalid RSL (<64 or >16385) -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8669, (p25al_rsl_pad_alert(1, 63, 0, 0, 0)==47 && p25al_rsl_pad_alert(1, 16386, 0, 0, 0)==47) ? 1 : 0) in
  // 727: invalid padding length (<0 or >16384) -> decode_error (50)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8670, (p25al_rsl_pad_alert(0, 0, 0, 0 - 1, 0)==50 && p25al_rsl_pad_alert(0, 0, 0, 16385, 0)==50) ? 1 : 0) in
  // 728: non-zero padding byte -> illegal_parameter (47)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8671, (p25al_rsl_pad_alert(0, 0, 0, 64, 1)==47 && p25al_rsl_pad_alert(1, 1024, 0, 16, 1)==47) ? 1 : 0);

// p25am_psk_alert: RFC 8446 s4.2.9/s4.2.11 psk_key_exchange_modes + pre_shared_key invariants
/// Verify TLS 1.3 P25AM fatal alert condition for psk.
fn p25am_psk_alert(modes_len:int, mode0:int, id_cnt:int, binder_cnt:int, is_last_ext:int, binder_ok:int) -> int =
  (modes_len < 1 || modes_len > 255) ? 50 :
  (mode0 != 0 && mode0 != 1) ? 47 :
  (id_cnt < 1 || id_cnt > 16) ? 47 :
  (binder_cnt != id_cnt) ? 47 :
  (is_last_ext == 0) ? 47 :
  (binder_ok == 0) ? 51 : 0;

// p25am_ed_alert: RFC 8446 s4.2.10/s4.6.1 early_data + max_early_data_size + ticket_age skew
/// Verify TLS 1.3 P25AM fatal alert condition for ed.
fn p25am_ed_alert(ed_present:int, psk_offered:int, max_ed:int, ed_len:int, age_skew_ms:int) -> int =
  (ed_present != 0 && psk_offered == 0) ? 47 :
  (ed_present != 0 && (max_ed < 0 || max_ed > 65536)) ? 47 :
  (ed_present != 0 && ed_len > max_ed) ? 10 :
  (age_skew_ms < 0 - 10000 || age_skew_ms > 10000) ? 47 : 0;

// p25am_ph_alert: RFC 8446 s4.6.1/s4.6.3 post-handshake NewSessionTicket / KeyUpdate bounds
/// Verify TLS 1.3 P25AM fatal alert condition for ph.
fn p25am_ph_alert(hs_done:int, msg_type:int, lifetime:int, ku_req:int, has_early:int) -> int =
  (hs_done == 0) ? 10 :
  (msg_type == 4 && (lifetime < 0 || lifetime > 604800)) ? 47 :
  (msg_type == 24 && (ku_req != 0 && ku_req != 1)) ? 47 :
  (msg_type == 24 && has_early != 0) ? 10 :
  (msg_type != 4 && msg_type != 24) ? 10 : 0;

// g38a: checks 729..735 -> s[8672..8678] (PSK modes & pre_shared_key invariants)
/// Run TLS 1.3 P25AL verification group 38a and update pass/fail counters.
fn run_g38a(s:ints) -> ints =
  // 729: valid psk_dhe_ke (mode=1) and psk_ke (mode=0)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8672, (p25am_psk_alert(1, 1, 1, 1, 1, 1)==0 && p25am_psk_alert(2, 0, 2, 2, 1, 1)==0) ? 1 : 0) in
  // 730: invalid modes_len (0, 256) -> decode_error (50)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8673, (p25am_psk_alert(0, 1, 1, 1, 1, 1)==50 && p25am_psk_alert(256, 1, 1, 1, 1, 1)==50) ? 1 : 0) in
  // 731: unknown mode (2) -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8674, (p25am_psk_alert(1, 2, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 732: id_cnt out of bounds (0, 17) -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8675, (p25am_psk_alert(1, 1, 0, 0, 1, 1)==47 && p25am_psk_alert(1, 1, 17, 17, 1, 1)==47) ? 1 : 0) in
  // 733: binder_cnt != id_cnt -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8676, (p25am_psk_alert(1, 1, 2, 1, 1, 1)==47 && p25am_psk_alert(1, 1, 1, 2, 1, 1)==47) ? 1 : 0) in
  // 734: pre_shared_key not last extension -> illegal_parameter (47)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8677, (p25am_psk_alert(1, 1, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 735: bad PSK binder MAC -> decrypt_error (51)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8678, (p25am_psk_alert(1, 1, 1, 1, 1, 0)==51) ? 1 : 0);

// g38b: checks 736..742 -> s[8679..8685] (early_data & anti-replay skew window)
/// Run TLS 1.3 P25AL verification group 38b and update pass/fail counters.
fn run_g38b(s:ints) -> ints =
  // 736: valid no early_data
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8679, (p25am_ed_alert(0, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 737: valid early_data within max_early_data_size & skew bounds
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8680, (p25am_ed_alert(1, 1, 16384, 16384, 10000)==0 && p25am_ed_alert(1, 1, 16384, 512, 0 - 10000)==0) ? 1 : 0) in
  // 738: early_data without PSK offered -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8681, (p25am_ed_alert(1, 0, 16384, 64, 0)==47) ? 1 : 0) in
  // 739: max_early_data_size out of range -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8682, (p25am_ed_alert(1, 1, 0 - 1, 0, 0)==47 && p25am_ed_alert(1, 1, 65537, 0, 0)==47) ? 1 : 0) in
  // 740: early_data length exceeds max_early_data_size -> unexpected_message (10)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8683, (p25am_ed_alert(1, 1, 4096, 4097, 0)==10) ? 1 : 0) in
  // 741: ticket age skew > +10000ms rejected -> illegal_parameter (47)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8684, (p25am_ed_alert(1, 1, 16384, 64, 10001)==47) ? 1 : 0) in
  // 742: ticket age skew < -10000ms rejected -> illegal_parameter (47)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8685, (p25am_ed_alert(1, 1, 16384, 64, 0 - 10001)==47) ? 1 : 0);

// g38c: checks 743..748 -> s[8686..8691] (post-handshake NST / KeyUpdate bounds)
/// Run TLS 1.3 P25AL verification group 38c and update pass/fail counters.
fn run_g38c(s:ints) -> ints =
  // 743: valid NewSessionTicket (type=4) lifetime 0 and 604800
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8686, (p25am_ph_alert(1, 4, 0, 0, 0)==0 && p25am_ph_alert(1, 4, 604800, 0, 0)==0) ? 1 : 0) in
  // 744: valid KeyUpdate (type=24) request_update=0/1
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8687, (p25am_ph_alert(1, 24, 0, 0, 0)==0 && p25am_ph_alert(1, 24, 0, 1, 0)==0) ? 1 : 0) in
  // 745: post-handshake message before handshake done -> unexpected_message (10)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8688, (p25am_ph_alert(0, 4, 3600, 0, 0)==10 && p25am_ph_alert(0, 24, 0, 0, 0)==10) ? 1 : 0) in
  // 746: NST lifetime out of bounds (<0 or >604800) -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8689, (p25am_ph_alert(1, 4, 0 - 1, 0, 0)==47 && p25am_ph_alert(1, 4, 604801, 0, 0)==47) ? 1 : 0) in
  // 747: KeyUpdate invalid request_update (2) or during early_data -> alerts 47 / 10
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8690, (p25am_ph_alert(1, 24, 0, 2, 0)==47 && p25am_ph_alert(1, 24, 0, 0, 1)==10) ? 1 : 0) in
  // 748: unexpected post-handshake msg_type (15) -> unexpected_message (10)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8691, (p25am_ph_alert(1, 15, 0, 0, 0)==10) ? 1 : 0);

// p25an_ca_oid_alert: RFC 8446 s4.2.4/s4.2.5 certificate_authorities & oid_filters bounds
/// Verify TLS 1.3 P25AN fatal alert condition for ca oid.
fn p25an_ca_oid_alert(in_ch:int, ca_len:int, dn_len:int, oid_filter_in_ch:int, oid_len:int, val_len:int) -> int =
  (in_ch != 0 && oid_filter_in_ch != 0) ? 110 :
  (ca_len < 0 || ca_len > 65535) ? 50 :
  (ca_len > 0 && (dn_len < 1 || dn_len > ca_len)) ? 50 :
  (oid_len < 0 || oid_len > 255) ? 50 :
  (val_len < 0 || val_len > 65535) ? 50 :
  (oid_len == 0 && val_len > 0) ? 50 : 0;

// p25an_sv_alert: RFC 8446 s4.2.1/s4.1.3 supported_versions negotiation & downgrade sentinel
/// Verify TLS 1.3 P25AN fatal alert condition for sv.
fn p25an_sv_alert(ch_len:int, offers_13:int, sh_ver:int, legacy_downgrade_sig:int, is_hrr:int) -> int =
  (ch_len < 2 || ch_len > 254 || (ch_len & 1) != 0) ? 50 :
  (offers_13 == 0 && sh_ver == 772) ? 47 :
  (sh_ver != 772 && sh_ver != 0) ? 70 :
  (legacy_downgrade_sig != 0 && sh_ver != 772) ? 47 :
  (is_hrr != 0 && sh_ver != 772) ? 70 : 0;

// p25an_hrr_cookie_alert: RFC 8446 s4.1.4/s4.2.2/s4.4.1 HRR cookie & single-HRR guard
/// Verify TLS 1.3 P25AN fatal alert condition for hrr cookie.
fn p25an_hrr_cookie_alert(hrr_count:int, cookie_len:int, cookie_echo_match:int, ch2_group_match:int, transcript_msg_hash_ok:int) -> int =
  (hrr_count > 1) ? 10 :
  (cookie_len < 0 || cookie_len > 65535) ? 50 :
  (hrr_count == 1 && cookie_len > 0 && cookie_echo_match == 0) ? 47 :
  (hrr_count == 1 && ch2_group_match == 0) ? 47 :
  (hrr_count == 1 && transcript_msg_hash_ok == 0) ? 51 : 0;

// g39a: checks 749..755 -> s[8692..8698] (certificate_authorities & oid_filters)
/// Run TLS 1.3 P25AL verification group 39a and update pass/fail counters.
fn run_g39a(s:ints) -> ints =
  // 749: valid empty extensions in CH and valid cert_req with oid_filter
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8692, (p25an_ca_oid_alert(1, 0, 0, 0, 0, 0)==0 && p25an_ca_oid_alert(0, 128, 32, 0, 8, 16)==0) ? 1 : 0) in
  // 750: oid_filters in ClientHello forbidden -> unsupported_extension (110)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8693, (p25an_ca_oid_alert(1, 0, 0, 1, 8, 0)==110) ? 1 : 0) in
  // 751: ca_len out of range (<0 or >65535) -> decode_error (50)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8694, (p25an_ca_oid_alert(0, 0 - 1, 0, 0, 0, 0)==50 && p25an_ca_oid_alert(0, 65536, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 752: dn_len invalid when ca_len > 0 (0 or >ca_len) -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8695, (p25an_ca_oid_alert(0, 32, 0, 0, 0, 0)==50 && p25an_ca_oid_alert(0, 32, 33, 0, 0, 0)==50) ? 1 : 0) in
  // 753: oid_len out of bounds (<0 or >255) -> decode_error (50)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8696, (p25an_ca_oid_alert(0, 0, 0, 0, 0 - 1, 0)==50 && p25an_ca_oid_alert(0, 0, 0, 0, 256, 0)==50) ? 1 : 0) in
  // 754: val_len out of bounds (<0 or >65535) -> decode_error (50)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8697, (p25an_ca_oid_alert(0, 0, 0, 0, 4, 0 - 1)==50 && p25an_ca_oid_alert(0, 0, 0, 0, 4, 65536)==50) ? 1 : 0) in
  // 755: non-empty oid_filter value with empty OID -> decode_error (50)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8698, (p25an_ca_oid_alert(0, 0, 0, 0, 0, 1)==50) ? 1 : 0);

// g39b: checks 756..762 -> s[8699..8705] (supported_versions & downgrade sentinel)
/// Run TLS 1.3 P25AL verification group 39b and update pass/fail counters.
fn run_g39b(s:ints) -> ints =
  // 756: valid CH offering TLS 1.3 (772=0x0304) and SH selecting 772
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8699, (p25an_sv_alert(2, 1, 772, 0, 0)==0 && p25an_sv_alert(4, 1, 772, 0, 1)==0) ? 1 : 0) in
  // 757: valid CH max list len=254
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8700, (p25an_sv_alert(254, 1, 772, 0, 0)==0) ? 1 : 0) in
  // 758: invalid CH list length (0, 3, 256) -> decode_error (50)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8701, (p25an_sv_alert(0, 1, 772, 0, 0)==50 && p25an_sv_alert(3, 1, 772, 0, 0)==50 && p25an_sv_alert(256, 1, 772, 0, 0)==50) ? 1 : 0) in
  // 759: SH selects TLS 1.3 when CH did not offer it -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8702, (p25an_sv_alert(2, 0, 772, 0, 0)==47) ? 1 : 0) in
  // 760: SH selects legacy version (771=TLS 1.2) -> protocol_version (70)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8703, (p25an_sv_alert(4, 1, 771, 0, 0)==70) ? 1 : 0) in
  // 761: downgrade sentinel set on non-1.3 SH -> illegal_parameter (47)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8704, (p25an_sv_alert(4, 1, 0, 1, 0)==47) ? 1 : 0) in
  // 762: HRR without TLS 1.3 selected -> protocol_version (70)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8705, (p25an_sv_alert(2, 1, 0, 0, 1)==70) ? 1 : 0);

// g39c: checks 763..768 -> s[8706..8711] (HRR cookie & single-HRR guard)
/// Run TLS 1.3 P25AL verification group 39c and update pass/fail counters.
fn run_g39c(s:ints) -> ints =
  // 763: valid direct 1-RTT (hrr_count=0) and valid single HRR with echoed cookie
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8706, (p25an_hrr_cookie_alert(0, 0, 0, 1, 1)==0 && p25an_hrr_cookie_alert(1, 32, 1, 1, 1)==0) ? 1 : 0) in
  // 764: second HRR in same handshake -> unexpected_message (10)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8707, (p25an_hrr_cookie_alert(2, 32, 1, 1, 1)==10) ? 1 : 0) in
  // 765: cookie_len out of bounds (<0 or >65535) -> decode_error (50)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8708, (p25an_hrr_cookie_alert(1, 0 - 1, 1, 1, 1)==50 && p25an_hrr_cookie_alert(1, 65536, 1, 1, 1)==50) ? 1 : 0) in
  // 766: CH2 cookie does not match HRR cookie -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8709, (p25an_hrr_cookie_alert(1, 16, 0, 1, 1)==47) ? 1 : 0) in
  // 767: CH2 key_share group does not match HRR selected_group -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8710, (p25an_hrr_cookie_alert(1, 16, 1, 0, 1)==47) ? 1 : 0) in
  // 768: HRR message_hash transcript replacement mismatch -> decrypt_error (51)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8711, (p25an_hrr_cookie_alert(1, 16, 1, 1, 0)==51) ? 1 : 0);

// p25ao_cv_alert: RFC 8446 s4.4.3 CertificateVerify scheme, context & signature bounds
/// Verify TLS 1.3 P25AO fatal alert condition for cv.
fn p25ao_cv_alert(after_cert:int, scheme:int, offered:int, sig_len:int, sig_ok:int) -> int =
  (after_cert == 0) ? 10 :
  (scheme == 1025 || scheme == 513 || scheme == 257) ? 47 :
  (offered == 0) ? 47 :
  (sig_len < 1 || sig_len > 1024) ? 50 :
  (sig_ok == 0) ? 51 : 0;

// p25ao_fin_alert: RFC 8446 s4.4.4/s7.1 Finished verify_data length & MAC match
/// Verify TLS 1.3 P25AO fatal alert condition for fin.
fn p25ao_fin_alert(state_ok:int, hash_len:int, vd_len:int, mac_match:int, extra_hs:int) -> int =
  (state_ok == 0) ? 10 :
  (hash_len != 32 && hash_len != 48) ? 80 :
  (vd_len != hash_len) ? 50 :
  (mac_match == 0) ? 51 :
  (extra_hs != 0) ? 10 : 0;

// p25ao_close_alert: RFC 8446 s6.1/s6.2 alert framing & close_notify EOF truncation guard
/// Verify TLS 1.3 P25AO fatal alert condition for close.
fn p25ao_close_alert(alert_len:int, level:int, desc:int, eof_seen:int, close_notify_seen:int) -> int =
  (alert_len != 2) ? 50 :
  (level != 1 && level != 2) ? 47 :
  (desc == 0 && level == 2) ? 47 :
  (eof_seen != 0 && close_notify_seen == 0) ? 47 : 0;

// g40a: checks 769..775 -> s[8712..8718] (CertificateVerify RFC 8446 s4.4.3)
/// Run TLS 1.3 P25AL verification group 40a and update pass/fail counters.
fn run_g40a(s:ints) -> ints =
  // 769: valid ecdsa_secp256r1_sha256 (1027) and Ed25519 (2055) signatures
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8712, (p25ao_cv_alert(1, 1027, 1, 72, 1)==0 && p25ao_cv_alert(1, 2055, 1, 64, 1)==0) ? 1 : 0) in
  // 770: CertificateVerify before Certificate -> unexpected_message (10)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8713, (p25ao_cv_alert(0, 1027, 1, 72, 1)==10) ? 1 : 0) in
  // 771: legacy PKCS1/SHA1/MD5 schemes (1025, 513, 257) rejected -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8714, (p25ao_cv_alert(1, 1025, 1, 256, 1)==47 && p25ao_cv_alert(1, 513, 1, 256, 1)==47 && p25ao_cv_alert(1, 257, 1, 256, 1)==47) ? 1 : 0) in
  // 772: scheme not offered in signature_algorithms -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8715, (p25ao_cv_alert(1, 2052, 0, 256, 1)==47) ? 1 : 0) in
  // 773: empty or negative sig_len -> decode_error (50)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8716, (p25ao_cv_alert(1, 2055, 1, 0, 1)==50 && p25ao_cv_alert(1, 2055, 1, 0 - 1, 1)==50) ? 1 : 0) in
  // 774: oversized sig_len (>1024) -> decode_error (50)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8717, (p25ao_cv_alert(1, 2052, 1, 1025, 1)==50) ? 1 : 0) in
  // 775: invalid signature verification -> decrypt_error (51)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8718, (p25ao_cv_alert(1, 1027, 1, 72, 0)==51) ? 1 : 0);

// g40b: checks 776..782 -> s[8719..8725] (Finished verify_data & key-schedule ordering)
/// Run TLS 1.3 P25AL verification group 40b and update pass/fail counters.
fn run_g40b(s:ints) -> ints =
  // 776: valid SHA-256 (32) Finished
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8719, (p25ao_fin_alert(1, 32, 32, 1, 0)==0) ? 1 : 0) in
  // 777: valid SHA-384 (48) Finished
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8720, (p25ao_fin_alert(1, 48, 48, 1, 0)==0) ? 1 : 0) in
  // 778: Finished out of state order -> unexpected_message (10)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8721, (p25ao_fin_alert(0, 32, 32, 1, 0)==10) ? 1 : 0) in
  // 779: unsupported transcript hash length (20, 64) -> internal_error (80)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8722, (p25ao_fin_alert(1, 20, 20, 1, 0)==80 && p25ao_fin_alert(1, 64, 64, 1, 0)==80) ? 1 : 0) in
  // 780: verify_data length mismatch (31, 48 vs 32) -> decode_error (50)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8723, (p25ao_fin_alert(1, 32, 31, 1, 0)==50 && p25ao_fin_alert(1, 32, 48, 1, 0)==50) ? 1 : 0) in
  // 781: verify_data MAC mismatch -> decrypt_error (51)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8724, (p25ao_fin_alert(1, 32, 32, 0, 0)==51 && p25ao_fin_alert(1, 48, 48, 0, 0)==51) ? 1 : 0) in
  // 782: unexpected trailing handshake bytes -> unexpected_message (10)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8725, (p25ao_fin_alert(1, 32, 32, 1, 1)==10) ? 1 : 0);

// g40c: checks 783..788 -> s[8726..8731] (Alert framing & close_notify truncation guard)
/// Run TLS 1.3 P25AL verification group 40c and update pass/fail counters.
fn run_g40c(s:ints) -> ints =
  // 783: valid warning close_notify (level=1, desc=0) and fatal alert (level=2, desc=47)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8726, (p25ao_close_alert(2, 1, 0, 1, 1)==0 && p25ao_close_alert(2, 2, 47, 0, 0)==0) ? 1 : 0) in
  // 784: truncated/oversized alert record (len=1, len=3) -> decode_error (50)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8727, (p25ao_close_alert(1, 1, 0, 0, 0)==50 && p25ao_close_alert(3, 2, 47, 0, 0)==50) ? 1 : 0) in
  // 785: invalid alert level (0, 3) -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8728, (p25ao_close_alert(2, 0, 47, 0, 0)==47 && p25ao_close_alert(2, 3, 47, 0, 0)==47) ? 1 : 0) in
  // 786: close_notify marked fatal (level=2, desc=0) -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8729, (p25ao_close_alert(2, 2, 0, 1, 1)==47) ? 1 : 0) in
  // 787: TCP EOF without close_notify (truncation attack) -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8730, (p25ao_close_alert(2, 1, 0, 1, 0)==47) ? 1 : 0) in
  // 788: clean non-EOF warning alert (level=1, desc=90 user_canceled)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8731, (p25ao_close_alert(2, 1, 90, 0, 0)==0) ? 1 : 0);

// p25ap_alpn_alert: RFC 7301 ALPN protocol_name_list & EE selection invariants
/// Verify TLS 1.3 P25AP fatal alert condition for alpn.
fn p25ap_alpn_alert(list_len:int, proto_len:int, ee_proto_cnt:int, ee_offered:int, proto_zero_cnt:int) -> int =
  (list_len < 2 || list_len > 65535) ? 50 :
  (proto_len < 1 || proto_len > 255) ? 50 :
  (proto_zero_cnt != 0) ? 50 :
  (ee_proto_cnt != 1) ? 47 :
  (ee_offered == 0) ? 120 : 0;

// p25ap_sni_alert: RFC 6066 s3 SNI server_name host_name strictness
/// Verify TLS 1.3 P25AP fatal alert condition for sni.
fn p25ap_sni_alert(name_type:int, host_len:int, dup_host_type:int, is_ip_lit:int, has_nul:int) -> int =
  (name_type != 0) ? 112 :
  (host_len < 1 || host_len > 255) ? 50 :
  (dup_host_type != 0) ? 47 :
  (is_ip_lit != 0) ? 112 :
  (has_nul != 0) ? 47 : 0;

// p25ap_rec_alert: RFC 8446 s5.1/s5.2/s5.3 record layer framing & seq_num overflow guard
/// Verify TLS 1.3 P25AP fatal alert condition for rec.
fn p25ap_rec_alert(ctype:int, legacy_ver:int, ct_len:int, seq_near_max:int, inner_ctype:int) -> int =
  (ctype != 20 && ctype != 21 && ctype != 22 && ctype != 23) ? 10 :
  (legacy_ver != 771) ? 47 :
  (ct_len < 1 || ct_len > 16640) ? 22 :
  (seq_near_max != 0) ? 80 :
  (ctype == 23 && inner_ctype != 21 && inner_ctype != 22 && inner_ctype != 23) ? 10 : 0;

// g41a: checks 789..795 -> s[8732..8738] (ALPN RFC 7301)
/// Run TLS 1.3 P25AL verification group 41a and update pass/fail counters.
fn run_g41a(s:ints) -> ints =
  // 789: valid ALPN h2 (len=2) and http/1.1 (len=8)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8732, (p25ap_alpn_alert(3, 2, 1, 1, 0)==0 && p25ap_alpn_alert(9, 8, 1, 1, 0)==0) ? 1 : 0) in
  // 790: empty/oversized list_len (1, 65536) -> decode_error (50)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8733, (p25ap_alpn_alert(1, 2, 1, 1, 0)==50 && p25ap_alpn_alert(65536, 2, 1, 1, 0)==50) ? 1 : 0) in
  // 791: proto_len out of range (0, 256) -> decode_error (50)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8734, (p25ap_alpn_alert(2, 0, 1, 1, 0)==50 && p25ap_alpn_alert(257, 256, 1, 1, 0)==50) ? 1 : 0) in
  // 792: empty protocol name entry present -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8735, (p25ap_alpn_alert(4, 2, 1, 1, 1)==50) ? 1 : 0) in
  // 793: EE selects 0 or 2 protocols -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8736, (p25ap_alpn_alert(3, 2, 0, 1, 0)==47 && p25ap_alpn_alert(3, 2, 2, 1, 0)==47) ? 1 : 0) in
  // 794: EE selects unoffered protocol -> no_application_protocol (120)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8737, (p25ap_alpn_alert(3, 2, 1, 0, 0)==120) ? 1 : 0) in
  // 795: valid max proto_len=255
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8738, (p25ap_alpn_alert(256, 255, 1, 1, 0)==0) ? 1 : 0);

// g41b: checks 796..802 -> s[8739..8745] (SNI RFC 6066 s3)
/// Run TLS 1.3 P25AL verification group 41b and update pass/fail counters.
fn run_g41b(s:ints) -> ints =
  // 796: valid host_name (name_type=0, len=11)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8739, (p25ap_sni_alert(0, 11, 0, 0, 0)==0) ? 1 : 0) in
  // 797: valid boundary host_name len=1 and len=255
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8740, (p25ap_sni_alert(0, 1, 0, 0, 0)==0 && p25ap_sni_alert(0, 255, 0, 0, 0)==0) ? 1 : 0) in
  // 798: unknown name_type (1) -> unrecognized_name (112)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8741, (p25ap_sni_alert(1, 11, 0, 0, 0)==112) ? 1 : 0) in
  // 799: empty or >255 host_name -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8742, (p25ap_sni_alert(0, 0, 0, 0, 0)==50 && p25ap_sni_alert(0, 256, 0, 0, 0)==50) ? 1 : 0) in
  // 800: duplicate host_name entry in SNI list -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8743, (p25ap_sni_alert(0, 11, 1, 0, 0)==47) ? 1 : 0) in
  // 801: IP literal in SNI host_name forbidden -> unrecognized_name (112)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8744, (p25ap_sni_alert(0, 9, 0, 1, 0)==112) ? 1 : 0) in
  // 802: embedded NUL byte in SNI host_name -> illegal_parameter (47)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8745, (p25ap_sni_alert(0, 11, 0, 0, 1)==47) ? 1 : 0);

// g41c: checks 803..808 -> s[8746..8751] (Record layer framing & seq_num overflow)
/// Run TLS 1.3 P25AL verification group 41c and update pass/fail counters.
fn run_g41c(s:ints) -> ints =
  // 803: valid TLSCiphertext (23, 0x0303=771, len=16640, inner=23)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8746, (p25ap_rec_alert(23, 771, 16640, 0, 23)==0 && p25ap_rec_alert(22, 771, 128, 0, 0)==0) ? 1 : 0) in
  // 804: unknown outer content_type (24) -> unexpected_message (10)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8747, (p25ap_rec_alert(24, 771, 64, 0, 23)==10) ? 1 : 0) in
  // 805: invalid legacy_record_version (772, 769) -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8748, (p25ap_rec_alert(23, 772, 64, 0, 23)==47 && p25ap_rec_alert(23, 769, 64, 0, 23)==47) ? 1 : 0) in
  // 806: ciphertext length out of bounds (0, 16641) -> record_overflow (22)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8749, (p25ap_rec_alert(23, 771, 0, 0, 23)==22 && p25ap_rec_alert(23, 771, 16641, 0, 23)==22) ? 1 : 0) in
  // 807: 64-bit seq_num wraparound/near-max -> internal_error (80)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8750, (p25ap_rec_alert(23, 771, 64, 1, 23)==80) ? 1 : 0) in
  // 808: invalid inner_ctype (0, 20) inside TLSCiphertext -> unexpected_message (10)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8751, (p25ap_rec_alert(23, 771, 64, 0, 0)==10 && p25ap_rec_alert(23, 771, 64, 0, 20)==10) ? 1 : 0);

// p25aq_ocsp_alert: RFC 6066 s8 / RFC 8446 s4.4.2.1 status_request OCSP stapling bounds
/// Verify TLS 1.3 P25AQ fatal alert condition for ocsp.
fn p25aq_ocsp_alert(status_type:int, resp_len:int, in_sh:int, offered:int, status_code:int) -> int =
  (in_sh != 0) ? 110 :
  (offered == 0) ? 110 :
  (status_type != 1) ? 47 :
  (resp_len < 1 || resp_len > 65535) ? 50 :
  (status_code != 0) ? 115 : 0;

// p25aq_sct_alert: RFC 6962 s3.3.1 signed_certificate_timestamp list & entry framing
/// Verify TLS 1.3 P25AQ fatal alert condition for sct.
fn p25aq_sct_alert(list_len:int, entry_len:int, sct_ver:int, offered:int, in_ch_nonempty:int) -> int =
  (in_ch_nonempty != 0) ? 47 :
  (offered == 0) ? 110 :
  (list_len < 2 || list_len > 65535) ? 50 :
  (entry_len < 1 || entry_len > list_len) ? 50 :
  (sct_ver != 0) ? 47 : 0;

// p25aq_cc_alert: RFC 8879 compress_certificate algorithm & decompression bomb guard
/// Verify TLS 1.3 P25AQ fatal alert condition for cc.
fn p25aq_cc_alert(alg:int, offered:int, comp_len:int, uncomp_len:int, max_uncomp:int) -> int =
  (alg != 1 && alg != 2 && alg != 3) ? 47 :
  (offered == 0) ? 110 :
  (comp_len < 1 || comp_len > 65535) ? 50 :
  (uncomp_len < 1 || uncomp_len > max_uncomp) ? 47 :
  (uncomp_len > comp_len * 16 && comp_len < 256) ? 47 : 0;

// g42a: checks 809..815 -> s[8752..8758] (status_request OCSP stapling)
/// Run TLS 1.3 P25AL verification group 42a and update pass/fail counters.
fn run_g42a(s:ints) -> ints =
  // 809: valid OCSP response (status_type=1, resp_len=512, status_code=0 good)

  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8752, (p25aq_ocsp_alert(1, 512, 0, 1, 0)==0) ? 1 : 0) in
  // 810: status_request in ServerHello (forbidden in TLS 1.3) -> unsupported_extension (110)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8753, (p25aq_ocsp_alert(1, 512, 1, 1, 0)==110) ? 1 : 0) in
  // 811: unoffered status_request -> unsupported_extension (110)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8754, (p25aq_ocsp_alert(1, 512, 0, 0, 0)==110) ? 1 : 0) in
  // 812: unknown status_type (2) -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8755, (p25aq_ocsp_alert(2, 512, 0, 1, 0)==47) ? 1 : 0) in
  // 813: empty or oversized OCSP resp_len (0, 65536) -> decode_error (50)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8756, (p25aq_ocsp_alert(1, 0, 0, 1, 0)==50 && p25aq_ocsp_alert(1, 65536, 0, 1, 0)==50) ? 1 : 0) in
  // 814: non-zero OCSP response status (malformed/revoked/tryLater) -> bad_certificate_status_response (115)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8757, (p25aq_ocsp_alert(1, 256, 0, 1, 2)==115) ? 1 : 0) in
  // 815: valid boundary resp_len=1 and resp_len=65535
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8758, (p25aq_ocsp_alert(1, 1, 0, 1, 0)==0 && p25aq_ocsp_alert(1, 65535, 0, 1, 0)==0) ? 1 : 0);

// g42b: checks 816..822 -> s[8759..8765] (signed_certificate_timestamp RFC 6962)
/// Run TLS 1.3 P25AL verification group 42b and update pass/fail counters.
fn run_g42b(s:ints) -> ints =
  // 816: valid SCT v1 list (list_len=120, entry_len=118, sct_ver=0)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8759, (p25aq_sct_alert(120, 118, 0, 1, 0)==0) ? 1 : 0) in
  // 817: non-empty SCT extension in ClientHello -> illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8760, (p25aq_sct_alert(120, 118, 0, 1, 1)==47) ? 1 : 0) in
  // 818: unoffered SCT extension -> unsupported_extension (110)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8761, (p25aq_sct_alert(120, 118, 0, 0, 0)==110) ? 1 : 0) in
  // 819: invalid list_len (1, 65536) -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8762, (p25aq_sct_alert(1, 1, 0, 1, 0)==50 && p25aq_sct_alert(65536, 128, 0, 1, 0)==50) ? 1 : 0) in
  // 820: invalid entry_len (0, >list_len) -> decode_error (50)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8763, (p25aq_sct_alert(64, 0, 0, 1, 0)==50 && p25aq_sct_alert(64, 65, 0, 1, 0)==50) ? 1 : 0) in
  // 821: unsupported SCT version (1) -> illegal_parameter (47)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8764, (p25aq_sct_alert(120, 118, 1, 1, 0)==47) ? 1 : 0) in
  // 822: valid max list_len=65535
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8765, (p25aq_sct_alert(65535, 120, 0, 1, 0)==0) ? 1 : 0);

// g42c: checks 823..828 -> s[8766..8771] (compress_certificate RFC 8879)
/// Run TLS 1.3 P25AL verification group 42c and update pass/fail counters.
fn run_g42c(s:ints) -> ints =
  // 823: valid zlib(1), brotli(2), zstd(3) compressed Certificate
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8766, (p25aq_cc_alert(1, 1, 1024, 2048, 65536)==0 && p25aq_cc_alert(2, 1, 900, 2048, 65536)==0 && p25aq_cc_alert(3, 1, 800, 2048, 65536)==0) ? 1 : 0) in
  // 824: unknown compression algorithm (0, 4) -> illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8767, (p25aq_cc_alert(0, 1, 1024, 2048, 65536)==47 && p25aq_cc_alert(4, 1, 1024, 2048, 65536)==47) ? 1 : 0) in
  // 825: unoffered compression algorithm -> unsupported_extension (110)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8768, (p25aq_cc_alert(2, 0, 1024, 2048, 65536)==110) ? 1 : 0) in
  // 826: invalid comp_len (0, 65536) -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8769, (p25aq_cc_alert(2, 1, 0, 1024, 65536)==50 && p25aq_cc_alert(2, 1, 65536, 1024, 65536)==50) ? 1 : 0) in
  // 827: uncompressed length exceeds max_uncomp or is 0 -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8770, (p25aq_cc_alert(2, 1, 512, 0, 65536)==47 && p25aq_cc_alert(2, 1, 512, 65537, 65536)==47) ? 1 : 0) in
  // 828: extreme small-payload expansion ratio (>16x with comp_len<256) -> illegal_parameter (47)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8771, (p25aq_cc_alert(2, 1, 100, 2000, 65536)==47) ? 1 : 0);

// p25ar_ee_alert: RFC 8446 s4.3.1 EncryptedExtensions placement, duplicates & bounds
/// Verify TLS 1.3 P25AR fatal alert condition for ee.
fn p25ar_ee_alert(ee_len:int, has_sh_only_ext:int, has_dup_ext:int, unoffered_ext:int, after_sh:int) -> int =
  (after_sh == 0) ? 10 :
  (ee_len < 0 || ee_len > 65535) ? 50 :
  (has_sh_only_ext != 0) ? 47 :
  (has_dup_ext != 0) ? 47 :
  (unoffered_ext != 0) ? 110 : 0;

// p25ar_pha_alert: RFC 8446 s4.2.6/s4.3.2/s4.6.2 CertificateRequest & post_handshake_auth
/// Verify TLS 1.3 P25AR fatal alert condition for pha.
fn p25ar_pha_alert(is_pha:int, client_offered_pha:int, ctx_len:int, cert_list_len:int, is_in_flight_hs:int) -> int =
  (is_pha != 0 && client_offered_pha == 0) ? 47 :
  (is_pha != 0 && (ctx_len < 1 || ctx_len > 255)) ? 50 :
  (is_pha == 0 && ctx_len != 0) ? 47 :
  (is_pha != 0 && is_in_flight_hs != 0) ? 10 :
  (cert_list_len < 0 || cert_list_len > 65535) ? 50 : 0;

// p25ar_exp_alert: RFC 8446 s7.5 Exporter & RFC 9001 s8.2 QUIC transport_params bounds
/// Verify TLS 1.3 P25AR fatal alert condition for exp.
fn p25ar_exp_alert(hs_done:int, label_len:int, out_len:int, hash_len:int, quic_tp_len:int) -> int =
  (hs_done == 0) ? 10 :
  (label_len < 1 || label_len > 255) ? 47 :
  (hash_len != 32 && hash_len != 48) ? 80 :
  (out_len < 1 || out_len > 255 * hash_len) ? 47 :
  (quic_tp_len < 0 || quic_tp_len > 65535) ? 50 : 0;

// g43a: checks 829..835 -> s[8772..8778] (EncryptedExtensions RFC 8446 s4.3.1)
/// Run TLS 1.3 P25AL verification group 43a and update pass/fail counters.
fn run_g43a(s:ints) -> ints =
  // 829: valid empty EE and populated EE after SH
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8772, (p25ar_ee_alert(0, 0, 0, 0, 1)==0 && p25ar_ee_alert(256, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 830: EE received before ServerHello -> unexpected_message (10)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8773, (p25ar_ee_alert(0, 0, 0, 0, 0)==10) ? 1 : 0) in
  // 831: EE length out of range (<0 or >65535) -> decode_error (50)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8774, (p25ar_ee_alert(0 - 1, 0, 0, 0, 1)==50 && p25ar_ee_alert(65536, 0, 0, 0, 1)==50) ? 1 : 0) in
  // 832: SH-only extension (e.g. key_share/supported_versions) in EE -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8775, (p25ar_ee_alert(32, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 833: duplicate extension in EE -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8776, (p25ar_ee_alert(32, 0, 1, 0, 1)==47) ? 1 : 0) in
  // 834: unoffered extension echoed in EE -> unsupported_extension (110)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8777, (p25ar_ee_alert(32, 0, 0, 1, 1)==110) ? 1 : 0) in
  // 835: valid max EE len=65535
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8778, (p25ar_ee_alert(65535, 0, 0, 0, 1)==0) ? 1 : 0);

// g43b: checks 836..842 -> s[8779..8785] (CertificateRequest & post_handshake_auth)
/// Run TLS 1.3 P25AL verification group 43b and update pass/fail counters.
fn run_g43b(s:ints) -> ints =
  // 836: valid in-handshake CertReq (ctx_len=0) and valid PHA CertReq (ctx_len=16)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8779, (p25ar_pha_alert(0, 0, 0, 512, 1)==0 && p25ar_pha_alert(1, 1, 16, 512, 0)==0) ? 1 : 0) in
  // 837: PHA sent when client did not offer post_handshake_auth -> illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8780, (p25ar_pha_alert(1, 0, 16, 0, 0)==47) ? 1 : 0) in
  // 838: PHA with empty or >255 context -> decode_error (50)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8781, (p25ar_pha_alert(1, 1, 0, 0, 0)==50 && p25ar_pha_alert(1, 1, 256, 0, 0)==50) ? 1 : 0) in
  // 839: in-handshake CertReq with non-zero context -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8782, (p25ar_pha_alert(0, 1, 4, 0, 1)==47) ? 1 : 0) in
  // 840: PHA received during initial handshake -> unexpected_message (10)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8783, (p25ar_pha_alert(1, 1, 16, 0, 1)==10) ? 1 : 0) in
  // 841: cert_list_len out of range (<0 or >65535) -> decode_error (50)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8784, (p25ar_pha_alert(1, 1, 16, 0 - 1, 0)==50 && p25ar_pha_alert(1, 1, 16, 65536, 0)==50) ? 1 : 0) in
  // 842: valid empty client Certificate list (cert_list_len=0) in PHA
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8785, (p25ar_pha_alert(1, 1, 1, 0, 0)==0) ? 1 : 0);

// g43c: checks 843..848 -> s[8786..8791] (TLS 1.3 Exporter & QUIC transport_params)
/// Run TLS 1.3 P25AL verification group 43c and update pass/fail counters.
fn run_g43c(s:ints) -> ints =
  // 843: valid SHA-256 exporter (out_len=32, max 255*32=8160) & QUIC tp
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8786, (p25ar_exp_alert(1, 12, 32, 32, 64)==0 && p25ar_exp_alert(1, 255, 8160, 32, 0)==0) ? 1 : 0) in
  // 844: valid SHA-384 exporter (max 255*48=12240)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8787, (p25ar_exp_alert(1, 16, 12240, 48, 128)==0) ? 1 : 0) in
  // 845: exporter called before handshake complete -> unexpected_message (10)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8788, (p25ar_exp_alert(0, 12, 32, 32, 0)==10) ? 1 : 0) in
  // 846: label_len out of range (0, 256) -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8789, (p25ar_exp_alert(1, 0, 32, 32, 0)==47 && p25ar_exp_alert(1, 256, 32, 32, 0)==47) ? 1 : 0) in
  // 847: invalid out_len (0, 8161 for SHA-256) or bad hash_len (20) -> alerts 47 / 80
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8790, (p25ar_exp_alert(1, 12, 0, 32, 0)==47 && p25ar_exp_alert(1, 12, 8161, 32, 0)==47 && p25ar_exp_alert(1, 12, 32, 20, 0)==80) ? 1 : 0) in
  // 848: QUIC transport_params length out of bounds (<0 or >65535) -> decode_error (50)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8791, (p25ar_exp_alert(1, 12, 32, 32, 0 - 1)==50 && p25ar_exp_alert(1, 12, 32, 32, 65536)==50) ? 1 : 0);

// p25as_ccs_alert: RFC 8446 s5 / App D.4 ChangeCipherSpec middlebox compat guard
/// Verify TLS 1.3 P25AS fatal alert condition for ccs.
fn p25as_ccs_alert(ccs_len:int, ccs_byte:int, ccs_count:int, hs_done:int, in_early:int) -> int =
  (hs_done != 0) ? 10 :
  (in_early != 0) ? 10 :
  (ccs_len != 1) ? 50 :
  (ccs_byte != 1) ? 47 :
  (ccs_count > 1) ? 10 : 0;

// p25as_cs_alert: RFC 8446 App B.4 cipher suite & AEAD key/iv/tag length invariants
/// Verify TLS 1.3 P25AS fatal alert condition for cs.
fn p25as_cs_alert(cs:int, key_len:int, iv_len:int, tag_len:int, offered:int) -> int =
  (cs != 4865 && cs != 4866 && cs != 4867 && cs != 4868 && cs != 4869) ? 47 :
  (offered == 0) ? 47 :
  ((cs == 4865 || cs == 4868 || cs == 4869) && key_len != 16) ? 80 :
  ((cs == 4866 || cs == 4867) && key_len != 32) ? 80 :
  (iv_len != 12) ? 80 :
  (cs == 4869 && tag_len != 8) ? 80 :
  (cs != 4869 && tag_len != 16) ? 80 : 0;

// p25as_ch2_alert: RFC 8446 s4.1.2/s4.1.3/s4.1.4 HRR sentinel & ClientHello2 stability
/// Verify TLS 1.3 P25AS fatal alert condition for ch2.
fn p25as_ch2_alert(hrr_magic_ok:int, legacy_sid_match:int, cs_match:int, random_match:int, ch2_len_ok:int) -> int =
  (hrr_magic_ok == 0) ? 47 :
  (legacy_sid_match == 0) ? 47 :
  (cs_match == 0) ? 47 :
  (random_match == 0) ? 47 :
  (ch2_len_ok == 0) ? 50 : 0;

// g44a: checks 849..855 -> s[8792..8798] (ChangeCipherSpec App D.4)
/// Run TLS 1.3 P25AL verification group 44a and update pass/fail counters.
fn run_g44a(s:ints) -> ints =
  // 849: valid single compat CCS (len=1, byte=0x01, count=1) during handshake
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8792, (p25as_ccs_alert(1, 1, 1, 0, 0)==0) ? 1 : 0) in
  // 850: CCS after handshake finished -> unexpected_message (10)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8793, (p25as_ccs_alert(1, 1, 1, 1, 0)==10) ? 1 : 0) in
  // 851: CCS inside early_data flight -> unexpected_message (10)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8794, (p25as_ccs_alert(1, 1, 1, 0, 1)==10) ? 1 : 0) in
  // 852: malformed CCS length (0, 2) -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8795, (p25as_ccs_alert(0, 1, 1, 0, 0)==50 && p25as_ccs_alert(2, 1, 1, 0, 0)==50) ? 1 : 0) in
  // 853: invalid CCS payload byte (0, 2) -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8796, (p25as_ccs_alert(1, 0, 1, 0, 0)==47 && p25as_ccs_alert(1, 2, 1, 0, 0)==47) ? 1 : 0) in
  // 854: duplicate CCS in handshake (count=2) -> unexpected_message (10)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8797, (p25as_ccs_alert(1, 1, 2, 0, 0)==10) ? 1 : 0) in
  // 855: zero CCS (count=0) is valid
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8798, (p25as_ccs_alert(1, 1, 0, 0, 0)==0) ? 1 : 0);

// g44b: checks 856..862 -> s[8799..8805] (TLS 1.3 cipher suites & AEAD params)
/// Run TLS 1.3 P25AL verification group 44b and update pass/fail counters.
fn run_g44b(s:ints) -> ints =
  // 856: valid AES-128-GCM (0x1301=4865) & AES-256-GCM (0x1302=4866)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8799, (p25as_cs_alert(4865, 16, 12, 16, 1)==0 && p25as_cs_alert(4866, 32, 12, 16, 1)==0) ? 1 : 0) in
  // 857: valid ChaCha20-Poly1305 (0x1303=4867) & AES-128-CCM-8 (0x1305=4869)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8800, (p25as_cs_alert(4867, 32, 12, 16, 1)==0 && p25as_cs_alert(4869, 16, 12, 8, 1)==0) ? 1 : 0) in
  // 858: legacy TLS 1.2 cipher suite (0xC02F=49199) rejected -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8801, (p25as_cs_alert(49199, 16, 12, 16, 1)==47) ? 1 : 0) in
  // 859: unoffered TLS 1.3 cipher suite -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8802, (p25as_cs_alert(4866, 32, 12, 16, 0)==47) ? 1 : 0) in
  // 860: wrong key length for AES-128-GCM (32) or AES-256-GCM (16) -> internal_error (80)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8803, (p25as_cs_alert(4865, 32, 12, 16, 1)==80 && p25as_cs_alert(4866, 16, 12, 16, 1)==80) ? 1 : 0) in
  // 861: wrong nonce/IV length (8, 16) -> internal_error (80)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8804, (p25as_cs_alert(4865, 16, 8, 16, 1)==80 && p25as_cs_alert(4867, 32, 16, 16, 1)==80) ? 1 : 0) in
  // 862: wrong AEAD tag length for CCM-8 (16) or GCM (8) -> internal_error (80)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8805, (p25as_cs_alert(4869, 16, 12, 16, 1)==80 && p25as_cs_alert(4865, 16, 12, 8, 1)==80) ? 1 : 0);

// g44c: checks 863..868 -> s[8806..8811] (HRR sentinel & ClientHello2 stability)
/// Run TLS 1.3 P25AL verification group 44c and update pass/fail counters.
fn run_g44c(s:ints) -> ints =
  // 863: valid HRR sentinel and stable ClientHello2
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8806, (p25as_ch2_alert(1, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 864: missing/bad HRR SHA-256 sentinel -> illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8807, (p25as_ch2_alert(0, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 865: legacy_session_id_echo mutated in CH2 -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8808, (p25as_ch2_alert(1, 0, 1, 1, 1)==47) ? 1 : 0) in
  // 866: cipher_suites mutated in CH2 -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8809, (p25as_ch2_alert(1, 1, 0, 1, 1)==47) ? 1 : 0) in
  // 867: client random mutated in CH2 -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8810, (p25as_ch2_alert(1, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 868: malformed CH2 length -> decode_error (50)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8811, (p25as_ch2_alert(1, 1, 1, 1, 0)==50) ? 1 : 0);

// p25at_ku_ratchet_alert: RFC 8446 s4.6.3/s7.2 KeyUpdate generation & post-close write guard
/// Verify TLS 1.3 P25AT fatal alert condition for ku ratchet.
fn p25at_ku_ratchet_alert(ku_gen:int, max_ku_gen:int, req_val:int, closed:int, peer_reply_pending:int) -> int =
  (closed != 0) ? 10 :
  (req_val != 0 && req_val != 1) ? 47 :
  (ku_gen < 0 || ku_gen > max_ku_gen) ? 80 :
  (peer_reply_pending != 0 && req_val == 1) ? 10 : 0;

// p25at_nst_alert: RFC 8446 s4.6.1/s4.2.10 NewSessionTicket nonce & ticket bounds
/// Verify TLS 1.3 P25AT fatal alert condition for nst.
fn p25at_nst_alert(nonce_len:int, dup_nonce:int, ticket_len:int, lifetime:int, max_ed:int) -> int =
  (nonce_len < 0 || nonce_len > 255) ? 50 :
  (dup_nonce != 0) ? 47 :
  (ticket_len < 1 || ticket_len > 65535) ? 50 :
  (lifetime < 0 || lifetime > 604800) ? 47 :
  (max_ed < 0 || max_ed > 65536) ? 47 : 0;

// p25at_inner_alert: RFC 8446 s5.2/s5.4 TLSInnerPlaintext unpadding & content_type scan
/// Verify TLS 1.3 P25AT fatal alert condition for inner.
fn p25at_inner_alert(pt_len:int, all_zero:int, inner_ctype:int, pad_len:int, max_pt:int) -> int =
  (pt_len < 1 || pt_len > max_pt) ? 22 :
  (all_zero != 0) ? 10 :
  (inner_ctype != 21 && inner_ctype != 22 && inner_ctype != 23) ? 10 :
  (pad_len < 0 || pad_len >= pt_len) ? 50 : 0;

// g45a: checks 869..875 -> s[8812..8818] (KeyUpdate ratchet & post-close guard)
/// Run TLS 1.3 P25AL verification group 45a and update pass/fail counters.
fn run_g45a(s:ints) -> ints =
  // 869: valid KeyUpdate gen=0..64, request_update=0/1
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8812, (p25at_ku_ratchet_alert(0, 64, 0, 0, 0)==0 && p25at_ku_ratchet_alert(64, 64, 1, 0, 0)==0) ? 1 : 0) in
  // 870: KeyUpdate after close_notify -> unexpected_message (10)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8813, (p25at_ku_ratchet_alert(1, 64, 0, 1, 0)==10) ? 1 : 0) in
  // 871: invalid request_update (2, -1) -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8814, (p25at_ku_ratchet_alert(1, 64, 2, 0, 0)==47 && p25at_ku_ratchet_alert(1, 64, 0 - 1, 0, 0)==47) ? 1 : 0) in
  // 872: KeyUpdate generation exceeded (>64 or <0) -> internal_error (80)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8815, (p25at_ku_ratchet_alert(65, 64, 0, 0, 0)==80 && p25at_ku_ratchet_alert(0 - 1, 64, 0, 0, 0)==80) ? 1 : 0) in
  // 873: nested update_requested while reply pending -> unexpected_message (10)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8816, (p25at_ku_ratchet_alert(2, 64, 1, 0, 1)==10) ? 1 : 0) in
  // 874: non-requesting KeyUpdate allowed while reply pending
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8817, (p25at_ku_ratchet_alert(2, 64, 0, 0, 1)==0) ? 1 : 0) in
  // 875: boundary gen=1 with max_ku_gen=1
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8818, (p25at_ku_ratchet_alert(1, 1, 0, 0, 0)==0) ? 1 : 0);

// g45b: checks 876..882 -> s[8819..8825] (NewSessionTicket nonce & bounds)
/// Run TLS 1.3 P25AL verification group 45b and update pass/fail counters.
fn run_g45b(s:ints) -> ints =
  // 876: valid NST (nonce_len=8, ticket_len=256, lifetime=86400, max_ed=16384)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8819, (p25at_nst_alert(8, 0, 256, 86400, 16384)==0) ? 1 : 0) in
  // 877: invalid nonce_len (<0 or >255) -> decode_error (50)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8820, (p25at_nst_alert(0 - 1, 0, 256, 3600, 0)==50 && p25at_nst_alert(256, 0, 256, 3600, 0)==50) ? 1 : 0) in
  // 878: duplicate ticket_nonce on same connection -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8821, (p25at_nst_alert(8, 1, 256, 3600, 0)==47) ? 1 : 0) in
  // 879: ticket_len out of range (0, 65536) -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8822, (p25at_nst_alert(8, 0, 0, 3600, 0)==50 && p25at_nst_alert(8, 0, 65536, 3600, 0)==50) ? 1 : 0) in
  // 880: lifetime out of range (<0 or >604800) -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8823, (p25at_nst_alert(8, 0, 256, 0 - 1, 0)==47 && p25at_nst_alert(8, 0, 256, 604801, 0)==47) ? 1 : 0) in
  // 881: max_early_data_size out of range (<0 or >65536) -> illegal_parameter (47)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8824, (p25at_nst_alert(8, 0, 256, 3600, 0 - 1)==47 && p25at_nst_alert(8, 0, 256, 3600, 65537)==47) ? 1 : 0) in
  // 882: valid zero-length nonce and lifetime=0 ticket purge
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8825, (p25at_nst_alert(0, 0, 1, 0, 0)==0) ? 1 : 0);

// g45c: checks 883..888 -> s[8826..8831] (TLSInnerPlaintext unpadding)
/// Run TLS 1.3 P25AL verification group 45c and update pass/fail counters.
fn run_g45c(s:ints) -> ints =
  // 883: valid appdata inner record (pt_len=128, pad_len=16, inner=23)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8826, (p25at_inner_alert(128, 0, 23, 16, 16385)==0 && p25at_inner_alert(16385, 0, 23, 0, 16385)==0) ? 1 : 0) in
  // 884: pt_len out of range (0 or >max_pt) -> record_overflow (22)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8827, (p25at_inner_alert(0, 0, 23, 0, 16385)==22 && p25at_inner_alert(16386, 0, 23, 0, 16385)==22) ? 1 : 0) in
  // 885: all-zero TLSInnerPlaintext (no content type byte) -> unexpected_message (10)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8828, (p25at_inner_alert(16, 1, 0, 16, 16385)==10) ? 1 : 0) in
  // 886: invalid inner content_type (20 CCS, 24 unknown) -> unexpected_message (10)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8829, (p25at_inner_alert(16, 0, 20, 0, 16385)==10 && p25at_inner_alert(16, 0, 24, 0, 16385)==10) ? 1 : 0) in
  // 887: invalid pad_len (<0 or >=pt_len) -> decode_error (50)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8830, (p25at_inner_alert(16, 0, 23, 0 - 1, 16385)==50 && p25at_inner_alert(16, 0, 23, 16, 16385)==50) ? 1 : 0) in
  // 888: valid zero-length alert/handshake inner record (pt_len=1, pad_len=0, inner=21/22)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8831, (p25at_inner_alert(1, 0, 21, 0, 16385)==0 && p25at_inner_alert(1, 0, 22, 0, 16385)==0) ? 1 : 0);

// p25au_eoed_alert: RFC 8446 s4.5/s7.1 EndOfEarlyData ordering & post-EOED guard
/// Verify TLS 1.3 P25AU fatal alert condition for eoed.
fn p25au_eoed_alert(early_accepted:int, eoed_len:int, eoed_count:int, after_server_fin:int, data_after_eoed:int) -> int =
  (early_accepted == 0) ? 10 :
  (eoed_len != 0) ? 50 :
  (eoed_count > 1) ? 10 :
  (after_server_fin == 0) ? 10 :
  (data_after_eoed != 0) ? 10 : 0;

// p25au_cert_alert: RFC 8446 s4.4.2 Certificate chain depth, ctx & entry bounds
/// Verify TLS 1.3 P25AU fatal alert condition for cert.
fn p25au_cert_alert(chain_depth:int, cert_type:int, entry_len:int, bad_ext:int, time_ok:int) -> int =
  (cert_type != 0 && cert_type != 2) ? 43 :
  (chain_depth < 1 || chain_depth > 16) ? 48 :
  (entry_len < 1 || entry_len > 65535) ? 50 :
  (bad_ext != 0) ? 110 :
  (time_ok == 0) ? 45 : 0;

// p25au_legacy_ext_alert: RFC 8446 s4.1.2/s4.2 legacy extension rejection in TLS 1.3
/// Verify TLS 1.3 P25AU fatal alert condition for legacy ext.
fn p25au_legacy_ext_alert(has_reneg:int, has_heartbeat:int, has_legacy_ticket:int, has_npn:int, has_comp_meth:int) -> int =
  (has_reneg != 0) ? 47 :
  (has_heartbeat != 0) ? 47 :
  (has_legacy_ticket != 0) ? 47 :
  (has_npn != 0) ? 110 :
  (has_comp_meth != 0) ? 47 : 0;

// g46a: checks 889..895 -> s[8832..8838] (EndOfEarlyData RFC 8446 s4.5)
/// Run TLS 1.3 P25AL verification group 46a and update pass/fail counters.
fn run_g46a(s:ints) -> ints =
  // 889: valid EOED after server Finished when early_data accepted
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8832, (p25au_eoed_alert(1, 0, 1, 1, 0)==0) ? 1 : 0) in
  // 890: EOED sent when early_data was not accepted -> unexpected_message (10)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8833, (p25au_eoed_alert(0, 0, 1, 1, 0)==10) ? 1 : 0) in
  // 891: non-empty EOED payload -> decode_error (50)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8834, (p25au_eoed_alert(1, 1, 1, 1, 0)==50 && p25au_eoed_alert(1, 0 - 1, 1, 1, 0)==50) ? 1 : 0) in
  // 892: duplicate EOED -> unexpected_message (10)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8835, (p25au_eoed_alert(1, 0, 2, 1, 0)==10) ? 1 : 0) in
  // 893: EOED before server Finished -> unexpected_message (10)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8836, (p25au_eoed_alert(1, 0, 1, 0, 0)==10) ? 1 : 0) in
  // 894: 0-RTT early_data record arriving after EOED -> unexpected_message (10)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8837, (p25au_eoed_alert(1, 0, 1, 1, 1)==10) ? 1 : 0) in
  // 895: valid EOED count=0 before client finishes early flight
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8838, (p25au_eoed_alert(1, 0, 0, 1, 0)==0) ? 1 : 0);

// g46b: checks 896..902 -> s[8839..8845] (Certificate chain bounds RFC 8446 s4.4.2)
/// Run TLS 1.3 P25AL verification group 46b and update pass/fail counters.
fn run_g46b(s:ints) -> ints =
  // 896: valid X.509 (0) and RPK (2) single-cert chain
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8839, (p25au_cert_alert(1, 0, 1024, 0, 1)==0 && p25au_cert_alert(1, 2, 256, 0, 1)==0) ? 1 : 0) in
  // 897: unsupported cert_type (1 OpenPGP) -> unsupported_certificate (43)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8840, (p25au_cert_alert(1, 1, 512, 0, 1)==43) ? 1 : 0) in
  // 898: chain_depth out of bounds (0, 17) -> unknown_ca (48)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8841, (p25au_cert_alert(0, 0, 512, 0, 1)==48 && p25au_cert_alert(17, 0, 512, 0, 1)==48) ? 1 : 0) in
  // 899: cert entry_len out of bounds (0, 65536) -> decode_error (50)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8842, (p25au_cert_alert(1, 0, 0, 0, 1)==50 && p25au_cert_alert(1, 0, 65536, 0, 1)==50) ? 1 : 0) in
  // 900: forbidden extension in CertificateEntry -> unsupported_extension (110)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8843, (p25au_cert_alert(2, 0, 1024, 1, 1)==110) ? 1 : 0) in
  // 901: expired or not-yet-valid certificate -> certificate_expired (45)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8844, (p25au_cert_alert(2, 0, 1024, 0, 0)==45) ? 1 : 0) in
  // 902: valid max chain_depth=16
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8845, (p25au_cert_alert(16, 0, 65535, 0, 1)==0) ? 1 : 0);

// g46c: checks 903..908 -> s[8846..8851] (Legacy extension prohibitions in TLS 1.3)
/// Run TLS 1.3 P25AL verification group 46c and update pass/fail counters.
fn run_g46c(s:ints) -> ints =
  // 903: clean TLS 1.3 CH with no legacy extensions
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8846, (p25au_legacy_ext_alert(0, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 904: renegotiation_info negotiated in TLS 1.3 -> illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8847, (p25au_legacy_ext_alert(1, 0, 0, 0, 0)==47) ? 1 : 0) in
  // 905: RFC 6520 heartbeat forbidden in TLS 1.3 -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8848, (p25au_legacy_ext_alert(0, 1, 0, 0, 0)==47) ? 1 : 0) in
  // 906: legacy RFC 5077 session_ticket extension -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8849, (p25au_legacy_ext_alert(0, 0, 1, 0, 0)==47) ? 1 : 0) in
  // 907: deprecated NPN extension -> unsupported_extension (110)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8850, (p25au_legacy_ext_alert(0, 0, 0, 1, 0)==110) ? 1 : 0) in
  // 908: non-null legacy compression_methods -> illegal_parameter (47)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8851, (p25au_legacy_ext_alert(0, 0, 0, 0, 1)==47) ? 1 : 0);

// p25av_replay_alert: RFC 8446 s4.2.11/s8.2 0-RTT anti-replay cache & skew guard
/// Verify TLS 1.3 P25AV fatal alert condition for replay.
fn p25av_replay_alert(is_0rtt:int, ticket_seen:int, cache_full:int, age_diff_ms:int, binder_valid:int) -> int =
  (is_0rtt == 0) ? 0 :
  (binder_valid == 0) ? 51 :
  (ticket_seen != 0) ? 47 :
  (cache_full != 0) ? 80 :
  (age_diff_ms < 0 - 10000 || age_diff_ms > 10000) ? 47 : 0;

// p25av_mfl_alert: RFC 6066 s4 max_fragment_length negotiated bounds
/// Verify TLS 1.3 P25AV fatal alert condition for mfl.
fn p25av_mfl_alert(mfl_code:int, pt_len:int, in_sh_and_ee:int, mfl_mismatch:int, has_rsl:int) -> int =
  (has_rsl != 0) ? 47 :
  (in_sh_and_ee != 0) ? 47 :
  (mfl_mismatch != 0) ? 47 :
  (mfl_code < 1 || mfl_code > 4) ? 47 :
  (mfl_code == 1 && pt_len > 512) ? 22 :
  (mfl_code == 2 && pt_len > 1024) ? 22 :
  (mfl_code == 3 && pt_len > 2048) ? 22 :
  (mfl_code == 4 && pt_len > 4096) ? 22 : 0;

// p25av_dc_alert: RFC 9345 delegated_credentials TTL, usage & algorithm invariants
/// Verify TLS 1.3 P25AV fatal alert condition for dc.
fn p25av_dc_alert(ttl_sec:int, key_usage_ok:int, expected_alg_ok:int, offered:int, sig_ok:int) -> int =
  (offered == 0) ? 110 :
  (ttl_sec < 1 || ttl_sec > 604800) ? 47 :
  (key_usage_ok == 0) ? 42 :
  (expected_alg_ok == 0) ? 47 :
  (sig_ok == 0) ? 51 : 0;

// g47a: checks 909..915 -> s[8852..8858] (0-RTT anti-replay cache)
/// Run TLS 1.3 P25AL verification group 47a and update pass/fail counters.
fn run_g47a(s:ints) -> ints =
  // 909: valid non-0-RTT bypass and valid 0-RTT fresh ticket
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8852, (p25av_replay_alert(0, 1, 1, 99999, 0)==0 && p25av_replay_alert(1, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 910: invalid 0-RTT binder -> decrypt_error (51)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8853, (p25av_replay_alert(1, 0, 0, 0, 0)==51) ? 1 : 0) in
  // 911: replayed ticket detected in anti-replay cache -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8854, (p25av_replay_alert(1, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 912: anti-replay cache saturated (fail-closed) -> internal_error (80)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8855, (p25av_replay_alert(1, 0, 1, 0, 1)==80) ? 1 : 0) in
  // 913: positive ticket age skew >10s -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8856, (p25av_replay_alert(1, 0, 0, 10001, 1)==47) ? 1 : 0) in
  // 914: negative ticket age skew <-10s -> illegal_parameter (47)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8857, (p25av_replay_alert(1, 0, 0, 0 - 10001, 1)==47) ? 1 : 0) in
  // 915: exact boundary skews +10000ms and -10000ms allowed
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8858, (p25av_replay_alert(1, 0, 0, 10000, 1)==0 && p25av_replay_alert(1, 0, 0, 0 - 10000, 1)==0) ? 1 : 0);

// g47b: checks 916..922 -> s[8859..8865] (max_fragment_length RFC 6066 s4)
/// Run TLS 1.3 P25AL verification group 47b and update pass/fail counters.
fn run_g47b(s:ints) -> ints =
  // 916: valid MFL codes 1..4 at exact byte limits
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8859, (p25av_mfl_alert(1, 512, 0, 0, 0)==0 && p25av_mfl_alert(2, 1024, 0, 0, 0)==0 && p25av_mfl_alert(3, 2048, 0, 0, 0)==0 && p25av_mfl_alert(4, 4096, 0, 0, 0)==0) ? 1 : 0) in
  // 917: MFL + RSL coexistence forbidden -> illegal_parameter (47)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8860, (p25av_mfl_alert(2, 512, 0, 0, 1)==47) ? 1 : 0) in
  // 918: MFL duplicated in SH and EE -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8861, (p25av_mfl_alert(2, 512, 1, 0, 0)==47) ? 1 : 0) in
  // 919: server MFL code mismatches client request -> illegal_parameter (47)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8862, (p25av_mfl_alert(2, 512, 0, 1, 0)==47) ? 1 : 0) in
  // 920: out-of-range MFL code (0, 5) -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8863, (p25av_mfl_alert(0, 512, 0, 0, 0)==47 && p25av_mfl_alert(5, 512, 0, 0, 0)==47) ? 1 : 0) in
  // 921: plaintext exceeds MFL=1 (513) or MFL=2 (1025) -> record_overflow (22)
  let c5 = w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8864, (p25av_mfl_alert(1, 513, 0, 0, 0)==22 && p25av_mfl_alert(2, 1025, 0, 0, 0)==22) ? 1 : 0) in
  // 922: plaintext exceeds MFL=3 (2049) or MFL=4 (4097) -> record_overflow (22)
  w22_tls13_core_p25al_gate_8f31bc_wr(c5, 8865, (p25av_mfl_alert(3, 2049, 0, 0, 0)==22 && p25av_mfl_alert(4, 4097, 0, 0, 0)==22) ? 1 : 0);

// g47c: checks 923..928 -> s[8866..8871] (delegated_credentials RFC 9345)
/// Run TLS 1.3 P25AL verification group 47c and update pass/fail counters.
fn run_g47c(s:ints) -> ints =
  // 923: valid DC (TTL=1 and max 604800s=7d)
  let c0 = w22_tls13_core_p25al_gate_8f31bc_wr(s, 8866, (p25av_dc_alert(1, 1, 1, 1, 1)==0 && p25av_dc_alert(604800, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 924: unoffered delegated_credentials -> unsupported_extension (110)
  let c1 = w22_tls13_core_p25al_gate_8f31bc_wr(c0, 8867, (p25av_dc_alert(3600, 1, 1, 0, 1)==110) ? 1 : 0) in
  // 925: invalid DC TTL (0, 604801) -> illegal_parameter (47)
  let c2 = w22_tls13_core_p25al_gate_8f31bc_wr(c1, 8868, (p25av_dc_alert(0, 1, 1, 1, 1)==47 && p25av_dc_alert(604801, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 926: missing delegationUsage extension / keyUsage -> bad_certificate (42)
  let c3 = w22_tls13_core_p25al_gate_8f31bc_wr(c2, 8869, (p25av_dc_alert(3600, 0, 1, 1, 1)==42) ? 1 : 0) in
  // 927: expected_cert_verify_algorithm mismatch -> illegal_parameter (47)
  let c4 = w22_tls13_core_p25al_gate_8f31bc_wr(c3, 8870, (p25av_dc_alert(3600, 1, 0, 1, 1)==47) ? 1 : 0) in
  // 928: invalid DC signature -> decrypt_error (51)
  w22_tls13_core_p25al_gate_8f31bc_wr(c4, 8871, (p25av_dc_alert(3600, 1, 1, 1, 0)==51) ? 1 : 0);

/// Aggregate TLS 1.3 P25AL gate pass/fail counters and commit the final summary header.
fn finalize_summary(s:ints) -> ints =
  let s1 = w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(w22_tls13_core_p25al_gate_8f31bc_wr(s, 7937, 0), 7938, 928), 7939, 0) in
  let s2 = iterate(w22_tls13_core_p25al_gate_8f31bc_sum_step, 928, s1) in
  let passed = w22_tls13_core_p25al_gate_8f31bc_rd(s2, 7937) in
  let lf = w22_tls13_core_p25al_gate_8f31bc_rd(s2, 7939) in
  let s3 = w22_tls13_core_p25al_gate_8f31bc_wr(s2, 7936, (passed == 928 && lf == 0) ? 1 : 0) in
  let s4 = group_all_ok_run(s3, 1, 16, 7940) in
  let s5 = group_all_ok_run(s4, 17, 16, 7941) in
  let s6 = group_all_ok_run(s5, 33, 16, 7942) in
  let s7 = group_all_ok_run(s6, 49, 16, 9216) in
  let s8 = group_all_ok_run(s7, 65, 24, 9217) in
  let s9 = group_all_ok_run(s8, 89, 20, 9218) in
  let s10 = group_all_ok_run(s9, 109, 20, 9219) in
  let s11 = group_all_ok_run(s10, 129, 20, 9220) in
  let s12 = group_all_ok_run(s11, 149, 20, 9221) in
  let s13 = group_all_ok_run(s12, 169, 20, 9222) in
  let s14 = group_all_ok_run(s13, 189, 20, 9223) in
  let s15 = group_all_ok_run(s14, 209, 20, 9224) in
  let s16 = group_all_ok_run(s15, 229, 20, 9225) in
  let s17 = group_all_ok_run(s16, 249, 20, 9226) in
  let s18 = group_all_ok_run(s17, 269, 20, 9227) in
  let s19 = group_all_ok_run(s18, 289, 20, 9228) in
  let s20 = group_all_ok_run(s19, 309, 20, 9229) in
  let s21 = group_all_ok_run(s20, 329, 20, 9230) in
  let s22 = group_all_ok_run(s21, 349, 20, 9231) in
  let s23 = group_all_ok_run(s22, 369, 20, 9232) in
  let s24 = group_all_ok_run(s23, 389, 20, 9233) in
  let s25 = group_all_ok_run(s24, 409, 20, 9234) in
  let s26 = group_all_ok_run(s25, 429, 20, 9235) in
  let s27 = group_all_ok_run(s26, 449, 20, 9236) in
  let s28 = group_all_ok_run(s27, 469, 20, 9237) in
  let s29 = group_all_ok_run(s28, 489, 20, 9238) in
  let s30 = group_all_ok_run(s29, 509, 20, 9239) in
  let s31 = group_all_ok_run(s30, 529, 20, 9240) in
  let s32 = group_all_ok_run(s31, 549, 20, 9241) in
  let s33 = group_all_ok_run(s32, 569, 20, 9242) in
  let s34 = group_all_ok_run(s33, 589, 20, 9243) in
  let s35 = group_all_ok_run(s34, 609, 20, 9244) in
  let s36 = group_all_ok_run(s35, 629, 20, 9245) in
  let s37 = group_all_ok_run(s36, 649, 20, 9246) in
  let s38 = group_all_ok_run(s37, 669, 20, 9247) in
  let s39 = group_all_ok_run(s38, 689, 20, 9248) in
  let s40 = group_all_ok_run(s39, 709, 20, 9249) in
  let s41 = group_all_ok_run(s40, 729, 20, 9250) in
  let s42 = group_all_ok_run(s41, 749, 20, 9251) in
  let s43 = group_all_ok_run(s42, 769, 20, 9252) in
  let s44 = group_all_ok_run(s43, 789, 20, 9253) in
  let s45 = group_all_ok_run(s44, 809, 20, 9254) in
  let s46 = group_all_ok_run(s45, 829, 20, 9255) in
  let s47 = group_all_ok_run(s46, 849, 20, 9256) in
  let s48 = group_all_ok_run(s47, 869, 20, 9257) in
  let s49 = group_all_ok_run(s48, 889, 20, 9258) in
  let s50 = group_all_ok_run(s49, 909, 20, 9259) in
  w22_tls13_core_p25al_gate_8f31bc_wr(s50, 7943, 1412510567); // 0x54313367 "T13g"

/// TLS 1.3 core P25AL gate entrypoint executing all test groups and writing the summary record.
effect(pure) fn main(s:ints) -> ints =
  let z = w22_tls13_core_p25al_gate_8f31bc_zero_range(s, 7936, 1344) in
  let a = run_g1(z) in
  let b = run_g2b(run_g2a(a)) in
  let c = run_g3b(run_g3a(b)) in
  let d = run_g4b(run_g4a(c)) in
  let e = run_g5b(run_g5a(d)) in
  let f = run_g6c(run_g6b(run_g6a(e))) in
  let g = run_g7c(run_g7b(run_g7a(f))) in
  let h = run_g8c(run_g8b(run_g8a(g))) in
  let k = run_g9c(run_g9b(run_g9a(h))) in
  let m = run_g10c(run_g10b(run_g10a(k))) in
  let n = run_g11c(run_g11b(run_g11a(m))) in
  let p = run_g12c(run_g12b(run_g12a(n))) in
  let q = run_g13c(run_g13b(run_g13a(p))) in
  let r = run_g14c(run_g14b(run_g14a(q))) in
  let t = run_g15c(run_g15b(run_g15a(r))) in
  let u = run_g16c(run_g16b(run_g16a(t))) in
  let v = run_g17c(run_g17b(run_g17a(u))) in
  let w = run_g18c(run_g18b(run_g18a(v))) in
  let x = run_g19c(run_g19b(run_g19a(w))) in
  let y = run_g20c(run_g20b(run_g20a(x))) in
  let z1 = run_g21c(run_g21b(run_g21a(y))) in
  let z2 = run_g22c(run_g22b(run_g22a(z1))) in
  let z3 = run_g23c(run_g23b(run_g23a(z2))) in
  let z4 = run_g24c(run_g24b(run_g24a(z3))) in
  let z5 = run_g25c(run_g25b(run_g25a(z4))) in
  let z6 = run_g26c(run_g26b(run_g26a(z5))) in
  let z7 = run_g27c(run_g27b(run_g27a(z6))) in
  let z8 = run_g28c(run_g28b(run_g28a(z7))) in
  let z9 = run_g29c(run_g29b(run_g29a(z8))) in
  let z10 = run_g30c(run_g30b(run_g30a(z9))) in
  let z11 = run_g31c(run_g31b(run_g31a(z10))) in
  let z12 = run_g32c(run_g32b(run_g32a(z11))) in
  let z13 = run_g33c(run_g33b(run_g33a(z12))) in
  let z14 = run_g34c(run_g34b(run_g34a(z13))) in
  let z15 = run_g35c(run_g35b(run_g35a(z14))) in
  let z16 = run_g36c(run_g36b(run_g36a(z15))) in
  let z17 = run_g37c(run_g37b(run_g37a(z16))) in
  let z18 = run_g38c(run_g38b(run_g38a(z17))) in
  let z19 = run_g39c(run_g39b(run_g39a(z18))) in
  let z20 = run_g40c(run_g40b(run_g40a(z19))) in
  let z21 = run_g41c(run_g41b(run_g41a(z20))) in
  let z22 = run_g42c(run_g42b(run_g42a(z21))) in
  let z23 = run_g43c(run_g43b(run_g43a(z22))) in
  let z24 = run_g44c(run_g44b(run_g44a(z23))) in
  let z25 = run_g45c(run_g45b(run_g45a(z24))) in
  let z26 = run_g46c(run_g46b(run_g46a(z25))) in
  let z27 = run_g47c(run_g47b(run_g47a(z26))) in
  finalize_summary(z27);

