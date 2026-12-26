  let o16 = p33_out_u8(o15, 116) in
  let o17 = p33_out_u8(o16, 121) in
  let o18 = p33_out_u8(o17, 34) in
  o18;

// Classify symbol at off into: 1=office, 2=game, 3=server, 4=stdlib, 5=symstore, 0=other
effect(mmap)
fn a3_classify_ns(b:int, off:int) -> int =
  let sl = slen_at(b, off, 160) in
  (sl >= 8 && p33_eq_at(b, off, 20564, 8) != 0) ? 1 :
  ((sl >= 6 && p33_eq_at(b, off, 20576, 6) != 0) ? 2 :
   ((sl >= 8 && p33_eq_at(b, off, 20588, 8) != 0) ? 3 :
    ((sl >= 5 && p33_eq_at(b, off, 20600, 5) != 0) ? 4 :
     ((sl >= 10 && p33_eq_at(b, off, 20612, 10) != 0) ? 5 :
      (p33_line_has(b, off, off + sl, 18704, 4) != 0 ? 1 :
       (p33_line_has(b, off, off + sl, 18720, 6) != 0 ? 1 :
        (p33_line_has(b, off, off + sl, 18712, 4) != 0 ? 4 :
         (p33_line_has(b, off, off + sl, 18732, 3) != 0 ? 5 : 0))))))));

effect(mmap)
fn a3_out_dom_name(b:int, dom:int) -> int =
  dom == 1 ? out_cstr(b, 20628) :
  (dom == 2 ? out_cstr(b, 20640) :
   (dom == 3 ? out_cstr(b, 20652) :
    (dom == 4 ? out_cstr(b, 20664) :
     (dom == 5 ? out_cstr(b, 20676) : out_cstr(b, 20692)))));

effect(mmap)
fn a3_out_gates(b:int, dom:int) -> int =
  dom == 1 ? a3_l_gates_off(b) :
  (dom == 2 ? a3_l_gates_gam(b) :
   (dom == 3 ? a3_l_gates_srv(b) :
    (dom == 4 ? a3_l_gates_std(b) :
     (dom == 5 ? a3_l_gates_sym(b) : a3_l_gates_oth(b)))));

effect(mmap)
fn a3_out_invs(b:int, dom:int) -> int =
  dom == 1 ? a3_l_invs_off(b) :
  (dom == 2 ? a3_l_invs_gam(b) :
   (dom == 3 ? a3_l_invs_srv(b) :
    (dom == 4 ? a3_l_invs_std(b) :
     (dom == 5 ? a3_l_invs_sym(b) : a3_l_invs_oth(b)))));

// Rebuild sorted <store>/dag/REFS_INDEX atomically from G_REFS (cnt > 0)
effect(mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close)
fn a3_rebuild_refs_index(b:int, store:int, cnt:int) -> int =
  cnt <= 0 ? 0 :
  (let z0 = wr64(b, 2504, 0) in
   let b1 = iterate(ridx_emit_row, cnt, b) + (z0 & 0) in
   let ri_len = rd64(b1, 2504) in
   let b_dir = build_path4(b1, 11648, store, 16693, 0, 0) in
   let b_p = build_path4(b_dir, 10112, store, 16693, 19584, 0) in
   ri_len > 0 ? write_file_atomic(b_p, 11648, 10112, 1310720, ri_len, 0) : 0);

// Load refs using fast REFS_INDEX first (1 openat+read+close), fallback to collect_refs+sort+auto-refresh
effect(mmap, openat, fstat, getdents64, read, write, fsync, mkdir, unlink, rename, getpid, close)
fn a3_load_store_refs(b:int, store:int) -> int =
  load_refs_index(b, store) == 0 ?
    (let _w = wr64(b, 3200, 1) in rd64(b, 2176)) :
    (let z0 = wr64(b, 3200, 0) in
     let cr = collect_refs(b, store) in
     cr != 0 ? -1 :
       (let b2 = sort_refs_by_name(b) in
        let cnt = rd64(b2, 2176) in
        let rb = cnt > 0 ? a3_rebuild_refs_index(b2, store, cnt) : 0 in
        cnt));

// Single pass over G_REFS to gather exact_idx, match_cnt, domain stats, total_bytes
effect(mmap)
fn a3_scan_step(b:int, i:int) -> int =
  let tot = rd64(b, 2176) in
  i >= tot ? b :
  (let ent = 6553600 + i * 320 in
   let sym = ent + 144 in
   let dom = a3_classify_ns(b, sym) in
   let sz = rd64(b, ent + 304) in
   let add_sz = sz > 0 ? sz : 0 in
   let dslot = dom == 1 ? 3232 : (dom == 2 ? 3240 : (dom == 3 ? 3248 : (dom == 4 ? 3256 : (dom == 5 ? 3264 : 3272)))) in
   let z1 = wr64(b, 3224, rd64(b, 3224) + add_sz) + wr64(b, dslot, rd64(b, dslot) + 1) in
   let ex_hit = seq_at(b, sym, 8500000, 160) != 0 ? 1 : 0 in
   let z2 = (z1 & 0) + ((ex_hit != 0) ? ((wr64(b, 3208, i) + wr64(b, 3288, dom))) : (0)) in
   let ql = rd64(b, 3296) in
   let px_hit = (ql > 0 && slen_at(b, sym, 160) >= ql && p33_eq_at(b, sym, 8500000, ql) != 0) ? 1 : 0 in
   let z3 = (z2 & 0) + ((px_hit != 0) ? (wr64(b, 3216, rd64(b, 3216) + 1)) : (0)) in
   (z3 & 0) + b);

effect(mmap)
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
  1;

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
         0) :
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
         0)) :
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
        0) :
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
        0))));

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
       0) :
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
       0)));

effect(fs_rw, mmap)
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
   1)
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
   1);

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
      0) :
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
      0)));

// serve <store> [--no-fsync]
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_serve(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 17900, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let do_sync = (argc >= 4 && seq_at(copy_argv(b1, 3, 12672), 12672, 17910, 16) != 0) ? 0 : 1 in
   let z = wr64(b1, 2748, do_sync) + wr64(b1, 2756, 0) in
   ensure_dag_dirs(b1, 8192) != 0 ?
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
  let z = buf_set_byte(b, 21188, 0) + buf_set_byte(b, 21192, 125) + buf_set_byte(b, 21193, 10) + buf_set_byte(b, 21194, 0) + buf_set_byte(b, 21200, 123) + buf_set_byte(b, 21201, 34) + buf_set_byte(b, 21202, 111) + buf_set_byte(b, 21203, 112) + buf_set_byte(b, 21204, 34) + buf_set_byte(b, 21205, 58) + buf_set_byte(b, 21206, 34) + buf_set_byte(b, 21207, 103) + buf_set_byte(b, 21208, 99) + buf_set_byte(b, 21209, 34) + buf_set_byte(b, 21210, 44) + buf_set_byte(b, 21211, 34) + buf_set_byte(b, 21212, 100) + buf_set_byte(b, 21213, 114) + buf_set_byte(b, 21214, 121) + buf_set_byte(b, 21215, 95) + buf_set_byte(b, 21216, 114) + buf_set_byte(b, 21217, 117) + buf_set_byte(b, 21218, 110) + buf_set_byte(b, 21219, 34) + buf_set_byte(b, 21220, 58) + buf_set_byte(b, 21221, 0) + buf_set_byte(b, 21228, 44) + buf_set_byte(b, 21229, 34) + buf_set_byte(b, 21230, 111) + buf_set_byte(b, 21231, 107) + buf_set_byte(b, 21232, 34) + buf_set_byte(b, 21233, 58) + buf_set_byte(b, 21234, 49) + buf_set_byte(b, 21235, 125) + buf_set_byte(b, 21236, 10) + buf_set_byte(b, 21237, 0) + buf_set_byte(b, 21240, 69) + buf_set_byte(b, 21241, 95) + buf_set_byte(b, 21242, 73) + buf_set_byte(b, 21243, 78) + buf_set_byte(b, 21244, 86) + buf_set_byte(b, 21245, 65) + buf_set_byte(b, 21246, 82) + buf_set_byte(b, 21247, 73) + buf_set_byte(b, 21248, 65) + buf_set_byte(b, 21249, 78) + buf_set_byte(b, 21250, 84) + buf_set_byte(b, 21251, 0) + buf_set_byte(b, 21260, 102) + buf_set_byte(b, 21261, 105) + buf_set_byte(b, 21262, 120) + buf_set_byte(b, 21263, 95) + buf_set_byte(b, 21264, 115) + buf_set_byte(b, 21265, 121) + buf_set_byte(b, 21266, 110) + buf_set_byte(b, 21267, 116) + buf_set_byte(b, 21268, 97) + buf_set_byte(b, 21269, 120) + buf_set_byte(b, 21270, 95) + buf_set_byte(b, 21271, 101) + buf_set_byte(b, 21272, 102) + buf_set_byte(b, 21273, 102) + buf_set_byte(b, 21274, 101) + buf_set_byte(b, 21275, 99) + buf_set_byte(b, 21276, 116) + buf_set_byte(b, 21277, 95) + buf_set_byte(b, 21278, 99) + buf_set_byte(b, 21279, 111) + buf_set_byte(b, 21280, 110) + buf_set_byte(b, 21281, 116) + buf_set_byte(b, 21282, 114) + buf_set_byte(b, 21283, 97) + buf_set_byte(b, 21284, 99) + buf_set_byte(b, 21285, 116) + buf_set_byte(b, 21286, 0) in
  b + (z & 0);
effect(mmap)
fn init_occ_strs(b:int) -> int = init_occ_strs_6(init_occ_strs_5(init_occ_strs_4(init_occ_strs_3(init_occ_strs_2(init_occ_strs_1(init_occ_strs_0(b)))))));
effect(mmap, openat, write, fsync, close)
fn append_file_sync(b:int, path_off:int, data_off:int, len:int, do_sync:int) -> int =
  let fd = sys_openat(-100, b + path_off, 656449, 384) in
  fd < 0 ? -1 :
  (let wr = write_all(b, fd, data_off, len) in
   let fs = wr >= 0 ? (do_sync != 0 ? sys_fsync(fd) : 0) : -1 in
   let c0 = sys_close(fd) in
   wr >= 0 ? 0 : -1);

// ---- Fail-closed parse/effect/signature invariant check for .gs source ----
// Scalar slots (free in gs_symstore_dag.gs):
//   3432=paren, 3440=brace, 3448=brack, 3456=in_str, 3464=in_cmt, 3472=esc,
//   3480=err, 3488=src_off, 3496=fn_cnt, 3504=arrow_cnt, 3512=in_eff, 3520=src_len, 3528=eff_chars
effect(mmap)
fn is_id_ch(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn is_eff_ch(c:int) -> int =
  (is_id_ch(c) != 0 || c == 44 || c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(mmap)
fn ver_step(b:int, i:int) -> int =
  let err = rd64(b, 3480) in
  err != 0 ? b :
  (let off = rd64(b, 3488) in
   let c = buf_byte(b, off + i) in
   let md = rd64(b, 3536) in
   (md != 0 && rd64(b, 3464) != 0) ?
     (c == 10 ? (b + ((wr64(b, 3464, 0) + wr64(b, 3536, 0)) & 0)) : (c == 0 ? (b + (wr64(b, 3480, 1) & 0)) : b)) :
   (let is_sp = c < 64 ? ((179237575196673 >> c) & 1) : (c < 128 ? ((2882304174505066496 >> (c - 64)) & 1) : 0) in
   (is_sp == 0 && md == 0) ? b :
  (let slen = rd64(b, 3520) in
   let in_cmt = rd64(b, 3464) in
   let in_str = rd64(b, 3456) in
   let esc = rd64(b, 3472) in
   let in_eff = rd64(b, 3512) in
   let z_tok = (in_cmt != 0 || in_str != 0 || in_eff != 0) ? 0 :
    (let prev_ok = (i == 0 || is_id_ch(buf_byte(b, off + i - 1)) == 0) ? 1 : 0 in
     let z_fn = (prev_ok == 1 && i + 2 < slen && c == 102 &&
                 buf_byte(b, off + i + 1) == 110 &&
                 (buf_byte(b, off + i + 2) == 32 || buf_byte(b, off + i + 2) == 9)) ?
                wr64(b, 3496, rd64(b, 3496) + 1) : 0 in
     let z_ar = (i + 1 < slen && c == 45 && buf_byte(b, off + i + 1) == 62) ?
                wr64(b, 3504, rd64(b, 3504) + 1) : 0 in
     let z_ef = (prev_ok == 1 && i + 6 < slen && c == 101 &&
                 buf_byte(b, off + i + 1) == 102 && buf_byte(b, off + i + 2) == 102 &&
                 buf_byte(b, off + i + 3) == 101 && buf_byte(b, off + i + 4) == 99 &&
                 buf_byte(b, off + i + 5) == 116 && buf_byte(b, off + i + 6) == 40) ?
                wr64(b, 3512, 1) : 0 in
     z_fn + z_ar + z_ef) in
  let z = err != 0 ? 0 :
    (c == 0 ? wr64(b, 3480, 1) :
     (in_cmt != 0 ? (c == 10 ? wr64(b, 3464, 0) : 0) :
      (in_str != 0 ?
        (esc != 0 ? wr64(b, 3472, 0) :
         (c == 92 ? wr64(b, 3472, 1) : (c == 34 ? wr64(b, 3456, 0) : 0))) :
        (in_eff == 2 ?
          (c == 41 ?
            ((rd64(b, 3528) <= 0 ? wr64(b, 3480, 6) : 0) +
             wr64(b, 3512, 0) + wr64(b, 3528, 0) +
             (rd64(b, 3432) <= 0 ? wr64(b, 3480, 2) : wr64(b, 3432, rd64(b, 3432) - 1))) :
           (is_eff_ch(c) == 0 ? wr64(b, 3480, 5) :
            (is_id_ch(c) != 0 ? wr64(b, 3528, rd64(b, 3528) + 1) : 0))) :
         (in_eff == 1 && c == 40 ?
            (wr64(b, 3512, 2) + wr64(b, 3528, 0) + wr64(b, 3432, rd64(b, 3432) + 1)) :
          (c == 47 && i + 1 < slen && buf_byte(b, off + i + 1) == 47 ? wr64(b, 3464, 1) :
           (c == 34 ? wr64(b, 3456, 1) :
            (c == 40 ? wr64(b, 3432, rd64(b, 3432) + 1) :
             (c == 41 ? (rd64(b, 3432) <= 0 ? wr64(b, 3480, 2) : wr64(b, 3432, rd64(b, 3432) - 1)) :
              (c == 123 ? wr64(b, 3440, rd64(b, 3440) + 1) :
               (c == 125 ? (rd64(b, 3440) <= 0 ? wr64(b, 3480, 3) : wr64(b, 3440, rd64(b, 3440) - 1)) :
                (c == 91 ? wr64(b, 3448, rd64(b, 3448) + 1) :
                 (c == 93 ? (rd64(b, 3448) <= 0 ? wr64(b, 3480, 4) : wr64(b, 3448, rd64(b, 3448) - 1)) : 0))))))))))))) in
   let zm = wr64(b, 3536, rd64(b, 3464) | rd64(b, 3456) | rd64(b, 3512)) in
   b + ((z_tok + z + zm) & 0))));

fn ver_has_sp(q:int) -> int =
  let m = 9259542123273814144 in
  let o = 72340172838076673 in
  let x0 = q in
  let x1 = q ^ 2459565876494606882 in
  let x2 = q ^ 2893606913523066920 in
  let x3 = q ^ 2965947086361143593 in
  let x4 = q ^ 3255307777713450285 in
  let x5 = q ^ 3399988123389603631 in
  let x6 = q ^ 6582955728264977243 in
  let x7 = q ^ 6727636073941130589 in
  let x8 = q ^ 8897841259083430779 in
  let x9 = q ^ 9042521604759584125 in
  let pm = ((((x0 - o) & (x0 ^ -1)) | ((x1 - o) & (x1 ^ -1)) | ((x2 - o) & (x2 ^ -1)) | ((x3 - o) & (x3 ^ -1)) |
             ((x4 - o) & (x4 ^ -1)) | ((x5 - o) & (x5 ^ -1)) | ((x6 - o) & (x6 ^ -1)) | ((x7 - o) & (x7 ^ -1)) |
             ((x8 - o) & (x8 ^ -1)) | ((x9 - o) & (x9 ^ -1))) & m) in
  pm != 0 ? 1 :
  (let f0 = q ^ 7378697629483820646 in
   let n1 = (q >> 8) ^ 7957419012188434030 in
   let q2 = q >> 16 in
   let s2 = q2 ^ 2314885530818453536 in
   let t2 = q2 ^ 651061555542690057 in
   let has_fn = (((f0 - o) & (f0 ^ -1)) & ((n1 - o) & (n1 ^ -1)) &
                 (((s2 - o) & (s2 ^ -1)) | ((t2 - o) & (t2 ^ -1))) & 141289400074368) in
   has_fn != 0 ? 1 :
   ((((q >> 56) & 255) == 102 || ((q >> 48) & 65535) == 28262 ||
     ((q >> 56) & 255) == 101 || ((q >> 48) & 65535) == 26213 ||
     ((q >> 40) & 16777215) == 6710885 || ((q >> 32) & 4294967295) == 1701209701 ||
     ((q >> 24) & 1099511627775) == 426902972005 || ((q >> 16) & 281474976710655) == 127970251794021) ? 1 : 0));

effect(mmap)
fn ver_step8(b:int, g:int) -> int =
  let err = rd64(b, 3480) in
  err != 0 ? b :
  (let off = rd64(b, 3488) in
   let i = g << 3 in
   let md = rd64(b, 3536) in
   let q = buf_u64(b, off + i) in
   let sp = md == 0 ? ver_has_sp(q) :
     ((rd64(b, 3464) != 0 && rd64(b, 3456) == 0 && rd64(b, 3512) == 0) ?
       (let x1 = q ^ 723401728380766730 in
        ((((q - 72340172838076673) & (q ^ -1)) | ((x1 - 72340172838076673) & (x1 ^ -1))) & -9187201950435737472) != 0 ? 1 : 0) : 1) in
   sp == 0 ? b :
   ver_step(ver_step(ver_step(ver_step(ver_step(ver_step(ver_step(ver_step(b, i), i + 1), i + 2), i + 3), i + 4), i + 5), i + 6), i + 7));

effect(mmap)
fn verify_gs_source(b:int, src_off:int, len:int) -> int =
  len <= 0 ? -1 :
  (let z = wr64(b, 3432, 0) + wr64(b, 3440, 0) + wr64(b, 3448, 0) +
           wr64(b, 3456, 0) + wr64(b, 3464, 0) + wr64(b, 3472, 0) +
           wr64(b, 3480, 0) + wr64(b, 3488, src_off) +
           wr64(b, 3496, 0) + wr64(b, 3504, 0) + wr64(b, 3512, 0) +
           wr64(b, 3520, len) + wr64(b, 3528, 0) + wr64(b, 3536, 0) in
   let n8 = len >> 3 in
   let b0 = n8 > 0 ? iterate(ver_step8, n8, b + (z & 0)) : (b + (z & 0)) in
   let base = n8 << 3 in
   let rem = len & 7 in
   let b1 = rem > 0 ?
     (let b_a = ver_step(b0, base) in
      rem == 1 ? b_a :
      (let b_b = ver_step(b_a, base + 1) in
       rem == 2 ? b_b :
       (let b_c = ver_step(b_b, base + 2) in
        rem == 3 ? b_c :
        (let b_d = ver_step(b_c, base + 3) in
         rem == 4 ? b_d :
         (let b_e = ver_step(b_d, base + 4) in
          rem == 5 ? b_e :
          (let b_f = ver_step(b_e, base + 5) in
           rem == 6 ? b_f : ver_step(b_f, base + 6))))))) : b0 in
   (rd64(b1, 3480) == 0 && rd64(b1, 3456) == 0 && rd64(b1, 3512) == 0 &&
    rd64(b1, 3432) == 0 && rd64(b1, 3440) == 0 && rd64(b1, 3448) == 0 &&
    rd64(b1, 3504) >= rd64(b1, 3496)) ? 0 : -1);

effect(time, mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close, proc)
fn write_obj_excl_lazy(b:int, dir_off:int, final_off:int, data_off:int, len:int, do_sync:int, allow_exist:int, bm_off:int) -> int =
  let fd0 = sys_openat(-100, b + final_off, 655553, 384) in
  let fd = (fd0 == -2) ?
    (let m = mkdir_ok(b, dir_off) in
     let zm = m == 0 ? buf_set_byte(b, bm_off, 1) : 0 in
     (m == 0 ? sys_openat(-100, b + final_off, 655553, 384) : -1) + (zm & 0)) : fd0 in
  fd == -17 ? (allow_exist != 0 ? 0 : 3) :
  (fd < 0 ? -1 :
   (let wr = write_all(b, fd, data_off, len) in
    wr < 0 ?
      (let c1 = sys_close(fd) in let u1 = sys_unlink(b + final_off) in -1) :
      (let fs = do_sync != 0 ? sys_fsync(fd) : 0 in
       let c2 = sys_close(fd) in
       (fs + c2) >= -4096 ? 0 : 0)));

effect(time, mmap, fsync, mkdir, unlink, rename, getpid)
fn ensure_shard_dirs_fast(b:int, prechecked:int) -> int =
  let sc0 = buf_byte(b, 12800) in
  let sc1 = buf_byte(b, 12801) in
  let oc0 = buf_byte(b, 12928) in
  let oc1 = buf_byte(b, 12929) in
  let s_idx = (((sc0 < 58 ? (sc0 - 48) : (sc0 - 87)) & 15) << 4) | ((sc1 < 58 ? (sc1 - 48) : (sc1 - 87)) & 15) in
  let o_idx = (((oc0 < 58 ? (oc0 - 48) : (oc0 - 87)) & 15) << 4) | ((oc1 < 58 ? (oc1 - 48) : (oc1 - 87)) & 15) in
  let need_o = (prechecked == 0 || buf_byte(b, 8999256 + o_idx) == 0) ? 1 : 0 in
  let need_s = (prechecked == 0 || buf_byte(b, 8999000 + s_idx) == 0) ? 1 : 0 in
  let mk_o = need_o != 0 ? mkdir_ok(b, 10624) : 0 in
  let mk_s = need_s != 0 ? ((mkdir_ok(b, 11136) != 0 || (rd64(b, 3608) == 0 && mkdir_ok(b, 11648) != 0)) ? -1 : 0) : 0 in
  let z_mk = ((need_o != 0 && mk_o == 0 && prechecked != 0) ? buf_set_byte(b, 8999256 + o_idx, 1) : 0) +
             ((need_s != 0 && mk_s == 0 && prechecked != 0) ? buf_set_byte(b, 8999000 + s_idx, 1) : 0) in
  ((mk_o != 0 || mk_s != 0) ? -1 : 0) + (z_mk & 0);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn occ_commit_core(b:int, emit_json:int, do_sync:int, prechecked:int) -> int =
  let bi = prechecked != 0 ? rd64(b, 3576) : 512 in
  let meta = 9000000 + (bi << 8) in
  let is_c = (prechecked != 0 && bi < 512 && rd64(b, meta) == 1) ? 1 : 0 in
  let data_off = is_c != 0 ? rd64(b, meta + 8) : 262144 in
  let prop_len = is_c != 0 ? rd64(b, meta + 16) : read_file_into(b, 14480, 262144, 1048576) in
  prop_len <= 0 ?
    (emit_json != 0 ? (let e = emit_err(b, 16783, 14480, 16820) in (e >= 0 ? 1 : 1)) : 1) :
  ((prechecked == 0 && verify_gs_source(b, data_off, prop_len) != 0) ?
    (emit_json != 0 ? (let e = emit_err(b, 21240, 14480, 21260) in (e >= 0 ? 4 : 4)) : 4) :
  ((prechecked == 0 && ensure_dag_dirs(b, 8192) != 0) ?
    (emit_json != 0 ? (let e = emit_err(b, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) : 1) :
  (let b_txd = prechecked == 0 ? build_path4(b, 12160, 8192, 20784, 0, 0) : b in
   (prechecked == 0 && mkdir_ok(b_txd, 12160) != 0) ?
     (emit_json != 0 ? (let e = emit_err(b_txd, 16762, 12160, 16820) in (e >= 0 ? 1 : 1)) : 1) :
   (let b8 = is_c != 0 ?
      (let c1 = copy_bytes(b_txd, 12800, meta + 24, 65) in
       let c2 = copy_bytes(c1, 12928, meta + 88, 65) in
       copy_bytes(c2, 13056, meta + 152, 65)) :
      (let symlen = slen_at(b_txd, 8500000, 256) in
       let b6 = sha256_hex_at(b_txd, 8500000, symlen, 12800) in
       let b7 = sha256_hex_at(b6, data_off, prop_len, 12928) in
       compute_sig_sha(b7, data_off, prop_len, 13056)) in
    let b9 = make_shard2(b8, 13696, 12800) in
    let b10 = make_shard2(b9, 13704, 12928) in
    let b11 = build_store_dir(b10, 10624, 16398, 7, 13704) in
    let b12 = build_store_dir(b11, 11136, 16406, 4, 13696) in
    let b13 = rd64(b12, 3608) != 0 ? b12 : build_store_dir(b12, 11648, 16411, 6, 13696) in
    (prechecked == 0 && ensure_shard_dirs_fast(b13, 0) != 0) ?
      (emit_json != 0 ? (let e = emit_err(b13, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) : 1) :
    (let b15 = rd64(b13, 3608) != 0 ? b13 : build_store_file(b13, 9600, 16411, 6, 13696, 12800, 16702, 6) in
     (rd64(b13, 3608) == 0 && acquire_lease(b15, 9600) != 0) ?
       (emit_json != 0 ? (let e = emit_err(b15, 16770, 8500000, 16844) in (e >= 0 ? 3 : 3)) : 3) :
     (let b17 = build_store_file(b15, 10112, 16406, 4, 13696, 12800, 16551, 4) in
      let exp_none = (prechecked != 0 && seq_at(b17, 15104, 16683, 8) != 0) ? 1 : 0 in
      let has_prev = exp_none != 0 ? 0 : (read_ref_record(b17, 10112, 13184, 13440, 13312) == 0 ? 1 : 0) in
      let prev_str = has_prev != 0 ? 13184 : 16683 in
      seq_at(b17, 15104, prev_str, 128) == 0 ?
        (let ul = rd64(b17, 3608) != 0 ? 0 : sys_unlink(b17 + 9600) in
         emit_json != 0 ?
           (let bo = out_reset(b17) in
            let bo1 = out_cstr(bo, 20956) in let bo2 = out_cstr(bo1, 8500000) in
            let bo3 = out_cstr(bo2, 21004) in let bo4 = out_cstr(bo3, 15104) in
            let bo5 = out_cstr(bo4, 21024) in let bo6 = out_cstr(bo5, prev_str) in
            let bo7 = out_cstr(bo6, 21044) in let fl = out_flush(bo7, 1) in
            3) :
           3) :
      (let b19 = build_store_file(b17, 8704, 16398, 7, 13704, 12928, 16697, 3) in
       let ow_rc = prechecked != 0 ? write_obj_excl_lazy(b19, 10624, 8704, data_off, prop_len, do_sync, 1, 8999256) : write_file_atomic_fast(b19, 10624, 8704, data_off, prop_len, do_sync) in
       ow_rc != 0 ? (let ul = rd64(b19, 3608) != 0 ? 0 : sys_unlink(b19 + 9600) in 1) :
       (let z_ok = wr64(b19, 15376, 8247280737127965307) + wr64(b19, 15384, 2909557) in
        let t0 = buf_app_cstr(b19 + (z_ok & 0), 15376, 11, 21061, 500) in
        let t1 = buf_app_cstr(b19, 15376, t0, 8500000, 500) in
        let t2 = buf_app_cstr(b19, 15376, t1, 20852, 500) in
        let t3 = buf_app_cstr(b19, 15376, t2, prev_str, 500) in
        let z_s = buf_set_byte(b19, 15376 + t3, 34) + wr64(b19, 15377 + t3, 2466321547698315820) in
        let t_s8 = (z_s & 0) + t3 + 9 in
        let t_s9 = buf_app_bytes(b19, 15376, t_s8, 12928, 64, 500) in
        let t4 = buf_app_cstr(b19, 15376, t_s9, 21088, 500) in
        let t5 = buf_app_bytes(b19, 15376, t4, 12928, 64, 500) in
        let t6 = buf_app_cstr(b19, 15376, t5, 21108, 500) in
        let t7 = buf_app_bytes(b19, 15376, t6, 13056, 64, 500) in
        let t8 = buf_app_cstr(b19, 15376, t7, 21124, 500) in
        let t9 = buf_append_i64(b19, 15376, t8, prop_len) in
        let t10 = buf_app_cstr(b19, 15376, t9, 21140, 510) in
        let tx_prev = prechecked != 0 ? rd64(b19, 3584) : 0 in
        let tx_need_fl = (prechecked != 0 && (tx_prev + t10) > 260000) ? 1 : 0 in
        let b_txp = (prechecked == 0 || tx_need_fl != 0) ? build_path4(b19, 12160, 8192, 20784, 20792, 0) : b19 in
        let fl_rc = tx_need_fl != 0 ? append_file_sync(b_txp, 12160, 9131072, tx_prev, 0) : 0 in
        let tx_base = tx_need_fl != 0 ? 0 : tx_prev in
        let b_txw = (prechecked != 0 && fl_rc == 0) ?
          (let bc = copy_bytes(b_txp, 9131072 + tx_base, 15376, t10) in
           bc + (wr64(bc, 3584, tx_base + t10) & 0)) : b_txp in
        let tx_rc = prechecked == 0 ? append_file_sync(b_txw, 12160, 15376, t10, do_sync) : fl_rc in
        tx_rc != 0 ? (let ul = rd64(b_txw, 3608) != 0 ? 0 : sys_unlink(b_txw + 9600) in 1) :
        (let p0 = buf_app_bytes(b_txw, 15376, 0, 12928, 64, 508) in
         let p1 = buf_app_u8(b_txw, 15376, p0, 9, 508) in
         let p2 = buf_app_cstr(b_txw, 15376, p1, 8500000, 508) in
         let p3 = buf_app_u8(b_txw, 15376, p2, 9, 508) in
         let p4 = buf_app_bytes(b_txw, 15376, p3, 13056, 64, 508) in
         let p4t = buf_app_u8(b_txw, 15376, p4, 9, 508) in
         let p4s = buf_append_i64(b_txw, 15376, p4t, prop_len) in
         let p5 = buf_app_u8(b_txw, 15376, p4s, 10, 510) in
         let rw_rc = (prechecked != 0 && has_prev == 0) ? write_obj_excl_lazy(b_txw, 11136, 10112, 15376, p5, do_sync, 0, 8999000) : write_file_atomic_fast(b_txw, 11136, 10112, 15376, p5, do_sync) in
         let z_rb = (prechecked != 0 && rw_rc != 0) ? wr64(b_txw, 3584, tx_base) : 0 in
         let ul = rd64(b_txw, 3608) != 0 ? (z_rb & 0) : sys_unlink(b_txw + 9600 + (z_rb & 0)) in
         let b_ri = (prechecked == 0 && rw_rc == 0) ? build_path4(b_txw, 12160, 8192, 16693, 19584, 0) : b_txw in
         let ul_ri = (prechecked == 0 && rw_rc == 0) ? sys_unlink(b_ri + 12160) : 0 in
         rw_rc != 0 ? 1 :
         (emit_json != 0 ?
           (let bo = out_reset(b_txw) in
            let bo1 = out_cstr(bo, 20884) in let bo2 = out_cstr(bo1, 8500000) in
            let bo3 = out_cstr(bo2, 20852) in let bo4 = out_cstr(bo3, prev_str) in
            let bo5 = out_cstr(bo4, 20912) in let bo6 = out_bytes(bo5, 12928, 64) in
            let bo7 = out_cstr(bo6, 20928) in let fl = out_flush(bo7, 1) in
            0) : 0))))))))));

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
      0))));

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
    occ_commit_core(b5, 1, 1, 0)));

// Pass 1: fail-closed validation of source parse/effect invariants + OCC base for ALL entries
effect(mmap, openat, fstat, read, close)
fn batch_val_step(b:int, i:int) -> int =
  let err = rd64(b, 3424) in
  let argc = rd64(b, 3400) in
  let idx = 3 + i * 3 in
  (err != 0 || (idx + 2) >= argc) ? b :
  (let b1 = copy_argv(b, idx, 8500000) in
   let b3 = copy_argv(b1, idx + 1, 14480) in
   let cur = rd64(b3, 3560) in
   let avail = 16700000 - cur in
   let use_c = (i < 512 && avail > 0) ? 1 : 0 in
   let dst_off = use_c != 0 ? cur : 262144 in
   let cap = use_c != 0 ? (avail > 1048576 ? 1048576 : avail) : 1048576 in
   let pl0 = read_small_file(b3, 14480, dst_off, cap) in let prop_len = (pl0 >= 0 && pl0 < cap) ? pl0 : read_file_into(b3, 14480, dst_off, cap) in
   prop_len <= 0 ? (b3 + (wr64(b3, 3424, 1) & 0)) :
   (verify_gs_source(b3, dst_off, prop_len) != 0 ? (b3 + (wr64(b3, 3424, 4) & 0)) :
    (let symlen = slen_at(b3, 8500000, 256) in
     let b4 = sha256_hex_at(b3, 8500000, symlen, 12800) in
     (use_c == 0 ? b4 :
      (let b8 = sha256_hex_at(b4, dst_off, prop_len, 12928) in
       let b9 = compute_sig_sha_reuse(b8, dst_off, prop_len, 12928, 13056) in
       let meta = 9000000 + (i << 8) in
       let z = wr64(b9, meta, 1) + wr64(b9, meta + 8, dst_off) + wr64(b9, meta + 16, prop_len) + wr64(b9, 3560, cur + prop_len) in
       let c1 = copy_bytes(b9 + (z & 0), meta + 24, 12800, 65) in
       let c2 = copy_bytes(c1, meta + 88, 12928, 65) in
       copy_bytes(c2, meta + 152, 13056, 65))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn batch_commit_step(b:int, i:int) -> int =
  let argc = rd64(b, 3400) in
  let idx = 3 + i * 3 in
  (idx + 2) >= argc ? b :
  (let b1 = copy_argv(b, idx, 8500000) in
   let b2 = (i < 512 && rd64(b1, 9000000 + (i << 8)) != 0) ? b1 : copy_argv(b1, idx + 1, 14480) in
   let b3 = copy_argv(b2, idx + 2, 15104) in
   let z0 = wr64(b3, 3576, i) in
   let rc = occ_commit_core(b3 + (z0 & 0), 0, 0, 1) in
   let z = rc == 0 ? wr64(b3, 3416, rd64(b3, 3416) + 1) : wr64(b3, 3424, rd64(b3, 3424) + 1) in
   b3 + (z & 0));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_batch_commit(b:int) -> int =
  let argc = cli_argc() in
  (argc < 6 || (((argc - 3) / 3) * 3) != (argc - 3)) ? (let e = emit_err(b, 16788, 20752, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1_s = copy_argv(b, 2, 8192) in let z_sl = wr64(b1_s, 3592, slen_at(b1_s, 8192, 512)) + wr64(b1_s, 3600, sys_getpid()) in let b1 = b1_s + (z_sl & 0) in
   let n = (argc - 3) / 3 in
   let z = wr64(b1, 3400, argc) + wr64(b1, 3416, 0) + wr64(b1, 3424, 0) + wr64(b1, 3560, 9393216) + wr64(b1, 3584, 0) in
   let bv = (z & 0) + (n > 0 ? iterate(batch_val_step, n, b1) : b1) in
   let val_err = rd64(bv, 3424) in
   val_err != 0 ?
     (let bo = out_reset(bv) in
      let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, 0) in
      let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, n) in
      let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in
      val_err) :
     ((ensure_dag_dirs(bv, 8192) != 0 || mkdir_ok(build_path4(bv, 12160, 8192, 20784, 0, 0), 12160) != 0) ?
        (let e = emit_err(bv, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
      (let b_lp = n > 0 ? build_path4(bv, 9600, 8192, 16411, 16702, 0) : bv in
       let bl_rc = n > 0 ? acquire_lease(b_lp, 9600) : 0 in
       bl_rc != 0 ?
         (let e = emit_err(b_lp, 16770, 8192, 16844) in (e >= 0 ? 3 : 3)) :
       (let z_bl = wr64(b_lp, 3608, 1) in
        let b2_raw = n > 0 ? iterate(batch_commit_step, n, b_lp + (z_bl & 0)) : b_lp in
        let z_bl0 = wr64(b2_raw, 3608, 0) in
        let b_lpu = n > 0 ? build_path4(b2_raw + (z_bl0 & 0), 9600, 8192, 16411, 16702, 0) : b2_raw in
        let ul_bl = n > 0 ? sys_unlink(b_lpu + 9600) : 0 in
        let b2 = b_lpu + (ul_bl & 0) in
      let ok_c = rd64(b2, 3416) in
      let fail_c = rd64(b2, 3424) in
      let b_ri = ok_c > 0 ? build_path4(b2, 12160, 8192, 16693, 19584, 0) : b2 in
      let ul_ri = ok_c > 0 ? sys_unlink(b_ri + 12160) : 0 in
      let tx_rem = rd64(b_ri, 3584) in
      let b_txd = ok_c > 0 ? build_path4(b_ri, 12160, 8192, 20784, 0, 0) : b_ri in
      let b_txp = ok_c > 0 ? build_path4(b_txd, 11648, 8192, 20784, 20792, 0) : b_txd in
      let tx_fl_rc = tx_rem > 0 ? append_file_sync(b_txp, 11648, 9131072, tx_rem, 0) : 0 in
      let fail_f = tx_fl_rc != 0 ? (fail_c + 1) : fail_c in
      let fd_tx = ok_c > 0 ? openat_ro_nf(b_txp, 11648) : -1 in
      let fs_tx = fd_tx >= 0 ? sys_fsync(fd_tx) : 0 in
      let cl_tx = fd_tx >= 0 ? sys_close(fd_tx) : 0 in
      let b_sd = ok_c > 0 ? fsync_dir(b_txp, 12160) : b_txp in
      let bo = out_reset(b_sd) in
      let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, ok_c) in
      let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, fail_f) in
      let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in
      fail_f == 0 ? 0 : 3))));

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
    0));


effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)

effect(mmap)
fn init_pack_strs(b:int) -> int =
  let z = wr64(b, 21300, 7453294854947430768) + buf_set_byte(b, 21308, 0) +
          wr64(b, 21316, 8026308887272776034) + wr64(b, 21324, 7161128223024704877) + buf_set_byte(b, 21332, 107) + buf_set_byte(b, 21333, 0) +
          wr64(b, 21340, 7809639168886464877) + wr64(b, 21348, 7738135719178500713) + buf_set_byte(b, 21356, 0) +
          wr64(b, 21364, 7863911818931937915) + wr64(b, 21372, 7596553776985896033) + wr64(b, 21380, 2480185289942590842) + wr64(b, 21388, 63919505744428) +
          wr64(b, 21400, 4189034201484567084) + buf_set_byte(b, 21408, 0) in
  b + (z & 0);

effect(mmap)
fn pack_ht_put_s(b:int, i:int) -> int =
  rd64(b, 3688) != 0 ? b :
  (let sl = 16777216 + (((rd64(b, 3664) + i) & 2047) << 7) in
   let so = rd64(b, 3672) in
   (rd64(b, sl) == 0 || memeq_at(b, sl, so, 64) != 0) ?
     (let c1 = copy_bytes(b, sl, so, 64) in
      let c2 = copy_bytes(c1, sl + 64, rd64(c1, 3680), 64) in
      c2 + (wr64(c2, 3688, 1) & 0)) : b);

effect(mmap)
fn pack_ht_put(b:int, sym_off:int, body_off:int) -> int =
  let z = wr64(b, 3664, rd64(b, sym_off) & 2047) + wr64(b, 3672, sym_off) + wr64(b, 3680, body_off) + wr64(b, 3688, 0) in
  let b1 = pack_ht_put_s(b + (z & 0), 0) in
  rd64(b1, 3688) != 0 ? b1 : iterate(pack_ht_put_s, 63, b1);

effect(mmap)
fn pack_ht_get_s(b:int, i:int) -> int =
  rd64(b, 3688) != 0 ? b :
  (let sl = 16777216 + (((rd64(b, 3664) + i) & 2047) << 7) in
   rd64(b, sl) == 0 ? (b + (wr64(b, 3688, 2) & 0)) :
   (memeq_at(b, sl, rd64(b, 3672), 64) != 0 ?
     (let oo = rd64(b, 3680) in
      let c1 = copy_bytes(b, oo, sl + 64, 64) in
      let z = buf_set_byte(c1, oo + 64, 0) + wr64(c1, 3688, 1) in
      c1 + (z & 0)) : b));

effect(mmap)
fn pack_ht_get(b:int, sym_off:int, out_off:int) -> int =
  let z = wr64(b, 3664, rd64(b, sym_off) & 2047) + wr64(b, 3672, sym_off) + wr64(b, 3680, out_off) + wr64(b, 3688, 0) in
  let b0 = pack_ht_get_s(b + (z & 0), 0) in
  let b1 = rd64(b0, 3688) != 0 ? b0 : iterate(pack_ht_get_s, 63, b0) in
  rd64(b1, 3688) == 1 ? 1 : 0;

effect(mmap)
fn pack_load_s(b:int, _i:int) -> int =
  rd64(b, 3656) != 0 ? b :
  (let pos = rd64(b, 3632) in
   let end = rd64(b, 3640) in
   (pos + 216) > end ? (b + (wr64(b, 3656, 1) & 0)) :
   (rd64(b, pos) != 3544415658971255623 ? (b + (wr64(b, 3656, -1) & 0)) :
    (let bl = rd64(b, pos + 8) in
     let sl = rd64(b, pos + 16) in
     (bl < 0 || sl < 0 || sl > 256 || (pos + 216 + sl + bl) > end) ? (b + (wr64(b, 3656, -1) & 0)) :
     (let bp = pack_ht_put(b, pos + 24, pos + 88) in
      bp + (wr64(bp, 3632, pos + 216 + sl + bl) & 0)))));

effect(mmap)
fn pack_load_rec(b:int, pos:int, end:int) -> int =
  let z = wr64(b, 3632, pos) + wr64(b, 3640, end) + wr64(b, 3656, 0) in
  let b1 = iterate(pack_load_s, 20000, b + (z & 0)) in
  rd64(b1, 3656) < 0 ? -1 : 0;

effect(mmap, openat, write, fsync, close)
fn pack_commit_emit(b:int, data_off:int, prop_len:int, prev_str:int) -> int =
  seq_at(b, 15104, prev_str, 128) == 0 ? (b + (wr64(b, 3424, rd64(b, 3424) + 1) & 0)) :
  (let symlen = slen_at(b, 8500000, 256) in
   let pb = rd64(b, 3616) in
   let need = 216 + symlen + prop_len in
   let pf_rc = (pb > 0 && (pb + need) > 7990000) ? append_file_sync(b, 11136, 17040000, pb, 0) : 0 in
   let pbase = (pb + need) > 7990000 ? 0 : pb in
   let is_huge = need > 7990000 ? 1 : 0 in
   pf_rc != 0 ? (b + (wr64(b, 3424, rd64(b, 3424) + 1) & 0)) :
   (let hdr = 17040000 + pbase in
    let zh = wr64(b, hdr, 3544415658971255623) + wr64(b, hdr + 8, prop_len) + wr64(b, hdr + 16, symlen) in
    let c1 = copy_bytes(b + (zh & 0), hdr + 24, 12800, 64) in
    let c2 = copy_bytes(c1, hdr + 88, 12928, 64) in
    let c3 = copy_bytes(c2, hdr + 152, 13056, 64) in
    let c4 = copy_bytes(c3, hdr + 216, 8500000, symlen) in
    let c5 = is_huge != 0 ?
      (let hf = append_file_sync(c4, 11136, 17040000, 216 + symlen, 0) in
       let bf = hf == 0 ? append_file_sync(c4, 11136, data_off, prop_len, 0) : -1 in
       c4 + ((hf | bf) & 0)) :
      copy_bytes(c4, hdr + 216 + symlen, data_off, prop_len) in
    let c6 = pack_ht_put(c5, 12800, 12928) in
    let z_pb = wr64(c6, 3616, is_huge != 0 ? 0 : (pbase + need)) in
    let z_ok = wr64(c6 + (z_pb & 0), 15376, 8247280737127965307) + wr64(c6, 15384, 2909557) in
    let t0 = buf_app_bytes(c6 + (z_ok & 0), 15376, 11, 21061, 21, 500) in
    let t1 = buf_app_bytes(c6, 15376, t0, 8500000, symlen, 500) in
    let t2 = buf_app_bytes(c6, 15376, t1, 20852, 10, 500) in
    let t3 = buf_app_bytes(c6, 15376, t2, prev_str, prev_str == 16683 ? 4 : 64, 500) in
    let z_s = buf_set_byte(c6, 15376 + t3, 34) + wr64(c6, 15377 + t3, 2466321547698315820) in
    let t_s9 = buf_app_bytes(c6, 15376, (z_s & 0) + t3 + 9, 12928, 64, 500) in
    let t4 = buf_app_bytes(c6, 15376, t_s9, 21088, 12, 500) in
    let t5 = buf_app_bytes(c6, 15376, t4, 12928, 64, 500) in
    let t6 = buf_app_bytes(c6, 15376, t5, 21108, 9, 500) in
    let t7 = buf_app_bytes(c6, 15376, t6, 13056, 64, 500) in
    let t8 = buf_app_bytes(c6, 15376, t7, 21124, 10, 500) in
    let t9 = buf_append_i64(c6, 15376, t8, prop_len) in
    let t10 = buf_app_bytes(c6, 15376, t9, 21140, 2, 510) in
    let txp = rd64(c6, 3584) in
    let tx_fl = (txp + t10) > 260000 ? append_file_sync(c6, 10624, 9131072, txp, 0) : 0 in
    let txb = (txp + t10) > 260000 ? 0 : txp in
    let bc = copy_bytes(c6, 9131072 + txb, 15376, t10) in
    let zf = wr64(bc, 3584, txb + t10) + wr64(bc, 3416, rd64(bc, 3416) + 1) in
    bc + ((zf | tx_fl) & 0)));
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn pack_commit_step(b:int, i:int) -> int =
  let argc = rd64(b, 3400) in
  let idx = 3 + i * 3 in
  (idx + 2) >= argc ? b :
  (let b1 = copy_argv(b, idx, 8500000) in
   let b3 = copy_argv(b1, idx + 2, 15104) in
   let meta = 9000000 + (i << 8) in
   let is_c = (i < 512 && rd64(b3, meta) == 1) ? 1 : 0 in
   is_c == 0 ?
     (let z0 = wr64(b3, 3576, i) in
      let rc = occ_commit_core(copy_argv(b3 + (z0 & 0), idx + 1, 14480), 0, 0, 1) in
      let z = rc == 0 ? wr64(b3, 3416, rd64(b3, 3416) + 1) : wr64(b3, 3424, rd64(b3, 3424) + 1) in
      b3 + (z & 0)) :
   (let data_off = rd64(b3, meta + 8) in
    let prop_len = rd64(b3, meta + 16) in
    let c1 = copy_bytes(b3, 12800, meta + 24, 65) in
    let c2 = copy_bytes(c1, 12928, meta + 88, 65) in
    let b8 = copy_bytes(c2, 13056, meta + 152, 65) in
    let in_ht = pack_ht_get(b8, 12800, 13184) in
    let exp_none = seq_at(b8, 15104, 16683, 8) != 0 ? 1 : 0 in
    let has_prev = in_ht != 0 ? 1 : (exp_none != 0 ? 0 :
      (let bs = make_shard2(b8, 13696, 12800) in
       let br = build_store_file(bs, 10112, 16406, 4, 13696, 12800, 16551, 4) in
       read_ref_record(br, 10112, 13184, 13440, 13312) == 0 ? 1 : 0)) in
    let prev_str = has_prev != 0 ? 13184 : 16683 in
    pack_commit_emit(b8, data_off, prop_len, prev_str)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_batch_commit_pack_tail(b_lp:int, n:int) -> int =
  let z_bl = wr64(b_lp, 3608, 1) in
  let b2_raw = n > 0 ? iterate(pack_commit_step, n, b_lp + (z_bl & 0)) : b_lp in
  let z_bl0 = wr64(b2_raw, 3608, 0) in
  let b2 = b2_raw + (z_bl0 & 0) in
  let ok_c = rd64(b2, 3416) in
  let fail_c = rd64(b2, 3424) in
  let pb = rd64(b2, 3616) in
  let pk_rc = pb > 0 ? append_file_sync(b2, 11136, 17040000, pb, 1) : 0 in
  let tx_rem = rd64(b2, 3584) in
  let tx_rc = tx_rem > 0 ? append_file_sync(b2, 10624, 9131072, tx_rem, 1) : 0 in
  let b_sd = ok_c > 0 ? fsync_dir(b2, 12160) : b2 in
  let ul_bl = n > 0 ? sys_unlink(b_sd + 9600) : 0 in
  let fail_f = (pk_rc != 0 || tx_rc != 0) ? (fail_c + 1) : fail_c in
  let bo = out_reset(b_sd + (ul_bl & 0)) in
  let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, ok_c) in
  let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, fail_f) in
  let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in
  fail_f == 0 ? 0 : 3;

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_batch_commit_pack(b:int) -> int =
  let argc = cli_argc() in
  (argc < 6 || (((argc - 3) / 3) * 3) != (argc - 3)) ? (let e = emit_err(b, 16788, 21316, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1_s = copy_argv(b, 2, 8192) in let z_sl = wr64(b1_s, 3592, slen_at(b1_s, 8192, 512)) + wr64(b1_s, 3600, sys_getpid()) in let b1 = b1_s + (z_sl & 0) in
   let n = (argc - 3) / 3 in
   let z = wr64(b1, 3400, argc) + wr64(b1, 3416, 0) + wr64(b1, 3424, 0) + wr64(b1, 3560, 9393216) + wr64(b1, 3584, 0) + wr64(b1, 3616, 0) in
   let bv = (z & 0) + (n > 0 ? iterate(batch_val_step, n, b1) : b1) in
   let val_err = rd64(bv, 3424) in
   val_err != 0 ?
     (let bo = out_reset(bv) in let bo1 = out_cstr(bo, 21148) in let bo2 = out_i64(bo1, 0) in
      let bo3 = out_cstr(bo2, 21180) in let bo4 = out_i64(bo3, n) in
      let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in val_err) :
   (let b_txd = build_path4(bv, 12160, 8192, 20784, 0, 0) in
    let b_txp = build_path4(b_txd, 10624, 8192, 20784, 20792, 0) in
    let b_pkp = build_path4(b_txp, 11136, 8192, 20784, 21300, 0) in
    (ensure_dag_dirs(b_pkp, 8192) != 0 || mkdir_ok(b_pkp, 12160) != 0) ?
      (let e = emit_err(b_pkp, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let b_lp = n > 0 ? build_path4(b_pkp, 9600, 8192, 16411, 16702, 0) : b_pkp in
     let bl_rc = n > 0 ? acquire_lease(b_lp, 9600) : 0 in
     bl_rc != 0 ? (let e = emit_err(b_lp, 16770, 8192, 16844) in (e >= 0 ? 3 : 3)) :
     (let plen = read_small_file(b_lp, 11136, 25040000, 8000000) in
      let lrc = plen > 0 ? pack_load_rec(b_lp, 25040000, 25040000 + plen) : 0 in
      lrc != 0 ? (let ul = sys_unlink(b_lp + 9600) in 1) :
      (cmd_batch_commit_pack_tail(b_lp, n))))));

effect(time, mmap, openat, write, fsync, mkdir, unlink, rename, getpid, close, proc)
fn mat_pack_s(b:int, _i:int) -> int =
  rd64(b, 3696) != 0 ? b :
  (let pos = rd64(b, 3632) in
   let end = rd64(b, 3640) in
   (pos + 216) > end ? (b + (wr64(b, 3696, 1) & 0)) :
   (rd64(b, pos) != 3544415658971255623 ? (b + (wr64(b, 3696, -1) & 0)) :
    (let bl = rd64(b, pos + 8) in
     let sl = rd64(b, pos + 16) in
     (bl < 0 || sl < 0 || sl > 256 || (pos + 216 + sl + bl) > end) ? (b + (wr64(b, 3696, -1) & 0)) :
     (let c1 = copy_bytes(b, 12800, pos + 24, 64) in let z1 = buf_set_byte(c1, 12864, 0) in
      let c2 = copy_bytes(c1 + (z1 & 0), 12928, pos + 88, 64) in let z2 = buf_set_byte(c2, 12992, 0) in
      let c3 = copy_bytes(c2 + (z2 & 0), 13056, pos + 152, 64) in let z3 = buf_set_byte(c3, 13120, 0) in
      let c4 = copy_bytes(c3 + (z3 & 0), 8500000, pos + 216, sl) in let z4 = buf_set_byte(c4, 8500000 + sl, 0) in
      let b13 = build_store_file(build_store_dir(build_store_dir(make_shard2(make_shard2(c4 + (z4 & 0), 13696, 12800), 13704, 12928), 10624, 16398, 7, 13704), 11136, 16406, 4, 13696), 8704, 16398, 7, 13704, 12928, 16697, 3) in
      let ow = write_obj_excl_lazy(b13, 10624, 8704, pos + 216 + sl, bl, 0, 1, 8999256) in
      let b14 = build_store_file(b13, 10112, 16406, 4, 13696, 12800, 16551, 4) in
      let p5 = buf_app_u8(b14, 15376, buf_append_i64(b14, 15376, buf_app_u8(b14, 15376, buf_app_bytes(b14, 15376, buf_app_u8(b14, 15376, buf_app_cstr(b14, 15376, buf_app_u8(b14, 15376, buf_app_bytes(b14, 15376, 0, 12928, 64, 508), 9, 508), 8500000, 508), 9, 508), 13056, 64, 508), 9, 508), bl), 10, 510) in
      let mr = sys_mkdir(b14 + 11136, 448) in
      let rw = write_file_atomic_fast(b14 + (mr & 0), 11136, 10112, 15376, p5, 0) in
      let z = wr64(b14, 3632, pos + 216 + sl + bl) + ((ow == 0 && rw == 0) ? wr64(b14, 3648, rd64(b14, 3648) + 1) : wr64(b14, 3656, rd64(b14, 3656) + 1)) in
      b14 + (z & 0)))));

effect(time, mmap, openat, fstat, read, write, fsync, mkdir, unlink, rename, getpid, close, proc)
fn cmd_materialize_pack(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 21340, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let z_sl = wr64(b1, 3592, slen_at(b1, 8192, 512)) + wr64(b1, 3600, sys_getpid()) + wr64(b1, 3648, 0) + wr64(b1, 3656, 0) + wr64(b1, 3696, 0) in
   let bp = build_path4(b1 + (z_sl & 0), 12160, 8192, 20784, 21300, 0) in
   ensure_dag_dirs(bp, 8192) != 0 ? (let e = emit_err(bp, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   (let plen = read_small_file(bp, 12160, 25040000, 8000000) in
    let z2 = wr64(bp, 3632, 25040000) + wr64(bp, 3640, 25040000 + (plen > 0 ? plen : 0)) in
    let b2 = plen > 0 ? iterate(mat_pack_s, 20000, bp + (z2 & 0)) : bp in
    rd64(b2, 3696) < 0 ? 1 :
    (let bo = out_reset(b2) in
     let bo1 = out_cstr(bo, 21364) in let bo2 = out_i64(bo1, rd64(b2, 3648)) in
     let bo3 = out_cstr(bo2, 21400) in let bo4 = out_i64(bo3, rd64(b2, 3656)) in
     let bo5 = out_cstr(bo4, 21192) in let fl = out_flush(bo5, 1) in 0)));

fn dispatch_main(b:int) -> int =
  let b0 = init_pack_strs(init_occ_strs(init_sha256_k(init_arch3_strs(init_p33_strs(init_serve_strs(init_pool(b))))))) in
  let argc = cli_argc() in
  argc < 2 ?
    (let rc = write_all(b0, 1, 16894, 299) in 0) :
  (let b1 = copy_argv(b0, 1, 12672) in
   (seq_at(b1, 12672, 16641, 16) != 0 ||
    seq_at(b1, 12672, 16648, 16) != 0) ?
     (let rc = write_all(b1, 1, 16894, 299) in 0) :
   (seq_at(b1, 12672, 16600, 16) != 0 ?
     (argc < 3 ? 2 :
      (let b2 = copy_argv(b1, 2, 8192) in
       ensure_dag_dirs(b2, 8192) != 0 ?
         (let e = emit_err(b2, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
         (let rc = write_all(b2, 1, 17194, 24) in 0))) :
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
  (seq_at(b1, 12672, 21316, 20) != 0 ? cmd_batch_commit_pack(b1) :
  (seq_at(b1, 12672, 21340, 20) != 0 ? cmd_materialize_pack(b1) :
   (let e = emit_err(b1, 16806, 12672, 16854) in (e >= 0 ? 2 : 2))))))))))))))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(33554432) in
  dispatch_main(b);
