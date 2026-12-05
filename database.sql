-- =====================================================================
-- Advanced Task Manager - database schema (Supabase / PostgreSQL)
-- Run this whole file once in: Supabase Dashboard -> SQL Editor -> New query
-- Use a SEPARATE demonstration project, not the database of Assignment 1.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

-- Parent table: one category can contain many tasks.
create table if not exists public.categories (
    id   bigint generated always as identity primary key,
    name text   not null check (length(trim(name)) > 0)
);

-- Child table: every task belongs to exactly one category.
create table if not exists public.tasks (
    id          bigint  generated always as identity primary key,
    title       text    not null check (length(trim(title)) > 0),
    description text,
    completed   boolean not null default false,
    category_id bigint  not null
                references public.categories (id)   -- foreign key (one-to-many)
                on update cascade
                on delete restrict                    -- a category with tasks cannot be deleted
);

-- Index on the foreign key column: makes filtering by category fast.
create index if not exists tasks_category_id_idx on public.tasks (category_id);

-- ---------------------------------------------------------------------
-- 2. Example data
-- ---------------------------------------------------------------------

insert into public.categories (name) values
    ('University'),
    ('Work'),
    ('Personal');

insert into public.tasks (title, description, completed, category_id) values
    ('Finish Team Project assignment', 'Advanced Task Manager with Supabase', false,
        (select id from public.categories where name = 'University')),
    ('Prepare for oral assessment', 'Primary keys, foreign keys, REST API', false,
        (select id from public.categories where name = 'University')),
    ('Send weekly report', null, true,
        (select id from public.categories where name = 'Work')),
    ('Buy groceries', 'Milk, bread, eggs', false,
        (select id from public.categories where name = 'Personal'));

-- ---------------------------------------------------------------------
-- 3. Row Level Security (RLS)
-- This is a public demonstration app without login, so the "anon" role
-- (the public key used by the browser) may read and change the demo data.
-- Categories can be read and created, but not updated or deleted.
-- ---------------------------------------------------------------------

alter table public.categories enable row level security;
alter table public.tasks      enable row level security;

grant select, insert                 on public.categories to anon;
grant select, insert, update, delete on public.tasks      to anon;

-- categories
create policy "Public can read categories"
    on public.categories for select to anon using (true);

create policy "Public can create categories"
    on public.categories for insert to anon with check (true);

-- tasks
create policy "Public can read tasks"
    on public.tasks for select to anon using (true);

create policy "Public can create tasks"
    on public.tasks for insert to anon with check (true);

create policy "Public can update tasks"
    on public.tasks for update to anon using (true) with check (true);

create policy "Public can delete tasks"
    on public.tasks for delete to anon using (true);

-- ---------------------------------------------------------------------
-- 4. Useful queries for the oral assessment
-- ---------------------------------------------------------------------
-- Tasks with their category names (JOIN):
--   select t.id, t.title, t.completed, c.name as category
--   from public.tasks t
--   join public.categories c on c.id = t.category_id
--   order by t.id;
--
-- Incomplete tasks in the University category:
--   select t.* from public.tasks t
--   join public.categories c on c.id = t.category_id
--   where c.name = 'University' and t.completed = false;
--
-- Number of tasks in each category (also categories with 0 tasks):
--   select c.name, count(t.id) as task_count
--   from public.categories c
--   left join public.tasks t on t.category_id = c.id
--   group by c.name
--   order by c.name;
