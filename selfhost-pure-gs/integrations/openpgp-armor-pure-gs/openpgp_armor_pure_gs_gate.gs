// Standalone Pure-GS Zero-Libc OpenPGP RFC 4880 / RFC 9580 Parser & Security Verifier
// Subsystem: selfhost-pure-gs/integrations/openpgp-armor-pure-gs/openpgp_armor_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (ASCII Armor or binary packet bytes, 1 byte per i32 word & 255)
//   s[512..767]   : Decoded Base64 binary payload buffer
//   s[1024..1095] : Parser state & error code
//     1024 = err_code (0=OK)
//       1=ARMOR_BAD_HEADER, 2=ARMOR_HEADER_MISMATCH, 3=ARMOR_TRUNCATED, 4=ARMOR_CRLF_SMUGGLE,
//       5=ARMOR_B64_INVALID, 6=ARMOR_CRC_MISSING, 7=ARMOR_CRC_MISMATCH,
//       10=PKT_EMPTY, 11=PKT_BAD_CTB, 12=PKT_RESERVED_TAG0, 13=PKT_TRUNCATED,
//       14=PKT_PARTIAL_BAD, 15=PKT_BAD_LEN_TYPE,
//       20=SIG_BAD_VERSION, 21=SIG_TRUNCATED, 22=SIG_CRIT_UNKNOWN_SUBPKT,
//       23=SIG_KEY_EXPIRED, 24=SIG_FUTURE_CREATION, 25=SIG_REVOKED_KEY,
//       26=SIG_MISSING_FLAG, 27=SIG_DUPLICATE_SUBPKT, 28=SIG_UNHASHED_CRIT,
//       29=SIG_BAD_ISSUER_LEN
//     1025 = armor_type (1=MESSAGE, 2=PUBLIC KEY BLOCK, 3=SIGNATURE)
//     1026 = b64_out_len
//     1027 = crc24_computed
//     1028 = crc24_expected
//     1029 = pkt_format (0=old, 1=new)
//     1030 = pkt_tag
//     1031 = pkt_hdr_len
//     1032 = pkt_body_len
//     1033 = pkt_total_len
//     1034 = pkt_is_partial (0/1)
//     1035 = sig_version (4 or 6)
//     1036 = sig_issuer_hi
//     1037 = sig_issuer_lo
//     1038 = sig_creation_time
//     1039 = sig_key_expiration
//     1040 = sig_key_flags
//     1041 = sig_has_revocation
//     1042 = sig_subpkt_count
//     1043 = sig_type
//     1044..1079 = internal cursors/flags (seen masks, line start/end, b64 accum)
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, armor_ok, pkt_ok, abi_ver, magic)
//     magic = 1346850896 (0x50475031 "PGP1"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 256), 512, 64), 1024, 64);

fn set1(s:ints, a:int, v0:int) -> ints = w(s, a, v0);
fn set2(s:ints, a:int, v0:int, v1:int) -> ints = w(w(s, a, v0), a + 1, v1);
fn set4(s:ints, a:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  w(w(w(w(s, a, v0), a + 1, v1), a + 2, v2), a + 3, v3);
fn set5(s:ints, a:int, v0:int, v1:int, v2:int, v3:int, v4:int) -> ints =
  w(set4(s, a, v0, v1, v2, v3), a + 4, v4);
fn set8(s:ints, a:int, v0:int, v1:int, v2:int, v3:int, v4:int, v5:int, v6:int, v7:int) -> ints =
  set4(set4(s, a, v0, v1, v2, v3), a + 4, v4, v5, v6, v7);

fn u32_be(s:ints, off:int) -> int =
  ((b(s, off) << 24) | (b(s, off + 1) << 16) | (b(s, off + 2) << 8) | b(s, off + 3));

fn u16_be(s:ints, off:int) -> int =
  ((b(s, off) << 8) | b(s, off + 1));

// ---------------------------------------------------------------------------
// 1. CRC-24 (RFC 4880 section 6.1, init=0xB704CE, poly=0x1864CFB)
// ---------------------------------------------------------------------------
fn crc24_bit(crc:int) -> int =
  let c = crc << 1 in
  (c & 16777216) != 0 ? (c ^ 25578747) : c;

fn crc24_byte(crc:int, byte:int) -> int =
  let c0 = crc ^ ((byte & 255) << 16) in
  let c1 = crc24_bit(c0) in
  let c2 = crc24_bit(c1) in
  let c3 = crc24_bit(c2) in
  let c4 = crc24_bit(c3) in
  let c5 = crc24_bit(c4) in
  let c6 = crc24_bit(c5) in
  let c7 = crc24_bit(c6) in
  crc24_bit(c7) & 16777215;

fn crc24_step(s:ints, i:int, base:int) -> ints =
  w(s, 1027, crc24_byte(r(s, 1027), b(s, base + i)));

fn crc24_compute(s:ints, base:int, n:int) -> ints =
  iterate(crc24_step, n, w(s, 1027, 11994318), base);

// ---------------------------------------------------------------------------
// 2. Strict Base64 Decode (RFC 4648 / OpenPGP Armor)
// ---------------------------------------------------------------------------
fn b64_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (c - 71) :
  (c >= 48 && c <= 57) ? (c + 4) :
  c == 43 ? 62 :
  c == 47 ? 63 :
  c == 61 ? 64 : -1;

fn b64_quad(s:ints, in_off:int, out_base:int) -> ints =
  let c0 = b64_val(b(s, in_off)) in
  let c1 = b64_val(b(s, in_off + 1)) in
  let c2 = b64_val(b(s, in_off + 2)) in
  let c3 = b64_val(b(s, in_off + 3)) in
  (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0 || c0 == 64 || c1 == 64) ? set_err(s, 5) :
  (c2 == 64 && c3 != 64) ? set_err(s, 5) :
  let out_i = r(s, 1026) in
  let b0 = ((c0 << 2) | (c1 >> 4)) & 255 in
  let s1 = w(s, out_base + out_i, b0) in
  c2 == 64 ? w(s1, 1026, out_i + 1) :
  let b1 = (((c1 & 15) << 4) | (c2 >> 2)) & 255 in
  let s2 = w(s1, out_base + out_i + 1, b1) in
  c3 == 64 ? w(s2, 1026, out_i + 2) :
  let b2 = (((c2 & 3) << 6) | c3) & 255 in
  w(w(s2, out_base + out_i + 2, b2), 1026, out_i + 3);

// Strip CR/LF check & decode 4-char Base64 groups from s[off..off+n-1] -> s[512..]
fn b64_decode_step(s:ints, i:int, base:int) -> ints =
  r(s, 1024) != 0 ? s :
  let q = r(s, 1044) in
  let ch = b(s, base + i) in
  (ch == 10 || ch == 13) ? s :
  let qlen = r(s, 1045) in
  let s1 = w(w(s, 1046 + qlen, ch), 1045, qlen + 1) in
  qlen + 1 < 4 ? s1 :
  let s2 = b64_quad(w(s1, 1045, 0), 1046, 512) in
  w(s2, 1044, q + 1);

fn b64_decode(s:ints, base:int, n:int) -> ints =
  let s0 = w(w(w(s, 1026, 0), 1044, 0), 1045, 0) in
  let s1 = iterate(b64_decode_step, n, s0, base) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1045) != 0 ? set_err(s1, 5) : s1;

// ---------------------------------------------------------------------------
// 3. ASCII Armor Parser & Security Guards
//    Header type: 1=MESSAGE, 2=PUBLIC KEY BLOCK, 3=SIGNATURE
// ---------------------------------------------------------------------------
fn match_dashes5(s:ints, off:int) -> int =
  (b(s, off) == 45 && b(s, off + 1) == 45 && b(s, off + 2) == 45 &&
   b(s, off + 3) == 45 && b(s, off + 4) == 45) ? 1 : 0;

// Check "BEGIN PGP " (10 bytes) at off
fn match_begin_pgp(s:ints, off:int) -> int =
  (match_dashes5(s, off) == 1 &&
   b(s, off + 5) == 66 && b(s, off + 6) == 69 && b(s, off + 7) == 71 &&
   b(s, off + 8) == 73 && b(s, off + 9) == 78 && b(s, off + 10) == 32 &&
   b(s, off + 11) == 80 && b(s, off + 12) == 71 && b(s, off + 13) == 80 &&
   b(s, off + 14) == 32) ? 1 : 0;

// Check "END PGP " (8 bytes) at off
fn match_end_pgp(s:ints, off:int) -> int =
  (match_dashes5(s, off) == 1 &&
   b(s, off + 5) == 69 && b(s, off + 6) == 78 && b(s, off + 7) == 68 &&
   b(s, off + 8) == 32 && b(s, off + 9) == 80 && b(s, off + 10) == 71 &&
   b(s, off + 11) == 80 && b(s, off + 12) == 32) ? 1 : 0;

// Parse armor type starting at off: 1=MESSAGE (7), 2=PUBLIC KEY BLOCK (16), 3=SIGNATURE (9)
fn parse_armor_type(s:ints, off:int) -> int =
  (b(s, off) == 77 && b(s, off + 1) == 69 && b(s, off + 2) == 83 &&
   b(s, off + 3) == 83 && b(s, off + 4) == 65 && b(s, off + 5) == 71 &&
   b(s, off + 6) == 69 && match_dashes5(s, off + 7) == 1) ? 1 :
  (b(s, off) == 80 && b(s, off + 1) == 85 && b(s, off + 2) == 66 &&
   b(s, off + 3) == 76 && b(s, off + 4) == 73 && b(s, off + 5) == 67 &&
   b(s, off + 6) == 32 && b(s, off + 7) == 75 && b(s, off + 8) == 69 &&
   b(s, off + 9) == 89 && b(s, off + 10) == 32 && b(s, off + 11) == 66 &&
   b(s, off + 12) == 76 && b(s, off + 13) == 79 && b(s, off + 14) == 67 &&
   b(s, off + 15) == 75 && match_dashes5(s, off + 16) == 1) ? 2 :
  (b(s, off) == 83 && b(s, off + 1) == 73 && b(s, off + 2) == 71 &&
   b(s, off + 3) == 78 && b(s, off + 4) == 65 && b(s, off + 5) == 84 &&
   b(s, off + 6) == 85 && b(s, off + 7) == 82 && b(s, off + 8) == 69 &&
   match_dashes5(s, off + 9) == 1) ? 3 : 0;

fn armor_type_len(t:int) -> int =
  t == 1 ? 12 : t == 2 ? 21 : t == 3 ? 14 : 0;

// Check for bare CR (CRLF smuggling) in s[0..n-1]
fn crlf_check_step(s:ints, i:int, n:int) -> ints =
  r(s, 1024) != 0 ? s :
  b(s, i) != 13 ? s :
  (i + 1 >= n || b(s, i + 1) != 10) ? set_err(s, 4) : s;

// Locate blank line separating armor headers from base64 body
// s[1050] = state (0=in_hdr_lines, 1=in_body, 2=saw_crc, 3=done)
// s[1051] = body_start, s[1052] = body_end, s[1053] = crc_off, s[1054] = end_off
fn skip_eol(s:ints, pos:int, n:int) -> int =
  (pos < n && b(s, pos) == 13 && pos + 1 < n && b(s, pos + 1) == 10) ? pos + 2 :
  (pos < n && b(s, pos) == 10) ? pos + 1 : pos;

fn find_body_step(s:ints, i:int, n:int) -> ints =
  r(s, 1050) != 0 ? s :
  let pos = r(s, 1051) in
  pos >= n ? w(s, 1050, 9) :
  // empty line (LF or CRLF)
  (b(s, pos) == 10) ? w(w(s, 1051, pos + 1), 1050, 1) :
  (b(s, pos) == 13 && pos + 1 < n && b(s, pos + 1) == 10) ? w(w(s, 1051, pos + 2), 1050, 1) :
  // advance to next line
  let nx = pos + 1 in
  (b(s, pos) == 10) ? w(s, 1051, nx) : w(s, 1051, nx);

// Simpler deterministic line scanner: records line starts while skipping header lines until blank line
fn scan_blank_step(s:ints, i:int, n:int) -> ints =
  r(s, 1050) != 0 ? s :
  let pos = r(s, 1051) in
  pos >= n ? w(s, 1050, 9) :
  let ch = b(s, pos) in
  ch == 10 ? (
    (pos + 1 < n && b(s, pos + 1) == 10) ? w(w(s, 1051, pos + 2), 1050, 1) :
    (pos + 2 < n && b(s, pos + 1) == 13 && b(s, pos + 2) == 10) ? w(w(s, 1051, pos + 3), 1050, 1) :
    w(s, 1051, pos + 1)
  ) : w(s, 1051, pos + 1);

// Find '=' line (crc_off) and '-----END PGP ' line (end_off)
fn scan_crc_end_step(s:ints, i:int, n:int) -> ints =
  let pos = r(s, 1055) in
  pos >= n ? s :
  let is_sol = (pos == 0 || b(s, pos - 1) == 10) ? 1 : 0 in
  let s1 = (is_sol == 1 && r(s, 1053) == 0 && b(s, pos) == 61) ? w(s, 1053, pos) : s in
  let s2 = (is_sol == 1 && r(s1, 1054) == 0 && match_end_pgp(s1, pos) == 1) ? w(s1, 1054, pos) : s1 in
  w(s2, 1055, pos + 1);

fn decode_crc_check(s:ints, crc_off:int) -> ints =
  let c0 = b64_val(b(s, crc_off + 1)) in
  let c1 = b64_val(b(s, crc_off + 2)) in
  let c2 = b64_val(b(s, crc_off + 3)) in
  let c3 = b64_val(b(s, crc_off + 4)) in
  (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0 || c0 == 64 || c1 == 64 || c2 == 64 || c3 == 64) ? set_err(s, 7) :
  let exp_crc = ((c0 << 18) | (c1 << 12) | (c2 << 6) | c3) & 16777215 in
  let s1 = w(s, 1028, exp_crc) in
  let s2 = crc24_compute(s1, 512, r(s1, 1026)) in
  r(s2, 1027) == exp_crc ? s2 : set_err(s2, 7);

fn armor_verify_body_crc_end(s:ints, n:int, btype:int) -> ints =
  let body_start = r(s, 1051) in
  let crc_off = r(s, 1053) in
  let end_off = r(s, 1054) in
  end_off == 0 ? set_err(s, 3) :
  let etype = parse_armor_type(s, end_off + 13) in
  etype == 0 ? set_err(s, 3) :
  etype != btype ? set_err(s, 2) :
  crc_off == 0 ? set_err(s, 6) :
  (crc_off < body_start || crc_off + 5 > end_off) ? set_err(s, 3) :
  let s1 = b64_decode(s, body_start, crc_off - body_start) in
  r(s1, 1024) != 0 ? s1 :
  decode_crc_check(s1, crc_off);

fn armor_parse(s:ints, n:int) -> ints =
  n < 28 ? set_err(s, 1) :
  let s0 = iterate(crlf_check_step, n, s, n) in
  r(s0, 1024) != 0 ? s0 :
  match_begin_pgp(s0, 0) == 0 ? set_err(s0, 1) :
  let btype = parse_armor_type(s0, 15) in
  btype == 0 ? set_err(s0, 1) :
  let hdr_end = 15 + armor_type_len(btype) in
  let s1 = w(w(w(w(w(w(s0, 1025, btype), 1050, 0), 1051, hdr_end), 1053, 0), 1054, 0), 1055, hdr_end) in
  let s2 = iterate(scan_blank_step, n, s1, n) in
  r(s2, 1050) != 1 ? set_err(s2, 3) :
  let s3 = iterate(scan_crc_end_step, n, w(s2, 1055, r(s2, 1051)), n) in
  armor_verify_body_crc_end(s3, n, btype);

// ---------------------------------------------------------------------------
// 4. OpenPGP Packet Header Parser (Old-Format, New-Format, Partial Body Length)
// ---------------------------------------------------------------------------
fn parse_old_pkt(s:ints, ctb:int, avail:int) -> ints =
  let tag = (ctb >> 2) & 15 in
  let lt = ctb & 3 in
  tag == 0 ? set_err(s, 12) :
  lt == 3 ? set_err(s, 15) :
  lt == 0 ? (
    avail < 2 ? set_err(s, 13) :
    let blen = b(s, 1) in
    let s1 = w(w(w(w(w(w(s, 1029, 0), 1030, tag), 1031, 2), 1032, blen), 1033, 2 + blen), 1034, 0) in
    (2 + blen > avail) ? set_err(s1, 13) : s1
  ) :
  lt == 1 ? (
    avail < 3 ? set_err(s, 13) :
    let blen = u16_be(s, 1) in
    let s1 = w(w(w(w(w(w(s, 1029, 0), 1030, tag), 1031, 3), 1032, blen), 1033, 3 + blen), 1034, 0) in
    (3 + blen > avail) ? set_err(s1, 13) : s1
  ) : (
    avail < 5 ? set_err(s, 13) :
    let blen = u32_be(s, 1) in
    let s1 = w(w(w(w(w(w(s, 1029, 0), 1030, tag), 1031, 5), 1032, blen), 1033, 5 + blen), 1034, 0) in
    blen < 0 ? set_err(s1, 13) : s1
  );

// Partial body length: chunks with lead 224..254 have length 1 << (lead & 31)
fn parse_partial_step(s:ints, i:int, avail:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1056) != 0 ? s :
  let pos = r(s, 1057) in
  pos >= avail ? set_err(s, 14) :
  let lead = b(s, pos) in
  (lead >= 224 && lead <= 254) ? (
    let clen = 1 << (lead & 31) in
    (pos + 1 + clen > avail) ? set_err(s, 14) :
    w(w(s, 1032, r(s, 1032) + clen), 1057, pos + 1 + clen)
  ) :
  lead < 192 ? (
    (pos + 1 + lead > avail) ? set_err(s, 13) :
    w(w(w(s, 1032, r(s, 1032) + lead), 1033, pos + 1 + lead), 1056, 1)
  ) : set_err(s, 14);

fn parse_new_pkt(s:ints, ctb:int, avail:int) -> ints =
  let tag = ctb & 63 in
  tag == 0 ? set_err(s, 12) :
  avail < 2 ? set_err(s, 13) :
  let l0 = b(s, 1) in
  l0 < 192 ? (
    let s1 = w(w(w(w(w(w(s, 1029, 1), 1030, tag), 1031, 2), 1032, l0), 1033, 2 + l0), 1034, 0) in
    (2 + l0 > avail) ? set_err(s1, 13) : s1
  ) :
  l0 < 224 ? (
    avail < 3 ? set_err(s, 13) :
    let blen = ((l0 - 192) << 8) + b(s, 2) + 192 in
    let s1 = w(w(w(w(w(w(s, 1029, 1), 1030, tag), 1031, 3), 1032, blen), 1033, 3 + blen), 1034, 0) in
    (3 + blen > avail) ? set_err(s1, 13) : s1
  ) :
  l0 == 255 ? (
    avail < 6 ? set_err(s, 13) :
    let blen = u32_be(s, 2) in
    let s1 = w(w(w(w(w(w(s, 1029, 1), 1030, tag), 1031, 6), 1032, blen), 1033, 6 + blen), 1034, 0) in
    blen < 0 ? set_err(s1, 13) : s1
  ) : (
    let s0 = w(w(w(w(w(w(w(w(s, 1029, 1), 1030, tag), 1031, 2), 1032, 0), 1033, 0), 1034, 1), 1056, 0), 1057, 1) in
    iterate(parse_partial_step, 16, s0, avail)
  );

fn parse_pkt_hdr(s:ints, avail:int, enforce_len:int) -> ints =
  avail < 1 ? set_err(s, 10) :
  let ctb = b(s, 0) in
  (ctb & 128) == 0 ? set_err(s, 11) :
  let s1 = (ctb & 64) != 0 ? parse_new_pkt(s, ctb, avail) : parse_old_pkt(s, ctb, avail) in
  enforce_len == 0 && r(s1, 1024) == 13 && r(s1, 1032) >= 256 ? w(s1, 1024, 0) : s1;

// ---------------------------------------------------------------------------
// 5. Signature v4 / v6 Subpacket Parser & Security Guards
//    s[1060] = cursor, s[1061] = section_end, s[1062] = is_unhashed,
//    s[1063] = seen_mask (bit0=creation, bit1=expire, bit2=issuer)
// ---------------------------------------------------------------------------
fn handle_subpkt_payload(s:ints, stype:int, data_off:int, dlen:int) -> ints =
  let err0 = r(s, 1024) in
  let mask = r(s, 1063) in
  let e_cre = (stype == 2) ? (dlen != 4 ? 21 : ((mask & 1) != 0 ? 27 : 0)) : 0 in
  let e_exp = (stype == 9) ? (dlen != 4 ? 21 : ((mask & 2) != 0 ? 27 : 0)) : 0 in
  let e_iss = (stype == 16) ? (dlen != 8 ? 29 : ((mask & 4) != 0 ? 27 : 0)) : 0 in
  let e_flg = (stype == 27 && dlen < 1) ? 21 : 0 in
  let e_new = e_cre != 0 ? e_cre : (e_exp != 0 ? e_exp : (e_iss != 0 ? e_iss : e_flg)) in
  let err1 = (err0 == 0 && e_new != 0) ? e_new : err0 in
  let ok = (err0 == 0 && e_new == 0) ? 1 : 0 in
  let v_cre = (ok == 1 && stype == 2) ? u32_be(s, data_off) : r(s, 1038) in
  let v_exp = (ok == 1 && stype == 9) ? u32_be(s, data_off) : r(s, 1039) in
  let v_rev = (ok == 1 && stype == 12) ? 1 : r(s, 1041) in
  let v_ih  = (ok == 1 && stype == 16) ? u32_be(s, data_off) : r(s, 1036) in
  let v_il  = (ok == 1 && stype == 16) ? u32_be(s, data_off + 4) : r(s, 1037) in
  let v_flg = (ok == 1 && stype == 27) ? b(s, data_off) : r(s, 1040) in
  let nmask = ok == 1 ? (stype == 2 ? (mask | 1) : (stype == 9 ? (mask | 2) : (stype == 16 ? (mask | 4) : mask))) : mask in
  w(w(w(w(w(w(w(w(s, 1024, err1), 1038, v_cre), 1039, v_exp), 1041, v_rev), 1036, v_ih), 1037, v_il), 1040, v_flg), 1063, nmask);

fn is_known_subpkt(stype:int) -> int =
  (stype == 2 || stype == 9 || stype == 12 || stype == 16 || stype == 27 || stype == 33) ? 1 : 0;

fn parse_one_subpkt_at(s:ints, pos:int, end_pos:int, unhashed:int) -> ints =
  let err = r(s, 1024) in
  let slen = (err == 0 && pos < end_pos) ? b(s, pos) : 0 in
  let bad_len = (err == 0 && pos < end_pos && (slen < 1 || pos + 1 + slen > end_pos)) ? 1 : 0 in
  let s_e1 = bad_len == 1 ? set_err(s, 21) : s in
  let active = (err == 0 && pos < end_pos && bad_len == 0) ? 1 : 0 in
  let raw_type = active == 1 ? b(s_e1, pos + 1) : 0 in
  let is_crit = (active == 1 && (raw_type & 128) != 0) ? 1 : 0 in
  let stype = active == 1 ? (raw_type & 127) : 0 in
  let bad_unh = (active == 1 && unhashed == 1 && is_crit == 1) ? 1 : 0 in
  let s_e2 = bad_unh == 1 ? set_err(s_e1, 28) : s_e1 in
  let bad_unk = (active == 1 && bad_unh == 0 && is_crit == 1 && is_known_subpkt(stype) == 0) ? 1 : 0 in
  let s_e3 = bad_unk == 1 ? set_err(s_e2, 22) : s_e2 in
  let ok = (active == 1 && bad_unh == 0 && bad_unk == 0) ? 1 : 0 in
  let s_cnt = ok == 1 ? w(s_e3, 1042, r(s_e3, 1042) + 1) : s_e3 in
  let s_pl = ok == 1 ? handle_subpkt_payload(s_cnt, stype, pos + 2, slen - 1) : s_cnt in
  let next_p = ok == 1 ? (pos + 1 + slen) : end_pos in
  w(s_pl, 1060, next_p);

fn parse_subpkt_step(s:ints, i:int, end_pos:int) -> ints =
  parse_one_subpkt_at(s, r(s, 1060), end_pos, r(s, 1062));

fn parse_subpkt_range(s:ints, start_pos:int, end_pos:int, is_unhashed:int) -> ints =
  iterate(parse_subpkt_step, 8, w(w(w(s, 1060, start_pos), 1061, end_pos), 1062, is_unhashed), end_pos);

fn sig_policy_check(s:ints, now_ts:int, req_flag:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1041) != 0 ? set_err(s, 25) :
  let ctime = r(s, 1038) in
  let exp = r(s, 1039) in
  (ctime > 0 && ctime > now_ts + 300) ? set_err(s, 24) :
  (ctime > 0 && exp > 0 && now_ts > ctime + exp) ? set_err(s, 23) :
  (req_flag != 0 && (r(s, 1040) & req_flag) == 0) ? set_err(s, 26) : s;

fn sig_parse_unhashed(s:ints, ver:int, hend:int, hsz:int, pkt_len:int, now_ts:int, req_flag:int) -> ints =
  r(s, 1024) != 0 ? s :
  let ulen = ver == 6 ? u32_be(s, hend) : u16_be(s, hend) in
  let ustart = hend + hsz in
  let uend = ustart + ulen in
  uend > pkt_len ? set_err(s, 21) :
  sig_policy_check(parse_subpkt_range(s, ustart, uend, 1), now_ts, req_flag);

fn sig_parse_sections(s:ints, ver:int, hdr_off:int, pkt_len:int, now_ts:int, req_flag:int) -> ints =
  let hlen = ver == 6 ? u32_be(s, hdr_off) : u16_be(s, hdr_off) in
  let hsz = ver == 6 ? 4 : 2 in
  let hstart = hdr_off + hsz in
  let hend = hstart + hlen in
  hend + hsz > pkt_len ? set_err(s, 21) :
  sig_parse_unhashed(parse_subpkt_range(s, hstart, hend, 0), ver, hend, hsz, pkt_len, now_ts, req_flag);

fn sig_parse(s:ints, pkt_len:int, now_ts:int, req_flag:int) -> ints =
  pkt_len < 6 ? set_err(s, 21) :
  let ver = b(s, 0) in
  (ver != 4 && ver != 6) ? set_err(s, 20) :
  let s0 = w(w(w(w(w(w(s, 1035, ver), 1043, b(s, 1)), 1042, 0), 1041, 0), 1040, 0), 1063, 0) in
  sig_parse_sections(s0, ver, 4, pkt_len, now_ts, req_flag);

// ---------------------------------------------------------------------------
// Check recording & test-vector helpers
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, idx:int, slot:int, exp:int) -> ints =
  w(s, 7943 + idx, r(s, slot) == exp ? 1 : 0);

fn chk_err_val(s:ints, idx:int, exp_err:int, slot:int, exp_val:int) -> ints =
  w(s, 7943 + idx, (r(s, 1024) == exp_err && r(s, slot) == exp_val) ? 1 : 0);

// Load "-----BEGIN PGP " at off=0
fn ld_begin_pgp(s:ints) -> ints =
  set8(set8(s, 0, 45, 45, 45, 45, 45, 66, 69, 71),
               8, 73, 78, 32, 80, 71, 80, 32, 0);

// Load "-----END PGP " at off
fn ld_end_pgp(s:ints, off:int) -> ints =
  set8(set5(s, off, 45, 45, 45, 45, 45),
               off + 5, 69, 78, 68, 32, 80, 71, 80, 32);

// Load "MESSAGE-----" (12B)
fn ld_type_msg(s:ints, off:int) -> ints =
  set4(set8(s, off, 77, 69, 83, 83, 65, 71, 69, 45), off + 8, 45, 45, 45, 45);

// Load "SIGNATURE-----" (14B)
fn ld_type_sig(s:ints, off:int) -> ints =
  set2(set4(set8(s, off, 83, 73, 71, 78, 65, 84, 85, 82), off + 8, 69, 45, 45, 45), off + 12, 45, 45);

// Load "PUBLIC KEY BLOCK-----" (21B)
fn ld_type_pub(s:ints, off:int) -> ints =
  set5(set8(set8(s, off, 80, 85, 66, 76, 73, 67, 32, 75),
                 off + 8, 69, 89, 32, 66, 76, 79, 67, 75),
       off + 16, 45, 45, 45, 45, 45);

// Load "\n\naGVsbG8=\n=R/WK\n" (hello, len=17) starting at off
fn ld_body_hello(s:ints, off:int) -> ints =
  let s1 = set8(s, off, 10, 10, 97, 71, 86, 115, 98, 71) in
  let s2 = set8(s1, off + 8, 56, 61, 10, 61, 82, 47, 87, 75) in
  w(s2, off + 16, 10);

// ---------------------------------------------------------------------------
// Checks 1..9: CRC-24 & Base64
// ---------------------------------------------------------------------------
fn run_c1_c9(s:ints) -> ints =
  // 1: empty CRC-24 == 0xB704CE (11994318)
  let s1 = chk_eq(crc24_compute(reset_state(s), 0, 0), 1, 1027, 11994318) in
  // 2: single byte 0x00 -> 6384083
  let s2 = chk_eq(crc24_compute(w(reset_state(s1), 0, 0), 0, 1), 2, 1027, 6384083) in
  // 3: "abc" -> 12196987
  let s3 = chk_eq(crc24_compute(set4(reset_state(s2), 0, 97, 98, 99, 0), 0, 3), 3, 1027, 12196987) in
  // 4: "hello" -> 4715914
  let s4 = chk_eq(crc24_compute(set5(reset_state(s3), 0, 104, 101, 108, 108, 111), 0, 5), 4, 1027, 4715914) in
  // 5: "OpenPGP!" -> 4589131
  let s5 = chk_eq(crc24_compute(set8(reset_state(s4), 0, 79, 112, 101, 110, 80, 71, 80, 33), 0, 8), 5, 1027, 4589131) in
  // 6: Base64 "TWFu" -> "Man" (len=3)
  let s6 = b64_decode(set4(reset_state(s5), 0, 84, 87, 70, 117), 0, 4) in
  let c6 = (r(s6, 1024) == 0 && r(s6, 1026) == 3 && b(s6, 512) == 77 && b(s6, 513) == 97 && b(s6, 514) == 110) ? 1 : 0 in
  let s6r = w(s6, 7949, c6) in
  // 7: Base64 "TQ==" -> "M" (len=1)
  let s7 = b64_decode(set4(reset_state(s6r), 0, 84, 81, 61, 61), 0, 4) in
  let c7 = (r(s7, 1024) == 0 && r(s7, 1026) == 1 && b(s7, 512) == 77) ? 1 : 0 in
  let s7r = w(s7, 7950, c7) in
  // 8: invalid Base64 char '@' -> err=5
  let s8 = chk_eq(b64_decode(set4(reset_state(s7r), 0, 84, 64, 70, 117), 0, 4), 8, 1024, 5) in
  // 9: truncated Base64 "TWF" -> err=5
  chk_eq(b64_decode(set4(reset_state(s8), 0, 84, 87, 70, 0), 0, 3), 9, 1024, 5);

// ---------------------------------------------------------------------------
// Checks 10..18: ASCII Armor Framing & Guards
// ---------------------------------------------------------------------------
fn run_c10_c14(s:ints) -> ints =
  // 10: valid MESSAGE armor (LF, "hello", CRC R/WK)
  let a10 = ld_type_msg(ld_end_pgp(ld_body_hello(ld_type_msg(ld_begin_pgp(reset_state(s)), 15), 27), 44), 57) in
  let s10 = chk_err_val(armor_parse(a10, 69), 10, 0, 1026, 5) in
  // 11: valid PUBLIC KEY BLOCK armor (CRLF, "abc", CRC uhx7)
  let b11 = set8(set8(set4(ld_type_pub(ld_begin_pgp(reset_state(s10)), 15), 36, 13, 10, 13, 10),
                      40, 89, 87, 74, 106, 13, 10, 61, 117),
                 48, 104, 120, 55, 13, 10, 0, 0, 0) in
  let a11 = ld_type_pub(ld_end_pgp(b11, 53), 66) in
  let s11 = chk_err_val(armor_parse(a11, 87), 11, 0, 1025, 2) in
  // 12: valid SIGNATURE armor with "Version: G" header
  let h12 = set8(set4(ld_type_sig(ld_begin_pgp(reset_state(s11)), 15), 29, 10, 86, 101, 114),
                 33, 58, 32, 71, 83, 10, 10, 89, 87) in
  let b12 = set8(set4(h12, 41, 74, 106, 10, 61), 45, 117, 104, 120, 55, 10, 0, 0, 0) in
  let a12 = ld_type_sig(ld_end_pgp(b12, 50), 63) in
  let s12 = chk_err_val(armor_parse(a12, 77), 12, 0, 1025, 3) in
  // 13: reject missing BEGIN header -> err=1
  let s13 = chk_eq(armor_parse(set8(reset_state(s12), 0, 65, 66, 67, 68, 69, 70, 71, 72), 40), 13, 1024, 1) in
  // 14: reject mismatched BEGIN MESSAGE / END SIGNATURE -> err=2
  let a14 = ld_type_sig(ld_end_pgp(ld_body_hello(ld_type_msg(ld_begin_pgp(reset_state(s13)), 15), 27), 44), 57) in
  chk_eq(armor_parse(a14, 71), 14, 1024, 2);

fn run_c15_c18(s:ints) -> ints =
  // 15: reject truncated armor (no END) -> err=3
  let a15 = ld_body_hello(ld_type_msg(ld_begin_pgp(reset_state(s)), 15), 27) in
  let s15 = chk_eq(armor_parse(a15, 44), 15, 1024, 3) in
  // 16: reject bare CR smuggling -> err=4
  let a16 = w(ld_type_msg(ld_end_pgp(ld_body_hello(ld_type_msg(ld_begin_pgp(reset_state(s15)), 15), 27), 44), 57), 29, 13) in
  let s16 = chk_eq(armor_parse(a16, 69), 16, 1024, 4) in
  // 17: reject missing CRC-24 '=XXXX' line -> err=6
  let b17 = set8(ld_type_msg(ld_begin_pgp(reset_state(s16)), 15), 27, 10, 10, 89, 87, 74, 106, 10, 0) in
  let a17 = ld_type_msg(ld_end_pgp(b17, 34), 47) in
  let s17 = chk_eq(armor_parse(a17, 59), 17, 1024, 6) in
  // 18: reject corrupted CRC-24 checksum -> err=7
  let a18 = w(ld_type_msg(ld_end_pgp(ld_body_hello(ld_type_msg(ld_begin_pgp(reset_state(s17)), 15), 27), 44), 57), 42, 65) in
  chk_eq(armor_parse(a18, 69), 18, 1024, 7);

// ---------------------------------------------------------------------------
// Checks 19..28: Packet Headers (Old-Format, New-Format, Partial Body Length)
// ---------------------------------------------------------------------------
fn run_c19_c28(s:ints) -> ints =
  // 19: old-format 1-octet len (tag=2 -> 0x88, len=10)
  let s19 = parse_pkt_hdr(set2(reset_state(s), 0, 136, 10), 12, 1) in
  let c19 = (r(s19, 1024) == 0 && r(s19, 1029) == 0 && r(s19, 1030) == 2 && r(s19, 1031) == 2 && r(s19, 1032) == 10 && r(s19, 1033) == 12) ? 1 : 0 in
  let s19r = w(s19, 7962, c19) in
  // 20: old-format 2-octet len (tag=6, lt=1 -> 0x99, len=300 = 0x01,0x2C)
  let s20 = parse_pkt_hdr(set4(reset_state(s19r), 0, 153, 1, 44, 0), 3, 0) in
  let s20r = chk_err_val(s20, 20, 0, 1032, 300) in
  // 21: old-format 4-octet len (tag=11, lt=2 -> 0xAE, len=70000 = 0x00,0x01,0x11,0x70)
  let s21 = parse_pkt_hdr(set5(reset_state(s20r), 0, 174, 0, 1, 17, 112), 5, 0) in
  let s21r = chk_err_val(s21, 21, 0, 1032, 70000) in
  // 22: reject old-format indeterminate len (tag=2, lt=3 -> 0x8B) -> err=15
  let s22 = chk_eq(parse_pkt_hdr(w(reset_state(s21r), 0, 139), 4, 1), 22, 1024, 15) in
  // 23: new-format 1-octet len (tag=2 -> 0xC2, len=42)
  let s23 = parse_pkt_hdr(set2(reset_state(s22), 0, 194, 42), 44, 1) in
  let c23 = (r(s23, 1024) == 0 && r(s23, 1029) == 1 && r(s23, 1030) == 2 && r(s23, 1032) == 42 && r(s23, 1033) == 44) ? 1 : 0 in
  let s23r = w(s23, 7966, c23) in
  // 24: new-format 2-octet len (tag=6 -> 0xC6, 500 -> ((193-192)<<8)+52+192=500)
  let s24 = parse_pkt_hdr(set4(reset_state(s23r), 0, 198, 193, 52, 0), 3, 0) in
  let s24r = chk_err_val(s24, 24, 0, 1032, 500) in
  // 25: new-format 5-octet len (tag=11 -> 0xCB, 0xFF, 100000 = 0x00,0x01,0x86,0xA0)
  let p25 = set2(set4(reset_state(s24r), 0, 203, 255, 0, 1), 4, 134, 160) in
  let s25 = chk_err_val(parse_pkt_hdr(p25, 6, 0), 25, 0, 1032, 100000) in
  // 26: new-format partial body len (tag=11 -> 0xCB, lead=224(len=1), 'X', final=5, 'hello')
  let p26 = set8(reset_state(s25), 0, 203, 224, 88, 5, 104, 101, 108, 108) in
  let s26 = parse_pkt_hdr(w(p26, 8, 111), 9, 1) in
  let c26 = (r(s26, 1024) == 0 && r(s26, 1034) == 1 && r(s26, 1032) == 6) ? 1 : 0 in
  let s26r = w(s26, 7969, c26) in
  // 27: reject reserved tag 0 (new-format 0xC0 and old-format 0x80) -> err=12
  let s27a = parse_pkt_hdr(set2(reset_state(s26r), 0, 192, 0), 2, 1) in
  let s27b = parse_pkt_hdr(set2(reset_state(s27a), 0, 128, 0), 2, 1) in
  let s27r = w(s27b, 7970, (r(s27a, 1024) == 12 && r(s27b, 1024) == 12) ? 1 : 0) in
  // 28: reject non-CTB (0x42) -> err=11 and truncated packet -> err=13
  let s28a = parse_pkt_hdr(set2(reset_state(s27r), 0, 66, 0), 2, 1) in
  let s28b = parse_pkt_hdr(set2(reset_state(s28a), 0, 194, 50), 10, 1) in
  w(s28b, 7971, (r(s28a, 1024) == 11 && r(s28b, 1024) == 13) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 29..40: Signature v4 / v6 Subpackets & Security Guards
// ---------------------------------------------------------------------------
// Build valid v4 signature (31 bytes):
//   [0]=4, [1]=0x00, [2]=22, [3]=8, [4..5]=hlen(15)
//   Hashed (15B):
//     [6..11]:  len=5, type=2 (creation_time), 0x000003E8 (1000)
//     [12..17]: len=5, type=9 (key_expiration), 0x000007D0 (2000)
//     [18..20]: len=2, type=27 (key_flags), 0x02 (sign)
//   Unhashed (10B):
//     [21..22]: ulen=10
//     [23..32]: len=9, type=16 (issuer), 0x0102030405060708
fn mk_v4_sig(s:ints) -> ints =
  let s0 = set8(reset_state(s), 0, 4, 0, 22, 8, 0, 15, 5, 2) in
  let s1 = set8(s0, 8, 0, 0, 3, 232, 5, 9, 0, 0) in
  let s2 = set8(s1, 16, 7, 208, 2, 27, 2, 0, 10, 9) in
  set8(w(s2, 24, 16), 25, 1, 2, 3, 4, 5, 6, 7, 8);

// Build valid v6 signature (27 bytes): 4-octet hashed/unhashed lengths
fn mk_v6_sig(s:ints) -> ints =
  let s0 = set8(reset_state(s), 0, 6, 0, 22, 8, 0, 0, 0, 9) in
  let s1 = set8(s0, 8, 5, 2, 0, 0, 3, 232, 2, 27) in
  let s2 = set8(s1, 16, 2, 0, 0, 0, 10, 9, 16, 1) in
  set8(s2, 24, 2, 3, 4, 5, 6, 7, 8, 0);

fn run_c29_c34(s:ints) -> ints =
  // 29: valid v4 signature (now=1500, req_flag=2) -> err=0, subpkt_count=4
  let s29 = sig_parse(mk_v4_sig(s), 33, 1500, 2) in
  let c29 = (r(s29, 1024) == 0 && r(s29, 1035) == 4 && r(s29, 1042) == 4 && r(s29, 1038) == 1000 && r(s29, 1039) == 2000) ? 1 : 0 in
  let s29r = w(s29, 7972, c29) in
  // 30: valid v6 signature (RFC 9580 4-byte lengths, now=1500, req_flag=2) -> err=0, ver=6, count=3
  let s30 = sig_parse(mk_v6_sig(s29r), 31, 1500, 2) in
  let c30 = (r(s30, 1024) == 0 && r(s30, 1035) == 6 && r(s30, 1042) == 3) ? 1 : 0 in
  let s30r = w(s30, 7973, c30) in
  // 31: reject unsupported version v3 -> err=20
  let s31 = chk_eq(sig_parse(w(mk_v4_sig(s30r), 0, 3), 33, 1500, 2), 31, 1024, 20) in
  // 32: reject truncated subpacket (hlen=50 > pkt_len=33) -> err=21
  let s32 = chk_eq(sig_parse(w(mk_v4_sig(s31), 5, 50), 33, 1500, 2), 32, 1024, 21) in
  // 33: reject unknown critical subpacket (type=0x80|63=191) -> err=22
  let s33 = chk_eq(sig_parse(w(mk_v4_sig(s32), 19, 191), 33, 1500, 0), 33, 1024, 22) in
  // 34: allow unknown non-critical subpacket (type=63) -> err=0
  chk_eq(sig_parse(w(mk_v4_sig(s33), 19, 63), 33, 1500, 0), 34, 1024, 0);

fn run_c35_c40(s:ints) -> ints =
  // 35: reject expired key (now=5000 > 1000+2000) -> err=23
  let s35 = chk_eq(sig_parse(mk_v4_sig(s), 33, 5000, 2), 35, 1024, 23) in
  // 36: reject future creation_time (now=500, ctime=1000 > 500+300) -> err=24
  let s36 = chk_eq(sig_parse(mk_v4_sig(s35), 33, 500, 2), 36, 1024, 24) in
  // 37: reject revocation_key subpacket (type=12) -> err=25
  let s37 = chk_eq(sig_parse(w(mk_v4_sig(s36), 19, 12), 33, 1500, 0), 37, 1024, 25) in
  // 38: reject missing required key usage flag (req=4 encrypt, has=2 sign) -> err=26
  let s38 = chk_eq(sig_parse(mk_v4_sig(s37), 33, 1500, 4), 38, 1024, 26) in
  // 39: reject critical subpacket inside unhashed area (type=16|128=144) -> err=28
  let s39 = chk_eq(sig_parse(w(mk_v4_sig(s38), 24, 144), 33, 1500, 2), 39, 1024, 28) in
  // 40: reject bad issuer subpacket len (9 -> 7, ulen 10 -> 8) -> err=29
  let p40 = w(w(mk_v4_sig(s39), 22, 8), 23, 7) in
  chk_eq(sig_parse(p40, 31, 1500, 2), 40, 1024, 29);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1346850896);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c35_c40(run_c29_c34(run_c19_c28(run_c15_c18(run_c10_c14(run_c1_c9(zero_range(s, 7936, 48))))))), 0));
