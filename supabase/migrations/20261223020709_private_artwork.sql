insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('andcreate','andcreate',false,33554432,array['application/json']);

create policy "andcreate_insert" on storage.objects for insert to authenticated
with check (bucket_id = 'andcreate' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "andcreate_select" on storage.objects for select to authenticated
using (bucket_id = 'andcreate' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "andcreate_update" on storage.objects for update to authenticated
using (bucket_id = 'andcreate' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'andcreate' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "andcreate_delete" on storage.objects for delete to authenticated
using (bucket_id = 'andcreate' and (storage.foldername(name))[1] = (select auth.uid())::text);
