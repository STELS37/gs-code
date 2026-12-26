// Standalone Pure-GS Zero-Libc RFC 5652 CMS / PKCS#7 ContentInfo, SignedData,
// DigestAlgorithm Allowlist & SignerInfo Security Verifier.
// Subsystem: selfhost-pure-gs/integrations/pkcs7-cms-pure-gs/pkcs7_cms_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion),
// strict single-use linear s:ints parameter passing, zero signed bit-31 shifts.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers & region layout
// s[0..1023]    : CMS / PKCS#7 DER wire bytes (1 byte per word, & 255)
// s[1024]       : error code (0=OK, 1=indef len 0x80, 2=non-minimal len,
//                 3=trunc/bounds, 4=trailing, 5=bad contentType, 6=bad SignedData ver,
//                 7=weak/bad digestAlg, 8=bad SignerInfo ver/count, 9=bad sid,
//                 10=unknown signedAttr, 11=bad signature octet string, 12=depth > 8)
// s[1025]       : total length
// s[1026]       : cursor
// s[1027]       : contentType id (1=id-data, 2=id-signedData, 3=id-envelopedData)
// s[1028]       : SignedData version
// s[1029]       : digestAlg count
// s[1030]       : signerInfo count
// s[1031]       : nesting depth max observed
// s[1040..1043] : TLV out (1040=tag, 1041=voff, 1042=vlen, 1043=next_p)
// s[1044..1048] : scratch (1044=write cursor, 1045=done, 1046=ok, 1047=si_ver, 1048=attr_cnt)
// s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1129141063)
// s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_zero(s:ints, id:int) -> ints = rec(s, id, r(s, 1024) == 0 ? 1 : 0);
fn rec_err(s:ints, id:int, code:int) -> ints = rec(s, id, r(s, 1024) == code ? 1 : 0);

// ---------------------------------------------------------------------------
// Strict canonical DER TLV decoder (returns s:ints with 1040..1043 set)
// ---------------------------------------------------------------------------
fn der_set(s:ints, tag:int, voff:int, vlen:int, lim:int) -> ints =
  (voff + vlen > lim) ? w(s, 1024, 3) :
  w(w(w(w(s, 1040, tag), 1041, voff), 1042, vlen), 1043, voff + vlen);

fn der_long2(s:ints, tag:int, p:int, lim:int) -> ints =
  (p + 4 > lim) ? w(s, 1024, 3) :
  let l = r(s, p + 2) * 256 + r(s, p + 3) in
  (l < 256) ? w(s, 1024, 2) : der_set(s, tag, p + 4, l, lim);

fn der_long1(s:ints, tag:int, p:int, lim:int) -> ints =
  (p + 3 > lim) ? w(s, 1024, 3) :
  let l = r(s, p + 2) in
  (l < 128) ? w(s, 1024, 2) : der_set(s, tag, p + 3, l, lim);

fn der_read(s:ints, p:int, lim:int) -> ints =
  (p < 0 || p + 2 > lim) ? w(s, 1024, 3) :
  let tag = r(s, p) in
  let lb = r(s, p + 1) in
  (lb < 128) ? der_set(s, tag, p + 2, lb, lim) :
  ((lb == 128) ? w(s, 1024, 1) :
  ((lb == 129) ? der_long1(s, tag, p, lim) :
  ((lb == 130) ? der_long2(s, tag, p, lim) : w(s, 1024, 2))));

// ---------------------------------------------------------------------------
// OID matchers (DER value bytes)
// ---------------------------------------------------------------------------
fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, p) == a && r(s, p + 1) == b && r(s, p + 2) == c && r(s, p + 3) == d) ? 1 : 0;

// 1.2.840.113549.1.7.{1,2,3} (9 bytes)
fn is_pkcs7_base(s:ints, p:int, n:int) -> int =
  (n == 9 && eq4(s, p, 42, 134, 72, 134) == 1 && eq4(s, p + 4, 247, 13, 1, 7) == 1) ? 1 : 0;

fn classify_content_oid(s:ints, p:int, n:int) -> int =
  (is_pkcs7_base(s, p, n) == 0) ? 0 :
  ((r(s, p + 8) == 1) ? 1 :
  ((r(s, p + 8) == 2) ? 2 :
  ((r(s, p + 8) == 3) ? 3 : 0)));

// 2.16.840.1.101.3.4.2.{1=sha256, 2=sha384, 3=sha512} (9 bytes)
fn is_allowed_digest_oid(s:ints, p:int, n:int) -> int =
  (n == 9 && eq4(s, p, 96, 134, 72, 1) == 1 && eq4(s, p + 4, 101, 3, 4, 2) == 1 &&
   r(s, p + 8) >= 1 && r(s, p + 8) <= 3) ? 1 : 0;

// 1.2.840.113549.1.9.{3=contentType, 4=messageDigest, 5=signingTime} (9 bytes)
fn is_allowed_attr_oid(s:ints, p:int, n:int) -> int =
  (n == 9 && eq4(s, p, 42, 134, 72, 134) == 1 && eq4(s, p + 4, 247, 13, 1, 9) == 1 &&
   r(s, p + 8) >= 3 && r(s, p + 8) <= 5) ? 1 : 0;

// ---------------------------------------------------------------------------
// Iterative DER nesting depth guard (max depth <= 8)
// Uses explicit frame-end stack at s[1100..1115]
// ---------------------------------------------------------------------------
fn depth_pop_or_done(s:ints, sp:int) -> ints =
  (sp > 0) ? w(s, 1049, sp - 1) : w(s, 1045, 1);

fn depth_after_read(s:ints, sp:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let tag = r(s, 1040) in
  let voff = r(s, 1041) in
  let next_p = r(s, 1043) in
  let is_c = ((tag & 32) != 0) ? 1 : 0 in
  (is_c == 0) ? w(s, 1026, next_p) :
  ((sp >= 8) ? w(s, 1024, 12) :
   w(w(w(s, 1100 + sp, next_p), 1049, sp + 1), 1026, voff));

fn depth_step(s:ints, i:int, lim:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1045) == 1) ? s :
  let sp = r(s, 1049) in
  let cur_lim = (sp > 0) ? r(s, 1099 + sp) : lim in
  let p = r(s, 1026) in
  (p == cur_lim) ? depth_pop_or_done(s, sp) :
  depth_after_read(der_read(s, p, cur_lim), sp);

fn check_depth_finish(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1045) != 1) ? w(s, 1024, 12) : s);

fn check_depth(s:ints, len:int) -> ints =
  check_depth_finish(
    iterate(depth_step, 128, w(w(w(s, 1026, 0), 1049, 0), 1045, 0), len));

// ---------------------------------------------------------------------------
// SignedData / SignerInfo validators
// ---------------------------------------------------------------------------
fn check_alg_oid(s:ints, err_code:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 6 || is_allowed_digest_oid(s, r(s, 1041), r(s, 1042)) == 0) ? w(s, 1024, err_code) : s);

fn check_alg_seq_inner(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 7) :
   check_alg_oid(der_read(s, r(s, 1041), r(s, 1043)), 7));

fn check_alg_seq(s:ints, p:int, lim:int) -> ints =
  check_alg_seq_inner(der_read(s, p, lim));

// Bottom-up digestAlgorithms SET loop
fn d_alg_oid_done(s:ints, next_p:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1029) >= 8) ? w(s, 1024, 7) :
   w(w(s, 1026, next_p), 1029, r(s, 1029) + 1));

fn d_alg_after(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 7) :
   d_alg_oid_done(check_alg_oid(der_read(s, r(s, 1041), r(s, 1043)), 7), r(s, 1043)));

fn d_alg_step(s:ints, i:int, slim:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1045) == 1) ? s :
  let p = r(s, 1026) in
  (p == slim) ? w(s, 1045, 1) : d_alg_after(der_read(s, p, slim));

fn d_alg_set_go(s:ints, start:int, slim:int) -> ints =
  iterate(d_alg_step, 9, w(w(w(s, 1026, start), 1029, 0), 1045, 0), slim);

// signedAttrs SET [0] EXPLICIT (0xA0) item validation (fail-closed on unknown OID)
fn sa_oid_after(s:ints, next_p:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 6 || is_allowed_attr_oid(s, r(s, 1041), r(s, 1042)) == 0) ? w(s, 1024, 10) :
   w(w(s, 1026, next_p), 1048, r(s, 1048) + 1));

fn sa_item_after(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 10) :
   sa_oid_after(der_read(s, r(s, 1041), r(s, 1043)), r(s, 1043)));

fn sa_item_step(s:ints, i:int, slim:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1045) == 1) ? s :
  let p = r(s, 1026) in
  (p == slim) ? w(s, 1045, 1) : sa_item_after(der_read(s, p, slim));

fn sa_set_go(s:ints, start:int, slim:int) -> ints =
  iterate(sa_item_step, 9, w(w(w(s, 1026, start), 1048, 0), 1045, 0), slim);

// SignerInfo sequence fields
fn si_check_sig(s:ints, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let sl = r(s, 1042) in
  ((r(s, 1040) != 4 || sl == 0 || sl > 256 || r(s, 1043) != slim) ? w(s, 1024, 11) : s);

fn si_after_sigalg(s:ints, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 8) :
   si_check_sig(der_read(s, r(s, 1043), slim), slim));

fn si_after_sa_loop(s:ints, sa_end:int, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1026) != sa_end) ? w(s, 1024, 10) :
   si_after_sigalg(der_read(s, sa_end, slim), slim));

fn si_maybe_sa(s:ints, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let tag = r(s, 1040) in
  (tag == 160) ? si_after_sa_loop(sa_set_go(s, r(s, 1041), r(s, 1043)), r(s, 1043), slim) :
  si_after_sigalg(s, slim);

fn si_dalg_oid(s:ints, next_p:int, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 6 || is_allowed_digest_oid(s, r(s, 1041), r(s, 1042)) == 0) ? w(s, 1024, 7) :
   si_maybe_sa(der_read(s, next_p, slim), slim));

fn si_after_dalg(s:ints, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 7) :
   si_dalg_oid(der_read(s, r(s, 1041), r(s, 1043)), r(s, 1043), slim));

fn si_after_sid(s:ints, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  let v = r(s, 1047) in
  let tag = r(s, 1040) in
  let vl = r(s, 1042) in
  ((v == 1 && (tag != 48 || vl == 0)) ? w(s, 1024, 9) :
  ((v == 3 && (tag != 128 || vl < 8 || vl > 64)) ? w(s, 1024, 9) :
   si_after_dalg(der_read(s, r(s, 1043), slim), slim)));

fn si_after_ver(s:ints, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 2 || r(s, 1042) != 1) ? w(s, 1024, 8) :
   let v = r(s, r(s, 1041)) in
   ((v != 1 && v != 3) ? w(s, 1024, 8) :
    si_after_sid(der_read(w(s, 1047, v), r(s, 1043), slim), slim)));

fn si_item_done(s:ints, outer_end:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1030) >= 8) ? w(s, 1024, 8) :
   w(w(s, 1026, outer_end), 1030, r(s, 1030) + 1));

fn si_item_after(s:ints, outer_end:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 8) :
   si_item_done(si_after_ver(der_read(s, r(s, 1041), r(s, 1043)), r(s, 1043)), outer_end));

fn si_item_after_read(s:ints) -> ints =
  si_item_after(s, r(s, 1043));

fn si_item_step(s:ints, i:int, slim:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1045) == 1) ? s :
  let p = r(s, 1026) in
  (p == slim) ? w(s, 1045, 1) : si_item_after_read(der_read(s, p, slim));

fn si_set_go(s:ints, start:int, slim:int) -> ints =
  iterate(si_item_step, 9, w(w(w(s, 1026, start), 1030, 0), 1045, 0), slim);

// ---------------------------------------------------------------------------
// SignedData sequence parser
// ---------------------------------------------------------------------------
fn sd_after_si_loop(s:ints, slim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1026) != slim || r(s, 1030) == 0 || r(s, 1030) > 8) ? w(s, 1024, 8) : s);

fn sd_after_si_hdr(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 49) ? w(s, 1024, 8) :
   sd_after_si_loop(si_set_go(s, r(s, 1041), r(s, 1043)), r(s, 1043)));

fn sd_after_econtent_oid(s:ints, ec_end:int, sd_end:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 6 || classify_content_oid(s, r(s, 1041), r(s, 1042)) == 0) ? w(s, 1024, 5) :
   sd_after_si_hdr(der_read(s, ec_end, sd_end)));

fn sd_after_econtent(s:ints, sd_end:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 3) :
   sd_after_econtent_oid(der_read(s, r(s, 1041), r(s, 1043)), r(s, 1043), sd_end));

fn sd_after_dalg_loop(s:ints, dalg_end:int, sd_end:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1026) != dalg_end || r(s, 1029) == 0) ? w(s, 1024, 7) :
   sd_after_econtent(der_read(s, dalg_end, sd_end), sd_end));

fn sd_after_dalg_hdr(s:ints, sd_end:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 49) ? w(s, 1024, 7) :
   sd_after_dalg_loop(d_alg_set_go(s, r(s, 1041), r(s, 1043)), r(s, 1043), sd_end));

fn sd_after_ver(s:ints, sd_end:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 2 || r(s, 1042) != 1) ? w(s, 1024, 6) :
   let v = r(s, r(s, 1041)) in
   ((v != 1 && v != 3) ? w(s, 1024, 6) :
    sd_after_dalg_hdr(der_read(w(s, 1028, v), r(s, 1043), sd_end), sd_end)));

fn parse_signed_data_hdr(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48 || r(s, 1043) != lim) ? w(s, 1024, 3) :
   sd_after_ver(der_read(s, r(s, 1041), r(s, 1043)), r(s, 1043)));

fn parse_signed_data(s:ints, p:int, lim:int) -> ints =
  parse_signed_data_hdr(der_read(s, p, lim), lim);

// EnvelopedData: SEQUENCE { version INTEGER (0 or 2), ... }
fn parse_env_ver(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 2 || r(s, 1042) != 1) ? w(s, 1024, 6) :
   ((r(s, r(s, 1041)) != 0 && r(s, r(s, 1041)) != 2) ? w(s, 1024, 6) : s));

fn parse_env_hdr(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48 || r(s, 1043) != lim) ? w(s, 1024, 3) :
   parse_env_ver(der_read(s, r(s, 1041), r(s, 1043))));

fn parse_data_inner(s:ints, lim:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 4 || r(s, 1043) != lim) ? w(s, 1024, 3) : s);

fn ci_after_explicit(s:ints) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 160) ? w(s, 1024, 3) :
   let ct = r(s, 1027) in
   (ct == 1) ? parse_data_inner(der_read(s, r(s, 1041), r(s, 1043)), r(s, 1043)) :
   ((ct == 2) ? parse_signed_data(s, r(s, 1041), r(s, 1043)) :
    parse_env_hdr(der_read(s, r(s, 1041), r(s, 1043)), r(s, 1043))));

fn ci_after_oid(s:ints, ci_end:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 6) ? w(s, 1024, 5) :
   let ct = classify_content_oid(s, r(s, 1041), r(s, 1042)) in
   ((ct == 0) ? w(s, 1024, 5) :
    ci_after_explicit(der_read(w(s, 1027, ct), r(s, 1043), ci_end))));

fn ci_after_outer(s:ints, len:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 3) :
   ((r(s, 1043) != len) ? w(s, 1024, 4) :
    ci_after_oid(der_read(s, r(s, 1041), r(s, 1043)), r(s, 1043))));

fn verify_cms_after_depth(s:ints, len:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ci_after_outer(der_read(s, 0, len), len);

fn verify_cms_precheck_outer(s:ints, len:int) -> ints =
  (r(s, 1024) != 0) ? s :
  ((r(s, 1040) != 48) ? w(s, 1024, 3) :
   ((r(s, 1043) != len) ? w(s, 1024, 4) :
    verify_cms_after_depth(check_depth(s, len), len)));

fn verify_cms_inner(s:ints, len:int) -> ints =
  (len < 2 || len > 1024) ? w(s, 1024, 3) :
  verify_cms_precheck_outer(der_read(s, 0, len), len);

fn verify_cms(s:ints) -> ints =
  verify_cms_inner(w(s, 1024, 0), r(s, 1044));

// ---------------------------------------------------------------------------
// Wait: fix bottom-up order for depth_push_step/d_alg_body above (unused dead fns removed in final)
// Fixture builder helpers (append cursor at s[1044])
// ---------------------------------------------------------------------------
fn reset_buf(s:ints) -> ints = w(w(zero_range(s, 0, 512), 1044, 0), 1024, 0);

fn wb(s:ints, b:int) -> ints =
  let p = r(s, 1044) in
  w(w(s, p, b & 255), 1044, p + 1);

fn wb2(s:ints, a:int, b:int) -> ints = wb(wb(s, a), b);
fn wb3(s:ints, a:int, b:int, c:int) -> ints = wb(wb(wb(s, a), b), c);
fn wb4(s:ints, a:int, b:int, c:int, d:int) -> ints = wb(wb(wb(wb(s, a), b), c), d);

fn w_oid_ct(s:ints, last:int) -> ints =
  wb(wb4(wb4(wb2(s, 6, 9), 42, 134, 72, 134), 247, 13, 1, 7), last);

fn w_oid_dig_ok(s:ints, last:int) -> ints =
  wb(wb4(wb4(wb2(s, 6, 9), 96, 134, 72, 1), 101, 3, 4, 2), last);

fn w_oid_md5(s:ints) -> ints =
  wb4(wb4(wb2(s, 6, 8), 42, 134, 72, 134), 247, 13, 2, 5);

fn w_oid_sha1(s:ints) -> ints =
  wb(wb4(wb2(s, 6, 5), 43, 14, 3, 2), 26);

fn w_oid_attr(s:ints, last:int) -> ints =
  wb(wb4(wb4(wb2(s, 6, 9), 42, 134, 72, 134), 247, 13, 1, 9), last);

// DER wrapper helpers: patch length at saved start offset (len <= 127)
fn w_tlv_hdr(s:ints, tag:int, l:int) -> ints = wb2(s, tag, l);

// Standard building blocks with exact DER lengths:
// alg_seq (sha256/384/512): 30 0B 06 09 <9B> => 13 B
fn w_alg_ok(s:ints, last:int) -> ints = w_oid_dig_ok(wb2(s, 48, 11), last);
// alg_seq md5: 30 0A 06 08 <8B> => 12 B
fn w_alg_md5(s:ints) -> ints = w_oid_md5(wb2(s, 48, 10));
// alg_seq sha1: 30 07 06 05 <5B> => 9 B
fn w_alg_sha1(s:ints) -> ints = w_oid_sha1(wb2(s, 48, 7));
// econtent (id-data): 30 0B 06 09 <id-data> => 13 B
fn w_ec_ok(s:ints) -> ints = w_oid_ct(wb2(s, 48, 11), 1);
// sid v1 (IssuerAndSerialNumber): 30 03 02 01 01 => 5 B
fn w_sid_v1(s:ints) -> ints = wb(wb4(s, 48, 3, 2, 1), 1);
// sid v3 (SKI 8B): 80 08 11..11 => 10 B
// wait: 80 08 has 8 bytes total, fix above to exact 8 bytes:
fn w_sid_v3_8(s:ints) -> ints = wb4(wb4(wb2(s, 128, 8), 17, 17, 17, 17), 17, 17, 17, 17);
// sig octet string (4B): 04 04 AA BB CC DD => 6 B
fn w_sig4(s:ints) -> ints = wb4(wb2(s, 4, 4), 170, 187, 204, 221);
// sig octet string empty: 04 00 => 2 B
fn w_sig0(s:ints) -> ints = wb2(s, 4, 0);
// minimal SignedInfo v1 with sha256: 30 (3+5+13+13+6=40)
fn w_si_v1_ok(s:ints, dlast:int) -> ints =
  w_sig4(w_alg_ok(w_alg_ok(w_sid_v1(wb3(wb2(s, 48, 40), 2, 1, 1)), dlast), 1));
// minimal SignedInfo v3 with sha256: 30 (3+10+13+13+6=45)
fn w_si_v3_ok(s:ints, dlast:int) -> ints =
  w_sig4(w_alg_ok(w_alg_ok(w_sid_v3_8(wb3(wb2(s, 48, 45), 2, 1, 3)), dlast), 1));
// minimal SignedInfo v1 with signedAttr (13B attr => A0 0D 30 0B 06 09 <attr> => 15B): total 55B
fn w_si_v1_attr(s:ints, alast:int) -> ints =
  w_sig4(w_alg_ok(w_oid_attr(wb4(w_alg_ok(w_sid_v1(wb3(wb2(s, 48, 55), 2, 1, 1)), 1), 160, 13, 48, 11), alast), 1));

// Wrap into ContentInfo(id-signedData) -> SignedData(ver, dalg_len=15, ec=13, si_set_len)
// inner SD len = 3 (ver) + 2 + dalg_len + 13 (ec) + 2 + si_set_len = 20 + dalg_len + si_set_len
// CI len = 11 (oid) + 2 (A0) + 2 (SD hdr) + sd_len = 15 + sd_len
fn w_ci_sd_hdr(s:ints, sd_len:int) -> ints =
  wb2(wb2(w_oid_ct(wb2(s, 48, 15 + sd_len), 2), 160, 2 + sd_len), 48, sd_len);

fn w_full_sd_v1(s:ints, sd_ver:int, dlast:int) -> ints =
  w_si_v1_ok(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(s, 75), 2, 1, sd_ver), 49, 13), dlast)), 49, 42), dlast);

fn w_full_sd_v3(s:ints, dlast:int) -> ints =
  w_si_v3_ok(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(s, 80), 2, 1, 3), 49, 13), dlast)), 49, 47), dlast);

fn w_full_sd_attr(s:ints, alast:int) -> ints =
  w_si_v1_attr(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(s, 90), 2, 1, 1), 49, 13), 1)), 49, 57), alast);

fn w_full_data(s:ints) -> ints =
  wb4(wb2(w_oid_ct(wb2(s, 48, 17), 1), 160, 4), 4, 2, 65, 66);

fn w_full_env(s:ints, ver:int) -> ints =
  wb3(wb2(wb2(w_oid_ct(wb2(s, 48, 18), 3), 160, 5), 48, 3), 2, 1, ver);

// ---------------------------------------------------------------------------
// 42 Checks (1..10 valid, 11..42 security/framing rejects)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_v1(reset_buf(s), 1, 1)), 1); // SHA-256 v1
fn t02(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_v1(reset_buf(s), 1, 2)), 2); // SHA-384 v1
fn t03(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_v1(reset_buf(s), 1, 3)), 3); // SHA-512 v1
fn t04(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_v3(reset_buf(s), 1)), 4);    // SHA-256 v3 SKI
fn t05(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_v3(reset_buf(s), 2)), 5);    // SHA-384 v3 SKI
fn t06(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_attr(reset_buf(s), 3)), 6);  // signedAttr contentType
fn t07(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_attr(reset_buf(s), 4)), 7);  // signedAttr messageDigest
fn t08(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_attr(reset_buf(s), 5)), 8);  // signedAttr signingTime
fn t09(s:ints) -> ints = rec_zero(verify_cms(w_full_data(reset_buf(s))), 9);        // id-data
fn t10(s:ints) -> ints = rec_zero(verify_cms(w_full_env(reset_buf(s), 0)), 10);     // id-envelopedData v0

// 11..15 DER canonical & framing rejects
fn t11(s:ints) -> ints = rec_err(verify_cms(wb2(reset_buf(s), 48, 128)), 11, 1);                  // indefinite 0x80
fn t12(s:ints) -> ints = rec_err(verify_cms(wb3(reset_buf(s), 48, 129, 5)), 12, 2);               // non-minimal 0x81 05
fn t13(s:ints) -> ints = rec_err(verify_cms(wb4(reset_buf(s), 48, 130, 0, 200)), 13, 2);          // non-minimal 0x82 00 C8
fn t14(s:ints) -> ints = rec_err(verify_cms(wb2(reset_buf(s), 48, 50)), 14, 3);                   // truncated
fn t15(s:ints) -> ints = rec_err(verify_cms(wb(w_full_data(reset_buf(s)), 0)), 15, 4);            // trailing byte

// 16..18 contentType allowlist rejects
fn t16(s:ints) -> ints = rec_err(verify_cms(wb4(wb2(w_oid_ct(wb2(reset_buf(s), 48, 17), 4), 160, 4), 4, 2, 65, 66)), 16, 5);
fn t17(s:ints) -> ints = rec_err(verify_cms(wb4(wb2(w_oid_ct(wb2(reset_buf(s), 48, 17), 9), 160, 4), 4, 2, 65, 66)), 17, 5);
fn t18(s:ints) -> ints = rec_err(verify_cms(wb4(wb3(wb2(reset_buf(s), 48, 7), 2, 1, 1), 160, 2, 4, 0)), 18, 5);

// 19..21 SignedData/EnvelopedData version rejects
fn t19(s:ints) -> ints = rec_err(verify_cms(w_full_sd_v1(reset_buf(s), 0, 1)), 19, 6);
fn t20(s:ints) -> ints = rec_err(verify_cms(w_full_sd_v1(reset_buf(s), 2, 1)), 20, 6);
fn t21(s:ints) -> ints = rec_err(verify_cms(w_full_env(reset_buf(s), 1)), 21, 6);

// 22..25 weak / unknown digestAlgorithm rejects
fn t22(s:ints) -> ints = rec_err(verify_cms(w_si_v1_ok(wb2(w_ec_ok(w_alg_md5(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 74), 2, 1, 1), 49, 12))), 49, 42), 1)), 22, 7);
fn t23(s:ints) -> ints = rec_err(verify_cms(w_si_v1_ok(wb2(w_ec_ok(w_alg_sha1(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 71), 2, 1, 1), 49, 9))), 49, 42), 1)), 23, 7);
fn t24(s:ints) -> ints = rec_err(verify_cms(w_full_sd_v1(reset_buf(s), 1, 4)), 24, 7);
fn t25(s:ints) -> ints = rec_err(verify_cms(w_si_v1_ok(wb2(w_ec_ok(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 62), 2, 1, 1), 49, 0)), 49, 42), 1)), 25, 7);

// 26..29 SignerInfo version / empty / sid rejects
fn t26(s:ints) -> ints = rec_err(verify_cms(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 33), 2, 1, 1), 49, 13), 1)), 49, 0)), 26, 8);
fn t27(s:ints) -> ints = rec_err(verify_cms(w_sig4(w_alg_ok(w_alg_ok(w_sid_v1(wb3(wb2(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 75), 2, 1, 1), 49, 13), 1)), 49, 42), 48, 40), 2, 1, 2)), 1), 1))), 27, 8);
fn t28(s:ints) -> ints = rec_err(verify_cms(w_sig4(w_alg_ok(w_alg_ok(wb2(wb3(wb2(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 72), 2, 1, 1), 49, 13), 1)), 49, 39), 48, 37), 2, 1, 1), 48, 0), 1), 1))), 28, 9);
fn t29(s:ints) -> ints = rec_err(verify_cms(w_sig4(w_alg_ok(w_alg_ok(wb4(wb2(wb3(wb2(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 76), 2, 1, 3), 49, 13), 1)), 49, 43), 48, 41), 2, 1, 3), 128, 4), 1, 2, 3, 4), 1), 1))), 29, 9);

// 30..32 unknown signedAttr fail-closed & SignerInfo weak digest
fn t30(s:ints) -> ints = rec_err(verify_cms(w_full_sd_attr(reset_buf(s), 99)), 30, 10);
fn t31(s:ints) -> ints = rec_err(verify_cms(w_full_sd_attr(reset_buf(s), 1)), 31, 10);
fn t32(s:ints) -> ints = rec_err(verify_cms(w_sig4(w_alg_ok(w_alg_md5(w_sid_v1(wb3(wb2(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 74), 2, 1, 1), 49, 13), 1)), 49, 41), 48, 39), 2, 1, 1))), 1))), 32, 7);

// 33..34 empty signature octet string & bad signature tag
fn t33(s:ints) -> ints = rec_err(verify_cms(w_sig0(w_alg_ok(w_alg_ok(w_sid_v1(wb3(wb2(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 71), 2, 1, 1), 49, 13), 1)), 49, 38), 48, 36), 2, 1, 1)), 1), 1))), 33, 11);
fn t34(s:ints) -> ints = rec_err(verify_cms(wb2(w_alg_ok(w_alg_ok(w_sid_v1(wb3(wb2(wb2(w_ec_ok(w_alg_ok(wb2(wb3(w_ci_sd_hdr(reset_buf(s), 71), 2, 1, 1), 49, 13), 1)), 49, 38), 48, 36), 2, 1, 1)), 1), 1), 2, 0)), 34, 11);

// 35..36 valid EnvelopedData v2 & valid SignerInfo v3 SHA-512
fn t35(s:ints) -> ints = rec_zero(verify_cms(w_full_env(reset_buf(s), 2)), 35);
fn t36(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_v3(reset_buf(s), 3)), 36);

// 37..39 nesting depth guard (9 nested SEQUENCEs => err 12) & 2 more malformed checks
fn w_nest9(s:ints) -> ints =
  wb4(wb4(wb4(wb4(wb2(reset_buf(s), 48, 16), 48, 14, 48, 12), 48, 10, 48, 8), 48, 6, 48, 4), 48, 2, 48, 0);
fn t37(s:ints) -> ints = rec_err(verify_cms(w_nest9(s)), 37, 12);
fn t38(s:ints) -> ints = rec_err(verify_cms(wb(reset_buf(s), 48)), 38, 3);
fn t39(s:ints) -> ints = rec_err(verify_cms(wb2(wb2(reset_buf(s), 49, 0), 0, 0)), 39, 3);

// 40..42 additional valid/reject boundary checks
fn t40(s:ints) -> ints = rec_err(verify_cms(wb3(reset_buf(s), 48, 131, 1)), 40, 2); // 3-byte len rejected
fn t41(s:ints) -> ints = rec_err(verify_cms(wb4(wb2(wb2(w_oid_ct(wb2(reset_buf(s), 48, 17), 1), 160, 4), 4, 2), 65, 66, 99, 99)), 41, 4); // outer trailing
fn t42(s:ints) -> ints = rec_zero(verify_cms(w_full_sd_v1(reset_buf(s), 3, 1)), 42); // SignedData v3 + SignerInfo v1

fn run_p1(s:ints) -> ints = t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))));
fn run_p2(s:ints) -> ints = t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s))))))))))))));
fn run_p3a(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(s)))))));
fn run_p3b(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(s)))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1129141063);

fn main(s:ints) -> ints =
  finalize(run_p3b(run_p3a(run_p2(run_p1(zero_range(s, 7936, 50))))));
