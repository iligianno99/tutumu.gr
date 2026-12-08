-- Storage only deletes files the user may also read. The business-media bucket is public for
-- viewing through its URL, but the API needs a read rule too: a business reads its own folder.
create policy "business-media: read own" on storage.objects for select to authenticated using (
  bucket_id = 'business-media' and (storage.foldername(name))[1] = 'businesses'
  and ((storage.foldername(name))[2])::uuid in (select public.my_business_ids()));
