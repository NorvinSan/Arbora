import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { config } from "dotenv";
import { Pool } from "pg";

config({ path: ".env.local", quiet: true });

test("cuentas, sesiones y aislamiento de árboles con PostgreSQL real", { timeout: 60_000 }, async () => {
  const databaseUrl = process.env.DATABASE_URL;
  const baseURL = process.env.BETTER_AUTH_URL;
  assert.ok(databaseUrl && baseURL, "Configura .env.local y arranca la app antes de esta prueba.");
  assert.ok(["127.0.0.1", "localhost"].includes(new URL(databaseUrl).hostname), "La prueba solo se ejecuta contra PostgreSQL local.");
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname), "La prueba solo se ejecuta contra la app local.");
  const origin = new URL(baseURL).origin;

  const suffix = randomUUID();
  const firstEmail = `arbora-integration-${suffix}@example.invalid`;
  const secondEmail = `arbora-integration-other-${suffix}@example.invalid`;
  const originalPassword = `dev-${randomUUID()}`;
  const changedPassword = `new-${randomUUID()}`;
  const treeId = randomUUID();
  const treeName = `Arbora integration ${suffix}`;
  const testIp = `100.64.${parseInt(suffix.slice(0, 2), 16)}.${parseInt(suffix.slice(2, 4), 16)}`;
  const limiterIp = `100.65.${parseInt(suffix.slice(0, 2), 16)}.${parseInt(suffix.slice(2, 4), 16)}`;
  const pool = new Pool({ connectionString: databaseUrl });

  async function post(path: string, body: object, cookie?: string, ip = testIp) {
    return fetch(new URL(`/api/auth/${path}`, origin), {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin, "X-Forwarded-For": ip, "User-Agent": "ArboraIntegration/1.0", ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(body),
      redirect: "manual",
    });
  }

  function sessionCookie(response: Response) {
    const cookies = response.headers.getSetCookie().map((value) => value.split(";")[0]);
    assert.ok(cookies.some((value) => value.includes("session_token=")), "Better Auth debe devolver una cookie de sesión.");
    return cookies.join("; ");
  }

  try {
    const firstSignUp = await post("sign-up/email", { name: "Ana de prueba", email: firstEmail, password: originalPassword });
    assert.equal(firstSignUp.status, 200, await firstSignUp.text());
    const firstCookie = sessionCookie(firstSignUp);

    const secondSignUp = await post("sign-up/email", { name: "Otra persona", email: secondEmail, password: originalPassword });
    assert.equal(secondSignUp.status, 200, await secondSignUp.text());
    const secondCookie = sessionCookie(secondSignUp);
    const welcome = await fetch(new URL("/dashboard", baseURL), { headers: { Cookie: firstCookie } });
    assert.equal(welcome.status, 200);
    const welcomeBody = await welcome.text();
    assert.match(welcomeBody, /Crear mi primer árbol/);
    assert.match(welcomeBody, /Importar GEDCOM/);
    assert.doesNotMatch(welcomeBody, /id="(?:tree-name|gedcom-file)"/, "El estado vacío no carga formularios hasta elegir una opción.");

    const duplicate = await post("sign-up/email", { name: "Duplicado", email: firstEmail, password: originalPassword });
    assert.equal(duplicate.status, 422, "No se deben registrar dos usuarios con el mismo correo.");
    const blockedRegistration = await post("sign-up/email", { name: "Cuarto intento", email: `blocked-${suffix}@example.invalid`, password: originalPassword });
    assert.equal(blockedRegistration.status, 429, "El registro por HTTP debe tener límite de intentos.");

    const firstSession = await fetch(new URL("/api/auth/get-session", baseURL), { headers: { Cookie: firstCookie } });
    const sessionData = await firstSession.json();
    assert.equal(sessionData.user.email, firstEmail);
    assert.equal(sessionData.session.ipAddress, testIp);
    assert.equal(sessionData.session.userAgent, "ArboraIntegration/1.0");
    await pool.query("INSERT INTO family_tree (id, owner_id, name) VALUES ($1, $2, $3)", [treeId, sessionData.user.id, treeName]);

    const firstDashboard = await fetch(new URL("/dashboard", baseURL), { headers: { Cookie: firstCookie } });
    assert.equal(firstDashboard.status, 200);
    assert.match(await firstDashboard.text(), new RegExp(treeName));
    const existingDashboard = await fetch(new URL("/dashboard", baseURL), { headers: { Cookie: firstCookie } });
    const existingDashboardBody = await existingDashboard.text();
    assert.doesNotMatch(existingDashboardBody, /Crear mi primer árbol/, "La bienvenida solo corresponde a usuarios sin árboles.");
    assert.match(existingDashboardBody, /Nuevo árbol/);
    assert.match(existingDashboardBody, /Abrir árbol/);
    assert.match(existingDashboardBody, /Propietario/);
    assert.doesNotMatch(existingDashboardBody, /id="(?:tree-name|gedcom-file)"/, "La lista no carga formularios de crear o importar de entrada.");

    const secondDashboard = await fetch(new URL("/dashboard", baseURL), { headers: { Cookie: secondCookie } });
    assert.equal(secondDashboard.status, 200);
    assert.doesNotMatch(await secondDashboard.text(), new RegExp(treeName));

    const ownerTree = await fetch(new URL(`/dashboard/trees/${treeId}`, baseURL), { headers: { Cookie: firstCookie } });
    assert.equal(ownerTree.status, 200);
    const emptyOwnerBody = await ownerTree.text();
    assert.match(emptyOwnerBody, new RegExp(treeName));
    assert.match(emptyOwnerBody, /Agregar primera persona/);
    assert.match(emptyOwnerBody, /Retomar guía/);
    const guidedTree = await fetch(new URL(`/dashboard/trees/${treeId}?guide=1`, baseURL), { headers: { Cookie: firstCookie } });
    assert.match(await guidedTree.text(), /Paso 2 · Empieza por una persona/);

    const unauthorizedTree = await fetch(new URL(`/dashboard/trees/${treeId}`, baseURL), { headers: { Cookie: secondCookie } });
    const unauthorizedBody = await unauthorizedTree.text();
    assert.doesNotMatch(unauthorizedBody, new RegExp(treeName), "Otro usuario no puede consultar un árbol privado.");
    assert.match(unauthorizedBody, /Árbol no disponible/, "El usuario no autorizado debe ver el estado de no encontrado.");

    const secondSession = await fetch(new URL("/api/auth/get-session", baseURL), { headers: { Cookie: secondCookie } });
    const secondUser = (await secondSession.json()).user;
    await pool.query("INSERT INTO tree_collaborator (tree_id, user_id, role) VALUES ($1, $2, 'viewer')", [treeId, secondUser.id]);
    const emptyViewer = await fetch(new URL(`/dashboard/trees/${treeId}?guide=1`, baseURL), { headers: { Cookie: secondCookie } });
    const emptyViewerBody = await emptyViewer.text();
    assert.match(emptyViewerBody, /Tienes acceso de lectura/);
    assert.doesNotMatch(emptyViewerBody, /Agregar primera persona/);
    const member = await pool.query("INSERT INTO person (tree_id, display_name) VALUES ($1, 'Persona de prueba') RETURNING id", [treeId]);
    const personId = member.rows[0].id as string;
    await pool.query("INSERT INTO person_event (tree_id, person_id, type, title, year, qualifier, place, description) VALUES ($1, $2, 'education', 'Graduación de prueba', 2001, 'exact', 'Sevilla', 'Terminó sus estudios')", [treeId, personId]);
    const viewerTree = await fetch(new URL(`/dashboard/trees/${treeId}`, baseURL), { headers: { Cookie: secondCookie } });
    assert.equal(viewerTree.status, 200);
    const viewerBody = await viewerTree.text();
    assert.match(viewerBody, /Árbol interactivo/);
    assert.match(viewerBody, /Buscar familiares en este árbol/);
    assert.match(viewerBody, /Tienes acceso de lectura a este árbol/);
    assert.doesNotMatch(viewerBody, /Registrar pareja/, "Un lector no debe ver formularios de edición.");
    assert.doesNotMatch(viewerBody, /Agregar primera persona/);
    const guidedExistingTree = await fetch(new URL(`/dashboard/trees/${treeId}?person=${personId}&guide=1`, baseURL), { headers: { Cookie: firstCookie } });
    const guidedExistingBody = await guidedExistingTree.text();
    assert.match(guidedExistingBody, /Paso 3 · Construye las primeras generaciones/);
    assert.doesNotMatch(guidedExistingBody, /Agregar primera persona/);

    const profilePath = `/dashboard/trees/${treeId}/people/${personId}`;
    const viewerProfile = await fetch(new URL(profilePath, baseURL), { headers: { Cookie: secondCookie } });
    assert.equal(viewerProfile.status, 200);
    const viewerProfileBody = await viewerProfile.text();
    assert.match(viewerProfileBody, /Historia de vida/);
    assert.match(viewerProfileBody, /Ver ascendientes/);
    assert.match(viewerProfileBody, new RegExp(`/dashboard/trees/${treeId}\\?person=${personId}`));
    assert.match(viewerProfileBody, /Graduación de prueba/);
    assert.match(viewerProfileBody, /Sevilla/);
    assert.doesNotMatch(viewerProfileBody, /Agregar acontecimiento/);
    const ownerProfile = await fetch(new URL(profilePath, baseURL), { headers: { Cookie: firstCookie } });
    assert.match(await ownerProfile.text(), /Agregar acontecimiento/);

    const photoForm = new FormData();
    photoForm.set("file", new File([Uint8Array.from([255, 216, 255, 0])], "familia.jpg", { type: "image/jpeg" }));
    photoForm.set("description", "Retrato familiar");
    photoForm.append("personId", personId);
    const photoPath = `/api/trees/${treeId}/media`;
    const invalidPhoto = new FormData();
    invalidPhoto.set("file", new File(["<svg/ >"], "falsa.jpg", { type: "image/jpeg" }));
    invalidPhoto.append("personId", personId);
    invalidPhoto.set("description", "");
    assert.equal((await fetch(new URL(photoPath, baseURL), { method: "POST", headers: { Cookie: firstCookie }, body: invalidPhoto })).status, 400);
    const oversizedPhoto = new FormData();
    oversizedPhoto.set("file", new File([new Uint8Array(10 * 1024 * 1024 + 1)], "grande.jpg", { type: "image/jpeg" }));
    oversizedPhoto.append("personId", personId);
    oversizedPhoto.set("description", "");
    assert.equal((await fetch(new URL(photoPath, baseURL), { method: "POST", headers: { Cookie: firstCookie }, body: oversizedPhoto })).status, 413);
    const viewerUpload = await fetch(new URL(photoPath, baseURL), { method: "POST", headers: { Cookie: secondCookie }, body: photoForm });
    assert.equal(viewerUpload.status, 403);
    const ownerUpload = await fetch(new URL(photoPath, baseURL), { method: "POST", headers: { Cookie: firstCookie }, body: photoForm });
    assert.equal(ownerUpload.status, 201, await ownerUpload.clone().text());
    const photoId = (await ownerUpload.json()).id as string;
    const imagePath = `${photoPath}/${photoId}`;
    assert.equal((await fetch(new URL(imagePath, baseURL), { headers: { Cookie: secondCookie } })).status, 200);
    assert.equal((await fetch(new URL(imagePath, baseURL), { headers: { Cookie: randomUUID() } })).status, 401);
    const photoProfile = await fetch(new URL(profilePath, baseURL), { headers: { Cookie: secondCookie } });
    assert.match(await photoProfile.text(), /Retrato familiar/);
    const { deletePhoto } = await import("../../src/lib/person-media");
    assert.equal((await deletePhoto(sessionData.user.id, treeId, photoId)).ok, true);

    const documentForm = new FormData();
    documentForm.set("kind", "document");
    documentForm.set("file", new File(["%PDF-1.4\n1 0 obj\n%%EOF\n"], "acta.pdf", { type: "application/pdf" }));
    documentForm.set("title", "Acta familiar");
    documentForm.set("documentType", "birth");
    documentForm.set("description", "Registro de nacimiento");
    documentForm.set("historicalDate", "1900-01-01");
    documentForm.append("personId", personId);
    assert.equal((await fetch(new URL(photoPath, baseURL), { method: "POST", headers: { Cookie: secondCookie }, body: documentForm })).status, 403);
    const uploadedDocument = await fetch(new URL(photoPath, baseURL), { method: "POST", headers: { Cookie: firstCookie }, body: documentForm });
    assert.equal(uploadedDocument.status, 201, await uploadedDocument.clone().text());
    const documentId = (await uploadedDocument.json()).id as string;
    const documentPath = `${photoPath}/${documentId}`;
    assert.equal((await fetch(new URL(documentPath, baseURL))).status, 401, "Un enlace público no debe revelar el PDF.");
    assert.equal((await fetch(new URL(documentPath, baseURL), { headers: { Cookie: secondCookie } })).headers.get("content-type"), "application/pdf");
    assert.equal((await fetch(new URL(`${documentPath}?download=1`, baseURL), { headers: { Cookie: secondCookie } })).headers.get("content-disposition")?.startsWith("attachment"), true);
    assert.equal((await fetch(new URL(`/api/trees/${randomUUID()}/media/${documentId}`, baseURL), { headers: { Cookie: secondCookie } })).status, 404);
    assert.match(await (await fetch(new URL(profilePath, baseURL), { headers: { Cookie: secondCookie } })).text(), /Acta familiar/);
    const { deleteDocument } = await import("../../src/lib/person-media");
    assert.equal((await deleteDocument(sessionData.user.id, treeId, documentId)).ok, true);

    const story = await pool.query("INSERT INTO family_story (tree_id, author_id, title, body) VALUES ($1, $2, 'Relato de prueba', 'Una historia compartida') RETURNING id", [treeId, sessionData.user.id]);
    const storyId = story.rows[0].id as string;
    await pool.query("INSERT INTO story_person (tree_id, story_id, person_id) VALUES ($1, $2, $3)", [treeId, storyId, personId]);
    const storiesPath = `/dashboard/trees/${treeId}/stories`;
    const detailPath = `${storiesPath}/${storyId}`;
    const viewerStories = await fetch(new URL(storiesPath, baseURL), { headers: { Cookie: secondCookie } });
    assert.equal(viewerStories.status, 200);
    assert.match(await viewerStories.text(), /Relato de prueba/);
    const viewerDetail = await fetch(new URL(detailPath, baseURL), { headers: { Cookie: secondCookie } });
    assert.equal(viewerDetail.status, 200);
    const detailBody = await viewerDetail.text();
    assert.match(detailBody, /Una historia compartida/);
    assert.match(detailBody, new RegExp(profilePath));
    assert.doesNotMatch(detailBody, /Editar relato y participantes/);
    const ownerDetail = await fetch(new URL(detailPath, baseURL), { headers: { Cookie: firstCookie } });
    assert.match(await ownerDetail.text(), /Editar relato y participantes/);
    const profileWithStory = await fetch(new URL(profilePath, baseURL), { headers: { Cookie: secondCookie } });
    assert.match(await profileWithStory.text(), new RegExp(detailPath));
    const privateStory = await fetch(new URL(detailPath, baseURL), { headers: { Cookie: randomUUID() }, redirect: "manual" });
    assert.notEqual(privateStory.status, 200, "Una sesión ajena no puede consultar un relato privado.");

    const updated = await post("update-user", { name: "Ana actualizada" }, firstCookie);
    assert.equal(updated.status, 200, await updated.text());
    const changed = await post("change-password", { currentPassword: originalPassword, newPassword: changedPassword, revokeOtherSessions: true }, firstCookie);
    assert.equal(changed.status, 200, await changed.text());

    const signedOut = await post("sign-out", {}, firstCookie);
    assert.equal(signedOut.status, 200, await signedOut.text());
    const revoked = await fetch(new URL("/dashboard", baseURL), { headers: { Cookie: firstCookie }, redirect: "manual" });
    assert.equal(revoked.status, 307, "La sesión cerrada no debe permitir acceso privado.");

    const oldLogin = await post("sign-in/email", { email: firstEmail, password: originalPassword });
    assert.equal(oldLogin.status, 401, "La contraseña antigua no debe seguir funcionando.");
    const newLogin = await post("sign-in/email", { email: firstEmail, password: changedPassword });
    assert.equal(newLogin.status, 200, await newLogin.text());
    assert.ok(sessionCookie(newLogin));

    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await post("sign-in/email", { email: firstEmail, password: "contraseña incorrecta" }, undefined, limiterIp);
      assert.equal(response.status, attempt === 3 ? 429 : 401, `Intento ${attempt + 1}: ${await response.text()}`);
    }
  } finally {
    await pool.query("DELETE FROM family_tree WHERE id = $1", [treeId]);
    await pool.query('DELETE FROM "user" WHERE email = ANY($1::text[])', [[firstEmail, secondEmail]]);
    await pool.end();
  }
});
