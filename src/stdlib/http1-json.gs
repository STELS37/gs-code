// Complete HTTP -> JSON ingress, composed from the canonical HTTP framing
// and selfhost/json.gs transition engines. No second grammar, host decoder,
// subprocess or intermediate host object participates in this GS entry.
// A wide integer record ABI retains both packed u32 source words and the
// JSON tape's signed sentinel values exactly. JSON numbers remain lexemes.
// Result header/tape matches json.gs; word 15 identifies packed body start.
// The last 16 arena words preserve the HTTP header. Body bytes are retained
// immediately before them, so tape spans remain meaningful after the call.
// Status: 1 accepted, 2 JSON syntax/UTF-8, 3 workspace, 4 HTTP framing.
fn h1_json_metadata_step(s:ints,i:int)->ints = ints_set(s,ints_len(s)-16+i,h1_get(s,i));
fn h1_json_metadata(s:ints)->ints = iterate(h1_json_metadata_step,16,s);
fn h1_json_clear_step(s:ints,i:int,start:int)->ints = ints_set(s,start+i,0);
fn h1_json_clear(s:ints,start:int,end:int)->ints = iterate(h1_json_clear_step,end-start,s,start);
fn h1_json_reject(s:ints,status:int,n:int)->ints =
  h1_json_clear(json_fail(json_init(s,n),status,0),16,ints_len(s)-16);
// Copy backwards: a compact arena can overlap the original body position.
fn h1_json_body_step(s:ints,i:int,base:int,count:int)->ints =
  ints_set(s,base+count-1-i,h1_get(s,48+count-1-i));
// json_accept_byte allocates at most one node per byte. One node-width of
// unpublished spill space protects retained bytes before capacity admission;
// this uses the shared transition engine without duplicating JSON grammar.
fn h1_json_admit(s:ints,base:int,pos:int)->ints =
  json_status(s)==1&&h1_get(s,13)>base-json_node_words()?json_fail(s,3,pos):s;
fn h1_json_parse_step(s:ints,i:int,base:int)->ints =
  json_status(s)!=1?s:h1_json_admit(json_accept_byte(s,h1_byte(s,4*base+i),i),base,i);
fn h1_json_finish(s:ints,base:int)->ints =
  json_status(s)!=1?h1_json_clear(s,16,ints_len(s)-16):
    ints_set(h1_json_clear(s,h1_get(s,13),base),15,base);
fn h1_json_parse(s:ints,n:int,base:int)->ints =
  h1_json_finish(json_finish(iterate(h1_json_parse_step,n,json_init(s,n),base),n),base);
fn h1_json_from_http(s:ints)->ints =
  let status=h1_get(s,0),n=h1_get(s,3),base=ints_len(s)-16-h1_words(n) in
  status!=1?h1_json_reject(h1_json_metadata(s),4,n):
  base<48?h1_json_reject(h1_json_metadata(s),3,n):
    h1_json_parse(h1_json_metadata(iterate(h1_json_body_step,h1_words(n),s,base,h1_words(n))),n,base);
fn http1_json(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_json_from_http(h1_finish(h1_body(h1_head(s,input,n),input,n),n));
