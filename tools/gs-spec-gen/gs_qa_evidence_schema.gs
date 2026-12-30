import "std/arena.gs"
// Static read-only v1 QA receipt syntax validator, no Git or test execution.
// CLI: gs_qa_evidence_schema.elf <ledger.tsv>. rc=0 valid; rc=1 malformed; rc=2 I/O or usage.
// Bounded input: at most 65536 bytes, 256 nonempty rows, canonical LF/tab format.
// This checks syntax and explicit observations, not source hashes or test truth.

/// Match the exact v1 column header including its LF terminator.
fn qe_header(b:int,n:int) -> int =
  let p = 0 in
  n>=262 && buf_u64(b,p+0)==7235419225507787873 &&
    buf_u64(b,p+8)==8026363850236453385 &&
    buf_u64(b,p+16)==7018968911515839853 &&
    buf_u64(b,p+24)==7885080995188533102 &&
    buf_u64(b,p+32)==7379555244520862825 &&
    buf_u64(b,p+40)==7885080995188467049 &&
    buf_u64(b,p+48)==6878249410477257833 &&
    buf_u64(b,p+56)==8315179870765474160 &&
    buf_u64(b,p+64)==3906083645759381364 &&
    buf_u64(b,p+72)==7598242656827695881 &&
    buf_u64(b,p+80)==7236837561114455923 &&
    buf_u64(b,p+88)==7598242656827695881 &&
    buf_u64(b,p+96)==3630297619368931187 &&
    buf_u64(b,p+104)==6874028367940236853 &&
    buf_u64(b,p+112)==6874028367940248681 &&
    buf_u64(b,p+120)==3630297619369521010 &&
    buf_u64(b,p+128)==7810775990837786165 &&
    buf_u64(b,p+136)==7309474572009827945 &&
    buf_u64(b,p+144)==8314034179581244515 &&
    buf_u64(b,p+152)==7092992827380558949 &&
    buf_u64(b,p+160)==7136345471486944627 &&
    buf_u64(b,p+168)==7310575179021971041 &&
    buf_u64(b,p+176)==7311156825135673183 &&
    buf_u64(b,p+184)==7305790130103585124 &&
    buf_u64(b,p+192)==8243121559584076910 &&
    buf_u64(b,p+200)==8101803600392775030 &&
    buf_u64(b,p+208)==7596274466673658213 &&
    buf_u64(b,p+216)==8025245646894098286 &&
    buf_u64(b,p+224)==7598805632634155874 &&
    buf_u64(b,p+232)==8390044913286868591 &&
    buf_u64(b,p+240)==7810774513492385637 &&
    buf_u64(b,p+248)==8390876118096503141 &&
    k_get_u32_le(b,p+256)==1667327593 &&
    buf_byte(b,p+260)==116 &&
    buf_byte(b,p+261)==10 ? 1 : 0;

/// Match the exact-test comparison kind.
fn qe_exact_kind(b:int,p:int,n:int) -> int =
  n==18 && buf_u64(b,p+0)==5932471424664033349 &&
    buf_u64(b,p+8)==4995722633485697857 &&
    buf_byte(b,p+16)==83 &&
    buf_byte(b,p+17)==84 ? 1 : 0;

/// Match the public-API comparison kind.
fn qe_public_kind(b:int,p:int,n:int) -> int =
  n==17 && buf_u64(b,p+0)==4710557717343917392 &&
    buf_u64(b,p+8)==4995409345922419024 &&
    buf_byte(b,p+16)==84 ? 1 : 0;

/// Match the TSV first-positive comparison kind.
fn qe_tsv_kind(b:int,p:int,n:int) -> int =
  n==18 && buf_u64(b,p+0)==6003941819834323796 &&
    buf_u64(b,p+8)==5283928884974214996 &&
    buf_byte(b,p+16)==86 &&
    buf_byte(b,p+17)==69 ? 1 : 0;

/// Match the only v1 local tracking-ref observation.
fn qe_tracking(b:int,p:int,n:int) -> int =
  n==28 && buf_u64(b,p+0)==6868347182354350413 &&
    buf_u64(b,p+8)==5575260940343530063 &&
    buf_u64(b,p+16)==4710576375001401665 &&
    k_get_u32_le(b,p+24)==1414087765 ? 1 : 0;

/// Match the explicit v1 unobserved state.
fn qe_unobserved(b:int,p:int,n:int) -> int =
  n==12 && buf_u64(b,p+0)==4995409320353222478 &&
    k_get_u32_le(b,p+8)==1145394770 ? 1 : 0;

/// Match the standard native build/run observation prefix.
fn qe_runtime_prefix(b:int,p:int,n:int) -> int =
  n>=24 && buf_u64(b,p+0)==6874019606364516195 &&
    buf_u64(b,p+8)==7959393514985186162 &&
    buf_u64(b,p+16)==4423505013057087860 ? 1 : 0;

/// Match the bridge build/run observation prefix.
fn qe_bridge_prefix(b:int,p:int,n:int) -> int =
  n>=30 && buf_u64(b,p+0)==7160553427283047010 &&
    buf_u64(b,p+8)==8241417359411146095 &&
    buf_u64(b,p+16)==7235440042572791139 &&
    k_get_u32_le(b,p+24)==1918854503 &&
    buf_byte(b,p+28)==99 &&
    buf_byte(b,p+29)==61 ? 1 : 0;

/// Match a no-output bridge failure detail.
fn qe_absent_prefix(b:int,p:int,n:int) -> int =
  n>=11 && buf_u64(b,p+0)==8314314924648657979 &&
    buf_byte(b,p+8)==101 &&
    buf_byte(b,p+9)==110 &&
    buf_byte(b,p+10)==116 ? 1 : 0;

/// Match successful native build/run observation.
fn qe_native_pass(b:int,p:int,n:int) -> int =
  n==25 && buf_u64(b,p+0)==6874019606364516195 &&
    buf_u64(b,p+8)==7959393514985186162 &&
    buf_u64(b,p+16)==4423505013057087860 &&
    buf_byte(b,p+24)==48 ? 1 : 0;

/// Match successful public subset and prefix of full-test observation.
fn qe_public_pass(b:int,p:int,n:int) -> int =
  n>=45 && buf_u64(b,p+0)==8313472741590332784 &&
    buf_u64(b,p+8)==8026323232497033845 &&
    buf_u64(b,p+16)==7165894846315065453 &&
    buf_u64(b,p+24)==7598819921987579965 &&
    buf_u64(b,p+32)==4264976344449770861 &&
    k_get_u32_le(b,p+40)==1819047270 &&
    buf_byte(b,p+44)==95 ? 1 : 0;

/// Match successful full candidate test suffix.
fn qe_full_pass(b:int,p:int,n:int) -> int =
  n==36 && buf_u64(b,p+0)==7310572984461255519 &&
    buf_u64(b,p+8)==7597692896547599475 &&
    buf_u64(b,p+16)==4264976344449770860 &&
    buf_u64(b,p+24)==6874020705943319922 &&
    k_get_u32_le(b,p+32)==809329522 ? 1 : 0;

/// Match successful bridge observation with gate evidence suffix.
fn qe_bridge_pass(b:int,p:int,n:int) -> int =
  n>=44 && buf_u64(b,p+0)==7160553427283047010 &&
    buf_u64(b,p+8)==8241417359411146095 &&
    buf_u64(b,p+16)==7235440042572791139 &&
    buf_u64(b,p+24)==4264976344449770855 &&
    buf_u64(b,p+32)==8315178113972726132 &&
    k_get_u32_le(b,p+40)==997486181 ? 1 : 0;

/// Return the comparison-kind tag (zero for unrecognized values).
fn qe_kind(b:int,p:int,n:int) -> int =
  qe_exact_kind(b,p,n)==1 ? 1 : qe_public_kind(b,p,n)==1 ? 2 : qe_tsv_kind(b,p,n)==1 ? 3 : 0;

/// Test an ASCII digit.
fn qe_digit(c:int) -> int = c>=48 && c<=57 ? 1 : 0;

/// Compare a single hash character with canonical lowercase hexadecimal.
fn qe_hex_step(ok:int,i:int,b:int) -> int =
  let c = buf_byte(b,i) in
  ok==1 && (qe_digit(c)==1 || (c>=97 && c<=102)) ? 1 : 0;

/// Require exactly the requested number of lowercase hexadecimal characters.
fn qe_hash(b:int,p:int,n:int,want:int) -> int =
  n==want ? iterate(qe_hex_step,n,1,b+p) : 0;

/// Validate one canonical uppercase alphanumeric segment character.
fn qe_segment_step(st:int,i:int,b:int,sep:int) -> int =
  let c = buf_byte(b,i) in
  st==0 ? 0 :
  (c>=65 && c<=90) || qe_digit(c)==1 ? 1 :
  c==sep && st==1 ? 2 : 0;

/// Match one or more nonempty uppercase alphanumeric segments.
fn qe_segments(b:int,p:int,n:int,sep:int) -> int =
  n>0 && iterate(qe_segment_step,n,2,b+p,sep)==1 ? 1 : 0;

/// A receipt identifier is GS- followed by nonempty hyphen-separated segments.
fn qe_id(b:int,p:int,n:int) -> int =
  n<4 || n>128 ? 0 :
  buf_byte(b,p)==71 && buf_byte(b,p+1)==83 && buf_byte(b,p+2)==45 &&
    qe_segments(b,p+3,n-3,45)==1 ? 1 : 0;

/// Return packed value*4+length for one to three decimal digits; zero for no digits.
fn qe_uint(b:int,p:int,n:int) -> int =
  n<1 || qe_digit(buf_byte(b,p))==0 ? 0 :
  let a = buf_byte(b,p)-48 in
  n<2 || qe_digit(buf_byte(b,p+1))==0 ? a*4+1 :
  let ab = a*10+buf_byte(b,p+1)-48 in
  n<3 || qe_digit(buf_byte(b,p+2))==0 ? ab*4+2 :
  (ab*10+buf_byte(b,p+2)-48)*4+3;

/// Parse a failed baseline exit (1..255), matching the concrete observation shape.
/// Expected strings add a parenthesized explanation; observed strings end at the evidence.
fn qe_baseline(b:int,p:int,n:int,kind:int,expected:int) -> int =
  let prefix = kind==3 ? 30 : 24 in
  let ok = kind==3 ? qe_bridge_prefix(b,p,n) : qe_runtime_prefix(b,p,n) in
  ok==0 ? 0 :
  let u = qe_uint(b,p+prefix,n-prefix) in
  let rc = u/4 in let q = prefix+u%4 in
  rc<1 || rc>255 ? 0 :
  ((kind==3 && qe_absent_prefix(b,p+q,n-q)!=1) ? 0 :
    let end = q+(kind==3 ? 11 : 0) in
    (expected==0 ? n==end :
      (n>end+3 && buf_byte(b,p+end)==32 && buf_byte(b,p+end+1)==40 && buf_byte(b,p+n-1)==41))
      ? rc : 0);

/// Locate the first equals sign of the explicit gate receipt marker.
fn qe_marker_eq(acc:int,i:int,b:int) -> int =
  acc>0 ? acc : (buf_byte(b,i)==61 ? i+1 : 0);

/// Match one canonical GS_ marker and exactly one PASS observation.
fn qe_gate_pass(b:int,p:int,n:int) -> int =
  n<9 || buf_byte(b,p)!=71 || buf_byte(b,p+1)!=83 || buf_byte(b,p+2)!=95 ? 0 :
  let i=iterate(qe_marker_eq,n,0,b+p)-1 in
  i<4 || i+5>n ? 0 :
  qe_segments(b,p+3,i-3,95)!=1 || k_get_u32_le(b,p+i+1)!=1397965136 ? 0 :
  i+5==n ? 1 :
  (i+6<n && buf_byte(b,p+i+5)==95 && qe_segments(b,p+i+6,n-i-6,95)==1) ? 1 : 0;


/// Validate the explicit successful read/run observation for all v1 comparison kinds.
fn qe_candidate(b:int,p:int,n:int,kind:int) -> int =
  kind==1 ? qe_native_pass(b,p,n) :
  kind==3 ? (qe_bridge_pass(b,p,n)==1 ? qe_gate_pass(b,p+44,n-44) : 0) :
  kind!=2 || qe_public_pass(b,p,n)!=1 ? 0 :
  let a = qe_uint(b,p+45,n-45) in let end = 45+a%4 in
  a/4<1 ? 0 : qe_full_pass(b,p+end,n-end);

// State byte offsets, disjoint from seen ID table at 512:
// 0 fd, 8 bytes, 16 io (0=reading,1=eof,2=error/limit), 24 reason,
// 32 field start, 40 column, 48 completed rows, 56 kind, 64 primary hash start,
// 72 expected exit, 80 pending ID start, 88 pending ID length, 96 duplicate.
// Scratch for k_memeq is at 128; table starts at 512.
// Each seen ID uses [start,len] as two little-endian words, max 256.

/// Read bounded chunks through actual EOF; reject truncation or read errors.
effect(read,mmap) fn qe_read_step(st:int,i:int,b:int) -> int =
  k_get_u64_le(st,16)!=0 ? st :
  let pos = k_get_u64_le(st,8) in
  let rem = 65537-pos in
  rem<=0 ? (let z=k_put_u64_le(st,16,2) in st+z*0) :
  let want = rem>4096 ? 4096 : rem in
  let got = sys_read(k_get_u64_le(st,0),b+pos,want) in
  got<0 || got>want ? (let z=k_put_u64_le(st,16,2) in st+z*0) :
  got==0 ? (let z=k_put_u64_le(st,16,1) in st+z*0) :
  let z=k_put_u64_le(st,8,pos+got) in st+z*0;

/// Record the first malformed-field reason and stop processing this input.
effect(mmap) fn qe_bad(st:int,why:int) -> int =
  let z=k_put_u64_le(st,24,why) in st+z*0;

/// Compare a pending identifier with one already validated identifier, byte for byte.
effect(mmap) fn qe_seen_step(st:int,i:int,b:int) -> int =
  k_get_u64_le(st,96)!=0 ? st :
  let a=k_get_u64_le(st,80) in let n=k_get_u64_le(st,88) in
  let t=512+i*16 in let p=k_get_u64_le(st,t) in let l=k_get_u64_le(st,t+8) in
  n==l && k_memeq(b,a,b,p,n,st+128)==1 ?
    (let z=k_put_u64_le(st,96,1) in st+z*0) : st;

/// Require a canonical unique identifier; remember its slice for later rows.
effect(mmap) fn qe_add_id(st:int,b:int,p:int,n:int) -> int =
  qe_id(b,p,n)!=1 ? qe_bad(st,6) :
  let count=k_get_u64_le(st,48) in
  count>=256 ? qe_bad(st,10) :
  let q=k_put_u64_le(st,80,p)+k_put_u64_le(st,88,n)+k_put_u64_le(st,96,0) in
  let seen=iterate(qe_seen_step,count,st+q*0,b) in
  k_get_u64_le(seen,96)!=0 ? qe_bad(seen,4) :
  let t=512+count*16 in let a=k_put_u64_le(seen,t,p)+k_put_u64_le(seen,t+8,n) in seen+a*0;

/// Validate one completed field in its schema column, retaining only needed comparison state.
effect(mmap) fn qe_field(st:int,b:int,p:int,n:int,col:int) -> int =
  n<=0 ? qe_bad(st,2) :
  buf_byte(b,p)==32 || buf_byte(b,p+n-1)==32 ? qe_bad(st,2) :
  col==0 ? qe_add_id(st,b,p,n) :
  col>=1 && col<=3 ? (qe_hash(b,p,n,40)==1 ? st : qe_bad(st,3)) :
  col==5 ? (
    qe_hash(b,p,n,64)!=1 ? qe_bad(st,3) :
    let z=k_put_u64_le(st,64,p) in st+z*0
  ) :
  col==6 ? (
    let k=qe_kind(b,p,n) in k==0 ? qe_bad(st,7) :
    let z=k_put_u64_le(st,56,k) in st+z*0
  ) :
  col==7 ? (
    qe_hash(b,p,n,64)!=1 ? qe_bad(st,3) :
    k_get_u64_le(st,56)==1 && k_memeq(b,p,b,k_get_u64_le(st,64),64,st+128)!=1 ? qe_bad(st,7) : st
  ) :
  col==9 ? (qe_hash(b,p,n,64)==1 ? st : qe_bad(st,3)) :
  col==10 ? (
    let rc=qe_baseline(b,p,n,k_get_u64_le(st,56),1) in
    rc==0 ? qe_bad(st,9) :
    let z=k_put_u64_le(st,72,rc) in st+z*0
  ) :
  col==11 ? (
    qe_baseline(b,p,n,k_get_u64_le(st,56),0)!=k_get_u64_le(st,72) ? qe_bad(st,9) : st
  ) :
  col==12 ? (qe_candidate(b,p,n,k_get_u64_le(st,56))==1 ? st : qe_bad(st,9)) :
  col==15 ? (qe_tracking(b,p,n)==1 ? st : qe_bad(st,8)) :
  col==16 || col==17 ? (qe_unobserved(b,p,n)==1 ? st : qe_bad(st,8)) : st;

/// Scan the body one byte at a time; tabs split fields and LF completes rows.
effect(mmap) fn qe_scan(st:int,k:int,b:int) -> int =
  k_get_u64_le(st,24)!=0 ? st :
  let i=k+262 in let c=buf_byte(b,i) in
  c==9 || c==10 ? (
    let col=k_get_u64_le(st,40) in
    (c==9 && col>=17) || (c==10 && col!=17) ? qe_bad(st,2) :
    let p=k_get_u64_le(st,32) in let s=qe_field(st,b,p,i-p,col) in
    k_get_u64_le(s,24)!=0 ? s :
    let z=k_put_u64_le(s,32,i+1)+k_put_u64_le(s,40,c==9 ? col+1 : 0) in
    let r=c==10 ? k_put_u64_le(s,48,k_get_u64_le(s,48)+1) : 0 in s+(z+r)*0
  ) :
  c<32 || c==127 ? qe_bad(st,5) : st;

/// Report a specific static format error; a PASS never claims real test or release execution.
effect(write) fn qe_report(why:int) -> int =
  why==0 ? (
    let w=sys_write(1,"GS_QA_EVIDENCE_SCHEMA=PASS format_only=1\n",41) in w*0
  ) : (
    let w=why==1 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=header\n",41) :
      why==2 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=shape\n",40) :
      why==3 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=hash\n",39) :
      why==4 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=duplicate_id\n",47) :
      why==5 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=delimiter\n",44) :
      why==6 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=atlas_id\n",43) :
      why==7 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=comparison\n",45) :
      why==8 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=publication_state\n",52) :
      why==9 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=observation\n",46) :
      why==10 ? sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=limit\n",40) :
      sys_write(2,"GS_QA_EVIDENCE_SCHEMA=FAIL reason=io_or_usage\n",46) in
    (why==11 ? 2 : 1)+w*0
  );

/// Validate the single explicitly supplied input path as a bounded static QA receipt.
effect(openat,read,close,mmap,write,exit_group)
fn main(x:int) -> int =
  cli_argc()!=2 ? sys_exit(qe_report(11)) :
  let fd=sys_openat(0-100,cli_argv_ptr(1),655360,0) in
  fd<0 ? sys_exit(qe_report(11)) :
  let st=sys_mmap_rw(8192) in let b=sys_mmap_rw(69632) in
  st<=0 || b<=0 ? (let c=sys_close(fd) in sys_exit(qe_report(11)+c*0)) :
  let a=k_put_u64_le(st,0,fd) in let r=iterate(qe_read_step,128,st+a*0,b) in
  let c=sys_close(fd) in let n=k_get_u64_le(r,8+c*0) in
  n>65536 ? sys_exit(qe_report(10)) :
  k_get_u64_le(r,16)!=1 ? sys_exit(qe_report(11)) :
  qe_header(b,n)!=1 ? sys_exit(qe_report(1)) :
  n==262 ? sys_exit(qe_report(2)) :
  buf_byte(b,n-1)!=10 ? sys_exit(qe_report(5)) :
  let u = k_put_u64_le(r,32,262) in let quantity = n - 262 in
  let done = iterate(qe_scan, quantity, r+u*0, b) in
  let reason=k_get_u64_le(done,24) in
  let out=reason!=0 ? reason : (k_get_u64_le(done,48)==0 ? 2 : 0) in
  sys_exit(qe_report(out));
