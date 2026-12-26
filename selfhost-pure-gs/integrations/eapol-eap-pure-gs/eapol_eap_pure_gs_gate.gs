// eapol_eap_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc IEEE 802.1X-2020 EAPOL & RFC 3748 EAP guard gate:
//   1. IEEE 802.1X-2020 EAPOL framing: ver in {1,2,3}, type allowlist {0..4},
//      exact body_len matching remaining buffer, empty Start/Logoff, Key/ASF-Alert bounds
//   2. RFC 3748 EAP packet framing: code in {1..4}, exact len==4 for Success/Failure,
//      len>=5 for Request/Response, strict rejection of EAP-MD5 (type=4) & EAP-Nak (type=3),
//      Identity/Notification/EAP-TLS/TTLS/PEAP/PWD bounds and flag guards
// Strict linear `s:ints`: no recursion, no linear binding reuse, no bit-31 signed shifts.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..511]      : packet byte buffer (1 byte per cell, 0..255)
//   s[1024..1039]  : working registers (1024=err)
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    eapol_ok, eap_ok, method_ok, magic)
//                    magic = 1161908292 (0x45415044 "EAPD")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 256), 1024, 16);

fn be16(s:ints, off:int) -> int = ((r(s, off) & 255) * 256) + (r(s, off + 1) & 255);
fn be24(s:ints, off:int) -> int =
  ((r(s, off) & 255) * 65536) + ((r(s, off + 1) & 255) * 256) + (r(s, off + 2) & 255);

fn w16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, (val >> 8) & 255), off + 1, val & 255);

fn w24(s:ints, off:int, val:int) -> ints =
  w(w(w(s, off, (val >> 16) & 255), off + 1, (val >> 8) & 255), off + 2, val & 255);

fn chk(s:ints, idx:int, reg:int, expected:int) -> ints =
  w(s, 7943 + idx, r(s, reg) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// 1. RFC 3748 EAP Validator (status in s[1024], 0 = OK)
// ---------------------------------------------------------------------------
fn validate_eap_tls(s:ints, off:int, elen:int) -> ints =
  elen < 6 ? w(s, 1024, 18) :
  let flags = r(s, off + 5) in
  (flags & 31) != 0 ? w(s, 1024, 19) :
  let lbit = (flags >> 7) & 1 in
  lbit == 0 ? w(s, 1024, 0) :
  elen < 10 ? w(s, 1024, 20) :
  r(s, off + 6) != 0 ? w(s, 1024, 21) :
  let tlen = be24(s, off + 7) in
  (tlen < 1 || tlen > 65536) ? w(s, 1024, 21) :
  w(s, 1024, 0);

fn validate_eap_pwd(s:ints, off:int, elen:int) -> ints =
  elen < 6 ? w(s, 1024, 22) :
  let exch = r(s, off + 5) & 63 in
  (exch < 1 || exch > 4) ? w(s, 1024, 22) :
  w(s, 1024, 0);

fn validate_eap_req_resp(s:ints, off:int, elen:int) -> ints =
  elen < 5 ? w(s, 1024, 14) :
  let etype = r(s, off + 4) in
  etype == 4 ? w(s, 1024, 15) :
  etype == 3 ? w(s, 1024, 16) :
  etype == 1 ? (elen > 258 ? w(s, 1024, 18) : w(s, 1024, 0)) :
  etype == 2 ? w(s, 1024, 0) :
  (etype == 13 || etype == 21 || etype == 25) ? validate_eap_tls(s, off, elen) :
  etype == 52 ? validate_eap_pwd(s, off, elen) :
  w(s, 1024, 17);

fn validate_eap(s:ints, off:int, avail:int) -> ints =
  avail < 4 ? w(s, 1024, 11) :
  let code = r(s, off) in
  (code < 1 || code > 4) ? w(s, 1024, 12) :
  let elen = be16(s, off + 2) in
  elen != avail ? w(s, 1024, 13) :
  (code == 3 || code == 4) ? (elen != 4 ? w(s, 1024, 14) : w(s, 1024, 0)) :
  validate_eap_req_resp(s, off, elen);

// ---------------------------------------------------------------------------
// 2. IEEE 802.1X-2020 EAPOL Validator (status in s[1024], 0 = OK)
// ---------------------------------------------------------------------------
fn eapol_key_desc_ok(d:int) -> int = (d == 1 || d == 2 || d == 254) ? 1 : 0;

fn validate_eapol(s:ints, buf_len:int) -> ints =
  buf_len < 4 ? w(s, 1024, 1) :
  let ver = r(s, 0) in
  (ver < 1 || ver > 3) ? w(s, 1024, 2) :
  let ptype = r(s, 1) in
  ptype > 4 ? w(s, 1024, 3) :
  let blen = be16(s, 2) in
  blen > 1500 ? w(s, 1024, 5) :
  buf_len != 4 + blen ? w(s, 1024, 4) :
  ptype == 0 ? validate_eap(s, 4, blen) :
  (ptype == 1 || ptype == 2) ? (blen != 0 ? w(s, 1024, 6) : w(s, 1024, 0)) :
  ptype == 3 ? ((blen < 1 || eapol_key_desc_ok(r(s, 4)) == 0) ? w(s, 1024, 7) : w(s, 1024, 0)) :
  blen < 4 ? w(s, 1024, 8) :
  w(s, 1024, 0);

// ---------------------------------------------------------------------------
// 3. Packet builders
// ---------------------------------------------------------------------------
fn mk_eapol(s:ints, ver:int, ptype:int, blen:int) -> ints =
  w16(w(w(reset_io(s), 0, ver), 1, ptype), 2, blen);

fn mk_eap(s:ints, off:int, code:int, eid:int, elen:int) -> ints =
  w16(w(w(s, off, code), off + 1, eid), off + 2, elen);

fn mk_eap_standalone(s:ints, code:int, elen:int, etype:int) -> ints =
  w(mk_eap(reset_io(s), 0, code, 7, elen), 4, etype);

// ---------------------------------------------------------------------------
// 4. Test suites (42 checks -> s[7944..7985])
// ---------------------------------------------------------------------------
// Group A1: EAPOL Header checks (checks 1..6)
fn run_c1_c6(s:ints) -> ints =
  let c1 = chk(validate_eapol(mk_eapol(s, 1, 1, 0), 4), 1, 1024, 0) in
  let c2 = chk(validate_eapol(mk_eapol(c1, 2, 1, 0), 4), 2, 1024, 0) in
  let c3 = chk(validate_eapol(mk_eapol(c2, 3, 1, 0), 4), 3, 1024, 0) in
  let c4 = chk(validate_eapol(mk_eapol(c3, 2, 2, 0), 4), 4, 1024, 0) in
  let v1 = validate_eapol(mk_eapol(c4, 0, 1, 0), 4) in
  let ve1 = r(v1, 1024) in
  let v2 = validate_eapol(mk_eapol(v1, 4, 1, 0), 4) in
  let ve2 = r(v2, 1024) in
  let v3 = validate_eapol(mk_eapol(v2, 255, 1, 0), 4) in
  let ve3 = r(v3, 1024) in
  let c5 = w(v3, 7948, (ve1 == 2 && ve2 == 2 && ve3 == 2) ? 1 : 0) in
  chk(validate_eapol(mk_eapol(c5, 2, 1, 0), 3), 6, 1024, 1);

// Group A2: EAPOL Type & body_len checks (checks 7..12)
fn run_c7_c12(s:ints) -> ints =
  let t1 = validate_eapol(mk_eapol(s, 2, 5, 0), 4) in
  let te1 = r(t1, 1024) in
  let t2 = validate_eapol(mk_eapol(t1, 2, 255, 0), 4) in
  let te2 = r(t2, 1024) in
  let c7 = w(t2, 7950, (te1 == 3 && te2 == 3) ? 1 : 0) in
  let b1 = validate_eapol(mk_eapol(c7, 2, 1, 4), 6) in
  let be1 = r(b1, 1024) in
  let b2 = validate_eapol(mk_eapol(b1, 2, 1, 0), 5) in
  let be2 = r(b2, 1024) in
  let c8 = w(b2, 7951, (be1 == 4 && be2 == 4) ? 1 : 0) in
  let c9 = chk(validate_eapol(mk_eapol(c8, 2, 1, 1501), 1505), 9, 1024, 5) in
  let sl1 = validate_eapol(mk_eapol(c9, 2, 1, 1), 5) in
  let se1 = r(sl1, 1024) in
  let sl2 = validate_eapol(mk_eapol(sl1, 2, 2, 2), 6) in
  let se2 = r(sl2, 1024) in
  let c10 = w(sl2, 7953, (se1 == 6 && se2 == 6) ? 1 : 0) in
  let k1 = validate_eapol(w(mk_eapol(c10, 2, 3, 1), 4, 2), 5) in
  let ke1 = r(k1, 1024) in
  let k2 = validate_eapol(mk_eapol(k1, 2, 3, 0), 4) in
  let ke2 = r(k2, 1024) in
  let k3 = validate_eapol(w(mk_eapol(k2, 2, 3, 1), 4, 99), 5) in
  let ke3 = r(k3, 1024) in
  let c11 = w(k3, 7954, (ke1 == 0 && ke2 == 7 && ke3 == 7) ? 1 : 0) in
  let a1 = validate_eapol(mk_eapol(c11, 2, 4, 4), 8) in
  let ae1 = r(a1, 1024) in
  let a2 = validate_eapol(mk_eapol(a1, 2, 4, 3), 7) in
  let ae2 = r(a2, 1024) in
  w(a2, 7955, (ae1 == 0 && ae2 == 8) ? 1 : 0);

fn run_c1_c12(s:ints) -> ints = run_c7_c12(run_c1_c6(s));

// Group B: EAP Framing & Codes (checks 13..22)
fn run_c13_c22(s:ints) -> ints =
  let c13 = chk(validate_eap(mk_eap(reset_io(s), 0, 3, 1, 4), 0, 4), 13, 1024, 0) in
  let c14 = chk(validate_eap(mk_eap(reset_io(c13), 0, 4, 1, 4), 0, 4), 14, 1024, 0) in
  let c15 = chk(validate_eap(mk_eap(reset_io(c14), 0, 3, 1, 5), 0, 5), 15, 1024, 14) in
  let c16 = chk(validate_eap(mk_eap(reset_io(c15), 0, 4, 1, 6), 0, 6), 16, 1024, 14) in
  let c17 = chk(validate_eap(reset_io(c16), 0, 3), 17, 1024, 11) in
  let d1 = validate_eap(mk_eap(reset_io(c17), 0, 0, 1, 4), 0, 4) in
  let de1 = r(d1, 1024) in
  let d2 = validate_eap(mk_eap(reset_io(d1), 0, 5, 1, 4), 0, 4) in
  let de2 = r(d2, 1024) in
  let d3 = validate_eap(mk_eap(reset_io(d2), 0, 255, 1, 4), 0, 4) in
  let de3 = r(d3, 1024) in
  let c18 = w(d3, 7961, (de1 == 12 && de2 == 12 && de3 == 12) ? 1 : 0) in
  let c19 = chk(validate_eap(mk_eap(reset_io(c18), 0, 1, 1, 10), 0, 8), 19, 1024, 13) in
  let c20 = chk(validate_eap(mk_eap(reset_io(c19), 0, 1, 1, 4), 0, 4), 20, 1024, 14) in
  let c21 = chk(validate_eap(mk_eap_standalone(c20, 1, 5, 1), 0, 5), 21, 1024, 0) in
  chk(validate_eap(mk_eap_standalone(c21, 2, 10, 1), 0, 10), 22, 1024, 0);

// Group C: EAP Strict Type Allowlist & Downgrade Guards (checks 23..30)
fn run_c23_c30(s:ints) -> ints =
  let c23 = chk(validate_eap(mk_eap_standalone(s, 1, 8, 2), 0, 8), 23, 1024, 0) in
  let c24 = chk(validate_eap(mk_eap_standalone(c23, 1, 21, 4), 0, 21), 24, 1024, 15) in
  let c25 = chk(validate_eap(mk_eap_standalone(c24, 2, 21, 4), 0, 21), 25, 1024, 15) in
  let c26 = chk(validate_eap(mk_eap_standalone(c25, 2, 6, 3), 0, 6), 26, 1024, 16) in
  let u1 = validate_eap(mk_eap_standalone(c26, 1, 6, 0), 0, 6) in
  let ue1 = r(u1, 1024) in
  let u2 = validate_eap(mk_eap_standalone(u1, 1, 6, 6), 0, 6) in
  let ue2 = r(u2, 1024) in
  let u3 = validate_eap(mk_eap_standalone(u2, 1, 6, 99), 0, 6) in
  let ue3 = r(u3, 1024) in
  let c27 = w(u3, 7970, (ue1 == 17 && ue2 == 17 && ue3 == 17) ? 1 : 0) in
  let c28 = chk(validate_eap(mk_eap_standalone(c27, 2, 259, 1), 0, 259), 28, 1024, 18) in
  let p29 = w(mk_eap(mk_eapol(c28, 2, 0, 10), 4, 2, 1, 10), 8, 1) in
  let c29 = chk(validate_eapol(p29, 14), 29, 1024, 0) in
  let p30 = w(mk_eap(mk_eapol(c29, 2, 0, 6), 4, 1, 1, 6), 8, 4) in
  chk(validate_eapol(p30, 10), 30, 1024, 15);

// Group D: EAP-TLS / TTLS / PEAP / PWD Bounds (checks 31..42)
fn run_c31_c42(s:ints) -> ints =
  let c31 = chk(validate_eap(w(mk_eap_standalone(s, 1, 6, 13), 5, 32), 0, 6), 31, 1024, 0) in
  let s32 = w24(w(mk_eap_standalone(c31, 2, 12, 13), 5, 128), 7, 256) in
  let c32 = chk(validate_eap(s32, 0, 12), 32, 1024, 0) in
  let c33 = chk(validate_eap(w(mk_eap_standalone(c32, 1, 6, 21), 5, 32), 0, 6), 33, 1024, 0) in
  let c34 = chk(validate_eap(w(mk_eap_standalone(c33, 1, 6, 25), 5, 32), 0, 6), 34, 1024, 0) in
  let c35 = chk(validate_eap(mk_eap_standalone(c34, 1, 5, 13), 0, 5), 35, 1024, 18) in
  let f1 = validate_eap(w(mk_eap_standalone(c35, 1, 6, 13), 5, 1), 0, 6) in
  let fe1 = r(f1, 1024) in
  let f2 = validate_eap(w(mk_eap_standalone(f1, 1, 6, 13), 5, 16), 0, 6) in
  let fe2 = r(f2, 1024) in
  let c36 = w(f2, 7979, (fe1 == 19 && fe2 == 19) ? 1 : 0) in
  let c37 = chk(validate_eap(w(mk_eap_standalone(c36, 1, 9, 13), 5, 128), 0, 9), 37, 1024, 20) in
  let t1 = validate_eap(w(mk_eap_standalone(c37, 1, 10, 13), 5, 128), 0, 10) in
  let te1 = r(t1, 1024) in
  let t2 = validate_eap(w24(w(mk_eap_standalone(t1, 1, 10, 13), 5, 128), 7, 65537), 0, 10) in
  let te2 = r(t2, 1024) in
  let c38 = w(t2, 7981, (te1 == 21 && te2 == 21) ? 1 : 0) in
  let c39 = chk(validate_eap(w(mk_eap_standalone(c38, 1, 6, 52), 5, 1), 0, 6), 39, 1024, 0) in
  let p1 = validate_eap(w(mk_eap_standalone(c39, 2, 10, 52), 5, 2), 0, 10) in
  let pe1 = r(p1, 1024) in
  let p2 = validate_eap(w(mk_eap_standalone(p1, 2, 10, 52), 5, 3), 0, 10) in
  let pe2 = r(p2, 1024) in
  let c40 = w(p2, 7983, (pe1 == 0 && pe2 == 0) ? 1 : 0) in
  let q1 = validate_eap(mk_eap_standalone(c40, 1, 5, 52), 0, 5) in
  let qe1 = r(q1, 1024) in
  let q2 = validate_eap(w(mk_eap_standalone(q1, 1, 6, 52), 5, 0), 0, 6) in
  let qe2 = r(q2, 1024) in
  let q3 = validate_eap(w(mk_eap_standalone(q2, 1, 6, 52), 5, 5), 0, 6) in
  let qe3 = r(q3, 1024) in
  let c41 = w(q3, 7984, (qe1 == 22 && qe2 == 22 && qe3 == 22) ? 1 : 0) in
  let w42a = w24(w(w(mk_eap(mk_eapol(c41, 3, 0, 10), 4, 1, 2, 10), 8, 13), 9, 128), 11, 512) in
  let r42a = validate_eapol(w42a, 14) in
  let re1 = r(r42a, 1024) in
  let r42b = validate_eapol(r42a, 13) in
  let re2 = r(r42b, 1024) in
  w(r42b, 7985, (re1 == 0 && re2 == 4) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1161908292);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c31_c42(run_c23_c30(run_c13_c22(run_c1_c12(zero_range(s, 7936, 50))))), 0));
