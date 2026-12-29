<script setup lang="ts">
import { usePageMeta } from '@/composables/usePageMeta'
import SocialShell from '@/components/social/SocialShell.vue'

usePageMeta(() => ({
  title: 'Política de Tratamiento de Datos',
  description:
    'Política de tratamiento de datos personales de NATIVE conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013 (hábeas data, Colombia).',
}))

const version = '1.0 · 15 de diciembre de 2026'
</script>

<template>
  <SocialShell>
    <header class="s-page-head">
      <div class="s-page-head__row">
        <h1>Política de Tratamiento de Datos.</h1>
        <span class="s-stamp">Ley 1581<br />de 2012<br />Colombia</span>
      </div>
      <p class="s-page-head__lede">
        En NATIVE tratamos tus datos personales con tu autorización previa, expresa e
        informada. Aquí está todo lo que guardamos, para qué, y cómo ejercer tus derechos.
      </p>
    </header>

    <article class="doc">
      <section aria-labelledby="pt-responsable">
        <h2 id="pt-responsable">1. Responsable del tratamiento</h2>
        <dl class="doc-dl">
          <div>
            <dt>Identificación</dt>
            <dd>NATIVE — proyecto de guía de rutas y comunidad de Santa Rosa de Cabal</dd>
          </div>
          <div>
            <dt>Domicilio</dt>
            <dd>Santa Rosa de Cabal, Risaralda, Colombia</dd>
          </div>
          <div>
            <dt>Correo para consultas y reclamos</dt>
            <dd>contacto@native.com</dd>
          </div>
          <div>
            <dt>Área responsable</dt>
            <dd>Soporte NATIVE (atención de peticiones, consultas y reclamos)</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="pt-datos">
        <h2 id="pt-datos">2. Datos que tratamos y finalidad</h2>
        <p>
          Solo tratamos los datos necesarios para que la aplicación funcione. No vendemos,
          ni compartimos, ni usamos tus datos para publicidad de terceros.
        </p>
        <table class="doc-table">
          <thead>
            <tr>
              <th>Dato</th>
              <th>Finalidad</th>
              <th>Obligatorio</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Correo electrónico</td>
              <td>Crear tu cuenta y enviarte el código de acceso</td>
              <td>Sí</td>
            </tr>
            <tr>
              <td>Nombre y usuario (@apodo)</td>
              <td>Identificarte en la comunidad</td>
              <td>Sí</td>
            </tr>
            <tr>
              <td>Biografía y foto de perfil</td>
              <td>Mostrar tu identidad pública</td>
              <td>No</td>
            </tr>
            <tr>
              <td>Publicaciones, comentarios y fotos</td>
              <td>Función social de la comunidad</td>
              <td>No</td>
            </tr>
            <tr>
              <td>Código de guía (NAT-2026-XXXX)</td>
              <td>Acreditar condición de guía habilitado</td>
              <td>No</td>
            </tr>
            <tr>
              <td>Registro de actividad (huellas, rangos)</td>
              <td>Clasificación y liga de la comunidad</td>
              <td>No</td>
            </tr>
            <tr>
              <td>Métricas de uso anónimas</td>
              <td>Mejorar el producto</td>
              <td>No</td>
            </tr>
          </tbody>
        </table>
        <p class="doc-nota">
          <strong>No tratamos datos sensibles</strong> (salud, etnia, religión, política,
          biometría) <strong>ni datos de niñas, niños y adolescentes</strong>: el servicio
          está dirigido a personas mayores de 14 años. Tu ubicación exacta nunca se
          almacena: los mapas se dibujan en tu dispositivo.
        </p>
      </section>

      <section aria-labelledby="pt-derechos">
        <h2 id="pt-derechos">3. Tus derechos (artículo 8, Ley 1581)</h2>
        <ul class="doc-list">
          <li>
            <strong>Conocer, actualizar y rectificar</strong> tus datos (puedes editar tu
            perfil cuando quieras).
          </li>
          <li>
            <strong>Acceder gratuitamente</strong> a tus datos: en tu perfil, «Descargar mis
            datos» genera un archivo JSON con todo tu contenido.
          </li>
          <li>
            <strong>Solicitar prueba</strong> de la autorización que nos diste (esta página y
            tu registro de consentimiento).
          </li>
          <li>
            <strong>Ser informado</strong> del uso que damos a tus datos (esta política).
          </li>
          <li>
            <strong>Revocar la autorización y suprimir</strong> tus datos: puedes eliminar tu
            cuenta y todo tu contenido desde tu perfil.
          </li>
          <li>
            <strong>Presentar quejas</strong> ante la Superintendencia de Industria y Comercio
            (www.sic.gov.co) si consideras que incumplimos esta ley.
          </li>
        </ul>
      </section>

      <section aria-labelledby="pt-procedimiento">
        <h2 id="pt-procedimiento">4. Cómo ejercer tus derechos</h2>
        <ol class="doc-list doc-list--ord">
          <li>
            Escribe a <strong>contacto@native.com</strong> indicando tu correo registrado, qué
            derecho quieres ejercer y los datos que quieres consultar, corregir o borrar.
          </li>
          <li>
            Respondemos en un término máximo de <strong>10 días hábiles</strong> (consultas) y
            <strong>15 días hábiles</strong> (reclamos), conforme a los artículos 14 y 15 de la
            Ley 1581 de 2012.
          </li>
          <li>
            Para eliminar tu cuenta, en tu perfil abre la sección «Tu cuenta» y usa
            «Eliminar mi cuenta»: se borran tu perfil, tus publicaciones, tus comentarios,
            tus guardados y tu foto, y no se puede deshacer. Conservamos únicamente el
            registro de tu autorización y, si existiera, decisiones de moderación, por
            deber legal.
          </li>
        </ol>
      </section>

      <section aria-labelledby="pt-seguridad">
        <h2 id="pt-seguridad">5. Seguridad y encargados</h2>
        <p>
          Tus datos se almacenan en <strong>Supabase</strong> (base de datos con control de
          acceso por fila: cada usuario solo ve lo suyo) y la aplicación se sirve desde
          <strong>Cloudflare</strong>. El correo de acceso se envía mediante <strong>Resend</strong>.
          Estos proveedores actúan como encargados del tratamiento y solo siguen nuestras
          instrucciones. Aplicamos el principio de circulación restringida: tus datos no
          están disponibles públicamente en Internet.
        </p>
      </section>

      <section aria-labelledby="pt-vigencia">
        <h2 id="pt-vigencia">6. Vigencia</h2>
        <p>
          Esta política entra en vigor el <strong>15 de diciembre de 2026</strong> y se
          mantiene vigente mientras existan datos personales tratados conforme a ella. Cualquier
          cambio sustancial se comunicará antes de aplicarse. Versión del texto:
          <strong>{{ version }}</strong>.
        </p>
      </section>

      <p class="doc-pie">
        Autorización: se solicita de forma previa, expresa e informada al crear la cuenta,
        con una casilla que nunca viene marcada por defecto. Puedes revocarla cuando quieras
        escribiendo a contacto@native.com.
      </p>
    </article>
  </SocialShell>
</template>

<style scoped>
.doc {
  display: flex;
  flex-direction: column;
  gap: clamp(24px, 4vw, 38px);
  max-width: 780px;
  padding: clamp(20px, 3vw, 34px);
  border: 1px solid var(--color-line);
  border-radius: 20px;
  background: var(--color-card);
}

.doc section h2 {
  margin: 0 0 10px;
  font-size: clamp(var(--fs-18), 2.4vw, var(--fs-22));
  line-height: 1.2;
  letter-spacing: -0.01em;
}

.doc p {
  margin: 0 0 12px;
  font-size: var(--fs-16);
  line-height: 1.65;
  color: var(--color-ink-soft);
}

.doc p:last-child {
  margin-bottom: 0;
}

.doc-dl {
  display: grid;
  gap: 10px;
  margin: 0;
}

.doc-dl div {
  display: grid;
  grid-template-columns: 190px 1fr;
  gap: 4px 16px;
  padding: 11px 14px;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-moss-soft) 22%, var(--color-card));
}

.doc-dl dt {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.doc-dl dd {
  margin: 0;
  font-size: var(--fs-16);
  line-height: 1.5;
  color: var(--color-ink);
}

.doc-table {
  width: 100%;
  border-collapse: collapse;
  margin: 0 0 14px;
  font-size: var(--fs-13);
}

.doc-table th,
.doc-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-line);
  text-align: left;
  vertical-align: top;
  line-height: 1.5;
}

.doc-table th {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.doc-table td:first-child {
  font-weight: 600;
  color: var(--color-ink);
}

.doc-table td {
  color: var(--color-ink-soft);
}

.doc-table td:last-child {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  text-transform: uppercase;
  color: var(--color-ink-mute);
  white-space: nowrap;
}

.doc-nota {
  padding: 13px 15px;
  border: 1px solid var(--color-line);
  border-left: 3px solid var(--color-river);
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-river) 6%, var(--color-card));
  font-size: var(--fs-13) !important;
}

.doc-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.doc-list li {
  position: relative;
  padding-left: 20px;
  font-size: var(--fs-16);
  line-height: 1.6;
  color: var(--color-ink-soft);
}

.doc-list li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 10px;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--color-river);
}

.doc-list--ord {
  counter-reset: doc-ord;
}

.doc-list--ord li {
  counter-increment: doc-ord;
  padding-left: 30px;
}

.doc-list--ord li::before {
  content: counter(doc-ord);
  top: 0;
  left: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  color: var(--color-river);
}

.doc-pie {
  padding-top: 16px;
  border-top: 1px solid var(--color-line);
  font-family: var(--font-mono);
  font-size: var(--fs-11) !important;
  line-height: 1.7 !important;
  letter-spacing: 0.02em;
  color: var(--color-ink-mute) !important;
}

@media (max-width: 620px) {
  .doc-dl div {
    grid-template-columns: 1fr;
  }

  .doc-table {
    font-size: var(--fs-13);
  }

  .doc-table th,
  .doc-table td {
    padding: 8px;
  }
}
</style>
