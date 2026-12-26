fn dent_step(b:int, _i:int) -> int =
  (rd64(b, 48) != 0 || rd64(b, 56) >= rd64(b, 64)) ? b : (
    let off = rd64(b, 56) in
    let nread = rd64(b, 64) in
    let reclen = rd16le(b, 81920 + off + 16) in
    (reclen < 20 || off + reclen > nread) ? wr64(b, 48, 2) : (
      let noff = 81920 + off + 19 in
      let b1 = (ends_with_gs(b, noff) != 0 && rd64(b, 40) < 512) ? (
        let nf = rd64(b, 40) in
        let b0 = cstr_copy(b, 16384 + nf * 128, noff, 128) in
        wr64(b0, 40, nf + 1)
      ) : b in
      wr64(b1, 56, off + reclen)
    )
  );

effect(mmap, getdents64)
fn getdents_loop(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 48) != 0) ? b : (
    let nr = sys_getdents64(rd64(b, 8), b + 81920, 65536) in
    nr == -4 ? b : nr <= 0 ? wr64(b, 24, 1) : (
      let b1 = wr64(b, 56, 0) in
      let b2 = wr64(b1, 64, nr) in
      iterate(dent_step, 2048, b2)
    )
  );

// --- Insertion sort g_files[0..nfiles-1] ---
effect(mmap)
fn sort_inner_step(b:int, _i:int) -> int =
  let j = rd64(b, 312) in
  j < 0 ? b : (
    cstr_cmp(b, 16384 + j * 128, 149120) > 0 ? (
      let b1 = cstr_copy(b, 16384 + (j + 1) * 128, 16384 + j * 128, 128) in
      wr64(b1, 312, j - 1)
    ) : wr64(b, 312, 0 - 2)
  );

effect(mmap)
fn sort_inner_real(b:int, _i:int) -> int =
  let j = rd64(b, 312) in
  (j < 0 || rd64(b, 672) != 0) ? b : (
    cstr_cmp(b, 16384 + j * 128, 149120) > 0 ? (
      let b1 = cstr_copy(b, 16384 + (j + 1) * 128, 16384 + j * 128, 128) in
      let b2 = wr64(b1, 312, j - 1) in
      wr64(b2, 160, j)
    ) : wr64(b, 672, 1)
  );

effect(mmap)
fn sort_outer_step(b:int, _i:int) -> int =
  let i = rd64(b, 304) in
  i >= rd64(b, 40) ? b : (
    let b1 = cstr_copy(b, 149120, 16384 + i * 128, 128) in
    let b2 = wr64(b1, 312, i - 1) in
    let b3 = wr64(b2, 160, i) in
    let b4 = wr64(b3, 672, 0) in
    let b5 = iterate(sort_inner_real, 512, b4) in
    let pos = rd64(b5, 160) in
    let b6 = cstr_copy(b5, 16384 + pos * 128, 149120, 128) in
    wr64(b6, 304, i + 1)
  );

// --- File reading ---
effect(mmap, read)
fn read_all_step(b:int, _i:int) -> int =
  (rd64(b, 24) != 0 || rd64(b, 16) >= 1048575) ? b : (
    let tot = rd64(b, 16) in
    let r = sys_read(rd64(b, 8), b + 2097152 + tot, 1048575 - tot) in
    r == -4 ? b : r <= 0 ? wr64(b, 24, 1) : wr64(b, 16, tot + r)
  );

// --- Scanner helpers on g_clean (base 3145728, len in 104) ---
effect(mmap)
fn q_skip_ws_step(b:int, _i:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && is_space(buf_byte(b, 3145728 + q)) != 0) ? wr64(b, 536, q + 1) : b;

effect(mmap)
fn q_skip_ws(b:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && is_space(buf_byte(b, 3145728 + q)) != 0) ? iterate(q_skip_ws_step, 128, b) : b;

effect(mmap)
fn q_skip_hws_step(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  let c = p < rd64(b, 104) ? buf_byte(b, 3145728 + p) : 0 in
  (p < rd64(b, 104) && is_space(c) != 0 && c != 10) ? wr64(b, 112, p + 1) : b;

effect(mmap)
fn q_skip_ident_step(b:int, _i:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && is_ident_char(buf_byte(b, 3145728 + q)) != 0) ? wr64(b, 536, q + 1) : b;

effect(mmap)
fn q_find_char_step(b:int, _i:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && buf_byte(b, 3145728 + q) != rd64(b, 184)) ? wr64(b, 536, q + 1) : b;

effect(mmap)
fn q_find_char_chunk(b:int, _i:int) -> int =
  let q = rd64(b, 536) in
  (q < rd64(b, 104) && buf_byte(b, 3145728 + q) != rd64(b, 184)) ? iterate(q_find_char_step, 64, b) : b;

effect(mmap)
fn q_find_char(b:int, target:int) -> int =
  let b1 = wr64(b, 184, target) in
  iterate(q_find_char_chunk, 1024, b1);

effect(mmap)
fn p_skip_nl_step(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  (p < rd64(b, 104) && buf_byte(b, 3145728 + p) != 10) ? wr64(b, 112, p + 1) : b;

effect(mmap)
fn p_skip_nl_chunk(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  (p < rd64(b, 104) && buf_byte(b, 3145728 + p) != 10) ? iterate(p_skip_nl_step, 64, b) : b;

// --- Build canonical signature into g_sig (163840) ---
effect(mmap)
fn sig_ch(b:int, c:int) -> int =
  let s = rd64(b, 120) in
  s + 1 >= 65536 ? b : (
    let _w = buf_set_byte(b, 163840 + s, c) in
    _w != 999999999 ? wr64(b, 120, s + 1) : b
  );

effect(mmap)
fn sig_params_step(b:int, i:int) -> int =
  let k = rd64(b, 560) + i in
  k >= rd64(b, 568) ? b : (
    let c = buf_byte(b, 3145728 + k) in
    is_space(c) != 0 ? b : sig_ch(b, c)
  );

effect(mmap)
fn sig_rtype_step(b:int, i:int) -> int =
  let k = rd64(b, 576) + i in
  k >= rd64(b, 584) ? b : sig_ch(b, buf_byte(b, 3145728 + k));

effect(mmap)
fn sig_body_step(b:int, i:int) -> int =
  let k = rd64(b, 592) + i in
  k >= rd64(b, 600) ? b : (
    let c = buf_byte(b, 3145728 + k) in
    is_space(c) != 0 ? (
      rd64(b, 128) == 0 ? (
        let b1 = sig_ch(b, 32) in wr64(b1, 128, 1)
      ) : b
    ) : (
      let b1 = sig_ch(b, c) in wr64(b1, 128, 0)
    )
  );

effect(mmap)
fn sig_trim_step(b:int, _i:int) -> int =
  let s = rd64(b, 120) in
  (s > 0 && buf_byte(b, 163840 + s - 1) == 32) ? wr64(b, 120, s - 1) : b;

effect(mmap)
fn slice_copy_step(b:int, i:int) -> int =
  let _s = buf_set_byte(b, rd64(b, 288) + i, buf_byte(b, 3145728 + rd64(b, 296) + i)) in
  b + (_s & 0);

effect(mmap)
fn seen_scan_step(b:int, i:int) -> int =
  rd64(b, 136) >= 0 ? b : (
    streq16(b, 262144 + i * 224, 8800) != 0 ? wr64(b, 136, i) : b
  );

effect(mmap)
fn emit_fn_record(b:int) -> int =
  let b0 = wr64(b, 120, 0) in
  let b1 = sig_ch(b0, 40) in
  let plen = rd64(b1, 568) - rd64(b1, 560) in
  let b2 = plen > 0 ? iterate(sig_params_step, plen, b1) : b1 in
  let b3 = sig_ch(b2, 41) in
  let b4 = sig_ch(b3, 45) in
  let b5 = sig_ch(b4, 62) in
  let rlen = rd64(b5, 584) - rd64(b5, 576) in
  let b6 = rlen > 0 ? iterate(sig_rtype_step, rlen, b5) : b5 in
  let b7 = sig_ch(b6, 61) in
  let b8 = wr64(b7, 128, 1) in
  let blen = rd64(b8, 600) - rd64(b8, 592) in
  let b9 = blen > 0 ? iterate(sig_body_step, blen, b8) : b8 in
  let ba = iterate(sig_trim_step, 16, b9) in
  let bb = sha256_hex16(ba, 163840, rd64(ba, 120)) in
  // Copy name (capped 127)
  let nl_raw = rd64(bb, 552) - rd64(bb, 544) in
  let nl = nl_raw > 127 ? 127 : nl_raw in
  let bc = wr64(wr64(bb, 288, 149248), 296, rd64(bb, 544)) in
  let bd = nl > 0 ? iterate(slice_copy_step, nl, bc) : bc in
  let _nz = buf_set_byte(bd, 149248 + nl, 0) in
  let be = bd + (_nz & 0) in
  // Copy rtype (capped 63)
  let rl_raw = rd64(be, 584) - rd64(be, 576) in
  let rl = rl_raw > 63 ? 63 : rl_raw in
  let bf = wr64(wr64(be, 288, 149376), 296, rd64(be, 576)) in
  let bg = rl > 0 ? iterate(slice_copy_step, rl, bf) : bf in
  let _rz = buf_set_byte(bg, 149376 + rl, 0) in
  let bh = bg + (_rz & 0) in
  // Lookup in g_seen[0..unique-1]
  let uniq = rd64(bh, 88) in
  let bi = wr64(bh, 136, 0 - 1) in
  let bj = uniq > 0 ? iterate(seen_scan_step, uniq, bi) : bi in
  let found = rd64(bj, 136) in
  let bk = found >= 0 ? (
    let t0 = wr64(bj, 96, rd64(bj, 96) + 1) in
    wr64(t0, 640, 262144 + found * 224 + 32)
  ) : (
    let t0 = uniq < 4096 ? (
      let ent = 262144 + uniq * 224 in
      let u0 = cstr_copy(bj, ent, 8800, 17) in
      let fn_off = rd64(u0, 512) in
      let fn_len = cstr_len(u0, fn_off, 128) in
      let u1 = cstr_copy(u0, ent + 32, fn_off, 128) in
      let _co = buf_set_byte(u1, ent + 32 + fn_len, 58) in
      let u2 = _co != 999999999 ? cstr_copy(u1, ent + 32 + fn_len + 1, 149248, 191 - fn_len) : u1 in
      wr64(u2, 88, uniq + 1)
    ) : bj in
    wr64(t0, 640, 1097)
  ) in
  // Emit TSV row
  let o0 = out_cstr(bk, 8800) in
  let o1 = out_lit(o0, 1087, 5) in
  let o2 = out_cstr(o1, 147968) in
  let o3 = out_ch(o2, 9) in
  let o4 = out_cstr(o3, 149248) in
  let o5 = out_ch(o4, 9) in
  let o6 = out_cstr(o5, 149376) in
  let o7 = out_ch(o6, 9) in
  let o8 = out_cstr(o7, rd64(o7, 640)) in
  let o9 = out_ch(o8, 9) in
  let oa = out_cstr(o9, rd64(o9, 512)) in
  let ob = out_ch(oa, 10) in
  let oc = wr64(ob, 80, rd64(ob, 80) + 1) in
  wr64(oc, 112, rd64(oc, 536) + 1);

effect(mmap)
fn scan_try_fn(b:int) -> int =
  let clen = rd64(b, 104) in
  let b1 = wr64(b, 536, rd64(b, 112) + 2) in
  let b2 = q_skip_ws(b1) in
  let q0 = rd64(b2, 536) in
  (q0 >= clen || is_ident_start(buf_byte(b2, 3145728 + q0)) == 0) ? b2 : (
    let b3 = wr64(b2, 544, q0) in
    let b4 = iterate(q_skip_ident_step, 128, b3) in
    let b5 = wr64(b4, 552, rd64(b4, 536)) in
    let b6 = q_skip_ws(b5) in
    let q1 = rd64(b6, 536) in
    (q1 >= clen || buf_byte(b6, 3145728 + q1) != 40) ? b6 : (
      let b7 = wr64(b6, 536, q1 + 1) in
      let b8 = wr64(b7, 560, q1 + 1) in
      let b9 = q_find_char(b8, 41) in
      let q2 = rd64(b9, 536) in
      (q2 >= clen || buf_byte(b9, 3145728 + q2) != 41) ? b9 : (
        let ba = wr64(b9, 568, q2) in
        let bb = wr64(ba, 536, q2 + 1) in
        let bc = q_skip_ws(bb) in
        let q3 = rd64(bc, 536) in
        (q3 + 1 >= clen || buf_byte(bc, 3145728 + q3) != 45 || buf_byte(bc, 3145728 + q3 + 1) != 62) ? bc : (
          let bd = wr64(bc, 536, q3 + 2) in
          let be = q_skip_ws(bd) in
          let q4 = rd64(be, 536) in
          let bf = wr64(be, 576, q4) in
          let bg = iterate(q_skip_ident_step, 64, bf) in
          let re_end = rd64(bg, 536) in
          let bh = wr64(bg, 584, re_end) in
          let bi = q_skip_ws(bh) in
          let q5 = rd64(bi, 536) in
          (re_end <= q4 || q5 >= clen || buf_byte(bi, 3145728 + q5) != 61) ? bi : (
            let bj = wr64(bi, 536, q5 + 1) in
            let bk = wr64(bj, 592, q5 + 1) in
            let bl = q_find_char(bk, 59) in
            let q6 = rd64(bl, 536) in
            (q6 >= clen || buf_byte(bl, 3145728 + q6) != 59) ? bl : (
              let bm = wr64(bl, 600, q6) in
              let bn = emit_fn_record(bm) in
              wr64(bn, 680, 1)
            )
          )
        )
      )
    )
  );

effect(mmap)
fn scan_line_step(b:int, _i:int) -> int =
  let p = rd64(b, 112) in
  let clen = rd64(b, 104) in
  p >= clen ? b : (
    let b1 = wr64(b, 528, p) in
    let b2 = wr64(b1, 680, 0) in
    let b3 = iterate(q_skip_hws_step, 128, b2) in
    let p1 = rd64(b3, 112) in
    let b4 = (p1 + 3 < clen && buf_byte(b3, 3145728 + p1) == 102 &&
              buf_byte(b3, 3145728 + p1 + 1) == 110 &&
              is_space(buf_byte(b3, 3145728 + p1 + 2)) != 0) ? scan_try_fn(b3) : b3 in
    rd64(b4, 680) != 0 ? b4 : (
      let b5 = wr64(b4, 112, rd64(b4, 528)) in
      let b6 = iterate(p_skip_nl_chunk, 256, b5) in
      let p2 = rd64(b6, 112) in
      (p2 < clen && buf_byte(b6, 3145728 + p2) == 10) ? wr64(b6, 112, p2 + 1) : b6
    )
  );

effect(mmap)
fn scan_line_chunk(b:int, _i:int) -> int =
  rd64(b, 112) >= rd64(b, 104) ? b : iterate(scan_line_step, 64, b);

// --- Build fpath = std_dir + "/" + fname ---
effect(mmap)
fn build_fpath(b:int, fname_off:int) -> int =
  let dlen = cstr_len(b, 148096, 256) in
  let b1 = cstr_copy(b, 147456, 148096, 256) in
  let need_slash = (dlen > 0 && buf_byte(b1, 147456 + dlen - 1) != 47) ? 1 : 0 in
  let pos = dlen + need_slash in
  let _sl = need_slash != 0 ? buf_set_byte(b1, 147456 + dlen, 47) : 0 in
  let b2 = b1 + (_sl & 0) in
  cstr_copy(b2, 147456 + pos, fname_off, 255);

effect(mmap, read, close)
fn process_opened_file(b:int, fd:int, fi:int, fname_off:int) -> int =
  let b1 = wr64(b, 8, fd) in
  let b2 = wr64(b1, 16, 0) in
  let b3 = wr64(b2, 24, 0) in
  let b4 = iterate(read_all_step, 1024, b3) in
  let _cl = sys_close(fd) in
  let flen = rd64(b4, 16) in
  let _z = buf_set_byte(b4, 2097152 + flen, 0) + (_cl & 0) in
  let b5 = b4 + (_z & 0) in
  let b6 = strip_comments(b5, 2097152, flen, 3145728) in
  let fl = cstr_len(b6, fname_off, 128) in
  let sl = fl > 3 ? (fl - 3) : fl in
  let b7 = cstr_copy(b6, 147968, fname_off, sl + 1) in
  let b8 = wr64(b7, 112, 0) in
  let b9 = iterate(scan_line_chunk, 256, b8) in
  wr64(b9, 488, fi + 1);

effect(mmap, openat, read, close)
fn process_one_file(b:int, _i:int) -> int =
  let fi = rd64(b, 488) in
  fi >= rd64(b, 40) ? b : (
    let fname_off = 16384 + fi * 128 in
    let b1 = wr64(b, 512, fname_off) in
    let b2 = build_fpath(b1, fname_off) in
    let fd = sys_openat(0 - 100, b2 + 147456, 131072, 0) in
    fd < 0 ? wr64(b2, 488, fi + 1) : process_opened_file(b2, fd, fi, fname_off)
  );

// --- Find basename offset of out_path (148608) ---
effect(mmap)
fn basename_step(b:int, i:int) -> int =
  rd64(b, 280) != 0 ? b : (
    let c = buf_byte(b, 148608 + i) in
    c == 0 ? wr64(b, 280, 1) : (
      c == 47 ? wr64(b, 168, 148608 + i + 1) : b
    )
  );

effect(mmap, openat, write, close)
fn write_output_file(b:int) -> int =
  let ofd = sys_openat(0 - 100, b + 148608, 131649, 420) in
  ofd < 0 ? (
    let _w = w_lit(b, 2, 1134, 13) in
    4 + (_w & 0)
  ) : (
    let wr = sys_write(ofd, b + 4194304, rd64(b, 72)) in
    let _cl = sys_close(ofd) in
    (wr < 0 || _cl == 999999999) ? (
      let _w = w_lit(b, 2, 1148, 14) in
      5 + (_w & 0)
    ) : 0
  );

effect(mmap, openat, getdents64, read, write, close)
fn build_index_opened(b:int, dfd:int, write_out:int) -> int =
  let b1 = wr64(b, 8, dfd) in
  let b2 = wr64(b1, 24, 0) in
  let b3 = wr64(b2, 40, 0) in
  let b4 = wr64(b3, 48, 0) in
  let b5 = iterate(getdents_loop, 64, b4) in
  let _cl = sys_close(dfd) in
  let b6 = b5 + (_cl & 0) in
  // Sort g_files
  let b7 = wr64(b6, 304, 1) in
  let b8 = rd64(b7, 40) > 1 ? iterate(sort_outer_step, 512, b7) : b7 in
  // Header
  let b9 = wr64(b8, 72, 0) in
  let ba = out_lit(b9, 1024, 62) in
  let bb = wr64(ba, 80, 0) in
  let bc = wr64(bb, 88, 0) in
  let bd = wr64(bc, 96, 0) in
  let be = wr64(bd, 488, 0) in
  let bf = iterate(process_one_file, 512, be) in
  let werr = write_out != 0 ? write_output_file(bf) : 0 in
  werr != 0 ? werr : (
    let o0 = wr64(bf, 168, 148608) in
    let o1 = wr64(o0, 280, 0) in
    let o2 = iterate(basename_step, 512, o1) in
    let base_off = rd64(o2, 168) in
    let p0 = w_lit(o2, 1, 1163, 36) in
    let p1 = w_u64(p0, 1, rd64(p0, 80)) in
    let p2 = w_lit(p1, 1, 1200, 8) in
    let p3 = w_u64(p2, 1, rd64(p2, 88)) in
    let p4 = w_lit(p3, 1, 1209, 12) in
    let p5 = w_u64(p4, 1, rd64(p4, 96)) in
    let p6 = w_lit(p5, 1, 1222, 7) in
    let p7 = w_cstr(p6, 1, base_off) in
    let _p8 = w_lit(p7, 1, 1230, 2) in
    0 + (_p8 & 0)
  );

effect(mmap, openat, getdents64, read, write, close)
fn build_index(b:int, dir_off:int, out_off:int, write_out:int) -> int =
  let b1 = cstr_copy(b, 148096, dir_off, 512) in
  let b2 = cstr_copy(b1, 148608, out_off, 512) in
  (has_dotdot(b2, 148096) != 0 || has_dotdot(b2, 148608) != 0) ? (
    let _w = w_lit(b2, 2, 1099, 16) in
    2 + (_w & 0)
  ) : (
    let dfd = sys_openat(0 - 100, b2 + 148096, 196608, 0) in
    dfd < 0 ? (
      let _w = w_lit(b2, 2, 1116, 17) in
      3 + (_w & 0)
    ) : build_index_opened(b2, dfd, write_out)
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn run_selftest(b:int) -> int =
  let r1 = build_index(b, 1244, 1255, 0) in
  let neg1 = r1 != 0 ? 1 : 0 in
  let r2 = build_index(b, 1281, 1255, 0) in
  let neg2 = neg1 + (r2 != 0 ? 1 : 0) in
  let bs = strip_comments(b, 1305, 30, 149440) in
  let n = rd64(bs, 104) in
  let neg3 = neg2 + ((n == 20 && c_streq(bs, 149440, 1336) != 0) ? 1 : 0) in
  neg3 != 3 ? (
    let _w = w_lit(bs, 2, 1357, 18) in
    sys_exit(1 + (_w & 0))
  ) : (
    let rc = build_index(bs, 1376, 1380, 0) in
    rc != 0 ? sys_exit(rc) : (
      let _w = w_lit(bs, 1, 1413, 66) in
      sys_exit(0 + (_w & 0))
    )
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn run_main(b:int) -> int =
  let argc = cli_argc() in
  let b1 = argc >= 2 ? copy_argv_z(b, 1, 149504, 511) : b in
  (argc >= 2 && c_streq(b1, 149504, 1233) != 0) ? run_selftest(b1) : (
    let dir_off = argc >= 2 ? 149504 : 1376 in
    let b2 = argc >= 3 ? copy_argv_z(b1, 2, 150016, 511) : b1 in
    let out_off = argc >= 3 ? 150016 : 1380 in
    sys_exit(build_index(b2, dir_off, out_off, 1))
  );

effect(mmap, openat, getdents64, read, write, close, exit)
fn main() -> int =
  let b = sys_mmap_rw(16777216) in
  b <= 0 ? sys_exit(1) : (
    let b1 = init_arena(b) in
    run_main(b1)
  );
