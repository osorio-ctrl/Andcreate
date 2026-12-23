begin;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
insert into storage.objects (bucket_id,name) values ('andcreate','00000000-0000-4000-8000-000000000001/test.json');
do $$ begin
 if (select count(*) from storage.objects where bucket_id='andcreate') <> 1 then raise exception 'own'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
 if exists (select 1 from storage.objects where bucket_id='andcreate') then raise exception 'other'; end if;
 begin
 insert into storage.objects (bucket_id,name) values ('andcreate','00000000-0000-4000-8000-000000000001/other.json');
 raise exception 'foreign insert';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
