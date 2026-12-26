// std/kit_selftest.gs — Standalone pure-GS zero-libc self-test for std/kit (Layer 2).
// Every side-effectful step is chained via (_tok & 0) so the compiler DCE preserves execution order.
import std/kit
import std/kit

effect(mmap)
fn p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b + (_0 & 0), o + 1, c1) in
  o + 2 + (_1 & 0);

effect(mmap)
fn ks_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int = p2(b, p2(b, o, c0, c1), c2, c3);

effect(mmap)
fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  ks_p4(b, ks_p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
fn pz(b:int, o:int) -> int = let _0 = ksb(b, o, 0) in o + 1 + (_0 & 0);

effect(mmap)
fn pjoin(dst:int, dir:int, suf:int, scr:int) -> int =
  let o1 = k_put_cstr(dst, 0, dir, 0, scr) in
  let _s = ksb(dst, o1, 47) in
  let o2 = k_put_cstr(dst + (_s & 0), o1 + 1, suf, 0, scr) in
  let _z = ksb(dst, o2, 0) in
  o2 + (_z & 0);

// --- 1. Arena, Slice, StrBuf & Args ---
effect(write,mmap)
fn t_arena_args(st:int, out:int, a:int, scr:int) -> int =
  let nm = arena_alloc(a, 16) in
  let k0 = pz(nm, ks_p4(nm, 0, 97, 114, 101, 110)) in
  let sbuf = arena_alloc(a + (k0 & 0), 64) in
  let sbh = arena_alloc(a, 32) in
  let k1 = sb_init(sbh, sbuf, 64) in
  let k2 = sb_push_byte(sbh + (k1 & 0), 71) in
  let k3 = sb_push_byte(sbh + (k2 & 0), 83) in
  let a1 = assert_eq(st + (k3 & 0), out, sb_len(sbh), 2, nm) in
  let acp = arena_alloc(a + (a1 & 0), 16) in
  let _cp = arena_copy(acp, sbuf, 2) in
  let a1b = assert_str_eq(st + (_cp & 0), out, sbuf, acp, 2, nm) in
  let a1c = assert_eq(st + (a1b & 0), out, arena_used(a) > 32 ? 1 : 0, 1, nm) in
  let a1d = assert_eq(st + (a1c & 0), out, arena_hwm(a) >= arena_used(a) ? 1 : 0, 1, nm) in
  // args: "p\0--json\0--runs\010\0"
  let t = arena_alloc(a + (a1d & 0), 64) in
  let _p0 = ksb(t, 0, 112) in
  let o0 = pz(t, 1 + (_p0 & 0)) in
  let o1 = pz(t, p2(t, ks_p4(t, o0, 45, 45, 106, 115), 111, 110)) in
  let o2 = pz(t, p2(t, ks_p4(t, o1, 45, 45, 114, 117), 110, 115)) in
  let end = pz(t, p2(t, o2, 49, 48)) in
  let fj = arena_alloc(a + (end & 0), 16) in
  let k4 = pz(fj, p2(fj, ks_p4(fj, 0, 45, 45, 106, 115), 111, 110)) in
  let fr = arena_alloc(a + (k4 & 0), 16) in
  let k5 = pz(fr, p2(fr, ks_p4(fr, 0, 45, 45, 114, 117), 110, 115)) in
  let fnm = arena_alloc(a + (k5 & 0), 16) in
  let k6 = pz(fnm, ks_p4(fnm, 0, 97, 114, 103, 115)) in
  let a2 = assert_eq(st + (k6 & 0), out, arg_has(t, end, 4, fj, scr), 1, fnm) in
  let a3 = assert_eq(st + (a2 & 0), out, arg_i64(t, end, 4, fr, 99, scr), 10, fnm) in
  let fno = arena_alloc(a + (a3 & 0), 16) in
  let kno = pz(fno, ks_p4(fno, 0, 45, 45, 110, 111)) in
  let fnm2 = arena_alloc(a + (kno & 0), 16) in
  let knm2 = pz(fnm2, ks_p4(fnm2, 0, 97, 114, 95, 101)) in
  let a4 = assert_eq(st + (knm2 & 0), out, arg_has(t, end, 0, fj, scr), 0, fnm2) in
  let a5 = assert_eq(st + (a4 & 0), out, arg_i64(t, end, 0, fr, 77, scr), 77, fnm2) in
  let a6 = assert_eq(st + (a5 & 0), out, arg_has(t, end, 4, fno, scr), 0, fnm2) in
  let t2 = arena_alloc(a + (a6 & 0), 32) in
  let _t2p = ksb(t2, 0, 112) in
  let t2o = pz(t2, 1 + (_t2p & 0)) in
  let t2e = pz(t2, p2(t2, ks_p4(t2, t2o, 45, 45, 114, 117), 110, 115)) in
  let a7 = assert_eq(st + (t2e & 0), out, arg_i64(t2, t2e, 2, fr, 55, scr), 55, fnm2) in
  assert_eq(st + (a7 & 0), out, arg_str(t, end, 4, fno, fnm, scr), fnm, fnm2);

// --- 2. fs_io (+ '..' reject, symlink O_NOFOLLOW, atomic write, mkdtemp, list_dir, flock, rm_rf) ---
effect(openat,read,write,fsync,rename,mkdirat,unlinkat,fstat,close,proc,mmap,exit_group)
fn t_fs_flock(st:int, out:int, a:int, scr:int, dir:int) -> int =
  let bad = arena_alloc(a, 32) in
  let k0 = pz(bad, p8(bad, 0, 47, 116, 109, 112, 47, 46, 46, 47)) in
  let nm = arena_alloc(a + (k0 & 0), 16) in
  let k1 = pz(nm, ks_p4(nm, 0, 102, 115, 95, 100)) in
  let a1 = assert_rc(st + (k1 & 0), out, fs_open_ro_nf(bad, scr), 0 - 22, nm) in
  let pfx = arena_alloc(a + (a1 & 0), 32) in
  let k2 = pz(pfx, ks_p4(pfx, p8(pfx, 0, 47, 116, 109, 112, 47, 107, 105, 116), 45, 116, 45, 0)) in
  let mk = fs_mkdtemp(pfx, dir, scr + (k2 & 0)) in
  let k3 = pz(nm, ks_p4(nm, 0, 102, 115, 95, 109)) in
  let a2 = assert_rc(st + (k3 & 0), out, mk, 0, nm) in
  let stmp = arena_alloc(a + (a2 & 0), 16) in
  let kt = pz(stmp, ks_p4(stmp, 0, 116, 46, 116, 109)) in
  let sdst = arena_alloc(a + (kt & 0), 16) in
  let kd = pz(sdst, ks_p4(sdst, 0, 102, 46, 100, 97)) in
  let ssym = arena_alloc(a + (kd & 0), 16) in
  let ks = pz(ssym, ks_p4(ssym, 0, 115, 121, 109, 0)) in
  let slk = arena_alloc(a + (ks & 0), 16) in
  let kl = pz(slk, p2(slk, 0, 108, 107)) in
  let tmpp = arena_alloc(a + (kl & 0), 128) in
  let j1 = pjoin(tmpp, dir, stmp, scr) in
  let dstp = arena_alloc(a + (j1 & 0), 128) in
  let j2 = pjoin(dstp, dir, sdst, scr) in
  let symp = arena_alloc(a + (j2 & 0), 128) in
  let j3 = pjoin(symp, dir, ssym, scr) in
  let lkp = arena_alloc(a + (j3 & 0), 128) in
  let j4 = pjoin(lkp, dir, slk, scr) in
  let pay = arena_alloc(a + (j4 & 0), 16) in
  let ky = ks_p4(pay, 0, 75, 73, 84, 50) in
  let aw = fs_write_atomic(dir, tmpp, dstp, pay, 4, 384, scr + (ky & 0)) in
  let k4 = pz(nm, ks_p4(nm, 0, 102, 115, 95, 97)) in
  let a3 = assert_rc(st + (k4 & 0), out, aw, 0, nm) in
  let rbuf = arena_alloc(a + (a3 & 0), 32) in
  let rn = fs_read_all(dstp, rbuf, 32, scr) in
  let a4 = assert_eq(st, out, rn, 4, nm) in
  let a5 = assert_str_eq(st + (a4 & 0), out, pay, rbuf, 4, nm) in
  let snop = arena_alloc(a + (a5 & 0), 16) in
  let knp = pz(snop, ks_p4(snop, 0, 110, 111, 112, 101)) in
  let nopp = arena_alloc(a + (knp & 0), 128) in
  let jnp = pjoin(nopp, dir, snop, scr) in
  let kn1 = pz(nm, ks_p4(nm, 0, 102, 115, 95, 101)) in
  let ae0 = assert_rc(st + ((jnp + kn1) & 0), out, fs_read_all(nopp, rbuf, 32, scr), 0 - 2, nm) in
  let pay2 = arena_alloc(a + (ae0 & 0), 16) in
  let ky2 = ks_p4(pay2, 0, 75, 73, 84, 51) in
  let aw2 = fs_write_atomic(dir, tmpp, dstp, pay2, 4, 384, scr + (ky2 & 0)) in
  let ko1 = pz(nm, ks_p4(nm, 0, 102, 115, 95, 111)) in
  let ao1 = assert_rc(st + (ko1 & 0), out, aw2, 0, nm) in
  let rn2 = fs_read_all(dstp, rbuf, 32, scr + (ao1 & 0)) in
  let ao2 = assert_eq(st, out, rn2, 4, nm) in
  let ao3 = assert_str_eq(st + (ao2 & 0), out, pay2, rbuf, 4, nm) in
  let sl = fs_symlink(dstp + (ao3 & 0), symp) in
  let k5 = pz(nm, ks_p4(nm, 0, 102, 115, 95, 110)) in
  let a6 = assert_rc(st + ((sl + k5 + a5) & 0), out, fs_open_ro_nf(symp, scr), 0 - 40, nm) in
  let dents = arena_alloc(a + (a6 & 0), 512) in
  let dn = fs_list_dir(dir, dents, 512, scr) in
  let k6 = pz(nm, ks_p4(nm, 0, 102, 115, 95, 108)) in
  let a7 = assert_eq(st + (k6 & 0), out, dn > 0 ? 1 : 0, 1, nm) in
  let fd = fs_flock_open(lkp, scr + (a7 & 0)) in
  let l1 = fs_flock(fd, 6) in
  let k7 = pz(nm, ks_p4(nm, 0, 102, 108, 107, 0)) in
  let af0 = assert_rc(st + (k7 & 0), out, l1, 0, nm) in
  let pid = k_fx_fork() in
  pid == 0 ?
    let cfd = fs_flock_open(lkp, scr) in
    let cl = fs_flock(cfd, 6) in
    let cc = k_fx_close(cfd + (cl & 0)) in
    k_fx_exit((cl < 0 ? 42 : 99) + (cc & 0)) :
    let wst = arena_alloc(a + (af0 & 0), 16) in
    let _w = k_fx_wait4(pid, wst, 0) in
    let af1 = assert_eq(st + (_w & 0), out, exec_decode_status(k_get_u32_le(wst, 0)), 42, nm) in
    let _lu = fs_flock(fd + (af1 & 0), 8) in
    let _lc = k_fx_close(fd + (_lu & 0)) in
    let rm = fs_rm_rf(dir, dents, 512, scr + (_lc & 0)) in
    assert_rc(st, out, rm, 0, nm);

// --- 3. json_io & hash_io ---
effect(write,mmap)
fn t_json_hash(st:int, out:int, a:int, scr:int, ctx:int) -> int =
  let jbuf = arena_alloc(a, 128) in
  let sbh = arena_alloc(a, 32) in
  let k0 = sb_init(sbh, jbuf, 128) in
  let k1 = arena_alloc(a + (k0 & 0), 16) in
  let z1 = pz(k1, p2(k1, 0, 105, 100)) in
  let k2 = arena_alloc(a + (z1 & 0), 16) in
  let z2 = pz(k2, p2(k2, 0, 111, 107)) in
  let vs = arena_alloc(a + (z2 & 0), 16) in
  let zv = pz(vs, p2(vs, 0, 104, 105)) in
  let w0 = jw_obj_open(sbh + (zv & 0)) in
  let w1 = jw_kv_i64(sbh + (w0 & 0), k1, 42, scr) in
  let w2 = jw_comma(sbh + (w1 & 0)) in
  let w3 = jw_kv_str(sbh + (w2 & 0), k2, vs, scr) in
  let w4 = jw_obj_close(sbh + (w3 & 0)) in
  let sl = arena_alloc(a + (w4 & 0), 16) in
  let sm = slice_make(sl, sb_ptr(sbh), sb_len(sbh)) in
  let nm = arena_alloc(a + (sm & 0), 16) in
  let zn = pz(nm, ks_p4(nm, 0, 106, 115, 111, 110)) in
  let a1 = assert_eq(st + (zn & 0), out, json_get_i64(sl, k1, scr), 42, nm) in
  let sres = arena_alloc(a + (a1 & 0), 16) in
  let a2 = assert_eq(st, out, json_get_str(sl, k2, sres, 16, scr), 2, nm) in
  let a3 = assert_str_eq(st + (a2 & 0), out, sres, vs, 2, nm) in
  let kmiss = arena_alloc(a + (a3 & 0), 16) in
  let zkm = pz(kmiss, p2(kmiss, 0, 110, 111)) in
  let jn1 = pz(nm, ks_p4(nm, 0, 106, 95, 110, 102)) in
  let aj1 = assert_rc(st + ((zkm + jn1) & 0), out, json_get_str(sl, kmiss, sres, 16, scr), 0 - 1, nm) in
  let _ji = json_get_i64(sl, kmiss, scr + (aj1 & 0)) in
  let aj2 = assert_eq(st + (_ji & 0), out, k_get_u32_le(scr, 28), 0, nm) in
  let jbad = arena_alloc(a + (aj2 & 0), 16) in
  let jb0 = p8(jbad, 0, 123, 34, 111, 107, 34, 58, 34, 104) in
  let jb1 = ksb(jbad, jb0, 105) in
  let bsl = arena_alloc(a + (jb1 & 0), 16) in
  let _bsm = slice_make(bsl, jbad, 9) in
  let jn2 = pz(nm, ks_p4(nm, 0, 106, 95, 98, 100)) in
  let aj3 = assert_rc(st + ((_bsm + jn2) & 0), out, json_get_str(bsl, k2, sres, 16, scr), 0 - 1, nm) in
  let jn3 = pz(nm, ks_p4(nm, 0, 106, 95, 111, 118)) in
  let aj4 = assert_rc(st + ((aj3 + jn3) & 0), out, json_get_str(sl, k2, sres, 1, scr), 0 - 1, nm) in
  let abc = arena_alloc(a + (aj4 & 0), 16) in
  let _ab = ksb(abc, p2(abc, 0, 97, 98), 99) in
  let asl = arena_alloc(a + (_ab & 0), 16) in
  let _asm = slice_make(asl, abc, 3) in
  let _hx = sha256_bytes(ctx + (_asm & 0), asl) in
  let exp = arena_alloc(a + (_hx & 0), 72) in
  let e0 = p8(exp, 0, 98, 97, 55, 56, 49, 54, 98, 102) in
  let e1 = p8(exp, e0, 56, 102, 48, 49, 99, 102, 101, 97) in
  let e2 = p8(exp, e1, 52, 49, 52, 49, 52, 48, 100, 101) in
  let e3 = p8(exp, e2, 53, 100, 97, 101, 50, 50, 50, 51) in
  let e4 = p8(exp, e3, 98, 48, 48, 51, 54, 49, 97, 51) in
  let e5 = p8(exp, e4, 57, 54, 49, 55, 55, 97, 57, 99) in
  let e6 = p8(exp, e5, 98, 52, 49, 48, 102, 102, 54, 49) in
  let e7 = p8(exp, e6, 102, 50, 48, 48, 49, 53, 97, 100) in
  let nh = pz(nm, ks_p4(nm, 0, 115, 104, 97, 50)) in
  let a4 = assert_sha256(st + ((e7 + nh) & 0), out, ctx, exp, nm) in
  let _tm = ksb(abc, 2, 100) in
  let _hx2 = sha256_bytes(ctx + ((a4 + _tm) & 0), asl) in
  let a5 = assert_eq(st + (_hx2 & 0), out, sha256_eq_hex(ctx, exp, scr), 0, nm) in
  let esl = arena_alloc(a + (a5 & 0), 16) in
  let _esm = slice_make(esl, abc, 0) in
  let _hxe = sha256_bytes(ctx + (_esm & 0), esl) in
  let ee0 = p8(exp, 0, 101, 51, 98, 48, 99, 52, 52, 50) in
  let ee1 = p8(exp, ee0, 57, 56, 102, 99, 49, 99, 49, 52) in
  let ee2 = p8(exp, ee1, 57, 97, 102, 98, 102, 52, 99, 56) in
  let ee3 = p8(exp, ee2, 57, 57, 54, 102, 98, 57, 50, 52) in
  let ee4 = p8(exp, ee3, 50, 55, 97, 101, 52, 49, 101, 52) in
  let ee5 = p8(exp, ee4, 54, 52, 57, 98, 57, 51, 52, 99) in
  let ee6 = p8(exp, ee5, 97, 52, 57, 53, 57, 57, 49, 98) in
  let ee7 = p8(exp, ee6, 55, 56, 53, 50, 98, 56, 53, 53) in
  let nhe = pz(nm, ks_p4(nm, 0, 115, 104, 95, 101)) in
  let a6 = assert_sha256(st + ((_hxe + ee7 + nhe) & 0), out, ctx, exp, nm) in
  let mb = arena_alloc(a + (a6 & 0), 64) in
  let m0 = p8(mb, 0, 97, 98, 99, 100, 98, 99, 100, 101) in
  let m1 = p8(mb, m0, 99, 100, 101, 102, 100, 101, 102, 103) in
  let m2 = p8(mb, m1, 101, 102, 103, 104, 102, 103, 104, 105) in
  let m3 = p8(mb, m2, 103, 104, 105, 106, 104, 105, 106, 107) in
  let m4 = p8(mb, m3, 105, 106, 107, 108, 106, 107, 108, 109) in
  let m5 = p8(mb, m4, 107, 108, 109, 110, 108, 109, 110, 111) in
  let m6 = p8(mb, m5, 109, 110, 111, 112, 110, 111, 112, 113) in
  let msl = arena_alloc(a + (m6 & 0), 16) in
  let _msm = slice_make(msl, mb, 56) in
  let _hxm = sha256_bytes(ctx + (_msm & 0), msl) in
  let em0 = p8(exp, 0, 50, 52, 56, 100, 54, 97, 54, 49) in
  let em1 = p8(exp, em0, 100, 50, 48, 54, 51, 56, 98, 56) in
  let em2 = p8(exp, em1, 101, 53, 99, 48, 50, 54, 57, 51) in
  let em3 = p8(exp, em2, 48, 99, 51, 101, 54, 48, 51, 57) in
  let em4 = p8(exp, em3, 97, 51, 51, 99, 101, 52, 53, 57) in
  let em5 = p8(exp, em4, 54, 52, 102, 102, 50, 49, 54, 55) in
  let em6 = p8(exp, em5, 102, 54, 101, 99, 101, 100, 100, 52) in
  let em7 = p8(exp, em6, 49, 57, 100, 98, 48, 54, 99, 49) in
  let nhm = pz(nm, ks_p4(nm, 0, 115, 104, 95, 109)) in
  let a7 = assert_sha256(st + ((_hxm + em7 + nhm) & 0), out, ctx, exp, nm) in
  let _tm2 = ksb(mb, 55, 114) in
  let _hxm2 = sha256_bytes(ctx + ((a7 + _tm2) & 0), msl) in
  assert_eq(st + (_hxm2 & 0), out, sha256_eq_hex(ctx, exp, scr), 0, nm);

// --- 4. exec_capture (env={} + timeout SIGKILL) & bench_ns ---
effect(proc,read,write,close,kill,nanosleep,clock_gettime,mmap,exit_group)
fn t_exec_bench(st:int, out:int, a:int) -> int =
  let prog = arena_alloc(a, 16) in
  let zp = pz(prog, p2(prog, p8(prog, 0, 47, 98, 105, 110, 47, 101, 99, 104), 111, 0)) in
  let a1 = arena_alloc(a + (zp & 0), 8) in
  let zg = pz(a1, p2(a1, 0, 72, 73)) in
  let av = arena_alloc(a + (zg & 0), 32) in
  let v0 = k_put_u64_le(av, 0, prog) in
  let v1 = k_put_u64_le(av, 8, a1) in
  let v2 = k_put_u64_le(av, 16, 0) in
  let wrk = arena_alloc(a + ((v0+v1+v2) & 0), 160) in
  let res = arena_alloc(a, 32) in
  let ob = arena_alloc(a, 64) in
  let eb = arena_alloc(a, 64) in
  let ts = arena_alloc(a, 16) in
  let t0 = bench_ns(ts) in
  let rc = exec_capture(prog, av, wrk, res, ob, 64, eb, 64, 2000) in
  let t1 = bench_ns(ts + (rc & 0)) in
  let nm = arena_alloc(a, 16) in
  let zn = pz(nm, ks_p4(nm, 0, 101, 120, 101, 99)) in
  let c1 = assert_rc(st + (zn & 0), out, rc, 0, nm) in
  let c2 = assert_eq(st + (c1 & 0), out, k_get_u32_le(res, 8) >= 2 ? 1 : 0, 1, nm) in
  let c2b = assert_eq(st + (c2 & 0), out, k_get_u32_le(res, 4), 0, nm) in
  let c2c = assert_eq(st + (c2b & 0), out, (kb(ob, 0) == 72 && kb(ob, 1) == 73) ? 1 : 0, 1, nm) in
  let c3 = assert_eq(st + (c2c & 0), out, t1 >= t0 ? 1 : 0, 1, nm) in
  let sp = arena_alloc(a + (c3 & 0), 16) in
  let zs = pz(sp, p2(sp, p8(sp, 0, 47, 98, 105, 110, 47, 115, 108, 101), 101, 112)) in
  let sa = arena_alloc(a + (zs & 0), 8) in
  let zsa = pz(sa, ksb(sa, 0, 53)) in
  let sav = arena_alloc(a + (zsa & 0), 32) in
  let sv0 = k_put_u64_le(sav, 0, sp) in
  let sv1 = k_put_u64_le(sav, 8, sa) in
  let sv2 = k_put_u64_le(sav, 16, 0) in
  let znt = pz(nm, ks_p4(nm, 0, 116, 105, 109, 101)) in
  let rc2 = exec_capture(sp, sav, wrk + ((sv0+sv1+sv2+znt) & 0), res, ob, 64, eb, 64, 100) in
  let c4 = assert_rc(st, out, rc2, 0 - 999, nm) in
  let c5 = assert_eq(st + (c4 & 0), out, k_get_u32_le(res, 4), 1, nm) in
  let fp = arena_alloc(a + (c5 & 0), 16) in
  let zf = pz(fp, p2(fp, p8(fp, 0, 47, 98, 105, 110, 47, 102, 97, 108), 115, 101)) in
  let fav = arena_alloc(a + (zf & 0), 16) in
  let fv0 = k_put_u64_le(fav, 0, fp) in
  let fv1 = k_put_u64_le(fav, 8, 0) in
  let znf = pz(nm, ks_p4(nm, 0, 101, 120, 95, 110)) in
  let rc3 = exec_capture(fp, fav, wrk + ((fv0+fv1+znf) & 0), res, ob, 64, eb, 64, 2000) in
  let c6 = assert_rc(st, out, rc3, 1, nm) in
  let c7 = assert_eq(st + (c6 & 0), out, k_get_u32_le(res, 4), 0, nm) in
  let mp = arena_alloc(a + (c7 & 0), 16) in
  let zm = pz(mp, p2(mp, p8(mp, 0, 47, 98, 105, 110, 47, 110, 111, 95), 103, 115)) in
  let mav = arena_alloc(a + (zm & 0), 16) in
  let mv0 = k_put_u64_le(mav, 0, mp) in
  let mv1 = k_put_u64_le(mav, 8, 0) in
  let rc4 = exec_capture(mp, mav, wrk + ((mv0+mv1) & 0), res, ob, 64, eb, 64, 2000) in
  assert_rc(st, out, rc4, 127, nm);

// --- 5. arena reset/hwm/OOM + LE32/LE64 round-trip + test state ---
effect(write,mmap)
fn t_arena_extra(st:int, out:int, a:int, base:int) -> int =
  let nm = arena_alloc(a, 16) in
  let zn = pz(nm, ks_p4(nm, 0, 97, 114, 95, 120)) in
  let a2 = arena_init(base + (zn & 0), 256) in
  let x1 = assert_eq(st, out, arena_cap(a2), 256, nm) in
  let p = arena_alloc(a2 + (x1 & 0), 48) in
  let x2 = assert_eq(st + (p & 0), out, p != 0 && arena_used(a2) > 32 ? 1 : 0, 1, nm) in
  let _rs = arena_reset(a2 + (x2 & 0)) in
  let x3 = assert_eq(st + (_rs & 0), out, arena_used(a2), 32, nm) in
  let x4 = assert_eq(st + (x3 & 0), out, arena_hwm(a2) >= 80 ? 1 : 0, 1, nm) in
  let x5 = assert_eq(st + (x4 & 0), out, arena_alloc(a2, 9999), 0, nm) in
  let _u32 = k_put_u32_le(base + 300, 0, 3735928559) in
  let x6 = assert_eq(st + ((x5 + _u32) & 0), out, k_get_u32_le(base + 300, 0), 3735928559, nm) in
  let _u64 = k_put_u64_le(base + 320, 0, 72623859790382856) in
  let x7 = assert_eq(st + ((x6 + _u64) & 0), out, k_get_u64_le(base + 320, 0), 72623859790382856, nm) in
  assert_eq(st + (x7 & 0), out, k_get_u32_le(st, 0), 54, nm);

effect(openat,read,write,fsync,rename,mkdirat,unlinkat,fstat,close,proc,kill,nanosleep,clock_gettime,mmap,exit_group)
fn main() -> int =
  let mem = k_fx_mmap(16384) in
  let st = mem in
  let out = mem + 64 in
  let dir = mem + 512 in
  let scr = mem + 768 in
  let ctx = mem + 1024 in
  let a = arena_init(mem + 2048, 8192) in
  let _ti = test_init(st) in
  let _1 = t_arena_args(st + (_ti & 0), out, a, scr) in
  let _2 = t_fs_flock(st + (_1 & 0), out, a, scr, dir) in
  let _3 = t_json_hash(st + (_2 & 0), out, a, scr, ctx) in
  let _4 = t_exec_bench(st + (_3 & 0), out, a) in
  let _5 = t_arena_extra(st + (_4 & 0), out, a, mem + 10240) in
  test_finish(st + (_5 & 0), out);
