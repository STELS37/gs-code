// Pure-GS Zero-Libc Canonical Relative .py Path Guard Kernel (C-FREEZE: zero C).
// Exact byte-for-byte mirror of phase2/py_path_guard_gate.c:is_canonical_py_path().
// Non-recursive 64-step state machine handling all path lengths n = 1..62.
// Input region (64 i32 slots):
//   buf[0]    = path byte length n (1..62)
//   buf[1..n] = byte values of path
// Output region:
//   buf[0] = 0 (PATH_OK) or 201 (PATH_INVALID)
//
// Packed state (non-negative int):
//   bit 0      : bad (1 if invalid)
//   bits 1..2  : dots_in_seg (0..3, capped at 3)
//   bits 3..9  : seg_len (0..63)
//   bits 10..16: last_slash_plus1 (0..63; 0 = none)

fn pack_st(bad: int, dots: int, sl: int, ls1: int) -> int =
  bad + (dots * 2) + (sl * 8) + (ls1 * 1024);

fn step_byte(buf: ints, n: int, i: int, st: int) -> int =
  let bad = st & 1 in
  (bad != 0 || i > n) ? st : (
    let dots = (st / 2) & 3 in
    let sl = (st / 8) & 127 in
    let ls1 = (st / 1024) & 127 in
    let c = (i < n) ? ints_get(buf, 1 + i, 0) : 47 in
    ((c == 92) || ((i < n) && (c < 32 || c > 255))) ? pack_st(1, dots, sl, ls1) : (
      (c == 47) ? (
        (sl == 0 || (sl == 1 && dots == 1) || (sl == 2 && dots == 2))
          ? pack_st(1, 0, 0, ls1)
          : pack_st(0, 0, 0, (i < n) ? (i + 1) : ls1)
      ) : (
        let nd = (c == 46) ? ((dots < 3) ? (dots + 1) : 3) : dots in
        pack_st(0, nd, sl + 1, ls1)
      )
    )
  );

fn step4(buf: ints, n: int, i: int, st: int) -> int =
  step_byte(buf, n, i + 3,
    step_byte(buf, n, i + 2,
      step_byte(buf, n, i + 1,
        step_byte(buf, n, i, st))));

fn step16(buf: ints, n: int, i: int, st: int) -> int =
  step4(buf, n, i + 12,
    step4(buf, n, i + 8,
      step4(buf, n, i + 4,
        step4(buf, n, i, st))));

fn step64(buf: ints, n: int, st: int) -> int =
  step16(buf, n, 48,
    step16(buf, n, 32,
      step16(buf, n, 16,
        step16(buf, n, 0, st))));

fn is_canonical_py_path(buf: ints, n: int) -> int =
  (n < 4 || n > 62) ? 0 : (
    (ints_get(buf, 1, 0) == 47) ? 0 : (
      (ints_get(buf, n - 2, 0) != 46 || ints_get(buf, n - 1, 0) != 112 || ints_get(buf, n, 0) != 121) ? 0 : (
        let fin = step64(buf, n, 0) in
        ((fin & 1) != 0) ? 0 : (
          let ls1 = (fin / 1024) & 127 in
          ((n - ls1) == 3) ? 0 : 1
        )
      )
    )
  );

fn py_path_guard_kernel(buf: ints) -> ints =
  let n = ints_get(buf, 0, 0) in
  ints_set(buf, 0, (is_canonical_py_path(buf, n) == 1) ? 0 : 201);
