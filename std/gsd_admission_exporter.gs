// Pure-GS zero-libc In-Process Admission Gate, Batched Epoch Rollup & SIGKILL Recovery (Master Plan v2.0 Phase 1)
// Binary-decomposed non-recursive Merkle-chain folder: handles any 0..200 tx batch/recovery tail in ONE call.

fn admit_policy_flags(foreign_cnt: int, elf_count: int, flags: int) -> int =
  foreign_cnt == 0 && elf_count == 7 && flags == 1 ? 1 : 0;

fn mf(prev_hash: int, tx_seq: int, sym_hash: int) -> int =
  ((prev_hash * 131) + (tx_seq * 17) + (sym_hash * 31) + 97) % 1000000007;

fn export_epoch_descriptor(batch_txs: int, tree_head: int, prev_hash: int, foreign_cnt: int, elf_count: int, flags: int) -> int =
  admit_policy_flags(foreign_cnt, elf_count, flags) == 1 && batch_txs >= 1 && batch_txs <= 200 && tree_head > 0 && prev_hash >= 0
    ? mf(prev_hash, batch_txs, tree_head)
    : 0;

fn f1(h: int, s: int, b: int) -> int = mf(h, s, b + s);
fn f2(h: int, s: int, b: int) -> int = f1(f1(h, s, b), s + 1, b);
fn f4(h: int, s: int, b: int) -> int = f2(f2(h, s, b), s + 2, b);
fn f8(h: int, s: int, b: int) -> int = f4(f4(h, s, b), s + 4, b);
fn f16(h: int, s: int, b: int) -> int = f8(f8(h, s, b), s + 8, b);
fn f32(h: int, s: int, b: int) -> int = f16(f16(h, s, b), s + 16, b);
fn f64(h: int, s: int, b: int) -> int = f32(f32(h, s, b), s + 32, b);

fn step1(h: int, s: int, r: int, b: int) -> int =
  r >= 1 ? f1(h, s, b) : h;
fn step2(h: int, s: int, r: int, b: int) -> int =
  r >= 2 ? step1(f2(h, s, b), s + 2, r - 2, b) : step1(h, s, r, b);
fn step4(h: int, s: int, r: int, b: int) -> int =
  r >= 4 ? step2(f4(h, s, b), s + 4, r - 4, b) : step2(h, s, r, b);
fn step8(h: int, s: int, r: int, b: int) -> int =
  r >= 8 ? step4(f8(h, s, b), s + 8, r - 8, b) : step4(h, s, r, b);
fn step16(h: int, s: int, r: int, b: int) -> int =
  r >= 16 ? step8(f16(h, s, b), s + 16, r - 16, b) : step8(h, s, r, b);
fn step32(h: int, s: int, r: int, b: int) -> int =
  r >= 32 ? step16(f32(h, s, b), s + 32, r - 32, b) : step16(h, s, r, b);
fn step64(h: int, s: int, r: int, b: int) -> int =
  r >= 64 ? step32(f64(h, s, b), s + 64, r - 64, b) : step32(h, s, r, b);
fn step128(h: int, s: int, r: int, b: int) -> int =
  r >= 128 ? step64(f64(f64(h, s, b), s + 64, b), s + 128, r - 128, b) : step64(h, s, r, b);
fn step192(h: int, s: int, r: int, b: int) -> int =
  r >= 64 ? step128(f64(h, s, b), s + 64, r - 64, b) : step128(h, s, r, b);

fn recover_epoch_head(start_seq: int, remaining: int, base_head: int, prev_hash: int, foreign_cnt: int, elf_count: int) -> int =
  foreign_cnt == 0 && elf_count == 7 && start_seq >= 1 && remaining >= 0 && remaining <= 200 && base_head > 0 && prev_hash >= 0
    ? step192(prev_hash, start_seq, remaining, base_head)
    : 0;

fn solve(start_seq: int, remaining: int, base_head: int, prev_hash: int, foreign_cnt: int, elf_count: int) -> int =
  recover_epoch_head(start_seq, remaining, base_head, prev_hash, foreign_cnt, elf_count);
