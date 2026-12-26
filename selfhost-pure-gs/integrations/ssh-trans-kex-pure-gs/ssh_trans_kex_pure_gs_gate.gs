// Pure-GS zero-libc strict RFC 4253 SSH Binary Packet Protocol and
// SSH_MSG_KEXINIT (msg=20) weak-algorithm security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Packet byte reader from s[2000..]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe BE 32-bit readers (no signed bit-31 shifts)
fn be32_is_neg(s:ints, o:int) -> int = (rb(s, o) >= 128) ? 1 : 0;
fn be32_pos(s:ints, o:int) -> int =
  rb(s, o) * 16777216 + rb(s, o + 1) * 65536 + rb(s, o + 2) * 256 + rb(s, o + 3);

fn is_tok_char(c:int) -> int = (c >= 33 && c <= 126) ? 1 : 0;

// Weak algorithm token matchers at buffer[ts..ts+tl)
fn m4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (rb(s, o) == a && rb(s, o + 1) == b && rb(s, o + 2) == c && rb(s, o + 3) == d) ? 1 : 0;

fn is_weak_none(s:ints, ts:int, tl:int) -> int =
  (tl == 4 && m4(s, ts, 110, 111, 110, 101) == 1) ? 1 : 0; // "none"

fn is_weak_cbc_suffix(s:ints, ts:int, tl:int) -> int =
  (tl >= 4 && m4(s, ts + tl - 4, 45, 99, 98, 99) == 1) ? 1 : 0; // "-cbc"

fn is_weak_ssh_dss(s:ints, ts:int, tl:int) -> int =
  (tl == 7 && m4(s, ts, 115, 115, 104, 45) == 1
   && rb(s, ts + 4) == 100 && rb(s, ts + 5) == 115 && rb(s, ts + 6) == 115) ? 1 : 0; // "ssh-dss"

fn is_weak_arcfour(s:ints, ts:int, tl:int) -> int =
  (tl == 7 && m4(s, ts, 97, 114, 99, 102) == 1
   && rb(s, ts + 4) == 111 && rb(s, ts + 5) == 117 && rb(s, ts + 6) == 114) ? 1 : 0; // "arcfour"

fn is_weak_hmac_md5(s:ints, ts:int, tl:int) -> int =
  (tl == 8 && m4(s, ts, 104, 109, 97, 99) == 1
   && m4(s, ts + 4, 45, 109, 100, 53) == 1) ? 1 : 0; // "hmac-md5"

fn is_weak_g1_sha1(s:ints, ts:int, tl:int) -> int =
  (tl == 11 && m4(s, ts, 103, 114, 111, 117) == 1
   && m4(s, ts + 4, 112, 49, 45, 115) == 1
   && rb(s, ts + 8) == 104 && rb(s, ts + 9) == 97 && rb(s, ts + 10) == 49) ? 1 : 0; // "group1-sha1"

fn is_weak_dh_g1_sha1(s:ints, ts:int, tl:int) -> int =
  (tl == 26
   && m4(s, ts, 100, 105, 102, 102) == 1     // "diff"
   && m4(s, ts + 15, 103, 114, 111, 117) == 1 // "grou"
   && m4(s, ts + 22, 115, 104, 97, 49) == 1   // "sha1"
   && rb(s, ts + 19) == 112 && rb(s, ts + 20) == 49 && rb(s, ts + 21) == 45) ? 1 : 0;

fn is_weak_algo(s:ints, ts:int, tl:int) -> int =
  (is_weak_none(s, ts, tl) == 1
   || is_weak_cbc_suffix(s, ts, tl) == 1
   || is_weak_ssh_dss(s, ts, tl) == 1
   || is_weak_arcfour(s, ts, tl) == 1
   || is_weak_hmac_md5(s, ts, tl) == 1
   || is_weak_g1_sha1(s, ts, tl) == 1
   || is_weak_dh_g1_sha1(s, ts, tl) == 1) ? 1 : 0;

// State slots s[0..15]:
//  0: mode
//     0 = CHECK_FRAME
//     1 = CHECK_KEX_HDR
//     2 = NL_READ_LEN
//     3 = NL_SCAN_BYTES
//     4 = CHECK_TRAILER
//     7 = DONE_OK
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  1: pos
//  2: end (buf_len)
//  3: payload_end (5 + payload_len)
//  4: nl_idx (0..10)
//  5: nl_end
//  6: tok_start
//  8: err (0=OK, 1..14)
//  9: cur_case_id

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// Mode 0: CHECK_FRAME (RFC 4253 Binary Packet Protocol)
fn step_check_frame(s:ints) -> ints =
  let end = r(s, 2) in
  (end < 12) ? fail(s, 1)
  : (end > 35000) ? fail(s, 2)
  : (be32_is_neg(s, 0) == 1) ? fail(s, 3)
  : let pkt_len = be32_pos(s, 0) in
    (4 + pkt_len != end) ? fail(s, 3)
    : (end % 8 != 0) ? fail(s, 4)
    : let pad_len = rb(s, 4) in
      (pad_len < 4) ? fail(s, 5)
      : let pay_len = pkt_len - pad_len - 1 in
        (pay_len < 1) ? fail(s, 6)
        : w(w(w(s, 1, 5), 3, 5 + pay_len), 0, 1);

// Mode 1: CHECK_KEX_HDR (msg=20 + 16B cookie)
fn step_kex_hdr(s:ints) -> ints =
  let pend = r(s, 3) in
  (rb(s, 5) != 20) ? fail(s, 7)
  : (22 > pend) ? fail(s, 8)
  : w(w(w(s, 1, 22), 4, 0), 0, 2);

// Mode 2: NL_READ_LEN (10 name-lists)
fn step_nl_len(s:ints) -> ints =
  let nl_idx = r(s, 4) in
  (nl_idx == 10) ? w(s, 0, 4)
  : let pos = r(s, 1) in
    let pend = r(s, 3) in
    (pos + 4 > pend) ? fail(s, 9)
    : (be32_is_neg(s, pos) == 1) ? fail(s, 9)
    : let nlen = be32_pos(s, pos) in
      let nend = pos + 4 + nlen in
      (nend > pend) ? fail(s, 9)
      : (nlen == 0) ? w(w(s, 1, nend), 4, nl_idx + 1)
      : w(w(w(w(s, 1, pos + 4), 5, nend), 6, pos + 4), 0, 3);

// Mode 3: NL_SCAN_BYTES (comma-separated printable ASCII + weak algo denylist)
fn step_nl_scan(s:ints) -> ints =
  let pos = r(s, 1) in
  let nend = r(s, 5) in
  let ts = r(s, 6) in
  (pos == nend) ?
    let tl = pos - ts in
    (tl <= 0) ? fail(s, 10)
    : (is_weak_algo(s, ts, tl) == 1) ? fail(s, 11)
    : w(w(w(s, 1, nend), 4, r(s, 4) + 1), 0, 2)
  : let c = rb(s, pos) in
    (c == 44) ?
      let tl = pos - ts in
      (tl <= 0) ? fail(s, 10)
      : (is_weak_algo(s, ts, tl) == 1) ? fail(s, 11)
      : w(w(s, 1, pos + 1), 6, pos + 1)
    : (is_tok_char(c) == 0) ? fail(s, 10)
    : w(s, 1, pos + 1);

// Mode 4: CHECK_TRAILER (first_kex_packet_follows + reserved=0)
fn step_trailer(s:ints) -> ints =
  let pos = r(s, 1) in
  let pend = r(s, 3) in
  (pos + 5 != pend) ? fail(s, 12)
  : let fkpf = rb(s, pos) in
    (fkpf != 0 && fkpf != 1) ? fail(s, 13)
    : (be32_is_neg(s, pos + 1) == 1 || be32_pos(s, pos + 1) != 0) ? fail(s, 14)
    : w(s, 0, 7);

// Canonical valid KEXINIT packet builder (72 bytes, 8B-aligned):
//  [0..3]: pkt_len = 68 (0x00000044) => total = 72
//  [4]:    pad_len = 5
//  [5]:    msg_id = 20 (SSH_MSG_KEXINIT)
//  [6..21]: 16B cookie (zeros)
//  [22..61]: 10 empty name-lists (40B zeros) => payload_end = 67
//  [62]:   first_kex_packet_follows = 0
//  [63..66]: reserved = 0
//  [67..71]: 5B padding
// Helper to write a clean 72B base
fn base72(s:ints) -> ints =
  w(w(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(put4(s,
    2000, 0, 0, 0, 68), 2004, 5, 20, 0, 0),
    2008, 0, 0, 0, 0), 2012, 0, 0, 0, 0),
    2016, 0, 0, 0, 0), 2020, 0, 0, 0, 0),
    2024, 0, 0, 0, 0), 2028, 0, 0, 0, 0),
    2032, 0, 0, 0, 0), 2036, 0, 0, 0, 0),
    2040, 0, 0, 0, 0), 2044, 0, 0, 0, 0),
    2048, 0, 0, 0, 0), 2052, 0, 0, 0, 0),
    2056, 0, 0, 0, 0), 2060, 0, 0, 0, 0),
    2064, 0, 0, 0, 0), 2068, 0, 0, 0, 0), 2072, 0), 2073, 0);

// Base 80B packet (pkt_len=76, pad_len=5, nl[0] len=8 bytes at [26..33], payload_end=75)
fn base80_nl0_8(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  let s1 = base72(s) in
  put8(put8(put4(s1, 2000, 0, 0, 0, 76), 2022, 0, 0, 0, 8, a, b, c, d), 2030, e, f, g, h, 0, 0, 0, 0);

fn nl0_7(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints =
  let s1 = put4(base72(s), 2000, 0, 0, 0, 76) in
  let s2 = w(s1, 2004, 6) in
  put8(put4(s2, 2022, 0, 0, 0, 7), 2026, a, b, c, d, e, f, g, 0);

fn nl0_4(s:ints, a:int, b:int, c:int, d:int) -> ints =
  let s1 = put4(base72(s), 2000, 0, 0, 0, 76) in
  let s2 = w(s1, 2004, 9) in
  put8(s2, 2022, 0, 0, 0, 4, a, b, c, d);

fn nl0_11(s:ints) -> ints =
  // "group1-sha1" (11B) in 88B pkt (pkt_len=84, pad_len=10, payload_end=78)
  let s1 = put4(base72(s), 2000, 0, 0, 0, 84) in
  let s2 = w(s1, 2004, 10) in
  put8(put8(s2, 2022, 0, 0, 0, 11, 103, 114, 111, 117), 2030, 112, 49, 45, 115, 104, 97, 49, 0);

fn nl0_26_dh_g1(s:ints) -> ints =
  // "diffie-hellman-group1-sha1" (26B) in 104B pkt (pkt_len=100, pad_len=11, payload_end=93)
  let s1 = put4(base72(s), 2000, 0, 0, 0, 100) in
  let s2 = w(s1, 2004, 11) in
  let s3 = put8(s2, 2022, 0, 0, 0, 26, 100, 105, 102, 102) in
  let s4 = put8(s3, 2030, 105, 101, 45, 104, 101, 108, 108, 109) in
  let s5 = put8(s4, 2038, 97, 110, 45, 103, 114, 111, 117, 112) in
  put8(s5, 2046, 49, 45, 115, 104, 97, 49, 0, 0);

fn nl0_valid_tok(s:ints, a:int, b:int, c:int, d:int) -> ints =
  nl0_4(s, a, b, c, d);

fn load_case_frame(s:ints, id:int) -> ints =
  (id == 0) ? base72(s)
  : (id == 1) ? w(base72(s), 2062, 1)                         // fkpf=1 valid
  : (id == 2) ? nl0_valid_tok(s, 101, 100, 50, 53)            // "ed25" valid token
  : (id == 3) ? nl0_valid_tok(s, 97, 44, 98, 99)              // "a,bc" valid list
  : (id == 4) ? nl0_7(s, 115, 115, 104, 45, 114, 115, 97)     // "ssh-rsa"
  : (id == 5) ? base80_nl0_8(s, 99, 104, 97, 99, 104, 97, 50, 48) // "chacha20"
  : (id == 6) ? w(put4(w(base72(s), 2004, 4), 2022, 0, 0, 0, 1), 2026, 97)// pad_len=4 exact (nl0='a', 72B)
  : (id == 7) ? put4(w(put4(w(base72(s), 2004, 12), 2000, 0, 0, 0, 76), 2026, 97), 2022, 0, 0, 0, 1)// pad_len=12 (nl0='a', 80B)
  : (id == 8) ? nl0_valid_tok(s, 120, 44, 121, 49)            // "x,y1"
  : (id == 9) ? nl0_valid_tok(s, 107, 101, 120, 49)           // "kex1"
  : (id == 10) ? base80_nl0_8(s, 97, 101, 115, 49, 50, 56, 103, 99) // "aes128gc"
  : (id == 11) ? base80_nl0_8(s, 104, 109, 97, 99, 115, 50, 53, 54) // "hmacs256"
  : (id == 12) ? nl0_valid_tok(s, 122, 108, 105, 98)          // "zlib"
  : (id == 13) ? w(base72(s), 2006, 255)                      // non-zero cookie byte
  : (id == 14) ? base72(s)                                    // end=11 < 12
  : (id == 15) ? base72(s)                                    // end=35001 > 35000
  : (id == 16) ? put4(base72(s), 2000, 128, 0, 0, 1)          // neg pkt_len
  : (id == 17) ? put4(base72(s), 2000, 0, 0, 0, 69)           // pkt_len+1
  : (id == 18) ? put4(base72(s), 2000, 0, 0, 0, 67)           // pkt_len-1
  : (id == 19) ? put4(base72(s), 2000, 0, 0, 0, 69)           // end=73 not %8
  : (id == 20) ? w(base72(s), 2004, 3)                        // pad_len=3 < 4
  : (id == 21) ? w(base72(s), 2004, 0)                        // pad_len=0 < 4
  : (id == 22) ? w(base72(s), 2004, 67)                       // payload_len=0
  : (id == 23) ? w(base72(s), 2005, 21)                       // msg_id=21 != 20
  : (id == 24) ? w(base72(s), 2004, 51)                       // truncated cookie (pend=21<22)
  : (id == 25) ? w(base72(s), 2004, 15)                       // truncated nl len
  : (id == 26) ? w(base72(s), 2025, 50)                       // truncated nl body (nend=76>67)
  : (id == 27) ? put4(w(base72(s), 2004, 4), 2000, 0, 0, 0, 68) // trailing byte in payload
  : (id == 28) ? w(base72(s), 2062, 2)                        // fkpf=2
  : (id == 29) ? w(base72(s), 2066, 1)                        // reserved != 0
  : (id == 30) ? nl0_valid_tok(s, 97, 32, 98, 99)             // space 0x20
  : (id == 31) ? nl0_valid_tok(s, 97, 0, 98, 99)              // NUL 0x00
  : (id == 32) ? nl0_valid_tok(s, 97, 44, 44, 98)             // "a,,b"
  : (id == 33) ? nl0_valid_tok(s, 44, 97, 98, 99)             // ",abc"
  : (id == 34) ? nl0_valid_tok(s, 97, 98, 99, 44)             // "abc,"
  : (id == 35) ? nl0_26_dh_g1(s)                              // diffie-hellman-group1-sha1
  : (id == 36) ? nl0_11(s)                                    // group1-sha1
  : (id == 37) ? nl0_7(s, 115, 115, 104, 45, 100, 115, 115)   // ssh-dss
  : (id == 38) ? nl0_7(s, 97, 114, 99, 102, 111, 117, 114)    // arcfour
  : (id == 39) ? base80_nl0_8(s, 104, 109, 97, 99, 45, 109, 100, 53) // hmac-md5
  : (id == 40) ? base80_nl0_8(s, 51, 100, 101, 115, 45, 99, 98, 99)  // 3des-cbc
  : nl0_valid_tok(s, 110, 111, 110, 101);                     // "none"

fn case_len(id:int) -> int =
  (id == 2 || id == 3 || id == 4 || id == 5 || id == 7 || id == 8 || id == 9
   || id == 10 || id == 11 || id == 12) ? 80
  : (id == 14) ? 11
  : (id == 15) ? 35001
  : (id == 19) ? 73
  : (id >= 30 && id <= 34) ? 80
  : (id == 35) ? 104
  : (id == 36) ? 88
  : (id >= 37 && id <= 41) ? 80
  : 72;

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id == 14) ? 1
  : (id == 15) ? 2
  : (id >= 16 && id <= 18) ? 3
  : (id == 19) ? 4
  : (id == 20 || id == 21) ? 5
  : (id == 22) ? 6
  : (id == 23) ? 7
  : (id == 24) ? 8
  : (id == 25 || id == 26) ? 9
  : (id == 27) ? 12
  : (id == 28) ? 13
  : (id == 29) ? 14
  : (id >= 30 && id <= 34) ? 10
  : 11;

fn init_case_state(s:ints, id:int) -> ints =
  let s1 = load_case_frame(s, id) in
  w(w(put8(s1, 0, 0, 0, case_len(id), 0, 0, 0, 0, 0), 8, 0), 9, id);

fn record_and_next(s:ints) -> ints =
  let id = r(s, 9) in
  let got = r(s, 8) in
  let ok = (got == case_exp(id)) ? 1 : 0 in
  let s1 = w(w(s, 7944 + id, ok), 7986 + id, got) in
  (id + 1 >= 42) ? w(s1, 0, 28) : w(w(s1, 9, id + 1), 0, 27);

// Single flat state-machine loop across all 42 test cases (zero nested iterate)
fn harness_tick(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? init_case_state(s, r(s, 9))
  : (m == 26) ? record_and_next(s)
  : (m == 7) ? w(s, 0, 26)
  : (m == 0) ? step_check_frame(s)
  : (m == 1) ? step_kex_hdr(s)
  : (m == 2) ? step_nl_len(s)
  : (m == 3) ? step_nl_scan(s)
  : (m == 4) ? step_trailer(s)
  : s;

fn zero_step(s:ints, i:int, o:int) -> ints = w(s, o + i, 0);
fn sum_flag_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, 7944 + base + i));
fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) == 0) ? w(s, 7939, i + 1) : s;

fn __l_emit_hdr(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let g1 = (r(s, 7940) == 14) ? 1 : 0 in
  let g2 = (r(s, 7941) == 14) ? 1 : 0 in
  let g3 = (r(s, 7942) == 14) ? 1 : 0 in
  let all = (passed == 42 && ff == 0) ? 1 : 0 in
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1262835762); // "KEX2"

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 14, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 14, s2, 14, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = w(w(s0, 0, 27), 9, 0) in
  summarize(iterate(harness_tick, 1400, s1));
