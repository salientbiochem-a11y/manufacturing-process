alter table public.research_projects add column if not exists region text not null default 'India';
alter table public.research_projects add column if not exists blocked boolean not null default false;
alter table public.research_projects add column if not exists blocked_reason text;

create type public.section_status as enum ('pending','running','done','error','withheld');

create table public.project_sections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  section text not null check (section in ('product','market','process','raw_materials','fg_qc','safety','rft','flow')),
  status public.section_status not null default 'pending',
  content jsonb,
  sources jsonb not null default '[]'::jsonb,
  error text,
  updated_at timestamptz not null default now(),
  unique (project_id, section)
);

create table public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  kind text not null check (kind in ('process_flow','plant_overview')),
  prompt text not null,
  storage_path text not null,
  model text,
  created_at timestamptz not null default now()
);

-- Hard cap: at most 2 generated images per project, enforced in the database.
create or replace function public.limit_project_images() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.project_id::text));
  if (select count(*) from public.project_images where project_id = new.project_id) >= 2 then
    raise exception 'Image limit reached: maximum 2 generated images per project';
  end if;
  return new;
end $$;
revoke execute on function public.limit_project_images() from public, anon, authenticated;
create trigger project_images_limit before insert on public.project_images
  for each row execute function public.limit_project_images();

alter table public.project_sections enable row level security;
alter table public.project_images enable row level security;

create policy project_sections_sel on public.project_sections for select to authenticated using (public.has_perm('project_data','view'));
create policy project_sections_ins on public.project_sections for insert to authenticated with check (public.has_perm('project_data','edit'));
create policy project_sections_upd on public.project_sections for update to authenticated using (public.has_perm('project_data','edit')) with check (public.has_perm('project_data','edit'));
create policy project_sections_del on public.project_sections for delete to authenticated using (public.has_perm('project_data','approve'));

-- Images: no delete policy, so a slot cannot be freed by deleting an image.
create policy project_images_sel on public.project_images for select to authenticated using (public.has_perm('project_data','view'));
create policy project_images_ins on public.project_images for insert to authenticated with check (public.has_perm('project_data','edit'));
