// Standalone pure-GS zero-libc HashiCorp Sentinel sentinel.hcl HCL validator
// Subsystem: selfhost-pure-gs/integrations/sentinel-hcl-cfg-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1039  parser state scalars
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x534E544C)
//   7944..7987  per-test pass flags (44 tests)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

// 0: policy            (6,  blk 1)
// 1: module            (6,  blk 1)
// 2: test              (4,  blk 0, singleton)
// 3: sentinel          (8,  blk 0, singleton)
// 4: enforcement_level (17, str enum, singleton)
// 5: source            (6,  str, singleton)
// 6: params            (6,  blk 0, singleton)
fn match_key(s:ints, ks:int, kl:int) -> int =
  let c0 = rd(s, ks) in
  let c1 = kl > 1 ? rd(s, ks + 1) : 0 in
  let c2 = kl > 2 ? rd(s, ks + 2) : 0 in
  let c3 = kl > 3 ? rd(s, ks + 3) : 0 in
  let c4 = kl > 4 ? rd(s, ks + 4) : 0 in
  let c5 = kl > 5 ? rd(s, ks + 5) : 0 in
  let c6 = kl > 6 ? rd(s, ks + 6) : 0 in
  let c7 = kl > 7 ? rd(s, ks + 7) : 0 in
  let m_enf =
    kl == 17 &&
    c0 == 101 && c1 == 110 && c2 == 102 && c3 == 111 && c4 == 114 && c5 == 99 && c6 == 101 && c7 == 109 &&
    rd(s, ks + 8) == 101 && rd(s, ks + 9) == 110 && rd(s, ks + 10) == 116 && rd(s, ks + 11) == 95 &&
    rd(s, ks + 12) == 108 && rd(s, ks + 13) == 101 && rd(s, ks + 14) == 118 && rd(s, ks + 15) == 101 && rd(s, ks + 16) == 108
  in
  (kl == 6 && c0 == 112 && c1 == 111 && c2 == 108 && c3 == 105 && c4 == 99 && c5 == 121) ? 0 :
  (kl == 6 && c0 == 109 && c1 == 111 && c2 == 100 && c3 == 117 && c4 == 108 && c5 == 101) ? 1 :
  (kl == 4 && c0 == 116 && c1 == 101 && c2 == 115 && c3 == 116) ? 2 :
  (kl == 8 && c0 == 115 && c1 == 101 && c2 == 110 && c3 == 116 && c4 == 105 && c5 == 110 && c6 == 101 && c7 == 108) ? 3 :
  m_enf ? 4 :
  (kl == 6 && c0 == 115 && c1 == 111 && c2 == 117 && c3 == 114 && c4 == 99 && c5 == 101) ? 5 :
  (kl == 6 && c0 == 112 && c1 == 97 && c2 == 114 && c3 == 97 && c4 == 109 && c5 == 115) ? 6 : -1;

// "advisory" (8), "soft-mandatory" (14), "hard-mandatory" (14)
fn match_enf(s:ints, vs:int, vl:int) -> int =
  let c0 = rd(s, vs) in
  let c1 = vl > 1 ? rd(s, vs + 1) : 0 in
  let c2 = vl > 2 ? rd(s, vs + 2) : 0 in
  let c3 = vl > 3 ? rd(s, vs + 3) : 0 in
  let c4 = vl > 4 ? rd(s, vs + 4) : 0 in
  let c5 = vl > 5 ? rd(s, vs + 5) : 0 in
  let c6 = vl > 6 ? rd(s, vs + 6) : 0 in
  let c7 = vl > 7 ? rd(s, vs + 7) : 0 in
  let adv = (vl == 8 && c0 == 97 && c1 == 100 && c2 == 118 && c3 == 105 && c4 == 115 && c5 == 111 && c6 == 114 && c7 == 121) ? 1 : 0 in
  let mand = vl == 14 && c4 == 45 && c5 == 109 && c6 == 97 && c7 == 110 &&
             rd(s, vs + 8) == 100 && rd(s, vs + 9) == 97 && rd(s, vs + 10) == 116 &&
             rd(s, vs + 11) == 111 && rd(s, vs + 12) == 114 && rd(s, vs + 13) == 121 in
  let soft = (mand && c0 == 115 && c1 == 111 && c2 == 102 && c3 == 116) ? 1 : 0 in
  let hard = (mand && c0 == 104 && c1 == 97 && c2 == 114 && c3 == 100) ? 1 : 0 in
  (adv == 1 || soft == 1 || hard == 1) ? 1 : 0;

fn singleton_bit(kid:int) -> int =
  kid == 2 ? 1 :
  kid == 3 ? 2 :
  kid == 4 ? 4 :
  kid == 5 ? 8 :
  kid == 6 ? 16 : 0;

fn is_scalar(kid:int) -> int = (kid == 4 || kid == 5) ? 1 : 0;
fn lbl_need(kid:int) -> int = (kid == 0 || kid == 1) ? 1 : 0;

fn step_byte(s:ints, i:int, ctx:int) -> ints =
  let b = rd(s, i) in
  let st = rd(s, 1024) in
  let err = rd(s, 1025) in
  let depth = rd(s, 1026) in
  let smask = rd(s, 1027) in
  let ntop = rd(s, 1028) in
  let ks = rd(s, 1029) in
  let kl = rd(s, 1030) in
  let kid = rd(s, 1031) in
  let lcnt = rd(s, 1032) in
  let sl = rd(s, 1033) in
  let pcr = rd(s, 1034) in
  let ss = rd(s, 1035) in

  let bad_ctrl = is_ctrl(b) in
  let bad_cr = (pcr == 1 && b != 10) ? 1 : 0 in

  let mk = st == 3 ? match_key(s, ks, kl) : -1 in
  let sbit = singleton_bit(mk) in
  let mdup = (mk >= 0 && sbit != 0 && (smask & sbit) != 0) ? 1 : 0 in
  let mneed = lbl_need(mk) in
  let cneed = lbl_need(kid) in
  let enf_ok = (st == 7 && b == 34 && kid == 4) ? match_enf(s, ss, sl) : 1 in
  let next_pcr = b == 13 ? 1 : 0 in

  let nerr =
    err != 0 ? err :
    bad_ctrl == 1 ? 1 :
    bad_cr == 1 ? 2 :
    st == 15 ? 99 :
    b == 13 ? 0 :
    st == 0 ? (b == 10 || is_ws(b) == 1 || b == 35 || b == 47 || is_id(b) == 1 ? 0 : 10) :
    st == 1 || st == 16 ? 0 :
    st == 2 || st == 14 ? (b == 47 ? 0 : 11) :
    st == 3 ? (
      is_id(b) == 1 ? 0 :
      (is_ws(b) == 1 || b == 61 || b == 123 || b == 34) ? (
        mk < 0 ? 12 :
        mdup == 1 ? 13 :
        (b == 61 && is_scalar(mk) == 0) ? 14 :
        (b == 123 && (is_scalar(mk) == 1 || mneed != 0)) ? 15 :
        (b == 34 && (is_scalar(mk) == 1 || mneed == 0)) ? 16 : 0
      ) : 17
    ) :
    st == 4 ? (
      is_ws(b) == 1 ? 0 :
      b == 61 ? (is_scalar(kid) == 1 ? 0 : 18) :
      b == 34 ? (is_scalar(kid) == 0 && lcnt < cneed ? 0 : 19) :
      b == 123 ? (is_scalar(kid) == 0 && lcnt == cneed ? 0 : 20) : 21
    ) :
    st == 5 ? (
      is_ws(b) == 1 ? 0 :
      b == 34 ? 0 : 22
    ) :
    st == 7 ? (
      b == 10 ? 23 :
      b == 34 ? (sl == 0 ? 24 : (enf_ok == 1 ? 0 : 25)) : 0
    ) :
    st == 8 ? (b == 10 ? 26 : 0) :
    st == 9 ? ((b == 10 || is_ws(b) == 1 || b == 35 || b == 47) ? 0 : 27) :
    st == 11 ? 0 :
    st == 12 ? (b == 10 ? 28 : 0) :
    st == 13 ? (b == 10 ? 29 : 0) : 0
  in

  let nst =
    nerr != 0 ? 15 :
    b == 13 ? st :
    st == 0 ? (b == 10 || is_ws(b) == 1 ? 0 : b == 35 ? 1 : b == 47 ? 2 : 3) :
    st == 1 ? (b == 10 ? 0 : 1) :
    st == 16 ? (b == 10 ? 11 : 16) :
    st == 2 ? 1 :
    st == 14 ? 16 :
    st == 3 ? (is_id(b) == 1 ? 3 : is_ws(b) == 1 ? 4 : b == 61 ? 5 : b == 34 ? 7 : 11) :
    st == 4 ? (is_ws(b) == 1 ? 4 : b == 61 ? 5 : b == 34 ? 7 : 11) :
    st == 5 ? (is_ws(b) == 1 ? 5 : 7) :
    st == 7 ? (b == 92 ? 8 : b == 34 ? (is_scalar(kid) == 1 ? 9 : 4) : 7) :
    st == 8 ? 7 :
    st == 9 ? (b == 10 ? 0 : is_ws(b) == 1 ? 9 : b == 35 ? 1 : 2) :
    st == 11 ? (b == 35 ? 16 : b == 47 ? 14 : b == 34 ? 12 : b == 123 ? 11 : b == 125 ? (depth == 1 ? 0 : 11) : 11) :
    st == 12 ? (b == 92 ? 13 : b == 34 ? 11 : 12) :
    st == 13 ? 12 : 15
  in

  let ndepth =
    nerr != 0 ? depth :
    b == 13 ? depth :
    (st == 3 && b == 123) ? depth + 1 :
    (st == 4 && b == 123) ? depth + 1 :
    (st == 11 && b == 123) ? depth + 1 :
    (st == 11 && b == 125) ? depth - 1 : depth
  in

  let nsmask = (nerr == 0 && st == 3 && is_id(b) == 0 && b != 13 && mk >= 0) ? (smask | sbit) : smask in
  let nntop = (nerr == 0 && st == 3 && is_id(b) == 0 && b != 13 && mk >= 0) ? ntop + 1 : ntop in
  let nks = (st == 0 && is_id(b) == 1) ? i : ks in
  let nkl = (st == 0 && is_id(b) == 1) ? 1 : (st == 3 && is_id(b) == 1) ? kl + 1 : kl in
  let nkid = (st == 3 && is_id(b) == 0 && b != 13 && mk >= 0) ? mk : kid in
  let nlcnt =
    (st == 3 && is_id(b) == 0 && b != 13 && mk >= 0) ? 0 :
    (st == 7 && b == 34 && sl > 0 && is_scalar(kid) == 0) ? lcnt + 1 : lcnt
  in
  let nss = ((st == 3 || st == 4 || st == 5) && b == 34) ? i + 1 : ss in
  let nsl =
    ((st == 3 || st == 4 || st == 5) && b == 34) ? 0 :
    (st == 7 && b != 34 && b != 92 && b != 10) ? sl + 1 :
    st == 8 ? sl + 1 : sl
  in

  let w0 = wr(s, 1024, nst) in
  let w1 = wr(w0, 1025, nerr) in
  let w2 = wr(w1, 1026, ndepth) in
  let w3 = wr(w2, 1027, nsmask) in
  let w4 = wr(w3, 1028, nntop) in
  let w5 = wr(w4, 1029, nks) in
  let w6 = wr(w5, 1030, nkl) in
  let w7 = wr(w6, 1031, nkid) in
  let w8 = wr(w7, 1032, nlcnt) in
  let w9 = wr(w8, 1033, nsl) in
  let w10 = wr(w9, 1034, next_pcr) in
  wr(w10, 1035, nss);

fn validate_buf(s:ints, n:int) -> ints =
  let z0 = wr(s, 1024, 0) in
  let z1 = wr(z0, 1025, 0) in
  let z2 = wr(z1, 1026, 0) in
  let z3 = wr(z2, 1027, 0) in
  let z4 = wr(z3, 1028, 0) in
  let z5 = wr(z4, 1029, 0) in
  let z6 = wr(z5, 1030, 0) in
  let z7 = wr(z6, 1031, -1) in
  let z8 = wr(z7, 1032, 0) in
  let z9 = wr(z8, 1033, 0) in
  let z10 = wr(z9, 1034, 0) in
  let z11 = wr(z10, 1035, 0) in
  let r = (n <= 0 || n > 1024) ? wr(z11, 1025, 1) : iterate(step_byte, n, z11, 0) in
  let st = rd(r, 1024) in
  let err = rd(r, 1025) in
  let depth = rd(r, 1026) in
  let ntop = rd(r, 1028) in
  let pcr = rd(r, 1034) in
  let ok = (
    err == 0 &&
    pcr == 0 &&
    depth == 0 &&
    ntop >= 1 &&
    (st == 0 || st == 1 || st == 9)
  ) ? 1 : 0 in
  wr(r, 1038, ok);

fn record_test(s:ints, tid:int, want:int, n:int) -> ints =
  let r = validate_buf(s, n) in
  let got = rd(r, 1038) in
  let pass = got == want ? 1 : 0 in
  let passed = rd(r, 7937) in
  let slot = 7944 + tid in
  let w0 = wr(r, slot, pass) in
  wr(w0, 7937, passed + pass);

fn test_0(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 118) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 34) in
  record_test(b29, 0, 1, 30);

fn test_1(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 102) in
  let b24 = wr(b23, 24, 116) in
  let b25 = wr(b24, 25, 45) in
  let b26 = wr(b25, 26, 109) in
  let b27 = wr(b26, 27, 97) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 97) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 111) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 121) in
  let b35 = wr(b34, 35, 34) in
  record_test(b35, 1, 1, 36);

fn test_2(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 104) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 114) in
  let b24 = wr(b23, 24, 100) in
  let b25 = wr(b24, 25, 45) in
  let b26 = wr(b25, 26, 109) in
  let b27 = wr(b26, 27, 97) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 97) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 111) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 121) in
  let b35 = wr(b34, 35, 34) in
  record_test(b35, 2, 1, 36);

fn test_3(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 61) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 46) in
  let b11 = wr(b10, 11, 47) in
  let b12 = wr(b11, 12, 112) in
  let b13 = wr(b12, 13, 111) in
  let b14 = wr(b13, 14, 108) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 99) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 47) in
  let b21 = wr(b20, 21, 109) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 110) in
  let b25 = wr(b24, 25, 46) in
  let b26 = wr(b25, 26, 115) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 116) in
  let b30 = wr(b29, 30, 105) in
  let b31 = wr(b30, 31, 110) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 108) in
  let b34 = wr(b33, 34, 34) in
  record_test(b34, 3, 1, 35);

fn test_4(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 115) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 105) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 45) in
  let b17 = wr(b16, 17, 118) in
  let b18 = wr(b17, 18, 109) in
  let b19 = wr(b18, 19, 45) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 105) in
  let b22 = wr(b21, 22, 122) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 123) in
  let b27 = wr(b26, 27, 10) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 115) in
  let b31 = wr(b30, 31, 111) in
  let b32 = wr(b31, 32, 117) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 99) in
  let b35 = wr(b34, 35, 101) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 61) in
  let b38 = wr(b37, 38, 32) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 46) in
  let b41 = wr(b40, 41, 47) in
  let b42 = wr(b41, 42, 118) in
  let b43 = wr(b42, 43, 109) in
  let b44 = wr(b43, 44, 46) in
  let b45 = wr(b44, 45, 115) in
  let b46 = wr(b45, 46, 101) in
  let b47 = wr(b46, 47, 110) in
  let b48 = wr(b47, 48, 116) in
  let b49 = wr(b48, 49, 105) in
  let b50 = wr(b49, 50, 110) in
  let b51 = wr(b50, 51, 101) in
  let b52 = wr(b51, 52, 108) in
  let b53 = wr(b52, 53, 34) in
  let b54 = wr(b53, 54, 10) in
  let b55 = wr(b54, 55, 32) in
  let b56 = wr(b55, 56, 32) in
  let b57 = wr(b56, 57, 101) in
  let b58 = wr(b57, 58, 110) in
  let b59 = wr(b58, 59, 102) in
  let b60 = wr(b59, 60, 111) in
  let b61 = wr(b60, 61, 114) in
  let b62 = wr(b61, 62, 99) in
  let b63 = wr(b62, 63, 101) in
  let b64 = wr(b63, 64, 109) in
  let b65 = wr(b64, 65, 101) in
  let b66 = wr(b65, 66, 110) in
  let b67 = wr(b66, 67, 116) in
  let b68 = wr(b67, 68, 95) in
  let b69 = wr(b68, 69, 108) in
  let b70 = wr(b69, 70, 101) in
  let b71 = wr(b70, 71, 118) in
  let b72 = wr(b71, 72, 101) in
  let b73 = wr(b72, 73, 108) in
  let b74 = wr(b73, 74, 32) in
  let b75 = wr(b74, 75, 61) in
  let b76 = wr(b75, 76, 32) in
  let b77 = wr(b76, 77, 34) in
  let b78 = wr(b77, 78, 104) in
  let b79 = wr(b78, 79, 97) in
  let b80 = wr(b79, 80, 114) in
  let b81 = wr(b80, 81, 100) in
  let b82 = wr(b81, 82, 45) in
  let b83 = wr(b82, 83, 109) in
  let b84 = wr(b83, 84, 97) in
  let b85 = wr(b84, 85, 110) in
  let b86 = wr(b85, 86, 100) in
  let b87 = wr(b86, 87, 97) in
  let b88 = wr(b87, 88, 116) in
  let b89 = wr(b88, 89, 111) in
  let b90 = wr(b89, 90, 114) in
  let b91 = wr(b90, 91, 121) in
  let b92 = wr(b91, 92, 34) in
  let b93 = wr(b92, 93, 10) in
  let b94 = wr(b93, 94, 125) in
  let b95 = wr(b94, 95, 10) in
  record_test(b95, 4, 1, 96);

fn test_5(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 49) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 125) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 108) in
  let b18 = wr(b17, 18, 105) in
  let b19 = wr(b18, 19, 99) in
  let b20 = wr(b19, 20, 121) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 112) in
  let b24 = wr(b23, 24, 50) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 123) in
  let b28 = wr(b27, 28, 125) in
  record_test(b28, 5, 1, 29);

fn test_6(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 116) in
  let b9 = wr(b8, 9, 102) in
  let b10 = wr(b9, 10, 112) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 110) in
  let b14 = wr(b13, 14, 45) in
  let b15 = wr(b14, 15, 102) in
  let b16 = wr(b15, 16, 117) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 99) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 105) in
  let b21 = wr(b20, 21, 111) in
  let b22 = wr(b21, 22, 110) in
  let b23 = wr(b22, 23, 115) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 123) in
  let b27 = wr(b26, 27, 10) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 115) in
  let b31 = wr(b30, 31, 111) in
  let b32 = wr(b31, 32, 117) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 99) in
  let b35 = wr(b34, 35, 101) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 61) in
  let b38 = wr(b37, 38, 32) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 46) in
  let b41 = wr(b40, 41, 47) in
  let b42 = wr(b41, 42, 99) in
  let b43 = wr(b42, 43, 111) in
  let b44 = wr(b43, 44, 109) in
  let b45 = wr(b44, 45, 109) in
  let b46 = wr(b45, 46, 111) in
  let b47 = wr(b46, 47, 110) in
  let b48 = wr(b47, 48, 47) in
  let b49 = wr(b48, 49, 116) in
  let b50 = wr(b49, 50, 102) in
  let b51 = wr(b50, 51, 112) in
  let b52 = wr(b51, 52, 108) in
  let b53 = wr(b52, 53, 97) in
  let b54 = wr(b53, 54, 110) in
  let b55 = wr(b54, 55, 46) in
  let b56 = wr(b55, 56, 115) in
  let b57 = wr(b56, 57, 101) in
  let b58 = wr(b57, 58, 110) in
  let b59 = wr(b58, 59, 116) in
  let b60 = wr(b59, 60, 105) in
  let b61 = wr(b60, 61, 110) in
  let b62 = wr(b61, 62, 101) in
  let b63 = wr(b62, 63, 108) in
  let b64 = wr(b63, 64, 34) in
  let b65 = wr(b64, 65, 10) in
  let b66 = wr(b65, 66, 125) in
  let b67 = wr(b66, 67, 10) in
  record_test(b67, 6, 1, 68);

fn test_7(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 49) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 125) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 109) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 100) in
  let b18 = wr(b17, 18, 117) in
  let b19 = wr(b18, 19, 108) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 109) in
  let b24 = wr(b23, 24, 50) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 123) in
  let b28 = wr(b27, 28, 125) in
  record_test(b28, 7, 1, 29);

fn test_8(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 123) in
  let b6 = wr(b5, 6, 10) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 117) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 101) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 10) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 109) in
  let b24 = wr(b23, 24, 97) in
  let b25 = wr(b24, 25, 105) in
  let b26 = wr(b25, 26, 110) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 61) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 114) in
  let b32 = wr(b31, 32, 117) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 10) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 125) in
  let b38 = wr(b37, 38, 10) in
  let b39 = wr(b38, 39, 125) in
  let b40 = wr(b39, 40, 10) in
  record_test(b40, 8, 1, 41);

fn test_9(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 108) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 10) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 102) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 116) in
  let b17 = wr(b16, 17, 117) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 61) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 123) in
  let b25 = wr(b24, 25, 10) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 114) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 97) in
  let b35 = wr(b34, 35, 102) in
  let b36 = wr(b35, 36, 111) in
  let b37 = wr(b36, 37, 114) in
  let b38 = wr(b37, 38, 109) in
  let b39 = wr(b38, 39, 32) in
  let b40 = wr(b39, 40, 61) in
  let b41 = wr(b40, 41, 32) in
  let b42 = wr(b41, 42, 116) in
  let b43 = wr(b42, 43, 114) in
  let b44 = wr(b43, 44, 117) in
  let b45 = wr(b44, 45, 101) in
  let b46 = wr(b45, 46, 10) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 32) in
  let b49 = wr(b48, 49, 125) in
  let b50 = wr(b49, 50, 10) in
  let b51 = wr(b50, 51, 125) in
  let b52 = wr(b51, 52, 10) in
  record_test(b52, 9, 1, 53);

fn test_10(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 10) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 118) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 112) in
  let b19 = wr(b18, 19, 114) in
  let b20 = wr(b19, 20, 111) in
  let b21 = wr(b20, 21, 100) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 125) in
  let b25 = wr(b24, 25, 10) in
  record_test(b25, 10, 1, 26);

fn test_11(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 83) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 108) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 112) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 121) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 99) in
  let b19 = wr(b18, 19, 111) in
  let b20 = wr(b19, 20, 110) in
  let b21 = wr(b20, 21, 102) in
  let b22 = wr(b21, 22, 105) in
  let b23 = wr(b22, 23, 103) in
  let b24 = wr(b23, 24, 10) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 101) in
  let b27 = wr(b26, 27, 110) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 105) in
  let b30 = wr(b29, 30, 110) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 108) in
  let b33 = wr(b32, 33, 32) in
  let b34 = wr(b33, 34, 123) in
  let b35 = wr(b34, 35, 10) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 102) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 97) in
  let b41 = wr(b40, 41, 116) in
  let b42 = wr(b41, 42, 117) in
  let b43 = wr(b42, 43, 114) in
  let b44 = wr(b43, 44, 101) in
  let b45 = wr(b44, 45, 115) in
  let b46 = wr(b45, 46, 32) in
  let b47 = wr(b46, 47, 61) in
  let b48 = wr(b47, 48, 32) in
  let b49 = wr(b48, 49, 123) in
  let b50 = wr(b49, 50, 125) in
  let b51 = wr(b50, 51, 10) in
  let b52 = wr(b51, 52, 125) in
  let b53 = wr(b52, 53, 10) in
  let b54 = wr(b53, 54, 109) in
  let b55 = wr(b54, 55, 111) in
  let b56 = wr(b55, 56, 100) in
  let b57 = wr(b56, 57, 117) in
  let b58 = wr(b57, 58, 108) in
  let b59 = wr(b58, 59, 101) in
  let b60 = wr(b59, 60, 32) in
  let b61 = wr(b60, 61, 34) in
  let b62 = wr(b61, 62, 99) in
  let b63 = wr(b62, 63, 111) in
  let b64 = wr(b63, 64, 109) in
  let b65 = wr(b64, 65, 109) in
  let b66 = wr(b65, 66, 111) in
  let b67 = wr(b66, 67, 110) in
  let b68 = wr(b67, 68, 34) in
  let b69 = wr(b68, 69, 32) in
  let b70 = wr(b69, 70, 123) in
  let b71 = wr(b70, 71, 10) in
  let b72 = wr(b71, 72, 32) in
  let b73 = wr(b72, 73, 32) in
  let b74 = wr(b73, 74, 115) in
  let b75 = wr(b74, 75, 111) in
  let b76 = wr(b75, 76, 117) in
  let b77 = wr(b76, 77, 114) in
  let b78 = wr(b77, 78, 99) in
  let b79 = wr(b78, 79, 101) in
  let b80 = wr(b79, 80, 32) in
  let b81 = wr(b80, 81, 61) in
  let b82 = wr(b81, 82, 32) in
  let b83 = wr(b82, 83, 34) in
  let b84 = wr(b83, 84, 46) in
  let b85 = wr(b84, 85, 47) in
  let b86 = wr(b85, 86, 99) in
  let b87 = wr(b86, 87, 111) in
  let b88 = wr(b87, 88, 109) in
  let b89 = wr(b88, 89, 109) in
  let b90 = wr(b89, 90, 111) in
  let b91 = wr(b90, 91, 110) in
  let b92 = wr(b91, 92, 46) in
  let b93 = wr(b92, 93, 115) in
  let b94 = wr(b93, 94, 101) in
  let b95 = wr(b94, 95, 110) in
  let b96 = wr(b95, 96, 116) in
  let b97 = wr(b96, 97, 105) in
  let b98 = wr(b97, 98, 110) in
  let b99 = wr(b98, 99, 101) in
  let b100 = wr(b99, 100, 108) in
  let b101 = wr(b100, 101, 34) in
  let b102 = wr(b101, 102, 10) in
  let b103 = wr(b102, 103, 125) in
  let b104 = wr(b103, 104, 10) in
  let b105 = wr(b104, 105, 112) in
  let b106 = wr(b105, 106, 111) in
  let b107 = wr(b106, 107, 108) in
  let b108 = wr(b107, 108, 105) in
  let b109 = wr(b108, 109, 99) in
  let b110 = wr(b109, 110, 121) in
  let b111 = wr(b110, 111, 32) in
  let b112 = wr(b111, 112, 34) in
  let b113 = wr(b112, 113, 99) in
  let b114 = wr(b113, 114, 111) in
  let b115 = wr(b114, 115, 115) in
  let b116 = wr(b115, 116, 116) in
  let b117 = wr(b116, 117, 45) in
  let b118 = wr(b117, 118, 103) in
  let b119 = wr(b118, 119, 117) in
  let b120 = wr(b119, 120, 97) in
  let b121 = wr(b120, 121, 114) in
  let b122 = wr(b121, 122, 100) in
  let b123 = wr(b122, 123, 34) in
  let b124 = wr(b123, 124, 32) in
  let b125 = wr(b124, 125, 123) in
  let b126 = wr(b125, 126, 10) in
  let b127 = wr(b126, 127, 32) in
  let b128 = wr(b127, 128, 32) in
  let b129 = wr(b128, 129, 115) in
  let b130 = wr(b129, 130, 111) in
  let b131 = wr(b130, 131, 117) in
  let b132 = wr(b131, 132, 114) in
  let b133 = wr(b132, 133, 99) in
  let b134 = wr(b133, 134, 101) in
  let b135 = wr(b134, 135, 32) in
  let b136 = wr(b135, 136, 61) in
  let b137 = wr(b136, 137, 32) in
  let b138 = wr(b137, 138, 34) in
  let b139 = wr(b138, 139, 46) in
  let b140 = wr(b139, 140, 47) in
  let b141 = wr(b140, 141, 99) in
  let b142 = wr(b141, 142, 111) in
  let b143 = wr(b142, 143, 115) in
  let b144 = wr(b143, 144, 116) in
  let b145 = wr(b144, 145, 46) in
  let b146 = wr(b145, 146, 115) in
  let b147 = wr(b146, 147, 101) in
  let b148 = wr(b147, 148, 110) in
  let b149 = wr(b148, 149, 116) in
  let b150 = wr(b149, 150, 105) in
  let b151 = wr(b150, 151, 110) in
  let b152 = wr(b151, 152, 101) in
  let b153 = wr(b152, 153, 108) in
  let b154 = wr(b153, 154, 34) in
  let b155 = wr(b154, 155, 10) in
  let b156 = wr(b155, 156, 32) in
  let b157 = wr(b156, 157, 32) in
  let b158 = wr(b157, 158, 101) in
  let b159 = wr(b158, 159, 110) in
  let b160 = wr(b159, 160, 102) in
  let b161 = wr(b160, 161, 111) in
  let b162 = wr(b161, 162, 114) in
  let b163 = wr(b162, 163, 99) in
  let b164 = wr(b163, 164, 101) in
  let b165 = wr(b164, 165, 109) in
  let b166 = wr(b165, 166, 101) in
  let b167 = wr(b166, 167, 110) in
  let b168 = wr(b167, 168, 116) in
  let b169 = wr(b168, 169, 95) in
  let b170 = wr(b169, 170, 108) in
  let b171 = wr(b170, 171, 101) in
  let b172 = wr(b171, 172, 118) in
  let b173 = wr(b172, 173, 101) in
  let b174 = wr(b173, 174, 108) in
  let b175 = wr(b174, 175, 32) in
  let b176 = wr(b175, 176, 61) in
  let b177 = wr(b176, 177, 32) in
  let b178 = wr(b177, 178, 34) in
  let b179 = wr(b178, 179, 115) in
  let b180 = wr(b179, 180, 111) in
  let b181 = wr(b180, 181, 102) in
  let b182 = wr(b181, 182, 116) in
  let b183 = wr(b182, 183, 45) in
  let b184 = wr(b183, 184, 109) in
  let b185 = wr(b184, 185, 97) in
  let b186 = wr(b185, 186, 110) in
  let b187 = wr(b186, 187, 100) in
  let b188 = wr(b187, 188, 97) in
  let b189 = wr(b188, 189, 116) in
  let b190 = wr(b189, 190, 111) in
  let b191 = wr(b190, 191, 114) in
  let b192 = wr(b191, 192, 121) in
  let b193 = wr(b192, 193, 34) in
  let b194 = wr(b193, 194, 10) in
  let b195 = wr(b194, 195, 125) in
  let b196 = wr(b195, 196, 10) in
  let b197 = wr(b196, 197, 116) in
  let b198 = wr(b197, 198, 101) in
  let b199 = wr(b198, 199, 115) in
  let b200 = wr(b199, 200, 116) in
  let b201 = wr(b200, 201, 32) in
  let b202 = wr(b201, 202, 123) in
  let b203 = wr(b202, 203, 10) in
  let b204 = wr(b203, 204, 32) in
  let b205 = wr(b204, 205, 32) in
  let b206 = wr(b205, 206, 114) in
  let b207 = wr(b206, 207, 117) in
  let b208 = wr(b207, 208, 108) in
  let b209 = wr(b208, 209, 101) in
  let b210 = wr(b209, 210, 115) in
  let b211 = wr(b210, 211, 32) in
  let b212 = wr(b211, 212, 61) in
  let b213 = wr(b212, 213, 32) in
  let b214 = wr(b213, 214, 123) in
  let b215 = wr(b214, 215, 32) in
  let b216 = wr(b215, 216, 109) in
  let b217 = wr(b216, 217, 97) in
  let b218 = wr(b217, 218, 105) in
  let b219 = wr(b218, 219, 110) in
  let b220 = wr(b219, 220, 32) in
  let b221 = wr(b220, 221, 61) in
  let b222 = wr(b221, 222, 32) in
  let b223 = wr(b222, 223, 116) in
  let b224 = wr(b223, 224, 114) in
  let b225 = wr(b224, 225, 117) in
  let b226 = wr(b225, 226, 101) in
  let b227 = wr(b226, 227, 32) in
  let b228 = wr(b227, 228, 125) in
  let b229 = wr(b228, 229, 10) in
  let b230 = wr(b229, 230, 125) in
  let b231 = wr(b230, 231, 10) in
  let b232 = wr(b231, 232, 112) in
  let b233 = wr(b232, 233, 97) in
  let b234 = wr(b233, 234, 114) in
  let b235 = wr(b234, 235, 97) in
  let b236 = wr(b235, 236, 109) in
  let b237 = wr(b236, 237, 115) in
  let b238 = wr(b237, 238, 32) in
  let b239 = wr(b238, 239, 123) in
  let b240 = wr(b239, 240, 10) in
  let b241 = wr(b240, 241, 32) in
  let b242 = wr(b241, 242, 32) in
  let b243 = wr(b242, 243, 109) in
  let b244 = wr(b243, 244, 97) in
  let b245 = wr(b244, 245, 120) in
  let b246 = wr(b245, 246, 95) in
  let b247 = wr(b246, 247, 99) in
  let b248 = wr(b247, 248, 111) in
  let b249 = wr(b248, 249, 115) in
  let b250 = wr(b249, 250, 116) in
  let b251 = wr(b250, 251, 32) in
  let b252 = wr(b251, 252, 61) in
  let b253 = wr(b252, 253, 32) in
  let b254 = wr(b253, 254, 49) in
  let b255 = wr(b254, 255, 48) in
  let b256 = wr(b255, 256, 48) in
  let b257 = wr(b256, 257, 10) in
  let b258 = wr(b257, 258, 125) in
  let b259 = wr(b258, 259, 10) in
  let b260 = wr(b259, 260, 101) in
  let b261 = wr(b260, 261, 110) in
  let b262 = wr(b261, 262, 102) in
  let b263 = wr(b262, 263, 111) in
  let b264 = wr(b263, 264, 114) in
  let b265 = wr(b264, 265, 99) in
  let b266 = wr(b265, 266, 101) in
  let b267 = wr(b266, 267, 109) in
  let b268 = wr(b267, 268, 101) in
  let b269 = wr(b268, 269, 110) in
  let b270 = wr(b269, 270, 116) in
  let b271 = wr(b270, 271, 95) in
  let b272 = wr(b271, 272, 108) in
  let b273 = wr(b272, 273, 101) in
  let b274 = wr(b273, 274, 118) in
  let b275 = wr(b274, 275, 101) in
  let b276 = wr(b275, 276, 108) in
  let b277 = wr(b276, 277, 32) in
  let b278 = wr(b277, 278, 61) in
  let b279 = wr(b278, 279, 32) in
  let b280 = wr(b279, 280, 34) in
  let b281 = wr(b280, 281, 97) in
  let b282 = wr(b281, 282, 100) in
  let b283 = wr(b282, 283, 118) in
  let b284 = wr(b283, 284, 105) in
  let b285 = wr(b284, 285, 115) in
  let b286 = wr(b285, 286, 111) in
  let b287 = wr(b286, 287, 114) in
  let b288 = wr(b287, 288, 121) in
  let b289 = wr(b288, 289, 34) in
  let b290 = wr(b289, 290, 10) in
  let b291 = wr(b290, 291, 115) in
  let b292 = wr(b291, 292, 111) in
  let b293 = wr(b292, 293, 117) in
  let b294 = wr(b293, 294, 114) in
  let b295 = wr(b294, 295, 99) in
  let b296 = wr(b295, 296, 101) in
  let b297 = wr(b296, 297, 32) in
  let b298 = wr(b297, 298, 61) in
  let b299 = wr(b298, 299, 32) in
  let b300 = wr(b299, 300, 34) in
  let b301 = wr(b300, 301, 46) in
  let b302 = wr(b301, 302, 47) in
  let b303 = wr(b302, 303, 114) in
  let b304 = wr(b303, 304, 111) in
  let b305 = wr(b304, 305, 111) in
  let b306 = wr(b305, 306, 116) in
  let b307 = wr(b306, 307, 46) in
  let b308 = wr(b307, 308, 115) in
  let b309 = wr(b308, 309, 101) in
  let b310 = wr(b309, 310, 110) in
  let b311 = wr(b310, 311, 116) in
  let b312 = wr(b311, 312, 105) in
  let b313 = wr(b312, 313, 110) in
  let b314 = wr(b313, 314, 101) in
  let b315 = wr(b314, 315, 108) in
  let b316 = wr(b315, 316, 34) in
  let b317 = wr(b316, 317, 10) in
  record_test(b317, 11, 1, 318);

fn test_12(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 118) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 13) in
  let b31 = wr(b30, 31, 10) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 111) in
  let b34 = wr(b33, 34, 117) in
  let b35 = wr(b34, 35, 114) in
  let b36 = wr(b35, 36, 99) in
  let b37 = wr(b36, 37, 101) in
  let b38 = wr(b37, 38, 32) in
  let b39 = wr(b38, 39, 61) in
  let b40 = wr(b39, 40, 32) in
  let b41 = wr(b40, 41, 34) in
  let b42 = wr(b41, 42, 46) in
  let b43 = wr(b42, 43, 47) in
  let b44 = wr(b43, 44, 97) in
  let b45 = wr(b44, 45, 46) in
  let b46 = wr(b45, 46, 115) in
  let b47 = wr(b46, 47, 101) in
  let b48 = wr(b47, 48, 110) in
  let b49 = wr(b48, 49, 116) in
  let b50 = wr(b49, 50, 105) in
  let b51 = wr(b50, 51, 110) in
  let b52 = wr(b51, 52, 101) in
  let b53 = wr(b52, 53, 108) in
  let b54 = wr(b53, 54, 34) in
  let b55 = wr(b54, 55, 13) in
  let b56 = wr(b55, 56, 10) in
  record_test(b56, 12, 1, 57);

fn test_13(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 104) in
  let b6 = wr(b5, 6, 10) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 102) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 109) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 95) in
  let b19 = wr(b18, 19, 108) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 118) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 108) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 61) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 97) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 118) in
  let b31 = wr(b30, 31, 105) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 111) in
  let b34 = wr(b33, 34, 114) in
  let b35 = wr(b34, 35, 121) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 35) in
  let b39 = wr(b38, 39, 32) in
  let b40 = wr(b39, 40, 101) in
  let b41 = wr(b40, 41, 110) in
  let b42 = wr(b41, 42, 100) in
  let b43 = wr(b42, 43, 10) in
  let b44 = wr(b43, 44, 47) in
  let b45 = wr(b44, 45, 47) in
  let b46 = wr(b45, 46, 32) in
  let b47 = wr(b46, 47, 115) in
  let b48 = wr(b47, 48, 108) in
  let b49 = wr(b48, 49, 97) in
  let b50 = wr(b49, 50, 115) in
  let b51 = wr(b50, 51, 104) in
  let b52 = wr(b51, 52, 10) in
  let b53 = wr(b52, 53, 115) in
  let b54 = wr(b53, 54, 111) in
  let b55 = wr(b54, 55, 117) in
  let b56 = wr(b55, 56, 114) in
  let b57 = wr(b56, 57, 99) in
  let b58 = wr(b57, 58, 101) in
  let b59 = wr(b58, 59, 32) in
  let b60 = wr(b59, 60, 61) in
  let b61 = wr(b60, 61, 32) in
  let b62 = wr(b61, 62, 34) in
  let b63 = wr(b62, 63, 46) in
  let b64 = wr(b63, 64, 47) in
  let b65 = wr(b64, 65, 97) in
  let b66 = wr(b65, 66, 46) in
  let b67 = wr(b66, 67, 115) in
  let b68 = wr(b67, 68, 101) in
  let b69 = wr(b68, 69, 110) in
  let b70 = wr(b69, 70, 116) in
  let b71 = wr(b70, 71, 105) in
  let b72 = wr(b71, 72, 110) in
  let b73 = wr(b72, 73, 101) in
  let b74 = wr(b73, 74, 108) in
  let b75 = wr(b74, 75, 34) in
  let b76 = wr(b75, 76, 32) in
  let b77 = wr(b76, 77, 47) in
  let b78 = wr(b77, 78, 47) in
  let b79 = wr(b78, 79, 32) in
  let b80 = wr(b79, 80, 101) in
  let b81 = wr(b80, 81, 110) in
  let b82 = wr(b81, 82, 100) in
  let b83 = wr(b82, 83, 10) in
  record_test(b83, 13, 1, 84);

fn test_14(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 125) in
  let b9 = wr(b8, 9, 10) in
  let b10 = wr(b9, 10, 9) in
  let b11 = wr(b10, 11, 112) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 121) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 112) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 123) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 9) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 120) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 61) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 49) in
  let b32 = wr(b31, 32, 10) in
  let b33 = wr(b32, 33, 9) in
  let b34 = wr(b33, 34, 125) in
  let b35 = wr(b34, 35, 10) in
  record_test(b35, 14, 1, 36);

fn test_15(s:ints) -> ints =
  let b0 = wr(s, 0, 10) in
  let b1 = wr(b0, 1, 10) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 46) in
  let b13 = wr(b12, 13, 47) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 92) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 98) in
  let b18 = wr(b17, 18, 46) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 110) in
  let b22 = wr(b21, 22, 116) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 110) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 108) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 10) in
  let b29 = wr(b28, 29, 10) in
  record_test(b29, 15, 1, 30);

fn test_16(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 114) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 109) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 123) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 107) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 61) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 118) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 10) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 125) in
  let b39 = wr(b38, 39, 10) in
  let b40 = wr(b39, 40, 125) in
  let b41 = wr(b40, 41, 10) in
  record_test(b41, 16, 1, 42);

fn test_17(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 123) in
  let b6 = wr(b5, 6, 125) in
  let b7 = wr(b6, 7, 10) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 110) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 125) in
  let b19 = wr(b18, 19, 10) in
  let b20 = wr(b19, 20, 112) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 109) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 123) in
  let b28 = wr(b27, 28, 125) in
  record_test(b28, 17, 1, 29);

fn test_18(s:ints) -> ints =
  record_test(s, 18, 0, 0);

fn test_19(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 10) in
  let b4 = wr(b3, 4, 9) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 10) in
  record_test(b7, 19, 0, 8);

fn test_20(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 109) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 10) in
  record_test(b14, 20, 0, 15);

fn test_21(s:ints) -> ints =
  let b0 = wr(s, 0, 47) in
  let b1 = wr(b0, 1, 47) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 108) in
  let b6 = wr(b5, 6, 121) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 108) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 115) in
  let b12 = wr(b11, 12, 104) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 109) in
  let b17 = wr(b16, 17, 109) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 10) in
  record_test(b21, 21, 0, 22);

fn test_22(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 118) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 1) in
  record_test(b30, 22, 0, 31);

fn test_23(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 118) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 0) in
  record_test(b30, 23, 0, 31);

fn test_24(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 118) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 127) in
  record_test(b30, 24, 0, 31);

fn test_25(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 118) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 128) in
  record_test(b30, 25, 0, 31);

fn test_26(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 118) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 13) in
  let b31 = wr(b30, 31, 115) in
  let b32 = wr(b31, 32, 111) in
  let b33 = wr(b32, 33, 117) in
  let b34 = wr(b33, 34, 114) in
  let b35 = wr(b34, 35, 99) in
  let b36 = wr(b35, 36, 101) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 61) in
  let b39 = wr(b38, 39, 32) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 46) in
  let b42 = wr(b41, 42, 47) in
  let b43 = wr(b42, 43, 97) in
  let b44 = wr(b43, 44, 34) in
  record_test(b44, 26, 0, 45);

fn test_27(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 119) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 95) in
  let b8 = wr(b7, 8, 98) in
  let b9 = wr(b8, 9, 108) in
  let b10 = wr(b9, 10, 107) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 125) in
  record_test(b13, 27, 0, 14);

fn test_28(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 116) in
  let b23 = wr(b22, 23, 114) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 99) in
  let b26 = wr(b25, 26, 116) in
  let b27 = wr(b26, 27, 34) in
  record_test(b27, 28, 0, 28);

fn test_29(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 65) in
  let b22 = wr(b21, 22, 68) in
  let b23 = wr(b22, 23, 86) in
  let b24 = wr(b23, 24, 73) in
  let b25 = wr(b24, 25, 83) in
  let b26 = wr(b25, 26, 79) in
  let b27 = wr(b26, 27, 82) in
  let b28 = wr(b27, 28, 89) in
  let b29 = wr(b28, 29, 34) in
  record_test(b29, 29, 0, 30);

fn test_30(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 34) in
  record_test(b21, 30, 0, 22);

fn test_31(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 100) in
  let b22 = wr(b21, 22, 118) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 111) in
  let b26 = wr(b25, 26, 114) in
  let b27 = wr(b26, 27, 121) in
  record_test(b27, 31, 0, 28);

fn test_32(s:ints) -> ints =
  let b0 = wr(s, 0, 101) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 109) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 110) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 100) in
  let b23 = wr(b22, 23, 118) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 121) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 10) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 102) in
  let b34 = wr(b33, 34, 111) in
  let b35 = wr(b34, 35, 114) in
  let b36 = wr(b35, 36, 99) in
  let b37 = wr(b36, 37, 101) in
  let b38 = wr(b37, 38, 109) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 110) in
  let b41 = wr(b40, 41, 116) in
  let b42 = wr(b41, 42, 95) in
  let b43 = wr(b42, 43, 108) in
  let b44 = wr(b43, 44, 101) in
  let b45 = wr(b44, 45, 118) in
  let b46 = wr(b45, 46, 101) in
  let b47 = wr(b46, 47, 108) in
  let b48 = wr(b47, 48, 32) in
  let b49 = wr(b48, 49, 61) in
  let b50 = wr(b49, 50, 32) in
  let b51 = wr(b50, 51, 34) in
  let b52 = wr(b51, 52, 104) in
  let b53 = wr(b52, 53, 97) in
  let b54 = wr(b53, 54, 114) in
  let b55 = wr(b54, 55, 100) in
  let b56 = wr(b55, 56, 45) in
  let b57 = wr(b56, 57, 109) in
  let b58 = wr(b57, 58, 97) in
  let b59 = wr(b58, 59, 110) in
  let b60 = wr(b59, 60, 100) in
  let b61 = wr(b60, 61, 97) in
  let b62 = wr(b61, 62, 116) in
  let b63 = wr(b62, 63, 111) in
  let b64 = wr(b63, 64, 114) in
  let b65 = wr(b64, 65, 121) in
  let b66 = wr(b65, 66, 34) in
  record_test(b66, 32, 0, 67);

fn test_33(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 61) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 46) in
  let b11 = wr(b10, 11, 47) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 117) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 99) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 61) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 46) in
  let b26 = wr(b25, 26, 47) in
  let b27 = wr(b26, 27, 98) in
  let b28 = wr(b27, 28, 34) in
  record_test(b28, 33, 0, 29);

fn test_34(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 61) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 34) in
  record_test(b10, 34, 0, 11);

fn test_35(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 61) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 117) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 114) in
  let b15 = wr(b14, 15, 109) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 100) in
  record_test(b21, 35, 0, 22);

fn test_36(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 123) in
  let b6 = wr(b5, 6, 125) in
  let b7 = wr(b6, 7, 10) in
  let b8 = wr(b7, 8, 116) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 115) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 123) in
  let b14 = wr(b13, 14, 125) in
  record_test(b14, 36, 0, 15);

fn test_37(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 108) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 110) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 108) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 123) in
  let b22 = wr(b21, 22, 125) in
  record_test(b22, 37, 0, 23);

fn test_38(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 125) in
  let b9 = wr(b8, 9, 10) in
  let b10 = wr(b9, 10, 112) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 109) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 125) in
  record_test(b18, 38, 0, 19);

fn test_39(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 125) in
  record_test(b8, 39, 0, 9);

fn test_40(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 98) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 123) in
  let b16 = wr(b15, 16, 125) in
  record_test(b16, 40, 0, 17);

fn test_41(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  record_test(b11, 41, 0, 12);

fn test_42(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 98) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 100) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 125) in
  record_test(b12, 42, 0, 13);

fn test_43(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 61) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 49) in
  let b20 = wr(b19, 20, 10) in
  record_test(b20, 43, 0, 21);

fn run_batch_0(s:ints) -> ints =
  let t0 = test_0(s) in
  let t1 = test_1(t0) in
  let t2 = test_2(t1) in
  let t3 = test_3(t2) in
  let t4 = test_4(t3) in
  let t5 = test_5(t4) in
  let t6 = test_6(t5) in
  let t7 = test_7(t6) in
  let t8 = test_8(t7) in
  let t9 = test_9(t8) in
  test_10(t9);

fn run_batch_1(s:ints) -> ints =
  let t11 = test_11(s) in
  let t12 = test_12(t11) in
  let t13 = test_13(t12) in
  let t14 = test_14(t13) in
  let t15 = test_15(t14) in
  let t16 = test_16(t15) in
  let t17 = test_17(t16) in
  let t18 = test_18(t17) in
  let t19 = test_19(t18) in
  let t20 = test_20(t19) in
  test_21(t20);

fn run_batch_2(s:ints) -> ints =
  let t22 = test_22(s) in
  let t23 = test_23(t22) in
  let t24 = test_24(t23) in
  let t25 = test_25(t24) in
  let t26 = test_26(t25) in
  let t27 = test_27(t26) in
  let t28 = test_28(t27) in
  let t29 = test_29(t28) in
  let t30 = test_30(t29) in
  let t31 = test_31(t30) in
  test_32(t31);

fn run_batch_3(s:ints) -> ints =
  let t33 = test_33(s) in
  let t34 = test_34(t33) in
  let t35 = test_35(t34) in
  let t36 = test_36(t35) in
  let t37 = test_37(t36) in
  let t38 = test_38(t37) in
  let t39 = test_39(t38) in
  let t40 = test_40(t39) in
  let t41 = test_41(t40) in
  let t42 = test_42(t41) in
  test_43(t42);


fn main(s:ints) -> ints =
  let h0 = wr(s, 7936, 0) in
  let h1 = wr(h0, 7937, 0) in
  let h2 = wr(h1, 7938, 44) in
  let h3 = wr(h2, 7939, 999) in
  let h4 = wr(h3, 7940, 1) in
  let h5 = wr(h4, 7941, 1) in
  let h6 = wr(h5, 7942, 1) in
  let h7 = wr(h6, 7943, 1397642316) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
