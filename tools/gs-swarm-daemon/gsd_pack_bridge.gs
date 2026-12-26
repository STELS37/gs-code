// tools/gs-swarm-daemon/gsd_pack_bridge.gs
// Pure-GS zero-libc Phase 3 bridge linking gs_symstore_dag (batch-commit-pack / materialize-pack)
// with gsd (mode 9/10 signed CKP1 / --xnode) and built-in pack.log/txlog.jsonl parity verification.
// Strictly pure-GS, zero libc, PQC-Only.
//
// Usage:
//   gsd_pack_bridge verify-pack <store_dir>
//   gsd_pack_bridge verify-ckp <ckp_path> <key_path>
//   gsd_pack_bridge commit-pack <dag_elf> <store_dir> <sym> <base_sha> <src_file> [...]
//   gsd_pack_bridge replay-pack <dag_elf> <store_dir>
//   gsd_pack_bridge gsd-op <gsd_elf>

// Memory layout in 33554432-byte mmap arena `b`:
//   0..4095       state slots:
//                   [0]    pos
//                   [8]    end
//                   [16]   pack_recs
//                   [24]   err (0=ok, 1=bad_magic/trunc)
//                   [32]   tx_lines
//                   [40]   tx_end
//                   [48]   out_len
//                   [56]   tmp_pos
//                   [64]   argc
//                   [72]   arg_idx
//   4096..8191    argv pointer array (max 512 ptrs -> supports >160 triples)
//   8192..16383   path buffer A (dag/pack.log)
//   16384..24575  path buffer B (dag/txlog.jsonl)
//   24576..32767  arg/misc buffer (ckp, key, cmd string)
//   32768..40959  stdout JSON buffer
//   40960..49151  small copy buffer (wait status, exec string pool)
//   49152..114687 argv string arena (64 KiB)
//   131072..4325375   txlog read buffer (4 MiB)
//   4325376..21102591 pack.log read buffer (16 MiB)

effect(mmap)
fn pb_sb(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);

effect(mmap)
fn pb_ub(b:int, off:int) -> int = buf_byte(b, off) & 255;

effect(mmap)
fn pb_u64(b:int, off:int) -> int =
  (pb_ub(b, off) |
   (pb_ub(b, off + 1) << 8) |
   (pb_ub(b, off + 2) << 16) |
   (pb_ub(b, off + 3) << 24) |
   (pb_ub(b, off + 4) << 32) |
   (pb_ub(b, off + 5) << 40) |
   (pb_ub(b, off + 6) << 48) |
   (pb_ub(b, off + 7) << 56));

effect(mmap)
fn pb_u32(b:int, off:int) -> int =
  (pb_ub(b, off) |
   (pb_ub(b, off + 1) << 8) |
   (pb_ub(b, off + 2) << 16) |
   (pb_ub(b, off + 3) << 24));

effect(mmap)
fn pb_put_u64(b:int, off:int, v:int) -> int = (buf_set_u64(b, off, v) & 0);

effect(mmap)
fn pb_copy_argv_step(pos:int, i:int, ctx:int) -> int =
  let b = pb_u64(ctx, 0) in
  let idx = pb_u64(ctx, 8) in
  let dst = pb_u64(ctx, 16) in
  let done = pb_ub(ctx, 24) in
  done != 0 ? pos : (
    let c = cli_argv_byte(idx, i) & 255 in
    c == 0 ?
      (let _s = pb_sb(b, dst + pos, 0) in
       let _d = pb_sb(ctx, 24, 1) in
       pos + ((_s + _d) & 0)) :
      (let _s = pb_sb(b, dst + pos, c) in
       pos + 1 + (_s & 0)));

effect(mmap)
fn pb_copy_argv(b:int, idx:int, dst:int, max_len:int) -> int =
  let ctx = 40960 in
  let _w0 = pb_put_u64(b, ctx, b) in
  let _w1 = pb_put_u64(b, ctx + 8, idx) in
  let _w2 = pb_put_u64(b, ctx + 16, dst) in
  let _w3 = pb_sb(b, ctx + 24, 0) in
  let len = iterate(pb_copy_argv_step, max_len, 0, b + ctx + ((_w0 + _w1 + _w2 + _w3) & 0)) in
  let _z = pb_sb(b, dst + len, 0) in
  len + (_z & 0);

effect(mmap)
fn pb_app_c(b:int, buf:int, pos:int, ch:int) -> int =
  let _w = pb_sb(b, buf + pos, ch) in
  pos + 1 + (_w & 0);

effect(mmap)
fn pb_app_bytes_step(pos:int, i:int, ctx:int) -> int =
  let b = pb_u64(ctx, 0) in
  let src = pb_u64(ctx, 8) in
  let dst = pb_u64(ctx, 16) in
  let done = pb_ub(ctx, 24) in
  done != 0 ? pos : (
    let c = pb_ub(b, src + i) in
    c == 0 ? (let _d = pb_sb(ctx, 24, 1) in pos + (_d & 0)) :
             (let _s = pb_sb(b, dst + pos, c) in pos + 1 + (_s & 0)));

effect(mmap)
fn pb_app_cstr(b:int, dst:int, pos:int, src:int) -> int =
  let ctx = 41024 in
  let _w0 = pb_put_u64(b, ctx, b) in
  let _w1 = pb_put_u64(b, ctx + 8, src) in
  let _w2 = pb_put_u64(b, ctx + 16, dst) in
  let _w3 = pb_sb(b, ctx + 24, 0) in
  iterate(pb_app_bytes_step, 4096, pos, b + ctx + ((_w0 + _w1 + _w2 + _w3) & 0));

effect(mmap)
fn pb_streq_step(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 : (
    let b = pb_u64(ctx, 0) in
    let a = pb_u64(ctx, 8) in
    let c = pb_u64(ctx, 16) in
    let done = pb_ub(ctx, 24) in
    done != 0 ? 1 : (
      let ca = pb_ub(b, a + i) in
      let cc = pb_ub(b, c + i) in
      ca != cc ? 0 : (ca == 0 ? (let _d = pb_sb(ctx, 24, 1) in 1 + (_d & 0)) : 1)));

effect(mmap)
fn pb_streq(b:int, a:int, c:int) -> int =
  let ctx = 41088 in
  let _w0 = pb_put_u64(b, ctx, b) in
  let _w1 = pb_put_u64(b, ctx + 8, a) in
  let _w2 = pb_put_u64(b, ctx + 16, c) in
  let _w3 = pb_sb(b, ctx + 24, 0) in
  iterate(pb_streq_step, 64, 1, b + ctx + ((_w0 + _w1 + _w2 + _w3) & 0));

effect(mmap)
fn pb_out_c(b:int, ch:int) -> int =
  let p = pb_u64(b, 48) in
  let _w = pb_sb(b, 32768 + p, ch) in
  pb_put_u64(b, 48, p + 1 + (_w & 0));

effect(mmap)
fn pb_out_str(b:int, src:int) -> int =
  let p = pb_u64(b, 48) in
  let p2 = pb_app_cstr(b, 32768, p, src) in
  pb_put_u64(b, 48, p2);

effect(mmap)
fn pb_out_dig_step(acc:int, _i:int, ctx:int) -> int =
  let b = pb_u64(ctx, 0) in
  let v = pb_u64(ctx, 8) in
  v == 0 ? acc : (
    let q = v / 10 in
    let d = v - q * 10 in
    let _w = pb_sb(b, 41200 + acc, 48 + d) in
    let _u = pb_put_u64(ctx, 8, q) in
    acc + 1 + ((_w + _u) & 0));

effect(mmap)
fn pb_out_rev_step(b:int, i:int, n:int) -> int =
  let ch = pb_ub(b, 41200 + (n - 1 - i)) in
  let _w = pb_out_c(b, ch) in
  b + (_w & 0);

effect(mmap)
fn pb_out_u64(b:int, v:int) -> int =
  v == 0 ? pb_out_c(b, 48) : (
    let ctx = 41152 in
    let _w0 = pb_put_u64(b, ctx, b) in
    let _w1 = pb_put_u64(b, ctx + 8, v) in
    let n = iterate(pb_out_dig_step, 20, 0, b + ctx + ((_w0 + _w1) & 0)) in
    let _r = n > 0 ? iterate(pb_out_rev_step, n, b, n) : b in
    _r & 0);

effect(mmap, write)
fn pb_out_flush(b:int) -> int =
  let n = pb_u64(b, 48) in
  n > 0 ? sys_write(1, b + 32768, n) : 0;

// Write constant ASCII strings into buffer 41300+
effect(mmap)
fn pb_wstr_verify_pack(b:int, off:int) -> int =
  // "verify-pack\0"
  let p = pb_app_c(b, off, 0, 118) in
  let p = pb_app_c(b, off, p, 101) in
  let p = pb_app_c(b, off, p, 114) in
  let p = pb_app_c(b, off, p, 105) in
  let p = pb_app_c(b, off, p, 102) in
  let p = pb_app_c(b, off, p, 121) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 112) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 107) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_verify_ckp(b:int, off:int) -> int =
  // "verify-ckp\0"
  let p = pb_app_c(b, off, 0, 118) in
  let p = pb_app_c(b, off, p, 101) in
  let p = pb_app_c(b, off, p, 114) in
  let p = pb_app_c(b, off, p, 105) in
  let p = pb_app_c(b, off, p, 102) in
  let p = pb_app_c(b, off, p, 121) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 107) in
  let p = pb_app_c(b, off, p, 112) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_commit_pack(b:int, off:int) -> int =
  // "commit-pack\0"
  let p = pb_app_c(b, off, 0, 99) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 109) in
  let p = pb_app_c(b, off, p, 109) in
  let p = pb_app_c(b, off, p, 105) in
  let p = pb_app_c(b, off, p, 116) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 112) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 107) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_replay_pack(b:int, off:int) -> int =
  // "replay-pack\0"
  let p = pb_app_c(b, off, 0, 114) in
  let p = pb_app_c(b, off, p, 101) in
  let p = pb_app_c(b, off, p, 112) in
  let p = pb_app_c(b, off, p, 108) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 121) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 112) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 107) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_gsd_op(b:int, off:int) -> int =
  // "gsd-op\0"
  let p = pb_app_c(b, off, 0, 103) in
  let p = pb_app_c(b, off, p, 115) in
  let p = pb_app_c(b, off, p, 100) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 112) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_batch_commit_pack(b:int, off:int) -> int =
  // "batch-commit-pack\0"
  let p = pb_app_c(b, off, 0, 98) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 116) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 104) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 109) in
  let p = pb_app_c(b, off, p, 109) in
  let p = pb_app_c(b, off, p, 105) in
  let p = pb_app_c(b, off, p, 116) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 112) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 107) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_materialize_pack(b:int, off:int) -> int =
  // "materialize-pack\0"
  let p = pb_app_c(b, off, 0, 109) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 116) in
  let p = pb_app_c(b, off, p, 101) in
  let p = pb_app_c(b, off, p, 114) in
  let p = pb_app_c(b, off, p, 105) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 108) in
  let p = pb_app_c(b, off, p, 105) in
  let p = pb_app_c(b, off, p, 122) in
  let p = pb_app_c(b, off, p, 101) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 112) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 107) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_xnode(b:int, off:int) -> int =
  // "--xnode\0"
  let p = pb_app_c(b, off, 0, 45) in
  let p = pb_app_c(b, off, p, 45) in
  let p = pb_app_c(b, off, p, 120) in
  let p = pb_app_c(b, off, p, 110) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 100) in
  let p = pb_app_c(b, off, p, 101) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_dag_pack(b:int, off:int) -> int =
  // "/txlog/pack.log\0"
  let p = pb_app_c(b, off, 0, 47) in
  let p = pb_app_c(b, off, p, 116) in
  let p = pb_app_c(b, off, p, 120) in
  let p = pb_app_c(b, off, p, 108) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 103) in
  let p = pb_app_c(b, off, p, 47) in
  let p = pb_app_c(b, off, p, 112) in
  let p = pb_app_c(b, off, p, 97) in
  let p = pb_app_c(b, off, p, 99) in
  let p = pb_app_c(b, off, p, 107) in
  let p = pb_app_c(b, off, p, 46) in
  let p = pb_app_c(b, off, p, 108) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 103) in
  pb_app_c(b, off, p, 0);

effect(mmap)
fn pb_wstr_dag_tx(b:int, off:int) -> int =
  // "/txlog/txlog.jsonl\0"
  let p = pb_app_c(b, off, 0, 47) in
  let p = pb_app_c(b, off, p, 116) in
  let p = pb_app_c(b, off, p, 120) in
  let p = pb_app_c(b, off, p, 108) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 103) in
  let p = pb_app_c(b, off, p, 47) in
  let p = pb_app_c(b, off, p, 116) in
  let p = pb_app_c(b, off, p, 120) in
  let p = pb_app_c(b, off, p, 108) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 103) in
  let p = pb_app_c(b, off, p, 46) in
  let p = pb_app_c(b, off, p, 106) in
  let p = pb_app_c(b, off, p, 115) in
  let p = pb_app_c(b, off, p, 111) in
  let p = pb_app_c(b, off, p, 110) in
  let p = pb_app_c(b, off, p, 108) in
  pb_app_c(b, off, p, 0);

// File read loop (handles partial reads cleanly up to max_bytes)
effect(mmap, read)
fn pb_read_all_step(acc:int, _i:int, ctx:int) -> int =
  let b = pb_u64(ctx, 0) in
  let fd = pb_u64(ctx, 8) in
  let dst = pb_u64(ctx, 16) in
  let maxb = pb_u64(ctx, 24) in
  let done = pb_ub(ctx, 32) in
  (done != 0 || acc >= maxb) ? acc : (
    let want = maxb - acc in
    let chunk = want > 1048576 ? 1048576 : want in
    let n = sys_read(fd, b + dst + acc, chunk) in
    n <= 0 ? (let _d = pb_sb(ctx, 32, 1) in acc + (_d & 0)) : (acc + n));

effect(mmap, openat, read, close)
fn pb_read_file(b:int, path_off:int, dst_off:int, max_bytes:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let ctx = 41232 in
    let _w0 = pb_put_u64(b, ctx, b) in
    let _w1 = pb_put_u64(b, ctx + 8, fd) in
    let _w2 = pb_put_u64(b, ctx + 16, dst_off) in
    let _w3 = pb_put_u64(b, ctx + 24, max_bytes) in
    let _w4 = pb_sb(b, ctx + 32, 0) in
    let tot = iterate(pb_read_all_step, 64, 0, b + ctx + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0)) in
    let _c = sys_close(fd) in
    tot + (_c & 0));

// Walk pack.log framed records
effect(mmap)
fn pb_pack_scan_step(b:int, _i:int) -> int =
  pb_u64(b, 24) != 0 ? b : (
    let pos = pb_u64(b, 0) in
    let end = pb_u64(b, 8) in
    pos == end ? b : (
      (pos + 216) > end ? (b + pb_put_u64(b, 24, 1)) : (
        pb_u64(b, pos) != 3544415658971255623 ? (b + pb_put_u64(b, 24, 1)) : (
          let bl = pb_u64(b, pos + 8) in
          let sl = pb_u64(b, pos + 16) in
          (bl < 0 || sl < 0 || sl > 256 || (pos + 216 + sl + bl) > end) ?
            (b + pb_put_u64(b, 24, 1)) :
            (let _p = pb_put_u64(b, 0, pos + 216 + sl + bl) in
             let _c = pb_put_u64(b, 16, pb_u64(b, 16) + 1) in
             b + ((_p + _c) & 0))))));

effect(mmap)
fn pb_count_nl_step(cnt:int, i:int, b:int) -> int =
  let ch = pb_ub(b, 131072 + i) in
  ch == 10 ? (cnt + 1) : cnt;

effect(mmap, openat, read, write, close)
fn pb_cmd_verify_pack(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? 2 : (
    let sl = pb_copy_argv(b, 2, 24576, 4000) in
    let _sp = pb_wstr_dag_pack(b, 41300) in
    let _st = pb_wstr_dag_tx(b, 41364) in
    let p_len = pb_app_cstr(b, 8192, 0, 24576) in
    let p_len2 = pb_app_cstr(b, 8192, p_len, 41300) in
    let _pz = pb_sb(b, 8192 + p_len2, 0) in
    let t_len = pb_app_cstr(b, 16384, 0, 24576) in
    let t_len2 = pb_app_cstr(b, 16384, t_len, 41364) in
    let _tz = pb_sb(b, 16384 + t_len2, 0) in
    let plen = pb_read_file(b, 8192, 4325376, 16777216) in
    let tlen = pb_read_file(b, 16384, 131072, 4194304) in
    (plen < 0 || tlen < 0) ? 1 : (
      let _z0 = pb_put_u64(b, 0, 4325376) in
      let _z1 = pb_put_u64(b, 8, 4325376 + plen) in
      let _z2 = pb_put_u64(b, 16, 0) in
      let _z3 = pb_put_u64(b, 24, 0) in
      let _z4 = pb_put_u64(b, 48, 0) in
      let b2 = plen > 0 ? iterate(pb_pack_scan_step, 32768, b + ((_z0 + _z1 + _z2 + _z3 + _z4 + sl + _sp + _st + _pz + _tz) & 0)) : b in
      let err = pb_u64(b2, 24) in
      let recs = pb_u64(b2, 16) in
      let tx_n = tlen > 0 ? iterate(pb_count_nl_step, tlen, 0, b2) : 0 in
      let parity = (err == 0 && recs == tx_n) ? 1 : 0 in
      // {"op":"verify-pack","pack_recs":R,"tx_lines":T,"bytes":B,"parity":P}\n
      let _o0 = pb_out_c(b2, 123) in
      let _o1 = pb_out_c(b2, 34) in
      let _o2 = pb_out_c(b2, 111) in
      let _o3 = pb_out_c(b2, 112) in
      let _o4 = pb_out_c(b2, 34) in
      let _o5 = pb_out_c(b2, 58) in
      let _o6 = pb_out_c(b2, 34) in
      let _o7 = pb_out_str(b2, 41428) in
      let _o8 = pb_out_c(b2, 34) in
      let _o9 = pb_out_c(b2, 44) in
      let _oa = pb_out_c(b2, 34) in
      let _ob = pb_out_c(b2, 112) in
      let _oc = pb_out_c(b2, 97) in
      let _od = pb_out_c(b2, 99) in
      let _oe = pb_out_c(b2, 107) in
      let _of = pb_out_c(b2, 95) in
      let _og = pb_out_c(b2, 114) in
      let _oh = pb_out_c(b2, 101) in
      let _oi = pb_out_c(b2, 99) in
      let _oj = pb_out_c(b2, 115) in
      let _ok = pb_out_c(b2, 34) in
      let _ol = pb_out_c(b2, 58) in
      let _om = pb_out_u64(b2, recs) in
      let _on = pb_out_c(b2, 44) in
      let _oo = pb_out_c(b2, 34) in
      let _op = pb_out_c(b2, 116) in
      let _oq = pb_out_c(b2, 120) in
      let _or = pb_out_c(b2, 95) in
      let _os = pb_out_c(b2, 108) in
      let _ot = pb_out_c(b2, 105) in
      let _ou = pb_out_c(b2, 110) in
      let _ov = pb_out_c(b2, 101) in
      let _ow = pb_out_c(b2, 115) in
      let _ox = pb_out_c(b2, 34) in
      let _oy = pb_out_c(b2, 58) in
      let _oz = pb_out_u64(b2, tx_n) in
      let _p0 = pb_out_c(b2, 44) in
      let _p1 = pb_out_c(b2, 34) in
      let _p2 = pb_out_c(b2, 98) in
      let _p3 = pb_out_c(b2, 121) in
      let _p4 = pb_out_c(b2, 116) in
      let _p5 = pb_out_c(b2, 101) in
      let _p6 = pb_out_c(b2, 115) in
      let _p7 = pb_out_c(b2, 34) in
      let _p8 = pb_out_c(b2, 58) in
      let _p9 = pb_out_u64(b2, plen) in
      let _pa = pb_out_c(b2, 44) in
      let _pb = pb_out_c(b2, 34) in
      let _pc = pb_out_c(b2, 112) in
      let _pd = pb_out_c(b2, 97) in
      let _pe = pb_out_c(b2, 114) in
      let _pf = pb_out_c(b2, 105) in
      let _pg = pb_out_c(b2, 116) in
      let _ph = pb_out_c(b2, 121) in
      let _pi = pb_out_c(b2, 34) in
      let _pj = pb_out_c(b2, 58) in
      let _pk = pb_out_u64(b2, parity) in
      let _pl = pb_out_c(b2, 125) in
      let _pm = pb_out_c(b2, 10) in
      let _fl = pb_out_flush(b2) in
      err != 0 ? 1 : (parity != 1 ? 3 : 0)));

// Exact match of gsd_loop_server.gs ge_s02_mix64 & ge_s02_auth_tag
fn pb_mix64(x:int) -> int =
  let a = (x ^ ((x >> 30) & 17179869183)) in
  let b = a * 2654435761 in
  let c = (b ^ ((b >> 27) & 137438953471)) in
  let d = c * 2246822519 in
  d ^ ((d >> 31) & 8589934591);

fn pb_auth_tag(key:int, chal:int, st:int) -> int =
  pb_mix64(pb_mix64(key ^ chal) ^ (st + 9973));

effect(mmap, openat, read, write, close)
fn pb_cmd_verify_ckp(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? 2 : (
    let _c0 = pb_copy_argv(b, 2, 8192, 4000) in
    let _k0 = pb_copy_argv(b, 3, 16384, 4000) in
    let clen = pb_read_file(b, 8192, 24576, 128) in
    let klen = pb_read_file(b, 16384, 24768, 64) in
    (clen != 56 || klen < 8) ? 1 : (
      let magic = pb_u64(b, 24576) in
      magic != 827345731 ? 1 : (
        let term = pb_u64(b, 24584) in
        let kep = pb_u64(b, 24592) in
        let seq = pb_u64(b, 24600) in
        let th = pb_u64(b, 24608) in
        let nid = pb_u64(b, 24616) in
        let mac = pb_u64(b, 24624) in
        let key = pb_u64(b, 24768) in
        let exp = pb_auth_tag(key, term ^ kep, (seq ^ th) + nid) in
        let ok = mac == exp ? 1 : 0 in
        let _z = pb_put_u64(b, 48, 0) in
        let _o0 = pb_out_c(b, 123) in
        let _o1 = pb_out_c(b, 34) in
        let _o2 = pb_out_c(b, 111) in
        let _o3 = pb_out_c(b, 112) in
        let _o4 = pb_out_c(b, 34) in
        let _o5 = pb_out_c(b, 58) in
        let _o6 = pb_out_c(b, 34) in
        let _o7 = pb_out_str(b, 41492) in
        let _o8 = pb_out_c(b, 34) in
        let _o9 = pb_out_c(b, 44) in
        let _oa = pb_out_c(b, 34) in
        let _ob = pb_out_c(b, 116) in
        let _oc = pb_out_c(b, 101) in
        let _od = pb_out_c(b, 114) in
        let _oe = pb_out_c(b, 109) in
        let _of = pb_out_c(b, 34) in
        let _og = pb_out_c(b, 58) in
        let _oh = pb_out_u64(b, term) in
        let _oi = pb_out_c(b, 44) in
        let _oj = pb_out_c(b, 34) in
        let _ok = pb_out_c(b, 107) in
        let _ol = pb_out_c(b, 101) in
        let _om = pb_out_c(b, 112) in
        let _on = pb_out_c(b, 34) in
        let _oo = pb_out_c(b, 58) in
        let _op = pb_out_u64(b, kep) in
        let _oq = pb_out_c(b, 44) in
        let _or = pb_out_c(b, 34) in
        let _os = pb_out_c(b, 115) in
        let _ot = pb_out_c(b, 101) in
        let _ou = pb_out_c(b, 113) in
        let _ov = pb_out_c(b, 34) in
        let _ow = pb_out_c(b, 58) in
        let _ox = pb_out_u64(b, seq) in
        let _oy = pb_out_c(b, 44) in
        let _oz = pb_out_c(b, 34) in
        let _p0 = pb_out_c(b, 110) in
        let _p1 = pb_out_c(b, 105) in
        let _p2 = pb_out_c(b, 100) in
        let _p3 = pb_out_c(b, 34) in
        let _p4 = pb_out_c(b, 58) in
        let _p5 = pb_out_u64(b, nid) in
        let _p6 = pb_out_c(b, 44) in
        let _p7 = pb_out_c(b, 34) in
        let _p8 = pb_out_c(b, 109) in
        let _p9 = pb_out_c(b, 97) in
        let _pa = pb_out_c(b, 99) in
        let _pb = pb_out_c(b, 95) in
        let _pc = pb_out_c(b, 111) in
        let _pd = pb_out_c(b, 107) in
        let _pe = pb_out_c(b, 34) in
        let _pf = pb_out_c(b, 58) in
        let _pg = pb_out_u64(b, ok) in
        let _ph = pb_out_c(b, 125) in
        let _pi = pb_out_c(b, 10) in
        let _fl = pb_out_flush(b + ((_c0 + _k0 + _z) & 0)) in
        ok == 1 ? 0 : 3)));

// Copy argv[start..] into argv pointer array starting at slot `slot_base` and string arena at 49152+
effect(mmap)
fn pb_pack_argv_step(str_pos:int, i:int, b:int) -> int =
  let src_idx = pb_u64(b, 72) + i in
  let slot = pb_u64(b, 80) + i in
  let len = pb_copy_argv(b, src_idx, 21168128 + str_pos, 1024) in
  let _wp = pb_put_u64(b, 21102592 + slot * 8, b + 21168128 + str_pos) in
  str_pos + len + 1 + (_wp & 0);

effect(mmap, proc, exit_group)
fn pb_fork_exec_wait(b:int, bin_ptr:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 1 : (
    pid == 0 ? (
      let r = sys_execve(bin_ptr, b + 21102592, b + 21102584) in
      sys_exit(127 + (r & 0))
    ) : (
      let _w = sys_wait4(pid, b + 40960, 0, 0) in
      let st = pb_u32(b, 40960) in
      ((st & 127) != 0 ? 128 : ((st >> 8) & 255)) + (_w & 0)));

effect(mmap, proc, exit_group)
fn pb_cmd_commit_pack(b:int) -> int =
  let argc = cli_argc() in
  (argc < 7 || argc >= 8190) ? 2 : (
    let _e0 = pb_put_u64(b, 21102584, 0) in
    let _s0 = pb_copy_argv(b, 2, 21168128, 1024) in
    let _s1 = pb_wstr_batch_commit_pack(b, 41556) in
    let _p0 = pb_put_u64(b, 21102592, b + 21168128) in
    let _p1 = pb_put_u64(b, 21102600, b + 41556) in
    let _a0 = pb_put_u64(b, 72, 3) in
    let _a1 = pb_put_u64(b, 80, 2) in
    let rem = argc - 3 in
    let b2 = b + ((_e0 + _s1 + _p0 + _p1 + _a0 + _a1) & 0) in
    let _sp = rem > 0 ? iterate(pb_pack_argv_step, rem, _s0 + 1, b2) : _s0 in
    let _pn = pb_put_u64(b2, 21102592 + (2 + rem) * 8, 0) in
    pb_fork_exec_wait(b2 + ((_sp + _pn) & 0), b2 + 21168128));

effect(mmap, proc, exit_group)
fn pb_cmd_replay_pack(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? 2 : (
    let _e0 = pb_put_u64(b, 21102584, 0) in
    let l0 = pb_copy_argv(b, 2, 21168128, 1024) in
    let l1 = pb_copy_argv(b, 3, 21168128 + l0 + 1, 1024) in
    let _s1 = pb_wstr_materialize_pack(b, 41620) in
    let _p0 = pb_put_u64(b, 21102592, b + 21168128) in
    let _p1 = pb_put_u64(b, 21102600, b + 41620) in
    let _p2 = pb_put_u64(b, 21102608, b + 21168128 + l0 + 1) in
    let _p3 = pb_put_u64(b, 21102616, 0) in
    pb_fork_exec_wait(b + ((_e0 + l1 + _s1 + _p0 + _p1 + _p2 + _p3) & 0), b + 21168128));

effect(mmap, proc, exit_group)
fn pb_cmd_gsd_op(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? 2 : (
    let _e0 = pb_put_u64(b, 21102584, 0) in
    let l0 = pb_copy_argv(b, 2, 21168128, 1024) in
    let _s1 = pb_wstr_xnode(b, 41684) in
    let _p0 = pb_put_u64(b, 21102592, b + 21168128) in
    let _p1 = pb_put_u64(b, 21102600, b + 41684) in
    let _p2 = pb_put_u64(b, 21102608, 0) in
    pb_fork_exec_wait(b + ((_e0 + l0 + _s1 + _p0 + _p1 + _p2) & 0), b + 21168128));


// =========================================================================
// PQC-Only Package Integrity (FIPS 202 Keccak-f[1600] / SHAKE256 MAC)
// Reuses verified 2x32-bit (lo, hi) lanes from tools/gs-canon/gs_pqc_fips202.gs
// Arena layout inside b (32 MiB mmap, zero overlap with argv 21102584..23265279):
//   23300000..23300631  Keccak state A[0..199], C[200..239], B[240..439], RC[440..631]
//   23301000..23301063  key64 (zero-padded 64 B)
//   23301100..23301163  pack.pqc 48 B header+tag (GSPQC001 + pack_len LE64 + 32 B tag)
//   23301200..23301263  metadata: +0=pos(0..135), +8=pack_len, +16=fd, +24=chunk_n, +32=chunk_pos, +40=diff
//   23302000..23306095  path buf A (pack.log / pack.pqc)
//   23310000..23314095  path buf B (key_file)
//   23320000..23336383  streaming read buf (16,320 B = 136 * 120)
//   23340000..23340511  command string literals
// =========================================================================

effect(mmap)
fn pb_pk_get32(b:int, o:int) -> int =
  pb_ub(b, o) | (pb_ub(b, o + 1) << 8) | (pb_ub(b, o + 2) << 16) | (pb_ub(b, o + 3) << 24);

effect(mmap)
fn pb_pk_put32(b:int, o:int, v:int) -> int =
  let _0 = pb_sb(b, o, v & 255) in
  let _1 = pb_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = pb_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = pb_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn pb_pk_put64(b:int, o:int, lo:int, hi:int) -> int =
  (pb_pk_put32(b, o, lo) + pb_pk_put32(b, o + 4, hi)) & 0;

fn pb_pk_shr32(x:int, n:int) -> int =
  n == 0 ? (x & 4294967295) : ((x & 4294967295) >> n) & ((1 << (32 - n)) - 1);

fn pb_pk_rotl_lo(lo:int, hi:int, n:int) -> int =
  let a = lo & 4294967295 in
  let c = hi & 4294967295 in
  n == 0 ? a :
  n == 32 ? c :
  n < 32 ? (((a << n) | pb_pk_shr32(c, 32 - n)) & 4294967295) :
  (((c << (n - 32)) | pb_pk_shr32(a, 64 - n)) & 4294967295);

fn pb_pk_rotl_hi(lo:int, hi:int, n:int) -> int = pb_pk_rotl_lo(hi, lo, n);

fn pb_pk_rho(x:int, y:int) -> int =
  x == 0 ? (y == 0 ? 0 : y == 1 ? 36 : y == 2 ? 3 : y == 3 ? 41 : 18) :
  x == 1 ? (y == 0 ? 1 : y == 1 ? 44 : y == 2 ? 10 : y == 3 ? 45 : 2) :
  x == 2 ? (y == 0 ? 62 : y == 1 ? 6 : y == 2 ? 43 : y == 3 ? 15 : 61) :
  x == 3 ? (y == 0 ? 28 : y == 1 ? 55 : y == 2 ? 25 : y == 3 ? 21 : 56) :
  (y == 0 ? 27 : y == 1 ? 20 : y == 2 ? 39 : y == 3 ? 8 : 14);

fn pb_pk_pi_lane(x:int, y:int) -> int =
  let nx = y in
  let raw = 2 * x + 3 * y in
  let ny = raw - 5 * (raw >= 20 ? 4 : raw >= 15 ? 3 : raw >= 10 ? 2 : raw >= 5 ? 1 : 0) in
  ny * 5 + nx;

effect(mmap)
fn pb_pk_init_rc(kb:int) -> int =
  let _0 = pb_pk_put64(kb, 440, 1, 0) in
  let _1 = pb_pk_put64(kb, 448, 32898, 0) in
  let _2 = pb_pk_put64(kb, 456, 32906, 2147483648) in
  let _3 = pb_pk_put64(kb, 464, 2147516416, 2147483648) in
  let _4 = pb_pk_put64(kb, 472, 32907, 0) in
  let _5 = pb_pk_put64(kb, 480, 2147483649, 0) in
  let _6 = pb_pk_put64(kb, 488, 2147516545, 2147483648) in
  let _7 = pb_pk_put64(kb, 496, 32777, 2147483648) in
  let _8 = pb_pk_put64(kb, 504, 138, 0) in
  let _9 = pb_pk_put64(kb, 512, 136, 0) in
  let _10 = pb_pk_put64(kb, 520, 2147516425, 0) in
  let _11 = pb_pk_put64(kb, 528, 2147483658, 0) in
  let _12 = pb_pk_put64(kb, 536, 2147516555, 0) in
  let _13 = pb_pk_put64(kb, 544, 139, 2147483648) in
  let _14 = pb_pk_put64(kb, 552, 32905, 2147483648) in
  let _15 = pb_pk_put64(kb, 560, 32771, 2147483648) in
  let _16 = pb_pk_put64(kb, 568, 32770, 2147483648) in
  let _17 = pb_pk_put64(kb, 576, 128, 2147483648) in
  let _18 = pb_pk_put64(kb, 584, 32778, 0) in
  let _19 = pb_pk_put64(kb, 592, 2147483658, 2147483648) in
  let _20 = pb_pk_put64(kb, 600, 2147516545, 2147483648) in
  let _21 = pb_pk_put64(kb, 608, 32896, 2147483648) in
  let _22 = pb_pk_put64(kb, 616, 2147483649, 0) in
  let _23 = pb_pk_put64(kb, 624, 2147516424, 2147483648) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23) & 0;

effect(mmap)
fn pb_pk_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = pb_sb(ptr, i, 0) in
  acc + (_z & 0);

effect(mmap)
fn pb_pk_theta_step(acc:int, x:int, kb:int) -> int =
  let o = x * 8 in
  let lo = pb_pk_get32(kb, o) ^ pb_pk_get32(kb, o + 40) ^ pb_pk_get32(kb, o + 80) ^ pb_pk_get32(kb, o + 120) ^ pb_pk_get32(kb, o + 160) in
  let hi = pb_pk_get32(kb, o + 4) ^ pb_pk_get32(kb, o + 44) ^ pb_pk_get32(kb, o + 84) ^ pb_pk_get32(kb, o + 124) ^ pb_pk_get32(kb, o + 164) in
  let _p = pb_pk_put64(kb, 200 + o, lo, hi) in
  acc + (_p & 0);

effect(mmap)
fn pb_pk_rhopi_lane(kb:int, x:int, y:int, dlo:int, dhi:int) -> int =
  let src = (y * 5 + x) * 8 in
  let alo = pb_pk_get32(kb, src) ^ dlo in
  let ahi = pb_pk_get32(kb, src + 4) ^ dhi in
  let sh = pb_pk_rho(x, y) in
  let dst = 240 + pb_pk_pi_lane(x, y) * 8 in
  pb_pk_put64(kb, dst, pb_pk_rotl_lo(alo, ahi, sh), pb_pk_rotl_hi(alo, ahi, sh));

effect(mmap)
fn pb_pk_rhopi_col_step(acc:int, x:int, kb:int) -> int =
  let px = x == 0 ? 4 : x - 1 in
  let nx = x == 4 ? 0 : x + 1 in
  let plo = pb_pk_get32(kb, 200 + px * 8) in
  let phi = pb_pk_get32(kb, 204 + px * 8) in
  let nlo = pb_pk_get32(kb, 200 + nx * 8) in
  let nhi = pb_pk_get32(kb, 204 + nx * 8) in
  let dlo = plo ^ pb_pk_rotl_lo(nlo, nhi, 1) in
  let dhi = phi ^ pb_pk_rotl_hi(nlo, nhi, 1) in
  let _0 = pb_pk_rhopi_lane(kb, x, 0, dlo, dhi) in
  let _1 = pb_pk_rhopi_lane(kb, x, 1, dlo, dhi) in
  let _2 = pb_pk_rhopi_lane(kb, x, 2, dlo, dhi) in
  let _3 = pb_pk_rhopi_lane(kb, x, 3, dlo, dhi) in
  let _4 = pb_pk_rhopi_lane(kb, x, 4, dlo, dhi) in
  acc + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn pb_pk_chi_lane(kb:int, r:int, x:int) -> int =
  let x1 = x == 4 ? 0 : x + 1 in
  let x2 = x >= 3 ? x - 3 : x + 2 in
  let ia = 240 + (r + x) * 8 in
  let ib = 240 + (r + x1) * 8 in
  let ic = 240 + (r + x2) * 8 in
  let lo = pb_pk_get32(kb, ia) ^ ((pb_pk_get32(kb, ib) ^ 4294967295) & pb_pk_get32(kb, ic)) in
  let hi = pb_pk_get32(kb, ia + 4) ^ ((pb_pk_get32(kb, ib + 4) ^ 4294967295) & pb_pk_get32(kb, ic + 4)) in
  pb_pk_put64(kb, (r + x) * 8, lo, hi);

effect(mmap)
fn pb_pk_chi_step(acc:int, y:int, kb:int) -> int =
  let r = y * 5 in
  let _0 = pb_pk_chi_lane(kb, r, 0) in
  let _1 = pb_pk_chi_lane(kb, r, 1) in
  let _2 = pb_pk_chi_lane(kb, r, 2) in
  let _3 = pb_pk_chi_lane(kb, r, 3) in
  let _4 = pb_pk_chi_lane(kb, r, 4) in
  acc + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn pb_pk_round_step(acc:int, r:int, kb:int) -> int =
  let a1 = iterate(pb_pk_theta_step, 5, acc, kb) in
  let a2 = iterate(pb_pk_rhopi_col_step, 5, a1, kb) in
  let a3 = iterate(pb_pk_chi_step, 5, a2, kb) in
  let rc_o = 440 + r * 8 in
  let _i = pb_pk_put64(kb, 0, pb_pk_get32(kb, 0) ^ pb_pk_get32(kb, rc_o), pb_pk_get32(kb, 4) ^ pb_pk_get32(kb, rc_o + 4)) in
  a3 + (_i & 0);

effect(mmap)
fn pb_keccak_f1600(kb:int) -> int = iterate(pb_pk_round_step, 24, 0, kb);

effect(mmap)
fn pb_pqc_abs_byte(b:int, v:int) -> int =
  let kb = b + 23300000 in
  let pos = pb_u64(b, 23301200) in
  let _x = pb_sb(kb, pos, pb_ub(kb, pos) ^ (v & 255)) in
  let np = pos + 1 in
  np == 136 ? (
    let _f = pb_keccak_f1600(kb + (_x & 0)) in
    pb_put_u64(b, 23301200, 0) + (_f & 0)
  ) : (pb_put_u64(b, 23301200, np) + (_x & 0));

effect(mmap)
fn pb_pqc_abs_buf_step(acc:int, i:int, b:int) -> int =
  let v = pb_ub(b, 23320000 + i) in
  let _a = pb_pqc_abs_byte(b, v) in
  acc + (_a & 0);

effect(mmap)
fn pb_pqc_abs_key_step(acc:int, i:int, b:int) -> int =
  let v = pb_ub(b, 23301000 + i) in
  let _a = pb_pqc_abs_byte(b, v) in
  acc + (_a & 0);

effect(mmap)
fn pb_pqc_abs_u64_le(b:int, val:int) -> int =
  let _0 = pb_pqc_abs_byte(b, val & 255) in
  let _1 = pb_pqc_abs_byte(b, (val >> 8) & 255) in
  let _2 = pb_pqc_abs_byte(b, (val >> 16) & 255) in
  let _3 = pb_pqc_abs_byte(b, (val >> 24) & 255) in
  let _4 = pb_pqc_abs_byte(b, (val >> 32) & 255) in
  let _5 = pb_pqc_abs_byte(b, (val >> 40) & 255) in
  let _6 = pb_pqc_abs_byte(b, (val >> 48) & 255) in
  let _7 = pb_pqc_abs_byte(b, (val >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap, read)
fn pb_pqc_stream_step(done:int, _i:int, b:int) -> int =
  done != 0 ? 1 : (
    let fd = pb_u64(b, 23301216) in
    let n = sys_read(fd, b + 23320000, 16320) in
    n <= 0 ? 1 : (
      let tot = pb_u64(b, 23301208) in
      let _t = pb_put_u64(b, 23301208, tot + n) in
      let _a = iterate(pb_pqc_abs_buf_step, n, 0, b + (_t & 0)) in
      0 + (_a & 0)));

effect(mmap, read)
fn pb_pqc_compute_pack_mac(b:int, fd:int) -> int =
  let kb = b + 23300000 in
  let _z = iterate(pb_pk_zero_step, 200, 0, kb) in
  let _rc = pb_pk_init_rc(kb + (_z & 0)) in
  let _p0 = pb_put_u64(b, 23301200, 0) in
  let _p1 = pb_put_u64(b, 23301208, 0) in
  let _p2 = pb_put_u64(b, 23301216, fd) in
  let b0 = b + ((_rc + _p0 + _p1 + _p2) & 0) in
  // Domain prefix: GSPQC001 (8 B) + key64 (64 B)
  let _h = pb_pqc_abs_u64_le(b0, 3544385972425741127) in
  let _k = iterate(pb_pqc_abs_key_step, 64, 0, b0 + (_h & 0)) in
  // Stream pack.log (up to 65536 * 16320 B = ~1 GiB)
  let _s = iterate(pb_pqc_stream_step, 65536, 0, b0 + (_k & 0)) in
  // Length trailer (8 B LE)
  let plen = pb_u64(b0, 23301208) in
  let _l = pb_pqc_abs_u64_le(b0 + (_s & 0), plen) in
  // Finalize SHAKE256 (suffix 0x1F = 31, pad10*1 0x80 = 128 at rate-1 = 135)
  let pos = pb_u64(b0, 23301200) in
  let _x0 = pb_sb(kb, pos, pb_ub(kb, pos) ^ 31) in
  let _x1 = pb_sb(kb, 135, pb_ub(kb, 135) ^ 128) in
  let _f = pb_keccak_f1600(kb + ((_l + _x0 + _x1) & 0)) in
  plen + (_f & 0);

effect(mmap)
fn pb_pqc_copy_tag_step(acc:int, i:int, b:int) -> int =
  let _s = pb_sb(b, 23301116 + i, pb_ub(b, 23300000 + i)) in
  acc + (_s & 0);

effect(mmap)
fn pb_pqc_cmp_tag_step(diff:int, i:int, b:int) -> int =
  diff | (pb_ub(b, 23301116 + i) ^ pb_ub(b, 23300000 + i));

effect(mmap, write)
fn pb_pqc_emit_json(b:int, is_verify:int, plen:int, ok:int) -> int =
  let _z = pb_put_u64(b, 48, 0) in
  let _0 = pb_out_c(b, 123) in
  let _1 = pb_out_c(b, 34) in
  let _2 = pb_out_c(b, 111) in
  let _3 = pb_out_c(b, 112) in
  let _4 = pb_out_c(b, 34) in
  let _5 = pb_out_c(b, 58) in
  let _6 = pb_out_c(b, 34) in
  let _7 = pb_out_str(b, is_verify != 0 ? 23340100 : 23340000) in
  let _8 = pb_out_c(b, 34) in
  let _9 = pb_out_c(b, 44) in
  let _a = pb_out_c(b, 34) in
  let _b = pb_out_c(b, 112) in
  let _c = pb_out_c(b, 97) in
  let _d = pb_out_c(b, 99) in
  let _e = pb_out_c(b, 107) in
  let _f = pb_out_c(b, 95) in
  let _g = pb_out_c(b, 98) in
  let _h = pb_out_c(b, 121) in
  let _i = pb_out_c(b, 116) in
  let _j = pb_out_c(b, 101) in
  let _k = pb_out_c(b, 115) in
  let _l = pb_out_c(b, 34) in
  let _m = pb_out_c(b, 58) in
  let _n = pb_out_u64(b, plen) in
  let _o = pb_out_c(b, 44) in
  let _p = pb_out_c(b, 34) in
  let _q = is_verify != 0 ? (
    let _q0 = pb_out_c(b, 109) in
    let _q1 = pb_out_c(b, 97) in
    let _q2 = pb_out_c(b, 99) in
    let _q3 = pb_out_c(b, 95) in
    let _q4 = pb_out_c(b, 111) in
    let _q5 = pb_out_c(b, 107) in
    (_q0 + _q1 + _q2 + _q3 + _q4 + _q5) & 0
  ) : (
    let _q0 = pb_out_c(b, 111) in
    let _q1 = pb_out_c(b, 107) in
    (_q0 + _q1) & 0
  ) in
  let _r = pb_out_c(b, 34) in
  let _s = pb_out_c(b, 58) in
  let _t = pb_out_u64(b, ok) in
  let _u = pb_out_c(b, 125) in
  let _v = pb_out_c(b, 10) in
  pb_out_flush(b + ((_z + _0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h + _i + _j + _k + _l + _m + _n + _o + _p + _q + _r + _s + _t + _u + _v) & 0));

effect(mmap)
fn pb_wstr_sign_pack(b:int, off:int) -> int =
  let _0 = pb_sb(b, off + 0, 115) in
  let _1 = pb_sb(b, off + 1, 105) in
  let _2 = pb_sb(b, off + 2, 103) in
  let _3 = pb_sb(b, off + 3, 110) in
  let _4 = pb_sb(b, off + 4, 45) in
  let _5 = pb_sb(b, off + 5, 112) in
  let _6 = pb_sb(b, off + 6, 97) in
  let _7 = pb_sb(b, off + 7, 99) in
  let _8 = pb_sb(b, off + 8, 107) in
  let _9 = pb_sb(b, off + 9, 0) in
  off + 9;

effect(mmap)
fn pb_wstr_verify_pack_pqc(b:int, off:int) -> int =
  let _0 = pb_sb(b, off + 0, 118) in
  let _1 = pb_sb(b, off + 1, 101) in
  let _2 = pb_sb(b, off + 2, 114) in
  let _3 = pb_sb(b, off + 3, 105) in
  let _4 = pb_sb(b, off + 4, 102) in
  let _5 = pb_sb(b, off + 5, 121) in
  let _6 = pb_sb(b, off + 6, 45) in
  let _7 = pb_sb(b, off + 7, 112) in
  let _8 = pb_sb(b, off + 8, 97) in
  let _9 = pb_sb(b, off + 9, 99) in
  let _10 = pb_sb(b, off + 10, 107) in
  let _11 = pb_sb(b, off + 11, 45) in
  let _12 = pb_sb(b, off + 12, 112) in
  let _13 = pb_sb(b, off + 13, 113) in
  let _14 = pb_sb(b, off + 14, 99) in
  let _15 = pb_sb(b, off + 15, 0) in
  off + 15;

effect(mmap)
fn pb_wstr_dag_pqc(b:int, off:int) -> int =
  let _0 = pb_sb(b, off + 0, 47) in
  let _1 = pb_sb(b, off + 1, 116) in
  let _2 = pb_sb(b, off + 2, 120) in
  let _3 = pb_sb(b, off + 3, 108) in
  let _4 = pb_sb(b, off + 4, 111) in
  let _5 = pb_sb(b, off + 5, 103) in
  let _6 = pb_sb(b, off + 6, 47) in
  let _7 = pb_sb(b, off + 7, 112) in
  let _8 = pb_sb(b, off + 8, 97) in
  let _9 = pb_sb(b, off + 9, 99) in
  let _10 = pb_sb(b, off + 10, 107) in
  let _11 = pb_sb(b, off + 11, 46) in
  let _12 = pb_sb(b, off + 12, 112) in
  let _13 = pb_sb(b, off + 13, 113) in
  let _14 = pb_sb(b, off + 14, 99) in
  let _15 = pb_sb(b, off + 15, 0) in
  off + 15;


effect(mmap, openat, read, write, close)
fn pb_cmd_sign_pack(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? 2 : (
    let _sl = pb_copy_argv(b, 2, 23302000, 3900) in
    let _kl = pb_copy_argv(b, 3, 23310000, 3900) in
    let _zk = iterate(pb_pk_zero_step, 64, 0, b + 23301000) in
    let klen = pb_read_file(b + (_zk & 0), 23310000, 23301000, 64) in
    klen < 8 ? 1 : (
      let _sp = pb_wstr_dag_pack(b, 23340200) in
      let _ap = pb_app_cstr(b + (_sp & 0), 23302000, _sl, 23340200) in
      let fd = sys_openat(-100, b + 23302000, 0, 0) in
      fd < 0 ? 1 : (
        let plen = pb_pqc_compute_pack_mac(b + (_ap & 0), fd) in
        let _cl = sys_close(fd) in
        let _pm = pb_put_u64(b, 23301100, 3544385972425741127) in
        let _pl = pb_put_u64(b, 23301108, plen) in
        let _pt = iterate(pb_pqc_copy_tag_step, 32, 0, b + ((_cl + _pm + _pl) & 0)) in
        let _sp2 = pb_wstr_dag_pqc(b, 23340300) in
        let _ap2 = pb_app_cstr(b + ((_pt + _sp2) & 0), 23302000, _sl, 23340300) in
        let ofd = sys_openat(-100, b + 23302000 + (_ap2 & 0), 577, 420) in
        ofd < 0 ? 1 : (
          let wr = sys_write(ofd, b + 23301100, 48) in
          let _oc = sys_close(ofd) in
          wr != 48 ? 1 : (
            let _em = pb_pqc_emit_json(b + (_oc & 0), 0, plen, 1) in
            0 + (_em & 0))))));

effect(mmap, openat, read, write, close)
fn pb_cmd_verify_pack_pqc(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? 2 : (
    let _sl = pb_copy_argv(b, 2, 23302000, 3900) in
    let _kl = pb_copy_argv(b, 3, 23310000, 3900) in
    let _zk = iterate(pb_pk_zero_step, 64, 0, b + 23301000) in
    let klen = pb_read_file(b + (_zk & 0), 23310000, 23301000, 64) in
    klen < 8 ? 1 : (
      let _sp2 = pb_wstr_dag_pqc(b, 23340300) in
      let _ap2 = pb_app_cstr(b + (_sp2 & 0), 23302000, _sl, 23340300) in
      let qlen = pb_read_file(b + (_ap2 & 0), 23302000, 23301100, 64) in
      qlen != 48 ? 1 : (
        let magic = pb_u64(b, 23301100) in
        magic != 3544385972425741127 ? 1 : (
          let exp_len = pb_u64(b, 23301108) in
          let _sp = pb_wstr_dag_pack(b, 23340200) in
          let _ap = pb_app_cstr(b + (_sp & 0), 23302000, _sl, 23340200) in
          let fd = sys_openat(-100, b + 23302000 + (_ap & 0), 0, 0) in
          fd < 0 ? 1 : (
            let plen = pb_pqc_compute_pack_mac(b, fd) in
            let _cl = sys_close(fd) in
            let diff = iterate(pb_pqc_cmp_tag_step, 32, 0, b + (_cl & 0)) in
            let ok = (plen == exp_len && diff == 0) ? 1 : 0 in
            let _em = pb_pqc_emit_json(b, 1, plen, ok) in
            (ok == 1 ? 0 : 3) + (_em & 0))))));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(33554432) in
  let argc = cli_argc() in
  argc < 2 ? 2 : (
    let _c = pb_copy_argv(b, 1, 24576, 64) in
    let _s0 = pb_wstr_verify_pack(b, 41428) in
    let _s1 = pb_wstr_verify_ckp(b, 41492) in
    let _s2 = pb_wstr_commit_pack(b, 41748) in
    let _s3 = pb_wstr_replay_pack(b, 41812) in
    let _s4 = pb_wstr_gsd_op(b, 41876) in
    let b0 = b + ((_c + _s0 + _s1 + _s2 + _s3 + _s4) & 0) in
    pb_streq(b0, 24576, 41428) != 0 ? pb_cmd_verify_pack(b0) : (
    pb_streq(b0, 24576, 41492) != 0 ? pb_cmd_verify_ckp(b0) : (
    pb_streq(b0, 24576, 41748) != 0 ? pb_cmd_commit_pack(b0) : (
    pb_streq(b0, 24576, 41812) != 0 ? pb_cmd_replay_pack(b0) : (
    pb_streq(b0, 24576, 41876) != 0 ? pb_cmd_gsd_op(b0) : (
    let _s5 = pb_wstr_sign_pack(b0, 23340000) in
    let _s6 = pb_wstr_verify_pack_pqc(b0, 23340100) in
    let b1 = b0 + ((_s5 + _s6) & 0) in
    pb_streq(b1, 24576, 23340000) != 0 ? pb_cmd_sign_pack(b1) : (
    pb_streq(b1, 24576, 23340100) != 0 ? pb_cmd_verify_pack_pqc(b1) : 2)))))));
