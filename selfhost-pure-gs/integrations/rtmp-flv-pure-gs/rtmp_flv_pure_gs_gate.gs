// Standalone Pure-GS Zero-Libc RTMP Chunk Framing & FLV Container Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/rtmp-flv-pure-gs/rtmp_flv_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints parameter threading (fn __l_*, zero recursion, zero nested iterate,
// zero multi-use `let` bindings on `ints`, zero signed i32 bit-31 shifts)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Memory map (geo = 8192):
//   s[0..7]     : summary ABI
//     0: overall_ok (1 iff passed == total && total >= 40)
//     1: passed
//     2: total (44)
//     3: first_fail (0 if none)
//     4: rtmp_ok (checks 1..24)
//     5: flv_hdr_ok (checks 25..36)
//     6: flv_tag_ok (checks 37..44)
//     7: magic (0x52544D46 = 1381256518 "RTMF")
//   s[32..75]   : per-check pass flags (1..44)
//   s[128..143] : parser registers
//     128: ok (1/0), 129: err, 130: fmt, 131: csid
//     132: hdr_len, 133: msg_type, 134: msg_len, 135: ext_ts
//     136: flv_flags, 137: flv_tag_type, 138: flv_data_size, 139: flv_prev_tag_size
//   s[256..511] : packet byte buffer (one byte per slot)
//
// Error codes:
//   0  = OK
//   1  = ERR_RTMP_C0_VERSION (c0 != 0x03)
//   2  = ERR_RTMP_C1_LEN (c1_len != 1536)
//   3  = ERR_RTMP_C2_LEN (c2_len != 1536)
//   4  = ERR_RTMP_TRUNC_CSID (truncated 2B/3B extended csid)
//   5  = ERR_RTMP_BAD_EXT_CSID (non-canonical extended csid: 3B value < 320)
//   6  = ERR_RTMP_TRUNC_MHDR (truncated message header for fmt)
//   7  = ERR_RTMP_TRUNC_EXT_TS (timestamp==0xFFFFFF but missing 4B extended timestamp)
//   8  = ERR_RTMP_BAD_MSG_TYPE (not in 1,2,3,4,5,6,8,9,18,20)
//   9  = ERR_RTMP_BAD_CHUNK_SIZE (chunk_size < 1 || chunk_size > 16777215)
//   10 = ERR_RTMP_MSG_LEN_OVERFLOW (msg_len > max_msg_len)
//   11 = ERR_FLV_TRUNC_HDR (buf_len < 13)
//   12 = ERR_FLV_BAD_MAGIC (magic != "FLV\x01")
//   13 = ERR_FLV_BAD_FLAGS ((flags & 0xFA) != 0)
//   14 = ERR_FLV_BAD_DATA_OFFSET (DataOffset != 9)
//   15 = ERR_FLV_BAD_PREV_TAG0 (PreviousTagSize0 != 0)
//   16 = ERR_FLV_BAD_TAG_TYPE (tag_type not in 8,9,18)
//   17 = ERR_FLV_BAD_STREAM_ID (StreamID != 0)
//   18 = ERR_FLV_BAD_PREV_TAG_SIZE (PreviousTagSize != 11 + DataSize)
//   19 = ERR_FLV_TRUNC_TAG (buf_len < 15 || buf_len != 11 + DataSize + 4)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be24(s:ints, off:int) -> int =
  (r(s, off) * 65536) + (r(s, off + 1) * 256) + r(s, off + 2);

fn be32_eq(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (r(s, off) == b0 && r(s, off + 1) == b1 && r(s, off + 2) == b2 && r(s, off + 3) == b3) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  w(w(s, 128, 0), 129, code);

fn clear_res_step(s:ints, i:int) -> ints =
  w(s, 128 + i, 0);

fn clear_res(s:ints) -> ints =
  w(iterate(clear_res_step, 16, s), 128, 1);

fn rtmp_msg_type_allowed(mt:int) -> int =
  (mt == 1 || mt == 2 || mt == 3 || mt == 4 || mt == 5 || mt == 6 || mt == 8 || mt == 9 || mt == 18 || mt == 20) ? 1 : 0;

fn rtmp_mhdr_len(fmt:int) -> int =
  fmt == 0 ? 11 :
  fmt == 1 ? 7 :
  fmt == 2 ? 3 :
  0;

// ---------- RTMP handshake check (compact framing) ----------

fn check_rtmp_hs(s:ints, c0_ver:int, c1_len:int, c2_len:int) -> ints =
  c0_ver != 3 ? set_err(clear_res(s), 1) :
  c1_len != 1536 ? set_err(clear_res(s), 2) :
  c2_len != 1536 ? set_err(clear_res(s), 3) :
  clear_res(s);

// ---------- RTMP chunk header check ----------

fn __l_rtmp_chunk_mhdr(s:ints, off:int, buf_len:int, bhlen:int, fmt:int, csid:int, chunk_size:int, max_msg_len:int) -> ints =
  let mlen = rtmp_mhdr_len(fmt) in
  let base_hdr = bhlen + mlen in
  buf_len < base_hdr ? set_err(s, 6) :
  fmt == 3 ?
    w(w(w(w(s, 130, fmt), 131, csid), 132, base_hdr), 135, 0) :
  let ts = be24(s, off + bhlen) in
  let need_ext = ts == 16777215 ? 1 : 0 in
  let full_hdr = base_hdr + (need_ext * 4) in
  buf_len < full_hdr ? set_err(s, 7) :
  fmt == 2 ?
    w(w(w(w(s, 130, fmt), 131, csid), 132, full_hdr), 135, need_ext) :
  let msg_len = be24(s, off + bhlen + 3) in
  let msg_type = r(s, off + bhlen + 6) in
  rtmp_msg_type_allowed(msg_type) == 0 ? set_err(s, 8) :
  msg_len > max_msg_len ? set_err(s, 10) :
  w(w(w(w(w(w(s, 130, fmt), 131, csid), 132, full_hdr), 133, msg_type), 134, msg_len), 135, need_ext);

fn __l_rtmp_chunk_csid(s:ints, off:int, buf_len:int, b0:int, chunk_size:int, max_msg_len:int) -> ints =
  let fmt = (b0 / 64) & 3 in
  let raw_csid = b0 & 63 in
  raw_csid == 0 ?
    (buf_len < 2 ? set_err(s, 4) :
     __l_rtmp_chunk_mhdr(s, off, buf_len, 2, fmt, r(s, off + 1) + 64, chunk_size, max_msg_len)) :
  raw_csid == 1 ?
    (buf_len < 3 ? set_err(s, 4) :
     let csid3 = r(s, off + 1) + (r(s, off + 2) * 256) + 64 in
     csid3 < 320 ? set_err(s, 5) :
     __l_rtmp_chunk_mhdr(s, off, buf_len, 3, fmt, csid3, chunk_size, max_msg_len)) :
  __l_rtmp_chunk_mhdr(s, off, buf_len, 1, fmt, raw_csid, chunk_size, max_msg_len);

fn __l_rtmp_chunk_in(s:ints, off:int, buf_len:int, chunk_size:int, max_msg_len:int) -> ints =
  (chunk_size < 1 || chunk_size > 16777215) ? set_err(s, 9) :
  buf_len < 1 ? set_err(s, 4) :
  __l_rtmp_chunk_csid(s, off, buf_len, r(s, off), chunk_size, max_msg_len);

fn check_rtmp_chunk(s:ints, off:int, buf_len:int, chunk_size:int, max_msg_len:int) -> ints =
  __l_rtmp_chunk_in(clear_res(s), off, buf_len, chunk_size, max_msg_len);

// ---------- FLV header check (13B = 9B header + 4B PreviousTagSize0) ----------

fn __l_flv_hdr(s:ints, off:int, buf_len:int) -> ints =
  buf_len < 13 ? set_err(s, 11) :
  be32_eq(s, off, 70, 76, 86, 1) == 0 ? set_err(s, 12) :
  (r(s, off + 4) & 250) != 0 ? set_err(s, 13) :
  be32_eq(s, off + 5, 0, 0, 0, 9) == 0 ? set_err(s, 14) :
  be32_eq(s, off + 9, 0, 0, 0, 0) == 0 ? set_err(s, 15) :
  w(s, 136, r(s, off + 4));

fn check_flv_hdr(s:ints, off:int, buf_len:int) -> ints =
  __l_flv_hdr(clear_res(s), off, buf_len);

// ---------- FLV tag check (11B hdr + DataSize + 4B PreviousTagSize) ----------

fn __l_flv_tag_pts(s:ints, off:int, tag_type:int, dsize:int, pts_b0:int, pts_b1:int, pts_b2:int, pts_b3:int) -> ints =
  let exp_pts = 11 + dsize in
  (pts_b0 != 0 || ((pts_b1 * 65536) + (pts_b2 * 256) + pts_b3) != exp_pts) ?
    set_err(s, 18) :
    w(w(w(s, 137, tag_type), 138, dsize), 139, exp_pts);

fn __l_flv_tag_body(s:ints, off:int, buf_len:int, tag_type:int, dsize:int, sid:int) -> ints =
  (tag_type != 8 && tag_type != 9 && tag_type != 18) ? set_err(s, 16) :
  sid != 0 ? set_err(s, 17) :
  dsize > 16777200 ? set_err(s, 19) :
  buf_len != (11 + dsize + 4) ? set_err(s, 19) :
  __l_flv_tag_pts(s, off, tag_type, dsize,
    r(s, off + 11 + dsize), r(s, off + 12 + dsize), r(s, off + 13 + dsize), r(s, off + 14 + dsize));

fn __l_flv_tag_in(s:ints, off:int, buf_len:int) -> ints =
  buf_len < 15 ? set_err(s, 19) :
  __l_flv_tag_body(s, off, buf_len, r(s, off), be24(s, off + 1), be24(s, off + 8));

fn check_flv_tag(s:ints, off:int, buf_len:int) -> ints =
  __l_flv_tag_in(clear_res(s), off, buf_len);

// ---------- Packet builders (write into s[256..]) ----------

fn zero_step(s:ints, i:int) -> ints =
  w(s, 256 + i, 0);

fn zero_pkt(s:ints) -> ints =
  iterate(zero_step, 128, s);

fn wr_be24(s:ints, off:int, v:int) -> ints =
  w(w(w(s, off, (v / 65536) & 255), off + 1, (v / 256) & 255), off + 2, v & 255);

fn wr_flv_hdr(s:ints, flags:int, doff_b3:int, pts0_b3:int) -> ints =
  w(w(w(w(w(w(w(w(
    zero_pkt(s),
    256, 70), 257, 76), 258, 86), 259, 1),
    260, flags), 264, doff_b3), 268, pts0_b3), 269, 0);

fn wr_flv_tag(s:ints, ttype:int, dsize:int, sid:int, pts:int) -> ints =
  wr_be24(
    wr_be24(
      wr_be24(w(zero_pkt(s), 256, ttype), 257, dsize),
      264, sid
    ),
    268 + dsize, pts
  );

// ---------- Gate check helpers ----------

fn __l_rec(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int) -> ints =
  w(w(w(w(s, 32 + (idx - 1), ok), 1, passed + ok), 2, total + 1), 3,
    (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec(s, idx, ok, r(s, 1), r(s, 2), r(s, 3));

fn __l_ok(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0) ? 1 : 0);

fn __l_ok_hl(s:ints, idx:int, exp_hl:int, exp_csid:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0 && r(s, 132) == exp_hl && r(s, 131) == exp_csid) ? 1 : 0);

fn __l_ok_ext(s:ints, idx:int, exp_hl:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0 && r(s, 132) == exp_hl && r(s, 135) == 1) ? 1 : 0);

fn __l_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 128) == 0 && r(s, 129) == exp_err) ? 1 : 0);

// ---------- Group 1: RTMP handshake & chunks (1..24) ----------

fn run_rtmp_a(s:ints) -> ints =
  // 12: valid ext 2B csid=0 (b1=10 -> csid=74), fmt=0, 13B hdr
  __l_ok_hl(check_rtmp_chunk(w(w(w(zero_pkt(
    // 11: valid fmt=3, csid=6, 1B hdr
    __l_ok_hl(check_rtmp_chunk(w(zero_pkt(
      // 10: valid fmt=2, csid=5, 4B hdr
      __l_ok_hl(check_rtmp_chunk(w(zero_pkt(
        // 9: valid fmt=1, csid=4, msg_type=8, 8B hdr
        __l_ok_hl(check_rtmp_chunk(w(w(zero_pkt(
          // 8: valid fmt=0, csid=3, msg_type=20, 12B hdr
          __l_ok_hl(check_rtmp_chunk(w(w(zero_pkt(
            // 7: C2 short
            __l_err(check_rtmp_hs(
              // 6: C1 long
              __l_err(check_rtmp_hs(
                // 5: C1 short
                __l_err(check_rtmp_hs(
                  // 4: C0=6
                  __l_err(check_rtmp_hs(
                    // 3: C0=4
                    __l_err(check_rtmp_hs(
                      // 2: C0=2
                      __l_err(check_rtmp_hs(
                        // 1: valid C0+C1+C2
                        __l_ok(check_rtmp_hs(s, 3, 1536, 1536), 1)
                      , 2, 1536, 1536), 2, 1)
                    , 4, 1536, 1536), 3, 1)
                  , 6, 1536, 1536), 4, 1)
                , 3, 1535, 1536), 5, 2)
              , 3, 1537, 1536), 6, 2)
            , 3, 1536, 1535), 7, 3)
          ), 256, 3), 263, 20), 256, 12, 128, 65536), 8, 12, 3)
        ), 256, 68), 263, 8), 256, 8, 128, 65536), 9, 8, 4)
      ), 256, 133), 256, 4, 128, 65536), 10, 4, 5)
    ), 256, 198), 256, 1, 128, 65536), 11, 1, 6)
  ), 256, 0), 257, 10), 264, 20), 256, 13, 128, 65536), 12, 13, 74);

fn run_rtmp_b(s:ints) -> ints =
  // 24: msg_length overflow (> max_msg_len=65536)
  __l_err(check_rtmp_chunk(w(wr_be24(w(zero_pkt(
    // 23: chunk_size=16777216 (> max)
    __l_err(check_rtmp_chunk(zero_pkt(
      // 22: chunk_size=0 (< min)
      __l_err(check_rtmp_chunk(zero_pkt(
        // 21: disallowed msg_type=19
        __l_err(check_rtmp_chunk(w(w(zero_pkt(
          // 20: disallowed msg_type=7
          __l_err(check_rtmp_chunk(w(w(zero_pkt(
            // 19: ext ts missing 4B (15B < 16B)
            __l_err(check_rtmp_chunk(wr_be24(w(zero_pkt(
              // 18: valid fmt=0 ext ts (16B)
              __l_ok_ext(check_rtmp_chunk(w(wr_be24(w(zero_pkt(
                // 17: fmt=0 truncated mhdr (11B < 12B)
                __l_err(check_rtmp_chunk(w(zero_pkt(
                  // 16: non-canonical 3B csid=1 (b1=0, b2=0 -> 64 < 320)
                  __l_err(check_rtmp_chunk(w(zero_pkt(
                    // 15: truncated 3B csid=1 (2B)
                    __l_err(check_rtmp_chunk(w(zero_pkt(
                      // 14: truncated 2B csid=0 (1B)
                      __l_err(check_rtmp_chunk(w(zero_pkt(
                        // 13: valid ext 3B csid=1 (b1=0, b2=1 -> csid=320), fmt=0, 14B hdr
                        __l_ok_hl(check_rtmp_chunk(w(w(w(zero_pkt(s), 256, 1), 258, 1), 265, 9), 256, 14, 128, 65536), 13, 14, 320)
                      ), 256, 0), 256, 1, 128, 65536), 14, 4)
                    ), 256, 1), 256, 2, 128, 65536), 15, 4)
                  ), 256, 1), 256, 14, 128, 65536), 16, 5)
                ), 256, 3), 256, 11, 128, 65536), 17, 6)
              ), 256, 3), 257, 16777215), 263, 20), 256, 16, 128, 65536), 18, 16)
            ), 256, 3), 257, 16777215), 256, 15, 128, 65536), 19, 7)
          ), 256, 3), 263, 7), 256, 12, 128, 65536), 20, 8)
        ), 256, 3), 263, 19), 256, 12, 128, 65536), 21, 8)
      ), 256, 12, 0, 65536), 22, 9)
    ), 256, 12, 16777216, 65536), 23, 9)
  ), 256, 3), 260, 70000), 263, 20), 256, 12, 128, 65536), 24, 10);

fn __l_mark_rtmp(s:ints) -> ints =
  w(s, 4, r(s, 1) == 24 ? 1 : 0);

// ---------- Group 2: FLV container header (25..36) ----------

fn run_flv_hdr(s:ints) -> ints =
  // 36: non-zero PrevTagSize0
  __l_err(check_flv_hdr(wr_flv_hdr(
    // 35: bad DataOffset=10
    __l_err(check_flv_hdr(wr_flv_hdr(
      // 34: reserved flag 0x85
      __l_err(check_flv_hdr(wr_flv_hdr(
        // 33: reserved flag 0x08
        __l_err(check_flv_hdr(wr_flv_hdr(
          // 32: reserved flag 0x02
          __l_err(check_flv_hdr(wr_flv_hdr(
            // 31: bad magic MP4\x01
            __l_err(check_flv_hdr(w(wr_flv_hdr(
              // 30: bad magic FLV\x02
              __l_err(check_flv_hdr(w(wr_flv_hdr(
                // 29: truncated FLV hdr (12B)
                __l_err(check_flv_hdr(wr_flv_hdr(
                  // 28: valid flags=0x00
                  __l_ok(check_flv_hdr(wr_flv_hdr(
                    // 27: valid flags=0x01
                    __l_ok(check_flv_hdr(wr_flv_hdr(
                      // 26: valid flags=0x04
                      __l_ok(check_flv_hdr(wr_flv_hdr(
                        // 25: valid flags=0x05 (audio+video)
                        __l_ok(check_flv_hdr(wr_flv_hdr(s, 5, 9, 0), 256, 13), 25)
                      , 4, 9, 0), 256, 13), 26)
                    , 1, 9, 0), 256, 13), 27)
                  , 0, 9, 0), 256, 13), 28)
                , 5, 9, 0), 256, 12), 29, 11)
              , 5, 9, 0), 259, 2), 256, 13), 30, 12)
            , 5, 9, 0), 256, 77), 256, 13), 31, 12)
          , 2, 9, 0), 256, 13), 32, 13)
        , 8, 9, 0), 256, 13), 33, 13)
      , 133, 9, 0), 256, 13), 34, 13)
    , 5, 10, 0), 256, 13), 35, 14)
  , 5, 9, 1), 256, 13), 36, 15);

fn __l_mark_flv_hdr(s:ints) -> ints =
  w(s, 5, r(s, 1) == 36 ? 1 : 0);

// ---------- Group 3: FLV tag framing (37..44) ----------

fn run_flv_tag(s:ints) -> ints =
  // 44: DataSize overflow (16777215 > 16777200)
  __l_err(check_flv_tag(wr_flv_tag(
    // 43: truncated FLV tag buffer (14B < 15B)
    __l_err(check_flv_tag(wr_flv_tag(
      // 42: mismatched PreviousTagSize (14 != 15)
      __l_err(check_flv_tag(wr_flv_tag(
        // 41: non-zero StreamID=1
        __l_err(check_flv_tag(wr_flv_tag(
          // 40: invalid tag_type=10
          __l_err(check_flv_tag(wr_flv_tag(
            // 39: valid script tag (type=18, dsize=1, pts=12, total=16B)
            __l_ok(check_flv_tag(wr_flv_tag(
              // 38: valid audio tag (type=8, dsize=2, pts=13, total=17B)
              __l_ok(check_flv_tag(wr_flv_tag(
                // 37: valid video tag (type=9, dsize=4, pts=15, total=19B)
                __l_ok(check_flv_tag(wr_flv_tag(s, 9, 4, 0, 15), 256, 19), 37)
              , 8, 2, 0, 13), 256, 17), 38)
            , 18, 1, 0, 12), 256, 16), 39)
          , 10, 4, 0, 15), 256, 19), 40, 16)
        , 9, 4, 1, 15), 256, 19), 41, 17)
      , 9, 4, 0, 14), 256, 19), 42, 18)
    , 9, 4, 0, 15), 256, 14), 43, 19)
  , 9, 16777215, 0, 0), 256, 19), 44, 19);

fn __l_finalize(s:ints, passed:int, total:int) -> ints =
  w(w(w(s, 6, passed == 44 ? 1 : 0), 0, (passed == total && total >= 40) ? 1 : 0), 7, 1381256518);

fn finalize(s:ints) -> ints =
  __l_finalize(s, r(s, 1), r(s, 2));

fn init_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0);

fn main(s:ints) -> ints =
  finalize(
    run_flv_tag(
      __l_mark_flv_hdr(
        run_flv_hdr(
          __l_mark_rtmp(
            run_rtmp_b(
              run_rtmp_a(
                init_summary(s)
              )
            )
          )
        )
      )
    )
  );
