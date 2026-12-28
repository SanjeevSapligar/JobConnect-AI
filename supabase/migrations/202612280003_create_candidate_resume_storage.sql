-- Private resume storage. Each candidate can access only files in their own user-id folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-resumes',
  'candidate-resumes',
  false,
  5242880,
  array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Candidates can upload own resumes" on storage.objects;
create policy "Candidates can upload own resumes"
on storage.objects for insert to authenticated
with check (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Candidates can view own resumes" on storage.objects;
create policy "Candidates can view own resumes"
on storage.objects for select to authenticated
using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Candidates can update own resumes" on storage.objects;
create policy "Candidates can update own resumes"
on storage.objects for update to authenticated
using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Candidates can delete own resumes" on storage.objects;
create policy "Candidates can delete own resumes"
on storage.objects for delete to authenticated
using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
