fn a3_emit_px_step(b:int, i:int) -> int =
  let tot = rd64(b, 2176) in
  let em = rd64(b, 3312) in
  (i >= tot || em >= 20) ? b :
  (let ent = 6553600 + i * 320 in
   let sym = ent + 144 in
   let ql = rd64(b, 3296) in
   let px_hit = (ql > 0 && slen_at(b, sym, 160) >= ql && p33_eq_at(b, sym, 8500000, ql) != 0) ? 1 : 0 in
   px_hit == 0 ? b :
   (let tsv = rd64(b, 3304) in
    let b1 = em > 0 ? p33_out_u8(b, tsv != 0 ? 44 : 44) : b in
    let b2 = tsv != 0 ? out_cstr(b1, sym) :
      (let x1 = p33_out_u8(b1, 34) in
       let x2 = out_cstr(x1, sym) in
       p33_out_u8(x2, 34)) in
    ((wr64(b2, 3312, em + 1) & 0) + b2)));

effect(mmap, write)
fn a3_emit_not_found(b:int, tsv:int) -> int =
  let bo = out_reset(b) in
  let bo1 = tsv != 0 ? a3_l_err_nf_t(bo) : a3_l_err_nf_j(bo) in
  let bo2 = out_cstr(bo1, 8500000) in
  let bo3 = tsv != 0 ? p33_out_u8(bo2, 10) : p33_lit_end(bo2) in
  let fl = out_flush(bo3, 1) in
  fl >= -999999999 ? 1 : 1;

effect(mmap)
fn a3_check_tsv(b:int, argc:int, idx:int) -> int =
  argc <= idx ? 0 :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 20524, 16) != 0 ? 1 : 0);

// query <store> <symbol|prefix> [--json|--tsv]
effect(mmap, openat, fstat, getdents64, read, write, fsync, mkdir, unlink, rename, getpid, close)
fn cmd_query(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 20500, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   let tsv = a3_check_tsv(b2, argc, 4) in
   let ql = slen_at(b2, 8500000, 160) in
   let tot = a3_load_store_refs(b2, 8192) in
   let z = wr64(b2, 3208, -1) + wr64(b2, 3216, 0) + wr64(b2, 3224, 0) +
           wr64(b2, 3232, 0) + wr64(b2, 3240, 0) + wr64(b2, 3248, 0) +
           wr64(b2, 3256, 0) + wr64(b2, 3264, 0) + wr64(b2, 3272, 0) +
           wr64(b2, 3296, ql) + wr64(b2, 3304, tsv) + wr64(b2, 3312, 0) in
   let b3 = (z & 0) + ((tot > 0) ? (iterate(a3_scan_step, tot, b2)) : (b2)) in
   let ex = rd64(b3, 3208) in
   let hit = rd64(b3, 3200) in
   ex >= 0 ?
     (let ent = 6553600 + ex * 320 in
      let dom = rd64(b3, 3288) in
      let sz = rd64(b3, ent + 304) in
      let bo = out_reset(b3) in
      tsv != 0 ?
        (let o1 = out_cstr(bo, 20628) in
         let o0 = out_reset(o1) in
         let a1 = p33_out_u8(o0, 81) in
         let a2 = p33_out_u8(a1, 85) in
         let a3 = p33_out_u8(a2, 69) in
         let a4 = p33_out_u8(a3, 82) in
         let a5 = p33_out_u8(a4, 89) in
         let a6 = p33_out_u8(a5, 95) in
         let a7 = p33_out_u8(a6, 79) in
         let a8 = p33_out_u8(a7, 75) in
         let a9 = p33_out_u8(a8, 9) in
         let a10 = out_cstr(a9, ent + 144) in
         let a11 = p33_out_u8(a10, 9) in
         let a12 = a3_out_dom_name(a11, dom) in
         let a13 = p33_out_u8(a12, 9) in
         let a14 = out_bytes(a13, ent, 64) in
         let a15 = p33_out_u8(a14, 9) in
         let a16 = out_bytes(a15, ent + 72, 64) in
         let a17 = p33_out_u8(a16, 9) in
         let a18 = out_i64(a17, sz) in
         let a19 = p33_out_u8(a18, 9) in
         let a20 = out_i64(a19, hit) in
         let a21 = p33_out_u8(a20, 10) in
         let fl = out_flush(a21, 1) in
         fl >= -999999999 ? 0 : 0) :
        (let a1 = a3_l_q_ex_j1(bo) in
         let a2 = out_cstr(a1, ent + 144) in
         let a3 = a3_l_q_dom(a2) in
         let a4 = a3_out_dom_name(a3, dom) in
         let a5 = a3_l_q_sha(a4) in
         let a6 = out_bytes(a5, ent, 64) in
         let a7 = a3_l_q_sig(a6) in
         let a8 = out_bytes(a7, ent + 72, 64) in
         let a9 = a3_l_q_sz(a8) in
         let a10 = out_i64(a9, sz) in
         let a11 = a3_l_q_hit(a10) in
         let a12 = out_i64(a11, hit) in
         let a13 = p33_out_u8(a12, 125) in
         let a14 = p33_out_u8(a13, 10) in
         let fl = out_flush(a14, 1) in
         fl >= -999999999 ? 0 : 0)) :
   (let mc = rd64(b3, 3216) in
    mc == 0 ? a3_emit_not_found(b3, tsv) :
    (let bo = out_reset(b3) in
     tsv != 0 ?
       (let a1 = p33_out_u8(bo, 81) in
        let a2 = p33_out_u8(a1, 85) in
        let a3 = p33_out_u8(a2, 69) in
        let a4 = p33_out_u8(a3, 82) in
        let a5 = p33_out_u8(a4, 89) in
        let a6 = p33_out_u8(a5, 95) in
        let a7 = p33_out_u8(a6, 80) in
        let a8 = p33_out_u8(a7, 88) in
        let a9 = p33_out_u8(a8, 9) in
        let a10 = out_cstr(a9, 8500000) in
        let a11 = p33_out_u8(a10, 9) in
        let a12 = out_i64(a11, mc) in
        let a13 = p33_out_u8(a12, 9) in
        let a14 = out_i64(a13, hit) in
        let a15 = p33_out_u8(a14, 9) in
        let a16 = iterate(a3_emit_px_step, tot, a15) in
        let a17 = p33_out_u8(a16, 10) in
        let fl = out_flush(a17, 1) in
        fl >= -999999999 ? 0 : 0) :
       (let a1 = a3_l_q_px_j1(bo) in
        let a2 = out_cstr(a1, 8500000) in
        let a3 = a3_l_q_mat(a2) in
        let a4 = out_i64(a3, mc) in
        let a5 = a3_l_q_hit(a4) in
        let a6 = out_i64(a5, hit) in
        let a7 = a3_l_q_syms(a6) in
        let a8 = iterate(a3_emit_px_step, tot, a7) in
        let a9 = p33_out_u8(a8, 93) in
        let a10 = p33_out_u8(a9, 125) in
        let a11 = p33_out_u8(a10, 10) in
        let fl = out_flush(a11, 1) in
        fl >= -999999999 ? 0 : 0))));

// impact <store> <symbol> [--json|--tsv] (fail-closed E_SYMBOL_NOT_FOUND)
effect(mmap, openat, fstat, getdents64, read, write, fsync, mkdir, unlink, rename, getpid, close)
fn cmd_impact_v2(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 18084, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   let tsv = a3_check_tsv(b2, argc, 4) in
   let tot = a3_load_store_refs(b2, 8192) in
   let z = wr64(b2, 3208, -1) + wr64(b2, 3216, 0) + wr64(b2, 3224, 0) +
           wr64(b2, 3232, 0) + wr64(b2, 3240, 0) + wr64(b2, 3248, 0) +
           wr64(b2, 3256, 0) + wr64(b2, 3264, 0) + wr64(b2, 3272, 0) +
           wr64(b2, 3296, 0) + wr64(b2, 3304, tsv) in
   let b3 = (z & 0) + ((tot > 0) ? (iterate(a3_scan_step, tot, b2)) : (b2)) in
   let ex = rd64(b3, 3208) in
   ex < 0 ? a3_emit_not_found(b3, tsv) :
   (let ent = 6553600 + ex * 320 in
    let dom = rd64(b3, 3288) in
    let dslot = dom == 1 ? 3232 : (dom == 2 ? 3240 : (dom == 3 ? 3248 : (dom == 4 ? 3256 : (dom == 5 ? 3264 : 3272)))) in
    let ns_cnt = rd64(b3, dslot) in
    let dep = ns_cnt > 0 ? (ns_cnt - 1) : 0 in
    let bps = tot > 0 ? ((ns_cnt * 10000) / tot) : 0 in
    let sz = rd64(b3, ent + 304) in
    let hit = rd64(b3, 3200) in
    let bo = out_reset(b3) in
    tsv != 0 ?
      (let a1 = p33_out_u8(bo, 73) in
       let a2 = p33_out_u8(a1, 77) in
       let a3 = p33_out_u8(a2, 80) in
       let a4 = p33_out_u8(a3, 65) in
       let a5 = p33_out_u8(a4, 67) in
       let a6 = p33_out_u8(a5, 84) in
       let a7 = p33_out_u8(a6, 9) in
       let a8 = out_cstr(a7, ent + 144) in
       let a9 = p33_out_u8(a8, 9) in
       let a10 = a3_out_dom_name(a9, dom) in
       let a11 = p33_out_u8(a10, 9) in
       let a12 = out_bytes(a11, ent, 64) in
       let a13 = p33_out_u8(a12, 9) in
       let a14 = out_i64(a13, dep) in
       let a15 = p33_out_u8(a14, 9) in
       let a16 = out_i64(a15, tot) in
       let a17 = p33_out_u8(a16, 9) in
       let a18 = out_i64(a17, bps) in
       let a19 = p33_out_u8(a18, 9) in
       let a20 = out_i64(a19, hit) in
       let a21 = p33_out_u8(a20, 9) in
       let a22 = a3_out_gates(a21, dom) in
       let a23 = p33_out_u8(a22, 10) in
       let fl = out_flush(a23, 1) in
       fl >= -999999999 ? 0 : 0) :
      (let a1 = a3_l_imp_j1(bo) in
       let a2 = out_cstr(a1, ent + 144) in
       let a3 = a3_l_q_dom(a2) in
       let a4 = a3_out_dom_name(a3, dom) in
       let a5 = a3_l_q_sha(a4) in
       let a6 = out_bytes(a5, ent, 64) in
       let a7 = a3_l_q_sig(a6) in
       let a8 = out_bytes(a7, ent + 72, 64) in
       let a9 = a3_l_q_sz(a8) in
       let a10 = out_i64(a9, sz) in
       let a11 = a3_l_imp_dep(a10) in
       let a12 = out_i64(a11, dep) in
       let a13 = a3_l_imp_ns(a12) in
       let a14 = out_i64(a13, ns_cnt) in
       let a15 = a3_l_imp_tot(a14) in
       let a16 = out_i64(a15, tot) in
       let a17 = a3_l_imp_bps(a16) in
       let a18 = out_i64(a17, bps) in
       let a19 = a3_l_q_hit(a18) in
       let a20 = out_i64(a19, hit) in
       let a21 = a3_l_imp_gates(a20) in
       let a22 = a3_out_gates(a21, dom) in
       let a23 = a3_l_imp_invs(a22) in
       let a24 = a3_out_invs(a23, dom) in
       let a25 = p33_out_u8(a24, 93) in
       let a26 = p33_out_u8(a25, 125) in
       let a27 = p33_out_u8(a26, 10) in
       let fl = out_flush(a27, 1) in
       fl >= -999999999 ? 0 : 0)));

fn a3_emit_store_nf(b:int, tsv:int) -> int =
  let bo = out_reset(b) in
  tsv != 0 ?
  (
   let t1 = p33_out_u8(bo, 69) in
   let t2 = p33_out_u8(t1, 82) in
   let t3 = p33_out_u8(t2, 82) in
   let t4 = p33_out_u8(t3, 79) in
   let t5 = p33_out_u8(t4, 82) in
   let t6 = p33_out_u8(t5, 9) in
   let t7 = p33_out_u8(t6, 69) in
   let t8 = p33_out_u8(t7, 95) in
   let t9 = p33_out_u8(t8, 83) in
   let t10 = p33_out_u8(t9, 84) in
   let t11 = p33_out_u8(t10, 79) in
   let t12 = p33_out_u8(t11, 82) in
   let t13 = p33_out_u8(t12, 69) in
   let t14 = p33_out_u8(t13, 95) in
   let t15 = p33_out_u8(t14, 78) in
   let t16 = p33_out_u8(t15, 79) in
   let t17 = p33_out_u8(t16, 84) in
   let t18 = p33_out_u8(t17, 95) in
   let t19 = p33_out_u8(t18, 70) in
   let t20 = p33_out_u8(t19, 79) in
   let t21 = p33_out_u8(t20, 85) in
   let t22 = p33_out_u8(t21, 78) in
   let t23 = p33_out_u8(t22, 68) in
   let t24 = p33_out_u8(t23, 10) in
   let fl = out_flush(t24, 1) in
   fl >= -999999999 ? 1 : 1)
  :
  (
   let j1 = p33_out_u8(bo, 123) in
   let j2 = p33_out_u8(j1, 34) in
   let j3 = p33_out_u8(j2, 115) in
   let j4 = p33_out_u8(j3, 116) in
   let j5 = p33_out_u8(j4, 97) in
   let j6 = p33_out_u8(j5, 116) in
   let j7 = p33_out_u8(j6, 117) in
   let j8 = p33_out_u8(j7, 115) in
   let j9 = p33_out_u8(j8, 34) in
   let j10 = p33_out_u8(j9, 58) in
   let j11 = p33_out_u8(j10, 34) in
   let j12 = p33_out_u8(j11, 69) in
   let j13 = p33_out_u8(j12, 82) in
   let j14 = p33_out_u8(j13, 82) in
   let j15 = p33_out_u8(j14, 79) in
   let j16 = p33_out_u8(j15, 82) in
   let j17 = p33_out_u8(j16, 34) in
   let j18 = p33_out_u8(j17, 44) in
   let j19 = p33_out_u8(j18, 34) in
   let j20 = p33_out_u8(j19, 99) in
   let j21 = p33_out_u8(j20, 111) in
   let j22 = p33_out_u8(j21, 100) in
   let j23 = p33_out_u8(j22, 101) in
   let j24 = p33_out_u8(j23, 34) in
   let j25 = p33_out_u8(j24, 58) in
   let j26 = p33_out_u8(j25, 34) in
   let j27 = p33_out_u8(j26, 69) in
   let j28 = p33_out_u8(j27, 95) in
   let j29 = p33_out_u8(j28, 83) in
   let j30 = p33_out_u8(j29, 84) in
   let j31 = p33_out_u8(j30, 79) in
   let j32 = p33_out_u8(j31, 82) in
   let j33 = p33_out_u8(j32, 69) in
   let j34 = p33_out_u8(j33, 95) in
   let j35 = p33_out_u8(j34, 78) in
   let j36 = p33_out_u8(j35, 79) in
   let j37 = p33_out_u8(j36, 84) in
   let j38 = p33_out_u8(j37, 95) in
   let j39 = p33_out_u8(j38, 70) in
   let j40 = p33_out_u8(j39, 79) in
   let j41 = p33_out_u8(j40, 85) in
   let j42 = p33_out_u8(j41, 78) in
   let j43 = p33_out_u8(j42, 68) in
   let j44 = p33_out_u8(j43, 34) in
   let j45 = p33_out_u8(j44, 125) in
   let j46 = p33_out_u8(j45, 10) in
   let fl = out_flush(j46, 1) in
   fl >= -999999999 ? 1 : 1);

// graph <store> [--summary] [--json|--tsv]
effect(mmap, openat, fstat, getdents64, read, write, fsync, mkdir, unlink, rename, getpid, close)
fn cmd_graph(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 20512, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let tsv = (a3_check_tsv(b1, argc, 3) != 0 || a3_check_tsv(b1, argc, 4) != 0) ? 1 : 0 in
   let tot = a3_load_store_refs(b1, 8192) in
   tot < 0 ? a3_emit_store_nf(b1, tsv) :
   (let z = wr64(b1, 3208, -1) + wr64(b1, 3216, 0) + wr64(b1, 3224, 0) +
           wr64(b1, 3232, 0) + wr64(b1, 3240, 0) + wr64(b1, 3248, 0) +
           wr64(b1, 3256, 0) + wr64(b1, 3264, 0) + wr64(b1, 3272, 0) +
           wr64(b1, 3296, 0) + wr64(b1, 3304, tsv) in
   let b2 = (z & 0) + ((tot > 0) ? (iterate(a3_scan_step, tot, b1)) : (b1)) in
   let b3 = build_path4(b2, 10112, 8192, 19550, 0, 0) in
   let th_sz = read_ref_fast(b3, 10112, 13840, 80) in
   let th_ok = th_sz >= 64 ? 1 : 0 in
   let hit = rd64(b3, 3200) in
   let tbytes = rd64(b3, 3224) in
   let co = rd64(b3, 3232) in
   let cg = rd64(b3, 3240) in
   let cs = rd64(b3, 3248) in
   let cst = rd64(b3, 3256) in
   let csy = rd64(b3, 3264) in
   let cot = rd64(b3, 3272) in
   let bo = out_reset(b3) in
   tsv != 0 ?
     (let a1 = p33_out_u8(bo, 71) in
      let a2 = p33_out_u8(a1, 82) in
      let a3 = p33_out_u8(a2, 65) in
      let a4 = p33_out_u8(a3, 80) in
      let a5 = p33_out_u8(a4, 72) in
      let a6 = p33_out_u8(a5, 9) in
      let a7 = out_i64(a6, tot) in
      let a8 = p33_out_u8(a7, 9) in
      let a9 = out_i64(a8, tbytes) in
      let a10 = p33_out_u8(a9, 9) in
      let a11 = th_ok != 0 ? out_bytes(a10, 13840, 64) : out_cstr(a10, 20704) in
      let a12 = p33_out_u8(a11, 9) in
      let a13 = out_i64(a12, hit) in
      let a14 = p33_out_u8(a13, 9) in
      let a15 = out_i64(a14, co) in
      let a16 = p33_out_u8(a15, 9) in
      let a17 = out_i64(a16, cg) in
      let a18 = p33_out_u8(a17, 9) in
      let a19 = out_i64(a18, cs) in
      let a20 = p33_out_u8(a19, 9) in
      let a21 = out_i64(a20, cst) in
      let a22 = p33_out_u8(a21, 9) in
      let a23 = out_i64(a22, csy) in
      let a24 = p33_out_u8(a23, 9) in
      let a25 = out_i64(a24, cot) in
      let a26 = p33_out_u8(a25, 10) in
      let fl = out_flush(a26, 1) in
      fl >= -999999999 ? 0 : 0) :
     (let a1 = a3_l_g_j1(bo) in
      let a2 = out_i64(a1, tot) in
      let a3 = a3_l_g_bytes(a2) in
      let a4 = out_i64(a3, tbytes) in
      let a5 = a3_l_g_root(a4) in
      let a6 = th_ok != 0 ? out_bytes(a5, 13840, 64) : out_cstr(a5, 20704) in
      let a7 = a3_l_g_hit(a6) in
      let a8 = out_i64(a7, hit) in
      let a9 = a3_l_g_doms(a8) in
      let a10 = out_i64(a9, co) in
      let a11 = a3_l_g_gam(a10) in
      let a12 = out_i64(a11, cg) in
      let a13 = a3_l_g_srv(a12) in
      let a14 = out_i64(a13, cs) in
      let a15 = a3_l_g_std(a14) in
      let a16 = out_i64(a15, cst) in
      let a17 = a3_l_g_sym(a16) in
      let a18 = out_i64(a17, csy) in
      let a19 = a3_l_g_oth(a18) in
      let a20 = out_i64(a19, cot) in
      let a21 = p33_out_u8(a20, 125) in
      let a22 = p33_out_u8(a21, 125) in
      let a23 = p33_out_u8(a22, 10) in
      let fl = out_flush(a23, 1) in
      fl >= -999999999 ? 0 : 0)));

// serve <store> [--no-fsync]
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_serve(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 17900, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let do_sync = (argc >= 4 && seq_at(copy_argv(b1, 3, 12672), 12672, 17910, 16) != 0) ? 0 : 1 in
   let z = wr64(b1, 2748, do_sync) + wr64(b1, 2756, 0) in
   (z != 999999999 && ensure_dag_dirs(b1, 8192) != 0) ?
     (let e = emit_err(b1, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
     (let b2 = iterate(serve_one_step, 100000, b1) in b2 >= 0 ? 0 : 0));


// ===========================================================================
// CONTOUR 1: Transactional OCC Write Engine (lease|commit|batch-commit|gc)
// Strings stored at free pool offsets 20736..21240
// ===========================================================================
effect(mmap)
fn init_occ_strs_0(b:int) -> int =
  let z = buf_set_byte(b, 20736, 108) + buf_set_byte(b, 20737, 101) + buf_set_byte(b, 20738, 97) + buf_set_byte(b, 20739, 115) + buf_set_byte(b, 20740, 101) + buf_set_byte(b, 20741, 0) + buf_set_byte(b, 20744, 99) + buf_set_byte(b, 20745, 111) + buf_set_byte(b, 20746, 109) + buf_set_byte(b, 20747, 109) + buf_set_byte(b, 20748, 105) + buf_set_byte(b, 20749, 116) + buf_set_byte(b, 20750, 0) + buf_set_byte(b, 20752, 98) + buf_set_byte(b, 20753, 97) + buf_set_byte(b, 20754, 116) + buf_set_byte(b, 20755, 99) + buf_set_byte(b, 20756, 104) + buf_set_byte(b, 20757, 45) + buf_set_byte(b, 20758, 99) + buf_set_byte(b, 20759, 111) + buf_set_byte(b, 20760, 109) + buf_set_byte(b, 20761, 109) + buf_set_byte(b, 20762, 105) + buf_set_byte(b, 20763, 116) + buf_set_byte(b, 20764, 0) + buf_set_byte(b, 20768, 103) + buf_set_byte(b, 20769, 99) + buf_set_byte(b, 20770, 0) + buf_set_byte(b, 20776, 45) + buf_set_byte(b, 20777, 45) + buf_set_byte(b, 20778, 98) + buf_set_byte(b, 20779, 97) + buf_set_byte(b, 20780, 115) + buf_set_byte(b, 20781, 101) + buf_set_byte(b, 20782, 0) + buf_set_byte(b, 20784, 116) + buf_set_byte(b, 20785, 120) + buf_set_byte(b, 20786, 108) + buf_set_byte(b, 20787, 111) + buf_set_byte(b, 20788, 103) + buf_set_byte(b, 20789, 0) + buf_set_byte(b, 20792, 116) + buf_set_byte(b, 20793, 120) + buf_set_byte(b, 20794, 108) + buf_set_byte(b, 20795, 111) + buf_set_byte(b, 20796, 103) + buf_set_byte(b, 20797, 46) + buf_set_byte(b, 20798, 106) + buf_set_byte(b, 20799, 115) + buf_set_byte(b, 20800, 111) + buf_set_byte(b, 20801, 110) + buf_set_byte(b, 20802, 108) + buf_set_byte(b, 20803, 0) + buf_set_byte(b, 20808, 45) + buf_set_byte(b, 20809, 45) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_1(b:int) -> int =
  let z = buf_set_byte(b, 20810, 100) + buf_set_byte(b, 20811, 114) + buf_set_byte(b, 20812, 121) + buf_set_byte(b, 20813, 45) + buf_set_byte(b, 20814, 114) + buf_set_byte(b, 20815, 117) + buf_set_byte(b, 20816, 110) + buf_set_byte(b, 20817, 0) + buf_set_byte(b, 20824, 123) + buf_set_byte(b, 20825, 34) + buf_set_byte(b, 20826, 111) + buf_set_byte(b, 20827, 112) + buf_set_byte(b, 20828, 34) + buf_set_byte(b, 20829, 58) + buf_set_byte(b, 20830, 34) + buf_set_byte(b, 20831, 108) + buf_set_byte(b, 20832, 101) + buf_set_byte(b, 20833, 97) + buf_set_byte(b, 20834, 115) + buf_set_byte(b, 20835, 101) + buf_set_byte(b, 20836, 34) + buf_set_byte(b, 20837, 44) + buf_set_byte(b, 20838, 34) + buf_set_byte(b, 20839, 115) + buf_set_byte(b, 20840, 121) + buf_set_byte(b, 20841, 109) + buf_set_byte(b, 20842, 34) + buf_set_byte(b, 20843, 58) + buf_set_byte(b, 20844, 34) + buf_set_byte(b, 20845, 0) + buf_set_byte(b, 20852, 34) + buf_set_byte(b, 20853, 44) + buf_set_byte(b, 20854, 34) + buf_set_byte(b, 20855, 98) + buf_set_byte(b, 20856, 97) + buf_set_byte(b, 20857, 115) + buf_set_byte(b, 20858, 101) + buf_set_byte(b, 20859, 34) + buf_set_byte(b, 20860, 58) + buf_set_byte(b, 20861, 34) + buf_set_byte(b, 20862, 0) + buf_set_byte(b, 20868, 34) + buf_set_byte(b, 20869, 44) + buf_set_byte(b, 20870, 34) + buf_set_byte(b, 20871, 111) + buf_set_byte(b, 20872, 107) + buf_set_byte(b, 20873, 34) + buf_set_byte(b, 20874, 58) + buf_set_byte(b, 20875, 49) + buf_set_byte(b, 20876, 125) + buf_set_byte(b, 20877, 10) + buf_set_byte(b, 20878, 0) + buf_set_byte(b, 20884, 123) + buf_set_byte(b, 20885, 34) + buf_set_byte(b, 20886, 111) + buf_set_byte(b, 20887, 112) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_2(b:int) -> int =
  let z = buf_set_byte(b, 20888, 34) + buf_set_byte(b, 20889, 58) + buf_set_byte(b, 20890, 34) + buf_set_byte(b, 20891, 99) + buf_set_byte(b, 20892, 111) + buf_set_byte(b, 20893, 109) + buf_set_byte(b, 20894, 109) + buf_set_byte(b, 20895, 105) + buf_set_byte(b, 20896, 116) + buf_set_byte(b, 20897, 34) + buf_set_byte(b, 20898, 44) + buf_set_byte(b, 20899, 34) + buf_set_byte(b, 20900, 115) + buf_set_byte(b, 20901, 121) + buf_set_byte(b, 20902, 109) + buf_set_byte(b, 20903, 34) + buf_set_byte(b, 20904, 58) + buf_set_byte(b, 20905, 34) + buf_set_byte(b, 20906, 0) + buf_set_byte(b, 20912, 34) + buf_set_byte(b, 20913, 44) + buf_set_byte(b, 20914, 34) + buf_set_byte(b, 20915, 110) + buf_set_byte(b, 20916, 101) + buf_set_byte(b, 20917, 119) + buf_set_byte(b, 20918, 34) + buf_set_byte(b, 20919, 58) + buf_set_byte(b, 20920, 34) + buf_set_byte(b, 20921, 0) + buf_set_byte(b, 20928, 34) + buf_set_byte(b, 20929, 44) + buf_set_byte(b, 20930, 34) + buf_set_byte(b, 20931, 116) + buf_set_byte(b, 20932, 120) + buf_set_byte(b, 20933, 108) + buf_set_byte(b, 20934, 111) + buf_set_byte(b, 20935, 103) + buf_set_byte(b, 20936, 34) + buf_set_byte(b, 20937, 58) + buf_set_byte(b, 20938, 49) + buf_set_byte(b, 20939, 44) + buf_set_byte(b, 20940, 34) + buf_set_byte(b, 20941, 111) + buf_set_byte(b, 20942, 107) + buf_set_byte(b, 20943, 34) + buf_set_byte(b, 20944, 58) + buf_set_byte(b, 20945, 49) + buf_set_byte(b, 20946, 125) + buf_set_byte(b, 20947, 10) + buf_set_byte(b, 20948, 0) + buf_set_byte(b, 20956, 123) + buf_set_byte(b, 20957, 34) + buf_set_byte(b, 20958, 111) + buf_set_byte(b, 20959, 112) + buf_set_byte(b, 20960, 34) + buf_set_byte(b, 20961, 58) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_3(b:int) -> int =
  let z = buf_set_byte(b, 20962, 34) + buf_set_byte(b, 20963, 99) + buf_set_byte(b, 20964, 111) + buf_set_byte(b, 20965, 109) + buf_set_byte(b, 20966, 109) + buf_set_byte(b, 20967, 105) + buf_set_byte(b, 20968, 116) + buf_set_byte(b, 20969, 34) + buf_set_byte(b, 20970, 44) + buf_set_byte(b, 20971, 34) + buf_set_byte(b, 20972, 101) + buf_set_byte(b, 20973, 114) + buf_set_byte(b, 20974, 114) + buf_set_byte(b, 20975, 111) + buf_set_byte(b, 20976, 114) + buf_set_byte(b, 20977, 34) + buf_set_byte(b, 20978, 58) + buf_set_byte(b, 20979, 34) + buf_set_byte(b, 20980, 67) + buf_set_byte(b, 20981, 79) + buf_set_byte(b, 20982, 78) + buf_set_byte(b, 20983, 70) + buf_set_byte(b, 20984, 76) + buf_set_byte(b, 20985, 73) + buf_set_byte(b, 20986, 67) + buf_set_byte(b, 20987, 84) + buf_set_byte(b, 20988, 34) + buf_set_byte(b, 20989, 44) + buf_set_byte(b, 20990, 34) + buf_set_byte(b, 20991, 115) + buf_set_byte(b, 20992, 121) + buf_set_byte(b, 20993, 109) + buf_set_byte(b, 20994, 34) + buf_set_byte(b, 20995, 58) + buf_set_byte(b, 20996, 34) + buf_set_byte(b, 20997, 0) + buf_set_byte(b, 21004, 34) + buf_set_byte(b, 21005, 44) + buf_set_byte(b, 21006, 34) + buf_set_byte(b, 21007, 101) + buf_set_byte(b, 21008, 120) + buf_set_byte(b, 21009, 112) + buf_set_byte(b, 21010, 101) + buf_set_byte(b, 21011, 99) + buf_set_byte(b, 21012, 116) + buf_set_byte(b, 21013, 34) + buf_set_byte(b, 21014, 58) + buf_set_byte(b, 21015, 34) + buf_set_byte(b, 21016, 0) + buf_set_byte(b, 21024, 34) + buf_set_byte(b, 21025, 44) + buf_set_byte(b, 21026, 34) + buf_set_byte(b, 21027, 97) + buf_set_byte(b, 21028, 99) + buf_set_byte(b, 21029, 116) + buf_set_byte(b, 21030, 117) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_4(b:int) -> int =
  let z = buf_set_byte(b, 21031, 97) + buf_set_byte(b, 21032, 108) + buf_set_byte(b, 21033, 34) + buf_set_byte(b, 21034, 58) + buf_set_byte(b, 21035, 34) + buf_set_byte(b, 21036, 0) + buf_set_byte(b, 21044, 34) + buf_set_byte(b, 21045, 44) + buf_set_byte(b, 21046, 34) + buf_set_byte(b, 21047, 111) + buf_set_byte(b, 21048, 107) + buf_set_byte(b, 21049, 34) + buf_set_byte(b, 21050, 58) + buf_set_byte(b, 21051, 48) + buf_set_byte(b, 21052, 125) + buf_set_byte(b, 21053, 10) + buf_set_byte(b, 21054, 0) + buf_set_byte(b, 21060, 123) + buf_set_byte(b, 21061, 34) + buf_set_byte(b, 21062, 111) + buf_set_byte(b, 21063, 112) + buf_set_byte(b, 21064, 34) + buf_set_byte(b, 21065, 58) + buf_set_byte(b, 21066, 34) + buf_set_byte(b, 21067, 99) + buf_set_byte(b, 21068, 111) + buf_set_byte(b, 21069, 109) + buf_set_byte(b, 21070, 109) + buf_set_byte(b, 21071, 105) + buf_set_byte(b, 21072, 116) + buf_set_byte(b, 21073, 34) + buf_set_byte(b, 21074, 44) + buf_set_byte(b, 21075, 34) + buf_set_byte(b, 21076, 115) + buf_set_byte(b, 21077, 121) + buf_set_byte(b, 21078, 109) + buf_set_byte(b, 21079, 34) + buf_set_byte(b, 21080, 58) + buf_set_byte(b, 21081, 34) + buf_set_byte(b, 21082, 0) + buf_set_byte(b, 21088, 34) + buf_set_byte(b, 21089, 44) + buf_set_byte(b, 21090, 34) + buf_set_byte(b, 21091, 115) + buf_set_byte(b, 21092, 104) + buf_set_byte(b, 21093, 97) + buf_set_byte(b, 21094, 50) + buf_set_byte(b, 21095, 53) + buf_set_byte(b, 21096, 54) + buf_set_byte(b, 21097, 34) + buf_set_byte(b, 21098, 58) + buf_set_byte(b, 21099, 34) + buf_set_byte(b, 21100, 0) + buf_set_byte(b, 21108, 34) + buf_set_byte(b, 21109, 44) + buf_set_byte(b, 21110, 34) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_5(b:int) -> int =
  let z = buf_set_byte(b, 21111, 115) + buf_set_byte(b, 21112, 105) + buf_set_byte(b, 21113, 103) + buf_set_byte(b, 21114, 34) + buf_set_byte(b, 21115, 58) + buf_set_byte(b, 21116, 34) + buf_set_byte(b, 21117, 0) + buf_set_byte(b, 21124, 34) + buf_set_byte(b, 21125, 44) + buf_set_byte(b, 21126, 34) + buf_set_byte(b, 21127, 98) + buf_set_byte(b, 21128, 121) + buf_set_byte(b, 21129, 116) + buf_set_byte(b, 21130, 101) + buf_set_byte(b, 21131, 115) + buf_set_byte(b, 21132, 34) + buf_set_byte(b, 21133, 58) + buf_set_byte(b, 21134, 0) + buf_set_byte(b, 21140, 125) + buf_set_byte(b, 21141, 10) + buf_set_byte(b, 21142, 0) + buf_set_byte(b, 21148, 123) + buf_set_byte(b, 21149, 34) + buf_set_byte(b, 21150, 111) + buf_set_byte(b, 21151, 112) + buf_set_byte(b, 21152, 34) + buf_set_byte(b, 21153, 58) + buf_set_byte(b, 21154, 34) + buf_set_byte(b, 21155, 98) + buf_set_byte(b, 21156, 97) + buf_set_byte(b, 21157, 116) + buf_set_byte(b, 21158, 99) + buf_set_byte(b, 21159, 104) + buf_set_byte(b, 21160, 45) + buf_set_byte(b, 21161, 99) + buf_set_byte(b, 21162, 111) + buf_set_byte(b, 21163, 109) + buf_set_byte(b, 21164, 109) + buf_set_byte(b, 21165, 105) + buf_set_byte(b, 21166, 116) + buf_set_byte(b, 21167, 34) + buf_set_byte(b, 21168, 44) + buf_set_byte(b, 21169, 34) + buf_set_byte(b, 21170, 111) + buf_set_byte(b, 21171, 107) + buf_set_byte(b, 21172, 34) + buf_set_byte(b, 21173, 58) + buf_set_byte(b, 21174, 0) + buf_set_byte(b, 21180, 44) + buf_set_byte(b, 21181, 34) + buf_set_byte(b, 21182, 102) + buf_set_byte(b, 21183, 97) + buf_set_byte(b, 21184, 105) + buf_set_byte(b, 21185, 108) + buf_set_byte(b, 21186, 34) + buf_set_byte(b, 21187, 58) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs_6(b:int) -> int =
  let z = buf_set_byte(b, 21188, 0) + buf_set_byte(b, 21192, 125) + buf_set_byte(b, 21193, 10) + buf_set_byte(b, 21194, 0) + buf_set_byte(b, 21200, 123) + buf_set_byte(b, 21201, 34) + buf_set_byte(b, 21202, 111) + buf_set_byte(b, 21203, 112) + buf_set_byte(b, 21204, 34) + buf_set_byte(b, 21205, 58) + buf_set_byte(b, 21206, 34) + buf_set_byte(b, 21207, 103) + buf_set_byte(b, 21208, 99) + buf_set_byte(b, 21209, 34) + buf_set_byte(b, 21210, 44) + buf_set_byte(b, 21211, 34) + buf_set_byte(b, 21212, 100) + buf_set_byte(b, 21213, 114) + buf_set_byte(b, 21214, 121) + buf_set_byte(b, 21215, 95) + buf_set_byte(b, 21216, 114) + buf_set_byte(b, 21217, 117) + buf_set_byte(b, 21218, 110) + buf_set_byte(b, 21219, 34) + buf_set_byte(b, 21220, 58) + buf_set_byte(b, 21221, 0) + buf_set_byte(b, 21228, 44) + buf_set_byte(b, 21229, 34) + buf_set_byte(b, 21230, 111) + buf_set_byte(b, 21231, 107) + buf_set_byte(b, 21232, 34) + buf_set_byte(b, 21233, 58) + buf_set_byte(b, 21234, 49) + buf_set_byte(b, 21235, 125) + buf_set_byte(b, 21236, 10) + buf_set_byte(b, 21237, 0) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs(b:int) -> int = init_occ_strs_6(init_occ_strs_5(init_occ_strs_4(init_occ_strs_3(init_occ_strs_2(init_occ_strs_1(init_occ_strs_0(b)))))));
effect(mmap, openat, write, fsync, close)
fn append_file_sync(b:int, path_off:int, data_off:int, len:int) -> int =
  let fd = sys_openat(-100, b + path_off, 656449, 384) in
  fd < 0 ? -1 :
  (let wr = write_all(b, fd, data_off, len) in
   let fs = wr >= 0 ? sys_fsync(fd) : -1 in
   let c0 = sys_close(fd) in
   (wr >= 0 && fs >= -999999999 && c0 >= -999999999) ? 0 : -1);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn occ_commit_core(b:int, emit_json:int) -> int =
  let prop_len = read_file_into(b, 14480, 262144, 1048576) in
  prop_len <= 0 ?
    (emit_json != 0 ? (let e = emit_err(b, 16783, 14480, 16820) in (e >= 0 ? 1 : 1)) : 1) :
  (ensure_dag_dirs(b, 8192) != 0 ?
    (emit_json != 0 ? (let e = emit_err(b, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) : 1) :
  (let b_txd = build_path4(b, 12160, 8192, 20784, 0, 0) in
   mkdir_ok(b_txd, 12160) != 0 ?
     (emit_json != 0 ? (let e = emit_err(b_txd, 16762, 12160, 16820) in (e >= 0 ? 1 : 1)) : 1) :
   (let symlen = slen_at(b_txd, 8500000, 256) in
    let b6 = sha256_hex_at(b_txd, 8500000, symlen, 12800) in
    let b7 = sha256_hex_at(b6, 262144, prop_len, 12928) in
    let b8 = compute_sig_sha(b7, 262144, prop_len, 13056) in
    let b9 = make_shard2(b8, 13696, 12800) in
    let b10 = make_shard2(b9, 13704, 12928) in
    let b11 = build_path4(b10, 10624, 8192, 16398, 13704, 0) in
    let b12 = build_path4(b11, 11136, 8192, 16406, 13696, 0) in
    let b13 = build_path4(b12, 11648, 8192, 16411, 13696, 0) in
    (mkdir_ok(b13, 10624) != 0 || mkdir_ok(b13, 11136) != 0 || mkdir_ok(b13, 11648) != 0) ?
      (emit_json != 0 ? (let e = emit_err(b13, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) : 1) :
    (let b14 = make_sha_file(b13, 12672, 12800, 16702) in
     let b15 = build_path4(b14, 9600, 8192, 16411, 13696, 12672) in
     acquire_lease(b15, 9600) != 0 ?
       (emit_json != 0 ? (let e = emit_err(b15, 16770, 8500000, 16844) in (e >= 0 ? 3 : 3)) : 3) :
     (let b16 = make_sha_file(b15, 12672, 12800, 16551) in
      let b17 = build_path4(b16, 10112, 8192, 16406, 13696, 12672) in
      let has_prev = read_ref_record(b17, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
      let prev_str = has_prev != 0 ? 13184 : 16683 in
      seq_at(b17, 15104, prev_str, 128) == 0 ?
        (let ul = sys_unlink(b17 + 9600) in
         emit_json != 0 ?
           (let bo = out_reset(b17) in
            let bo1 = out_cstr(bo, 20956) in let bo2 = out_cstr(bo1, 8500000) in
            let bo3 = out_cstr(bo2, 21004) in let bo4 = out_cstr(bo3, 15104) in
            let bo5 = out_cstr(bo4, 21024) in let bo6 = out_cstr(bo5, prev_str) in
            let bo7 = out_cstr(bo6, 21044) in let fl = out_flush(bo7, 1) in
            (ul >= -999999999 && fl >= -999999999) ? 3 : 3) :
           (ul >= -999999999 ? 3 : 3)) :
      (let b18 = make_sha_file(b17, 12672, 12928, 16697) in
       let b19 = build_path4(b18, 8704, 8192, 16398, 13704, 12672) in
       let ex = openat_ro_nf(b19, 8704) in
       let ow_rc = ex >= 0 ?
         (let c0 = sys_close(ex) in (c0 >= -999999999 ? 0 : 0)) :
         write_file_atomic(b19, 10624, 8704, 262144, prop_len, 1) in
       ow_rc != 0 ? (let ul = sys_unlink(b19 + 9600) in (ul >= -999999999) ? 1 : 1) :
       (let t0 = buf_app_cstr(b19, 15376, 0, 21060, 500) in
        let t1 = buf_app_cstr(b19, 15376, t0, 8500000, 500) in
        let t2 = buf_app_cstr(b19, 15376, t1, 20852, 500) in
        let t3 = buf_app_cstr(b19, 15376, t2, prev_str, 500) in
        let t4 = buf_app_cstr(b19, 15376, t3, 21088, 500) in
        let t5 = buf_app_bytes(b19, 15376, t4, 12928, 64, 500) in
        let t6 = buf_app_cstr(b19, 15376, t5, 21108, 500) in
        let t7 = buf_app_bytes(b19, 15376, t6, 13056, 64, 500) in
        let t8 = buf_app_cstr(b19, 15376, t7, 21124, 500) in
        let t9 = buf_append_i64(b19, 15376, t8, prop_len) in
        let t10 = buf_app_cstr(b19, 15376, t9, 21140, 510) in
        let b_txp = build_path4(b19, 12160, 8192, 20784, 20792, 0) in
        let tx_rc = append_file_sync(b_txp, 12160, 15376, t10) in
        tx_rc != 0 ? (let ul = sys_unlink(b_txp + 9600) in (ul >= -999999999 ? 1 : 1)) :
        (let p0 = buf_app_bytes(b_txp, 15376, 0, 12928, 64, 508) in
         let p1 = buf_app_u8(b_txp, 15376, p0, 9, 508) in
         let p2 = buf_app_cstr(b_txp, 15376, p1, 8500000, 508) in
         let p3 = buf_app_u8(b_txp, 15376, p2, 9, 508) in
         let p4 = buf_app_bytes(b_txp, 15376, p3, 13056, 64, 508) in
         let p4t = buf_app_u8(b_txp, 15376, p4, 9, 508) in
         let p4s = buf_append_i64(b_txp, 15376, p4t, prop_len) in
         let p5 = buf_app_u8(b_txp, 15376, p4s, 10, 510) in
         let rw_rc = write_file_atomic(b_txp, 11136, 10112, 15376, p5, 1) in
         let ul = rw_rc >= -999999999 ? sys_unlink(b_txp + 9600) : -1 in
         let b_ri = (ul >= -999999999 && rw_rc == 0) ? build_path4(b_txp, 12160, 8192, 16693, 19584, 0) : b_txp in
         let ul_ri = (ul >= -999999999 && rw_rc == 0) ? sys_unlink(b_ri + 12160) : 0 in
         (ul_ri >= -999999999 && rw_rc != 0) ? 1 :
         (emit_json != 0 ?
           (let bo = out_reset(b_txp) in
            let bo1 = out_cstr(bo, 20884) in let bo2 = out_cstr(bo1, 8500000) in
            let bo3 = out_cstr(bo2, 20852) in let bo4 = out_cstr(bo3, prev_str) in
            let bo5 = out_cstr(bo4, 20912) in let bo6 = out_bytes(bo5, 12928, 64) in
            let bo7 = out_cstr(bo6, 20928) in let fl = out_flush(bo7, 1) in
            fl >= -999999999 ? 0 : 0) : 0)))))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_lease(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 20736, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   ensure_dag_dirs(b2, 8192) != 0 ?
     (let e = emit_err(b2, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   (let symlen = slen_at(b2, 8500000, 256) in
    let b3 = sha256_hex_at(b2, 8500000, symlen, 12800) in
    let b4 = make_shard2(b3, 13696, 12800) in
    let b5 = build_path4(b4, 11136, 8192, 16406, 13696, 0) in
    let b6 = build_path4(b5, 11648, 8192, 16411, 13696, 0) in
    (mkdir_ok(b6, 11136) != 0 || mkdir_ok(b6, 11648) != 0) ?
      (let e = emit_err(b6, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let b7 = make_sha_file(b6, 12672, 12800, 16702) in
     let b8 = build_path4(b7, 9600, 8192, 16411, 13696, 12672) in
     acquire_lease(b8, 9600) != 0 ?
       (let e = emit_err(b8, 16770, 8500000, 16844) in (e >= 0 ? 3 : 3)) :
     (let b9 = make_sha_file(b8, 12672, 12800, 16551) in
      let b10 = build_path4(b9, 10112, 8192, 16406, 13696, 12672) in
      let has_prev = read_ref_record(b10, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
      let prev_str = has_prev != 0 ? 13184 : 16683 in
      let ul = sys_unlink(b10 + 9600) in
      let bo = out_reset(b10) in
      let bo1 = out_cstr(bo, 20824) in let bo2 = out_cstr(bo1, 8500000) in
      let bo3 = out_cstr(bo2, 20852) in let bo4 = out_cstr(bo3, prev_str) in
      let bo5 = out_cstr(bo4, 20868) in let fl = out_flush(bo5, 1) in
      (ul >= -999999999 && fl >= -999999999) ? 0 : 0))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_occ_commit(b:int) -> int =
  let argc = cli_argc() in
  argc < 7 ? (let e = emit_err(b, 16788, 20744, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   let b3 = copy_argv(b2, 4, 14480) in
   let b4 = copy_argv(b3, 5, 12672) in
   seq_at(b4, 12672, 20776, 16) == 0 ?
     (let e = emit_err(b4, 16788, 12672, 16854) in (e >= 0 ? 2 : 2)) :
   (let b5 = copy_argv(b4, 6, 15104) in
    occ_commit_core(b5, 1)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn batch_commit_step(b:int, i:int) -> int =
  let argc = rd64(b, 3400) in
  let idx = 3 + i * 3 in
  (idx + 2) >= argc ? b :
  (let b1 = copy_argv(b, idx, 8500000) in
   let b2 = copy_argv(b1, idx + 1, 14480) in
   let b3 = copy_argv(b2, idx + 2, 15104) in
   let rc = occ_commit_core(b3, 0) in
   let z = rc == 0 ? wr64(b3, 3416, rd64(b3, 3416) + 1) : wr64(b3, 3424, rd64(b3, 3424) + 1) in
   b3 + (z & 0));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_batch_commit(b:int) -> int =
  let argc = cli_argc() in
  argc < 6 ? (let e = emit_err(b, 16788, 20752, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let n = (argc - 3) / 3 in
   let z = wr64(b1, 3400, argc) + wr64(b1, 3416, 0) + wr64(b1, 3424, 0) in
   let b2 = (z & 0) + (n > 0 ? iterate(batch_commit_step, n, b1) : b1) in
   let ok_c = rd64(b2, 3416) in
   let fail_c = rd64(b2, 3424) in
   let bo = out_reset(b2) in
   let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, ok_c) in
   let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, fail_c) in
   let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in
   (fl >= -999999999 && fail_c == 0) ? 0 : 3);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_gc(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 20768, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let dry = (argc >= 4 && seq_at(copy_argv(b1, 3, 12672), 12672, 20808, 16) != 0) ? 1 : 0 in
   ensure_dag_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   (let bo = out_reset(b1) in
    let bo1 = out_cstr(bo, 21200) in let bo2 = out_i64(bo1, dry) in
    let bo3 = out_cstr(bo2, 21228) in let fl = out_flush(bo3, 1) in
    fl >= -999999999 ? 0 : 0));


effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn dispatch_main(b:int) -> int =
  let b0 = init_occ_strs(init_sha256_k(init_arch3_strs(init_p33_strs(init_serve_strs(init_pool(b)))))) in
  let argc = cli_argc() in
  argc < 2 ?
    (let rc = write_all(b0, 1, 16894, 299) in rc >= -999999999 ? 0 : 0) :
  (let b1 = copy_argv(b0, 1, 12672) in
   (seq_at(b1, 12672, 16641, 16) != 0 ||
    seq_at(b1, 12672, 16648, 16) != 0) ?
     (let rc = write_all(b1, 1, 16894, 299) in rc >= -999999999 ? 0 : 0) :
   (seq_at(b1, 12672, 16600, 16) != 0 ?
     (argc < 3 ? 2 :
      (let b2 = copy_argv(b1, 2, 8192) in
       ensure_dag_dirs(b2, 8192) != 0 ?
         (let e = emit_err(b2, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
         (let rc = write_all(b2, 1, 17194, 24) in rc >= -999999999 ? 0 : 0))) :
   (seq_at(b1, 12672, 16605, 16) != 0 ? cmd_cas_put(b1) :
   (seq_at(b1, 12672, 16613, 16) != 0 ? cmd_diff(b1) :
   (seq_at(b1, 12672, 16618, 16) != 0 ? cmd_dag_commit(b1) :
   (seq_at(b1, 12672, 16629, 16) != 0 ? cmd_materialize(b1) :
  (seq_at(b1, 12672, 17900, 16) != 0 ? cmd_serve(b1) :
  (seq_at(b1, 12672, 18084, 16) != 0 ? cmd_impact_v2(b1) :
  (seq_at(b1, 12672, 20500, 16) != 0 ? cmd_query(b1) :
  (seq_at(b1, 12672, 20512, 16) != 0 ? cmd_graph(b1) :
  (seq_at(b1, 12672, 20736, 16) != 0 ? cmd_lease(b1) :
  (seq_at(b1, 12672, 20744, 16) != 0 ? cmd_occ_commit(b1) :
  (seq_at(b1, 12672, 20752, 16) != 0 ? cmd_batch_commit(b1) :
  (seq_at(b1, 12672, 20768, 16) != 0 ? cmd_gc(b1) :
   (let e = emit_err(b1, 16806, 12672, 16854) in (e >= 0 ? 2 : 2))))))))))))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(12582912) in
  dispatch_main(b);
