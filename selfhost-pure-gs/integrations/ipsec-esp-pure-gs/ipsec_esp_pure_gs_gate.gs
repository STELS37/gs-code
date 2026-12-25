// Standalone Pure-GS Zero-Libc IPsec ESP (RFC 4303), AH (RFC 4302) & Anti-Replay (RFC 6479)
// Subsystem: selfhost-pure-gs/integrations/ipsec-esp-pure-gs/ipsec_esp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (no edits to std/).
// Strict single-use linear s:ints discipline via __l_* CPS helpers and pure iterate(...) loops.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// Shim for std/sha256.gs error helper (normally in std/chacha20.gs)
fn std_cc20_fail(s:ints, err:int) -> ints =
  w(w(w(s, 192, 0), 193, err), 194, 0);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn xor_const_step(s:ints, i:int, src:int, dst:int, c:int) -> ints =
  w(s, dst + i, u32_xor(r(s, src + i), c) % 256);

fn fill_const_step(s:ints, i:int, dst:int, c:int) -> ints = w(s, dst + i, c);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..255      std/sha256.gs workspace (96..127 = 32B digest, 192..194 = status)
//   256..1791   MSG scratch buffer for SHA-256 / HMAC-SHA-256
//   1792..1855  HMAC inner/outer digest + key pad scratch
//   2048..2559  PKT raw packet bytes (max 512 bytes)
//   2560..2815  TMP_ICV / expected ICV (16 bytes at 2560..2575)
//   2816..3071  OUT_PAYLOAD decoded payload bytes
//   3072..3327  SA_TABLE (8 entries x 16 words)
//   3584..3839  KEY_BANK (4 keys x 32 bytes)
//   7000..7039  STATE (err, spi, seq, pad_len, nh, payload_len, sa_idx, icv_diff, ...)
//   7936..7983  Gate summary + 40 per-check flags
// ---------------------------------------------------------------------------

// Constants:
//   PROTO_ESP = 50, PROTO_AH = 51
//   ICV_LEN   = 16 (RFC 4868 HMAC-SHA-256-128)
//   ESP_MIN   = 8 + 2 + 16 = 26
//   AH_MIN    = 12 + 16 = 28, AH_PAYLEN = (12 + 16)/4 - 2 = 5
//   WIN_SIZE  = 64

fn sa_base(idx:int) -> int = 3072 + (idx * 16);
fn key_base(kid:int) -> int = 3584 + (kid * 32);

// Read/write 32-bit big-endian unsigned value
fn read_be32(s:ints, off:int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)), u32_or(u32_shl(b2, 8), b3));

fn write_be32(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, u32_and(u32_shr(v, 24), 255)),
          off + 1, u32_and(u32_shr(v, 16), 255)),
          off + 2, u32_and(u32_shr(v, 8), 255)),
          off + 3, u32_and(v, 255));

// ---------------------------------------------------------------------------
// HMAC-SHA-256-128 (RFC 2104 / RFC 4868) reusing std/sha256.gs read-only
// Key at key_base(kid) (32 bytes), message at s[msg_src .. msg_src+msg_len-1]
// Writes 16-byte truncated MAC to s[2560..2575]
// ---------------------------------------------------------------------------
fn __l_hmac_outer(s:ints, kid:int) -> ints =
  // s[96..127] holds inner digest (32 bytes)
  let s1 = copy_range(s, 96, 1792, 32) in
  let s2 = iterate(fill_const_step, 64, s1, 256, 92) in // 0x5c
  let s3 = iterate(xor_const_step, 32, s2, key_base(kid), 256, 92) in
  let s4 = copy_range(s3, 1792, 320, 32) in
  std_sha256_digest_bytes_run(s4, 256, 96);

fn hmac_sha256_128(s:ints, kid:int, msg_src:int, msg_len:int) -> ints =
  (msg_len < 0 || msg_len > 1400) ? w(s, 7000, 15) :
  let s1 = iterate(fill_const_step, 64, s, 256, 54) in // 0x36
  let s2 = iterate(xor_const_step, 32, s1, key_base(kid), 256, 54) in
  let s3 = copy_range(s2, msg_src, 320, msg_len) in
  copy_range(__l_hmac_outer(std_sha256_digest_bytes_run(s3, 256, 64 + msg_len), kid), 96, 2560, 16);

// Constant-time ICV compare over 16 bytes (no early return)
fn ct_cmp_step(s:ints, i:int, a_off:int, b_off:int) -> ints =
  let d = r(s, 7007) in
  let x = u32_xor(r(s, a_off + i), r(s, b_off + i)) in
  w(s, 7007, u32_or(d, x));

fn ct_compare_icv(s:ints, a_off:int, b_off:int, len:int) -> ints =
  iterate(ct_cmp_step, len, w(s, 7007, 0), a_off, b_off);

// ---------------------------------------------------------------------------
// SPI / SA Table & Lookup Guard
// ---------------------------------------------------------------------------
fn sa_init_step(s:ints, i:int) -> ints =
  let b = sa_base(i) in
  zero_range(s, b, 16);

fn sa_table_init(s:ints) -> ints = iterate(sa_init_step, 8, s);

fn sa_install(s:ints, idx:int, spi:int, proto:int, kid:int) -> ints =
  let b = sa_base(idx) in
  w(w(w(w(w(w(w(w(w(w(w(s, b + 0, 1), b + 1, spi), b + 2, proto),
    b + 3, 0), b + 4, 0), b + 5, 0), b + 6, kid), b + 9, 0), b + 10, 0),
    b + 11, 0), b + 12, 0);

fn sa_find_step(s:ints, i:int, spi:int) -> ints =
  (r(s, 7006) != -1) ? s :
  let b = sa_base(i) in
  (r(s, b + 0) == 1 && r(s, b + 1) == spi) ? w(s, 7006, i) : s;

fn __l_sa_check_proto(s:ints, proto:int) -> ints =
  let idx = r(s, 7006) in
  (idx == -1) ? w(s, 7000, 3) :
  let sa_proto = r(s, sa_base(idx) + 2) in
  (sa_proto != proto) ? w(s, 7000, 4) : w(s, 7000, 0);

fn sa_lookup(s:ints, spi:int, proto:int) -> ints =
  // RFC 4303 §2.1: SPI 0..255 reserved (0 = no SA, 1..255 = IANA reserved)
  (spi >= 0 && spi <= 255) ? w(w(s, 7000, 2), 7006, -1) :
  __l_sa_check_proto(iterate(sa_find_step, 8, w(s, 7006, -1), spi), proto);

// ---------------------------------------------------------------------------
// RFC 6479 64-packet Anti-Replay Sliding Window
// Uses 4 x 16-bit bitmap words at sa_base(idx)+4 (0..15), +5 (16..31), +11 (32..47), +12 (48..63)
// Avoids signed i32 bit-31 shifts completely.
// ---------------------------------------------------------------------------
fn ar_shift_once(s:ints, idx:int) -> ints =
  let b = sa_base(idx) in
  let w0 = r(s, b + 4) in
  let w1 = r(s, b + 5) in
  let w2 = r(s, b + 11) in
  let w3 = r(s, b + 12) in
  let c0 = u32_and(u32_shr(w0, 15), 1) in
  let c1 = u32_and(u32_shr(w1, 15), 1) in
  let c2 = u32_and(u32_shr(w2, 15), 1) in
  w(w(w(w(s,
    b + 4, u32_and(u32_shl(w0, 1), 65535)),
    b + 5, u32_and(u32_or(u32_shl(w1, 1), c0), 65535)),
    b + 11, u32_and(u32_or(u32_shl(w2, 1), c1), 65535)),
    b + 12, u32_and(u32_or(u32_shl(w3, 1), c2), 65535));

fn ar_shift_step(s:ints, i:int, idx:int, diff:int) -> ints =
  (i >= diff) ? s : ar_shift_once(s, idx);

fn ar_check(s:ints, idx:int, seq:int) -> ints =
  (seq == 0) ? w(s, 7000, 5) :
  (seq >= 4294967295 || seq < 0) ? w(s, 7000, 6) :
  let b = sa_base(idx) in
  let hi = r(s, b + 3) in
  (seq > hi) ? w(s, 7000, 0) :
  let diff = hi - seq in
  (diff >= 64) ? w(s, 7000, 8) :
  let woff = (diff < 16) ? 4 : (diff < 32) ? 5 : (diff < 48) ? 11 : 12 in
  let sh = diff % 16 in
  let bit = u32_and(u32_shr(r(s, b + woff), sh), 1) in
  (bit != 0) ? w(s, 7000, 7) : w(s, 7000, 0);

fn __l_ar_set_lo(s:ints, b:int, seq:int) -> ints =
  let nlo = r(s, b + 4) in
  w(w(s, b + 3, seq), b + 4, u32_or(nlo, 1));

fn ar_update(s:ints, idx:int, seq:int) -> ints =
  let b = sa_base(idx) in
  let hi = r(s, b + 3) in
  (seq > hi) ? (
    let diff = seq - hi in
    (diff >= 64) ?
      w(w(w(w(w(s, b + 3, seq), b + 4, 1), b + 5, 0), b + 11, 0), b + 12, 0) :
      __l_ar_set_lo(iterate(ar_shift_step, 64, s, idx, diff), b, seq)
  ) : (
    let diff = hi - seq in
    let woff = (diff < 16) ? 4 : (diff < 32) ? 5 : (diff < 48) ? 11 : 12 in
    let sh = diff % 16 in
    w(s, b + woff, u32_or(r(s, b + woff), u32_shl(1, sh)))
  );

// ---------------------------------------------------------------------------
// Next-Header allowlist: IPv4(4), TCP(6), UDP(17), IPv6(41), ICMPv6(58), NoNH(59)
// ---------------------------------------------------------------------------
fn is_valid_nh(nh:int) -> int =
  (nh == 4 || nh == 6 || nh == 17 || nh == 41 || nh == 58 || nh == 59) ? 1 : 0;

// ---------------------------------------------------------------------------
// RFC 4303 §2.4 Padding validation: sequential bytes 1, 2, ..., pad_len
// ---------------------------------------------------------------------------
fn pad_chk_step(s:ints, i:int, pad_off:int) -> ints =
  let expected = i + 1 in
  (r(s, pad_off + i) == expected) ? s : w(s, 7000, 10);

fn validate_esp_padding(s:ints, inner_off:int, inner_len:int) -> ints =
  (inner_len < 2) ? w(s, 7000, 1) :
  let nh = r(s, inner_off + inner_len - 1) in
  let pad_len = r(s, inner_off + inner_len - 2) in
  (is_valid_nh(nh) == 0) ? w(s, 7000, 11) :
  (pad_len < 0 || pad_len > inner_len - 2) ? w(s, 7000, 9) :
  let pad_off = inner_off + inner_len - 2 - pad_len in
  let pay_len = inner_len - 2 - pad_len in
  w(w(w(iterate(pad_chk_step, pad_len, w(s, 7000, 0), pad_off),
      7003, pad_len), 7004, nh), 7005, pay_len);

// ---------------------------------------------------------------------------
// ESP Frame Build & Parse (RFC 4303)
// Format: SPI(4) | Seq(4) | Payload(n) | Pad(1..pad_len) | PadLen(1) | NextHdr(1) | ICV(16)
// ---------------------------------------------------------------------------
fn pad_write_step(s:ints, i:int, dst:int) -> ints = w(s, dst + i, i + 1);

fn esp_build(s:ints, spi:int, seq:int, kid:int, pay_src:int, pay_len:int, pad_len:int, nh:int) -> ints =
  let s1 = write_be32(write_be32(s, 2048, spi), 2052, seq) in
  let s2 = copy_range(s1, pay_src, 2056, pay_len) in
  let pad_off = 2056 + pay_len in
  let s3 = iterate(pad_write_step, pad_len, s2, pad_off) in
  let tr_off = pad_off + pad_len in
  let s4 = w(w(s3, tr_off, pad_len), tr_off + 1, nh) in
  let icv_off = tr_off + 2 in
  let auth_len = icv_off - 2048 in
  let s5 = hmac_sha256_128(s4, kid, 2048, auth_len) in
  w(copy_range(s5, 2560, icv_off, 16), 7008, auth_len + 16);

fn __l_esp_commit(s:ints, idx:int, seq:int, inner_len:int, pad_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let pay_len = inner_len - 2 - pad_len in
  ar_update(copy_range(s, 2056, 2816, pay_len), idx, seq);

fn __l_esp_after_pad(s:ints, idx:int, seq:int, inner_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  __l_esp_commit(s, idx, seq, inner_len, r(s, 7003));

fn __l_esp_after_icv(s:ints, idx:int, seq:int, inner_len:int) -> ints =
  (r(s, 7007) != 0) ? w(s, 7000, 14) :
  __l_esp_after_pad(validate_esp_padding(s, 2056, inner_len), idx, seq, inner_len);

fn __l_esp_after_ar(s:ints, idx:int, seq:int, pkt_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let auth_len = pkt_len - 16 in
  let kid = r(s, sa_base(idx) + 6) in
  let inner_len = auth_len - 8 in
  __l_esp_after_icv(ct_compare_icv(hmac_sha256_128(s, kid, 2048, auth_len), 2048 + auth_len, 2560, 16), idx, seq, inner_len);

fn __l_esp_after_sa(s:ints, seq:int, pkt_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let idx = r(s, 7006) in
  __l_esp_after_ar(ar_check(s, idx, seq), idx, seq, pkt_len);

fn esp_verify(s:ints, pkt_len:int) -> ints =
  (pkt_len < 26 || pkt_len > 512) ? w(s, 7000, 1) :
  let spi = read_be32(s, 2048) in
  let seq = read_be32(s, 2052) in
  __l_esp_after_sa(sa_lookup(w(w(s, 7001, spi), 7002, seq), spi, 50), seq, pkt_len);

// ---------------------------------------------------------------------------
// AH Frame Build & Parse (RFC 4302)
// Format: NextHdr(1) | PayLen(1) | Reserved(2) | SPI(4) | Seq(4) | ICV(16) | Payload(n)
// PayLen = (12 + 16)/4 - 2 = 5. ICV bytes are zeroed during HMAC computation.
// ---------------------------------------------------------------------------
fn ah_build(s:ints, spi:int, seq:int, kid:int, nh:int, pay_src:int, pay_len:int) -> ints =
  let s1 = w(w(w(w(s, 2048, nh), 2049, 5), 2050, 0), 2051, 0) in
  let s2 = write_be32(write_be32(s1, 2052, spi), 2056, seq) in
  let s3 = zero_range(s2, 2060, 16) in
  let s4 = copy_range(s3, pay_src, 2076, pay_len) in
  let tot_len = 28 + pay_len in
  let s5 = hmac_sha256_128(s4, kid, 2048, tot_len) in
  w(copy_range(s5, 2560, 2060, 16), 7008, tot_len);

fn __l_ah_after_icv(s:ints, idx:int, seq:int, nh:int, pay_len:int) -> ints =
  (r(s, 7007) != 0) ? w(s, 7000, 14) :
  ar_update(w(w(w(copy_range(s, 2076, 2816, pay_len), 7000, 0), 7004, nh), 7005, pay_len), idx, seq);

fn __l_ah_after_ar(s:ints, idx:int, seq:int, nh:int, pkt_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let kid = r(s, sa_base(idx) + 6) in
  // Copy packet to 1024.. and zero ICV field (offset 12..27) per RFC 4302 §3.3.3.1
  let s1 = zero_range(copy_range(s, 2048, 1024, pkt_len), 1036, 16) in
  __l_ah_after_icv(ct_compare_icv(hmac_sha256_128(s1, kid, 1024, pkt_len), 2060, 2560, 16), idx, seq, nh, pkt_len - 28);

fn __l_ah_after_sa(s:ints, seq:int, nh:int, pkt_len:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let idx = r(s, 7006) in
  __l_ah_after_ar(ar_check(s, idx, seq), idx, seq, nh, pkt_len);

fn ah_verify(s:ints, pkt_len:int) -> ints =
  (pkt_len < 28 || pkt_len > 512) ? w(s, 7000, 1) :
  let nh = r(s, 2048) in
  let plen = r(s, 2049) in
  let res0 = r(s, 2050) in
  let res1 = r(s, 2051) in
  let spi = read_be32(s, 2052) in
  let seq = read_be32(s, 2056) in
  (res0 != 0 || res1 != 0) ? w(s, 7000, 12) :
  (plen != 5) ? w(s, 7000, 13) :
  (is_valid_nh(nh) == 0) ? w(s, 7000, 11) :
  __l_ah_after_sa(sa_lookup(w(w(s, 7001, spi), 7002, seq), spi, 51), seq, nh, pkt_len);

// ---------------------------------------------------------------------------
// Fixture Setup:
//   KEY 0: byte i = (0xA0 + i) & 0xFF
//   KEY 1: byte i = (0x50 + i) & 0xFF
//   SA 0: SPI = 0x00010001 (65537), ESP (50), kid=0
//   SA 1: SPI = 0x00020002 (131074), AH (51), kid=1
//   SA 2: SPI = 0x00030003 (196611), ESP (50), kid=0
//   SA 3: SPI = 0x00040004 (262148), ESP (50), kid=1
// ---------------------------------------------------------------------------
fn key0_step(s:ints, i:int) -> ints = w(s, key_base(0) + i, (160 + i) % 256);
fn key1_step(s:ints, i:int) -> ints = w(s, key_base(1) + i, (80 + i) % 256);
fn pay_fill_step(s:ints, i:int, base:int, seed:int) -> ints = w(s, base + i, (seed + i * 3) % 256);

fn setup_env(s:ints) -> ints =
  let s1 = sa_table_init(zero_range(s, 7000, 40)) in
  let s2 = iterate(key1_step, 32, iterate(key0_step, 32, s1)) in
  sa_install(sa_install(sa_install(sa_install(s2, 0, 65537, 50, 0), 1, 131074, 51, 1), 2, 196611, 50, 0), 3, 262148, 50, 1);

// Check helpers
fn chk_err(s:ints, id:int, expect_err:int) -> ints =
  rec(s, id, (r(s, 7000) == expect_err) ? 1 : 0);

fn chk_err_nonzero_diff(s:ints, id:int, expect_err:int) -> ints =
  rec(s, id, (r(s, 7000) == expect_err && r(s, 7007) != 0) ? 1 : 0);

fn chk_sa_ok(s:ints, id:int, expect_idx:int) -> ints =
  rec(s, id, (r(s, 7000) == 0 && r(s, 7006) == expect_idx) ? 1 : 0);

fn chk_pad_ok(s:ints, id:int, expect_pad:int, expect_nh:int, expect_pay:int) -> ints =
  rec(s, id, (r(s, 7000) == 0 && r(s, 7003) == expect_pad && r(s, 7004) == expect_nh && r(s, 7005) == expect_pay) ? 1 : 0);

fn chk_pay_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  (r(s, a + i) == r(s, b + i)) ? s : w(s, 7009, 0);

fn __l_chk_pay_eq_done(s:ints, id:int) -> ints = rec(s, id, r(s, 7009));
fn chk_pay_eq(s:ints, id:int, a:int, b:int, n:int) -> ints =
  __l_chk_pay_eq_done(iterate(chk_pay_eq_step, n, w(s, 7009, 1), a, b), id);

// ---------------------------------------------------------------------------
// 40 deterministic checks
// ---------------------------------------------------------------------------
fn tests_1_14(s:ints) -> ints =
  // 1..6: SPI / SA lookup guards
  let s1 = chk_sa_ok(sa_lookup(setup_env(s), 65537, 50), 1, 0) in
  let s2 = chk_err(sa_lookup(s1, 0, 50), 2, 2) in
  let s3 = chk_err(sa_lookup(s2, 255, 50), 3, 2) in
  let s4 = chk_err(sa_lookup(s3, 256, 50), 4, 3) in
  let s5 = chk_err(sa_lookup(s4, 10066329, 50), 5, 3) in
  let s6 = chk_err(sa_lookup(s5, 131074, 50), 6, 4) in
  // 7..14: RFC 6479 64-pkt anti-replay sliding window on SA 2
  let s7 = chk_err(ar_check(s6, 2, 0), 7, 5) in
  let s8 = chk_err(ar_check(s7, 2, 4294967295), 8, 6) in
  let s9 = chk_err(ar_update(ar_check(s8, 2, 1), 2, 1), 9, 0) in
  let s10 = chk_err(ar_check(s9, 2, 1), 10, 7) in
  let s11 = chk_err(ar_update(ar_check(ar_update(ar_check(s10, 2, 10), 2, 10), 2, 5), 2, 5), 11, 0) in
  let s12 = chk_err(ar_check(s11, 2, 5), 12, 7) in
  let s13 = chk_err(ar_check(ar_update(ar_check(s12, 2, 100), 2, 100), 2, 36), 13, 8) in
  chk_err(ar_check(ar_update(ar_check(s13, 2, 37), 2, 37), 2, 37), 14, 7);

fn tests_15_22(s:ints) -> ints =
  // 15..22: RFC 4303 §2.4 padding & next_header
  let s15 = chk_pad_ok(validate_esp_padding(w(w(s, 1400, 0), 1401, 17), 1400, 2), 15, 0, 17, 0) in
  let s16 = chk_pad_ok(validate_esp_padding(w(w(w(s15, 1400, 1), 1401, 1), 1402, 6), 1400, 3), 16, 1, 6, 0) in
  let s17 = chk_pad_ok(validate_esp_padding(w(w(w(w(w(w(s16, 1400, 1), 1401, 2), 1402, 3), 1403, 4), 1404, 4), 1405, 4), 1400, 6), 17, 4, 4, 0) in
  let s18 = chk_pad_ok(validate_esp_padding(w(w(iterate(pad_write_step, 7, s17, 1400), 1407, 7), 1408, 41), 1400, 9), 18, 7, 41, 0) in
  let s19 = chk_err(validate_esp_padding(w(w(w(w(w(s18, 1400, 1), 1401, 3), 1402, 3), 1403, 3), 1404, 6), 1400, 5), 19, 10) in
  let s20 = chk_err(validate_esp_padding(w(w(w(w(w(s19, 1400, 1), 1401, 0), 1402, 3), 1403, 3), 1404, 6), 1400, 5), 20, 10) in
  let s21 = chk_err(validate_esp_padding(w(w(s20, 1400, 20), 1401, 6), 1400, 2), 21, 9) in
  chk_err(validate_esp_padding(w(w(s21, 1400, 0), 1401, 250), 1400, 2), 22, 11);

fn __l_t23_24(s:ints) -> ints =
  let s1 = chk_pad_ok(esp_verify(s, r(s, 7008)), 23, 2, 6, 10) in
  chk_pay_eq(s1, 24, 1500, 2816, 10);

fn __l_t25(s:ints) -> ints = chk_pad_ok(esp_verify(s, r(s, 7008)), 25, 2, 59, 0);
fn __l_t26(s:ints) -> ints = chk_err(esp_verify(s, 25), 26, 1);

fn __l_t27(s:ints) -> ints =
  let plen = r(s, 7008) in
  chk_err_nonzero_diff(esp_verify(w(s, 2056, u32_xor(r(s, 2056), 1)), plen), 27, 14);

fn __l_t28(s:ints) -> ints =
  let plen = r(s, 7008) in
  chk_err_nonzero_diff(esp_verify(w(s, 2048 + plen - 1, u32_xor(r(s, 2048 + plen - 1), 128)), plen), 28, 14);

fn __l_t29(s:ints) -> ints =
  let plen = r(s, 7008) in
  chk_err_nonzero_diff(esp_verify(w(s, 2048 + plen - 16, u32_xor(r(s, 2048 + plen - 16), 1)), plen), 29, 14);

fn __l_t30(s:ints) -> ints = chk_err(esp_verify(s, r(s, 7008)), 30, 7);

fn tests_23_30(s:ints) -> ints =
  let s0 = iterate(pay_fill_step, 10, s, 1500, 17) in
  let s23 = __l_t23_24(esp_build(s0, 65537, 1, 0, 1500, 10, 2, 6)) in
  let s25 = __l_t25(esp_build(s23, 65537, 2, 0, 1500, 0, 2, 59)) in
  let s26 = __l_t26(s25) in
  let s27 = __l_t27(esp_build(s26, 65537, 3, 0, 1500, 10, 2, 6)) in
  let s28 = __l_t28(esp_build(s27, 65537, 4, 0, 1500, 10, 2, 6)) in
  let s29 = __l_t29(esp_build(s28, 65537, 5, 0, 1500, 10, 2, 6)) in
  __l_t30(esp_build(s29, 65537, 1, 0, 1500, 10, 2, 6));

fn __l_t31(s:ints) -> ints = chk_err(ah_verify(s, r(s, 7008)), 31, 0);
fn __l_t32(s:ints) -> ints = chk_err(ah_verify(s, 27), 32, 1);

fn __l_t33(s:ints) -> ints = chk_err(ah_verify(w(s, 2050, 1), r(s, 7008)), 33, 12);
fn __l_t34(s:ints) -> ints = chk_err(ah_verify(w(s, 2049, 4), r(s, 7008)), 34, 13);

fn __l_t35(s:ints) -> ints =
  let plen = r(s, 7008) in
  chk_err_nonzero_diff(ah_verify(w(s, 2076, u32_xor(r(s, 2076), 1)), plen), 35, 14);

fn __l_t36(s:ints) -> ints =
  let plen = r(s, 7008) in
  chk_err_nonzero_diff(ah_verify(w(s, 2048, 6), plen), 36, 14);

fn __l_t37(s:ints) -> ints = chk_err(ah_verify(s, r(s, 7008)), 37, 7);
fn __l_t38(s:ints) -> ints = chk_err(ah_verify(s, r(s, 7008)), 38, 2);

fn __l_t39(s:ints) -> ints = chk_err(esp_verify(s, r(s, 7008)), 39, 0);
fn __l_t39_prep(s:ints) -> ints = esp_verify(s, r(s, 7008));

fn __l_t40(s:ints) -> ints = chk_err_nonzero_diff(esp_verify(s, r(s, 7008)), 40, 14);

fn tests_31_40(s:ints) -> ints =
  let s31 = __l_t31(ah_build(s, 131074, 1, 1, 17, 1500, 12)) in
  let s32 = __l_t32(s31) in
  let s33 = __l_t33(ah_build(s32, 131074, 2, 1, 17, 1500, 12)) in
  let s34 = __l_t34(ah_build(s33, 131074, 3, 1, 17, 1500, 12)) in
  let s35 = __l_t35(ah_build(s34, 131074, 4, 1, 17, 1500, 12)) in
  let s36 = __l_t36(ah_build(s35, 131074, 5, 1, 17, 1500, 12)) in
  let s37 = __l_t37(ah_build(s36, 131074, 1, 1, 17, 1500, 12)) in
  let s38 = __l_t38(ah_build(s37, 42, 1, 1, 17, 1500, 12)) in
  // 39: out-of-order ESP seq=5 after seq=10 on fresh SA 3 (kid=1)
  let s39a = __l_t39_prep(esp_build(s38, 262148, 10, 1, 1500, 8, 2, 6)) in
  let s39 = __l_t39(esp_build(s39a, 262148, 5, 1, 1500, 8, 2, 6)) in
  // 40: cross-SA key isolation (sign with kid=0, target SA 3 which expects kid=1)
  __l_t40(esp_build(s39, 262148, 11, 0, 1500, 8, 2, 6));

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 40 && total == 40) ? 1 : 0 in
  // 0x49505343 = "IPSC" = 1229996867
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1229996867);

fn main(s:ints) -> ints =
  finalize(tests_31_40(tests_23_30(tests_15_22(tests_1_14(zero_range(s, 7936, 64))))));
