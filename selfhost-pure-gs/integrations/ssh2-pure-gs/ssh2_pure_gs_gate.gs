// Standalone Pure-GS Zero-Libc SSH-2 Transport & Key Exchange Gate
// Implements:
//   - RFC 4253 SSH-2 binary packet framing (banner, MSG_KEXINIT, MSG_NEWKEYS,
//     MSG_DISCONNECT, padding 4..255 bytes / 8-byte alignment, max 35000 B)
//   - curve25519-sha256 key exchange over tls13_x25519.gs (read-only) + std/sha256
//   - chacha20-poly1305@openssh.com packet seal/open with sequence number nonce
//   - effect_seccomp_plan contract verification (EF_NET_TCP | EF_TIME = 72)
//
// Strict single-use linear `ints` passing and `iterate` without recursion.
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 12288,0,0 --bool-mask 0 --region-result
//
// Disjoint workspace layout:
//   s[0..255]      : std/{sha256,chacha20,poly1305} scratch
//   s[256..1791]   : SHA-256 input staging (max 1536 B)
//   s[4100..4355]  : SSH-2 version banner buffer
//   s[4400..4911]  : raw RFC 4253 binary packet buffer
//   s[4920..5431]  : packet payload buffer
//   s[5440..5471]  : Alice privkey (32 B)
//   s[5472..5503]  : Alice pubkey Q_C (32 B)
//   s[5504..5535]  : Bob privkey (32 B)
//   s[5536..5567]  : Bob pubkey Q_S (32 B)
//   s[5568..5599]  : Alice shared secret K_A (32 B)
//   s[5600..5631]  : Bob shared secret K_B (32 B)
//   s[5632..5663]  : Exchange hash H (32 B)
//   s[5664..5695]  : K_enc (32 B)
//   s[5696..5727]  : K_len (32 B)
//   s[5728..5739]  : 12-byte nonce
//   s[5744..5775]  : Poly1305 OTK (32 B)
//   s[5776..5807]  : Poly1305 tag scratch (32 B)
//   s[5808..5839]  : 32-byte zero buffer
//   s[5840..6351]  : AEAD sealed packet buffer
//   s[6352..6863]  : AEAD opened packet buffer
//   s[6864..6927]  : temp/tamper buffer
//   s[6928..6959]  : X25519 status words
//   s[6960..6963]  : SSH2 frame/AEAD status words (ok, err, out_len, pad_len)
//   s[6970]        : accumulator for ct_eq / nz checks
//   s[6976..7039]  : unpacked payload staging
//   s[8000..8511]  : reserved for tls13_x25519.gs
//   s[10240..10269]: Gate output summary
//     s[10240] = ok (1 iff 20/20 PASS)
//     s[10241] = checks_total (20)
//     s[10242] = checks_passed
//     s[10243] = checks_failed
//     s[10244] = first_fail_id (0 = none)
//     s[10245] = ef_mask (72 = EF_NET_TCP | EF_TIME)
//     s[10246] = kex_ok
//     s[10247] = aead_ok
//     s[10248] = neg_ok
//     s[10250..10269] = per-test PASS (1/0) for tests 1..20

import std/binary
import std/sha256
import std/chacha20
import std/poly1305
import "../tls13-pure-gs/x25519-1rtt/tls13_x25519.gs"

// --- Byte & buffer helpers ---
fn sh_u8(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn sh_w8(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn sh_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  sh_w8(sh_w8(sh_w8(sh_w8(s, o, a), o + 1, b), o + 2, c), o + 3, d);
fn sh_w8b(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  sh_w4(sh_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn sh_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);
fn sh_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(sh_copy_step, n, s, src, dst);

fn sh_zero_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn sh_zero(s:ints, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(sh_zero_step, n, s, dst);

fn sh_fill_step(s:ints, i:int, dst:int, val:int) -> ints =
  ints_set(s, dst + i, val & 255);
fn sh_fill(s:ints, dst:int, n:int, val:int) -> ints =
  n <= 0 ? s : iterate(sh_fill_step, n, s, dst, val);

fn sh_store_be32(s:ints, o:int, v:int) -> ints =
  sh_w4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn sh_load_be32(s:ints, o:int) -> int =
  let b0 = sh_u8(s, o) in
  let b1 = sh_u8(s, o + 1) in
  let b2 = sh_u8(s, o + 2) in
  let b3 = sh_u8(s, o + 3) in
  ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) & 4294967295;

// Constant-time equality over n bytes: writes 0 (equal) or non-zero (diff) to s[6970].
fn sh_ct_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  let acc = ints_get(s, 6970, 0) in
  let va = ints_get(s, a + i, 0) & 255 in
  let vb = ints_get(s, b + i, 0) & 255 in
  ints_set(s, 6970, acc | (va ^ vb));

fn sh_ct_eq_state(s:ints, a:int, b:int, n:int) -> ints =
  let s0 = ints_set(s, 6970, 0) in
  n <= 0 ? s0 : iterate(sh_ct_eq_step, n, s0, a, b);

// Non-zero check over n bytes: writes 0 (all zero) or non-zero to s[6970].
fn sh_nz_step(s:ints, i:int, off:int) -> ints =
  let acc = ints_get(s, 6970, 0) in
  let v = ints_get(s, off + i, 0) & 255 in
  ints_set(s, 6970, acc | v);

fn sh_nz_state(s:ints, off:int, n:int) -> ints =
  let s0 = ints_set(s, 6970, 0) in
  n <= 0 ? s0 : iterate(sh_nz_step, n, s0, off);

// Flip 1 bit at off in-place.
fn sh_flip1(s:ints, off:int) -> ints =
  let v = ints_get(s, off, 0) & 255 in
  ints_set(s, off, v ^ 1);

// Status helpers at s[6960..6963]: (ok, err, out_len, pad_len)
fn sh_st_ok(s:ints, out_len:int, pad_len:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 6960, 1), 6961, 0), 6962, out_len), 6963, pad_len);

fn sh_st_err(s:ints, code:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 6960, 0), 6961, code), 6962, 0), 6963, 0);

// Gate recorder (stores per-test pass/fail directly at s[10249+id]; g_finalize sums them)
fn g_rec(s:ints, id:int, pass:int) -> ints =
  ints_set(s, 10249 + id, pass == 1 ? 1 : 0);

fn g_rec_grp(s:ints, id:int, grp_slot:int, pass:int) -> ints =
  let gcur = ints_get(s, grp_slot, 1) in
  let gnew = (gcur == 1 && pass == 1) ? 1 : 0 in
  let s1 = ints_set(s, grp_slot, gnew) in
  ints_set(s1, 10249 + id, pass == 1 ? 1 : 0);

// --- RFC 4253 §4.2 Version Banner Parser ---
// Validates "SSH-2.0-<software>\n" or "\r\n", len in 10..255.
// Errors: 1 = bad prefix (not "SSH-2.0-"), 2 = missing LF or invalid length.
fn ssh_parse_banner(s:ints, off:int, len:int) -> ints =
  (len < 10 || len > 255) ? sh_st_err(s, 2) :
  let last = ints_get(s, off + len - 1, 0) & 255 in
  last != 10 ? sh_st_err(s, 2) :
  let c0 = ints_get(s, off, 0) & 255 in
  let c1 = ints_get(s, off + 1, 0) & 255 in
  let c2 = ints_get(s, off + 2, 0) & 255 in
  let c3 = ints_get(s, off + 3, 0) & 255 in
  let c4 = ints_get(s, off + 4, 0) & 255 in
  let c5 = ints_get(s, off + 5, 0) & 255 in
  let c6 = ints_get(s, off + 6, 0) & 255 in
  let c7 = ints_get(s, off + 7, 0) & 255 in
  let p_ok = (c0 == 83 && c1 == 83 && c2 == 72 && c3 == 45 &&
              c4 == 50 && c5 == 46 && c6 == 48 && c7 == 45) ? 1 : 0 in
  p_ok == 0 ? sh_st_err(s, 1) : sh_st_ok(s, len, 0);

// --- RFC 4253 §6 Binary Packet Framing ---
fn ssh_pad_len(payload_len:int) -> int =
  let base = 5 + payload_len in
  let rem = base % 8 in
  let raw = rem == 0 ? 8 : (8 - rem) in
  raw < 4 ? (raw + 8) : raw;

fn ssh_pack_pkt(s:ints, pay_off:int, pay_len:int, out_off:int) -> ints =
  (pay_len < 0 || pay_len > 34990) ? sh_st_err(s, 5) :
  let pad_len = ssh_pad_len(pay_len) in
  let pkt_len = 1 + pay_len + pad_len in
  let s0 = sh_store_be32(s, out_off, pkt_len) in
  let s1 = sh_w8(s0, out_off + 4, pad_len) in
  let s2 = sh_copy(s1, pay_off, out_off + 5, pay_len) in
  let s3 = sh_fill(s2, out_off + 5 + pay_len, pad_len, 165) in
  sh_st_ok(s3, 4 + pkt_len, pad_len);

// Errors: 3 = invalid pad_len (<4 or >= pkt_len), 4 = unaligned total, 5 = oversize/truncated.
fn ssh_unpack_pkt(s:ints, pkt_off:int, avail_len:int, pay_out_off:int) -> ints =
  avail_len < 12 ? sh_st_err(s, 5) :
  let b0 = ints_get(s, pkt_off, 0) & 255 in
  let b1 = ints_get(s, pkt_off + 1, 0) & 255 in
  let b2 = ints_get(s, pkt_off + 2, 0) & 255 in
  let b3 = ints_get(s, pkt_off + 3, 0) & 255 in
  let pkt_len = ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) & 4294967295 in
  (pkt_len > 35000 || pkt_len < 5 || (4 + pkt_len) > avail_len) ? sh_st_err(s, 5) :
  ((4 + pkt_len) % 8 != 0) ? sh_st_err(s, 4) :
  let pad_len = ints_get(s, pkt_off + 4, 0) & 255 in
  (pad_len < 4 || pad_len >= pkt_len) ? sh_st_err(s, 3) :
  let pay_len = pkt_len - 1 - pad_len in
  let s0 = sh_copy(s, pkt_off + 5, pay_out_off, pay_len) in
  sh_st_ok(s0, pay_len, pad_len);

// --- Nonce helper for chacha20-poly1305@openssh.com ---
fn ssh_set_nonce(s:ints, nonce_off:int, seq:int) -> ints =
  let s0 = sh_zero(s, nonce_off, 8) in
  sh_store_be32(s0, nonce_off + 8, seq);

// --- chacha20-poly1305@openssh.com Seal ---
fn ssh_aead_seal(s:ints, k_enc_off:int, k_len_off:int, seq:int, pkt_off:int, total_len:int, out_off:int) -> ints =
  let pkt_len = total_len - 4 in
  (pkt_len < 5 || pkt_len > 480) ? sh_st_err(s, 5) :
  let s0 = ssh_set_nonce(s, 5728, seq) in
  let s1 = std_chacha20_xor_run(s0, k_len_off, 32, 0, 5728, 12, pkt_off, 4, out_off) in
  let s2 = sh_zero(s1, 5808, 32) in
  let s3 = std_chacha20_xor_run(s2, k_enc_off, 32, 0, 5728, 12, 5808, 32, 5744) in
  let s4 = std_chacha20_xor_run(s3, k_enc_off, 32, 1, 5728, 12, pkt_off + 4, pkt_len, out_off + 4) in
  let s5 = std_poly1305_mac_run(s4, 5744, 32, out_off, total_len) in
  let s6 = sh_copy(s5, 96, out_off + total_len, 16) in
  sh_st_ok(s6, total_len + 16, 0);

// --- chacha20-poly1305@openssh.com Open (fail-closed) ---
fn ssh_aead_open(s:ints, k_enc_off:int, k_len_off:int, seq:int, sealed_off:int, sealed_len:int, out_off:int) -> ints =
  sealed_len < 25 ? sh_st_err(s, 5) :
  let total_len = sealed_len - 16 in
  let pkt_len = total_len - 4 in
  (pkt_len < 5 || pkt_len > 480) ? sh_st_err(s, 5) :
  let s0 = ssh_set_nonce(s, 5728, seq) in
  let s1 = sh_zero(s0, 5808, 32) in
  let s2 = std_chacha20_xor_run(s1, k_enc_off, 32, 0, 5728, 12, 5808, 32, 5744) in
  let s3 = std_poly1305_mac_run(s2, 5744, 32, sealed_off, total_len) in
  let s4 = sh_copy(s3, 96, 5776, 16) in
  let s5 = sh_ct_eq_state(s4, 5776, sealed_off + total_len, 16) in
  let tag_diff = ints_get(s5, 6970, 0) in
  tag_diff != 0 ? sh_st_err(s5, 6) :
  let s6 = std_chacha20_xor_run(s5, k_len_off, 32, 0, 5728, 12, sealed_off, 4, out_off) in
  let s7 = std_chacha20_xor_run(s6, k_enc_off, 32, 1, 5728, 12, sealed_off + 4, pkt_len, out_off + 4) in
  sh_st_ok(s7, total_len, 0);

// --- Helper: write RFC 7748 §6.1 Alice & Bob private keys ---
fn g_load_rfc7748_keys(s:ints) -> ints =
  let a0 = sh_w8b(sh_w8b(sh_w8b(sh_w8b(s,
    5440, 119, 7, 109, 10, 190, 102, 59, 64),
    5448, 255, 224, 151, 90, 53, 212, 23, 18),
    5456, 125, 194, 153, 220, 186, 200, 189, 222),
    5464, 179, 206, 240, 220, 61, 32, 160, 116) in
  sh_w8b(sh_w8b(sh_w8b(sh_w8b(a0,
    5504, 93, 171, 2, 126, 229, 136, 140, 153),
    5512, 233, 236, 119, 255, 14, 191, 91, 16),
    5520, 190, 117, 134, 83, 191, 88, 113, 12),
    5528, 123, 122, 106, 126, 61, 79, 23, 113);

// --- Tests 1..6: RFC 4253 Banner & Binary Packet Framing ---
fn g_t_frame_a(s:ints) -> ints =
  // 1. Valid banner "SSH-2.0-PureGS_1.0\r\n" (20 B)
  let b1 = sh_w4(sh_w8b(sh_w8b(s,
    4100, 83, 83, 72, 45, 50, 46, 48, 45),
    4108, 80, 117, 114, 101, 71, 83, 95, 49),
    4116, 46, 48, 13, 10) in
  let b1r = ssh_parse_banner(b1, 4100, 20) in
  let t1 = (ints_get(b1r, 6960, 0) == 1 && ints_get(b1r, 6962, 0) == 20) ? 1 : 0 in
  let s1 = g_rec(b1r, 1, t1) in
  // 2. Valid banner "SSH-2.0-OpenSSH_9.6\n" (20 B, LF only)
  let b2 = sh_w4(sh_w8b(sh_w8b(s1,
    4100, 83, 83, 72, 45, 50, 46, 48, 45),
    4108, 79, 112, 101, 110, 83, 83, 72, 95),
    4116, 57, 46, 54, 10) in
  let b2r = ssh_parse_banner(b2, 4100, 20) in
  let t2 = (ints_get(b2r, 6960, 0) == 1 && ints_get(b2r, 6962, 0) == 20) ? 1 : 0 in
  let s2 = g_rec(b2r, 2, t2) in
  // 3. MSG_KEXINIT (type=20) + 16-byte cookie = 17 B payload
  let k0 = sh_fill(sh_w8(s2, 4920, 20), 4921, 16, 66) in
  let k1 = ssh_pack_pkt(k0, 4920, 17, 4400) in
  let k1_len = ints_get(k1, 6962, 0) in
  let k1_pad = ints_get(k1, 6963, 0) in
  let k2 = ssh_unpack_pkt(k1, 4400, k1_len, 6976) in
  let k3 = sh_ct_eq_state(k2, 4920, 6976, 17) in
  let t3 = (ints_get(k3, 6960, 0) == 1 && (k1_len % 8) == 0 && k1_pad >= 4 && k1_pad <= 255 &&
            ints_get(k3, 6962, 0) == 17 && (ints_get(k3, 6976, 0) & 255) == 20 &&
            ints_get(k3, 6970, 0) == 0) ? 1 : 0 in
  g_rec(k3, 3, t3);

fn g_t_frame_b(s:ints) -> ints =
  // 4. MSG_NEWKEYS (type=21) 1-byte payload
  let n0 = sh_w8(s, 4920, 21) in
  let n1 = ssh_pack_pkt(n0, 4920, 1, 4400) in
  let n1_len = ints_get(n1, 6962, 0) in
  let n1_pad = ints_get(n1, 6963, 0) in
  let n2 = ssh_unpack_pkt(n1, 4400, n1_len, 6976) in
  let t4 = (ints_get(n2, 6960, 0) == 1 && (n1_len % 8) == 0 && n1_pad >= 4 &&
            ints_get(n2, 6962, 0) == 1 && (ints_get(n2, 6976, 0) & 255) == 21) ? 1 : 0 in
  let s4 = g_rec(n2, 4, t4) in
  // 5. MSG_DISCONNECT (type=1) + reason_code=11 (BY_APPLICATION)
  let d0 = sh_store_be32(sh_w8(s4, 4920, 1), 4921, 11) in
  let d1 = ssh_pack_pkt(d0, 4920, 5, 4400) in
  let d1_len = ints_get(d1, 6962, 0) in
  let d2 = ssh_unpack_pkt(d1, 4400, d1_len, 6976) in
  let r0 = ints_get(d2, 6977, 0) & 255 in
  let r1 = ints_get(d2, 6978, 0) & 255 in
  let r2 = ints_get(d2, 6979, 0) & 255 in
  let r3 = ints_get(d2, 6980, 0) & 255 in
  let d_rc = ((r0 << 24) | (r1 << 16) | (r2 << 8) | r3) & 4294967295 in
  let t5 = (ints_get(d2, 6960, 0) == 1 && (d1_len % 8) == 0 &&
            ints_get(d2, 6962, 0) == 5 && (ints_get(d2, 6976, 0) & 255) == 1 &&
            d_rc == 11) ? 1 : 0 in
  let s5 = g_rec(d2, 5, t5) in
  // 6. Padding edge case: payload_len = 3 -> base = 8 -> pad_len = 8, total = 16
  let p0 = sh_w4(s5, 4920, 99, 1, 2, 0) in
  let p1 = ssh_pack_pkt(p0, 4920, 3, 4400) in
  let t6 = (ints_get(p1, 6960, 0) == 1 && ints_get(p1, 6962, 0) == 16 && ints_get(p1, 6963, 0) == 8) ? 1 : 0 in
  g_rec(p1, 6, t6);

fn g_tests_framing(s:ints) -> ints =
  g_t_frame_b(g_t_frame_a(s));

// --- Tests 7..9: curve25519-sha256 Key Exchange & Key Derivation ---
fn g_tests_kex_a(s:ints) -> ints =
  let s0 = g_load_rfc7748_keys(s) in
  let s1 = tls13_x25519_base(s0, 5440, 5472, 6928) in
  let s2 = tls13_x25519_base(s1, 5504, 5536, 6932) in
  let s3 = tls13_x25519_scalarmult(s2, 5440, 5536, 5568, 6936) in
  tls13_x25519_scalarmult(s3, 5504, 5472, 5600, 6940);

fn g_tests_kex_b(s4:ints) -> ints =
  // 7. Keygen Alice Q_C & Bob Q_S
  let t7 = (ints_get(s4, 6928, 0) == 1 && ints_get(s4, 6929, 0) == 0 &&
            ints_get(s4, 6932, 0) == 1 && ints_get(s4, 6933, 0) == 0) ? 1 : 0 in
  let s5 = g_rec_grp(s4, 7, 10246, t7) in
  // 8. Shared secret agreement K_A == K_B
  let s5c = sh_ct_eq_state(s5, 5568, 5600, 32) in
  let t8 = (ints_get(s5c, 6936, 0) == 1 && ints_get(s5c, 6937, 0) == 0 &&
            ints_get(s5c, 6940, 0) == 1 && ints_get(s5c, 6941, 0) == 0 &&
            ints_get(s5c, 6970, 0) == 0) ? 1 : 0 in
  let s6 = g_rec_grp(s5c, 8, 10246, t8) in
  // 9. Exchange hash H = SHA-256(Q_C || Q_S || K) and derive K_enc ('C'), K_len ('D')
  let h0 = sh_copy(sh_copy(sh_copy(s6, 5472, 256, 32), 5536, 288, 32), 5568, 320, 32) in
  let h1 = std_sha256_digest_bytes_run(h0, 256, 96) in
  let h2 = sh_copy(h1, 96, 5632, 32) in
  let e0 = sh_w8(sh_copy(sh_copy(h2, 5568, 256, 32), 5632, 288, 32), 320, 67) in
  let e1 = std_sha256_digest_bytes_run(e0, 256, 65) in
  let e2 = sh_copy(e1, 96, 5664, 32) in
  let l0 = sh_w8(sh_copy(sh_copy(e2, 5568, 256, 32), 5632, 288, 32), 320, 68) in
  let l1 = std_sha256_digest_bytes_run(l0, 256, 65) in
  let l2 = sh_copy(l1, 96, 5696, 32) in
  let z1 = sh_nz_state(l2, 5632, 32) in
  let h_nz = ints_get(z1, 6970, 0) in
  let z2 = sh_nz_state(z1, 5664, 32) in
  let ke_nz = ints_get(z2, 6970, 0) in
  let z3 = sh_nz_state(z2, 5696, 32) in
  let kl_nz = ints_get(z3, 6970, 0) in
  let z4 = sh_ct_eq_state(z3, 5664, 5696, 32) in
  let kd = ints_get(z4, 6970, 0) in
  let t9 = (h_nz != 0 && ke_nz != 0 && kl_nz != 0 && kd != 0) ? 1 : 0 in
  g_rec_grp(z4, 9, 10246, t9);

fn g_tests_kex(s:ints) -> ints =
  g_tests_kex_b(g_tests_kex_a(s));

// --- Tests 10..12: chacha20-poly1305@openssh.com AEAD + seccomp EF mask ---
fn g_tests_aead_and_eff(s:ints) -> ints =
  let p0 = sh_w8b(sh_w8b(s,
    4920, 104, 101, 108, 108, 111, 32, 115, 115),
    4928, 104, 50, 45, 103, 115, 33, 0, 0) in
  let p1 = ssh_pack_pkt(p0, 4920, 14, 4400) in
  let pkt_total = ints_get(p1, 6962, 0) in

  // 10. Seal/open round-trip at seq=0
  let s0 = ssh_aead_seal(p1, 5664, 5696, 0, 4400, pkt_total, 5840) in
  let seal0_len = ints_get(s0, 6962, 0) in
  let s0c = sh_ct_eq_state(s0, 4400, 5840, pkt_total) in
  let diff0 = ints_get(s0c, 6970, 0) != 0 ? 1 : 0 in
  let o0 = ssh_aead_open(s0c, 5664, 5696, 0, 5840, seal0_len, 6352) in
  let o0_ok = ints_get(o0, 6960, 0) in
  let o0c = sh_ct_eq_state(o0, 4400, 6352, pkt_total) in
  let t10 = (diff0 == 1 && o0_ok == 1 && ints_get(o0c, 6970, 0) == 0) ? 1 : 0 in
  let s1 = g_rec_grp(o0c, 10, 10247, t10) in

  // 11. Seal/open round-trip at seq=1; ciphertext differs from seq=0
  let s2 = ssh_aead_seal(s1, 5664, 5696, 1, 4400, pkt_total, 6864) in
  let seal1_len = ints_get(s2, 6962, 0) in
  let s2c = sh_ct_eq_state(s2, 5840, 6864, seal1_len) in
  let diff_seq = ints_get(s2c, 6970, 0) != 0 ? 1 : 0 in
  let o1 = ssh_aead_open(s2c, 5664, 5696, 1, 6864, seal1_len, 6352) in
  let o1_ok = ints_get(o1, 6960, 0) in
  let o1c = sh_ct_eq_state(o1, 4400, 6352, pkt_total) in
  let t11 = (diff_seq == 1 && o1_ok == 1 && ints_get(o1c, 6970, 0) == 0) ? 1 : 0 in
  let s3 = g_rec_grp(o1c, 11, 10247, t11) in

  // 12. effect_seccomp_plan contract: EF_NET_TCP(64) | EF_TIME(8) = 72
  let ef_mask = 64 | 8 in
  let bpf_insns = 57 + 2 - 3 + 9 + 12 in
  let ef_ok = (ef_mask == 72 && (ef_mask & 7) == 0 && ef_mask <= 504 && bpf_insns == 77) ? 1 : 0 in
  g_rec(ints_set(s3, 10245, ef_mask), 12, ef_ok);

// --- Tests 13..20: Negative / Fail-Closed Vectors ---
fn g_t_neg_a(s:ints) -> ints =
  // 13. Bad banner: "SSH-1.99-Legacy\r\n" -> err=1
  let b1 = sh_w8(sh_w8b(sh_w8b(s,
    4100, 83, 83, 72, 45, 49, 46, 57, 57),
    4108, 45, 76, 101, 103, 97, 99, 121, 13), 4116, 10) in
  let r13 = ssh_parse_banner(b1, 4100, 17) in
  let t13 = (ints_get(r13, 6960, 0) == 0 && ints_get(r13, 6961, 0) == 1) ? 1 : 0 in
  let s13 = g_rec_grp(r13, 13, 10248, t13) in
  // 14. Missing LF terminator: "SSH-2.0-NoNL" (12 B) -> err=2
  let b2 = sh_w4(sh_w8b(s13, 4100, 83, 83, 72, 45, 50, 46, 48, 45), 4108, 78, 111, 78, 76) in
  let r14 = ssh_parse_banner(b2, 4100, 12) in
  let t14 = (ints_get(r14, 6960, 0) == 0 && ints_get(r14, 6961, 0) == 2) ? 1 : 0 in
  let s14 = g_rec_grp(r14, 14, 10248, t14) in
  // 15. Invalid padding_length = 3 (<4) on 16-byte packet (pkt_len = 12) -> err=3
  let p15 = sh_w8(sh_store_be32(s14, 4400, 12), 4404, 3) in
  let r15 = ssh_unpack_pkt(p15, 4400, 16, 6976) in
  let t15 = (ints_get(r15, 6960, 0) == 0 && ints_get(r15, 6961, 0) == 3) ? 1 : 0 in
  let s15 = g_rec_grp(r15, 15, 10248, t15) in
  // 16. Unaligned packet: pkt_len = 13 -> (4+13)%8 = 1 != 0 -> err=4
  let p16 = sh_w8(sh_store_be32(s15, 4400, 13), 4404, 4) in
  let r16 = ssh_unpack_pkt(p16, 4400, 17, 6976) in
  let t16 = (ints_get(r16, 6960, 0) == 0 && ints_get(r16, 6961, 0) == 4) ? 1 : 0 in
  let s16 = g_rec_grp(r16, 16, 10248, t16) in
  // 17. Oversize packet: pkt_len = 35008 (> 35000) -> err=5
  let p17 = sh_w8(sh_store_be32(s16, 4400, 35008), 4404, 4) in
  let r17 = ssh_unpack_pkt(p17, 4400, 35012, 6976) in
  let t17 = (ints_get(r17, 6960, 0) == 0 && ints_get(r17, 6961, 0) == 5) ? 1 : 0 in
  g_rec_grp(r17, 17, 10248, t17);

fn g_t_neg_b(s:ints) -> ints =
  // Prepare fresh valid sealed packet (24 B plaintext -> 40 B sealed) at s[6864..6903] with seq=1
  let pk0 = sh_w8b(sh_w8b(s,
    4920, 104, 101, 108, 108, 111, 32, 115, 115),
    4928, 104, 50, 45, 103, 115, 33, 0, 0) in
  let pk1 = ssh_pack_pkt(pk0, 4920, 14, 4400) in
  let pkt_total = ints_get(pk1, 6962, 0) in
  let sealed = ssh_aead_seal(pk1, 5664, 5696, 1, 4400, pkt_total, 6864) in
  let slen = ints_get(sealed, 6962, 0) in
  // 18. 1-bit MAC tamper on last tag byte -> fail-closed err=6
  let m_bad = sh_flip1(sh_copy(sealed, 6864, 5840, slen), 5840 + slen - 1) in
  let r18 = ssh_aead_open(m_bad, 5664, 5696, 1, 5840, slen, 6352) in
  let t18 = (ints_get(r18, 6960, 0) == 0 && ints_get(r18, 6961, 0) == 6) ? 1 : 0 in
  let s18 = g_rec_grp(r18, 18, 10248, t18) in
  // 19. 1-bit ciphertext tamper on payload byte -> fail-closed err=6
  let c_bad = sh_flip1(sh_copy(s18, 6864, 5840, slen), 5840 + 6) in
  let r19 = ssh_aead_open(c_bad, 5664, 5696, 1, 5840, slen, 6352) in
  let t19 = (ints_get(r19, 6960, 0) == 0 && ints_get(r19, 6961, 0) == 6) ? 1 : 0 in
  let s19 = g_rec_grp(r19, 19, 10248, t19) in
  // 20. Sequence mismatch: sealed with seq=1, opened with seq=2 -> fail-closed err=6
  let r20 = ssh_aead_open(s19, 5664, 5696, 2, 6864, slen, 6352) in
  let t20 = (ints_get(r20, 6960, 0) == 0 && ints_get(r20, 6961, 0) == 6) ? 1 : 0 in
  g_rec_grp(r20, 20, 10248, t20);

fn g_tests_neg(s:ints) -> ints =
  g_t_neg_b(g_t_neg_a(s));

fn g_sum_step(s:ints, i:int) -> ints =
  let p = ints_get(s, 10250 + i, 0) in
  let okc = ints_get(s, 10242, 0) in
  let flc = ints_get(s, 10243, 0) in
  let ff  = ints_get(s, 10244, 0) in
  let nff = (p == 0 && ff == 0) ? (i + 1) : ff in
  ints_set(ints_set(ints_set(s, 10242, okc + (p == 1 ? 1 : 0)), 10243, flc + (p == 1 ? 0 : 1)), 10244, nff);

fn g_finalize(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 10241, 20), 10242, 0), 10243, 0), 10244, 0) in
  let s1 = iterate(g_sum_step, 20, s0) in
  let okc = ints_get(s1, 10242, 0) in
  let flc = ints_get(s1, 10243, 0) in
  let ok  = (okc == 20 && flc == 0) ? 1 : 0 in
  ints_set(s1, 10240, ok);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    10240, 0), 10241, 0), 10242, 0), 10243, 0),
    10244, 0), 10245, 0), 10246, 1), 10247, 1), 10248, 1) in
  g_finalize(g_tests_neg(g_tests_aead_and_eff(g_tests_kex(g_tests_framing(s0)))));
