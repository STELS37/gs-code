// tools/gs-cli/gs_aux.gs — Phase 5D compact pure-GS zero-libc auxiliary CLI router
// Hosts check (extracted from gs_main.gs S2 ceiling), lint/audit-tree/audit-tmp/exec-det,
// canon, target-route, and test dispatch.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn ga_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// Writes the low 8 bits of v into buffer b at offset o.
effect(mmap) fn ga_sb(p:int, i:int, v:int) -> int = buf_set_byte(p, i, v & 255);

/// Writes an aligned 8-byte packed word into buffer b.
effect(mmap) fn ga_sb_pack8(b:int, off:int, w:int, n:int) -> int =
  let z0 = ga_sb(b, off, w & 255) in let z1 = n > 1 ? ga_sb(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? ga_sb(b, off + 2, (w >> 16) & 255) : z1 in let z3 = n > 3 ? ga_sb(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? ga_sb(b, off + 4, (w >> 32) & 255) : z3 in let z5 = n > 5 ? ga_sb(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? ga_sb(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? ga_sb(b, off + 7, (w >> 56) & 255) : z6;

/// Writes a little-endian 64-bit integer into buffer b at offset o.
effect(mmap) fn ga_put_u64_le(p:int, off:int, v:int) -> int =
  let _0 = ga_sb(p, off, v) in let _1 = ga_sb(p, off + 1, v >> 8) in
  let _2 = ga_sb(p, off + 2, v >> 16) in let _3 = ga_sb(p, off + 3, v >> 24) in
  let _4 = ga_sb(p, off + 4, v >> 32) in let _5 = ga_sb(p, off + 5, v >> 40) in
  let _6 = ga_sb(p, off + 6, v >> 48) in let _7 = ga_sb(p, off + 7, v >> 56) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Reads a little-endian 64-bit unsigned integer from buffer b at offset o.
effect(mmap) fn ga_get_u64_le(p:int, off:int) -> int =
  ga_ub(p, off) |
  (ga_ub(p, off + 1) << 8) |
  (ga_ub(p, off + 2) << 16) |
  (ga_ub(p, off + 3) << 24) |
  (ga_ub(p, off + 4) << 32) |
  (ga_ub(p, off + 5) << 40) |
  (ga_ub(p, off + 6) << 48) |
  (ga_ub(p, off + 7) << 56);

/// Advances one byte while measuring a NUL-terminated string.
effect(mmap) fn ga_strlen_step(acc:int, i:int, ctx:int) -> int =
  let p = ga_get_u64_le(ctx, 0) in let done = acc < 0 ? 1 : 0 in
  done == 1 ? acc : (ga_ub(p, i) == 0 ? (0 - 1 - i) : 0);

/// Returns the byte length of NUL-terminated string s.
effect(mmap) fn ga_strlen(ctx:int, p:int) -> int =
  let _s = ga_put_u64_le(ctx, 0, p) in let r = iterate(ga_strlen_step, 4096, 0 + (_s & 0), ctx) in
  r < 0 ? (0 - 1 - r) : 4096;

/// Copies one byte during bounded memcpy iteration.
effect(mmap) fn ga_copy_step(acc:int, i:int, ctx:int) -> int =
  let src = ga_get_u64_le(ctx, 0) in let dst = ga_get_u64_le(ctx, 8) in
  let _w = ga_sb(dst, acc + i, ga_ub(src, i)) in
  acc + (_w & 0);

/// Concatenates two NUL-terminated path strings into dst.
effect(mmap) fn gax_ga_join(mem:int, out:int, a:int, b:int) -> int =
  let na = ga_strlen(mem + 64, a) in let nb = ga_strlen(mem + 64, b) in
  let _c1 = ga_put_u64_le(mem + 96, 0, a) + ga_put_u64_le(mem + 96, 8, out) in
  let _p1 = iterate(ga_copy_step, na, 0 + (_c1 & 0), mem + 96) in
  let _c2 = ga_put_u64_le(mem + 96, 0, b) + ga_put_u64_le(mem + 96, 8, out + na) in
  let _p2 = iterate(ga_copy_step, nb, 0 + (_c2 & 0), mem + 96) in let _z = ga_sb(out, na + nb, 0) in
  (na + nb) + ((_p1 + _p2 + _z) & 0);

/// Copies one argv pointer into the execve argument vector.
effect(mmap) fn gax_ga_copy_argv_step(acc:int, i:int, ctx:int) -> int =
  let av = ga_get_u64_le(ctx, 0) in let base = ga_get_u64_le(ctx, 8) in
  let _w = ga_put_u64_le(av, i * 8, cli_argv_ptr(base + i)) in
  acc + (_w & 0);

/// Invokes sys_execve directly with the prepared argv vector.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn gax_ga_exec_vec(mem:int, path:int, av:int) -> int =
  let _r = sys_execve(path, av, 0) in let _w = sys_write(2, "ERR: execve failed\n", 19) in
  sys_exit(127 + ((_r + _w) & 0));

/// Checks whether path exists on disk using read-only open/close.
effect(mmap, fs_rw, close) fn gax_ga_exists(path:int) -> int =
  let fd = sys_openat((0 - 100), path, 131072, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

/// Compares one byte pair during fixed-position substring match.
effect(mmap) fn gax_ga_match_at_step(acc:int, j:int, ctx:int) -> int =
  let p = ga_get_u64_le(ctx, 0) in let w = ga_get_u64_le(ctx, 8) in
  let off = ga_get_u64_le(ctx, 16) in let a = ga_ub(p, off + j) in
  let b = ga_ub(w, j) in
  acc + (a == b ? 0 : 1);

/// Advances substring search by one offset in hay.
effect(mmap) fn gax_ga_contains_outer(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let nw = ga_get_u64_le(ctx, 24) in let _o = ga_put_u64_le(ctx, 16, i) in
    let diff = iterate(gax_ga_match_at_step, nw, 0 + (_o & 0), ctx) in
    diff == 0 ? 1 : 0
  );

/// Returns 1 if hay contains needle, else 0.
effect(mmap) fn ga_contains(ctx:int, p:int, w:int) -> int =
  let np = ga_strlen(ctx + 32, p) in let nw = ga_strlen(ctx + 32, w) in
  nw == 0 ? 1 : (
    nw > np ? 0 : (
      let lim = np - nw + 1 in let _s = ga_put_u64_le(ctx, 0, p) + ga_put_u64_le(ctx, 8, w) in
      let _st = ga_put_u64_le(ctx, 24, nw) in let found = iterate(gax_ga_contains_outer, lim, 0 + ((_s + _st) & 0), ctx) in
      found > 0 ? 1 : 0
    )
  );

/// Checks whether a token appears in a list buffer.
effect(mmap) fn gax_ga_in_list(ctx:int, p:int, list:int) -> int =
  let np = ga_strlen(ctx + 64, p) in let nl = ga_strlen(ctx + 64, list) in
  (np == 0 || np + 2 > nl) ? 0 : (
    let _l = ga_sb(ctx + 128, 0, 124) in let _c = ga_put_u64_le(ctx + 96, 0, p) + ga_put_u64_le(ctx + 96, 8, ctx + 129) in
    let _p = iterate(ga_copy_step, np, 0 + ((_l + _c) & 0), ctx + 96) in
    let _r = ga_sb(ctx + 128, np + 1, 124) + ga_sb(ctx + 128, np + 2, 0) in
    ga_contains(ctx, list, ctx + 128 + ((_p + _r) & 0))
  );

/// Writes path scripts/gs into dst.
effect(mmap) fn gax_ga_w_scripts_gs(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8319398009853145903) in let _k4 = ga_sb_pack8(dst, 8, 7563055, 4) in
  (_k0 + _k4) & 0;

/// Writes the canonical gs_canon binary path into dst.
effect(mmap) fn gax_ga_w_canon_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 3345734093053845363) in let _k6 = ga_sb_pack8(dst, 24, 6712421, 4) in
  (_k0 + _k1 + _k2 + _k6) & 0;

/// Writes the gs_unified binary path into dst.
effect(mmap) fn gax_ga_w_unified_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 7307484473396125555) in let _k8 = ga_sb_pack8(dst, 24, 439905234532, 6) in
  (_k0 + _k1 + _k2 + _k8) & 0;

/// Writes the gs_multicall_router binary path into dst.
effect(mmap) fn gax_ga_w_rtr_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 8030585991949672307) in let _k3 = ga_put_u64_le(dst, 24, 7810775982522332277) in
  let _k4 = ga_put_u64_le(dst, 32, 7810700206431106150) in let _k6 = ga_sb_pack8(dst, 40, 102, 2) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k6) & 0;

/// Writes the test-all runner binary path into dst.
effect(mmap) fn gax_ga_w_test_all_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 7016454783438708595) in let _k9 = ga_sb_pack8(dst, 24, 112615740042348, 7) in
  (_k0 + _k1 + _k2 + _k9) & 0;

/// Writes the self-test runner binary path into dst.
effect(mmap) fn gax_ga_w_self_test_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 8385533646931713907) in let _k3 = ga_put_u64_le(dst, 24, 28829629451367269) in
  (_k0 + _k1 + _k2 + _k3) & 0;

/// Writes the 'canon' command literal into dst.
effect(mmap) fn gax_ga_w_canon(dst:int) -> int =
  let _k5 = ga_sb_pack8(dst, 0, 474315907427, 6) in
  (_k5) & 0;

/// Writes the 'check' command literal into dst.
effect(mmap) fn gax_ga_w_check(dst:int) -> int =
  let _k5 = ga_sb_pack8(dst, 0, 461229090915, 6) in
  (_k5) & 0;

/// Writes the 'verify' command literal into dst.
effect(mmap) fn gax_ga_w_verify(dst:int) -> int =
  let _k6 = ga_sb_pack8(dst, 0, 133480762729846, 7) in
  (_k6) & 0;

/// Writes the 'lint' command literal into dst.
effect(mmap) fn ga_w_lint(dst:int) -> int =
  let _k4 = ga_sb_pack8(dst, 0, 1953393004, 5) in
  (_k4) & 0;

/// Writes the 'target-route' command literal into dst.
effect(mmap) fn gax_ga_w_target_route(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8227360073151832436) in let _k5 = ga_sb_pack8(dst, 8, 1702131055, 5) in
  (_k0 + _k5) & 0;

/// Writes the 'audit-tree' command literal into dst.
effect(mmap) fn ga_w_audit_tree(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8247266795629868385) in let _k3 = ga_sb_pack8(dst, 8, 25957, 3) in
  (_k0 + _k3) & 0;

/// Writes the route description line for 'build' into dst.
effect(mmap) fn gax_ga_w_r_build(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7308916084695787900) in let _k1 = ga_put_u64_le(dst, 8, 7310236610978544759) in
  let _k2 = ga_put_u64_le(dst, 16, 8458459825056609906) in let _k3 = ga_put_u64_le(dst, 24, 8101253777788791913) in
  let _k4 = ga_put_u64_le(dst, 32, 8026370503292054633) in let _k5 = ga_put_u64_le(dst, 40, 8243126013411550322) in
  let _k6 = ga_put_u64_le(dst, 48, 7598819836007117692) in let _k7 = ga_put_u64_le(dst, 56, 8967341371692952931) in
  let _k8 = ga_put_u64_le(dst, 64, 3270858429574571378) in let _k9 = ga_put_u64_le(dst, 72, 8967630465925277035) in
  let _k10 = ga_put_u64_le(dst, 80, 7163384699739268467) in let _k11 = ga_put_u64_le(dst, 88, 8967918580955374893) in
  let _k12 = ga_put_u64_le(dst, 96, 7021802808247545698) in let _k15 = ga_sb_pack8(dst, 104, 31856, 3) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k15) & 0;

/// Writes the route description line for 'run' into dst.
effect(mmap) fn gax_ga_w_r_run(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7959393795201921660) in let _k1 = ga_put_u64_le(dst, 8, 8678263190454367021) in
  let _k2 = ga_put_u64_le(dst, 16, 7305790164733551717) in let _k3 = ga_put_u64_le(dst, 24, 8969307251255112237) in
  let _k4 = ga_put_u64_le(dst, 32, 8321659670811927922) in let _k5 = ga_put_u64_le(dst, 40, 7020109500173348217) in
  let _k8 = ga_sb_pack8(dst, 48, 31865, 3) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k8) & 0;

/// Writes the route description line for 'test' into dst.
effect(mmap) fn gax_ga_w_r_test(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7305538385142445180) in let _k1 = ga_put_u64_le(dst, 8, 8318272075754660718) in
  let _k2 = ga_put_u64_le(dst, 16, 7161130726890365820) in let _k3 = ga_put_u64_le(dst, 24, 8388361543778857844) in
  let _k4 = ga_put_u64_le(dst, 32, 7305798909051239545) in let _k5 = ga_put_u64_le(dst, 40, 7018628470932598061) in
  let _k6 = ga_put_u64_le(dst, 48, 7953758699409663348) in let _k7 = ga_put_u64_le(dst, 56, 8388364918497438068) in
  let _k10 = ga_sb_pack8(dst, 64, 31845, 3) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k10) & 0;

/// Writes the route description line for 'check' into dst.
effect(mmap) fn gax_ga_w_r_check(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7817241127855612796) in let _k1 = ga_put_u64_le(dst, 8, 7594323933213781609) in
  let _k2 = ga_put_u64_le(dst, 16, 7024601005177449844) in let _k3 = ga_put_u64_le(dst, 24, 8101259043284804725) in
  let _k4 = ga_put_u64_le(dst, 32, 7306014400429188476) in let _k5 = ga_put_u64_le(dst, 40, 8747795266263219316) in
  let _k6 = ga_put_u64_le(dst, 48, 3276762806965597820) in let _k7 = ga_put_u64_le(dst, 56, 7598247080895474785) in
  let _k8 = ga_put_u64_le(dst, 64, 8967634863799499110) in let _k9 = ga_put_u64_le(dst, 72, 3271147566505158002) in
  let _k10 = ga_put_u64_le(dst, 80, 7017589445044299875) in let _k11 = ga_put_u64_le(dst, 88, 7598819836259364718) in
  let _k12 = ga_put_u64_le(dst, 96, 7234298862216703843) in let _k13 = ga_put_u64_le(dst, 104, 7813587502509092981) in
  let _k14 = ga_put_u64_le(dst, 112, 7162245557576623983) in let _k15 = ga_put_u64_le(dst, 120, 8028914764391677035) in
  let _k16 = ga_put_u64_le(dst, 128, 7311153582381562215) in let _k17 = ga_put_u64_le(dst, 136, 7308895142333738364) in
  let _k18 = ga_put_u64_le(dst, 144, 7817234612558655533) in let _k19 = ga_put_u64_le(dst, 152, 7738140083767572321) in
  let _k20 = ga_put_u64_le(dst, 160, 8243124630620040316) in let _k21 = ga_put_u64_le(dst, 168, 8029762488075118185) in
  let _k22 = ga_put_u64_le(dst, 176, 8241989109954063718) in let _k23 = ga_put_u64_le(dst, 184, 8389750278319209593) in
  let _k24 = ga_put_u64_le(dst, 192, 8388346236258575209) in let _k25 = ga_put_u64_le(dst, 200, 3275352116166026620) in
  let _k26 = ga_put_u64_le(dst, 208, 7378440365187360867) in let _k27 = ga_put_u64_le(dst, 216, 7381507736625964390) in
  let _k28 = ga_put_u64_le(dst, 224, 8676578785987223932) in let _k29 = ga_put_u64_le(dst, 232, 7378707516632426620) in
  let _k30 = ga_put_u64_le(dst, 240, 8386112019172516732) in let _k31 = ga_put_u64_le(dst, 248, 8030045074994789491) in
  let _k32 = ga_put_u64_le(dst, 256, 7738140083767571570) in let _k33 = ga_put_u64_le(dst, 264, 8386114176436887932) in
  let _k34 = ga_put_u64_le(dst, 272, 7017290382378695781) in let _k35 = ga_put_u64_le(dst, 280, 7379555244528397155) in
  let _k36 = ga_put_u64_le(dst, 288, 8100116882380696953) in let _k37 = ga_put_u64_le(dst, 296, 3275082753166308212) in
  let _k38 = ga_put_u64_le(dst, 304, 7956013896558668140) in let _k39 = ga_put_u64_le(dst, 312, 8963692084061023603) in
  let _k40 = ga_put_u64_le(dst, 320, 7146501690356692339) in let _k41 = ga_put_u64_le(dst, 328, 8243124630469566824) in
  let _k42 = ga_put_u64_le(dst, 336, 7305794562914084457) in let _k43 = ga_put_u64_le(dst, 344, 8243124630554177641) in
  let _k44 = ga_put_u64_le(dst, 352, 8965660122818373225) in let _k45 = ga_put_u64_le(dst, 360, 8391100444287656291) in
  let _k46 = ga_put_u64_le(dst, 368, 7521962882556458081) in let _k47 = ga_put_u64_le(dst, 376, 7018142572407631205) in
  let _k50 = ga_sb_pack8(dst, 384, 31852, 3) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k50) & 0;

/// Writes the route description line for 'land' into dst.
effect(mmap) fn gax_ga_w_r_land(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7021248589861055612) in let _k1 = ga_put_u64_le(dst, 8, 3273406041083634548) in
  let _k2 = ga_put_u64_le(dst, 16, 8531361856910287216) in let _k3 = ga_put_u64_le(dst, 24, 8102082577243204719) in
  let _k7 = ga_sb_pack8(dst, 32, 8157548, 4) in
  (_k0 + _k1 + _k2 + _k3 + _k7) & 0;

/// Writes the route description line for 'query' into dst.
effect(mmap) fn gax_ga_w_r_query(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8321659743709262204) in let _k1 = ga_put_u64_le(dst, 8, 8751168581018676601) in
  let _k2 = ga_put_u64_le(dst, 16, 7021807244880735612) in let _k3 = ga_put_u64_le(dst, 24, 7578847207373700217) in
  let _k4 = ga_put_u64_le(dst, 32, 7883969462014144621) in let _k5 = ga_put_u64_le(dst, 40, 7021788553250300272) in
  let _k6 = ga_put_u64_le(dst, 48, 7953758699409664112) in let _k7 = ga_put_u64_le(dst, 56, 7378700918472272244) in
  let _k8 = ga_put_u64_le(dst, 64, 8963700841449416060) in let _k9 = ga_put_u64_le(dst, 72, 7954890079844983139) in
  let _k12 = ga_sb_pack8(dst, 80, 31841, 3) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k12) & 0;

/// Writes the route description line for 'doctor' into dst.
effect(mmap) fn gax_ga_w_r_doctor(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8967352353723212924) in let _k1 = ga_put_u64_le(dst, 8, 8964465070766318952) in
  let _k2 = ga_put_u64_le(dst, 16, 8393707416371866925) in let _k3 = ga_put_u64_le(dst, 24, 8030531063495750241) in
  let _k8 = ga_sb_pack8(dst, 32, 2087023733, 5) in
  (_k0 + _k1 + _k2 + _k3 + _k8) & 0;

/// Writes the route description line for 'mcp' into dst.
effect(mmap) fn gax_ga_w_r_mcp(dst:int) -> int =
  let _k5 = ga_sb_pack8(dst, 0, 534461508988, 6) in
  (_k5) & 0;

/// Writes the allowed test-all CLI flags list into dst.
effect(mmap) fn gax_ga_w_test_all_flags(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 3277613841561496956) in let _k1 = ga_put_u64_le(dst, 8, 3255394945252550189) in
  let _k2 = ga_put_u64_le(dst, 16, 8966233041390891620) in let _k3 = ga_put_u64_le(dst, 24, 3277621495432097069) in
  let _k4 = ga_put_u64_le(dst, 32, 7306093603887539501) in let _k5 = ga_put_u64_le(dst, 40, 7810489018473065852) in
  let _k6 = ga_put_u64_le(dst, 48, 8966219825775600495) in let _k7 = ga_put_u64_le(dst, 56, 7306014404975471917) in
  let _k8 = ga_put_u64_le(dst, 64, 7378353237900948836) in let _k9 = ga_put_u64_le(dst, 72, 7162257421466035558) in
  let _k10 = ga_put_u64_le(dst, 80, 7381507736559513443) in let _k11 = ga_put_u64_le(dst, 88, 7020660411048209788) in
  let _k12 = ga_put_u64_le(dst, 96, 7598827579867817261) in let _k13 = ga_put_u64_le(dst, 104, 7810775766617845359) in
  let _k14 = ga_put_u64_le(dst, 112, 3255394945252815974) in let _k15 = ga_put_u64_le(dst, 120, 8315180025350219123) in
  let _k18 = ga_sb_pack8(dst, 128, 31860, 3) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k18) & 0;

/// Checks whether argv matches the root selector flag.
effect(mmap) fn gax_ga_is_root(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 111 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 0) ? 1 : 0;

/// Checks whether arg equals --help.
effect(mmap) fn gax_ga_is_help_flag(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 104 && ga_ub(p, 3) == 101 && ga_ub(p, 4) == 108 && ga_ub(p, 5) == 112 && ga_ub(p, 6) == 0) ? 1 : 0;

/// Checks whether arg equals -h.
effect(mmap) fn gax_ga_is_h_flag(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 104 && ga_ub(p, 2) == 0) ? 1 : 0;

/// Checks whether arg equals help.
effect(mmap) fn gax_ga_is_help_word(p:int) -> int = (ga_ub(p, 0) == 104 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 108 && ga_ub(p, 3) == 112 && ga_ub(p, 4) == 0) ? 1 : 0;

/// Checks whether arg equals check.
effect(mmap) fn gax_ga_is_check(p:int) -> int = (ga_ub(p, 0) == 99 && ga_ub(p, 1) == 104 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 99 && ga_ub(p, 4) == 107 && ga_ub(p, 5) == 0) ? 1 : 0;

/// Checks whether arg equals --list-canon.
effect(mmap) fn gax_ga_is_list_canon(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 108 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 115 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 45 && ga_ub(p, 7) == 99 && ga_ub(p, 8) == 97 && ga_ub(p, 9) == 110 && ga_ub(p, 10) == 111 && ga_ub(p, 11) == 110 && ga_ub(p, 12) == 0) ? 1 : 0;

/// Checks whether arg equals --router-selftest.
effect(mmap) fn gax_ga_is_rtr_st(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 117 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 45 && ga_ub(p, 9) == 115 && ga_ub(p, 10) == 101 && ga_ub(p, 11) == 108 && ga_ub(p, 12) == 102 && ga_ub(p, 13) == 116 && ga_ub(p, 14) == 101 && ga_ub(p, 15) == 115 && ga_ub(p, 16) == 116 && ga_ub(p, 17) == 0) ? 1 : 0;

/// Checks whether arg equals route.
effect(mmap) fn gax_ga_is_route(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 117 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 0) ? 1 : 0;

/// Checks whether arg equals canon.
effect(mmap) fn gax_ga_is_canon(p:int) -> int = (ga_ub(p, 0) == 99 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 110 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 110 && ga_ub(p, 5) == 0) ? 1 : 0;

/// Checks whether arg equals verify.
effect(mmap) fn gax_ga_is_verify(p:int) -> int = (ga_ub(p, 0) == 118 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 102 && ga_ub(p, 5) == 121 && ga_ub(p, 6) == 0) ? 1 : 0;

/// Checks whether arg equals lint.
effect(mmap) fn gax_ga_is_lint(p:int) -> int = (ga_ub(p, 0) == 108 && ga_ub(p, 1) == 105 && ga_ub(p, 2) == 110 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 0) ? 1 : 0;

/// Checks whether arg equals audit-tree.
effect(mmap) fn gax_ga_is_audit_tree(p:int) -> int = (ga_ub(p, 0) == 97 && ga_ub(p, 1) == 117 && ga_ub(p, 2) == 100 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 116 && ga_ub(p, 5) == 45 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 101 && ga_ub(p, 9) == 101 && ga_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether arg equals audit-tmp.
effect(mmap) fn gax_ga_is_audit_tmp(p:int) -> int = (ga_ub(p, 0) == 97 && ga_ub(p, 1) == 117 && ga_ub(p, 2) == 100 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 116 && ga_ub(p, 5) == 45 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 109 && ga_ub(p, 8) == 112 && ga_ub(p, 9) == 0) ? 1 : 0;

/// Checks whether arg equals exec-det.
effect(mmap) fn gax_ga_is_exec_det(p:int) -> int = (ga_ub(p, 0) == 101 && ga_ub(p, 1) == 120 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 99 && ga_ub(p, 4) == 45 && ga_ub(p, 5) == 100 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 116 && ga_ub(p, 8) == 0) ? 1 : 0;

/// Checks whether arg equals target-route.
effect(mmap) fn gax_ga_is_target_route(p:int) -> int = (ga_ub(p, 0) == 116 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 103 && ga_ub(p, 4) == 101 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 45 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 111 && ga_ub(p, 9) == 117 && ga_ub(p, 10) == 116 && ga_ub(p, 11) == 101 && ga_ub(p, 12) == 0) ? 1 : 0;

/// Checks whether arg equals --selftest.
effect(mmap) fn ga_is_selftest(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 115 && ga_ub(p, 3) == 101 && ga_ub(p, 4) == 108 && ga_ub(p, 5) == 102 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 101 && ga_ub(p, 8) == 115 && ga_ub(p, 9) == 116 && ga_ub(p, 10) == 0) ? 1 : 0;

/// Checks whether arg equals matrix.
effect(mmap) fn gax_ga_is_matrix(p:int) -> int = (ga_ub(p, 0) == 109 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 116 && ga_ub(p, 3) == 114 && ga_ub(p, 4) == 105 && ga_ub(p, 5) == 120 && ga_ub(p, 6) == 0) ? 1 : 0;

/// Checks whether arg equals a known route keyword.
effect(mmap) fn gax_ga_is_route_word(p:int) -> int = (ga_ub(p, 0) == 114 && ga_ub(p, 1) == 111 && ga_ub(p, 2) == 117 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 101 && ga_ub(p, 5) == 0) ? 1 : 0;

/// Checks whether arg equals test.
effect(mmap) fn gax_ga_is_test(p:int) -> int = (ga_ub(p, 0) == 116 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 115 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 0) ? 1 : 0;

/// Checks whether arg equals --json.
effect(mmap) fn gax_ga_is_json(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 106 && ga_ub(p, 3) == 115 && ga_ub(p, 4) == 111 && ga_ub(p, 5) == 110 && ga_ub(p, 6) == 0) ? 1 : 0;

/// Checks whether arg equals --tap.
effect(mmap) fn gax_ga_is_tap(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 116 && ga_ub(p, 3) == 97 && ga_ub(p, 4) == 112 && ga_ub(p, 5) == 0) ? 1 : 0;

/// Checks whether arg starts with --jobs=.
effect(mmap) fn gax_ga_starts_jobs_eq(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 106 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 98 && ga_ub(p, 5) == 115 && ga_ub(p, 6) == 61) ? 1 : 0;

/// Checks whether arg starts with --exclude=.
effect(mmap) fn gax_ga_starts_excl_eq(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 120 && ga_ub(p, 4) == 99 && ga_ub(p, 5) == 108 && ga_ub(p, 6) == 117 && ga_ub(p, 7) == 100 && ga_ub(p, 8) == 101 && ga_ub(p, 9) == 61) ? 1 : 0;


/// Checks whether arg starts with '-'.
effect(mmap) fn gax_ga_is_dash(p:int) -> int = ga_ub(p, 0) == 45 ? 1 : 0;

/// Checks whether arg is a recognized test-all flag.
effect(mmap) fn gax_ga_is_test_all_flag(ctx:int, p:int) -> int =
  (gax_ga_starts_jobs_eq(p) == 1 || gax_ga_starts_excl_eq(p) == 1) ? 1 : (
    let _w = gax_ga_w_test_all_flags(ctx + 512) in
    gax_ga_in_list(ctx, p, ctx + 512 + (_w & 0))
  );

/// Validates one positional argument does not start with '-'.
effect(mmap) fn gax_ga_check_no_dash_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = ga_get_u64_le(ctx, 0) in let p = cli_argv_ptr(base + i) in
    gax_ga_is_dash(p) == 1 ? (i + 1) : 0
  );

/// Prints the resolved CLI route description line.
effect(mmap) fn gax_ga_emit_route(mem:int, sub:int) -> int =
  let sn = ga_strlen(mem + 64, sub) in let _wb = gax_ga_w_r_build(mem + 4096) in
  let _wr = gax_ga_w_r_run(mem + 4224) in let _wt = gax_ga_w_r_test(mem + 4352) in
  let _wc = gax_ga_w_r_check(mem + 4480) in let _wl = gax_ga_w_r_land(mem + 5120) in
  let _wq = gax_ga_w_r_query(mem + 5248) in let _wd = gax_ga_w_r_doctor(mem + 5376) in
  let _wm = gax_ga_w_r_mcp(mem + 5504) in let d = (_wb + _wr + _wt + _wc + _wl + _wq + _wd + _wm) & 0 in
  let r =
    gax_ga_in_list(mem + 6000, sub, mem + 4096 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> build\n", 10) in 0 + (_x & 0)) :
    gax_ga_in_list(mem + 6000, sub, mem + 4224 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> run\n", 8) in 0 + (_x & 0)) :
    gax_ga_in_list(mem + 6000, sub, mem + 4352 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> test\n", 9) in 0 + (_x & 0)) :
    gax_ga_in_list(mem + 6000, sub, mem + 4480 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> check\n", 10) in 0 + (_x & 0)) :
    gax_ga_in_list(mem + 6000, sub, mem + 5120 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> land\n", 9) in 0 + (_x & 0)) :
    gax_ga_in_list(mem + 6000, sub, mem + 5248 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> query\n", 10) in 0 + (_x & 0)) :
    gax_ga_in_list(mem + 6000, sub, mem + 5376 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> doctor\n", 11) in 0 + (_x & 0)) :
    gax_ga_in_list(mem + 6000, sub, mem + 5504 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> mcp\n", 8) in 0 + (_x & 0)) :
    (let _x = sys_write(2, "ERR: unknown subcommand '", 25) + sys_write(2, sub, sn) + sys_write(2, "'\n", 2) in 2 + (_x & 0)) in
  r;

/// Executes the auxiliary check subcommand.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_do_check(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _ws = gax_ga_w_scripts_gs(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
    let _wc = gax_ga_w_canon(mem + 3200) + gax_ga_w_check(mem + 3216) in let av = mem + 2048 in
    let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200) + ga_put_u64_le(av, 16, mem + 3216) + ga_put_u64_le(av, 24, 0) in
    gax_ga_exec_vec(mem, mem + 1024 + ((_j + _wc + _a) & 0), av)
  ) : (
    let sub = cli_argv_ptr(base) in
    (gax_ga_is_help_flag(sub) == 1 || gax_ga_is_h_flag(sub) == 1 || gax_ga_is_help_word(sub) == 1) ? (
      let _w = sys_write(1, "Usage: scripts/gs check [--list-canon|--router-selftest|--route <subcmd>|canon ...|verify ...|lint ...]\n", 104) in
      sys_exit(0 + (_w & 0))
    ) :
    gax_ga_is_list_canon(sub) == 1 ? (
      let _w = sys_write(1, "build\nrun\ntest\ncheck\nland\nquery\ndoctor\nmcp\n", 43) in
      sys_exit(0 + (_w & 0))
    ) :
    gax_ga_is_rtr_st(sub) == 1 ? (
      let _wr = gax_ga_w_rtr_bin(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wr & 0)) in
      gax_ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_cli_router_selftest.elf missing\n", 40) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, 0) in
        gax_ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
      )
    ) :
    gax_ga_is_route(sub) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "ERR: check --route requires <subcmd>\n", 37) in
        sys_exit(2 + (_w & 0))
      ) : (
        sys_exit(gax_ga_emit_route(mem, cli_argv_ptr(base + 1)))
      )
    ) :
    (gax_ga_is_canon(sub) == 1 || gax_ga_is_verify(sub) == 1 || gax_ga_is_lint(sub) == 1) ? (
      let _ws = gax_ga_w_scripts_gs(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      let av = mem + 2048 in let n = argc - base in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) in let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(gax_ga_copy_argv_step, n, 0 + ((_j + _a0 + _c) & 0), mem + 8000) in let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
      gax_ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    ) :
    gax_ga_is_dash(sub) == 1 ? (
      let sn = ga_strlen(mem + 64, sub) in
      let _w = sys_write(2, "ERR: unknown check option '", 27) + sys_write(2, sub, sn) + sys_write(2, "'\n", 2) in
      sys_exit(2 + (_w & 0))
    ) : (
      let _ws = gax_ga_w_scripts_gs(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      let _wv = gax_ga_w_verify(mem + 3200) in let av = mem + 2048 in
      let n = argc - base in let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(gax_ga_copy_argv_step, n, 0 + ((_j + _wv + _a0 + _c) & 0), mem + 8000) in
      let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
      gax_ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

/// Executes the auxiliary lint subcommand.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn gax_ga_do_lint(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let n = argc - base in let _cb = ga_put_u64_le(mem + 8000, 0, base) in
  let bad = n > 0 ? iterate(gax_ga_check_no_dash_step, n, 0 + (_cb & 0), mem + 8000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in let cn = ga_strlen(mem + 64, cmd) in
    let bn = ga_strlen(mem + 64, bp) in
    let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, cn) + sys_write(2, " option '", 9) + sys_write(2, bp, bn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    (gax_ga_is_audit_tree(cmd) == 1 && n == 1) ? (
      let _wu = gax_ga_w_unified_bin(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wu & 0)) in
      gax_ga_exists(mem + 1024 + (_j & 0)) == 1 && gax_ga_exists(cli_argv_ptr(base)) == 1 ? (
        let av = mem + 2048 in
        let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) + ga_put_u64_le(av, 16, cli_argv_ptr(base)) + ga_put_u64_le(av, 24, 0) in
        gax_ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
      ) : (
        let _wc = gax_ga_w_canon_bin(mem + 3000) in let _j2 = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
        gax_ga_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
          let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
          sys_exit(127 + (_w & 0))
        ) : (
          let av = mem + 2048 in let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) in
          let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
          let _ac = iterate(gax_ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
          gax_ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
        )
      )
    ) : (
      let _wc = gax_ga_w_canon_bin(mem + 3000) in let _j2 = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
      gax_ga_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) in
        let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
        let _ac = iterate(gax_ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
        gax_ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
      )
    )
  );

/// Executes the auxiliary canon subcommand.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn gax_ga_do_canon(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  (n > 0 && ga_is_selftest(cli_argv_ptr(base)) == 0 && gax_ga_is_dash(cli_argv_ptr(base)) == 1) ? (
    let p = cli_argv_ptr(base) in let pn = ga_strlen(mem + 64, p) in
    let _w = sys_write(2, "ERR: unknown canon option '", 27) + sys_write(2, p, pn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _wc = gax_ga_w_canon_bin(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
    gax_ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
      let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
      sys_exit(127 + (_w & 0))
    ) : (
      let av = mem + 2048 in let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = n > 0 ? iterate(gax_ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
      let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
      gax_ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

/// Executes the target-route subcommand resolving compile targets.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn gax_ga_do_target_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let ok = n == 0 ? 1 : (
    let p = cli_argv_ptr(base) in
    (ga_is_selftest(p) == 1 || gax_ga_is_matrix(p) == 1 || gax_ga_is_route_word(p) == 1 || gax_ga_is_dash(p) == 0) ? 1 : 0
  ) in
  ok == 0 ? (
    let p = cli_argv_ptr(base) in let pn = ga_strlen(mem + 64, p) in
    let _w = sys_write(2, "ERR: unknown target-route option '", 34) + sys_write(2, p, pn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _wu = gax_ga_w_unified_bin(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wu & 0)) in
    gax_ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
      let _w = sys_write(2, "TARGET_ROUTE=FAIL reason=MISSING_BIN\n", 37) in
      sys_exit(127 + (_w & 0))
    ) : (
      let _wt = gax_ga_w_target_route(mem + 3200) in let av = mem + 2048 in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200 + (_wt & 0)) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = n > 0 ? iterate(gax_ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
      let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
      gax_ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

/// Validates one CLI option passed to the test subcommand.
effect(mmap) fn gax_ga_check_test_opts_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = ga_get_u64_le(ctx, 0) in let p = cli_argv_ptr(base + i) in
    gax_ga_is_dash(p) == 0 ? 0 : (
      (gax_ga_is_json(p) == 1 || gax_ga_is_tap(p) == 1 || gax_ga_is_help_flag(p) == 1 || gax_ga_is_h_flag(p) == 1 || gax_ga_is_test_all_flag(ctx + 64, p) == 1) ? 0 : (i + 1)
    )
  );

/// Executes the auxiliary test subcommand dispatching to test-all.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn gax_ga_do_test(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in let _cb = ga_put_u64_le(mem + 7000, 0, base) in
  let bad = n > 0 ? iterate(gax_ga_check_test_opts_step, n, 0 + (_cb & 0), mem + 7000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in let bn = ga_strlen(mem + 64, bp) in
    let _w = sys_write(2, "ERR: unknown test option '", 26) + sys_write(2, bp, bn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    (n > 0 && gax_ga_is_test_all_flag(mem + 7064, cli_argv_ptr(base)) == 1) ? (
      let _wt = gax_ga_w_test_all_bin(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wt & 0)) in
      gax_ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_test_all.elf missing\n", 29) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
        let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
        let _ac = iterate(gax_ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
        gax_ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
      )
    ) : (
      let _ws = gax_ga_w_self_test_bin(mem + 3000) in let _j = gax_ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      gax_ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_self_test.elf missing\n", 30) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        n == 0 ? (
          let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, root_ptr) + ga_put_u64_le(av, 16, 0) in
          gax_ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
        ) : (
          let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
          let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
          let _ac = iterate(gax_ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
          gax_ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
        )
      )
    )
  );


// --- Phase 5E: pure-GS infer-abi / is-cli / uses-kit ---

/// Returns 1 if ASCII byte c is whitespace.
effect(mmap) fn gax_ga_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Returns 1 if ASCII byte c is an identifier character.
effect(mmap) fn ga_is_idch(c:int) -> int = ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57) || c==95) ? 1 : 0;

/// Emits one reversed decimal digit during integer formatting.
effect(mmap) fn gax_ga_write_dec_step(acc:int, _i:int, ctx:int) -> int =
  let v = acc >> 16 in let n = acc & 255 in
  v == 0 ? acc : (
    let _w = ga_sb(ctx, n, 48 + (v % 10)) in
    ((v / 10) << 16) | ((n + 1) + (_w & 0))
  );

/// Reverses formatted decimal digits into the output buffer.
effect(mmap) fn gax_ga_rev_copy_step(acc:int, i:int, ctx:int) -> int =
  let n = ga_get_u64_le(ctx, 32) in let dst = ga_get_u64_le(ctx, 40) in
  let _w = ga_sb(dst, acc + i, ga_ub(ctx, n - 1 - i)) in
  acc + (_w & 0);

/// Appends a non-negative integer as decimal ASCII.
effect(mmap) fn gax_ga_append_dec(ctx:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? (let _w = ga_sb(dst, pos, 48) in pos + 1 + (_w & 0)) : (
    let r = iterate(gax_ga_write_dec_step, 20, val << 16, ctx) in let n = r & 255 in
    let _s = ga_put_u64_le(ctx, 32, n) + ga_put_u64_le(ctx, 40, dst + pos) in
    let _c = iterate(gax_ga_rev_copy_step, n, 0 + (_s & 0), ctx) in
    pos + n + (_c & 0)
  );

/// Reads a file into buffer using O_RDONLY|O_NOFOLLOW.
effect(mmap, fs_rw, read, close) fn gax_ga_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat((0 - 100), path, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, buf, cap - 1) in let _c = sys_close(fd) in
    n < 0 ? (0 - 1 + (_c & 0)) : (let _z = ga_sb(buf, n, 0) in n + ((_c + _z) & 0))
  );

/// Writes ABI inference keyword literal into dst.
effect(mmap) fn gax_ga_w_abi_kw(dst:int, k:int) -> int =
  k == 0 ? (let _a=ga_sb(dst,0,101)+ga_sb(dst,1,102)+ga_sb(dst,2,102)+ga_sb(dst,3,101)+ga_sb(dst,4,99)+ga_sb(dst,5,116)+ga_sb(dst,6,40)+ga_sb(dst,7,0) in _a&0) :
  k == 1 ? (let _a=ga_sb(dst,0,115)+ga_sb(dst,1,121)+ga_sb(dst,2,115)+ga_sb(dst,3,95)+ga_sb(dst,4,119)+ga_sb(dst,5,114)+ga_sb(dst,6,105)+ga_sb(dst,7,116)+ga_sb(dst,8,101)+ga_sb(dst,9,0) in _a&0) :
  k == 2 ? (let _a=ga_sb(dst,0,115)+ga_sb(dst,1,121)+ga_sb(dst,2,115)+ga_sb(dst,3,95)+ga_sb(dst,4,101)+ga_sb(dst,5,120)+ga_sb(dst,6,105)+ga_sb(dst,7,116)+ga_sb(dst,8,0) in _a&0) :
  k == 3 ? (let _a=ga_sb(dst,0,99)+ga_sb(dst,1,108)+ga_sb(dst,2,105)+ga_sb(dst,3,95)+ga_sb(dst,4,97)+ga_sb(dst,5,114)+ga_sb(dst,6,103)+ga_sb(dst,7,99)+ga_sb(dst,8,0) in _a&0) :
  (let _a=ga_sb(dst,0,109)+ga_sb(dst,1,97)+ga_sb(dst,2,105)+ga_sb(dst,3,110)+ga_sb(dst,4,40)+ga_sb(dst,5,97)+ga_sb(dst,6,114)+ga_sb(dst,7,103)+ga_sb(dst,8,99)+ga_sb(dst,9,0) in _a&0);

/// Checks whether a source buffer contains a CLI main pattern.
effect(mmap) fn gax_ga_is_cli_buf(ctx:int, buf:int) -> int =
  let _0 = gax_ga_w_abi_kw(ctx+700, 0) in
  ga_contains(ctx, buf, ctx+700+(_0&0)) == 1 ? 1 : (
    let _1 = gax_ga_w_abi_kw(ctx+700, 1) in
    ga_contains(ctx, buf, ctx+700+(_1&0)) == 1 ? 1 : (
      let _2 = gax_ga_w_abi_kw(ctx+700, 2) in
      ga_contains(ctx, buf, ctx+700+(_2&0)) == 1 ? 1 : (
        let _3 = gax_ga_w_abi_kw(ctx+700, 3) in
        ga_contains(ctx, buf, ctx+700+(_3&0)) == 1 ? 1 : (
          let _4 = gax_ga_w_abi_kw(ctx+700, 4) in
          ga_contains(ctx, buf, ctx+700+(_4&0)) == 1 ? 1 : 0
        )
      )
    )
  );

/// Scans one byte searching for target delimiter character.
effect(mmap) fn gax_ga_abi_find_ch_step(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = ga_get_u64_le(ctx, 0) in let s = ga_get_u64_le(ctx, 8) in
    let ch = ga_get_u64_le(ctx, 16) in
    ga_ub(buf, s + i) == ch ? (s + i) : acc
  );

/// Finds the first occurrence of byte c in buffer slice.
effect(mmap) fn gax_ga_abi_find_ch(ctx:int, buf:int, s:int, e:int, ch:int) -> int =
  s >= e ? (0 - 1) : (
    let _p = ga_put_u64_le(ctx + 256, 0, buf) + ga_put_u64_le(ctx + 256, 8, s) + ga_put_u64_le(ctx + 256, 16, ch) in
    iterate(gax_ga_abi_find_ch_step, e - s, (0 - 1) + (_p & 0), ctx + 256)
  );

/// Skips one whitespace byte during ABI signature parsing.
effect(mmap) fn gax_ga_abi_skip_ws_step(acc:int, _i:int, ctx:int) -> int =
  let buf = ga_get_u64_le(ctx, 0) in let e = ga_get_u64_le(ctx, 8) in
  acc >= e ? acc : (gax_ga_is_ws(ga_ub(buf, acc)) == 1 ? (acc + 1) : acc);

// Count params inside (ps..pe): sets ctx[24]=regions, ctx[32]=scalars, returns 1=ok 0=bad
/// Parses one parameter type/name pair in ABI inference.
effect(mmap) fn gax_ga_abi_param_step(acc:int, _i:int, ctx:int) -> int =
  acc < 0 ? acc : (
    let buf = ga_get_u64_le(ctx, 0) in let pe = ga_get_u64_le(ctx, 8) in
    let p = ga_put_u64_le(ctx+128, 0, buf) + ga_put_u64_le(ctx+128, 8, pe) in
    let cur = iterate(gax_ga_abi_skip_ws_step, 32, acc + (p & 0), ctx+128) in
    cur >= pe ? cur : (
      let comma = gax_ga_abi_find_ch(ctx+128, buf, cur, pe, 44) in let tend = comma >= 0 ? comma : pe in
      let colon = gax_ga_abi_find_ch(ctx+128, buf, cur, tend, 58) in
      colon < 0 ? (0 - 1) : (
        let t0 = iterate(gax_ga_abi_skip_ws_step, 16, colon + 1, ctx+128) in
        (t0 + 2 < tend && ga_ub(buf,t0)==105 && ga_ub(buf,t0+1)==110 && ga_ub(buf,t0+2)==116) ? (
          let is_ints = (t0 + 3 < tend && ga_ub(buf,t0+3)==115) ? 1 : 0 in
          let _u = is_ints == 1 ? ga_put_u64_le(ctx, 24, ga_get_u64_le(ctx, 24) + 1) : ga_put_u64_le(ctx, 32, ga_get_u64_le(ctx, 32) + 1) in
          (comma >= 0 ? (comma + 1) : pe) + (_u & 0)
        ) : (0 - 1)
      )
    )
  );

// Scan line [s..e) into state at st (0=solve_n, 8=solve_r, 16=solve_sc, 24=solve_rr, 32=main_n, 40=main_r, 48=main_sc, 56=main_rr, 64=err)
/// Inspects one function signature line for ABI inference.
effect(mmap) fn gax_ga_abi_line(ctx:int, st:int, buf:int, s:int, e:int) -> int =
  (e - s < 14 || ga_ub(buf,s)!=102 || ga_ub(buf,s+1)!=110 || gax_ga_is_ws(ga_ub(buf,s+2))==0) ? 0 : (
    let _p = ga_put_u64_le(ctx+128, 0, buf) + ga_put_u64_le(ctx+128, 8, e) in
    let nm = iterate(gax_ga_abi_skip_ws_step, 16, s + 2 + (_p & 0), ctx+128) in
    let is_s = (nm+4 < e && ga_ub(buf,nm)==115 && ga_ub(buf,nm+1)==111 && ga_ub(buf,nm+2)==108 && ga_ub(buf,nm+3)==118 && ga_ub(buf,nm+4)==101 && (ga_ub(buf,nm+5)==40 || gax_ga_is_ws(ga_ub(buf,nm+5))==1)) ? 1 : 0 in
    let is_m = (nm+3 < e && ga_ub(buf,nm)==109 && ga_ub(buf,nm+1)==97 && ga_ub(buf,nm+2)==105 && ga_ub(buf,nm+3)==110 && (ga_ub(buf,nm+4)==40 || ga_ub(buf,nm+4)==95 || gax_ga_is_ws(ga_ub(buf,nm+4))==1)) ? 1 : 0 in
    (is_s == 0 && is_m == 0) ? 0 : (
      let lp = gax_ga_abi_find_ch(ctx+128, buf, nm, e, 40) in
      let rp = lp >= 0 ? gax_ga_abi_find_ch(ctx+128, buf, lp + 1, e, 41) : (0 - 1) in
      let ar = rp >= 0 ? gax_ga_abi_find_ch(ctx+128, buf, rp + 1, e, 62) : (0 - 1) in
      (lp < 0 || rp < 0 || ar < 0 || ar == 0 || ga_ub(buf, ar - 1) != 45) ? 0 : (
        let rt = iterate(gax_ga_abi_skip_ws_step, 16, ar + 1, ctx+128) in
        let is_int = (rt+2 < e && ga_ub(buf,rt)==105 && ga_ub(buf,rt+1)==110 && ga_ub(buf,rt+2)==116) ? 1 : 0 in
        let is_ints = (is_int == 1 && rt+3 < e && ga_ub(buf,rt+3)==115) ? 1 : 0 in
        is_int == 0 ? ga_put_u64_le(st, 64, 1) : (
          let _z = ga_put_u64_le(ctx, 0, buf) + ga_put_u64_le(ctx, 8, rp) + ga_put_u64_le(ctx, 24, 0) + ga_put_u64_le(ctx, 32, 0) in
          let pr = iterate(gax_ga_abi_param_step, 16, lp + 1 + (_z & 0), ctx) in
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

/// Advances ABI inference scan by one line.
effect(mmap) fn gax_ga_abi_scan_step(pos:int, _i:int, info:int) -> int =
  let n = ga_get_u64_le(info, 0) in
  pos >= n ? pos : (
    let buf = ga_get_u64_le(info, 8) in let ctx = ga_get_u64_le(info, 16) in
    let st = ga_get_u64_le(info, 24) in let nl = gax_ga_abi_find_ch(ctx+128, buf, pos, n, 10) in
    let le = nl >= 0 ? nl : n in let _l = gax_ga_abi_line(ctx, st, buf, pos, le) in
    (nl >= 0 ? (nl + 1) : n) + (_l & 0)
  );

/// Checks whether arg equals infer-abi.
effect(mmap) fn gax_ga_is_infer_abi(p:int) -> int =
  (ga_ub(p,0)==105 && ga_ub(p,1)==110 && ga_ub(p,2)==102 && ga_ub(p,3)==101 && ga_ub(p,4)==114 &&
   ga_ub(p,5)==45 && ga_ub(p,6)==97 && ga_ub(p,7)==98 && ga_ub(p,8)==105 && ga_ub(p,9)==0) ? 1 : 0;

/// Checks whether arg equals cli.
effect(mmap) fn ga_is_cli_cmd(p:int) -> int = (ga_ub(p,0)==105 && ga_ub(p,1)==115 && ga_ub(p,2)==45 && ga_ub(p,3)==99 && ga_ub(p,4)==108 && ga_ub(p,5)==105 && ga_ub(p,6)==0) ? 1 : 0;

/// Executes the infer-abi subcommand emitting inferred ABI flags.
effect(mmap, fs_rw, read, write, close, exit_group) fn gax_ga_do_infer_abi(mem:int, argc:int, base:int) -> int =
  argc <= base ? (
    let _w = sys_write(2, "GS_ABI_FAIL: missing source file\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src = cli_argv_ptr(base) in let buf = sys_mmap_rw(262144) in
    let n = gax_ga_read_file(src, buf, 262144) in
    n < 0 ? (
      let sn = ga_strlen(mem + 64, src) in
      let _w = sys_write(2, "GS_ABI_FAIL: source file not found: ", 36) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
      sys_exit(2 + (_w & 0))
    ) : (
      gax_ga_is_cli_buf(mem + 9000, buf) == 1 ? (
        let sn = ga_strlen(mem + 64, src) in
        let _w = sys_write(2, "GS_ABI_FAIL: ambiguous/CLI entry in ", 36) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
        sys_exit(2 + (_w & 0))
      ) : (
        let st = mem + 12000 in let info = mem + 12128 in
        let _z = ga_put_u64_le(st,0,0)+ga_put_u64_le(st,8,0)+ga_put_u64_le(st,16,0)+ga_put_u64_le(st,24,0)+
                 ga_put_u64_le(st,32,0)+ga_put_u64_le(st,40,0)+ga_put_u64_le(st,48,0)+ga_put_u64_le(st,56,0)+ga_put_u64_le(st,64,0) in
        let _in = ga_put_u64_le(info,0,n)+ga_put_u64_le(info,8,buf)+ga_put_u64_le(info,16,mem+9000)+ga_put_u64_le(info,24,st) in
        let _sc = iterate(gax_ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in let sn_cnt = ga_get_u64_le(st, 0) in
        let mn_cnt = ga_get_u64_le(st, 32) in let err = ga_get_u64_le(st, 64) in
        (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (
          let sn = ga_strlen(mem + 64, src) in
          let _w = sys_write(2, "GS_ABI_FAIL: cannot infer ABI for ", 34) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
          sys_exit(2 + (_w + _sc & 0))
        ) : (
          let off = sn_cnt == 1 ? 0 : 32 in let r = ga_get_u64_le(st, off + 8) in
          let sc = ga_get_u64_le(st, off + 16) in let rr = ga_get_u64_le(st, off + 24) in
          let out = mem + 12256 in let _w1 = sys_write(1, "--regions ", 10) in
          let n1 = gax_ga_append_dec(mem + 12300, out, 0, r) in let _w2 = sys_write(1, out, n1) + sys_write(1, " --scalars ", 11) in
          let n2 = gax_ga_append_dec(mem + 12300, out, 0, sc) in let _w3 = sys_write(1, out, n2) in
          let _w4 = rr == 1 ? sys_write(1, " --region-result\n", 17) : sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w1 + _w2 + _w3 + _w4 + _sc) & 0))
        )
      )
    )
  );


/// Checks whether arg equals dx-run.
effect(mmap) fn gax_ga_is_dx_run(p:int) -> int = (ga_ub(p,0)==100 && ga_ub(p,1)==120 && ga_ub(p,2)==45 && ga_ub(p,3)==114 && ga_ub(p,4)==117 && ga_ub(p,5)==110 && ga_ub(p,6)==0) ? 1 : 0;

/// Checks whether arg equals dx-test.
effect(mmap) fn gax_ga_is_dx_test(p:int) -> int = (ga_ub(p,0)==100 && ga_ub(p,1)==120 && ga_ub(p,2)==45 && ga_ub(p,3)==116 && ga_ub(p,4)==101 && ga_ub(p,5)==115 && ga_ub(p,6)==116 && ga_ub(p,7)==0) ? 1 : 0;

/// Copies one byte of a NUL-terminated string.
effect(mmap) fn ga_copy_cstr_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 32) & 1 in
  done == 1 ? acc : (
    let src = ga_get_u64_le(ctx, 0) in let dst = ga_get_u64_le(ctx, 8) in
    let pos = acc & 65535 in let b = ga_ub(src, i) in
    b == 0 ? (pos | (1 << 32)) : (let _w = ga_sb(dst, pos, b) in (pos + 1) + (_w & 0))
  );

/// Appends a NUL-terminated string onto dst buffer.
effect(mmap) fn gax_ga_cat_cstr(ctx:int, dst:int, pos:int, src:int) -> int =
  let _s = ga_put_u64_le(ctx, 0, src) + ga_put_u64_le(ctx, 8, dst) in let r = iterate(ga_copy_cstr_step, 1024, pos + (_s & 0), ctx) in
  let np = r & 65535 in let _z = ga_sb(dst, np, 0) in
  np + (_z & 0);

/// Mixes one byte into an FNV-1a 64-bit hash accumulator.
effect(mmap) fn gax_ga_fnv_step(acc:int, i:int, buf:int) -> int = (acc ^ ga_ub(buf, i)) * 1099511628211;

/// Converts a 4-bit nibble (0..15) into lowercase hex ASCII.
effect(mmap) fn ga_hex_nibble(v:int) -> int =
  let d = v & 15 in
  d < 10 ? (48 + d) : (87 + d);

/// Formats a 64-bit integer as 16 lowercase hex chars.
effect(mmap) fn gax_ga_put_hex64(dst:int, pos:int, val:int) -> int =
  let _w = ga_sb(dst, pos + 0, ga_hex_nibble(val >> 60)) + ga_sb(dst, pos + 1, ga_hex_nibble(val >> 56)) +
           ga_sb(dst, pos + 2, ga_hex_nibble(val >> 52)) + ga_sb(dst, pos + 3, ga_hex_nibble(val >> 48)) +
           ga_sb(dst, pos + 4, ga_hex_nibble(val >> 44)) + ga_sb(dst, pos + 5, ga_hex_nibble(val >> 40)) +
           ga_sb(dst, pos + 6, ga_hex_nibble(val >> 36)) + ga_sb(dst, pos + 7, ga_hex_nibble(val >> 32)) +
           ga_sb(dst, pos + 8, ga_hex_nibble(val >> 28)) + ga_sb(dst, pos + 9, ga_hex_nibble(val >> 24)) +
           ga_sb(dst, pos + 10, ga_hex_nibble(val >> 20)) + ga_sb(dst, pos + 11, ga_hex_nibble(val >> 16)) +
           ga_sb(dst, pos + 12, ga_hex_nibble(val >> 12)) + ga_sb(dst, pos + 13, ga_hex_nibble(val >> 8)) +
           ga_sb(dst, pos + 14, ga_hex_nibble(val >> 4)) + ga_sb(dst, pos + 15, ga_hex_nibble(val)) in
  pos + 16 + (_w & 0);


/// Zero-fills an 8-byte aligned terminator region in dst.
effect(mmap, fs_rw, read, write, close) fn gax_ga_ensure_zero8(zpath:int, buf:int) -> int =
  gax_ga_exists(zpath) == 1 ? 0 : (
    let _z = ga_put_u64_le(buf, 0, 0) in let fd = sys_openat((0 - 100), zpath, 131649, 420) in
    fd < 0 ? (0 - 1) : (
      let _w = sys_write(fd, buf + (_z & 0), 8) in let _c = sys_close(fd + (_w & 0)) in
      0 + (_c & 0)
    )
  );

/// Infers default --regions/--scalars values for a source file.
effect(mmap) fn gax_ga_abi_infer_vals(ctx:int, st:int, info:int, buf:int, n:int) -> int =
  gax_ga_is_cli_buf(ctx, buf) == 1 ? (0 - 1) : (
    let _z = ga_put_u64_le(st,0,0)+ga_put_u64_le(st,8,0)+ga_put_u64_le(st,16,0)+ga_put_u64_le(st,24,0)+
             ga_put_u64_le(st,32,0)+ga_put_u64_le(st,40,0)+ga_put_u64_le(st,48,0)+ga_put_u64_le(st,56,0)+ga_put_u64_le(st,64,0) in
    let _in = ga_put_u64_le(info,0,n)+ga_put_u64_le(info,8,buf)+ga_put_u64_le(info,16,ctx)+ga_put_u64_le(info,24,st) in
    let _sc = iterate(gax_ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in let sn_cnt = ga_get_u64_le(st, 0) in
    let mn_cnt = ga_get_u64_le(st, 32) in let err = ga_get_u64_le(st, 64) in
    (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (0 - 2 + (_sc & 0)) : (
      let off = sn_cnt == 1 ? 0 : 32 in let r = ga_get_u64_le(st, off + 8) in
      let sc = ga_get_u64_le(st, off + 16) in let rr = ga_get_u64_le(st, off + 24) in
      (r & 255) | ((sc & 255) << 8) | ((rr & 1) << 16) + (_sc & 0)
    )
  );

/// Writes a dx-run path literal into dst.
effect(mmap) fn gax_ga_w_dx_p(dst:int, k:int) -> int =
  k == 0 ? (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,46)+ga_sb(dst,2,103)+ga_sb(dst,3,115)+ga_sb(dst,4,45)+ga_sb(dst,5,99)+ga_sb(dst,6,97)+ga_sb(dst,7,99)+ga_sb(dst,8,104)+ga_sb(dst,9,101)+ga_sb(dst,10,0) in _a&0) :
  k == 1 ? (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,98)+ga_sb(dst,2,105)+ga_sb(dst,3,110)+ga_sb(dst,4,0) in _a&0) :
  k == 2 ? (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,98)+ga_sb(dst,2,111)+ga_sb(dst,3,111)+ga_sb(dst,4,116)+ga_sb(dst,5,115)+ga_sb(dst,6,116)+ga_sb(dst,7,114)+ga_sb(dst,8,97)+ga_sb(dst,9,112)+ga_sb(dst,10,47)+ga_sb(dst,11,103)+ga_sb(dst,12,115)+ga_sb(dst,13,45)+ga_sb(dst,14,115)+ga_sb(dst,15,101)+ga_sb(dst,16,101)+ga_sb(dst,17,100)+ga_sb(dst,18,46)+ga_sb(dst,19,120)+ga_sb(dst,20,56)+ga_sb(dst,21,54)+ga_sb(dst,22,95)+ga_sb(dst,23,54)+ga_sb(dst,24,52)+ga_sb(dst,25,46)+ga_sb(dst,26,101)+ga_sb(dst,27,108)+ga_sb(dst,28,102)+ga_sb(dst,29,0) in _a&0) :
  k == 3 ? (let _a=ga_sb(dst,0,46)+ga_sb(dst,1,99)+ga_sb(dst,2,108)+ga_sb(dst,3,105)+ga_sb(dst,4,46)+ga_sb(dst,5,101)+ga_sb(dst,6,108)+ga_sb(dst,7,102)+ga_sb(dst,8,0) in _a&0) :
  k == 4 ? (let _a=ga_sb(dst,0,46)+ga_sb(dst,1,101)+ga_sb(dst,2,108)+ga_sb(dst,3,102)+ga_sb(dst,4,0) in _a&0) :
  k == 5 ? (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,46)+ga_sb(dst,2,103)+ga_sb(dst,3,115)+ga_sb(dst,4,45)+ga_sb(dst,5,99)+ga_sb(dst,6,97)+ga_sb(dst,7,99)+ga_sb(dst,8,104)+ga_sb(dst,9,101)+ga_sb(dst,10,47)+ga_sb(dst,11,122)+ga_sb(dst,12,101)+ga_sb(dst,13,114)+ga_sb(dst,14,111)+ga_sb(dst,15,56)+ga_sb(dst,16,0) in _a&0) :
  (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,100)+ga_sb(dst,2,101)+ga_sb(dst,3,118)+ga_sb(dst,4,47)+ga_sb(dst,5,110)+ga_sb(dst,6,117)+ga_sb(dst,7,108)+ga_sb(dst,8,108)+ga_sb(dst,9,0) in _a&0);

/// Writes a dx-run flag literal into dst.
effect(mmap) fn gax_ga_w_dx_f(dst:int, k:int) -> int =
  k == 0 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,100)+ga_sb(dst,3,101)+ga_sb(dst,4,116)+ga_sb(dst,5,45)+ga_sb(dst,6,99)+ga_sb(dst,7,111)+ga_sb(dst,8,109)+ga_sb(dst,9,112)+ga_sb(dst,10,105)+ga_sb(dst,11,108)+ga_sb(dst,12,101)+ga_sb(dst,13,0) in _a&0) :
  k == 1 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,99)+ga_sb(dst,3,108)+ga_sb(dst,4,105)+ga_sb(dst,5,0) in _a&0) :
  k == 2 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,114)+ga_sb(dst,3,101)+ga_sb(dst,4,103)+ga_sb(dst,5,105)+ga_sb(dst,6,111)+ga_sb(dst,7,110)+ga_sb(dst,8,115)+ga_sb(dst,9,0) in _a&0) :
  k == 3 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,115)+ga_sb(dst,3,99)+ga_sb(dst,4,97)+ga_sb(dst,5,108)+ga_sb(dst,6,97)+ga_sb(dst,7,114)+ga_sb(dst,8,115)+ga_sb(dst,9,0) in _a&0) :
  k == 4 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,114)+ga_sb(dst,3,101)+ga_sb(dst,4,103)+ga_sb(dst,5,105)+ga_sb(dst,6,111)+ga_sb(dst,7,110)+ga_sb(dst,8,45)+ga_sb(dst,9,114)+ga_sb(dst,10,101)+ga_sb(dst,11,115)+ga_sb(dst,12,117)+ga_sb(dst,13,108)+ga_sb(dst,14,116)+ga_sb(dst,15,0) in _a&0) :
  k == 5 ? (let _a=ga_sb(dst,0,48)+ga_sb(dst,1,0) in _a&0) :
  k == 6 ? (let _a=ga_sb(dst,0,75)+ga_sb(dst,1,73)+ga_sb(dst,2,84)+ga_sb(dst,3,95)+ga_sb(dst,4,70)+ga_sb(dst,5,65)+ga_sb(dst,6,73)+ga_sb(dst,7,76)+ga_sb(dst,8,0) in _a&0) :
  (let _a=ga_sb(dst,0,70)+ga_sb(dst,1,65)+ga_sb(dst,2,73)+ga_sb(dst,3,76)+ga_sb(dst,4,58)+ga_sb(dst,5,0) in _a&0);


/// Builds a .gs target for dx-run/dx-test via CAS/seed.
effect(mmap, fs_rw, read, write, close, execve, proc, exit_group) fn gax_ga_dx_build(mem:int, root_ptr:int, src_ptr:int, bin_out:int, src_buf:int) -> int =
  let n = gax_ga_read_file(src_ptr, src_buf, 262144) in
  n < 0 ? (0 - 1) : (
    let cdir = mem + 13000 in let stmp = mem + 12400 in
    let _m0 = gax_ga_cat_cstr(mem + 64, cdir, 0, root_ptr) in let _w0 = gax_ga_w_dx_p(stmp, 0) in
    let _m1 = gax_ga_cat_cstr(mem + 64, cdir, _m0, stmp + (_w0 & 0)) in let _mk1 = sys_mkdirat((0 - 100), cdir, 493) in
    let _w1 = gax_ga_w_dx_p(stmp, 1) in let _m2 = gax_ga_cat_cstr(mem + 64, cdir, _m1, stmp + (_w1 & 0)) in
    let _mk2 = sys_mkdirat((0 - 100), cdir, 493) in
    let h = iterate(gax_ga_fnv_step, n, (0 - 3750763034362895579) + ((_mk1 + _mk2) & 0), src_buf) in
    let is_cli = gax_ga_is_cli_buf(mem + 9000, src_buf) in let _sc = ga_put_u64_le(mem, 12900, is_cli) in
    let p1 = gax_ga_cat_cstr(mem + 64, bin_out, 0, cdir) in let _sl = ga_sb(bin_out, p1, 47) in
    let p2 = gax_ga_put_hex64(bin_out, p1 + 1 + (_sl & 0), h) in let _we = is_cli == 1 ? gax_ga_w_dx_p(stmp, 3) : gax_ga_w_dx_p(stmp, 4) in
    let p3 = gax_ga_cat_cstr(mem + 64, bin_out, p2, stmp + (_we & 0)) in
    gax_ga_exists(bin_out + ((p3 + _sc) & 0)) == 1 ? 1 : (
      let seed = mem + 14000 in let _s0 = gax_ga_cat_cstr(mem + 64, seed, 0, root_ptr) in
      let _ws = gax_ga_w_dx_p(stmp, 2) in let _s1 = gax_ga_cat_cstr(mem + 64, seed, _s0, stmp + (_ws & 0)) in
      let av = mem + 14512 in let f0 = mem + 14600 in
      let f1 = mem + 14632 in let f2 = mem + 14664 in
      let f3 = mem + 14696 in let f4 = mem + 14728 in
      let f5 = mem + 14760 in
      let _wf = gax_ga_w_dx_f(f0, 0) + gax_ga_w_dx_f(f1, 1) + gax_ga_w_dx_f(f2, 2) + gax_ga_w_dx_f(f3, 3) + gax_ga_w_dx_f(f4, 4) + gax_ga_w_dx_f(f5, 5) in
      let s_r = mem + 14800 in let s_sc = mem + 14832 in
      let ok_abi = is_cli == 1 ? 1 : (
        let ab = gax_ga_abi_infer_vals(mem + 9000, mem + 12000, mem + 12128, src_buf, n) in
        ab < 0 ? 0 : (
          let r = ab & 255 in let sc = (ab >> 8) & 255 in
          let rr = (ab >> 16) & 1 in let nr = gax_ga_append_dec(mem + 12300, s_r, 0, r) in
          let _zr = ga_sb(s_r, nr, 0) in let ns = gax_ga_append_dec(mem + 12300, s_sc, 0, sc) in
          let _zs = ga_sb(s_sc, ns, 0) in
          (1 + rr) + ((_zr + _zs) & 0)
        )
      ) in
      ok_abi == 0 ? (0 - 1 + ((_s1 + _wf) & 0)) : (
        let _av =
          is_cli == 1 ? (
            ga_put_u64_le(av, 0, seed) + ga_put_u64_le(av, 8, f0) +
            ga_put_u64_le(av, 16, src_ptr) + ga_put_u64_le(av, 24, bin_out) +
            ga_put_u64_le(av, 32, f1) + ga_put_u64_le(av, 40, f2) +
            ga_put_u64_le(av, 48, f5) + ga_put_u64_le(av, 56, f3) +
            ga_put_u64_le(av, 64, f5) + ga_put_u64_le(av, 72, 0)
          ) : (
            ga_put_u64_le(av, 0, seed) + ga_put_u64_le(av, 8, f0) +
            ga_put_u64_le(av, 16, src_ptr) + ga_put_u64_le(av, 24, bin_out) +
            ga_put_u64_le(av, 32, f2) + ga_put_u64_le(av, 40, s_r) +
            ga_put_u64_le(av, 48, f3) + ga_put_u64_le(av, 56, s_sc) +
            ga_put_u64_le(av, 64, ok_abi == 2 ? f4 : 0) + ga_put_u64_le(av, 72, 0)
          ) in
        let pid = sys_fork() in
        pid == 0 ? (
          let _wn = gax_ga_w_dx_p(stmp, 6) in let dn = sys_openat((0 - 100), stmp + (_wn & 0), 131073, 0) in
          let _d1 = dn >= 0 ? (sys_dup2(dn, 1) + sys_close(dn)) : 0 in let _ex = sys_execve(seed, av + ((_av + _d1) & 0), 0) in
          sys_exit(127 + (_ex & 0))
        ) : (
          let ws = mem + 15000 in let _w = sys_wait4(pid, ws, 0, 0) in
          let st = ga_get_u64_le(ws, 0) & 4294967295 in let rc = (st >> 8) & 255 in
          ((st & 127) == 0 && rc == 0) ? (
            let _cm = sys_chmod(bin_out, 493) in
            0 + ((_w + _cm) & 0)
          ) : (
            let _rm = sys_unlinkat((0 - 100), bin_out, 0) in
            (0 - 1) + ((_w + _rm) & 0)
          )
        )
      )
    )
  );

/// Runs a single compiled dx-test binary and captures exit status.
effect(mmap, fs_rw, read, write, close, execve, proc, exit_group) fn gax_ga_dx_run_one(mem:int, root_ptr:int, bin_path:int, is_cli:int) -> int =
  let zpath = mem + 15100 in let stmp = mem + 12400 in
  let _z0 = gax_ga_cat_cstr(mem + 64, zpath, 0, root_ptr) in let _wz = gax_ga_w_dx_p(stmp, 5) in
  let _z1 = gax_ga_cat_cstr(mem + 64, zpath, _z0, stmp + (_wz & 0)) in let _ez = gax_ga_ensure_zero8(zpath + (_z1 & 0), mem + 15400) in
  let opipe = mem + 15424 in let _pp = sys_pipe2(opipe + (_ez & 0), 0) in
  let rfd = ga_get_u64_le(opipe, 0) & 4294967295 in let wfd = (ga_get_u64_le(opipe, 0) >> 32) & 4294967295 in
  let av = mem + 15440 in let _av = ga_put_u64_le(av, 0, bin_path) + ga_put_u64_le(av, 8, 0) in
  let pid = sys_fork() in
  pid == 0 ? (
    let _cr = sys_close(rfd) in let _d1 = sys_dup2(wfd, 1) in
    let _cw = sys_close(wfd + ((_cr + _d1) & 0)) in
    let _in = is_cli == 0 ? (
      let ifd = sys_openat((0 - 100), zpath, 131072, 0) in
      ifd >= 0 ? (sys_dup2(ifd, 0) + sys_close(ifd)) : 0
    ) : 0 in
    let _ex = sys_execve(bin_path, av + ((_av + _cw + _in) & 0), 0) in
    sys_exit(127 + (_ex & 0))
  ) : (
    let _cw = sys_close(wfd) in let obuf = mem + 15500 in
    let _obz = ga_put_u64_le(obuf, 0, 0) in let rn = sys_read(rfd, obuf + ((_cw + _obz) & 0), 511) in
    let _rz = rn >= 0 ? ga_sb(obuf, rn, 0) : ga_sb(obuf, 0, 0) in let _cr = sys_close(rfd) in
    let ws = mem + 15000 in let _w = sys_wait4(pid, ws, 0, 0) in
    let st = ga_get_u64_le(ws, 0) & 4294967295 in let rc = (st >> 8) & 255 in
    ((st & 127) != 0 || rc != 0) ? (rc == 0 ? 1 : rc) : (
      is_cli == 1 ? (
        let _wk1 = gax_ga_w_dx_f(stmp, 6) in
        ga_contains(mem + 9000, obuf, stmp + (_wk1 & 0)) == 1 ? 1 : (
          let _wk2 = gax_ga_w_dx_f(stmp, 7) in
          ga_contains(mem + 9000, obuf, stmp + (_wk2 & 0)) == 1 ? 1 : 0
        )
      ) : (
        (rn >= 8 && ga_get_u64_le(obuf, 0) == 0) ? 0 : (1 + ((_rz + _cr + _w) & 0))
      )
    )
  );

/// Executes the dx-run subcommand.
effect(mmap, fs_rw, read, write, close, execve, proc, exit_group) fn gax_ga_do_dx_run(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _w = sys_write(2, "Usage: gs run <file.gs> [args...]\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src_ptr = cli_argv_ptr(base) in let src_buf = sys_mmap_rw(262144) in
    let bin_out = mem + 13512 in let br = gax_ga_dx_build(mem, root_ptr, src_ptr, bin_out, src_buf) in
    br < 0 ? sys_exit(1) : (
      let is_cli = ga_get_u64_le(mem, 12900) in let av = mem + 15440 in
      let _av = ga_put_u64_le(av, 0, bin_out) + ga_put_u64_le(av, 8, argc > base + 1 ? cli_argv_ptr(base + 1) : 0) + ga_put_u64_le(av, 16, 0) in
      let stmp = mem + 12400 in
      let _in = (is_cli == 0 && argc <= base + 1) ? (
        let zpath = mem + 15100 in let _z0 = gax_ga_cat_cstr(mem + 64, zpath, 0, root_ptr) in
        let _wz = gax_ga_w_dx_p(stmp, 5) in let _z1 = gax_ga_cat_cstr(mem + 64, zpath, _z0, stmp + (_wz & 0)) in
        let _ez = gax_ga_ensure_zero8(zpath + (_z1 & 0), mem + 15400) in let ifd = sys_openat((0 - 100), zpath + (_ez & 0), 131072, 0) in
        let _wn = gax_ga_w_dx_p(stmp, 6) in let dn = sys_openat((0 - 100), stmp + (_wn & 0), 131073, 0) in
        (ifd >= 0 ? (sys_dup2(ifd, 0) + sys_close(ifd)) : 0) + (dn >= 0 ? (sys_dup2(dn, 1) + sys_close(dn)) : 0)
      ) : 0 in
      let _ex = sys_execve(bin_out, av + ((_av + _in) & 0), 0) in
      sys_exit(127 + (_ex & 0))
    )
  );

/// Executes the dx-test subcommand.
effect(mmap, fs_rw, read, write, close, execve, proc, exit_group) fn gax_ga_do_dx_test(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let json = (argc > base && gax_ga_is_json(cli_argv_ptr(base)) == 1) ? 1 : ((argc > base + 1 && gax_ga_is_json(cli_argv_ptr(base + 1)) == 1) ? 1 : 0) in
  let src_idx = (argc > base && (gax_ga_is_json(cli_argv_ptr(base)) == 1 || gax_ga_is_tap(cli_argv_ptr(base)) == 1)) ? (base + 1) : base in
  argc <= src_idx ? (
    let _w = sys_write(2, "ERR: missing test target\n", 25) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src_ptr = cli_argv_ptr(src_idx) in let src_buf = sys_mmap_rw(262144) in
    let bin_out = mem + 13512 in let br = gax_ga_dx_build(mem, root_ptr, src_ptr, bin_out, src_buf) in
    let sn = ga_strlen(mem + 64, src_ptr) in let out = mem + 12256 in
    br < 0 ? (
      json == 1 ? (
        let _w = sys_write(1, "{\"status\":\"FAIL\",\"total\":1,\"pass\":0,\"fail\":1,\"results\":[{\"file\":\"", 65) +
                 sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"FAIL\",\"rc\":-1,\"cache_hit\":0}]}\n", 43) in
        sys_exit(1 + (_w & 0))
      ) : (
        let _w = sys_write(1, "not ok 1 - ", 11) + sys_write(1, src_ptr, sn) +
                 sys_write(1, " (build_fail)\n1..1\n# pass=0 fail=1 total=1\n", 43) in
        sys_exit(1 + (_w & 0))
      )
    ) : (
      let hit = br == 1 ? 1 : 0 in let is_cli = ga_get_u64_le(mem, 12900) in
      let rc = gax_ga_dx_run_one(mem, root_ptr, bin_out, is_cli) in let nr = gax_ga_append_dec(mem + 12300, out, 0, rc) in
      rc == 0 ? (
        json == 1 ? (
          let _w = sys_write(1, "{\"status\":\"PASS\",\"total\":1,\"pass\":1,\"fail\":0,\"results\":[{\"file\":\"", 65) +
                   sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"PASS\",\"rc\":0,\"cache_hit\":", 37) +
                   (hit == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, "}]}\n", 4) in
          sys_exit(0 + (_w & 0))
        ) : (
          let _w = sys_write(1, "ok 1 - ", 7) + sys_write(1, src_ptr, sn) + sys_write(1, " (cache_hit=", 12) +
                   (hit == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, ")\n1..1\n# pass=1 fail=0 total=1\n", 31) in
          sys_exit(0 + (_w & 0))
        )
      ) : (
        json == 1 ? (
          let _w = sys_write(1, "{\"status\":\"FAIL\",\"total\":1,\"pass\":0,\"fail\":1,\"results\":[{\"file\":\"", 65) +
                   sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"FAIL\",\"rc\":", 23) +
                   sys_write(1, out, nr) + sys_write(1, ",\"cache_hit\":", 13) +
                   (hit == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, "}]}\n", 4) in
          sys_exit(1 + (_w & 0))
        ) : (
          let _w = sys_write(1, "not ok 1 - ", 11) + sys_write(1, src_ptr, sn) + sys_write(1, " (rc=", 5) +
                   sys_write(1, out, nr) + sys_write(1, " cache_hit=", 11) +
                   (hit == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, ")\n1..1\n# pass=0 fail=1 total=1\n", 31) in
          sys_exit(1 + (_w & 0))
        )
      )
    )
  );

/// Checks whether arg equals opt-guard.
fn gax_ga_is_opt_guard(p:int) -> int =
  (ga_ub(p,0)==111 && ga_ub(p,1)==112 && ga_ub(p,2)==116 && ga_ub(p,3)==45 &&
   ga_ub(p,4)==103 && ga_ub(p,5)==117 && ga_ub(p,6)==97 && ga_ub(p,7)==114 &&
   ga_ub(p,8)==100 && ga_ub(p,9)==0) ? 1 : 0;

/// Validates one option flag in the fail-closed opt-guard pass.
fn gax_ga_opt_guard_step(bad:int, i:int, base:int) -> int = bad >= 0 ? bad : (ga_ub(cli_argv_ptr(base + i), 0) == 45 ? i : bad);

/// Executes the opt-guard CLI flag validation subcommand.
effect(mmap, write, exit_group) fn gax_ga_do_opt_guard(mem:int, argc:int, base:int) -> int =
  argc <= base ? sys_exit(0) : (
    let name = cli_argv_ptr(base) in let cnt = argc - base - 1 in
    let bad = iterate(gax_ga_opt_guard_step, cnt, (0 - 1), base + 1) in
    bad < 0 ? sys_exit(0) : (
      let a = cli_argv_ptr(base + 1 + bad) in let nm = ga_strlen(mem + 64, name) in
      let an = ga_strlen(mem + 64, a) in
      let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, name, nm) + sys_write(2, " option '", 9) + sys_write(2, a, an) + sys_write(2, "'\n", 2) in
      sys_exit(2 + (_w & 0))
    )
  );


/// Checks whether arg selects dispatch mode.
fn gax_ga_is_dispatch(p:int) -> int = ((ga_ub(p,0)==100 && ga_ub(p,1)==105 && ga_ub(p,2)==115 && ga_ub(p,3)==112 && ga_ub(p,4)==97 && ga_ub(p,5)==116 && ga_ub(p,6)==99 && ga_ub(p,7)==104 && ga_ub(p,8)==0)) ? 1 : 0;
/// Checks whether arg matches help command syntax.
fn gax_ga_is_help_cmd(p:int) -> int = ((ga_ub(p,0)==104 && ga_ub(p,1)==101 && ga_ub(p,2)==108 && ga_ub(p,3)==112 && ga_ub(p,4)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==104 && ga_ub(p,2)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==104 && ga_ub(p,3)==101 && ga_ub(p,4)==108 && ga_ub(p,5)==112 && ga_ub(p,6)==0)) ? 1 : 0;
/// Checks whether command runs without a repository root.
fn gax_ga_is_gs_no_root(p:int) -> int = ((ga_ub(p,0)==115 && ga_ub(p,1)==116 && ga_ub(p,2)==97 && ga_ub(p,3)==116 && ga_ub(p,4)==117 && ga_ub(p,5)==115 && ga_ub(p,6)==0) || (ga_ub(p,0)==110 && ga_ub(p,1)==101 && ga_ub(p,2)==119 && ga_ub(p,3)==0)) ? 1 : 0;
/// Checks whether arg equals doctor.
fn gax_ga_is_doctor_cmd(p:int) -> int = ((ga_ub(p,0)==100 && ga_ub(p,1)==111 && ga_ub(p,2)==99 && ga_ub(p,3)==116 && ga_ub(p,4)==111 && ga_ub(p,5)==114 && ga_ub(p,6)==0)) ? 1 : 0;
/// Checks whether doctor probe result is OK.
fn gax_ga_is_doctor_ok(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==102 && ga_ub(p,3)==97 && ga_ub(p,4)==115 && ga_ub(p,5)==116 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==106 && ga_ub(p,3)==115 && ga_ub(p,4)==111 && ga_ub(p,5)==110 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==118 && ga_ub(p,3)==101 && ga_ub(p,4)==114 && ga_ub(p,5)==105 && ga_ub(p,6)==102 && ga_ub(p,7)==121 && ga_ub(p,8)==45 && ga_ub(p,9)==114 && ga_ub(p,10)==117 && ga_ub(p,11)==110 && ga_ub(p,12)==116 && ga_ub(p,13)==105 && ga_ub(p,14)==109 && ga_ub(p,15)==101 && ga_ub(p,16)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==118 && ga_ub(p,3)==101 && ga_ub(p,4)==114 && ga_ub(p,5)==98 && ga_ub(p,6)==111 && ga_ub(p,7)==115 && ga_ub(p,8)==101 && ga_ub(p,9)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==113 && ga_ub(p,3)==117 && ga_ub(p,4)==105 && ga_ub(p,5)==101 && ga_ub(p,6)==116 && ga_ub(p,7)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==116 && ga_ub(p,4)==114 && ga_ub(p,5)==105 && ga_ub(p,6)==99 && ga_ub(p,7)==116 && ga_ub(p,8)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==102 && ga_ub(p,3)==117 && ga_ub(p,4)==108 && ga_ub(p,5)==108 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==97 && ga_ub(p,3)==108 && ga_ub(p,4)==108 && ga_ub(p,5)==0)) ? 1 : 0;
/// Checks primary --root flag form.
fn gax_ga_is_gs_root_a(p:int) -> int = ((ga_ub(p,0)==99 && ga_ub(p,1)==111 && ga_ub(p,2)==109 && ga_ub(p,3)==112 && ga_ub(p,4)==105 && ga_ub(p,5)==108 && ga_ub(p,6)==101 && ga_ub(p,7)==0) || (ga_ub(p,0)==109 && ga_ub(p,1)==99 && ga_ub(p,2)==112 && ga_ub(p,3)==0) || (ga_ub(p,0)==111 && ga_ub(p,1)==51 && ga_ub(p,2)==50 && ga_ub(p,3)==0) || (ga_ub(p,0)==98 && ga_ub(p,1)==117 && ga_ub(p,2)==105 && ga_ub(p,3)==108 && ga_ub(p,4)==100 && ga_ub(p,5)==0)) ? 1 : 0;
/// Checks alternate --root flag form.
fn gax_ga_is_gs_root_b(p:int) -> int = ((ga_ub(p,0)==118 && ga_ub(p,1)==101 && ga_ub(p,2)==114 && ga_ub(p,3)==105 && ga_ub(p,4)==102 && ga_ub(p,5)==121 && ga_ub(p,6)==0) || (ga_ub(p,0)==99 && ga_ub(p,1)==105 && ga_ub(p,2)==45 && ga_ub(p,3)==103 && ga_ub(p,4)==114 && ga_ub(p,5)==97 && ga_ub(p,6)==112 && ga_ub(p,7)==104 && ga_ub(p,8)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==114 && ga_ub(p,2)==111 && ga_ub(p,3)==111 && ga_ub(p,4)==102 && ga_ub(p,5)==45 && ga_ub(p,6)==115 && ga_ub(p,7)==117 && ga_ub(p,8)==109 && ga_ub(p,9)==109 && ga_ub(p,10)==97 && ga_ub(p,11)==114 && ga_ub(p,12)==121 && ga_ub(p,13)==0) || (ga_ub(p,0)==111 && ga_ub(p,1)==102 && ga_ub(p,2)==102 && ga_ub(p,3)==105 && ga_ub(p,4)==99 && ga_ub(p,5)==101 && ga_ub(p,6)==45 && ga_ub(p,7)==109 && ga_ub(p,8)==97 && ga_ub(p,9)==116 && ga_ub(p,10)==104 && ga_ub(p,11)==45 && ga_ub(p,12)==103 && ga_ub(p,13)==97 && ga_ub(p,14)==116 && ga_ub(p,15)==101 && ga_ub(p,16)==0)) ? 1 : 0;
/// Checks whether arg equals apps.
fn gax_ga_is_apps_cmd(p:int) -> int = ((ga_ub(p,0)==97 && ga_ub(p,1)==112 && ga_ub(p,2)==112 && ga_ub(p,3)==115 && ga_ub(p,4)==0)) ? 1 : 0;
/// Checks whether arg equals pins.
fn gax_ga_is_pins_cmd(p:int) -> int = ((ga_ub(p,0)==112 && ga_ub(p,1)==105 && ga_ub(p,2)==110 && ga_ub(p,3)==115 && ga_ub(p,4)==45 && ga_ub(p,5)==108 && ga_ub(p,6)==105 && ga_ub(p,7)==115 && ga_ub(p,8)==116 && ga_ub(p,9)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==105 && ga_ub(p,2)==110 && ga_ub(p,3)==115 && ga_ub(p,4)==45 && ga_ub(p,5)==112 && ga_ub(p,6)==114 && ga_ub(p,7)==117 && ga_ub(p,8)==110 && ga_ub(p,9)==101 && ga_ub(p,10)==0)) ? 1 : 0;
/// Checks primary --seed flag form.
fn gax_ga_is_seed_a(p:int) -> int = ((ga_ub(p,0)==97 && ga_ub(p,1)==99 && ga_ub(p,2)==116 && ga_ub(p,3)==105 && ga_ub(p,4)==118 && ga_ub(p,5)==97 && ga_ub(p,6)==116 && ga_ub(p,7)==101 && ga_ub(p,8)==0) || (ga_ub(p,0)==114 && ga_ub(p,1)==111 && ga_ub(p,2)==108 && ga_ub(p,3)==108 && ga_ub(p,4)==98 && ga_ub(p,5)==97 && ga_ub(p,6)==99 && ga_ub(p,7)==107 && ga_ub(p,8)==0) || (ga_ub(p,0)==118 && ga_ub(p,1)==101 && ga_ub(p,2)==114 && ga_ub(p,3)==105 && ga_ub(p,4)==102 && ga_ub(p,5)==121 && ga_ub(p,6)==45 && ga_ub(p,7)==114 && ga_ub(p,8)==101 && ga_ub(p,9)==99 && ga_ub(p,10)==101 && ga_ub(p,11)==105 && ga_ub(p,12)==112 && ga_ub(p,13)==116 && ga_ub(p,14)==115 && ga_ub(p,15)==0) || (ga_ub(p,0)==99 && ga_ub(p,1)==97 && ga_ub(p,2)==99 && ga_ub(p,3)==104 && ga_ub(p,4)==101 && ga_ub(p,5)==45 && ga_ub(p,6)==115 && ga_ub(p,7)==116 && ga_ub(p,8)==97 && ga_ub(p,9)==116 && ga_ub(p,10)==115 && ga_ub(p,11)==0)) ? 1 : 0;
/// Checks alternate --seed flag form.
fn gax_ga_is_seed_b(p:int) -> int = ((ga_ub(p,0)==115 && ga_ub(p,1)==117 && ga_ub(p,2)==112 && ga_ub(p,3)==112 && ga_ub(p,4)==108 && ga_ub(p,5)==121 && ga_ub(p,6)==45 && ga_ub(p,7)==99 && ga_ub(p,8)==104 && ga_ub(p,9)==97 && ga_ub(p,10)==105 && ga_ub(p,11)==110 && ga_ub(p,12)==45 && ga_ub(p,13)==118 && ga_ub(p,14)==101 && ga_ub(p,15)==114 && ga_ub(p,16)==105 && ga_ub(p,17)==102 && ga_ub(p,18)==121 && ga_ub(p,19)==0) || (ga_ub(p,0)==114 && ga_ub(p,1)==101 && ga_ub(p,2)==99 && ga_ub(p,3)==101 && ga_ub(p,4)==105 && ga_ub(p,5)==112 && ga_ub(p,6)==116 && ga_ub(p,7)==115 && ga_ub(p,8)==45 && ga_ub(p,9)==118 && ga_ub(p,10)==101 && ga_ub(p,11)==114 && ga_ub(p,12)==105 && ga_ub(p,13)==102 && ga_ub(p,14)==121 && ga_ub(p,15)==45 && ga_ub(p,16)==97 && ga_ub(p,17)==108 && ga_ub(p,18)==108 && ga_ub(p,19)==0) || (ga_ub(p,0)==99 && ga_ub(p,1)==97 && ga_ub(p,2)==99 && ga_ub(p,3)==104 && ga_ub(p,4)==101 && ga_ub(p,5)==45 && ga_ub(p,6)==103 && ga_ub(p,7)==99 && ga_ub(p,8)==0)) ? 1 : 0;

/// Copies one forwarded argv pointer into the child execve vector.
effect(mmap) fn gax_ga_copy_av_step(acc:int, i:int, ctx:int) -> int =
  let av = ga_get_u64_le(ctx, 0) in let out_off = ga_get_u64_le(ctx, 8) in
  let src_base = ga_get_u64_le(ctx, 16) in let _w = ga_put_u64_le(av, (out_off + i) * 8, cli_argv_ptr(src_base + i)) in
  acc + 1 + (_w & 0);

/// Executes the main gs.elf binary with forwarded arguments.
effect(mmap, fs_rw, write, execve, exit_group) fn gax_ga_exec_gs(mem:int, root_ptr:int, cmd:int, argc:int, base:int, with_root:int) -> int =
  let bin = mem + 13000 in
  let _s = ga_sb(bin,0,47) + ga_sb(bin,1,117) + ga_sb(bin,2,115) + ga_sb(bin,3,114) + ga_sb(bin,4,47) + ga_sb(bin,5,108) + ga_sb(bin,6,111) + ga_sb(bin,7,99) + ga_sb(bin,8,97) + ga_sb(bin,9,108) + ga_sb(bin,10,47) + ga_sb(bin,11,108) + ga_sb(bin,12,105) + ga_sb(bin,13,98) + ga_sb(bin,14,101) + ga_sb(bin,15,120) + ga_sb(bin,16,101) + ga_sb(bin,17,99) + ga_sb(bin,18,47) + ga_sb(bin,19,103) + ga_sb(bin,20,115) + ga_sb(bin,21,47) + ga_sb(bin,22,103) + ga_sb(bin,23,115) + ga_sb(bin,24,46) + ga_sb(bin,25,101) + ga_sb(bin,26,108) + ga_sb(bin,27,102) + ga_sb(bin,28,0) in
  let ok1 = gax_ga_exists(bin + (_s & 0)) in
  let _s2 = ok1 == 1 ? _s : (
    let p1 = gax_ga_cat_cstr(mem + 64, bin, 0, root_ptr) in let _suf = mem + 12400 in
    let _sw = ga_sb(_suf,0,47) + ga_sb(_suf,1,46) + ga_sb(_suf,2,103) + ga_sb(_suf,3,115) + ga_sb(_suf,4,45) + ga_sb(_suf,5,99) + ga_sb(_suf,6,97) + ga_sb(_suf,7,99) + ga_sb(_suf,8,104) + ga_sb(_suf,9,101) + ga_sb(_suf,10,47) + ga_sb(_suf,11,99) + ga_sb(_suf,12,97) + ga_sb(_suf,13,115) + ga_sb(_suf,14,47) + ga_sb(_suf,15,103) + ga_sb(_suf,16,115) + ga_sb(_suf,17,46) + ga_sb(_suf,18,101) + ga_sb(_suf,19,108) + ga_sb(_suf,20,102) + ga_sb(_suf,21,0) in
    gax_ga_cat_cstr(mem + 64, bin, p1, _suf + (_sw & 0))
  ) in
  gax_ga_exists(bin + (_s2 & 0)) == 0 ? sys_exit(127) : (
    let av = mem + 14000 in let _a0 = ga_put_u64_le(av, 0, bin) in
    let _a1 = ga_put_u64_le(av, 8, cmd) in let rf = mem + 12464 in
    let _rfw = ga_sb(rf,0,45) + ga_sb(rf,1,45) + ga_sb(rf,2,114) + ga_sb(rf,3,111) + ga_sb(rf,4,111) + ga_sb(rf,5,116) + ga_sb(rf,6,0) in
    let out_off = with_root == 1 ? (
      let _ar = ga_put_u64_le(av, 16, rf + (_rfw & 0)) + ga_put_u64_le(av, 24, root_ptr) in
      4 + (_ar & 0)
    ) : 2 in
    let cnt = argc > base ? (argc - base) : 0 in let cap = cnt > 60 ? 60 : cnt in
    let ctx = mem + 12500 in let _pc = ga_put_u64_le(ctx, 0, av) + ga_put_u64_le(ctx, 8, out_off) + ga_put_u64_le(ctx, 16, base) in
    let _cp = iterate(gax_ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in let _az = ga_put_u64_le(av, (out_off + cap) * 8, 0) in
    let _ex = sys_execve(bin, av + ((_a0 + _a1 + _cp + _az) & 0), 0) in
    sys_exit(127 + (_ex & 0))
  );

/// Executes bootstrap/gs-seed.x86_64.elf with forwarded arguments.
effect(mmap, fs_rw, write, execve, exit_group) fn gax_ga_exec_seed(mem:int, root_ptr:int, cmd:int, argc:int, base:int, is_apps:int) -> int =
  let bin = mem + 13000 in let p1 = gax_ga_cat_cstr(mem + 64, bin, 0, root_ptr) in
  let suf = mem + 12400 in
  let _sw = ga_sb(suf,0,47) + ga_sb(suf,1,98) + ga_sb(suf,2,111) + ga_sb(suf,3,111) + ga_sb(suf,4,116) + ga_sb(suf,5,115) + ga_sb(suf,6,116) + ga_sb(suf,7,114) + ga_sb(suf,8,97) + ga_sb(suf,9,112) + ga_sb(suf,10,47) + ga_sb(suf,11,103) + ga_sb(suf,12,115) + ga_sb(suf,13,45) + ga_sb(suf,14,115) + ga_sb(suf,15,101) + ga_sb(suf,16,101) + ga_sb(suf,17,100) + ga_sb(suf,18,46) + ga_sb(suf,19,120) + ga_sb(suf,20,56) + ga_sb(suf,21,54) + ga_sb(suf,22,95) + ga_sb(suf,23,54) + ga_sb(suf,24,52) + ga_sb(suf,25,46) + ga_sb(suf,26,101) + ga_sb(suf,27,108) + ga_sb(suf,28,102) + ga_sb(suf,29,0) in
  let _p2 = gax_ga_cat_cstr(mem + 64, bin, p1, suf + (_sw & 0)) in
  gax_ga_exists(bin + (_p2 & 0)) == 0 ? sys_exit(1) : (
    let av = mem + 14000 in let _a0 = ga_put_u64_le(av, 0, bin) in
    let sc = mem + 12464 in
    let _scw = ga_sb(sc,0,115) + ga_sb(sc,1,117) + ga_sb(sc,2,112) + ga_sb(sc,3,112) + ga_sb(sc,4,108) + ga_sb(sc,5,121) + ga_sb(sc,6,45) + ga_sb(sc,7,99) + ga_sb(sc,8,104) + ga_sb(sc,9,97) + ga_sb(sc,10,105) + ga_sb(sc,11,110) + ga_sb(sc,12,45) + ga_sb(sc,13,118) + ga_sb(sc,14,101) + ga_sb(sc,15,114) + ga_sb(sc,16,105) + ga_sb(sc,17,102) + ga_sb(sc,18,121) + ga_sb(sc,19,0) in
    let _ex = is_apps == 1 ? (
      let _a1 = ga_put_u64_le(av, 8, sc + (_scw & 0)) + ga_put_u64_le(av, 16, root_ptr) + ga_put_u64_le(av, 24, 0) in
      sys_execve(bin, av + ((_a0 + _a1) & 0), 0)
    ) : (
      let _a1 = ga_put_u64_le(av, 8, cmd) in let cnt = argc > base ? (argc - base) : 0 in
      let cap = cnt > 60 ? 60 : cnt in let ctx = mem + 12500 in
      let _pc = ga_put_u64_le(ctx, 0, av) + ga_put_u64_le(ctx, 8, 2) + ga_put_u64_le(ctx, 16, base) in
      let _cp = iterate(gax_ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in let _az = ga_put_u64_le(av, (2 + cap) * 8, 0) in
      sys_execve(bin, av + ((_a0 + _a1 + _cp + _az) & 0), 0)
    ) in
    sys_exit(127 + (_ex & 0))
  );


// === Phase 5J: full POSIX/git-pipe/multi-file/smoke/leaf native dispatch ===
/// Checks whether help handling should bypass dispatch.
effect(mmap) fn gax_ga_is_help_skip(p:int) -> int = ((ga_ub(p,0)==0) || (ga_ub(p,0)==104 && ga_ub(p,1)==101 && ga_ub(p,2)==108 && ga_ub(p,3)==112 && ga_ub(p,4)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==104 && ga_ub(p,3)==101 && ga_ub(p,4)==108 && ga_ub(p,5)==112 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==104 && ga_ub(p,2)==0) || (ga_ub(p,0)==114 && ga_ub(p,1)==117 && ga_ub(p,2)==110 && ga_ub(p,3)==0) || (ga_ub(p,0)==110 && ga_ub(p,1)==101 && ga_ub(p,2)==119 && ga_ub(p,3)==0)) ? 1 : 0;

/// Checks whether arg equals ci-stats.
effect(mmap) fn gax_ga_is_ci_stats(p:int) -> int = ((ga_ub(p,0)==99 && ga_ub(p,1)==105 && ga_ub(p,2)==45 && ga_ub(p,3)==115 && ga_ub(p,4)==116 && ga_ub(p,5)==97 && ga_ub(p,6)==116 && ga_ub(p,7)==115 && ga_ub(p,8)==0)) ? 1 : 0;

/// Checks whether arg equals canon-check.
effect(mmap) fn gax_ga_is_canon_sub_check(p:int) -> int = ((ga_ub(p,0)==99 && ga_ub(p,1)==104 && ga_ub(p,2)==101 && ga_ub(p,3)==99 && ga_ub(p,4)==107 && ga_ub(p,5)==0)) ? 1 : 0;

/// Checks whether arg equals replay.
effect(mmap) fn gax_ga_is_replay_cmd(p:int) -> int = ((ga_ub(p,0)==114 && ga_ub(p,1)==101 && ga_ub(p,2)==112 && ga_ub(p,3)==108 && ga_ub(p,4)==97 && ga_ub(p,5)==121 && ga_ub(p,6)==0)) ? 1 : 0;

/// Checks whether arg equals --selftest.
effect(mmap) fn gax_ga_is_selftest_flag(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==108 && ga_ub(p,5)==102 && ga_ub(p,6)==116 && ga_ub(p,7)==101 && ga_ub(p,8)==115 && ga_ub(p,9)==116 && ga_ub(p,10)==0)) ? 1 : 0;

/// Checks whether arg equals run.
effect(mmap) fn gax_ga_is_run_cmd(p:int) -> int = ((ga_ub(p,0)==114 && ga_ub(p,1)==117 && ga_ub(p,2)==110 && ga_ub(p,3)==0)) ? 1 : 0;

/// Checks whether arg equals dx-smoke.
effect(mmap) fn gax_ga_is_dx_smoke_cmd(p:int) -> int = ((ga_ub(p,0)==100 && ga_ub(p,1)==120 && ga_ub(p,2)==45 && ga_ub(p,3)==115 && ga_ub(p,4)==109 && ga_ub(p,5)==111 && ga_ub(p,6)==107 && ga_ub(p,7)==101 && ga_ub(p,8)==0)) ? 1 : 0;

/// Checks whether arg equals run-sandboxed.
effect(mmap) fn gax_ga_is_run_sb_cmd(p:int) -> int = ((ga_ub(p,0)==114 && ga_ub(p,1)==117 && ga_ub(p,2)==110 && ga_ub(p,3)==45 && ga_ub(p,4)==115 && ga_ub(p,5)==97 && ga_ub(p,6)==110 && ga_ub(p,7)==100 && ga_ub(p,8)==98 && ga_ub(p,9)==111 && ga_ub(p,10)==120 && ga_ub(p,11)==101 && ga_ub(p,12)==100 && ga_ub(p,13)==0)) ? 1 : 0;

/// Checks whether arg equals handoff.
effect(mmap) fn gax_ga_is_handoff_cmd(p:int) -> int = ((ga_ub(p,0)==104 && ga_ub(p,1)==97 && ga_ub(p,2)==110 && ga_ub(p,3)==100 && ga_ub(p,4)==111 && ga_ub(p,5)==102 && ga_ub(p,6)==102 && ga_ub(p,7)==0)) ? 1 : 0;

/// Checks whether arg equals evolve.
effect(mmap) fn gax_ga_is_evolve_cmd(p:int) -> int = ((ga_ub(p,0)==101 && ga_ub(p,1)==118 && ga_ub(p,2)==111 && ga_ub(p,3)==108 && ga_ub(p,4)==118 && ga_ub(p,5)==101 && ga_ub(p,6)==0)) ? 1 : 0;

/// Checks whether arg equals evolve-apply.
effect(mmap) fn gax_ga_is_evolve_apply_cmd(p:int) -> int = ((ga_ub(p,0)==101 && ga_ub(p,1)==118 && ga_ub(p,2)==111 && ga_ub(p,3)==108 && ga_ub(p,4)==118 && ga_ub(p,5)==101 && ga_ub(p,6)==45 && ga_ub(p,7)==97 && ga_ub(p,8)==112 && ga_ub(p,9)==112 && ga_ub(p,10)==108 && ga_ub(p,11)==121 && ga_ub(p,12)==0)) ? 1 : 0;

/// Checks whether arg equals --apply.
effect(mmap) fn gax_ga_is_apply_flag(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==97 && ga_ub(p,3)==112 && ga_ub(p,4)==112 && ga_ub(p,5)==108 && ga_ub(p,6)==121 && ga_ub(p,7)==0)) ? 1 : 0;

/// Checks whether arg equals impact.
effect(mmap) fn gax_ga_is_impact_cmd(p:int) -> int = ((ga_ub(p,0)==105 && ga_ub(p,1)==109 && ga_ub(p,2)==112 && ga_ub(p,3)==97 && ga_ub(p,4)==99 && ga_ub(p,5)==116 && ga_ub(p,6)==0)) ? 1 : 0;

/// Checks whether arg equals graph.
effect(mmap) fn gax_ga_is_graph_cmd(p:int) -> int = ((ga_ub(p,0)==103 && ga_ub(p,1)==114 && ga_ub(p,2)==97 && ga_ub(p,3)==112 && ga_ub(p,4)==104 && ga_ub(p,5)==0)) ? 1 : 0;

/// Checks whether arg is an allowed impact/graph option.
effect(mmap) fn gax_ga_is_impact_ok_opt(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==109 && ga_ub(p,5)==97 && ga_ub(p,6)==110 && ga_ub(p,7)==116 && ga_ub(p,8)==105 && ga_ub(p,9)==99 && ga_ub(p,10)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==106 && ga_ub(p,3)==115 && ga_ub(p,4)==111 && ga_ub(p,5)==110 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==99 && ga_ub(p,3)==111 && ga_ub(p,4)==114 && ga_ub(p,5)==112 && ga_ub(p,6)==117 && ga_ub(p,7)==115 && ga_ub(p,8)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==116 && ga_ub(p,4)==111 && ga_ub(p,5)==114 && ga_ub(p,6)==101 && ga_ub(p,7)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==108 && ga_ub(p,3)==105 && ga_ub(p,4)==115 && ga_ub(p,5)==116 && ga_ub(p,6)==45 && ga_ub(p,7)==100 && ga_ub(p,8)==111 && ga_ub(p,9)==109 && ga_ub(p,10)==97 && ga_ub(p,11)==105 && ga_ub(p,12)==110 && ga_ub(p,13)==115 && ga_ub(p,14)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==100 && ga_ub(p,3)==114 && ga_ub(p,4)==121 && ga_ub(p,5)==45 && ga_ub(p,6)==114 && ga_ub(p,7)==117 && ga_ub(p,8)==110 && ga_ub(p,9)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==108 && ga_ub(p,5)==102 && ga_ub(p,6)==116 && ga_ub(p,7)==101 && ga_ub(p,8)==115 && ga_ub(p,9)==116 && ga_ub(p,10)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==108 && ga_ub(p,2)==97 && ga_ub(p,3)==110 && ga_ub(p,4)==0) || (ga_ub(p,0)==115 && ga_ub(p,1)==99 && ga_ub(p,2)==97 && ga_ub(p,3)==110 && ga_ub(p,4)==0)) ? 1 : 0;

/// Checks whether arg equals --json.
effect(mmap) fn gax_ga_is_json_flag(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==106 && ga_ub(p,3)==115 && ga_ub(p,4)==111 && ga_ub(p,5)==110 && ga_ub(p,6)==0)) ? 1 : 0;

/// Checks whether arg equals --tap.
effect(mmap) fn gax_ga_is_tap_flag(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==116 && ga_ub(p,3)==97 && ga_ub(p,4)==112 && ga_ub(p,5)==0)) ? 1 : 0;

/// Checks primary unified subcommand alias.
effect(mmap) fn gax_ga_is_unified_a(p:int) -> int = ((ga_ub(p,0)==97 && ga_ub(p,1)==117 && ga_ub(p,2)==100 && ga_ub(p,3)==105 && ga_ub(p,4)==116 && ga_ub(p,5)==45 && ga_ub(p,6)==101 && ga_ub(p,7)==108 && ga_ub(p,8)==102 && ga_ub(p,9)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==115 && ga_ub(p,4)==112 && ga_ub(p,5)==111 && ga_ub(p,6)==114 && ga_ub(p,7)==116 && ga_ub(p,8)==45 && ga_ub(p,9)==99 && ga_ub(p,10)==104 && ga_ub(p,11)==101 && ga_ub(p,12)==99 && ga_ub(p,13)==107 && ga_ub(p,14)==0) || (ga_ub(p,0)==99 && ga_ub(p,1)==97 && ga_ub(p,2)==116 && ga_ub(p,3)==97 && ga_ub(p,4)==108 && ga_ub(p,5)==111 && ga_ub(p,6)==103 && ga_ub(p,7)==45 && ga_ub(p,8)==118 && ga_ub(p,9)==101 && ga_ub(p,10)==114 && ga_ub(p,11)==105 && ga_ub(p,12)==102 && ga_ub(p,13)==121 && ga_ub(p,14)==0) || (ga_ub(p,0)==109 && ga_ub(p,1)==97 && ga_ub(p,2)==110 && ga_ub(p,3)==105 && ga_ub(p,4)==102 && ga_ub(p,5)==101 && ga_ub(p,6)==115 && ga_ub(p,7)==116 && ga_ub(p,8)==45 && ga_ub(p,9)==99 && ga_ub(p,10)==104 && ga_ub(p,11)==101 && ga_ub(p,12)==99 && ga_ub(p,13)==107 && ga_ub(p,14)==0) || (ga_ub(p,0)==104 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==104 && ga_ub(p,4)==45 && ga_ub(p,5)==102 && ga_ub(p,6)==105 && ga_ub(p,7)==108 && ga_ub(p,8)==101 && ga_ub(p,9)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==115 && ga_ub(p,4)==112 && ga_ub(p,5)==111 && ga_ub(p,6)==114 && ga_ub(p,7)==116 && ga_ub(p,8)==45 && ga_ub(p,9)==108 && ga_ub(p,10)==105 && ga_ub(p,11)==115 && ga_ub(p,12)==116 && ga_ub(p,13)==0) || (ga_ub(p,0)==100 && ga_ub(p,1)==105 && ga_ub(p,2)==102 && ga_ub(p,3)==102 && ga_ub(p,4)==45 && ga_ub(p,5)==115 && ga_ub(p,6)==117 && ga_ub(p,7)==109 && ga_ub(p,8)==109 && ga_ub(p,9)==97 && ga_ub(p,10)==114 && ga_ub(p,11)==121 && ga_ub(p,12)==0) || (ga_ub(p,0)==102 && ga_ub(p,1)==105 && ga_ub(p,2)==108 && ga_ub(p,3)==101 && ga_ub(p,4)==45 && ga_ub(p,5)==115 && ga_ub(p,6)==116 && ga_ub(p,7)==97 && ga_ub(p,8)==116 && ga_ub(p,9)==115 && ga_ub(p,10)==0) || (ga_ub(p,0)==104 && ga_ub(p,1)==101 && ga_ub(p,2)==97 && ga_ub(p,3)==100 && ga_ub(p,4)==45 && ga_ub(p,5)==98 && ga_ub(p,6)==121 && ga_ub(p,7)==116 && ga_ub(p,8)==101 && ga_ub(p,9)==115 && ga_ub(p,10)==0)) ? 1 : 0;

/// Checks secondary unified subcommand alias.
effect(mmap) fn gax_ga_is_unified_b(p:int) -> int = ((ga_ub(p,0)==99 && ga_ub(p,1)==97 && ga_ub(p,2)==116 && ga_ub(p,3)==45 && ga_ub(p,4)==102 && ga_ub(p,5)==105 && ga_ub(p,6)==108 && ga_ub(p,7)==101 && ga_ub(p,8)==0) || (ga_ub(p,0)==102 && ga_ub(p,1)==105 && ga_ub(p,2)==108 && ga_ub(p,3)==101 && ga_ub(p,4)==45 && ga_ub(p,5)==115 && ga_ub(p,6)==105 && ga_ub(p,7)==122 && ga_ub(p,8)==101 && ga_ub(p,9)==0) || (ga_ub(p,0)==98 && ga_ub(p,1)==121 && ga_ub(p,2)==116 && ga_ub(p,3)==101 && ga_ub(p,4)==45 && ga_ub(p,5)==101 && ga_ub(p,6)==113 && ga_ub(p,7)==0) || (ga_ub(p,0)==108 && ga_ub(p,1)==105 && ga_ub(p,2)==110 && ga_ub(p,3)==101 && ga_ub(p,4)==45 && ga_ub(p,5)==99 && ga_ub(p,6)==111 && ga_ub(p,7)==117 && ga_ub(p,8)==110 && ga_ub(p,9)==116 && ga_ub(p,10)==0) || (ga_ub(p,0)==116 && ga_ub(p,1)==97 && ga_ub(p,2)==105 && ga_ub(p,3)==108 && ga_ub(p,4)==45 && ga_ub(p,5)==98 && ga_ub(p,6)==121 && ga_ub(p,7)==116 && ga_ub(p,8)==101 && ga_ub(p,9)==115 && ga_ub(p,10)==0) || (ga_ub(p,0)==119 && ga_ub(p,1)==111 && ga_ub(p,2)==114 && ga_ub(p,3)==100 && ga_ub(p,4)==45 && ga_ub(p,5)==99 && ga_ub(p,6)==111 && ga_ub(p,7)==117 && ga_ub(p,8)==110 && ga_ub(p,9)==116 && ga_ub(p,10)==0) || (ga_ub(p,0)==98 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==54 && ga_ub(p,5)==52 && ga_ub(p,6)==45 && ga_ub(p,7)==101 && ga_ub(p,8)==110 && ga_ub(p,9)==99 && ga_ub(p,10)==111 && ga_ub(p,11)==100 && ga_ub(p,12)==101 && ga_ub(p,13)==0) || (ga_ub(p,0)==98 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==54 && ga_ub(p,5)==52 && ga_ub(p,6)==45 && ga_ub(p,7)==100 && ga_ub(p,8)==101 && ga_ub(p,9)==99 && ga_ub(p,10)==111 && ga_ub(p,11)==100 && ga_ub(p,12)==101 && ga_ub(p,13)==0) || (ga_ub(p,0)==104 && ga_ub(p,1)==101 && ga_ub(p,2)==120 && ga_ub(p,3)==45 && ga_ub(p,4)==101 && ga_ub(p,5)==110 && ga_ub(p,6)==99 && ga_ub(p,7)==111 && ga_ub(p,8)==100 && ga_ub(p,9)==101 && ga_ub(p,10)==0)) ? 1 : 0;

/// Checks whether arg equals sha-verify.
effect(mmap) fn gax_ga_is_sha_verify_cmd(p:int) -> int = ((ga_ub(p,0)==115 && ga_ub(p,1)==104 && ga_ub(p,2)==97 && ga_ub(p,3)==50 && ga_ub(p,4)==53 && ga_ub(p,5)==54 && ga_ub(p,6)==45 && ga_ub(p,7)==118 && ga_ub(p,8)==101 && ga_ub(p,9)==114 && ga_ub(p,10)==105 && ga_ub(p,11)==102 && ga_ub(p,12)==121 && ga_ub(p,13)==0) || (ga_ub(p,0)==118 && ga_ub(p,1)==101 && ga_ub(p,2)==114 && ga_ub(p,3)==105 && ga_ub(p,4)==102 && ga_ub(p,5)==121 && ga_ub(p,6)==45 && ga_ub(p,7)==109 && ga_ub(p,8)==97 && ga_ub(p,9)==110 && ga_ub(p,10)==105 && ga_ub(p,11)==102 && ga_ub(p,12)==101 && ga_ub(p,13)==115 && ga_ub(p,14)==116 && ga_ub(p,15)==0)) ? 1 : 0;

/// Checks whether arg equals release-check.
effect(mmap) fn gax_ga_is_release_check_cmd(p:int) -> int = ((ga_ub(p,0)==114 && ga_ub(p,1)==101 && ga_ub(p,2)==108 && ga_ub(p,3)==101 && ga_ub(p,4)==97 && ga_ub(p,5)==115 && ga_ub(p,6)==101 && ga_ub(p,7)==45 && ga_ub(p,8)==99 && ga_ub(p,9)==104 && ga_ub(p,10)==101 && ga_ub(p,11)==99 && ga_ub(p,12)==107 && ga_ub(p,13)==0)) ? 1 : 0;

/// Checks whether arg equals audit-tree.
effect(mmap) fn gax_ga_is_audit_tree_cmd(p:int) -> int = ((ga_ub(p,0)==97 && ga_ub(p,1)==117 && ga_ub(p,2)==100 && ga_ub(p,3)==105 && ga_ub(p,4)==116 && ga_ub(p,5)==45 && ga_ub(p,6)==116 && ga_ub(p,7)==114 && ga_ub(p,8)==101 && ga_ub(p,9)==101 && ga_ub(p,10)==0)) ? 1 : 0;


/// Forks, execves target binary, and waits for its exit status.
effect(mmap, fs_rw, close, proc, execve, exit_group) fn gax_ga_fork_exec_wait(mem:int, path:int, av:int, sin_fd:int, sout_fd:int, serr_fd:int) -> int =
  let pid = sys_fork() in
  pid == 0 ? (
    let _d0 = sin_fd >= 0 ? sys_dup2(sin_fd, 0) : 0 in let _d1 = sout_fd >= 0 ? sys_dup2(sout_fd, 1) : 0 in
    let _d2 = serr_fd >= 0 ? sys_dup2(serr_fd, 2) : 0 in let _c0 = sin_fd > 2 ? sys_close(sin_fd) : 0 in
    let _c1 = sout_fd > 2 ? sys_close(sout_fd) : 0 in let _c2 = serr_fd > 2 ? sys_close(serr_fd) : 0 in
    let _ex = sys_execve(path, av + ((_d0 + _d1 + _d2 + _c0 + _c1 + _c2) & 0), 0) in
    sys_exit(127 + (_ex & 0))
  ) : (
    pid < 0 ? 127 : (
      let st = mem + 55000 in let _zs = ga_put_u64_le(st, 0, 0) in
      let _w = sys_wait4(pid, st + (_zs & 0), 0, 0) in
      ((ga_get_u64_le(st, 0) >> 8) & 255) + (_w & 0)
    )
  );

/// Runs a child command capturing stdout via pipe2.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_run_capture(mem:int, path:int, av:int, out_buf:int, out_cap:int, rc_slot:int) -> int =
  let pfd = mem + 55040 in let _pr = sys_pipe2(pfd, 0) in
  _pr < 0 ? (let _r = ga_put_u64_le(rc_slot, 0, 127) in 0 + (_r & 0)) : (
    let rfd = ga_get_u64_le(pfd, 0) & 4294967295 in let wfd = (ga_get_u64_le(pfd, 0) >> 32) & 4294967295 in
    let pid = sys_fork() in
    pid == 0 ? (
      let _cr = sys_close(rfd) in let _d1 = sys_dup2(wfd, 1) in
      let _cw = wfd > 2 ? sys_close(wfd) : 0 in let _ex = sys_execve(path, av + ((_cr + _d1 + _cw) & 0), 0) in
      sys_exit(127 + (_ex & 0))
    ) : (
      let _cw = sys_close(wfd) in let nr = sys_read(rfd, out_buf + (_cw & 0), out_cap) in
      let _cr = sys_close(rfd) in let st = mem + 55000 in
      let _zs = ga_put_u64_le(st, 0, 0) in let _w = sys_wait4(pid, st + (_zs & 0), 0, 0) in
      let _rs = ga_put_u64_le(rc_slot, 0, (ga_get_u64_le(st, 0) >> 8) & 255) in
      (nr > 0 ? nr : 0) + ((_cr + _w + _rs) & 0)
    )
  );

/// Builds a repository-relative path into dst.
effect(mmap) fn gax_ga_build_rp(mem:int, root_ptr:int, dst:int, suf:int) -> int =
  let p1 = gax_ga_cat_cstr(mem + 64, dst, 0, root_ptr) in
  gax_ga_cat_cstr(mem + 64, dst, p1, suf);

/// Ensures a CAS-built helper ELF exists and is up to date.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_ensure_cas(mem:int, root_ptr:int, out_bin:int, src_path:int, d1:int, d2:int, d3:int) -> int =
  gax_ga_exists(out_bin) == 1 ? 0 : (
    let _mw = ga_put_u64_le(mem+56800,0,7161113929356619311) + ga_sb(mem+56800,8,104) + ga_sb(mem+56800,9,101) + ga_sb(mem+56800,10,0) + ga_put_u64_le(mem+56832,0,7161113929356619311) + ga_put_u64_le(mem+56832,8,126862113072488) in
    let _mp = gax_ga_build_rp(mem, root_ptr, mem+56864, mem+56800+(_mw&0)) + gax_ga_build_rp(mem, root_ptr, mem+56928, mem+56832) in
    let _mk = sys_mkdirat((0-100), mem+56864+(_mp&0), 493) + sys_mkdirat((0-100), mem+56928, 493) in let seed = mem + 56000 + (_mk & 0) in
    let ssuf = mem + 56500 in
    let _sw = ga_put_u64_le(ssuf,0,8247343761545191983) + ga_put_u64_le(ssuf,8,7310236593828098145) + ga_put_u64_le(ssuf,16,3917909816997995621) + ga_put_u64_le(ssuf,24,439905234484) in
    let _sb = gax_ga_build_rp(mem, root_ptr, seed, ssuf + (_sw & 0)) in
    let _c = ga_put_u64_le(mem + 56600,0,8026308938844876077) + ga_put_u64_le(mem + 56600,8,435610546285) + ga_put_u64_le(mem + 56632,0,8030878204395662637) + ga_put_u64_le(mem + 56632,8,1702125932) + ga_put_u64_le(mem + 56664,0,452790005037) + ga_put_u64_le(mem + 56680,0,7957694959391485229) + ga_sb(mem + 56680,8,115) + ga_sb(mem + 56680,9,0) + ga_sb(mem + 56696,0,48) + ga_sb(mem + 56696,1,0) + ga_put_u64_le(mem + 56712,0,8241987958600838445) + ga_sb(mem + 56712,8,115) + ga_sb(mem + 56712,9,0) + ga_put_u64_le(mem + 56728,0,482737401133) + ga_put_u64_le(mem + 56752,0,7815273878500238383) + ga_sb(mem + 56752,8,108) + ga_sb(mem + 56752,9,0) in
    let av = mem + 57000 in
    let _a = ga_put_u64_le(av,0,seed + ((_sb + _c) & 0)) + ga_put_u64_le(av,8,mem+56600) + ga_put_u64_le(av,16,src_path) + ga_put_u64_le(av,24,out_bin) + ga_put_u64_le(av,32,mem+56632) + ga_put_u64_le(av,40,mem+56664) + ga_put_u64_le(av,48,mem+56680) + ga_put_u64_le(av,56,mem+56696) + ga_put_u64_le(av,64,mem+56712) + ga_put_u64_le(av,72,mem+56696) in
    let i1 = d1 > 0 ? (let _d = ga_put_u64_le(av,80,mem+56728) + ga_put_u64_le(av,88,d1) in 96 + (_d & 0)) : 80 in
    let i2 = d2 > 0 ? (let _d = ga_put_u64_le(av,i1,mem+56728) + ga_put_u64_le(av,i1+8,d2) in i1 + 16 + (_d & 0)) : i1 in
    let i3 = d3 > 0 ? (let _d = ga_put_u64_le(av,i2,mem+56728) + ga_put_u64_le(av,i2+8,d3) in i2 + 16 + (_d & 0)) : i2 in
    let _az = ga_put_u64_le(av, i3, 0) in let dfd = sys_openat((0 - 100), mem + 56752, 131073, 0) in
    let rc = gax_ga_fork_exec_wait(mem, seed, av + ((_a + _az) & 0), (0 - 1), dfd, dfd) in let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
    let _cm = rc == 0 ? sys_chmod(out_bin, 493) : 0 in
    rc + ((_cd + _cm) & 0)
  );

/// Forwards execution directly to a helper ELF via execve.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_exec_pass(mem:int, bin:int, argc:int, base:int, extra1:int) -> int =
  let av = mem + 58000 in let _a0 = ga_put_u64_le(av, 0, bin) in
  let off = extra1 > 0 ? (let _e = ga_put_u64_le(av, 8, extra1) in 2 + (_e & 0)) : 1 in let cnt = argc > base ? (argc - base) : 0 in
  let cap = cnt > 60 ? 60 : cnt in let ctx = mem + 58600 in
  let _pc = ga_put_u64_le(ctx, 0, av) + ga_put_u64_le(ctx, 8, off) + ga_put_u64_le(ctx, 16, base) in
  let _cp = iterate(gax_ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in let _az = ga_put_u64_le(av, (off + cap) * 8, 0) in
  let _ex = sys_execve(bin, av + ((_a0 + _cp + _az) & 0), 0) in
  sys_exit(127 + (_ex & 0));

/// Runs the canon-check subcommand.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_canon_check(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let cnt = argc > base ? (argc - base) : 0 in let bad = iterate(gax_ga_opt_guard_step, cnt, (0 - 1), base) in
  bad >= 0 ? (
    let a = cli_argv_ptr(base + bad) in
    let _w = sys_write(2, "ERR: unknown canon option '", 27) + sys_write(2, a, ga_strlen(mem + 64, a)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,6876556200912314227) + ga_put_u64_le(mem+53500,24,112615740027510) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,7957700431145038695) + ga_put_u64_le(mem+53600,24,7563054) + ga_put_u64_le(mem+53900,0,7596573318853194543) + ga_put_u64_le(mem+53900,8,495652332899) in
    let _b = gax_ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + gax_ga_build_rp(mem, root_ptr, mem+53700, mem+53600) + gax_ga_build_rp(mem, root_ptr, mem+53800, mem+53900) in
    let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, 0, 0) in let pfd = mem + 55040 in
    let _pr = sys_pipe2(pfd, 0) in let rfd = ga_get_u64_le(pfd, 0) & 4294967295 in
    let wfd = (ga_get_u64_le(pfd, 0) >> 32) & 4294967295 in
    let _gw = ga_put_u64_le(mem+54000,0,7955998172649846063) + ga_put_u64_le(mem+54000,8,1953064751) + ga_sb(mem+54032,0,45) + ga_sb(mem+54032,1,67) + ga_sb(mem+54032,2,0) + ga_put_u64_le(mem+54048,0,8315171486951109484) + ga_sb(mem+54048,8,0) in
    let _ga = ga_put_u64_le(mem+54100,0,mem+54000+(_gw&0)) + ga_put_u64_le(mem+54100,8,mem+54032) + ga_put_u64_le(mem+54100,16,root_ptr) + ga_put_u64_le(mem+54100,24,mem+54048) + ga_put_u64_le(mem+54100,32,0) in
    let p1 = sys_fork() in
    p1 == 0 ? (
      let _cr = sys_close(rfd) in let _d1 = sys_dup2(wfd, 1) in
      let _cw = wfd > 2 ? sys_close(wfd) : 0 in let _ex = sys_execve(mem+54000, mem+54100+((_ga+_cr+_d1+_cw)&0), 0) in
      sys_exit(127 + (_ex & 0))
    ) : (
      let _cw = sys_close(wfd) in
      let _tw = ga_put_u64_le(mem+54200,0,8247266795629868385) + ga_sb(mem+54200,8,101) + ga_sb(mem+54200,9,101) + ga_sb(mem+54200,10,0) + ga_sb(mem+54216,0,55) + ga_sb(mem+54216,1,0) + ga_sb(mem+54224,0,51) + ga_sb(mem+54224,1,0) + ga_sb(mem+54232,0,56) + ga_sb(mem+54232,1,0) + ga_sb(mem+54240,0,50) + ga_sb(mem+54240,1,0) + ga_put_u64_le(mem+54248,0,3683121) + ga_put_u64_le(mem+54256,0,3551540) in
      let _ca = ga_put_u64_le(mem+54300,0,mem+53000+(_tw&0)) + ga_put_u64_le(mem+54300,8,mem+54200) + ga_put_u64_le(mem+54300,16,mem+54216) + ga_put_u64_le(mem+54300,24,mem+54224) + ga_put_u64_le(mem+54300,32,mem+54232) + ga_put_u64_le(mem+54300,40,mem+54240) + ga_put_u64_le(mem+54300,48,mem+54248) + ga_put_u64_le(mem+54300,56,mem+54256) + ga_put_u64_le(mem+54300,64,0) in
      let rc2 = gax_ga_fork_exec_wait(mem, mem+53000, mem+54300+(_ca&0), rfd, (0-1), (0-1)) in let _cr = sys_close(rfd) in
      let _w1 = sys_wait4(p1, mem+55008, 0, 0) in
      sys_exit(rc2 + ((_er+_pr+_cw+_cr+_w1)&0))
    )
  );

/// Runs the ci-stats subcommand.
effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group) fn gax_ga_do_ci_stats(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,8386093242581737331) + ga_put_u64_le(mem+53500,24,7380385139331656801) + ga_sb(mem+53500,32,0) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,7017557550616769383) + ga_put_u64_le(mem+53600,24,8315666258748793204) + ga_sb(mem+53600,32,0) + ga_put_u64_le(mem+53800,0,8319381564436605283) + ga_sb(mem+53800,8,0) in
  let _b = gax_ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + gax_ga_build_rp(mem, root_ptr, mem+53700, mem+53600) in
  let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
  gax_ga_exec_gs(mem, root_ptr, mem+53800+(_er&0), argc, base, 1);

/// Formats and writes a decimal integer into buffer dst.
effect(mmap) fn gax_ga_put_dec(dst:int, pos:int, v:int) -> int =
  v >= 100 ? (
    let h = v / 100 in let r = v - (h * 100) in
    let t = r / 10 in let u = r - (t * 10) in
    let _w = ga_sb(dst, pos, 48 + h) + ga_sb(dst, pos + 1, 48 + t) + ga_sb(dst, pos + 2, 48 + u) in
    pos + 3 + (_w & 0)
  ) : (
    v >= 10 ? (
      let t = v / 10 in let u = v - (t * 10) in
      let _w = ga_sb(dst, pos, 48 + t) + ga_sb(dst, pos + 1, 48 + u) in
      pos + 2 + (_w & 0)
    ) : (
      let _w = ga_sb(dst, pos, 48 + (v < 0 ? 0 : v)) in
      pos + 1 + (_w & 0)
    )
  );

/// Runs the replay subcommand.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_replay(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,8083806718266402152) + ga_put_u64_le(mem+53500,16,7886477448070848309) + ga_put_u64_le(mem+53500,24,6873453405170921065) + ga_put_u64_le(mem+53500,32,7290898306097505650) + ga_sb(mem+53500,40,108) + ga_sb(mem+53500,41,102) + ga_sb(mem+53500,42,0) + ga_put_u64_le(mem+53600,0,3851247749658406959) + ga_put_u64_le(mem+53600,8,7596853926513959983) + ga_put_u64_le(mem+53600,16,8227341398852200814) + ga_put_u64_le(mem+53600,24,3850629879773818981) + ga_put_u64_le(mem+53600,32,7596853926513960031) + ga_put_u64_le(mem+53600,40,8241415147687733614) + ga_put_u64_le(mem+53600,48,8315666335823327333) + ga_sb(mem+53600,56,0) in
  let _b = gax_ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + gax_ga_build_rp(mem, root_ptr, mem+53700, mem+53600) in
  let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
  (argc <= base || gax_ga_is_selftest_flag(cli_argv_ptr(base)) == 0) ? gax_ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0) : (
    let _fs = ga_put_u64_le(mem+54000,0,3851247749658406959) + ga_put_u64_le(mem+54000,8,7596853926513959983) + ga_put_u64_le(mem+54000,16,8227341398852200814) + ga_put_u64_le(mem+54000,24,7594810019978965093) + ga_put_u64_le(mem+54000,32,7435288389361169528) + ga_put_u64_le(mem+54000,40,8247321745374342255) + ga_put_u64_le(mem+54000,48,33340990083654497) + ga_put_u64_le(mem+54300,0,3851247749658406959) + ga_put_u64_le(mem+54300,8,7596853926513959983) + ga_put_u64_le(mem+54300,16,8227341398852200814) + ga_put_u64_le(mem+54300,24,7594810019978965093) + ga_put_u64_le(mem+54300,32,7867633953588737144) + ga_put_u64_le(mem+54300,40,8385531418094171253) + ga_put_u64_le(mem+54300,48,8535293461415551346) + ga_sb(mem+54300,56,0) + ga_put_u64_le(mem+54600,0,3851247749658406959) + ga_put_u64_le(mem+54600,8,7596853926513959983) + ga_put_u64_le(mem+54600,16,8227341398852200814) + ga_put_u64_le(mem+54600,24,7594810019978965093) + ga_put_u64_le(mem+54600,32,8372037111854232696) + ga_put_u64_le(mem+54600,40,7234316338069402994) + ga_put_u64_le(mem+54600,48,8371740234839389279) + ga_sb(mem+54600,56,115) + ga_sb(mem+54600,57,118) + ga_sb(mem+54600,58,0) in
    let _fp = gax_ga_build_rp(mem, root_ptr, mem+53800, mem+54000+(_fs&0)) + gax_ga_build_rp(mem, root_ptr, mem+54100, mem+54300) + gax_ga_build_rp(mem, root_ptr, mem+54400, mem+54600) in
    (gax_ga_exists(mem+53800+(_fp&0)) == 0 || gax_ga_exists(mem+54100) == 0 || gax_ga_exists(mem+54400) == 0) ? (
      let _mw = ga_put_u64_le(mem+54800,0,4705223969360270151) + ga_put_u64_le(mem+54800,8,4995695180055273305) + ga_put_u64_le(mem+54800,16,2327315652143830099) + ga_put_u64_le(mem+54800,24,6874584755391916397) + ga_put_u64_le(mem+54800,32,749130761817844070) + ga_sb(mem+54800,40,0) in
      let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + (_w & 0))
    ) : (
      let av = mem + 58000 in
      let _a0 = ga_put_u64_le(av,0,mem+53000) + ga_put_u64_le(av,8,mem+53800) + ga_put_u64_le(av,16,mem+53800) + ga_put_u64_le(av,24,0) in
      let n = gax_ga_run_capture(mem, mem+53000, av+(_a0&0), mem+49152, 2048, mem+55080) in let rc0 = ga_get_u64_le(mem+55080, 0) in
      let _nd = ga_put_u64_le(mem+54700,0,4705223969360262480) + ga_put_u64_le(mem+54700,8,91617043168601) + ga_put_u64_le(mem+56752,0,7815273878500238383) + ga_sb(mem+56752,8,108) + ga_sb(mem+56752,9,0) in
      let _ck = ga_put_u64_le(mem+96,0,mem+49152) + ga_put_u64_le(mem+96,8,mem+54700+(_nd&0)) + ga_put_u64_le(mem+96,24,14) in
      (rc0 != 0 || n < 14 || iterate(gax_ga_contains_outer, n - 13, 0+(_ck&0), mem+96) == 0) ? (
        let _mw = ga_put_u64_le(mem+54800,0,4705223969360270151) + ga_put_u64_le(mem+54800,8,4995695180055273305) + ga_put_u64_le(mem+54800,16,2327315652143830099) + ga_put_u64_le(mem+54800,24,7881139254677237607) + ga_put_u64_le(mem+54800,32,749958689459106665) + ga_sb(mem+54800,40,0) in
        let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + (_w & 0))
      ) : (
        let dfd = sys_openat((0-100), mem+56752, 131073, 0) in
        let mc = gax_ga_fork_exec_wait(mem, mem+53000, av+(ga_put_u64_le(av,16,mem+54100)&0), (0-1), dfd, dfd) in
        let tc = gax_ga_fork_exec_wait(mem, mem+53000, av+(ga_put_u64_le(av,16,mem+54400)&0), (0-1), dfd, dfd) in
        let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
        (mc == 0 || tc == 0) ? (
          let _mw = ga_put_u64_le(mem+54800,0,4705223969360270151) + ga_put_u64_le(mem+54800,8,4995695180055273305) + ga_put_u64_le(mem+54800,16,2327315652143830099) + ga_put_u64_le(mem+54800,24,7311146993653867886) + ga_put_u64_le(mem+54800,32,753072425037029983) + ga_sb(mem+54800,40,0) in
          let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + ((_w+_cd)&0))
        ) : (
          let _p1 = ga_put_u64_le(mem+54800,0,4705223969360270151) + ga_put_u64_le(mem+54800,8,4995695180055273305) + ga_put_u64_le(mem+54800,16,2329296972264854611) + ga_put_u64_le(mem+54800,24,5781898878369165159) + ga_put_u64_le(mem+54800,32,7022366830531662657) + ga_put_u64_le(mem+54800,40,17279316457186676) in
          let l1 = gax_ga_put_dec(mem+54800, 47, mc) in
          let _p2 = ga_put_u64_le(mem+54900,0,8386093307208561696) + ga_put_u64_le(mem+54900,8,67497329910885) in
          let l2 = gax_ga_put_dec(mem+54900, 14, tc) in let _p3 = ga_sb(mem+54900, l2, 59) + ga_sb(mem+54900, l2+1, 32) in
          let _w = sys_write(1, mem+54800+(_p1&0), l1) + sys_write(1, mem+54900+((_p2+_p3)&0), l2+2) in
          sys_exit(0 + ((_w+_cd)&0))
        )
      )
    )
  );

/// Dispatches the run route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_run_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let first = argc > base ? cli_argv_ptr(base) : 0 in let fl = first > 0 ? ga_strlen(mem + 64, first) : 0 in
  (first > 0 && (fl >= 3 && ga_ub(first,fl-3)==46 && ga_ub(first,fl-2)==103 && ga_ub(first,fl-1)==115) && gax_ga_exists(first) == 1) ? gax_ga_do_dx_run(mem, argc, base, root_ptr) : (
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7810191106812043123) + ga_put_u64_le(mem+53500,24,439905234537) + ga_put_u64_le(mem+53600,0,8319398009853145903) + ga_put_u64_le(mem+53600,8,8315665150698156079) + ga_put_u64_le(mem+53600,16,6876562815129446191) + ga_put_u64_le(mem+53600,24,126886997486691) + ga_put_u64_le(mem+53900,0,7310012001352446767) + ga_put_u64_le(mem+53900,8,495652331886) + ga_put_u64_le(mem+54100,0,7596555726667150127) + ga_put_u64_le(mem+54100,8,8391718434515547231) + ga_put_u64_le(mem+54100,16,495652334697) + ga_put_u64_le(mem+54300,0,7311705249259221807) + ga_put_u64_le(mem+54300,8,1936141923) in
    let _b = gax_ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + gax_ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + gax_ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + gax_ga_build_rp(mem,root_ptr,mem+54000,mem+54100) + gax_ga_build_rp(mem,root_ptr,mem+54200,mem+54300) in
    let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, mem+54000, mem+54200) in
    gax_ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0)
  );

/// Dispatches the handoff route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_handoff(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let cnt = argc > base ? (argc - base) : 0 in let bad = iterate(gax_ga_opt_guard_step, cnt, (0 - 1), base) in
  bad >= 0 ? (
    let a = cli_argv_ptr(base + bad) in
    let _w = sys_write(2, "ERR: unknown handoff option '", 29) + sys_write(2, a, ga_strlen(mem + 64, a)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,8386654066593849203) + ga_put_u64_le(mem+53500,24,1718379822) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,7161128497717408615) + ga_put_u64_le(mem+53600,24,1936141940) + ga_put_u64_le(mem+53800,0,7218553816783531309) + ga_put_u64_le(mem+53800,8,126918051589487) in
    let _b = gax_ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + gax_ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    gax_ga_exec_pass(mem, mem+53000+(_er&0), argc, base, mem+53800)
  );

/// Dispatches the evolve route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_evolve_route(mem:int, argc:int, base:int, root_ptr:int, force_apply:int) -> int =
  (force_apply == 1 || (argc > base && gax_ga_is_apply_flag(cli_argv_ptr(base)) == 1)) ? (
    let nb = force_apply == 1 ? base : (base + 1) in
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7311150271066103667) + ga_put_u64_le(mem+53500,24,7380385139365012319) + ga_sb(mem+53500,32,0) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,8533317948257825639) + ga_put_u64_le(mem+53600,24,8315666267287805797) + ga_sb(mem+53600,32,0) in
    let _b = gax_ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + gax_ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    gax_ga_exec_pass(mem, mem+53000+(_er&0), argc, nb, 0)
  ) : (
    let _nw = ga_put_u64_le(mem+53800,0,111559299790437) in
    gax_ga_exec_gs(mem, root_ptr, mem+53800+(_nw&0), argc, base, 1)
  );

/// Dispatches the impact/graph route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_impact_graph(mem:int, argc:int, base:int, root_ptr:int, cmd:int, is_graph:int) -> int =
  let first = argc > base ? cli_argv_ptr(base) : 0 in
  (first > 0 && ga_ub(first, 0) == 45 && gax_ga_is_impact_ok_opt(first) == 0) ? (
    let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, ga_strlen(mem + 64, cmd)) + sys_write(2, " option '", 9) + sys_write(2, first, ga_strlen(mem + 64, first)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let use_imp = ((first > 0 && gax_ga_is_impact_ok_opt(first) == 1) || (is_graph == 1 && first == 0)) ? 1 : 0 in
    let _ws = use_imp == 1 ? (ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,8386654066593849203) + ga_put_u64_le(mem+53500,24,1718379822) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,7161128497717408615) + ga_put_u64_le(mem+53600,24,1936141940)) : (ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7883937546482442099) + ga_put_u64_le(mem+53500,24,7380385139548971376) + ga_sb(mem+53500,32,0) + ga_put_u64_le(mem+53600,0,8319398009853145903) + ga_put_u64_le(mem+53600,8,8315665150698156079) + ga_put_u64_le(mem+53600,16,7021232118410995503) + ga_put_u64_le(mem+53600,24,495652336739)) in
    let _b = gax_ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + gax_ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    gax_ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0)
  );

/// Dispatches the unified route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_unified_route(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7307484473396125555) + ga_put_u64_le(mem+53500,24,439905234532) + ga_put_u64_le(mem+53600,0,8319398009853145903) + ga_put_u64_le(mem+53600,8,8315665150698156079) + ga_put_u64_le(mem+53600,16,7379550914814895919) + ga_put_u64_le(mem+53600,24,126886997157225) + ga_put_u64_le(mem+53900,0,8317981825891136303) + ga_put_u64_le(mem+53900,8,7434710102129519988) + ga_put_u64_le(mem+53900,16,7810136083935735667) + ga_put_u64_le(mem+53900,24,8299979573432710005) + ga_put_u64_le(mem+53900,32,7526464287069593960) + ga_put_u64_le(mem+53900,40,8247621846832591457) + ga_put_u64_le(mem+53900,48,1936141925) + ga_put_u64_le(mem+54100,0,7596573318853194543) + ga_put_u64_le(mem+54100,8,495652332899) in
  let _b = gax_ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + gax_ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + gax_ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + gax_ga_build_rp(mem,root_ptr,mem+54000,mem+54100) in
  let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, mem+54000, 0) in
  gax_ga_exec_pass(mem, mem+53000+(_er&0), argc, base, cmd);

/// Dispatches the release-check route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_release_check(mem:int, root_ptr:int) -> int =
  let _ss = ga_put_u64_le(mem+54500,0,5996038443850289967) + ga_put_u64_le(mem+54500,8,5459285) in
  let _sp = gax_ga_build_rp(mem, root_ptr, mem+54400, mem+54500+(_ss&0)) in
  gax_ga_exists(mem+54400+(_sp&0)) == 0 ? (
    let _w = sys_write(2, "GS_RELEASE_CHECK=FAIL missing=SHA256SUMS\n", 41) in sys_exit(1 + (_w & 0))
  ) : (
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7307484473396125555) + ga_put_u64_le(mem+53500,24,439905234532) + ga_put_u64_le(mem+53600,0,8319398009853145903) + ga_put_u64_le(mem+53600,8,8315665150698156079) + ga_put_u64_le(mem+53600,16,7379550914814895919) + ga_put_u64_le(mem+53600,24,126886997157225) + ga_put_u64_le(mem+53900,0,8317981825891136303) + ga_put_u64_le(mem+53900,8,7434710102129519988) + ga_put_u64_le(mem+53900,16,7810136083935735667) + ga_put_u64_le(mem+53900,24,8299979573432710005) + ga_put_u64_le(mem+53900,32,7526464287069593960) + ga_put_u64_le(mem+53900,40,8247621846832591457) + ga_put_u64_le(mem+53900,48,1936141925) + ga_put_u64_le(mem+54100,0,7596573318853194543) + ga_put_u64_le(mem+54100,8,495652332899) + ga_put_u64_le(mem+54200,0,8515522072533887091) + ga_put_u64_le(mem+54200,8,521409229413) in
    let _b = gax_ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + gax_ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + gax_ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + gax_ga_build_rp(mem,root_ptr,mem+54000,mem+54100) in
    let _er = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, mem+54000, 0) in
    let _a = ga_put_u64_le(mem+58000,0,mem+53000+(_er&0)) + ga_put_u64_le(mem+58000,8,mem+54200) + ga_put_u64_le(mem+58000,16,root_ptr) + ga_put_u64_le(mem+58000,24,mem+54400) + ga_put_u64_le(mem+58000,32,0) in
    let _ex = sys_execve(mem+53000, mem+58000+(_a&0), 0) in
    sys_exit(127 + (_ex & 0))
  );

/// Dispatches the run-sandboxed route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_run_sandboxed(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,8313485983125430131) + ga_put_u64_le(mem+53500,24,7304680735940764517) + ga_put_u64_le(mem+53500,32,7810772726903170668) + ga_put_u64_le(mem+53500,40,28829629450382953) + ga_put_u64_le(mem+53700,0,7435288419375215663) + ga_put_u64_le(mem+53700,8,8299412234289884531) + ga_put_u64_le(mem+53700,16,7435285125134508901) + ga_put_u64_le(mem+53700,24,8313485983125430131) + ga_put_u64_le(mem+53700,32,7304680735940764517) + ga_put_u64_le(mem+53700,40,7810772726903170668) + ga_put_u64_le(mem+53700,48,126886997225065) + ga_put_u64_le(mem+53900,0,7596573318853194543) + ga_put_u64_le(mem+53900,8,495652332899) + ga_put_u64_le(mem+54100,0,7161113929356619311) + ga_put_u64_le(mem+54100,8,7435288371925050728) + ga_put_u64_le(mem+54100,16,8313476010178207603) + ga_put_u64_le(mem+54100,24,7016459164253974113) + ga_put_u64_le(mem+54100,32,7290890626830197092) + ga_sb(mem+54100,40,108) + ga_sb(mem+54100,41,102) + ga_sb(mem+54100,42,0) + ga_put_u64_le(mem+54300,0,7435288419375215663) + ga_put_u64_le(mem+54300,8,8299412234289884531) + ga_put_u64_le(mem+54300,16,7435285125134508901) + ga_put_u64_le(mem+54300,24,8313476010178207603) + ga_put_u64_le(mem+54300,32,7016459164253974113) + ga_put_u64_le(mem+54300,40,7435005814906052964) + ga_sb(mem+54300,48,115) + ga_sb(mem+54300,49,0) + ga_put_u64_le(mem+54400,0,7236828798542312818) + ga_put_u64_le(mem+54400,8,431199121250) in
  let _b = gax_ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + gax_ga_build_rp(mem,root_ptr,mem+53600,mem+53700) + gax_ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + gax_ga_build_rp(mem,root_ptr,mem+54000,mem+54100) + gax_ga_build_rp(mem,root_ptr,mem+54200,mem+54300) in
  let _e = gax_ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53600, mem+53800, 0, 0) + gax_ga_ensure_cas(mem, root_ptr, mem+54000, mem+54200, 0, 0, 0) in
  gax_ga_exec_gs(mem, root_ptr, mem+54400+(_e&0), argc, base, 0);

/// Dispatches the test route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_test_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let a0 = argc > base ? cli_argv_ptr(base) : 0 in let a1 = argc > (base + 1) ? cli_argv_ptr(base + 1) : 0 in
  let tf = (a0 > 0 && (gax_ga_is_json_flag(a0) == 1 || gax_ga_is_tap_flag(a0) == 1)) ? a1 : a0 in
  let tfl = tf > 0 ? ga_strlen(mem + 64, tf) : 0 in
  (tf > 0 && (tfl >= 3 && ga_ub(tf,tfl-3)==46 && ga_ub(tf,tfl-2)==103 && ga_ub(tf,tfl-1)==115)) ? gax_ga_do_dx_test(mem, argc, base, root_ptr) : gax_ga_do_test(mem, argc, base, root_ptr);

/// Executes one smoke-test invocation in dx-smoke.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_smoke_call(mem:int, root_ptr:int, c:int, a1:int, a2:int, expect_rc:int) -> int =
  let ab = cli_argv_ptr(0) in
  let _dw = ga_put_u64_le(mem+53000,0,7521983764486121828) + ga_sb(mem+53000,8,0) + ga_put_u64_le(mem+53032,0,128021959945517) + ga_put_u64_le(mem+56752,0,7815273878500238383) + ga_sb(mem+56752,8,108) + ga_sb(mem+56752,9,0) in
  let av = mem + 58000 in
  let _a = ga_put_u64_le(av,0,ab) + ga_put_u64_le(av,8,mem+53000+(_dw&0)) + ga_put_u64_le(av,16,mem+53032) + ga_put_u64_le(av,24,root_ptr) + ga_put_u64_le(av,32,c) in
  let i1 = a1 > 0 ? (let _x = ga_put_u64_le(av,40,a1) in 48+(_x&0)) : 40 in
  let i2 = a2 > 0 ? (let _x = ga_put_u64_le(av,i1,a2) in i1+8+(_x&0)) : i1 in let _az = ga_put_u64_le(av, i2, 0) in
  let dfd = sys_openat((0-100), mem+56752, 131073, 0) in let rc = gax_ga_fork_exec_wait(mem, ab, av+((_a+_az)&0), (0-1), dfd, dfd) in
  let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
  expect_rc == 999 ? (rc != 0 ? 0 : 1) : (rc == expect_rc ? 0 : 1);

/// Runs the dx-smoke subcommand verifying auxiliary CLI routes.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn gax_ga_do_dx_smoke(mem:int, root_ptr:int) -> int =
  let _hw = ga_put_u64_le(mem+54400,0,123610860105005) + ga_put_u64_le(mem+54432,0,3275090441139268909) + ga_put_u64_le(mem+54432,8,8825217081212496998) + ga_sb(mem+54432,16,0) + ga_put_u64_le(mem+54464,0,461229090915) + ga_put_u64_le(mem+54500,0,7162245557609128751) + ga_put_u64_le(mem+54500,8,130238242517867) + ga_put_u64_le(mem+54700,0,8083239443319369005) + ga_sb(mem+54700,8,121) + ga_sb(mem+54700,9,0) + ga_put_u64_le(mem+54732,0,8083243785765858605) + ga_sb(mem+54732,8,121) + ga_sb(mem+54732,9,0) in
  let _cp = gax_ga_build_rp(mem, root_ptr, mem+54600, mem+54500+(_hw&0)) in
  let _s1 = gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,7824750)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,125823019609956)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,1953719668)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,474315907427)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8319381564436605283) + ga_sb(mem+54800,8,0)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,127970185342313)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,448562033255)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,133480762729846)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,28823076236845416)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,1953393004)&0),mem+54400,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8227360073151832436) + ga_put_u64_le(mem+54800,8,1702131055)&0),mem+54400,0,0) in
  let _s2 = gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,474315907427)&0),mem+54464,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8319381564436605283) + ga_sb(mem+54800,8,0)&0),mem+54700,mem+54600,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8319381564436605283) + ga_sb(mem+54800,8,0)&0),mem+54732,mem+54600,0) in
  let _s3 = gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,125823019609956)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,1953719668)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,474315907427)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8319381564436605283) + ga_sb(mem+54800,8,0)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,127970185342313)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,448562033255)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,133480762729846)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,28823076236845416)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,1953393004)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8227360073151832436) + ga_put_u64_le(mem+54800,8,1702131055)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8316297129382275440) + ga_sb(mem+54800,8,116) + ga_sb(mem+54800,9,0)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8462949990295038320) + ga_sb(mem+54800,8,110) + ga_sb(mem+54800,9,101) + ga_sb(mem+54800,10,0)&0),mem+54432,0,2) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,474315907427)&0),mem+54464,mem+54432,2) in
  let _tw = ga_put_u64_le(mem+54832,0,3275074807475827759) + ga_put_u64_le(mem+54832,8,3850627595019185523) + ga_sb(mem+54832,16,106) + ga_sb(mem+54832,17,0) + ga_put_u64_le(mem+54864,0,3275074807475827759) + ga_put_u64_le(mem+54864,8,3850627595019185523) + ga_put_u64_le(mem+54864,16,126886998191978) + ga_put_u64_le(mem+54896,0,3275074807475827759) + ga_put_u64_le(mem+54896,8,3850627595019185523) + ga_put_u64_le(mem+54896,16,126886998126442) + ga_put_u64_le(mem+54928,0,3275074807475827759) + ga_put_u64_le(mem+54928,8,3850627595019185523) + ga_put_u64_le(mem+54928,16,126886997274474) in
  let _mk = sys_mkdirat((0-100), mem+54832+((_tw+_cp)&0), 493) in
  let _s4 = gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,7824750)&0),(mem+54960+(ga_put_u64_le(mem+54960,0,1953719668)&0)),mem+54864,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,7824750)&0),(mem+54960+(ga_put_u64_le(mem+54960,0,128026154263411)&0)),mem+54896,0) in
  let ffd = sys_openat((0-100), mem+54928, 131649, 420) in
  let _fw = ga_put_u64_le(mem+54960,0,6876549548204912230) + ga_put_u64_le(mem+54960,8,7582505037644521830) + ga_put_u64_le(mem+54960,16,7575122936771212398) + ga_put_u64_le(mem+54960,24,2339664125348574318) + ga_put_u64_le(mem+54960,32,3539898714592132413) + ga_put_u64_le(mem+54960,40,2879797887777312) in
  let _fc = ffd >= 0 ? (sys_write(ffd, mem+54960+(_fw&0), 47) + sys_close(ffd)) : 0 in
  let _s5 = gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,121450705811556)&0),mem+54896,0,0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54864,(mem+54992+(ga_put_u64_le(mem+54992,0,121424956763437)&0)),0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54864,(mem+54992+(ga_put_u64_le(mem+54992,0,482671340845)&0)),0) + gax_ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54928,(mem+54992+(ga_put_u64_le(mem+54992,0,121424956763437)&0)),999) in
  let _cu = sys_unlinkat((0-100),mem+54864,0) + sys_unlinkat((0-100),mem+54896,0) + sys_unlinkat((0-100),mem+54928,0) + sys_unlinkat((0-100),mem+54832,512) in
  (_s1 + _s2 + _s3 + _s4 + _s5) == 0 ? (
    let _mw = ga_put_u64_le(mem+54960,0,4993171805400160324) + ga_put_u64_le(mem+54960,8,11352995352637) in
    let _w = sys_write(1, mem+54960+(_mw&0), 14) in sys_exit(0 + ((_w+_mk+_fc+_cu)&0))
  ) : (
    let _mw = ga_put_u64_le(mem+54960,0,4993171805400160324) + ga_put_u64_le(mem+54960,8,11322762806845) in
    let _w = sys_write(2, mem+54960+(_mw&0), 14) in sys_exit(1 + ((_w+_mk+_fc+_cu)&0))
  );

/// Top-level dispatcher selecting and executing the requested gs_aux route.
effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group) fn gax_ga_do_dispatch(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let hb = mem + 12368 in let _hw = ga_sb(hb,0,104) + ga_sb(hb,1,101) + ga_sb(hb,2,108) + ga_sb(hb,3,112) + ga_sb(hb,4,0) in
    gax_ga_exec_gs(mem, root_ptr, hb + (_hw & 0), argc, base, 0)
  ) : (
    let cmd = cli_argv_ptr(base) in let abase = base + 1 in
    (argc > abase && gax_ga_is_help_skip(cmd) == 0 && gax_ga_is_help_flag(cli_argv_ptr(abase)) == 1) ? (
      let _w = sys_write(1, "Usage: scripts/gs ", 18) + sys_write(1, cmd, ga_strlen(mem + 64, cmd)) + sys_write(1, " [options]\n", 11) in
      sys_exit(0 + (_w & 0))
    ) :
    gax_ga_is_help_cmd(cmd) == 1 ? (
      let hb = mem + 12368 in let _hw = ga_sb(hb,0,104) + ga_sb(hb,1,101) + ga_sb(hb,2,108) + ga_sb(hb,3,112) + ga_sb(hb,4,0) in
      gax_ga_exec_gs(mem, root_ptr, hb + (_hw & 0), argc, argc, 0)
    ) :
    gax_ga_is_gs_no_root(cmd) == 1 ? gax_ga_exec_gs(mem, root_ptr, cmd, argc, abase, 0) :
    gax_ga_is_doctor_cmd(cmd) == 1 ? (
      (argc > abase && ga_ub(cli_argv_ptr(abase), 0) == 45 && gax_ga_is_doctor_ok(cli_argv_ptr(abase)) == 0) ? (
        let a = cli_argv_ptr(abase) in
        let _w = sys_write(2, "ERR: unknown doctor option '", 28) + sys_write(2, a, ga_strlen(mem + 64, a)) + sys_write(2, "'\n", 2) in
        sys_exit(2 + (_w & 0))
      ) : gax_ga_exec_gs(mem, root_ptr, cmd, argc, abase, 1)
    ) :
    (gax_ga_is_gs_root_a(cmd) == 1 || gax_ga_is_gs_root_b(cmd) == 1) ? gax_ga_exec_gs(mem, root_ptr, cmd, argc, abase, 1) :
    gax_ga_is_ci_stats(cmd) == 1 ? gax_ga_do_ci_stats(mem, argc, abase, root_ptr) :
    gax_ga_is_apps_cmd(cmd) == 1 ? gax_ga_exec_seed(mem, root_ptr, cmd, argc, abase, 1) :
    gax_ga_is_pins_cmd(cmd) == 1 ? (
      let cnt = argc > abase ? (argc - abase) : 0 in let bad = iterate(gax_ga_opt_guard_step, cnt, (0 - 1), abase) in
      bad >= 0 ? (
        let a = cli_argv_ptr(abase + bad) in
        let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, ga_strlen(mem + 64, cmd)) + sys_write(2, " option '", 9) + sys_write(2, a, ga_strlen(mem + 64, a)) + sys_write(2, "'\n", 2) in
        sys_exit(2 + (_w & 0))
      ) : gax_ga_exec_seed(mem, root_ptr, cmd, argc, abase, 0)
    ) :
    (gax_ga_is_seed_a(cmd) == 1 || gax_ga_is_seed_b(cmd) == 1) ? gax_ga_exec_seed(mem, root_ptr, cmd, argc, abase, 0) :
    gax_ga_is_canon(cmd) == 1 ? (
      (argc > abase && gax_ga_is_canon_sub_check(cli_argv_ptr(abase)) == 1) ? gax_ga_do_canon_check(mem, argc, abase + 1, root_ptr) : gax_ga_do_canon(mem, argc, abase, root_ptr)
    ) :
    gax_ga_is_test(cmd) == 1 ? gax_ga_do_test_route(mem, argc, abase, root_ptr) :
    gax_ga_is_run_cmd(cmd) == 1 ? gax_ga_do_run_route(mem, argc, abase, root_ptr) :
    gax_ga_is_replay_cmd(cmd) == 1 ? gax_ga_do_replay(mem, argc, abase, root_ptr) :
    gax_ga_is_dx_smoke_cmd(cmd) == 1 ? gax_ga_do_dx_smoke(mem, root_ptr) :
    gax_ga_is_run_sb_cmd(cmd) == 1 ? gax_ga_do_run_sandboxed(mem, argc, abase, root_ptr) :
    gax_ga_is_handoff_cmd(cmd) == 1 ? gax_ga_do_handoff(mem, argc, abase, root_ptr) :
    gax_ga_is_evolve_cmd(cmd) == 1 ? gax_ga_do_evolve_route(mem, argc, abase, root_ptr, 0) :
    gax_ga_is_evolve_apply_cmd(cmd) == 1 ? gax_ga_do_evolve_route(mem, argc, abase, root_ptr, 1) :
    gax_ga_is_impact_cmd(cmd) == 1 ? gax_ga_do_impact_graph(mem, argc, abase, root_ptr, cmd, 0) :
    gax_ga_is_graph_cmd(cmd) == 1 ? gax_ga_do_impact_graph(mem, argc, abase, root_ptr, cmd, 1) :
    (gax_ga_is_unified_a(cmd) == 1 || gax_ga_is_unified_b(cmd) == 1) ? gax_ga_do_unified_route(mem, argc, abase, root_ptr, cmd) :
    gax_ga_is_sha_verify_cmd(cmd) == 1 ? (
      let _sv = ga_put_u64_le(mem+54200,0,8515522072533887091) + ga_put_u64_le(mem+54200,8,521409229413) in
      gax_ga_do_unified_route(mem, argc, abase, root_ptr, mem+54200+(_sv&0))
    ) :
    gax_ga_is_release_check_cmd(cmd) == 1 ? gax_ga_do_release_check(mem, root_ptr) :
    gax_ga_is_check(cmd) == 1 ? ga_do_check(mem, argc, abase, root_ptr) :
    (gax_ga_is_lint(cmd) == 1 || gax_ga_is_audit_tree_cmd(cmd) == 1 || gax_ga_is_audit_tmp(cmd) == 1 || gax_ga_is_exec_det(cmd) == 1) ? gax_ga_do_lint(mem, argc, abase, root_ptr, cmd) :
    gax_ga_is_target_route(cmd) == 1 ? gax_ga_do_target_route(mem, argc, abase, root_ptr) :
    gax_ga_is_infer_abi(cmd) == 1 ? gax_ga_do_infer_abi(mem, argc, abase) :
    gax_ga_is_dx_run(cmd) == 1 ? gax_ga_do_dx_run(mem, argc, abase, root_ptr) :
    gax_ga_is_dx_test(cmd) == 1 ? gax_ga_do_dx_test(mem, argc, abase, root_ptr) :
    gax_ga_is_opt_guard(cmd) == 1 ? gax_ga_do_opt_guard(mem, argc, abase) :
    (
      let _w = sys_write(2, "Unknown command: ", 17) + sys_write(2, cmd, ga_strlen(mem + 64, cmd)) + sys_write(2, "\n", 1) in
      sys_exit(2 + (_w & 0))
    )
  );

/// Entry point for the pure-GS zero-libc auxiliary CLI router (gs_aux).
effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group) fn main(_argc0:int) -> int =
  let argc = cli_argc() in let mem = sys_mmap_rw(65536) in
  let def_root = (let _u = ga_sb(mem + 600, 0, 46) + ga_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
  argc < 2 ? gax_ga_do_dispatch(mem, argc, 1, def_root) : (
    let cmd = cli_argv_ptr(1) in let has_root = (argc >= 4 && gax_ga_is_root(cli_argv_ptr(2)) == 1) ? 1 : 0 in
    let base = has_root == 1 ? 4 : 2 in let root_ptr = has_root == 1 ? cli_argv_ptr(3) : def_root in
    gax_ga_is_dispatch(cmd) == 1 ? gax_ga_do_dispatch(mem, argc, base, root_ptr) :
    (gax_ga_is_root(cmd) == 1 && argc >= 3) ? gax_ga_do_dispatch(mem, argc, 3, cli_argv_ptr(2)) :
    gax_ga_is_check(cmd) == 1 ? ga_do_check(mem, argc, base, root_ptr) :
    (gax_ga_is_lint(cmd) == 1 || gax_ga_is_audit_tree(cmd) == 1 || gax_ga_is_audit_tmp(cmd) == 1 || gax_ga_is_exec_det(cmd) == 1) ? gax_ga_do_lint(mem, argc, base, root_ptr, cmd) :
    gax_ga_is_canon(cmd) == 1 ? (
      (argc > base && gax_ga_is_canon_sub_check(cli_argv_ptr(base)) == 1) ? gax_ga_do_canon_check(mem, argc, base + 1, root_ptr) : gax_ga_do_canon(mem, argc, base, root_ptr)
    ) :
    gax_ga_is_target_route(cmd) == 1 ? gax_ga_do_target_route(mem, argc, base, root_ptr) :
    gax_ga_is_test(cmd) == 1 ? gax_ga_do_test(mem, argc, base, root_ptr) :
    gax_ga_is_infer_abi(cmd) == 1 ? gax_ga_do_infer_abi(mem, argc, base) :
    gax_ga_is_dx_run(cmd) == 1 ? gax_ga_do_dx_run(mem, argc, base, root_ptr) :
    gax_ga_is_dx_test(cmd) == 1 ? gax_ga_do_dx_test(mem, argc, base, root_ptr) :
    gax_ga_is_opt_guard(cmd) == 1 ? gax_ga_do_opt_guard(mem, argc, base) :
    gax_ga_do_dispatch(mem, argc, 1, def_root)
  );
