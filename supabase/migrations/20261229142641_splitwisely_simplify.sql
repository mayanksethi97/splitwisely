alter table splitwisely.groups add column simplify boolean not null default false;
create or replace function splitwisely.dispatch(op text, data jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog,splitwisely as $$
declare
 u uuid:=auth.uid(); g uuid:=(data->>'gid')::uuid; p uuid; boss boolean;
 e jsonb:=data->'entry'; eid uuid:=(e->>'id')::uuid; invited uuid;
begin
 if u is null then raise exception 'Sign in first'; end if;
 if op='list' then
 return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'currency',a.currency,'icon',a.icon,'me',m.id,
 'simplify',a.simplify,'owner',(select id from people where gid=a.id and account=a.owner),
 'people',(select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'guest',b.account is null,
 'invitedEmail',case when a.owner=u then b.invited_email end,'token',case when a.owner=u and b.account is null and b.expires>now() then b.token end) order by b.name) from people b where b.gid=a.id),
 'entries',coalesce((select jsonb_agg(t.body||jsonb_build_object('id',t.id,'author',t.author,'revision',t.revision) order by t.created desc) from entries t where t.gid=a.id),'[]')) order by a.created desc)
 from groups a join people m on a.id=m.gid where m.account=u),'[]');
 elsif op='create' then
 insert into groups(name,icon,currency,owner) values(data->>'name',data->>'icon',data->>'currency',u) returning id into g;
 insert into people(gid,account,name,token) values(g,u,data->>'myName',null);
 elsif op='join' then
 update people set account=u,token=null,invited_email=null where (invited_email is null or exists(select from auth.users au where au.id=u and au.email_confirmed_at is not null and lower(au.email)=invited_email)) and token=(data->>'token')::uuid and account is null and expires>now() returning gid into g;
 if not found then raise exception 'Invitation unavailable. Check the invited email, verify your account or request a new link.'; end if;
 else
 select m.id,a.owner=u into p,boss from groups a join people m on m.gid=a.id where a.id=g and m.account=u for update of a;
 if p is null then raise exception 'Group access denied'; end if;
 if op in ('save','erase') then
 if op='erase' then
 delete from entries where gid=g and id=eid and (author=p or boss) and revision=(e->>'revision')::int;
 if not found then raise exception 'Entry changed or permission denied'; end if;
 else
 if (jsonb_typeof(e->'parts')='object' and jsonb_typeof(e->'total')='number' and e->>'total' ~ '^[1-9][0-9]{0,10}$'
 and length(trim(e->>'title')) between 1 and 100 and e->>'date' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 and (e->>'date')::date is not null and e->>'mode' in ('Equal','Dutch','Percent','Shares','Payment')
 and exists(select from people where gid=g and id::text=e->>'payer')
 and not exists(select from jsonb_each(e->'parts') j where jsonb_typeof(j.value)<>'number' or j.value::text !~ '^[0-9]{1,11}$' or not exists(select from people where gid=g and id::text=j.key))
 and (select sum(value::bigint) from jsonb_each_text(e->'parts'))=(e->>'total')::bigint) is not true then raise exception 'Invalid expense or shares'; end if;
 e:=jsonb_build_object('title',e->>'title','date',e->>'date','category',e->>'category','note',e->>'note','mode',e->>'mode','payer',e->>'payer','total',e->'total','parts',e->'parts','weights',e->'weights','revision',e->'revision');
 if e->>'revision' is null then
 insert into entries(id,gid,author,body) values(eid,g,p,e);
 else
 update entries set body=e,revision=revision+1 where gid=g and id=eid and (author=p or boss) and revision=(e->>'revision')::int;
 if not found then raise exception 'Entry changed or permission denied. Reopen the entry.'; end if;
 end if;
 end if;
 elsif not boss then raise exception 'Only the group owner can do this';
 elsif op='simplify' then
  if jsonb_typeof(data->'enabled') is distinct from 'boolean' then raise exception 'Choose a simplification setting'; end if;
  update groups set simplify=(data->>'enabled')::boolean where id=g;
 elsif op='rename' then update groups set name=data->>'name',icon=data->>'icon' where id=g;
 elsif op='delete' then delete from groups where id=g;
 elsif op='add' then insert into people(gid,name) values(g,data->>'name');
 elsif op='email_invite' then
 if (length(data->>'email') between 3 and 254 and data->>'email' ~ '^[^[:space:]@,;]+@[^[:space:]@,;]+[.][^[:space:]@,;]+$') is not true then raise exception 'Invalid email'; end if;
 update people set invited_email=lower(data->>'email'),token=gen_random_uuid(),expires=now()+interval '7 days' where gid=g and account is null and id=(data->>'person')::uuid;
 if not found then raise exception 'Guest unavailable'; end if;
 elsif op='renew' then update people set token=gen_random_uuid(), expires=now()+interval '7 days' where gid=g and account is null and id=(data->>'person')::uuid;
 elsif op='remove' then
 invited:=(data->>'person')::uuid;
 if invited=p or exists(select from entries where gid=g and (author=invited or body->>'payer'=invited::text or body->'parts' ? invited::text)) then raise exception 'Cannot remove the owner or a person with expense history.'; end if;
 delete from people where gid=g and id=invited;
 else raise exception 'Unknown action';
 end if;
 end if;
 return to_jsonb(g);
end $$;
