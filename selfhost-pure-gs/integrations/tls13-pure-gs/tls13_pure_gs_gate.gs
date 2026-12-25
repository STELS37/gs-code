// Standalone Pure-GS Zero-Libc TLS 1.3 Client Record-Layer & Key-Schedule Gate
// Verifies RFC 8446 / RFC 8448 §3 vectors, ChaCha20-Poly1305 (0x1303) AEAD seal/open,
// ClientHello encode, ServerHello parse, and negative fail-closed checks.
// Strictly single-use linear `ints` passing (O(1) AST under gs_driver_p3.elf).
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result
// Output summary at s[7936..7943]:
//   s[7936] = ok (1 = ALL PASS, 0 = FAIL)
//   s[7937] = checks_passed
//   s[7938] = checks_total (22)
//   s[7939] = first_fail_id (0 = none)
//   s[7940] = kdf_ok
//   s[7941] = record_ok
//   s[7942] = handshake_ok
//   s[7943] = neg_ok
import std/binary
import std/sha256
import std/hmac
import std/hkdf
import std/chacha20
import std/poly1305
import "./tls13_kdf.gs"
import "./tls13_record.gs"
import "./tls13_handshake.gs"

fn g_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn g_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;

fn g_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  g_w(g_w(g_w(g_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn g_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  g_w4(g_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn g_eq4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (g_u(s, o) == a && g_u(s, o + 1) == b && g_u(s, o + 2) == c && g_u(s, o + 3) == d) ? 1 : 0;

fn g_eq8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  g_eq4(s, o, a, b, c, d) & g_eq4(s, o + 4, e, f, g, h);

fn g_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  ints_set(ints_set(ints_set(s, 7938, tot), 7937, pas), 7939, nff);

fn g_rec_buf_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc & (g_u(s, a + i) == g_u(s, b + i) ? 1 : 0);

fn g_buf_eq(s:ints, a:int, b:int, n:int) -> int =
  iterate(g_rec_buf_eq_step, n, 1, s, a, b);

// Seed RFC 8448 §3 inputs in s[4800..4903]
fn g_seed_ecdhe(s:ints) -> ints =
  g_w8(g_w8(g_w8(g_w8(s,
    4800, 139, 212, 5, 79, 181, 91, 157, 99),
    4808, 253, 251, 172, 249, 240, 75, 159, 13),
    4816, 53, 230, 214, 63, 83, 117, 99, 239),
    4824, 212, 98, 114, 144, 15, 137, 73, 45);

fn g_seed_chsh(s:ints) -> ints =
  g_w8(g_w8(g_w8(g_w8(s,
    4832, 134, 12, 6, 237, 192, 120, 88, 238),
    4840, 142, 120, 240, 231, 66, 140, 88, 237),
    4848, 214, 180, 63, 44, 163, 230, 233, 95),
    4856, 2, 237, 6, 60, 240, 225, 202, 216);

fn g_seed_labels(s:ints) -> ints =
  // "c hs traffic", "s hs traffic", "derived"
  g_w4(g_w4(g_w4(g_w8(g_w4(g_w8(s,
    4864, 99, 32, 104, 115, 32, 116, 114, 97),
    4872, 102, 102, 105, 99),
    4880, 115, 32, 104, 115, 32, 116, 114, 97),
    4888, 102, 102, 105, 99),
    4896, 100, 101, 114, 105),
    4900, 118, 101, 100, 0);

// Individual check helpers: each receives `s:ints` as a parameter so the caller
// never binds an `ints`-returning `let` more than once.
fn g_chk_1(s:ints) -> ints =
  g_rec(s, 1,
    g_eq8(s, 5000, 51, 173, 10, 28, 96, 126, 192, 59)
    & g_eq8(s, 5008, 9, 230, 205, 152, 147, 104, 12, 226)
    & g_eq8(s, 5016, 16, 173, 243, 0, 170, 31, 38, 96)
    & g_eq8(s, 5024, 225, 178, 46, 16, 241, 112, 249, 42));

fn g_chk_2(s:ints) -> ints =
  g_rec(s, 2,
    g_eq8(s, 5040, 111, 38, 21, 161, 8, 199, 2, 197)
    & g_eq8(s, 5048, 103, 143, 84, 252, 157, 186, 182, 151)
    & g_eq8(s, 5056, 22, 192, 118, 24, 156, 72, 37, 12)
    & g_eq8(s, 5064, 235, 234, 195, 87, 108, 54, 17, 186));

fn g_chk_3(s:ints) -> ints =
  g_rec(s, 3,
    g_eq8(s, 5080, 29, 200, 38, 233, 54, 6, 170, 111)
    & g_eq8(s, 5088, 220, 10, 173, 193, 47, 116, 27, 1)
    & g_eq8(s, 5096, 4, 106, 166, 185, 159, 105, 30, 210)
    & g_eq8(s, 5104, 33, 169, 240, 202, 4, 63, 190, 172));

fn g_chk_4(s:ints) -> ints =
  g_rec(s, 4,
    g_eq8(s, 5120, 179, 237, 219, 18, 110, 6, 127, 53)
    & g_eq8(s, 5128, 167, 128, 179, 171, 244, 94, 45, 143)
    & g_eq8(s, 5136, 59, 26, 149, 7, 56, 245, 46, 150)
    & g_eq8(s, 5144, 0, 116, 106, 14, 39, 165, 90, 33));

fn g_chk_5(s:ints) -> ints =
  g_rec(s, 5,
    g_eq8(s, 5160, 182, 123, 125, 105, 12, 193, 108, 78)
    & g_eq8(s, 5168, 117, 229, 66, 19, 203, 45, 55, 180)
    & g_eq8(s, 5176, 233, 201, 18, 188, 222, 217, 16, 93)
    & g_eq8(s, 5184, 66, 190, 253, 89, 211, 145, 173, 56));

fn g_chk_6(s:ints) -> ints =
  g_rec(s, 6,
    g_eq8(s, 5200, 172, 112, 68, 63, 127, 227, 189, 175)
    & g_eq8(s, 5208, 86, 139, 29, 205, 176, 167, 243, 254)
    & g_eq8(s, 5216, 160, 152, 188, 161, 137, 195, 69, 91)
    & g_eq8(s, 5224, 164, 31, 205, 157, 72, 131, 72, 164));

fn g_chk_7(s:ints) -> ints =
  g_rec(s, 7,
    g_eq8(s, 5240, 93, 49, 62, 178, 103, 18, 118, 238)
    & g_eq4(s, 5248, 19, 0, 11, 48));

fn g_chk_8(s:ints) -> ints =
  g_rec(s, 8,
    g_eq8(s, 5280, 115, 191, 255, 233, 33, 33, 18, 243)
    & g_eq8(s, 5288, 75, 84, 16, 111, 43, 233, 97, 122)
    & g_eq8(s, 5296, 57, 77, 149, 200, 243, 96, 69, 43)
    & g_eq8(s, 5304, 212, 239, 43, 230, 107, 157, 131, 146));

fn g_chk_9(s:ints) -> ints =
  g_rec(s, 9,
    g_eq8(s, 5320, 91, 211, 199, 27, 131, 110, 11, 118)
    & g_eq4(s, 5328, 187, 115, 38, 95));

fn g_chk_10(s:ints) -> ints =
  g_rec(s, 10,
    g_eq8(s, 5360, 0, 141, 59, 102, 248, 22, 234, 85)
    & g_eq8(s, 5368, 159, 150, 181, 55, 232, 133, 195, 31)
    & g_eq8(s, 5376, 192, 104, 191, 73, 44, 101, 47, 1)
    & g_eq8(s, 5384, 242, 136, 161, 216, 205, 193, 159, 200));

fn g_chk_11(s:ints) -> ints =
  g_rec(s, 11,
    g_eq8(s, 5400, 43, 71, 52, 136, 176, 233, 215, 8)
    & g_eq8(s, 5408, 93, 11, 255, 97, 172, 221, 78, 254)
    & g_eq8(s, 5416, 59, 4, 5, 75, 48, 108, 57, 150)
    & g_eq8(s, 5424, 53, 33, 85, 186, 36, 181, 3, 135));

fn g_chk_12(s:ints) -> ints =
  g_rec(s, 12,
    g_eq8(s, 5440, 24, 223, 6, 132, 61, 19, 160, 139)
    & g_eq8(s, 5448, 242, 164, 73, 132, 76, 95, 138, 71)
    & g_eq8(s, 5456, 128, 1, 188, 77, 76, 98, 121, 132)
    & g_eq8(s, 5464, 213, 164, 29, 168, 208, 64, 41, 25));

fn g_mark_kdf(s:ints) -> ints =
  ints_set(s, 7940, ints_get(s, 7937, 0) == 12 ? 1 : 0);

fn g_kdf_all(s:ints) -> ints =
  let a0 = g_seed_labels(g_seed_chsh(g_seed_ecdhe(s))) in
  let a1 = g_chk_1(tls13_early_secret(a0, 4800, 0, 5000)) in
  let a2 = g_chk_2(tls13_derive_secret(tls13_empty_hash(a1, 5480), 5000, 4896, 7, 5480, 5040)) in
  let a3 = g_chk_3(tls13_handshake_secret(a2, 5000, 4800, 5080)) in
  let a4 = g_chk_4(tls13_derive_secret(a3, 5080, 4864, 12, 4832, 5120)) in
  let a5 = g_chk_5(tls13_derive_secret(a4, 5080, 4880, 12, 4832, 5160)) in
  let a6 = g_chk_7(g_chk_6(tls13_traffic_keys(a5, 5160, 5200, 5240))) in
  let a7 = g_chk_9(g_chk_8(tls13_traffic_keys(a6, 5120, 5280, 5320))) in
  let a8 = g_chk_10(tls13_finished_key(a7, 5160, 5360)) in
  let a9 = g_chk_11(tls13_finished_verify_data(a8, 5360, 4832, 5400)) in
  g_mark_kdf(g_chk_12(tls13_master_secret(a9, 5080, 5440)));

fn g_chk_13(s:ints) -> ints =
  let ok = (ints_get(s, 5900, 0) == 1 && ints_get(s, 5902, 0) == 12 && ints_get(s, 5903, 0) == 22)
         ? g_buf_eq(s, 5600, 5760, 12) : 0 in
  g_rec(s, 13, ok);

fn g_chk_14(s:ints) -> ints =
  let ok = (ints_get(s, 5900, 0) == 1 && ints_get(s, 5902, 0) == 12 && ints_get(s, 5903, 0) == 23)
         ? g_buf_eq(s, 5600, 5760, 12) : 0 in
  g_rec(s, 14, ok);

fn g_mark_rec(s:ints) -> ints =
  ints_set(s, 7941, ints_get(s, 7937, 0) == 14 ? 1 : 0);

fn g_rec_all(s:ints) -> ints =
  let r0 = g_w4(g_w8(s, 5600, 72, 69, 76, 76, 79, 45, 84, 76), 5608, 83, 49, 51, 33) in
  let r1 = tls13_record_seal(r0, 5200, 5240, 0, 22, 5600, 12, 3, 5632, 5900) in
  let r2 = g_chk_13(tls13_record_open(r1, 5200, 5240, 0, 5632, 37, 5760, 5900)) in
  let r3 = tls13_record_seal(r2, 5280, 5320, 1, 23, 5600, 12, 0, 5700, 5900) in
  g_mark_rec(g_chk_14(tls13_record_open(r3, 5280, 5320, 1, 5700, 34, 5760, 5900)));

fn g_hs_seed_sh(s:ints) -> ints =
  // body: ver(2) + rand(32) + sid_len(1,0) + cipher(2,0x1303) + comp(1,0) + ext_len(2,46) + sv_ext(6) + ks_ext(40) = 86B
  // handshake header: 0x02, 0x00, 0x00, 86 => total 90B
  g_w8(g_w8(g_w4(g_w4(g_w4(s,
    6400, 2, 0, 0, 86),
    6404, 3, 3, 17, 34),
    6438, 0, 19, 3, 0),
    6442, 0, 46, 0, 43, 0, 2, 3, 4),
    6450, 0, 51, 0, 36, 0, 29, 0, 32);

fn g_chk_15(s:ints) -> ints =
  let ok = (ints_get(s, 5900, 0) == 1 && ints_get(s, 5902, 0) == 110
          && g_u(s, 6100) == 1 && g_u(s, 6141) == 19 && g_u(s, 6142) == 3
          && g_u(s, 6152) == 3 && g_u(s, 6153) == 4
          && g_u(s, 6250) == 22 && g_u(s, 6251) == 3 && g_u(s, 6252) == 1 && g_u(s, 6254) == 110) ? 1 : 0 in
  g_rec(s, 15, ok);

fn g_chk_16(s:ints) -> ints =
  let ok = (ints_get(s, 5920, 0) == 1 && ints_get(s, 5922, 0) == 4867
          && ints_get(s, 5923, 0) == 772 && ints_get(s, 5924, 0) == 29
          && ints_get(s, 5926, 0) == 32) ? 1 : 0 in
  g_rec(s, 16, ok);

fn g_mark_hs(s:ints) -> ints =
  ints_set(s, 7942, ints_get(s, 7937, 0) == 16 ? 1 : 0);

fn g_hs_all(s:ints) -> ints =
  let h0 = g_w8(g_w8(s, 6000, 1, 2, 3, 4, 5, 6, 7, 8), 6032, 9, 10, 11, 12, 13, 14, 15, 16) in
  let h1 = tls13_wrap_plaintext_record(tls13_encode_client_hello(h0, 6000, 6032, 6100, 5900), 22, 769, 6100, 110, 6250) in
  let h2 = g_hs_seed_sh(g_chk_15(h1)) in
  g_mark_hs(g_chk_16(tls13_parse_server_hello(h2, 6400, 90, 5920)));

fn g_chk_err(s:ints, id:int, st:int, code:int) -> ints =
  g_rec(s, id, (ints_get(s, st, 0) == 0 && ints_get(s, st + 1, 0) == code) ? 1 : 0);

fn g_flip_xor(s:ints, o:int, mask:int) -> ints =
  g_w(s, o, g_u(s, o) ^ mask);

fn g_save_flag(s:ints, slot:int, st:int, code:int) -> ints =
  ints_set(s, slot, (ints_get(s, st, 0) == 0 && ints_get(s, st + 1, 0) == code) ? 1 : 0);

fn g_chk_21(s:ints) -> ints =
  g_rec(s, 21, ints_get(s, 7944, 0) & ints_get(s, 7945, 0) & ints_get(s, 7946, 0));

fn g_chk_22(s:ints) -> ints =
  g_rec(s, 22, ints_get(s, 7947, 0) & ints_get(s, 7948, 0));

fn g_neg_all(s:ints) -> ints =
  // 17. tampered ciphertext
  let n1 = g_flip_xor(g_chk_err(tls13_record_open(g_flip_xor(s, 5640, 1), 5200, 5240, 0, 5632, 37, 5760, 5900), 17, 5900, 3), 5640, 1) in
  // 18. tampered Poly1305 tag
  let n2 = g_flip_xor(g_chk_err(tls13_record_open(g_flip_xor(n1, 5668, 128), 5200, 5240, 0, 5632, 37, 5760, 5900), 18, 5900, 3), 5668, 128) in
  // 19. wrong sequence number
  let n3 = g_chk_err(tls13_record_open(n2, 5200, 5240, 99, 5632, 37, 5760, 5900), 19, 5900, 3) in
  // 20. all-zero inner plaintext (missing inner content type)
  let z0 = tls13_make_nonce(g_w8(t13_zero(n3, 6600, 8), 6620, 23, 3, 3, 0, 24, 0, 0, 0), 5240, 0, 6660) in
  let z1 = tls13_aead_seal(z0, 5200, 6660, 6620, 5, 6600, 8, 6625, 6633, 5900) in
  let n4 = g_chk_err(tls13_record_open(z1, 5200, 5240, 0, 6620, 29, 5760, 5900), 20, 5900, 5) in
  // 21. bad record type / bad legacy version / truncated record
  let r1 = g_save_flag(tls13_record_open(g_w(n4, 5632, 22), 5200, 5240, 0, 5632, 37, 5760, 5900), 7944, 5900, 4) in
  let r2 = g_save_flag(tls13_record_open(g_w(g_w(r1, 5632, 23), 5634, 1), 5200, 5240, 0, 5632, 37, 5760, 5900), 7945, 5900, 4) in
  let r3 = g_save_flag(tls13_record_open(g_w(r2, 5634, 3), 5200, 5240, 0, 5632, 21, 5760, 5900), 7946, 5900, 1) in
  let n5 = g_chk_21(r3) in
  // 22. ServerHello bad supported_versions (0x0303) & truncated
  let sh1 = g_save_flag(tls13_parse_server_hello(g_w(n5, 6449, 3), 6400, 90, 5920), 7947, 5920, 3) in
  let sh2 = g_save_flag(tls13_parse_server_hello(g_w(sh1, 6449, 4), 6400, 50, 5920), 7948, 5920, 1) in
  g_chk_22(sh2);

fn g_finish(s:ints) -> ints =
  let ok = (ints_get(s, 7937, 0) == 22 && ints_get(s, 7938, 0) == 22) ? 1 : 0 in
  ints_set(ints_set(s, 7936, ok), 7943, ok);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0) in
  g_finish(g_neg_all(g_hs_all(g_rec_all(g_kdf_all(s0)))));
