// Standalone Pure-GS Zero-Libc HART-IP Security Guard Gate
//
// Standards:
//   - HART-IP 8-byte header (version=1, MsgType, MsgID, Status, Sequence, BE16 MsgLength)
//   - SessionInit / SessionClose / KeepAlive / PassThrough / DirectPDU payload & ro_mode=1 anti-write guard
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
//   s[16005] = pay_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1212240433 = 0x48415231 "HAR1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = TRUNCATED
//   2  = BAD_VERSION
//   3  = BAD_MSG_TYPE
//   4  = BAD_MSG_ID
//   5  = BAD_STATUS_RESERVED
//   6  = MSG_LEN_TOO_SMALL
//   7  = MSG_LEN_TOO_LARGE
//   8  = LENGTH_MISMATCH
//   10 = SESSION_INIT_BAD_LEN
//   11 = SESSION_INIT_BAD_MASTER_TYPE
//   12 = SESSION_INIT_BAD_TIMER
//   13 = SESSION_CTRL_BAD_LEN
//   14 = PDU_TRUNCATED
//   15 = PDU_BAD_DELIMITER
//   16 = PDU_BYTECOUNT_OVERFLOW
//   17 = RO_WRITE_FORBIDDEN
//
// Layout:
//   s[2]        = last parser error code (0 = OK)
//   s[3]        = extracted msg_id
//   s[4]        = extracted sequence
//   s[5]        = extracted msg_len
//   s[6]        = extracted pdu_cmd (DirectPDU / PassThrough)
//   s[7]        = extracted pdu_bcnt (DirectPDU / PassThrough)
//   s[8]        = extracted master_type (SessionInit)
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

// ---- Allowlists & Helpers ----

fn msg_type_ok(mt:int) -> int =
  mt == 0 || mt == 1 || mt == 2 || mt == 15 ? 1 : 0;

fn msg_id_ok(mid:int) -> int =
  mid == 0 || mid == 1 || mid == 2 || mid == 3 || mid == 128 ? 1 : 0;

fn delim_type_ok(delim:int) -> int =
  let ft = delim % 8 in
  ft == 1 || ft == 2 || ft == 6 ? 1 : 0;

fn is_hart_write_cmd(cmd:int) -> int =
  cmd == 6 || (cmd >= 17 && cmd <= 19) || (cmd >= 34 && cmd <= 37) ||
  (cmd >= 40 && cmd <= 46) || cmd == 49 || cmd == 51 ||
  cmd == 53 || cmd == 54 || cmd == 108 || cmd == 109 ? 1 : 0;

// ---- Payload Verifiers ----

fn verify_session_init(s:ints, mid:int, seq:int, mlen:int, buf_len:int) -> ints =
  buf_len != 13 ? set_res(s, 10) :
  let mtype = pget(s, 8) in
  let t0 = pget(s, 9) in
  let t1 = pget(s, 10) in
  let t2 = pget(s, 11) in
  let t3 = pget(s, 12) in
  (mtype != 0 && mtype != 1 ? set_res(s, 11) :
  // Inactivity timer u32 BE must be in 1..3600000 (0x0036EE80)
  // Avoid signed bit-31: reject if t0 != 0
  (t0 != 0 ? set_res(s, 12) :
  let timer = t1 * 65536 + t2 * 256 + t3 in
  (timer == 0 || timer > 3600000 ? set_res(s, 12) :
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    2, 0),
    3, mid),
    4, seq),
    5, mlen),
    8, mtype))));

fn verify_pdu(s:ints, mt:int, mid:int, seq:int, mlen:int, buf_len:int, ro_mode:int) -> ints =
  buf_len < 12 ? set_res(s, 14) :
  let delim = pget(s, 8) in
  delim_type_ok(delim) == 0 ? set_res(s, 15) :
  let is_long = (delim / 128) % 2 in
  let min_len = is_long == 1 ? 16 : 12 in
  buf_len < min_len ? set_res(s, 14) :
  let cmd = is_long == 1 ? pget(s, 14) : pget(s, 10) in
  let bcnt = is_long == 1 ? pget(s, 15) : pget(s, 11) in
  min_len + bcnt > buf_len ? set_res(s, 16) :
  (ro_mode == 1 && mt == 0 && is_hart_write_cmd(cmd) == 1 ? set_res(s, 17) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    2, 0),
    3, mid),
    4, seq),
    5, mlen),
    6, cmd),
    7, bcnt));

// ---- Top-level HART-IP Verifier ----

fn verify_hart_ip(s:ints, buf_len:int, ro_mode:int) -> ints =
  buf_len < 8 ? set_res(s, 1) :
  let ver = pget(s, 0) in
  let mt = pget(s, 1) in
  let mid = pget(s, 2) in
  let status = pget(s, 3) in
  let seq = pget(s, 4) * 256 + pget(s, 5) in
  let mlen = pget(s, 6) * 256 + pget(s, 7) in
  let status_rsv = (status / 16) % 8 in
  ver != 1 ? set_res(s, 2) :
  (msg_type_ok(mt) == 0 ? set_res(s, 3) :
  (msg_id_ok(mid) == 0 ? set_res(s, 4) :
  (status_rsv != 0 ? set_res(s, 5) :
  (mt == 0 && status != 0 ? set_res(s, 5) :
  (mlen < 8 ? set_res(s, 6) :
  (mlen > 1024 ? set_res(s, 7) :
  (mlen != buf_len ? set_res(s, 8) :
  (mid == 0 ? verify_session_init(s, mid, seq, mlen, buf_len) :
  (mid == 1 || mid == 2 ?
    (buf_len != 8 ? set_res(s, 13) :
    ints_set(ints_set(ints_set(ints_set(s, 2, 0), 3, mid), 4, seq), 5, mlen)) :
  verify_pdu(s, mt, mid, seq, mlen, buf_len, ro_mode))))))))));

// ---- Packet builders for deterministic self-tests ----

fn build_hdr(s:ints, ver:int, mt:int, mid:int, status:int, seq:int, mlen:int) -> ints =
  pset(pset(pset(pset(pset(pset(pset(pset(
    clear_buf(s),
    0, ver), 1, mt), 2, mid), 3, status),
    4, seq / 256), 5, seq % 256),
    6, mlen / 256), 7, mlen % 256);

fn build_session_init(s:ints, mtype:int, t0:int, t1:int, t2:int, t3:int) -> ints =
  pset(pset(pset(pset(pset(
    build_hdr(s, 1, 0, 0, 0, 1, 13),
    8, mtype), 9, t0), 10, t1), 11, t2), 12, t3);

fn build_pdu_short(s:ints, mt:int, mid:int, delim:int, cmd:int, bcnt:int, mlen:int) -> ints =
  pset(pset(pset(pset(
    build_hdr(s, 1, mt, mid, 0, 7, mlen),
    8, delim), 9, 0), 10, cmd), 11, bcnt);

fn build_pdu_long(s:ints, mt:int, mid:int, delim:int, cmd:int, bcnt:int, mlen:int) -> ints =
  pset(pset(pset(
    build_hdr(s, 1, mt, mid, 0, 9, mlen),
    8, delim), 14, cmd), 15, bcnt);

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

// ---- Checks 1..21: Header Framing, Allowlists, Status, Length Bounds ----

fn run_hdr_checks_1(s:ints) -> ints =
  // 1. Valid KeepAlive Request (8 B)
  let s1 = rec_check(verify_hart_ip(build_hdr(s, 1, 0, 2, 0, 10, 8), 8, 1), 1, 0) in
  // 2. Valid SessionClose Response (8 B, status=0x01)
  let s2 = rec_check(verify_hart_ip(build_hdr(s1, 1, 1, 1, 1, 11, 8), 8, 1), 2, 0) in
  // 3. Valid Publish-Notification KeepAlive (mt=2)
  let s3 = rec_check(verify_hart_ip(build_hdr(s2, 1, 2, 2, 0, 12, 8), 8, 1), 3, 0) in
  // 4. Valid NAK (mt=15, status=0x02)
  let s4 = rec_check(verify_hart_ip(build_hdr(s3, 1, 15, 2, 2, 13, 8), 8, 1), 4, 0) in
  // 5. Sequence extraction (0x1234 = 4660)
  let s5 = rec_slot_eq(verify_hart_ip(build_hdr(s4, 1, 0, 2, 0, 4660, 8), 8, 1), 5, 4, 4660) in
  // 6. MsgID extraction (KeepAlive = 2)
  let s6 = rec_slot_eq(verify_hart_ip(build_hdr(s5, 1, 0, 2, 0, 1, 8), 8, 1), 6, 3, 2) in
  // 7. MsgLength extraction (8)
  rec_slot_eq(verify_hart_ip(build_hdr(s6, 1, 0, 2, 0, 1, 8), 8, 1), 7, 5, 8);

fn run_hdr_checks_2(s:ints) -> ints =
  // 8. Reject truncated header (< 8 B) -> err 1
  let s1 = rec_check(verify_hart_ip(build_hdr(s, 1, 0, 2, 0, 1, 8), 7, 1), 8, 1) in
  // 9. Reject version=0 -> err 2
  let s2 = rec_check(verify_hart_ip(build_hdr(s1, 0, 0, 2, 0, 1, 8), 8, 1), 9, 2) in
  // 10. Reject version=2 -> err 2
  let s3 = rec_check(verify_hart_ip(build_hdr(s2, 2, 0, 2, 0, 1, 8), 8, 1), 10, 2) in
  // 11. Reject invalid MsgType=3 -> err 3
  let s4 = rec_check(verify_hart_ip(build_hdr(s3, 1, 3, 2, 0, 1, 8), 8, 1), 11, 3) in
  // 12. Reject invalid MsgType=14 -> err 3
  let s5 = rec_check(verify_hart_ip(build_hdr(s4, 1, 14, 2, 0, 1, 8), 8, 1), 12, 3) in
  // 13. Reject invalid MsgID=4 -> err 4
  let s6 = rec_check(verify_hart_ip(build_hdr(s5, 1, 0, 4, 0, 1, 8), 8, 1), 13, 4) in
  // 14. Reject invalid MsgID=127 -> err 4
  rec_check(verify_hart_ip(build_hdr(s6, 1, 0, 127, 0, 1, 8), 8, 1), 14, 4);

fn run_hdr_checks_3(s:ints) -> ints =
  // 15. Reject reserved status bit set (0x10 = 16) on Response -> err 5
  let s1 = rec_check(verify_hart_ip(build_hdr(s, 1, 1, 2, 16, 1, 8), 8, 1), 15, 5) in
  // 16. Reject reserved status bit set (0x40 = 64) on NAK -> err 5
  let s2 = rec_check(verify_hart_ip(build_hdr(s1, 1, 15, 2, 64, 1, 8), 8, 1), 16, 5) in
  // 17. Reject nonzero status on Request (mt=0, status=1) -> err 5
  let s3 = rec_check(verify_hart_ip(build_hdr(s2, 1, 0, 2, 1, 1, 8), 8, 1), 17, 5) in
  // 18. Reject MsgLength < 8 (7) -> err 6
  let s4 = rec_check(verify_hart_ip(build_hdr(s3, 1, 0, 2, 0, 1, 7), 8, 1), 18, 6) in
  // 19. Reject MsgLength > 1024 (1025) -> err 7
  let s5 = rec_check(verify_hart_ip(build_hdr(s4, 1, 0, 2, 0, 1, 1025), 1025, 1), 19, 7) in
  // 20. Reject MsgLength mismatch (trailing garbage: mlen=8, buf_len=12) -> err 8
  let s6 = rec_check(verify_hart_ip(build_hdr(s5, 1, 0, 2, 0, 1, 8), 12, 1), 20, 8) in
  // 21. Reject MsgLength mismatch (truncated payload: mlen=16, buf_len=12) -> err 8
  rec_check(verify_hart_ip(build_hdr(s6, 1, 0, 2, 0, 1, 16), 12, 1), 21, 8);

// ---- Checks 22..42: SessionInit, SessionCtrl, PassThrough/DirectPDU, ro_mode ----

fn run_pay_checks_1(s:ints) -> ints =
  // 22. Valid SessionInit Primary (master_type=1, timer=30000 ms = 0x00007530 = 0,0,117,48)
  let s1 = rec_slot_eq(verify_hart_ip(build_session_init(s, 1, 0, 0, 117, 48), 13, 1), 22, 8, 1) in
  // 23. Valid SessionInit Secondary (master_type=0, timer=3600000 ms = 0x0036EE80 = 0,54,238,128)
  let s2 = rec_slot_eq(verify_hart_ip(build_session_init(s1, 0, 0, 54, 238, 128), 13, 1), 23, 8, 0) in
  // 24. Reject SessionInit wrong length (12 B) -> err 10
  let s3 = rec_check(verify_hart_ip(build_hdr(s2, 1, 0, 0, 0, 1, 12), 12, 1), 24, 10) in
  // 25. Reject SessionInit invalid master_type=2 -> err 11
  let s4 = rec_check(verify_hart_ip(build_session_init(s3, 2, 0, 0, 117, 48), 13, 1), 25, 11) in
  // 26. Reject SessionInit timer=0 -> err 12
  let s5 = rec_check(verify_hart_ip(build_session_init(s4, 1, 0, 0, 0, 0), 13, 1), 26, 12) in
  // 27. Reject SessionInit timer > 3600000 (3600001 = 0,54,238,129) -> err 12
  let s6 = rec_check(verify_hart_ip(build_session_init(s5, 1, 0, 54, 238, 129), 13, 1), 27, 12) in
  // 28. Reject SessionInit timer high byte nonzero (t0=1) -> err 12
  rec_check(verify_hart_ip(build_session_init(s6, 1, 1, 0, 0, 1), 13, 1), 28, 12);

fn run_pay_checks_2(s:ints) -> ints =
  // 29. Reject KeepAlive with extra payload (buf_len=12) -> err 13
  let s1 = rec_check(verify_hart_ip(build_hdr(s, 1, 0, 2, 0, 1, 12), 12, 1), 29, 13) in
  // 30. Reject SessionClose with extra payload (buf_len=10) -> err 13
  let s2 = rec_check(verify_hart_ip(build_hdr(s1, 1, 0, 1, 0, 1, 10), 10, 1), 30, 13) in
  // 31. Valid DirectPDU short STX read cmd=0 (delim=0x02, bcnt=0, mlen=12)
  let s3 = rec_slot_eq(verify_hart_ip(build_pdu_short(s2, 0, 128, 2, 0, 0, 12), 12, 1), 31, 6, 0) in
  // 32. Valid PassThrough long STX read cmd=3 (delim=0x82=130, bcnt=4, mlen=20)
  let s4 = rec_slot_eq(verify_hart_ip(build_pdu_long(s3, 0, 3, 130, 3, 4, 20), 20, 1), 32, 6, 3) in
  // 33. Valid DirectPDU long ACK (delim=0x86=134, cmd=35 write allowed in response mt=1)
  let s5 = rec_check(verify_hart_ip(build_pdu_long(s4, 1, 128, 134, 35, 2, 18), 18, 1), 33, 0) in
  // 34. Valid DirectPDU short BACK (delim=0x01, cmd=1, bcnt=2, mlen=14)
  let s6 = rec_slot_eq(verify_hart_ip(build_pdu_short(s5, 2, 128, 1, 1, 2, 14), 14, 1), 34, 7, 2) in
  // 35. Valid DirectPDU write cmd=18 allowed when ro_mode=0
  rec_check(verify_hart_ip(build_pdu_short(s6, 0, 128, 2, 18, 0, 12), 12, 0), 35, 0);

fn run_pay_checks_3(s:ints) -> ints =
  // 36. Reject DirectPDU truncated (< 12 B) -> err 14
  let s1 = rec_check(verify_hart_ip(build_hdr(s, 1, 0, 128, 0, 1, 11), 11, 1), 36, 14) in
  // 37. Reject DirectPDU bad delimiter type (0x03) -> err 15
  let s2 = rec_check(verify_hart_ip(build_pdu_short(s1, 0, 128, 3, 0, 0, 12), 12, 1), 37, 15) in
  // 38. Reject PassThrough long frame truncated (15 B < 16 B) -> err 14
  let s3 = rec_check(verify_hart_ip(build_pdu_long(s2, 0, 3, 130, 0, 0, 15), 15, 1), 38, 14) in
  // 39. Reject DirectPDU byte_count overflow (short, bcnt=5, buf=16) -> err 16
  let s4 = rec_check(verify_hart_ip(build_pdu_short(s3, 0, 128, 2, 0, 5, 16), 16, 1), 39, 16) in
  // 40. Reject DirectPDU write cmd=18 (Write Tag) in ro_mode=1 -> err 17
  let s5 = rec_check(verify_hart_ip(build_pdu_short(s4, 0, 128, 2, 18, 0, 12), 12, 1), 40, 17) in
  // 41. Reject PassThrough write cmd=35 (Write PV Range) in ro_mode=1 -> err 17
  let s6 = rec_check(verify_hart_ip(build_pdu_long(s5, 0, 3, 130, 35, 0, 16), 16, 1), 41, 17) in
  // 42. Reject DirectPDU write cmd=42 (Reset) in ro_mode=1 -> err 17
  rec_check(verify_hart_ip(build_pdu_short(s6, 0, 128, 2, 42, 0, 12), 12, 1), 42, 17);

// ---- Summary finalizer ----

fn sum_group(s:ints, i:int, base:int) -> ints =
  ints_set(s, 55, ints_get(s, 55, 0) + ints_get(s, base + i, 0));

fn finalize_after_pay(s:ints, hdr_ok:int) -> ints =
  let pay_ok = ints_get(s, 55, 0) == 21 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let overall = passed == 42 ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    16000, overall),
    16002, 42),
    16004, hdr_ok),
    16005, pay_ok),
    16006, 1212240433);

fn finalize_after_hdr(s:ints) -> ints =
  let hdr_ok = ints_get(s, 55, 0) == 21 ? 1 : 0 in
  finalize_after_pay(iterate(sum_group, 21, ints_set(s, 55, 0), 4117), hdr_ok);

fn finalize(s:ints) -> ints =
  finalize_after_hdr(iterate(sum_group, 21, ints_set(s, 55, 0), 4096));

fn main(s:ints) -> ints =
  finalize(
    run_pay_checks_3(
      run_pay_checks_2(
        run_pay_checks_1(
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
