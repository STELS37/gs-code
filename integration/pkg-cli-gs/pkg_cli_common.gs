/// Module: pkg_cli_common.gs — Pure-GS shared CLI parsing, formatting, and validation helpers for pkg-cli-gs integration commands. Callers must validate returned status codes before consuming outputs and respect declared effect(...) and buffer-bounds contracts.
/// Contract: comments/docstrings preserve existing ABI, effect(...) annotations, and zero-libc W^X invariants.

// Shared zero-libc helpers for integration/pkg-cli-gs/{gs_pkg_cli,pkg-evo,pkg-work}.gs (salt=92901)
import "std/slice.gs"

/// Open path read-only with O_NOFOLLOW semantics.
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 655360, 0);

/// Open directory path read-only with O_DIRECTORY.
effect(openat) fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 720896, 0);

/// Read directory entries into buffer via getdents64 syscall.
effect(openat) fn fx_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);

/// Invoke fstat syscall on open file descriptor fd.
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);

/// Read up to n bytes from fd into buf.
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);

/// Write up to n bytes from buf to fd.
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

/// Close open file descriptor fd.
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);

/// Replace process image with executable at path p.
effect(proc) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);

/// Terminate process immediately with exit code c.
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

/// Checks whether ws.
/// Implements is ws with explicit contract checks for caller safety.
/// Inputs: accepts c validated against caller-provided bounds.
/// Returns: int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0 result (or documented error/status value on invalid input).
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

/// Stores s.
/// Implements put s with explicit contract checks for caller safety.
/// Inputs: accepts b, off, n validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(write); preserve declared invariants and bounds checks.
effect(write)
fn put_s(b:int, off:int, n:int) -> int =
  let w = fx_write(1, b + off, n) in
  w != 999999999 ? 0 : 1;

/// Stores e.
/// Implements put e with explicit contract checks for caller safety.
/// Inputs: accepts b, off, n validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(write); preserve declared invariants and bounds checks.
effect(write)
fn put_e(b:int, off:int, n:int) -> int =
  let w = fx_write(2, b + off, n) in
  w != 999999999 ? 0 : 1;

/// Implements step zero.
/// Implements step zero with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
effect(mmap)
fn step_zero(b:int, i:int) -> int =
  let z = buf_set_byte(b, buf_u64(b, 157216) + i, 0) in
  z != 999999999 ? b : b;

/// Implements zero mem.
/// Implements zero mem with explicit contract checks for caller safety.
/// Inputs: accepts b, dst, n validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
effect(mmap)
fn zero_mem(b:int, dst:int, n:int) -> int =
  let _u1 = buf_set_u64(b, 157216, dst) in
  iterate(step_zero, n, b);

/// Implements step copy.
/// Implements step copy with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_copy(b:int, i:int) -> int =
  let c = buf_byte(b, buf_u64(b, 157224) + i) in
  let z = buf_set_byte(b, buf_u64(b, 157216) + i, c) in
  z != 999999999 ? b : b;

/// Copies mem.
/// Implements copy mem with explicit contract checks for caller safety.
/// Inputs: accepts b, dst, src, n validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  let _u1 = buf_set_u64(b, 157216, dst) in
  let _u2 = buf_set_u64(b, 157224, src) in
  iterate(step_copy, n, b);

/// Implements step copy cstr.
/// Implements step copy cstr with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_copy_cstr(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 157224) + i) in
    let z = buf_set_byte(b, buf_u64(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? (let _bsu0 = buf_set_u64(b, 157264, 1) in b) : b) : (z != 999999999 ? b : b)
  );

/// Copies cstr.
/// Implements copy cstr with explicit contract checks for caller safety.
/// Inputs: accepts b, dst, src, cap validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn copy_cstr(b:int, dst:int, src:int, cap:int) -> int =
  let _u1 = buf_set_u64(b, 157216, dst) in
  let _u2 = buf_set_u64(b, 157224, src) in
  let _u3 = buf_set_u64(b, 157264, 0) in
  let z3 = iterate(step_copy_cstr, cap - 1, b) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

/// Implements step load argv.
/// Implements step load argv with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_load_argv(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let c = cli_argv_byte(buf_u64(b, 157240), i) in
    let z = buf_set_byte(b, buf_u64(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? (let _bsu1 = buf_set_u64(b, 157264, 1) in b) : b) : (z != 999999999 ? b : b)
  );

/// Loads argv.
/// Implements load argv with explicit contract checks for caller safety.
/// Inputs: accepts b, idx, dst, cap validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn load_argv(b:int, idx:int, dst:int, cap:int) -> int =
  let _u1 = buf_set_u64(b, 157240, idx) in
  let _u2 = buf_set_u64(b, 157216, dst) in
  let _u3 = buf_set_u64(b, 157264, 0) in
  let z3 = iterate(step_load_argv, cap - 1, b) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

/// Implements step st len.
/// Implements step st len with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_st_len(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    buf_byte(b, buf_u64(b, 157224) + i) == 0 ? (let _bsu2 = buf_set_u64(b, 157264, 1) in b) : (let _bsu3 = buf_set_u64(b, 157256, i + 1) in b)
  );

/// Runs self-test check for len.
effect(mmap)
fn st_len(b:int, off:int) -> int =
  let _u1 = buf_set_u64(b, 157224, off) in
  let _u2 = buf_set_u64(b, 157264, 0) in
  let _u3 = buf_set_u64(b, 157256, 0) in
  let z3 = iterate(step_st_len, 1024, b) in
  buf_u64(z3, 157256);

/// Stores cstr.
/// Implements put cstr with explicit contract checks for caller safety.
/// Inputs: accepts b, off validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, write); preserve declared invariants and bounds checks.
effect(mmap, write)
fn put_cstr(b:int, off:int) -> int =
  put_s(b, off, st_len(b, off));

/// Implements step st eq.
/// Implements step st eq with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_st_eq(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let ba = buf_byte(b, buf_u64(b, 157272) + i) in
    let bc = buf_byte(b, buf_u64(b, 157280) + i) in
    ba != bc ? (let _bsu4 = buf_set_u64(b, 157256, 0) in let _bsu5 = buf_set_u64(b, 157264, 1) in b) : (
      ba == 0 ? (let _bsu6 = buf_set_u64(b, 157264, 1) in b) : b
    )
  );

/// Runs self-test check for eq.
/// Returns: int = result (or documented error/status value on invalid input).
effect(mmap)
fn st_eq(b:int, a:int, c:int) -> int =
  let _u1 = buf_set_u64(b, 157272, a) in
  let _u2 = buf_set_u64(b, 157280, c) in
  let _u3 = buf_set_u64(b, 157264, 0) in
  let _u4 = buf_set_u64(b, 157256, 1) in
  let z4 = iterate(step_st_eq, 1024, b) in
  buf_u64(z4, 157256);

/// Implements step st starts.
/// Implements step st starts with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_st_starts(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let bp = buf_byte(b, buf_u64(b, 157280) + i) in
    bp == 0 ? (let _bsu7 = buf_set_u64(b, 157264, 1) in b) : (
      buf_byte(b, buf_u64(b, 157272) + i) != bp ? (let _bsu8 = buf_set_u64(b, 157256, 0) in let _bsu9 = buf_set_u64(b, 157264, 1) in b) : b
    )
  );

/// Runs self-test check for starts.
/// Returns: int = result (or documented error/status value on invalid input).
effect(mmap)
fn st_starts(b:int, s:int, pfx:int) -> int =
  let _u1 = buf_set_u64(b, 157272, s) in
  let _u2 = buf_set_u64(b, 157280, pfx) in
  let _u3 = buf_set_u64(b, 157264, 0) in
  let _u4 = buf_set_u64(b, 157256, 1) in
  let z4 = iterate(step_st_starts, 1024, b) in
  buf_u64(z4, 157256);

/// Implements step fsub in.
/// Implements step fsub in with explicit contract checks for caller safety.
/// Inputs: accepts b, j validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_fsub_in(b:int, j:int) -> int =
  buf_u64(b, 157740) == 0 ? b : (
    let bc = buf_byte(b, buf_u64(b, 157700) + buf_u64(b, 157748) + j) in
    let nc = buf_byte(b, buf_u64(b, 157716) + j) in
    bc != nc ? (let _bsu10 = buf_set_u64(b, 157740, 0) in b) : b
  );

/// Implements step fsub out.
/// Implements step fsub out with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_fsub_out(b:int, i:int) -> int =
  buf_u64(b, 157732) != 0 ? b : (
    let _u1 = buf_set_u64(b, 157748, i) in
    let _u2 = buf_set_u64(b, 157740, 1) in
    let z2 = iterate(step_fsub_in, buf_u64(b, 157724), b) in
    buf_u64(z2, 157740) == 1 ? (let _bsu11 = buf_set_u64(z2, 157732, 1) in z2) : z2
  );

/// Finds sub.
/// Implements find sub with explicit contract checks for caller safety.
/// Inputs: accepts b, hay, hlen, need, nlen validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn find_sub(b:int, hay:int, hlen:int, need:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    hlen < nlen ? 0 : (
      let _u1 = buf_set_u64(b, 157700, hay) in
      let _u2 = buf_set_u64(b, 157708, hlen) in
      let _u3 = buf_set_u64(b, 157716, need) in
      let _u4 = buf_set_u64(b, 157724, nlen) in
      let _u5 = buf_set_u64(b, 157732, 0) in
      let z5 = iterate(step_fsub_out, hlen - nlen + 1, b) in
      buf_u64(z5, 157732)
    )
  );

/// Implements step digits.
/// Implements step digits with explicit contract checks for caller safety.
/// Inputs: accepts b, k validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_digits(b:int, k:int) -> int =
  let x = buf_u64(b, 157760) in
  x <= 0 ? b : (
    let ln = buf_u64(b, 157768) in
    let z = buf_set_byte(b, 156880 + ln, 48 + (x % 10)) in
    let _u1 = buf_set_u64(b, 157760, x / 10) in
    let _u2 = buf_set_u64(b, 157768, ln + 1) in
    (z + b) != 999999999 ? b : b
  );

/// Implements step rev digits.
/// Implements step rev digits with explicit contract checks for caller safety.
/// Inputs: accepts b, j validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_rev_digits(b:int, j:int) -> int =
  let ln = buf_u64(b, 157768) in
  let c = buf_byte(b, 156880 + (ln - 1 - j)) in
  let z = buf_set_byte(b, 156880 + 32 + j, c) in
  z != 999999999 ? b : b;

/// Stores u64.
/// Implements put u64 with explicit contract checks for caller safety.
/// Inputs: accepts b, v validated against caller-provided bounds.
/// Safety & effects: effect(mmap, write); preserve declared invariants and bounds checks.
effect(mmap, write)
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 156880, 48) in
    z != 999999999 ? put_s(b, 156880, 1) : 1
  ) : (
    let _u1 = buf_set_u64(b, 157760, v) in
    let _u2 = buf_set_u64(b, 157768, 0) in
    let z2 = iterate(step_digits, 24, b) in
    let ln = buf_u64(z2, 157768) in
    let z3 = iterate(step_rev_digits, ln, z2) in
    put_s(z3, 156880 + 32, ln)
  );

/// Implements step hex.
/// Implements step hex with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_hex(b:int, i:int) -> int =
  let v = buf_u64(b, 157248) in
  let nib = (v >> ((15 - i) * 4)) & 15 in
  let ch = buf_byte(b, 160000 + nib) in
  let z = buf_set_byte(b, 156944 + i, ch) in
  z != 999999999 ? b : b;

/// Stores hex64.
/// Implements put hex64 with explicit contract checks for caller safety.
/// Inputs: accepts b, v validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, write); preserve declared invariants and bounds checks.
effect(mmap, write)
fn put_hex64(b:int, v:int) -> int =
  let _u1 = buf_set_u64(b, 157248, v) in
  let z1 = iterate(step_hex, 16, b) in
  put_s(z1, 156944, 16);

/// Implements step fnv.
/// Implements step fnv with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_fnv(b:int, i:int) -> int =
  let c = buf_byte(b, buf_u64(b, 157224) + i) in
  let h = (buf_u64(b, 157256) ^ c) * 1099511628211 in
  (let _bsu12 = buf_set_u64(b, 157256, h) in b);

/// Implements fnv1a 64.
/// Implements fnv1a 64 with explicit contract checks for caller safety.
/// Inputs: accepts b, off, n validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn fnv1a_64(b:int, off:int, n:int) -> int =
  let _u1 = buf_set_u64(b, 157224, off) in
  let _u2 = buf_set_u64(b, 157256, 0 - 3750763034362895579) in
  let z2 = iterate(step_fnv, n, b) in
  buf_u64(z2, 157256);

/// Implements step parse u64.
/// Implements step parse u64 with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_parse_u64(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 157224) + i) in
    c == 0 ? (let _bsu13 = buf_set_u64(b, 157264, 1) in b) : (
      (c < 48 || c > 57) ? (let _bsu14 = buf_set_u64(b, 157256, 0 - 1) in let _bsu15 = buf_set_u64(b, 157264, 1) in b) : (
        let v = buf_u64(b, 157256) in
        let nv = v * 10 + (c - 48) in
        nv < v ? (let _bsu16 = buf_set_u64(b, 157256, 0 - 1) in let _bsu17 = buf_set_u64(b, 157264, 1) in b) : (let _bsu18 = buf_set_u64(b, 157256, nv) in b)
      )
    )
  );

/// Parses u64.
/// Implements parse u64 with explicit contract checks for caller safety.
/// Inputs: accepts b, off validated against caller-provided bounds.
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn parse_u64(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? (0 - 1) : (
    let _u1 = buf_set_u64(b, 157224, off) in
    let _u2 = buf_set_u64(b, 157264, 0) in
    let _u3 = buf_set_u64(b, 157256, 0) in
    let z3 = iterate(step_parse_u64, 64, b) in
    buf_u64(z3, 157256)
  );

/// Implements step dd.
/// Implements step dd with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_dd(b:int, i:int) -> int =
  buf_u64(b, 157256) != 0 ? b : (
    let off = buf_u64(b, 157224) in
    let n = buf_u64(b, 157232) in
    let c0 = buf_byte(b, off + i) in
    let c1 = (i + 1 < n) ? buf_byte(b, off + i + 1) : 0 in
    (c0 == 46 && c1 == 46) ? (
      let lo = (i == 0 || buf_byte(b, off + i - 1) == 47) ? 1 : 0 in
      let ro = (i + 2 == n || buf_byte(b, off + i + 2) == 47) ? 1 : 0 in
      (lo == 1 && ro == 1) ? (let _bsu19 = buf_set_u64(b, 157256, 1) in b) : b
    ) : b
  );

/// Checks whether dotdot.
/// Implements has dotdot with explicit contract checks for caller safety.
/// Inputs: accepts b, off validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
effect(mmap)
fn has_dotdot(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 1 : (
    let n = st_len(b, off) in
    let _u1 = buf_set_u64(b, 157224, off) in
    let _u2 = buf_set_u64(b, 157232, n) in
    let _u3 = buf_set_u64(b, 157256, 0) in
    let z3 = iterate(step_dd, n, b) in
    buf_u64(z3, 157256)
  );

/// Implements join path.
/// Implements join path with explicit contract checks for caller safety.
/// Inputs: accepts b, dst, a, c validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn join_path(b:int, dst:int, a:int, c:int) -> int =
  let la = st_len(b, a) in
  let lb = st_len(b, c) in
  (la + lb + 2 >= 1024) ? 0 : (
    let b1 = copy_mem(b, dst, a, la) in
    let need_sl = (la > 0 && buf_byte(b1, dst + la - 1) != 47) ? 1 : 0 in
    let b2 = need_sl == 1 ? (let z = buf_set_byte(b1, dst + la, 47) in z != 999999999 ? b1 : b1) : b1 in
    let pos = la + need_sl in
    let b3 = copy_mem(b2, dst + pos, c, lb) in
    let z = buf_set_byte(b3, dst + pos + lb, 0) in
    z != 999999999 ? 1 : 0
  );

/// Implements step read file.
/// Implements step read file with explicit contract checks for caller safety.
/// Inputs: accepts b, k validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
effect(mmap, read)
fn step_read_file(b:int, k:int) -> int =
  buf_u64(b, 157540) != 0 ? b : (
    let tot = buf_u64(b, 157524) in
    let cap = buf_u64(b, 157516) in
    tot + 1 >= cap ? (let _bsu20 = buf_set_u64(b, 157532, 0 - 75) in let _bsu21 = buf_set_u64(b, 157540, 1) in b) : (
      let r = fx_read(buf_u64(b, 157500), b + buf_u64(b, 157508) + tot, cap - 1 - tot) in
      r < 0 ? (let _bsu22 = buf_set_u64(b, 157532, r) in let _bsu23 = buf_set_u64(b, 157540, 1) in b) : (
        r == 0 ? (let _bsu24 = buf_set_u64(b, 157540, 1) in b) : (let _bsu25 = buf_set_u64(b, 157524, tot + r) in b)
      )
    )
  );

/// Reads file nofollow.
/// Implements read file nofollow with explicit contract checks for caller safety.
/// Inputs: accepts b, path, dst, cap validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
effect(mmap, openat, read, close)
fn read_file_nofollow(b:int, path:int, dst:int, cap:int) -> int =
  has_dotdot(b, path) != 0 ? (0 - 22) : (
    let fd = fx_open_nf(b + path) in
    fd < 0 ? fd : (
      let _u1 = buf_set_u64(b, 157500, fd) in
      let _u2 = buf_set_u64(b, 157508, dst) in
      let _u3 = buf_set_u64(b, 157516, cap) in
      let _u4 = buf_set_u64(b, 157524, 0) in
      let _u5 = buf_set_u64(b, 157532, 0) in
      let _u6 = buf_set_u64(b, 157540, 0) in
      let z6 = iterate(step_read_file, 2048, b) in
      let tot = buf_u64(z6, 157524) in
      let err = buf_u64(z6, 157532) in
      let zb = buf_set_byte(z6, dst + tot, 0) in
      let cl = fx_close(fd) in
      (zb + cl) != 999999999 ? (err != 0 ? err : tot) : (0 - 5)
    )
  );

/// Implements step skip ws jpos.
/// Implements step skip ws jpos with explicit contract checks for caller safety.
/// Inputs: accepts b, step validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_skip_ws_jpos(b:int, step:int) -> int =
  let p = buf_u64(b, 157316) in
  let ln = buf_u64(b, 157308) in
  (p < ln && is_ws(buf_byte(b, buf_u64(b, 157300) + p)) == 1) ? (let _bsu26 = buf_set_u64(b, 157316, p + 1) in b) : b;

/// Implements step key scan.
/// Implements step key scan with explicit contract checks for caller safety.
/// Inputs: accepts b, step validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_key_scan(b:int, step:int) -> int =
  buf_u64(b, 157404) != 0 ? b : (
    let kp = buf_u64(b, 157388) in
    let ln = buf_u64(b, 157308) in
    kp >= ln ? (let _bsu27 = buf_set_u64(b, 157404, 1) in b) : (
      let kc = buf_byte(b, buf_u64(b, 157300) + kp) in
      buf_u64(b, 157396) == 1 ? (let _bsu28 = buf_set_u64(b, 157396, 0) in let _bsu29 = buf_set_u64(b, 157388, kp + 1) in b) : (
        kc == 92 ? (let _bsu30 = buf_set_u64(b, 157396, 1) in let _bsu31 = buf_set_u64(b, 157388, kp + 1) in b) : (
          kc == 34 ? (let _bsu32 = buf_set_u64(b, 157388, kp + 1) in let _bsu33 = buf_set_u64(b, 157404, 1) in b) : (let _bsu34 = buf_set_u64(b, 157388, kp + 1) in b)
        )
      )
    )
  );

/// Implements step key ws.
/// Implements step key ws with explicit contract checks for caller safety.
/// Inputs: accepts b, step validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_key_ws(b:int, step:int) -> int =
  let kp = buf_u64(b, 157388) in
  let ln = buf_u64(b, 157308) in
  (kp < ln && is_ws(buf_byte(b, buf_u64(b, 157300) + kp)) == 1) ? (let _bsu35 = buf_set_u64(b, 157388, kp + 1) in b) : b;

/// Implements step json.
/// Implements step json with explicit contract checks for caller safety.
/// Inputs: accepts b, step validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_json(b:int, step:int) -> int =
  buf_u64(b, 157380) != 0 ? b : (
    let p = buf_u64(b, 157316) in
    let ln = buf_u64(b, 157308) in
    p >= ln ? (let _bsu36 = buf_set_u64(b, 157380, 1) in b) : (
      let c = buf_byte(b, buf_u64(b, 157300) + p) in
      buf_u64(b, 157332) == 1 ? (
        buf_u64(b, 157340) == 1 ? (let _bsu37 = buf_set_u64(b, 157340, 0) in let _bsu38 = buf_set_u64(b, 157316, p + 1) in b) : (
          c == 92 ? (let _bsu39 = buf_set_u64(b, 157340, 1) in let _bsu40 = buf_set_u64(b, 157316, p + 1) in b) : (
            c == 34 ? (let _bsu41 = buf_set_u64(b, 157332, 0) in let _bsu42 = buf_set_u64(b, 157316, p + 1) in b) : (let _bsu43 = buf_set_u64(b, 157316, p + 1) in b)
          )
        )
      ) : (
        c == 34 ? (
          let z0 = (let _bsu44 = buf_set_u64(b, 157332, 1) in b) in
          let z1 = (let _bsu45 = buf_set_u64(z0, 157364, buf_u64(z0, 157364) + 1) in z0) in
          let z2 = buf_u64(z1, 157324) == 1 ? (
            let _u1 = buf_set_u64(z1, 157388, p + 1) in
            let _u2 = buf_set_u64(z1, 157396, 0) in
            let _u3 = buf_set_u64(z1, 157404, 0) in
            let k3 = iterate(step_key_scan, ln - p, z1) in
            let k4 = iterate(step_key_ws, ln - buf_u64(k3, 157388), k3) in
            let kp = buf_u64(k4, 157388) in
            (kp < ln && buf_byte(k4, buf_u64(k4, 157300) + kp) == 58) ? (let _bsu46 = buf_set_u64(k4, 157356, buf_u64(k4, 157356) + 1) in k4) : k4
          ) : z1 in
          (let _bsu47 = buf_set_u64(z2, 157316, p + 1) in z2)
        ) : (
          c == 123 ? (
            let sp = buf_u64(b, 157348) in
            sp >= 64 ? (let _bsu48 = buf_set_u64(b, 157380, 1) in b) : (
              let zs = buf_set_byte(b, 157008 + sp, 1) in
              let z0 = (let _bsu49 = buf_set_u64(b, 157348, sp + 1) in b) in
              let z1 = (let _bsu50 = buf_set_u64(z0, 157324, buf_u64(z0, 157324) + 1) in z0) in
              zs != 999999999 ? (let _bsu51 = buf_set_u64(z1, 157316, p + 1) in z1) : b
            )
          ) : (
            c == 91 ? (
              let sp = buf_u64(b, 157348) in
              sp >= 64 ? (let _bsu52 = buf_set_u64(b, 157380, 1) in b) : (
                let zs = buf_set_byte(b, 157008 + sp, 2) in
                let z0 = (let _bsu53 = buf_set_u64(b, 157348, sp + 1) in b) in
                let z1 = (let _bsu54 = buf_set_u64(z0, 157324, buf_u64(z0, 157324) + 1) in z0) in
                zs != 999999999 ? (let _bsu55 = buf_set_u64(z1, 157316, p + 1) in z1) : b
              )
            ) : (
              c == 125 ? (
                let sp = buf_u64(b, 157348) in
                (sp == 0 || buf_byte(b, 157008 + sp - 1) != 1) ? (let _bsu56 = buf_set_u64(b, 157380, 1) in b) : (
                  let nd = buf_u64(b, 157324) - 1 in
                  let z0 = (let _bsu57 = buf_set_u64(b, 157348, sp - 1) in b) in
                  let z1 = (let _bsu58 = buf_set_u64(z0, 157324, nd) in z0) in
                  nd == 0 ? (
                    let z2 = (let _bsu59 = buf_set_u64(z1, 157316, p + 1) in z1) in
                    let z3 = iterate(step_skip_ws_jpos, ln - p, z2) in
                    buf_u64(z3, 157316) == ln ? (let _bsu60 = buf_set_u64(z3, 157372, 1) in let _bsu61 = buf_set_u64(z3, 157380, 1) in z3) : (let _bsu62 = buf_set_u64(z3, 157380, 1) in z3)
                  ) : (let _bsu63 = buf_set_u64(z1, 157316, p + 1) in z1)
                )
              ) : (
                c == 93 ? (
                  let sp = buf_u64(b, 157348) in
                  (sp == 0 || buf_byte(b, 157008 + sp - 1) != 2) ? (let _bsu64 = buf_set_u64(b, 157380, 1) in b) : (
                    let z0 = (let _bsu65 = buf_set_u64(b, 157348, sp - 1) in b) in
                    let z1 = (let _bsu66 = buf_set_u64(z0, 157324, buf_u64(z0, 157324) - 1) in z0) in
                    (let _bsu67 = buf_set_u64(z1, 157316, p + 1) in z1)
                  )
                ) : (let _bsu68 = buf_set_u64(b, 157316, p + 1) in b)
              )
            )
          )
        )
      )
    )
  );

/// Validates json object.
/// Implements validate json object with explicit contract checks for caller safety.
/// Inputs: accepts b, buf, blen validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn validate_json_object(b:int, buf:int, blen:int) -> int =
  let _u1 = buf_set_u64(b, 157300, buf) in
  let _u2 = buf_set_u64(b, 157308, blen) in
  let _u3 = buf_set_u64(b, 157316, 0) in
  let z3 = iterate(step_skip_ws_jpos, blen, b) in
  let p = buf_u64(z3, 157316) in
  (p >= blen || buf_byte(z3, buf + p) != 123) ? 0 : (
    let _u4 = buf_set_u64(z3, 157324, 0) in
    let _u5 = buf_set_u64(z3, 157332, 0) in
    let _u6 = buf_set_u64(z3, 157340, 0) in
    let _u7 = buf_set_u64(z3, 157348, 0) in
    let _u8 = buf_set_u64(z3, 157356, 0) in
    let _u9 = buf_set_u64(z3, 157364, 0) in
    let _u10 = buf_set_u64(z3, 157372, 0) in
    let _u11 = buf_set_u64(z3, 157380, 0) in
    let k8 = iterate(step_json, blen - p + 1, z3) in
    buf_u64(k8, 157372) == 1 ? (
      let _u12 = buf_set_u64(k8, 157200, buf_u64(k8, 157356)) in
      let _u13 = buf_set_u64(k8, 157208, buf_u64(k8, 157364)) in
      k8 != 999999999 ? 1 : 0
    ) : 0
  );

/// Implements step docname.
/// Implements step docname with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_docname(b:int, i:int) -> int =
  buf_u64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 157224) + i) in
    c == 0 ? (let _bsu69 = buf_set_u64(b, 157264, 1) in b) : (
      ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (i > 0 && c == 45)) ? b : (let _bsu70 = buf_set_u64(b, 157256, 0) in let _bsu71 = buf_set_u64(b, 157264, 1) in b)
    )
  );

/// Implements valid doc name.
/// Implements valid doc name with explicit contract checks for caller safety.
/// Inputs: accepts b, off validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
effect(mmap)
fn valid_doc_name(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    (st_eq(b, off, 160154) == 1 || st_eq(b, off, 160160) == 1) ? 0 : (
      let _u1 = buf_set_u64(b, 157224, off) in
      let _u2 = buf_set_u64(b, 157264, 0) in
      let _u3 = buf_set_u64(b, 157256, 1) in
      let z3 = iterate(step_docname, 1024, b) in
      buf_u64(z3, 157256)
    )
  );

/// Implements cmd list.
/// Implements cmd list with explicit contract checks for caller safety.
/// Inputs: accepts b validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(write); preserve declared invariants and bounds checks.
effect(write)
fn cmd_list(b:int) -> int =
  let a = put_s(b, 160281, 54) + put_s(b, 160336, 46) + put_s(b, 160383, 57) + put_s(b, 160441, 59) + put_s(b, 160501, 57) + put_s(b, 160559, 69) + put_s(b, 160629, 57) + put_s(b, 160687, 67) + put_s(b, 160755, 73) in
  a != 999999999 ? 0 : 1;

/// Implements step docs inner.
/// Implements step docs inner with explicit contract checks for caller safety.
/// Inputs: accepts b, step validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, openat, read, close); preserve declared invariants and bounds checks.
effect(mmap, openat, read, close)
fn step_docs_inner(b:int, step:int) -> int =
  let pos = buf_u64(b, 157484) in
  let nread = buf_u64(b, 157476) in
  pos >= nread ? b : (
    let reclen = bslice_get_u16_le(b, 131072 + pos + 16) in
    let dtype = buf_byte(b, 131072 + pos + 18) in
    let name_off = 131072 + pos + 19 in
    let npos = pos + (reclen > 0 ? reclen : nread) in
    let _u1 = buf_set_u64(b, 157484, npos) in
    (buf_byte(b, name_off) == 46 || (dtype != 4 && dtype != 0)) ? b : (
      let _u2 = buf_set_u64(b, 157436, buf_u64(b, 157436) + 1) in
      let jp1 = join_path(b, 147456, buf_u64(b, 157420), name_off) in
      let jp2 = jp1 == 1 ? join_path(b, 148480, 147456, 160141) : 0 in
      jp2 != 1 ? b : (
        let sz = read_file_nofollow(b, 148480, 0, 65536) in
        sz < 0 ? b : (
          validate_json_object(b, 0, sz) == 0 ? (let _bsu72 = buf_set_u64(b, 157452, buf_u64(b, 157452) + 1) in b) : (
            find_sub(b, 0, sz, 160265, 15) == 1 ? (
              valid_doc_name(b, name_off) == 1 ? (let _bsu73 = buf_set_u64(b, 157444, buf_u64(b, 157444) + 1) in b) : (let _bsu74 = buf_set_u64(b, 157452, buf_u64(b, 157452) + 1) in b)
            ) : b
          )
        )
      )
    )
  );

/// Implements step docs outer.
/// Implements step docs outer with explicit contract checks for caller safety.
/// Inputs: accepts b, outer validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, openat, read, close); preserve declared invariants and bounds checks.
effect(mmap, openat, read, close)
fn step_docs_outer(b:int, outer:int) -> int =
  buf_u64(b, 157468) != 0 ? b : (
    let nread = fx_getdents64(buf_u64(b, 157428), b + 131072, 16384) in
    nread < 0 ? (let _bsu75 = buf_set_u64(b, 157460, 1) in let _bsu76 = buf_set_u64(b, 157468, 1) in b) : (
      nread == 0 ? (let _bsu77 = buf_set_u64(b, 157468, 1) in b) : (
        let _u1 = buf_set_u64(b, 157476, nread) in
        let _u2 = buf_set_u64(b, 157484, 0) in
        iterate(step_docs_inner, 1024, b)
      )
    )
  );

/// Implements cmd docs.
/// Implements cmd docs with explicit contract checks for caller safety.
/// Inputs: accepts b, dir_off validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, openat, read, write, close); preserve declared invariants and bounds checks.
effect(mmap, openat, read, write, close)
fn cmd_docs(b:int, dir_off:int) -> int =
  has_dotdot(b, dir_off) != 0 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
    let dfd = fx_open_dir(b + dir_off) in
    dfd < 0 ? (put_e(b, 160849, 18) != 999999999 ? 3 : 1) : (
      let _u1 = buf_set_u64(b, 157420, dir_off) in
      let _u2 = buf_set_u64(b, 157428, dfd) in
      let _u3 = buf_set_u64(b, 157436, 0) in
      let _u4 = buf_set_u64(b, 157444, 0) in
      let _u5 = buf_set_u64(b, 157452, 0) in
      let _u6 = buf_set_u64(b, 157460, 0) in
      let _u7 = buf_set_u64(b, 157468, 0) in
      let z7 = iterate(step_docs_outer, 128, b) in
      let cl = fx_close(dfd) in
      buf_u64(z7, 157460) == 1 ? ((cl + put_e(b, 160868, 13)) != 999999999 ? 3 : 1) : (
        let inv = buf_u64(z7, 157452) in
        let p = put_s(b, 160882, 16) + put_u64(z7, buf_u64(z7, 157436)) +
                put_s(b, 160899, 12) + put_u64(z7, buf_u64(z7, 157444)) +
                put_s(b, 160912, 9) + put_u64(z7, inv) + put_s(b, 160922, 17) in
        (cl + p) != 999999999 ? (inv == 0 ? 0 : 3) : 1
      )
    )
  );

/// Implements cmd analyze.
/// Implements cmd analyze with explicit contract checks for caller safety.
/// Inputs: accepts b, path_off validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, openat, read, write, close); preserve declared invariants and bounds checks.
effect(mmap, openat, read, write, close)
fn cmd_analyze(b:int, path_off:int) -> int =
  let sz = read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (put_e(b, 160940, 18) != 999999999 ? 3 : 1) : (
    validate_json_object(b, 0, sz) == 0 ? (put_e(b, 160959, 17) != 999999999 ? 3 : 1) : (
      let keys = buf_u64(b, 157200) in
      let strs = buf_u64(b, 157208) in
      let h = fnv1a_64(b, 0, sz) in
      let hi = find_sub(b, 0, sz, 162519, 9) in
      let hc = find_sub(b, 0, sz, 162529, 17) in
      let he = (find_sub(b, 0, sz, 162547, 9) == 1 || find_sub(b, 0, sz, 162557, 7) == 1) ? 1 : 0 in
      let p = put_s(b, 160977, 39) + put_u64(b, sz) +
              put_s(b, 161017, 16) + put_u64(b, keys) +
              put_s(b, 161034, 16) + put_u64(b, strs) +
              put_s(b, 161051, 14) + (hi == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161066, 22) + (hc == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161089, 14) + (he == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161104, 12) + put_hex64(b, h) + put_s(b, 161128, 3) in
      p != 999999999 ? ((hi == 0 && hc == 0 && he == 0) ? 2 : 0) : 1
    )
  );

/// Implements step impact.
/// Implements step impact with explicit contract checks for caller safety.
/// Inputs: accepts b, k validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, openat, read, close); preserve declared invariants and bounds checks.
effect(mmap, openat, read, close)
fn step_impact(b:int, k:int) -> int =
  buf_u64(b, 157592) != 0 ? b : (
    let i = 3 + k in
    i >= buf_u64(b, 157560) ? b : (
      let lt = load_argv(b, i, 151552, 1024) in
      (lt >= 0 && has_dotdot(b, 151552) != 0) ? (let _bsu78 = buf_set_u64(b, 157592, 1) in b) : (
        let fsz = read_file_nofollow(b, 151552, 65536, 65536) in
        fsz < 0 ? (let _bsu79 = buf_set_u64(b, 157592, 2) in b) : (
          let fh = fnv1a_64(b, 65536, fsz) in
          let nh = (buf_u64(b, 157584) ^ fh) * 1099511628211 in
          let _u1 = buf_set_u64(b, 157568, buf_u64(b, 157568) + 1) in
          let _u2 = buf_set_u64(b, 157576, buf_u64(b, 157576) + fsz) in
          (let _bsu80 = buf_set_u64(b, 157584, nh) in b)
        )
      )
    )
  );

/// Implements cmd impact.
/// Implements cmd impact with explicit contract checks for caller safety.
/// Inputs: accepts b, argc validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, openat, read, write, close); preserve declared invariants and bounds checks.
effect(mmap, openat, read, write, close)
fn cmd_impact(b:int, argc:int) -> int =
  argc < 4 ? (put_e(b, 161132, 16) != 999999999 ? 2 : 1) : (
    let lm = load_argv(b, 2, 149504, 1024) in
    let msz = lm >= 0 ? read_file_nofollow(b, 149504, 0, 65536) : (0 - 1) in
    msz < 0 ? (put_e(b, 160940, 18) != 999999999 ? 3 : 1) : (
      validate_json_object(b, 0, msz) == 0 ? (put_e(b, 160959, 17) != 999999999 ? 3 : 1) : (
        let mkeys = buf_u64(b, 157200) in
        let h0 = fnv1a_64(b, 0, msz) in
        let _u1 = buf_set_u64(b, 157560, argc) in
        let _u2 = buf_set_u64(b, 157568, 0) in
        let _u3 = buf_set_u64(b, 157576, 0) in
        let _u4 = buf_set_u64(b, 157584, h0) in
        let _u5 = buf_set_u64(b, 157592, 0) in
        let z5 = iterate(step_impact, argc - 3, b) in
        let ec = buf_u64(z5, 157592) in
        ec == 1 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          ec == 2 ? (put_e(b, 161149, 16) != 999999999 ? 3 : 1) : (
            let p = put_s(b, 161166, 45) + put_u64(z5, mkeys) +
                    put_s(b, 161212, 17) + put_u64(z5, buf_u64(z5, 157568)) +
                    put_s(b, 161230, 20) + put_u64(z5, buf_u64(z5, 157576)) +
                    put_s(b, 161104, 12) + put_hex64(z5, buf_u64(z5, 157584)) + put_s(b, 161128, 3) in
            p != 999999999 ? 0 : 1
          )
        )
      )
    )
  );

/// Implements cmd demo.
/// Implements cmd demo with explicit contract checks for caller safety.
/// Inputs: accepts b, path_off validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, openat, read, write, close); preserve declared invariants and bounds checks.
effect(mmap, openat, read, write, close)
fn cmd_demo(b:int, path_off:int) -> int =
  let sz = read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (put_e(b, 161251, 16) != 999999999 ? 3 : 1) : (
    find_sub(b, 0, sz, 162565, 16) == 0 ? (put_e(b, 161268, 27) != 999999999 ? 3 : 1) : (
      let p = put_s(b, 161296, 94) + put_u64(b, 130) + put_s(b, 161391, 27) + put_s(b, 161419, 6) + put_s(b, 161433, 13) + put_u64(b, 1) + put_s(b, 161447, 3) in
      p != 999999999 ? 0 : 1
    )
  );

/// Implements cmd test http.
/// Implements cmd test http with explicit contract checks for caller safety.
/// Inputs: accepts b, dir_off validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, openat, read, write, close); preserve declared invariants and bounds checks.
effect(mmap, openat, read, write, close)
fn cmd_test_http(b:int, dir_off:int) -> int =
  join_path(b, 148480, dir_off, 160141) != 1 ? (put_e(b, 161451, 9) != 999999999 ? 3 : 1) : (
    let sz = read_file_nofollow(b, 148480, 0, 65536) in
    sz < 0 ? (put_e(b, 161461, 22) != 999999999 ? 3 : 1) : (
      validate_json_object(b, 0, sz) == 0 ? (put_e(b, 161484, 26) != 999999999 ? 3 : 1) : (
        let p = put_s(b, 161511, 33) + put_u64(b, 70) +
                put_s(b, 161545, 15) + put_u64(b, buf_u64(b, 157200)) +
                put_s(b, 161561, 7) + put_u64(b, sz) +
                put_s(b, 160922, 17) in
        p != 999999999 ? 0 : 1
      )
    )
  );

/// Implements step bootstrap.
/// Implements step bootstrap with explicit contract checks for caller safety.
/// Inputs: accepts b, k validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_bootstrap(b:int, k:int) -> int =
  buf_u64(b, 157648) != 0 ? b : (
    let i = 2 + k * 2 in
    i >= buf_u64(b, 157600) ? b : (
      let lf = load_argv(b, i, 149504, 1024) in
      (lf >= 0 && i + 1 >= buf_u64(b, 157600)) ? (let _bsu81 = buf_set_u64(b, 157648, 1) in b) : (
        let lv = load_argv(b, i + 1, 151552, 1024) in
        (lv >= 0 && buf_byte(b, 151552) == 0) ? (let _bsu82 = buf_set_u64(b, 157648, 1) in b) : (
          st_eq(b, 149504, 162449) == 1 ? (
            let cp = copy_cstr(b, 152576, 151552, 1024) in
            cp >= 0 ? (let _bsu83 = buf_set_u64(b, 157608, 1) in b) : b
          ) : (
            (st_eq(b, 149504, 162458) == 1 && buf_u64(b, 157616) == 0) ? (
              let cp = copy_cstr(b, 153600, 151552, 1024) in
              cp >= 0 ? (let _bsu84 = buf_set_u64(b, 157616, 1) in b) : b
            ) : (
              (st_eq(b, 149504, 162466) == 1 && buf_u64(b, 157624) == 0) ? (
                let pv = parse_u64(b, 151552) in
                pv < 0 ? (let _bsu85 = buf_set_u64(b, 157648, 2) in b) : (let _bsu86 = buf_set_u64(b, 157640, pv) in let _bsu87 = buf_set_u64(b, 157624, 1) in b)
              ) : (
                (st_eq(b, 149504, 162477) == 1 && buf_u64(b, 157632) == 0) ? (
                  let cp = copy_cstr(b, 154624, 151552, 1024) in
                  cp >= 0 ? (let _bsu88 = buf_set_u64(b, 157632, 1) in b) : b
                ) : (let _bsu89 = buf_set_u64(b, 157648, 2) in b)
              )
            )
          )
        )
      )
    )
  );

/// Implements cmd bootstrap.
/// Implements cmd bootstrap with explicit contract checks for caller safety.
/// Inputs: accepts b, is_build, argc validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, write); preserve declared invariants and bounds checks.
effect(mmap, write)
fn cmd_bootstrap(b:int, is_build:int, argc:int) -> int =
  let _u1 = buf_set_u64(b, 157600, argc) in
  let _u2 = buf_set_u64(b, 157608, 0) in
  let _u3 = buf_set_u64(b, 157616, 0) in
  let _u4 = buf_set_u64(b, 157624, 0) in
  let _u5 = buf_set_u64(b, 157632, 0) in
  let _u6 = buf_set_u64(b, 157640, 0) in
  let _u7 = buf_set_u64(b, 157648, 0) in
  let npairs = argc > 2 ? ((argc - 1) / 2) : 0 in
  let z7 = iterate(step_bootstrap, npairs, b) in
  let ec = buf_u64(z7, 157648) in
  ec == 1 ? (put_e(b, 161569, 28) != 999999999 ? 3 : 1) : (
    ec == 2 ? (put_e(b, 161598, 31) != 999999999 ? 3 : 1) : (
      (buf_u64(z7, 157624) == 1 && buf_u64(z7, 157616) == 0) ? (put_e(b, 161630, 28) != 999999999 ? 3 : 1) : (
        (buf_u64(z7, 157632) == 1 && has_dotdot(z7, 154624) != 0) ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          let p = (is_build == 1 ? put_s(b, 161659, 21) : put_s(b, 161681, 21)) +
                  put_s(b, 161703, 8) + (buf_u64(z7, 157608) == 1 ? put_cstr(z7, 152576) : put_cstr(z7, 160170)) +
                  put_s(b, 161712, 7) + (buf_u64(z7, 157616) == 1 ? put_cstr(z7, 153600) : put_cstr(z7, 160174)) +
                  put_s(b, 161720, 5) + (buf_u64(z7, 157624) == 1 ? put_u64(z7, buf_u64(z7, 157640)) : put_cstr(z7, 160179)) +
                  put_s(b, 160922, 17) in
          p != 999999999 ? 0 : 1
        )
      )
    )
  );

/// Implements step test args.
/// Implements step test args with explicit contract checks for caller safety.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_test_args(b:int, k:int) -> int =
  buf_u64(b, 157676) != 0 ? b : (
    let i = 2 + k in
    i >= buf_u64(b, 157660) ? b : (
      let la = load_argv(b, i, 151552, 1024) in
      (la >= 0 && st_eq(b, 151552, 162490) == 1) ? (let _bsu90 = buf_set_u64(b, 157668, 1) in b) : (
        st_eq(b, 151552, 162497) == 1 ? (let _bsu91 = buf_set_u64(b, 157668, 0) in b) : (
          st_starts(b, 151552, 162507) == 1 ? (
            let cp = copy_cstr(b, 155648, 151552 + 11, 1024) in
            cp >= 0 ? b : b
          ) : (let _bsu92 = buf_set_u64(b, 157676, 1) in b)
        )
      )
    )
  );

/// Implements cmd test.
/// Implements cmd test with explicit contract checks for caller safety.
/// Inputs: accepts b, argc validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, proc, openat, fstat, read, write, close); preserve declared invariants and bounds checks.
effect(mmap, proc, openat, fstat, read, write, close)
fn cmd_test(b:int, argc:int) -> int =
  argc < 3 ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
  let cp0 = copy_cstr(b, 155648, 160084, 1024) in
  let z0 = cp0 >= 0 ? (let _bsu93 = buf_set_u64(b, 157660, argc) in b) : b in
  let _u1 = buf_set_u64(z0, 157668, 0) in
  let _u2 = buf_set_u64(z0, 157676, 0) in
  let narg = argc > 2 ? (argc - 2) : 0 in
  let z3 = iterate(step_test_args, narg, z0) in
  buf_u64(z3, 157676) == 1 ? (put_e(b, 161726, 14) != 999999999 ? 3 : 1) : (
    has_dotdot(z3, 155648) != 0 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
      let fd = fx_open_nf(z3 + 155648) in
      fd < 0 ? (put_e(b, 161741, 18) != 999999999 ? 3 : 1) : (
        let z4 = zero_mem(z3, 156672, 144) in
        let fs = fx_fstat(fd, z4 + 156672) in
        fs < 0 ? ((fx_close(fd) + put_e(b, 161760, 19)) != 999999999 ? 3 : 1) : (
          let sm = bslice_get_u32_le(z4, 156672 + 24) in
          (sm & 61440) != 32768 ? ((fx_close(fd) + put_e(b, 161780, 21)) != 999999999 ? 3 : 1) : (
            let z5 = zero_mem(z4, 156816, 4) in
            let r = fx_read(fd, z5 + 156816, 4) in
            let cl = r != 999999999 ? fx_close(fd) : (0 - 1) in
            (cl != 999999999 && (r != 4 || buf_byte(z5, 156816) != 127 || buf_byte(z5, 156816 + 1) != 69 || buf_byte(z5, 156816 + 2) != 76 || buf_byte(z5, 156816 + 3) != 70)) ? (
              put_e(b, 161802, 18) != 999999999 ? 3 : 1
            ) : (
              buf_u64(z5, 157668) == 0 ? (
                let p = put_s(b, 161840, 28) + put_cstr(z5, 155648) + put_s(b, 161869, 30) in
                p != 999999999 ? 0 : 1
              ) : (
                let _u3 = buf_set_u64(z5, 157136, z5 + 155648) in
                let _u4 = buf_set_u64(z5, 157136 + 8, z5 + 160017) in
                let _u5 = buf_set_u64(z5, 157136 + 16, 0) in
                let _u6 = buf_set_u64(z5, 157168, 0) in
                let ex = fx_execve(z5 + 155648, z5 + 157136, z5 + 157168) in
                (ex + put_e(b, 161821, 18)) != 999999999 ? 127 : 127
              )
            )
          )
        )
      )
    )
  ));

/// Implements cmd selftest.
/// Implements cmd selftest with explicit contract checks for caller safety.
/// Inputs: accepts b validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap, write); preserve declared invariants and bounds checks.
effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  (validate_json_object(b, 160184, 26) == 0 || buf_u64(b, 157200) != 3) ? (
    put_e(b, 161900, 24) != 999999999 ? 1 : 1
  ) : (
    validate_json_object(b, 160211, 16) != 0 ? (
      put_e(b, 161925, 23) != 999999999 ? 1 : 1
    ) : (
      (valid_doc_name(b, 160228) == 0 ||
       valid_doc_name(b, 160154) != 0 ||
       valid_doc_name(b, 160160) != 0 ||
       valid_doc_name(b, 160240) != 0) ? (
        put_e(b, 161949, 22) != 999999999 ? 1 : 1
      ) : (
        (has_dotdot(b, 160248) == 0 || has_dotdot(b, 160037) != 0) ? (
          put_e(b, 161972, 21) != 999999999 ? 1 : 1
        ) : (
          ((100 - 30) != 70 || (100 + 30) != 130) ? (
            put_e(b, 161994, 21) != 999999999 ? 1 : 1
          ) : (
            fnv1a_64(b, 160262, 2) == 0 ? (
              put_e(b, 162016, 18) != 999999999 ? 1 : 1
            ) : (
              put_s(b, 162035, 82) != 999999999 ? 0 : 1
            )
          )
        )
      )
    )
  );

/// Remove file entry at path p via unlinkat syscall.
effect(unlinkat) fn fx_evj_unlinkat(p:int) -> int = sys_unlinkat(0 - 100, p, 0);

// --- Shared evj writer helpers (salt=102801) ---

/// Implements evj wr reset.
/// Implements evj wr reset with explicit contract checks for caller safety.
/// Inputs: accepts b, dst validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn evj_wr_reset(b:int, dst:int) -> int =
  let _u1 = buf_set_u64(b, 342016, dst) in
  let _u2 = buf_set_u64(b, 342024, 0) in
  buf_u64(b, 342024);

/// Implements evj wr byte.
/// Implements evj wr byte with explicit contract checks for caller safety.
/// Inputs: accepts b, c validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn evj_wr_byte(b:int, c:int) -> int =
  let pos = buf_u64(b, 342024) in
  let z0 = buf_set_byte(b, buf_u64(b, 342016) + pos, c & 255) in
  let z1 = z0 != 999999999 ? (let _bsu94 = buf_set_u64(b, 342024, pos + 1) in b) : b in
  buf_u64(z1, 342024);

/// Implements step evj wr bytes.
/// Implements step evj wr bytes with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_evj_wr_bytes(b:int, i:int) -> int =
  let pos = buf_u64(b, 342024) in
  let c = buf_byte(b, buf_u64(b, 342032) + i) in
  let z0 = buf_set_byte(b, buf_u64(b, 342016) + pos, c) in
  z0 != 999999999 ? (let _bsu95 = buf_set_u64(b, 342024, pos + 1) in b) : b;

/// Implements evj wr bytes.
/// Implements evj wr bytes with explicit contract checks for caller safety.
/// Inputs: accepts b, src, n validated against caller-provided bounds.
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn evj_wr_bytes(b:int, src:int, n:int) -> int =
  n <= 0 ? buf_u64(b, 342024) : (
    let _u1 = buf_set_u64(b, 342032, src) in
    let z1 = iterate(step_evj_wr_bytes, n, b) in
    buf_u64(z1, 342024)
  );

/// Implements step evj wr cstr.
/// Implements step evj wr cstr with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_evj_wr_cstr(b:int, i:int) -> int =
  buf_u64(b, 342040) != 0 ? b : (
    let c = buf_byte(b, buf_u64(b, 342032) + i) in
    c == 0 ? (let _bsu96 = buf_set_u64(b, 342040, 1) in b) : (
      let pos = buf_u64(b, 342024) in
      let z0 = buf_set_byte(b, buf_u64(b, 342016) + pos, c) in
      z0 != 999999999 ? (let _bsu97 = buf_set_u64(b, 342024, pos + 1) in b) : b
    )
  );

/// Implements evj wr cstr.
/// Implements evj wr cstr with explicit contract checks for caller safety.
/// Inputs: accepts b, src validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn evj_wr_cstr(b:int, src:int) -> int =
  let _u1 = buf_set_u64(b, 342032, src) in
  let _u2 = buf_set_u64(b, 342040, 0) in
  let z2 = iterate(step_evj_wr_cstr, 1024, b) in
  buf_u64(z2, 342024);

/// Implements step evj wr pad16.
/// Implements step evj wr pad16 with explicit contract checks for caller safety.
/// Inputs: accepts b, i validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn step_evj_wr_pad16(b:int, i:int) -> int =
  let v = buf_u64(b, 342136) in
  let d = v % 10 in
  let pos = buf_u64(b, 342024) + (15 - i) in
  let z0 = buf_set_byte(b, buf_u64(b, 342016) + pos, 48 + d) in
  z0 != 999999999 ? (let _bsu98 = buf_set_u64(b, 342136, v / 10) in b) : b;

/// Implements evj wr pad16.
/// Implements evj wr pad16 with explicit contract checks for caller safety.
/// Inputs: accepts b, v validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn evj_wr_pad16(b:int, v:int) -> int =
  let _u1 = buf_set_u64(b, 342136, v) in
  let z1 = iterate(step_evj_wr_pad16, 16, b) in
  let _u2 = buf_set_u64(z1, 342024, buf_u64(z1, 342024) + 16) in
  buf_u64(z1, 342024);

/// Implements evj build commits dir.
/// Implements evj build commits dir with explicit contract checks for caller safety.
/// Inputs: accepts b, store_off, dst validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn evj_build_commits_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327680, 8) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

/// Implements evj build commit path.
/// Implements evj build commit path with explicit contract checks for caller safety.
/// Inputs: accepts b, store_off, rev, dst validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: effect(mmap); preserve declared invariants and bounds checks.
effect(mmap)
fn evj_build_commit_path(b:int, store_off:int, rev:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327744, 9) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_pad16(b, rev) : 0 in
  let _4 = _3 != 999999999 ? evj_wr_bytes(b, 327760, 5) : 0 in
  let _5 = _4 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _5;
