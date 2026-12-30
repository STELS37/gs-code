// Module: src/stdlib/dns.gs
// Role: Pure-GS DNS wire construction and decompression module (composes with stdlib/wire.gs).
// Returns: Status codes (1 complete, 2 malformed, 3 capacity, 4 argument geometry) and header word slots.
// Effects: Pure in-memory reads/writes over packed little-endian u32 regions; zero I/O, zero libc.
// Safety: Borrowed packet is immutable; preserves case, folds ASCII only on compare, bounds name cursors.
// Invariants: DET=2/2 pure-GS zero-libc, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
// DNS wire construction and decompression. Compose with stdlib/wire.gs.
// All positions are bytes in packed little-endian u32 regions. DNS fields
// themselves remain network byte order. The borrowed packet is immutable.
// Header words: 0 status, 1 output start, 2 output bytes, 9 packet cursor;
// 12 name cursor, 13 name bound, 15 name output start, 17 name complete,
// 18 encoded name start, 19 RDATA end, 20 last expanded name bytes,
// 21 output RDLENGTH position, 29 RR type, 30 class, 32 packet length,
// 37 cache cursor, 38 first question name bytes, 40 query label position,
// 41 query label bytes. Names preserve case; comparison folds ASCII only.
// Status: 1 complete, 2 malformed, 3 capacity, 4 argument geometry,
// 5 matching truncated response (retry transport), 6 response mismatch.
// Decoder scratch: 48 header words + two words per packet byte. Cache
// entries bind a validated encoded label boundary to an already expanded
// suffix. Suffixes become reusable only after a complete name is checked.
/// Zero (s, i) -> ints.
fn dns_zero(s:ints,i:int)->ints = ints_set(s,i,0);
/// Fail (s, status) -> ints.
fn dns_fail(s:ints,status:int)->ints = ints_set(ints_set(s,0,status),2,0);
/// Start (s) -> int.
fn dns_start(s:ints)->int = ints_get(s,1,0);
/// Cursor (s) -> int.
fn dns_cursor(s:ints)->int = ints_get(s,9,0);
/// Initialize (s, n, table) -> ints.
fn dns_init(s:ints,n:int,table:bool)->ints =
  let words=48+(table ? 2*n : 0) in
  ints_set(ints_set(ints_set(ints_set(iterate(dns_zero,words,s),0,1),1,4*words),9,12),32,n);
/// Push (s, c) -> ints.
fn dns_push(s:ints,c:int)->ints =
  wire_status(s)!=1 ? s : let count=wire_count(s) in let start=dns_start(s) in
  count>=4*ints_len(s)-start ? dns_fail(s,3) : ints_set(wire_put(s,start+count,c),2,count+1);
/// U16 (input, p) -> int.
fn dns_u16(input:ints,p:int)->int = 256*wire_byte(input,p)+wire_byte(input,p+1);
/// Put16 (s, p, value) -> ints.
fn dns_put16(s:ints,p:int,value:int)->ints =
  wire_put(wire_put(s,p,u32_and(u32_shr(value,8),255)),p+1,u32_and(value,255));
/// Push16 (s, value) -> ints.
fn dns_push16(s:ints,value:int)->ints = dns_push(dns_push(s,u32_and(u32_shr(value,8),255)),u32_and(value,255));
/// Copy step (s, i, input, start) -> ints.
fn dns_copy_step(s:ints,i:int,input:ints,start:int)->ints = dns_push(s,wire_byte(input,start+i));
/// Copy (s, input, start, n) -> ints.
fn dns_copy(s:ints,input:ints,start:int,n:int)->ints = iterate(dns_copy_step,n,s,input,start);
/// Copy cached step (s, i, start) -> ints.
fn dns_copy_cached_step(s:ints,i:int,start:int)->ints = dns_push(s,wire_byte(s,start+i));
/// Lower (c) -> int.
fn dns_lower(c:int)->int = c>=65 && c<=90 ? c+32 : c;
/// Geometry (s, input, n, table) -> bool.
fn dns_geometry(s:ints,input:ints,n:int,table:bool)->bool =
  n>=0 && n<=65535 && n<=4*ints_len(input) && ints_len(s)>=48+(table ? 2*n : 0);

// Dotted presentation is a byte-label convenience API, not an IDNA
// converter or a zone-file escape parser. Root is "" or ".".
/// Query header (s, id) -> ints.
fn dns_query_header(s:ints,id:int)->ints =
  dns_push16(dns_push16(dns_push16(dns_push16(dns_push16(dns_push16(s,id),256),1),0),0),0);
/// Query label finish (s) -> ints.
fn dns_query_label_finish(s:ints)->ints =
  let length=ints_get(s,41,0) in
  length==0 || length>63 ? dns_fail(s,2) :
  wire_put(s,ints_get(s,40,0),length);
/// Query dot (s, i, n) -> ints.
fn dns_query_dot(s:ints,i:int,n:int)->ints =
  ints_get(s,41,0)==0 ? dns_fail(s,2) :
  let next=dns_start(s)+wire_count(s) in
  ints_set(ints_set(dns_push(dns_query_label_finish(s),0),40,next),41,0);
/// Query step (s, i, name, n) -> ints.
fn dns_query_step(s:ints,i:int,name:ints,n:int)->ints =
  wire_status(s)!=1 ? s : let c=wire_byte(name,i) in
  c==46 ? dns_query_dot(s,i,n) :
  let length=ints_get(s,41,0) in
  length>=63 ? dns_fail(s,2) : ints_set(dns_push(s,c),41,length+1);
/// Query name finish (s, name, n) -> ints.
fn dns_query_name_finish(s:ints,name:ints,n:int)->ints =
  wire_status(s)!=1 ? s :
  ints_get(s,41,0)==0 ? (n==0 || (n>0 && wire_byte(name,n-1)==46) ? s : dns_fail(s,2)) :
  dns_push(dns_query_label_finish(s),0);
/// Query name (s, name, n) -> ints.
fn dns_query_name(s:ints,name:ints,n:int)->ints =
  let length=n==1 && wire_byte(name,0)==46 ? 0 : n in
  let position=dns_start(s)+wire_count(s) in
  dns_query_name_finish(iterate(dns_query_step,length,ints_set(dns_push(s,0),40,position),name,length),name,length);
/// Query finish (s, qtype) -> ints.
fn dns_query_finish(s:ints,qtype:int)->ints =
  wire_status(s)!=1 ? s : wire_count(s)-12>255 ? dns_fail(s,2) : dns_push16(dns_push16(s,qtype),1);
/// Query (s, name, n, ...) -> ints.
fn dns_query(s:ints,name:ints,n:int,id:int,qtype:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<48 ? dns_fail(s,3) :
    !dns_geometry(s,name,n,false) || id<0 || id>65535 || qtype<1 || qtype>65535 ? dns_fail(dns_init(s,0,false),4) :
    n>254 ? dns_fail(dns_init(s,0,false),2) :
    dns_query_finish(dns_query_name(dns_query_header(dns_init(s,0,false),id),name,n),qtype);

/// Name mark (s, p) -> ints.
fn dns_name_mark(s:ints,p:int)->ints = ints_set(s,48+2*p,dns_start(s)+wire_count(s)+1);
/// Name root (s, p) -> ints.
fn dns_name_root(s:ints,p:int)->ints = ints_set(ints_set(dns_push(dns_name_mark(s,p),0),12,p+1),17,1);
/// Name literal (s, input, p, length) -> ints.
fn dns_name_literal(s:ints,input:ints,p:int,length:int)->ints =
  p+1+length>ints_get(s,13,0) || wire_count(s)-ints_get(s,15,0)+1+length>254 ? dns_fail(s,2) :
  ints_set(dns_copy(dns_name_mark(s,p),input,p,1+length),12,p+1+length);
/// Name pointer (s, input, p) -> ints.
fn dns_name_pointer(s:ints,input:ints,p:int)->ints =
  p+2>ints_get(s,13,0) ? dns_fail(s,2) :
  let target=256*u32_and(wire_byte(input,p),63)+wire_byte(input,p+1) in
  target>=p ? dns_fail(s,2) :
  let reference=ints_get(s,48+2*target,0) in let length=ints_get(s,49+2*target,0) in
  reference==0 || length==0 || length>255 || wire_count(s)-ints_get(s,15,0)+length>255 ? dns_fail(s,2) :
  ints_set(ints_set(iterate(dns_copy_cached_step,length,dns_name_mark(s,p),reference-1),12,p+2),17,1);
/// Name step (s, i, input) -> ints.
fn dns_name_step(s:ints,i:int,input:ints)->ints =
  wire_status(s)!=1 || ints_get(s,17,0)==1 ? s :
  let p=ints_get(s,12,0) in
  p>=ints_get(s,13,0) ? dns_fail(s,2) :
  let c=wire_byte(input,p) in
  c==0 ? dns_name_root(s,p) : c<64 ? dns_name_literal(s,input,p,c) :
  c>=192 ? dns_name_pointer(s,input,p) : dns_fail(s,2);
/// Name cache step (s, i, input, end) -> ints.
fn dns_name_cache_step(s:ints,i:int,input:ints,end:int)->ints =
  let p=ints_get(s,37,0) in
  p>=ints_get(s,12,0) ? s :
  let reference=ints_get(s,48+2*p,0) in let c=wire_byte(input,p) in
  ints_set(ints_set(s,49+2*p,end+1-reference),37,c==0 || c>=192 ? ints_get(s,12,0) : p+1+c);
/// Name finish (s, input) -> ints.
fn dns_name_finish(s:ints,input:ints)->ints =
  wire_status(s)!=1 ? s : ints_get(s,17,0)!=1 ? dns_fail(s,2) :
  let end=dns_start(s)+wire_count(s) in let length=wire_count(s)-ints_get(s,15,0) in
  let cursor=ints_get(s,12,0) in let start=ints_get(s,18,0) in
  ints_set(ints_set(iterate(dns_name_cache_step,128,ints_set(s,37,start),input,end),9,cursor),20,length);
/// Name (s, input, bound) -> ints.
fn dns_name(s:ints,input:ints,bound:int)->ints =
  wire_status(s)!=1 ? s :
  let p=dns_cursor(s) in let start=wire_count(s) in
  dns_name_finish(iterate(dns_name_step,128,
    ints_set(ints_set(ints_set(ints_set(ints_set(s,12,p),13,bound),15,start),17,0),18,p),input),input);
/// Question finish (s, input, i, n) -> ints.
fn dns_question_finish(s:ints,input:ints,i:int,n:int)->ints =
  wire_status(s)!=1 ? s : let p=dns_cursor(s) in let length=ints_get(s,20,0) in
  p+4>n ? dns_fail(s,2) :
  ints_set(dns_copy(i==0 ? ints_set(s,38,length) : s,input,p,4),9,p+4);
/// Question step (s, i, input, n) -> ints.
fn dns_question_step(s:ints,i:int,input:ints,n:int)->ints = dns_question_finish(dns_name(s,input,n),input,i,n);

// Fixed fields are copied only after checking the enclosing RDATA span.
/// Rdata copy (s, input, n) -> ints.
fn dns_rdata_copy(s:ints,input:ints,n:int)->ints =
  wire_status(s)!=1 ? s : let p=dns_cursor(s) in
  p+n>ints_get(s,19,0) ? dns_fail(s,2) : ints_set(dns_copy(s,input,p,n),9,p+n);
/// Rdata rest (s, input) -> ints.
fn dns_rdata_rest(s:ints,input:ints)->ints = dns_rdata_copy(s,input,ints_get(s,19,0)-dns_cursor(s));
/// Rdata name (s, input) -> ints.
fn dns_rdata_name(s:ints,input:ints)->ints = dns_name(s,input,ints_get(s,19,0));
/// Rdata string (s, input) -> ints.
fn dns_rdata_string(s:ints,input:ints)->ints =
  wire_status(s)!=1 ? s : let p=dns_cursor(s) in
  p>=ints_get(s,19,0) ? dns_fail(s,2) : dns_rdata_copy(s,input,wire_byte(input,p)+1);
/// Rdata string step (s, i, input) -> ints.
fn dns_rdata_string_step(s:ints,i:int,input:ints)->ints =
  dns_cursor(s)>=ints_get(s,19,0) ? s : dns_rdata_string(s,input);
/// Single name (kind) -> bool.
fn dns_single_name(kind:int)->bool = kind==2 || kind==3 || kind==4 || kind==5 || kind==7 || kind==8 || kind==9 || kind==12 || kind==39;
/// Preference name (kind) -> bool.
fn dns_preference_name(kind:int)->bool = kind==15 || kind==18 || kind==21 || kind==36;
/// Rdata (s, input) -> ints.
fn dns_rdata(s:ints,input:ints)->ints =
  wire_status(s)!=1 ? s :
  let kind=ints_get(s,29,0) in let class=ints_get(s,30,0) in
  let size=ints_get(s,19,0)-dns_cursor(s) in
  kind==1 && class==1 ? (size==4 ? dns_rdata_copy(s,input,4) : dns_fail(s,2)) :
  kind==28 && class==1 ? (size==16 ? dns_rdata_copy(s,input,16) : dns_fail(s,2)) :
  kind==1 && class==3 ? dns_rdata_copy(dns_rdata_name(s,input),input,2) :
  dns_single_name(kind) ? dns_rdata_name(s,input) :
  kind==6 ? dns_rdata_copy(dns_rdata_name(dns_rdata_name(s,input),input),input,20) :
  kind==14 || kind==17 ? dns_rdata_name(dns_rdata_name(s,input),input) :
  dns_preference_name(kind) ? dns_rdata_name(dns_rdata_copy(s,input,2),input) :
  kind==26 ? dns_rdata_name(dns_rdata_name(dns_rdata_copy(s,input,2),input),input) :
  kind==33 ? dns_rdata_name(dns_rdata_copy(s,input,6),input) :
  kind==13 ? dns_rdata_string(dns_rdata_string(s,input),input) :
  kind==16 ? (size==0 ? dns_fail(s,2) : iterate(dns_rdata_string_step,size,s,input)) :
  kind==35 ? dns_rdata_name(dns_rdata_string(dns_rdata_string(dns_rdata_string(dns_rdata_copy(s,input,4),input),input),input),input) :
  kind==24 || kind==46 ? dns_rdata_rest(dns_rdata_name(dns_rdata_copy(s,input,18),input),input) :
  kind==30 || kind==47 ? dns_rdata_rest(dns_rdata_name(s,input),input) :
  kind==64 || kind==65 ? dns_rdata_rest(dns_rdata_name(dns_rdata_copy(s,input,2),input),input) :
  dns_rdata_rest(s,input);
/// Record finish (s) -> ints.
fn dns_record_finish(s:ints)->ints =
  wire_status(s)!=1 ? s :
  let length=dns_start(s)+wire_count(s)-ints_get(s,21,0)-2 in
  dns_cursor(s)!=ints_get(s,19,0) || length<0 || length>65535 ? dns_fail(s,2) :
  dns_put16(s,ints_get(s,21,0),length);
/// Record header (s, input, n) -> ints.
fn dns_record_header(s:ints,input:ints,n:int)->ints =
  wire_status(s)!=1 ? s : let p=dns_cursor(s) in
  p+10>n ? dns_fail(s,2) :
  let end=p+10+dns_u16(input,p+8) in
  end>n ? dns_fail(s,2) :
  let slot=dns_start(s)+wire_count(s)+8 in
  let kind=dns_u16(input,p) in let class=dns_u16(input,p+2) in
  dns_record_finish(dns_rdata(
    ints_set(ints_set(ints_set(ints_set(ints_set(dns_copy(s,input,p,10),9,p+10),19,end),21,slot),29,kind),30,class),input));
/// Record step (s, i, input, n) -> ints.
fn dns_record_step(s:ints,i:int,input:ints,n:int)->ints = dns_record_header(dns_name(s,input,n),input,n);
/// Decode records (s, input, n, questionOnly) -> ints.
fn dns_decode_records(s:ints,input:ints,n:int,questionOnly:bool)->ints =
  wire_status(s)!=1 || questionOnly ? s :
  let records=dns_u16(input,6)+dns_u16(input,8)+dns_u16(input,10) in
  iterate(dns_record_step,records,s,input,n);
/// Decode end (s, n, questionOnly) -> ints.
fn dns_decode_end(s:ints,n:int,questionOnly:bool)->ints =
  wire_status(s)!=1 || questionOnly || dns_cursor(s)==n ? s : dns_fail(s,2);
/// Decode internal (s, input, n, questionOnly) -> ints.
fn dns_decode_internal(s:ints,input:ints,n:int,questionOnly:bool)->ints =
  ints_len(s)<48 ? dns_fail(s,3) :
  n<12 || n>65535 || n>4*ints_len(input) ? dns_fail(dns_init(s,0,false),4) :
  ints_len(s)<48+2*n ? dns_fail(dns_init(s,0,false),3) :
  let questions=dns_u16(input,4) in let records=dns_u16(input,6)+dns_u16(input,8)+dns_u16(input,10) in
  5*questions+(questionOnly ? 0 : 11*records)>n-12 ? dns_fail(dns_init(s,0,false),2) :
  dns_decode_end(dns_decode_records(iterate(dns_question_step,questions,dns_copy(dns_init(s,n,true),input,0,12),input,n),input,n,questionOnly),n,questionOnly);
/// Decode (s, input, n) -> ints.
fn dns_decode(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = dns_decode_internal(s,input,n,false);

// Validate an ordinary one-question uncompressed query without allocating.
// A terminal cursor is encoded as 65536 + the offset following its name.
/// Query end step (cursor, i, query, n) -> int.
fn dns_query_end_step(cursor:int,i:int,query:ints,n:int)->int =
  let p=u32(cursor) in
  p>=65536 ? p : p>=n || p-12>=255 ? 4294967295 :
  let c=wire_byte(query,p) in
  c==0 ? 65536+p+1 : c>=64 || p+c+1>=n || p+c+1-12>=255 ? 4294967295 : p+c+1;
/// Query end (query, n) -> int.
fn dns_query_end(query:ints,n:int)->int =
  n<17 || n>65535 || n>4*ints_len(query) || dns_u16(query,4)!=1 || u32_and(dns_u16(query,2),32768)!=0 ? 0 :
  let cursor=iterate(dns_query_end_step,128,12,query,n) in
  cursor<65536 || cursor-65536+4>n ? 0 : cursor-65536;
/// Question equal (equal, i, s, ...) -> bool.
fn dns_question_equal(equal:bool,i:int,s:ints,query:ints,start:int)->bool =
  equal && dns_lower(wire_byte(s,start+i))==dns_lower(wire_byte(query,12+i));
/// Response finish (s, input, query, queryEnd) -> ints.
fn dns_response_finish(s:ints,input:ints,query:ints,queryEnd:int)->ints =
  wire_status(s)!=1 ? s :
  let length=ints_get(s,38,0) in let start=dns_start(s)+12 in
  length!=queryEnd-12 ? dns_fail(s,6) :
  !iterate(dns_question_equal,length,true,s,query,start) ||
    dns_u16(s,start+length)!=dns_u16(query,queryEnd) ||
    dns_u16(s,start+length+2)!=dns_u16(query,queryEnd+2) ? dns_fail(s,6) :
  u32_and(dns_u16(input,2),512)!=0 ? dns_fail(s,5) : s;
/// Response (s, input, query, ...) -> ints.
fn dns_response(s:ints,input:ints,query:ints,n:int,queryN:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<48 ? dns_fail(s,3) :
    n<12 || n>65535 || n>4*ints_len(input) ? dns_fail(dns_init(s,0,false),4) :
    let end=dns_query_end(query,queryN) in
    end==0 ? dns_fail(dns_init(s,0,false),4) :
    dns_u16(input,0)!=dns_u16(query,0) || dns_u16(input,4)!=1 ||
      u32_and(dns_u16(input,2),32768)==0 || u32_and(dns_u16(input,2),30720)!=u32_and(dns_u16(query,2),30720) ? dns_fail(dns_init(s,0,false),6) :
    dns_response_finish(dns_decode_internal(s,input,n,u32_and(dns_u16(input,2),512)!=0),input,query,end);

// A compact process boundary preserves the DNS outcome without exporting
// scratch space. Header: status u32 LE, payload length u32 LE, then only a
// fully accepted expanded packet. Error outcomes publish an eight-byte
// header and no partially decoded name or record bytes.
/// Outcome (s) -> ints.
fn dns_outcome(s:ints)->ints =
  ints_len(s)<48 ? dns_fail(s,3) :
  let start=dns_start(s) in let status=wire_status(s) in
  let length=status==1 ? wire_count(s) : 0 in
  start<192 || start>4*ints_len(s) || length>4*ints_len(s)-start ? dns_fail(s,4) :
  let word=u32_shr(start,2) in
  ints_set(ints_set(ints_set(ints_set(ints_set(s,word-2,status),word-1,length),0,1),1,start-8),2,length+8);
/// Response envelope (s, input, query, ...) -> ints.
fn dns_response_envelope(s:ints,input:ints,query:ints,n:int,queryN:int)->ints
  ensures ints_len(result)==ints_len(s)
  = dns_outcome(dns_response(s,input,query,n,queryN));

// DNS-over-TCP framing: a two-byte length followed by one DNS message.
// Parser metadata: 4 payload bytes received, 5 expected payload bytes,
// 6 prefix bytes received, 7 first prefix byte, 8 consumed current chunk,
// 9 consumed entire frame, 47 state identity. Status 0 means incomplete.
// A complete frame stops consumption before the next pipelined frame.
/// Tcp initialize (s) -> ints.
fn dns_tcp_init(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<48 ? dns_fail(s,3) :
    ints_set(ints_set(ints_set(dns_init(s,0,false),0,0),9,0),47,1145983828);
/// Tcp prefix (s, c) -> ints.
fn dns_tcp_prefix(s:ints,c:int)->ints =
  ints_get(s,6,0)==0 ? ints_set(ints_set(s,7,c),6,1) :
  let length=256*ints_get(s,7,0)+c in
  length<12 ? dns_fail(s,2) :
  length>4*ints_len(s)-192 ? dns_fail(s,3) :
  ints_set(ints_set(s,5,length),6,2);
/// Tcp payload (s, c) -> ints.
fn dns_tcp_payload(s:ints,c:int)->ints =
  let received=ints_get(s,4,0) in let length=ints_get(s,5,0) in
  let next=received+1 in
  next>length || next>4*ints_len(s)-192 ? dns_fail(s,3) :
  let t=ints_set(wire_put(s,192+received,c),4,next) in
  next==length ? ints_set(ints_set(t,0,1),2,length) : t;
/// Tcp step (s, i, input) -> ints.
fn dns_tcp_step(s:ints,i:int,input:ints)->ints =
  wire_status(s)!=0 ? s :
  let consumed=ints_get(s,8,0)+1 in let total=ints_get(s,9,0)+1 in
  let c=wire_byte(input,i) in
  ints_set(ints_set(ints_get(s,6,0)<2 ? dns_tcp_prefix(s,c) : dns_tcp_payload(s,c),8,consumed),9,total);
/// Tcp feed (s, input, n) -> ints.
fn dns_tcp_feed(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<48 ? dns_fail(s,3) :
    n<0 || n>4294967295 || n>4*ints_len(input) || ints_get(s,47,0)!=1145983828 ? dns_fail(s,4) :
    iterate(dns_tcp_step,n,ints_set(s,8,0),input);
/// Tcp decode (s, input, n) -> ints.
fn dns_tcp_decode(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = dns_tcp_feed(dns_tcp_init(s),input,n);
/// Tcp encode (s, input, n) -> ints.
fn dns_tcp_encode(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<48 ? dns_fail(s,3) :
    n<12 || n>65535 || n>4*ints_len(input) ? dns_fail(dns_init(s,0,false),4) :
    dns_copy(dns_push16(dns_init(s,0,false),n),input,0,n);
