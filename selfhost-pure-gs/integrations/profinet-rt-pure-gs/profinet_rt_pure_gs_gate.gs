// Standalone Pure-GS Zero-Libc PROFINET RT / DCP (Ethertype 0x8892) Security Guard Gate
//
// Standards:
//   - IEC 61158-6-10 PROFINET RT_CLASS_3 / RT_CLASS_1 / Alarm High/Low
//   - PROFINET DCP (Discovery and Basic Configuration Protocol) with Block TLV bounds & ro_mode guard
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
//   s[16004] = rt_ok (1 = checks 1..21 PASS)
//   s[16005] = dcp_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1347309617 = 0x504E5231 "PNR1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = TRUNCATED
//   2  = BAD_FRAME_ID
//   3  = RT_TRUNCATED
//   4  = RT_BAD_DATA_STATUS_RESERVED
//   5  = RT_BAD_TRANSFER_STATUS
//   6  = ALARM_TRUNCATED
//   10 = DCP_TRUNCATED
//   11 = DCP_BAD_SERVICE_ID
//   12 = DCP_BAD_SERVICE_TYPE
//   13 = DCP_LENGTH_MISMATCH
//   14 = DCP_RO_SET_FORBIDDEN
//   15 = DCP_BLOCK_TRUNCATED
//   16 = DCP_TOO_MANY_BLOCKS
//   17 = DCP_BLOCK_LEN_EXCEEDS
//
// Layout:
//   s[2]        = last parser error code (0 = OK)
//   s[3]        = extracted frame_id
//   s[4]        = extracted cycle_counter (RT) / service_id (DCP)
//   s[5]        = extracted data_status (RT) / service_type (DCP)
//   s[6]        = extracted dcp_data_len (DCP) / payload_len (RT)
//   s[7]        = extracted dcp_block_count (DCP)
//   s[8]        = extracted resp_delay (DCP)
//   s[50]       = walk pos
//   s[51]       = walk err
//   s[52]       = walk done
//   s[53]       = walk count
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

// ---- FrameID Classification ----
// 1 = RT_CLASS_3 (0x0100..0x0FFF = 256..4095)
// 2 = RT_CLASS_1 (0xC000..0xF7FF = 49152..63487)
// 3 = ALARM (0xFC01 = 64513 or 0xFE01 = 65025)
// 4 = DCP (0xFEFC..0xFEFF = 65276..65279)
// 0 = RESERVED / UNDEFINED

fn classify_frame_id(fid:int) -> int =
  (fid >= 256 && fid <= 4095) ? 1 :
  ((fid >= 49152 && fid <= 63487) ? 2 :
  ((fid == 64513 || fid == 65025) ? 3 :
  ((fid >= 65276 && fid <= 65279) ? 4 : 0)));

fn dcp_service_id_ok(sid:int) -> int =
  sid == 3 || sid == 4 || sid == 5 ? 1 : 0;

fn dcp_service_type_ok(st:int) -> int =
  st == 0 || st == 1 || st == 5 ? 1 : 0;

// ---- RT APDUStatus Verifier ----

fn verify_rt(s:ints, fid:int, buf_len:int) -> ints =
  buf_len < 6 ? set_res(s, 3) :
  let cc = pget(s, buf_len - 4) * 256 + pget(s, buf_len - 3) in
  let ds = pget(s, buf_len - 2) in
  let ts = pget(s, buf_len - 1) in
  let ds_rsv = ((ds / 8) % 2) + ((ds / 64) % 2) in
  ds_rsv != 0 ? set_res(s, 4) :
  (ts != 0 ? set_res(s, 5) :
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    2, 0),
    3, fid),
    4, cc),
    5, ds),
    6, buf_len - 6));

// ---- DCP Block TLV Walker (single-level iterate, cap <= 16) ----

fn dcp_tlv_step(s:ints, i:int, end_and_dlen:int) -> ints =
  let end_pos = end_and_dlen / 65536 in
  let dlen = end_and_dlen % 65536 in
  ints_get(s, 51, 0) != 0 ? s :
  (ints_get(s, 52, 0) != 0 ? s :
  let pos = ints_get(s, 50, 0) in
  pos == end_pos ? ints_set(s, 52, 1) :
  (i >= 16 ? ints_set(s, 51, 16) :
  (pos + 4 > end_pos ? ints_set(s, 51, 15) :
  let blen = pget(s, pos + 2) * 256 + pget(s, pos + 3) in
  (blen > dlen ? ints_set(s, 51, 17) :
  let pad = blen % 2 in
  let adv = 4 + blen + pad in
  (pos + adv > end_pos ? ints_set(s, 51, 15) :
  let new_pos = pos + adv in
  let new_cnt = ints_get(s, 53, 0) + 1 in
  ints_set(ints_set(ints_set(s, 50, new_pos), 53, new_cnt), 52, new_pos == end_pos ? 1 : 0))))));

fn dcp_after_tlv(s:ints, fid:int, sid:int, st:int, dlen:int, rdelay:int) -> ints =
  let werr = ints_get(s, 51, 0) in
  werr != 0 ? set_res(s, werr) :
  (ints_get(s, 52, 0) == 0 ? set_res(s, 16) :
  let bcnt = ints_get(s, 53, 0) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    2, 0),
    3, fid),
    4, sid),
    5, st),
    6, dlen),
    7, bcnt),
    8, rdelay));

fn verify_dcp(s:ints, fid:int, buf_len:int, ro_mode:int) -> ints =
  buf_len < 12 ? set_res(s, 10) :
  let sid = pget(s, 2) in
  let st = pget(s, 3) in
  let rdelay = pget(s, 8) * 256 + pget(s, 9) in
  let dlen = pget(s, 10) * 256 + pget(s, 11) in
  dcp_service_id_ok(sid) == 0 ? set_res(s, 11) :
  (dcp_service_type_ok(st) == 0 ? set_res(s, 12) :
  (ro_mode == 1 && sid == 4 ? set_res(s, 14) :
  (12 + dlen != buf_len ? set_res(s, 13) :
  let s_init = ints_set(ints_set(ints_set(ints_set(s, 50, 12), 51, 0), 52, dlen == 0 ? 1 : 0), 53, 0) in
  dcp_after_tlv(iterate(dcp_tlv_step, 17, s_init, buf_len * 65536 + dlen), fid, sid, st, dlen, rdelay))));

// ---- Top-level PROFINET RT / DCP Entry Point ----

fn verify_profinet(s:ints, buf_len:int, ro_mode:int) -> ints =
  buf_len < 2 ? set_res(s, 1) :
  let fid = pget(s, 0) * 256 + pget(s, 1) in
  let cls = classify_frame_id(fid) in
  cls == 0 ? set_res(s, 2) :
  (cls == 1 || cls == 2 ? verify_rt(s, fid, buf_len) :
  (cls == 3 ?
    (buf_len < 6 ? set_res(s, 6) : ints_set(ints_set(ints_set(s, 2, 0), 3, fid), 6, buf_len - 2)) :
  verify_dcp(s, fid, buf_len, ro_mode)));

// ---- Packet builders for deterministic self-tests ----

fn build_rt(s:ints, fid:int, pay_len:int, cc:int, ds:int, ts:int) -> ints =
  let endp = 2 + pay_len in
  pset(pset(pset(pset(pset(pset(
    clear_buf(s),
    0, fid / 256), 1, fid % 256),
    endp, cc / 256), endp + 1, cc % 256),
    endp + 2, ds), endp + 3, ts);

fn build_dcp(s:ints, fid:int, sid:int, st:int, dlen:int) -> ints =
  pset(pset(pset(pset(pset(pset(
    clear_buf(s),
    0, fid / 256), 1, fid % 256),
    2, sid), 3, st),
    10, dlen / 256), 11, dlen % 256);

fn set_dcp_blk_step(s:ints, i:int, opt:int) -> ints =
  let off = 12 + i * 4 in
  pset(pset(pset(pset(s, off, opt), off + 1, 1), off + 2, 0), off + 3, 0);

fn build_dcp_n_blocks(s:ints, n:int) -> ints =
  iterate(set_dcp_blk_step, n, build_dcp(s, 65278, 5, 0, n * 4), 2);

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

// ---- Checks 1..21: FrameID Allowlist, RT_CLASS_3/1, APDUStatus, Alarm ----

fn run_rt_checks_1(s:ints) -> ints =
  // 1. Valid RT_CLASS_3 min FrameID 0x0100 (256)
  let s1 = rec_check(verify_profinet(build_rt(s, 256, 4, 100, 53, 0), 10, 0), 1, 0) in
  // 2. Valid RT_CLASS_3 max FrameID 0x0FFF (4095)
  let s2 = rec_check(verify_profinet(build_rt(s1, 4095, 0, 1, 53, 0), 6, 0), 2, 0) in
  // 3. Valid RT_CLASS_1 min FrameID 0xC000 (49152)
  let s3 = rec_check(verify_profinet(build_rt(s2, 49152, 8, 500, 53, 0), 14, 0), 3, 0) in
  // 4. Valid RT_CLASS_1 max FrameID 0xF7FF (63487)
  let s4 = rec_check(verify_profinet(build_rt(s3, 63487, 4, 65535, 53, 0), 10, 0), 4, 0) in
  // 5. Valid RT cycle_counter extraction (0x1234 = 4660)
  let s5 = rec_slot_eq(verify_profinet(build_rt(s4, 49152, 4, 4660, 53, 0), 10, 0), 5, 4, 4660) in
  // 6. Valid RT DataStatus extraction (0x35 = 53: State|DataValid|ProviderState|StationProblem)
  let s6 = rec_slot_eq(verify_profinet(build_rt(s5, 49152, 4, 1, 53, 0), 10, 0), 6, 5, 53) in
  // 7. Valid RT payload_len extraction (12 B)
  rec_slot_eq(verify_profinet(build_rt(s6, 49152, 12, 1, 0, 0), 18, 0), 7, 6, 12);

fn run_rt_checks_2(s:ints) -> ints =
  // 8. Valid Alarm High 0xFC01 (64513)
  let s1 = rec_check(verify_profinet(pset(pset(clear_buf(s), 0, 252), 1, 1), 8, 0), 8, 0) in
  // 9. Valid Alarm Low 0xFE01 (65025)
  let s2 = rec_check(verify_profinet(pset(pset(clear_buf(s1), 0, 254), 1, 1), 6, 0), 9, 0) in
  // 10. Reject truncated frame (< 2 B) -> err 1
  let s3 = rec_check(verify_profinet(clear_buf(s2), 1, 0), 10, 1) in
  // 11. Reject FrameID 0x0000 (reserved) -> err 2
  let s4 = rec_check(verify_profinet(clear_buf(s3), 6, 0), 11, 2) in
  // 12. Reject FrameID 0x00FF (below RT_CLASS_3) -> err 2
  let s5 = rec_check(verify_profinet(build_rt(s4, 255, 0, 0, 0, 0), 6, 0), 12, 2) in
  // 13. Reject FrameID 0x1000 (above RT_CLASS_3) -> err 2
  let s6 = rec_check(verify_profinet(build_rt(s5, 4096, 0, 0, 0, 0), 6, 0), 13, 2) in
  // 14. Reject FrameID 0xBFFF (below RT_CLASS_1) -> err 2
  rec_check(verify_profinet(build_rt(s6, 49151, 0, 0, 0, 0), 6, 0), 14, 2);

fn run_rt_checks_3(s:ints) -> ints =
  // 15. Reject FrameID 0xF800 (above RT_CLASS_1) -> err 2
  let s1 = rec_check(verify_profinet(build_rt(s, 63488, 0, 0, 0, 0), 6, 0), 15, 2) in
  // 16. Reject FrameID 0xFEFB (just below DCP) -> err 2
  let s2 = rec_check(verify_profinet(build_rt(s1, 65275, 0, 0, 0, 0), 6, 0), 16, 2) in
  // 17. Reject RT frame truncated (< 6 B) -> err 3
  let s3 = rec_check(verify_profinet(build_rt(s2, 49152, 0, 0, 0, 0), 5, 0), 17, 3) in
  // 18. Reject RT DataStatus reserved bit 3 (0x08) set -> err 4
  let s4 = rec_check(verify_profinet(build_rt(s3, 49152, 4, 1, 8, 0), 10, 0), 18, 4) in
  // 19. Reject RT DataStatus reserved bit 6 (0x40) set -> err 4
  let s5 = rec_check(verify_profinet(build_rt(s4, 49152, 4, 1, 64, 0), 10, 0), 19, 4) in
  // 20. Reject RT TransferStatus nonzero (0x01) -> err 5
  let s6 = rec_check(verify_profinet(build_rt(s5, 49152, 4, 1, 53, 1), 10, 0), 20, 5) in
  // 21. Reject Alarm frame truncated (< 6 B) -> err 6
  rec_check(verify_profinet(pset(pset(clear_buf(s6), 0, 252), 1, 1), 4, 0), 21, 6);

// ---- Checks 22..42: DCP Header, Block TLVs, Padding, Cap, ro_mode ----

fn run_dcp_checks_1(s:ints) -> ints =
  // 22. Valid DCP Identify Req (0xFEFE, sid=5, st=0, dlen=0)
  let s1 = rec_check(verify_profinet(build_dcp(s, 65278, 5, 0, 0), 12, 1), 22, 0) in
  // 23. Valid DCP Get Req (0xFEFD, sid=3, st=0, dlen=0)
  let s2 = rec_check(verify_profinet(build_dcp(s1, 65277, 3, 0, 0), 12, 1), 23, 0) in
  // 24. Valid DCP Set Req with ro_mode=0 (allowed)
  let s3 = rec_check(verify_profinet(build_dcp(s2, 65277, 4, 0, 0), 12, 0), 24, 0) in
  // 25. Valid DCP ResponseOK (st=1)
  let s4 = rec_check(verify_profinet(build_dcp(s3, 65279, 5, 1, 0), 12, 1), 25, 0) in
  // 26. Valid DCP ResponseNotSupported (st=5)
  let s5 = rec_check(verify_profinet(build_dcp(s4, 65276, 3, 5, 0), 12, 1), 26, 0) in
  // 27. Valid DCP with 1 even block (blen=4, adv=8, dlen=8, buf=20)
  let s6 = rec_slot_eq(verify_profinet(pset(pset(build_dcp(s5, 65278, 5, 0, 8), 14, 0), 15, 4), 20, 1), 27, 7, 1) in
  // 28. Valid DCP with 1 odd block (blen=3 + 1 pad = 4, adv=8, dlen=8, buf=20)
  rec_slot_eq(verify_profinet(pset(pset(build_dcp(s6, 65278, 5, 0, 8), 14, 0), 15, 3), 20, 1), 28, 7, 1);

fn run_dcp_checks_2(s:ints) -> ints =
  // 29. Valid DCP with 2 blocks (blen=3+pad -> off 20, blen=2 -> off 26, dlen=14, buf=26)
  let s1 = rec_slot_eq(verify_profinet(pset(pset(pset(pset(build_dcp(s, 65278, 5, 0, 14), 14, 0), 15, 3), 22, 0), 23, 2), 26, 1), 29, 7, 2) in
  // 30. Valid DCP with 16 blocks (exact anti-DoS cap, dlen=64, buf=76)
  let s2 = rec_slot_eq(verify_profinet(build_dcp_n_blocks(s1, 16), 76, 1), 30, 7, 16) in
  // 31. Valid DCP ResponseDelay extraction (0x0102 = 258)
  let s3 = rec_slot_eq(verify_profinet(pset(pset(build_dcp(s2, 65278, 5, 0, 0), 8, 1), 9, 2), 12, 1), 31, 8, 258) in
  // 32. Reject DCP truncated (< 12 B) -> err 10
  let s4 = rec_check(verify_profinet(build_dcp(s3, 65278, 5, 0, 0), 11, 1), 32, 10) in
  // 33. Reject DCP bad ServiceID (2) -> err 11
  let s5 = rec_check(verify_profinet(build_dcp(s4, 65278, 2, 0, 0), 12, 1), 33, 11) in
  // 34. Reject DCP bad ServiceID (6) -> err 11
  let s6 = rec_check(verify_profinet(build_dcp(s5, 65278, 6, 0, 0), 12, 1), 34, 11) in
  // 35. Reject DCP bad ServiceType (2) -> err 12
  rec_check(verify_profinet(build_dcp(s6, 65278, 5, 2, 0), 12, 1), 35, 12);

fn run_dcp_checks_3(s:ints) -> ints =
  // 36. Reject DCP bad ServiceType (4) -> err 12
  let s1 = rec_check(verify_profinet(build_dcp(s, 65278, 5, 4, 0), 12, 1), 36, 12) in
  // 37. Reject DCP length mismatch (dlen=8, buf=16) -> err 13
  let s2 = rec_check(verify_profinet(build_dcp(s1, 65278, 5, 0, 8), 16, 1), 37, 13) in
  // 38. Reject DCP Set (sid=4) in ro_mode=1 -> err 14
  let s3 = rec_check(verify_profinet(build_dcp(s2, 65277, 4, 0, 0), 12, 1), 38, 14) in
  // 39. Reject DCP block truncated (dlen=3, buf=15) -> err 15
  let s4 = rec_check(verify_profinet(build_dcp(s3, 65278, 5, 0, 3), 15, 1), 39, 15) in
  // 40. Reject DCP odd block missing padding byte (blen=3, dlen=7, buf=19) -> err 15
  let s5 = rec_check(verify_profinet(pset(pset(build_dcp(s4, 65278, 5, 0, 7), 14, 0), 15, 3), 19, 1), 40, 15) in
  // 41. Reject DCP block_len > dcp_data_len (blen=20, dlen=8, buf=20) -> err 17
  let s6 = rec_check(verify_profinet(pset(pset(build_dcp(s5, 65278, 5, 0, 8), 14, 0), 15, 20), 20, 1), 41, 17) in
  // 42. Reject DCP 17 blocks (> 16 anti-DoS cap, dlen=68, buf=80) -> err 16
  rec_check(verify_profinet(build_dcp_n_blocks(s6, 17), 80, 1), 42, 16);

// ---- Summary finalizer ----

fn sum_group(s:ints, i:int, base:int) -> ints =
  ints_set(s, 55, ints_get(s, 55, 0) + ints_get(s, base + i, 0));

fn finalize_after_dcp(s:ints, rt_ok:int) -> ints =
  let dcp_ok = ints_get(s, 55, 0) == 21 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let overall = passed == 42 ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    16000, overall),
    16002, 42),
    16004, rt_ok),
    16005, dcp_ok),
    16006, 1347309617);

fn finalize_after_rt(s:ints) -> ints =
  let rt_ok = ints_get(s, 55, 0) == 21 ? 1 : 0 in
  finalize_after_dcp(iterate(sum_group, 21, ints_set(s, 55, 0), 4117), rt_ok);

fn finalize(s:ints) -> ints =
  finalize_after_rt(iterate(sum_group, 21, ints_set(s, 55, 0), 4096));

fn main(s:ints) -> ints =
  finalize(
    run_dcp_checks_3(
      run_dcp_checks_2(
        run_dcp_checks_1(
          run_rt_checks_3(
            run_rt_checks_2(
              run_rt_checks_1(
                ints_set(ints_set(ints_set(s, 16001, 0), 16002, 42), 16003, 0)
              )
            )
          )
        )
      )
    )
  );
