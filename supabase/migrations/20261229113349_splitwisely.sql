create schema splitwisely;
revoke all on schema splitwisely from public, anon, authenticated;
create table splitwisely.groups (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 70),
 icon text not null check(length(icon)<=16),
 currency text not null check(currency in ('INR','USD','EUR','GBP','CAD','AUD','SGD','AED')),
 owner uuid not null references auth.users on delete cascade,
 created timestamptz default now()
);
create table splitwisely.people (
 id uuid primary key default gen_random_uuid(),
 gid uuid not null references splitwisely.groups on delete cascade,
 account uuid references auth.users on delete set null,
 name text not null check(length(trim(name)) between 1 and 60),
 token uuid unique default gen_random_uuid(),
 expires timestamptz default now()+interval '7 days',
 unique(gid,account)
);
create table splitwisely.entries (
 id uuid primary key, gid uuid not null references splitwisely.groups on delete cascade,
 author uuid not null references splitwisely.people,
 body jsonb not null check(pg_column_size(body)<50000),
 revision int not null default 1, created timestamptz default now()
);
create index entries_gid on splitwisely.entries(gid);
create index member_account on splitwisely.people(account);
alter table splitwisely.groups enable row level security;
alter table splitwisely.people enable row level security;
alter table splitwisely.entries enable row level security;

-- Only this private, authenticated dispatcher may touch the isolated ledger.
create function splitwisely.dispatch(op text, data jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog,splitwisely as $$
declare
 u uuid:=auth.uid(); g uuid:=(data->>'gid')::uuid; p uuid; boss boolean;
 e jsonb:=data->'entry'; eid uuid:=(e->>'id')::uuid; invited uuid;
begin
 if u is null then raise exception 'Sign in first'; end if;
 if op='list' then
 return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'currency',a.currency,'icon',a.icon,'me',m.id,
 'owner',(select id from people where gid=a.id and account=a.owner),
 'people',(select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'guest',b.account is null,
 'token',case when a.owner=u and b.account is null and b.expires>now() then b.token end) order by b.name) from people b where b.gid=a.id),
 'entries',coalesce((select jsonb_agg(t.body||jsonb_build_object('id',t.id,'author',t.author,'revision',t.revision) order by t.created desc) from entries t where t.gid=a.id),'[]')) order by a.created desc)
 from groups a join people m on a.id=m.gid where m.account=u),'[]');
 elsif op='create' then
 insert into groups(name,icon,currency,owner) values(data->>'name',data->>'icon',data->>'currency',u) returning id into g;
 insert into people(gid,account,name,token) values(g,u,data->>'myName',null);
 elsif op='join' then
 update people set account=u,token=null where token=(data->>'token')::uuid and account is null and expires>now() returning gid into g;
 if not found then raise exception 'This invitation has expired or was already used.'; end if;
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
 elsif op='rename' then update groups set name=data->>'name',icon=data->>'icon' where id=g;
 elsif op='delete' then delete from groups where id=g;
 elsif op='add' then insert into people(gid,name) values(g,data->>'name');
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
revoke all on function splitwisely.dispatch from public,anon;
grant usage on schema splitwisely to authenticated;
grant execute on function splitwisely.dispatch to authenticated;
create function public.splitwisely_api(op text,data jsonb) returns jsonb language sql security invoker set search_path='' as $$ select splitwisely.dispatch(op,data) $$;
revoke all on function public.splitwisely_api from public,anon;
grant execute on function public.splitwisely_api to authenticated;
