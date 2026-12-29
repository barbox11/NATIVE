<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Check, Lock, LogOut, Mail, ShieldCheck } from '@lucide/vue'
import SocialShell from '@/components/social/SocialShell.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { useSesionStore } from '@/stores/sesion'

const router = useRouter()
const sesion = useSesionStore()

usePageMeta(() => ({
  title: 'Entrar',
  description:
    'Entra a tu cuenta NATIVE con tu correo y contraseña, o continúa con Google.',
  noindex: true,
}))

const acepta = ref(false)

/** 'entrar' inicia sesión; 'crear' registra una cuenta nueva. */
const modo = ref<'entrar' | 'crear'>('entrar')
/** Muestra u oculta la contraseña mientras se escribe. */
const verClave = ref(false)

/** Alterna entre entrar y crear cuenta sin perder el correo escrito. */
function cambiarModo() {
  modo.value = modo.value === 'crear' ? 'entrar' : 'crear'
  sesion.error = ''
}

function enviar() {
  if (!acepta.value) {
    sesion.error =
      modo.value === 'crear'
        ? 'Para crear la cuenta necesitamos tu autorización (Ley 1581).'
        : 'Para entrar necesitamos tu autorización (Ley 1581).'
    return
  }
  void (modo.value === 'crear' ? sesion.crearCuenta() : sesion.entrarConClave())
}

function conGoogle() {
  if (!acepta.value) {
    sesion.error =
      modo.value === 'crear'
        ? 'Para crear la cuenta necesitamos tu autorización (Ley 1581).'
        : 'Para entrar necesitamos tu autorización (Ley 1581).'
    return
  }
  void sesion.entrarConGoogle()
}

async function aceptar() {
  const ok = await sesion.aceptarConsentimiento()
  if (ok) void router.push('/comunidad')
}

function irAlPerfil() {
  const apodo = sesion.perfil?.apodo
  void router.push(apodo ? `/perfil/${apodo}` : '/comunidad')
}
</script>

<template>
  <SocialShell>
    <div class="acceso-col">
    <header class="s-page-head">
      <div class="s-page-head__row">
        <h1>Entra a la casa.</h1>
        <span class="s-stamp">Con contraseña<br />tus datos<br />Ley 1581</span>
      </div>
      <p class="s-page-head__lede">
        Entra con tu correo y tu contraseña, o continúa con Google. Tú eliges cómo:
        tu cuenta queda en el dispositivo y puedes borrarla cuando quieras.
      </p>
    </header>

    <!-- Cargando la sesión -->
    <section v-if="sesion.cargando" class="ac-panel ac-panel--quiet" aria-busy="true">
      <p class="ac-cargando">Comprobando tu sesión…</p>
    </section>

    <!-- Falta la autorización de privacidad -->
    <section v-else-if="sesion.dentro && sesion.consentimientoPendiente" class="ac-panel" aria-labelledby="ac-cons">
      <p class="ac-mark" aria-hidden="true"><ShieldCheck /></p>
      <h2 id="ac-cons">Último paso: tu autorización</h2>
      <p class="ac-lede">
        Para guardarte una cuenta necesitamos tu permiso previo para tratar tus datos
        personales (correo, nombre y contenido que publiques). Es tu derecho: puedes
        consultar, corregir o borrar tu información cuando quieras.
      </p>
      <ul class="ac-derechos">
        <li><Check aria-hidden="true" /> Saber qué datos guardamos y para qué</li>
        <li><Check aria-hidden="true" /> Exportar todo tu contenido en un archivo</li>
        <li><Check aria-hidden="true" /> Eliminar tu cuenta y tus datos cuando quieras</li>
      </ul>
      <label class="ac-check">
        <input v-model="acepta" type="checkbox" />
        <span>
          Autorizo el tratamiento de mis datos conforme a la
          <RouterLink to="/privacidad" target="_blank">Política de Tratamiento de Datos</RouterLink>
          (Ley 1581 de 2012).
        </span>
      </label>
      <div class="ac-actions">
        <button type="button" class="btn btn--primary" :disabled="!acepta" @click="aceptar">
          Acepto y entro
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" class="btn btn--ghost" @click="void sesion.salir()">Salir</button>
      </div>
    </section>

    <!-- Ya dentro -->
    <section v-else-if="sesion.dentro" class="ac-panel" aria-labelledby="ac-dentro">
      <p class="ac-mark ac-mark--ok" aria-hidden="true"><Check /></p>
      <h2 id="ac-dentro">Ya estás dentro</h2>
      <p class="ac-lede">
        Sesión activa como <strong>{{ sesion.correoUsuario }}</strong
        ><template v-if="sesion.perfil"> · @{{ sesion.perfil.apodo }}</template>.
      </p>
      <div class="ac-actions">
        <button type="button" class="btn btn--primary" @click="irAlPerfil">
          Ir a mi perfil
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" class="btn btn--ghost" @click="void sesion.salir()">
          <LogOut aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </section>

    <!-- Acceso -->
    <template v-else>
      <section class="ac-panel" aria-labelledby="ac-t">
        <h2 id="ac-t">{{ modo === 'crear' ? 'Crea tu cuenta' : 'Entra a tu cuenta' }}</h2>

        <form class="ac-form" @submit.prevent="enviar">
          <div class="s-field">
            <label for="ac-correo">Correo electrónico</label>
            <div class="ac-input">
              <Mail aria-hidden="true" />
              <input
                id="ac-correo"
                v-model="sesion.correo"
                class="s-input"
                type="email"
                inputmode="email"
                autocomplete="email"
                placeholder="tu@correo.com"
                maxlength="254"
                required
              />
            </div>
          </div>

          <div class="s-field">
            <div class="ac-clave-row">
              <label for="ac-clave">{{ modo === 'crear' ? 'Contraseña' : 'Tu contraseña' }}</label>
              <a
                class="s-hint ac-olvidada"
                href="mailto:bcandamil5@gmail.com?subject=Recuperar%20contrase%C3%B1a%20%C2%B7%20NATIVE"
                target="_blank"
                rel="noopener"
                >¿Olvidaste tu contraseña?</a
              >
            </div>
            <div class="ac-input">
              <Lock aria-hidden="true" />
              <input
                id="ac-clave"
                v-model="sesion.clave"
                class="s-input"
                :type="verClave ? 'text' : 'password'"
                :autocomplete="modo === 'crear' ? 'new-password' : 'current-password'"
                :placeholder="modo === 'crear' ? 'Mínimo 8 caracteres' : 'Tu contraseña'"
                minlength="8"
                maxlength="128"
                required
              />
              <button
                type="button"
                class="ac-ver"
                :aria-label="verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                @click="verClave = !verClave"
              >
                {{ verClave ? 'Ocultar' : 'Ver' }}
              </button>
            </div>
            <p v-if="modo === 'crear'" class="s-hint">
              Usa al menos 8 caracteres. No la compartas con nadie.
            </p>
          </div>

          <!-- Autorización previa (obligatoria antes de crear la cuenta) -->
          <label class="ac-check ac-check--previa">
            <input v-model="acepta" type="checkbox" />
            <span>
              Acepto la
              <RouterLink to="/privacidad" target="_blank">Política de Tratamiento de Datos</RouterLink>
              (Ley 1581 de 2012) y el uso de mi correo y contraseña para entrar.
            </span>
          </label>

          <p v-if="sesion.error" class="s-error" role="alert">{{ sesion.error }}</p>

          <button
            type="submit"
            class="btn btn--primary ac-submit"
            :disabled="sesion.estadoClave !== 'reposo'"
          >
            {{
              sesion.estadoClave !== 'reposo'
                ? modo === 'crear'
                  ? 'Creando…'
                  : 'Entrando…'
                : modo === 'crear'
                  ? 'Crear mi cuenta'
                  : 'Entrar'
            }}
            <ArrowRight aria-hidden="true" />
          </button>

          <button type="button" class="btn btn--ghost ac-volver" @click="cambiarModo">
            {{
              modo === 'crear'
                ? 'Ya tengo cuenta: entrar con contraseña'
                : 'No tengo cuenta: crear una ahora'
            }}
          </button>
        </form>

        <div class="ac-sep" aria-hidden="true"><span>o bien</span></div>

        <button
          type="button"
          class="ac-google"
          :disabled="!sesion.disponible"
          @click="conGoogle"
        >
          <span class="ac-google__g" aria-hidden="true">G</span>
          Continuar con Google
        </button>
      </section>

      <p class="ac-foot">
        <span><ShieldCheck aria-hidden="true" /> Autorización previa, expresa e informada</span>
        <span><Lock aria-hidden="true" /> Tu contraseña no sale de tu dispositivo</span>
        <span><LogOut aria-hidden="true" /> Cierra la sesión cuando termines</span>
      </p>
    </template>
    </div>
  </SocialShell>
</template>

<style scoped>
.acceso-col {
  max-width: 720px;
  margin-inline: auto;
}

.ac-panel {
  padding: clamp(20px, 3vw, 30px);
  border: 1px solid var(--color-line);
  border-radius: 20px;
  background: var(--color-card);
  box-shadow: 0 14px 40px -30px rgb(0 0 0 / 0.35);
  max-width: 100%;
}

.ac-panel--quiet {
  background: color-mix(in srgb, var(--color-moss-soft) 26%, var(--color-card));
}

.ac-cargando {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.ac-panel h2 {
  margin: 0 0 8px;
  font-size: clamp(var(--fs-22), 3vw, var(--fs-28));
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.ac-lede {
  margin: 0 0 18px;
  max-width: 60ch;
  font-size: var(--fs-16);
  line-height: 1.6;
  color: var(--color-ink-mute);
}

.ac-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  margin: 0 0 14px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-moss-soft) 30%, transparent);
  color: var(--color-ink);
}

.ac-mark--ok {
  border-color: color-mix(in srgb, var(--color-river) 45%, transparent);
  color: var(--color-river);
}

.ac-mark svg {
  width: 18px;
  height: 18px;
}

.ac-derechos {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0 0 18px;
  padding: 0;
  list-style: none;
}

.ac-derechos li {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: var(--fs-13);
  color: var(--color-ink);
}

.ac-derechos svg {
  width: 15px;
  height: 15px;
  flex: none;
  color: var(--color-river);
}

.ac-google {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 11px;
  width: 100%;
  height: 50px;
  margin: 16px 0 0;
  border: 1px solid var(--color-line-strong);
  border-radius: 14px;
  background: var(--color-card);
  font-family: var(--font-sans);
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--color-ink);
  cursor: pointer;
  transition:
    border-color 0.14s ease,
    background 0.14s ease;
}

.ac-google:hover:not(:disabled) {
  border-color: var(--color-ink);
  background: color-mix(in srgb, var(--color-moss-soft) 30%, var(--color-card));
}

.ac-google:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ac-google__g {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  color: var(--color-ink-mute);
}

.ac-sep {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 18px 0;
  color: var(--color-ink-mute);
}

.ac-sep::before,
.ac-sep::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--color-line);
}

.ac-sep span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.ac-form {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.ac-input {
  position: relative;
  display: flex;
  align-items: center;
}

.ac-input svg {
  position: absolute;
  left: 13px;
  width: 16px;
  height: 16px;
  color: var(--color-ink-mute);
  pointer-events: none;
}

.ac-input .s-input {
  padding-left: 38px;
}

/* Hueco para el botón «Ver» dentro del campo de contraseña. */
#ac-clave {
  padding-right: 66px;
}

/* Botón «Ver / Ocultar» dentro del campo de contraseña. */
.ac-ver {
  position: absolute;
  right: 8px;
  padding: 6px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  cursor: pointer;
}

.ac-ver:hover {
  color: var(--color-ink);
  background: color-mix(in srgb, var(--color-moss-soft) 40%, transparent);
}

.ac-clave-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

/* Replica `.s-field > label` (social.css) al dejar de ser hijo directo. */
.ac-clave-row label {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.ac-clave-row .ac-olvidada {
  margin-top: 0;
  white-space: nowrap;
  text-decoration: none;
}

.ac-olvidada:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.s-field .s-hint {
  margin-top: 6px;
}

.ac-submit {
  justify-content: center;
  width: 100%;
}

.ac-submit svg {
  width: 15px;
  height: 15px;
}

.ac-volver {
  align-self: center;
}

.ac-check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--color-line);
  font-size: var(--fs-13);
  line-height: 1.55;
  color: var(--color-ink-mute);
  cursor: pointer;
}

.ac-check--previa {
  margin-top: 20px;
}

.ac-check input {
  width: 17px;
  height: 17px;
  margin: 2px 0 0;
  flex: none;
  accent-color: var(--color-river);
}

.ac-check a {
  color: var(--color-ink);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.ac-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}

.ac-actions .btn svg {
  width: 15px;
  height: 15px;
}

.ac-foot {
  max-width: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin: 18px 0 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.ac-foot span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ac-foot svg {
  width: 13px;
  height: 13px;
  color: var(--color-river);
}

@media (max-width: 760px) {
  .acceso-col {
    max-width: none;
  }
}

@media (max-width: 560px) {
  .ac-actions .btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
