// Lowered enum Region { RU=0, EU=1, US=2 } + Transport { Direct=0, Relay=1, Quic=2, Bypass=3 }
// S1 lowering emits integer literals directly -> +0 B ELF64 parity vs manual int codes
/// Select routing policy from lowered region enum r, DPI flag, and loss rate.
fn w23_region_enum_lowered_0759c9_decide(r:int, dpi:int, loss:int) -> int =
  let region_ru = 0, region_eu = 1, region_us = 2,
      transport_direct = 0, transport_relay = 1, transport_quic = 2, transport_bypass = 3 in
  r == region_ru ? ((dpi != 0 && loss >= 15) ? transport_bypass : transport_direct) :
  (r == region_eu ? transport_quic :
  (r == region_us ? transport_relay : 23));

/// Entry point returning the lowered region enum policy decision.
effect(pure) fn main(r:int, dpi:int, loss:int) -> int =
  w23_region_enum_lowered_0759c9_decide(r, dpi, loss);
