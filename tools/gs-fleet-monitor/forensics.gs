// Pure-GS zero-libc replacement for /opt/server-guard/linux/forensics.py
// Location: tools/gs-fleet-monitor/forensics.gs (outside std/ moratorium).
// Exact CLI & JSON contract:
//   forensics.elf --selftest
//   forensics.elf status --node <node> [--root <path>]
//   forensics.elf snapshot --node <node> [--root <path>]
//   forensics.elf initialize --node <node> [--root <path>]
//   forensics.elf boot-report --node <node> [--root <path>]
//   forensics.elf shutdown-marker --node <node> [--root <path>]
// Single fixed 128 KiB mmap arena, zero heap, zero libc, atomic 0600 fsync+rename.

effect(mmap) fn fr_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn fr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn fr_rd16(b:int, o:int) -> int =
  fr_gb(b, o) | (fr_gb(b, o + 1) << 8);

effect(mmap)
fn fr_wr64(b:int, o:int, v:int) -> int =
  let z0 = fr_sb(b, o, v & 255) in
  let z1 = fr_sb(b, o + 1, (v >> 8) & 255) in
  let z2 = fr_sb(b, o + 2, (v >> 16) & 255) in
  let z3 = fr_sb(b, o + 3, (v >> 24) & 255) in
  let z4 = fr_sb(b, o + 4, (v >> 32) & 255) in
  let z5 = fr_sb(b, o + 5, (v >> 40) & 255) in
  let z6 = fr_sb(b, o + 6, (v >> 48) & 255) in
  let z7 = fr_sb(b, o + 7, (v >> 56) & 255) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

effect(mmap)
fn fr_rd64(b:int, o:int) -> int =
  fr_gb(b, o) | (fr_gb(b, o + 1) << 8) | (fr_gb(b, o + 2) << 16) | (fr_gb(b, o + 3) << 24)
  | (fr_gb(b, o + 4) << 32) | (fr_gb(b, o + 5) << 40) | (fr_gb(b, o + 6) << 48) | (fr_gb(b, o + 7) << 56);

effect(mmap)
fn fr_copy_argv_step(b:int, i:int) -> int =
  let aidx = fr_rd64(b, 3584) in
  let dst = fr_rd64(b, 3592) in
  let cur = fr_rd64(b, 3600) in
  let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let c = cli_argv_byte(aidx, cur) & 255 in
    c == 0 ? (let z1 = fr_sb(b, dst + cur, 0) in let z2 = fr_wr64(b, 3608, 1) in b + ((z1 + z2) & 0)) :
             (let z1 = fr_sb(b, dst + cur, c) in let z2 = fr_wr64(b, 3600, cur + 1) in b + ((z1 + z2) & 0)));

effect(mmap)
fn fr_copy_argv(b:int, aidx:int, dst:int, max_len:int) -> int =
  let z0 = fr_wr64(b, 3584, aidx) in
  let z1 = fr_wr64(b, 3592, dst) in
  let z2 = fr_wr64(b, 3600, 0) in
  let z3 = fr_wr64(b, 3608, 0) in
  let b1 = iterate(fr_copy_argv_step, max_len, b + ((z0 + z1 + z2 + z3) & 0)) in
  let len = fr_rd64(b1, 3600) in
  let z4 = fr_sb(b1, dst + len, 0) in
  len + (z4 & 0);

effect(mmap)
fn fr_cstr_len_step(b:int, i:int) -> int =
  let src = fr_rd64(b, 3616) in
  let cur = fr_rd64(b, 3600) in
  let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    fr_gb(b, src + cur) == 0 ?
      (let z1 = fr_wr64(b, 3608, 1) in b + (z1 & 0)) :
      (let z1 = fr_wr64(b, 3600, cur + 1) in b + (z1 & 0)));

effect(mmap)
fn fr_cstr_len(b:int, src:int, max_len:int) -> int =
  let z0 = fr_wr64(b, 3616, src) in
  let z1 = fr_wr64(b, 3600, 0) in
  let z2 = fr_wr64(b, 3608, 0) in
  let b1 = iterate(fr_cstr_len_step, max_len, b + ((z0 + z1 + z2) & 0)) in
  fr_rd64(b1, 3600);

effect(mmap)
fn fr_cstr_eq_step(b:int, i:int) -> int =
  let s1 = fr_rd64(b, 3616) in
  let s2 = fr_rd64(b, 3592) in
  let cur = fr_rd64(b, 3600) in
  let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let c1 = fr_gb(b, s1 + cur) in
    let c2 = fr_gb(b, s2 + cur) in
    c1 != c2 ? (let z1 = fr_wr64(b, 3640, 0) in let z2 = fr_wr64(b, 3608, 1) in b + ((z1 + z2) & 0)) : (
      c1 == 0 ? (let z1 = fr_wr64(b, 3608, 1) in b + (z1 & 0)) :
                (let z1 = fr_wr64(b, 3600, cur + 1) in b + (z1 & 0))));

effect(mmap)
fn fr_cstr_eq(b:int, s1:int, s2:int, max_len:int) -> int =
  let z0 = fr_wr64(b, 3616, s1) in
  let z1 = fr_wr64(b, 3592, s2) in
  let z2 = fr_wr64(b, 3600, 0) in
  let z3 = fr_wr64(b, 3608, 0) in
  let z4 = fr_wr64(b, 3640, 1) in
  let b1 = iterate(fr_cstr_eq_step, max_len, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  fr_rd64(b1, 3608) == 0 ? 0 : fr_rd64(b1, 3640);

effect(mmap)
fn fr_copy_bytes_step(b:int, i:int) -> int =
  let src = fr_rd64(b, 3616) in
  let dst = fr_rd64(b, 3592) in
  let c = fr_gb(b, src + i) in
  let z1 = fr_sb(b, dst + i, c) in
  b + (z1 & 0);

effect(mmap)
fn fr_copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  n <= 0 ? 0 : (
    let z0 = fr_wr64(b, 3616, src) in
    let z1 = fr_wr64(b, 3592, dst) in
    let b1 = iterate(fr_copy_bytes_step, n, b + ((z0 + z1) & 0)) in
    n + (b1 & 0));

effect(mmap)
fn fr_append_cstr(b:int, out:int, pos:int, src:int, max_len:int) -> int =
  let n = fr_cstr_len(b, src, max_len) in
  let z0 = fr_copy_bytes(b, src, out + pos, n) in
  let z1 = fr_sb(b, out + pos + n, 0) in
  pos + n + ((z0 + z1) & 0);

effect(mmap)
fn fr_append_bytes(b:int, out:int, pos:int, src:int, n:int) -> int =
  let z0 = fr_copy_bytes(b, src, out + pos, n) in
  let z1 = fr_sb(b, out + pos + n, 0) in
  pos + n + ((z0 + z1) & 0);

effect(mmap)
fn fr_append_byte(b:int, out:int, pos:int, ch:int) -> int =
  let z0 = fr_sb(b, out + pos, ch) in
  let z1 = fr_sb(b, out + pos + 1, 0) in
  pos + 1 + ((z0 + z1) & 0);

effect(mmap)
fn fr_u64_div_step(b:int, i:int) -> int =
  let v = fr_rd64(b, 3664) in
  let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let d = v % 10 in
    let nv = v / 10 in
    let cnt = fr_rd64(b, 3672) in
    let z0 = fr_sb(b, 3760 + cnt, 48 + d) in
    let z1 = fr_wr64(b, 3672, cnt + 1) in
    let z2 = fr_wr64(b, 3664, nv) in
    let z3 = nv == 0 ? fr_wr64(b, 3608, 1) : 0 in
    b + ((z0 + z1 + z2 + z3) & 0));

effect(mmap)
fn fr_u64_rev_step(b:int, i:int) -> int =
  let cnt = fr_rd64(b, 3672) in
  let dst = fr_rd64(b, 3592) in
  let c = fr_gb(b, 3760 + (cnt - 1 - i)) in
  let z0 = fr_sb(b, dst + i, c) in
  b + (z0 & 0);

effect(mmap)
fn fr_append_u64(b:int, out:int, pos:int, val:int) -> int =
  val <= 0 ? fr_append_byte(b, out, pos, 48) : (
    let z0 = fr_wr64(b, 3664, val) in
    let z1 = fr_wr64(b, 3672, 0) in
    let z2 = fr_wr64(b, 3608, 0) in
    let b1 = iterate(fr_u64_div_step, 20, b + ((z0 + z1 + z2) & 0)) in
    let cnt = fr_rd64(b1, 3672) in
    let z3 = fr_wr64(b1, 3592, out + pos) in
    let b2 = iterate(fr_u64_rev_step, cnt, b1 + (z3 & 0)) in
    let z4 = fr_sb(b2, out + pos + cnt, 0) in
    pos + cnt + (z4 & 0));

effect(mmap)
fn fr_append_u2(b:int, out:int, pos:int, val:int) -> int =
  let d1 = (val / 10) % 10 in
  let d2 = val % 10 in
  let p1 = fr_append_byte(b, out, pos, 48 + d1) in
  fr_append_byte(b, out, p1, 48 + d2);

effect(mmap)
fn fr_append_u4(b:int, out:int, pos:int, val:int) -> int =
  let p1 = fr_append_u2(b, out, pos, val / 100) in
  fr_append_u2(b, out, p1, val % 100);

effect(mmap)
fn fr_fmt_iso_utc(b:int, out:int, sec:int) -> int =
  let days = sec / 86400 in
  let rem = sec % 86400 in
  let hh = rem / 3600 in
  let mm = (rem % 3600) / 60 in
  let ss = rem % 60 in
  let z = days + 719468 in
  let era = (z >= 0 ? z : z - 146096) / 146097 in
  let doe = z - era * 146097 in
  let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
  let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
  let mp = (5 * doy + 2) / 153 in
  let d = doy - (153 * mp + 2) / 5 + 1 in
  let m = mp < 10 ? mp + 3 : mp - 9 in
  let y = m <= 2 ? y0 + 1 : y0 in
  let p0 = fr_append_u4(b, out, 0, y) in
  let p1 = fr_append_byte(b, out, p0, 45) in
  let p2 = fr_append_u2(b, out, p1, m) in
  let p3 = fr_append_byte(b, out, p2, 45) in
  let p4 = fr_append_u2(b, out, p3, d) in
  let p5 = fr_append_byte(b, out, p4, 84) in
  let p6 = fr_append_u2(b, out, p5, hh) in
  let p7 = fr_append_byte(b, out, p6, 58) in
  let p8 = fr_append_u2(b, out, p7, mm) in
  let p9 = fr_append_byte(b, out, p8, 58) in
  let p10 = fr_append_u2(b, out, p9, ss) in
  let p11 = fr_append_byte(b, out, p10, 43) in
  let p12 = fr_append_u2(b, out, p11, 0) in
  let p13 = fr_append_byte(b, out, p12, 58) in
  fr_append_u2(b, out, p13, 0);

effect(mmap)
fn fr_fmt_stamp(b:int, out:int, sec:int) -> int =
  let days = sec / 86400 in
  let rem = sec % 86400 in
  let hh = rem / 3600 in
  let mm = (rem % 3600) / 60 in
  let ss = rem % 60 in
  let z = days + 719468 in
  let era = (z >= 0 ? z : z - 146096) / 146097 in
  let doe = z - era * 146097 in
  let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
  let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
  let mp = (5 * doy + 2) / 153 in
  let d = doy - (153 * mp + 2) / 5 + 1 in
  let m = mp < 10 ? mp + 3 : mp - 9 in
  let y = m <= 2 ? y0 + 1 : y0 in
  let p0 = fr_append_u4(b, out, 0, y) in
  let p1 = fr_append_u2(b, out, p0, m) in
  let p2 = fr_append_u2(b, out, p1, d) in
  let p3 = fr_append_byte(b, out, p2, 84) in
  let p4 = fr_append_u2(b, out, p3, hh) in
  let p5 = fr_append_u2(b, out, p4, mm) in
  let p6 = fr_append_u2(b, out, p5, ss) in
  let p7 = fr_append_byte(b, out, p6, 43) in
  let p8 = fr_append_u2(b, out, p7, 0) in
  fr_append_u2(b, out, p8, 0);

effect(mmap, time)
fn fr_now_sec(b:int) -> int =
  let ts = b + 3840 in
  let r = sys_clock_gettime(0, ts) in
  r < 0 ? 0 : fr_rd64(b, 3840);

effect(mmap)
fn fr_append_json_esc_step(b:int, i:int) -> int =
  let src = fr_rd64(b, 3616) in
  let out = fr_rd64(b, 3592) in
  let pos = fr_rd64(b, 3632) in
  let c = fr_gb(b, src + i) in
  c == 34 ? (let p1 = fr_append_byte(b, out, pos, 92) in let p2 = fr_append_byte(b, out, p1, 34) in let z = fr_wr64(b, 3632, p2) in b + (z & 0)) : (
  c == 92 ? (let p1 = fr_append_byte(b, out, pos, 92) in let p2 = fr_append_byte(b, out, p1, 92) in let z = fr_wr64(b, 3632, p2) in b + (z & 0)) : (
  c < 32 ? (let p1 = fr_append_byte(b, out, pos, 32) in let z = fr_wr64(b, 3632, p1) in b + (z & 0)) : (
            let p1 = fr_append_byte(b, out, pos, c) in let z = fr_wr64(b, 3632, p1) in b + (z & 0))));

effect(mmap)
fn fr_append_json_esc(b:int, out:int, pos:int, src:int, len:int) -> int =
  len <= 0 ? pos : (
    let z0 = fr_wr64(b, 3616, src) in
    let z1 = fr_wr64(b, 3592, out) in
    let z2 = fr_wr64(b, 3632, pos) in
    let b1 = iterate(fr_append_json_esc_step, len, b + ((z0 + z1 + z2) & 0)) in
    fr_rd64(b1, 3632));

effect(mmap)
fn fr_path_safe_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in
  let ok = fr_rd64(b, 3640) in
  ok == 0 ? b : (
    let c0 = fr_gb(b, p + i) in
    let c1 = fr_gb(b, p + i + 1) in
    let c2 = fr_gb(b, p + i + 2) in
    (c0 == 47 && c1 == 46 && c2 == 46) ? (let z = fr_wr64(b, 3640, 0) in b + (z & 0)) : b);

effect(mmap)
fn fr_path_safe(b:int, p:int, max_len:int) -> int =
  let n = fr_cstr_len(b, p, max_len) in
  (n <= 0 || n >= max_len || fr_gb(b, p) != 47) ? 0 : (
    let z0 = fr_wr64(b, 3616, p) in
    let z1 = fr_wr64(b, 3640, 1) in
    let b1 = iterate(fr_path_safe_step, n, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3640));

effect(mmap)
fn fr_trim_tail_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in
  let n = fr_rd64(b, 3624) in
  n <= 0 ? b : (
    let c = fr_gb(b, p + n - 1) in
    (c == 10 || c == 13 || c == 32 || c == 9) ?
      (let z0 = fr_sb(b, p + n - 1, 0) in let z1 = fr_wr64(b, 3624, n - 1) in b + ((z0 + z1) & 0)) : b);

effect(mmap)
fn fr_trim_tail(b:int, p:int, len:int) -> int =
  len <= 0 ? 0 : (
    let z0 = fr_wr64(b, 3616, p) in
    let z1 = fr_wr64(b, 3624, len) in
    let b1 = iterate(fr_trim_tail_step, len, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3624));

effect(mmap, openat, read, close)
fn fr_read_file(b:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 524288, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, b + dst_off, max_len - 1) in
    let c = sys_close(fd + (n & 0)) in
    n < 0 ? (0 - 1) + (c & 0) : (let z = fr_sb(b, dst_off + n, 0) in n + ((c + z) & 0)));

effect(mmap, openat, write, close)
fn fr_write_atomic(b:int, dst_off:int, tmp_off:int, data_off:int, data_len:int) -> int =
  let u0 = sys_unlinkat(0 - 100, b + tmp_off, 0) in
  let fd = sys_openat(0 - 100, b + tmp_off, 1 | 64 | 128 | 524288, 384) in
  fd < 0 ? (0 - 1) + (u0 & 0) : (
    let w = sys_write(fd, b + data_off, data_len) in
    let fm = w == data_len ? sys_fchmod(fd, 384) : (0 - 1) in
    let fs = fm == 0 ? sys_fsync(fd) : (0 - 1) in
    let cl = sys_close(fd + ((w + fm + fs) & 0)) in
    fs != 0 ? (let u1 = sys_unlinkat(0 - 100, b + tmp_off, 0) in (0 - 1) + ((cl + u1) & 0)) : (
      let rn = sys_rename(b + tmp_off, b + dst_off) in
      rn != 0 ? (let u2 = sys_unlinkat(0 - 100, b + tmp_off, 0) in (0 - 1) + ((cl + u2) & 0)) : (0 + ((cl + rn) & 0))));

effect(mmap)
fn fr_node_valid_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in
  let ok = fr_rd64(b, 3640) in
  ok == 0 ? b : (
    let c = fr_gb(b, p + i) in
    let al = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 45 || c == 95 || c == 46 in
    al ? b : (let z = fr_wr64(b, 3640, 0) in b + (z & 0)));

effect(mmap)
fn fr_node_valid(b:int, p:int) -> int =
  let n = fr_cstr_len(b, p, 128) in
  (n <= 0 || n > 64) ? 0 : (
    let z0 = fr_wr64(b, 3616, p) in
    let z1 = fr_wr64(b, 3640, 1) in
    let b1 = iterate(fr_node_valid_step, n, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3640));

effect(mmap)
fn fr_bootid_valid_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in
  let ok = fr_rd64(b, 3640) in
  ok == 0 ? b : (
    let c = fr_gb(b, p + i) in
    let v = (c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102) || c == 45 in
    v ? b : (let z = fr_wr64(b, 3640, 0) in b + (z & 0)));

effect(mmap)
fn fr_bootid_valid(b:int, p:int) -> int =
  let n = fr_cstr_len(b, p, 128) in
  (n < 8 || n > 64) ? 0 : (
    let z0 = fr_wr64(b, 3616, p) in
    let z1 = fr_wr64(b, 3640, 1) in
    let b1 = iterate(fr_bootid_valid_step, n, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3640));

effect(mmap)
fn fr_match_at_step(b:int, j:int) -> int =
  let p = fr_rd64(b, 3616) in
  let nd = fr_rd64(b, 3680) in
  let ok = fr_rd64(b, 3640) in
  ok == 0 ? b : (
    let c1 = fr_gb(b, p + j) in
    let c2 = fr_gb(b, nd + j) in
    c1 == c2 ? b : (let z = fr_wr64(b, 3640, 0) in b + (z & 0)));

effect(mmap)
fn fr_substr_step(b:int, i:int) -> int =
  let found = fr_rd64(b, 3648) in
  found != 0 ? b : (
    let h = fr_rd64(b, 3664) in
    let nd = fr_rd64(b, 3680) in
    let nl = fr_rd64(b, 3688) in
    let z0 = fr_wr64(b, 3616, h + i) in
    let z1 = fr_wr64(b, 3640, 1) in
    let b1 = iterate(fr_match_at_step, nl, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3640) == 1 ? (let z2 = fr_wr64(b1, 3648, i + 1) in b1 + (z2 & 0)) : b1);

effect(mmap)
fn fr_find_substr(b:int, h_off:int, h_len:int, n_off:int) -> int =
  let nl = fr_cstr_len(b, n_off, 128) in
  (nl <= 0 || h_len < nl) ? 0 : (
    let lim = h_len - nl + 1 in
    let z0 = fr_wr64(b, 3664, h_off) in
    let z1 = fr_wr64(b, 3680, n_off) in
    let z2 = fr_wr64(b, 3688, nl) in
    let z3 = fr_wr64(b, 3648, 0) in
    let b1 = iterate(fr_substr_step, lim, b + ((z0 + z1 + z2 + z3) & 0)) in
    fr_rd64(b1, 3648));

effect(mmap)
fn fr_skip_ws_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in
  let cur = fr_rd64(b, 3600) in
  let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let c = fr_gb(b, p + cur) in
    (c == 32 || c == 9) ? (let z = fr_wr64(b, 3600, cur + 1) in b + (z & 0)) : (let z = fr_wr64(b, 3608, 1) in b + (z & 0)));

effect(mmap)
fn fr_parse_u64_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in
  let cur = fr_rd64(b, 3600) in
  let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let c = fr_gb(b, p + cur) in
    (c >= 48 && c <= 57) ? (
      let v = fr_rd64(b, 3664) in
      let z0 = fr_wr64(b, 3664, v * 10 + (c - 48)) in
      let z1 = fr_wr64(b, 3600, cur + 1) in
      b + ((z0 + z1) & 0)
    ) : (let z = fr_wr64(b, 3608, 1) in b + (z & 0)));

effect(mmap)
fn fr_parse_u64(b:int, p:int) -> int =
  let z0 = fr_wr64(b, 3616, p) in
  let z1 = fr_wr64(b, 3600, 0) in
  let z2 = fr_wr64(b, 3608, 0) in
  let b1 = iterate(fr_skip_ws_step, 32, b + ((z0 + z1 + z2) & 0)) in
  let start = fr_rd64(b1, 3600) in
  let z3 = fr_wr64(b1, 3616, p + start) in
  let z4 = fr_wr64(b1, 3600, 0) in
  let z5 = fr_wr64(b1, 3608, 0) in
  let z6 = fr_wr64(b1, 3664, 0) in
  let b2 = iterate(fr_parse_u64_step, 20, b1 + ((z3 + z4 + z5 + z6) & 0)) in
  fr_rd64(b2, 3664);

effect(mmap)
fn fr_meminfo_bytes(b:int, mlen:int, key_off:int) -> int =
  let idx1 = fr_find_substr(b, 8192, mlen, key_off) in
  idx1 == 0 ? 0 : (
    let kl = fr_cstr_len(b, key_off, 64) in
    fr_parse_u64(b, 8192 + idx1 - 1 + kl) * 1024);

effect(mmap)
fn fr_dirname_step(b:int, i:int) -> int =
  let src = fr_rd64(b, 3616) in
  let c = fr_gb(b, src + i) in
  c == 47 ? (let z = fr_wr64(b, 3648, i) in b + (z & 0)) : b;

effect(mmap)
fn fr_dirname(b:int, src:int, dst:int) -> int =
  let n = fr_cstr_len(b, src, 500) in
  let z0 = fr_wr64(b, 3616, src) in
  let z1 = fr_wr64(b, 3648, 0) in
  let b1 = iterate(fr_dirname_step, n, b + ((z0 + z1) & 0)) in
  let slash = fr_rd64(b1, 3648) in
  slash <= 0 ? (let z2 = fr_sb(b1, dst, 47) in let z3 = fr_sb(b1, dst + 1, 0) in 1 + ((z2 + z3) & 0)) : (
    let z2 = fr_copy_bytes(b1, src, dst, slash) in
    let z3 = fr_sb(b1, dst + slash, 0) in
    slash + ((z2 + z3) & 0));

effect(mmap)
fn fr_ends_json(b:int, p:int, n:int) -> int =
  n < 6 ? 0 : (
    fr_gb(b, p + n - 5) == 46 &&
    fr_gb(b, p + n - 4) == 106 &&
    fr_gb(b, p + n - 3) == 115 &&
    fr_gb(b, p + n - 2) == 111 &&
    fr_gb(b, p + n - 1) == 110 ? 1 : 0);

effect(mmap)
fn fr_scan_dents_step(b:int, i:int) -> int =
  let dcur = fr_rd64(b, 3696) in
  let dend = fr_rd64(b, 3704) in
  dcur >= dend ? b : (
    let reclen = fr_rd16(b, 57344 + dcur + 16) in
    reclen <= 19 ? (let z = fr_wr64(b, 3696, dend) in b + (z & 0)) : (
      let name_off = 57344 + dcur + 19 in
      let nlen = fr_cstr_len(b, name_off, 255) in
      let keep = fr_ends_json(b, name_off, nlen) in
      let nxt = fr_wr64(b, 3696, dcur + reclen) in
      keep == 0 ? b + (nxt & 0) : (
        let out = fr_rd64(b, 3592) in
        let pos = fr_rd64(b, 3632) in
        let first = fr_rd64(b, 3712) in
        let p0 = first == 1 ? pos : fr_append_byte(b, out, pos, 44) in
        let p1 = fr_append_byte(b, out, p0, 34) in
        let p2 = fr_append_json_esc(b, out, p1, name_off, nlen) in
        let p3 = fr_append_byte(b, out, p2, 34) in
        let z0 = fr_wr64(b, 3632, p3) in
        let z1 = fr_wr64(b, 3712, 0) in
        b + ((nxt + z0 + z1) & 0))));

effect(mmap, openat, close)
fn fr_append_pending(b:int, pdir_off:int, out:int, pos:int) -> int =
  let fd = sys_openat(0 - 100, b + pdir_off, 65536 | 524288, 0) in
  fd < 0 ? pos : (
    let nb = sys_getdents64(fd, b + 57344, 16384) in
    let cl = sys_close(fd + (nb & 0)) in
    nb <= 0 ? pos + (cl & 0) : (
      let z0 = fr_wr64(b, 3696, 0) in
      let z1 = fr_wr64(b, 3704, nb) in
      let z2 = fr_wr64(b, 3592, out) in
      let z3 = fr_wr64(b, 3632, pos) in
      let z4 = fr_wr64(b, 3712, 1) in
      let b1 = iterate(fr_scan_dents_step, 256, b + ((cl + z0 + z1 + z2 + z3 + z4) & 0)) in
      fr_rd64(b1, 3632)));

effect(mmap, openat, read, close)
fn fr_read_boot_id(b:int) -> int =
  let n = fr_read_file(b, 122928, 2560, 128) in
  n <= 0 ? fr_cstr_len(b, 123480, 32) : (
    let t = fr_trim_tail(b, 2560, n) in
    fr_bootid_valid(b, 2560) == 1 ? t : (
      let z = fr_copy_bytes(b, 123480, 2560, 8) in
      7 + (z & 0)));

effect(mmap)
fn fr_copy_until_quote_step(b:int, i:int) -> int =
  let src = fr_rd64(b, 3616) in
  let dst = fr_rd64(b, 3592) in
  let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let c = fr_gb(b, src + i) in
    (c == 34 || c == 0) ? (let z0 = fr_sb(b, dst + i, 0) in let z1 = fr_wr64(b, 3608, 1) in b + ((z0 + z1) & 0)) :
                          (let z0 = fr_sb(b, dst + i, c) in let z1 = fr_wr64(b, 3600, i + 1) in b + ((z0 + z1) & 0)));

effect(mmap)
fn fr_extract_last_boot_id(b:int, blen:int, dst:int) -> int =
  let idx1 = fr_find_substr(b, 16384, blen, 124392) in
  idx1 == 0 ? 0 : (
    let kl = fr_cstr_len(b, 124392, 64) in
    let z0 = fr_wr64(b, 3616, 16384 + idx1 - 1 + kl) in
    let z1 = fr_wr64(b, 3592, dst) in
    let z2 = fr_wr64(b, 3600, 0) in
    let z3 = fr_wr64(b, 3608, 0) in
    let b1 = iterate(fr_copy_until_quote_step, 64, b + ((z0 + z1 + z2 + z3) & 0)) in
    let len = fr_rd64(b1, 3600) in
    let z4 = fr_sb(b1, dst + len, 0) in
    len + (z4 & 0));

effect(mmap, write)
fn fr_emit_out(b:int, len:int, rc:int) -> int =
  let w = sys_write(1, b + 73728, len) in
  rc + (w & 0);

effect(mmap, write)
fn fr_emit_cstr(b:int, off:int, rc:int) -> int =
  let n = fr_cstr_len(b, off, 512) in
  let w = sys_write(1, b + off, n) in
  rc + (w & 0);

effect(mmap, openat, read, write, close)
fn fr_cmd_status(b:int) -> int =
  let bl = fr_read_boot_id(b) in
  let pa0 = fr_append_cstr(b, 1536, 0, 512, 500) in
  let pa1 = fr_append_cstr(b, 1536, pa0, 123320, 64) in
  let slen = fr_read_file(b, 1536, 16384, 8192) in
  let stlen = slen > 0 ? fr_trim_tail(b, 16384, slen) : 0 in
  let pb0 = fr_append_cstr(b, 1536, 0, 512, 500) in
  let pb1 = fr_append_cstr(b, 1536, pb0, 123352, 64) in
  let llen = fr_read_file(b, 1536, 24576, 32768) in
  let ltlen = llen > 0 ? fr_trim_tail(b, 24576, llen) : 0 in
  let pc0 = fr_append_cstr(b, 1536, 0, 512, 500) in
  let pc1 = fr_append_cstr(b, 1536, pc0, 123400, 64) in
  let o0 = fr_append_cstr(b, 73728, 0, 123888, 64) in
  let o1 = fr_append_cstr(b, 73728, o0, 256, 128) in
  let o2 = fr_append_cstr(b, 73728, o1, 123920, 64) in
  let o3 = fr_append_cstr(b, 73728, o2, 2560, 128) in
  let o4 = fr_append_cstr(b, 73728, o3, 123952, 64) in
  let o5 = stlen > 0 ? fr_append_bytes(b, 73728, o4, 16384, stlen) : fr_append_cstr(b, 73728, o4, 123872, 16) in
  let o6 = fr_append_cstr(b, 73728, o5, 123968, 64) in
  let o7 = ltlen > 0 ? fr_append_bytes(b, 73728, o6, 24576, ltlen) : fr_append_cstr(b, 73728, o6, 123872, 16) in
  let o8 = fr_append_cstr(b, 73728, o7, 123984, 64) in
  let o9 = fr_append_pending(b, 1536, 73728, o8) in
  let o10 = fr_append_cstr(b, 73728, o9, 124008, 16) in
  fr_emit_out(b, o10, 0) + ((bl + pa1 + pb1 + pc1) & 0);

effect(mmap, openat, read, write, close, time)
fn fr_cmd_shutdown_marker(b:int) -> int =
  let bl = fr_read_boot_id(b) in
  let now = fr_now_sec(b) in
  let il = fr_fmt_iso_utc(b, 3072, now) in
  let dl = fr_dirname(b, 512, 1024) in
  let mk = sys_mkdirat(0 - 100, b + 1024, 448) in
  let pa0 = fr_append_cstr(b, 1536, 0, 1024, 500) in
  let pa1 = fr_append_cstr(b, 1536, pa0, 123424, 64) in
  let pb0 = fr_append_bytes(b, 2048, 0, 1536, pa1) in
  let pb1 = fr_append_cstr(b, 2048, pb0, 123464, 32) in
  let m0 = fr_append_cstr(b, 73728, 0, 124488, 64) in
  let m1 = fr_append_cstr(b, 73728, m0, 2560, 128) in
  let m2 = fr_append_cstr(b, 73728, m1, 124512, 64) in
  let m3 = fr_append_cstr(b, 73728, m2, 256, 128) in
  let m4 = fr_append_cstr(b, 73728, m3, 124560, 64) in
  let m5 = fr_append_cstr(b, 73728, m4, 3072, 64) in
  let m6 = fr_append_cstr(b, 73728, m5, 124120, 16) in
  let wr = fr_write_atomic(b, 1536, 2048, 73728, m6) in
  wr != 0 ? fr_emit_cstr(b, 123776, 1) + ((bl + il + dl + mk + pb1) & 0) : (
    let o0 = fr_append_cstr(b, 73728, 0, 124016, 128) in
    let o1 = fr_append_cstr(b, 73728, o0, 256, 128) in
    let o2 = fr_append_cstr(b, 73728, o1, 123920, 64) in
    let o3 = fr_append_cstr(b, 73728, o2, 2560, 128) in
    let o4 = fr_append_cstr(b, 73728, o3, 124088, 64) in
    let o5 = fr_append_cstr(b, 73728, o4, 3072, 64) in
    let o6 = fr_append_cstr(b, 73728, o5, 124120, 16) in
    fr_emit_out(b, o6, 0) + ((bl + il + dl + mk + pb1) & 0));

effect(mmap, openat, read, write, close, time)
fn fr_save_snapshot(b:int) -> int =
  let bl = fr_read_boot_id(b) in
  let now = fr_now_sec(b) in
  let il = fr_fmt_iso_utc(b, 3072, now) in
  let sl = fr_fmt_stamp(b, 3328, now) in
  let mk0 = sys_mkdirat(0 - 100, b + 512, 448) in
  let h0 = fr_append_cstr(b, 1536, 0, 512, 500) in
  let h1 = fr_append_cstr(b, 1536, h0, 123376, 32) in
  let mk1 = sys_mkdirat(0 - 100, b + 1536, 448) in
  let ulen = fr_read_file(b, 122976, 4096, 256) in
  let up_sec = ulen > 0 ? fr_parse_u64(b, 4096) : 0 in
  let mlen = fr_read_file(b, 123040, 8192, 8192) in
  let m_tot = mlen > 0 ? fr_meminfo_bytes(b, mlen, 123512) : 0 in
  let m_avl = mlen > 0 ? fr_meminfo_bytes(b, mlen, 123528) : 0 in
  let s_tot = mlen > 0 ? fr_meminfo_bytes(b, mlen, 123552) : 0 in
  let s_fre = mlen > 0 ? fr_meminfo_bytes(b, mlen, 123568) : 0 in
  let s0 = fr_append_cstr(b, 73728, 0, 124832, 64) in
  let s1 = fr_append_cstr(b, 73728, s0, 2560, 128) in
  let s2 = fr_append_cstr(b, 73728, s1, 124856, 128) in
  let s3 = fr_append_cstr(b, 73728, s2, 124928, 64) in
  let s4 = fr_append_u64(b, 73728, s3, m_avl) in
  let s5 = fr_append_cstr(b, 73728, s4, 124968, 64) in
  let s6 = fr_append_u64(b, 73728, s5, m_tot) in
  let s7 = fr_append_cstr(b, 73728, s6, 124992, 64) in
  let s8 = fr_append_u64(b, 73728, s7, s_fre) in
  let s9 = fr_append_cstr(b, 73728, s8, 125016, 64) in
  let s10 = fr_append_u64(b, 73728, s9, s_tot) in
  let s11 = fr_append_cstr(b, 73728, s10, 125040, 64) in
  let s12 = fr_append_cstr(b, 73728, s11, 256, 128) in
  let s13 = fr_append_cstr(b, 73728, s12, 125064, 128) in
  let s14 = fr_append_cstr(b, 73728, s13, 3072, 64) in
  let s15 = fr_append_cstr(b, 73728, s14, 125144, 128) in
  let s16 = fr_append_u64(b, 73728, s15, up_sec) in
  let s17 = fr_append_cstr(b, 73728, s16, 125208, 16) in
  let hp1 = fr_append_byte(b, 1536, h1, 47) in
  let hp2 = fr_append_cstr(b, 1536, hp1, 3328, 64) in
  let hp3 = fr_append_byte(b, 1536, hp2, 45) in
  let hp4 = fr_append_cstr(b, 1536, hp3, 2560, 128) in
  let hp5 = fr_append_cstr(b, 1536, hp4, 123496, 16) in
  let ht0 = fr_append_bytes(b, 2048, 0, 1536, hp5) in
  let ht1 = fr_append_cstr(b, 2048, ht0, 123464, 32) in
  let w1 = fr_write_atomic(b, 1536, 2048, 73728, s17) in
  let lp0 = fr_append_cstr(b, 1536, 0, 512, 500) in
  let lp1 = fr_append_cstr(b, 1536, lp0, 123352, 64) in
  let lt0 = fr_append_bytes(b, 2048, 0, 1536, lp1) in
  let lt1 = fr_append_cstr(b, 2048, lt0, 123464, 32) in
  let w2 = w1 == 0 ? fr_write_atomic(b, 1536, 2048, 73728, s17) : (0 - 1) in
  w2 + ((bl + il + sl + mk0 + mk1 + ht1 + lt1) & 0);

effect(mmap, openat, write, close)
fn fr_write_boot_state(b:int) -> int =
  let lp0 = fr_append_cstr(b, 1536, 0, 512, 500) in
  let lp1 = fr_append_cstr(b, 1536, lp0, 123320, 64) in
  let lt0 = fr_append_bytes(b, 2048, 0, 1536, lp1) in
  let lt1 = fr_append_cstr(b, 2048, lt0, 123464, 32) in
  let j0 = fr_append_cstr(b, 73728, 0, 124616, 64) in
  let j1 = fr_append_cstr(b, 73728, j0, 3072, 64) in
  let j2 = fr_append_cstr(b, 73728, j1, 124648, 64) in
  let j3 = fr_append_cstr(b, 73728, j2, 2560, 128) in
  let j4 = fr_append_cstr(b, 73728, j3, 124680, 64) in
  let j5 = fr_append_cstr(b, 73728, j4, 256, 128) in
  let j6 = fr_append_cstr(b, 73728, j5, 124704, 64) in
  fr_write_atomic(b, 1536, 2048, 73728, j6) + (lt1 & 0);

effect(mmap, openat, read, write, close, time)
fn fr_cmd_snapshot(b:int) -> int =
  let w = fr_save_snapshot(b) in
  w != 0 ? fr_emit_cstr(b, 123776, 1) : (
    let o0 = fr_append_cstr(b, 73728, 0, 124128, 128) in
    let o1 = fr_append_cstr(b, 73728, o0, 256, 128) in
    let o2 = fr_append_cstr(b, 73728, o1, 124088, 64) in
    let o3 = fr_append_cstr(b, 73728, o2, 3072, 64) in
    let o4 = fr_append_cstr(b, 73728, o3, 123920, 64) in
    let o5 = fr_append_cstr(b, 73728, o4, 2560, 128) in
    let o6 = fr_append_cstr(b, 73728, o5, 124120, 16) in
    fr_emit_out(b, o6, 0));

effect(mmap, openat, read, write, close, time)
fn fr_cmd_initialize(b:int) -> int =
  let w1 = fr_save_snapshot(b) in
  let w2 = w1 == 0 ? fr_write_boot_state(b) : (0 - 1) in
  w2 != 0 ? fr_emit_cstr(b, 123776, 1) : fr_emit_cstr(b, 124192, 0);

effect(mmap, openat, read, write, close, time)
fn fr_cmd_boot_report(b:int) -> int =
  let bl = fr_read_boot_id(b) in
  let pa0 = fr_append_cstr(b, 1536, 0, 512, 500) in
  let pa1 = fr_append_cstr(b, 1536, pa0, 123320, 64) in
  let slen = fr_read_file(b, 1536, 16384, 8192) in
  let oldl = slen > 0 ? fr_extract_last_boot_id(b, slen, 2816) : 0 in
  oldl <= 0 ? (fr_cmd_initialize(b) + ((bl + pa1) & 0)) : (
    fr_cstr_eq(b, 2816, 2560, 128) == 1 ?
      (fr_emit_cstr(b, 124240, 0) + ((bl + pa1) & 0)) : (
        let w1 = fr_save_snapshot(b) in
        let pd0 = fr_append_cstr(b, 1536, 0, 512, 500) in
        let pd1 = fr_append_cstr(b, 1536, pd0, 123400, 64) in
        let mkp = sys_mkdirat(0 - 100, b + 1536, 448) in
        let rp0 = fr_append_cstr(b, 1536, pd1, 124816, 32) in
        let rp1 = fr_append_cstr(b, 1536, rp0, 2816, 64) in
        let rp2 = fr_append_byte(b, 1536, rp1, 45) in
        let rp3 = fr_append_cstr(b, 1536, rp2, 2560, 64) in
        let rp4 = fr_append_cstr(b, 1536, rp3, 123496, 16) in
        let rt0 = fr_append_bytes(b, 2048, 0, 1536, rp4) in
        let rt1 = fr_append_cstr(b, 2048, rt0, 123464, 32) in
        let j0 = fr_append_cstr(b, 73728, 0, 125224, 64) in
        let j1 = fr_append_cstr(b, 73728, j0, 2560, 128) in
        let j2 = fr_append_cstr(b, 73728, j1, 125256, 64) in
        let j3 = fr_append_cstr(b, 73728, j2, 3072, 64) in
        let j4 = fr_append_cstr(b, 73728, j3, 125288, 64) in
        let j5 = fr_append_cstr(b, 73728, j4, 256, 128) in
        let j6 = fr_append_cstr(b, 73728, j5, 125312, 64) in
        let j7 = fr_append_cstr(b, 73728, j6, 2816, 128) in
        let j8 = fr_append_cstr(b, 73728, j7, 125344, 64) in
        let w2 = w1 == 0 ? fr_write_atomic(b, 1536, 2048, 73728, j8) : (0 - 1) in
        let w3 = w2 == 0 ? fr_write_boot_state(b) : (0 - 1) in
        w3 != 0 ? fr_emit_cstr(b, 123776, 1) + ((bl + pa1 + mkp + rt1) & 0) : (
          let o0 = fr_append_cstr(b, 73728, 0, 124288, 128) in
          let o1 = fr_append_cstr(b, 73728, o0, 2816, 128) in
          let o2 = fr_append_cstr(b, 73728, o1, 124360, 64) in
          let o3 = fr_append_cstr(b, 73728, o2, 2560, 128) in
          let o4 = fr_append_cstr(b, 73728, o3, 124120, 16) in
          fr_emit_out(b, o4, 0) + ((bl + pa1 + mkp + rt1) & 0))));

effect(mmap, openat, read, write, close, time)
fn fr_selftest(b:int) -> int =
  let c1 = fr_node_valid(b, 123584) == 1 && fr_node_valid(b, 123600) == 1 ? 1 : 0 in
  let bl = fr_read_boot_id(b) in
  let c2 = bl >= 8 && fr_bootid_valid(b, 2560) == 1 ? 1 : 0 in
  let c3 = fr_path_safe(b, 122880, 500) == 1 && fr_path_safe(b, 123584, 500) == 0 ? 1 : 0 in
  let c4 = fr_ends_json(b, 123496, 5) == 0 && fr_ends_json(b, 123352, 12) == 1 ? 1 : 0 in
  let il = fr_fmt_iso_utc(b, 3072, 0) in
  let c5 = il == 25 && fr_gb(b, 3072) == 49 && fr_gb(b, 3072 + 1) == 57 && fr_gb(b, 3072 + 2) == 55 && fr_gb(b, 3072 + 3) == 48 ? 1 : 0 in
  let c6 = fr_parse_u64(b, 3072) == 1970 ? 1 : 0 in
  let dl = fr_dirname(b, 122880, 1024) in
  let c7 = dl > 10 && fr_gb(b, 1024) == 47 ? 1 : 0 in
  let c8 = fr_find_substr(b, 122880, 31, 123584) == 0 && fr_find_substr(b, 122928, 31, 123584) == 0 ? 1 : 0 in
  let pass = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 in
  pass == 8 ? fr_emit_cstr(b, 123616, 0) : (let e = sys_write(2, b + 123664, 10) in 1 + (e & 0));

effect(mmap) fn p_def_root(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 118) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 114) in let z4 = fr_sb(b, o + 4, 47) in let z5 = fr_sb(b, o + 5, 108) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 98) in let z8 = fr_sb(b, o + 8, 47) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 114) in let z12 = fr_sb(b, o + 12, 118) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 45) in let z16 = fr_sb(b, o + 16, 103) in let z17 = fr_sb(b, o + 17, 117) in let z18 = fr_sb(b, o + 18, 97) in let z19 = fr_sb(b, o + 19, 114) in let z20 = fr_sb(b, o + 20, 100) in let z21 = fr_sb(b, o + 21, 47) in let z22 = fr_sb(b, o + 22, 102) in let z23 = fr_sb(b, o + 23, 111) in let z24 = fr_sb(b, o + 24, 114) in let z25 = fr_sb(b, o + 25, 101) in let z26 = fr_sb(b, o + 26, 110) in let z27 = fr_sb(b, o + 27, 115) in let z28 = fr_sb(b, o + 28, 105) in let z29 = fr_sb(b, o + 29, 99) in let z30 = fr_sb(b, o + 30, 115) in let z31 = fr_sb(b, o + 31, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31) & 0;

effect(mmap) fn p_proc_boot(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 121) in let z8 = fr_sb(b, o + 8, 115) in let z9 = fr_sb(b, o + 9, 47) in let z10 = fr_sb(b, o + 10, 107) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 110) in let z14 = fr_sb(b, o + 14, 101) in let z15 = fr_sb(b, o + 15, 108) in let z16 = fr_sb(b, o + 16, 47) in let z17 = fr_sb(b, o + 17, 114) in let z18 = fr_sb(b, o + 18, 97) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 100) in let z21 = fr_sb(b, o + 21, 111) in let z22 = fr_sb(b, o + 22, 109) in let z23 = fr_sb(b, o + 23, 47) in let z24 = fr_sb(b, o + 24, 98) in let z25 = fr_sb(b, o + 25, 111) in let z26 = fr_sb(b, o + 26, 111) in let z27 = fr_sb(b, o + 27, 116) in let z28 = fr_sb(b, o + 28, 95) in let z29 = fr_sb(b, o + 29, 105) in let z30 = fr_sb(b, o + 30, 100) in let z31 = fr_sb(b, o + 31, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31) & 0;

effect(mmap) fn p_proc_up(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 117) in let z7 = fr_sb(b, o + 7, 112) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 105) in let z10 = fr_sb(b, o + 10, 109) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn p_proc_load(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 108) in let z7 = fr_sb(b, o + 7, 111) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 100) in let z10 = fr_sb(b, o + 10, 97) in let z11 = fr_sb(b, o + 11, 118) in let z12 = fr_sb(b, o + 12, 103) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

effect(mmap) fn p_proc_mem(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 109) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 109) in let z9 = fr_sb(b, o + 9, 105) in let z10 = fr_sb(b, o + 10, 110) in let z11 = fr_sb(b, o + 11, 102) in let z12 = fr_sb(b, o + 12, 111) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

effect(mmap) fn p_proc_pcpu(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 117) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 47) in let z15 = fr_sb(b, o + 15, 99) in let z16 = fr_sb(b, o + 16, 112) in let z17 = fr_sb(b, o + 17, 117) in let z18 = fr_sb(b, o + 18, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;

effect(mmap) fn p_proc_pmem(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 117) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 47) in let z15 = fr_sb(b, o + 15, 109) in let z16 = fr_sb(b, o + 16, 101) in let z17 = fr_sb(b, o + 17, 109) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 114) in let z20 = fr_sb(b, o + 20, 121) in let z21 = fr_sb(b, o + 21, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;

effect(mmap) fn p_proc_pio(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 117) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 47) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 111) in let z17 = fr_sb(b, o + 17, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17) & 0;

effect(mmap) fn p_a_selftest(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 108) in let z5 = fr_sb(b, o + 5, 102) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 115) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn p_a_status(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 115) in let z1 = fr_sb(b, o + 1, 116) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 117) in let z5 = fr_sb(b, o + 5, 115) in let z6 = fr_sb(b, o + 6, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

effect(mmap) fn p_a_snap(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 115) in let z1 = fr_sb(b, o + 1, 110) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 115) in let z5 = fr_sb(b, o + 5, 104) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

effect(mmap) fn p_a_init(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 105) in let z1 = fr_sb(b, o + 1, 110) in let z2 = fr_sb(b, o + 2, 105) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 97) in let z6 = fr_sb(b, o + 6, 108) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 122) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn p_a_boot(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 98) in let z1 = fr_sb(b, o + 1, 111) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 45) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 112) in let z8 = fr_sb(b, o + 8, 111) in let z9 = fr_sb(b, o + 9, 114) in let z10 = fr_sb(b, o + 10, 116) in let z11 = fr_sb(b, o + 11, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;

effect(mmap) fn p_a_shut(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 115) in let z1 = fr_sb(b, o + 1, 104) in let z2 = fr_sb(b, o + 2, 117) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 100) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 119) in let z7 = fr_sb(b, o + 7, 110) in let z8 = fr_sb(b, o + 8, 45) in let z9 = fr_sb(b, o + 9, 109) in let z10 = fr_sb(b, o + 10, 97) in let z11 = fr_sb(b, o + 11, 114) in let z12 = fr_sb(b, o + 12, 107) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) & 0;

effect(mmap) fn p_f_node(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 110) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 100) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

effect(mmap) fn p_f_root(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

effect(mmap) fn p_s_boot_state(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 98) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 45) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 46) in let z12 = fr_sb(b, o + 12, 106) in let z13 = fr_sb(b, o + 13, 115) in let z14 = fr_sb(b, o + 14, 111) in let z15 = fr_sb(b, o + 15, 110) in let z16 = fr_sb(b, o + 16, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16) & 0;

effect(mmap) fn p_s_latest(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 108) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 115) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 46) in let z8 = fr_sb(b, o + 8, 106) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 111) in let z11 = fr_sb(b, o + 11, 110) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn p_s_history(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 104) in let z2 = fr_sb(b, o + 2, 105) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 114) in let z7 = fr_sb(b, o + 7, 121) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

effect(mmap) fn p_s_pending(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 101) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 100) in let z5 = fr_sb(b, o + 5, 105) in let z6 = fr_sb(b, o + 6, 110) in let z7 = fr_sb(b, o + 7, 103) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

effect(mmap) fn p_s_shut_file(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 108) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 45) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 100) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 114) in let z11 = fr_sb(b, o + 11, 108) in let z12 = fr_sb(b, o + 12, 121) in let z13 = fr_sb(b, o + 13, 45) in let z14 = fr_sb(b, o + 14, 115) in let z15 = fr_sb(b, o + 15, 104) in let z16 = fr_sb(b, o + 16, 117) in let z17 = fr_sb(b, o + 17, 116) in let z18 = fr_sb(b, o + 18, 100) in let z19 = fr_sb(b, o + 19, 111) in let z20 = fr_sb(b, o + 20, 119) in let z21 = fr_sb(b, o + 21, 110) in let z22 = fr_sb(b, o + 22, 46) in let z23 = fr_sb(b, o + 23, 106) in let z24 = fr_sb(b, o + 24, 115) in let z25 = fr_sb(b, o + 25, 111) in let z26 = fr_sb(b, o + 26, 110) in let z27 = fr_sb(b, o + 27, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27) & 0;

effect(mmap) fn p_s_tmp_sfx(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 46) in let z1 = fr_sb(b, o + 1, 103) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 46) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 109) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

effect(mmap) fn p_s_unk(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 117) in let z1 = fr_sb(b, o + 1, 110) in let z2 = fr_sb(b, o + 2, 107) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 119) in let z6 = fr_sb(b, o + 6, 110) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

effect(mmap) fn p_s_json_ext(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 46) in let z1 = fr_sb(b, o + 1, 106) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 110) in let z5 = fr_sb(b, o + 5, 0) in (z0 + z1 + z2 + z3 + z4 + z5) & 0;

effect(mmap) fn p_s_mt(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 77) in let z1 = fr_sb(b, o + 1, 101) in let z2 = fr_sb(b, o + 2, 109) in let z3 = fr_sb(b, o + 3, 84) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 97) in let z7 = fr_sb(b, o + 7, 108) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

effect(mmap) fn p_s_ma(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 77) in let z1 = fr_sb(b, o + 1, 101) in let z2 = fr_sb(b, o + 2, 109) in let z3 = fr_sb(b, o + 3, 65) in let z4 = fr_sb(b, o + 4, 118) in let z5 = fr_sb(b, o + 5, 97) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 108) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 98) in let z10 = fr_sb(b, o + 10, 108) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 58) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

effect(mmap) fn p_s_st(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 83) in let z1 = fr_sb(b, o + 1, 119) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 84) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 97) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 58) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn p_s_sf(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 83) in let z1 = fr_sb(b, o + 1, 119) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 70) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

effect(mmap) fn p_s_n_de(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 100) in let z1 = fr_sb(b, o + 1, 101) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

effect(mmap) fn p_s_n_fn(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 102) in let z1 = fr_sb(b, o + 1, 110) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

effect(mmap) fn p_s_n_ru1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 114) in let z1 = fr_sb(b, o + 1, 117) in let z2 = fr_sb(b, o + 2, 49) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

effect(mmap) fn p_s_n_ru2(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 114) in let z1 = fr_sb(b, o + 1, 117) in let z2 = fr_sb(b, o + 2, 50) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

effect(mmap) fn p_s_st_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 70) in let z1 = fr_sb(b, o + 1, 79) in let z2 = fr_sb(b, o + 2, 82) in let z3 = fr_sb(b, o + 3, 69) in let z4 = fr_sb(b, o + 4, 78) in let z5 = fr_sb(b, o + 5, 83) in let z6 = fr_sb(b, o + 6, 73) in let z7 = fr_sb(b, o + 7, 67) in let z8 = fr_sb(b, o + 8, 83) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 83) in let z11 = fr_sb(b, o + 11, 69) in let z12 = fr_sb(b, o + 12, 76) in let z13 = fr_sb(b, o + 13, 70) in let z14 = fr_sb(b, o + 14, 84) in let z15 = fr_sb(b, o + 15, 69) in let z16 = fr_sb(b, o + 16, 83) in let z17 = fr_sb(b, o + 17, 84) in let z18 = fr_sb(b, o + 18, 61) in let z19 = fr_sb(b, o + 19, 56) in let z20 = fr_sb(b, o + 20, 47) in let z21 = fr_sb(b, o + 21, 56) in let z22 = fr_sb(b, o + 22, 32) in let z23 = fr_sb(b, o + 23, 80) in let z24 = fr_sb(b, o + 24, 65) in let z25 = fr_sb(b, o + 25, 83) in let z26 = fr_sb(b, o + 26, 83) in let z27 = fr_sb(b, o + 27, 10) in let z28 = fr_sb(b, o + 28, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28) & 0;

effect(mmap) fn p_s_err_arg(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 102) in let z7 = fr_sb(b, o + 7, 97) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 44) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 114) in let z16 = fr_sb(b, o + 16, 111) in let z17 = fr_sb(b, o + 17, 114) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 97) in let z22 = fr_sb(b, o + 22, 114) in let z23 = fr_sb(b, o + 23, 103) in let z24 = fr_sb(b, o + 24, 95) in let z25 = fr_sb(b, o + 25, 101) in let z26 = fr_sb(b, o + 26, 114) in let z27 = fr_sb(b, o + 27, 114) in let z28 = fr_sb(b, o + 28, 111) in let z29 = fr_sb(b, o + 29, 114) in let z30 = fr_sb(b, o + 30, 34) in let z31 = fr_sb(b, o + 31, 44) in let z32 = fr_sb(b, o + 32, 34) in let z33 = fr_sb(b, o + 33, 109) in let z34 = fr_sb(b, o + 34, 101) in let z35 = fr_sb(b, o + 35, 115) in let z36 = fr_sb(b, o + 36, 115) in let z37 = fr_sb(b, o + 37, 97) in let z38 = fr_sb(b, o + 38, 103) in let z39 = fr_sb(b, o + 39, 101) in let z40 = fr_sb(b, o + 40, 34) in let z41 = fr_sb(b, o + 41, 58) in let z42 = fr_sb(b, o + 42, 34) in let z43 = fr_sb(b, o + 43, 117) in let z44 = fr_sb(b, o + 44, 115) in let z45 = fr_sb(b, o + 45, 97) in let z46 = fr_sb(b, o + 46, 103) in let z47 = fr_sb(b, o + 47, 101) in let z48 = fr_sb(b, o + 48, 58) in let z49 = fr_sb(b, o + 49, 32) in let z50 = fr_sb(b, o + 50, 60) in let z51 = fr_sb(b, o + 51, 97) in let z52 = fr_sb(b, o + 52, 99) in let z53 = fr_sb(b, o + 53, 116) in let z54 = fr_sb(b, o + 54, 105) in let z55 = fr_sb(b, o + 55, 111) in let z56 = fr_sb(b, o + 56, 110) in let z57 = fr_sb(b, o + 57, 62) in let z58 = fr_sb(b, o + 58, 32) in let z59 = fr_sb(b, o + 59, 45) in let z60 = fr_sb(b, o + 60, 45) in let z61 = fr_sb(b, o + 61, 110) in let z62 = fr_sb(b, o + 62, 111) in let z63 = fr_sb(b, o + 63, 100) in let z64 = fr_sb(b, o + 64, 101) in let z65 = fr_sb(b, o + 65, 32) in let z66 = fr_sb(b, o + 66, 60) in let z67 = fr_sb(b, o + 67, 110) in let z68 = fr_sb(b, o + 68, 111) in let z69 = fr_sb(b, o + 69, 100) in let z70 = fr_sb(b, o + 70, 101) in let z71 = fr_sb(b, o + 71, 62) in let z72 = fr_sb(b, o + 72, 32) in let z73 = fr_sb(b, o + 73, 91) in let z74 = fr_sb(b, o + 74, 45) in let z75 = fr_sb(b, o + 75, 45) in let z76 = fr_sb(b, o + 76, 114) in let z77 = fr_sb(b, o + 77, 111) in let z78 = fr_sb(b, o + 78, 111) in let z79 = fr_sb(b, o + 79, 116) in let z80 = fr_sb(b, o + 80, 32) in let z81 = fr_sb(b, o + 81, 60) in let z82 = fr_sb(b, o + 82, 112) in let z83 = fr_sb(b, o + 83, 97) in let z84 = fr_sb(b, o + 84, 116) in let z85 = fr_sb(b, o + 85, 104) in let z86 = fr_sb(b, o + 86, 62) in let z87 = fr_sb(b, o + 87, 93) in let z88 = fr_sb(b, o + 88, 34) in let z89 = fr_sb(b, o + 89, 125) in let z90 = fr_sb(b, o + 90, 10) in let z91 = fr_sb(b, o + 91, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59 + z60 + z61 + z62 + z63 + z64 + z65 + z66 + z67 + z68 + z69 + z70 + z71 + z72 + z73 + z74 + z75 + z76 + z77 + z78 + z79 + z80 + z81 + z82 + z83 + z84 + z85 + z86 + z87 + z88 + z89 + z90 + z91) & 0;

effect(mmap) fn p_s_err_io(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 102) in let z7 = fr_sb(b, o + 7, 97) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 44) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 114) in let z16 = fr_sb(b, o + 16, 111) in let z17 = fr_sb(b, o + 17, 114) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 105) in let z22 = fr_sb(b, o + 22, 111) in let z23 = fr_sb(b, o + 23, 95) in let z24 = fr_sb(b, o + 24, 101) in let z25 = fr_sb(b, o + 25, 114) in let z26 = fr_sb(b, o + 26, 114) in let z27 = fr_sb(b, o + 27, 111) in let z28 = fr_sb(b, o + 28, 114) in let z29 = fr_sb(b, o + 29, 34) in let z30 = fr_sb(b, o + 30, 44) in let z31 = fr_sb(b, o + 31, 34) in let z32 = fr_sb(b, o + 32, 109) in let z33 = fr_sb(b, o + 33, 101) in let z34 = fr_sb(b, o + 34, 115) in let z35 = fr_sb(b, o + 35, 115) in let z36 = fr_sb(b, o + 36, 97) in let z37 = fr_sb(b, o + 37, 103) in let z38 = fr_sb(b, o + 38, 101) in let z39 = fr_sb(b, o + 39, 34) in let z40 = fr_sb(b, o + 40, 58) in let z41 = fr_sb(b, o + 41, 34) in let z42 = fr_sb(b, o + 42, 102) in let z43 = fr_sb(b, o + 43, 97) in let z44 = fr_sb(b, o + 44, 105) in let z45 = fr_sb(b, o + 45, 108) in let z46 = fr_sb(b, o + 46, 101) in let z47 = fr_sb(b, o + 47, 100) in let z48 = fr_sb(b, o + 48, 32) in let z49 = fr_sb(b, o + 49, 116) in let z50 = fr_sb(b, o + 50, 111) in let z51 = fr_sb(b, o + 51, 32) in let z52 = fr_sb(b, o + 52, 119) in let z53 = fr_sb(b, o + 53, 114) in let z54 = fr_sb(b, o + 54, 105) in let z55 = fr_sb(b, o + 55, 116) in let z56 = fr_sb(b, o + 56, 101) in let z57 = fr_sb(b, o + 57, 32) in let z58 = fr_sb(b, o + 58, 102) in let z59 = fr_sb(b, o + 59, 111) in let z60 = fr_sb(b, o + 60, 114) in let z61 = fr_sb(b, o + 61, 101) in let z62 = fr_sb(b, o + 62, 110) in let z63 = fr_sb(b, o + 63, 115) in let z64 = fr_sb(b, o + 64, 105) in let z65 = fr_sb(b, o + 65, 99) in let z66 = fr_sb(b, o + 66, 32) in let z67 = fr_sb(b, o + 67, 115) in let z68 = fr_sb(b, o + 68, 116) in let z69 = fr_sb(b, o + 69, 97) in let z70 = fr_sb(b, o + 70, 116) in let z71 = fr_sb(b, o + 71, 101) in let z72 = fr_sb(b, o + 72, 34) in let z73 = fr_sb(b, o + 73, 125) in let z74 = fr_sb(b, o + 74, 10) in let z75 = fr_sb(b, o + 75, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59 + z60 + z61 + z62 + z63 + z64 + z65 + z66 + z67 + z68 + z69 + z70 + z71 + z72 + z73 + z74 + z75) & 0;

effect(mmap) fn p_s_null(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 110) in let z1 = fr_sb(b, o + 1, 117) in let z2 = fr_sb(b, o + 2, 108) in let z3 = fr_sb(b, o + 3, 108) in let z4 = fr_sb(b, o + 4, 0) in (z0 + z1 + z2 + z3 + z4) & 0;

effect(mmap) fn p_s_ok_pfx(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 110) in let z13 = fr_sb(b, o + 13, 111) in let z14 = fr_sb(b, o + 14, 100) in let z15 = fr_sb(b, o + 15, 101) in let z16 = fr_sb(b, o + 16, 34) in let z17 = fr_sb(b, o + 17, 58) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;

effect(mmap) fn p_s_bid_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 98) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 95) in let z8 = fr_sb(b, o + 8, 105) in let z9 = fr_sb(b, o + 9, 100) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

effect(mmap) fn p_s_state_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 97) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 34) in let z9 = fr_sb(b, o + 9, 58) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn p_s_lat_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 108) in let z3 = fr_sb(b, o + 3, 97) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 34) in let z9 = fr_sb(b, o + 9, 58) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn p_s_pend_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 112) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 110) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 110) in let z8 = fr_sb(b, o + 8, 103) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 91) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn p_s_end_arr(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 93) in let z1 = fr_sb(b, o + 1, 125) in let z2 = fr_sb(b, o + 2, 10) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

effect(mmap) fn p_s_shut_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 111) in let z24 = fr_sb(b, o + 24, 114) in let z25 = fr_sb(b, o + 25, 100) in let z26 = fr_sb(b, o + 26, 101) in let z27 = fr_sb(b, o + 27, 114) in let z28 = fr_sb(b, o + 28, 108) in let z29 = fr_sb(b, o + 29, 121) in let z30 = fr_sb(b, o + 30, 95) in let z31 = fr_sb(b, o + 31, 115) in let z32 = fr_sb(b, o + 32, 104) in let z33 = fr_sb(b, o + 33, 117) in let z34 = fr_sb(b, o + 34, 116) in let z35 = fr_sb(b, o + 35, 100) in let z36 = fr_sb(b, o + 36, 111) in let z37 = fr_sb(b, o + 37, 119) in let z38 = fr_sb(b, o + 38, 110) in let z39 = fr_sb(b, o + 39, 95) in let z40 = fr_sb(b, o + 40, 109) in let z41 = fr_sb(b, o + 41, 97) in let z42 = fr_sb(b, o + 42, 114) in let z43 = fr_sb(b, o + 43, 107) in let z44 = fr_sb(b, o + 44, 101) in let z45 = fr_sb(b, o + 45, 100) in let z46 = fr_sb(b, o + 46, 34) in let z47 = fr_sb(b, o + 47, 44) in let z48 = fr_sb(b, o + 48, 34) in let z49 = fr_sb(b, o + 49, 110) in let z50 = fr_sb(b, o + 50, 111) in let z51 = fr_sb(b, o + 51, 100) in let z52 = fr_sb(b, o + 52, 101) in let z53 = fr_sb(b, o + 53, 34) in let z54 = fr_sb(b, o + 54, 58) in let z55 = fr_sb(b, o + 55, 34) in let z56 = fr_sb(b, o + 56, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56) & 0;

effect(mmap) fn p_s_ts_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 109) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 115) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 97) in let z10 = fr_sb(b, o + 10, 109) in let z11 = fr_sb(b, o + 11, 112) in let z12 = fr_sb(b, o + 12, 95) in let z13 = fr_sb(b, o + 13, 117) in let z14 = fr_sb(b, o + 14, 116) in let z15 = fr_sb(b, o + 15, 99) in let z16 = fr_sb(b, o + 16, 34) in let z17 = fr_sb(b, o + 17, 58) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;

effect(mmap) fn p_s_end_str(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 125) in let z2 = fr_sb(b, o + 2, 10) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

effect(mmap) fn p_s_snap_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 115) in let z24 = fr_sb(b, o + 24, 110) in let z25 = fr_sb(b, o + 25, 97) in let z26 = fr_sb(b, o + 26, 112) in let z27 = fr_sb(b, o + 27, 115) in let z28 = fr_sb(b, o + 28, 104) in let z29 = fr_sb(b, o + 29, 111) in let z30 = fr_sb(b, o + 30, 116) in let z31 = fr_sb(b, o + 31, 95) in let z32 = fr_sb(b, o + 32, 115) in let z33 = fr_sb(b, o + 33, 97) in let z34 = fr_sb(b, o + 34, 118) in let z35 = fr_sb(b, o + 35, 101) in let z36 = fr_sb(b, o + 36, 100) in let z37 = fr_sb(b, o + 37, 34) in let z38 = fr_sb(b, o + 38, 44) in let z39 = fr_sb(b, o + 39, 34) in let z40 = fr_sb(b, o + 40, 110) in let z41 = fr_sb(b, o + 41, 111) in let z42 = fr_sb(b, o + 42, 100) in let z43 = fr_sb(b, o + 43, 101) in let z44 = fr_sb(b, o + 44, 34) in let z45 = fr_sb(b, o + 45, 58) in let z46 = fr_sb(b, o + 46, 34) in let z47 = fr_sb(b, o + 47, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47) & 0;

effect(mmap) fn p_s_init_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 105) in let z24 = fr_sb(b, o + 24, 110) in let z25 = fr_sb(b, o + 25, 105) in let z26 = fr_sb(b, o + 26, 116) in let z27 = fr_sb(b, o + 27, 105) in let z28 = fr_sb(b, o + 28, 97) in let z29 = fr_sb(b, o + 29, 108) in let z30 = fr_sb(b, o + 30, 105) in let z31 = fr_sb(b, o + 31, 122) in let z32 = fr_sb(b, o + 32, 101) in let z33 = fr_sb(b, o + 33, 100) in let z34 = fr_sb(b, o + 34, 34) in let z35 = fr_sb(b, o + 35, 125) in let z36 = fr_sb(b, o + 36, 10) in let z37 = fr_sb(b, o + 37, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37) & 0;

effect(mmap) fn p_s_same_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 115) in let z24 = fr_sb(b, o + 24, 97) in let z25 = fr_sb(b, o + 25, 109) in let z26 = fr_sb(b, o + 26, 101) in let z27 = fr_sb(b, o + 27, 95) in let z28 = fr_sb(b, o + 28, 98) in let z29 = fr_sb(b, o + 29, 111) in let z30 = fr_sb(b, o + 30, 111) in let z31 = fr_sb(b, o + 31, 116) in let z32 = fr_sb(b, o + 32, 34) in let z33 = fr_sb(b, o + 33, 125) in let z34 = fr_sb(b, o + 34, 10) in let z35 = fr_sb(b, o + 35, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35) & 0;

effect(mmap) fn p_s_rep_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 114) in let z24 = fr_sb(b, o + 24, 101) in let z25 = fr_sb(b, o + 25, 112) in let z26 = fr_sb(b, o + 26, 111) in let z27 = fr_sb(b, o + 27, 114) in let z28 = fr_sb(b, o + 28, 116) in let z29 = fr_sb(b, o + 29, 95) in let z30 = fr_sb(b, o + 30, 99) in let z31 = fr_sb(b, o + 31, 114) in let z32 = fr_sb(b, o + 32, 101) in let z33 = fr_sb(b, o + 33, 97) in let z34 = fr_sb(b, o + 34, 116) in let z35 = fr_sb(b, o + 35, 101) in let z36 = fr_sb(b, o + 36, 100) in let z37 = fr_sb(b, o + 37, 34) in let z38 = fr_sb(b, o + 38, 44) in let z39 = fr_sb(b, o + 39, 34) in let z40 = fr_sb(b, o + 40, 112) in let z41 = fr_sb(b, o + 41, 114) in let z42 = fr_sb(b, o + 42, 101) in let z43 = fr_sb(b, o + 43, 118) in let z44 = fr_sb(b, o + 44, 105) in let z45 = fr_sb(b, o + 45, 111) in let z46 = fr_sb(b, o + 46, 117) in let z47 = fr_sb(b, o + 47, 115) in let z48 = fr_sb(b, o + 48, 95) in let z49 = fr_sb(b, o + 49, 98) in let z50 = fr_sb(b, o + 50, 111) in let z51 = fr_sb(b, o + 51, 111) in let z52 = fr_sb(b, o + 52, 116) in let z53 = fr_sb(b, o + 53, 95) in let z54 = fr_sb(b, o + 54, 105) in let z55 = fr_sb(b, o + 55, 100) in let z56 = fr_sb(b, o + 56, 34) in let z57 = fr_sb(b, o + 57, 58) in let z58 = fr_sb(b, o + 58, 34) in let z59 = fr_sb(b, o + 59, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59) & 0;

effect(mmap) fn p_s_cur_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 99) in let z4 = fr_sb(b, o + 4, 117) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 114) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 110) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 95) in let z11 = fr_sb(b, o + 11, 98) in let z12 = fr_sb(b, o + 12, 111) in let z13 = fr_sb(b, o + 13, 111) in let z14 = fr_sb(b, o + 14, 116) in let z15 = fr_sb(b, o + 15, 95) in let z16 = fr_sb(b, o + 16, 105) in let z17 = fr_sb(b, o + 17, 100) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;

effect(mmap) fn p_s_lbid_key(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 108) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 95) in let z6 = fr_sb(b, o + 6, 98) in let z7 = fr_sb(b, o + 7, 111) in let z8 = fr_sb(b, o + 8, 111) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 95) in let z11 = fr_sb(b, o + 11, 105) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 34) in let z14 = fr_sb(b, o + 14, 58) in let z15 = fr_sb(b, o + 15, 34) in let z16 = fr_sb(b, o + 16, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16) & 0;

effect(mmap) fn p_s_shut_body1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 98) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 95) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 100) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn p_s_shut_body2(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 110) in let z6 = fr_sb(b, o + 6, 100) in let z7 = fr_sb(b, o + 7, 34) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 111) in let z11 = fr_sb(b, o + 11, 114) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 108) in let z16 = fr_sb(b, o + 16, 121) in let z17 = fr_sb(b, o + 17, 95) in let z18 = fr_sb(b, o + 18, 115) in let z19 = fr_sb(b, o + 19, 104) in let z20 = fr_sb(b, o + 20, 117) in let z21 = fr_sb(b, o + 21, 116) in let z22 = fr_sb(b, o + 22, 100) in let z23 = fr_sb(b, o + 23, 111) in let z24 = fr_sb(b, o + 24, 119) in let z25 = fr_sb(b, o + 25, 110) in let z26 = fr_sb(b, o + 26, 34) in let z27 = fr_sb(b, o + 27, 44) in let z28 = fr_sb(b, o + 28, 34) in let z29 = fr_sb(b, o + 29, 110) in let z30 = fr_sb(b, o + 30, 111) in let z31 = fr_sb(b, o + 31, 100) in let z32 = fr_sb(b, o + 32, 101) in let z33 = fr_sb(b, o + 33, 34) in let z34 = fr_sb(b, o + 34, 58) in let z35 = fr_sb(b, o + 35, 34) in let z36 = fr_sb(b, o + 36, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36) & 0;

effect(mmap) fn p_s_shut_body3(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 104) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 109) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 118) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 115) in let z14 = fr_sb(b, o + 14, 105) in let z15 = fr_sb(b, o + 15, 111) in let z16 = fr_sb(b, o + 16, 110) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 49) in let z20 = fr_sb(b, o + 20, 44) in let z21 = fr_sb(b, o + 21, 34) in let z22 = fr_sb(b, o + 22, 116) in let z23 = fr_sb(b, o + 23, 105) in let z24 = fr_sb(b, o + 24, 109) in let z25 = fr_sb(b, o + 25, 101) in let z26 = fr_sb(b, o + 26, 115) in let z27 = fr_sb(b, o + 27, 116) in let z28 = fr_sb(b, o + 28, 97) in let z29 = fr_sb(b, o + 29, 109) in let z30 = fr_sb(b, o + 30, 112) in let z31 = fr_sb(b, o + 31, 95) in let z32 = fr_sb(b, o + 32, 117) in let z33 = fr_sb(b, o + 33, 116) in let z34 = fr_sb(b, o + 34, 99) in let z35 = fr_sb(b, o + 35, 34) in let z36 = fr_sb(b, o + 36, 58) in let z37 = fr_sb(b, o + 37, 34) in let z38 = fr_sb(b, o + 38, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38) & 0;

effect(mmap) fn p_s_bs_body1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 105) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 97) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 105) in let z10 = fr_sb(b, o + 10, 122) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 95) in let z14 = fr_sb(b, o + 14, 97) in let z15 = fr_sb(b, o + 15, 116) in let z16 = fr_sb(b, o + 16, 95) in let z17 = fr_sb(b, o + 17, 117) in let z18 = fr_sb(b, o + 18, 116) in let z19 = fr_sb(b, o + 19, 99) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23) & 0;

effect(mmap) fn p_s_bs_body2(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 108) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 115) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 95) in let z8 = fr_sb(b, o + 8, 98) in let z9 = fr_sb(b, o + 9, 111) in let z10 = fr_sb(b, o + 10, 111) in let z11 = fr_sb(b, o + 11, 116) in let z12 = fr_sb(b, o + 12, 95) in let z13 = fr_sb(b, o + 13, 105) in let z14 = fr_sb(b, o + 14, 100) in let z15 = fr_sb(b, o + 15, 34) in let z16 = fr_sb(b, o + 16, 58) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;

effect(mmap) fn p_s_bs_body3(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 34) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn p_s_bs_body4(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 104) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 109) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 118) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 115) in let z14 = fr_sb(b, o + 14, 105) in let z15 = fr_sb(b, o + 15, 111) in let z16 = fr_sb(b, o + 16, 110) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 49) in let z20 = fr_sb(b, o + 20, 125) in let z21 = fr_sb(b, o + 21, 10) in let z22 = fr_sb(b, o + 22, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0;

effect(mmap) fn p_s_rb_pfx(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 114) in let z2 = fr_sb(b, o + 2, 101) in let z3 = fr_sb(b, o + 3, 98) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 45) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

effect(mmap) fn p_s_snap1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 98) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 95) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 100) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn p_s_snap2(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 115) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 91) in let z12 = fr_sb(b, o + 12, 93) in let z13 = fr_sb(b, o + 13, 44) in let z14 = fr_sb(b, o + 14, 34) in let z15 = fr_sb(b, o + 15, 102) in let z16 = fr_sb(b, o + 16, 97) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 108) in let z19 = fr_sb(b, o + 19, 101) in let z20 = fr_sb(b, o + 20, 100) in let z21 = fr_sb(b, o + 21, 95) in let z22 = fr_sb(b, o + 22, 117) in let z23 = fr_sb(b, o + 23, 110) in let z24 = fr_sb(b, o + 24, 105) in let z25 = fr_sb(b, o + 25, 116) in let z26 = fr_sb(b, o + 26, 115) in let z27 = fr_sb(b, o + 27, 34) in let z28 = fr_sb(b, o + 28, 58) in let z29 = fr_sb(b, o + 29, 91) in let z30 = fr_sb(b, o + 30, 93) in let z31 = fr_sb(b, o + 31, 44) in let z32 = fr_sb(b, o + 32, 34) in let z33 = fr_sb(b, o + 33, 107) in let z34 = fr_sb(b, o + 34, 101) in let z35 = fr_sb(b, o + 35, 114) in let z36 = fr_sb(b, o + 36, 110) in let z37 = fr_sb(b, o + 37, 101) in let z38 = fr_sb(b, o + 38, 108) in let z39 = fr_sb(b, o + 39, 95) in let z40 = fr_sb(b, o + 40, 99) in let z41 = fr_sb(b, o + 41, 114) in let z42 = fr_sb(b, o + 42, 105) in let z43 = fr_sb(b, o + 43, 116) in let z44 = fr_sb(b, o + 44, 105) in let z45 = fr_sb(b, o + 45, 99) in let z46 = fr_sb(b, o + 46, 97) in let z47 = fr_sb(b, o + 47, 108) in let z48 = fr_sb(b, o + 48, 34) in let z49 = fr_sb(b, o + 49, 58) in let z50 = fr_sb(b, o + 50, 91) in let z51 = fr_sb(b, o + 51, 93) in let z52 = fr_sb(b, o + 52, 44) in let z53 = fr_sb(b, o + 53, 34) in let z54 = fr_sb(b, o + 54, 108) in let z55 = fr_sb(b, o + 55, 111) in let z56 = fr_sb(b, o + 56, 97) in let z57 = fr_sb(b, o + 57, 100) in let z58 = fr_sb(b, o + 58, 34) in let z59 = fr_sb(b, o + 59, 58) in let z60 = fr_sb(b, o + 60, 91) in let z61 = fr_sb(b, o + 61, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59 + z60 + z61) & 0;

effect(mmap) fn p_s_snap3(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 93) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 109) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 109) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 121) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 123) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 77) in let z14 = fr_sb(b, o + 14, 101) in let z15 = fr_sb(b, o + 15, 109) in let z16 = fr_sb(b, o + 16, 65) in let z17 = fr_sb(b, o + 17, 118) in let z18 = fr_sb(b, o + 18, 97) in let z19 = fr_sb(b, o + 19, 105) in let z20 = fr_sb(b, o + 20, 108) in let z21 = fr_sb(b, o + 21, 97) in let z22 = fr_sb(b, o + 22, 98) in let z23 = fr_sb(b, o + 23, 108) in let z24 = fr_sb(b, o + 24, 101) in let z25 = fr_sb(b, o + 25, 34) in let z26 = fr_sb(b, o + 26, 58) in let z27 = fr_sb(b, o + 27, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27) & 0;

effect(mmap) fn p_s_snap4(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 77) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 109) in let z5 = fr_sb(b, o + 5, 84) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 108) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn p_s_snap5(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 83) in let z3 = fr_sb(b, o + 3, 119) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 70) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn p_s_snap6(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 83) in let z3 = fr_sb(b, o + 3, 119) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 84) in let z7 = fr_sb(b, o + 7, 111) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 97) in let z10 = fr_sb(b, o + 10, 108) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 58) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

effect(mmap) fn p_s_snap7(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 125) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 34) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn p_s_snap8(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 115) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 114) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 58) in let z13 = fr_sb(b, o + 13, 123) in let z14 = fr_sb(b, o + 14, 125) in let z15 = fr_sb(b, o + 15, 44) in let z16 = fr_sb(b, o + 16, 34) in let z17 = fr_sb(b, o + 17, 114) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 111) in let z20 = fr_sb(b, o + 20, 116) in let z21 = fr_sb(b, o + 21, 95) in let z22 = fr_sb(b, o + 22, 102) in let z23 = fr_sb(b, o + 23, 115) in let z24 = fr_sb(b, o + 24, 34) in let z25 = fr_sb(b, o + 25, 58) in let z26 = fr_sb(b, o + 26, 123) in let z27 = fr_sb(b, o + 27, 125) in let z28 = fr_sb(b, o + 28, 44) in let z29 = fr_sb(b, o + 29, 34) in let z30 = fr_sb(b, o + 30, 115) in let z31 = fr_sb(b, o + 31, 99) in let z32 = fr_sb(b, o + 32, 104) in let z33 = fr_sb(b, o + 33, 101) in let z34 = fr_sb(b, o + 34, 109) in let z35 = fr_sb(b, o + 35, 97) in let z36 = fr_sb(b, o + 36, 95) in let z37 = fr_sb(b, o + 37, 118) in let z38 = fr_sb(b, o + 38, 101) in let z39 = fr_sb(b, o + 39, 114) in let z40 = fr_sb(b, o + 40, 115) in let z41 = fr_sb(b, o + 41, 105) in let z42 = fr_sb(b, o + 42, 111) in let z43 = fr_sb(b, o + 43, 110) in let z44 = fr_sb(b, o + 44, 34) in let z45 = fr_sb(b, o + 45, 58) in let z46 = fr_sb(b, o + 46, 49) in let z47 = fr_sb(b, o + 47, 44) in let z48 = fr_sb(b, o + 48, 34) in let z49 = fr_sb(b, o + 49, 116) in let z50 = fr_sb(b, o + 50, 105) in let z51 = fr_sb(b, o + 51, 109) in let z52 = fr_sb(b, o + 52, 101) in let z53 = fr_sb(b, o + 53, 115) in let z54 = fr_sb(b, o + 54, 116) in let z55 = fr_sb(b, o + 55, 97) in let z56 = fr_sb(b, o + 56, 109) in let z57 = fr_sb(b, o + 57, 112) in let z58 = fr_sb(b, o + 58, 95) in let z59 = fr_sb(b, o + 59, 117) in let z60 = fr_sb(b, o + 60, 116) in let z61 = fr_sb(b, o + 61, 99) in let z62 = fr_sb(b, o + 62, 34) in let z63 = fr_sb(b, o + 63, 58) in let z64 = fr_sb(b, o + 64, 34) in let z65 = fr_sb(b, o + 65, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59 + z60 + z61 + z62 + z63 + z64 + z65) & 0;

effect(mmap) fn p_s_snap9(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 95) in let z7 = fr_sb(b, o + 7, 99) in let z8 = fr_sb(b, o + 8, 112) in let z9 = fr_sb(b, o + 9, 117) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 91) in let z13 = fr_sb(b, o + 13, 93) in let z14 = fr_sb(b, o + 14, 44) in let z15 = fr_sb(b, o + 15, 34) in let z16 = fr_sb(b, o + 16, 116) in let z17 = fr_sb(b, o + 17, 111) in let z18 = fr_sb(b, o + 18, 112) in let z19 = fr_sb(b, o + 19, 95) in let z20 = fr_sb(b, o + 20, 109) in let z21 = fr_sb(b, o + 21, 101) in let z22 = fr_sb(b, o + 22, 109) in let z23 = fr_sb(b, o + 23, 111) in let z24 = fr_sb(b, o + 24, 114) in let z25 = fr_sb(b, o + 25, 121) in let z26 = fr_sb(b, o + 26, 34) in let z27 = fr_sb(b, o + 27, 58) in let z28 = fr_sb(b, o + 28, 91) in let z29 = fr_sb(b, o + 29, 93) in let z30 = fr_sb(b, o + 30, 44) in let z31 = fr_sb(b, o + 31, 34) in let z32 = fr_sb(b, o + 32, 117) in let z33 = fr_sb(b, o + 33, 112) in let z34 = fr_sb(b, o + 34, 116) in let z35 = fr_sb(b, o + 35, 105) in let z36 = fr_sb(b, o + 36, 109) in let z37 = fr_sb(b, o + 37, 101) in let z38 = fr_sb(b, o + 38, 95) in let z39 = fr_sb(b, o + 39, 115) in let z40 = fr_sb(b, o + 40, 101) in let z41 = fr_sb(b, o + 41, 99) in let z42 = fr_sb(b, o + 42, 111) in let z43 = fr_sb(b, o + 43, 110) in let z44 = fr_sb(b, o + 44, 100) in let z45 = fr_sb(b, o + 45, 115) in let z46 = fr_sb(b, o + 46, 34) in let z47 = fr_sb(b, o + 47, 58) in let z48 = fr_sb(b, o + 48, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48) & 0;

effect(mmap) fn p_s_snap10(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 125) in let z1 = fr_sb(b, o + 1, 10) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

effect(mmap) fn p_s_rep1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 99) in let z3 = fr_sb(b, o + 3, 117) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 110) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 98) in let z11 = fr_sb(b, o + 11, 111) in let z12 = fr_sb(b, o + 12, 111) in let z13 = fr_sb(b, o + 13, 116) in let z14 = fr_sb(b, o + 14, 95) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 100) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 34) in let z20 = fr_sb(b, o + 20, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20) & 0;

effect(mmap) fn p_s_rep2(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 100) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 99) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 100) in let z11 = fr_sb(b, o + 11, 95) in let z12 = fr_sb(b, o + 12, 97) in let z13 = fr_sb(b, o + 13, 116) in let z14 = fr_sb(b, o + 14, 95) in let z15 = fr_sb(b, o + 15, 117) in let z16 = fr_sb(b, o + 16, 116) in let z17 = fr_sb(b, o + 17, 99) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;

effect(mmap) fn p_s_rep3(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 34) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

effect(mmap) fn p_s_rep4(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 118) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 111) in let z9 = fr_sb(b, o + 9, 117) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 95) in let z12 = fr_sb(b, o + 12, 98) in let z13 = fr_sb(b, o + 13, 111) in let z14 = fr_sb(b, o + 14, 111) in let z15 = fr_sb(b, o + 15, 116) in let z16 = fr_sb(b, o + 16, 95) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 100) in let z19 = fr_sb(b, o + 19, 34) in let z20 = fr_sb(b, o + 20, 58) in let z21 = fr_sb(b, o + 21, 34) in let z22 = fr_sb(b, o + 22, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0;

effect(mmap) fn p_s_rep5(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 104) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 109) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 118) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 115) in let z14 = fr_sb(b, o + 14, 105) in let z15 = fr_sb(b, o + 15, 111) in let z16 = fr_sb(b, o + 16, 110) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 49) in let z20 = fr_sb(b, o + 20, 125) in let z21 = fr_sb(b, o + 21, 10) in let z22 = fr_sb(b, o + 22, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0;

effect(mmap)
fn fr_init_pool(b:int) -> int =
  let q0 = p_def_root(b, 122880) in
  let q1 = p_proc_boot(b, 122928) in
  let q2 = p_proc_up(b, 122976) in
  let q3 = p_proc_load(b, 123008) in
  let q4 = p_proc_mem(b, 123040) in
  let q5 = p_proc_pcpu(b, 123072) in
  let q6 = p_proc_pmem(b, 123104) in
  let q7 = p_proc_pio(b, 123136) in
  let q8 = p_a_selftest(b, 123168) in
  let q9 = p_a_status(b, 123192) in
  let q10 = p_a_snap(b, 123208) in
  let q11 = p_a_init(b, 123224) in
  let q12 = p_a_boot(b, 123240) in
  let q13 = p_a_shut(b, 123264) in
  let q14 = p_f_node(b, 123288) in
  let q15 = p_f_root(b, 123304) in
  let q16 = p_s_boot_state(b, 123320) in
  let q17 = p_s_latest(b, 123352) in
  let q18 = p_s_history(b, 123376) in
  let q19 = p_s_pending(b, 123400) in
  let q20 = p_s_shut_file(b, 123424) in
  let q21 = p_s_tmp_sfx(b, 123464) in
  let q22 = p_s_unk(b, 123480) in
  let q23 = p_s_json_ext(b, 123496) in
  let q24 = p_s_mt(b, 123512) in
  let q25 = p_s_ma(b, 123528) in
  let q26 = p_s_st(b, 123552) in
  let q27 = p_s_sf(b, 123568) in
  let q28 = p_s_n_de(b, 123584) in
  let q29 = p_s_n_fn(b, 123592) in
  let q30 = p_s_n_ru1(b, 123600) in
  let q31 = p_s_n_ru2(b, 123608) in
  let q32 = p_s_st_ok(b, 123616) in
  let q33 = p_s_err_arg(b, 123664) in
  let q34 = p_s_err_io(b, 123776) in
  let q35 = p_s_null(b, 123872) in
  let q36 = p_s_ok_pfx(b, 123888) in
  let q37 = p_s_bid_mid(b, 123920) in
  let q38 = p_s_state_mid(b, 123952) in
  let q39 = p_s_lat_mid(b, 123968) in
  let q40 = p_s_pend_mid(b, 123984) in
  let q41 = p_s_end_arr(b, 124008) in
  let q42 = p_s_shut_ok(b, 124016) in
  let q43 = p_s_ts_mid(b, 124088) in
  let q44 = p_s_end_str(b, 124120) in
  let q45 = p_s_snap_ok(b, 124128) in
  let q46 = p_s_init_ok(b, 124192) in
  let q47 = p_s_same_ok(b, 124240) in
  let q48 = p_s_rep_ok(b, 124288) in
  let q49 = p_s_cur_mid(b, 124360) in
  let q50 = p_s_lbid_key(b, 124392) in
  let q51 = p_s_shut_body1(b, 124488) in
  let q52 = p_s_shut_body2(b, 124512) in
  let q53 = p_s_shut_body3(b, 124560) in
  let q54 = p_s_bs_body1(b, 124616) in
  let q55 = p_s_bs_body2(b, 124648) in
  let q56 = p_s_bs_body3(b, 124680) in
  let q57 = p_s_bs_body4(b, 124704) in
  let q58 = p_s_rb_pfx(b, 124816) in
  let q59 = p_s_snap1(b, 124832) in
  let q60 = p_s_snap2(b, 124856) in
  let q61 = p_s_snap3(b, 124928) in
  let q62 = p_s_snap4(b, 124968) in
  let q63 = p_s_snap5(b, 124992) in
  let q64 = p_s_snap6(b, 125016) in
  let q65 = p_s_snap7(b, 125040) in
  let q66 = p_s_snap8(b, 125064) in
  let q67 = p_s_snap9(b, 125144) in
  let q68 = p_s_snap10(b, 125208) in
  let q69 = p_s_rep1(b, 125224) in
  let q70 = p_s_rep2(b, 125256) in
  let q71 = p_s_rep3(b, 125288) in
  let q72 = p_s_rep4(b, 125312) in
  let q73 = p_s_rep5(b, 125344) in
  (q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8 + q9 + q10 + q11 + q12 + q13 + q14 + q15 + q16 + q17 + q18 + q19 + q20 + q21 + q22 + q23 + q24 + q25 + q26 + q27 + q28 + q29 + q30 + q31 + q32 + q33 + q34 + q35 + q36 + q37 + q38 + q39 + q40 + q41 + q42 + q43 + q44 + q45 + q46 + q47 + q48 + q49 + q50 + q51 + q52 + q53 + q54 + q55 + q56 + q57 + q58 + q59 + q60 + q61 + q62 + q63 + q64 + q65 + q66 + q67 + q68 + q69 + q70 + q71 + q72 + q73) & 0;

effect(mmap, openat, read, write, close, time, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let ip = fr_init_pool(b) in
  let b0 = b + (ip & 0) in
  let argc = cli_argc() in
  let dr = fr_append_cstr(b0, 512, 0, 122880, 500) in
  argc == 2 ? (
    let a1 = fr_copy_argv(b0, 1, 0, 128) in
    fr_cstr_eq(b0, 0, 123168, 64) == 1 ?
      fr_selftest(b0) + ((dr + a1) & 0) :
      fr_emit_cstr(b0, 123664, 1) + ((dr + a1) & 0)
  ) : (
    (argc == 4 || argc == 6) ? (
      let a1 = fr_copy_argv(b0, 1, 0, 128) in
      let f1 = fr_copy_argv(b0, 2, 1536, 64) in
      let v1 = fr_copy_argv(b0, 3, 256, 128) in
      let f1_ok = fr_cstr_eq(b0, 1536, 123288, 32) == 1 && fr_node_valid(b0, 256) == 1 in
      let f2_ok = argc == 4 ? 1 : (
        let f2 = fr_copy_argv(b0, 4, 2048, 64) in
        let v2 = fr_copy_argv(b0, 5, 512, 500) in
        fr_cstr_eq(b0, 2048, 123304, 32) == 1 && fr_path_safe(b0, 512, 500) == 1 ? 1 + ((f2 + v2) & 0) : 0 + ((f2 + v2) & 0)
      ) in
      (!f1_ok || f2_ok == 0) ? fr_emit_cstr(b0, 123664, 1) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 123192, 32) == 1 ? fr_cmd_status(b0) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 123208, 32) == 1 ? fr_cmd_snapshot(b0) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 123224, 32) == 1 ? fr_cmd_initialize(b0) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 123240, 32) == 1 ? fr_cmd_boot_report(b0) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 123264, 32) == 1 ? fr_cmd_shutdown_marker(b0) + ((dr + a1 + f1 + v1) & 0) :
        fr_emit_cstr(b0, 123664, 1) + ((dr + a1 + f1 + v1) & 0))))))
    ) : fr_emit_cstr(b0, 123664, 1) + (dr & 0)
  );
