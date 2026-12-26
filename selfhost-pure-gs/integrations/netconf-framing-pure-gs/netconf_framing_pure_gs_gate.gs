// RFC 6242 NETCONF Framing & RPC Security Verifier Guard
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input NETCONF wire bytes
//   s[512..1023]  : reassembled payload bytes
//   s[1024..1047] : parser state & outputs
//     1024=err, 1025=off, 1026=tlen, 1027=strict_1_1, 1028=ro_mode,
//     1029=done, 1030=chunks, 1031=plen, 1032=op_id, 1033=scan_err, 1034=tmp_val
//   s[7936..7943] : (overall_ok, passed, total, last_fail, frame_ok, sec_ok, abi_ver=1, magic=0x4E434647)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = w(w(s, i, a & 255), i + 1, b & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wb8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, arg:int) -> ints =
  let src_off = r(s, 1025) in
  let dst_off = r(s, 1031) in
  w(s, 512 + dst_off + i, u8(s, src_off + i));

fn __l_fail(s:ints, code:int) -> ints =
  w(w(s, 1024, code), 1029, 1);

// ---------------------------------------------------------------------------
// Payload scanners (strictly flat iterate, no nested iterate)
// ---------------------------------------------------------------------------
fn is_bad_ctrl(c:int) -> int =
  (c == 127 || (c < 32 && c != 9 && c != 10 && c != 13)) ? 1 : 0;

fn scan_ctrl_xxe_step(s:ints, i:int, plen:int) -> ints =
  let err = r(s, 1033) in
  let c = u8(s, 512 + i) in
  let has4_eom = (i + 3) < plen ?
    ((u8(s, 512 + i) == 10 && u8(s, 512 + i + 1) == 35 && u8(s, 512 + i + 2) == 35 && u8(s, 512 + i + 3) == 10) ? 1 : 0) : 0 in
  let has6_leg = (i + 5) < plen ?
    ((u8(s, 512 + i) == 93 && u8(s, 512 + i + 1) == 93 && u8(s, 512 + i + 2) == 62 &&
      u8(s, 512 + i + 3) == 93 && u8(s, 512 + i + 4) == 93 && u8(s, 512 + i + 5) == 62) ? 1 : 0) : 0 in
  let has_doc = (i + 8) < plen ?
    ((u8(s, 512 + i) == 60 && u8(s, 512 + i + 1) == 33 && u8(s, 512 + i + 2) == 68 &&
      u8(s, 512 + i + 3) == 79 && u8(s, 512 + i + 4) == 67 && u8(s, 512 + i + 5) == 84 &&
      u8(s, 512 + i + 6) == 89 && u8(s, 512 + i + 7) == 80 && u8(s, 512 + i + 8) == 69) ? 1 : 0) : 0 in
  let has_ent = (i + 7) < plen ?
    ((u8(s, 512 + i) == 60 && u8(s, 512 + i + 1) == 33 && u8(s, 512 + i + 2) == 69 &&
      u8(s, 512 + i + 3) == 78 && u8(s, 512 + i + 4) == 84 && u8(s, 512 + i + 5) == 73 &&
      u8(s, 512 + i + 6) == 84 && u8(s, 512 + i + 7) == 89) ? 1 : 0) : 0 in
  err != 0 ? s :
  is_bad_ctrl(c) == 1 ? w(s, 1033, 8) :
  (has4_eom == 1 || has6_leg == 1) ? w(s, 1033, 7) :
  (has_doc == 1 || has_ent == 1) ? w(s, 1033, 9) :
  s;

// Check exact prefix match in payload buffer s[512..]
fn p_eq(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (u8(s, 512 + off) == a && u8(s, 512 + off + 1) == b &&
   u8(s, 512 + off + 2) == c && u8(s, 512 + off + 3) == d) ? 1 : 0;

// Validate <rpc message-id="..."> and return start of inner operation element
fn find_gt_step(s:ints, i:int, plen:int) -> ints =
  let cur = r(s, 1034) in
  let c = u8(s, 512 + i) in
  (cur != 0 || i < 17 || i >= plen) ? s :
  c == 62 ? w(s, 1034, i) : s;

fn find_quote_step(s:ints, i:int, plen:int) -> ints =
  let cur = r(s, 1034) in
  let c = u8(s, 512 + i) in
  (cur != 0 || i < 17 || i >= plen) ? s :
  c == 34 ? w(s, 1034, i) : s;

// Match operation name starting right after '<' at s[512 + op_off ..]
fn is_op_end(c:int) -> int = (c == 47 || c == 62 || c == 32) ? 1 : 0;

fn match_op_id(s:ints, o:int, plen:int) -> int =
  let c0 = u8(s, 512 + o) in
  let c1 = u8(s, 512 + o + 1) in
  let c2 = u8(s, 512 + o + 2) in
  let c3 = u8(s, 512 + o + 3) in
  // get (3)
  ((o + 3) < plen && c0 == 103 && c1 == 101 && c2 == 116 && is_op_end(c3) == 1) ? 1 :
  // get-config (10)
  ((o + 10) < plen && c0 == 103 && c1 == 101 && c2 == 116 && c3 == 45 &&
   p_eq(s, o + 4, 99, 111, 110, 102) == 1 && u8(s, 512 + o + 8) == 105 &&
   u8(s, 512 + o + 9) == 103 && is_op_end(u8(s, 512 + o + 10)) == 1) ? 2 :
  // get-schema (10)
  ((o + 10) < plen && c0 == 103 && c1 == 101 && c2 == 116 && c3 == 45 &&
   p_eq(s, o + 4, 115, 99, 104, 101) == 1 && u8(s, 512 + o + 8) == 109 &&
   u8(s, 512 + o + 9) == 97 && is_op_end(u8(s, 512 + o + 10)) == 1) ? 3 :
  // edit-config (11)
  ((o + 11) < plen && p_eq(s, o, 101, 100, 105, 116) == 1 && u8(s, 512 + o + 4) == 45 &&
   p_eq(s, o + 5, 99, 111, 110, 102) == 1 && u8(s, 512 + o + 9) == 105 &&
   u8(s, 512 + o + 10) == 103 && is_op_end(u8(s, 512 + o + 11)) == 1) ? 4 :
  // delete-config (13)
  ((o + 13) < plen && p_eq(s, o, 100, 101, 108, 101) == 1 && u8(s, 512 + o + 4) == 116 &&
   u8(s, 512 + o + 5) == 101 && u8(s, 512 + o + 6) == 45 &&
   p_eq(s, o + 7, 99, 111, 110, 102) == 1 && u8(s, 512 + o + 11) == 105 &&
   u8(s, 512 + o + 12) == 103 && is_op_end(u8(s, 512 + o + 13)) == 1) ? 5 :
  // copy-config (11)
  ((o + 11) < plen && p_eq(s, o, 99, 111, 112, 121) == 1 && u8(s, 512 + o + 4) == 45 &&
   p_eq(s, o + 5, 99, 111, 110, 102) == 1 && u8(s, 512 + o + 9) == 105 &&
   u8(s, 512 + o + 10) == 103 && is_op_end(u8(s, 512 + o + 11)) == 1) ? 6 :
  // kill-session (12)
  ((o + 12) < plen && p_eq(s, o, 107, 105, 108, 108) == 1 && u8(s, 512 + o + 4) == 45 &&
   p_eq(s, o + 5, 115, 101, 115, 115) == 1 && u8(s, 512 + o + 9) == 105 &&
   u8(s, 512 + o + 10) == 111 && u8(s, 512 + o + 11) == 110 &&
   is_op_end(u8(s, 512 + o + 12)) == 1) ? 7 :
  // commit (6) - mutating (rejected in ro_mode, not in basic allowlist otherwise)
  ((o + 6) < plen && p_eq(s, o, 99, 111, 109, 109) == 1 && u8(s, 512 + o + 4) == 105 &&
   u8(s, 512 + o + 5) == 116 && is_op_end(u8(s, 512 + o + 6)) == 1) ? 8 :
  // lock (4) - mutating (rejected in ro_mode)
  ((o + 4) < plen && p_eq(s, o, 108, 111, 99, 107) == 1 && is_op_end(u8(s, 512 + o + 4)) == 1) ? 9 :
  0;

// ---------------------------------------------------------------------------
// Security validation pipeline over reassembled payload s[512 .. 512+plen-1]
// ---------------------------------------------------------------------------
fn __l_sec_op_policy(s:ints, op_id:int) -> ints =
  let ro = r(s, 1028) in
  op_id == 0 ? __l_fail(s, 11) :
  (ro == 1 && op_id >= 4) ? __l_fail(w(s, 1032, op_id), 12) :
  (op_id >= 8) ? __l_fail(w(s, 1032, op_id), 11) :
  w(w(s, 1032, op_id), 1029, 1);

fn __l_sec_op(s:ints, gt_pos:int, plen:int) -> ints =
  let o = gt_pos + 1 in
  (o >= plen || u8(s, 512 + o) != 60) ? __l_fail(s, 10) :
  __l_sec_op_policy(s, match_op_id(s, o + 1, plen));

fn __l_sec_gt(s:ints, plen:int) -> ints =
  let s1 = iterate(find_gt_step, plen, w(s, 1034, 0), plen) in
  let gt = r(s1, 1034) in
  gt == 0 ? __l_fail(s1, 10) :
  __l_sec_op(s1, gt, plen);

fn __l_sec_rpc_hdr(s:ints, plen:int) -> ints =
  // Check exact "<rpc message-id=\"" (17 bytes)
  let ok_hdr = (plen >= 18 &&
    p_eq(s, 0, 60, 114, 112, 99) == 1 && u8(s, 512 + 4) == 32 &&
    p_eq(s, 5, 109, 101, 115, 115) == 1 && p_eq(s, 9, 97, 103, 101, 45) == 1 &&
    p_eq(s, 13, 105, 100, 61, 34) == 1) ? 1 : 0 in
  let s1 = iterate(find_quote_step, plen, w(s, 1034, 0), plen) in
  let qpos = r(s1, 1034) in
  ok_hdr == 0 ? __l_fail(s1, 10) :
  (qpos == 0 || qpos == 17) ? __l_fail(s1, 10) :
  __l_sec_gt(s1, plen);

fn validate_payload_sec(s:ints) -> ints =
  let plen = r(s, 1031) in
  let s1 = iterate(scan_ctrl_xxe_step, plen, w(s, 1033, 0), plen) in
  let se = r(s1, 1033) in
  se != 0 ? __l_fail(s1, se) :
  __l_sec_rpc_hdr(s1, plen);

// ---------------------------------------------------------------------------
// RFC 6242 chunk size parser (canonical non-zero decimal ASCII, 1..4096)
// Reads from s[off..tlen-1], stores (size, next_off, err) in (1034, 1025, 1033)
// ---------------------------------------------------------------------------
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn parse_chunk_size_at(s:ints, o:int, tlen:int) -> ints =
  let d0 = o < tlen ? u8(s, o) : 0 in
  let d1 = (o + 1) < tlen ? u8(s, o + 1) : 0 in
  let d2 = (o + 2) < tlen ? u8(s, o + 2) : 0 in
  let d3 = (o + 3) < tlen ? u8(s, o + 3) : 0 in
  let d4 = (o + 4) < tlen ? u8(s, o + 4) : 0 in
  o >= tlen ? w(s, 1033, 1) :
  d0 == 48 ? ((o + 1) >= tlen ? w(s, 1033, 1) : (d1 == 10 ? w(s, 1033, 3) : w(s, 1033, 2))) :
  is_dig(d0) == 0 ? w(s, 1033, 2) :
  (o + 1) >= tlen ? w(s, 1033, 1) :
  d1 == 10 ? w(w(w(s, 1034, d0 - 48), 1025, o + 2), 1033, 0) :
  is_dig(d1) == 0 ? w(s, 1033, 2) :
  (o + 2) >= tlen ? w(s, 1033, 1) :
  d2 == 10 ? w(w(w(s, 1034, (d0 - 48) * 10 + (d1 - 48)), 1025, o + 3), 1033, 0) :
  is_dig(d2) == 0 ? w(s, 1033, 2) :
  (o + 3) >= tlen ? w(s, 1033, 1) :
  d3 == 10 ? w(w(w(s, 1034, (d0 - 48) * 100 + (d1 - 48) * 10 + (d2 - 48)), 1025, o + 4), 1033, 0) :
  is_dig(d3) == 0 ? w(s, 1033, 2) :
  (o + 4) >= tlen ? w(s, 1033, 1) :
  d4 == 10 ?
    (((d0 - 48) * 1000 + (d1 - 48) * 100 + (d2 - 48) * 10 + (d3 - 48)) > 4096 ?
      w(s, 1033, 3) :
      w(w(w(s, 1034, (d0 - 48) * 1000 + (d1 - 48) * 100 + (d2 - 48) * 10 + (d3 - 48)), 1025, o + 5), 1033, 0)) :
  is_dig(d4) == 1 ? w(s, 1033, 3) : w(s, 1033, 2);

// ---------------------------------------------------------------------------
// RFC 6242 chunked framing parser (flat step — copies chunk bytes via helper)
// Note: copies up to 16 bytes? No, we use a non-nested step!
// To keep zero nested iterate, parse_chunked_all runs chunk framing first,
// then copies payload in a single flat iterate after? Wait: chunk copy uses
// a 2-part flat step: mode=header vs mode=data-byte!
// That handles arbitrary chunk sizes (up to 512 bytes) with ZERO nested iterate!
// ---------------------------------------------------------------------------
// State: 1035 = rem_bytes in current chunk (0 = expecting header)
fn nc_byte_step(s:ints, _idx:int, _d:int) -> ints =
  let done = r(s, 1029) in
  let rem = r(s, 1035) in
  let off = r(s, 1025) in
  let tlen = r(s, 1026) in
  let plen = r(s, 1031) in
  let chunks = r(s, 1030) in
  done != 0 ? s :
  rem > 0 ?
    (off >= tlen ? __l_fail(s, 1) :
     w(w(w(w(s, 512 + plen, u8(s, off)), 1031, plen + 1), 1025, off + 1), 1035, rem - 1)) :
  // rem == 0: expecting "\n##\n" terminator OR "\n#<size>\n" chunk header
  (off + 1) >= tlen ? __l_fail(s, 1) :
  (u8(s, off) != 10 || u8(s, off + 1) != 35) ? __l_fail(s, chunks == 0 ? 2 : 5) :
  // Check "\n##\n"
  ((off + 3) < tlen && u8(s, off + 2) == 35 && u8(s, off + 3) == 10) ?
    (chunks == 0 ? __l_fail(s, 2) :
     (off + 4) == tlen ? w(s, 1029, 1) : __l_fail(s, 5)) :
  chunks >= 16 ? __l_fail(s, 4) :
  __l_nc_hdr(s, off + 2, tlen, chunks);

fn __l_nc_hdr(s:ints, ho:int, tlen:int, chunks:int) -> ints =
  let s1 = parse_chunk_size_at(s, ho, tlen) in
  let se = r(s1, 1033) in
  let sz = r(s1, 1034) in
  se != 0 ? __l_fail(s1, se) :
  (sz < 1 || sz > 4096) ? __l_fail(s1, 3) :
  w(w(s1, 1035, sz), 1030, chunks + 1);

fn is_legacy_eom_at(s:ints, o:int) -> int =
  (u8(s, o) == 93 && u8(s, o + 1) == 93 && u8(s, o + 2) == 62 &&
   u8(s, o + 3) == 93 && u8(s, o + 4) == 93 && u8(s, o + 5) == 62) ? 1 : 0;

fn parse_legacy_frame(s:ints, tlen:int) -> ints =
  let s1 = iterate(copy_step, tlen - 6, w(w(s, 1025, 0), 1031, 0), 0) in
  w(w(s1, 1031, tlen - 6), 1029, 1);

fn __l_nc_after_frame(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1029) == 0 ? __l_fail(s, 5) :
  validate_payload_sec(w(s, 1029, 0));

fn __l_nc_chunked(s:ints) -> ints =
  __l_nc_after_frame(iterate(nc_byte_step, 320, s, 0));

fn __l_nc_legacy(s:ints, tlen:int, strict:int) -> ints =
  strict == 1 ? __l_fail(s, 6) :
  __l_nc_after_frame(parse_legacy_frame(s, tlen));

fn parse_netconf(s:ints, total_len:int, strict_1_1:int, ro_mode:int) -> ints =
  let s0 = w(w(w(zero_range(s, 1024, 16), 1026, total_len), 1027, strict_1_1), 1028, ro_mode) in
  total_len < 4 ? __l_fail(s0, 1) :
  (total_len >= 6 && is_legacy_eom_at(s0, total_len - 6) == 1) ? __l_nc_legacy(s0, total_len, strict_1_1) :
  __l_nc_chunked(s0);

// ---------------------------------------------------------------------------
// Packet builder helpers
// ---------------------------------------------------------------------------
fn put_rpc_get(s:ints, i:int) -> ints =
  // "<rpc message-id=\"1\"><get/></rpc>" (32 bytes)
  let s0 = wb8(s, i, 60, 114, 112, 99, 32, 109, 101, 115) in
  let s1 = wb8(s0, i + 8, 115, 97, 103, 101, 45, 105, 100, 61) in
  let s2 = wb8(s1, i + 16, 34, 49, 34, 62, 60, 103, 101, 116) in
  wb8(s2, i + 24, 47, 62, 60, 47, 114, 112, 99, 62);

fn put_rpc_hdr(s:ints, i:int) -> ints =
  // "<rpc message-id=\"1\">" (20 bytes)
  let s0 = wb8(s, i, 60, 114, 112, 99, 32, 109, 101, 115) in
  let s1 = wb8(s0, i + 8, 115, 97, 103, 101, 45, 105, 100, 61) in
  wb4(s1, i + 16, 34, 49, 34, 62);

fn put_eom(s:ints, i:int) -> ints = wb4(s, i, 10, 35, 35, 10);
fn put_leg(s:ints, i:int) -> ints = wb4(wb2(s, i, 93, 93), i + 2, 62, 93, 93, 62);
fn wrap32_get(s:ints) -> ints =
  // "\n#32\n" (5) + rpc_get (32) + "\n##\n" (4) = 41 bytes
  put_eom(put_rpc_get(wb4(wb1(zero_range(s, 0, 256), 0, 10), 1, 35, 51, 50, 10), 5), 37);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// Helper to write a 1-byte chunk "\n#1\n<c>\n##\n"
fn put_ch1(s:ints, i:int, c:int) -> ints =
  wb4(wb1(s, i, 10), i + 1, 35, 49, 10, c);

// 16 chunks carrying 32 bytes (2 bytes each)
fn put_ch2(s:ints, i:int, a:int, b:int) -> ints =
  wb4(wb2(s, i, 10, 35), i + 2, 50, 10, a, b);

fn build_16ch_get(s:ints) -> ints =
  let s0 = zero_range(s, 0, 256) in
  let s1 = put_ch2(put_ch2(put_ch2(put_ch2(s0, 0, 60, 114), 6, 112, 99), 12, 32, 109), 18, 101, 115) in
  let s2 = put_ch2(put_ch2(put_ch2(put_ch2(s1, 24, 115, 97), 30, 103, 101), 36, 45, 105), 42, 100, 61) in
  let s3 = put_ch2(put_ch2(put_ch2(put_ch2(s2, 48, 34, 49), 54, 34, 62), 60, 60, 103), 66, 101, 116) in
  let s4 = put_ch2(put_ch2(put_ch2(put_ch2(s3, 72, 47, 62), 78, 60, 47), 84, 114, 112), 90, 99, 62) in
  put_eom(s4, 96);

// ---------------------------------------------------------------------------
// Checks 0..20: RFC 6242 framing & chunk bounds
// ---------------------------------------------------------------------------
fn run_f0(s:ints) -> ints =
  // 0: valid 1-chunk <get/>
  let s0 = chk_eq(parse_netconf(wrap32_get(s), 41, 1, 0), 0, 1024, 0) in
  // 1: valid 2-chunk (20 + 12) <get/>
  let b1a = put_rpc_hdr(wb4(wb1(zero_range(s0, 0, 256), 0, 10), 1, 35, 50, 48, 10), 5) in
  let b1b = wb4(wb1(b1a, 25, 10), 26, 35, 49, 50, 10) in
  let b1c = put_eom(wb8(wb4(b1b, 30, 60, 103, 101, 116), 34, 47, 62, 60, 47, 114, 112, 99, 62), 42) in
  let s1 = chk_eq(parse_netconf(b1c, 46, 1, 0), 1, 1024, 0) in
  // 2: valid 16-chunk exact cap
  let s2 = chk_eq(parse_netconf(build_16ch_get(s1), 100, 1, 0), 2, 1024, 0) in
  // 3: valid legacy ]]>]]> when strict_1_1=0
  let s3 = chk_eq(parse_netconf(put_leg(put_rpc_get(zero_range(s2, 0, 256), 0), 32), 38, 0, 0), 3, 1024, 0) in
  // 4: valid get-schema (39 bytes)
  let b4a = put_rpc_hdr(wb4(wb1(zero_range(s3, 0, 256), 0, 10), 1, 35, 51, 57, 10), 5) in
  let b4b = wb8(wb4(b4a, 25, 60, 103, 101, 116), 29, 45, 115, 99, 104, 101, 109, 97, 47) in
  let s4 = chk_eq(parse_netconf(put_eom(wb8(b4b, 37, 62, 60, 47, 114, 112, 99, 62, 10), 44), 48, 1, 0), 4, 1024, 0) in
  // 5: valid edit-config (40 bytes) when ro_mode=0
  let b5a = put_rpc_hdr(wb4(wb1(zero_range(s4, 0, 256), 0, 10), 1, 35, 52, 48, 10), 5) in
  let b5b = wb8(wb4(b5a, 25, 60, 101, 100, 105), 29, 116, 45, 99, 111, 110, 102, 105, 103) in
  let s5 = chk_eq(parse_netconf(put_eom(wb8(b5b, 37, 47, 62, 60, 47, 114, 112, 99, 62), 45), 49, 1, 0), 5, 1024, 0) in
  // 6: valid delete-config (42 bytes) when ro_mode=0
  let b6a = put_rpc_hdr(wb4(wb1(zero_range(s5, 0, 256), 0, 10), 1, 35, 52, 50, 10), 5) in
  let b6b = wb8(wb8(b6a, 25, 60, 100, 101, 108, 101, 116, 101, 45), 33, 99, 111, 110, 102, 105, 103, 47, 62) in
  let s6 = chk_eq(parse_netconf(put_eom(wb8(b6b, 41, 60, 47, 114, 112, 99, 62, 0, 0), 47), 51, 1, 0), 6, 1024, 0) in
  // 7: valid copy-config (40 bytes) when ro_mode=0
  let b7a = put_rpc_hdr(wb4(wb1(zero_range(s6, 0, 256), 0, 10), 1, 35, 52, 48, 10), 5) in
  let b7b = wb8(wb4(b7a, 25, 60, 99, 111, 112), 29, 121, 45, 99, 111, 110, 102, 105, 103) in
  let s7 = chk_eq(parse_netconf(put_eom(wb8(b7b, 37, 47, 62, 60, 47, 114, 112, 99, 62), 45), 49, 1, 0), 7, 1024, 0) in
  // 8: valid kill-session (41 bytes) when ro_mode=0
  let b8a = put_rpc_hdr(wb4(wb1(zero_range(s7, 0, 256), 0, 10), 1, 35, 52, 49, 10), 5) in
  let b8b = wb8(wb8(b8a, 25, 60, 107, 105, 108, 108, 45, 115, 101), 33, 115, 115, 105, 111, 110, 47, 62, 60) in
  let s8 = chk_eq(parse_netconf(put_eom(wb8(b8b, 41, 47, 114, 112, 99, 62, 0, 0, 0), 46), 50, 1, 0), 8, 1024, 0) in
  // 9: valid chunk with \t\n\r after </rpc> (35 bytes)
  let b9 = put_eom(wb4(put_rpc_get(wb4(wb1(zero_range(s8, 0, 256), 0, 10), 1, 35, 51, 53, 10), 5), 37, 9, 10, 13, 0), 40) in
  chk_eq(parse_netconf(b9, 44, 1, 0), 9, 1024, 0);

fn run_f1(s:ints) -> ints =
  // 10: truncated header "\n#3"
  let s10 = chk_eq(parse_netconf(wb4(zero_range(s, 0, 64), 0, 10, 35, 51, 0), 3, 1, 0), 10, 1024, 1) in
  // 11: missing \n# prefix
  let s11 = chk_eq(parse_netconf(wb4(zero_range(s10, 0, 64), 0, 60, 114, 112, 99), 10, 1, 0), 11, 1024, 2) in
  // 12: non-digit chunk size "\n#1a\n"
  let s12 = chk_eq(parse_netconf(wb8(zero_range(s11, 0, 64), 0, 10, 35, 49, 97, 10, 65, 10, 35), 12, 1, 0), 12, 1024, 2) in
  // 13: leading zero "\n#05\n"
  let s13 = chk_eq(parse_netconf(wb8(zero_range(s12, 0, 64), 0, 10, 35, 48, 53, 10, 65, 65, 65), 12, 1, 0), 13, 1024, 2) in
  // 14: zero chunk size "\n#0\n"
  let s14 = chk_eq(parse_netconf(wb8(zero_range(s13, 0, 64), 0, 10, 35, 48, 10, 10, 35, 35, 10), 8, 1, 0), 14, 1024, 3) in
  // 15: oversize chunk "\n#4097\n"
  let s15 = chk_eq(parse_netconf(wb8(zero_range(s14, 0, 64), 0, 10, 35, 52, 48, 57, 55, 10, 65), 12, 1, 0), 15, 1024, 3) in
  // 16: chunk count 17 (>16)
  let b16 = put_eom(put_ch1(build_16ch_get(s15), 96, 65), 101) in
  let s16 = chk_eq(parse_netconf(b16, 105, 1, 0), 16, 1024, 4) in
  // 17: missing \n##\n terminator
  let s17 = chk_eq(parse_netconf(wrap32_get(s16), 37, 1, 0), 17, 1024, 1) in
  // 18: trailing garbage after \n##\n
  let s18 = chk_eq(parse_netconf(wb1(wrap32_get(s17), 41, 88), 42, 1, 0), 18, 1024, 5) in
  // 19: legacy ]]>]]> rejected under strict_1_1=1
  let s19 = chk_eq(parse_netconf(put_leg(put_rpc_get(zero_range(s18, 0, 64), 0), 32), 38, 1, 0), 19, 1024, 6) in
  // 20: embedded \n##\n smuggling inside chunk payload
  let s20 = chk_eq(parse_netconf(wb4(wrap32_get(s19), 25, 10, 35, 35, 10), 41, 1, 0), 20, 1024, 7) in
  s20;

// ---------------------------------------------------------------------------
// Checks 21..41: RPC & security guards
// ---------------------------------------------------------------------------
fn run_s0(s:ints) -> ints =
  // 21: embedded ]]>]]> smuggling inside chunked payload (38 bytes)
  let b21 = put_eom(put_leg(put_rpc_get(wb4(wb1(zero_range(s, 0, 256), 0, 10), 1, 35, 51, 56, 10), 5), 37), 43) in
  let s21 = chk_eq(parse_netconf(b21, 47, 1, 0), 21, 1024, 7) in
  // 22: NUL byte (0x00)
  let s22 = chk_eq(parse_netconf(wb1(wrap32_get(s21), 22, 0), 41, 1, 0), 22, 1024, 8) in
  // 23: control byte BEL (0x07)
  let s23 = chk_eq(parse_netconf(wb1(wrap32_get(s22), 22, 7), 41, 1, 0), 23, 1024, 8) in
  // 24: DEL byte (0x7F)
  let s24 = chk_eq(parse_netconf(wb1(wrap32_get(s23), 22, 127), 41, 1, 0), 24, 1024, 8) in
  // 25: <!DOCTYPE (anti-XXE)
  let s25 = chk_eq(parse_netconf(wb8(wb1(wrap32_get(s24), 25, 60), 26, 33, 68, 79, 67, 84, 89, 80, 69), 41, 1, 0), 25, 1024, 9) in
  // 26: <!ENTITY (anti-XXE)
  let s26 = chk_eq(parse_netconf(wb8(wrap32_get(s25), 25, 60, 33, 69, 78, 84, 73, 84, 89), 41, 1, 0), 26, 1024, 9) in
  // 27: missing <rpc header
  let s27 = chk_eq(parse_netconf(wb1(wrap32_get(s26), 6, 120), 41, 1, 0), 27, 1024, 10) in
  // 28: missing message-id="
  let s28 = chk_eq(parse_netconf(wb1(wrap32_get(s27), 10, 120), 41, 1, 0), 28, 1024, 10) in
  // 29: empty message-id=""
  let s29 = chk_eq(parse_netconf(wb2(wrap32_get(s28), 22, 34, 62), 41, 1, 0), 29, 1024, 10) in
  // 30: unclosed message-id="
  let s30 = chk_eq(parse_netconf(wb1(wrap32_get(s29), 23, 65), 41, 1, 0), 30, 1024, 10) in
  // 31: unknown op <shell/>
  let b31a = put_rpc_hdr(wb4(wb1(zero_range(s30, 0, 256), 0, 10), 1, 35, 51, 52, 10), 5) in
  let s31 = chk_eq(parse_netconf(put_eom(wb8(wb8(b31a, 25, 60, 115, 104, 101, 108, 108, 47, 62), 33, 60, 47, 114, 112, 99, 62, 0, 0), 39), 43, 1, 0), 31, 1024, 11) in
  chk_eq(parse_netconf(put_eom(wb8(wb8(put_rpc_hdr(wb4(wb1(zero_range(s31, 0, 256), 0, 10), 1, 35, 51, 51, 10), 5), 25, 60, 101, 120, 101, 99, 47, 62, 60), 33, 47, 114, 112, 99, 62, 0, 0, 0), 38), 42, 1, 0), 32, 1024, 11);

fn run_s1(s:ints) -> ints =
  // 33: ro_mode=1 rejects edit-config
  let b33 = put_eom(wb8(wb8(wb4(put_rpc_hdr(wb4(wb1(zero_range(s, 0, 256), 0, 10), 1, 35, 52, 48, 10), 5), 25, 60, 101, 100, 105), 29, 116, 45, 99, 111, 110, 102, 105, 103), 37, 47, 62, 60, 47, 114, 112, 99, 62), 45) in
  let s33 = chk_eq(parse_netconf(b33, 49, 1, 1), 33, 1024, 12) in
  // 34: ro_mode=1 rejects delete-config
  let b34 = put_eom(wb8(wb8(wb8(put_rpc_hdr(wb4(wb1(zero_range(s33, 0, 256), 0, 10), 1, 35, 52, 50, 10), 5), 25, 60, 100, 101, 108, 101, 116, 101, 45), 33, 99, 111, 110, 102, 105, 103, 47, 62), 41, 60, 47, 114, 112, 99, 62, 0, 0), 47) in
  let s34 = chk_eq(parse_netconf(b34, 51, 1, 1), 34, 1024, 12) in
  // 35: ro_mode=1 rejects copy-config
  let b35 = put_eom(wb8(wb8(wb4(put_rpc_hdr(wb4(wb1(zero_range(s34, 0, 256), 0, 10), 1, 35, 52, 48, 10), 5), 25, 60, 99, 111, 112), 29, 121, 45, 99, 111, 110, 102, 105, 103), 37, 47, 62, 60, 47, 114, 112, 99, 62), 45) in
  let s35 = chk_eq(parse_netconf(b35, 49, 1, 1), 35, 1024, 12) in
  // 36: ro_mode=1 rejects kill-session
  let b36 = put_eom(wb8(wb8(wb8(put_rpc_hdr(wb4(wb1(zero_range(s35, 0, 256), 0, 10), 1, 35, 52, 49, 10), 5), 25, 60, 107, 105, 108, 108, 45, 115, 101), 33, 115, 115, 105, 111, 110, 47, 62, 60), 41, 47, 114, 112, 99, 62, 0, 0, 0), 46) in
  let s36 = chk_eq(parse_netconf(b36, 50, 1, 1), 36, 1024, 12) in
  // 37: ro_mode=1 rejects commit (35 bytes)
  let b37 = put_eom(wb8(wb8(put_rpc_hdr(wb4(wb1(zero_range(s36, 0, 256), 0, 10), 1, 35, 51, 53, 10), 5), 25, 60, 99, 111, 109, 109, 105, 116, 47), 33, 62, 60, 47, 114, 112, 99, 62, 0), 40) in
  let s37 = chk_eq(parse_netconf(b37, 44, 1, 1), 37, 1024, 12) in
  // 38: ro_mode=1 rejects lock (33 bytes)
  let b38 = put_eom(wb8(wb8(put_rpc_hdr(wb4(wb1(zero_range(s37, 0, 256), 0, 10), 1, 35, 51, 51, 10), 5), 25, 60, 108, 111, 99, 107, 47, 62, 60), 33, 47, 114, 112, 99, 62, 0, 0, 0), 38) in
  let s38 = chk_eq(parse_netconf(b38, 42, 1, 1), 38, 1024, 12) in
  // 39: ro_mode=1 allows get
  let s39 = chk_eq(parse_netconf(wrap32_get(s38), 41, 1, 1), 39, 1024, 0) in
  // 40: ro_mode=1 allows get-config (39 bytes)
  let b40 = put_eom(wb8(wb8(wb4(put_rpc_hdr(wb4(wb1(zero_range(s39, 0, 256), 0, 10), 1, 35, 51, 57, 10), 5), 25, 60, 103, 101, 116), 29, 45, 99, 111, 110, 102, 105, 103, 47), 37, 62, 60, 47, 114, 112, 99, 62, 0), 44) in
  let s40 = chk_eq(parse_netconf(b40, 48, 1, 1), 40, 1024, 0) in
  // 41: ro_mode=1 allows get-schema (39 bytes)
  let b41 = put_eom(wb8(wb8(wb4(put_rpc_hdr(wb4(wb1(zero_range(s40, 0, 256), 0, 10), 1, 35, 51, 57, 10), 5), 25, 60, 103, 101, 116), 29, 45, 115, 99, 104, 101, 109, 97, 47), 37, 62, 60, 47, 114, 112, 99, 62, 0), 44) in
  chk_eq(parse_netconf(b41, 48, 1, 1), 41, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1313031751);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_f1(run_f0(zero_range(s, 7936, 50))))), 0));
