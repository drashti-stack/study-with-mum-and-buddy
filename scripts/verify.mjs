const base = "http://localhost:3000";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function cookieFrom(response) {
  const raw = response.headers.get("set-cookie") ?? "";
  const match = raw.match(/mlh_session=[^;]+/);
  if (!match) throw new Error(`No session cookie: ${response.status} ${raw}`);
  return match[0];
}

async function login(email, password) {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`login ${email} failed ${response.status} ${JSON.stringify(body)}`);
  return cookieFrom(response);
}

async function call(cookie, path, options = {}) {
  const headers = new Headers(options.headers);
  if (cookie) headers.set("cookie", cookie);
  if (options.origin !== false) headers.set("origin", base);
  const response = await fetch(`${base}${path}`, { ...options, headers });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text.slice(0, 180);
  }
  return { status: response.status, json };
}

const failures = [];
function check(name, condition, detail) {
  if (!condition) failures.push(`${name}: ${detail}`);
  else console.log("ok", name);
}

const mother = await login("mother@learninghub.local", "Mother123!");
const child = await login("child@learninghub.local", "Child123!");
check("mother session", Boolean(mother), mother);
check("child session", Boolean(child), child);

const subjects = await call(mother, "/api/subjects");
check("subjects", subjects.status === 200 && subjects.json.subjects.length === 6, JSON.stringify(subjects.json));
const maths = subjects.json.subjects.find((item) => item.name === "Maths");

const denied = await call(child, "/api/tasks", { method: "POST", body: new FormData() });
check("child cannot create", denied.status === 403, JSON.stringify(denied));

const form = new FormData();
form.set("title", "API check spelling");
form.set("description", "Write the words neatly.\nCheck capitals.");
form.set("type", "HOMEWORK");
form.set("subjectId", maths.id);
form.set("assignedDate", "2026-11-30");
form.set("isImportant", "true");
form.append("images", new Blob([png], { type: "image/png" }), "dot.png");
form.append("pdfs", new Blob([Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n")], { type: "application/pdf" }), "notes.pdf");
const created = await call(mother, "/api/tasks", { method: "POST", body: form });
check("mother creates task", created.status === 201, JSON.stringify(created.json));
const taskId = created.json.task?.id;
const image = created.json.task?.attachments?.find((item) => item.kind === "IMAGE");

const file = await call(child, image.url);
check("child can open image", file.status === 200, String(file.status));
const hidden = await call("", image.url);
check("guest cannot open image", hidden.status === 401, String(hidden.status));

const badType = new FormData();
badType.set("title", "Bad file");
badType.set("description", "");
badType.set("type", "HOMEWORK");
badType.set("subjectId", maths.id);
badType.set("assignedDate", "2026-11-30");
badType.set("isImportant", "false");
badType.append("images", new Blob(["<svg></svg>"], { type: "image/svg+xml" }), "x.svg");
const rejected = await call(mother, "/api/tasks", { method: "POST", body: badType });
check("svg rejected", rejected.status === 400, JSON.stringify(rejected.json));

const first = await call(child, `/api/tasks/${taskId}/complete`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "complete" }),
});
check("child completes", first.status === 200 && first.json.task.completion.isCompleted, JSON.stringify(first.json));
const second = await call(child, `/api/tasks/${taskId}/complete`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "complete" }),
});
check("duplicate completion blocked", second.status === 409, JSON.stringify(second.json));
const reopenDenied = await call(child, `/api/tasks/${taskId}/complete`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "reopen" }),
});
check("reopen blocked", reopenDenied.status === 403, JSON.stringify(reopenDenied.json));

const childDelete = await call(child, `/api/tasks/${taskId}`, { method: "DELETE" });
check("child cannot delete", childDelete.status === 403, JSON.stringify(childDelete));
const childEdit = await call(child, `/api/tasks/${taskId}`, {
  method: "PATCH",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    title: "hacked",
    description: "",
    type: "HOMEWORK",
    subjectId: maths.id,
    assignedDate: "2026-11-30",
    isImportant: false,
  }),
});
check("child cannot edit", childEdit.status === 403, JSON.stringify(childEdit));

const motherNotes = await call(mother, "/api/notifications");
check(
  "mother notified",
  motherNotes.json.notifications.some((item) => item.type === "TASK_COMPLETED" && item.taskId === taskId),
  JSON.stringify(motherNotes.json.notifications?.slice(0, 3)),
);

const settings = await call(mother, "/api/settings", {
  method: "PATCH",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ childCanReopenTasks: true }),
});
check("mother enables reopen", settings.status === 200 && settings.json.childCanReopenTasks === true, JSON.stringify(settings.json));
const reopened = await call(child, `/api/tasks/${taskId}/complete`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "reopen" }),
});
check("child reopens", reopened.status === 200 && reopened.json.task.completion.isCompleted === false, JSON.stringify(reopened.json));
await call(mother, "/api/settings", {
  method: "PATCH",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ childCanReopenTasks: false }),
});

const progress = await call(mother, "/api/progress");
check("progress", progress.status === 200 && progress.json.subjects.length === 6, JSON.stringify(progress.json.totals));
const calendar = await call(child, "/api/calendar?month=2026-11");
check("calendar", calendar.status === 200 && calendar.json.days["2026-11-30"], JSON.stringify(Object.keys(calendar.json.days ?? {})));
const exams = await call(child, "/api/tasks?important=true");
check("exam filter", exams.status === 200 && exams.json.tasks.every((task) => task.isImportant), exams.status);

const removed = await call(mother, `/api/tasks/${taskId}`, { method: "DELETE" });
check("mother deletes", removed.status === 200, JSON.stringify(removed.json));

const loginPage = await fetch(`${base}/login`);
check("login page", loginPage.status === 200, String(loginPage.status));
const motherPage = await fetch(`${base}/mother`, { headers: { cookie: mother }, redirect: "manual" });
check("mother page", motherPage.status === 200, String(motherPage.status));
const blockedChild = await fetch(`${base}/mother`, { headers: { cookie: child }, redirect: "manual" });
check("child blocked from mother", blockedChild.status === 307 || blockedChild.status === 302, String(blockedChild.status));

if (failures.length) {
  console.error("\nFAILED");
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log("\nAll checks passed");
