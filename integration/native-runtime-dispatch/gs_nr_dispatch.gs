// Pure-GS zero-libc replacement for integration/native-runtime-dispatch/gs_nr_dispatch.c
// Built with: gs_driver_p3.elf --det-compile gs_nr_dispatch.gs gs_nr_dispatch.elf --cli --no-isolate

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

effect(mmap)
fn put_u56(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let done = rd64(b, 0) in
  let cap = rd64(b, 32) in
  let c = done != 0 ? 0 : cli_argv_byte(rd64(b, 16), i) in
  let z = done != 0 ? 0 :
    (c == 0 ? wr64(b, 0, 1) :
      (i < cap ? (buf_set_byte(b, rd64(b, 24) + i, c) + wr64(b, 8, i + 1)) : wr64(b, 0, 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_argv_cstr(b:int, aidx:int, dst:int, cap:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, aidx) + wr64(b, 24, dst) + wr64(b, 32, cap - 1) in
  let b1 = z != 999999999 ? iterate(copy_argv_step, cap, b) : b in
  let n = rd64(b1, 8) in
  let z2 = buf_set_byte(b1, dst + n, 0) in
  z2 != 999999999 ? b1 : b1;

effect(mmap)
fn copy_buf_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 96) + i, buf_byte(b, rd64(b, 88) + i)) in
  z != 999999999 ? b : b;

effect(mmap)
fn zero_fstat_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, 2048 + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn dd_step(b:int, i:int) -> int =
  let off = rd64(b, 64) in
  let len = rd64(b, 72) in
  let prev_ok = i == 0 ? 1 : (buf_byte(b, off + i - 1) == 47 ? 1 : 0) in
  let d1 = buf_byte(b, off + i) == 46 ? 1 : 0 in
  let d2 = (i + 1 < len && buf_byte(b, off + i + 1) == 46) ? 1 : 0 in
  let end_ok = (i + 2 >= len || buf_byte(b, off + i + 2) == 47) ? 1 : 0 in
  let z = (prev_ok + d1 + d2 + end_ok == 4) ? wr64(b, 80, 1) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn has_dotdot(b:int, off:int, len:int) -> int =
  let z = wr64(b, 64, off) + wr64(b, 72, len) + wr64(b, 80, 0) in
  let b1 = z != 999999999 ? iterate(dd_step, len, b) : b in
  rd64(b1, 80);

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  let z = buf_byte(b, rd64(b, 48) + i) != buf_byte(b, 4096 + i) ? wr64(b, 40, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_buf_lit(b:int, off:int, alen:int, lit_len:int) -> int =
  alen != lit_len ? 0 :
    (let z = wr64(b, 40, 1) + wr64(b, 48, off) in
     let b1 = z != 999999999 ? iterate(cmp_eq_step, lit_len, b) : b in
     rd64(b1, 40));

effect(mmap)
fn copy_child_step(b:int, k:int) -> int =
  let base_idx = rd64(b, 104) in
  let dst = 16384 + (k * 512) in
  let b1 = copy_argv_cstr(b, base_idx + k, dst, 512) in
  let z = wr64(b1, 3584 + ((k + 1) * 8), b1 + dst) in
  z != 999999999 ? b1 : b1;

effect(mmap)
fn put_msg_usage(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 9071268477358933) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 32763713042984237) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 12702091444515685) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 34938581636705325) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 31366258589784864) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 9109807252643956) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 9093275789905732) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 12998784142426459) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = buf_set_byte(b7, off + 56, 46) + buf_set_byte(b7, off + 57, 93) + buf_set_byte(b7, off + 58, 10) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  b8;

effect(mmap, write)
fn emit_msg_usage(buf:int) -> int =
  let bm = put_msg_usage(buf, 8192) in
  let w = sys_write(2, bm + 8192, 59) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_selftest(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 22609572281668174) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 19513442092405825) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 26832839409681996) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32780218814974799) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 31279135246349157) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 30518523200499295) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 13563799587878767) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 33335427862638640) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 2948290776491325) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  b8;

effect(mmap, write)
fn emit_msg_selftest(buf:int) -> int =
  let bm = put_msg_selftest(buf, 8192) in
  let w = sys_write(1, bm + 8192, 63) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_root_args(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 22323738365284933) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 2906315554905940) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_msg_err_root_args(buf:int) -> int =
  let bm = put_msg_err_root_args(buf, 8192) in
  let w = sys_write(2, bm + 8192, 14) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_root_abs(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 22323738365284933) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 84) + buf_set_byte(b0, off + 8, 95) + buf_set_byte(b0, off + 9, 65) + buf_set_byte(b0, off + 10, 66) + buf_set_byte(b0, off + 11, 83) + buf_set_byte(b0, off + 12, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_msg_err_root_abs(buf:int) -> int =
  let bm = put_msg_err_root_abs(buf, 8192) in
  let w = sys_write(2, bm + 8192, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_root_trav(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 22323738365284933) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 19516611947159380) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 82) + buf_set_byte(b1, off + 15, 83) + buf_set_byte(b1, off + 16, 65) + buf_set_byte(b1, off + 17, 76) + buf_set_byte(b1, off + 18, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_msg_err_root_trav(buf:int) -> int =
  let bm = put_msg_err_root_trav(buf, 8192) in
  let w = sys_write(2, bm + 8192, 19) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_unknown(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 21196751831716421) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 22311699287068494) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 77) + buf_set_byte(b1, off + 15, 65) + buf_set_byte(b1, off + 16, 73) + buf_set_byte(b1, off + 17, 78) + buf_set_byte(b1, off + 18, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_msg_err_unknown(buf:int) -> int =
  let bm = put_msg_err_unknown(buf, 8192) in
  let w = sys_write(2, bm + 8192, 19) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_path_len(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 23715711496114757) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 72) + buf_set_byte(b0, off + 8, 95) + buf_set_byte(b0, off + 9, 76) + buf_set_byte(b0, off + 10, 69) + buf_set_byte(b0, off + 11, 78) + buf_set_byte(b0, off + 12, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_msg_err_path_len(buf:int) -> int =
  let bm = put_msg_err_path_len(buf, 8192) in
  let w = sys_write(2, bm + 8192, 13) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_open(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 21771787823108677) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 23168218794182988) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 95) + buf_set_byte(b1, off + 15, 79) + buf_set_byte(b1, off + 16, 80) + buf_set_byte(b1, off + 17, 69) + buf_set_byte(b1, off + 18, 78) + buf_set_byte(b1, off + 19, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_msg_err_open(buf:int) -> int =
  let bm = put_msg_err_open(buf, 8192) in
  let w = sys_write(2, bm + 8192, 20) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_fstat(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 23735459755741765) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 65) + buf_set_byte(b0, off + 8, 84) + buf_set_byte(b0, off + 9, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_msg_err_fstat(buf:int) -> int =
  let bm = put_msg_err_fstat(buf, 8192) in
  let w = sys_write(2, bm + 8192, 10) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_notreg(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 23731096068969029) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 18379802637849183) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 2890943716286290) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_msg_err_notreg(buf:int) -> int =
  let bm = put_msg_err_notreg(buf, 8192) in
  let w = sys_write(2, bm + 8192, 21) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_magic(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 19212051739202117) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 18380945082828127) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 71) + buf_set_byte(b1, off + 15, 73) + buf_set_byte(b1, off + 16, 67) + buf_set_byte(b1, off + 17, 10) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap, write)
fn emit_msg_err_magic(buf:int) -> int =
  let bm = put_msg_err_magic(buf, 8192) in
  let w = sys_write(2, bm + 8192, 18) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn put_msg_err_execve(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 19518828368253509) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 67) + buf_set_byte(b0, off + 8, 86) + buf_set_byte(b0, off + 9, 69) + buf_set_byte(b0, off + 10, 10) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap, write)
fn emit_msg_err_execve(buf:int) -> int =
  let bm = put_msg_err_execve(buf, 8192) in
  let w = sys_write(2, bm + 8192, 11) in
  w >= (0 - 1000000) ? bm : bm;

effect(mmap)
fn lit_selftest(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32763713042984237) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 101) + buf_set_byte(b0, off + 8, 115) + buf_set_byte(b0, off + 9, 116) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_list(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 45) + buf_set_byte(buf, off + 1, 45) + buf_set_byte(buf, off + 2, 108) + buf_set_byte(buf, off + 3, 105) + buf_set_byte(buf, off + 4, 115) + buf_set_byte(buf, off + 5, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_root(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 45) + buf_set_byte(buf, off + 1, 45) + buf_set_byte(buf, off + 2, 114) + buf_set_byte(buf, off + 3, 111) + buf_set_byte(buf, off + 4, 111) + buf_set_byte(buf, off + 5, 116) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_def_root(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32211496498000687) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 13356267626392175) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28539402215846759) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32201832787765551) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = buf_set_byte(b3, off + 28, 97) + buf_set_byte(b3, off + 29, 116) + buf_set_byte(b3, off + 30, 105) + buf_set_byte(b3, off + 31, 111) + buf_set_byte(b3, off + 32, 110) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  b4;

effect(mmap)
fn lit_dom_0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 26851600583978867) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29099079475552620) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_rel_0(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 27991871400914803) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 33046296053702501) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 26867009801512801) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 32217268882469486) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 29113287310271843) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = buf_set_byte(b7, off + 56, 46) + buf_set_byte(b7, off + 57, 101) + buf_set_byte(b7, off + 58, 108) + buf_set_byte(b7, off + 59, 102) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  b8;

effect(mmap)
fn lit_dom_1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 30504191045628528) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 105) + buf_set_byte(b0, off + 8, 110) + buf_set_byte(b0, off + 9, 101) + buf_set_byte(b0, off + 10, 97) + buf_set_byte(b0, off + 11, 114) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rel_1(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 28832972076494707) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 32195235617008735) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 26865941160879919) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 30504191045628528) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 28480041442963049) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = buf_set_byte(b7, off + 56, 108) + buf_set_byte(b7, off + 57, 102) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  b8;

effect(mmap)
fn lit_dom_2(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28550371649741165) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_rel_2(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 29669648600215411) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 31067196695209326) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 29669648600227698) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = buf_set_byte(b5, off + 42, 110) + buf_set_byte(b5, off + 43, 101) + buf_set_byte(b5, off + 44, 46) + buf_set_byte(b5, off + 45, 101) + buf_set_byte(b5, off + 46, 108) + buf_set_byte(b5, off + 47, 102) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  b6;

effect(mmap)
fn lit_dom_3(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 116) + buf_set_byte(buf, off + 1, 101) + buf_set_byte(buf, off + 2, 110) + buf_set_byte(buf, off + 3, 115) + buf_set_byte(buf, off + 4, 111) + buf_set_byte(buf, off + 5, 114) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_rel_3(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 14201783445368179) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 32210688909079599) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 26865941160879919) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 13073671932241268) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = buf_set_byte(b6, off + 49, 101) + buf_set_byte(b6, off + 50, 108) + buf_set_byte(b6, off + 51, 102) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  b7;

effect(mmap)
fn lit_dom_4(buf:int, off:int) -> int =
  let _c0 = buf_set_byte(buf, off + 0, 115) + buf_set_byte(buf, off + 1, 116) + buf_set_byte(buf, off + 2, 97) + buf_set_byte(buf, off + 3, 116) + buf_set_byte(buf, off + 4, 101) in
  let b0 = _c0 != 999999999 ? buf : buf in
  b0;

effect(mmap)
fn lit_rel_4(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 14201783445368179) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 13340874431034159) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 32474567404385127) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 30510547429777780) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = buf_set_byte(b6, off + 49, 102) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  b7;

effect(mmap)
fn lit_dom_5(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 31091381526098017) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 116) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 109) + buf_set_byte(b0, off + 10, 101) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rel_5(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 14201783445368179) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 33058326509019439) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 29044035275027566) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 31632259961216883) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 29682890320273264) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = buf_set_byte(b7, off + 56, 109) + buf_set_byte(b7, off + 57, 101) + buf_set_byte(b7, off + 58, 46) + buf_set_byte(b7, off + 59, 101) + buf_set_byte(b7, off + 60, 108) + buf_set_byte(b7, off + 61, 102) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  b8;

effect(mmap)
fn lit_dom_6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28542640877171827) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 27424510616496735) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 108) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_rel_6(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 14201783445368179) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 29099066725266223) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 31088096144154469) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 31067196695211105) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 27428895761588082) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 32217268731471207) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = put_u56(b8, off + 63, 28829629450838382) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;

effect(mmap)
fn lit_dom_7(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 26865902858494322) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 118) + buf_set_byte(b0, off + 8, 105) + buf_set_byte(b0, off + 9, 115) + buf_set_byte(b0, off + 10, 117) + buf_set_byte(b0, off + 11, 97) + buf_set_byte(b0, off + 12, 108) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rel_7(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 14201783445368179) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 32199698171392559) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 30506454560110175) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 26865941160879919) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 26865902858494322) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 13067014766815606) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = buf_set_byte(b8, off + 63, 101) + buf_set_byte(b8, off + 64, 108) + buf_set_byte(b8, off + 65, 102) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;

effect(mmap)
fn lit_dom_8(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27412377300985968) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 108) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rel_8(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 14201783445368179) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 27981967373398063) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 31067196695211105) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 29681837835050866) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 28829629450838371) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  b7;

effect(mmap)
fn lit_dom_9(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 27428839674571873) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 95) + buf_set_byte(b0, off + 8, 112) + buf_set_byte(b0, off + 9, 111) + buf_set_byte(b0, off + 10, 108) + buf_set_byte(b0, off + 11, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rel_9(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32199646649462131) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 32196335011389743) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 13362830538465121) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 27408017823593319) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 26847266692491116) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 30510547764801392) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = buf_set_byte(b8, off + 63, 102) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;

effect(mmap)
fn lit_dom_10(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 26862668681409123) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 99) + buf_set_byte(b0, off + 8, 111) + buf_set_byte(b0, off + 9, 100) + buf_set_byte(b0, off + 10, 101) + buf_set_byte(b0, off + 11, 99) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rel_10(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32199646649462131) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 31371748837581615) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 13338611033269087) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 27970967777014631) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 27970954993891698) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 30510547395241071) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = buf_set_byte(b8, off + 63, 102) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;

effect(mmap)
fn lit_dom_11(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 32760384560328547) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28555826443480937) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 113) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_rel_11(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32199646649462131) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 27977539044467503) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 32474571700398452) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 31067196695212389) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 28548185628827506) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 26867040940291171) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = put_u56(b8, off + 63, 28829629451167091) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;

effect(mmap)
fn lit_dom_12(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28252399837737575) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 33618033593381985) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rel_12(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32199646649462131) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 26854954668025647) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 31362909392363876) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 32209503582105463) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 26854954668025695) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 31362909392363876) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = buf_set_byte(b8, off + 63, 119) + buf_set_byte(b8, off + 64, 46) + buf_set_byte(b8, off + 65, 101) + buf_set_byte(b8, off + 66, 108) + buf_set_byte(b8, off + 67, 102) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;

effect(mmap)
fn lit_dom_13(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 26851639287902061) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = buf_set_byte(b0, off + 7, 112) + buf_set_byte(b0, off + 8, 111) + buf_set_byte(b0, off + 9, 108) + buf_set_byte(b0, off + 10, 105) + buf_set_byte(b0, off + 11, 99) + buf_set_byte(b0, off + 12, 121) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  b1;

effect(mmap)
fn lit_rel_13(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32199646649462131) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 28548224099773743) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 34167776623947871) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 26865941160879919) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 26851639287902061) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 13081316806127472) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = buf_set_byte(b8, off + 63, 101) + buf_set_byte(b8, off + 64, 108) + buf_set_byte(b8, off + 65, 102) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  b9;

effect(mmap)
fn lit_dom_14(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 28548172761362275) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 29680729683287922) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = buf_set_byte(b1, off + 14, 116) + buf_set_byte(b1, off + 15, 101) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  b2;

effect(mmap)
fn lit_rel_14(buf:int, off:int) -> int =
  let _c0 = put_u56(buf, off + 0, 12777933201760622) in
  let b0 = _c0 != 999999999 ? buf : buf in
  let _c1 = put_u56(b0, off + 7, 28549272340166002) in
  let b1 = _c1 != 999999999 ? b0 : b0 in
  let _c2 = put_u56(b1, off + 14, 28550371633685805) in
  let b2 = _c2 != 999999999 ? b1 : b1 in
  let _c3 = put_u56(b2, off + 21, 32199646649462131) in
  let b3 = _c3 != 999999999 ? b2 : b2 in
  let _c4 = put_u56(b3, off + 28, 30515229078020911) in
  let b4 = _c4 != 999999999 ? b3 : b3 in
  let _c5 = put_u56(b4, off + 35, 32219424939274853) in
  let b5 = _c5 != 999999999 ? b4 : b4 in
  let _c6 = put_u56(b5, off + 42, 26867009801516137) in
  let b6 = _c6 != 999999999 ? b5 : b5 in
  let _c7 = put_u56(b6, off + 49, 31645522567590510) in
  let b7 = _c7 != 999999999 ? b6 : b6 in
  let _c8 = put_u56(b7, off + 56, 28554726914485353) in
  let b8 = _c8 != 999999999 ? b7 : b7 in
  let _c9 = put_u56(b8, off + 63, 28479985927418487) in
  let b9 = _c9 != 999999999 ? b8 : b8 in
  let _c10 = buf_set_byte(b9, off + 70, 108) + buf_set_byte(b9, off + 71, 102) in
  let b10 = _c10 != 999999999 ? b9 : b9 in
  b10;

effect(mmap)
fn find_route(b:int, off:int, alen:int) -> int =
  let b0 = lit_dom_0(b, 4096) in
  cmp_buf_lit(b0, off, alen, 15) == 1 ? 0 :
  let b1 = lit_dom_1(b, 4096) in
  cmp_buf_lit(b1, off, alen, 12) == 1 ? 1 :
  let b2 = lit_dom_2(b, 4096) in
  cmp_buf_lit(b2, off, alen, 7) == 1 ? 2 :
  let b3 = lit_dom_3(b, 4096) in
  cmp_buf_lit(b3, off, alen, 6) == 1 ? 3 :
  let b4 = lit_dom_4(b, 4096) in
  cmp_buf_lit(b4, off, alen, 5) == 1 ? 4 :
  let b5 = lit_dom_5(b, 4096) in
  cmp_buf_lit(b5, off, alen, 11) == 1 ? 5 :
  let b6 = lit_dom_6(b, 4096) in
  cmp_buf_lit(b6, off, alen, 15) == 1 ? 6 :
  let b7 = lit_dom_7(b, 4096) in
  cmp_buf_lit(b7, off, alen, 13) == 1 ? 7 :
  let b8 = lit_dom_8(b, 4096) in
  cmp_buf_lit(b8, off, alen, 8) == 1 ? 8 :
  let b9 = lit_dom_9(b, 4096) in
  cmp_buf_lit(b9, off, alen, 12) == 1 ? 9 :
  let b10 = lit_dom_10(b, 4096) in
  cmp_buf_lit(b10, off, alen, 12) == 1 ? 10 :
  let b11 = lit_dom_11(b, 4096) in
  cmp_buf_lit(b11, off, alen, 15) == 1 ? 11 :
  let b12 = lit_dom_12(b, 4096) in
  cmp_buf_lit(b12, off, alen, 14) == 1 ? 12 :
  let b13 = lit_dom_13(b, 4096) in
  cmp_buf_lit(b13, off, alen, 13) == 1 ? 13 :
  let b14 = lit_dom_14(b, 4096) in
  cmp_buf_lit(b14, off, alen, 16) == 1 ? 14 :
  (0 - 1);

fn route_rel_len(id:int) -> int =
  id == 0 ? 60 :
  id == 1 ? 58 :
  id == 2 ? 48 :
  id == 3 ? 52 :
  id == 4 ? 50 :
  id == 5 ? 62 :
  id == 6 ? 70 :
  id == 7 ? 66 :
  id == 8 ? 56 :
  id == 9 ? 64 :
  id == 10 ? 64 :
  id == 11 ? 70 :
  id == 12 ? 68 :
  id == 13 ? 66 :
  id == 14 ? 72 :
  0;

fn route_dom_len(id:int) -> int =
  id == 0 ? 15 :
  id == 1 ? 12 :
  id == 2 ? 7 :
  id == 3 ? 6 :
  id == 4 ? 5 :
  id == 5 ? 11 :
  id == 6 ? 15 :
  id == 7 ? 13 :
  id == 8 ? 8 :
  id == 9 ? 12 :
  id == 10 ? 12 :
  id == 11 ? 15 :
  id == 12 ? 14 :
  id == 13 ? 13 :
  id == 14 ? 16 :
  0;

effect(mmap)
fn put_route_rel(b:int, dst:int, id:int) -> int =
  id == 0 ? lit_rel_0(b, dst) :
  id == 1 ? lit_rel_1(b, dst) :
  id == 2 ? lit_rel_2(b, dst) :
  id == 3 ? lit_rel_3(b, dst) :
  id == 4 ? lit_rel_4(b, dst) :
  id == 5 ? lit_rel_5(b, dst) :
  id == 6 ? lit_rel_6(b, dst) :
  id == 7 ? lit_rel_7(b, dst) :
  id == 8 ? lit_rel_8(b, dst) :
  id == 9 ? lit_rel_9(b, dst) :
  id == 10 ? lit_rel_10(b, dst) :
  id == 11 ? lit_rel_11(b, dst) :
  id == 12 ? lit_rel_12(b, dst) :
  id == 13 ? lit_rel_13(b, dst) :
  id == 14 ? lit_rel_14(b, dst) :
  b;

effect(mmap)
fn put_route_dom(b:int, dst:int, id:int) -> int =
  id == 0 ? lit_dom_0(b, dst) :
  id == 1 ? lit_dom_1(b, dst) :
  id == 2 ? lit_dom_2(b, dst) :
  id == 3 ? lit_dom_3(b, dst) :
  id == 4 ? lit_dom_4(b, dst) :
  id == 5 ? lit_dom_5(b, dst) :
  id == 6 ? lit_dom_6(b, dst) :
  id == 7 ? lit_dom_7(b, dst) :
  id == 8 ? lit_dom_8(b, dst) :
  id == 9 ? lit_dom_9(b, dst) :
  id == 10 ? lit_dom_10(b, dst) :
  id == 11 ? lit_dom_11(b, dst) :
  id == 12 ? lit_dom_12(b, dst) :
  id == 13 ? lit_dom_13(b, dst) :
  id == 14 ? lit_dom_14(b, dst) :
  b;

effect(mmap, write)
fn emit_list_step(b:int, i:int) -> int =
  let dlen = route_dom_len(i) in
  let rlen = route_rel_len(i) in
  let b1 = put_route_dom(b, 8192, i) in
  let z1 = buf_set_byte(b1, 8192 + dlen, 32) in
  let b2 = z1 != 999999999 ? put_route_rel(b1, 8192 + dlen + 1, i) : b1 in
  let z2 = buf_set_byte(b2, 8192 + dlen + 1 + rlen, 10) in
  let w = z2 != 999999999 ? sys_write(1, b2 + 8192, dlen + rlen + 2) : 0 in
  w >= (0 - 1000000) ? b2 : b2;

effect(mmap, openat, fstat, read, close, write, execve)
fn do_exec_route(b:int, argc:int, idx:int) -> int =
  let fd = sys_openat(0 - 100, b + 1280, 655360, 0) in
  fd < 0 ? (let b_e = emit_msg_err_open(b) in b_e != 0 ? 3 : 3) : (
    let b1 = iterate(zero_fstat_step, 144, b) in
    let fs = sys_fstat(fd, b1 + 2048) in
    fs < 0 ? (let _c = sys_close(fd) in let b_e = emit_msg_err_fstat(b1) in b_e != 0 ? 3 : 3) : (
      let st_mode = rd32(b1, 2048 + 24) in
      (st_mode & 61440) != 32768 ? (let _c = sys_close(fd) in let b_e = emit_msg_err_notreg(b1) in b_e != 0 ? 3 : 3) : (
        let rd = sys_read(fd, b1 + 2304, 4) in
        let _c = rd >= (0 - 1000000) ? sys_close(fd) : 0 in
        let bad = (rd != 4 || buf_byte(b1, 2304) != 127 || buf_byte(b1, 2305) != 69 || buf_byte(b1, 2306) != 76 || buf_byte(b1, 2307) != 70) ? 1 : 0 in
        bad == 1 ? (let b_e = emit_msg_err_magic(b1) in b_e != 0 ? 3 : 3) : (
          let z0 = wr64(b1, 3072, 0) + wr64(b1, 3584, b1 + 1280) + wr64(b1, 104, idx + 1) in
          let rem = argc - (idx + 1) in
          let n_extra = rem < 0 ? 0 : (rem > 62 ? 62 : rem) in
          let b2 = z0 != 999999999 ? (n_extra > 0 ? iterate(copy_child_step, n_extra, b1) : b1) : b1 in
          let z1 = wr64(b2, 3584 + ((n_extra + 1) * 8), 0) in
          let ex = z1 != 999999999 ? sys_execve(b2 + 1280, b2 + 3584, b2 + 3072) : 0 in
          let b_e = ex != 999999999 ? emit_msg_err_execve(b2) : b2 in
          b_e != 0 ? 3 : 3
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close, write, execve)
fn do_join_and_exec(b:int, argc:int, idx:int, root_len:int, dom_id:int) -> int =
  let need_slash = (root_len > 0 && buf_byte(b, 768 + root_len - 1) != 47) ? 1 : 0 in
  let rlen = route_rel_len(dom_id) in
  let br = put_route_rel(b, 4096, dom_id) in
  let total = root_len + need_slash + rlen in
  total >= 512 ? (let b_e = emit_msg_err_path_len(br) in b_e != 0 ? 3 : 3) : (
    let z0 = wr64(br, 88, 768) + wr64(br, 96, 1280) in
    let b1 = z0 != 999999999 ? iterate(copy_buf_step, root_len, br) : br in
    let z1 = need_slash == 1 ? buf_set_byte(b1, 1280 + root_len, 47) : 0 in
    let z2 = wr64(b1, 88, 4096) + wr64(b1, 96, 1280 + root_len + need_slash) + z1 in
    let b2 = z2 != 999999999 ? iterate(copy_buf_step, rlen, b1) : b1 in
    let z3 = buf_set_byte(b2, 1280 + total, 0) in
    let b3 = z3 != 999999999 ? b2 : b2 in
    do_exec_route(b3, argc, idx)
  );

effect(mmap, openat, fstat, read, close, write, execve)
fn do_dispatch(b:int, argc:int, idx:int, root_len:int) -> int =
  let b1 = copy_argv_cstr(b, idx, 256, 512) in
  let dlen = rd64(b1, 8) in
  let did = find_route(b1, 256, dlen) in
  did < 0 ? (let b_e = emit_msg_err_unknown(b1) in b_e != 0 ? 3 : 3) :
    do_join_and_exec(b1, argc, idx, root_len, did);

effect(mmap, openat, fstat, read, close, write, execve)
fn do_root_branch(b:int, argc:int) -> int =
  argc < 4 ? (let b_e = emit_msg_err_root_args(b) in b_e != 0 ? 3 : 3) : (
    let b1 = copy_argv_cstr(b, 2, 768, 512) in
    let rlen = rd64(b1, 8) in
    (rlen == 0 || buf_byte(b1, 768) != 47) ? (let b_e = emit_msg_err_root_abs(b1) in b_e != 0 ? 3 : 3) : (
      has_dotdot(b1, 768, rlen) == 1 ? (let b_e = emit_msg_err_root_trav(b1) in b_e != 0 ? 3 : 3) :
        do_dispatch(b1, argc, 3, rlen)
    )
  );

effect(mmap, openat, fstat, read, close, write, execve)
fn main() -> int =
  let argc = cli_argc() in
  let b = sys_mmap_rw(65536) in
  argc < 2 ? (let b_e = emit_msg_usage(b) in b_e != 0 ? 2 : 2) : (
    let b1 = copy_argv_cstr(b, 1, 256, 512) in
    let n1 = rd64(b1, 8) in
    let bs = lit_selftest(b1, 4096) in
    cmp_buf_lit(bs, 256, n1, 10) == 1 ? (let b_o = emit_msg_selftest(bs) in b_o != 0 ? 0 : 0) : (
      let bl = lit_list(bs, 4096) in
      cmp_buf_lit(bl, 256, n1, 6) == 1 ? (let b_o = iterate(emit_list_step, 15, bl) in b_o != 0 ? 0 : 0) : (
        let br = lit_root(bl, 4096) in
        cmp_buf_lit(br, 256, n1, 6) == 1 ? do_root_branch(br, argc) : (
          let bd = lit_def_root(br, 768) in
          let z = buf_set_byte(bd, 768 + 33, 0) in
          let bd2 = z != 999999999 ? bd : bd in
          do_dispatch(bd2, argc, 1, 33)
        )
      )
    )
  );
