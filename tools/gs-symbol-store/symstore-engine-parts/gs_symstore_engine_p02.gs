fn apply_patch_core(b:int, persist:int) -> int =
  let sym_id = rd64(b, 176) in
  let kind = rd64(b, 184) in
  let name_hash = rd64(b, 192) in
  let arity = rd64(b, 200) in
  let eff_mask = rd64(b, 208) in
  let body_hash = rd64(b, 216) in
  let base_sym_hash = rd64(b, 224) in
  let expected_root = rd64(b, 232) in
  let expected_shard_root = rd64(b, 240) in
  let prev_eff_mask = rd64(b, 248) in
  let tx_hash_in = rd64(b, 256) in
  let mode = rd64(b, 264) in
  (kind < 1 || kind > 8) ? 301 :
  ((arity < 0 || arity > 6) ? 303 :
  ((eff_mask < 0 || eff_mask > 127) ? 309 :
  ((prev_eff_mask >= 0 && (eff_mask & (0 - 1 - prev_eff_mask)) != 0) ? 308 :
  ((valid_hash_int(name_hash) == 0 || valid_hash_int(body_hash) == 0) ? 302 :
  (sym_id < 0 ? 302 :
  ((base_sym_hash >= 0 && base_sym_hash != 0 && valid_hash_int(base_sym_hash) == 0) ? 302 :
  ((expected_root >= 0 && valid_hash_int(expected_root) == 0) ? 302 :
  ((expected_shard_root >= 0 && valid_hash_int(expected_shard_root) == 0) ? 302 :
  (let sid = sym_shard_id(sym_id) in
   let new_sym_h = hash_symbol(kind, name_hash, arity, eff_mask, body_hash) in
   let tx_h0 = tx_hash_in >= 0 ? tx_hash_in : mix_step(mix_step(19937, sym_id + 1), new_sym_h) in
   let tx_h = tx_h0 == 0 ? 1 : tx_h0 in
   valid_hash_int(tx_h) == 0 ? 302 :
   (let cur_groot = mode == 2 || expected_root >= 0 ? compute_global_root_fn(b) : rd64(b, 272) in
    (expected_root >= 0 && expected_root != cur_groot) ? 304 :
    (let m = shard_meta(sid) in
     let cur_sroot = rd64(b, m) in
     (expected_shard_root >= 0 && expected_shard_root != cur_sroot) ? 304 :
     (let b1 = find_sym_in_shard(b, sid, sym_id) in
      let found_slot = rd64(b1, 144) in
      let free_slot = rd64(b1, 152) in
      let cur_sym_h = found_slot >= 0 ? rd64(b1, sym_slot_off(sid, found_slot) + 56) : 0 in
      (base_sym_hash >= 0 && cur_sym_h != base_sym_hash) ?
        (cur_sym_h == new_sym_h ?
          (let z = wr64(b1, 336, 1) + wr64(b1, 344, sid) + wr64(b1, 352, cur_sroot) + wr64(b1, 368, new_sym_h) in z >= -999999999 ? 0 : 0) :
          305) :
      ((base_sym_hash < 0 && cur_sym_h == new_sym_h) ?
        (let z = wr64(b1, 336, 1) + wr64(b1, 344, sid) + wr64(b1, 352, cur_sroot) + wr64(b1, 368, new_sym_h) in z >= -999999999 ? 0 : 0) :
      (let target_slot = found_slot >= 0 ? found_slot : free_slot in
       target_slot < 0 ? 311 :
       (let off = sym_slot_off(sid, target_slot) in
        let is_new = found_slot < 0 ? 1 : 0 in
        let z0 = wr64(b1, off, 1) + wr64(b1, off + 8, sym_id) + wr64(b1, off + 16, kind) + wr64(b1, off + 24, name_hash) +
                 wr64(b1, off + 32, arity) + wr64(b1, off + 40, eff_mask) + wr64(b1, off + 48, body_hash) + wr64(b1, off + 56, new_sym_h) in
        let old_cnt = rd64(b1, m + 24) in
        let new_sroot = z0 >= -999999999 ? compute_shard_root_incr(b1, sid, old_cnt, is_new, cur_sym_h, new_sym_h) : 1 in
        let new_seq = rd64(b1, m + 8) + 1 in
        let new_cnt = rd64(b1, m + 24) + is_new in
        let chain = txlog_hash(sid, new_seq, tx_h, new_sroot) in
        let z1 = wr64(b1, m, new_sroot) + wr64(b1, m + 8, new_seq) + wr64(b1, m + 16, 1) + wr64(b1, m + 24, new_cnt) + wr64(b1, m + 32, chain) in
        let new_groot = (z1 >= -999999999 && mode == 2) ? compute_global_root_fn(b1) : rd64(b1, 272) in
        let z2 = wr64(b1, 272, new_groot) + wr64(b1, 336, 0) + wr64(b1, 344, sid) + wr64(b1, 352, new_sroot) + wr64(b1, 368, new_sym_h) in
        let wp = (z2 >= -999999999 && persist != 0) ?
          append_wal_record(b1, sid, new_seq, sym_id, kind, name_hash, arity, eff_mask, body_hash, new_sym_h, tx_h, new_sroot, chain) : 0 in
        let hp = (wp >= -999999999 && persist != 0) ? persist_shard_head(b1, sid) : 0 in
        let mp = (hp >= -999999999 && persist != 0 && mode == 2) ? persist_refs_main(b1, new_groot, 1) : 0 in
        mp >= -999999999 ? 0 : 0)))))))))))))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn replay_skip_ws(b:int, i:int) -> int =
  let p = rd64(b, 296) in
  let e = rd64(b, 304) in
  p >= e ? b :
  (let c = buf_byte(b, 1081344 + p) in
   (c == 32 || c == 9 || c == 13 || c == 10) ? (wr64(b, 296, p + 1) >= -999999999 ? b : b) : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn replay_read_int_step(b:int, i:int) -> int =
  let p = rd64(b, 296) in
  let e = rd64(b, 304) in
  (p >= e || rd64(b, 72) == 2) ? b :
  (let c = buf_byte(b, 1081344 + p) in
   (c >= 48 && c <= 57) ?
     (let z = wr64(b, 64, rd64(b, 64) * 10 + (c - 48)) + wr64(b, 296, p + 1) + wr64(b, 72, 1) in z >= -999999999 ? b : b) :
     (wr64(b, 72, rd64(b, 72) == 1 ? 2 : 0) >= -999999999 ? b : b));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn replay_next_int(b:int) -> int =
  let p0 = rd64(b, 296) in
  let e0 = rd64(b, 304) in
  let b1 = (p0 < e0 && buf_byte(b, 1081344 + p0) == 32) ?
    (let p1 = p0 + 1 in
     let z1 = wr64(b, 296, p1) in
     (z1 >= -999999999 && p1 < e0 && buf_byte(b, 1081344 + p1) >= 48 && buf_byte(b, 1081344 + p1) <= 57) ? b : iterate(replay_skip_ws, 15, b)) :
    iterate(replay_skip_ws, 16, b) in
  let z = wr64(b1, 64, 0) + wr64(b1, 72, 0) in
  let b2 = z >= -999999999 ? iterate(replay_read_int_step, 24, b1) : b1 in
  rd64(b2, 72) == 0 ? -1 : rd64(b2, 64);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn replay_field_step(b:int, idx:int) -> int =
  let v = replay_next_int(b) in
  wr64(b, 12288 + idx * 8, v) >= -999999999 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn replay_one_rec(b:int, idx:int) -> int =
  rd64(b, 136) != 0 ? b :
  (let b1 = iterate(replay_skip_ws, 16, b) in
   rd64(b1, 296) >= rd64(b1, 304) ? b1 :
   (let b1p = iterate(replay_field_step, 12, b1) in
    let sid = rd64(b1p, 12288) in
    let seq = rd64(b1p, 12296) in
    let sym_id = rd64(b1p, 12304) in
    let kind = rd64(b1p, 12312) in
    let name_hash = rd64(b1p, 12320) in
    let arity = rd64(b1p, 12328) in
    let eff_mask = rd64(b1p, 12336) in
    let body_hash = rd64(b1p, 12344) in
    let sym_hash = rd64(b1p, 12352) in
    let tx_hash = rd64(b1p, 12360) in
    let new_root = rd64(b1p, 12368) in
    let chain = rd64(b1p, 12376) in
    (sid < 0 || sid >= 64 || seq < 1 || sym_id < 0 || chain < 1) ?
      (wr64(b1p, 136, 313) >= -999999999 ? b1p : b1p) :
    (let exp_chain = txlog_hash(sid, seq, tx_hash, new_root) in
     exp_chain != chain ?
       (wr64(b1p, 136, 313) >= -999999999 ? b1p : b1p) :
     (seq <= rd64(b1p, shard_meta(sid) + 8) ? b1p :
     (let b2 = find_sym_in_shard(b1p, sid, sym_id) in
      let slot = rd64(b2, 144) >= 0 ? rd64(b2, 144) : rd64(b2, 152) in
      slot < 0 ? (wr64(b2, 136, 313) >= -999999999 ? b2 : b2) :
      (let is_new = rd64(b2, 144) < 0 ? 1 : 0 in
       let off = sym_slot_off(sid, slot) in
       let old_sym_h = is_new != 0 ? 0 : rd64(b2, off + 56) in
       let m = shard_meta(sid) in
       let old_cnt = rd64(b2, m + 24) in
       let zpre = wr64(b2, 480, old_sym_h) in
       let z0 = zpre >= -999999999 ?
         (wr64(b2, off, 1) + wr64(b2, off + 8, sym_id) + wr64(b2, off + 16, kind) + wr64(b2, off + 24, name_hash) +
          wr64(b2, off + 32, arity) + wr64(b2, off + 40, eff_mask) + wr64(b2, off + 48, body_hash) + wr64(b2, off + 56, sym_hash)) : 0 in
       let sroot = z0 >= -999999999 ? compute_shard_root_incr(b2, sid, old_cnt, is_new, rd64(b2, 480), sym_hash) : 1 in
       sroot != new_root ?
         (wr64(b2, 136, 313) >= -999999999 ? b2 : b2) :
       (let z1 = wr64(b2, m, sroot) + wr64(b2, m + 8, seq) + wr64(b2, m + 24, old_cnt + is_new) + wr64(b2, m + 32, chain) +
                 wr64(b2, 128, rd64(b2, 128) + 1) in
        z1 >= -999999999 ? b2 : b2)))))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn wal_read_chunk_step(b:int, step:int) -> int =
  (rd64(b, 448) != 0 || rd64(b, 456) != 0) ? b :
  (let fd = rd64(b, 464) in
   let total = rd64(b, 440) in
   let rem = 2097150 - total in
   rem <= 0 ?
     (let probe = sys_read(fd, b + 1081344 + 2097150, 1) in
      probe == 0 ?
        (wr64(b, 448, 1) >= -999999999 ? b : b) :
        (wr64(b, 456, 313) >= -999999999 ? b : b)) :
     (let req = rem < 65536 ? rem : 65536 in
      let r = sys_read(fd, b + 1081344 + total, req) in
      r < 0 ?
        (wr64(b, 456, 313) >= -999999999 ? b : b) :
        (r == 0 ?
          (wr64(b, 448, 1) >= -999999999 ? b : b) :
          (wr64(b, 440, total + r) >= -999999999 ? b : b))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_load_sym_step(b:int, i:int) -> int =
  rd64(b, 136) != 0 ? b :
  (let pos = rd64(b, 584) in
   let endp = rd64(b, 608) in
   pos + 56 > endp ? (wr64(b, 136, 313) >= -999999999 ? b : b) :
   (let base = snap_buf_base() + pos in
    let sym_id = rd64(b, base) in
    let kind = rd64(b, base + 8) in
    let name_hash = rd64(b, base + 16) in
    let arity = rd64(b, base + 24) in
    let eff_mask = rd64(b, base + 32) in
    let body_hash = rd64(b, base + 40) in
    let sym_hash = rd64(b, base + 48) in
    let acc = mix_step(mix_step(mix_step(mix_step(mix_step(mix_step(mix_step(rd64(b, 568), sym_id), kind), name_hash), arity), eff_mask), body_hash), sym_hash) in
    let sid = rd64(b, 592) in
    (sym_id < 0 || sym_shard_id(sym_id) != sid || valid_hash_int(sym_hash) == 0 || kind < 1 || kind > 8 || arity < 0 || arity > 6 || eff_mask < 0 || eff_mask > 127) ?
      (wr64(b, 136, 313) >= -999999999 ? b : b) :
    (let b1 = find_sym_in_shard(b, sid, sym_id) in
     (rd64(b1, 144) >= 0 || rd64(b1, 152) < 0) ?
       (wr64(b1, 136, 313) >= -999999999 ? b1 : b1) :
     (let sl = rd64(b1, 152) in
      let off = sym_slot_off(sid, sl) in
      let z0 = wr64(b1, off, 1) + wr64(b1, off + 8, sym_id) + wr64(b1, off + 16, kind) + wr64(b1, off + 24, name_hash) +
               wr64(b1, off + 32, arity) + wr64(b1, off + 40, eff_mask) + wr64(b1, off + 48, body_hash) + wr64(b1, off + 56, sym_hash) in
      let sb = sarr_base(sid) in
      let z1 = wr64(b1, 472, sb) + wr64(b1, sb + i * 8, sym_hash) + wr64(b1, 496, i) + wr64(b1, 504, 0) +
               wr64(b1, 568, acc) + wr64(b1, 584, pos + 56) + wr64(b1, 576, rd64(b1, 576) + 1) in
      let b2 = (z0 >= -999999999 && z1 >= -999999999 && i > 0) ? iterate(sarr_bubble_left, i, b1) : b1 in
      b2))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_load_shard_step(b:int, sid:int) -> int =
  rd64(b, 136) != 0 ? b :
  (let mh = snap_buf_base() + 64 + sid * 40 in
   let sr = rd64(b, mh) in
   let sq = rd64(b, mh + 8) in
   let sc = rd64(b, mh + 16) in
   let ch = rd64(b, mh + 24) in
   let fl = rd64(b, mh + 32) in
   let acc = mix_step(mix_step(mix_step(mix_step(mix_step(rd64(b, 568), sr), sq), sc), ch), fl) in
   (sc < 0 || sc > 256 || sq < 0 || fl != 0 || valid_hash_int(sr) == 0) ?
     (wr64(b, 136, 313) >= -999999999 ? b : b) :
   (let z0 = wr64(b, 568, acc) + wr64(b, 592, sid) in
    let b1 = (z0 >= -999999999 && sc > 0) ? iterate(snap_load_sym_step, sc, b) : b in
    rd64(b1, 136) != 0 ? b1 :
    (let comp_r = sc == 0 ? 1 :
       (sc == 1 ? rd64(b1, sarr_base(sid)) :
        (let z2 = wr64(b1, 472, sarr_base(sid)) + wr64(b1, 80, sc) + wr64(b1, 88, rd64(b1, sarr_base(sid))) in
         let b2 = z2 >= -999999999 ? iterate(sarr_fold_step, sc, b1) : b1 in
         rd64(b2, 88))) in
     comp_r != sr ?
       (wr64(b1, 136, 313) >= -999999999 ? b1 : b1) :
     (let m = shard_meta(sid) in
      let zm = wr64(b1, m, sr) + wr64(b1, m + 8, sq) + wr64(b1, m + 16, 0) + wr64(b1, m + 24, sc) + wr64(b1, m + 32, ch) in
      zm >= -999999999 ? b1 : b1))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_hash_meta_step(b:int, sid:int) -> int =
  let mh = snap_buf_base() + 64 + sid * 40 in
  let acc = mix_step(mix_step(mix_step(mix_step(mix_step(rd64(b, 568), rd64(b, mh)), rd64(b, mh + 8)), rd64(b, mh + 16)), rd64(b, mh + 24)), rd64(b, mh + 32)) in
  wr64(b, 568, acc) >= -999999999 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_load_shard_syms_only(b:int, sid:int) -> int =
  rd64(b, 136) != 0 ? b :
  (let mh = snap_buf_base() + 64 + sid * 40 in
   let sr = rd64(b, mh) in
   let sq = rd64(b, mh + 8) in
   let sc = rd64(b, mh + 16) in
   let ch = rd64(b, mh + 24) in
   let fl = rd64(b, mh + 32) in
   (sc < 0 || sc > 256 || sq < 0 || fl != 0 || valid_hash_int(sr) == 0) ?
     (wr64(b, 136, 313) >= -999999999 ? b : b) :
   (let z0 = wr64(b, 592, sid) in
    let b1 = (z0 >= -999999999 && sc > 0) ? iterate(snap_load_sym_step, sc, b) : b in
    rd64(b1, 136) != 0 ? b1 :
    (let comp_r = sc == 0 ? 1 :
       (sc == 1 ? rd64(b1, sarr_base(sid)) :
        (let z2 = wr64(b1, 472, sarr_base(sid)) + wr64(b1, 80, sc) + wr64(b1, 88, rd64(b1, sarr_base(sid))) in
         let b2 = z2 >= -999999999 ? iterate(sarr_fold_step, sc, b1) : b1 in
         rd64(b2, 88))) in
     comp_r != sr ?
       (wr64(b1, 136, 313) >= -999999999 ? b1 : b1) :
     (let m = shard_meta(sid) in
      let zm = wr64(b1, m, sr) + wr64(b1, m + 8, sq) + wr64(b1, m + 16, 0) + wr64(b1, m + 24, sc) + wr64(b1, m + 32, ch) in
      zm >= -999999999 ? b1 : b1))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn load_binary_snapshot_fn(b:int) -> int =
  let plen = build_snapshot_path(b, 4608) in
  let fd = plen >= 0 ? sys_openat(-100, b + 4608, 0, 0) : -1 in
  fd < 0 ? 0 :
  (let zw = wr64(b, 440, 0) + wr64(b, 448, 0) + wr64(b, 456, 0) + wr64(b, 464, fd) in
   let bw = zw >= -999999999 ? iterate(wal_read_chunk_step, 1024, b) : b in
   let n = rd64(bw, 440) in
   let eof = rd64(bw, 448) in
   let rerr = rd64(bw, 456) in
   let c = sys_close(fd) in
   (rerr != 0 || eof == 0 || c != 0 || n < 2640) ? 313 :
   (let base = snap_buf_base() in
    let magic = rd64(bw, base) in
    let ver = rd64(bw, base + 8) in
    let epoch = rd64(bw, base + 16) in
    let nsh = rd64(bw, base + 24) in
    let total_syms = rd64(bw, base + 32) in
    let groot = rd64(bw, base + 40) in
    let pbytes = rd64(bw, base + 48) in
    let hsum = rd64(bw, base + 56) in
    let exp_pbytes = 2560 + total_syms * 56 in
    (magic != snap_magic() || ver != snap_version() || epoch < 1 || nsh != 64 || total_syms < 0 || total_syms > 16384 || valid_hash_int(groot) == 0 || pbytes != exp_pbytes || n != 64 + pbytes + 16) ? 313 :
    (hsum != snap_hdr_checksum(ver, epoch, nsh, total_syms, groot, pbytes) ? 313 :
    (let psum_f = rd64(bw, base + 64 + pbytes) in
     let emag = rd64(bw, base + 64 + pbytes + 8) in
     emag != snap_end_magic() ? 313 :
     (let b1 = reset_store_state(bw) in
      let z1 = wr64(b1, 568, 216613626) + wr64(b1, 576, 0) + wr64(b1, 584, 2624) + wr64(b1, 608, 64 + pbytes) + wr64(b1, 136, 0) in
      let bm = z1 >= -999999999 ? iterate(snap_hash_meta_step, 64, b1) : b1 in
      let b2 = iterate(snap_load_shard_syms_only, 64, bm) in
      let err = rd64(b2, 136) in
      err != 0 ? err :
      (let comp_psum0 = rd64(b2, 568) in
       let comp_psum = comp_psum0 == 0 ? 1 : comp_psum0 in
       (rd64(b2, 576) != total_syms || rd64(b2, 584) != 64 + pbytes || comp_psum != psum_f) ? 313 :
       (compute_global_root_fn(b2) != groot ? 313 :
        (let zf = wr64(b2, 272, groot) + wr64(b2, 512, epoch) + wr64(b2, 520, 1) + wr64(b2, 528, total_syms) in
         zf >= -999999999 ? 0 : 0))))))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn find_last_nl_step(b:int, i:int) -> int =
  rd64(b, 504) != 0 ? b :
  (let idx = rd64(b, 496) in
   idx < 0 ? (wr64(b, 504, 1) >= -999999999 ? b : b) :
   (buf_byte(b, 1081344 + idx) == 10 ?
     (wr64(b, 504, 1) + wr64(b, 488, idx) >= -999999999 ? b : b) :
     (wr64(b, 496, idx - 1) >= -999999999 ? b : b)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn wal_stream_step(b:int, step:int) -> int =
  (rd64(b, 448) != 0 || rd64(b, 456) != 0 || rd64(b, 136) != 0) ? b :
  (let fd = rd64(b, 464) in
   let used = rd64(b, 440) in
   used > 4096 ? (wr64(b, 456, 313) >= -999999999 ? b : b) :
   (let r = sys_read(fd, b + 1081344 + used, 65536) in
    r < 0 ? (wr64(b, 456, 313) >= -999999999 ? b : b) :
    (r == 0 ?
      (let ze = wr64(b, 448, 1) in
       (ze >= -999999999 && used == 0) ? b :
       (let zws = wr64(b, 296, 0) + wr64(b, 304, used) in
        let bws = zws >= -999999999 ? iterate(replay_skip_ws, 4096, b) : b in
        rd64(bws, 296) < used ? (wr64(bws, 456, 313) >= -999999999 ? bws : bws) : bws)) :
      (let total = used + r in
       let znl = wr64(b, 488, -1) + wr64(b, 496, total - 1) + wr64(b, 504, 0) in
       let bnl = znl >= -999999999 ? iterate(find_last_nl_step, 4096, b) : b in
       let last_nl = rd64(bnl, 488) in
       last_nl < 0 ?
         (total >= 4096 ? (wr64(bnl, 456, 313) >= -999999999 ? bnl : bnl) :
          (wr64(bnl, 440, total) >= -999999999 ? bnl : bnl)) :
       (let zrp = wr64(bnl, 296, 0) + wr64(bnl, 304, last_nl + 1) in
        let bp = zrp >= -999999999 ? iterate(replay_one_rec, 2048, bnl) : bnl in
        rd64(bp, 136) != 0 ? bp :
        (let bt = iterate(replay_skip_ws, 16, bp) in
         rd64(bt, 296) < rd64(bt, 304) ?
           (wr64(bt, 136, 313) >= -999999999 ? bt : bt) :
         (let tlen = total - (last_nl + 1) in
          let bc = tlen > 0 ? copy_bytes(bt, 1081344, 1081344 + last_nl + 1, tlen) : bt in
          wr64(bc, 440, tlen) >= -999999999 ? bc : bc)))))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn cmd_replay_fn(b:int, rebuild:int) -> int =
  let b0 = reset_store_state(b) in
  let z0 = wr64(b0, 128, 0) + wr64(b0, 136, 0) + wr64(b0, 520, 0) + wr64(b0, 528, 0) + wr64(b0, 512, 0) in
  let lrc = z0 >= -999999999 ? load_binary_snapshot_fn(b0) : 313 in
  lrc != 0 ? lrc :
  (let plen = build_wal_path(b0, 4608) in
   let fd = plen >= 0 ? sys_openat(-100, b0 + 4608, 0, 0) : -1 in
   fd < 0 ?
     (let groot = compute_global_root_fn(b0) in
      let z2 = wr64(b0, 272, groot) in
      let r = (z2 >= -999999999 && rebuild != 0) ? checkpoint_and_compact_fn(b0) : groot in
      r >= 0 ? 0 : 313) :
   (let zw = wr64(b0, 440, 0) + wr64(b0, 448, 0) + wr64(b0, 456, 0) + wr64(b0, 464, fd) in
    let bw = zw >= -999999999 ? iterate(wal_stream_step, 16384, b0) : b0 in
    let eof = rd64(bw, 448) in
    let rerr = rd64(bw, 456) in
    let perr = rd64(bw, 136) in
    let c = sys_close(fd) in
    (rerr != 0 || perr != 0 || eof == 0 || c != 0) ? 313 :
    (let groot = compute_global_root_fn(bw) in
     let z2 = wr64(bw, 272, groot) in
     let r = (z2 >= -999999999 && rebuild != 0) ? checkpoint_and_compact_fn(bw) : groot in
     r >= 0 ? 0 : 313)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn fill_in_buf(b:int) -> int =
  let r = sys_read(0, b + 3178496, 16384) in
  r <= 0 ? (wr64(b, 408, 1) + wr64(b, 392, 0) + wr64(b, 400, 0)) :
  (wr64(b, 392, 0) + wr64(b, 400, r));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn rl_copy_step(b:int, i:int) -> int =
  rd64(b, 416) != 0 ? b :
  (let r = sys_read(0, b + 5120 + i, 1) in
   r <= 0 ?
     (let z = wr64(b, 416, 1) + wr64(b, 40, i == 0 ? -1 : i) + wr64(b, 48, i == 0 ? 1 : 0) in z >= -999999999 ? b : b) :
   (let ch = buf_byte(b, 5120 + i) in
    ch == 10 ?
      (let z = buf_set_byte(b, 5120 + i, 0) + wr64(b, 40, i) + wr64(b, 416, 1) in z >= -999999999 ? b : b) :
      (let z = wr64(b, 40, i + 1) in z >= -999999999 ? b : b)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn read_line(b:int) -> int =
  let z = wr64(b, 40, 0) + wr64(b, 48, 0) + wr64(b, 416, 0) in
  let b1 = z >= -999999999 ? iterate(rl_copy_step, 1020, b) : b in
  let n = rd64(b1, 40) in
  n >= 0 ? (let z1 = buf_set_byte(b1, 5120 + n, 0) in z1 >= -999999999 ? n : n) : -1;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn line_skip_ws(b:int, i:int) -> int =
  let p = rd64(b, 56) in
  let n = rd64(b, 40) in
  p >= n ? b :
  (let c = buf_byte(b, 5120 + p) in
   (c == 32 || c == 9 || c == 13) ? (wr64(b, 56, p + 1) >= -999999999 ? b : b) : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn line_int_step(b:int, i:int) -> int =
  let p = rd64(b, 56) in
  let n = rd64(b, 40) in
  (p >= n || rd64(b, 72) == 2) ? b :
  (let c = buf_byte(b, 5120 + p) in
   (c == 45 && rd64(b, 72) == 0) ?
     (let z = wr64(b, 8, 1) + wr64(b, 56, p + 1) + wr64(b, 72, 1) in z >= -999999999 ? b : b) :
   ((c >= 48 && c <= 57) ?
     (let z = wr64(b, 64, rd64(b, 64) * 10 + (c - 48)) + wr64(b, 56, p + 1) + wr64(b, 72, 1) in z >= -999999999 ? b : b) :
     (wr64(b, 72, rd64(b, 72) == 1 ? 2 : 0) >= -999999999 ? b : b)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn line_next_int(b:int) -> int =
  let b1 = iterate(line_skip_ws, 16, b) in
  let z = wr64(b1, 64, 0) + wr64(b1, 72, 0) + wr64(b1, 8, 0) in
  let b2 = z >= -999999999 ? iterate(line_int_step, 24, b1) : b1 in
  let v = rd64(b2, 64) in
  rd64(b2, 8) != 0 ? (0 - v) : v;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn patch_field_step(b:int, idx:int) -> int =
  let v = line_next_int(b) in
  wr64(b, 176 + idx * 8, v) >= -999999999 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn serve_one_step(b:int, iter_i:int) -> int =
  rd64(b, 120) != 0 ? b :
  (let n = read_line(b) in
   n < 0 ? (wr64(b, 120, 1) >= -999999999 ? b : b) :
   (n == 0 ? b :
    (let c0 = buf_byte(b, 5120) in
     c0 == 81 ?
       (let c1 = buf_byte(b, 5121) in
        c1 == 85 && buf_byte(b, 5122) == 73 ?
          (wr64(b, 120, 1) >= -999999999 ? b : b) :
        (let c6 = buf_byte(b, 5126) in
         c6 == 82 ?
           (let gr = compute_global_root_fn(b) in
            let bo = out_reset(b) in
            let bo1 = out_byte(bo, 79) in
            let bo2 = out_byte(bo1, 75) in
            let bo3 = out_byte(bo2, 32) in
            let bo4 = out_i64(bo3, gr) in
            let bo5 = out_byte(bo4, 10) in
            out_flush(bo5, 1) >= -999999999 ? b : b) :
         (c6 == 83 && buf_byte(b, 5127) == 72 ?
           (let z = wr64(b, 56, 12) in
            let sid = z >= -999999999 ? line_next_int(b) : -1 in
            (sid < 0 || sid >= 64) ? (emit_err_code(b, 311) >= -999999999 ? b : b) :
            (let m = shard_meta(sid) in
             let bo = out_reset(b) in
             let bo1 = out_byte(bo, 79) in
             let bo2 = out_byte(bo1, 75) in
             let bo3 = out_byte(bo2, 32) in
             let bo4 = out_i64(bo3, sid) in
             let bo5 = out_byte(bo4, 32) in
             let bo6 = out_i64(bo5, rd64(b, m)) in
             let bo7 = out_byte(bo6, 32) in
             let bo8 = out_i64(bo7, rd64(b, m + 8)) in
             let bo9 = out_byte(bo8, 32) in
             let bo10 = out_i64(bo9, rd64(b, m + 24)) in
             let bo11 = out_byte(bo10, 10) in
             out_flush(bo11, 1) >= -999999999 ? b : b)) :
         (
          let z = wr64(b, 56, 10) in
          let sym_id = z >= -999999999 ? line_next_int(b) : -1 in
          sym_id < 0 ? (emit_err_code(b, 302) >= -999999999 ? b : b) :
          (let sid = sym_shard_id(sym_id) in
           let b1 = find_sym_in_shard(b, sid, sym_id) in
           let sl = rd64(b1, 144) in
           sl < 0 ? (emit_err_code(b1, 306) >= -999999999 ? b1 : b1) :
           (let off = sym_slot_off(sid, sl) in
            let bo = out_reset(b1) in
            let bo1 = out_byte(bo, 79) in
            let bo2 = out_byte(bo1, 75) in
            let bo3 = out_byte(bo2, 32) in
            let bo4 = out_i64(bo3, sym_id) in
            let bo5 = out_byte(bo4, 32) in
            let bo6 = out_i64(bo5, sid) in
            let bo7 = out_byte(bo6, 32) in
            let bo8 = out_i64(bo7, rd64(b1, shard_meta(sid))) in
            let bo9 = out_byte(bo8, 32) in
            let bo10 = out_i64(bo9, rd64(b1, off + 16)) in
            let bo11 = out_byte(bo10, 32) in
            let bo12 = out_i64(bo11, rd64(b1, off + 24)) in
            let bo13 = out_byte(bo12, 32) in
            let bo14 = out_i64(bo13, rd64(b1, off + 32)) in
            let bo15 = out_byte(bo14, 32) in
            let bo16 = out_i64(bo15, rd64(b1, off + 40)) in
            let bo17 = out_byte(bo16, 32) in
            let bo18 = out_i64(bo17, rd64(b1, off + 48)) in
            let bo19 = out_byte(bo18, 32) in
            let bo20 = out_i64(bo19, rd64(b1, off + 56)) in
            let bo21 = out_byte(bo20, 10) in
            out_flush(bo21, 1) >= -999999999 ? b1 : b1)))))) :
     c0 == 80 ?
       (let z0 = wr64(b, 56, 6) in
        let bp = z0 >= -999999999 ? iterate(patch_field_step, 12, b) : b in
        let sym_id = rd64(bp, 176) in
        let rc = apply_patch_core(bp, 1) in
        rc != 0 ? (emit_err_code(b, rc) >= -999999999 ? b : b) :
        (let bo = out_reset(b) in
         let sid = rd64(b, 344) in
         let bo1 = out_byte(bo, 79) in
         let bo2 = out_byte(bo1, 75) in
         let bo3 = out_byte(bo2, 32) in
         let bo4 = out_i64(bo3, rd64(b, 336)) in
         let bo5 = out_byte(bo4, 32) in
         let bo6 = out_i64(bo5, sym_id) in
         let bo7 = out_byte(bo6, 32) in
         let bo8 = out_i64(bo7, sid) in
         let bo9 = out_byte(bo8, 32) in
         let bo10 = out_i64(bo9, rd64(b, 352)) in
         let bo11 = out_byte(bo10, 32) in
         let bo12 = out_i64(bo11, rd64(b, 368)) in
         let bo13 = out_byte(bo12, 32) in
         let bo14 = out_i64(bo13, rd64(b, 272)) in
         let bo15 = out_byte(bo14, 32) in
         let bo16 = out_i64(bo15, rd64(b, shard_meta(sid) + 8)) in
         let bo17 = out_byte(bo16, 10) in
         out_flush(bo17, 1) >= -999999999 ? b : b)) :
     c0 == 67 ?
       (let gr = checkpoint_and_compact_fn(b) in
        gr < 0 ? (emit_err_code(b, 313) >= -999999999 ? b : b) :
        (let bo = out_reset(b) in
         let bo1 = out_byte(bo, 79) in
         let bo2 = out_byte(bo1, 75) in
         let bo3 = out_byte(bo2, 32) in
         let bo4 = out_i64(bo3, gr) in
         let bo5 = out_byte(bo4, 32) in
         let bo6 = out_i64(bo5, rd64(b, 512)) in
         let bo7 = out_byte(bo6, 32) in
         let bo8 = out_i64(bo7, rd64(b, 528)) in
         let bo9 = out_byte(bo8, 32) in
         let bo10 = out_i64(bo9, rd64(b, 624)) in
         let bo11 = out_byte(bo10, 10) in
         out_flush(bo11, 1) >= -999999999 ? b : b)) :
     c0 == 83 ?
       (let gr = snapshot_epoch_fn(b) in
        gr < 0 ? (emit_err_code(b, 313) >= -999999999 ? b : b) :
        (let bo = out_reset(b) in
         let bo1 = out_byte(bo, 79) in
         let bo2 = out_byte(bo1, 75) in
         let bo3 = out_byte(bo2, 32) in
         let bo4 = out_i64(bo3, gr) in
         let bo5 = out_byte(bo4, 32) in
         let bo6 = out_i64(bo5, rd64(b, 280)) in
         let bo7 = out_byte(bo6, 10) in
         out_flush(bo7, 1) >= -999999999 ? b : b)) :
     c0 == 82 ?
       (let z = wr64(b, 56, 7) in
        let reb = z >= -999999999 ? line_next_int(b) : 0 in
        let rc = cmd_replay_fn(b, reb) in
        rc != 0 ? (emit_err_code(b, rc) >= -999999999 ? b : b) :
        (let bo = out_reset(b) in
         let bo1 = out_byte(bo, 79) in
         let bo2 = out_byte(bo1, 75) in
         let bo3 = out_byte(bo2, 32) in
         let bo4 = out_i64(bo3, rd64(b, 272)) in
         let bo5 = out_byte(bo4, 32) in
         let bo6 = out_i64(bo5, rd64(b, 128)) in
         let bo7 = out_byte(bo6, 10) in
         out_flush(bo7, 1) >= -999999999 ? b : b)) :
     (emit_err_code(b, 310) >= -999999999 ? b : b))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn run_selftest(b:int) -> int =
  let b1 = reset_store_state(b) in
  let z1 = wr64(b1, 176, 1) + wr64(b1, 184, 1) + wr64(b1, 192, 101) + wr64(b1, 200, 1) +
           wr64(b1, 208, 1) + wr64(b1, 216, 1001) + wr64(b1, 224, -1) + wr64(b1, 232, -1) +
           wr64(b1, 240, -1) + wr64(b1, 248, -1) + wr64(b1, 256, 5001) + wr64(b1, 264, 1) in
  let r1 = z1 >= -999999999 ? apply_patch_core(b1, 0) : 999 in
  let sh1 = rd64(b1, 368) in
  let sr1 = rd64(b1, 352) in
  let r2 = apply_patch_core(b1, 0) in
  let idemp = rd64(b1, 336) in
  let z3 = wr64(b1, 216, 2002) + wr64(b1, 224, sh1 + 1) in
  let r3 = z3 >= -999999999 ? apply_patch_core(b1, 0) : 999 in
  let z4 = wr64(b1, 224, -1) + wr64(b1, 240, sr1 + 1) in
  let r4 = z4 >= -999999999 ? apply_patch_core(b1, 0) : 999 in
  let z5 = wr64(b1, 240, -1) + wr64(b1, 208, 3) + wr64(b1, 248, 1) in
  let r5 = z5 >= -999999999 ? apply_patch_core(b1, 0) : 999 in
  let z6 = wr64(b1, 208, 1) + wr64(b1, 248, -1) + wr64(b1, 184, 99) in
  let r6 = z6 >= -999999999 ? apply_patch_core(b1, 0) : 999 in
  let z7 = wr64(b1, 184, 1) + wr64(b1, 200, 9) in
  let r7 = z7 >= -999999999 ? apply_patch_core(b1, 0) : 999 in
  let ok = (r1 == 0 && r2 == 0 && idemp == 1 && r3 == 305 && r4 == 304 && r5 == 308 && r6 == 301 && r7 == 303) ? 1 : 0 in
  let bo = out_reset(b1) in
  let bo1 = out_byte(bo, ok != 0 ? 80 : 70) in
  let bo2 = out_byte(bo1, ok != 0 ? 65 : 65) in
  let bo3 = out_byte(bo2, ok != 0 ? 83 : 73) in
  let bo4 = out_byte(bo3, ok != 0 ? 83 : 76) in
  let bo5 = out_byte(bo4, 32) in
  let bo6 = out_i64(bo5, ok != 0 ? 7 : 0) in
  let bo7 = out_byte(bo6, 10) in
  let fl = out_flush(bo7, 1) in
  fl >= -999999999 ? (ok != 0 ? 0 : 1) : 1;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn cmd_serve_fn(b:int) -> int =
  let b1 = copy_argv(b, 2, 4096) in
  let slen = rd64(b1, 8) in
  let z = wr64(b1, 360, slen) + wr64(b1, 120, 0) + wr64(b1, 392, 0) + wr64(b1, 400, 0) + wr64(b1, 408, 0) + wr64(b1, 512, 0) + wr64(b1, 520, 0) + wr64(b1, 528, 0) in
  let b2 = z >= -999999999 ? reset_store_state(b1) : b1 in
  let ed = ensure_store_dirs_fn(b2) in
  let wf = ed >= -999999999 ? open_wal_append(b2) : -1 in
  wf < 0 ? 310 :
  (let b3 = iterate(serve_one_step, 100000, b2) in
   let c = sys_close(rd64(b3, 104)) in
   c >= -999999999 ? 0 : 0);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(4194304) in
  let argc = cli_argc() in
  argc < 2 ? emit_err_code(b, 310) :
  (let b1 = copy_argv(b, 1, 7680) in
   let c0 = buf_byte(b1, 7680) in
   c0 == 45 ? run_selftest(b1) :
   ((c0 == 115 && argc >= 3) ? cmd_serve_fn(b1) : emit_err_code(b1, 310)));
