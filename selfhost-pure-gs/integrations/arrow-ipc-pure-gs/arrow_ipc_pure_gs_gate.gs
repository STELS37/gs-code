// Autonomous deterministic Pure-GS zero-libc Apache Arrow IPC streaming format guard.
// Strict linear s:ints: no recursion, iterate loops only, single-use bindings.
// No signed i32 bit-31 shifts; MSB checks use unsigned byte comparisons (>= 128).
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input bytes
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : is_eos (1/0)
//   s[1003]       : meta_len
//   s[1004]       : meta_ver (3=V4, 4=V5)
//   s[1005]       : hdr_type (1=Schema, 2=DictBatch, 3=RecordBatch, 4=Tensor)
//   s[1006]       : comp_flag (0=none, 1=LZ4_FRAME, 2=ZSTD)
//   s[1007]       : body_len
//   s[1008]       : custom_metadata_count
//   s[1009]       : node_or_field_count
//   s[1010..1015] : scratch slots
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: framing_ok (1..16), 7941: header_ok (17..30), 7942: bounds_ok (31..44)
//     7943: magic (0x41525257 = 1095914071 "ARRW")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);
fn u16_le(s:ints, o:int) -> int = r(s, o) + (r(s, o + 1) * 256);
fn u32_sm(s:ints, o:int) -> int = r(s, o) + (r(s, o + 1) * 256);
fn u32_hi_bad(s:ints, o:int) -> int =
  (r(s, o + 3) >= 128 || r(s, o + 3) != 0 || r(s, o + 2) != 0) ? 1 : 0;

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn pu32(s:ints, o:int, v:int) -> ints =
  put4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0), 1011, 0),
    1012, 0), 1013, 0), 1014, 0), 1015, 0);

// === Arrow IPC Message header validation ===
fn __l_total_chk(s:ints, blen:int, total:int, body_len:int) -> ints =
  blen < total
    ? set_err(s, 6)
    : (blen > total
        ? set_err(s, 7)
        : w(s, 1007, body_len));

fn __l_body_rules(s:ints, blen:int, hdr_len:int, meta_len:int, htype:int, body_len:int) -> ints =
  htype == 1 && body_len != 0
    ? set_err(s, 12)
    : ((body_len % 8) != 0
        ? set_err(s, 13)
        : __l_total_chk(s, blen, hdr_len + meta_len + body_len, body_len));

fn __l_body_len_chk(s:ints, blen:int, hdr_len:int, meta_len:int, htype:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  b7 >= 128
    ? set_err(s, 10)
    : ((b7 != 0 || b6 != 0 || b5 != 0 || b4 != 0 || b3 != 0 || b2 > 1 || (b2 == 1 && (b1 != 0 || b0 != 0)))
        ? set_err(s, 11)
        : __l_body_rules(s, blen, hdr_len, meta_len, htype, b0 + (b1 * 256) + (b2 * 65536)));

fn __l_dos_chk(s:ints, blen:int, hdr_len:int, meta_len:int, moff:int, htype:int) -> ints =
  (r(s, moff + 7) >= 128 || u32_hi_bad(s, moff + 4) == 1 || u32_sm(s, moff + 4) > 16)
    ? set_err(s, 16)
    : ((r(s, moff + 19) >= 128 || u32_hi_bad(s, moff + 16) == 1 || u32_sm(s, moff + 16) > 64)
        ? set_err(s, 17)
        : ((r(s, moff + 20) != 0 || r(s, moff + 21) != 0 || r(s, moff + 22) != 0 || r(s, moff + 23) != 0)
            ? set_err(s, 18)
            : __l_body_len_chk(
                w(w(s, 1008, u32_sm(s, moff + 4)), 1009, u32_sm(s, moff + 16)),
                blen, hdr_len, meta_len, htype,
                r(s, moff + 8), r(s, moff + 9), r(s, moff + 10), r(s, moff + 11),
                r(s, moff + 12), r(s, moff + 13), r(s, moff + 14), r(s, moff + 15))));

fn __l_comp_chk(s:ints, blen:int, hdr_len:int, meta_len:int, moff:int, htype:int, comp:int, allow_comp:int) -> ints =
  comp == 0
    ? __l_dos_chk(w(s, 1006, 0), blen, hdr_len, meta_len, moff, htype)
    : (comp > 2
        ? set_err(s, 14)
        : (allow_comp == 0
            ? set_err(s, 14)
            : ((htype == 1 || htype == 4)
                ? set_err(s, 15)
                : __l_dos_chk(w(s, 1006, comp), blen, hdr_len, meta_len, moff, htype))));

fn __l_meta_hdr(s:ints, blen:int, hdr_len:int, meta_len:int, moff:int, allow_comp:int) -> ints =
  let ver = u16_le(s, moff) in
  let htype = r(s, moff + 2) in
  let comp = r(s, moff + 3) in
  (ver != 3 && ver != 4)
    ? set_err(s, 8)
    : ((htype < 1 || htype > 4)
        ? set_err(s, 9)
        : __l_comp_chk(w(w(s, 1004, ver), 1005, htype), blen, hdr_len, meta_len, moff, htype, comp, allow_comp));

fn __l_meta_len(s:ints, blen:int, hdr_len:int, moff:int, allow_comp:int, loff:int) -> ints =
  r(s, loff + 3) >= 128
    ? set_err(s, 4)
    : (u32_hi_bad(s, loff) == 1
        ? set_err(s, 5)
        : (u32_sm(s, loff) == 0
            ? (blen > hdr_len
                ? set_err(s, 3)
                : w(w(s, 1002, 1), 1003, 0))
            : (((u32_sm(s, loff) % 8) != 0 || u32_sm(s, loff) > 4096)
                ? set_err(s, 5)
                : (u32_sm(s, loff) < 24
                    ? set_err(s, 19)
                    : (blen < (hdr_len + u32_sm(s, loff))
                        ? set_err(s, 6)
                        : __l_meta_hdr(w(s, 1003, u32_sm(s, loff)), blen, hdr_len, u32_sm(s, loff), moff, allow_comp))))));

fn parse_arrow_ipc(s:ints, blen:int, strict:int, allow_comp:int) -> ints =
  let s0 = reset_st(s) in
  blen < 4
    ? set_err(s0, 1)
    : ((r(s0, 0) == 255 && r(s0, 1) == 255 && r(s0, 2) == 255 && r(s0, 3) == 255)
        ? (blen < 8
            ? set_err(s0, 1)
            : __l_meta_len(s0, blen, 8, 8, allow_comp, 4))
        : (strict == 1
            ? set_err(s0, 2)
            : __l_meta_len(s0, blen, 4, 4, allow_comp, 0)));

// === Test recording (strict single-use linear bindings) ===
fn __l_rec2(s:ints, idx:int, ok:int) -> ints =
  ok == 1
    ? w(s, 7937, r(s, 7937) + 1)
    : (r(s, 7939) == 0 ? w(s, 7939, idx) : s);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(w(w(s, 7943 + idx, ok), 7938, r(s, 7938) + 1), idx, ok);

fn ipc_ok(s:ints, idx:int, blen:int, strict:int, allow_comp:int, exp_type:int, exp_eos:int) -> ints =
  let s1 = parse_arrow_ipc(s, blen, strict, allow_comp) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0 && r(s1, 1005) == exp_type && r(s1, 1002) == exp_eos) ? 1 : 0);

fn ipc_err(s:ints, idx:int, blen:int, strict:int, allow_comp:int, exp_err:int) -> ints =
  let s1 = parse_arrow_ipc(s, blen, strict, allow_comp) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

// Build valid modern Arrow IPC frame: 0xFFFFFFFF + meta_len=24 + meta[0..23] + optional body
fn put_arrow_msg(s:ints, mver:int, htype:int, comp:int, body_len:int) -> ints =
  put8(put8(put8(put8(s,
    0, 255, 255, 255, 255, 24, 0, 0, 0),
    8, mver & 255, (mver >> 8) & 255, htype, comp, 0, 0, 0, 0),
    16, body_len & 255, (body_len >> 8) & 255, (body_len >> 16) & 255, 0, 0, 0, 0, 0),
    24, 0, 0, 0, 0, 0, 0, 0, 0);

// --- Checks 1..16: Framing, Continuation, EOS & Alignment ---
fn run_framing(s:ints) -> ints =
  // 1. Valid EOS modern (0xFFFFFFFF + 0x00000000, 8B)
  let c1 = ipc_ok(put8(s, 0, 255, 255, 255, 255, 0, 0, 0, 0), 1, 8, 1, 0, 0, 1) in
  // 2. Valid EOS legacy (0x00000000, 4B, strict=0)
  let c2 = ipc_ok(put4(c1, 0, 0, 0, 0, 0), 2, 4, 0, 0, 0, 1) in
  // 3. Valid modern Schema V5 (meta=24, body=0, total=32)
  let c3 = ipc_ok(put_arrow_msg(c2, 4, 1, 0, 0), 3, 32, 1, 0, 1, 0) in
  // 4. Valid modern RecordBatch V5 (meta=24, body=16, total=48)
  let c4 = ipc_ok(put_arrow_msg(c3, 4, 3, 0, 16), 4, 48, 1, 0, 3, 0) in
  // 5. Valid legacy Schema V4 (strict=0, meta=24, body=0, total=28)
  let c5 = ipc_ok(put8(put8(put8(c4, 0, 24, 0, 0, 0, 3, 0, 1, 0), 8, 0, 0, 0, 0, 0, 0, 0, 0), 16, 0, 0, 0, 0, 0, 0, 0, 0), 5, 28, 0, 0, 1, 0) in
  // 6. Reject truncated < 4B
  let c6 = ipc_err(c5, 6, 3, 1, 0, 1) in
  // 7. Reject modern continuation without meta_len (blen=6)
  let c7 = ipc_err(put4(c6, 0, 255, 255, 255, 255), 7, 6, 1, 0, 1) in
  // 8. Reject legacy unprefixed format in strict mode
  let c8 = ipc_err(put8(c7, 0, 24, 0, 0, 0, 4, 0, 1, 0), 8, 28, 1, 0, 2) in
  // 9. Reject wrong continuation marker (0xFFFFFFFE) in strict mode
  let c9 = ipc_err(put8(c8, 0, 254, 255, 255, 255, 24, 0, 0, 0), 9, 32, 1, 0, 2) in
  // 10. Reject EOS with trailing garbage (blen=12)
  let c10 = ipc_err(put8(c9, 0, 255, 255, 255, 255, 0, 0, 0, 0), 10, 12, 1, 0, 3) in
  // 11. Reject negative metadata_length (0xFFFFFFFF)
  let c11 = ipc_err(put8(c10, 0, 255, 255, 255, 255, 255, 255, 255, 255), 11, 32, 1, 0, 4) in
  // 12. Reject unaligned metadata_length (25)
  let c12 = ipc_err(put8(c11, 0, 255, 255, 255, 255, 25, 0, 0, 0), 12, 33, 1, 0, 5) in
  // 13. Reject metadata_length > 4096 (4104)
  let c13 = ipc_err(pu32(put4(c12, 0, 255, 255, 255, 255), 4, 4104), 13, 32, 1, 0, 5) in
  // 14. Reject metadata_length too short (16 < 24)
  let c14 = ipc_err(pu32(put4(c13, 0, 255, 255, 255, 255), 4, 16), 14, 24, 1, 0, 19) in
  // 15. Reject truncated metadata (meta_len=24, blen=24)
  let c15 = ipc_err(put_arrow_msg(c14, 4, 1, 0, 0), 15, 24, 1, 0, 6) in
  // 16. Reject trailing garbage after Schema (blen=40)
  ipc_err(put_arrow_msg(c15, 4, 1, 0, 0), 16, 40, 1, 0, 7);

// --- Checks 17..30: MetadataVersion, MessageHeader & Compression Guards ---
fn run_header(s:ints) -> ints =
  // 17. Valid V4 Schema
  let c17 = ipc_ok(put_arrow_msg(s, 3, 1, 0, 0), 17, 32, 1, 0, 1, 0) in
  // 18. Valid V5 DictionaryBatch (body=8, total=40)
  let c18 = ipc_ok(put_arrow_msg(c17, 4, 2, 0, 8), 18, 40, 1, 0, 2, 0) in
  // 19. Valid V5 Tensor (body=32, total=64)
  let c19 = ipc_ok(put_arrow_msg(c18, 4, 4, 0, 32), 19, 64, 1, 0, 4, 0) in
  // 20. Reject V1 (0)
  let c20 = ipc_err(put_arrow_msg(c19, 0, 1, 0, 0), 20, 32, 1, 0, 8) in
  // 21. Reject V3 (2)
  let c21 = ipc_err(put_arrow_msg(c20, 2, 1, 0, 0), 21, 32, 1, 0, 8) in
  // 22. Reject unknown MetadataVersion (5)
  let c22 = ipc_err(put_arrow_msg(c21, 5, 1, 0, 0), 22, 32, 1, 0, 8) in
  // 23. Reject MessageHeader NONE (0)
  let c23 = ipc_err(put_arrow_msg(c22, 4, 0, 0, 0), 23, 32, 1, 0, 9) in
  // 24. Reject MessageHeader SparseTensor (5)
  let c24 = ipc_err(put_arrow_msg(c23, 4, 5, 0, 0), 24, 32, 1, 0, 9) in
  // 25. Valid LZ4_FRAME on RecordBatch when allow_comp=1
  let c25 = ipc_ok(put_arrow_msg(c24, 4, 3, 1, 16), 25, 48, 1, 1, 3, 0) in
  // 26. Valid ZSTD on DictionaryBatch when allow_comp=1
  let c26 = ipc_ok(put_arrow_msg(c25, 4, 2, 2, 16), 26, 48, 1, 1, 2, 0) in
  // 27. Reject compression when allow_comp=0
  let c27 = ipc_err(put_arrow_msg(c26, 4, 3, 1, 16), 27, 48, 1, 0, 14) in
  // 28. Reject unknown compression codec (3)
  let c28 = ipc_err(put_arrow_msg(c27, 4, 3, 3, 16), 28, 48, 1, 1, 14) in
  // 29. Reject compression abuse on Schema
  let c29 = ipc_err(put_arrow_msg(c28, 4, 1, 1, 0), 29, 32, 1, 1, 15) in
  // 30. Reject compression abuse on Tensor
  ipc_err(put_arrow_msg(c29, 4, 4, 2, 16), 30, 48, 1, 1, 15);

// --- Checks 31..44: bodyLength & Anti-DoS Bounds ---
fn run_bounds(s:ints) -> ints =
  // 31. Reject negative bodyLength (b7=0xFF)
  let c31 = ipc_err(w(put_arrow_msg(s, 4, 3, 0, 0), 23, 255), 31, 32, 1, 0, 10) in
  // 32. Reject bodyLength > 65536 (65544)
  let c32 = ipc_err(put_arrow_msg(c31, 4, 3, 0, 65544), 32, 32, 1, 0, 11) in
  // 33. Reject bodyLength with high word set (b4=1)
  let c33 = ipc_err(w(put_arrow_msg(c32, 4, 3, 0, 0), 20, 1), 33, 32, 1, 0, 11) in
  // 34. Reject non-zero bodyLength on Schema
  let c34 = ipc_err(put_arrow_msg(c33, 4, 1, 0, 8), 34, 40, 1, 0, 12) in
  // 35. Reject unaligned bodyLength (12) on RecordBatch
  let c35 = ipc_err(put_arrow_msg(c34, 4, 3, 0, 12), 35, 44, 1, 0, 13) in
  // 36. Reject truncated body (body=32, blen=48 < 64)
  let c36 = ipc_err(put_arrow_msg(c35, 4, 3, 0, 32), 36, 48, 1, 0, 6) in
  // 37. Reject trailing garbage after RecordBatch body (body=16, blen=56 > 48)
  let c37 = ipc_err(put_arrow_msg(c36, 4, 3, 0, 16), 37, 56, 1, 0, 7) in
  // 38. Valid custom_metadata_count=16 (exact cap)
  let c38 = ipc_ok(pu32(put_arrow_msg(c37, 4, 1, 0, 0), 12, 16), 38, 32, 1, 0, 1, 0) in
  // 39. Reject custom_metadata_count=17
  let c39 = ipc_err(pu32(put_arrow_msg(c38, 4, 1, 0, 0), 12, 17), 39, 32, 1, 0, 16) in
  // 40. Reject custom_metadata_count MSB overflow
  let c40 = ipc_err(w(put_arrow_msg(c39, 4, 1, 0, 0), 15, 128), 40, 32, 1, 0, 16) in
  // 41. Valid node_or_field_count=64 (exact cap)
  let c41 = ipc_ok(pu32(put_arrow_msg(c40, 4, 3, 0, 8), 24, 64), 41, 40, 1, 0, 3, 0) in
  // 42. Reject node_or_field_count=65
  let c42 = ipc_err(pu32(put_arrow_msg(c41, 4, 3, 0, 8), 24, 65), 42, 40, 1, 0, 17) in
  // 43. Reject non-zero reserved byte in meta[20..23]
  let c43 = ipc_err(w(put_arrow_msg(c42, 4, 1, 0, 0), 30, 1), 43, 32, 1, 0, 18) in
  // 44. Valid RecordBatch with max metadata_length=32 (extra zero-padded bytes, total=40+8=48)
  ipc_ok(put8(put8(put8(put_arrow_msg(c43, 4, 3, 0, 8), 4, 32, 0, 0, 0, 4, 0, 3, 0), 32, 0, 0, 0, 0, 0, 0, 0, 0), 40, 0, 0, 0, 0, 0, 0, 0, 0), 44, 48, 1, 0, 3, 0);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1095914071);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_bounds(run_header(run_framing(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
