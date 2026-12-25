// Compose with src/stdlib/postgres.gs. This application owns its SQL and
// binary parameter encoding in GS. After connection authentication, phases
// 0, 1, 2, 3 produce Parse, Bind, Execute, Sync for one prepared query.
// Query: SELECT $1::int4 + $2::int4
import std/postgres

fn pg_example_sql(s:ints,i:int)->ints =
  pg_emit(s,ints_get(ints(83,69,76,69,67,84,32,36,49,58,58,105,110,116,52,32,43,32,36,50,58,58,105,110,116,52),i,0));
fn pg_example_parse(s:ints)->ints =
  let sql=pg_emit(iterate(pg_example_sql,26,pg_emit(pg_message(s,80),0)),0) in
  pg_finish(pg_emit32(pg_emit32(pg_emit16(sql,2),23),23),true);
fn pg_example_bind(s:ints,a:int,b:int)->ints =
  let names=pg_emit(pg_emit(pg_message(s,66),0),0) in
  let format=pg_emit16(pg_emit16(names,1),1) in
  let left=pg_emit32(pg_emit32(pg_emit16(format,2),4),u32(a)) in
  let right=pg_emit32(pg_emit32(left,4),u32(b)) in
  pg_finish(pg_emit16(pg_emit16(right,1),1),true);
fn native_postgres_sum(s:ints,phase:int,a:int,b:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? pg_fail(s,3) :
    phase<0 || phase>3 || a< -2147483648 || a>2147483647 || b< -2147483648 || b>2147483647 ? pg_fail(pg_init(s),4) :
    phase==0 ? pg_example_parse(s) : phase==1 ? pg_example_bind(s,a,b) :
    phase==2 ? pg_finish(pg_emit32(pg_emit(pg_message(s,69),0),0),true) : pg_empty(s,0,83);
