// Independent scalar ELF64 decoder. No call to elf.gs or the linker
// emission plan is used to establish the image layout. Kernel semantics
// are a separate obligation; this decoder checks the executable envelope.
/// Computes elf-scalar-check efc byte.
fn efc_byte(v:int,i:int)->int ensures result==u32_and(u32_shr(v,8*i),255);
/// Computes elf-scalar-check efc at.
fn efc_at(image:ints,start:int,i:int,packed:bool)->int =
  packed?efc_byte(ints_get(image,start+u32_shr(i,2),0),u32_and(i,3)):
    ints_get(image,start+i,-1);
/// Computes updated state for elf-scalar-check efc header template.
fn efc_header_template()->ints ensures result==ints(
    127,69,76,70,2,1,1,0,0,0,0,0,0,0,0,0,
    2,0,62,0,1,0,0,0,176,0,64,0,0,0,0,0,
    64,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,64,0,56,0,2,0,0,0,0,0,0,0,
    1,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,
    0,0,64,0,0,0,0,0,0,0,64,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,16,0,0,0,0,0,0,81,229,116,100,6,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,16,0,0,0,0,0,0,0);
/// Computes elf-scalar-check efc header byte.
fn efc_header_byte(i:int,size:int)->int =
  i>=96&&i<100?efc_byte(size,i-96):
  i>=104&&i<108?efc_byte(size,i-104):ints_get(ints(
    127,69,76,70,2,1,1,0,0,0,0,0,0,0,0,0,
    2,0,62,0,1,0,0,0,176,0,64,0,0,0,0,0,
    64,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,64,0,56,0,2,0,0,0,0,0,0,0,
    1,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,
    0,0,64,0,0,0,0,0,0,0,64,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,16,0,0,0,0,0,0,81,229,116,100,6,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,16,0,0,0,0,0,0,0),i,-1);

// The scalar effect policy has 15 BPF instructions without an input
// transfer, or 23 with one. Relative targets follow the decoded setup,
// not the emitter's relocation table.
/// Computes elf-scalar-check efc filter count.
fn efc_filter_count(read:bool)->int ensures result==(read?23:15);
/// Computes elf-scalar-check efc effect size.
fn efc_effect_size(read:bool)->int ensures result==105+8*efc_filter_count(read);
/// Computes elf-scalar-check efc setup byte.
fn efc_setup_byte(i:int,count:int)->int =
  ints_get(ints(
    184,157,0,0,0,191,38,0,0,0,190,1,0,0,0,49,210,69,49,210,69,49,192,15,5,72,133,192,
    15,133,57,0,0,0,72,131,236,16,102,199,4,36,count,0,72,141,5,54,0,0,0,72,137,68,36,8,
    184,61,1,0,0,191,1,0,0,0,49,246,72,137,226,15,5,72,133,192,15,133,9,0,0,0,
    72,131,196,16,233,14+8*count,0,0,0,191,5,0,0,0,184,60,0,0,0,15,5,15,11),i,-1);
/// Computes elf-scalar-check efc fd word.
fn efc_fd_word(i:int,fd:int)->int =
  ints_get(ints(117440533,fd,32,16,65557,fd,6,2147483648,
    32,20,65557,0,6,2147483648,6,2147418112),i,0);
/// Computes elf-scalar-check efc filter word.
fn efc_filter_word(i:int,read:bool)->int =
  i<8?ints_get(ints(32,4,65557,3221225534,6,2147483648,32,0),i,0):
  read&&i<24?efc_fd_word(i-8,0):
  i<(read?40:24)?efc_fd_word(i-(read?24:8),1):
  ints_get(ints(16777237,60,6,2147418112,6,2147483648),i-(read?40:24),0);
/// Computes elf-scalar-check efc effect byte.
fn efc_effect_byte(i:int,read:bool)->int =
  i<105?efc_setup_byte(i,efc_filter_count(read)):
    efc_byte(efc_filter_word(u32_shr(i-105,2),read),u32_and(i-105,3));

/// Computes elf-scalar-check efc args size.
fn efc_args_size(n:int)->int ensures result==(n>0?5*n-1:0);
/// Computes elf-scalar-check efc read size.
fn efc_read_size(n:int)->int ensures result==(n>0?43:0);
/// Computes elf-scalar-check efc guard start.
fn efc_guard_start(n:int)->int ensures result==4+efc_read_size(n)+efc_args_size(n);
/// Computes elf-scalar-check efc result start.
fn efc_result_start(n:int,g:int)->int
  ensures result==4+efc_read_size(n)+(g>0?efc_args_size(n)+14:0)+efc_args_size(n);
/// Computes elf-scalar-check efc failure start.
fn efc_failure_start(n:int,g:int)->int ensures result==efc_result_start(n,g)+66;
/// Computes elf-scalar-check efc wrapper size.
fn efc_wrapper_size(n:int,g:int)->int ensures result==efc_failure_start(n,g)+28;
/// Computes elf-scalar-check efc transfer byte.
fn efc_transfer_byte(i:int,count:int,fd:int,delta:int)->int =
  i>=31&&i<35?efc_byte(delta,i-31):
  ints_get(ints(72,137,230,186,count,0,0,0,191,fd,0,0,0,184,fd,0,0,0,15,5,72,131,248,252,
    116,243,72,133,192,15,142,0,0,0,0,72,1,198,72,41,194,117,226),i,-1);
/// Computes elf-scalar-check efc args byte.
fn efc_args_byte(i:int)->int =
  ints_get(ints(72,139,60,36,72,139,116,36,8,72,139,84,36,16,
    72,139,76,36,24,76,139,68,36,32,76,139,76,36,40),i,-1);
/// Computes elf-scalar-check efc guard byte.
fn efc_guard_byte(i:int,call:int,reject:int)->int =
  i>=1&&i<5?efc_byte(call,i-1):
  i>=10&&i<14?efc_byte(reject,i-10):
  ints_get(ints(232,0,0,0,0,72,133,192,15,132,0,0,0,0),i,-1);
/// Computes elf-scalar-check efc result byte.
fn efc_result_byte(i:int,delta:int)->int =
  i>=1&&i<5?efc_byte(delta,i-1):ints_get(ints(232,0,0,0,0,72,137,4,36),i,-1);
/// Computes elf-scalar-check efc exit byte.
fn efc_exit_byte(i:int,status:int)->int =
  ints_get(ints(191,status,0,0,0,184,60,0,0,0,15,5,15,11),i,-1);
/// Computes elf-scalar-check efc wrapper byte.
fn efc_wrapper_byte(i:int,n:int,g:int)->int =
  let rd=4+efc_read_size(n),gs=efc_guard_start(n),rs=efc_result_start(n,g),
    wr=rs+9,fail=efc_failure_start(n,g),end=efc_wrapper_size(n,g) in
  i<4?ints_get(ints(72,131,236,48),i,-1):
  i<rd?efc_transfer_byte(i-4,n*8,0,fail-39):
  g>0&&i<gs?efc_args_byte(i-rd):
  g>0&&i<gs+14?efc_guard_byte(i-gs,end-gs-5,fail+14-gs-14):
  i<rs?efc_args_byte(i-(g>0?gs+14:rd)):
  i<wr?efc_result_byte(i-rs,end+g-rs-5):
  i<wr+43?efc_transfer_byte(i-wr,8,1,fail-wr-35):
  i<fail?efc_exit_byte(i-wr-43,0):
  i<fail+14?efc_exit_byte(i-fail,2):efc_exit_byte(i-fail-14,3);
/// Computes elf-scalar-check efc prefix size.
fn efc_prefix_size(n:int,g:int,isolate:bool)->int
  ensures result==176+(isolate?efc_effect_size(n>0):0)+efc_wrapper_size(n,g);
/// Computes elf-scalar-check efc expected.
fn efc_expected(i:int,size:int,n:int,g:int,isolate:bool)->int =
  let base=176+(isolate?efc_effect_size(n>0):0) in
  i<176?efc_header_byte(i,size):
  i<base?efc_effect_byte(i-176,n>0):efc_wrapper_byte(i-base,n,g);
/// Computes elf-scalar-check efc step.
fn efc_step(ok:int,i:int,image:ints,start:int,packed:bool,size:int,n:int,g:int,isolate:bool)->int =
  ok==1&&efc_at(image,start,i,packed)==efc_expected(i,size,n,g,isolate)?1:0;
/// Returns whether elf-scalar-check efc layout.
fn efc_layout(image:ints,start:int,packed:bool,size:int,n:int,g:int,c:int,isolate:bool)->bool =
  start<0||start>ints_len(image)||size<176||size>2147483647||
    n<0||n>6||g<0||c<1||g>size||c>size-g||
    size>(packed?4:1)*(ints_len(image)-start)?false:
  let prefix=efc_prefix_size(n,g,isolate) in
  size!=prefix+g+c?false:
  iterate(efc_step,prefix,1,image,start,packed,size,n,g,isolate)==1;

// Standalone record entry for callers that need to inspect an existing
// executable rather than validate an emission in place. No machine
// semantic proof is implied by a successful envelope check.
/// Updates state for elf-scalar-check efc verify.
fn efc_verify(work:ints,image:ints,size:int,n:int,g:int,c:int,isolate:bool)->ints
  ensures ints_len(result)==ints_len(work)
  = ints_set(work,0,efc_layout(image,0,true,size,n,g,c,isolate)?1:0);
