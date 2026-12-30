alter table public.jobs
add column if not exists department text
check (department is null or department in ('Operations','Training','Quality','Admin','HR'));

comment on column public.jobs.department is
'Employer-selected department responsible for the vacancy: Operations, Training, Quality, Admin, or HR.';
