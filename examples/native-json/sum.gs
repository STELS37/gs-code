// One freestanding GS program: JSON [integer, integer] -> exact JSON integer.
// Parse, integer conversion, addition and rendering all execute in one native
// call. The borrowed request stays unchanged; the caller supplies one arena.
// The result uses the standard status/start/count byte-output header.
import std/json

fn json_sum_render_ready(s:ints,count:int,negative:bool)->ints =
  json_integer_encode_digits(ints_set(ints_set(ints_set(utf8_init(s),1,6+count),4,count),5,negative?1:0),count);
fn json_sum_render(s:ints,d:int,capacity:int)->ints =
  let count=bi_used(s,d,capacity) in
  let negative=bi_negative(s,d,count) in
  json_sum_render_ready(bi_copy(s,5,count,d,count,negative),count,negative);
fn json_sum_second(s:ints,a:int,na:int,d:int,capacity:int)->ints =
  utf8_status(s)!=1 ? s :
  json_sum_render(bi_add(s,d,capacity,a,na,6,utf8_count(s),false),d,capacity);
fn json_sum_first_saved(s:ints,input:ints,n:int,start:int,end:int,a:int,na:int,d:int,capacity:int)->ints =
  json_sum_second(json_integer_decode(s,input,n,start,end),a,na,d,capacity);
fn json_sum_first(s:ints,input:ints,n:int,start:int,end:int,a:int,d:int,capacity:int)->ints =
  utf8_status(s)!=1 ? s :
  let na=utf8_count(s) in
  json_sum_first_saved(bi_copy(s,a,na,6,na,bi_negative(s,6,na)),input,n,start,end,a,na,d,capacity);
fn json_sum_numbers(s:ints,input:ints,n:int,first:int,second:int)->ints =
  json_node_kind(s,first)!=4 || json_node_kind(s,second)!=4 ? utf8_fail(s,2) :
  let startA=json_node_start(s,first) in
  let endA=json_node_end(s,first) in
  let startB=json_node_start(s,second) in
  let endB=json_node_end(s,second) in
  let capA=endA-startA in
  let capB=endB-startB in
  let largest=capA>capB?capA:capB in
  let a=7+largest in
  let d=a+1+capA in
  let capacity=largest+1 in
  ints_len(s)<d+1+capacity ? utf8_fail(s,3) :
  json_sum_first(json_integer_decode(s,input,n,startA,endA),input,n,startB,endB,a,d,capacity);
fn json_sum_parsed(s:ints,input:ints,n:int)->ints =
  json_status(s)!=1 ? s :
  json_node_kind(s,0)!=2 || json_node_children(s,0)!=2 ? utf8_fail(s,2) :
  json_sum_numbers(s,input,n,json_array_get(s,0,0),json_array_get(s,0,1));
fn json_sum(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = json_sum_parsed(json_parse(s,input,n),input,n);
