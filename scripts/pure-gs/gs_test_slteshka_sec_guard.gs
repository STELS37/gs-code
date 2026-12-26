// Pure-GS zero-libc replacement for scripts/test-slteshka-sec-guard.py
// Usage: gs_test_slteshka_sec_guard.elf [path-to-slteshka_security_engine_v102.gs]

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn cstr_len_step(acc:int, k:int, p:int) -> int =
  let done = acc / 65536 in
  let n = acc % 65536 in
  done == 1 ? acc :
  buf_byte(p, n) == 0 ? (65536 + n) : (n + 1);

fn cstr_len(p:int) -> int =
  (iterate(cstr_len_step, 1024, 0, p)) % 65536;

fn copy_cstr_step(acc:int, k:int, b:int) -> int =
  let dst = rd_u32(b, 40) in
  let n = rd_u32(b, 44) in
  let aidx = rd_u32(b, 48) in
  let src = cli_argv_ptr(aidx) in
  k < n ? buf_set_byte(b, dst + k, buf_byte(src, k)) : 0;

fn copy_argv_to(b:int, dst_off:int, aidx:int, max_len:int) -> int =
  let p = cli_argv_ptr(aidx) in
  let n = cstr_len(p) in
  let cn = n > max_len ? max_len : n in
  let u0 = wr_u32(b, 40, dst_off) in
  let u1 = wr_u32(b, 44, cn) in
  let u2 = wr_u32(b, 48, aidx) in
  let r = iterate(copy_cstr_step, cn + (u0 + u1 + u2) * 0, 0, b) in
  let z = buf_set_byte(b, dst_off + cn, 0) in
  cn + (r + z) * 0;

fn write_default_path(b:int) -> int =
  let w = wr_u32(b, 1024+0, 1702129257) + wr_u32(b, 1024+4, 1952543335) + wr_u32(b, 1024+8, 795766633) + wr_u32(b, 1024+12, 1702128755) + wr_u32(b, 1024+16, 1634429043) + wr_u32(b, 1024+20, 1953264431) + wr_u32(b, 1024+24, 1802007397) + wr_u32(b, 1024+28, 1702059873) + wr_u32(b, 1024+32, 1769108835) + wr_u32(b, 1024+36, 1700755828) + wr_u32(b, 1024+40, 1852401518) + wr_u32(b, 1024+44, 829841253) + wr_u32(b, 1024+48, 1731080752) + buf_set_byte(b, 1024+52, 115) + buf_set_byte(b, 1024+53, 0) in
  53 + w * 0;

fn wr_post_lp(b:int, off:int) -> int =
  let w = wr_u32(b, off, 1936683103) + buf_set_byte(b, off + 4, 116) + buf_set_byte(b, off + 5, 40) in
  6 + w * 0;

fn put_num(b:int, off:int, v:int) -> int =
  v >= 100 ? (
    let w0 = buf_set_byte(b, off, 48 + (v / 100)) in
    let w1 = buf_set_byte(b, off + 1, 48 + ((v / 10) % 10)) in
    let w2 = buf_set_byte(b, off + 2, 48 + (v % 10)) in
    off + 3 + (w0 + w1 + w2) * 0
  ) : (
    let w0 = buf_set_byte(b, off, 48 + (v / 10)) in
    let w1 = buf_set_byte(b, off + 1, 48 + (v % 10)) in
    off + 2 + (w0 + w1) * 0
  );

fn eq_at_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let hp = rd_u32(b, 52) in
  let po = rd_u32(b, 56) in
  buf_byte(b, hp + k) == buf_byte(b, po + k) ? 1 : 0;

fn eq_at(b:int, hay_pos:int, pat_off:int, plen:int) -> int =
  plen <= 0 ? 1 :
  buf_byte(b, hay_pos) != buf_byte(b, pat_off) ? 0 :
  buf_byte(b, hay_pos + plen - 1) != buf_byte(b, pat_off + plen - 1) ? 0 :
  let u0 = wr_u32(b, 52, hay_pos) in
  let u1 = wr_u32(b, 56, pat_off) in
  iterate(eq_at_step, plen + (u0 + u1) * 0, 1, b);

fn find_sub_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = rd_u32(b, 60) in
  let po = rd_u32(b, 64) in
  let plen = rd_u32(b, 68) in
  let p0 = rd_u32(b, 72) in
  let pL = rd_u32(b, 76) in
  let pos = start + k in
  (buf_byte(b, pos) == p0 && buf_byte(b, pos + plen - 1) == pL) ? (
    eq_at(b, pos, po, plen) == 1 ? pos : acc
  ) : acc;

fn find_sub(b:int, start:int, end_off:int, pat_off:int, plen:int) -> int =
  let span = end_off - start - plen + 1 in
  (plen <= 0 || span <= 0) ? (0 - 1) :
  let u0 = wr_u32(b, 60, start) in
  let u1 = wr_u32(b, 64, pat_off) in
  let u2 = wr_u32(b, 68, plen) in
  let u3 = wr_u32(b, 72, buf_byte(b, pat_off)) in
  let u4 = wr_u32(b, 76, buf_byte(b, pat_off + plen - 1)) in
  iterate(find_sub_step, span + (u0 + u1 + u2 + u3 + u4) * 0, 0 - 1, b);

fn count_sub_step(acc:int, k:int, b:int) -> int =
  let start = rd_u32(b, 60) in
  let po = rd_u32(b, 64) in
  let plen = rd_u32(b, 68) in
  let p0 = rd_u32(b, 72) in
  let pL = rd_u32(b, 76) in
  let pos = start + k in
  (buf_byte(b, pos) == p0 && buf_byte(b, pos + plen - 1) == pL) ? (
    eq_at(b, pos, po, plen) == 1 ? (acc + 1) : acc
  ) : acc;

fn count_sub(b:int, start:int, end_off:int, pat_off:int, plen:int) -> int =
  let span = end_off - start - plen + 1 in
  (plen <= 0 || span <= 0) ? 0 :
  let u0 = wr_u32(b, 60, start) in
  let u1 = wr_u32(b, 64, pat_off) in
  let u2 = wr_u32(b, 68, plen) in
  let u3 = wr_u32(b, 72, buf_byte(b, pat_off)) in
  let u4 = wr_u32(b, 76, buf_byte(b, pat_off + plen - 1)) in
  iterate(count_sub_step, span + (u0 + u1 + u2 + u3 + u4) * 0, 0, b);

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn skip_ws_step(acc:int, k:int, b:int) -> int =
  let lim = rd_u32(b, 80) in
  acc >= lim ? acc :
  is_ws(buf_byte(b, acc)) == 1 ? (acc + 1) : acc;

fn skip_ws(b:int, pos:int, lim:int) -> int =
  let u0 = wr_u32(b, 80, lim) in
  let r64 = iterate(skip_ws_step, 64 + u0 * 0, pos, b) in
  (r64 < lim && is_ws(buf_byte(b, r64)) == 1) ? iterate(skip_ws_step, lim - r64, r64, b) : r64;

fn find_byte_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let pos = rd_u32(b, 84) in
  let ch = rd_u32(b, 88) in
  buf_byte(b, pos + k) == ch ? (pos + k) : acc;

fn find_byte(b:int, pos:int, lim:int, ch:int) -> int =
  let span = lim - pos in
  span <= 0 ? (0 - 1) :
  let u0 = wr_u32(b, 84, pos) in
  let u1 = wr_u32(b, 88, ch) in
  iterate(find_byte_step, span + (u0 + u1) * 0, 0 - 1, b);

fn has_nl_before_nonws(b:int, pos:int, lim:int) -> int =
  let r = skip_ws(b, pos, lim) in
  r == lim ? 1 :
  let span = r - pos in
  span <= 0 ? 0 :
  find_byte(b, pos, r, 10) >= 0 ? 1 : 0;

fn find_semi_nl_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let pos = rd_u32(b, 92) in
  let lim = rd_u32(b, 96) in
  let i = pos + k in
  buf_byte(b, i) != 59 ? acc :
  has_nl_before_nonws(b, i + 1, lim) == 1 ? i : acc;

fn locate_fn_body(b:int, flen:int, pat_off:int, plen:int) -> int =
  let d_end = 65536 + flen in
  let fpos = find_sub(b, 65536, d_end, pat_off, plen) in
  fpos < 0 ? (0 - 1) :
  let rp = find_byte(b, fpos + plen, d_end, 41) in
  rp < 0 ? (0 - 1) :
  let p1 = skip_ws(b, rp + 1, d_end) in
  (p1 + 2 > d_end || buf_byte(b, p1) != 45 || buf_byte(b, p1 + 1) != 62) ? (0 - 1) :
  let p2 = skip_ws(b, p1 + 2, d_end) in
  (p2 + 3 > d_end || buf_byte(b, p2) != 105 || buf_byte(b, p2 + 1) != 110 || buf_byte(b, p2 + 2) != 116) ? (0 - 1) :
  let p3 = skip_ws(b, p2 + 3, d_end) in
  (p3 >= d_end || buf_byte(b, p3) != 61) ? (0 - 1) :
  let bstart = skip_ws(b, p3 + 1, d_end) in
  let span = d_end - bstart in
  let u0 = wr_u32(b, 92, bstart) in
  let u1 = wr_u32(b, 96, d_end) in
  let bend = iterate(find_semi_nl_step, span + (u0 + u1) * 0, 0 - 1, b) in
  bend < 0 ? (0 - 1) :
  let w0 = wr_u32(b, 24, bstart) in
  let w1 = wr_u32(b, 28, bend) in
  0 + (w0 + w1) * 0;

fn build_fn_hdr(b:int, ver:int) -> int =
  let w0 = wr_u32(b, 2048, 1931505254) + wr_u32(b, 2048+4, 1985967212) in
  let o1 = put_num(b, 2048 + 8 + w0 * 0, ver) in
  let n1 = wr_post_lp(b, o1) in
  (o1 + n1) - 2048;

fn build_let_prev(b:int, prev_ver:int) -> int =
  let w0 = wr_u32(b, 2176, 544499052) + wr_u32(b, 2176+4, 1986359920) + wr_u32(b, 2176+8, 1931492640) + wr_u32(b, 2176+12, 1985967212) in
  let o1 = put_num(b, 2176 + 16 + w0 * 0, prev_ver) in
  let n1 = wr_post_lp(b, o1) in
  (o1 + n1) - 2176;

fn build_prev_call(b:int, prev_ver:int) -> int =
  let w0 = wr_u32(b, 2304, 1601465459) + buf_set_byte(b, 2304+4, 118) in
  let o1 = put_num(b, 2304 + 5 + w0 * 0, prev_ver) in
  let n1 = wr_post_lp(b, o1) in
  (o1 + n1) - 2304;

fn wr_pat_early(b:int) -> int =
  let w = wr_u32(b, 2560+0, 1025581170) + wr_u32(b, 2560+4, 808465184) + wr_u32(b, 2560+8, 825569328) + wr_u32(b, 2560+12, 1914715936) + buf_set_byte(b, 2560+16, 32) + buf_set_byte(b, 2560+17, 58) in
  18 + w * 0;

fn wr_pat_enf(b:int) -> int =
  let w = wr_u32(b, 2560+0, 1042309672) + wr_u32(b, 2560+4, 540155965) + wr_u32(b, 2560+8, 1697128511) + wr_u32(b, 2560+12, 540884256) + wr_u32(b, 2560+16, 541007921) + wr_u32(b, 2560+20, 808857909) + wr_u32(b, 2560+24, 540028977) + wr_u32(b, 2560+28, 825565242) + wr_u32(b, 2560+32, 808529974) + wr_u32(b, 2560+36, 975186225) + wr_u32(b, 2560+40, 543500320) + wr_u32(b, 2560+44, 824196413) + wr_u32(b, 2560+48, 891305760) + wr_u32(b, 2560+52, 825242929) + wr_u32(b, 2560+56, 975188016) + wr_u32(b, 2560+60, 892417312) + wr_u32(b, 2560+64, 825241904) + buf_set_byte(b, 2560+68, 41) + buf_set_byte(b, 2560+69, 41) in
  70 + w * 0;

fn wr_pat_entry(b:int) -> int =
  let w = wr_u32(b, 2048+0, 1931505254) + wr_u32(b, 2048+4, 1936028780) + wr_u32(b, 2048+8, 1600220008) + wr_u32(b, 2048+12, 1969448307) + wr_u32(b, 2048+16, 2037672306) + wr_u32(b, 2048+20, 1735288159) + wr_u32(b, 2048+24, 1600482921) + wr_u32(b, 2048+28, 842019190) + buf_set_byte(b, 2048+32, 40) in
  33 + w * 0;

fn wr_pat_neg(b:int) -> int =
  let w = wr_u32(b, 2560+0, 842167848) + wr_u32(b, 2560+4, 1919907679) + wr_u32(b, 2560+8, 540811364) + wr_u32(b, 2560+12, 2088509488) + wr_u32(b, 2560+16, 875722272) + wr_u32(b, 2560+20, 1919907679) + wr_u32(b, 2560+24, 540811364) + wr_u32(b, 2560+28, 2088509488) + wr_u32(b, 2560+32, 909276704) + wr_u32(b, 2560+36, 1919907679) + wr_u32(b, 2560+40, 540811364) + wr_u32(b, 2560+44, 1059072304) + wr_u32(b, 2560+48, 809056544) + wr_u32(b, 2560+52, 975188016) in
  56 + w * 0;

fn wr_pat_strip(b:int) -> int =
  let w = wr_u32(b, 2560+0, 1601465459) + wr_u32(b, 2560+4, 842019190) + wr_u32(b, 2560+8, 1920234335) + wr_u32(b, 2560+12, 1985966185) + wr_u32(b, 2560+16, 1982345778) + wr_u32(b, 2560+20, 2002727474) + wr_u32(b, 2560+24, 694448751) + buf_set_byte(b, 2560+28, 44) in
  29 + w * 0;

fn check_one_ver(b:int, flen:int, ver:int) -> int =
  let hlen = build_fn_hdr(b, ver) in
  let loc = locate_fn_body(b, flen, 2048, hlen) in
  loc != 0 ? 1 :
  let bstart = rd_u32(b, 24) in
  let bend = rd_u32(b, 28) in
  let lplen = build_let_prev(b, ver - 1) in
  find_sub(b, bstart, bend, 2176, lplen) < 0 ? 2 :
  let pclen = build_prev_call(b, ver - 1) in
  count_sub(b, bstart, bend, 2304, pclen) != 1 ? 3 : 0;

fn check_vers_step(acc:int, k:int, b:int) -> int =
  acc != 0 ? acc :
  let flen = rd_u32(b, 0) in
  let ver = 86 + k in
  let rc = check_one_ver(b, flen, ver) in
  rc != 0 ? (ver * 16 + rc) : 0;

effect(read)
fn read_all_step(acc:int, k:int, b:int) -> int =
  let done = acc / 16777216 in
  let pos = acc % 16777216 in
  done == 1 ? acc :
  let fd = rd_u32(b, 36) in
  let rem = 1048576 - pos in
  rem <= 0 ? (16777216 + pos) :
  let nr = sys_read(fd, b + 65536 + pos, rem) in
  nr <= 0 ? (16777216 + pos) : (pos + nr);

effect(openat, read, close, write, exit_group)
fn run_guard(ac:int, b:int) -> int =
  let plen = ac >= 2 ? copy_argv_to(b, 1024, 1, 511) : write_default_path(b) in
  plen <= 0 ? (let w = sys_write(2, "FAIL missing source path\n", 25) in sys_exit(1 + w * 0)) :
  let fd = sys_openat(0 - 100, b + 1024, 0, 0) in
  fd < 0 ? (let w = sys_write(2, "FAIL missing source\n", 20) in sys_exit(1 + w * 0)) :
  let ufd = wr_u32(b, 36, fd) in
  let rd = iterate(read_all_step, 128 + ufd * 0, 0, b) in
  let flen = rd % 16777216 in
  let cl = sys_close(fd) in
  flen <= 0 ? (let w = sys_write(2, "FAIL empty source\n", 18) in sys_exit(1 + (w + cl) * 0)) :
  let ufl = wr_u32(b, 0, flen) in
  let vrc = iterate(check_vers_step, 17 + (ufl + cl) * 0, 0, b) in
  vrc != 0 ? (let w = sys_write(2, "FAIL slt_v86..v102 fanout guard\n", 32) in sys_exit(1 + w * 0)) :
  let h102 = build_fn_hdr(b, 102) in
  locate_fn_body(b, flen, 2048, h102) != 0 ? (let w = sys_write(2, "FAIL missing function: slt_v102_post\n", 37) in sys_exit(1 + w * 0)) :
  let bs102 = rd_u32(b, 24) in
  let be102 = rd_u32(b, 28) in
  let p_early = wr_pat_early(b) in
  find_sub(b, bs102, be102, 2560, p_early) < 0 ? (let w = sys_write(2, "FAIL slt_v102_post: early guard must return r\n", 46) in sys_exit(1 + w * 0)) :
  let p_enf = wr_pat_enf(b) in
  find_sub(b, bs102, be102, 2560, p_enf) < 0 ? (let w = sys_write(2, "FAIL slt_v102_post: enforce bit mapping mutated\n", 48) in sys_exit(1 + w * 0)) :
  let p_ent = wr_pat_entry(b) in
  locate_fn_body(b, flen, 2048, p_ent) != 0 ? (let w = sys_write(2, "FAIL missing function: slteshka_security_engine_v102\n", 53) in sys_exit(1 + w * 0)) :
  let bse = rd_u32(b, 24) in
  let bee = rd_u32(b, 28) in
  let p_neg = wr_pat_neg(b) in
  find_sub(b, bse, bee, 2560, p_neg) < 0 ? (let w = sys_write(2, "FAIL slt_v102_neg_sentinel: must guard v22, v24, v26 < 0 -> 99000\n", 66) in sys_exit(1 + w * 0)) :
  let p_strip = wr_pat_strip(b) in
  find_sub(b, bse, bee, 2560, p_strip) < 0 ? (let w = sys_write(2, "FAIL slt_v102_strip_v22: entry must strip v22_word\n", 51) in sys_exit(1 + w * 0)) :
  let ok = sys_write(1, "SLTESHA_SEC_GUARD_PASS versions=v86..v102 fanout=1x\n", 52) in
  sys_exit((ok == 52 ? 0 : 1));

effect(openat, read, close, write, mmap, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(1114112) in
  b <= 0 ? sys_exit(1) :
  run_guard(ac, b);
