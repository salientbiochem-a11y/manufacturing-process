-- Chemical Manufacturing Intelligence Platform — initial schema
-- Principles: RLS on every table, no self-assigned roles, append-only audit log,
-- provenance on technical facts, example-vs-validated spec status.

create type public.app_role as enum ('viewer','editor','qa_approver','admin');
create type public.search_status as enum ('pending_review','in_progress','completed');
create type public.approval_status as enum ('draft','under_review','approved','rejected');
create type public.provenance as enum ('verified_fact','interpretation','hypothesis','unavailable');
create type public.spec_status as enum ('example','validated');
create type public.risk_tier as enum ('standard','elevated','restricted');
create type public.doc_type as enum ('tds','spec','image','sds','coa','reference','report_pdf','report_docx','report_xlsx');
create type public.step_kind as enum ('operation','inspection','storage','decision','safety_control','transport');

-- ---------- identity & permissions ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role public.app_role not null default 'viewer',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.role_permissions (
  role public.app_role not null,
  resource text not null check (resource in ('project_data','restricted_docs','flowcharts','reports','admin')),
  can_view boolean not null default false,
  can_edit boolean not null default false,
  can_download boolean not null default false,
  can_approve boolean not null default false,
  primary key (role, resource)
);

insert into public.role_permissions values
 ('viewer','project_data',true,false,false,false),
 ('viewer','reports',true,false,false,false),
 ('editor','project_data',true,true,false,false),
 ('editor','reports',true,true,true,false),
 ('editor','restricted_docs',true,true,false,false),
 ('editor','flowcharts',true,true,false,false),
 ('qa_approver','project_data',true,true,true,true),
 ('qa_approver','restricted_docs',true,true,true,true),
 ('qa_approver','flowcharts',true,true,true,true),
 ('qa_approver','reports',true,true,true,true),
 ('admin','project_data',true,true,true,true),
 ('admin','restricted_docs',true,true,true,true),
 ('admin','flowcharts',true,true,true,true),
 ('admin','reports',true,true,true,true),
 ('admin','admin',true,true,true,true);

create or replace function public.current_role_name() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.has_perm(res text, act text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case act
      when 'view' then rp.can_view when 'edit' then rp.can_edit
      when 'download' then rp.can_download when 'approve' then rp.can_approve end
    from public.role_permissions rp
    join public.profiles p on p.role = rp.role
    where p.id = auth.uid() and p.is_active and rp.resource = res
  ), false)
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  return new;  -- role always defaults to 'viewer'; promotion is admin-only
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- core research ----------
create table public.research_projects (
  id uuid primary key default gen_random_uuid(),
  product_name text not null,
  chemical_name text,
  cas_number text,
  competitor_brand text,
  competitor_manufacturer text,
  competitor_url text,
  intended_application text,
  target_quality text,
  status public.search_status not null default 'pending_review',
  risk_tier public.risk_tier not null default 'elevated',  -- conservative default until screened
  approval_status public.approval_status not null default 'draft',
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.references_list (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  title text not null, url text, source_type text, retrieved_at date,
  created_at timestamptz not null default now()
);

create table public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  doc_type public.doc_type not null,
  title text not null,
  storage_path text not null,
  version int not null default 1,
  supersedes_id uuid references public.project_documents(id),
  approval_status public.approval_status not null default 'draft',
  uploaded_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (project_id, doc_type, title, version)
);

create table public.document_access_log (
  id bigint generated always as identity primary key,
  document_id uuid references public.project_documents(id) on delete set null,
  user_id uuid not null default auth.uid(),
  action text not null check (action in ('view','download')),
  at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid, action text not null, table_name text not null,
  row_id text, old_data jsonb, new_data jsonb, at timestamptz not null default now()
);

create table public.competitor_comparison (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  competitor_brand text, manufacturer text, grade text,
  available_specs text, performance text, raw_material_insights text,
  route_status text default 'not publicly available',
  applications text, advantages text, gaps text, opportunities text,
  provenance public.provenance not null default 'unavailable',
  reference_id uuid references public.references_list(id),
  check (provenance <> 'verified_fact' or reference_id is not null)
);

create table public.raw_materials (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  name text not null, cas_number text, grade text, function text,
  key_quality_params text, acceptance_criteria text, test_method text,
  sampling_method text, storage text, shelf_life text, supplier_requirements text,
  spec_status public.spec_status not null default 'example',
  provenance public.provenance not null default 'hypothesis'
);

create table public.fg_specs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  parameter text not null, spec_limit text, test_method text, frequency text,
  sampling text, acceptance text, rejection text, corrective_action_ref text,
  spec_status public.spec_status not null default 'example'
);

create table public.process_steps (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  seq int not null, name text not null,
  kind public.step_kind not null default 'operation',
  description text,
  provenance public.provenance not null default 'hypothesis',
  is_illustrative boolean not null default true
);

create table public.flowcharts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  version int not null default 1,
  definition jsonb not null,
  is_illustrative boolean not null default true,
  approval_status public.approval_status not null default 'draft',
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (project_id, version)
);

create table public.safety_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  section text not null, content text,
  status public.approval_status not null default 'draft',
  reviewer uuid references public.profiles(id)
);

-- COA: specification limits and actual results are separate; results come only from QC entry
create table public.coa_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  kind text not null check (kind in ('raw_material','finished_good')),
  material_name text not null, batch_number text, manufacturer text,
  manufacture_date date, expiry_or_retest date,
  qc_status text not null default 'pending' check (qc_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table public.coa_results (
  id uuid primary key default gen_random_uuid(),
  coa_id uuid not null references public.coa_records(id) on delete cascade,
  parameter text not null, spec_limit text, test_method text,
  actual_result text,               -- NULL until entered by QC from real testing
  tested_by uuid references public.profiles(id), tested_at timestamptz
);

-- ---------- RFT ----------
create table public.rft_readiness (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  item text not null, completed boolean not null default false,
  completed_by uuid references public.profiles(id), completed_at timestamptz
);
create table public.batches (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  batch_number text not null unique, status text not null default 'planned',
  rm_lots jsonb, created_at timestamptz not null default now()
);
create table public.deviations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.research_projects(id) on delete cascade,
  batch_id uuid references public.batches(id),
  description text not null, root_cause text,
  status text not null default 'open' check (status in ('open','investigating','closed')),
  created_at timestamptz not null default now()
);
create table public.capa (
  id uuid primary key default gen_random_uuid(),
  deviation_id uuid not null references public.deviations(id) on delete cascade,
  action text not null, owner uuid references public.profiles(id), due date,
  status text not null default 'open' check (status in ('open','in_progress','done','verified'))
);
create table public.change_controls (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.research_projects(id) on delete cascade,
  description text not null, impact text,
  status public.approval_status not null default 'draft'
);
create table public.validation_tracker (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  item text not null, owner uuid references public.profiles(id), due date,
  status text not null default 'open' check (status in ('open','in_progress','done'))
);

-- ---------- approvals (requester cannot approve own request) ----------
create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  resource_type text not null, resource_id uuid not null,
  requested_by uuid not null default auth.uid() references public.profiles(id),
  approver uuid references public.profiles(id),
  status public.approval_status not null default 'under_review',
  comment text, decided_at timestamptz,
  check (approver is null or approver <> requested_by)
);

-- ---------- audit triggers (append-only) ----------
create or replace function public.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log(user_id, action, table_name, row_id, old_data, new_data)
  values (auth.uid(), tg_op, tg_table_name,
          coalesce((to_jsonb(new)->>'id'), (to_jsonb(old)->>'id')),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['research_projects','project_documents','flowcharts','raw_materials','fg_specs',
    'safety_reviews','coa_records','coa_results','deviations','capa','change_controls','approvals','profiles','role_permissions']
  loop
    execute format('create trigger audit_%I after insert or update or delete on public.%I for each row execute function public.write_audit()', t, t);
  end loop;
end $$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.audit_log enable row level security;
alter table public.document_access_log enable row level security;

create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.has_perm('admin','view'));
create policy profiles_admin_write on public.profiles for update to authenticated
  using (public.has_perm('admin','edit')) with check (public.has_perm('admin','edit'));
create policy perms_read on public.role_permissions for select to authenticated using (true);
create policy perms_admin_write on public.role_permissions for all to authenticated
  using (public.has_perm('admin','edit')) with check (public.has_perm('admin','edit'));
create policy audit_read on public.audit_log for select to authenticated using (public.has_perm('admin','view'));
create policy access_log_read on public.document_access_log for select to authenticated using (public.has_perm('admin','view'));
create policy access_log_insert on public.document_access_log for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_perm('restricted_docs','view'));
revoke update, delete on public.audit_log, public.document_access_log from authenticated, anon;
revoke insert on public.audit_log from authenticated, anon;

-- project-data tables: view/edit via has_perm('project_data')
do $$
declare t text;
begin
  foreach t in array array['research_projects','references_list','competitor_comparison','raw_materials','fg_specs',
    'process_steps','safety_reviews','coa_records','coa_results','rft_readiness','batches','deviations','capa',
    'change_controls','validation_tracker','approvals']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.has_perm(''project_data'',''view''))', t||'_sel', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.has_perm(''project_data'',''edit''))', t||'_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.has_perm(''project_data'',''edit'')) with check (public.has_perm(''project_data'',''edit''))', t||'_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.has_perm(''project_data'',''approve''))', t||'_del', t);
  end loop;
end $$;

-- restricted tables: documents and flowcharts
alter table public.project_documents enable row level security;
alter table public.flowcharts enable row level security;
create policy docs_sel on public.project_documents for select to authenticated using (public.has_perm('restricted_docs','view'));
create policy docs_ins on public.project_documents for insert to authenticated with check (public.has_perm('restricted_docs','edit'));
create policy docs_upd on public.project_documents for update to authenticated using (public.has_perm('restricted_docs','edit')) with check (public.has_perm('restricted_docs','edit'));
create policy flow_sel on public.flowcharts for select to authenticated using (public.has_perm('flowcharts','view'));
create policy flow_ins on public.flowcharts for insert to authenticated with check (public.has_perm('flowcharts','edit'));
create policy flow_upd on public.flowcharts for update to authenticated using (public.has_perm('flowcharts','edit')) with check (public.has_perm('flowcharts','edit'));

-- Guard: only approvers/admins may mark anything approved; only admins may lower risk tier or change roles
create or replace function public.guard_sensitive_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'profiles' and new.role is distinct from old.role and not public.has_perm('admin','edit') then
    raise exception 'role changes are admin-only';
  end if;
  if tg_table_name = 'research_projects' then
    if new.approval_status = 'approved' and old.approval_status is distinct from 'approved'
       and not public.has_perm('project_data','approve') then
      raise exception 'approval requires approver permission';
    end if;
    if new.risk_tier < old.risk_tier and not public.has_perm('admin','edit') then
      raise exception 'only admin may lower risk tier';
    end if;
  end if;
  return new;
end $$;
create trigger guard_profiles before update on public.profiles for each row execute function public.guard_sensitive_changes();
create trigger guard_projects before update on public.research_projects for each row execute function public.guard_sensitive_changes();

-- Storage: private bucket, no direct client access (server issues signed URLs after has_perm + logging)
insert into storage.buckets (id, name, public) values ('project-files','project-files', false)
on conflict (id) do update set public = false;
