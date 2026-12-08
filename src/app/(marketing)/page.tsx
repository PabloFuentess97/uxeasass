import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConnectedNodes } from '@/components/marketing/connected-nodes';
import { SectionHeader } from '@/components/marketing/section-header';
import { ServiceCard } from '@/components/marketing/service-card';
import { CaseCard } from '@/components/marketing/case-card';
import { serviceList } from '@/lib/data/services';
import { CtaBlock } from '@/components/marketing/cta-block';

export const metadata: Metadata = {
  title: 'Infraestructura de telecomunicaciones',
  description:
    'Radio enlaces, fibra óptica, cámaras, redes de datos y telefonía IP para empresas.',
  alternates: { canonical: '/' },
};

const stats = [
  { value: '+150', label: 'Enlaces desplegados' },
  { value: '+500km', label: 'Fibra desplegada' },
  { value: '24/7', label: 'Monitorización' },
  { value: '100%', label: 'España' },
] as const;

const services = serviceList.map((service) => ({
  index: service.index, title: service.titleShort, description: service.lead,
  href: `/servicios/${service.slug}`, Icon: service.Icon, tags: service.techStack,
}));

const blogTeasers = [
  { slug: 'como-elegir-fibra-o-radio-enlace', category: 'Conectividad', title: 'Cómo elegir entre fibra y radio enlace', date: '2026-04-12', readTime: '4 min' },
  { slug: 'videovigilancia-ip-frente-a-analogica', category: 'Videovigilancia', title: 'Videovigilancia IP frente a analógica', date: '2026-03-28', readTime: '4 min' },
  { slug: 'mantenimiento-preventivo-infraestructura', category: 'Mantenimiento', title: 'Mantenimiento preventivo: por qué avisar antes de que falle', date: '2026-03-10', readTime: '4 min' },
] as const;

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://uxea.net';

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${APP_URL}/#organization`,
  name: 'Uxea Soluciones',
  url: APP_URL,
  logo: `${APP_URL}/og-default.png`,
  email: 'hola@uxea.net',
  foundingDate: '2020',
  description:
    'Infraestructura de telecomunicaciones: radio enlaces, fibra óptica, videovigilancia, redes de datos y telefonía IP.',
  address: {
    '@type': 'PostalAddress',
    addressCountry: 'ES',
  },
  areaServed: { '@type': 'Country', name: 'España' },
} as const;

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${APP_URL}/#website`,
  url: APP_URL,
  name: 'Uxea Soluciones',
  inLanguage: 'es-ES',
  publisher: { '@id': `${APP_URL}/#organization` },
} as const;

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />

      {/* ─── 1 · HERO ─── */}
      <section className="relative">
        <div className="mx-auto w-full max-w-[var(--container-2xl)] px-[var(--container-padding)] py-20 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 flex flex-col gap-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] font-semibold text-[var(--color-accent)] flex items-center gap-2">
              <span>01</span>
              <span className="h-px w-8 bg-[var(--color-border-strong)]" aria-hidden />
              <span>INFRAESTRUCTURA DE TELECOMUNICACIONES</span>
            </p>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-[-0.03em] text-[var(--color-fg-strong)] leading-[1.02]">
              Conectividad fiable para negocios que no pueden parar.
            </h1>
            <p className="text-lg md:text-xl text-[var(--color-fg-muted)] leading-relaxed max-w-2xl">
              Radio enlaces, fibra óptica, videovigilancia, redes de datos y telefonía IP. Diseñamos, instalamos y mantenemos la infraestructura de telecomunicaciones de tu empresa.
            </p>
            <div className="flex flex-wrap gap-3 mt-2">
              <Button variant="accent" size="lg" asChild>
                <Link href="/contacto">
                  Solicitar propuesta
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </Button>
              <Button variant="secondary" size="lg" asChild>
                <Link href="/servicios">Ver servicios</Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 hidden lg:block">
            <ConnectedNodes className="w-full max-w-md ml-auto" />
          </div>
        </div>
      </section>

      {/* ─── 2 · ABOUT STRIP (stats) ─── */}
      <section className="relative border-y border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto w-full max-w-[var(--container-2xl)] px-[var(--container-padding)] py-12">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12">
            {stats.map((stat, i) => (
              <div
                key={stat.label}
                className="flex flex-col gap-1.5 border-l border-[var(--color-border-strong)] pl-4"
              >
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--color-fg-muted)] font-semibold flex items-center gap-2">
                  <span className="text-[var(--color-fg-subtle)]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>{stat.label}</span>
                </dt>
                <dd className="font-mono text-3xl md:text-4xl font-semibold tnum tracking-[-0.02em] text-[var(--color-fg-strong)] leading-tight">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ─── 3 · SERVICIOS ─── */}
      <section className="relative py-20 md:py-28">
        <div className="mx-auto w-full max-w-[var(--container-2xl)] px-[var(--container-padding)]">
          <SectionHeader
            number="02"
            eyebrow="QUÉ HACEMOS"
            title="Servicios cerrados, equipo propio, entrega medible."
            description="Del estudio de viabilidad a la instalación, certificación y mantenimiento de tu infraestructura."
            actions={
              <Button variant="secondary" size="md" asChild>
                <Link href="/servicios">
                  Ver todos
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </Button>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {services.map((s) => (
              <ServiceCard key={s.href} {...s} />
            ))}
          </div>
        </div>
      </section>

      {/* ─── 4 · CASO DESTACADO ─── */}
      <section className="relative py-20 md:py-28 border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto w-full max-w-[var(--container-2xl)] px-[var(--container-padding)]">
          <SectionHeader
            number="03"
            eyebrow="CASO DESTACADO"
            title="Conectividad entre sedes con respaldo."
          />
          <CaseCard
            industry="Telecomunicaciones"
            customer="Grupo logístico · Nave y oficina"
            title="Radio enlace de 12 km entre nave y oficina central: +95% uptime y respaldo 4G."
            quote="La nave y la oficina trabajan conectadas, y el respaldo 4G mantiene el servicio cuando falla el enlace principal."
            attribution={{
              name: 'Responsable de operaciones',
              role: 'Grupo logístico',
            }}
            stats={[
              { value: '12km', label: 'Enlace' },
              { value: '99.5%', label: 'Disponibilidad' },
              { value: '-3 días', label: 'Sin conexión al mes' },
              { value: '4G', label: 'Respaldo' },
            ]}
          />
        </div>
      </section>

      {/* ─── 5 · BLOG TEASER ─── */}
      <section className="relative py-20 md:py-28">
        <div className="mx-auto w-full max-w-[var(--container-2xl)] px-[var(--container-padding)]">
          <SectionHeader
            number="04"
            eyebrow="DESDE EL TALLER"
            title="Notas técnicas, casos y aprendizajes."
            actions={
              <Button variant="secondary" size="md" asChild>
                <Link href="/blog">
                  Ver el blog
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </Button>
            }
          />

          <ul className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
            {blogTeasers.map((post, i) => (
              <li key={post.slug}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="group flex flex-col h-full gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-bg)] p-6 transition-colors hover:border-[var(--color-fg-muted)] focus-visible:outline-none focus-visible:[box-shadow:var(--ring)]"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">{post.category}</Badge>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--color-fg-subtle)]">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--color-fg-strong)] leading-snug flex-1 group-hover:text-[var(--color-accent)] transition-colors">
                    {post.title}
                  </h3>
                  <footer className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--color-fg-muted)] flex items-center justify-between">
                    <time dateTime={post.date}>{formatPostDate(post.date)}</time>
                    <span>{post.readTime}</span>
                  </footer>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ─── 6 · CTA BLOCK ─── */}
      <section className="relative py-12 md:py-20">
        <div className="mx-auto w-full max-w-[var(--container-2xl)] px-[var(--container-padding)]">
          <CtaBlock
            eyebrow="¿HABLAMOS?"
            title={
              <>
                Cuéntanos tu proyecto.
                <br />
                <span className="text-[var(--color-fg-muted)]">
                  Te respondemos en 24h hábiles.
                </span>
              </>
            }
            description="Primera reunión sin compromiso. Si encaja, te planteamos diseño, plazos y presupuesto. Si no, te decimos a quién recurrir."
            primaryCta={{ label: 'Solicitar propuesta', href: '/contacto' }}
            secondaryCta={{ label: 'hola@uxea.net', href: 'mailto:hola@uxea.net' }}
          />
        </div>
      </section>
    </>
  );
}

function formatPostDate(iso: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(new Date(iso))
    .toUpperCase();
}
