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
fn pb_u64(b:int, off:int) -> int = buf_u64(b, off);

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
  let len = pb_copy_argv(b, src_idx, 21233664 + str_pos, 1024) in
  let _wp = pb_put_u64(b, 21102592 + slot * 8, b + 21233664 + str_pos) in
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
  (argc < 7 || argc >= 16382) ? 2 : (
    let _e0 = pb_put_u64(b, 21102584, 0) in
    let _s0 = pb_copy_argv(b, 2, 21233664, 1024) in
    let _s1 = pb_wstr_batch_commit_pack(b, 41556) in
    let _p0 = pb_put_u64(b, 21102592, b + 21233664) in
    let _p1 = pb_put_u64(b, 21102600, b + 41556) in
    let _a0 = pb_put_u64(b, 72, 3) in
    let _a1 = pb_put_u64(b, 80, 2) in
    let rem = argc - 3 in
    let b2 = b + ((_e0 + _s1 + _p0 + _p1 + _a0 + _a1) & 0) in
    let _sp = rem > 0 ? iterate(pb_pack_argv_step, rem, _s0 + 1, b2) : _s0 in
    let _pn = pb_put_u64(b2, 21102592 + (2 + rem) * 8, 0) in
    pb_fork_exec_wait(b2 + ((_sp + _pn) & 0), b2 + 21233664));

effect(mmap, proc, exit_group)
fn pb_cmd_replay_pack(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? 2 : (
    let _e0 = pb_put_u64(b, 21102584, 0) in
    let l0 = pb_copy_argv(b, 2, 21233664, 1024) in
    let l1 = pb_copy_argv(b, 3, 21233664 + l0 + 1, 1024) in
    let _s1 = pb_wstr_materialize_pack(b, 41620) in
    let _p0 = pb_put_u64(b, 21102592, b + 21233664) in
    let _p1 = pb_put_u64(b, 21102600, b + 41620) in
    let _p2 = pb_put_u64(b, 21102608, b + 21233664 + l0 + 1) in
    let _p3 = pb_put_u64(b, 21102616, 0) in
    pb_fork_exec_wait(b + ((_e0 + l1 + _s1 + _p0 + _p1 + _p2 + _p3) & 0), b + 21233664));

effect(mmap, proc, exit_group)
fn pb_cmd_gsd_op(b:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? 2 : (
    let _e0 = pb_put_u64(b, 21102584, 0) in
    let l0 = pb_copy_argv(b, 2, 21233664, 1024) in
    let _s1 = pb_wstr_xnode(b, 41684) in
    let _p0 = pb_put_u64(b, 21102592, b + 21233664) in
    let _p1 = pb_put_u64(b, 21102600, b + 41684) in
    let _p2 = pb_put_u64(b, 21102608, 0) in
    pb_fork_exec_wait(b + ((_e0 + l0 + _s1 + _p0 + _p1 + _p2) & 0), b + 21233664));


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

fn pb_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

effect(mmap)
fn pb_pk_init_rc(kb:int) -> int =
  let _0 = pb_put_u64(kb, 440, 1) in
  let _1 = pb_put_u64(kb, 448, 32898) in
  let _2 = pb_put_u64(kb, 456, -9223372036854742902) in
  let _3 = pb_put_u64(kb, 464, -9223372034707259392) in
  let _4 = pb_put_u64(kb, 472, 32907) in
  let _5 = pb_put_u64(kb, 480, 2147483649) in
  let _6 = pb_put_u64(kb, 488, -9223372034707259263) in
  let _7 = pb_put_u64(kb, 496, -9223372036854743031) in
  let _8 = pb_put_u64(kb, 504, 138) in
  let _9 = pb_put_u64(kb, 512, 136) in
  let _10 = pb_put_u64(kb, 520, 2147516425) in
  let _11 = pb_put_u64(kb, 528, 2147483658) in
  let _12 = pb_put_u64(kb, 536, 2147516555) in
  let _13 = pb_put_u64(kb, 544, -9223372036854775669) in
  let _14 = pb_put_u64(kb, 552, -9223372036854742903) in
  let _15 = pb_put_u64(kb, 560, -9223372036854743037) in
  let _16 = pb_put_u64(kb, 568, -9223372036854743038) in
  let _17 = pb_put_u64(kb, 576, -9223372036854775680) in
  let _18 = pb_put_u64(kb, 584, 32778) in
  let _19 = pb_put_u64(kb, 592, -9223372034707292150) in
  let _20 = pb_put_u64(kb, 600, -9223372034707259263) in
  let _21 = pb_put_u64(kb, 608, -9223372036854742912) in
  let _22 = pb_put_u64(kb, 616, 2147483649) in
  let _23 = pb_put_u64(kb, 624, -9223372034707259384) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23) & 0;

effect(mmap)
fn pb_pk_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = pb_sb(ptr, i, 0) in
  acc + (_z & 0);

effect(mmap)
fn pb_pk_round_step(acc:int, r:int, kb:int) -> int =
  // Theta: C[x] = A[x,0] ^ A[x,1] ^ A[x,2] ^ A[x,3] ^ A[x,4]
  let c0 = buf_u64(kb, 0) ^ buf_u64(kb, 40) ^ buf_u64(kb, 80) ^ buf_u64(kb, 120) ^ buf_u64(kb, 160) in
  let c1 = buf_u64(kb, 8) ^ buf_u64(kb, 48) ^ buf_u64(kb, 88) ^ buf_u64(kb, 128) ^ buf_u64(kb, 168) in
  let c2 = buf_u64(kb, 16) ^ buf_u64(kb, 56) ^ buf_u64(kb, 96) ^ buf_u64(kb, 136) ^ buf_u64(kb, 176) in
  let c3 = buf_u64(kb, 24) ^ buf_u64(kb, 64) ^ buf_u64(kb, 104) ^ buf_u64(kb, 144) ^ buf_u64(kb, 184) in
  let c4 = buf_u64(kb, 32) ^ buf_u64(kb, 72) ^ buf_u64(kb, 112) ^ buf_u64(kb, 152) ^ buf_u64(kb, 192) in
  let d0 = c4 ^ pb_rotl64(c1, 1) in
  let d1 = c0 ^ pb_rotl64(c2, 1) in
  let d2 = c1 ^ pb_rotl64(c3, 1) in
  let d3 = c2 ^ pb_rotl64(c4, 1) in
  let d4 = c3 ^ pb_rotl64(c0, 1) in
  // Rho + Pi -> B at kb+240
  let _b0  = pb_put_u64(kb, 240, buf_u64(kb, 0) ^ d0) in
  let _b1  = pb_put_u64(kb, 320, pb_rotl64(buf_u64(kb, 8) ^ d1, 1)) in
  let _b2  = pb_put_u64(kb, 400, pb_rotl64(buf_u64(kb, 16) ^ d2, 62)) in
  let _b3  = pb_put_u64(kb, 280, pb_rotl64(buf_u64(kb, 24) ^ d3, 28)) in
  let _b4  = pb_put_u64(kb, 360, pb_rotl64(buf_u64(kb, 32) ^ d4, 27)) in
  let _b5  = pb_put_u64(kb, 368, pb_rotl64(buf_u64(kb, 40) ^ d0, 36)) in
  let _b6  = pb_put_u64(kb, 248, pb_rotl64(buf_u64(kb, 48) ^ d1, 44)) in
  let _b7  = pb_put_u64(kb, 328, pb_rotl64(buf_u64(kb, 56) ^ d2, 6)) in
  let _b8  = pb_put_u64(kb, 408, pb_rotl64(buf_u64(kb, 64) ^ d3, 55)) in
  let _b9  = pb_put_u64(kb, 288, pb_rotl64(buf_u64(kb, 72) ^ d4, 20)) in
  let _b10 = pb_put_u64(kb, 296, pb_rotl64(buf_u64(kb, 80) ^ d0, 3)) in
  let _b11 = pb_put_u64(kb, 376, pb_rotl64(buf_u64(kb, 88) ^ d1, 10)) in
  let _b12 = pb_put_u64(kb, 256, pb_rotl64(buf_u64(kb, 96) ^ d2, 43)) in
  let _b13 = pb_put_u64(kb, 336, pb_rotl64(buf_u64(kb, 104) ^ d3, 25)) in
  let _b14 = pb_put_u64(kb, 416, pb_rotl64(buf_u64(kb, 112) ^ d4, 39)) in
  let _b15 = pb_put_u64(kb, 424, pb_rotl64(buf_u64(kb, 120) ^ d0, 41)) in
  let _b16 = pb_put_u64(kb, 304, pb_rotl64(buf_u64(kb, 128) ^ d1, 45)) in
  let _b17 = pb_put_u64(kb, 384, pb_rotl64(buf_u64(kb, 136) ^ d2, 15)) in
  let _b18 = pb_put_u64(kb, 264, pb_rotl64(buf_u64(kb, 144) ^ d3, 21)) in
  let _b19 = pb_put_u64(kb, 344, pb_rotl64(buf_u64(kb, 152) ^ d4, 8)) in
  let _b20 = pb_put_u64(kb, 352, pb_rotl64(buf_u64(kb, 160) ^ d0, 18)) in
  let _b21 = pb_put_u64(kb, 432, pb_rotl64(buf_u64(kb, 168) ^ d1, 2)) in
  let _b22 = pb_put_u64(kb, 312, pb_rotl64(buf_u64(kb, 176) ^ d2, 61)) in
  let _b23 = pb_put_u64(kb, 392, pb_rotl64(buf_u64(kb, 184) ^ d3, 56)) in
  let _b24 = pb_put_u64(kb, 272, pb_rotl64(buf_u64(kb, 192) ^ d4, 14)) in
  let z0 = (_b0+_b1+_b2+_b3+_b4+_b5+_b6+_b7+_b8+_b9+_b10+_b11+_b12+_b13+_b14+_b15+_b16+_b17+_b18+_b19+_b20+_b21+_b22+_b23+_b24) & 0 in
  let kb2 = kb + z0 in
  // Chi + Iota -> A at kb2
  let t0 = buf_u64(kb2, 240) in let t1 = buf_u64(kb2, 248) in let t2 = buf_u64(kb2, 256) in let t3 = buf_u64(kb2, 264) in let t4 = buf_u64(kb2, 272) in
  let _a0 = pb_put_u64(kb2, 0,  t0 ^ ((t1 ^ -1) & t2) ^ buf_u64(kb2, 440 + r * 8)) in
  let _a1 = pb_put_u64(kb2, 8,  t1 ^ ((t2 ^ -1) & t3)) in
  let _a2 = pb_put_u64(kb2, 16, t2 ^ ((t3 ^ -1) & t4)) in
  let _a3 = pb_put_u64(kb2, 24, t3 ^ ((t4 ^ -1) & t0)) in
  let _a4 = pb_put_u64(kb2, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = buf_u64(kb2, 280) in let u1 = buf_u64(kb2, 288) in let u2 = buf_u64(kb2, 296) in let u3 = buf_u64(kb2, 304) in let u4 = buf_u64(kb2, 312) in
  let _a5 = pb_put_u64(kb2, 40, u0 ^ ((u1 ^ -1) & u2)) in
  let _a6 = pb_put_u64(kb2, 48, u1 ^ ((u2 ^ -1) & u3)) in
  let _a7 = pb_put_u64(kb2, 56, u2 ^ ((u3 ^ -1) & u4)) in
  let _a8 = pb_put_u64(kb2, 64, u3 ^ ((u4 ^ -1) & u0)) in
  let _a9 = pb_put_u64(kb2, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = buf_u64(kb2, 320) in let v1 = buf_u64(kb2, 328) in let v2 = buf_u64(kb2, 336) in let v3 = buf_u64(kb2, 344) in let v4 = buf_u64(kb2, 352) in
  let _a10 = pb_put_u64(kb2, 80,  v0 ^ ((v1 ^ -1) & v2)) in
  let _a11 = pb_put_u64(kb2, 88,  v1 ^ ((v2 ^ -1) & v3)) in
  let _a12 = pb_put_u64(kb2, 96,  v2 ^ ((v3 ^ -1) & v4)) in
  let _a13 = pb_put_u64(kb2, 104, v3 ^ ((v4 ^ -1) & v0)) in
  let _a14 = pb_put_u64(kb2, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = buf_u64(kb2, 360) in let w1 = buf_u64(kb2, 368) in let w2 = buf_u64(kb2, 376) in let w3 = buf_u64(kb2, 384) in let w4 = buf_u64(kb2, 392) in
  let _a15 = pb_put_u64(kb2, 120, w0 ^ ((w1 ^ -1) & w2)) in
  let _a16 = pb_put_u64(kb2, 128, w1 ^ ((w2 ^ -1) & w3)) in
  let _a17 = pb_put_u64(kb2, 136, w2 ^ ((w3 ^ -1) & w4)) in
  let _a18 = pb_put_u64(kb2, 144, w3 ^ ((w4 ^ -1) & w0)) in
  let _a19 = pb_put_u64(kb2, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = buf_u64(kb2, 400) in let y1 = buf_u64(kb2, 408) in let y2 = buf_u64(kb2, 416) in let y3 = buf_u64(kb2, 424) in let y4 = buf_u64(kb2, 432) in
  let _a20 = pb_put_u64(kb2, 160, y0 ^ ((y1 ^ -1) & y2)) in
  let _a21 = pb_put_u64(kb2, 168, y1 ^ ((y2 ^ -1) & y3)) in
  let _a22 = pb_put_u64(kb2, 176, y2 ^ ((y3 ^ -1) & y4)) in
  let _a23 = pb_put_u64(kb2, 184, y3 ^ ((y4 ^ -1) & y0)) in
  let _a24 = pb_put_u64(kb2, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((_a0+_a1+_a2+_a3+_a4+_a5+_a6+_a7+_a8+_a9+_a10+_a11+_a12+_a13+_a14+_a15+_a16+_a17+_a18+_a19+_a20+_a21+_a22+_a23+_a24) & 0);

effect(mmap)
fn pb_pk_round_4x(acc:int, r4:int, b:int) -> int =
  let r = r4 * 4 in
  let a0 = pb_pk_round_step(acc, r, b) in
  let a1 = pb_pk_round_step(a0, r + 1, b) in
  let a2 = pb_pk_round_step(a1, r + 2, b) in
  pb_pk_round_step(a2, r + 3, b);

effect(mmap)
fn pb_keccak_f1600(kb:int) -> int = iterate(pb_pk_round_4x, 6, 0, kb);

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

effect(mmap)
fn pb_pqc_abs_blk136(kb:int, src:int) -> int =
  let _0  = pb_put_u64(kb, 0,   buf_u64(kb, 0)   ^ buf_u64(src, 0)) in
  let _1  = pb_put_u64(kb, 8,   buf_u64(kb, 8)   ^ buf_u64(src, 8)) in
  let _2  = pb_put_u64(kb, 16,  buf_u64(kb, 16)  ^ buf_u64(src, 16)) in
  let _3  = pb_put_u64(kb, 24,  buf_u64(kb, 24)  ^ buf_u64(src, 24)) in
  let _4  = pb_put_u64(kb, 32,  buf_u64(kb, 32)  ^ buf_u64(src, 32)) in
  let _5  = pb_put_u64(kb, 40,  buf_u64(kb, 40)  ^ buf_u64(src, 40)) in
  let _6  = pb_put_u64(kb, 48,  buf_u64(kb, 48)  ^ buf_u64(src, 48)) in
  let _7  = pb_put_u64(kb, 56,  buf_u64(kb, 56)  ^ buf_u64(src, 56)) in
  let _8  = pb_put_u64(kb, 64,  buf_u64(kb, 64)  ^ buf_u64(src, 64)) in
  let _9  = pb_put_u64(kb, 72,  buf_u64(kb, 72)  ^ buf_u64(src, 72)) in
  let _10 = pb_put_u64(kb, 80,  buf_u64(kb, 80)  ^ buf_u64(src, 80)) in
  let _11 = pb_put_u64(kb, 88,  buf_u64(kb, 88)  ^ buf_u64(src, 88)) in
  let _12 = pb_put_u64(kb, 96,  buf_u64(kb, 96)  ^ buf_u64(src, 96)) in
  let _13 = pb_put_u64(kb, 104, buf_u64(kb, 104) ^ buf_u64(src, 104)) in
  let _14 = pb_put_u64(kb, 112, buf_u64(kb, 112) ^ buf_u64(src, 112)) in
  let _15 = pb_put_u64(kb, 120, buf_u64(kb, 120) ^ buf_u64(src, 120)) in
  let _16 = pb_put_u64(kb, 128, buf_u64(kb, 128) ^ buf_u64(src, 128)) in
  let z = (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16) & 0 in
  pb_keccak_f1600(kb + z);

effect(mmap)
fn pb_pqc_blk_step(off:int, _i:int, b:int) -> int =
  let end = buf_u64(b, 23301224) in
  off + 136 > end ? off : (
    let _f = pb_pqc_abs_blk136(b + 23300000, b + 23320000 + off) in
    off + 136 + (_f & 0));

effect(mmap)
fn pb_pqc_tail_step(off:int, _i:int, b:int) -> int =
  let end = buf_u64(b, 23301224) in
  off >= end ? off : (
    let _a = pb_pqc_abs_byte(b, pb_ub(b, 23320000 + off)) in
    off + 1 + (_a & 0));

effect(mmap)
fn pb_pqc_align_step(off:int, _i:int, b:int) -> int =
  let end = buf_u64(b, 23301224) in
  let pos = buf_u64(b, 23301200) in
  (pos == 0 || off >= end) ? off : (
    let _a = pb_pqc_abs_byte(b, pb_ub(b, 23320000 + off)) in
    off + 1 + (_a & 0));

effect(mmap, read)
fn pb_pqc_stream_step(done:int, _i:int, b:int) -> int =
  done != 0 ? 1 : (
    let fd = buf_u64(b, 23301216) in
    let n = sys_read(fd, b + 23320000, 16320) in
    n <= 0 ? 1 : (
      let _t = pb_put_u64(b, 23301208, buf_u64(b, 23301208) + n) in
      let _e = pb_put_u64(b, 23301224, n) in
      let b0 = b + ((_t + _e) & 0) in
      let o1 = iterate(pb_pqc_align_step, 136, 0, b0) in
      let o2 = iterate(pb_pqc_blk_step, 120, o1, b0) in
      let _o3 = iterate(pb_pqc_tail_step, 136, o2, b0) in
      0 + (_o3 & 0)));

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
          let _z0 = pb_sb(b, 23302000 + _ap, 0) in
          let fd = sys_openat(-100, b + 23302000 + (_z0 & 0), 0, 0) in
          fd < 0 ? 1 : (
            let plen = pb_pqc_compute_pack_mac(b, fd) in
            let _cl = sys_close(fd) in
            let diff = iterate(pb_pqc_cmp_tag_step, 32, 0, b + (_cl & 0)) in
            let ok = (plen == exp_len && diff == 0) ? 1 : 0 in
            let _em = pb_pqc_emit_json(b, 1, plen, ok) in
            (ok == 1 ? 0 : 3) + (_em & 0))))));


// ---- Embedded FIPS 204 ML-DSA-65 (reused from tools/gs-canon/gs_pqc_mldsa.gs) ----
// tools/gs-canon/gs_pqc_mldsa.gs — Standalone pure-GS zero-libc FIPS 204
// (ML-DSA-65 / ML-DSA-87) KeyGen / Sign / Verify verifier.
// Canonical PQC-Only rule (AGENTS.md Rule 6, 2026-12-26).
// Reuses Keccak-f[1600] 2x32-bit lane permutation & round constants from
// tools/gs-canon/gs_pqc_fips202.gs (src/selfhost/keccak.gs) and FIPS 204
// ring math (Q=8380417, zeta=1753, N_INV=8347681) from src/selfhost/mldsa-polynomial.gs.
// Zero libc, zero recursion (bounded iterate), DET=2/2, single 256 KiB arena.

effect(mmap) fn md_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn md_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn md_g32(b:int, o:int) -> int =
  buf_u64(b, o) & 4294967295;

effect(mmap)
fn md_p32(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, (buf_u64(b, o) & -4294967296) | (v & 4294967295)) & 0;

effect(mmap)
fn md_p64(b:int, o:int, lo:int, hi:int) -> int =
  (md_p32(b, o, lo) + md_p32(b, o + 4, hi)) & 0;

// Control register helpers (base 1024)
effect(mmap) fn md_rc(b:int, idx:int) -> int = md_g32(b, 1024 + idx * 4);
effect(mmap) fn md_wc(b:int, idx:int, v:int) -> int = md_p32(b, 1024 + idx * 4, v);

// Modular arithmetic over Q = 8380417 (exact signed-64 / 32-bit-safe helpers)
fn md_q() -> int = 8380417;
fn md_q_add(a:int, c:int) -> int = let s = a + c in s >= 8380417 ? s - 8380417 : s;
fn md_q_sub(a:int, c:int) -> int = let s = a - c in s < 0 ? s + 8380417 : s;
fn md_q_mod(x:int) -> int = let r = x % 8380417 in r < 0 ? r + 8380417 : r;
fn sol_q(x:int) -> int =
  let t1 = x >> 23 in
  let x1 = (x & 8388607) + (t1 << 13) - t1 in
  let t2 = x1 >> 23 in
  let x2 = (x1 & 8388607) + (t2 << 13) - t2 in
  let t3 = x2 >> 23 in
  let x3 = (x2 & 8388607) + (t3 << 13) - t3 in
  let x4 = x3 >= 8380417 ? x3 - 8380417 : (x3 < 0 ? x3 + 8380417 : x3) in
  x4 >= 8380417 ? x4 - 8380417 : (x4 < 0 ? x4 + 8380417 : x4);

fn md_q_mul(a:int, c:int) -> int = sol_q(a * c);
fn md_center(a:int) -> int = a > 4190208 ? a - 8380417 : a;
fn md_abs_c(a:int) -> int = a > 4190208 ? 8380417 - a : a;
fn md_iabs(a:int) -> int = a < 0 ? 0 - a : a;

// ---- Keccak-f[1600] (exact match: tools/gs-canon/gs_pqc_fips202.gs) ----
fn md_shr32(x:int, n:int) -> int =
  n == 0 ? (x & 4294967295) : ((x & 4294967295) >> n) & ((1 << (32 - n)) - 1);

fn md_rotl_lo(lo:int, hi:int, n:int) -> int =
  let a = lo & 4294967295 in
  let c = hi & 4294967295 in
  n == 0 ? a :
  n == 32 ? c :
  n < 32 ? (((a << n) | md_shr32(c, 32 - n)) & 4294967295) :
  (((c << (n - 32)) | md_shr32(a, 64 - n)) & 4294967295);

fn md_rotl_hi(lo:int, hi:int, n:int) -> int = md_rotl_lo(hi, lo, n);

fn md_rho(x:int, y:int) -> int =
  x == 0 ? (y == 0 ? 0 : y == 1 ? 36 : y == 2 ? 3 : y == 3 ? 41 : 18) :
  x == 1 ? (y == 0 ? 1 : y == 1 ? 44 : y == 2 ? 10 : y == 3 ? 45 : 2) :
  x == 2 ? (y == 0 ? 62 : y == 1 ? 6 : y == 2 ? 43 : y == 3 ? 15 : 61) :
  x == 3 ? (y == 0 ? 28 : y == 1 ? 55 : y == 2 ? 25 : y == 3 ? 21 : 56) :
  (y == 0 ? 27 : y == 1 ? 20 : y == 2 ? 39 : y == 3 ? 8 : 14);

fn md_pi_lane(x:int, y:int) -> int =
  let raw = 2 * x + 3 * y in
  let ny = raw - 5 * (raw >= 20 ? 4 : raw >= 15 ? 3 : raw >= 10 ? 2 : raw >= 5 ? 1 : 0) in
  ny * 5 + y;

effect(mmap)
fn md_init_rc(b:int) -> int = pb_pk_init_rc(b);

effect(mmap)
fn md_zero_step(acc:int, i:int, ptr:int) -> int =
  let _z = md_sb(ptr, i, 0) in
  acc + (_z & 0);

effect(mmap)
fn md_theta_step(acc:int, x:int, b:int) -> int =
  let o = x * 8 in
  let lo = md_g32(b, o) ^ md_g32(b, o + 40) ^ md_g32(b, o + 80) ^ md_g32(b, o + 120) ^ md_g32(b, o + 160) in
  let hi = md_g32(b, o + 4) ^ md_g32(b, o + 44) ^ md_g32(b, o + 84) ^ md_g32(b, o + 124) ^ md_g32(b, o + 164) in
  let _p = md_p64(b, 200 + o, lo, hi) in
  acc + (_p & 0);

effect(mmap)
fn md_rhopi_lane(b:int, x:int, y:int, dlo:int, dhi:int) -> int =
  let src = (y * 5 + x) * 8 in
  let alo = md_g32(b, src) ^ dlo in
  let ahi = md_g32(b, src + 4) ^ dhi in
  let sh = md_rho(x, y) in
  let dst = 240 + md_pi_lane(x, y) * 8 in
  md_p64(b, dst, md_rotl_lo(alo, ahi, sh), md_rotl_hi(alo, ahi, sh));

effect(mmap)
fn md_rhopi_col_step(acc:int, x:int, b:int) -> int =
  let px = x == 0 ? 4 : x - 1 in
  let nx = x == 4 ? 0 : x + 1 in
  let dlo = md_g32(b, 200 + px * 8) ^ md_rotl_lo(md_g32(b, 200 + nx * 8), md_g32(b, 204 + nx * 8), 1) in
  let dhi = md_g32(b, 204 + px * 8) ^ md_rotl_hi(md_g32(b, 200 + nx * 8), md_g32(b, 204 + nx * 8), 1) in
  let _0 = md_rhopi_lane(b, x, 0, dlo, dhi) in
  let _1 = md_rhopi_lane(b, x, 1, dlo, dhi) in
  let _2 = md_rhopi_lane(b, x, 2, dlo, dhi) in
  let _3 = md_rhopi_lane(b, x, 3, dlo, dhi) in
  let _4 = md_rhopi_lane(b, x, 4, dlo, dhi) in
  acc + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn md_chi_lane(b:int, r:int, x:int) -> int =
  let x1 = x == 4 ? 0 : x + 1 in
  let x2 = x >= 3 ? x - 3 : x + 2 in
  let ia = 240 + (r + x) * 8 in
  let ib = 240 + (r + x1) * 8 in
  let ic = 240 + (r + x2) * 8 in
  let lo = md_g32(b, ia) ^ ((md_g32(b, ib) ^ 4294967295) & md_g32(b, ic)) in
  let hi = md_g32(b, ia + 4) ^ ((md_g32(b, ib + 4) ^ 4294967295) & md_g32(b, ic + 4)) in
  md_p64(b, (r + x) * 8, lo, hi);

effect(mmap)
fn md_chi_step(acc:int, y:int, b:int) -> int =
  let r = y * 5 in
  let _0 = md_chi_lane(b, r, 0) in
  let _1 = md_chi_lane(b, r, 1) in
  let _2 = md_chi_lane(b, r, 2) in
  let _3 = md_chi_lane(b, r, 3) in
  let _4 = md_chi_lane(b, r, 4) in
  acc + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn md_round_step(acc:int, r:int, b:int) -> int =
  let a1 = iterate(md_theta_step, 5, acc, b) in
  let a2 = iterate(md_rhopi_col_step, 5, a1, b) in
  let a3 = iterate(md_chi_step, 5, a2, b) in
  let rc_o = 440 + r * 8 in
  let _i = md_p64(b, 0, md_g32(b, 0) ^ md_g32(b, rc_o), md_g32(b, 4) ^ md_g32(b, rc_o + 4)) in
  a3 + (_i & 0);

effect(mmap)
fn keccak_f1600(b:int) -> int = pb_keccak_f1600(b);

// Streaming sponge using control regs:
// 12=sp_rate, 13=sp_pos, 14=sp_src, 15=sp_dst, 16=sp_len, 17=sp_suffix
effect(mmap)
fn sp_zero200_step(acc:int, w:int, b:int) -> int =
  acc + (buf_set_u64(b, w * 8, 0) & 0);

effect(mmap)
fn sp_init(b:int, rate:int, suffix:int) -> int =
  let z = iterate(sp_zero200_step, 25, 0, b) in
  let _0 = md_wc(b, 12, rate) in
  let _1 = md_wc(b, 13, 0) in
  let _2 = md_wc(b, 17, suffix) in
  z + ((_0 + _1 + _2) & 0);

effect(mmap)
fn sp_absorb_byte(b:int, v:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  let _x = md_sb(b, pos, md_u8(b, pos) ^ (v & 255)) in
  let npos = pos + 1 in
  npos == rate ?
    (let _f = keccak_f1600(b) in let _w = md_wc(b, 13, 0) in (_x + _f + _w) & 0) :
    (md_wc(b, 13, npos) & 0);

effect(mmap)
fn sp_absorb_step(acc:int, i:int, b:int) -> int =
  let src = md_rc(b, 14) in
  let _a = sp_absorb_byte(b, md_u8(b, src + i)) in
  acc + (_a & 0);

effect(mmap)
fn sp_xor_u64_step(acc:int, w:int, b:int, src:int) -> int =
  let o = w * 8 in
  acc + (buf_set_u64(b, o, buf_u64(b, o) ^ buf_u64(b, src + o)) & 0);

effect(mmap)
fn sp_abs_blk_step(acc:int, blk:int, b:int, src:int, rate:int) -> int =
  let _x = iterate(sp_xor_u64_step, rate >> 3, acc, b, src + blk * rate) in
  let _f = keccak_f1600(b + (_x & 0)) in
  acc + ((_x + _f) & 0);

effect(mmap)
fn sp_absorb(b:int, src:int, len:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  (pos == 0 && len >= rate && (rate & 7) == 0) ? (
    let nblk = len / rate in
    let done = nblk * rate in
    let _b = iterate(sp_abs_blk_step, nblk, 0, b, src, rate) in
    let rem = len - done in
    rem == 0 ? (_b & 0) : (
      let _0 = md_wc(b + (_b & 0), 14, src + done) in
      iterate(sp_absorb_step, rem, _0 & 0, b)
    )
  ) : (
    let _0 = md_wc(b, 14, src) in
    iterate(sp_absorb_step, len, _0 & 0, b)
  );

effect(mmap)
fn sp_finalize(b:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  let suf = md_rc(b, 17) in
  let _0 = md_sb(b, pos, md_u8(b, pos) ^ suf) in
  let _1 = md_sb(b, rate - 1, md_u8(b, rate - 1) ^ 128) in
  let _2 = keccak_f1600(b) in
  let _3 = md_wc(b, 13, 0) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn sp_squeeze_step(acc:int, i:int, b:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  let dst = md_rc(b, 15) in
  let _s = md_sb(b, dst + i, md_u8(b, pos)) in
  let npos = pos + 1 in
  let _u = npos == rate ? (keccak_f1600(b) + md_wc(b, 13, 0)) : md_wc(b, 13, npos) in
  acc + ((_s + _u) & 0);

effect(mmap)
fn sp_copy_u64_step(acc:int, w:int, b:int, dst:int) -> int =
  let o = w * 8 in
  acc + (buf_set_u64(b, dst + o, buf_u64(b, o)) & 0);

effect(mmap)
fn sp_sq_blk_step(acc:int, blk:int, b:int, dst:int, rate:int) -> int =
  let _c = iterate(sp_copy_u64_step, rate >> 3, acc, b, dst + blk * rate) in
  let _f = keccak_f1600(b + (_c & 0)) in
  acc + ((_c + _f) & 0);

effect(mmap)
fn sp_squeeze(b:int, dst:int, olen:int) -> int =
  let rate = md_rc(b, 12) in
  let pos = md_rc(b, 13) in
  (pos == 0 && olen >= rate && (rate & 7) == 0) ? (
    let nblk = olen / rate in
    let done = nblk * rate in
    let _b = iterate(sp_sq_blk_step, nblk, 0, b, dst, rate) in
    let rem = olen - done in
    rem == 0 ? (_b & 0) : (
      let _0 = md_wc(b + (_b & 0), 15, dst + done) in
      iterate(sp_squeeze_step, rem, _0 & 0, b)
    )
  ) : (
    let _0 = md_wc(b, 15, dst) in
    iterate(sp_squeeze_step, olen, _0 & 0, b)
  );

effect(mmap)
fn sp_copy_step(acc:int, i:int, b:int) -> int =
  let _s = md_sb(b, md_rc(b, 15) + i, md_u8(b, md_rc(b, 14) + i)) in
  acc + (_s & 0);

effect(mmap)
fn md_copy(b:int, dst:int, src:int, len:int) -> int =
  let _0 = md_wc(b, 14, src) in
  let _1 = md_wc(b, 15, dst) in
  iterate(sp_copy_step, len, (_0 + _1) & 0, b);

// ---- ZETAS[0..255] initialization (zeta = 1753 mod 8380417, bitrev8) ----
fn md_bitrev8(x:int) -> int =
  ((x & 1) << 7) | ((x & 2) << 5) | ((x & 4) << 3) | ((x & 8) << 1) |
  ((x & 16) >> 1) | ((x & 32) >> 3) | ((x & 64) >> 5) | ((x & 128) >> 7);

fn md_pow_q(base:int, e:int) -> int =
  let b0 = base % 8380417 in
  let r0 = (e & 1) != 0 ? b0 : 1 in
  let b1 = (b0 * b0) % 8380417 in
  let r1 = (e & 2) != 0 ? (r0 * b1) % 8380417 : r0 in
  let b2 = (b1 * b1) % 8380417 in
  let r2 = (e & 4) != 0 ? (r1 * b2) % 8380417 : r1 in
  let b3 = (b2 * b2) % 8380417 in
  let r3 = (e & 8) != 0 ? (r2 * b3) % 8380417 : r2 in
  let b4 = (b3 * b3) % 8380417 in
  let r4 = (e & 16) != 0 ? (r3 * b4) % 8380417 : r3 in
  let b5 = (b4 * b4) % 8380417 in
  let r5 = (e & 32) != 0 ? (r4 * b5) % 8380417 : r4 in
  let b6 = (b5 * b5) % 8380417 in
  let r6 = (e & 64) != 0 ? (r5 * b6) % 8380417 : r5 in
  let b7 = (b6 * b6) % 8380417 in
  (e & 128) != 0 ? (r6 * b7) % 8380417 : r6;

effect(mmap)
fn md_init_zeta_step(acc:int, i:int, b:int) -> int =
  let _p = md_p32(b, 2048 + i * 4, md_pow_q(1753, md_bitrev8(i))) in
  acc + (_p & 0);

effect(mmap)
fn md_init_zetas(b:int) -> int = iterate(md_init_zeta_step, 256, 0, b);

// ---- Polynomial arithmetic (each poly is 256 x 4B = 1024 B LE, u64 paired + Solinas) ----
effect(mmap)
fn poly_zero_step(acc:int, i:int, b:int) -> int =
  let _p = buf_set_u64(b, acc + i * 8, 0) & 0 in
  acc + _p;

effect(mmap)
fn poly_zero(b:int, dst:int) -> int =
  iterate(poly_zero_step, 128, dst, b) & 0;

effect(mmap)
fn poly_add_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let pb = md_rc(b, 19) in
  let pc = md_rc(b, 20) in
  let o = i * 8 in
  let aw = buf_u64(b, pa + o) in
  let bw = buf_u64(b, pb + o) in
  let r0 = md_q_add(aw & 4294967295, bw & 4294967295) in
  let r1 = md_q_add((aw >> 32) & 4294967295, (bw >> 32) & 4294967295) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_add(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  let _1 = md_wc(b, 19, pb) in
  let _2 = md_wc(b, 20, dst) in
  iterate(poly_add_step, 128, (_0 + _1 + _2) & 0, b);

effect(mmap)
fn poly_sub_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let pb = md_rc(b, 19) in
  let pc = md_rc(b, 20) in
  let o = i * 8 in
  let aw = buf_u64(b, pa + o) in
  let bw = buf_u64(b, pb + o) in
  let r0 = md_q_sub(aw & 4294967295, bw & 4294967295) in
  let r1 = md_q_sub((aw >> 32) & 4294967295, (bw >> 32) & 4294967295) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_sub(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  let _1 = md_wc(b, 19, pb) in
  let _2 = md_wc(b, 20, dst) in
  iterate(poly_sub_step, 128, (_0 + _1 + _2) & 0, b);

effect(mmap)
fn poly_ntt_mul_acc_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let pb = md_rc(b, 19) in
  let pc = md_rc(b, 20) in
  let o = i * 8 in
  let aw = buf_u64(b, pa + o) in
  let bw = buf_u64(b, pb + o) in
  let cw = buf_u64(b, pc + o) in
  let r0 = md_q_add(cw & 4294967295, sol_q((aw & 4294967295) * (bw & 4294967295))) in
  let r1 = md_q_add((cw >> 32) & 4294967295, sol_q(((aw >> 32) & 4294967295) * ((bw >> 32) & 4294967295))) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_ntt_mul_acc(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  let _1 = md_wc(b, 19, pb) in
  let _2 = md_wc(b, 20, dst) in
  iterate(poly_ntt_mul_acc_step, 128, (_0 + _1 + _2) & 0, b);

effect(mmap)
fn poly_ntt_mul_step(acc:int, i:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let pb = md_rc(b, 19) in
  let pc = md_rc(b, 20) in
  let o = i * 8 in
  let aw = buf_u64(b, pa + o) in
  let bw = buf_u64(b, pb + o) in
  let r0 = sol_q((aw & 4294967295) * (bw & 4294967295)) in
  let r1 = sol_q(((aw >> 32) & 4294967295) * ((bw >> 32) & 4294967295)) in
  let _p = buf_set_u64(b, pc + o, r0 | (r1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_ntt_mul(b:int, dst:int, pa:int, pb:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  let _1 = md_wc(b, 19, pb) in
  let _2 = md_wc(b, 20, dst) in
  iterate(poly_ntt_mul_step, 128, (_0 + _1 + _2) & 0, b);

// NTT forward (Cooley-Tukey, 8 stages, packed meta + 2x u64 butterflies)
effect(mmap)
fn ntt_bf2_step(acc:int, p_off:int, b:int) -> int =
  let pa = acc & 262143 in
  let start = (acc >> 18) & 255 in
  let width = (acc >> 26) & 255 in
  let z = (acc >> 34) & 8388607 in
  let o0 = pa + (start + p_off * 2) * 4 in
  let o1 = o0 + width * 4 in
  let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let u0 = uw & 4294967295 in
  let u1 = (uw >> 32) & 4294967295 in
  let t0 = sol_q(z * (vw & 4294967295)) in
  let t1 = sol_q(z * ((vw >> 32) & 4294967295)) in
  let _0 = buf_set_u64(b, o0, md_q_add(u0, t0) | (md_q_add(u1, t1) << 32)) & 0 in
  let _1 = buf_set_u64(b, o1, md_q_sub(u0, t0) | (md_q_sub(u1, t1) << 32)) & 0 in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn ntt_grp_step(acc:int, grp:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let stage = md_rc(b, 21) in
  let width = 128 >> stage in
  let z = md_g32(b, 2048 + ((1 << stage) + grp) * 4) in
  let meta = pa | ((2 * width * grp) << 18) | (width << 26) | (z << 34) in
  let _r = iterate(ntt_bf2_step, width >> 1, meta, b) in
  acc + (_r & 0);

effect(mmap)
fn ntt_stage_step(acc:int, stage:int, b:int) -> int =
  let _w = md_wc(b, 21, stage) in
  iterate(ntt_grp_step, 1 << stage, acc + (_w & 0), b);

effect(mmap)
fn ntt_bf1_step(acc:int, grp:int, b:int) -> int =
  let pa = acc in
  let z = md_g32(b, 2048 + (128 + grp) * 4) in
  let o = pa + grp * 8 in
  let w = buf_u64(b, o) in
  let u = w & 4294967295 in
  let t = sol_q(z * ((w >> 32) & 4294967295)) in
  let _0 = buf_set_u64(b, o, md_q_add(u, t) | (md_q_sub(u, t) << 32)) & 0 in
  acc + _0;

effect(mmap)
fn poly_ntt(b:int, dst:int, src:int) -> int =
  let _c = dst == src ? 0 : md_copy(b, dst, src, 1024) in
  let _0 = md_wc(b, 18, dst) in
  let _1 = iterate(ntt_stage_step, 7, (_c + _0) & 0, b) in
  iterate(ntt_bf1_step, 128, dst, b) & 0;

// NTT inverse (Gentleman-Sande, 8 stages, packed meta + 2x u64 butterflies + N_INV=8347681)
effect(mmap)
fn intt_bf1_step(acc:int, grp:int, b:int) -> int =
  let pa = acc in
  let z = md_g32(b, 2048 + (255 - grp) * 4) in
  let o = pa + grp * 8 in
  let w = buf_u64(b, o) in
  let u = w & 4294967295 in
  let v = (w >> 32) & 4294967295 in
  let _0 = buf_set_u64(b, o, md_q_add(u, v) | (sol_q(z * md_q_sub(v, u)) << 32)) & 0 in
  acc + _0;

effect(mmap)
fn intt_bf2_step(acc:int, p_off:int, b:int) -> int =
  let pa = acc & 262143 in
  let start = (acc >> 18) & 255 in
  let width = (acc >> 26) & 255 in
  let z = (acc >> 34) & 8388607 in
  let o0 = pa + (start + p_off * 2) * 4 in
  let o1 = o0 + width * 4 in
  let uw = buf_u64(b, o0) in
  let vw = buf_u64(b, o1) in
  let u0 = uw & 4294967295 in
  let u1 = (uw >> 32) & 4294967295 in
  let v0 = vw & 4294967295 in
  let v1 = (vw >> 32) & 4294967295 in
  let d0 = sol_q(z * md_q_sub(v0, u0)) in
  let d1 = sol_q(z * md_q_sub(v1, u1)) in
  let _0 = buf_set_u64(b, o0, md_q_add(u0, v0) | (md_q_add(u1, v1) << 32)) & 0 in
  let _1 = buf_set_u64(b, o1, d0 | (d1 << 32)) & 0 in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn intt_grp_step(acc:int, grp:int, b:int) -> int =
  let pa = md_rc(b, 18) in
  let stage = md_rc(b, 21) in
  let width = 1 << stage in
  let zi = (256 >> stage) - 1 - grp in
  let z = md_g32(b, 2048 + zi * 4) in
  let meta = pa | ((2 * width * grp) << 18) | (width << 26) | (z << 34) in
  let _r = iterate(intt_bf2_step, width >> 1, meta, b) in
  acc + (_r & 0);

effect(mmap)
fn intt_stage_step(acc:int, s:int, b:int) -> int =
  let _w = md_wc(b, 21, s + 1) in
  iterate(intt_grp_step, 64 >> s, acc + (_w & 0), b);

effect(mmap)
fn intt_scale_step(acc:int, i:int, b:int) -> int =
  let o = acc + i * 8 in
  let w = buf_u64(b, o) in
  let c0 = sol_q((w & 4294967295) * 8347681) in
  let c1 = sol_q(((w >> 32) & 4294967295) * 8347681) in
  let _p = buf_set_u64(b, o, c0 | (c1 << 32)) & 0 in
  acc + _p;

effect(mmap)
fn poly_intt(b:int, dst:int, src:int) -> int =
  let _c = dst == src ? 0 : md_copy(b, dst, src, 1024) in
  let _0 = md_wc(b, 18, dst) in
  let _1 = iterate(intt_bf1_step, 128, dst, b) in
  let _2 = iterate(intt_stage_step, 7, (_c + _0 + _1) & 0, b) in
  iterate(intt_scale_step, 128, dst, b) & 0;

// ---- Rounding / Decomposition / Hints (gamma2 = 261888 for ML-DSA-65/87) ----
fn md_p2r_r0(r:int) -> int =
  let t = r & 8191 in
  t > 4096 ? t - 8192 : t;

fn md_p2r_r1(r:int) -> int = (r - md_p2r_r0(r)) >> 13;

fn md_decomp_r0(r:int) -> int =
  let a = 523776 in
  let r0 = r % a in
  let s0 = r0 > 261888 ? r0 - a : r0 in
  (r - s0) == 8380416 ? (s0 - 1) : s0;

fn md_decomp_r1(r:int) -> int =
  let a = 523776 in
  let r0 = r % a in
  let s0 = r0 > 261888 ? r0 - a : r0 in
  (r - s0) == 8380416 ? 0 : (r - s0) / a;

fn md_make_hint(z:int, r:int) -> int =
  md_decomp_r1(r) != md_decomp_r1(md_q_add(r, z)) ? 1 : 0;

fn md_use_hint(h:int, r:int) -> int =
  let r1 = md_decomp_r1(r) in
  let r0 = md_decomp_r0(r) in
  h == 0 ? r1 :
  r0 > 0 ? (r1 == 15 ? 0 : r1 + 1) :
  (r1 == 0 ? 15 : r1 - 1);

// ---- Bit packing / unpacking (LSB-first, arbitrary bit width) ----
// ctrl: 35=pack_bits, 36=pack_bound, 37=pack_src, 38=pack_dst
effect(mmap)
fn md_put_bits_step(acc:int, bi:int, b:int) -> int =
  let val = md_rc(b, 41) in
  let dst = md_rc(b, 38) in
  let bpos = md_rc(b, 40) + bi in
  let boff = dst + (bpos >> 3) in
  let bsh = bpos & 7 in
  let bit = (val >> bi) & 1 in
  let _s = bit != 0 ? md_sb(b, boff, md_u8(b, boff) | (1 << bsh)) : 0 in
  acc + (_s & 0);

effect(mmap)
fn md_pack_coeff_step(acc:int, i:int, b:int) -> int =
  let bits = md_rc(b, 35) in
  let src = md_rc(b, 37) in
  let mode = md_rc(b, 36) in
  let c = md_g32(b, src + i * 4) in
  let v = mode == 0 ? c :
          mode == 1 ? (md_rc(b, 3) - md_center(c)) :
          mode == 2 ? (4096 - md_center(c)) :
          (524288 - md_center(c)) in
  let _0 = md_wc(b, 40, i * bits) in
  let _1 = md_wc(b, 41, v) in
  iterate(md_put_bits_step, bits, acc + ((_0 + _1) & 0), b);

// mode: 0=raw unsigned, 1=eta-center, 2=4096-center, 3=524288-center
effect(mmap)
fn md_bitpack(b:int, dst:int, src:int, bits:int, mode:int) -> int =
  let nbytes = bits * 32 in
  let z = iterate(md_zero_step, nbytes, 0, b + dst) in
  let _0 = md_wc(b, 35, bits) in
  let _1 = md_wc(b, 36, mode) in
  let _2 = md_wc(b, 37, src) in
  let _3 = md_wc(b, 38, dst) in
  iterate(md_pack_coeff_step, 256, z + ((_0 + _1 + _2 + _3) & 0), b);

effect(mmap)
fn md_get_bits_step(acc:int, bi:int, b:int) -> int =
  let src = md_rc(b, 37) in
  let bpos = md_rc(b, 40) + bi in
  let bit = (md_u8(b, src + (bpos >> 3)) >> (bpos & 7)) & 1 in
  acc | (bit << bi);

effect(mmap)
fn md_unpack_coeff_step(acc:int, i:int, b:int) -> int =
  let bits = md_rc(b, 35) in
  let mode = md_rc(b, 36) in
  let dst = md_rc(b, 38) in
  let _0 = md_wc(b, 40, i * bits) in
  let raw = iterate(md_get_bits_step, bits, _0 & 0, b) in
  let v = mode == 0 ? raw :
          mode == 1 ? md_q_mod(md_rc(b, 3) - raw) :
          mode == 2 ? md_q_mod(4096 - raw) :
          md_q_mod(524288 - raw) in
  let _p = md_p32(b, dst + i * 4, v) in
  acc + (_p & 0);

effect(mmap)
fn md_bitunpack(b:int, dst:int, src:int, bits:int, mode:int) -> int =
  let _0 = md_wc(b, 35, bits) in
  let _1 = md_wc(b, 36, mode) in
  let _2 = md_wc(b, 37, src) in
  let _3 = md_wc(b, 38, dst) in
  iterate(md_unpack_coeff_step, 256, (_0 + _1 + _2 + _3) & 0, b);

// ---- Samplers ----
// ctrl: 25=rej_count, 26=rej_idx, 27=rej_done
effect(mmap)
fn rej_ntt_step(acc:int, _step:int, b:int) -> int =
  let cnt = md_rc(b, 25) in
  cnt >= 256 ? acc :
  (let idx = md_rc(b, 26) in
   let val = md_u8(b, 172032 + idx) | (md_u8(b, 172032 + idx + 1) << 8) | ((md_u8(b, 172032 + idx + 2) & 127) << 16) in
   let _ni = md_wc(b, 26, idx + 3) in
   val < 8380417 ?
     (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, val) in
      let _nc = md_wc(b, 25, cnt + 1) in
      acc + ((_ni + _p + _nc) & 0)) :
     (acc + (_ni & 0)));

effect(mmap)
fn rej_ntt_poly(b:int, dst:int, rho_off:int, j:int, row:int) -> int =
  let _0 = sp_init(b, 168, 31) in
  let _1 = sp_absorb(b, rho_off, 32) in
  let _2 = sp_absorb_byte(b, j) in
  let _3 = sp_absorb_byte(b, row) in
  let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 172032, 1024) in
  let _6 = md_wc(b, 20, dst) in
  let _7 = md_wc(b, 25, 0) in
  let _8 = md_wc(b, 26, 0) in
  iterate(rej_ntt_step, 340, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0, b);

effect(mmap)
fn rej_try_nib(b:int, nib:int) -> int =
  let cnt = md_rc(b, 25) in
  let eta = md_rc(b, 3) in
  cnt >= 256 ? 0 :
  eta == 4 ?
    (nib < 9 ?
      (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, md_q_mod(4 - nib)) in
       let _c = md_wc(b, 25, cnt + 1) in (_p + _c) & 0) : 0) :
    (nib < 15 ?
      (let _p = md_p32(b, md_rc(b, 20) + cnt * 4, md_q_mod(2 - (nib % 5))) in
       let _c = md_wc(b, 25, cnt + 1) in (_p + _c) & 0) : 0);

effect(mmap)
fn rej_bounded_step(acc:int, _step:int, b:int) -> int =
  let cnt = md_rc(b, 25) in
  cnt >= 256 ? acc :
  (let idx = md_rc(b, 26) in
   let z = md_u8(b, 172032 + idx) in
   let _ni = md_wc(b, 26, idx + 1) in
   let _a = rej_try_nib(b, z & 15) in
   let _c = rej_try_nib(b, z >> 4) in
   acc + ((_ni + _a + _c) & 0));

effect(mmap)
fn rej_bounded_poly(b:int, dst:int, seed_off:int, nonce:int) -> int =
  let _0 = sp_init(b, 136, 31) in
  let _1 = sp_absorb(b, seed_off, 64) in
  let _2 = sp_absorb_byte(b, nonce & 255) in
  let _3 = sp_absorb_byte(b, (nonce >> 8) & 255) in
  let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 172032, 1024) in
  let _6 = md_wc(b, 20, dst) in
  let _7 = md_wc(b, 25, 0) in
  let _8 = md_wc(b, 26, 0) in
  iterate(rej_bounded_step, 1024, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0, b);

// SampleInBall(c_tilde) -> poly_c at 22528
// ctrl: 44=sign_lo, 45=sign_hi, 46=ball_i, 47=ball_done
effect(mmap)
fn ball_inner_step(acc:int, _s:int, b:int) -> int =
  md_rc(b, 47) != 0 ? acc :
  (let idx = md_rc(b, 26) in
   let j = md_u8(b, 172032 + idx) in
   let _ni = md_wc(b, 26, idx + 1) in
   let i = md_rc(b, 46) in
   j <= i ?
     (let _j = md_wc(b, 29, j) in let _d = md_wc(b, 47, 1) in acc + ((_ni + _j + _d) & 0)) :
     (acc + (_ni & 0)));

effect(mmap)
fn ball_outer_step(acc:int, step:int, b:int) -> int =
  let tau = md_rc(b, 4) in
  let i = 256 - tau + step in
  let _0 = md_wc(b, 46, i) in
  let _1 = md_wc(b, 47, 0) in
  let _2 = iterate(ball_inner_step, 64, (_0 + _1) & 0, b) in
  let j = md_rc(b, 29) in
  let _3 = md_p32(b, 22528 + i * 4, md_g32(b, 22528 + j * 4)) in
  let sbit = md_rc(b, 44) & 1 in
  let _4 = md_p32(b, 22528 + j * 4, sbit == 0 ? 1 : 8380416) in
  let nlo = md_shr32(md_rc(b, 44), 1) | ((md_rc(b, 45) & 1) << 31) in
  let nhi = md_shr32(md_rc(b, 45), 1) in
  let _5 = md_wc(b, 44, nlo) in
  let _6 = md_wc(b, 45, nhi) in
  acc + ((_2 + _3 + _4 + _5 + _6) & 0);

effect(mmap)
fn sample_in_ball(b:int, c_tilde_off:int) -> int =
  let tau = md_rc(b, 4) in
  let c_len = md_rc(b, 7) in
  let _0 = poly_zero(b, 22528) in
  let _1 = sp_init(b, 136, 31) in
  let _2 = sp_absorb(b, c_tilde_off, c_len) in
  let _3 = sp_finalize(b) in
  let _4 = sp_squeeze(b, 172032, 512) in
  let _5 = md_wc(b, 44, md_g32(b, 172032)) in
  let _6 = md_wc(b, 45, md_g32(b, 172036)) in
  let _7 = md_wc(b, 26, 8) in
  iterate(ball_outer_step, tau, (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0, b);

// ---- Parameter setup ----
effect(mmap)
fn md_set_params(b:int, pset:int) -> int =
  let is87 = pset == 87 ? 1 : 0 in
  let k = is87 != 0 ? 8 : 6 in
  let l = is87 != 0 ? 7 : 5 in
  let eta = is87 != 0 ? 2 : 4 in
  let tau = is87 != 0 ? 60 : 49 in
  let eb = is87 != 0 ? 3 : 4 in
  let omega = is87 != 0 ? 75 : 55 in
  let clen = is87 != 0 ? 64 : 48 in
  let _0 = md_wc(b, 0, pset) in
  let _1 = md_wc(b, 1, k) in
  let _2 = md_wc(b, 2, l) in
  let _3 = md_wc(b, 3, eta) in
  let _4 = md_wc(b, 4, tau) in
  let _5 = md_wc(b, 5, eta * tau) in
  let _6 = md_wc(b, 6, omega) in
  let _7 = md_wc(b, 7, clen) in
  let _8 = md_wc(b, 8, eb) in
  let _9 = md_wc(b, 9, 32 + 320 * k) in
  let _10 = md_wc(b, 10, 128 + 32 * eb * (l + k) + 416 * k) in
  let _11 = md_wc(b, 11, clen + 640 * l + omega + k) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0;

// ---- ExpandA (k x l matrix at 114688) ----
effect(mmap)
fn exp_a_col_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let l = md_rc(b, 2) in
  let dst = 114688 + (row * l + j) * 1024 in
  let _r = rej_ntt_poly(b, dst, 3168, j, row) in
  acc + (_r & 0);

effect(mmap)
fn exp_a_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let _w = md_wc(b, 28, row) in
  iterate(exp_a_col_step, l, acc + (_w & 0), b);

effect(mmap)
fn expand_a(b:int) -> int = iterate(exp_a_row_step, md_rc(b, 1), 0, b);

// ---- KeyGen_internal (xi at 3072 -> pk at 6144, sk at 9216) ----
effect(mmap)
fn kg_s1_step(acc:int, r:int, b:int) -> int =
  let dst = 24576 + r * 1024 in
  let _0 = rej_bounded_poly(b, dst, 3200, r) in
  let _1 = md_bitpack(b, 9216 + 128 + r * 32 * md_rc(b, 8), dst, md_rc(b, 8), 1) in
  let _2 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn kg_s2_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let dst = 32768 + r * 1024 in
  let _0 = rej_bounded_poly(b, dst, 3200, l + r) in
  let _1 = md_bitpack(b, 9216 + 128 + (l + r) * 32 * md_rc(b, 8), dst, md_rc(b, 8), 1) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn kg_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let l = md_rc(b, 2) in
  let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 24576 + j * 1024) in
  acc + (_m & 0);

effect(mmap)
fn kg_p2r_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let c = md_g32(b, 40960 + row * 1024 + j * 4) in
  let _1 = md_p32(b, 57344 + row * 1024 + j * 4, md_p2r_r1(c)) in
  let _0 = md_p32(b, 49152 + row * 1024 + j * 4, md_q_mod(md_p2r_r0(c))) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn kg_t_row_step(acc:int, row:int, b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let eb = md_rc(b, 8) in
  let _0 = md_wc(b, 28, row) in
  let _1 = poly_zero(b, 20480) in
  let _2 = iterate(kg_dot_step, l, 0, b) in
  let _3 = poly_intt(b, 20480, 20480) in
  let _4 = poly_add(b, 40960 + row * 1024, 20480, 32768 + row * 1024) in
  let _5 = iterate(kg_p2r_step, 256, 0, b) in
  let _6 = md_bitpack(b, 6144 + 32 + row * 320, 57344 + row * 1024, 10, 0) in
  let _7 = md_bitpack(b, 9216 + 128 + (l + k) * 32 * eb + row * 416, 49152 + row * 1024, 13, 2) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn mldsa_keygen(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let _0 = sp_init(b, 136, 31) in
  let _1 = sp_absorb(b, 3072, 32) in
  let _2 = sp_absorb_byte(b, k) in
  let _3 = sp_absorb_byte(b, l) in
  let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 3168, 128) in
  let _6 = expand_a(b) in
  let _7 = iterate(kg_s1_step, l, 0, b) in
  let _8 = iterate(kg_s2_step, k, 0, b) in
  let _9 = iterate(kg_t_row_step, k, 0, b) in
  let _10 = md_copy(b, 6144, 3168, 32) in
  let _11 = md_copy(b, 9216, 3168, 32) in
  let _12 = md_copy(b, 9248, 3264, 32) in
  let _13 = sp_init(b, 136, 31) in
  let _14 = sp_absorb(b, 6144, md_rc(b, 9)) in
  let _15 = sp_finalize(b) in
  let _16 = sp_squeeze(b, 9280, 64) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0;

// ---- Sign_internal (sk at 9216, rnd at 3104, msg_p[5] at 3136 -> sig at 14336) ----
effect(mmap)
fn sg_unp_s1_step(acc:int, r:int, b:int) -> int =
  let eb = md_rc(b, 8) in
  let dst = 24576 + r * 1024 in
  let _0 = md_bitunpack(b, dst, 9216 + 128 + r * 32 * eb, eb, 1) in
  let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn sg_unp_s2_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let eb = md_rc(b, 8) in
  let dst = 32768 + r * 1024 in
  let _0 = md_bitunpack(b, dst, 9216 + 128 + (l + r) * 32 * eb, eb, 1) in
  let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn sg_unp_t0_step(acc:int, r:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let k = md_rc(b, 1) in
  let eb = md_rc(b, 8) in
  let dst = 49152 + r * 1024 in
  let _0 = md_bitunpack(b, dst, 9216 + 128 + (l + k) * 32 * eb + r * 416, 13, 2) in
  let _1 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn sg_mask_step(acc:int, r:int, b:int) -> int =
  let nonce = md_rc(b, 30) + r in
  let _0 = sp_init(b, 136, 31) in
  let _1 = sp_absorb(b, 3424, 64) in
  let _2 = sp_absorb_byte(b, nonce & 255) in
  let _3 = sp_absorb_byte(b, (nonce >> 8) & 255) in
  let _4 = sp_finalize(b) in
  let _5 = sp_squeeze(b, 172032, 640) in
  let _6 = md_bitunpack(b, 65536 + r * 1024, 172032, 20, 3) in
  let _7 = poly_ntt(b, 40960 + r * 1024, 65536 + r * 1024) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn sg_w_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let l = md_rc(b, 2) in
  let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 40960 + j * 1024) in
  acc + (_m & 0);

effect(mmap)
fn sg_w1_pack_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let _p = md_p32(b, 21504 + j * 4, md_decomp_r1(md_g32(b, 73728 + row * 1024 + j * 4))) in
  acc + (_p & 0);

effect(mmap)
fn sg_w_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let _0 = md_wc(b, 28, row) in
  let _1 = poly_zero(b, 20480) in
  let _2 = iterate(sg_w_dot_step, l, 0, b) in
  let _3 = poly_intt(b, 73728 + row * 1024, 20480) in
  let _4 = iterate(sg_w1_pack_step, 256, 0, b) in
  let _5 = md_bitpack(b, 4096 + row * 128, 21504, 4, 0) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

effect(mmap)
fn poly_norm_step(acc:int, j:int, b:int) -> int =
  let v = md_abs_c(md_g32(b, md_rc(b, 18) + j * 4)) in
  v > acc ? v : acc;

effect(mmap)
fn poly_inf_norm(b:int, pa:int) -> int =
  let _0 = md_wc(b, 18, pa) in
  iterate(poly_norm_step, 256, _0 & 0, b);

effect(mmap)
fn sg_z_step(acc:int, r:int, b:int) -> int =
  let _0 = poly_ntt_mul(b, 20480, 22528, 24576 + r * 1024) in
  let _1 = poly_intt(b, 20480, 20480) in
  let _2 = poly_add(b, 81920 + r * 1024, 65536 + r * 1024, 20480) in
  let n = poly_inf_norm(b, 81920 + r * 1024) in
  let mx = md_rc(b, 33) in
  let _3 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn sg_r0_norm_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let diff = md_q_sub(md_g32(b, 73728 + row * 1024 + j * 4), md_g32(b, 98304 + row * 1024 + j * 4)) in
  let v = md_iabs(md_decomp_r0(diff)) in
  v > acc ? v : acc;

effect(mmap)
fn sg_cs2_step(acc:int, r:int, b:int) -> int =
  let _0 = md_wc(b, 28, r) in
  let _1 = poly_ntt_mul(b, 20480, 22528, 32768 + r * 1024) in
  let _2 = poly_intt(b, 98304 + r * 1024, 20480) in
  let n = iterate(sg_r0_norm_step, 256, 0, b) in
  let mx = md_rc(b, 33) in
  let _3 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn sg_ct0_step(acc:int, r:int, b:int) -> int =
  let _0 = poly_ntt_mul(b, 20480, 22528, 49152 + r * 1024) in
  let _1 = poly_intt(b, 106496 + r * 1024, 20480) in
  let n = poly_inf_norm(b, 106496 + r * 1024) in
  let mx = md_rc(b, 33) in
  let _2 = n > mx ? md_wc(b, 33, n) : 0 in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn sg_hint_coeff_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let o = row * 1024 + j * 4 in
  let ct0 = md_g32(b, 106496 + o) in
  let neg_ct0 = ct0 == 0 ? 0 : 8380417 - ct0 in
  let rr = md_q_add(md_q_sub(md_g32(b, 73728 + o), md_g32(b, 98304 + o)), ct0) in
  let h = md_make_hint(neg_ct0, rr) in
  let _p = md_p32(b, 90112 + o, h) in
  acc + h + (_p & 0);

effect(mmap)
fn sg_hint_row_step(acc:int, r:int, b:int) -> int =
  let _w = md_wc(b, 28, r) in
  iterate(sg_hint_coeff_step, 256, acc + (_w & 0), b);

effect(mmap)
fn sg_enc_z_step(acc:int, r:int, b:int) -> int =
  let clen = md_rc(b, 7) in
  let _p = md_bitpack(b, 14336 + clen + r * 640, 81920 + r * 1024, 20, 3) in
  acc + (_p & 0);

effect(mmap)
fn sg_enc_h_coeff_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let h = md_g32(b, 90112 + row * 1024 + j * 4) in
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let idx = md_rc(b, 34) in
  h != 0 ?
    (let _s = md_sb(b, hbase + idx, j) in let _w = md_wc(b, 34, idx + 1) in acc + ((_s + _w) & 0)) :
    acc;

effect(mmap)
fn sg_enc_h_row_step(acc:int, r:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let _w = md_wc(b, 28, r) in
  let _a = iterate(sg_enc_h_coeff_step, 256, _w & 0, b) in
  let _s = md_sb(b, hbase + md_rc(b, 6) + r, md_rc(b, 34)) in
  acc + ((_a + _s) & 0);

effect(mmap)
fn sg_encode_sig(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let omega = md_rc(b, 6) in
  let clen = md_rc(b, 7) in
  let hbase = 14336 + clen + 640 * l in
  let _0 = md_copy(b, 14336, 3488, clen) in
  let _1 = iterate(sg_enc_z_step, l, 0, b) in
  let _2 = iterate(md_zero_step, omega + k, 0, b + hbase) in
  let _3 = md_wc(b, 34, 0) in
  let _4 = iterate(sg_enc_h_row_step, k, 0, b) in
  (_0 + _1 + _2 + _3 + _4) & 0;

effect(mmap)
fn sg_attempt_body(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let beta = md_rc(b, 5) in
  let omega = md_rc(b, 6) in
  let clen = md_rc(b, 7) in
  let _0 = iterate(sg_mask_step, l, 0, b) in
  let _1 = md_wc(b, 30, md_rc(b, 30) + l) in
  let _2 = iterate(sg_w_row_step, k, 0, b) in
  let _3 = sp_init(b, 136, 31) in
  let _4 = sp_absorb(b, 3360, 64) in
  let _5 = sp_absorb(b, 4096, k * 128) in
  let _6 = sp_finalize(b) in
  let _7 = sp_squeeze(b, 3488, clen) in
  let _8 = sample_in_ball(b, 3488) in
  let _9 = poly_ntt(b, 22528, 22528) in
  let _nz = md_wc(b, 33, 0) in
  let _10 = iterate(sg_z_step, l, 0, b) in
  md_rc(b, 33) >= 524288 - beta ? 0 :
  (let _nr = md_wc(b, 33, 0) in
   let _11 = iterate(sg_cs2_step, k, 0, b) in
   md_rc(b, 33) >= 261888 - beta ? 0 :
   (let _nc = md_wc(b, 33, 0) in
    let _12 = iterate(sg_ct0_step, k, 0, b) in
    md_rc(b, 33) >= 261888 ? 0 :
    (let hsum = iterate(sg_hint_row_step, k, 0, b) in
     hsum > omega ? 0 :
     (let _es = sg_encode_sig(b) in
      let _ok = md_wc(b, 31, 1) in
      (_es + _ok) & 0))));

effect(mmap)
fn sg_try_step(acc:int, _it:int, b:int) -> int =
  md_rc(b, 31) != 0 ? acc : (acc + (sg_attempt_body(b) & 0));

effect(mmap)
fn mldsa_sign(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let _0 = md_copy(b, 3168, 9216, 32) in
  let _1 = md_copy(b, 3264, 9248, 32) in
  let _2 = md_copy(b, 3296, 9280, 64) in
  let _3 = iterate(sg_unp_s1_step, l, 0, b) in
  let _4 = iterate(sg_unp_s2_step, k, 0, b) in
  let _5 = iterate(sg_unp_t0_step, k, 0, b) in
  let _6 = expand_a(b) in
  let _7 = sp_init(b, 136, 31) in
  let _8 = sp_absorb(b, 3296, 64) in
  let _9 = sp_absorb(b, 3136, 32) in
  let _10 = sp_finalize(b) in
  let _11 = sp_squeeze(b, 3360, 64) in
  let _12 = sp_init(b, 136, 31) in
  let _13 = sp_absorb(b, 3264, 32) in
  let _14 = sp_absorb(b, 3104, 32) in
  let _15 = sp_absorb(b, 3360, 64) in
  let _16 = sp_finalize(b) in
  let _17 = sp_squeeze(b, 3424, 64) in
  let _18 = md_wc(b, 30, 0) in
  let _19 = md_wc(b, 31, 0) in
  iterate(sg_try_step, 64, 0, b);

// ---- Verify_internal (pk at 6144, msg_p[5] at 3136, sig at 14336) ----
effect(mmap)
fn vf_unp_t1_step(acc:int, r:int, b:int) -> int =
  let _0 = md_bitunpack(b, 57344 + r * 1024, 6144 + 32 + r * 320, 10, 0) in
  acc + (_0 & 0);

effect(mmap)
fn vf_unp_z_step(acc:int, r:int, b:int) -> int =
  let clen = md_rc(b, 7) in
  let dst = 81920 + r * 1024 in
  let _0 = md_bitunpack(b, dst, 14336 + clen + r * 640, 20, 3) in
  let n = poly_inf_norm(b, dst) in
  let mx = md_rc(b, 33) in
  let _1 = n > mx ? md_wc(b, 33, n) : 0 in
  let _2 = poly_ntt(b, dst, dst) in
  acc + ((_0 + _1 + _2) & 0);

effect(mmap)
fn vf_h_set_step(acc:int, p:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let idx = md_rc(b, 34) + p in
  let prev = p > 0 ? md_u8(b, hbase + idx - 1) : -1 in
  let cur = md_u8(b, hbase + idx) in
  cur <= prev ? md_wc(b, 32, 0) :
  (let _p = md_p32(b, 90112 + md_rc(b, 28) * 1024 + cur * 4, 1) in acc + (_p & 0));

effect(mmap)
fn vf_dec_h_row_step(acc:int, r:int, b:int) -> int =
  let omega = md_rc(b, 6) in
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let _z = poly_zero(b, 90112 + r * 1024) in
  let idx = md_rc(b, 34) in
  let limit = md_u8(b, hbase + omega + r) in
  limit < idx || limit > omega ? md_wc(b, 32, 0) :
  (let _0 = md_wc(b, 28, r) in
   let _1 = iterate(vf_h_set_step, limit - idx, 0, b) in
   let _2 = md_wc(b, 34, limit) in
   acc + ((_z + _0 + _1 + _2) & 0));

effect(mmap)
fn vf_h_tail_step(acc:int, p:int, b:int) -> int =
  let hbase = 14336 + md_rc(b, 7) + 640 * md_rc(b, 2) in
  let idx = md_rc(b, 34) + p in
  md_u8(b, hbase + idx) != 0 ? md_wc(b, 32, 0) : acc;

effect(mmap)
fn vf_az_dot_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let l = md_rc(b, 2) in
  let _m = poly_ntt_mul_acc(b, 20480, 114688 + (row * l + j) * 1024, 81920 + j * 1024) in
  acc + (_m & 0);

effect(mmap)
fn vf_t1_shift_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let _p = md_p32(b, 21504 + j * 4, md_g32(b, 57344 + row * 1024 + j * 4) << 13) in
  acc + (_p & 0);

effect(mmap)
fn vf_use_hint_step(acc:int, j:int, b:int) -> int =
  let row = md_rc(b, 28) in
  let h = md_g32(b, 90112 + row * 1024 + j * 4) in
  let wp = md_g32(b, 20480 + j * 4) in
  let _p = md_p32(b, 21504 + j * 4, md_use_hint(h, wp)) in
  acc + (_p & 0);

effect(mmap)
fn vf_row_step(acc:int, row:int, b:int) -> int =
  let l = md_rc(b, 2) in
  let _0 = md_wc(b, 28, row) in
  let _1 = poly_zero(b, 20480) in
  let _2 = iterate(vf_az_dot_step, l, 0, b) in
  let _3 = iterate(vf_t1_shift_step, 256, 0, b) in
  let _4 = poly_ntt(b, 21504, 21504) in
  let _5 = poly_ntt_mul(b, 21504, 22528, 21504) in
  let _6 = poly_sub(b, 20480, 20480, 21504) in
  let _7 = poly_intt(b, 20480, 20480) in
  let _8 = iterate(vf_use_hint_step, 256, 0, b) in
  let _9 = md_bitpack(b, 4096 + row * 128, 21504, 4, 0) in
  acc + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

effect(mmap)
fn vf_cmp_c_step(acc:int, i:int, b:int) -> int =
  acc | (md_u8(b, 14336 + i) ^ md_u8(b, 3552 + i));

effect(mmap)
fn mldsa_verify(b:int) -> int =
  let k = md_rc(b, 1) in
  let l = md_rc(b, 2) in
  let beta = md_rc(b, 5) in
  let omega = md_rc(b, 6) in
  let clen = md_rc(b, 7) in
  let _0 = md_copy(b, 3168, 6144, 32) in
  let _1 = iterate(vf_unp_t1_step, k, 0, b) in
  let _nz = md_wc(b, 33, 0) in
  let _2 = iterate(vf_unp_z_step, l, 0, b) in
  md_rc(b, 33) >= 524288 - beta ? 0 :
  (let _h0 = md_wc(b, 32, 1) in
   let _h1 = md_wc(b, 34, 0) in
   let _3 = iterate(vf_dec_h_row_step, k, 0, b) in
   let _4 = iterate(vf_h_tail_step, omega - md_rc(b, 34), 0, b) in
   md_rc(b, 32) == 0 ? 0 :
   (let _5 = expand_a(b) in
    let _6 = sp_init(b, 136, 31) in
    let _7 = sp_absorb(b, 6144, md_rc(b, 9)) in
    let _8 = sp_finalize(b) in
    let _9 = sp_squeeze(b, 3296, 64) in
    let _10 = sp_init(b, 136, 31) in
    let _11 = sp_absorb(b, 3296, 64) in
    let _12 = sp_absorb(b, 3136, 32) in
    let _13 = sp_finalize(b) in
    let _14 = sp_squeeze(b, 3360, 64) in
    let _15 = sample_in_ball(b, 14336) in
    let _16 = poly_ntt(b, 22528, 22528) in
    let _17 = iterate(vf_row_step, k, 0, b) in
    let _18 = sp_init(b, 136, 31) in
    let _19 = sp_absorb(b, 3360, 64) in
    let _20 = sp_absorb(b, 4096, k * 128) in
    let _21 = sp_finalize(b) in
    let _22 = sp_squeeze(b, 3552, clen) in
    let diff = iterate(vf_cmp_c_step, clen, 0, b) in
    diff == 0 ? 1 : 0));

effect(mmap)
fn pb_md_wstr_sign(b:int, o:int) -> int =
  let _0 = pb_put_u64(b, o, 7161128222923909491) in // "sign-pac"
  let _1 = pb_put_u64(b, o + 8, 27429947893951851) in // "k-mldsa\0"
  (_0 + _1) & 0;

effect(mmap)
fn pb_md_wstr_verify(b:int, o:int) -> int =
  let _0 = pb_put_u64(b, o, 8083250386962638198) in // "verify-p"
  let _1 = pb_put_u64(b, o + 8, 8314890028202025825) in // "ack-mlds"
  let _2a = pb_sb(b, o + 16, 97) in let _2 = pb_sb(b, o + 17, 0) in // "a\0"
  (_0 + _1 + _2) & 0;

effect(mmap)
fn pb_md_wstr_pqc_file(b:int, o:int) -> int =
  let _0 = pb_put_u64(b, o, 8083793584412193839) in // "/txlog/p"
  let _1 = pb_put_u64(b, o + 8, 8314890028218803041) in // "ack.mlds"
  let _2a = pb_sb(b, o + 16, 97) in let _2 = pb_sb(b, o + 17, 0) in // "a\0"
  (_0 + _1 + _2) & 0;

effect(mmap)
fn pb_md_copy_dig_step(acc:int, i:int, b:int, mb:int) -> int =
  let _0 = md_sb(mb, 3136 + i, pb_ub(b, 23300900 + i)) in
  acc + (_0 & 0);

effect(mmap)
fn pb_md_copy_d(b:int, mb:int) -> int =
  iterate(pb_md_copy_dig_step, 32, 0, b, mb);

effect(mmap)
fn pb_md_zero_rnd_step(acc:int, i:int, mb:int) -> int =
  let _0 = md_sb(mb, 3104 + i, 0) in
  acc + (_0 & 0);

effect(mmap)
fn pb_md_copy_key_step(acc:int, i:int, b:int, mb:int) -> int =
  let _0 = md_sb(mb, 3072 + i, pb_ub(b, 23301000 + i)) in
  acc + (_0 & 0);

effect(mmap)
fn pb_md_copy_rnd_step(acc:int, i:int, b:int, mb:int) -> int =
  let _0 = md_sb(mb, 3104 + i, pb_ub(b, 23301032 + i)) in
  acc + (_0 & 0);

effect(mmap)
fn pb_md_pk_cmp_step(acc:int, i:int, b:int, mb:int) -> int =
  acc | (md_u8(mb, 6144 + i) ^ pb_ub(b, 23350016 + i));

effect(mmap)
fn pb_md_pk_to_out_step(acc:int, i:int, b:int, mb:int) -> int =
  let _0 = pb_sb(b, 23350016 + i, md_u8(mb, 6144 + i)) in
  acc + (_0 & 0);

effect(mmap)
fn pb_md_sig_to_out_step(acc:int, i:int, b:int, mb:int) -> int =
  let _0 = pb_sb(b, 23351968 + i, md_u8(mb, 14336 + i)) in
  acc + (_0 & 0);

effect(mmap)
fn pb_md_pk_from_in_step(acc:int, i:int, b:int, mb:int) -> int =
  let _0 = md_sb(mb, 6144 + i, pb_ub(b, 23350016 + i)) in
  acc + (_0 & 0);

effect(mmap)
fn pb_md_sig_from_in_step(acc:int, i:int, b:int, mb:int) -> int =
  let _0 = md_sb(mb, 14336 + i, pb_ub(b, 23351968 + i)) in
  acc + (_0 & 0);

effect(mmap)
fn pb_md_copy_dig32_step(acc:int, i:int, b:int) -> int =
  let _s = pb_sb(b, 23300900 + i, pb_ub(b, 23300000 + i)) in
  acc + (_s & 0);

// Domain-separated SHAKE256(b"GSPQM65\0" + pack_bytes + pack_len_le64) -> b+23300900 (32 B)
effect(mmap, read)
fn pb_md_compute_digest(b:int, fd:int) -> int =
  let kb = b + 23300000 in
  let _z = iterate(pb_pk_zero_step, 200, 0, kb) in
  let _rc = pb_pk_init_rc(kb + (_z & 0)) in
  let _p0 = pb_put_u64(b, 23301200, 0) in
  let _p1 = pb_put_u64(b, 23301208, 0) in
  let _p2 = pb_put_u64(b, 23301216, fd) in
  let b0 = b + ((_rc + _p0 + _p1 + _p2) & 0) in
  let _h = pb_pqc_abs_u64_le(b0, 14977879470265159) in
  let _s = iterate(pb_pqc_stream_step, 65536, 0, b0 + (_h & 0)) in
  let plen = pb_u64(b0, 23301208) in
  let _l = pb_pqc_abs_u64_le(b0 + (_s & 0), plen) in
  let pos = pb_u64(b0, 23301200) in
  let _x0 = pb_sb(kb, pos, pb_ub(kb, pos) ^ 31) in
  let _x1 = pb_sb(kb, 135, pb_ub(kb, 135) ^ 128) in
  let _f = pb_keccak_f1600(kb + ((_l + _x0 + _x1) & 0)) in
  let _cp = iterate(pb_md_copy_dig32_step, 32, 0, b0 + (_f & 0)) in
  plen + (_cp & 0);

effect(mmap, write)
fn pb_md_emit_json(b:int, is_ver:int, plen:int, ok:int) -> int =
  let _r = pb_put_u64(b, 48, 0) in
  let _0 = pb_out_c(b, 123) in
  let _1 = pb_out_c(b, 34) in
  let _2 = pb_out_c(b, 111) in
  let _3 = pb_out_c(b, 112) in
  let _4 = pb_out_c(b, 34) in
  let _5 = pb_out_c(b, 58) in
  let _6 = pb_out_c(b, 34) in
  let _op = is_ver != 0 ?
    (let _w = pb_md_wstr_verify(b, 23340500) in pb_out_str(b + (_w & 0), 23340500)) :
    (let _w = pb_md_wstr_sign(b, 23340500) in pb_out_str(b + (_w & 0), 23340500)) in
  let _7 = pb_put_u64(b, 23340540, 31903771771301922) in // "\",\"alg\":"
  let _8 = pb_put_u64(b, 23340548, 8297387369471090003) in
  let _a0 = pb_out_c(b + ((_r + _op) & 0), 34) in
  let _a1 = pb_out_c(b, 44) in
  let _a2 = pb_out_c(b, 34) in
  let _a3 = pb_out_c(b, 97) in
  let _a4 = pb_out_c(b, 108) in
  let _a5 = pb_out_c(b, 103) in
  let _a6 = pb_out_c(b, 34) in
  let _a7 = pb_out_c(b, 58) in
  let _a8 = pb_out_c(b, 34) in
  let _a9 = pb_out_c(b, 77) in
  let _aa = pb_out_c(b, 76) in
  let _ab = pb_out_c(b, 45) in
  let _ac = pb_out_c(b, 68) in
  let _ad = pb_out_c(b, 83) in
  let _ae = pb_out_c(b, 65) in
  let _af = pb_out_c(b, 45) in
  let _ag = pb_out_c(b, 54) in
  let _ah = pb_out_c(b, 53) in
  let _ai = pb_out_c(b, 34) in
  let _b0 = pb_out_c(b, 44) in
  let _b1 = pb_out_c(b, 34) in
  let _b2 = pb_out_c(b, 112) in
  let _b3 = pb_out_c(b, 97) in
  let _b4 = pb_out_c(b, 99) in
  let _b5 = pb_out_c(b, 107) in
  let _b6 = pb_out_c(b, 95) in
  let _b7 = pb_out_c(b, 98) in
  let _b8 = pb_out_c(b, 121) in
  let _b9 = pb_out_c(b, 116) in
  let _ba = pb_out_c(b, 101) in
  let _bb = pb_out_c(b, 115) in
  let _bc = pb_out_c(b, 34) in
  let _bd = pb_out_c(b, 58) in
  let _be = pb_out_u64(b, plen) in
  let _c0 = pb_out_c(b, 44) in
  let _c1 = pb_out_c(b, 34) in
  let _c2 = pb_out_c(b, is_ver != 0 ? 115 : 111) in
  let _c3 = pb_out_c(b, is_ver != 0 ? 105 : 107) in
  let _c4 = is_ver != 0 ?
    (let _q0 = pb_out_c(b, 103) in
     let _q1 = pb_out_c(b, 95) in
     let _q2 = pb_out_c(b, 111) in
     pb_out_c(b + ((_q0 + _q1 + _q2) & 0), 107)) : 0 in
  let _c5 = pb_out_c(b, 34) in
  let _c6 = pb_out_c(b, 58) in
  let _c7 = pb_out_u64(b, ok) in
  let _c8 = pb_out_c(b, 125) in
  let _c9 = pb_out_c(b, 10) in
  let _fl = pb_out_flush(b + ((_c4 + _c9) & 0)) in
  _fl & 0;

effect(mmap, openat, read, write, close)
fn pb_cmd_sign_pack_mldsa(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? 2 : (
    let _sl = pb_copy_argv(b, 2, 23302000, 3900) in
    let _kl = pb_copy_argv(b, 3, 23310000, 3900) in
    let _zk = iterate(pb_pk_zero_step, 64, 0, b + 23301000) in
    let klen = pb_read_file(b + (_zk & 0), 23310000, 23301000, 64) in
    klen < 32 ? 1 : (
      let _sp = pb_wstr_dag_pack(b, 23340200) in
      let _ap = pb_app_cstr(b + (_sp & 0), 23302000, _sl, 23340200) in
      let fd = sys_openat(-100, b + 23302000, 0, 0) in
      fd < 0 ? 1 : (
        let plen = pb_md_compute_digest(b + (_ap & 0), fd) in
        let _cl = sys_close(fd) in
        let mb = sys_mmap_rw(262144) in
        let _rc = md_init_rc(mb) in
        let _zt = md_init_zetas(mb) in
        let _ps = md_set_params(mb, 65) in
        let _ck = iterate(pb_md_copy_key_step, 32, 0, b, mb) in
        let _cr = klen >= 64 ? iterate(pb_md_copy_rnd_step, 32, 0, b, mb) : iterate(pb_md_zero_rnd_step, 32, 0, mb) in
        let _cd = pb_md_copy_d(b + (_cl & 0), mb + ((_rc + _zt + _ps + _ck + _cr) & 0)) in
        let _kg = mldsa_keygen(mb + (_cd & 0)) in
        let _sg = mldsa_sign(mb + (_kg & 0)) in
        let _hm = pb_put_u64(b, 23350000, 14977879470265159) in
        let _hl = pb_put_u64(b, 23350008, plen) in
        let _opk = iterate(pb_md_pk_to_out_step, 1952, 0, b + ((_hm + _hl) & 0), mb + (_sg & 0)) in
        let _osg = iterate(pb_md_sig_to_out_step, 3309, 0, b + (_opk & 0), mb) in
        let _sp2 = pb_md_wstr_pqc_file(b + (_osg & 0), 23340400) in
        let _ap2 = pb_app_cstr(b + (_sp2 & 0), 23302000, _sl, 23340400) in
        let ofd = sys_openat(-100, b + 23302000 + (_ap2 & 0), 577, 420) in
        ofd < 0 ? 1 : (
          let wr = sys_write(ofd, b + 23350000, 5277) in
          let _oc = sys_close(ofd) in
          wr != 5277 ? 1 : (
            let _em = pb_md_emit_json(b + (_oc & 0), 0, plen, 1) in
            0 + (_em & 0))))));

effect(mmap, openat, read, write, close)
fn pb_cmd_verify_pack_mldsa(b:int) -> int =
  let argc = cli_argc() in
  argc < 4 ? 2 : (
    let _sl = pb_copy_argv(b, 2, 23302000, 3900) in
    let _kl = pb_copy_argv(b, 3, 23310000, 3900) in
    let _zk = iterate(pb_pk_zero_step, 64, 0, b + 23301000) in
    let klen = pb_read_file(b + (_zk & 0), 23310000, 23301000, 64) in
    klen < 32 ? 1 : (
      let _sp2 = pb_md_wstr_pqc_file(b, 23340400) in
      let _ap2 = pb_app_cstr(b + (_sp2 & 0), 23302000, _sl, 23340400) in
      let _z2 = pb_sb(b, 23302000 + _ap2, 0) in
      let qlen = pb_read_file(b + (_z2 & 0), 23302000, 23350000, 5300) in
      qlen != 5277 ? 1 : (
        let magic = pb_u64(b, 23350000) in
        magic != 14977879470265159 ? 1 : (
          let exp_len = pb_u64(b, 23350008) in
          let _sp = pb_wstr_dag_pack(b, 23340200) in
          let _ap = pb_app_cstr(b + (_sp & 0), 23302000, _sl, 23340200) in
          let _z0 = pb_sb(b, 23302000 + _ap, 0) in
          let fd = sys_openat(-100, b + 23302000 + (_z0 & 0), 0, 0) in
          fd < 0 ? 1 : (
            let plen = pb_md_compute_digest(b, fd) in
            let _cl = sys_close(fd) in
            let mb = sys_mmap_rw(262144) in
            let _rc = md_init_rc(mb) in
            let _zt = md_init_zetas(mb) in
            let _ps = md_set_params(mb, 65) in
            let _ck = iterate(pb_md_copy_key_step, 32, 0, b, mb) in
            let _kg = mldsa_keygen(mb + ((_rc + _zt + _ps + _ck + _cl) & 0)) in
            let pk_diff = iterate(pb_md_pk_cmp_step, 1952, 0, b, mb + (_kg & 0)) in
            let _lpk = iterate(pb_md_pk_from_in_step, 1952, 0, b, mb) in
            let _lsg = iterate(pb_md_sig_from_in_step, 3309, 0, b, mb) in
            let _cd = pb_md_copy_d(b, mb + ((_lpk + _lsg) & 0)) in
            let v_ok = (plen == exp_len && pk_diff == 0) ? mldsa_verify(mb + (_cd & 0)) : 0 in
            let ok = v_ok == 1 ? 1 : 0 in
            let _em = pb_md_emit_json(b, 1, plen, ok) in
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
    let _s7 = pb_md_wstr_sign(b0, 23340600) in
    let _s8 = pb_md_wstr_verify(b0, 23340700) in
    let b1 = b0 + ((_s5 + _s6 + _s7 + _s8) & 0) in
    pb_streq(b1, 24576, 23340000) != 0 ? pb_cmd_sign_pack(b1) : (
    pb_streq(b1, 24576, 23340100) != 0 ? pb_cmd_verify_pack_pqc(b1) : (
    pb_streq(b1, 24576, 23340600) != 0 ? pb_cmd_sign_pack_mldsa(b1) : (
    pb_streq(b1, 24576, 23340700) != 0 ? pb_cmd_verify_pack_mldsa(b1) : 2)))))))));
