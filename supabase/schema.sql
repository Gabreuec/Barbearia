-- Rode no SQL Editor do Supabase.
create table agendas (
  day date primary key,
  open boolean not null default true,
  created_at timestamptz default now()
);
create table slots (
  id uuid primary key default gen_random_uuid(),
  day date not null references agendas(day) on delete cascade,
  time time not null,
  state text not null default 'free' check (state in ('free','taken','blocked')),
  unique (day, time)
);
-- nomes ficam aqui: só o admin enxerga
create table bookings (
  slot_id uuid primary key references slots(id) on delete cascade,
  client_name text not null check (char_length(client_name) between 2 and 60),
  created_at timestamptz default now()
);

alter table agendas enable row level security;
alter table slots enable row level security;
alter table bookings enable row level security;

create policy "public read agendas" on agendas for select using (true);
create policy "public read slots" on slots for select using (true);
create policy "admin all agendas" on agendas for all to authenticated using (true) with check (true);
create policy "admin all slots" on slots for all to authenticated using (true) with check (true);
create policy "admin all bookings" on bookings for all to authenticated using (true) with check (true);

-- Reserva atômica: trava a linha do horário, impede duplicidade
create or replace function book_slot(p_slot uuid, p_name text)
returns boolean language plpgsql security definer set search_path = public as $$
declare s slots; a agendas; n text := btrim(p_name);
begin
  if char_length(n) < 2 or char_length(n) > 60 then raise exception 'Nome inválido'; end if;
  select * into s from slots where id = p_slot for update;
  if not found then raise exception 'Horário não existe'; end if;
  select * into a from agendas where day = s.day;
  if not a.open then raise exception 'Agenda encerrada'; end if;
  if s.state <> 'free' then return false; end if;
  update slots set state = 'taken' where id = p_slot;
  insert into bookings(slot_id, client_name) values (p_slot, n);
  return true;
end $$;
grant execute on function book_slot(uuid, text) to anon, authenticated;

create or replace function cancel_booking(p_slot uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.role() <> 'authenticated' then raise exception 'Não autorizado'; end if;
  delete from bookings where slot_id = p_slot;
  update slots set state = 'free' where id = p_slot;
end $$;

create or replace function move_booking(p_from uuid, p_to uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.role() <> 'authenticated' then raise exception 'Não autorizado'; end if;
  perform 1 from slots where id in (p_from, p_to) order by id for update;
  if (select state from slots where id = p_to) <> 'free' then raise exception 'Destino ocupado'; end if;
  update bookings set slot_id = p_to where slot_id = p_from;
  update slots set state = 'free' where id = p_from;
  update slots set state = 'taken' where id = p_to;
end $$;
revoke execute on function cancel_booking(uuid), move_booking(uuid, uuid) from anon;

alter publication supabase_realtime add table slots, agendas;
-- Auth > Providers > Email: desative "Allow new users to sign up" e crie 1 usuário (o barbeiro).
