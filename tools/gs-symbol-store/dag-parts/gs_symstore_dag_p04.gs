fn serve_next_tok(b:int, pos:int, dst:int) -> int =
  let z0 = wr64(b, 2716, pos) in
  let bs = iterate(serve_skip_ws_step, 32, b) + (z0 & 0) in
  let p0 = rd64(bs, 2716) in
  let z1 = wr64(bs, 2716, p0) in
  let z2 = wr64(bs, 2724, 0) + (z1 & 0) in
  let z3 = wr64(bs, 2732, dst) + (z2 & 0) in
  let z4 = wr64(bs, 2740, p0) + (z3 & 0) in
  let b1 = iterate(serve_tok_step, 500, bs) + (z4 & 0) in
  rd64(b1, 2740);

// Execute one CAS_PUT inside persistent serve worker using pre-initialized store dir at 8192
// Inputs: 8500000=symbol, 14480=file, 15104=expect_sha256, do_sync=rd64(b, 2748)
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn serve_cas_put(b:int) -> int =
  let do_sync = rd64(b, 2748) in
  let prop_len = read_file_into(b, 14480, 262144, 1048576) in
  prop_len < 0 ?
    (let e = emit_err(b, 16783, 14480, 16820) in (e >= 0 ? 1 : 1)) :
  (let symlen = slen_at(b, 8500000, 256) in
   let b6 = sha256_hex_at(b, 8500000, symlen, 12800) in
   let b7 = sha256_hex_at(b6, 262144, prop_len, 12928) in
   let b8 = compute_sig_sha(b7, 262144, prop_len, 13056) in
   let b9 = make_shard2(b8, 13696, 12800) in
   let b10 = make_shard2(b9, 13704, 12928) in
   let b11 = build_path4(b10, 10624, 8192, 16398, 13704, 0) in
   let b12 = build_path4(b11, 11136, 8192, 16406, 13696, 0) in
   let b13 = build_path4(b12, 11648, 8192, 16411, 13696, 0) in
   (mkdir_ok(b13, 10624) != 0 || mkdir_ok(b13, 11136) != 0 || mkdir_ok(b13, 11648) != 0) ?
     (let e = emit_err(b13, 16762, 8192, 16820) in (e >= 0 ? 1 : 1)) :
   (let b14 = make_sha_file(b13, 12672, 12800, 16702) in
    let b15 = build_path4(b14, 9600, 8192, 16411, 13696, 12672) in
    acquire_lease(b15, 9600) != 0 ?
      (let e = emit_err(b15, 16770, 8500000, 16844) in (e >= 0 ? 3 : 3)) :
    (let b16 = make_sha_file(b15, 12672, 12800, 16551) in
     let b17 = build_path4(b16, 10112, 8192, 16406, 13696, 12672) in
     let has_prev = read_ref_record(b17, 10112, 13184, 13440, 13312) == 0 ? 1 : 0 in
     let prev_str = has_prev != 0 ? 13184 : 16683 in
     seq_at(b17, 15104, prev_str, 128) == 0 ?
       (let ul = sys_unlink(b17 + 9600) in
        let act_len = has_prev != 0 ? load_actual_obj(b17, 8192) : 0 in
        let al_ok = act_len >= 0 ? act_len : 0 in
        let abi_ch = (has_prev == 0 || seq_at(b17, 13312, 13056, 65) == 0) ? 1 : 0 in
        let bo = out_reset(b17) in
        let bo1 = out_cstr(bo, 17339) in
        let bo2 = out_cstr(bo1, 8500000) in
        let bo3 = out_cstr(bo2, 17377) in
        let bo4 = out_cstr(bo3, 15104) in
        let bo5 = out_cstr(bo4, 17399) in
        let bo6 = out_cstr(bo5, prev_str) in
        let bo7 = out_cstr(bo6, 17419) in
        let bo8 = out_bytes(bo7, 12928, 64) in
        let bo9 = out_cstr(bo8, 17441) in
        let bo10 = has_prev != 0 ? out_bytes(bo9, 13312, 64) : out_cstr(bo9, 16683) in
        let bo11 = out_cstr(bo10, 17465) in
        let bo12 = out_bytes(bo11, 13056, 64) in
        let bo13 = out_cstr(bo12, 17319) in
        let bo14 = out_i64(bo13, abi_ch) in
        let bo15 = out_cstr(bo14, 17491) in
        let bo16 = emit_conflict_hunks(bo15, al_ok, prop_len) in
        let bo17 = out_cstr(bo16, 17502) in
        let fl = out_flush(bo17, 1) in
        (ul >= -999999999 && fl >= -999999999) ? 3 : 3) :
    (let act_len_i = has_prev != 0 ? load_actual_obj(b17, 8192) : 0 in
     let inv_rc = act_len_i > 0 ? check_business_invariants(b17, act_len_i, prop_len) : 0 in
     inv_rc != 0 ?
       (let ul = sys_unlink(b17 + 9600) in
        let fl = emit_invariant_conflict(b17, inv_rc) in
        (ul >= -999999999 && fl >= -999999999) ? 4 : 4) :
      (let b18 = make_sha_file(b17, 12672, 12928, 16697) in
      let b19 = build_path4(b18, 8704, 8192, 16398, 13704, 12672) in
      let ex = openat_ro_nf(b19, 8704) in
      let ow_rc = ex >= 0 ?
        (let c0 = sys_close(ex) in (c0 >= -999999999 ? 0 : 0)) :
        write_file_atomic_fast(b19, 10624, 8704, 262144, prop_len, do_sync) in
      ow_rc != 0 ?
        (let ul = sys_unlink(b19 + 9600) in
         let e = emit_err(b19, 16783, 8704, 16820) in
         (ul >= -999999999 && e >= 0) ? 1 : 1) :
      (let p0 = buf_app_bytes(b19, 15376, 0, 12928, 64, 508) in
       let p1 = buf_app_u8(b19, 15376, p0, 9, 508) in
       let p2 = buf_app_cstr(b19, 15376, p1, 8500000, 508) in
       let p3 = buf_app_u8(b19, 15376, p2, 9, 508) in
       let p4 = buf_app_bytes(b19, 15376, p3, 13056, 64, 508) in
       let p4t = buf_app_u8(b19, 15376, p4, 9, 508) in
       let p4s = buf_append_i64(b19, 15376, p4t, prop_len) in
       let p5 = buf_app_u8(b19, 15376, p4s, 10, 510) in
       let rw_rc = write_file_atomic_fast(b19, 11136, 10112, 15376, p5, do_sync) in
       let ul = rw_rc >= -999999999 ? sys_unlink(b19 + 9600) : -1 in
       let b_ri = (ul >= -999999999 && rw_rc == 0) ? build_path4(b19, 12160, 8192, 16693, 19584, 0) : b19 in
       let ul_ri = (ul >= -999999999 && rw_rc == 0) ? sys_unlink(b_ri + 12160) : 0 in
       (ul_ri >= -999999999 && rw_rc != 0) ?
         (let e = emit_err(b19, 16783, 10112, 16820) in (e >= 0 ? 1 : 1)) :
       (let changed = (has_prev == 0 || seq_at(b19, 13184, 12928, 65) == 0) ? 1 : 0 in
        let abi_ch = (has_prev == 0 || seq_at(b19, 13312, 13056, 65) == 0) ? 1 : 0 in
        let bo = out_reset(b19) in
        let bo1 = out_cstr(bo, 17219) in
        let bo2 = out_cstr(bo1, 8500000) in
        let bo3 = out_cstr(bo2, 17249) in
        let bo4 = out_cstr(bo3, prev_str) in
        let bo5 = out_cstr(bo4, 17260) in
        let bo6 = out_bytes(bo5, 12928, 64) in
        let bo7 = out_cstr(bo6, 17273) in
        let bo8 = out_bytes(bo7, 13056, 64) in
        let bo9 = out_cstr(bo8, 17290) in
        let bo10 = out_i64(bo9, changed) in
        let bo11 = out_cstr(bo10, 17303) in
        let bo12 = out_i64(bo11, abi_ch) in
        let bo13 = out_cstr(bo12, 17336) in
        let fl = out_flush(bo13, 1) in
        fl >= -999999999 ? 0 : 0)))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn serve_one_step(b:int, iter_i:int) -> int =
  rd64(b, 2756) != 0 ? b :
  (let n = serve_read_line(b) in
   n < 0 ? (let z = wr64(b, 2756, 1) in b + (z & 0)) :
   (n == 0 ? b :
    (let p1 = serve_next_tok(b, 0, 12672) in
     p1 < 0 ? b :
     (seq_at(b, 12672, 17924, 8) != 0 ?
        (let z = wr64(b, 2756, 1) in b + (z & 0)) :
     ((seq_at(b, 12672, 17932, 12) != 0 || seq_at(b, 12672, 18076, 12) != 0) ?
       (let p2 = serve_next_tok(b, p1, 8500000) in
        let p3 = p2 >= 0 ? serve_next_tok(b, p2, 14480) : -1 in
        let p4 = p3 >= 0 ? serve_next_tok(b, p3, 15104) : -1 in
        let rc = p4 >= 0 ? serve_cas_put(b) : 2 in
        rc >= -999999999 ? b : b) :
      (seq_at(b, 12672, 18060, 12) != 0 ?
       (let p2 = serve_next_tok(b, p1, 8500000) in
        let rc = p2 >= 0 ? serve_query_sym(b) : 2 in
        rc >= -999999999 ? b : b) :
      (seq_at(b, 12672, 18068, 12) != 0 ?
       (let p2 = serve_next_tok(b, p1, 8500000) in
        let rc = p2 >= 0 ? serve_impact_sym(b) : 2 in
        rc >= -999999999 ? b : b) :
       (let e = emit_err(b, 16806, 12672, 16854) in
        e >= -999999999 ? b : b))))))));


// ===== ARCH-3: Semantic Impact & Graph Engine (REFS_INDEX + fail-closed) =====
effect(mmap)
fn a3_s_query(b:int) -> int =
  let z0 = buf_set_byte(b, 20500, 113) in
  let z1 = buf_set_byte(b, 20501, 117) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20502, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20503, 114) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20504, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20505, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_graph(b:int) -> int =
  let z0 = buf_set_byte(b, 20512, 103) in
  let z1 = buf_set_byte(b, 20513, 114) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20514, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20515, 112) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20516, 104) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20517, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_tsv(b:int) -> int =
  let z0 = buf_set_byte(b, 20524, 45) in
  let z1 = buf_set_byte(b, 20525, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20526, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20527, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20528, 118) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20529, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_sum(b:int) -> int =
  let z0 = buf_set_byte(b, 20536, 45) in
  let z1 = buf_set_byte(b, 20537, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20538, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20539, 117) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20540, 109) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20541, 109) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20542, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20543, 114) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20544, 121) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20545, 0) + (z8 & 0) in
  b + (z9 & 0);
effect(mmap)
fn a3_s_json(b:int) -> int =
  let z0 = buf_set_byte(b, 20552, 45) in
  let z1 = buf_set_byte(b, 20553, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20554, 106) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20555, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20556, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20557, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20558, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_ns_off(b:int) -> int =
  let z0 = buf_set_byte(b, 20564, 111) in
  let z1 = buf_set_byte(b, 20565, 102) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20566, 102) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20567, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20568, 99) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20569, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20570, 58) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20571, 58) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20572, 0) + (z7 & 0) in
  b + (z8 & 0);
effect(mmap)
fn a3_s_ns_gam(b:int) -> int =
  let z0 = buf_set_byte(b, 20576, 103) in
  let z1 = buf_set_byte(b, 20577, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20578, 109) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20579, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20580, 58) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20581, 58) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20582, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_ns_srv(b:int) -> int =
  let z0 = buf_set_byte(b, 20588, 115) in
  let z1 = buf_set_byte(b, 20589, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20590, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20591, 118) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20592, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20593, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20594, 58) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20595, 58) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20596, 0) + (z7 & 0) in
  b + (z8 & 0);
effect(mmap)
fn a3_s_ns_std(b:int) -> int =
  let z0 = buf_set_byte(b, 20600, 115) in
  let z1 = buf_set_byte(b, 20601, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20602, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20603, 58) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20604, 58) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20605, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_ns_sym(b:int) -> int =
  let z0 = buf_set_byte(b, 20612, 115) in
  let z1 = buf_set_byte(b, 20613, 121) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20614, 109) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20615, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20616, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20617, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20618, 114) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20619, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20620, 58) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20621, 58) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20622, 0) + (z9 & 0) in
  b + (z10 & 0);
effect(mmap)
fn a3_s_d_off(b:int) -> int =
  let z0 = buf_set_byte(b, 20628, 111) in
  let z1 = buf_set_byte(b, 20629, 102) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20630, 102) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20631, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20632, 99) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20633, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20634, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_d_gam(b:int) -> int =
  let z0 = buf_set_byte(b, 20640, 103) in
  let z1 = buf_set_byte(b, 20641, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20642, 109) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20643, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20644, 0) + (z3 & 0) in
  b + (z4 & 0);
effect(mmap)
fn a3_s_d_srv(b:int) -> int =
  let z0 = buf_set_byte(b, 20652, 115) in
  let z1 = buf_set_byte(b, 20653, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20654, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20655, 118) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20656, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20657, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20658, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_d_std(b:int) -> int =
  let z0 = buf_set_byte(b, 20664, 115) in
  let z1 = buf_set_byte(b, 20665, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20666, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20667, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20668, 105) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20669, 98) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20670, 0) + (z5 & 0) in
  b + (z6 & 0);
effect(mmap)
fn a3_s_d_sym(b:int) -> int =
  let z0 = buf_set_byte(b, 20676, 115) in
  let z1 = buf_set_byte(b, 20677, 121) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20678, 109) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20679, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20680, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20681, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20682, 114) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20683, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20684, 0) + (z7 & 0) in
  b + (z8 & 0);
effect(mmap)
fn a3_s_d_oth(b:int) -> int =
  let z0 = buf_set_byte(b, 20692, 111) in
  let z1 = buf_set_byte(b, 20693, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20694, 104) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20695, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20696, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20697, 0) + (z4 & 0) in
  b + (z5 & 0);
effect(mmap)
fn a3_s_none(b:int) -> int =
  let z0 = buf_set_byte(b, 20704, 78) in
  let z1 = buf_set_byte(b, 20705, 79) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20706, 78) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20707, 69) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20708, 0) + (z3 & 0) in
  b + (z4 & 0);
effect(mmap)
fn init_arch3_strs(b:int) -> int =
  let a0 = a3_s_query(b) in
  let a1 = a3_s_graph(a0) in
  let a2 = a3_s_tsv(a1) in
  let a3 = a3_s_sum(a2) in
  let a4 = a3_s_json(a3) in
  let a5 = a3_s_ns_off(a4) in
  let a6 = a3_s_ns_gam(a5) in
  let a7 = a3_s_ns_srv(a6) in
  let a8 = a3_s_ns_std(a7) in
  let a9 = a3_s_ns_sym(a8) in
  let a10 = a3_s_d_off(a9) in
  let a11 = a3_s_d_gam(a10) in
  let a12 = a3_s_d_srv(a11) in
  let a13 = a3_s_d_std(a12) in
  let a14 = a3_s_d_sym(a13) in
  let a15 = a3_s_d_oth(a14) in
  let a16 = a3_s_none(a15) in
  a16;

effect(mmap)
fn a3_l_err_nf_j(b:int) -> int =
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
  let o12 = p33_out_u8(o11, 82) in
  let o13 = p33_out_u8(o12, 82) in
  let o14 = p33_out_u8(o13, 79) in
  let o15 = p33_out_u8(o14, 82) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 44) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 99) in
  let o20 = p33_out_u8(o19, 111) in
  let o21 = p33_out_u8(o20, 100) in
  let o22 = p33_out_u8(o21, 101) in
  let o23 = p33_out_u8(o22, 34) in
  let o24 = p33_out_u8(o23, 58) in
  let o25 = p33_out_u8(o24, 34) in
  let o26 = p33_out_u8(o25, 69) in
  let o27 = p33_out_u8(o26, 95) in
  let o28 = p33_out_u8(o27, 83) in
  let o29 = p33_out_u8(o28, 89) in
  let o30 = p33_out_u8(o29, 77) in
  let o31 = p33_out_u8(o30, 66) in
  let o32 = p33_out_u8(o31, 79) in
  let o33 = p33_out_u8(o32, 76) in
  let o34 = p33_out_u8(o33, 95) in
  let o35 = p33_out_u8(o34, 78) in
  let o36 = p33_out_u8(o35, 79) in
  let o37 = p33_out_u8(o36, 84) in
  let o38 = p33_out_u8(o37, 95) in
  let o39 = p33_out_u8(o38, 70) in
  let o40 = p33_out_u8(o39, 79) in
  let o41 = p33_out_u8(o40, 85) in
  let o42 = p33_out_u8(o41, 78) in
  let o43 = p33_out_u8(o42, 68) in
  let o44 = p33_out_u8(o43, 34) in
  let o45 = p33_out_u8(o44, 44) in
  let o46 = p33_out_u8(o45, 34) in
  let o47 = p33_out_u8(o46, 113) in
  let o48 = p33_out_u8(o47, 117) in
  let o49 = p33_out_u8(o48, 101) in
  let o50 = p33_out_u8(o49, 114) in
  let o51 = p33_out_u8(o50, 121) in
  let o52 = p33_out_u8(o51, 34) in
  let o53 = p33_out_u8(o52, 58) in
  let o54 = p33_out_u8(o53, 34) in
  o54;
effect(mmap)
fn a3_l_err_nf_t(b:int) -> int =
  let o0 = p33_out_u8(b, 69) in
  let o1 = p33_out_u8(o0, 82) in
  let o2 = p33_out_u8(o1, 82) in
  let o3 = p33_out_u8(o2, 79) in
  let o4 = p33_out_u8(o3, 82) in
  let o5 = p33_out_u8(o4, 9) in
  let o6 = p33_out_u8(o5, 69) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 83) in
  let o9 = p33_out_u8(o8, 89) in
  let o10 = p33_out_u8(o9, 77) in
  let o11 = p33_out_u8(o10, 66) in
  let o12 = p33_out_u8(o11, 79) in
  let o13 = p33_out_u8(o12, 76) in
  let o14 = p33_out_u8(o13, 95) in
  let o15 = p33_out_u8(o14, 78) in
  let o16 = p33_out_u8(o15, 79) in
  let o17 = p33_out_u8(o16, 84) in
  let o18 = p33_out_u8(o17, 95) in
  let o19 = p33_out_u8(o18, 70) in
  let o20 = p33_out_u8(o19, 79) in
  let o21 = p33_out_u8(o20, 85) in
  let o22 = p33_out_u8(o21, 78) in
  let o23 = p33_out_u8(o22, 68) in
  let o24 = p33_out_u8(o23, 9) in
  o24;
effect(mmap)
fn a3_l_q_ex_j1(b:int) -> int =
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
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 111) in
  let o24 = p33_out_u8(o23, 100) in
  let o25 = p33_out_u8(o24, 101) in
  let o26 = p33_out_u8(o25, 34) in
  let o27 = p33_out_u8(o26, 58) in
  let o28 = p33_out_u8(o27, 34) in
  let o29 = p33_out_u8(o28, 101) in
  let o30 = p33_out_u8(o29, 120) in
  let o31 = p33_out_u8(o30, 97) in
  let o32 = p33_out_u8(o31, 99) in
  let o33 = p33_out_u8(o32, 116) in
  let o34 = p33_out_u8(o33, 34) in
  let o35 = p33_out_u8(o34, 44) in
  let o36 = p33_out_u8(o35, 34) in
  let o37 = p33_out_u8(o36, 115) in
  let o38 = p33_out_u8(o37, 121) in
  let o39 = p33_out_u8(o38, 109) in
  let o40 = p33_out_u8(o39, 98) in
  let o41 = p33_out_u8(o40, 111) in
  let o42 = p33_out_u8(o41, 108) in
  let o43 = p33_out_u8(o42, 34) in
  let o44 = p33_out_u8(o43, 58) in
  let o45 = p33_out_u8(o44, 34) in
  o45;
effect(mmap)
fn a3_l_q_dom(b:int) -> int =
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
fn a3_l_q_sha(b:int) -> int =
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
fn a3_l_q_sig(b:int) -> int =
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
fn a3_l_q_sz(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 122) in
  let o6 = p33_out_u8(o5, 101) in
  let o7 = p33_out_u8(o6, 34) in
  let o8 = p33_out_u8(o7, 58) in
  o8;
effect(mmap)
fn a3_l_q_hit(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 114) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 102) in
  let o5 = p33_out_u8(o4, 115) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 105) in
  let o8 = p33_out_u8(o7, 110) in
  let o9 = p33_out_u8(o8, 100) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 120) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 104) in
  let o14 = p33_out_u8(o13, 105) in
  let o15 = p33_out_u8(o14, 116) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 58) in
  o17;
effect(mmap)
fn a3_l_q_px_j1(b:int) -> int =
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
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 111) in
  let o24 = p33_out_u8(o23, 100) in
  let o25 = p33_out_u8(o24, 101) in
  let o26 = p33_out_u8(o25, 34) in
  let o27 = p33_out_u8(o26, 58) in
  let o28 = p33_out_u8(o27, 34) in
  let o29 = p33_out_u8(o28, 112) in
  let o30 = p33_out_u8(o29, 114) in
  let o31 = p33_out_u8(o30, 101) in
  let o32 = p33_out_u8(o31, 102) in
  let o33 = p33_out_u8(o32, 105) in
  let o34 = p33_out_u8(o33, 120) in
  let o35 = p33_out_u8(o34, 34) in
  let o36 = p33_out_u8(o35, 44) in
  let o37 = p33_out_u8(o36, 34) in
  let o38 = p33_out_u8(o37, 113) in
  let o39 = p33_out_u8(o38, 117) in
  let o40 = p33_out_u8(o39, 101) in
  let o41 = p33_out_u8(o40, 114) in
  let o42 = p33_out_u8(o41, 121) in
  let o43 = p33_out_u8(o42, 34) in
  let o44 = p33_out_u8(o43, 58) in
  let o45 = p33_out_u8(o44, 34) in
  o45;
effect(mmap)
fn a3_l_q_mat(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 109) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 99) in
  let o7 = p33_out_u8(o6, 104) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 100) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 58) in
  o11;
effect(mmap)
fn a3_l_q_syms(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 121) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 98) in
  let o6 = p33_out_u8(o5, 111) in
  let o7 = p33_out_u8(o6, 108) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 91) in
  o11;
effect(mmap)
fn a3_l_imp_j1(b:int) -> int =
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
  let o17 = p33_out_u8(o16, 34) in
  let o18 = p33_out_u8(o17, 44) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 115) in
  let o21 = p33_out_u8(o20, 121) in
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 98) in
  let o24 = p33_out_u8(o23, 111) in
  let o25 = p33_out_u8(o24, 108) in
  let o26 = p33_out_u8(o25, 34) in
  let o27 = p33_out_u8(o26, 58) in
  let o28 = p33_out_u8(o27, 34) in
  o28;
effect(mmap)
fn a3_l_imp_dep(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 100) in
  let o3 = p33_out_u8(o2, 105) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 99) in
  let o7 = p33_out_u8(o6, 116) in
  let o8 = p33_out_u8(o7, 95) in
  let o9 = p33_out_u8(o8, 100) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 112) in
  let o12 = p33_out_u8(o11, 101) in
  let o13 = p33_out_u8(o12, 110) in
  let o14 = p33_out_u8(o13, 100) in
  let o15 = p33_out_u8(o14, 101) in
  let o16 = p33_out_u8(o15, 110) in
  let o17 = p33_out_u8(o16, 116) in
  let o18 = p33_out_u8(o17, 115) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 58) in
  o20;
effect(mmap)
fn a3_l_imp_ns(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 110) in
  let o3 = p33_out_u8(o2, 97) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 115) in
  let o7 = p33_out_u8(o6, 112) in
  let o8 = p33_out_u8(o7, 97) in
  let o9 = p33_out_u8(o8, 99) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 121) in
  let o14 = p33_out_u8(o13, 109) in
  let o15 = p33_out_u8(o14, 98) in
  let o16 = p33_out_u8(o15, 111) in
  let o17 = p33_out_u8(o16, 108) in
  let o18 = p33_out_u8(o17, 115) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 58) in
  o20;
effect(mmap)
fn a3_l_imp_tot(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 111) in
  let o4 = p33_out_u8(o3, 116) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 108) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 121) in
  let o10 = p33_out_u8(o9, 109) in
  let o11 = p33_out_u8(o10, 98) in
  let o12 = p33_out_u8(o11, 111) in
  let o13 = p33_out_u8(o12, 108) in
  let o14 = p33_out_u8(o13, 115) in
  let o15 = p33_out_u8(o14, 34) in
  let o16 = p33_out_u8(o15, 58) in
  o16;
effect(mmap)
fn a3_l_imp_bps(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 98) in
  let o3 = p33_out_u8(o2, 108) in
  let o4 = p33_out_u8(o3, 97) in
  let o5 = p33_out_u8(o4, 115) in
  let o6 = p33_out_u8(o5, 116) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 114) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 105) in
  let o12 = p33_out_u8(o11, 117) in
  let o13 = p33_out_u8(o12, 115) in
  let o14 = p33_out_u8(o13, 95) in
  let o15 = p33_out_u8(o14, 98) in
  let o16 = p33_out_u8(o15, 112) in
  let o17 = p33_out_u8(o16, 115) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 58) in
  o19;
effect(mmap)
fn a3_l_imp_gates(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 97) in
  let o3 = p33_out_u8(o2, 102) in
  let o4 = p33_out_u8(o3, 102) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 99) in
  let o7 = p33_out_u8(o6, 116) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 100) in
  let o10 = p33_out_u8(o9, 95) in
  let o11 = p33_out_u8(o10, 103) in
  let o12 = p33_out_u8(o11, 97) in
  let o13 = p33_out_u8(o12, 116) in
  let o14 = p33_out_u8(o13, 101) in
  let o15 = p33_out_u8(o14, 115) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 58) in
  let o18 = p33_out_u8(o17, 91) in
  o18;
effect(mmap)
fn a3_l_imp_invs(b:int) -> int =
  let o0 = p33_out_u8(b, 93) in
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
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 95) in
  let o14 = p33_out_u8(o13, 97) in
  let o15 = p33_out_u8(o14, 116) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 114) in
  let o18 = p33_out_u8(o17, 105) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 107) in
  let o21 = p33_out_u8(o20, 34) in
  let o22 = p33_out_u8(o21, 58) in
  let o23 = p33_out_u8(o22, 91) in
  o23;
effect(mmap)
fn a3_l_g_j1(b:int) -> int =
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
  let o11 = p33_out_u8(o10, 71) in
  let o12 = p33_out_u8(o11, 82) in
  let o13 = p33_out_u8(o12, 65) in
  let o14 = p33_out_u8(o13, 80) in
  let o15 = p33_out_u8(o14, 72) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 83) in
  let o18 = p33_out_u8(o17, 85) in
  let o19 = p33_out_u8(o18, 77) in
  let o20 = p33_out_u8(o19, 77) in
  let o21 = p33_out_u8(o20, 65) in
  let o22 = p33_out_u8(o21, 82) in
  let o23 = p33_out_u8(o22, 89) in
  let o24 = p33_out_u8(o23, 34) in
  let o25 = p33_out_u8(o24, 44) in
  let o26 = p33_out_u8(o25, 34) in
  let o27 = p33_out_u8(o26, 116) in
  let o28 = p33_out_u8(o27, 111) in
  let o29 = p33_out_u8(o28, 116) in
  let o30 = p33_out_u8(o29, 97) in
  let o31 = p33_out_u8(o30, 108) in
  let o32 = p33_out_u8(o31, 95) in
  let o33 = p33_out_u8(o32, 115) in
  let o34 = p33_out_u8(o33, 121) in
  let o35 = p33_out_u8(o34, 109) in
  let o36 = p33_out_u8(o35, 98) in
  let o37 = p33_out_u8(o36, 111) in
  let o38 = p33_out_u8(o37, 108) in
  let o39 = p33_out_u8(o38, 115) in
  let o40 = p33_out_u8(o39, 34) in
  let o41 = p33_out_u8(o40, 58) in
  o41;
effect(mmap)
fn a3_l_g_bytes(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 111) in
  let o4 = p33_out_u8(o3, 116) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 108) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 98) in
  let o9 = p33_out_u8(o8, 121) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 101) in
  let o12 = p33_out_u8(o11, 115) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 58) in
  o14;
effect(mmap)
fn a3_l_g_root(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 114) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 95) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 111) in
  let o9 = p33_out_u8(o8, 111) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 34) in
  let o12 = p33_out_u8(o11, 58) in
  let o13 = p33_out_u8(o12, 34) in
  o13;
effect(mmap)
fn a3_l_g_hit(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 44) in
  let o2 = p33_out_u8(o1, 34) in
  let o3 = p33_out_u8(o2, 114) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 102) in
  let o6 = p33_out_u8(o5, 115) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 105) in
  let o9 = p33_out_u8(o8, 110) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 101) in
  let o12 = p33_out_u8(o11, 120) in
  let o13 = p33_out_u8(o12, 95) in
  let o14 = p33_out_u8(o13, 104) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 116) in
  let o17 = p33_out_u8(o16, 34) in
  let o18 = p33_out_u8(o17, 58) in
  o18;
effect(mmap)
fn a3_l_g_doms(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 100) in
  let o3 = p33_out_u8(o2, 111) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 105) in
  let o7 = p33_out_u8(o6, 110) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 34) in
  let o10 = p33_out_u8(o9, 58) in
  let o11 = p33_out_u8(o10, 123) in
  let o12 = p33_out_u8(o11, 34) in
  let o13 = p33_out_u8(o12, 111) in
  let o14 = p33_out_u8(o13, 102) in
  let o15 = p33_out_u8(o14, 102) in
  let o16 = p33_out_u8(o15, 105) in
  let o17 = p33_out_u8(o16, 99) in
  let o18 = p33_out_u8(o17, 101) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 58) in
  o20;
effect(mmap)
fn a3_l_g_gam(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 103) in
  let o3 = p33_out_u8(o2, 97) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 34) in
  let o7 = p33_out_u8(o6, 58) in
  o7;
effect(mmap)
fn a3_l_g_srv(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 101) in
  let o4 = p33_out_u8(o3, 114) in
  let o5 = p33_out_u8(o4, 118) in
  let o6 = p33_out_u8(o5, 101) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  o9;
effect(mmap)
fn a3_l_g_std(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 100) in
  let o5 = p33_out_u8(o4, 108) in
  let o6 = p33_out_u8(o5, 105) in
  let o7 = p33_out_u8(o6, 98) in
  let o8 = p33_out_u8(o7, 34) in
  let o9 = p33_out_u8(o8, 58) in
  o9;
effect(mmap)
fn a3_l_g_sym(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 115) in
  let o3 = p33_out_u8(o2, 121) in
  let o4 = p33_out_u8(o3, 109) in
  let o5 = p33_out_u8(o4, 115) in
  let o6 = p33_out_u8(o5, 116) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 114) in
  let o9 = p33_out_u8(o8, 101) in
  let o10 = p33_out_u8(o9, 34) in
  let o11 = p33_out_u8(o10, 58) in
  o11;
effect(mmap)
fn a3_l_g_oth(b:int) -> int =
  let o0 = p33_out_u8(b, 44) in
  let o1 = p33_out_u8(o0, 34) in
  let o2 = p33_out_u8(o1, 111) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 104) in
  let o5 = p33_out_u8(o4, 101) in
  let o6 = p33_out_u8(o5, 114) in
  let o7 = p33_out_u8(o6, 34) in
  let o8 = p33_out_u8(o7, 58) in
  o8;
effect(mmap)
fn a3_l_gates_off(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 111) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 102) in
  let o4 = p33_out_u8(o3, 105) in
  let o5 = p33_out_u8(o4, 99) in
  let o6 = p33_out_u8(o5, 101) in
  let o7 = p33_out_u8(o6, 45) in
  let o8 = p33_out_u8(o7, 109) in
  let o9 = p33_out_u8(o8, 97) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 104) in
  let o12 = p33_out_u8(o11, 45) in
  let o13 = p33_out_u8(o12, 103) in
  let o14 = p33_out_u8(o13, 97) in
  let o15 = p33_out_u8(o14, 116) in
  let o16 = p33_out_u8(o15, 101) in
  let o17 = p33_out_u8(o16, 34) in
  let o18 = p33_out_u8(o17, 44) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 115) in
  let o21 = p33_out_u8(o20, 121) in
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 115) in
  let o24 = p33_out_u8(o23, 116) in
  let o25 = p33_out_u8(o24, 111) in
  let o26 = p33_out_u8(o25, 114) in
  let o27 = p33_out_u8(o26, 101) in
  let o28 = p33_out_u8(o27, 45) in
  let o29 = p33_out_u8(o28, 100) in
  let o30 = p33_out_u8(o29, 97) in
  let o31 = p33_out_u8(o30, 103) in
  let o32 = p33_out_u8(o31, 34) in
  o32;
effect(mmap)
fn a3_l_gates_gam(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 103) in
  let o2 = p33_out_u8(o1, 97) in
  let o3 = p33_out_u8(o2, 109) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 45) in
  let o6 = p33_out_u8(o5, 108) in
  let o7 = p33_out_u8(o6, 111) in
  let o8 = p33_out_u8(o7, 111) in
  let o9 = p33_out_u8(o8, 112) in
  let o10 = p33_out_u8(o9, 45) in
  let o11 = p33_out_u8(o10, 99) in
  let o12 = p33_out_u8(o11, 111) in
  let o13 = p33_out_u8(o12, 110) in
  let o14 = p33_out_u8(o13, 116) in
  let o15 = p33_out_u8(o14, 114) in
  let o16 = p33_out_u8(o15, 97) in
  let o17 = p33_out_u8(o16, 99) in
  let o18 = p33_out_u8(o17, 116) in
  let o19 = p33_out_u8(o18, 34) in
  let o20 = p33_out_u8(o19, 44) in
  let o21 = p33_out_u8(o20, 34) in
  let o22 = p33_out_u8(o21, 115) in
  let o23 = p33_out_u8(o22, 121) in
  let o24 = p33_out_u8(o23, 109) in
  let o25 = p33_out_u8(o24, 115) in
  let o26 = p33_out_u8(o25, 116) in
  let o27 = p33_out_u8(o26, 111) in
  let o28 = p33_out_u8(o27, 114) in
  let o29 = p33_out_u8(o28, 101) in
  let o30 = p33_out_u8(o29, 45) in
  let o31 = p33_out_u8(o30, 100) in
  let o32 = p33_out_u8(o31, 97) in
  let o33 = p33_out_u8(o32, 103) in
  let o34 = p33_out_u8(o33, 34) in
  o34;
effect(mmap)
fn a3_l_gates_srv(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 104) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 116) in
  let o4 = p33_out_u8(o3, 112) in
  let o5 = p33_out_u8(o4, 45) in
  let o6 = p33_out_u8(o5, 107) in
  let o7 = p33_out_u8(o6, 118) in
  let o8 = p33_out_u8(o7, 45) in
  let o9 = p33_out_u8(o8, 103) in
  let o10 = p33_out_u8(o9, 97) in
  let o11 = p33_out_u8(o10, 116) in
  let o12 = p33_out_u8(o11, 101) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 44) in
  let o15 = p33_out_u8(o14, 34) in
  let o16 = p33_out_u8(o15, 115) in
  let o17 = p33_out_u8(o16, 121) in
  let o18 = p33_out_u8(o17, 109) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 116) in
  let o21 = p33_out_u8(o20, 111) in
  let o22 = p33_out_u8(o21, 114) in
  let o23 = p33_out_u8(o22, 101) in
  let o24 = p33_out_u8(o23, 45) in
  let o25 = p33_out_u8(o24, 100) in
  let o26 = p33_out_u8(o25, 97) in
  let o27 = p33_out_u8(o26, 103) in
  let o28 = p33_out_u8(o27, 34) in
  o28;
effect(mmap)
fn a3_l_gates_std(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 115) in
  let o2 = p33_out_u8(o1, 116) in
  let o3 = p33_out_u8(o2, 100) in
  let o4 = p33_out_u8(o3, 108) in
  let o5 = p33_out_u8(o4, 105) in
  let o6 = p33_out_u8(o5, 98) in
  let o7 = p33_out_u8(o6, 45) in
  let o8 = p33_out_u8(o7, 115) in
  let o9 = p33_out_u8(o8, 101) in
  let o10 = p33_out_u8(o9, 109) in
  let o11 = p33_out_u8(o10, 97) in
  let o12 = p33_out_u8(o11, 110) in
  let o13 = p33_out_u8(o12, 116) in
  let o14 = p33_out_u8(o13, 105) in
  let o15 = p33_out_u8(o14, 99) in
  let o16 = p33_out_u8(o15, 45) in
  let o17 = p33_out_u8(o16, 105) in
  let o18 = p33_out_u8(o17, 110) in
  let o19 = p33_out_u8(o18, 100) in
  let o20 = p33_out_u8(o19, 101) in
  let o21 = p33_out_u8(o20, 120) in
  let o22 = p33_out_u8(o21, 34) in
  let o23 = p33_out_u8(o22, 44) in
  let o24 = p33_out_u8(o23, 34) in
  let o25 = p33_out_u8(o24, 115) in
  let o26 = p33_out_u8(o25, 121) in
  let o27 = p33_out_u8(o26, 109) in
  let o28 = p33_out_u8(o27, 115) in
  let o29 = p33_out_u8(o28, 116) in
  let o30 = p33_out_u8(o29, 111) in
  let o31 = p33_out_u8(o30, 114) in
  let o32 = p33_out_u8(o31, 101) in
  let o33 = p33_out_u8(o32, 45) in
  let o34 = p33_out_u8(o33, 100) in
  let o35 = p33_out_u8(o34, 97) in
  let o36 = p33_out_u8(o35, 103) in
  let o37 = p33_out_u8(o36, 34) in
  o37;
effect(mmap)
fn a3_l_gates_sym(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 115) in
  let o2 = p33_out_u8(o1, 121) in
  let o3 = p33_out_u8(o2, 109) in
  let o4 = p33_out_u8(o3, 115) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 111) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 45) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 97) in
  let o12 = p33_out_u8(o11, 103) in
  let o13 = p33_out_u8(o12, 34) in
  let o14 = p33_out_u8(o13, 44) in
  let o15 = p33_out_u8(o14, 34) in
  let o16 = p33_out_u8(o15, 115) in
  let o17 = p33_out_u8(o16, 121) in
  let o18 = p33_out_u8(o17, 109) in
  let o19 = p33_out_u8(o18, 115) in
  let o20 = p33_out_u8(o19, 116) in
  let o21 = p33_out_u8(o20, 111) in
  let o22 = p33_out_u8(o21, 114) in
  let o23 = p33_out_u8(o22, 101) in
  let o24 = p33_out_u8(o23, 45) in
  let o25 = p33_out_u8(o24, 99) in
  let o26 = p33_out_u8(o25, 97) in
  let o27 = p33_out_u8(o26, 115) in
  let o28 = p33_out_u8(o27, 34) in
  o28;
effect(mmap)
fn a3_l_gates_oth(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 115) in
  let o2 = p33_out_u8(o1, 121) in
  let o3 = p33_out_u8(o2, 109) in
  let o4 = p33_out_u8(o3, 115) in
  let o5 = p33_out_u8(o4, 116) in
  let o6 = p33_out_u8(o5, 111) in
  let o7 = p33_out_u8(o6, 114) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 45) in
  let o10 = p33_out_u8(o9, 100) in
  let o11 = p33_out_u8(o10, 97) in
  let o12 = p33_out_u8(o11, 103) in
  let o13 = p33_out_u8(o12, 34) in
  o13;
effect(mmap)
fn a3_l_invs_off(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 116) in
  let o2 = p33_out_u8(o1, 120) in
  let o3 = p33_out_u8(o2, 95) in
  let o4 = p33_out_u8(o3, 119) in
  let o5 = p33_out_u8(o4, 97) in
  let o6 = p33_out_u8(o5, 108) in
  let o7 = p33_out_u8(o6, 95) in
  let o8 = p33_out_u8(o7, 108) in
  let o9 = p33_out_u8(o8, 111) in
  let o10 = p33_out_u8(o9, 99) in
  let o11 = p33_out_u8(o10, 107) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 52) in
  let o14 = p33_out_u8(o13, 48) in
  let o15 = p33_out_u8(o14, 49) in
  let o16 = p33_out_u8(o15, 95) in
  let o17 = p33_out_u8(o16, 52) in
  let o18 = p33_out_u8(o17, 48) in
  let o19 = p33_out_u8(o18, 51) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 44) in
  let o22 = p33_out_u8(o21, 34) in
  let o23 = p33_out_u8(o22, 112) in
  let o24 = p33_out_u8(o23, 100) in
  let o25 = p33_out_u8(o24, 102) in
  let o26 = p33_out_u8(o25, 95) in
  let o27 = p33_out_u8(o26, 49) in
  let o28 = p33_out_u8(o27, 52) in
  let o29 = p33_out_u8(o28, 95) in
  let o30 = p33_out_u8(o29, 98) in
  let o31 = p33_out_u8(o30, 105) in
  let o32 = p33_out_u8(o31, 110) in
  let o33 = p33_out_u8(o32, 100) in
  let o34 = p33_out_u8(o33, 105) in
  let o35 = p33_out_u8(o34, 110) in
  let o36 = p33_out_u8(o35, 103) in
  let o37 = p33_out_u8(o36, 95) in
  let o38 = p33_out_u8(o37, 53) in
  let o39 = p33_out_u8(o38, 48) in
  let o40 = p33_out_u8(o39, 49) in
  let o41 = p33_out_u8(o40, 95) in
  let o42 = p33_out_u8(o41, 53) in
  let o43 = p33_out_u8(o42, 48) in
  let o44 = p33_out_u8(o43, 52) in
  let o45 = p33_out_u8(o44, 34) in
  let o46 = p33_out_u8(o45, 44) in
  let o47 = p33_out_u8(o46, 34) in
  let o48 = p33_out_u8(o47, 115) in
  let o49 = p33_out_u8(o48, 109) in
  let o50 = p33_out_u8(o49, 116) in
  let o51 = p33_out_u8(o50, 112) in
  let o52 = p33_out_u8(o51, 95) in
  let o53 = p33_out_u8(o52, 105) in
  let o54 = p33_out_u8(o53, 109) in
  let o55 = p33_out_u8(o54, 97) in
  let o56 = p33_out_u8(o55, 112) in
  let o57 = p33_out_u8(o56, 95) in
  let o58 = p33_out_u8(o57, 54) in
  let o59 = p33_out_u8(o58, 48) in
  let o60 = p33_out_u8(o59, 49) in
  let o61 = p33_out_u8(o60, 95) in
  let o62 = p33_out_u8(o61, 54) in
  let o63 = p33_out_u8(o62, 48) in
  let o64 = p33_out_u8(o63, 52) in
  let o65 = p33_out_u8(o64, 34) in
  let o66 = p33_out_u8(o65, 44) in
  let o67 = p33_out_u8(o66, 34) in
  let o68 = p33_out_u8(o67, 109) in
  let o69 = p33_out_u8(o68, 101) in
  let o70 = p33_out_u8(o69, 109) in
  let o71 = p33_out_u8(o70, 98) in
  let o72 = p33_out_u8(o71, 101) in
  let o73 = p33_out_u8(o72, 114) in
  let o74 = p33_out_u8(o73, 115) in
  let o75 = p33_out_u8(o74, 104) in
  let o76 = p33_out_u8(o75, 105) in
  let o77 = p33_out_u8(o76, 112) in
  let o78 = p33_out_u8(o77, 95) in
  let o79 = p33_out_u8(o78, 116) in
  let o80 = p33_out_u8(o79, 97) in
  let o81 = p33_out_u8(o80, 120) in
  let o82 = p33_out_u8(o81, 95) in
  let o83 = p33_out_u8(o82, 114) in
  let o84 = p33_out_u8(o83, 97) in
  let o85 = p33_out_u8(o84, 116) in
  let o86 = p33_out_u8(o85, 101) in
  let o87 = p33_out_u8(o86, 95) in
  let o88 = p33_out_u8(o87, 116) in
  let o89 = p33_out_u8(o88, 111) in
  let o90 = p33_out_u8(o89, 108) in
  let o91 = p33_out_u8(o90, 95) in
  let o92 = p33_out_u8(o91, 116) in
  let o93 = p33_out_u8(o92, 111) in
  let o94 = p33_out_u8(o93, 97) in
  let o95 = p33_out_u8(o94, 34) in
  o95;
effect(mmap)
fn a3_l_invs_gam(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 116) in
  let o2 = p33_out_u8(o1, 105) in
  let o3 = p33_out_u8(o2, 99) in
  let o4 = p33_out_u8(o3, 107) in
  let o5 = p33_out_u8(o4, 95) in
  let o6 = p33_out_u8(o5, 98) in
  let o7 = p33_out_u8(o6, 117) in
  let o8 = p33_out_u8(o7, 100) in
  let o9 = p33_out_u8(o8, 103) in
  let o10 = p33_out_u8(o9, 101) in
  let o11 = p33_out_u8(o10, 116) in
  let o12 = p33_out_u8(o11, 95) in
  let o13 = p33_out_u8(o12, 112) in
  let o14 = p33_out_u8(o13, 57) in
  let o15 = p33_out_u8(o14, 53) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 44) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 100) in
  let o20 = p33_out_u8(o19, 101) in
  let o21 = p33_out_u8(o20, 116) in
  let o22 = p33_out_u8(o21, 101) in
  let o23 = p33_out_u8(o22, 114) in
  let o24 = p33_out_u8(o23, 109) in
  let o25 = p33_out_u8(o24, 105) in
  let o26 = p33_out_u8(o25, 110) in
  let o27 = p33_out_u8(o26, 105) in
  let o28 = p33_out_u8(o27, 115) in
  let o29 = p33_out_u8(o28, 109) in
  let o30 = p33_out_u8(o29, 95) in
  let o31 = p33_out_u8(o30, 50) in
  let o32 = p33_out_u8(o31, 114) in
  let o33 = p33_out_u8(o32, 117) in
  let o34 = p33_out_u8(o33, 110) in
  let o35 = p33_out_u8(o34, 34) in
  o35;
effect(mmap)
fn a3_l_invs_srv(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 114) in
  let o2 = p33_out_u8(o1, 102) in
  let o3 = p33_out_u8(o2, 99) in
  let o4 = p33_out_u8(o3, 57) in
  let o5 = p33_out_u8(o4, 49) in
  let o6 = p33_out_u8(o5, 49) in
  let o7 = p33_out_u8(o6, 50) in
  let o8 = p33_out_u8(o7, 95) in
  let o9 = p33_out_u8(o8, 115) in
  let o10 = p33_out_u8(o9, 109) in
  let o11 = p33_out_u8(o10, 117) in
  let o12 = p33_out_u8(o11, 103) in
  let o13 = p33_out_u8(o12, 103) in
  let o14 = p33_out_u8(o13, 108) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 110) in
  let o17 = p33_out_u8(o16, 103) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 44) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 119) in
  let o22 = p33_out_u8(o21, 97) in
  let o23 = p33_out_u8(o22, 108) in
  let o24 = p33_out_u8(o23, 95) in
  let o25 = p33_out_u8(o24, 101) in
  let o26 = p33_out_u8(o25, 112) in
  let o27 = p33_out_u8(o26, 111) in
  let o28 = p33_out_u8(o27, 99) in
  let o29 = p33_out_u8(o28, 104) in
  let o30 = p33_out_u8(o29, 95) in
  let o31 = p33_out_u8(o30, 102) in
  let o32 = p33_out_u8(o31, 101) in
  let o33 = p33_out_u8(o32, 110) in
  let o34 = p33_out_u8(o33, 99) in
  let o35 = p33_out_u8(o34, 101) in
  let o36 = p33_out_u8(o35, 34) in
  let o37 = p33_out_u8(o36, 44) in
  let o38 = p33_out_u8(o37, 34) in
  let o39 = p33_out_u8(o38, 122) in
  let o40 = p33_out_u8(o39, 101) in
  let o41 = p33_out_u8(o40, 114) in
  let o42 = p33_out_u8(o41, 111) in
  let o43 = p33_out_u8(o42, 95) in
  let o44 = p33_out_u8(o43, 108) in
  let o45 = p33_out_u8(o44, 105) in
  let o46 = p33_out_u8(o45, 98) in
  let o47 = p33_out_u8(o46, 99) in
  let o48 = p33_out_u8(o47, 95) in
  let o49 = p33_out_u8(o48, 101) in
  let o50 = p33_out_u8(o49, 108) in
  let o51 = p33_out_u8(o50, 102) in
  let o52 = p33_out_u8(o51, 34) in
  o52;
effect(mmap)
fn a3_l_invs_std(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 112) in
  let o2 = p33_out_u8(o1, 117) in
  let o3 = p33_out_u8(o2, 114) in
  let o4 = p33_out_u8(o3, 101) in
  let o5 = p33_out_u8(o4, 95) in
  let o6 = p33_out_u8(o5, 103) in
  let o7 = p33_out_u8(o6, 115) in
  let o8 = p33_out_u8(o7, 95) in
  let o9 = p33_out_u8(o8, 99) in
  let o10 = p33_out_u8(o9, 97) in
  let o11 = p33_out_u8(o10, 110) in
  let o12 = p33_out_u8(o11, 111) in
  let o13 = p33_out_u8(o12, 110) in
  let o14 = p33_out_u8(o13, 34) in
  let o15 = p33_out_u8(o14, 44) in
  let o16 = p33_out_u8(o15, 34) in
  let o17 = p33_out_u8(o16, 100) in
  let o18 = p33_out_u8(o17, 101) in
  let o19 = p33_out_u8(o18, 116) in
  let o20 = p33_out_u8(o19, 101) in
  let o21 = p33_out_u8(o20, 114) in
  let o22 = p33_out_u8(o21, 109) in
  let o23 = p33_out_u8(o22, 105) in
  let o24 = p33_out_u8(o23, 110) in
  let o25 = p33_out_u8(o24, 105) in
  let o26 = p33_out_u8(o25, 115) in
  let o27 = p33_out_u8(o26, 109) in
  let o28 = p33_out_u8(o27, 95) in
  let o29 = p33_out_u8(o28, 50) in
  let o30 = p33_out_u8(o29, 114) in
  let o31 = p33_out_u8(o30, 117) in
  let o32 = p33_out_u8(o31, 110) in
  let o33 = p33_out_u8(o32, 34) in
  o33;
effect(mmap)
fn a3_l_invs_sym(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 99) in
  let o2 = p33_out_u8(o1, 97) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 95) in
  let o5 = p33_out_u8(o4, 100) in
  let o6 = p33_out_u8(o5, 105) in
  let o7 = p33_out_u8(o6, 103) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 115) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 112) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 114) in
  let o15 = p33_out_u8(o14, 105) in
  let o16 = p33_out_u8(o15, 116) in
  let o17 = p33_out_u8(o16, 121) in
  let o18 = p33_out_u8(o17, 34) in
  let o19 = p33_out_u8(o18, 44) in
  let o20 = p33_out_u8(o19, 34) in
  let o21 = p33_out_u8(o20, 115) in
  let o22 = p33_out_u8(o21, 99) in
  let o23 = p33_out_u8(o22, 97) in
  let o24 = p33_out_u8(o23, 99) in
  let o25 = p33_out_u8(o24, 104) in
  let o26 = p33_out_u8(o25, 101) in
  let o27 = p33_out_u8(o26, 95) in
  let o28 = p33_out_u8(o27, 116) in
  let o29 = p33_out_u8(o28, 97) in
  let o30 = p33_out_u8(o29, 103) in
  let o31 = p33_out_u8(o30, 95) in
  let o32 = p33_out_u8(o31, 56) in
  let o33 = p33_out_u8(o32, 50) in
  let o34 = p33_out_u8(o33, 98) in
  let o35 = p33_out_u8(o34, 34) in
  let o36 = p33_out_u8(o35, 44) in
  let o37 = p33_out_u8(o36, 34) in
  let o38 = p33_out_u8(o37, 114) in
  let o39 = p33_out_u8(o38, 101) in
  let o40 = p33_out_u8(o39, 102) in
  let o41 = p33_out_u8(o40, 115) in
  let o42 = p33_out_u8(o41, 95) in
  let o43 = p33_out_u8(o42, 105) in
  let o44 = p33_out_u8(o43, 110) in
  let o45 = p33_out_u8(o44, 100) in
  let o46 = p33_out_u8(o45, 101) in
  let o47 = p33_out_u8(o46, 120) in
  let o48 = p33_out_u8(o47, 95) in
  let o49 = p33_out_u8(o48, 99) in
  let o50 = p33_out_u8(o49, 111) in
  let o51 = p33_out_u8(o50, 110) in
  let o52 = p33_out_u8(o51, 115) in
  let o53 = p33_out_u8(o52, 105) in
  let o54 = p33_out_u8(o53, 115) in
  let o55 = p33_out_u8(o54, 116) in
  let o56 = p33_out_u8(o55, 101) in
  let o57 = p33_out_u8(o56, 110) in
  let o58 = p33_out_u8(o57, 99) in
  let o59 = p33_out_u8(o58, 121) in
  let o60 = p33_out_u8(o59, 34) in
  o60;
effect(mmap)
fn a3_l_invs_oth(b:int) -> int =
  let o0 = p33_out_u8(b, 34) in
  let o1 = p33_out_u8(o0, 99) in
  let o2 = p33_out_u8(o1, 97) in
  let o3 = p33_out_u8(o2, 115) in
  let o4 = p33_out_u8(o3, 95) in
  let o5 = p33_out_u8(o4, 100) in
  let o6 = p33_out_u8(o5, 105) in
  let o7 = p33_out_u8(o6, 103) in
  let o8 = p33_out_u8(o7, 101) in
  let o9 = p33_out_u8(o8, 115) in
  let o10 = p33_out_u8(o9, 116) in
  let o11 = p33_out_u8(o10, 95) in
  let o12 = p33_out_u8(o11, 112) in
  let o13 = p33_out_u8(o12, 97) in
  let o14 = p33_out_u8(o13, 114) in
  let o15 = p33_out_u8(o14, 105) in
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
    (wr64(b, 3200, 1) != 999999999 ? rd64(b, 2176) : rd64(b, 2176)) :
    (let z0 = wr64(b, 3200, 0) in
     let cr = z0 != 999999999 ? collect_refs(b, store) : -1 in
     cr != 0 ? -1 :
       (let b2 = sort_refs_by_name(b) in
        let cnt = rd64(b2, 2176) in
        let rb = cnt > 0 ? a3_rebuild_refs_index(b2, store, cnt) : 0 in
        rb >= -999999999 ? cnt : cnt));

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
   b);

effect(mmap)
