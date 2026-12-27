// Canonical vector instruction prefix geometry, limited to the first
// sixteen volatile vector registers used by the SysV record projection.
// The source expression graph supplies the operation and its operands.
/// Returns inverted REX register extension bit (1 if r < 8, else 0).
fn xv_rex_inv(r:int)->int=r<8?1:0;
/// Encodes a 3-byte x86_64 VEX prefix from map, pp, l, w, r, v, x, b.
fn xv_vex3(map:int,pp:int,l:int,w:int,r:int,v:int,x:int,b:int)->ints
  ensures ints_len(result)==3
  = ints(196,128*xv_rex_inv(r)+64*xv_rex_inv(x)+32*xv_rex_inv(b)+map,
    128*w+8*(15-v)+4*l+pp);
/// Encodes a 4-byte EVEX-512 masked prefix with opmask k and zeroing flag.
fn xv_evex512_mask(map:int,pp:int,w:int,r:int,v:int,x:int,b:int,k:int,zero:bool)->ints
  ensures ints_len(result)==4
  = ints(98,128*xv_rex_inv(r)+64*xv_rex_inv(x)+32*xv_rex_inv(b)+16+map,
    128*w+8*(15-v)+4+pp,72+k+(zero?128:0));
/// Encodes an x86_64 ModR/M byte for registers r, b and memory flag.
fn xv_modrm(r:int,b:int,mem:bool)->int
  = mem?8*u32_and(r,7)+4:192+8*u32_and(r,7)+u32_and(b,7);
/// Encodes an x86_64 SIB byte with index x and base b.
fn xv_sib(x:int,b:int)->int=128+8*u32_and(x,7)+u32_and(b,7);
// Branch relocations are -2, as in the existing ELF template linker.
/// Returns the x86_64 CPUID/XGETBV AVX feature probe instruction bytes.
fn xv_probe_avx()->ints
  ensures result==ints(
    83,82,49,192,15,162,131,248,7,15,130,-2,
    184,1,0,0,0,15,162,129,225,0,0,0,24,129,249,0,0,0,24,15,133,-2,
    49,201,15,1,208,137,193,131,224,6,131,248,6,15,133,-2,
    65,137,201,184,7,0,0,0,49,201,15,162,247,195,32,0,0,0,15,132,-2);
/// Returns the x86_64 CPUID/XGETBV AVX-512 feature probe instruction bytes.
fn xv_probe_avx512()->ints
  ensures result==ints(
    65,129,225,230,0,0,0,65,129,249,230,0,0,0,15,133,-2,
    247,195,0,0,1,0,15,132,-2);
/// Returns the x86_64 pop rdx/rbx register restore bytes after probing.
fn xv_probe_restore()->ints ensures result==ints(90,91);
/// Returns the x86_64 instruction bytes clearing vector width register r15.
fn xv_context_none()->ints ensures result==ints(69,49,255);
/// Returns the x86_64 instruction bytes setting vector width r15 to 8.
fn xv_context_avx2()->ints ensures result==ints(65,191,8,0,0,0);
/// Returns the x86_64 instruction bytes setting vector width r15 to 16.
fn xv_context_avx512()->ints ensures result==ints(65,191,16,0,0,0);
/// Returns the x86_64 vector loop prologue bytes.
fn xv_vector_start()->ints ensures result==ints(73,1,248,69,49,201);
/// Returns the x86_64 vzeroupper and success return instruction bytes.
fn xv_return_success()->ints ensures result==ints(197,252,119,184,1,0,0,0,49,210,195);
// Remaining lanes are r11-r9. A partial quantum does not issue any
// memory access for an inactive lane, even at the end of a mapped page.
/// Returns the x86_64 remaining-lanes comparison bytes.
fn xv_remaining(lanes:int)->ints
  ensures result==ints(76,137,216,76,41,200,72,131,248,lanes)
  = ints(76,137,216,76,41,200,72,131,248,lanes);
/// Returns the x86_64 instruction bytes loading full 16-bit opmask k1.
fn xv_mask16_full()->ints ensures result==ints(184,255,255,0,0,197,248,146,200);
/// Returns the x86_64 instruction bytes building tail 16-bit opmask k1.
fn xv_mask16_tail()->ints ensures result==ints(137,193,184,1,0,0,0,211,224,255,200,197,248,146,200);
/// Returns the x86_64 instruction bytes clearing opmask k1.
fn xv_mask16_clear()->ints ensures result==ints(49,192,197,248,146,200);
