begin;
create table pods(id text primary key,name text not null,lead text not null,active boolean not null);
create table employees(id text primary key,name text not null,pod text references pods deferrable initially deferred,weekdays int[] not null,"preferredOff" int check("preferredOff" between 0 and 6),"maxHours" numeric check("maxHours">0),"weeklyHours" numeric check("weeklyHours">0),"shiftStart" int,"shiftEnd" int,active boolean not null,check("shiftEnd">"shiftStart"));
alter table pods add foreign key(lead) references employees deferrable initially deferred;
create table processes(id text primary key,name text not null,active boolean not null);
create table qualifications(employee text references employees deferrable initially deferred,process text references processes deferrable initially deferred,primary key(employee,process));
create table brands(id text primary key,name text not null,pod text references pods deferrable initially deferred,weekdays int[] not null,"holidaysOff" boolean not null,active boolean not null);
create table assignments(id text primary key,employee text references employees deferrable initially deferred,brand text references brands deferrable initially deferred,process text references processes deferrable initially deferred,"primary" boolean,"from" date,"to" date,active boolean,check("to">="from"));
create index assignments_lookup on assignments(brand,process,employee);
create table rules(id text primary key,brand text references brands deferrable initially deferred,process text references processes deferrable initially deferred,start int,"end" int,minimum int check(minimum>=0),weekdays int[],date date,active boolean,check("end">start));
create table absences(id text primary key,employee text references employees deferrable initially deferred,date date,kind text check(kind in ('Leave','Unavailable','Comp-off')),active boolean);
create index absence_lookup on absences(employee,date);
create table holidays(id text primary key,name text,date date,active boolean);
create table overrides(id text primary key,brand text references brands deferrable initially deferred,date date,open boolean,active boolean);
create table duties(date date,employee text references employees deferrable initially deferred,brand text references brands deferrable initially deferred,process text references processes deferrable initially deferred,start int,"end" int,primary key(date,employee,brand,process,start));
create table profiles(user_id uuid primary key references auth.users on delete cascade,employee_id text not null references employees deferrable initially deferred,role text not null check(role in ('Operations Manager','Pod Lead','Employee')));
create table workspace(id int primary key check(id=1),state jsonb not null);
create table roster_versions(
 revision int primary key check(revision>0),
 month date not null check(extract(day from month)=1),
 status text not null check(status in ('Draft','Approved','Published')),
 recorded_at timestamptz not null default now()
);
create table pod_reviews(
 revision int references roster_versions,
 pod text references pods deferrable initially deferred,
 lead text references employees deferrable initially deferred,
 primary key(revision,pod)
);
create table audit_events(
 revision int primary key references roster_versions,
 description text not null
);
create function save_workspace(expected int,payload jsonb) returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare rev int; t text;
begin
 perform pg_advisory_xact_lock(818711);
 select (state->>'revision')::int into rev from workspace where id=1;
 if coalesce(rev,0)<>expected or (payload->>'revision')::int<>expected+1 then raise exception 'Stale revision'; end if;
 delete from pod_reviews; delete from duties; delete from qualifications;
 foreach t in array array['assignments','absences','rules','overrides','holidays','brands','employees','pods','processes'] loop
 execute format('delete from %I',t);
 execute format('insert into %I select * from jsonb_populate_recordset(null::%I,$1)',t,t) using (case when t='rules' then (select coalesce(jsonb_agg(case when x->>'date'='' then x-'date' else x end),'[]') from jsonb_array_elements(payload->'data'->t)x) else payload->'data'->t end);
 end loop;
 insert into qualifications select e->>'id',skill from jsonb_array_elements(payload->'data'->'employees')e cross join lateral jsonb_array_elements_text(e->'skills') as skills(skill);
 insert into duties select * from jsonb_populate_recordset(null::duties,payload->'jobs');
 insert into roster_versions(revision,month,status) values(expected+1,((payload->>'month')||'-01')::date,payload->>'status');
 insert into pod_reviews select expected+1,p.id,p.lead from jsonb_array_elements_text(payload->'reviews') as reviewed(id) join pods p on p.id=reviewed.id;
 insert into audit_events values(expected+1,payload->'audit'->>0);
 insert into workspace values(1,payload) on conflict(id) do update set state=excluded.state;
end $$;
revoke all on function save_workspace(int,jsonb) from public,anon,authenticated;
grant execute on function save_workspace(int,jsonb) to service_role;
do $$declare t text;begin foreach t in array array['roster_versions','pod_reviews','audit_events','workspace','profiles','duties','qualifications','employees','brands','pods','processes','rules','assignments','absences','holidays','overrides'] loop execute format('alter table %I enable row level security',t);execute format('revoke all on %I from anon,authenticated',t);execute format('grant all on %I to service_role',t);end loop;end$$;
commit;
