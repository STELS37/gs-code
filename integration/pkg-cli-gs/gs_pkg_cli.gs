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
effect(mmap, openat, read, write, close)
fn cmd_native_check(b:int, argc:int) -> int =
  argc < 3 ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
    let l2 = load_argv(b, 2, 150528, 1024) in
    l2 < 0 ? 1 : (
      let sz = read_file_nofollow(b, 150528, 0, 65536) in
      sz < 0 ? (
        let e = put_e(b, 163968, 41) + put_ecstr(b, 150528) + put_e(b, 164016, 2) in
        e != 999999999 ? 1 : 1
      ) : (
        let h = fnv1a_64(b, 0, sz) in
        let p = put_s(b, 164024, 44) + put_u64(b, sz) +
                put_s(b, 164072, 12) + put_hex64(b, h) +
                put_s(b, 164088, 3) in
        p != 999999999 ? 0 : 1
      )
    )
  );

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

effect(mmap)
fn init_subcmd_paths(b:int) -> int =
  let _wp0 = bslice_put_u64_le_ret(b, 774000, 7165064483209180463) in
  let _wp1 = bslice_put_u64_le_ret(_wp0, 774008, 8675448462125263969) in
  let _wp2 = bslice_put_u64_le_ret(_wp1, 774016, 8315667409661813605) in
  let _wp3 = bslice_put_u64_le_ret(_wp2, 774024, 8245940694379360351) in
  let _wp4 = bslice_put_u64_le_ret(_wp3, 774032, 439905234539) in
  let _wp5 = bslice_put_u64_le_ret(_wp4, 774040, 0) in
  let _wp6 = bslice_put_u64_le_ret(_wp5, 774048, 0) in
  let _wp7 = bslice_put_u64_le_ret(_wp6, 774056, 0) in
  let _we0 = bslice_put_u64_le_ret(_wp7, 774128, 7018360988809241211) in
  let _we1 = bslice_put_u64_le_ret(_we0, 774136, 8246765065116939116) in
  let _we2 = bslice_put_u64_le_ret(_we1, 774144, 5932736192064942703) in
  let _we3 = bslice_put_u64_le_ret(_we2, 774152, 5931033310968373061) in
  let _we4 = bslice_put_u64_le_ret(_we3, 774160, 5070845670555213637) in
  let _we5 = bslice_put_u64_le_ret(_we4, 774168, 2462380772880566593) in
  let _we6 = bslice_put_u64_le_ret(_we5, 774176, 2478227059687386979) in
  let _we7 = bslice_put_u64_le_ret(_we6, 774184, 9016887543189676602) in
  let _we8 = bslice_put_u64_le_ret(_we7, 774192, 10) in
  let _ep0 = bslice_put_u64_le_ret(_we8, 774256, 7165064483209180463) in
  let _ep1 = bslice_put_u64_le_ret(_ep0, 774264, 8675448462125263969) in
  let _ep2 = bslice_put_u64_le_ret(_ep1, 774272, 8315667409661813605) in
  let _ep3 = bslice_put_u64_le_ret(_ep2, 774280, 8031718445893251167) in
  let _ep4 = bslice_put_u64_le_ret(_ep3, 774288, 7290886271549076844) in
  let _ep5 = bslice_put_u64_le_ret(_ep4, 774296, 26220) in
  let _ep6 = bslice_put_u64_le_ret(_ep5, 774304, 0) in
  let _ep7 = bslice_put_u64_le_ret(_ep6, 774312, 0) in
  let _ep8 = bslice_put_u64_le_ret(_ep7, 774320, 0) in
  let _ee0 = bslice_put_u64_le_ret(_ep8, 774384, 7018360988809241211) in
  let _ee1 = bslice_put_u64_le_ret(_ee0, 774392, 8246765065116939116) in
  let _ee2 = bslice_put_u64_le_ret(_ee1, 774400, 5932736192064942703) in
  let _ee3 = bslice_put_u64_le_ret(_ee2, 774408, 5931033310968373061) in
  let _ee4 = bslice_put_u64_le_ret(_ee3, 774416, 5070845670555213637) in
  let _ee5 = bslice_put_u64_le_ret(_ee4, 774424, 2462380772880566593) in
  let _ee6 = bslice_put_u64_le_ret(_ee5, 774432, 2478227059687386979) in
  let _ee7 = bslice_put_u64_le_ret(_ee6, 774440, 8391732706658296378) in
  let _ee8 = bslice_put_u64_le_ret(_ee7, 774448, 11532564852585) in
  _ee8;
effect(mmap)
fn step_build_envp(b:int, i:int) -> int =
  let ln = bslice_get_u64_le(b, 775032) in
  let cnt = bslice_get_u64_le(b, 775040) in
  (i >= ln || cnt >= 126) ? b : (
    let ch = buf_byte(b, 776088 + i) in
    let at_s = bslice_get_u64_le(b, 775048) in
    ch == 0 ? bslice_put_u64_le_ret(b, 775048, 1) : (
      at_s == 1 ? (
        let b1 = bslice_put_u64_le_ret(b, 775064 + cnt * 8, b + 776088 + i) in
        let b2 = bslice_put_u64_le_ret(b1, 775040, cnt + 1) in
        bslice_put_u64_le_ret(b2, 775048, 0)
      ) : b
    )
  );

effect(mmap, openat, read, close)
fn build_forwarded_envp(b:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 775000, 7310238724270485551) in
  let z1 = bslice_put_u64_le_ret(z0, 775008, 8244250809394488940) in
  let z2 = bslice_put_u64_le_ret(z1, 775016, 28271) in
  let z3 = bslice_put_u64_le_ret(z2, 775040, 0) in
  let z4 = bslice_put_u64_le_ret(z3, 775064, 0) in
  let fd = fx_open_nf(z4 + 775000) in
  fd < 0 ? z4 : (
    let n = fx_read(fd, z4 + 776088, 10000) in
    let _cl = fx_close(fd) in
    let b0 = z4 + (_cl & 0) in
    n <= 0 ? b0 : (
      let b1 = bslice_put_u64_le_ret(b0, 775032, n) in
      let b2 = bslice_put_u64_le_ret(b1, 775040, 0) in
      let b3 = bslice_put_u64_le_ret(b2, 775048, 1) in
      let b4 = iterate(step_build_envp, n, b3) in
      let cnt = bslice_get_u64_le(b4, 775040) in
      bslice_put_u64_le_ret(b4, 775064 + cnt * 8, 0)
    )
  );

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
          let sm = bslice_get_u32_le(z4, 197000 + 24) in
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
              let s5 = build_forwarded_envp(s4) in
              let ex = fx_execve(s5 + 180224, s5 + 196608, s5 + 775064) in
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
fn step_count_lines(b:int, i:int) -> int =
  let base_off = bslice_get_u64_le(b, 198016) in
  buf_byte(b, base_off + i) == 10 ? bslice_put_u64_le_ret(b, 198024, bslice_get_u64_le(b, 198024) + 1) : b;

effect(mmap)
fn count_lines(b:int, start_off:int, n:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 198016, start_off) in
  let z1 = bslice_put_u64_le_ret(z0, 198024, 0) in
  let z2 = n > 0 ? iterate(step_count_lines, n, z1) : z1 in
  bslice_get_u64_le(z2, 198024) + (n > 0 && buf_byte(z2, start_off + n - 1) != 10 ? 1 : 0);

effect(mmap)
fn step_skip_ws_buf(b:int, i:int) -> int =
  bslice_get_u64_le(b, 198032) != 0 ? b : (
    let c = buf_byte(b, bslice_get_u64_le(b, 198040) + i) in
    is_ws(c) == 1 ? b : bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 198048, c), 198032, 1)
  );

effect(mmap)
fn is_json_container(b:int, start_off:int, n:int) -> int =
  n <= 0 ? 0 : (
    let z0 = bslice_put_u64_le_ret(b, 198032, 0) in
    let z1 = bslice_put_u64_le_ret(z0, 198040, start_off) in
    let z2 = bslice_put_u64_le_ret(z1, 198048, 0) in
    let z3 = iterate(step_skip_ws_buf, n < 4096 ? n : 4096, z2) in
    let c = bslice_get_u64_le(z3, 198048) in
    c == 123 ? validate_json_object(z3, start_off, n) : (c == 91 ? 1 : 0)
  );

effect(mmap)
fn init_wrk_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 425984, 7310238724270485551) in
  let w1 = bslice_put_u64_le_ret(b, 425992, 8244250809394488940) in
  let w2 = bslice_put_u64_le_ret(b, 426000, 28271) in
  let w3 = bslice_put_u64_le_ret(b, 426008, 7957688122054633262) in
  let w4 = bslice_put_u64_le_ret(b, 426016, 6777190) in
  let w5 = bslice_put_u64_le_ret(b, 426024, 6864968314219615047) in
  let w6 = bslice_put_u64_le_ret(b, 426032, 5928228362266693443) in
  let w7 = bslice_put_u64_le_ret(b, 426040, 17246193399911263) in
  let w8 = bslice_put_u64_le_ret(b, 426048, 7306086967256770395) in
  let w9 = bslice_put_u64_le_ret(b, 426056, 93) in
  let w10 = bslice_put_u64_le_ret(b, 426064, 8243113893085146979) in
  let w11 = bslice_put_u64_le_ret(b, 426072, 435711603795) in
  let w12 = bslice_put_u64_le_ret(b, 426080, 8030604434708001583) in
  let w13 = bslice_put_u64_le_ret(b, 426088, 8315667409883325802) in
  let w14 = bslice_put_u64_le_ret(b, 426096, 7020598782617150253) in
  let w15 = bslice_put_u64_le_ret(b, 426104, 1702259060) in
  let w16 = bslice_put_u64_le_ret(b, 426112, 13845335215067975) in
  let w17 = bslice_put_u64_le_ret(b, 426120, 5289027441005584744) in
  let w18 = bslice_put_u64_le_ret(b, 426128, 100) in
  let w19 = bslice_put_u64_le_ret(b, 426136, 5289027441005584744) in
  let w20 = bslice_put_u64_le_ret(b, 426144, 29540) in
  let w21 = bslice_put_u64_le_ret(b, 426152, 125822818283105) in
  let w22 = bslice_put_u64_le_ret(b, 426160, 127978876068212) in
  let w23 = bslice_put_u64_le_ret(b, 426168, 111477796466547) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 426176, 8028075772644520047) in
  let w1 = bslice_put_u64_le_ret(b, 426184, 29550) in
  let w2 = bslice_put_u64_le_ret(b, 426192, 495739563879) in
  let w3 = bslice_put_u64_le_ret(b, 426200, 7234298801751879273) in
  let w4 = bslice_put_u64_le_ret(b, 426208, 32481117229639747) in
  let w5 = bslice_put_u64_le_ret(b, 426216, 7226438354537440626) in
  let w6 = bslice_put_u64_le_ret(b, 426224, 0) in
  let w7 = bslice_put_u64_le_ret(b, 426232, 7957695010998478194) in
  let w8 = bslice_put_u64_le_ret(b, 426240, 0) in
  let w9 = bslice_put_u64_le_ret(b, 426248, 7163384699739268467) in
  let w10 = bslice_put_u64_le_ret(b, 426256, 1752392008) in
  let w11 = bslice_put_u64_le_ret(b, 426264, 7009963262660011378) in
  let w12 = bslice_put_u64_le_ret(b, 426272, 26739) in
  let w13 = bslice_put_u64_le_ret(b, 426280, 32485566665614695) in
  let w14 = bslice_put_u64_le_ret(b, 426288, 8391166496534982478) in
  let w15 = bslice_put_u64_le_ret(b, 426296, 8029462264021479017) in
  let w16 = bslice_put_u64_le_ret(b, 426304, 6000800678356937070) in
  let w17 = bslice_put_u64_le_ret(b, 426312, 8223684461749105440) in
  let w18 = bslice_put_u64_le_ret(b, 426320, 7310016696002635621) in
  let w19 = bslice_put_u64_le_ret(b, 426328, 7813869003232787300) in
  let w20 = bslice_put_u64_le_ret(b, 426336, 4922226994437365881) in
  let w21 = bslice_put_u64_le_ret(b, 426344, 5497013113154920261) in
  let w22 = bslice_put_u64_le_ret(b, 426352, 4995142160301904453) in
  let w23 = bslice_put_u64_le_ret(b, 426360, 7017575154564886304) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 426368, 7237112173068492908) in
  let w1 = bslice_put_u64_le_ret(b, 426376, 7811898643973353061) in
  let w2 = bslice_put_u64_le_ret(b, 426384, 3343204121411023461) in
  let w3 = bslice_put_u64_le_ret(b, 426392, 8245937480552893984) in
  let w4 = bslice_put_u64_le_ret(b, 426400, 8242467422946664549) in
  let w5 = bslice_put_u64_le_ret(b, 426408, 11426315133285) in
  let w6 = bslice_put_u64_le_ret(b, 426416, 8247611994986671939) in
  let w7 = bslice_put_u64_le_ret(b, 426424, 8391086072769045605) in
  let w8 = bslice_put_u64_le_ret(b, 426432, 8316288277454090863) in
  let w9 = bslice_put_u64_le_ret(b, 426440, 8223638226258257761) in
  let w10 = bslice_put_u64_le_ret(b, 426448, 2334956331002586725) in
  let w11 = bslice_put_u64_le_ret(b, 426456, 7162249965381644148) in
  let w12 = bslice_put_u64_le_ret(b, 426464, 11430760751220) in
  let w13 = bslice_put_u64_le_ret(b, 426472, 7234316346693023813) in
  let w14 = bslice_put_u64_le_ret(b, 426480, 2334402177157656096) in
  let w15 = bslice_put_u64_le_ret(b, 426488, 2334666085450539368) in
  let w16 = bslice_put_u64_le_ret(b, 426496, 8751735924676977769) in
  let w17 = bslice_put_u64_le_ret(b, 426504, 2333181766412412960) in
  let w18 = bslice_put_u64_le_ret(b, 426512, 7306638986300385607) in
  let w19 = bslice_put_u64_le_ret(b, 426520, 2860265203721586) in
  let w20 = bslice_put_u64_le_ret(b, 426528, 8462098911921119297) in
  let w21 = bslice_put_u64_le_ret(b, 426536, 7164770849078210162) in
  let w22 = bslice_put_u64_le_ret(b, 426544, 8223699814931656552) in
  let w23 = bslice_put_u64_le_ret(b, 426552, 4279657087978795365) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 426560, 7142837004523299104) in
  let w1 = bslice_put_u64_le_ret(b, 426568, 8245845127095741807) in
  let w2 = bslice_put_u64_le_ret(b, 426576, 2335225732524040736) in
  let w3 = bslice_put_u64_le_ret(b, 426584, 8007528159402554217) in
  let w4 = bslice_put_u64_le_ret(b, 426592, 681326) in
  let w5 = bslice_put_u64_le_ret(b, 426600, 8027775661514969927) in
  let w6 = bslice_put_u64_le_ret(b, 426608, 7306930285074129010) in
  let w7 = bslice_put_u64_le_ret(b, 426616, 7309955058905397860) in
  let w8 = bslice_put_u64_le_ret(b, 426624, 7142820508308890721) in
  let w9 = bslice_put_u64_le_ret(b, 426632, 7647240184772326005) in
  let w10 = bslice_put_u64_le_ret(b, 426640, 6998712986654373231) in
  let w11 = bslice_put_u64_le_ret(b, 426648, 7307502048463840366) in
  let w12 = bslice_put_u64_le_ret(b, 426656, 751654054884614263) in
  let w13 = bslice_put_u64_le_ret(b, 426664, 0) in
  let w14 = bslice_put_u64_le_ret(b, 426672, 8007533644114589011) in
  let w15 = bslice_put_u64_le_ret(b, 426680, 8030798102579406190) in
  let w16 = bslice_put_u64_le_ret(b, 426688, 2338053341489361525) in
  let w17 = bslice_put_u64_le_ret(b, 426696, 8388345085396285541) in
  let w18 = bslice_put_u64_le_ret(b, 426704, 7598819836007117600) in
  let w19 = bslice_put_u64_le_ret(b, 426712, 8386109761144168547) in
  let w20 = bslice_put_u64_le_ret(b, 426720, 44886290281) in
  let w21 = bslice_put_u64_le_ret(b, 426728, 7959303600702847045) in
  let w22 = bslice_put_u64_le_ret(b, 426736, 2329283636747399529) in
  let w23 = bslice_put_u64_le_ret(b, 426744, 2334666085450539368) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 426752, 7598814420070130793) in
  let w1 = bslice_put_u64_le_ret(b, 426760, 8223684461508719461) in
  let w2 = bslice_put_u64_le_ret(b, 426768, 748834980120326501) in
  let w3 = bslice_put_u64_le_ret(b, 426776, 0) in
  let w4 = bslice_put_u64_le_ret(b, 426784, 8388345085396285509) in
  let w5 = bslice_put_u64_le_ret(b, 426792, 2339450035074593312) in
  let w6 = bslice_put_u64_le_ret(b, 426800, 2338328528881215087) in
  let w7 = bslice_put_u64_le_ret(b, 426808, 6000800712750102629) in
  let w8 = bslice_put_u64_le_ret(b, 426816, 7142757823248687648) in
  let w9 = bslice_put_u64_le_ret(b, 426824, 7310575179021971041) in
  let w10 = bslice_put_u64_le_ret(b, 426832, 7810775711705096480) in
  let w11 = bslice_put_u64_le_ret(b, 426840, 7575175998026834789) in
  let w12 = bslice_put_u64_le_ret(b, 426848, 8244249722772136051) in
  let w13 = bslice_put_u64_le_ret(b, 426856, 681061) in
  let w14 = bslice_put_u64_le_ret(b, 426864, 7453010377956549970) in
  let w15 = bslice_put_u64_le_ret(b, 426872, 8079569273673249568) in
  let w16 = bslice_put_u64_le_ret(b, 426880, 8389765627373974625) in
  let w17 = bslice_put_u64_le_ret(b, 426888, 8079571455415576929) in
  let w18 = bslice_put_u64_le_ret(b, 426896, 8247252502062658145) in
  let w19 = bslice_put_u64_le_ret(b, 426904, 751082386332415585) in
  let w20 = bslice_put_u64_le_ret(b, 426912, 0) in
  let w21 = bslice_put_u64_le_ret(b, 426920, 7018360988809241211) in
  let w22 = bslice_put_u64_le_ret(b, 426928, 8246765065116939116) in
  let w23 = bslice_put_u64_le_ret(b, 426936, 5931055038786073199) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23;

effect(mmap)
fn init_wrk_pool_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 426944, 5931038688183148363) in
  let w1 = bslice_put_u64_le_ret(b, 426952, 6864687921572696159) in
  let w2 = bslice_put_u64_le_ret(b, 426960, 5644522459317097555) in
  let w3 = bslice_put_u64_le_ret(b, 426968, 4995708387264058707) in
  let w4 = bslice_put_u64_le_ret(b, 426976, 8245937480582046276) in
  let w5 = bslice_put_u64_le_ret(b, 426984, 574235237) in
  let w6 = bslice_put_u64_le_ret(b, 426992, 687394) in
  let w7 = bslice_put_u64_le_ret(b, 427000, 7953752912690154107) in
  let w8 = bslice_put_u64_le_ret(b, 427008, 4189020869821362020) in
  let w9 = bslice_put_u64_le_ret(b, 427016, 8736) in
  let w10 = bslice_put_u64_le_ret(b, 427024, 8391088052093201442) in
  let w11 = bslice_put_u64_le_ret(b, 427032, 2459029316184667233) in
  let w12 = bslice_put_u64_le_ret(b, 427040, 7305792289550659438) in
  let w13 = bslice_put_u64_le_ret(b, 427048, 755771455297647728) in
  let w14 = bslice_put_u64_le_ret(b, 427056, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14;

effect(mmap)
fn init_wrk_pool(b:int) -> int =
  let p0 = init_wrk_pool_0(b) in
  let p1 = init_wrk_pool_1(b) in
  let p2 = init_wrk_pool_2(b) in
  let p3 = init_wrk_pool_3(b) in
  let p4 = init_wrk_pool_4(b) in
  let p5 = init_wrk_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;


effect(mmap)
fn init_gso_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 428032, 7022364309382498939) in
  let w1 = bslice_put_u64_le_ret(b, 428040, 6999192204945356148) in
  let w2 = bslice_put_u64_le_ret(b, 428048, 2478217237130404718) in
  let w3 = bslice_put_u64_le_ret(b, 428056, 7164770856388790828) in
  let w4 = bslice_put_u64_le_ret(b, 428064, 755232796572807016) in
  let w5 = bslice_put_u64_le_ret(b, 428072, 8531350560016703520) in
  let w6 = bslice_put_u64_le_ret(b, 428080, 2322206415573840745) in
  let w7 = bslice_put_u64_le_ret(b, 428088, 0) in
  let w8 = bslice_put_u64_le_ret(b, 428096, 8296228785919887916) in
  let w9 = bslice_put_u64_le_ret(b, 428104, 5216128742214167909) in
  let w10 = bslice_put_u64_le_ret(b, 428112, 9605583265624929) in
  let w11 = bslice_put_u64_le_ret(b, 428120, 2459000718892870690) in
  let w12 = bslice_put_u64_le_ret(b, 428128, 7009963262660011378) in
  let w13 = bslice_put_u64_le_ret(b, 428136, 37521809631347) in
  let w14 = bslice_put_u64_le_ret(b, 428144, 2459000718892870690) in
  let w15 = bslice_put_u64_le_ret(b, 428152, 2482443763955164519) in
  let w16 = bslice_put_u64_le_ret(b, 428160, 2236474) in
  let w17 = bslice_put_u64_le_ret(b, 428168, 755771844994271778) in
  let w18 = bslice_put_u64_le_ret(b, 428176, 0) in
  let w19 = bslice_put_u64_le_ret(b, 428184, 7022364309382498939) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_gso_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 428192, 7575652957248779636) in
  let w1 = bslice_put_u64_le_ret(b, 428200, 7234316346693022574) in
  let w2 = bslice_put_u64_le_ret(b, 428208, 8027140907206323234) in
  let w3 = bslice_put_u64_le_ret(b, 428216, 2459029316200131954) in
  let w4 = bslice_put_u64_le_ret(b, 428224, 0) in
  let w5 = bslice_put_u64_le_ret(b, 428232, 7953675938284842018) in
  let w6 = bslice_put_u64_le_ret(b, 428240, 8872155185543080035) in
  let w7 = bslice_put_u64_le_ret(b, 428248, 7309942666549010442) in
  let w8 = bslice_put_u64_le_ret(b, 428256, 4189032028197579126) in
  let w9 = bslice_put_u64_le_ret(b, 428264, 32) in
  let w10 = bslice_put_u64_le_ret(b, 428272, 2308706674902305314) in
  let w11 = bslice_put_u64_le_ret(b, 428280, 8386658438686384672) in
  let w12 = bslice_put_u64_le_ret(b, 428288, 2322206441327652675) in
  let w13 = bslice_put_u64_le_ret(b, 428296, 0) in
  let w14 = bslice_put_u64_le_ret(b, 428304, 7449358550517680684) in
  let w15 = bslice_put_u64_le_ret(b, 428312, 2322206377103676261) in
  let w16 = bslice_put_u64_le_ret(b, 428320, 0) in
  let w17 = bslice_put_u64_le_ret(b, 428328, 8387229874382703148) in
  let w18 = bslice_put_u64_le_ret(b, 428336, 7954848298267927649) in
  let w19 = bslice_put_u64_le_ret(b, 428344, 35434057462887) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_gso_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 428352, 8243124581911497260) in
  let w1 = bslice_put_u64_le_ret(b, 428360, 2322206372456392297) in
  let w2 = bslice_put_u64_le_ret(b, 428368, 2952233372447348) in
  let w3 = bslice_put_u64_le_ret(b, 428376, 3544414555399148359) in
  let w4 = bslice_put_u64_le_ret(b, 428384, 0) in
  let w5 = bslice_put_u64_le_ret(b, 428392, 1852797802) in
  let w6 = bslice_put_u64_le_ret(b, 428400, 37814744476450) in
  let w7 = bslice_put_u64_le_ret(b, 428408, 7881706611452047394) in
  let w8 = bslice_put_u64_le_ret(b, 428416, 8319383698887831341) in
  let w9 = bslice_put_u64_le_ret(b, 428424, 34) in
  let w10 = bslice_put_u64_le_ret(b, 428432, 8028074707559739938) in
  let w11 = bslice_put_u64_le_ret(b, 428440, 8814) in
  let w12 = bslice_put_u64_le_ret(b, 428448, 5216420091136406050) in
  let w13 = bslice_put_u64_le_ret(b, 428456, 577270625) in
  let w14 = bslice_put_u64_le_ret(b, 428464, 7598819836007117602) in
  let w15 = bslice_put_u64_le_ret(b, 428472, 37832007698531) in
  let w16 = bslice_put_u64_le_ret(b, 428480, 8316305066397361954) in
  let w17 = bslice_put_u64_le_ret(b, 428488, 34) in
  let w18 = bslice_put_u64_le_ret(b, 428496, 8027775661514969927) in
  let w19 = bslice_put_u64_le_ret(b, 428504, 7306930285074129010) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_gso_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 428512, 7309955058905397860) in
  let w1 = bslice_put_u64_le_ret(b, 428520, 7142820508308890721) in
  let w2 = bslice_put_u64_le_ret(b, 428528, 7647240184772326005) in
  let w3 = bslice_put_u64_le_ret(b, 428536, 6998712986654373231) in
  let w4 = bslice_put_u64_le_ret(b, 428544, 7307502048463840366) in
  let w5 = bslice_put_u64_le_ret(b, 428552, 751654054884614263) in
  let w6 = bslice_put_u64_le_ret(b, 428560, 0) in
  let w7 = bslice_put_u64_le_ret(b, 428568, 2334106421097295433) in
  let w8 = bslice_put_u64_le_ret(b, 428576, 8462952472512590447) in
  let w9 = bslice_put_u64_le_ret(b, 428584, 8028264827789014128) in
  let w10 = bslice_put_u64_le_ret(b, 428592, 7309940795038921333) in
  let w11 = bslice_put_u64_le_ret(b, 428600, 44634894179) in
  let w12 = bslice_put_u64_le_ret(b, 428608, 7235433442196877134) in
  let w13 = bslice_put_u64_le_ret(b, 428616, 7809644666712713760) in
  let w14 = bslice_put_u64_le_ret(b, 428624, 8028074707559739936) in
  let w15 = bslice_put_u64_le_ret(b, 428632, 2334111957543952494) in
  let w16 = bslice_put_u64_le_ret(b, 428640, 7596848471615762025) in
  let w17 = bslice_put_u64_le_ret(b, 428648, 170881908) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17;

effect(mmap)
fn init_gso_pool(b:int) -> int =
  let p0 = init_gso_pool_0(b) in
  let p1 = init_gso_pool_1(b) in
  let p2 = init_gso_pool_2(b) in
  let p3 = init_gso_pool_3(b) in
  p0 + p1 + p2 + p3;

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int = rd_u32_le(b, o) | (rd_u32_le(b, o + 4) << 32);

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- FIPS 180-4 SHA-256 ----
effect(mmap)
fn s256_init_k0(c:int) -> int =
  let _0 = s256_set_u32(c, 320, 1116352408) in let _1 = s256_set_u32(c, 324, 1899447441) in
  let _2 = s256_set_u32(c, 328, 3049323471) in let _3 = s256_set_u32(c, 332, 3921009573) in
  let _4 = s256_set_u32(c, 336, 961987163) in let _5 = s256_set_u32(c, 340, 1508970993) in
  let _6 = s256_set_u32(c, 344, 2453635748) in let _7 = s256_set_u32(c, 348, 2870763221) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k1(c:int) -> int =
  let _0 = s256_set_u32(c, 352, 3624381080) in let _1 = s256_set_u32(c, 356, 310598401) in
  let _2 = s256_set_u32(c, 360, 607225278) in let _3 = s256_set_u32(c, 364, 1426881987) in
  let _4 = s256_set_u32(c, 368, 1925078388) in let _5 = s256_set_u32(c, 372, 2162078206) in
  let _6 = s256_set_u32(c, 376, 2614888103) in let _7 = s256_set_u32(c, 380, 3248222580) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k2(c:int) -> int =
  let _0 = s256_set_u32(c, 384, 3835390401) in let _1 = s256_set_u32(c, 388, 4022224774) in
  let _2 = s256_set_u32(c, 392, 264347078) in let _3 = s256_set_u32(c, 396, 604807628) in
  let _4 = s256_set_u32(c, 400, 770255983) in let _5 = s256_set_u32(c, 404, 1249150122) in
  let _6 = s256_set_u32(c, 408, 1555081692) in let _7 = s256_set_u32(c, 412, 1996064986) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k3(c:int) -> int =
  let _0 = s256_set_u32(c, 416, 2554220882) in let _1 = s256_set_u32(c, 420, 2821834349) in
  let _2 = s256_set_u32(c, 424, 2952996808) in let _3 = s256_set_u32(c, 428, 3210313671) in
  let _4 = s256_set_u32(c, 432, 3336571891) in let _5 = s256_set_u32(c, 436, 3584528711) in
  let _6 = s256_set_u32(c, 440, 113926993) in let _7 = s256_set_u32(c, 444, 338241895) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k4(c:int) -> int =
  let _0 = s256_set_u32(c, 448, 666307205) in let _1 = s256_set_u32(c, 452, 773529912) in
  let _2 = s256_set_u32(c, 456, 1294757372) in let _3 = s256_set_u32(c, 460, 1396182291) in
  let _4 = s256_set_u32(c, 464, 1695183700) in let _5 = s256_set_u32(c, 468, 1986661051) in
  let _6 = s256_set_u32(c, 472, 2177026350) in let _7 = s256_set_u32(c, 476, 2456956037) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k5(c:int) -> int =
  let _0 = s256_set_u32(c, 480, 2730485921) in let _1 = s256_set_u32(c, 484, 2820302411) in
  let _2 = s256_set_u32(c, 488, 3259730800) in let _3 = s256_set_u32(c, 492, 3345764771) in
  let _4 = s256_set_u32(c, 496, 3516065817) in let _5 = s256_set_u32(c, 500, 3600352804) in
  let _6 = s256_set_u32(c, 504, 4094571909) in let _7 = s256_set_u32(c, 508, 275423344) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k6(c:int) -> int =
  let _0 = s256_set_u32(c, 512, 430227734) in let _1 = s256_set_u32(c, 516, 506948616) in
  let _2 = s256_set_u32(c, 520, 659060556) in let _3 = s256_set_u32(c, 524, 883997877) in
  let _4 = s256_set_u32(c, 528, 958139571) in let _5 = s256_set_u32(c, 532, 1322822218) in
  let _6 = s256_set_u32(c, 536, 1537002063) in let _7 = s256_set_u32(c, 540, 1747873779) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init_k7(c:int) -> int =
  let _0 = s256_set_u32(c, 544, 1955562222) in let _1 = s256_set_u32(c, 548, 2024104815) in
  let _2 = s256_set_u32(c, 552, 2227730452) in let _3 = s256_set_u32(c, 556, 2361852424) in
  let _4 = s256_set_u32(c, 560, 2428436474) in let _5 = s256_set_u32(c, 564, 2756734187) in
  let _6 = s256_set_u32(c, 568, 3204031479) in let _7 = s256_set_u32(c, 572, 3329325298) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

effect(mmap)
fn s256_init(c:int) -> int =
  let _k0 = s256_init_k0(c) in let _k1 = s256_init_k1(c) in
  let _k2 = s256_init_k2(c) in let _k3 = s256_init_k3(c) in
  let _k4 = s256_init_k4(c) in let _k5 = s256_init_k5(c) in
  let _k6 = s256_init_k6(c) in let _k7 = s256_init_k7(c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = wr_u64_le(c, 96, 0) in
  let _bl = wr_u64_le(c, 104, 0) in
  (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
fn s256_load_w_step(acc:int, i:int, c:int) -> int =
  let w = s256_get_u32(c, 32 + i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
fn s256_exp_w_step(acc:int, i:int, c:int) -> int =
  let idx = i + 16 in
  let w15 = s256_get_u32(c, 640 + (idx - 15) * 4) in
  let w2 = s256_get_u32(c, 640 + (idx - 2) * 4) in
  let s0 = s256_rotr32(w15, 7) ^ s256_rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = s256_rotr32(w2, 17) ^ s256_rotr32(w2, 19) ^ (w2 >> 10) in
  let w16 = s256_get_u32(c, 640 + (idx - 16) * 4) in
  let w7 = s256_get_u32(c, 640 + (idx - 7) * 4) in
  let _s = s256_set_u32(c, 640 + idx * 4, s256_m32(w16 + s0 + w7 + s1)) in
  acc + (_s & 0);

effect(mmap)
fn s256_round_step(acc:int, i:int, c:int) -> int =
  let a = s256_get_u32(c, 128) in let b = s256_get_u32(c, 132) in
  let cv = s256_get_u32(c, 136) in let d = s256_get_u32(c, 140) in
  let e = s256_get_u32(c, 144) in let f = s256_get_u32(c, 148) in
  let g = s256_get_u32(c, 152) in let h = s256_get_u32(c, 156) in
  let S1 = s256_rotr32(e, 6) ^ s256_rotr32(e, 11) ^ s256_rotr32(e, 25) in
  let ch = (e & f) ^ (s256_m32(0 - 1 - e) & g) in
  let t1 = s256_m32(h + S1 + ch + s256_get_u32(c, 320 + i * 4) + s256_get_u32(c, 640 + i * 4)) in
  let S0 = s256_rotr32(a, 2) ^ s256_rotr32(a, 13) ^ s256_rotr32(a, 22) in
  let maj = (a & b) ^ (a & cv) ^ (b & cv) in
  let t2 = s256_m32(S0 + maj) in
  let _0 = s256_set_u32(c, 156, g) in let _1 = s256_set_u32(c, 152, f) in
  let _2 = s256_set_u32(c, 148, e) in let _3 = s256_set_u32(c, 144, s256_m32(d + t1)) in
  let _4 = s256_set_u32(c, 140, cv) in let _5 = s256_set_u32(c, 136, b) in
  let _6 = s256_set_u32(c, 132, a) in let _7 = s256_set_u32(c, 128, s256_m32(t1 + t2)) in
  acc + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn s256_compress(c:int) -> int =
  let _l = iterate(s256_load_w_step, 16, 0, c) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

effect(mmap)
fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = wr_u64_le(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = wr_u64_le(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

effect(mmap)
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = rd_u64_le(c, 96) + n * 8 in
  let _wt = wr_u64_le(c, 96, tl) in
  let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
  (_wt + _f) & 0;

effect(mmap)
fn s256_load_w_ptr_step(acc:int, i:int, c:int) -> int =
  let ptr = rd_u64_le(c, 920) in
  let w = s256_get_u32(ptr, i * 4) in
  let _s = s256_set_u32(c, 640 + i * 4, w) in
  acc + (_s & 0);

effect(mmap)
fn s256_compress_ptr(c:int, ptr:int) -> int =
  let _wp = wr_u64_le(c, 920, ptr) in
  let _l = iterate(s256_load_w_ptr_step, 16, 0, c + (_wp & 0)) in
  let _e = iterate(s256_exp_w_step, 48, 0, c + (_l & 0)) in
  let c1 = c + ((_wp + _l + _e) & 0) in
  let _0 = s256_set_u32(c1, 128, s256_get_u32(c1, 0)) in
  let _1 = s256_set_u32(c1, 132, s256_get_u32(c1, 4)) in
  let _2 = s256_set_u32(c1, 136, s256_get_u32(c1, 8)) in
  let _3 = s256_set_u32(c1, 140, s256_get_u32(c1, 12)) in
  let _4 = s256_set_u32(c1, 144, s256_get_u32(c1, 16)) in
  let _5 = s256_set_u32(c1, 148, s256_get_u32(c1, 20)) in
  let _6 = s256_set_u32(c1, 152, s256_get_u32(c1, 24)) in
  let _7 = s256_set_u32(c1, 156, s256_get_u32(c1, 28)) in
  let _r = iterate(s256_round_step, 64, 0, c1 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0)) in
  let c2 = c1 + (_r & 0) in
  let _a0 = s256_set_u32(c2, 0, s256_m32(s256_get_u32(c2, 0) + s256_get_u32(c2, 128))) in
  let _a1 = s256_set_u32(c2, 4, s256_m32(s256_get_u32(c2, 4) + s256_get_u32(c2, 132))) in
  let _a2 = s256_set_u32(c2, 8, s256_m32(s256_get_u32(c2, 8) + s256_get_u32(c2, 136))) in
  let _a3 = s256_set_u32(c2, 12, s256_m32(s256_get_u32(c2, 12) + s256_get_u32(c2, 140))) in
  let _a4 = s256_set_u32(c2, 16, s256_m32(s256_get_u32(c2, 16) + s256_get_u32(c2, 144))) in
  let _a5 = s256_set_u32(c2, 20, s256_m32(s256_get_u32(c2, 20) + s256_get_u32(c2, 148))) in
  let _a6 = s256_set_u32(c2, 24, s256_m32(s256_get_u32(c2, 24) + s256_get_u32(c2, 152))) in
  let _a7 = s256_set_u32(c2, 28, s256_m32(s256_get_u32(c2, 28) + s256_get_u32(c2, 156))) in
  (_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7) & 0;

effect(mmap)
fn s256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
fn sha256_feed_fast(ctx:int, ptr:int, n:int) -> int =
  n <= 0 ? 0 :
  (rd_u64_le(ctx, 104) == 0 && n >= 64) ?
    (let nblk = n >> 6 in
     let _b = iterate(s256_blk_s, nblk, ptr, ctx) in
     let _wt = wr_u64_le(ctx + (_b & 0), 96, rd_u64_le(ctx, 96) + (nblk << 9)) in
     let tail = n & 63 in
     tail > 0 ? s256_update(ctx + (_wt & 0), ptr + (nblk << 6), tail) : (_wt & 0)) :
    s256_update(ctx, ptr, n);

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = rd_u64_le(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn s256_final_hex(c:int) -> int =
  let bits = rd_u64_le(c, 96) in
  let bl0 = rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = wr_u64_le(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = wr_u64_le(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = rd_u64_le(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;

effect(mmap)
fn init_prp_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429056, 7022078772697526319) in
  let w1 = bslice_put_u64_le_ret(w0, 429064, 29548) in
  let w2 = bslice_put_u64_le_ret(w1, 429072, 7022078772697526319) in
  let w3 = bslice_put_u64_le_ret(w2, 429080, 3346294868894774124) in
  let w4 = bslice_put_u64_le_ret(w3, 429088, 0) in
  let w5 = bslice_put_u64_le_ret(w4, 429096, 7022078772697526319) in
  let w6 = bslice_put_u64_le_ret(w5, 429104, 3109740) in
  let w7 = bslice_put_u64_le_ret(w6, 429112, 474316237358) in
  let w8 = bslice_put_u64_le_ret(w7, 429120, 4189021028785791611) in
  let w9 = bslice_put_u64_le_ret(w8, 429128, 8246140857220036386) in
  let w10 = bslice_put_u64_le_ret(w9, 429136, 3180223452681302127) in
  let w11 = bslice_put_u64_le_ret(w10, 429144, 2482456962322952994) in
  let w12 = bslice_put_u64_le_ret(w11, 429152, 8317990660740227642) in
  let w13 = bslice_put_u64_le_ret(w12, 429160, 7953752912891634789) in
  let w14 = bslice_put_u64_le_ret(w13, 429168, 4189020869821362020) in
  let w15 = bslice_put_u64_le_ret(w14, 429176, 34) in
  let w16 = bslice_put_u64_le_ret(w15, 429184, 8027775661515090978) in
  let w17 = bslice_put_u64_le_ret(w16, 429192, 8531350561545134706) in
  let w18 = bslice_put_u64_le_ret(w17, 429200, 16363406360146793) in
  let w19 = bslice_put_u64_le_ret(w18, 429208, 7310874250626346109) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_prp_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429216, 975336563) in
  let w1 = bslice_put_u64_le_ret(w0, 429224, 2685) in
  let w2 = bslice_put_u64_le_ret(w1, 429232, 7022364309382498939) in
  let w3 = bslice_put_u64_le_ret(w2, 429240, 8080056115514275188) in
  let w4 = bslice_put_u64_le_ret(w3, 429248, 2478217241425899378) in
  let w5 = bslice_put_u64_le_ret(w4, 429256, 7164770856388790828) in
  let w6 = bslice_put_u64_le_ret(w5, 429264, 755232796572807016) in
  let w7 = bslice_put_u64_le_ret(w6, 429272, 8531350560016703520) in
  let w8 = bslice_put_u64_le_ret(w7, 429280, 2322206415573840745) in
  let w9 = bslice_put_u64_le_ret(w8, 429288, 0) in
  let w10 = bslice_put_u64_le_ret(w9, 429296, 2314861394662531082) in
  let w11 = bslice_put_u64_le_ret(w10, 429304, 7378707516632426530) in
  let w12 = bslice_put_u64_le_ret(w11, 429312, 37521809630281) in
  let w13 = bslice_put_u64_le_ret(w12, 429320, 175966754) in
  let w14 = bslice_put_u64_le_ret(w13, 429328, 8027775661514969927) in
  let w15 = bslice_put_u64_le_ret(w14, 429336, 7306930285074129010) in
  let w16 = bslice_put_u64_le_ret(w15, 429344, 7309955058905397860) in
  let w17 = bslice_put_u64_le_ret(w16, 429352, 7142820508308890721) in
  let w18 = bslice_put_u64_le_ret(w17, 429360, 7647240184772326005) in
  let w19 = bslice_put_u64_le_ret(w18, 429368, 6998712986654373231) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_prp_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429376, 7307502048463840366) in
  let w1 = bslice_put_u64_le_ret(w0, 429384, 751654054884614263) in
  let w2 = bslice_put_u64_le_ret(w1, 429392, 0) in
  let w3 = bslice_put_u64_le_ret(w2, 429400, 2334106421097295433) in
  let w4 = bslice_put_u64_le_ret(w3, 429408, 8462952472512590447) in
  let w5 = bslice_put_u64_le_ret(w4, 429416, 8028264827789014128) in
  let w6 = bslice_put_u64_le_ret(w5, 429424, 7309940795038921333) in
  let w7 = bslice_put_u64_le_ret(w6, 429432, 44634894179) in
  let w8 = bslice_put_u64_le_ret(w7, 429440, 8367798494427701574) in
  let w9 = bslice_put_u64_le_ret(w8, 429448, 7163377007770804335) in
  let w10 = bslice_put_u64_le_ret(w9, 429456, 8243117977749974113) in
  let w11 = bslice_put_u64_le_ret(w10, 429464, 2329283636998924659) in
  let w12 = bslice_put_u64_le_ret(w11, 429472, 8030604370098941815) in
  let w13 = bslice_put_u64_le_ret(w12, 429480, 11460607700848) in
  let w14 = bslice_put_u64_le_ret(w13, 429488, 3978425819141910832) in
  let w15 = bslice_put_u64_le_ret(w14, 429496, 7378413942531504440) in
  let w16 = bslice_put_u64_le_ret(w15, 429504, 0) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16;

effect(mmap)
fn init_prp_pool(b:int) -> int =
  let p0 = init_prp_pool_0(b) in
  let p1 = init_prp_pool_1(b) in
  let p2 = init_prp_pool_2(b) in
  p0 + p1 + p2;

// --- Pure-GS zero-libc work propose atomic write-path (PRP_STR_BASE=429056) ---
// Scratch:
//   753664 = handoffId (64-hex)
//   753728 = proposals_dir cstr
//   754752 = tmp_path cstr
//   756032 = final_path cstr
//   757312 = fnv seed/acc scratch, 757320 = src_off, 757328 = write_rem, 757336 = write_pos, 757344 = write_err, 757352 = write_fd, 757360 = path_dst, 757368 = path_pos

effect(mmap)
fn step_s256_cp64(b:int, i:int) -> int =
  let v = buf_byte(b, bslice_get_u64_le(b, 772112) + i) in
  let _w = buf_set_byte(b, bslice_get_u64_le(b, 772120) + i, v) in
  _w != 999999999 ? b : b;

effect(mmap)
fn init_rvc_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429568, 8320230340222612015) in
  let w1 = bslice_put_u64_le_ret(w0, 429576, 0) in
  let w2 = bslice_put_u64_le_ret(w1, 429584, 8320230340222612015) in
  let w3 = bslice_put_u64_le_ret(w2, 429592, 47) in
  let w4 = bslice_put_u64_le_ret(w3, 429600, 8320230340222612015) in
  let w5 = bslice_put_u64_le_ret(w4, 429608, 51060407545391) in
  let w6 = bslice_put_u64_le_ret(w5, 429616, 8390321989971440175) in
  let w7 = bslice_put_u64_le_ret(w6, 429624, 115) in
  let w8 = bslice_put_u64_le_ret(w7, 429632, 8390321989971440175) in
  let w9 = bslice_put_u64_le_ret(w8, 429640, 12147) in
  let w10 = bslice_put_u64_le_ret(w9, 429648, 8390321989971440175) in
  let w11 = bslice_put_u64_le_ret(w10, 429656, 13071464331620211) in
  let w12 = bslice_put_u64_le_ret(w11, 429664, 8319683848551211643) in
  let w13 = bslice_put_u64_le_ret(w12, 429672, 7307502048463960610) in
  let w14 = bslice_put_u64_le_ret(w13, 429680, 7309942718126646647) in
  let w15 = bslice_put_u64_le_ret(w14, 429688, 4189020870106507638) in
  let w16 = bslice_put_u64_le_ret(w15, 429696, 34) in
  let w17 = bslice_put_u64_le_ret(w16, 429704, 7953758699403750434) in
  let w18 = bslice_put_u64_le_ret(w17, 429712, 2479358456530954612) in
  let w19 = bslice_put_u64_le_ret(w18, 429720, 8762) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429728, 8316308364994948130) in
  let w1 = bslice_put_u64_le_ret(w0, 429736, 249685765993) in
  let w2 = bslice_put_u64_le_ret(w1, 429744, 8245924219001578028) in
  let w3 = bslice_put_u64_le_ret(w2, 429752, 7599372962113468962) in
  let w4 = bslice_put_u64_le_ret(w3, 429760, 63919556094323) in
  let w5 = bslice_put_u64_le_ret(w4, 429768, 8319683848551211643) in
  let w6 = bslice_put_u64_le_ret(w5, 429776, 7307502048463960610) in
  let w7 = bslice_put_u64_le_ret(w6, 429784, 7953675989863916919) in
  let w8 = bslice_put_u64_le_ret(w7, 429792, 2484643539048163427) in
  let w9 = bslice_put_u64_le_ret(w8, 429800, 7957695010998478194) in
  let w10 = bslice_put_u64_le_ret(w9, 429808, 14882) in
  let w11 = bslice_put_u64_le_ret(w10, 429816, 8026661800519019645) in
  let w12 = bslice_put_u64_le_ret(w11, 429824, 6573604485099775590) in
  let w13 = bslice_put_u64_le_ret(w12, 429832, 7953758699403750493) in
  let w14 = bslice_put_u64_le_ret(w13, 429840, 2479358456530954612) in
  let w15 = bslice_put_u64_le_ret(w14, 429848, 8762) in
  let w16 = bslice_put_u64_le_ret(w15, 429856, 7307502048463957026) in
  let w17 = bslice_put_u64_le_ret(w16, 429864, 37633080445303) in
  let w18 = bslice_put_u64_le_ret(w17, 429872, 687394) in
  let w19 = bslice_put_u64_le_ret(w18, 429880, 8319683848551211643) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 429888, 8098988783378250274) in
  let w1 = bslice_put_u64_le_ret(w0, 429896, 7309942718126646644) in
  let w2 = bslice_put_u64_le_ret(w1, 429904, 4189020870106507638) in
  let w3 = bslice_put_u64_le_ret(w2, 429912, 34) in
  let w4 = bslice_put_u64_le_ret(w3, 429920, 8319683848551211643) in
  let w5 = bslice_put_u64_le_ret(w4, 429928, 8098988783378250274) in
  let w6 = bslice_put_u64_le_ret(w5, 429936, 7309942718126646644) in
  let w7 = bslice_put_u64_le_ret(w6, 429944, 4189032028197579126) in
  let w8 = bslice_put_u64_le_ret(w7, 429952, 8389750278319186476) in
  let w9 = bslice_put_u64_le_ret(w8, 429960, 4189025448170644329) in
  let w10 = bslice_put_u64_le_ret(w9, 429968, 34) in
  let w11 = bslice_put_u64_le_ret(w10, 429976, 7594585633987898402) in
  let w12 = bslice_put_u64_le_ret(w11, 429984, 2484679924669183088) in
  let w13 = bslice_put_u64_le_ret(w12, 429992, 7226438354537440626) in
  let w14 = bslice_put_u64_le_ret(w13, 430000, 2243106) in
  let w15 = bslice_put_u64_le_ret(w14, 430008, 8463496752511724578) in
  let w16 = bslice_put_u64_le_ret(w15, 430016, 7305792289362289267) in
  let w17 = bslice_put_u64_le_ret(w16, 430024, 9033514014241813616) in
  let w18 = bslice_put_u64_le_ret(w17, 430032, 10) in
  let w19 = bslice_put_u64_le_ret(w18, 430040, 5293811390629638690) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 430048, 8804) in
  let w1 = bslice_put_u64_le_ret(w0, 430056, 7598819836007117602) in
  let w2 = bslice_put_u64_le_ret(w1, 430064, 2466321577946466403) in
  let w3 = bslice_put_u64_le_ret(w2, 430072, 8245940423039799877) in
  let w4 = bslice_put_u64_le_ret(w3, 430080, 8603398620390236267) in
  let w5 = bslice_put_u64_le_ret(w4, 430088, 2334102023183623712) in
  let w6 = bslice_put_u64_le_ret(w5, 430096, 7598542776302595956) in
  let w7 = bslice_put_u64_le_ret(w6, 430104, 7596850692080301171) in
  let w8 = bslice_put_u64_le_ret(w7, 430112, 11516626362723) in
  let w9 = bslice_put_u64_le_ret(w8, 430120, 8245940423039799877) in
  let w10 = bslice_put_u64_le_ret(w9, 430128, 8317990652099108971) in
  let w11 = bslice_put_u64_le_ret(w10, 430136, 7956017156253884517) in
  let w12 = bslice_put_u64_le_ret(w11, 430144, 8533873931993423975) in
  let w13 = bslice_put_u64_le_ret(w12, 430152, 8531350552572423265) in
  let w14 = bslice_put_u64_le_ret(w13, 430160, 11425845568873) in
  let w15 = bslice_put_u64_le_ret(w14, 430168, 8245940423039799877) in
  let w16 = bslice_put_u64_le_ret(w15, 430176, 8317990652099108971) in
  let w17 = bslice_put_u64_le_ret(w16, 430184, 8603398620390236261) in
  let w18 = bslice_put_u64_le_ret(w17, 430192, 2334116329619288608) in
  let w19 = bslice_put_u64_le_ret(w18, 430200, 2334956331002456429) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 430208, 7309462460549853807) in
  let w1 = bslice_put_u64_le_ret(w0, 430216, 174351730) in
  let w2 = bslice_put_u64_le_ret(w1, 430224, 8245940423039799877) in
  let w3 = bslice_put_u64_le_ret(w2, 430232, 8317990652099108971) in
  let w4 = bslice_put_u64_le_ret(w3, 430240, 7234307576302018661) in
  let w5 = bslice_put_u64_le_ret(w4, 430248, 8318822993961645088) in
  let w6 = bslice_put_u64_le_ret(w5, 430256, 7305794561370256233) in
  let w7 = bslice_put_u64_le_ret(w6, 430264, 7885649433054179433) in
  let w8 = bslice_put_u64_le_ret(w7, 430272, 2948256348857193) in
  let w9 = bslice_put_u64_le_ret(w8, 430280, 8245940423039799877) in
  let w10 = bslice_put_u64_le_ret(w9, 430288, 8603398620390236267) in
  let w11 = bslice_put_u64_le_ret(w10, 430296, 7310309148815483695) in
  let w12 = bslice_put_u64_le_ret(w11, 430304, 2338053650694168864) in
  let w13 = bslice_put_u64_le_ret(w12, 430312, 7521983764435790189) in
  let w14 = bslice_put_u64_le_ret(w13, 430320, 7809651266651582240) in
  let w15 = bslice_put_u64_le_ret(w14, 430328, 2661) in
  let w16 = bslice_put_u64_le_ret(w15, 430336, 8245940423039799877) in
  let w17 = bslice_put_u64_le_ret(w16, 430344, 8603398620390236267) in
  let w18 = bslice_put_u64_le_ret(w17, 430352, 7310309148815483695) in
  let w19 = bslice_put_u64_le_ret(w18, 430360, 7953674037063412768) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19;

effect(mmap)
fn init_rvc_pool_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 430368, 7020677651336489059) in
  let w1 = bslice_put_u64_le_ret(w0, 430376, 7308324465885667702) in
  let w2 = bslice_put_u64_le_ret(w1, 430384, 10) in
  w0 + w1 + w2;

effect(mmap)
fn init_rvc_pool(b:int) -> int =
  let p0 = init_rvc_pool_0(b) in
  let p1 = init_rvc_pool_1(b) in
  let p2 = init_rvc_pool_2(b) in
  let p3 = init_rvc_pool_3(b) in
  let p4 = init_rvc_pool_4(b) in
  let p5 = init_rvc_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;

// --- Pure-GS zero-libc work review & compose atomic write-path (RVC_STR_BASE=429568, end=430392) ---
// Scratch:
//   757376 = reviewId (64-hex)
//   757440 = semanticHash (64-hex)
//   757504 = dir_path cstr
//   758528 = tmp_path cstr
//   759808 = final_path cstr
//   761088 = review_path cstr (compose check)
//   762368 = read buffer for review verification (8192 B)
//   770560 = reviewId parse found flag/offset, 770568 = req_len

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

effect(mmap, openat, read, write, close)
fn cmd_migration_plan(b:int, argc:int) -> int =
  argc < 3 ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
    let l2 = load_argv(b, 2, 150528, 1024) in
    l2 < 0 ? 1 : (
      let sz = read_file_nofollow(b, 150528, 0, 65536) in
      sz < 0 ? (
        let e = put_e(b, 163968, 41) + put_ecstr(b, 150528) + put_e(b, 164016, 2) in
        e != 999999999 ? 1 : 1
      ) : (
        (validate_json_object(b, 0, sz) == 0 || find_sub(b, 0, sz, 202232, 18) == 0) ? (
          put_e(b, 202256, 37) != 999999999 ? 1 : 1
        ) : (
          let keys = bslice_get_u64_le(b, 157200) in
          let lines = count_lines(b, 0, sz) in
          let h = fnv1a_64(b, 0, sz) in
          let p = put_s(b, 202520, 88) + put_cstr(b, 150528) +
                  put_s(b, 202616, 14) + put_u64(b, sz) +
                  put_s(b, 202632, 12) + put_u64(b, keys) +
                  put_s(b, 202648, 13) + put_u64(b, lines) +
                  put_s(b, 202664, 16) + put_hex64(b, h) +
                  put_s(b, 202688, 28) in
          p != 999999999 ? 0 : 1
        )
      )
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_migration_file(b:int, argc:int) -> int =
  argc < 3 ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
    let l2 = load_argv(b, 2, 150528, 1024) in
    l2 < 0 ? 1 : (
      let sz = read_file_nofollow(b, 150528, 0, 65536) in
      sz < 0 ? (
        let e = put_e(b, 163968, 41) + put_ecstr(b, 150528) + put_e(b, 164016, 2) in
        e != 999999999 ? 1 : 1
      ) : (
        let lines = count_lines(b, 0, sz) in
        let h = fnv1a_64(b, 0, sz) in
        let p = put_s(b, 202720, 84) + put_cstr(b, 150528) +
                put_s(b, 202808, 14) + put_u64(b, sz) +
                put_s(b, 202824, 13) + put_u64(b, lines) +
                put_s(b, 202840, 16) + put_hex64(b, h) +
                put_s(b, 202864, 29) in
        p != 999999999 ? 0 : 1
      )
    )
  );

effect(mmap)
fn mv_sha256_to(b:int, src_off:int, src_len:int, dst_off:int) -> int =
  let c = b + 771072 in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c + (_i & 0), b + src_off, src_len) in
  let _f = s256_final_hex(c + (_u & 0)) in
  let _s0 = bslice_put_u64_le_ret(b + (_f & 0), 772112, 771312) in
  let _s1 = bslice_put_u64_le_ret(_s0, 772120, dst_off) in
  iterate(step_s256_cp64, 64, _s1);


effect(proc) fn fx_mv_fork() -> int = sys_fork();
effect(proc) fn fx_mv_getpid() -> int = sys_getpid();
effect(proc) fn fx_mv_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(mmap)
fn mv_stamp_pid8(b:int, off:int, pid:int) -> int =
  let p0 = pid < 0 ? 0 : (pid % 100000000) in
  let d0 = 48 + ((p0 / 10000000) % 10) in
  let d1 = 48 + ((p0 / 1000000) % 10) in
  let d2 = 48 + ((p0 / 100000) % 10) in
  let d3 = 48 + ((p0 / 10000) % 10) in
  let d4 = 48 + ((p0 / 1000) % 10) in
  let d5 = 48 + ((p0 / 100) % 10) in
  let d6 = 48 + ((p0 / 10) % 10) in
  let d7 = 48 + (p0 % 10) in
  let w = d0 | (d1 << 8) | (d2 << 16) | (d3 << 24) | (d4 << 32) | (d5 << 40) | (d6 << 48) | (d7 << 56) in
  bslice_put_u64_le_ret(b, off, w);

effect(mmap)
fn mv_init_strs1(b:int) -> int =
  let m0 = bslice_put_u64_le_ret(b, 772288, 7811898643973352749) in
  let m_c2 = bslice_put_u64_le_ret(m0, 772296, 101) in
  let m1 = bslice_put_u64_le_ret(m_c2, 772304, 7021802808247545698) in
  let m2 = bslice_put_u64_le_ret(m1, 772312, 7306372609525362544) in
  let m3 = bslice_put_u64_le_ret(m2, 772320, 3762299225194901092) in
  let m4 = bslice_put_u64_le_ret(m3, 772328, 1718379822) in
  let m5 = bslice_put_u64_le_ret(m4, 772336, 0) in
  let m6 = bslice_put_u64_le_ret(m5, 772344, 0) in
  let m7 = bslice_put_u64_le_ret(m6, 772352, 0) in
  let m8 = bslice_put_u64_le_ret(m7, 772368, 6877954509372224559) in
  let m9 = bslice_put_u64_le_ret(m8, 772376, 3472328296230778477) in
  let m10 = bslice_put_u64_le_ret(m9, 772384, 28829629446893616) in
  let m11 = bslice_put_u64_le_ret(m10, 772400, 7020664749254716717) in
  let m12 = bslice_put_u64_le_ret(m11, 772408, 108) in
  let m13 = bslice_put_u64_le_ret(m12, 772416, 12589) in
  let m14 = bslice_put_u64_le_ret(m13, 772424, 7957694959391485229) in
  let m15 = bslice_put_u64_le_ret(m14, 772432, 115) in
  let m16 = bslice_put_u64_le_ret(m15, 772440, 48) in
  let m17 = bslice_put_u64_le_ret(m16, 772448, 8241987958600838445) in
  let m18 = bslice_put_u64_le_ret(m17, 772456, 115) in
  let m19 = bslice_put_u64_le_ret(m18, 772464, 8241987958600838445) in
  let m20 = bslice_put_u64_le_ret(m19, 772472, 32770349001437741) in
  let m21 = bslice_put_u64_le_ret(m20, 772488, 8030878204395662637) in
  let m22 = bslice_put_u64_le_ret(m21, 772496, 1702125932) in
  let m23 = bslice_put_u64_le_ret(m22, 772512, 452790005037) in
  let m24 = bslice_put_u64_le_ret(m23, 772528, 8319607826889851216) in
  let m25 = bslice_put_u64_le_ret(m24, 772536, 7074937785511194482) in
  let m26 = bslice_put_u64_le_ret(m25, 772544, 28265) in
  m0 + m_c2 + m1 + m2 + m3 + m4 + m5 + m6 + m7 + m8 + m9 + m10 + m11 + m12 + m13 + m14 + m15 + m16 + m17 + m18 + m19 + m20 + m21 + m22 + m23 + m24 + m25 + m26;

effect(mmap)
fn mv_init_strs2(b:int) -> int =
  let m0 = bslice_put_u64_le_ret(b, 772560, 8391088052093201442) in
  let m1 = bslice_put_u64_le_ret(m0, 772568, 2459029316184667233) in
  let m2 = bslice_put_u64_le_ret(m1, 772576, 3180214673768407408) in
  let m3 = bslice_put_u64_le_ret(m2, 772584, 8314037927975854090) in
  let m4 = bslice_put_u64_le_ret(m3, 772592, 6000802550304108143) in
  let m5 = bslice_put_u64_le_ret(m4, 772600, 4702425703459079519) in
  let m6 = bslice_put_u64_le_ret(m5, 772608, 5426660822980315971) in
  let m7 = bslice_put_u64_le_ret(m6, 772616, 175966754) in
  let m8 = bslice_put_u64_le_ret(m7, 772632, 8391088052093201442) in
  let m9 = bslice_put_u64_le_ret(m8, 772640, 2459029316184667233) in
  let m10 = bslice_put_u64_le_ret(m9, 772648, 3180214673650311526) in
  let m11 = bslice_put_u64_le_ret(m10, 772656, 8314037927975854090) in
  let m12 = bslice_put_u64_le_ret(m11, 772664, 5711446274245553775) in
  let m13 = bslice_put_u64_le_ret(m12, 772672, 4703551612072317005) in
  let m14 = bslice_put_u64_le_ret(m13, 772680, 755771454758669385) in
  let m15 = bslice_put_u64_le_ret(m14, 772696, 8391088052093201442) in
  let m16 = bslice_put_u64_le_ret(m15, 772704, 2459029316184667233) in
  let m17 = bslice_put_u64_le_ret(m16, 772712, 3180214673650311526) in
  let m18 = bslice_put_u64_le_ret(m17, 772720, 8314037927975854090) in
  let m19 = bslice_put_u64_le_ret(m18, 772728, 6000802550304108143) in
  let m20 = bslice_put_u64_le_ret(m19, 772736, 5714609719710598495) in
  let m21 = bslice_put_u64_le_ret(m20, 772744, 9010051728586136142) in
  let m22 = bslice_put_u64_le_ret(m21, 772752, 10) in
  m0 + m1 + m2 + m3 + m4 + m5 + m6 + m7 + m8 + m9 + m10 + m11 + m12 + m13 + m14 + m15 + m16 + m17 + m18 + m19 + m20 + m21 + m22;

effect(mmap, openat, close, proc, unlinkat, exit_group)
fn mv_exec_gs(b:int) -> int =
  let _s1 = mv_init_strs1(b) in
  let _s2 = mv_init_strs2(b + (_s1 & 0)) in
  let pid = fx_mv_getpid() in
  let b0 = mv_stamp_pid8(b + ((_s1 + _s2) & 0), 772379, pid) in
  let cfd = fx_open_nf(b0 + 772304) in
  cfd < 0 ? 0 : (
    let ccl = fx_close(cfd) in
    let b1 = b0 + (ccl & 0) in
    let a0 = bslice_put_u64_le_ret(b1, 772760, b1 + 772304) in
    let a1 = bslice_put_u64_le_ret(a0, 772768, b1 + 772288) in
    let a2 = bslice_put_u64_le_ret(a1, 772776, b1 + 150528) in
    let a3 = bslice_put_u64_le_ret(a2, 772784, b1 + 772368) in
    let a4 = bslice_put_u64_le_ret(a3, 772792, b1 + 772400) in
    let a5 = bslice_put_u64_le_ret(a4, 772800, b1 + 772416) in
    let a6 = bslice_put_u64_le_ret(a5, 772808, b1 + 772424) in
    let a7 = bslice_put_u64_le_ret(a6, 772816, b1 + 772440) in
    let a8 = bslice_put_u64_le_ret(a7, 772824, b1 + 772448) in
    let a9 = bslice_put_u64_le_ret(a8, 772832, b1 + 772440) in
    let a10 = bslice_put_u64_le_ret(a9, 772840, b1 + 772464) in
    let a11 = bslice_put_u64_le_ret(a10, 772848, b1 + 772488) in
    let a12 = bslice_put_u64_le_ret(a11, 772856, 0) in
    let a13 = bslice_put_u64_le_ret(a12, 772864, 0) in
    let e0 = bslice_put_u64_le_ret(a13, 772896, b1 + 772528) in
    let e1 = bslice_put_u64_le_ret(e0, 772904, 0) in
    let e2 = bslice_put_u64_le_ret(e1, 772912, 0) in
    let p1 = fx_mv_fork() in
    p1 < 0 ? 0 : (
      p1 == 0 ? (
        let ex1 = fx_execve(e2 + 772304, e2 + 772760, e2 + 772896) in
        fx_exit(ex1 >= 0 ? 127 : 127)
      ) : (
        let w1 = fx_mv_wait4(p1, e2 + 772928) in
        let st1 = bslice_get_u32_le(e2 + (w1 & 0), 772928) in
        st1 != 0 ? (
          let u1 = fx_evj_unlinkat(e2 + 772368) in
          u1 != 999999999 ? 2 : 2
        ) : (
          let r0 = bslice_put_u64_le_ret(e2, 772760, e2 + 772368) in
          let r1 = bslice_put_u64_le_ret(r0, 772768, 0) in
          let p2 = fx_mv_fork() in
          p2 < 0 ? (
            let u2 = fx_evj_unlinkat(r1 + 772368) in
            u2 != 999999999 ? 0 : 0
          ) : (
            p2 == 0 ? (
              let ex2 = fx_execve(r1 + 772368, r1 + 772760, r1 + 772912) in
              fx_exit(ex2 >= 0 ? 127 : 127)
            ) : (
              let w2 = fx_mv_wait4(p2, r1 + 772928) in
              let st2 = bslice_get_u32_le(r1 + (w2 & 0), 772928) in
              let u3 = fx_evj_unlinkat(r1 + 772368) in
              let _ch = u3 & 0 in
              st2 == 0 ? (1 + _ch) : (3 + _ch)
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, write, close, proc, unlinkat, exit_group)
fn cmd_migration_verify(b:int, argc:int) -> int =
  argc < 5 ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
    let l2 = load_argv(b, 2, 150528, 1024) in
    let l3 = load_argv(b, 3, 151552, 1024) in
    let l4 = load_argv(b, 4, 152576, 1024) in
    (l2 < 0 || l3 < 0 || l4 < 0) ? 1 : (
      let ssz = read_file_nofollow(b, 150528, 0, 65536) in
      ssz < 0 ? (
        let e = put_e(b, 163968, 41) + put_ecstr(b, 150528) + put_e(b, 164016, 2) in
        e != 999999999 ? 1 : 1
      ) : (
        let csz = read_file_nofollow(b, 152576, 262144, 65536) in
        csz < 0 ? (
          let e = put_e(b, 163968, 41) + put_ecstr(b, 152576) + put_e(b, 164016, 2) in
          e != 999999999 ? 1 : 1
        ) : (
          is_json_container(b, 262144, csz) == 0 ? (
            put_e(b, 202296, 42) != 999999999 ? 1 : 1
          ) : (
            let sym_len = st_len(b, 151552) in
            let found = sym_len > 0 ? find_sub(b, 0, ssz, 151552, sym_len) : 0 in
            let b1 = mv_sha256_to(b, 0, ssz, 772160) in
            let b2 = mv_sha256_to(b1, 262144, csz, 772224) in
            let src_len = st_len(b2, 150528) in
            let is_gs = (src_len >= 3 && buf_byte(b2, 150528 + src_len - 3) == 46 && buf_byte(b2, 150528 + src_len - 2) == 103 && buf_byte(b2, 150528 + src_len - 1) == 115) ? 1 : 0 in
            let exec_rc = (is_gs == 1 && found == 1) ? mv_exec_gs(b2) : 0 in
            let p = put_s(b2, 202896, 92) + put_cstr(b2, 150528) +
                    put_s(b2, 202992, 16) + put_cstr(b2, 151552) +
                    put_s(b2, 203016, 20) +
                    (found == 1 ? put_s(b2, 203208, 4) : put_s(b2, 203216, 5)) +
                    put_s(b2, 203040, 19) + put_u64(b2, ssz) +
                    put_s(b2, 203064, 18) + put_u64(b2, csz) +
                    put_s(b2, 203088, 19) + put_s(b2, 772160, 64) +
                    put_s(b2, 203112, 19) + put_s(b2, 772224, 64) +
                    (exec_rc == 1 ? put_s(b2, 772560, 60) : (exec_rc == 2 ? put_s(b2, 772632, 56) : (exec_rc == 3 ? put_s(b2, 772696, 57) : put_s(b2, 203136, 68)))) in
            exec_rc == 1 ? (p != 999999999 ? 0 : 0) : (p != 999999999 ? 3 : 3)
          )
        )
      )
    )
  );

effect(mmap, openat, read, write, close, proc, unlinkat, exit_group)
fn cmd_migration(b:int, argc:int) -> int =
  st_eq(b, 149504, 202176) == 1 ? cmd_migration_plan(b, argc) : (
    st_eq(b, 149504, 202192) == 1 ? cmd_migration_file(b, argc) : (
      st_eq(b, 149504, 202208) == 1 ? cmd_migration_verify(b, argc) : (
        put_e(b, 164496, 6961) != 999999999 ? 1 : 1
      )
    )
  );

effect(mmap)
fn pg_init_strs(b:int) -> int =
  let p0 = bslice_put_u64_le_ret(b, 773000, 8243105097092919920) in
  let p1 = bslice_put_u64_le_ret(p0, 773008, 115) in
  let p2 = bslice_put_u64_le_ret(p1, 773016, 435476329831) in
  let p3 = bslice_put_u64_le_ret(p2, 773032, 8391173024907027827) in
  let p4 = bslice_put_u64_le_ret(p3, 773040, 0) in
  let p5 = bslice_put_u64_le_ret(p4, 773048, 8386109769549901417) in
  let p6 = bslice_put_u64_le_ret(p5, 773056, 3271701783884230505) in
  let p7 = bslice_put_u64_le_ret(p6, 773064, 8083806743134039139) in
  let p8 = bslice_put_u64_le_ret(p7, 773072, 8318822943647231858) in
  let p9 = bslice_put_u64_le_ret(p8, 773080, 474316237358) in
  let p10 = bslice_put_u64_le_ret(p9, 773096, 8386109769549901417) in
  let p11 = bslice_put_u64_le_ret(p10, 773104, 3271701783884230505) in
  let p12 = bslice_put_u64_le_ret(p11, 773112, 8083806743134039139) in
  let p13 = bslice_put_u64_le_ret(p12, 773120, 8318822943647231858) in
  let p14 = bslice_put_u64_le_ret(p13, 773128, 474316237358) in
  let p15 = bslice_put_u64_le_ret(p14, 773136, 0) in
  let p16 = bslice_put_u64_le_ret(p15, 773144, 0) in
  let p17 = bslice_put_u64_le_ret(p16, 773152, 0) in
  let p18 = bslice_put_u64_le_ret(p17, 773168, 8386109769549901417) in
  let p19 = bslice_put_u64_le_ret(p18, 773176, 3271701783884230505) in
  let p20 = bslice_put_u64_le_ret(p19, 773184, 7435288396792687715) in
  let p21 = bslice_put_u64_le_ret(p20, 773192, 8030879308033845621) in
  let p22 = bslice_put_u64_le_ret(p21, 773200, 110) in
  let p23 = bslice_put_u64_le_ret(p22, 773208, 8386109769549901417) in
  let p24 = bslice_put_u64_le_ret(p23, 773216, 3271701783884230505) in
  let p25 = bslice_put_u64_le_ret(p24, 773224, 7435288396792687715) in
  let p26 = bslice_put_u64_le_ret(p25, 773232, 8030879308033845621) in
  let p27 = bslice_put_u64_le_ret(p26, 773240, 110) in
  let p28 = bslice_put_u64_le_ret(p27, 773248, 0) in
  let p29 = bslice_put_u64_le_ret(p28, 773256, 0) in
  let p30 = bslice_put_u64_le_ret(p29, 773272, 8386109769549901417) in
  let p31 = bslice_put_u64_le_ret(p30, 773280, 3271701783884230505) in
  let p32 = bslice_put_u64_le_ret(p31, 773288, 7435288396792687715) in
  let p33 = bslice_put_u64_le_ret(p32, 773296, 7810775982304160117) in
  let p34 = bslice_put_u64_le_ret(p33, 773304, 8316510739580807270) in
  let p35 = bslice_put_u64_le_ret(p34, 773312, 28271) in
  let p36 = bslice_put_u64_le_ret(p35, 773320, 8386109769549901417) in
  let p37 = bslice_put_u64_le_ret(p36, 773328, 3271701783884230505) in
  let p38 = bslice_put_u64_le_ret(p37, 773336, 7435288396792687715) in
  let p39 = bslice_put_u64_le_ret(p38, 773344, 7810775982304160117) in
  let p40 = bslice_put_u64_le_ret(p39, 773352, 8316510739580807270) in
  let p41 = bslice_put_u64_le_ret(p40, 773360, 28271) in
  let p42 = bslice_put_u64_le_ret(p41, 773368, 0) in
  let p43 = bslice_put_u64_le_ret(p42, 773376, 0) in
  let p44 = bslice_put_u64_le_ret(p43, 773384, 0) in
  let p45 = bslice_put_u64_le_ret(p44, 773504, 2336936577129475669) in
  let p46 = bslice_put_u64_le_ret(p45, 773512, 7306080448464048967) in
  let p47 = bslice_put_u64_le_ret(p46, 773520, 2924054276174880) in
  p47 + p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18 + p19 + p20 + p21 + p22 + p23 + p24 + p25 + p26 + p27 + p28 + p29 + p30 + p31 + p32 + p33 + p34 + p35 + p36 + p37 + p38 + p39 + p40 + p41 + p42 + p43 + p44;

effect(mmap, read, write)
fn step_stream_fd(b:int, i:int) -> int =
  bslice_get_u64_le(b, 773408) != 0 ? (b + (i & 0)) : (
    let fd = bslice_get_u64_le(b, 773400) in
    let n = fx_read(fd, b, 65536) in
    n <= 0 ? bslice_put_u64_le_ret(b, 773408, n < 0 ? 2 : 1) : (
      let w = fx_write(1, b, n) in
      w < 0 ? bslice_put_u64_le_ret(b, 773408, 2) : (b + (w & 0))
    )
  );

effect(mmap, openat, read, write, close)
fn stream_file_nf_pair(b:int, rel_off:int, abs_off:int) -> int =
  let fd0 = fx_open_nf(b + rel_off) in
  let fd = fd0 >= 0 ? fd0 : fx_open_nf(b + abs_off) in
  fd < 0 ? 1 : (
    let s0 = bslice_put_u64_le_ret(b, 773400, fd) in
    let s1 = bslice_put_u64_le_ret(s0, 773408, 0) in
    let s2 = iterate(step_stream_fd, 64, s1) in
    let err = bslice_get_u64_le(s2, 773408) in
    let _cl = fx_close(fd) in
    err == 1 ? (_cl != 999999999 ? 0 : 0) : (_cl != 999999999 ? 1 : 1)
  );

effect(mmap, openat, read, write, close)
fn cmd_providers(b:int) -> int =
  stream_file_nf_pair(b, 773048, 773096);

effect(mmap, openat, read, write, close)
fn cmd_guide(b:int, argc:int) -> int =
  argc == 2 ? stream_file_nf_pair(b, 773168, 773208) : (
    argc >= 3 ? (
      let l2 = load_argv(b, 2, 150528, 1024) in
      (l2 >= 0 && st_eq(b, 150528, 773032) == 1) ? stream_file_nf_pair(b, 773272, 773320) : (
        put_e(b, 773504, 23) != 999999999 ? 1 : 1
      )
    ) : (put_e(b, 164496, 6961) != 999999999 ? 1 : 1)
  );

effect(mmap, write)
fn cmd_core_pending(b:int) -> int =
  let e = put_e(b, 164096, 60) + put_ecstr(b, 149504) + put_e(b, 164160, 3) in
  e != 999999999 ? 1 : 1;

effect(mmap, proc, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn run_main(b:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (put_s(b, 164168, 322) != 999999999 ? 0 : 1) : (
    let _pg = pg_init_strs(b) in
    let l1 = load_argv(b + (_pg & 0), 1, 149504, 1024) in
    l1 < 0 ? 1 : (
      (argc == 2 && (st_eq(b, 149504, 163840) == 1 || st_eq(b, 149504, 163856) == 1)) ? (put_s(b, 163864, 6) != 999999999 ? 0 : 1) : (
        (st_eq(b, 149504, 163872) == 1 || st_eq(b, 149504, 163880) == 1) ? ((put_s(b, 164496, 6961) + put_s(b, 174104, 1866)) != 999999999 ? 0 : 1) : (
          (st_eq(b, 149504, 163888) == 1 || st_eq(b, 149504, 163896) == 1) ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
            (st_eq(b, 149504, 162364) == 1 || st_eq(b, 149504, 162371) == 1 || st_eq(b, 149504, 162376) == 1) ? cmd_list(b) : (
              st_eq(b, 149504, 160017) == 1 ? cmd_selftest(b) : (
                st_eq(b, 149504, 162383) == 1 ? (
                  argc >= 3 ? (let l2 = load_argv(b, 2, 150528, 1024) in l2 >= 0 ? cmd_docs(b, 150528) : 3) : cmd_docs(b, 160028)
                ) : (
                  st_eq(b, 149504, 162388) == 1 ? (
                    argc < 3 ? (put_e(b, 162329, 17) != 999999999 ? 2 : 1) : (
                      let l2 = load_argv(b, 2, 150528, 1024) in l2 >= 0 ? cmd_analyze(b, 150528) : 3
                    )
                  ) : (
                    st_eq(b, 149504, 162396) == 1 ? cmd_impact(b, argc) : (
                      st_eq(b, 149504, 162403) == 1 ? (
                        argc >= 3 ? (let l2 = load_argv(b, 2, 150528, 1024) in l2 >= 0 ? cmd_demo(b, 150528) : 3) : cmd_demo(b, 160037)
                      ) : (
                        st_eq(b, 149504, 162408) == 1 ? (
                          argc >= 3 ? (let l2 = load_argv(b, 2, 150528, 1024) in l2 >= 0 ? cmd_test_http(b, 150528) : 3) : cmd_test_http(b, 160063)
                        ) : (
                          st_eq(b, 149504, 162418) == 1 ? cmd_bootstrap(b, 1, argc) : (
                            st_eq(b, 149504, 162428) == 1 ? cmd_bootstrap(b, 0, argc) : (
                              st_eq(b, 149504, 162444) == 1 ? cmd_test(b, argc) : (
                                st_eq(b, 149504, 163904) == 1 ? cmd_native_check(b, argc) : (
                                  st_eq(b, 149504, 173376) == 1 ? exec_pure_gs_elf(b, 173392, argc, 2, 173472, 76) : (
                                    st_eq(b, 149504, 163928) == 1 ? exec_pure_gs_elf(b, 774000, argc, 1, 774128, 65) : (
                                      st_eq(b, 149504, 163936) == 1 ? exec_pure_gs_elf(b, 774256, argc, 1, 774384, 70) : (
                                        st_starts(b, 149504, 163952) == 1 ? cmd_migration(b, argc) : (
                                          ((st_eq(b, 149504, 173672) == 1 || st_eq(b, 149504, 173688) == 1 || st_eq(b, 149504, 173712) == 1 || st_eq(b, 149504, 173736) == 1 || st_eq(b, 149504, 173752) == 1 || st_eq(b, 149504, 173768) == 1 || st_eq(b, 149504, 173784) == 1) && argc < 3) ? (
                                            put_e(b, 164496, 6961) != 999999999 ? 1 : 1
                                          ) : (
                                            (argc == 2 && st_eq(b, 149504, 773000) == 1) ? cmd_providers(b) : (
                                              st_eq(b, 149504, 773016) == 1 ? cmd_guide(b, argc) : (
                                                st_starts(b, 149504, 163920) == 1 ? cmd_core_pending(b) : (
                                                  put_e(b, 164496, 6961) != 999999999 ? 1 : 1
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
    let _iwrk = init_wrk_pool(b) in
    let _igso = init_gso_pool(b) in
    let _iprp = init_prp_pool(b) in
    let _irvc = init_rvc_pool(b) in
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
    let _isp = init_subcmd_paths(b) in
    let rc = (_ip0 + _ip1 + _ip2 + _ip3 + _ip4 + _ip5 + _ip6 + _ip7 + _ip8 + _ip9 + _ip10 + _ipe + _ipe2 + _isp + _is0 + _iev + _iwrk + _igso + _iprp + _irvc) != 999999999 ? run_main(b) : 127 in
    fx_exit(rc)
  );
