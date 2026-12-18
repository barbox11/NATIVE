-- ============================================================
-- NATIVE · Fase 2 — «Eliminar mi cuenta» (Ley 1581, art. 9)
-- 1) Políticas de borrado que faltaban para que cada persona
--    pueda borrar sus propias filas desde el navegador.
-- 2) Función de supresión TOTAL: borra foto, datos y el
--    registro de autenticación en una sola transacción.
-- Idempotente: se puede aplicar varias veces sin romper nada.
-- ============================================================

-- ---------- 1) Políticas de DELETE que faltaban ----------

drop policy if exists "perfiles_borra_propia" on public.perfiles;
create policy "perfiles_borra_propia" on public.perfiles for delete
  using (id = auth.uid());
comment on policy "perfiles_borra_propia" on public.perfiles is
  'Cada persona puede borrar su propio perfil';

drop policy if exists "consentimientos_borra_propio" on public.consentimientos;
create policy "consentimientos_borra_propio" on public.consentimientos for delete
  using (usuario_id = auth.uid());
comment on policy "consentimientos_borra_propio" on public.consentimientos is
  'Cada persona puede borrar sus autorizaciones de tratamiento de datos';

drop policy if exists "guias_borra_propia" on public.guias;
create policy "guias_borra_propia" on public.guias for delete
  using (usuario_id = auth.uid());
comment on policy "guias_borra_propia" on public.guias is
  'Cada persona puede borrar su propia ficha de guía';

drop policy if exists "retos_reclamados_borra_propio" on public.retos_reclamados;
create policy "retos_reclamados_borra_propio" on public.retos_reclamados for delete
  using (usuario_id = auth.uid());
comment on policy "retos_reclamados_borra_propio" on public.retos_reclamados is
  'Cada persona puede borrar sus propios retos reclamados';

drop policy if exists "eventos_metricas_borra_propio" on public.eventos_metricas;
create policy "eventos_metricas_borra_propio" on public.eventos_metricas for delete
  using (usuario_id = auth.uid());
comment on policy "eventos_metricas_borra_propio" on public.eventos_metricas is
  'Cada persona puede borrar sus propios eventos de métricas';

drop policy if exists "denuncias_borra_propia" on public.denuncias;
create policy "denuncias_borra_propia" on public.denuncias for delete
  using (denunciante_id = auth.uid());
comment on policy "denuncias_borra_propia" on public.denuncias is
  'Cada persona puede borrar las denuncias que ella misma presentó';

-- ---------- 2) Supresión total en una sola transacción ----------

create or replace function public.eliminar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = public, storage, auth
as $$
declare
  v_id uuid := auth.uid();
begin
  if v_id is null then
    raise exception 'inicia_sesion' using hint = 'Inicia sesión para eliminar tu cuenta.';
  end if;

  -- 2.1 Foto de perfil en Storage (best effort: no debe frenar el resto)
  begin
    delete from storage.objects
      where bucket_id = 'avatars'
        and (storage.foldername(name))[1] = v_id::text;
  exception when others then
    null;
  end;

  -- 2.2 Filas que NO caen en cascada desde perfiles (son `on delete set null`)
  delete from public.eventos_metricas where usuario_id = v_id;
  delete from public.denuncias        where denunciante_id = v_id;

  -- 2.3 El registro de autenticación: al borrarlo, todo lo demás
  --     (perfiles, entradas, comentarios, guardados, notas,
  --      notificaciones, consentimientos, seguimientos…) cae en cascada.
  delete from auth.users where id = v_id;
end;
$$;

comment on function public.eliminar_mi_cuenta() is
  'Supresión total de la cuenta: borra la foto, los datos personales y el registro de autenticación (Ley 1581 de 2012, art. 9)';

revoke execute on function public.eliminar_mi_cuenta() from public, anon;
grant  execute on function public.eliminar_mi_cuenta() to authenticated;
