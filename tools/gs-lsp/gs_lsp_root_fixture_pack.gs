// Native local fixture adapter: TSV independent expected values and hex body/
// ID/method bytes -> exact two-region ABI input (first owner zeroed, immutable
// corpus second). No live server/editor, network, or executable edits.

/// Read one bounded local fixture file chunk.
effect(read,mmap) fn lrpck_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=131073 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=131073-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Read an exact bounded local fixture stream and reject partial/oversize input.
effect(openat,read,close,mmap) fn lrpck_read(path:int,b:int,s:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in fd<0 ? -1 :
  let z=buf_set_u64(s,0,fd)+buf_set_u64(s,8,b)+buf_set_u64(s,16,0) in
  let n=iterate(lrpck_read_step,512,0+(z&0),s) in let closed=sys_close(fd) in
  n>131072 || buf_u64(s,16)!=1 || closed!=0 ? -1 : n;
/// Locate one exact local fixture delimiter.
fn lrpck_find_step(p:int,i:int,b:int,hi:int,d:int)->int = p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter or exclusive field end without unbounded scanning.
fn lrpck_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lrpck_find_step,hi-lo,lo,b,hi,d);
/// Record exact spans for the fixed twenty-five fixture columns.
fn lrpck_fields_step(pos:int,i:int,b:int,hi:int,t:int)->int =
  pos<0 ? -1 : let end=lrpck_find(b,pos,hi,9) in
  (i<24 && end>=hi) || (i==24 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Accumulate one bounded decimal magnitude for a signed i32 fixture field.
fn lrpck_digit_step(v:int,i:int,b:int)->int =
  let x=buf_byte(b,i)&255 in v<0 || x<48 || x>57 || v>(2147483648-(x-48))/10 ? -1 : v*10+x-48;
/// Decode complete exact signed i32 fixture field or out-of-domain sentinel.
fn lrpck_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>10 ? 0-2147483649 :
  let v=iterate(lrpck_digit_step,hi-p,0,b+p) in
  v<0 || v>(neg ? 2147483648 : 2147483647) ? 0-2147483649 : neg ? 0-v : v;
/// Map one exact hexadecimal fixture nibble.
fn lrpck_hex(x:int)->int = x>=48 && x<=57 ? x-48 : x>=97 && x<=102 ? x-87 : x>=65 && x<=70 ? x-55 : -1;
/// Write one explicit little-endian i32 word into caller corpus staging.
fn lrpck_word(d:int,i:int,v:int)->int =
  let u=v<0 ? v+4294967296 : v in
  buf_set_byte(d,i*4,u%256)+buf_set_byte(d,i*4+1,(u/256)%256)+
    buf_set_byte(d,i*4+2,(u/65536)%256)+buf_set_byte(d,i*4+3,(u/16777216)%256);
/// Decode one fixture byte into its word-per-byte representation.
fn lrpck_hex_step(ok:int,i:int,b:int,d:int,pos:int)->int =
  ok==0 ? 0 : let a=lrpck_hex(buf_byte(b,i*2)&255),z=lrpck_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(lrpck_word(d,pos+i,a*16+z)&0);
/// Compute exact fixture raw byte length; explicit dash means zero bytes.
fn lrpck_hex_len(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8) in
  hi-lo==1 && buf_byte(b,lo)==45 ? 0 : hi<=lo || (hi-lo)%2!=0 ? -1 : (hi-lo)/2;
/// Decode exact bounded fixture hex into corpus words.
fn lrpck_hex_field(b:int,t:int,i:int,d:int,pos:int,n:int)->int =
  n<0 ? 0 : n==0 ? 1 : iterate(lrpck_hex_step,n,1,b+buf_u64(t,i*16),d,pos);
/// Pack one numeric fixture header field, skipping human-readable label.
fn lrpck_header_step(ok:int,i:int,b:int,t:int,d:int,pos:int)->int =
  ok==0 ? 0 : let v=lrpck_num(b,t,i==0 ? 0 : i+1) in
  v<0-2147483648 ? 0 : 1+(lrpck_word(d,pos+i,v)&0);
/// Pack one exact ordered fixture row and all independently expected bytes.
fn lrpck_row(b:int,lo:int,hi:int,t:int,d:int,pos:int,id:int)->int =
  let end=iterate(lrpck_fields_step,25,lo,b,hi,t) in
  end!=hi+1 || lrpck_num(b,t,0)!=id ? -1 :
  let k=lrpck_num(b,t,7),v=lrpck_num(b,t,8),ml=lrpck_num(b,t,9) in
  let il=lrpck_hex_len(b,t,22),m=lrpck_hex_len(b,t,23),n=lrpck_hex_len(b,t,24) in
  il<0 || il>1024 || m<0 || m>128 || n<0 || n>65536 ||
  il!=(k==2 ? v : 0) || m!=ml || pos+22+il+m+n>131072 ? -1 :
  iterate(lrpck_header_step,21,1,b,t,d,pos)!=1 ? -1 :
  let z=lrpck_word(d,pos+21,n) in
  lrpck_hex_field(b,t,22,d,pos+22+(z&0),il)!=1 ||
  lrpck_hex_field(b,t,23,d,pos+22+il,m)!=1 ||
  lrpck_hex_field(b,t,24,d,pos+22+il+m,n)!=1 ? -1 : pos+22+il+m+n;
/// Traverse complete fixture rows in exact sequential ID order.
fn lrpck_rows_step(off:int,i:int,b:int,n:int,t:int,d:int)->int =
  off>=n || buf_u64(t,2304)!=0 ? off :
  let hi=lrpck_find(b,off,n,10) in hi==off || buf_byte(b,off)==35 ? hi+1 :
  let id=buf_u64(t,2296),pos=buf_u64(t,2288) in id>=93 ? off+(buf_set_u64(t,2304,id+1)&0) :
  let next=lrpck_row(b,off,hi,t,d,pos,id) in next<0 ? off+(buf_set_u64(t,2304,id+1)&0) :
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2288,next) in hi+1+(z&0);
/// Write one bounded prefix of the complete local fixture ABI stream.
effect(write) fn lrpck_write_step(pos:int,i:int,out:int,n:int)->int =
  pos<0 || pos>=n ? pos : let rem=n-pos,want=rem<65536 ? rem : 65536 in
  let got=sys_write(1,out+pos,want) in got<=0 || got>want ? -1 : pos+got;
/// Pack exact pure-region gate input; no Python or shell packing dependency.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let inbuf=sys_mmap_rw(131073),tmp=sys_mmap_rw(4096),rs=sys_mmap_rw(4096),out=sys_mmap_rw(3734312) in
  inbuf<=0 || tmp<=0 || rs<=0 || out<=0 ? sys_exit(201) :
  let n=lrpck_read(cli_argv_ptr(1),inbuf,rs) in n<0 ? sys_exit(201) :
  let corpus=out+16+802500*4 in let z=buf_set_u64(tmp,2288,1) in
  let end=iterate(lrpck_rows_step,128,0+(z&0),inbuf,n,tmp,corpus) in
  buf_u64(tmp,2304)!=0 ? sys_exit(20+(buf_u64(tmp,2304)%100)) :
  end<n || buf_u64(tmp,2296)!=93 ? sys_exit(11) :
  let words=buf_u64(tmp,2288),a=buf_set_u64(out,0,802500)+buf_set_u64(out,8,words)+lrpck_word(corpus,0,93) in
  let size=16+802500*4+words*4 in
  let done=iterate(lrpck_write_step,8192,0+(a&0),out,size) in sys_exit(done==size ? 0 : 201);
