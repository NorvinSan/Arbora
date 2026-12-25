import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { config } from "dotenv";
import { Pool } from "pg";

config({ path: ".env.local", quiet: true });

test("la política de privacidad se lee sin cuenta y se enlaza antes de registrarse", { timeout: 30_000 }, async () => {
  const baseURL = process.env.BETTER_AUTH_URL;
  assert.ok(baseURL && ["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname), "Arranca la app antes de esta prueba.");
  const response = await fetch(new URL("/privacy", baseURL), { redirect: "manual" });
  assert.equal(response.status, 200);
  assert.deepEqual(response.headers.getSetCookie(), [], "Leerla no debe crear cookies.");
  assert.match(await response.text(), /Datos que se tratan/);
  for (const path of ["/", "/login", "/register"]) assert.match(await (await fetch(new URL(path, baseURL))).text(), /href="\/privacy"/, path);
});

test("los datos de acceso caducados se borran y los vigentes se conservan", { timeout: 30_000 }, async () => {
  const url = process.env.DATABASE_URL;
  assert.ok(url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname), "Usa la base de datos local.");
  const { deleteExpiredAccessData } = await import("../../src/lib/access-retention");
  const pool = new Pool({ connectionString: url });
  const id = randomUUID(), now = Date.now(), hour = 3_600_000;
  try {
    await pool.query('insert into "user" (id, name, email) values ($1, $2, $3)', [id, "Prueba", `arbora-privacy-${id}@example.invalid`]);
    for (const [name, offset] of [["old", -hour], ["live", hour]] as const) {
      await pool.query("insert into session (id, token, user_id, expires_at, updated_at, ip_address) values ($1, $1, $2, $3, now(), '100.66.0.1')", [`${id}-${name}`, id, new Date(now + offset).toISOString()]);
    }
    await pool.query("insert into rate_limit (id, key, count, last_request) values ($1, $1, 1, $2), ($3, $3, 1, $4)", [`${id}-old`, now - 13 * hour, `${id}-live`, now]);
    await deleteExpiredAccessData();
    const { rows } = await pool.query("select id from session where user_id = $1 union all select id from rate_limit where id like $2", [id, `${id}%`]);
    assert.deepEqual(rows.map((row) => row.id), [`${id}-live`, `${id}-live`]);
  } finally {
    await pool.query("delete from rate_limit where id like $1", [`${id}%`]);
    await pool.query('delete from "user" where id = $1', [id]);
    await pool.end();
  }
});
