// RFC 8259 JSON over borrowed packed UTF-8 bytes. No host JSON/string runtime.
// The parser uses one caller-owned arena; containers are their own stack frames.
// Header (16 words): status, error byte, node count, open parent, root,
// root consumed, lexical mode, active node, lexical state, UTF-8 pending,
// UTF-8 scalar, UTF-8 minimum, tape start, used words, input bytes, reserved.
// Status 1: complete; 2: malformed input/extent; 3: insufficient arena.
// Failed parses expose no nodes. Input spans and duplicate object keys survive.
// Nodes (10 words): kind, start, end, parent, first child, next sibling,
// last child, child count, grammar state, exclusive subtree node end.
// Kinds: object=1, array=2, string=3, number=4, true=5, false=6, null=7, key=8.
/// Computes json header.
fn json_header()->int ensures result==16 = 16;
/// Computes json node word count.
fn json_node_words()->int ensures result==10 = 10;
/// Returns whether json ws.
fn json_ws(c:int)->bool = c==32 || c==9 || c==10 || c==13;
/// Returns whether json digit.
fn json_digit(c:int)->bool = c>=48 && c<=57;
/// Computes json hex digit.
fn json_hex(c:int)->int = c>=48 && c<=57 ? c-48 : c>=65 && c<=70 ? c-55 : c>=97 && c<=102 ? c-87 : -1;
/// Updates state for json mark error status.
fn json_fail(s:ints,status:int,pos:int)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,0,status),1,pos),2,0),3,-1),4,-1),6,0),13,16);
/// Updates state for json initialize.
fn json_init(s:ints,n:int)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    0,1),1,n),2,0),3,-1),4,-1),5,0),6,0),7,-1),8,0),9,0),10,0),11,0),12,16),13,16),14,n),15,0);
/// Updates state for json lex.
fn json_lex(s:ints,mode:int,node:int,state:int)->ints =
  arena_get_d3(s,0)!=1 ? s : ints_set(ints_set(ints_set(s,6,mode),7,node),8,state);
/// Updates state for json attach.
fn json_attach(s:ints,node:int,parent:int)->ints =
  parent<0 ? ints_set(s,4,node) :
    let last=arena_get_or_neg1(s,16+10*(parent)+(6)) in
    let children=arena_get_or_neg1(s,16+10*(parent)+(7))+1 in
    let linked=last<0 ? ints_set(s,16+10*(parent)+(4),node) : ints_set(s,16+10*(last)+(5),node) in
    ints_set(ints_set(linked,16+10*(parent)+(6),node),16+10*(parent)+(7),children);
/// Computes updated state for json allocate.
fn json_alloc(s:ints,kind:int,pos:int)->ints =
  let node=arena_get(s,2) in
  let parent=arena_get_or_neg1(s,3) in
  16+10*(node+1)>ints_len(s) ? json_fail(s,3,pos) :
    let added=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,16+10*(node)+(0),kind),16+10*(node)+(1),pos),16+10*(node)+(2),-1),16+10*(node)+(3),parent),16+10*(node)+(4),-1),16+10*(node)+(5),-1),16+10*(node)+(6),-1),16+10*(node)+(7),0),16+10*(node)+(8),0),16+10*(node)+(9),-1) in
    json_attach(ints_set(ints_set(added,2,node+1),13,16+10*(node+1)),node,parent);
/// Computes updated state for json consumed.
fn json_consumed(s:ints)->ints =
  arena_get_d3(s,0)!=1 ? s :
  let parent=arena_get_or_neg1(s,3) in
  parent<0 ? ints_set(s,5,1) : ints_set(s,16+10*(parent)+(8),3);
/// Computes updated state for json start.
fn json_start(s:ints,kind:int,pos:int,mode:int,state:int)->ints =
  let node=arena_get(s,2) in
  json_lex(json_consumed(json_alloc(s,kind,pos)),mode,node,state);
/// Updates state for json open enter.
fn json_open_enter(s:ints)->ints =
  arena_get_d3(s,0)!=1 ? s : ints_set(s,3,arena_get_or_neg1(s,7));
/// Updates state for json open.
fn json_open(s:ints,kind:int,pos:int)->ints = json_open_enter(json_start(s,kind,pos,0,0));
/// Updates state for json key enter.
fn json_key_enter(s:ints,node:int)->ints =
  arena_get_d3(s,0)!=1 ? s : json_lex(ints_set(s,16+10*(arena_get_or_neg1(s,3))+(8),1),1,node,0);
/// Computes updated state for json key.
fn json_key(s:ints,pos:int)->ints =
  let node=arena_get(s,2) in json_key_enter(json_alloc(s,8,pos),node);
/// Computes updated state for json done.
fn json_done(s:ints,end:int)->ints =
  arena_get_d3(s,0)!=1 ? s :
  let node=arena_get_or_neg1(s,7) in
  let count=arena_get(s,2) in
  ints_set(ints_set(ints_set(s,16+10*(node)+(2),end),16+10*(node)+(9),count),6,0);
/// Computes updated state for json close.
fn json_close(s:ints,pos:int)->ints =
  let node=arena_get_or_neg1(s,3) in
  let count=arena_get(s,2) in
  let parent=arena_get_or_neg1(s,16+10*(node)+(3)) in
  ints_set(ints_set(ints_set(s,16+10*(node)+(2),pos+1),16+10*(node)+(9),count),3,parent);
/// Computes updated state for json value.
fn json_value(s:ints,c:int,pos:int)->ints =
  c==123 ? json_open(s,1,pos) : c==91 ? json_open(s,2,pos) :
  c==34 ? json_start(s,3,pos,1,0) :
  c==45 ? json_start(s,4,pos,4,0) :
  c==48 ? json_start(s,4,pos,4,1) :
  c>=49 && c<=57 ? json_start(s,4,pos,4,2) :
  c==116 ? json_start(s,5,pos,5,1) : c==102 ? json_start(s,6,pos,5,1) :
  c==110 ? json_start(s,7,pos,5,1) : json_fail(s,2,pos);
/// Updates state for json object.
fn json_object(s:ints,c:int,pos:int,state:int)->ints =
  state==0 || state==4 ? (c==34 ? json_key(s,pos) : state==0 && c==125 ? json_close(s,pos) : json_fail(s,2,pos)) :
  state==1 ? (c==58 ? ints_set(s,16+10*(arena_get_or_neg1(s,3))+(8),2) : json_fail(s,2,pos)) :
  state==2 ? json_value(s,c,pos) :
  c==44 ? ints_set(s,16+10*(arena_get_or_neg1(s,3))+(8),4) : c==125 ? json_close(s,pos) : json_fail(s,2,pos);
/// Computes updated state for json array.
fn json_array(s:ints,c:int,pos:int,state:int)->ints =
  state==0 ? (c==93 ? json_close(s,pos) : json_value(s,c,pos)) :
  state==2 ? json_value(s,c,pos) :
  c==44 ? ints_set(s,16+10*(arena_get_or_neg1(s,3))+(8),2) : c==93 ? json_close(s,pos) : json_fail(s,2,pos);
/// Computes updated state for json structural.
fn json_structural(s:ints,c:int,pos:int)->ints =
  arena_get_d3(s,0)!=1 || json_ws(c) ? s :
  let parent=arena_get_or_neg1(s,3) in
  parent<0 ? (ints_get(s,5,0)==0 ? json_value(s,c,pos) : json_fail(s,2,pos)) :
  let state=arena_get_or_neg1(s,16+10*(parent)+(8)) in
  arena_get_or_neg1(s,16+10*(parent)+(0))==1 ? json_object(s,c,pos,state) : json_array(s,c,pos,state);
/// Updates state for json unicode.
fn json_unicode(s:ints,pending:int,scalar:int,minimum:int)->ints =
  ints_set(ints_set(ints_set(s,9,pending),10,scalar),11,minimum);
/// Computes updated state for json string tail.
fn json_string_tail(s:ints,c:int,pos:int)->ints =
  c<128 || c>191 ? json_fail(s,2,pos) :
  let pending=ints_get(s,9,0)-1 in
  let scalar=64*ints_get(s,10,0)+c-128 in
  let minimum=ints_get(s,11,0) in
  pending>0 ? json_unicode(s,pending,scalar,minimum) :
  scalar<minimum || !utf8_valid_scalar(scalar) ? json_fail(s,2,pos) : json_unicode(s,0,0,0);
/// Updates state for json string byte.
fn json_string_byte(s:ints,c:int,pos:int)->ints =
  ints_get(s,9,0)>0 ? json_string_tail(s,c,pos) :
  c==34 ? json_done(s,pos+1) : c==92 ? ints_set(s,6,2) :
  c<32 ? json_fail(s,2,pos) : c<128 ? s :
  c>=194 && c<=223 ? json_unicode(s,1,c-192,128) :
  c>=224 && c<=239 ? json_unicode(s,2,c-224,2048) :
  c>=240 && c<=244 ? json_unicode(s,3,c-240,65536) : json_fail(s,2,pos);
/// Computes json escape.
fn json_escape(c:int)->int =
  c==34 || c==92 || c==47 ? c : c==98 ? 8 : c==102 ? 12 : c==110 ? 10 : c==114 ? 13 : c==116 ? 9 : -1;
/// Updates state for json escape byte.
fn json_escape_byte(s:ints,c:int,pos:int)->ints =
  c==117 ? ints_set(ints_set(s,6,3),8,4) : json_escape(c)>=0 ? ints_set(s,6,1) : json_fail(s,2,pos);
/// Computes updated state for json hex digit byte.
fn json_hex_byte(s:ints,c:int,pos:int)->ints =
  json_hex(c)<0 ? json_fail(s,2,pos) :
  let remaining=ints_get(s,8,0)-1 in
  ints_set(ints_set(s,8,remaining),6,remaining==0?1:3);
/// Returns whether json number terminal.
fn json_number_terminal(state:int)->bool = state==1 || state==2 || state==4 || state==7;
/// Computes updated state for json number end.
fn json_number_end(s:ints,c:int,pos:int)->ints = json_structural(json_done(s,pos),c,pos);
/// Updates state for json number byte.
fn json_number_byte(s:ints,c:int,pos:int)->ints =
  let state=ints_get(s,8,0) in
  state==0 ? (c==48 ? ints_set(s,8,1) : c>=49 && c<=57 ? ints_set(s,8,2) : json_fail(s,2,pos)) :
  state==1 || state==2 ?
    (state==2 && json_digit(c) ? s : c==46 ? ints_set(s,8,3) : c==101 || c==69 ? ints_set(s,8,5) : json_number_end(s,c,pos)) :
  state==3 ? (json_digit(c) ? ints_set(s,8,4) : json_fail(s,2,pos)) :
  state==4 ? (json_digit(c) ? s : c==101 || c==69 ? ints_set(s,8,5) : json_number_end(s,c,pos)) :
  state==5 ? (c==43 || c==45 ? ints_set(s,8,6) : json_digit(c) ? ints_set(s,8,7) : json_fail(s,2,pos)) :
  state==6 ? (json_digit(c) ? ints_set(s,8,7) : json_fail(s,2,pos)) :
  json_digit(c) ? s : json_number_end(s,c,pos);
/// Computes json literal char.
fn json_literal_char(kind:int,index:int)->int =
  kind==5 ? (index==1?114:index==2?117:101) :
  kind==6 ? (index==1?97:index==2?108:index==3?115:101) : (index==1?117:108);
/// Computes updated state for json literal byte.
fn json_literal_byte(s:ints,c:int,pos:int)->ints =
  let kind=arena_get_or_neg1(s,16+10*(arena_get_or_neg1(s,7))+(0)) in
  let index=ints_get(s,8,0) in
  c!=json_literal_char(kind,index) ? json_fail(s,2,pos) :
  index+1==(kind==6?5:4) ? json_done(s,pos+1) : ints_set(s,8,index+1);
/// Computes updated state for json finalize complete.
fn json_finish_complete(s:ints,n:int)->ints =
  arena_get_d3(s,0)!=1 ? s :
  arena_get(s,6)!=0 || arena_get_or_neg1(s,3)>=0 || ints_get(s,5,0)!=1 ? json_fail(s,2,n) : s;
/// Computes updated state for json finalize.
fn json_finish(s:ints,n:int)->ints =
  json_finish_complete(arena_get(s,6)==4 && json_number_terminal(ints_get(s,8,0)) ? json_done(s,n) : s,n);
/// Computes updated state for json accept byte.
fn json_accept_byte(s:ints,c:int,pos:int)->ints =
  arena_get_d3(s,0)!=1 ? s :
  let mode=arena_get(s,6) in
  mode==0 ? json_structural(s,c,pos) : mode==1 ? json_string_byte(s,c,pos) :
  mode==2 ? json_escape_byte(s,c,pos) : mode==3 ? json_hex_byte(s,c,pos) :
  mode==4 ? json_number_byte(s,c,pos) : json_literal_byte(s,c,pos);
/// Computes updated state for json parse step.
fn json_parse_step(s:ints,i:int,input:ints,n:int)->ints =
  arena_get_d3(s,0)!=1 ? s : i==n ? json_finish(s,n) : json_accept_byte(s,arena_packed_byte(input,i),i);
/// Computes updated state for json parse.
fn json_parse(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<16 ? json_fail(s,3,0) : !json_feed_extent(0,0,n,ints_len(input)) ? json_fail(s,2,0) :
    iterate(json_parse_step,n+1,json_init(s,n),input,n);

// Checked tape navigation. Arrays address elements; objects preserve alternating
// key/value children, so callers can retain duplicate members and source order.
/// Returns whether json node validate.
fn json_node_valid(s:ints,node:int)->bool =
  arena_get_d3(s,0)==1 && node>=0 && node<arena_get(s,2) && 16+10*(node+1)<=ints_len(s);
/// Computes json node kind.
fn json_node_kind(s:ints,node:int)->int = json_node_valid(s,node)?arena_get_or_neg1(s,16+10*(node)+(0)):0;
/// Computes json node start.
fn json_node_start(s:ints,node:int)->int = json_node_valid(s,node)?arena_get_or_neg1(s,16+10*(node)+(1)):-1;
/// Computes json node end.
fn json_node_end(s:ints,node:int)->int = json_node_valid(s,node)?arena_get_or_neg1(s,16+10*(node)+(2)):-1;
/// Computes json node parent.
fn json_node_parent(s:ints,node:int)->int = json_node_valid(s,node)?arena_get_or_neg1(s,16+10*(node)+(3)):-1;
/// Computes json node first.
fn json_node_first(s:ints,node:int)->int = json_node_valid(s,node)?arena_get_or_neg1(s,16+10*(node)+(4)):-1;
/// Computes json node next.
fn json_node_next(s:ints,node:int)->int = json_node_valid(s,node)?arena_get_or_neg1(s,16+10*(node)+(5)):-1;
/// Computes json node children.
fn json_node_children(s:ints,node:int)->int = json_node_valid(s,node)?arena_get_or_neg1(s,16+10*(node)+(7)):0;
/// Computes json node subtree end.
fn json_node_subtree_end(s:ints,node:int)->int = json_node_valid(s,node)?arena_get_or_neg1(s,16+10*(node)+(9)):-1;
/// Computes json sibling step.
fn json_sibling_step(node:int,i:int,s:ints)->int = json_node_next(s,node);
/// Runs iteration for json array get.
fn json_array_get(s:ints,node:int,index:int)->int =
  json_node_kind(s,node)!=2 || index<0 || index>=json_node_children(s,node) ? -1 :
  iterate(json_sibling_step,index,json_node_first(s,node),s);
/// Runs iteration for json object key.
fn json_object_key(s:ints,node:int,index:int)->int =
  json_node_kind(s,node)!=1 || index<0 || 2*index>=json_node_children(s,node) ? -1 :
  iterate(json_sibling_step,2*index,json_node_first(s,node),s);
/// Computes json object value.
fn json_object_value(s:ints,node:int,index:int)->int = json_node_next(s,json_object_key(s,node,index));

// Decode one quoted source span to exact UTF-16 units, including escaped lone
// surrogates. The ordinary UTF-8 transport header is retained; payload starts at 10.
/// Computes updated state for json decode byte.
fn json_decode_byte(s:ints,c:int)->ints =
  let mode=ints_get(s,6,0) in
  mode==0 ?
    (arena_get(s,3)>0 ? utf8_decode_tail(s,c) :
      c==92 ? ints_set(s,6,1) : c<32 || c==34 ? utf8_fail(s,2) : utf8_decode_lead(s,c)) :
  mode==1 ?
    (c==117 ? ints_set(ints_set(ints_set(s,6,2),7,0),8,4) :
      let decoded=json_escape(c) in decoded<0 ? utf8_fail(s,2) : utf8_push(ints_set(s,6,0),decoded)) :
  let digit=json_hex(c) in
  digit<0 ? utf8_fail(s,2) :
  let scalar=16*ints_get(s,7,0)+digit in
  let remaining=ints_get(s,8,0)-1 in
  let next=ints_set(ints_set(s,7,scalar),8,remaining) in
  remaining==0 ? utf8_push(ints_set(next,6,0),scalar) : next;
/// Computes updated state for json decode step.
fn json_decode_step(s:ints,i:int,input:ints,start:int)->ints =
  arena_get_d3(s,0)!=1 ? s : json_decode_byte(s,arena_packed_byte(input,start+1+i));
/// Computes updated state for json decode finalize.
fn json_decode_finish(s:ints)->ints =
  arena_get_d3(s,0)==1 && ints_get(s,6,0)!=0 ? utf8_fail(s,2) : utf8_finish(s);
/// Computes updated state for json string decode.
fn json_string_decode(s:ints,input:ints,n:int,start:int,end:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<10 ? utf8_fail(s,3) :
    n<0 || n>4*ints_len(input) || start<0 || end>n || end-start<2 ? utf8_fail(s,2) :
    arena_packed_byte(input,start)!=34 || arena_packed_byte(input,end-1)!=34 ? utf8_fail(s,2) :
    json_decode_finish(iterate(json_decode_step,end-start-2,
      ints_set(ints_set(ints_set(ints_set(ints_set(utf8_init(s),1,10),6,0),7,0),8,0),9,0),input,start));

// UTF-16 -> quoted UTF-8 JSON. Escaping lone surrogates preserves all GS text
// values instead of replacing units or emitting malformed UTF-8.
/// Computes json hex digit.
fn json_hex_digit(n:int)->int = n<10 ? 48+n : 87+n;
/// Computes updated state for json escape unit.
fn json_escape_unit(s:ints,c:int)->ints =
  utf8_push(utf8_push(utf8_push(utf8_push(utf8_push(utf8_push(s,92),117),
    json_hex_digit(u32_and(u32_shr(c,12),15))),json_hex_digit(u32_and(u32_shr(c,8),15))),
    json_hex_digit(u32_and(u32_shr(c,4),15))),json_hex_digit(u32_and(c,15)));
/// Computes updated state for json encode unit.
fn json_encode_unit(s:ints,c:int)->ints =
  c==34 || c==92 ? utf8_push(utf8_push(s,92),c) :
  c==8 || c==12 || c==10 || c==13 || c==9 ?
    utf8_push(utf8_push(s,92),c==8?98:c==12?102:c==10?110:c==13?114:116) :
  c<32 || (c>=55296 && c<=57343) ? json_escape_unit(s,c) : utf8_emit_utf8(s,c);
/// Computes updated state for json encode step.
fn json_encode_step(s:ints,i:int,input:ints)->ints =
  arena_get_d3(s,0)!=1 ? s :
  let c=ints_get(input,i,-1) in
  c<0 || c>65535 ? utf8_fail(s,2) :
  let previous=ints_get(input,i-1,-1) in
  let next=ints_get(input,i+1,-1) in
  c>=56320 && c<=57343 && previous>=55296 && previous<=56319 ? s :
  c>=55296 && c<=56319 && next>=56320 && next<=57343 ?
    utf8_emit_utf8(s,65536+1024*(c-55296)+next-56320) : json_encode_unit(s,c);
/// Computes updated state for json string encode.
fn json_string_encode(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<6 ? utf8_fail(s,3) :
    utf8_push(iterate(json_encode_step,ints_len(input),utf8_push(utf8_init(s),34),input),34);

// Incremental transport uses the same byte transition engine as json_parse.
// Status 4 is an unpublished partial document. Offsets are absolute over the
// concatenated chunks; UTF-8, escapes, numbers and nesting survive boundaries.
/// Updates state for json stream begin.
fn json_stream_begin(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<16 ? json_fail(s,3,0) : ints_set(json_init(s,0),0,4);
// Explicit offset admission precedes all transitions. The public packed arena
// uses signed 32-bit positions; exceeding it is a status-2 result, not a partial
// update followed by a machine range trap. Subtraction avoids overflowing sums.
/// Returns whether json feed extent.
fn json_feed_extent(base:int,start:int,n:int,words:int)->bool
  ensures result==(base>=0 && start>=0 && n>=0 && words>=0 && base+n<=2147483647 && start+n<=4*words)
  = base>=0 && base<=2147483647 && start>=0 && n>=0 && words>=0 &&
    start<=4*words && n<=4*words-start && n<=2147483647-base;
/// Computes updated state for json feed step.
fn json_feed_step(s:ints,i:int,input:ints,start:int,base:int)->ints =
  json_accept_byte(s,arena_packed_byte(input,start+i),base+i);
/// Updates state for json feed complete.
fn json_feed_complete(s:ints,total:int,complete:bool)->ints =
  arena_get_d3(s,0)!=1 ? ints_set(s,14,total) :
  complete ? json_finish(ints_set(ints_set(s,14,total),1,total),total) :
  ints_set(ints_set(ints_set(s,14,total),1,total),0,4);

// Verdict-only parsing is a projection of the same transition engine, not a
// second grammar. Only open ancestors and the active scalar can affect future
// acceptance. Reclaim completed nodes and detach now-dead sibling links.
// Arena slot 15 separates validation (1) from retained-tape parsing (0).
/// Computes updated state for json validate retain.
fn json_validate_retain(s:ints)->ints =
  arena_get_d3(s,0)!=1 ? s :
  let parent=arena_get_or_neg1(s,3) in
  let count=arena_get(s,6)!=0 ? arena_get_or_neg1(s,7)+1 : parent+1 in
  let trimmed=ints_set(ints_set(ints_set(s,2,count),13,16+10*count),4,-1) in
  parent<0 ? trimmed : ints_set(ints_set(ints_set(trimmed,16+10*(parent)+(4),-1),16+10*(parent)+(6),-1),16+10*(parent)+(7),0);
/// Computes updated state for json validate step.
fn json_validate_step(s:ints,i:int,input:ints,start:int,base:int)->ints =
  let next=json_feed_step(s,i,input,start,base) in
  arena_get_d3(next,0)!=1 || arena_get(next,6)!=0 || arena_get(next,2)==arena_get_or_neg1(next,3)+1 ? next :
  json_validate_retain(next);
/// Computes updated state for json feed mode.
fn json_feed_mode(s:ints,input:ints,start:int,n:int,complete:bool,validation:bool)->ints =
  ints_len(s)<16 ? json_fail(s,3,0) :
  arena_get_d3(s,0)==2 || arena_get_d3(s,0)==3 ? s :
  let base=ints_get(s,14,0) in
  arena_get_d3(s,0)!=4 || ints_get(s,15,0)!=(validation?1:0) || !json_feed_extent(base,start,n,ints_len(input)) ||
    arena_get(s,2)<0 || ints_get(s,13,0)!=16+10*arena_get(s,2) || ints_get(s,13,0)>ints_len(s) ? json_fail(s,2,base) :
  validation ? json_validate_retain(json_feed_complete(
    iterate(json_validate_step,n,ints_set(s,0,1),input,start,base),base+n,complete)) :
    json_feed_complete(iterate(json_feed_step,n,ints_set(s,0,1),input,start,base),base+n,complete);
/// Computes updated state for json feed at.
fn json_feed_at(s:ints,input:ints,start:int,n:int,complete:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = json_feed_mode(s,input,start,n,complete,false);
/// Computes updated state for json feed.
fn json_feed(s:ints,input:ints,n:int,complete:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = json_feed_at(s,input,0,n,complete);
/// Updates state for json validate begin.
fn json_validate_begin(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(json_stream_begin(s),15,1);
/// Computes updated state for json validate feed at.
fn json_validate_feed_at(s:ints,input:ints,start:int,n:int,complete:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = json_feed_mode(s,input,start,n,complete,true);
/// Computes updated state for json validate feed.
fn json_validate_feed(s:ints,input:ints,n:int,complete:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = json_validate_feed_at(s,input,0,n,complete);
/// Computes updated state for json validate.
fn json_validate(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = json_validate_feed(json_validate_begin(s),input,n,true);
