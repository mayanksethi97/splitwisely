-- Retain only rolling throttle counters. Direct client access is denied.
create table splitwisely.mail_limits (
 bucket text primary key,
 started timestamptz not null,
 attempts int not null
);
alter table splitwisely.mail_limits enable row level security;
revoke all on splitwisely.mail_limits from public,anon,authenticated;

create function splitwisely.prepare_mail(payload jsonb) returns jsonb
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
revoke all on function splitwisely.prepare_mail from public,anon;
grant execute on function splitwisely.prepare_mail to authenticated;
create function public.splitwisely_prepare_mail(payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select splitwisely.prepare_mail(payload) $$;
revoke all on function public.splitwisely_prepare_mail from public,anon;
grant execute on function public.splitwisely_prepare_mail to authenticated;
