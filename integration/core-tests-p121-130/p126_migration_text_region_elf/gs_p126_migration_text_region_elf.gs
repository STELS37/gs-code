// Pure-GS contract for p126_migration_text_region_elf (replaces gs_p126_migration_text_region_elf.c)
fn p126_same_tag(a:int, b:int) -> int = a == b ? 1 : 0;

// badge: 1=VIP, 0=STD, 3=ERR
fn p126_badge_label(vip:int) -> int =
  (vip < 0 || vip > 1) ? 3 : vip;

// bounded_tag: 0..3 -> >=2 returns HIGH (2), else LOW (1), else 3
fn p126_bounded_tag(lvl:int) -> int =
  (lvl < 0 || lvl > 3) ? 3 : lvl >= 2 ? 2 : 1;

fn gs_p126_migration_text_region_elf() -> int =
  let c0 = p126_same_tag(7, 7) == 1 && p126_same_tag(7, 8) == 0 ? 1 : 0 in
  let c1 = c0 + (p126_badge_label(1) == 1 && p126_badge_label(0) == 0 && p126_badge_label(2) == 3 ? 1 : 0) in
  let c2 = c1 + (p126_bounded_tag(0) == 1 && p126_bounded_tag(1) == 1 && p126_bounded_tag(2) == 2 && p126_bounded_tag(3) == 2 && p126_bounded_tag(4) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
