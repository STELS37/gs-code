// tools/gs-logistics-guard/de3_manager_project_namespace_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B2 (salt=135862)
// Pure-GS zero-libc O_NOFOLLOW|O_DIRECTORY|O_CLOEXEC guard for office-manager-project-namespace.timer (1min).
// Mirrors manager_project_namespace.py / manager_hygiene.py --namespace-only:
//   - Top-level namespace check (forbidden prefixes, canonical "Office Managers" allowlist)
//   - Recursive bounded DFS over 7 workspace containers (max_depth=12, max_scan_dirs=20000)
//   - Prunes 9 cache/vcs/build dirs, symlink-loop safe (skips DT_LNK and -ELOOP/-ENOTDIR)
//   - Strict \0-terminated CLI flags: --dry-run, --apply, --state <path>, --selftest, or single <root>
//   - Atomic snapshot write on --apply (<state>.gs-tmp, O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC, fsync, fchmod 0644, rename)
// Exit: 0=CLEAN/PASS, 1=DRIFT, 2=IO_ERR/STATE_ERR/LIMIT, 64=ARGS_ERR.

/// Reads an unsigned byte from raw memory at address a.
effect(mmap) fn pn_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value v to raw memory at address a.
effect(mmap) fn pn_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Checks whether a CLI argument matches --selftest.
effect(mmap) fn pn_is_selftest(b:int) -> int =
  (buf_u64(b, 0) == 7310580710873705773 && buf_u64(b, 3) == 32777976880196709) ? 1 : 0;
/// Checks whether a CLI argument matches --dry-run.
effect(mmap) fn pn_is_dry_run(b:int) -> int =
  (buf_u64(b, 0) == 8462876649416043821 && buf_u64(b, 2) == 31091380687827556) ? 1 : 0;
/// Checks whether a CLI argument matches --apply.
effect(mmap) fn pn_is_apply(b:int) -> int =
  (buf_u64(b, 0) == 34177702359543085) ? 1 : 0;
/// Checks whether a CLI argument matches --state.
effect(mmap) fn pn_is_state_flag(b:int) -> int =
  (buf_u64(b, 0) == 28556934562131245) ? 1 : 0;

/// Populates the buffer with the default scan root path.
effect(mmap) fn pn_fill_default_root(b:int) -> int =
  let _b0 = buf_set_u64(b, 0, 8030604434708001583) in
  let _b8 = buf_set_byte(b, 8, 106) in
  let _b9 = buf_set_byte(b, 9, 101) in
  let _b10 = buf_set_byte(b, 10, 99) in
  let _b11 = buf_set_byte(b, 11, 116) in
  let _b12 = buf_set_byte(b, 12, 115) in
  let _z = buf_set_byte(b, 13, 0) in
  13 + ((_b0 + _b8 + _b9 + _b10 + _b11 + _b12 + _z) & 0);
/// Populates the buffer with the default state file path.
effect(mmap) fn pn_fill_default_state(b:int) -> int =
  let _b0 = buf_set_u64(b, 0, 3418922014267695407) in
  let _b8 = buf_set_u64(b, 8, 8319383698888684144) in
  let _b16 = buf_set_u64(b, 16, 2334381286202167087) in
  let _b24 = buf_set_u64(b, 24, 8318822956397388109) in
  let _b32 = buf_set_u64(b, 32, 3415263854344757039) in
  let _b40 = buf_set_u64(b, 40, 3415257274269530472) in
  let _b48 = buf_set_u64(b, 48, 6878231818130125424) in
  let _b56 = buf_set_u64(b, 56, 7161128523421016430) in
  let _b64 = buf_set_u64(b, 64, 8391162081246469989) in
  let _b72 = buf_set_byte(b, 72, 46) in
  let _b73 = buf_set_byte(b, 73, 106) in
  let _b74 = buf_set_byte(b, 74, 115) in
  let _b75 = buf_set_byte(b, 75, 111) in
  let _b76 = buf_set_byte(b, 76, 110) in
  let _z = buf_set_byte(b, 77, 0) in
  77 + ((_b0 + _b8 + _b16 + _b24 + _b32 + _b40 + _b48 + _b56 + _b64 + _b72 + _b73 + _b74 + _b75 + _b76 + _z) & 0);

/// Appends the .gs-tmp temporary suffix to the path buffer.
effect(mmap) fn pn_app_gstmp(b:int, o:int) -> int =
  let _b0 = buf_set_byte(b, o + 0, 46) in
  let _b1 = buf_set_byte(b, o + 1, 103) in
  let _b2 = buf_set_byte(b, o + 2, 115) in
  let _b3 = buf_set_byte(b, o + 3, 45) in
  let _b4 = buf_set_byte(b, o + 4, 116) in
  let _b5 = buf_set_byte(b, o + 5, 109) in
  let _b6 = buf_set_byte(b, o + 6, 112) in
  o + 7 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6) & 0);
/// Appends the success status JSON prefix to the output buffer.
effect(mmap) fn pn_app_ok_pre(b:int, o:int) -> int =
  let _u0 = buf_set_u64(b, o + 0, 8247280737127965307) in
  let _u1 = buf_set_u64(b, o + 8, 8241997878880134517) in
  let _u2 = buf_set_u64(b, o + 16, 6859938138160767588) in
  let _u3 = buf_set_u64(b, o + 24, 6877671075638829421) in
  let _u4 = buf_set_u64(b, o + 32, 6878231818130125424) in
  let _u5 = buf_set_u64(b, o + 40, 7161128523421016430) in
  let _u6 = buf_set_u64(b, o + 48, 2478231457867718501) in
  let _u7 = buf_set_u64(b, o + 56, 4189038612248207916) in
  let _u8 = buf_set_u64(b, o + 64, 2462398304717452081) in
  let _u9 = buf_set_u64(b, o + 72, 2466321565078353011) in
  let _u10 = buf_set_u64(b, o + 80, 2462380815762672707) in
  let _u11 = buf_set_u64(b, o + 88, 6873730456246903667) in
  let _u12 = buf_set_u64(b, o + 94, 4189037538639634276) in
  o + 102 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12) & 0);
/// Appends the dry-run status JSON prefix to the output buffer.
effect(mmap) fn pn_app_dr_pre(b:int, o:int) -> int =
  let _u0 = buf_set_u64(b, o + 0, 7018360988809241211) in
  let _u1 = buf_set_u64(b, o + 8, 7022632590425551724) in
  let _u2 = buf_set_u64(b, o + 16, 3703476366749099122) in
  let _u3 = buf_set_u64(b, o + 24, 8243108361132928351) in
  let _u4 = buf_set_u64(b, o + 32, 8386658438904705119) in
  let _u5 = buf_set_u64(b, o + 40, 7021238698534596191) in
  let _u6 = buf_set_u64(b, o + 48, 7237954708011181411) in
  let _u7 = buf_set_u64(b, o + 56, 2482728460387232802) in
  let _u8 = buf_set_u64(b, o + 64, 3184667501542977850) in
  let _u9 = buf_set_u64(b, o + 72, 4189022153933615906) in
  let _u10 = buf_set_u64(b, o + 80, 3180196947731563554) in
  let _u11 = buf_set_u64(b, o + 88, 7234309796799935266) in
  let _u12 = buf_set_u64(b, o + 95, 4189037538639634276) in
  o + 103 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12) & 0);
/// Appends the I/O error status JSON prefix to the output buffer.
effect(mmap) fn pn_app_io_pre(b:int, o:int) -> int =
  let _u0 = buf_set_u64(b, o + 0, 7018360988809241211) in
  let _u1 = buf_set_u64(b, o + 8, 7022632590425551724) in
  let _u2 = buf_set_u64(b, o + 16, 3703476366749099122) in
  let _u3 = buf_set_u64(b, o + 24, 8243108361132928351) in
  let _u4 = buf_set_u64(b, o + 32, 8386658438904705119) in
  let _u5 = buf_set_u64(b, o + 40, 7021238698534596191) in
  let _u6 = buf_set_u64(b, o + 48, 7237954708011181411) in
  let _u7 = buf_set_u64(b, o + 56, 2482728460387232802) in
  let _u8 = buf_set_u64(b, o + 64, 3184667501542977850) in
  let _u9 = buf_set_u64(b, o + 72, 4189022153933615906) in
  let _u10 = buf_set_u64(b, o + 80, 2473129603285076258) in
  let _u11 = buf_set_u64(b, o + 88, 7308900609828266540) in
  let _u12 = buf_set_u64(b, o + 96, 4189037538639634276) in
  o + 104 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12) & 0);
/// Appends the closing JSON suffix for status output.
effect(mmap) fn pn_app_out_end(b:int, o:int) -> int =
  let _u0 = buf_set_u64(b, o + 0, 7306069466137043500) in
  let _u1 = buf_set_u64(b, o + 8, 3184662012259497072) in
  let _u2 = buf_set_u64(b, o + 16, 7017579498252102946) in
  let _u3 = buf_set_u64(b, o + 24, 4189037538639634286) in
  let _u4 = buf_set_u64(b, o + 31, 755813295993139770) in
  o + 39 + ((_u0 + _u1 + _u2 + _u3 + _u4) & 0);
/// Appends the opening JSON prefix for apply state output.
effect(mmap) fn pn_app_j_pre(b:int, o:int) -> int =
  let _u0 = buf_set_u64(b, o + 0, 8247280737127965307) in
  let _u1 = buf_set_u64(b, o + 8, 8241997878880134517) in
  let _u2 = buf_set_u64(b, o + 16, 6859938138160767588) in
  let _u3 = buf_set_u64(b, o + 24, 6877671075638829421) in
  let _u4 = buf_set_u64(b, o + 32, 6878231818130125424) in
  let _u5 = buf_set_u64(b, o + 40, 7161128523421016430) in
  let _u6 = buf_set_u64(b, o + 48, 2478231457867718501) in
  let _u7 = buf_set_u64(b, o + 56, 4189038612248207916) in
  let _u8 = buf_set_u64(b, o + 64, 2462398304717452081) in
  let _u9 = buf_set_u64(b, o + 72, 4189017725888652147) in
  let _u10 = buf_set_u64(b, o + 80, 3271130008695238434) in
  let _u11 = buf_set_u64(b, o + 88, 3274791373742432621) in
  let _u12 = buf_set_u64(b, o + 96, 3275352116233728624) in
  let _u13 = buf_set_u64(b, o + 104, 7161128523421016430) in
  let _u14 = buf_set_u64(b, o + 112, 7863896424712646501) in
  let _u15 = buf_set_u64(b, o + 120, 8097791238069380207) in
  let _u16 = buf_set_u64(b, o + 128, 7166109005028879472) in
  let _u17 = buf_set_u64(b, o + 136, 7813865678663806561) in
  let _u18 = buf_set_u64(b, o + 144, 8462954442816582757) in
  let _u19 = buf_set_u64(b, o + 152, 7594316236207565925) in
  let _u20 = buf_set_u64(b, o + 160, 8462091486227620196) in
  let _u21 = buf_set_u64(b, o + 168, 7863896484987696238) in
  let _u22 = buf_set_u64(b, o + 176, 7526764458020927585) in
  let _u23 = buf_set_u64(b, o + 184, 7020304967356463650) in
  let _u24 = buf_set_u64(b, o + 192, 7232620891139694456) in
  let _u25 = buf_set_u64(b, o + 200, 3472330537970135657) in
  let _u26 = buf_set_u64(b, o + 208, 7953747763058716720) in
  let _u27 = buf_set_u64(b, o + 216, 8318827341524788590) in
  let _u28 = buf_set_u64(b, o + 218, 4189037538639634276) in
  o + 226 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28) & 0);
/// Appends the middle JSON delimiter for apply state output.
effect(mmap) fn pn_app_j_mid(b:int, o:int) -> int =
  let _u0 = buf_set_u64(b, o + 0, 7308900609828266540) in
  let _u1 = buf_set_u64(b, o + 8, 7307497714779250532) in
  let _u2 = buf_set_u64(b, o + 11, 4189037482805982318) in
  o + 19 + ((_u0 + _u1 + _u2) & 0);
/// Appends the closing JSON suffix for apply state output.
effect(mmap) fn pn_app_j_end(b:int, o:int) -> int =
  let _u0 = buf_set_u64(b, o + 0, 2478515131851678252) in
  let _u1 = buf_set_u64(b, o + 8, 2471985011360997946) in
  let _u2 = buf_set_u64(b, o + 10, 755798031965965379) in
  o + 18 + ((_u0 + _u1 + _u2) & 0);

/// Returns 1 if the directory entry name is '.' or '..'.
effect(mmap) fn pn_is_dot_or_dotdot(b:int, o:int) -> int =
  buf_byte(b, o) != 46 ? 0 :
  buf_byte(b, o + 1) == 0 ? 1 :
  (buf_byte(b, o + 1) == 46 && buf_byte(b, o + 2) == 0) ? 1 : 0;

/// Checks whether a directory name matches a canonical namespace.
effect(mmap) fn pn_is_canonical(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 5557553417819678287 && buf_u64(b, o + 8) == 32495402173427297) ? 1 : 0;

/// Matches the first workspace container directory name.
effect(mmap) fn pn_wc_0(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7146496201203343662 && buf_u64(b, o + 6) == 32481147311907629) ? 1 : 0;
/// Matches the second workspace container directory name.
effect(mmap) fn pn_wc_1(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 8587648081961902382 && buf_u64(b, o + 8) == 7305790156125729391 && buf_u64(b, o + 10) == 32481099832652651) ? 1 : 0;
/// Matches the third workspace container directory name.
effect(mmap) fn pn_wc_2(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7310575213483354414 && buf_u64(b, o + 2) == 28259048196173683) ? 1 : 0;
/// Matches the fourth workspace container directory name.
effect(mmap) fn pn_wc_3(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7310033150005966638 && buf_u64(b, o + 3) == 32481108708060018) ? 1 : 0;
/// Matches the fifth workspace container directory name.
effect(mmap) fn pn_wc_4(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7310033150005966687 && buf_u64(b, o + 3) == 32481108708060018) ? 1 : 0;
/// Matches the sixth workspace container directory name.
effect(mmap) fn pn_wc_5(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7306371814822932343 && buf_u64(b, o + 2) == 32481108708060018) ? 1 : 0;
/// Matches the seventh workspace container directory name.
effect(mmap) fn pn_wc_6(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7161128523522010999 && buf_u64(b, o + 3) == 32481099832652651) ? 1 : 0;

/// Returns 1 if the name is a recognized workspace container directory.
effect(mmap) fn pn_is_ws_container(b:int, o:int) -> int =
  pn_wc_0(b, o) == 1 ? 1 :
  pn_wc_1(b, o) == 1 ? 1 :
  pn_wc_2(b, o) == 1 ? 1 :
  pn_wc_3(b, o) == 1 ? 1 :
  pn_wc_4(b, o) == 1 ? 1 :
  pn_wc_5(b, o) == 1 ? 1 :
  pn_wc_6(b, o) == 1 ? 1 : 0;

/// Matches the first pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_0(b:int, o:int) -> int =
  (buf_byte(b, o + 0) == 46 && buf_byte(b, o + 1) == 103 && buf_byte(b, o + 2) == 105 && buf_byte(b, o + 3) == 116 && buf_byte(b, o + 4) == 0) ? 1 : 0;
/// Matches the second pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_1(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7237123382698078062 && buf_u64(b, o + 5) == 32481138822115181) ? 1 : 0;
/// Matches the third pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_2(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 28548151035193134) ? 1 : 0;
/// Matches the fourth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_3(b:int, o:int) -> int =
  (buf_byte(b, o + 0) == 46 && buf_byte(b, o + 1) == 118 && buf_byte(b, o + 2) == 101 && buf_byte(b, o + 3) == 110 && buf_byte(b, o + 4) == 118 && buf_byte(b, o + 5) == 0) ? 1 : 0;
/// Matches the fifth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_4(b:int, o:int) -> int =
  (buf_byte(b, o + 0) == 118 && buf_byte(b, o + 1) == 101 && buf_byte(b, o + 2) == 110 && buf_byte(b, o + 3) == 118 && buf_byte(b, o + 4) == 0) ? 1 : 0;
/// Matches the sixth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_5(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7521962882505924447 && buf_u64(b, o + 4) == 26845011935191395) ? 1 : 0;
/// Matches the seventh pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_6(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 6878249410484596782 && buf_u64(b, o + 6) == 28543748692729716) ? 1 : 0;
/// Matches the eighth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_7(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7017557619556052270 && buf_u64(b, o + 4) == 28543748692729721) ? 1 : 0;
/// Matches the ninth pruned directory name skipped during DFS.
effect(mmap) fn pn_pr_8(b:int, o:int) -> int =
  (buf_u64(b, o + 0) == 7017557537783640622 && buf_u64(b, o + 4) == 28543748692729702) ? 1 : 0;

/// Returns 1 if the directory name should be pruned from traversal.
effect(mmap) fn pn_is_pruned(b:int, o:int) -> int =
  pn_pr_0(b, o) == 1 ? 1 :
  pn_pr_1(b, o) == 1 ? 1 :
  pn_pr_2(b, o) == 1 ? 1 :
  pn_pr_3(b, o) == 1 ? 1 :
  pn_pr_4(b, o) == 1 ? 1 :
  pn_pr_5(b, o) == 1 ? 1 :
  pn_pr_6(b, o) == 1 ? 1 :
  pn_pr_7(b, o) == 1 ? 1 :
  pn_pr_8(b, o) == 1 ? 1 : 0;

/// Converts an ASCII byte to lowercase alphanumeric or 0.
fn pn_to_alnum_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) :
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) ? c : 0;

/// Processes one byte in the identifier normalization loop.
effect(mmap) fn pn_norm_step(acc:int, _k:int, st:int) -> int =
  buf_u64(st, 48) != 0 ? acc : (
    let idx = buf_u64(st, 24) in
    let olen = buf_u64(st, 32) in
    let c = buf_byte(buf_u64(st, 0), buf_u64(st, 8) + idx) in
    (c == 0 || olen >= 250) ? (let _d = buf_set_u64(st, 48, 1) in acc + (_d & 0)) : (
      let al = pn_to_alnum_lower(c) in
      let _ni = buf_set_u64(st, 24, idx + 1) in
      al != 0 ? (
        let _w = pn_sb(buf_u64(st, 16), olen, al) in
        let _l = buf_set_u64(st, 32, olen + 1) in
        let _f = buf_set_u64(st, 40, 0) in
        acc + ((_ni + _w + _l + _f) & 0)
      ) : (
        (olen == 0 || buf_u64(st, 40) == 1) ? (acc + (_ni & 0)) : (
          let _w = pn_sb(buf_u64(st, 16), olen, 45) in
          let _l = buf_set_u64(st, 32, olen + 1) in
          let _f = buf_set_u64(st, 40, 1) in
          acc + ((_ni + _w + _l + _f) & 0)
        )
      )
    )
  );

/// Normalizes a directory name into lowercase alphanumeric tokens.
effect(mmap) fn pn_normalize(st:int, src:int, soff:int, nbuf:int) -> int =
  let _0 = buf_set_u64(st, 0, src) in
  let _1 = buf_set_u64(st, 8, soff) in
  let _2 = buf_set_u64(st, 16, nbuf) in
  let _3 = buf_set_u64(st, 24, 0) in
  let _4 = buf_set_u64(st, 32, 0) in
  let _5 = buf_set_u64(st, 40, 0) in
  let _6 = buf_set_u64(st, 48, 0) in
  let _r = iterate(pn_norm_step, 255, 0 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), st) in
  let raw_len = buf_u64(st, 32) in
  let nlen = (raw_len > 0 && buf_byte(nbuf, raw_len - 1) == 45) ? (raw_len - 1) : raw_len in
  let _z = buf_set_byte(nbuf, nlen, 0) in
  nlen + ((_r + _z) & 0);

/// Returns 1 if a byte index sits at a token boundary.
effect(mmap) fn pn_bnd(b:int, nlen:int, plen:int) -> int =
  (nlen == plen || (nlen > plen && buf_byte(b, plen) == 45)) ? 1 : 0;

/// Matches the forbidden office_manager namespace pattern.
effect(mmap) fn pn_m_office_mgr(b:int, n:int) -> int =
  (buf_byte(b, 0) == 111 && buf_byte(b, 1) == 102 && buf_byte(b, 2) == 102 && buf_byte(b, 3) == 105 &&
   buf_byte(b, 4) == 99 && buf_byte(b, 5) == 101 && buf_byte(b, 6) == 45 && buf_byte(b, 7) == 109 &&
   buf_byte(b, 8) == 97 && buf_byte(b, 9) == 110 && buf_byte(b, 10) == 97 && buf_byte(b, 11) == 103 &&
   buf_byte(b, 12) == 101 && buf_byte(b, 13) == 114 &&
   (pn_bnd(b, n, 14) == 1 || (n >= 15 && buf_byte(b, 14) == 115 && pn_bnd(b, n, 15) == 1))) ? 1 : 0;

/// Matches the forbidden office_mail namespace pattern.
effect(mmap) fn pn_m_office_mail(b:int, n:int) -> int =
  (buf_byte(b, 0) == 111 && buf_byte(b, 1) == 102 && buf_byte(b, 2) == 102 && buf_byte(b, 3) == 105 &&
   buf_byte(b, 4) == 99 && buf_byte(b, 5) == 101 && buf_byte(b, 6) == 45 && buf_byte(b, 7) == 109 &&
   buf_byte(b, 8) == 97 && buf_byte(b, 9) == 105 && buf_byte(b, 10) == 108 && pn_bnd(b, n, 11) == 1) ? 1 : 0;

/// Matches the forbidden logistics_manager namespace pattern.
effect(mmap) fn pn_m_logistics_mgr(b:int, n:int) -> int =
  (buf_byte(b, 0) == 108 && buf_byte(b, 1) == 111 && buf_byte(b, 2) == 103 && buf_byte(b, 3) == 105 &&
   buf_byte(b, 4) == 115 && buf_byte(b, 5) == 116 && buf_byte(b, 6) == 105 && buf_byte(b, 7) == 99 &&
   buf_byte(b, 8) == 115 && buf_byte(b, 9) == 45 && buf_byte(b, 10) == 109 && buf_byte(b, 11) == 97 &&
   buf_byte(b, 12) == 110 && buf_byte(b, 13) == 97 && buf_byte(b, 14) == 103 && buf_byte(b, 15) == 101 &&
   buf_byte(b, 16) == 114 &&
   (pn_bnd(b, n, 17) == 1 || (n >= 18 && buf_byte(b, 17) == 115 && pn_bnd(b, n, 18) == 1))) ? 1 : 0;

/// Matches the forbidden sales_manager namespace pattern.
effect(mmap) fn pn_m_sales_mgr(b:int, n:int) -> int =
  (buf_byte(b, 0) == 115 && buf_byte(b, 1) == 97 && buf_byte(b, 2) == 108 && buf_byte(b, 3) == 101 &&
   buf_byte(b, 4) == 115 && buf_byte(b, 5) == 45 && buf_byte(b, 6) == 109 && buf_byte(b, 7) == 97 &&
   buf_byte(b, 8) == 110 && buf_byte(b, 9) == 97 && buf_byte(b, 10) == 103 && buf_byte(b, 11) == 101 &&
   buf_byte(b, 12) == 114 &&
   (pn_bnd(b, n, 13) == 1 || (n >= 14 && buf_byte(b, 13) == 115 && pn_bnd(b, n, 14) == 1))) ? 1 : 0;

/// Matches the forbidden bank_account_manager namespace pattern.
effect(mmap) fn pn_m_bank_account_mgr(b:int, n:int) -> int =
  (buf_byte(b, 0) == 98 && buf_byte(b, 1) == 97 && buf_byte(b, 2) == 110 && buf_byte(b, 3) == 107 &&
   buf_byte(b, 4) == 45 && buf_byte(b, 5) == 97 && buf_byte(b, 6) == 99 && buf_byte(b, 7) == 99 &&
   buf_byte(b, 8) == 111 && buf_byte(b, 9) == 117 && buf_byte(b, 10) == 110 && buf_byte(b, 11) == 116 &&
   buf_byte(b, 12) == 45 && buf_byte(b, 13) == 109 && buf_byte(b, 14) == 97 && buf_byte(b, 15) == 110 &&
   buf_byte(b, 16) == 97 && buf_byte(b, 17) == 103 && buf_byte(b, 18) == 101 && buf_byte(b, 19) == 114 &&
   pn_bnd(b, n, 20) == 1) ? 1 : 0;

/// Matches the forbidden bank_credit_manager namespace pattern.
effect(mmap) fn pn_m_bank_credit_mgr(b:int, n:int) -> int =
  (buf_byte(b, 0) == 98 && buf_byte(b, 1) == 97 && buf_byte(b, 2) == 110 && buf_byte(b, 3) == 107 &&
   buf_byte(b, 4) == 45 && buf_byte(b, 5) == 99 && buf_byte(b, 6) == 114 && buf_byte(b, 7) == 101 &&
   buf_byte(b, 8) == 100 && buf_byte(b, 9) == 105 && buf_byte(b, 10) == 116 && buf_byte(b, 11) == 45 &&
   buf_byte(b, 12) == 109 && buf_byte(b, 13) == 97 && buf_byte(b, 14) == 110 && buf_byte(b, 15) == 97 &&
   buf_byte(b, 16) == 103 && buf_byte(b, 17) == 101 && buf_byte(b, 18) == 114 && pn_bnd(b, n, 19) == 1) ? 1 : 0;

/// Matches the forbidden banking_managers namespace pattern.
effect(mmap) fn pn_m_banking_mgrs(b:int, n:int) -> int =
  (buf_byte(b, 0) == 98 && buf_byte(b, 1) == 97 && buf_byte(b, 2) == 110 && buf_byte(b, 3) == 107 &&
   buf_byte(b, 4) == 105 && buf_byte(b, 5) == 110 && buf_byte(b, 6) == 103 && buf_byte(b, 7) == 45 &&
   buf_byte(b, 8) == 109 && buf_byte(b, 9) == 97 && buf_byte(b, 10) == 110 && buf_byte(b, 11) == 97 &&
   buf_byte(b, 12) == 103 && buf_byte(b, 13) == 101 && buf_byte(b, 14) == 114 && buf_byte(b, 15) == 115 &&
   pn_bnd(b, n, 16) == 1) ? 1 : 0;

/// Matches the forbidden executive_manager namespace pattern.
effect(mmap) fn pn_m_exec_mgr(b:int, n:int) -> int =
  (buf_byte(b, 0) == 101 && buf_byte(b, 1) == 120 && buf_byte(b, 2) == 101 && buf_byte(b, 3) == 99 &&
   buf_byte(b, 4) == 117 && buf_byte(b, 5) == 116 && buf_byte(b, 6) == 105 && buf_byte(b, 7) == 118 &&
   buf_byte(b, 8) == 101 && buf_byte(b, 9) == 45 && buf_byte(b, 10) == 109 && buf_byte(b, 11) == 97 &&
   buf_byte(b, 12) == 110 && buf_byte(b, 13) == 97 && buf_byte(b, 14) == 103 && buf_byte(b, 15) == 101 &&
   buf_byte(b, 16) == 114 && pn_bnd(b, n, 17) == 1) ? 1 : 0;

/// Returns 1 if the normalized name matches any forbidden manager namespace.
effect(mmap) fn pn_is_forbidden(b:int, n:int) -> int =
  n < 11 ? 0 :
  pn_m_office_mgr(b, n) == 1 ? 1 :
  pn_m_office_mail(b, n) == 1 ? 1 :
  pn_m_logistics_mgr(b, n) == 1 ? 1 :
  pn_m_sales_mgr(b, n) == 1 ? 1 :
  pn_m_bank_account_mgr(b, n) == 1 ? 1 :
  pn_m_bank_credit_mgr(b, n) == 1 ? 1 :
  pn_m_banking_mgrs(b, n) == 1 ? 1 :
  pn_m_exec_mgr(b, n) == 1 ? 1 : 0;

/// Copies one byte of a C string during bounded copy.
effect(mmap) fn pn_copy_step(acc:int, _k:int, st:int) -> int =
  buf_u64(st, 288) != 0 ? acc : (
    let pos = buf_u64(st, 280) in
    let lim = buf_u64(st, 272) in
    let c = buf_byte(buf_u64(st, 256), pos) in
    (c == 0 || pos >= lim) ? (
      let _z = pn_sb(buf_u64(st, 264), pos, 0) in
      let _d = buf_set_u64(st, 288, 1) in
      acc + ((_z + _d) & 0)
    ) : (
      let _w = pn_sb(buf_u64(st, 264), pos, c) in
      let _p = buf_set_u64(st, 280, pos + 1) in
      acc + ((_w + _p) & 0)
    )
  );

/// Copies a NUL-terminated C string into a destination buffer.
effect(mmap) fn pn_copy_cstr(st:int, src:int, dst:int, max_len:int) -> int =
  let _0 = buf_set_u64(st, 256, src) in
  let _1 = buf_set_u64(st, 264, dst) in
  let _2 = buf_set_u64(st, 272, max_len) in
  let _3 = buf_set_u64(st, 280, 0) in
  let _4 = buf_set_u64(st, 288, 0) in
  let _r = iterate(pn_copy_step, max_len + 1, 0 + ((_0 + _1 + _2 + _3 + _4) & 0), st) in
  buf_u64(st, 280) + (_r & 0);

/// Appends one byte of a C string during bounded append.
effect(mmap) fn pn_app_step(acc:int, _k:int, st:int) -> int =
  buf_u64(st, 288) != 0 ? acc : (
    let pos = buf_u64(st, 280) in
    let dst_off = buf_u64(st, 264) + pos in
    let c = buf_byte(buf_u64(st, 256), pos) in
    c == 0 ? (
      let _d = buf_set_u64(st, 288, 1) in
      acc + (_d & 0)
    ) : (
      dst_off >= buf_u64(st, 272) ? (
        let _d = buf_set_u64(st, 288, 2) in
        acc + (_d & 0)
      ) : (
        let _w = pn_sb(buf_u64(st, 312), dst_off, c) in
        let _p = buf_set_u64(st, 280, pos + 1) in
        acc + ((_w + _p) & 0)
      )
    )
  );

/// Appends a NUL-terminated C string to a destination buffer.
effect(mmap) fn pn_app_cstr(st:int, dst:int, off:int, cap:int, src:int) -> int =
  let _0 = buf_set_u64(st, 312, dst) in
  let _1 = buf_set_u64(st, 256, src) in
  let _2 = buf_set_u64(st, 264, off) in
  let _3 = buf_set_u64(st, 272, cap) in
  let _4 = buf_set_u64(st, 280, 0) in
  let _5 = buf_set_u64(st, 288, 0) in
  let _r = iterate(pn_app_step, 512, 0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0), st) in
  let fl = buf_u64(st, 288) in
  let noff = off + buf_u64(st, 280) in
  fl == 2 ? (0 - 1) : (
    let _z = buf_set_byte(dst, noff, 0) in
    noff + ((_r + _z) & 0)
  );

/// Formats an unsigned 64-bit integer into reversed decimal digits.
effect(mmap) fn pn_fmt_u64_rev(acc:int, _k:int, st:int) -> int =
  let v = buf_u64(st, 304) in
  v == 0 ? acc : (
    let pos = buf_u64(st, 296) in
    let d = v % 10 in
    let _w = pn_sb(buf_u64(st, 312), pos, 48 + d) in
    let _p = buf_set_u64(st, 296, pos + 1) in
    let _v = buf_set_u64(st, 304, v / 10) in
    acc + ((_w + _p + _v) & 0)
  );

/// Reverses formatted decimal digits into the destination buffer.
effect(mmap) fn pn_fmt_copy_rev(acc:int, _k:int, st:int) -> int =
  let i = buf_u64(st, 280) in
  let len = buf_u64(st, 272) in
  i >= len ? acc : (
    let b = buf_byte(st + 512, len - 1 - i) in
    let _w = pn_sb(buf_u64(st, 256), buf_u64(st, 264) + i, b) in
    let _p = buf_set_u64(st, 280, i + 1) in
    acc + ((_w + _p) & 0)
  );

/// Formats an unsigned 64-bit integer as decimal ASCII.
effect(mmap) fn pn_fmt_u64(st:int, dst:int, off:int, v:int) -> int =
  v == 0 ? (
    let _w = buf_set_byte(dst, off, 48) in
    off + 1 + (_w & 0)
  ) : (
    let tmp = st + 512 in
    let _0 = buf_set_u64(st, 296, 0) in
    let _1 = buf_set_u64(st, 304, v) in
    let _2 = buf_set_u64(st, 312, tmp) in
    let _r = iterate(pn_fmt_u64_rev, 20, 0 + ((_0 + _1 + _2) & 0), st) in
    let len = buf_u64(st, 296) in
    let _3 = buf_set_u64(st, 280, 0) in
    let _4 = buf_set_u64(st, 272, len) in
    let _5 = buf_set_u64(st, 264, off) in
    let _6 = buf_set_u64(st, 256, dst) in
    let _cp = iterate(pn_fmt_copy_rev, 20, 0 + ((_3 + _4 + _5 + _6 + _r) & 0), st) in
    off + len + (_cp & 0)
  );

/// Joins a parent directory path and child entry name with '/'.
effect(mmap) fn pn_join_path(st:int, pbuf:int, plen:int, dbuf:int, noff:int, cbuf:int) -> int =
  let _0 = pn_copy_cstr(st, pbuf, cbuf, 490) in
  let o1 = (plen > 0 && buf_byte(cbuf, plen - 1) == 47) ? plen : (
    let _s = buf_set_byte(cbuf, plen, 47) in
    plen + 1 + (_s & 0)
  ) in
  let o2 = pn_app_cstr(st, cbuf, o1, 500, dbuf + noff) in
  o2 < 0 ? (0 - 1) : (o2 + (_0 & 0));

/// Pushes a directory path onto the iterative DFS stack.
effect(mmap) fn pn_stk_push(st:int, depth:int, path_ptr:int) -> int =
  let top = buf_u64(st, 200) in
  top >= 3800 ? (0 - 1) : (
    let slot = st + 65536 + (top * 512) in
    let _d = buf_set_u64(slot, 0, depth) in
    let _c = pn_copy_cstr(st, path_ptr, slot + 8, 500) in
    let _t = buf_set_u64(st, 200, top + 1) in
    0 + ((_d + _c + _t) & 0)
  );

/// Writes a structured JSON status line to stdout.
effect(mmap) fn pn_emit_status(st:int, obuf:int, kind:int) -> int =
  let o1 = kind == 0 ? pn_app_ok_pre(obuf, 0) :
           kind == 1 ? pn_app_dr_pre(obuf, 0) :
                       pn_app_io_pre(obuf, 0) in
  let o2 = pn_fmt_u64(st, obuf, o1, buf_u64(st, 184)) in
  let o3 = pn_app_j_mid(obuf, o2) in
  let o4 = pn_fmt_u64(st, obuf, o3, buf_u64(st, 192)) in
  pn_app_out_end(obuf, o4);

/// Builds the JSON payload written during --apply state persistence.
effect(mmap) fn pn_emit_apply_json(st:int, obuf:int) -> int =
  let o1 = pn_app_j_pre(obuf, 0) in
  let o2 = pn_fmt_u64(st, obuf, o1, buf_u64(st, 184)) in
  let o3 = pn_app_j_mid(obuf, o2) in
  let o4 = pn_fmt_u64(st, obuf, o3, buf_u64(st, 192)) in
  pn_app_j_end(obuf, o4);

/// Atomically writes the guard state file via a temporary file and rename.
effect(openat, write, close, mmap) fn pn_write_state_atomic(st:int, obuf:int, olen:int, tbuf:int) -> int =
  let sp = buf_u64(st, 168) in
  let sl = pn_copy_cstr(st, sp, tbuf, 3900) in
  let tl = pn_app_gstmp(tbuf, sl) in
  let _z = buf_set_byte(tbuf, tl, 0) in
  let _u0 = sys_unlink(tbuf) in
  let fd = sys_openat(0 - 100, tbuf, 655553, 420) in
  fd < 0 ? ((0 - 1) + ((_z + _u0) & 0)) : (
    let w = sys_write(fd, obuf, olen) in
    let fs = sys_fsync(fd) in
    let fc = sys_fchmod(fd, 420) in
    let cl = sys_close(fd) in
    (w != olen || fs < 0 || fc < 0 || cl < 0) ? (
      let _u1 = sys_unlink(tbuf) in
      (0 - 1) + (_u1 & 0)
    ) : (
      let rn = sys_rename(tbuf, sp) in
      rn < 0 ? (
        let _u2 = sys_unlink(tbuf) in
        (0 - 1) + (_u2 & 0)
      ) : 0
    )
  );

/// Appends '/.git' to a directory path buffer.
effect(mmap) fn pn_app_dotgit(b:int, o:int) -> int =
  let _b0 = buf_set_byte(b, o + 0, 47) in
  let _b1 = buf_set_byte(b, o + 1, 46) in
  let _b2 = buf_set_byte(b, o + 2, 103) in
  let _b3 = buf_set_byte(b, o + 3, 105) in
  let _b4 = buf_set_byte(b, o + 4, 116) in
  let _b5 = buf_set_byte(b, o + 5, 0) in
  o + 5 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5) & 0);

// Returns 1 if <path>/.git is a regular file or directory (atomic git worktree/repo boundary).
/// Returns 1 if the given directory contains a .git marker.
effect(openat, mmap) fn pn_has_git_marker(st:int, cbuf:int, clen:int) -> int =
  let tbuf = st + 49152 in
  let _c = pn_copy_cstr(st, cbuf, tbuf, 3900) in
  let gl = pn_app_dotgit(tbuf, clen) in
  let sbuf = st + 55296 in
  let sr = sys_lstat(tbuf, sbuf) in
  sr < 0 ? (0 + ((_c + gl) & 0)) : (
    let mode = buf_u64(sbuf, 24) & 61440 in
    ((mode == 16384 || mode == 32768) ? 1 : 0) + ((_c + gl) & 0)
  );

/// Processes a single linux_dirent64 record during directory scan.
effect(openat, mmap) fn pn_dent_step(acc:int, _k:int, st:int) -> int =
  (acc != 0 || buf_u64(st, 240) != 0) ? acc : (
    let pos = buf_u64(st, 112) in
    let nbytes = buf_u64(st, 104) in
    pos >= nbytes ? 0 : (
      let dbuf = buf_u64(st, 96) in
      let reclen = buf_byte(dbuf, pos + 16) + (buf_byte(dbuf, pos + 17) * 256) in
      reclen < 20 ? (let _e = buf_set_u64(st, 240, 2) in 2 + (_e & 0)) : (
        let dtype = buf_byte(dbuf, pos + 18) in
        let noff = pos + 19 in
        let _p = buf_set_u64(st, 112, pos + reclen) in
        pn_is_dot_or_dotdot(dbuf, noff) == 1 ? (0 + (_p & 0)) : (
          let _ec = buf_set_u64(st, 192, buf_u64(st, 192) + 1) in
          let is_root = buf_u64(st, 224) in
          (is_root == 1 && pn_is_canonical(dbuf, noff) == 1) ? (0 + ((_p + _ec) & 0)) : (
            let nbuf = buf_u64(st, 120) in
            let nlen = pn_normalize(st, dbuf, noff, nbuf) in
            pn_is_forbidden(nbuf, nlen) == 1 ? (
              let _e = buf_set_u64(st, 240, 1) in
              1 + ((_p + _ec + _e) & 0)
            ) : (
              dtype == 10 ? (0 + ((_p + _ec) & 0)) : (
                let should_desc = is_root == 1 ? pn_is_ws_container(dbuf, noff) : (pn_is_pruned(dbuf, noff) == 1 ? 0 : 1) in
                should_desc == 0 ? (0 + ((_p + _ec) & 0)) : (
                  let pbuf = st + 36864 in
                  let plen = buf_u64(st, 232) in
                  let cbuf = st + 40960 in
                  let clen = pn_join_path(st, pbuf, plen, dbuf, noff, cbuf) in
                  clen < 0 ? (let _e = buf_set_u64(st, 240, 2) in 2 + ((_p + _ec + _e) & 0)) : (
                    let is_dir = (dtype == 4) ? 1 : (
                      dtype != 0 ? 0 : (
                        let sbuf = st + 55296 in
                        let sr = sys_lstat(cbuf, sbuf) in
                        sr < 0 ? 0 : (((buf_u64(sbuf, 24) & 61440) == 16384) ? 1 : 0)
                      )
                    ) in
                    is_dir == 0 ? (0 + ((_p + _ec) & 0)) : (
                      (is_root == 0 && pn_has_git_marker(st, cbuf, clen) == 1) ? (0 + ((_p + _ec) & 0)) : (
                        let ndepth = buf_u64(st, 208) + 1 in
                        ndepth > 12 ? (let _e = buf_set_u64(st, 240, 2) in 2 + ((_p + _ec + _e) & 0)) : (
                          let pr = pn_stk_push(st, ndepth, cbuf) in
                          pr < 0 ? (let _e = buf_set_u64(st, 240, 2) in 2 + ((_p + _ec + _e) & 0)) : (0 + ((_p + _ec + pr) & 0))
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

/// Iterates over all directory entries returned by getdents64.
effect(openat, mmap) fn pn_scan_dents_buf(st:int, dbuf:int, nbytes:int, nbuf:int) -> int =
  let _0 = buf_set_u64(st, 96, dbuf) in
  let _1 = buf_set_u64(st, 104, nbytes) in
  let _2 = buf_set_u64(st, 112, 0) in
  let _3 = buf_set_u64(st, 120, nbuf) in
  iterate(pn_dent_step, 2048, 0 + ((_0 + _1 + _2 + _3) & 0), st);

/// Reads and scans one batch of directory entries for an open fd.
effect(openat, read, mmap) fn pn_dir_loop_step(acc:int, _k:int, st:int) -> int =
  (acc != 0 || buf_u64(st, 240) != 0) ? acc : (
    let fd = buf_u64(st, 216) in
    let dbuf = st + 4096 in
    let nb = sys_getdents64(fd, dbuf, 32768) in
    nb == 0 ? 3 : (
      nb < 0 ? (let _e = buf_set_u64(st, 240, 2) in 2 + (_e & 0)) : pn_scan_dents_buf(st, dbuf, nb, st + 2048)
    )
  );

/// Pops and processes one directory from the iterative DFS stack.
effect(openat, read, close, mmap) fn pn_dfs_step(acc:int, _k:int, st:int) -> int =
  (acc != 0 || buf_u64(st, 240) != 0) ? acc : (
    let top = buf_u64(st, 200) in
    top <= 0 ? 3 : (
      let sdirs = buf_u64(st, 184) in
      sdirs >= 20000 ? (let _e = buf_set_u64(st, 240, 2) in 2 + (_e & 0)) : (
        let ntop = top - 1 in
        let _t = buf_set_u64(st, 200, ntop) in
        let slot = st + 65536 + (ntop * 512) in
        let depth = buf_u64(slot, 0) in
        let plen = pn_copy_cstr(st, slot + 8, st + 36864, 500) in
        let _d = buf_set_u64(st, 208, depth) in
        let _r = buf_set_u64(st, 224, depth == 0 ? 1 : 0) in
        let _l = buf_set_u64(st, 232, plen) in
        let fd = sys_openat(0 - 100, st + 36864, 720896, 0) in
        fd < 0 ? (
          (depth > 0 && (fd == (0 - 40) || fd == (0 - 20))) ? (0 + ((_t + _d + _r + _l) & 0)) : (
            let _e = buf_set_u64(st, 240, 2) in
            2 + ((_t + _d + _r + _l + _e) & 0)
          )
        ) : (
          let _f = buf_set_u64(st, 216, fd) in
          let _sc = buf_set_u64(st, 184, sdirs + 1) in
          let dr = iterate(pn_dir_loop_step, 512, 0 + ((_t + _d + _r + _l + _f + _sc) & 0), st) in
          let _cl = sys_close(fd) in
          (dr == 1 || dr == 2) ? (dr + (_cl & 0)) : (0 + (_cl & 0))
        )
      )
    )
  );

/// Executes the full namespace guard scan and emits status/state output.
effect(openat, read, close, mmap, write, exit_group) fn pn_run(st:int) -> int =
  let root_ptr = buf_u64(st, 160) in
  let _0 = buf_set_u64(st, 184, 0) in
  let _1 = buf_set_u64(st, 192, 0) in
  let _2 = buf_set_u64(st, 200, 0) in
  let _3 = buf_set_u64(st, 240, 0) in
  let _p = pn_stk_push(st, 0, root_ptr) in
  let _df = iterate(pn_dfs_step, 20005, 0 + ((_0 + _1 + _2 + _3 + _p) & 0), st) in
  let err = buf_u64(st, 240) in
  let obuf = st + 45056 in
  let tbuf = st + 49152 in
  err == 1 ? (
    let olen = pn_emit_status(st, obuf, 1) in
    let w = sys_write(1, obuf, olen) in
    sys_exit(1 + ((w + _df) & 0))
  ) :
  err != 0 ? (
    let olen = pn_emit_status(st, obuf, 2) in
    let w = sys_write(1, obuf, olen) in
    sys_exit(2 + ((w + _df) & 0))
  ) : (
    buf_u64(st, 176) == 1 ? (
      let jlen = pn_emit_apply_json(st, obuf) in
      let ar = pn_write_state_atomic(st, obuf, jlen, tbuf) in
      ar < 0 ? (
        let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"STATE_ERR\"}\n", 93) in
        sys_exit(2 + ((w + _df) & 0))
      ) : (
        let olen = pn_emit_status(st, obuf, 0) in
        let w = sys_write(1, obuf, olen) in
        sys_exit(0 + ((w + _df) & 0))
      )
    ) : (
      let olen = pn_emit_status(st, obuf, 0) in
      let w = sys_write(1, obuf, olen) in
      sys_exit(0 + ((w + _df) & 0))
    )
  );

/// Runs the built-in namespace classification and normalization self-tests.
effect(mmap, write, exit_group) fn pn_selftest(st:int, dbuf:int, nbuf:int) -> int =
  let _0 = buf_set_u64(dbuf, 0, 7011365144113209683) in
  let _8 = buf_set_byte(dbuf, 8, 110) in
  let _9 = buf_set_byte(dbuf, 9, 97) in
  let _a = buf_set_byte(dbuf, 10, 103) in
  let _b = buf_set_byte(dbuf, 11, 101) in
  let _c = buf_set_byte(dbuf, 12, 114) in
  let _d = buf_set_byte(dbuf, 13, 115) in
  let _e = buf_set_byte(dbuf, 14, 0) in
  let l1 = pn_normalize(st, dbuf, 0 + ((_0 + _8 + _9 + _a + _b + _c + _d + _e) & 0), nbuf) in
  let t1 = pn_is_forbidden(nbuf, l1) in
  let _g0 = buf_set_u64(dbuf, 0, 28539402215846759) in
  let l2 = pn_normalize(st, dbuf, 0 + ((_g0) & 0), nbuf) in
  let t2 = pn_is_forbidden(nbuf, l2) in
  (t1 == 1 && t2 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"selftest\":\"PASS\"}\n", 90) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"selftest\":\"FAIL\"}\n", 91) in
    sys_exit(1 + (w & 0))
  );

/// Writes a CLI argument error message and returns exit code 64.
effect(mmap, write, exit_group) fn pn_args_err() -> int =
  let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_manager_project_namespace_guard\",\"salt\":135862,\"state\":\"ARGS_ERR\"}\n", 92) in
  sys_exit(64 + (w & 0));

/// Parses a single command-line argument into runtime guard options.
effect(mmap) fn pn_parse_step(acc:int, _k:int, st:int) -> int =
  let idx = buf_u64(st, 344) in
  let argc = buf_u64(st, 392) in
  (idx >= argc || buf_u64(st, 384) != 0) ? acc : (
    let arg = cli_argv_ptr(idx) in
    pn_is_dry_run(arg) == 1 ? (
      let _s = buf_set_u64(st, 352, 1) in
      let _i = buf_set_u64(st, 344, idx + 1) in
      acc + ((_s + _i) & 0)
    ) :
    pn_is_apply(arg) == 1 ? (
      let _s = buf_set_u64(st, 360, 1) in
      let _i = buf_set_u64(st, 344, idx + 1) in
      acc + ((_s + _i) & 0)
    ) :
    pn_is_state_flag(arg) == 1 ? (
      idx + 1 >= argc ? (let _e = buf_set_u64(st, 384, 1) in acc + (_e & 0)) : (
        let val = cli_argv_ptr(idx + 1) in
        buf_byte(val, 0) == 0 ? (let _e = buf_set_u64(st, 384, 1) in acc + (_e & 0)) : (
          let _sp = buf_set_u64(st, 168, val) in
          let _ss = buf_set_u64(st, 368, 1) in
          let _i = buf_set_u64(st, 344, idx + 2) in
          acc + ((_sp + _ss + _i) & 0)
        )
      )
    ) :
    buf_byte(arg, 0) == 45 ? (
      let _e = buf_set_u64(st, 384, 1) in acc + (_e & 0)
    ) : (
      buf_u64(st, 376) == 1 ? (
        let _e = buf_set_u64(st, 384, 1) in acc + (_e & 0)
      ) : (
        let _rp = buf_set_u64(st, 160, arg) in
        let _sr = buf_set_u64(st, 376, 1) in
        let _i = buf_set_u64(st, 344, idx + 1) in
        acc + ((_rp + _sr + _i) & 0)
      )
    )
  );

/// Entry point for de3_manager_project_namespace_guard CLI.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(2097152) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let defroot = mem + 53248 in
  let defst = mem + 54272 in
  let _fr = pn_fill_default_root(defroot) in
  let _fs = pn_fill_default_state(defst) in
  let _rp0 = buf_set_u64(st, 160, defroot) in
  let _sp0 = buf_set_u64(st, 168, defst) in
  let argc = cli_argc() in
  (argc == 2 && pn_is_selftest(cli_argv_ptr(1)) == 1) ? pn_selftest(st, mem + 4096, mem + 2048) : (
    let _0 = buf_set_u64(st, 344, 1) in
    let _1 = buf_set_u64(st, 352, 0) in
    let _2 = buf_set_u64(st, 360, 0) in
    let _3 = buf_set_u64(st, 368, 0) in
    let _4 = buf_set_u64(st, 376, 0) in
    let _5 = buf_set_u64(st, 384, 0) in
    let _6 = buf_set_u64(st, 392, argc) in
    let _p = iterate(pn_parse_step, 16, 0 + ((_fr + _fs + _rp0 + _sp0 + _0 + _1 + _2 + _3 + _4 + _5 + _6) & 0), st) in
    (buf_u64(st, 384) != 0 || (buf_u64(st, 352) == 1 && buf_u64(st, 360) == 1)) ? pn_args_err() : (
      let _m = buf_set_u64(st, 176, buf_u64(st, 360)) in
      pn_run(st) + ((_p + _m) & 0)
    )
  );
