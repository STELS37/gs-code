// Pure-GS zero-libc replacement of gs_greenchat_bot_scopes.c (batch19)
// Canonical 13 BOT_SCOPES bitmask: 0..12 -> 1..4096, full mask = 8191 (0x1FFF)
fn scope_bit(idx: int) -> int =
  (idx == 0) ? 1 :
  (idx == 1) ? 2 :
  (idx == 2) ? 4 :
  (idx == 3) ? 8 :
  (idx == 4) ? 16 :
  (idx == 5) ? 32 :
  (idx == 6) ? 64 :
  (idx == 7) ? 128 :
  (idx == 8) ? 256 :
  (idx == 9) ? 512 :
  (idx == 10) ? 1024 :
  (idx == 11) ? 2048 :
  (idx == 12) ? 4096 : 0;

fn scope_allowed(mask: int, required_bit: int) -> int =
  (mask < 0 || mask > 8191 || required_bit <= 0) ? 0 :
  (((mask / required_bit) % 2) == 1) ? 1 : 0;

fn gs_greenchat_bot_scopes_main() -> int =
  let full = 8191 in
  let ok =
    ((scope_bit(0) == 1 && scope_bit(12) == 4096) ? 1 : 0) +
    ((scope_bit(13) == 0) ? 1 : 0) +
    ((scope_allowed(full, scope_bit(11)) == 1) ? 1 : 0) +
    ((scope_allowed(3, scope_bit(0)) == 1 && scope_allowed(3, scope_bit(1)) == 1) ? 1 : 0) +
    ((scope_allowed(3, scope_bit(2)) == 0) ? 1 : 0) +
    ((scope_allowed(8192, 1) == 0) ? 1 : 0) +
    ((scope_allowed(1 + 4 + 16, 4) == 1 && scope_allowed(1 + 4 + 16, 8) == 0) ? 1 : 0)
  in
  (ok == 7) ? 0 : 1;
