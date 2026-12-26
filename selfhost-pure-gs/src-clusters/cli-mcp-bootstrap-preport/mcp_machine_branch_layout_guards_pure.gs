// Pure-GS extraction: src/mcp-stdio.mjs:8986-9085 (branch range, jump layout & code budget guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn thumb_branch_valid(delta: int) -> int =
  (delta % 2 == 0 && delta < 1048576) ? 1 : 0;

fn rv_branch_valid(delta: int) -> int =
  (delta % 2 == 0 && delta <= 4094) ? 1 : 0;

fn rv_jump_valid(delta: int) -> int =
  (delta % 2 == 0 && delta <= 1048574) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? thumb_branch_valid(a) :
  op == 1 ? rv_branch_valid(a) :
  op == 2 ? rv_jump_valid(a) :
  op == 3 ? ((a == 1 ? 1 : 2) + (b == 1 ? 1 : 0)) :
  op == 4 ? (a <= 65536 ? 1 : 0) : 9;
