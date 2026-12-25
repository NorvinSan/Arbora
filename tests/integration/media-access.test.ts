import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { config } from "dotenv";
import { Pool } from "pg";

config({ path: ".env.local", quiet: true });

test("archivos: caché con ETag solo tras comprobar el acceso, y edición de fotos", { timeout: 60_000 }, async () => {
  const { DATABASE_URL: url, BETTER_AUTH_URL: baseURL } = process.env;
  assert.ok(url && baseURL, "Configura .env.local y arranca la app antes de esta prueba.");
  assert.ok([url, baseURL].every((value) => ["localhost", "127.0.0.1"].includes(new URL(value).hostname)));
  const { uploadPhoto, updatePhoto, deletePhoto, getPersonPhotos } = await import("../../src/lib/person-media");
  const pool = new Pool({ connectionString: url });
  const [treeId, otherTree, first, second, foreign] = Array.from({ length: 5 }, () => randomUUID());
  const emails = ["owner", "stranger"].map((name) => `arbora-media-${name}-${treeId}@example.invalid`);
  const ip = `100.66.${parseInt(treeId.slice(0, 2), 16)}.${parseInt(treeId.slice(2, 4), 16)}`;
  let ownerId = "", photoId = "";
  try {
    const cookies: string[] = [];
    for (const email of emails) {
      const response: Response = await fetch(new URL("/api/auth/sign-up/email", baseURL), { method: "POST",
        headers: { "Content-Type": "application/json", Origin: new URL(baseURL).origin, "X-Forwarded-For": ip },
        body: JSON.stringify({ name: "Prueba", email, password: `dev-${randomUUID()}` }) });
      assert.equal(response.status, 200, await response.clone().text());
      ownerId ||= (await response.json()).user.id;
      cookies.push(response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; "));
    }
    const [owner, stranger] = cookies;
    await pool.query("insert into family_tree (id, owner_id, name) values ($1, $2, 'Árbol'), ($3, $2, 'Otro')", [treeId, ownerId, otherTree]);
    for (const [id, tree] of [[first, treeId], [second, treeId], [foreign, otherTree]]) await pool.query("insert into person (id, tree_id, display_name) values ($1, $2, 'Familiar')", [id, tree]);
    const upload = await uploadPhoto(ownerId, treeId, new File([Uint8Array.from([255, 216, 255, 0])], "familia.jpg", { type: "image/jpeg" }), "", [first]);
    assert.ok(upload.ok);
    photoId = upload.id;

    const get = (cookie?: string, match?: string) => fetch(new URL(`/api/trees/${treeId}/media/${photoId}`, baseURL), { headers: { ...(cookie && { Cookie: cookie }), ...(match && { "If-None-Match": match }) } });
    const full = await get(owner);
    assert.equal(full.status, 200);
    assert.equal(full.headers.get("cache-control"), "private, no-cache");
    const etag = full.headers.get("etag");
    assert.ok(etag);
    const unchanged = await get(owner, etag);
    assert.equal(unchanged.status, 304);
    assert.equal((await unchanged.arrayBuffer()).byteLength, 0);
    assert.equal((await get(owner, `W/${etag}`)).status, 304);
    assert.equal((await get(owner, `"${randomUUID()}"`)).status, 200);
    assert.equal((await get(stranger, etag)).status, 404, "Conocer el ETag no da acceso.");
    assert.equal((await get(undefined, etag)).status, 401);

    const edit = { treeId, mediaId: photoId, description: "En la playa", personIds: [second] };
    assert.equal((await updatePhoto(randomUUID(), edit)).ok, false);
    assert.equal((await updatePhoto(ownerId, { ...edit, personIds: [second, foreign] })).ok, false);
    assert.equal((await getPersonPhotos(treeId, first)).length, 1, "Un cambio rechazado conserva a las personas.");
    assert.deepEqual(await updatePhoto(ownerId, edit), { ok: true });
    assert.equal((await getPersonPhotos(treeId, first)).length, 0);
    assert.equal((await getPersonPhotos(treeId, second))[0].description, "En la playa");
  } finally {
    if (photoId) await deletePhoto(ownerId, treeId, photoId);
    await pool.query("delete from family_tree where id in ($1, $2)", [treeId, otherTree]);
    await pool.query('delete from "user" where email = any($1::text[])', [emails]);
    await pool.end();
  }
});
