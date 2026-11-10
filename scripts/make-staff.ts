import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { hash } from '@node-rs/argon2';
import { users } from '../src/lib/db/schema';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL no definido');
  const client = postgres(url, { max: 1 });
  const db = drizzle(client);

  const passwordHash = await hash('WywebAdmin123!', {
    algorithm: 2,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const [created] = await db
    .insert(users)
    .values({
      email: 'admin@wyweb.net',
      name: 'Pablo Fuentes',
      role: 'staff_admin',
      passwordHash,
      emailVerified: new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: users.id, email: users.email, role: users.role });

  console.log(created ? `OK creado ${created.email} (${created.role})` : 'YA EXISTIA o no insertado');
  await client.end();
  process.exit(0);
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
