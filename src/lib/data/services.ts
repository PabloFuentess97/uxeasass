import type { ComponentType, SVGAttributes } from 'react';
import { Radio, Cable, Cctv, Network, Phone, Wrench } from 'lucide-react';

export type ServiceSlug = "radio-enlaces" | "fibra-optica" | "videovigilancia" | "redes-de-datos" | "telefonia-ip" | "mantenimiento";

export type LucideIcon = ComponentType<
  SVGAttributes<SVGSVGElement> & { strokeWidth?: number }
>;

export type CustomIcon = ComponentType<
  SVGAttributes<SVGSVGElement> & { title?: string }
>;

export type Feature = {
  Icon: LucideIcon;
  title: string;
  description: string;
};

export type Stat = {
  value: string;
  label: string;
};

export type ServiceCase = {
  industry: string;
  customer: string;
  title: string;
  quote: string;
  attribution: { name: string; role: string };
  stats: readonly Stat[];
};

export type Service = {
  slug: ServiceSlug;
  index: string;
  eyebrow: string;
  category: string;
  title: string;
  titleShort: string;
  lead: string;
  description: string;
  Icon: LucideIcon;
  features: readonly Feature[];
  techStack: readonly string[];
  case?: ServiceCase;
  related: readonly ServiceSlug[];
  metadata: {
    title: string;
    description: string;
  };
};

export const services: Record<ServiceSlug, Service> = {
  "radio-enlaces": {
    slug: "radio-enlaces", index: "01", eyebrow: "RADIO ENLACES", category: "Radio enlaces",
    title: "Enlaces punto a punto que llegan donde la fibra no.", titleShort: "Radio enlaces", lead: "Enlaces microondas punto a punto y punto a multipunto para unir sedes, torres y ubicaciones remotas.", description: "Diseñamos, instalamos y certificamos enlaces de radio para conectar sedes, enlazar torres o llevar conectividad a ubicaciones donde la fibra no llega. Estudio de viabilidad del enlace, selección de equipos, instalación en torre y certificación de la señal con documentación.", Icon: Radio,
    features: [
      { Icon: Radio, title: "Estudio de viabilidad", description: "Perfil del terreno, zona de Fresnel y cálculo de disponibilidad antes de comprar nada." },
      { Icon: Radio, title: "Instalación en torre", description: "Montaje de mástiles, soportes y equipos con alineación precisa." },
      { Icon: Radio, title: "Alineación y certificación", description: "Medición de la señal, throughput y latencia. Entrega con informe firmado." },
      { Icon: Radio, title: "Bandas licenciadas y no licenciadas", description: "5 GHz, 60 GHz o enlace licenciado según distancia y necesidad." },
      { Icon: Radio, title: "Redundancia y respaldo", description: "Enlaces en anillo o respaldo 4G/5G para que la sede no se quede sin servicio." },
      { Icon: Radio, title: "Monitorización continua", description: "SNMP y alertas de degradación de señal antes de que afecte al negocio." },
    ],
    techStack: ["Ubiquiti", "MikroTik", "Cambium", "Mimosa", "Siklu", "Huawei"], related: ["redes-de-datos", "mantenimiento"],
    metadata: { title: "Radio enlaces punto a punto y multipunto", description: "Diseño, instalación y certificación de radio enlaces. Enlaces microondas punto a punto y multipunto con estudio de viabilidad y monitorización." },
  },
  "fibra-optica": {
    slug: "fibra-optica", index: "02", eyebrow: "FIBRA ÓPTICA", category: "Fibra óptica",
    title: "Despliegue y fusión de fibra óptica certificada.", titleShort: "Fibra óptica", lead: "Tendido, fusión y certificación de fibra para FTTH, FTTC y redes troncales.", description: "Desplegamos redes de fibra óptica de extremo a extremo: tendido aéreo y soterrado, fusión, conectorizado y certificación con OTDR. Redes FTTH para operadoras, troncales de alta capacidad y enlaces de última milla.", Icon: Cable,
    features: [
      { Icon: Cable, title: "Despliegue FTTH/FTTC", description: "Redes de acceso hasta el abonado: CTOs, distribuidores y acometidas." },
      { Icon: Cable, title: "Fusión y conectorizado", description: "Empalmes por fusión y conectores de baja pérdida, con control de calidad." },
      { Icon: Cable, title: "Certificación OTDR", description: "Medición de cada tramo con OTDR y certificación por pérdida y reflectancia." },
      { Icon: Cable, title: "Tendido aéreo y soterrado", description: "Canalización, microzanja, tendido en fachada o aéreo según la planta." },
      { Icon: Cable, title: "Redes troncales", description: "Enlaces de alta capacidad entre nodos y centrales." },
      { Icon: Cable, title: "Documentación de planta", description: "Planos, esquemas y registros de cada fusión para el mantenimiento futuro." },
    ],
    techStack: ["Fujikura", "Sumitomo", "OTDR", "Empalmadoras", "Fluke"], related: ["redes-de-datos", "mantenimiento"],
    metadata: { title: "Despliegue y fusión de fibra óptica", description: "Tendido, fusión y certificación OTDR de fibra óptica. Redes FTTH/FTTC y troncales con documentación de planta." },
  },
  "videovigilancia": {
    slug: "videovigilancia", index: "03", eyebrow: "VIDEOVIGILANCIA", category: "Videovigilancia",
    title: "Cámaras IP y control de accesos con visión clara.", titleShort: "Videovigilancia", lead: "Sistemas de CCTV, cámaras IP, control de accesos y videoanalítica para instalaciones y empresas.", description: "Instalamos sistemas de videovigilancia y control de accesos: cámaras IP, NVR, grabación centralizada, videoanalítica y control de accesos por tarjeta o biometría. Acceso remoto seguro desde el móvil y el ordenador.", Icon: Cctv,
    features: [
      { Icon: Cctv, title: "Cámaras IP y NVR", description: "Cámaras de red con grabación en NVR dimensionado para los días de retención que pidas." },
      { Icon: Cctv, title: "Control de accesos", description: "Lectores de tarjeta, biometría e intercomunicadores. Registro de entradas y salidas." },
      { Icon: Cctv, title: "Videoanalítica", description: "Detección de intrusión, cruce de línea, conteo de personas y reconocimiento de matrículas." },
      { Icon: Cctv, title: "Grabación centralizada", description: "Almacenamiento local o en nube con copia redundante y exportación forense." },
      { Icon: Cctv, title: "Acceso remoto seguro", description: "Visualización en directo y grabaciones desde el móvil con cifrado." },
      { Icon: Cctv, title: "Integración con alarmas", description: "Conexión con centrales de alarma y verificación visual de eventos." },
    ],
    techStack: ["Hikvision", "Dahua", "Axis", "Ubiquiti Protect", "Milestone"], related: ["mantenimiento", "redes-de-datos"],
    metadata: { title: "Videovigilancia y control de accesos", description: "Cámaras IP, CCTV, control de accesos y videoanalítica. Grabación centralizada y acceso remoto seguro." },
  },
  "redes-de-datos": {
    slug: "redes-de-datos", index: "04", eyebrow: "REDES DE DATOS", category: "Redes de datos",
    title: "Redes de datos que no se caen cuando más importa.", titleShort: "Redes de datos", lead: "Cableado estructurado, switching, WiFi corporativo y segmentación de red.", description: "Diseñamos e instalamos redes de datos completas: cableado estructurado, switches, puntos de acceso WiFi y segmentación por VLAN. Redes preparadas para crecer, con certificación de cada enlace y documentación.", Icon: Network,
    features: [
      { Icon: Network, title: "Cableado estructurado", description: "Categoría 6/6A y fibra interior, certificado por enlace con informe." },
      { Icon: Network, title: "Switching y routing", description: "Núcleo y acceso con redundancia, QoS y alta disponibilidad." },
      { Icon: Network, title: "WiFi corporativo", description: "Cobertura medida, roaming sin cortes y segmentación de invitados." },
      { Icon: Network, title: "Segmentación y VLANs", description: "Separación de tráfico por departamento, IoT y videovigilancia." },
      { Icon: Network, title: "Certificación de enlaces", description: "Cada cable probado y certificado antes de la entrega." },
      { Icon: Network, title: "Documentación", description: "Esquema de red, IPs, VLANs y credenciales entregadas en un documento." },
    ],
    techStack: ["Cisco", "MikroTik", "Ubiquiti UniFi", "Aruba", "Ruckus"], related: ["fibra-optica", "radio-enlaces", "telefonia-ip"],
    metadata: { title: "Redes de datos y cableado estructurado", description: "Cableado estructurado, switching, WiFi corporativo y segmentación por VLAN. Redes certificadas y documentadas." },
  },
  "telefonia-ip": {
    slug: "telefonia-ip", index: "05", eyebrow: "TELEFONÍA IP", category: "Telefonía IP",
    title: "Telefonía IP sin sorpresas en la factura.", titleShort: "Telefonía IP", lead: "Centralitas IP, VoIP y telefonía en la nube para oficinas y delegaciones.", description: "Montamos centralitas IP y sistemas de telefonía VoIP: extensiones, colas, grabación, integración con CRM y numeración. Telefonía fiable con monitorización de llamadas y soporte.", Icon: Phone,
    features: [
      { Icon: Phone, title: "Centralitas IP", description: "Asterisk, 3CX o centralita en la nube con extensiones ilimitadas." },
      { Icon: Phone, title: "VoIP y numeración", description: "Portabilidad y numeración fija/móvil, con enrutamiento inteligente." },
      { Icon: Phone, title: "Colas y grabación", description: "Colas de llamadas, música en espera y grabación opcional conforme a la ley." },
      { Icon: Phone, title: "Integración con CRM", description: "Ficha del cliente en pantalla al entrar la llamada. Click-to-call." },
      { Icon: Phone, title: "Softphones y móvil", description: "Teléfonos físicos, softphone de escritorio y app para el móvil." },
      { Icon: Phone, title: "Monitorización y soporte", description: "Estado de las líneas en tiempo real y soporte con SLA." },
    ],
    techStack: ["Asterisk", "FreePBX", "3CX", "Grandstream", "Yealink"], related: ["redes-de-datos", "mantenimiento"],
    metadata: { title: "Telefonía IP y centralitas VoIP", description: "Centralitas IP, VoIP, colas, grabación e integración con CRM. Telefonía fiable con monitorización y soporte." },
  },
  "mantenimiento": {
    slug: "mantenimiento", index: "06", eyebrow: "MANTENIMIENTO", category: "Mantenimiento",
    title: "Infraestructura vigilada y mantenida, no abandonada.", titleShort: "Mantenimiento", lead: "Mantenimiento preventivo y correctivo con monitorización remota y SLA.", description: "Mantenimiento preventivo y correctivo de la infraestructura: visitas programadas, monitorización remota, sustitución de equipos y soporte con SLA. Avisamos antes de que falle, no después.", Icon: Wrench,
    features: [
      { Icon: Wrench, title: "Preventivo programado", description: "Visitas periódicas, revisión de equipos y limpieza de cabeceras." },
      { Icon: Wrench, title: "Correctivo con SLA", description: "Tiempo de respuesta y resolución comprometido por contrato." },
      { Icon: Wrench, title: "Monitorización 24/7", description: "Supervisión remota de enlaces, cámaras y red con alertas." },
      { Icon: Wrench, title: "Sustitución de equipos", description: "Stock de recambio para restablecer el servicio rápido." },
      { Icon: Wrench, title: "Informes de estado", description: "Informe periódico del estado de la infraestructura y recomendaciones." },
      { Icon: Wrench, title: "Soporte remoto", description: "Primera intervención en remoto para resolver sin desplazamiento." },
    ],
    techStack: ["PRTG", "Zabbix", "Uptime Kuma", "The Dude", "Nagios"], related: ["videovigilancia", "radio-enlaces"],
    metadata: { title: "Mantenimiento de infraestructura de telecomunicaciones", description: "Mantenimiento preventivo y correctivo, monitorización 24/7, sustitución de equipos y soporte con SLA." },
  },
};

export const serviceList = Object.values(services);
export const SERVICE_ICON_MAP = {
  "radio-enlaces": Radio,
  "fibra-optica": Cable,
  "videovigilancia": Cctv,
  "redes-de-datos": Network,
  "telefonia-ip": Phone,
  "mantenimiento": Wrench,
} satisfies Record<ServiceSlug, LucideIcon>;
