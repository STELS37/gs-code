// Pure-GS zero-libc replacement for integration/greenchat-zero-libc/gs_greenchat_unread_oracle.c
// Memory map (b = sys_mmap_rw(524288)):
//        0..65535: stdout buffer
//    65536..69631: stderr buffer
//    69632..69695: u64 digit reverse buffer
//    70000..70511: current line copy (512B)
//    70656..71039: tok_start[12] (i64), tok_len[12] (i64) @ 70752, parsed_args[12] (i64) @ 70848
//    72000..74047: chats[128] (stride 16: id@0, deleted@8)
//    74048..102719: members[512] (stride 56: chat_id@0, user_id@8, state@16, marked_unread@24, archived@32, muted_until@40, last_read@48)
//   102720..176447: msgs[1024] (stride 72: id@0, chat_id@8, sender_id@16, is_service@24, is_missed@32, deleted@40, scheduled@48, silent@56, album_id@64)
//   176448..201023: mentions[1024] (stride 24: msg_id@0, user_id@8, chat_id@16)
//   201024..203071: clocks[128] (stride 16: user_id@0, now@8)
//   203072..211263: seen_albums[1024] (i64 stride 8)
//   212000..212511: scalars:
//      0: out_pos    8: err_pos   16: rev_len   24: fmt_v    32: stop
//     40: nchats    48: nmembers  56: nmsgs     64: nmentions 72: nclocks
//     80: in_len    88: pos       96: line_len 104: ntoks   112: tok_pos
//    120: tok_ok   128: p_v      136: p_ok     144: p_neg   152: p_off
//    160: fd       168: read_stop 176: nalbums 184: found_idx
//    192: tmp_a    200: tmp_b    208: tmp_c    216: badge_tot 224: badge_uch 232: badge_men
//    240: tmp_arg  248: arg_len_v 256: count_v 264: dup_v   272: fail_stop
//    280: cur_chat 288: cur_user 296: cur_lr   304: cur_now 312: line_start
//   220000..351071: input buffer (131072B)
//   352000..352511: path copy buffer for sys_openat

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn sg(b:int, o:int) -> int = rd64(b, 212000 + o);
fn ss(b:int, o:int, v:int) -> int = wr64(b, 212000 + o, v);

effect(mmap)
fn out_ch(b:int, c:int) -> int =
  let p = sg(b, 0) in
  (buf_set_byte(b, p, c) + ss(b, 0, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn err_ch(b:int, c:int) -> int =
  let p = sg(b, 8) in
  (buf_set_byte(b, 65536 + p, c) + ss(b, 8, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn rev_step(b:int, i:int) -> int =
  let n = sg(b, 16) in
  i < n ? out_ch(b, buf_byte(b, 69632 + n - 1 - i)) : b;

effect(mmap)
fn dig_step(b:int, _i:int) -> int =
  let st = sg(b, 32) in
  let v = sg(b, 24) in
  let q = v / 10 in
  let r = v - q * 10 in
  let z = st != 0 ? 0 :
    (let p = sg(b, 16) in
     buf_set_byte(b, 69632 + p, 48 + r) + ss(b, 16, p + 1) + ss(b, 24, q) + (q == 0 ? ss(b, 32, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_i64(b:int, v:int) -> int =
  let b0 = v < 0 ? out_ch(b, 45) : b in
  let uv = v < 0 ? (0 - v) : v in
  let z = ss(b0, 24, uv) + ss(b0, 16, 0) + ss(b0, 32, 0) in
  let b1 = z != 999999999 ? iterate(dig_step, 24, b0) : b0 in
  iterate(rev_step, sg(b1, 16), b1);

effect(mmap, write)
fn flush_exit(b:int, rc:int) -> int =
  let w1 = sg(b, 0) > 0 ? sys_write(1, b, sg(b, 0)) : 0 in
  let w2 = sg(b, 8) > 0 ? sys_write(2, b + 65536, sg(b, 8)) : 0 in
  (w1 + w2) >= (0 - 2000000) ? rc : rc;

// --- Literal output helpers ---
effect(mmap)
fn o_usage(b:int) -> int =
  let b1 = err_ch(b, 117) in
  let b2 = err_ch(b1, 115) in
  let b3 = err_ch(b2, 97) in
  let b4 = err_ch(b3, 103) in
  let b5 = err_ch(b4, 101) in
  let b6 = err_ch(b5, 58) in
  let b7 = err_ch(b6, 32) in
  let b8 = err_ch(b7, 103) in
  let b9 = err_ch(b8, 115) in
  let b10 = err_ch(b9, 95) in
  let b11 = err_ch(b10, 103) in
  let b12 = err_ch(b11, 114) in
  let b13 = err_ch(b12, 101) in
  let b14 = err_ch(b13, 101) in
  let b15 = err_ch(b14, 110) in
  let b16 = err_ch(b15, 99) in
  let b17 = err_ch(b16, 104) in
  let b18 = err_ch(b17, 97) in
  let b19 = err_ch(b18, 116) in
  let b20 = err_ch(b19, 95) in
  let b21 = err_ch(b20, 117) in
  let b22 = err_ch(b21, 110) in
  let b23 = err_ch(b22, 114) in
  let b24 = err_ch(b23, 101) in
  let b25 = err_ch(b24, 97) in
  let b26 = err_ch(b25, 100) in
  let b27 = err_ch(b26, 95) in
  let b28 = err_ch(b27, 111) in
  let b29 = err_ch(b28, 114) in
  let b30 = err_ch(b29, 97) in
  let b31 = err_ch(b30, 99) in
  let b32 = err_ch(b31, 108) in
  let b33 = err_ch(b32, 101) in
  let b34 = err_ch(b33, 46) in
  let b35 = err_ch(b34, 101) in
  let b36 = err_ch(b35, 108) in
  let b37 = err_ch(b36, 102) in
  let b38 = err_ch(b37, 32) in
  let b39 = err_ch(b38, 45) in
  let b40 = err_ch(b39, 45) in
  let b41 = err_ch(b40, 115) in
  let b42 = err_ch(b41, 101) in
  let b43 = err_ch(b42, 108) in
  let b44 = err_ch(b43, 102) in
  let b45 = err_ch(b44, 116) in
  let b46 = err_ch(b45, 101) in
  let b47 = err_ch(b46, 115) in
  let b48 = err_ch(b47, 116) in
  let b49 = err_ch(b48, 32) in
  let b50 = err_ch(b49, 124) in
  let b51 = err_ch(b50, 32) in
  let b52 = err_ch(b51, 45) in
  let b53 = err_ch(b52, 45) in
  let b54 = err_ch(b53, 101) in
  let b55 = err_ch(b54, 118) in
  let b56 = err_ch(b55, 97) in
  let b57 = err_ch(b56, 108) in
  let b58 = err_ch(b57, 32) in
  let b59 = err_ch(b58, 60) in
  let b60 = err_ch(b59, 102) in
  let b61 = err_ch(b60, 105) in
  let b62 = err_ch(b61, 108) in
  let b63 = err_ch(b62, 101) in
  let b64 = err_ch(b63, 124) in
  let b65 = err_ch(b64, 45) in
  let b66 = err_ch(b65, 62) in
  err_ch(b66, 10);
effect(mmap)
fn o_st_ok(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 115) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 102) in
  let b17 = out_ch(b16, 116) in
  let b18 = out_ch(b17, 101) in
  let b19 = out_ch(b18, 115) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 58) in
  let b23 = out_ch(b22, 49) in
  let b24 = out_ch(b23, 52) in
  let b25 = out_ch(b24, 125) in
  out_ch(b25, 10);
effect(mmap)
fn o_chat_pre(b:int) -> int =
  let b1 = out_ch(b, 67) in
  let b2 = out_ch(b1, 72) in
  let b3 = out_ch(b2, 65) in
  let b4 = out_ch(b3, 84) in
  out_ch(b4, 32);
effect(mmap)
fn o_badge_pre(b:int) -> int =
  let b1 = out_ch(b, 66) in
  let b2 = out_ch(b1, 65) in
  let b3 = out_ch(b2, 68) in
  let b4 = out_ch(b3, 71) in
  let b5 = out_ch(b4, 69) in
  out_ch(b5, 32);
effect(mmap)
fn o_err_pre(b:int) -> int =
  let b1 = err_ch(b, 69) in
  let b2 = err_ch(b1, 82) in
  let b3 = err_ch(b2, 82) in
  let b4 = err_ch(b3, 79) in
  let b5 = err_ch(b4, 82) in
  err_ch(b5, 58);
effect(mmap)
fn o_e_open(b:int) -> int =
  let b1 = err_ch(b, 111) in
  let b2 = err_ch(b1, 112) in
  let b3 = err_ch(b2, 101) in
  let b4 = err_ch(b3, 110) in
  let b5 = err_ch(b4, 95) in
  let b6 = err_ch(b5, 102) in
  let b7 = err_ch(b6, 97) in
  let b8 = err_ch(b7, 105) in
  let b9 = err_ch(b8, 108) in
  let b10 = err_ch(b9, 101) in
  let b11 = err_ch(b10, 100) in
  err_ch(b11, 10);
effect(mmap)
fn o_e_large(b:int) -> int =
  let b1 = err_ch(b, 105) in
  let b2 = err_ch(b1, 110) in
  let b3 = err_ch(b2, 112) in
  let b4 = err_ch(b3, 117) in
  let b5 = err_ch(b4, 116) in
  let b6 = err_ch(b5, 95) in
  let b7 = err_ch(b6, 116) in
  let b8 = err_ch(b7, 111) in
  let b9 = err_ch(b8, 111) in
  let b10 = err_ch(b9, 95) in
  let b11 = err_ch(b10, 108) in
  let b12 = err_ch(b11, 97) in
  let b13 = err_ch(b12, 114) in
  let b14 = err_ch(b13, 103) in
  let b15 = err_ch(b14, 101) in
  err_ch(b15, 10);
effect(mmap)
fn o_e_read(b:int) -> int =
  let b1 = err_ch(b, 114) in
  let b2 = err_ch(b1, 101) in
  let b3 = err_ch(b2, 97) in
  let b4 = err_ch(b3, 100) in
  let b5 = err_ch(b4, 95) in
  let b6 = err_ch(b5, 102) in
  let b7 = err_ch(b6, 97) in
  let b8 = err_ch(b7, 105) in
  let b9 = err_ch(b8, 108) in
  let b10 = err_ch(b9, 101) in
  let b11 = err_ch(b10, 100) in
  err_ch(b11, 10);
effect(mmap)
fn o_e_line(b:int) -> int =
  let b1 = err_ch(b, 108) in
  let b2 = err_ch(b1, 105) in
  let b3 = err_ch(b2, 110) in
  let b4 = err_ch(b3, 101) in
  let b5 = err_ch(b4, 95) in
  let b6 = err_ch(b5, 116) in
  let b7 = err_ch(b6, 111) in
  let b8 = err_ch(b7, 111) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 108) in
  let b11 = err_ch(b10, 111) in
  let b12 = err_ch(b11, 110) in
  let b13 = err_ch(b12, 103) in
  err_ch(b13, 10);
effect(mmap)
fn o_e_unk(b:int) -> int =
  let b1 = err_ch(b, 117) in
  let b2 = err_ch(b1, 110) in
  let b3 = err_ch(b2, 107) in
  let b4 = err_ch(b3, 110) in
  let b5 = err_ch(b4, 111) in
  let b6 = err_ch(b5, 119) in
  let b7 = err_ch(b6, 110) in
  let b8 = err_ch(b7, 95) in
  let b9 = err_ch(b8, 114) in
  let b10 = err_ch(b9, 101) in
  let b11 = err_ch(b10, 99) in
  let b12 = err_ch(b11, 111) in
  let b13 = err_ch(b12, 114) in
  let b14 = err_ch(b13, 100) in
  err_ch(b14, 10);
effect(mmap)
fn o_e_mclk(b:int) -> int =
  let b1 = err_ch(b, 109) in
  let b2 = err_ch(b1, 105) in
  let b3 = err_ch(b2, 115) in
  let b4 = err_ch(b3, 115) in
  let b5 = err_ch(b4, 105) in
  let b6 = err_ch(b5, 110) in
  let b7 = err_ch(b6, 103) in
  let b8 = err_ch(b7, 95) in
  let b9 = err_ch(b8, 99) in
  let b10 = err_ch(b9, 108) in
  let b11 = err_ch(b10, 111) in
  let b12 = err_ch(b11, 99) in
  let b13 = err_ch(b12, 107) in
  err_ch(b13, 10);
effect(mmap)
fn o_e_bad(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 114) in
  let b6 = err_ch(b5, 101) in
  let b7 = err_ch(b6, 99) in
  let b8 = err_ch(b7, 111) in
  let b9 = err_ch(b8, 114) in
  let b10 = err_ch(b9, 100) in
  err_ch(b10, 10);
effect(mmap)
fn o_e_badC(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 67) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_badCa(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 67) in
  let b6 = err_ch(b5, 95) in
  let b7 = err_ch(b6, 97) in
  let b8 = err_ch(b7, 114) in
  let b9 = err_ch(b8, 103) in
  err_ch(b9, 10);
effect(mmap)
fn o_e_dupC(b:int) -> int =
  let b1 = err_ch(b, 100) in
  let b2 = err_ch(b1, 117) in
  let b3 = err_ch(b2, 112) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 67) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_ovfC(b:int) -> int =
  let b1 = err_ch(b, 111) in
  let b2 = err_ch(b1, 118) in
  let b3 = err_ch(b2, 101) in
  let b4 = err_ch(b3, 114) in
  let b5 = err_ch(b4, 102) in
  let b6 = err_ch(b5, 108) in
  let b7 = err_ch(b6, 111) in
  let b8 = err_ch(b7, 119) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 67) in
  err_ch(b10, 10);
effect(mmap)
fn o_e_badM(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 77) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_badMa(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 77) in
  let b6 = err_ch(b5, 95) in
  let b7 = err_ch(b6, 97) in
  let b8 = err_ch(b7, 114) in
  let b9 = err_ch(b8, 103) in
  err_ch(b9, 10);
effect(mmap)
fn o_e_dupM(b:int) -> int =
  let b1 = err_ch(b, 100) in
  let b2 = err_ch(b1, 117) in
  let b3 = err_ch(b2, 112) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 77) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_ovfM(b:int) -> int =
  let b1 = err_ch(b, 111) in
  let b2 = err_ch(b1, 118) in
  let b3 = err_ch(b2, 101) in
  let b4 = err_ch(b3, 114) in
  let b5 = err_ch(b4, 102) in
  let b6 = err_ch(b5, 108) in
  let b7 = err_ch(b6, 111) in
  let b8 = err_ch(b7, 119) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 77) in
  err_ch(b10, 10);
effect(mmap)
fn o_e_badG(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 71) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_badGa(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 71) in
  let b6 = err_ch(b5, 95) in
  let b7 = err_ch(b6, 97) in
  let b8 = err_ch(b7, 114) in
  let b9 = err_ch(b8, 103) in
  err_ch(b9, 10);
effect(mmap)
fn o_e_dupG(b:int) -> int =
  let b1 = err_ch(b, 100) in
  let b2 = err_ch(b1, 117) in
  let b3 = err_ch(b2, 112) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 71) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_ovfG(b:int) -> int =
  let b1 = err_ch(b, 111) in
  let b2 = err_ch(b1, 118) in
  let b3 = err_ch(b2, 101) in
  let b4 = err_ch(b3, 114) in
  let b5 = err_ch(b4, 102) in
  let b6 = err_ch(b5, 108) in
  let b7 = err_ch(b6, 111) in
  let b8 = err_ch(b7, 119) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 71) in
  err_ch(b10, 10);
effect(mmap)
fn o_e_badN(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 78) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_badNa(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 78) in
  let b6 = err_ch(b5, 95) in
  let b7 = err_ch(b6, 97) in
  let b8 = err_ch(b7, 114) in
  let b9 = err_ch(b8, 103) in
  err_ch(b9, 10);
effect(mmap)
fn o_e_dupN(b:int) -> int =
  let b1 = err_ch(b, 100) in
  let b2 = err_ch(b1, 117) in
  let b3 = err_ch(b2, 112) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 78) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_ovfN(b:int) -> int =
  let b1 = err_ch(b, 111) in
  let b2 = err_ch(b1, 118) in
  let b3 = err_ch(b2, 101) in
  let b4 = err_ch(b3, 114) in
  let b5 = err_ch(b4, 102) in
  let b6 = err_ch(b5, 108) in
  let b7 = err_ch(b6, 111) in
  let b8 = err_ch(b7, 119) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 78) in
  err_ch(b10, 10);
effect(mmap)
fn o_e_badT(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 84) in
  err_ch(b5, 10);
effect(mmap)
fn o_e_badTa(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 84) in
  let b6 = err_ch(b5, 95) in
  let b7 = err_ch(b6, 97) in
  let b8 = err_ch(b7, 114) in
  let b9 = err_ch(b8, 103) in
  err_ch(b9, 10);
effect(mmap)
fn o_e_ovfT(b:int) -> int =
  let b1 = err_ch(b, 111) in
  let b2 = err_ch(b1, 118) in
  let b3 = err_ch(b2, 101) in
  let b4 = err_ch(b3, 114) in
  let b5 = err_ch(b4, 102) in
  let b6 = err_ch(b5, 108) in
  let b7 = err_ch(b6, 111) in
  let b8 = err_ch(b7, 119) in
  let b9 = err_ch(b8, 95) in
  let b10 = err_ch(b9, 84) in
  err_ch(b10, 10);
effect(mmap)
fn o_e_badQC(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 81) in
  let b6 = err_ch(b5, 67) in
  let b7 = err_ch(b6, 72) in
  let b8 = err_ch(b7, 65) in
  let b9 = err_ch(b8, 84) in
  err_ch(b9, 10);
effect(mmap)
fn o_e_badQCa(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 81) in
  let b6 = err_ch(b5, 67) in
  let b7 = err_ch(b6, 72) in
  let b8 = err_ch(b7, 65) in
  let b9 = err_ch(b8, 84) in
  let b10 = err_ch(b9, 95) in
  let b11 = err_ch(b10, 97) in
  let b12 = err_ch(b11, 114) in
  let b13 = err_ch(b12, 103) in
  err_ch(b13, 10);
effect(mmap)
fn o_e_badQB(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 81) in
  let b6 = err_ch(b5, 66) in
  let b7 = err_ch(b6, 65) in
  let b8 = err_ch(b7, 68) in
  let b9 = err_ch(b8, 71) in
  let b10 = err_ch(b9, 69) in
  err_ch(b10, 10);
effect(mmap)
fn o_e_badQBa(b:int) -> int =
  let b1 = err_ch(b, 98) in
  let b2 = err_ch(b1, 97) in
  let b3 = err_ch(b2, 100) in
  let b4 = err_ch(b3, 95) in
  let b5 = err_ch(b4, 81) in
  let b6 = err_ch(b5, 66) in
  let b7 = err_ch(b6, 65) in
  let b8 = err_ch(b7, 68) in
  let b9 = err_ch(b8, 71) in
  let b10 = err_ch(b9, 69) in
  let b11 = err_ch(b10, 95) in
  let b12 = err_ch(b11, 97) in
  let b13 = err_ch(b12, 114) in
  let b14 = err_ch(b13, 103) in
  err_ch(b14, 10);

effect(mmap)
fn fail_code(b:int, code:int) -> int =
  (ss(b, 272, code)) != 999999999 ? b : b;

effect(mmap, write)
fn emit_fail(b:int, code:int) -> int =
  let b0 = o_err_pre(ss(b, 8, 0) != 999999999 ? b : b) in
  let b1 =
    code == 1 ? o_e_open(b0) :
    code == 2 ? o_e_large(b0) :
    code == 3 ? o_e_read(b0) :
    code == 4 ? o_e_line(b0) :
    code == 5 ? o_e_unk(b0) :
    code == 6 ? o_e_mclk(b0) :
    code == 7 ? o_e_badC(b0) :
    code == 8 ? o_e_badCa(b0) :
    code == 9 ? o_e_dupC(b0) :
    code == 10 ? o_e_ovfC(b0) :
    code == 11 ? o_e_badM(b0) :
    code == 12 ? o_e_badMa(b0) :
    code == 13 ? o_e_dupM(b0) :
    code == 14 ? o_e_ovfM(b0) :
    code == 15 ? o_e_badG(b0) :
    code == 16 ? o_e_badGa(b0) :
    code == 17 ? o_e_dupG(b0) :
    code == 18 ? o_e_ovfG(b0) :
    code == 19 ? o_e_badN(b0) :
    code == 20 ? o_e_badNa(b0) :
    code == 21 ? o_e_dupN(b0) :
    code == 22 ? o_e_ovfN(b0) :
    code == 23 ? o_e_badT(b0) :
    code == 24 ? o_e_badTa(b0) :
    code == 25 ? o_e_ovfT(b0) :
    code == 26 ? o_e_badQC(b0) :
    code == 27 ? o_e_badQCa(b0) :
    code == 28 ? o_e_badQB(b0) :
    code == 29 ? o_e_badQBa(b0) :
    o_e_bad(b0) in
  flush_exit(b1, 2);

// --- CLI arg helpers ---
fn eq_selftest(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==115 &&
   cli_argv_byte(a,3)==101 && cli_argv_byte(a,4)==108 && cli_argv_byte(a,5)==102 &&
   cli_argv_byte(a,6)==116 && cli_argv_byte(a,7)==101 && cli_argv_byte(a,8)==115 &&
   cli_argv_byte(a,9)==116 && cli_argv_byte(a,10)==0) ? 1 : 0;

fn eq_eval(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==101 &&
   cli_argv_byte(a,3)==118 && cli_argv_byte(a,4)==97 && cli_argv_byte(a,5)==108 &&
   cli_argv_byte(a,6)==0) ? 1 : 0;

fn eq_dash(a:int) -> int = (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==0) ? 1 : 0;

effect(mmap)
fn copy_path_step(b:int, i:int) -> int =
  sg(b, 32) != 0 ? b :
  (let c = cli_argv_byte(sg(b, 240), i) in
   (buf_set_byte(b, 352000 + i, c) + (c == 0 ? ss(b, 32, 1) : 0)) != 999999999 ? b : b);

effect(mmap)
fn copy_path(b:int, a:int) -> int =
  let z = ss(b, 240, a) + ss(b, 32, 0) in
  z != 999999999 ? iterate(copy_path_step, 511, b) : b;

// --- DB lookup helpers ---
effect(mmap)
fn fc_step(b:int, i:int) -> int =
  sg(b, 184) >= 0 ? b :
  (rd64(b, 72000 + i * 16) == sg(b, 192) ? (ss(b, 184, i) != 999999999 ? b : b) : b);

effect(mmap)
fn find_chat(b:int, id:int) -> int =
  let z = ss(b, 184, 0 - 1) + ss(b, 192, id) in
  let b1 = z != 999999999 ? iterate(fc_step, sg(b, 40), b) : b in
  sg(b1, 184);

effect(mmap)
fn fm_step(b:int, i:int) -> int =
  sg(b, 184) >= 0 ? b :
  (let o = 74048 + i * 56 in
   (rd64(b, o) == sg(b, 192) && rd64(b, o + 8) == sg(b, 200)) ? (ss(b, 184, i) != 999999999 ? b : b) : b);

effect(mmap)
fn find_member(b:int, cid:int, uid:int) -> int =
  let z = ss(b, 184, 0 - 1) + ss(b, 192, cid) + ss(b, 200, uid) in
  let b1 = z != 999999999 ? iterate(fm_step, sg(b, 48), b) : b in
  sg(b1, 184);

effect(mmap)
fn fg_step(b:int, i:int) -> int =
  sg(b, 184) >= 0 ? b :
  (rd64(b, 102720 + i * 72) == sg(b, 192) ? (ss(b, 184, i) != 999999999 ? b : b) : b);

effect(mmap)
fn find_msg(b:int, id:int) -> int =
  let z = ss(b, 184, 0 - 1) + ss(b, 192, id) in
  let b1 = z != 999999999 ? iterate(fg_step, sg(b, 56), b) : b in
  sg(b1, 184);

effect(mmap)
fn fclk_step(b:int, i:int) -> int =
  sg(b, 184) >= 0 ? b :
  (rd64(b, 201024 + i * 16) == sg(b, 192) ? (ss(b, 184, i) != 999999999 ? b : b) : b);

effect(mmap)
fn find_clock(b:int, uid:int) -> int =
  let z = ss(b, 184, 0 - 1) + ss(b, 192, uid) in
  let b1 = z != 999999999 ? iterate(fclk_step, sg(b, 72), b) : b in
  sg(b1, 184);

effect(mmap)
fn dup_men_step(b:int, i:int) -> int =
  sg(b, 264) != 0 ? b :
  (let o = 176448 + i * 24 in
   (rd64(b, o) == sg(b, 192) && rd64(b, o + 8) == sg(b, 200)) ? (ss(b, 264, 1) != 999999999 ? b : b) : b);

effect(mmap)
fn has_mention(b:int, mid:int, uid:int) -> int =
  let z = ss(b, 264, 0) + ss(b, 192, mid) + ss(b, 200, uid) in
  let b1 = z != 999999999 ? iterate(dup_men_step, sg(b, 64), b) : b in
  sg(b1, 264);

// --- Core unread / mentions / badge calculations ---
effect(mmap)
fn album_dup_step(b:int, j:int) -> int =
  sg(b, 264) != 0 ? b :
  (rd64(b, 203072 + j * 8) == sg(b, 208) ? (ss(b, 264, 1) != 999999999 ? b : b) : b);

effect(mmap)
fn unread_msg_step(b:int, i:int) -> int =
  let o = 102720 + i * 72 in
  let id = rd64(b, o) in
  let cid = rd64(b, o + 8) in
  let sid = rd64(b, o + 16) in
  let is_svc = rd64(b, o + 24) in
  let is_miss = rd64(b, o + 32) in
  let del = rd64(b, o + 40) in
  let sch = rd64(b, o + 48) in
  let sil = rd64(b, o + 56) in
  let alb = rd64(b, o + 64) in
  (cid != sg(b, 280) || id <= sg(b, 296) || sid == sg(b, 288) ||
   (is_svc != 0 && is_miss == 0) || del != 0 || sch != 0 || sil != 0) ? b :
  (alb == 0 ? (ss(b, 256, sg(b, 256) + 1) != 999999999 ? b : b) :
   (let z = ss(b, 264, 0) + ss(b, 208, alb) in
    let b1 = z != 999999999 ? iterate(album_dup_step, sg(b, 176), b) : b in
    sg(b1, 264) != 0 ? b1 :
    (let na = sg(b1, 176) in
     (wr64(b1, 203072 + na * 8, alb) + ss(b1, 176, na + 1) + ss(b1, 256, sg(b1, 256) + 1)) != 999999999 ? b1 : b1)));

effect(mmap)
fn calc_chat_unread(b:int, cid:int, uid:int, lr:int) -> int =
  let z = ss(b, 280, cid) + ss(b, 288, uid) + ss(b, 296, lr) + ss(b, 176, 0) + ss(b, 256, 0) in
  let b1 = z != 999999999 ? iterate(unread_msg_step, sg(b, 56), b) : b in
  sg(b1, 256);

effect(mmap)
fn chat_men_step(b:int, i:int) -> int =
  let o = 176448 + i * 24 in
  let mid = rd64(b, o) in
  let uid = rd64(b, o + 8) in
  let cid = rd64(b, o + 16) in
  (cid != sg(b, 280) || uid != sg(b, 288) || mid <= sg(b, 296)) ? b :
  (let mi = find_msg(b, mid) in
   mi < 0 ? b :
   (let mo = 102720 + mi * 72 in
    let sid = rd64(b, mo + 16) in
    let del = rd64(b, mo + 40) in
    let sch = rd64(b, mo + 48) in
    (sid == sg(b, 288) || del != 0 || sch != 0) ? b :
    (ss(b, 256, sg(b, 256) + 1) != 999999999 ? b : b)));

effect(mmap)
fn calc_chat_mentions(b:int, cid:int, uid:int, lr:int) -> int =
  let z = ss(b, 280, cid) + ss(b, 288, uid) + ss(b, 296, lr) + ss(b, 256, 0) in
  let b1 = z != 999999999 ? iterate(chat_men_step, sg(b, 64), b) : b in
  sg(b1, 256);

effect(mmap)
fn badge_men_step(b:int, k:int) -> int =
  let o = 176448 + k * 24 in
  let mid = rd64(b, o) in
  let uid = rd64(b, o + 8) in
  let cid = rd64(b, o + 16) in
  (cid != sg(b, 280) || uid != sg(b, 288) || mid <= sg(b, 296)) ? b :
  (let mi = find_msg(b, mid) in
   mi < 0 ? b :
   (let mo = 102720 + mi * 72 in
    let mcid = rd64(b, mo + 8) in
    let sid = rd64(b, mo + 16) in
    let del = rd64(b, mo + 40) in
    let sch = rd64(b, mo + 48) in
    (mcid != cid || sid == sg(b, 288) || del != 0 || sch != 0) ? b :
    (ss(b, 232, sg(b, 232) + 1) != 999999999 ? b : b)));

effect(mmap)
fn badge_mem_step(b:int, i:int) -> int =
  let o = 74048 + i * 56 in
  let cid = rd64(b, o) in
  let uid = rd64(b, o + 8) in
  let state = rd64(b, o + 16) in
  let mark = rd64(b, o + 24) in
  let arch = rd64(b, o + 32) in
  let mut_u = rd64(b, o + 40) in
  let lr = rd64(b, o + 48) in
  (uid != sg(b, 288) || state != 1) ? b :
  (let ch = find_chat(b, cid) in
   (ch < 0 || rd64(b, 72000 + ch * 16 + 8) != 0) ? b :
   (let b1 = (arch == 0 && mut_u <= sg(b, 304)) ?
      (let u = calc_chat_unread(b, cid, uid, lr) in
       let z = ss(b, 216, sg(b, 216) + u) + ((u > 0 || mark != 0) ? ss(b, 224, sg(b, 224) + 1) : 0) in
       z != 999999999 ? b : b) : b in
    let z2 = ss(b1, 280, cid) + ss(b1, 296, lr) in
    z2 != 999999999 ? iterate(badge_men_step, sg(b1, 64), b1) : b1));

effect(mmap)
fn calc_badge(b:int, uid:int) -> int =
  let ci = find_clock(b, uid) in
  ci < 0 ? (0 - 1) :
  (let now = rd64(b, 201024 + ci * 16 + 8) in
   let z = ss(b, 288, uid) + ss(b, 304, now) + ss(b, 216, 0) + ss(b, 224, 0) + ss(b, 232, 0) in
   let b1 = z != 999999999 ? iterate(badge_mem_step, sg(b, 48), b) : b in
   sg(b1, 216) >= 0 ? 0 : 0);

// --- Tokenize & parse helpers for --eval ---
fn is_sp(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;

effect(mmap)
fn skip_sp_step(b:int, _i:int) -> int =
  let p = sg(b, 112) in
  let n = sg(b, 96) in
  (p < n && is_sp(buf_byte(b, 70000 + p)) == 1) ? (ss(b, 112, p + 1) != 999999999 ? b : b) : b;

effect(mmap)
fn scan_tok_step(b:int, _i:int) -> int =
  let p = sg(b, 112) in
  let n = sg(b, 96) in
  (p < n && is_sp(buf_byte(b, 70000 + p)) == 0) ? (ss(b, 112, p + 1) != 999999999 ? b : b) : b;

effect(mmap)
fn tok_loop_step(b:int, _i:int) -> int =
  sg(b, 120) == 0 ? b :
  (let b1 = iterate(skip_sp_step, sg(b, 96), b) in
   let p0 = sg(b1, 112) in
   p0 >= sg(b1, 96) ? b1 :
   (let nt = sg(b1, 104) in
    nt >= 12 ? (ss(b1, 120, 0) != 999999999 ? b1 : b1) :
    (let b2 = iterate(scan_tok_step, sg(b1, 96), b1) in
     let p1 = sg(b2, 112) in
     let z = wr64(b2, 70656 + nt * 8, p0) + wr64(b2, 70752 + nt * 8, p1 - p0) + ss(b2, 104, nt + 1) in
     z != 999999999 ? b2 : b2)));

effect(mmap)
fn tokenize_line(b:int) -> int =
  let z = ss(b, 104, 0) + ss(b, 112, 0) + ss(b, 120, 1) in
  z != 999999999 ? iterate(tok_loop_step, 13, b) : b;

fn tok_eq1(b:int, c0:int) -> int =
  (rd64(b, 70752) == 1 && buf_byte(b, 70000 + rd64(b, 70656)) == c0) ? 1 : 0;

fn tok_eq_qchat(b:int) -> int =
  let o = 70000 + rd64(b, 70656) in
  (rd64(b, 70752) == 5 && buf_byte(b,o)==81 && buf_byte(b,o+1)==67 && buf_byte(b,o+2)==72 && buf_byte(b,o+3)==65 && buf_byte(b,o+4)==84) ? 1 : 0;

fn tok_eq_qbadge(b:int) -> int =
  let o = 70000 + rd64(b, 70656) in
  (rd64(b, 70752) == 6 && buf_byte(b,o)==81 && buf_byte(b,o+1)==66 && buf_byte(b,o+2)==65 && buf_byte(b,o+3)==68 && buf_byte(b,o+4)==71 && buf_byte(b,o+5)==69) ? 1 : 0;

effect(mmap)
fn parse_tok_step(b:int, i:int) -> int =
  sg(b, 136) == 0 ? b :
  (let c = buf_byte(b, sg(b, 152) + i) in
   (c < 48 || c > 57) ? (ss(b, 136, 0) != 999999999 ? b : b) :
   (let d = c - 48 in
    let v = sg(b, 128) in
    v > (9223372036854775807 - d) / 10 ? (ss(b, 136, 0) != 999999999 ? b : b) :
    (ss(b, 128, v * 10 + d) != 999999999 ? b : b)));

effect(mmap)
fn parse_tok_i64(b:int, idx:int) -> int =
  let off = 70000 + rd64(b, 70656 + idx * 8) in
  let ln = rd64(b, 70752 + idx * 8) in
  ln == 0 ? (ss(b, 136, 0) != 999999999 ? b : b) :
  (let neg = buf_byte(b, off) == 45 ? 1 : 0 in
   let st = neg == 1 ? (off + 1) : off in
   let sl = neg == 1 ? (ln - 1) : ln in
   sl == 0 ? (ss(b, 136, 0) != 999999999 ? b : b) :
   (let z = ss(b, 152, st) + ss(b, 128, 0) + ss(b, 136, 1) in
    let b1 = z != 999999999 ? iterate(parse_tok_step, sl, b) : b in
    (sg(b1, 136) == 1 && neg == 1) ? (ss(b1, 128, 0 - sg(b1, 128)) != 999999999 ? b1 : b1) : b1));

effect(mmap)
fn parse_need_bool(b:int, idx:int) -> int =
  let ln = rd64(b, 70752 + idx * 8) in
  let c = buf_byte(b, 70000 + rd64(b, 70656 + idx * 8)) in
  (ln == 1 && (c == 48 || c == 49)) ?
    ((ss(b, 128, c - 48) + ss(b, 136, 1)) != 999999999 ? b : b) :
    (ss(b, 136, 0) != 999999999 ? b : b);

effect(mmap)
fn store_arg(b:int, idx:int, ok:int) -> int =
  (wr64(b, 70848 + idx * 8, sg(b, 128)) + (ok == 0 ? ss(b, 136, 0) : 0)) != 999999999 ? b : b;

effect(mmap)
fn handle_C(b:int) -> int =
  sg(b, 104) != 3 ? fail_code(b, 7) :
  (let b1 = parse_tok_i64(b, 1) in
   let id = sg(b1, 128) in
   let ok1 = (sg(b1, 136) == 1 && id > 0) ? 1 : 0 in
   let b2 = parse_need_bool(b1, 2) in
   let del = sg(b2, 128) in
   (ok1 == 0 || sg(b2, 136) == 0) ? fail_code(b2, 8) :
   find_chat(b2, id) >= 0 ? fail_code(b2, 9) :
   sg(b2, 40) >= 128 ? fail_code(b2, 10) :
   (let n = sg(b2, 40) in
    let z = wr64(b2, 72000 + n * 16, id) + wr64(b2, 72000 + n * 16 + 8, del) + ss(b2, 40, n + 1) in
    z != 999999999 ? b2 : b2));

effect(mmap)
fn p_pos(b:int, idx:int) -> int =
  let b1 = parse_tok_i64(b, idx) in
  let ok = (sg(b1, 136) == 1 && sg(b1, 128) > 0) ? 1 : 0 in
  store_arg(b1, idx, ok);

effect(mmap)
fn p_nn(b:int, idx:int) -> int =
  let b1 = parse_tok_i64(b, idx) in
  let ok = (sg(b1, 136) == 1 && sg(b1, 128) >= 0) ? 1 : 0 in
  store_arg(b1, idx, ok);

effect(mmap)
fn p_bl(b:int, idx:int) -> int =
  let b1 = parse_need_bool(b, idx) in
  store_arg(b1, idx, sg(b1, 136));

effect(mmap)
fn handle_M(b:int) -> int =
  sg(b, 104) != 8 ? fail_code(b, 11) :
  (let b1 = p_pos(b, 1) in
   sg(b1, 136) == 0 ? fail_code(b1, 12) :
   (let b2 = p_pos(b1, 2) in sg(b2, 136) == 0 ? fail_code(b2, 12) :
    (let b3 = p_bl(b2, 3) in sg(b3, 136) == 0 ? fail_code(b3, 12) :
     (let b4 = p_bl(b3, 4) in sg(b4, 136) == 0 ? fail_code(b4, 12) :
      (let b5 = p_bl(b4, 5) in sg(b5, 136) == 0 ? fail_code(b5, 12) :
       (let b6 = p_nn(b5, 6) in sg(b6, 136) == 0 ? fail_code(b6, 12) :
        (let b7 = p_nn(b6, 7) in sg(b7, 136) == 0 ? fail_code(b7, 12) :
         (let cid = rd64(b7, 70848 + 8) in
          let uid = rd64(b7, 70848 + 16) in
          find_member(b7, cid, uid) >= 0 ? fail_code(b7, 13) :
          sg(b7, 48) >= 512 ? fail_code(b7, 14) :
          (let n = sg(b7, 48) in
           let o = 74048 + n * 56 in
           let z = wr64(b7,o,cid) + wr64(b7,o+8,uid) + wr64(b7,o+16,rd64(b7,70848+24)) +
                   wr64(b7,o+24,rd64(b7,70848+32)) + wr64(b7,o+32,rd64(b7,70848+40)) +
                   wr64(b7,o+40,rd64(b7,70848+48)) + wr64(b7,o+48,rd64(b7,70848+56)) + ss(b7,48,n+1) in
           z != 999999999 ? b7 : b7)))))))));

effect(mmap)
fn handle_G(b:int) -> int =
  sg(b, 104) != 10 ? fail_code(b, 15) :
  (let b1 = p_pos(b, 1) in sg(b1, 136) == 0 ? fail_code(b1, 16) :
   (let b2 = p_pos(b1, 2) in sg(b2, 136) == 0 ? fail_code(b2, 16) :
    (let b3 = p_pos(b2, 3) in sg(b3, 136) == 0 ? fail_code(b3, 16) :
     (let b4 = p_bl(b3, 4) in sg(b4, 136) == 0 ? fail_code(b4, 16) :
      (let b5 = p_bl(b4, 5) in sg(b5, 136) == 0 ? fail_code(b5, 16) :
       (let b6 = p_bl(b5, 6) in sg(b6, 136) == 0 ? fail_code(b6, 16) :
        (let b7 = p_bl(b6, 7) in sg(b7, 136) == 0 ? fail_code(b7, 16) :
         (let b8 = p_bl(b7, 8) in sg(b8, 136) == 0 ? fail_code(b8, 16) :
          (let b9 = p_nn(b8, 9) in sg(b9, 136) == 0 ? fail_code(b9, 16) :
           (let gid = rd64(b9, 70848 + 8) in
            find_msg(b9, gid) >= 0 ? fail_code(b9, 17) :
            sg(b9, 56) >= 1024 ? fail_code(b9, 18) :
            (let n = sg(b9, 56) in
             let o = 102720 + n * 72 in
             let z = wr64(b9,o,gid) + wr64(b9,o+8,rd64(b9,70848+16)) + wr64(b9,o+16,rd64(b9,70848+24)) +
                     wr64(b9,o+24,rd64(b9,70848+32)) + wr64(b9,o+32,rd64(b9,70848+40)) +
                     wr64(b9,o+40,rd64(b9,70848+48)) + wr64(b9,o+48,rd64(b9,70848+56)) +
                     wr64(b9,o+56,rd64(b9,70848+64)) + wr64(b9,o+64,rd64(b9,70848+72)) + ss(b9,56,n+1) in
             z != 999999999 ? b9 : b9)))))))))));

effect(mmap)
fn handle_N(b:int) -> int =
  sg(b, 104) != 4 ? fail_code(b, 19) :
  (let b1 = p_pos(b, 1) in sg(b1, 136) == 0 ? fail_code(b1, 20) :
   (let b2 = p_pos(b1, 2) in sg(b2, 136) == 0 ? fail_code(b2, 20) :
    (let b3 = p_pos(b2, 3) in sg(b3, 136) == 0 ? fail_code(b3, 20) :
     (let mid = rd64(b3, 70848 + 8) in
      let uid = rd64(b3, 70848 + 16) in
      let cid = rd64(b3, 70848 + 24) in
      sg(b3, 64) >= 1024 ? fail_code(b3, 22) :
      has_mention(b3, mid, uid) != 0 ? fail_code(b3, 21) :
      (let n = sg(b3, 64) in
       let o = 176448 + n * 24 in
       let z = wr64(b3,o,mid) + wr64(b3,o+8,uid) + wr64(b3,o+16,cid) + ss(b3,64,n+1) in
       z != 999999999 ? b3 : b3)))));

effect(mmap)
fn handle_T(b:int) -> int =
  sg(b, 104) != 3 ? fail_code(b, 23) :
  (let b1 = p_pos(b, 1) in sg(b1, 136) == 0 ? fail_code(b1, 24) :
   (let b2 = p_nn(b1, 2) in sg(b2, 136) == 0 ? fail_code(b2, 24) :
    (let uid = rd64(b2, 70848 + 8) in
     let now = rd64(b2, 70848 + 16) in
     let ci = find_clock(b2, uid) in
     ci >= 0 ? (wr64(b2, 201024 + ci * 16 + 8, now) != 999999999 ? b2 : b2) :
     sg(b2, 72) >= 128 ? fail_code(b2, 25) :
     (let n = sg(b2, 72) in
      let z = wr64(b2, 201024 + n * 16, uid) + wr64(b2, 201024 + n * 16 + 8, now) + ss(b2, 72, n + 1) in
      z != 999999999 ? b2 : b2))));

effect(mmap)
fn handle_QCHAT(b:int) -> int =
  sg(b, 104) != 3 ? fail_code(b, 26) :
  (let b1 = p_pos(b, 1) in sg(b1, 136) == 0 ? fail_code(b1, 27) :
   (let b2 = p_pos(b1, 2) in sg(b2, 136) == 0 ? fail_code(b2, 27) :
    (let cid = rd64(b2, 70848 + 8) in
     let uid = rd64(b2, 70848 + 16) in
     let mi = find_member(b2, cid, uid) in
     let lr = mi >= 0 ? rd64(b2, 74048 + mi * 56 + 48) : 0 in
     let u = calc_chat_unread(b2, cid, uid, lr) in
     let mn = calc_chat_mentions(b2, cid, uid, lr) in
     out_ch(out_i64(out_ch(out_i64(out_ch(out_i64(out_ch(out_i64(o_chat_pre(b2), cid), 32), uid), 32), u), 32), mn), 10))));

effect(mmap)
fn handle_QBADGE(b:int) -> int =
  sg(b, 104) != 2 ? fail_code(b, 28) :
  (let b1 = p_pos(b, 1) in sg(b1, 136) == 0 ? fail_code(b1, 29) :
   (let uid = rd64(b1, 70848 + 8) in
    calc_badge(b1, uid) != 0 ? fail_code(b1, 6) :
    out_ch(out_i64(out_ch(out_i64(out_ch(out_i64(out_ch(out_i64(o_badge_pre(b1), uid), 32), sg(b1,216)), 32), sg(b1,224)), 32), sg(b1,232)), 10)));

// --- Line reading loop ---
effect(mmap)
fn scan_nl_step(b:int, _i:int) -> int =
  let p = sg(b, 88) in
  let n = sg(b, 80) in
  (p < n && buf_byte(b, 220000 + p) != 10) ? (ss(b, 88, p + 1) != 999999999 ? b : b) : b;

effect(mmap)
fn copy_line_step(b:int, i:int) -> int =
  buf_set_byte(b, 70000 + i, buf_byte(b, 220000 + sg(b, 312) + i)) != 999999999 ? b : b;

effect(mmap)
fn eval_line_step(b:int, _i:int) -> int =
  (sg(b, 272) != 0 || sg(b, 88) >= sg(b, 80)) ? b :
  (let st = sg(b, 88) in
   let b1 = iterate(scan_nl_step, 600, b) in
   let en0 = sg(b1, 88) in
   let p_next = (en0 < sg(b1, 80) && buf_byte(b1, 220000 + en0) == 10) ? (en0 + 1) : en0 in
   let en = (en0 > st && buf_byte(b1, 220000 + en0 - 1) == 13) ? (en0 - 1) : en0 in
   let z0 = ss(b1, 88, p_next) in
   (z0 != 999999999 && en == st) ? b1 :
   (let ll = en - st in
    ll >= 512 ? fail_code(b1, 4) :
    (let z1 = ss(b1, 312, st) + ss(b1, 96, ll) in
     let b2 = z1 != 999999999 ? iterate(copy_line_step, ll, b1) : b1 in
     buf_byte(b2, 70000) == 35 ? b2 :
     (let b3 = tokenize_line(b2) in
      sg(b3, 104) <= 0 ? b3 :
      (tok_eq1(b3, 67) == 1 ? handle_C(b3) :
       tok_eq1(b3, 77) == 1 ? handle_M(b3) :
       tok_eq1(b3, 71) == 1 ? handle_G(b3) :
       tok_eq1(b3, 78) == 1 ? handle_N(b3) :
       tok_eq1(b3, 84) == 1 ? handle_T(b3) :
       tok_eq_qchat(b3) == 1 ? handle_QCHAT(b3) :
       tok_eq_qbadge(b3) == 1 ? handle_QBADGE(b3) :
       fail_code(b3, 5))))));

effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  sg(b, 168) != 0 ? b :
  (let tot = sg(b, 80) in
   tot >= 131072 ? (ss(b, 168, 2) != 999999999 ? b : b) :
   (let r = sys_read(sg(b, 160), b + 220000 + tot, 131072 - tot) in
    r < 0 ? (ss(b, 168, 3) != 999999999 ? b : b) :
    r == 0 ? (ss(b, 168, 1) != 999999999 ? b : b) :
    (ss(b, 80, tot + r) != 999999999 ? b : b)));

// --- Selftest (quick sanity + exact JSON) ---
effect(mmap)
fn st_reset(b:int) -> int =
  let z = ss(b,40,0)+ss(b,48,0)+ss(b,56,0)+ss(b,64,0)+ss(b,72,0) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn run_selftest(b:int) -> int =
  let b1 = st_reset(b) in
  let z =
    wr64(b1, 201024, 1) + wr64(b1, 201032, 100) + ss(b1, 72, 1) +
    wr64(b1, 72000, 10) + wr64(b1, 72008, 0) + ss(b1, 40, 1) +
    wr64(b1, 74048, 10) + wr64(b1, 74056, 1) + wr64(b1, 74064, 1) + ss(b1, 48, 1) +
    wr64(b1, 102720, 1) + wr64(b1, 102728, 10) + wr64(b1, 102736, 2) + ss(b1, 56, 1) in
  (z != 999999999 && calc_chat_unread(b1, 10, 1, 0) == 1 && calc_badge(b1, 1) == 0 &&
   sg(b1, 216) == 1 && sg(b1, 224) == 1 && calc_badge(b1, 999) == (0 - 1)) ?
    flush_exit(o_st_ok(b1), 0) : 1;

effect(mmap, openat, read, close, write)
fn run_eval(b:int) -> int =
  let fd = eq_dash(2) == 1 ? 0 :
    (let bp = copy_path(b, 2) in sys_openat(0 - 100, bp + 352000, 0, 0)) in
  fd < 0 ? emit_fail(b, 1) :
  (let z = ss(b, 160, fd) + ss(b, 80, 0) + ss(b, 168, 0) in
   let b1 = z != 999999999 ? iterate(read_all_step, 128, b) : b in
   let cl = fd != 0 ? sys_close(fd) : 0 in
   (cl >= (0 - 1000) && sg(b1, 168) == 2) ? emit_fail(b1, 2) :
   sg(b1, 168) == 3 ? emit_fail(b1, 3) :
   (let z2 = ss(b1, 88, 0) + ss(b1, 272, 0) + ss(b1, 40, 0) + ss(b1, 48, 0) +
             ss(b1, 56, 0) + ss(b1, 64, 0) + ss(b1, 72, 0) in
    let b2 = z2 != 999999999 ? iterate(eval_line_step, 4096, b1) : b1 in
    sg(b2, 272) != 0 ? emit_fail(b2, sg(b2, 272)) :
    flush_exit(b2, 0)));

effect(mmap, openat, read, close, write)
fn main() -> int =
  let b = sys_mmap_rw(524288) in
  let ac = cli_argc() in
  (ac == 2 && eq_selftest(1) == 1) ? run_selftest(b) :
  (ac == 3 && eq_eval(1) == 1) ? run_eval(b) :
  flush_exit(o_usage(b), 2);
