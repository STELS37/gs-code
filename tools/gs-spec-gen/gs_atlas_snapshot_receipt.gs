import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Static, receipt-only reference comparison. Reads one explicit local path.
// Does not inspect Git, Atlas, services, queues, remote CI or artifacts.
// Supplied content hashes and counts require independent source-byte evidence.
// MATCH_DECLARED_REFERENCE is never a claim of current/remote state.

/// Require the exact v1 header and newline before the single data row.
effect(mmap) fn av_header(b:int,n:int) -> bool =
  n>30 && buf_u64(b,0)==7020113879886948131 &&
    buf_u64(b,8)==7526482966033411443 &&
    buf_u64(b,16)==7594585633988637807 &&
    (buf_u64(b,24)&281474976710655)==11207552496752;

/// Mark malformed input without accepting a partial receipt.
effect(mmap) fn av_bad(s:int) -> int = s+(buf_set_u64(s,16,1)&0);

/// Scan one ASCII byte of the exactly 28-column, single-row receipt.
effect(mmap) fn av_scan(s:int,i:int,b:int,n:int) -> int =
  buf_u64(s,16)!=0 ? s :
  let p=30+i in let c=buf_byte(b,p) in
  (c==9||c==10) ? (
    let a=buf_u64(s,0) in let f=buf_u64(s,8) in
    (p<=a||f>=28||(c==10&&p!=n-1)||(c==9&&p==n-1)) ? av_bad(s) : (
      let z=buf_set_u64(s+64+f*16,0,a)+buf_set_u64(s+64+f*16,8,p-a) in
      let q=buf_set_u64(s,0,p+1)+buf_set_u64(s,8,f+1) in s+((z+q)&0)
    )
  ) : (c<33||c>126)?av_bad(s):s;

/// Address of one validated field.
effect(mmap) fn av_ptr(s:int,b:int,i:int) -> int = b+buf_u64(s+64+i*16,0);

/// Length of one validated field.
effect(mmap) fn av_len(s:int,i:int) -> int = buf_u64(s+64+i*16,8);

/// Match one lowercase hexadecimal byte.
effect(mmap) fn av_hex_step(ok:int,i:int,p:int) -> int =
  let c=buf_byte(p,i) in ok==1&&((c>=48&&c<=57)||(c>=97&&c<=102))?1:0;

/// Validate a complete fixed-width lowercase hexadecimal token.
effect(mmap) fn av_hex(p:int,n:int,w:int) -> bool =
  n==w&&iterate(av_hex_step,n,1,p)==1;

/// Match one equal byte.
effect(mmap) fn av_eq_step(ok:int,i:int,a:int,b:int) -> int =
  ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;

/// Compare two complete same-length fields.
effect(mmap) fn av_eq(a:int,b:int,n:int) -> bool = iterate(av_eq_step,n,1,a,b)==1;

/// Match the explicit unknown spelling.
effect(mmap) fn av_unknown(p:int,n:int) -> bool =
  n==7&&(buf_u64(p,0)&72057594037927935)==22051046311022165;

/// Match the explicit unobserved evidence state.
effect(mmap) fn av_unobserved(p:int,n:int) -> bool =
  n==12&&buf_u64(p,0)==4995409320353222478&&(buf_u64(p,8)&4294967295)==1145394770;

/// Match a separate evidence-reference state (never its outcome).
effect(mmap) fn av_separate(p:int,n:int) -> bool =
  n==16&&buf_u64(p,0)==4995689708199626067&&buf_u64(p,8)==6075436459152986719;

/// Parse one bounded canonical decimal count.
effect(mmap) fn av_dec_step(v:int,i:int,p:int) -> int =
  let c=buf_byte(p,i) in v<0||c<48||c>57?0-1:v*10+c-48;

/// Read a receipt count; reject leading zeros and a count above the receipt limit.
effect(mmap) fn av_count(s:int,b:int,i:int) -> int =
  let p=av_ptr(s,b,i) in let n=av_len(s,i) in
  n<1||n>7||(n>1&&buf_byte(p,0)==48)?0-1:(
    let v=iterate(av_dec_step,n,0,p) in v<0||v>1000000?0-1:v
  );

/// Verify all count fields individually before comparing their values.
effect(mmap) fn av_count_step(ok:int,i:int,s:int,b:int) -> int =
  ok==1&&av_count(s,b,i+6)>=0?1:0;

/// Compare the roadmap total, summary's two declared counters and boot's five counters.
effect(mmap) fn av_counts(s:int,b:int) -> bool =
  iterate(av_count_step,13,1,s,b)!=1?false:
  let done=av_count(s,b,6) in let progress=av_count(s,b,7) in
  let review=av_count(s,b,8) in let blocked=av_count(s,b,9) in let open=av_count(s,b,10) in
  done+progress+review+blocked+open==av_count(s,b,11) &&
    done==av_count(s,b,12)&&open==av_count(s,b,13)&&
    done==av_count(s,b,14)&&progress==av_count(s,b,15)&&review==av_count(s,b,16)&&
    blocked==av_count(s,b,17)&&open==av_count(s,b,18);

/// Validate the snapshot revision and all five digest strings.
effect(mmap) fn av_hash_step(ok:int,i:int,s:int,b:int) -> int =
  ok==1&&av_hex(av_ptr(s,b,i),av_len(s,i),i==0?40:64)?1:0;

/// Reference an evidence receipt without claiming that the referenced evidence proves success.
effect(mmap) fn av_evidence(s:int,b:int,i:int,allow_unknown_revision:int) -> bool =
  let p=av_ptr(s,b,i) in let n=av_len(s,i) in
  let r=av_ptr(s,b,i+1) in let rn=av_len(s,i+1) in
  let h=av_ptr(s,b,i+2) in let hn=av_len(s,i+2) in
  av_unobserved(p,n)?av_unknown(r,rn)&&av_unknown(h,hn):
  av_separate(p,n)&&(av_hex(r,rn,40)||(allow_unknown_revision==1&&av_unknown(r,rn)))&&av_hex(h,hn,64);

/// Bind each canonical declared roadmap counter to the generation identity.
effect(mmap) fn av_generation_count(c:int,i:int,s:int,b:int,p:int) -> int =
  let a=s256_update(c,av_ptr(s,b,i+6),av_len(s,i+6)) in
  let z=s256_update(c+(a&0),p+(i==4?16:17),1) in c+(z&0);

/// Recompute the claimed generation digest from ordered supplied hashes and counters.
effect(mmap) fn av_generation(s:int,b:int,c:int) -> bool =
  let p=s+1024 in
  let a=buf_set_u64(p,0,5999160103391941447)+buf_set_u64(p,8,3555133784284812895)+buf_set_byte(p,16,10)+buf_set_byte(p,17,9) in
  let q=s256_init(c+(a&0)) in
  let z0=s256_update(c+(q&0),p,17) in
  let z1=s256_update(c+(z0&0),av_ptr(s,b,2),64) in
  let z2=s256_update(c+(z1&0),av_ptr(s,b,3),64) in
  let z3=s256_update(c+(z2&0),av_ptr(s,b,4),64) in
  let z4=s256_update(c+(z3&0),av_ptr(s,b,5),64) in
  let z5=s256_update(c+(z4&0),p+16,1) in
  let z6=iterate(av_generation_count,5,c+(z5&0),s,b,p) in
  let z7=s256_final_hex(z6) in
  av_eq(c+240+(z7&0),av_ptr(s,b,1),64);

/// Validate only the supplied receipt fields and their internal relationships.
effect(mmap) fn av_validate(s:int,b:int,n:int,c:int) -> int =
  !av_header(b,n)||buf_byte(b,n-1)!=10?1:
  let k=buf_set_u64(s,0,30) in let q=iterate(av_scan,n-30,s+(k&0),b,n) in
  buf_u64(q,16)!=0||buf_u64(q,8)!=28?1:
  iterate(av_hash_step,6,1,q,b)!=1?2:
  !av_counts(q,b)?4:
  !av_generation(q,b,c)?3:
  !av_evidence(q,b,19,0)||!av_evidence(q,b,22,0)||!av_evidence(q,b,25,1)?5:0;

/// Compare to an explicitly declared target reference; never infer a live current revision.
effect(mmap) fn av_reference(s:int,b:int,r:int,g:int) -> int =
  let rn=bslice_cstr_len(r,4096) in let gn=bslice_cstr_len(g,4096) in
  av_unknown(r,rn)&&av_unknown(g,gn)?6:
  !av_hex(r,rn,40)||!av_hex(g,gn,64)?8:
  !av_eq(r,av_ptr(s,b,0),40)||!av_eq(g,av_ptr(s,b,1),64)?7:0;

/// Report the local metadata comparison; no output calls anything current.
effect(write) fn av_report(why:int) -> int =
  why==0 ? (let w=sys_write(1,"GS_ATLAS_VIEW_RECEIPT=PASS relation=MATCH_DECLARED_REFERENCE receipt_only=1 current=NOT_ASSERTED\n",97) in w==97?0:2) :
  let w=why==1?sys_write(2,"GS_ATLAS_VIEW_RECEIPT=FAIL reason=shape\n",40):
    why==2?sys_write(2,"GS_ATLAS_VIEW_RECEIPT=FAIL reason=hash\n",39):
    why==3?sys_write(2,"GS_ATLAS_VIEW_RECEIPT=FAIL reason=generation\n",45):
    why==4?sys_write(2,"GS_ATLAS_VIEW_RECEIPT=FAIL reason=count\n",40):
    why==5?sys_write(2,"GS_ATLAS_VIEW_RECEIPT=FAIL reason=evidence_reference\n",53):
    why==6?sys_write(2,"GS_ATLAS_VIEW_RECEIPT=HOLD reason=target_not_observed receipt_only=1 current=NOT_ASSERTED\n",90):
    why==7?sys_write(2,"GS_ATLAS_VIEW_RECEIPT=HOLD reason=reference_mismatch receipt_only=1 current=NOT_ASSERTED\n",89):
    sys_write(2,"GS_ATLAS_VIEW_RECEIPT=FAIL reason=io_or_usage\n",46) in
  (why==8?2:1)+(w&0);

/// Read one explicit receipt and declared comparison reference, no other files.
effect(openat,read,close,mmap,write,exit_group) fn main(x:int) -> int =
  cli_argc()!=4 ? sys_exit(av_report(8)) :
  let b=sys_mmap_rw(270336) in let s=sys_mmap_rw(4096) in let c=sys_mmap_rw(4096) in
  b<=0||s<=0||c<=0?sys_exit(av_report(8)):
  let n=bslice_read_file_262k(b,cli_argv_ptr(1)) in
  n<0?sys_exit(av_report(8)): n>4096?sys_exit(av_report(1)):
  let why=av_validate(s,b,n,c) in
  sys_exit(av_report(why!=0?why:av_reference(s,b,cli_argv_ptr(2),cli_argv_ptr(3))));
