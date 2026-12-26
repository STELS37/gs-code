// Standalone Pure-GS Zero-Libc RFC 7252 CoAP & RFC 7959 Block1/Block2 Guard Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate only).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = hdr_ok (1 = checks 1..14 PASS)
//   s[16005] = opt_ok (1 = checks 15..28 PASS)
//   s[16006] = blk_ok (1 = checks 29..42 PASS)
//   s[16007] = magic (1129267536 = 0x434F4150 "COAP")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (1..42)
//
// Error codes in s[2]:
//   0  = OK
//   1  = TRUNCATED
//   2  = BAD_VERSION (must be 1)
//   3  = BAD_TKL (must be 0..8)
//   4  = BAD_CODE_CLASS_OR_METHOD
//   5  = EMPTY_OR_RST_WITH_BODY (amplification guard)
//   6  = RESERVED_OPT_NIBBLE (15 without 0xFF payload marker)
//   7  = EMPTY_PAYLOAD_MARKER (0xFF followed by 0 bytes)
//   8  = TOO_MANY_OPTIONS (> 32)
//   9  = OPT_TOO_LARGE (> 1024 B or total > 1024 B)
//   10 = BAD_BLOCK_SZX (reserved SZX=7)
//   11 = BAD_BLOCK_LEN_OR_NONMIN (len > 3 or leading zero)
//   12 = BLOCK_TRANSFER_CAP (> 65536 B)
//   13 = OPT_NUM_OVERFLOW (> 65535)

import std/binary

// ---- Helpers ----

fn clr_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  iterate(clr_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  ints_set(ints_set(s, 0, 0), 2, code);

fn set_chk(s:ints, cid:int, ok:int) -> ints =
  ints_set(s, 4096 + cid - 1, ok);

fn w1(s:ints, b:int, i:int, c:int) -> ints =
  ints_set(s, b + i, c);

fn fill_step(s:ints, i:int, b:int, v:int) -> ints =
  ints_set(s, b + i, v);

fn block_sz(szx:int) -> int =
  szx == 0 ? 16 :
  (szx == 1 ? 32 :
  (szx == 2 ? 64 :
  (szx == 3 ? 128 :
  (szx == 4 ? 256 :
  (szx == 5 ? 512 : 1024)))));

// ---- RFC 7959 Block1 (opt 27) / Block2 (opt 23) validator ----

fn blk_read_val(s:ints, off:int, olen:int) -> int =
  olen == 0 ? 0 :
  (olen == 1 ? ints_get(s, off, 0) :
  (olen == 2 ? (ints_get(s, off, 0) * 256) + ints_get(s, off + 1, 0) :
  (ints_get(s, off, 0) * 65536) + (ints_get(s, off + 1, 0) * 256) + ints_get(s, off + 2, 0)));

fn validate_block_opt(s:ints, is_b1:int, off:int, olen:int) -> ints =
  olen > 3 ? set_err(s, 11) :
  (olen >= 1 && ints_get(s, off, 0) == 0 ? set_err(s, 11) :
  let val = blk_read_val(s, off, olen) in
  let szx = val % 8 in
  szx == 7 ? set_err(s, 10) :
  let more = (val / 8) % 2 in
  let num = val / 16 in
  let bsz = block_sz(szx) in
  let max_num = (65536 / bsz) - 1 in
  num > max_num ? set_err(s, 12) :
  is_b1 == 1 ?
    ints_set(ints_set(ints_set(ints_set(s, 20, 1), 21, szx), 22, more), 23, num)
  :
    ints_set(ints_set(ints_set(ints_set(s, 24, 1), 25, szx), 26, more), 27, num));

// ---- CoAP option parsing step (one iteration per potential option, max 34) ----
// Working regs:
//   s[0]  = ok
//   s[2]  = err_code
//   s[3]  = ver
//   s[4]  = type (0=CON,1=NON,2=ACK,3=RST)
//   s[5]  = tkl
//   s[6]  = code_cls
//   s[7]  = code_det
//   s[8]  = mid
//   s[9]  = opt_count
//   s[10] = last_opt_num
//   s[11] = opt_bytes_total
//   s[12] = payload_off
//   s[13] = payload_len
//   s[14] = pos
//   s[15] = done
//   s[16] = tmp_delta
//   s[17] = tmp_olen
//   s[18] = tmp_pos
//   s[20..23] = block1 (present, szx, more, num)
//   s[24..27] = block2 (present, szx, more, num)

fn opt_maybe_block(s:ints, opt_num:int, off:int, olen:int) -> ints =
  opt_num == 27 ? validate_block_opt(s, 1, off, olen) :
  (opt_num == 23 ? validate_block_opt(s, 0, off, olen) : s);

fn opt_commit(s:ints, opt_num:int, cnt:int, tot:int, pos:int, base:int, olen:int) -> ints =
  opt_num > 65535 ? set_err(s, 13) :
  (cnt > 32 ? set_err(s, 8) :
  (olen > 1024 || tot > 1024 ? set_err(s, 9) :
  let s1 = ints_set(s, 10, opt_num) in
  let s2 = ints_set(s1, 9, cnt) in
  let s3 = ints_set(s2, 11, tot) in
  let s4 = ints_set(s3, 14, pos + olen) in
  opt_maybe_block(s4, opt_num, base + pos, olen)));

fn opt_after_ext(s:ints, base:int, msg_len:int, delta:int, olen:int, pos:int) -> ints =
  pos + olen > msg_len ? set_err(s, 1) :
  opt_commit(s, ints_get(s, 10, 0) + delta, ints_get(s, 9, 0) + 1, ints_get(s, 11, 0) + olen, pos, base, olen);

fn opt_decode_len(s:ints, base:int, msg_len:int, delta:int, pos:int, lnib:int) -> ints =
  lnib == 15 ? set_err(s, 6) :
  (lnib < 13 ?
    opt_after_ext(s, base, msg_len, delta, lnib, pos)
  : (lnib == 13 ?
      (pos + 1 > msg_len ? set_err(s, 1) :
      let olen = 13 + ints_get(s, base + pos, 0) in
      opt_after_ext(s, base, msg_len, delta, olen, pos + 1))
    : (pos + 2 > msg_len ? set_err(s, 1) :
      let hi = ints_get(s, base + pos, 0) in
      let lo = ints_get(s, base + pos + 1, 0) in
      opt_after_ext(s, base, msg_len, delta, 269 + (hi * 256) + lo, pos + 2))));

fn opt_decode_delta(s:ints, base:int, msg_len:int, dnib:int, lnib:int) -> ints =
  let pos = ints_get(s, 14, 0) + 1 in
  dnib == 15 ? set_err(s, 6) :
  (dnib < 13 ?
    opt_decode_len(s, base, msg_len, dnib, pos, lnib)
  : (dnib == 13 ?
      (pos + 1 > msg_len ? set_err(s, 1) :
      let delta = 13 + ints_get(s, base + pos, 0) in
      opt_decode_len(s, base, msg_len, delta, pos + 1, lnib))
    : (pos + 2 > msg_len ? set_err(s, 1) :
      let hi = ints_get(s, base + pos, 0) in
      let lo = ints_get(s, base + pos + 1, 0) in
      opt_decode_len(s, base, msg_len, 269 + (hi * 256) + lo, pos + 2, lnib))));

fn opt_step(s:ints, i:int, base:int, msg_len:int) -> ints =
  let stop = ints_get(s, 15, 0) != 0 || ints_get(s, 2, 0) != 0 ? 1 : 0 in
  stop != 0 ? s :
  let pos = ints_get(s, 14, 0) in
  pos >= msg_len ? ints_set(s, 15, 1) :
  let b = ints_get(s, base + pos, 0) in
  b == 255 ?
    (pos + 1 >= msg_len ? set_err(s, 7) :
    ints_set(ints_set(ints_set(s, 12, pos + 1), 13, msg_len - (pos + 1)), 15, 1))
  : opt_decode_delta(s, base, msg_len, b / 16, b % 16);

fn finish_parse_ok(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 0, 1);

fn coap_parse_body(s:ints, base:int, msg_len:int, cls:int, det:int, tkl:int, typ:int) -> ints =
  cls == 0 && det == 0 ?
    (tkl != 0 || msg_len != 4 ? set_err(s, 5) : ints_set(s, 0, 1))
  : (typ == 3 ?
      (tkl != 0 || msg_len != 4 ? set_err(s, 5) : ints_set(s, 0, 1))
    :
      let s1 = ints_set(ints_set(s, 14, 4 + tkl), 15, 0) in
      finish_parse_ok(iterate(opt_step, 34, s1, base, msg_len)));

fn coap_parse(s:ints, base:int, msg_len:int) -> ints =
  let s0 = mem_clear(s, 0, 28) in
  msg_len < 4 ? set_err(s0, 1) :
  let b0 = ints_get(s0, base, 0) in
  let b1 = ints_get(s0, base + 1, 0) in
  let b2 = ints_get(s0, base + 2, 0) in
  let b3 = ints_get(s0, base + 3, 0) in
  let ver = b0 / 64 in
  let typ = (b0 / 16) % 4 in
  let tkl = b0 % 16 in
  let cls = b1 / 32 in
  let det = b1 % 32 in
  let mid = (b2 * 256) + b3 in
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s0, 3, ver), 4, typ), 5, tkl), 6, cls), 7, det), 8, mid) in
  ver != 1 ? set_err(s1, 2) :
  (tkl > 8 ? set_err(s1, 3) :
  (4 + tkl > msg_len ? set_err(s1, 1) :
  let bad_cls = cls == 1 || cls == 3 || cls == 6 ? 1 : 0 in
  let bad_meth = cls == 0 && det > 7 ? 1 : 0 in
  bad_cls == 1 || bad_meth == 1 ? set_err(s1, 4) :
  coap_parse_body(s1, base, msg_len, cls, det, tkl, typ)));

// ---- Checks 1..14: Base header & code class ----

fn hdr4(s:ints, b0:int, b1:int, b2:int, b3:int) -> ints =
  w1(w1(w1(w1(s, 200, 0, b0), 200, 1, b1), 200, 2, b2), 200, 3, b3);

fn chk_01(s:ints) -> ints =
  // CON GET ver=1 type=0 tkl=0 code=0.01 mid=0x1234
  let s0 = coap_parse(hdr4(s, 64, 1, 18, 52), 200, 4) in
  let ok = ints_get(s0, 0, 0) == 1 && ints_get(s0, 3, 0) == 1 && ints_get(s0, 4, 0) == 0 && ints_get(s0, 8, 0) == 4660 ? 1 : 0 in
  set_chk(s0, 1, ok);

fn chk_02(s:ints) -> ints =
  // NON POST tkl=4 token=4B
  let s0 = hdr4(s, 84, 2, 0, 1) in
  let s1 = w1(w1(w1(w1(s0, 200, 4, 170), 200, 5, 187), 200, 6, 204), 200, 7, 221) in
  let s2 = coap_parse(s1, 200, 8) in
  set_chk(s2, 2, ints_get(s2, 0, 0) == 1 && ints_get(s2, 4, 0) == 1 && ints_get(s2, 5, 0) == 4 && ints_get(s2, 7, 0) == 2 ? 1 : 0);

fn chk_03(s:ints) -> ints =
  // ACK 2.05 Content tkl=2 + payload "ok"
  let s0 = hdr4(s, 98, 69, 0, 2) in
  let s1 = w1(w1(w1(w1(w1(s0, 200, 4, 1), 200, 5, 2), 200, 6, 255), 200, 7, 111), 200, 8, 107) in
  let s2 = coap_parse(s1, 200, 9) in
  set_chk(s2, 3, ints_get(s2, 0, 0) == 1 && ints_get(s2, 6, 0) == 2 && ints_get(s2, 7, 0) == 5 && ints_get(s2, 13, 0) == 2 ? 1 : 0);

fn chk_04(s:ints) -> ints =
  // Empty ACK
  let s0 = coap_parse(hdr4(s, 96, 0, 0, 3), 200, 4) in
  set_chk(s0, 4, ints_get(s0, 0, 0) == 1 && ints_get(s0, 4, 0) == 2 && ints_get(s0, 6, 0) == 0 && ints_get(s0, 7, 0) == 0 ? 1 : 0);

fn chk_05(s:ints) -> ints =
  // Empty RST
  let s0 = coap_parse(hdr4(s, 112, 0, 0, 4), 200, 4) in
  set_chk(s0, 5, ints_get(s0, 0, 0) == 1 && ints_get(s0, 4, 0) == 3 ? 1 : 0);

fn chk_06(s:ints) -> ints =
  // Max TKL=8
  let s0 = iterate(fill_step, 8, hdr4(s, 72, 1, 0, 5), 204, 171) in
  let s1 = coap_parse(s0, 200, 12) in
  set_chk(s1, 6, ints_get(s1, 0, 0) == 1 && ints_get(s1, 5, 0) == 8 ? 1 : 0);

fn chk_07(s:ints) -> ints =
  // 4.04, 5.03, 7.01 valid response/signaling classes
  let s0 = coap_parse(hdr4(s, 96, 132, 0, 6), 200, 4) in
  let r0 = ints_get(s0, 0, 0) == 1 && ints_get(s0, 6, 0) == 4 ? 1 : 0 in
  let s1 = coap_parse(hdr4(s0, 96, 163, 0, 7), 200, 4) in
  let r1 = ints_get(s1, 0, 0) == 1 && ints_get(s1, 6, 0) == 5 ? 1 : 0 in
  let s2 = coap_parse(hdr4(s1, 64, 225, 0, 8), 200, 4) in
  let r2 = ints_get(s2, 0, 0) == 1 && ints_get(s2, 6, 0) == 7 ? 1 : 0 in
  set_chk(s2, 7, r0 == 1 && r1 == 1 && r2 == 1 ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let s0 = coap_parse(hdr4(s, 64, 1, 0, 0), 200, 3) in
  set_chk(s0, 8, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 1 ? 1 : 0);

fn chk_09(s:ints) -> ints =
  // Reject ver=0 and ver=2
  let s0 = coap_parse(hdr4(s, 0, 1, 0, 0), 200, 4) in
  let r0 = ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 2 ? 1 : 0 in
  let s1 = coap_parse(hdr4(s0, 128, 1, 0, 0), 200, 4) in
  let r1 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 2 ? 1 : 0 in
  set_chk(s1, 9, r0 == 1 && r1 == 1 ? 1 : 0);

fn chk_10(s:ints) -> ints =
  // Reject TKL=9 and TKL=15
  let s0 = coap_parse(hdr4(s, 73, 1, 0, 0), 200, 16) in
  let r0 = ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 3 ? 1 : 0 in
  let s1 = coap_parse(hdr4(s0, 79, 1, 0, 0), 200, 20) in
  let r1 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 3 ? 1 : 0 in
  set_chk(s1, 10, r0 == 1 && r1 == 1 ? 1 : 0);

fn chk_11(s:ints) -> ints =
  // Truncated token
  let s0 = coap_parse(hdr4(s, 68, 1, 0, 0), 200, 6) in
  set_chk(s0, 11, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 1 ? 1 : 0);

fn chk_12(s:ints) -> ints =
  // Reject reserved classes 1, 3, 6
  let s0 = coap_parse(hdr4(s, 64, 32, 0, 0), 200, 4) in
  let r0 = ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 4 ? 1 : 0 in
  let s1 = coap_parse(hdr4(s0, 64, 96, 0, 0), 200, 4) in
  let r1 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 4 ? 1 : 0 in
  let s2 = coap_parse(hdr4(s1, 64, 192, 0, 0), 200, 4) in
  let r2 = ints_get(s2, 0, 0) == 0 && ints_get(s2, 2, 0) == 4 ? 1 : 0 in
  set_chk(s2, 12, r0 == 1 && r1 == 1 && r2 == 1 ? 1 : 0);

fn chk_13(s:ints) -> ints =
  // Reject invalid request method 0.08, 0.31
  let s0 = coap_parse(hdr4(s, 64, 8, 0, 0), 200, 4) in
  let r0 = ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 4 ? 1 : 0 in
  let s1 = coap_parse(hdr4(s0, 64, 31, 0, 0), 200, 4) in
  let r1 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 4 ? 1 : 0 in
  set_chk(s1, 13, r0 == 1 && r1 == 1 ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // Reject empty message with token
  let s0 = w1(hdr4(s, 97, 0, 0, 0), 200, 4, 1) in
  let s1 = coap_parse(s0, 200, 5) in
  set_chk(s1, 14, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 5 ? 1 : 0);

// ---- Checks 15..28: Options & payload marker ----

fn chk_15(s:ints) -> ints =
  // Opt 11 (Uri-Path) len=4 "temp"
  let s0 = hdr4(s, 64, 1, 0, 10) in
  let s1 = w1(w1(w1(w1(w1(s0, 200, 4, 180), 200, 5, 116), 200, 6, 101), 200, 7, 109), 200, 8, 112) in
  let s2 = coap_parse(s1, 200, 9) in
  set_chk(s2, 15, ints_get(s2, 0, 0) == 1 && ints_get(s2, 9, 0) == 1 && ints_get(s2, 10, 0) == 11 ? 1 : 0);

fn chk_16(s:ints) -> ints =
  // 3 options: 11("a"), +0("b"), +1(1B) -> 12
  let s0 = hdr4(s, 64, 1, 0, 11) in
  let s1 = w1(w1(w1(w1(w1(w1(s0, 200, 4, 177), 200, 5, 97), 200, 6, 1), 200, 7, 98), 200, 8, 17), 200, 9, 50) in
  let s2 = coap_parse(s1, 200, 10) in
  set_chk(s2, 16, ints_get(s2, 0, 0) == 1 && ints_get(s2, 9, 0) == 3 && ints_get(s2, 10, 0) == 12 ? 1 : 0);

fn chk_17(s:ints) -> ints =
  // Extended delta 13 (+1B): 13 + 7 = 20, len=0
  let s0 = w1(w1(hdr4(s, 64, 1, 0, 12), 200, 4, 208), 200, 5, 7) in
  let s1 = coap_parse(s0, 200, 6) in
  set_chk(s1, 17, ints_get(s1, 0, 0) == 1 && ints_get(s1, 10, 0) == 20 ? 1 : 0);

fn chk_18(s:ints) -> ints =
  // Extended delta 14 (+2B): 269 + 31 = 300, len=0
  let s0 = w1(w1(w1(hdr4(s, 64, 1, 0, 13), 200, 4, 224), 200, 5, 0), 200, 6, 31) in
  let s1 = coap_parse(s0, 200, 7) in
  set_chk(s1, 18, ints_get(s1, 0, 0) == 1 && ints_get(s1, 10, 0) == 300 ? 1 : 0);

fn chk_19(s:ints) -> ints =
  // Extended length 13 (+1B): opt 11, len = 13 + 2 = 15
  let s0 = w1(w1(hdr4(s, 64, 1, 0, 14), 200, 4, 189), 200, 5, 2) in
  let s1 = iterate(fill_step, 15, s0, 206, 65) in
  let s2 = coap_parse(s1, 200, 21) in
  set_chk(s2, 19, ints_get(s2, 0, 0) == 1 && ints_get(s2, 11, 0) == 15 ? 1 : 0);

fn chk_20(s:ints) -> ints =
  // Extended length 14 (+2B): opt 11, len = 269 + 1 = 270
  let s0 = w1(w1(w1(hdr4(s, 64, 1, 0, 15), 200, 4, 190), 200, 5, 0), 200, 6, 1) in
  let s1 = iterate(fill_step, 270, s0, 207, 66) in
  let s2 = coap_parse(s1, 200, 277) in
  set_chk(s2, 20, ints_get(s2, 0, 0) == 1 && ints_get(s2, 11, 0) == 270 ? 1 : 0);

fn chk_21(s:ints) -> ints =
  // Payload marker 0xFF followed by 3 bytes
  let s0 = w1(w1(w1(w1(hdr4(s, 64, 2, 0, 16), 200, 4, 255), 200, 5, 1), 200, 6, 2), 200, 7, 3) in
  let s1 = coap_parse(s0, 200, 8) in
  set_chk(s1, 21, ints_get(s1, 0, 0) == 1 && ints_get(s1, 12, 0) == 5 && ints_get(s1, 13, 0) == 3 ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // Reserved delta nibble 15 (0xF0)
  let s0 = w1(hdr4(s, 64, 1, 0, 17), 200, 4, 240) in
  let s1 = coap_parse(s0, 200, 5) in
  set_chk(s1, 22, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 6 ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // Reserved length nibble 15 (0x0F)
  let s0 = w1(hdr4(s, 64, 1, 0, 18), 200, 4, 15) in
  let s1 = coap_parse(s0, 200, 5) in
  set_chk(s1, 23, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 6 ? 1 : 0);

fn chk_24(s:ints) -> ints =
  // Truncated extended delta 13 & 14
  let s0 = coap_parse(w1(hdr4(s, 64, 1, 0, 19), 200, 4, 208), 200, 5) in
  let r0 = ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 1 ? 1 : 0 in
  let s1 = coap_parse(w1(w1(hdr4(s0, 64, 1, 0, 19), 200, 4, 224), 200, 5, 0), 200, 6) in
  let r1 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 1 ? 1 : 0 in
  set_chk(s1, 24, r0 == 1 && r1 == 1 ? 1 : 0);

fn chk_25(s:ints) -> ints =
  // Truncated option value
  let s0 = coap_parse(w1(hdr4(s, 64, 1, 0, 20), 200, 4, 181), 200, 7) in
  set_chk(s0, 25, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 1 ? 1 : 0);

fn chk_26(s:ints) -> ints =
  // Option number overflow (> 65535): delta 14 ext 0xFFFF -> 65804
  let s0 = w1(w1(w1(hdr4(s, 64, 1, 0, 21), 200, 4, 224), 200, 5, 255), 200, 6, 255) in
  let s1 = coap_parse(s0, 200, 7) in
  set_chk(s1, 26, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 13 ? 1 : 0);

fn chk_27(s:ints) -> ints =
  // Empty payload marker 0xFF with 0 bytes following
  let s0 = coap_parse(w1(hdr4(s, 64, 2, 0, 22), 200, 4, 255), 200, 5) in
  set_chk(s0, 27, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 7 ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // Oversized single option value (> 1024 B): len = 269 + 756 = 1025
  let s0 = w1(w1(w1(hdr4(s, 64, 1, 0, 23), 200, 4, 190), 200, 5, 2), 200, 6, 244) in
  let s1 = iterate(fill_step, 1025, s0, 207, 67) in
  let s2 = coap_parse(s1, 200, 1032) in
  set_chk(s2, 28, ints_get(s2, 0, 0) == 0 && ints_get(s2, 2, 0) == 9 ? 1 : 0);

// ---- Checks 29..42: RFC 7959 Block1/Block2 & amplification guards ----

fn chk_29(s:ints) -> ints =
  // Block2 (opt 23 = 13 + 10), len=0 -> num=0, M=0, SZX=0
  let s0 = w1(w1(hdr4(s, 64, 1, 0, 30), 200, 4, 208), 200, 5, 10) in
  let s1 = coap_parse(s0, 200, 6) in
  set_chk(s1, 29, ints_get(s1, 0, 0) == 1 && ints_get(s1, 24, 0) == 1 && ints_get(s1, 25, 0) == 0 && ints_get(s1, 26, 0) == 0 && ints_get(s1, 27, 0) == 0 ? 1 : 0);

fn chk_30(s:ints) -> ints =
  // Block2 (opt 23), len=1, val=0x1E (30) -> num=1, M=1, SZX=6 (1024 B)
  let s0 = w1(w1(w1(hdr4(s, 96, 69, 0, 31), 200, 4, 209), 200, 5, 10), 200, 6, 30) in
  let s1 = coap_parse(s0, 200, 7) in
  set_chk(s1, 30, ints_get(s1, 0, 0) == 1 && ints_get(s1, 24, 0) == 1 && ints_get(s1, 25, 0) == 6 && ints_get(s1, 26, 0) == 1 && ints_get(s1, 27, 0) == 1 ? 1 : 0);

fn chk_31(s:ints) -> ints =
  // Block1 (opt 27 = 13 + 14), len=2, val=0x010A (266) -> num=16, M=1, SZX=2
  let s0 = w1(w1(w1(w1(hdr4(s, 64, 3, 0, 32), 200, 4, 210), 200, 5, 14), 200, 6, 1), 200, 7, 10) in
  let s1 = coap_parse(s0, 200, 8) in
  set_chk(s1, 31, ints_get(s1, 0, 0) == 1 && ints_get(s1, 20, 0) == 1 && ints_get(s1, 21, 0) == 2 && ints_get(s1, 22, 0) == 1 && ints_get(s1, 23, 0) == 16 ? 1 : 0);

fn chk_32(s:ints) -> ints =
  // Block2 max allowed transfer: SZX=6 (1024), num=63 -> 64*1024 = 65536 (val = 63*16+6 = 1014 = 0x03F6)
  let s0 = w1(w1(w1(w1(hdr4(s, 96, 69, 0, 33), 200, 4, 210), 200, 5, 10), 200, 6, 3), 200, 7, 246) in
  let s1 = coap_parse(s0, 200, 8) in
  set_chk(s1, 32, ints_get(s1, 0, 0) == 1 && ints_get(s1, 27, 0) == 63 ? 1 : 0);

fn chk_33(s:ints) -> ints =
  // Block1 len=1 val=0x08 (num=0, M=1, SZX=0)
  let s0 = w1(w1(w1(hdr4(s, 64, 3, 0, 34), 200, 4, 209), 200, 5, 14), 200, 6, 8) in
  let s1 = coap_parse(s0, 200, 7) in
  set_chk(s1, 33, ints_get(s1, 0, 0) == 1 && ints_get(s1, 20, 0) == 1 && ints_get(s1, 22, 0) == 1 && ints_get(s1, 21, 0) == 0 ? 1 : 0);

fn chk_34(s:ints) -> ints =
  // Combined: Uri-Path(11,"t") + Block2(23, delta=12, len=0) + Block1(27, delta=4, len=1, 0x08) + payload(0xFF, 0x42)
  let s0 = hdr4(s, 64, 2, 0, 35) in
  let s1 = w1(w1(w1(w1(w1(w1(w1(s0, 200, 4, 177), 200, 5, 116), 200, 6, 192), 200, 7, 65), 200, 8, 8), 200, 9, 255), 200, 10, 66) in
  let s2 = coap_parse(s1, 200, 11) in
  set_chk(s2, 34, ints_get(s2, 0, 0) == 1 && ints_get(s2, 9, 0) == 3 && ints_get(s2, 24, 0) == 1 && ints_get(s2, 20, 0) == 1 && ints_get(s2, 13, 0) == 1 ? 1 : 0);

fn chk_35(s:ints) -> ints =
  // Reject Block2 SZX=7 (0x07)
  let s0 = w1(w1(w1(hdr4(s, 64, 1, 0, 36), 200, 4, 209), 200, 5, 10), 200, 6, 7) in
  let s1 = coap_parse(s0, 200, 7) in
  set_chk(s1, 35, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 10 ? 1 : 0);

fn chk_36(s:ints) -> ints =
  // Reject Block1 SZX=7 (0x1F)
  let s0 = w1(w1(w1(hdr4(s, 64, 3, 0, 37), 200, 4, 209), 200, 5, 14), 200, 6, 31) in
  let s1 = coap_parse(s0, 200, 7) in
  set_chk(s1, 36, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 10 ? 1 : 0);

fn chk_37(s:ints) -> ints =
  // Reject Block2 len=4 (> 3)
  let s0 = w1(w1(w1(w1(w1(w1(hdr4(s, 64, 1, 0, 38), 200, 4, 212), 200, 5, 10), 200, 6, 1), 200, 7, 2), 200, 8, 3), 200, 9, 4) in
  let s1 = coap_parse(s0, 200, 10) in
  set_chk(s1, 37, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 11 ? 1 : 0);

fn chk_38(s:ints) -> ints =
  // Reject Block2 non-minimal leading zero byte: len=1 [0x00] and len=2 [0x00, 0x05]
  let s0 = w1(w1(w1(hdr4(s, 64, 1, 0, 39), 200, 4, 209), 200, 5, 10), 200, 6, 0) in
  let s1 = coap_parse(s0, 200, 7) in
  let r0 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 11 ? 1 : 0 in
  let s2 = w1(w1(w1(w1(hdr4(s1, 64, 1, 0, 39), 200, 4, 210), 200, 5, 10), 200, 6, 0), 200, 7, 5) in
  let s3 = coap_parse(s2, 200, 8) in
  let r1 = ints_get(s3, 0, 0) == 0 && ints_get(s3, 2, 0) == 11 ? 1 : 0 in
  set_chk(s3, 38, r0 == 1 && r1 == 1 ? 1 : 0);

fn chk_39(s:ints) -> ints =
  // Reject Block2 transfer cap overflow: SZX=6 (1024), num=64 -> 66560 > 65536 (val = 64*16+6 = 1030 = 0x0406)
  let s0 = w1(w1(w1(w1(hdr4(s, 96, 69, 0, 40), 200, 4, 210), 200, 5, 10), 200, 6, 4), 200, 7, 6) in
  let s1 = coap_parse(s0, 200, 8) in
  set_chk(s1, 39, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 12 ? 1 : 0);

fn chk_40(s:ints) -> ints =
  // Reject amplification-risk empty ACK with payload marker + payload
  let s0 = w1(w1(hdr4(s, 96, 0, 0, 41), 200, 4, 255), 200, 5, 99) in
  let s1 = coap_parse(s0, 200, 6) in
  set_chk(s1, 40, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 5 ? 1 : 0);

fn chk_41(s:ints) -> ints =
  // Reject amplification-risk RST with options/payload
  let s0 = w1(w1(hdr4(s, 112, 69, 0, 42), 200, 4, 255), 200, 5, 88) in
  let s1 = coap_parse(s0, 200, 6) in
  set_chk(s1, 41, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 5 ? 1 : 0);

fn chk_42(s:ints) -> ints =
  // Reject option count bomb (33 zero-length options with delta=0)
  let s0 = iterate(fill_step, 33, hdr4(s, 64, 1, 0, 43), 204, 0) in
  let s1 = coap_parse(s0, 200, 37) in
  set_chk(s1, 42, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 8 ? 1 : 0);

// ---- Finalize & main ----

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) == 1 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 16001, passed + ok) in
  ok == 0 && ff == 0 ? ints_set(s1, 16003, i + 1) : s1;

fn group_ok_step(s:ints, i:int, start:int, out_reg:int) -> ints =
  ints_get(s, start + i, 0) == 1 ? s : ints_set(s, out_reg, 0);

fn finalize(s:ints) -> ints =
  let s0 = mem_clear(s, 16000, 8) in
  let s1 = iterate(sum_step, 42, s0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(ints_set(ints_set(s2, 16004, 1), 16005, 1), 16006, 1) in
  let s4 = iterate(group_ok_step, 14, s3, 4096, 16004) in
  let s5 = iterate(group_ok_step, 14, s4, 4110, 16005) in
  let s6 = iterate(group_ok_step, 14, s5, 4124, 16006) in
  let all_ok = ints_get(s6, 16001, 0) == 42 ? 1 : 0 in
  ints_set(ints_set(s6, 16000, all_ok), 16007, 1129267536);

fn main(s:ints) -> ints =
  let s1 = chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))) in
  let s2 = chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(s1))))))) in
  let s3 = chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s2))))))) in
  let s4 = chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(s3))))))) in
  let s5 = chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(s4))))))) in
  let s6 = chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(s5))))))) in
  finalize(s6);
