// tools/gs-auto-seccomp/seccomp_gate_common.gs
// Shared LE buffer, read-loop, and header helpers for seccomp gates.

/// Load masked unsigned byte at buffer offset o.
effect(mmap) fn ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Store masked low byte v at buffer offset o.
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Read little-endian 32-bit unsigned value from buffer offset o.
effect(mmap) fn g32(b:int, o:int) -> int =
  ub(b, o) | (ub(b, o + 1) << 8) | (ub(b, o + 2) << 16) | (ub(b, o + 3) << 24);
/// Write little-endian 32-bit integer v at buffer offset o.
effect(mmap) fn p32(b:int, o:int, v:int) -> int =
  let t0 = sb(b, o, v & 255) in
  let t1 = sb(b, o + 1, (v >> 8) & 255) in
  let t2 = sb(b, o + 2, (v >> 16) & 255) in
  let t3 = sb(b, o + 3, (v >> 24) & 255) in
  (t0 + t1 + t2 + t3) & 0;
/// Iteration step reading input bytes into buffer b.
effect(fs_ro, mmap) fn rd_s(off:int, i:int, b:int) -> int =
  let rem = 65536 - off in
  rem <= 0 ? off : (
    let n = sys_read(0, b + off, rem) in
    n <= 0 ? off : off + n + (i & 0)
  );
/// Return 1 if buffer begins with a valid cBPF gate header.
effect(mmap) fn hdr_ok(b:int) -> int =
  (ub(b, 0) == 83 && ub(b, 1) == 67 && ub(b, 2) == 65 && ub(b, 3) == 78 &&
   ub(b, 4) == 95 && ub(b, 5) == 79 && ub(b, 6) == 75 && ub(b, 7) == 10) ? 1 : 0;
