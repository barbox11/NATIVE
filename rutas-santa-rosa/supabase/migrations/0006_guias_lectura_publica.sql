-- 0006 · lectura pública de guías avaladas
--
-- La recomendación de guías/empresas en rutas de nivel medio y medio alto
-- (componente GuiaParaEstaRuta) necesita que cualquiera pueda ver quién tiene
-- el aval vigente. Sin esta política solo el propio guía y la moderación ven
-- su fila, y el bloque mostraría siempre el estado vacío.
--
-- Se conserva la lectura propia (incluida la solicitud pendiente) y la de la
-- moderación; solo se abre el catálogo de avalados.
--
-- Nota: PLAN-PENDIENTES-V1 reservaba el 0006 para 0006_reglas_negocio.sql
-- (T3) → ese script pasa a numeración 0007.

drop policy if exists "guias_lectura" on public.guias;
create policy "guias_lectura" on public.guias for select
  using (
    estado = 'avalado'
    or usuario_id = auth.uid()
    or public.es_moderador(auth.uid())
  );

comment on policy "guias_lectura" on public.guias is
  'Cualquiera ve los guías/empresas con aval vigente; cada quien ve la suya (cualquier estado); la moderación ve todo.';
