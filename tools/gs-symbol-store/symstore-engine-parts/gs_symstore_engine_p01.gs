
effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  acc + buf_set_byte(b, off + i, (v >> (i << 3)) & 255);

fn wr64(b:int, off:int, v:int) -> int =
  iterate(wr64_step, 8, 0, b, off, v);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn norm_hash(x:int) -> int =
  let r = x % 2147483647 in
  r < 0 ? r + 2147483647 : r;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn mix_step(acc:int, val:int) -> int =
  norm_hash((norm_hash(acc) * 65599) + norm_hash(val) + 17);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn hash_symbol(kind:int, name_hash:int, arity:int, eff_mask:int, body_hash:int) -> int =
  let h1 = mix_step(216613626, kind) in
  let h2 = mix_step(h1, name_hash) in
  let h3 = mix_step(h2, arity) in
  let h4 = mix_step(h3, eff_mask) in
  let h5 = mix_step(h4, body_hash) in
  h5 == 0 ? 1 : h5;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn combine_pair(left_h:int, right_h:int) -> int =
  let a = norm_hash(left_h) in
  let bb = norm_hash(right_h) in
  let lo = a <= bb ? a : bb in
  let hi = a <= bb ? bb : a in
  let h = mix_step(mix_step(911382323, lo), hi) in
  h == 0 ? 1 : h;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sym_shard_id(sym_id:int) -> int =
  ((sym_id % 64) + 64) % 64;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn txlog_hash(shard_id:int, seq:int, tx_hash:int, new_root:int) -> int =
  let h1 = mix_step(334214459, shard_id) in
  let h2 = mix_step(h1, seq) in
  let h3 = mix_step(h2, tx_hash) in
  let h4 = mix_step(h3, new_root) in
  h4 == 0 ? 1 : h4;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn valid_hash_int(v:int) -> int =
  (v > 0 && v < 2147483647) ? 1 : 0;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn out_reset(b:int) -> int =
  wr64(b, 32, 0) >= 0 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn out_byte(b:int, ch:int) -> int =
  let p = rd64(b, 32) in
  p >= 1020 ? b :
  (let z = buf_set_byte(b, 6144 + p, ch & 255) + wr64(b, 32, p + 1) in z >= -999999999 ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn out_i64_rev_step(b:int, i:int) -> int =
  let v = rd64(b, 336) in
  let cnt = rd64(b, 344) in
  v == 0 && cnt > 0 ? b :
  (let d = v % 10 in
   let z = buf_set_byte(b, 7168 + cnt, 48 + d) + wr64(b, 336, v / 10) + wr64(b, 344, cnt + 1) in
   z >= -999999999 ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn out_i64_emit_step(b:int, i:int) -> int =
  let cnt = rd64(b, 344) in
  i >= cnt ? b :
  out_byte(b, buf_byte(b, 7168 + (cnt - 1 - i)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn out_i64(b:int, val:int) -> int =
  let b1 = val < 0 ? out_byte(b, 45) : b in
  let av = val < 0 ? (0 - val) : val in
  let z = wr64(b1, 336, av) + wr64(b1, 344, 0) in
  let b2 = z >= -999999999 ? iterate(out_i64_rev_step, 20, b1) : b1 in
  iterate(out_i64_emit_step, rd64(b2, 344), b2);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn out_flush(b:int, fd:int) -> int =
  let len = rd64(b, 32) in
  len <= 0 ? 0 : sys_write(fd, b + 6144, len);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn buf_byte_app(b:int, base:int, pos:int, ch:int) -> int =
  let z = buf_set_byte(b, base + pos, ch & 255) in
  z >= -999999999 ? pos + 1 : pos + 1;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn buf_i64_app_rev(b:int, i:int) -> int =
  let v = rd64(b, 336) in
  let cnt = rd64(b, 344) in
  v == 0 && cnt > 0 ? b :
  (let d = v % 10 in
   let z = buf_set_byte(b, 7168 + cnt, 48 + d) + wr64(b, 336, v / 10) + wr64(b, 344, cnt + 1) in
   z >= -999999999 ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn buf_i64_app_emit(b:int, i:int) -> int =
  let cnt = rd64(b, 344) in
  i >= cnt ? b :
  (let base = rd64(b, 24) in
   let pos = rd64(b, 8) in
   let z = buf_set_byte(b, base + pos, buf_byte(b, 7168 + (cnt - 1 - i))) + wr64(b, 8, pos + 1) in
   z >= -999999999 ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn buf_append_i64(b:int, base:int, pos:int, val:int) -> int =
  let p0 = val < 0 ? buf_byte_app(b, base, pos, 45) : pos in
  let av = val < 0 ? (0 - val) : val in
  let z = wr64(b, 336, av) + wr64(b, 344, 0) + wr64(b, 24, base) + wr64(b, 8, p0) in
  let b1 = z >= -999999999 ? iterate(buf_i64_app_rev, 20, b) : b in
  let b2 = iterate(buf_i64_app_emit, rd64(b1, 344), b1) in
  rd64(b2, 8);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn copy_bytes_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 24) + i, buf_byte(b, rd64(b, 16) + i)) in
  z >= -999999999 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  let z = wr64(b, 24, dst) + wr64(b, 16, src) in
  (n > 0 && z >= -999999999) ? iterate(copy_bytes_step, n, b) : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 0) != 0 ? b :
  (let c = cli_argv_byte(rd64(b, 16), i) in
   c == 0 ?
     (let z = buf_set_byte(b, rd64(b, 24) + i, 0) + wr64(b, 0, 1) + wr64(b, 8, i) in z >= -999999999 ? b : b) :
     (let z = buf_set_byte(b, rd64(b, 24) + i, c) + wr64(b, 8, i + 1) in z >= -999999999 ? b : b));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 16, idx) + wr64(b, 24, dst) in
  let b1 = z >= -999999999 ? iterate(copy_argv_step, 500, b) : b in
  b1;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn hex_ch(v:int) -> int =
  v < 10 ? 48 + v : 87 + v;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn shard_meta(sid:int) -> int = 8192 + sid * 64;
effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sym_slot_off(sid:int, slot:int) -> int = 16384 + ((sid * 256) + slot) * 64;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn init_shard_step(b:int, sid:int) -> int =
  let m = shard_meta(sid) in
  let z = wr64(b, m, 1) + wr64(b, m + 8, 0) + wr64(b, m + 16, 0) + wr64(b, m + 24, 0) + wr64(b, m + 32, 0) in
  z >= -999999999 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn init_all_shards(b:int) -> int =
  iterate(init_shard_step, 64, b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn zero_slot_step(b:int, i:int) -> int =
  wr64(b, 16384 + i * 64, 0) >= -999999999 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn reset_store_state(b:int) -> int =
  let b1 = init_all_shards(b) in
  let b2 = iterate(zero_slot_step, 16384, b1) in
  let z = wr64(b2, 272, 1) + wr64(b2, 280, 0) + wr64(b2, 288, 0) + wr64(b2, 376, 0) in
  z >= -999999999 ? b2 : b2;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sym_hash_bucket(sym_id:int) -> int =
  ((norm_hash(sym_id) * 40503) >> 8) & 255;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn find_sym_step(b:int, step:int) -> int =
  rd64(b, 424) != 0 ? b :
  (let slot = (rd64(b, 432) + step + 2) & 255 in
   let off = sym_slot_off(rd64(b, 168), slot) in
   let used = rd64(b, off) in
   used == 0 ?
     (let z = wr64(b, 152, slot) + wr64(b, 424, 1) in z >= -999999999 ? b : b) :
     (rd64(b, off + 8) == rd64(b, 160) ?
       (let z = wr64(b, 144, slot) + wr64(b, 424, 1) in z >= -999999999 ? b : b) :
       b));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn find_sym_in_shard(b:int, sid:int, sym_id:int) -> int =
  let start = sym_hash_bucket(sym_id) in
  let z = wr64(b, 168, sid) + wr64(b, 160, sym_id) + wr64(b, 144, -1) + wr64(b, 152, -1) + wr64(b, 424, 0) + wr64(b, 432, start) in
  let off0 = sym_slot_off(sid, start) in
  let u0 = z >= -999999999 ? rd64(b, off0) : 0 in
  u0 == 0 ?
    (wr64(b, 152, start) + wr64(b, 424, 1) >= -999999999 ? b : b) :
    (rd64(b, off0 + 8) == sym_id ?
      (wr64(b, 144, start) + wr64(b, 424, 1) >= -999999999 ? b : b) :
      (let s1 = (start + 1) & 255 in
       let off1 = sym_slot_off(sid, s1) in
       let u1 = rd64(b, off1) in
       u1 == 0 ?
         (wr64(b, 152, s1) + wr64(b, 424, 1) >= -999999999 ? b : b) :
         (rd64(b, off1 + 8) == sym_id ?
           (wr64(b, 144, s1) + wr64(b, 424, 1) >= -999999999 ? b : b) :
           iterate(find_sym_step, 254, b))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn collect_hash_step(b:int, slot:int) -> int =
  let off = sym_slot_off(rd64(b, 168), slot) in
  rd64(b, off) == 0 ? b :
  (let c = rd64(b, 80) in
   let h = rd64(b, off + 56) in
   let z = wr64(b, 12288 + c * 8, h) + wr64(b, 80, c + 1) in
   z >= -999999999 ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sort_insert_step(b:int, j:int) -> int =
  let idx = rd64(b, 96) in
  idx <= 0 ? b :
  (let a = rd64(b, 12288 + (idx - 1) * 8) in
   let cur = rd64(b, 12288 + idx * 8) in
   a <= cur ? b :
   (let z = wr64(b, 12288 + (idx - 1) * 8, cur) + wr64(b, 12288 + idx * 8, a) + wr64(b, 96, idx - 1) in
    z >= -999999999 ? b : b));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sort_outer_step(b:int, i:int) -> int =
  i == 0 ? b :
  (i >= rd64(b, 80) ? b :
   (let z = wr64(b, 96, i) in
    z >= -999999999 ? iterate(sort_insert_step, i, b) : b));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn fold_shard_step(b:int, i:int) -> int =
  let cnt = rd64(b, 80) in
  i == 0 || i >= cnt ? b :
  (let acc = rd64(b, 88) in
   let h = rd64(b, 12288 + i * 8) in
   wr64(b, 88, combine_pair(acc, h)) >= -999999999 ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sarr_base(sid:int) -> int = 3276800 + sid * 2048;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sarr_bubble_left(b:int, j:int) -> int =
  rd64(b, 504) != 0 ? b :
  (let idx = rd64(b, 496) in
   idx <= 0 ? (wr64(b, 504, 1) >= -999999999 ? b : b) :
   (let base = rd64(b, 472) in
    let a = rd64(b, base + (idx - 1) * 8) in
    let cur = rd64(b, base + idx * 8) in
    a <= cur ?
      (wr64(b, 504, 1) >= -999999999 ? b : b) :
      (let z = wr64(b, base + (idx - 1) * 8, cur) + wr64(b, base + idx * 8, a) + wr64(b, 496, idx - 1) in
       z >= -999999999 ? b : b)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sarr_bubble_right(b:int, j:int) -> int =
  rd64(b, 504) != 0 ? b :
  (let idx = rd64(b, 496) in
   let cnt = rd64(b, 80) in
   idx + 1 >= cnt ? (wr64(b, 504, 1) >= -999999999 ? b : b) :
   (let base = rd64(b, 472) in
    let cur = rd64(b, base + idx * 8) in
    let nxt = rd64(b, base + (idx + 1) * 8) in
    cur <= nxt ?
      (wr64(b, 504, 1) >= -999999999 ? b : b) :
      (let z = wr64(b, base + idx * 8, nxt) + wr64(b, base + (idx + 1) * 8, cur) + wr64(b, 496, idx + 1) in
       z >= -999999999 ? b : b)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sarr_find_old(b:int, i:int) -> int =
  rd64(b, 504) != 0 ? b :
  (let base = rd64(b, 472) in
   rd64(b, base + i * 8) == rd64(b, 480) ?
     (let z = wr64(b, base + i * 8, rd64(b, 488)) + wr64(b, 496, i) + wr64(b, 504, 1) in
      z >= -999999999 ? b : b) :
     b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn sarr_fold_step(b:int, i:int) -> int =
  let cnt = rd64(b, 80) in
  i == 0 || i >= cnt ? b :
  (let acc = rd64(b, 88) in
   let h = rd64(b, rd64(b, 472) + i * 8) in
   wr64(b, 88, combine_pair(acc, h)) >= -999999999 ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn compute_shard_root_incr(b:int, sid:int, old_cnt:int, is_new:int, old_h:int, new_h:int) -> int =
  (is_new == 0 && old_h == new_h) ? rd64(b, shard_meta(sid)) :
  (let base = sarr_base(sid) in
   let cnt = is_new != 0 ? old_cnt + 1 : old_cnt in
   let z0 = wr64(b, 472, base) + wr64(b, 480, old_h) + wr64(b, 488, new_h) + wr64(b, 80, cnt) + wr64(b, 504, 0) in
   let b1 = z0 >= -999999999 ?
     (is_new != 0 ?
       (let zi = wr64(b, base + old_cnt * 8, new_h) + wr64(b, 496, old_cnt) in
        zi >= -999999999 ? (old_cnt > 0 ? iterate(sarr_bubble_left, old_cnt, b) : b) : b) :
       (let bf = iterate(sarr_find_old, old_cnt, b) in
        let pos = rd64(bf, 496) in
        let zr = wr64(bf, 504, 0) in
        zr >= -999999999 ?
          (new_h < old_h ?
            (pos > 0 ? iterate(sarr_bubble_left, pos, bf) : bf) :
            (pos + 1 < old_cnt ? iterate(sarr_bubble_right, old_cnt - 1 - pos, bf) : bf)) :
          bf)) :
     b in
   cnt == 0 ? 1 :
   (cnt == 1 ? rd64(b1, base) :
    (let z2 = wr64(b1, 88, rd64(b1, base)) in
     let b2 = z2 >= -999999999 ? iterate(sarr_fold_step, cnt, b1) : b1 in
     rd64(b2, 88))));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn compute_shard_root_fn(b:int, sid:int) -> int =
  let z = wr64(b, 168, sid) + wr64(b, 80, 0) in
  let b1 = z >= -999999999 ? iterate(collect_hash_step, 256, b) : b in
  let cnt = rd64(b1, 80) in
  cnt == 0 ? 1 :
  (cnt == 1 ? rd64(b1, 12288) :
   (let b2 = iterate(sort_outer_step, cnt, b1) in
    let z2 = wr64(b2, 88, rd64(b2, 12288)) in
    let b3 = z2 >= -999999999 ? iterate(fold_shard_step, cnt, b2) : b2 in
    rd64(b3, 88)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn load_roots_step(b:int, i:int) -> int =
  let r = rd64(b, shard_meta(i)) in
  wr64(b, 14336 + i * 8, r) >= -999999999 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn fold_lvl_step(b:int, i:int) -> int =
  let a = rd64(b, 14336 + i * 16) in
  let bb = rd64(b, 14336 + i * 16 + 8) in
  wr64(b, 14336 + i * 8, combine_pair(a, bb)) >= -999999999 ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn compute_global_root_fn(b:int) -> int =
  let b1 = iterate(load_roots_step, 64, b) in
  let b2 = iterate(fold_lvl_step, 32, b1) in
  let b3 = iterate(fold_lvl_step, 16, b2) in
  let b4 = iterate(fold_lvl_step, 8, b3) in
  let b5 = iterate(fold_lvl_step, 4, b4) in
  let b6 = iterate(fold_lvl_step, 2, b5) in
  let b7 = iterate(fold_lvl_step, 1, b6) in
  rd64(b7, 14336);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn build_store_sub(b:int, dst:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  let slen = rd64(b, 360) in
  let b1 = copy_bytes(b, dst, 4096, slen) in
  let p = slen in
  let p1 = c0 != 0 ? buf_byte_app(b1, dst, p, c0) : p in
  let p2 = c1 != 0 ? buf_byte_app(b1, dst, p1, c1) : p1 in
  let p3 = c2 != 0 ? buf_byte_app(b1, dst, p2, c2) : p2 in
  let p4 = c3 != 0 ? buf_byte_app(b1, dst, p3, c3) : p3 in
  let p5 = c4 != 0 ? buf_byte_app(b1, dst, p4, c4) : p4 in
  let p6 = c5 != 0 ? buf_byte_app(b1, dst, p5, c5) : p5 in
  buf_set_byte(b1, dst + p6, 0) >= -999999999 ? p6 : p6;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn ensure_store_dirs_fn(b:int) -> int =
  let m0 = sys_mkdir(b + 4096, 493) in
  let p1 = build_store_sub(b, 4608, 47, 114, 101, 102, 115, 0) in
  let m1 = p1 >= 0 ? sys_mkdir(b + 4608, 493) : -1 in
  let p2 = build_store_sub(b, 4608, 47, 116, 120, 108, 111, 103) in
  let m2 = p2 >= 0 ? sys_mkdir(b + 4608, 493) : -1 in
  let p3 = build_store_sub(b, 4608, 47, 108, 111, 99, 107, 115) in
  let m3 = p3 >= 0 ? sys_mkdir(b + 4608, 493) : -1 in
  let p4 = build_store_sub(b, 4608, 47, 114, 101, 102, 115, 47) in
  let p4b = buf_byte_app(b, 4608, p4, 115) in
  let p4c = buf_byte_app(b, 4608, p4b, 104) in
  let p4d = buf_byte_app(b, 4608, p4c, 97) in
  let p4e = buf_byte_app(b, 4608, p4d, 114) in
  let p4f = buf_byte_app(b, 4608, p4e, 100) in
  let p4g = buf_byte_app(b, 4608, p4f, 115) in
  let z4 = buf_set_byte(b, 4608 + p4g, 0) in
  let m4 = z4 >= -999999999 ? sys_mkdir(b + 4608, 493) : -1 in
  (m0 + m1 + m2 + m3 + m4) >= -999999999 ? 0 : 0;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn build_wal_path(b:int, dst:int) -> int =
  let p = build_store_sub(b, dst, 47, 116, 120, 108, 111, 103) in
  let p1 = buf_byte_app(b, dst, p, 47) in
  let p2 = buf_byte_app(b, dst, p1, 101) in
  let p3 = buf_byte_app(b, dst, p2, 110) in
  let p4 = buf_byte_app(b, dst, p3, 103) in
  let p5 = buf_byte_app(b, dst, p4, 105) in
  let p6 = buf_byte_app(b, dst, p5, 110) in
  let p7 = buf_byte_app(b, dst, p6, 101) in
  let p8 = buf_byte_app(b, dst, p7, 46) in
  let p9 = buf_byte_app(b, dst, p8, 119) in
  let p10 = buf_byte_app(b, dst, p9, 97) in
  let p11 = buf_byte_app(b, dst, p10, 108) in
  buf_set_byte(b, dst + p11, 0) >= -999999999 ? p11 : p11;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn build_shard_head_path(b:int, dst:int, sid:int) -> int =
  let p = build_store_sub(b, dst, 47, 114, 101, 102, 115, 47) in
  let p1 = buf_byte_app(b, dst, p, 115) in
  let p2 = buf_byte_app(b, dst, p1, 104) in
  let p3 = buf_byte_app(b, dst, p2, 97) in
  let p4 = buf_byte_app(b, dst, p3, 114) in
  let p5 = buf_byte_app(b, dst, p4, 100) in
  let p6 = buf_byte_app(b, dst, p5, 115) in
  let p7 = buf_byte_app(b, dst, p6, 47) in
  let p8 = buf_byte_app(b, dst, p7, 115) in
  let p9 = buf_byte_app(b, dst, p8, 104) in
  let p10 = buf_byte_app(b, dst, p9, 97) in
  let p11 = buf_byte_app(b, dst, p10, 114) in
  let p12 = buf_byte_app(b, dst, p11, 100) in
  let p13 = buf_byte_app(b, dst, p12, 45) in
  let p14 = buf_byte_app(b, dst, p13, hex_ch((sid >> 4) & 15)) in
  let p15 = buf_byte_app(b, dst, p14, hex_ch(sid & 15)) in
  buf_set_byte(b, dst + p15, 0) >= -999999999 ? p15 : p15;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn build_refs_main_path(b:int, dst:int) -> int =
  let p = build_store_sub(b, dst, 47, 114, 101, 102, 115, 47) in
  let p1 = buf_byte_app(b, dst, p, 109) in
  let p2 = buf_byte_app(b, dst, p1, 97) in
  let p3 = buf_byte_app(b, dst, p2, 105) in
  let p4 = buf_byte_app(b, dst, p3, 110) in
  buf_set_byte(b, dst + p4, 0) >= -999999999 ? p4 : p4;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn write_all_loop_step(b:int, step:int) -> int =
  (rd64(b, 680) != 0 || rd64(b, 672) != 0) ? b :
  (let pos = rd64(b, 664) in
   let len = rd64(b, 656) in
   pos >= len ? (wr64(b, 680, 1) >= -999999999 ? b : b) :
   (let rem = len - pos in
    let req = rem < 65536 ? rem : 65536 in
    let w = sys_write(rd64(b, 640), b + rd64(b, 648) + pos, req) in
    w <= 0 ? (wr64(b, 672, -1) >= -999999999 ? b : b) :
    (wr64(b, 664, pos + w) >= -999999999 ? b : b)));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn write_atomic_buf(b:int, path_off:int, path_len:int, data_off:int, data_len:int) -> int =
  let b1 = copy_bytes(b, 5120, path_off, path_len) in
  let t1 = buf_byte_app(b1, 5120, path_len, 46) in
  let t2 = buf_byte_app(b1, 5120, t1, 116) in
  let t3 = buf_byte_app(b1, 5120, t2, 109) in
  let t4 = buf_byte_app(b1, 5120, t3, 112) in
  let z = buf_set_byte(b1, 5120 + t4, 0) in
  let fd = z >= -999999999 ? sys_openat(-100, b1 + 5120, 577, 420) : -1 in
  fd < 0 ? -1 :
  (let zw = wr64(b1, 640, fd) + wr64(b1, 648, data_off) + wr64(b1, 656, data_len) + wr64(b1, 664, 0) + wr64(b1, 672, 0) + wr64(b1, 680, 0) in
   let bw = (zw >= -999999999 && data_len > 0) ? iterate(write_all_loop_step, 64, b1) : b1 in
   let werr = rd64(bw, 672) in
   let wpos = rd64(bw, 664) in
   let fs = (werr == 0 && wpos == data_len) ? sys_fsync(fd) : -1 in
   let c = sys_close(fd) in
   (werr == 0 && wpos == data_len && fs == 0 && c == 0) ?
     sys_rename(bw + 5120, bw + path_off) :
     (let u = sys_unlink(bw + 5120) in u >= -999999999 ? -1 : -1));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn persist_shard_head(b:int, sid:int) -> int =
  let plen = build_shard_head_path(b, 4608, sid) in
  let m = shard_meta(sid) in
  let sroot = rd64(b, m) in
  let sseq = rd64(b, m + 8) in
  let scnt = rd64(b, m + 24) in
  let p0 = buf_append_i64(b, 1064960, 0, sid) in
  let p1 = buf_byte_app(b, 1064960, p0, 32) in
  let p2 = buf_append_i64(b, 1064960, p1, sroot) in
  let p3 = buf_byte_app(b, 1064960, p2, 32) in
  let p4 = buf_append_i64(b, 1064960, p3, sseq) in
  let p5 = buf_byte_app(b, 1064960, p4, 32) in
  let p6 = buf_append_i64(b, 1064960, p5, scnt) in
  let p7 = buf_byte_app(b, 1064960, p6, 10) in
  write_atomic_buf(b, 4608, plen, 1064960, p7);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn persist_refs_main(b:int, groot:int, flushed:int) -> int =
  let plen = build_refs_main_path(b, 4608) in
  let p0 = buf_byte_app(b, 1064960, 0, 82) in
  let p1 = buf_byte_app(b, 1064960, p0, 79) in
  let p2 = buf_byte_app(b, 1064960, p1, 79) in
  let p3 = buf_byte_app(b, 1064960, p2, 84) in
  let p4 = buf_byte_app(b, 1064960, p3, 32) in
  let p5 = buf_append_i64(b, 1064960, p4, groot) in
  let p6 = buf_byte_app(b, 1064960, p5, 32) in
  let p7 = buf_append_i64(b, 1064960, p6, 64) in
  let p8 = buf_byte_app(b, 1064960, p7, 32) in
  let p9 = buf_append_i64(b, 1064960, p8, flushed) in
  let p10 = buf_byte_app(b, 1064960, p9, 10) in
  write_atomic_buf(b, 4608, plen, 1064960, p10);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn open_wal_append(b:int) -> int =
  let plen = build_wal_path(b, 4608) in
  let fd = plen >= 0 ? sys_openat(-100, b + 4608, 1089, 420) : -1 in
  wr64(b, 104, fd) >= -999999999 ? fd : fd;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn append_wal_record(b:int, sid:int, seq:int, sym_id:int, kind:int, name_hash:int, arity:int, eff_mask:int, body_hash:int, sym_hash:int, tx_hash:int, new_root:int, chain:int) -> int =
  let fd = rd64(b, 104) in
  fd < 0 ? -1 :
  (let p0 = buf_append_i64(b, 1064960, 0, sid) in
   let p1 = buf_byte_app(b, 1064960, p0, 32) in
   let p2 = buf_append_i64(b, 1064960, p1, seq) in
   let p3 = buf_byte_app(b, 1064960, p2, 32) in
   let p4 = buf_append_i64(b, 1064960, p3, sym_id) in
   let p5 = buf_byte_app(b, 1064960, p4, 32) in
   let p6 = buf_append_i64(b, 1064960, p5, kind) in
   let p7 = buf_byte_app(b, 1064960, p6, 32) in
   let p8 = buf_append_i64(b, 1064960, p7, name_hash) in
   let p9 = buf_byte_app(b, 1064960, p8, 32) in
   let p10 = buf_append_i64(b, 1064960, p9, arity) in
   let p11 = buf_byte_app(b, 1064960, p10, 32) in
   let p12 = buf_append_i64(b, 1064960, p11, eff_mask) in
   let p13 = buf_byte_app(b, 1064960, p12, 32) in
   let p14 = buf_append_i64(b, 1064960, p13, body_hash) in
   let p15 = buf_byte_app(b, 1064960, p14, 32) in
   let p16 = buf_append_i64(b, 1064960, p15, sym_hash) in
   let p17 = buf_byte_app(b, 1064960, p16, 32) in
   let p18 = buf_append_i64(b, 1064960, p17, tx_hash) in
   let p19 = buf_byte_app(b, 1064960, p18, 32) in
   let p20 = buf_append_i64(b, 1064960, p19, new_root) in
   let p21 = buf_byte_app(b, 1064960, p20, 32) in
   let p22 = buf_append_i64(b, 1064960, p21, chain) in
   let p23 = buf_byte_app(b, 1064960, p22, 10) in
   sys_write(fd, b + 1064960, p23));

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn flush_dirty_step(b:int, sid:int) -> int =
  let m = shard_meta(sid) in
  rd64(b, m + 16) == 0 ? b :
  (let r = persist_shard_head(b, sid) in
   let z = wr64(b, m + 16, 0) + wr64(b, 280, rd64(b, 280) + 1) in
   (r >= -999999999 && z >= -999999999) ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_magic() -> int = 1196641872;
effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_end_magic() -> int = 1196639556;
effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_version() -> int = 1;
effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_buf_base() -> int = 1081344;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn build_snapshot_path(b:int, dst:int) -> int =
  let p = build_store_sub(b, dst, 47, 114, 101, 102, 115, 47) in
  let p1 = buf_byte_app(b, dst, p, 115) in
  let p2 = buf_byte_app(b, dst, p1, 110) in
  let p3 = buf_byte_app(b, dst, p2, 97) in
  let p4 = buf_byte_app(b, dst, p3, 112) in
  let p5 = buf_byte_app(b, dst, p4, 115) in
  let p6 = buf_byte_app(b, dst, p5, 104) in
  let p7 = buf_byte_app(b, dst, p6, 111) in
  let p8 = buf_byte_app(b, dst, p7, 116) in
  let p9 = buf_byte_app(b, dst, p8, 46) in
  let p10 = buf_byte_app(b, dst, p9, 98) in
  let p11 = buf_byte_app(b, dst, p10, 105) in
  let p12 = buf_byte_app(b, dst, p11, 110) in
  buf_set_byte(b, dst + p12, 0) >= -999999999 ? p12 : p12;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_hdr_checksum(ver:int, epoch:int, nsh:int, total:int, groot:int, plen:int) -> int =
  let h1 = mix_step(snap_magic(), ver) in
  let h2 = mix_step(h1, epoch) in
  let h3 = mix_step(h2, nsh) in
  let h4 = mix_step(h3, total) in
  let h5 = mix_step(h4, groot) in
  let h6 = mix_step(h5, plen) in
  h6 == 0 ? 1 : h6;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_write_shard_meta_step(b:int, sid:int) -> int =
  let m = shard_meta(sid) in
  let sr = rd64(b, m) in
  let sq = rd64(b, m + 8) in
  let sc = rd64(b, m + 24) in
  let ch = rd64(b, m + 32) in
  let dst = snap_buf_base() + 64 + sid * 40 in
  let z = wr64(b, dst, sr) + wr64(b, dst + 8, sq) + wr64(b, dst + 16, sc) + wr64(b, dst + 24, ch) + wr64(b, dst + 32, 0) in
  let acc0 = rd64(b, 568) in
  let acc1 = mix_step(acc0, sr) in
  let acc2 = mix_step(acc1, sq) in
  let acc3 = mix_step(acc2, sc) in
  let acc4 = mix_step(acc3, ch) in
  let acc5 = mix_step(acc4, 0) in
  (z >= -999999999 && wr64(b, 568, acc5) >= -999999999) ? b : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_write_sym_slot_step(b:int, slot:int) -> int =
  let sid = rd64(b, 592) in
  let off = sym_slot_off(sid, slot) in
  rd64(b, off) == 0 ? b :
  (let v0 = rd64(b, off + 8) in
   let v1 = rd64(b, off + 16) in
   let v2 = rd64(b, off + 24) in
   let v3 = rd64(b, off + 32) in
   let v4 = rd64(b, off + 40) in
   let v5 = rd64(b, off + 48) in
   let v6 = rd64(b, off + 56) in
   let pos = rd64(b, 600) in
   let dst = snap_buf_base() + pos in
   let z = wr64(b, dst, v0) + wr64(b, dst + 8, v1) + wr64(b, dst + 16, v2) + wr64(b, dst + 24, v3) +
           wr64(b, dst + 32, v4) + wr64(b, dst + 40, v5) + wr64(b, dst + 48, v6) in
   let acc = mix_step(mix_step(mix_step(mix_step(mix_step(mix_step(mix_step(rd64(b, 568), v0), v1), v2), v3), v4), v5), v6) in
   let z2 = wr64(b, 568, acc) + wr64(b, 600, pos + 56) + wr64(b, 576, rd64(b, 576) + 1) in
   (z >= -999999999 && z2 >= -999999999) ? b : b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snap_write_shard_syms_outer(b:int, sid:int) -> int =
  let z = wr64(b, 592, sid) in
  z >= -999999999 ? iterate(snap_write_sym_slot_step, 256, b) : b;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn write_binary_snapshot_fn(b:int, groot:int) -> int =
  let epoch = rd64(b, 512) + 1 in
  let z0 = wr64(b, 512, epoch) + wr64(b, 568, 216613626) + wr64(b, 576, 0) + wr64(b, 600, 2624) in
  let b1 = z0 >= -999999999 ? iterate(snap_write_shard_meta_step, 64, b) : b in
  let b2 = iterate(snap_write_shard_syms_outer, 64, b1) in
  let total_syms = rd64(b2, 576) in
  let end_pos = rd64(b2, 600) in
  let payload_bytes = end_pos - 64 in
  let psum0 = rd64(b2, 568) in
  let psum = psum0 == 0 ? 1 : psum0 in
  let hsum = snap_hdr_checksum(snap_version(), epoch, 64, total_syms, groot, payload_bytes) in
  let base = snap_buf_base() in
  let zh = wr64(b2, base, snap_magic()) + wr64(b2, base + 8, snap_version()) + wr64(b2, base + 16, epoch) +
           wr64(b2, base + 24, 64) + wr64(b2, base + 32, total_syms) + wr64(b2, base + 40, groot) +
           wr64(b2, base + 48, payload_bytes) + wr64(b2, base + 56, hsum) in
  let zt = wr64(b2, base + end_pos, psum) + wr64(b2, base + end_pos + 8, snap_end_magic()) in
  let total_bytes = end_pos + 16 in
  let plen = (zh >= -999999999 && zt >= -999999999) ? build_snapshot_path(b2, 4608) : -1 in
  let rc = plen >= 0 ? write_atomic_buf(b2, 4608, plen, base, total_bytes) : -1 in
  let zc = wr64(b2, 624, total_bytes) + wr64(b2, 528, total_syms) in
  (rc == 0 && zc >= -999999999) ? 0 : -1;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn rotate_wal_atomic_fn(b:int) -> int =
  let old_fd = rd64(b, 104) in
  let c0 = old_fd >= 0 ? sys_close(old_fd) : 0 in
  let zc = wr64(b, 104, -1) in
  let plen = (c0 >= -999999999 && zc >= -999999999) ? build_wal_path(b, 4608) : -1 in
  let rc = plen >= 0 ? write_atomic_buf(b, 4608, plen, 1064960, 0) : -1 in
  rc != 0 ? -1 :
  (let nf = open_wal_append(b) in
   nf >= 0 ? 0 : -1);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn checkpoint_and_compact_fn(b:int) -> int =
  let z = wr64(b, 280, 0) in
  let b1 = z >= -999999999 ? iterate(flush_dirty_step, 64, b) : b in
  let groot = compute_global_root_fn(b1) in
  let flushed = rd64(b1, 280) in
  let sc = write_binary_snapshot_fn(b1, groot) in
  sc != 0 ? -1 :
  (let pr = persist_refs_main(b1, groot, flushed) in
   let rw = pr >= 0 ? rotate_wal_atomic_fn(b1) : -1 in
   let z2 = wr64(b1, 272, groot) in
   (pr >= 0 && rw == 0 && z2 >= -999999999) ? groot : -1);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn snapshot_epoch_fn(b:int) -> int =
  checkpoint_and_compact_fn(b);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn emit_err_code(b:int, code:int) -> int =
  let bo = out_reset(b) in
  let bo1 = out_byte(bo, 69) in
  let bo2 = out_byte(bo1, 82) in
  let bo3 = out_byte(bo2, 82) in
  let bo4 = out_byte(bo3, 32) in
  let bo5 = out_i64(bo4, code) in
  let bo6 = out_byte(bo5, 10) in
  out_flush(bo6, 1) >= -999999999 ? code : code;

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
