# NATIVE · Reparto de agentes gratuitos (subagentes)

> Estudio de los modelos **gratis** disponibles en OpenCode/OpenRouter y el
> reparto por tarea. **Coste 0 USD** en todos los casos.
> **Fecha:** 22 de diciembre de 2026.
> Metodología: misma tarea real de diagnóstico (geolocalización en `/mapa`,
> solo lectura) lanzada a 11 modelos; se valoran precisión, referencias
> archivo:línea, riesgos detectados y tiempo de respuesta.

---

## 1. Resultado de las pruebas

### ✅ Funcionan bien (7) — de OpenCode

| Modelo | Veredicto | Rasgo |
|---|---|---|
| `opencode/deepseek-v4.1-flash-free` | ✅ Muy bueno | Rápido, 5 riesgos concretos, muy completo |
| `opencode/muse-ember-1.1-free` | ✅ Muy bueno | Preciso; hallazgos que los demás no vieron (`sort='cercania'`) |
| `opencode/subq-savant-1.4-free` | ✅ Muy bueno | Conciso y exacto; orientado a código |
| `opencode/mimo-v2.6-flash-free` | ✅ Muy bueno | El más exhaustivo (hasta localizó el test afectado) |
| `opencode/big-pickle` | ✅ Muy bueno | El más detallado; salida larga |
| `opencode/hy4-flash-free` | ✅ Bueno | Correcto + extras (toasts en bucle, `MAP_STYLE` compartido) |
| `opencode/flint-v1.1-free` | ✅ Bueno | Diagnóstico limpio y ordenado |

### ❌ No sirven en este entorno

| Motivo | Modelos |
|---|---|
| Proveedor `nvidia` **roto** (npm no encuentra `@ai-sdk/nvidia`, 404) | Los 20 de Nvidia: GLM 5.3 Flash, Kimi K3.1 Pro, Nemotron, Qwen4, MiniMax, Inkling… |
| Error del proveedor | `openrouter/prime-intellect/intellect-4:free`, `openrouter/google/gemma-4-*:free` |
| Demasiado lentos (cortados con `session.interrupt`) | `openrouter/particle-ai/particle-1:free`, `openrouter/scaledown/toolcall:free` |

**Conclusión:** usar **solo modelos `opencode/*-free`**. OpenRouter gratis falla
o va lento; Nvidia está caído. No probados (reserva): `iceman-free`,
`nemotron-3.5-lightning-free`, `nemotron-3.5-super-vl-free` (visión).

---

## 2. Reparto por tarea

Regla del orquestador (yo): **un subagente = una tarea**, integro y verifico
yo (`vue-tsc`, tests, build, capturas). Si un modelo se pasa de tiempo →
`session.interrupt` y sigo con el siguiente de la lista.

| Tarea (ver `PLAN-PENDIENTES-V1.md`) | Modelo | Papel |
|---|---|---|
| **T1 · Mapa en vivo GPS** — diagnóstico | `deepseek-v4.1-flash-free` | Ya aprobado: su diagnóstico es la base |
| **T1 · Mapa en vivo GPS** — implementación | `muse-ember-1.1-free` | Código concreto y cuidadoso |
| **T2 · Fase 3: capa de datos** (L) — implementación | `subq-savant-1.4-free` | El más orientado a código |
| **T2** — revisión/segunda opinión | `mimo-v2.6-flash-free` | Encuentra efectos secundarios y tests tocados |
| **T3 · Fase 4: reglas SQL** | `muse-ember-1.1-free` | Ya demostró precisión fina |
| **T4 · Fase 5: moderación SQL** | `flint-v1.1-free` | Orden y limpieza |
| **T5 · Legal (redacción Términos/privacidad)** | `mimo-v2.6-flash-free` o `big-pickle` | Los que mejor redactan y más detalle |
| **T6 · Imágenes con skill** | Orquestador (yo) + `ai-image-generation` | Requiere tools y supervisión visual |
| **T7 · QA final** — exploración de fallos | `hy4-flash-free` | Rápido para barridos |
| Informes/documentación | `big-pickle` | Salida larga y bien estructurada |

### Reparto resumido
- **Escribir código:** `muse-ember`, `subq-savant`, `deepseek`.
- **Leer/diagnosticar rápido:** `flint`, `hy4`.
- **Revisar a fondo / redactar:** `mimo`, `big-pickle`.
- **Nunca:** modelos `nvidia/*`, `openrouter/*` (salvo estudio previo).

---

## 3. Reglas de uso

1. **Una tarea por subagente**, con alcance explícito («no toques otros
   archivos», «devuelve referencias archivo:línea»).
2. Los subagentes **leen e implementan**; **nadie despliega** — deploy solo
   tras el «está bien» del propietario.
3. **Límite de tiempo:** si un subagente no termina en un turno razonable →
   `tools.opencode.session.interrupt({ sessionID })` y siguiente candidato.
4. **Verificación siempre independiente:** tras cada tarea, orquestador ejecuta
   `vue-tsc` + `vitest` + `build` + revisión en navegador.
5. Coste 0: todos los modelos listados son `cost: input 0 / output 0`.

