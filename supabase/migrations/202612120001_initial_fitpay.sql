create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id),
  phone text,
  address text,
  currency text not null default 'UZS',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gym_memberships (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  membership_role text not null default 'admin' check (membership_role in ('admin','owner')),
  created_at timestamptz not null default now(),
  unique(gym_id, user_id)
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  name text not null,
  address text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(gym_id, id)
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  full_name text not null,
  phone text,
  email text,
  notes text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  name text not null,
  duration_days integer not null check (duration_days > 0),
  price numeric(14,2) not null check (price >= 0),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  member_id uuid not null references public.members(id) on delete restrict,
  plan_id uuid not null references public.membership_plans(id) on delete restrict,
  start_date date not null,
  end_date date not null,
  total_price numeric(14,2) not null check (total_price >= 0),
  status text not null default 'pending' check (status in ('active','expired','pending','cancelled')),
  created_at timestamptz not null default now(),
  constraint subscription_dates_valid check (end_date >= start_date)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  member_id uuid not null references public.members(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete restrict,
  amount numeric(14,2) not null check (amount >= 0),
  payment_method text not null check (payment_method in ('cash','card','bank_transfer','other')),
  payment_date timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','successful','cancelled','refunded')),
  notes text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  unique(gym_id, idempotency_key)
);

create table if not exists public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  gym_id uuid not null references public.gyms(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  reason text,
  refunded_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  member_id uuid not null references public.members(id) on delete restrict,
  check_in_at timestamptz not null default now(),
  check_out_at timestamptz,
  created_at timestamptz not null default now(),
  constraint valid_attendance_period check (check_out_at is null or check_out_at >= check_in_at),
  unique(member_id, check_in_at)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  branch_id uuid references public.branches(id) on delete restrict,
  category text not null check (category in ('rent','electricity','water','equipment','maintenance','salaries','cleaning','marketing','other')),
  description text,
  amount numeric(14,2) not null check (amount >= 0),
  expense_date date not null,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete restrict,
  title text not null,
  message text not null,
  type text not null,
  is_read boolean not null default false,
  dedupe_key text,
  created_at timestamptz not null default now(),
  unique(gym_id, dedupe_key)
);

create index idx_gym_memberships_user on public.gym_memberships(user_id);
create index idx_branches_gym on public.branches(gym_id);
create index idx_members_gym_branch on public.members(gym_id, branch_id);
create index idx_subscriptions_member_dates on public.subscriptions(member_id, start_date, end_date);
create index idx_payments_gym_date on public.payments(gym_id, payment_date);
create index idx_attendance_member_checkin on public.attendance(member_id, check_in_at desc);
create index idx_expenses_gym_date on public.expenses(gym_id, expense_date);

create or replace function public.is_gym_admin(gym_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.gym_memberships gm
    where gm.gym_id = is_gym_admin.gym_id and gm.user_id = auth.uid()
  );
$$;

alter table public.profiles enable row level security;
alter table public.gyms enable row level security;
alter table public.gym_memberships enable row level security;
alter table public.branches enable row level security;
alter table public.members enable row level security;
alter table public.membership_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.payment_refunds enable row level security;
alter table public.attendance enable row level security;
alter table public.expenses enable row level security;
alter table public.notifications enable row level security;

create policy "profiles own row" on public.profiles for all
  using (id = auth.uid()) with check (id = auth.uid());

create policy "gym admins select own gyms" on public.gyms for select using (public.is_gym_admin(id));
create policy "gym owners update own gyms" on public.gyms for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "gym owners insert gyms" on public.gyms for insert with check (owner_id = auth.uid());

create policy "gym memberships visible to gym admins" on public.gym_memberships for select using (public.is_gym_admin(gym_id));
create policy "gym owners manage memberships" on public.gym_memberships for all using (
  exists (select 1 from public.gyms g where g.id = gym_id and g.owner_id = auth.uid())
) with check (
  exists (select 1 from public.gyms g where g.id = gym_id and g.owner_id = auth.uid())
);

create policy "branches tenant access" on public.branches for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));
create policy "members tenant access" on public.members for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));
create policy "plans tenant access" on public.membership_plans for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));
create policy "subscriptions tenant access" on public.subscriptions for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));
create policy "payments tenant access" on public.payments for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));
create policy "refunds tenant access" on public.payment_refunds for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));
create policy "attendance tenant access" on public.attendance for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));
create policy "expenses tenant access" on public.expenses for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));
create policy "notifications tenant access" on public.notifications for all using (public.is_gym_admin(gym_id)) with check (public.is_gym_admin(gym_id));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.email,''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
