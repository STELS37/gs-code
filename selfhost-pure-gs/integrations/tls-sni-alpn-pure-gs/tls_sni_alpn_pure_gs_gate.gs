// Standalone Pure-GS Zero-Libc TLS ClientHello, SNI, ALPN & Downgrade Guard Gate
// Subsystem: selfhost-pure-gs/integrations/tls-sni-alpn-pure-gs/tls_sni_alpn_pure_gs_gate.{gs,elf}
// Compiler: selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
// Avoids signed i32 shifts (`<<`, `>>`, `^`); uses arithmetic `/`, `*`, `&`, `|`.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input TLS ClientHello record bytes (1 byte per i32 word, masked & 255)
//   s[1024..1045] : Metadata & error codes
//     1024 = err_code (0=OK, 1=TRUNCATED, 2=BAD_RECORD_TYPE, 3=BAD_HANDSHAKE_TYPE,
//                      4=BAD_LEN_CHAIN, 5=TRAILING_BYTES, 6=DUP_EXT, 7=BAD_SNI,
//                      8=BAD_ALPN, 9=BAD_VERSION_DOWNGRADE, 10=WEAK_CIPHER,
//                      11=BAD_CIPHER_LIST, 12=BAD_COMP)
//     1025 = rec_ver, 1026 = ch_ver, 1027 = cipher_count, 1028 = ext_count
//     1029 = sni_seen, 1030 = alpn_seen, 1031 = sv_seen, 1032 = sni_len
//     1033 = alpn_h2_seen, 1034 = alpn_h1_seen, 1035 = tls13_seen, 1036 = tls12_seen
//     1037 = cur_off, 1038 = ext_end, 1039 = sub_end, 1040 = dup_flag
//     1041 = sni_label_len, 1042 = sni_all_num_dot, 1043 = alpn_proto_count
//   s[2048..2079] : Seen extension type IDs (duplicate extension detection)
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, ch_ok, sec_ok, abi_ver, magic)
//     magic = 1414288201 (0x544C5349 "TLSI"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn u16be(s:ints, i:int) -> int = (b(s, i) * 256) + b(s, i + 1);
fn u24be(s:ints, i:int) -> int = (b(s, i) * 65536) + (b(s, i + 1) * 256) + b(s, i + 2);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 128), 1024, 24), 2048, 32);

fn is_dns_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) ||
   (c >= 48 && c <= 57) || c == 45) ? 1 : 0;

// Strong/modern cipher suite check (rejects NULL/EXPORT/RC4/3DES/weak legacy)
fn is_weak_cipher(cs:int) -> int =
  (cs == 0 || cs == 1 || cs == 2 || cs == 3 || cs == 4 || cs == 5 ||
   cs == 6 || cs == 7 || cs == 8 || cs == 9 || cs == 10 || cs == 17 ||
   cs == 19 || cs == 20 || cs == 21 || cs == 22 || cs == 23 || cs == 24 ||
   cs == 25 || cs == 26 || cs == 27 || cs == 47 || cs == 53) ? 1 : 0;

// ---------------------------------------------------------------------------
// 1. SNI Extension (0x0000) Validator
// ---------------------------------------------------------------------------
fn sni_char_step(s:ints, i:int, base:int) -> ints =
  let c = b(s, base + i) in
  r(s, 1024) != 0 ? s :
  c == 46 ? (
    r(s, 1041) == 0 ? set_err(s, 7) : w(s, 1041, 0)
  ) :
  is_dns_char(c) == 0 ? set_err(s, 7) :
  let s1 = (c < 48 || c > 57) ? w(s, 1042, 0) : s in
  w(s1, 1041, r(s1, 1041) + 1);

fn parse_ext_sni(s:ints, eoff:int, elen:int) -> ints =
  elen < 5 ? set_err(s, 7) :
  let list_len = u16be(s, eoff) in
  (list_len + 2 != elen) ? set_err(s, 7) :
  let ntype = b(s, eoff + 2) in
  ntype != 0 ? set_err(s, 7) :
  let hlen = u16be(s, eoff + 3) in
  (hlen == 0 || hlen > 253 || hlen + 3 != list_len) ? set_err(s, 7) :
  let s1 = iterate(sni_char_step, hlen,
    w(w(w(w(s, 1029, 1), 1032, hlen), 1041, 0), 1042, 1), eoff + 5) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1041) == 0 ? set_err(s1, 7) :
  r(s1, 1042) == 1 ? set_err(s1, 7) : s1;

// ---------------------------------------------------------------------------
// 2. ALPN Extension (0x0010) Validator (allowlist: "h2", "http/1.1")
// ---------------------------------------------------------------------------
fn is_alpn_h2(s:ints, off:int, plen:int) -> int =
  (plen == 2 && b(s, off) == 104 && b(s, off + 1) == 50) ? 1 : 0;

fn is_alpn_h1(s:ints, off:int, plen:int) -> int =
  (plen == 8 && b(s, off) == 104 && b(s, off + 1) == 116 &&
   b(s, off + 2) == 116 && b(s, off + 3) == 112 &&
   b(s, off + 4) == 47 && b(s, off + 5) == 49 &&
   b(s, off + 6) == 46 && b(s, off + 7) == 49) ? 1 : 0;

fn alpn_step(s:ints, i:int, end_off:int) -> ints =
  let cur = r(s, 1039) in
  r(s, 1024) != 0 ? s :
  cur >= end_off ? s :
  let plen = b(s, cur) in
  (plen == 0 || plen > 64 || cur + 1 + plen > end_off) ? set_err(s, 8) :
  let h2 = is_alpn_h2(s, cur + 1, plen) in
  let h1 = is_alpn_h1(s, cur + 1, plen) in
  (h2 == 0 && h1 == 0) ? set_err(s, 8) :
  let s1 = h2 == 1 ? w(s, 1033, 1) : w(s, 1034, 1) in
  w(w(s1, 1039, cur + 1 + plen), 1043, r(s1, 1043) + 1);

fn parse_ext_alpn(s:ints, eoff:int, elen:int) -> ints =
  elen < 4 ? set_err(s, 8) :
  let list_len = u16be(s, eoff) in
  (list_len == 0 || list_len + 2 != elen) ? set_err(s, 8) :
  let s1 = iterate(alpn_step, 16,
    w(w(w(s, 1030, 1), 1039, eoff + 2), 1043, 0), eoff + elen) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1043) == 0 ? set_err(s1, 8) : s1;

// ---------------------------------------------------------------------------
// 3. supported_versions Extension (0x002B) Validator (allow: 0x0303, 0x0304)
// ---------------------------------------------------------------------------
fn sv_step(s:ints, i:int, base:int) -> ints =
  let ver = u16be(s, base + (i * 2)) in
  r(s, 1024) != 0 ? s :
  ver == 772 ? w(s, 1035, 1) :
  ver == 771 ? w(s, 1036, 1) :
  set_err(s, 9);

fn parse_ext_sv(s:ints, eoff:int, elen:int) -> ints =
  elen < 3 ? set_err(s, 9) :
  let list_len = b(s, eoff) in
  (list_len == 0 || (list_len & 1) != 0 || list_len + 1 != elen) ? set_err(s, 9) :
  iterate(sv_step, list_len / 2, w(s, 1031, 1), eoff + 1);

// ---------------------------------------------------------------------------
// 4. Extensions Loop (with duplicate-extension guard)
// ---------------------------------------------------------------------------
fn dup_ext_step(s:ints, i:int, etype:int) -> ints =
  i >= r(s, 1028) ? s :
  r(s, 2048 + i) == etype ? w(s, 1040, 1) : s;

fn ext_record_and_dispatch(s:ints, ecnt:int, etype:int, eoff:int, elen:int) -> ints =
  let s1 = w(w(w(s, 2048 + ecnt, etype), 1028, ecnt + 1), 1037, eoff + elen) in
  etype == 0 ? parse_ext_sni(s1, eoff, elen) :
  etype == 16 ? parse_ext_alpn(s1, eoff, elen) :
  etype == 43 ? parse_ext_sv(s1, eoff, elen) : s1;

fn ext_step(s:ints, i:int, ext_end:int) -> ints =
  let cur = r(s, 1037) in
  r(s, 1024) != 0 ? s :
  cur >= ext_end ? s :
  (cur + 4 > ext_end) ? set_err(s, 1) :
  let etype = u16be(s, cur) in
  let elen = u16be(s, cur + 2) in
  (cur + 4 + elen > ext_end) ? set_err(s, 1) :
  let ecnt = r(s, 1028) in
  let s1 = iterate(dup_ext_step, ecnt, w(s, 1040, 0), etype) in
  r(s1, 1040) == 1 ? set_err(s1, 6) :
  ecnt >= 32 ? set_err(s1, 4) :
  ext_record_and_dispatch(s1, ecnt, etype, cur + 4, elen);

// ---------------------------------------------------------------------------
// 5. ClientHello Record + Handshake Framing & Cipher Suite Guard
// ---------------------------------------------------------------------------
fn cipher_step(s:ints, i:int, base:int) -> ints =
  let cs = u16be(s, base + (i * 2)) in
  r(s, 1024) != 0 ? s :
  is_weak_cipher(cs) == 1 ? set_err(s, 10) : s;

fn parse_extensions_block(s:ints, off:int, rec_end:int) -> ints =
  off == rec_end ? s :
  (off + 2 > rec_end) ? set_err(s, 1) :
  let ext_len = u16be(s, off) in
  (off + 2 + ext_len != rec_end) ? set_err(s, 4) :
  iterate(ext_step, 16, w(w(s, 1037, off + 2), 1038, rec_end), rec_end);

fn parse_comp_and_exts(s:ints, off:int, rec_end:int) -> ints =
  (off + 1 > rec_end) ? set_err(s, 1) :
  let comp_len = b(s, off) in
  (comp_len == 0 || off + 1 + comp_len > rec_end) ? set_err(s, 12) :
  parse_extensions_block(s, off + 1 + comp_len, rec_end);

fn parse_ciphers(s:ints, off:int, rec_end:int) -> ints =
  (off + 2 > rec_end) ? set_err(s, 1) :
  let cs_len = u16be(s, off) in
  (cs_len == 0 || (cs_len & 1) != 0 || off + 2 + cs_len > rec_end) ? set_err(s, 11) :
  let cnt = cs_len / 2 in
  let s1 = iterate(cipher_step, cnt, w(s, 1027, cnt), off + 2) in
  r(s1, 1024) != 0 ? s1 :
  parse_comp_and_exts(s1, off + 2 + cs_len, rec_end);

fn parse_client_hello(s:ints, total_len:int) -> ints =
  total_len < 5 ? set_err(s, 1) :
  b(s, 0) != 22 ? set_err(s, 2) :
  let rec_ver = u16be(s, 1) in
  let rec_len = u16be(s, 3) in
  let s1 = w(s, 1025, rec_ver) in
  (5 + rec_len > total_len) ? set_err(s1, 1) :
  (5 + rec_len < total_len) ? set_err(s1, 5) :
  rec_len < 38 ? set_err(s1, 1) :
  b(s1, 5) != 1 ? set_err(s1, 3) :
  let hs_len = u24be(s1, 6) in
  (hs_len + 4 != rec_len) ? set_err(s1, 4) :
  let ch_ver = u16be(s1, 9) in
  let s2 = w(s1, 1026, ch_ver) in
  let sid_len = b(s2, 43) in
  (sid_len > 32 || 44 + sid_len > 5 + rec_len) ? set_err(s2, 4) :
  parse_ciphers(s2, 44 + sid_len, 5 + rec_len);

// ---------------------------------------------------------------------------
// Buffer writers & check helpers
// ---------------------------------------------------------------------------
fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v);
fn wb4(s:ints, i:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a), i+1, b1), i+2, c), i+3, d);
fn wb8(s:ints, i:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> ints =
  wb4(wb4(s, i, a0, a1, a2, a3), i+4, a4, a5, a6, a7);

fn chk_eq(s:ints, id:int, slot:int, want:int) -> ints =
  w(s, 7943 + id, r(s, slot) == want ? 1 : 0);

fn chk_eq2(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2) ? 1 : 0);

fn chk_eq3(s:ints, id:int, sl1:int, w1:int, sl2:int, w2:int, sl3:int, w3:int) -> ints =
  w(s, 7943 + id, (r(s, sl1) == w1 && r(s, sl2) == w2 && r(s, sl3) == w3) ? 1 : 0);

// Build base ClientHello with 1 cipher suite (hi, lo), sid_len=0, comp=1(0x00), ext_bytes_len=elen
// Fixed layout:
//   0..4  : 16 03 01 <rec_len:2>
//   5..8  : 01 <hs_len:3>
//   9..10 : 03 03 (legacy_version TLS 1.2)
//   11..42: 32 zero random bytes
//   43    : 00 (session_id len)
//   44..45: 00 02 (cipher_suites len = 2)
//   46..47: cs_hi, cs_lo
//   48..49: 01 00 (comp len=1, null)
//   50..51: <ext_len:2> (omitted when has_ext=0)
fn put_ch_base(s:ints, cs_hi:int, cs_lo:int, ext_len:int) -> ints =
  let body_len = ext_len > 0 ? (41 + 2 + ext_len) : 41 in
  let rec_len = body_len + 4 in
  let s1 = wb4(wb1(reset_state(s), 0, 22), 1, 3, 1, rec_len / 256, rec_len & 255) in
  let s2 = wb4(s1, 5, 1, 0, body_len / 256, body_len & 255) in
  let s3 = wb4(wb4(s2, 9, 3, 3, 0, 0), 44, 0, 2, cs_hi, cs_lo) in
  let s4 = wb1(wb1(s3, 48, 1), 49, 0) in
  ext_len > 0 ? wb1(wb1(s4, 50, ext_len / 256), 51, ext_len & 255) : s4;

fn put_ch_min(s:ints, cs_hi:int, cs_lo:int) -> ints =
  put_ch_base(s, cs_hi, cs_lo, 0);

// ---------------------------------------------------------------------------
// Checks 1..14: Framing & Duplicate Extension Guards
// ---------------------------------------------------------------------------
fn run_c1_c14(s:ints) -> ints =
  // 1: valid minimal CH (0x1301) -> len=50
  let s1 = chk_eq3(parse_client_hello(put_ch_min(s, 19, 1), 50), 1, 1024, 0, 1025, 769, 1027, 1) in
  // 2: valid CH with 2 strong ciphers (0x1301, 0x1302) -> len=52
  let s2 = chk_eq2(parse_client_hello(wb4(wb1(wb1(wb1(put_ch_min(s1, 19, 1), 4, 47), 8, 43), 45, 4), 48, 19, 2, 1, 0), 52), 2, 1024, 0, 1027, 2) in
  // 3: valid CH with SNI "a.b" (ext len=12) + ALPN "h2" (ext len=9) + sv [0x0304,0x0303] (ext len=9) => total ext=30, len=82
  let e_sni = wb8(wb4(put_ch_base(s2, 19, 1, 30), 52, 0, 0, 0, 8), 56, 0, 6, 0, 0, 3, 97, 46, 98) in
  let e_alpn = wb1(wb8(e_sni, 64, 0, 16, 0, 5, 0, 3, 2, 104), 72, 50) in
  let e_sv = wb1(wb8(e_alpn, 73, 0, 43, 0, 5, 4, 3, 4, 3), 81, 3) in
  let s3 = chk_eq3(parse_client_hello(e_sv, 82), 3, 1024, 0, 1028, 3, 1029, 1) in
  // 4: truncated record (<5B)
  let s4 = chk_eq(parse_client_hello(reset_state(s3), 4), 4, 1024, 1) in
  // 5: bad record type 0x17
  let s5 = chk_eq(parse_client_hello(wb1(put_ch_min(s4, 19, 1), 0, 23), 50), 5, 1024, 2) in
  // 6: record length > buffer (len=49)
  let s6 = chk_eq(parse_client_hello(put_ch_min(s5, 19, 1), 49), 6, 1024, 1) in
  // 7: bad handshake type 0x02
  let s7 = chk_eq(parse_client_hello(wb1(put_ch_min(s6, 19, 1), 5, 2), 50), 7, 1024, 3) in
  // 8: handshake len mismatch
  let s8 = chk_eq(parse_client_hello(wb1(put_ch_min(s7, 19, 1), 8, 40), 50), 8, 1024, 4) in
  // 9: trailing bytes (len=51)
  let s9 = chk_eq(parse_client_hello(put_ch_min(s8, 19, 1), 51), 9, 1024, 5) in
  // 10: odd cipher_suites len (3)
  let s10 = chk_eq(parse_client_hello(wb1(put_ch_min(s9, 19, 1), 45, 3), 50), 10, 1024, 11) in
  // 11: empty cipher_suites len (0)
  let s11 = chk_eq(parse_client_hello(wb1(put_ch_min(s10, 19, 1), 45, 0), 50), 11, 1024, 11) in
  // 12: empty compression_methods (0)
  let s12 = chk_eq(parse_client_hello(wb1(put_ch_min(s11, 19, 1), 48, 0), 50), 12, 1024, 12) in
  // 13: session_id > 32 (33)
  let s13 = chk_eq(parse_client_hello(wb1(put_ch_min(s12, 19, 1), 43, 33), 50), 13, 1024, 4) in
  // 14: duplicate extension 0x0000
  let d1 = wb8(wb4(put_ch_base(s13, 19, 1, 24), 52, 0, 0, 0, 8), 56, 0, 6, 0, 0, 3, 97, 46, 98) in
  let d2 = wb8(wb4(d1, 64, 0, 0, 0, 8), 68, 0, 6, 0, 0, 3, 97, 46, 98) in
  chk_eq(parse_client_hello(d2, 76), 14, 1024, 6);

// ---------------------------------------------------------------------------
// Checks 15..20: Cipher-Suite Downgrade Guards
// ---------------------------------------------------------------------------
fn run_c15_c20(s:ints) -> ints =
  let s1 = chk_eq(parse_client_hello(put_ch_min(s, 19, 1), 50), 15, 1024, 0) in
  let s2 = chk_eq(parse_client_hello(put_ch_min(s1, 192, 47), 50), 16, 1024, 0) in
  let s3 = chk_eq(parse_client_hello(put_ch_min(s2, 0, 0), 50), 17, 1024, 10) in
  let s4 = chk_eq(parse_client_hello(put_ch_min(s3, 0, 3), 50), 18, 1024, 10) in
  let s5 = chk_eq(parse_client_hello(put_ch_min(s4, 0, 5), 50), 19, 1024, 10) in
  chk_eq(parse_client_hello(put_ch_min(s5, 0, 10), 50), 20, 1024, 10);

// ---------------------------------------------------------------------------
// Checks 21..29: SNI (0x0000) Strict DNS Validation
// ---------------------------------------------------------------------------
fn run_c21_c29(s:ints) -> ints =
  // 21: valid SNI "a.b"
  let s1 = chk_eq3(parse_client_hello(wb8(wb4(put_ch_base(s, 19, 1, 12), 52, 0, 0, 0, 8), 56, 0, 6, 0, 0, 3, 97, 46, 98), 64), 21, 1024, 0, 1029, 1, 1032, 3) in
  // 22: valid SNI "example.com" (ext_len=20, list_len=14, hlen=11)
  let ex1 = wb8(wb4(put_ch_base(s1, 19, 1, 20), 52, 0, 0, 0, 16), 56, 0, 14, 0, 0, 11, 101, 120, 97) in
  let ex2 = wb8(ex1, 64, 109, 112, 108, 101, 46, 99, 111, 109) in
  let s2 = chk_eq3(parse_client_hello(ex2, 72), 22, 1024, 0, 1029, 1, 1032, 11) in
  // 23: empty SNI hostname (hlen=0)
  let s3 = chk_eq(parse_client_hello(wb8(wb1(put_ch_base(s2, 19, 1, 9), 52, 0), 53, 0, 0, 5, 0, 3, 0, 0, 0), 61), 23, 1024, 7) in
  // 24: IPv4 literal "1.2.3.4"
  let ip1 = wb8(wb4(put_ch_base(s3, 19, 1, 16), 52, 0, 0, 0, 12), 56, 0, 10, 0, 0, 7, 49, 46, 50) in
  let s4 = chk_eq(parse_client_hello(wb4(ip1, 64, 46, 51, 46, 52), 68), 24, 1024, 7) in
  // 25: IPv6 literal "a:b" (':' not allowed)
  let s5 = chk_eq(parse_client_hello(wb8(wb4(put_ch_base(s4, 19, 1, 12), 52, 0, 0, 0, 8), 56, 0, 6, 0, 0, 3, 97, 58, 98), 64), 25, 1024, 7) in
  // 26: control byte 0x0A
  let s6 = chk_eq(parse_client_hello(wb8(wb4(put_ch_base(s5, 19, 1, 12), 52, 0, 0, 0, 8), 56, 0, 6, 0, 0, 3, 97, 10, 98), 64), 26, 1024, 7) in
  // 27: empty label "a..b"
  let s7 = chk_eq(parse_client_hello(wb1(wb8(wb4(put_ch_base(s6, 19, 1, 13), 52, 0, 0, 0, 9), 56, 0, 7, 0, 0, 4, 97, 46, 46), 64, 98), 65), 27, 1024, 7) in
  // 28: leading dot ".ab"
  let s8 = chk_eq(parse_client_hello(wb8(wb4(put_ch_base(s7, 19, 1, 12), 52, 0, 0, 0, 8), 56, 0, 6, 0, 0, 3, 46, 97, 98), 64), 28, 1024, 7) in
  // 29: wrong SNI name_type=1
  chk_eq(parse_client_hello(wb8(wb4(put_ch_base(s8, 19, 1, 12), 52, 0, 0, 0, 8), 56, 0, 6, 1, 0, 3, 97, 46, 98), 64), 29, 1024, 7);

// ---------------------------------------------------------------------------
// Checks 30..40: ALPN (0x0010) & supported_versions (0x002B)
// ---------------------------------------------------------------------------
fn run_c30_c40(s:ints) -> ints =
  // 30: valid ALPN ["h2"]
  let s1 = chk_eq2(parse_client_hello(wb1(wb8(put_ch_base(s, 19, 1, 9), 52, 0, 16, 0, 5, 0, 3, 2, 104), 60, 50), 61), 30, 1024, 0, 1033, 1) in
  // 31: valid ALPN ["http/1.1"] (ext_len=15)
  let h1a = wb8(put_ch_base(s1, 19, 1, 15), 52, 0, 16, 0, 11, 0, 9, 8, 104) in
  let h1b = wb1(wb4(wb1(wb1(h1a, 60, 116), 61, 116), 62, 112, 47, 49, 46), 66, 49) in
  let s2 = chk_eq2(parse_client_hello(h1b, 67), 31, 1024, 0, 1034, 1) in
  // 32: valid ALPN ["h2", "http/1.1"] (ext_len=18)
  let m1 = wb8(put_ch_base(s2, 19, 1, 18), 52, 0, 16, 0, 14, 0, 12, 2, 104) in
  let m2 = wb8(wb1(wb1(m1, 60, 50), 61, 8), 62, 104, 116, 116, 112, 47, 49, 46, 49) in
  let s3 = chk_eq3(parse_client_hello(m2, 70), 32, 1024, 0, 1033, 1, 1034, 1) in
  // 33: disallowed ALPN "ftp"
  let s4 = chk_eq(parse_client_hello(wb1(wb1(wb8(put_ch_base(s3, 19, 1, 10), 52, 0, 16, 0, 6, 0, 4, 3, 102), 60, 116), 61, 112), 62), 33, 1024, 8) in
  // 34: empty ALPN list
  let s5 = chk_eq(parse_client_hello(wb4(wb1(wb1(put_ch_base(s4, 19, 1, 6), 52, 0), 53, 16), 54, 0, 2, 0, 0), 58), 34, 1024, 8) in
  // 35: zero-length ALPN entry
  let s6 = chk_eq(parse_client_hello(wb4(wb1(wb1(wb1(put_ch_base(s5, 19, 1, 7), 52, 0), 53, 16), 54, 0), 55, 3, 0, 1, 0), 59), 35, 1024, 8) in
  // 36: valid supported_versions [0x0304] (TLS 1.3)
  let s7 = chk_eq2(parse_client_hello(wb4(wb1(wb1(wb1(put_ch_base(s6, 19, 1, 7), 52, 0), 53, 43), 54, 0), 55, 3, 2, 3, 4), 59), 36, 1024, 0, 1035, 1) in
  // 37: valid supported_versions [0x0303] (TLS 1.2)
  let s8 = chk_eq2(parse_client_hello(wb4(wb1(wb1(wb1(put_ch_base(s7, 19, 1, 7), 52, 0), 53, 43), 54, 0), 55, 3, 2, 3, 3), 59), 37, 1024, 0, 1036, 1) in
  // 38: reject SSLv3 (0x0300)
  let s9 = chk_eq(parse_client_hello(wb4(wb1(wb1(wb1(put_ch_base(s8, 19, 1, 7), 52, 0), 53, 43), 54, 0), 55, 3, 2, 3, 0), 59), 38, 1024, 9) in
  // 39: reject TLS 1.0 (0x0301)
  let s10 = chk_eq(parse_client_hello(wb4(wb1(wb1(wb1(put_ch_base(s9, 19, 1, 7), 52, 0), 53, 43), 54, 0), 55, 3, 2, 3, 1), 59), 39, 1024, 9) in
  // 40: reject TLS 1.1 (0x0302)
  chk_eq(parse_client_hello(wb4(wb1(wb1(wb1(put_ch_base(s10, 19, 1, 7), 52, 0), 53, 43), 54, 0), 55, 3, 2, 3, 2), 59), 40, 1024, 9);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1414288201);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c30_c40(run_c21_c29(run_c15_c20(run_c1_c14(zero_range(s, 7936, 48))))), 0));
