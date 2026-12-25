fn s8_probe(r:int) -> int = r==0?1:r==1?2:r==2?3:r==3?4:0;
fn main(mode:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
  mode==0 ? s8_probe(a1)
  : mode==1 ? (a1 + a2 + a3 + a4)
  : mode==2 ? (a5 + a6 + a7)
  : 0;
