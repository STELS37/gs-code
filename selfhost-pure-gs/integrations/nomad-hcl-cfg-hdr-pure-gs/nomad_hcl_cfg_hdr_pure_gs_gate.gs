// Standalone pure-GS zero-libc HashiCorp Nomad nomad.hcl validator
// Subsystem: selfhost-pure-gs/integrations/nomad-hcl-cfg-hdr-pure-gs/
// Memory layout (geo 8192,0,0,0,0,0,0,0):
//   0..1023     input bytes
//   1024..1039  parser state scalars
//   7936..7943  output header (pass_all, passed, total, 999, 1, 1, 1, 0x4E4D4144)
//   7944..7987  per-test pass flags (44 tests)

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_id(b:int) -> int = ((b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b >= 127) ? 1 : 0;

// Returns key id 0..11 or -1 if unknown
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
  // 0: datacenter (10)
  (kl == 10 && c0 == 100 && c1 == 97 && c2 == 116 && c3 == 97 && c4 == 99 && c5 == 101 && c6 == 110 && c7 == 116 && c8 == 101 && c9 == 114) ? 0 :
  // 1: data_dir (8)
  (kl == 8 && c0 == 100 && c1 == 97 && c2 == 116 && c3 == 97 && c4 == 95 && c5 == 100 && c6 == 105 && c7 == 114) ? 1 :
  // 2: bind_addr (9)
  (kl == 9 && c0 == 98 && c1 == 105 && c2 == 110 && c3 == 100 && c4 == 95 && c5 == 97 && c6 == 100 && c7 == 100 && c8 == 114) ? 2 :
  // 3: name (4)
  (kl == 4 && c0 == 110 && c1 == 97 && c2 == 109 && c3 == 101) ? 3 :
  // 4: region (6)
  (kl == 6 && c0 == 114 && c1 == 101 && c2 == 103 && c3 == 105 && c4 == 111 && c5 == 110) ? 4 :
  // 5: log_level (9)
  (kl == 9 && c0 == 108 && c1 == 111 && c2 == 103 && c3 == 95 && c4 == 108 && c5 == 101 && c6 == 118 && c7 == 101 && c8 == 108) ? 5 :
  // 6: server (6)
  (kl == 6 && c0 == 115 && c1 == 101 && c2 == 114 && c3 == 118 && c4 == 101 && c5 == 114) ? 6 :
  // 7: client (6)
  (kl == 6 && c0 == 99 && c1 == 108 && c2 == 105 && c3 == 101 && c4 == 110 && c5 == 116) ? 7 :
  // 8: consul (6)
  (kl == 6 && c0 == 99 && c1 == 111 && c2 == 110 && c3 == 115 && c4 == 117 && c5 == 108) ? 8 :
  // 9: vault (5)
  (kl == 5 && c0 == 118 && c1 == 97 && c2 == 117 && c3 == 108 && c4 == 116) ? 9 :
  // 10: telemetry (9)
  (kl == 9 && c0 == 116 && c1 == 101 && c2 == 108 && c3 == 101 && c4 == 109 && c5 == 101 && c6 == 116 && c7 == 114 && c8 == 121) ? 10 :
  // 11: ports (5)
  (kl == 5 && c0 == 112 && c1 == 111 && c2 == 114 && c3 == 116 && c4 == 115) ? 11 : -1;

fn key_bit(kid:int) -> int =
  kid == 0 ? 1 :
  kid == 1 ? 2 :
  kid == 2 ? 4 :
  kid == 3 ? 8 :
  kid == 4 ? 16 :
  kid == 5 ? 32 :
  kid == 6 ? 64 :
  kid == 7 ? 128 :
  kid == 8 ? 256 :
  kid == 9 ? 512 :
  kid == 10 ? 1024 :
  kid == 11 ? 2048 : 0;

fn is_blk_key(kid:int) -> int = (kid >= 6 && kid <= 11) ? 1 : 0;

fn step_byte(s:ints, i:int, ctx:int) -> ints =
  let b = rd(s, i) in
  let st = rd(s, 1024) in
  let err = rd(s, 1025) in
  let depth = rd(s, 1026) in
  let dup = rd(s, 1027) in
  let ntop = rd(s, 1028) in
  let ks = rd(s, 1029) in
  let kl = rd(s, 1030) in
  let kid = rd(s, 1031) in
  let sl = rd(s, 1032) in
  let pcr = rd(s, 1033) in

  let bad_ctrl = is_ctrl(b) in
  let bad_cr = (pcr == 1 && b != 10) ? 1 : 0 in

  let mk = st == 3 ? match_key(s, ks, kl) : -1 in
  let mbit = key_bit(mk) in
  let mdup = (mk >= 0 && (dup & mbit) != 0) ? 1 : 0 in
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
      (is_ws(b) == 1 || b == 61 || b == 123) ? (
        mk < 0 ? 12 :
        mdup == 1 ? 13 :
        (b == 61 && is_blk_key(mk) == 1) ? 14 :
        (b == 123 && is_blk_key(mk) == 0) ? 15 : 0
      ) : 16
    ) :
    st == 4 ? (
      is_ws(b) == 1 ? 0 :
      b == 61 ? (is_blk_key(kid) == 1 ? 17 : 0) :
      b == 123 ? (is_blk_key(kid) == 1 ? 0 : 18) : 19
    ) :
    st == 5 ? (
      is_ws(b) == 1 ? 0 :
      b == 34 ? 0 : 20
    ) :
    st == 7 ? (
      b == 10 ? 21 :
      b == 34 ? (sl == 0 ? 22 : 0) : 0
    ) :
    st == 8 ? (b == 10 ? 23 : 0) :
    st == 9 ? ((b == 10 || is_ws(b) == 1 || b == 35 || b == 47) ? 0 : 24) :
    st == 11 ? 0 :
    st == 12 ? (b == 10 ? 25 : 0) :
    st == 13 ? (b == 10 ? 26 : 0) : 0
  in

  let nst =
    nerr != 0 ? 15 :
    b == 13 ? st :
    st == 0 ? (b == 10 || is_ws(b) == 1 ? 0 : b == 35 ? 1 : b == 47 ? 2 : 3) :
    st == 1 ? (b == 10 ? 0 : 1) :
    st == 16 ? (b == 10 ? 11 : 16) :
    st == 2 ? 1 :
    st == 14 ? 16 :
    st == 3 ? (is_id(b) == 1 ? 3 : is_ws(b) == 1 ? 4 : b == 61 ? 5 : 11) :
    st == 4 ? (is_ws(b) == 1 ? 4 : b == 61 ? 5 : 11) :
    st == 5 ? (is_ws(b) == 1 ? 5 : 7) :
    st == 7 ? (b == 92 ? 8 : b == 34 ? 9 : 7) :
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

  let ndup = (nerr == 0 && st == 3 && is_id(b) == 0 && b != 13 && mk >= 0) ? (dup | mbit) : dup in
  let nntop = (nerr == 0 && st == 3 && is_id(b) == 0 && b != 13 && mk >= 0) ? ntop + 1 : ntop in
  let nks = (st == 0 && is_id(b) == 1) ? i : ks in
  let nkl = (st == 0 && is_id(b) == 1) ? 1 : (st == 3 && is_id(b) == 1) ? kl + 1 : kl in
  let nkid = (st == 3 && is_id(b) == 0 && b != 13 && mk >= 0) ? mk : kid in
  let nsl =
    (st == 5 && b == 34) ? 0 :
    (st == 7 && b != 34 && b != 92 && b != 10) ? sl + 1 :
    st == 8 ? sl + 1 : sl
  in

  let w0 = wr(s, 1024, nst) in
  let w1 = wr(w0, 1025, nerr) in
  let w2 = wr(w1, 1026, ndepth) in
  let w3 = wr(w2, 1027, ndup) in
  let w4 = wr(w3, 1028, nntop) in
  let w5 = wr(w4, 1029, nks) in
  let w6 = wr(w5, 1030, nkl) in
  let w7 = wr(w6, 1031, nkid) in
  let w8 = wr(w7, 1032, nsl) in
  wr(w8, 1033, next_pcr);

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
  let r = (n <= 0 || n > 1024) ? wr(z9, 1025, 1) : iterate(step_byte, n, z9, 0) in
  let st = rd(r, 1024) in
  let err = rd(r, 1025) in
  let depth = rd(r, 1026) in
  let ntop = rd(r, 1028) in
  let pcr = rd(r, 1033) in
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
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  record_test(b17, 0, 1, 18);

fn test_1(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 95) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 47) in
  let b13 = wr(b12, 13, 111) in
  let b14 = wr(b13, 14, 112) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 47) in
  let b17 = wr(b16, 17, 110) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 109) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 100) in
  let b22 = wr(b21, 22, 47) in
  let b23 = wr(b22, 23, 100) in
  let b24 = wr(b23, 24, 97) in
  let b25 = wr(b24, 25, 116) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 34) in
  record_test(b27, 1, 1, 28);

fn test_2(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 105) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 95) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 100) in
  let b7 = wr(b6, 7, 100) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 61) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 48) in
  let b14 = wr(b13, 14, 46) in
  let b15 = wr(b14, 15, 48) in
  let b16 = wr(b15, 16, 46) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 46) in
  let b19 = wr(b18, 19, 48) in
  let b20 = wr(b19, 20, 34) in
  record_test(b20, 2, 1, 21);

fn test_3(s:ints) -> ints =
  let b0 = wr(s, 0, 110) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 109) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 61) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 111) in
  let b10 = wr(b9, 10, 109) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 100) in
  let b13 = wr(b12, 13, 45) in
  let b14 = wr(b13, 14, 110) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 100) in
  let b17 = wr(b16, 17, 101) in
  let b18 = wr(b17, 18, 45) in
  let b19 = wr(b18, 19, 49) in
  let b20 = wr(b19, 20, 34) in
  record_test(b20, 3, 1, 21);

fn test_4(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 103) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 61) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 103) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 98) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 34) in
  record_test(b16, 4, 1, 17);

fn test_5(s:ints) -> ints =
  let b0 = wr(s, 0, 108) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 103) in
  let b3 = wr(b2, 3, 95) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 118) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 108) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 61) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 73) in
  let b14 = wr(b13, 14, 78) in
  let b15 = wr(b14, 15, 70) in
  let b16 = wr(b15, 16, 79) in
  let b17 = wr(b16, 17, 34) in
  record_test(b17, 5, 1, 18);

fn test_6(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 98) in
  let b13 = wr(b12, 13, 108) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 100) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 61) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 117) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 125) in
  record_test(b24, 6, 1, 25);

fn test_7(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 10) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 100) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 61) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 117) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 10) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 98) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 111) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 116) in
  let b34 = wr(b33, 34, 114) in
  let b35 = wr(b34, 35, 97) in
  let b36 = wr(b35, 36, 112) in
  let b37 = wr(b36, 37, 95) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 120) in
  let b40 = wr(b39, 40, 112) in
  let b41 = wr(b40, 41, 101) in
  let b42 = wr(b41, 42, 99) in
  let b43 = wr(b42, 43, 116) in
  let b44 = wr(b43, 44, 32) in
  let b45 = wr(b44, 45, 61) in
  let b46 = wr(b45, 46, 32) in
  let b47 = wr(b46, 47, 51) in
  let b48 = wr(b47, 48, 10) in
  let b49 = wr(b48, 49, 125) in
  record_test(b49, 7, 1, 50);

fn test_8(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 105) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 10) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 100) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 61) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 117) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 10) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 115) in
  let b29 = wr(b28, 29, 101) in
  let b30 = wr(b29, 30, 114) in
  let b31 = wr(b30, 31, 118) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 115) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 61) in
  let b37 = wr(b36, 37, 32) in
  let b38 = wr(b37, 38, 91) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 49) in
  let b41 = wr(b40, 41, 48) in
  let b42 = wr(b41, 42, 46) in
  let b43 = wr(b42, 43, 48) in
  let b44 = wr(b43, 44, 46) in
  let b45 = wr(b44, 45, 48) in
  let b46 = wr(b45, 46, 46) in
  let b47 = wr(b46, 47, 49) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 93) in
  let b50 = wr(b49, 50, 10) in
  let b51 = wr(b50, 51, 125) in
  record_test(b51, 8, 1, 52);

fn test_9(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 115) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 108) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 10) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 100) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 114) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 61) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 49) in
  let b23 = wr(b22, 23, 50) in
  let b24 = wr(b23, 24, 55) in
  let b25 = wr(b24, 25, 46) in
  let b26 = wr(b25, 26, 48) in
  let b27 = wr(b26, 27, 46) in
  let b28 = wr(b27, 28, 48) in
  let b29 = wr(b28, 29, 46) in
  let b30 = wr(b29, 30, 49) in
  let b31 = wr(b30, 31, 58) in
  let b32 = wr(b31, 32, 56) in
  let b33 = wr(b32, 33, 53) in
  let b34 = wr(b33, 34, 48) in
  let b35 = wr(b34, 35, 48) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 10) in
  let b38 = wr(b37, 38, 125) in
  record_test(b38, 9, 1, 39);

fn test_10(s:ints) -> ints =
  let b0 = wr(s, 0, 118) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 108) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 123) in
  let b7 = wr(b6, 7, 10) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 98) in
  let b14 = wr(b13, 14, 108) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 100) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 61) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 114) in
  let b22 = wr(b21, 22, 117) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 10) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 97) in
  let b28 = wr(b27, 28, 100) in
  let b29 = wr(b28, 29, 100) in
  let b30 = wr(b29, 30, 114) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 115) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 61) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 34) in
  let b38 = wr(b37, 38, 104) in
  let b39 = wr(b38, 39, 116) in
  let b40 = wr(b39, 40, 116) in
  let b41 = wr(b40, 41, 112) in
  let b42 = wr(b41, 42, 115) in
  let b43 = wr(b42, 43, 58) in
  let b44 = wr(b43, 44, 47) in
  let b45 = wr(b44, 45, 47) in
  let b46 = wr(b45, 46, 118) in
  let b47 = wr(b46, 47, 97) in
  let b48 = wr(b47, 48, 117) in
  let b49 = wr(b48, 49, 108) in
  let b50 = wr(b49, 50, 116) in
  let b51 = wr(b50, 51, 46) in
  let b52 = wr(b51, 52, 115) in
  let b53 = wr(b52, 53, 101) in
  let b54 = wr(b53, 54, 114) in
  let b55 = wr(b54, 55, 118) in
  let b56 = wr(b55, 56, 105) in
  let b57 = wr(b56, 57, 99) in
  let b58 = wr(b57, 58, 101) in
  let b59 = wr(b58, 59, 46) in
  let b60 = wr(b59, 60, 99) in
  let b61 = wr(b60, 61, 111) in
  let b62 = wr(b61, 62, 110) in
  let b63 = wr(b62, 63, 115) in
  let b64 = wr(b63, 64, 117) in
  let b65 = wr(b64, 65, 108) in
  let b66 = wr(b65, 66, 58) in
  let b67 = wr(b66, 67, 56) in
  let b68 = wr(b67, 68, 50) in
  let b69 = wr(b68, 69, 48) in
  let b70 = wr(b69, 70, 48) in
  let b71 = wr(b70, 71, 34) in
  let b72 = wr(b71, 72, 10) in
  let b73 = wr(b72, 73, 125) in
  record_test(b73, 10, 1, 74);

fn test_11(s:ints) -> ints =
  let b0 = wr(s, 0, 116) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 121) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 123) in
  let b11 = wr(b10, 11, 10) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 112) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 109) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 104) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 117) in
  let b23 = wr(b22, 23, 115) in
  let b24 = wr(b23, 24, 95) in
  let b25 = wr(b24, 25, 109) in
  let b26 = wr(b25, 26, 101) in
  let b27 = wr(b26, 27, 116) in
  let b28 = wr(b27, 28, 114) in
  let b29 = wr(b28, 29, 105) in
  let b30 = wr(b29, 30, 99) in
  let b31 = wr(b30, 31, 115) in
  let b32 = wr(b31, 32, 32) in
  let b33 = wr(b32, 33, 61) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 116) in
  let b36 = wr(b35, 36, 114) in
  let b37 = wr(b36, 37, 117) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 10) in
  let b40 = wr(b39, 40, 125) in
  record_test(b40, 11, 1, 41);

fn test_12(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 123) in
  let b7 = wr(b6, 7, 10) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 104) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 112) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 52) in
  let b18 = wr(b17, 18, 54) in
  let b19 = wr(b18, 19, 52) in
  let b20 = wr(b19, 20, 54) in
  let b21 = wr(b20, 21, 10) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 114) in
  let b25 = wr(b24, 25, 112) in
  let b26 = wr(b25, 26, 99) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 61) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 52) in
  let b31 = wr(b30, 31, 54) in
  let b32 = wr(b31, 32, 52) in
  let b33 = wr(b32, 33, 55) in
  let b34 = wr(b33, 34, 10) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 115) in
  let b38 = wr(b37, 38, 101) in
  let b39 = wr(b38, 39, 114) in
  let b40 = wr(b39, 40, 102) in
  let b41 = wr(b40, 41, 32) in
  let b42 = wr(b41, 42, 61) in
  let b43 = wr(b42, 43, 32) in
  let b44 = wr(b43, 44, 52) in
  let b45 = wr(b44, 45, 54) in
  let b46 = wr(b45, 46, 52) in
  let b47 = wr(b46, 47, 56) in
  let b48 = wr(b47, 48, 10) in
  let b49 = wr(b48, 49, 125) in
  record_test(b49, 12, 1, 50);

fn test_13(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 70) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 108) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 78) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 100) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 99) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 110) in
  let b16 = wr(b15, 16, 102) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 103) in
  let b19 = wr(b18, 19, 10) in
  let b20 = wr(b19, 20, 100) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 116) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 99) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 110) in
  let b27 = wr(b26, 27, 116) in
  let b28 = wr(b27, 28, 101) in
  let b29 = wr(b28, 29, 114) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 61) in
  let b32 = wr(b31, 32, 32) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 100) in
  let b35 = wr(b34, 35, 99) in
  let b36 = wr(b35, 36, 49) in
  let b37 = wr(b36, 37, 34) in
  let b38 = wr(b37, 38, 10) in
  let b39 = wr(b38, 39, 100) in
  let b40 = wr(b39, 40, 97) in
  let b41 = wr(b40, 41, 116) in
  let b42 = wr(b41, 42, 97) in
  let b43 = wr(b42, 43, 95) in
  let b44 = wr(b43, 44, 100) in
  let b45 = wr(b44, 45, 105) in
  let b46 = wr(b45, 46, 114) in
  let b47 = wr(b46, 47, 32) in
  let b48 = wr(b47, 48, 61) in
  let b49 = wr(b48, 49, 32) in
  let b50 = wr(b49, 50, 34) in
  let b51 = wr(b50, 51, 47) in
  let b52 = wr(b51, 52, 111) in
  let b53 = wr(b52, 53, 112) in
  let b54 = wr(b53, 54, 116) in
  let b55 = wr(b54, 55, 47) in
  let b56 = wr(b55, 56, 110) in
  let b57 = wr(b56, 57, 111) in
  let b58 = wr(b57, 58, 109) in
  let b59 = wr(b58, 59, 97) in
  let b60 = wr(b59, 60, 100) in
  let b61 = wr(b60, 61, 34) in
  let b62 = wr(b61, 62, 10) in
  let b63 = wr(b62, 63, 98) in
  let b64 = wr(b63, 64, 105) in
  let b65 = wr(b64, 65, 110) in
  let b66 = wr(b65, 66, 100) in
  let b67 = wr(b66, 67, 95) in
  let b68 = wr(b67, 68, 97) in
  let b69 = wr(b68, 69, 100) in
  let b70 = wr(b69, 70, 100) in
  let b71 = wr(b70, 71, 114) in
  let b72 = wr(b71, 72, 32) in
  let b73 = wr(b72, 73, 61) in
  let b74 = wr(b73, 74, 32) in
  let b75 = wr(b74, 75, 34) in
  let b76 = wr(b75, 76, 48) in
  let b77 = wr(b76, 77, 46) in
  let b78 = wr(b77, 78, 48) in
  let b79 = wr(b78, 79, 46) in
  let b80 = wr(b79, 80, 48) in
  let b81 = wr(b80, 81, 46) in
  let b82 = wr(b81, 82, 48) in
  let b83 = wr(b82, 83, 34) in
  let b84 = wr(b83, 84, 10) in
  let b85 = wr(b84, 85, 110) in
  let b86 = wr(b85, 86, 97) in
  let b87 = wr(b86, 87, 109) in
  let b88 = wr(b87, 88, 101) in
  let b89 = wr(b88, 89, 32) in
  let b90 = wr(b89, 90, 61) in
  let b91 = wr(b90, 91, 32) in
  let b92 = wr(b91, 92, 34) in
  let b93 = wr(b92, 93, 115) in
  let b94 = wr(b93, 94, 114) in
  let b95 = wr(b94, 95, 118) in
  let b96 = wr(b95, 96, 49) in
  let b97 = wr(b96, 97, 34) in
  let b98 = wr(b97, 98, 10) in
  let b99 = wr(b98, 99, 114) in
  let b100 = wr(b99, 100, 101) in
  let b101 = wr(b100, 101, 103) in
  let b102 = wr(b101, 102, 105) in
  let b103 = wr(b102, 103, 111) in
  let b104 = wr(b103, 104, 110) in
  let b105 = wr(b104, 105, 32) in
  let b106 = wr(b105, 106, 61) in
  let b107 = wr(b106, 107, 32) in
  let b108 = wr(b107, 108, 34) in
  let b109 = wr(b108, 109, 101) in
  let b110 = wr(b109, 110, 117) in
  let b111 = wr(b110, 111, 45) in
  let b112 = wr(b111, 112, 99) in
  let b113 = wr(b112, 113, 101) in
  let b114 = wr(b113, 114, 110) in
  let b115 = wr(b114, 115, 116) in
  let b116 = wr(b115, 116, 114) in
  let b117 = wr(b116, 117, 97) in
  let b118 = wr(b117, 118, 108) in
  let b119 = wr(b118, 119, 34) in
  let b120 = wr(b119, 120, 10) in
  let b121 = wr(b120, 121, 108) in
  let b122 = wr(b121, 122, 111) in
  let b123 = wr(b122, 123, 103) in
  let b124 = wr(b123, 124, 95) in
  let b125 = wr(b124, 125, 108) in
  let b126 = wr(b125, 126, 101) in
  let b127 = wr(b126, 127, 118) in
  let b128 = wr(b127, 128, 101) in
  let b129 = wr(b128, 129, 108) in
  let b130 = wr(b129, 130, 32) in
  let b131 = wr(b130, 131, 61) in
  let b132 = wr(b131, 132, 32) in
  let b133 = wr(b132, 133, 34) in
  let b134 = wr(b133, 134, 87) in
  let b135 = wr(b134, 135, 65) in
  let b136 = wr(b135, 136, 82) in
  let b137 = wr(b136, 137, 78) in
  let b138 = wr(b137, 138, 34) in
  let b139 = wr(b138, 139, 10) in
  let b140 = wr(b139, 140, 115) in
  let b141 = wr(b140, 141, 101) in
  let b142 = wr(b141, 142, 114) in
  let b143 = wr(b142, 143, 118) in
  let b144 = wr(b143, 144, 101) in
  let b145 = wr(b144, 145, 114) in
  let b146 = wr(b145, 146, 32) in
  let b147 = wr(b146, 147, 123) in
  let b148 = wr(b147, 148, 10) in
  let b149 = wr(b148, 149, 32) in
  let b150 = wr(b149, 150, 32) in
  let b151 = wr(b150, 151, 101) in
  let b152 = wr(b151, 152, 110) in
  let b153 = wr(b152, 153, 97) in
  let b154 = wr(b153, 154, 98) in
  let b155 = wr(b154, 155, 108) in
  let b156 = wr(b155, 156, 101) in
  let b157 = wr(b156, 157, 100) in
  let b158 = wr(b157, 158, 32) in
  let b159 = wr(b158, 159, 61) in
  let b160 = wr(b159, 160, 32) in
  let b161 = wr(b160, 161, 116) in
  let b162 = wr(b161, 162, 114) in
  let b163 = wr(b162, 163, 117) in
  let b164 = wr(b163, 164, 101) in
  let b165 = wr(b164, 165, 10) in
  let b166 = wr(b165, 166, 125) in
  let b167 = wr(b166, 167, 10) in
  let b168 = wr(b167, 168, 99) in
  let b169 = wr(b168, 169, 108) in
  let b170 = wr(b169, 170, 105) in
  let b171 = wr(b170, 171, 101) in
  let b172 = wr(b171, 172, 110) in
  let b173 = wr(b172, 173, 116) in
  let b174 = wr(b173, 174, 32) in
  let b175 = wr(b174, 175, 123) in
  let b176 = wr(b175, 176, 10) in
  let b177 = wr(b176, 177, 32) in
  let b178 = wr(b177, 178, 32) in
  let b179 = wr(b178, 179, 101) in
  let b180 = wr(b179, 180, 110) in
  let b181 = wr(b180, 181, 97) in
  let b182 = wr(b181, 182, 98) in
  let b183 = wr(b182, 183, 108) in
  let b184 = wr(b183, 184, 101) in
  let b185 = wr(b184, 185, 100) in
  let b186 = wr(b185, 186, 32) in
  let b187 = wr(b186, 187, 61) in
  let b188 = wr(b187, 188, 32) in
  let b189 = wr(b188, 189, 102) in
  let b190 = wr(b189, 190, 97) in
  let b191 = wr(b190, 191, 108) in
  let b192 = wr(b191, 192, 115) in
  let b193 = wr(b192, 193, 101) in
  let b194 = wr(b193, 194, 10) in
  let b195 = wr(b194, 195, 125) in
  let b196 = wr(b195, 196, 10) in
  let b197 = wr(b196, 197, 99) in
  let b198 = wr(b197, 198, 111) in
  let b199 = wr(b198, 199, 110) in
  let b200 = wr(b199, 200, 115) in
  let b201 = wr(b200, 201, 117) in
  let b202 = wr(b201, 202, 108) in
  let b203 = wr(b202, 203, 32) in
  let b204 = wr(b203, 204, 123) in
  let b205 = wr(b204, 205, 10) in
  let b206 = wr(b205, 206, 32) in
  let b207 = wr(b206, 207, 32) in
  let b208 = wr(b207, 208, 97) in
  let b209 = wr(b208, 209, 117) in
  let b210 = wr(b209, 210, 116) in
  let b211 = wr(b210, 211, 111) in
  let b212 = wr(b211, 212, 95) in
  let b213 = wr(b212, 213, 97) in
  let b214 = wr(b213, 214, 100) in
  let b215 = wr(b214, 215, 118) in
  let b216 = wr(b215, 216, 101) in
  let b217 = wr(b216, 217, 114) in
  let b218 = wr(b217, 218, 116) in
  let b219 = wr(b218, 219, 105) in
  let b220 = wr(b219, 220, 115) in
  let b221 = wr(b220, 221, 101) in
  let b222 = wr(b221, 222, 32) in
  let b223 = wr(b222, 223, 61) in
  let b224 = wr(b223, 224, 32) in
  let b225 = wr(b224, 225, 116) in
  let b226 = wr(b225, 226, 114) in
  let b227 = wr(b226, 227, 117) in
  let b228 = wr(b227, 228, 101) in
  let b229 = wr(b228, 229, 10) in
  let b230 = wr(b229, 230, 125) in
  let b231 = wr(b230, 231, 10) in
  let b232 = wr(b231, 232, 118) in
  let b233 = wr(b232, 233, 97) in
  let b234 = wr(b233, 234, 117) in
  let b235 = wr(b234, 235, 108) in
  let b236 = wr(b235, 236, 116) in
  let b237 = wr(b236, 237, 32) in
  let b238 = wr(b237, 238, 123) in
  let b239 = wr(b238, 239, 10) in
  let b240 = wr(b239, 240, 32) in
  let b241 = wr(b240, 241, 32) in
  let b242 = wr(b241, 242, 101) in
  let b243 = wr(b242, 243, 110) in
  let b244 = wr(b243, 244, 97) in
  let b245 = wr(b244, 245, 98) in
  let b246 = wr(b245, 246, 108) in
  let b247 = wr(b246, 247, 101) in
  let b248 = wr(b247, 248, 100) in
  let b249 = wr(b248, 249, 32) in
  let b250 = wr(b249, 250, 61) in
  let b251 = wr(b250, 251, 32) in
  let b252 = wr(b251, 252, 102) in
  let b253 = wr(b252, 253, 97) in
  let b254 = wr(b253, 254, 108) in
  let b255 = wr(b254, 255, 115) in
  let b256 = wr(b255, 256, 101) in
  let b257 = wr(b256, 257, 10) in
  let b258 = wr(b257, 258, 125) in
  let b259 = wr(b258, 259, 10) in
  let b260 = wr(b259, 260, 116) in
  let b261 = wr(b260, 261, 101) in
  let b262 = wr(b261, 262, 108) in
  let b263 = wr(b262, 263, 101) in
  let b264 = wr(b263, 264, 109) in
  let b265 = wr(b264, 265, 101) in
  let b266 = wr(b265, 266, 116) in
  let b267 = wr(b266, 267, 114) in
  let b268 = wr(b267, 268, 121) in
  let b269 = wr(b268, 269, 32) in
  let b270 = wr(b269, 270, 123) in
  let b271 = wr(b270, 271, 10) in
  let b272 = wr(b271, 272, 32) in
  let b273 = wr(b272, 273, 32) in
  let b274 = wr(b273, 274, 100) in
  let b275 = wr(b274, 275, 105) in
  let b276 = wr(b275, 276, 115) in
  let b277 = wr(b276, 277, 97) in
  let b278 = wr(b277, 278, 98) in
  let b279 = wr(b278, 279, 108) in
  let b280 = wr(b279, 280, 101) in
  let b281 = wr(b280, 281, 95) in
  let b282 = wr(b281, 282, 104) in
  let b283 = wr(b282, 283, 111) in
  let b284 = wr(b283, 284, 115) in
  let b285 = wr(b284, 285, 116) in
  let b286 = wr(b285, 286, 110) in
  let b287 = wr(b286, 287, 97) in
  let b288 = wr(b287, 288, 109) in
  let b289 = wr(b288, 289, 101) in
  let b290 = wr(b289, 290, 32) in
  let b291 = wr(b290, 291, 61) in
  let b292 = wr(b291, 292, 32) in
  let b293 = wr(b292, 293, 116) in
  let b294 = wr(b293, 294, 114) in
  let b295 = wr(b294, 295, 117) in
  let b296 = wr(b295, 296, 101) in
  let b297 = wr(b296, 297, 10) in
  let b298 = wr(b297, 298, 125) in
  let b299 = wr(b298, 299, 10) in
  let b300 = wr(b299, 300, 112) in
  let b301 = wr(b300, 301, 111) in
  let b302 = wr(b301, 302, 114) in
  let b303 = wr(b302, 303, 116) in
  let b304 = wr(b303, 304, 115) in
  let b305 = wr(b304, 305, 32) in
  let b306 = wr(b305, 306, 123) in
  let b307 = wr(b306, 307, 10) in
  let b308 = wr(b307, 308, 32) in
  let b309 = wr(b308, 309, 32) in
  let b310 = wr(b309, 310, 104) in
  let b311 = wr(b310, 311, 116) in
  let b312 = wr(b311, 312, 116) in
  let b313 = wr(b312, 313, 112) in
  let b314 = wr(b313, 314, 32) in
  let b315 = wr(b314, 315, 61) in
  let b316 = wr(b315, 316, 32) in
  let b317 = wr(b316, 317, 52) in
  let b318 = wr(b317, 318, 54) in
  let b319 = wr(b318, 319, 52) in
  let b320 = wr(b319, 320, 54) in
  let b321 = wr(b320, 321, 10) in
  let b322 = wr(b321, 322, 125) in
  let b323 = wr(b322, 323, 10) in
  record_test(b323, 13, 1, 324);

fn test_14(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 13) in
  let b19 = wr(b18, 19, 10) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 103) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 111) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 61) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 117) in
  let b31 = wr(b30, 31, 115) in
  let b32 = wr(b31, 32, 45) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 97) in
  let b35 = wr(b34, 35, 115) in
  let b36 = wr(b35, 36, 116) in
  let b37 = wr(b36, 37, 34) in
  let b38 = wr(b37, 38, 13) in
  let b39 = wr(b38, 39, 10) in
  record_test(b39, 14, 1, 40);

fn test_15(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 99) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 109) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 116) in
  let b9 = wr(b8, 9, 10) in
  let b10 = wr(b9, 10, 100) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 114) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 61) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 100) in
  let b25 = wr(b24, 25, 99) in
  let b26 = wr(b25, 26, 49) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 35) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 114) in
  let b33 = wr(b32, 33, 97) in
  let b34 = wr(b33, 34, 105) in
  let b35 = wr(b34, 35, 108) in
  let b36 = wr(b35, 36, 105) in
  let b37 = wr(b36, 37, 110) in
  let b38 = wr(b37, 38, 103) in
  let b39 = wr(b38, 39, 10) in
  let b40 = wr(b39, 40, 47) in
  let b41 = wr(b40, 41, 47) in
  let b42 = wr(b41, 42, 32) in
  let b43 = wr(b42, 43, 115) in
  let b44 = wr(b43, 44, 108) in
  let b45 = wr(b44, 45, 97) in
  let b46 = wr(b45, 46, 115) in
  let b47 = wr(b46, 47, 104) in
  let b48 = wr(b47, 48, 10) in
  let b49 = wr(b48, 49, 114) in
  let b50 = wr(b49, 50, 101) in
  let b51 = wr(b50, 51, 103) in
  let b52 = wr(b51, 52, 105) in
  let b53 = wr(b52, 53, 111) in
  let b54 = wr(b53, 54, 110) in
  let b55 = wr(b54, 55, 32) in
  let b56 = wr(b55, 56, 61) in
  let b57 = wr(b56, 57, 32) in
  let b58 = wr(b57, 58, 34) in
  let b59 = wr(b58, 59, 103) in
  let b60 = wr(b59, 60, 108) in
  let b61 = wr(b60, 61, 111) in
  let b62 = wr(b61, 62, 98) in
  let b63 = wr(b62, 63, 97) in
  let b64 = wr(b63, 64, 108) in
  let b65 = wr(b64, 65, 34) in
  let b66 = wr(b65, 66, 32) in
  let b67 = wr(b66, 67, 47) in
  let b68 = wr(b67, 68, 47) in
  let b69 = wr(b68, 69, 32) in
  let b70 = wr(b69, 70, 101) in
  let b71 = wr(b70, 71, 110) in
  let b72 = wr(b71, 72, 100) in
  let b73 = wr(b72, 73, 10) in
  record_test(b73, 15, 1, 74);

fn test_16(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 61) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 49) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 10) in
  let b14 = wr(b13, 14, 9) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 123) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 9) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 97) in
  let b30 = wr(b29, 30, 98) in
  let b31 = wr(b30, 31, 108) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 100) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 61) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 116) in
  let b38 = wr(b37, 38, 114) in
  let b39 = wr(b38, 39, 117) in
  let b40 = wr(b39, 40, 101) in
  let b41 = wr(b40, 41, 10) in
  let b42 = wr(b41, 42, 9) in
  let b43 = wr(b42, 43, 125) in
  let b44 = wr(b43, 44, 10) in
  record_test(b44, 16, 1, 45);

fn test_17(s:ints) -> ints =
  let b0 = wr(s, 0, 99) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 105) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 10) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 111) in
  let b12 = wr(b11, 12, 112) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 105) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 123) in
  let b20 = wr(b19, 20, 10) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 100) in
  let b27 = wr(b26, 27, 114) in
  let b28 = wr(b27, 28, 105) in
  let b29 = wr(b28, 29, 118) in
  let b30 = wr(b29, 30, 101) in
  let b31 = wr(b30, 31, 114) in
  let b32 = wr(b31, 32, 46) in
  let b33 = wr(b32, 33, 114) in
  let b34 = wr(b33, 34, 97) in
  let b35 = wr(b34, 35, 119) in
  let b36 = wr(b35, 36, 95) in
  let b37 = wr(b36, 37, 101) in
  let b38 = wr(b37, 38, 120) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 99) in
  let b41 = wr(b40, 41, 46) in
  let b42 = wr(b41, 42, 101) in
  let b43 = wr(b42, 43, 110) in
  let b44 = wr(b43, 44, 97) in
  let b45 = wr(b44, 45, 98) in
  let b46 = wr(b45, 46, 108) in
  let b47 = wr(b46, 47, 101) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 32) in
  let b50 = wr(b49, 50, 61) in
  let b51 = wr(b50, 51, 32) in
  let b52 = wr(b51, 52, 34) in
  let b53 = wr(b52, 53, 49) in
  let b54 = wr(b53, 54, 34) in
  let b55 = wr(b54, 55, 10) in
  let b56 = wr(b55, 56, 32) in
  let b57 = wr(b56, 57, 32) in
  let b58 = wr(b57, 58, 125) in
  let b59 = wr(b58, 59, 10) in
  let b60 = wr(b59, 60, 125) in
  let b61 = wr(b60, 61, 10) in
  record_test(b61, 17, 1, 62);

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
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 1) in
  record_test(b18, 22, 0, 19);

fn test_23(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 0) in
  record_test(b18, 23, 0, 19);

fn test_24(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 127) in
  record_test(b18, 24, 0, 19);

fn test_25(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 128) in
  record_test(b18, 25, 0, 19);

fn test_26(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 13) in
  let b19 = wr(b18, 19, 114) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 103) in
  let b22 = wr(b21, 22, 105) in
  let b23 = wr(b22, 23, 111) in
  let b24 = wr(b23, 24, 110) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 61) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 103) in
  let b30 = wr(b29, 30, 108) in
  let b31 = wr(b30, 31, 111) in
  let b32 = wr(b31, 32, 98) in
  let b33 = wr(b32, 33, 97) in
  let b34 = wr(b33, 34, 108) in
  let b35 = wr(b34, 35, 34) in
  record_test(b35, 26, 0, 36);

fn test_27(s:ints) -> ints =
  let b0 = wr(s, 0, 117) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 119) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 95) in
  let b8 = wr(b7, 8, 107) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 121) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 61) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 120) in
  let b16 = wr(b15, 16, 34) in
  record_test(b16, 27, 0, 17);

fn test_28(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 10) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 99) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 110) in
  let b26 = wr(b25, 26, 116) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 114) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 61) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 100) in
  let b34 = wr(b33, 34, 99) in
  let b35 = wr(b34, 35, 50) in
  let b36 = wr(b35, 36, 34) in
  record_test(b36, 28, 0, 37);

fn test_29(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 125) in
  let b9 = wr(b8, 9, 10) in
  let b10 = wr(b9, 10, 115) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 118) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 125) in
  record_test(b18, 29, 0, 19);

fn test_30(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 32) in
  let b6 = wr(b5, 6, 123) in
  let b7 = wr(b6, 7, 125) in
  let b8 = wr(b7, 8, 10) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 123) in
  let b16 = wr(b15, 16, 125) in
  record_test(b16, 30, 0, 17);

fn test_31(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 100) in
  let b13 = wr(b12, 13, 99) in
  let b14 = wr(b13, 14, 49) in
  let b15 = wr(b14, 15, 34) in
  record_test(b15, 31, 0, 16);

fn test_32(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 117) in
  let b14 = wr(b13, 14, 110) in
  let b15 = wr(b14, 15, 113) in
  let b16 = wr(b15, 16, 117) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 116) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 100) in
  record_test(b20, 32, 0, 21);

fn test_33(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 34) in
  record_test(b14, 33, 0, 15);

fn test_34(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 95) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 61) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 117) in
  let b13 = wr(b12, 13, 110) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 109) in
  let b18 = wr(b17, 18, 105) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 100) in
  record_test(b23, 34, 0, 24);

fn test_35(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 61) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 114) in
  let b11 = wr(b10, 11, 117) in
  let b12 = wr(b11, 12, 101) in
  record_test(b12, 35, 0, 13);

fn test_36(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 123) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 49) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 125) in
  record_test(b19, 36, 0, 20);

fn test_37(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 98) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 101) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 61) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 117) in
  let b20 = wr(b19, 20, 101) in
  record_test(b20, 37, 0, 21);

fn test_38(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 114) in
  let b3 = wr(b2, 3, 118) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 123) in
  let b8 = wr(b7, 8, 10) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 100) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 61) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 117) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 10) in
  record_test(b25, 38, 0, 26);

fn test_39(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 10) in
  let b19 = wr(b18, 19, 125) in
  record_test(b19, 39, 0, 20);

fn test_40(s:ints) -> ints =
  let b0 = wr(s, 0, 125) in
  record_test(b0, 40, 0, 1);

fn test_41(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 47) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 98) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 100) in
  record_test(b23, 41, 0, 24);

fn test_42(s:ints) -> ints =
  let b0 = wr(s, 0, 100) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 61) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 99) in
  let b16 = wr(b15, 16, 49) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 120) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 97) in
  record_test(b23, 42, 0, 24);

fn test_43(s:ints) -> ints =
  let b0 = wr(s, 0, 98) in
  let b1 = wr(b0, 1, 105) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 95) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 100) in
  let b7 = wr(b6, 7, 100) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 61) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 49) in
  let b14 = wr(b13, 14, 50) in
  let b15 = wr(b14, 15, 55) in
  let b16 = wr(b15, 16, 46) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 46) in
  let b19 = wr(b18, 19, 48) in
  let b20 = wr(b19, 20, 46) in
  let b21 = wr(b20, 21, 49) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 99) in
  let b25 = wr(b24, 25, 108) in
  let b26 = wr(b25, 26, 105) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 110) in
  let b29 = wr(b28, 29, 116) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 123) in
  let b32 = wr(b31, 32, 10) in
  let b33 = wr(b32, 33, 32) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 101) in
  let b36 = wr(b35, 36, 110) in
  let b37 = wr(b36, 37, 97) in
  let b38 = wr(b37, 38, 98) in
  let b39 = wr(b38, 39, 108) in
  let b40 = wr(b39, 40, 101) in
  let b41 = wr(b40, 41, 100) in
  let b42 = wr(b41, 42, 32) in
  let b43 = wr(b42, 43, 61) in
  let b44 = wr(b43, 44, 32) in
  let b45 = wr(b44, 45, 116) in
  let b46 = wr(b45, 46, 114) in
  let b47 = wr(b46, 47, 117) in
  let b48 = wr(b47, 48, 101) in
  let b49 = wr(b48, 49, 10) in
  let b50 = wr(b49, 50, 32) in
  let b51 = wr(b50, 51, 32) in
  let b52 = wr(b51, 52, 111) in
  let b53 = wr(b52, 53, 112) in
  let b54 = wr(b53, 54, 116) in
  let b55 = wr(b54, 55, 105) in
  let b56 = wr(b55, 56, 111) in
  let b57 = wr(b56, 57, 110) in
  let b58 = wr(b57, 58, 115) in
  let b59 = wr(b58, 59, 32) in
  let b60 = wr(b59, 60, 123) in
  let b61 = wr(b60, 61, 10) in
  let b62 = wr(b61, 62, 32) in
  let b63 = wr(b62, 63, 32) in
  let b64 = wr(b63, 64, 32) in
  let b65 = wr(b64, 65, 32) in
  let b66 = wr(b65, 66, 97) in
  let b67 = wr(b66, 67, 32) in
  let b68 = wr(b67, 68, 61) in
  let b69 = wr(b68, 69, 32) in
  let b70 = wr(b69, 70, 34) in
  let b71 = wr(b70, 71, 98) in
  let b72 = wr(b71, 72, 34) in
  let b73 = wr(b72, 73, 10) in
  let b74 = wr(b73, 74, 32) in
  let b75 = wr(b74, 75, 32) in
  let b76 = wr(b75, 76, 125) in
  let b77 = wr(b76, 77, 10) in
  record_test(b77, 43, 0, 78);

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
  let h7 = wr(h6, 7943, 1313685828) in
  let r0 = run_batch_0(h7) in
  let r1 = run_batch_1(r0) in
  let r2 = run_batch_2(r1) in
  let r3 = run_batch_3(r2) in
  let passed = rd(r3, 7937) in
  wr(r3, 7936, passed == 44 ? 1 : 0);
