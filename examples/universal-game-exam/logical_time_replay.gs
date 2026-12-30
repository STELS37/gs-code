// Cross-platform deterministic replay core for universal-game-exam mode=4.
// Compiles from ONE GS source via gs_surface_to_tir_bridge -> gs_typed_ir_compiler to:
//   - x86_64-linux-elf64 (native zero-libc)
//   - wasm32-mvp (Node.js WebAssembly)
// Single arena slice a[0..63]:
//   a[0..15]  : state (0=tick, 1=px, 2=py, 3=score, 4=combo, 5=tx, 6=ty, 7=seed, 8=cols,
//               9=hash, 10=accum_ms, 11=last_err, 12=complete, 13=render_count)
//   a[16..21] : elapsed_ms trace
//   a[24..29] : dx trace
//   a[32..37] : dy trace
//   a[40..45] : act trace
//   a[48..53] : ui_flags trace (0=VISIBLE, 1=DROPPED_FRAME, 2=HIDDEN_VIEW, 4=DISCONNECTED_UI)

/// Runs the 6-event logical-time replay trace and returns the final state hash.
effect(pure)
fn main() -> int {
  let a: slice<i64, 64> = arena();

  // Timestamped input trace (salt block 139400):
  //   0: visible 32ms (+1, 0, act=1) -> due=2, render=1, complete=1
  //   1: dropped 32ms (+1, 0, act=1) -> due=2, render=0, complete=1
  //   2: hidden  500ms (-1, +1, act=1) -> state unchanged, complete=0
  //   3: disconn 48ms (+1, +1, act=1) -> state unchanged, complete=0
  //   4: overbuf 176ms (+1, 0, act=1) -> err=6, state unchanged, complete=0
  //   5: visible 20ms (0, +1, act=0) -> due=1, accum_out=4, render=1, complete=1
  a[16] = 32;  a[24] = 1;     a[32] = 0; a[40] = 1; a[48] = 0;
  a[17] = 32;  a[25] = 1;     a[33] = 0; a[41] = 1; a[49] = 1;
  a[18] = 500; a[26] = 0 - 1; a[34] = 1; a[42] = 1; a[50] = 2;
  a[19] = 48;  a[27] = 1;     a[35] = 1; a[43] = 1; a[51] = 4;
  a[20] = 176; a[28] = 1;     a[36] = 0; a[44] = 1; a[52] = 0;
  a[21] = 20;  a[29] = 0;     a[37] = 1; a[45] = 0; a[53] = 0;

  a[0] = 0; a[1] = 500; a[2] = 500; a[3] = 0; a[4] = 0; a[7] = 139400;
  a[9] = 0; a[10] = 0; a[11] = 0; a[12] = 1; a[13] = 0;

  for i in 0..6 {
    let f: int = a[48 + i];
    let skip: int = 0;
    if (f == 2) { a[12] = 0; skip = 1; }
    if (f == 4) { a[12] = 0; skip = 1; }
    if (skip == 0) {
      let total_ms: int = a[10] + a[16 + i];
      if (total_ms > 160) {
        a[11] = 6;
        a[12] = 0;
      } else {
        let due: int = total_ms / 16;
        let eff: int = 8;
        if (a[40 + i] == 1) { eff = 16; }
        let tick: int = a[0] + due;
        let npx: int = a[1] + a[24 + i] * eff * due;
        if (npx < 0) { npx = 0; }
        if (npx > 1000) { npx = 1000; }
        let npy: int = a[2] + a[32 + i] * eff * due;
        if (npy < 0) { npy = 0; }
        if (npy > 1000) { npy = 1000; }
        let h: int = 17;
        h = h * 31 + tick;
        h = h % 1000000007;
        h = h * 31 + npx;
        h = h % 1000000007;
        h = h * 31 + npy;
        h = h % 1000000007;
        h = h * 31 + a[3];
        h = h % 1000000007;
        h = h * 31 + a[4];
        h = h % 1000000007;
        h = h * 31 + a[7];
        h = h % 1000000007;
        a[0] = tick;
        a[1] = npx;
        a[2] = npy;
        a[9] = h;
        a[10] = total_ms % 16;
        a[11] = 0;
        a[12] = 1;
        if (f == 0) { a[13] = a[13] + 1; }
      }
    }
  }

  if (a[0] != 5) { return 901; }
  if (a[1] != 564) { return 902; }
  if (a[2] != 508) { return 903; }
  if (a[10] != 4) { return 904; }
  if (a[13] != 2) { return 905; }
  if (a[12] != 1) { return 906; }
  return a[9];
}
