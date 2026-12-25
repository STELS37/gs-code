// Pure-GS ABI v2 W1/W2 helpers (effect=0, zero syscalls)
// op 0: hex nibble [0..15] -> ASCII byte [0-9a-f]
// op 1: gs_env_desc allowlist prefix check (P=80, L=76, T=84, G=71)
fn abiv2_hex_nibble(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);
fn abiv2_env_allow_first(b0:int, b1:int) -> int =
  (b0==80 && b1==65) ? 1 : (b0==76 && b1==65) ? 1 : (b0==84 && b1==90) ? 1 : (b0==71 && b1==83) ? 1 : 0;
fn main(op:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  op==0 ? abiv2_hex_nibble(a1)
  : op==1 ? abiv2_env_allow_first(a1, a2)
  : 0;
