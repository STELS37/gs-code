/// Query a parsed JSON object by its decoded UTF-16 member name. The caller
/// owns one reusable key-decoding workspace and borrows the tape, bytes and key.
/// A successful result uses words 3/4/5 for selected value, matches, selected key.
/// Missing members yield (-1,0,-1). Duplicate handling is chosen by lastWins;
/// the match count lets applications distinguish a unique member from duplicates.
fn json_query_equal_step(equal:bool,i:int,s:ints,pack:ints)->bool =
  equal && ints_get(s,10+i,-1)==ints_get(pack,2+i,-2);
/// Return true if current JSON key matches query key encoded after header in pack.
fn json_query_equal(s:ints,pack:ints)->bool =
  arena_get(s,2)==ints_len(pack)-2 && iterate(json_query_equal_step,ints_len(pack)-2,true,s,pack);
/// Record matched JSON query value, count, and cursor state.
fn json_query_result(s:ints,value:int,matches:int,keyNode:int,cursor:int)->ints =
  ints_set(ints_set(ints_set(ints_set(s,3,value),4,matches),5,keyNode),9,cursor);
/// Record error status in JSON query result state.
fn json_query_error(s:ints,status:int)->ints =
  json_query_result(utf8_fail(s,status),-1,0,-1,-1);
/// Process decoded JSON key/value pair during object query using packed context ctx.
fn json_query_decoded(s:ints,pack:ints,ctx:ints)->ints =
  arena_get_d3(s,0)!=1 ? json_query_error(s,arena_get_d3(s,0)) :
  let keyNode=ints_get(ctx,0,0),value=ints_get(ctx,1,0),cursor=ints_get(ctx,2,0) in
  let previous=ints_get(ctx,3,-1),previousKey=ints_get(ctx,4,-1),matches=ints_get(ctx,5,0) in
  let lastWins=ints_get(ctx,6,0)!=0 in
  let equal=json_query_equal(s,pack) in
  let select=equal && (matches==0 || lastWins) in
  json_query_result(s,select?value:previous,matches+(equal?1:0),select?keyNode:previousKey,cursor);
/// Inspect one object member during JSON tape query scan using packed header+key pack.
fn json_query_step(s:ints,i:int,tape:ints,input:ints,pack:ints)->ints =
  arena_get_d3(s,0)!=1 || ints_get(s,9,-1)<0 ? s :
  let n=ints_get(pack,0,0),lastWins=ints_get(pack,1,0)!=0 in
  let keyNode=ints_get(s,9,-1) in
  let value=json_node_next(tape,keyNode) in
  let cursor=json_node_next(tape,value) in
  let previous=ints_get(s,3,-1) in
  let previousKey=ints_get(s,5,-1) in
  let matches=ints_get(s,4,0) in
  json_node_kind(tape,keyNode)!=8 || value<0 ? json_query_error(s,2) :
  json_query_decoded(json_string_decode(s,input,n,json_node_start(tape,keyNode),json_node_end(tape,keyNode)),
    pack,ints(keyNode,value,cursor,previous,previousKey,matches,lastWins?1:0));
/// Find key inside JSON object node honoring meta=(n,node,lastWins).
fn json_object_find(s:ints,tape:ints,input:ints,key:ints,meta:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let n=ints_get(meta,0,0),node=ints_get(meta,1,0),lastWins=ints_get(meta,2,0)!=0 in
    ints_len(s)<10 ? json_query_error(s,3) :
    n<0 || n>4*ints_len(input) || n!=ints_get(tape,14,-1) || json_node_kind(tape,node)!=1 ? json_query_error(s,2) :
    iterate(json_query_step,json_node_children(tape,node),
      json_query_result(ints_set(utf8_init(s),1,10),-1,0,-1,json_node_first(tape,node)),tape,input,ints_concat(ints(n,lastWins?1:0),key));
