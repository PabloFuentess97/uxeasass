import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ─── Custom column types
const citext = customType<{ data: string }>({
  dataType() {
    return 'citext';
  },
});

const inet = customType<{ data: string }>({
  dataType() {
    return 'inet';
  },
});

// ─── Enums
export const userRoleEnum = pgEnum('user_role', [
  'staff_admin',
  'staff_agent',
  'client_admin',
  'client_user',
]);
export const customerStatusEnum = pgEnum('customer_status', [
  'active',
  'suspended',
  'archived',
]);
export const customerRoleEnum = pgEnum('customer_role', ['admin', 'viewer']);
export const brandEnum = pgEnum('brand', ['wyweb']);
export const serviceCategoryEnum = pgEnum('service_category', [
  'web-design',
  'saas',
  'ecommerce',
  'seo',
  'maintenance',
  'branding',
]);
export const serviceStatusEnum = pgEnum('service_status', [
  'active',
  'pending',
  'suspended',
  'terminated',
]);
export const slaTierEnum = pgEnum('sla_tier', [
  'none',
  'bronze',
  'silver',
  'gold',
  'platinum',
]);
export const invoiceStatusEnum = pgEnum('invoice_status', [
  'draft',
  'issued',
  'paid',
  'overdue',
  'cancelled',
]);
export const ticketStatusEnum = pgEnum('ticket_status', [
  'open',
  'in_progress',
  'waiting_customer',
  'resolved',
  'closed',
]);
export const priorityEnum = pgEnum('priority', ['low', 'normal', 'high', 'critical']);
export const docCategoryEnum = pgEnum('doc_category', [
  'contract',
  'certificate',
  'report',
  'other',
]);
export const leadStatusEnum = pgEnum('lead_status', [
  'new',
  'contacted',
  'qualified',
  'converted',
  'discarded',
]);

// ─── Auth.js standard tables (drizzle adapter)
export const users = pgTable('users', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  email: citext('email').notNull().unique(),
  emailVerified: timestamp('email_verified_at', { withTimezone: true }),
  passwordHash: text('password_hash'),
  name: text('name').notNull(),
  image: text('avatar_url'),
  role: userRoleEnum('role').notNull().default('client_user'),
  themePreference: text('theme_preference').notNull().default('system'),
  densityPreference: text('density_preference').notNull().default('comfortable'),
  language: text('language').notNull().default('es-ES'),
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
  twoFactorSecret: text('two_factor_secret'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const accounts = pgTable(
  'accounts',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  'verification_tokens',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

export const passwordResetTokens = pgTable('password_reset_tokens', {
  token: text('token').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Customers
export const customers = pgTable(
  'customers',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    cif: text('cif').notNull().unique(),
    legalName: text('legal_name').notNull(),
    tradeName: text('trade_name'),
    emailBilling: citext('email_billing').notNull(),
    phone: text('phone'),
    addressLine1: text('address_line1').notNull(),
    addressLine2: text('address_line2'),
    postalCode: text('postal_code').notNull(),
    city: text('city').notNull(),
    province: text('province').notNull(),
    country: text('country').notNull().default('ES'),
    iban: text('iban'),
    status: customerStatusEnum('status').notNull().default('active'),
    brand: brandEnum('brand').notNull().default('wyweb'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('customers_cif_idx').on(t.cif),
    index('customers_status_idx').on(t.status),
  ],
);

export const customerUsers = pgTable(
  'customer_users',
  {
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    customerRole: customerRoleEnum('customer_role').notNull().default('viewer'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.customerId, t.userId] })],
);

// ─── Credenciales cifradas
export const credentialTypeEnum = pgEnum('credential_type', ['vps', 'ssh', 'database', 'api', 'ftp', 'otro']);
export const credentials = pgTable('credentials', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  customerId: uuid('customer_id').notNull().references(() => customers.id),
  name: text('name').notNull(),
  type: credentialTypeEnum('type').notNull().default('vps'),
  host: text('host'),
  port: text('port'),
  username: text('username'),
  secretEncrypted: text('secret_encrypted').notNull(),
  visibleToClient: boolean('visible_to_client').notNull().default(false),
  notes: text('notes'),
  createdByUserId: uuid('created_by_user_id').notNull().references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [index('credentials_customer_idx').on(t.customerId)]);

// ─── Services
export const services = pgTable(
  'services',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    code: text('code').notNull().unique(),
    category: serviceCategoryEnum('category').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    status: serviceStatusEnum('status').notNull().default('pending'),
    slaTier: slaTierEnum('sla_tier').notNull().default('none'),
    startedAt: date('started_at'),
    endedAt: date('ended_at'),
    nextBillingAt: date('next_billing_at'),
    monthlyFeeCents: integer('monthly_fee_cents'),
    metadata: jsonb('metadata').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('services_customer_idx').on(t.customerId),
    index('services_status_idx').on(t.status),
  ],
);

// ─── Invoices
export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    number: text('number').notNull().unique(),
    series: text('series').notNull().default('A'),
    status: invoiceStatusEnum('status').notNull().default('draft'),
    issuedAt: date('issued_at'),
    dueAt: date('due_at'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    paymentUrl: text('payment_url'),
    stripeCheckoutSessionId: text('stripe_checkout_session_id'),
    paymentMethod: text('payment_method'),
    paymentId: text('payment_id'),
    subtotalCents: bigint('subtotal_cents', { mode: 'number' }).notNull().default(0),
    vatCents: bigint('vat_cents', { mode: 'number' }).notNull().default(0),
    irpfCents: bigint('irpf_cents', { mode: 'number' }).notNull().default(0),
    totalCents: bigint('total_cents', { mode: 'number' }).notNull().default(0),
    verifactuHash: text('verifactu_hash'),
    verifactuPrevHash: text('verifactu_prev_hash'),
    verifactuQr: text('verifactu_qr'),
    pdfStorageKey: text('pdf_storage_key'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('invoices_customer_idx').on(t.customerId),
    index('invoices_status_idx').on(t.status),
    uniqueIndex('invoices_number_idx').on(t.number),
  ],
);

export const invoiceLines = pgTable('invoice_lines', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  invoiceId: uuid('invoice_id')
    .notNull()
    .references(() => invoices.id, { onDelete: 'cascade' }),
  description: text('description').notNull(),
  serviceId: uuid('service_id').references(() => services.id),
  quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull().default('1'),
  unitPriceCents: bigint('unit_price_cents', { mode: 'number' }).notNull(),
  vatRate: numeric('vat_rate', { precision: 5, scale: 2 }).notNull().default('21.00'),
  irpfRate: numeric('irpf_rate', { precision: 5, scale: 2 }).notNull().default('0.00'),
  subtotalCents: bigint('subtotal_cents', { mode: 'number' }).notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

// ─── Contracts
export const contractStatusEnum = pgEnum('contract_status', [
  'draft', 'sent', 'signed', 'declined', 'expired',
]);

export const contracts = pgTable('contracts', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  customerId: uuid('customer_id').notNull().references(() => customers.id),
  number: text('number').notNull().unique(),
  title: text('title').notNull(),
  status: contractStatusEnum('status').notNull().default('draft'),
  terms: text('terms').notNull(),
  validFrom: date('valid_from'),
  validUntil: date('valid_until'),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  signedAt: timestamp('signed_at', { withTimezone: true }),
  signedByUserId: uuid('signed_by_user_id').references(() => users.id),
  signedName: text('signed_name'),
  signedIp: inet('signed_ip'),
  pdfStorageKey: text('pdf_storage_key'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [
  index('contracts_customer_idx').on(t.customerId),
  index('contracts_status_idx').on(t.status),
]);

export const contractItems = pgTable('contract_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  contractId: uuid('contract_id').notNull().references(() => contracts.id, { onDelete: 'cascade' }),
  description: text('description').notNull(),
  serviceId: uuid('service_id').references(() => services.id),
  quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull().default('1'),
  unitPriceCents: bigint('unit_price_cents', { mode: 'number' }).notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
}, (t) => [index('contract_items_contract_idx').on(t.contractId)]);

export const contractEvents = pgTable('contract_events', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  contractId: uuid('contract_id').notNull().references(() => contracts.id, { onDelete: 'cascade' }),
  actorUserId: uuid('actor_user_id').references(() => users.id),
  action: text('action').notNull(),
  ip: inet('ip'),
  meta: jsonb('meta').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('contract_events_contract_idx').on(t.contractId)]);

export const quoteStatusEnum = pgEnum('quote_status', [
  'draft', 'sent', 'accepted', 'rejected', 'expired',
]);

export const quotes = pgTable('quotes', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  customerId: uuid('customer_id').notNull().references(() => customers.id),
  number: text('number').notNull().unique(),
  title: text('title').notNull(),
  status: quoteStatusEnum('status').notNull().default('draft'),
  notes: text('notes'),
  validUntil: date('valid_until'),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  acceptedByUserId: uuid('accepted_by_user_id').references(() => users.id),
  invoiceId: uuid('invoice_id').references(() => invoices.id),
  pdfStorageKey: text('pdf_storage_key'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [
  index('quotes_customer_idx').on(t.customerId),
  index('quotes_status_idx').on(t.status),
]);

export const quoteItems = pgTable('quote_items', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  quoteId: uuid('quote_id').notNull().references(() => quotes.id, { onDelete: 'cascade' }),
  description: text('description').notNull(),
  serviceId: uuid('service_id').references(() => services.id),
  quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull().default('1'),
  unitPriceCents: bigint('unit_price_cents', { mode: 'number' }).notNull(),
  vatRate: numeric('vat_rate', { precision: 5, scale: 2 }).notNull().default('21.00'),
  irpfRate: numeric('irpf_rate', { precision: 5, scale: 2 }).notNull().default('0.00'),
  sortOrder: integer('sort_order').notNull().default(0),
}, (t) => [index('quote_items_quote_idx').on(t.quoteId)]);

export const quoteEvents = pgTable('quote_events', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  quoteId: uuid('quote_id').notNull().references(() => quotes.id, { onDelete: 'cascade' }),
  actorUserId: uuid('actor_user_id').references(() => users.id),
  action: text('action').notNull(),
  ip: inet('ip'),
  meta: jsonb('meta').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('quote_events_quote_idx').on(t.quoteId)]);

// ─── Tickets
export const tickets = pgTable(
  'tickets',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    number: text('number').notNull().unique(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    openedByUserId: uuid('opened_by_user_id')
      .notNull()
      .references(() => users.id),
    assignedToUserId: uuid('assigned_to_user_id').references(() => users.id),
    serviceId: uuid('service_id').references(() => services.id),
    subject: text('subject').notNull(),
    status: ticketStatusEnum('status').notNull().default('open'),
    priority: priorityEnum('priority').notNull().default('normal'),
    slaDueAt: timestamp('sla_due_at', { withTimezone: true }),
    firstResponseAt: timestamp('first_response_at', { withTimezone: true }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('tickets_customer_idx').on(t.customerId),
    index('tickets_assignee_idx').on(t.assignedToUserId),
    index('tickets_status_idx').on(t.status),
  ],
);

export const ticketSurveys = pgTable('ticket_surveys', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  ticketId: uuid('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
  score: integer('score').notNull(),
  comment: text('comment'),
  respondentUserId: uuid('respondent_user_id').notNull().references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('ticket_surveys_ticket_idx').on(t.ticketId),
  check('ticket_surveys_score_check', sql`${t.score} between 0 and 10`),
]);

export const ticketMessages = pgTable(
  'ticket_messages',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id),
    authorRole: text('author_role').notNull(),
    body: text('body').notNull(),
    isInternalNote: boolean('is_internal_note').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('ticket_messages_ticket_idx').on(t.ticketId)],
);

export const ticketAttachments = pgTable('ticket_attachments', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  ticketMessageId: uuid('ticket_message_id')
    .notNull()
    .references(() => ticketMessages.id, { onDelete: 'cascade' }),
  filename: text('filename').notNull(),
  storageKey: text('storage_key').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
});

// ─── Documents
export const documents = pgTable(
  'documents',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    name: text('name').notNull(),
    category: docCategoryEnum('category').notNull().default('other'),
    storageKey: text('storage_key').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    visibleToClient: boolean('visible_to_client').notNull().default(true),
    uploadedByUserId: uuid('uploaded_by_user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('documents_customer_idx').on(t.customerId)],
);

// ─── Leads
export const leads = pgTable(
  'leads',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    name: text('name').notNull(),
    email: citext('email').notNull(),
    phone: text('phone'),
    company: text('company'),
    message: text('message').notNull(),
    source: text('source').notNull().default('web-contact'),
    status: leadStatusEnum('status').notNull().default('new'),
    convertedToCustomerId: uuid('converted_to_customer_id').references(() => customers.id),
    assignedToUserId: uuid('assigned_to_user_id').references(() => users.id),
    notes: text('notes'),
    ip: inet('ip'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('leads_status_idx').on(t.status),
    index('leads_email_idx').on(t.email),
  ],
);

// ─── Audit
// ─── Settings (singleton: una sola fila id=1)
export const settings = pgTable('settings', {
  id: integer('id').primaryKey().default(1),
  recurringBillingEnabled: boolean('recurring_billing_enabled').notNull().default(false),
  recurringBillingAutoIssue: boolean('recurring_billing_auto_issue').notNull().default(false),
  verifactuEnabled: boolean('verifactu_enabled').notNull().default(false),
  verifactuMode: text('verifactu_mode').notNull().default('no-verifactu'),
  // Empresa
  companyLegalName: text('company_legal_name').notNull().default('Wyweb S.L.'),
  companyTradeName: text('company_trade_name'),
  companyCif: text('company_cif').notNull().default(''),
  companyEmail: citext('company_email').notNull().default(''),
  companyPhone: text('company_phone'),
  companyWebsite: text('company_website'),
  companyLogoUrl: text('company_logo_url'),
  companyAddressLine1: text('company_address_line1').notNull().default(''),
  companyAddressLine2: text('company_address_line2'),
  companyPostalCode: text('company_postal_code').notNull().default(''),
  companyCity: text('company_city').notNull().default(''),
  companyProvince: text('company_province').notNull().default(''),
  companyCountry: text('company_country').notNull().default('ES'),
  // Datos bancarios para emisión de facturas
  bankIban: text('bank_iban'),
  bankSwiftBic: text('bank_swift_bic'),
  bankName: text('bank_name'),
  // Facturación
  invoicePrefix: text('invoice_prefix').notNull().default('UXE'),
  invoiceSeries: text('invoice_series').notNull().default('A'),
  invoiceNextNumber: integer('invoice_next_number').notNull().default(1),
  invoiceNumberPadding: integer('invoice_number_padding').notNull().default(5),
  invoiceFooter: text('invoice_footer'),
  invoiceDefaultVatRate: numeric('invoice_default_vat_rate', { precision: 5, scale: 2 })
    .notNull()
    .default('21.00'),
  invoiceDefaultPaymentTermsDays: integer('invoice_default_payment_terms_days')
    .notNull()
    .default(30),
  // Email
  emailFromName: text('email_from_name').notNull().default('Wyweb'),
  emailFromAddress: citext('email_from_address').notNull().default('no-reply@wyweb.net'),
  emailReplyTo: citext('email_reply_to'),
  emailFooterHtml: text('email_footer_html'),
  // Plantillas custom: { [key]: { subject: string, body: string } }
  emailTemplates: jsonb('email_templates').notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  updatedByUserId: uuid('updated_by_user_id').references(() => users.id),
});

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: uuid('entity_id'),
    diff: jsonb('diff').notNull().default({}),
    ip: inet('ip'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('audit_actor_idx').on(t.actorUserId),
    index('audit_entity_idx').on(t.entityType, t.entityId),
    index('audit_created_idx').on(t.createdAt),
  ],
);

// ─── Relations
export const usersRelations = relations(users, ({ many }) => ({
  customerUsers: many(customerUsers),
  openedTickets: many(tickets, { relationName: 'opener' }),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  users: many(customerUsers),
  services: many(services),
  projects: many(projects),
  invoices: many(invoices),
  contracts: many(contracts),
  quotes: many(quotes),
  tickets: many(tickets),
  documents: many(documents),
}));

export const customerUsersRelations = relations(customerUsers, ({ one }) => ({
  customer: one(customers, {
    fields: [customerUsers.customerId],
    references: [customers.id],
  }),
  user: one(users, { fields: [customerUsers.userId], references: [users.id] }),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  customer: one(customers, {
    fields: [invoices.customerId],
    references: [customers.id],
  }),
  lines: many(invoiceLines),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  customer: one(customers, {
    fields: [tickets.customerId],
    references: [customers.id],
  }),
  openedBy: one(users, {
    fields: [tickets.openedByUserId],
    references: [users.id],
    relationName: 'opener',
  }),
  assignedTo: one(users, {
    fields: [tickets.assignedToUserId],
    references: [users.id],
    relationName: 'assignee',
  }),
  messages: many(ticketMessages),
}));

// ─── Types
export type Lead = typeof leads.$inferSelect;
export type NewLead = typeof leads.$inferInsert;
export type Customer = typeof customers.$inferSelect;
export type User = typeof users.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type NewSettings = typeof settings.$inferInsert;

export const contractsRelations = relations(contracts, ({ one, many }) => ({
  customer: one(customers, { fields: [contracts.customerId], references: [customers.id] }),
  signedBy: one(users, { fields: [contracts.signedByUserId], references: [users.id] }),
  items: many(contractItems),
  events: many(contractEvents),
}));
export const contractItemsRelations = relations(contractItems, ({ one }) => ({
  contract: one(contracts, { fields: [contractItems.contractId], references: [contracts.id] }),
  service: one(services, { fields: [contractItems.serviceId], references: [services.id] }),
}));
export const contractEventsRelations = relations(contractEvents, ({ one }) => ({
  contract: one(contracts, { fields: [contractEvents.contractId], references: [contracts.id] }),
  actor: one(users, { fields: [contractEvents.actorUserId], references: [users.id] }),
}));
export type Contract = typeof contracts.$inferSelect;
export type ContractItem = typeof contractItems.$inferSelect;

export const quotesRelations = relations(quotes, ({ one, many }) => ({
  customer: one(customers, { fields: [quotes.customerId], references: [customers.id] }),
  invoice: one(invoices, { fields: [quotes.invoiceId], references: [invoices.id] }),
  acceptedBy: one(users, { fields: [quotes.acceptedByUserId], references: [users.id] }),
  items: many(quoteItems),
  events: many(quoteEvents),
}));
export const quoteItemsRelations = relations(quoteItems, ({ one }) => ({
  quote: one(quotes, { fields: [quoteItems.quoteId], references: [quotes.id] }),
  service: one(services, { fields: [quoteItems.serviceId], references: [services.id] }),
}));
export const quoteEventsRelations = relations(quoteEvents, ({ one }) => ({
  quote: one(quotes, { fields: [quoteEvents.quoteId], references: [quotes.id] }),
  actor: one(users, { fields: [quoteEvents.actorUserId], references: [users.id] }),
}));
export type Quote = typeof quotes.$inferSelect;
export type QuoteItem = typeof quoteItems.$inferSelect;

// ─── Monitorización
export const siteStatusEnum = pgEnum('site_status', ['up', 'down', 'unknown']);
export const monitoredSites = pgTable('monitored_sites', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  customerId: uuid('customer_id').notNull().references(() => customers.id),
  name: text('name').notNull(),
  url: text('url').notNull(),
  domain: text('domain'),
  checkIntervalMinutes: integer('check_interval_minutes').notNull().default(5),
  enabled: boolean('enabled').notNull().default(true),
  lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
  lastStatus: siteStatusEnum('last_status').notNull().default('unknown'),
  domainExpiresAt: date('domain_expires_at'),
  sslExpiresAt: date('ssl_expires_at'),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [index('monitored_sites_customer_idx').on(t.customerId), index('monitored_sites_enabled_idx').on(t.enabled)]);

export const monitoringChecks = pgTable('monitoring_checks', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  siteId: uuid('site_id').notNull().references(() => monitoredSites.id, { onDelete: 'cascade' }),
  checkedAt: timestamp('checked_at', { withTimezone: true }).notNull().defaultNow(),
  up: boolean('up').notNull(),
  httpStatus: integer('http_status'),
  responseTimeMs: integer('response_time_ms'),
  error: text('error'),
}, (t) => [index('monitoring_checks_site_checked_idx').on(t.siteId, t.checkedAt)]);

export const monitoringAlerts = pgTable('monitoring_alerts', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  siteId: uuid('site_id').notNull().references(() => monitoredSites.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  severity: text('severity').notNull(),
  message: text('message').notNull(),
  acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('monitoring_alerts_site_type_idx').on(t.siteId, t.type)]);

export type MonitoredSite = typeof monitoredSites.$inferSelect;

// ─── Proyectos e hitos
export const projectStatusEnum = pgEnum('project_status', ['planned', 'in_progress', 'on_hold', 'completed', 'cancelled']);
export const milestoneStatusEnum = pgEnum('milestone_status', ['pending', 'in_progress', 'completed']);
export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  customerId: uuid('customer_id').notNull().references(() => customers.id),
  name: text('name').notNull(),
  description: text('description'),
  status: projectStatusEnum('status').notNull().default('planned'),
  startDate: date('start_date'),
  dueDate: date('due_date'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [index('projects_customer_idx').on(t.customerId)]);
export const milestones = pgTable('milestones', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  status: milestoneStatusEnum('status').notNull().default('pending'),
  dueDate: date('due_date'),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('milestones_project_idx').on(t.projectId)]);
export const projectsRelations = relations(projects, ({ one, many }) => ({
  customer: one(customers, { fields: [projects.customerId], references: [customers.id] }),
  milestones: many(milestones),
}));
export const milestonesRelations = relations(milestones, ({ one }) => ({
  project: one(projects, { fields: [milestones.projectId], references: [projects.id] }),
}));

// Historial inmutable de contratos y presupuestos.
export type DocumentSnapshot = {
  title: string;
  terms?: string;
  notes?: string | null;
  validFrom: string | null;
  validUntil: string | null;
  items: { description: string; quantity: number; unitPriceCents: number; vatRate: number | null; irpfRate: number | null; serviceId: string | null }[];
};
export const documentVersions = pgTable('document_versions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  entityType: text('entity_type').$type<'contract' | 'quote'>().notNull(),
  entityId: uuid('entity_id').notNull(),
  versionNumber: integer('version_number').notNull(),
  snapshot: jsonb('snapshot').$type<DocumentSnapshot>().notNull(),
  actorUserId: uuid('actor_user_id').notNull().references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('document_versions_entity_idx').on(t.entityType, t.entityId),
  uniqueIndex('document_versions_number_idx').on(t.entityType, t.entityId, t.versionNumber),
  check('document_versions_type_check', sql`${t.entityType} in ('contract', 'quote')`),
]);

// ─── Compras y proveedores
export const expenseCategoryEnum = pgEnum('expense_category', ['hosting', 'software', 'licencias', 'servicios', 'marketing', 'material', 'otro']);
export const purchaseStatusEnum = pgEnum('purchase_status', ['pending', 'paid']);
export const subscriptionStatusEnum = pgEnum('subscription_status', ['active', 'paused', 'cancelled']);
export const billingCycleEnum = pgEnum('billing_cycle', ['monthly', 'annual']);
export const suppliers = pgTable('suppliers', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  name: text('name').notNull(), cif: text('cif'), email: text('email'), phone: text('phone'), notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [uniqueIndex('suppliers_cif_idx').on(t.cif).where(sql`${t.cif} is not null`)]);
export const purchaseInvoices = pgTable('purchase_invoices', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  supplierId: uuid('supplier_id').notNull().references(() => suppliers.id),
  number: text('number').notNull(), issueDate: date('issue_date').notNull(), dueDate: date('due_date'),
  baseCents: bigint('base_cents', { mode: 'number' }).notNull(),
  vatRate: numeric('vat_rate', { precision: 5, scale: 2 }).notNull().default('21.00'),
  vatCents: bigint('vat_cents', { mode: 'number' }).notNull(),
  irpfRate: numeric('irpf_rate', { precision: 5, scale: 2 }).notNull().default('0.00'),
  irpfCents: bigint('irpf_cents', { mode: 'number' }).notNull().default(0),
  totalCents: bigint('total_cents', { mode: 'number' }).notNull(),
  category: expenseCategoryEnum('category').notNull().default('servicios'),
  status: purchaseStatusEnum('status').notNull().default('pending'),
  paidAt: timestamp('paid_at', { withTimezone: true }), notes: text('notes'), fileStorageKey: text('file_storage_key'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [index('purchase_invoices_supplier_idx').on(t.supplierId), index('purchase_invoices_status_idx').on(t.status), index('purchase_invoices_issue_date_idx').on(t.issueDate)]);
export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  supplierId: uuid('supplier_id').notNull().references(() => suppliers.id),
  name: text('name').notNull(), description: text('description'),
  costCents: bigint('cost_cents', { mode: 'number' }).notNull(),
  billingCycle: billingCycleEnum('billing_cycle').notNull().default('monthly'),
  nextBillingAt: date('next_billing_at').notNull(),
  status: subscriptionStatusEnum('status').notNull().default('active'),
  category: expenseCategoryEnum('category').notNull().default('software'), notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [index('subscriptions_supplier_idx').on(t.supplierId), index('subscriptions_status_idx').on(t.status), index('subscriptions_next_billing_idx').on(t.nextBillingAt)]);
export const suppliersRelations = relations(suppliers, ({ many }) => ({ purchaseInvoices: many(purchaseInvoices), subscriptions: many(subscriptions) }));
export const purchaseInvoicesRelations = relations(purchaseInvoices, ({ one }) => ({ supplier: one(suppliers, { fields: [purchaseInvoices.supplierId], references: [suppliers.id] }) }));
export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({ supplier: one(suppliers, { fields: [subscriptions.supplierId], references: [suppliers.id] }) }));

// ─── Activos digitales
export const assetKindEnum = pgEnum('asset_kind', ['logo', 'image', 'document', 'video', 'other']);
export const assets = pgTable('assets', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  customerId: uuid('customer_id').notNull().references(() => customers.id),
  name: text('name').notNull(),
  kind: assetKindEnum('kind').notNull().default('image'),
  storageKey: text('storage_key').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
  notes: text('notes'),
  uploadedByUserId: uuid('uploaded_by_user_id').notNull().references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [index('assets_customer_idx').on(t.customerId), index('assets_kind_idx').on(t.kind)]);
