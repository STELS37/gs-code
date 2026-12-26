// Pure-GS zero-libc replacement for /opt/server-guard/linux/forensics.py
// Location: tools/gs-fleet-monitor/forensics.gs (outside std/ moratorium).
// Exact CLI & full latest.json schema parity:
//   boot_id, cpu_count, errors, failed_units, kernel_critical, load, memory,
//   node, pressure, root_fs, schema_version, timestamp_utc, top_cpu,
//   top_memory, uptime_seconds.
// Single fixed 256 KiB mmap arena, zero heap, zero libc, atomic 0600 fsync+rename.

// Arena layout (262144 B):
//   0..255: arg1 (action)          256..511: node
//   512..1023: root path           1024..1535: root_parent
//   1536..2047: path_a             2048..2559: path_b (tmp)
//   2560..2815: boot_id            2816..3071: old_boot_id
//   3072..3327: iso_utc            3328..3583: stamp
//   3584..4095: scalar regs, pipe fds (3800), argv[] (3856), envp[] (3952), ts (3840), status (3816)
//   4096..8191: small /proc buf    8192..16383: /proc/meminfo & /proc/stat
//   16384..24575: boot-state.json  24576..57343: latest.json (status read)
//   57344..73727: getdents64 buf   73728..106495: cmd stdout capture (32 KiB)
//   106496..245759: output JSON    245760..262143: string pool
import "std/slice.gs";
import "std/codec_json.gs";

/// Read a single byte from the working memory buffer at offset.
effect(mmap) fn fr_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Write a single byte into the working memory buffer at offset.
effect(mmap) fn fr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Read a little-endian 16-bit integer from memory at offset.
effect(mmap) fn fr_rd16(b:int, o:int) -> int = fr_gb(b, o) | (fr_gb(b, o + 1) << 8);

/// Read a little-endian 32-bit integer from memory at offset.
effect(mmap) fn fr_rd32(b:int, o:int) -> int =
  fr_gb(b, o) | (fr_gb(b, o + 1) << 8) | (fr_gb(b, o + 2) << 16) | (fr_gb(b, o + 3) << 24);

/// Write a little-endian 64-bit integer into memory at offset.
effect(mmap) fn fr_wr64(b:int, o:int, v:int) -> int =
  let z0 = fr_sb(b, o, v & 255) in let z1 = fr_sb(b, o + 1, (v >> 8) & 255) in let z2 = fr_sb(b, o + 2, (v >> 16) & 255) in let z3 = fr_sb(b, o + 3, (v >> 24) & 255) in
  let z4 = fr_sb(b, o + 4, (v >> 32) & 255) in let z5 = fr_sb(b, o + 5, (v >> 40) & 255) in let z6 = fr_sb(b, o + 6, (v >> 48) & 255) in let z7 = fr_sb(b, o + 7, (v >> 56) & 255) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Read a little-endian 64-bit integer from memory at offset.
effect(mmap) fn fr_rd64(b:int, o:int) -> int =
  fr_gb(b, o) | (fr_gb(b, o + 1) << 8) | (fr_gb(b, o + 2) << 16) | (fr_gb(b, o + 3) << 24)
  | (fr_gb(b, o + 4) << 32) | (fr_gb(b, o + 5) << 40) | (fr_gb(b, o + 6) << 48) | (fr_gb(b, o + 7) << 56);

/// Copy one byte from a CLI argument into the buffer.
effect(mmap) fn fr_copy_argv_step(b:int, i:int) -> int =
  let aidx = fr_rd64(b, 3584) in let dst = fr_rd64(b, 3592) in let cur = fr_rd64(b, 3600) in let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let c = cli_argv_byte(aidx, cur) & 255 in
    c == 0 ? (let z1 = fr_sb(b, dst + cur, 0) in let z2 = fr_wr64(b, 3608, 1) in b + ((z1 + z2) & 0)) :
             (let z1 = fr_sb(b, dst + cur, c) in let z2 = fr_wr64(b, 3600, cur + 1) in b + ((z1 + z2) & 0)));

/// Copy a NUL-terminated CLI argument by index into the buffer.
effect(mmap) fn fr_copy_argv(b:int, aidx:int, dst:int, max_len:int) -> int =
  let z0 = fr_wr64(b, 3584, aidx) in let z1 = fr_wr64(b, 3592, dst) in let z2 = fr_wr64(b, 3600, 0) in let z3 = fr_wr64(b, 3608, 0) in
  let b1 = iterate(fr_copy_argv_step, max_len, b + ((z0 + z1 + z2 + z3) & 0)) in let len = fr_rd64(b1, 3600) in let z4 = fr_sb(b1, dst + len, 0) in
  len + (z4 & 0);

effect(mmap)
/// Returns NUL-terminated string length up to max_len via std/slice.gs.
fn fr_cstr_len(b:int, src:int, max_len:int) -> int =
  max_len <= 0 ? 0 : bslice_cstr_len(b + src, max_len);

effect(mmap)
/// Compares two NUL-terminated strings up to max_len via std/slice.gs.
fn fr_cstr_eq(b:int, s1:int, s2:int, max_len:int) -> int =
  max_len <= 0 ? 0 : bslice_cstr_eq(b + s1, b + s2, max_len);

effect(mmap)
/// Copies n bytes from b+src to b+dst via std/slice.gs.
fn fr_copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  n <= 0 ? 0 : (
    let _c = bslice_copy_n(b, dst, b, src, n) in
    n + (_c & 0));

/// Append a NUL-terminated string from memory to the output buffer.
effect(mmap) fn fr_append_cstr(b:int, out:int, pos:int, src:int, max_len:int) -> int =
  let n = fr_cstr_len(b, src, max_len) in let z0 = fr_copy_bytes(b, src, out + pos, n) in let z1 = fr_sb(b, out + pos + n, 0) in
  pos + n + ((z0 + z1) & 0);

/// Append a fixed-length byte slice to the output buffer.
effect(mmap) fn fr_append_bytes(b:int, out:int, pos:int, src:int, n:int) -> int =
  let z0 = fr_copy_bytes(b, src, out + pos, n) in let z1 = fr_sb(b, out + pos + n, 0) in
  pos + n + ((z0 + z1) & 0);

/// Append a single byte to the output buffer.
effect(mmap) fn fr_append_byte(b:int, out:int, pos:int, ch:int) -> int =
  let z0 = fr_sb(b, out + pos, ch) in let z1 = fr_sb(b, out + pos + 1, 0) in
  pos + 1 + ((z0 + z1) & 0);

/// Extract one decimal digit while formatting a 64-bit integer.
effect(mmap) fn fr_u64_div_step(b:int, i:int) -> int =
  let v = fr_rd64(b, 3664) in let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let d = v % 10 in let nv = v / 10 in let cnt = fr_rd64(b, 3672) in let z0 = fr_sb(b, 3760 + cnt, 48 + d) in let z1 = fr_wr64(b, 3672, cnt + 1) in let z2 = fr_wr64(b, 3664, nv) in
    let z3 = nv == 0 ? fr_wr64(b, 3608, 1) : 0 in
    b + ((z0 + z1 + z2 + z3) & 0));

/// Emit reversed decimal digits into the output buffer.
effect(mmap) fn fr_u64_rev_step(b:int, i:int) -> int =
  let cnt = fr_rd64(b, 3672) in let dst = fr_rd64(b, 3592) in let z0 = fr_sb(b, dst + i, fr_gb(b, 3760 + (cnt - 1 - i))) in
  b + (z0 & 0);

/// Format and append an unsigned 64-bit integer to output.
effect(mmap) fn fr_append_u64(b:int, out:int, pos:int, val:int) -> int =
  val <= 0 ? fr_append_byte(b, out, pos, 48) : (
    let z0 = fr_wr64(b, 3664, val) in let z1 = fr_wr64(b, 3672, 0) in let z2 = fr_wr64(b, 3608, 0) in let b1 = iterate(fr_u64_div_step, 20, b + ((z0 + z1 + z2) & 0)) in
    let cnt = fr_rd64(b1, 3672) in let z3 = fr_wr64(b1, 3592, out + pos) in let b2 = iterate(fr_u64_rev_step, cnt, b1 + (z3 & 0)) in let z4 = fr_sb(b2, out + pos + cnt, 0) in
    pos + cnt + (z4 & 0));

/// Append a zero-padded two-digit decimal integer.
effect(mmap) fn fr_append_u2(b:int, out:int, pos:int, val:int) -> int =
  let p1 = fr_append_byte(b, out, pos, 48 + ((val / 10) % 10)) in
  fr_append_byte(b, out, p1, 48 + (val % 10));

/// Append a zero-padded four-digit decimal integer.
effect(mmap) fn fr_append_u4(b:int, out:int, pos:int, val:int) -> int =
  let p1 = fr_append_u2(b, out, pos, val / 100) in
  fr_append_u2(b, out, p1, val % 100);

/// Format a Unix timestamp as an ISO-8601 UTC string.
effect(mmap) fn fr_fmt_iso_utc(b:int, out:int, sec:int) -> int =
  let days = sec / 86400 in let rem = sec % 86400 in let hh = rem / 3600 in let mm = (rem % 3600) / 60 in let ss = rem % 60 in let z = days + 719468 in
  let era = (z >= 0 ? z : z - 146096) / 146097 in let doe = z - era * 146097 in let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in let mp = (5 * doy + 2) / 153 in let d = doy - (153 * mp + 2) / 5 + 1 in let m = mp < 10 ? mp + 3 : mp - 9 in
  let y = m <= 2 ? y0 + 1 : y0 in let p0 = fr_append_u4(b, out, 0, y) in let p1 = fr_append_byte(b, out, p0, 45) in let p2 = fr_append_u2(b, out, p1, m) in
  let p3 = fr_append_byte(b, out, p2, 45) in let p4 = fr_append_u2(b, out, p3, d) in let p5 = fr_append_byte(b, out, p4, 84) in let p6 = fr_append_u2(b, out, p5, hh) in
  let p7 = fr_append_byte(b, out, p6, 58) in let p8 = fr_append_u2(b, out, p7, mm) in let p9 = fr_append_byte(b, out, p8, 58) in let p10 = fr_append_u2(b, out, p9, ss) in
  let p11 = fr_append_byte(b, out, p10, 43) in let p12 = fr_append_u2(b, out, p11, 0) in let p13 = fr_append_byte(b, out, p12, 58) in
  fr_append_u2(b, out, p13, 0);

/// Format a Unix timestamp as a compact filename-safe stamp.
effect(mmap) fn fr_fmt_stamp(b:int, out:int, sec:int) -> int =
  let days = sec / 86400 in let rem = sec % 86400 in let hh = rem / 3600 in let mm = (rem % 3600) / 60 in let ss = rem % 60 in let z = days + 719468 in
  let era = (z >= 0 ? z : z - 146096) / 146097 in let doe = z - era * 146097 in let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in let mp = (5 * doy + 2) / 153 in let d = doy - (153 * mp + 2) / 5 + 1 in let m = mp < 10 ? mp + 3 : mp - 9 in
  let y = m <= 2 ? y0 + 1 : y0 in let p0 = fr_append_u4(b, out, 0, y) in let p1 = fr_append_u2(b, out, p0, m) in let p2 = fr_append_u2(b, out, p1, d) in
  let p3 = fr_append_byte(b, out, p2, 84) in let p4 = fr_append_u2(b, out, p3, hh) in let p5 = fr_append_u2(b, out, p4, mm) in let p6 = fr_append_u2(b, out, p5, ss) in
  let p7 = fr_append_byte(b, out, p6, 43) in let p8 = fr_append_u2(b, out, p7, 0) in
  fr_append_u2(b, out, p8, 0);

/// Return current wall-clock time in Unix seconds.
effect(mmap, time) fn fr_now_sec(b:int) -> int =
  let r = sys_clock_gettime(0, b + 3840) in
  r < 0 ? 0 : fr_rd64(b, 3840);

effect(mmap)
/// Appends one JSON-escaped byte using canonical std_json_unescaped_char_ok from std/codec_json.gs.
fn fr_append_json_esc_step(b:int, i:int) -> int =
  let src = fr_rd64(b, 3616) in let out = fr_rd64(b, 3592) in let pos = fr_rd64(b, 3632) in let c = fr_gb(b, src + i) in
  std_json_unescaped_char_ok(c) == 1 ?
    (let p1 = fr_append_byte(b, out, pos, c) in let z = fr_wr64(b, 3632, p1) in b + (z & 0)) : (
    (c == 34 || c == 92) ?
      (let p1 = fr_append_byte(b, out, pos, 92) in let p2 = fr_append_byte(b, out, p1, c) in let z = fr_wr64(b, 3632, p2) in b + (z & 0)) :
      (let p1 = fr_append_byte(b, out, pos, 32) in let z = fr_wr64(b, 3632, p1) in b + (z & 0)));

/// Append a string to output with JSON escaping.
effect(mmap) fn fr_append_json_esc(b:int, out:int, pos:int, src:int, len:int) -> int =
  len <= 0 ? pos : (
    let z0 = fr_wr64(b, 3616, src) in let z1 = fr_wr64(b, 3592, out) in let z2 = fr_wr64(b, 3632, pos) in let b1 = iterate(fr_append_json_esc_step, len, b + ((z0 + z1 + z2) & 0)) in
    fr_rd64(b1, 3632));

/// Validate one byte of a path against traversal characters.
effect(mmap) fn fr_path_safe_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in let ok = fr_rd64(b, 3640) in
  ok == 0 ? b : (
    (fr_gb(b, p + i) == 47 && fr_gb(b, p + i + 1) == 46 && fr_gb(b, p + i + 2) == 46) ?
      (let z = fr_wr64(b, 3640, 0) in b + (z & 0)) : b);

/// Check whether a filesystem path is bounded and free of traversal.
effect(mmap) fn fr_path_safe(b:int, p:int, max_len:int) -> int =
  let n = fr_cstr_len(b, p, max_len) in
  (n <= 0 || n >= max_len || fr_gb(b, p) != 47) ? 0 : (
    let z0 = fr_wr64(b, 3616, p) in let z1 = fr_wr64(b, 3640, 1) in let b1 = iterate(fr_path_safe_step, n, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3640));

/// Step back past one trailing whitespace byte.
effect(mmap) fn fr_trim_tail_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in let n = fr_rd64(b, 3624) in
  n <= 0 ? b : (
    let c = fr_gb(b, p + n - 1) in
    (c == 10 || c == 13 || c == 32 || c == 9) ?
      (let z0 = fr_sb(b, p + n - 1, 0) in let z1 = fr_wr64(b, 3624, n - 1) in b + ((z0 + z1) & 0)) : b);

/// Trim trailing whitespace from a slice in the buffer.
effect(mmap) fn fr_trim_tail(b:int, p:int, len:int) -> int =
  len <= 0 ? 0 : (
    let z0 = fr_wr64(b, 3616, p) in let z1 = fr_wr64(b, 3624, len) in let b1 = iterate(fr_trim_tail_step, len, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3624));

/// Read a file into a bounded buffer region.
effect(mmap, openat, read, close) fn fr_read_file(b:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, b + dst_off, max_len - 1) in let c = sys_close(fd + (n & 0)) in
    n < 0 ? (0 - 1) + (c & 0) : (let z = fr_sb(b, dst_off + n, 0) in n + ((c + z) & 0)));

/// Write data to a temporary file and atomically rename into place.
effect(mmap, openat, write, close) fn fr_write_atomic(b:int, dst_off:int, tmp_off:int, data_off:int, data_len:int) -> int =
  let u0 = sys_unlinkat(0 - 100, b + tmp_off, 0) in let fd = sys_openat(0 - 100, b + tmp_off, 1 | 64 | 128 | 524288 | 131072, 384) in
  fd < 0 ? (0 - 1) + (u0 & 0) : (
    let w = sys_write(fd, b + data_off, data_len) in let fm = w == data_len ? sys_fchmod(fd, 384) : (0 - 1) in let fs = fm == 0 ? sys_fsync(fd) : (0 - 1) in let cl = sys_close(fd + ((w + fm + fs) & 0)) in
    fs != 0 ? (let u1 = sys_unlinkat(0 - 100, b + tmp_off, 0) in (0 - 1) + ((cl + u1) & 0)) : (
      let rn = sys_rename(b + tmp_off, b + dst_off) in
      rn != 0 ? (let u2 = sys_unlinkat(0 - 100, b + tmp_off, 0) in (0 - 1) + ((cl + u2) & 0)) : (0 + ((cl + rn) & 0))));

// Safe subprocess capture: pipe2 + fork + dup2(wfd,1) + execve + read(rfd) + wait4
/// Perform one read iteration while capturing child stdout.
effect(mmap, read, close, proc) fn fr_read_loop_step(b:int, i:int) -> int =
  let done = fr_rd64(b, 3608) in
  done != 0 ? b : (
    let rfd = fr_rd64(b, 3656) in let got = fr_rd64(b, 3624) in let cap = fr_rd64(b, 3664) in
    got >= cap ? (let z = fr_wr64(b, 3608, 1) in b + (z & 0)) : (
      let n = sys_read(rfd, b + 73728 + got, cap - got) in
      n <= 0 ? (let z = fr_wr64(b, 3608, 1) in b + (z & 0)) :
               (let z = fr_wr64(b, 3624, got + n) in b + (z & 0))));

/// Spawn a subprocess and capture its stdout into the buffer.
effect(mmap, read, close, proc) fn fr_exec_capture(b:int, prog_off:int) -> int =
  let e0 = fr_wr64(b, 3952 + 0, b + 247232) in let e1 = fr_wr64(b, 3952 + 8, b + 247272) in let e2 = fr_wr64(b, 3952 + 16, 0) in let pr = sys_pipe2(b + 3800, 0) in
  pr < 0 ? 0 + ((e0 + e1 + e2) & 0) : (
    let rfd = fr_rd32(b, 3800) in let wfd = fr_rd32(b, 3804) in let pid = sys_fork() in
    pid < 0 ? (let c1 = sys_close(rfd) in let c2 = sys_close(wfd) in 0 + ((c1 + c2) & 0)) : (
      pid == 0 ? (
        let c1 = sys_close(rfd) in let d1 = sys_dup2(wfd, 1) in let c2 = sys_close(wfd + ((c1 + d1) & 0)) in let ex = sys_execve(b + prog_off, b + 3856, b + 3952) in let x = sys_exit(127 + ((c2 + ex) & 0)) in
        0 + (x & 0)
      ) : (
        let c1 = sys_close(wfd) in let z0 = fr_wr64(b, 3656, rfd) in let z1 = fr_wr64(b, 3624, 0) in let z2 = fr_wr64(b, 3664, 32700) in
        let z3 = fr_wr64(b, 3608, 0) in let b1 = iterate(fr_read_loop_step, 64, b + ((c1 + z0 + z1 + z2 + z3) & 0)) in let got = fr_rd64(b1, 3624) in let c2 = sys_close(rfd + (got & 0)) in
        let wt = sys_wait4(pid, b1 + 3816, 0, 0) in let z4 = fr_sb(b1, 73728 + got, 0) in
        got + ((c2 + wt + z4) & 0))));

/// Validate one character of a fleet node identifier.
effect(mmap) fn fr_node_valid_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in let ok = fr_rd64(b, 3640) in
  ok == 0 ? b : (
    let c = fr_gb(b, p + i) in let al = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 45 || c == 95 || c == 46 in
    al ? b : (let z = fr_wr64(b, 3640, 0) in b + (z & 0)));

/// Verify that a fleet node identifier contains only safe characters.
effect(mmap) fn fr_node_valid(b:int, p:int) -> int =
  let n = fr_cstr_len(b, p, 128) in
  (n <= 0 || n > 64) ? 0 : (
    let z0 = fr_wr64(b, 3616, p) in let z1 = fr_wr64(b, 3640, 1) in let b1 = iterate(fr_node_valid_step, n, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3640));

/// Validate one character of a Linux boot ID string.
effect(mmap) fn fr_bootid_valid_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in let ok = fr_rd64(b, 3640) in
  ok == 0 ? b : (
    let c = fr_gb(b, p + i) in let v = (c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102) || c == 45 in
    v ? b : (let z = fr_wr64(b, 3640, 0) in b + (z & 0)));

/// Verify that a boot ID string has valid UUID hex format.
effect(mmap) fn fr_bootid_valid(b:int, p:int) -> int =
  let n = fr_cstr_len(b, p, 128) in
  (n < 8 || n > 64) ? 0 : (
    let z0 = fr_wr64(b, 3616, p) in let z1 = fr_wr64(b, 3640, 1) in let b1 = iterate(fr_bootid_valid_step, n, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3640));

/// Compare one byte pair while matching a substring at an offset.
effect(mmap) fn fr_match_at_step(b:int, j:int) -> int =
  let p = fr_rd64(b, 3616) in let nd = fr_rd64(b, 3680) in
  fr_rd64(b, 3640) == 0 ? b : (
    fr_gb(b, p + j) == fr_gb(b, nd + j) ? b : (let z = fr_wr64(b, 3640, 0) in b + (z & 0)));

/// Scan one candidate offset while searching for a substring.
effect(mmap) fn fr_substr_step(b:int, i:int) -> int =
  fr_rd64(b, 3648) != 0 ? b : (
    let h = fr_rd64(b, 3664) in let nd = fr_rd64(b, 3680) in let nl = fr_rd64(b, 3688) in let z0 = fr_wr64(b, 3616, h + i) in let z1 = fr_wr64(b, 3640, 1) in let b1 = iterate(fr_match_at_step, nl, b + ((z0 + z1) & 0)) in
    fr_rd64(b1, 3640) == 1 ? (let z2 = fr_wr64(b1, 3648, i + 1) in b1 + (z2 & 0)) : b1);

/// Find the first occurrence of a substring within a buffer slice.
effect(mmap) fn fr_find_substr(b:int, h_off:int, h_len:int, n_off:int) -> int =
  let nl = fr_cstr_len(b, n_off, 128) in
  (nl <= 0 || h_len < nl) ? 0 : (
    let z0 = fr_wr64(b, 3664, h_off) in let z1 = fr_wr64(b, 3680, n_off) in let z2 = fr_wr64(b, 3688, nl) in let z3 = fr_wr64(b, 3648, 0) in let b1 = iterate(fr_substr_step, h_len - nl + 1, b + ((z0 + z1 + z2 + z3) & 0)) in
    fr_rd64(b1, 3648));

/// Advance past one whitespace byte.
effect(mmap) fn fr_skip_ws_step(b:int, i:int) -> int =
  fr_rd64(b, 3608) != 0 ? b : (
    let c = fr_gb(b, fr_rd64(b, 3616) + fr_rd64(b, 3600)) in
    (c == 32 || c == 9) ? (let z = fr_wr64(b, 3600, fr_rd64(b, 3600) + 1) in b + (z & 0)) :
                          (let z = fr_wr64(b, 3608, 1) in b + (z & 0)));

/// Fold one ASCII digit into a parsed unsigned integer.
effect(mmap) fn fr_parse_u64_step(b:int, i:int) -> int =
  fr_rd64(b, 3608) != 0 ? b : (
    let cur = fr_rd64(b, 3600) in let c = fr_gb(b, fr_rd64(b, 3616) + cur) in
    (c >= 48 && c <= 57) ? (
      let z0 = fr_wr64(b, 3664, fr_rd64(b, 3664) * 10 + (c - 48)) in let z1 = fr_wr64(b, 3600, cur + 1) in
      b + ((z0 + z1) & 0)
    ) : (let z = fr_wr64(b, 3608, 1) in b + (z & 0)));

/// Parse a decimal unsigned 64-bit integer from a buffer slice.
effect(mmap) fn fr_parse_u64(b:int, p:int) -> int =
  let z0 = fr_wr64(b, 3616, p) in let z1 = fr_wr64(b, 3600, 0) in let z2 = fr_wr64(b, 3608, 0) in let b1 = iterate(fr_skip_ws_step, 32, b + ((z0 + z1 + z2) & 0)) in
  let start = fr_rd64(b1, 3600) in let z3 = fr_wr64(b1, 3616, p + start) in let z4 = fr_wr64(b1, 3600, 0) in let z5 = fr_wr64(b1, 3608, 0) in
  let z6 = fr_wr64(b1, 3664, 0) in let b2 = iterate(fr_parse_u64_step, 20, b1 + ((z3 + z4 + z5 + z6) & 0)) in
  fr_rd64(b2, 3664);

// Token cursor helpers (for parsing /proc/loadavg, /proc/pressure, df, ps)
// Uses r_tok_cur (3720), r_tok_end (3728), r_tok_len (3736)
/// Skip whitespace before the next token span.
effect(mmap) fn fr_tok_skip_ws_step(b:int, i:int) -> int =
  let cur = fr_rd64(b, 3720) in let lim = fr_rd64(b, 3728) in
  cur >= lim ? b : (
    let c = fr_gb(b, cur) in
    (c == 32 || c == 9) ? (let z = fr_wr64(b, 3720, cur + 1) in b + (z & 0)) : b);

/// Advance across non-whitespace bytes of the current token.
effect(mmap) fn fr_tok_skip_nonws_step(b:int, i:int) -> int =
  let cur = fr_rd64(b, 3720) in let lim = fr_rd64(b, 3728) in
  cur >= lim ? b : (
    let c = fr_gb(b, cur) in
    (c == 32 || c == 9 || c == 10 || c == 13 || c == 0) ? b :
      (let z = fr_wr64(b, 3720, cur + 1) in b + (z & 0)));

/// Locate the start and length of the next whitespace-delimited token.
effect(mmap) fn fr_tok_next_span(b:int, cur:int, lim:int) -> int =
  let z0 = fr_wr64(b, 3720, cur) in let z1 = fr_wr64(b, 3728, lim) in let b1 = iterate(fr_tok_skip_ws_step, 64, b + ((z0 + z1) & 0)) in let st = fr_rd64(b1, 3720) in
  let b2 = iterate(fr_tok_skip_nonws_step, 128, b1) in let en = fr_rd64(b2, 3720) in let z2 = fr_wr64(b2, 3736, en - st) in
  st + (z2 & 0);

// Count CPU cores from /proc/stat ("cpu0", "cpu1", ...)
/// Count one online processor line in /proc/stat.
effect(mmap) fn fr_count_cpus_step(b:int, i:int) -> int =
  let p = fr_rd64(b, 3616) in let c0 = fr_gb(b, p + i) in
  (c0 == 10 && fr_gb(b, p + i + 1) == 99 && fr_gb(b, p + i + 2) == 112 && fr_gb(b, p + i + 3) == 117) ? (
    let d = fr_gb(b, p + i + 4) in
    (d >= 48 && d <= 57) ? (let z = fr_wr64(b, 3672, fr_rd64(b, 3672) + 1) in b + (z & 0)) : b
  ) : b;

/// Count CPU cores reported by /proc/stat.
effect(mmap) fn fr_count_cpus(b:int) -> int =
  let n = fr_read_file(b, 245872, 8192, 8192) in
  n <= 5 ? 1 : (
    let z0 = fr_wr64(b, 3616, 8192) in let z1 = fr_wr64(b, 3672, 0) in let b1 = iterate(fr_count_cpus_step, n - 5, b + ((z0 + z1) & 0)) in let cnt = fr_rd64(b1, 3672) in
    cnt <= 0 ? 1 : cnt);

// Parse /proc/loadavg -> append "l1,l2,l3"
/// Read and emit system load averages as JSON fields.
effect(mmap, openat, read, close) fn fr_append_load(b:int, out:int, pos:int) -> int =
  let n = fr_read_file(b, 245840, 4096, 256) in
  n <= 0 ? pos : (
    let lim = 4096 + n in let s1 = fr_tok_next_span(b, 4096, lim) in let l1 = fr_rd64(b, 3736) in let s2 = fr_tok_next_span(b, s1 + l1, lim) in let l2 = fr_rd64(b, 3736) in let s3 = fr_tok_next_span(b, s2 + l2, lim) in
    let l3 = fr_rd64(b, 3736) in
    (l1 <= 0 || l2 <= 0 || l3 <= 0) ? pos : (
      let p0 = fr_append_bytes(b, out, pos, s1, l1) in let p1 = fr_append_byte(b, out, p0, 44) in let p2 = fr_append_bytes(b, out, p1, s2, l2) in let p3 = fr_append_byte(b, out, p2, 44) in
      fr_append_bytes(b, out, p3, s3, l3)));

// Parse /proc/pressure/<name> line items k=v -> JSON object entries
// line_off..line_end, e.g. "some avg10=0.00 avg60=0.00 avg300=0.00 total=12345"
/// Scan one byte toward an '=' delimiter.
effect(mmap) fn fr_find_eq_step(b:int, i:int) -> int =
  fr_rd64(b, 3648) != 0 ? b : (
    fr_gb(b, fr_rd64(b, 3616) + i) == 61 ? (let z = fr_wr64(b, 3648, i + 1) in b + (z & 0)) : b);

/// Parse one pressure-stall metric line from /proc/pressure.
effect(mmap) fn fr_psi_line_step(b:int, i:int) -> int =
  let cur = fr_rd64(b, 3696) in let lim = fr_rd64(b, 3704) in
  cur >= lim ? b : (
    let st = fr_tok_next_span(b, cur, lim) in let ln = fr_rd64(b, 3736) in let nxt = fr_wr64(b, 3696, st + ln) in
    ln <= 2 ? b + (nxt & 0) : (
      let z0 = fr_wr64(b, 3616, st) in let z1 = fr_wr64(b, 3648, 0) in let b1 = iterate(fr_find_eq_step, ln, b + ((nxt + z0 + z1) & 0)) in let eq1 = fr_rd64(b1, 3648) in
      eq1 == 0 ? b1 : (
        let kl = eq1 - 1 in let voff = st + eq1 in let vl = ln - eq1 in let out = fr_rd64(b1, 3824) in let pos = fr_rd64(b1, 3632) in let first = fr_rd64(b1, 3712) in
        let p0 = first == 1 ? pos : fr_append_byte(b1, out, pos, 44) in let p1 = fr_append_byte(b1, out, p0, 34) in let p2 = fr_append_bytes(b1, out, p1, st, kl) in let p3 = fr_append_byte(b1, out, p2, 34) in
        let p4 = fr_append_byte(b1, out, p3, 58) in let p5 = fr_append_bytes(b1, out, p4, voff, vl) in let z2 = fr_wr64(b1, 3632, p5) in let z3 = fr_wr64(b1, 3712, 0) in
        b1 + ((z2 + z3) & 0))));

/// Scan one byte toward a newline delimiter.
effect(mmap) fn fr_find_nl_step(b:int, i:int) -> int =
  fr_rd64(b, 3648) != 0 ? b : (
    fr_gb(b, fr_rd64(b, 3616) + i) == 10 ? (let z = fr_wr64(b, 3648, i + 1) in b + (z & 0)) : b);

/// Format one PSI pressure metric line as a JSON object.
effect(mmap) fn fr_emit_psi_line(b:int, out:int, pos:int, st:int, ln:int) -> int =
  let bkt_st = fr_tok_next_span(b, st, st + ln) in let bkt_ln = fr_rd64(b, 3736) in
  bkt_ln <= 0 ? pos : (
    let p0 = fr_append_byte(b, out, pos, 34) in let p1 = fr_append_bytes(b, out, p0, bkt_st, bkt_ln) in let p2 = fr_append_byte(b, out, p1, 34) in let p3 = fr_append_byte(b, out, p2, 58) in
    let p4 = fr_append_byte(b, out, p3, 123) in let z0 = fr_wr64(b, 3696, bkt_st + bkt_ln) in let z1 = fr_wr64(b, 3704, st + ln) in let z2 = fr_wr64(b, 3824, out) in
    let z3 = fr_wr64(b, 3632, p4) in let z4 = fr_wr64(b, 3712, 1) in let b1 = iterate(fr_psi_line_step, 8, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    fr_append_byte(b1, out, fr_rd64(b1, 3632), 125));

/// Collect and emit CPU, memory, and I/O PSI pressure metrics.
effect(mmap, openat, read, close) fn fr_append_pressure(b:int, path_off:int, out:int, pos:int) -> int =
  let n = fr_read_file(b, path_off, 4096, 1024) in
  n <= 0 ? pos : (
    // Line 1 (some)
    let z0 = fr_wr64(b, 3616, 4096) in let z1 = fr_wr64(b, 3648, 0) in let b1 = iterate(fr_find_nl_step, n, b + ((z0 + z1) & 0)) in let nl1 = fr_rd64(b1, 3648) in
    let len1 = nl1 > 0 ? nl1 - 1 : n in let p1 = fr_emit_psi_line(b1, out, pos, 4096, len1) in
    nl1 <= 0 || nl1 >= n ? p1 : (
      let st2 = 4096 + nl1 in let rem2 = n - nl1 in let z2 = fr_wr64(b1, 3616, st2) in let z3 = fr_wr64(b1, 3648, 0) in let b2 = iterate(fr_find_nl_step, rem2, b1 + ((z2 + z3) & 0)) in let nl2 = fr_rd64(b2, 3648) in
      let len2 = nl2 > 0 ? nl2 - 1 : rem2 in
      len2 <= 2 ? p1 : (
        let p2 = fr_append_byte(b2, out, p1, 44) in
        fr_emit_psi_line(b2, out, p2, st2, len2))));

// Append /proc/uptime first float verbatim
/// Read and emit host uptime seconds from /proc/uptime.
effect(mmap, openat, read, close) fn fr_append_uptime(b:int, out:int, pos:int) -> int =
  let n = fr_read_file(b, 245824, 4096, 256) in
  n <= 0 ? fr_append_byte(b, out, pos, 48) : (
    let st = fr_tok_next_span(b, 4096, 4096 + n) in let ln = fr_rd64(b, 3736) in
    ln <= 0 ? fr_append_byte(b, out, pos, 48) : fr_append_bytes(b, out, pos, st, ln));

// Run /bin/df -B1 / and parse total, used, free, used_pct (integer.1dp)
/// Query root filesystem total and used bytes via df.
effect(mmap, read, close, proc) fn fr_read_rootfs(b:int) -> int =
  let a0 = fr_wr64(b, 3856 + 0, b + 247536) in let a1 = fr_wr64(b, 3856 + 8, b + 247544) in let a2 = fr_wr64(b, 3856 + 16, b + 247552) in let a3 = fr_wr64(b, 3856 + 24, 0) in
  let n = fr_exec_capture(b + ((a0 + a1 + a2 + a3) & 0), 247536) in
  n <= 0 ? 0 : (
    let z0 = fr_wr64(b, 3616, 73728) in let z1 = fr_wr64(b, 3648, 0) in let b1 = iterate(fr_find_nl_step, n, b + ((z0 + z1) & 0)) in let nl1 = fr_rd64(b1, 3648) in
    nl1 <= 0 || nl1 >= n ? 0 : (
      let st = 73728 + nl1 in let lim = 73728 + n in let t0 = fr_tok_next_span(b1, st, lim) in let l0 = fr_rd64(b1, 3736) in let t1 = fr_tok_next_span(b1, t0 + l0, lim) in let l1 = fr_rd64(b1, 3736) in
      let tot = fr_parse_u64(b1, t1) in let t2 = fr_tok_next_span(b1, t1 + l1, lim) in let l2 = fr_rd64(b1, 3736) in let used = fr_parse_u64(b1, t2) in
      let t3 = fr_tok_next_span(b1, t2 + l2, lim) in let l3 = fr_rd64(b1, 3736) in let free = fr_parse_u64(b1, t3) in let w0 = fr_wr64(b1, 3744, tot) in let w1 = fr_wr64(b1, 3752, used) in let w2 = fr_wr64(b1, 3768, free) in
      1 + ((l3 + w0 + w1 + w2) & 0)));

/// Format and append a percentage rounded to one decimal place.
effect(mmap) fn fr_append_pct1(b:int, out:int, pos:int, used:int, tot:int) -> int =
  tot <= 0 ? fr_append_byte(b, out, pos, 48) : (
    let scaled = (used * 1000) / tot in let whole = scaled / 10 in let frac = scaled % 10 in let p0 = fr_append_u64(b, out, pos, whole) in let p1 = fr_append_byte(b, out, p0, 46) in
    fr_append_byte(b, out, p1, 48 + frac));

// Append lines as JSON string array (max 40, each line up to 700 chars; first_tok_only=1 for systemctl)
// Uses r_ln_cur (3696), r_ln_end (3704), r_ln_cnt (3672), r_ln_mode (3680)
/// Emit one newline-delimited entry into a JSON string array.
effect(mmap) fn fr_lines_arr_step(b:int, i:int) -> int =
  let cur = fr_rd64(b, 3696) in let lim = fr_rd64(b, 3704) in let cnt = fr_rd64(b, 3672) in
  (cur >= lim || cnt >= 40) ? b : (
    let z0 = fr_wr64(b, 3616, cur) in let z1 = fr_wr64(b, 3648, 0) in let b1 = iterate(fr_find_nl_step, lim - cur, b + ((z0 + z1) & 0)) in let nl = fr_rd64(b1, 3648) in
    let raw_len = nl > 0 ? nl - 1 : lim - cur in let nxt = fr_wr64(b1, 3696, nl > 0 ? cur + nl : lim) in let mode = fr_rd64(b1, 3680) in let st = mode == 1 ? fr_tok_next_span(b1, cur, cur + raw_len) : cur in
    let ln0 = mode == 1 ? fr_rd64(b1, 3736) : raw_len in let ln1 = ln0 > 700 ? 700 : ln0 in let ln = fr_trim_tail(b1, st, ln1) in
    ln <= 0 ? b1 + (nxt & 0) : (
      let out = fr_rd64(b1, 3824) in let pos = fr_rd64(b1, 3632) in let p0 = cnt == 0 ? pos : fr_append_byte(b1, out, pos, 44) in let p1 = fr_append_byte(b1, out, p0, 34) in
      let p2 = fr_append_json_esc(b1, out, p1, st, ln) in let p3 = fr_append_byte(b1, out, p2, 34) in let z2 = fr_wr64(b1, 3632, p3) in let z3 = fr_wr64(b1, 3672, cnt + 1) in
      b1 + ((nxt + z2 + z3) & 0)));

/// Capture failed systemd units and emit them as a JSON array.
effect(mmap, read, close, proc) fn fr_append_failed_units(b:int, out:int, pos:int) -> int =
  let a0 = fr_wr64(b, 3856 + 0, b + 247280) in let a1 = fr_wr64(b, 3856 + 8, b + 247304) in let a2 = fr_wr64(b, 3856 + 16, b + 247320) in let a3 = fr_wr64(b, 3856 + 24, b + 247336) in
  let a4 = fr_wr64(b, 3856 + 32, b + 247344) in let a5 = fr_wr64(b, 3856 + 40, 0) in let n = fr_exec_capture(b + ((a0 + a1 + a2 + a3 + a4 + a5) & 0), 247280) in
  n <= 0 ? pos : (
    let z0 = fr_wr64(b, 3696, 73728) in let z1 = fr_wr64(b, 3704, 73728 + n) in let z2 = fr_wr64(b, 3672, 0) in let z3 = fr_wr64(b, 3680, 1) in let z4 = fr_wr64(b, 3824, out) in let z5 = fr_wr64(b, 3632, pos) in
    let b1 = iterate(fr_lines_arr_step, 50, b + ((z0 + z1 + z2 + z3 + z4 + z5) & 0)) in
    fr_rd64(b1, 3632));

/// Capture recent high-priority journal errors as a JSON array.
effect(mmap, read, close, proc) fn fr_append_errors(b:int, out:int, pos:int) -> int =
  let a0 = fr_wr64(b, 3856 + 0, b + 247456) in let a1 = fr_wr64(b, 3856 + 8, b + 247480) in let a2 = fr_wr64(b, 3856 + 16, b + 247488) in let a3 = fr_wr64(b, 3856 + 24, b + 247496) in
  let a4 = fr_wr64(b, 3856 + 32, b + 247504) in let a5 = fr_wr64(b, 3856 + 40, b + 247344) in let a6 = fr_wr64(b, 3856 + 48, b + 247520) in let a7 = fr_wr64(b, 3856 + 56, b + 247528) in
  let a8 = fr_wr64(b, 3856 + 64, 0) in let n = fr_exec_capture(b + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8) & 0), 247456) in
  n <= 0 ? pos : (
    let z0 = fr_wr64(b, 3696, 73728) in let z1 = fr_wr64(b, 3704, 73728 + n) in let z2 = fr_wr64(b, 3672, 0) in let z3 = fr_wr64(b, 3680, 0) in let z4 = fr_wr64(b, 3824, out) in let z5 = fr_wr64(b, 3632, pos) in
    let b1 = iterate(fr_lines_arr_step, 50, b + ((z0 + z1 + z2 + z3 + z4 + z5) & 0)) in
    fr_rd64(b1, 3632));

// Parse /bin/ps line: pid ppid nice stat cpu mem rss_kib comm
/// Parse and emit one process table line into a JSON array.
effect(mmap) fn fr_ps_arr_step(b:int, i:int) -> int =
  let cur = fr_rd64(b, 3696) in let lim = fr_rd64(b, 3704) in let cnt = fr_rd64(b, 3672) in
  (cur >= lim || cnt >= 15) ? b : (
    let z0 = fr_wr64(b, 3616, cur) in let z1 = fr_wr64(b, 3648, 0) in let b1 = iterate(fr_find_nl_step, lim - cur, b + ((z0 + z1) & 0)) in let nl = fr_rd64(b1, 3648) in
    let line_len = nl > 0 ? nl - 1 : lim - cur in let llim = cur + line_len in let nxt = fr_wr64(b1, 3696, nl > 0 ? cur + nl : lim) in let s_pid = fr_tok_next_span(b1, cur, llim) in
    let l_pid = fr_rd64(b1, 3736) in let s_ppid = fr_tok_next_span(b1, s_pid + l_pid, llim) in let l_ppid = fr_rd64(b1, 3736) in let s_ni = fr_tok_next_span(b1, s_ppid + l_ppid, llim) in
    let l_ni = fr_rd64(b1, 3736) in let s_stat = fr_tok_next_span(b1, s_ni + l_ni, llim) in let l_stat = fr_rd64(b1, 3736) in let s_cpu = fr_tok_next_span(b1, s_stat + l_stat, llim) in
    let l_cpu = fr_rd64(b1, 3736) in let s_mem = fr_tok_next_span(b1, s_cpu + l_cpu, llim) in let l_mem = fr_rd64(b1, 3736) in let s_rss = fr_tok_next_span(b1, s_mem + l_mem, llim) in
    let l_rss = fr_rd64(b1, 3736) in let s_comm = fr_tok_next_span(b1, s_rss + l_rss, llim) in let l_comm0 = fr_rd64(b1, 3736) in let l_comm = l_comm0 > 80 ? 80 : l_comm0 in
    (l_pid <= 0 || l_comm <= 0) ? b1 + (nxt & 0) : (
      let out = fr_rd64(b1, 3824) in let pos = fr_rd64(b1, 3632) in let p0 = cnt == 0 ? pos : fr_append_byte(b1, out, pos, 44) in let p1 = fr_append_cstr(b1, out, p0, 248000, 32) in
      let p2 = fr_append_json_esc(b1, out, p1, s_comm, l_comm) in let p3 = fr_append_cstr(b1, out, p2, 248016, 32) in let p4 = fr_append_bytes(b1, out, p3, s_cpu, l_cpu) in let p5 = fr_append_cstr(b1, out, p4, 248032, 32) in
      let p6 = fr_append_bytes(b1, out, p5, s_mem, l_mem) in let p7 = fr_append_cstr(b1, out, p6, 248040, 32) in let p8 = fr_append_bytes(b1, out, p7, s_ni, l_ni) in let p9 = fr_append_cstr(b1, out, p8, 248056, 32) in
      let p10 = fr_append_bytes(b1, out, p9, s_pid, l_pid) in let p11 = fr_append_cstr(b1, out, p10, 248064, 32) in
      let p12 = fr_append_bytes(b1, out, p11, s_ppid, l_ppid) in let p13 = fr_append_cstr(b1, out, p12, 248080, 32) in
      let p14 = fr_append_bytes(b1, out, p13, s_rss, l_rss) in let p15 = fr_append_cstr(b1, out, p14, 248096, 32) in
      let p16 = fr_append_json_esc(b1, out, p15, s_stat, l_stat) in let p17 = fr_append_cstr(b1, out, p16, 248112, 16) in let z2 = fr_wr64(b1, 3632, p17) in let z3 = fr_wr64(b1, 3672, cnt + 1) in
      b1 + ((nxt + z2 + z3) & 0)));

/// Capture top processes sorted by CPU or memory usage.
effect(mmap, read, close, proc) fn fr_append_top_procs(b:int, sort_off:int, out:int, pos:int) -> int =
  let a0 = fr_wr64(b, 3856 + 0, b + 247360) in let a1 = fr_wr64(b, 3856 + 8, b + 247368) in let a2 = fr_wr64(b, 3856 + 16, b + 247376) in let a3 = fr_wr64(b, 3856 + 24, b + sort_off) in
  let a4 = fr_wr64(b, 3856 + 32, 0) in let n = fr_exec_capture(b + ((a0 + a1 + a2 + a3 + a4) & 0), 247360) in
  n <= 0 ? pos : (
    let z0 = fr_wr64(b, 3696, 73728) in let z1 = fr_wr64(b, 3704, 73728 + n) in let z2 = fr_wr64(b, 3672, 0) in let z3 = fr_wr64(b, 3824, out) in
    let z4 = fr_wr64(b, 3632, pos) in let b1 = iterate(fr_ps_arr_step, 15, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    fr_rd64(b1, 3632));

/// Parse a named field from /proc/meminfo into bytes.
effect(mmap) fn fr_meminfo_bytes(b:int, mlen:int, key_off:int) -> int =
  let idx1 = fr_find_substr(b, 8192, mlen, key_off) in
  idx1 == 0 ? 0 : fr_parse_u64(b, 8192 + idx1 - 1 + fr_cstr_len(b, key_off, 64)) * 1024;

/// Scan backwards to find the last '/' separator in a path.
effect(mmap) fn fr_dirname_step(b:int, i:int) -> int =
  fr_gb(b, fr_rd64(b, 3616) + i) == 47 ? (let z = fr_wr64(b, 3648, i) in b + (z & 0)) : b;

/// Extract the parent directory path into a destination slice.
effect(mmap) fn fr_dirname(b:int, src:int, dst:int) -> int =
  let n = fr_cstr_len(b, src, 500) in let z0 = fr_wr64(b, 3616, src) in let z1 = fr_wr64(b, 3648, 0) in let b1 = iterate(fr_dirname_step, n, b + ((z0 + z1) & 0)) in let slash = fr_rd64(b1, 3648) in
  slash <= 0 ? (let z2 = fr_sb(b1, dst, 47) in let z3 = fr_sb(b1, dst + 1, 0) in 1 + ((z2 + z3) & 0)) : (
    let z2 = fr_copy_bytes(b1, src, dst, slash) in let z3 = fr_sb(b1, dst + slash, 0) in
    slash + ((z2 + z3) & 0));

/// Check whether a filename ends with the .json suffix.
effect(mmap) fn fr_ends_json(b:int, p:int, n:int) -> int =
  n < 6 ? 0 : (
    fr_gb(b, p + n - 5) == 46 && fr_gb(b, p + n - 4) == 106 &&
    fr_gb(b, p + n - 3) == 115 && fr_gb(b, p + n - 2) == 111 &&
    fr_gb(b, p + n - 1) == 110 ? 1 : 0);

/// Process one directory entry while scanning pending reports.
effect(mmap) fn fr_scan_dents_step(b:int, i:int) -> int =
  let dcur = fr_rd64(b, 3696) in let dend = fr_rd64(b, 3704) in
  dcur >= dend ? b : (
    let reclen = fr_rd16(b, 57344 + dcur + 16) in
    reclen <= 19 ? (let z = fr_wr64(b, 3696, dend) in b + (z & 0)) : (
      let name_off = 57344 + dcur + 19 in let nlen = fr_cstr_len(b, name_off, 255) in let keep = fr_ends_json(b, name_off, nlen) in let nxt = fr_wr64(b, 3696, dcur + reclen) in
      keep == 0 ? b + (nxt & 0) : (
        let out = fr_rd64(b, 3824) in let pos = fr_rd64(b, 3632) in let first = fr_rd64(b, 3712) in let p0 = first == 1 ? pos : fr_append_byte(b, out, pos, 44) in
        let p1 = fr_append_byte(b, out, p0, 34) in let p2 = fr_append_json_esc(b, out, p1, name_off, nlen) in let p3 = fr_append_byte(b, out, p2, 34) in let z0 = fr_wr64(b, 3632, p3) in let z1 = fr_wr64(b, 3712, 0) in
        b + ((nxt + z0 + z1) & 0))));

/// List pending JSON forensic report files as a JSON array.
effect(mmap, openat, close) fn fr_append_pending(b:int, pdir_off:int, out:int, pos:int) -> int =
  let fd = sys_openat(0 - 100, b + pdir_off, 65536 | 524288, 0) in
  fd < 0 ? pos : (
    let nb = sys_getdents64(fd, b + 57344, 16384) in let cl = sys_close(fd + (nb & 0)) in
    nb <= 0 ? pos + (cl & 0) : (
      let z0 = fr_wr64(b, 3696, 0) in let z1 = fr_wr64(b, 3704, nb) in let z2 = fr_wr64(b, 3824, out) in let z3 = fr_wr64(b, 3632, pos) in
      let z4 = fr_wr64(b, 3712, 1) in let b1 = iterate(fr_scan_dents_step, 256, b + ((cl + z0 + z1 + z2 + z3 + z4) & 0)) in
      fr_rd64(b1, 3632)));

/// Read the current kernel boot ID from /proc/sys/kernel/random/boot_id.
effect(mmap, openat, read, close) fn fr_read_boot_id(b:int) -> int =
  let n = fr_read_file(b, 245792, 2560, 128) in
  n <= 0 ? fr_cstr_len(b, 246176, 32) : (
    let t = fr_trim_tail(b, 2560, n) in
    fr_bootid_valid(b, 2560) == 1 ? t : (
      let z = fr_copy_bytes(b, 246176, 2560, 8) in
      7 + (z & 0)));

/// Copy characters from JSON value up to the closing quote.
effect(mmap) fn fr_copy_until_quote_step(b:int, i:int) -> int =
  let src = fr_rd64(b, 3616) in let dst = fr_rd64(b, 3592) in
  fr_rd64(b, 3608) != 0 ? b : (
    let c = fr_gb(b, src + i) in
    (c == 34 || c == 0) ? (let z0 = fr_sb(b, dst + i, 0) in let z1 = fr_wr64(b, 3608, 1) in b + ((z0 + z1) & 0)) :
                          (let z0 = fr_sb(b, dst + i, c) in let z1 = fr_wr64(b, 3600, i + 1) in b + ((z0 + z1) & 0)));

/// Extract the previous boot_id field from saved boot state JSON.
effect(mmap) fn fr_extract_last_boot_id(b:int, blen:int, dst:int) -> int =
  let idx1 = fr_find_substr(b, 16384, blen, 246896) in
  idx1 == 0 ? 0 : (
    let kl = fr_cstr_len(b, 246896, 64) in let z0 = fr_wr64(b, 3616, 16384 + idx1 - 1 + kl) in let z1 = fr_wr64(b, 3592, dst) in let z2 = fr_wr64(b, 3600, 0) in
    let z3 = fr_wr64(b, 3608, 0) in let b1 = iterate(fr_copy_until_quote_step, 64, b + ((z0 + z1 + z2 + z3) & 0)) in let len = fr_rd64(b1, 3600) in let z4 = fr_sb(b1, dst + len, 0) in
    len + (z4 & 0));

/// Write buffered output bytes to stdout.
effect(mmap, write) fn fr_emit_out(b:int, len:int, rc:int) -> int =
  let w = sys_write(1, b + 106496, len) in
  rc + (w & 0);

/// Write a NUL-terminated string literal directly to stdout.
effect(mmap, write) fn fr_emit_cstr(b:int, off:int, rc:int) -> int =
  let n = fr_cstr_len(b, off, 512) in let w = sys_write(1, b + off, n) in
  rc + (w & 0);

/// Execute the status subcommand reporting boot state and pending files.
effect(mmap, openat, read, write, close) fn fr_cmd_status(b:int) -> int =
  let bl = fr_read_boot_id(b) in let pa0 = fr_append_cstr(b, 1536, 0, 512, 500) in let pa1 = fr_append_cstr(b, 1536, pa0, 246064, 64) in let slen = fr_read_file(b, 1536, 16384, 8192) in
  let stlen = slen > 0 ? fr_trim_tail(b, 16384, slen) : 0 in let pb0 = fr_append_cstr(b, 1536, 0, 512, 500) in let pb1 = fr_append_cstr(b, 1536, pb0, 246088, 64) in let llen = fr_read_file(b, 1536, 24576, 32768) in
  let ltlen = llen > 0 ? fr_trim_tail(b, 24576, llen) : 0 in let pc0 = fr_append_cstr(b, 1536, 0, 512, 500) in let pc1 = fr_append_cstr(b, 1536, pc0, 246120, 64) in let o0 = fr_append_cstr(b, 106496, 0, 246488, 64) in
  let o1 = fr_append_cstr(b, 106496, o0, 256, 128) in let o2 = fr_append_cstr(b, 106496, o1, 246512, 64) in let o3 = fr_append_cstr(b, 106496, o2, 2560, 128) in let o4 = fr_append_cstr(b, 106496, o3, 246528, 64) in
  let o5 = stlen > 0 ? fr_append_bytes(b, 106496, o4, 16384, stlen) : fr_append_cstr(b, 106496, o4, 246480, 16) in let o6 = fr_append_cstr(b, 106496, o5, 246544, 64) in
  let o7 = ltlen > 0 ? fr_append_bytes(b, 106496, o6, 24576, ltlen) : fr_append_cstr(b, 106496, o6, 246480, 16) in let o8 = fr_append_cstr(b, 106496, o7, 246560, 64) in let o9 = fr_append_pending(b, 1536, 106496, o8) in
  let o10 = fr_append_cstr(b, 106496, o9, 246576, 16) in
  fr_emit_out(b, o10, 0) + ((bl + pa1 + pb1 + pc1) & 0);

/// Record a clean shutdown marker file with current timestamp and boot ID.
effect(mmap, openat, read, write, close, time) fn fr_cmd_shutdown_marker(b:int) -> int =
  let bl = fr_read_boot_id(b) in let now = fr_now_sec(b) in let il = fr_fmt_iso_utc(b, 3072, now) in let dl = fr_dirname(b, 512, 1024) in
  let mk = sys_mkdirat(0 - 100, b + 1024, 448) in let pa0 = fr_append_cstr(b, 1536, 0, 1024, 500) in let pa1 = fr_append_cstr(b, 1536, pa0, 246136, 64) in let pb0 = fr_append_bytes(b, 2048, 0, 1536, pa1) in
  let pb1 = fr_append_cstr(b, 2048, pb0, 246168, 32) in let m0 = fr_append_cstr(b, 106496, 0, 246920, 64) in let m1 = fr_append_cstr(b, 106496, m0, 2560, 128) in let m2 = fr_append_cstr(b, 106496, m1, 246936, 64) in
  let m3 = fr_append_cstr(b, 106496, m2, 256, 128) in let m4 = fr_append_cstr(b, 106496, m3, 246976, 64) in let m5 = fr_append_cstr(b, 106496, m4, 3072, 64) in let m6 = fr_append_cstr(b, 106496, m5, 246672, 16) in
  let wr = fr_write_atomic(b, 1536, 2048, 106496, m6) in
  wr != 0 ? fr_emit_cstr(b, 246400, 1) + ((bl + il + dl + mk + pb1) & 0) : (
    let o0 = fr_append_cstr(b, 106496, 0, 246584, 128) in let o1 = fr_append_cstr(b, 106496, o0, 256, 128) in let o2 = fr_append_cstr(b, 106496, o1, 246512, 64) in let o3 = fr_append_cstr(b, 106496, o2, 2560, 128) in
    let o4 = fr_append_cstr(b, 106496, o3, 246648, 64) in let o5 = fr_append_cstr(b, 106496, o4, 3072, 64) in let o6 = fr_append_cstr(b, 106496, o5, 246672, 16) in
    fr_emit_out(b, o6, 0) + ((bl + il + dl + mk + pb1) & 0));

/// Capture and atomically write a forensic JSON snapshot file.
effect(mmap, openat, read, write, close, time, proc) fn fr_save_snapshot(b:int) -> int =
  let bl = fr_read_boot_id(b) in let now = fr_now_sec(b) in let il = fr_fmt_iso_utc(b, 3072, now) in let sl = fr_fmt_stamp(b, 3328, now) in
  let mk0 = sys_mkdirat(0 - 100, b + 512, 448) in let h0 = fr_append_cstr(b, 1536, 0, 512, 500) in let h1 = fr_append_cstr(b, 1536, h0, 246104, 32) in let mk1 = sys_mkdirat(0 - 100, b + 1536, 448) in
  let cpus = fr_count_cpus(b) in let dfok = fr_read_rootfs(b) in let r_tot = dfok == 1 ? fr_rd64(b, 3744) : 0 in let r_usd = dfok == 1 ? fr_rd64(b, 3752) : 0 in
  let r_fre = dfok == 1 ? fr_rd64(b, 3768) : 0 in let mlen = fr_read_file(b, 245856, 8192, 8192) in
  let m_tot = mlen > 0 ? fr_meminfo_bytes(b, mlen, 246192) : 0 in let m_avl = mlen > 0 ? fr_meminfo_bytes(b, mlen, 246208) : 0 in
  let s_tot = mlen > 0 ? fr_meminfo_bytes(b, mlen, 246224) : 0 in let s_fre = mlen > 0 ? fr_meminfo_bytes(b, mlen, 246240) : 0 in
  let q0 = fr_append_cstr(b, 106496, 0, 247560, 64) in let q1 = fr_append_cstr(b, 106496, q0, 2560, 128) in let q2 = fr_append_cstr(b, 106496, q1, 247576, 64) in let q3 = fr_append_u64(b, 106496, q2, cpus) in
  let q4 = fr_append_cstr(b, 106496, q3, 247592, 64) in let q5 = fr_append_errors(b, 106496, q4) in let q6 = fr_append_cstr(b, 106496, q5, 247608, 64) in let q7 = fr_append_failed_units(b, 106496, q6) in
  let q8 = fr_append_cstr(b, 106496, q7, 247632, 64) in let q9 = fr_append_load(b, 106496, q8) in let q10 = fr_append_cstr(b, 106496, q9, 247664, 64) in let q11 = fr_append_u64(b, 106496, q10, m_avl) in
  let q12 = fr_append_cstr(b, 106496, q11, 247696, 64) in let q13 = fr_append_u64(b, 106496, q12, m_tot) in let q14 = fr_append_cstr(b, 106496, q13, 247712, 64) in let q15 = fr_append_u64(b, 106496, q14, s_fre) in
  let q16 = fr_append_cstr(b, 106496, q15, 247728, 64) in let q17 = fr_append_u64(b, 106496, q16, s_tot) in let q18 = fr_append_cstr(b, 106496, q17, 247744, 64) in let q19 = fr_append_cstr(b, 106496, q18, 256, 128) in
  let q20 = fr_append_cstr(b, 106496, q19, 247760, 64) in let q21 = fr_append_pressure(b, 245888, 106496, q20) in
  let q22 = fr_append_cstr(b, 106496, q21, 247784, 64) in let q23 = fr_append_pressure(b, 245936, 106496, q22) in
  let q24 = fr_append_cstr(b, 106496, q23, 247800, 64) in let q25 = fr_append_pressure(b, 245912, 106496, q24) in let q26 = fr_append_cstr(b, 106496, q25, 247816, 64) in let q27 = fr_append_u64(b, 106496, q26, r_fre) in
  let q28 = fr_append_cstr(b, 106496, q27, 247840, 64) in let q29 = fr_append_u64(b, 106496, q28, r_tot) in let q30 = fr_append_cstr(b, 106496, q29, 247856, 64) in let q31 = fr_append_u64(b, 106496, q30, r_usd) in
  let q32 = fr_append_cstr(b, 106496, q31, 247872, 64) in let q33 = fr_append_pct1(b, 106496, q32, r_usd, r_tot) in
  let q34 = fr_append_cstr(b, 106496, q33, 247888, 64) in let q35 = fr_append_cstr(b, 106496, q34, 3072, 64) in
  let q36 = fr_append_cstr(b, 106496, q35, 247928, 64) in let q37 = fr_append_top_procs(b, 247424, 106496, q36) in
  let q38 = fr_append_cstr(b, 106496, q37, 247944, 64) in let q39 = fr_append_top_procs(b, 247440, 106496, q38) in let q40 = fr_append_cstr(b, 106496, q39, 247968, 64) in let q41 = fr_append_uptime(b, 106496, q40) in
  let q42 = fr_append_cstr(b, 106496, q41, 247992, 16) in let hp1 = fr_append_byte(b, 1536, h1, 47) in let hp2 = fr_append_cstr(b, 1536, hp1, 3328, 64) in let hp3 = fr_append_byte(b, 1536, hp2, 45) in
  let hp4 = fr_append_cstr(b, 1536, hp3, 2560, 128) in let hp5 = fr_append_cstr(b, 1536, hp4, 246184, 16) in let ht0 = fr_append_bytes(b, 2048, 0, 1536, hp5) in let ht1 = fr_append_cstr(b, 2048, ht0, 246168, 32) in
  let w1 = fr_write_atomic(b, 1536, 2048, 106496, q42) in let lp0 = fr_append_cstr(b, 1536, 0, 512, 500) in let lp1 = fr_append_cstr(b, 1536, lp0, 246088, 64) in let lt0 = fr_append_bytes(b, 2048, 0, 1536, lp1) in
  let lt1 = fr_append_cstr(b, 2048, lt0, 246168, 32) in let w2 = w1 == 0 ? fr_write_atomic(b, 1536, 2048, 106496, q42) : (0 - 1) in
  w2 + ((bl + il + sl + mk0 + mk1 + ht1 + lt1) & 0);

/// Atomically update the persisted boot state JSON file.
effect(mmap, openat, write, close) fn fr_write_boot_state(b:int) -> int =
  let lp0 = fr_append_cstr(b, 1536, 0, 512, 500) in let lp1 = fr_append_cstr(b, 1536, lp0, 246064, 64) in let lt0 = fr_append_bytes(b, 2048, 0, 1536, lp1) in let lt1 = fr_append_cstr(b, 2048, lt0, 246168, 32) in
  let j0 = fr_append_cstr(b, 106496, 0, 247016, 64) in let j1 = fr_append_cstr(b, 106496, j0, 3072, 64) in let j2 = fr_append_cstr(b, 106496, j1, 247040, 64) in let j3 = fr_append_cstr(b, 106496, j2, 2560, 128) in
  let j4 = fr_append_cstr(b, 106496, j3, 247064, 64) in let j5 = fr_append_cstr(b, 106496, j4, 256, 128) in let j6 = fr_append_cstr(b, 106496, j5, 247080, 64) in
  fr_write_atomic(b, 1536, 2048, 106496, j6) + (lt1 & 0);

/// Execute the snapshot subcommand to store a fresh host snapshot.
effect(mmap, openat, read, write, close, time, proc) fn fr_cmd_snapshot(b:int) -> int =
  let w = fr_save_snapshot(b) in
  w != 0 ? fr_emit_cstr(b, 246400, 1) : (
    let o0 = fr_append_cstr(b, 106496, 0, 246680, 128) in let o1 = fr_append_cstr(b, 106496, o0, 256, 128) in let o2 = fr_append_cstr(b, 106496, o1, 246648, 64) in let o3 = fr_append_cstr(b, 106496, o2, 3072, 64) in
    let o4 = fr_append_cstr(b, 106496, o3, 246512, 64) in let o5 = fr_append_cstr(b, 106496, o4, 2560, 128) in let o6 = fr_append_cstr(b, 106496, o5, 246672, 16) in
    fr_emit_out(b, o6, 0));

/// Initialize forensic state directory, boot marker, and initial snapshot.
effect(mmap, openat, read, write, close, time, proc) fn fr_cmd_initialize(b:int) -> int =
  let w1 = fr_save_snapshot(b) in let w2 = w1 == 0 ? fr_write_boot_state(b) : (0 - 1) in
  w2 != 0 ? fr_emit_cstr(b, 246400, 1) : fr_emit_cstr(b, 246728, 0);

/// Compare current boot ID against saved state and emit a reboot report.
effect(mmap, openat, read, write, close, time, proc) fn fr_cmd_boot_report(b:int) -> int =
  let bl = fr_read_boot_id(b) in let pa0 = fr_append_cstr(b, 1536, 0, 512, 500) in let pa1 = fr_append_cstr(b, 1536, pa0, 246064, 64) in let slen = fr_read_file(b, 1536, 16384, 8192) in
  let oldl = slen > 0 ? fr_extract_last_boot_id(b, slen, 2816) : 0 in
  oldl <= 0 ? (fr_cmd_initialize(b) + ((bl + pa1) & 0)) : (
    fr_cstr_eq(b, 2816, 2560, 128) == 1 ?
      (fr_emit_cstr(b, 246768, 0) + ((bl + pa1) & 0)) : (
        let w1 = fr_save_snapshot(b) in let pd0 = fr_append_cstr(b, 1536, 0, 512, 500) in let pd1 = fr_append_cstr(b, 1536, pd0, 246120, 64) in let mkp = sys_mkdirat(0 - 100, b + 1536, 448) in
        let rp0 = fr_append_cstr(b, 1536, pd1, 247104, 32) in let rp1 = fr_append_cstr(b, 1536, rp0, 2816, 64) in let rp2 = fr_append_byte(b, 1536, rp1, 45) in let rp3 = fr_append_cstr(b, 1536, rp2, 2560, 64) in
        let rp4 = fr_append_cstr(b, 1536, rp3, 246184, 16) in let rt0 = fr_append_bytes(b, 2048, 0, 1536, rp4) in let rt1 = fr_append_cstr(b, 2048, rt0, 246168, 32) in let j0 = fr_append_cstr(b, 106496, 0, 247120, 64) in
        let j1 = fr_append_cstr(b, 106496, j0, 2560, 128) in let j2 = fr_append_cstr(b, 106496, j1, 247144, 64) in let j3 = fr_append_cstr(b, 106496, j2, 3072, 64) in let j4 = fr_append_cstr(b, 106496, j3, 247168, 64) in
        let j5 = fr_append_cstr(b, 106496, j4, 256, 128) in let j6 = fr_append_cstr(b, 106496, j5, 247184, 64) in let j7 = fr_append_cstr(b, 106496, j6, 2816, 128) in let j8 = fr_append_cstr(b, 106496, j7, 247208, 64) in
        let w2 = w1 == 0 ? fr_write_atomic(b, 1536, 2048, 106496, j8) : (0 - 1) in let w3 = w2 == 0 ? fr_write_boot_state(b) : (0 - 1) in
        w3 != 0 ? fr_emit_cstr(b, 246400, 1) + ((bl + pa1 + mkp + rt1) & 0) : (
          let o0 = fr_append_cstr(b, 106496, 0, 246808, 128) in let o1 = fr_append_cstr(b, 106496, o0, 2816, 128) in let o2 = fr_append_cstr(b, 106496, o1, 246872, 64) in let o3 = fr_append_cstr(b, 106496, o2, 2560, 128) in
          let o4 = fr_append_cstr(b, 106496, o3, 246672, 16) in
          fr_emit_out(b, o4, 0) + ((bl + pa1 + mkp + rt1) & 0))));

/// Run built-in deterministic self-tests for forensics helpers.
effect(mmap, openat, read, write, close, time) fn fr_selftest(b:int) -> int =
  let c1 = fr_node_valid(b, 246256) == 1 && fr_node_valid(b, 246264) == 1 ? 1 : 0 in let bl = fr_read_boot_id(b) in
  let c2 = bl >= 8 && fr_bootid_valid(b, 2560) == 1 ? 1 : 0 in let c3 = fr_path_safe(b, 245760, 500) == 1 && fr_path_safe(b, 246256, 500) == 0 ? 1 : 0 in
  let c4 = fr_ends_json(b, 246184, 5) == 0 && fr_ends_json(b, 246088, 12) == 1 ? 1 : 0 in let il = fr_fmt_iso_utc(b, 3072, 0) in
  let c5 = il == 25 && fr_gb(b, 3072) == 49 && fr_gb(b, 3072 + 1) == 57 && fr_gb(b, 3072 + 2) == 55 && fr_gb(b, 3072 + 3) == 48 ? 1 : 0 in
  let c6 = fr_parse_u64(b, 3072) == 1970 ? 1 : 0 in let dl = fr_dirname(b, 245760, 1024) in let c7 = dl > 10 && fr_gb(b, 1024) == 47 ? 1 : 0 in let c8 = fr_count_cpus(b) >= 1 ? 1 : 0 in
  let pass = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 in
  pass == 8 ? fr_emit_cstr(b, 246272, 0) : (let e = sys_write(2, b + 246304, 10) in 1 + (e & 0));

/// Return pool offset for static literal def root.
effect(mmap) fn p_def_root(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 118) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 114) in let z4 = fr_sb(b, o + 4, 47) in let z5 = fr_sb(b, o + 5, 108) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 98) in let z8 = fr_sb(b, o + 8, 47) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 114) in let z12 = fr_sb(b, o + 12, 118) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 45) in let z16 = fr_sb(b, o + 16, 103) in let z17 = fr_sb(b, o + 17, 117) in let z18 = fr_sb(b, o + 18, 97) in let z19 = fr_sb(b, o + 19, 114) in let z20 = fr_sb(b, o + 20, 100) in let z21 = fr_sb(b, o + 21, 47) in let z22 = fr_sb(b, o + 22, 102) in let z23 = fr_sb(b, o + 23, 111) in let z24 = fr_sb(b, o + 24, 114) in let z25 = fr_sb(b, o + 25, 101) in let z26 = fr_sb(b, o + 26, 110) in let z27 = fr_sb(b, o + 27, 115) in let z28 = fr_sb(b, o + 28, 105) in let z29 = fr_sb(b, o + 29, 99) in let z30 = fr_sb(b, o + 30, 115) in let z31 = fr_sb(b, o + 31, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31) & 0;

/// Return pool offset for static literal proc boot.
effect(mmap) fn p_proc_boot(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 121) in let z8 = fr_sb(b, o + 8, 115) in let z9 = fr_sb(b, o + 9, 47) in let z10 = fr_sb(b, o + 10, 107) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 110) in let z14 = fr_sb(b, o + 14, 101) in let z15 = fr_sb(b, o + 15, 108) in let z16 = fr_sb(b, o + 16, 47) in let z17 = fr_sb(b, o + 17, 114) in let z18 = fr_sb(b, o + 18, 97) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 100) in let z21 = fr_sb(b, o + 21, 111) in let z22 = fr_sb(b, o + 22, 109) in let z23 = fr_sb(b, o + 23, 47) in let z24 = fr_sb(b, o + 24, 98) in let z25 = fr_sb(b, o + 25, 111) in let z26 = fr_sb(b, o + 26, 111) in let z27 = fr_sb(b, o + 27, 116) in let z28 = fr_sb(b, o + 28, 95) in let z29 = fr_sb(b, o + 29, 105) in let z30 = fr_sb(b, o + 30, 100) in let z31 = fr_sb(b, o + 31, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31) & 0;

/// Return pool offset for static literal proc up.
effect(mmap) fn p_proc_up(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 117) in let z7 = fr_sb(b, o + 7, 112) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 105) in let z10 = fr_sb(b, o + 10, 109) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal proc load.
effect(mmap) fn p_proc_load(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 108) in let z7 = fr_sb(b, o + 7, 111) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 100) in let z10 = fr_sb(b, o + 10, 97) in let z11 = fr_sb(b, o + 11, 118) in let z12 = fr_sb(b, o + 12, 103) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

/// Return pool offset for static literal proc mem.
effect(mmap) fn p_proc_mem(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 109) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 109) in let z9 = fr_sb(b, o + 9, 105) in let z10 = fr_sb(b, o + 10, 110) in let z11 = fr_sb(b, o + 11, 102) in let z12 = fr_sb(b, o + 12, 111) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

/// Return pool offset for static literal proc stat.
effect(mmap) fn p_proc_stat(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal proc pcpu.
effect(mmap) fn p_proc_pcpu(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 117) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 47) in let z15 = fr_sb(b, o + 15, 99) in let z16 = fr_sb(b, o + 16, 112) in let z17 = fr_sb(b, o + 17, 117) in let z18 = fr_sb(b, o + 18, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;

/// Return pool offset for static literal proc pmem.
effect(mmap) fn p_proc_pmem(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 117) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 47) in let z15 = fr_sb(b, o + 15, 109) in let z16 = fr_sb(b, o + 16, 101) in let z17 = fr_sb(b, o + 17, 109) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 114) in let z20 = fr_sb(b, o + 20, 121) in let z21 = fr_sb(b, o + 21, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;

/// Return pool offset for static literal proc pio.
effect(mmap) fn p_proc_pio(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 117) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 47) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 111) in let z17 = fr_sb(b, o + 17, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17) & 0;

/// Return pool offset for static literal a selftest.
effect(mmap) fn p_a_selftest(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 108) in let z5 = fr_sb(b, o + 5, 102) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 115) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal a status.
effect(mmap) fn p_a_status(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 115) in let z1 = fr_sb(b, o + 1, 116) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 117) in let z5 = fr_sb(b, o + 5, 115) in let z6 = fr_sb(b, o + 6, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Return pool offset for static literal a snap.
effect(mmap) fn p_a_snap(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 115) in let z1 = fr_sb(b, o + 1, 110) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 115) in let z5 = fr_sb(b, o + 5, 104) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal a init.
effect(mmap) fn p_a_init(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 105) in let z1 = fr_sb(b, o + 1, 110) in let z2 = fr_sb(b, o + 2, 105) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 97) in let z6 = fr_sb(b, o + 6, 108) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 122) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal a boot.
effect(mmap) fn p_a_boot(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 98) in let z1 = fr_sb(b, o + 1, 111) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 45) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 112) in let z8 = fr_sb(b, o + 8, 111) in let z9 = fr_sb(b, o + 9, 114) in let z10 = fr_sb(b, o + 10, 116) in let z11 = fr_sb(b, o + 11, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;

/// Return pool offset for static literal a shut.
effect(mmap) fn p_a_shut(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 115) in let z1 = fr_sb(b, o + 1, 104) in let z2 = fr_sb(b, o + 2, 117) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 100) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 119) in let z7 = fr_sb(b, o + 7, 110) in let z8 = fr_sb(b, o + 8, 45) in let z9 = fr_sb(b, o + 9, 109) in let z10 = fr_sb(b, o + 10, 97) in let z11 = fr_sb(b, o + 11, 114) in let z12 = fr_sb(b, o + 12, 107) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) & 0;

/// Return pool offset for static literal f node.
effect(mmap) fn p_f_node(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 110) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 100) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Return pool offset for static literal f root.
effect(mmap) fn p_f_root(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Return pool offset for static literal s boot state.
effect(mmap) fn p_s_boot_state(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 98) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 45) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 46) in let z12 = fr_sb(b, o + 12, 106) in let z13 = fr_sb(b, o + 13, 115) in let z14 = fr_sb(b, o + 14, 111) in let z15 = fr_sb(b, o + 15, 110) in let z16 = fr_sb(b, o + 16, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16) & 0;

/// Return pool offset for static literal s latest.
effect(mmap) fn p_s_latest(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 108) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 115) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 46) in let z8 = fr_sb(b, o + 8, 106) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 111) in let z11 = fr_sb(b, o + 11, 110) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal s history.
effect(mmap) fn p_s_history(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 104) in let z2 = fr_sb(b, o + 2, 105) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 114) in let z7 = fr_sb(b, o + 7, 121) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal s pending.
effect(mmap) fn p_s_pending(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 101) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 100) in let z5 = fr_sb(b, o + 5, 105) in let z6 = fr_sb(b, o + 6, 110) in let z7 = fr_sb(b, o + 7, 103) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal s shut file.
effect(mmap) fn p_s_shut_file(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 108) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 45) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 100) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 114) in let z11 = fr_sb(b, o + 11, 108) in let z12 = fr_sb(b, o + 12, 121) in let z13 = fr_sb(b, o + 13, 45) in let z14 = fr_sb(b, o + 14, 115) in let z15 = fr_sb(b, o + 15, 104) in let z16 = fr_sb(b, o + 16, 117) in let z17 = fr_sb(b, o + 17, 116) in let z18 = fr_sb(b, o + 18, 100) in let z19 = fr_sb(b, o + 19, 111) in let z20 = fr_sb(b, o + 20, 119) in let z21 = fr_sb(b, o + 21, 110) in let z22 = fr_sb(b, o + 22, 46) in let z23 = fr_sb(b, o + 23, 106) in let z24 = fr_sb(b, o + 24, 115) in let z25 = fr_sb(b, o + 25, 111) in let z26 = fr_sb(b, o + 26, 110) in let z27 = fr_sb(b, o + 27, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27) & 0;

/// Return pool offset for static literal s tmp sfx.
effect(mmap) fn p_s_tmp_sfx(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 46) in let z1 = fr_sb(b, o + 1, 103) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 46) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 109) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Return pool offset for static literal s unk.
effect(mmap) fn p_s_unk(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 117) in let z1 = fr_sb(b, o + 1, 110) in let z2 = fr_sb(b, o + 2, 107) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 119) in let z6 = fr_sb(b, o + 6, 110) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Return pool offset for static literal s json ext.
effect(mmap) fn p_s_json_ext(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 46) in let z1 = fr_sb(b, o + 1, 106) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 110) in let z5 = fr_sb(b, o + 5, 0) in (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Return pool offset for static literal s mt.
effect(mmap) fn p_s_mt(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 77) in let z1 = fr_sb(b, o + 1, 101) in let z2 = fr_sb(b, o + 2, 109) in let z3 = fr_sb(b, o + 3, 84) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 97) in let z7 = fr_sb(b, o + 7, 108) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

/// Return pool offset for static literal s ma.
effect(mmap) fn p_s_ma(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 77) in let z1 = fr_sb(b, o + 1, 101) in let z2 = fr_sb(b, o + 2, 109) in let z3 = fr_sb(b, o + 3, 65) in let z4 = fr_sb(b, o + 4, 118) in let z5 = fr_sb(b, o + 5, 97) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 108) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 98) in let z10 = fr_sb(b, o + 10, 108) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 58) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

/// Return pool offset for static literal s st.
effect(mmap) fn p_s_st(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 83) in let z1 = fr_sb(b, o + 1, 119) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 84) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 97) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 58) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal s sf.
effect(mmap) fn p_s_sf(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 83) in let z1 = fr_sb(b, o + 1, 119) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 70) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

/// Return pool offset for static literal s n de.
effect(mmap) fn p_s_n_de(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 100) in let z1 = fr_sb(b, o + 1, 101) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

/// Return pool offset for static literal s n ru1.
effect(mmap) fn p_s_n_ru1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 114) in let z1 = fr_sb(b, o + 1, 117) in let z2 = fr_sb(b, o + 2, 49) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

/// Return pool offset for static literal s st ok.
effect(mmap) fn p_s_st_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 70) in let z1 = fr_sb(b, o + 1, 79) in let z2 = fr_sb(b, o + 2, 82) in let z3 = fr_sb(b, o + 3, 69) in let z4 = fr_sb(b, o + 4, 78) in let z5 = fr_sb(b, o + 5, 83) in let z6 = fr_sb(b, o + 6, 73) in let z7 = fr_sb(b, o + 7, 67) in let z8 = fr_sb(b, o + 8, 83) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 83) in let z11 = fr_sb(b, o + 11, 69) in let z12 = fr_sb(b, o + 12, 76) in let z13 = fr_sb(b, o + 13, 70) in let z14 = fr_sb(b, o + 14, 84) in let z15 = fr_sb(b, o + 15, 69) in let z16 = fr_sb(b, o + 16, 83) in let z17 = fr_sb(b, o + 17, 84) in let z18 = fr_sb(b, o + 18, 61) in let z19 = fr_sb(b, o + 19, 56) in let z20 = fr_sb(b, o + 20, 47) in let z21 = fr_sb(b, o + 21, 56) in let z22 = fr_sb(b, o + 22, 32) in let z23 = fr_sb(b, o + 23, 80) in let z24 = fr_sb(b, o + 24, 65) in let z25 = fr_sb(b, o + 25, 83) in let z26 = fr_sb(b, o + 26, 83) in let z27 = fr_sb(b, o + 27, 10) in let z28 = fr_sb(b, o + 28, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28) & 0;

/// Return pool offset for static literal s err arg.
effect(mmap) fn p_s_err_arg(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 102) in let z7 = fr_sb(b, o + 7, 97) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 44) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 114) in let z16 = fr_sb(b, o + 16, 111) in let z17 = fr_sb(b, o + 17, 114) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 97) in let z22 = fr_sb(b, o + 22, 114) in let z23 = fr_sb(b, o + 23, 103) in let z24 = fr_sb(b, o + 24, 95) in let z25 = fr_sb(b, o + 25, 101) in let z26 = fr_sb(b, o + 26, 114) in let z27 = fr_sb(b, o + 27, 114) in let z28 = fr_sb(b, o + 28, 111) in let z29 = fr_sb(b, o + 29, 114) in let z30 = fr_sb(b, o + 30, 34) in let z31 = fr_sb(b, o + 31, 44) in let z32 = fr_sb(b, o + 32, 34) in let z33 = fr_sb(b, o + 33, 109) in let z34 = fr_sb(b, o + 34, 101) in let z35 = fr_sb(b, o + 35, 115) in let z36 = fr_sb(b, o + 36, 115) in let z37 = fr_sb(b, o + 37, 97) in let z38 = fr_sb(b, o + 38, 103) in let z39 = fr_sb(b, o + 39, 101) in let z40 = fr_sb(b, o + 40, 34) in let z41 = fr_sb(b, o + 41, 58) in let z42 = fr_sb(b, o + 42, 34) in let z43 = fr_sb(b, o + 43, 117) in let z44 = fr_sb(b, o + 44, 115) in let z45 = fr_sb(b, o + 45, 97) in let z46 = fr_sb(b, o + 46, 103) in let z47 = fr_sb(b, o + 47, 101) in let z48 = fr_sb(b, o + 48, 58) in let z49 = fr_sb(b, o + 49, 32) in let z50 = fr_sb(b, o + 50, 60) in let z51 = fr_sb(b, o + 51, 97) in let z52 = fr_sb(b, o + 52, 99) in let z53 = fr_sb(b, o + 53, 116) in let z54 = fr_sb(b, o + 54, 105) in let z55 = fr_sb(b, o + 55, 111) in let z56 = fr_sb(b, o + 56, 110) in let z57 = fr_sb(b, o + 57, 62) in let z58 = fr_sb(b, o + 58, 32) in let z59 = fr_sb(b, o + 59, 45) in let z60 = fr_sb(b, o + 60, 45) in let z61 = fr_sb(b, o + 61, 110) in let z62 = fr_sb(b, o + 62, 111) in let z63 = fr_sb(b, o + 63, 100) in let z64 = fr_sb(b, o + 64, 101) in let z65 = fr_sb(b, o + 65, 32) in let z66 = fr_sb(b, o + 66, 60) in let z67 = fr_sb(b, o + 67, 110) in let z68 = fr_sb(b, o + 68, 111) in let z69 = fr_sb(b, o + 69, 100) in let z70 = fr_sb(b, o + 70, 101) in let z71 = fr_sb(b, o + 71, 62) in let z72 = fr_sb(b, o + 72, 32) in let z73 = fr_sb(b, o + 73, 91) in let z74 = fr_sb(b, o + 74, 45) in let z75 = fr_sb(b, o + 75, 45) in let z76 = fr_sb(b, o + 76, 114) in let z77 = fr_sb(b, o + 77, 111) in let z78 = fr_sb(b, o + 78, 111) in let z79 = fr_sb(b, o + 79, 116) in let z80 = fr_sb(b, o + 80, 32) in let z81 = fr_sb(b, o + 81, 60) in let z82 = fr_sb(b, o + 82, 112) in let z83 = fr_sb(b, o + 83, 97) in let z84 = fr_sb(b, o + 84, 116) in let z85 = fr_sb(b, o + 85, 104) in let z86 = fr_sb(b, o + 86, 62) in let z87 = fr_sb(b, o + 87, 93) in let z88 = fr_sb(b, o + 88, 34) in let z89 = fr_sb(b, o + 89, 125) in let z90 = fr_sb(b, o + 90, 10) in let z91 = fr_sb(b, o + 91, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59 + z60 + z61 + z62 + z63 + z64 + z65 + z66 + z67 + z68 + z69 + z70 + z71 + z72 + z73 + z74 + z75 + z76 + z77 + z78 + z79 + z80 + z81 + z82 + z83 + z84 + z85 + z86 + z87 + z88 + z89 + z90 + z91) & 0;

/// Return pool offset for static literal s err io.
effect(mmap) fn p_s_err_io(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 102) in let z7 = fr_sb(b, o + 7, 97) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 44) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 114) in let z16 = fr_sb(b, o + 16, 111) in let z17 = fr_sb(b, o + 17, 114) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 105) in let z22 = fr_sb(b, o + 22, 111) in let z23 = fr_sb(b, o + 23, 95) in let z24 = fr_sb(b, o + 24, 101) in let z25 = fr_sb(b, o + 25, 114) in let z26 = fr_sb(b, o + 26, 114) in let z27 = fr_sb(b, o + 27, 111) in let z28 = fr_sb(b, o + 28, 114) in let z29 = fr_sb(b, o + 29, 34) in let z30 = fr_sb(b, o + 30, 44) in let z31 = fr_sb(b, o + 31, 34) in let z32 = fr_sb(b, o + 32, 109) in let z33 = fr_sb(b, o + 33, 101) in let z34 = fr_sb(b, o + 34, 115) in let z35 = fr_sb(b, o + 35, 115) in let z36 = fr_sb(b, o + 36, 97) in let z37 = fr_sb(b, o + 37, 103) in let z38 = fr_sb(b, o + 38, 101) in let z39 = fr_sb(b, o + 39, 34) in let z40 = fr_sb(b, o + 40, 58) in let z41 = fr_sb(b, o + 41, 34) in let z42 = fr_sb(b, o + 42, 102) in let z43 = fr_sb(b, o + 43, 97) in let z44 = fr_sb(b, o + 44, 105) in let z45 = fr_sb(b, o + 45, 108) in let z46 = fr_sb(b, o + 46, 101) in let z47 = fr_sb(b, o + 47, 100) in let z48 = fr_sb(b, o + 48, 32) in let z49 = fr_sb(b, o + 49, 116) in let z50 = fr_sb(b, o + 50, 111) in let z51 = fr_sb(b, o + 51, 32) in let z52 = fr_sb(b, o + 52, 119) in let z53 = fr_sb(b, o + 53, 114) in let z54 = fr_sb(b, o + 54, 105) in let z55 = fr_sb(b, o + 55, 116) in let z56 = fr_sb(b, o + 56, 101) in let z57 = fr_sb(b, o + 57, 32) in let z58 = fr_sb(b, o + 58, 102) in let z59 = fr_sb(b, o + 59, 111) in let z60 = fr_sb(b, o + 60, 114) in let z61 = fr_sb(b, o + 61, 101) in let z62 = fr_sb(b, o + 62, 110) in let z63 = fr_sb(b, o + 63, 115) in let z64 = fr_sb(b, o + 64, 105) in let z65 = fr_sb(b, o + 65, 99) in let z66 = fr_sb(b, o + 66, 32) in let z67 = fr_sb(b, o + 67, 115) in let z68 = fr_sb(b, o + 68, 116) in let z69 = fr_sb(b, o + 69, 97) in let z70 = fr_sb(b, o + 70, 116) in let z71 = fr_sb(b, o + 71, 101) in let z72 = fr_sb(b, o + 72, 34) in let z73 = fr_sb(b, o + 73, 125) in let z74 = fr_sb(b, o + 74, 10) in let z75 = fr_sb(b, o + 75, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59 + z60 + z61 + z62 + z63 + z64 + z65 + z66 + z67 + z68 + z69 + z70 + z71 + z72 + z73 + z74 + z75) & 0;

/// Return pool offset for static literal s null.
effect(mmap) fn p_s_null(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 110) in let z1 = fr_sb(b, o + 1, 117) in let z2 = fr_sb(b, o + 2, 108) in let z3 = fr_sb(b, o + 3, 108) in let z4 = fr_sb(b, o + 4, 0) in (z0 + z1 + z2 + z3 + z4) & 0;

/// Return pool offset for static literal s ok pfx.
effect(mmap) fn p_s_ok_pfx(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 110) in let z13 = fr_sb(b, o + 13, 111) in let z14 = fr_sb(b, o + 14, 100) in let z15 = fr_sb(b, o + 15, 101) in let z16 = fr_sb(b, o + 16, 34) in let z17 = fr_sb(b, o + 17, 58) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;

/// Return pool offset for static literal s bid mid.
effect(mmap) fn p_s_bid_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 98) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 95) in let z8 = fr_sb(b, o + 8, 105) in let z9 = fr_sb(b, o + 9, 100) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

/// Return pool offset for static literal s state mid.
effect(mmap) fn p_s_state_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 97) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 34) in let z9 = fr_sb(b, o + 9, 58) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal s lat mid.
effect(mmap) fn p_s_lat_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 108) in let z3 = fr_sb(b, o + 3, 97) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 34) in let z9 = fr_sb(b, o + 9, 58) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal s pend mid.
effect(mmap) fn p_s_pend_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 112) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 110) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 110) in let z8 = fr_sb(b, o + 8, 103) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 91) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal s end arr.
effect(mmap) fn p_s_end_arr(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 93) in let z1 = fr_sb(b, o + 1, 125) in let z2 = fr_sb(b, o + 2, 10) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

/// Return pool offset for static literal s shut ok.
effect(mmap) fn p_s_shut_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 111) in let z24 = fr_sb(b, o + 24, 114) in let z25 = fr_sb(b, o + 25, 100) in let z26 = fr_sb(b, o + 26, 101) in let z27 = fr_sb(b, o + 27, 114) in let z28 = fr_sb(b, o + 28, 108) in let z29 = fr_sb(b, o + 29, 121) in let z30 = fr_sb(b, o + 30, 95) in let z31 = fr_sb(b, o + 31, 115) in let z32 = fr_sb(b, o + 32, 104) in let z33 = fr_sb(b, o + 33, 117) in let z34 = fr_sb(b, o + 34, 116) in let z35 = fr_sb(b, o + 35, 100) in let z36 = fr_sb(b, o + 36, 111) in let z37 = fr_sb(b, o + 37, 119) in let z38 = fr_sb(b, o + 38, 110) in let z39 = fr_sb(b, o + 39, 95) in let z40 = fr_sb(b, o + 40, 109) in let z41 = fr_sb(b, o + 41, 97) in let z42 = fr_sb(b, o + 42, 114) in let z43 = fr_sb(b, o + 43, 107) in let z44 = fr_sb(b, o + 44, 101) in let z45 = fr_sb(b, o + 45, 100) in let z46 = fr_sb(b, o + 46, 34) in let z47 = fr_sb(b, o + 47, 44) in let z48 = fr_sb(b, o + 48, 34) in let z49 = fr_sb(b, o + 49, 110) in let z50 = fr_sb(b, o + 50, 111) in let z51 = fr_sb(b, o + 51, 100) in let z52 = fr_sb(b, o + 52, 101) in let z53 = fr_sb(b, o + 53, 34) in let z54 = fr_sb(b, o + 54, 58) in let z55 = fr_sb(b, o + 55, 34) in let z56 = fr_sb(b, o + 56, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56) & 0;

/// Return pool offset for static literal s ts mid.
effect(mmap) fn p_s_ts_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 109) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 115) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 97) in let z10 = fr_sb(b, o + 10, 109) in let z11 = fr_sb(b, o + 11, 112) in let z12 = fr_sb(b, o + 12, 95) in let z13 = fr_sb(b, o + 13, 117) in let z14 = fr_sb(b, o + 14, 116) in let z15 = fr_sb(b, o + 15, 99) in let z16 = fr_sb(b, o + 16, 34) in let z17 = fr_sb(b, o + 17, 58) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;

/// Return pool offset for static literal s end str.
effect(mmap) fn p_s_end_str(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 125) in let z2 = fr_sb(b, o + 2, 10) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

/// Return pool offset for static literal s snap ok.
effect(mmap) fn p_s_snap_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 115) in let z24 = fr_sb(b, o + 24, 110) in let z25 = fr_sb(b, o + 25, 97) in let z26 = fr_sb(b, o + 26, 112) in let z27 = fr_sb(b, o + 27, 115) in let z28 = fr_sb(b, o + 28, 104) in let z29 = fr_sb(b, o + 29, 111) in let z30 = fr_sb(b, o + 30, 116) in let z31 = fr_sb(b, o + 31, 95) in let z32 = fr_sb(b, o + 32, 115) in let z33 = fr_sb(b, o + 33, 97) in let z34 = fr_sb(b, o + 34, 118) in let z35 = fr_sb(b, o + 35, 101) in let z36 = fr_sb(b, o + 36, 100) in let z37 = fr_sb(b, o + 37, 34) in let z38 = fr_sb(b, o + 38, 44) in let z39 = fr_sb(b, o + 39, 34) in let z40 = fr_sb(b, o + 40, 110) in let z41 = fr_sb(b, o + 41, 111) in let z42 = fr_sb(b, o + 42, 100) in let z43 = fr_sb(b, o + 43, 101) in let z44 = fr_sb(b, o + 44, 34) in let z45 = fr_sb(b, o + 45, 58) in let z46 = fr_sb(b, o + 46, 34) in let z47 = fr_sb(b, o + 47, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47) & 0;

/// Return pool offset for static literal s init ok.
effect(mmap) fn p_s_init_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 105) in let z24 = fr_sb(b, o + 24, 110) in let z25 = fr_sb(b, o + 25, 105) in let z26 = fr_sb(b, o + 26, 116) in let z27 = fr_sb(b, o + 27, 105) in let z28 = fr_sb(b, o + 28, 97) in let z29 = fr_sb(b, o + 29, 108) in let z30 = fr_sb(b, o + 30, 105) in let z31 = fr_sb(b, o + 31, 122) in let z32 = fr_sb(b, o + 32, 101) in let z33 = fr_sb(b, o + 33, 100) in let z34 = fr_sb(b, o + 34, 34) in let z35 = fr_sb(b, o + 35, 125) in let z36 = fr_sb(b, o + 36, 10) in let z37 = fr_sb(b, o + 37, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37) & 0;

/// Return pool offset for static literal s same ok.
effect(mmap) fn p_s_same_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 115) in let z24 = fr_sb(b, o + 24, 97) in let z25 = fr_sb(b, o + 25, 109) in let z26 = fr_sb(b, o + 26, 101) in let z27 = fr_sb(b, o + 27, 95) in let z28 = fr_sb(b, o + 28, 98) in let z29 = fr_sb(b, o + 29, 111) in let z30 = fr_sb(b, o + 30, 111) in let z31 = fr_sb(b, o + 31, 116) in let z32 = fr_sb(b, o + 32, 34) in let z33 = fr_sb(b, o + 33, 125) in let z34 = fr_sb(b, o + 34, 10) in let z35 = fr_sb(b, o + 35, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35) & 0;

/// Return pool offset for static literal s rep ok.
effect(mmap) fn p_s_rep_ok(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 34) in let z5 = fr_sb(b, o + 5, 58) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 99) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 111) in let z19 = fr_sb(b, o + 19, 110) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 114) in let z24 = fr_sb(b, o + 24, 101) in let z25 = fr_sb(b, o + 25, 112) in let z26 = fr_sb(b, o + 26, 111) in let z27 = fr_sb(b, o + 27, 114) in let z28 = fr_sb(b, o + 28, 116) in let z29 = fr_sb(b, o + 29, 95) in let z30 = fr_sb(b, o + 30, 99) in let z31 = fr_sb(b, o + 31, 114) in let z32 = fr_sb(b, o + 32, 101) in let z33 = fr_sb(b, o + 33, 97) in let z34 = fr_sb(b, o + 34, 116) in let z35 = fr_sb(b, o + 35, 101) in let z36 = fr_sb(b, o + 36, 100) in let z37 = fr_sb(b, o + 37, 34) in let z38 = fr_sb(b, o + 38, 44) in let z39 = fr_sb(b, o + 39, 34) in let z40 = fr_sb(b, o + 40, 112) in let z41 = fr_sb(b, o + 41, 114) in let z42 = fr_sb(b, o + 42, 101) in let z43 = fr_sb(b, o + 43, 118) in let z44 = fr_sb(b, o + 44, 105) in let z45 = fr_sb(b, o + 45, 111) in let z46 = fr_sb(b, o + 46, 117) in let z47 = fr_sb(b, o + 47, 115) in let z48 = fr_sb(b, o + 48, 95) in let z49 = fr_sb(b, o + 49, 98) in let z50 = fr_sb(b, o + 50, 111) in let z51 = fr_sb(b, o + 51, 111) in let z52 = fr_sb(b, o + 52, 116) in let z53 = fr_sb(b, o + 53, 95) in let z54 = fr_sb(b, o + 54, 105) in let z55 = fr_sb(b, o + 55, 100) in let z56 = fr_sb(b, o + 56, 34) in let z57 = fr_sb(b, o + 57, 58) in let z58 = fr_sb(b, o + 58, 34) in let z59 = fr_sb(b, o + 59, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59) & 0;

/// Return pool offset for static literal s cur mid.
effect(mmap) fn p_s_cur_mid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 99) in let z4 = fr_sb(b, o + 4, 117) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 114) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 110) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 95) in let z11 = fr_sb(b, o + 11, 98) in let z12 = fr_sb(b, o + 12, 111) in let z13 = fr_sb(b, o + 13, 111) in let z14 = fr_sb(b, o + 14, 116) in let z15 = fr_sb(b, o + 15, 95) in let z16 = fr_sb(b, o + 16, 105) in let z17 = fr_sb(b, o + 17, 100) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;

/// Return pool offset for static literal s lbid key.
effect(mmap) fn p_s_lbid_key(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 108) in let z2 = fr_sb(b, o + 2, 97) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 95) in let z6 = fr_sb(b, o + 6, 98) in let z7 = fr_sb(b, o + 7, 111) in let z8 = fr_sb(b, o + 8, 111) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 95) in let z11 = fr_sb(b, o + 11, 105) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 34) in let z14 = fr_sb(b, o + 14, 58) in let z15 = fr_sb(b, o + 15, 34) in let z16 = fr_sb(b, o + 16, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16) & 0;

/// Return pool offset for static literal s shut body1.
effect(mmap) fn p_s_shut_body1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 98) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 95) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 100) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal s shut body2.
effect(mmap) fn p_s_shut_body2(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 110) in let z6 = fr_sb(b, o + 6, 100) in let z7 = fr_sb(b, o + 7, 34) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 111) in let z11 = fr_sb(b, o + 11, 114) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 114) in let z15 = fr_sb(b, o + 15, 108) in let z16 = fr_sb(b, o + 16, 121) in let z17 = fr_sb(b, o + 17, 95) in let z18 = fr_sb(b, o + 18, 115) in let z19 = fr_sb(b, o + 19, 104) in let z20 = fr_sb(b, o + 20, 117) in let z21 = fr_sb(b, o + 21, 116) in let z22 = fr_sb(b, o + 22, 100) in let z23 = fr_sb(b, o + 23, 111) in let z24 = fr_sb(b, o + 24, 119) in let z25 = fr_sb(b, o + 25, 110) in let z26 = fr_sb(b, o + 26, 34) in let z27 = fr_sb(b, o + 27, 44) in let z28 = fr_sb(b, o + 28, 34) in let z29 = fr_sb(b, o + 29, 110) in let z30 = fr_sb(b, o + 30, 111) in let z31 = fr_sb(b, o + 31, 100) in let z32 = fr_sb(b, o + 32, 101) in let z33 = fr_sb(b, o + 33, 34) in let z34 = fr_sb(b, o + 34, 58) in let z35 = fr_sb(b, o + 35, 34) in let z36 = fr_sb(b, o + 36, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36) & 0;

/// Return pool offset for static literal s shut body3.
effect(mmap) fn p_s_shut_body3(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 104) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 109) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 118) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 115) in let z14 = fr_sb(b, o + 14, 105) in let z15 = fr_sb(b, o + 15, 111) in let z16 = fr_sb(b, o + 16, 110) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 49) in let z20 = fr_sb(b, o + 20, 44) in let z21 = fr_sb(b, o + 21, 34) in let z22 = fr_sb(b, o + 22, 116) in let z23 = fr_sb(b, o + 23, 105) in let z24 = fr_sb(b, o + 24, 109) in let z25 = fr_sb(b, o + 25, 101) in let z26 = fr_sb(b, o + 26, 115) in let z27 = fr_sb(b, o + 27, 116) in let z28 = fr_sb(b, o + 28, 97) in let z29 = fr_sb(b, o + 29, 109) in let z30 = fr_sb(b, o + 30, 112) in let z31 = fr_sb(b, o + 31, 95) in let z32 = fr_sb(b, o + 32, 117) in let z33 = fr_sb(b, o + 33, 116) in let z34 = fr_sb(b, o + 34, 99) in let z35 = fr_sb(b, o + 35, 34) in let z36 = fr_sb(b, o + 36, 58) in let z37 = fr_sb(b, o + 37, 34) in let z38 = fr_sb(b, o + 38, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38) & 0;

/// Return pool offset for static literal s bs body1.
effect(mmap) fn p_s_bs_body1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 105) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 97) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 105) in let z10 = fr_sb(b, o + 10, 122) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 100) in let z13 = fr_sb(b, o + 13, 95) in let z14 = fr_sb(b, o + 14, 97) in let z15 = fr_sb(b, o + 15, 116) in let z16 = fr_sb(b, o + 16, 95) in let z17 = fr_sb(b, o + 17, 117) in let z18 = fr_sb(b, o + 18, 116) in let z19 = fr_sb(b, o + 19, 99) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 58) in let z22 = fr_sb(b, o + 22, 34) in let z23 = fr_sb(b, o + 23, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23) & 0;

/// Return pool offset for static literal s bs body2.
effect(mmap) fn p_s_bs_body2(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 108) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 115) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 95) in let z8 = fr_sb(b, o + 8, 98) in let z9 = fr_sb(b, o + 9, 111) in let z10 = fr_sb(b, o + 10, 111) in let z11 = fr_sb(b, o + 11, 116) in let z12 = fr_sb(b, o + 12, 95) in let z13 = fr_sb(b, o + 13, 105) in let z14 = fr_sb(b, o + 14, 100) in let z15 = fr_sb(b, o + 15, 34) in let z16 = fr_sb(b, o + 16, 58) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;

/// Return pool offset for static literal s bs body3.
effect(mmap) fn p_s_bs_body3(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 34) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal s bs body4.
effect(mmap) fn p_s_bs_body4(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 104) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 109) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 118) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 115) in let z14 = fr_sb(b, o + 14, 105) in let z15 = fr_sb(b, o + 15, 111) in let z16 = fr_sb(b, o + 16, 110) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 49) in let z20 = fr_sb(b, o + 20, 125) in let z21 = fr_sb(b, o + 21, 10) in let z22 = fr_sb(b, o + 22, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0;

/// Return pool offset for static literal s rb pfx.
effect(mmap) fn p_s_rb_pfx(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 114) in let z2 = fr_sb(b, o + 2, 101) in let z3 = fr_sb(b, o + 3, 98) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 116) in let z7 = fr_sb(b, o + 7, 45) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal s rep1.
effect(mmap) fn p_s_rep1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 99) in let z3 = fr_sb(b, o + 3, 117) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 110) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 98) in let z11 = fr_sb(b, o + 11, 111) in let z12 = fr_sb(b, o + 12, 111) in let z13 = fr_sb(b, o + 13, 116) in let z14 = fr_sb(b, o + 14, 95) in let z15 = fr_sb(b, o + 15, 105) in let z16 = fr_sb(b, o + 16, 100) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 34) in let z20 = fr_sb(b, o + 20, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20) & 0;

/// Return pool offset for static literal s rep2.
effect(mmap) fn p_s_rep2(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 100) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 99) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 100) in let z11 = fr_sb(b, o + 11, 95) in let z12 = fr_sb(b, o + 12, 97) in let z13 = fr_sb(b, o + 13, 116) in let z14 = fr_sb(b, o + 14, 95) in let z15 = fr_sb(b, o + 15, 117) in let z16 = fr_sb(b, o + 16, 116) in let z17 = fr_sb(b, o + 17, 99) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 34) in let z21 = fr_sb(b, o + 21, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;

/// Return pool offset for static literal s rep4.
effect(mmap) fn p_s_rep4(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 118) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 111) in let z9 = fr_sb(b, o + 9, 117) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 95) in let z12 = fr_sb(b, o + 12, 98) in let z13 = fr_sb(b, o + 13, 111) in let z14 = fr_sb(b, o + 14, 111) in let z15 = fr_sb(b, o + 15, 116) in let z16 = fr_sb(b, o + 16, 95) in let z17 = fr_sb(b, o + 17, 105) in let z18 = fr_sb(b, o + 18, 100) in let z19 = fr_sb(b, o + 19, 34) in let z20 = fr_sb(b, o + 20, 58) in let z21 = fr_sb(b, o + 21, 34) in let z22 = fr_sb(b, o + 22, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0;

/// Return pool offset for static literal env path.
effect(mmap) fn p_env_path(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 80) in let z1 = fr_sb(b, o + 1, 65) in let z2 = fr_sb(b, o + 2, 84) in let z3 = fr_sb(b, o + 3, 72) in let z4 = fr_sb(b, o + 4, 61) in let z5 = fr_sb(b, o + 5, 47) in let z6 = fr_sb(b, o + 6, 117) in let z7 = fr_sb(b, o + 7, 115) in let z8 = fr_sb(b, o + 8, 114) in let z9 = fr_sb(b, o + 9, 47) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 98) in let z12 = fr_sb(b, o + 12, 105) in let z13 = fr_sb(b, o + 13, 110) in let z14 = fr_sb(b, o + 14, 58) in let z15 = fr_sb(b, o + 15, 47) in let z16 = fr_sb(b, o + 16, 117) in let z17 = fr_sb(b, o + 17, 115) in let z18 = fr_sb(b, o + 18, 114) in let z19 = fr_sb(b, o + 19, 47) in let z20 = fr_sb(b, o + 20, 98) in let z21 = fr_sb(b, o + 21, 105) in let z22 = fr_sb(b, o + 22, 110) in let z23 = fr_sb(b, o + 23, 58) in let z24 = fr_sb(b, o + 24, 47) in let z25 = fr_sb(b, o + 25, 115) in let z26 = fr_sb(b, o + 26, 98) in let z27 = fr_sb(b, o + 27, 105) in let z28 = fr_sb(b, o + 28, 110) in let z29 = fr_sb(b, o + 29, 58) in let z30 = fr_sb(b, o + 30, 47) in let z31 = fr_sb(b, o + 31, 98) in let z32 = fr_sb(b, o + 32, 105) in let z33 = fr_sb(b, o + 33, 110) in let z34 = fr_sb(b, o + 34, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34) & 0;

/// Return pool offset for static literal env lang.
effect(mmap) fn p_env_lang(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 76) in let z1 = fr_sb(b, o + 1, 65) in let z2 = fr_sb(b, o + 2, 78) in let z3 = fr_sb(b, o + 3, 71) in let z4 = fr_sb(b, o + 4, 61) in let z5 = fr_sb(b, o + 5, 67) in let z6 = fr_sb(b, o + 6, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Return pool offset for static literal cmd systemctl.
effect(mmap) fn p_cmd_systemctl(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 117) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 114) in let z4 = fr_sb(b, o + 4, 47) in let z5 = fr_sb(b, o + 5, 98) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 110) in let z8 = fr_sb(b, o + 8, 47) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 121) in let z11 = fr_sb(b, o + 11, 115) in let z12 = fr_sb(b, o + 12, 116) in let z13 = fr_sb(b, o + 13, 101) in let z14 = fr_sb(b, o + 14, 109) in let z15 = fr_sb(b, o + 15, 99) in let z16 = fr_sb(b, o + 16, 116) in let z17 = fr_sb(b, o + 17, 108) in let z18 = fr_sb(b, o + 18, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;

/// Return pool offset for static literal arg failed.
effect(mmap) fn p_arg_failed(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 102) in let z3 = fr_sb(b, o + 3, 97) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 108) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 100) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal arg nolegend.
effect(mmap) fn p_arg_nolegend(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 110) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 45) in let z5 = fr_sb(b, o + 5, 108) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 103) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 110) in let z10 = fr_sb(b, o + 10, 100) in let z11 = fr_sb(b, o + 11, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;

/// Return pool offset for static literal arg plain.
effect(mmap) fn p_arg_plain(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 112) in let z3 = fr_sb(b, o + 3, 108) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 105) in let z6 = fr_sb(b, o + 6, 110) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Return pool offset for static literal arg nopager.
effect(mmap) fn p_arg_nopager(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 110) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 45) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 97) in let z7 = fr_sb(b, o + 7, 103) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 114) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal cmd ps.
effect(mmap) fn p_cmd_ps(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 98) in let z2 = fr_sb(b, o + 2, 105) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 47) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Return pool offset for static literal arg eo.
effect(mmap) fn p_arg_eo(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 101) in let z2 = fr_sb(b, o + 2, 111) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

/// Return pool offset for static literal arg ps fmt.
effect(mmap) fn p_arg_ps_fmt(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 112) in let z1 = fr_sb(b, o + 1, 105) in let z2 = fr_sb(b, o + 2, 100) in let z3 = fr_sb(b, o + 3, 61) in let z4 = fr_sb(b, o + 4, 44) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 112) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 100) in let z9 = fr_sb(b, o + 9, 61) in let z10 = fr_sb(b, o + 10, 44) in let z11 = fr_sb(b, o + 11, 110) in let z12 = fr_sb(b, o + 12, 105) in let z13 = fr_sb(b, o + 13, 61) in let z14 = fr_sb(b, o + 14, 44) in let z15 = fr_sb(b, o + 15, 115) in let z16 = fr_sb(b, o + 16, 116) in let z17 = fr_sb(b, o + 17, 97) in let z18 = fr_sb(b, o + 18, 116) in let z19 = fr_sb(b, o + 19, 61) in let z20 = fr_sb(b, o + 20, 44) in let z21 = fr_sb(b, o + 21, 112) in let z22 = fr_sb(b, o + 22, 99) in let z23 = fr_sb(b, o + 23, 112) in let z24 = fr_sb(b, o + 24, 117) in let z25 = fr_sb(b, o + 25, 61) in let z26 = fr_sb(b, o + 26, 44) in let z27 = fr_sb(b, o + 27, 112) in let z28 = fr_sb(b, o + 28, 109) in let z29 = fr_sb(b, o + 29, 101) in let z30 = fr_sb(b, o + 30, 109) in let z31 = fr_sb(b, o + 31, 61) in let z32 = fr_sb(b, o + 32, 44) in let z33 = fr_sb(b, o + 33, 114) in let z34 = fr_sb(b, o + 34, 115) in let z35 = fr_sb(b, o + 35, 115) in let z36 = fr_sb(b, o + 36, 61) in let z37 = fr_sb(b, o + 37, 44) in let z38 = fr_sb(b, o + 38, 99) in let z39 = fr_sb(b, o + 39, 111) in let z40 = fr_sb(b, o + 40, 109) in let z41 = fr_sb(b, o + 41, 109) in let z42 = fr_sb(b, o + 42, 61) in let z43 = fr_sb(b, o + 43, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43) & 0;

/// Return pool offset for static literal arg sort cpu.
effect(mmap) fn p_arg_sort_cpu(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 61) in let z7 = fr_sb(b, o + 7, 45) in let z8 = fr_sb(b, o + 8, 112) in let z9 = fr_sb(b, o + 9, 99) in let z10 = fr_sb(b, o + 10, 112) in let z11 = fr_sb(b, o + 11, 117) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal arg sort mem.
effect(mmap) fn p_arg_sort_mem(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 61) in let z7 = fr_sb(b, o + 7, 45) in let z8 = fr_sb(b, o + 8, 114) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;

/// Return pool offset for static literal cmd jctl.
effect(mmap) fn p_cmd_jctl(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 117) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 114) in let z4 = fr_sb(b, o + 4, 47) in let z5 = fr_sb(b, o + 5, 98) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 110) in let z8 = fr_sb(b, o + 8, 47) in let z9 = fr_sb(b, o + 9, 106) in let z10 = fr_sb(b, o + 10, 111) in let z11 = fr_sb(b, o + 11, 117) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 110) in let z14 = fr_sb(b, o + 14, 97) in let z15 = fr_sb(b, o + 15, 108) in let z16 = fr_sb(b, o + 16, 99) in let z17 = fr_sb(b, o + 17, 116) in let z18 = fr_sb(b, o + 18, 108) in let z19 = fr_sb(b, o + 19, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;

/// Return pool offset for static literal arg p.
effect(mmap) fn p_arg_p(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 112) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

/// Return pool offset for static literal arg 03.
effect(mmap) fn p_arg_03(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 48) in let z1 = fr_sb(b, o + 1, 46) in let z2 = fr_sb(b, o + 2, 46) in let z3 = fr_sb(b, o + 3, 51) in let z4 = fr_sb(b, o + 4, 0) in (z0 + z1 + z2 + z3 + z4) & 0;

/// Return pool offset for static literal arg since.
effect(mmap) fn p_arg_since(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 45) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 105) in let z4 = fr_sb(b, o + 4, 110) in let z5 = fr_sb(b, o + 5, 99) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Return pool offset for static literal arg m3m.
effect(mmap) fn p_arg_m3m(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 51) in let z2 = fr_sb(b, o + 2, 32) in let z3 = fr_sb(b, o + 3, 109) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 110) in let z6 = fr_sb(b, o + 6, 117) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 115) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal arg n.
effect(mmap) fn p_arg_n(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 110) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

/// Return pool offset for static literal arg 50.
effect(mmap) fn p_arg_50(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 53) in let z1 = fr_sb(b, o + 1, 48) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

/// Return pool offset for static literal cmd df.
effect(mmap) fn p_cmd_df(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 98) in let z2 = fr_sb(b, o + 2, 105) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 47) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 102) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Return pool offset for static literal arg b1.
effect(mmap) fn p_arg_b1(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 45) in let z1 = fr_sb(b, o + 1, 66) in let z2 = fr_sb(b, o + 2, 49) in let z3 = fr_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

/// Return pool offset for static literal arg slash.
effect(mmap) fn p_arg_slash(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 47) in let z1 = fr_sb(b, o + 1, 0) in (z0 + z1) & 0;

/// Return pool offset for static literal sn cpuc.
effect(mmap) fn p_sn_cpuc(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 99) in let z4 = fr_sb(b, o + 4, 112) in let z5 = fr_sb(b, o + 5, 117) in let z6 = fr_sb(b, o + 6, 95) in let z7 = fr_sb(b, o + 7, 99) in let z8 = fr_sb(b, o + 8, 111) in let z9 = fr_sb(b, o + 9, 117) in let z10 = fr_sb(b, o + 10, 110) in let z11 = fr_sb(b, o + 11, 116) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 58) in let z14 = fr_sb(b, o + 14, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14) & 0;

/// Return pool offset for static literal sn err.
effect(mmap) fn p_sn_err(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 101) in let z3 = fr_sb(b, o + 3, 114) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 114) in let z7 = fr_sb(b, o + 7, 115) in let z8 = fr_sb(b, o + 8, 34) in let z9 = fr_sb(b, o + 9, 58) in let z10 = fr_sb(b, o + 10, 91) in let z11 = fr_sb(b, o + 11, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;

/// Return pool offset for static literal sn fu.
effect(mmap) fn p_sn_fu(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 93) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 102) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 105) in let z6 = fr_sb(b, o + 6, 108) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 100) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 117) in let z11 = fr_sb(b, o + 11, 110) in let z12 = fr_sb(b, o + 12, 105) in let z13 = fr_sb(b, o + 13, 116) in let z14 = fr_sb(b, o + 14, 115) in let z15 = fr_sb(b, o + 15, 34) in let z16 = fr_sb(b, o + 16, 58) in let z17 = fr_sb(b, o + 17, 91) in let z18 = fr_sb(b, o + 18, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;

/// Return pool offset for static literal sn kc.
effect(mmap) fn p_sn_kc(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 93) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 107) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 114) in let z6 = fr_sb(b, o + 6, 110) in let z7 = fr_sb(b, o + 7, 101) in let z8 = fr_sb(b, o + 8, 108) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 99) in let z11 = fr_sb(b, o + 11, 114) in let z12 = fr_sb(b, o + 12, 105) in let z13 = fr_sb(b, o + 13, 116) in let z14 = fr_sb(b, o + 14, 105) in let z15 = fr_sb(b, o + 15, 99) in let z16 = fr_sb(b, o + 16, 97) in let z17 = fr_sb(b, o + 17, 108) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 91) in let z21 = fr_sb(b, o + 21, 93) in let z22 = fr_sb(b, o + 22, 44) in let z23 = fr_sb(b, o + 23, 34) in let z24 = fr_sb(b, o + 24, 108) in let z25 = fr_sb(b, o + 25, 111) in let z26 = fr_sb(b, o + 26, 97) in let z27 = fr_sb(b, o + 27, 100) in let z28 = fr_sb(b, o + 28, 34) in let z29 = fr_sb(b, o + 29, 58) in let z30 = fr_sb(b, o + 30, 91) in let z31 = fr_sb(b, o + 31, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31) & 0;

/// Return pool offset for static literal sn ma.
effect(mmap) fn p_sn_ma(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 93) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 109) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 109) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 121) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 123) in let z12 = fr_sb(b, o + 12, 34) in let z13 = fr_sb(b, o + 13, 77) in let z14 = fr_sb(b, o + 14, 101) in let z15 = fr_sb(b, o + 15, 109) in let z16 = fr_sb(b, o + 16, 65) in let z17 = fr_sb(b, o + 17, 118) in let z18 = fr_sb(b, o + 18, 97) in let z19 = fr_sb(b, o + 19, 105) in let z20 = fr_sb(b, o + 20, 108) in let z21 = fr_sb(b, o + 21, 97) in let z22 = fr_sb(b, o + 22, 98) in let z23 = fr_sb(b, o + 23, 108) in let z24 = fr_sb(b, o + 24, 101) in let z25 = fr_sb(b, o + 25, 34) in let z26 = fr_sb(b, o + 26, 58) in let z27 = fr_sb(b, o + 27, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27) & 0;

/// Return pool offset for static literal sn mt.
effect(mmap) fn p_sn_mt(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 77) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 109) in let z5 = fr_sb(b, o + 5, 84) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 108) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal sn sf.
effect(mmap) fn p_sn_sf(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 83) in let z3 = fr_sb(b, o + 3, 119) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 70) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 101) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal sn st.
effect(mmap) fn p_sn_st(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 83) in let z3 = fr_sb(b, o + 3, 119) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 84) in let z7 = fr_sb(b, o + 7, 111) in let z8 = fr_sb(b, o + 8, 116) in let z9 = fr_sb(b, o + 9, 97) in let z10 = fr_sb(b, o + 10, 108) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 58) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

/// Return pool offset for static literal sn node.
effect(mmap) fn p_sn_node(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 125) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 110) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 34) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;

/// Return pool offset for static literal sn pcpu.
effect(mmap) fn p_sn_pcpu(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 115) in let z7 = fr_sb(b, o + 7, 115) in let z8 = fr_sb(b, o + 8, 117) in let z9 = fr_sb(b, o + 9, 114) in let z10 = fr_sb(b, o + 10, 101) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 58) in let z13 = fr_sb(b, o + 13, 123) in let z14 = fr_sb(b, o + 14, 34) in let z15 = fr_sb(b, o + 15, 99) in let z16 = fr_sb(b, o + 16, 112) in let z17 = fr_sb(b, o + 17, 117) in let z18 = fr_sb(b, o + 18, 34) in let z19 = fr_sb(b, o + 19, 58) in let z20 = fr_sb(b, o + 20, 123) in let z21 = fr_sb(b, o + 21, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;

/// Return pool offset for static literal sn pio.
effect(mmap) fn p_sn_pio(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 125) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 105) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 34) in let z6 = fr_sb(b, o + 6, 58) in let z7 = fr_sb(b, o + 7, 123) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal sn pmem.
effect(mmap) fn p_sn_pmem(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 125) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 109) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 109) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 114) in let z8 = fr_sb(b, o + 8, 121) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 123) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal sn rfs.
effect(mmap) fn p_sn_rfs(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 125) in let z1 = fr_sb(b, o + 1, 125) in let z2 = fr_sb(b, o + 2, 44) in let z3 = fr_sb(b, o + 3, 34) in let z4 = fr_sb(b, o + 4, 114) in let z5 = fr_sb(b, o + 5, 111) in let z6 = fr_sb(b, o + 6, 111) in let z7 = fr_sb(b, o + 7, 116) in let z8 = fr_sb(b, o + 8, 95) in let z9 = fr_sb(b, o + 9, 102) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 34) in let z12 = fr_sb(b, o + 12, 58) in let z13 = fr_sb(b, o + 13, 123) in let z14 = fr_sb(b, o + 14, 34) in let z15 = fr_sb(b, o + 15, 102) in let z16 = fr_sb(b, o + 16, 114) in let z17 = fr_sb(b, o + 17, 101) in let z18 = fr_sb(b, o + 18, 101) in let z19 = fr_sb(b, o + 19, 34) in let z20 = fr_sb(b, o + 20, 58) in let z21 = fr_sb(b, o + 21, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;

/// Return pool offset for static literal sn rtot.
effect(mmap) fn p_sn_rtot(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 116) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 116) in let z5 = fr_sb(b, o + 5, 97) in let z6 = fr_sb(b, o + 6, 108) in let z7 = fr_sb(b, o + 7, 34) in let z8 = fr_sb(b, o + 8, 58) in let z9 = fr_sb(b, o + 9, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

/// Return pool offset for static literal sn rused.
effect(mmap) fn p_sn_rused(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 117) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 34) in let z7 = fr_sb(b, o + 7, 58) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal sn rpct.
effect(mmap) fn p_sn_rpct(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 117) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 101) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 95) in let z7 = fr_sb(b, o + 7, 112) in let z8 = fr_sb(b, o + 8, 99) in let z9 = fr_sb(b, o + 9, 116) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// Return pool offset for static literal sn sv.
effect(mmap) fn p_sn_sv(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 125) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 104) in let z6 = fr_sb(b, o + 6, 101) in let z7 = fr_sb(b, o + 7, 109) in let z8 = fr_sb(b, o + 8, 97) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 118) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 114) in let z13 = fr_sb(b, o + 13, 115) in let z14 = fr_sb(b, o + 14, 105) in let z15 = fr_sb(b, o + 15, 111) in let z16 = fr_sb(b, o + 16, 110) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 49) in let z20 = fr_sb(b, o + 20, 44) in let z21 = fr_sb(b, o + 21, 34) in let z22 = fr_sb(b, o + 22, 116) in let z23 = fr_sb(b, o + 23, 105) in let z24 = fr_sb(b, o + 24, 109) in let z25 = fr_sb(b, o + 25, 101) in let z26 = fr_sb(b, o + 26, 115) in let z27 = fr_sb(b, o + 27, 116) in let z28 = fr_sb(b, o + 28, 97) in let z29 = fr_sb(b, o + 29, 109) in let z30 = fr_sb(b, o + 30, 112) in let z31 = fr_sb(b, o + 31, 95) in let z32 = fr_sb(b, o + 32, 117) in let z33 = fr_sb(b, o + 33, 116) in let z34 = fr_sb(b, o + 34, 99) in let z35 = fr_sb(b, o + 35, 34) in let z36 = fr_sb(b, o + 36, 58) in let z37 = fr_sb(b, o + 37, 34) in let z38 = fr_sb(b, o + 38, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38) & 0;

/// Return pool offset for static literal sn tcpu.
effect(mmap) fn p_sn_tcpu(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 95) in let z7 = fr_sb(b, o + 7, 99) in let z8 = fr_sb(b, o + 8, 112) in let z9 = fr_sb(b, o + 9, 117) in let z10 = fr_sb(b, o + 10, 34) in let z11 = fr_sb(b, o + 11, 58) in let z12 = fr_sb(b, o + 12, 91) in let z13 = fr_sb(b, o + 13, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;

/// Return pool offset for static literal sn tmem.
effect(mmap) fn p_sn_tmem(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 93) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 111) in let z5 = fr_sb(b, o + 5, 112) in let z6 = fr_sb(b, o + 6, 95) in let z7 = fr_sb(b, o + 7, 109) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 109) in let z10 = fr_sb(b, o + 10, 111) in let z11 = fr_sb(b, o + 11, 114) in let z12 = fr_sb(b, o + 12, 121) in let z13 = fr_sb(b, o + 13, 34) in let z14 = fr_sb(b, o + 14, 58) in let z15 = fr_sb(b, o + 15, 91) in let z16 = fr_sb(b, o + 16, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16) & 0;

/// Return pool offset for static literal sn up.
effect(mmap) fn p_sn_up(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 93) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 117) in let z4 = fr_sb(b, o + 4, 112) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 105) in let z7 = fr_sb(b, o + 7, 109) in let z8 = fr_sb(b, o + 8, 101) in let z9 = fr_sb(b, o + 9, 95) in let z10 = fr_sb(b, o + 10, 115) in let z11 = fr_sb(b, o + 11, 101) in let z12 = fr_sb(b, o + 12, 99) in let z13 = fr_sb(b, o + 13, 111) in let z14 = fr_sb(b, o + 14, 110) in let z15 = fr_sb(b, o + 15, 100) in let z16 = fr_sb(b, o + 16, 115) in let z17 = fr_sb(b, o + 17, 34) in let z18 = fr_sb(b, o + 18, 58) in let z19 = fr_sb(b, o + 19, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;

/// Return pool offset for static literal sn end.
effect(mmap) fn p_sn_end(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 125) in let z1 = fr_sb(b, o + 1, 10) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

/// Return pool offset for static literal pr comm.
effect(mmap) fn p_pr_comm(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 123) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 99) in let z3 = fr_sb(b, o + 3, 111) in let z4 = fr_sb(b, o + 4, 109) in let z5 = fr_sb(b, o + 5, 109) in let z6 = fr_sb(b, o + 6, 34) in let z7 = fr_sb(b, o + 7, 58) in let z8 = fr_sb(b, o + 8, 34) in let z9 = fr_sb(b, o + 9, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

/// Return pool offset for static literal pr cpu.
effect(mmap) fn p_pr_cpu(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 44) in let z2 = fr_sb(b, o + 2, 34) in let z3 = fr_sb(b, o + 3, 99) in let z4 = fr_sb(b, o + 4, 112) in let z5 = fr_sb(b, o + 5, 117) in let z6 = fr_sb(b, o + 6, 34) in let z7 = fr_sb(b, o + 7, 58) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal pr mem.
effect(mmap) fn p_pr_mem(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 109) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 109) in let z5 = fr_sb(b, o + 5, 34) in let z6 = fr_sb(b, o + 6, 58) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Return pool offset for static literal pr nice.
effect(mmap) fn p_pr_nice(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 110) in let z3 = fr_sb(b, o + 3, 105) in let z4 = fr_sb(b, o + 4, 99) in let z5 = fr_sb(b, o + 5, 101) in let z6 = fr_sb(b, o + 6, 34) in let z7 = fr_sb(b, o + 7, 58) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal pr pid.
effect(mmap) fn p_pr_pid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 112) in let z3 = fr_sb(b, o + 3, 105) in let z4 = fr_sb(b, o + 4, 100) in let z5 = fr_sb(b, o + 5, 34) in let z6 = fr_sb(b, o + 6, 58) in let z7 = fr_sb(b, o + 7, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// Return pool offset for static literal pr ppid.
effect(mmap) fn p_pr_ppid(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 112) in let z3 = fr_sb(b, o + 3, 112) in let z4 = fr_sb(b, o + 4, 105) in let z5 = fr_sb(b, o + 5, 100) in let z6 = fr_sb(b, o + 6, 34) in let z7 = fr_sb(b, o + 7, 58) in let z8 = fr_sb(b, o + 8, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

/// Return pool offset for static literal pr rss.
effect(mmap) fn p_pr_rss(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 114) in let z3 = fr_sb(b, o + 3, 115) in let z4 = fr_sb(b, o + 4, 115) in let z5 = fr_sb(b, o + 5, 95) in let z6 = fr_sb(b, o + 6, 107) in let z7 = fr_sb(b, o + 7, 105) in let z8 = fr_sb(b, o + 8, 98) in let z9 = fr_sb(b, o + 9, 34) in let z10 = fr_sb(b, o + 10, 58) in let z11 = fr_sb(b, o + 11, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;

/// Return pool offset for static literal pr stat.
effect(mmap) fn p_pr_stat(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 44) in let z1 = fr_sb(b, o + 1, 34) in let z2 = fr_sb(b, o + 2, 115) in let z3 = fr_sb(b, o + 3, 116) in let z4 = fr_sb(b, o + 4, 97) in let z5 = fr_sb(b, o + 5, 116) in let z6 = fr_sb(b, o + 6, 34) in let z7 = fr_sb(b, o + 7, 58) in let z8 = fr_sb(b, o + 8, 34) in let z9 = fr_sb(b, o + 9, 0) in (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;

/// Return pool offset for static literal pr end.
effect(mmap) fn p_pr_end(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 34) in let z1 = fr_sb(b, o + 1, 125) in let z2 = fr_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;

/// Return pool offset for static literal ps total.
effect(mmap) fn p_ps_total(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 116) in let z1 = fr_sb(b, o + 1, 111) in let z2 = fr_sb(b, o + 2, 116) in let z3 = fr_sb(b, o + 3, 97) in let z4 = fr_sb(b, o + 4, 108) in let z5 = fr_sb(b, o + 5, 0) in (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Return pool offset for static literal ps some.
effect(mmap) fn p_ps_some(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 115) in let z1 = fr_sb(b, o + 1, 111) in let z2 = fr_sb(b, o + 2, 109) in let z3 = fr_sb(b, o + 3, 101) in let z4 = fr_sb(b, o + 4, 0) in (z0 + z1 + z2 + z3 + z4) & 0;

/// Return pool offset for static literal ps full.
effect(mmap) fn p_ps_full(b:int, o:int) -> int =
  let z0 = fr_sb(b, o + 0, 102) in let z1 = fr_sb(b, o + 1, 117) in let z2 = fr_sb(b, o + 2, 108) in let z3 = fr_sb(b, o + 3, 108) in let z4 = fr_sb(b, o + 4, 0) in (z0 + z1 + z2 + z3 + z4) & 0;

/// Initialize the static string literal pool in working memory.
effect(mmap) fn fr_init_pool(b:int) -> int =
  let q0 = p_def_root(b, 245760) in let q1 = p_proc_boot(b, 245792) in let q2 = p_proc_up(b, 245824) in let q3 = p_proc_load(b, 245840) in let q4 = p_proc_mem(b, 245856) in let q5 = p_proc_stat(b, 245872) in
  let q6 = p_proc_pcpu(b, 245888) in let q7 = p_proc_pmem(b, 245912) in let q8 = p_proc_pio(b, 245936) in let q9 = p_a_selftest(b, 245960) in let q10 = p_a_status(b, 245976) in let q11 = p_a_snap(b, 245984) in
  let q12 = p_a_init(b, 246000) in let q13 = p_a_boot(b, 246016) in let q14 = p_a_shut(b, 246032) in let q15 = p_f_node(b, 246048) in let q16 = p_f_root(b, 246056) in let q17 = p_s_boot_state(b, 246064) in
  let q18 = p_s_latest(b, 246088) in let q19 = p_s_history(b, 246104) in let q20 = p_s_pending(b, 246120) in let q21 = p_s_shut_file(b, 246136) in let q22 = p_s_tmp_sfx(b, 246168) in let q23 = p_s_unk(b, 246176) in
  let q24 = p_s_json_ext(b, 246184) in let q25 = p_s_mt(b, 246192) in let q26 = p_s_ma(b, 246208) in let q27 = p_s_st(b, 246224) in let q28 = p_s_sf(b, 246240) in let q29 = p_s_n_de(b, 246256) in
  let q30 = p_s_n_ru1(b, 246264) in let q31 = p_s_st_ok(b, 246272) in let q32 = p_s_err_arg(b, 246304) in let q33 = p_s_err_io(b, 246400) in let q34 = p_s_null(b, 246480) in let q35 = p_s_ok_pfx(b, 246488) in
  let q36 = p_s_bid_mid(b, 246512) in let q37 = p_s_state_mid(b, 246528) in let q38 = p_s_lat_mid(b, 246544) in let q39 = p_s_pend_mid(b, 246560) in let q40 = p_s_end_arr(b, 246576) in let q41 = p_s_shut_ok(b, 246584) in
  let q42 = p_s_ts_mid(b, 246648) in let q43 = p_s_end_str(b, 246672) in let q44 = p_s_snap_ok(b, 246680) in let q45 = p_s_init_ok(b, 246728) in let q46 = p_s_same_ok(b, 246768) in let q47 = p_s_rep_ok(b, 246808) in
  let q48 = p_s_cur_mid(b, 246872) in let q49 = p_s_lbid_key(b, 246896) in let q50 = p_s_shut_body1(b, 246920) in let q51 = p_s_shut_body2(b, 246936) in
  let q52 = p_s_shut_body3(b, 246976) in let q53 = p_s_bs_body1(b, 247016) in let q54 = p_s_bs_body2(b, 247040) in let q55 = p_s_bs_body3(b, 247064) in
  let q56 = p_s_bs_body4(b, 247080) in let q57 = p_s_rb_pfx(b, 247104) in let q58 = p_s_rep1(b, 247120) in let q59 = p_s_rep2(b, 247144) in let q60 = p_s_bs_body3(b, 247168) in let q61 = p_s_rep4(b, 247184) in
  let q62 = p_s_bs_body4(b, 247208) in let q63 = p_env_path(b, 247232) in let q64 = p_env_lang(b, 247272) in let q65 = p_cmd_systemctl(b, 247280) in let q66 = p_arg_failed(b, 247304) in let q67 = p_arg_nolegend(b, 247320) in
  let q68 = p_arg_plain(b, 247336) in let q69 = p_arg_nopager(b, 247344) in let q70 = p_cmd_ps(b, 247360) in let q71 = p_arg_eo(b, 247368) in let q72 = p_arg_ps_fmt(b, 247376) in let q73 = p_arg_sort_cpu(b, 247424) in
  let q74 = p_arg_sort_mem(b, 247440) in let q75 = p_cmd_jctl(b, 247456) in let q76 = p_arg_p(b, 247480) in let q77 = p_arg_03(b, 247488) in let q78 = p_arg_since(b, 247496) in let q79 = p_arg_m3m(b, 247504) in
  let q80 = p_arg_n(b, 247520) in let q81 = p_arg_50(b, 247528) in let q82 = p_cmd_df(b, 247536) in let q83 = p_arg_b1(b, 247544) in let q84 = p_arg_slash(b, 247552) in let q85 = p_s_shut_body1(b, 247560) in
  let q86 = p_sn_cpuc(b, 247576) in let q87 = p_sn_err(b, 247592) in let q88 = p_sn_fu(b, 247608) in let q89 = p_sn_kc(b, 247632) in let q90 = p_sn_ma(b, 247664) in let q91 = p_sn_mt(b, 247696) in
  let q92 = p_sn_sf(b, 247712) in let q93 = p_sn_st(b, 247728) in let q94 = p_sn_node(b, 247744) in let q95 = p_sn_pcpu(b, 247760) in let q96 = p_sn_pio(b, 247784) in let q97 = p_sn_pmem(b, 247800) in
  let q98 = p_sn_rfs(b, 247816) in let q99 = p_sn_rtot(b, 247840) in let q100 = p_sn_rused(b, 247856) in let q101 = p_sn_rpct(b, 247872) in let q102 = p_sn_sv(b, 247888) in let q103 = p_sn_tcpu(b, 247928) in
  let q104 = p_sn_tmem(b, 247944) in let q105 = p_sn_up(b, 247968) in let q106 = p_sn_end(b, 247992) in let q107 = p_pr_comm(b, 248000) in let q108 = p_pr_cpu(b, 248016) in let q109 = p_pr_mem(b, 248032) in
  let q110 = p_pr_nice(b, 248040) in let q111 = p_pr_pid(b, 248056) in let q112 = p_pr_ppid(b, 248064) in let q113 = p_pr_rss(b, 248080) in let q114 = p_pr_stat(b, 248096) in let q115 = p_pr_end(b, 248112) in
  let q116 = p_ps_total(b, 248120) in let q117 = p_ps_some(b, 248128) in let q118 = p_ps_full(b, 248136) in
  (q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8 + q9 + q10 + q11 + q12 + q13 + q14 + q15 + q16 + q17 + q18 + q19 + q20 + q21 + q22 + q23 + q24 + q25 + q26 + q27 + q28 + q29 + q30 + q31 + q32 + q33 + q34 + q35 + q36 + q37 + q38 + q39 + q40 + q41 + q42 + q43 + q44 + q45 + q46 + q47 + q48 + q49 + q50 + q51 + q52 + q53 + q54 + q55 + q56 + q57 + q58 + q59 + q60 + q61 + q62 + q63 + q64 + q65 + q66 + q67 + q68 + q69 + q70 + q71 + q72 + q73 + q74 + q75 + q76 + q77 + q78 + q79 + q80 + q81 + q82 + q83 + q84 + q85 + q86 + q87 + q88 + q89 + q90 + q91 + q92 + q93 + q94 + q95 + q96 + q97 + q98 + q99 + q100 + q101 + q102 + q103 + q104 + q105 + q106 + q107 + q108 + q109 + q110 + q111 + q112 + q113 + q114 + q115 + q116 + q117 + q118) & 0;

/// Entry point allocating the runtime buffer and dispatching CLI subcommands.
effect(mmap, openat, read, write, close, time, proc, exit_group) fn main() -> int =
  let b = sys_mmap_rw(262144) in let ip = fr_init_pool(b) in let b0 = b + (ip & 0) in let argc = cli_argc() in let dr = fr_append_cstr(b0, 512, 0, 245760, 500) in
  argc == 2 ? (
    let a1 = fr_copy_argv(b0, 1, 0, 128) in
    fr_cstr_eq(b0, 0, 245960, 64) == 1 ?
      fr_selftest(b0) + ((dr + a1) & 0) :
      fr_emit_cstr(b0, 246304, 1) + ((dr + a1) & 0)
  ) : (
    (argc == 4 || argc == 6) ? (
      let a1 = fr_copy_argv(b0, 1, 0, 128) in let f1 = fr_copy_argv(b0, 2, 1536, 64) in let v1 = fr_copy_argv(b0, 3, 256, 128) in let f1_ok = fr_cstr_eq(b0, 1536, 246048, 32) == 1 && fr_node_valid(b0, 256) == 1 in
      let f2_ok = argc == 4 ? 1 : (
        let f2 = fr_copy_argv(b0, 4, 2048, 64) in let v2 = fr_copy_argv(b0, 5, 512, 500) in
        fr_cstr_eq(b0, 2048, 246056, 32) == 1 && fr_path_safe(b0, 512, 500) == 1 ? 1 + ((f2 + v2) & 0) : 0 + ((f2 + v2) & 0)
      ) in
      (!f1_ok || f2_ok == 0) ? fr_emit_cstr(b0, 246304, 1) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 245976, 32) == 1 ? fr_cmd_status(b0) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 245984, 32) == 1 ? fr_cmd_snapshot(b0) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 246000, 32) == 1 ? fr_cmd_initialize(b0) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 246016, 32) == 1 ? fr_cmd_boot_report(b0) + ((dr + a1 + f1 + v1) & 0) : (
        fr_cstr_eq(b0, 0, 246032, 32) == 1 ? fr_cmd_shutdown_marker(b0) + ((dr + a1 + f1 + v1) & 0) :
        fr_emit_cstr(b0, 246304, 1) + ((dr + a1 + f1 + v1) & 0))))))
    ) : fr_emit_cstr(b0, 246304, 1) + (dr & 0)
  );
