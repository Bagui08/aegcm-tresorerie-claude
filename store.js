// Stockage des cotisations dans Neon (Postgres), compatible Vercel.
import { neon } from "@neondatabase/serverless";
import { randomBytes } from "crypto";

const url =
  process.env.DATABASE_URL ||
  process.env.TRESORIE_DATABASE_URL ||
  process.env.TRESORIE_POSTGRES_URL;

if (!url) {
  throw new Error("Aucune variable de connexion à la base (DATABASE_URL / TRESORIE_DATABASE_URL).");
}

const sql = neon(url);

// Crée la table et l'index une seule fois par instance
let ready;
function init() {
  if (!ready) {
    ready = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS payments (
          reference      TEXT PRIMARY KEY,
          transaction_id TEXT NOT NULL,
          status         TEXT NOT NULL DEFAULT 'pending',
          data           JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          decided_at     TIMESTAMPTZ
        )`;
      // Un ID de transaction ne peut être utilisé qu'une fois (hors paiements rejetés)
      await sql`
        CREATE UNIQUE INDEX IF NOT EXISTS payments_txn_unique
        ON payments (transaction_id) WHERE status <> 'rejected'`;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

function toPayment(row) {
  return {
    ...row.data,
    reference: row.reference,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    decidedAt: row.decided_at ? new Date(row.decided_at).toISOString() : null,
  };
}

export async function listPayments() {
  await init();
  const rows = await sql`SELECT * FROM payments ORDER BY created_at DESC`;
  return rows.map(toPayment);
}

export async function findPayment(reference) {
  await init();
  const rows = await sql`SELECT * FROM payments WHERE reference = ${reference} LIMIT 1`;
  return rows[0] ? toPayment(rows[0]) : null;
}

// Crée une cotisation « en attente ». Refuse un ID de transaction déjà utilisé (hors paiements rejetés).
export async function createPayment(data) {
  await init();
  const txn = data.transactionId.toLowerCase();
  const json = JSON.stringify(data);

  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = `AEGCM-${randomBytes(3).toString("hex").toUpperCase()}`;
    try {
      const rows = await sql`
        INSERT INTO payments (reference, transaction_id, status, data)
        VALUES (${reference}, ${txn}, 'pending', ${json}::jsonb)
        RETURNING *`;
      return toPayment(rows[0]);
    } catch (e) {
      if (e.code === "23505") {
        // Doublon d'ID de transaction
        if (e.constraint === "payments_txn_unique") {
          const error = new Error("Cet ID de transaction a déjà été utilisé.");
          error.code = "DUPLICATE";
          throw error;
        }
        // Collision de référence (très rare) : on retente avec une autre
        continue;
      }
      throw e;
    }
  }
  throw new Error("Impossible de générer une référence unique.");
}

export async function updatePaymentStatus(reference, status) {
  await init();
  const decidedAt = status === "pending" ? null : new Date().toISOString();
  const rows = await sql`
    UPDATE payments
    SET status = ${status}, decided_at = ${decidedAt}::timestamptz
    WHERE reference = ${reference}
    RETURNING *`;
  return rows[0] ? toPayment(rows[0]) : null;
}