
effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap, openat, read, write, close, rename, mkdir, exit_group)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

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
