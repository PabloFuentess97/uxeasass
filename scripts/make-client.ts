import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { hash } from '@node-rs/argon2';
import { users, customerUsers, customers } from '../src/lib/db/schema';
import { eq } from 'drizzle-orm';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL no definido');
  const client = postgres(url, { max: 1 });
  const db = drizzle(client);

  const email = 'cliente@wyweb.net';
  const passwordHash = await hash('ClienteWyweb123!', {
    algorithm: 2,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  // Crear o reusar el usuario cliente
  let userId: string;
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing) {
    userId = existing.id;
    console.log('usuario ya existía:', userId);
  } else {
    const [created] = await db
      .insert(users)
      .values({
        email,
        name: 'Cliente Demo',
        role: 'client_admin',
        passwordHash,
        emailVerified: new Date(),
      })
      .returning({ id: users.id });
    userId = created!.id;
    console.log('usuario creado:', userId);
  }

  // Vincular al primer cliente
  const [customer] = await db
    .select({ id: customers.id, name: customers.legalName })
    .from(customers)
    .limit(1);
  if (!customer) throw new Error('No hay clientes en la BD');
  const [link] = await db
    .insert(customerUsers)
    .values({ customerId: customer.id, userId, customerRole: 'admin' })
    .onConflictDoNothing()
    .returning({ customerId: customerUsers.customerId });
  console.log(
    link
      ? `vinculado al cliente ${customer.name} (${customer.id})`
      : `ya estaba vinculado al cliente ${customer.name}`,
  );

  await client.end();
  process.exit(0);
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
