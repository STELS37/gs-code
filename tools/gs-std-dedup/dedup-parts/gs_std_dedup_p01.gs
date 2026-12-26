// Pure-GS zero-libc port of tools/gs-std-dedup/gs_std_dedup.c + gs_alpha_dedup.h
// Deterministic standalone ELF64 CLI binary (INTERP=0 DYN_SEC=0 NEEDED=0).

// Syscall wrappers
effect(openat)   fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat)   fn fx_open_wf(p:int) -> int = sys_openat(0 - 100, p, 655937, 420);
effect(read)     fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(write)    fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)    fn fx_close(fd:int) -> int = sys_close(fd);
effect(fsync)    fn fx_fsync(fd:int) -> int = sys_fsync(fd);
effect(rename)   fn fx_rename(o:int, n:int) -> int = sys_rename(o, n);
effect(unlinkat) fn fx_unlink(p:int) -> int = sys_unlinkat(0 - 100, p, 0);

// Arena offsets (16 MiB)
fn a_scratch() -> int = 0;
fn a_index_buf() -> int = 65536;
fn a_src_buf() -> int = 2162688;
fn a_flat_buf() -> int = 4259840;
fn a_sig_buf() -> int = 6356992;
fn a_af_out() -> int = 6422528;
fn a_sha_state() -> int = 8585216;
fn a_sha_k() -> int = 8586240;
fn a_files() -> int = 8586752;
fn a_entries() -> int = 8590848;
fn a_seen() -> int = 9115136;
fn a_alpha_seen() -> int = 10425856;
fn a_af_edits() -> int = 12260864;
fn a_af_mods() -> int = 12547584;
fn a_alpha_pn() -> int = 12548608;
fn a_pnames_buf() -> int = 12550912;
fn a_tmp_path() -> int = 12551936;
fn a_cnt() -> int = 12553984;
fn max_src() -> int = 2097151;
fn max_idx() -> int = 2097151;
fn max_sig() -> int = 65535;
fn max_af_out() -> int = 2162680;
fn max_entries() -> int = 8192;
fn max_files() -> int = 512;
fn max_af_edits() -> int = 128;
fn max_af_mods() -> int = 64;
fn max_alpha_p() -> int = 32;

// Basic memory ops
effect(mmap)
fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  let _0 = (buf_set_byte(b,off,v&255)+buf_set_byte(b,off+1,(v>>8)&255)+buf_set_byte(b,off+2,(v>>16)&255)+buf_set_byte(b,off+3,(v>>24)&255)) & 0 in
  _0;

effect(mmap)
fn wr32_be(b:int, off:int, v:int) -> int =
  let _0 = (buf_set_byte(b,off,(v>>24)&255)+buf_set_byte(b,off+1,(v>>16)&255)+buf_set_byte(b,off+2,(v>>8)&255)+buf_set_byte(b,off+3,v&255)) & 0 in
  _0;

effect(mmap)
fn rd32_be(b:int, off:int) -> int =
  ((buf_byte(b,off)&255)<<24)|((buf_byte(b,off+1)&255)<<16)|((buf_byte(b,off+2)&255)<<8)|(buf_byte(b,off+3)&255);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _0 = (buf_set_byte(b,off,v&255)+buf_set_byte(b,off+1,(v>>8)&255)+buf_set_byte(b,off+2,(v>>16)&255)+buf_set_byte(b,off+3,(v>>24)&255)) & 0 in
  let _1 = (buf_set_byte(b,off+4,(v>>32)&255)+buf_set_byte(b,off+5,(v>>40)&255)+buf_set_byte(b,off+6,(v>>48)&255)+buf_set_byte(b,off+7,(v>>56)&255)) & 0 in
  (_0 + _1) & 0;

effect(mmap)
fn rd32(b:int, off:int) -> int =
  ((buf_byte(b,off)&255)|((buf_byte(b,off+1)&255)<<8)|((buf_byte(b,off+2)&255)<<16)|((buf_byte(b,off+3)&255)<<24)) & 4294967295;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);

effect(mmap)
fn cget(a:int, off:int) -> int = rd64(a + a_cnt(), off);

effect(mmap)
fn cset(a:int, off:int, v:int) -> int = wr64(a + a_cnt(), off, v);

effect(mmap)
fn cinc(a:int, off:int) -> int = cset(a, off, cget(a, off) + 1);

effect(mmap)
fn cadd(a:int, off:int, d:int) -> int = cset(a, off, cget(a, off) + d);

// Byte copy & compare helpers
effect(mmap)
fn cp_step(st:int, i:int, src:int, dst:int, n:int) -> int =
  i >= n ? st : (buf_set_byte(dst, i, buf_byte(src, i)) & 0);

effect(mmap)
fn memcpy_b(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(cp_step, n, 0, src, dst, n) & 0);

effect(mmap)
fn memeq_step(st:int, i:int, p1:int, p2:int) -> int =
  st == 0 ? 0 : (buf_byte(p1, i) == buf_byte(p2, i) ? 1 : 0);

effect(mmap)
fn memeq_b(p1:int, p2:int, n:int) -> int =
  n <= 0 ? 1 : iterate(memeq_step, n, 1, p1, p2);

effect(mmap)
fn cslen_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  buf_byte(p, i) == 0 ? ((1 << 32) | i) : (i + 1);

effect(mmap)
fn cstrlen(p:int) -> int =
  p == 0 ? 0 : (iterate(cslen_step, 4096, 0, p) & 4294967295);

// Char predicates
fn is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

fn is_ident_char(c:int) -> int =
  (is_ident_start(c) != 0 || (c >= 48 && c <= 57)) ? 1 : 0;

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

effect(mmap)
fn lit_default_index(b:int) -> int =
  let _0 = wr64(b, 0, 8028075858443859557) in
  let _1 = wr64(b, 8, 7310236529626132334) in
  let _2 = wr64(b, 16, 7578823052510519661) in
  let _3 = wr64(b, 24, 8535293461734450286) in
  let _4 = (buf_set_byte(b,32,0)) & 0 in
  32 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_usage(b:int) -> int =
  let _0 = wr64(b, 0, 7431003592361866069) in
  let _1 = wr64(b, 8, 7306069380556873587) in
  let _2 = wr64(b, 16, 2334672638664799588) in
  let _3 = wr64(b, 24, 8315666250108331580) in
  let _4 = wr64(b, 32, 3631427874488787006) in
  let _5 = wr64(b, 40, 6714354870103795502) in
  let _6 = wr64(b, 48, 7598263559355456288) in
  let _7 = wr64(b, 56, 7578763617342682211) in
  let _8 = wr64(b, 64, 8319340521816679534) in
  let _9 = wr64(b, 72, 7650821211380596342) in
  let _10 = wr64(b, 80, 3255358300223336307) in
  let _11 = wr64(b, 88, 7236837295178476901) in
  let _12 = wr64(b, 96, 7002302865039259749) in
  let _13 = wr64(b, 104, 6566380650791662709) in
  let _14 = wr64(b, 112, 8462876649416043821) in
  let _15 = wr64(b, 120, 7742581857205640558) in
  let _16 = wr64(b, 128, 8391171955405713513) in
  let _17 = wr64(b, 136, 7809572901662776669) in
  let _18 = wr64(b, 144, 8318277584871843952) in
  let _19 = wr64(b, 152, 8100123547225905952) in
  let _20 = wr64(b, 160, 2332148221170639661) in
  let _21 = wr64(b, 168, 3274232839313108315) in
  let _22 = wr64(b, 176, 6731862648598131316) in
  let _23 = wr64(b, 184, 7307500999335041824) in
  let _24 = wr64(b, 192, 7020317066966097268) in
  let _25 = wr64(b, 200, 5629626461056150904) in
  let _26 = (buf_set_byte(b,208,93)+buf_set_byte(b,209,93)+buf_set_byte(b,210,10)+buf_set_byte(b,211,0)) & 0 in
  211 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25+_26) & 0);
effect(mmap)
fn lit_emit_hdr(b:int) -> int =
  let _0 = wr64(b, 0, 7597132141291577379) in
  let _1 = wr64(b, 8, 3630297619368796515) in
  let _2 = wr64(b, 16, 8029083839032669749) in
  let _3 = wr64(b, 24, 7959380106989565284) in
  let _4 = wr64(b, 32, 7309915515095970915) in
  let _5 = wr64(b, 40, 8104636957653628276) in
  let _6 = wr64(b, 48, 7381223250893998437) in
  let _7 = (buf_set_byte(b,56,9)+buf_set_byte(b,57,102)+buf_set_byte(b,58,105)+buf_set_byte(b,59,108)+buf_set_byte(b,60,101)+buf_set_byte(b,61,10)+buf_set_byte(b,62,0)) & 0 in
  62 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);
effect(mmap)
fn lit_tab_std(b:int) -> int =
  let _0 = (buf_set_byte(b,0,9)+buf_set_byte(b,1,115)+buf_set_byte(b,2,116)+buf_set_byte(b,3,100)) & 0 in
  let _1 = (buf_set_byte(b,4,47)+buf_set_byte(b,5,0)) & 0 in
  5 + ((_0+_1) & 0);
effect(mmap)
fn lit_tab(b:int) -> int =
  let _0 = (buf_set_byte(b,0,9)+buf_set_byte(b,1,0)) & 0 in
  1 + ((_0) & 0);
effect(mmap)
fn lit_nl(b:int) -> int =
  let _0 = (buf_set_byte(b,0,10)+buf_set_byte(b,1,0)) & 0 in
  1 + ((_0) & 0);
effect(mmap)
fn lit_dash(b:int) -> int =
  let _0 = (buf_set_byte(b,0,45)+buf_set_byte(b,1,0)) & 0 in
  1 + ((_0) & 0);
effect(mmap)
fn lit_err_bad_max_dups(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 4992314263588914245) in
  let _2 = wr64(b, 16, 2327315652143827779) in
  let _3 = wr64(b, 24, 6879355553188176226) in
  let _4 = wr64(b, 32, 7454127395838129508) in
  let _5 = (buf_set_byte(b,40,10)+buf_set_byte(b,41,0)) & 0 in
  41 + ((_0+_1+_2+_3+_4+_5) & 0);
effect(mmap)
fn lit_err_missing_index_arg(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 4992314263588914245) in
  let _2 = wr64(b, 16, 2327315652143827779) in
  let _3 = wr64(b, 24, 6874584755391916397) in
  let _4 = wr64(b, 32, 8241973763766513257) in
  let _5 = (buf_set_byte(b,40,103)+buf_set_byte(b,41,10)+buf_set_byte(b,42,0)) & 0 in
  42 + ((_0+_1+_2+_3+_4+_5) & 0);
effect(mmap)
fn lit_err_unknown_flag(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 4992314263588914245) in
  let _2 = wr64(b, 16, 2327315652143827779) in
  let _3 = wr64(b, 24, 6876565001518935669) in
  let _4 = (buf_set_byte(b,32,102)+buf_set_byte(b,33,108)+buf_set_byte(b,34,97)+buf_set_byte(b,35,103)+buf_set_byte(b,36,61)+buf_set_byte(b,37,0)) & 0 in
  37 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_err_missing_target(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 4992314263588914245) in
  let _2 = wr64(b, 16, 2327315652143827779) in
  let _3 = wr64(b, 24, 6874584755391916397) in
  let _4 = wr64(b, 32, 2942728643174772) in
  39 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_err_missing_target_eq(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 4992314263588914245) in
  let _2 = wr64(b, 16, 2327315652143827779) in
  let _3 = wr64(b, 24, 6874584755391916397) in
  let _4 = wr64(b, 32, 17297952455418228) in
  39 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_err_missing_index_eq(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 4992314263588914245) in
  let _2 = wr64(b, 16, 2327315652143827779) in
  let _3 = wr64(b, 24, 6874584755391916397) in
  let _4 = (buf_set_byte(b,32,105)+buf_set_byte(b,33,110)+buf_set_byte(b,34,100)+buf_set_byte(b,35,101)+buf_set_byte(b,36,120)+buf_set_byte(b,37,61)+buf_set_byte(b,38,0)) & 0 in
  38 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_err_af_missing_index(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 6076835149831816261) in
  let _2 = wr64(b, 16, 5278577467543078479) in
  let _3 = wr64(b, 24, 7956017156253884492) in
  let _4 = wr64(b, 32, 4429401715542417255) in
  let _5 = (buf_set_byte(b,40,0)) & 0 in
  40 + ((_0+_1+_2+_3+_4+_5) & 0);
effect(mmap)
fn lit_err_af_target(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 6076835149831816261) in
  let _2 = wr64(b, 16, 5278577467543078479) in
  let _3 = wr64(b, 24, 8387223622006349900) in
  let _4 = (buf_set_byte(b,32,61)+buf_set_byte(b,33,0)) & 0 in
  33 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_hint_pfx(b:int) -> int =
  let _0 = wr64(b, 0, 6144111951598605395) in
  let _1 = wr64(b, 8, 7358974486337052496) in
  let _2 = (buf_set_byte(b,16,110)+buf_set_byte(b,17,61)+buf_set_byte(b,18,0)) & 0 in
  18 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_csha(b:int) -> int =
  let _0 = wr64(b, 0, 7163378107181785888) in
  let _1 = wr64(b, 8, 3905009453147057249) in
  let _2 = (buf_set_byte(b,16,61)+buf_set_byte(b,17,0)) & 0 in
  17 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_reuse(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,114)+buf_set_byte(b,2,101)+buf_set_byte(b,3,117)) & 0 in
  let _1 = (buf_set_byte(b,4,115)+buf_set_byte(b,5,101)+buf_set_byte(b,6,61)+buf_set_byte(b,7,0)) & 0 in
  7 + ((_0+_1) & 0);
effect(mmap)
fn lit_file_eq(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,102)+buf_set_byte(b,2,105)+buf_set_byte(b,3,108)) & 0 in
  let _1 = (buf_set_byte(b,4,101)+buf_set_byte(b,5,61)+buf_set_byte(b,6,0)) & 0 in
  6 + ((_0+_1) & 0);
effect(mmap)
fn lit_colon(b:int) -> int =
  let _0 = (buf_set_byte(b,0,58)+buf_set_byte(b,1,0)) & 0 in
  1 + ((_0) & 0);
effect(mmap)
fn lit_j_open(b:int) -> int =
  let _0 = (buf_set_byte(b,0,123)+buf_set_byte(b,1,34)+buf_set_byte(b,2,104)+buf_set_byte(b,3,105)) & 0 in
  let _1 = (buf_set_byte(b,4,110)+buf_set_byte(b,5,116)+buf_set_byte(b,6,115)+buf_set_byte(b,7,34)) & 0 in
  let _2 = (buf_set_byte(b,8,58)+buf_set_byte(b,9,91)+buf_set_byte(b,10,0)) & 0 in
  10 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_j_close_fail(b:int) -> int =
  let _0 = wr64(b, 0, 8463496752511724637) in
  let _1 = wr64(b, 8, 5496996589660152435) in
  let _2 = wr64(b, 16, 7738140083766832162) in
  let _3 = (buf_set_byte(b,24,101)+buf_set_byte(b,25,100)+buf_set_byte(b,26,34)+buf_set_byte(b,27,58)+buf_set_byte(b,28,0)) & 0 in
  28 + ((_0+_1+_2+_3) & 0);
effect(mmap)
fn lit_j_close_pass(b:int) -> int =
  let _0 = wr64(b, 0, 8463496752511724637) in
  let _1 = wr64(b, 8, 6004214540642427507) in
  let _2 = wr64(b, 16, 7738140083766832162) in
  let _3 = (buf_set_byte(b,24,101)+buf_set_byte(b,25,100)+buf_set_byte(b,26,34)+buf_set_byte(b,27,58)+buf_set_byte(b,28,0)) & 0 in
  28 + ((_0+_1+_2+_3) & 0);
effect(mmap)
fn lit_j_hcnt(b:int) -> int =
  let _0 = (buf_set_byte(b,0,44)+buf_set_byte(b,1,34)+buf_set_byte(b,2,104)+buf_set_byte(b,3,105)) & 0 in
  let _1 = (buf_set_byte(b,4,110)+buf_set_byte(b,5,116)+buf_set_byte(b,6,95)+buf_set_byte(b,7,99)) & 0 in
  let _2 = (buf_set_byte(b,8,111)+buf_set_byte(b,9,117)+buf_set_byte(b,10,110)+buf_set_byte(b,11,116)) & 0 in
  let _3 = (buf_set_byte(b,12,34)+buf_set_byte(b,13,58)+buf_set_byte(b,14,0)) & 0 in
  14 + ((_0+_1+_2+_3) & 0);
effect(mmap)
fn lit_j_ient(b:int) -> int =
  let _0 = wr64(b, 0, 6879359912831951404) in
  let _1 = wr64(b, 8, 2482439323177479781) in
  let _2 = (buf_set_byte(b,16,58)+buf_set_byte(b,17,0)) & 0 in
  17 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_j_end(b:int) -> int =
  let _0 = wr64(b, 0, 7809082816003187244) in
  let _1 = wr64(b, 8, 755814438222914153) in
  let _2 = (buf_set_byte(b,16,0)) & 0 in
  16 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_j_abort(b:int) -> int =
  let _0 = (buf_set_byte(b,0,93)+buf_set_byte(b,1,125)+buf_set_byte(b,2,10)+buf_set_byte(b,3,0)) & 0 in
  3 + ((_0) & 0);
effect(mmap)
fn lit_j_fn(b:int) -> int =
  let _0 = (buf_set_byte(b,0,123)+buf_set_byte(b,1,34)+buf_set_byte(b,2,102)+buf_set_byte(b,3,110)) & 0 in
  let _1 = (buf_set_byte(b,4,34)+buf_set_byte(b,5,58)+buf_set_byte(b,6,0)) & 0 in
  6 + ((_0+_1) & 0);
effect(mmap)
fn lit_j_csha(b:int) -> int =
  let _0 = wr64(b, 0, 7597132141291577900) in
  let _1 = wr64(b, 8, 3558240025330868579) in
  let _2 = (buf_set_byte(b,16,54)+buf_set_byte(b,17,34)+buf_set_byte(b,18,58)+buf_set_byte(b,19,34)+buf_set_byte(b,20,0)) & 0 in
  20 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_j_rmod(b:int) -> int =
  let _0 = wr64(b, 0, 7310315698719435810) in
  let _1 = wr64(b, 8, 2478506421389323615) in
  let _2 = (buf_set_byte(b,16,58)+buf_set_byte(b,17,0)) & 0 in
  17 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_j_rfn(b:int) -> int =
  let _0 = (buf_set_byte(b,0,44)+buf_set_byte(b,1,34)+buf_set_byte(b,2,114)+buf_set_byte(b,3,101)) & 0 in
  let _1 = (buf_set_byte(b,4,117)+buf_set_byte(b,5,115)+buf_set_byte(b,6,101)+buf_set_byte(b,7,95)) & 0 in
  let _2 = (buf_set_byte(b,8,102)+buf_set_byte(b,9,110)+buf_set_byte(b,10,34)+buf_set_byte(b,11,58)) & 0 in
  let _3 = (buf_set_byte(b,12,0)) & 0 in
  12 + ((_0+_1+_2+_3) & 0);
effect(mmap)
fn lit_j_file(b:int) -> int =
  let _0 = (buf_set_byte(b,0,44)+buf_set_byte(b,1,34)+buf_set_byte(b,2,102)+buf_set_byte(b,3,105)) & 0 in
  let _1 = (buf_set_byte(b,4,108)+buf_set_byte(b,5,101)+buf_set_byte(b,6,34)+buf_set_byte(b,7,58)) & 0 in
  let _2 = (buf_set_byte(b,8,0)) & 0 in
  8 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_j_rb(b:int) -> int =
  let _0 = (buf_set_byte(b,0,125)+buf_set_byte(b,1,0)) & 0 in
  1 + ((_0) & 0);
effect(mmap)
fn lit_fail_dup(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 4992314263588914245) in
  let _2 = wr64(b, 16, 2327315652143827779) in
  let _3 = wr64(b, 24, 7223050802328331634) in
  let _4 = wr64(b, 32, 7310575174727528565) in
  let _5 = wr64(b, 40, 8462094784745730911) in
  let _6 = wr64(b, 48, 7738140083766715502) in
  let _7 = (buf_set_byte(b,56,101)+buf_set_byte(b,57,100)+buf_set_byte(b,58,61)+buf_set_byte(b,59,0)) & 0 in
  59 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);
effect(mmap)
fn lit_pass_chk(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 4992314263588914245) in
  let _2 = wr64(b, 16, 2329296972264852291) in
  let _3 = wr64(b, 24, 4423772245888165987) in
  let _4 = (buf_set_byte(b,32,0)) & 0 in
  32 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_sp_hints(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,104)+buf_set_byte(b,2,105)+buf_set_byte(b,3,110)) & 0 in
  let _1 = (buf_set_byte(b,4,116)+buf_set_byte(b,5,115)+buf_set_byte(b,6,61)+buf_set_byte(b,7,0)) & 0 in
  7 + ((_0+_1) & 0);
effect(mmap)
fn lit_sp_ient(b:int) -> int =
  let _0 = wr64(b, 0, 7304689497490221344) in
  let _1 = wr64(b, 8, 17296852977349742) in
  15 + ((_0+_1) & 0);
effect(mmap)
fn lit_sp_zlib(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,122)+buf_set_byte(b,2,101)+buf_set_byte(b,3,114)) & 0 in
  let _1 = (buf_set_byte(b,4,111)+buf_set_byte(b,5,95)+buf_set_byte(b,6,108)+buf_set_byte(b,7,105)) & 0 in
  let _2 = (buf_set_byte(b,8,98)+buf_set_byte(b,9,99)+buf_set_byte(b,10,61)+buf_set_byte(b,11,49)) & 0 in
  let _3 = (buf_set_byte(b,12,10)+buf_set_byte(b,13,0)) & 0 in
  13 + ((_0+_1+_2+_3) & 0);
effect(mmap)
fn lit_af_pass(b:int) -> int =
  let _0 = wr64(b, 0, 4926731646333309767) in
  let _1 = wr64(b, 8, 6076835149831816261) in
  let _2 = wr64(b, 16, 5999164403038635599) in
  let _3 = wr64(b, 24, 4427994374934503507) in
  let _4 = (buf_set_byte(b,32,0)) & 0 in
  32 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_sp_checked(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,99)+buf_set_byte(b,2,104)+buf_set_byte(b,3,101)) & 0 in
  let _1 = (buf_set_byte(b,4,99)+buf_set_byte(b,5,107)+buf_set_byte(b,6,101)+buf_set_byte(b,7,100)) & 0 in
  let _2 = (buf_set_byte(b,8,61)+buf_set_byte(b,9,0)) & 0 in
  9 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_sp_fixed(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,102)+buf_set_byte(b,2,105)+buf_set_byte(b,3,120)) & 0 in
  let _1 = (buf_set_byte(b,4,101)+buf_set_byte(b,5,100)+buf_set_byte(b,6,61)+buf_set_byte(b,7,0)) & 0 in
  7 + ((_0+_1) & 0);
effect(mmap)
fn lit_sp_imp(b:int) -> int =
  let _0 = wr64(b, 0, 8319400234613303584) in
  let _1 = wr64(b, 8, 17280360218124639) in
  15 + ((_0+_1) & 0);
effect(mmap)
fn lit_sp_dry(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,100)+buf_set_byte(b,2,114)+buf_set_byte(b,3,121)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,114)+buf_set_byte(b,6,117)+buf_set_byte(b,7,110)) & 0 in
  let _2 = (buf_set_byte(b,8,61)+buf_set_byte(b,9,0)) & 0 in
  9 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_sp_cskip(b:int) -> int =
  let _0 = wr64(b, 0, 8313491476272079648) in
  let _1 = wr64(b, 8, 17280360420239723) in
  15 + ((_0+_1) & 0);
effect(mmap)
fn lit_sp_tskip(b:int) -> int =
  let _0 = wr64(b, 0, 7809639186133316640) in
  let _1 = wr64(b, 8, 7234312004547867487) in
  let _2 = (buf_set_byte(b,16,61)+buf_set_byte(b,17,0)) & 0 in
  17 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_af_plan(b:int) -> int =
  let _0 = wr64(b, 0, 6870321797881156929) in
  let _1 = wr64(b, 8, 4426587772689665104) in
  let _2 = (buf_set_byte(b,16,0)) & 0 in
  16 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_af_appl(b:int) -> int =
  let _0 = wr64(b, 0, 6870321797881156929) in
  let _1 = wr64(b, 8, 2325059488745279553) in
  let _2 = (buf_set_byte(b,16,102)+buf_set_byte(b,17,110)+buf_set_byte(b,18,61)+buf_set_byte(b,19,0)) & 0 in
  19 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_sp_imp_eq(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,105)+buf_set_byte(b,2,109)+buf_set_byte(b,3,112)) & 0 in
  let _1 = (buf_set_byte(b,4,111)+buf_set_byte(b,5,114)+buf_set_byte(b,6,116)+buf_set_byte(b,7,61)) & 0 in
  let _2 = (buf_set_byte(b,8,0)) & 0 in
  8 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_af_suf(b:int) -> int =
  let _0 = (buf_set_byte(b,0,46)+buf_set_byte(b,1,103)+buf_set_byte(b,2,115)+buf_set_byte(b,3,95)) & 0 in
  let _1 = (buf_set_byte(b,4,97)+buf_set_byte(b,5,117)+buf_set_byte(b,6,116)+buf_set_byte(b,7,111)) & 0 in
  let _2 = (buf_set_byte(b,8,102)+buf_set_byte(b,9,105)+buf_set_byte(b,10,120)+buf_set_byte(b,11,0)) & 0 in
  11 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_sem_dup(b:int) -> int =
  let _0 = wr64(b, 0, 4848499168920814931) in
  let _1 = wr64(b, 8, 7018986601880831071) in
  let _2 = (buf_set_byte(b,16,49)+buf_set_byte(b,17,54)+buf_set_byte(b,18,61)+buf_set_byte(b,19,0)) & 0 in
  19 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_sp_first(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,102)+buf_set_byte(b,2,105)+buf_set_byte(b,3,114)) & 0 in
  let _1 = (buf_set_byte(b,4,115)+buf_set_byte(b,5,116)+buf_set_byte(b,6,61)+buf_set_byte(b,7,0)) & 0 in
  7 + ((_0+_1) & 0);
effect(mmap)
fn lit_sp_dup(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,100)+buf_set_byte(b,2,117)+buf_set_byte(b,3,112)) & 0 in
  let _1 = (buf_set_byte(b,4,61)+buf_set_byte(b,5,0)) & 0 in
  5 + ((_0+_1) & 0);
effect(mmap)
fn lit_sem_fail(b:int) -> int =
  let _0 = wr64(b, 0, 5638873168591409991) in
  let _1 = wr64(b, 8, 6144111951598537044) in
  let _2 = wr64(b, 16, 8223656797089971536) in
  let _3 = wr64(b, 24, 8458953544634163557) in
  let _4 = wr64(b, 32, 8675445193474006896) in
  let _5 = wr64(b, 40, 7358992177762231651) in
  let _6 = (buf_set_byte(b,48,105)+buf_set_byte(b,49,108)+buf_set_byte(b,50,101)+buf_set_byte(b,51,115)+buf_set_byte(b,52,61)+buf_set_byte(b,53,0)) & 0 in
  53 + ((_0+_1+_2+_3+_4+_5+_6) & 0);
effect(mmap)
fn lit_sem_pass(b:int) -> int =
  let _0 = wr64(b, 0, 5638873168591409991) in
  let _1 = wr64(b, 8, 6144111951598537044) in
  let _2 = wr64(b, 16, 7358973408166559056) in
  let _3 = (buf_set_byte(b,24,105)+buf_set_byte(b,25,108)+buf_set_byte(b,26,101)+buf_set_byte(b,27,115)+buf_set_byte(b,28,61)+buf_set_byte(b,29,0)) & 0 in
  29 + ((_0+_1+_2+_3) & 0);
effect(mmap)
fn lit_sem_mtgt(b:int) -> int =
  let _0 = wr64(b, 0, 5638873168591409991) in
  let _1 = wr64(b, 8, 6144111951598537044) in
  let _2 = wr64(b, 16, 7863368826900331856) in
  let _3 = wr64(b, 24, 8385534755100390249) in
  let _4 = (buf_set_byte(b,32,97)+buf_set_byte(b,33,114)+buf_set_byte(b,34,103)+buf_set_byte(b,35,101)+buf_set_byte(b,36,116)+buf_set_byte(b,37,61)+buf_set_byte(b,38,0)) & 0 in
  38 + ((_0+_1+_2+_3+_4) & 0);
effect(mmap)
fn lit_sp_fns(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,102)+buf_set_byte(b,2,110)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,61)+buf_set_byte(b,5,0)) & 0 in
  5 + ((_0+_1) & 0);
effect(mmap)
fn lit_sp_dgrp(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,100)+buf_set_byte(b,2,117)+buf_set_byte(b,3,112)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,103)+buf_set_byte(b,6,114)+buf_set_byte(b,7,111)) & 0 in
  let _2 = (buf_set_byte(b,8,117)+buf_set_byte(b,9,112)+buf_set_byte(b,10,115)+buf_set_byte(b,11,61)) & 0 in
  let _3 = (buf_set_byte(b,12,0)) & 0 in
  12 + ((_0+_1+_2+_3) & 0);
effect(mmap)
fn lit_sp_dcnt(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,100)+buf_set_byte(b,2,117)+buf_set_byte(b,3,112)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,99)+buf_set_byte(b,6,111)+buf_set_byte(b,7,117)) & 0 in
  let _2 = (buf_set_byte(b,8,110)+buf_set_byte(b,9,116)+buf_set_byte(b,10,61)+buf_set_byte(b,11,0)) & 0 in
  11 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_sp_mdup(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,109)+buf_set_byte(b,2,97)+buf_set_byte(b,3,120)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,100)+buf_set_byte(b,6,117)+buf_set_byte(b,7,112)) & 0 in
  let _2 = (buf_set_byte(b,8,115)+buf_set_byte(b,9,61)+buf_set_byte(b,10,0)) & 0 in
  10 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_sp_anorm(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,97)+buf_set_byte(b,2,108)+buf_set_byte(b,3,112)) & 0 in
  let _1 = (buf_set_byte(b,4,104)+buf_set_byte(b,5,97)+buf_set_byte(b,6,95)+buf_set_byte(b,7,110)) & 0 in
  let _2 = (buf_set_byte(b,8,111)+buf_set_byte(b,9,114)+buf_set_byte(b,10,109)+buf_set_byte(b,11,61)) & 0 in
  let _3 = (buf_set_byte(b,12,49)+buf_set_byte(b,13,0)) & 0 in
  13 + ((_0+_1+_2+_3) & 0);
effect(mmap)
fn lit_import_pfx(b:int) -> int =
  let _0 = (buf_set_byte(b,0,105)+buf_set_byte(b,1,109)+buf_set_byte(b,2,112)+buf_set_byte(b,3,111)) & 0 in
  let _1 = (buf_set_byte(b,4,114)+buf_set_byte(b,5,116)+buf_set_byte(b,6,32)+buf_set_byte(b,7,0)) & 0 in
  7 + ((_0+_1) & 0);
effect(mmap)
fn lit_fn_pfx(b:int) -> int =
  let _0 = (buf_set_byte(b,0,102)+buf_set_byte(b,1,110)+buf_set_byte(b,2,32)+buf_set_byte(b,3,0)) & 0 in
  3 + ((_0) & 0);
effect(mmap)
fn lit_arrow_sp(b:int) -> int =
  let _0 = (buf_set_byte(b,0,41)+buf_set_byte(b,1,32)+buf_set_byte(b,2,45)+buf_set_byte(b,3,62)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,0)) & 0 in
  5 + ((_0+_1) & 0);
effect(mmap)
fn lit_eq_sp(b:int) -> int =
  let _0 = (buf_set_byte(b,0,32)+buf_set_byte(b,1,61)+buf_set_byte(b,2,32)+buf_set_byte(b,3,0)) & 0 in
  3 + ((_0) & 0);
effect(mmap)
fn lit_ints_get(b:int) -> int =
  let _0 = (buf_set_byte(b,0,105)+buf_set_byte(b,1,110)+buf_set_byte(b,2,116)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,103)+buf_set_byte(b,6,101)+buf_set_byte(b,7,116)) & 0 in
  let _2 = (buf_set_byte(b,8,40)+buf_set_byte(b,9,0)) & 0 in
  9 + ((_0+_1+_2) & 0);
effect(mmap)
fn lit_true(b:int) -> int =
  let _0 = (buf_set_byte(b,0,116)+buf_set_byte(b,1,114)+buf_set_byte(b,2,117)+buf_set_byte(b,3,101)) & 0 in
  let _1 = (buf_set_byte(b,4,0)) & 0 in
  4 + ((_0+_1) & 0);
effect(mmap)
fn lit_false(b:int) -> int =
  let _0 = (buf_set_byte(b,0,102)+buf_set_byte(b,1,97)+buf_set_byte(b,2,108)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,101)+buf_set_byte(b,5,0)) & 0 in
  5 + ((_0+_1) & 0);
effect(mmap)
fn lit_t10_sp(b:int) -> int =
  let _0 = (buf_set_byte(b,0,49)+buf_set_byte(b,1,32)+buf_set_byte(b,2,58)+buf_set_byte(b,3,32)) & 0 in
  let _1 = (buf_set_byte(b,4,48)+buf_set_byte(b,5,0)) & 0 in
  5 + ((_0+_1) & 0);
effect(mmap)
fn lit_t01_sp(b:int) -> int =
  let _0 = (buf_set_byte(b,0,48)+buf_set_byte(b,1,32)+buf_set_byte(b,2,58)+buf_set_byte(b,3,32)) & 0 in
  let _1 = (buf_set_byte(b,4,49)+buf_set_byte(b,5,0)) & 0 in
  5 + ((_0+_1) & 0);
effect(mmap)
fn lit_t10(b:int) -> int =
  let _0 = (buf_set_byte(b,0,49)+buf_set_byte(b,1,58)+buf_set_byte(b,2,48)+buf_set_byte(b,3,0)) & 0 in
  3 + ((_0) & 0);
effect(mmap)
fn lit_t01(b:int) -> int =
  let _0 = (buf_set_byte(b,0,48)+buf_set_byte(b,1,58)+buf_set_byte(b,2,49)+buf_set_byte(b,3,0)) & 0 in
  3 + ((_0) & 0);
effect(mmap)
fn eq_strict(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==116 && buf_byte(p,4)==114 && buf_byte(p,5)==105 && buf_byte(p,6)==99 && buf_byte(p,7)==116 && buf_byte(p,8)==0) ? 1 : 0;
effect(mmap)
fn eq_json(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==106 && buf_byte(p,3)==115 && buf_byte(p,4)==111 && buf_byte(p,5)==110 && buf_byte(p,6)==0) ? 1 : 0;
effect(mmap)
fn eq_emit_index(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==101 && buf_byte(p,3)==109 && buf_byte(p,4)==105 && buf_byte(p,5)==116 && buf_byte(p,6)==45 && buf_byte(p,7)==105 && buf_byte(p,8)==110 && buf_byte(p,9)==100 && buf_byte(p,10)==101 && buf_byte(p,11)==120 && buf_byte(p,12)==0) ? 1 : 0;
effect(mmap)
fn eq_autofix(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==97 && buf_byte(p,3)==117 && buf_byte(p,4)==116 && buf_byte(p,5)==111 && buf_byte(p,6)==102 && buf_byte(p,7)==105 && buf_byte(p,8)==120 && buf_byte(p,9)==0) ? 1 : 0;
effect(mmap)
fn eq_dry_run(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==100 && buf_byte(p,3)==114 && buf_byte(p,4)==121 && buf_byte(p,5)==45 && buf_byte(p,6)==114 && buf_byte(p,7)==117 && buf_byte(p,8)==110 && buf_byte(p,9)==0) ? 1 : 0;
effect(mmap)
fn eq_alpha_dups(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==97 && buf_byte(p,3)==108 && buf_byte(p,4)==112 && buf_byte(p,5)==104 && buf_byte(p,6)==97 && buf_byte(p,7)==45 && buf_byte(p,8)==100 && buf_byte(p,9)==117 && buf_byte(p,10)==112 && buf_byte(p,11)==115 && buf_byte(p,12)==0) ? 1 : 0;
effect(mmap)
fn eq_skip_const(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==107 && buf_byte(p,4)==105 && buf_byte(p,5)==112 && buf_byte(p,6)==45 && buf_byte(p,7)==99 && buf_byte(p,8)==111 && buf_byte(p,9)==110 && buf_byte(p,10)==115 && buf_byte(p,11)==116 && buf_byte(p,12)==0) ? 1 : 0;
effect(mmap)
fn eq_skip_trivial(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==107 && buf_byte(p,4)==105 && buf_byte(p,5)==112 && buf_byte(p,6)==45 && buf_byte(p,7)==116 && buf_byte(p,8)==114 && buf_byte(p,9)==105 && buf_byte(p,10)==118 && buf_byte(p,11)==105 && buf_byte(p,12)==97 && buf_byte(p,13)==108 && buf_byte(p,14)==0) ? 1 : 0;
effect(mmap)
fn eq_quiet(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==113 && buf_byte(p,3)==117 && buf_byte(p,4)==105 && buf_byte(p,5)==101 && buf_byte(p,6)==116 && buf_byte(p,7)==0) ? 1 : 0;
effect(mmap)
fn eq_max_dups(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==109 && buf_byte(p,3)==97 && buf_byte(p,4)==120 && buf_byte(p,5)==45 && buf_byte(p,6)==100 && buf_byte(p,7)==117 && buf_byte(p,8)==112 && buf_byte(p,9)==115 && buf_byte(p,10)==0) ? 1 : 0;
effect(mmap)
fn eq_index(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==105 && buf_byte(p,3)==110 && buf_byte(p,4)==100 && buf_byte(p,5)==101 && buf_byte(p,6)==120 && buf_byte(p,7)==0) ? 1 : 0;
effect(mmap)
fn eq_h(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==104 && buf_byte(p,2)==0) ? 1 : 0;
effect(mmap)
fn eq_help(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==104 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==112 && buf_byte(p,6)==0) ? 1 : 0;
effect(mmap)
fn sha_init_k(a:int) -> int =
  let _0 = (wr32(a,8586240,1116352408)+wr32(a,8586244,1899447441)+wr32(a,8586248,3049323471)+wr32(a,8586252,3921009573)) & 0 in
  let _1 = (wr32(a,8586256,961987163)+wr32(a,8586260,1508970993)+wr32(a,8586264,2453635748)+wr32(a,8586268,2870763221)) & 0 in
  let _2 = (wr32(a,8586272,3624381080)+wr32(a,8586276,310598401)+wr32(a,8586280,607225278)+wr32(a,8586284,1426881987)) & 0 in
  let _3 = (wr32(a,8586288,1925078388)+wr32(a,8586292,2162078206)+wr32(a,8586296,2614888103)+wr32(a,8586300,3248222580)) & 0 in
  let _4 = (wr32(a,8586304,3835390401)+wr32(a,8586308,4022224774)+wr32(a,8586312,264347078)+wr32(a,8586316,604807628)) & 0 in
  let _5 = (wr32(a,8586320,770255983)+wr32(a,8586324,1249150122)+wr32(a,8586328,1555081692)+wr32(a,8586332,1996064986)) & 0 in
  let _6 = (wr32(a,8586336,2554220882)+wr32(a,8586340,2821834349)+wr32(a,8586344,2952996808)+wr32(a,8586348,3210313671)) & 0 in
  let _7 = (wr32(a,8586352,3336571891)+wr32(a,8586356,3584528711)+wr32(a,8586360,113926993)+wr32(a,8586364,338241895)) & 0 in
  let _8 = (wr32(a,8586368,666307205)+wr32(a,8586372,773529912)+wr32(a,8586376,1294757372)+wr32(a,8586380,1396182291)) & 0 in
  let _9 = (wr32(a,8586384,1695183700)+wr32(a,8586388,1986661051)+wr32(a,8586392,2177026350)+wr32(a,8586396,2456956037)) & 0 in
  let _10 = (wr32(a,8586400,2730485921)+wr32(a,8586404,2820302411)+wr32(a,8586408,3259730800)+wr32(a,8586412,3345764771)) & 0 in
  let _11 = (wr32(a,8586416,3516065817)+wr32(a,8586420,3600352804)+wr32(a,8586424,4094571909)+wr32(a,8586428,275423344)) & 0 in
  let _12 = (wr32(a,8586432,430227734)+wr32(a,8586436,506948616)+wr32(a,8586440,659060556)+wr32(a,8586444,883997877)) & 0 in
  let _13 = (wr32(a,8586448,958139571)+wr32(a,8586452,1322822218)+wr32(a,8586456,1537002063)+wr32(a,8586460,1747873779)) & 0 in
  let _14 = (wr32(a,8586464,1955562222)+wr32(a,8586468,2024104815)+wr32(a,8586472,2227730452)+wr32(a,8586476,2361852424)) & 0 in
  let _15 = (wr32(a,8586480,2428436474)+wr32(a,8586484,2756734187)+wr32(a,8586488,3204031479)+wr32(a,8586492,3329325298)) & 0 in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) & 0;

// IO helpers
effect(write)
fn wr_all_step(st:int, i:int, fd:int, p:int, n:int) -> int =
  st < 0 || st >= n ? st :
  let k = fx_write(fd, p + st, n - st) in
  k <= 0 ? (0 - 1) : (st + k);

effect(write)
fn write_all(fd:int, p:int, n:int) -> int =
  n <= 0 ? 0 :
  (let r = iterate(wr_all_step, 64, 0, fd, p, n) in r == n ? 0 : (0 - 1));

effect(write, mmap)
fn write_cstr(fd:int, p:int) -> int = write_all(fd, p, cstrlen(p));

effect(mmap)
fn u64_rev_step(st:int, i:int, b:int) -> int =
  let v = (st >> 8) in
  let cnt = st & 255 in
  v == 0 ? st :
  let _0 = buf_set_byte(b, cnt, 48 + (v % 10)) in
  ((v / 10) << 8) | ((cnt + 1) + (_0 & 0));

effect(mmap)
fn rev_step(st:int, i:int, b:int, cnt:int) -> int =
  let j = cnt - 1 - i in
  let t = buf_byte(b, i) in
  let _0 = buf_set_byte(b, i, buf_byte(b, j)) in
  let _1 = buf_set_byte(b, j, t) in
  (_0 + _1) & 0;

effect(mmap)
fn wr_u64_fmt(b:int, v:int) -> int =
  v == 0 ? (let _0 = buf_set_byte(b, 0, 48) in 1 + (_0 & 0)) :
  let r = iterate(u64_rev_step, 24, v << 8, b) in
  let cnt = r & 255 in
  let _rv = iterate(rev_step, cnt >> 1, 0, b, cnt) in
  cnt + (_rv & 0);

effect(write, mmap)
fn write_u64(fd:int, a:int, v:int) -> int =
  let b = a + a_scratch() + 4096 in
  let n = wr_u64_fmt(b, v) in
  write_all(fd, b, n);

effect(write, mmap)
fn wr_json_esc_step(st:int, i:int, fd:int, s:int, b:int) -> int =
  let c = buf_byte(s, i) in
  c == 34 ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,34) in write_all(fd, b, 2) + (_0 & 0)) :
  c == 92 ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,92) in write_all(fd, b, 2) + (_0 & 0)) :
  c == 10 ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,110) in write_all(fd, b, 2) + (_0 & 0)) :
  c == 13 ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,114) in write_all(fd, b, 2) + (_0 & 0)) :
  c == 9  ? (let _0 = buf_set_byte(b,0,92)+buf_set_byte(b,1,116) in write_all(fd, b, 2) + (_0 & 0)) :
  (let _0 = buf_set_byte(b, 0, c) in write_all(fd, b, 1) + (_0 & 0));

effect(write, mmap)
fn write_json_esc(fd:int, a:int, s:int, n:int) -> int =
  let b = a + a_scratch() + 4096 in
  let _q0 = buf_set_byte(b, 0, 34) in
  let _w0 = write_all(fd, b + (_q0 & 0), 1) in
  let _m = iterate(wr_json_esc_step, n, 0, fd, s + (_w0 & 0), b + 8) in
  let _q1 = buf_set_byte(b + (_m & 0), 0, 34) in
  let _w1 = write_all(fd, b + (_q1 & 0), 1) in
  (_q0 + _w0 + _m + _q1 + _w1) & 0;

// File reading
effect(read)
fn rd_all_step(st:int, i:int, fd:int, buf:int, cap:int) -> int =
  (st >> 60) != 0 ? st :
  let tot = st & 16777215 in
  tot >= cap ? ((2 << 60) | tot) :
  let k = fx_read(fd, buf + tot, cap - tot) in
  k < 0 ? (3 << 60) :
  k == 0 ? ((1 << 60) | tot) :
  (tot + k);

effect(openat, read, close, mmap)
fn read_entire_file(path:int, buf:int, cap:int) -> int =
  let fd = fx_open_ro(path) in
  fd < 0 ? (0 - 1) :
  let r = iterate(rd_all_step, 4096, 0, fd, buf, cap) in
  let _cl = fx_close(fd) in
  let tag = (r >> 60) & 15 in
  let tot = r & 16777215 in
  tag == 1 ? (let _z = buf_set_byte(buf, tot, 0) in tot + (_z & 0) + (_cl & 0)) :
  (0 - 1) + (_cl & 0);

// SHA-256 (FIPS 180-4) using arena a_sha_state + a_sha_k
fn rotr32(x:int, k:int) -> int =
  let u = x & 4294967295 in
  ((u >> k) | (u << (32 - k))) & 4294967295;

effect(mmap)
fn sha_init(a:int) -> int =
  let s = a + a_sha_state() in
  let _0 = wr32(s,0,1779033703)+wr32(s,4,3144134277)+wr32(s,8,1013904242)+wr32(s,12,2773480762) in
  let _1 = wr32(s,16,1359893119)+wr32(s,20,2600822924)+wr32(s,24,528734635)+wr32(s,28,1541459225) in
  let _2 = wr64(s,640,0)+wr64(s,648,0) in
  (_0 + _1 + _2) & 0;

effect(mmap)
fn sha_load_w_step(st:int, i:int, s:int, blk:int) -> int =
  wr32(s, 96 + i * 4, rd32_be(blk, i * 4)) & 0;

effect(mmap)
fn sha_ext_w_step(st:int, i:int, s:int) -> int =
  let k = i + 16 in
  let w15 = rd32(s, 96 + (k - 15) * 4) in
  let w2 = rd32(s, 96 + (k - 2) * 4) in
  let s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3)) & 4294967295 in
  let s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10)) & 4294967295 in
  let v = (rd32(s, 96 + (k - 16) * 4) + s0 + rd32(s, 96 + (k - 7) * 4) + s1) & 4294967295 in
  wr32(s, 96 + k * 4, v) & 0;

effect(mmap)
fn sha_rnd_step(st:int, i:int, s:int, ka:int) -> int =
  let a0 = rd32(s, 360) in
  let b0 = rd32(s, 364) in
  let c0 = rd32(s, 368) in
  let d0 = rd32(s, 372) in
  let e0 = rd32(s, 376) in
  let f0 = rd32(s, 380) in
  let g0 = rd32(s, 384) in
  let h0 = rd32(s, 388) in
  let S1 = (rotr32(e0, 6) ^ rotr32(e0, 11) ^ rotr32(e0, 25)) & 4294967295 in
  let ch = ((e0 & f0) ^ ((e0 ^ 4294967295) & g0)) & 4294967295 in
  let t1 = (h0 + S1 + ch + rd32(ka, i * 4) + rd32(s, 96 + i * 4)) & 4294967295 in
  let S0 = (rotr32(a0, 2) ^ rotr32(a0, 13) ^ rotr32(a0, 22)) & 4294967295 in
  let maj = ((a0 & b0) ^ (a0 & c0) ^ (b0 & c0)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let _0 = wr32(s,388,g0)+wr32(s,384,f0)+wr32(s,380,e0)+wr32(s,376,(d0+t1)&4294967295) in
  let _1 = wr32(s,372,c0)+wr32(s,368,b0)+wr32(s,364,a0)+wr32(s,360,(t1+t2)&4294967295) in
  (_0 + _1) & 0;

effect(mmap)
fn sha_compress(a:int, blk:int) -> int =
  let s = a + a_sha_state() in
  let ka = a + a_sha_k() in
  let _lw = iterate(sha_load_w_step, 16, 0, s, blk) in
  let _ew = iterate(sha_ext_w_step, 48, 0, s + (_lw & 0)) in
  let s1 = s + (_ew & 0) in
  let _cp = (wr32(s1,360,rd32(s1,0))+wr32(s1,364,rd32(s1,4))+wr32(s1,368,rd32(s1,8))+wr32(s1,372,rd32(s1,12))+
             wr32(s1,376,rd32(s1,16))+wr32(s1,380,rd32(s1,20))+wr32(s1,384,rd32(s1,24))+wr32(s1,388,rd32(s1,28))) & 0 in
  let _rn = iterate(sha_rnd_step, 64, 0, s + (_cp & 0), ka) in
  let s2 = s + (_rn & 0) in
  let _ad = (wr32(s2,0,(rd32(s2,0)+rd32(s2,360))&4294967295)+
             wr32(s,4,(rd32(s,4)+rd32(s,364))&4294967295)+
             wr32(s,8,(rd32(s,8)+rd32(s,368))&4294967295)+
             wr32(s,12,(rd32(s,12)+rd32(s,372))&4294967295)+
             wr32(s,16,(rd32(s,16)+rd32(s,376))&4294967295)+
             wr32(s,20,(rd32(s,20)+rd32(s,380))&4294967295)+
             wr32(s,24,(rd32(s,24)+rd32(s,384))&4294967295)+
             wr32(s,28,(rd32(s,28)+rd32(s,388))&4294967295)) & 0 in
  (_lw + _ew + _cp + _rn + _ad) & 0;

effect(mmap)
fn sha_blk_step(st:int, i:int, a:int, data:int) -> int =
  sha_compress(a, data + i * 64) & 0;

fn hex_ch(n:int) -> int = (n < 10) ? (48 + n) : (87 + n);

effect(mmap)
fn sha_hex16_step(st:int, i:int, s:int, out:int) -> int =
  let w = rd32(s, i * 4) in
  let _0 = buf_set_byte(out, i * 8 + 0, hex_ch((w >> 28) & 15)) in
  let _1 = buf_set_byte(out, i * 8 + 1, hex_ch((w >> 24) & 15)) in
  let _2 = buf_set_byte(out, i * 8 + 2, hex_ch((w >> 20) & 15)) in
  let _3 = buf_set_byte(out, i * 8 + 3, hex_ch((w >> 16) & 15)) in
  let _4 = buf_set_byte(out, i * 8 + 4, hex_ch((w >> 12) & 15)) in
  let _5 = buf_set_byte(out, i * 8 + 5, hex_ch((w >> 8) & 15)) in
  let _6 = buf_set_byte(out, i * 8 + 6, hex_ch((w >> 4) & 15)) in
  let _7 = buf_set_byte(out, i * 8 + 7, hex_ch(w & 15)) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
fn zero_step(st:int, i:int, p:int) -> int = buf_set_byte(p, i, 0) & 0;

effect(mmap)
fn sha256_hex16(a:int, data:int, len:int, out:int) -> int =
  let _in = sha_init(a) in
  let s = a + a_sha_state() in
  let nblk = len / 64 in
  let rem = len % 64 in
  let _mb = iterate(sha_blk_step, nblk, 0, a, data) in
  let tb = s + 400 in
  let _cp = memcpy_b(tb, data + nblk * 64, rem) in
  let _80 = buf_set_byte(tb, rem, 128) in
  let zend = (rem < 56) ? 64 : 128 in
  let _z0 = iterate(zero_step, zend - rem - 1, 0, tb + rem + 1) in
  let bitlen = len * 8 in
  let loff = zend - 8 in
  let _l0 = wr32_be(tb, loff, (bitlen >> 32) & 4294967295) in
  let _l1 = wr32_be(tb, loff + 4, bitlen & 4294967295) in
  let _c0 = sha_compress(a, tb) in
  let _c1 = zend == 128 ? sha_compress(a, tb + 64) : 0 in
  let _hx = iterate(sha_hex16_step, 2, 0, s, out) in
  let _zz = buf_set_byte(out, 16, 0) in
  (_in + _mb + _cp + _80 + _z0 + _l0 + _l1 + _c0 + _c1 + _hx + _zz) & 0;

// String scanning helpers
effect(mmap)
fn find_byte_step(st:int, i:int, p:int, ch:int) -> int =
  (st >> 32) != 0 ? st :
  buf_byte(p, i) == ch ? ((1 << 32) | i) : st;

effect(mmap)
fn find_byte(p:int, n:int, ch:int) -> int =
  n <= 0 ? (0 - 1) :
  let r = iterate(find_byte_step, n, 0, p, ch) in
  (r >> 32) != 0 ? (r & 4294967295) : (0 - 1);

effect(mmap)
fn find_sub2_step(st:int, i:int, p:int, c0:int, c1:int) -> int =
  (st >> 32) != 0 ? st :
  (buf_byte(p, i) == c0 && buf_byte(p, i + 1) == c1) ? ((1 << 32) | i) : st;

effect(mmap)
fn find_sub2(p:int, n:int, c0:int, c1:int) -> int =
  n < 2 ? (0 - 1) :
  let r = iterate(find_sub2_step, n - 1, 0, p, c0, c1) in
  (r >> 32) != 0 ? (r & 4294967295) : (0 - 1);

effect(mmap)
fn find_sub3_step(st:int, i:int, p:int, c0:int, c1:int, c2:int) -> int =
  (st >> 32) != 0 ? st :
  (buf_byte(p, i) == c0 && buf_byte(p, i + 1) == c1 && buf_byte(p, i + 2) == c2) ? ((1 << 32) | i) : st;

effect(mmap)
fn find_sub3(p:int, n:int, c0:int, c1:int, c2:int) -> int =
  n < 3 ? (0 - 1) :
  let r = iterate(find_sub3_step, n - 2, 0, p, c0, c1, c2) in
  (r >> 32) != 0 ? (r & 4294967295) : (0 - 1);

effect(mmap)
fn find_body_eq_step(st:int, i:int, p:int, n:int) -> int =
  (st >> 32) != 0 ? st :
  let c = buf_byte(p, i) in
  c != 61 ? st :
  let prev = i > 0 ? buf_byte(p, i - 1) : 0 in
  let next = (i + 1 < n) ? buf_byte(p, i + 1) : 0 in
  (prev == 61 || prev == 33 || prev == 60 || prev == 62 || next == 61) ? st :
  ((1 << 32) | i);

effect(mmap)
fn find_body_eq(p:int, n:int) -> int =
  n <= 0 ? (0 - 1) :
  let r = iterate(find_body_eq_step, n, 0, p, n) in
  (r >> 32) != 0 ? (r & 4294967295) : (0 - 1);

effect(mmap)
fn trim_l_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  buf_byte(p, i) == 32 ? (i + 1) : ((1 << 32) | i);

effect(mmap)
fn trim_l(p:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(trim_l_step, n, 0, p) & 4294967295);

effect(mmap)
fn trim_r_step(st:int, i:int, p:int, n:int) -> int =
  (st >> 32) != 0 ? st :
  let idx = n - 1 - i in
  buf_byte(p, idx) == 32 ? idx : ((1 << 32) | (idx + 1));

effect(mmap)
fn trim_r(p:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(trim_r_step, n, n, p, n) & 4294967295);

// flatten_source: strip // comments and collapse whitespace
effect(mmap)
fn flat_step(st:int, i:int, src:int, dst:int, n:int) -> int =
  let cmt = (st >> 48) & 1 in
  let psp = (st >> 47) & 1 in
  let w = st & 16777215 in
  let c = buf_byte(src, i) in
  cmt != 0 ? (c == 10 ? ((0 << 48) | (psp << 47) | w) : st) :
  (c == 47 && i + 1 < n && buf_byte(src, i + 1) == 47) ? ((1 << 48) | (psp << 47) | w) :
  (c == 13 || c == 10 || c == 9 || c == 32) ?
    (psp != 0 ? st : (let _0 = buf_set_byte(dst, w, 32) in (1 << 47) | ((w + 1) + (_0 & 0)))) :
  (let _0 = buf_set_byte(dst, w, c) in (w + 1) + (_0 & 0));

effect(mmap)
fn flatten_source(src:int, n:int, dst:int) -> int =
  let r = iterate(flat_step, n, 0, src, dst, n) in
  let w = r & 16777215 in
  let _z = buf_set_byte(dst, w, 0) in
  w + (_z & 0);

// Path basename
effect(mmap)
fn slash_step(st:int, i:int, p:int) -> int =
  buf_byte(p, i) == 47 ? (i + 1) : st;

effect(mmap)
fn path_basename(p:int, n:int) -> int =
  p + (n <= 0 ? 0 : iterate(slash_step, n, 0, p));

// Copy non-space bytes
effect(mmap)
fn cpnsp_step(st:int, i:int, src:int, dst:int, cap:int) -> int =
  st >= cap ? st :
  let c = buf_byte(src, i) in
  c == 32 ? st : (let _0 = buf_set_byte(dst, st, c) in (st + 1) + (_0 & 0));

effect(mmap)
fn copy_nospace(src:int, n:int, dst:int, cap:int) -> int =
  n <= 0 ? 0 : iterate(cpnsp_step, n, 0, src, dst, cap);

// Index load & lookup
effect(mmap)
fn load_idx_line(a:int, lp:int, ln:int) -> int =
  let e_cnt = cget(a, 0) in
  (ln <= 0 || buf_byte(lp, 0) == 35 || e_cnt >= max_entries()) ? 0 :
  let t0 = find_byte(lp, ln, 9) in
  t0 != 16 ? 0 :
  let p1 = lp + t0 + 1 in let n1 = ln - t0 - 1 in
  let t1 = find_byte(p1, n1, 9) in
  t1 < 0 ? 0 :
  let p2 = p1 + t1 + 1 in let n2 = n1 - t1 - 1 in
  let t2 = find_byte(p2, n2, 9) in
  t2 < 0 ? 0 :
  let p3 = p2 + t2 + 1 in let n3 = n2 - t2 - 1 in
  let t3 = find_byte(p3, n3, 9) in
  t3 < 0 ? 0 :
  let p4 = p3 + t3 + 1 in let n4 = n3 - t3 - 1 in
  let t4 = find_byte(p4, n4, 9) in
  t4 < 0 ? 0 :
  let p5 = p4 + t4 + 1 in let n5 = n4 - t4 - 1 in
  let t5 = find_byte(p5, n5, 9) in
  let f_len = t5 >= 0 ? t5 : n5 in
  let e = a + a_entries() + e_cnt * 64 in
  let _h = memcpy_b(e, lp, 16) in
  let _m = wr64(e, 16, p1) + wr64(e, 24, t1) in
  let _f = wr64(e, 32, p2) + wr64(e, 40, t2) in
  let _l = wr64(e, 48, p5) + wr64(e, 56, f_len) in
  cset(a, 0, e_cnt + 1) + ((_h + _m + _f + _l) & 0);

effect(mmap)
fn load_idx_step(st:int, i:int, a:int, buf:int, n:int) -> int =
  st >= n ? st :
  let nl = find_byte(buf + st, n - st, 10) in
  let le = nl >= 0 ? (st + nl) : n in
  let cr = (le > st && buf_byte(buf, le - 1) == 13) ? 1 : 0 in
  let _p = load_idx_line(a, buf + st, le - st - cr) in
  (nl >= 0 ? (st + nl + 1) : n) + (_p & 0);

effect(openat, read, close, mmap)
fn load_index(a:int, path:int) -> int =
  let buf = a + a_index_buf() in
  let sz = read_entire_file(path, buf, max_idx()) in
  sz < 0 ? (0 - 1) :
  let _z = cset(a, 0, 0) in
  let _l = iterate(load_idx_step, 16384, 0, a + (_z & 0), buf, sz) in
  (_z + _l) & 0;

effect(mmap)
fn lookup_step(st:int, i:int, a:int, sha:int) -> int =
  st >= 0 ? st :
  (memeq_b(a + a_entries() + i * 64, sha, 16) != 0 ? i : st);

effect(mmap)
fn lookup_sha16(a:int, sha:int) -> int =
  let n = cget(a, 0) in
  n <= 0 ? (0 - 1) : iterate(lookup_step, n, 0 - 1, a, sha);

// emit_index seen table
effect(mmap)
fn seen_find_step(st:int, i:int, a:int, sha:int) -> int =
  st >= 0 ? st :
  (memeq_b(a + a_seen() + i * 160, sha, 16) != 0 ? i : st);

effect(mmap)
fn seen_find(a:int, sha:int) -> int =
  let n = cget(a, 8) in
  n <= 0 ? (0 - 1) : iterate(seen_find_step, n, 0 - 1, a, sha);

effect(mmap)
fn seen_record(a:int, sha:int, base:int, blen:int, fnm:int, fnlen:int) -> int =
  let n = cget(a, 8) in
  n >= max_entries() ? 0 :
  let e = a + a_seen() + n * 160 in
  let _h = memcpy_b(e, sha, 16) in
  let ref = e + 24 in
  let bcap = blen < 64 ? blen : 64 in
  let _b = memcpy_b(ref, base, bcap) in
  let _c = buf_set_byte(ref, bcap, 58) in
  let fcap = fnlen < 68 ? fnlen : 68 in
  let _f = memcpy_b(ref + bcap + 1, fnm, fcap) in
  let rl = bcap + 1 + fcap in
  let _z = buf_set_byte(ref, rl, 0) in
  let _l = wr64(e, 16, rl) in
  cset(a, 8, n + 1) + ((_h + _b + _c + _f + _z + _l) & 0);

// emit_index_file statement processor
effect(write, mmap)
fn emit_stmt(a:int, stmt:int, slen:int, base:int, blen:int, stem_len:int) -> int =
  let fnp = find_sub3(stmt, slen, 102, 110, 32) in
  fnp < 0 ? 0 :
  let rest = stmt + fnp + 3 in let rlen = slen - fnp - 3 in
  let lp = find_byte(rest, rlen, 40) in
  lp < 0 ? 0 :
  let rp_rel = find_byte(rest + lp + 1, rlen - lp - 1, 41) in
  rp_rel < 0 ? 0 :
  let rp = lp + 1 + rp_rel in
  let ar_rel = find_sub2(rest + rp + 1, rlen - rp - 1, 45, 62) in
  ar_rel < 0 ? 0 :
  let ar = rp + 1 + ar_rel in
  let eq_rel = find_byte(rest + ar + 2, rlen - ar - 2, 61) in
  eq_rel < 0 ? 0 :
  let eq = ar + 2 + eq_rel in
  let fnm = a + a_scratch() + 8192 in
  let fn_len = copy_nospace(rest, lp, fnm, 255) in
  let sig = a + a_sig_buf() in
  let _s0 = buf_set_byte(sig, 0, 40) in
  let pn = copy_nospace(rest + lp + 1, rp - lp - 1, sig + 1 + (_s0 & 0), max_sig() - 16) in
  let o1 = 1 + pn in
  let _s1 = buf_set_byte(sig, o1, 41) + buf_set_byte(sig, o1 + 1, 45) + buf_set_byte(sig, o1 + 2, 62) in
  let o2 = o1 + 3 in
  let ret_buf = a + a_scratch() + 8448 in
  let rn = copy_nospace(rest + ar + 2, eq - ar - 2, sig + o2 + (_s1 & 0), max_sig() - o2 - 16) in
  let _rc = memcpy_b(ret_buf, sig + o2, rn < 63 ? rn : 63) in
  let o3 = o2 + rn in
  let _s2 = buf_set_byte(sig + (_rc & 0), o3, 61) in
  let o4 = o3 + 1 in
  let b0 = rest + eq + 1 in
  let b_raw = rlen - eq - 1 in
  let bl0 = trim_l(b0, b_raw) in
  let br0 = trim_r(b0 + bl0, b_raw - bl0) in
  (fn_len == 0 || rn == 0 || br0 == 0 || o4 + br0 >= max_sig()) ? 0 :
  let _bc = memcpy_b(sig + o4 + (_s2 & 0), b0 + bl0, br0) in
  let sig_len = o4 + br0 in
  let sha = a + a_scratch() + 8512 in
  let _sh = sha256_hex16(a, sig + (_bc & 0), sig_len, sha) in
  let si = seen_find(a + (_sh & 0), sha) in
  let _sr = si < 0 ? seen_record(a, sha, base, blen, fnm, fn_len) : 0 in
  let lb = a + a_scratch() + 8544 in
  let _w0 = write_all(1, sha + (_sr & 0), 16) in
  let _w1 = write_all(1, lb + (_w0 & 0), lit_tab_std(lb + (_w0 & 0))) in
  let _w2 = write_all(1, base + (_w1 & 0), stem_len) in
  let _w3 = write_all(1, lb + (_w2 & 0), lit_tab(lb + (_w2 & 0))) in
  let _w4 = write_all(1, fnm + (_w3 & 0), fn_len) in
  let _w5 = write_all(1, lb + (_w4 & 0), lit_tab(lb + (_w4 & 0))) in
  let _w6 = write_all(1, ret_buf + (_w5 & 0), rn < 63 ? rn : 63) in
  let _w7 = write_all(1, lb + (_w6 & 0), lit_tab(lb + (_w6 & 0))) in
  let _w8 = si < 0 ? write_all(1, lb + (_w7 & 0), lit_dash(lb + (_w7 & 0))) :
    (let se = a + a_seen() + si * 160 + (_w7 & 0) in write_all(1, se + 24, rd64(se, 16))) in
  let _w9 = write_all(1, lb + (_w8 & 0), lit_tab(lb + (_w8 & 0))) in
  let _w10 = write_all(1, base + (_w9 & 0), blen) in
  let _w11 = write_all(1, lb + (_w10 & 0), lit_nl(lb + (_w10 & 0))) in
  (_s0 + _s1 + _rc + _s2 + _bc + _sh + _sr + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0;

effect(write, mmap)
fn emit_loop_step(st:int, i:int, a:int, fl:int, flen:int, base:int, blen:int, stem_len:int) -> int =
  st >= flen ? st :
  let sc = find_byte(fl + st, flen - st, 59) in
  let se = sc >= 0 ? (st + sc) : flen in
  let s0 = st + trim_l(fl + st, se - st) in
  let sn = trim_r(fl + s0, se - s0) in
  let _e = sn > 0 ? emit_stmt(a, fl + s0, sn, base, blen, stem_len) : 0 in
  (sc >= 0 ? (st + sc + 1) : flen) + (_e & 0);

effect(openat, read, write, close, mmap)
fn emit_index_file(a:int, path:int) -> int =
  let src = a + a_src_buf() in
  let sz = read_entire_file(path, src, max_src()) in
  sz < 0 ? (0 - 1) :
  let fl = a + a_flat_buf() in
  let flen = flatten_source(src, sz, fl) in
  let plen = cstrlen(path) in
  let base = path_basename(path, plen) in
  let blen = cstrlen(base) in
  let stem_len = (blen > 3 && buf_byte(base,blen-3)==46 && buf_byte(base,blen-2)==103 && buf_byte(base,blen-1)==115) ? (blen - 3) : blen in
  let _r = iterate(emit_loop_step, 16384, 0, a, fl, flen, base, blen, stem_len) in
  _r & 0;

// process_file (default & --json)
effect(write, mmap)
fn proc_stmt(a:int, stmt:int, slen:int, json_mode:int) -> int =
  let fnp = find_sub3(stmt, slen, 102, 110, 32) in
  fnp < 0 ? 0 :
  let rest = stmt + fnp + 3 in let rlen = slen - fnp - 3 in
  let lp = find_byte(rest, rlen, 40) in
  lp < 0 ? 0 :
  let rp_rel = find_byte(rest + lp + 1, rlen - lp - 1, 41) in
  rp_rel < 0 ? 0 :
  let rp = lp + 1 + rp_rel in
  let ar_rel = find_sub2(rest + rp + 1, rlen - rp - 1, 45, 62) in
  ar_rel < 0 ? 0 :
  let ar = rp + 1 + ar_rel in
  let eq_rel = find_byte(rest + ar + 2, rlen - ar - 2, 61) in
  eq_rel < 0 ? 0 :
  let eq = ar + 2 + eq_rel in
  let fnm = a + a_scratch() + 8192 in
  let fn_len = copy_nospace(rest, lp, fnm, 255) in
  let sig = a + a_sig_buf() in
  let _s0 = buf_set_byte(sig, 0, 40) in
  let pn = copy_nospace(rest + lp + 1, rp - lp - 1, sig + 1 + (_s0 & 0), max_sig() - 16) in
  let o1 = 1 + pn in
  let _s1 = buf_set_byte(sig, o1, 41) + buf_set_byte(sig, o1 + 1, 45) + buf_set_byte(sig, o1 + 2, 62) in
  let o2 = o1 + 3 in
  let rn = copy_nospace(rest + ar + 2, eq - ar - 2, sig + o2 + (_s1 & 0), max_sig() - o2 - 16) in
  let o3 = o2 + rn in
  let _s2 = buf_set_byte(sig, o3, 61) in
  let o4 = o3 + 1 in
  let b0 = rest + eq + 1 in
  let b_raw = rlen - eq - 1 in
  let bl0 = trim_l(b0, b_raw) in
  let br0 = trim_r(b0 + bl0, b_raw - bl0) in
  (fn_len == 0 || rn == 0 || br0 == 0 || o4 + br0 >= max_sig()) ? 0 :
  let _bc = memcpy_b(sig + o4 + (_s2 & 0), b0 + bl0, br0) in
  let _ci = cinc(a + (_bc & 0), 24) in
  let sha = a + a_scratch() + 8512 in
  let _sh = sha256_hex16(a + (_ci & 0), sig, o4 + br0, sha) in
  let hi = lookup_sha16(a + (_sh & 0), sha) in
  hi < 0 ? 0 :
  let e = a + a_entries() + hi * 64 in
  let hcnt = cget(a, 32) in
  let lb = a + a_scratch() + 8544 in
  let _out = json_mode != 0 ? (
    let _cm = hcnt > 0 ? (let _x = buf_set_byte(lb, 0, 44) in write_all(1, lb + (_x & 0), 1)) : 0 in
    let _j0a = write_all(1, lb + (_cm & 0), lit_j_fn(lb + (_cm & 0))) in
    let _j0b = write_json_esc(1, a + (_j0a & 0), fnm, fn_len) in
    let _j1a = write_all(1, lb + (_j0b & 0), lit_j_csha(lb + (_j0b & 0))) in
    let _j1b = write_all(1, sha + (_j1a & 0), 16) in
    let _j2a = write_all(1, lb + (_j1b & 0), lit_j_rmod(lb + (_j1b & 0))) in
    let _j2b = write_json_esc(1, a + (_j2a & 0), rd64(e,16), rd64(e,24)) in
    let _j3a = write_all(1, lb + (_j2b & 0), lit_j_rfn(lb + (_j2b & 0))) in
    let _j3b = write_json_esc(1, a + (_j3a & 0), rd64(e,32), rd64(e,40)) in
    let _j4a = write_all(1, lb + (_j3b & 0), lit_j_file(lb + (_j3b & 0))) in
    let _j4b = write_json_esc(1, a + (_j4a & 0), rd64(e,48), rd64(e,56)) in
    let _j5 = write_all(1, lb + (_j4b & 0), lit_j_rb(lb + (_j4b & 0))) in
    _j5 & 0
  ) : (
    let _t0a = write_all(1, lb, lit_hint_pfx(lb)) in
    let _t0b = write_all(1, fnm + (_t0a & 0), fn_len) in
    let _t1a = write_all(1, lb + (_t0b & 0), lit_csha(lb + (_t0b & 0))) in
    let _t1b = write_all(1, sha + (_t1a & 0), 16) in
    let _t2a = write_all(1, lb + (_t1b & 0), lit_reuse(lb + (_t1b & 0))) in
    let _t2b = write_all(1, rd64(e,16) + (_t2a & 0), rd64(e,24)) in
    let _t3a = write_all(1, lb + (_t2b & 0), lit_colon(lb + (_t2b & 0))) in
    let _t3b = write_all(1, rd64(e,32) + (_t3a & 0), rd64(e,40)) in
    let _t4a = write_all(1, lb + (_t3b & 0), lit_file_eq(lb + (_t3b & 0))) in
    let _t4b = write_all(1, rd64(e,48) + (_t4a & 0), rd64(e,56)) in
    let _t5 = write_all(1, lb + (_t4b & 0), lit_nl(lb + (_t4b & 0))) in
    _t5 & 0
  ) in
  let _hi = cinc(a, 32) in
  (_s0 + _s1 + _s2 + _bc + _ci + _sh + _out + _hi) & 0;

effect(write, mmap)
fn proc_loop_step(st:int, i:int, a:int, fl:int, flen:int, json_mode:int) -> int =
  st >= flen ? st :
  let sc = find_byte(fl + st, flen - st, 59) in
  let se = sc >= 0 ? (st + sc) : flen in
  let s0 = st + trim_l(fl + st, se - st) in
  let sn = trim_r(fl + s0, se - s0) in
  let _p = sn > 0 ? proc_stmt(a, fl + s0, sn, json_mode) : 0 in
  (sc >= 0 ? (st + sc + 1) : flen) + (_p & 0);

effect(openat, read, write, close, mmap)
fn process_file(a:int, path:int, json_mode:int) -> int =
  let src = a + a_src_buf() in
  let sz = read_entire_file(path, src, max_src()) in
  sz < 0 ? (0 - 1) :
  let fl = a + a_flat_buf() in
  let flen = flatten_source(src, sz, fl) in
  let _r = iterate(proc_loop_step, 16384, 0, a, fl, flen, json_mode) in
  _r & 0;

// ---- Alpha-renaming deduplication (gs_alpha_dedup.h) ----
effect(mmap)
fn wrap_depth_step(st:int, i:int, p:int) -> int =
  let ok = (st >> 32) & 1 in
  let d = st & 4294967295 in
  ok == 0 ? 0 :
  let c = buf_byte(p, i) in
  c == 40 ? ((1 << 32) | (d + 1)) :
  c == 41 ? (d <= 1 ? 0 : ((1 << 32) | (d - 1))) : st;

effect(mmap)
fn is_const_unwrap_step(st:int, i:int, base:int) -> int =
  let done = (st >> 60) & 1 in
  let s = (st >> 30) & 1073741823 in
  let e = st & 1073741823 in
  (done != 0 || s + 1 >= e || buf_byte(base, s) != 40 || buf_byte(base, e - 1) != 41) ? ((1 << 60) | st) :
  let w = iterate(wrap_depth_step, e - s - 1, (1 << 32), base + s) in
  (w >> 32) == 0 ? ((1 << 60) | st) :
  let s1 = s + 1 + trim_l(base + s + 1, e - s - 2) in
  let e1 = s1 + trim_r(base + s1, (e - 1) - s1) in
  (s1 << 30) | e1;

effect(mmap)
fn all_digits_step(st:int, i:int, p:int) -> int =
  st == 0 ? 0 : is_digit(buf_byte(p, i));

effect(mmap)
fn all_hex_step(st:int, i:int, p:int) -> int =
  st == 0 ? 0 : is_hex(buf_byte(p, i));

effect(mmap)
fn all_bin_step(st:int, i:int, p:int) -> int =
  st == 0 ? 0 : ((buf_byte(p, i) == 48 || buf_byte(p, i) == 49) ? 1 : 0);

effect(mmap)
fn is_const_literal_fn(a:int, b0:int, blen:int) -> int =
  let r = iterate(is_const_unwrap_step, 16, blen, b0) in
  let s = (r >> 30) & 1073741823 in
  let e = r & 1073741823 in
  let n = e - s in
  n <= 0 ? 0 :
  let p = b0 + s in
  let lb = a + a_scratch() + 9000 in
  (n == 4 && memeq_b(p, lb, lit_true(lb)) != 0) ? 1 :
  (n == 5 && memeq_b(p, lb, lit_false(lb)) != 0) ? 1 :
  let q0 = (buf_byte(p, 0) == 45 && n > 1) ? 1 : 0 in
  let q = p + q0 in let qn = n - q0 in
  (qn > 2 && buf_byte(q, 0) == 48 && (buf_byte(q, 1) == 120 || buf_byte(q, 1) == 88)) ?
    iterate(all_hex_step, qn - 2, 1, q + 2) :
  (qn > 2 && buf_byte(q, 0) == 48 && (buf_byte(q, 1) == 98 || buf_byte(q, 1) == 66)) ?
    iterate(all_bin_step, qn - 2, 1, q + 2) :
  qn > 0 ? iterate(all_digits_step, qn, 1, q) : 0;

effect(mmap)
fn has_call_step(st:int, i:int, p:int) -> int =
  st != 0 ? 1 :
  (i > 0 && buf_byte(p, i) == 40 && is_ident_char(buf_byte(p, i - 1)) != 0) ? 1 : 0;

effect(mmap)
fn cnt_q_step(st:int, i:int, p:int) -> int =
  st + (buf_byte(p, i) == 63 ? 1 : 0);

effect(mmap)
fn ident_len_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  is_ident_char(buf_byte(p, i)) != 0 ? (i + 1) : ((1 << 32) | i);

effect(mmap)
fn digit_len_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  is_digit(buf_byte(p, i)) != 0 ? (i + 1) : ((1 << 32) | i);

effect(mmap)
fn ints_get_arg_step(st:int, i:int, p:int, e:int) -> int =
  let bad = (st >> 32) & 1 in
  let pos = (st >> 8) & 16777215 in
  let com = st & 255 in
  bad != 0 ? st :
  let p1 = pos + trim_l(p + pos, e - pos) in
  p1 >= e ? st :
  buf_byte(p, p1) != 44 ? ((1 << 32) | st) :
  let p2 = p1 + 1 + trim_l(p + p1 + 1, e - p1 - 1) in
  let p3 = (p2 < e && buf_byte(p, p2) == 45) ? (p2 + 1) : p2 in
  let dl = iterate(digit_len_step, e - p3, 0, p + p3) & 4294967295 in
  dl == 0 ? ((1 << 32) | st) :
  ((p3 + dl) << 8) | (com + 1);

effect(mmap)
