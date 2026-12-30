// Module: src/stdlib/net-address.gs
// Role: Pure-GS numeric network address parser/formatter (composes with stdlib/wire.gs).
// Returns: Updated ints buffer with status (1 complete, 2 invalid address, 3 capacity, 4 geometry).
// Effects: Pure in-memory operations using scratch words 4..31 and output starting at byte 128; zero libc.
// Safety: Zeroes header/scratch words on init and sets count=0 on failure (fail-closed status).
// Invariants: DET=2/2 pure-GS zero-libc, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
// Numeric network addresses, composed with stdlib/wire.gs.
// Header words: status, output byte start, output byte count, family.
// Status: 1 complete, 2 invalid address, 3 capacity, 4 argument geometry.
// Scratch occupies words 4..31; output starts at byte 128.
/// Address zero (s, i) -> ints.
fn net_address_zero(s:ints,i:int)->ints = ints_set(s,i,0);
/// Address initialize (s) -> ints.
fn net_address_init(s:ints)->ints = ints_set(ints_set(iterate(net_address_zero,32,s),0,1),1,128);
/// Address fail (s, status) -> ints.
fn net_address_fail(s:ints,status:int)->ints = ints_set(ints_set(s,0,status),2,0);
/// Address push (s, c) -> ints.
fn net_address_push(s:ints,c:int)->ints =
  wire_status(s)!=1 ? s : let n=wire_count(s) in
  n>=4*ints_len(s)-128 ? net_address_fail(s,3) : ints_set(wire_put(s,128+n,c),2,n+1);
/// Address check whether it has colon (found, i, input) -> bool.
fn net_address_has_colon(found:bool,i:int,input:ints)->bool = found || wire_byte(input,i)==58;

// IPv4 parsing is shared with the mixed IPv6 suffix. The four octets
// occupy words 24..27, independently of the IPv6 hextets at 16..23.
/// IPv4 digit (s, c) -> ints.
fn net_ipv4_digit(s:ints,c:int)->ints =
  let value=ints_get(s,13,0) in let digits=ints_get(s,14,0) in
  c<48 || c>57 || digits>=3 || (digits>0 && value==0) || value*10+c-48>255 ? net_address_fail(s,2) :
  ints_set(ints_set(s,13,value*10+c-48),14,digits+1);
/// IPv4 commit (s) -> ints.
fn net_ipv4_commit(s:ints)->ints =
  let count=ints_get(s,12,0) in
  ints_get(s,14,0)==0 || count>=4 ? net_address_fail(s,2) :
  ints_set(ints_set(ints_set(ints_set(s,24+count,ints_get(s,13,0)),12,count+1),13,0),14,0);
/// IPv4 step (s, i, input, ...) -> ints.
fn net_ipv4_step(s:ints,i:int,input:ints,start:int,n:int)->ints =
  wire_status(s)!=1 ? s :
  let c=i==n ? 46 : wire_byte(input,start+i) in
  c==46 ? net_ipv4_commit(s) : net_ipv4_digit(s,c);
/// IPv4 finish (s) -> ints.
fn net_ipv4_finish(s:ints)->ints =
  wire_status(s)!=1 || ints_get(s,12,0)==4 ? s : net_address_fail(s,2);
/// IPv4 range (s, input, start, n) -> ints.
fn net_ipv4_range(s:ints,input:ints,start:int,n:int)->ints =
  n<7 || n>15 ? net_address_fail(s,2) :
  net_ipv4_finish(iterate(net_ipv4_step,n+1,ints_set(ints_set(ints_set(s,12,0),13,0),14,0),input,start,n));
/// IPv6 commit (s) -> ints.
fn net_ipv6_commit(s:ints)->ints =
  let count=ints_get(s,4,0) in
  count>=8 || ints_get(s,6,0)==0 ? net_address_fail(s,2) :
  ints_set(ints_set(ints_set(ints_set(s,16+count,ints_get(s,5,0)),4,count+1),5,0),6,0);
/// IPv6 colon (s, i) -> ints.
fn net_ipv6_colon(s:ints,i:int)->ints =
  ints_get(s,6,0)>0 ? ints_set(net_ipv6_commit(s),9,i+1) :
  i==0 ? ints_set(s,9,1) :
  ints_get(s,7,0)!=0 ? net_address_fail(s,2) :
  ints_set(ints_set(s,7,ints_get(s,4,0)+1),9,i+1);
/// IPv6 mixed finish (s) -> ints.
fn net_ipv6_mixed_finish(s:ints)->ints =
  wire_status(s)!=1 ? s :
  let count=ints_get(s,4,0) in
  let a=256*ints_get(s,24,0)+ints_get(s,25,0) in
  let b=256*ints_get(s,26,0)+ints_get(s,27,0) in
  ints_set(ints_set(ints_set(ints_set(s,16+count,a),17+count,b),4,count+2),10,1);
/// IPv6 mixed (s, input, n) -> ints.
fn net_ipv6_mixed(s:ints,input:ints,n:int)->ints =
  let count=ints_get(s,4,0) in let start=ints_get(s,9,0) in
  count>6 || start==0 ? net_address_fail(s,2) :
  net_ipv6_mixed_finish(net_ipv4_range(s,input,start,n-start));
/// IPv6 step (s, i, input, n) -> ints.
fn net_ipv6_step(s:ints,i:int,input:ints,n:int)->ints =
  wire_status(s)!=1 || ints_get(s,10,0)==1 ? s :
  let c=wire_byte(input,i) in
  c==58 ? net_ipv6_colon(s,i) : c==46 ? net_ipv6_mixed(s,input,n) :
  let h=wire_hex_value(c) in let digits=ints_get(s,6,0) in
  h<0 || digits>=4 ? net_address_fail(s,2) :
  ints_set(ints_set(s,5,16*ints_get(s,5,0)+h),6,digits+1);
/// IPv6 expand step (s, i, gap, missing) -> ints.
fn net_ipv6_expand_step(s:ints,i:int,gap:int,missing:int)->ints =
  let j=7-i in
  j<gap ? s : ints_set(s,16+j,j<gap+missing ? 0 : ints_get(s,16+j-missing,0));
/// IPv6 expand (s) -> ints.
fn net_ipv6_expand(s:ints)->ints =
  let count=ints_get(s,4,0) in let gap=ints_get(s,7,0) in
  wire_status(s)!=1 ? s :
  gap==0 ? (count==8 ? s : net_address_fail(s,2)) :
  count>=8 ? net_address_fail(s,2) : iterate(net_ipv6_expand_step,8,s,gap-1,8-count);
/// IPv6 finish (s, input, n) -> ints.
fn net_ipv6_finish(s:ints,input:ints,n:int)->ints =
  wire_status(s)!=1 ? s :
  net_ipv6_expand(ints_get(s,10,0)==1 ? s :
    ints_get(s,6,0)>0 ? net_ipv6_commit(s) :
    n>=2 && wire_byte(input,n-1)==58 && wire_byte(input,n-2)==58 ? s : net_address_fail(s,2));
/// Address parse (s, input, n) -> ints.
fn net_address_parse(s:ints,input:ints,n:int)->ints =
  n<1 || n>45 ? net_address_fail(s,2) :
  !iterate(net_address_has_colon,n,false,input) ? ints_set(net_ipv4_range(s,input,0,n),3,4) :
  n<2 || (wire_byte(input,0)==58 && wire_byte(input,1)!=58) ? net_address_fail(s,2) :
  ints_set(net_ipv6_finish(iterate(net_ipv6_step,n,s,input,n),input,n),3,6);
/// Address binary step (s, i) -> ints.
fn net_address_binary_step(s:ints,i:int)->ints =
  ints_get(s,3,0)==4 ? net_address_push(s,ints_get(s,24+i,0)) :
  let value=ints_get(s,16+i,0) in net_address_push(net_address_push(s,u32_shr(value,8)),u32_and(value,255));
/// Address binary (s) -> ints.
fn net_address_binary(s:ints)->ints =
  wire_status(s)!=1 ? s : iterate(net_address_binary_step,ints_get(s,3,0)==4 ? 4 : 8,s);
/// Address load step (s, i, input, family) -> ints.
fn net_address_load_step(s:ints,i:int,input:ints,family:int)->ints =
  family==4 ? ints_set(s,24+i,wire_byte(input,i)) :
  ints_set(s,16+i,256*wire_byte(input,2*i)+wire_byte(input,2*i+1));
/// Address load (s, input, n, family) -> ints.
fn net_address_load(s:ints,input:ints,n:int,family:int)->ints =
  !((family==4 && n==4) || (family==6 && n==16)) ? net_address_fail(s,4) :
  iterate(net_address_load_step,family==4 ? 4 : 8,ints_set(s,3,family),input,family);
/// Address decimal (s, v) -> ints.
fn net_address_decimal(s:ints,v:int)->ints =
  let hundreds=v>=200 ? 2 : v>=100 ? 1 : 0 in
  let remainder=v-100*hundreds in
  // floor(remainder/10) is exact here for the byte-derived range 0..99.
  let tens=u32_shr(remainder*205,11) in
  let t=v>=100 ? net_address_push(s,48+hundreds) : s in
  let u=v>=10 ? net_address_push(t,48+tens) : t in
  net_address_push(u,48+remainder-10*tens);
/// Address IPv4 format step (s, i) -> ints.
fn net_address_ipv4_format_step(s:ints,i:int)->ints =
  net_address_decimal(i==0 ? s : net_address_push(s,46),ints_get(s,24+i,0));
/// Address hex (s, v) -> ints.
fn net_address_hex(s:ints,v:int)->ints =
  let a=v>=4096 ? net_address_push(s,wire_hex_char(u32_shr(v,12),1)) : s in
  let b=v>=256 ? net_address_push(a,wire_hex_char(u32_and(u32_shr(v,8),15),1)) : a in
  let c=v>=16 ? net_address_push(b,wire_hex_char(u32_and(u32_shr(v,4),15),1)) : b in
  net_address_push(c,wire_hex_char(u32_and(v,15),1));
/// Address zero run (s, i) -> ints.
fn net_address_zero_run(s:ints,i:int)->ints =
  ints_get(s,16+i,0)!=0 ? ints_set(s,5,0) :
  let run=ints_get(s,5,0)+1 in
  let t=ints_set(s,5,run) in
  run>ints_get(s,7,0) ? ints_set(ints_set(t,6,i+1-run),7,run) : t;
/// Address IPv6 format step (s, i) -> ints.
fn net_address_ipv6_format_step(s:ints,i:int)->ints =
  let length=ints_get(s,7,0) in let start=ints_get(s,6,0) in
  length>=2 && i>=start && i<start+length ?
    (i==start ? net_address_push(net_address_push(s,58),58) : s) :
  net_address_hex(i==0 || (length>=2 && i==start+length) ? s : net_address_push(s,58),ints_get(s,16+i,0));
/// Address mapped (s) -> bool.
fn net_address_mapped(s:ints)->bool =
  ints_get(s,16,0)==0 && ints_get(s,17,0)==0 && ints_get(s,18,0)==0 &&
  ints_get(s,19,0)==0 && ints_get(s,20,0)==0 && ints_get(s,21,0)==65535;
/// Address mapped format (s) -> ints.
fn net_address_mapped_format(s:ints)->ints =
  let a=ints_get(s,22,0) in let b=ints_get(s,23,0) in
  let t=ints_set(ints_set(ints_set(ints_set(s,24,u32_shr(a,8)),25,u32_and(a,255)),26,u32_shr(b,8)),27,u32_and(b,255)) in
  let p=net_address_push(net_address_push(net_address_push(net_address_push(net_address_push(net_address_push(net_address_push(t,58),58),102),102),102),102),58) in
  iterate(net_address_ipv4_format_step,4,p);
/// Address format (s) -> ints.
fn net_address_format(s:ints)->ints =
  wire_status(s)!=1 ? s :
  ints_get(s,3,0)==4 ? iterate(net_address_ipv4_format_step,4,s) :
  net_address_mapped(s) ? net_address_mapped_format(s) :
  let t=iterate(net_address_zero_run,8,ints_set(ints_set(ints_set(s,5,0),6,0),7,0)) in
  iterate(net_address_ipv6_format_step,8,t);
// operation: 0 text -> network-order bytes, 1 bytes -> canonical text,
// 2 text -> canonical text. family is used only for operation 1.
/// Address (s, input, n, ...) -> ints.
fn net_address(s:ints,input:ints,n:int,operation:int,family:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? net_address_fail(s,3) :
    let t=net_address_init(s) in
    n<0 || n>4*ints_len(input) || operation<0 || operation>2 ? net_address_fail(t,4) :
    operation==1 ? net_address_format(net_address_load(t,input,n,family)) :
    let parsed=net_address_parse(t,input,n) in
    operation==0 ? net_address_binary(parsed) : net_address_format(parsed);
