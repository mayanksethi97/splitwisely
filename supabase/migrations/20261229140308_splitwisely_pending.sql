create or replace function splitwisely.prepare_mail(payload jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,splitwisely as $$
declare
  actor uuid:=auth.uid();
  recipient text:=lower(trim(payload->>'email'));
  guest uuid:=(payload->>'person')::uuid;
  group_id uuid:=(payload->>'gid')::uuid;
  quota record;
  invitation uuid;
begin
  if actor is null or not exists(select from auth.users where id=actor and email_confirmed_at is not null)
    or not exists(select from groups where id=group_id and owner=actor)
  then raise exception 'Verified group owner required'; end if;
  if recipient is null or length(recipient)>254 or recipient !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$'
    then raise exception 'Invalid email'; end if;
  perform 1 from groups where id=group_id and owner=actor for update;
  if not found then raise exception 'Group unavailable'; end if;
  if exists(select from people p left join auth.users a on a.id=p.account
    where p.gid=group_id and p.id is distinct from guest
    and (lower(a.email)=recipient or p.invited_email=recipient))
    then raise sqlstate 'PT409' using message='Already added'; end if;
  if guest is null then
    insert into people(gid,name) values(group_id,coalesce(nullif(trim(payload->>'name'),''),left(split_part(recipient,'@',1),60))) returning id into guest;
    payload:=payload||jsonb_build_object('person',guest);
  end if;
  delete from mail_limits where started < now()-interval '1 day';
  for quota in select * from (values
    ('owner:'||actor,interval '1 hour',20),
    ('guest:'||guest,interval '1 minute',1),
    ('to:'||encode(sha256(convert_to(recipient,'UTF8')),'hex'),interval '1 hour',4)
  ) as q(k,period,maximum)
  loop
    insert into mail_limits as m values(quota.k,now(),1)
    on conflict(bucket) do update set
    attempts=case when m.started<=now()-quota.period then 1 else m.attempts+1 end,
    started=case when m.started<=now()-quota.period then now() else m.started end
    where m.started<=now()-quota.period or m.attempts<quota.maximum;
    if not found then raise sqlstate 'PT429' using message='Invitation rate limit reached'; end if;
  end loop;
  perform splitwisely.dispatch('email_invite',payload||jsonb_build_object('email',recipient));
  select token into strict invitation from people where gid=group_id and id=guest and account is null;
  return jsonb_build_object('email',recipient,'token',invitation);
end $$;

-- Only a verified recipient sees pending invitations. No ledger data is exposed.
create function splitwisely.pending() returns jsonb
language sql stable security definer set search_path=pg_catalog,splitwisely as $$
 select coalesce(jsonb_agg(jsonb_build_object('token',p.token,'name',g.name,'icon',g.icon,
 'inviter',o.name,'guest',p.name,'expires',p.expires) order by p.expires desc),'[]'::jsonb)
 from auth.users u join people p on p.invited_email=lower(u.email)
 join groups g on g.id=p.gid join people o on o.gid=g.id and o.account=g.owner
 where u.id=auth.uid() and u.email_confirmed_at is not null and p.account is null
 and p.token is not null and p.expires>now()
 and not exists(select from people mine where mine.gid=g.id and mine.account=u.id)
$$;
revoke all on function splitwisely.pending from public,anon;
grant execute on function splitwisely.pending to authenticated;
create index pending_by_email on splitwisely.people(invited_email) where invited_email is not null;
create or replace function public.splitwisely_api(op text,data jsonb) returns jsonb
language sql security invoker set search_path='' as $$
 select case when op='pending' then splitwisely.pending() else splitwisely.dispatch(op,data) end
$$;
