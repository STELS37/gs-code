import std/math

// PE/COFF section header table (40 B/section) + GSE4 frame-envelope hdr (16 B) + 8B-aligned payload.
fn solve(sections:int, payload_len:int) -> int =
  let sec_bytes = std_clamp(sections, 0, 96) * 40 in
  let pay_aligned = ((std_max(0, payload_len) + 7) / 8) * 8 in
  sec_bytes + 16 + pay_aligned;
