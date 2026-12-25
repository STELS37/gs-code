// Standalone Pure-GS Zero-Libc DNSSEC Validator (RFC 4034 / RFC 4035 / RFC 1982)
// Subsystem: selfhost-pure-gs/integrations/dnssec-pure-gs/dnssec_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only.
// Pure iterate(...) loops (zero recursion) and single-use linear s:ints passing
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNC
//   2  = ERR_BAD_PROTOCOL
//   3  = ERR_UNSUPPORTED_ALG
//   4  = ERR_EMPTY_PUBKEY
//   5  = ERR_UNSUPPORTED_DIGEST
//   6  = ERR_BAD_DIGEST_LEN
//   7  = ERR_NAME_LOOP
//   8  = ERR_NAME_TRUNC
//   9  = ERR_BAD_LABEL_TYPE
//   10 = ERR_NAME_TOO_LONG
//   11 = ERR_RRSIG_INVERTED
//   12 = ERR_RRSIG_NOT_YET_VALID
//   13 = ERR_RRSIG_EXPIRED
//   14 = ERR_DS_DIGEST_MISMATCH
//   15 = ERR_KEY_TAG_MISMATCH
//   16 = ERR_ALG_MISMATCH
//   17 = ERR_BAD_LABELS_COUNT
//   18 = ERR_SIGNER_MISMATCH
//   19 = ERR_BAD_NSEC3_ALG
//   20 = ERR_BAD_BITMAP
//   21 = ERR_UNSORTED_OWNERS
//   22 = ERR_SHA256_FAIL
//
// Chain-of-trust states:
//   0 = INSECURE
//   1 = SECURE
//   2 = BOGUS
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..255]     : std/sha256.gs scratch workspace (digest output s[96..127], status s[192..194])
//   s[256..1791]  : SHA-256 input buffer (canonical_owner_wire || DNSKEY_rdata)
//   s[2048..2559] : Primary DNS wire message / RDATA input buffer
//   s[2560..3071] : Secondary wire buffer / canonical decoded owner name
//   s[3072..3583] : Tertiary buffer (expected DS digest, signer name, etc.)
//   s[4096..4159] : Parsed DNSKEY struct (ok, err, flags, proto, alg, pk_off, pk_len, key_tag, rd_off, rd_len)
//   s[4160..4223] : Parsed DS struct (ok, err, key_tag, alg, digest_type, dg_off, dg_len)
//   s[4224..4287] : Parsed RRSIG struct (ok, err, type_cov, alg, labels, orig_ttl, exp, inc, key_tag, signer_off, signer_len, sig_off, sig_len)
//   s[4288..4351] : Parsed NSEC/NSEC3 struct (ok, err, kind, f1, f2, iters, salt_len, next_len, bm_off, bm_len, has_a)
//   s[4352..4415] : Name parser & compare output (ok, err, consumed, out_len, labels, cmp_res, jumps)
//   s[4416..4479] : Chain-of-trust SM (state, err, ds_ok, win_ok, kt_ok, alg_ok, proto_ok, order_ok)
//   s[5000..5511] : Name compare buffer A (canonical lowercase wire)
//   s[5512..6023] : Name compare buffer B (canonical lowercase wire)
//   s[6144..6399] : Loop internal scratch & label offset tables (A: 6220.., B: 6290..)
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, wire_ok, canon_ok, chain_ok, magic)
//   s[7944..7975] : Per-check PASS(1)/FAIL(0) flags for checks 1..32

import std/sha256

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, count:int) -> ints =
  iterate(zero_step, count, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, count:int) -> ints =
  iterate(copy_step, count, s, src, dst);

fn rd_u8(s:ints, off:int) -> int = u32_and(r(s, off), 255);
fn rd_u16(s:ints, off:int) -> int =
  u32_or(u32_shl(rd_u8(s, off), 8), rd_u8(s, off + 1));
fn rd_u32(s:ints, off:int) -> int =
  u32_or(u32_shl(rd_u16(s, off), 16), rd_u16(s, off + 2));

fn ascii_lower(c:int) -> int =
  let b = u32_and(c, 255) in
  (b >= 65 && b <= 90) ? (b + 32) : b;

fn dnssec_alg_supported(alg:int) -> int =
  (alg == 8 || alg == 10 || alg == 13 || alg == 14 || alg == 15 || alg == 16) ? 1 : 0;

// ---------------------------------------------------------------------------
// RFC 1982 serial arithmetic (32-bit unsigned modular comparison)
// ---------------------------------------------------------------------------
fn serial_lt(a:int, b:int) -> int =
  let ua = u32(a) in
  let ub = u32(b) in
  ua == ub ? 0 :
  ((ua < ub && (ub - ua) < 2147483648) || (ua > ub && (ua - ub) > 2147483648)) ? 1 : 0;

// Returns 0=OK, 11=INVERTED, 12=NOT_YET_VALID, 13=EXPIRED
fn rrsig_check_window(now:int, sig_inc:int, sig_exp:int) -> int =
  serial_lt(sig_exp, sig_inc) == 1 ? 11 :
  serial_lt(now, sig_inc) == 1 ? 12 :
  serial_lt(sig_exp, now) == 1 ? 13 : 0;

// ---------------------------------------------------------------------------
// RFC 4034 Appendix B key-tag calculation
// ---------------------------------------------------------------------------
fn keytag_step(s:ints, i:int, rd_off:int) -> ints =
  let b = rd_u8(s, rd_off + i) in
  let add = (i % 2 == 1) ? b : (b * 256) in
  w(s, 6144, r(s, 6144) + add);

fn compute_keytag_into(s:ints, rd_off:int, rd_len:int) -> ints =
  let s1 = iterate(keytag_step, rd_len, w(s, 6144, 0), rd_off) in
  let ac = r(s1, 6144) in
  let ac2 = ac + ((ac / 65536) % 65536) in
  w(s1, 6144, ac2 % 65536);

// ---------------------------------------------------------------------------
// Canonical lowercase DNS wire name decoder with compression loop guard
// Output struct at s[4352..4358]: ok, err, consumed, out_len, labels, cmp_res, jumps
// Scratch at s[6145..6152]: cur, jumps, done, out_len, label_cnt, err, consumed, jumped
// ---------------------------------------------------------------------------
fn copy_label_lower_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, ascii_lower(r(s, src + i)));

fn parse_name_step(s:ints, _i:int, msg_base:int, msg_len:int, dst_off:int) -> ints =
  r(s, 6147) != 0 ? s :
  let cur = r(s, 6145) in
  (cur < 0 || cur >= msg_len) ? w(w(s, 6147, 1), 6150, 8) :
  let tag = rd_u8(s, msg_base + cur) in
  tag == 0 ? (
    let olen = r(s, 6148) in
    olen >= 255 ? w(w(s, 6147, 1), 6150, 10) :
    let s1 = w(s, dst_off + olen, 0) in
    let s2 = r(s1, 6152) == 0 ? w(s1, 6151, cur + 1) : s1 in
    w(w(s2, 6148, olen + 1), 6147, 1)
  ) :
  tag >= 192 ? (
    cur + 1 >= msg_len ? w(w(s, 6147, 1), 6150, 8) :
    let hi = u32_and(tag, 63) in
    let lo = rd_u8(s, msg_base + cur + 1) in
    let target = hi * 256 + lo in
    let jumps = r(s, 6146) in
    (target >= cur || target >= msg_len || jumps >= 8) ?
      w(w(s, 6147, 1), 6150, 7) :
    let s1 = r(s, 6152) == 0 ? w(w(s, 6151, cur + 2), 6152, 1) : s in
    w(w(s1, 6145, target), 6146, jumps + 1)
  ) :
  tag >= 64 ? w(w(s, 6147, 1), 6150, 9) :
  (cur + 1 + tag >= msg_len) ? w(w(s, 6147, 1), 6150, 8) :
  let olen = r(s, 6148) in
  (olen + 1 + tag >= 255) ? w(w(s, 6147, 1), 6150, 10) :
  let s1 = w(s, dst_off + olen, tag) in
  let s2 = iterate(copy_label_lower_step, tag, s1, msg_base + cur + 1, dst_off + olen + 1) in
  w(w(w(s2, 6145, cur + 1 + tag), 6148, olen + 1 + tag), 6149, r(s2, 6149) + 1);

fn parse_dns_name(s:ints, msg_base:int, msg_len:int, start_rel:int, dst_off:int) -> ints =
  let s0 = zero_range(s, 4352, 7) in
  let s1 = w(w(w(w(w(w(w(w(s0,
    6145, start_rel),
    6146, 0),
    6147, 0),
    6148, 0),
    6149, 0),
    6150, 0),
    6151, 0),
    6152, 0) in
  let s2 = iterate(parse_name_step, 140, s1, msg_base, msg_len, dst_off) in
  let err = r(s2, 6147) == 0 ? 7 : r(s2, 6150) in
  err != 0 ?
    w(w(s2, 4352, 0), 4353, err) :
    w(w(w(w(w(w(s2,
      4352, 1),
      4353, 0),
      4354, r(s2, 6151)),
      4355, r(s2, 6148)),
      4356, r(s2, 6149)),
      4358, r(s2, 6146));

// ---------------------------------------------------------------------------
// Canonical domain-name comparison (RFC 4034 section 6.1, right-to-left labels)
// Result written to s[4357]: -1 (A < B), 0 (A == B), 1 (A > B)
// ---------------------------------------------------------------------------
fn collect_labels_step(s:ints, _i:int, base:int, name_len:int, tbl:int, cnt_slot:int) -> ints =
  r(s, 6156) != 0 ? s :
  let cur = r(s, 6155) in
  cur >= name_len ? w(s, 6156, 1) :
  let llen = rd_u8(s, base + cur) in
  llen == 0 ? w(s, 6156, 1) :
  let idx = r(s, cnt_slot) in
  let s1 = w(s, tbl + idx, cur) in
  w(w(s1, cnt_slot, idx + 1), 6155, cur + 1 + llen);

fn cmp_bytes_step(s:ints, i:int, offA:int, offB:int) -> ints =
  r(s, 6158) != 0 ? s :
  let a = ascii_lower(r(s, offA + i)) in
  let b = ascii_lower(r(s, offB + i)) in
  a < b ? w(w(s, 6157, -1), 6158, 1) :
  a > b ? w(w(s, 6157, 1), 6158, 1) : s;

fn cmp_labels_rtl_step(s:ints, k:int, baseA:int, baseB:int) -> ints =
  r(s, 6156) != 0 ? s :
  let cntA = r(s, 6153) in
  let cntB = r(s, 6154) in
  (k >= cntA && k >= cntB) ? w(w(s, 6157, 0), 6156, 1) :
  k >= cntA ? w(w(s, 6157, -1), 6156, 1) :
  k >= cntB ? w(w(s, 6157, 1), 6156, 1) :
  let pA = r(s, 6220 + (cntA - 1 - k)) in
  let pB = r(s, 6290 + (cntB - 1 - k)) in
  let lA = rd_u8(s, baseA + pA) in
  let lB = rd_u8(s, baseB + pB) in
  let minl = lA < lB ? lA : lB in
  let s1 = iterate(cmp_bytes_step, minl, w(s, 6158, 0), baseA + pA + 1, baseB + pB + 1) in
  r(s1, 6158) != 0 ? w(s1, 6156, 1) :
  lA < lB ? w(w(s1, 6157, -1), 6156, 1) :
  lA > lB ? w(w(s1, 6157, 1), 6156, 1) : s1;

fn compare_canon_names(s:ints, baseA:int, lenA:int, baseB:int, lenB:int) -> ints =
  let s0 = w(w(w(w(s, 6153, 0), 6155, 0), 6156, 0), 6157, 0) in
  let s1 = iterate(collect_labels_step, 64, s0, baseA, lenA, 6220, 6153) in
  let s2 = w(w(w(s1, 6154, 0), 6155, 0), 6156, 0) in
  let s3 = iterate(collect_labels_step, 64, s2, baseB, lenB, 6290, 6154) in
  let s4 = iterate(cmp_labels_rtl_step, 64, w(s3, 6156, 0), baseA, baseB) in
  w(s4, 4357, r(s4, 6157));

// ---------------------------------------------------------------------------
// RFC 4034 Wire Parsers: DNSKEY, DS, RRSIG, NSEC, NSEC3
// ---------------------------------------------------------------------------
fn parse_dnskey(s:ints, rd_off:int, rd_len:int) -> ints =
  let s0 = zero_range(s, 4096, 12) in
  rd_len < 4 ? w(w(s0, 4096, 0), 4097, 1) :
  let flags = rd_u16(s0, rd_off) in
  let proto = rd_u8(s0, rd_off + 2) in
  let alg = rd_u8(s0, rd_off + 3) in
  proto != 3 ? w(w(s0, 4096, 0), 4097, 2) :
  dnssec_alg_supported(alg) == 0 ? w(w(s0, 4096, 0), 4097, 3) :
  rd_len == 4 ? w(w(s0, 4096, 0), 4097, 4) :
  let s1 = compute_keytag_into(s0, rd_off, rd_len) in
  let kt = r(s1, 6144) in
  w(w(w(w(w(w(w(w(w(w(s1,
    4096, 1),
    4097, 0),
    4098, flags),
    4099, proto),
    4100, alg),
    4101, rd_off + 4),
    4102, rd_len - 4),
    4103, kt),
    4104, rd_off),
    4105, rd_len);

fn parse_ds(s:ints, rd_off:int, rd_len:int) -> ints =
  let s0 = zero_range(s, 4160, 8) in
  rd_len < 4 ? w(w(s0, 4160, 0), 4161, 1) :
  let kt = rd_u16(s0, rd_off) in
  let alg = rd_u8(s0, rd_off + 2) in
  let dtype = rd_u8(s0, rd_off + 3) in
  dnssec_alg_supported(alg) == 0 ? w(w(s0, 4160, 0), 4161, 3) :
  dtype != 2 ? w(w(s0, 4160, 0), 4161, 5) :
  (rd_len - 4) != 32 ? w(w(s0, 4160, 0), 4161, 6) :
  w(w(w(w(w(w(w(s0,
    4160, 1),
    4161, 0),
    4162, kt),
    4163, alg),
    4164, dtype),
    4165, rd_off + 4),
    4166, 32);

fn parse_rrsig(s:ints, msg_base:int, msg_len:int, rd_off_rel:int, rd_len:int, signer_dst:int) -> ints =
  let s0 = zero_range(s, 4224, 16) in
  rd_len < 19 ? w(w(s0, 4224, 0), 4225, 1) :
  let rd_abs = msg_base + rd_off_rel in
  let type_cov = rd_u16(s0, rd_abs) in
  let alg = rd_u8(s0, rd_abs + 2) in
  let labels = rd_u8(s0, rd_abs + 3) in
  let orig_ttl = rd_u32(s0, rd_abs + 4) in
  let sig_exp = rd_u32(s0, rd_abs + 8) in
  let sig_inc = rd_u32(s0, rd_abs + 12) in
  let kt = rd_u16(s0, rd_abs + 16) in
  dnssec_alg_supported(alg) == 0 ? w(w(s0, 4224, 0), 4225, 3) :
  let s1 = parse_dns_name(s0, msg_base, msg_len, rd_off_rel + 18, signer_dst) in
  r(s1, 4352) != 1 ? w(w(s1, 4224, 0), 4225, r(s1, 4353)) :
  let consumed = r(s1, 4354) - (rd_off_rel + 18) in
  let sig_rel = rd_off_rel + 18 + consumed in
  let sig_len = rd_len - (18 + consumed) in
  sig_len <= 0 ? w(w(s1, 4224, 0), 4225, 1) :
  w(w(w(w(w(w(w(w(w(w(w(w(w(s1,
    4224, 1),
    4225, 0),
    4226, type_cov),
    4227, alg),
    4228, labels),
    4229, orig_ttl),
    4230, sig_exp),
    4231, sig_inc),
    4232, kt),
    4233, signer_dst),
    4234, r(s1, 4355)),
    4235, msg_base + sig_rel),
    4236, sig_len);

fn scan_bitmap_step(s:ints, _i:int, bm_off:int, bm_len:int) -> ints =
  r(s, 6156) != 0 ? s :
  let cur = r(s, 6155) in
  cur == bm_len ? w(s, 6156, 1) :
  cur + 2 > bm_len ? w(w(s, 6156, 1), 6150, 20) :
  let win = rd_u8(s, bm_off + cur) in
  let wlen = rd_u8(s, bm_off + cur + 1) in
  (wlen < 1 || wlen > 32 || cur + 2 + wlen > bm_len) ? w(w(s, 6156, 1), 6150, 20) :
  let has_a = (win == 0 && u32_and(rd_u8(s, bm_off + cur + 2), 64) != 0) ? 1 : r(s, 6159) in
  w(w(s, 6159, has_a), 6155, cur + 2 + wlen);

fn parse_nsec(s:ints, msg_base:int, msg_len:int, rd_off_rel:int, rd_len:int, next_dst:int) -> ints =
  let s0 = zero_range(s, 4288, 12) in
  rd_len < 4 ? w(w(s0, 4288, 0), 4289, 1) :
  let s1 = parse_dns_name(s0, msg_base, msg_len, rd_off_rel, next_dst) in
  r(s1, 4352) != 1 ? w(w(s1, 4288, 0), 4289, r(s1, 4353)) :
  let name_cons = r(s1, 4354) - rd_off_rel in
  let bm_len = rd_len - name_cons in
  let bm_off = msg_base + rd_off_rel + name_cons in
  bm_len < 3 ? w(w(s1, 4288, 0), 4289, 20) :
  let s2 = w(w(w(w(s1, 6155, 0), 6156, 0), 6150, 0), 6159, 0) in
  let s3 = iterate(scan_bitmap_step, 16, s2, bm_off, bm_len) in
  r(s3, 6150) != 0 ? w(w(s3, 4288, 0), 4289, r(s3, 6150)) :
  w(w(w(w(w(w(w(w(s3,
    4288, 1),
    4289, 0),
    4290, 47),
    4291, next_dst),
    4292, r(s3, 4355)),
    4296, bm_off),
    4297, bm_len),
    4298, r(s3, 6159));

fn parse_nsec3(s:ints, rd_off:int, rd_len:int) -> ints =
  let s0 = zero_range(s, 4288, 12) in
  rd_len < 6 ? w(w(s0, 4288, 0), 4289, 1) :
  let halg = rd_u8(s0, rd_off) in
  let flags = rd_u8(s0, rd_off + 1) in
  let iters = rd_u16(s0, rd_off + 2) in
  let salt_len = rd_u8(s0, rd_off + 4) in
  halg != 1 ? w(w(s0, 4288, 0), 4289, 19) :
  (5 + salt_len + 1 > rd_len) ? w(w(s0, 4288, 0), 4289, 1) :
  let next_len = rd_u8(s0, rd_off + 5 + salt_len) in
  let bm_rel = 6 + salt_len + next_len in
  bm_rel > rd_len ? w(w(s0, 4288, 0), 4289, 1) :
  let bm_len = rd_len - bm_rel in
  let bm_off = rd_off + bm_rel in
  let s1 = w(w(w(w(s0, 6155, 0), 6156, 0), 6150, 0), 6159, 0) in
  let s2 = iterate(scan_bitmap_step, 16, s1, bm_off, bm_len) in
  r(s2, 6150) != 0 ? w(w(s2, 4288, 0), 4289, r(s2, 6150)) :
  w(w(w(w(w(w(w(w(w(w(s2,
    4288, 1),
    4289, 0),
    4290, 50),
    4291, halg),
    4292, flags),
    4293, iters),
    4294, salt_len),
    4295, next_len),
    4296, bm_off),
    4297, bm_len);

// ---------------------------------------------------------------------------
// DS SHA-256 Digest Verification via read-only std/sha256.gs
// ---------------------------------------------------------------------------
fn cmp_digest_step(s:ints, i:int, expected_off:int) -> ints =
  let diff = u32_xor(rd_u8(s, 96 + i), rd_u8(s, expected_off + i)) in
  w(s, 6161, u32_or(r(s, 6161), diff));

fn verify_ds_sha256(s:ints, owner_off:int, owner_len:int, dk_rd_off:int, dk_rd_len:int, ds_dig_off:int) -> ints =
  let s1 = copy_range(s, owner_off, 256, owner_len) in
  let s2 = copy_range(s1, dk_rd_off, 256 + owner_len, dk_rd_len) in
  let s3 = std_sha256_digest_bytes_run(s2, 256, owner_len + dk_rd_len) in
  (r(s3, 192) != 1 || r(s3, 193) != 0 || r(s3, 194) != 32) ?
    w(s3, 6160, 22) :
  let s4 = iterate(cmp_digest_step, 32, w(s3, 6161, 0), ds_dig_off) in
  w(s4, 6160, r(s4, 6161) == 0 ? 0 : 14);

// ---------------------------------------------------------------------------
// Fail-Closed Chain-of-Trust Validator State Machine
// ---------------------------------------------------------------------------
fn validate_chain(
  s:ints,
  has_ds:int,
  owner_off:int,
  owner_len:int,
  owner_labels:int,
  dk_rd_off:int,
  dk_rd_len:int,
  ds_rd_off:int,
  ds_rd_len:int,
  rrsig_labels:int,
  rrsig_alg:int,
  rrsig_kt:int,
  rrsig_inc:int,
  rrsig_exp:int,
  now:int,
  signer_off:int,
  signer_len:int
) -> ints =
  let s0 = zero_range(s, 4416, 8) in
  has_ds == 0 ? w(w(s0, 4416, 0), 4417, 0) :
  let s1 = parse_dnskey(s0, dk_rd_off, dk_rd_len) in
  r(s1, 4096) != 1 ? w(w(s1, 4416, 2), 4417, r(s1, 4097)) :
  let s2 = parse_ds(s1, ds_rd_off, ds_rd_len) in
  r(s2, 4160) != 1 ? w(w(s2, 4416, 2), 4417, r(s2, 4161)) :
  r(s2, 4162) != r(s2, 4103) ? w(w(s2, 4416, 2), 4417, 15) :
  r(s2, 4163) != r(s2, 4100) ? w(w(s2, 4416, 2), 4417, 16) :
  let s3 = verify_ds_sha256(s2, owner_off, owner_len, dk_rd_off, dk_rd_len, r(s2, 4165)) in
  r(s3, 6160) != 0 ? w(w(s3, 4416, 2), 4417, r(s3, 6160)) :
  let s4 = w(s3, 4418, 1) in
  let win_err = rrsig_check_window(now, rrsig_inc, rrsig_exp) in
  win_err != 0 ? w(w(s4, 4416, 2), 4417, win_err) :
  rrsig_kt != r(s4, 4103) ? w(w(s4, 4416, 2), 4417, 15) :
  rrsig_alg != r(s4, 4100) ? w(w(s4, 4416, 2), 4417, 16) :
  rrsig_labels > owner_labels ? w(w(s4, 4416, 2), 4417, 17) :
  let s5 = compare_canon_names(s4, owner_off, owner_len, signer_off, signer_len) in
  r(s5, 4357) != 0 ? w(w(s5, 4416, 2), 4417, 18) :
  w(w(w(w(w(w(s5,
    4416, 1),
    4417, 0),
    4419, 1),
    4420, 1),
    4421, 1),
    4422, 1);

// ---------------------------------------------------------------------------
// Test fixture loaders
// ---------------------------------------------------------------------------
fn write_example_com(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    off, 7),
    off + 1, 101), off + 2, 120), off + 3, 97), off + 4, 109),
    off + 5, 112), off + 6, 108), off + 7, 101),
    off + 8, 3),
    off + 9, 99), off + 10, 111), off + 11, 109),
    off + 12, 0);

fn write_EXAMPLE_COM(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    off, 7),
    off + 1, 69), off + 2, 88), off + 3, 65), off + 4, 77),
    off + 5, 80), off + 6, 76), off + 7, 69),
    off + 8, 3),
    off + 9, 67), off + 10, 79), off + 11, 77),
    off + 12, 0);

fn write_ksk_rdata(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s,
    off, 1), off + 1, 1), off + 2, 3), off + 3, 13),
    off + 4, 17), off + 5, 34), off + 6, 51), off + 7, 68),
    off + 8, 85), off + 9, 102), off + 10, 119), off + 11, 136);

fn write_zsk_rdata(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(s,
    off, 1), off + 1, 0), off + 2, 3), off + 3, 15),
    off + 4, 170), off + 5, 187), off + 6, 204), off + 7, 221);

fn write_ds_digest_ksk(s:ints, off:int) -> ints =
  let a = w(w(w(w(w(w(w(w(s,
    off + 0, 48), off + 1, 160), off + 2, 13), off + 3, 92),
    off + 4, 14), off + 5, 106), off + 6, 172), off + 7, 193) in
  let b = w(w(w(w(w(w(w(w(a,
    off + 8, 97), off + 9, 6), off + 10, 223), off + 11, 48),
    off + 12, 126), off + 13, 2), off + 14, 198), off + 15, 39) in
  let c = w(w(w(w(w(w(w(w(b,
    off + 16, 114), off + 17, 140), off + 18, 158), off + 19, 54),
    off + 20, 80), off + 21, 87), off + 22, 33), off + 23, 105) in
  w(w(w(w(w(w(w(w(c,
    off + 24, 14), off + 25, 243), off + 26, 186), off + 27, 2),
    off + 28, 144), off + 29, 22), off + 30, 31), off + 31, 135);

fn write_ds_ksk(s:ints, off:int) -> ints =
  let a = w(w(w(w(s, off, 21), off + 1, 99), off + 2, 13), off + 3, 2) in
  write_ds_digest_ksk(a, off + 4);

fn write_sub_name(s:ints, off:int, ch:int) -> ints =
  write_example_com(w(w(s, off, 1), off + 1, ch), off + 2);

fn write_z_a_example_com(s:ints, off:int) -> ints =
  write_sub_name(w(w(s, off, 1), off + 1, 122), off + 2, 97);

fn write_example_org(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    off, 7),
    off + 1, 101), off + 2, 120), off + 3, 97), off + 4, 109),
    off + 5, 112), off + 6, 108), off + 7, 101),
    off + 8, 3),
    off + 9, 111), off + 10, 114), off + 11, 103),
    off + 12, 0);

// ---------------------------------------------------------------------------
// Recorder (strictly single-use linear ints)
// ---------------------------------------------------------------------------
fn inc_slot(s:ints, slot:int) -> ints = w(s, slot, r(s, slot) + 1);
fn rec(s:ints, idx:int, ok:int) -> ints =
  let s1 = w(s, 7943 + idx, ok == 1 ? 1 : 0) in
  let s2 = inc_slot(s1, 7938) in
  ok == 1 ? inc_slot(s2, 7937) : w(s2, 7939, idx);

// ---------------------------------------------------------------------------
// Section 1: Wire Codec & Parsing (Checks 1..14)
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let a = parse_dnskey(write_ksk_rdata(s, 2048), 2048, 12) in
  rec(a, 1, (r(a, 4096) == 1 && r(a, 4098) == 257 && r(a, 4099) == 3 && r(a, 4100) == 13 && r(a, 4102) == 8 && r(a, 4103) == 5475) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let a = parse_dnskey(write_zsk_rdata(s, 2048), 2048, 8) in
  rec(a, 2, (r(a, 4096) == 1 && r(a, 4098) == 256 && r(a, 4100) == 15 && r(a, 4103) == 31656) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let a = parse_dnskey(w(write_ksk_rdata(s, 2048), 2050, 2), 2048, 12) in
  rec(a, 3, (r(a, 4096) == 0 && r(a, 4097) == 2) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let a = parse_dnskey(w(write_ksk_rdata(s, 2048), 2051, 1), 2048, 12) in
  rec(a, 4, (r(a, 4096) == 0 && r(a, 4097) == 3) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let a = parse_dnskey(write_ksk_rdata(s, 2048), 2048, 3) in
  rec(a, 5, (r(a, 4096) == 0 && r(a, 4097) == 1) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let a = parse_dnskey(write_ksk_rdata(s, 2048), 2048, 4) in
  rec(a, 6, (r(a, 4096) == 0 && r(a, 4097) == 4) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let a = parse_ds(write_ds_ksk(s, 2048), 2048, 36) in
  rec(a, 7, (r(a, 4160) == 1 && r(a, 4162) == 5475 && r(a, 4163) == 13 && r(a, 4164) == 2 && r(a, 4166) == 32) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let a = parse_ds(w(write_ds_ksk(s, 2048), 2051, 1), 2048, 36) in
  rec(a, 8, (r(a, 4160) == 0 && r(a, 4161) == 5) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let a = parse_ds(write_ds_ksk(s, 2048), 2048, 24) in
  rec(a, 9, (r(a, 4160) == 0 && r(a, 4161) == 6) ? 1 : 0);

fn write_rrsig_fixture(s:ints, base:int, alg:int) -> ints =
  let a = w(w(w(w(w(w(w(w(s,
    base + 0, 0), base + 1, 1), base + 2, alg), base + 3, 2),
    base + 4, 0), base + 5, 0), base + 6, 1), base + 7, 44) in
  let b = w(w(w(w(w(w(w(w(a,
    base + 8, 100), base + 9, 0), base + 10, 0), base + 11, 200),
    base + 12, 100), base + 13, 0), base + 14, 0), base + 15, 100) in
  let c = w(w(b, base + 16, 21), base + 17, 99) in
  let d = write_example_com(c, base + 18) in
  w(w(w(w(d, base + 31, 1), base + 32, 2), base + 33, 3), base + 34, 4);

fn chk_10(s:ints) -> ints =
  let a = parse_rrsig(write_rrsig_fixture(s, 2048, 13), 2048, 40, 0, 35, 2560) in
  rec(a, 10, (r(a, 4224) == 1 && r(a, 4226) == 1 && r(a, 4227) == 13 && r(a, 4228) == 2 && r(a, 4229) == 300 && r(a, 4232) == 5475 && r(a, 4234) == 13 && r(a, 4236) == 4) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let a = parse_rrsig(write_rrsig_fixture(s, 2048, 13), 2048, 40, 0, 17, 2560) in
  rec(a, 11, (r(a, 4224) == 0 && r(a, 4225) == 1) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let a = parse_rrsig(write_rrsig_fixture(s, 2048, 1), 2048, 40, 0, 35, 2560) in
  rec(a, 12, (r(a, 4224) == 0 && r(a, 4225) == 3) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  let a = write_example_com(s, 2048) in
  let b = w(w(w(w(w(w(w(w(a,
    2061, 0), 2062, 6), 2063, 96), 2064, 0),
    2065, 0), 2066, 0), 2067, 0), 2068, 3) in
  let c = parse_nsec(b, 2048, 21, 0, 21, 2560) in
  rec(c, 13, (r(c, 4288) == 1 && r(c, 4290) == 47 && r(c, 4292) == 13 && r(c, 4297) == 8 && r(c, 4298) == 1) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let a = w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    2048, 1), 2049, 0), 2050, 0), 2051, 0), 2052, 0),
    2053, 4), 2054, 17), 2055, 34), 2056, 51), 2057, 68),
    2058, 0), 2059, 1), 2060, 64) in
  let b = parse_nsec3(a, 2048, 13) in
  let ok1 = (r(b, 4288) == 1 && r(b, 4290) == 50 && r(b, 4295) == 4 && r(b, 4297) == 3) ? 1 : 0 in
  let c = parse_nsec3(w(b, 2048, 2), 2048, 13) in
  let ok2 = (r(c, 4288) == 0 && r(c, 4289) == 19) ? 1 : 0 in
  rec(c, 14, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Section 2: Canonical Name, Compression Guard & RFC 1982 Window (Checks 15..24)
// ---------------------------------------------------------------------------
fn chk_15(s:ints) -> ints =
  let a = write_EXAMPLE_COM(write_example_com(s, 5000), 2048) in
  let b = parse_dns_name(a, 2048, 13, 0, 5512) in
  let ok1 = (r(b, 4352) == 1 && r(b, 4355) == 13 && r(b, 4356) == 2) ? 1 : 0 in
  let c = compare_canon_names(b, 5000, 13, 5512, 13) in
  rec(c, 15, (ok1 == 1 && r(c, 4357) == 0) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let a = write_example_com(s, 2048) in
  let b = w(w(w(w(w(w(a, 2061, 3), 2062, 119), 2063, 119), 2064, 119), 2065, 192), 2066, 0) in
  let c = parse_dns_name(b, 2048, 19, 13, 2560) in
  rec(c, 16, (r(c, 4352) == 1 && r(c, 4354) == 19 && r(c, 4355) == 17 && r(c, 4356) == 3 && r(c, 4358) == 1) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let a = w(w(s, 2048, 192), 2049, 0) in
  let b = parse_dns_name(a, 2048, 4, 0, 2560) in
  rec(b, 17, (r(b, 4352) == 0 && r(b, 4353) == 7) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let a = w(w(w(w(s, 2048, 10), 2049, 97), 2050, 98), 2051, 99) in
  let b = parse_dns_name(a, 2048, 4, 0, 2560) in
  rec(b, 18, (r(b, 4352) == 0 && r(b, 4353) == 8) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let a = w(w(s, 2048, 128), 2049, 0) in
  let b = parse_dns_name(a, 2048, 4, 0, 2560) in
  rec(b, 19, (r(b, 4352) == 0 && r(b, 4353) == 9) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let a = write_sub_name(write_example_com(s, 5000), 5512, 97) in
  let c1 = r(compare_canon_names(a, 5000, 13, 5512, 15), 4357) in
  let b = write_sub_name(a, 5000, 98) in
  let c2 = r(compare_canon_names(b, 5512, 15, 5000, 15), 4357) in
  let d = write_z_a_example_com(b, 5000) in
  let c3 = r(compare_canon_names(d, 5512, 15, 5000, 17), 4357) in
  let e = write_example_org(d, 5512) in
  let c4 = r(compare_canon_names(e, 5000, 17, 5512, 13), 4357) in
  rec(e, 20, (c1 == -1 && c2 == -1 && c3 == -1 && c4 == -1) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let a = write_sub_name(write_sub_name(s, 5000, 98), 5512, 97) in
  let b = compare_canon_names(a, 5000, 15, 5512, 15) in
  rec(b, 21, r(b, 4357) == 1 ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let ok1 = rrsig_check_window(150, 100, 200) == 0 ? 1 : 0 in
  let ok2 = rrsig_check_window(5, 4294967280, 32) == 0 ? 1 : 0 in
  rec(s, 22, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  let ok1 = rrsig_check_window(201, 100, 200) == 13 ? 1 : 0 in
  let ok2 = rrsig_check_window(48, 4294967280, 32) == 13 ? 1 : 0 in
  rec(s, 23, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let ok1 = rrsig_check_window(99, 100, 200) == 12 ? 1 : 0 in
  let ok2 = rrsig_check_window(150, 200, 100) == 11 ? 1 : 0 in
  rec(s, 24, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Section 3: std/sha256.gs DS Digest & Chain-of-Trust SM (Checks 25..32)
// ---------------------------------------------------------------------------
fn setup_chain_fixture(s:ints) -> ints =
  write_ds_ksk(write_ksk_rdata(write_example_com(s, 2560), 2048), 3072);

fn chk_25(s:ints) -> ints =
  let a = setup_chain_fixture(s) in
  let b = verify_ds_sha256(a, 2560, 13, 2048, 12, 3076) in
  rec(b, 25, r(b, 6160) == 0 ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let a = setup_chain_fixture(s) in
  let b = verify_ds_sha256(w(a, 2052, 16), 2560, 13, 2048, 12, 3076) in
  rec(b, 26, r(b, 6160) == 14 ? 1 : 0);

fn chk_27(s:ints) -> ints =
  let a = w(setup_chain_fixture(s), 3073, 100) in
  let b = validate_chain(a, 1, 2560, 13, 2, 2048, 12, 3072, 36, 2, 13, 5475, 100, 200, 150, 2560, 13) in
  rec(b, 27, (r(b, 4416) == 2 && r(b, 4417) == 15) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let a = w(setup_chain_fixture(s), 3074, 15) in
  let b = validate_chain(a, 1, 2560, 13, 2, 2048, 12, 3072, 36, 2, 13, 5475, 100, 200, 150, 2560, 13) in
  rec(b, 28, (r(b, 4416) == 2 && r(b, 4417) == 16) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let a = setup_chain_fixture(s) in
  let b = validate_chain(a, 0, 2560, 13, 2, 2048, 12, 3072, 36, 2, 13, 5475, 100, 200, 150, 2560, 13) in
  rec(b, 29, (r(b, 4416) == 0 && r(b, 4417) == 0) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let a = setup_chain_fixture(s) in
  let b = validate_chain(a, 1, 2560, 13, 2, 2048, 12, 3072, 36, 2, 13, 5475, 100, 200, 150, 2560, 13) in
  rec(b, 30, (r(b, 4416) == 1 && r(b, 4417) == 0 && r(b, 4418) == 1 && r(b, 4419) == 1 && r(b, 4420) == 1) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let a = setup_chain_fixture(s) in
  let b = validate_chain(a, 1, 2560, 13, 2, 2048, 12, 3072, 36, 2, 13, 5475, 100, 200, 250, 2560, 13) in
  rec(b, 31, (r(b, 4416) == 2 && r(b, 4417) == 13) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let a = write_example_org(setup_chain_fixture(s), 5512) in
  let b = validate_chain(a, 1, 2560, 13, 2, 2048, 12, 3072, 36, 3, 13, 5475, 100, 200, 150, 2560, 13) in
  let ok1 = (r(b, 4416) == 2 && r(b, 4417) == 17) ? 1 : 0 in
  let c = validate_chain(b, 1, 2560, 13, 2, 2048, 12, 3072, 36, 2, 13, 5475, 100, 200, 150, 5512, 13) in
  let ok2 = (r(c, 4416) == 2 && r(c, 4417) == 18) ? 1 : 0 in
  rec(c, 32, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_wire(s:ints) -> ints =
  chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))));

fn run_canon(s:ints) -> ints =
  chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s))))))))));

fn run_chain(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(s))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 14, w(s, 6200, 0), 7944, 6200) in
  let s2 = iterate(sum_range_step, 10, w(s1, 6201, 0), 7958, 6201) in
  let s3 = iterate(sum_range_step, 8, w(s2, 6202, 0), 7968, 6202) in
  let wire_ok = r(s3, 6200) == 14 ? 1 : 0 in
  let canon_ok = r(s3, 6201) == 10 ? 1 : 0 in
  let chain_ok = r(s3, 6202) == 8 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 32 && total == 32 && wire_ok == 1 && canon_ok == 1 && chain_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, wire_ok), 7941, canon_ok), 7942, chain_ok), 7943, 1145983811);

fn main(s:ints) -> ints =
  finish(run_chain(run_canon(run_wire(zero_range(s, 7936, 48)))));
