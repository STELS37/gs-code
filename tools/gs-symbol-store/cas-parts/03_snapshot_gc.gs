// ---- cmd_snapshot: snapshot [create|list|verify] <store> [snap_sha] [--json] ----
// Scalar slots: 2448=json_mode, 2480=has_vsha, 2488=snap_list_count, 2496=first, 2504=snap_pos
effect(mmap)
fn snap_arg_step(b:int, i:int) -> int =
  let idx = rd64(b, 2512) + i in
  idx >= cli_argc() ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 16887, 16) != 0 ? ((wr64(b1, 2448, 1) & 0) + b1) :
   (rd64(b1, 2480) == 0 ?
     (let b2 = scopy_at(b1, 14224, 12672, 128) in
      ((wr64(b2, 2480, 1) & 0) + b2)) : b1));

effect(mmap, openat, fstat, getdents64, read, close, write)
fn snap_list_entry(b:int, _k:int) -> int =
  let stop = rd64(b, 2424) in
  let pos = rd64(b, 2416) in
  let n = rd64(b, 2408) in
  (stop != 0 || pos >= n) ? ((wr64(b, 2424, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = wr64(b, 2416, pos + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0 &&
    slen_at(b, name_off, 80) == 69 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = rd64(b, 2448) != 0 ?
        (let x0 = rd64(b, 2496) == 0 ? out_byte(b, 44) : b in
         let z1 = wr64(x0, 2496, 0) in
         let x1 = (z1 & 0) + (out_byte(x0, 34)) in
         let x2 = out_bytes(x1, name_off, 64) in
         out_byte(x2, 34)) :
        (let x1 = out_bytes(b, name_off, 64) in
         out_byte(x1, 10)) in
      ((wr64(b1, 2488, rd64(b1, 2488) + 1) & 0) + b1)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn snap_list_loop(b:int, _k:int) -> int =
  let n = sys_getdents64(rd64(b, 2400), b + 32768, 16384) in
  n <= 0 ? b :
  (let z = wr64(b, 2408, n) + wr64(b, 2416, 0) + wr64(b, 2424, 0) in
   iterate(snap_list_entry, 512, b));

effect(mmap)
fn snap_emit_step(b:int, i:int) -> int =
  let err = rd64(b, 2384) in
  err != 0 ? b :
  (let ent = 6553600 + i * 320 in
   let p = rd64(b, 2504) in
   let nlen = slen_at(b, ent + 144, 160) in
   let need = nlen + 1 + 64 + 1 + 64 + 1 in
   p + need > 1048575 ? ((wr64(b, 2384, -1) & 0) + b) :
   (let p0 = buf_app_bytes(b, 1310720, p, ent + 144, nlen, 1048575) in
    let p1 = buf_app_u8(b, 1310720, p0, 9, 1048575) in
    let p2 = buf_app_bytes(b, 1310720, p1, ent, 64, 1048575) in
    let p3 = buf_app_u8(b, 1310720, p2, 9, 1048575) in
    let p4 = buf_app_bytes(b, 1310720, p3, ent + 72, 64, 1048575) in
    let p5 = buf_app_u8(b, 1310720, p4, 10, 1048575) in
    ((wr64(b, 2504, p5) & 0) + b)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_list(b:int) -> int =
  let dfd = sys_openat(-100, b + 11648, 720896, 0) in
  dfd < 0 ? (let e = emit_err(b, 17330, 11648, 17341) in (e >= 0 ? 1 : 1)) :
  (let bo = out_reset(b) in
   let b1 = rd64(bo, 2448) != 0 ? out_cstr(bo, 17358) : bo in
   let z0 = wr64(b1, 2400, dfd) + wr64(b1, 2488, 0) + wr64(b1, 2496, 1) in
   let b2 = iterate(snap_list_loop, 64, b1) + (z0 & 0) in
   let cl = sys_close(dfd) in
   let b3 = (cl >= -999999999 && rd64(b2, 2448) != 0) ?
     (let x1 = out_cstr(b2, 16834) in
      let x2 = out_i64(x1, rd64(b2, 2488)) in
      out_cstr(x2, 16845)) : b2 in
   let fl = out_flush(b3, 1) in fl >= -999999999 ? 0 : 0);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_verify(b:int) -> int =
  let has_v = rd64(b, 2480) in
  (has_v == 0 || is_hex64_at(b, 14224, slen_at(b, 14224, 128)) == 0) ?
    (let e = emit_err(b, 17373, has_v != 0 ? 14224 : 17387, 17388) in (e >= 0 ? 2 : 2)) :
  (let b1 = make_sha_file(b, 12672, 14224, 16865) in
   let b2 = build_path4(b1, 10112, 8192, 16418, 12672, 0) in
   let sz = read_small_file(b2, 10112, 1310720, 1048575) in
   sz < 0 ? (let e = emit_err(b2, 17410, 14224, 17425) in (e >= 0 ? 1 : 1)) :
   (let b3 = sha256_hex_at(b2, 1310720, sz, 14096) in
    memeq_at(b3, 14096, 14224, 64) == 0 ?
      (let e = emit_err(b3, 17443, 14224, 17458) in (e >= 0 ? 1 : 1)) :
    (pin_snapshot_file(b3, 10112, 1, 8192) != 0 ?
      (let e = emit_err(b3, 17483, 14224, 17503) in (e >= 0 ? 1 : 1)) :
     (let syms = rd64(b3, 2344) in
      let bo = out_reset(b3) in
      let bo1 = rd64(bo, 2448) != 0 ?
        (let x1 = out_cstr(bo, 17533) in
         let x2 = out_bytes(x1, 14224, 64) in
         let x3 = out_cstr(x2, 17561) in
         let x4 = out_i64(x3, syms) in
         out_cstr(x4, 16845)) :
        (let x1 = out_cstr(bo, 17574) in
         let x2 = out_bytes(x1, 14224, 64) in
         let x3 = out_cstr(x2, 17613) in
         let x4 = out_i64(x3, syms) in
         out_byte(x4, 10)) in
      let fl = out_flush(bo1, 1) in fl >= -999999999 ? 0 : 0))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot_create(b:int) -> int =
  collect_refs(b, 8192) != 0 ?
    (let e = emit_err(b, 17623, 8192, 17635) in (e >= 0 ? 1 : 1)) :
  (let b1 = sort_refs_by_name(b) in
   let cnt = rd64(b1, 2176) in
   let z0 = wr64(b1, 2504, 0) + wr64(b1, 2384, 0) in
   let b2 = (z0 & 0) + ((cnt > 0) ? (iterate(snap_emit_step, cnt, b1)) : (b1)) in
   rd64(b2, 2384) != 0 ?
     (let e = emit_err(b2, 17663, 8192, 17679) in (e >= 0 ? 1 : 1)) :
   (let slen = rd64(b2, 2504) in
    let b3 = sha256_hex_at(b2, 1310720, slen, 14096) in
    let b4 = make_sha_file(b3, 12672, 14096, 16865) in
    let b5 = build_path4(b4, 10112, 8192, 16418, 12672, 0) in
    let ex = openat_ro_nf(b5, 10112) in
    let wr_rc = ex >= 0 ?
      (let c0 = sys_close(ex) in (c0 >= -999999999 ? 0 : 0)) :
      write_file_atomic(b5, 11648, 10112, 1310720, slen, 1) in
    wr_rc != 0 ?
      (let e = emit_err(b5, 17701, 10112, 16479) in (e >= 0 ? 1 : 1)) :
    (let bo = out_reset(b5) in
     let bo1 = rd64(bo, 2448) != 0 ?
       (let x1 = out_cstr(bo, 17533) in
        let x2 = out_bytes(x1, 14096, 64) in
        let x3 = out_cstr(x2, 17561) in
        let x4 = out_i64(x3, cnt) in
        let x5 = out_cstr(x4, 17714) in
        let x6 = out_i64(x5, slen) in
        out_cstr(x6, 16845)) :
       (let x1 = out_cstr(bo, 17724) in
        let x2 = out_bytes(x1, 14096, 64) in
        let x3 = out_cstr(x2, 17613) in
        let x4 = out_i64(x3, cnt) in
        let x5 = out_cstr(x4, 17756) in
        let x6 = out_i64(x5, slen) in
        out_byte(x6, 10)) in
     let fl = out_flush(bo1, 1) in fl >= -999999999 ? 0 : 0)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_snapshot(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17764, 85) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 12672) in
   let is_mode = (seq_at(b1, 12672, 17850, 16) != 0 ||
                  seq_at(b1, 12672, 17857, 16) != 0 ||
                  seq_at(b1, 12672, 17862, 16) != 0) ? 1 : 0 in
   let mode_off = is_mode != 0 ? 12672 : 17850 in
   let b2 = scopy_at(b1, 8704, mode_off, 32) in
   let idx = is_mode != 0 ? 3 : 2 in
   idx >= cli_argc() ?
     (let e = emit_err(b2, 17869, 17880, 17889) in (e >= 0 ? 2 : 2)) :
   (let b3 = copy_argv(b2, idx, 8192) in
    let z0 = wr64(b3, 2448, 0) + wr64(b3, 2480, 0) + wr64(b3, 2512, idx + 1) in
    let nrem = cli_argc() - (idx + 1) in
    let b4 = (z0 & 0) + ((nrem > 0) ? (iterate(snap_arg_step, nrem, b3)) : (b3)) in
    ensure_store_dirs(b4, 8192) != 0 ?
      (let e = emit_err(b4, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    (let b5 = build_path4(b4, 11648, 8192, 16418, 0, 0) in
     seq_at(b5, 8704, 17857, 16) != 0 ? cmd_snapshot_list(b5) :
     (seq_at(b5, 8704, 17862, 16) != 0 ? cmd_snapshot_verify(b5) : cmd_snapshot_create(b5)))));

// ---- cmd_gc: gc <store> [--dry-run] [--ignore-snapshots] [--json] ----
// Scalar slots: 2448=json, 2520=dry_run, 2528=ignore_snaps, 2536=parse_err
//               2544=scanned, 2552=live_found, 2560=deleted, 2568=freed_bytes, 2576=shard_dirty
effect(mmap)
fn gc_flag_step(b:int, i:int) -> int =
  let idx = 3 + i in
  (rd64(b, 2536) != 0 || idx >= cli_argc()) ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17907, 16) != 0 ? ((wr64(b1, 2520, 1) & 0) + b1) :
   (seq_at(b1, 12672, 17917, 32) != 0 ? ((wr64(b1, 2528, 1) & 0) + b1) :
    (seq_at(b1, 12672, 16887, 16) != 0 ? ((wr64(b1, 2448, 1) & 0) + b1) :
     (let e = emit_err(b1, 17936, 12672, 17947) in
      ((wr64(e, 2536, 2) & 0) + e)))));

effect(mmap)
fn gc_pin_refs_step(b:int, i:int) -> int =
  rd64(b, 2536) != 0 ? b :
  (let ent = 6553600 + i * 320 in
   live_sha_add(b, ent) < 0 ? ((wr64(b, 2536, 1) & 0) + b) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2) ? ((wr64(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let z1 = wr64(b, 2544, rd64(b, 2544) + 1) in
      let b1 = (z1 & 0) + (copy_bytes(b, 14096, name_off, 64)) in
      let z2 = buf_set_byte(b1, 14096 + 64, 0) in
      (z2 != 999999999 && live_sha_contains(b1, 14096) != 0) ?
        ((wr64(b1, 2552, rd64(b1, 2552) + 1) & 0) + b1) :
        (let b2 = build_path4(b1, 10112, 11136, name_off, 0, 0) in
         let ofd = openat_ro_nf(b2, 10112) in
         let sz = ofd >= 0 ?
           (let s = fstat_size(b2, ofd) in let c0 = sys_close(ofd) in (c0 >= -999999999 && s >= 0 ? s : 0)) : 0 in
         rd64(b2, 2520) != 0 ?
           (let z3 = wr64(b2, 2560, rd64(b2, 2560) + 1) + wr64(b2, 2568, rd64(b2, 2568) + sz) in
            b2) :
           (sys_unlink(b2 + 10112) == 0 ?
             (let z4 = wr64(b2, 2560, rd64(b2, 2560) + 1) + wr64(b2, 2568, rd64(b2, 2568) + sz) + wr64(b2, 2576, 1) in
              b2) : b2))) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_inner_loop(b:int, _k:int) -> int =
  let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
  n2 <= 0 ? b :
  (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
   iterate(gc_inner_entry, 512, b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1) ? ((wr64(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) + wr64(b1, 2576, 0) in
       let b2 = iterate(gc_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       (cl >= -999999999 && rd64(b2, 2576) != 0) ? fsync_dir(b2, 11136) : b2)) : b);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, close)
fn gc_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
   iterate(gc_outer_entry, 512, b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_gc(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17987, 80) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let z0 = wr64(b1, 2448, 0) + wr64(b1, 2520, 0) + wr64(b1, 2528, 0) + wr64(b1, 2536, 0) +
            wr64(b1, 2184, 0) + wr64(b1, 2392, 0) +
            wr64(b1, 2544, 0) + wr64(b1, 2552, 0) + wr64(b1, 2560, 0) + wr64(b1, 2568, 0) in
   let nflags = cli_argc() - 3 in
   let b2 = (z0 & 0) + ((nflags > 0) ? (iterate(gc_flag_step, nflags, b1)) : (b1)) in
   rd64(b2, 2536) != 0 ? rd64(b2, 2536) :
   (ensure_store_dirs(b2, 8192) != 0 ?
     (let e = emit_err(b2, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    (collect_refs(b2, 8192) != 0 ?
      (let e = emit_err(b2, 17623, 8192, 17635) in (e >= 0 ? 1 : 1)) :
     (let rcnt = rd64(b2, 2176) in
      let b3 = rcnt > 0 ? iterate(gc_pin_refs_step, rcnt, b2) : b2 in
      rd64(b3, 2536) != 0 ?
        (let e = emit_err(b3, 18068, 8192, 18079) in (e >= 0 ? 1 : 1)) :
      ((rd64(b3, 2528) == 0 && pin_all_snapshots(b3, 8192) != 0) ?
        (let e = emit_err(b3, 18100, 8192, 18111) in (e >= 0 ? 1 : 1)) :
       (let b4 = build_path4(b3, 10624, 8192, 16398, 0, 0) in
        let rfd = sys_openat(-100, b4 + 10624, 720896, 0) in
        rfd < 0 ? (let e = emit_err(b4, 18137, 10624, 17341) in (e >= 0 ? 1 : 1)) :
        (let z1 = wr64(b4, 2208, rfd) in
         let b5 = iterate(gc_outer_loop, 64, b4) + (z1 & 0) in
         let cl = sys_close(rfd) in
         let bo = cl >= -999999999 ? out_reset(b5) : out_reset(b5) in
         let bo1 = rd64(bo, 2448) != 0 ?
           (let x1 = out_cstr(bo, 18147) in
            let x2 = out_i64(x1, rd64(bo, 2552)) in
            let x3 = out_cstr(x2, 18170) in
            let x4 = out_i64(x3, rd64(bo, 2184)) in
            let x5 = out_cstr(x4, 18181) in
            let x6 = out_i64(x5, rd64(bo, 2392)) in
            let x7 = out_cstr(x6, 18195) in
            let x8 = out_i64(x7, rd64(bo, 2544)) in
            let x9 = out_cstr(x8, 18207) in
            let x10 = out_i64(x9, rd64(bo, 2560)) in
            let x11 = out_cstr(x10, 18219) in
            let x12 = out_i64(x11, rd64(bo, 2568)) in
            let x13 = out_cstr(x12, 18235) in
            let x14 = out_cstr(x13, rd64(bo, 2520) != 0 ? 18247 : 18252) in
            out_cstr(x14, 16845)) :
           (let x1 = out_cstr(bo, 18258) in
            let x2 = out_i64(x1, rd64(bo, 2552)) in
            let x3 = out_cstr(x2, 18282) in
            let x4 = out_i64(x3, rd64(bo, 2184)) in
            let x5 = out_cstr(x4, 18291) in
            let x6 = out_i64(x5, rd64(bo, 2392)) in
            let x7 = out_cstr(x6, 18303) in
            let x8 = out_i64(x7, rd64(bo, 2544)) in
            let x9 = out_cstr(x8, 18313) in
            let x10 = out_i64(x9, rd64(bo, 2560)) in
            let x11 = out_cstr(x10, 18323) in
            let x12 = out_i64(x11, rd64(bo, 2568)) in
            let x13 = out_cstr(x12, 18337) in
            let x14 = out_i64(x13, rd64(bo, 2520)) in
            out_cstr(x14, 18347)) in
         let fl = out_flush(bo1, 1) in fl >= -999999999 ? 0 : 0)))))));

