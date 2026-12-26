// ---- cmd_put: put <store> <symbol> <file|-> [--expect-sha256 <hex|NONE>] [--json] ----
// Uses arg0=2048.. -> actually CLI args are copied into 4096 + idx*512
// Scalar slots: 2448=json_mode, 2456=expect_off, 2464=parse_err, 2472=skip_next
effect(mmap)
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
     rc >= -999999999 ? 2 : 2) :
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
         (let c0 = sys_close(fd) in let e = emit_err(b4, 17014, 8960, 17077) in (c0 >= -999999999 && e >= 0 ? 1 : 1)) :
       (sz > 1048576 ?
         (let c0 = sys_close(fd) in let e = emit_err(b4, 17090, 8960, 17103) in (c0 >= -999999999 && e >= 0 ? 1 : 1)) :
        (let got = sz > 0 ? read_all(b4, fd, 262144, sz) : 0 in
         let c0 = sys_close(fd) in
         (got < 0 && c0 >= -999999999) ?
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
     rc >= -999999999 ? 2 : 2) :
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
      let fl = out_flush(bo2, 1) in fl >= -999999999 ? 0 : 0) :
    (rd64(b7, 2448) != 0 ?
      (let bo = out_reset(b7) in
       let x1 = out_cstr(bo, 16796) in
       let x2 = out_cstr(x1, 13440) in
       let x3 = out_cstr(x2, 16669) in
       let x4 = out_bytes(x3, 13184, 64) in
       let x5 = out_cstr(x4, 16682) in
       let x6 = out_bytes(x5, 13312, 64) in
       let x7 = out_cstr(x6, 17242) in
       let fl = out_flush(x7, 1) in fl >= -999999999 ? 0 : 0) :
      (let b8 = make_shard2(b7, 13704, 13184) in
       let b9 = make_sha_file(b8, 12672, 13184, 16600) in
       let b10 = build_path4(b9, 9600, 8192, 16398, 13704, 12672) in
       let sz = read_small_file(b10, 9600, 262144, 1048576) in
       sz < 0 ?
         (let e = emit_err(b10, 17246, 9600, 17262) in (e >= 0 ? 1 : 1)) :
         (let wr = sz > 0 ? write_all(b10, 1, 262144, sz) : 0 in wr >= -999999999 ? 0 : 0)))));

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
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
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
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = iterate(obj_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       cl >= -999999999 ? b2 : b2)) : b);

effect(mmap, openat, fstat, getdents64, read, close, write)
fn obj_outer_loop(b:int, _k:int) -> int =
  let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
  n1 <= 0 ? b :
  (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
   iterate(obj_outer_entry, 512, b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_objects(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 17282, 47) in
     rc >= -999999999 ? 2 : 2) :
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
     let fl = (cl >= -999999999) ? out_flush(b4, 1) : b4 in
     fl >= -999999999 ? 0 : 0)));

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

// ---- cmd_export: export <store_dir> <bundle_file> [--have-file <path>] [--snapshot <sha>] [--json] ----
// Scalar slots: 2448=json, 2464=parse_err, 2472=skip_next, 2584=has_have, 2592=has_snap,
//               2600=rec_count, 2608=obj_count, 2616=obj_skipped, 2624=ref_count, 2632=snap_count, 2640=err
// Paths: 8192=store, 8704=bundle_path, 8960=have_path, 9472=snap_only
effect(mmap)
fn exp_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  (rd64(b, 2464) != 0 || idx >= cli_argc()) ? b :
  (rd64(b, 2472) != 0 ? ((wr64(b, 2472, 0) & 0) + b) :
   (let b1 = copy_argv(b, idx, 12672) in
    (seq_at(b1, 12672, 18361, 16) != 0 && idx + 1 < cli_argc()) ?
      (let b2 = copy_argv(b1, idx + 1, 8960) in
       wr64(b2, 2584, 1) + ((wr64(b2, 2472, 1) & 0) + b2)) :
    ((seq_at(b1, 12672, 18373, 16) != 0 && idx + 1 < cli_argc()) ?
      (let b2 = copy_argv(b1, idx + 1, 9472) in
       wr64(b2, 2592, 1) + ((wr64(b2, 2472, 1) & 0) + b2)) :
     (seq_at(b1, 12672, 16887, 16) != 0 ?
       ((wr64(b1, 2448, 1) & 0) + b1) :
       (let e = emit_err(b1, 17936, 12672, 18384) in
        ((wr64(e, 2464, 2) & 0) + e))))));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2 || rd64(b, 2640) != 0) ? ((wr64(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = copy_bytes(b, 14096, name_off, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      (z1 != 999999999 && live_sha_contains(b1, 14096) != 0) ?
        ((wr64(b1, 2616, rd64(b1, 2616) + 1) & 0) + b1) :
        (let b2 = build_path4(b1, 10112, 11136, name_off, 0, 0) in
         let bsz = read_small_file(b2, 10112, 262144, 1048576) in
         bsz < 0 ?
           (let e = emit_err(b2, 18418, 10112, 18429) in
            ((wr64(e, 2640, 1) & 0) + e)) :
         (bundle_append_rec(b2, 79, 14096, 64, 262144, bsz) != 0 ?
           (let e = emit_err(b2, 18451, 8704, 18465) in
            ((wr64(e, 2640, 1) & 0) + e)) :
           (wr64(b2, 2608, rd64(b2, 2608) + 1) + ((wr64(b2, 2600, rd64(b2, 2600) + 1) & 0) + b2))))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_inner_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? b :
   (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
    iterate(exp_obj_inner_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || rd64(b, 2640) != 0) ? ((wr64(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = iterate(exp_obj_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       cl >= -999999999 ? b2 : b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_outer_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
    iterate(exp_obj_outer_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2 || rd64(b, 2640) != 0) ? ((wr64(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = copy_bytes(b, 14096, name_off, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      let b2 = (z1 & 0) + (build_path4(b1, 10112, 11136, name_off, 0, 0)) in
      let rsz = read_small_file(b2, 10112, 14352, 1024) in
      rsz < 0 ?
        (let e = emit_err(b2, 18491, 10112, 18429) in
         ((wr64(e, 2640, 1) & 0) + e)) :
      (bundle_append_rec(b2, 82, 14096, 64, 14352, rsz) != 0 ?
        (let e = emit_err(b2, 18451, 8704, 18465) in
         ((wr64(e, 2640, 1) & 0) + e)) :
        (wr64(b2, 2624, rd64(b2, 2624) + 1) + ((wr64(b2, 2600, rd64(b2, 2600) + 1) & 0) + b2)))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_inner_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? b :
   (let z = wr64(b, 2240, n2) + wr64(b, 2248, 0) + wr64(b, 2264, 0) in
    iterate(exp_ref_inner_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_outer_entry(b:int, _k:int) -> int =
  let stop1 = rd64(b, 2256) in
  let pos1 = rd64(b, 2224) in
  let n1 = rd64(b, 2216) in
  (stop1 != 0 || pos1 >= n1 || rd64(b, 2640) != 0) ? ((wr64(b, 2256, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos1 + 16) in
   let name_off = 32768 + pos1 + 19 in
   let z0 = wr64(b, 2224, pos1 + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) in
       let b2 = iterate(exp_ref_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       cl >= -999999999 ? b2 : b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_outer_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? b :
   (let z = wr64(b, 2216, n1) + wr64(b, 2224, 0) + wr64(b, 2256, 0) in
    iterate(exp_ref_outer_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_snap_entry(b:int, _k:int) -> int =
  let stop = rd64(b, 2424) in
  let pos = rd64(b, 2416) in
  let n = rd64(b, 2408) in
  (stop != 0 || pos >= n || rd64(b, 2640) != 0) ? ((wr64(b, 2424, 1) & 0) + b) :
  (let reclen = rd16(b, 32768 + pos + 16) in
   let name_off = 32768 + pos + 19 in
   let z0 = wr64(b, 2416, pos + reclen) in
   (z0 != 999999999 && buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0 &&
    slen_at(b, name_off, 80) == 69 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = copy_bytes(b, 14096, name_off, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      let b2 = (z1 & 0) + (build_path4(b1, 10112, 11648, name_off, 0, 0)) in
      let ssz = read_small_file(b2, 10112, 1310720, 1048576) in
      ssz < 0 ?
        (let e = emit_err(b2, 18502, 10112, 18429) in
         ((wr64(e, 2640, 1) & 0) + e)) :
      (bundle_append_rec(b2, 83, 14096, 64, 1310720, ssz) != 0 ?
        (let e = emit_err(b2, 18451, 8704, 18465) in
         ((wr64(e, 2640, 1) & 0) + e)) :
        (wr64(b2, 2632, rd64(b2, 2632) + 1) + ((wr64(b2, 2600, rd64(b2, 2600) + 1) & 0) + b2)))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_snap_loop(b:int, _k:int) -> int =
  rd64(b, 2640) != 0 ? b :
  (let n = sys_getdents64(rd64(b, 2400), b + 32768, 16384) in
   n <= 0 ? b :
   (let z = wr64(b, 2408, n) + wr64(b, 2416, 0) + wr64(b, 2424, 0) in
    iterate(exp_snap_entry, 512, b)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_export(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 18514, 109) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = wr64(b2, 2448, 0) + wr64(b2, 2464, 0) + wr64(b2, 2472, 0) +
            wr64(b2, 2584, 0) + wr64(b2, 2592, 0) +
            wr64(b2, 2600, 0) + wr64(b2, 2608, 0) + wr64(b2, 2616, 0) +
            wr64(b2, 2624, 0) + wr64(b2, 2632, 0) + wr64(b2, 2640, 0) +
            wr64(b2, 2184, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 & 0) + ((nflags > 0) ? (iterate(exp_flag_step, nflags, b2)) : (b2)) in
   rd64(b3, 2464) != 0 ? rd64(b3, 2464) :
   (ensure_store_dirs(b3, 8192) != 0 ?
     (let e = emit_err(b3, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
    ((rd64(b3, 2584) != 0 && load_have_file(b3, 8960) < 0) ?
      (let e = emit_err(b3, 18624, 8960, 18636) in (e >= 0 ? 1 : 1)) :
     // Init bundle header: "GSSR0001" + 8 zero bytes at G_BUNDLE(2359296)
     (let bh = copy_bytes(b3, 2359296, 18657, 8) in
      let bz = wr64(bh, 2359296 + 8, 0) + wr64(bh, 2440, 16) in
      // 1. objects
      let bo1 = (bz & 0) + (build_path4(bh, 10624, 8192, 16398, 0, 0)) in
      let rfd1 = sys_openat(-100, bo1 + 10624, 720896, 0) in
      let bo2 = rfd1 >= 0 ?
        (let zz = wr64(bo1, 2208, rfd1) in
         let bx = iterate(exp_obj_outer_loop, 64, bo1) + (zz & 0) in
         let c1 = sys_close(rfd1) in c1 >= -999999999 ? bx : bx) : bo1 in
      rd64(bo2, 2640) != 0 ? 1 :
      // 2. refs
      (let br1 = build_path4(bo2, 10624, 8192, 16406, 0, 0) in
       let rfd2 = sys_openat(-100, br1 + 10624, 720896, 0) in
       let br2 = rfd2 >= 0 ?
         (let zz = wr64(br1, 2208, rfd2) in
          let bx = iterate(exp_ref_outer_loop, 64, br1) + (zz & 0) in
          let c2 = sys_close(rfd2) in c2 >= -999999999 ? bx : bx) : br1 in
       rd64(br2, 2640) != 0 ? 1 :
       // 3. snapshots
       (let bs1 = build_path4(br2, 11648, 8192, 16418, 0, 0) in
        let bs2 = rd64(bs1, 2592) != 0 ?
          (is_hex64_at(bs1, 9472, slen_at(bs1, 9472, 128)) == 0 ?
             (let e = emit_err(bs1, 17373, 9472, 17388) in
              ((wr64(e, 2640, 2) & 0) + e)) :
           (let bx = make_sha_file(bs1, 12672, 9472, 16865) in
            let by = build_path4(bx, 10112, 11648, 12672, 0, 0) in
            let ssz = read_small_file(by, 10112, 1310720, 1048576) in
            ssz < 0 ?
              (let e = emit_err(by, 17410, 9472, 17425) in
               ((wr64(e, 2640, 1) & 0) + e)) :
            (bundle_append_rec(by, 83, 9472, 64, 1310720, ssz) != 0 ?
              (let e = emit_err(by, 18451, 8704, 18465) in
               ((wr64(e, 2640, 1) & 0) + e)) :
              (wr64(by, 2632, rd64(by, 2632) + 1) + ((wr64(by, 2600, rd64(by, 2600) + 1) & 0) + by))))) :
          (let dfd = sys_openat(-100, bs1 + 11648, 720896, 0) in
           dfd >= 0 ?
             (let zz = wr64(bs1, 2400, dfd) in
              let bx = iterate(exp_snap_loop, 64, bs1) + (zz & 0) in
              let c3 = sys_close(dfd) in c3 >= -999999999 ? bx : bx) : bs1) in
        rd64(bs2, 2640) != 0 ? rd64(bs2, 2640) :
        (let rcnt = rd64(bs2, 2600) in
         let bpos = rd64(bs2, 2440) in
         let zw = wr32(bs2, 2359296 + 8, rcnt) in
         let bt = (zw & 0) + (sha256_raw_at(bs2, 2359296, bpos, 14032)) in
         let bt1 = copy_bytes(bt, 2359296 + bpos, 14032, 32) in
         let bt2 = hex_encode32(bt1, 14032, 14096) in
         let total_len = bpos + 32 in
         write_file_atomic(bt2, 0, 8704, 2359296, total_len, 0) != 0 ?
           (let e = emit_err(bt2, 18666, 8704, 16479) in (e >= 0 ? 1 : 1)) :
         (let bo = out_reset(bt2) in
          let bo_f = rd64(bo, 2448) != 0 ?
            (let x1 = out_cstr(bo, 18681) in
             let x2 = out_i64(x1, rd64(bo, 2608)) in
             let x3 = out_cstr(x2, 18707) in
             let x4 = out_i64(x3, rd64(bo, 2616)) in
             let x5 = out_cstr(x4, 18719) in
             let x6 = out_i64(x5, rd64(bo, 2624)) in
             let x7 = out_cstr(x6, 18181) in
             let x8 = out_i64(x7, rd64(bo, 2632)) in
             let x9 = out_cstr(x8, 17714) in
             let x10 = out_i64(x9, total_len) in
             let x11 = out_cstr(x10, 18728) in
             let x12 = out_bytes(x11, 14096, 64) in
             out_cstr(x12, 18747)) :
            (let x1 = out_cstr(bo, 18768) in
             let x2 = out_i64(x1, rd64(bo, 2608)) in
             let x3 = out_cstr(x2, 18799) in
             let x4 = out_i64(x3, rd64(bo, 2616)) in
             let x5 = out_cstr(x4, 18809) in
             let x6 = out_i64(x5, rd64(bo, 2624)) in
             let x7 = out_cstr(x6, 18291) in
             let x8 = out_i64(x7, rd64(bo, 2632)) in
             let x9 = out_cstr(x8, 17756) in
             let x10 = out_i64(x9, total_len) in
             let x11 = out_cstr(x10, 18816) in
             let x12 = out_bytes(x11, 14096, 64) in
             out_byte(x12, 10)) in
          let fl = out_flush(bo_f, 1) in fl >= -999999999 ? 0 : 0))))))));

// ---- cmd_import: import <store_dir> <bundle_file> [--dry-run] [--json] ----
// Scalar slots: 2448=json, 2464=parse_err, 2520=dry_run, 2648=payload_len, 2656=rec_count,
//               2664=bp, 2672=ierr, 2680=obj_new, 2688=obj_dup, 2696=snap_new, 2704=ref_swapped, 2712=phase
effect(mmap)
fn imp_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  (rd64(b, 2464) != 0 || idx >= cli_argc()) ? b :
  (let b1 = copy_argv(b, idx, 12672) in
   seq_at(b1, 12672, 17907, 16) != 0 ? ((wr64(b1, 2520, 1) & 0) + b1) :
   (seq_at(b1, 12672, 16887, 16) != 0 ? ((wr64(b1, 2448, 1) & 0) + b1) :
    (let e = emit_err(b1, 17936, 12672, 18825) in
     ((wr64(e, 2464, 2) & 0) + e))));

effect(mmap, write)
fn imp_val_step(b:int, _i:int) -> int =
  rd64(b, 2672) != 0 ? b :
  (let p = rd64(b, 2664) in
   let plen = rd64(b, 2648) in
   p + 12 > plen ?
     (let e = emit_err(b, 18846, 8704, 18863) in
      ((wr64(e, 2672, 3) & 0) + e)) :
   (let base = 2359296 + p in
    let rtype = buf_byte(b, base) in
    let id_len = rd32(b, base + 4) in
    let data_len = rd32(b, base + 8) in
    let p2 = p + 12 in
    (id_len != 64 || p2 + id_len + data_len + 32 > plen) ?
      (let e = emit_err(b, 18846, 8704, 18884) in
       ((wr64(e, 2672, 3) & 0) + e)) :
    (let id_off = 2359296 + p2 in
     is_hex64_at(b, id_off, 64) == 0 ?
       (let e = emit_err(b, 18846, 8704, 18906) in
        ((wr64(e, 2672, 3) & 0) + e)) :
     (let data_off = id_off + id_len in
      let dig_off = data_off + data_len in
      let b1 = sha256_raw_at(b, data_off, data_len, 14032) in
      memeq_at(b1, 14032, dig_off, 32) == 0 ?
        (let e = emit_err(b1, 18846, 8704, 18924) in
         ((wr64(e, 2672, 3) & 0) + e)) :
      ((rtype == 79 || rtype == 83) ?
        (let b2 = hex_encode32(b1, 14032, 14096) in
         memeq_at(b2, 14096, id_off, 64) == 0 ?
           (let e = emit_err(b2, 18846, 8704, 18947) in
            ((wr64(e, 2672, 3) & 0) + e)) :
           ((wr64(b2, 2664, p2 + id_len + data_len + 32) & 0) + b2)) :
       (rtype != 82 ?
         (let e = emit_err(b1, 18846, 8704, 18967) in
          ((wr64(e, 2672, 3) & 0) + e)) :
         ((wr64(b1, 2664, p2 + id_len + data_len + 32) & 0) + b1)))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn imp_apply_step(b:int, _i:int) -> int =
  rd64(b, 2672) != 0 ? b :
  (let p = rd64(b, 2664) in
   let base = 2359296 + p in
   let rtype = buf_byte(b, base) in
   let id_len = rd32(b, base + 4) in
   let data_len = rd32(b, base + 8) in
   let p2 = p + 12 in
   let b0 = copy_bytes(b, 14096, 2359296 + p2, 64) in
   let z0 = buf_set_byte(b0, 14096 + 64, 0) + wr64(b0, 2664, p2 + id_len + data_len + 32) in
   let data_off = 2359296 + p2 + id_len in
   let phase = rd64(b0, 2712) in
   let dry = rd64(b0, 2520) in
   (z0 != 999999999 && phase == 0 && rtype == 79) ?
     (dry != 0 ? ((wr64(b0, 2680, rd64(b0, 2680) + 1) & 0) + b0) :
      (let b1 = make_shard2(b0, 13704, 14096) in
       let b2 = build_path4(b1, 10624, 8192, 16398, 13704, 0) in
       let b3 = make_sha_file(b2, 12672, 14096, 16600) in
       let b4 = build_path4(b3, 10112, 10624, 12672, 0, 0) in
       mkdir_ok(b4, 10624) != 0 ?
         (let e = emit_err(b4, 16465, 10624, 18987) in ((wr64(e, 2672, 1) & 0) + e)) :
       (let ex = openat_ro_nf(b4, 10112) in
        ex >= 0 ?
          (let c0 = sys_close(ex) in (c0 >= -999999999 && wr64(b4, 2688, rd64(b4, 2688) + 1) != 999999999) ? b4 : b4) :
          (write_file_atomic(b4, 10624, 10112, data_off, data_len, 1) != 0 ?
            (let e = emit_err(b4, 16605, 10112, 16479) in ((wr64(e, 2672, 1) & 0) + e)) :
            ((wr64(b4, 2680, rd64(b4, 2680) + 1) & 0) + b4))))) :
   ((phase == 0 && rtype == 83) ?
     (dry != 0 ? ((wr64(b0, 2696, rd64(b0, 2696) + 1) & 0) + b0) :
      (let b1 = build_path4(b0, 11648, 8192, 16418, 0, 0) in
       let b2 = make_sha_file(b1, 12672, 14096, 16865) in
       let b3 = build_path4(b2, 10112, 11648, 12672, 0, 0) in
       let ex = openat_ro_nf(b3, 10112) in
       ex >= 0 ?
         (let c0 = sys_close(ex) in c0 >= -999999999 ? b3 : b3) :
         (write_file_atomic(b3, 11648, 10112, data_off, data_len, 1) != 0 ?
           (let e = emit_err(b3, 17701, 10112, 16479) in ((wr64(e, 2672, 1) & 0) + e)) :
           ((wr64(b3, 2696, rd64(b3, 2696) + 1) & 0) + b3)))) :
   ((phase == 1 && rtype == 82) ?
     (dry != 0 ? ((wr64(b0, 2704, rd64(b0, 2704) + 1) & 0) + b0) :
      (let b1 = make_shard2(b0, 13696, 14096) in
       let b2 = build_path4(b1, 11136, 8192, 16406, 13696, 0) in
       let b3 = make_sha_file(b2, 12672, 14096, 16551) in
       let b4 = build_path4(b3, 10112, 11136, 12672, 0, 0) in
       mkdir_ok(b4, 11136) != 0 ?
         (let e = emit_err(b4, 16465, 11136, 18987) in ((wr64(e, 2672, 1) & 0) + e)) :
       (write_file_atomic(b4, 11136, 10112, data_off, data_len, 1) != 0 ?
         (let e = emit_err(b4, 16617, 10112, 16479) in ((wr64(e, 2672, 1) & 0) + e)) :
         ((wr64(b4, 2704, rd64(b4, 2704) + 1) & 0) + b4)))) : b0)));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_import(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 18999, 81) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = wr64(b2, 2448, 0) + wr64(b2, 2464, 0) + wr64(b2, 2520, 0) +
            wr64(b2, 2672, 0) + wr64(b2, 2680, 0) + wr64(b2, 2688, 0) +
            wr64(b2, 2696, 0) + wr64(b2, 2704, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 & 0) + ((nflags > 0) ? (iterate(imp_flag_step, nflags, b2)) : (b2)) in
   rd64(b3, 2464) != 0 ? rd64(b3, 2464) :
   (let total_len = read_small_file(b3, 8704, 2359296, 4194304) in
    total_len < 0 ? (let e = emit_err(b3, 19081, 8704, 19095) in (e >= 0 ? 1 : 1)) :
    ((total_len < 48 || memeq_at(b3, 2359296, 18657, 8) == 0) ?
      (let e = emit_err(b3, 18846, 8704, 19122) in (e >= 0 ? 3 : 3)) :
     (let plen = total_len - 32 in
      let b4 = sha256_raw_at(b3, 2359296, plen, 14032) in
      memeq_at(b4, 14032, 2359296 + plen, 32) == 0 ?
        (let e = emit_err(b4, 18846, 8704, 19145) in (e >= 0 ? 3 : 3)) :
      (let rcnt = rd32(b4, 2359296 + 8) in
       let z1 = wr64(b4, 2648, plen) + wr64(b4, 2656, rcnt) + wr64(b4, 2664, 16) + wr64(b4, 2672, 0) in
       let b5 = (z1 & 0) + ((rcnt > 0) ? (iterate(imp_val_step, rcnt, b4)) : (b4)) in
       rd64(b5, 2672) != 0 ? rd64(b5, 2672) :
       (rd64(b5, 2664) != plen ?
         (let e = emit_err(b5, 18846, 8704, 19168) in (e >= 0 ? 3 : 3)) :
       ((rd64(b5, 2520) == 0 && ensure_store_dirs(b5, 8192) != 0) ?
         (let e = emit_err(b5, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
        (let z2 = wr64(b5, 2712, 0) + wr64(b5, 2664, 16) in
         let b6 = (z2 & 0) + ((rcnt > 0) ? (iterate(imp_apply_step, rcnt, b5)) : (b5)) in
         rd64(b6, 2672) != 0 ? rd64(b6, 2672) :
         (let z3 = wr64(b6, 2712, 1) + wr64(b6, 2664, 16) in
          let b7 = (z3 & 0) + ((rcnt > 0) ? (iterate(imp_apply_step, rcnt, b6)) : (b6)) in
          rd64(b7, 2672) != 0 ? rd64(b7, 2672) :
          (let bo = out_reset(b7) in
           let bo1 = rd64(bo, 2448) != 0 ?
             (let x1 = out_cstr(bo, 19185) in
              let x2 = out_i64(x1, rd64(bo, 2680)) in
              let x3 = out_cstr(x2, 19215) in
              let x4 = out_i64(x3, rd64(bo, 2688)) in
              let x5 = out_cstr(x4, 19231) in
              let x6 = out_i64(x5, rd64(bo, 2704)) in
              let x7 = out_cstr(x6, 19248) in
              let x8 = out_i64(x7, rd64(bo, 2696)) in
              let x9 = out_cstr(x8, 18235) in
              let x10 = out_cstr(x9, rd64(bo, 2520) != 0 ? 18247 : 18252) in
              out_cstr(x10, 16845)) :
             (let x1 = out_cstr(bo, 19266) in
              let x2 = out_i64(x1, rd64(bo, 2680)) in
              let x3 = out_cstr(x2, 19301) in
              let x4 = out_i64(x3, rd64(bo, 2688)) in
              let x5 = out_cstr(x4, 19315) in
              let x6 = out_i64(x5, rd64(bo, 2704)) in
              let x7 = out_cstr(x6, 19330) in
              let x8 = out_i64(x7, rd64(bo, 2696)) in
              let x9 = out_cstr(x8, 18337) in
              let x10 = out_i64(x9, rd64(bo, 2520)) in
              out_cstr(x10, 18347)) in
           let fl = out_flush(bo1, 1) in fl >= -999999999 ? 0 : 0))))))))));

// ---- cmd_stress_1000: stress-1000 <store_dir> [--json] ----
// G_PIDS at 196608 (64 * 8), G_STATUS at 197120 (4 B), G_CHILD_SYM at 197184, G_CHILD_BODY at 197248
// Scalar slots: 2448=json, 2720=t0, 2728=tx_ok, 2736=base, 2744=n, 2752=race_ok, 2760=race_conflict
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_fork_step(b:int, k:int) -> int =
  let id = rd64(b, 2736) + k in
  let pid = sys_fork() in
  pid == 0 ?
    (let p0 = buf_app_cstr(b, 197184, 0, 19346, 60) in
     let p1 = buf_append_i64(b, 197184, p0, id) in
     let q0 = p1 >= 0 ? buf_app_cstr(b, 197248, 0, 19357, 200) : 0 in
     let q1 = buf_app_cstr(b, 197248, q0, 197184, 200) in
     let q2 = buf_app_cstr(b, 197248, q1, 19361, 200) in
     let q3 = buf_append_i64(b, 197248, q2, id) in
     let q4 = buf_app_cstr(b, 197248, q3, 19383, 250) in
     let rc = do_cas_put(b, 8192, 197184, 197248, q4, 16556, 0, 1) in
     let ex = sys_exit(rc) in ex >= -999999999 ? b : b) :
    ((wr64(b, 196608 + k * 8, pid) & 0) + b);

effect(mmap, fork, wait4, getpid, exit_group)
fn s1000_wait_step(b:int, k:int) -> int =
  let pid = rd64(b, 196608 + k * 8) in
  let z0 = wr32(b, 197120, 1) in
  let wr = (z0 & 0) + ((pid > 0) ? (sys_wait4(pid, b + 197120, 0, 0)) : (-1)) in
  (wr > 0 && rd32(b, 197120) == 0) ?
    ((wr64(b, 2728, rd64(b, 2728) + 1) & 0) + b) : b;

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_batch_step(b:int, bi:int) -> int =
  let base = bi * 40 in
  let z0 = wr64(b, 2736, base) + wr64(b, 2744, 40) in
  let b1 = iterate(s1000_fork_step, 40, b) + (z0 & 0) in
  iterate(s1000_wait_step, 40, b1);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_race_fork_step(b:int, k:int) -> int =
  let pid = sys_fork() in
  pid == 0 ?
    (let q0 = buf_app_cstr(b, 197248, 0, 19386, 200) in
     let q1 = buf_append_i64(b, 197248, q0, k + 100) in
     let q2 = buf_app_cstr(b, 197248, q1, 19383, 250) in
     let rc = do_cas_put(b, 8192, 19426, 197248, q2, 16556, 0, 1) in
     let ex = sys_exit(rc) in ex >= -999999999 ? b : b) :
    ((wr64(b, 196608 + k * 8, pid) & 0) + b);

effect(mmap, fork, wait4, getpid, exit_group)
fn s1000_race_wait_step(b:int, k:int) -> int =
  let pid = rd64(b, 196608 + k * 8) in
  let z0 = wr32(b, 197120, -1) in
  let wr = (z0 & 0) + ((pid > 0) ? (sys_wait4(pid, b + 197120, 0, 0)) : (-1)) in
  wr <= 0 ? b :
  (let ec = (rd32(b, 197120) >> 8) & 255 in
   ec == 0 ? ((wr64(b, 2752, rd64(b, 2752) + 1) & 0) + b) :
   (ec == 3 ? ((wr64(b, 2760, rd64(b, 2760) + 1) & 0) + b) : b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn cmd_stress_1000(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 19442, 60) in
     rc >= -999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let json_m = (cli_argc() >= 4) ?
     (let bx = copy_argv(b1, 3, 12672) in seq_at(bx, 12672, 16887, 16) != 0 ? 1 : 0) : 0 in
   let z0 = wr64(b1, 2448, json_m) + wr64(b1, 2728, 0) + wr64(b1, 2752, 0) + wr64(b1, 2760, 0) in
   (z0 != 999999999 && ensure_store_dirs(b1, 8192) != 0) ?
     (let e = emit_err(b1, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
   (let t0 = now_ms(b1) in
    let b2 = iterate(s1000_batch_step, 25, b1) in
    let b3 = iterate(s1000_race_fork_step, 4, b2) in
    let b4 = iterate(s1000_race_wait_step, 4, b3) in
    let elapsed = now_ms(b4) - t0 in
    let tx_ok = rd64(b4, 2728) in
    let race_ok = rd64(b4, 2752) in
    let race_conf = rd64(b4, 2760) in
    let cas_race_pass = (race_ok == 1 && race_conf == 3) ? 1 : 0 in
    let br = build_path4(b4, 9600, 8192, 16406, 0, 0) in
    let indexed = count_suffix_files(br, 9600, 16551, 0, 0) in
    let bl = build_path4(br, 9600, 8192, 16411, 0, 0) in
    let leases_left = count_suffix_files(bl, 9600, 16506, 0, 0) in
    let pass = (tx_ok == 1000 && cas_race_pass != 0 && indexed == 1001 && leases_left == 0) ? 1 : 0 in
    let bo = out_reset(bl) in
    let bo1 = rd64(bo, 2448) != 0 ?
      (let x1 = out_cstr(bo, 19503) in
       let x2 = out_cstr(x1, pass != 0 ? 19515 : 19520) in
       let x3 = out_cstr(x2, 19525) in
       let x4 = out_i64(x3, tx_ok) in
       let x5 = out_cstr(x4, 19536) in
       let x6 = out_i64(x5, race_ok) in
       let x7 = out_cstr(x6, 19568) in
       let x8 = out_i64(x7, race_conf) in
       let x9 = out_cstr(x8, 19590) in
       let x10 = out_i64(x9, indexed) in
       let x11 = out_cstr(x10, 19602) in
       let x12 = out_i64(x11, leases_left) in
       let x13 = out_cstr(x12, 19618) in
       let x14 = out_i64(x13, elapsed) in
       out_cstr(x14, 16845)) :
      (let x1 = out_cstr(bo, pass != 0 ? 19633 : 19659) in
       let x2 = out_cstr(x1, 19685) in
       let x3 = out_i64(x2, tx_ok) in
       let x4 = out_cstr(x3, 19690) in
       let x5 = out_i64(x4, race_ok) in
       let x6 = out_byte(x5, 47) in
       let x7 = out_i64(x6, race_conf) in
       let x8 = out_cstr(x7, 19706) in
       let x9 = out_i64(x8, indexed) in
       let x10 = out_cstr(x9, 19716) in
       let x11 = out_i64(x10, leases_left) in
       let x12 = out_cstr(x11, 19730) in
       let x13 = out_i64(x12, elapsed) in
       out_byte(x13, 10)) in
    let fl = out_flush(bo1, 1) in
    (fl >= -999999999 && pass != 0) ? 0 : 1));

// ---- Pool initializer placeholder (injected by assemble.py) ----
effect(mmap)
