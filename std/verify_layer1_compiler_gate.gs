// Pure-GS zero-libc Layer-1 Compiler Gate
// Verifies together:
//   1. .rodata string literals (no init_pool_* / no byte-by-byte string writes)
//   2. arena_init(base, cap) / arena_alloc / arena_reset / arena_hwm / OOM fail-closed
//   3. arithmetic & bitwise ops (/, %, &, |, ^, <<, >>)
//   4. 0-arg helper functions
//   5. Auto-CLI compilation (without manual --cli --no-isolate) with seccomp-BPF active
//   6. Effect-aware DCE (S1 t==160 -> S2/S3 op==38 seq): side-effect let bindings
//      (including ternary sys_write) execute in order without + r * 0 or != 999999999 hacks.

fn l1_zero_arg() -> int = 42;

fn l1_ops_check() -> int =
  let a = 42 / 6 in
  let b = 17 % 5 in
  let c = 12 & 10 in
  let d = 4 | 1 in
  let e = 5 ^ 3 in
  let f = 1 << 3 in
  let g = 16 >> 2 in
  (a == 7 && b == 2 && c == 8 && d == 5 && e == 6 && f == 8 && g == 4) ? 1 : 0;

effect(mmap)
fn l1_arena_check() -> int =
  let raw = k_fx_mmap(4096) in
  raw <= 0 ? 0 :
  let a = arena_init(raw, 4096) in
  a <= 0 ? 0 :
  let c0 = arena_cap(a) == 4096 ? 1 : 0 in
  let u0 = arena_used(a) == 32 ? 1 : 0 in
  let p1 = arena_alloc(a, 10) in
  let c1 = (p1 == a + 32 && arena_used(a) == 48 && arena_allocs(a) == 1) ? 1 : 0 in
  let p2 = arena_alloc(a, 16) in
  let c2 = (p2 == a + 48 && arena_used(a) == 64 && arena_hwm(a) == 64 && arena_allocs(a) == 2) ? 1 : 0 in
  let _w1 = buf_set_byte(p1, 0, 65) in
  let _w2 = buf_set_byte(p2, 0, 90) in
  let c3 = (buf_byte(p1, 0) == 65 && buf_byte(p2, 0) == 90) ? 1 : 0 in
  let oom = arena_alloc(a, 999999) in
  let c4 = (oom == 0 && arena_used(a) == 64) ? 1 : 0 in
  let bad = arena_alloc(a, 0) in
  let c5 = bad == 0 ? 1 : 0 in
  let r = arena_reset(a) in
  let c6 = (r == 0 && arena_used(a) == 32 && arena_hwm(a) == 64) ? 1 : 0 in
  let ok = c0 + u0 + c1 + c2 + c3 + c4 + c5 + c6 in
  ok == 8 ? 1 : 0;

effect(write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let ok_0 = l1_zero_arg() == 42 ? 1 : 0 in
  let ok_ops = l1_ops_check() in
  let ok_ar = l1_arena_check() in
  let pass = (ok_0 + ok_ops + ok_ar) == 3 ? 1 : 0 in
  let _dce = sys_write(1, "GS_DCE_OK\n", 10) in
  let _r = pass == 1 ? sys_write(1, "GS_LAYER1_GATE=PASS\n", 20) : sys_write(1, "GS_LAYER1_GATE=FAIL\n", 20) in
  sys_exit(pass == 1 ? 0 : 1);
