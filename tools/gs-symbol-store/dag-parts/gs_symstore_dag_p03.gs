fn cmd_dag_commit(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? (let e = emit_err(b, 16788, 16618, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   ensure_dag_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   // Resolve parent (default: read HEAD if exists else NONE)
   (let b_hd = build_path4(b1, 10112, 8192, 16688, 0, 0) in
    let hlen = read_small_file(b_hd, 10112, 13840, 80) in
    let b_p0 = (hlen >= 64) ?
      (let z = buf_set_byte(b_hd, 13840 + 64, 0) in b_hd + (z & 0)) :
      (let p0 = buf_app_cstr(b_hd, 13840, 0, 16683, 64) in
       let z = buf_set_byte(b_hd, 13840 + p0, 0) in b_hd + (z & 0)) in
    let b_p = (argc >= 5 && (let bx = copy_argv(b_p0, 3, 12672) in seq_at(bx, 12672, 16674, 16) != 0)) ?
      copy_argv(b_p0, 4, 13840) : b_p0 in
    collect_refs(b_p, 8192) != 0 ?
      (let e = emit_err(b_p, 16783, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let b2 = sort_refs_by_name(b_p) in
     let cnt = rd64(b2, 2176) in
     let z0 = wr64(b2, 2504, 0) in
     let b3 = (z0 & 0) + ((cnt > 0) ? (iterate(snap_emit_row, cnt, b2)) : (b2)) in
     let slen = rd64(b3, 2504) in
     let b4 = sha256_hex_at(b3, 1310720, slen, 13968) in
     // Write immutable snapshot compatible with gs_symstore_cas.elf
     let b5 = build_path4(b4, 11648, 8192, 16418, 0, 0) in
     let b6 = make_sha_file(b5, 12672, 13968, 16709) in
     let b7 = build_path4(b6, 10112, 8192, 16418, 12672, 0) in
     let ex = openat_ro_nf(b7, 10112) in
     let sw_rc = ex >= 0 ? (let c0 = sys_close(ex) in (c0 >= -999999999 ? 0 : 0)) :
                 write_file_atomic(b7, 11648, 10112, 1310720, slen, 1) in
     sw_rc != 0 ? (let e = emit_err(b7, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
     // Build DAG commit node
     (let d0 = buf_app_cstr(b7, 8500000, 0, 17813, 480) in
      let d1 = buf_app_cstr(b7, 8500000, d0, 13840, 480) in
      let d2 = buf_app_cstr(b7, 8500000, d1, 17821, 480) in
      let d3 = buf_app_bytes(b7, 8500000, d2, 13968, 64, 480) in
      let d4 = buf_app_cstr(b7, 8500000, d3, 17828, 480) in
      let d5 = buf_append_i64(b7, 8500000, d4, cnt) in
      let d6 = buf_app_cstr(b7, 8500000, d5, 17838, 490) in
      let b8 = sha256_hex_at(b7, 8500000, d6, 14096) in
      let b9 = build_path4(b8, 11648, 8192, 16693, 0, 0) in
      let b10 = make_sha_file(b9, 12672, 14096, 16715) in
      let b11 = build_path4(b10, 10112, 8192, 16693, 12672, 0) in
      let dw_rc = write_file_atomic(b11, 11648, 10112, 8500000, d6, 1) in
      dw_rc != 0 ? (let e = emit_err(b11, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
      // Update HEAD and TREE_HEAD atomically + pre-compute SHA256SUMS digest (.scache)
      (let z1 = buf_set_byte(b11, 14096 + 64, 10) + buf_set_byte(b11, 13968 + 64, 10) in
       let b12 = (z1 & 0) + (build_path4(b11, 10112, 8192, 16688, 0, 0)) in
       let hw_rc = write_file_atomic(b12, 8192, 10112, 14096, 65, 1) in
       let b12t = (hw_rc & 0) + (build_path4(b12, 10112, 8192, 19550, 0, 0)) in
       let tw_rc = write_file_atomic(b12t, 8192, 10112, 13968, 65, 1) in
       (hw_rc != 0 || tw_rc != 0) ? (let e = emit_err(b12t, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
       (let z_sc = buf_set_byte(b12t, 13968 + 64, 0) + wr64(b12t, 2504, 0) in
        let b_s1 = (z_sc & 0) + ((cnt > 0) ? (iterate(sums_emit_row, cnt, b12t)) : (b12t)) in
        let s_len = rd64(b_s1, 2504) in
        let b_s2 = sha256_hex_at(b_s1, 1310720, s_len, 14224) in
        let b_st = scache_compute_tag(b_s2, 13968, 14224, 14224 + 65) in
        let z_sn = buf_set_byte(b_st, 14224 + 64, 10) + buf_set_byte(b_st, 14224 + 81, 10) in
        let b_s3 = (z_sn & 0) + (make_sha_file(b_st, 12672, 13968, 19576)) in
        let b_s4 = build_path4(b_s3, 11648, 8192, 16693, 0, 0) in
        let b_s5 = build_path4(b_s4, 10112, 8192, 16693, 12672, 0) in
        let sc_rc = write_file_atomic(b_s5, 11648, 10112, 14224, 82, 0) in
        sc_rc != 0 ? (let e = emit_err(b_s5, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
        (let z_ri = wr64(b_s5, 2504, 0) in
         let b_ri1 = (z_ri & 0) + ((cnt > 0) ? (iterate(ridx_emit_row, cnt, b_s5)) : (b_s5)) in
         let ri_len = rd64(b_ri1, 2504) in
         let b_ri2 = build_path4(b_ri1, 10112, 8192, 16693, 19584, 0) in
         let ri_rc = ri_len > 0 ? write_file_atomic(b_ri2, 11648, 10112, 1310720, ri_len, 0) : 0 in
         ri_rc < -999999999 ? 1 :
        (let bo = out_reset(b_s5) in
         let bo1 = out_cstr(bo, 17630) in
         let bo2 = out_bytes(bo1, 14096, 64) in
         let bo3 = out_cstr(bo2, 17664) in
         let bo4 = out_cstr(bo3, 13840) in
         let bo5 = out_cstr(bo4, 17677) in
         let bo6 = out_bytes(bo5, 13968, 64) in
         let bo7 = out_cstr(bo6, 17693) in
         let bo8 = out_i64(bo7, cnt) in
         let bo9 = out_cstr(bo8, 17336) in
         let fl = out_flush(bo9, 1) in
         fl >= -999999999 ? 0 : 0))))))));

// materialize <store> <out_dir> [--json]
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn cmd_materialize(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 16629, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8501000) in
   mkdir_ok(b2, 8501000) != 0 ?
     (let e = emit_err(b2, 16762, 8501000, 16820) in (e >= 0 ? 1 : 1)) :
   (let ridx_rc = load_refs_index(b2, 8192) in
    let b_ri = ridx_rc == 0 ?
      (let z_r0 = wr64(b2, 2504, 0) in
       let rcnt = rd64(b2, 2176) in
       let b_rs = (z_r0 & 0) + ((rcnt > 0) ? (iterate(snap_emit_row, rcnt, b2)) : (b2)) in
       let rsl = rd64(b_rs, 2504) in
       let b_rt = build_path4(b_rs, 10112, 8192, 19550, 0, 0) in
       let rthl = read_ref_fast(b_rt, 10112, 13968, 80) in
       let rhit = (rthl >= 64) ?
         (let zrt = buf_set_byte(b_rt, 13968 + 64, 0) in
          let b_rsf = (zrt & 0) + (make_sha_file(b_rt, 12672, 13968, 16709)) in
          let b_rsp = build_path4(b_rsf, 10112, 8192, 16418, 12672, 0) in
          let rcl = read_file_into(b_rsp, 10112, 2359296, 1048576) in
          (rcl == rsl && memeq_fast(b_rsp, 1310720, 2359296, rsl) == 1) ? 1 : 0) : 0 in
       ((wr64(b_rt, 3096, rhit) & 0) + b_rt)) :
      ((wr64(b2, 3096, 0) & 0) + b2) in
    let fast_ok = rd64(b_ri, 3096) in
    let fb_err = fast_ok == 1 ? 0 : collect_refs(b_ri, 8192) in
    fb_err != 0 ?
      (let e = emit_err(b_ri, 16783, 8192, 16820) in (e >= 0 ? 1 : 1)) :
    (let b3 = fast_ok == 1 ? b_ri : sort_refs_by_name(b_ri) in
     let cnt = rd64(b3, 2176) in
     // 1. Canonical snapshot merkle root (skip redundant SHA-256 when byte-identical to TREE_HEAD snapshot)
     let z0 = fast_ok == 1 ? 0 : wr64(b3, 2504, 0) in
     let b4 = fast_ok == 1 ? b3 : ((z0 != 999999999 && cnt > 0) ? iterate(snap_emit_row, cnt, b3) : b3) in
     let snap_len = rd64(b4, 2504) in
     let b_th = fast_ok == 1 ? b4 : build_path4(b4, 10112, 8192, 19550, 0, 0) in
     let th_len = fast_ok == 1 ? 64 : read_ref_fast(b_th, 10112, 13968, 80) in
     let snap_hit = fast_ok == 1 ? 1 : ((th_len >= 64) ?
       (let zt = buf_set_byte(b_th, 13968 + 64, 0) in
        let b_sf = (zt & 0) + (make_sha_file(b_th, 12672, 13968, 16709)) in
        let b_sp = build_path4(b_sf, 10112, 8192, 16418, 12672, 0) in
        let clen = read_file_into(b_sp, 10112, 2359296, 1048576) in
        (clen == snap_len && memeq_fast(b_sp, 1310720, 2359296, snap_len) == 1) ? 1 : 0) : 0) in
     let b5 = snap_hit == 1 ? b_th : sha256_hex_at(b_th, 1310720, snap_len, 13968) in
    let z1 = buf_set_byte(b5, 13968 + 64, 10) in
    let b6 = (z1 & 0) + (build_path4(b5, 10112, 8501000, 16750, 0, 0)) in
    let mr_rc = write_file_atomic(b6, 8501000, 10112, 13968, 65, 1) in
    mr_rc != 0 ? (let e = emit_err(b6, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
    // Check content-addressed digest cache for SHA256SUMS + semantic_index.tsv when snap matched
    (let z_nul = buf_set_byte(b6, 13968 + 64, 0) in
     let b_mc = (z_nul & 0) + (make_sha_file(b6, 12672, 13968, 19564)) in
     let b_mp = build_path4(b_mc, 11648, 8192, 16693, 12672, 0) in
     let mc_len = snap_hit == 1 ? read_small_file(b_mp, 11648, 14480, 160) : -1 in
     let mc_hit = mc_len == 130 ? 1 : 0 in
     let b_c1 = mc_hit == 1 ? copy_bytes(b_mp, 14224, 14480, 64) : b_mp in
     let b_c2 = mc_hit == 1 ? copy_bytes(b_c1, 14352, 14480 + 65, 64) : b_c1 in
     let z_c = mc_hit == 1 ? (buf_set_byte(b_c2, 14224 + 64, 0) + buf_set_byte(b_c2, 14352 + 64, 0)) : 0 in
     // Check pre-computed SHA256SUMS digest (.scache, 82 B with integrity tag) from dag-commit when cold
     let b_sc = (z_c & 0) + ((snap_hit == 1 && mc_hit == 0) ? (make_sha_file(b_c2, 12672, 13968, 19576)) : (b_c2)) in
     let b_sp2 = (snap_hit == 1 && mc_hit == 0) ? build_path4(b_sc, 10624, 8192, 16693, 12672, 0) : b_sc in
     let sc_len = (snap_hit == 1 && mc_hit == 0) ? read_small_file(b_sp2, 10624, 14480, 100) : -1 in
     let sc_fmt = (sc_len == 82 && buf_byte(b_sp2, 14480 + 64) == 10 && buf_byte(b_sp2, 14480 + 81) == 10) ? 1 : 0 in
     let b_stg = sc_fmt == 1 ? scache_compute_tag(b_sp2, 13968, 14480, 14600) : b_sp2 in
     let sc_ok = (sc_fmt == 1 && memeq_fast(b_stg, 14480 + 65, 14600, 16) == 1) ? 1 : 0 in
     let b_sc_cp = sc_ok == 1 ? copy_bytes(b_stg, 14224, 14480, 64) : b_stg in
     let sc_hit = (mc_hit == 1 || sc_ok == 1) ? 1 : 0 in
     let z_sc0 = sc_ok == 1 ? buf_set_byte(b_sc_cp, 14224 + 64, 0) : 0 in
     // 2. SHA256SUMS
     let z2 = wr64(b_sc_cp, 2504, 0) + (z_sc0 & 0) in
     let b7 = (z2 & 0) + ((cnt > 0) ? (iterate(sums_emit_row, cnt, b_sc_cp)) : (b_sc_cp)) in
     let sums_len = rd64(b7, 2504) in
     let b8 = sc_hit == 1 ? b7 : sha256_hex_at(b7, 1310720, sums_len, 14224) in
     let b9 = build_path4(b8, 10112, 8501000, 16720, 0, 0) in
     let sm_rc = write_file_atomic(b9, 8501000, 10112, 1310720, sums_len, 1) in
     sm_rc != 0 ? (let e = emit_err(b9, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
     // 3. semantic_index.tsv
     (let ih = buf_app_cstr(b9, 3407872, 0, 17840, 1048000) in
      let z3 = wr64(b9, 2512, ih) in
      let b10 = (z3 & 0) + ((cnt > 0) ? (iterate(idx_emit_row, cnt, b9)) : (b9)) in
      let idx_len = rd64(b10, 2512) in
      let b11 = mc_hit == 1 ? b10 : sha256_hex_at(b10, 3407872, idx_len, 14352) in
      let b11c = (snap_hit == 1 && mc_hit == 0) ?
        (let bw0 = copy_bytes(b11, 14480, 14224, 64) in
         let bw1 = copy_bytes(bw0, 14480 + 65, 14352, 64) in
         let zw = buf_set_byte(bw1, 14480 + 64, 10) + buf_set_byte(bw1, 14480 + 129, 10) in
         let b_dp = (zw & 0) + (build_path4(bw1, 10624, 8192, 16693, 0, 0)) in
         let cw = write_file_atomic(b_dp, 10624, 11648, 14480, 130, 0) in
         cw >= -999999999 ? b_dp : b_dp) : b11 in
      let b12 = build_path4(b11c, 10112, 8501000, 16731, 0, 0) in
      let ix_rc = write_file_atomic(b12, 8501000, 10112, 3407872, idx_len, 1) in
      ix_rc != 0 ? (let e = emit_err(b12, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
      (let bo = out_reset(b12) in
       let bo1 = out_cstr(bo, 17706) in
       let bo2 = out_i64(bo1, cnt) in
       let bo3 = out_cstr(bo2, 17742) in
       let bo4 = out_bytes(bo3, 13968, 64) in
       let bo5 = out_cstr(bo4, 17757) in
       let bo6 = out_bytes(bo5, 14224, 64) in
       let bo7 = out_cstr(bo6, 17781) in
       let bo8 = out_bytes(bo7, 14352, 64) in
       let bo9 = out_cstr(bo8, 17809) in
       let fl = out_flush(bo9, 1) in
       fl >= -999999999 ? 0 : 0))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)

// Persistent batch/serve helpers (pure-GS, zero-libc)
// Pool extras: 17900="serve\0", 17910="--no-fsync\0", 17924="QUIT\0", 17932="CAS_PUT\0"
effect(mmap)
fn init_serve_strs(b:int) -> int =
  let z =
    buf_set_byte(b, 17900, 115) + buf_set_byte(b, 17901, 101) + buf_set_byte(b, 17902, 114) +
    buf_set_byte(b, 17903, 118) + buf_set_byte(b, 17904, 101) + buf_set_byte(b, 17905, 0) +
    buf_set_byte(b, 17910, 45)  + buf_set_byte(b, 17911, 45)  + buf_set_byte(b, 17912, 110) +
    buf_set_byte(b, 17913, 111) + buf_set_byte(b, 17914, 45)  + buf_set_byte(b, 17915, 102) +
    buf_set_byte(b, 17916, 115) + buf_set_byte(b, 17917, 121) + buf_set_byte(b, 17918, 110) +
    buf_set_byte(b, 17919, 99)  + buf_set_byte(b, 17920, 0)   +
    buf_set_byte(b, 17924, 81)  + buf_set_byte(b, 17925, 85)  + buf_set_byte(b, 17926, 73) +
    buf_set_byte(b, 17927, 84)  + buf_set_byte(b, 17928, 0)   +
    buf_set_byte(b, 17932, 67)  + buf_set_byte(b, 17933, 65)  + buf_set_byte(b, 17934, 83) +
    buf_set_byte(b, 17935, 95)  + buf_set_byte(b, 17936, 80)  + buf_set_byte(b, 17937, 85) +
    buf_set_byte(b, 17938, 84)  + buf_set_byte(b, 17939, 0) in
  b + (z & 0);

// Phase 3.3: Shared business invariant conflict detection & QUERY/IMPACT/PATCH routing
// Pool extras:
//   18000="tax_mode\0", 18012="rate_unit\0", 18024="0.01\0", 18032="TENDER_OFFER_\0"
//   18048="tolerance\0", 18060="QUERY\0", 18068="IMPACT\0", 18076="PATCH\0"
//   18084="impact\0", 18096="office-math-membership-gate\0", 18128="office-managers-os\0"
//   18152="stdlib\0", 18164="symstore\0", 18176="general\0"
//   18188="{\"status\":\"E_INVARIANT_CONFLICT\",\"symbol\":\"\0"
//   18236="\",\"invariant\":\"\0"
//   18256="\",\"reason\":\"shared_business_invariant_changed\",\"actual_sha256\":\"\0"
//   18328="\",\"proposed_sha256\":\"\0"
//   18356="\"}\n\0"
//   18364="{\"status\":\"QUERY_OK\",\"symbol\":\"\0"
//   18404="\",\"sha256\":\"\0"
//   18420="\",\"sig_sha256\":\"\0"
//   18440="{\"status\":\"IMPACT_OK\",\"symbol\":\"\0"
//   18480="\",\"domain\":\"\0"
//   18496="\",\"shared_invariants\":[\"tax_mode\",\"rate_unit\",\"tolerance\",\"tender_offer_authority_15\"],\"fail_closed\":1}\n\0"
//   18616="\",\"shared_invariants\":[],\"fail_closed\":0}\n\0"
//   18668="tender_offer_authority_codes\0"
//   18704="toa_\0"
//   18712="std/\0"
//   18720="office\0"
//   18732="dag\0"

effect(mmap)
fn p33_put_str(b:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  let z0 = buf_set_byte(b, off, c0) in
  let z1 = buf_set_byte(b, off + 1, c1) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, c2) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, c3) + (z2 & 0) in
  b + (z3 & 0);

effect(mmap)
fn p33_put_s_tax(b:int) -> int =
  let b1 = p33_put_str(b, 18000, 116, 97, 120, 95) in
  let b2 = p33_put_str(b1, 18004, 109, 111, 100, 101) in
  (buf_set_byte(b2, 18008, 0) & 0) + (b2);

effect(mmap)
fn p33_put_s_rate(b:int) -> int =
  let b1 = p33_put_str(b, 18012, 114, 97, 116, 101) in
  let b2 = p33_put_str(b1, 18016, 95, 117, 110, 105) in
  let z = buf_set_byte(b2, 18020, 116) in
  (z != 999999999 && buf_set_byte(b2, 18021, 0) != 999999999) ? b2 : b2;

effect(mmap)
fn p33_put_s_tol(b:int) -> int =
  let b1 = p33_put_str(b, 18024, 48, 46, 48, 49) in
  let b2 = (buf_set_byte(b1, 18028, 0) & 0) + (b1) in
  let b3 = p33_put_str(b2, 18048, 116, 111, 108, 101) in
  let b4 = p33_put_str(b3, 18052, 114, 97, 110, 99) in
  let z = buf_set_byte(b4, 18056, 101) in
  (z != 999999999 && buf_set_byte(b4, 18057, 0) != 999999999) ? b4 : b4;

effect(mmap)
fn p33_put_s_toa(b:int) -> int =
  let b1 = p33_put_str(b, 18032, 84, 69, 78, 68) in
  let b2 = p33_put_str(b1, 18036, 69, 82, 95, 79) in
  let b3 = p33_put_str(b2, 18040, 70, 70, 69, 82) in
  let z = buf_set_byte(b3, 18044, 95) in
  (z != 999999999 && buf_set_byte(b3, 18045, 0) != 999999999) ? b3 : b3;

effect(mmap)
fn p33_put_s_cmds(b:int) -> int =
  let b1 = p33_put_str(b, 18060, 81, 85, 69, 82) in
  let z1 = buf_set_byte(b1, 18064, 89) in
  let b2 = (z1 != 999999999 && buf_set_byte(b1, 18065, 0) != 999999999) ? b1 : b1 in
  let b3 = p33_put_str(b2, 18068, 73, 77, 80, 65) in
  let z2 = buf_set_byte(b3, 18072, 67) in
  let z3 = buf_set_byte(b3, 18073, 84) + (z2 & 0) in
  let b4 = (z3 != 999999999 && buf_set_byte(b3, 18074, 0) != 999999999) ? b3 : b3 in
  let b5 = p33_put_str(b4, 18076, 80, 65, 84, 67) in
  let z4 = buf_set_byte(b5, 18080, 72) in
  let b6 = (z4 != 999999999 && buf_set_byte(b5, 18081, 0) != 999999999) ? b5 : b5 in
  let b7 = p33_put_str(b6, 18084, 105, 109, 112, 97) in
  let z5 = buf_set_byte(b7, 18088, 99) in
  let z6 = buf_set_byte(b7, 18089, 116) + (z5 & 0) in
  (z6 != 999999999 && buf_set_byte(b7, 18090, 0) != 999999999) ? b7 : b7;

effect(mmap)
fn p34_put_401a(b:int) -> int =
  let z0 = buf_set_byte(b, 18800, 116) in
  let z1 = buf_set_byte(b, 18801, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18802, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18803, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18804, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18805, 120) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18806, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18807, 108) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18808, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18809, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18810, 107) + (z9 & 0) in
  let z11 = buf_set_byte(b, 18811, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, 18812, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, 18813, 107) + (z12 & 0) in
  let z14 = buf_set_byte(b, 18814, 0) + (z13 & 0) in
  b + (z14 & 0);

effect(mmap)
fn p34_put_401b(b:int) -> int =
  let z0 = buf_set_byte(b, 18824, 108) in
  let z1 = buf_set_byte(b, 18825, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18826, 99) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18827, 107) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18828, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18829, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18830, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18831, 111) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18832, 99) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18833, 104) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18834, 0) + (z9 & 0) in
  b + (z10 & 0);

effect(mmap)
fn p34_put_501a(b:int) -> int =
  let z0 = buf_set_byte(b, 18840, 116) in
  let z1 = buf_set_byte(b, 18841, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18842, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18843, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18844, 112) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18845, 100) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18846, 102) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18847, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18848, 98) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18849, 105) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18850, 110) + (z9 & 0) in
  let z11 = buf_set_byte(b, 18851, 100) + (z10 & 0) in
  let z12 = buf_set_byte(b, 18852, 105) + (z11 & 0) in
  let z13 = buf_set_byte(b, 18853, 110) + (z12 & 0) in
  let z14 = buf_set_byte(b, 18854, 103) + (z13 & 0) in
  let z15 = buf_set_byte(b, 18855, 95) + (z14 & 0) in
  let z16 = buf_set_byte(b, 18856, 111) + (z15 & 0) in
  let z17 = buf_set_byte(b, 18857, 107) + (z16 & 0) in
  let z18 = buf_set_byte(b, 18858, 0) + (z17 & 0) in
  b + (z18 & 0);

effect(mmap)
fn p34_put_501b(b:int) -> int =
  let z0 = buf_set_byte(b, 18864, 120) in
  let z1 = buf_set_byte(b, 18865, 114) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18866, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18867, 102) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18868, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18869, 104) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18870, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18871, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18872, 104) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18873, 0) + (z8 & 0) in
  b + (z9 & 0);

effect(mmap)
fn p34_put_601a(b:int) -> int =
  let z0 = buf_set_byte(b, 18880, 116) in
  let z1 = buf_set_byte(b, 18881, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18882, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18883, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18884, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18885, 109) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18886, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18887, 112) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18888, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18889, 105) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18890, 109) + (z9 & 0) in
  let z11 = buf_set_byte(b, 18891, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, 18892, 112) + (z11 & 0) in
  let z13 = buf_set_byte(b, 18893, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, 18894, 111) + (z13 & 0) in
  let z15 = buf_set_byte(b, 18895, 107) + (z14 & 0) in
  let z16 = buf_set_byte(b, 18896, 0) + (z15 & 0) in
  b + (z16 & 0);

effect(mmap)
fn p34_put_601b(b:int) -> int =
  let z0 = buf_set_byte(b, 18904, 73) in
  let z1 = buf_set_byte(b, 18905, 110) + (z0 & 0) in
  let z2 = buf_set_byte(b, 18906, 45) + (z1 & 0) in
  let z3 = buf_set_byte(b, 18907, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, 18908, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 18909, 112) + (z4 & 0) in
  let z6 = buf_set_byte(b, 18910, 108) + (z5 & 0) in
  let z7 = buf_set_byte(b, 18911, 121) + (z6 & 0) in
  let z8 = buf_set_byte(b, 18912, 45) + (z7 & 0) in
  let z9 = buf_set_byte(b, 18913, 84) + (z8 & 0) in
  let z10 = buf_set_byte(b, 18914, 111) + (z9 & 0) in
  let z11 = buf_set_byte(b, 18915, 0) + (z10 & 0) in
  b + (z11 & 0);

effect(mmap)
fn p34_put_all(b:int) -> int =
  let b1 = p34_put_401a(b) in
  let b2 = p34_put_401b(b1) in
  let b3 = p34_put_501a(b2) in
  let b4 = p34_put_501b(b3) in
  let b5 = p34_put_601a(b4) in
  p34_put_601b(b5);

effect(mmap)
fn p34_lit_inv_tx(b:int) -> int =
  let o0 = p33_out_u8(b, 116) in
  let o1 = p33_out_u8(o0, 120) in
  let o2 = p33_out_u8(o1, 95) in
  let o3 = p33_out_u8(o2, 119) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 108) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 108) in
  let o8 = p33_out_u8(o7, 111) in
  let o9 = p33_out_u8(o8, 99) in
  let o10 = p33_out_u8(o9, 107) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 52) in
  let o13 = p33_out_u8(o12, 48) in
  let o14 = p33_out_u8(o13, 49) in
  let o15 = p33_out_u8(o14, 95) in
  let o16 = p33_out_u8(o15, 52) in
  let o17 = p33_out_u8(o16, 48) in
  let o18 = p33_out_u8(o17, 51) in
  o18;

effect(mmap)
fn p34_lit_inv_pdf(b:int) -> int =
  let o0 = p33_out_u8(b, 112) in
  let o1 = p33_out_u8(o0, 100) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 95) in
  let o4 = p33_out_u8(o3, 49) in
  let o5 = p33_out_u8(o4, 52) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 98) in
  let o8 = p33_out_u8(o7, 105) in
  let o9 = p33_out_u8(o8, 110) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 105) in
  let o12 = p33_out_u8(o11, 110) in
  let o13 = p33_out_u8(o12, 103) in
  let o14 = p33_out_u8(o13, 95) in
  let o15 = p33_out_u8(o14, 53) in
  let o16 = p33_out_u8(o15, 48) in
  let o17 = p33_out_u8(o16, 49) in
  let o18 = p33_out_u8(o17, 95) in
  let o19 = p33_out_u8(o18, 53) in
  let o20 = p33_out_u8(o19, 48) in
  let o21 = p33_out_u8(o20, 52) in
  o21;

effect(mmap)
fn p34_lit_inv_smtp(b:int) -> int =
  let o0 = p33_out_u8(b, 115) in
  let o1 = p33_out_u8(o0, 109) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 112) in
  let o4 = p33_out_u8(o3, 95) in
  let o5 = p33_out_u8(o4, 105) in
  let o6 = p33_out_u8(o5, 109) in
  let o7 = p33_out_u8(o6, 97) in
  let o8 = p33_out_u8(o7, 112) in
  let o9 = p33_out_u8(o8, 95) in
  let o10 = p33_out_u8(o9, 54) in
  let o11 = p33_out_u8(o10, 48) in
  let o12 = p33_out_u8(o11, 49) in
  let o13 = p33_out_u8(o12, 95) in
  let o14 = p33_out_u8(o13, 54) in
  let o15 = p33_out_u8(o14, 48) in
  let o16 = p33_out_u8(o15, 52) in
  o16;

effect(mmap)
fn p33_put_s_tags(b:int) -> int =
  let b1 = p33_put_str(b, 18704, 116, 111, 97, 95) in
  let b2 = (buf_set_byte(b1, 18708, 0) & 0) + (b1) in
  let b3 = p33_put_str(b2, 18712, 115, 116, 100, 47) in
  let b4 = (buf_set_byte(b3, 18716, 0) & 0) + (b3) in
  let b5 = p33_put_str(b4, 18720, 111, 102, 102, 105) in
  let z1 = buf_set_byte(b5, 18724, 99) in
  let z2 = buf_set_byte(b5, 18725, 101) + (z1 & 0) in
  let b6 = (z2 != 999999999 && buf_set_byte(b5, 18726, 0) != 999999999) ? b5 : b5 in
  let b7 = p33_put_str(b6, 18732, 100, 97, 103, 0) in
  let b8 = p33_put_str(b7, 18152, 115, 116, 100, 108) in
  let z3 = buf_set_byte(b8, 18156, 105) in
  let z4 = buf_set_byte(b8, 18157, 98) + (z3 & 0) in
  let b9 = (z4 != 999999999 && buf_set_byte(b8, 18158, 0) != 999999999) ? b8 : b8 in
  let b10 = p33_put_str(b9, 18164, 115, 121, 109, 115) in
  let b11 = p33_put_str(b10, 18168, 116, 111, 114, 101) in
  let b12 = (buf_set_byte(b11, 18172, 0) & 0) + (b11) in
  let b13 = p33_put_str(b12, 18176, 103, 101, 110, 101) in
  let z5 = buf_set_byte(b13, 18180, 114) in
  let z6 = buf_set_byte(b13, 18181, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b13, 18182, 108) + (z6 & 0) in
  (z7 != 999999999 && buf_set_byte(b13, 18183, 0) != 999999999) ? b13 : b13;

effect(mmap)
fn p33_write_cstr_step(b:int, _k:int) -> int = b;

effect(mmap)
fn init_p33_strs(b:int) -> int =
  let b1 = p33_put_s_tax(b) in
  let b2 = p33_put_s_rate(b1) in
  let b3 = p33_put_s_tol(b2) in
  let b4 = p33_put_s_toa(b3) in
  let b5 = p33_put_s_cmds(b4) in
  let b6a = p33_put_s_tags(b5) in
  let b6 = p34_put_all(b6a) in
  b6;

// Substring match at exact offset: does buf[off .. off+plen) == buf[pat .. pat+plen)?
effect(mmap)
fn p33_eq_step(b:int, k:int) -> int =
  let ok = rd64(b, 2768) in
  ok == 0 ? b :
  (let off = rd64(b, 2776) in
   let pat = rd64(b, 2784) in
   buf_byte(b, off + k) != buf_byte(b, pat + k) ?
     ((wr64(b, 2768, 0) & 0) + b) : b);

effect(mmap)
fn p33_eq_at(b:int, off:int, pat:int, plen:int) -> int =
  let z1 = wr64(b, 2768, 1) in
  let z2 = wr64(b, 2776, off) + (z1 & 0) in
  let z3 = wr64(b, 2784, pat) + (z2 & 0) in
  let b1 = iterate(p33_eq_step, plen, b) + (z3 & 0) in
  rd64(b1, 2768);

// Compute FNV-1a 64-bit hash of a line [lo..hi) and mix into slots (hash=2800, cnt=2808)
effect(mmap)
fn p33_mix_byte_step(b:int, k:int) -> int =
  let lo = rd64(b, 2816) in
  let hi = rd64(b, 2824) in
  let idx = lo + k in
  idx >= hi ? b :
  (let h = rd64(b, 2800) in
   let c = buf_byte(b, idx) in
   let h1 = (h ^ c) * 1099511628211 in
   ((wr64(b, 2800, h1) & 0) + b));

// Check if buf[lo..hi) contains needle[0..nlen)
effect(mmap)
fn p33_find_step(b:int, k:int) -> int =
  rd64(b, 2832) != 0 ? b :
  (let lo = rd64(b, 2816) in
   let hi = rd64(b, 2824) in
   let nlen = rd64(b, 2840) in
   (lo + k + nlen > hi) ? b :
   (let pat = rd64(b, 2848) in
    p33_eq_at(b, lo + k, pat, nlen) != 0 ?
      ((wr64(b, 2832, 1) & 0) + b) : b));

effect(mmap)
fn p33_line_has(b:int, lo:int, hi:int, pat:int, nlen:int) -> int =
  (hi - lo < nlen) ? 0 :
  (let z1 = wr64(b, 2832, 0) in
   let z2 = wr64(b, 2816, lo) + (z1 & 0) in
   let z3 = wr64(b, 2824, hi) + (z2 & 0) in
   let z4 = wr64(b, 2840, nlen) + (z3 & 0) in
   let z5 = wr64(b, 2848, pat) + (z4 & 0) in
   let cap = hi - lo - nlen + 1 in
   let lim = cap < 160 ? cap : 160 in
   let b1 = iterate(p33_find_step, lim, b) + (z5 & 0) in
   rd64(b1, 2832));

// Scan buffer [base..base+len) line-by-line, hashing lines matching needle (pat, nlen)
// Writes count to slot 2808, hash to slot 2800
// Uses 2856=cur_pos, 2864=buf_end, 2872=line_end_found, 2880=line_end
effect(mmap)
fn p33_lend_step(b:int, k:int) -> int =
  rd64(b, 2872) != 0 ? b :
  (let cur = rd64(b, 2856) in
   let end = rd64(b, 2864) in
   let pos = cur + k in
   (pos >= end || buf_byte(b, pos) == 10) ?
     (let z1 = wr64(b, 2872, 1) in
      let z2 = wr64(b, 2880, pos) + (z1 & 0) in
      b) : b);

effect(mmap)
fn p33_scan_line_step(b:int, _li:int) -> int =
  let cur = rd64(b, 2856) in
  let end = rd64(b, 2864) in
  cur >= end ? b :
  (let z0 = wr64(b, 2872, 0) in
   let z1 = wr64(b, 2880, end) + (z0 & 0) in
   let b0 = iterate(p33_lend_step, 200, b) + (z1 & 0) in
   let le = rd64(b0, 2880) in
   let pat = rd64(b0, 2896) in
   let nlen = rd64(b0, 2904) in
   let hit = le >= cur ? p33_line_has(b0, cur, le, pat, nlen) : 0 in
   let b1 = hit != 0 ?
     (let c0 = rd64(b0, 2808) in
      let zc = wr64(b0, 2808, c0 + 1) in
      let zl = wr64(b0, 2816, cur) + (zc & 0) in
      let zh = wr64(b0, 2824, le) + (zl & 0) in
      let ll = le - cur in
      let lim = ll < 200 ? ll : 200 in
      iterate(p33_mix_byte_step, lim, b0)) : b0 in
   let next = le < end ? le + 1 : end in
   ((wr64(b1, 2856, next) & 0) + b1));

effect(mmap)
fn p33_inv_digest(b:int, base:int, len:int, pat:int, nlen:int) -> int =
  let z1 = wr64(b, 2800, 14695981039346656037) in
  let z2 = wr64(b, 2808, 0) + (z1 & 0) in
  let z3 = wr64(b, 2856, base) + (z2 & 0) in
  let z4 = wr64(b, 2864, base + len) + (z3 & 0) in
  let z5 = wr64(b, 2896, pat) + (z4 & 0) in
  let z6 = wr64(b, 2904, nlen) + (z5 & 0) in
  let b1 = (z6 & 0) + ((len > 0) ? (iterate(p33_scan_line_step, 128, b)) : (b)) in
  rd64(b1, 2808);

// Returns 0=clean, 1=tax_mode, 2=rate_unit, 3=tolerance, 4=tender_offer_authority_codes
effect(mmap)
fn p33_check_one_inv(b:int, act_len:int, prop_len:int, pat:int, nlen:int) -> int =
  let ac = p33_inv_digest(b, 2359296, act_len, pat, nlen) in
  let ah = ac >= 0 ? rd64(b, 2800) : 0 in
  let pc = ah != 999999999 ? p33_inv_digest(b, 262144, prop_len, pat, nlen) : -1 in
  let ph = pc >= 0 ? rd64(b, 2800) : 0 in
  (ac != pc || ah != ph) ? 1 : 0;

effect(mmap)
fn check_business_invariants(b:int, act_len:int, prop_len:int) -> int =
  act_len <= 0 ? 0 :
  (p33_check_one_inv(b, act_len, prop_len, 18000, 8) != 0 ? 1 :
   (p33_check_one_inv(b, act_len, prop_len, 18012, 9) != 0 ? 2 :
    (p33_check_one_inv(b, act_len, prop_len, 18024, 4) != 0 ? 3 :
     (p33_check_one_inv(b, act_len, prop_len, 18048, 9) != 0 ? 3 :
      (p33_check_one_inv(b, act_len, prop_len, 18032, 13) != 0 ? 4 :
       (p33_check_one_inv(b, act_len, prop_len, 18800, 14) != 0 ? 5 :
        (p33_check_one_inv(b, act_len, prop_len, 18824, 10) != 0 ? 5 :
         (p33_check_one_inv(b, act_len, prop_len, 18840, 18) != 0 ? 6 :
          (p33_check_one_inv(b, act_len, prop_len, 18864, 9) != 0 ? 6 :
           (p33_check_one_inv(b, act_len, prop_len, 18880, 16) != 0 ? 7 :
            (p33_check_one_inv(b, act_len, prop_len, 18904, 11) != 0 ? 7 : 0)))))))))));



effect(mmap)
fn p33_out_u8(b:int, ch:int) -> int =
  out_byte(b, ch);

effect(mmap)
fn p33_lit_inv_h(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 69) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 73) in
  let o14 = p33_out_u8(o13, 78) in
  let o15 = p33_out_u8(o14, 86) in
  let o16 = p33_out_u8(o15, 65) in
  let o17 = p33_out_u8(o16, 82) in
  let o18 = p33_out_u8(o17, 73) in
  let o19 = p33_out_u8(o18, 65) in
  let o20 = p33_out_u8(o19, 78) in
  let o21 = p33_out_u8(o20, 84) in
  let o22 = p33_out_u8(o21, 95) in
  let o23 = p33_out_u8(o22, 67) in
  let o24 = p33_out_u8(o23, 79) in
  let o25 = p33_out_u8(o24, 78) in
  let o26 = p33_out_u8(o25, 70) in
  let o27 = p33_out_u8(o26, 76) in
  let o28 = p33_out_u8(o27, 73) in
  let o29 = p33_out_u8(o28, 67) in
  let o30 = p33_out_u8(o29, 84) in
  let o31 = p33_out_u8(o30, 34) in
  let o32 = p33_out_u8(o31, 44) in
  let o33 = p33_out_u8(o32, 34) in
  let o34 = p33_out_u8(o33, 115) in
  let o35 = p33_out_u8(o34, 121) in
  let o36 = p33_out_u8(o35, 109) in
  let o37 = p33_out_u8(o36, 98) in
  let o38 = p33_out_u8(o37, 111) in
  let o39 = p33_out_u8(o38, 108) in
  let o40 = p33_out_u8(o39, 34) in
  let o41 = p33_out_u8(o40, 58) in
  let o42 = p33_out_u8(o41, 34) in
  o42;

effect(mmap)
fn p33_lit_inv_m1(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 110) in
  let o5 = p33_out_u8(o4, 118) in
  let o6 = p33_out_u8(o5, 97) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 105) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 110) in
  let o11 = p33_out_u8(o10, 116) in
  let o12 = p33_out_u8(o11, 34) in
  let o13 = p33_out_u8(o12, 58) in
  let o14 = p33_out_u8(o13, 34) in
  o14;

effect(mmap)
fn p33_lit_inv_tax(b:int) -> int =
  let o0 = p33_out_u8(b, 116) in
  let o1 = p33_out_u8(o0, 97) in
  let o2 = p33_out_u8(o1, 120) in
  let o3 = p33_out_u8(o2, 95) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 111) in
  let o6 = p33_out_u8(o5, 100) in
  let o7 = p33_out_u8(o6, 101) in
  o7;

effect(mmap)
fn p33_lit_inv_rate(b:int) -> int =
  let o0 = p33_out_u8(b, 114) in
  let o1 = p33_out_u8(o0, 97) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 95) in
  let o5 = p33_out_u8(o4, 117) in
  let o6 = p33_out_u8(o5, 110) in
  let o7 = p33_out_u8(o6, 105) in
  let o8 = p33_out_u8(o7, 116) in
  o8;

effect(mmap)
fn p33_lit_inv_tol(b:int) -> int =
  let o0 = p33_out_u8(b, 116) in
  let o1 = p33_out_u8(o0, 111) in
  let o2 = p33_out_u8(o1, 108) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 110) in
  let o7 = p33_out_u8(o6, 99) in
  let o8 = p33_out_u8(o7, 101) in
  o8;

effect(mmap)
fn p33_lit_inv_toa(b:int) -> int =
  let o0 = p33_out_u8(b, 116) in
  let o1 = p33_out_u8(o0, 101) in
  let o2 = p33_out_u8(o1, 110) in
  let o3 = p33_out_u8(o2, 100) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 114) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 102) in
  let o9 = p33_out_u8(o8, 102) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 114) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 117) in
  let o15 = p33_out_u8(o14, 116) in
  let o16 = p33_out_u8(o15, 104) in
  let o17 = p33_out_u8(o16, 111) in
  let o18 = p33_out_u8(o17, 114) in
  let o19 = p33_out_u8(o18, 105) in
  let o20 = p33_out_u8(o19, 116) in
  let o21 = p33_out_u8(o20, 121) in
  let o22 = p33_out_u8(o21, 95) in
  let o23 = p33_out_u8(o22, 99) in
  let o24 = p33_out_u8(o23, 111) in
  let o25 = p33_out_u8(o24, 100) in
  let o26 = p33_out_u8(o25, 101) in
  let o27 = p33_out_u8(o26, 115) in
  o27;

effect(mmap)
fn p33_lit_inv_m2(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 114) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 115) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 110) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 34) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 104) in
  let o14 = p33_out_u8(o13, 97) in
  let o15 = p33_out_u8(o14, 114) in
  let o16 = p33_out_u8(o15, 101) in
  let o17 = p33_out_u8(o16, 100) in
  let o18 = p33_out_u8(o17, 95) in
  let o19 = p33_out_u8(o18, 98) in
  let o20 = p33_out_u8(o19, 117) in
  let o21 = p33_out_u8(o20, 115) in
  let o22 = p33_out_u8(o21, 105) in
  let o23 = p33_out_u8(o22, 110) in
  let o24 = p33_out_u8(o23, 101) in
  let o25 = p33_out_u8(o24, 115) in
  let o26 = p33_out_u8(o25, 115) in
  let o27 = p33_out_u8(o26, 95) in
  let o28 = p33_out_u8(o27, 105) in
  let o29 = p33_out_u8(o28, 110) in
  let o30 = p33_out_u8(o29, 118) in
  let o31 = p33_out_u8(o30, 97) in
  let o32 = p33_out_u8(o31, 114) in
  let o33 = p33_out_u8(o32, 105) in
  let o34 = p33_out_u8(o33, 97) in
  let o35 = p33_out_u8(o34, 110) in
  let o36 = p33_out_u8(o35, 116) in
  let o37 = p33_out_u8(o36, 95) in
  let o38 = p33_out_u8(o37, 99) in
  let o39 = p33_out_u8(o38, 104) in
  let o40 = p33_out_u8(o39, 97) in
  let o41 = p33_out_u8(o40, 110) in
  let o42 = p33_out_u8(o41, 103) in
  let o43 = p33_out_u8(o42, 101) in
  let o44 = p33_out_u8(o43, 100) in
  let o45 = p33_out_u8(o44, 34) in
  let o46 = p33_out_u8(o45, 44) in
  let o47 = p33_out_u8(o46, 34) in
  let o48 = p33_out_u8(o47, 97) in
  let o49 = p33_out_u8(o48, 99) in
  let o50 = p33_out_u8(o49, 116) in
  let o51 = p33_out_u8(o50, 117) in
  let o52 = p33_out_u8(o51, 97) in
  let o53 = p33_out_u8(o52, 108) in
  let o54 = p33_out_u8(o53, 95) in
  let o55 = p33_out_u8(o54, 115) in
  let o56 = p33_out_u8(o55, 104) in
  let o57 = p33_out_u8(o56, 97) in
  let o58 = p33_out_u8(o57, 50) in
  let o59 = p33_out_u8(o58, 53) in
  let o60 = p33_out_u8(o59, 54) in
  let o61 = p33_out_u8(o60, 34) in
  let o62 = p33_out_u8(o61, 58) in
  let o63 = p33_out_u8(o62, 34) in
  o63;

effect(mmap)
fn p33_lit_inv_m3(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 112) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 111) in
  let o6 = p33_out_u8(o5, 112) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 101) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 104) in
  let o14 = p33_out_u8(o13, 97) in
  let o15 = p33_out_u8(o14, 50) in
  let o16 = p33_out_u8(o15, 53) in
  let o17 = p33_out_u8(o16, 54) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 58) in
  let o20 = p33_out_u8(o19, 34) in
  o20;

effect(mmap)
fn p33_lit_end(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 125) in
  let o2 = p33_out_u8(o1, 10) in
  o2;

effect(mmap)
fn p33_lit_q_h(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 81) in
  let o12 = p33_out_u8(o11, 85) in
  let o13 = p33_out_u8(o12, 69) in
  let o14 = p33_out_u8(o13, 82) in
  let o15 = p33_out_u8(o14, 89) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 79) in
  let o18 = p33_out_u8(o17, 75) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 44) in
  let o21 = p33_out_u8(o20, 34) in
  let o22 = p33_out_u8(o21, 115) in
  let o23 = p33_out_u8(o22, 121) in
  let o24 = p33_out_u8(o23, 109) in
  let o25 = p33_out_u8(o24, 98) in
  let o26 = p33_out_u8(o25, 111) in
  let o27 = p33_out_u8(o26, 108) in
  let o28 = p33_out_u8(o27, 34) in
  let o29 = p33_out_u8(o28, 58) in
  let o30 = p33_out_u8(o29, 34) in
  o30;

effect(mmap)
fn p33_lit_q_m1(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 50) in
  let o7 = p33_out_u8(o6, 53) in
  let o8 = p33_out_u8(o7, 54) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 34) in
  o11;

effect(mmap)
fn p33_lit_q_m2(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 103) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 104) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 50) in
  let o11 = p33_out_u8(o10, 53) in
  let o12 = p33_out_u8(o11, 54) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 58) in
  let o15 = p33_out_u8(o14, 34) in
  o15;

effect(mmap)
fn p33_lit_q_miss(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 69) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 78) in
  let o14 = p33_out_u8(o13, 79) in
  let o15 = p33_out_u8(o14, 84) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 70) in
  let o18 = p33_out_u8(o17, 79) in
  let o19 = p33_out_u8(o18, 85) in
  let o20 = p33_out_u8(o19, 78) in
  let o21 = p33_out_u8(o20, 68) in
  let o22 = p33_out_u8(o21, 34) in
  let o23 = p33_out_u8(o22, 44) in
  let o24 = p33_out_u8(o23, 34) in
  let o25 = p33_out_u8(o24, 115) in
  let o26 = p33_out_u8(o25, 121) in
  let o27 = p33_out_u8(o26, 109) in
  let o28 = p33_out_u8(o27, 98) in
  let o29 = p33_out_u8(o28, 111) in
  let o30 = p33_out_u8(o29, 108) in
  let o31 = p33_out_u8(o30, 34) in
  let o32 = p33_out_u8(o31, 58) in
  let o33 = p33_out_u8(o32, 34) in
  o33;

effect(mmap)
fn p33_lit_imp_h(b:int) -> int =
  let o0 = p33_out_u8(b, 123) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 117) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 73) in
  let o12 = p33_out_u8(o11, 77) in
  let o13 = p33_out_u8(o12, 80) in
  let o14 = p33_out_u8(o13, 65) in
  let o15 = p33_out_u8(o14, 67) in
  let o16 = p33_out_u8(o15, 84) in
  let o17 = p33_out_u8(o16, 95) in
  let o18 = p33_out_u8(o17, 79) in
  let o19 = p33_out_u8(o18, 75) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 44) in
  let o22 = p33_out_u8(o21, 34) in
  let o23 = p33_out_u8(o22, 115) in
  let o24 = p33_out_u8(o23, 121) in
  let o25 = p33_out_u8(o24, 109) in
  let o26 = p33_out_u8(o25, 98) in
  let o27 = p33_out_u8(o26, 111) in
  let o28 = p33_out_u8(o27, 108) in
  let o29 = p33_out_u8(o28, 34) in
  let o30 = p33_out_u8(o29, 58) in
  let o31 = p33_out_u8(o30, 34) in
  o31;

effect(mmap)
fn p33_lit_imp_dom(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 100) in
  let o4 = p33_out_u8(o3, 111) in
  let o5 = p33_out_u8(o4, 109) in
  let o6 = p33_out_u8(o5, 97) in
  let o7 = p33_out_u8(o6, 105) in
  let o8 = p33_out_u8(o7, 110) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 34) in
  o11;

effect(mmap)
fn p33_lit_imp_om(b:int) -> int =
  let o0 = p33_out_u8(b, 111) in
  let o1 = p33_out_u8(o0, 102) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 99) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 45) in
  let o7 = p33_out_u8(o6, 109) in
  let o8 = p33_out_u8(o7, 97) in
  let o9 = p33_out_u8(o8, 116) in
  let o10 = p33_out_u8(o9, 104) in
  let o11 = p33_out_u8(o10, 45) in
  let o12 = p33_out_u8(o11, 109) in
  let o13 = p33_out_u8(o12, 101) in
  let o14 = p33_out_u8(o13, 109) in
  let o15 = p33_out_u8(o14, 98) in
  let o16 = p33_out_u8(o15, 101) in
  let o17 = p33_out_u8(o16, 114) in
  let o18 = p33_out_u8(o17, 115) in
  let o19 = p33_out_u8(o18, 104) in
  let o20 = p33_out_u8(o19, 105) in
  let o21 = p33_out_u8(o20, 112) in
  let o22 = p33_out_u8(o21, 45) in
  let o23 = p33_out_u8(o22, 103) in
  let o24 = p33_out_u8(o23, 97) in
  let o25 = p33_out_u8(o24, 116) in
  let o26 = p33_out_u8(o25, 101) in
  o26;

effect(mmap)
fn p33_lit_imp_os(b:int) -> int =
  let o0 = p33_out_u8(b, 111) in
  let o1 = p33_out_u8(o0, 102) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 99) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 45) in
  let o7 = p33_out_u8(o6, 109) in
  let o8 = p33_out_u8(o7, 97) in
  let o9 = p33_out_u8(o8, 110) in
  let o10 = p33_out_u8(o9, 97) in
  let o11 = p33_out_u8(o10, 103) in
  let o12 = p33_out_u8(o11, 101) in
  let o13 = p33_out_u8(o12, 114) in
  let o14 = p33_out_u8(o13, 115) in
  let o15 = p33_out_u8(o14, 45) in
  let o16 = p33_out_u8(o15, 111) in
  let o17 = p33_out_u8(o16, 115) in
  o17;

effect(mmap)
fn p33_lit_imp_std(b:int) -> int =
  let o0 = p33_out_u8(b, 115) in
  let o1 = p33_out_u8(o0, 116) in
  let o2 = p33_out_u8(o1, 100) in
  let o3 = p33_out_u8(o2, 108) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 98) in
  o5;

effect(mmap)
fn p33_lit_imp_sym(b:int) -> int =
  let o0 = p33_out_u8(b, 115) in
  let o1 = p33_out_u8(o0, 121) in
  let o2 = p33_out_u8(o1, 109) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 116) in
  let o5 = p33_out_u8(o4, 111) in
  let o6 = p33_out_u8(o5, 114) in
  let o7 = p33_out_u8(o6, 101) in
  o7;

effect(mmap)
fn p33_lit_imp_gen(b:int) -> int =
  let o0 = p33_out_u8(b, 103) in
  let o1 = p33_out_u8(o0, 101) in
  let o2 = p33_out_u8(o1, 110) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 108) in
  o6;

effect(mmap)
fn p33_lit_imp_invs_on(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 114) in
  let o7 = p33_out_u8(o6, 101) in
  let o8 = p33_out_u8(o7, 100) in
  let o9 = p33_out_u8(o8, 95) in
  let o10 = p33_out_u8(o9, 105) in
  let o11 = p33_out_u8(o10, 110) in
  let o12 = p33_out_u8(o11, 118) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 114) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 97) in
  let o17 = p33_out_u8(o16, 110) in
  let o18 = p33_out_u8(o17, 116) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 58) in
  let o22 = p33_out_u8(o21, 91) in
  let o23 = p33_out_u8(o22, 34) in
  let o24 = p33_out_u8(o23, 116) in
  let o25 = p33_out_u8(o24, 97) in
  let o26 = p33_out_u8(o25, 120) in
  let o27 = p33_out_u8(o26, 95) in
  let o28 = p33_out_u8(o27, 109) in
  let o29 = p33_out_u8(o28, 111) in
  let o30 = p33_out_u8(o29, 100) in
  let o31 = p33_out_u8(o30, 101) in
  let o32 = p33_out_u8(o31, 34) in
  let o33 = p33_out_u8(o32, 44) in
  let o34 = p33_out_u8(o33, 34) in
  let o35 = p33_out_u8(o34, 114) in
  let o36 = p33_out_u8(o35, 97) in
  let o37 = p33_out_u8(o36, 116) in
  let o38 = p33_out_u8(o37, 101) in
  let o39 = p33_out_u8(o38, 95) in
  let o40 = p33_out_u8(o39, 117) in
  let o41 = p33_out_u8(o40, 110) in
  let o42 = p33_out_u8(o41, 105) in
  let o43 = p33_out_u8(o42, 116) in
  let o44 = p33_out_u8(o43, 34) in
  let o45 = p33_out_u8(o44, 44) in
  let o46 = p33_out_u8(o45, 34) in
  let o47 = p33_out_u8(o46, 116) in
  let o48 = p33_out_u8(o47, 111) in
  let o49 = p33_out_u8(o48, 108) in
  let o50 = p33_out_u8(o49, 101) in
  let o51 = p33_out_u8(o50, 114) in
  let o52 = p33_out_u8(o51, 97) in
  let o53 = p33_out_u8(o52, 110) in
  let o54 = p33_out_u8(o53, 99) in
  let o55 = p33_out_u8(o54, 101) in
  let o56 = p33_out_u8(o55, 34) in
  let o57 = p33_out_u8(o56, 44) in
  let o58 = p33_out_u8(o57, 34) in
  let o59 = p33_out_u8(o58, 116) in
  let o60 = p33_out_u8(o59, 101) in
  let o61 = p33_out_u8(o60, 110) in
  let o62 = p33_out_u8(o61, 100) in
  let o63 = p33_out_u8(o62, 101) in
  let o64 = p33_out_u8(o63, 114) in
  let o65 = p33_out_u8(o64, 95) in
  let o66 = p33_out_u8(o65, 111) in
  let o67 = p33_out_u8(o66, 102) in
  let o68 = p33_out_u8(o67, 102) in
  let o69 = p33_out_u8(o68, 101) in
  let o70 = p33_out_u8(o69, 114) in
  let o71 = p33_out_u8(o70, 95) in
  let o72 = p33_out_u8(o71, 97) in
  let o73 = p33_out_u8(o72, 117) in
  let o74 = p33_out_u8(o73, 116) in
  let o75 = p33_out_u8(o74, 104) in
  let o76 = p33_out_u8(o75, 111) in
  let o77 = p33_out_u8(o76, 114) in
  let o78 = p33_out_u8(o77, 105) in
  let o79 = p33_out_u8(o78, 116) in
  let o80 = p33_out_u8(o79, 121) in
  let o81 = p33_out_u8(o80, 95) in
  let o82 = p33_out_u8(o81, 49) in
  let o83 = p33_out_u8(o82, 53) in
  let o84 = p33_out_u8(o83, 34) in
  let o85 = p33_out_u8(o84, 44) in
  let o86 = p33_out_u8(o85, 34) in
  let o87 = p33_out_u8(o86, 116) in
  let o88 = p33_out_u8(o87, 120) in
  let o89 = p33_out_u8(o88, 95) in
  let o90 = p33_out_u8(o89, 119) in
  let o91 = p33_out_u8(o90, 97) in
  let o92 = p33_out_u8(o91, 108) in
  let o93 = p33_out_u8(o92, 95) in
  let o94 = p33_out_u8(o93, 108) in
  let o95 = p33_out_u8(o94, 111) in
  let o96 = p33_out_u8(o95, 99) in
  let o97 = p33_out_u8(o96, 107) in
  let o98 = p33_out_u8(o97, 95) in
  let o99 = p33_out_u8(o98, 52) in
  let o100 = p33_out_u8(o99, 48) in
  let o101 = p33_out_u8(o100, 49) in
  let o102 = p33_out_u8(o101, 95) in
  let o103 = p33_out_u8(o102, 52) in
  let o104 = p33_out_u8(o103, 48) in
  let o105 = p33_out_u8(o104, 51) in
  let o106 = p33_out_u8(o105, 34) in
  let o107 = p33_out_u8(o106, 44) in
  let o108 = p33_out_u8(o107, 34) in
  let o109 = p33_out_u8(o108, 112) in
  let o110 = p33_out_u8(o109, 100) in
  let o111 = p33_out_u8(o110, 102) in
  let o112 = p33_out_u8(o111, 95) in
  let o113 = p33_out_u8(o112, 49) in
  let o114 = p33_out_u8(o113, 52) in
  let o115 = p33_out_u8(o114, 95) in
  let o116 = p33_out_u8(o115, 98) in
  let o117 = p33_out_u8(o116, 105) in
  let o118 = p33_out_u8(o117, 110) in
  let o119 = p33_out_u8(o118, 100) in
  let o120 = p33_out_u8(o119, 105) in
  let o121 = p33_out_u8(o120, 110) in
  let o122 = p33_out_u8(o121, 103) in
  let o123 = p33_out_u8(o122, 95) in
  let o124 = p33_out_u8(o123, 53) in
  let o125 = p33_out_u8(o124, 48) in
  let o126 = p33_out_u8(o125, 49) in
  let o127 = p33_out_u8(o126, 95) in
  let o128 = p33_out_u8(o127, 53) in
  let o129 = p33_out_u8(o128, 48) in
  let o130 = p33_out_u8(o129, 52) in
  let o131 = p33_out_u8(o130, 34) in
  let o132 = p33_out_u8(o131, 44) in
  let o133 = p33_out_u8(o132, 34) in
  let o134 = p33_out_u8(o133, 115) in
  let o135 = p33_out_u8(o134, 109) in
  let o136 = p33_out_u8(o135, 116) in
  let o137 = p33_out_u8(o136, 112) in
  let o138 = p33_out_u8(o137, 95) in
  let o139 = p33_out_u8(o138, 105) in
  let o140 = p33_out_u8(o139, 109) in
  let o141 = p33_out_u8(o140, 97) in
  let o142 = p33_out_u8(o141, 112) in
  let o143 = p33_out_u8(o142, 95) in
  let o144 = p33_out_u8(o143, 54) in
  let o145 = p33_out_u8(o144, 48) in
  let o146 = p33_out_u8(o145, 49) in
  let o147 = p33_out_u8(o146, 95) in
  let o148 = p33_out_u8(o147, 54) in
  let o149 = p33_out_u8(o148, 48) in
  let o150 = p33_out_u8(o149, 52) in
  let o151 = p33_out_u8(o150, 34) in
  let o152 = p33_out_u8(o151, 93) in
  let o153 = p33_out_u8(o152, 44) in
  let o154 = p33_out_u8(o153, 34) in
  let o155 = p33_out_u8(o154, 102) in
  let o156 = p33_out_u8(o155, 97) in
  let o157 = p33_out_u8(o156, 105) in
  let o158 = p33_out_u8(o157, 108) in
  let o159 = p33_out_u8(o158, 95) in
  let o160 = p33_out_u8(o159, 99) in
  let o161 = p33_out_u8(o160, 108) in
  let o162 = p33_out_u8(o161, 111) in
  let o163 = p33_out_u8(o162, 115) in
  let o164 = p33_out_u8(o163, 101) in
  let o165 = p33_out_u8(o164, 100) in
  let o166 = p33_out_u8(o165, 34) in
  let o167 = p33_out_u8(o166, 58) in
  let o168 = p33_out_u8(o167, 49) in
  let o169 = p33_out_u8(o168, 125) in
  let o170 = p33_out_u8(o169, 10) in
  o170;

effect(mmap)
fn p33_lit_imp_invs_off(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 114) in
  let o7 = p33_out_u8(o6, 101) in
  let o8 = p33_out_u8(o7, 100) in
  let o9 = p33_out_u8(o8, 95) in
  let o10 = p33_out_u8(o9, 105) in
  let o11 = p33_out_u8(o10, 110) in
  let o12 = p33_out_u8(o11, 118) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 114) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 97) in
  let o17 = p33_out_u8(o16, 110) in
  let o18 = p33_out_u8(o17, 116) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 58) in
  let o22 = p33_out_u8(o21, 91) in
  let o23 = p33_out_u8(o22, 93) in
  let o24 = p33_out_u8(o23, 44) in
  let o25 = p33_out_u8(o24, 34) in
  let o26 = p33_out_u8(o25, 102) in
  let o27 = p33_out_u8(o26, 97) in
  let o28 = p33_out_u8(o27, 105) in
  let o29 = p33_out_u8(o28, 108) in
  let o30 = p33_out_u8(o29, 95) in
  let o31 = p33_out_u8(o30, 99) in
  let o32 = p33_out_u8(o31, 108) in
  let o33 = p33_out_u8(o32, 111) in
  let o34 = p33_out_u8(o33, 115) in
  let o35 = p33_out_u8(o34, 101) in
  let o36 = p33_out_u8(o35, 100) in
  let o37 = p33_out_u8(o36, 34) in
  let o38 = p33_out_u8(o37, 58) in
  let o39 = p33_out_u8(o38, 48) in
  let o40 = p33_out_u8(o39, 125) in
  let o41 = p33_out_u8(o40, 10) in
  o41;

effect(mmap, write)
fn emit_invariant_conflict(b:int, inv_id:int) -> int =
  let bo = out_reset(b) in
  let bo1 = p33_lit_inv_h(bo) in
  let bo2 = out_cstr(bo1, 8500000) in
  let bo3 = p33_lit_inv_m1(bo2) in
  let bo4 = inv_id == 1 ? p33_lit_inv_tax(bo3) :
            (inv_id == 2 ? p33_lit_inv_rate(bo3) :
             (inv_id == 3 ? p33_lit_inv_tol(bo3) :
              (inv_id == 4 ? p33_lit_inv_toa(bo3) :
               (inv_id == 5 ? p34_lit_inv_tx(bo3) :
                (inv_id == 6 ? p34_lit_inv_pdf(bo3) : p34_lit_inv_smtp(bo3)))))) in
  let bo5 = p33_lit_inv_m2(bo4) in
  let bo6 = out_cstr(bo5, 13184) in
  let bo7 = p33_lit_inv_m3(bo6) in
  let bo8 = out_bytes(bo7, 12928, 64) in
  let bo9 = p33_lit_end(bo8) in
  out_flush(bo9, 1);

// Domain classification for symbol at 8500000:
// 1=office-math-membership-gate, 2=office-managers-os, 3=stdlib, 4=symstore, 0=general
effect(mmap)
fn p33_classify_domain(b:int) -> int =
  let sl = slen_at(b, 8500000, 256) in
  p33_line_has(b, 8500000, 8500000 + sl, 18704, 4) != 0 ? 1 :
  (p33_line_has(b, 8500000, 8500000 + sl, 18720, 6) != 0 ? 2 :
   (p33_line_has(b, 8500000, 8500000 + sl, 18712, 4) != 0 ? 3 :
    (p33_line_has(b, 8500000, 8500000 + sl, 18732, 3) != 0 ? 4 : 0)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn serve_query_sym(b:int) -> int =
  let symlen = slen_at(b, 8500000, 256) in
  let b6 = sha256_hex_at(b, 8500000, symlen, 12800) in
  let b9 = make_shard2(b6, 13696, 12800) in
  let b16 = make_sha_file(b9, 12672, 12800, 16551) in
  let b17 = build_path4(b16, 10112, 8192, 16406, 13696, 12672) in
  let has = read_ref_record(b17, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
  let bo = out_reset(b17) in
  has == 0 ?
    (let bo1 = p33_lit_q_miss(bo) in
     let bo2 = out_cstr(bo1, 8500000) in
     let bo3 = p33_lit_end(bo2) in
     let fl = out_flush(bo3, 1) in
     fl >= -999999999 ? 1 : 1) :
    (let bo1 = p33_lit_q_h(bo) in
     let bo2 = out_cstr(bo1, 8500000) in
     let bo3 = p33_lit_q_m1(bo2) in
     let bo4 = out_cstr(bo3, 13184) in
     let bo5 = p33_lit_q_m2(bo4) in
     let bo6 = out_bytes(bo5, 13312, 64) in
     let bo7 = p33_lit_end(bo6) in
     let fl = out_flush(bo7, 1) in
     fl >= -999999999 ? 0 : 0);

effect(mmap, write)
fn serve_impact_sym(b:int) -> int =
  let dom = p33_classify_domain(b) in
  let bo = out_reset(b) in
  let bo1 = p33_lit_imp_h(bo) in
  let bo2 = out_cstr(bo1, 8500000) in
  let bo3 = p33_lit_imp_dom(bo2) in
  let bo4 = dom == 1 ? p33_lit_imp_om(bo3) :
            (dom == 2 ? p33_lit_imp_os(bo3) :
             (dom == 3 ? p33_lit_imp_std(bo3) :
              (dom == 4 ? p33_lit_imp_sym(bo3) : p33_lit_imp_gen(bo3)))) in
  let bo5 = (dom == 1 || dom == 2) ? p33_lit_imp_invs_on(bo4) : p33_lit_imp_invs_off(bo4) in
  let fl = out_flush(bo5, 1) in
  fl >= -999999999 ? 0 : 0;

effect(mmap, write)
fn cmd_impact(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? (let e = emit_err(b, 16788, 18084, 16854) in (e >= 0 ? 2 : 2)) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8500000) in
   serve_impact_sym(b2));

// Read one '\n'-terminated line from stdin (fd=0) into 8502000 (cap 1023)
// Returns length >= 0 on success, -1 on EOF with 0 bytes
effect(mmap, read)
fn serve_rl_step(b:int, i:int) -> int =
  let done = rd64(b, 2700) in
  done != 0 ? b :
  (let r = sys_read(0, b + 8502000 + i, 1) in
   r <= 0 ?
     (let z = wr64(b, 2700, 1) in
      let z2 = wr64(b, 2708, i == 0 ? -1 : i) in
      (z + z2) != 999999999 ? b : b) :
   (let ch = buf_byte(b, 8502000 + i) in
    ch == 10 ?
      (let z = wr64(b, 2700, 1) + wr64(b, 2708, i) + buf_set_byte(b, 8502000 + i, 0) in
       b) :
    (let z = wr64(b, 2708, i + 1) in
     b)));

effect(mmap, read)
fn serve_read_line(b:int) -> int =
  let z0 = wr64(b, 2700, 0) + wr64(b, 2708, 0) in
  let b1 = iterate(serve_rl_step, 1020, b) + (z0 & 0) in
  let n = rd64(b1, 2708) in
  n >= 0 ? (let z1 = buf_set_byte(b1, 8502000 + n, 0) in n + (z1 & 0)) : -1;

// Extract token starting at pos into dst (space/tab/NUL terminated), returns next pos
effect(mmap)
fn serve_tok_step(b:int, k:int) -> int =
  let done = rd64(b, 2724) in
  done != 0 ? b :
  (let pos = rd64(b, 2716) in
   let dst = rd64(b, 2732) in
   let ch = buf_byte(b, 8502000 + pos + k) in
   (ch == 0 || ch == 32 || ch == 9) ?
     (let z = buf_set_byte(b, dst + k, 0) + wr64(b, 2724, 1) + wr64(b, 2740, pos + k) in
      b) :
     (let z = buf_set_byte(b, dst + k, ch) + wr64(b, 2740, pos + k + 1) in
      b));

effect(mmap)
fn serve_skip_ws_step(b:int, k:int) -> int =
  let p0 = rd64(b, 2716) in
  let ch = buf_byte(b, 8502000 + p0) in
  (ch == 32 || ch == 9) ? (let z = wr64(b, 2716, p0 + 1) in b + (z & 0)) : b;

effect(mmap)
