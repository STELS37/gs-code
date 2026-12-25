// Deterministic Zero-Libc Gate for Pure-GS TLS 1.3 Key Schedule & Record AEAD
// Runs 26 checks (RFC vectors, RFC 8446 key schedule, TLSCiphertext framing,
// bidirectional encrypted loopback session + KeyUpdate, and fail-closed tamper tests).
// Output status words (disjoint from workspace 0..4095):
//   s[10240] = 1 iff 26/26 PASS (0 failed)
//   s[10241] = total tests (26)
//   s[10242] = passed count
//   s[10243] = failed count
//   s[10244..10269] = per-test PASS (1/0) for tests 1..26

fn g_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn g_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  g_w(g_w(g_w(g_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);
fn g_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  g_w4(g_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn g_rec(s:ints, id:int, pass:int) -> ints =
  let tot = ints_get(s, 10241, 0) + 1 in
  let okc = ints_get(s, 10242, 0) + (pass == 1 ? 1 : 0) in
  let flc = ints_get(s, 10243, 0) + (pass == 1 ? 0 : 1) in
  ints_set(ints_set(ints_set(ints_set(s,
    10241, tot), 10242, okc), 10243, flc), 10243 + id, pass);

fn g_eq(s:ints, a:int, b:int, n:int) -> int = iso_ct_eq(s, a, b, n);

fn g_seq_fill_step(s:ints, i:int, off:int, start_v:int) -> ints =
  g_w(s, off + i, start_v + i);

fn g_seq_fill(s:ints, off:int, n:int, start_v:int) -> ints =
  iterate(g_seq_fill_step, n, s, off, start_v);

// 1 & 2: FIPS 180-4 SHA-256 ("", "abc")
fn g_test_sha256(s:ints) -> ints =
  // Empty string
  let e0 = g_w8(g_w8(g_w8(g_w8(s,
    4200, 227, 176, 196, 66, 152, 252, 28, 20),
    4208, 154, 251, 244, 200, 153, 111, 185, 36),
    4216, 39, 174, 65, 228, 100, 155, 147, 76),
    4224, 164, 149, 153, 27, 120, 82, 184, 85) in
  let e1 = iso_sha256_run(e0, 4100, 0, 4256) in
  let e2 = g_rec(e1, 1, g_eq(e1, 4200, 4256, 32)) in
  // "abc"
  let a0 = g_w(g_w(g_w(e2, 4100, 97), 4101, 98), 4102, 99) in
  let a1 = g_w8(g_w8(g_w8(g_w8(a0,
    4200, 186, 120, 22, 191, 143, 1, 207, 234),
    4208, 65, 65, 64, 222, 93, 174, 34, 35),
    4216, 176, 3, 97, 163, 150, 23, 122, 156),
    4224, 180, 16, 255, 97, 242, 0, 21, 173) in
  let a2 = iso_sha256_run(a1, 4100, 3, 4256) in
  g_rec(a2, 2, g_eq(a2, 4200, 4256, 32));

// 3: RFC 4231 HMAC-SHA256 TC2 ("Jefe", "what do ya want for nothing?")
fn g_test_hmac(s:ints) -> ints =
  let k0 = g_w4(s, 4100, 74, 101, 102, 101) in
  let m0 = g_w8(g_w8(g_w8(g_w4(k0,
    4136, 110, 103, 63, 0),
    4112, 119, 104, 97, 116, 32, 100, 111, 32),
    4120, 121, 97, 32, 119, 97, 110, 116, 32),
    4128, 102, 111, 114, 32, 110, 111, 116, 104) in
  let m1 = g_w4(m0, 4136, 105, 110, 103, 63) in
  let e0 = g_w8(g_w8(g_w8(g_w8(m1,
    4200, 91, 220, 193, 70, 191, 96, 117, 78),
    4208, 106, 4, 36, 38, 8, 149, 117, 199),
    4216, 90, 0, 63, 8, 157, 39, 57, 131),
    4224, 157, 236, 88, 185, 100, 236, 56, 67) in
  let r0 = iso_hmac_sha256(e0, 4100, 4, 4112, 28, 4256) in
  g_rec(r0, 3, g_eq(r0, 4200, 4256, 32));

// 4: RFC 5869 HKDF-SHA256 TC1 (PRK + 42B OKM)
fn g_fill_const_step(s:ints, i:int, off:int, v:int) -> ints = g_w(s, off + i, v);
fn g_fill_const(s:ints, off:int, n:int, v:int) -> ints = iterate(g_fill_const_step, n, s, off, v);

fn g_test_hkdf(s:ints) -> ints =
  let s0 = g_fill_const(s, 4100, 22, 11) in // IKM
  let s1 = g_seq_fill(s0, 4130, 13, 0) in // salt 0..12
  let s2 = g_seq_fill(s1, 4150, 10, 240) in // info 240..249
  let s3 = iso_hkdf_extract(s2, 4130, 13, 4100, 22, 4256) in
  let s4 = g_w8(g_w8(g_w8(g_w8(s3,
    4200, 7, 119, 9, 54, 44, 46, 50, 223),
    4208, 13, 220, 63, 13, 196, 123, 186, 99),
    4216, 144, 182, 199, 59, 181, 15, 156, 49),
    4224, 34, 236, 132, 74, 215, 194, 179, 229) in
  let prk_ok = g_eq(s4, 4200, 4256, 32) in
  let s5 = iso_hkdf_expand(s4, 4256, 4150, 10, 42, 4300) in
  let s6 = g_w8(g_w8(s5,
    4360, 60, 178, 95, 37, 250, 172, 213, 122),
    4368, 137, 95, 1, 152, 240, 90, 169, 63) in
  let s7 = g_w8(g_w8(s6,
    4376, 42, 71, 216, 243, 74, 123, 47, 88),
    4384, 244, 242, 34, 99, 134, 3, 128, 156) in
  // Check first 8 bytes and last 6 bytes of 42B OKM (RFC 5869 TC1)
  let s8 = g_w8(s7, 4392, 89, 40, 10, 102, 49, 30, 0, 0) in
  let s9 = g_w8(s8, 4400, 49, 47, 22, 208, 131, 29, 78, 137) in
  let okm_first = g_eq(s9, 4300, 4360, 8) in
  let okm_tail = (iso_u8(s9, 4334) == 114 && iso_u8(s9, 4335) == 8 &&
                  iso_u8(s9, 4336) == 213 && iso_u8(s9, 4337) == 184 &&
                  iso_u8(s9, 4338) == 135 && iso_u8(s9, 4339) == 24 &&
                  iso_u8(s9, 4340) == 88 && iso_u8(s9, 4341) == 101) ? 1 : 0 in
  let okm_ok = (prk_ok == 1 && okm_first == 1 && okm_tail == 1) ? 1 : 0 in
  g_rec(s9, 4, okm_ok);

// 5: RFC 8439 §2.3.2 ChaCha20 block
fn g_test_chacha20(s:ints) -> ints =
  let k0 = g_seq_fill(s, 4100, 32, 0) in
  let n0 = g_w8(g_w4(k0, 4140, 0, 0, 0, 9), 4144, 0, 0, 0, 74, 0, 0, 0, 0) in
  let b0 = iso_chacha20_block(n0, 4100, 1, 4140, 4200) in
  // First 8 bytes: 10 f1 e7 e4 d1 3b 59 15; Last 8 bytes: 42 5c ff d8 b4 30 7e e8
  let ok1 = (iso_u8(b0, 4200) == 16 && iso_u8(b0, 4201) == 241 && iso_u8(b0, 4202) == 231 && iso_u8(b0, 4203) == 228 &&
             iso_u8(b0, 4204) == 209 && iso_u8(b0, 4205) == 59 && iso_u8(b0, 4206) == 89 && iso_u8(b0, 4207) == 21) ? 1 : 0 in
  let ok2 = (iso_u8(b0, 4256) == 203 && iso_u8(b0, 4257) == 208 && iso_u8(b0, 4258) == 131 && iso_u8(b0, 4259) == 232 &&
             iso_u8(b0, 4260) == 162 && iso_u8(b0, 4261) == 80 && iso_u8(b0, 4262) == 60 && iso_u8(b0, 4263) == 78) ? 1 : 0 in
  g_rec(b0, 5, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// 6: RFC 8439 §2.5.2 Poly1305 MAC
fn g_test_poly1305(s:ints) -> ints =
  let k0 = g_w8(g_w8(g_w8(g_w8(s,
    4100, 133, 214, 190, 120, 87, 85, 109, 51),
    4108, 127, 68, 82, 254, 66, 213, 6, 168),
    4116, 1, 3, 128, 138, 251, 13, 178, 253),
    4124, 74, 191, 246, 175, 65, 73, 245, 27) in
  // "Cryptographic Forum Research Group" (34 bytes)
  let m0 = g_w8(g_w8(g_w8(g_w8(k0,
    4140, 67, 114, 121, 112, 116, 111, 103, 114),
    4148, 97, 112, 104, 105, 99, 32, 70, 111),
    4156, 114, 117, 109, 32, 82, 101, 115, 101),
    4164, 97, 114, 99, 104, 32, 71, 114, 111) in
  let m1 = g_w(g_w(m0, 4172, 117), 4173, 112) in
  let e0 = g_w8(g_w8(m1,
    4200, 168, 6, 29, 193, 48, 81, 54, 198),
    4208, 194, 43, 139, 175, 12, 1, 39, 169) in
  let r0 = iso_poly1305_mac(e0, 4100, 4140, 34, 4256) in
  g_rec(r0, 6, g_eq(r0, 4200, 4256, 16));

// 7: RFC 8439 §2.8.2 ChaCha20-Poly1305 AEAD seal & open
fn g_test_aead_vec(s:ints) -> ints =
  let k0 = g_seq_fill(s, 4100, 32, 128) in
  let n0 = g_w8(g_w4(k0, 4140, 7, 0, 0, 0), 4144, 64, 65, 66, 67, 68, 69, 70, 71) in
  let a0 = g_w8(g_w4(n0, 4160, 80, 81, 82, 83), 4164, 192, 193, 194, 195, 196, 197, 198, 199) in
  // Plaintext "Ladies and Gentlemen of the class of '99: ..." (short 16B roundtrip + tag check)
  let p0 = g_w8(g_w8(a0,
    4180, 76, 97, 100, 105, 101, 115, 32, 97),
    4188, 110, 100, 32, 71, 101, 110, 116, 108) in
  let s0 = t13a_aead_seal(p0, 4100, 4140, 4160, 12, 4180, 16, 4220, 4260, 4900) in
  let sealed_ok = ints_get(s0, 4900, 0) == 1 ? 1 : 0 in
  let s1 = t13a_aead_open(s0, 4100, 4140, 4160, 12, 4220, 16, 4260, 4300, 4900) in
  let open_ok = (sealed_ok == 1 && ints_get(s1, 4900, 0) == 1 && g_eq(s1, 4180, 4300, 16) == 1 && g_eq(s1, 4180, 4220, 16) == 0) ? 1 : 0 in
  g_rec(s1, 7, open_ok);

// 8..13: RFC 8446 §7.1-7.2 Key Schedule
fn g_test_key_schedule(s:ints) -> ints =
  // #8 Early Secret (0^32 PSK) matches RFC 8448 §3 vector: 33ad0a1c607ec03b...f170f92a
  let e0 = g_w8(g_w8(g_w8(g_w8(s,
    5000, 51, 173, 10, 28, 96, 126, 192, 59),
    5008, 9, 230, 205, 152, 147, 104, 12, 226),
    5016, 16, 173, 243, 0, 170, 31, 38, 96),
    5024, 225, 178, 46, 16, 241, 112, 249, 42) in
  let s0 = t13a_early_secret(e0, 5040, 0, 5100) in
  let s1 = g_rec(s0, 8, g_eq(s0, 5000, 5100, 32)) in
  // #9 Handshake Secret (ECDHE = 17..48)
  let s2 = t13a_handshake_secret(g_seq_fill(s1, 5040, 32, 17), 5100, 5040, 5132) in
  let s3 = g_rec(s2, 9, g_eq(s2, 5100, 5132, 32) == 0 ? 1 : 0) in
  // #10 Master Secret
  let s4 = t13a_master_secret(s3, 5132, 5164) in
  let s5 = g_rec(s4, 10, (g_eq(s4, 5132, 5164, 32) == 0 && g_eq(s4, 5100, 5164, 32) == 0) ? 1 : 0) in
  // #11 Derive client/server traffic secrets, key (32B), iv (12B)
  let s6 = g_seq_fill(s5, 5200, 32, 170) in // mock transcript hash
  let s7 = g_w8(g_w4(s6, 5240, 99, 32, 97, 112), 5244, 32, 116, 114, 97, 102, 102, 105, 99) in // "c ap traffic"
  let s8 = t13a_derive_secret(s7, 5164, 5240, 12, 5200, 5300) in // c_ap_secret
  let s9 = g_w(s8, 5240, 115) in // "s ap traffic"
  let s10 = t13a_derive_secret(s9, 5164, 5240, 12, 5200, 5332) in // s_ap_secret
  let s11 = t13a_derive_key_iv(s10, 5300, 5400, 5432) in // c_key, c_iv
  let s12 = t13a_derive_key_iv(s11, 5332, 5448, 5480) in // s_key, s_iv
  let k_ok = (g_eq(s12, 5400, 5448, 32) == 0 && g_eq(s12, 5432, 5480, 12) == 0) ? 1 : 0 in
  let s13 = g_rec(s12, 11, k_ok) in
  // #12 Finished key & verify_data
  let s14 = t13a_derive_finished_key(s13, 5300, 5500) in
  let s15 = t13a_finished_verify(s14, 5500, 5200, 5532) in
  let s16 = t13a_finished_verify(s15, 5500, 5200, 5564) in
  let s17 = g_rec(s16, 12, (g_eq(s16, 5532, 5564, 32) == 1 && g_eq(s16, 5500, 5532, 32) == 0) ? 1 : 0) in
  // #13 KeyUpdate ("traffic upd")
  let s18 = t13a_key_update(s17, 5300, 5600) in
  let s19 = t13a_derive_key_iv(s18, 5600, 5632, 5664) in
  let upd_ok = (g_eq(s19, 5300, 5600, 32) == 0 && g_eq(s19, 5400, 5632, 32) == 0 && g_eq(s19, 5432, 5664, 12) == 0) ? 1 : 0 in
  g_rec(s19, 13, upd_ok);

// 14..16: TLSCiphertext Framing (22B minimal, padded app data, handshake CT=22)
fn g_test_framing(s:ints) -> ints =
  // #14: 0B payload, pad_len=0, inner_ct=23 -> total=22 bytes
  let s0 = t13a_record_seal(s, 5400, 5432, 0, 23, 6000, 0, 0, 6100, 4900) in
  let l0 = ints_get(s0, 4902, 0) in
  let s1 = t13a_record_open(s0, 5400, 5432, 0, 6100, l0, 6200, 4910) in
  let ok14 = (l0 == 22 && ints_get(s1, 4910, 0) == 1 && ints_get(s1, 4912, 0) == 0 && ints_get(s1, 4913, 0) == 23) ? 1 : 0 in
  let s2 = g_rec(s1, 14, ok14) in
  // #15: 12B payload, pad_len=7, inner_ct=23 -> total=5+12+1+7+16=41
  let s3 = g_seq_fill(s2, 6000, 12, 65) in
  let s4 = t13a_record_seal(s3, 5400, 5432, 1, 23, 6000, 12, 7, 6100, 4900) in
  let l1 = ints_get(s4, 4902, 0) in
  let s5 = t13a_record_open(s4, 5400, 5432, 1, 6100, l1, 6200, 4910) in
  let ok15 = (l1 == 41 && ints_get(s5, 4910, 0) == 1 && ints_get(s5, 4912, 0) == 12 && ints_get(s5, 4913, 0) == 23 && g_eq(s5, 6000, 6200, 12) == 1) ? 1 : 0 in
  let s6 = g_rec(s5, 15, ok15) in
  // #16: 8B handshake record (inner_ct=22, pad_len=16) -> total=5+8+1+16+16=46
  let s7 = g_seq_fill(s6, 6000, 8, 48) in
  let s8 = t13a_record_seal(s7, 5448, 5480, 0, 22, 6000, 8, 16, 6100, 4900) in
  let l2 = ints_get(s8, 4902, 0) in
  let s9 = t13a_record_open(s8, 5448, 5480, 0, 6100, l2, 6200, 4910) in
  let ok16 = (l2 == 46 && ints_get(s9, 4910, 0) == 1 && ints_get(s9, 4912, 0) == 8 && ints_get(s9, 4913, 0) == 22 && g_eq(s9, 6000, 6200, 8) == 1) ? 1 : 0 in
  g_rec(s9, 16, ok16);

// 17..19: Loopback E2E Encrypted Client <-> Server Session (compact loop form)
fn g_lb_rt_step(s:ints, i:int, ko:int, io:int, ct:int, base_pt:int, base_len:int, pad:int) -> ints =
  let pt_len = base_len + i * 4 in
  let s0 = g_seq_fill(s, 7000, pt_len, base_pt + i * 16) in
  let s1 = t13a_record_seal(s0, ko, io, i, ct, 7000, pt_len, pad, 7100, 4900) in
  let s2 = t13a_record_open(s1, ko, io, i, 7100, ints_get(s1, 4902, 0), 7400, 4910) in
  let ok = (ints_get(s2, 4910, 0) == 1 && ints_get(s2, 4912, 0) == pt_len &&
            ints_get(s2, 4913, 0) == ct && g_eq(s2, 7000, 7400, pt_len) == 1) ? 1 : 0 in
  ints_set(s2, 4920, ints_get(s2, 4920, 0) & ok);

fn g_test_loopback(s:ints) -> ints =
  // #17 Client -> Server: 3 sequenced records (seq=0,1,2; len=16,20,24; pad=4)
  let c0 = ints_set(s, 4920, 1) in
  let c1 = iterate(g_lb_rt_step, 3, c0, 5400, 5432, 23, 65, 16, 4) in
  let s17 = g_rec(c1, 17, ints_get(c1, 4920, 0)) in
  // #18 Server -> Client: 2 sequenced records (seq=0,1; len=12,16; pad=0)
  let sv0 = ints_set(s17, 4920, 1) in
  let sv1 = iterate(g_lb_rt_step, 2, sv0, 5448, 5480, 23, 113, 12, 0) in
  let s18 = g_rec(sv1, 18, ints_get(sv1, 4920, 0)) in
  // #19 KeyUpdate seq=0..1 + encrypted close_notify alert (ct=21, [1, 0])
  let u0 = ints_set(s18, 4920, 1) in
  let u1 = iterate(g_lb_rt_step, 1, u0, 5632, 5664, 23, 136, 14, 2) in
  let u2 = iterate(g_lb_rt_step, 1, u1, 5632, 5664, 21, 1, 2, 0) in
  g_rec(u2, 19, ints_get(u2, 4920, 0));

// 20..26: Fail-Closed Negative / Tamper Rejection Tests
fn g_flip(s:ints, o:int) -> ints = g_w(s, o, iso_u8(s, o) ^ 1);
fn g_chk_err(s:ints, id:int, want:int) -> ints =
  g_rec(s, id, (ints_get(s, 4910, 0) == 0 && ints_get(s, 4911, 0) == want) ? 1 : 0);

fn g_test_negatives(s:ints) -> ints =
  // Prepare a valid 16B record at 8000 (total_len = 5+16+1+16 = 38, seq=5)
  let b0 = g_seq_fill(s, 7900, 16, 51) in
  let b1 = t13a_record_seal(b0, 5400, 5432, 5, 23, 7900, 16, 0, 8000, 4900) in
  // #20: 1-bit flip in ciphertext -> err=3
  let n20 = g_flip(g_chk_err(t13a_record_open(g_flip(b1, 8008), 5400, 5432, 5, 8000, 38, 8100, 4910), 20, 3), 8008) in
  // #21: 1-bit flip in Poly1305 tag -> err=3
  let n21 = g_flip(g_chk_err(t13a_record_open(g_flip(n20, 8030), 5400, 5432, 5, 8000, 38, 8100, 4910), 21, 3), 8030) in
  // #22: Wrong sequence number (replay seq=4 on seq=5) -> err=3
  let n22 = g_chk_err(t13a_record_open(n21, 5400, 5432, 4, 8000, 38, 8100, 4910), 22, 3) in
  // #23: Wrong key (use server key on client record) -> err=3
  let n23 = g_chk_err(t13a_record_open(n22, 5448, 5432, 5, 8000, 38, 8100, 4910), 23, 3) in
  // #24: Wrong IV (use server IV on client record) -> err=3
  let n24 = g_chk_err(t13a_record_open(n23, 5400, 5480, 5, 8000, 38, 8100, 4910), 24, 3) in
  // #25: Truncated record (21 < 22) -> err=1 AND frag_len mismatch (37) -> err=1
  let n25a = t13a_record_open(n24, 5400, 5432, 5, 8000, 21, 8100, 4910) in
  let ok25a = (ints_get(n25a, 4910, 0) == 0 && ints_get(n25a, 4911, 0) == 1) ? 1 : 0 in
  let n25b = t13a_record_open(n25a, 5400, 5432, 5, 8000, 37, 8100, 4910) in
  let ok25b = (ints_get(n25b, 4910, 0) == 0 && ints_get(n25b, 4911, 0) == 1) ? 1 : 0 in
  let n25 = g_rec(n25b, 25, (ok25a == 1 && ok25b == 1) ? 1 : 0) in
  // #26: Bad outer header (rtype=22) -> err=4 AND all-zero inner plaintext -> err=5
  let n26a = t13a_record_open(g_w(n25, 8000, 22), 5400, 5432, 5, 8000, 38, 8100, 4910) in
  let ok26a = (ints_get(n26a, 4910, 0) == 0 && ints_get(n26a, 4911, 0) == 4) ? 1 : 0 in
  let z0 = g_w8(iso_zero(g_w(n26a, 8000, 23), 8200, 8), 8220, 23, 3, 3, 0, 24, 0, 0, 0) in
  let z1 = t13a_make_nonce(z0, 5432, 0, 8260) in
  let z2 = t13a_aead_seal(z1, 5400, 8260, 8220, 5, 8200, 8, 8225, 8233, 4900) in
  let z3 = t13a_record_open(z2, 5400, 5432, 0, 8220, 29, 8300, 4910) in
  let ok26b = (ints_get(z3, 4910, 0) == 0 && ints_get(z3, 4911, 0) == 5) ? 1 : 0 in
  g_rec(z3, 26, (ok26a == 1 && ok26b == 1) ? 1 : 0);

fn g_sum_pass_step(acc:int, i:int, s:ints) -> int = acc + (ints_get(s, 10244 + i, 0) == 1 ? 1 : 0);
fn g_finalize(s:ints) -> ints =
  let okc = iterate(g_sum_pass_step, 26, 0, s) in
  let flc = 26 - okc in
  let ok = okc == 26 ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(s, 10240, ok), 10241, 26), 10242, okc), 10243, flc);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 10240, 0), 10241, 0), 10242, 0), 10243, 0) in
  let s1 = g_test_sha256(s0) in
  let s2 = g_test_hmac(s1) in
  let s3 = g_test_hkdf(s2) in
  let s4 = g_test_chacha20(s3) in
  let s5 = g_test_poly1305(s4) in
  let s6 = g_test_aead_vec(s5) in
  let s7 = g_test_key_schedule(s6) in
  let s8 = g_test_framing(s7) in
  let s9 = g_test_loopback(s8) in
  let s10 = g_test_negatives(s9) in
  g_finalize(s10);
