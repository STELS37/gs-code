// Unified End-to-End Pure-GS Zero-Libc TLS 1.3 1-RTT + Record AEAD Loopback Gate
// Self-contained isolated bundle (zero std/ imports) combining:
//   - ./tls13_crypto_iso.gs          (isolated FIPS 180-4 SHA-256, HMAC, HKDF, ChaCha20, Poly1305)
//   - ./tls13_record_aead.gs         (RFC 8446 §7.1-7.2 key schedule + §5.1-5.3 TLSCiphertext AEAD)
//   - ../x25519-1rtt/tls13_x25519.gs (RFC 7748 constant-time Curve25519 ECDH)
//   - ../tls13_handshake.gs          (ClientHello encode, ServerHello parse)
//   - this file                      (RFC 8446 §4 1-RTT client SM wired to iso/t13a + 12 E2E checks)
//
// Region ABI: --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
// Disjoint layout:
//   s[0..2047]     : tls13_crypto_iso.gs workspace
//   s[2048..3071]  : tls13_record_aead.gs scratch (empty hash at 2944 etc.)
//   s[4800..5550]  : handshake message buffers & X25519 test vectors
//   s[8000..8511]  : Curve25519 field arithmetic workspace
//   s[8600..10223] : 1-RTT handshake SM state, derived secrets, keys, IVs, transcript
//   s[10240..10255]: summary (ok, 12, passed, failed) + per-test PASS (1/0) for tests 1..12
//   s[11000..12499]: TLSCiphertext record AEAD loopback buffers & status scratch

fn fl_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn fl_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn fl_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  fl_w(fl_w(fl_w(fl_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);
fn fl_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  fl_w4(fl_w4(s, o, a, b, c, d), o + 4, e, f, g, h);
fn fl_u24(s:ints, o:int) -> int =
  (fl_u(s, o) << 16) | (fl_u(s, o + 1) << 8) | fl_u(s, o + 2);

fn fl_zero_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn fl_zero(s:ints, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(fl_zero_step, n, s, dst);
fn fl_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  fl_w(s, dst + i, fl_u(s, src + i));
fn fl_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(fl_copy_step, n, s, src, dst);
fn fl_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (fl_u(s, a + i) ^ fl_u(s, b + i));
fn fl_eq(s:ints, a:int, b:int, n:int) -> int =
  iterate(fl_eq_step, n, 0, s, a, b) == 0 ? 1 : 0;

fn fl_rec(s:ints, id:int, pass:int) -> ints =
  ints_set(s, 10243 + id, pass == 1 ? 1 : 0);

// === Isolated 1-RTT Client Handshake State Machine (mirrors tls13_1rtt_sm.gs) ===
// States: 0=START 1=WAIT_SH 2=WAIT_EE 3=WAIT_CERT_CR 4=WAIT_CERT 5=WAIT_CV 6=WAIT_FIN 7=CONNECTED 8=CLOSED
fn fl_sm_fail(s:ints, err_code:int) -> ints =
  ints_set(ints_set(ints_set(s, 8600, 8), 8601, 0), 8602, err_code);
fn fl_sm_state_ok(s:ints, next_state:int) -> ints =
  ints_get(s, 8601, 0) != 1 ? s : ints_set(s, 8600, next_state);

fn fl_tx_append(s:ints, msg_off:int, msg_len:int) -> ints =
  let cur = ints_get(s, 8603, 0) in
  (msg_len < 0 || cur + msg_len > 1024) ? fl_sm_fail(s, 7) :
  ints_set(fl_copy(s, msg_off, 9200 + cur, msg_len), 8603, cur + msg_len);

fn fl_tx_hash(s:ints) -> ints =
  iso_sha256_run(s, 9200, ints_get(s, 8603, 0), 9072);

fn fl_ct_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  ints_set(s, 9199, ints_get(s, 9199, 0) | (fl_u(s, a + i) ^ fl_u(s, b + i)));
fn fl_ct_eq(s:ints, a:int, b:int, n:int) -> ints =
  iterate(fl_ct_eq_step, n, ints_set(s, 9199, 0), a, b);

fn fl_lbl_hs_traffic(s:ints, is_server:int) -> ints =
  let first = is_server == 1 ? 115 : 99 in
  fl_w8(fl_w4(s, 9168, first, 32, 104, 115), 9172, 32, 116, 114, 97, 102, 102, 105, 99);

fn fl_lbl_ap_traffic(s:ints, is_server:int) -> ints =
  let first = is_server == 1 ? 115 : 99 in
  fl_w8(fl_w4(s, 9168, first, 32, 97, 112), 9172, 32, 116, 114, 97, 102, 102, 105, 99);

fn fl_dw_check7(s:ints, r:int) -> int =
  fl_u(s, r) != 68 ? 0 :
  fl_u(s, r + 1) != 79 ? 0 :
  fl_u(s, r + 2) != 87 ? 0 :
  fl_u(s, r + 3) != 78 ? 0 :
  fl_u(s, r + 4) != 71 ? 0 :
  fl_u(s, r + 5) != 82 ? 0 :
  fl_u(s, r + 6) != 68 ? 0 : 1;

fn fl_has_downgrade(s:ints, sh_off:int) -> int =
  fl_dw_check7(s, sh_off + 30) != 1 ? 0 :
  (fl_u(s, sh_off + 37) == 0 || fl_u(s, sh_off + 37) == 1) ? 1 : 0;

fn fl_sm_init(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    fl_zero(s, 8640, 560),
    8600, 0), 8601, 1), 8602, 0), 8603, 0),
    8604, 0), 8605, 0), 8606, 0), 8607, 0);

fn fl_ch_finish(s:ints, ch_out_off:int) -> ints =
  ints_get(s, 9184, 0) != 1 ? fl_sm_fail(s, 3) :
  fl_sm_state_ok(fl_tx_append(s, ch_out_off, ints_get(s, 9186, 0)), 1);

fn fl_ch_after_kg(s:ints, rand_off:int, pub_out_off:int, ch_out_off:int) -> ints =
  ints_get(s, 9184, 0) != 1 || ints_get(s, 9185, 0) == 1 ? fl_sm_fail(s, 5) :
  fl_ch_finish(tls13_encode_client_hello(s, rand_off, pub_out_off, ch_out_off, 9184), ch_out_off);

fn fl_sm_send_ch(s:ints, rand_off:int, cpriv:int, pub_out:int, ch_out:int) -> ints =
  ints_get(s, 8600, 0) != 0 ? fl_sm_fail(s, 1) :
  fl_ch_after_kg(tls13_x25519_base(s, cpriv, pub_out, 9184), rand_off, pub_out, ch_out);

fn fl_sh_derive_keys(s:ints) -> ints =
  let s0 = t13a_early_secret(s, 2944, 0, 8640) in
  let s1 = t13a_handshake_secret(s0, 8640, 9040, 8672) in
  let s2 = t13a_derive_secret(fl_lbl_hs_traffic(s1, 0), 8672, 9168, 12, 9072, 8736) in
  let s3 = t13a_derive_secret(fl_lbl_hs_traffic(s2, 1), 8672, 9168, 12, 9072, 8768) in
  let s4 = t13a_derive_key_iv(s3, 8736, 8800, 8832) in
  let s5 = t13a_derive_key_iv(s4, 8768, 8844, 8876) in
  ints_set(ints_set(ints_set(s5, 8604, 1), 8606, 0), 8600, 2);

fn fl_sh_hash_if_ok(s:ints) -> ints =
  ints_get(s, 8601, 0) != 1 ? s : fl_sh_derive_keys(fl_tx_hash(s));

fn fl_sh_after_ecdh(s:ints, sh_off:int, sh_len:int) -> ints =
  ints_get(s, 9184, 0) != 1 || ints_get(s, 9185, 0) == 1 ? fl_sm_fail(s, 5) :
  fl_sh_hash_if_ok(fl_tx_append(s, sh_off, sh_len));

fn fl_sh_after_parse(s:ints, sh_off:int, sh_len:int, cpriv:int) -> ints =
  ints_get(s, 9184, 0) != 1 ? fl_sm_fail(s, ints_get(s, 9185, 0) == 3 ? 4 : 3) :
  ints_get(s, 9186, 0) != 4867 ? fl_sm_fail(s, 4) :
  ints_get(s, 9188, 0) != 29 || ints_get(s, 9190, 0) != 32 ? fl_sm_fail(s, 5) :
  fl_sh_after_ecdh(tls13_x25519_scalarmult(s, cpriv, ints_get(s, 9189, 0), 9040, 9184), sh_off, sh_len);

fn fl_sm_recv_sh(s:ints, sh_off:int, sh_len:int, cpriv:int) -> ints =
  ints_get(s, 8600, 0) != 1 ? fl_sm_fail(s, 1) :
  sh_len < 42 ? fl_sm_fail(s, 3) :
  fl_has_downgrade(s, sh_off) == 1 ? fl_sm_fail(s, 4) :
  fl_sh_after_parse(tls13_parse_server_hello(s, sh_off, sh_len, 9184), sh_off, sh_len, cpriv);

fn fl_recv_hs(s:ints, msg_off:int, msg_len:int, want_type:int, next_state:int) -> ints =
  msg_len < 4 ? fl_sm_fail(s, 3) :
  fl_u(s, msg_off) != want_type ? fl_sm_fail(s, 2) :
  fl_u24(s, msg_off + 1) + 4 != msg_len ? fl_sm_fail(s, 3) :
  fl_sm_state_ok(fl_tx_append(s, msg_off, msg_len), next_state);

fn fl_sm_recv_ee(s:ints, off:int, n:int) -> ints =
  ints_get(s, 8600, 0) != 2 ? fl_sm_fail(s, 1) : fl_recv_hs(s, off, n, 8, 3);
fn fl_sm_recv_cert(s:ints, off:int, n:int) -> ints =
  ints_get(s, 8600, 0) != 3 ? fl_sm_fail(s, 1) : fl_recv_hs(s, off, n, 11, 5);
fn fl_sm_recv_cv(s:ints, off:int, n:int) -> ints =
  ints_get(s, 8600, 0) != 5 ? fl_sm_fail(s, 1) : fl_recv_hs(s, off, n, 15, 6);

fn fl_sfin_derive_app(s:ints, cfin_out:int) -> ints =
  let s0 = t13a_master_secret(s, 8672, 8704) in
  let s1 = t13a_derive_secret(fl_lbl_ap_traffic(s0, 0), 8704, 9168, 12, 9072, 8888) in
  let s2 = t13a_derive_secret(fl_lbl_ap_traffic(s1, 1), 8704, 9168, 12, 9072, 8920) in
  let s3 = t13a_derive_key_iv(s2, 8888, 8952, 8984) in
  let s4 = t13a_derive_key_iv(s3, 8920, 8996, 9028) in
  let s5 = t13a_derive_finished_key(s4, 8736, 9104) in
  let s6 = t13a_finished_verify(s5, 9104, 9072, 9136) in
  let s7 = fl_w4(s6, cfin_out, 20, 0, 0, 32) in
  ints_set(ints_set(ints_set(fl_copy(s7, 9136, cfin_out + 4, 32), 8604, 2), 8607, 0), 8600, 7);

fn fl_sfin_app_if_ok(s:ints, cfin_out:int) -> ints =
  ints_get(s, 8601, 0) != 1 ? s : fl_sfin_derive_app(fl_tx_hash(s), cfin_out);

fn fl_sfin_after_eq(s:ints, msg_off:int, msg_len:int, cfin_out:int) -> ints =
  ints_get(s, 9199, 0) != 0 ? fl_sm_fail(s, 6) :
  fl_sfin_app_if_ok(fl_tx_append(s, msg_off, msg_len), cfin_out);

fn fl_sm_recv_sfin(s:ints, msg_off:int, msg_len:int, cfin_out:int) -> ints =
  ints_get(s, 8600, 0) != 6 ? fl_sm_fail(s, 1) :
  msg_len != 36 ? fl_sm_fail(s, 3) :
  fl_u(s, msg_off) != 20 ? fl_sm_fail(s, 2) :
  fl_u24(s, msg_off + 1) != 32 ? fl_sm_fail(s, 3) :
  let s0 = fl_tx_hash(s) in
  let s1 = t13a_derive_finished_key(s0, 8768, 9104) in
  let s2 = t13a_finished_verify(s1, 9104, 9072, 9136) in
  fl_sfin_after_eq(fl_ct_eq(s2, 9136, msg_off + 4, 32), msg_off, msg_len, cfin_out);

fn fl_sm_close(s:ints) -> ints = ints_set(s, 8600, 8);

// === RFC 7748 §6.1 Alice/Bob vectors & handshake builders ===
fn fl_load_alice_bob(s:ints) -> ints =
  let s0 = fl_w8(s, 4800, 119, 7, 109, 10, 115, 24, 165, 125) in
  let s1 = fl_w8(s0, 4808, 60, 22, 193, 114, 81, 178, 102, 69) in
  let s2 = fl_w8(s1, 4816, 223, 76, 47, 135, 235, 192, 153, 42) in
  let s3 = fl_w8(s2, 4824, 177, 119, 251, 165, 29, 185, 44, 42) in
  let s4 = fl_w8(s3, 4832, 93, 171, 8, 126, 98, 74, 138, 75) in
  let s5 = fl_w8(s4, 4840, 121, 225, 127, 139, 131, 128, 14, 230) in
  let s6 = fl_w8(s5, 4848, 111, 59, 177, 41, 38, 24, 182, 253) in
  fl_w8(s6, 4856, 28, 47, 139, 39, 255, 136, 224, 235);

fn fl_load_shared_exp(s:ints) -> ints =
  let s0 = fl_w8(s, 4896, 74, 93, 157, 91, 164, 206, 45, 225) in
  let s1 = fl_w8(s0, 4904, 114, 142, 59, 244, 128, 53, 15, 37) in
  let s2 = fl_w8(s1, 4912, 224, 126, 33, 201, 71, 209, 158, 51) in
  fl_w8(s2, 4920, 118, 240, 155, 60, 30, 22, 23, 66);

fn fl_build_sh(s:ints, pub_off:int) -> ints =
  let s0 = fl_w4(s, 5160, 2, 0, 0, 86) in
  let s1 = fl_w4(s0, 5164, 3, 3, 0, 0) in
  let s2 = fl_zero(s1, 5166, 32) in
  let s3 = fl_w(s2, 5198, 0) in
  let s4 = fl_w4(s3, 5199, 19, 3, 0, 0) in
  let s5 = fl_w4(s4, 5202, 0, 46, 0, 43) in
  let s6 = fl_w4(s5, 5206, 0, 2, 3, 4) in
  let s7 = fl_w4(s6, 5210, 0, 51, 0, 36) in
  let s8 = fl_w4(s7, 5214, 0, 29, 0, 32) in
  fl_copy(s8, pub_off, 5218, 32);

fn fl_build_hs_msgs(s:ints) -> ints =
  let s0 = fl_w4(s, 5264, 8, 0, 0, 2) in
  let s1 = fl_w4(s0, 5268, 0, 0, 0, 0) in
  let s2 = fl_w8(s1, 5344, 11, 0, 0, 8, 0, 0, 0, 0) in
  let s3 = fl_w4(s2, 5352, 0, 0, 0, 0) in
  let s4 = fl_w8(s3, 5384, 15, 0, 0, 8, 4, 3, 0, 4) in
  fl_w4(s4, 5392, 1, 2, 3, 4);

fn fl_build_valid_sfin(s:ints) -> ints =
  let s0 = fl_tx_hash(s) in
  let s1 = t13a_derive_finished_key(s0, 8768, 9104) in
  let s2 = t13a_finished_verify(s1, 9104, 9072, 9136) in
  fl_copy(fl_w4(s2, 5424, 20, 0, 0, 32), 9136, 5428, 32);

// Test 1: X25519 Alice/Bob keygen + RFC 7748 §6.1 shared secret parity
fn fl_t1_x25519(s:ints) -> ints =
  let s0 = fl_load_alice_bob(s) in
  let s1 = tls13_x25519_base(s0, 4800, 4864, 4992) in
  let s2 = tls13_x25519_base(s1, 4832, 4928, 4992) in
  let s3 = tls13_x25519_scalarmult(s2, 4800, 4928, 4960, 4992) in
  let s4 = tls13_x25519_scalarmult(s3, 4832, 4864, 4864, 4992) in
  let s5 = fl_load_shared_exp(s4) in
  let ok = (ints_get(s5, 4992, 0) == 1 &&
            fl_eq(s5, 4960, 4896, 32) == 1 &&
            fl_eq(s5, 4864, 4960, 32) == 1) ? 1 : 0 in
  fl_rec(s5, 1, ok);

// Tests 2..5: Full 1-RTT client handshake SM (ClientHello -> ServerHello -> EE -> Cert -> CV -> SFin -> CONNECTED)
fn fl_t2_finish(s:ints) -> ints =
  let ok2 = (ints_get(s, 8600, 0) == 1 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8603, 0) == 110) ? 1 : 0 in
  fl_rec(s, 2, ok2);

fn fl_t3_finish(s:ints) -> ints =
  let ok3 = (ints_get(s, 8600, 0) == 2 && ints_get(s, 8604, 0) == 1 && fl_eq(s, 9040, 4896, 32) == 1) ? 1 : 0 in
  fl_rec(s, 3, ok3);

fn fl_t2_3_ch_sh(s:ints) -> ints =
  let s0 = fl_build_hs_msgs(fl_build_sh(fl_load_alice_bob(s), 4928)) in
  let s1 = fl_t2_finish(fl_sm_send_ch(fl_sm_init(s0), 5008, 4800, 4864, 5040)) in
  fl_t3_finish(fl_sm_recv_sh(s1, 5160, 90, 4800));

fn fl_t4_finish(s:ints) -> ints =
  let ok4 = (ints_get(s, 8600, 0) == 6 && ints_get(s, 8605, 0) == 0) ? 1 : 0 in
  fl_rec(s, 4, ok4);

fn fl_t5_finish(s:ints) -> ints =
  let ok5 = (ints_get(s, 8600, 0) == 7 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8604, 0) == 2 &&
             fl_u(s, 5472) == 20 && fl_u(s, 5475) == 32) ? 1 : 0 in
  fl_rec(s, 5, ok5);

fn fl_t4_5_fin(s:ints) -> ints =
  let s5 = fl_sm_recv_ee(s, 5264, 6) in
  let s6 = fl_sm_recv_cert(s5, 5344, 12) in
  let s8 = fl_t4_finish(fl_sm_recv_cv(s6, 5384, 12)) in
  fl_t5_finish(fl_sm_recv_sfin(fl_build_valid_sfin(s8), 5424, 36, 5472));

fn fl_t2_5_handshake(s:ints) -> ints =
  fl_t4_5_fin(fl_t2_3_ch_sh(s));

// Tests 6..11: Encrypted TLSCiphertext Record AEAD loopback using handshake-derived keys s[8952..9039]
fn fl_t6_cs_rec(s:ints) -> ints =
  // Payload "GET / HTTP/1.1\r\n" (16B) at s[11000..11015]
  let p0 = fl_w8(fl_w8(s,
    11000, 71, 69, 84, 32, 47, 32, 72, 84),
    11008, 84, 80, 47, 49, 46, 49, 13, 10) in
  let r0 = t13a_record_seal(p0, 8952, 8984, 0, 23, 11000, 16, 0, 11100, 11900) in
  let rok = ints_get(r0, 11900, 0) in
  let rlen = ints_get(r0, 11902, 0) in
  let r1 = t13a_record_open(r0, 8952, 8984, 0, 11100, rlen, 11200, 11910) in
  let ok = (rok == 1 && rlen == 38 &&
            fl_u(r1, 11100) == 23 && fl_u(r1, 11101) == 3 && fl_u(r1, 11102) == 3 &&
            ints_get(r1, 11910, 0) == 1 && ints_get(r1, 11912, 0) == 16 && ints_get(r1, 11913, 0) == 23 &&
            fl_eq(r1, 11000, 11200, 16) == 1) ? 1 : 0 in
  fl_rec(r1, 6, ok);

fn fl_t7_sc_rec(s:ints) -> ints =
  // Payload "HTTP/1.1 200" (12B) at s[11040..11051]
  let sp0 = fl_w8(fl_w4(s, 11040, 72, 84, 84, 80), 11044, 47, 49, 46, 49, 32, 50, 48, 48) in
  let s0 = t13a_record_seal(sp0, 8996, 9028, 0, 23, 11040, 12, 0, 11300, 11900) in
  let sok = ints_get(s0, 11900, 0) in
  let rlen = ints_get(s0, 11902, 0) in
  let s1 = t13a_record_open(s0, 8996, 9028, 0, 11300, rlen, 11400, 11910) in
  let ok = (sok == 1 && rlen == 34 &&
            ints_get(s1, 11910, 0) == 1 && ints_get(s1, 11912, 0) == 12 && ints_get(s1, 11913, 0) == 23 &&
            fl_eq(s1, 11040, 11400, 12) == 1) ? 1 : 0 in
  fl_rec(s1, 7, ok);

fn fl_t8_key_update(s:ints) -> ints =
  let ku0 = t13a_key_update(s, 8888, 11500) in
  let ku1 = t13a_derive_key_iv(ku0, 11500, 11532, 11564) in
  let ku2 = t13a_record_seal(ku1, 11532, 11564, 0, 23, 11000, 16, 0, 11600, 11900) in
  let klen = ints_get(ku2, 11902, 0) in
  let ku3 = t13a_record_open(ku2, 11532, 11564, 0, 11600, klen, 11700, 11910) in
  let ku4 = t13a_record_open(ku3, 8952, 8984, 0, 11600, klen, 11750, 11920) in
  let ok = (fl_eq(ku4, 8952, 11532, 32) == 0 &&
            ints_get(ku4, 11910, 0) == 1 && fl_eq(ku4, 11000, 11700, 16) == 1 &&
            ints_get(ku4, 11920, 0) == 0 && ints_get(ku4, 11921, 0) == 3) ? 1 : 0 in
  fl_rec(ku4, 8, ok);

fn fl_t9_flip(s:ints) -> ints =
  fl_w(s, 11106, fl_u(s, 11106) ^ 1);

fn fl_t9_finish(t0:ints) -> ints =
  let t_ok = ints_get(t0, 11910, 0) in
  let t_err = ints_get(t0, 11911, 0) in
  fl_rec(t0, 9, (t_ok == 0 && t_err == 3) ? 1 : 0);

fn fl_t9_tamper(s:ints) -> ints =
  fl_t9_finish(t13a_record_open(fl_t9_flip(s), 8952, 8984, 0, 11100, 38, 11250, 11910));

fn fl_t10_wrong_dir(s:ints) -> ints =
  let w0 = t13a_record_open(s, 8996, 9028, 0, 11100, 38, 11250, 11910) in
  let ok = (ints_get(w0, 11910, 0) == 0 && ints_get(w0, 11911, 0) == 3) ? 1 : 0 in
  fl_rec(w0, 10, ok);

fn fl_t11_close_notify(s:ints) -> ints =
  let a0 = fl_w(fl_w(s, 11800, 1), 11801, 0) in
  let a1 = t13a_record_seal(a0, 8952, 8984, 1, 21, 11800, 2, 0, 11820, 11900) in
  let alen = ints_get(a1, 11902, 0) in
  let a2 = t13a_record_open(a1, 8952, 8984, 1, 11820, alen, 11860, 11910) in
  let ok = (ints_get(a2, 11910, 0) == 1 && ints_get(a2, 11912, 0) == 2 && ints_get(a2, 11913, 0) == 21 &&
            fl_u(a2, 11860) == 1 && fl_u(a2, 11861) == 0) ? 1 : 0 in
  fl_rec(a2, 11, ok);

fn fl_t6_11_records(s:ints) -> ints =
  fl_t11_close_notify(fl_t10_wrong_dir(fl_t9_tamper(fl_t8_key_update(fl_t7_sc_rec(fl_t6_cs_rec(s))))));

// Test 12: CONNECTED -> CLOSED
fn fl_t12_close(s:ints) -> ints =
  let c0 = fl_sm_close(s) in
  fl_rec(c0, 12, ints_get(c0, 8600, 0) == 8 ? 1 : 0);

fn fl_sum_pass_step(acc:int, i:int, s:ints) -> int =
  acc + (ints_get(s, 10244 + i, 0) == 1 ? 1 : 0);

fn fl_finalize(s:ints) -> ints =
  let okc = iterate(fl_sum_pass_step, 12, 0, s) in
  let flc = 12 - okc in
  let ok = okc == 12 ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(s, 10240, ok), 10241, 12), 10242, okc), 10243, flc);

fn main(s:ints) -> ints =
  let s0 = fl_zero(s, 10240, 16) in
  fl_finalize(fl_t12_close(fl_t6_11_records(fl_t2_5_handshake(fl_t1_x25519(s0)))));
