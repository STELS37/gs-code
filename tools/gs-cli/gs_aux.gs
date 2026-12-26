// tools/gs-cli/gs_aux.gs — Phase 5D compact pure-GS zero-libc auxiliary CLI router
// Hosts check (extracted from gs_main.gs S2 ceiling), lint/audit-tree/audit-tmp/exec-det,
// canon, target-route, and test dispatch.

effect(mmap)
fn ga_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

effect(mmap)
fn ga_sb(p:int, i:int, v:int) -> int = buf_set_byte(p, i, v & 255);

effect(mmap)
fn ga_put_u64_le(p:int, off:int, v:int) -> int =
  let _0 = ga_sb(p, off, v) in
  let _1 = ga_sb(p, off + 1, v >> 8) in
  let _2 = ga_sb(p, off + 2, v >> 16) in
  let _3 = ga_sb(p, off + 3, v >> 24) in
  let _4 = ga_sb(p, off + 4, v >> 32) in
  let _5 = ga_sb(p, off + 5, v >> 40) in
  let _6 = ga_sb(p, off + 6, v >> 48) in
  let _7 = ga_sb(p, off + 7, v >> 56) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
fn ga_get_u64_le(p:int, off:int) -> int =
  ga_ub(p, off) |
  (ga_ub(p, off + 1) << 8) |
  (ga_ub(p, off + 2) << 16) |
  (ga_ub(p, off + 3) << 24) |
  (ga_ub(p, off + 4) << 32) |
  (ga_ub(p, off + 5) << 40) |
  (ga_ub(p, off + 6) << 48) |
  (ga_ub(p, off + 7) << 56);

effect(mmap)
fn ga_strlen_step(acc:int, i:int, ctx:int) -> int =
  let p = ga_get_u64_le(ctx, 0) in
  let done = acc < 0 ? 1 : 0 in
  done == 1 ? acc : (ga_ub(p, i) == 0 ? (0 - 1 - i) : 0);

effect(mmap)
fn ga_strlen(ctx:int, p:int) -> int =
  let _s = ga_put_u64_le(ctx, 0, p) in
  let r = iterate(ga_strlen_step, 4096, 0 + (_s & 0), ctx) in
  r < 0 ? (0 - 1 - r) : 4096;

effect(mmap)
fn ga_copy_step(acc:int, i:int, ctx:int) -> int =
  let src = ga_get_u64_le(ctx, 0) in
  let dst = ga_get_u64_le(ctx, 8) in
  let _w = ga_sb(dst, acc + i, ga_ub(src, i)) in
  acc + (_w & 0);

effect(mmap)
fn ga_join(mem:int, out:int, a:int, b:int) -> int =
  let na = ga_strlen(mem + 64, a) in
  let nb = ga_strlen(mem + 64, b) in
  let _c1 = ga_put_u64_le(mem + 96, 0, a) + ga_put_u64_le(mem + 96, 8, out) in
  let _p1 = iterate(ga_copy_step, na, 0 + (_c1 & 0), mem + 96) in
  let _c2 = ga_put_u64_le(mem + 96, 0, b) + ga_put_u64_le(mem + 96, 8, out + na) in
  let _p2 = iterate(ga_copy_step, nb, 0 + (_c2 & 0), mem + 96) in
  let _z = ga_sb(out, na + nb, 0) in
  (na + nb) + ((_p1 + _p2 + _z) & 0);

effect(mmap)
fn ga_copy_argv_step(acc:int, i:int, ctx:int) -> int =
  let av = ga_get_u64_le(ctx, 0) in
  let base = ga_get_u64_le(ctx, 8) in
  let _w = ga_put_u64_le(av, i * 8, cli_argv_ptr(base + i)) in
  acc + (_w & 0);

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_exec_vec(mem:int, path:int, av:int) -> int =
  let _r = sys_execve(path, av, 0) in
  let _w = sys_write(2, "ERR: execve failed\n", 19) in
  sys_exit(127 + ((_r + _w) & 0));

effect(mmap, fs_rw, close)
fn ga_exists(path:int) -> int =
  let fd = sys_openat((0 - 100), path, 0, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

effect(mmap)
fn ga_match_at_step(acc:int, j:int, ctx:int) -> int =
  let p = ga_get_u64_le(ctx, 0) in
  let w = ga_get_u64_le(ctx, 8) in
  let off = ga_get_u64_le(ctx, 16) in
  let a = ga_ub(p, off + j) in
  let b = ga_ub(w, j) in
  acc + (a == b ? 0 : 1);

effect(mmap)
fn ga_contains_outer(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let nw = ga_get_u64_le(ctx, 24) in
    let _o = ga_put_u64_le(ctx, 16, i) in
    let diff = iterate(ga_match_at_step, nw, 0 + (_o & 0), ctx) in
    diff == 0 ? 1 : 0
  );

effect(mmap)
fn ga_contains(ctx:int, p:int, w:int) -> int =
  let np = ga_strlen(ctx + 32, p) in
  let nw = ga_strlen(ctx + 32, w) in
  nw == 0 ? 1 : (
    nw > np ? 0 : (
      let lim = np - nw + 1 in
      let _s = ga_put_u64_le(ctx, 0, p) + ga_put_u64_le(ctx, 8, w) in
      let _st = ga_put_u64_le(ctx, 24, nw) in
      let found = iterate(ga_contains_outer, lim, 0 + ((_s + _st) & 0), ctx) in
      found > 0 ? 1 : 0
    )
  );

effect(mmap)
fn ga_in_list(ctx:int, p:int, list:int) -> int =
  let np = ga_strlen(ctx + 64, p) in
  let nl = ga_strlen(ctx + 64, list) in
  (np == 0 || np + 2 > nl) ? 0 : (
    let _l = ga_sb(ctx + 128, 0, 124) in
    let _c = ga_put_u64_le(ctx + 96, 0, p) + ga_put_u64_le(ctx + 96, 8, ctx + 129) in
    let _p = iterate(ga_copy_step, np, 0 + ((_l + _c) & 0), ctx + 96) in
    let _r = ga_sb(ctx + 128, np + 1, 124) + ga_sb(ctx + 128, np + 2, 0) in
    ga_contains(ctx, list, ctx + 128 + ((_p + _r) & 0))
  );

effect(mmap)
fn ga_w_scripts_gs(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8319398009853145903) in
  let _k1 = ga_sb(dst, 8, 47) in
  let _k2 = ga_sb(dst, 9, 103) in
  let _k3 = ga_sb(dst, 10, 115) in
  let _k4 = ga_sb(dst, 11, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4) & 0;

effect(mmap)
fn ga_w_canon_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 3345734093053845363) in
  let _k3 = ga_sb(dst, 24, 101) in
  let _k4 = ga_sb(dst, 25, 108) in
  let _k5 = ga_sb(dst, 26, 102) in
  let _k6 = ga_sb(dst, 27, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
fn ga_w_unified_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 7307484473396125555) in
  let _k3 = ga_sb(dst, 24, 100) in
  let _k4 = ga_sb(dst, 25, 46) in
  let _k5 = ga_sb(dst, 26, 101) in
  let _k6 = ga_sb(dst, 27, 108) in
  let _k7 = ga_sb(dst, 28, 102) in
  let _k8 = ga_sb(dst, 29, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_rtr_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 8030585991949672307) in
  let _k3 = ga_put_u64_le(dst, 24, 7810775982522332277) in
  let _k4 = ga_put_u64_le(dst, 32, 7810700206431106150) in
  let _k5 = ga_sb(dst, 40, 102) in
  let _k6 = ga_sb(dst, 41, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
fn ga_w_test_all_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 7016454783438708595) in
  let _k3 = ga_sb(dst, 24, 108) in
  let _k4 = ga_sb(dst, 25, 108) in
  let _k5 = ga_sb(dst, 26, 46) in
  let _k6 = ga_sb(dst, 27, 101) in
  let _k7 = ga_sb(dst, 28, 108) in
  let _k8 = ga_sb(dst, 29, 102) in
  let _k9 = ga_sb(dst, 30, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0;

effect(mmap)
fn ga_w_self_test_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 8385533646931713907) in
  let _k3 = ga_put_u64_le(dst, 24, 28829629451367269) in
  (_k0 + _k1 + _k2 + _k3) & 0;

effect(mmap)
fn ga_w_canon(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 99) in
  let _k1 = ga_sb(dst, 1, 97) in
  let _k2 = ga_sb(dst, 2, 110) in
  let _k3 = ga_sb(dst, 3, 111) in
  let _k4 = ga_sb(dst, 4, 110) in
  let _k5 = ga_sb(dst, 5, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_check(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 99) in
  let _k1 = ga_sb(dst, 1, 104) in
  let _k2 = ga_sb(dst, 2, 101) in
  let _k3 = ga_sb(dst, 3, 99) in
  let _k4 = ga_sb(dst, 4, 107) in
  let _k5 = ga_sb(dst, 5, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_verify(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 118) in
  let _k1 = ga_sb(dst, 1, 101) in
  let _k2 = ga_sb(dst, 2, 114) in
  let _k3 = ga_sb(dst, 3, 105) in
  let _k4 = ga_sb(dst, 4, 102) in
  let _k5 = ga_sb(dst, 5, 121) in
  let _k6 = ga_sb(dst, 6, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
fn ga_w_lint(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 108) in
  let _k1 = ga_sb(dst, 1, 105) in
  let _k2 = ga_sb(dst, 2, 110) in
  let _k3 = ga_sb(dst, 3, 116) in
  let _k4 = ga_sb(dst, 4, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4) & 0;

effect(mmap)
fn ga_w_target_route(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8227360073151832436) in
  let _k1 = ga_sb(dst, 8, 111) in
  let _k2 = ga_sb(dst, 9, 117) in
  let _k3 = ga_sb(dst, 10, 116) in
  let _k4 = ga_sb(dst, 11, 101) in
  let _k5 = ga_sb(dst, 12, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_audit_tree(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8247266795629868385) in
  let _k1 = ga_sb(dst, 8, 101) in
  let _k2 = ga_sb(dst, 9, 101) in
  let _k3 = ga_sb(dst, 10, 0) in
  (_k0 + _k1 + _k2 + _k3) & 0;

effect(mmap)
fn ga_w_r_build(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7308916084695787900) in
  let _k1 = ga_put_u64_le(dst, 8, 7310236610978544759) in
  let _k2 = ga_put_u64_le(dst, 16, 8458459825056609906) in
  let _k3 = ga_put_u64_le(dst, 24, 8101253777788791913) in
  let _k4 = ga_put_u64_le(dst, 32, 8026370503292054633) in
  let _k5 = ga_put_u64_le(dst, 40, 8243126013411550322) in
  let _k6 = ga_put_u64_le(dst, 48, 7598819836007117692) in
  let _k7 = ga_put_u64_le(dst, 56, 8967341371692952931) in
  let _k8 = ga_put_u64_le(dst, 64, 3270858429574571378) in
  let _k9 = ga_put_u64_le(dst, 72, 8967630465925277035) in
  let _k10 = ga_put_u64_le(dst, 80, 7163384699739268467) in
  let _k11 = ga_put_u64_le(dst, 88, 8967918580955374893) in
  let _k12 = ga_put_u64_le(dst, 96, 7021802808247545698) in
  let _k13 = ga_sb(dst, 104, 112) in
  let _k14 = ga_sb(dst, 105, 124) in
  let _k15 = ga_sb(dst, 106, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0;

effect(mmap)
fn ga_w_r_run(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7959393795201921660) in
  let _k1 = ga_put_u64_le(dst, 8, 8678263190454367021) in
  let _k2 = ga_put_u64_le(dst, 16, 7305790164733551717) in
  let _k3 = ga_put_u64_le(dst, 24, 8969307251255112237) in
  let _k4 = ga_put_u64_le(dst, 32, 8321659670811927922) in
  let _k5 = ga_put_u64_le(dst, 40, 7020109500173348217) in
  let _k6 = ga_sb(dst, 48, 121) in
  let _k7 = ga_sb(dst, 49, 124) in
  let _k8 = ga_sb(dst, 50, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_r_test(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7305538385142445180) in
  let _k1 = ga_put_u64_le(dst, 8, 8318272075754660718) in
  let _k2 = ga_put_u64_le(dst, 16, 7161130726890365820) in
  let _k3 = ga_put_u64_le(dst, 24, 8388361543778857844) in
  let _k4 = ga_put_u64_le(dst, 32, 7305798909051239545) in
  let _k5 = ga_put_u64_le(dst, 40, 7018628470932598061) in
  let _k6 = ga_put_u64_le(dst, 48, 7953758699409663348) in
  let _k7 = ga_put_u64_le(dst, 56, 8388364918497438068) in
  let _k8 = ga_sb(dst, 64, 101) in
  let _k9 = ga_sb(dst, 65, 124) in
  let _k10 = ga_sb(dst, 66, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0;

effect(mmap)
fn ga_w_r_check(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7817241127855612796) in
  let _k1 = ga_put_u64_le(dst, 8, 7594323933213781609) in
  let _k2 = ga_put_u64_le(dst, 16, 7024601005177449844) in
  let _k3 = ga_put_u64_le(dst, 24, 8101259043284804725) in
  let _k4 = ga_put_u64_le(dst, 32, 7306014400429188476) in
  let _k5 = ga_put_u64_le(dst, 40, 8747795266263219316) in
  let _k6 = ga_put_u64_le(dst, 48, 3276762806965597820) in
  let _k7 = ga_put_u64_le(dst, 56, 7598247080895474785) in
  let _k8 = ga_put_u64_le(dst, 64, 8967634863799499110) in
  let _k9 = ga_put_u64_le(dst, 72, 3271147566505158002) in
  let _k10 = ga_put_u64_le(dst, 80, 7017589445044299875) in
  let _k11 = ga_put_u64_le(dst, 88, 7598819836259364718) in
  let _k12 = ga_put_u64_le(dst, 96, 7234298862216703843) in
  let _k13 = ga_put_u64_le(dst, 104, 7813587502509092981) in
  let _k14 = ga_put_u64_le(dst, 112, 7162245557576623983) in
  let _k15 = ga_put_u64_le(dst, 120, 8028914764391677035) in
  let _k16 = ga_put_u64_le(dst, 128, 7311153582381562215) in
  let _k17 = ga_put_u64_le(dst, 136, 7308895142333738364) in
  let _k18 = ga_put_u64_le(dst, 144, 7817234612558655533) in
  let _k19 = ga_put_u64_le(dst, 152, 7738140083767572321) in
  let _k20 = ga_put_u64_le(dst, 160, 8243124630620040316) in
  let _k21 = ga_put_u64_le(dst, 168, 8029762488075118185) in
  let _k22 = ga_put_u64_le(dst, 176, 8241989109954063718) in
  let _k23 = ga_put_u64_le(dst, 184, 8389750278319209593) in
  let _k24 = ga_put_u64_le(dst, 192, 8388346236258575209) in
  let _k25 = ga_put_u64_le(dst, 200, 3275352116166026620) in
  let _k26 = ga_put_u64_le(dst, 208, 7378440365187360867) in
  let _k27 = ga_put_u64_le(dst, 216, 7381507736625964390) in
  let _k28 = ga_put_u64_le(dst, 224, 8676578785987223932) in
  let _k29 = ga_put_u64_le(dst, 232, 7378707516632426620) in
  let _k30 = ga_put_u64_le(dst, 240, 8386112019172516732) in
  let _k31 = ga_put_u64_le(dst, 248, 8030045074994789491) in
  let _k32 = ga_put_u64_le(dst, 256, 7738140083767571570) in
  let _k33 = ga_put_u64_le(dst, 264, 8386114176436887932) in
  let _k34 = ga_put_u64_le(dst, 272, 7017290382378695781) in
  let _k35 = ga_put_u64_le(dst, 280, 7379555244528397155) in
  let _k36 = ga_put_u64_le(dst, 288, 8100116882380696953) in
  let _k37 = ga_put_u64_le(dst, 296, 3275082753166308212) in
  let _k38 = ga_put_u64_le(dst, 304, 7956013896558668140) in
  let _k39 = ga_put_u64_le(dst, 312, 8963692084061023603) in
  let _k40 = ga_put_u64_le(dst, 320, 7146501690356692339) in
  let _k41 = ga_put_u64_le(dst, 328, 8243124630469566824) in
  let _k42 = ga_put_u64_le(dst, 336, 7305794562914084457) in
  let _k43 = ga_put_u64_le(dst, 344, 8243124630554177641) in
  let _k44 = ga_put_u64_le(dst, 352, 8965660122818373225) in
  let _k45 = ga_put_u64_le(dst, 360, 8391100444287656291) in
  let _k46 = ga_put_u64_le(dst, 368, 7521962882556458081) in
  let _k47 = ga_put_u64_le(dst, 376, 7018142572407631205) in
  let _k48 = ga_sb(dst, 384, 108) in
  let _k49 = ga_sb(dst, 385, 124) in
  let _k50 = ga_sb(dst, 386, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50) & 0;

effect(mmap)
fn ga_w_r_land(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7021248589861055612) in
  let _k1 = ga_put_u64_le(dst, 8, 3273406041083634548) in
  let _k2 = ga_put_u64_le(dst, 16, 8531361856910287216) in
  let _k3 = ga_put_u64_le(dst, 24, 8102082577243204719) in
  let _k4 = ga_sb(dst, 32, 108) in
  let _k5 = ga_sb(dst, 33, 121) in
  let _k6 = ga_sb(dst, 34, 124) in
  let _k7 = ga_sb(dst, 35, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0;

effect(mmap)
fn ga_w_r_query(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8321659743709262204) in
  let _k1 = ga_put_u64_le(dst, 8, 8751168581018676601) in
  let _k2 = ga_put_u64_le(dst, 16, 7021807244880735612) in
  let _k3 = ga_put_u64_le(dst, 24, 7578847207373700217) in
  let _k4 = ga_put_u64_le(dst, 32, 7883969462014144621) in
  let _k5 = ga_put_u64_le(dst, 40, 7021788553250300272) in
  let _k6 = ga_put_u64_le(dst, 48, 7953758699409664112) in
  let _k7 = ga_put_u64_le(dst, 56, 7378700918472272244) in
  let _k8 = ga_put_u64_le(dst, 64, 8963700841449416060) in
  let _k9 = ga_put_u64_le(dst, 72, 7954890079844983139) in
  let _k10 = ga_sb(dst, 80, 97) in
  let _k11 = ga_sb(dst, 81, 124) in
  let _k12 = ga_sb(dst, 82, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12) & 0;

effect(mmap)
fn ga_w_r_doctor(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8967352353723212924) in
  let _k1 = ga_put_u64_le(dst, 8, 8964465070766318952) in
  let _k2 = ga_put_u64_le(dst, 16, 8393707416371866925) in
  let _k3 = ga_put_u64_le(dst, 24, 8030531063495750241) in
  let _k4 = ga_sb(dst, 32, 117) in
  let _k5 = ga_sb(dst, 33, 116) in
  let _k6 = ga_sb(dst, 34, 101) in
  let _k7 = ga_sb(dst, 35, 124) in
  let _k8 = ga_sb(dst, 36, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_r_mcp(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 124) in
  let _k1 = ga_sb(dst, 1, 109) in
  let _k2 = ga_sb(dst, 2, 99) in
  let _k3 = ga_sb(dst, 3, 112) in
  let _k4 = ga_sb(dst, 4, 124) in
  let _k5 = ga_sb(dst, 5, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_test_all_flags(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 3277613841561496956) in
  let _k1 = ga_put_u64_le(dst, 8, 3255394945252550189) in
  let _k2 = ga_put_u64_le(dst, 16, 8966233041390891620) in
  let _k3 = ga_put_u64_le(dst, 24, 3277621495432097069) in
  let _k4 = ga_put_u64_le(dst, 32, 7306093603887539501) in
  let _k5 = ga_put_u64_le(dst, 40, 7810489018473065852) in
  let _k6 = ga_put_u64_le(dst, 48, 8966219825775600495) in
  let _k7 = ga_put_u64_le(dst, 56, 7306014404975471917) in
  let _k8 = ga_put_u64_le(dst, 64, 7378353237900948836) in
  let _k9 = ga_put_u64_le(dst, 72, 7162257421466035558) in
  let _k10 = ga_put_u64_le(dst, 80, 7381507736559513443) in
  let _k11 = ga_put_u64_le(dst, 88, 7020660411048209788) in
  let _k12 = ga_put_u64_le(dst, 96, 7598827579867817261) in
  let _k13 = ga_put_u64_le(dst, 104, 7810775766617845359) in
  let _k14 = ga_put_u64_le(dst, 112, 3255394945252815974) in
  let _k15 = ga_put_u64_le(dst, 120, 8315180025350219123) in
  let _k16 = ga_sb(dst, 128, 116) in
  let _k17 = ga_sb(dst, 129, 124) in
  let _k18 = ga_sb(dst, 130, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18) & 0;

effect(mmap)
fn ga_is_root(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 111 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_help_flag(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 104 && ga_ub(p, 3) == 101 && ga_ub(p, 4) == 108 && ga_ub(p, 5) == 112 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_h_flag(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 104 && ga_ub(p, 2) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_help_word(p:int) -> int = (ga_ub(p, 0) == 104 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 108 && ga_ub(p, 3) == 112 && ga_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_check(p:int) -> int = (ga_ub(p, 0) == 99 && ga_ub(p, 1) == 104 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 99 && ga_ub(p, 4) == 107 && ga_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_list_canon(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 108 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 115 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 45 && ga_ub(p, 7) == 99 && ga_ub(p, 8) == 97 && ga_ub(p, 9) == 110 && ga_ub(p, 10) == 111 && ga_ub(p, 11) == 110 && ga_ub(p, 12) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_rtr_st(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 117 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 45 && ga_ub(p, 9) == 115 && ga_ub(p, 10) == 101 && ga_ub(p, 11) == 108 && ga_ub(p, 12) == 102 && ga_ub(p, 13) == 116 && ga_ub(p, 14) == 101 && ga_ub(p, 15) == 115 && ga_ub(p, 16) == 116 && ga_ub(p, 17) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_route(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 117 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_canon(p:int) -> int = (ga_ub(p, 0) == 99 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 110 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 110 && ga_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_verify(p:int) -> int = (ga_ub(p, 0) == 118 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 102 && ga_ub(p, 5) == 121 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_lint(p:int) -> int = (ga_ub(p, 0) == 108 && ga_ub(p, 1) == 105 && ga_ub(p, 2) == 110 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_audit_tree(p:int) -> int = (ga_ub(p, 0) == 97 && ga_ub(p, 1) == 117 && ga_ub(p, 2) == 100 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 116 && ga_ub(p, 5) == 45 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 101 && ga_ub(p, 9) == 101 && ga_ub(p, 10) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_audit_tmp(p:int) -> int = (ga_ub(p, 0) == 97 && ga_ub(p, 1) == 117 && ga_ub(p, 2) == 100 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 116 && ga_ub(p, 5) == 45 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 109 && ga_ub(p, 8) == 112 && ga_ub(p, 9) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_exec_det(p:int) -> int = (ga_ub(p, 0) == 101 && ga_ub(p, 1) == 120 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 99 && ga_ub(p, 4) == 45 && ga_ub(p, 5) == 100 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 116 && ga_ub(p, 8) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_target_route(p:int) -> int = (ga_ub(p, 0) == 116 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 103 && ga_ub(p, 4) == 101 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 45 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 111 && ga_ub(p, 9) == 117 && ga_ub(p, 10) == 116 && ga_ub(p, 11) == 101 && ga_ub(p, 12) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_selftest(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 115 && ga_ub(p, 3) == 101 && ga_ub(p, 4) == 108 && ga_ub(p, 5) == 102 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 101 && ga_ub(p, 8) == 115 && ga_ub(p, 9) == 116 && ga_ub(p, 10) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_matrix(p:int) -> int = (ga_ub(p, 0) == 109 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 116 && ga_ub(p, 3) == 114 && ga_ub(p, 4) == 105 && ga_ub(p, 5) == 120 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_route_word(p:int) -> int = (ga_ub(p, 0) == 114 && ga_ub(p, 1) == 111 && ga_ub(p, 2) == 117 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 101 && ga_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_test(p:int) -> int = (ga_ub(p, 0) == 116 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 115 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_json(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 106 && ga_ub(p, 3) == 115 && ga_ub(p, 4) == 111 && ga_ub(p, 5) == 110 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_tap(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 116 && ga_ub(p, 3) == 97 && ga_ub(p, 4) == 112 && ga_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_starts_jobs_eq(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 106 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 98 && ga_ub(p, 5) == 115 && ga_ub(p, 6) == 61) ? 1 : 0;

effect(mmap)
fn ga_starts_excl_eq(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 120 && ga_ub(p, 4) == 99 && ga_ub(p, 5) == 108 && ga_ub(p, 6) == 117 && ga_ub(p, 7) == 100 && ga_ub(p, 8) == 101 && ga_ub(p, 9) == 61) ? 1 : 0;


effect(mmap)
fn ga_is_dash(p:int) -> int = ga_ub(p, 0) == 45 ? 1 : 0;

effect(mmap)
fn ga_is_test_all_flag(ctx:int, p:int) -> int =
  (ga_starts_jobs_eq(p) == 1 || ga_starts_excl_eq(p) == 1) ? 1 : (
    let _w = ga_w_test_all_flags(ctx + 512) in
    ga_in_list(ctx, p, ctx + 512 + (_w & 0))
  );

effect(mmap)
fn ga_check_no_dash_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = ga_get_u64_le(ctx, 0) in
    let p = cli_argv_ptr(base + i) in
    ga_is_dash(p) == 1 ? (i + 1) : 0
  );

effect(mmap)
fn ga_emit_route(mem:int, sub:int) -> int =
  let sn = ga_strlen(mem + 64, sub) in
  let _wb = ga_w_r_build(mem + 4096) in
  let _wr = ga_w_r_run(mem + 4224) in
  let _wt = ga_w_r_test(mem + 4352) in
  let _wc = ga_w_r_check(mem + 4480) in
  let _wl = ga_w_r_land(mem + 5120) in
  let _wq = ga_w_r_query(mem + 5248) in
  let _wd = ga_w_r_doctor(mem + 5376) in
  let _wm = ga_w_r_mcp(mem + 5504) in
  let d = (_wb + _wr + _wt + _wc + _wl + _wq + _wd + _wm) & 0 in
  let r =
    ga_in_list(mem + 6000, sub, mem + 4096 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> build\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4224 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> run\n", 8) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4352 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> test\n", 9) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4480 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> check\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5120 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> land\n", 9) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5248 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> query\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5376 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> doctor\n", 11) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5504 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> mcp\n", 8) in 0 + (_x & 0)) :
    (let _x = sys_write(2, "ERR: unknown subcommand '", 25) + sys_write(2, sub, sn) + sys_write(2, "'\n", 2) in 2 + (_x & 0)) in
  r;

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_check(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _ws = ga_w_scripts_gs(mem + 3000) in
    let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
    let _wc = ga_w_canon(mem + 3200) + ga_w_check(mem + 3216) in
    let av = mem + 2048 in
    let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200) + ga_put_u64_le(av, 16, mem + 3216) + ga_put_u64_le(av, 24, 0) in
    ga_exec_vec(mem, mem + 1024 + ((_j + _wc + _a) & 0), av)
  ) : (
    let sub = cli_argv_ptr(base) in
    (ga_is_help_flag(sub) == 1 || ga_is_h_flag(sub) == 1 || ga_is_help_word(sub) == 1) ? (
      let _w = sys_write(1, "Usage: scripts/gs check [--list-canon|--router-selftest|--route <subcmd>|canon ...|verify ...|lint ...]\n", 104) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_list_canon(sub) == 1 ? (
      let _w = sys_write(1, "build\nrun\ntest\ncheck\nland\nquery\ndoctor\nmcp\n", 43) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_rtr_st(sub) == 1 ? (
      let _wr = ga_w_rtr_bin(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wr & 0)) in
      ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_cli_router_selftest.elf missing\n", 40) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, 0) in
        ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
      )
    ) :
    ga_is_route(sub) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "ERR: check --route requires <subcmd>\n", 37) in
        sys_exit(2 + (_w & 0))
      ) : (
        sys_exit(ga_emit_route(mem, cli_argv_ptr(base + 1)))
      )
    ) :
    (ga_is_canon(sub) == 1 || ga_is_verify(sub) == 1 || ga_is_lint(sub) == 1) ? (
      let _ws = ga_w_scripts_gs(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      let av = mem + 2048 in
      let n = argc - base in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(ga_copy_argv_step, n, 0 + ((_j + _a0 + _c) & 0), mem + 8000) in
      let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    ) :
    ga_is_dash(sub) == 1 ? (
      let sn = ga_strlen(mem + 64, sub) in
      let _w = sys_write(2, "ERR: unknown check option '", 27) + sys_write(2, sub, sn) + sys_write(2, "'\n", 2) in
      sys_exit(2 + (_w & 0))
    ) : (
      let _ws = ga_w_scripts_gs(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      let _wv = ga_w_verify(mem + 3200) in
      let av = mem + 2048 in
      let n = argc - base in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(ga_copy_argv_step, n, 0 + ((_j + _wv + _a0 + _c) & 0), mem + 8000) in
      let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_lint(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let n = argc - base in
  let _cb = ga_put_u64_le(mem + 8000, 0, base) in
  let bad = n > 0 ? iterate(ga_check_no_dash_step, n, 0 + (_cb & 0), mem + 8000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in
    let cn = ga_strlen(mem + 64, cmd) in
    let bn = ga_strlen(mem + 64, bp) in
    let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, cn) + sys_write(2, " option '", 9) + sys_write(2, bp, bn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    (ga_is_audit_tree(cmd) == 1 && n == 1) ? (
      let _wu = ga_w_unified_bin(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wu & 0)) in
      ga_exists(mem + 1024 + (_j & 0)) == 1 && ga_exists(cli_argv_ptr(base)) == 1 ? (
        let av = mem + 2048 in
        let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) + ga_put_u64_le(av, 16, cli_argv_ptr(base)) + ga_put_u64_le(av, 24, 0) in
        ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
      ) : (
        let _wc = ga_w_canon_bin(mem + 3000) in
        let _j2 = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
        ga_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
          let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
          sys_exit(127 + (_w & 0))
        ) : (
          let av = mem + 2048 in
          let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) in
          let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
          let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
          let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
          ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
        )
      )
    ) : (
      let _wc = ga_w_canon_bin(mem + 3000) in
      let _j2 = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
      ga_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) in
        let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
        let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
        let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
        ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
      )
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_canon(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  (n > 0 && ga_is_selftest(cli_argv_ptr(base)) == 0 && ga_is_dash(cli_argv_ptr(base)) == 1) ? (
    let p = cli_argv_ptr(base) in
    let pn = ga_strlen(mem + 64, p) in
    let _w = sys_write(2, "ERR: unknown canon option '", 27) + sys_write(2, p, pn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _wc = ga_w_canon_bin(mem + 3000) in
    let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
    ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
      let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
      sys_exit(127 + (_w & 0))
    ) : (
      let av = mem + 2048 in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = n > 0 ? iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
      let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_target_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let ok = n == 0 ? 1 : (
    let p = cli_argv_ptr(base) in
    (ga_is_selftest(p) == 1 || ga_is_matrix(p) == 1 || ga_is_route_word(p) == 1 || ga_is_dash(p) == 0) ? 1 : 0
  ) in
  ok == 0 ? (
    let p = cli_argv_ptr(base) in
    let pn = ga_strlen(mem + 64, p) in
    let _w = sys_write(2, "ERR: unknown target-route option '", 34) + sys_write(2, p, pn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _wu = ga_w_unified_bin(mem + 3000) in
    let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wu & 0)) in
    ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
      let _w = sys_write(2, "TARGET_ROUTE=FAIL reason=MISSING_BIN\n", 37) in
      sys_exit(127 + (_w & 0))
    ) : (
      let _wt = ga_w_target_route(mem + 3200) in
      let av = mem + 2048 in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200 + (_wt & 0)) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = n > 0 ? iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
      let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap)
fn ga_check_test_opts_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = ga_get_u64_le(ctx, 0) in
    let p = cli_argv_ptr(base + i) in
    ga_is_dash(p) == 0 ? 0 : (
      (ga_is_json(p) == 1 || ga_is_tap(p) == 1 || ga_is_help_flag(p) == 1 || ga_is_h_flag(p) == 1 || ga_is_test_all_flag(ctx + 64, p) == 1) ? 0 : (i + 1)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_test(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let _cb = ga_put_u64_le(mem + 7000, 0, base) in
  let bad = n > 0 ? iterate(ga_check_test_opts_step, n, 0 + (_cb & 0), mem + 7000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in
    let bn = ga_strlen(mem + 64, bp) in
    let _w = sys_write(2, "ERR: unknown test option '", 26) + sys_write(2, bp, bn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    (n > 0 && ga_is_test_all_flag(mem + 7064, cli_argv_ptr(base)) == 1) ? (
      let _wt = ga_w_test_all_bin(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wt & 0)) in
      ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_test_all.elf missing\n", 29) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
        let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
        let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
        let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
        ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
      )
    ) : (
      let _ws = ga_w_self_test_bin(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_self_test.elf missing\n", 30) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        n == 0 ? (
          let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, root_ptr) + ga_put_u64_le(av, 16, 0) in
          ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
        ) : (
          let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
          let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
          let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
          let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
          ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
        )
      )
    )
  );


// --- Phase 5E: pure-GS infer-abi / is-cli / uses-kit ---

effect(mmap)
fn ga_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;

effect(mmap)
fn ga_is_idch(c:int) -> int =
  ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57) || c==95) ? 1 : 0;

effect(mmap)
fn ga_write_dec_step(acc:int, _i:int, ctx:int) -> int =
  let v = acc >> 16 in
  let n = acc & 255 in
  v == 0 ? acc : (
    let _w = ga_sb(ctx, n, 48 + (v % 10)) in
    ((v / 10) << 16) | ((n + 1) + (_w & 0))
  );

effect(mmap)
fn ga_rev_copy_step(acc:int, i:int, ctx:int) -> int =
  let n = ga_get_u64_le(ctx, 32) in
  let dst = ga_get_u64_le(ctx, 40) in
  let _w = ga_sb(dst, acc + i, ga_ub(ctx, n - 1 - i)) in
  acc + (_w & 0);

effect(mmap)
fn ga_append_dec(ctx:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? (let _w = ga_sb(dst, pos, 48) in pos + 1 + (_w & 0)) : (
    let r = iterate(ga_write_dec_step, 20, val << 16, ctx) in
    let n = r & 255 in
    let _s = ga_put_u64_le(ctx, 32, n) + ga_put_u64_le(ctx, 40, dst + pos) in
    let _c = iterate(ga_rev_copy_step, n, 0 + (_s & 0), ctx) in
    pos + n + (_c & 0)
  );

effect(mmap, fs_rw, read, close)
fn ga_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat((0 - 100), path, 0, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, buf, cap - 1) in
    let _c = sys_close(fd) in
    n < 0 ? (0 - 1 + (_c & 0)) : (let _z = ga_sb(buf, n, 0) in n + ((_c + _z) & 0))
  );

effect(mmap)
fn ga_w_abi_kw(dst:int, k:int) -> int =
  k == 0 ? (let _a=ga_sb(dst,0,101)+ga_sb(dst,1,102)+ga_sb(dst,2,102)+ga_sb(dst,3,101)+ga_sb(dst,4,99)+ga_sb(dst,5,116)+ga_sb(dst,6,40)+ga_sb(dst,7,0) in _a&0) :
  k == 1 ? (let _a=ga_sb(dst,0,115)+ga_sb(dst,1,121)+ga_sb(dst,2,115)+ga_sb(dst,3,95)+ga_sb(dst,4,119)+ga_sb(dst,5,114)+ga_sb(dst,6,105)+ga_sb(dst,7,116)+ga_sb(dst,8,101)+ga_sb(dst,9,0) in _a&0) :
  k == 2 ? (let _a=ga_sb(dst,0,115)+ga_sb(dst,1,121)+ga_sb(dst,2,115)+ga_sb(dst,3,95)+ga_sb(dst,4,101)+ga_sb(dst,5,120)+ga_sb(dst,6,105)+ga_sb(dst,7,116)+ga_sb(dst,8,0) in _a&0) :
  k == 3 ? (let _a=ga_sb(dst,0,99)+ga_sb(dst,1,108)+ga_sb(dst,2,105)+ga_sb(dst,3,95)+ga_sb(dst,4,97)+ga_sb(dst,5,114)+ga_sb(dst,6,103)+ga_sb(dst,7,99)+ga_sb(dst,8,0) in _a&0) :
  (let _a=ga_sb(dst,0,109)+ga_sb(dst,1,97)+ga_sb(dst,2,105)+ga_sb(dst,3,110)+ga_sb(dst,4,40)+ga_sb(dst,5,97)+ga_sb(dst,6,114)+ga_sb(dst,7,103)+ga_sb(dst,8,99)+ga_sb(dst,9,0) in _a&0);

effect(mmap)
fn ga_is_cli_buf(ctx:int, buf:int) -> int =
  let _0 = ga_w_abi_kw(ctx+700, 0) in
  ga_contains(ctx, buf, ctx+700+(_0&0)) == 1 ? 1 : (
    let _1 = ga_w_abi_kw(ctx+700, 1) in
    ga_contains(ctx, buf, ctx+700+(_1&0)) == 1 ? 1 : (
      let _2 = ga_w_abi_kw(ctx+700, 2) in
      ga_contains(ctx, buf, ctx+700+(_2&0)) == 1 ? 1 : (
        let _3 = ga_w_abi_kw(ctx+700, 3) in
        ga_contains(ctx, buf, ctx+700+(_3&0)) == 1 ? 1 : (
          let _4 = ga_w_abi_kw(ctx+700, 4) in
          ga_contains(ctx, buf, ctx+700+(_4&0)) == 1 ? 1 : 0
        )
      )
    )
  );

effect(mmap)
fn ga_abi_find_ch_step(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = ga_get_u64_le(ctx, 0) in
    let s = ga_get_u64_le(ctx, 8) in
    let ch = ga_get_u64_le(ctx, 16) in
    ga_ub(buf, s + i) == ch ? (s + i) : acc
  );

effect(mmap)
fn ga_abi_find_ch(ctx:int, buf:int, s:int, e:int, ch:int) -> int =
  s >= e ? (0 - 1) : (
    let _p = ga_put_u64_le(ctx + 256, 0, buf) + ga_put_u64_le(ctx + 256, 8, s) + ga_put_u64_le(ctx + 256, 16, ch) in
    iterate(ga_abi_find_ch_step, e - s, (0 - 1) + (_p & 0), ctx + 256)
  );

effect(mmap)
fn ga_abi_skip_ws_step(acc:int, _i:int, ctx:int) -> int =
  let buf = ga_get_u64_le(ctx, 0) in
  let e = ga_get_u64_le(ctx, 8) in
  acc >= e ? acc : (ga_is_ws(ga_ub(buf, acc)) == 1 ? (acc + 1) : acc);

// Count params inside (ps..pe): sets ctx[24]=regions, ctx[32]=scalars, returns 1=ok 0=bad
effect(mmap)
fn ga_abi_param_step(acc:int, _i:int, ctx:int) -> int =
  acc < 0 ? acc : (
    let buf = ga_get_u64_le(ctx, 0) in
    let pe = ga_get_u64_le(ctx, 8) in
    let p = ga_put_u64_le(ctx+128, 0, buf) + ga_put_u64_le(ctx+128, 8, pe) in
    let cur = iterate(ga_abi_skip_ws_step, 32, acc + (p & 0), ctx+128) in
    cur >= pe ? cur : (
      let comma = ga_abi_find_ch(ctx+128, buf, cur, pe, 44) in
      let tend = comma >= 0 ? comma : pe in
      let colon = ga_abi_find_ch(ctx+128, buf, cur, tend, 58) in
      colon < 0 ? (0 - 1) : (
        let t0 = iterate(ga_abi_skip_ws_step, 16, colon + 1, ctx+128) in
        (t0 + 2 < tend && ga_ub(buf,t0)==105 && ga_ub(buf,t0+1)==110 && ga_ub(buf,t0+2)==116) ? (
          let is_ints = (t0 + 3 < tend && ga_ub(buf,t0+3)==115) ? 1 : 0 in
          let _u = is_ints == 1 ? ga_put_u64_le(ctx, 24, ga_get_u64_le(ctx, 24) + 1) : ga_put_u64_le(ctx, 32, ga_get_u64_le(ctx, 32) + 1) in
          (comma >= 0 ? (comma + 1) : pe) + (_u & 0)
        ) : (0 - 1)
      )
    )
  );

// Scan line [s..e) into state at st (0=solve_n, 8=solve_r, 16=solve_sc, 24=solve_rr, 32=main_n, 40=main_r, 48=main_sc, 56=main_rr, 64=err)
effect(mmap)
fn ga_abi_line(ctx:int, st:int, buf:int, s:int, e:int) -> int =
  (e - s < 14 || ga_ub(buf,s)!=102 || ga_ub(buf,s+1)!=110 || ga_is_ws(ga_ub(buf,s+2))==0) ? 0 : (
    let _p = ga_put_u64_le(ctx+128, 0, buf) + ga_put_u64_le(ctx+128, 8, e) in
    let nm = iterate(ga_abi_skip_ws_step, 16, s + 2 + (_p & 0), ctx+128) in
    let is_s = (nm+4 < e && ga_ub(buf,nm)==115 && ga_ub(buf,nm+1)==111 && ga_ub(buf,nm+2)==108 && ga_ub(buf,nm+3)==118 && ga_ub(buf,nm+4)==101 && (ga_ub(buf,nm+5)==40 || ga_is_ws(ga_ub(buf,nm+5))==1)) ? 1 : 0 in
    let is_m = (nm+3 < e && ga_ub(buf,nm)==109 && ga_ub(buf,nm+1)==97 && ga_ub(buf,nm+2)==105 && ga_ub(buf,nm+3)==110 && (ga_ub(buf,nm+4)==40 || ga_is_ws(ga_ub(buf,nm+4))==1)) ? 1 : 0 in
    (is_s == 0 && is_m == 0) ? 0 : (
      let lp = ga_abi_find_ch(ctx+128, buf, nm, e, 40) in
      let rp = lp >= 0 ? ga_abi_find_ch(ctx+128, buf, lp + 1, e, 41) : (0 - 1) in
      let ar = rp >= 0 ? ga_abi_find_ch(ctx+128, buf, rp + 1, e, 62) : (0 - 1) in
      (lp < 0 || rp < 0 || ar < 0 || ar == 0 || ga_ub(buf, ar - 1) != 45) ? 0 : (
        let rt = iterate(ga_abi_skip_ws_step, 16, ar + 1, ctx+128) in
        let is_int = (rt+2 < e && ga_ub(buf,rt)==105 && ga_ub(buf,rt+1)==110 && ga_ub(buf,rt+2)==116) ? 1 : 0 in
        let is_ints = (is_int == 1 && rt+3 < e && ga_ub(buf,rt+3)==115) ? 1 : 0 in
        is_int == 0 ? ga_put_u64_le(st, 64, 1) : (
          let _z = ga_put_u64_le(ctx, 0, buf) + ga_put_u64_le(ctx, 8, rp) + ga_put_u64_le(ctx, 24, 0) + ga_put_u64_le(ctx, 32, 0) in
          let pr = iterate(ga_abi_param_step, 16, lp + 1 + (_z & 0), ctx) in
          pr < 0 ? ga_put_u64_le(st, 64, 2) : (
            let off = is_s == 1 ? 0 : 32 in
            let _u = ga_put_u64_le(st, off, ga_get_u64_le(st, off) + 1) +
                     ga_put_u64_le(st, off + 8, ga_get_u64_le(ctx, 24)) +
                     ga_put_u64_le(st, off + 16, ga_get_u64_le(ctx, 32)) +
                     ga_put_u64_le(st, off + 24, is_ints) in
            0 + (_u & 0)
          )
        )
      )
    )
  );

effect(mmap)
fn ga_abi_scan_step(pos:int, _i:int, info:int) -> int =
  let n = ga_get_u64_le(info, 0) in
  pos >= n ? pos : (
    let buf = ga_get_u64_le(info, 8) in
    let ctx = ga_get_u64_le(info, 16) in
    let st = ga_get_u64_le(info, 24) in
    let nl = ga_abi_find_ch(ctx+128, buf, pos, n, 10) in
    let le = nl >= 0 ? nl : n in
    let _l = ga_abi_line(ctx, st, buf, pos, le) in
    (nl >= 0 ? (nl + 1) : n) + (_l & 0)
  );

effect(mmap)
fn ga_is_infer_abi(p:int) -> int =
  (ga_ub(p,0)==105 && ga_ub(p,1)==110 && ga_ub(p,2)==102 && ga_ub(p,3)==101 && ga_ub(p,4)==114 &&
   ga_ub(p,5)==45 && ga_ub(p,6)==97 && ga_ub(p,7)==98 && ga_ub(p,8)==105 && ga_ub(p,9)==0) ? 1 : 0;

effect(mmap)
fn ga_is_cli_cmd(p:int) -> int =
  (ga_ub(p,0)==105 && ga_ub(p,1)==115 && ga_ub(p,2)==45 && ga_ub(p,3)==99 && ga_ub(p,4)==108 && ga_ub(p,5)==105 && ga_ub(p,6)==0) ? 1 : 0;

effect(mmap, fs_rw, read, write, close, exit_group)
fn ga_do_infer_abi(mem:int, argc:int, base:int) -> int =
  argc <= base ? (
    let _w = sys_write(2, "GS_ABI_FAIL: missing source file\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src = cli_argv_ptr(base) in
    let buf = sys_mmap_rw(262144) in
    let n = ga_read_file(src, buf, 262144) in
    n < 0 ? (
      let sn = ga_strlen(mem + 64, src) in
      let _w = sys_write(2, "GS_ABI_FAIL: source file not found: ", 36) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
      sys_exit(2 + (_w & 0))
    ) : (
      ga_is_cli_buf(mem + 9000, buf) == 1 ? (
        let sn = ga_strlen(mem + 64, src) in
        let _w = sys_write(2, "GS_ABI_FAIL: ambiguous/CLI entry in ", 36) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
        sys_exit(2 + (_w & 0))
      ) : (
        let st = mem + 12000 in
        let info = mem + 12128 in
        let _z = ga_put_u64_le(st,0,0)+ga_put_u64_le(st,8,0)+ga_put_u64_le(st,16,0)+ga_put_u64_le(st,24,0)+
                 ga_put_u64_le(st,32,0)+ga_put_u64_le(st,40,0)+ga_put_u64_le(st,48,0)+ga_put_u64_le(st,56,0)+ga_put_u64_le(st,64,0) in
        let _in = ga_put_u64_le(info,0,n)+ga_put_u64_le(info,8,buf)+ga_put_u64_le(info,16,mem+9000)+ga_put_u64_le(info,24,st) in
        let _sc = iterate(ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in
        let sn_cnt = ga_get_u64_le(st, 0) in
        let mn_cnt = ga_get_u64_le(st, 32) in
        let err = ga_get_u64_le(st, 64) in
        (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (
          let sn = ga_strlen(mem + 64, src) in
          let _w = sys_write(2, "GS_ABI_FAIL: cannot infer ABI for ", 34) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
          sys_exit(2 + (_w + _sc & 0))
        ) : (
          let off = sn_cnt == 1 ? 0 : 32 in
          let r = ga_get_u64_le(st, off + 8) in
          let sc = ga_get_u64_le(st, off + 16) in
          let rr = ga_get_u64_le(st, off + 24) in
          let out = mem + 12256 in
          let _w1 = sys_write(1, "--regions ", 10) in
          let n1 = ga_append_dec(mem + 12300, out, 0, r) in
          let _w2 = sys_write(1, out, n1) + sys_write(1, " --scalars ", 11) in
          let n2 = ga_append_dec(mem + 12300, out, 0, sc) in
          let _w3 = sys_write(1, out, n2) in
          let _w4 = rr == 1 ? sys_write(1, " --region-result\n", 17) : sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w1 + _w2 + _w3 + _w4 + _sc) & 0))
        )
      )
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn main(_argc0:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(16384) in
  argc < 2 ? (
    let _w = sys_write(2, "Usage: gs_aux <check|lint|audit-tree|audit-tmp|exec-det|canon|target-route|test> [--root <dir>] [args...]\n", 106) in
    sys_exit(2 + (_w & 0))
  ) : (
    let cmd = cli_argv_ptr(1) in
    let has_root = (argc >= 4 && ga_is_root(cli_argv_ptr(2)) == 1) ? 1 : 0 in
    let base = has_root == 1 ? 4 : 2 in
    let root_ptr = has_root == 1 ? cli_argv_ptr(3) : (let _u = ga_sb(mem + 600, 0, 46) + ga_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
    ga_is_check(cmd) == 1 ? ga_do_check(mem, argc, base, root_ptr) :
    (ga_is_lint(cmd) == 1 || ga_is_audit_tree(cmd) == 1 || ga_is_audit_tmp(cmd) == 1 || ga_is_exec_det(cmd) == 1) ? ga_do_lint(mem, argc, base, root_ptr, cmd) :
    ga_is_canon(cmd) == 1 ? ga_do_canon(mem, argc, base, root_ptr) :
    ga_is_target_route(cmd) == 1 ? ga_do_target_route(mem, argc, base, root_ptr) :
    ga_is_test(cmd) == 1 ? ga_do_test(mem, argc, base, root_ptr) :
    ga_is_infer_abi(cmd) == 1 ? ga_do_infer_abi(mem, argc, base) :
    (
      let _w = sys_write(2, "ERR: unknown gs_aux command\n", 28) in
      sys_exit(2 + (_w & 0))
    )
  );
