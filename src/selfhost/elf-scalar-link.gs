// Scalar ELF64 linker. All instruction fragments, field pairs and effect
// policies come from elf.gs. The writable region contains a packed byte
// image and a small internal header; kernel inputs are borrowed packed
// bytes. No host-side relocation, field packing or executable layout.
/// Computes elf-scalar-link elink header word count.
fn elink_header_words()->int ensures result==10 = 10;
/// Computes elf-scalar-link elink status.
fn elink_status(s:ints)->int = ints_get(s,0,2);
/// Updates state for elf-scalar-link elink mark error status.
fn elink_fail(s:ints)->ints = ints_set(ints_set(s,0,2),2,0);
/// Updates state for elf-scalar-link elink initialize.
fn elink_init(s:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s,0,1),1,40),2,0),3,0),9,0);
// Two storage views share the same byte emission and relocation plan.
// The integrated compiler uses its retired signed-word graph workspace;
// the separate linker keeps its compact packed-byte ABI.
/// Returns whether elf-scalar-link elink word mode.
fn elink_word_mode(s:ints)->bool = ints_get(s,1,40)==10;
/// Computes elf-scalar-link elink capacity.
fn elink_capacity(s:ints)->int = (elink_word_mode(s)?1:4)*(ints_len(s)-10);
/// Updates state for elf-scalar-link elink initialize word count.
fn elink_init_words(s:ints)->ints = ints_set(elink_init(s),1,10);
/// Computes updated state for elf-scalar-link elink byte.
fn elink_byte(s:ints,b:int)->ints =
  let cursor=arena_get(s,3) in
  elink_status(s)!=1?s:
  cursor>=elink_capacity(s)||b<0||b>255?elink_fail(s):
  elink_word_mode(s)?ints_set(ints_set(s,10+cursor,b),3,cursor+1):
  let at=10+u32_shr(cursor,2) in
  let shift=8*u32_and(cursor,3) in
  let mask=u32_shl(255,shift) in
  let old=ints_get(s,at,0) in
  let word=u32_or(u32_and(old,u32_xor(mask,4294967295)),u32_shl(b,shift)) in
  ints_set(ints_set(s,at,word),3,cursor+1);
/// Computes updated state for elf-scalar-link elink word step.
fn elink_word_step(s:ints,i:int,v:int)->ints =
  elink_byte(s,i<4?u32_and(u32_shr(v,8*i),255):0);
/// Computes updated state for elf-scalar-link elink word.
fn elink_word(s:ints,v:int,width:int)->ints =
  width==1?elink_byte(s,u32_and(v,255)):
  width==2?iterate(elink_word_step,2,s,v):
  width==4?iterate(elink_word_step,4,s,v):
  width==8?iterate(elink_word_step,8,s,v):elink_fail(s);
/// Computes updated state for elf-scalar-link elink fragment.
fn elink_fragment(op:int,n:int)->ints =
  op==0?elf_frame():op==1?elf_transfer(n*8,0):op==2?elf_args(n):
  op==3?elf_guard():op==4?elf_result():op==5?elf_transfer(8,1):
  op==6?elf_exit(0):op==7?elf_exit(2):op==8?elf_exit(3):ints();
/// Computes elf-scalar-link elink fragment length.
fn elink_fragment_len(op:int,n:int)->int =
  op==0?elf_frame_len():op==1?elf_transfer_len():op==2?elf_args_len(n):
  op==3?elf_guard_len():op==4?elf_result_len():op==5?elf_transfer_len():
  op==6||op==7||op==8?elf_exit_len():0;
/// Computes elf-scalar-link elink fragment at.
fn elink_fragment_at(op:int,n:int,i:int)->int =
  op==0?elf_frame_at(i):op==1?elf_transfer_at(n*8,0,i):op==2?elf_args_at(n,i):
  op==3?elf_guard_at(i):op==4?elf_result_at(i):op==5?elf_transfer_at(8,1,i):
  op==6?elf_exit_at(0,i):op==7?elf_exit_at(2,i):op==8?elf_exit_at(3,i):0;
/// Computes elf-scalar-link elink fragment width step.
fn elink_fragment_width_step(sum:int,i:int,op:int,n:int)->int =
  u32_add(sum,elink_fragment_at(op,n,i)<0?4:1);
/// Computes elf-scalar-link elink fragment width.
fn elink_fragment_width(op:int,n:int)->int =
  op==0?4:op==1?elf_transfer_width():op==2?elf_args_len(n):
  op==3?elf_guard_width():op==4?elf_result_width():op==5?elf_transfer_width():
  op==6||op==7||op==8?elf_exit_len():0;
/// Computes elf-scalar-link elink before step.
fn elink_before_step(sum:int,i:int,n:int,guard:bool,target:int)->int =
  let op=elf_plan_at(n,guard,i) in
  op<target?u32_add(sum,elink_fragment_width(op,n)):sum;
/// Runs iteration for elf-scalar-link elink before.
fn elink_before(n:int,guard:bool,target:int)->int =
  iterate(elink_before_step,elf_plan_len(n,guard),0,n,guard,target);
/// Computes elf-scalar-link elink header width step.
fn elink_header_width_step(sum:int,i:int)->int =
  u32_add(sum,elf_header_at(0,2*i));
/// Computes elf-scalar-link elink header width.
fn elink_header_width()->int = elf_header_width();
/// Computes updated state for elf-scalar-link elink header step.
fn elink_header_step(s:ints,i:int,size:int)->ints =
  elink_word(s,elf_header_at(size,2*i+1),elf_header_at(size,2*i));
/// Computes updated state for elf-scalar-link elink emit header.
fn elink_emit_header(s:ints,size:int)->ints =
  iterate(elink_header_step,elf_header_pairs(),s,size);
/// Computes elf-scalar-link elink setup width step.
fn elink_setup_width_step(sum:int,i:int)->int =
  u32_add(sum,elf_effect_setup_at(i)==-2?4:1);
/// Computes elf-scalar-link elink setup width.
fn elink_setup_width()->int = elf_effect_setup_width();
/// Computes elf-scalar-link elink effect bytes.
fn elink_effect_bytes(read:bool)->int =
  elf_effect_setup_width()+elf_exit_len()+2*elf_effect_filter_len(read,false);
/// Computes elf-scalar-link elink setup target.
fn elink_setup_target(i:int,fail:int,filter:int,body:int)->int =
  i==1?filter:i==3?body:fail;
/// Computes updated state for elf-scalar-link elink setup step.
fn elink_setup_step(s:ints,i:int,read:bool,fail:int,filter:int,body:int)->ints =
  let w=elf_effect_setup_at(i) in
  w>=0?elink_byte(s,w):
  w==-3?elink_byte(s,u32_shr(elf_effect_filter_len(read,false),2)):
  let r=ints_get(s,9,0) in
  let delta=elink_setup_target(r,fail,filter,body)-arena_get(s,3)-4 in
  elink_word(ints_set(s,9,r+1),delta,4);
/// Computes updated state for elf-scalar-link elink exit step.
fn elink_exit_step(s:ints,i:int)->ints =
  elink_byte(s,elf_exit_at(5,i));
/// Computes updated state for elf-scalar-link elink filter step.
fn elink_filter_step(s:ints,i:int,read:bool)->ints =
  let lane=u32_and(i,3) in
  elink_word(s,elf_effect_filter_at(read,false,i),lane==0?2:lane==3?4:1);
/// Computes updated state for elf-scalar-link elink effect.
fn elink_effect(s:ints,read:bool)->ints =
  let fail=elink_header_width()+elink_setup_width() in
  let filter=fail+elf_exit_len() in
  let body=filter+2*elf_effect_filter_len(read,false) in
  iterate(elink_filter_step,elf_effect_filter_len(read,false),
    iterate(elink_exit_step,elf_exit_len(),
      iterate(elink_setup_step,elf_effect_setup_len(),s,read,fail,filter,body)),read);
/// Computes elf-scalar-link elink target.
fn elink_target(s:ints,slot:int)->int =
  slot==-1?ints_get(s,5,0):slot==-4?ints_get(s,6,0):slot==-2?ints_get(s,7,0):ints_get(s,8,0);
/// Computes updated state for elf-scalar-link elink fragment step.
fn elink_fragment_step(s:ints,i:int,op:int,n:int)->ints =
  let w=elink_fragment_at(op,n,i) in
  w>=0?elink_byte(s,w):
    elink_word(s,elink_target(s,w)-arena_get(s,3)-4,4);
/// Computes updated state for elf-scalar-link elink wrapper step.
fn elink_wrapper_step(s:ints,i:int,n:int,guard:bool)->ints =
  let op=elf_plan_at(n,guard,i) in
  iterate(elink_fragment_step,elink_fragment_len(op,n),s,op,n);
/// Computes updated state for elf-scalar-link elink copy step.
fn elink_copy_step(s:ints,i:int,input:ints)->ints =
  elink_byte(s,arena_packed_byte(input,i));
/// Computes updated state for elf-scalar-link elink prefix.
fn elink_prefix(s:ints,n:int,g:int,c:int,isolate:bool)->ints =
  let guard=g>0 in
  let base=elink_header_width()+(isolate?elink_effect_bytes(n>0):0) in
  let admission=base+elink_before(n,guard,9) in
  let total=admission+g+c in
  total>2147483647||total>elink_capacity(s)?elink_fail(s):
  ints_set(ints_set(ints_set(ints_set(ints_set(s,4,total),5,base+elink_before(n,guard,7)),
    6,base+elink_before(n,guard,8)),7,admission),8,admission+g);
/// Computes updated state for elf-scalar-link elink emit.
fn elink_emit(s:ints,n:int,g:int,isolate:bool)->ints =
  elink_status(s)!=1?s:
  let total=ints_get(s,4,0) in
  iterate(elink_wrapper_step,elf_plan_len(n,g>0),
    isolate?elink_effect(elink_emit_header(s,total),n>0):elink_emit_header(s,total),n,g>0);
/// Computes updated state for elf-scalar-link elink finalize.
fn elink_finish(s:ints,n:int,g:int,c:int,isolate:bool)->ints =
  let count=arena_get(s,3),words=elink_word_mode(s) in
  elink_status(s)!=1?s:
  count!=ints_get(s,4,0)||!efc_layout(s,10,!words,count,n,g,c,isolate)?elink_fail(s):
  words?ints_set(ints_set(ints_set(s,2,count),8,elink_header_words()),9,count):
  ints_set(s,2,count);
/// Computes updated state for elf-scalar-link elink scalar.
fn elink_scalar(s:ints,code:ints,admission:ints,n:int,c:int,g:int,isolate:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<10||n<0||n>6||c<=0||c>4*ints_len(code)||g<0||g>4*ints_len(admission) ? elink_fail(s):
    elink_finish(iterate(elink_copy_step,c,
      iterate(elink_copy_step,g,elink_emit(elink_prefix(elink_init(s),n,g,c,isolate),n,g,isolate),admission),code),n,g,c,isolate);

/// Computes elf-scalar-link elink eof probe length.
fn elink_eof_probe_len()->int = elf_eof_probe_len();
/// Computes elf-scalar-link elink eof probe at.
fn elink_eof_probe_at(i:int)->int = elf_eof_probe_at(i);
/// Computes elf-scalar-link elink eof probe width.
fn elink_eof_probe_width()->int = elf_eof_probe_width();
