// Pure-GS Zero-Libc Verifier Exit-Code & Verdict Policy Engine (C-FREEZE: zero C).
// Non-recursive mirror of final ok/exit verdict across 259/260 scripts/zero-libc-generators/*.c.
// Input:  buf[0]=entries, [1]=pass, [2]=elf_checked, [3]=exec_ok, [4]=zero_libc, [5]=failed.
// Output: buf[0]=ok(1/0), buf[1]=exit_code(0/1), buf[2]=err_mask.

fn zlg_gate_verdict_kernel(buf: ints) -> ints =
  let entries = ints_get(buf, 0, 0) in
  let pass = ints_get(buf, 1, 0) in
  let elf_checked = ints_get(buf, 2, 0) in
  let exec_ok = ints_get(buf, 3, 0) in
  let zero_libc = ints_get(buf, 4, 0) in
  let failed = ints_get(buf, 5, 0) in
  let m0 = (entries <= 0) ? 1 : 0 in
  let m1 = (failed > 0) ? 2 : 0 in
  let m2 = (pass != entries) ? 4 : 0 in
  let m3 = (exec_ok != elf_checked) ? 8 : 0 in
  let m4 = (zero_libc != elf_checked) ? 16 : 0 in
  let mask = m0 | m1 | m2 | m3 | m4 in
  let ok = (mask == 0) ? 1 : 0 in
  let ec = (mask == 0) ? 0 : 1 in
  ints_set(ints_set(ints_set(buf, 0, ok), 1, ec), 2, mask);
