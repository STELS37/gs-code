// Standalone pure-GS zero-libc Terraform override.tf HCL2 validator
// Subsystem: selfhost-pure-gs/integrations/tf-override-hcl-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1039  parser state scalars
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x54464F56)
//   7944..7987  per-test pass flags (44 tests)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

// 0: terraform (9, 0 labels, singleton)
// 1: provider  (8, 1 label)
// 2: resource  (8, 2 labels)
// 3: data      (4, 2 labels)
// 4: module    (6, 1 label)
// 5: variable  (8, 1 label)
// 6: output    (6, 1 label)
// 7: locals    (6, 0 labels)
fn match_blk(s:ints, ks:int, kl:int) -> int =
  let c0 = rd(s, ks) in
  let c1 = kl > 1 ? rd(s, ks + 1) : 0 in
  let c2 = kl > 2 ? rd(s, ks + 2) : 0 in
  let c3 = kl > 3 ? rd(s, ks + 3) : 0 in
  let c4 = kl > 4 ? rd(s, ks + 4) : 0 in
  let c5 = kl > 5 ? rd(s, ks + 5) : 0 in
  let c6 = kl > 6 ? rd(s, ks + 6) : 0 in
  let c7 = kl > 7 ? rd(s, ks + 7) : 0 in
  let c8 = kl > 8 ? rd(s, ks + 8) : 0 in
  (kl == 9 && c0 == 116 && c1 == 101 && c2 == 114 && c3 == 114 && c4 == 97 && c5 == 102 && c6 == 111 && c7 == 114 && c8 == 109) ? 0 :
  (kl == 8 && c0 == 112 && c1 == 114 && c2 == 111 && c3 == 118 && c4 == 105 && c5 == 100 && c6 == 101 && c7 == 114) ? 1 :
  (kl == 8 && c0 == 114 && c1 == 101 && c2 == 115 && c3 == 111 && c4 == 117 && c5 == 114 && c6 == 99 && c7 == 101) ? 2 :
  (kl == 4 && c0 == 100 && c1 == 97 && c2 == 116 && c3 == 97) ? 3 :
  (kl == 6 && c0 == 109 && c1 == 111 && c2 == 100 && c3 == 117 && c4 == 108 && c5 == 101) ? 4 :
  (kl == 8 && c0 == 118 && c1 == 97 && c2 == 114 && c3 == 105 && c4 == 97 && c5 == 98 && c6 == 108 && c7 == 101) ? 5 :
  (kl == 6 && c0 == 111 && c1 == 117 && c2 == 116 && c3 == 112 && c4 == 117 && c5 == 116) ? 6 :
  (kl == 6 && c0 == 108 && c1 == 111 && c2 == 99 && c3 == 97 && c4 == 108 && c5 == 115) ? 7 : -1;

fn lbl_need(bid:int) -> int =
  (bid == 2 || bid == 3) ? 2 :
  (bid == 1 || bid == 4 || bid == 5 || bid == 6) ? 1 : 0;

fn step_byte(s:ints, i:int, ctx:int) -> ints =
  let b = rd(s, i) in
  let st = rd(s, 1024) in
  let err = rd(s, 1025) in
  let depth = rd(s, 1026) in
  let tseen = rd(s, 1027) in
  let ntop = rd(s, 1028) in
  let ks = rd(s, 1029) in
  let kl = rd(s, 1030) in
  let bid = rd(s, 1031) in
  let lcnt = rd(s, 1032) in
  let sl = rd(s, 1033) in
  let pcr = rd(s, 1034) in

  let bad_ctrl = is_ctrl(b) in
  let bad_cr = (pcr == 1 && b != 10) ? 1 : 0 in

  let mb = st == 3 ? match_blk(s, ks, kl) : -1 in
  let mb_dup = (mb == 0 && tseen == 1) ? 1 : 0 in
  let mb_need = lbl_need(mb) in
  let cur_need = lbl_need(bid) in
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
      (is_ws(b) == 1 || b == 123 || b == 34) ? (
        mb < 0 ? 12 :
        mb_dup == 1 ? 13 :
        (b == 123 && mb_need != 0) ? 14 :
        (b == 34 && mb_need == 0) ? 15 : 0
      ) : 16
    ) :
    st == 4 ? (
      is_ws(b) == 1 ? 0 :
      b == 34 ? (lcnt < cur_need ? 0 : 17) :
      b == 123 ? (lcnt == cur_need ? 0 : 18) : 19
    ) :
    st == 7 ? (
      b == 10 ? 20 :
      b == 34 ? (sl == 0 ? 21 : 0) : 0
    ) :
    st == 8 ? (b == 10 ? 22 : 0) :
    st == 11 ? 0 :
    st == 12 ? (b == 10 ? 23 : 0) :
    st == 13 ? (b == 10 ? 24 : 0) : 0
  in

  let nst =
    nerr != 0 ? 15 :
    b == 13 ? st :
    st == 0 ? (b == 10 || is_ws(b) == 1 ? 0 : b == 35 ? 1 : b == 47 ? 2 : 3) :
    st == 1 ? (b == 10 ? 0 : 1) :
    st == 16 ? (b == 10 ? 11 : 16) :
    st == 2 ? 1 :
    st == 14 ? 16 :
    st == 3 ? (is_id(b) == 1 ? 3 : is_ws(b) == 1 ? 4 : b == 34 ? 7 : 11) :
    st == 4 ? (is_ws(b) == 1 ? 4 : b == 34 ? 7 : 11) :
    st == 7 ? (b == 92 ? 8 : b == 34 ? 4 : 7) :
    st == 8 ? 7 :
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

  let ntseen = (nerr == 0 && st == 3 && is_id(b) == 0 && b != 13 && mb == 0) ? 1 : tseen in
  let nntop = (nerr == 0 && st == 3 && is_id(b) == 0 && b != 13 && mb >= 0) ? ntop + 1 : ntop in
  let nks = (st == 0 && is_id(b) == 1) ? i : ks in
  let nkl = (st == 0 && is_id(b) == 1) ? 1 : (st == 3 && is_id(b) == 1) ? kl + 1 : kl in
  let nbid = (st == 3 && is_id(b) == 0 && b != 13 && mb >= 0) ? mb : bid in
  let nlcnt =
    (st == 3 && is_id(b) == 0 && b != 13 && mb >= 0) ? 0 :
    (st == 7 && b == 34 && sl > 0) ? lcnt + 1 : lcnt
  in
  let nsl =
    ((st == 3 || st == 4) && b == 34) ? 0 :
    (st == 7 && b != 34 && b != 92 && b != 10) ? sl + 1 :
    st == 8 ? sl + 1 : sl
  in

  let w0 = wr(s, 1024, nst) in
  let w1 = wr(w0, 1025, nerr) in
  let w2 = wr(w1, 1026, ndepth) in
  let w3 = wr(w2, 1027, ntseen) in
  let w4 = wr(w3, 1028, nntop) in
  let w5 = wr(w4, 1029, nks) in
  let w6 = wr(w5, 1030, nkl) in
  let w7 = wr(w6, 1031, nbid) in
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
    (st == 0 || st == 1)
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
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 113) in
  let b15 = wr(b14, 15, 117) in
  let b16 = wr(b15, 16, 105) in
  let b17 = wr(b16, 17, 114) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 95) in
  let b21 = wr(b20, 21, 118) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 114) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 105) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 110) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 61) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 62) in
  let b33 = wr(b32, 33, 61) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 49) in
  let b36 = wr(b35, 36, 46) in
  let b37 = wr(b36, 37, 53) in
  let b38 = wr(b37, 38, 46) in
  let b39 = wr(b38, 39, 48) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 32) in
  let b42 = wr(b41, 42, 125) in
  record_test(b42, 0, 1, 43);

fn test_1(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 99) in
  let b17 = wr(b16, 17, 107) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 100) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 108) in
  let b24 = wr(b23, 24, 111) in
  let b25 = wr(b24, 25, 99) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 108) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 123) in
  let b31 = wr(b30, 31, 125) in
  let b32 = wr(b31, 32, 10) in
  let b33 = wr(b32, 33, 125) in
  let b34 = wr(b33, 34, 10) in
  record_test(b34, 1, 1, 35);

fn test_2(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 114) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 119) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 123) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 114) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 103) in
  let b20 = wr(b19, 20, 105) in
  let b21 = wr(b20, 21, 111) in
  let b22 = wr(b21, 22, 110) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 61) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 117) in
  let b29 = wr(b28, 29, 45) in
  let b30 = wr(b29, 30, 99) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 116) in
  let b34 = wr(b33, 34, 114) in
  let b35 = wr(b34, 35, 97) in
  let b36 = wr(b35, 36, 108) in
  let b37 = wr(b36, 37, 45) in
  let b38 = wr(b37, 38, 49) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 32) in
  let b41 = wr(b40, 41, 125) in
  record_test(b41, 2, 1, 42);

fn test_3(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 114) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 119) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 123) in
  let b16 = wr(b15, 16, 125) in
  let b17 = wr(b16, 17, 10) in
  let b18 = wr(b17, 18, 112) in
  let b19 = wr(b18, 19, 114) in
  let b20 = wr(b19, 20, 111) in
  let b21 = wr(b20, 21, 118) in
  let b22 = wr(b21, 22, 105) in
  let b23 = wr(b22, 23, 100) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 114) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 103) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 111) in
  let b31 = wr(b30, 31, 103) in
  let b32 = wr(b31, 32, 108) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 123) in
  let b37 = wr(b36, 37, 125) in
  record_test(b37, 3, 1, 38);

fn test_4(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 119) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 95) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 110) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 99) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 119) in
  let b26 = wr(b25, 26, 101) in
  let b27 = wr(b26, 27, 98) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 123) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 105) in
  let b33 = wr(b32, 33, 110) in
  let b34 = wr(b33, 34, 115) in
  let b35 = wr(b34, 35, 116) in
  let b36 = wr(b35, 36, 97) in
  let b37 = wr(b36, 37, 110) in
  let b38 = wr(b37, 38, 99) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 95) in
  let b41 = wr(b40, 41, 116) in
  let b42 = wr(b41, 42, 121) in
  let b43 = wr(b42, 43, 112) in
  let b44 = wr(b43, 44, 101) in
  let b45 = wr(b44, 45, 32) in
  let b46 = wr(b45, 46, 61) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 116) in
  let b50 = wr(b49, 50, 51) in
  let b51 = wr(b50, 51, 46) in
  let b52 = wr(b51, 52, 115) in
  let b53 = wr(b52, 53, 109) in
  let b54 = wr(b53, 54, 97) in
  let b55 = wr(b54, 55, 108) in
  let b56 = wr(b55, 56, 108) in
  let b57 = wr(b56, 57, 34) in
  let b58 = wr(b57, 58, 32) in
  let b59 = wr(b58, 59, 125) in
  record_test(b59, 4, 1, 60);

fn test_5(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 119) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 95) in
  let b14 = wr(b13, 14, 115) in
  let b15 = wr(b14, 15, 51) in
  let b16 = wr(b15, 16, 95) in
  let b17 = wr(b16, 17, 98) in
  let b18 = wr(b17, 18, 117) in
  let b19 = wr(b18, 19, 99) in
  let b20 = wr(b19, 20, 107) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 116) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 123) in
  let b30 = wr(b29, 30, 125) in
  let b31 = wr(b30, 31, 10) in
  let b32 = wr(b31, 32, 114) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 115) in
  let b35 = wr(b34, 35, 111) in
  let b36 = wr(b35, 36, 117) in
  let b37 = wr(b36, 37, 114) in
  let b38 = wr(b37, 38, 99) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 32) in
  let b41 = wr(b40, 41, 34) in
  let b42 = wr(b41, 42, 97) in
  let b43 = wr(b42, 43, 119) in
  let b44 = wr(b43, 44, 115) in
  let b45 = wr(b44, 45, 95) in
  let b46 = wr(b45, 46, 115) in
  let b47 = wr(b46, 47, 51) in
  let b48 = wr(b47, 48, 95) in
  let b49 = wr(b48, 49, 98) in
  let b50 = wr(b49, 50, 117) in
  let b51 = wr(b50, 51, 99) in
  let b52 = wr(b51, 52, 107) in
  let b53 = wr(b52, 53, 101) in
  let b54 = wr(b53, 54, 116) in
  let b55 = wr(b54, 55, 34) in
  let b56 = wr(b55, 56, 32) in
  let b57 = wr(b56, 57, 34) in
  let b58 = wr(b57, 58, 98) in
  let b59 = wr(b58, 59, 34) in
  let b60 = wr(b59, 60, 32) in
  let b61 = wr(b60, 61, 123) in
  let b62 = wr(b61, 62, 125) in
  record_test(b62, 5, 1, 63);

fn test_6(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 119) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 95) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 109) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 117) in
  let b17 = wr(b16, 17, 98) in
  let b18 = wr(b17, 18, 117) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 117) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 123) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 109) in
  let b27 = wr(b26, 27, 111) in
  let b28 = wr(b27, 28, 115) in
  let b29 = wr(b28, 29, 116) in
  let b30 = wr(b29, 30, 95) in
  let b31 = wr(b30, 31, 114) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 99) in
  let b34 = wr(b33, 34, 101) in
  let b35 = wr(b34, 35, 110) in
  let b36 = wr(b35, 36, 116) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 61) in
  let b39 = wr(b38, 39, 32) in
  let b40 = wr(b39, 40, 116) in
  let b41 = wr(b40, 41, 114) in
  let b42 = wr(b41, 42, 117) in
  let b43 = wr(b42, 43, 101) in
  let b44 = wr(b43, 44, 32) in
  let b45 = wr(b44, 45, 125) in
  record_test(b45, 6, 1, 46);

fn test_7(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 118) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 99) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 123) in
  let b14 = wr(b13, 14, 32) in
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
  let b26 = wr(b25, 26, 46) in
  let b27 = wr(b26, 27, 47) in
  let b28 = wr(b27, 28, 108) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 99) in
  let b31 = wr(b30, 31, 97) in
  let b32 = wr(b31, 32, 108) in
  let b33 = wr(b32, 33, 45) in
  let b34 = wr(b33, 34, 118) in
  let b35 = wr(b34, 35, 112) in
  let b36 = wr(b35, 36, 99) in
  let b37 = wr(b36, 37, 34) in
  let b38 = wr(b37, 38, 32) in
  let b39 = wr(b38, 39, 125) in
  record_test(b39, 7, 1, 40);

fn test_8(s:ints) -> ints =
  let b0 = wr(s, 0, 118) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 98) in
  let b6 = wr(b5, 6, 108) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 118) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 123) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 100) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 102) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 117) in
  let b22 = wr(b21, 22, 108) in
  let b23 = wr(b22, 23, 116) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 61) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 100) in
  let b29 = wr(b28, 29, 101) in
  let b30 = wr(b29, 30, 118) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 32) in
  let b33 = wr(b32, 33, 125) in
  record_test(b33, 8, 1, 34);

fn test_9(s:ints) -> ints =
  let b0 = wr(s, 0, 111) in
  let b1 = wr(b0, 1, 117) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 105) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 117) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 61) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 49) in
  let b24 = wr(b23, 24, 50) in
  let b25 = wr(b24, 25, 55) in
  let b26 = wr(b25, 26, 46) in
  let b27 = wr(b26, 27, 48) in
  let b28 = wr(b27, 28, 46) in
  let b29 = wr(b28, 29, 48) in
  let b30 = wr(b29, 30, 46) in
  let b31 = wr(b30, 31, 49) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 32) in
  let b34 = wr(b33, 34, 125) in
  record_test(b34, 9, 1, 35);

fn test_10(s:ints) -> ints =
  let b0 = wr(s, 0, 108) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 99) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 118) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 61) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 103) in
  let b20 = wr(b19, 20, 105) in
  let b21 = wr(b20, 21, 110) in
  let b22 = wr(b21, 22, 103) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 125) in
  record_test(b25, 10, 1, 26);

fn test_11(s:ints) -> ints =
  let b0 = wr(s, 0, 108) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 99) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 49) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 125) in
  let b16 = wr(b15, 16, 10) in
  let b17 = wr(b16, 17, 108) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 99) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 108) in
  let b22 = wr(b21, 22, 115) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 123) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 98) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 61) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 50) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 125) in
  record_test(b32, 11, 1, 33);

fn test_12(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 84) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 102) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 109) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 118) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 100) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 46) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 102) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 116) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 114) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 97) in
  let b29 = wr(b28, 29, 102) in
  let b30 = wr(b29, 30, 111) in
  let b31 = wr(b30, 31, 114) in
  let b32 = wr(b31, 32, 109) in
  let b33 = wr(b32, 33, 32) in
  let b34 = wr(b33, 34, 123) in
  let b35 = wr(b34, 35, 10) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 114) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 113) in
  let b41 = wr(b40, 41, 117) in
  let b42 = wr(b41, 42, 105) in
  let b43 = wr(b42, 43, 114) in
  let b44 = wr(b43, 44, 101) in
  let b45 = wr(b44, 45, 100) in
  let b46 = wr(b45, 46, 95) in
  let b47 = wr(b46, 47, 118) in
  let b48 = wr(b47, 48, 101) in
  let b49 = wr(b48, 49, 114) in
  let b50 = wr(b49, 50, 115) in
  let b51 = wr(b50, 51, 105) in
  let b52 = wr(b51, 52, 111) in
  let b53 = wr(b52, 53, 110) in
  let b54 = wr(b53, 54, 32) in
  let b55 = wr(b54, 55, 61) in
  let b56 = wr(b55, 56, 32) in
  let b57 = wr(b56, 57, 34) in
  let b58 = wr(b57, 58, 62) in
  let b59 = wr(b58, 59, 61) in
  let b60 = wr(b59, 60, 32) in
  let b61 = wr(b60, 61, 49) in
  let b62 = wr(b61, 62, 46) in
  let b63 = wr(b62, 63, 54) in
  let b64 = wr(b63, 64, 46) in
  let b65 = wr(b64, 65, 48) in
  let b66 = wr(b65, 66, 34) in
  let b67 = wr(b66, 67, 10) in
  let b68 = wr(b67, 68, 125) in
  let b69 = wr(b68, 69, 10) in
  let b70 = wr(b69, 70, 112) in
  let b71 = wr(b70, 71, 114) in
  let b72 = wr(b71, 72, 111) in
  let b73 = wr(b72, 73, 118) in
  let b74 = wr(b73, 74, 105) in
  let b75 = wr(b74, 75, 100) in
  let b76 = wr(b75, 76, 101) in
  let b77 = wr(b76, 77, 114) in
  let b78 = wr(b77, 78, 32) in
  let b79 = wr(b78, 79, 34) in
  let b80 = wr(b79, 80, 97) in
  let b81 = wr(b80, 81, 119) in
  let b82 = wr(b81, 82, 115) in
  let b83 = wr(b82, 83, 34) in
  let b84 = wr(b83, 84, 32) in
  let b85 = wr(b84, 85, 123) in
  let b86 = wr(b85, 86, 10) in
  let b87 = wr(b86, 87, 32) in
  let b88 = wr(b87, 88, 32) in
  let b89 = wr(b88, 89, 114) in
  let b90 = wr(b89, 90, 101) in
  let b91 = wr(b90, 91, 103) in
  let b92 = wr(b91, 92, 105) in
  let b93 = wr(b92, 93, 111) in
  let b94 = wr(b93, 94, 110) in
  let b95 = wr(b94, 95, 32) in
  let b96 = wr(b95, 96, 61) in
  let b97 = wr(b96, 97, 32) in
  let b98 = wr(b97, 98, 34) in
  let b99 = wr(b98, 99, 117) in
  let b100 = wr(b99, 100, 115) in
  let b101 = wr(b100, 101, 45) in
  let b102 = wr(b101, 102, 119) in
  let b103 = wr(b102, 103, 101) in
  let b104 = wr(b103, 104, 115) in
  let b105 = wr(b104, 105, 116) in
  let b106 = wr(b105, 106, 45) in
  let b107 = wr(b106, 107, 50) in
  let b108 = wr(b107, 108, 34) in
  let b109 = wr(b108, 109, 10) in
  let b110 = wr(b109, 110, 125) in
  let b111 = wr(b110, 111, 10) in
  let b112 = wr(b111, 112, 118) in
  let b113 = wr(b112, 113, 97) in
  let b114 = wr(b113, 114, 114) in
  let b115 = wr(b114, 115, 105) in
  let b116 = wr(b115, 116, 97) in
  let b117 = wr(b116, 117, 98) in
  let b118 = wr(b117, 118, 108) in
  let b119 = wr(b118, 119, 101) in
  let b120 = wr(b119, 120, 32) in
  let b121 = wr(b120, 121, 34) in
  let b122 = wr(b121, 122, 116) in
  let b123 = wr(b122, 123, 105) in
  let b124 = wr(b123, 124, 101) in
  let b125 = wr(b124, 125, 114) in
  let b126 = wr(b125, 126, 34) in
  let b127 = wr(b126, 127, 32) in
  let b128 = wr(b127, 128, 123) in
  let b129 = wr(b128, 129, 10) in
  let b130 = wr(b129, 130, 32) in
  let b131 = wr(b130, 131, 32) in
  let b132 = wr(b131, 132, 100) in
  let b133 = wr(b132, 133, 101) in
  let b134 = wr(b133, 134, 102) in
  let b135 = wr(b134, 135, 97) in
  let b136 = wr(b135, 136, 117) in
  let b137 = wr(b136, 137, 108) in
  let b138 = wr(b137, 138, 116) in
  let b139 = wr(b138, 139, 32) in
  let b140 = wr(b139, 140, 61) in
  let b141 = wr(b140, 141, 32) in
  let b142 = wr(b141, 142, 34) in
  let b143 = wr(b142, 143, 102) in
  let b144 = wr(b143, 144, 114) in
  let b145 = wr(b144, 145, 101) in
  let b146 = wr(b145, 146, 101) in
  let b147 = wr(b146, 147, 34) in
  let b148 = wr(b147, 148, 10) in
  let b149 = wr(b148, 149, 125) in
  let b150 = wr(b149, 150, 10) in
  let b151 = wr(b150, 151, 108) in
  let b152 = wr(b151, 152, 111) in
  let b153 = wr(b152, 153, 99) in
  let b154 = wr(b153, 154, 97) in
  let b155 = wr(b154, 155, 108) in
  let b156 = wr(b155, 156, 115) in
  let b157 = wr(b156, 157, 32) in
  let b158 = wr(b157, 158, 123) in
  let b159 = wr(b158, 159, 10) in
  let b160 = wr(b159, 160, 32) in
  let b161 = wr(b160, 161, 32) in
  let b162 = wr(b161, 162, 112) in
  let b163 = wr(b162, 163, 114) in
  let b164 = wr(b163, 164, 101) in
  let b165 = wr(b164, 165, 102) in
  let b166 = wr(b165, 166, 105) in
  let b167 = wr(b166, 167, 120) in
  let b168 = wr(b167, 168, 32) in
  let b169 = wr(b168, 169, 61) in
  let b170 = wr(b169, 170, 32) in
  let b171 = wr(b170, 171, 34) in
  let b172 = wr(b171, 172, 100) in
  let b173 = wr(b172, 173, 101) in
  let b174 = wr(b173, 174, 118) in
  let b175 = wr(b174, 175, 34) in
  let b176 = wr(b175, 176, 10) in
  let b177 = wr(b176, 177, 125) in
  let b178 = wr(b177, 178, 10) in
  let b179 = wr(b178, 179, 100) in
  let b180 = wr(b179, 180, 97) in
  let b181 = wr(b180, 181, 116) in
  let b182 = wr(b181, 182, 97) in
  let b183 = wr(b182, 183, 32) in
  let b184 = wr(b183, 184, 34) in
  let b185 = wr(b184, 185, 97) in
  let b186 = wr(b185, 186, 119) in
  let b187 = wr(b186, 187, 115) in
  let b188 = wr(b187, 188, 95) in
  let b189 = wr(b188, 189, 97) in
  let b190 = wr(b189, 190, 109) in
  let b191 = wr(b190, 191, 105) in
  let b192 = wr(b191, 192, 34) in
  let b193 = wr(b192, 193, 32) in
  let b194 = wr(b193, 194, 34) in
  let b195 = wr(b194, 195, 98) in
  let b196 = wr(b195, 196, 97) in
  let b197 = wr(b196, 197, 115) in
  let b198 = wr(b197, 198, 101) in
  let b199 = wr(b198, 199, 34) in
  let b200 = wr(b199, 200, 32) in
  let b201 = wr(b200, 201, 123) in
  let b202 = wr(b201, 202, 10) in
  let b203 = wr(b202, 203, 32) in
  let b204 = wr(b203, 204, 32) in
  let b205 = wr(b204, 205, 109) in
  let b206 = wr(b205, 206, 111) in
  let b207 = wr(b206, 207, 115) in
  let b208 = wr(b207, 208, 116) in
  let b209 = wr(b208, 209, 95) in
  let b210 = wr(b209, 210, 114) in
  let b211 = wr(b210, 211, 101) in
  let b212 = wr(b211, 212, 99) in
  let b213 = wr(b212, 213, 101) in
  let b214 = wr(b213, 214, 110) in
  let b215 = wr(b214, 215, 116) in
  let b216 = wr(b215, 216, 32) in
  let b217 = wr(b216, 217, 61) in
  let b218 = wr(b217, 218, 32) in
  let b219 = wr(b218, 219, 116) in
  let b220 = wr(b219, 220, 114) in
  let b221 = wr(b220, 221, 117) in
  let b222 = wr(b221, 222, 101) in
  let b223 = wr(b222, 223, 10) in
  let b224 = wr(b223, 224, 125) in
  let b225 = wr(b224, 225, 10) in
  let b226 = wr(b225, 226, 109) in
  let b227 = wr(b226, 227, 111) in
  let b228 = wr(b227, 228, 100) in
  let b229 = wr(b228, 229, 117) in
  let b230 = wr(b229, 230, 108) in
  let b231 = wr(b230, 231, 101) in
  let b232 = wr(b231, 232, 32) in
  let b233 = wr(b232, 233, 34) in
  let b234 = wr(b233, 234, 110) in
  let b235 = wr(b234, 235, 101) in
  let b236 = wr(b235, 236, 116) in
  let b237 = wr(b236, 237, 34) in
  let b238 = wr(b237, 238, 32) in
  let b239 = wr(b238, 239, 123) in
  let b240 = wr(b239, 240, 10) in
  let b241 = wr(b240, 241, 32) in
  let b242 = wr(b241, 242, 32) in
  let b243 = wr(b242, 243, 115) in
  let b244 = wr(b243, 244, 111) in
  let b245 = wr(b244, 245, 117) in
  let b246 = wr(b245, 246, 114) in
  let b247 = wr(b246, 247, 99) in
  let b248 = wr(b247, 248, 101) in
  let b249 = wr(b248, 249, 32) in
  let b250 = wr(b249, 250, 61) in
  let b251 = wr(b250, 251, 32) in
  let b252 = wr(b251, 252, 34) in
  let b253 = wr(b252, 253, 46) in
  let b254 = wr(b253, 254, 47) in
  let b255 = wr(b254, 255, 110) in
  let b256 = wr(b255, 256, 101) in
  let b257 = wr(b256, 257, 116) in
  let b258 = wr(b257, 258, 34) in
  let b259 = wr(b258, 259, 10) in
  let b260 = wr(b259, 260, 125) in
  let b261 = wr(b260, 261, 10) in
  let b262 = wr(b261, 262, 114) in
  let b263 = wr(b262, 263, 101) in
  let b264 = wr(b263, 264, 115) in
  let b265 = wr(b264, 265, 111) in
  let b266 = wr(b265, 266, 117) in
  let b267 = wr(b266, 267, 114) in
  let b268 = wr(b267, 268, 99) in
  let b269 = wr(b268, 269, 101) in
  let b270 = wr(b269, 270, 32) in
  let b271 = wr(b270, 271, 34) in
  let b272 = wr(b271, 272, 97) in
  let b273 = wr(b272, 273, 119) in
  let b274 = wr(b273, 274, 115) in
  let b275 = wr(b274, 275, 95) in
  let b276 = wr(b275, 276, 105) in
  let b277 = wr(b276, 277, 110) in
  let b278 = wr(b277, 278, 115) in
  let b279 = wr(b278, 279, 116) in
  let b280 = wr(b279, 280, 97) in
  let b281 = wr(b280, 281, 110) in
  let b282 = wr(b281, 282, 99) in
  let b283 = wr(b282, 283, 101) in
  let b284 = wr(b283, 284, 34) in
  let b285 = wr(b284, 285, 32) in
  let b286 = wr(b285, 286, 34) in
  let b287 = wr(b286, 287, 97) in
  let b288 = wr(b287, 288, 112) in
  let b289 = wr(b288, 289, 112) in
  let b290 = wr(b289, 290, 34) in
  let b291 = wr(b290, 291, 32) in
  let b292 = wr(b291, 292, 123) in
  let b293 = wr(b292, 293, 10) in
  let b294 = wr(b293, 294, 32) in
  let b295 = wr(b294, 295, 32) in
  let b296 = wr(b295, 296, 97) in
  let b297 = wr(b296, 297, 109) in
  let b298 = wr(b297, 298, 105) in
  let b299 = wr(b298, 299, 32) in
  let b300 = wr(b299, 300, 61) in
  let b301 = wr(b300, 301, 32) in
  let b302 = wr(b301, 302, 34) in
  let b303 = wr(b302, 303, 97) in
  let b304 = wr(b303, 304, 109) in
  let b305 = wr(b304, 305, 105) in
  let b306 = wr(b305, 306, 45) in
  let b307 = wr(b306, 307, 48) in
  let b308 = wr(b307, 308, 49) in
  let b309 = wr(b308, 309, 50) in
  let b310 = wr(b309, 310, 51) in
  let b311 = wr(b310, 311, 52) in
  let b312 = wr(b311, 312, 34) in
  let b313 = wr(b312, 313, 10) in
  let b314 = wr(b313, 314, 125) in
  let b315 = wr(b314, 315, 10) in
  let b316 = wr(b315, 316, 111) in
  let b317 = wr(b316, 317, 117) in
  let b318 = wr(b317, 318, 116) in
  let b319 = wr(b318, 319, 112) in
  let b320 = wr(b319, 320, 117) in
  let b321 = wr(b320, 321, 116) in
  let b322 = wr(b321, 322, 32) in
  let b323 = wr(b322, 323, 34) in
  let b324 = wr(b323, 324, 101) in
  let b325 = wr(b324, 325, 110) in
  let b326 = wr(b325, 326, 100) in
  let b327 = wr(b326, 327, 112) in
  let b328 = wr(b327, 328, 111) in
  let b329 = wr(b328, 329, 105) in
  let b330 = wr(b329, 330, 110) in
  let b331 = wr(b330, 331, 116) in
  let b332 = wr(b331, 332, 34) in
  let b333 = wr(b332, 333, 32) in
  let b334 = wr(b333, 334, 123) in
  let b335 = wr(b334, 335, 10) in
  let b336 = wr(b335, 336, 32) in
  let b337 = wr(b336, 337, 32) in
  let b338 = wr(b337, 338, 118) in
  let b339 = wr(b338, 339, 97) in
  let b340 = wr(b339, 340, 108) in
  let b341 = wr(b340, 341, 117) in
  let b342 = wr(b341, 342, 101) in
  let b343 = wr(b342, 343, 32) in
  let b344 = wr(b343, 344, 61) in
  let b345 = wr(b344, 345, 32) in
  let b346 = wr(b345, 346, 34) in
  let b347 = wr(b346, 347, 104) in
  let b348 = wr(b347, 348, 116) in
  let b349 = wr(b348, 349, 116) in
  let b350 = wr(b349, 350, 112) in
  let b351 = wr(b350, 351, 115) in
  let b352 = wr(b351, 352, 58) in
  let b353 = wr(b352, 353, 47) in
  let b354 = wr(b353, 354, 47) in
  let b355 = wr(b354, 355, 101) in
  let b356 = wr(b355, 356, 120) in
  let b357 = wr(b356, 357, 97) in
  let b358 = wr(b357, 358, 109) in
  let b359 = wr(b358, 359, 112) in
  let b360 = wr(b359, 360, 108) in
  let b361 = wr(b360, 361, 101) in
  let b362 = wr(b361, 362, 46) in
  let b363 = wr(b362, 363, 99) in
  let b364 = wr(b363, 364, 111) in
  let b365 = wr(b364, 365, 109) in
  let b366 = wr(b365, 366, 34) in
  let b367 = wr(b366, 367, 10) in
  let b368 = wr(b367, 368, 125) in
  let b369 = wr(b368, 369, 10) in
  record_test(b369, 12, 1, 370);

fn test_13(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 13) in
  let b13 = wr(b12, 13, 10) in
  let b14 = wr(b13, 14, 108) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 99) in
  let b17 = wr(b16, 17, 97) in
  let b18 = wr(b17, 18, 108) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 123) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 120) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 61) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 49) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 125) in
  let b30 = wr(b29, 30, 13) in
  let b31 = wr(b30, 31, 10) in
  record_test(b31, 13, 1, 32);

fn test_14(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 104) in
  let b6 = wr(b5, 6, 10) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 114) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 102) in
  let b13 = wr(b12, 13, 111) in
  let b14 = wr(b13, 14, 114) in
  let b15 = wr(b14, 15, 109) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 125) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 35) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 110) in
  let b24 = wr(b23, 24, 100) in
  let b25 = wr(b24, 25, 10) in
  let b26 = wr(b25, 26, 47) in
  let b27 = wr(b26, 27, 47) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 115) in
  let b30 = wr(b29, 30, 108) in
  let b31 = wr(b30, 31, 97) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 104) in
  let b34 = wr(b33, 34, 10) in
  let b35 = wr(b34, 35, 108) in
  let b36 = wr(b35, 36, 111) in
  let b37 = wr(b36, 37, 99) in
  let b38 = wr(b37, 38, 97) in
  let b39 = wr(b38, 39, 108) in
  let b40 = wr(b39, 40, 115) in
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
  record_test(b51, 14, 1, 52);

fn test_15(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 112) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 118) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 100) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 117) in
  let b14 = wr(b13, 14, 108) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 123) in
  let b19 = wr(b18, 19, 125) in
  let b20 = wr(b19, 20, 10) in
  let b21 = wr(b20, 21, 9) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 115) in
  let b25 = wr(b24, 25, 111) in
  let b26 = wr(b25, 26, 117) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 99) in
  let b29 = wr(b28, 29, 101) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 117) in
  let b34 = wr(b33, 34, 108) in
  let b35 = wr(b34, 35, 108) in
  let b36 = wr(b35, 36, 95) in
  let b37 = wr(b36, 37, 114) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 115) in
  let b40 = wr(b39, 40, 111) in
  let b41 = wr(b40, 41, 117) in
  let b42 = wr(b41, 42, 114) in
  let b43 = wr(b42, 43, 99) in
  let b44 = wr(b43, 44, 101) in
  let b45 = wr(b44, 45, 34) in
  let b46 = wr(b45, 46, 32) in
  let b47 = wr(b46, 47, 34) in
  let b48 = wr(b47, 48, 114) in
  let b49 = wr(b48, 49, 34) in
  let b50 = wr(b49, 50, 32) in
  let b51 = wr(b50, 51, 123) in
  let b52 = wr(b51, 52, 10) in
  let b53 = wr(b52, 53, 9) in
  let b54 = wr(b53, 54, 32) in
  let b55 = wr(b54, 55, 32) in
  let b56 = wr(b55, 56, 97) in
  let b57 = wr(b56, 57, 32) in
  let b58 = wr(b57, 58, 61) in
  let b59 = wr(b58, 59, 32) in
  let b60 = wr(b59, 60, 34) in
  let b61 = wr(b60, 61, 98) in
  let b62 = wr(b61, 62, 34) in
  let b63 = wr(b62, 63, 10) in
  let b64 = wr(b63, 64, 9) in
  let b65 = wr(b64, 65, 125) in
  let b66 = wr(b65, 66, 10) in
  record_test(b66, 15, 1, 67);

fn test_16(s:ints) -> ints =
  let b0 = wr(s, 0, 10) in
  let b1 = wr(b0, 1, 10) in
  let b2 = wr(b1, 2, 118) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 98) in
  let b8 = wr(b7, 8, 108) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 120) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 123) in
  let b16 = wr(b15, 16, 10) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 102) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 117) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 116) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 61) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 97) in
  let b31 = wr(b30, 31, 92) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 98) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 10) in
  let b36 = wr(b35, 36, 125) in
  let b37 = wr(b36, 37, 10) in
  let b38 = wr(b37, 38, 10) in
  record_test(b38, 16, 1, 39);

fn test_17(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 119) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 95) in
  let b14 = wr(b13, 14, 118) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 99) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 109) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 105) in
  let b23 = wr(b22, 23, 110) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 123) in
  let b27 = wr(b26, 27, 10) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 97) in
  let b32 = wr(b31, 32, 103) in
  let b33 = wr(b32, 33, 115) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 123) in
  let b36 = wr(b35, 36, 10) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 32) in
  let b39 = wr(b38, 39, 32) in
  let b40 = wr(b39, 40, 32) in
  let b41 = wr(b40, 41, 101) in
  let b42 = wr(b41, 42, 110) in
  let b43 = wr(b42, 43, 118) in
  let b44 = wr(b43, 44, 32) in
  let b45 = wr(b44, 45, 61) in
  let b46 = wr(b45, 46, 32) in
  let b47 = wr(b46, 47, 34) in
  let b48 = wr(b47, 48, 100) in
  let b49 = wr(b48, 49, 101) in
  let b50 = wr(b49, 50, 118) in
  let b51 = wr(b50, 51, 34) in
  let b52 = wr(b51, 52, 10) in
  let b53 = wr(b52, 53, 32) in
  let b54 = wr(b53, 54, 32) in
  let b55 = wr(b54, 55, 125) in
  let b56 = wr(b55, 56, 10) in
  let b57 = wr(b56, 57, 125) in
  let b58 = wr(b57, 58, 10) in
  record_test(b58, 17, 1, 59);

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
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 1) in
  record_test(b12, 22, 0, 13);

fn test_23(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 0) in
  record_test(b12, 23, 0, 13);

fn test_24(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 127) in
  record_test(b12, 24, 0, 13);

fn test_25(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 128) in
  record_test(b12, 25, 0, 13);

fn test_26(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 13) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 108) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 123) in
  let b21 = wr(b20, 21, 125) in
  record_test(b21, 26, 0, 22);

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
  let b0 = wr(s, 0, 105) in
  let b1 = wr(b0, 1, 109) in
  let b2 = wr(b1, 2, 112) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 125) in
  record_test(b8, 28, 0, 9);

fn test_29(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 97) in
  let b18 = wr(b17, 18, 102) in
  let b19 = wr(b18, 19, 111) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 109) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 123) in
  let b24 = wr(b23, 24, 125) in
  record_test(b24, 29, 0, 25);

fn test_30(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 98) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 123) in
  let b17 = wr(b16, 17, 125) in
  record_test(b17, 30, 0, 18);

fn test_31(s:ints) -> ints =
  let b0 = wr(s, 0, 108) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 99) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 98) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 100) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 123) in
  let b14 = wr(b13, 14, 125) in
  record_test(b14, 31, 0, 15);

fn test_32(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 114) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  record_test(b10, 32, 0, 11);

fn test_33(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 114) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 125) in
  record_test(b18, 33, 0, 19);

fn test_34(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 114) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 105) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 125) in
  record_test(b13, 34, 0, 14);

fn test_35(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 125) in
  record_test(b8, 35, 0, 9);

fn test_36(s:ints) -> ints =
  let b0 = wr(s, 0, 118) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 98) in
  let b6 = wr(b5, 6, 108) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  record_test(b10, 36, 0, 11);

fn test_37(s:ints) -> ints =
  let b0 = wr(s, 0, 111) in
  let b1 = wr(b0, 1, 117) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 125) in
  record_test(b8, 37, 0, 9);

fn test_38(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 123) in
  let b10 = wr(b9, 10, 125) in
  record_test(b10, 38, 0, 11);

fn test_39(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 119) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 95) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 110) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 99) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 123) in
  let b25 = wr(b24, 25, 125) in
  record_test(b25, 39, 0, 26);

fn test_40(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 119) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 95) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 110) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 97) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 99) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 97) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 98) in
  let b30 = wr(b29, 30, 34) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 123) in
  let b33 = wr(b32, 33, 125) in
  record_test(b33, 40, 0, 34);

fn test_41(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 119) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 95) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 109) in
  let b12 = wr(b11, 12, 105) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 123) in
  let b16 = wr(b15, 16, 125) in
  record_test(b16, 41, 0, 17);

fn test_42(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  record_test(b10, 42, 0, 11);

fn test_43(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 114) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 102) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 109) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 125) in
  let b12 = wr(b11, 12, 10) in
  let b13 = wr(b12, 13, 125) in
  record_test(b13, 43, 0, 14);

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
  let h7 = wr(h6, 7943, 1413893974) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
