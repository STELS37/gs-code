import "tools/gs-native-authoring/authoring_doc_contract.gs"

// Native zero-libc conformance of the shared scanner against the canonicalizer TSV.
// The gate reads at most 16384 fixture bytes; each row's decoded source is <=4096 bytes.

/// Read an exact bounded fixture stream and reject truncation or read failure.
effect(read,mmap) fn ag_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos :
  pos>=16385 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=16385-pos in
  let n=sys_read(fd,b+pos,rem) in
  n<0 || n>rem ? pos+(buf_set_u64(s,16,2)&0) :
  n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Find a delimiter within one bounded source slice.
fn ag_find_step(p:int,i:int,b:int,hi:int,delim:int)->int =
  p<hi && (buf_byte(b,p)&255)!=delim ? p+1 : p;
/// Return the next delimiter or the exclusive end of the slice.
fn ag_find(b:int,lo:int,hi:int,delim:int)->int =
  lo<0 || lo>hi ? hi : iterate(ag_find_step,hi-lo,lo,b,hi,delim);
/// Decode one escaped fixture byte, preserving all unrecognized escapes literally.
fn ag_decode_step(k:int,i:int,b:int,hi:int,s:int)->int =
  let p=buf_u64(s,0),out=buf_u64(s,8) in
  p>=hi ? k :
  let c=buf_byte(b,p)&255,q=p+1<hi ? buf_byte(b,p+1)&255 : 0 in
  let esc=c==92 && (q==110 || q==114 || q==116) in
  let v=esc ? (q==110 ? 10 : q==114 ? 13 : 9) : c in
  let a=buf_set_byte(out,k,v),z=buf_set_u64(s,0,p+(esc ? 2 : 1)) in k+1+((a+z)&0);
/// Decode a fixture field, including the explicit empty sentinel.
fn ag_decode(b:int,lo:int,hi:int,out:int,s:int)->int =
  hi-lo==7 && buf_byte(b,lo)==64 && buf_byte(b,lo+1)==69 &&
  buf_byte(b,lo+2)==77 && buf_byte(b,lo+3)==80 && buf_byte(b,lo+4)==84 &&
  buf_byte(b,lo+5)==89 && buf_byte(b,lo+6)==64 ? 0 :
  let a=buf_set_u64(s,0,lo)+buf_set_u64(s,8,out) in
  iterate(ag_decode_step,hi-lo,0+(a&0),b,hi,s);
/// Compare two exact byte buffers without interpreting text encoding.
fn ag_equal_step(ok:int,i:int,a:int,b:int)->int =
  ok!=0 && buf_byte(a,i)==buf_byte(b,i) ? 1 : 0;
/// Return one for identical buffers of the supplied length.
fn ag_equal(a:int,b:int,n:int)->int = iterate(ag_equal_step,n,1,a,b);
/// Reconstruct one edit using original-source byte offsets and normalized buffer spans.
fn ag_edit_step(ok:int,i:int,c:int,src:int,out:int,s:int)->int =
  ok==0 ? 0 :
  let r=c+512+i*48,lo=buf_u64(r,0),hi=buf_u64(r,8),ol=buf_u64(r,16),n=buf_u64(r,24) in
  let prev=buf_u64(s,0),p=buf_u64(s,8),total=buf_u64(s,16),size=df_get(c,2) in
  lo<prev || hi<=lo || hi>size || ol+n>df_get(c,5) || n<0 || p+lo-prev+n>size || total+n>16384 ? 0 :
  let a=buf_copy(out+p,src+prev,lo-prev) in
  let b=buf_copy(out+p+lo-prev,df_get(c,1)+ol,n) in
  let z=buf_set_u64(s,0,hi)+buf_set_u64(s,8,p+lo-prev+n)+buf_set_u64(s,16,total+n) in 1+((a+b+z)&0);
/// Prove that the complete edit list recreates exactly the canonical output.
fn ag_apply(c:int,src:int,out:int,s:int)->int =
  let count=df_get(c,13),n=df_get(c,2) in
  count>64 ? 0 :
  let z=buf_set_u64(s,0,0)+buf_set_u64(s,8,0)+buf_set_u64(s,16,0) in
  let ok=iterate(ag_edit_step,count,1+(z&0),c,src,out,s) in
  let prev=buf_u64(s,0),p=buf_u64(s,8) in
  ok==0 || prev>n || p+n-prev!=df_get(c,5) ? 0 :
  let w=buf_copy(out+p,src+prev,n-prev) in ag_equal(out,df_get(c,1),df_get(c,5))+(w&0);
/// Check one decoded fixture, including exact reconstruction and idempotence.
fn ag_case(mem:int,n:int,want:int,rc:int)->int =
  let c=mem+16384,src=mem+24576,expected=mem+32768,out=mem+40960 in
  let q=ac_doc_scan(c,src,n,out,1) in let err=df_get(q,15),count=df_get(q,13) in
  rc==18 ? (err!=0 && ac_doc_diag_exit(err)==18 && want==0 ? 1 : 0) :
  err!=0 || (rc==0 && count!=0) || (rc==17 && count==0) || (rc!=0 && rc!=17) ? 0 :
  df_get(q,5)!=want || ag_equal(out,expected,want)==0 || ag_apply(q,src,mem+49152,mem+73728)==0 ? 0 :
  let r=ac_doc_scan(c,out,want,mem+57344,1) in
  df_get(r,15)==0 && df_get(r,13)==0 && df_get(r,5)==want && ag_equal(out,mem+57344,want)!=0 ? 1 : 0;
/// Parse and validate exactly one six-column canonicalizer TSV row.
fn ag_row(mem:int,b:int,lo:int,hi:int)->int =
  let a=ag_find(b,lo,hi,9),d=ag_find(b,a+1,hi,9),e=ag_find(b,d+1,hi,9) in
  let f=ag_find(b,e+1,hi,9),g=ag_find(b,f+1,hi,9) in
  a>=hi || d>=hi || e>=hi || f>=hi || g>=hi || ag_find(b,g+1,hi,9)!=hi ? 0 :
  let rc=d-a==2 && buf_byte(b,a+1)==48 ? 0 :
     d-a==3 && buf_byte(b,a+1)==49 && buf_byte(b,a+2)==55 ? 17 :
     d-a==3 && buf_byte(b,a+1)==49 && buf_byte(b,a+2)==56 ? 18 : 201 in
  g-f>4096 || hi-g>4096 ? 0 :
  let n=ag_decode(b,f+1,g,mem+24576,mem+73728) in
  let want=ag_decode(b,g+1,hi,mem+32768,mem+73728) in ag_case(mem,n,want,rc);
/// Iterate bounded fixture rows; keep positive, negative, and failure counters.
fn ag_rows_step(pos:int,i:int,b:int,n:int,mem:int)->int =
  pos>=n || buf_u64(mem+73728,40)!=0 ? pos :
  let hi=ag_find(b,pos,n,10) in
  hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let ok=ag_row(mem,b,pos,hi) in
  let a=buf_set_u64(mem+73728,32,buf_u64(mem+73728,32)+1) in
  let z=buf_set_u64(mem+73728,40,ok==1 ? 0 : 1) in hi+1+((a+z)&0);
/// Validate the known diagnostic ID/exit/severity contract and unknown sentinel.
fn ag_diag_step(ok:int,i:int,unused:int)->int =
  ok!=0 && ac_doc_diag_id(i)==42000+i && ac_doc_diag_severity(i)==(i==0 ? 2 : 1) &&
  ac_doc_diag_exit(i)==(i==0 ? 17 : i==6 || i==7 ? 201 : 18) ? 1 : 0;

/// Build a small split declaration fixture without interpreting external text.
fn ag_split_template(b:int)->int =
  let u=buf_set_u64(b,0,7289203967150941797)+buf_set_u64(b,8,3399987964379687288)+buf_set_u64(b,16,8463143809117078816)+buf_set_u64(b,24,7815265374414660451)+buf_set_u64(b,32,7359003175659927916)+buf_set_u64(b,40,2338615504805898536)+buf_set_u64(b,48,8675445206762594365)+buf_set_u64(b,56,2879797854762089) in 63+(u&0);
/// Repeat the bounded split fixture exactly once per iteration.
fn ag_repeat_step(acc:int,i:int,b:int,t:int,n:int)->int =
  acc+(buf_copy(b+i*n,t,n)&0);
/// Fill deterministic fixture bytes for explicit capacity testing.
fn ag_fill_step(acc:int,i:int,b:int,v:int)->int = acc+(buf_set_byte(b,i,v)&0);
/// Check 64 accepted edits, overflow, aggregate replacement cap, and input byte cap.
effect(mmap) fn ag_bounds(c:int)->int =
  let b=sys_mmap_rw(65537),out=sys_mmap_rw(65537),t=sys_mmap_rw(4096) in
  b<=0 || out<=0 || t<=0 ? 0 :
  let n=ag_split_template(t) in
  let fill=iterate(ag_repeat_step,65,0,b,t,n) in
  let a=ac_doc_scan(c,b,64*n+(fill&0),out,1) in
  df_get(a,15)!=0 || df_get(a,13)!=64 ? 0 :
  let z=ac_doc_scan(c,b,65*n,out,1) in
  df_get(z,15)!=8 ? 0 :
  let pre=buf_set_u64(b,0,7289203967150941797)+buf_set_u64(b,8,3399987964379687288)+buf_set_u64(b,16,32) in
  let follow=iterate(ag_fill_step,20000,0,b+17,122) in
  let tail=b+17+20000 in
  let end=buf_set_u64(tail,0,3254176624847775242)+buf_set_u64(tail,8,8295697723218094398)+buf_set_u64(tail,16,2915070824633299833)+buf_set_u64(tail,24,171649328) in
  let q=ac_doc_scan(c,b,20045+((pre+follow+end)&0),out,1) in
  df_get(q,15)!=8 ? 0 :
  let w=iterate(ag_fill_step,65536,0,b,120) in
  let first=buf_set_byte(b,0,47)+buf_set_byte(b,1,47)+buf_set_byte(b,65535,10) in
  let r=ac_doc_scan(c,b,65536+((w+first)&0),out,1) in
  df_get(r,15)!=0 || df_get(r,13)!=0 || df_get(r,5)!=65536 ? 0 :
  let last=ac_doc_scan(c,b,65537,out,1) in df_get(last,15)==7 ? 1 : 0;

/// Execute the native corpus gate and print only a verified pass marker.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let mem=sys_mmap_rw(131072),b=sys_mmap_rw(16385),rs=sys_mmap_rw(4096) in
  mem<=0 || b<=0 || rs<=0 ? sys_exit(201) :
  let fd=sys_openat(0-100,cli_argv_ptr(1),655360,0) in fd<0 ? sys_exit(201) :
  let u=buf_set_u64(rs,0,fd)+buf_set_u64(rs,8,b)+buf_set_u64(rs,16,0) in
  let n=iterate(ag_read_step,128,0+(u&0),rs) in let close=sys_close(fd) in
  n>16384 || buf_u64(rs,16)!=1 || close!=0 ? sys_exit(201) :
  let p=iterate(ag_rows_step,128,0,b,n,mem) in
  p<n || buf_u64(mem+73728,40)!=0 || buf_u64(mem+73728,32)!=37 ||
  iterate(ag_diag_step,10,1,0)!=1 || ac_doc_diag_id(10)!=0 || ag_bounds(mem+16384)!=1 ? sys_exit(1) :
  let w=sys_write(1,"GS_AUTHORING_DOC_NATIVE=PASS_37_BOUNDS\n",39) in sys_exit(w==39 ? 0 : 201);
