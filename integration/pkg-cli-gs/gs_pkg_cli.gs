// Pure-GS zero-libc replacement for integration/pkg-cli-gs/gs_pkg_cli.c (B29)
import "std/slice.gs"
import "integration/pkg-cli-gs/pkg_cli_common.gs"
import "integration/pkg-cli-gs/pkg_cli_work_common.gs"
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
/// Runs the native runtime health and capability check subcommand.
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

effect(mmap)
// --- Core runtime link helpers (zero-libc pure-GS) ---

effect(mmap)
/// Populates subcommand executable path strings in the arena.
fn init_subcmd_paths(b:int) -> int =
  let _u1 = buf_set_u64(b, 774000, 7165064483209180463) in
  let _u2 = buf_set_u64(b, 774008, 8675448462125263969) in
  let _u3 = buf_set_u64(b, 774016, 8315667409661813605) in
  let _u4 = buf_set_u64(b, 774024, 8245940694379360351) in
  let _u5 = buf_set_u64(b, 774032, 439905234539) in
  let _u6 = buf_set_u64(b, 774040, 0) in
  let _u7 = buf_set_u64(b, 774048, 0) in
  let _u8 = buf_set_u64(b, 774056, 0) in
  let _u9 = buf_set_u64(b, 774128, 7018360988809241211) in
  let _u10 = buf_set_u64(b, 774136, 8246765065116939116) in
  let _u11 = buf_set_u64(b, 774144, 5932736192064942703) in
  let _u12 = buf_set_u64(b, 774152, 5931033310968373061) in
  let _u13 = buf_set_u64(b, 774160, 5070845670555213637) in
  let _u14 = buf_set_u64(b, 774168, 2462380772880566593) in
  let _u15 = buf_set_u64(b, 774176, 2478227059687386979) in
  let _u16 = buf_set_u64(b, 774184, 9016887543189676602) in
  let _u17 = buf_set_u64(b, 774192, 10) in
  let _u18 = buf_set_u64(b, 774256, 7165064483209180463) in
  let _u19 = buf_set_u64(b, 774264, 8675448462125263969) in
  let _u20 = buf_set_u64(b, 774272, 8315667409661813605) in
  let _u21 = buf_set_u64(b, 774280, 8031718445893251167) in
  let _u22 = buf_set_u64(b, 774288, 7290886271549076844) in
  let _u23 = buf_set_u64(b, 774296, 26220) in
  let _u24 = buf_set_u64(b, 774304, 0) in
  let _u25 = buf_set_u64(b, 774312, 0) in
  let _u26 = buf_set_u64(b, 774320, 0) in
  let _u27 = buf_set_u64(b, 774384, 7018360988809241211) in
  let _u28 = buf_set_u64(b, 774392, 8246765065116939116) in
  let _u29 = buf_set_u64(b, 774400, 5932736192064942703) in
  let _u30 = buf_set_u64(b, 774408, 5931033310968373061) in
  let _u31 = buf_set_u64(b, 774416, 5070845670555213637) in
  let _u32 = buf_set_u64(b, 774424, 2462380772880566593) in
  let _u33 = buf_set_u64(b, 774432, 2478227059687386979) in
  let _u34 = buf_set_u64(b, 774440, 8391732706658296378) in
  let _u35 = buf_set_u64(b, 774448, 11532564852585) in
  b;
effect(mmap)
/// Copies one environment pointer entry into the forwarded envp array.
fn step_build_envp(b:int, i:int) -> int =
  let ln = buf_u64(b, 775032) in
  let cnt = buf_u64(b, 775040) in
  (i >= ln || cnt >= 126) ? b : (
    let ch = buf_byte(b, 776088 + i) in
    let at_s = buf_u64(b, 775048) in
    ch == 0 ? (let _bsw10 = buf_set_u64(b, 775048, 1) in b) : (
      at_s == 1 ? (
        let _u1 = buf_set_u64(b, 775064 + cnt * 8, b + 776088 + i) in
        let _u2 = buf_set_u64(b, 775040, cnt + 1) in
        let _ur = buf_set_u64(b, 775048, 0) in b
      ) : b
    )
  );

effect(mmap, openat, read, close)
/// Builds a filtered environment pointer array for child ELF execution.
fn build_forwarded_envp(b:int) -> int =
  let _u1 = buf_set_u64(b, 775000, 7310238724270485551) in
  let _u2 = buf_set_u64(b, 775008, 8244250809394488940) in
  let _u3 = buf_set_u64(b, 775016, 28271) in
  let _u4 = buf_set_u64(b, 775040, 0) in
  let _u5 = buf_set_u64(b, 775064, 0) in
  let fd = fx_open_nf(b + 775000) in
  fd < 0 ? b : (
    let n = fx_read(fd, b + 776088, 10000) in
    let _cl = fx_close(fd) in
    let b0 = b + (_cl & 0) in
    n <= 0 ? b0 : (
      let _u6 = buf_set_u64(b0, 775032, n) in
      let _u7 = buf_set_u64(b0, 775040, 0) in
      let _u8 = buf_set_u64(b0, 775048, 1) in
      let b4 = iterate(step_build_envp, n, b0) in
      let cnt = buf_u64(b4, 775040) in
      (let _bsw11 = buf_set_u64(b4, 775064 + cnt * 8, 0) in b4)
    )
  );

effect(mmap, proc, openat, fstat, read, write, close)
/// Forks/execs a pure-GS helper ELF with forwarded argv and envp.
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
              let _u1 = buf_set_u64(z5, 198000, start_idx) in
              let _u2 = buf_set_u64(z5, 198008, start_idx + n_cap) in
              let _u3 = buf_set_u64(z5, 196608, z5 + 180224) in
              let s3 = iterate(step_copy_shifted_argv, n_cap, z5) in
              let _u4 = buf_set_u64(s3, 196608 + (n_cap + 1) * 8, 0) in
              let s5 = build_forwarded_envp(s3) in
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
effect(mmap)
/// Initializes stateful subcommand string pool block 17 in the arena.
fn init_stateful_pool_17(b:int) -> int =

  let _u1 = buf_set_u64(b, 203264, 2952335894860867) in
  (b) != 999999999 ? b : b;

effect(mmap)
effect(mmap)
/// Counts newline characters across one step of a buffer slice.
fn step_count_lines(b:int, i:int) -> int =
  let base_off = buf_u64(b, 198016) in
  buf_byte(b, base_off + i) == 10 ? (let _bsw12 = buf_set_u64(b, 198024, buf_u64(b, 198024) + 1) in b) : b;

effect(mmap)
/// Returns the total number of newline-delimited lines in a buffer slice.
fn count_lines(b:int, start_off:int, n:int) -> int =
  let _u1 = buf_set_u64(b, 198016, start_off) in
  let _u2 = buf_set_u64(b, 198024, 0) in
  let z2 = n > 0 ? iterate(step_count_lines, n, b) : b in
  buf_u64(z2, 198024) + (n > 0 && buf_byte(z2, start_off + n - 1) != 10 ? 1 : 0);

effect(mmap)
/// Advances past leading ASCII whitespace bytes in a buffer slice.
fn step_skip_ws_buf(b:int, i:int) -> int =
  buf_u64(b, 198032) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 198040) + i) in
    is_ws(c) == 1 ? b : (let _bsw13 = buf_set_u64(b, 198048, c) in let _bsw14 = buf_set_u64(b, 198032, 1) in b)
  );

effect(mmap)
/// Checks whether a buffer starts with a JSON object or array delimiter.
fn is_json_container(b:int, start_off:int, n:int) -> int =
  n <= 0 ? 0 : (
    let _u1 = buf_set_u64(b, 198032, 0) in
    let _u2 = buf_set_u64(b, 198040, start_off) in
    let _u3 = buf_set_u64(b, 198048, 0) in
    let z3 = iterate(step_skip_ws_buf, n < 4096 ? n : 4096, b) in
    let c = buf_u64(z3, 198048) in
    c == 123 ? validate_json_object(z3, start_off, n) : (c == 91 ? 1 : 0)
  );

effect(mmap)
/// Initializes worker string pool chunk 0 in the arena.
fn init_wrk_pool_0(b:int) -> int =
  let _u1 = buf_set_u64(b, 425984, 7310238724270485551) in
  let _u2 = buf_set_u64(b, 425992, 8244250809394488940) in
  let _u3 = buf_set_u64(b, 426000, 28271) in
  let _u4 = buf_set_u64(b, 426008, 7957688122054633262) in
  let _u5 = buf_set_u64(b, 426016, 6777190) in
  let _u6 = buf_set_u64(b, 426024, 6864968314219615047) in
  let _u7 = buf_set_u64(b, 426032, 5928228362266693443) in
  let _u8 = buf_set_u64(b, 426040, 17246193399911263) in
  let _u9 = buf_set_u64(b, 426048, 7306086967256770395) in
  let _u10 = buf_set_u64(b, 426056, 93) in
  let _u11 = buf_set_u64(b, 426064, 8243113893085146979) in
  let _u12 = buf_set_u64(b, 426072, 435711603795) in
  let _u13 = buf_set_u64(b, 426080, 8030604434708001583) in
  let _u14 = buf_set_u64(b, 426088, 8315667409883325802) in
  let _u15 = buf_set_u64(b, 426096, 7020598782617150253) in
  let _u16 = buf_set_u64(b, 426104, 1702259060) in
  let _u17 = buf_set_u64(b, 426112, 13845335215067975) in
  let _u18 = buf_set_u64(b, 426120, 5289027441005584744) in
  let _u19 = buf_set_u64(b, 426128, 100) in
  let _u20 = buf_set_u64(b, 426136, 5289027441005584744) in
  let _u21 = buf_set_u64(b, 426144, 29540) in
  let _u22 = buf_set_u64(b, 426152, 125822818283105) in
  let _u23 = buf_set_u64(b, 426160, 127978876068212) in
  let _u24 = buf_set_u64(b, 426168, 111477796466547) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes worker string pool chunk 1 in the arena.
fn init_wrk_pool_1(b:int) -> int =
  let _u1 = buf_set_u64(b, 426176, 8028075772644520047) in
  let _u2 = buf_set_u64(b, 426184, 29550) in
  let _u3 = buf_set_u64(b, 426192, 495739563879) in
  let _u4 = buf_set_u64(b, 426200, 7234298801751879273) in
  let _u5 = buf_set_u64(b, 426208, 32481117229639747) in
  let _u6 = buf_set_u64(b, 426216, 7226438354537440626) in
  let _u7 = buf_set_u64(b, 426224, 0) in
  let _u8 = buf_set_u64(b, 426232, 7957695010998478194) in
  let _u9 = buf_set_u64(b, 426240, 0) in
  let _u10 = buf_set_u64(b, 426248, 7163384699739268467) in
  let _u11 = buf_set_u64(b, 426256, 1752392008) in
  let _u12 = buf_set_u64(b, 426264, 7009963262660011378) in
  let _u13 = buf_set_u64(b, 426272, 26739) in
  let _u14 = buf_set_u64(b, 426280, 32485566665614695) in
  let _u15 = buf_set_u64(b, 426288, 8391166496534982478) in
  let _u16 = buf_set_u64(b, 426296, 8029462264021479017) in
  let _u17 = buf_set_u64(b, 426304, 6000800678356937070) in
  let _u18 = buf_set_u64(b, 426312, 8223684461749105440) in
  let _u19 = buf_set_u64(b, 426320, 7310016696002635621) in
  let _u20 = buf_set_u64(b, 426328, 7813869003232787300) in
  let _u21 = buf_set_u64(b, 426336, 4922226994437365881) in
  let _u22 = buf_set_u64(b, 426344, 5497013113154920261) in
  let _u23 = buf_set_u64(b, 426352, 4995142160301904453) in
  let _u24 = buf_set_u64(b, 426360, 7017575154564886304) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes worker string pool chunk 2 in the arena.
fn init_wrk_pool_2(b:int) -> int =
  let _u1 = buf_set_u64(b, 426368, 7237112173068492908) in
  let _u2 = buf_set_u64(b, 426376, 7811898643973353061) in
  let _u3 = buf_set_u64(b, 426384, 3343204121411023461) in
  let _u4 = buf_set_u64(b, 426392, 8245937480552893984) in
  let _u5 = buf_set_u64(b, 426400, 8242467422946664549) in
  let _u6 = buf_set_u64(b, 426408, 11426315133285) in
  let _u7 = buf_set_u64(b, 426416, 8247611994986671939) in
  let _u8 = buf_set_u64(b, 426424, 8391086072769045605) in
  let _u9 = buf_set_u64(b, 426432, 8316288277454090863) in
  let _u10 = buf_set_u64(b, 426440, 8223638226258257761) in
  let _u11 = buf_set_u64(b, 426448, 2334956331002586725) in
  let _u12 = buf_set_u64(b, 426456, 7162249965381644148) in
  let _u13 = buf_set_u64(b, 426464, 11430760751220) in
  let _u14 = buf_set_u64(b, 426472, 7234316346693023813) in
  let _u15 = buf_set_u64(b, 426480, 2334402177157656096) in
  let _u16 = buf_set_u64(b, 426488, 2334666085450539368) in
  let _u17 = buf_set_u64(b, 426496, 8751735924676977769) in
  let _u18 = buf_set_u64(b, 426504, 2333181766412412960) in
  let _u19 = buf_set_u64(b, 426512, 7306638986300385607) in
  let _u20 = buf_set_u64(b, 426520, 2860265203721586) in
  let _u21 = buf_set_u64(b, 426528, 8462098911921119297) in
  let _u22 = buf_set_u64(b, 426536, 7164770849078210162) in
  let _u23 = buf_set_u64(b, 426544, 8223699814931656552) in
  let _u24 = buf_set_u64(b, 426552, 4279657087978795365) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes worker string pool chunk 3 in the arena.
fn init_wrk_pool_3(b:int) -> int =
  let _u1 = buf_set_u64(b, 426560, 7142837004523299104) in
  let _u2 = buf_set_u64(b, 426568, 8245845127095741807) in
  let _u3 = buf_set_u64(b, 426576, 2335225732524040736) in
  let _u4 = buf_set_u64(b, 426584, 8007528159402554217) in
  let _u5 = buf_set_u64(b, 426592, 681326) in
  let _u6 = buf_set_u64(b, 426600, 8027775661514969927) in
  let _u7 = buf_set_u64(b, 426608, 7306930285074129010) in
  let _u8 = buf_set_u64(b, 426616, 7309955058905397860) in
  let _u9 = buf_set_u64(b, 426624, 7142820508308890721) in
  let _u10 = buf_set_u64(b, 426632, 7647240184772326005) in
  let _u11 = buf_set_u64(b, 426640, 6998712986654373231) in
  let _u12 = buf_set_u64(b, 426648, 7307502048463840366) in
  let _u13 = buf_set_u64(b, 426656, 751654054884614263) in
  let _u14 = buf_set_u64(b, 426664, 0) in
  let _u15 = buf_set_u64(b, 426672, 8007533644114589011) in
  let _u16 = buf_set_u64(b, 426680, 8030798102579406190) in
  let _u17 = buf_set_u64(b, 426688, 2338053341489361525) in
  let _u18 = buf_set_u64(b, 426696, 8388345085396285541) in
  let _u19 = buf_set_u64(b, 426704, 7598819836007117600) in
  let _u20 = buf_set_u64(b, 426712, 8386109761144168547) in
  let _u21 = buf_set_u64(b, 426720, 44886290281) in
  let _u22 = buf_set_u64(b, 426728, 7959303600702847045) in
  let _u23 = buf_set_u64(b, 426736, 2329283636747399529) in
  let _u24 = buf_set_u64(b, 426744, 2334666085450539368) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes worker string pool chunk 4 in the arena.
fn init_wrk_pool_4(b:int) -> int =
  let _u1 = buf_set_u64(b, 426752, 7598814420070130793) in
  let _u2 = buf_set_u64(b, 426760, 8223684461508719461) in
  let _u3 = buf_set_u64(b, 426768, 748834980120326501) in
  let _u4 = buf_set_u64(b, 426776, 0) in
  let _u5 = buf_set_u64(b, 426784, 8388345085396285509) in
  let _u6 = buf_set_u64(b, 426792, 2339450035074593312) in
  let _u7 = buf_set_u64(b, 426800, 2338328528881215087) in
  let _u8 = buf_set_u64(b, 426808, 6000800712750102629) in
  let _u9 = buf_set_u64(b, 426816, 7142757823248687648) in
  let _u10 = buf_set_u64(b, 426824, 7310575179021971041) in
  let _u11 = buf_set_u64(b, 426832, 7810775711705096480) in
  let _u12 = buf_set_u64(b, 426840, 7575175998026834789) in
  let _u13 = buf_set_u64(b, 426848, 8244249722772136051) in
  let _u14 = buf_set_u64(b, 426856, 681061) in
  let _u15 = buf_set_u64(b, 426864, 7453010377956549970) in
  let _u16 = buf_set_u64(b, 426872, 8079569273673249568) in
  let _u17 = buf_set_u64(b, 426880, 8389765627373974625) in
  let _u18 = buf_set_u64(b, 426888, 8079571455415576929) in
  let _u19 = buf_set_u64(b, 426896, 8247252502062658145) in
  let _u20 = buf_set_u64(b, 426904, 751082386332415585) in
  let _u21 = buf_set_u64(b, 426912, 0) in
  let _u22 = buf_set_u64(b, 426920, 7018360988809241211) in
  let _u23 = buf_set_u64(b, 426928, 8246765065116939116) in
  let _u24 = buf_set_u64(b, 426936, 5931055038786073199) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes worker string pool chunk 5 in the arena.
fn init_wrk_pool_5(b:int) -> int =
  let _u1 = buf_set_u64(b, 426944, 5931038688183148363) in
  let _u2 = buf_set_u64(b, 426952, 6864687921572696159) in
  let _u3 = buf_set_u64(b, 426960, 5644522459317097555) in
  let _u4 = buf_set_u64(b, 426968, 4995708387264058707) in
  let _u5 = buf_set_u64(b, 426976, 8245937480582046276) in
  let _u6 = buf_set_u64(b, 426984, 574235237) in
  let _u7 = buf_set_u64(b, 426992, 687394) in
  let _u8 = buf_set_u64(b, 427000, 7953752912690154107) in
  let _u9 = buf_set_u64(b, 427008, 4189020869821362020) in
  let _u10 = buf_set_u64(b, 427016, 8736) in
  let _u11 = buf_set_u64(b, 427024, 8391088052093201442) in
  let _u12 = buf_set_u64(b, 427032, 2459029316184667233) in
  let _u13 = buf_set_u64(b, 427040, 7305792289550659438) in
  let _u14 = buf_set_u64(b, 427048, 755771455297647728) in
  let _u15 = buf_set_u64(b, 427056, 0) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Runs all worker string pool chunk initializers (0..5).
fn init_wrk_pool(b:int) -> int =
  let p0 = init_wrk_pool_0(b) in
  let p1 = init_wrk_pool_1(b) in
  let p2 = init_wrk_pool_2(b) in
  let p3 = init_wrk_pool_3(b) in
  let p4 = init_wrk_pool_4(b) in
  let p5 = init_wrk_pool_5(b) in
  p0 + p1 + p2 + p3 + p4 + p5;


effect(mmap)
/// Initializes GSO linker string pool chunk 0 in the arena.
fn init_gso_pool_0(b:int) -> int =
  let _u1 = buf_set_u64(b, 428032, 7022364309382498939) in
  let _u2 = buf_set_u64(b, 428040, 6999192204945356148) in
  let _u3 = buf_set_u64(b, 428048, 2478217237130404718) in
  let _u4 = buf_set_u64(b, 428056, 7164770856388790828) in
  let _u5 = buf_set_u64(b, 428064, 755232796572807016) in
  let _u6 = buf_set_u64(b, 428072, 8531350560016703520) in
  let _u7 = buf_set_u64(b, 428080, 2322206415573840745) in
  let _u8 = buf_set_u64(b, 428088, 0) in
  let _u9 = buf_set_u64(b, 428096, 8296228785919887916) in
  let _u10 = buf_set_u64(b, 428104, 5216128742214167909) in
  let _u11 = buf_set_u64(b, 428112, 9605583265624929) in
  let _u12 = buf_set_u64(b, 428120, 2459000718892870690) in
  let _u13 = buf_set_u64(b, 428128, 7009963262660011378) in
  let _u14 = buf_set_u64(b, 428136, 37521809631347) in
  let _u15 = buf_set_u64(b, 428144, 2459000718892870690) in
  let _u16 = buf_set_u64(b, 428152, 2482443763955164519) in
  let _u17 = buf_set_u64(b, 428160, 2236474) in
  let _u18 = buf_set_u64(b, 428168, 755771844994271778) in
  let _u19 = buf_set_u64(b, 428176, 0) in
  let _u20 = buf_set_u64(b, 428184, 7022364309382498939) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes GSO linker string pool chunk 1 in the arena.
fn init_gso_pool_1(b:int) -> int =
  let _u1 = buf_set_u64(b, 428192, 7575652957248779636) in
  let _u2 = buf_set_u64(b, 428200, 7234316346693022574) in
  let _u3 = buf_set_u64(b, 428208, 8027140907206323234) in
  let _u4 = buf_set_u64(b, 428216, 2459029316200131954) in
  let _u5 = buf_set_u64(b, 428224, 0) in
  let _u6 = buf_set_u64(b, 428232, 7953675938284842018) in
  let _u7 = buf_set_u64(b, 428240, 8872155185543080035) in
  let _u8 = buf_set_u64(b, 428248, 7309942666549010442) in
  let _u9 = buf_set_u64(b, 428256, 4189032028197579126) in
  let _u10 = buf_set_u64(b, 428264, 32) in
  let _u11 = buf_set_u64(b, 428272, 2308706674902305314) in
  let _u12 = buf_set_u64(b, 428280, 8386658438686384672) in
  let _u13 = buf_set_u64(b, 428288, 2322206441327652675) in
  let _u14 = buf_set_u64(b, 428296, 0) in
  let _u15 = buf_set_u64(b, 428304, 7449358550517680684) in
  let _u16 = buf_set_u64(b, 428312, 2322206377103676261) in
  let _u17 = buf_set_u64(b, 428320, 0) in
  let _u18 = buf_set_u64(b, 428328, 8387229874382703148) in
  let _u19 = buf_set_u64(b, 428336, 7954848298267927649) in
  let _u20 = buf_set_u64(b, 428344, 35434057462887) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes GSO linker string pool chunk 2 in the arena.
fn init_gso_pool_2(b:int) -> int =
  let _u1 = buf_set_u64(b, 428352, 8243124581911497260) in
  let _u2 = buf_set_u64(b, 428360, 2322206372456392297) in
  let _u3 = buf_set_u64(b, 428368, 2952233372447348) in
  let _u4 = buf_set_u64(b, 428376, 3544414555399148359) in
  let _u5 = buf_set_u64(b, 428384, 0) in
  let _u6 = buf_set_u64(b, 428392, 1852797802) in
  let _u7 = buf_set_u64(b, 428400, 37814744476450) in
  let _u8 = buf_set_u64(b, 428408, 7881706611452047394) in
  let _u9 = buf_set_u64(b, 428416, 8319383698887831341) in
  let _u10 = buf_set_u64(b, 428424, 34) in
  let _u11 = buf_set_u64(b, 428432, 8028074707559739938) in
  let _u12 = buf_set_u64(b, 428440, 8814) in
  let _u13 = buf_set_u64(b, 428448, 5216420091136406050) in
  let _u14 = buf_set_u64(b, 428456, 577270625) in
  let _u15 = buf_set_u64(b, 428464, 7598819836007117602) in
  let _u16 = buf_set_u64(b, 428472, 37832007698531) in
  let _u17 = buf_set_u64(b, 428480, 8316305066397361954) in
  let _u18 = buf_set_u64(b, 428488, 34) in
  let _u19 = buf_set_u64(b, 428496, 8027775661514969927) in
  let _u20 = buf_set_u64(b, 428504, 7306930285074129010) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes GSO linker string pool chunk 3 in the arena.
fn init_gso_pool_3(b:int) -> int =
  let _u1 = buf_set_u64(b, 428512, 7309955058905397860) in
  let _u2 = buf_set_u64(b, 428520, 7142820508308890721) in
  let _u3 = buf_set_u64(b, 428528, 7647240184772326005) in
  let _u4 = buf_set_u64(b, 428536, 6998712986654373231) in
  let _u5 = buf_set_u64(b, 428544, 7307502048463840366) in
  let _u6 = buf_set_u64(b, 428552, 751654054884614263) in
  let _u7 = buf_set_u64(b, 428560, 0) in
  let _u8 = buf_set_u64(b, 428568, 2334106421097295433) in
  let _u9 = buf_set_u64(b, 428576, 8462952472512590447) in
  let _u10 = buf_set_u64(b, 428584, 8028264827789014128) in
  let _u11 = buf_set_u64(b, 428592, 7309940795038921333) in
  let _u12 = buf_set_u64(b, 428600, 44634894179) in
  let _u13 = buf_set_u64(b, 428608, 7235433442196877134) in
  let _u14 = buf_set_u64(b, 428616, 7809644666712713760) in
  let _u15 = buf_set_u64(b, 428624, 8028074707559739936) in
  let _u16 = buf_set_u64(b, 428632, 2334111957543952494) in
  let _u17 = buf_set_u64(b, 428640, 7596848471615762025) in
  let _u18 = buf_set_u64(b, 428648, 170881908) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Runs all GSO linker string pool chunk initializers (0..3).
fn init_gso_pool(b:int) -> int =
  let p0 = init_gso_pool_0(b) in
  let p1 = init_gso_pool_1(b) in
  let p2 = init_gso_pool_2(b) in
  let p3 = init_gso_pool_3(b) in
  p0 + p1 + p2 + p3;

// ---- FIPS 180-4 SHA-256 ----
effect(mmap)
/// Processes one 64-byte SHA-256 compression block step.
fn s256_blk_s(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);

effect(mmap)
/// Finalizes SHA-256 hashing and emits lowercase hexadecimal digest bytes.
fn s256_final_hex(c:int) -> int =
  let bits = rd_u64_le(c, 96) in
  let bl0 = rd_u64_le(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = buf_set_u64(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = buf_set_u64(c1 + (_cm & 0), 104, 0) in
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

// --- Pure-GS zero-libc work propose atomic write-path (PRP_STR_BASE=429056) ---
// Scratch:
//   753664 = handoffId (64-hex)
//   753728 = proposals_dir cstr
//   754752 = tmp_path cstr
//   756032 = final_path cstr
//   757312 = fnv seed/acc scratch, 757320 = src_off, 757328 = write_rem, 757336 = write_pos, 757344 = write_err, 757352 = write_fd, 757360 = path_dst, 757368 = path_pos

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
effect(mmap)
effect(mmap, openat, read, write, close)
/// Executes the migration-plan subcommand.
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
          let keys = buf_u64(b, 157200) in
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
/// Executes the migration-file subcommand.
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
/// Computes the SHA-256 digest of a file into the target buffer.
fn mv_sha256_to(b:int, src_off:int, src_len:int, dst_off:int) -> int =
  let c = b + 771072 in
  let _i = s256_init(c) in
  let _u = sha256_feed_fast(c + (_i & 0), b + src_off, src_len) in
  let _f = s256_final_hex(c + (_u & 0)) in
  let _s0 = (let _bsw15 = b + (_f & 0) in let _bsw16 = buf_set_u64(_bsw15, 772112, 771312) in _bsw15) in
  let _u1 = buf_set_u64(_s0, 772120, dst_off) in
  iterate(step_s256_cp64, 64, _s0);


/// Performs a raw fork syscall wrapper for migration verification.
effect(proc) fn fx_mv_fork() -> int = sys_fork();
/// Performs a raw getpid syscall wrapper for migration verification.
effect(proc) fn fx_mv_getpid() -> int = sys_getpid();
/// Performs a raw wait4 syscall wrapper for migration child processes.
effect(proc) fn fx_mv_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(mmap)
/// Formats an 8-character PID stamp into the scratch path buffer.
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
  let _ur = buf_set_u64(b, off, w) in b;

effect(mmap)
/// Initializes migration string constants block 1 in the arena.
fn mv_init_strs1(b:int) -> int =
  let _u1 = buf_set_u64(b, 772288, 7811898643973352749) in
  let _u2 = buf_set_u64(b, 772296, 101) in
  let _u3 = buf_set_u64(b, 772304, 7021802808247545698) in
  let _u4 = buf_set_u64(b, 772312, 7306372609525362544) in
  let _u5 = buf_set_u64(b, 772320, 3762299225194901092) in
  let _u6 = buf_set_u64(b, 772328, 1718379822) in
  let _u7 = buf_set_u64(b, 772336, 0) in
  let _u8 = buf_set_u64(b, 772344, 0) in
  let _u9 = buf_set_u64(b, 772352, 0) in
  let _u10 = buf_set_u64(b, 772368, 6877954509372224559) in
  let _u11 = buf_set_u64(b, 772376, 3472328296230778477) in
  let _u12 = buf_set_u64(b, 772384, 28829629446893616) in
  let _u13 = buf_set_u64(b, 772400, 7020664749254716717) in
  let _u14 = buf_set_u64(b, 772408, 108) in
  let _u15 = buf_set_u64(b, 772416, 12589) in
  let _u16 = buf_set_u64(b, 772424, 7957694959391485229) in
  let _u17 = buf_set_u64(b, 772432, 115) in
  let _u18 = buf_set_u64(b, 772440, 48) in
  let _u19 = buf_set_u64(b, 772448, 8241987958600838445) in
  let _u20 = buf_set_u64(b, 772456, 115) in
  let _u21 = buf_set_u64(b, 772464, 8241987958600838445) in
  let _u22 = buf_set_u64(b, 772472, 32770349001437741) in
  let _u23 = buf_set_u64(b, 772488, 8030878204395662637) in
  let _u24 = buf_set_u64(b, 772496, 1702125932) in
  let _u25 = buf_set_u64(b, 772512, 452790005037) in
  let _u26 = buf_set_u64(b, 772528, 8319607826889851216) in
  let _u27 = buf_set_u64(b, 772536, 7074937785511194482) in
  let _u28 = buf_set_u64(b, 772544, 28265) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap)
/// Initializes migration string constants block 2 in the arena.
fn mv_init_strs2(b:int) -> int =
  let _u1 = buf_set_u64(b, 772560, 8391088052093201442) in
  let _u2 = buf_set_u64(b, 772568, 2459029316184667233) in
  let _u3 = buf_set_u64(b, 772576, 3180214673768407408) in
  let _u4 = buf_set_u64(b, 772584, 8314037927975854090) in
  let _u5 = buf_set_u64(b, 772592, 6000802550304108143) in
  let _u6 = buf_set_u64(b, 772600, 4702425703459079519) in
  let _u7 = buf_set_u64(b, 772608, 5426660822980315971) in
  let _u8 = buf_set_u64(b, 772616, 175966754) in
  let _u9 = buf_set_u64(b, 772632, 8391088052093201442) in
  let _u10 = buf_set_u64(b, 772640, 2459029316184667233) in
  let _u11 = buf_set_u64(b, 772648, 3180214673650311526) in
  let _u12 = buf_set_u64(b, 772656, 8314037927975854090) in
  let _u13 = buf_set_u64(b, 772664, 5711446274245553775) in
  let _u14 = buf_set_u64(b, 772672, 4703551612072317005) in
  let _u15 = buf_set_u64(b, 772680, 755771454758669385) in
  let _u16 = buf_set_u64(b, 772696, 8391088052093201442) in
  let _u17 = buf_set_u64(b, 772704, 2459029316184667233) in
  let _u18 = buf_set_u64(b, 772712, 3180214673650311526) in
  let _u19 = buf_set_u64(b, 772720, 8314037927975854090) in
  let _u20 = buf_set_u64(b, 772728, 6000802550304108143) in
  let _u21 = buf_set_u64(b, 772736, 5714609719710598495) in
  let _u22 = buf_set_u64(b, 772744, 9010051728586136142) in
  let _u23 = buf_set_u64(b, 772752, 10) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap, openat, close, proc, unlinkat, exit_group)
/// Invokes the GS compiler/runner helper for migration verification.
fn mv_exec_gs(b:int) -> int =
  let _s1 = mv_init_strs1(b) in
  let _s2 = mv_init_strs2(b + (_s1 & 0)) in
  let pid = fx_mv_getpid() in
  let b0 = mv_stamp_pid8(b + ((_s1 + _s2) & 0), 772379, pid) in
  let cfd = fx_open_nf(b0 + 772304) in
  cfd < 0 ? 0 : (
    let ccl = fx_close(cfd) in
    let b1 = b0 + (ccl & 0) in
    let _u1 = buf_set_u64(b1, 772760, b1 + 772304) in
    let _u2 = buf_set_u64(b1, 772768, b1 + 772288) in
    let _u3 = buf_set_u64(b1, 772776, b1 + 150528) in
    let _u4 = buf_set_u64(b1, 772784, b1 + 772368) in
    let _u5 = buf_set_u64(b1, 772792, b1 + 772400) in
    let _u6 = buf_set_u64(b1, 772800, b1 + 772416) in
    let _u7 = buf_set_u64(b1, 772808, b1 + 772424) in
    let _u8 = buf_set_u64(b1, 772816, b1 + 772440) in
    let _u9 = buf_set_u64(b1, 772824, b1 + 772448) in
    let _u10 = buf_set_u64(b1, 772832, b1 + 772440) in
    let _u11 = buf_set_u64(b1, 772840, b1 + 772464) in
    let _u12 = buf_set_u64(b1, 772848, b1 + 772488) in
    let _u13 = buf_set_u64(b1, 772856, 0) in
    let _u14 = buf_set_u64(b1, 772864, 0) in
    let _u15 = buf_set_u64(b1, 772896, b1 + 772528) in
    let _u16 = buf_set_u64(b1, 772904, 0) in
    let _u17 = buf_set_u64(b1, 772912, 0) in
    let p1 = fx_mv_fork() in
    p1 < 0 ? 0 : (
      p1 == 0 ? (
        let ex1 = fx_execve(b1 + 772304, b1 + 772760, b1 + 772896) in
        fx_exit(ex1 >= 0 ? 127 : 127)
      ) : (
        let w1 = fx_mv_wait4(p1, b1 + 772928) in
        let st1 = bslice_get_u32_le(b1 + (w1 & 0), 772928) in
        st1 != 0 ? (
          let u1 = fx_evj_unlinkat(b1 + 772368) in
          u1 != 999999999 ? 2 : 2
        ) : (
          let _u18 = buf_set_u64(b1, 772760, b1 + 772368) in
          let _u19 = buf_set_u64(b1, 772768, 0) in
          let p2 = fx_mv_fork() in
          p2 < 0 ? (
            let u2 = fx_evj_unlinkat(b1 + 772368) in
            u2 != 999999999 ? 0 : 0
          ) : (
            p2 == 0 ? (
              let ex2 = fx_execve(b1 + 772368, b1 + 772760, b1 + 772912) in
              fx_exit(ex2 >= 0 ? 127 : 127)
            ) : (
              let w2 = fx_mv_wait4(p2, b1 + 772928) in
              let st2 = bslice_get_u32_le(b1 + (w2 & 0), 772928) in
              let u3 = fx_evj_unlinkat(b1 + 772368) in
              let _ch = u3 & 0 in
              st2 == 0 ? (1 + _ch) : (3 + _ch)
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, write, close, proc, unlinkat, exit_group)
/// Executes the migration-verify subcommand and checks parity.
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
/// Dispatches migration family subcommands.
fn cmd_migration(b:int, argc:int) -> int =
  st_eq(b, 149504, 202176) == 1 ? cmd_migration_plan(b, argc) : (
    st_eq(b, 149504, 202192) == 1 ? cmd_migration_file(b, argc) : (
      st_eq(b, 149504, 202208) == 1 ? cmd_migration_verify(b, argc) : (
        put_e(b, 164496, 6961) != 999999999 ? 1 : 1
      )
    )
  );

effect(mmap)
/// Initializes provider and guide output string literals in the arena.
fn pg_init_strs(b:int) -> int =
  let _u1 = buf_set_u64(b, 773000, 8243105097092919920) in
  let _u2 = buf_set_u64(b, 773008, 115) in
  let _u3 = buf_set_u64(b, 773016, 435476329831) in
  let _u4 = buf_set_u64(b, 773032, 8391173024907027827) in
  let _u5 = buf_set_u64(b, 773040, 0) in
  let _u6 = buf_set_u64(b, 773048, 8386109769549901417) in
  let _u7 = buf_set_u64(b, 773056, 3271701783884230505) in
  let _u8 = buf_set_u64(b, 773064, 8083806743134039139) in
  let _u9 = buf_set_u64(b, 773072, 8318822943647231858) in
  let _u10 = buf_set_u64(b, 773080, 474316237358) in
  let _u11 = buf_set_u64(b, 773096, 8386109769549901417) in
  let _u12 = buf_set_u64(b, 773104, 3271701783884230505) in
  let _u13 = buf_set_u64(b, 773112, 8083806743134039139) in
  let _u14 = buf_set_u64(b, 773120, 8318822943647231858) in
  let _u15 = buf_set_u64(b, 773128, 474316237358) in
  let _u16 = buf_set_u64(b, 773136, 0) in
  let _u17 = buf_set_u64(b, 773144, 0) in
  let _u18 = buf_set_u64(b, 773152, 0) in
  let _u19 = buf_set_u64(b, 773168, 8386109769549901417) in
  let _u20 = buf_set_u64(b, 773176, 3271701783884230505) in
  let _u21 = buf_set_u64(b, 773184, 7435288396792687715) in
  let _u22 = buf_set_u64(b, 773192, 8030879308033845621) in
  let _u23 = buf_set_u64(b, 773200, 110) in
  let _u24 = buf_set_u64(b, 773208, 8386109769549901417) in
  let _u25 = buf_set_u64(b, 773216, 3271701783884230505) in
  let _u26 = buf_set_u64(b, 773224, 7435288396792687715) in
  let _u27 = buf_set_u64(b, 773232, 8030879308033845621) in
  let _u28 = buf_set_u64(b, 773240, 110) in
  let _u29 = buf_set_u64(b, 773248, 0) in
  let _u30 = buf_set_u64(b, 773256, 0) in
  let _u31 = buf_set_u64(b, 773272, 8386109769549901417) in
  let _u32 = buf_set_u64(b, 773280, 3271701783884230505) in
  let _u33 = buf_set_u64(b, 773288, 7435288396792687715) in
  let _u34 = buf_set_u64(b, 773296, 7810775982304160117) in
  let _u35 = buf_set_u64(b, 773304, 8316510739580807270) in
  let _u36 = buf_set_u64(b, 773312, 28271) in
  let _u37 = buf_set_u64(b, 773320, 8386109769549901417) in
  let _u38 = buf_set_u64(b, 773328, 3271701783884230505) in
  let _u39 = buf_set_u64(b, 773336, 7435288396792687715) in
  let _u40 = buf_set_u64(b, 773344, 7810775982304160117) in
  let _u41 = buf_set_u64(b, 773352, 8316510739580807270) in
  let _u42 = buf_set_u64(b, 773360, 28271) in
  let _u43 = buf_set_u64(b, 773368, 0) in
  let _u44 = buf_set_u64(b, 773376, 0) in
  let _u45 = buf_set_u64(b, 773384, 0) in
  let _u46 = buf_set_u64(b, 773504, 2336936577129475669) in
  let _u47 = buf_set_u64(b, 773512, 7306080448464048967) in
  let _u48 = buf_set_u64(b, 773520, 2924054276174880) in
  b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b + b;

effect(mmap, read, write)
/// Streams one chunk between a source descriptor pair without buffering the whole file.
fn step_stream_fd(b:int, i:int) -> int =
  buf_u64(b, 773408) != 0 ? (b + (i & 0)) : (
    let fd = buf_u64(b, 773400) in
    let n = fx_read(fd, b, 65536) in
    n <= 0 ? (let _bsw17 = buf_set_u64(b, 773408, n < 0 ? 2 : 1) in b) : (
      let w = fx_write(1, b, n) in
      w < 0 ? (let _bsw18 = buf_set_u64(b, 773408, 2) in b) : (b + (w & 0))
    )
  );

effect(mmap, openat, read, write, close)
/// Copies a file stream between two descriptors opened with O_NOFOLLOW.
fn stream_file_nf_pair(b:int, rel_off:int, abs_off:int) -> int =
  let fd0 = fx_open_nf(b + rel_off) in
  let fd = fd0 >= 0 ? fd0 : fx_open_nf(b + abs_off) in
  fd < 0 ? 1 : (
    let _u1 = buf_set_u64(b, 773400, fd) in
    let _u2 = buf_set_u64(b, 773408, 0) in
    let s2 = iterate(step_stream_fd, 64, b) in
    let err = buf_u64(s2, 773408) in
    let _cl = fx_close(fd) in
    err == 1 ? (_cl != 999999999 ? 0 : 0) : (_cl != 999999999 ? 1 : 1)
  );

effect(mmap, openat, read, write, close)
/// Prints supported package provider metadata.
fn cmd_providers(b:int) -> int =
  stream_file_nf_pair(b, 773048, 773096);

effect(mmap, openat, read, write, close)
/// Prints concise usage guide output for the package CLI.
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
/// Reports pending core package subcommand status.
fn cmd_core_pending(b:int) -> int =
  let e = put_e(b, 164096, 60) + put_ecstr(b, 149504) + put_e(b, 164160, 3) in
  e != 999999999 ? 1 : 1;

effect(mmap, proc, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
/// Dispatches parsed package CLI subcommands and returns the exit code.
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
/// Entry point initializing arena buffers and invoking run_main.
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
