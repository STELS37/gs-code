import "tools/gs-lsp/lsp_authoring_action_core.gs"

// Read-only LSP-compatible preview adapter; no command or top-level edit.
// preview URI VERSION FILE|-
// resolve CURRENT_URI CURRENT_VERSION TICKET_URI TICKET_VERSION TICKET_SHA256 FILE|-

/// Count a bounded CLI string without accepting a truncated argument.
fn lpa_arg_step(p:int,i:int,b:int)->int = buf_byte(b,p)==0 ? p : p+1;
/// Return byte count through first NUL, or bound+1 for an overlong argument.
fn lpa_arg_len(b:int,cap:int)->int = b<=0 ? cap+1 : iterate(lpa_arg_step,cap+1,0,b);
/// Compare an exact 7-byte command argument with its terminating NUL.
fn lpa_mode(p:int)->int =
  lpa_arg_len(p,7)!=7 ? 0 :
  buf_byte(p,0)==112 && buf_byte(p,1)==114 && buf_byte(p,2)==101 && buf_byte(p,3)==118 && buf_byte(p,4)==105 && buf_byte(p,5)==101 && buf_byte(p,6)==119 ? 1 :
  buf_byte(p,0)==114 && buf_byte(p,1)==101 && buf_byte(p,2)==115 && buf_byte(p,3)==111 && buf_byte(p,4)==108 && buf_byte(p,5)==118 && buf_byte(p,6)==101 ? 2 : 0;
/// Decode one bounded decimal version digit; reject non-digits without coercion.
fn lpa_version_step(v:int,i:int,b:int)->int =
  v<0 ? -1 : let x=buf_byte(b,i)&255 in x<48 || x>57 ? -1 : v*10+x-48;
/// Parse a signed LSP integer version, with a distinct invalid sentinel.
fn lpa_version(b:int)->int =
  let n=lpa_arg_len(b,11),neg=buf_byte(b,0)==45,lo=neg ? 1 : 0 in
  n<=lo || n>11 || n-lo>10 ? 9223372036854775807 :
  let x=iterate(lpa_version_step,n-lo,0,b+lo) in
  x<0 || x>(neg ? 2147483648 : 2147483647) ? 9223372036854775807 : neg ? 0-x : x;
/// Convert a single canonical lowercase hexadecimal character to its value.
fn lpa_nibble(b:int)->int = b>=48 && b<=57 ? b-48 : b>=97 && b<=102 ? b-87 : -1;
/// Decode one pair of exact SHA-256 ticket hex digits.
fn lpa_ticket_step(ok:int,i:int,p:int,out:int)->int =
  ok==0 ? 0 :
  let a=lpa_nibble(buf_byte(p,i*2)&255),b=lpa_nibble(buf_byte(p,i*2+1)&255) in
  a<0 || b<0 ? 0 : 1+(buf_set_byte(out,i,a*16+b)&0);
/// Reject malformed, truncated, or noncanonical ticket digest strings.
fn lpa_ticket(p:int,out:int)->int =
  lpa_arg_len(p,64)!=64 ? 0 : iterate(lpa_ticket_step,32,1,p,out);
/// Consume a bounded read-only source stream, with explicit EOF/read status.
effect(read,mmap) fn lpa_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos :
  pos>=65537 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=65537-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) :
  n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;

/// Convert a nibble into a canonical lowercase hexadecimal output byte.
fn lpa_hex_nib(x:int)->int = x<10 ? 48+x : 87+x;
/// Encode one exact digest byte into output ASCII.
fn lpa_hex_step(acc:int,i:int,src:int,dst:int)->int =
  let x=buf_byte(src,i)&255 in
  acc+((buf_set_byte(dst,i*2,lpa_hex_nib(x/16))+buf_set_byte(dst,i*2+1,lpa_hex_nib(x%16)))&0);
/// Emit the full 32-byte SHA-256 digest as 64 lowercase hex digits.
effect(write,mmap) fn lpa_hash(sc:int,digest:int)->int =
  let z=iterate(lpa_hex_step,32,0,digest,sc) in
  let w=sys_write(1,sc,64+(z&0)) in w==64 ? 0 : 1;
/// Emit one reverse decimal digit of a bounded positive magnitude.
fn lpa_num_rev(s:int,i:int,b:int)->int =
  let v=s/256,n=s%256 in v==0 && n>0 ? s :
  let z=buf_set_byte(b,n,48+v%10) in (v/10)*256+n+1+(z&0);
/// Reverse a small decimal scratch field into forward output order.
fn lpa_num_fwd(acc:int,i:int,b:int,n:int)->int =
  acc+(buf_set_byte(b,32+i,buf_byte(b,n-1-i))&0);
/// Emit a signed, bounded LSP integer as exact JSON decimal.
effect(write,mmap) fn lpa_num(sc:int,v:int)->int =
  let neg=v<0,x=neg ? 0-v : v in let r=iterate(lpa_num_rev,16,x*256,sc) in
  let n=r%256 in let z=iterate(lpa_num_fwd,n,0,sc,n) in
  let a=neg ? (sys_write(1,"-",1)==1 ? 0 : 1) : 0 in let w=sys_write(1,sc+32,n+(z&0)) in a+(w==n ? 0 : 1);
/// Escape one validated raw UTF8 byte into a JSON string buffer.
fn lpa_esc_step(pos:int,i:int,src:int,dst:int)->int =
  let b=buf_byte(src,i)&255 in
  b==34 || b==92 ?
    pos+2+((buf_set_byte(dst,pos,92)+buf_set_byte(dst,pos+1,b))&0) :
  b<32 ?
    pos+6+((buf_set_byte(dst,pos,92)+buf_set_byte(dst,pos+1,117)+buf_set_byte(dst,pos+2,48)+buf_set_byte(dst,pos+3,48)+buf_set_byte(dst,pos+4,lpa_hex_nib(b/16))+buf_set_byte(dst,pos+5,lpa_hex_nib(b%16)))&0) :
  pos+1+(buf_set_byte(dst,pos,b)&0);
/// Emit exact JSON text; all callers validate UTF8 before projecting.
effect(write,mmap) fn lpa_string(sc:int,src:int,n:int)->int =
  n<0 || n>16384 ? 1 :
  let a=buf_set_byte(sc,0,34) in let p=iterate(lpa_esc_step,n,1+(a&0),src,sc) in
  let z=buf_set_byte(sc,p,34) in let w=sys_write(1,sc,p+1+(z&0)) in w==p+1 ? 0 : 1;
/// Emit diagnostic phrase from the shared native authoring contract.
effect(write,mmap) fn lpa_phrase(sc:int,reason:int,field:int)->int =
  let n=ac_doc_diag_phrase(reason,field,sc+100000) in n<=0 ? 1 : lpa_string(sc,sc+100000,n);
/// Emit one exact UTF16 LSP Range object.
effect(write,mmap) fn lpa_range(sc:int,r:int)->int =
  let a=(sys_write(1,"{\"start\":{\"line\":",17)==17 ? 0 : 1) in let x=lpa_num(sc,buf_u64(r,0)) in
  let b=(sys_write(1,",\"character\":",13)==13 ? 0 : 1) in let y=lpa_num(sc,buf_u64(r,8)) in
  let d=(sys_write(1,"},\"end\":{\"line\":",16)==16 ? 0 : 1) in let z=lpa_num(sc,buf_u64(r,16)) in
  let e=(sys_write(1,",\"character\":",13)==13 ? 0 : 1) in let u=lpa_num(sc,buf_u64(r,24)) in
  let f=(sys_write(1,"}}",2)==2 ? 0 : 1) in a+b+d+e+f+x+y+z+u;
/// Emit one standard LSP diagnostic, using shared machine code and severity.
effect(write,mmap) fn lpa_diag_step(err:int,i:int,c:int,sc:int)->int =
  let r=c+256+i*64,reason=buf_u64(r,32) in
  let sep=i>0 ? (sys_write(1,",",1)==1 ? 0 : 1) : 0 in
  let a=(sys_write(1,"{\"range\":",9)==9 ? 0 : 1) in let x=lpa_range(sc,r) in
  let b=(sys_write(1,",\"severity\":",12)==12 ? 0 : 1) in let sev=lpa_num(sc,ac_doc_diag_severity(reason)) in
  let d=(sys_write(1,",\"code\":",8)==8 ? 0 : 1) in let code=lpa_phrase(sc,reason,0) in
  let e=(sys_write(1,",\"source\":\"gs-authoring\",\"message\":",35)==35 ? 0 : 1) in let what=lpa_phrase(sc,reason,1) in
  let f=(sys_write(1,",\"data\":{\"why\":",15)==15 ? 0 : 1) in let why=lpa_phrase(sc,reason,2) in
  let g=(sys_write(1,",\"fix\":",7)==7 ? 0 : 1) in let fix=lpa_phrase(sc,reason,3) in
  let h=(sys_write(1,"}}",2)==2 ? 0 : 1) in err+sep+a+b+d+e+f+g+h+x+sev+code+what+why+fix;
/// Emit one standard LSP TextEdit inside the non-executable preview envelope.
effect(write,mmap) fn lpa_edit_step(err:int,i:int,c:int,sc:int)->int =
  let r=c+256+i*64 in let sep=i>0 ? (sys_write(1,",",1)==1 ? 0 : 1) : 0 in
  let a=(sys_write(1,"{\"range\":",9)==9 ? 0 : 1) in let x=lpa_range(sc,r) in
  let b=(sys_write(1,",\"newText\":",11)==11 ? 0 : 1) in let t=lpa_string(sc,buf_u64(r,40),buf_u64(r,48)) in
  let d=(sys_write(1,"}",1)==1 ? 0 : 1) in err+sep+a+b+d+x+t;
/// Emit an exact VersionedTextDocumentIdentifier.
effect(write,mmap) fn lpa_document(c:int,sc:int)->int =
  let a=(sys_write(1,"{\"uri\":",7)==7 ? 0 : 1) in let u=lpa_string(sc,lsa_get(c,2),lsa_get(c,3)) in
  let b=(sys_write(1,",\"version\":",11)==11 ? 0 : 1) in let v=lpa_num(sc,lsa_get(c,4)) in
  let d=(sys_write(1,"}",1)==1 ? 0 : 1) in a+b+d+u+v;
/// Emit snapshot identity bound to URI, signed version and complete raw digest.
effect(write,mmap) fn lpa_snapshot(c:int,sc:int)->int =
  let a=(sys_write(1,"{\"uri\":",7)==7 ? 0 : 1) in let u=lpa_string(sc,lsa_get(c,2),lsa_get(c,3)) in
  let b=(sys_write(1,",\"version\":",11)==11 ? 0 : 1) in let v=lpa_num(sc,lsa_get(c,4)) in
  let d=(sys_write(1,",\"source_bytes\":",16)==16 ? 0 : 1) in let n=lpa_num(sc,lsa_get(c,1)) in
  let e=(sys_write(1,",\"sha256\":\"",11)==11 ? 0 : 1) in let h=lpa_hash(sc,c+128) in
  let f=(sys_write(1,"\"}",2)==2 ? 0 : 1) in a+b+d+e+f+u+v+n+h;
/// Emit a disabled CodeAction; its WorkspaceEdit shape is data only, never executable.
effect(write,mmap) fn lpa_action(c:int,sc:int)->int =
  let a=(sys_write(1,"{\"title\":\"Preview canonical doc/effect layout\",\"kind\":\"quickfix\",\"disabled\":{\"reason\":\"Preview only; independently compile before enabling this action.\"},\"data\":{\"snapshot\":",173)==173 ? 0 : 1) in
  let id=lpa_snapshot(c,sc) in
  let b=(sys_write(1,",\"semantic_validation\":\"not_run\",\"requires_recompile\":true,\"previewEdit\":{\"documentChanges\":[{\"textDocument\":",109)==109 ? 0 : 1) in
  let doc=lpa_document(c,sc) in let d=(sys_write(1,",\"edits\":[",10)==10 ? 0 : 1) in
  let edits=iterate(lpa_edit_step,lsa_get(c,10),0,c,sc) in let e=(sys_write(1,"]}]}}}",6)==6 ? 0 : 1) in
  a+b+d+e+id+doc+edits;
/// Emit a stable adapter error code without including unverified text.
effect(write) fn lpa_error(reason:int)->int =
  reason==4 ? (sys_write(1,"\"A_LSP_INVALID_UTF8\"",20)==20 ? 0 : 1) :
  reason==5 ? (sys_write(1,"\"A_LSP_INVALID_RANGE\"",21)==21 ? 0 : 1) :
  reason==6 ? (sys_write(1,"\"A_LSP_SNAPSHOT_STALE\"",22)==22 ? 0 : 1) :
  reason==2 ? (sys_write(1,"\"A_LSP_INVALID_URI\"",19)==19 ? 0 : 1) :
  reason!=0 ? (sys_write(1,"\"A_LSP_INPUT_BOUNDS\"",20)==20 ? 0 : 1) : (sys_write(1,"null",4)==4 ? 0 : 1);
/// Emit status strings matching the nonmutating adapter command outcomes.
effect(write) fn lpa_status(status:int)->int =
  status==0 ? (sys_write(1,"\"ok\"",4)==4 ? 0 : 1) : status==17 ? (sys_write(1,"\"preview\"",9)==9 ? 0 : 1) : status==18 ? (sys_write(1,"\"invalid\"",9)==9 ? 0 : 1) :
  status==19 ? (sys_write(1,"\"stale\"",7)==7 ? 0 : 1) : status==20 ? (sys_write(1,"\"invalid_snapshot\"",18)==18 ? 0 : 1) : (sys_write(1,"\"error\"",7)==7 ? 0 : 1);
/// Emit bounded preview report; short writes are failure, never success.
effect(write,mmap) fn lpa_report(c:int,sc:int)->int =
  let rc=lsa_get(c,9) in
  let a=(sys_write(1,"{\"schema\":1,\"status\":",21)==21 ? 0 : 1) in let st=lpa_status(rc) in
  let b=(sys_write(1,",\"exit_code\":",13)==13 ? 0 : 1) in let code=lpa_num(sc,rc) in
  let d=(sys_write(1,",\"positionEncoding\":\"utf-16\",\"snapshot\":",40)==40 ? 0 : 1) in
  let id=lsa_get(c,12)==1 ? lpa_snapshot(c,sc) : (sys_write(1,"null",4)==4 ? 0 : 1) in
  let e=(sys_write(1,",\"diagnostics\":[",16)==16 ? 0 : 1) in let diags=iterate(lpa_diag_step,lsa_get(c,11),0,c,sc) in
  let f=(sys_write(1,"],\"codeActions\":[",17)==17 ? 0 : 1) in let action=rc==17 && lsa_get(c,10)>0 ? lpa_action(c,sc) : 0 in
  let g=(sys_write(1,"],\"error_code\":",15)==15 ? 0 : 1) in let why=lpa_error(lsa_get(c,13)) in let h=(sys_write(1,"}\n",2)==2 ? 0 : 1) in
  a+b+d+e+f+g+h+st+code+id+diags+action+why!=0 ? 201 : rc;

/// Validate exact command arguments and read current snapshot without changing it.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  let sc=sys_mmap_rw(131072),c=sys_mmap_rw(8192),src=sys_mmap_rw(65537),out=sys_mmap_rw(65536) in
  let map=sys_mmap_rw(524296),a=sys_mmap_rw(8192),s=sys_mmap_rw(4096),rs=sys_mmap_rw(4096) in
  sc<=0 || c<=0 || src<=0 || out<=0 || map<=0 || a<=0 || s<=0 || rs<=0 ? sys_exit(201) :
  let argc=cli_argc(),mode=cli_argc()>=2 ? lpa_mode(cli_argv_ptr(1)) : 0 in
  (mode==1 && argc!=5) || (mode==2 && argc!=8) || mode==0 ? sys_exit(lpa_report(lsa_fail(c,201,1),sc)) :
  let uri=cli_argv_ptr(2),ver=lpa_version(cli_argv_ptr(3)),u=lpa_arg_len(uri,1024) in
  let path=cli_argv_ptr(mode==1 ? 4 : 7) in
  let stdin=buf_byte(path,0)==45 && buf_byte(path,1)==0 in let fd=stdin ? 0 : sys_openat(0-100,path,655360,0) in
  fd<0 ? sys_exit(lpa_report(lsa_fail(c,201,1),sc)) :
  let z=buf_set_u64(rs,0,fd)+buf_set_u64(rs,8,src)+buf_set_u64(rs,16,0) in
  let n=iterate(lpa_read_step,256,0+(z&0),rs) in let closed=stdin ? 0 : sys_close(fd) in
  n>65536 || buf_u64(rs,16)!=1 || closed!=0 ? sys_exit(lpa_report(lsa_fail(c,201,1),sc)) :
  let k=buf_set_u64(c,0,src)+buf_set_u64(c,8,n)+buf_set_u64(c,16,uri)+buf_set_u64(c,24,u)+buf_set_u64(c,32,ver)+buf_set_u64(c,40,map)+buf_set_u64(c,48,a)+buf_set_u64(c,56,out)+buf_set_u64(c,64,s) in
  let q=lsa_identity(c+(k&0)) in
  lsa_get(q,12)!=1 ? sys_exit(lpa_report(q,sc)) :
  let tu=mode==2 ? cli_argv_ptr(4) : uri in let tv=mode==2 ? lpa_version(cli_argv_ptr(5)) : ver in
  let matched=mode==1 ? 1 : lpa_ticket(cli_argv_ptr(6),s+256)==1 ? lsa_ticket_matches(q,tu,lpa_arg_len(tu,1024),tv,s+256) : 0 in
  let ready=matched!=1 ? lsa_fail(q,19,6) : lsa_prepare(q) in sys_exit(lpa_report(ready,sc));
