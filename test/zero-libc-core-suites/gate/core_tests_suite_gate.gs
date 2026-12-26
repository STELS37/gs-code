
effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap)
fn wr16le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  _1 & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

fn sext32(x:int) -> int =
  let v = x & 4294967295 in
  (v & 2147483648) != 0 ? (v - 4294967296) : v;

fn sext8(x:int) -> int =
  let v = x & 255 in
  (v & 128) != 0 ? (v - 256) : v;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _0 = wr64le(box, 8, 1) in let _1 = wr64le(box + (_0 & 0), 16, i) in box + (_1 & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = iterate(strlen_step, 4096, box + (_2 & 0)) in
  rd64le(box + (_3 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 0) in box + (_1 & 0)) :
  ca == 0 ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) in
  let _1 = wr64le(box + (_0 & 0), 8, b) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = wr64le(box + (_2 & 0), 24, 0) in
  let _4 = iterate(streq_step, 4096, box + (_3 & 0)) in
  rd64le(box + (_4 & 0), 24);

effect(mmap, write)
fn wr_cstr(fd:int, box:int, p:int) -> int =
  let n = c_strlen(box, p) in
  n <= 0 ? 0 : fx_write(fd, p, n);

effect(mmap, read)
fn read_all_step(rctx:int, step:int) -> int =
  let done = rd64le(rctx, 24) in
  done != 0 ? rctx :
  let buf = rd64le(rctx, 0) in
  let cap = rd64le(rctx, 8) in
  let tot = rd64le(rctx, 16) in
  tot >= cap ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  let n = fx_read(0, buf + tot, cap - tot) in
  n <= 0 ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  (let _0 = wr64le(rctx, 16, tot + n) in rctx + (_0 & 0));

effect(mmap, read)
fn read_all_stdin(rctx:int, buf:int, cap:int) -> int =
  let _0 = wr64le(rctx, 0, buf) in
  let _1 = wr64le(rctx + (_0 & 0), 8, cap) in
  let _2 = wr64le(rctx + (_1 & 0), 16, 0) in
  let _3 = wr64le(rctx + (_2 & 0), 24, 0) in
  let _4 = iterate(read_all_step, 128, rctx + (_3 & 0)) in
  rd64le(rctx + (_4 & 0), 16);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

effect(mmap, write)
fn emit_resp32(out:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  fx_write(1, out + (_3 & 0), 32);

effect(mmap, write)
fn emit_resp40(out:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  let _4 = wr64le(out + (_3 & 0), 32, o3) in
  fx_write(1, out + (_4 & 0), 40);

fn fnv64_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv64_u64(h:int, v:int) -> int =
  let h1 = fnv64_byte(h, v) in
  let h2 = fnv64_byte(h1, v >> 8) in
  let h3 = fnv64_byte(h2, v >> 16) in
  let h4 = fnv64_byte(h3, v >> 24) in
  let h5 = fnv64_byte(h4, v >> 32) in
  let h6 = fnv64_byte(h5, v >> 40) in
  let h7 = fnv64_byte(h6, v >> 48) in
  fnv64_byte(h7, v >> 56);

fn fnv32_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 4294967295;

fn mix64(x0:int) -> int =
  let x1 = x0 ^ ((x0 >> 30) & 17179869183) in
  let x2 = x1 * (0 - 4658895280553007687) in
  let x3 = x2 ^ ((x2 >> 27) & 137438953471) in
  let x4 = x3 * (0 - 7723592293110705685) in
  x4 ^ ((x4 >> 31) & 8589934591);

effect(mmap) fn str_selftest_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7310580710873705773) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 29811) in
  _s1 & 0;
effect(mmap) fn str_check_file_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3272818841408974125) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 1701603686) in
  _s1 & 0;
effect(mmap) fn str_verify_phase_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8747795266263199021) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 111546229878829) in
  _s1 & 0;
effect(mmap) fn str_verify_all_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8747795266263199021) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 1819042093) in
  _s1 & 0;
effect(mmap) fn str_default_root_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8030604434708001583) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8315667409883325802) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7310520207652381485) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3273961234288833651) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 8245918489330739564) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 8315180283300359525) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 0) in
  _s6 & 0;
effect(mmap) fn str_dev_null_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7815273878500238383) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 108) in
  _s1 & 0;
effect(mmap) fn str_ok_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 27503) in
  _s0 & 0;
effect(mmap) fn str_missing_mode_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018141085426086764) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7596765779525005171) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8029178608510137203) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 45049079140) in
  _s4 & 0;
effect(mmap) fn str_bad_args_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018141085426086764) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7017208802477764467) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 9016896292086964068) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 10) in
  _s4 & 0;
effect(mmap) fn str_invalid_phase_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018141085426086764) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7955927849807802227) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7525619862206177654) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 11532564263777) in
  _s4 & 0;
effect(mmap) fn str_st_ok_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8247280737127965307) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7306087010017240437) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8387510539003247138) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8463145697711256421) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 4121420528636753001) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3906083645759365676) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 8008027007074003807) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 6874301062848455275) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 7741443917553821038) in
  let _s9 = wr64le(p + (_s8 & 0), 72, 687394) in
  _s9 & 0;
effect(mmap) fn str_st_kat_fail_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018141085426086764) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7526397035347341171) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7161393419031753313) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7166460029768920415) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 175972968) in
  _s5 & 0;
effect(mmap) fn str_st_elf_ok_fail_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018141085426086764) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8751376133992116083) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7596553832501900398) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7018401962813382500) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 2952336433835113) in
  _s5 & 0;
effect(mmap) fn str_st_elf_int_fail_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018141085426086764) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8751376133992116083) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7310589493980460142) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 8241433865053237362) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 2478217245518817893) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 2685) in
  _s6 & 0;
effect(mmap) fn str_cf_ok_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8247280737127965307) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8314037927976658293) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 2480198212592496239) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 2685) in
  _s3 & 0;
effect(mmap) fn str_cf_fail_pre_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018141085426086764) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 37633081110387) in
  _s2 & 0;
effect(mmap) fn str_cf_fail_suf_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 687394) in
  _s0 & 0;
effect(mmap) fn str_vp_ok_pre_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8247280737127965307) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8314041217921607029) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3809893) in
  _s2 & 0;
effect(mmap) fn str_vp_fail_pre_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018983311332963180) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 975332723) in
  _s2 & 0;
effect(mmap) fn str_vp_mid_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7957705928737956396) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 2243106) in
  _s1 & 0;
effect(mmap) fn str_vp_suf_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 687394) in
  _s0 & 0;
effect(mmap) fn str_va_ok_pre_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8247280737127965307) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7022360263557670261) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8080069305623519852) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 16363363243357025) in
  _s3 & 0;
effect(mmap) fn str_va_fail_pre_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018360988809241211) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8390052320937079660) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 2462405984151301217) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 4189020990299398512) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 0) in
  _s4 & 0;
effect(mmap) fn str_va_mid_f_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7234307576302019116) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 14882) in
  _s1 & 0;
effect(mmap) fn str_va_mid_p_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 6878249466133357100) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018983574399967590) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 975332723) in
  _s2 & 0;
effect(mmap) fn str_va_mid_r_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7957705928737956396) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 2243106) in
  _s1 & 0;
effect(mmap) fn str_va_end_ok_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 2685) in
  _s0 & 0;
effect(mmap) fn str_va_end_f_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 687394) in
  _s0 & 0;
effect(mmap) fn str_sha_kat_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7377518724610744674) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7018128170539836984) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7306017496223723828) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3689066236800492597) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3702294477532049506) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7149852773204440633) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3546134345682072674) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7233120961911861862) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_r_open_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7593463006783434863) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 6579564) in
  _s1 & 0;
effect(mmap) fn str_r_fstat_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018402022759363430) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 1684368489) in
  _s1 & 0;
effect(mmap) fn str_r_reg_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8459841966940909422) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7308332183724384620) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 0) in
  _s2 & 0;
effect(mmap) fn str_r_exec_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7162263159191138158) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 111516181427317) in
  _s1 & 0;
effect(mmap) fn str_r_szr_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8391735936189884787) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7453001577199464287) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 101) in
  _s2 & 0;
effect(mmap) fn str_r_szm_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8316298443408173427) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 448345170285) in
  _s1 & 0;
effect(mmap) fn str_r_read_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7593463006615397746) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 6579564) in
  _s1 & 0;
effect(mmap) fn str_r_elf_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7233173975485279333) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7809653445423493733) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 25705) in
  _s2 & 0;
effect(mmap) fn str_r_sha_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7881077475028068467) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 29382749079827305) in
  _s1 & 0;
effect(mmap) fn str_r_ptl_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8029764613748056432) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 444234427487) in
  _s1 & 0;
effect(mmap) fn str_r_fork_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7593463006733954918) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 6579564) in
  _s1 & 0;
effect(mmap) fn str_r_wait_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7018401748199498103) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 1684368489) in
  _s1 & 0;
effect(mmap) fn str_r_execnz_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7957700422555498597) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 1869768058) in
  _s1 & 0;
effect(mmap) fn str_rel_1_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7310010116146620780) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8026363910283028839) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7308905007957370226) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8679965255892169587) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 8317708060296835679) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7018964908573156191) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7810700202136137330) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 102) in
  _s7 & 0;
effect(mmap) fn str_sha_1_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7292229607576658785) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7003769652605302066) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3906418790526038116) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7075546677770793012) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3775253662481790053) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3991095479552454754) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3545851548697506148) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3919030408006677299) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_2_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8227850455538034800) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7310291505173717861) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7236828773711372145) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8319104461723232351) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 1718379822) in
  _s4 & 0;
effect(mmap) fn str_sha_2_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3544671798557816633) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7221303415318787939) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7090126395331916388) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7306025386937562210) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7003440701043533157) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3544953255579836774) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3630806404730938169) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3486683525207319347) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_3_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8011678772935878768) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8171063952477089399) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8026363849968870773) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7308905007957370226) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 112615740044147) in
  _s4 & 0;
effect(mmap) fn str_sha_3_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 4063434561415308853) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3617855266732914739) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7220226117258655331) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7077751396169234018) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7148682862751015733) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3761126051316838964) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7077745881417736545) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7017794808080576869) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_4_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7146988743992371312) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8386676065534439023) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7308895159446763113) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 6874026228985066081) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3347145827548291432) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 6712421) in
  _s5 & 0;
effect(mmap) fn str_sha_4_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3775253865186996834) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7291952564959207993) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3487248674221013299) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7293408314156661094) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7018356649931845944) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 4123383447856243558) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3630523843194402868) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7148675183285724209) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_5_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8227853754072918128) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7308324466019235695) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8026363850035130463) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7308905007957370226) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 112615740044147) in
  _s4 & 0;
effect(mmap) fn str_sha_5_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3558464075872887394) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3832616271584966500) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 4122257527266174258) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7221579594513855544) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3775486772703932980) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3474585624486438452) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 4121981369526346851) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3833237503472711781) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_6_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8227854853584545904) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7809628173770191713) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8026363833039873383) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7308905007957370226) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 112615740044147) in
  _s4 & 0;
effect(mmap) fn str_sha_6_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3991427539795272247) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7149289797363906358) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7162469678512169313) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3618138969891680565) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7365748478340904293) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3919927609461859641) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 4123108368874287672) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 4134692810536465721) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_7_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 8371971141172029552) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7451029053608521317) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 6874026228985063029) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3347145827548291432) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 6712421) in
  _s4 & 0;
effect(mmap) fn str_sha_7_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3762813989875442275) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3689069525953700147) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3904730146055336035) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3833184722555647796) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3977863964492378416) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3834309737662722102) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3487246702794061105) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3630237081149728053) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_8_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7146993142038882416) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7021797237355998319) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8245918704264505716) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8315173724549046117) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 439905234547) in
  _s4 & 0;
effect(mmap) fn str_sha_8_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3835204538281255524) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3762534529201355057) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3630805318154806321) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7219659649643078707) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3904959952589371192) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3990525059892863537) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3631081313575200304) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7162238956408419173) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_9_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7291109429626366064) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7957695015494119286) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7234309813979933791) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7018964908573156191) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7810700202136137330) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 102) in
  _s5 & 0;
effect(mmap) fn str_sha_9_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3616453598951794275) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7306355042032171063) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7292003121908495713) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 4050256007513256760) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3774973287872226361) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3847590742996640098) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3775486771834729572) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3977303429045433651) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_10_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3400272030461945968) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8241417402361078126) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8026363905903259749) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7308905007957370226) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 112615740044147) in
  _s4 & 0;
effect(mmap) fn str_sha_10_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 4051044185668673846) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7305512820504211763) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7220508683895649638) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 4051041071719998258) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3618136956407669041) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 4122820485004485424) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7364286308247810405) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7004051124062073137) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_11_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3400553505438656624) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8097302214285222254) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7592907762068582258) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8245918704431621230) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 8315173724549046117) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 439905234547) in
  _s5 & 0;
effect(mmap) fn str_sha_11_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3834310644739892281) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 4120847763575682357) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3905524882555877430) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7305174170892318262) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3775479256511230262) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7378694119636415585) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7161912199440709174) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7161904520056234802) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_12_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3400834980415367280) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8313474996399006062) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8026363849969137007) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7160567712478490733) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7958530592422064751) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 28829629451301733) in
  _s5 & 0;
effect(mmap) fn str_sha_12_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3846417375882732082) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7291662263875155558) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7089620414577075556) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7147885721857439032) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 4134698500529283633) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7149572402017624377) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3544675088466338612) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7305179676939740773) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_13_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3401116455392077936) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8241417402361078126) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 6876556179756117093) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7310027617768533609) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 8319104461723232351) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 1718379822) in
  _s5 & 0;
effect(mmap) fn str_sha_13_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3631137586152694369) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3486409961593922657) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7233685032986358626) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7219896255231058229) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3846462424986432304) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3630525157508276536) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7149525092953045046) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7293921790348833586) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_14_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3401397930368788592) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8385532590436933998) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7809645718610342753) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7520841444901478259) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7290891786219582049) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 26220) in
  _s5 & 0;
effect(mmap) fn str_sha_14_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7077513704897918002) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3545852638861340981) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3905519402966397745) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3846692245250323508) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3559022800397677670) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3618136737344731234) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7293971234062350644) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 4121414214746727268) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_15_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3401679405345499248) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8313474996399006062) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8245918704113836404) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8315173724549046117) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 439905234547) in
  _s4 & 0;
effect(mmap) fn str_sha_15_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7016996584955459430) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7148447567179166310) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7306024114855436646) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7148110034292008498) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3918471662088564787) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3775816600442449977) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7005457210402169907) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3703755716442862645) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_16_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3401960880322209904) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7881129432171438446) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8243381143163858277) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 6877969073421772641) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 8241983551997898595) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7380385139533243758) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 0) in
  _s6 & 0;
effect(mmap) fn str_sha_16_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3976736960711768377) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3905241248019133745) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7161625236368078901) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7004004746199905328) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7365186636469186869) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3474352522971853106) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7076950943953085028) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7075217022723371106) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_17_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3402242355298920560) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7160553491792159086) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7598805624095272303) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 6874026228985065071) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3347145827548291432) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 6712421) in
  _s5 & 0;
effect(mmap) fn str_sha_17_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 4120904049256380464) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7004563487102021987) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3991934432657553458) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7149852970689455671) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3487303666072957745) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7233967599589353059) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3977014037638559801) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 4121131648143472435) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_18_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3402523830275631216) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7016438303716303214) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8030038460777590896) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7160563357332040051) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7958530592422064751) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 28829629451301733) in
  _s5 & 0;
effect(mmap) fn str_sha_18_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7220221697804350007) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3834926366117618736) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3834591015926247524) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7305177667747340594) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7076055722495654246) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3774410324214702645) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3834871400034808931) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3991990503539828021) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_19_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3402805305252341872) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7737014244095582574) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7306919307206160238) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7018964908573156191) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7810700202136137330) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 102) in
  _s5 & 0;
effect(mmap) fn str_sha_19_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 4122819179415023920) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3905803076110987312) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3762251954763818596) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7220453488448255288) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7090180082437009977) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7220733859769443382) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7378696297168069688) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3559357979664998707) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_20_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3400273129973573744) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8097302214285222254) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 6875977810686736744) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8241983551997898595) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7380385139533243758) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 0) in
  _s5 & 0;
effect(mmap) fn str_sha_20_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7364001551933137456) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3474581217064871267) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7221071641619739952) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3991146061365327156) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7292790393675277369) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3487300380423381601) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3846749620879635557) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3631371777113022774) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_21_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3400554604950284400) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8313474996399006062) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7310033098248577396) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7520841444901478245) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7290891786219582049) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 26220) in
  _s5 & 0;
effect(mmap) fn str_sha_21_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3703476641580921649) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3472383284730738277) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3847252983208293173) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3546973079780745784) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3703759027020838704) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3847544554982159457) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3990862597799358770) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 4049407004265033779) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_22_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3400836079926995056) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7160553491792159086) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8174138255976986994) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7018964908573156191) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7810700202136137330) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 102) in
  _s5 & 0;
effect(mmap) fn str_sha_22_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3978476612200052016) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7003159204527760226) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3905295089678889780) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3906136421477660514) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3689066261812164195) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7365412221825344049) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7161629651560903782) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7305745903953208165) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_23_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3401117554903705712) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8097302214285222254) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7232633058748098930) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8751179571608777321) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7018964908573156191) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7810700202136137330) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 102) in
  _s6 & 0;
effect(mmap) fn str_sha_23_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7148963449410761520) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7017561720305825590) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3689909552770474338) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 3774359776842232629) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 4120901845834162740) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3846972589775218276) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7149519626247877177) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3846972602760902499) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_24_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3401399029880416368) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8028075772644649325) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7520841444901478254) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7290891786219582049) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 26220) in
  _s4 & 0;
effect(mmap) fn str_sha_24_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3976790854713357363) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3703196261784564535) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3617346217726731576) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7220731879672197731) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3618698612854567217) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3834307316173268272) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7220785751550998585) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3991709040645661240) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_25_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3401680504857127024) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7520841461981798766) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8245918703241163892) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8315173724549046117) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 439905234547) in
  _s4 & 0;
effect(mmap) fn str_sha_25_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7305736004201309232) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3559031423839266354) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3833746774827479861) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7149522014266997046) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3546412500665852978) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7148961064982622257) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7220170029213890150) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3487250880992272694) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_26_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3401961979833837680) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7160552319415838835) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7160553474813620321) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7958530592422064751) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 28829629451301733) in
  _s4 & 0;
effect(mmap) fn str_sha_26_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7365137338851603761) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3775196479320515173) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 4049125723249992246) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7003436316653334841) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7075826155721406050) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 4063714919770632247) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3977301216284916016) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7016949279427213361) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_27_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3402243454810548336) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7881129432171438446) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8462109078530122863) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7310027617768661874) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 8319104461723232351) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 1718379822) in
  _s5 & 0;
effect(mmap) fn str_sha_27_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 7090126404643284067) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 4063712943229985080) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 3991376081929266485) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7306073580748629554) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3558515946998018657) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3617860759170922289) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7161067783992980789) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 7149244735422751845) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_28_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3402524929787258992) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 8241417402361078126) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8317708060514675813) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7021802808146879327) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 8245918704348720745) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 8315173724549046117) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 439905234547) in
  _s6 & 0;
effect(mmap) fn str_sha_28_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3847308152130320692) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3474638374604006708) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 7089338951749875505) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7076952923215126836) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3486407774620234548) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 7003431900638688824) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 7004285130170971489) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3474354713421558630) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn str_rel_29_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3402806404763969648) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 7160553491792159086) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 8028075781016808559) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 8026363914611548014) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 7308905007957370226) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 112615740044147) in
  _s5 & 0;
effect(mmap) fn str_sha_29_init(p:int) -> int =
  let _s0 = wr64le(p, 0, 3546977666959880247) in
  let _s1 = wr64le(p + (_s0 & 0), 8, 3977577203132412215) in
  let _s2 = wr64le(p + (_s1 & 0), 16, 4062591437037974886) in
  let _s3 = wr64le(p + (_s2 & 0), 24, 7378410454229856307) in
  let _s4 = wr64le(p + (_s3 & 0), 32, 3775483474102019384) in
  let _s5 = wr64le(p + (_s4 & 0), 40, 3918523335594488419) in
  let _s6 = wr64le(p + (_s5 & 0), 48, 3545517296387842867) in
  let _s7 = wr64le(p + (_s6 & 0), 56, 3762531420436980529) in
  let _s8 = wr64le(p + (_s7 & 0), 64, 0) in
  _s8 & 0;
effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_selftest_init(base + 0) in
  let _i1 = str_check_file_init(base + 16 + (_i0 & 0)) in
  let _i2 = str_verify_phase_init(base + 32 + (_i1 & 0)) in
  let _i3 = str_verify_all_init(base + 48 + (_i2 & 0)) in
  let _i4 = str_default_root_init(base + 64 + (_i3 & 0)) in
  let _i5 = str_dev_null_init(base + 120 + (_i4 & 0)) in
  let _i6 = str_ok_init(base + 136 + (_i5 & 0)) in
  let _i7 = str_missing_mode_init(base + 144 + (_i6 & 0)) in
  let _i8 = str_bad_args_init(base + 184 + (_i7 & 0)) in
  let _i9 = str_invalid_phase_init(base + 224 + (_i8 & 0)) in
  let _i10 = str_st_ok_init(base + 264 + (_i9 & 0)) in
  let _i11 = str_st_kat_fail_init(base + 344 + (_i10 & 0)) in
  let _i12 = str_st_elf_ok_fail_init(base + 392 + (_i11 & 0)) in
  let _i13 = str_st_elf_int_fail_init(base + 440 + (_i12 & 0)) in
  let _i14 = str_cf_ok_init(base + 496 + (_i13 & 0)) in
  let _i15 = str_cf_fail_pre_init(base + 528 + (_i14 & 0)) in
  let _i16 = str_cf_fail_suf_init(base + 552 + (_i15 & 0)) in
  let _i17 = str_vp_ok_pre_init(base + 560 + (_i16 & 0)) in
  let _i18 = str_vp_fail_pre_init(base + 584 + (_i17 & 0)) in
  let _i19 = str_vp_mid_init(base + 608 + (_i18 & 0)) in
  let _i20 = str_vp_suf_init(base + 624 + (_i19 & 0)) in
  let _i21 = str_va_ok_pre_init(base + 632 + (_i20 & 0)) in
  let _i22 = str_va_fail_pre_init(base + 664 + (_i21 & 0)) in
  let _i23 = str_va_mid_f_init(base + 704 + (_i22 & 0)) in
  let _i24 = str_va_mid_p_init(base + 720 + (_i23 & 0)) in
  let _i25 = str_va_mid_r_init(base + 744 + (_i24 & 0)) in
  let _i26 = str_va_end_ok_init(base + 760 + (_i25 & 0)) in
  let _i27 = str_va_end_f_init(base + 768 + (_i26 & 0)) in
  let _i28 = str_sha_kat_init(base + 776 + (_i27 & 0)) in
  let _i29 = str_r_open_init(base + 848 + (_i28 & 0)) in
  let _i30 = str_r_fstat_init(base + 864 + (_i29 & 0)) in
  let _i31 = str_r_reg_init(base + 880 + (_i30 & 0)) in
  let _i32 = str_r_exec_init(base + 904 + (_i31 & 0)) in
  let _i33 = str_r_szr_init(base + 920 + (_i32 & 0)) in
  let _i34 = str_r_szm_init(base + 944 + (_i33 & 0)) in
  let _i35 = str_r_read_init(base + 960 + (_i34 & 0)) in
  let _i36 = str_r_elf_init(base + 976 + (_i35 & 0)) in
  let _i37 = str_r_sha_init(base + 1000 + (_i36 & 0)) in
  let _i38 = str_r_ptl_init(base + 1016 + (_i37 & 0)) in
  let _i39 = str_r_fork_init(base + 1032 + (_i38 & 0)) in
  let _i40 = str_r_wait_init(base + 1048 + (_i39 & 0)) in
  let _i41 = str_r_execnz_init(base + 1064 + (_i40 & 0)) in
  let _i42 = str_rel_1_init(base + 1080 + (_i41 & 0)) in
  let _i43 = str_sha_1_init(base + 1144 + (_i42 & 0)) in
  let _i44 = str_rel_2_init(base + 1216 + (_i43 & 0)) in
  let _i45 = str_sha_2_init(base + 1256 + (_i44 & 0)) in
  let _i46 = str_rel_3_init(base + 1328 + (_i45 & 0)) in
  let _i47 = str_sha_3_init(base + 1368 + (_i46 & 0)) in
  let _i48 = str_rel_4_init(base + 1440 + (_i47 & 0)) in
  let _i49 = str_sha_4_init(base + 1488 + (_i48 & 0)) in
  let _i50 = str_rel_5_init(base + 1560 + (_i49 & 0)) in
  let _i51 = str_sha_5_init(base + 1600 + (_i50 & 0)) in
  let _i52 = str_rel_6_init(base + 1672 + (_i51 & 0)) in
  let _i53 = str_sha_6_init(base + 1712 + (_i52 & 0)) in
  let _i54 = str_rel_7_init(base + 1784 + (_i53 & 0)) in
  let _i55 = str_sha_7_init(base + 1824 + (_i54 & 0)) in
  let _i56 = str_rel_8_init(base + 1896 + (_i55 & 0)) in
  let _i57 = str_sha_8_init(base + 1936 + (_i56 & 0)) in
  let _i58 = str_rel_9_init(base + 2008 + (_i57 & 0)) in
  let _i59 = str_sha_9_init(base + 2056 + (_i58 & 0)) in
  let _i60 = str_rel_10_init(base + 2128 + (_i59 & 0)) in
  let _i61 = str_sha_10_init(base + 2168 + (_i60 & 0)) in
  let _i62 = str_rel_11_init(base + 2240 + (_i61 & 0)) in
  let _i63 = str_sha_11_init(base + 2288 + (_i62 & 0)) in
  let _i64 = str_rel_12_init(base + 2360 + (_i63 & 0)) in
  let _i65 = str_sha_12_init(base + 2408 + (_i64 & 0)) in
  let _i66 = str_rel_13_init(base + 2480 + (_i65 & 0)) in
  let _i67 = str_sha_13_init(base + 2528 + (_i66 & 0)) in
  let _i68 = str_rel_14_init(base + 2600 + (_i67 & 0)) in
  let _i69 = str_sha_14_init(base + 2648 + (_i68 & 0)) in
  let _i70 = str_rel_15_init(base + 2720 + (_i69 & 0)) in
  let _i71 = str_sha_15_init(base + 2760 + (_i70 & 0)) in
  let _i72 = str_rel_16_init(base + 2832 + (_i71 & 0)) in
  let _i73 = str_sha_16_init(base + 2888 + (_i72 & 0)) in
  let _i74 = str_rel_17_init(base + 2960 + (_i73 & 0)) in
  let _i75 = str_sha_17_init(base + 3008 + (_i74 & 0)) in
  let _i76 = str_rel_18_init(base + 3080 + (_i75 & 0)) in
  let _i77 = str_sha_18_init(base + 3128 + (_i76 & 0)) in
  let _i78 = str_rel_19_init(base + 3200 + (_i77 & 0)) in
  let _i79 = str_sha_19_init(base + 3248 + (_i78 & 0)) in
  let _i80 = str_rel_20_init(base + 3320 + (_i79 & 0)) in
  let _i81 = str_sha_20_init(base + 3368 + (_i80 & 0)) in
  let _i82 = str_rel_21_init(base + 3440 + (_i81 & 0)) in
  let _i83 = str_sha_21_init(base + 3488 + (_i82 & 0)) in
  let _i84 = str_rel_22_init(base + 3560 + (_i83 & 0)) in
  let _i85 = str_sha_22_init(base + 3608 + (_i84 & 0)) in
  let _i86 = str_rel_23_init(base + 3680 + (_i85 & 0)) in
  let _i87 = str_sha_23_init(base + 3736 + (_i86 & 0)) in
  let _i88 = str_rel_24_init(base + 3808 + (_i87 & 0)) in
  let _i89 = str_sha_24_init(base + 3848 + (_i88 & 0)) in
  let _i90 = str_rel_25_init(base + 3920 + (_i89 & 0)) in
  let _i91 = str_sha_25_init(base + 3960 + (_i90 & 0)) in
  let _i92 = str_rel_26_init(base + 4032 + (_i91 & 0)) in
  let _i93 = str_sha_26_init(base + 4072 + (_i92 & 0)) in
  let _i94 = str_rel_27_init(base + 4144 + (_i93 & 0)) in
  let _i95 = str_sha_27_init(base + 4192 + (_i94 & 0)) in
  let _i96 = str_rel_28_init(base + 4264 + (_i95 & 0)) in
  let _i97 = str_sha_28_init(base + 4320 + (_i96 & 0)) in
  let _i98 = str_rel_29_init(base + 4392 + (_i97 & 0)) in
  let _i99 = str_sha_29_init(base + 4440 + (_i98 & 0)) in
  _i99 & 0;
effect(mmap) fn sha_init_k(kbuf:int) -> int =
  let _k0 = wr32le(kbuf, 0, 1116352408) in
  let _k1 = wr32le(kbuf + (_k0 & 0), 4, 1899447441) in
  let _k2 = wr32le(kbuf + (_k1 & 0), 8, 3049323471) in
  let _k3 = wr32le(kbuf + (_k2 & 0), 12, 3921009573) in
  let _k4 = wr32le(kbuf + (_k3 & 0), 16, 961987163) in
  let _k5 = wr32le(kbuf + (_k4 & 0), 20, 1508970993) in
  let _k6 = wr32le(kbuf + (_k5 & 0), 24, 2453635748) in
  let _k7 = wr32le(kbuf + (_k6 & 0), 28, 2870763221) in
  let _k8 = wr32le(kbuf + (_k7 & 0), 32, 3624381080) in
  let _k9 = wr32le(kbuf + (_k8 & 0), 36, 310598401) in
  let _k10 = wr32le(kbuf + (_k9 & 0), 40, 607225278) in
  let _k11 = wr32le(kbuf + (_k10 & 0), 44, 1426881987) in
  let _k12 = wr32le(kbuf + (_k11 & 0), 48, 1925078388) in
  let _k13 = wr32le(kbuf + (_k12 & 0), 52, 2162078206) in
  let _k14 = wr32le(kbuf + (_k13 & 0), 56, 2614888103) in
  let _k15 = wr32le(kbuf + (_k14 & 0), 60, 3248222580) in
  let _k16 = wr32le(kbuf + (_k15 & 0), 64, 3835390401) in
  let _k17 = wr32le(kbuf + (_k16 & 0), 68, 4022224774) in
  let _k18 = wr32le(kbuf + (_k17 & 0), 72, 264347078) in
  let _k19 = wr32le(kbuf + (_k18 & 0), 76, 604807628) in
  let _k20 = wr32le(kbuf + (_k19 & 0), 80, 770255983) in
  let _k21 = wr32le(kbuf + (_k20 & 0), 84, 1249150122) in
  let _k22 = wr32le(kbuf + (_k21 & 0), 88, 1555081692) in
  let _k23 = wr32le(kbuf + (_k22 & 0), 92, 1996064986) in
  let _k24 = wr32le(kbuf + (_k23 & 0), 96, 2554220882) in
  let _k25 = wr32le(kbuf + (_k24 & 0), 100, 2821834349) in
  let _k26 = wr32le(kbuf + (_k25 & 0), 104, 2952996808) in
  let _k27 = wr32le(kbuf + (_k26 & 0), 108, 3210313671) in
  let _k28 = wr32le(kbuf + (_k27 & 0), 112, 3336571891) in
  let _k29 = wr32le(kbuf + (_k28 & 0), 116, 3584528711) in
  let _k30 = wr32le(kbuf + (_k29 & 0), 120, 113926993) in
  let _k31 = wr32le(kbuf + (_k30 & 0), 124, 338241895) in
  let _k32 = wr32le(kbuf + (_k31 & 0), 128, 666307205) in
  let _k33 = wr32le(kbuf + (_k32 & 0), 132, 773529912) in
  let _k34 = wr32le(kbuf + (_k33 & 0), 136, 1294757372) in
  let _k35 = wr32le(kbuf + (_k34 & 0), 140, 1396182291) in
  let _k36 = wr32le(kbuf + (_k35 & 0), 144, 1695183700) in
  let _k37 = wr32le(kbuf + (_k36 & 0), 148, 1986661051) in
  let _k38 = wr32le(kbuf + (_k37 & 0), 152, 2177026350) in
  let _k39 = wr32le(kbuf + (_k38 & 0), 156, 2456956037) in
  let _k40 = wr32le(kbuf + (_k39 & 0), 160, 2730485921) in
  let _k41 = wr32le(kbuf + (_k40 & 0), 164, 2820302411) in
  let _k42 = wr32le(kbuf + (_k41 & 0), 168, 3259730800) in
  let _k43 = wr32le(kbuf + (_k42 & 0), 172, 3345764771) in
  let _k44 = wr32le(kbuf + (_k43 & 0), 176, 3516065817) in
  let _k45 = wr32le(kbuf + (_k44 & 0), 180, 3600352804) in
  let _k46 = wr32le(kbuf + (_k45 & 0), 184, 4094571909) in
  let _k47 = wr32le(kbuf + (_k46 & 0), 188, 275423344) in
  let _k48 = wr32le(kbuf + (_k47 & 0), 192, 430227734) in
  let _k49 = wr32le(kbuf + (_k48 & 0), 196, 506948616) in
  let _k50 = wr32le(kbuf + (_k49 & 0), 200, 659060556) in
  let _k51 = wr32le(kbuf + (_k50 & 0), 204, 883997877) in
  let _k52 = wr32le(kbuf + (_k51 & 0), 208, 958139571) in
  let _k53 = wr32le(kbuf + (_k52 & 0), 212, 1322822218) in
  let _k54 = wr32le(kbuf + (_k53 & 0), 216, 1537002063) in
  let _k55 = wr32le(kbuf + (_k54 & 0), 220, 1747873779) in
  let _k56 = wr32le(kbuf + (_k55 & 0), 224, 1955562222) in
  let _k57 = wr32le(kbuf + (_k56 & 0), 228, 2024104815) in
  let _k58 = wr32le(kbuf + (_k57 & 0), 232, 2227730452) in
  let _k59 = wr32le(kbuf + (_k58 & 0), 236, 2361852424) in
  let _k60 = wr32le(kbuf + (_k59 & 0), 240, 2428436474) in
  let _k61 = wr32le(kbuf + (_k60 & 0), 244, 2756734187) in
  let _k62 = wr32le(kbuf + (_k61 & 0), 248, 3204031479) in
  let _k63 = wr32le(kbuf + (_k62 & 0), 252, 3329325298) in
  _k63 & 0;

fn hex_ch(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

effect(mmap)
fn rd32be(b:int, off:int) -> int =
  (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3);

effect(mmap)
fn wr32be(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 16) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 8) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, v & 255) in
  _3 & 0;

// sha_ctx: 0:k, 8:h, 16:w, 24:blk, 32:a..h_tmp (64 B @ ctx+32)
effect(mmap)
fn sha_w_load(ctx:int, i:int) -> int =
  let _0 = wr32le(rd64le(ctx, 16), i * 4, rd32be(rd64le(ctx, 24), i * 4)) in
  ctx + (_0 & 0);

effect(mmap)
fn sha_w_exp(ctx:int, i:int) -> int =
  let idx = i + 16 in
  let w = rd64le(ctx, 16) in
  let wm15 = rd32le(w, (idx - 15) * 4) in
  let wm2 = rd32le(w, (idx - 2) * 4) in
  let s0 = rotr32(wm15, 7) ^ rotr32(wm15, 18) ^ ((wm15 & 4294967295) >> 3) in
  let s1 = rotr32(wm2, 17) ^ rotr32(wm2, 19) ^ ((wm2 & 4294967295) >> 10) in
  let val = (rd32le(w, (idx - 16) * 4) + s0 + rd32le(w, (idx - 7) * 4) + s1) & 4294967295 in
  let _0 = wr32le(w, idx * 4, val) in
  ctx + (_0 & 0);

effect(mmap)
fn sha_round(ctx:int, i:int) -> int =
  let st = ctx + 32 in
  let a = rd32le(st, 0) in
  let b = rd32le(st, 4) in
  let c = rd32le(st, 8) in
  let d = rd32le(st, 12) in
  let e = rd32le(st, 16) in
  let f = rd32le(st, 20) in
  let g = rd32le(st, 24) in
  let h = rd32le(st, 28) in
  let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let ki = rd32le(rd64le(ctx, 0), i * 4) in
  let wi = rd32le(rd64le(ctx, 16), i * 4) in
  let t1 = (h + S1 + ch + ki + wi) & 4294967295 in
  let S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = ((a & b) ^ (a & c) ^ (b & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let _0 = wr32le(st, 28, g) in
  let _1 = wr32le(st + (_0 & 0), 24, f) in
  let _2 = wr32le(st + (_1 & 0), 20, e) in
  let _3 = wr32le(st + (_2 & 0), 16, (d + t1) & 4294967295) in
  let _4 = wr32le(st + (_3 & 0), 12, c) in
  let _5 = wr32le(st + (_4 & 0), 8, b) in
  let _6 = wr32le(st + (_5 & 0), 4, a) in
  let _7 = wr32le(st + (_6 & 0), 0, (t1 + t2) & 4294967295) in
  ctx + (_7 & 0);

effect(mmap)
fn sha_add_h(ctx:int, i:int) -> int =
  let h = rd64le(ctx, 8) in
  let st = ctx + 32 in
  let _0 = wr32le(h, i * 4, (rd32le(h, i * 4) + rd32le(st, i * 4)) & 4294967295) in
  ctx + (_0 & 0);

effect(mmap)
fn sha_copy_h(ctx:int, i:int) -> int =
  let _0 = wr32le(ctx + 32, i * 4, rd32le(rd64le(ctx, 8), i * 4)) in
  ctx + (_0 & 0);

effect(mmap)
fn sha_compress(ctx:int) -> int =
  let _0 = iterate(sha_w_load, 16, ctx) in
  let _1 = iterate(sha_w_exp, 48, ctx + (_0 & 0)) in
  let _2 = iterate(sha_copy_h, 8, ctx + (_1 & 0)) in
  let _3 = iterate(sha_round, 64, ctx + (_2 & 0)) in
  let _4 = iterate(sha_add_h, 8, ctx + (_3 & 0)) in
  _4 & 0;

effect(mmap)
fn sha_hex_word(ctx:int, i:int) -> int =
  let v = rd32le(rd64le(ctx, 8), i * 4) in
  let dst = rd64le(ctx, 64) in
  let o = i * 8 in
  let _0 = buf_set_byte(dst, o + 0, hex_ch(v >> 28)) in
  let _1 = buf_set_byte(dst + (_0 & 0), o + 1, hex_ch(v >> 24)) in
  let _2 = buf_set_byte(dst + (_1 & 0), o + 2, hex_ch(v >> 20)) in
  let _3 = buf_set_byte(dst + (_2 & 0), o + 3, hex_ch(v >> 16)) in
  let _4 = buf_set_byte(dst + (_3 & 0), o + 4, hex_ch(v >> 12)) in
  let _5 = buf_set_byte(dst + (_4 & 0), o + 5, hex_ch(v >> 8)) in
  let _6 = buf_set_byte(dst + (_5 & 0), o + 6, hex_ch(v >> 4)) in
  let _7 = buf_set_byte(dst + (_6 & 0), o + 7, hex_ch(v)) in
  ctx + (_7 & 0);

effect(mmap)
fn sha_copy_blk(cb:int, i:int) -> int =
  let _0 = buf_set_byte(rd64le(cb, 8), i, buf_byte(rd64le(cb, 0), i)) in
  cb + (_0 & 0);

effect(mmap)
fn sha_zero_blk(blk:int, i:int) -> int =
  let _0 = buf_set_byte(blk, i, 0) in
  blk + (_0 & 0);

effect(mmap)
fn sha_blk_loop(ctx:int, bidx:int) -> int =
  let src = rd64le(ctx, 72) in
  let _0 = wr64le(ctx, 24, src + bidx * 64) in
  let _1 = sha_compress(ctx + (_0 & 0)) in
  ctx + (_1 & 0);

effect(mmap)
fn sha256_hex(ctx:int, data:int, len:int, hex_out:int) -> int =
  let h = rd64le(ctx, 8) in
  let blk = rd64le(ctx, 96) in
  let _h0 = wr32le(h, 0, 1779033703) in
  let _h1 = wr32le(h + (_h0 & 0), 4, 3144134277) in
  let _h2 = wr32le(h + (_h1 & 0), 8, 1013904242) in
  let _h3 = wr32le(h + (_h2 & 0), 12, 2773480762) in
  let _h4 = wr32le(h + (_h3 & 0), 16, 1359893119) in
  let _h5 = wr32le(h + (_h4 & 0), 20, 2600822924) in
  let _h6 = wr32le(h + (_h5 & 0), 24, 528734635) in
  let _h7 = wr32le(h + (_h6 & 0), 28, 1541459225) in
  let full = len / 64 in
  let rem = len % 64 in
  let _s0 = wr64le(ctx + (_h7 & 0), 72, data) in
  let _fl = iterate(sha_blk_loop, full, ctx + (_s0 & 0)) in
  let _z = iterate(sha_zero_blk, 64, blk + (_fl & 0)) in
  let _c0 = wr64le(ctx + (_z & 0), 80, data + full * 64) in
  let _c1 = wr64le(ctx + (_c0 & 0), 88, blk) in
  let _cp = iterate(sha_copy_blk, rem, ctx + 80 + (_c1 & 0)) in
  let _p1 = buf_set_byte(blk + (_cp & 0), rem, 128) in
  let _b2 = wr64le(ctx + (_p1 & 0), 24, blk) in
  let _fin = rem >= 56 ? (
    let _ca = sha_compress(ctx + (_b2 & 0)) in
    let _zb = iterate(sha_zero_blk, 64, blk + (_ca & 0)) in
    let _l0 = wr32be(blk + (_zb & 0), 56, ((len * 8) >> 32) & 4294967295) in
    let _l1 = wr32be(blk + (_l0 & 0), 60, (len * 8) & 4294967295) in
    sha_compress(ctx + (_l1 & 0))
  ) : (
    let _l0 = wr32be(blk + (_b2 & 0), 56, ((len * 8) >> 32) & 4294967295) in
    let _l1 = wr32be(blk + (_l0 & 0), 60, (len * 8) & 4294967295) in
    sha_compress(ctx + (_l1 & 0))
  ) in
  let _ho = wr64le(ctx + (_fin & 0), 64, hex_out) in
  let _hx = iterate(sha_hex_word, 8, ctx + (_ho & 0)) in
  let _nt = buf_set_byte(hex_out + (_hx & 0), 64, 0) in
  _nt & 0;

// check_elf64_static: returns 0 if static ELF64 x86-64 (INTERP=0 DYN=0)
// ec: 0:buf, 8:phoff, 16:phentsize, 24:ni, 32:nd
effect(mmap)
fn elf_ph_step(ec:int, i:int) -> int =
  let buf = rd64le(ec, 0) in
  let off = rd64le(ec, 8) + i * rd64le(ec, 16) in
  let pt = rd32le(buf, off) in
  let _0 = pt == 3 ? wr64le(ec, 24, rd64le(ec, 24) + 1) : 0 in
  let _1 = pt == 2 ? wr64le(ec + (_0 & 0), 32, rd64le(ec, 32) + 1) : (_0 & 0) in
  ec + (_1 & 0);

effect(mmap)
fn check_elf64_static(ec:int, buf:int, len:int) -> int =
  len < 64 ? 1 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 2 :
  buf_byte(buf, 4) != 2 ? 3 :
  buf_byte(buf, 5) != 1 ? 4 :
  rd16le(buf, 18) != 62 ? 5 :
  let phoff = rd64le(buf, 32) in
  let phent = rd16le(buf, 54) in
  let phnum = rd16le(buf, 56) in
  (phent < 56 || phnum == 0) ? 6 :
  let phend = phoff + phent * phnum in
  (u_lt(phend, phoff) != 0 || u_gt(phend, len) != 0) ? 7 :
  let _0 = wr64le(ec, 0, buf) in
  let _1 = wr64le(ec + (_0 & 0), 8, phoff) in
  let _2 = wr64le(ec + (_1 & 0), 16, phent) in
  let _3 = wr64le(ec + (_2 & 0), 24, 0) in
  let _4 = wr64le(ec + (_3 & 0), 32, 0) in
  let _5 = iterate(elf_ph_step, phnum, ec + (_4 & 0)) in
  (rd64le(ec + (_5 & 0), 24) != 0 || rd64le(ec, 32) != 0) ? 8 : 0;

effect(mmap)
fn parse_u32_step(pb:int, i:int) -> int =
  rd64le(pb, 24) != 0 ? pb :
  let c = buf_byte(rd64le(pb, 0), i) in
  c == 0 ? (let _0 = wr64le(pb, 24, 1) in let _1 = wr64le(pb + (_0 & 0), 16, i > 0 ? 1 : 0) in pb + (_1 & 0)) :
  (c < 48 || c > 57) ? (let _0 = wr64le(pb, 24, 1) in let _1 = wr64le(pb + (_0 & 0), 16, 0) in pb + (_1 & 0)) :
  let nv = rd64le(pb, 8) * 10 + (c - 48) in
  u_gt(nv, 4294967295) != 0 ? (let _0 = wr64le(pb, 24, 1) in let _1 = wr64le(pb + (_0 & 0), 16, 0) in pb + (_1 & 0)) :
  (let _0 = wr64le(pb, 8, nv) in pb + (_0 & 0));

effect(mmap)
fn parse_u32_b(pb:int, s:int) -> int =
  (s == 0 || buf_byte(s, 0) == 0) ? 0 :
  let _0 = wr64le(pb, 0, s) in
  let _1 = wr64le(pb + (_0 & 0), 8, 0) in
  let _2 = wr64le(pb + (_1 & 0), 16, 0) in
  let _3 = wr64le(pb + (_2 & 0), 24, 0) in
  let _4 = iterate(parse_u32_step, 16, pb + (_3 & 0)) in
  rd64le(pb + (_4 & 0), 16);

effect(mmap)
fn cp_str_step(cs:int, i:int) -> int =
  let _0 = buf_set_byte(rd64le(cs, 0), rd64le(cs, 16) + i, buf_byte(rd64le(cs, 8), i)) in
  cs + (_0 & 0);

effect(mmap)
fn join_path(box:int, cs:int, root:int, rel:int, dst:int) -> int =
  let rl = c_strlen(box, root) in
  let sl = c_strlen(box, rel) in
  let need_sl = (rl > 0 && buf_byte(root, rl - 1) != 47) ? 1 : 0 in
  (rl + need_sl + sl + 1 > 512) ? 0 :
  let _0 = wr64le(cs, 0, dst) in
  let _1 = wr64le(cs + (_0 & 0), 8, root) in
  let _2 = wr64le(cs + (_1 & 0), 16, 0) in
  let _c1 = iterate(cp_str_step, rl, cs + (_2 & 0)) in
  let _sl = need_sl != 0 ? buf_set_byte(dst + (_c1 & 0), rl, 47) : (_c1 & 0) in
  let _3 = wr64le(cs + (_sl & 0), 8, rel) in
  let _4 = wr64le(cs + (_3 & 0), 16, rl + need_sl) in
  let _c2 = iterate(cp_str_step, sl, cs + (_4 & 0)) in
  let _nt = buf_set_byte(dst + (_c2 & 0), rl + need_sl + sl, 0) in
  1 + (_nt & 0);

effect(mmap, read)
fn read_exact_step(rc:int, step:int) -> int =
  rd64le(rc, 24) != 0 ? rc :
  let tot = rd64le(rc, 16) in
  let sz = rd64le(rc, 8) in
  tot >= sz ? (let _0 = wr64le(rc, 24, 1) in rc + (_0 & 0)) :
  let n = fx_read(rd64le(rc, 0), rd64le(rc, 32) + tot, sz - tot) in
  n <= 0 ? (let _0 = wr64le(rc, 24, 2) in rc + (_0 & 0)) :
  (let _0 = wr64le(rc, 16, tot + n) in rc + (_0 & 0));

effect(mmap)
fn suite_size(i:int) -> int = i == 1 ? 56925 : i == 2 ? 45133 : i == 3 ? 53805 : i == 4 ? 62461 : i == 5 ? 31437 : i == 6 ? 43837 : i == 7 ? 47949 : i == 8 ? 30941 : i == 9 ? 38653 : i == 10 ? 29037 : i == 11 ? 30893 : i == 12 ? 40989 : i == 13 ? 41325 : i == 14 ? 28413 : i == 15 ? 33325 : i == 16 ? 45725 : i == 17 ? 37597 : i == 18 ? 28701 : i == 19 ? 29293 : i == 20 ? 29837 : i == 21 ? 35581 : i == 22 ? 25357 : i == 23 ? 35949 : i == 24 ? 26909 : i == 25 ? 107181 : i == 26 ? 28845 : i == 27 ? 33245 : i == 28 ? 37453 : i == 29 ? 29773 : 0;

effect(mmap)
fn suite_rel(sbase:int, i:int) -> int = i == 1 ? (sbase + 1080) : i == 2 ? (sbase + 1216) : i == 3 ? (sbase + 1328) : i == 4 ? (sbase + 1440) : i == 5 ? (sbase + 1560) : i == 6 ? (sbase + 1672) : i == 7 ? (sbase + 1784) : i == 8 ? (sbase + 1896) : i == 9 ? (sbase + 2008) : i == 10 ? (sbase + 2128) : i == 11 ? (sbase + 2240) : i == 12 ? (sbase + 2360) : i == 13 ? (sbase + 2480) : i == 14 ? (sbase + 2600) : i == 15 ? (sbase + 2720) : i == 16 ? (sbase + 2832) : i == 17 ? (sbase + 2960) : i == 18 ? (sbase + 3080) : i == 19 ? (sbase + 3200) : i == 20 ? (sbase + 3320) : i == 21 ? (sbase + 3440) : i == 22 ? (sbase + 3560) : i == 23 ? (sbase + 3680) : i == 24 ? (sbase + 3808) : i == 25 ? (sbase + 3920) : i == 26 ? (sbase + 4032) : i == 27 ? (sbase + 4144) : i == 28 ? (sbase + 4264) : i == 29 ? (sbase + 4392) : 0;

effect(mmap)
fn suite_sha(sbase:int, i:int) -> int = i == 1 ? (sbase + 1144) : i == 2 ? (sbase + 1256) : i == 3 ? (sbase + 1368) : i == 4 ? (sbase + 1488) : i == 5 ? (sbase + 1600) : i == 6 ? (sbase + 1712) : i == 7 ? (sbase + 1824) : i == 8 ? (sbase + 1936) : i == 9 ? (sbase + 2056) : i == 10 ? (sbase + 2168) : i == 11 ? (sbase + 2288) : i == 12 ? (sbase + 2408) : i == 13 ? (sbase + 2528) : i == 14 ? (sbase + 2648) : i == 15 ? (sbase + 2760) : i == 16 ? (sbase + 2888) : i == 17 ? (sbase + 3008) : i == 18 ? (sbase + 3128) : i == 19 ? (sbase + 3248) : i == 20 ? (sbase + 3368) : i == 21 ? (sbase + 3488) : i == 22 ? (sbase + 3608) : i == 23 ? (sbase + 3736) : i == 24 ? (sbase + 3848) : i == 25 ? (sbase + 3960) : i == 26 ? (sbase + 4072) : i == 27 ? (sbase + 4192) : i == 28 ? (sbase + 4320) : i == 29 ? (sbase + 4440) : 0;

effect(mmap)
fn reason_ptr(sbase:int, rid:int) -> int = 
  rid == 1 ? (sbase + 848) :
  rid == 2 ? (sbase + 864) :
  rid == 3 ? (sbase + 880) :
  rid == 4 ? (sbase + 904) :
  rid == 5 ? (sbase + 920) :
  rid == 6 ? (sbase + 944) :
  rid == 7 ? (sbase + 960) :
  rid == 8 ? (sbase + 976) :
  rid == 9 ? (sbase + 1000) :
  rid == 10 ? (sbase + 1016) :
  rid == 11 ? (sbase + 1032) :
  rid == 12 ? (sbase + 1048) :
  rid == 13 ? (sbase + 1064) :
  (sbase + 136);

// Returns 0 on ok, else reason_id (1..10)
effect(mmap, fs_ro, read)
fn read_and_verify(sbase:int, box:int, sha_ctx:int, sha_hex:int, ec:int, stbuf:int, fbuf:int, rc_box:int, path:int, exp_sz:int, exp_sha:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 1 :
  let fs = sys_fstat(fd, stbuf) in
  fs < 0 ? (let _c = sys_close(fd) in 2 + (_c & 0)) :
  let mode = rd32le(stbuf, 24) in
  (mode & 61440) != 32768 ? (let _c = sys_close(fd) in 3 + (_c & 0)) :
  (mode & 73) == 0 ? (let _c = sys_close(fd) in 4 + (_c & 0)) :
  let sz = rd64le(stbuf, 48) in
  (sz <= 0 || u_gt(sz, 131072) != 0) ? (let _c = sys_close(fd) in 5 + (_c & 0)) :
  (exp_sz >= 0 && sz != exp_sz) ? (let _c = sys_close(fd) in 6 + (_c & 0)) :
  let _r0 = wr64le(rc_box, 0, fd) in
  let _r1 = wr64le(rc_box + (_r0 & 0), 8, sz) in
  let _r2 = wr64le(rc_box + (_r1 & 0), 16, 0) in
  let _r3 = wr64le(rc_box + (_r2 & 0), 24, 0) in
  let _r4 = wr64le(rc_box + (_r3 & 0), 32, fbuf) in
  let _ri = iterate(read_exact_step, 128, rc_box + (_r4 & 0)) in
  let _cl = sys_close(fd + (_ri & 0)) in
  rd64le(rc_box, 16) != sz ? (7 + (_cl & 0)) :
  check_elf64_static(ec, fbuf + (_cl & 0), sz) != 0 ? 8 :
  let _sh = sha256_hex(sha_ctx, fbuf, sz, sha_hex) in
  c_streq(box + (_sh & 0), sha_hex, exp_sha) == 0 ? 9 : 0;

effect(mmap, fs_ro, proc)
fn run_selftest_child(sbase:int, path:int, av:int) -> int =
  let dw = sys_openat(0 - 100, (sbase + 120), 1, 0) in
  let _d1 = dw >= 0 ? sys_dup2(dw, 1) : 0 in
  let _d2 = dw >= 0 ? sys_dup2(dw + (_d1 & 0), 2) : (_d1 & 0) in
  let _cw = dw > 2 ? sys_close(dw + (_d2 & 0)) : (_d2 & 0) in
  let dr = sys_openat(0 - 100, (sbase + 120), 0, 0) in
  let _d0 = dr >= 0 ? sys_dup2(dr + (_cw & 0), 0) : (_cw & 0) in
  let _cr = dr > 2 ? sys_close(dr + (_d0 & 0)) : (_d0 & 0) in
  let _a0 = wr64le(av + (_cr & 0), 0, path) in
  let _a1 = wr64le(av + (_a0 & 0), 8, (sbase + 0)) in
  let _a2 = wr64le(av + (_a1 & 0), 16, 0) in
  let _e0 = wr64le(av + (_a2 & 0), 32, 0) in
  let _ex = sys_execve(path, av + (_e0 & 0), av + 32) in
  sys_exit(127 + (_ex & 0));

effect(mmap, fs_ro, proc)
fn run_selftest_empty_env(sbase:int, path:int, av:int, wstat:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 11 :
  pid == 0 ? run_selftest_child(sbase, path, av) :
  let _w0 = wr64le(wstat, 0, 0) in
  let wr = sys_wait4(pid, wstat + (_w0 & 0), 0, 0) in
  wr < 0 ? 12 :
  let ws = rd32le(wstat, 0) in
  ((ws & 127) != 0 || ((ws >> 8) & 255) != 0) ? 13 : 0;

// va_ctx @ 10400: 0:sbase, 8:box, 16:sha_ctx, 24:sha_hex, 32:ec, 40:stbuf, 48:fbuf, 56:rc_box, 64:path_buf, 72:cs, 80:root, 88:av, 96:wstat, 104:passed, 112:failed, 120:first_p, 128:first_r
effect(mmap, fs_ro, proc, read)
fn va_step(vc:int, i:int) -> int =
  let pn = i + 1 in
  let sbase = rd64le(vc, 0) in
  let box = rd64le(vc, 8) in
  let path_buf = rd64le(vc, 64) in
  let jok = join_path(box, rd64le(vc, 72), rd64le(vc, 80), suite_rel(sbase, pn), path_buf) in
  let r1 = jok == 0 ? 10 :
           read_and_verify(sbase, box, rd64le(vc, 16), rd64le(vc, 24), rd64le(vc, 32), rd64le(vc, 40), rd64le(vc, 48), rd64le(vc, 56), path_buf, suite_size(pn), suite_sha(sbase, pn)) in
  let r = r1 != 0 ? r1 : run_selftest_empty_env(sbase, path_buf, rd64le(vc, 88), rd64le(vc, 96)) in
  r == 0 ? (let _0 = wr64le(vc, 104, rd64le(vc, 104) + 1) in vc + (_0 & 0)) :
  let f = rd64le(vc, 112) in
  let _0 = f == 0 ? wr64le(vc, 120, pn) : 0 in
  let _1 = f == 0 ? wr64le(vc + (_0 & 0), 128, r) : (_0 & 0) in
  let _2 = wr64le(vc + (_1 & 0), 112, f + 1) in
  vc + (_2 & 0);

effect(mmap)
fn zero128(p:int, i:int) -> int =
  let _0 = buf_set_byte(p, i, 0) in
  p + (_0 & 0);

effect(mmap, write)
fn write_u64_d(fd:int, box:int, tmp:int, v:int) -> int =
  v == 0 ? (let _0 = buf_set_byte(tmp, 0, 48) in fx_write(fd, tmp + (_0 & 0), 1)) :
  let _a = wr64le(box, 0, v) in
  let _b = wr64le(box + (_a & 0), 8, 0) in
  let _c = wr64le(box + (_b & 0), 16, tmp) in
  let _d = wr64le(box + (_c & 0), 24, 0) in
  let _e = iterate(u64_dig_step, 24, box + (_d & 0)) in
  let n = rd64le(box + (_e & 0), 8) in
  fx_write(fd, tmp + (32 - n), n);

effect(mmap)
fn u64_dig_step(box:int, i:int) -> int =
  rd64le(box, 24) != 0 ? box :
  let v = rd64le(box, 0) in
  let n = rd64le(box, 8) in
  let buf = rd64le(box, 16) in
  let _0 = buf_set_byte(buf, 31 - n, 48 + (v % 10)) in
  let nv = v / 10 in
  let _1 = wr64le(box + (_0 & 0), 0, nv) in
  let _2 = wr64le(box + (_1 & 0), 8, n + 1) in
  nv == 0 ? (let _3 = wr64le(box + (_2 & 0), 24, 1) in box + (_3 & 0)) : (box + (_2 & 0));

effect(mmap, write)
fn do_selftest(sbase:int) -> int =
  let box = sbase + 8192 in
  let ec = sbase + 8320 in
  let sha_hex = sbase + 9100 in
  let sha_ctx = sbase + 9280 in
  let synth = sbase + 10560 in
  let _a0 = buf_set_byte(synth, 0, 97) in
  let _a1 = buf_set_byte(synth + (_a0 & 0), 1, 98) in
  let _a2 = buf_set_byte(synth + (_a1 & 0), 2, 99) in
  let _sh = sha256_hex(sha_ctx, synth + (_a2 & 0), 3, sha_hex) in
  c_streq(box + (_sh & 0), sha_hex, (sbase + 776)) == 0 ?
    (let _w = fx_write(2, (sbase + 344), 44) in 3 + (_w & 0)) :
  let _z = iterate(zero128, 128, synth) in
  let _e0 = buf_set_byte(synth + (_z & 0), 0, 127) in
  let _e1 = buf_set_byte(synth + (_e0 & 0), 1, 69) in
  let _e2 = buf_set_byte(synth + (_e1 & 0), 2, 76) in
  let _e3 = buf_set_byte(synth + (_e2 & 0), 3, 70) in
  let _e4 = buf_set_byte(synth + (_e3 & 0), 4, 2) in
  let _e5 = buf_set_byte(synth + (_e4 & 0), 5, 1) in
  let _e6 = buf_set_byte(synth + (_e5 & 0), 18, 62) in
  let _e7 = buf_set_byte(synth + (_e6 & 0), 32, 64) in
  let _e8 = buf_set_byte(synth + (_e7 & 0), 54, 56) in
  let _e9 = buf_set_byte(synth + (_e8 & 0), 56, 1) in
  let _ea = buf_set_byte(synth + (_e9 & 0), 64, 1) in
  check_elf64_static(ec, synth + (_ea & 0), 128) != 0 ?
    (let _w = fx_write(2, (sbase + 392), 47) in 3 + (_w & 0)) :
  let _eb = buf_set_byte(synth, 64, 3) in
  (check_elf64_static(ec, synth + (_eb & 0), 128) == 0 || rd64le(ec, 24) != 1) ?
    (let _w = fx_write(2, (sbase + 440), 50) in 3 + (_w & 0)) :
  (let _w = fx_write(1, (sbase + 264), 75) in _w & 0);

effect(mmap, fs_ro, read, write)
fn do_check_file(sbase:int) -> int =
  let box = sbase + 8192 in
  let r = read_and_verify(sbase, box, sbase + 9280, sbase + 9100, sbase + 8320, sbase + 10000, sbase + 16384, sbase + 10720, argv_ptr(box, 2), 0 - 1, argv_ptr(box, 3)) in
  r == 0 ? (let _w = fx_write(1, (sbase + 496), 26) in _w & 0) :
  let _0 = fx_write(2, (sbase + 528), 22) in
  let _1 = wr_cstr(2, box + (_0 & 0), reason_ptr(sbase, r)) in
  let _2 = fx_write(2, (sbase + 552) + (_1 & 0), 3) in
  3 + (_2 & 0);

effect(mmap, fs_ro, proc, read, write)
fn do_verify_phase(sbase:int, argc:int) -> int =
  let box = sbase + 8192 in
  let tmp = sbase + 8256 in
  let pb = sbase + 10800 in
  let path_buf = sbase + 9400 in
  let ok = parse_u32_b(pb, argv_ptr(box, 2)) in
  let pn = rd64le(pb + (ok & 0), 8) in
  (ok == 0 || pn < 1 || pn > 29) ? (let _w = fx_write(2, (sbase + 224), 38) in 2 + (_w & 0)) :
  let root = argc == 4 ? argv_ptr(box, 3) : (sbase + 64) in
  let jok = join_path(box, sbase + 9920, root, suite_rel(sbase, pn), path_buf) in
  let r1 = jok == 0 ? 10 :
           read_and_verify(sbase, box, sbase + 9280, sbase + 9100, sbase + 8320, sbase + 10000, sbase + 16384, sbase + 10720, path_buf, suite_size(pn), suite_sha(sbase, pn)) in
  let r = r1 != 0 ? r1 : run_selftest_empty_env(sbase, path_buf, sbase + 10260, sbase + 10340) in
  let fd = r == 0 ? 1 : 2 in
  let _0 = r == 0 ? fx_write(fd, (sbase + 560), 19) : fx_write(fd, (sbase + 584), 20) in
  let _1 = write_u64_d(fd, box + (_0 & 0), tmp, pn) in
  let _2 = fx_write(fd, (sbase + 608) + (_1 & 0), 11) in
  let _3 = wr_cstr(fd, box + (_2 & 0), reason_ptr(sbase, r)) in
  let _4 = fx_write(fd, (sbase + 624) + (_3 & 0), 3) in
  r == 0 ? (_4 & 0) : (3 + (_4 & 0));

effect(mmap, fs_ro, proc, read, write)
fn do_verify_all(sbase:int, argc:int) -> int =
  let box = sbase + 8192 in
  let tmp = sbase + 8256 in
  let vc = sbase + 10400 in
  let root = argc == 3 ? argv_ptr(box, 2) : (sbase + 64) in
  let _v0 = wr64le(vc, 0, sbase) in
  let _v1 = wr64le(vc + (_v0 & 0), 8, box) in
  let _v2 = wr64le(vc + (_v1 & 0), 16, sbase + 9280) in
  let _v3 = wr64le(vc + (_v2 & 0), 24, sbase + 9100) in
  let _v4 = wr64le(vc + (_v3 & 0), 32, sbase + 8320) in
  let _v5 = wr64le(vc + (_v4 & 0), 40, sbase + 10000) in
  let _v6 = wr64le(vc + (_v5 & 0), 48, sbase + 16384) in
  let _v7 = wr64le(vc + (_v6 & 0), 56, sbase + 10720) in
  let _v8 = wr64le(vc + (_v7 & 0), 64, sbase + 9400) in
  let _v9 = wr64le(vc + (_v8 & 0), 72, sbase + 9920) in
  let _va = wr64le(vc + (_v9 & 0), 80, root) in
  let _vb = wr64le(vc + (_va & 0), 88, sbase + 10260) in
  let _vc = wr64le(vc + (_vb & 0), 96, sbase + 10340) in
  let _vd = wr64le(vc + (_vc & 0), 104, 0) in
  let _ve = wr64le(vc + (_vd & 0), 112, 0) in
  let _vf = wr64le(vc + (_ve & 0), 120, 0) in
  let _vg = wr64le(vc + (_vf & 0), 128, 0) in
  let _vi = iterate(va_step, 29, vc + (_vg & 0)) in
  let passed = rd64le(vc + (_vi & 0), 104) in
  let failed = rd64le(vc, 112) in
  let fd = failed == 0 ? 1 : 2 in
  let _0 = failed == 0 ? fx_write(fd, (sbase + 632), 31) : fx_write(fd, (sbase + 664), 32) in
  let _1 = write_u64_d(fd, box + (_0 & 0), tmp, passed) in
  let _2 = fx_write(fd, (sbase + 704) + (_1 & 0), 10) in
  let _3 = write_u64_d(fd, box + (_2 & 0), tmp, failed) in
  let _4 = failed == 0 ? fx_write(fd, (sbase + 760) + (_3 & 0), 2) : (
    let _a = fx_write(fd, (sbase + 720) + (_3 & 0), 20) in
    let _b = write_u64_d(fd, box + (_a & 0), tmp, rd64le(vc, 120)) in
    let _c = fx_write(fd, (sbase + 744) + (_b & 0), 11) in
    let _d = wr_cstr(fd, box + (_c & 0), reason_ptr(sbase, rd64le(vc, 128))) in
    fx_write(fd, (sbase + 768) + (_d & 0), 3)
  ) in
  failed == 0 ? (_4 & 0) : (3 + (_4 & 0));

effect(mmap, fs_ro, proc, read, write)
fn main() -> int =
  let mem = sys_mmap_rw(262144) in
  let _si = init_strs(mem) in
  let sbase = mem + (_si & 0) in
  let box = sbase + 8192 in
  let sha_ctx = sbase + 9280 in
  let _sk = sha_init_k(sbase + 8400) in
  let _c0 = wr64le(sha_ctx + (_sk & 0), 0, sbase + 8400) in
  let _c1 = wr64le(sha_ctx + (_c0 & 0), 8, sbase + 8700) in
  let _c2 = wr64le(sha_ctx + (_c1 & 0), 16, sbase + 8768) in
  let _c3 = wr64le(sha_ctx + (_c2 & 0), 96, sbase + 9024) in
  let argc = count_argc(box + (_c3 & 0)) in
  argc < 2 ? (let _w = fx_write(2, (sbase + 144), 37) in 2 + (_w & 0)) :
  let cmd = argv_ptr(box, 1) in
  (c_streq(box, cmd, (sbase + 0)) != 0 && argc == 2) ? do_selftest(sbase) :
  (c_streq(box, cmd, (sbase + 16)) != 0 && argc == 4) ? do_check_file(sbase) :
  (c_streq(box, cmd, (sbase + 32)) != 0 && (argc == 3 || argc == 4)) ? do_verify_phase(sbase, argc) :
  (c_streq(box, cmd, (sbase + 48)) != 0 && (argc == 2 || argc == 3)) ? do_verify_all(sbase, argc) :
  (let _w = fx_write(2, (sbase + 184), 33) in 2 + (_w & 0));
