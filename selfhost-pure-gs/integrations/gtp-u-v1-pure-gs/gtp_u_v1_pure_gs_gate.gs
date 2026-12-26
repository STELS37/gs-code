// Standalone Pure-GS Zero-Libc 3GPP TS 29.281 GTPv1-U Security Guard Gate
//
// Standards:
//   - 3GPP TS 29.281 GTPv1-U (8-byte mandatory header + optional 4-byte Seq/N-PDU/NextExt)
//   - Chained extension headers (4-byte alignment, len >= 1, depth <= 8, next_ext == 0x00 terminator)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = hdr_ok (1 = checks 1..21 PASS)
//   s[16005] = ext_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1196707889 = 0x47545031 "GTP1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = TRUNCATED
//   2  = BAD_VERSION
//   3  = BAD_PT
//   4  = RESERVED_FLAG_SET
//   5  = BAD_MSG_TYPE
//   6  = OVERSIZED_PAYLOAD
//   7  = LENGTH_MISMATCH
//   8  = MISSING_OPT_HEADER
//   9  = UNEXPECTED_NEXT_EXT
//   10 = ZERO_TEID_GPDU
//   11 = EXT_TRUNCATED
//   12 = EXT_ZERO_LENGTH
//   13 = EXT_DEPTH_EXCEEDED
//
// Layout:
//   s[2]        = last parser error code (0 = OK)
//   s[3]        = extracted msg_type
//   s[4]        = extracted length
//   s[5]        = extracted ext_count
//   s[6]        = extracted payload_off
//   s[7]        = extracted seq_num
//   s[8]        = extracted npdu_num
//   s[50]       = walk pos
//   s[51]       = walk next_ext
//   s[52]       = walk err
//   s[53]       = walk done (1 = terminated)
//   s[54]       = walk count
//   s[55]       = group sum accumulator
//   s[100..255] = packet buffer (156 bytes max)

// ---- Core linear packet helpers (base 100) ----

fn pget(s:ints, off:int) -> int =
  ints_get(s, 100 + off, 0);

fn pset(s:ints, off:int, v:int) -> ints =
  ints_set(s, 100 + off, v);

fn clr_buf_step(s:ints, i:int) -> ints =
  ints_set(s, 100 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_buf_step, 156, s);

fn set_res(s:ints, err:int) -> ints =
  ints_set(s, 2, err);

// ---- GTPv1-U Header & Extension Header Verifier ----

fn msg_type_allowed(mt:int) -> int =
  mt == 1 || mt == 2 || mt == 26 || mt == 31 || mt == 254 || mt == 255 ? 1 : 0;

fn ext_walk_step(s:ints, i:int, buf_len:int) -> ints =
  ints_get(s, 52, 0) != 0 ? s :
  (ints_get(s, 53, 0) != 0 ? s :
  let next_ext = ints_get(s, 51, 0) in
  next_ext == 0 ? ints_set(s, 53, 1) :
  (i >= 8 ? ints_set(s, 52, 13) :
  let pos = ints_get(s, 50, 0) in
  (pos >= buf_len ? ints_set(s, 52, 11) :
  let len_units = pget(s, pos) in
  (len_units == 0 ? ints_set(s, 52, 12) :
  let ext_bytes = len_units * 4 in
  (pos + ext_bytes > buf_len ? ints_set(s, 52, 11) :
  let new_next = pget(s, pos + ext_bytes - 1) in
  let new_count = ints_get(s, 54, 0) + 1 in
  ints_set(ints_set(ints_set(ints_set(s, 50, pos + ext_bytes), 51, new_next), 54, new_count), 53, new_next == 0 ? 1 : 0))))));

fn gtp_after_ext(s:ints, mt:int, length:int, seq_num:int, npdu_num:int) -> ints =
  let werr = ints_get(s, 52, 0) in
  werr != 0 ? set_res(s, werr) :
  (ints_get(s, 53, 0) == 0 ? set_res(s, 13) :
  let ext_cnt = ints_get(s, 54, 0) in
  let pay_off = ints_get(s, 50, 0) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    2, 0),
    3, mt),
    4, length),
    5, ext_cnt),
    6, pay_off),
    7, seq_num),
    8, npdu_num));

fn gtp_walk_ext(s:ints, buf_len:int, next_ext:int, mt:int, length:int, seq_num:int, npdu_num:int) -> ints =
  let s_init = ints_set(ints_set(ints_set(ints_set(ints_set(s, 50, 12), 51, next_ext), 52, 0), 53, 0), 54, 0) in
  gtp_after_ext(iterate(ext_walk_step, 9, s_init, buf_len), mt, length, seq_num, npdu_num);

fn verify_gtp(s:ints, buf_len:int, strict_mode:int, claimed_len:int) -> ints =
  let b0 = pget(s, 0) in
  let ver = (b0 / 32) % 8 in
  let pt = (b0 / 16) % 2 in
  let rsv = (b0 / 8) % 2 in
  let e_flag = (b0 / 4) % 2 in
  let s_flag = (b0 / 2) % 2 in
  let pn_flag = b0 % 2 in
  let mt = pget(s, 1) in
  let length = claimed_len >= 0 ? claimed_len : (pget(s, 2) * 256 + pget(s, 3)) in
  let teid_nz = (pget(s, 4) != 0 || pget(s, 5) != 0 || pget(s, 6) != 0 || pget(s, 7) != 0) ? 1 : 0 in
  let has_opt = (e_flag == 1 || s_flag == 1 || pn_flag == 1) ? 1 : 0 in
  let seq_num = s_flag == 1 ? (pget(s, 8) * 256 + pget(s, 9)) : 0 in
  let npdu_num = pn_flag == 1 ? pget(s, 10) : 0 in
  let next_ext = pget(s, 11) in
  buf_len < 8 ? set_res(s, 1) :
  (ver != 1 ? set_res(s, 2) :
  (pt != 1 ? set_res(s, 3) :
  (rsv != 0 ? set_res(s, 4) :
  (msg_type_allowed(mt) == 0 ? set_res(s, 5) :
  (length > 65535 ? set_res(s, 6) :
  (8 + length != buf_len ? set_res(s, 7) :
  (strict_mode == 1 && mt == 255 && teid_nz == 0 ? set_res(s, 10) :
  (has_opt == 0 ?
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      s,
      2, 0), 3, mt), 4, length), 5, 0), 6, 8), 7, 0), 8, 0) :
  (length < 4 ? set_res(s, 8) :
  (e_flag == 0 ?
    (next_ext != 0 ? set_res(s, 9) :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      s,
      2, 0), 3, mt), 4, length), 5, 0), 6, 12), 7, seq_num), 8, npdu_num)) :
  gtp_walk_ext(s, buf_len, next_ext, mt, length, seq_num, npdu_num)))))))))));

// ---- Packet builders for deterministic self-tests ----

fn build_gpdu(s:ints, flags:int, length:int, teid_b7:int) -> ints =
  // b0 = (1<<5)|(1<<4)|flags = 48 + flags, b1 = 255 (G-PDU)
  pset(pset(pset(pset(pset(
    clear_buf(s),
    0, 48 + flags), 1, 255),
    2, length / 256), 3, length % 256), 7, teid_b7);

fn build_ctrl_msg(s:ints, mt:int, length:int) -> ints =
  pset(pset(pset(pset(
    clear_buf(s),
    0, 48), 1, mt),
    2, length / 256), 3, length % 256);

fn build_ext_n(s:ints, n:int, last_next:int) -> ints =
  // Build n chained 4-byte extension headers starting at offset 12.
  // Total header+ext = 12 + n*4, length = 4 + n*4.
  pset(pset(pset(pset(pset(pset(
    clear_buf(s),
    0, 52), 1, 255), 2, 0), 3, 4 + n * 4), 7, 1), 11, 133);

fn set_ext_hdr_step(s:ints, i:int, n_and_last:int) -> ints =
  let n = n_and_last / 256 in
  let last_next = n_and_last % 256 in
  let off = 12 + i * 4 in
  let nxt = (i + 1 < n) ? 133 : last_next in
  pset(pset(s, off, 1), off + 3, nxt);

fn build_ext_chain(s:ints, n:int, last_next:int) -> ints =
  iterate(set_ext_hdr_step, n, build_ext_n(s, n, last_next), n * 256 + last_next);

// ---- Test recording helpers (strict single-use s:ints) ----

fn rec_check(s:ints, id:int, expected_err:int) -> ints =
  let ok = ints_get(s, 2, 0) == expected_err ? 1 : 0 in
  let prev_pass = ints_get(s, 16001, 0) in
  let prev_first = ints_get(s, 16003, 0) in
  let new_first = ok == 1 ? prev_first : (prev_first == 0 ? id : prev_first) in
  ints_set(ints_set(ints_set(s, 4095 + id, ok), 16001, prev_pass + ok), 16003, new_first);

fn rec_slot_eq(s:ints, id:int, slot:int, expected:int) -> ints =
  let ok = (ints_get(s, 2, 0) == 0 ? (ints_get(s, slot, 0) == expected ? 1 : 0) : 0) in
  let prev_pass = ints_get(s, 16001, 0) in
  let prev_first = ints_get(s, 16003, 0) in
  let new_first = ok == 1 ? prev_first : (prev_first == 0 ? id : prev_first) in
  ints_set(ints_set(ints_set(s, 4095 + id, ok), 16001, prev_pass + ok), 16003, new_first);

// ---- Checks 1..21: Header framing, flags, msg_type, TEID, length bounds ----

fn run_hdr_checks_1(s:ints) -> ints =
  // 1. Valid minimal G-PDU (8 B, len=0, TEID=1)
  let s1 = rec_check(verify_gtp(build_gpdu(s, 0, 0, 1), 8, 1, -1), 1, 0) in
  // 2. Valid G-PDU with payload (len=16, buf=24)
  let s2 = rec_check(verify_gtp(build_gpdu(s1, 0, 16, 42), 24, 1, -1), 2, 0) in
  // 3. Valid EchoReq (msg_type=1, TEID=0 allowed in strict mode)
  let s3 = rec_check(verify_gtp(build_ctrl_msg(s2, 1, 0), 8, 1, -1), 3, 0) in
  // 4. Valid EchoResp (msg_type=2)
  let s4 = rec_check(verify_gtp(build_ctrl_msg(s3, 2, 0), 8, 1, -1), 4, 0) in
  // 5. Valid ErrorInd (msg_type=26)
  let s5 = rec_check(verify_gtp(build_ctrl_msg(s4, 26, 0), 8, 1, -1), 5, 0) in
  // 6. Valid SupportedExt (msg_type=31)
  let s6 = rec_check(verify_gtp(build_ctrl_msg(s5, 31, 0), 8, 1, -1), 6, 0) in
  // 7. Valid EndMarker (msg_type=254)
  rec_check(verify_gtp(build_ctrl_msg(s6, 254, 0), 8, 1, -1), 7, 0);

fn run_hdr_checks_2(s:ints) -> ints =
  // 8. Valid G-PDU with S=1 (seq_num=0x0102=258)
  let s1 = rec_slot_eq(verify_gtp(pset(pset(build_gpdu(s, 2, 4, 1), 8, 1), 9, 2), 12, 1, -1), 8, 7, 258) in
  // 9. Valid G-PDU with PN=1 (npdu_num=77)
  let s2 = rec_slot_eq(verify_gtp(pset(build_gpdu(s1, 1, 4, 1), 10, 77), 12, 1, -1), 9, 8, 77) in
  // 10. Valid G-PDU with TEID=0 in non-strict mode (strict=0)
  let s3 = rec_check(verify_gtp(build_gpdu(s2, 0, 0, 0), 8, 0, -1), 10, 0) in
  // 11. Reject truncated header (buf_len=7) -> err 1
  let s4 = rec_check(verify_gtp(build_gpdu(s3, 0, 0, 1), 7, 1, -1), 11, 1) in
  // 12. Reject wrong version=0 -> err 2
  let s5 = rec_check(verify_gtp(pset(build_gpdu(s4, 0, 0, 1), 0, 16), 8, 1, -1), 12, 2) in
  // 13. Reject wrong version=2 (GTPv2) -> err 2
  let s6 = rec_check(verify_gtp(pset(build_gpdu(s5, 0, 0, 1), 0, 80), 8, 1, -1), 13, 2) in
  // 14. Reject PT=0 (GTP') -> err 3
  rec_check(verify_gtp(pset(build_gpdu(s6, 0, 0, 1), 0, 32), 8, 1, -1), 14, 3);

fn run_hdr_checks_3(s:ints) -> ints =
  // 15. Reject reserved flag bit set (b0=56 = 0x38) -> err 4
  let s1 = rec_check(verify_gtp(pset(build_gpdu(s, 0, 0, 1), 0, 56), 8, 1, -1), 15, 4) in
  // 16. Reject disallowed msg_type=3 -> err 5
  let s2 = rec_check(verify_gtp(build_ctrl_msg(s1, 3, 0), 8, 1, -1), 16, 5) in
  // 17. Reject disallowed msg_type=16 -> err 5
  let s3 = rec_check(verify_gtp(build_ctrl_msg(s2, 16, 0), 8, 1, -1), 17, 5) in
  // 18. Reject oversized payload (claimed_len=65536) -> err 6
  let s4 = rec_check(verify_gtp(build_gpdu(s3, 0, 0, 1), 65544, 1, 65536), 18, 6) in
  // 19. Reject trailing garbage (len=4, buf_len=16) -> err 7
  let s5 = rec_check(verify_gtp(build_gpdu(s4, 0, 4, 1), 16, 1, -1), 19, 7) in
  // 20. Reject missing payload (len=16, buf_len=12) -> err 7
  let s6 = rec_check(verify_gtp(build_gpdu(s5, 0, 16, 1), 12, 1, -1), 20, 7) in
  // 21. Reject G-PDU with TEID=0 in strict mode -> err 10
  rec_check(verify_gtp(build_gpdu(s6, 0, 0, 0), 8, 1, -1), 21, 10);

// ---- Checks 22..42: Extension headers, depth cap, alignment, extraction ----

fn run_ext_checks_1(s:ints) -> ints =
  // 22. Reject E=1 with length=0 (missing optional 4B header) -> err 8
  let s1 = rec_check(verify_gtp(build_gpdu(s, 4, 0, 1), 8, 1, -1), 22, 8) in
  // 23. Reject S=1 with length=2 (missing optional 4B header) -> err 8
  let s2 = rec_check(verify_gtp(build_gpdu(s1, 2, 2, 1), 10, 1, -1), 23, 8) in
  // 24. Reject PN=1 with length=3 -> err 8
  let s3 = rec_check(verify_gtp(build_gpdu(s2, 1, 3, 1), 11, 1, -1), 24, 8) in
  // 25. Reject E=0, S=1 with nonzero next_ext -> err 9
  let s4 = rec_check(verify_gtp(pset(build_gpdu(s3, 2, 4, 1), 11, 133), 12, 1, -1), 25, 9) in
  // 26. Reject E=0, PN=1 with nonzero next_ext -> err 9
  let s5 = rec_check(verify_gtp(pset(build_gpdu(s4, 1, 4, 1), 11, 133), 12, 1, -1), 26, 9) in
  // 27. Valid E=1 with next_ext=0 (0 ext headers, payload_off=12)
  let s6 = rec_slot_eq(verify_gtp(build_gpdu(s5, 4, 4, 1), 12, 1, -1), 27, 6, 12) in
  // 28. Valid 1 extension header (4B, total=16B, ext_count=1)
  rec_slot_eq(verify_gtp(build_ext_chain(s6, 1, 0), 16, 1, -1), 28, 5, 1);

fn run_ext_checks_2(s:ints) -> ints =
  // 29. Valid 1 ext header payload_off=16
  let s1 = rec_slot_eq(verify_gtp(build_ext_chain(s, 1, 0), 16, 1, -1), 29, 6, 16) in
  // 30. Valid 2 chained ext headers (total=20B, ext_count=2)
  let s2 = rec_slot_eq(verify_gtp(build_ext_chain(s1, 2, 0), 20, 1, -1), 30, 5, 2) in
  // 31. Valid 4 chained ext headers (total=28B, ext_count=4)
  let s3 = rec_slot_eq(verify_gtp(build_ext_chain(s2, 4, 0), 28, 1, -1), 31, 5, 4) in
  // 32. Valid 8 chained ext headers (at exact cap, total=44B, ext_count=8)
  let s4 = rec_slot_eq(verify_gtp(build_ext_chain(s3, 8, 0), 44, 1, -1), 32, 5, 8) in
  // 33. Valid 8 chained ext headers payload_off=44
  let s5 = rec_slot_eq(verify_gtp(build_ext_chain(s4, 8, 0), 44, 1, -1), 33, 6, 44) in
  // 34. Valid 1 ext header with len_units=2 (8B ext, total=20B, payload_off=20)
  let s6 = rec_slot_eq(verify_gtp(pset(pset(pset(build_gpdu(s5, 4, 12, 1), 11, 133), 12, 2), 19, 0), 20, 1, -1), 34, 6, 20) in
  // 35. Valid 1 ext header with trailing payload (total=24B, ext at 12..15, pay_off=16)
  rec_slot_eq(verify_gtp(pset(pset(pset(build_gpdu(s6, 4, 16, 1), 11, 133), 12, 1), 15, 0), 24, 1, -1), 35, 6, 16);

fn run_ext_checks_3(s:ints) -> ints =
  // 36. Reject 9 chained ext headers (depth > 8) -> err 13
  let s1 = rec_check(verify_gtp(build_ext_chain(s, 9, 0), 48, 1, -1), 36, 13) in
  // 37. Reject 8 chained ext headers with nonzero final next_ext -> err 13
  let s2 = rec_check(verify_gtp(build_ext_chain(s1, 8, 133), 44, 1, -1), 37, 13) in
  // 38. Reject zero-length extension header (len_units=0) -> err 12
  let s3 = rec_check(verify_gtp(pset(pset(build_gpdu(s2, 4, 8, 1), 11, 133), 12, 0), 16, 1, -1), 38, 12) in
  // 39. Reject truncated ext header (next_ext!=0, no bytes after opt hdr) -> err 11
  let s4 = rec_check(verify_gtp(pset(build_gpdu(s3, 4, 4, 1), 11, 133), 12, 1, -1), 39, 11) in
  // 40. Reject ext header overflowing packet (len_units=2 = 8B, only 4B left) -> err 11
  let s5 = rec_check(verify_gtp(pset(pset(build_gpdu(s4, 4, 8, 1), 11, 133), 12, 2), 16, 1, -1), 40, 11) in
  // 41. Reject 2nd ext header zero-length -> err 12
  let s6 = rec_check(verify_gtp(pset(build_ext_chain(s5, 2, 0), 16, 0), 20, 1, -1), 41, 12) in
  // 42. Valid G-PDU extraction check: msg_type==255 with E+S+PN flags (b0=55)
  rec_slot_eq(verify_gtp(pset(build_gpdu(s6, 7, 4, 9), 11, 0), 12, 1, -1), 42, 3, 255);

// ---- Summary finalizer ----

fn sum_group(s:ints, i:int, base:int) -> ints =
  ints_set(s, 55, ints_get(s, 55, 0) + ints_get(s, base + i, 0));

fn finalize_after_ext(s:ints, hdr_ok:int) -> ints =
  let ext_ok = ints_get(s, 55, 0) == 21 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let overall = passed == 42 ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    16000, overall),
    16002, 42),
    16004, hdr_ok),
    16005, ext_ok),
    16006, 1196707889);

fn finalize_after_hdr(s:ints) -> ints =
  let hdr_ok = ints_get(s, 55, 0) == 21 ? 1 : 0 in
  finalize_after_ext(iterate(sum_group, 21, ints_set(s, 55, 0), 4117), hdr_ok);

fn finalize(s:ints) -> ints =
  finalize_after_hdr(iterate(sum_group, 21, ints_set(s, 55, 0), 4096));

fn main(s:ints) -> ints =
  finalize(
    run_ext_checks_3(
      run_ext_checks_2(
        run_ext_checks_1(
          run_hdr_checks_3(
            run_hdr_checks_2(
              run_hdr_checks_1(
                ints_set(ints_set(ints_set(s, 16001, 0), 16002, 42), 16003, 0)
              )
            )
          )
        )
      )
    )
  );
