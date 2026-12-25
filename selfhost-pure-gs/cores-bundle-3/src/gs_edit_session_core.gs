fn es_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn es_page(total:int,offset:int,limit:int) -> int =
  total<0?103:
  offset<0?102:
  limit<0?101:
  let avail=total>offset?total-offset:0 in
  let rlen=avail<limit?avail:limit in
  let rem=total-offset-rlen in
  let rem_clamped=rem>0?rem:0 in
  rlen*1048576+rem_clamped;

fn es_brief_evidence(s_prov:int,g_prov:int,has_compat:int,unexp:int,unres:int,added:int) -> int =
  s_prov!=1?0:
  g_prov!=1?0:
  has_compat!=0?0:
  unexp!=0?0:
  unres!=0?0:
  added!=0?0:1;

fn es_session_args(has_store:int,has_src:int,has_prog:int) -> int =
  let supplied=has_src+has_prog in
  has_store!=0?(supplied>0?201:1):(supplied!=1?201:1);

fn es_reclaim_step(task_bytes:int,target:int,res_cnt:int,head_bytes:int) -> int =
  task_bytes<=target?0:
  res_cnt<=0?0:
  let rem=task_bytes>head_bytes?task_bytes-head_bytes:0 in
  1073741824+rem;

fn es_sig_check(same_name:int,same_res:int,same_params:int,ra:int,rb:int,ea:int,eb:int) -> int =
  same_name!=1?301:
  same_res!=1?301:
  same_params!=1?301:
  ra!=rb?301:
  ea!=eb?301:0;

fn es_change_flag(same_ph:int,same_st:int,has_ce:int) -> int =
  (same_ph==1 && same_st==1)?0:
  has_ce!=0?2:1;

fn gs_edit_session_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=es_g(g,0) in
  op==0?es_page(es_g(g,1),es_g(g,2),es_g(g,3)):
  op==1?es_brief_evidence(es_g(g,1),es_g(g,2),es_g(g,3),es_g(g,4),es_g(g,5),es_g(g,6)):
  op==2?es_session_args(es_g(g,1),es_g(g,2),es_g(g,3)):
  op==3?es_reclaim_step(es_g(g,1),es_g(g,2),es_g(g,3),es_g(g,4)):
  op==4?es_sig_check(es_g(g,1),es_g(g,2),es_g(g,3),es_g(g,4),es_g(g,5),es_g(g,6),es_g(g,7)):
  op==5?es_change_flag(es_g(g,1),es_g(g,2),es_g(g,3)):
  999;
