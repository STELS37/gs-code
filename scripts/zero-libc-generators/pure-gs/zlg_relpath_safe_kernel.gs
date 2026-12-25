// Pure-GS Zero-Libc Relative Path Traversal Validator (C-FREEZE: zero C).
// Non-recursive mirror of has_parent_traversal() across 259/260 scripts/zero-libc-generators/*.c.
// Input:  buf[0]=len (0..62), buf[1..len]=ASCII path bytes.
// Output: buf[0]=safe(1/0), buf[1]=err_mask (1=len, 2=leading_slash, 4=nul, 8=backslash, 16=dotdot).

fn rp_dotdot(buf: ints, len: int, i: int) -> int =
  (i >= len) ? 0 : (
    let c = ints_get(buf, 1 + i, 0) in
    (c == 46 && i + 1 < len && ints_get(buf, 2 + i, 0) == 46) ? (
      let left_ok = (i == 0 || ints_get(buf, i, 0) == 47) ? 1 : 0 in
      let right_ok = (i + 2 == len || ints_get(buf, 3 + i, 0) == 47) ? 1 : 0 in
      (left_ok == 1 && right_ok == 1) ? 1 : 0
    ) : 0
  );

fn rp_step(buf: ints, len: int, i: int, flags: int) -> int =
  (i >= len) ? flags : (
    let c = ints_get(buf, 1 + i, 0) in
    let f_nul = (c == 0) ? 4 : 0 in
    let f_bs = (c == 92) ? 8 : 0 in
    let f_dd = (rp_dotdot(buf, len, i) == 1) ? 16 : 0 in
    flags | f_nul | f_bs | f_dd
  );

fn rp_4(buf: ints, len: int, i: int, f: int) -> int =
  rp_step(buf, len, i + 3, rp_step(buf, len, i + 2, rp_step(buf, len, i + 1, rp_step(buf, len, i, f))));

fn rp_16(buf: ints, len: int, i: int, f: int) -> int =
  rp_4(buf, len, i + 12, rp_4(buf, len, i + 8, rp_4(buf, len, i + 4, rp_4(buf, len, i, f))));

fn rp_64(buf: ints, len: int, f: int) -> int =
  rp_16(buf, len, 48, rp_16(buf, len, 32, rp_16(buf, len, 16, rp_16(buf, len, 0, f))));

fn zlg_relpath_safe_kernel(buf: ints) -> ints =
  let len = ints_get(buf, 0, 0) in
  (len <= 0 || len > 62) ? ints_set(ints_set(buf, 0, 0), 1, 1) : (
    let lead = (ints_get(buf, 1, 0) == 47) ? 2 : 0 in
    let mask = rp_64(buf, len, lead) in
    let ok = (mask == 0) ? 1 : 0 in
    ints_set(ints_set(buf, 0, ok), 1, mask)
  );
