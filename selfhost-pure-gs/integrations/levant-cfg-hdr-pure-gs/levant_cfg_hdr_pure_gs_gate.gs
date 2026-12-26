// Standalone pure-GS zero-libc HashiCorp Levant Nomad template HCL validator
// Subsystem: selfhost-pure-gs/integrations/levant-cfg-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1039  parser state scalars
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x4C564E54)
//   7944..7987  per-test pass flags (44 tests)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn is_dig(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

// 0: job        (3,  blk 1, singleton)
// 1: group      (5,  blk 1)
// 2: task       (4,  blk 1)
// 3: template   (8,  blk 0)
// 4: count      (5,  uint scalar, singleton)
// 5: resources  (9,  blk 0, singleton)
// 6: meta       (4,  blk 0, singleton)
// 7: constraint (10, blk 0)
// 8: affinities (10, blk 0)
// 9: update     (6,  blk 0, singleton)
fn match_key(s:ints, ks:int, kl:int) -> int =
  let c0 = rd(s, ks) in
  let c1 = kl > 1 ? rd(s, ks + 1) : 0 in
  let c2 = kl > 2 ? rd(s, ks + 2) : 0 in
  let c3 = kl > 3 ? rd(s, ks + 3) : 0 in
  let c4 = kl > 4 ? rd(s, ks + 4) : 0 in
  let c5 = kl > 5 ? rd(s, ks + 5) : 0 in
  let c6 = kl > 6 ? rd(s, ks + 6) : 0 in
  let c7 = kl > 7 ? rd(s, ks + 7) : 0 in
  let c8 = kl > 8 ? rd(s, ks + 8) : 0 in
  let c9 = kl > 9 ? rd(s, ks + 9) : 0 in
  (kl == 3 && c0 == 106 && c1 == 111 && c2 == 98) ? 0 :
  (kl == 5 && c0 == 103 && c1 == 114 && c2 == 111 && c3 == 117 && c4 == 112) ? 1 :
  (kl == 4 && c0 == 116 && c1 == 97 && c2 == 115 && c3 == 107) ? 2 :
  (kl == 8 && c0 == 116 && c1 == 101 && c2 == 109 && c3 == 112 && c4 == 108 && c5 == 97 && c6 == 116 && c7 == 101) ? 3 :
  (kl == 5 && c0 == 99 && c1 == 111 && c2 == 117 && c3 == 110 && c4 == 116) ? 4 :
  (kl == 9 && c0 == 114 && c1 == 101 && c2 == 115 && c3 == 111 && c4 == 117 && c5 == 114 && c6 == 99 && c7 == 101 && c8 == 115) ? 5 :
  (kl == 4 && c0 == 109 && c1 == 101 && c2 == 116 && c3 == 97) ? 6 :
  (kl == 10 && c0 == 99 && c1 == 111 && c2 == 110 && c3 == 115 && c4 == 116 && c5 == 114 && c6 == 97 && c7 == 105 && c8 == 110 && c9 == 116) ? 7 :
  (kl == 10 && c0 == 97 && c1 == 102 && c2 == 102 && c3 == 105 && c4 == 110 && c5 == 105 && c6 == 116 && c7 == 105 && c8 == 101 && c9 == 115) ? 8 :
  (kl == 6 && c0 == 117 && c1 == 112 && c2 == 100 && c3 == 97 && c4 == 116 && c5 == 101) ? 9 : -1;

fn singleton_bit(kid:int) -> int =
  kid == 0 ? 1 :
  kid == 4 ? 2 :
  kid == 5 ? 4 :
  kid == 6 ? 8 :
  kid == 9 ? 16 : 0;

fn lbl_need(kid:int) -> int = (kid == 0 || kid == 1 || kid == 2) ? 1 : 0;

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

  let bad_ctrl = is_ctrl(b) in
  let bad_cr = (pcr == 1 && b != 10) ? 1 : 0 in

  let mk = st == 3 ? match_key(s, ks, kl) : -1 in
  let sbit = singleton_bit(mk) in
  let mdup = (mk >= 0 && sbit != 0 && (smask & sbit) != 0) ? 1 : 0 in
  let mneed = lbl_need(mk) in
  let cneed = lbl_need(kid) in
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
        (b == 61 && mk != 4) ? 14 :
        (b == 123 && (mk == 4 || mneed != 0)) ? 15 :
        (b == 34 && (mk == 4 || mneed == 0)) ? 16 : 0
      ) : 17
    ) :
    st == 4 ? (
      is_ws(b) == 1 ? 0 :
      b == 61 ? (kid == 4 ? 0 : 18) :
      b == 34 ? (kid != 4 && lcnt < cneed ? 0 : 19) :
      b == 123 ? (kid != 4 && lcnt == cneed ? 0 : 20) : 21
    ) :
    st == 5 ? (
      is_ws(b) == 1 ? 0 :
      is_dig(b) == 1 ? 0 : 22
    ) :
    st == 6 ? (
      is_dig(b) == 1 ? 0 :
      (b == 10 || is_ws(b) == 1 || b == 35 || b == 47) ? 0 : 23
    ) :
    st == 7 ? (
      b == 10 ? 24 :
      b == 34 ? (sl == 0 ? 25 : 0) : 0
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
    st == 5 ? (is_ws(b) == 1 ? 5 : 6) :
    st == 6 ? (is_dig(b) == 1 ? 6 : b == 10 ? 0 : is_ws(b) == 1 ? 9 : b == 35 ? 1 : 2) :
    st == 7 ? (b == 92 ? 8 : b == 34 ? 4 : 7) :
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
    (st == 7 && b == 34 && sl > 0 && kid != 4) ? lcnt + 1 : lcnt
  in
  let nsl =
    ((st == 3 || st == 4) && b == 34) ? 0 :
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
  wr(w9, 1034, next_pcr);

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
  let r = (n <= 0 || n > 1024) ? wr(z10, 1025, 1) : iterate(step_byte, n, z10, 0) in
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
    (st == 0 || st == 1 || st == 6 || st == 9)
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
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 51) in
  record_test(b8, 0, 1, 9);

fn test_1(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 48) in
  record_test(b8, 1, 1, 9);

fn test_2(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 50) in
  let b10 = wr(b9, 10, 56) in
  record_test(b10, 2, 1, 11);

fn test_3(s:ints) -> ints =
  let b0 = wr(s, 0, 106) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 98) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 34) in
  let b5 = wr(b4, 5, 119) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 98) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 116) in
  let b17 = wr(b16, 17, 97) in
  let b18 = wr(b17, 18, 99) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 110) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 114) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 61) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 91) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 100) in
  let b31 = wr(b30, 31, 99) in
  let b32 = wr(b31, 32, 49) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 93) in
  let b35 = wr(b34, 35, 10) in
  let b36 = wr(b35, 36, 125) in
  let b37 = wr(b36, 37, 10) in
  record_test(b37, 3, 1, 38);

fn test_4(s:ints) -> ints =
  let b0 = wr(s, 0, 103) in
  let b1 = wr(b0, 1, 114) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 10) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 99) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 117) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 61) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 50) in
  let b25 = wr(b24, 25, 10) in
  let b26 = wr(b25, 26, 125) in
  let b27 = wr(b26, 27, 10) in
  record_test(b27, 4, 1, 28);

fn test_5(s:ints) -> ints =
  let b0 = wr(s, 0, 103) in
  let b1 = wr(b0, 1, 114) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 103) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 125) in
  let b13 = wr(b12, 13, 10) in
  let b14 = wr(b13, 14, 103) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 117) in
  let b18 = wr(b17, 18, 112) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 103) in
  let b22 = wr(b21, 22, 50) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 123) in
  let b26 = wr(b25, 26, 125) in
  record_test(b26, 5, 1, 27);

fn test_6(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 107) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 115) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 118) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 123) in
  let b15 = wr(b14, 15, 10) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 100) in
  let b19 = wr(b18, 19, 114) in
  let b20 = wr(b19, 20, 105) in
  let b21 = wr(b20, 21, 118) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 114) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 61) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 100) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 99) in
  let b31 = wr(b30, 31, 107) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 10) in
  let b36 = wr(b35, 36, 125) in
  let b37 = wr(b36, 37, 10) in
  record_test(b37, 6, 1, 38);

fn test_7(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 107) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 49) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 107) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 50) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 123) in
  let b24 = wr(b23, 24, 125) in
  record_test(b24, 7, 1, 25);

fn test_8(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 109) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 10) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 104) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 108) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 111) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 10) in
  let b28 = wr(b27, 28, 125) in
  let b29 = wr(b28, 29, 10) in
  record_test(b29, 8, 1, 30);

fn test_9(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 109) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 109) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 97) in
  let b18 = wr(b17, 18, 116) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 123) in
  let b22 = wr(b21, 22, 125) in
  record_test(b22, 9, 1, 23);

fn test_10(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 117) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 53) in
  let b21 = wr(b20, 21, 48) in
  let b22 = wr(b21, 22, 48) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 109) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 109) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 114) in
  let b31 = wr(b30, 31, 121) in
  let b32 = wr(b31, 32, 32) in
  let b33 = wr(b32, 33, 61) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 50) in
  let b36 = wr(b35, 36, 53) in
  let b37 = wr(b36, 37, 54) in
  let b38 = wr(b37, 38, 10) in
  let b39 = wr(b38, 39, 125) in
  let b40 = wr(b39, 40, 10) in
  record_test(b40, 10, 1, 41);

fn test_11(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 123) in
  let b6 = wr(b5, 6, 10) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 118) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 61) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 112) in
  let b17 = wr(b16, 17, 114) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 10) in
  let b22 = wr(b21, 22, 125) in
  let b23 = wr(b22, 23, 10) in
  record_test(b23, 11, 1, 24);

fn test_12(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 115) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 105) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 116) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 105) in
  let b20 = wr(b19, 20, 98) in
  let b21 = wr(b20, 21, 117) in
  let b22 = wr(b21, 22, 116) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 61) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 10) in
  let b30 = wr(b29, 30, 125) in
  let b31 = wr(b30, 31, 10) in
  record_test(b31, 12, 1, 32);

fn test_13(s:ints) -> ints =
  let b0 = wr(s, 0, 97) in
  let b1 = wr(b0, 1, 102) in
  let b2 = wr(b1, 2, 102) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 105) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 115) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 119) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 103) in
  let b19 = wr(b18, 19, 104) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 61) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 53) in
  let b25 = wr(b24, 25, 48) in
  let b26 = wr(b25, 26, 10) in
  let b27 = wr(b26, 27, 125) in
  let b28 = wr(b27, 28, 10) in
  record_test(b28, 13, 1, 29);

fn test_14(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 112) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 10) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 109) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 120) in
  let b14 = wr(b13, 14, 95) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 114) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 108) in
  let b20 = wr(b19, 20, 108) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 108) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 61) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 49) in
  let b27 = wr(b26, 27, 10) in
  let b28 = wr(b27, 28, 125) in
  let b29 = wr(b28, 29, 10) in
  record_test(b29, 14, 1, 30);

fn test_15(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 76) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 118) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 78) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 109) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 109) in
  let b18 = wr(b17, 18, 112) in
  let b19 = wr(b18, 19, 108) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 99) in
  let b25 = wr(b24, 25, 111) in
  let b26 = wr(b25, 26, 117) in
  let b27 = wr(b26, 27, 110) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 61) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 50) in
  let b33 = wr(b32, 33, 10) in
  let b34 = wr(b33, 34, 106) in
  let b35 = wr(b34, 35, 111) in
  let b36 = wr(b35, 36, 98) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 120) in
  let b41 = wr(b40, 41, 97) in
  let b42 = wr(b41, 42, 109) in
  let b43 = wr(b42, 43, 112) in
  let b44 = wr(b43, 44, 108) in
  let b45 = wr(b44, 45, 101) in
  let b46 = wr(b45, 46, 34) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 123) in
  let b49 = wr(b48, 49, 10) in
  let b50 = wr(b49, 50, 32) in
  let b51 = wr(b50, 51, 32) in
  let b52 = wr(b51, 52, 103) in
  let b53 = wr(b52, 53, 114) in
  let b54 = wr(b53, 54, 111) in
  let b55 = wr(b54, 55, 117) in
  let b56 = wr(b55, 56, 112) in
  let b57 = wr(b56, 57, 32) in
  let b58 = wr(b57, 58, 34) in
  let b59 = wr(b58, 59, 99) in
  let b60 = wr(b59, 60, 97) in
  let b61 = wr(b60, 61, 99) in
  let b62 = wr(b61, 62, 104) in
  let b63 = wr(b62, 63, 101) in
  let b64 = wr(b63, 64, 34) in
  let b65 = wr(b64, 65, 32) in
  let b66 = wr(b65, 66, 123) in
  let b67 = wr(b66, 67, 10) in
  let b68 = wr(b67, 68, 32) in
  let b69 = wr(b68, 69, 32) in
  let b70 = wr(b69, 70, 32) in
  let b71 = wr(b70, 71, 32) in
  let b72 = wr(b71, 72, 116) in
  let b73 = wr(b72, 73, 97) in
  let b74 = wr(b73, 74, 115) in
  let b75 = wr(b74, 75, 107) in
  let b76 = wr(b75, 76, 32) in
  let b77 = wr(b76, 77, 34) in
  let b78 = wr(b77, 78, 114) in
  let b79 = wr(b78, 79, 101) in
  let b80 = wr(b79, 80, 100) in
  let b81 = wr(b80, 81, 105) in
  let b82 = wr(b81, 82, 115) in
  let b83 = wr(b82, 83, 34) in
  let b84 = wr(b83, 84, 32) in
  let b85 = wr(b84, 85, 123) in
  let b86 = wr(b85, 86, 10) in
  let b87 = wr(b86, 87, 32) in
  let b88 = wr(b87, 88, 32) in
  let b89 = wr(b88, 89, 32) in
  let b90 = wr(b89, 90, 32) in
  let b91 = wr(b90, 91, 32) in
  let b92 = wr(b91, 92, 32) in
  let b93 = wr(b92, 93, 100) in
  let b94 = wr(b93, 94, 114) in
  let b95 = wr(b94, 95, 105) in
  let b96 = wr(b95, 96, 118) in
  let b97 = wr(b96, 97, 101) in
  let b98 = wr(b97, 98, 114) in
  let b99 = wr(b98, 99, 32) in
  let b100 = wr(b99, 100, 61) in
  let b101 = wr(b100, 101, 32) in
  let b102 = wr(b101, 102, 34) in
  let b103 = wr(b102, 103, 100) in
  let b104 = wr(b103, 104, 111) in
  let b105 = wr(b104, 105, 99) in
  let b106 = wr(b105, 106, 107) in
  let b107 = wr(b106, 107, 101) in
  let b108 = wr(b107, 108, 114) in
  let b109 = wr(b108, 109, 34) in
  let b110 = wr(b109, 110, 10) in
  let b111 = wr(b110, 111, 32) in
  let b112 = wr(b111, 112, 32) in
  let b113 = wr(b112, 113, 32) in
  let b114 = wr(b113, 114, 32) in
  let b115 = wr(b114, 115, 125) in
  let b116 = wr(b115, 116, 10) in
  let b117 = wr(b116, 117, 32) in
  let b118 = wr(b117, 118, 32) in
  let b119 = wr(b118, 119, 125) in
  let b120 = wr(b119, 120, 10) in
  let b121 = wr(b120, 121, 125) in
  let b122 = wr(b121, 122, 10) in
  let b123 = wr(b122, 123, 114) in
  let b124 = wr(b123, 124, 101) in
  let b125 = wr(b124, 125, 115) in
  let b126 = wr(b125, 126, 111) in
  let b127 = wr(b126, 127, 117) in
  let b128 = wr(b127, 128, 114) in
  let b129 = wr(b128, 129, 99) in
  let b130 = wr(b129, 130, 101) in
  let b131 = wr(b130, 131, 115) in
  let b132 = wr(b131, 132, 32) in
  let b133 = wr(b132, 133, 123) in
  let b134 = wr(b133, 134, 32) in
  let b135 = wr(b134, 135, 99) in
  let b136 = wr(b135, 136, 112) in
  let b137 = wr(b136, 137, 117) in
  let b138 = wr(b137, 138, 32) in
  let b139 = wr(b138, 139, 61) in
  let b140 = wr(b139, 140, 32) in
  let b141 = wr(b140, 141, 50) in
  let b142 = wr(b141, 142, 48) in
  let b143 = wr(b142, 143, 48) in
  let b144 = wr(b143, 144, 32) in
  let b145 = wr(b144, 145, 125) in
  let b146 = wr(b145, 146, 10) in
  let b147 = wr(b146, 147, 109) in
  let b148 = wr(b147, 148, 101) in
  let b149 = wr(b148, 149, 116) in
  let b150 = wr(b149, 150, 97) in
  let b151 = wr(b150, 151, 32) in
  let b152 = wr(b151, 152, 123) in
  let b153 = wr(b152, 153, 32) in
  let b154 = wr(b153, 154, 111) in
  let b155 = wr(b154, 155, 119) in
  let b156 = wr(b155, 156, 110) in
  let b157 = wr(b156, 157, 101) in
  let b158 = wr(b157, 158, 114) in
  let b159 = wr(b158, 159, 32) in
  let b160 = wr(b159, 160, 61) in
  let b161 = wr(b160, 161, 32) in
  let b162 = wr(b161, 162, 34) in
  let b163 = wr(b162, 163, 111) in
  let b164 = wr(b163, 164, 112) in
  let b165 = wr(b164, 165, 115) in
  let b166 = wr(b165, 166, 34) in
  let b167 = wr(b166, 167, 32) in
  let b168 = wr(b167, 168, 125) in
  let b169 = wr(b168, 169, 10) in
  let b170 = wr(b169, 170, 99) in
  let b171 = wr(b170, 171, 111) in
  let b172 = wr(b171, 172, 110) in
  let b173 = wr(b172, 173, 115) in
  let b174 = wr(b173, 174, 116) in
  let b175 = wr(b174, 175, 114) in
  let b176 = wr(b175, 176, 97) in
  let b177 = wr(b176, 177, 105) in
  let b178 = wr(b177, 178, 110) in
  let b179 = wr(b178, 179, 116) in
  let b180 = wr(b179, 180, 32) in
  let b181 = wr(b180, 181, 123) in
  let b182 = wr(b181, 182, 125) in
  let b183 = wr(b182, 183, 10) in
  let b184 = wr(b183, 184, 97) in
  let b185 = wr(b184, 185, 102) in
  let b186 = wr(b185, 186, 102) in
  let b187 = wr(b186, 187, 105) in
  let b188 = wr(b187, 188, 110) in
  let b189 = wr(b188, 189, 105) in
  let b190 = wr(b189, 190, 116) in
  let b191 = wr(b190, 191, 105) in
  let b192 = wr(b191, 192, 101) in
  let b193 = wr(b192, 193, 115) in
  let b194 = wr(b193, 194, 32) in
  let b195 = wr(b194, 195, 123) in
  let b196 = wr(b195, 196, 125) in
  let b197 = wr(b196, 197, 10) in
  let b198 = wr(b197, 198, 117) in
  let b199 = wr(b198, 199, 112) in
  let b200 = wr(b199, 200, 100) in
  let b201 = wr(b200, 201, 97) in
  let b202 = wr(b201, 202, 116) in
  let b203 = wr(b202, 203, 101) in
  let b204 = wr(b203, 204, 32) in
  let b205 = wr(b204, 205, 123) in
  let b206 = wr(b205, 206, 32) in
  let b207 = wr(b206, 207, 115) in
  let b208 = wr(b207, 208, 116) in
  let b209 = wr(b208, 209, 97) in
  let b210 = wr(b209, 210, 103) in
  let b211 = wr(b210, 211, 103) in
  let b212 = wr(b211, 212, 101) in
  let b213 = wr(b212, 213, 114) in
  let b214 = wr(b213, 214, 32) in
  let b215 = wr(b214, 215, 61) in
  let b216 = wr(b215, 216, 32) in
  let b217 = wr(b216, 217, 34) in
  let b218 = wr(b217, 218, 49) in
  let b219 = wr(b218, 219, 48) in
  let b220 = wr(b219, 220, 115) in
  let b221 = wr(b220, 221, 34) in
  let b222 = wr(b221, 222, 32) in
  let b223 = wr(b222, 223, 125) in
  let b224 = wr(b223, 224, 10) in
  record_test(b224, 15, 1, 225);

fn test_16(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 13) in
  let b10 = wr(b9, 10, 10) in
  let b11 = wr(b10, 11, 117) in
  let b12 = wr(b11, 12, 112) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 123) in
  let b19 = wr(b18, 19, 125) in
  let b20 = wr(b19, 20, 13) in
  let b21 = wr(b20, 21, 10) in
  record_test(b21, 16, 1, 22);

fn test_17(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 104) in
  let b6 = wr(b5, 6, 10) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 117) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 61) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 52) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 35) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 105) in
  let b23 = wr(b22, 23, 108) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 103) in
  let b27 = wr(b26, 27, 10) in
  let b28 = wr(b27, 28, 47) in
  let b29 = wr(b28, 29, 47) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 115) in
  let b32 = wr(b31, 32, 108) in
  let b33 = wr(b32, 33, 97) in
  let b34 = wr(b33, 34, 115) in
  let b35 = wr(b34, 35, 104) in
  let b36 = wr(b35, 36, 10) in
  let b37 = wr(b36, 37, 109) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 116) in
  let b40 = wr(b39, 40, 97) in
  let b41 = wr(b40, 41, 32) in
  let b42 = wr(b41, 42, 123) in
  let b43 = wr(b42, 43, 125) in
  let b44 = wr(b43, 44, 32) in
  let b45 = wr(b44, 45, 47) in
  let b46 = wr(b45, 46, 47) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 101) in
  let b49 = wr(b48, 49, 110) in
  let b50 = wr(b49, 50, 100) in
  let b51 = wr(b50, 51, 10) in
  record_test(b51, 17, 1, 52);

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
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 1) in
  record_test(b9, 22, 0, 10);

fn test_23(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 0) in
  record_test(b9, 23, 0, 10);

fn test_24(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 127) in
  record_test(b9, 24, 0, 10);

fn test_25(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 128) in
  record_test(b9, 25, 0, 10);

fn test_26(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 13) in
  let b10 = wr(b9, 10, 109) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 123) in
  let b16 = wr(b15, 16, 125) in
  record_test(b16, 26, 0, 17);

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
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 45) in
  let b9 = wr(b8, 9, 49) in
  record_test(b9, 28, 0, 10);

fn test_29(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 98) in
  let b10 = wr(b9, 10, 99) in
  record_test(b10, 29, 0, 11);

fn test_30(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 51) in
  let b10 = wr(b9, 10, 34) in
  record_test(b10, 30, 0, 11);

fn test_31(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 10) in
  let b10 = wr(b9, 10, 99) in
  let b11 = wr(b10, 11, 111) in
  let b12 = wr(b11, 12, 117) in
  let b13 = wr(b12, 13, 110) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 50) in
  record_test(b18, 31, 0, 19);

fn test_32(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 120) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 114) in
  let b14 = wr(b13, 14, 97) in
  record_test(b14, 32, 0, 15);

fn test_33(s:ints) -> ints =
  let b0 = wr(s, 0, 106) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 98) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 34) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 123) in
  let b9 = wr(b8, 9, 125) in
  let b10 = wr(b9, 10, 10) in
  let b11 = wr(b10, 11, 106) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 98) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 98) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 123) in
  let b20 = wr(b19, 20, 125) in
  record_test(b20, 33, 0, 21);

fn test_34(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 114) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 117) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 99) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 123) in
  let b24 = wr(b23, 24, 125) in
  record_test(b24, 34, 0, 25);

fn test_35(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 123) in
  let b6 = wr(b5, 6, 125) in
  let b7 = wr(b6, 7, 10) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 116) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 123) in
  let b14 = wr(b13, 14, 125) in
  record_test(b14, 35, 0, 15);

fn test_36(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 112) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 125) in
  let b9 = wr(b8, 9, 10) in
  let b10 = wr(b9, 10, 117) in
  let b11 = wr(b10, 11, 112) in
  let b12 = wr(b11, 12, 100) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 125) in
  record_test(b18, 36, 0, 19);

fn test_37(s:ints) -> ints =
  let b0 = wr(s, 0, 106) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 98) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 123) in
  let b5 = wr(b4, 5, 125) in
  record_test(b5, 37, 0, 6);

fn test_38(s:ints) -> ints =
  let b0 = wr(s, 0, 106) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 98) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 34) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 98) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 125) in
  record_test(b13, 38, 0, 14);

fn test_39(s:ints) -> ints =
  let b0 = wr(s, 0, 103) in
  let b1 = wr(b0, 1, 114) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 34) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  record_test(b10, 39, 0, 11);

fn test_40(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 107) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 123) in
  let b6 = wr(b5, 6, 125) in
  record_test(b6, 40, 0, 7);

fn test_41(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 98) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 100) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 125) in
  record_test(b12, 41, 0, 13);

fn test_42(s:ints) -> ints =
  let b0 = wr(s, 0, 106) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 98) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 34) in
  let b5 = wr(b4, 5, 119) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 98) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 120) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 61) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 49) in
  let b19 = wr(b18, 19, 10) in
  record_test(b19, 42, 0, 20);

fn test_43(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 61) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 49) in
  let b9 = wr(b8, 9, 10) in
  let b10 = wr(b9, 10, 125) in
  record_test(b10, 43, 0, 11);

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
  let h7 = wr(h6, 7943, 1280724564) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
