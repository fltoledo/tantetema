-- Estadísticas de partidas para el contador del home.
-- Correrlo una vez en Supabase → SQL Editor. Se puede volver a correr sin romper nada.
--
-- Una fila por partida, sin datos personales. La tabla no se lee ni se escribe directo:
-- el juego usa las funciones registrar_partida() y estadisticas(), que acotan los valores.

create table if not exists public.partidas (
  id uuid primary key,
  empezada timestamptz not null default now(),
  actualizada timestamptz not null default now(),
  modo text not null check (modo in ('sim', 'turn')),
  equipos int not null check (equipos between 1 and 8),
  canciones int not null check (canciones between 0 and 500)
);

alter table public.partidas enable row level security;
-- Sin políticas: con la publishable key no se puede leer ni escribir la tabla directo.

-- El celu del moderador la llama cada vez que revela una canción, con el mismo id
-- durante toda la partida. Reintentos o "seguir jugando" actualizan la misma fila.
create or replace function public.registrar_partida(p_id uuid, p_modo text, p_equipos int, p_canciones int)
returns void
language sql
security definer
set search_path = public
as $$
  insert into partidas (id, modo, equipos, canciones)
  values (p_id, p_modo, least(greatest(p_equipos, 1), 8), least(greatest(p_canciones, 0), 500))
  on conflict (id) do update
    set canciones = greatest(partidas.canciones, excluded.canciones),
        equipos = excluded.equipos,
        actualizada = now();
$$;

-- Totales para el home (y para el workflow que mantiene activo el proyecto).
create or replace function public.estadisticas()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object('partidas', count(*), 'canciones', coalesce(sum(canciones), 0))
  from partidas;
$$;

revoke all on function public.registrar_partida(uuid, text, int, int) from public;
revoke all on function public.estadisticas() from public;
grant execute on function public.registrar_partida(uuid, text, int, int) to anon, authenticated;
grant execute on function public.estadisticas() to anon, authenticated;
