fn ia_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn ia_min(a:int,b:int) -> int = a<=b?a:b;
fn ia_max(a:int,b:int) -> int = a>=b?a:b;

fn ia_hf_step(n:int,p2:int,p:int,acc:int) -> int =
  n>=p2?acc+p:acc;

fn ia_hf_rem(n:int,p2:int) -> int =
  n>=p2?n-p2:n;

fn ia_hf_block(n:int,p:int,acc:int) -> int =
  let r0=ia_hf_rem(n,p*2) in let a0=ia_hf_step(n,p*2,p,acc) in
  a0;

fn ia_hf_r(n:int,p:int) -> int = n>=p*2?n-p*2:n;

fn ia_half_floor(n:int) -> int =
  let p29=536870912 in
  let r29=ia_hf_rem(n,1073741824) in let a29=ia_hf_step(n,1073741824,p29,0) in
  let r28=ia_hf_rem(r29,536870912) in let a28=ia_hf_step(r29,536870912,268435456,a29) in
  let r27=ia_hf_rem(r28,268435456) in let a27=ia_hf_step(r28,268435456,134217728,a28) in
  let r26=ia_hf_rem(r27,134217728) in let a26=ia_hf_step(r27,134217728,67108864,a27) in
  let r25=ia_hf_rem(r26,67108864) in let a25=ia_hf_step(r26,67108864,33554432,a26) in
  let r24=ia_hf_rem(r25,33554432) in let a24=ia_hf_step(r25,33554432,16777216,a25) in
  let r23=ia_hf_rem(r24,16777216) in let a23=ia_hf_step(r24,16777216,8388608,a24) in
  let r22=ia_hf_rem(r23,8388608) in let a22=ia_hf_step(r23,8388608,4194304,a23) in
  let r21=ia_hf_rem(r22,4194304) in let a21=ia_hf_step(r22,4194304,2097152,a22) in
  let r20=ia_hf_rem(r21,2097152) in let a20=ia_hf_step(r21,2097152,1048576,a21) in
  let r19=ia_hf_rem(r20,1048576) in let a19=ia_hf_step(r20,1048576,524288,a20) in
  let r18=ia_hf_rem(r19,524288) in let a18=ia_hf_step(r19,524288,262144,a19) in
  let r17=ia_hf_rem(r18,262144) in let a17=ia_hf_step(r18,262144,131072,a18) in
  let r16=ia_hf_rem(r17,131072) in let a16=ia_hf_step(r17,131072,65536,a17) in
  let r15=ia_hf_rem(r16,65536) in let a15=ia_hf_step(r16,65536,32768,a16) in
  let r14=ia_hf_rem(r15,32768) in let a14=ia_hf_step(r15,32768,16384,a15) in
  let r13=ia_hf_rem(r14,16384) in let a13=ia_hf_step(r14,16384,8192,a14) in
  let r12=ia_hf_rem(r13,8192) in let a12=ia_hf_step(r13,8192,4096,a13) in
  let r11=ia_hf_rem(r12,4096) in let a11=ia_hf_step(r12,4096,2048,a12) in
  let r10=ia_hf_rem(r11,2048) in let a10=ia_hf_step(r11,2048,1024,a11) in
  let r9=ia_hf_rem(r10,1024) in let a9=ia_hf_step(r10,1024,512,a10) in
  let r8=ia_hf_rem(r9,512) in let a8=ia_hf_step(r9,512,256,a9) in
  let r7=ia_hf_rem(r8,256) in let a7=ia_hf_step(r8,256,128,a8) in
  let r6=ia_hf_rem(r7,128) in let a6=ia_hf_step(r7,128,64,a7) in
  let r5=ia_hf_rem(r6,64) in let a5=ia_hf_step(r6,64,32,a6) in
  let r4=ia_hf_rem(r5,32) in let a4=ia_hf_step(r5,32,16,a5) in
  let r3=ia_hf_rem(r4,16) in let a3=ia_hf_step(r4,16,8,a4) in
  let r2=ia_hf_rem(r3,8) in let a2=ia_hf_step(r3,8,4,a3) in
  let r1=ia_hf_rem(r2,4) in let a1=ia_hf_step(r2,4,2,a2) in
  ia_hf_step(r1,2,1,a1);

fn ia_half_ceil(n:int) -> int =
  let h=ia_half_floor(n) in
  h+h==n?h:h+1;

fn ia_div16_floor(n:int) -> int =
  ia_half_floor(ia_half_floor(ia_half_floor(ia_half_floor(n))));

fn ia_limb_count(bits:int) -> int =
  bits<0?0-1:
  bits==0?0:
  let q=ia_div16_floor(bits) in
  q*16==bits?q:q+1;

fn ia_pow2_16(e:int) -> int =
  e<=0?1:
  e==1?2:e==2?4:e==3?8:e==4?16:
  e==5?32:e==6?64:e==7?128:e==8?256:
  e==9?512:e==10?1024:e==11?2048:e==12?4096:
  e==13?8192:e==14?16384:e==15?32768:65536;

fn ia_slot_top_mask(bits:int) -> int =
  bits<0?0-1:
  bits==0?0:
  let limbs=ia_limb_count(bits) in
  let rem=bits-16*(limbs-1) in
  ia_pow2_16(rem)-1;

fn ia_node_bits(kind:int,a:int,b:int) -> int =
  kind==0?1:
  kind==6?1:
  kind==7?1:
  kind==1?(a<0?0-1:b<0?0-1:ia_max(a,b)+1):
  kind==2?(a<0?0-1:b<0?0-1:ia_max(a,b)+1):
  kind==3?(a<0?0-1:b<0?0-1:a+b):
  kind==4?(a<0?0-1:a):
  kind==5?(a<0?0-1:b<0?0-1:ia_max(a,b)):
  0-1;

fn ia_grow_capacity(cur:int,prev:int) -> int =
  cur<0?0-1:
  prev<0?0-1:
  cur<=prev?cur:
  ia_max(cur,prev+ia_half_ceil(prev));

fn ia_karatsuba(na:int,nb:int,thr:int,en:int,fld:int) -> int =
  na<0?0-1:
  nb<0?0-1:
  thr<0?0-1:
  let mn=ia_min(na,nb) in
  let mx=ia_max(na,nb) in
  let k=ia_half_ceil(mx) in
  let ok=en!=0?((mn>=thr)?(mn>k?1:0):0):0 in
  let rok=en!=0?((mn>=thr+thr)?(mn>k?1:0):0):0 in
  let ha=na-k in
  let hb=nb-k in
  let sum_words=10*k+ha+hb+10 in
  fld==0?ok:
  fld==1?rok:
  fld==2?(ok==1?k:0):
  fld==3?(ok==1?ha:0):
  fld==4?(ok==1?hb:0):
  fld==5?(ok==1?sum_words:0):
  0-1;

fn ia_words_valid(words:int) -> int =
  words<0?0:words<=2147483648?1:0;

fn ia_growing_ws(inp:int,ws:int,grow:int) -> int =
  grow==0?0:
  inp<1?0-1:
  ws>=0?(ws<inp?0-1:ws):
  inp;

fn ia_max_arg_cap(a0:int,a1:int,a2:int,a3:int) -> int =
  a0<0?0-1:a1<0?0-1:a2<0?0-1:a3<0?0-1:
  ia_max(ia_max(a0,a1),ia_max(a2,a3));

fn gs_integer_arena_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=ia_g(g,0) in
  op==0?ia_node_bits(ia_g(g,1),ia_g(g,2),ia_g(g,3)):
  op==1?ia_limb_count(ia_g(g,1)):
  op==2?ia_slot_top_mask(ia_g(g,1)):
  op==3?ia_grow_capacity(ia_g(g,1),ia_g(g,2)):
  op==4?ia_karatsuba(ia_g(g,1),ia_g(g,2),ia_g(g,3),ia_g(g,4),ia_g(g,5)):
  op==5?ia_words_valid(ia_g(g,1)):
  op==6?ia_growing_ws(ia_g(g,1),ia_g(g,2),ia_g(g,3)):
  op==7?ia_max_arg_cap(ia_g(g,1),ia_g(g,2),ia_g(g,3),ia_g(g,4)):
  0-2;
