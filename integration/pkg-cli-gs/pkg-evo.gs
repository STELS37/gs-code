// Consolidated domain module: integration/pkg-cli-gs/pkg-evo.gs

// Pure-GS zero-libc replacement for integration/pkg-cli-gs/gs_pkg_cli.c (B29)
import "std/slice.gs"
import "integration/pkg-cli-gs/pkg_cli_common.gs"
import "integration/pkg-cli-gs/pkg_cli_evo_common.gs"

effect(mmap)

// zero_mem
// copy_mem
// copy_cstr (cap <= 1024)
// load_argv (cap <= 1024)
// st_len (bounded 1024)
// st_eq
// st_starts
// find_sub
// put_u64
// put_hex64
// fnv1a_64
// parse_u64
// has_dotdot
// join_path
// read_file_nofollow
// validate_json_object
// valid_doc_name
// cmd_list
// cmd_docs
// cmd_analyze
// cmd_impact
// cmd_demo
// cmd_test_http
// cmd_bootstrap
// cmd_test
// cmd_selftest
effect(mmap)
fn init_ext2_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 172288, 8246765065116939116) in
  let w1 = bslice_put_u64_le_ret(b, 172296, 5931055038786073199) in
  let w2 = bslice_put_u64_le_ret(b, 172304, 5640002478650908491) in
  let w3 = bslice_put_u64_le_ret(b, 172312, 5138120500396837188) in
  let w4 = bslice_put_u64_le_ret(b, 172320, 8101731827611684425) in
  let w5 = bslice_put_u64_le_ret(b, 172328, 2243106) in
  let w6 = bslice_put_u64_le_ret(b, 172336, 8315180351695760418) in
  let w7 = bslice_put_u64_le_ret(b, 172344, 14882) in
  let w8 = bslice_put_u64_le_ret(b, 172352, 3918467535517131308) in
  let w9 = bslice_put_u64_le_ret(b, 172360, 574235188) in
  let w10 = bslice_put_u64_le_ret(b, 172368, 687394) in
  let w11 = bslice_put_u64_le_ret(b, 172376, 8028075858443859557) in
  let w12 = bslice_put_u64_le_ret(b, 172384, 7310027691115946094) in
  let w13 = bslice_put_u64_le_ret(b, 172392, 7598263538991439934) in
  let w14 = bslice_put_u64_le_ret(b, 172400, 7309971255014487394) in
  let w15 = bslice_put_u64_le_ret(b, 172408, 8316510739580155249) in
  let w16 = bslice_put_u64_le_ret(b, 172416, 8247252535111216751) in
  let w17 = bslice_put_u64_le_ret(b, 172424, 8171062701501210985) in
  let w18 = bslice_put_u64_le_ret(b, 172432, 8030879308286485877) in
  let w19 = bslice_put_u64_le_ret(b, 172440, 8030604370378767982) in
  let w20 = bslice_put_u64_le_ret(b, 172448, 7309971255014420336) in
  let w21 = bslice_put_u64_le_ret(b, 172456, 8316510739580155249) in
  let w22 = bslice_put_u64_le_ret(b, 172464, 8675375974688124527) in
  let w23 = bslice_put_u64_le_ret(b, 172472, 8389754676432758128) in
  let w24 = bslice_put_u64_le_ret(b, 172480, 8315181416903228448) in
  let w25 = bslice_put_u64_le_ret(b, 172488, 2323415882726518388) in
  let w26 = bslice_put_u64_le_ret(b, 172496, 8747795266263195772) in
  let w27 = bslice_put_u64_le_ret(b, 172504, 7598247055058091040) in
  let w28 = bslice_put_u64_le_ret(b, 172512, 4495833971970434413) in
  let w29 = bslice_put_u64_le_ret(b, 172520, 8315178070179666720) in
  let w30 = bslice_put_u64_le_ret(b, 172528, 8314330047391489384) in
  let w31 = bslice_put_u64_le_ret(b, 172536, 7309971255014617701) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool(b:int) -> int =
  let _q0 = init_ext2_pool_0(b) in
  let _q1 = init_ext2_pool_1(b) in
  let _q2 = init_ext2_pool_2(b) in
  let _q3 = init_ext2_pool_3(b) in
  let _q4 = init_ext2_pool_4(b) in
  let _q5 = init_ext2_pool_5(b) in
  let _q6 = init_ext2_pool_6(b) in
  let _q7 = init_ext2_pool_7(b) in
  let _q8 = init_ext2_pool_8(b) in
  let _ht0 = init_help_tail_0(b) in
  let _ht1 = init_help_tail_1(b) in
  let _ht2 = init_help_tail_2(b) in
  let _ht3 = init_help_tail_3(b) in
  let _ht4 = init_help_tail_4(b) in
  let _ht5 = init_help_tail_5(b) in
  let _ht6 = init_help_tail_6(b) in
  let _ht7 = init_help_tail_7(b) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _ht0 + _ht1 + _ht2 + _ht3 + _ht4 + _ht5 + _ht6 + _ht7) != 999999999 ? b : b;

// --- Core runtime link helpers (zero-libc pure-GS) ---
effect(mmap, proc, openat, fstat, read, write, close)
fn exec_pure_gs_elf(b:int, elf_off:int, argc:int, start_idx:int, err_off:int, err_len:int) -> int =
  let cp0 = copy_cstr(b, 180224, elf_off, 1024) in
  cp0 < 0 ? (put_e(b, err_off, err_len) != 999999999 ? 127 : 127) : (
    has_dotdot(b, 180224) != 0 ? (put_e(b, err_off, err_len) != 999999999 ? 127 : 127) : (
      let fd = fx_open_nf(b + 180224) in
      fd < 0 ? (put_e(b, err_off, err_len) != 999999999 ? 127 : 127) : (
        let z4 = zero_mem(b, 197000, 144) in
        let fs = fx_fstat(fd, z4 + 197000) in
        fs < 0 ? ((fx_close(fd) + put_e(b, err_off, err_len)) != 999999999 ? 127 : 127) : (
          let sm = buf_byte(z4, 197024) | (buf_byte(z4, 197025) << 8) | (buf_byte(z4, 197026) << 16) | (buf_byte(z4, 197027) << 24) in
          (sm & 61440) != 32768 ? ((fx_close(fd) + put_e(b, err_off, err_len)) != 999999999 ? 127 : 127) : (
            let z5 = zero_mem(z4, 197152, 4) in
            let r = fx_read(fd, z5 + 197152, 4) in
            let cl = r != 999999999 ? fx_close(fd) : (0 - 1) in
            (cl != 999999999 && (r != 4 || buf_byte(z5, 197152) != 127 || buf_byte(z5, 197152 + 1) != 69 || buf_byte(z5, 197152 + 2) != 76 || buf_byte(z5, 197152 + 3) != 70)) ? (
              put_e(b, err_off, err_len) != 999999999 ? 127 : 127
            ) : (
              let n_extra = argc > start_idx ? (argc - start_idx) : 0 in
              let n_cap = n_extra > 14 ? 14 : n_extra in
              let s0 = bslice_put_u64_le_ret(z5, 198000, start_idx) in
              let s1 = bslice_put_u64_le_ret(s0, 198008, start_idx + n_cap) in
              let s2 = bslice_put_u64_le_ret(s1, 196608, s1 + 180224) in
              let s3 = iterate(step_copy_shifted_argv, n_cap, s2) in
              let s4 = bslice_put_u64_le_ret(s3, 196608 + (n_cap + 1) * 8, 0) in
              let s5 = bslice_put_u64_le_ret(s4, 196800, 0) in
              let ex = fx_execve(s5 + 180224, s5 + 196608, s5 + 196800) in
              (ex + put_e(b, err_off, err_len)) != 999999999 ? 127 : 127
            )
          )
        )
      )
    )
  );


// --- Stateful work / evolution / migration helpers (pure-GS zero-libc) ---
effect(mmap)
fn init_stateful_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 200768, 732998455638177848) in
  let w1 = bslice_put_u64_le_ret(b, 200776, 8316308364994945056) in
  let w2 = bslice_put_u64_le_ret(b, 200784, 3184080370608795497) in
  let w3 = bslice_put_u64_le_ret(b, 200792, 7022360263556866058) in
  let w4 = bslice_put_u64_le_ret(b, 200800, 2308706344191533676) in
  let w5 = bslice_put_u64_le_ret(b, 200808, 7020389940116660768) in
  let w6 = bslice_put_u64_le_ret(b, 200816, 3184080370608073076) in
  let w7 = bslice_put_u64_le_ret(b, 200824, 8232995056196263946) in
  let w8 = bslice_put_u64_le_ret(b, 200832, 3205853888102162789) in
  let w9 = bslice_put_u64_le_ret(b, 200840, 7152131145627344906) in
  let w10 = bslice_put_u64_le_ret(b, 200848, 8872155185475971444) in
  let w11 = bslice_put_u64_le_ret(b, 200856, 7381155835655367805) in
  let w12 = bslice_put_u64_le_ret(b, 200864, 3467835632731386726) in
  let w13 = bslice_put_u64_le_ret(b, 200872, 7882832213675346476) in
  let w14 = bslice_put_u64_le_ret(b, 200880, 4189024327320889697) in
  let w15 = bslice_put_u64_le_ret(b, 200888, 7575652845172305952) in
  let w16 = bslice_put_u64_le_ret(b, 200896, 6566312176346031476) in
  let w17 = bslice_put_u64_le_ret(b, 200904, 7166108953448426589) in
  let w18 = bslice_put_u64_le_ret(b, 200912, 4909521977844527215) in
  let w19 = bslice_put_u64_le_ret(b, 200920, 7358992178064487013) in
  let w20 = bslice_put_u64_le_ret(b, 200928, 2334386829831008114) in
  let w21 = bslice_put_u64_le_ret(b, 200936, 7953674066775469932) in
  let w22 = bslice_put_u64_le_ret(b, 200944, 8390891584407281764) in

  let w23 = bslice_put_u64_le_ret(b, 200952, 7306080452725466213) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_17(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 203264, 2952335894860867) in
  (w0) != 999999999 ? b : b;

effect(mmap)
fn init_stateful_all(b:int) -> int =
  let _s0 = init_stateful_pool_0(b) in
  let _s1 = init_stateful_pool_1(b) in
  let _s2 = init_stateful_pool_2(b) in
  let _s3 = init_stateful_pool_3(b) in
  let _s4 = init_stateful_pool_4(b) in
  let _s5 = init_stateful_pool_5(b) in
  let _s6 = init_stateful_pool_6(b) in
  let _s7 = init_stateful_pool_7(b) in
  let _s8 = init_stateful_pool_8(b) in
  let _s9 = init_stateful_pool_9(b) in
  let _s10 = init_stateful_pool_10(b) in
  let _s11 = init_stateful_pool_11(b) in
  let _s12 = init_stateful_pool_12(b) in
  let _s13 = init_stateful_pool_13(b) in
  let _s14 = init_stateful_pool_14(b) in
  let _s15 = init_stateful_pool_15(b) in
  let _s16 = init_stateful_pool_16(b) in
  let _s17 = init_stateful_pool_17(b) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17) != 999999999 ? b : b;

effect(mmap)
fn step_ev_dir_inner(b:int, step:int) -> int =
  let pos = bslice_get_u64_le(b, 198056) in
  let nread = bslice_get_u64_le(b, 198064) in
  pos >= nread ? b : (
    let reclen = buf_byte(b, 131072 + pos + 16) | (buf_byte(b, 131072 + pos + 17) << 8) in
    let name_off = 131072 + pos + 19 in
    let npos = pos + (reclen > 0 ? reclen : nread) in
    let z0 = bslice_put_u64_le_ret(b, 198056, npos) in
    let c0 = buf_byte(z0, name_off) in
    let c1 = buf_byte(z0, name_off + 1) in
    let c2 = buf_byte(z0, name_off + 2) in
    let is_dot = (c0 == 46 && c1 == 0) ? 1 : 0 in
    let is_dotdot = (c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0 in
    (is_dot == 1 || is_dotdot == 1) ? z0 : bslice_put_u64_le_ret(z0, 198072, bslice_get_u64_le(z0, 198072) + 1)
  );

effect(mmap, openat, close)
fn count_dir_entries(b:int, dir_off:int) -> int =
  let dfd = fx_open_dir(b + dir_off) in
  dfd < 0 ? (0 - 1) : (
    let nread = fx_getdents64(dfd, b + 131072, 16384) in
    let cl = fx_close(dfd) in
    nread < 0 ? (cl != 999999999 ? (0 - 1) : (0 - 1)) : (
      let z0 = bslice_put_u64_le_ret(b, 198056, 0) in
      let z1 = bslice_put_u64_le_ret(z0, 198064, nread) in
      let z2 = bslice_put_u64_le_ret(z1, 198072, 0) in
      let z3 = iterate(step_ev_dir_inner, 512, z2) in
      cl != 999999999 ? bslice_get_u64_le(z3, 198072) : bslice_get_u64_le(z3, 198072)
    )
  );

effect(mmap)
fn is_ev_query_op(b:int) -> int =
  (st_eq(b, 151552, 201896) == 1 || st_eq(b, 151552, 201904) == 1 || st_eq(b, 151552, 201920) == 1 || st_eq(b, 151552, 201928) == 1 || st_eq(b, 151552, 201936) == 1) ? 1 : 0;

effect(mmap)
fn is_ev_known_op(b:int) -> int =
  (st_eq(b, 151552, 201896) == 1 || st_eq(b, 151552, 201904) == 1 || st_eq(b, 151552, 201920) == 1 || st_eq(b, 151552, 201928) == 1 || st_eq(b, 151552, 201936) == 1 || st_eq(b, 151552, 201944) == 1 || st_eq(b, 151552, 201960) == 1 || st_eq(b, 151552, 201968) == 1 || st_eq(b, 151552, 201976) == 1 || st_eq(b, 151552, 201992) == 1 || st_eq(b, 151552, 202000) == 1 || st_eq(b, 151552, 202008) == 1 || st_eq(b, 151552, 202016) == 1 || st_eq(b, 151552, 202024) == 1 || st_eq(b, 151552, 202032) == 1 || st_eq(b, 151552, 202040) == 1 || st_eq(b, 151552, 202048) == 1 || st_eq(b, 151552, 202056) == 1 || st_eq(b, 151552, 202064) == 1 || st_eq(b, 151552, 202072) == 1 || st_eq(b, 151552, 202088) == 1 || st_eq(b, 151552, 202112) == 1 || st_eq(b, 151552, 202128) == 1 || st_eq(b, 151552, 202136) == 1 || st_eq(b, 151552, 202152) == 1 || st_eq(b, 151552, 202160) == 1) ? 1 : 0;

effect(mmap)
fn is_ev_req1_op(b:int) -> int =
  (st_eq(b, 151552, 201944) == 1 || st_eq(b, 151552, 201960) == 1 || st_eq(b, 151552, 201968) == 1 || st_eq(b, 151552, 201976) == 1 || st_eq(b, 151552, 201992) == 1 || st_eq(b, 151552, 202000) == 1 || st_eq(b, 151552, 202008) == 1 || st_eq(b, 151552, 202016) == 1 || st_eq(b, 151552, 202024) == 1 || st_eq(b, 151552, 202032) == 1 || st_eq(b, 151552, 202040) == 1 || st_eq(b, 151552, 202048) == 1 || st_eq(b, 151552, 202056) == 1 || st_eq(b, 151552, 202064) == 1 || st_eq(b, 151552, 202072) == 1 || st_eq(b, 151552, 202088) == 1 || st_eq(b, 151552, 202112) == 1 || st_eq(b, 151552, 202128) == 1 || st_eq(b, 151552, 202136) == 1) ? 1 : 0;


// --- Pure-GS zero-libc Work Store & Schema Engine

effect(openat) fn fx_evj_open_rw(p:int, fl:int, m:int) -> int = sys_openat(0 - 100, p, fl, m);
effect(mkdirat) fn fx_evj_mkdirat(p:int, m:int) -> int = sys_mkdirat(0 - 100, p, m);
effect(fsync) fn fx_evj_fsync(fd:int) -> int = sys_fsync(fd);
effect(rename) fn fx_evj_rename(oldp:int, newp:int) -> int = sys_rename(oldp, newp);
effect(mmap)
fn init_evj_pool_12(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 329984, 8603398620390236271) in
  let w1 = bslice_put_u64_le_ret(b, 329992, 7598539525067465760) in
  let w2 = bslice_put_u64_le_ret(b, 330000, 2338053341641140596) in
  let w3 = bslice_put_u64_le_ret(b, 330008, 7598543892949132656) in
  let w4 = bslice_put_u64_le_ret(b, 330016, 2334397743343300207) in
  let w5 = bslice_put_u64_le_ret(b, 330024, 3342908318323664995) in
  let w6 = bslice_put_u64_le_ret(b, 330032, 175966754) in
  let w7 = bslice_put_u64_le_ret(b, 330040, 7022364309382498939) in
  let w8 = bslice_put_u64_le_ret(b, 330048, 7935940927438419316) in
  let w9 = bslice_put_u64_le_ret(b, 330056, 7020389940116663663) in
  let w10 = bslice_put_u64_le_ret(b, 330064, 7742373267056585076) in
  let w11 = bslice_put_u64_le_ret(b, 330072, 7309942666547571746) in
  let w12 = bslice_put_u64_le_ret(b, 330080, 4189032028197579126) in
  let w13 = bslice_put_u64_le_ret(b, 330088, 32) in
  let w14 = bslice_put_u64_le_ret(b, 330096, 4189021028785791611) in
  let w15 = bslice_put_u64_le_ret(b, 330104, 7598827579867817250) in
  let w16 = bslice_put_u64_le_ret(b, 330112, 2481605587241168495) in
  let w17 = bslice_put_u64_le_ret(b, 330120, 8762) in
  let w18 = bslice_put_u64_le_ret(b, 330128, 8028925695094828066) in
  let w19 = bslice_put_u64_le_ret(b, 330136, 975332449) in
  let w20 = bslice_put_u64_le_ret(b, 330144, 8028077988848345644) in
  let w21 = bslice_put_u64_le_ret(b, 330152, 147004224373) in
  let w22 = bslice_put_u64_le_ret(b, 330160, 8245918730096356386) in
  let w23 = bslice_put_u64_le_ret(b, 330168, 2466321577946466404) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool(b:int) -> int =
  let p0 = init_evj_pool_0(b) in
  let p1 = init_evj_pool_1(b) in
  let p2 = init_evj_pool_2(b) in
  let p3 = init_evj_pool_3(b) in
  let p4 = init_evj_pool_4(b) in
  let p5 = init_evj_pool_5(b) in
  let p6 = init_evj_pool_6(b) in
  let p7 = init_evj_pool_7(b) in
  let p8 = init_evj_pool_8(b) in
  let p9 = init_evj_pool_9(b) in
  let p10 = init_evj_pool_10(b) in
  let p11 = init_evj_pool_11(b) in
  let p12 = init_evj_pool_12(b) in
  let p13 = init_evj_pool_13(b) in
  let p14 = init_evj_pool_14(b) in
  let p15 = init_evj_pool_15(b) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15) != 999999999 ? b : b;

effect(mmap)
fn evj_wr_reset(b:int, dst:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342016, dst) in
  let z1 = bslice_put_u64_le_ret(z0, 342024, 0) in
  bslice_get_u64_le(z1, 342024);

effect(mmap)
fn evj_wr_byte(b:int, c:int) -> int =
  let pos = bslice_get_u64_le(b, 342024) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, c & 255) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b in
  bslice_get_u64_le(z1, 342024);

effect(mmap)
fn step_evj_wr_bytes(b:int, i:int) -> int =
  let pos = bslice_get_u64_le(b, 342024) in
  let c = buf_byte(b, bslice_get_u64_le(b, 342032) + i) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, c) in
  z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b;

effect(mmap)
fn evj_wr_bytes(b:int, src:int, n:int) -> int =
  n <= 0 ? bslice_get_u64_le(b, 342024) : (
    let z0 = bslice_put_u64_le_ret(b, 342032, src) in
    let z1 = iterate(step_evj_wr_bytes, n, z0) in
    bslice_get_u64_le(z1, 342024)
  );

effect(mmap)
fn step_evj_wr_cstr(b:int, i:int) -> int =
  bslice_get_u64_le(b, 342040) != 0 ? b : (
    let c = buf_byte(b, bslice_get_u64_le(b, 342032) + i) in
    c == 0 ? bslice_put_u64_le_ret(b, 342040, 1) : (
      let pos = bslice_get_u64_le(b, 342024) in
      let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, c) in
      z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b
    )
  );

effect(mmap)
fn evj_wr_cstr(b:int, src:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342032, src) in
  let z1 = bslice_put_u64_le_ret(z0, 342040, 0) in
  let z2 = iterate(step_evj_wr_cstr, 1024, z1) in
  bslice_get_u64_le(z2, 342024);

effect(mmap)
fn evj_wr_u64(b:int, v:int) -> int =
  v == 0 ? evj_wr_byte(b, 48) : (
    let z0 = bslice_put_u64_le_ret(b, 157760, v) in
    let z1 = bslice_put_u64_le_ret(z0, 157768, 0) in
    let z2 = iterate(step_digits, 24, z1) in
    let ln = bslice_get_u64_le(z2, 157768) in
    let z3 = iterate(step_rev_digits, ln, z2) in
    evj_wr_bytes(z3, 156880 + 32, ln)
  );

effect(mmap)
fn step_evj_wr_hex64(b:int, i:int) -> int =
  let nib = (bslice_get_u64_le(b, 342144) >> (60 - i * 4)) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  let pos = bslice_get_u64_le(b, 342024) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, ch) in
  z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b;

effect(mmap)
fn evj_wr_hex64(b:int, v:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342144, v) in
  let z1 = iterate(step_evj_wr_hex64, 16, z0) in
  bslice_get_u64_le(z1, 342024);

effect(mmap)
fn step_evj_wr_pad16(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 342136) in
  let d = v % 10 in
  let pos = bslice_get_u64_le(b, 342024) + (15 - i) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, 48 + d) in
  z0 != 999999999 ? bslice_put_u64_le_ret(b, 342136, v / 10) : b;

effect(mmap)
fn evj_wr_pad16(b:int, v:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342136, v) in
  let z1 = iterate(step_evj_wr_pad16, 16, z0) in
  let z2 = bslice_put_u64_le_ret(z1, 342024, bslice_get_u64_le(z1, 342024) + 16) in
  bslice_get_u64_le(z2, 342024);

effect(mmap)
fn evj_build_commits_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327680, 8) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_checkpoints_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327696, 12) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_tmp_commit(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327712, 26) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_commit_path(b:int, store_off:int, rev:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327744, 9) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_pad16(b, rev) : 0 in
  let _4 = _3 != 999999999 ? evj_wr_bytes(b, 327760, 5) : 0 in
  let _5 = _4 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _5;

effect(openat, close)
fn evj_is_dir_nofollow(b:int, path_off:int) -> int =
  let fd = fx_open_dir(b + path_off) in
  fd < 0 ? 0 : (let _c = fx_close(fd) in _c != 999999999 ? 1 : 1);

effect(mmap, openat, write, fsync, rename, unlinkat, close)
fn step_evj_write_loop(b:int, k:int) -> int =
  (bslice_get_u64_le(b, 342128) != 0 || bslice_get_u64_le(b, 342120) >= bslice_get_u64_le(b, 342112)) ? b : (
    let done = bslice_get_u64_le(b, 342120) in
    let rem = bslice_get_u64_le(b, 342112) - done in
    let chunk = rem > 65536 ? 65536 : rem in
    let w = fx_write(bslice_get_u64_le(b, 342104), b + bslice_get_u64_le(b, 342032) + done, chunk) in
    w <= 0 ? bslice_put_u64_le_ret(b, 342128, 1) : bslice_put_u64_le_ret(b, 342120, done + w)
  );

effect(mmap, openat, write, fsync, rename, unlinkat, close)
fn evj_write_file_atomic(b:int, tmp_off:int, dst_off:int, data_off:int, dlen:int) -> int =
  // O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW = 1+64+512+131072 = 131649, mode 0600 = 384
  let fd = fx_evj_open_rw(b + tmp_off, 131649, 384) in
  fd < 0 ? (0 - 1) : (
    let z0 = bslice_put_u64_le_ret(b, 342104, fd) in
    let z1 = bslice_put_u64_le_ret(z0, 342032, data_off) in
    let z2 = bslice_put_u64_le_ret(z1, 342112, dlen) in
    let z3 = bslice_put_u64_le_ret(z2, 342120, 0) in
    let z4 = bslice_put_u64_le_ret(z3, 342128, 0) in
    let z5 = iterate(step_evj_write_loop, 64, z4) in
    let _fs = fx_evj_fsync(fd) in
    let _cl = fx_close(fd) in
    (bslice_get_u64_le(z5, 342128) != 0 || _fs < 0) ? (
      let _u = fx_evj_unlinkat(b + tmp_off) in
      _u != 999999999 ? (0 - 1) : (0 - 1)
    ) : (
      let rn = fx_evj_rename(b + tmp_off, b + dst_off) in
      rn < 0 ? (
        let _u2 = fx_evj_unlinkat(b + tmp_off) in
        _u2 != 999999999 ? (0 - 1) : (0 - 1)
      ) : 0
    )
  );

effect(mmap, openat, fstat, read, close)
fn evj_read_commit(b:int, store_off:int, rev:int, dst_off:int, cap:int) -> int =
  let p_len = evj_build_commit_path(b, store_off, rev, 337920) in
  let sz = read_file_nofollow(b, 337920 + (p_len & 0), dst_off, cap) in
  sz == (0 - 2) ? (0 - 1) : (
    sz < 0 ? (0 - 2) : (
      (validate_json_object(b, dst_off, sz) == 1 &&
       find_sub(b, dst_off, sz, 327768, 25) == 1 &&
       find_sub(b, dst_off, sz, 327800, 18) == 1) ? sz : (0 - 2)
    )
  );

effect(mmap, openat, fstat, read, close)
fn step_evj_scan(b:int, i:int) -> int =
  bslice_get_u64_le(b, 342080) != 0 ? b : (
    let rev = i + 1 in
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz == (0 - 1) ? bslice_put_u64_le_ret(b, 342080, 1) : (
      sz == (0 - 2) ? bslice_put_u64_le_ret(b, 342080, 2) : (
        let h = fnv1a_64(b, 344064, sz) in
        let z0 = bslice_put_u64_le_ret(b, 342048, rev) in
        let z1 = bslice_put_u64_le_ret(z0, 342056, bslice_get_u64_le(z0, 342056) + 1) in
        let z2 = bslice_put_u64_le_ret(z1, 342064, h) in
        bslice_put_u64_le_ret(z2, 342072, sz)
      )
    )
  );

// Returns:
//  -1 = ENOENT / not a directory
//  -2 = corrupt / non-journal non-empty store / symlink
//   0 = empty uninitialized directory
//  >=1 = valid journal with count = return value (max_rev = ret - 1)
effect(mmap, openat, fstat, read, close)
fn evj_scan_store(b:int, store_off:int) -> int =
  let cnt = count_dir_entries(b, store_off) in
  cnt < 0 ? (0 - 1) : (
    cnt == 0 ? 0 : (
      let p_len = evj_build_commits_dir(b, store_off, 335872) in
      evj_is_dir_nofollow(b, 335872 + (p_len & 0)) == 0 ? (0 - 2) : (
        let sz0 = evj_read_commit(b, store_off, 0, 344064, 65536) in
        sz0 < 0 ? (0 - 2) : (
          let h0 = fnv1a_64(b, 344064, sz0) in
          let z0 = bslice_put_u64_le_ret(b, 342048, 0) in
          let z1 = bslice_put_u64_le_ret(z0, 342056, 1) in
          let z2 = bslice_put_u64_le_ret(z1, 342064, h0) in
          let z3 = bslice_put_u64_le_ret(z2, 342072, sz0) in
          let z4 = bslice_put_u64_le_ret(z3, 342080, 0) in
          let z5 = iterate(step_evj_scan, 255, z4) in
          bslice_get_u64_le(z5, 342080) == 2 ? (0 - 2) : bslice_get_u64_le(z5, 342056)
        )
      )
    )
  );

effect(mmap)
fn is_ev_mut_op(b:int) -> int =
  (st_eq(b, 151552, 330512) == 1 ||
   st_eq(b, 151552, 330528) == 1 ||
   st_eq(b, 151552, 330536) == 1 ||
   st_eq(b, 151552, 330544) == 1 ||
   st_eq(b, 151552, 330560) == 1 ||
   st_eq(b, 151552, 330568) == 1 ||
   st_eq(b, 151552, 330576) == 1) ? 1 : 0;

effect(mmap, openat, fstat, read, write, close)
fn step_evj_find_item(b:int, i:int) -> int =
  let rev = i + 1 in
  let max_rev = bslice_get_u64_le(b, 342048) in
  rev > max_rev ? b : (
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz < 0 ? b : (
      let h = fnv1a_64(b, 344064, sz) in
      let em = bslice_get_u64_le(b, 342096) in
      let _p = (em > 0 ? put_s(b, 328464, 1) : 0) +
               put_s(b, 328408, 12) +
               put_u64(b, rev) +
               put_s(b, 328424, 9) +
               put_u64(b, sz) +
               put_s(b, 328440, 12) +
               put_hex64(b, h) +
               put_s(b, 328456, 2) in
      _p != 999999999 ? bslice_put_u64_le_ret(b, 342096, em + 1) : b
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn evj_cmd_query(b:int, argc:int, scan_rc:int) -> int =
  let q_ok = argc == 5 ? (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 0 : (
      has_dotdot(b, 152576) != 0 ? 2 : (
        let qsz = read_file_nofollow(b, 152576, 409600, 65536) in
        qsz < 0 ? 0 : (validate_json_object(b, 409600, qsz) == 1 ? 1 : 0)
      )
    )
  ) : 1 in
  q_ok == 2 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
    q_ok == 0 ? (put_e(b, 328288, 42) != 999999999 ? 1 : 1) : (
      scan_rc <= 1 ? (
        // Empty or rev-0-only store: exact byte-for-byte parity with Node
        (st_eq(b, 151552, 201904) == 1 ? put_s(b, 200200, 441) : (
         st_eq(b, 151552, 201920) == 1 ? put_s(b, 200648, 447) : (
         st_eq(b, 151552, 201928) == 1 ? put_s(b, 201096, 580) : (
         st_eq(b, 151552, 201936) == 1 ? put_s(b, 201680, 53) :
         put_s(b, 200112, 82))))) != 999999999 ? 0 : 1
      ) : (
        let rev = bslice_get_u64_le(b, 342048) in
        st_eq(b, 151552, 201904) == 1 ? (
          let p = put_s(b, 328552, 139) + put_u64(b, rev) +
                  put_s(b, 328696, 21) + put_u64(b, rev) +
                  put_s(b, 328720, 20) + put_u64(b, rev) +
                  put_s(b, 328744, 254) + put_u64(b, rev) +
                  put_s(b, 328544, 3) in
          p != 999999999 ? 0 : 1
        ) : (
          st_eq(b, 151552, 201920) == 1 ? (
            let p = put_s(b, 329000, 142) + put_u64(b, rev) +
                    put_s(b, 329144, 304) in
            p != 999999999 ? 0 : 1
          ) : (
            st_eq(b, 151552, 201928) == 1 ? (
              let p = put_s(b, 329456, 143) + put_u64(b, rev) +
                      put_s(b, 329600, 436) in
              p != 999999999 ? 0 : 1
            ) : (
              st_eq(b, 151552, 201936) == 1 ? (
                let p = put_s(b, 330040, 49) + put_u64(b, rev) +
                        put_s(b, 328544, 3) in
                p != 999999999 ? 0 : 1
              ) : (
                // find: emit commit item summaries
                let z0 = bslice_put_u64_le_ret(b, 342096, 0) in
                let _h = put_s(b, 328392, 14) in
                let z1 = iterate(step_evj_find_item, rev, z0) in
                let em = bslice_get_u64_le(z1, 342096) in
                let _t = put_s(b, 328472, 14) + put_u64(b, em) +
                         put_s(b, 328488, 49) + put_u64(b, rev) +
                         put_s(b, 328544, 3) in
                (_h + _t) != 999999999 ? 0 : 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close)
fn step_evj_get_match(b:int, i:int) -> int =
  bslice_get_u64_le(b, 342152) != 0 ? b : (
    let rev = i + 1 in
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz < 0 ? b : (
      let id_len = st_len(b, 152576) in
      (id_len > 0 && find_sub(b, 344064, sz, 152576, id_len) == 1) ? (
        bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 342152, rev), 342160, sz)
      ) : b
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn evj_cmd_get(b:int, argc:int, scan_rc:int) -> int =
  argc != 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 1 : (
      scan_rc <= 1 ? (
        let e = put_e(b, 328184, 55) +
                put_ecstr(b, 152576) + put_e(b, 172368, 3) in
        e != 999999999 ? 1 : 1
      ) : (
        let max_rev = bslice_get_u64_le(b, 342048) in
        let z0 = bslice_put_u64_le_ret(b, 342152, 0) in
        let z1 = iterate(step_evj_get_match, max_rev, z0) in
        bslice_get_u64_le(z1, 342152) == 0 ? (
          let e = put_e(b, 328184, 55) +
                  put_ecstr(b, 152576) + put_e(b, 172368, 3) in
          e != 999999999 ? 1 : 1
        ) : (

          put_s(b, 344064, bslice_get_u64_le(z1, 342160)) != 999999999 ? 0 : 1
        )
      )
    )
  );

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn evj_ensure_initialized(b:int, store_off:int) -> int =
  let l1 = evj_build_commits_dir(b, store_off, 335872) in
  let m1 = fx_evj_mkdirat(b + 335872 + (l1 & 0), 448) in
  let l2 = evj_build_checkpoints_dir(b, store_off + (m1 & 0), 337920) in
  let m2 = fx_evj_mkdirat(b + 337920 + (l2 & 0), 448) in
  let lt = evj_build_tmp_commit(b, store_off + (m2 & 0), 339968) in
  let lc = evj_build_commit_path(b, store_off + (lt & 0), 0, 337920) in
  evj_write_file_atomic(b, 339968 + (lc & 0), 337920, 327824, 295);

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn evj_cmd_mutate(b:int, argc:int, scan_rc:int) -> int =
  argc != 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 1 : (
      has_dotdot(b, 152576) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
        let rsz = read_file_nofollow(b, 152576, 409600, 32768) in
        rsz < 0 ? (
          let e = put_e(b, 163968, 41) + put_ecstr(b, 152576) + put_e(b, 164016, 2) in
          e != 999999999 ? 1 : 1
        ) : (
          validate_json_object(b, 409600, rsz) == 0 ? (
            put_e(b, 328240, 44) != 999999999 ? 1 : 1
          ) : (
            let init_rc = scan_rc == 0 ? evj_ensure_initialized(b, 150528) : 0 in
            init_rc < 0 ? (put_e(b, 328336, 54) != 999999999 ? 1 : 1) : (
              let next_rev = scan_rc == 0 ? 1 : (bslice_get_u64_le(b, 342048) + 1) in
              let prev_h = scan_rc == 0 ? fnv1a_64(b, 327824, 295) : bslice_get_u64_le(b, 342064) in
              let req_h = fnv1a_64(b, 409600, rsz) in
              let _r0 = evj_wr_reset(b, 344064) in
              let _r1 = _r0 != 999999999 ? evj_wr_bytes(b, 330096, 26) : 0 in
              let _r2 = _r1 != 999999999 ? evj_wr_cstr(b, 151552) : 0 in
              let _r3 = _r2 != 999999999 ? evj_wr_bytes(b, 330128, 12) : 0 in
              let _r4 = _r3 != 999999999 ? evj_wr_bytes(b, 409600, rsz) : 0 in
              let _r5 = _r4 != 999999999 ? evj_wr_bytes(b, 330144, 13) : 0 in
              let _r6 = _r5 != 999999999 ? evj_wr_hex64(b, prev_h) : 0 in
              let _r7 = _r6 != 999999999 ? evj_wr_bytes(b, 330160, 16) : 0 in
              let _r8 = _r7 != 999999999 ? evj_wr_hex64(b, req_h) : 0 in
              let _r9 = _r8 != 999999999 ? evj_wr_bytes(b, 330184, 13) : 0 in
              let _r10 = _r9 != 999999999 ? evj_wr_u64(b, next_rev) : 0 in
              let _r = _r10 != 999999999 ? evj_wr_bytes(b, 330200, 39) : 0 in
              let clen = bslice_get_u64_le(b, 342024 + (_r & 0)) in
              let _tp = evj_build_tmp_commit(b, 150528 + (clen & 0), 339968) in
              let _dp = evj_build_commit_path(b, 150528 + (_tp & 0), next_rev, 337920) in
              let wrc = evj_write_file_atomic(b, 339968 + (_dp & 0), 337920, 344064, clen) in
              wrc < 0 ? (put_e(b, 328336, 54) != 999999999 ? 1 : 1) : (
                let new_h = fnv1a_64(b, 344064, clen) in
                let p = put_s(b, 330240, 56) +
                        put_cstr(b, 151552) +
                        put_s(b, 330304, 13) +
                        put_u64(b, next_rev) +
                        put_s(b, 330320, 35) +
                        put_hex64(b, new_h) +
                        put_s(b, 330360, 3) in
                (_r + p) != 999999999 ? 0 : 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn evj_cmd_retain(b:int, argc:int, scan_rc:int) -> int =
  let apply = argc == 5 ? (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 2 : (st_eq(b, 152576, 330584) == 1 ? 1 : 2)
  ) : (argc == 4 ? 0 : 2) in
  apply == 2 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let rev = scan_rc <= 0 ? 0 : bslice_get_u64_le(b, 342048) in
    let cnt = scan_rc <= 0 ? 0 : scan_rc in
    let p = put_s(b, 330368, 53) +
            (apply == 1 ? put_s(b, 330424, 4) : put_s(b, 330432, 5)) +
            put_s(b, 330440, 12) + put_u64(b, rev) +
            put_s(b, 330456, 11) + put_u64(b, cnt) +
            put_s(b, 330472, 16) in
    p != 999999999 ? 0 : 1
  );

effect(mmap, proc, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn cmd_evolution_store(b:int, argc:int) -> int =
  let l3 = load_argv(b, 3, 151552, 1024) in
  l3 < 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    is_ev_known_op(b) == 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
      has_dotdot(b, 150528) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
        let scan_rc = evj_scan_store(b, 150528) in
        scan_rc == (0 - 1) ? (
          let e = put_e(b, 201840, 53) + put_ecstr(b, 150528) + put_e(b, 172368, 3) in
          e != 999999999 ? 1 : 1
        ) : (
          scan_rc == (0 - 2) ? (
            let e = put_e(b, 328120, 56) + put_ecstr(b, 150528) + put_e(b, 172368, 3) in
            e != 999999999 ? 1 : 1
          ) : (
            is_ev_query_op(b) == 1 ? (
              argc > 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : evj_cmd_query(b, argc, scan_rc)
            ) : (
              st_eq(b, 151552, 330496) == 1 ? evj_cmd_get(b, argc, scan_rc) : (
                st_eq(b, 151552, 330504) == 1 ? evj_cmd_retain(b, argc, scan_rc) : (
                  is_ev_mut_op(b) == 1 ? evj_cmd_mutate(b, argc, scan_rc) : (
                    (is_ev_req1_op(b) == 1 && argc < 5) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
                      (st_eq(b, 151552, 202160) == 1 && argc != 6) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
                        let e = put_e(b, 173216, 85) + put_ecstr(b, 151552) + put_e(b, 172368, 3) in
                        e != 999999999 ? 1 : 1
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, proc, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn cmd_evolution(b:int, argc:int) -> int =
  argc < 3 ? (put_s(b, 172376, 761) != 999999999 ? 0 : 1) : (
    let l2 = load_argv(b, 2, 150528, 1024) in
    l2 < 0 ? 1 : (
      st_eq(b, 150528, 163872) == 1 ? (put_s(b, 172376, 761) != 999999999 ? 0 : 1) : (
        st_eq(b, 150528, 163888) == 1 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
          (st_eq(b, 150528, 173800) == 1 || st_eq(b, 150528, 173816) == 1 || st_eq(b, 150528, 173824) == 1 || st_eq(b, 150528, 173840) == 1 || st_eq(b, 150528, 173864) == 1 || st_eq(b, 150528, 173888) == 1 || st_eq(b, 150528, 173904) == 1 || st_eq(b, 150528, 173920) == 1 || st_eq(b, 150528, 173936) == 1 || st_eq(b, 150528, 173960) == 1 || st_eq(b, 150528, 173984) == 1 || st_eq(b, 150528, 174008) == 1 || st_eq(b, 150528, 174024) == 1 || st_eq(b, 150528, 174040) == 1 || st_eq(b, 150528, 174056) == 1 || st_eq(b, 150528, 174072) == 1 || st_eq(b, 150528, 174088) == 1) ? (
            exec_pure_gs_elf(b, 173144, argc, 2, 173304, 70)
          ) : (
            argc >= 4 ? cmd_evolution_store(b, argc) : (
              put_e(b, 172376, 761) != 999999999 ? 1 : 1
            )
          )
        )
      )
    )
  );



effect(mmap, proc, fs_ro, fs_rw, openat, mkdirat, fstat, getdents64, read, write, fsync, rename, unlinkat, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(786432) in
  b <= 0 ? fx_exit(127) : (
    let _ip0 = init_pool_0(b) in
    let _ip1 = init_pool_1(b) in
    let _is0 = init_stateful_all(b) in
    let _iev = init_evj_pool(b) in
    let _ip2 = init_pool_2(b) in
    let _ip3 = init_pool_3(b) in
    let _ip4 = init_pool_4(b) in
    let _ip5 = init_pool_5(b) in
    let _ip6 = init_pool_6(b) in
    let _ip7 = init_pool_7(b) in
    let _ip8 = init_pool_8(b) in
    let _ip9 = init_pool_9(b) in
    let _ip10 = init_pool_10(b) in
    let _ipe = init_ext_pool(b) in
    let _ipe2 = init_ext2_pool(b) in
    let argc = cli_argc() in
    let rc = (_ip0 + _ip1 + _ip2 + _ip3 + _ip4 + _ip5 + _ip6 + _ip7 + _ip8 + _ip9 + _ip10 + _ipe + _ipe2 + _is0 + _iev) != 999999999 ? cmd_evolution(b, argc) : 127 in
    fx_exit(rc)
  );

