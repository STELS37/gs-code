// knot_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Knot DNS knot.conf(5) configuration validator.
// Flat iterate, strict linear s:ints, zero libc, zero heap.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_bad_ctrl(c: int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

// Hash helper (FNV-1a 30-bit positive to avoid bit-31 signed shifts)
fn fnv_step(h: int, c: int) -> int = ((h ^ c) * 16777619) & 1073741823;

// Reset line state
fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 0, 0) in
  let s2 = wr(s1, 1, 0) in
  let s3 = wr(s2, 2, 0) in
  let s4 = wr(s3, 3, 0) in
  let s5 = wr(s4, 9, 0) in
  let s6 = wr(s5, 10, 0) in
  let s7 = wr(s6, 11, 0) in
  let s8 = wr(s7, 12, 1) in
  let s9 = wr(s8, 14, 0) in
  let s10 = wr(s9, 15, 216613626) in
  wr(s10, 16, 216613626);

// Clear per-buffer bytes is unnecessary because we hash key & val directly
// Wait: we compute FNV-1a hashes incrementally!
//   s[15] = key hash (init 216613626)
//   s[16] = val hash (init 216613626)
//   s[17] = val hash trimmed? We keep exact non-ws trailing hash: update s[16] using s[18] pending hash!
// Even simpler: compute hash in one pass over buffer s[100..] using helper? No nested iterate.
// So we store trimmed value hash on every non-whitespace byte:
//   When reading value: s[16] = running hash including spaces, s[18] = hash at last non-ws byte!
//   On ws: update s[16] only. On non-ws: update s[16] AND copy to s[18], and set s[14] = new_vlen.

fn sec_id_of(kh: int, kl: int) -> int =
  // server (len 6)
  (kl == 6 && kh == 919449141) ? 1 :
  // log (len 3)
  (kl == 3 && kh == 99985051) ? 2 :
  // remote (len 6)
  (kl == 6 && kh == 220146587) ? 3 :
  // acl (len 3)
  (kl == 3 && kh == 124468098) ? 4 :
  // key (len 3)
  (kl == 3 && kh == 113672053) ? 5 :
  // policy (len 6)
  (kl == 6 && kh == 54710191) ? 6 :
  // zone (len 4)
  (kl == 4 && kh == 506669570) ? 7 :
  // template (len 8)
  (kl == 8 && kh == 1043726925) ? 8 :
  // submission (len 10)
  (kl == 10 && kh == 999352431) ? 9 :
  // database (len 8)
  (kl == 8 && kh == 900137124) ? 10 :
  // control (len 7)
  (kl == 7 && kh == 495140452) ? 11 :
  // mod-rrl (len 7)
  (kl == 7 && kh == 801862598) ? 12 :
  // mod-stats (len 9)
  (kl == 9 && kh == 97610992) ? 13 : 0;

// Placeholder hashes: we will use exact deterministic character-by-character matching
// via small pure functions on s[100..120]! Zero hash collision risk, super readable.

fn eq2(s: ints, b: int, c0: int, c1: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1) ? 1 : 0;
fn eq3(s: ints, b: int, c0: int, c1: int, c2: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1 && rd(s, b+2) == c2) ? 1 : 0;
fn eq4(s: ints, b: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1 && rd(s, b+2) == c2 && rd(s, b+3) == c3) ? 1 : 0;
fn eq5(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && rd(s, b+4) == c4) ? 1 : 0;
fn eq6(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
  (eq5(s, b, c0, c1, c2, c3, c4) == 1 && rd(s, b+5) == c5) ? 1 : 0;
fn eq7(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && rd(s, b+6) == c6) ? 1 : 0;
fn eq8(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
  (eq7(s, b, c0, c1, c2, c3, c4, c5, c6) == 1 && rd(s, b+7) == c7) ? 1 : 0;
fn eq9(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int) -> int =
  (eq8(s, b, c0, c1, c2, c3, c4, c5, c6, c7) == 1 && rd(s, b+8) == c8) ? 1 : 0;
fn eq10(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int, c9: int) -> int =
  (eq9(s, b, c0, c1, c2, c3, c4, c5, c6, c7, c8) == 1 && rd(s, b+9) == c9) ? 1 : 0;

// Section classifier on s[100..], length kl
fn match_sec(s: ints, kl: int) -> int =
  (kl == 6 && eq6(s, 100, 115, 101, 114, 118, 101, 114) == 1) ? 1 : // server
  (kl == 3 && eq3(s, 100, 108, 111, 103) == 1) ? 2 : // log
  (kl == 6 && eq6(s, 100, 114, 101, 109, 111, 116, 101) == 1) ? 3 : // remote
  (kl == 3 && eq3(s, 100, 97, 99, 108) == 1) ? 4 : // acl
  (kl == 3 && eq3(s, 100, 107, 101, 121) == 1) ? 5 : // key
  (kl == 6 && eq6(s, 100, 112, 111, 108, 105, 99, 121) == 1) ? 6 : // policy
  (kl == 4 && eq4(s, 100, 122, 111, 110, 101) == 1) ? 7 : // zone
  (kl == 8 && eq8(s, 100, 116, 101, 109, 112, 108, 97, 116, 101) == 1) ? 8 : // template
  (kl == 10 && eq10(s, 100, 115, 117, 98, 109, 105, 115, 115, 105, 111, 110) == 1) ? 9 : // submission
  (kl == 8 && eq8(s, 100, 100, 97, 116, 97, 98, 97, 115, 101) == 1) ? 10 : // database
  (kl == 7 && eq7(s, 100, 99, 111, 110, 116, 114, 111, 108) == 1) ? 11 : // control
  (kl == 7 && eq7(s, 100, 109, 111, 100, 45, 114, 114, 108) == 1) ? 12 : // mod-rrl
  (kl == 9 && eq9(s, 100, 109, 111, 100, 45, 115, 116, 97, 116, 115) == 1) ? 13 : 0; // mod-stats

fn sec_singleton_bit(sid: int) -> int =
  (sid == 1) ? 1 : (sid == 2) ? 2 : (sid == 10) ? 4 : (sid == 11) ? 8 : 0;

// Key classifier on s[100..], length kl
fn match_key(s: ints, kl: int) -> int =
  (kl == 2 && eq2(s, 100, 105, 100) == 1) ? 1 : // id
  (kl == 6 && eq6(s, 100, 108, 105, 115, 116, 101, 110) == 1) ? 2 : // listen
  (kl == 6 && eq6(s, 100, 114, 117, 110, 100, 105, 114) == 1) ? 3 : // rundir
  (kl == 4 && eq4(s, 100, 117, 115, 101, 114) == 1) ? 4 : // user
  (kl == 8 && eq8(s, 100, 105, 100, 101, 110, 116, 105, 116, 121) == 1) ? 5 : // identity
  (kl == 7 && eq7(s, 100, 118, 101, 114, 115, 105, 111, 110) == 1) ? 6 : // version
  (kl == 15 && eq10(s, 100, 109, 97, 120, 45, 117, 100, 112, 45, 112, 97) == 1 && eq5(s, 110, 121, 108, 111, 97, 100) == 1) ? 7 : // max-udp-payload
  (kl == 4 && eq4(s, 100, 110, 115, 105, 100) == 1) ? 8 : // nsid
  (kl == 6 && eq6(s, 100, 116, 97, 114, 103, 101, 116) == 1) ? 9 : // target
  (kl == 7 && eq7(s, 100, 97, 100, 100, 114, 101, 115, 115) == 1) ? 10 : // address
  (kl == 6 && eq6(s, 100, 97, 99, 116, 105, 111, 110) == 1) ? 11 : // action
  (kl == 9 && eq9(s, 100, 97, 108, 103, 111, 114, 105, 116, 104, 109) == 1) ? 12 : // algorithm
  (kl == 6 && eq6(s, 100, 115, 101, 99, 114, 101, 116) == 1) ? 13 : // secret
  (kl == 7 && eq7(s, 100, 115, 116, 111, 114, 97, 103, 101) == 1) ? 14 : // storage
  (kl == 4 && eq4(s, 100, 102, 105, 108, 101) == 1) ? 15 : // file
  (kl == 6 && eq6(s, 100, 100, 111, 109, 97, 105, 110) == 1) ? 16 : // domain
  (kl == 8 && eq8(s, 100, 116, 101, 109, 112, 108, 97, 116, 101) == 1) ? 17 : // template
  (kl == 15 && eq10(s, 100, 115, 101, 109, 97, 110, 116, 105, 99, 45, 99) == 1 && eq5(s, 110, 104, 101, 99, 107, 115) == 1) ? 18 : // semantic-checks
  (kl == 14 && eq10(s, 100, 100, 110, 115, 115, 101, 99, 45, 115, 105, 103) == 1 && eq4(s, 110, 110, 105, 110, 103) == 1) ? 19 : // dnssec-signing
  (kl == 13 && eq10(s, 100, 100, 110, 115, 115, 101, 99, 45, 112, 111, 108) == 1 && eq3(s, 110, 105, 99, 121) == 1) ? 20 : // dnssec-policy
  (kl == 10 && eq10(s, 100, 114, 97, 116, 101, 45, 108, 105, 109, 105, 116) == 1) ? 21 : // rate-limit
  (kl == 4 && eq4(s, 100, 112, 111, 114, 116) == 1) ? 22 : // port
  (kl == 6 && eq6(s, 100, 109, 97, 115, 116, 101, 114) == 1) ? 23 : // master
  (kl == 6 && eq6(s, 100, 110, 111, 116, 105, 102, 121) == 1) ? 24 : // notify
  (kl == 3 && eq3(s, 100, 97, 99, 108) == 1) ? 25 : // acl
  (kl == 6 && eq6(s, 100, 109, 111, 100, 117, 108, 101) == 1) ? 26 : 0; // module

// Scalar duplicate bit (0 = repeatable key)
fn key_dup_bit(kid: int) -> int =
  (kid == 3) ? 1 : (kid == 4) ? 2 : (kid == 5) ? 4 : (kid == 6) ? 8 :
  (kid == 7) ? 16 : (kid == 8) ? 32 : (kid == 12) ? 64 : (kid == 13) ? 128 :
  (kid == 14) ? 256 : (kid == 15) ? 512 : (kid == 16) ? 1024 : (kid == 17) ? 2048 :
  (kid == 18) ? 4096 : (kid == 19) ? 8192 : (kid == 20) ? 16384 : (kid == 21) ? 32768 :
  (kid == 22) ? 65536 : 0;

// Value enum validators on s[200..], length vl
fn is_on_off(s: ints, vl: int) -> int =
  ((vl == 2 && eq2(s, 200, 111, 110) == 1) || (vl == 3 && eq3(s, 200, 111, 102, 102) == 1)) ? 1 : 0;

fn is_semantic(s: ints, vl: int) -> int =
  (is_on_off(s, vl) == 1 || (vl == 4 && eq4(s, 200, 115, 111, 102, 116) == 1)) ? 1 : 0;

fn is_action(s: ints, vl: int) -> int =
  ((vl == 6 && eq6(s, 200, 110, 111, 116, 105, 102, 121) == 1) ||
   (vl == 8 && eq8(s, 200, 116, 114, 97, 110, 115, 102, 101, 114) == 1) ||
   (vl == 6 && eq6(s, 200, 117, 112, 100, 97, 116, 101) == 1)) ? 1 : 0;

fn is_algo(s: ints, vl: int) -> int =
  ((vl == 11 && eq10(s, 200, 104, 109, 97, 99, 45, 115, 104, 97, 50, 53) == 1 && rd(s, 210) == 54) ||
   (vl == 11 && eq10(s, 200, 104, 109, 97, 99, 45, 115, 104, 97, 51, 56) == 1 && rd(s, 210) == 52) ||
   (vl == 11 && eq10(s, 200, 104, 109, 97, 99, 45, 115, 104, 97, 53, 49) == 1 && rd(s, 210) == 50) ||
   (vl == 8 && eq8(s, 200, 104, 109, 97, 99, 45, 109, 100, 53) == 1) ||
   (vl == 9 && eq9(s, 200, 104, 109, 97, 99, 45, 115, 104, 97, 49) == 1)) ? 1 : 0;

fn val_ok(s: ints, kid: int, vl: int, nv: int, nok: int) -> int =
  (vl <= 0) ? 0 :
  (kid == 7) ? ((nok == 1 && nv >= 512 && nv <= 4096) ? 1 : 0) :
  (kid == 11) ? is_action(s, vl) :
  (kid == 12) ? is_algo(s, vl) :
  (kid == 18) ? is_semantic(s, vl) :
  (kid == 19) ? is_on_off(s, vl) :
  (kid == 21) ? ((nok == 1 && nv >= 0 && nv <= 100000) ? 1 : 0) :
  (kid == 22) ? ((nok == 1 && nv >= 1 && nv <= 65535) ? 1 : 0) : 1;

// Finalize a directive line `key: value`
fn fin_kv(s: ints) -> ints =
  let cur_sec = rd(s, 5) in
  let kl = rd(s, 2) in
  let vl = rd(s, 14) in
  let nv = rd(s, 11) in
  let nok = rd(s, 12) in
  let kid = match_key(s, kl) in
  let bit = key_dup_bit(kid) in
  let kseen = rd(s, 7) in
  let bad = (cur_sec == 0 || kid == 0 || (bit != 0 && (kseen & bit) != 0) || val_ok(s, kid, vl, nv, nok) == 0) ? 1 : 0 in
  let err0 = rd(s, 4) in
  let s1 = wr(s, 4, (bad == 1) ? 1 : err0) in
  let s2 = wr(s1, 7, (bad == 0 && bit != 0) ? (kseen | bit) : kseen) in
  reset_line(s2);

// Finalize a section header `sec:`
fn fin_sec(s: ints) -> ints =
  let kl = rd(s, 2) in
  let sid = match_sec(s, kl) in
  let sbit = sec_singleton_bit(sid) in
  let sseen = rd(s, 6) in
  let bad = (sid == 0 || (sbit != 0 && (sseen & sbit) != 0)) ? 1 : 0 in
  let err0 = rd(s, 4) in
  let s1 = wr(s, 4, (bad == 1) ? 1 : err0) in
  let s2 = wr(s1, 5, (bad == 0) ? sid : 0) in
  let s3 = wr(s2, 6, (bad == 0 && sbit != 0) ? (sseen | sbit) : sseen) in
  let s4 = wr(s3, 7, 0) in
  reset_line(s4);

fn fin_eof(s: ints) -> ints =
  let st = rd(s, 0) in
  let saw_cr = rd(s, 8) in
  let err0 = rd(s, 4) in
  let s1 = (saw_cr == 1) ? wr(s, 4, 1) : s in
  (st == 0 || st == 4 || st == 5) ? s1 :
  (st == 1) ? wr(s1, 4, 1) :
  (st == 2) ? wr(s1, 4, 1) :
  (st == 3) ? fin_kv(s1) : wr(s1, 4, err0);

fn on_lf(s: ints) -> ints =
  let st = rd(s, 0) in
  let s1 = wr(s, 8, 0) in
  (st == 0 || st == 4 || st == 5) ? reset_line(s1) :
  (st == 1) ? wr(s1, 4, 1) :
  (st == 2) ? wr(s1, 4, 1) :
  fin_kv(s1);

fn step_st0(s: ints, b: int) -> ints =
  let ind = rd(s, 1) in
  let dash = rd(s, 9) in
  (b == 35) ? wr(s, 0, 4) :
  (is_ws(b) == 1) ? wr(s, 1, ind + 1) :
  (b == 45 && dash == 0 && ind > 0) ? wr(s, 9, 1) :
  (is_key_ch(b) == 1) ?
    let s1 = wr(s, 100, b) in
    let s2 = wr(s1, 2, 1) in
    wr(s2, 0, 1) :
  wr(s, 4, 1);

fn step_st1(s: ints, b: int) -> ints =
  let kl = rd(s, 2) in
  let ind = rd(s, 1) in
  let dash = rd(s, 9) in
  (b == 58) ?
    (ind == 0 && dash == 0) ?
      let s1 = fin_sec_keep(s) in s1 :
      wr(s, 0, 2) :
  (is_key_ch(b) == 1 && kl < 32) ?
    let s1 = wr(s, 100 + kl, b) in
    wr(s1, 2, kl + 1) :
  wr(s, 4, 1);

fn fin_sec_keep(s: ints) -> ints =
  let kl = rd(s, 2) in
  let sid = match_sec(s, kl) in
  let sbit = sec_singleton_bit(sid) in
  let sseen = rd(s, 6) in
  let bad = (sid == 0 || (sbit != 0 && (sseen & sbit) != 0)) ? 1 : 0 in
  let err0 = rd(s, 4) in
  let s1 = wr(s, 4, (bad == 1) ? 1 : err0) in
  let s2 = wr(s1, 5, (bad == 0) ? sid : rd(s1, 5)) in
  let s3 = wr(s2, 6, (bad == 0 && sbit != 0) ? (sseen | sbit) : sseen) in
  let s4 = wr(s3, 7, 0) in
  wr(s4, 0, 5);

fn step_st2(s: ints, b: int) -> ints =
  (b == 35) ? wr(s, 4, 1) :
  (is_ws(b) == 1) ? s :
  (b == 34) ?
    let s1 = wr(s, 10, 1) in
    let s2 = wr(s1, 12, 0) in
    wr(s2, 0, 3) :
  let s1 = wr(s, 200, b) in
  let s2 = wr(s1, 3, 1) in
  let s3 = wr(s2, 14, 1) in
  let s4 = wr(s3, 12, is_digit(b)) in
  let s5 = wr(s4, 11, (is_digit(b) == 1) ? (b - 48) : 0) in
  wr(s5, 0, 3);

fn step_st3(s: ints, b: int) -> ints =
  let vl = rd(s, 3) in
  let q = rd(s, 10) in
  let nv = rd(s, 11) in
  let nok = rd(s, 12) in
  (q == 0 && b == 35) ?
    let s1 = fin_kv(s) in
    wr(s1, 0, 4) :
  (b == 34 && q == 1) ? wr(s, 10, 0) :
  (vl >= 120) ? wr(s, 4, 1) :
  let s1 = wr(s, 200 + vl, b) in
  let s2 = wr(s1, 3, vl + 1) in
  let s3 = (is_ws(b) == 0) ? wr(s2, 14, vl + 1) : s2 in
  let d = is_digit(b) in
  let nok2 = (d == 1 && nok == 1 && nv < 20000000) ? 1 : 0 in
  let nv2 = (nok2 == 1) ? (nv * 10 + (b - 48)) : nv in
  let s4 = wr(s3, 12, (is_ws(b) == 1 && q == 0) ? nok : nok2) in
  wr(s4, 11, (is_ws(b) == 1 && q == 0) ? nv : nv2);

fn step_st5(s: ints, b: int) -> ints =
  (b == 35) ? wr(s, 0, 4) :
  (is_ws(b) == 1) ? s :
  wr(s, 4, 1);

fn step_byte(s: ints, i: int, p: int) -> ints =
  let b = rd(s, 500 + i) in
  let err0 = rd(s, 4) in
  let saw_cr = rd(s, 8) in
  (err0 != 0) ? s :
  (is_bad_ctrl(b) == 1) ? wr(s, 4, 1) :
  (saw_cr == 1 && b != 10) ? wr(s, 4, 1) :
  (b == 13) ? wr(s, 8, 1) :
  (b == 10) ? on_lf(s) :
  let st = rd(s, 0) in
  (st == 0) ? step_st0(s, b) :
  (st == 1) ? step_st1(s, b) :
  (st == 2) ? step_st2(s, b) :
  (st == 3) ? step_st3(s, b) :
  (st == 4) ? s :
  step_st5(s, b);

fn init_parse(s: ints) -> ints =
  let s1 = wr(s, 4, 0) in
  let s2 = wr(s1, 5, 0) in
  let s3 = wr(s2, 6, 0) in
  let s4 = wr(s3, 7, 0) in
  let s5 = wr(s4, 8, 0) in
  reset_line(s5);

// Record case result: returns s with s[400+idx] = 1 iff (err == 0) == expect_ok
fn eval_buf(s: ints, n: int, idx: int, expect_ok: int) -> ints =
  let s0 = init_parse(s) in
  let s1 = iterate(step_byte, n, s0, 0) in
  let s2 = fin_eof(s1) in
  let ok = (rd(s2, 4) == 0) ? 1 : 0 in
  wr(s2, 400 + idx, (ok == expect_ok) ? 1 : 0);

// Compact byte writer helpers for tests
fn wb(s: ints, o: int, c0: int) -> ints = wr(s, 500 + o, c0);
fn wb2(s: ints, o: int, a: int, b: int) -> ints = wr(wr(s, 500 + o, a), 501 + o, b);
fn wb4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints =
  wb2(wb2(s, o, a, b), o + 2, c, d);
fn wb8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
  wb4(wb4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Macro-like reusable snippets into s[500+o..]
// "server:\n" (8)
fn p_server(s: ints, o: int) -> ints = wb8(s, o, 115, 101, 114, 118, 101, 114, 58, 10);
// "log:\n" (5)
fn p_log(s: ints, o: int) -> ints = wb(wb4(s, o, 108, 111, 103, 58), o + 4, 10);
// "zone:\n" (6)
fn p_zone(s: ints, o: int) -> ints = wb2(wb4(s, o, 122, 111, 110, 101), o + 4, 58, 10);
// "acl:\n" (5)
fn p_acl(s: ints, o: int) -> ints = wb(wb4(s, o, 97, 99, 108, 58), o + 4, 10);
// "key:\n" (5)
fn p_key(s: ints, o: int) -> ints = wb(wb4(s, o, 107, 101, 121, 58), o + 4, 10);
// "remote:\n" (8)
fn p_remote(s: ints, o: int) -> ints = wb8(s, o, 114, 101, 109, 111, 116, 101, 58, 10);
// "policy:\n" (8)
fn p_policy(s: ints, o: int) -> ints = wb8(s, o, 112, 111, 108, 105, 99, 121, 58, 10);
// "control:\n" (9)
fn p_control(s: ints, o: int) -> ints = wb(wb8(s, o, 99, 111, 110, 116, 114, 111, 108, 58), o + 8, 10);
// "database:\n" (10)
fn p_db(s: ints, o: int) -> ints = wb2(wb8(s, o, 100, 97, 116, 97, 98, 97, 115, 101), o + 8, 58, 10);
// "template:\n" (10)
fn p_tpl(s: ints, o: int) -> ints = wb2(wb8(s, o, 116, 101, 109, 112, 108, 97, 116, 101), o + 8, 58, 10);
// "submission:\n" (12)
fn p_sub(s: ints, o: int) -> ints = wb4(wb8(s, o, 115, 117, 98, 109, 105, 115, 115, 105), o + 8, 111, 110, 58, 10);
// "mod-rrl:\n" (9)
fn p_rrl(s: ints, o: int) -> ints = wb(wb8(s, o, 109, 111, 100, 45, 114, 114, 108, 58), o + 8, 10);
// "mod-stats:\n" (11)
fn p_stats(s: ints, o: int) -> ints = wb2(wb(wb8(s, o, 109, 111, 100, 45, 115, 116, 97, 116), o + 8, 115), o + 9, 58, 10);

// "  port: 53\n" (11)
fn p_port53(s: ints, o: int) -> ints = wb2(wb(wb8(s, o, 32, 32, 112, 111, 114, 116, 58, 32), o + 8, 53), o + 9, 51, 10);
// "  port: 0\n" (10)
fn p_port0(s: ints, o: int) -> ints = wb2(wb8(s, o, 32, 32, 112, 111, 114, 116, 58, 32), o + 8, 48, 10);
// "  port: 65536\n" (14)
fn p_port65536(s: ints, o: int) -> ints = wb2(wb4(wb8(s, o, 32, 32, 112, 111, 114, 116, 58, 32), o + 8, 54, 53, 53, 51), o + 12, 54, 10);
// "  listen: 127.0.0.1@53\n" (23) -> "  listen: 1.2.3.4\n" (18)
fn p_listen(s: ints, o: int) -> ints =
  wb2(wb8(wb8(s, o, 32, 32, 108, 105, 115, 116, 101, 110), o + 8, 58, 32, 49, 46, 50, 46, 51, 46), o + 16, 52, 10);
// "  user: knot\n" (13)
fn p_user(s: ints, o: int) -> ints = wb(wb4(wb8(s, o, 32, 32, 117, 115, 101, 114, 58, 32), o + 8, 107, 110, 111, 116), o + 12, 10);
// "  target: syslog\n" (17)
fn p_target(s: ints, o: int) -> ints = wb(wb8(wb8(s, o, 32, 32, 116, 97, 114, 103, 101, 116), o + 8, 58, 32, 115, 121, 115, 108, 111, 103), o + 16, 10);
// "  - id: a\n" (10)
fn p_dash_id(s: ints, o: int) -> ints = wb2(wb8(s, o, 32, 32, 45, 32, 105, 100, 58, 32), o + 8, 97, 10);
// "  action: notify\n" (17)
fn p_act_not(s: ints, o: int) -> ints = wb(wb8(wb8(s, o, 32, 32, 97, 99, 116, 105, 111, 110), o + 8, 58, 32, 110, 111, 116, 105, 102, 121), o + 16, 10);
// "  action: drop\n" (15)
fn p_act_bad(s: ints, o: int) -> ints = wb2(wb(wb4(wb8(s, o, 32, 32, 97, 99, 116, 105, 111, 110), o + 8, 58, 32, 100, 114), o + 12, 111), o + 13, 112, 10);
// "  algorithm: hmac-sha256\n" (25)
fn p_alg_256(s: ints, o: int) -> ints =
  wb(wb8(wb8(wb8(s, o, 32, 32, 97, 108, 103, 111, 114, 105), o + 8, 116, 104, 109, 58, 32, 104, 109, 97), o + 16, 99, 45, 115, 104, 97, 50, 53, 54), o + 24, 10);
// "  algorithm: rsa\n" (17)
fn p_alg_bad(s: ints, o: int) -> ints =
  wb(wb8(wb8(s, o, 32, 32, 97, 108, 103, 111, 114, 105), o + 8, 116, 104, 109, 58, 32, 114, 115, 97), o + 16, 10);
// "  max-udp-payload: 1232\n" (24)
fn p_udp_ok(s: ints, o: int) -> ints =
  wb8(wb8(wb8(s, o, 32, 32, 109, 97, 120, 45, 117, 100), o + 8, 112, 45, 112, 97, 121, 108, 111, 97), o + 16, 100, 58, 32, 49, 50, 51, 50, 10);
// "  max-udp-payload: 511\n" (23)
fn p_udp_lo(s: ints, o: int) -> ints =
  wb2(wb(wb4(wb8(wb8(s, o, 32, 32, 109, 97, 120, 45, 117, 100), o + 8, 112, 45, 112, 97, 121, 108, 111, 97), o + 16, 100, 58, 32, 53), o + 20, 49), o + 21, 49, 10);
// "  max-udp-payload: 4097\n" (24)
fn p_udp_hi(s: ints, o: int) -> ints =
  wb8(wb8(wb8(s, o, 32, 32, 109, 97, 120, 45, 117, 100), o + 8, 112, 45, 112, 97, 121, 108, 111, 97), o + 16, 100, 58, 32, 52, 48, 57, 55, 10);
// "  dnssec-signing: on\n" (21)
fn p_sign_on(s: ints, o: int) -> ints =
  wb(wb4(wb8(wb8(s, o, 32, 32, 100, 110, 115, 115, 101, 99), o + 8, 45, 115, 105, 103, 110, 105, 110, 103), o + 16, 58, 32, 111, 110), o + 20, 10);
// "  dnssec-signing: yes\n" (22)
fn p_sign_bad(s: ints, o: int) -> ints =
  wb2(wb4(wb8(wb8(s, o, 32, 32, 100, 110, 115, 115, 101, 99), o + 8, 45, 115, 105, 103, 110, 105, 110, 103), o + 16, 58, 32, 121, 101), o + 20, 115, 10);
// "  semantic-checks: soft\n" (24)
fn p_sem_soft(s: ints, o: int) -> ints =
  wb8(wb8(wb8(s, o, 32, 32, 115, 101, 109, 97, 110, 116), o + 8, 105, 99, 45, 99, 104, 101, 99, 107), o + 16, 115, 58, 32, 115, 111, 102, 116, 10);
// "  semantic-checks: hard\n" (24)
fn p_sem_bad(s: ints, o: int) -> ints =
  wb8(wb8(wb8(s, o, 32, 32, 115, 101, 109, 97, 110, 116), o + 8, 105, 99, 45, 99, 104, 101, 99, 107), o + 16, 115, 58, 32, 104, 97, 114, 100, 10);
// "  rate-limit: 100\n" (18)
fn p_rl_ok(s: ints, o: int) -> ints =
  wb2(wb8(wb8(s, o, 32, 32, 114, 97, 116, 101, 45, 108), o + 8, 105, 109, 105, 116, 58, 32, 49, 48), o + 16, 48, 10);
// "  rate-limit: 100001\n" (21)
fn p_rl_hi(s: ints, o: int) -> ints =
  wb(wb4(wb8(wb8(s, o, 32, 32, 114, 97, 116, 101, 45, 108), o + 8, 105, 109, 105, 116, 58, 32, 49, 48), o + 16, 48, 48, 48, 49), o + 20, 10);
// "  bogus: 1\n" (11)
fn p_bogus(s: ints, o: int) -> ints = wb2(wb(wb8(s, o, 32, 32, 98, 111, 103, 117, 115, 58), o + 8, 32), o + 9, 49, 10);
// "  file: a.zone\n" (15)
fn p_file(s: ints, o: int) -> ints = wb2(wb(wb4(wb8(s, o, 32, 32, 102, 105, 108, 101, 58, 32), o + 8, 97, 46, 122, 111), o + 12, 110), o + 13, 101, 10);
// "  domain: ex.org\n" (17)
fn p_dom(s: ints, o: int) -> ints = wb(wb8(wb8(s, o, 32, 32, 100, 111, 109, 97, 105, 110), o + 8, 58, 32, 101, 120, 46, 111, 114, 103), o + 16, 10);
// "  nsid: \"k1\"\n" (13)
fn p_nsid_q(s: ints, o: int) -> ints = wb(wb4(wb8(s, o, 32, 32, 110, 115, 105, 100, 58, 32), o + 8, 34, 107, 49, 34), o + 12, 10);
// "  user: \n" (9)
fn p_user_empty(s: ints, o: int) -> ints = wb(wb8(s, o, 32, 32, 117, 115, 101, 114, 58, 32), o + 8, 10);
// "  secret: abc\n" (14)
fn p_sec_v(s: ints, o: int) -> ints = wb2(wb4(wb8(s, o, 32, 32, 115, 101, 99, 114, 101, 116), o + 8, 58, 32, 97, 98), o + 12, 99, 10);
// "  storage: /var\n" (16)
fn p_stor(s: ints, o: int) -> ints = wb8(wb8(s, o, 32, 32, 115, 116, 111, 114, 97, 103), o + 8, 101, 58, 32, 47, 118, 97, 114, 10);
// "  rundir: /run\n" (15)
fn p_run(s: ints, o: int) -> ints = wb2(wb(wb4(wb8(s, o, 32, 32, 114, 117, 110, 100, 105, 114), o + 8, 58, 32, 47, 114), o + 12, 117), o + 13, 110, 10);
// "  # cmt\n" (8)
fn p_cmt(s: ints, o: int) -> ints = wb8(s, o, 32, 32, 35, 32, 99, 109, 116, 10);

fn run_tests(s: ints) -> ints =
  // 0: empty config -> valid
  let s = eval_buf(s, 0, 0, 1) in
  // 1: comment only -> valid
  let s = eval_buf(p_cmt(s, 0), 8, 1, 1) in
  // 2: server: only -> valid
  let s = eval_buf(p_server(s, 0), 8, 2, 1) in
  // 3: server + listen + port 53 -> valid
  let s = eval_buf(p_port53(p_listen(p_server(s, 0), 8), 26), 37, 3, 1) in
  // 4: repeatable listen -> valid
  let s = eval_buf(p_listen(p_listen(p_server(s, 0), 8), 26), 44, 4, 1) in
  // 5: server + user + rundir -> valid
  let s = eval_buf(p_run(p_user(p_server(s, 0), 8), 21), 36, 5, 1) in
  // 6: log + target -> valid
  let s = eval_buf(p_target(p_log(s, 0), 5), 22, 6, 1) in
  // 7: acl + - id + action notify -> valid
  let s = eval_buf(p_act_not(p_dash_id(p_acl(s, 0), 5), 15), 32, 7, 1) in
  // 8: key + algo hmac-sha256 + secret -> valid
  let s = eval_buf(p_sec_v(p_alg_256(p_key(s, 0), 5), 30), 44, 8, 1) in
  // 9: zone + domain + file -> valid
  let s = eval_buf(p_file(p_dom(p_zone(s, 0), 6), 23), 38, 9, 1) in
  // 10: two zone sections (repeatable) -> valid
  let s = eval_buf(p_zone(p_zone(s, 0), 6), 12, 10, 1) in
  // 11: server + max-udp-payload 1232 -> valid
  let s = eval_buf(p_udp_ok(p_server(s, 0), 8), 32, 11, 1) in
  // 12: policy + dnssec-signing on -> valid
  let s = eval_buf(p_sign_on(p_policy(s, 0), 8), 29, 12, 1) in
  // 13: template + semantic-checks soft -> valid
  let s = eval_buf(p_sem_soft(p_tpl(s, 0), 10), 34, 13, 1) in
  // 14: mod-rrl + rate-limit 100 -> valid
  let s = eval_buf(p_rl_ok(p_rrl(s, 0), 9), 27, 14, 1) in
  // 15: remote + submission + control + database + mod-stats -> valid
  let s = eval_buf(p_stats(p_db(p_control(p_sub(p_remote(s, 0), 8), 20), 29), 39), 50, 15, 1) in
  // 16: server + quoted nsid -> valid
  let s = eval_buf(p_nsid_q(p_server(s, 0), 8), 21, 16, 1) in
  // 17: CRLF line endings -> valid
  let s = eval_buf(wb2(wb8(s, 0, 115, 101, 114, 118, 101, 114, 58, 13), 8, 10, 35), 10, 17, 1) in
  // 18: database + storage -> valid
  let s = eval_buf(p_stor(p_db(s, 0), 10), 26, 18, 1) in
  // 19: trailing comment after value -> valid
  let s = eval_buf(wb4(p_user(p_server(s, 0), 8), 20, 32, 35, 120, 10), 24, 19, 1) in
  // 20: duplicate server: singleton -> invalid
  let s = eval_buf(p_server(p_server(s, 0), 8), 16, 20, 0) in
  // 21: duplicate log: singleton -> invalid
  let s = eval_buf(p_log(p_log(s, 0), 5), 10, 21, 0) in
  // 22: duplicate database: singleton -> invalid
  let s = eval_buf(p_db(p_db(s, 0), 10), 20, 22, 0) in
  // 23: duplicate control: singleton -> invalid
  let s = eval_buf(p_control(p_control(s, 0), 9), 18, 23, 0) in
  // 24: duplicate scalar key user -> invalid
  let s = eval_buf(p_user(p_user(p_server(s, 0), 8), 21), 34, 24, 0) in
  // 25: duplicate scalar key port -> invalid
  let s = eval_buf(p_port53(p_port53(p_server(s, 0), 8), 19), 30, 25, 0) in
  // 26: unknown section "foo:\n" -> invalid
  let s = eval_buf(wb4(wb(s, 4, 10), 0, 102, 111, 111, 58), 5, 26, 0) in
  // 27: directive before section -> invalid
  let s = eval_buf(p_user(s, 0), 13, 27, 0) in
  // 28: unknown key bogus -> invalid
  let s = eval_buf(p_bogus(p_server(s, 0), 8), 19, 28, 0) in
  // 29: port 0 -> invalid
  let s = eval_buf(p_port0(p_server(s, 0), 8), 18, 29, 0) in
  // 30: port 65536 -> invalid
  let s = eval_buf(p_port65536(p_server(s, 0), 8), 22, 30, 0) in
  // 31: max-udp-payload 511 -> invalid
  let s = eval_buf(p_udp_lo(p_server(s, 0), 8), 31, 31, 0) in
  // 32: max-udp-payload 4097 -> invalid
  let s = eval_buf(p_udp_hi(p_server(s, 0), 8), 32, 32, 0) in
  // 33: bad action drop -> invalid
  let s = eval_buf(p_act_bad(p_acl(s, 0), 5), 20, 33, 0) in
  // 34: bad algo rsa -> invalid
  let s = eval_buf(p_alg_bad(p_key(s, 0), 5), 22, 34, 0) in
  // 35: bad dnssec-signing yes -> invalid
  let s = eval_buf(p_sign_bad(p_policy(s, 0), 8), 30, 35, 0) in
  // 36: bad semantic-checks hard -> invalid
  let s = eval_buf(p_sem_bad(p_tpl(s, 0), 10), 34, 36, 0) in
  // 37: rate-limit 100001 -> invalid
  let s = eval_buf(p_rl_hi(p_rrl(s, 0), 9), 30, 37, 0) in
  // 38: empty value user: -> invalid
  let s = eval_buf(p_user_empty(p_server(s, 0), 8), 17, 38, 0) in
  // 39: control byte NUL -> invalid
  let s = eval_buf(wb(p_server(s, 0), 8, 0), 9, 39, 0) in
  // 40: control byte DEL (127) -> invalid
  let s = eval_buf(wb(p_server(s, 0), 8, 127), 9, 40, 0) in
  // 41: bare CR not followed by LF -> invalid
  let s = eval_buf(wb2(wb8(s, 0, 115, 101, 114, 118, 101, 114, 58, 13), 8, 32, 10), 10, 41, 0) in
  // 42: trailing junk after section header -> invalid
  let s = eval_buf(wb2(wb8(s, 0, 115, 101, 114, 118, 101, 114, 58, 120), 8, 10, 10), 9, 42, 0) in
  // 43: key without colon "  user\n" -> invalid
  eval_buf(wb(wb2(wb4(p_server(s, 0), 8, 32, 32, 117, 115), 12, 101, 114), 14, 10), 15, 43, 0);

fn sum_ok(s: ints, i: int, p: int) -> ints =
  let cur = rd(s, 1) in
  let v = rd(s, 400 + i) in
  wr(s, 1, cur + v);

fn main(s: ints) -> ints =
  let s1 = run_tests(s) in
  let s2 = wr(s1, 1, 0) in
  let s3 = iterate(sum_ok, 44, s2, 0) in
  let pass = rd(s3, 1) in
  let fail = 44 - pass in
  let s4 = wr(s3, 0, 1263423316) in // 0x4b4e4f54 "KNOT"
  let s5 = wr(s4, 1, pass) in
  let s6 = wr(s5, 2, fail) in
  let s7 = wr(s6, 3, 44) in
  let s8 = wr(s7, 4, (fail == 0) ? 1 : 0) in
  wr(s8, 5, pass);
