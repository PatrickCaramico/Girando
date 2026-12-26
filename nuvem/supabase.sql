-- Vem Girar! — nuvem opcional para sincronizar aparelhos e compartilhar roletas.
-- Cole tudo no SQL Editor do seu projeto Supabase e clique em Run. Pode rodar de novo sem perder dados.
--
-- Como a proteção funciona:
--   * As tabelas ficam no schema "privado", que a API não publica, com RLS ligada e nenhuma política: ninguém lê nem grava direto.
--   * O site só consegue chamar as funções vg_* abaixo, e cada uma confere quem está chamando (auth.uid()).
--   * Por isso a chave pública pode ficar no site. A chave secreta (sb_secret_... ou service_role) nunca deve sair do painel.

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

-- Um espaço guarda registros. "cofre" = as roletas de uma pessoa, em todos os aparelhos dela. "roleta" = uma roleta compartilhada.
create table if not exists privado.espacos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('cofre', 'roleta')),
  contador bigint not null default 0,
  criado_em timestamptz not null default now()
);
create table if not exists privado.aparelhos (
  usuario uuid primary key references auth.users on delete cascade,
  cofre uuid not null references privado.espacos on delete cascade,
  nome text not null,
  visto timestamptz not null default now()
);
create index if not exists aparelhos_cofre on privado.aparelhos (cofre);
create table if not exists privado.acessos (
  roleta uuid not null references privado.espacos on delete cascade,
  cofre uuid not null references privado.espacos on delete cascade,
  pessoa uuid not null default gen_random_uuid(),
  nome text not null,
  papel text not null check (papel in ('dono', 'membro', 'visita')),
  expira timestamptz,
  desde timestamptz not null default now(),
  primary key (roleta, cofre)
);
create index if not exists acessos_cofre on privado.acessos (cofre);
create table if not exists privado.codigos (
  hash bytea primary key,
  espaco uuid not null references privado.espacos on delete cascade,
  papel text not null check (papel in ('aparelho', 'membro', 'visita')),
  usos int not null,
  expira timestamptz not null
);
create table if not exists privado.registros (
  espaco uuid not null references privado.espacos on delete cascade,
  chave text not null,
  dados jsonb,
  mudou timestamptz not null,
  apagado boolean not null default false,
  versao bigint not null,
  primary key (espaco, chave)
);
create index if not exists registros_versao on privado.registros (espaco, versao);

alter table privado.espacos enable row level security;
alter table privado.aparelhos enable row level security;
alter table privado.acessos enable row level security;
alter table privado.codigos enable row level security;
alter table privado.registros enable row level security;
revoke all on all tables in schema privado from public, anon, authenticated;

create or replace function privado.nome_limpo(p_nome text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(left(btrim(regexp_replace(coalesce(p_nome, ''), '[[:cntrl:]]', '', 'g')), 30), ''), 'Alguém');
$$;

create or replace function privado.meu_cofre() returns uuid
language sql stable security definer set search_path = '' as $$
  select cofre from privado.aparelhos where usuario = auth.uid();
$$;

-- O papel de quem chama naquele espaço, ou nulo se não tem acesso.
create or replace function privado.papel(p_espaco uuid) returns text
language sql stable security definer set search_path = '' as $$
  select 'dono' from privado.aparelhos where usuario = auth.uid() and cofre = p_espaco
  union all
  select a.papel from privado.acessos a
   where a.roleta = p_espaco and a.cofre = privado.meu_cofre() and (a.expira is null or a.expira > now())
  limit 1;
$$;

-- Apaga cofres sem aparelho e roletas sem ninguém.
create or replace function privado.varrer(p_cofre uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_roletas uuid[];
begin
  if exists (select 1 from privado.aparelhos where cofre = p_cofre) then return; end if;
  select array_agg(roleta) into v_roletas from privado.acessos where cofre = p_cofre;
  delete from privado.espacos where id = p_cofre and tipo = 'cofre';
  perform privado.herdar(x) from unnest(coalesce(v_roletas, '{}'::uuid[])) as x;
end $$;

-- Roleta que ficou sem dono passa para o membro mais antigo; sem membro nenhum, é apagada.
create or replace function privado.herdar(p_roleta uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from privado.acessos where roleta = p_roleta and papel = 'dono') then return; end if;
  update privado.acessos set papel = 'dono'
   where roleta = p_roleta and cofre = (select cofre from privado.acessos where roleta = p_roleta and papel = 'membro' order by desde limit 1);
  if not found then delete from privado.espacos where id = p_roleta and tipo = 'roleta'; end if;
end $$;

-- Põe este aparelho na nuvem, com um cofre próprio se ainda não tiver.
create or replace function public.vg_iniciar(p_nome text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_cofre uuid := privado.meu_cofre();
begin
  if auth.uid() is null then raise exception 'sem_acesso'; end if;
  if v_cofre is null then
    insert into privado.espacos (tipo) values ('cofre') returning id into v_cofre;
    insert into privado.aparelhos (usuario, cofre, nome) values (auth.uid(), v_cofre, privado.nome_limpo(p_nome));
  else
    update privado.aparelhos set nome = privado.nome_limpo(p_nome), visto = now() where usuario = auth.uid();
  end if;
  return jsonb_build_object('cofre', v_cofre, 'agora', now());
end $$;

-- Cria um código de uso limitado. Só o hash fica guardado.
create or replace function public.vg_codigo(p_papel text, p_roleta uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_espaco uuid;
  v_codigo text;
  v_expira timestamptz;
  v_usos int;
begin
  delete from privado.codigos where expira < now();
  if p_papel = 'aparelho' then
    v_espaco := privado.meu_cofre();
    v_codigo := upper(left(replace(gen_random_uuid()::text, '-', ''), 10)); -- 40 bits, dez minutos, um uso
    v_expira := now() + interval '10 minutes';
    v_usos := 1;
  elsif p_papel in ('membro', 'visita') then
    if coalesce(privado.papel(p_roleta), 'visita') = 'visita' then raise exception 'sem_acesso'; end if;
    v_espaco := p_roleta;
    v_codigo := upper(left(replace(gen_random_uuid()::text, '-', ''), 12) || left(replace(gen_random_uuid()::text, '-', ''), 12));
    v_expira := now() + case when p_papel = 'membro' then interval '7 days' else interval '12 hours' end;
    v_usos := case when p_papel = 'membro' then 5 else 10 end;
  end if;
  if v_espaco is null then raise exception 'sem_acesso'; end if;
  if (select count(*) from privado.codigos where espaco = v_espaco) >= 30 then raise exception 'limite'; end if;
  insert into privado.codigos (hash, espaco, papel, usos, expira) values (sha256(convert_to(v_codigo, 'UTF8')), v_espaco, p_papel, v_usos, v_expira);
  return jsonb_build_object('codigo', v_codigo, 'expira', v_expira);
end $$;

create or replace function public.vg_usar(p_codigo text, p_nome text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_c privado.codigos;
  v_meu uuid;
  v_a privado.acessos;
begin
  perform public.vg_iniciar(p_nome);
  v_meu := privado.meu_cofre();
  update privado.codigos set usos = usos - 1
   where hash = sha256(convert_to(upper(btrim(coalesce(p_codigo, ''))), 'UTF8')) and expira > now() and usos > 0
   returning * into v_c;
  if v_c.hash is null then raise exception 'codigo_invalido'; end if;

  if v_c.papel = 'aparelho' then
    if v_c.espaco <> v_meu then
      update privado.aparelhos set cofre = v_c.espaco where usuario = auth.uid();
      -- As roletas compartilhadas do cofre antigo vêm junto quando ninguém mais o usa.
      if not exists (select 1 from privado.aparelhos where cofre = v_meu) then
        update privado.acessos a set cofre = v_c.espaco
         where a.cofre = v_meu and not exists (select 1 from privado.acessos b where b.roleta = a.roleta and b.cofre = v_c.espaco);
      end if;
      perform privado.varrer(v_meu);
    end if;
    return jsonb_build_object('tipo', 'cofre', 'espaco', v_c.espaco, 'agora', now());
  end if;

  if not exists (select 1 from privado.acessos where roleta = v_c.espaco and cofre = v_meu)
     and (select count(*) from privado.acessos where roleta = v_c.espaco and (expira is null or expira > now())) >= 12 then
    raise exception 'limite';
  end if;
  insert into privado.acessos as a (roleta, cofre, nome, papel, expira)
  values (v_c.espaco, v_meu, privado.nome_limpo(p_nome), v_c.papel, case when v_c.papel = 'visita' then now() + interval '12 hours' end)
  on conflict (roleta, cofre) do update set -- um convite nunca rebaixa quem já é membro
    papel = case when a.papel = 'visita' then excluded.papel else a.papel end,
    expira = case when a.papel = 'visita' then excluded.expira else a.expira end
  returning * into v_a;
  return jsonb_build_object('tipo', 'roleta', 'espaco', v_c.espaco, 'pessoa', v_a.pessoa, 'nome', v_a.nome, 'papel', v_a.papel, 'expira', v_a.expira, 'agora', now());
end $$;

create or replace function public.vg_aparelhos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', usuario, 'nome', nome, 'visto', visto, 'eu', usuario = auth.uid()) order by visto desc), '[]'::jsonb)
    from privado.aparelhos where cofre = privado.meu_cofre();
$$;

create or replace function public.vg_desligar(p_aparelho uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_cofre uuid := privado.meu_cofre();
begin
  delete from privado.aparelhos where usuario = p_aparelho and cofre = v_cofre;
  if not found then raise exception 'sem_acesso'; end if;
  perform privado.varrer(v_cofre);
end $$;

create or replace function public.vg_roleta_criar(p_nome text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_cofre uuid := privado.meu_cofre();
  v_id uuid;
  v_pessoa uuid;
begin
  if v_cofre is null then raise exception 'sem_acesso'; end if;
  if (select count(*) from privado.acessos where cofre = v_cofre) >= 24 then raise exception 'limite'; end if;
  insert into privado.espacos (tipo) values ('roleta') returning id into v_id;
  insert into privado.acessos (roleta, cofre, nome, papel) values (v_id, v_cofre, privado.nome_limpo(p_nome), 'dono') returning pessoa into v_pessoa;
  return jsonb_build_object('espaco', v_id, 'pessoa', v_pessoa, 'nome', privado.nome_limpo(p_nome), 'papel', 'dono');
end $$;

create or replace function public.vg_pessoas(p_roleta uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if privado.papel(p_roleta) is null then raise exception 'sem_acesso'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', pessoa, 'nome', nome, 'papel', papel, 'eu', cofre = privado.meu_cofre()) order by desde), '[]'::jsonb)
            from privado.acessos where roleta = p_roleta and (expira is null or expira > now()));
end $$;

-- Sem p_pessoa, quem chama sai. Com p_pessoa, o dono tira alguém.
create or replace function public.vg_sair(p_roleta uuid, p_pessoa uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_pessoa is null then
    delete from privado.acessos where roleta = p_roleta and cofre = privado.meu_cofre();
  else
    if privado.papel(p_roleta) is distinct from 'dono' then raise exception 'sem_acesso'; end if;
    delete from privado.acessos where roleta = p_roleta and pessoa = p_pessoa;
  end if;
  perform privado.herdar(p_roleta);
end $$;

create or replace function public.vg_roleta_apagar(p_roleta uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from privado.espacos where id = p_roleta and tipo = 'roleta') or privado.papel(p_roleta) is distinct from 'dono' then raise exception 'sem_acesso'; end if;
  delete from privado.espacos where id = p_roleta;
end $$;

create or replace function public.vg_ler(p_espaco uuid, p_desde bigint default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if privado.papel(p_espaco) is null then raise exception 'sem_acesso'; end if;
  update privado.aparelhos set visto = now() where usuario = auth.uid() and visto < now() - interval '5 minutes';
  return jsonb_build_object('agora', now(), 'registros', (
    select coalesce(jsonb_agg(jsonb_build_object('chave', r.chave, 'dados', r.dados, 'mudou', r.mudou, 'apagado', r.apagado, 'versao', r.versao) order by r.versao), '[]'::jsonb)
      from (select * from privado.registros where espaco = p_espaco and versao > p_desde order by versao limit 500) r));
end $$;

-- Grava só o que partiu da versão atual de cada registro ("base"). O que não partiu volta com o conteúdo atual, para o aparelho resolver.
create or replace function public.vg_gravar(p_espaco uuid, p_registros jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := privado.papel(p_espaco);
  v_pessoa text;
  v_contador bigint;
  v_total int;
  v_r jsonb;
  v_a privado.registros;
  v_chave text;
  v_apagado boolean;
  v_saida jsonb := '[]'::jsonb;
begin
  if v_papel is null then raise exception 'sem_acesso'; end if;
  if jsonb_typeof(p_registros) is distinct from 'array' or jsonb_array_length(p_registros) > 200 then raise exception 'pedido_invalido'; end if;
  select pessoa::text into v_pessoa from privado.acessos where roleta = p_espaco and cofre = privado.meu_cofre();
  -- A trava faz as versões saírem em ordem: quem lê "depois da 10" nunca perde a 9.
  select contador into v_contador from privado.espacos where id = p_espaco for update;
  select count(*) into v_total from privado.registros where espaco = p_espaco;
  for v_r in select value from jsonb_array_elements(p_registros) loop
    v_chave := v_r ->> 'chave';
    v_apagado := coalesce((v_r ->> 'apagado')::boolean, false);
    if v_chave is null or length(v_chave) not between 1 and 160 or octet_length(coalesce((v_r -> 'dados')::text, '')) > 100000 then raise exception 'pedido_invalido'; end if;
    -- Nota e voto são de cada um, e a visita só vota.
    if v_pessoa is not null and v_chave ~ '^(nota|voto):' and split_part(v_chave, ':', -1) <> v_pessoa then raise exception 'sem_acesso'; end if;
    if v_papel = 'visita' and v_chave !~ '^voto:' then raise exception 'sem_acesso'; end if;

    select * into v_a from privado.registros where espaco = p_espaco and chave = v_chave;
    if coalesce(v_a.versao, 0) <> coalesce((v_r ->> 'base')::bigint, 0) then
      v_saida := v_saida || jsonb_build_array(jsonb_build_object('chave', v_chave, 'ok', false, 'atual',
        case when v_a.versao is null then null else jsonb_build_object('chave', v_a.chave, 'dados', v_a.dados, 'mudou', v_a.mudou, 'apagado', v_a.apagado, 'versao', v_a.versao) end));
      continue;
    end if;
    if v_a.versao is null then
      v_total := v_total + 1;
      if v_total > 12000 then raise exception 'limite'; end if;
    end if;
    v_contador := v_contador + 1;
    insert into privado.registros (espaco, chave, dados, mudou, apagado, versao)
    values (p_espaco, v_chave, case when v_apagado then null else v_r -> 'dados' end, least(coalesce((v_r ->> 'mudou')::timestamptz, now()), now()), v_apagado, v_contador)
    on conflict (espaco, chave) do update set dados = excluded.dados, mudou = excluded.mudou, apagado = excluded.apagado, versao = excluded.versao;
    v_saida := v_saida || jsonb_build_array(jsonb_build_object('chave', v_chave, 'ok', true, 'versao', v_contador));
  end loop;
  update privado.espacos set contador = v_contador where id = p_espaco;
  return jsonb_build_object('agora', now(), 'resultado', v_saida);
end $$;

-- Apaga tudo desta pessoa na nuvem: o cofre, as roletas de que ela é dona, os acessos e os usuários anônimos dos aparelhos.
create or replace function public.vg_apagar_tudo() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_cofre uuid := privado.meu_cofre();
  v_usuarios uuid[];
begin
  if v_cofre is null then raise exception 'sem_acesso'; end if;
  select array_agg(usuario) into v_usuarios from privado.aparelhos where cofre = v_cofre;
  delete from privado.espacos where id in (select roleta from privado.acessos where cofre = v_cofre and papel = 'dono');
  delete from privado.espacos where id = v_cofre;
  delete from auth.users where id = any (v_usuarios) and is_anonymous;
end $$;

-- Só quem entrou (mesmo anônimo) chama as funções, e só estas.
revoke all on all functions in schema privado from public, anon, authenticated;
do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as nome from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'vg\_%' loop
    execute format('revoke all on function %s from public, anon', f.nome);
    execute format('grant execute on function %s to authenticated', f.nome);
  end loop;
end $$;
notify pgrst, 'reload schema';
