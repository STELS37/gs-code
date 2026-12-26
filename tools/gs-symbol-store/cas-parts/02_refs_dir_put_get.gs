// ---- LiveRef array (G_REFS at 6553600, stride 320, max 4096) ----
// +0: sha[65], +72: sig[65], +144: name[160]
// ---- LiveSha array (G_LIVE_SHAS at 7864320, stride 72, max 8192) ----
// ---- LiveSha hash table (G_LIVE_SHAS_HT at 8527872, 16384 * 8 B, slot = idx + 1, 0 = empty) ----
// Scalar slots: 2176=g_ref_count, 2184=g_live_sha_count, 2192=target_sha, 2200=found, 3000=probe_slot, 3008=probe_done

effect(mmap)
fn lsha_hash(b:int, sha_off:int) -> int =
  let a = buf_u64(b, sha_off) in
  let c = buf_u64(b, sha_off + 8) in
  ((a ^ (c >> 3)) + (a >> 17) + (c >> 29)) & 16383;

effect(mmap)
fn lsha_check_slot(b:int, t:int, slot:int) -> int =
  let v = buf_u64(b, 8527872 + (slot << 3)) in
  v == 0 ? ((wr64(b, 3000, slot) & 0) + 2) :
  (let e = 7864320 + (v - 1) * 72 in
   (buf_u64(b, e) == buf_u64(b, t) && memeq_at(b, e, t, 64) != 0) ? 1 : 0);

effect(mmap)
fn lsha_find_step(b:int, _i:int) -> int =
  rd64(b, 3008) != 0 ? b :
  (let slot = rd64(b, 3000) in
   let r = lsha_check_slot(b, rd64(b, 2192), slot) in
   r == 2 ? ((wr64(b, 3008, 1) & 0) + b) :
   r == 1 ? (((wr64(b, 2200, 1) + wr64(b, 3008, 1)) & 0) + b) :
   ((wr64(b, 3000, (slot + 1) & 16383) & 0) + b));

effect(mmap)
fn live_sha_contains(b:int, sha_off:int) -> int =
  let cnt = rd64(b, 2184) in
  cnt <= 0 ? 0 :
  (let h = lsha_hash(b, sha_off) in
   let r0 = lsha_check_slot(b, sha_off, h) in
   r0 == 1 ? 1 : r0 == 2 ? 0 :
   (let r1 = lsha_check_slot(b, sha_off, (h + 1) & 16383) in
    r1 == 1 ? 1 : r1 == 2 ? 0 :
    (let r2 = lsha_check_slot(b, sha_off, (h + 2) & 16383) in
     r2 == 1 ? 1 : r2 == 2 ? 0 :
     (let r3 = lsha_check_slot(b, sha_off, (h + 3) & 16383) in
      r3 == 1 ? 1 : r3 == 2 ? 0 :
      (let z = wr64(b, 2192, sha_off) + wr64(b, 2200, 0) + wr64(b, 3000, (h + 4) & 16383) + wr64(b, 3008, 0) in
       let b1 = iterate(lsha_find_step, 16384, b) + (z & 0) in
       rd64(b1, 2200))))));

effect(mmap)
fn live_sha_add(b:int, sha_off:int) -> int =
  is_hex64_at(b, sha_off, 64) == 0 ? 0 :
  (let cnt = rd64(b, 2184) in
   let b0 = cnt == 0 ? zero_bytes(b, 8527872, 131072) : b in
   (cnt > 0 && live_sha_contains(b0, sha_off) != 0) ? 0 :
   (cnt >= 8192 ? -1 :
    (let dst = 7864320 + cnt * 72 in
     let b1 = copy_bytes(b0, dst, sha_off, 64) in
     let slot = cnt == 0 ? lsha_hash(b1, sha_off) : rd64(b1, 3000) in
     let z = buf_set_byte(b1, dst + 64, 0) +
             wr64(b1, 8527872 + (slot << 3), cnt + 1) +
             wr64(b1, 2184, cnt + 1) in
     1)));

// ---- Directory walker helpers (G_DIR1 at 32768, G_DIR2 at 49152, 16 KiB each) ----
// Dirent64: d_ino(8), d_off(8), d_reclen(2), d_type(1), d_name(var) -> name at +19

// collect_refs(b, store_off) -> 0 ok, -1 open err, -2 overflow
// Scalar slots: 2208=rfd, 2216=n1, 2224=pos1, 2232=sfd, 2240=n2, 2248=pos2, 2256=stop1, 2264=stop2, 2272=err
effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((wr64(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0) ?
     (let cnt = rd64(b, 2176) in
      cnt >= 4096 ? ((wr64(b, 2272, -2) & 0) + ((wr64(b, 2264, 1) & 0) + b)) :
      (let b1 = build_path4(b, 10112, 11136, name_off, 0, 0) in
       let ent = 6553600 + cnt * 320 in
       let rc = read_ref_record(b1, 10112, ent, ent + 144, ent + 72) in
       let z1 = rc == 0 ? wr64(b1, 2176, cnt + 1) : 0 in
       b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_inner_loop(b:int, _k:int) -> int =
  let err = rd64(b, 2272) in
  err != 0 ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? ((wr64(b, 2264, 1) & 0) + b) :
   (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
    iterate(cref_inner_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || rd64(b, 2272) != 0) ? ((wr64(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) + wr64(b1, 2264, 0) in
       let b2 = iterate(cref_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn cref_outer_loop(b:int, _k:int) -> int =
  (rd64(b, 2272) != 0) ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
    iterate(cref_outer_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, close)
fn collect_refs(b:int, store:int) -> int =
  let z0 = wr64(b, 2176, 0) + wr64(b, 2272, 0) in
  let b1 = (z0 & 0) + (build_path4(b, 10624, store, 16406, 0, 0)) in
  let rfd = sys_openat(-100, b1 + 10624, 720896, 0) in
  rfd < 0 ? -1 :
  (let z1 = wr64(b1, 2208, rfd) in
   let b2 = iterate(cref_outer_loop, 64, b1) + (z1 & 0) in
   let cl = sys_close(rfd) in
   rd64(b2, 2272));

// Shell sort G_REFS[0..g_ref_count) by name (+144)
// Uses P_REF_OUT(15376) as 320-byte tmp slot!
// Scalar slots: 2280=gap, 2288=i, 2296=j, 2304=stop
effect(mmap)
fn sort_inner_step(b:int, _k:int) -> int =
  let j = rd64(b, 2296) in
  let gap = rd64(b, 2280) in
  let stop = rd64(b, 2304) in
  (stop != 0 || j < gap) ? ((wr64(b, 2304, 1) & 0) + b) :
  (let prev = 6553600 + (j - gap) * 320 in
   scmp_at(b, prev + 144, 15376 + 144, 160) > 0 ?
     (let b1 = copy_bytes(b, 6553600 + j * 320, prev, 320) in
      ((wr64(b1, 2296, j - gap) & 0) + b1)) :
     ((wr64(b, 2304, 1) & 0) + b));

effect(mmap)
fn sort_i_step(b:int, k:int) -> int =
  let gap = rd64(b, 2280) in
  let cnt = rd64(b, 2176) in
  let i = gap + k in
  i >= cnt ? b :
  (let b1 = copy_bytes(b, 15376, 6553600 + i * 320, 320) in
   let z = wr64(b1, 2296, i) + wr64(b1, 2304, 0) in
   let b2 = iterate(sort_inner_step, cnt, b1) + (z & 0) in
   let j = rd64(b2, 2296) in
   copy_bytes(b2, 6553600 + j * 320, 15376, 320));

effect(mmap)
fn sort_gap_step(b:int, _k:int) -> int =
  let gap = rd64(b, 2280) in
  gap <= 0 ? b :
  (let cnt = rd64(b, 2176) in
   let b1 = iterate(sort_i_step, cnt - gap, b) in
   ((wr64(b1, 2280, gap / 2) & 0) + b1));

effect(mmap)
fn sort_refs_by_name(b:int) -> int =
  let cnt = rd64(b, 2176) in
  cnt <= 1 ? b :
  (let z = wr64(b, 2280, cnt / 2) in
   iterate(sort_gap_step, 16, b));

// count_suffix_files(b, root_sub, suf_off, emit_refs, json_mode) -> total count
// Scalar slots: 2312=total, 2320=suf_off, 2328=emit_refs, 2336=json_mode
effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((wr64(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, rd64(b, 2320)) != 0) ?
     (let tot = rd64(b, 2312) in
      let b1 = rd64(b, 2328) != 0 ?
        (let bp = build_path4(b, 10112, 11136, name_off, 0, 0) in
         let rc = read_ref_record(bp, 10112, 13184, 13440, 13312) in
         rc != 0 ? bp :
         (let bf = rd64(bp, 0) + 512 > 131070 ? out_flush(bp, 1) : bp in
          rd64(bf, 2336) != 0 ?
            (let x0 = tot > 0 ? out_byte(bf, 44) : bf in
             let x1 = out_cstr(x0, 16796) in
             let x2 = out_cstr(x1, 13440) in
             let x3 = out_cstr(x2, 16669) in
             let x4 = out_bytes(x3, 13184, 64) in
             let x5 = out_cstr(x4, 16808) in
             let x6 = out_bytes(x5, 13312, 12) in
             out_cstr(x6, 16818)) :
            (let x1 = out_cstr(bf, 13440) in
             let x2 = out_byte(x1, 9) in
             let x3 = out_bytes(x2, 13184, 64) in
             let x4 = out_byte(x3, 9) in
             let x5 = out_bytes(x4, 13312, 12) in
             out_byte(x5, 10)))) : b in
      ((wr64(b1, 2312, tot + 1) & 0) + b1)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
   iterate(csf_inner_entry, 512, b));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? ((wr64(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   buf_byte(b, name_off) != 46 ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = iterate(csf_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn csf_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
   iterate(csf_outer_entry, 512, b));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn count_suffix_files(b:int, root_sub:int, suf_off:int, emit_refs:int, json_mode:int) -> int =
  let z0 = wr64(b, 2312, 0) + wr64(b, 2320, suf_off) + wr64(b, 2328, emit_refs) + wr64(b, 2336, json_mode) in
  let b0 = (z0 & 0) + (scopy_at(b, 10624, root_sub, 512)) in
  let rfd = sys_openat(-100, b0 + 10624, 720896, 0) in
  rfd < 0 ? 0 :
  (let b1 = emit_refs != 0 ?
     (let x0 = out_reset(b0) in json_mode != 0 ? out_cstr(x0, 16821) : x0) : b0 in
   let z1 = wr64(b1, 2208, rfd) in
   let b2 = iterate(csf_outer_loop, 64, b1) + (z1 & 0) in
   let cl = sys_close(rfd) in
   let tot = rd64(b2, 2312) in
   let b3 = emit_refs != 0 ?
     (let x1 = json_mode != 0 ?
        (let y1 = out_cstr(b2, 16834) in
         let y2 = out_i64(y1, tot) in
         out_cstr(y2, 16845)) : b2 in
      let fl = out_flush(x1, 1) in x1) : b2 in
   b3 >= 0 ? tot : tot);

// pin_snapshot_file(b, snap_path, verify_objects, store_off) -> 0 ok, <0 err
// Sets slot 2344 = syms count
// G_SNAP is at 1310720 (cap 1048576)
// Scalar slots: 2344=syms, 2352=p, 2360=sz, 2368=verify, 2376=store, 2384=err
effect(mmap, openat, fstat, getdents64, read, close)
fn psnap_line_step(b:int, _k:int) -> int =
  let p = rd64(b, 2352) in
  let sz = rd64(b, 2360) in
  let err = rd64(b, 2384) in
  (err != 0 || p >= sz) ? b :
  (let le = find_nl(b, 1310720, p, sz) in
   let np = (le < sz && buf_byte(b, 1310720 + le) == 10) ? (le + 1) : le in
   let z0 = wr64(b, 2352, np) in
   le == p ? b :
   (let t1 = find_ch(b, 1310720, p, le, 9) in
    t1 >= le ? ((wr64(b, 2384, -2) & 0) + b) :
    (let s2 = t1 + 1 in
     let t2 = find_ch(b, 1310720, s2, le, 9) in
     is_hex64_at(b, 1310720 + s2, t2 - s2) == 0 ? ((wr64(b, 2384, -2) & 0) + b) :
     (let b1 = copy_bytes(b, 14096, 1310720 + s2, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      rd64(b1, 2368) != 0 ?
        (let b2 = make_shard2(b1, 13704, 14096) in
         let b3 = make_sha_file(b2, 12672, 14096, 16600) in
         let b4 = build_path4(b3, 10112, rd64(b3, 2376), 16398, 13704, 12672) in
         let ofd = openat_ro_nf(b4, 10112) in
         ofd < 0 ? ((wr64(b4, 2384, -3) & 0) + b4) :
         (let c0 = sys_close(ofd) in
          let z2 = wr64(b4, 2344, rd64(b4, 2344) + 1) in
          b4)) :
        (let ar = live_sha_add(b1, 14096) in
         ar < 0 ? ((wr64(b1, 2384, -4) & 0) + b1) :
         ((wr64(b1, 2344, rd64(b1, 2344) + 1) & 0) + b1))))));

effect(mmap, openat, fstat, getdents64, read, close)
fn pin_snapshot_file(b:int, snap_path:int, verify_objects:int, store_off:int) -> int =
  let sz = read_small_file(b, snap_path, 1310720, 1048575) in
  sz < 0 ? -1 :
  (let z0 = wr64(b, 2344, 0) + wr64(b, 2352, 0) + wr64(b, 2360, sz) + wr64(b, 2368, verify_objects) + wr64(b, 2376, store_off) + wr64(b, 2384, 0) in
   let b1 = iterate(psnap_line_step, 8192, b) + (z0 & 0) in
   rd64(b1, 2384));

// pin_all_snapshots(b, store_off) -> 0 ok, -1 err; sets slot 2392 = snap_count
// Scalar slots: 2392=snap_count, 2400=dfd, 2408=n, 2416=pos, 2424=stop, 2432=err
effect(mmap, openat, fstat, getdents64, read, close)
fn palls_entry(b:int, _k:int) -> int =
  let stop = rd64(b, 2424) in
  let pos = rd64(b, 2416) in
  let n = rd64(b, 2408) in
  (stop != 0 || pos >= n || rd64(b, 2432) != 0) ? ((wr64(b, 2424, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = wr64(b, 2416, pos + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0) ?
     (let b1 = build_path4(b, 10112, 10624, name_off, 0, 0) in
      let rc = pin_snapshot_file(b1, 10112, 0, rd64(b1, 2376)) in
      rc < 0 ? ((wr64(b1, 2432, -1) & 0) + b1) :
      ((wr64(b1, 2392, rd64(b1, 2392) + 1) & 0) + b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn palls_loop(b:int, _k:int) -> int =
  rd64(b, 2432) != 0 ? b :
  (let n = sys_getdents64(rd64(b, 2400), b + 32768, 16384) in
   n <= 0 ? b :
   (let z = wr64(b, 2408, n) + wr64(b, 2416, 0) + wr64(b, 2424, 0) in
    iterate(palls_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, close)
fn pin_all_snapshots(b:int, store_off:int) -> int =
  let z0 = wr64(b, 2392, 0) + wr64(b, 2432, 0) + wr64(b, 2376, store_off) in
  let b1 = (z0 & 0) + (build_path4(b, 10624, store_off, 16418, 0, 0)) in
  let dfd = sys_openat(-100, b1 + 10624, 720896, 0) in
  dfd < 0 ? 0 :
  (let z1 = wr64(b1, 2400, dfd) in
   let b2 = iterate(palls_loop, 64, b1) + (z1 & 0) in
   let cl = sys_close(dfd) in
   rd64(b2, 2432));

// load_have_file(b, path_off) -> 0 ok, -1 read err, -2 overflow
effect(mmap, openat, fstat, getdents64, read, close)
fn lhave_step(b:int, _k:int) -> int =
  let p = rd64(b, 2352) in
  let sz = rd64(b, 2360) in
  let err = rd64(b, 2384) in
  (err != 0 || p >= sz) ? b :
  (let le = (p + 64 < sz && buf_byte(b, 1310720 + p + 64) == 10) ? (p + 64) : find_nl(b, 1310720, p, sz) in
   let le_clean = (le > p && buf_byte(b, 1310720 + le - 1) == 13) ? (le - 1) : le in
   let np = (le < sz && buf_byte(b, 1310720 + le) == 10) ? (le + 1) : le in
   let z0 = wr64(b, 2352, np) in
   (le_clean - p == 64) ?
     (let b1 = copy_bytes(b, 14096, 1310720 + p, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      let ar = live_sha_add(b1, 14096) in
      ar < 0 ? ((wr64(b1, 2384, -2) & 0) + b1) : b1) : b);

effect(mmap, openat, fstat, getdents64, read, close)
fn load_have_file(b:int, path_off:int) -> int =
  let z0 = wr64(b, 2184, 0) in
  (path_off == 0 || buf_byte(b, path_off) == 0) ? 0 :
  (let sz = read_small_file(b, path_off, 1310720, 1048575) in
   sz < 0 ? -1 :
   (let z1 = wr64(b, 2352, 0) + wr64(b, 2360, sz) + wr64(b, 2384, 0) in
    let b1 = iterate(lhave_step, 16384, b) + (z1 & 0) in
    rd64(b1, 2384)));

// bundle_append_rec(b, bpos_slot, bcap, rtype, id_off, id_len, data_off, data_len) -> 0 ok, -1 full
// G_BUNDLE is at 2359296 (cap 4194304 - 32 = 4194272)
// P_RAW32 is at 14032
effect(mmap, openat, write, close)
fn bundle_spill_v2(b:int, pos:int) -> int =
  rd64(b, 2656) == 0 ?
    (let p0 = buf_app_cstr(b, 12160, 0, 8704, 490) in
     let zb = buf_set_u64(b, 12160 + p0, 123615402943022) in
     let fd = sys_openat(-100, b + (zb & 0) + 12160, 577, 420) in
     fd < 0 ? -1 :
     (let wlen = pos > 16 ? pos - 16 : 0 in
      let wrc = wlen > 0 ? write_all(b, fd, 2359296 + 16, wlen) : 0 in
      wrc != 0 ? (let c = sys_close(fd) in -1) :
      ((wr64(b, 2656, 1) + wr64(b, 2664, fd) + wr64(b, 2672, wlen) + wr64(b, 2440, 0)) & 0))) :
    (let wrc = pos > 0 ? write_all(b, rd64(b, 2664), 2359296, pos) : 0 in
     wrc != 0 ? -1 :
     ((wr64(b, 2672, rd64(b, 2672) + pos) + wr64(b, 2440, 0)) & 0));

effect(mmap, openat, write, close)
fn bundle_append_rec(b:int, rtype:int, id_off:int, id_len:int, data_off:int, data_len:int) -> int =
  let pos0 = rd64(b, 2440) in
  let need = 12 + id_len + data_len + 32 in
  let sp = pos0 + need > 4194272 ? (rd64(b, 2576) != 0 ? bundle_spill_v2(b, pos0) : -1) : 0 in
  sp != 0 ? -1 :
  (let pos = rd64(b, 2440) in
   let dst = 2359296 + pos in
   let z0 = buf_set_byte(b, dst, rtype & 255) +
            buf_set_byte(b, dst + 1, 0) +
            buf_set_byte(b, dst + 2, 0) +
            buf_set_byte(b, dst + 3, 0) +
            wr32(b, dst + 4, id_len) +
            wr32(b, dst + 8, data_len) in
   let b2 = (z0 & 0) + (copy_bytes(b, dst + 12, id_off, id_len)) in
   let b3 = data_len > 0 ? copy_bytes(b2, dst + 12 + id_len, data_off, data_len) : b2 in
   let b4 = (buf_set_u64(b3, dst + 12 + id_len + data_len, 0) & 0) +
            (buf_set_u64(b3, dst + 12 + id_len + data_len + 8, 0) & 0) +
            (buf_set_u64(b3, dst + 12 + id_len + data_len + 16, 0) & 0) +
            (buf_set_u64(b3, dst + 12 + id_len + data_len + 24, 0) & 0) + b3 in
   let z1 = wr64(b4, 2440, pos + need) in
   0);


// ---- cmd_put: put <store> <symbol> <file|-> [--expect-sha256 <hex|NONE>] [--json] ----
// Uses arg0=2048.. -> actually CLI args are copied into 4096 + idx*512
// Scalar slots: 2448=json_mode, 2456=expect_off, 2464=parse_err, 2472=skip_next
effect(mmap, write)
fn put_flag_step(b:int, i:int) -> int =
  let idx = 5 + i in
  let argc = cli_argc() in
  (rd64(b, 2464) != 0 || idx >= argc) ? b :
  (rd64(b, 2472) != 0 ? ((wr64(b, 2472, 0) & 0) + b) :
   (let b1 = copy_argv(b, idx, 12672) in
    seq_at(b1, 12672, 16871, 32) != 0 && idx + 1 < argc ?
      (let b2 = copy_argv(b1, idx + 1, 9472) in
       let z = wr64(b2, 2456, 9472) + wr64(b2, 2472, 1) in
       b2) :
    (seq_at(b1, 12672, 16887, 16) != 0 ?
      ((wr64(b1, 2448, 1) & 0) + b1) :
      (let e = emit_err(b1, 16894, 12672, 16904) in
       ((wr64(e, 2464, 2) & 0) + e)))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep)
fn cmd_put(b:int) -> int =
  cli_argc() < 5 ?
    (let rc = write_all(b, 2, 16916, 95) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let b3 = copy_argv(b2, 4, 8960) in
   let z0 = wr64(b3, 2448, 0) + wr64(b3, 2456, 0) + wr64(b3, 2464, 0) + wr64(b3, 2472, 0) in
   let nflags = cli_argc() - 5 in
   let b4 = (z0 & 0) + ((nflags > 0) ? (iterate(put_flag_step, nflags, b3)) : (b3)) in
   rd64(b4, 2464) != 0 ? rd64(b4, 2464) :
   (seq_at(b4, 8960, 17012, 8) != 0 ?
     (let blen = read_all(b4, 0, 262144, 1048576) in
      blen < 0 ? (let e = emit_err(b4, 17014, 17012, 17024) in (e >= 0 ? 1 : 1)) :
      do_cas_put(b4, 8192, 8704, 262144, blen, rd64(b4, 2456), rd64(b4, 2448), 0)) :
     (let fd = openat_ro_nf(b4, 8960) in
      fd < 0 ? (let e = emit_err(b4, 17041, 8960, 17056) in (e >= 0 ? 1 : 1)) :
      (let sz = fstat_size(b4, fd) in
       sz < 0 ?
         (let c0 = sys_close(fd) in let e = emit_err(b4, 17014, 8960, 17077) in 1) :
       (sz > 1048576 ?
         (let c0 = sys_close(fd) in let e = emit_err(b4, 17090, 8960, 17103) in 1) :
        (let got = sz > 0 ? read_all(b4, fd, 262144, sz) : 0 in
         let c0 = sys_close(fd) in
         got < 0 ?
           (let e = emit_err(b4, 17014, 8960, 17118) in (e >= 0 ? 1 : 1)) :
           do_cas_put(b4, 8192, 8704, 262144, sz, rd64(b4, 2456), rd64(b4, 2448), 0)))))));

// ---- cmd_get: get <store> <symbol> [--sha-only|--json] ----
effect(mmap)
fn get_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  let argc = cli_argc() in
  idx >= argc ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17130, 16) != 0 ? ((wr64(b1, 2456, 1) & 0) + b1) :
   (seq_at(b1, 12672, 16887, 16) != 0 ? ((wr64(b1, 2448, 1) & 0) + b1) : b1));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn cmd_get(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 17141, 68) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = wr64(b2, 2448, 0) + wr64(b2, 2456, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 & 0) + ((nflags > 0) ? (iterate(get_flag_step, nflags, b2)) : (b2)) in
   let symlen = slen_at(b3, 8704, 256) in
   let b4 = sha256_hex_at(b3, 8704, symlen, 12800) in
   let b5 = make_shard2(b4, 13696, 12800) in
   let b6 = make_sha_file(b5, 12672, 12800, 16551) in
   let b7 = build_path4(b6, 10112, 8192, 16406, 13696, 12672) in
   read_ref_record(b7, 10112, 13184, 13440, 13312) != 0 ?
     (let e = emit_err(b7, 17210, 8704, 17222) in (e >= 0 ? 1 : 1)) :
   (rd64(b7, 2456) != 0 ?
     (let bo = out_reset(b7) in
      let bo1 = out_bytes(bo, 13184, 64) in
      let bo2 = out_byte(bo1, 10) in
      let fl = out_flush(bo2, 1) in 0) :
    (rd64(b7, 2448) != 0 ?
      (let bo = out_reset(b7) in
       let x1 = out_cstr(bo, 16796) in
       let x2 = out_cstr(x1, 13440) in
       let x3 = out_cstr(x2, 16669) in
       let x4 = out_bytes(x3, 13184, 64) in
       let x5 = out_cstr(x4, 16682) in
       let x6 = out_bytes(x5, 13312, 64) in
       let x7 = out_cstr(x6, 17242) in
       let fl = out_flush(x7, 1) in 0) :
      (let b8 = make_shard2(b7, 13704, 13184) in
       let b9 = make_sha_file(b8, 12672, 13184, 16600) in
       let b10 = build_path4(b9, 9600, 8192, 16398, 13704, 12672) in
       let sz = read_small_file(b10, 9600, 262144, 1048576) in
       sz < 0 ?
         (let e = emit_err(b10, 17246, 9600, 17262) in (e >= 0 ? 1 : 1)) :
         (let wr = sz > 0 ? write_all(b10, 1, 262144, sz) : 0 in 0)))));

// ---- cmd_objects: objects <store_dir> ----
effect(mmap, openat, fstat, getdents64, read, write, close)
fn obj_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((wr64(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let bf = rd64(b, 0) + 65 > 131070 ? out_flush(b, 1) : b in
      let b1 = out_bytes(bf, name_off, 64) in
      out_byte(b1, 10)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
   iterate(obj_inner_entry, 512, b));

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? ((wr64(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
  let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = iterate(obj_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
   iterate(obj_outer_entry, 512, b));

effect(mmap, read)
fn pack_skip_step(b:int, _k:int) -> int =
  let rem = buf_u64(b, 2648) in
  (rem <= 0 || buf_u64(b, 2656) != 0) ? b :
  (let chunk = rem > 262144 ? 262144 : rem in
   let got = sys_read(buf_u64(b, 2640), b + 2359296, chunk) in
   got <= 0 ? ((buf_set_u64(b, 2656, 1) & 0) + b) :
   ((buf_set_u64(b, 2648, rem - got) & 0) + b));

effect(mmap, read, write)
fn pack_obj_stream_step(b:int, _i:int) -> int =
  buf_u64(b, 2656) != 0 ? b :
  (let pfd = buf_u64(b, 2640) in
   let h = read_all(b, pfd, 2359296, 12) in
   h < 12 ? ((buf_set_u64(b, 2656, 1) & 0) + b) :
   (let rtype = buf_byte(b, 2359296) in
    let id_len = rd32(b, 2359296 + 4) in
    let data_len = rd32(b, 2359296 + 8) in
    id_len != 64 ? ((buf_set_u64(b, 2656, 1) & 0) + b) :
    (let ig = read_all(b, pfd, 2359296 + 16, 64) in
     ig < 64 ? ((buf_set_u64(b, 2656, 1) & 0) + b) :
     (let b1 = rtype == 79 ?
        (let bf = rd64(b, 0) + 65 > 131070 ? out_flush(b, 1) : b in
         let x1 = out_bytes(bf, 2359296 + 16, 64) in
         out_byte(x1, 10)) : b in
      let z0 = buf_set_u64(b1, 2648, data_len + 32) in
      iterate(pack_skip_step, 1024, b1 + (z0 & 0))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_objects(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17282, 47) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   ensure_store_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
   (let b2 = build_path4(b1, 10624, 8192, 16398, 0, 0) in
    let rfd = sys_openat(-100, b2 + 10624, 720896, 0) in
    rfd < 0 ? 0 :
    (let b3 = out_reset(b2) in
     let z1 = wr64(b3, 2208, rfd) in
     let b4 = iterate(obj_outer_loop, 64, b3) + (z1 & 0) in
     let cl = sys_close(rfd) in
     let pp0 = buf_app_cstr(b4, 10112, 0, 8192, 480) in
     let pp1 = buf_app_u8(b4, 10112, pp0, 47, 480) in
     let zw0 = buf_set_u64(b4, 10112 + pp1, 8319106385751269744) in
     let zw1 = buf_set_u64(b4, 10112 + pp1 + 8, 112) in
     let pfd = openat_ro_nf(b4 + ((zw0 + zw1) & 0), 10112) in
     let b5 = pfd < 0 ? b4 :
       (let hsz = read_all(b4, pfd, 2359296, 16) in
        let bx = (hsz == 16 && memeq_at(b4, 2359296, 18657, 7) != 0 && buf_byte(b4, 2359296 + 7) == 50) ?
          (let rcnt = rd32(b4, 2359296 + 8) in
           let zp = wr64(b4, 2640, pfd) + wr64(b4, 2656, 0) in
           (rcnt > 0) ? (iterate(pack_obj_stream_step, rcnt, b4 + (zp & 0))) : b4) : b4 in
        let pcl = sys_close(pfd) in bx) in
     let fl = out_flush(b5, 1) in
     0)));

