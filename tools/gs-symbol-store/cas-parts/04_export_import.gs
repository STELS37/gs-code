// ---- cmd_export: export <store_dir> <bundle_file> [--have-file <path>] [--snapshot <sha>] [--json] ----
// Scalar slots: 2448=json, 2464=parse_err, 2472=skip_next, 2584=has_have, 2592=has_snap,
//               2600=rec_count, 2608=obj_count, 2616=obj_skipped, 2624=ref_count, 2632=snap_count, 2640=err
// Paths: 8192=store, 8704=bundle_path, 8960=have_path, 9472=snap_only
effect(mmap, write)
fn exp_flag_step(b:int, i:int) -> int =
  let idx = 4 + i in
  (rd64(b, 2464) != 0 || idx >= cli_argc()) ? b :
  (rd64(b, 2472) != 0 ? ((wr64(b, 2472, 0) & 0) + b) :
   (let b1 = copy_argv(b, idx, 12672) in
    (seq_at(b1, 12672, 18361, 16) != 0 && idx + 1 < cli_argc()) ?
      (let b2 = copy_argv(b1, idx + 1, 8960) in
       (wr64(b2, 2584, 1) & 0) + ((wr64(b2, 2472, 1) & 0) + b2)) :
    ((seq_at(b1, 12672, 18373, 16) != 0 && idx + 1 < cli_argc()) ?
      (let b2 = copy_argv(b1, idx + 1, 9472) in
       (wr64(b2, 2592, 1) & 0) + ((wr64(b2, 2472, 1) & 0) + b2)) :
     (buf_u64(b1, 12672) == 14199589018479917 ?
       ((wr64(b1, 2576, 1) & 0) + b1) :
     (seq_at(b1, 12672, 16887, 16) != 0 ?
       ((wr64(b1, 2448, 1) & 0) + b1) :
       (let e = emit_err(b1, 17936, 12672, 18384) in
        ((wr64(e, 2464, 2) & 0) + e)))))));


// ---- cmd_export pack.gssp streaming reader (dedup vs objects/<hh>/*.sym & --have-file) ----
// Scratch slots during step 1b: 2680=pfd, 2688=stop, 2696=skip_rem
// Never touches G_BUNDLE(2359296); uses 14032 (hdr), 14096 (id64), 262144 (1 MiB data scratch).
effect(mmap, read)
fn exp_pack_skip_step(b:int, _k:int) -> int =
  let rem = rd64(b, 2696) in
  (rem <= 0 || rd64(b, 2688) != 0) ? b :
  (let chunk = rem > 1048576 ? 1048576 : rem in
   let got = sys_read(rd64(b, 2680), b + 262144, chunk) in
   got <= 0 ? ((wr64(b, 2688, 1) & 0) + b) :
   ((wr64(b, 2696, rem - got) & 0) + b));

effect(mmap, openat, read, write, close)
fn exp_pack_obj_step(b:int, _i:int) -> int =
  (rd64(b, 2688) != 0 || rd64(b, 2640) != 0) ? b :
  (let pfd = rd64(b, 2680) in
   let h = read_all(b, pfd, 14032, 12) in
   h < 12 ? ((wr64(b, 2688, 1) & 0) + b) :
   (let rtype = buf_byte(b, 14032) in
    let id_len = rd32(b, 14032 + 4) in
    let data_len = rd32(b, 14032 + 8) in
    id_len != 64 ? ((wr64(b, 2688, 1) & 0) + b) :
    (let ig = read_all(b, pfd, 14096, 64) in
     ig < 64 ? ((wr64(b, 2688, 1) & 0) + b) :
     (let z0 = buf_set_byte(b, 14096 + 64, 0) in
      let b0 = b + (z0 & 0) in
      let skip_only = (rtype != 79 || is_hex64_at(b0, 14096, 64) == 0 || data_len > 1048576) ? 1 : 0 in
      let in_have = skip_only != 0 ? 1 : (live_sha_contains(b0, 14096) != 0 ? 1 : 0) in
      let in_shard = in_have != 0 ? 1 :
        (let bs0 = copy_bytes(b0, 11136, 14096, 2) in
         let zs0 = buf_set_byte(bs0, 11136 + 2, 0) in
         let bf0 = make_sha_file(bs0 + (zs0 & 0), 12672, 14096, 16600) in
         let bp = build_path4(bf0, 10112, 8192, 16398, 11136, 12672) in
         let efd = openat_ro_nf(bp, 10112) in
         efd >= 0 ? (let ec = sys_close(efd) in (ec & 0) + 1) : 0) in
      in_have != 0 ?
        (let zs = wr64(b0, 2696, data_len + 32) in
         let bsk = iterate(exp_pack_skip_step, 1024, b0 + (zs & 0)) in
         (rtype == 79 && skip_only == 0 && live_sha_contains(bsk, 14096) != 0) ?
           ((wr64(bsk, 2616, rd64(bsk, 2616) + 1) & 0) + bsk) : bsk) :
      (in_shard != 0 ?
        (let zs = wr64(b0, 2696, data_len + 32) in
         iterate(exp_pack_skip_step, 1024, b0 + (zs & 0))) :
       (let dg = data_len > 0 ? read_all(b0, pfd, 262144, data_len) : 0 in
        let tg = read_all(b0, pfd, 14032, 32) in
        (dg < data_len || tg < 32) ? ((wr64(b0, 2688, 1) & 0) + b0) :
        (bundle_append_rec(b0, 79, 14096, 64, 262144, data_len) != 0 ?
          (let e = emit_err(b0, 18451, 8704, 18465) in
           ((wr64(e, 2640, 1) & 0) + e)) :
          ((wr64(b0, 2608, rd64(b0, 2608) + 1) & 0) + ((wr64(b0, 2600, rd64(b0, 2600) + 1) & 0) + b0)))))))));

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_inner_entry(b:int, _k:int) -> int =
  let stop2 = rd64(b, 2264) in
  let pos2 = rd64(b, 2248) in
  let n2 = rd64(b, 2240) in
  (stop2 != 0 || pos2 >= n2 || rd64(b, 2640) != 0) ? ((wr64(b, 2264, 1) & 0) + b) :
  (let reclen = rd16(b, 49152 + pos2 + 16) in
   let name_off = 49152 + pos2 + 19 in
   let z0 = wr64(b, 2248, pos2 + reclen) in
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16600) != 0 &&
    slen_at(b, name_off, 80) == 68 && is_hex64_at(b, name_off, 64) != 0) ?
     (let b1 = copy_bytes(b, 14096, name_off, 64) in
      let z1 = buf_set_byte(b1, 14096 + 64, 0) in
      live_sha_contains(b1, 14096) != 0 ?
        ((wr64(b1, 2616, rd64(b1, 2616) + 1) & 0) + b1) :
        (let b2 = build_path4(b1, 10112, 11136, name_off, 0, 0) in
         let bsz = read_small_file(b2, 10112, 262144, 1048576) in
         bsz < 0 ?
           (let e = emit_err(b2, 18418, 10112, 18429) in
            ((wr64(e, 2640, 1) & 0) + e)) :
         (bundle_append_rec(b2, 79, 14096, 64, 262144, bsz) != 0 ?
           (let e = emit_err(b2, 18451, 8704, 18465) in
            ((wr64(e, 2640, 1) & 0) + e)) :
           ((wr64(b2, 2608, rd64(b2, 2608) + 1) & 0) + ((wr64(b2, 2600, rd64(b2, 2600) + 1) & 0) + b2))))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_inner_loop(b:int, _k:int) -> int =
  (rd64(b, 2640) != 0 || rd64(b, 2720) != 0) ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? ((wr64(b, 2720, 1) & 0) + b) :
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
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) + wr64(b1, 2720, 0) in
       let b2 = iterate(exp_obj_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_obj_outer_loop(b:int, _k:int) -> int =
  (rd64(b, 2640) != 0 || rd64(b, 2728) != 0) ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? ((wr64(b, 2728, 1) & 0) + b) :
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
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16551) != 0 &&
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
        ((wr64(b2, 2624, rd64(b2, 2624) + 1) & 0) + ((wr64(b2, 2600, rd64(b2, 2600) + 1) & 0) + b2)))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_inner_loop(b:int, _k:int) -> int =
  (rd64(b, 2640) != 0 || rd64(b, 2720) != 0) ? b :
  (let n2 = sys_getdents64(rd64(b, 2232), b + 49152, 16384) in
   n2 <= 0 ? ((wr64(b, 2720, 1) & 0) + b) :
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
   (buf_byte(b, name_off) != 46 && slen_at(b, name_off, 16) == 2) ?
     (let b1 = build_path4(b, 11136, 10624, name_off, 0, 0) in
      let sfd = sys_openat(-100, b1 + 11136, 720896, 0) in
      sfd < 0 ? b1 :
      (let z1 = wr64(b1, 2232, sfd) + wr64(b1, 2720, 0) in
       let b2 = iterate(exp_ref_inner_loop, 64, b1) + (z1 & 0) in
       let cl = sys_close(sfd) in
       b2)) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_ref_outer_loop(b:int, _k:int) -> int =
  (rd64(b, 2640) != 0 || rd64(b, 2728) != 0) ? b :
  (let n1 = sys_getdents64(rd64(b, 2208), b + 32768, 16384) in
   n1 <= 0 ? ((wr64(b, 2728, 1) & 0) + b) :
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
   (buf_byte(b, name_off) != 46 && ends_with_at(b, name_off, 16865) != 0 &&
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
        ((wr64(b2, 2632, rd64(b2, 2632) + 1) & 0) + ((wr64(b2, 2600, rd64(b2, 2600) + 1) & 0) + b2)))) : b);

effect(mmap, openat, fstat, getdents64, read, write, close)
fn exp_snap_loop(b:int, _k:int) -> int =
  (rd64(b, 2640) != 0 || rd64(b, 2736) != 0) ? b :
  (let n = sys_getdents64(rd64(b, 2400), b + 32768, 16384) in
   n <= 0 ? ((wr64(b, 2736, 1) & 0) + b) :
   (let z = wr64(b, 2408, n) + wr64(b, 2416, 0) + wr64(b, 2424, 0) in
    iterate(exp_snap_entry, 512, b)));

// Streaming GSSR0002 export finalizer (>4 MiB, no 4 MiB RAM cap)
effect(mmap, read, write)
fn exp_v2_fin_step(b:int, _k:int) -> int =
  let rem = buf_u64(b, 2648) in
  (rem <= 0 || buf_u64(b, 2640) != 0) ? b :
  (let ch = rem > 262144 ? 262144 : rem in
   let g = read_all(b, buf_u64(b, 2680), 2359296, ch) in
   g < ch ? ((buf_set_u64(b, 2640, 1) & 0) + b) :
   (let b1 = sha_st_blk(b, 2359296, g) in
    let wrc = write_all(b1, buf_u64(b1, 2688), 2359296, g) in
    wrc != 0 ? ((buf_set_u64(b1, 2640, 1) & 0) + b1) :
    ((buf_set_u64(b1, 2648, rem - g) & 0) + b1)));

effect(mmap, openat, read, write, unlink, rename, close)
fn exp_v2_stream_fin(b:int, rcnt:int, bpos:int) -> int =
  let bfd = rd64(b, 2664) in
  let fw = bpos > 0 ? write_all(b, bfd, 2359296, bpos) : 0 in
  let cb = sys_close(bfd) in
  let blen = rd64(b, 2672) + bpos in
  let p0 = buf_app_cstr(b, 12160, 0, 8704, 490) in
  let zb = buf_set_u64(b, 12160 + p0, 123615402943022) in
  let q0 = buf_app_cstr(b, 10112, 0, 8704, 490) in
  let zq = buf_set_u64(b, 10112 + q0, 1886221358) in
  (fw != 0 || blen < 48) ? (let u = sys_unlink(b + ((zb + zq) & 0) + 12160) in 1) :
  (let rfd = openat_ro_nf(b + ((zb + zq) & 0), 12160) in
   rfd < 0 ? (let u = sys_unlink(b + 12160) in 1) :
   (let wfd = sys_openat(-100, b + 10112, 577, 420) in
    wfd < 0 ? (let c = sys_close(rfd) in let u = sys_unlink(b + 12160) in 1) :
    (let bh = copy_bytes(b, 2359296, 18657, 8) in
     let zv = buf_set_byte(bh, 2359296 + 7, 50) + wr32(bh, 2359296 + 8, rcnt) + wr32(bh, 2359296 + 12, 0) in
     let g0 = read_all(bh + (zv & 0), rfd, 2359296 + 16, 48) in
     let w0 = g0 == 48 ? write_all(bh, wfd, 2359296, 64) : 1 in
     (g0 != 48 || w0 != 0) ?
       (let c1 = sys_close(rfd) in let c2 = sys_close(wfd) in
        let u1 = sys_unlink(bh + 12160) in let u2 = sys_unlink(bh + 10112) in 1) :
     (let bi = sha_ensure_k(bh) in
      let zi = buf_set_u64(bi, 256, 1779033703) + buf_set_u64(bi, 264, 3144134277) +
               buf_set_u64(bi, 272, 1013904242) + buf_set_u64(bi, 280, 2773480762) +
               buf_set_u64(bi, 288, 1359893119) + buf_set_u64(bi, 296, 2600822924) +
               buf_set_u64(bi, 304, 528734635) + buf_set_u64(bi, 312, 1541459225) +
               buf_set_u64(bi, 192, 0) in
      let b2 = sha_compress(bi + (zi & 0), 2359296) in
      let b3 = iterate(exp_v2_fin_step, 65536, b2 + ((buf_set_u64(b2, 2680, rfd) + buf_set_u64(b2, 2688, wfd) + buf_set_u64(b2, 2648, blen - 48) + buf_set_u64(b2, 2640, 0)) & 0)) in
      let c1 = sys_close(rfd) in
      buf_u64(b3, 2640) != 0 ?
        (let c2 = sys_close(wfd) in let u1 = sys_unlink(b3 + 12160) in let u2 = sys_unlink(b3 + 10112) in 1) :
      (let rem = buf_u64(b3, 192) in
       let slen = 16 + blen in
       let z1 = buf_set_byte(b3, 1024 + rem, 128) in
       let f3 = (rem < 63 ? zero_bytes(b3, 1024 + rem + 1, 63 - rem) : b3) + (z1 & 0) in
       let f4 = rem >= 56 ? zero_bytes(sha_compress(f3, 1024), 1024, 56) : f3 in
       let bits = slen << 3 in
       let be = (((bits >> 56) & 255)) | (((bits >> 48) & 255) << 8) |
                (((bits >> 40) & 255) << 16) | (((bits >> 32) & 255) << 24) |
                (((bits >> 24) & 255) << 32) | (((bits >> 16) & 255) << 40) |
                (((bits >> 8) & 255) << 48) | ((bits & 255) << 56) in
       let f5 = sha_compress(f4 + (buf_set_u64(f4, 1024 + 56, be) & 0), 1024) in
       let f6 = copy_bytes(sha_emit_raw(sha_emit_raw(sha_emit_raw(sha_emit_raw(f5, 0), 1), 2), 3), 14032, 1728, 32) in
       let f7 = hex_encode32(f6, 14032, 14096) in
       let wt = write_all(f7, wfd, 14032, 32) in
       let c2 = sys_close(wfd) in
       let u1 = sys_unlink(f7 + 12160) in
       wt != 0 ? (let u2 = sys_unlink(f7 + 10112) in 1) :
       (let rn = sys_rename(f7 + 10112, f7 + 8704) in
        rn < 0 ? (let u2 = sys_unlink(f7 + 10112) in 1) :
        ((wr64(f7, 2672, slen + 32) & 0) + 0)))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_export(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 18514, 109) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = wr64(b2, 2448, 0) + wr64(b2, 2464, 0) + wr64(b2, 2472, 0) +
            wr64(b2, 2576, 0) + wr64(b2, 2584, 0) + wr64(b2, 2592, 0) +
            wr64(b2, 2600, 0) + wr64(b2, 2608, 0) + wr64(b2, 2616, 0) +
            wr64(b2, 2624, 0) + wr64(b2, 2632, 0) + wr64(b2, 2640, 0) + wr64(b2, 2656, 0) + wr64(b2, 2664, -1) + wr64(b2, 2672, 0) +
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
      let z_v2 = rd64(bh, 2576) != 0 ? buf_set_byte(bh, 2359296 + 7, 50) : 0 in
      let bz = (z_v2 & 0) + wr64(bh, 2359296 + 8, 0) + wr64(bh, 2440, 16) in
      // 1. objects
      let bo1 = (bz & 0) + (build_path4(bh, 10624, 8192, 16398, 0, 0)) in
      let rfd1 = sys_openat(-100, bo1 + 10624, 720896, 0) in
      let bo1b = rfd1 >= 0 ?
        (let zz = wr64(bo1, 2208, rfd1) + wr64(bo1, 2728, 0) in
         let bx = iterate(exp_obj_outer_loop, 64, bo1) + (zz & 0) in
         let c1 = sys_close(rfd1) in bx) : bo1 in
      let pp0 = buf_app_cstr(bo1b, 10112, 0, 8192, 480) in
      let pp1 = buf_app_u8(bo1b, 10112, pp0, 47, 480) in
      let zw0 = buf_set_u64(bo1b, 10112 + pp1, 8319106385751269744) in
      let zw1 = buf_set_u64(bo1b, 10112 + pp1 + 8, 112) in
      let pfd = rd64(bo1b, 2640) == 0 ? openat_ro_nf(bo1b + ((zw0 + zw1) & 0), 10112) : -1 in
      let bo2 = pfd >= 0 ?
        (let hsz = read_all(bo1b, pfd, 14032, 16) in
         let bx = (hsz == 16 && memeq_at(bo1b, 14032, 18657, 7) != 0 && buf_byte(bo1b, 14032 + 7) == 50) ?
           (let rcnt = rd32(bo1b, 14032 + 8) in
            let zp = wr64(bo1b, 2680, pfd) + wr64(bo1b, 2688, 0) in
            rcnt > 0 ? iterate(exp_pack_obj_step, rcnt, bo1b + (zp & 0)) : bo1b) : bo1b in
         let cp = sys_close(pfd) in bx) : bo1b in
      rd64(bo2, 2640) != 0 ? 1 :
      // 2. refs
      (let br1 = build_path4(bo2, 10624, 8192, 16406, 0, 0) in
       let rfd2 = sys_openat(-100, br1 + 10624, 720896, 0) in
       let br2 = rfd2 >= 0 ?
         (let zz = wr64(br1, 2208, rfd2) + wr64(br1, 2728, 0) in
          let bx = iterate(exp_ref_outer_loop, 64, br1) + (zz & 0) in
          let c2 = sys_close(rfd2) in bx) : br1 in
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
              ((wr64(by, 2632, rd64(by, 2632) + 1) & 0) + ((wr64(by, 2600, rd64(by, 2600) + 1) & 0) + by))))) :
          (let dfd = sys_openat(-100, bs1 + 11648, 720896, 0) in
           dfd >= 0 ?
             (let zz = wr64(bs1, 2400, dfd) + wr64(bs1, 2736, 0) in
              let bx = iterate(exp_snap_loop, 64, bs1) + (zz & 0) in
              let c3 = sys_close(dfd) in bx) : bs1) in
        rd64(bs2, 2640) != 0 ? rd64(bs2, 2640) :
        (let rcnt = rd64(bs2, 2600) in
         let bpos = rd64(bs2, 2440) in
         let is_st = rd64(bs2, 2656) in
         let st_rc = is_st != 0 ? exp_v2_stream_fin(bs2, rcnt, bpos) : 0 in
         let zw = is_st == 0 ? wr32(bs2, 2359296 + 8, rcnt) : 0 in
         let bt = is_st == 0 ? ((zw & 0) + (sha256_raw_at(bs2, 2359296, bpos, 14032))) : bs2 in
         let bt1 = is_st == 0 ? copy_bytes(bt, 2359296 + bpos, 14032, 32) : bt in
         let bt2 = is_st == 0 ? hex_encode32(bt1, 14032, 14096) : bt1 in
         let total_len = is_st == 0 ? (bpos + 32) : rd64(bt2, 2672) in
         let wr_rc = is_st == 0 ? write_file_atomic(bt2, 0, 8704, 2359296, total_len, 0) : st_rc in
         wr_rc != 0 ?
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
          let fl = out_flush(bo_f, 1) in 0))))))));

// ---- cmd_import: import <store_dir> <bundle_file> [--dry-run] [--json] ----
// Scalar slots: 2448=json, 2464=parse_err, 2520=dry_run, 2648=payload_len, 2656=rec_count,
//               2664=bp, 2672=ierr, 2680=obj_new, 2688=obj_dup, 2696=snap_new, 2704=ref_swapped, 2712=phase
effect(mmap, write)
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
  buf_u64(b, 2672) != 0 ? b :
  (let p = buf_u64(b, 2664) in
   let plen = buf_u64(b, 2648) in
   p + 12 > plen ?
     (let e = emit_err(b, 18846, 8704, 18863) in
      ((buf_set_u64(e, 2672, 3) & 0) + e)) :
   (let base = 2359296 + p in
    let rtype = buf_byte(b, base) in
    let id_len = rd32(b, base + 4) in
    let data_len = rd32(b, base + 8) in
    let p2 = p + 12 in
    (id_len != 64 || p2 + id_len + data_len + 32 > plen) ?
      (let e = emit_err(b, 18846, 8704, 18884) in
       ((buf_set_u64(e, 2672, 3) & 0) + e)) :
    (let id_off = 2359296 + p2 in
     is_hex64_at(b, id_off, 64) == 0 ?
       (let e = emit_err(b, 18846, 8704, 18906) in
        ((buf_set_u64(e, 2672, 3) & 0) + e)) :
     ((rtype != 79 && rtype != 82 && rtype != 83) ?
       (let e = emit_err(b, 18846, 8704, 18967) in
        ((buf_set_u64(e, 2672, 3) & 0) + e)) :
       ((buf_set_u64(b, 2664, p2 + id_len + data_len + 32) & 0) + b)))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn imp_apply_step(b:int, _i:int) -> int =
  buf_u64(b, 2672) != 0 ? b :
  (let p = buf_u64(b, 2664) in
   let base = 2359296 + p in
   let rtype = buf_byte(b, base) in
   let id_len = rd32(b, base + 4) in
   let data_len = rd32(b, base + 8) in
   let p2 = p + 12 in
   let zadv = buf_set_u64(b, 2664, p2 + id_len + data_len + 32) in
   let b0 = b + (zadv & 0) in
   let phase = buf_u64(b0, 2712) in
   let dry = buf_u64(b0, 2520) in
   (phase == 0 && rtype == 79) ?
     (dry != 0 ? ((buf_set_u64(b0, 2680, buf_u64(b0, 2680) + 1) & 0) + b0) :
      (let id_off = 2359296 + p2 in
       let data_off = id_off + id_len in
       let blen = rd64(b0, 8524304) in
       let s0 = buf_byte(b0, id_off) in
       let s1 = buf_byte(b0, id_off + 1) in
       let slot = 8520200 + (shard_idx(b0, id_off) << 3) in
       let zhdr = buf_set_byte(b0, 10112 + blen, s0) + buf_set_byte(b0, 10112 + blen + 1, s1) in
       let mkrc = rd64(b0, slot) != 0 ? 0 :
         (let z0 = buf_set_byte(b0, 10112 + blen + 2, 0) + (zhdr & 0) in
          let m = mkdir_ok(b0 + (z0 & 0), 10112) in
          m == 0 ? (wr64(b0, slot, 1) & 0) : -1) in
       mkrc != 0 ?
         (let e = emit_err(b0, 16465, 10112, 18987) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
       (let z1 = buf_set_byte(b0, 10112 + blen + 2, 47) + (zhdr & 0) in
        let z2 = buf_copy(b0 + 10112 + blen + 3, b0 + id_off, 64) in
        let z3 = buf_app_cstr(b0, 10112, blen + 67, 16600, 510) in
        let wrc = write_obj_excl(b0 + ((z1 + z2 + z3) & 0), 10112, data_off, data_len) in
        wrc == 1 ? ((buf_set_u64(b0, 2688, buf_u64(b0, 2688) + 1) & 0) + b0) :
        (wrc < 0 ?
          (let e = emit_err(b0, 16605, 10112, 16479) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
          ((buf_set_u64(b0, 2680, buf_u64(b0, 2680) + 1) & 0) + b0))))) :
   ((phase == 0 && rtype == 83) ?
     (dry != 0 ? ((buf_set_u64(b0, 2696, buf_u64(b0, 2696) + 1) & 0) + b0) :
      (let id_off = 2359296 + p2 in
       let data_off = id_off + id_len in
       let b1 = build_path4(b0, 11648, 8192, 16418, 0, 0) in
       let b2 = make_sha_file(b1, 12672, id_off, 16865) in
       let b3 = build_path4(b2, 10624, 11648, 12672, 0, 0) in
       let wrc = write_obj_excl(b3, 10624, data_off, data_len) in
       wrc == 1 ? b3 :
       (wrc < 0 ?
         (let e = emit_err(b3, 17701, 10624, 16479) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
         ((buf_set_u64(b3, 2696, buf_u64(b3, 2696) + 1) & 0) + b3)))) :
   ((phase == 1 && rtype == 82) ?
     (dry != 0 ? ((buf_set_u64(b0, 2704, buf_u64(b0, 2704) + 1) & 0) + b0) :
      (let id_off = 2359296 + p2 in
       let data_off = id_off + id_len in
       let blen = rd64(b0, 8524312) in
       let s0 = buf_byte(b0, id_off) in
       let s1 = buf_byte(b0, id_off + 1) in
       let slot = 8522248 + (shard_idx(b0, id_off) << 3) in
       let zhdr = buf_set_byte(b0, 11136 + blen, s0) + buf_set_byte(b0, 11136 + blen + 1, s1) in
       let mkrc = rd64(b0, slot) != 0 ? 0 :
         (let z0 = buf_set_byte(b0, 11136 + blen + 2, 0) + (zhdr & 0) in
          let m = mkdir_ok(b0 + (z0 & 0), 11136) in
          m == 0 ? (wr64(b0, slot, 1) & 0) : -1) in
       mkrc != 0 ?
         (let e = emit_err(b0, 16465, 11136, 18987) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
       (let z1 = buf_set_byte(b0, 11136 + blen + 2, 47) + (zhdr & 0) in
        let z2 = buf_copy(b0 + 11136 + blen + 3, b0 + id_off, 64) in
        let flen = buf_app_cstr(b0, 11136, blen + 67, 16551, 510) in
        write_file_atomic_len(b0 + ((z1 + z2) & 0), 11136, flen, data_off, data_len) != 0 ?
         (let e = emit_err(b0, 16617, 11136, 16479) in ((buf_set_u64(e, 2672, 1) & 0) + e)) :
         ((buf_set_u64(b0, 2704, buf_u64(b0, 2704) + 1) & 0) + b0)))) : b0)));

effect(mmap)
fn imp_v2_count_step(b:int, _i:int) -> int =
  let p = buf_u64(b, 2664) in
  let base = 2359296 + p in
  let rtype = buf_byte(b, base) in
  let id_len = rd32(b, base + 4) in
  let data_len = rd32(b, base + 8) in
  let z0 = buf_set_u64(b, 2664, p + 12 + id_len + data_len + 32) in
  let slot = rtype == 79 ? 2680 : (rtype == 83 ? 2696 : (rtype == 82 ? 2704 : 0)) in
  let z1 = slot != 0 ? buf_set_u64(b, slot, buf_u64(b, slot) + 1) : 0 in
  ((z0 + z1) & 0) + b;

effect(mmap,read,write)
fn imp_v2_st_step(b:int,_k:int)->int=
let rem=buf_u64(b,2648) in
(rem<=0||buf_u64(b,2656)!=0)?b:
(let ch=rem>262144?262144:rem in
let md=buf_u64(b,2672) in
let g=read_all(b,buf_u64(b,2640),2359296,ch) in
g<ch?((buf_set_u64(b,2656,3)&0)+b):
(md!=0?((buf_set_u64(b,2648,rem-g)&0)+b):
(let b1=sha_st_blk(b,2359296,g) in
let w=buf_u64(b1,2712)==0?write_all(b1,buf_u64(b1,2664),2359296,g):0 in
w!=0?((buf_set_u64(b1,2656,1)&0)+b1):((buf_set_u64(b1,2648,rem-g)&0)+b1))));
effect(mmap,read,write)
fn imp_v2_st_val(b:int,_i:int)->int=
buf_u64(b,2656)!=0?b:
(let fd=buf_u64(b,2640) in
read_all(b,fd,2359296,12)<12?((buf_set_u64(b,2656,3)&0)+b):
(let rt=buf_byte(b,2359296) in let dl=rd32(b,2359296+8) in
(rd32(b,2359296+4)!=64||(rt!=79&&rt!=82&&rt!=83))?((buf_set_u64(b,2656,3)&0)+b):
((read_all(b,fd,2359296+16,64)<64||is_hex64_at(b,2359296+16,64)==0)?((buf_set_u64(b,2656,3)&0)+b):
(let sl=rt==79?2680:(rt==83?2696:2704) in
iterate(imp_v2_st_step,1024,b+((buf_set_u64(b,sl,buf_u64(b,sl)+1)+buf_set_u64(b,2648,dl+32)+buf_set_u64(b,2672,1))&0))))));
effect(mmap,openat,fstat,getdents64,fsync,mkdir,unlink,rename,getpid,read,write,close)
fn imp_v2_stream(b:int,fsz:int)->int=
let fd=openat_ro_nf(b,8704) in
fd<0?1:
(let h=read_all(b,fd,2359296,64) in
(h<64||memeq_at(b,2359296,18657,7)==0||buf_byte(b,2359296+7)!=50)?(let c=sys_close(fd) in 3):
(let rc=rd32(b,2359296+8) in let dry=rd64(b,2520) in
(dry==0&&ensure_store_dirs(b,8192)!=0)?(let c=sys_close(fd) in 1):
(let p1=buf_app_u8(b,10112,buf_app_cstr(b,10112,0,8192,470),47,470) in
let q1=buf_app_u8(b,11136,buf_app_cstr(b,11136,0,8192,470),47,470) in
let z=buf_set_u64(b,10112+p1,8319106385751269744)+buf_set_u64(b,10112+p1+8,112)+buf_set_u64(b,11136+q1,8319106385751269744)+buf_set_u64(b,11136+q1+8,482872667760) in
let tfd=dry==0?sys_openat(-100,b+(z&0)+11136,577,420):0 in
(dry==0&&tfd<0)?(let c=sys_close(fd) in 1):
(let w0=dry==0?write_all(b,tfd,2359296,64):0 in
let bi=sha_ensure_k(b) in
let zi=buf_set_u64(bi,256,1779033703)+buf_set_u64(bi,264,3144134277)+buf_set_u64(bi,272,1013904242)+buf_set_u64(bi,280,2773480762)+buf_set_u64(bi,288,1359893119)+buf_set_u64(bi,296,2600822924)+buf_set_u64(bi,304,528734635)+buf_set_u64(bi,312,1541459225)+buf_set_u64(bi,192,0) in
let b2=sha_compress(bi+(zi&0),2359296) in
let b3=iterate(imp_v2_st_step,65536,b2+((buf_set_u64(b2,2640,fd)+buf_set_u64(b2,2664,tfd)+buf_set_u64(b2,2672,0)+buf_set_u64(b2,2712,dry)+buf_set_u64(b2,2648,fsz-96)+buf_set_u64(b2,2656,w0!=0?1:0))&0)) in
let trl=buf_u64(b3,2656)==0?read_all(b3,fd,14096,32):0 in
let c1=sys_close(fd) in let c2=dry==0?sys_close(tfd):0 in
let bad=(buf_u64(b3,2656)!=0||trl<32)?1:0 in
let b4=bad==0?(let rem=buf_u64(b3,192) in let slen=fsz-32 in let z1=buf_set_byte(b3,1024+rem,128) in let f3=(rem<63?zero_bytes(b3,1024+rem+1,63-rem):b3)+(z1&0) in let f4=rem>=56?zero_bytes(sha_compress(f3,1024),1024,56):f3 in let bits=slen<<3 in let be=(((bits>>56)&255))|(((bits>>48)&255)<<8)|(((bits>>40)&255)<<16)|(((bits>>32)&255)<<24)|(((bits>>24)&255)<<32)|(((bits>>16)&255)<<40)|(((bits>>8)&255)<<48)|((bits&255)<<56) in let f5=sha_compress(f4+(buf_set_u64(f4,1024+56,be)&0),1024) in copy_bytes(sha_emit_raw(sha_emit_raw(sha_emit_raw(sha_emit_raw(f5,0),1),2),3),14032,1728,32)):b3 in
(bad!=0||memeq_at(b4,14032,14096,32)==0)?(let u=dry==0?sys_unlink(b4+11136):0 in 3):
(let vfd=openat_ro_nf(b4,dry==0?11136:8704) in
vfd<0?(let u=dry==0?sys_unlink(b4+11136):0 in 1):
(let hv=read_all(b4,vfd,2359296,16) in
let b5=rc>0?iterate(imp_v2_st_val,rc,b4+((buf_set_u64(b4,2640,vfd)+buf_set_u64(b4,2656,hv<16?3:0))&0)):b4 in
let cv=sys_close(vfd) in
buf_u64(b5,2656)!=0?(let u=dry==0?sys_unlink(b5+11136):0 in 3):
(let rn=dry==0?sys_rename(b5+11136,b5+10112):0 in rn<0?(let u=sys_unlink(b5+11136) in 1):0)))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close)
fn cmd_import(b:int) -> int =
  cli_argc() < 4 ?
    (let rc = write_all(b, 2, 18999, 81) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let b2 = copy_argv(b1, 3, 8704) in
   let z0 = wr64(b2, 2448, 0) + wr64(b2, 2464, 0) + wr64(b2, 2520, 0) +
            wr64(b2, 2672, 0) + wr64(b2, 2680, 0) + wr64(b2, 2688, 0) +
            wr64(b2, 2696, 0) + wr64(b2, 2704, 0) in
   let nflags = cli_argc() - 4 in
   let b3 = (z0 & 0) + ((nflags > 0) ? (iterate(imp_flag_step, nflags, b2)) : (b2)) in
   rd64(b3, 2464) != 0 ? rd64(b3, 2464) :
   (let total_len = read_small_file(b3, 8704, 2359296, 4194304) in
    total_len == -2 ? (let fd_sz=openat_ro_nf(b3,8704) in let fsz=fd_sz>=0?fstat_size(b3,fd_sz):-1 in let c_sz=fd_sz>=0?sys_close(fd_sz):0 in let sr=fsz<96?3:imp_v2_stream(b3+(c_sz&0),fsz) in sr!=0?(let e=emit_err(b3,18846,8704,19122) in (e>=0?sr:sr)):(let bo=out_reset(b3) in let bo1=rd64(bo,2448)!=0?out_cstr(out_cstr(out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(bo,19185),rd64(bo,2680)),19215),rd64(bo,2688)),19231),rd64(bo,2704)),19248),rd64(bo,2696)),18235),rd64(bo,2520)!=0?18247:18252),16845):out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(out_i64(out_cstr(bo,19266),rd64(bo,2680)),19301),rd64(bo,2688)),19315),rd64(bo,2704)),19330),rd64(bo,2696)),18337),rd64(bo,2520)),18347) in let fl=out_flush(bo1,1) in 0)) :
    total_len < 0 ? (let e = emit_err(b3, 19081, 8704, 19095) in (e >= 0 ? 1 : 1)) :
    ((total_len < 48 || memeq_at(b3, 2359296, 18657, 7) == 0 ||
      (buf_byte(b3, 2359296 + 7) != 49 && buf_byte(b3, 2359296 + 7) != 50)) ?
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
        (buf_byte(b5, 2359296 + 7) == 50 ?
          (let zp0 = rd64(b5, 2520) != 0 ? 0 :
             (let p0 = buf_app_cstr(b5, 10112, 0, 8192, 480) in
              let p1 = buf_app_u8(b5, 10112, p0, 47, 480) in
              let zw0 = buf_set_u64(b5, 10112 + p1, 8319106385751269744) in
              let zw1 = buf_set_u64(b5, 10112 + p1 + 8, 112) in
              (zw0 & 0) + (zw1 & 0) + write_file_atomic_len(b5, 10112, p1 + 9, 2359296, total_len)) in
           zp0 != 0 ?
             (let e = emit_err(b5, 16617, 10112, 16479) in (e >= 0 ? 1 : 1)) :
             (let zc = wr64(b5, 2664, 16) in
              let b2v = (zc & 0) + ((rcnt > 0) ? (iterate(imp_v2_count_step, rcnt, b5)) : (b5)) in
              let bo = out_reset(b2v) in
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
              let fl = out_flush(bo1, 1) in 0)) :
        (let po0 = buf_app_cstr(b5, 10112, 0, 8192, 500) in
         let po1 = buf_app_u8(b5, 10112, po0, 47, 500) in
         let po2 = buf_app_cstr(b5, 10112, po1, 16398, 500) in
         let po3 = buf_app_u8(b5, 10112, po2, 47, 500) in
         let pr0 = buf_app_cstr(b5, 11136, 0, 8192, 500) in
         let pr1 = buf_app_u8(b5, 11136, pr0, 47, 500) in
         let pr2 = buf_app_cstr(b5, 11136, pr1, 16406, 500) in
         let pr3 = buf_app_u8(b5, 11136, pr2, 47, 500) in
         let z2 = wr64(b5, 8524304, po3) + wr64(b5, 8524312, pr3) + wr64(b5, 2712, 0) + wr64(b5, 2664, 16) in
         let b6 = (z2 & 0) + ((rcnt > 0) ? (iterate(imp_apply_step, rcnt, b5)) : (b5)) in
         rd64(b6, 2672) != 0 ? rd64(b6, 2672) :
         (let bs0 = rd64(b6, 2520) == 0 ? fsync_dir(b6, 8192) : b6 in
          let z3 = wr64(bs0, 2712, 1) + wr64(bs0, 2664, 16) in
          let b7 = (z3 & 0) + ((rcnt > 0) ? (iterate(imp_apply_step, rcnt, bs0)) : (bs0)) in
          rd64(b7, 2672) != 0 ? rd64(b7, 2672) :
          (let bs1 = rd64(b7, 2520) == 0 ? fsync_dir(b7, 8192) : b7 in
           let bo = out_reset(bs1) in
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
           let fl = out_flush(bo1, 1) in 0)))))))))));

