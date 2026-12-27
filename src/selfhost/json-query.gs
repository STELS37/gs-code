/// Query a parsed JSON object by its decoded UTF-16 member name. The caller
/// owns one reusable key-decoding workspace and borrows the tape, bytes and key.
/// A successful result uses words 3/4/5 for selected value, matches, selected key.
/// Missing members yield (-1,0,-1). Duplicate handling is chosen by lastWins;
/// the match count lets applications distinguish a unique member from duplicates.
fn json_query_equal_step(equal:bool,i:int,s:ints,key:ints)->bool =
  equal && ints_get(s,10+i,-1)==ints_get(key,i,-2);
/// Return true if current JSON key matches query key slice.
fn json_query_equal(s:ints,key:ints)->bool =
  arena_get(s,2)==ints_len(key) && iterate(json_query_equal_step,ints_len(key),true,s,key);
/// Record matched JSON query value, count, and cursor state.
fn json_query_result(s:ints,value:int,matches:int,keyNode:int,cursor:int)->ints =
  ints_set(ints_set(ints_set(ints_set(s,3,value),4,matches),5,keyNode),9,cursor);
/// Record error status in JSON query result state.
fn json_query_error(s:ints,status:int)->ints =
  json_query_result(utf8_fail(s,status),-1,0,-1,-1);
/// Process decoded JSON key/value pair during object query.
fn json_query_decoded(s:ints,key:ints,keyNode:int,value:int,cursor:int,
    previous:int,previousKey:int,matches:int,lastWins:bool)->ints =
  arena_get_d3(s,0)!=1 ? json_query_error(s,arena_get_d3(s,0)) :
  let equal=json_query_equal(s,key) in
  let select=equal && (matches==0 || lastWins) in
  json_query_result(s,select?value:previous,matches+(equal?1:0),select?keyNode:previousKey,cursor);
/// Inspect one object member during JSON tape query scan.
fn json_query_step(s:ints,i:int,tape:ints,input:ints,n:int,key:ints,lastWins:bool)->ints =
  arena_get_d3(s,0)!=1 || ints_get(s,9,-1)<0 ? s :
  let keyNode=ints_get(s,9,-1) in
  let value=json_node_next(tape,keyNode) in
  let cursor=json_node_next(tape,value) in
  let previous=ints_get(s,3,-1) in
  let previousKey=ints_get(s,5,-1) in
  let matches=ints_get(s,4,0) in
  json_node_kind(tape,keyNode)!=8 || value<0 ? json_query_error(s,2) :
  json_query_decoded(json_string_decode(s,input,n,json_node_start(tape,keyNode),json_node_end(tape,keyNode)),
    key,keyNode,value,cursor,previous,previousKey,matches,lastWins);
/// Find key inside JSON object node honoring lastWins flag.
fn json_object_find(s:ints,tape:ints,input:ints,n:int,node:int,key:ints,lastWins:bool)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<10 ? json_query_error(s,3) :
    n<0 || n>4*ints_len(input) || n!=ints_get(tape,14,-1) || json_node_kind(tape,node)!=1 ? json_query_error(s,2) :
    iterate(json_query_step,json_node_children(tape,node),
      json_query_result(ints_set(utf8_init(s),1,10),-1,0,-1,json_node_first(tape,node)),tape,input,n,key,lastWins);
