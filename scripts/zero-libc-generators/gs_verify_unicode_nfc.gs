fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u32(b:int, off:int, v:int) -> int =
  let a = buf_set_byte(b, off, v % 256) in
  let c = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let d = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let e = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  a + c + d + e;

fn wr_u64(b:int, off:int, v:int) -> int =
  let lo = wr_u32(b, off, v % 4294967296) in
  let hi = wr_u32(b, off + 4, v / 4294967296) in
  lo + hi;

fn ph_step(acc:int, i:int, buf:int) -> int =
  let phoff = rd_u64(buf, 288) in
  let phent = rd_u16(buf, 310) in
  let pt = rd_u32(buf, 256 + phoff + i * phent) in
  let hl = (acc % 2 == 1 || pt == 1) ? 1 : 0 in
  let hi = (((acc / 2) % 2) == 1 || pt == 3) ? 2 : 0 in
  let hd = (((acc / 4) % 2) == 1 || pt == 2) ? 4 : 0 in
  hl + hi + hd;

fn check_elf_hdr(buf:int, got:int) -> int =
  (got < 64) ? 0 :
  (buf_byte(buf, 256) != 127 || buf_byte(buf, 257) != 69 || buf_byte(buf, 258) != 76 || buf_byte(buf, 259) != 70) ? 0 :
  (buf_byte(buf, 260) != 2 || buf_byte(buf, 261) != 1) ? 0 :
  (rd_u16(buf, 274) != 62) ? 0 :
  let phoff = rd_u64(buf, 288) in
  let phent = rd_u16(buf, 310) in
  let phnum = rd_u16(buf, 312) in
  (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
  let flags = iterate(ph_step, phnum, 0, buf) in
  (flags == 1) ? 1 : 0;

effect(openat, read, close, mmap)
fn check_elf_fd(fd:int, buf:int) -> int =
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, buf) in
  let mode = fst == 0 ? rd_u32(buf, 24) : 0 in
  let sz = fst == 0 ? rd_u64(buf, 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, buf + 256, want) : 0 in
  let cl = sys_close(fd) in
  (is_reg == 0 || got < want || cl != 0) ? 0 :
  check_elf_hdr(buf, got);

effect(openat, read, write, close, mmap, exit_group)
fn do_check_one(path:int, buf:int) -> int =
  let zok = check_elf_fd(sys_openat(0 - 100, path, 0, 0), buf) in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : 1);

fn m_begin(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 5641118371045977903 && rd_u64(b, pos + 8) == 6071224230291523360 && rd_u64(b, pos + 16) == 3539904363094885445 && rd_u64(b, pos + 24) == 5495026324918513207 && buf_byte(b, pos + 32) == 69 && buf_byte(b, pos + 33) == 83) ? 1 : 0;
fn m_end(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 5125171478905499439 && rd_u64(b, pos + 8) == 4919430807502016069 && rd_u64(b, pos + 16) == 3330184464117749024 && rd_u64(b, pos + 24) == 6000285925988638768) ? 1 : 0;
fn m_p1(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 8026374883499847471 && rd_u64(b, pos + 8) == 8371735909804303716 && rd_u64(b, pos + 16) == 3615617854736462968 && rd_u64(b, pos + 24) == 7378357875218855477 && rd_u64(b, pos + 32) == 7149804580117950819 && rd_u64(b, pos + 40) == 3847873318287128373 && rd_u64(b, pos + 48) == 4136046317973627747 && rd_u64(b, pos + 56) == 3904681789116002869 && rd_u64(b, pos + 64) == 4049073822915519845 && rd_u64(b, pos + 72) == 3762867676929733939 && rd_u64(b, pos + 80) == 3762257641199461171 && buf_byte(b, pos + 88) == 55 && buf_byte(b, pos + 89) == 48 && buf_byte(b, pos + 90) == 99) ? 1 : 0;
fn m_p2(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 8532476748290338607 && rd_u64(b, pos + 8) == 7809643567098258533 && rd_u64(b, pos + 16) == 5795692269187201641 && rd_u64(b, pos + 24) == 8392585648458985330 && rd_u64(b, pos + 32) == 3906083421763949344 && rd_u64(b, pos + 40) == 3630242579476461344 && rd_u64(b, pos + 48) == 7233678629092275760 && rd_u64(b, pos + 56) == 7076952052105032804 && rd_u64(b, pos + 64) == 3702347254124144183 && rd_u64(b, pos + 72) == 3833797365261217841 && rd_u64(b, pos + 80) == 3619033058417785189 && rd_u64(b, pos + 88) == 4049078443511920950 && rd_u64(b, pos + 96) == 4049973262115354931 && buf_byte(b, pos + 104) == 56) ? 1 : 0;
fn m_f0(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 7160551224127811174 && buf_byte(b, pos + 8) == 99 && buf_byte(b, pos + 9) == 99 && buf_byte(b, pos + 10) == 40) ? 1 : 0;
fn m_f1(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 7232608818165739110 && rd_u64(b, pos + 8) == 8026370442675713121 && buf_byte(b, pos + 16) == 109 && buf_byte(b, pos + 17) == 112 && buf_byte(b, pos + 18) == 111 && buf_byte(b, pos + 19) == 115 && buf_byte(b, pos + 20) == 101 && buf_byte(b, pos + 21) == 40) ? 1 : 0;
fn m_f2(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 7232608818165739110 && rd_u64(b, pos + 8) == 8101253777302058081 && buf_byte(b, pos + 16) == 111 && buf_byte(b, pos + 17) == 115 && buf_byte(b, pos + 18) == 101 && buf_byte(b, pos + 19) == 40) ? 1 : 0;
fn m_f3(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 7520839194317450854 && rd_u64(b, pos + 8) == 2912807978432687713) ? 1 : 0;
fn m_f4(b:int, pos:int) -> int = (rd_u64(b, pos + 0) == 7520839194317450854 && rd_u64(b, pos + 8) == 2915622728199794273) ? 1 : 0;

fn find_begin_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc : (buf_byte(b, 256 + i) == 47 && m_begin(b, 256 + i) == 1) ? i : (0 - 1);

fn find_end_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let base = rd_u64(b, 192) in
  (buf_byte(b, base + i) == 47 && m_end(b, base + i) == 1) ? i : (0 - 1);

fn is_fn_nfc(b:int, pos:int, rem:int) -> int =
  rem < 7 ? 0 :
  (buf_byte(b, pos) == 102 && buf_byte(b, pos + 1) == 110 && buf_byte(b, pos + 2) == 32
    && buf_byte(b, pos + 3) == 110 && buf_byte(b, pos + 4) == 102 && buf_byte(b, pos + 5) == 99
    && buf_byte(b, pos + 6) == 95) ? 1 : 0;

fn scan_flags_at(b:int, pos:int, rem:int, flags:int) -> int =
  let c = buf_byte(b, pos) in
  let b0 = (flags % 2 == 1 || (c == 47 && rem >= 91 && m_p1(b, pos) == 1)) ? 1 : 0 in
  let b1 = (((flags / 2) % 2) == 1 || (c == 47 && rem >= 105 && m_p2(b, pos) == 1)) ? 2 : 0 in
  let b2 = (((flags / 4) % 2) == 1 || (c == 102 && rem >= 11 && m_f0(b, pos) == 1)) ? 4 : 0 in
  let b3 = (((flags / 8) % 2) == 1 || (c == 102 && rem >= 22 && m_f1(b, pos) == 1)) ? 8 : 0 in
  let b4 = (((flags / 16) % 2) == 1 || (c == 102 && rem >= 20 && m_f2(b, pos) == 1)) ? 16 : 0 in
  let b5 = (((flags / 32) % 2) == 1 || (c == 102 && rem >= 16 && m_f3(b, pos) == 1)) ? 32 : 0 in
  let b6 = (((flags / 64) % 2) == 1 || (c == 102 && rem >= 16 && m_f4(b, pos) == 1)) ? 64 : 0 in
  b0 + b1 + b2 + b3 + b4 + b5 + b6;

fn scan_non_nl(acc:int, i:int, b:int, new_fnc:int, new_flags:int) -> int =
  let at_bol = acc % 2 in
  let in_cmt = (acc / 2) % 2 in
  let p_bad = (acc / 4) % 2 in
  let depth = (acc / 8) % 16384 in
  let base = rd_u64(b, 192) in
  let rlen = rd_u64(b, 200) in
  let c = buf_byte(b, base + i) in
  let next_cmt = (in_cmt == 1 || (at_bol == 1 && c == 47 && i + 1 < rlen && buf_byte(b, base + i + 1) == 47)) ? 1 : 0 in
  let d_chg = next_cmt == 1 ? 0 : (c == 40 ? 1 : (c == 41 ? (0 - 1) : 0)) in
  let nd = depth + d_chg in
  let bad_now = (p_bad == 1 || nd < 0) ? 1 : 0 in
  let safe_d = nd < 0 ? 0 : nd in
  next_cmt * 2 + bad_now * 4 + safe_d * 8 + new_flags * 131072 + new_fnc * 16777216;

fn scan_region_step(acc:int, i:int, b:int) -> int =
  let at_bol = acc % 2 in
  let p_bad = (acc / 4) % 2 in
  let depth = (acc / 8) % 16384 in
  let flags = (acc / 131072) % 128 in
  let fnc = acc / 16777216 in
  let base = rd_u64(b, 192) in
  let rlen = rd_u64(b, 200) in
  let pos = base + i in
  let rem = rlen - i in
  let new_flags = scan_flags_at(b, pos, rem, flags) in
  let inc_fn = (at_bol == 1 && is_fn_nfc(b, pos, rem) == 1) ? 1 : 0 in
  let new_fnc = fnc + inc_fn in
  buf_byte(b, pos) == 10
    ? (1 + p_bad * 4 + depth * 8 + new_flags * 131072 + new_fnc * 16777216)
    : scan_non_nl(acc, i, b, new_fnc, new_flags);

effect(openat, read, write, close, mmap, exit_group)
fn emit_missing(x:int) -> int =
  let w = sys_write(1, "{\"ok\":false,\"error\":\"missing_unicode_nfc_gs\"}\n", 46) in
  sys_exit(w >= 0 ? 1 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn emit_summary(markers_ok:int, pins_ok:int, req_ok:int, paren_ok:int, fn_count:int) -> int =
  let ok = (markers_ok == 1 && pins_ok == 1 && req_ok == 1 && paren_ok == 1 && fn_count == 84) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let w2 = sys_write(1, ",\"markersOk\":", 13) in
  let w3 = markers_ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let w4 = sys_write(1, ",\"pinsOk\":", 10) in
  let w5 = pins_ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let w6 = sys_write(1, ",\"reqFnsOk\":", 12) in
  let w7 = req_ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let w8 = sys_write(1, ",\"parensOk\":", 12) in
  let w9 = paren_ok == 1 ? sys_write(1, "true", 4) : sys_write(1, "false", 5) in
  let w10 = sys_write(1, ",\"fnCount\":", 11) in
  let w11 = sys_write_i64(1, fn_count) in
  let w12 = sys_write(1, "}\n", 2) in
  let all_w = (w0 > 0 && w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 > 0 && w6 > 0 && w7 > 0 && w8 > 0 && w9 > 0 && w10 > 0 && w11 > 0 && w12 == 2) ? 1 : 0 in
  sys_exit((ok == 1 && all_w == 1) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn verify_buf(b:int, n:int) -> int =
  let a = n >= 34 ? iterate(find_begin_step, n - 33, 0 - 1, b) : (0 - 1) in
  let reg_off = a >= 0 ? (256 + a) : 256 in
  let s1 = wr_u64(b, 192, reg_off) in
  let rel_b = (a >= 0 && n - a >= 32 && s1 >= 0) ? iterate(find_end_step, n - a - 31, 0 - 1, b) : (0 - 1) in
  let markers_ok = (a >= 0 && rel_b > 0) ? 1 : 0 in
  let rlen = markers_ok == 1 ? rel_b : 0 in
  let s2 = wr_u64(b, 200, rlen) in
  let res = (markers_ok == 1 && s2 >= 0) ? iterate(scan_region_step, rlen, 1, b) : 0 in
  let p_bad = (res / 4) % 2 in
  let depth = (res / 8) % 16384 in
  let flags = (res / 131072) % 128 in
  let fn_count = res / 16777216 in
  let pins_ok = (markers_ok == 1 && (flags % 4) == 3) ? 1 : 0 in
  let req_ok = (markers_ok == 1 && (flags / 4) == 31) ? 1 : 0 in
  let paren_ok = (markers_ok == 1 && p_bad == 0 && depth == 0) ? 1 : 0 in
  emit_summary(markers_ok, pins_ok, req_ok, paren_ok, fn_count);

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_fd(fd:int, root_fd:int, b:int) -> int =
  let cl_r = root_fd >= 0 ? sys_close(root_fd) : 0 in
  fd < 0 ? emit_missing(0) :
  let fst = sys_fstat(fd, b) in
  let mode = fst == 0 ? rd_u32(b, 24) : 0 in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz > 0 && sz <= 4194048) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + 256, sz) : 0 in
  let cl_f = sys_close(fd) in
  (is_reg == 0 || got != sz || cl_f != 0 || cl_r != 0) ? emit_missing(0) :
  verify_buf(b, got);

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(root_fd:int, b:int) -> int =
  let fd1 = sys_openat(root_fd, "src/selfhost/unicode-nfc-parts/unicode_nfc_p01.gs\0", 0, 0) in
  let fst1 = fd1 >= 0 ? sys_fstat(fd1, b) : 0 - 1 in
  let sz1 = fst1 == 0 ? rd_u64(b, 48) : 0 in
  let g1 = (fd1 >= 0 && fst1 == 0 && sz1 > 0 && sz1 <= 4194048) ? sys_read(fd1, b + 256, sz1) : 0 - 1 in
  let c1 = fd1 >= 0 ? sys_close(fd1) : 0 - 1 in
  let fd2 = (g1 == sz1 && c1 == 0) ? sys_openat(root_fd, "src/selfhost/unicode-nfc-parts/unicode_nfc_p02.gs\0", 0, 0) : 0 - 1 in
  let fst2 = fd2 >= 0 ? sys_fstat(fd2, b) : 0 - 1 in
  let sz2 = fst2 == 0 ? rd_u64(b, 48) : 0 in
  let g2 = (fd2 >= 0 && fst2 == 0 && sz2 > 0 && g1 + sz2 <= 4194048) ? sys_read(fd2, b + 256 + g1, sz2) : 0 - 1 in
  let c2 = fd2 >= 0 ? sys_close(fd2) : 0 - 1 in
  let fd3 = (g2 == sz2 && c2 == 0) ? sys_openat(root_fd, "src/selfhost/unicode-nfc-parts/unicode_nfc_p03.gs\0", 0, 0) : 0 - 1 in
  let fst3 = fd3 >= 0 ? sys_fstat(fd3, b) : 0 - 1 in
  let sz3 = fst3 == 0 ? rd_u64(b, 48) : 0 in
  let g3 = (fd3 >= 0 && fst3 == 0 && sz3 > 0 && g1 + g2 + sz3 <= 4194048) ? sys_read(fd3, b + 256 + g1 + g2, sz3) : 0 - 1 in
  let c3 = fd3 >= 0 ? sys_close(fd3) : 0 - 1 in
  let cl_r = root_fd >= 0 ? sys_close(root_fd) : 0 in
  (g3 != sz3 || c3 != 0 || cl_r != 0) ? emit_missing(0) : verify_buf(b, g1 + g2 + g3);

effect(openat, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "ERR: unknown argument\n", 22) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_cli(ac:int, b:int) -> int =
  ac == 1 ? run_verify_dir(0 - 100, b) :
  ac != 3 ? bad_args(0) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0) in
  fd == 0 - 20 ? do_check_one(cli_argv_ptr(2), b) :
  run_verify_dir(fd, b);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(4194304) in
  b <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), b);
