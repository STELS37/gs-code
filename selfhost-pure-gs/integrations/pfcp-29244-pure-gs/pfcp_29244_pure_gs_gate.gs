// Pure-GS zero-libc strict 3GPP TS 29.244 PFCP (5G Core N4) header,
// IE TLV framing, and anti-DoS security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte reader from packet buffer at s[2000..]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe BE unsigned 16-bit reader (no bit-31 shifts)
fn be16u(s:ints, o:int) -> int = rb(s, o) * 256 + rb(s, o + 1);

fn is_node_msg(mt:int) -> int =
  (mt == 1 || mt == 2 || mt == 5 || mt == 6 || mt == 9 || mt == 10) ? 1 : 0;

fn is_sess_msg(mt:int) -> int =
  (mt == 50 || mt == 51 || mt == 52 || mt == 53 || mt == 54 || mt == 55) ? 1 : 0;

// Critical IE duplicate mask bits:
//  Cause (19) -> 1
//  F-SEID (57) -> 2
//  NodeID (60) -> 4
fn crit_bit(t:int) -> int =
  (t == 19) ? 1 : (t == 57) ? 2 : (t == 60) ? 4 : 0;

fn has_bit(mask:int, b:int) -> int =
  (b == 1) ? (mask % 2)
  : (b == 2) ? ((mask / 2) % 2)
  : (b == 4) ? ((mask / 4) % 2)
  : 0;

// State slots s[0..15]:
//  0: mode
//     0 = CHECK_HEADER
//     1 = PARSE_IE
//     7 = DONE_OK
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  1: pos
//  2: end (buf_len)
//  3: ie_count
//  4: crit_mask
//  8: err (0=OK, 1..11)
//  9: cur_case_id

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// Mode 0: CHECK_HEADER
fn step_check_hdr(s:ints) -> ints =
  let end = r(s, 2) in
  (end < 8 || end > 1500) ? fail(s, 1)
  : let b0 = rb(s, 0) in
    let ver = b0 / 32 in
    let spare = (b0 / 8) % 4 in
    let fo = (b0 / 4) % 2 in
    let mp = (b0 / 2) % 2 in
    let sf = b0 % 2 in
    (ver != 1) ? fail(s, 2)
    : (spare != 0) ? fail(s, 3)
    : let mt = rb(s, 1) in
      let is_n = is_node_msg(mt) in
      let is_s = is_sess_msg(mt) in
      (is_n == 0 && is_s == 0) ? fail(s, 4)
      : (is_s == 1 && sf != 1) ? fail(s, 5)
      : (is_n == 1 && (sf != 0 || mp != 0 || fo != 0)) ? fail(s, 5)
      : let mlen = be16u(s, 2) in
        let min_mlen = (sf == 1) ? 12 : 4 in
        (mlen < min_mlen || 4 + mlen != end) ? fail(s, 6)
        : let hlen = (sf == 1) ? 16 : 8 in
          (mp == 0 && rb(s, hlen - 1) != 0) ? fail(s, 3)
          : w(w(w(w(s, 1, hlen), 3, 0), 4, 0), 0, 1);

// Mode 1: PARSE_IE
fn step_parse_ie(s:ints) -> ints =
  let pos = r(s, 1) in
  let end = r(s, 2) in
  (pos == end) ? w(s, 0, 7)
  : (pos + 4 > end) ? fail(s, 7)
  : let ie_type = be16u(s, pos) in
    let ie_len = be16u(s, pos + 2) in
    let next = pos + 4 + ie_len in
    (next > end) ? fail(s, 8)
    : (ie_type >= 32768 && ie_len < 2) ? fail(s, 9)
    : let cnt = r(s, 3) + 1 in
      (cnt > 16) ? fail(s, 10)
      : let cb = crit_bit(ie_type) in
        let mask = r(s, 4) in
        (cb != 0 && has_bit(mask, cb) == 1) ? fail(s, 11)
        : w(w(w(s, 1, next), 3, cnt), 4, mask + cb);

// Packet builders in s[2000..]
// Minimal Node header (8B): b0=0x20 (ver=1, S=0), mt, mlen=4, seq=1, spare=0
fn load_node_min(s:ints, mt:int) -> ints =
  put8(s, 2000, 32, mt, 0, 4, 0, 0, 1, 0);

// Minimal Session header (16B): b0=0x21 (ver=1, S=1), mt, mlen=12, SEID=1..8, seq=1, spare=0
fn load_sess_min(s:ints, mt:int) -> ints =
  put8(put8(s, 2000, 33, mt, 0, 12, 0, 0, 0, 0), 2008, 0, 0, 0, 1, 0, 0, 1, 0);

// Write N empty IEs of type `t`, len=0 (4B each) starting at `off`
fn put_ie4(s:ints, off:int, t:int, l:int) -> ints =
  put4(s, 2000 + off, t / 256, t % 256, l / 256, l % 256);

fn put_4_ies(s:ints, off:int) -> ints =
  put_ie4(put_ie4(put_ie4(put_ie4(s, off, 96, 0), off + 4, 96, 0), off + 8, 96, 0), off + 12, 96, 0);

// 16 empty IEs (64B) on Node AssocSetupReq (mt=5, mlen=68, total=72)
fn load_16_ies(s:ints) -> ints =
  let s0 = put8(s, 2000, 32, 5, 0, 68, 0, 0, 1, 0) in
  let s1 = put_4_ies(s0, 8) in
  let s2 = put_4_ies(s1, 24) in
  let s3 = put_4_ies(s2, 40) in
  put_4_ies(s3, 56);

// 17 empty IEs (68B) on Node AssocSetupReq (mt=5, mlen=72, total=76)
fn load_17_ies(s:ints) -> ints =
  put_ie4(put8(load_16_ies(s), 2000, 32, 5, 0, 72, 0, 0, 1, 0), 72, 96, 0);

// Duplicate critical IE helper (8B body = 2x 4B IE of type `t`)
fn load_dup_ie(s:ints, t:int) -> ints =
  put_ie4(put_ie4(put8(s, 2000, 32, 5, 0, 12, 0, 0, 1, 0), 8, t, 0), 12, t, 0);

// Enterprise IE (0x8001 = 32769) with `ie_len`
fn load_ent_ie(s:ints, ielen:int) -> ints =
  let mlen = 4 + 4 + ielen in
  put4(put_ie4(put8(s, 2000, 32, 5, mlen / 256, mlen % 256, 0, 0, 1, 0), 8, 32769, ielen), 2012, 0, 1, 0, 0);

fn load_case_frame(s:ints, id:int) -> ints =
  (id == 0) ? load_node_min(s, 1)
  : (id == 1) ? load_node_min(s, 2)
  : (id == 2) ? load_node_min(s, 5)
  : (id == 3) ? load_node_min(s, 6)
  : (id == 4) ? load_node_min(s, 9)
  : (id == 5) ? load_node_min(s, 10)
  : (id == 6) ? load_sess_min(s, 50)
  : (id == 7) ? load_sess_min(s, 51)
  : (id == 8) ? load_sess_min(s, 52)
  : (id == 9) ? load_sess_min(s, 53)
  : (id == 10) ? load_sess_min(s, 54)
  : (id == 11) ? load_sess_min(s, 55)
  : (id == 12) ? w(w(load_sess_min(s, 50), 2000, 35), 2015, 16) // MP=1 + prio
  : (id == 13) ? w(load_sess_min(s, 50), 2000, 37)              // FO=1 on S=1
  : (id == 14) ? load_node_min(s, 1)                            // end=7 < 8
  : (id == 15) ? load_node_min(s, 1)                            // end=1501 > 1500
  : (id == 16) ? w(load_node_min(s, 1), 2000, 0)                // ver=0
  : (id == 17) ? w(load_node_min(s, 1), 2000, 64)               // ver=2
  : (id == 18) ? w(load_node_min(s, 1), 2000, 40)               // spare bit3
  : (id == 19) ? w(load_node_min(s, 1), 2000, 48)               // spare bit4
  : (id == 20) ? w(load_node_min(s, 1), 2007, 1)                // trailing spare != 0
  : (id == 21) ? load_node_min(s, 0)                            // disallowed mt=0
  : (id == 22) ? load_node_min(s, 3)                            // disallowed mt=3
  : (id == 23) ? load_node_min(s, 49)                           // disallowed mt=49
  : (id == 24) ? load_node_min(s, 56)                           // disallowed mt=56
  : (id == 25) ? load_node_min(s, 255)                          // disallowed mt=255
  : (id == 26) ? w(load_node_min(s, 50), 2000, 32)              // sess msg with S=0
  : (id == 27) ? w(load_sess_min(s, 1), 2000, 33)               // node msg with S=1
  : (id == 28) ? w(load_node_min(s, 1), 2003, 5)                // mlen+1
  : (id == 29) ? w(load_node_min(s, 1), 2003, 3)                // mlen<4
  : (id == 30) ? w(load_sess_min(s, 50), 2003, 11)              // sess mlen<12
  : (id == 31) ? w(load_node_min(s, 1), 2003, 13)               // trailing mismatch
  : (id == 32) ? put8(s, 2000, 32, 5, 0, 6, 0, 0, 1, 0)         // truncated IE hdr (2B left)
  : (id == 33) ? put_ie4(put8(s, 2000, 32, 5, 0, 8, 0, 0, 1, 0), 8, 60, 5) // trunc IE val
  : (id == 34) ? load_ent_ie(s, 1)                              // E=1, len=1 (<2) fail
  : (id == 35) ? load_ent_ie(s, 2)                              // E=1, len=2 pass
  : (id == 36) ? load_16_ies(s)                                 // 16 IEs pass
  : (id == 37) ? load_17_ies(s)                                 // 17 IEs fail
  : (id == 38) ? load_dup_ie(s, 60)                             // dup NodeID
  : (id == 39) ? load_dup_ie(s, 19)                             // dup Cause
  : (id == 40) ? load_dup_ie(s, 57)                             // dup F-SEID
  : w(load_node_min(s, 5), 2000, 34);                           // node msg with MP=1

fn case_len(id:int) -> int =
  (id >= 6 && id <= 13) ? 16
  : (id == 14) ? 7
  : (id == 15) ? 1501
  : (id == 27 || id == 30) ? 16
  : (id == 32) ? 10
  : (id == 33) ? 12
  : (id == 34) ? 13
  : (id == 35) ? 14
  : (id == 36) ? 72
  : (id == 37) ? 76
  : (id >= 38 && id <= 40) ? 16
  : 8;

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id == 14 || id == 15) ? 1
  : (id == 16 || id == 17) ? 2
  : (id == 18 || id == 19 || id == 20) ? 3
  : (id >= 21 && id <= 25) ? 4
  : (id == 26 || id == 27) ? 5
  : (id >= 28 && id <= 31) ? 6
  : (id == 32) ? 7
  : (id == 33) ? 8
  : (id == 34) ? 9
  : (id == 35 || id == 36) ? 0
  : (id == 37) ? 10
  : (id >= 38 && id <= 40) ? 11
  : 5;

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
  : (m == 0) ? step_check_hdr(s)
  : (m == 1) ? step_parse_ie(s)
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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1346782032); // "PFCP"

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 14, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 14, s2, 14, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = w(w(s0, 0, 27), 9, 0) in
  summarize(iterate(harness_tick, 800, s1));
