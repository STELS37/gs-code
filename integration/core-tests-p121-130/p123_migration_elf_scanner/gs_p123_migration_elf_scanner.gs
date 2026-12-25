// Pure-GS contract for p123_migration_elf_scanner (replaces gs_p123_migration_elf_scanner.c)
// 17 entries: 15 verified-elf (1), 2 retained-host (2); entry 4 inferred=1; entry 12 record_inputs=1
fn p123_entry_kind(idx:int) -> int =
  (idx == 4 || idx == 12) ? 2 : (idx >= 0 && idx < 17) ? 1 : 3;

fn p123_is_kind(idx:int, target:int) -> int =
  p123_entry_kind(idx) == target ? 1 : 0;

fn p123_count_kind(t:int) -> int =
  p123_is_kind(0, t) + p123_is_kind(1, t) + p123_is_kind(2, t) + p123_is_kind(3, t) +
  p123_is_kind(4, t) + p123_is_kind(5, t) + p123_is_kind(6, t) + p123_is_kind(7, t) +
  p123_is_kind(8, t) + p123_is_kind(9, t) + p123_is_kind(10, t) + p123_is_kind(11, t) +
  p123_is_kind(12, t) + p123_is_kind(13, t) + p123_is_kind(14, t) + p123_is_kind(15, t) +
  p123_is_kind(16, t);

fn p123_inferred(idx:int) -> int = idx == 4 ? 1 : 0;
fn p123_record_inputs(idx:int) -> int = idx == 12 ? 1 : 0;

fn gs_p123_migration_elf_scanner() -> int =
  let c0 = p123_count_kind(1) == 15 && p123_count_kind(2) == 2 ? 1 : 0 in
  let c1 = c0 + (p123_inferred(4) == 1 && p123_inferred(12) == 0 ? 1 : 0) in
  let c2 = c1 + (p123_record_inputs(12) == 1 && p123_record_inputs(4) == 0 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
