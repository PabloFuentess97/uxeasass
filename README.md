# Uxea Soluciones — infraestructura de telecomunicaciones

Plataforma **self-hosted** para **Uxea Soluciones**, empresa de infraestructura de telecomunicaciones: web pública de marketing, **área de cliente** B2B y **backoffice multi-rol**, con facturación propia, contratos con firma, presupuestos, proyectos, monitorización, compras/proveedores, beneficio (P&L), backups y credenciales cifradas. Todo en un único proyecto **Next.js 16** con motor de facturación propio y factura electrónica preparada para **VeriFactu**.

> 🇪🇸 100% en español · 100% self-hosted · sin dependencia de terceros para la operativa diaria

---

## 📋 Tabla de contenidos

- [Qué es](#-qué-es)
- [Funcionalidades](#-funcionalidades)
- [Stack tecnológico](#-stack-tecnológico)
- [Configuración](#-configuración)
- [Despliegue](#-despliegue)
- [Setup local](#-setup-local)
- [Roles y permisos (RBAC)](#-roles-y-permisos-rbac)
- [Estructura del proyecto](#-estructura-del-proyecto)
- [Documentación](#-documentación)

---

## ✨ Qué es

Uxea es el sistema de gestión de una empresa de infraestructura de telecomunicaciones: radio enlaces, fibra óptica, videovigilancia, redes de datos y telefonía IP. Cubre el ciclo entero del negocio: **captar** (marketing + leads), **vender** (presupuestos + contratos firmables), **facturar y cobrar** (facturas + PDF + enlaces de pago Stripe + recurrentes), **entregar** (proyectos + hitos + tickets), **controlar costes** (compras + proveedores + suscripciones) y **medir** (beneficio real, NPS, monitorización).

Tres interfaces en una misma aplicación:

| Interfaz | Público | Acceso |
|---|---|---|
| **Marketing** (`/`) | Cualquiera | Web pública, blog, contacto |
| **Área cliente** (`/area-cliente`) | Clientes | Panel B2B con todo lo suyo |
| **Backoffice** (`/admin`) | Equipo Uxea | Gestión completa multi-rol |

---

## ✨ Funcionalidades

### 🏠 Marketing público (`/`)

- Home con hero, servicios, caso destacado, blog y CTA.
- `/grupo`, `/servicios`, `/servicios/[slug]` con casos y stack.
- Blog técnico **MDX** (`/blog`, `/blog/[slug]`) con categorías y tags.
- `/contacto` con anti-spam (honeypot + rate-limit + Zod).
- `/legal/*`: aviso legal, privacidad, cookies (RGPD/LSSI-CE).
- SEO técnico: `robots.txt`, `sitemap.xml`, Schema.org, OpenGraph, canonicals.
- Cabeceras de seguridad: HSTS, CSP estricta, X-Frame-Options, Permissions-Policy.

### 👤 Área cliente (`/area-cliente`)

Acceso para `client_user` y `client_admin`:

| Sección | Funcionalidad |
|---|---|
| **Dashboard** | KPIs personales (servicios, facturas pendientes, tickets abiertos) |
| **Servicios** | Servicios contratados + detalle |
| **Facturas** | Histórico + descarga PDF (URL firmada MinIO) + pago por enlace Stripe |
| **Presupuestos** | Ver, **aceptar/rechazar** → aceptar genera la factura |
| **Contratos** | Ver y **firmar** (consentimiento + nombre + IP) · **firma en lote** de varios a la vez · descarga PDF |
| **Tickets** | Crear, responder y seguir (SLA visible) · **encuesta NPS** al cerrar |
| **Documentos** | Lista por categoría + descarga |
| **Proyectos** | Proyectos e hitos con barra de progreso |
| **Activos digitales** | Logos, imágenes y materiales de marca |
| **Credenciales** | Ver sus credenciales cifradas (solo las marcadas como visibles) |
| **Perfil** | Datos, contraseña, preferencias |

### 🛠️ Backoffice (`/admin`)

Acceso para `staff_agent` y `staff_admin`:

| Sección | Funcionalidad |
|---|---|
| **Dashboard** | KPIs globales, MRR, gráficos de ingresos/tickets (12 meses) |
| **Clientes** | CRUD + validación CIF/NIF/NIE (algoritmo AEAT) |
| **Servicios** | CRUD + workflow de estado + SLA tier |
| **Facturas** | Emisión + PDF a medida + workflow `draft → issued → paid/cancelled` + enlace de pago |
| **Presupuestos** | Creación → envío → aceptación → factura + **edición de borradores con versionado** |
| **Contratos** | Creación → envío → firma + **edición de borradores con versionado** |
| **Tickets** | Asignación, estados, notas internas, SLA |
| **Proyectos** | Proyectos por cliente con **hitos** y progreso |
| **Activos digitales** | Subida a MinIO, miniaturas, etiquetas, filtros |
| **Credenciales** | Almacén de credenciales (VPS, SSH, BBDD, API…) **cifradas AES-256-GCM** con revelación auditada |
| **Compras** | Proveedores + **facturas recibidas** (IVA soportado) + **suscripciones/licencias** con renovaciones |
| **Beneficio (P&L)** | Ingresos − gastos, margen, IVA repercutido/soportado, serie mensual (12 meses) |
| **Encuestas (NPS)** | NPS global, distribución, respuestas |
| **Monitorización** | Uptime (5 min) + SSL/dominio con alertas |
| **Backups** | Copias manuales + automáticas + **restaurar con botón** (confirmación escrita + copia previa) |
| **Leads** | CRUD + **conversión 1-click a cliente** |
| **Documentos** | Upload a MinIO + visibilidad por cliente |
| **Usuarios** *(staff_admin)* | Alta staff/cliente, roles, suspensión |
| **Auditoría** *(staff_admin)* | `audit_log` inmutable con filtros y diff |
| **Contenido** *(staff_admin)* | Posts MDX |
| **Ajustes** *(staff_admin)* | Empresa, bancarios, facturación, email, plantillas |

### 💰 Facturación (BillingProvider self-built)

- **Numeración correlativa atómica** (row-lock, idempotente bajo concurrencia).
- **PDF español** (`@react-pdf/renderer`): emisor + cliente + líneas con IVA desglosado + IRPF + IBAN.
- **Almacenamiento MinIO** con URLs firmadas (TTL 5 min).
- **Facturas recurrentes** por cron (cuota mensual de servicios activos).
- **Workflow tipado** con audit log en cada transición.
- **Cobros Stripe**: enlace de pago por factura + webhook que marca la factura pagada automáticamente.
- **VeriFactu base**: hash SHA-256 encadenado + QR de 35 mm + endpoint público de verificación.

### ✍️ Contratos y presupuestos

- **Contratos** con firma desde el área cliente (consentimiento + nombre + IP + fecha), PDF firmado en MinIO, estados `draft → sent → signed/declined/expired`.
- **Presupuestos** con aceptación desde el área cliente; al aceptar se convierte en factura.
- **Versionado de documentos**: los borradores se pueden editar y cada cambio queda como versión con historial (quién, cuándo y qué cambió).
- **Firma en lote**: el cliente firma todos sus contratos pendientes de una vez.

### 📊 Proyectos, NPS y monitorización

- **Proyectos e hitos** por cliente con progreso calculado (completados / total).
- **NPS**: encuesta 0–10 al cerrar ticket, con NPS, promedio y distribución (detractores/pasivos/promotores).
- **Monitorización**: comprobación de uptime cada 5 min + SSL/dominio a diario, con alertas deduplicadas.

### 🧾 Compras, proveedores y beneficio real

- **Proveedores** (nombre, CIF, contacto).
- **Facturas recibidas** con base + IVA soportado + IRPF + total, categoría, estado y PDF escaneado.
- **Suscripciones/licencias** recurrentes con próxima renovación y avisos.
- **Beneficio (P&L)**: cruza ingresos (facturas) y gastos (compras) → beneficio y margen por mes y por categoría.

### 🔐 Seguridad

- **Auth.js v5** con Credentials provider + **Argon2id** y estrategia JWT con session enrichment.
- **Sin OAuth**: solo email/contraseña (a petición expresa).
- **RBAC compuesto**: middleware (`proxy.ts`) + `requireStaff()`/`requireStaffAdmin()` por acción.
- **Rate limiting** en login, password reset y contacto.
- **Credenciales cifradas** en reposo con **AES-256-GCM** (IV aleatorio por secreto, clave en `APP_ENCRYPTION_KEY`): si roban la BD, no leen los secretos. La revelación queda auditada.
- **Cabeceras de seguridad** (HSTS, CSP, X-Frame-Options, etc.) y cookies HttpOnly+Secure+SameSite.
- **Audit log inmutable** de todas las acciones críticas.

### 📧 Email y notificaciones

- **Resend** como proveedor (swappable) con **React Email**.
- Plantillas para: alta de staff, confirmación de lead, aviso de lead, ticket respondido, **factura emitida, presupuesto enviado, contrato para firmar, pago recibido, recordatorio de vencida y aviso de renovación**.
- Envíos *best-effort*: si el email falla, no bloquea la operación principal.

---

## 🛠 Stack tecnológico

| Área | Tecnología |
|---|---|
| Framework | **Next.js 16** (App Router) + **React 19** |
| Lenguaje | **TypeScript** (strict, `noUncheckedIndexedAccess`) |
| Estilos | **Tailwind CSS v4** + design tokens + **Radix UI** |
| UI | shadcn/ui, Lucide React, TanStack Table, Recharts |
| BD | **PostgreSQL 16** (`citext` + `pgcrypto`) |
| ORM | **Drizzle ORM** con migraciones versionadas |
| Auth | Auth.js v5 + Argon2id + JWT |
| Validación | Zod v4 |
| Storage | **MinIO** (S3-compatible) + `@aws-sdk/client-s3` |
| PDF | `@react-pdf/renderer` |
| Email | Resend + `@react-email/components` |
| Pagos | **Stripe** (checkout + webhook) |
| Colas | Redis (rate-limit, opcional) |
| Monitor | Sentry/Glitchtip (opcional) |
| Tests | Vitest + `tsx --test` (unitarios e integración) |

---

## ⚙️ Configuración

Copia `.env.example` a `.env` y rellena:

```bash
cp .env.example .env
```

### Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | ✅ | Conexión PostgreSQL, ej. `postgres://uxea:password@localhost:5432/uxea` |
| `AUTH_SECRET` | ✅ | Secreto de Auth.js (≥32 chars). Genera con `openssl rand -base64 48` |
| `AUTH_URL` | — | URL base para Auth.js |
| `AUTH_TRUST_HOST` | — | `true` detrás de reverse proxy |
| `RESEND_API_KEY` | — | Clave de Resend para email transaccional (sin ella, email en noop) |
| `EMAIL_FROM` | — | Remitente, ej. `Uxea <noreply@uxea.net>` |
| `EMAIL_TO_LEADS` | — | Destinatario de leads del formulario |
| `S3_ENDPOINT` / `S3_REGION` | ✅* | Endpoint y región del storage S3 (MinIO) |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | ✅* | Credenciales del bucket |
| `S3_BUCKET` | ✅* | Nombre del bucket |
| `S3_PUBLIC_URL` | ✅* | URL pública del storage (debe ser accesible desde el navegador para las URLs firmadas) |
| `REDIS_URL` | — | Redis para rate-limit (opcional) |
| `APP_ENCRYPTION_KEY` | ✅* | Clave de cifrado de credenciales: **64 caracteres hex** (32 bytes). Genera con `openssl rand -hex 32` |
| `CRON_SECRET` | ✅* | Secreto para endpoints de cron |
| `BILLING_PROVIDER` | — | `noop \| self-built \| holded \| quaderno` (default `self-built`) |
| `STRIPE_SECRET_KEY` | — | Clave secreta de Stripe (sin ella, cobros en noop) |
| `STRIPE_WEBHOOK_SECRET` | — | Secreto del webhook de Stripe |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` | — | Error tracking (opcional) |
| `NEXT_PUBLIC_APP_URL` | ✅ | URL pública de la app |
| `NEXT_PUBLIC_BRAND` | — | Marca (default `uxea`) |
| `GITHUB_REPO_URL` / `GITHUB_DEFAULT_BRANCH` | — | Para enlaces "Editar en GitHub" |

\* Obligatorias para la funcionalidad asociada (facturación con PDF, cifrado, cron).

### Generar secretos

```bash
# AUTH_SECRET (base64)
openssl rand -base64 48

# APP_ENCRYPTION_KEY (64 caracteres hex — 32 bytes)
openssl rand -hex 32

# CRON_SECRET
openssl rand -base64 32
```

### Servicios necesarios

1. **PostgreSQL 16** con extensiones `citext` y `pgcrypto`.
2. **MinIO** (S3-compatible) con un bucket para documentos y PDFs. El endpoint público (`S3_PUBLIC_URL`) debe apuntar al subdominio público (no `localhost`), o las URLs firmadas no funcionan en el navegador.
3. **Resend** (opcional): API key + dominio remitente verificado (SPF/DKIM).
4. **Stripe** (opcional): cuenta + clave secreta + webhook `checkout.session.completed` apuntando a `/api/webhooks/stripe`.

---

## 🚢 Despliegue

Despliegue de referencia (VPS Ubuntu 24.04 con Caddy):

1. **PostgreSQL**: base `uxea` + rol `uxea`.
2. **MinIO**: servicio systemd `minio` expuesto vía subdominio público.
3. **App**: servicio systemd `uxea` (puerto 3009) con `EnvironmentFile=/home/hermes/uxea/.env`.
4. **Caddy**: reverse proxy `uxea.floxio.org` → `localhost:3009` (HTTPS automático).
5. **Build**: `pnpm build` (usa **Webpack**, no Turbopack, por un fallo con Google Fonts) y reinicio del servicio.

```bash
pnpm install
pnpm db:generate && pnpm db:migrate
pnpm build
sudo systemctl restart uxea
```

### Cron jobs (crontab del VPS)

| Horario | Tarea |
|---|---|
| `0 3 * * *` | Backup automático (pg_dump + tar MinIO, retención 14 días) |
| `5 4 * * *` | Generación de facturas recurrentes (con `CRON_SECRET`) |
| `*/5 * * * *` | Comprobación de uptime |
| `15 4 * * *` | Comprobación de SSL/dominio |

---

## 🚀 Setup local

### Prerrequisitos

- **Node.js 20+** y **pnpm 10.33** (`packageManager` pin).
- **PostgreSQL 16** con `citext` y `pgcrypto`.

### Pasos

```bash
git clone https://github.com/PabloFuentess97/uxeasassv2.git
cd uxeasassv2
pnpm install
cp .env.example .env          # rellena DATABASE_URL y AUTH_SECRET
pnpm db:generate && pnpm db:migrate
pnpm dev                       # http://localhost:3000
```

### Sembrar cuentas

```bash
pnpm tsx scripts/make-staff.ts   # crea admin@uxea.net (staff_admin)
pnpm tsx scripts/make-client.ts  # crea cliente@uxea.net (client_admin)
```

### Scripts

```bash
pnpm dev          # dev server
pnpm build        # build producción (Webpack)
pnpm typecheck    # tsc --noEmit
pnpm lint         # ESLint
pnpm db:generate  # genera migración
pnpm db:migrate   # aplica migraciones
pnpm test         # tests (Vitest / tsx --test)
```

---

## 👥 Roles y permisos (RBAC)

| Rol | Acceso |
|---|---|
| `staff_admin` | Backoffice completo + usuarios, auditoría, ajustes, backups, contenido |
| `staff_agent` | Backoffice operativo (clientes, facturas, tickets, proyectos, etc.) |
| `client_admin` | Área cliente de su organización |
| `client_user` | Área cliente (solo lectura en gestión de usuarios) |

Reforzado en dos capas: middleware de rutas (`src/proxy.ts`) + `requireStaff()` / `requireStaffAdmin()` en cada server action. Toda acción crítica escribe en `audit_log`.

---

## 📁 Estructura del proyecto

```
uxea/
├── content/blog/                 # Posts MDX
├── docs/                         # Documentación por feature
├── drizzle/migrations/           # Migraciones SQL versionadas
├── e2e/                          # Tests Playwright (smoke)
├── scripts/                      # Seeds, backups, restore, make-staff/client
├── src/
│   ├── app/
│   │   ├── (marketing)/          # Web pública
│   │   ├── (auth)/               # Login, recuperar, restablecer
│   │   ├── (cliente)/area-cliente/   # Panel de cliente
│   │   ├── (admin)/admin/        # Backoffice
│   │   └── api/                  # Auth, contacto, cron, facturas, webhooks
│   ├── components/
│   │   ├── ui/                   # Primitives + form-parts (patrón de formularios)
│   │   ├── admin/ · cliente/ · layout/ · marketing/
│   │   ├── contracts/ · quotes/ · projects/ · assets/ · credentials/
│   ├── lib/
│   │   ├── db/                   # schema.ts (Drizzle) + queries
│   │   ├── auth/                 # Auth.js
│   │   ├── billing/              # BillingProvider + self-built + VeriFactu + Stripe
│   │   ├── contracts/ · quotes/ · projects/ · purchases/ · assets/ · credentials/ · surveys/ · monitoring/ · finance/
│   │   ├── email/                # Resend + plantillas
│   │   ├── storage/              # S3 + presigned URLs
│   │   ├── env.ts                # Env tipado (@t3-oss/env-nextjs)
│   └── proxy.ts                  # Middleware RBAC
└── tests/                        # Tests unitarios e integración
```

---

## 📚 Documentación

| Documento | Contenido |
|---|---|
| `docs/contratos.md` | Contratos firmables |
| `docs/presupuestos.md` | Presupuestos → factura |
| `docs/versionado-documentos.md` | Historial de versiones de contratos/presupuestos |
| `docs/activos-firma-lote.md` | Activos digitales (DAM) + firma en lote |
| `docs/verifactu.md` | VeriFactu base (plazos y pendiente) |
| `docs/recurring-invoices.md` | Facturas recurrentes |
| `docs/compras.md` | Compras y proveedores |
| `docs/beneficio-restore.md` | P&L + restore de backups |
| `docs/credenciales.md` | Credenciales cifradas |
| `docs/monitorizacion.md` | Monitorización uptime/SSL |
| `docs/cobros.md` | Email (Resend) + cobros (Stripe) |

---

## 📝 Licencia

Propietario · Uxea · Todos los derechos reservados.

---

<div align="center">

**Made with care in 🇪🇸 by [Uxea](https://uxea.floxio.org)**

</div>
