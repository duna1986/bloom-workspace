/* =====================
   BLOOM · V0.6 FUNCTIONAL
===================== */

const STORAGE = {
  tasks: "bloom_v06_tasks",
  waiting: "bloom_v06_waiting",
  ideas: "bloom_v06_ideas",
  activity: "bloom_v06_activity",
  calendar: "bloom_v06_calendar",
  clients: "bloom_v06_clients",
  intention: "bloom_v06_intention",
  intentionTask: "bloom_v06_intention_task",
  theme: "bloom_v06_theme",
  settings: "bloom_v08_settings",
  postits: "bloom_v073_postits",
  navLabels: "bloom_v06_nav_labels",
  collectionLabel: "bloom_v07_collection_label",
  templates: "bloom_v09_templates",
  supabase: "bloom_workspace_supabase"
};

const WORKSPACE_SUPABASE_DEFAULT_URL = "https://wmvalzkkoivfwhhwhplw.supabase.co";
const WORKSPACE_SUPABASE_DEFAULT_KEY = "sb_publishable_fH2h9fGmXxTT5b9LMCfeQg_80RawgWH";
const WORKSPACE_CLOUD_TABLE = "bloom_crm_backups";
const WORKSPACE_CLOUD_ID = "main-workspace";

let workspaceCloudTimer = null;
let workspaceCloudLoading = false;

let currentView = "home";
let editingTaskId = null;

let settings = getStorage(STORAGE.settings, {
  workspaceName: "Bloom",
  greetingMode: "neutral",
  userName: "",
  accent: "pink",
  density: "airy",
  animations: "on",
  hideCompleted: false,
  showCalendarHome: true,
  showActivityHome: true,
  confirmDelete: false
});
let calendarDate = new Date();
let selectedDate = new Date();
let draggedTaskId = null;
let focusMinutes = 25;
let focusSeconds = 25 * 60;
let focusTimer = null;
let focusTaskId = null;
let focusStartedAt = null;

let tasks = getStorage(STORAGE.tasks, [
  createTask("Preparar expediente de María López", "high", "09:30"),
  createTask("Llamar a cliente sobre factura pendiente", "medium", "11:00"),
  createTask("Enviar informe mensual", "medium", "08:15", true),
  createTask("Revisar documentación proyecto A", "medium", "12:30"),
  createTask("Responder correos importantes", "low", "16:00")
]);

let waiting = getStorage(STORAGE.waiting, [
  { id: createId(), text: "Respuesta del juzgado", createdAt: new Date().toISOString() }
]);

let ideas = getStorage(STORAGE.ideas, [
  { id: createId(), text: "Crear plantilla para expedientes recurrentes", pinned: true, createdAt: new Date().toISOString() }
]);

let activity = getStorage(STORAGE.activity, [
  activityItem("Documento “Contrato María López” actualizado", "Archivo"),
  activityItem("Tarea “Enviar informe mensual” completada", "Hoy"),
  activityItem("Nuevo cliente agregado: Empresa Creativa S.L.", "Clientes")
]);

let calendarItems = getStorage(STORAGE.calendar, []);
let clients = getStorage(STORAGE.clients, []);
let postits = getStorage(STORAGE.postits, []);
let templates = getStorage(STORAGE.templates, []);
let intention = localStorage.getItem(STORAGE.intention) || "";
let intentionTaskId = Number(localStorage.getItem(STORAGE.intentionTask)) || null;
let intentionCompleted = false;
let collectionLabel = localStorage.getItem(STORAGE.collectionLabel) || "Empresas";

let navLabels = getStorage(STORAGE.navLabels, {
  home: "Inicio",
  today: "Hoy",
  focus: "Enfoque",
  priorities: "Prioridades",
  activity: "Actividad",
  clients: "Empresas",
  archive: "Archivo",
  templates: "Plantillas",
  ideas: "Ideas",
  calendar: "Agenda",
  settings: "Ajustes"
});

/* =====================
   HELPERS
===================== */

function createId() {
  return Date.now() + Math.floor(Math.random() * 100000);
}

function createTask(text, priority = "medium", time = "", done = false) {
  return {
    id: createId(),
    text,
    priority,
    time,
    done,
    status: done ? "done" : "pending",
    pinned: false,
    archived: false,
    scheduledDate: dateKey(new Date()),
    clientId: null,
    notes: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function activityItem(text, context = "Bloom") {
  return {
    id: createId(),
    text,
    context,
    time: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
    createdAt: new Date().toISOString()
  };
}

function getStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function setStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function sameDay(a, b) {
  return dateKey(a) === dateKey(b);
}

function priorityLabel(priority) {
  return {
    high: "Alta",
    medium: "Media",
    low: "Baja"
  }[priority] || "Media";
}

function statusLabel(status) {
  return {
    pending: "Pendiente",
    progress: "En progreso",
    done: "Completada"
  }[status] || "Pendiente";
}

function priorityWeight(priority) {
  return {
    high: 3,
    medium: 2,
    low: 1
  }[priority] || 2;
}

function sortTasks(list) {
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return Number(a.done) - Number(b.done);
    if (a.pinned !== b.pinned) return Number(b.pinned) - Number(a.pinned);
    if (priorityWeight(a.priority) !== priorityWeight(b.priority)) {
      return priorityWeight(b.priority) - priorityWeight(a.priority);
    }
    return (a.time || "").localeCompare(b.time || "");
  });
}

function showToast(text) {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = text;
  toast.classList.add("show");

  setTimeout(() => toast.classList.remove("show"), 1700);
}

function saveAll() {
  setStorage(STORAGE.tasks, tasks);
  setStorage(STORAGE.waiting, waiting);
  setStorage(STORAGE.ideas, ideas);
  setStorage(STORAGE.activity, activity);
  setStorage(STORAGE.calendar, calendarItems);
  setStorage(STORAGE.clients, clients);
  setStorage(STORAGE.postits, postits);
  setStorage(STORAGE.templates, templates);
  setStorage(STORAGE.settings, settings);
  setStorage(STORAGE.navLabels, navLabels);
}

function getQuery() {
  return document.getElementById("searchInput")?.value.trim().toLowerCase() || "";
}

function byQuery(item) {
  const query = getQuery();
  if (!query) return true;
  return item.text?.toLowerCase().includes(query) || item.name?.toLowerCase().includes(query);
}

/* =====================
   NAVIGATION
===================== */

function closeResponsivePanels() {
  document.getElementById("notificationPanel")?.classList.add("hidden");
}

function setView(view) {
  closeResponsivePanels();
  currentView = view;

  document.querySelectorAll(".workspace-view").forEach(section => {
    section.classList.remove("active");
  });

  document.getElementById(`view-${view}`)?.classList.add("active");

  document.querySelectorAll(".nav-item").forEach(item => {
    item.classList.toggle("active", item.dataset.view === view);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });

  renderAll();
}

function setupNavigation() {
  document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", () => setView(item.dataset.view));

    item.addEventListener("dblclick", event => {
      event.preventDefault();
      renameNavLabel(item.dataset.view);
    });
  });

  renderNavLabels();
  renderLibrary();
  navLabels.clients = navLabels.clients || collectionLabel;
}

function renderNavLabels() {
  document.querySelectorAll(".nav-item").forEach(item => {
    const label = item.querySelector(".nav-label");
    const key = item.dataset.view;

    if (label && navLabels[key]) {
      label.textContent = navLabels[key];
    }
  });
}

function renameNavLabel(view) {
  const current = navLabels[view] || view;
  const next = prompt("Nuevo nombre para esta etiqueta:", current);

  if (!next || !next.trim()) return;

  navLabels[view] = next.trim();
  setStorage(STORAGE.navLabels, navLabels);
  renderNavLabels();
  showToast("Etiqueta actualizada 🌸");
}

/* =====================
   GREETING
===================== */

function renderGreeting() {
  const greeting = document.getElementById("greeting");
  const subtitle = document.getElementById("heroSubtitle");
  const date = document.getElementById("todayDate");

  const now = new Date();
  const hour = now.getHours();

  let message = "Buenos días";

  if (hour >= 13) {
    message = "Buenas tardes";
  }

  if (hour >= 21 || hour < 6) {
    message = "Buenas noches";
  }

  const dailyPhrases = [
    "Hoy no necesitas hacerlo todo, solo avanzar con intención.",
    "Empieza por lo importante. Lo demás encontrará su lugar.",
    "Pequeños pasos también cuentan cuando están bien elegidos.",
    "Ordena tu día con calma y deja espacio para respirar.",
    "Una tarea clara puede cambiar toda la mañana.",
    "Hazlo bonito, hazlo simple, hazlo posible.",
    "Bloom está listo para acompañarte sin prisa."
  ];

  const dayIndex = Math.floor(now.getTime() / (1000 * 60 * 60 * 24)) % dailyPhrases.length;

  if (settings.greetingMode === "personal" && settings.userName) {
    if (greeting) greeting.textContent = `${message}, ${settings.userName} 🌸`;
  } else {
    if (greeting) greeting.textContent = `${message} 🌸`;
  }
  if (subtitle) subtitle.textContent = dailyPhrases[dayIndex];

  if (date) {
    date.textContent = now.toLocaleDateString("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long"
    });
  }
}

/* =====================
   TASKS
===================== */

function addTask(textFromOutside = null, date = dateKey(new Date())) {
  const input = document.getElementById("taskInput");
  const priorityInput = document.getElementById("taskPriorityInput");
  const statusInput = document.getElementById("taskStatusInput");

  const text = textFromOutside || input?.value.trim();
  const priority = priorityInput?.value || "medium";
  const status = statusInput?.value || "pending";

  if (!text) return;

  tasks.unshift({
    ...createTask(text, priority),
    status,
    scheduledDate: date
  });

  if (input && !textFromOutside) input.value = "";

  addActivity(`Tarea creada: ${text}`, "Hoy");
  saveAll();
  renderAll();
  showToast("Tarea añadida 🌸");
}

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  tasks = tasks.map(t =>
    t.id === id
      ? { ...t, done: !t.done, status: !t.done ? "done" : "pending", updatedAt: new Date().toISOString() }
      : t
  );

  addActivity(task.done ? `Tarea reabierta: ${task.text}` : `Tarea completada: ${task.text}`, "Hoy");
  saveAll();
  renderAll();
}

function deleteTask(id) {
  if (settings.confirmDelete && !confirm("¿Eliminar esta tarea?")) return;

  const task = tasks.find(t => t.id === id);

  tasks = tasks.filter(t => t.id !== id);
  calendarItems = calendarItems.filter(item => item.linkedTaskId !== id);

  addActivity(task ? `Tarea eliminada: ${task.text}` : "Tarea eliminada", "Hoy");
  saveAll();
  renderAll();
}

function setTaskPriority(id, priority) {
  tasks = tasks.map(t => t.id === id ? { ...t, priority } : t);
  saveAll();
  renderAll();
}

function editTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  editingTaskId = id;

  document.getElementById("editTaskText").value = task.text || "";
  document.getElementById("editTaskPriority").value = task.priority || "medium";
  document.getElementById("editTaskStatus").value = task.status || (task.done ? "done" : "pending");
  document.getElementById("editTaskDate").value = task.scheduledDate || dateKey(new Date());
  document.getElementById("editTaskTime").value = task.time || "";
  document.getElementById("editTaskNotes").value = task.notes || "";

  const clientSelect = document.getElementById("editTaskClient");
  if (clientSelect) {
    clientSelect.innerHTML = `
      <option value="">Sin empresa vinculada</option>
      ${clients.map(client => `
        <option value="${client.id}" ${Number(task.clientId) === client.id ? "selected" : ""}>
          ${escapeHTML(client.name)}
        </option>
      `).join("")}
    `;
  }

  document.getElementById("taskEditorModal")?.classList.remove("hidden");
}

function closeTaskEditor() {
  editingTaskId = null;
  document.getElementById("taskEditorModal")?.classList.add("hidden");
}

function saveTaskEditor() {
  if (!editingTaskId) return;

  const text = document.getElementById("editTaskText")?.value.trim();
  if (!text) return;

  const priority = document.getElementById("editTaskPriority")?.value || "medium";
  const status = document.getElementById("editTaskStatus")?.value || "pending";
  const scheduledDate = document.getElementById("editTaskDate")?.value || dateKey(new Date());
  const time = document.getElementById("editTaskTime")?.value || "";
  const clientIdValue = document.getElementById("editTaskClient")?.value || "";
  const notes = document.getElementById("editTaskNotes")?.value || "";

  tasks = tasks.map(task =>
    task.id === editingTaskId
      ? {
          ...task,
          text,
          priority,
          status,
          done: status === "done",
          scheduledDate,
          time,
          clientId: clientIdValue ? Number(clientIdValue) : null,
          notes,
          updatedAt: new Date().toISOString()
        }
      : task
  );

  addActivity(`Tarea editada: ${text}`, "Hoy");
  closeTaskEditor();
  saveAll();
  renderAll();
  showToast("Tarea actualizada 🌸");
}

function pinTask(id) {
  tasks = tasks.map(t => ({ ...t, pinned: t.id === id }));
  saveAll();
  renderAll();
  showToast("Tarea enviada a En foco ⭐");
}

function archiveTask(id) {
  tasks = tasks.map(t => t.id === id ? { ...t, archived: true } : t);
  saveAll();
  renderAll();
}

function getFocusTask() {
  const active = tasks.filter(t => !t.done && !t.archived);
  const pinned = active.find(t => t.pinned);

  if (pinned) return pinned;
  return sortTasks(active)[0];
}

function completeFocusTask() {
  const focus = getFocusTask();
  if (focus) toggleTask(focus.id);
}

function dragStartTask(id) {
  draggedTaskId = id;
}

function dragOverTask(event) {
  event.preventDefault();
}

function dropTask(targetId) {
  if (!draggedTaskId || draggedTaskId === targetId) return;

  const from = tasks.findIndex(t => t.id === draggedTaskId);
  const to = tasks.findIndex(t => t.id === targetId);

  if (from < 0 || to < 0) return;

  const [task] = tasks.splice(from, 1);
  tasks.splice(to, 0, task);

  draggedTaskId = null;

  saveAll();
  renderAll();
}

function dropTaskOnCalendar(event, key) {
  event.preventDefault();

  if (!draggedTaskId) return;

  const task = tasks.find(t => t.id === draggedTaskId);
  if (!task) return;

  tasks = tasks.map(t =>
    t.id === draggedTaskId ? { ...t, scheduledDate: key } : t
  );

  const existing = calendarItems.find(item => item.linkedTaskId === draggedTaskId);

  if (existing) {
    calendarItems = calendarItems.map(item =>
      item.linkedTaskId === draggedTaskId
        ? { ...item, date: key, text: task.text, type: "task" }
        : item
    );
  } else {
    calendarItems.unshift({
      id: createId(),
      text: task.text,
      type: "task",
      date: key,
      linkedTaskId: draggedTaskId,
      createdAt: new Date().toISOString()
    });
  }

  draggedTaskId = null;
  selectedDate = parseDateKey(key);

  addActivity(`Tarea programada: ${task.text}`, "Agenda");
  saveAll();
  renderAll();
  showToast("Tarea movida al calendario 🌸");
}


function setTaskStatus(id, status) {
  tasks = tasks.map(task =>
    task.id === id
      ? {
          ...task,
          status,
          done: status === "done",
          updatedAt: new Date().toISOString()
        }
      : task
  );

  const task = tasks.find(task => task.id === id);
  addActivity(`Estado actualizado: ${task?.text || "tarea"}`, "Hoy");

  saveAll();
  renderAll();
}

function openMetricView(type) {
  if (type === "today") {
    setView("today");
    return;
  }

  if (type === "ideas") {
    setView("ideas");
    return;
  }

  if (type === "progress") {
    setStatusView("progress");
    return;
  }

  if (type === "pending") {
    setStatusView("pending");
  }
}

function setStatusView(status) {
  currentView = "status";

  document.querySelectorAll(".workspace-view").forEach(section => {
    section.classList.remove("active");
  });

  document.getElementById("view-status")?.classList.add("active");

  document.querySelectorAll(".nav-item").forEach(item => {
    item.classList.remove("active");
  });

  const copy = {
    progress: {
      eyebrow: "En marcha",
      title: "En progreso",
      description: "Tareas que ya has empezado y necesitan continuidad.",
      panel: "Tareas en progreso"
    },
    pending: {
      eyebrow: "Pendientes",
      title: "Pendiente",
      description: "Tareas que todavía esperan su momento.",
      panel: "Tareas pendientes"
    }
  }[status];

  setText("statusEyebrow", copy.eyebrow);
  setText("statusTitle", copy.title);
  setText("statusDescription", copy.description);
  setText("statusPanelTitle", copy.panel);

  renderStatusTasks(status);

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderStatusTasks(status) {
  const container = document.getElementById("statusTaskList");
  if (!container) return;

  const filtered = tasks.filter(task => {
    const taskStatus = task.status || (task.done ? "done" : "pending");
    return !task.archived && taskStatus === status;
  });

  renderTaskRows("statusTaskList", filtered);
}

function renderTaskRows(containerId, list) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const visible = sortTasks(list.filter(t => !t.archived && byQuery(t)));

  if (visible.length === 0) {
    container.innerHTML = `<div class="empty"><strong>Todo tranquilo 🌸</strong>Añade algo cuando lo necesites.</div>`;
    return;
  }

  container.innerHTML = visible.map(task => `
    <div
      class="task-row ${task.done ? "done" : ""} status-${task.status || (task.done ? "done" : "pending")}"
      draggable="true"
      ondragstart="dragStartTask(${task.id})"
      ondragover="dragOverTask(event)"
      ondrop="dropTask(${task.id})"
    >
      <button class="check" onclick="toggleTask(${task.id})"></button>

      <div ondblclick="editTask(${task.id})">
        <p>${escapeHTML(task.text)}</p>
        <small>
          ${task.time || "Sin hora"} · ${task.scheduledDate ? formatDateShort(task.scheduledDate) : "Hoy"}
          ${task.time ? `<span class="reminder-badge">⏰</span>` : ""}
          ${getClientName(task.clientId) ? `<span class="linked-client">${escapeHTML(getClientName(task.clientId))}</span>` : ""}
          ${task.notes ? `<span>${escapeHTML(task.notes)}</span>` : ""}
        </small>
      </div>

      <div>
        <span class="priority ${task.done ? "done" : task.priority}">
          ${task.done ? "Completada" : priorityLabel(task.priority)}
        </span>

        <span class="status-chip ${task.status || (task.done ? "done" : "pending")}">
          ${statusLabel(task.status || (task.done ? "done" : "pending"))}
        </span>
      </div>

      <div class="row-actions">
        <select class="status-select" onchange="setTaskStatus(${task.id}, this.value)">
          <option value="pending" ${(task.status || "pending") === "pending" ? "selected" : ""}>Pendiente</option>
          <option value="progress" ${(task.status || "pending") === "progress" ? "selected" : ""}>En progreso</option>
          <option value="done" ${(task.status || (task.done ? "done" : "pending")) === "done" ? "selected" : ""}>Completada</option>
        </select>
        <button onclick="pinTask(${task.id})">⭐</button>
        <button onclick="setTaskPriority(${task.id}, 'high')">A</button>
        <button onclick="setTaskPriority(${task.id}, 'medium')">M</button>
        <button onclick="setTaskPriority(${task.id}, 'low')">B</button>
        <button onclick="deleteTask(${task.id})">×</button>
      </div>
    </div>
  `).join("");
}

function getClientName(id) {
  if (!id) return "";
  return clients.find(client => client.id === Number(id))?.name || "";
}

function formatDateShort(key) {
  const date = parseDateKey(key);

  return date.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short"
  });
}

function renderTasks() {
  const today = dateKey(new Date());
  const todayTasks = tasks.filter(t => t.scheduledDate === today || !t.scheduledDate);

  renderTaskRows("taskList", todayTasks);
  renderTaskRows("taskListFull", tasks);
  renderTaskRows("priorityList", tasks.filter(t => !t.done && t.priority === "high"));

  const archive = document.getElementById("archiveList");
  if (archive) {
    const archived = tasks.filter(t => t.done || t.archived);
    if (archived.length === 0) {
      archive.innerHTML = `<div class="empty"><strong>Aún no hay archivo</strong>Lo completado aparecerá aquí.</div>`;
    } else {
      renderTaskRows("archiveList", archived);
    }
  }
}

function renderFocus() {
  const task = getFocusTask();
  const title = document.getElementById("focusTaskTitle");
  const text = document.getElementById("focusTaskText");
  const priority = document.getElementById("focusPriority");

  if (!title || !text) return;

  if (!task) {
    title.textContent = "Todo listo por ahora";
    text.textContent = "No hay tareas pendientes.";
    if (priority) priority.textContent = "Sin prioridad";
    return;
  }

  title.textContent = task.text;
  text.textContent = `${priorityLabel(task.priority)} prioridad · Esta es tu próxima acción recomendada.`;
  if (priority) priority.textContent = `${priorityLabel(task.priority)} prioridad`;
}

/* =====================
   INTENTION
===================== */

function saveIntention() {
  const input = document.getElementById("intentionInput");
  if (!input || !input.value.trim()) return;

  intention = input.value.trim();
  localStorage.setItem(STORAGE.intention, intention);

  if (intentionTaskId) {
    tasks = tasks.map(t =>
      t.id === intentionTaskId
        ? { ...t, text: intention, priority: "high", pinned: true, done: false }
        : { ...t, pinned: false }
    );
  } else {
    const task = { ...createTask(intention, "high"), pinned: true };
    intentionTaskId = task.id;
    localStorage.setItem(STORAGE.intentionTask, String(intentionTaskId));
    tasks = tasks.map(t => ({ ...t, pinned: false }));
    tasks.unshift(task);
  }

  input.value = "";
  addActivity(`Objetivo guardado como tarea: ${intention}`, "Hoy");
  saveAll();
  renderAll();
}

function completeIntention() {
  if (!intentionTaskId) return;
  toggleTask(intentionTaskId);
}

function editIntention() {
  const input = document.getElementById("intentionInput");
  if (!input) return;

  input.value = intention;
  document.getElementById("intentionForm")?.classList.remove("hidden");
  document.getElementById("intentionView")?.classList.add("hidden");
  input.focus();
}

function clearIntention() {
  const old = intention;

  intention = "";
  localStorage.removeItem(STORAGE.intention);

  if (intentionTaskId) {
    tasks = tasks.filter(t => t.id !== intentionTaskId);
    localStorage.removeItem(STORAGE.intentionTask);
    intentionTaskId = null;
  }

  addActivity(`Objetivo eliminado: ${old}`, "Hoy");
  saveAll();
  renderAll();
}

function renderIntention() {
  const form = document.getElementById("intentionForm");
  const view = document.getElementById("intentionView");
  const text = document.getElementById("intentionText");

  if (!form || !view || !text) return;

  if (!intention) {
    form.classList.remove("hidden");
    view.classList.add("hidden");
    text.textContent = "";
    return;
  }

  form.classList.add("hidden");
  view.classList.remove("hidden");
  text.textContent = intention;
}


/* =====================
   POST-ITS
===================== */

function addPostit() {
  const input = document.getElementById("postitInput");
  const color = document.getElementById("postitColor")?.value || "pink";

  if (!input || !input.value.trim()) return;

  postits.unshift({
    id: createId(),
    text: input.value.trim(),
    color,
    createdAt: new Date().toISOString()
  });

  input.value = "";

  addActivity("Post-it añadido", "Bloom");
  saveAll();
  renderAll();
  showToast("Post-it guardado 🌸");
}

function deletePostit(id) {
  postits = postits.filter(note => note.id !== id);
  saveAll();
  renderPostits();
  renderSettingsLabels();
  loadSettingsForm();
  renderWeeklyStats();
  renderFocusMode();
  applySettings();

  if (document.getElementById("view-status")?.classList.contains("active")) {
    const currentStatus = document.getElementById("statusTitle")?.textContent === "En progreso" ? "progress" : "pending";
    renderStatusTasks(currentStatus);
  }
}

function editPostit(id) {
  const note = postits.find(note => note.id === id);
  if (!note) return;

  const next = prompt("Editar post-it:", note.text);
  if (!next || !next.trim()) return;

  postits = postits.map(item =>
    item.id === id ? { ...item, text: next.trim() } : item
  );

  saveAll();
  renderPostits();
  renderSettingsLabels();
  loadSettingsForm();
  renderWeeklyStats();
  renderFocusMode();
  applySettings();

  if (document.getElementById("view-status")?.classList.contains("active")) {
    const currentStatus = document.getElementById("statusTitle")?.textContent === "En progreso" ? "progress" : "pending";
    renderStatusTasks(currentStatus);
  }
}

function renderPostits() {
  const list = document.getElementById("postitList");
  if (!list) return;

  const visible = postits.filter(byQuery);

  if (visible.length === 0) {
    list.innerHTML = `
      <div class="empty">
        <strong>Aún no hay post-it</strong>
        Guarda aquí información importante siempre visible.
      </div>
    `;
    return;
  }

  list.innerHTML = visible.map(note => `
    <article class="postit-card ${note.color}" ondblclick="editPostit(${note.id})">
      <button onclick="deletePostit(${note.id})">×</button>
      <p>${escapeHTML(note.text)}</p>
      <small>${new Date(note.createdAt).toLocaleDateString("es-ES")}</small>
    </article>
  `).join("");
}

/* =====================
   WAITING / IDEAS / CLIENTS
===================== */

function addWaiting(textFromOutside = null) {
  const input = document.getElementById("waitingInput");
  const text = textFromOutside || input?.value.trim();

  if (!text) return;

  waiting.unshift({
    id: createId(),
    text,
    createdAt: new Date().toISOString()
  });

  if (input && !textFromOutside) input.value = "";

  addActivity(`Seguimiento añadido: ${text}`, "Esperando");
  saveAll();
  renderAll();
}

function deleteWaiting(id) {
  waiting = waiting.filter(item => item.id !== id);
  saveAll();
  renderAll();
}

function renderWaiting() {
  const list = document.getElementById("waitingList");
  if (!list) return;

  const visible = waiting.filter(byQuery);

  if (visible.length === 0) {
    list.innerHTML = `<div class="empty"><strong>Nada pendiente 🌸</strong>Todo está bajo control.</div>`;
    return;
  }

  list.innerHTML = visible.map(item => `
    <div class="waiting-row">
      <span class="dot purple"></span>
      <div>
        <p>${escapeHTML(item.text)}</p>
        <small>${new Date(item.createdAt).toLocaleDateString("es-ES")}</small>
      </div>
      <div class="waiting-actions">
        <button onclick="addTask('${escapeHTML(item.text)}')">Tarea</button>
        <button onclick="deleteWaiting(${item.id})">×</button>
      </div>
    </div>
  `).join("");
}

function addIdea() {
  const input = document.getElementById("ideaInput");
  if (!input || !input.value.trim()) return;

  ideas.unshift({
    id: createId(),
    text: input.value.trim(),
    pinned: false,
    createdAt: new Date().toISOString()
  });

  input.value = "";

  addActivity("Idea guardada", "Ideas");
  saveAll();
  renderAll();
}

function deleteIdea(id) {
  ideas = ideas.filter(idea => idea.id !== id);
  saveAll();
  renderAll();
}

function convertIdeaToTask(id) {
  const idea = ideas.find(idea => idea.id === id);
  if (!idea) return;

  addTask(idea.text);
  deleteIdea(id);
}

function convertIdeaToWaiting(id) {
  const idea = ideas.find(idea => idea.id === id);
  if (!idea) return;

  addWaiting(idea.text);
  deleteIdea(id);
}

function renderIdeas() {
  const list = document.getElementById("ideaList");
  if (!list) return;

  const visible = ideas.filter(byQuery);

  if (visible.length === 0) {
    list.innerHTML = `<div class="empty"><strong>Las ideas aparecen cuando menos te las esperas.</strong>Guárdalas aquí.</div>`;
    return;
  }

  list.innerHTML = visible.map(idea => `
    <div class="idea-row">
      <span>💡</span>
      <p>${escapeHTML(idea.text)}</p>
      <div class="idea-actions">
        <button onclick="convertIdeaToTask(${idea.id})">Tarea</button>
        <button onclick="convertIdeaToWaiting(${idea.id})">Esperar</button>
        <button onclick="deleteIdea(${idea.id})">×</button>
      </div>
    </div>
  `).join("");
}

function renameCollection() {
  const next = prompt("¿Cómo quieres llamar a esta sección?", collectionLabel);

  if (!next || !next.trim()) return;

  collectionLabel = next.trim();
  localStorage.setItem(STORAGE.collectionLabel, collectionLabel);

  navLabels.clients = collectionLabel;
  setStorage(STORAGE.navLabels, navLabels);

  renderAll();
  showToast("Nombre de sección actualizado 🌸");
}

function addClient() {
  const name = document.getElementById("clientNameInput")?.value.trim();
  const contact = document.getElementById("clientContactInput")?.value.trim();
  const phone = document.getElementById("clientPhoneInput")?.value.trim();
  const email = document.getElementById("clientEmailInput")?.value.trim();
  const address = document.getElementById("clientAddressInput")?.value.trim();
  const notes = document.getElementById("clientNotesInput")?.value.trim();

  if (!name) return;

  clients.unshift({
    id: createId(),
    name,
    contact,
    phone,
    email,
    address,
    notes,
    createdAt: new Date().toISOString()
  });

  ["clientNameInput", "clientContactInput", "clientPhoneInput", "clientEmailInput", "clientAddressInput", "clientNotesInput"]
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });

  addActivity(`${collectionLabel.slice(0, -1) || "Ficha"} añadida: ${name}`, collectionLabel);
  saveAll();
  renderAll();
}

function editClient(id) {
  const client = clients.find(client => client.id === id);
  if (!client) return;

  const name = prompt("Nombre:", client.name);
  if (!name || !name.trim()) return;

  const contact = prompt("Persona de contacto:", client.contact || "") || "";
  const phone = prompt("Teléfono:", client.phone || "") || "";
  const email = prompt("Correo:", client.email || "") || "";
  const address = prompt("Dirección:", client.address || "") || "";
  const notes = prompt("Notas:", client.notes || "") || "";

  clients = clients.map(item =>
    item.id === id
      ? { ...item, name: name.trim(), contact, phone, email, address, notes }
      : item
  );

  saveAll();
  renderAll();
}

function renderClients() {
  const list = document.getElementById("clientList");
  if (!list) return;

  setText("clientsViewTitle", collectionLabel);
  setText("clientsPanelTitle", collectionLabel);

  const nav = document.querySelector('.nav-item[data-view="clients"] .nav-label');
  if (nav) nav.textContent = navLabels.clients || collectionLabel;

  if (clients.length === 0) {
    list.innerHTML = `<div class="empty"><strong>Aún no hay ${collectionLabel.toLowerCase()}</strong>Guarda nombre, teléfono, correo, dirección y notas.</div>`;
    return;
  }

  const visible = clients.filter(byQuery);

  list.innerHTML = visible.map(client => `
    <div class="client-row">
      <span>♙</span>

      <div class="client-card-info">
        <strong>${escapeHTML(client.name)}</strong>
        ${client.contact ? `<span>Contacto: ${escapeHTML(client.contact)}</span>` : ""}
        ${client.phone ? `<span>Tel: ${escapeHTML(client.phone)}</span>` : ""}
        ${client.email ? `<a href="mailto:${escapeHTML(client.email)}">${escapeHTML(client.email)}</a>` : ""}
        ${client.address ? `<small>${escapeHTML(client.address)}</small>` : ""}
        ${client.notes ? `<small>${escapeHTML(client.notes)}</small>` : ""}
        <div class="client-related">
          ${tasks.filter(task => Number(task.clientId) === client.id && !task.done).length} tareas activas ·
          ${tasks.filter(task => Number(task.clientId) === client.id && task.done).length} completadas
        </div>
      </div>

      <div class="client-actions">
        <button class="delete-button" onclick="setView('today')">Tareas</button>
        <button class="delete-button" onclick="editClient(${client.id})">Editar</button>
        <button class="delete-button" onclick="deleteClient(${client.id})">×</button>
      </div>
    </div>
  `).join("");
}

function deleteClient(id) {
  clients = clients.filter(client => client.id !== id);
  saveAll();
  renderAll();
}

/* =====================
   CALENDAR
===================== */

function previousMonth() {
  calendarDate.setMonth(calendarDate.getMonth() - 1);
  renderAll();
}

function nextMonth() {
  calendarDate.setMonth(calendarDate.getMonth() + 1);
  renderAll();
}

function selectDate(key) {
  selectedDate = parseDateKey(key);
  document.getElementById("calendarEditor")?.classList.remove("hidden");
  setView("calendar");
  renderAll();
  document.getElementById("calendarInput")?.focus();
}

function calendarItemsForDate(key) {
  const taskItems = tasks
    .filter(t => t.scheduledDate === key && !t.archived)
    .map(t => ({ id: t.id, text: t.text, type: "task", linkedTaskId: t.id }));

  const customItems = calendarItems.filter(item => item.date === key);

  return [...taskItems, ...customItems];
}

function addCalendarItem() {
  const input = document.getElementById("calendarInput");
  const type = document.getElementById("calendarType")?.value || "event";

  if (!input || !input.value.trim()) return;

  const text = input.value.trim();
  const key = dateKey(selectedDate);

  calendarItems.unshift({
    id: createId(),
    text,
    type,
    date: key,
    createdAt: new Date().toISOString()
  });

  if (type === "task") {
    tasks.unshift({
      ...createTask(text, "medium"),
      scheduledDate: key
    });
  }

  input.value = "";

  addActivity(`${typeLabel(type)} añadido: ${text}`, "Agenda");
  saveAll();
  renderAll();
}

function typeLabel(type) {
  return {
    event: "Evento",
    task: "Tarea",
    note: "Nota"
  }[type] || "Evento";
}

function deleteCalendarItem(id, linkedTaskId = null) {
  if (linkedTaskId) {
    tasks = tasks.map(t =>
      t.id === linkedTaskId ? { ...t, scheduledDate: null } : t
    );
  }

  calendarItems = calendarItems.filter(item => item.id !== id);
  saveAll();
  renderAll();
}

function renderCalendar() {
  const miniGrid = document.getElementById("miniCalendarGrid");
  const grid = document.getElementById("calendarGrid");
  const miniTitle = document.getElementById("miniCalendarTitle");
  const label = document.getElementById("calendarMonthLabel");

  const monthLabel = calendarDate.toLocaleDateString("es-ES", {
    month: "long",
    year: "numeric"
  });

  if (miniTitle) {
    miniTitle.textContent = calendarDate.toLocaleDateString("es-ES", {
      month: "short",
      year: "numeric"
    });
  }
  if (label) label.textContent = monthLabel;

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const offset = (first.getDay() + 6) % 7;
  const today = dateKey(new Date());

  const miniDays = [];
  const fullDays = [];

  for (let i = 0; i < offset; i++) {
    miniDays.push(`<div class="mini-day empty"></div>`);
    fullDays.push(`<div class="calendar-day empty"></div>`);
  }

  for (let day = 1; day <= last.getDate(); day++) {
    const key = dateKey(new Date(year, month, day));
    const items = calendarItemsForDate(key);
    const isToday = key === today;
    const isSelected = key === dateKey(selectedDate);

    miniDays.push(`
      <button
        class="mini-day ${isToday ? "today" : ""} ${isSelected ? "selected" : ""} ${items.length ? "has-items" : ""}"
        onclick="selectDate('${key}')"
      >${day}</button>
    `);

    fullDays.push(`
      <div
        class="calendar-day ${isToday ? "today" : ""} ${isSelected ? "selected" : ""}"
        onclick="selectDate('${key}')"
        ondragover="event.preventDefault()"
        ondrop="dropTaskOnCalendar(event, '${key}')"
      >
        <span class="calendar-number">${day}</span>

        <div class="calendar-items">
          ${items.slice(0, 3).map(item => `
            <span class="calendar-chip ${item.type}">${escapeHTML(item.text)}</span>
          `).join("")}
        </div>
      </div>
    `);
  }

  if (miniGrid) miniGrid.innerHTML = miniDays.join("");
  if (grid) grid.innerHTML = fullDays.join("");

  renderSelectedDay();
}

function renderSelectedDay() {
  const label = document.getElementById("selectedDateLabel");
  const list = document.getElementById("selectedDayItems");

  if (!label || !list) return;

  const key = dateKey(selectedDate);

  label.textContent = selectedDate.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });

  const items = calendarItemsForDate(key);

  if (items.length === 0) {
    list.innerHTML = `<div class="empty"><strong>Día libre 🌸</strong>Añade una tarea, evento o nota.</div>`;
    return;
  }

  list.innerHTML = items.map(item => `
    <div class="calendar-item">
      <span class="calendar-type">${typeLabel(item.type)}</span>
      <p>${escapeHTML(item.text)}</p>
      <button class="delete-button" onclick="deleteCalendarItem(${item.id}, ${item.linkedTaskId || "null"})">×</button>
    </div>
  `).join("");
}

function renderAgenda() {
  const list = document.getElementById("agendaList");
  const date = document.getElementById("agendaDate");

  if (!list) return;

  const key = dateKey(selectedDate);
  const items = calendarItemsForDate(key);

  if (date) {
    date.textContent = selectedDate.toLocaleDateString("es-ES", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  if (items.length === 0) {
    list.innerHTML = `<div class="empty"><strong>Sin eventos</strong>Selecciona un día del calendario.</div>`;
    return;
  }

  list.innerHTML = items.slice(0, 5).map((item, index) => `
    <div class="agenda-item">
      <span class="time">${tasks.find(t => t.id === item.linkedTaskId)?.time || ["09:30","11:00","14:30","16:00"][index] || "—"}</span>
      <span class="agenda-line ${item.type}"></span>
      <div>
        <p>${escapeHTML(item.text)}</p>
        <span>${typeLabel(item.type)}</span>
      </div>
    </div>
  `).join("");
}

/* =====================
   ACTIVITY / METRICS
===================== */

function addActivity(text, context = "Bloom") {
  activity.unshift(activityItem(text, context));
  activity = activity.slice(0, 30);
}

function renderActivity() {
  const html = activity.length
    ? activity.map(item => `
      <div class="activity-row">
        <span class="activity-icon">${activityIcon(item.context)}</span>
        <div>
          <p>${escapeHTML(item.text)}</p>
          <span>${escapeHTML(item.context)}</span>
        </div>
        <span>${item.time}</span>
      </div>
    `).join("")
    : `<div class="empty"><strong>Aún no hay actividad</strong>Bloom irá registrando lo importante.</div>`;

  const list = document.getElementById("activityList");
  const full = document.getElementById("activityListFull");

  if (list) list.innerHTML = html;
  if (full) full.innerHTML = html;
}

function activityIcon(context) {
  if (context === "Archivo") return "▱";
  if (context === "Clientes" || context === collectionLabel) return "♙";
  if (context === "Agenda") return "□";
  if (context === "Ideas") return "♢";
  return "☑";
}

function renderMetrics() {
  const today = dateKey(new Date());
  const todayTasks = tasks.filter(t => t.scheduledDate === today && !t.archived);
  const completed = tasks.filter(t => t.done && !t.archived);

  setText("metricTasks", todayTasks.filter(t => !t.done).length);
  setText("metricCompleted", `${completed.length} completadas`);
  setText("metricProgress", tasks.filter(t => !t.archived && !t.done && (t.status || "pending") === "progress").length);
  setText("metricWaiting", tasks.filter(t => !t.archived && !t.done && (t.status || "pending") === "pending").length);
  setText("metricIdeas", ideas.length);

  setText("miniTasksCount", todayTasks.length);
  setText("miniEventsCount", calendarItems.filter(item => item.date === today).length);
  setText("miniWaitingCount", waiting.length);
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}


/* =====================
   NOTIFICATIONS
===================== */

function toggleNotifications() {
  const panel = document.getElementById("notificationPanel");
  if (!panel) return;

  panel.classList.toggle("hidden");
  renderNotifications();
}

function renderNotifications() {
  const list = document.getElementById("notificationList");
  const count = document.getElementById("notificationCount");

  if (!list) return;

  const items = [];

  const overdueWaiting = waiting.slice(0, 3).map(item => ({
    icon: "◷",
    title: item.text,
    detail: "Seguimiento pendiente"
  }));

  const highTasks = tasks
    .filter(task => !task.done && !task.archived && task.priority === "high")
    .slice(0, 3)
    .map(task => ({
      icon: "☑",
      title: task.text,
      detail: "Alta prioridad"
    }));

  const todayKey = dateKey(new Date());
  const todayEvents = calendarItems
    .filter(item => item.date === todayKey)
    .slice(0, 3)
    .map(item => ({
      icon: "▣",
      title: item.text,
      detail: typeLabel(item.type) + " para hoy"
    }));

  items.push(...highTasks, ...overdueWaiting, ...todayEvents);

  if (count) {
    count.textContent = items.length;
  }

  if (items.length === 0) {
    list.innerHTML = `
      <div class="empty">
        <strong>Todo tranquilo 🌸</strong>
        No hay notificaciones pendientes.
      </div>
    `;
    return;
  }

  list.innerHTML = items.map(item => `
    <div class="notification-item">
      <span>${item.icon}</span>
      <div>
        <p>${escapeHTML(item.title)}</p>
        <small>${escapeHTML(item.detail)}</small>
      </div>
    </div>
  `).join("");
}



/* =====================
   FOCUS MODE
===================== */

function setFocusMinutes(minutes) {
  focusMinutes = minutes;
  focusSeconds = minutes * 60;
  renderFocusCounter();
}

function selectFocusTask(id) {
  focusTaskId = id;

  document.querySelectorAll(".focus-pick").forEach(item => {
    item.classList.toggle("active", Number(item.dataset.taskId) === id);
  });
}

function startFocusSession() {
  if (!focusTaskId) {
    const first = getFocusTask();
    if (first) focusTaskId = first.id;
  }

  if (!focusTaskId) {
    showToast("Añade una tarea para empezar");
    return;
  }

  if (!focusStartedAt) {
    focusStartedAt = new Date();
  }

  clearInterval(focusTimer);

  focusTimer = setInterval(() => {
    focusSeconds = Math.max(0, focusSeconds - 1);
    renderFocusCounter();

    if (focusSeconds === 0) {
      finishFocusSession();
    }
  }, 1000);

  showToast("Sesión de enfoque iniciada 🌸");
}

function pauseFocusSession() {
  clearInterval(focusTimer);
  focusTimer = null;
  showToast("Sesión pausada");
}

function finishFocusSession() {
  clearInterval(focusTimer);
  focusTimer = null;

  const task = tasks.find(item => item.id === focusTaskId);
  const minutes = focusStartedAt
    ? Math.max(1, Math.round((new Date() - focusStartedAt) / 60000))
    : focusMinutes;

  const summary = document.getElementById("focusSessionSummary");

  if (summary) {
    summary.classList.remove("hidden");
    summary.innerHTML = `
      <strong>Sesión completada 🌸</strong>
      <p>${minutes} minutos dedicados${task ? ` a “${escapeHTML(task.text)}”` : ""}.</p>
    `;
  }

  if (task) {
    addActivity(`Sesión de enfoque: ${task.text}`, "Enfoque");
  }

  focusStartedAt = null;
  focusSeconds = focusMinutes * 60;
  renderFocusCounter();
  saveAll();
  renderAll();
}

function renderFocusCounter() {
  const counter = document.getElementById("focusCounter");
  if (!counter) return;

  const minutes = String(Math.floor(focusSeconds / 60)).padStart(2, "0");
  const seconds = String(focusSeconds % 60).padStart(2, "0");

  counter.textContent = `${minutes}:${seconds}`;
}

function renderFocusMode() {
  const list = document.getElementById("focusPickList");
  if (!list) return;

  const activeTasks = sortTasks(tasks.filter(task => !task.done && !task.archived)).slice(0, 6);

  if (activeTasks.length === 0) {
    list.innerHTML = `<div class="empty"><strong>No hay tareas pendientes</strong>Añade una tarea para iniciar una sesión.</div>`;
    renderFocusCounter();
    return;
  }

  if (!focusTaskId || !activeTasks.some(task => task.id === focusTaskId)) {
    focusTaskId = activeTasks[0].id;
  }

  list.innerHTML = activeTasks.map(task => `
    <div class="focus-pick ${task.id === focusTaskId ? "active" : ""}" data-task-id="${task.id}" onclick="selectFocusTask(${task.id})">
      <button class="check" onclick="event.stopPropagation(); toggleTask(${task.id})"></button>
      <strong>${escapeHTML(task.text)}</strong>
      <span>${priorityLabel(task.priority)}</span>
    </div>
  `).join("");

  renderFocusCounter();
}

/* =====================
   SETTINGS
===================== */

function applySettings() {
  document.body.classList.remove(
    "accent-lavender",
    "accent-sage",
    "accent-peach",
    "compact-density",
    "reduce-animations",
    "hide-completed",
    "hide-home-calendar",
    "hide-home-activity"
  );

  if (settings.accent && settings.accent !== "pink") {
    document.body.classList.add(`accent-${settings.accent}`);
  }

  if (settings.density === "compact") document.body.classList.add("compact-density");
  if (settings.animations === "off") document.body.classList.add("reduce-animations");
  if (settings.hideCompleted) document.body.classList.add("hide-completed");
  if (!settings.showCalendarHome) document.body.classList.add("hide-home-calendar");
  if (!settings.showActivityHome) document.body.classList.add("hide-home-activity");

  const brand = document.querySelector(".brand h1");
  if (brand) brand.textContent = settings.workspaceName || "Bloom";

  document.title = settings.workspaceName || "Bloom";
}

function loadSettingsForm() {
  setInputValue("accentInput", settings.accent || "pink");
  setInputValue("densityInput", settings.density || "airy");
  setInputValue("animationsInput", settings.animations || "on");
  setInputValue("collectionLabelSelect", collectionLabel || "Empresas");

  setCheckbox("hideCompletedInput", Boolean(settings.hideCompleted));
  setCheckbox("showCalendarHomeInput", settings.showCalendarHome !== false);
  setCheckbox("showActivityHomeInput", settings.showActivityHome !== false);
  setCheckbox("confirmDeleteInput", Boolean(settings.confirmDelete));
}

function setInputValue(id, value) {
  const el = document.getElementById(id);
  if (el) el.value = value;
}

function setCheckbox(id, value) {
  const el = document.getElementById(id);
  if (el) el.checked = value;
}

function saveSettings() {
  settings = {
    ...settings,
    accent: document.getElementById("accentInput")?.value || "pink",
    density: document.getElementById("densityInput")?.value || "airy",
    animations: document.getElementById("animationsInput")?.value || "on",
    hideCompleted: Boolean(document.getElementById("hideCompletedInput")?.checked),
    showCalendarHome: Boolean(document.getElementById("showCalendarHomeInput")?.checked),
    showActivityHome: Boolean(document.getElementById("showActivityHomeInput")?.checked),
    confirmDelete: Boolean(document.getElementById("confirmDeleteInput")?.checked)
  };

  const selectedLabel = document.getElementById("collectionLabelSelect")?.value;
  if (selectedLabel) {
    collectionLabel = selectedLabel;
    localStorage.setItem(STORAGE.collectionLabel, collectionLabel);
    navLabels.clients = collectionLabel;
    setStorage(STORAGE.navLabels, navLabels);
  }

  setStorage(STORAGE.settings, settings);

  applySettings();
  renderNavLabels();
  renderClients();
  renderAll();
  showToast("Centro Bloom actualizado 🌸");
}

function renderSettingsLabels() {
  return;
}

function updateNavLabel(key, value) {
  navLabels[key] = value.trim() || key;
  setStorage(STORAGE.navLabels, navLabels);
  renderNavLabels();
}

function getBloomBackupData() {
  return {
    exportedAt: new Date().toISOString(),
    version: "0.9",
    settings,
    navLabels,
    collectionLabel,
    tasks,
    waiting,
    ideas,
    activity,
    calendarItems,
    clients,
    postits
  };
}

function exportBloomData() {
  const output = document.getElementById("exportOutput");
  if (output) {
    output.value = JSON.stringify(getBloomBackupData(), null, 2);
    output.select();
  }
}

function downloadBloomBackup() {
  const data = JSON.stringify(getBloomBackupData(), null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `bloom-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();

  URL.revokeObjectURL(url);
  exportBloomData();
  showToast("Backup descargado 🌸");
}

function importBloomData(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);

      settings = data.settings || settings;
      navLabels = data.navLabels || navLabels;
      collectionLabel = data.collectionLabel || collectionLabel;
      tasks = data.tasks || tasks;
      waiting = data.waiting || waiting;
      ideas = data.ideas || ideas;
      activity = data.activity || activity;
      calendarItems = data.calendarItems || calendarItems;
      clients = data.clients || clients;
      postits = data.postits || postits;

      localStorage.setItem(STORAGE.collectionLabel, collectionLabel);
      setStorage(STORAGE.settings, settings);
      setStorage(STORAGE.navLabels, navLabels);
      saveAll();

      applySettings();
      renderAll();
      showToast("Backup importado 🌸");
    } catch {
      showToast("No he podido importar ese archivo");
    }
  };

  reader.readAsText(file);
}

function resetDemoData() {
  const ok = confirm("¿Seguro que quieres borrar los datos guardados de Bloom?");
  if (!ok) return;

  Object.values(STORAGE).forEach(key => localStorage.removeItem(key));
  location.reload();
}

function renderWeeklyStats() {
  const container = document.getElementById("weeklyStats");
  if (!container) return;

  const completed = tasks.filter(task => task.done).length;
  const total = Math.max(tasks.length, 1);
  const percentage = Math.min(100, Math.round((completed / total) * 100));
  const meetings = calendarItems.filter(item => item.type === "event").length;

  container.innerHTML = `
    <div class="stat-line">
      <header>
        <span>Progreso general</span>
        <strong>${percentage}%</strong>
      </header>
      <div class="stat-bar"><span style="width:${percentage}%"></span></div>
    </div>

    <div class="stat-grid">
      <div class="stat-mini"><strong>${completed}</strong><span>tareas completadas</span></div>
      <div class="stat-mini"><strong>${clients.length}</strong><span>${collectionLabel.toLowerCase()} activas</span></div>
      <div class="stat-mini"><strong>${meetings}</strong><span>eventos</span></div>
      <div class="stat-mini"><strong>${ideas.length}</strong><span>ideas</span></div>
    </div>
  `;
}

/* =====================
   THEME / EVENTS
===================== */

function toggleTheme() {
  document.body.classList.toggle("dark");
  localStorage.setItem(STORAGE.theme, document.body.classList.contains("dark") ? "dark" : "light");
}

function loadTheme() {
  if (localStorage.getItem(STORAGE.theme) === "dark") {
    document.body.classList.add("dark");
  }
}

function focusInput(id) {
  document.getElementById(id)?.focus();
  setView("today");
}

function bindEvents() {
  document.getElementById("themeBtn")?.addEventListener("click", toggleTheme);
  document.getElementById("notificationBtn")?.addEventListener("click", toggleNotifications);

  document.getElementById("searchInput")?.addEventListener("input", renderAll);

  document.getElementById("postitInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") addPostit();
  });

  document.getElementById("taskInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") addTask();
  });

  document.getElementById("waitingInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") addWaiting();
  });

  document.getElementById("ideaInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") addIdea();
  });

  document.getElementById("calendarInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") addCalendarItem();
  });

  ["clientNameInput", "clientContactInput", "clientPhoneInput", "clientEmailInput", "clientAddressInput"].forEach(id => {
    document.getElementById(id)?.addEventListener("keydown", e => {
      if (e.key === "Enter") addClient();
    });
  });

  document.getElementById("intentionInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") saveIntention();
  });

  document.getElementById("taskEditorModal")?.addEventListener("click", e => {
    if (e.target.id === "taskEditorModal") closeTaskEditor();
  });

  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      document.getElementById("searchInput")?.focus();
    }

    if (e.key === "Escape") {
      closeTaskEditor();
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
      e.preventDefault();
      setView("today");
      setTimeout(() => document.getElementById("taskInput")?.focus(), 50);
    }
  });
}

/* =====================
   RENDER
===================== */





/* =====================
   BLOOM LIBRARY · INDEXEDDB DOCUMENT SYSTEM
===================== */

const LIBRARY_DB_NAME = "bloom_library_db_v11";
const LIBRARY_DB_VERSION = 1;
const LIBRARY_FILE_STORE = "files";

let libraryFiles = [];
let libraryFolders = loadLibraryFolderNames();
let libraryFolderMeta = loadLibraryFolderMeta();
let editingLibraryFolderName = null;
let libraryFilter = "all";
let libraryFolderFilter = null;
let libraryViewMode = localStorage.getItem("bloom_library_view_mode") || "grid";
let libraryPendingFiles = [];
let libraryPendingIndex = 0;
let selectedLibraryFileId = null;

function fallbackLibraryFolders() {
  return ["Empresas", "Personal", "Portfolio", "Bloom"];
}

function cleanFolderString(value, fallback = "Bloom") {
  if (!value) return fallback;

  if (typeof value === "string") {
    return value === "[object Object]" ? fallback : value;
  }

  if (typeof value === "object") {
    const name = value.name || value.label || value.title || "";
    return name && name !== "[object Object]" ? name : fallback;
  }

  return String(value);
}

function loadLibraryFolderNames() {
  const keys = [
    "bloom_library_folders_simple_v12",
    "bloom_library_folders_v12_stable",
    "bloom_library_folders_v12",
    "bloom_library_folders_v11"
  ];

  let raw = null;

  for (const key of keys) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(value) && value.length) {
        raw = value;
        break;
      }
    } catch {}
  }

  const names = (raw || fallbackLibraryFolders())
    .map((item, index) => cleanFolderString(item, fallbackLibraryFolders()[index % 4]))
    .filter(Boolean);

  const unique = [...new Set(names)];

  localStorage.setItem("bloom_library_folders_simple_v12", JSON.stringify(unique));
  return unique;
}

function loadLibraryFolderMeta() {
  try {
    return JSON.parse(localStorage.getItem("bloom_library_folder_meta_simple_v12")) || {};
  } catch {
    return {};
  }
}

function saveLibraryFolderData() {
  libraryFolders = [...new Set(libraryFolders.map(name => cleanFolderString(name)).filter(Boolean))];
  localStorage.setItem("bloom_library_folders_simple_v12", JSON.stringify(libraryFolders));
  localStorage.setItem("bloom_library_folder_meta_simple_v12", JSON.stringify(libraryFolderMeta));
}

function getDefaultLibraryFolderName() {
  return libraryFolders[0] || "Bloom";
}

function cleanLibraryFolderName(value) {
  return cleanFolderString(value, getDefaultLibraryFolderName());
}

function getFolderMeta(name) {
  const folderName = cleanLibraryFolderName(name);
  const index = libraryFolders.indexOf(folderName);
  const defaults = [
    { icon: "🏢", color: "pink", pinned: true, order: 0 },
    { icon: "🌿", color: "green", pinned: false, order: 1 },
    { icon: "🎨", color: "purple", pinned: false, order: 2 },
    { icon: "🌸", color: "peach", pinned: false, order: 3 }
  ];

  return {
    icon: libraryFolderMeta[folderName]?.icon || defaults[index % 4]?.icon || "📁",
    color: libraryFolderMeta[folderName]?.color || defaults[index % 4]?.color || "pink",
    pinned: Boolean(libraryFolderMeta[folderName]?.pinned ?? defaults[index % 4]?.pinned),
    order: Number.isFinite(libraryFolderMeta[folderName]?.order) ? libraryFolderMeta[folderName].order : index
  };
}

function sortLibraryFolders() {
  libraryFolders = [...libraryFolders].sort((a, b) => {
    const metaA = getFolderMeta(a);
    const metaB = getFolderMeta(b);

    if (metaA.pinned !== metaB.pinned) return Number(metaB.pinned) - Number(metaA.pinned);
    return (metaA.order || 0) - (metaB.order || 0);
  });

  libraryFolders.forEach((name, order) => {
    libraryFolderMeta[name] = { ...getFolderMeta(name), order };
  });

  saveLibraryFolderData();
}

function escapeJS(value = "") {
  return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function repairLibraryFolderReferences() {
  const oldKeys = [
    "bloom_library_folders_v11",
    "bloom_library_folders_v12",
    "bloom_library_folders_v12_stable"
  ];

  oldKeys.forEach(key => localStorage.removeItem(key));

  libraryFolders = loadLibraryFolderNames();
  libraryFolderMeta = loadLibraryFolderMeta();
  sortLibraryFolders();

  let changed = false;

  for (const file of libraryFiles) {
    const clean = cleanLibraryFolderName(file.folder);

    if (file.folder !== clean) {
      await saveLibraryRecord({
        ...file,
        folder: clean,
        updatedAt: new Date().toISOString()
      });
      changed = true;
    }
  }

  if (changed) await loadLibraryFiles();
}


function openLibraryDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(LIBRARY_DB_NAME, LIBRARY_DB_VERSION);

    request.onupgradeneeded = event => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(LIBRARY_FILE_STORE)) {
        const store = db.createObjectStore(LIBRARY_FILE_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
        store.createIndex("folder", "folder");
        store.createIndex("name", "name");
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function libraryDBAction(mode, callback) {
  const db = await openLibraryDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(LIBRARY_FILE_STORE, mode);
    const store = tx.objectStore(LIBRARY_FILE_STORE);
    const result = callback(store);

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function loadLibraryFiles() {
  try {
    const db = await openLibraryDB();

    await new Promise((resolve, reject) => {
      const tx = db.transaction(LIBRARY_FILE_STORE, "readonly");
      const store = tx.objectStore(LIBRARY_FILE_STORE);
      const request = store.getAll();

      request.onsuccess = () => {
        libraryFiles = request.result || [];
        resolve();
      };

      request.onerror = () => reject(request.error);
    });

    db.close();
  } catch (error) {
    console.error("Bloom Library load error", error);
    showToast("No he podido cargar la Biblioteca");
  }
}

async function saveLibraryRecord(record) {
  await libraryDBAction("readwrite", store => store.put(record));
}

async function deleteLibraryRecord(id) {
  await libraryDBAction("readwrite", store => store.delete(id));
}

function libraryIcon(file = {}) {
  const type = (file.type || "").toLowerCase();
  const name = (file.originalName || file.name || "").toLowerCase();

  if (type.includes("pdf") || name.endsWith(".pdf")) return "📄";
  if (type.includes("image") || /\.(png|jpg|jpeg|webp|svg)$/.test(name)) return "🖼️";
  if (name.endsWith(".doc") || name.endsWith(".docx")) return "📝";
  if (name.endsWith(".xls") || name.endsWith(".xlsx")) return "📊";
  if (name.endsWith(".ppt") || name.endsWith(".pptx")) return "📽️";
  if (name.endsWith(".zip")) return "🗜️";
  return "📁";
}

function formatLibrarySize(bytes = 0) {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unit = 0;

  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit++;
  }

  return `${size.toFixed(size >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function formatLibraryDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function setLibraryFilter(filter, folder = null) {
  libraryFilter = filter;
  libraryFolderFilter = filter === "folder" ? cleanLibraryFolderName(folder) : null;
  renderLibrary();
}

function setLibraryViewMode(mode) {
  libraryViewMode = mode;
  localStorage.setItem("bloom_library_view_mode", mode);
  renderLibrary();
}

function addLibraryFolder() {
  const input = document.getElementById("libraryFolderInput");
  const name = input?.value.trim();

  if (!name) {
    showToast("Escribe un nombre para la carpeta");
    return;
  }

  if (libraryFolders.some(folder => folder.toLowerCase() === name.toLowerCase())) {
    showToast("Esa carpeta ya existe");
    return;
  }

  libraryFolders.push(name);
  libraryFolderMeta[name] = {
    icon: "📁",
    color: "pink",
    pinned: false,
    order: libraryFolders.length - 1
  };

  sortLibraryFolders();

  if (input) input.value = "";

  renderLibrary();
  showToast("Carpeta creada 🌸");
}

function openLibraryFolderEditor(name) {
  const folderName = cleanLibraryFolderName(name);
  if (!libraryFolders.includes(folderName)) return;

  editingLibraryFolderName = folderName;
  const meta = getFolderMeta(folderName);

  document.getElementById("libraryFolderNameEdit").value = folderName;
  document.getElementById("libraryFolderIconEdit").value = meta.icon || "📁";
  document.getElementById("libraryFolderColorEdit").value = meta.color || "pink";
  document.getElementById("libraryFolderPinnedEdit").value = meta.pinned ? "pinned" : "normal";

  document.getElementById("libraryFolderModal")?.classList.remove("hidden");
}

function closeLibraryFolderEditor() {
  editingLibraryFolderName = null;
  document.getElementById("libraryFolderModal")?.classList.add("hidden");
}

async function saveLibraryFolderEditor() {
  const oldName = editingLibraryFolderName;
  if (!oldName) return;

  const nextName = document.getElementById("libraryFolderNameEdit")?.value.trim();

  if (!nextName) {
    showToast("La carpeta necesita nombre");
    return;
  }

  const duplicate = libraryFolders.some(folder =>
    folder !== oldName && folder.toLowerCase() === nextName.toLowerCase()
  );

  if (duplicate) {
    showToast("Ya existe una carpeta con ese nombre");
    return;
  }

  const previousMeta = getFolderMeta(oldName);
  const nextMeta = {
    icon: document.getElementById("libraryFolderIconEdit")?.value.trim() || "📁",
    color: document.getElementById("libraryFolderColorEdit")?.value || "pink",
    pinned: document.getElementById("libraryFolderPinnedEdit")?.value === "pinned",
    order: previousMeta.order
  };

  libraryFolders = libraryFolders.map(folder => folder === oldName ? nextName : folder);
  delete libraryFolderMeta[oldName];
  libraryFolderMeta[nextName] = nextMeta;

  if (oldName !== nextName) {
    for (const file of libraryFiles.filter(file => cleanLibraryFolderName(file.folder) === oldName)) {
      await saveLibraryRecord({
        ...file,
        folder: nextName,
        updatedAt: new Date().toISOString()
      });
    }

    await loadLibraryFiles();

    if (libraryFolderFilter === oldName) libraryFolderFilter = nextName;
  }

  sortLibraryFolders();
  closeLibraryFolderEditor();
  renderLibrary();
  showToast("Carpeta actualizada 🌸");
}

async function deleteLibraryFolder() {
  const name = editingLibraryFolderName;
  if (!name) return;

  if (libraryFolders.length <= 1) {
    showToast("Debe quedar al menos una carpeta");
    return;
  }

  const fallback = libraryFolders.find(folder => folder !== name) || "Bloom";

  for (const file of libraryFiles.filter(file => cleanLibraryFolderName(file.folder) === name)) {
    await saveLibraryRecord({
      ...file,
      folder: fallback,
      updatedAt: new Date().toISOString()
    });
  }

  await loadLibraryFiles();

  libraryFolders = libraryFolders.filter(folder => folder !== name);
  delete libraryFolderMeta[name];

  if (libraryFolderFilter === name) {
    libraryFilter = "all";
    libraryFolderFilter = null;
  }

  sortLibraryFolders();
  closeLibraryFolderEditor();
  renderLibrary();
  showToast("Carpeta eliminada");
}

function moveLibraryFolder(name, direction) {
  sortLibraryFolders();

  const index = libraryFolders.indexOf(name);
  const target = index + direction;

  if (index < 0 || target < 0 || target >= libraryFolders.length) return;

  const copy = [...libraryFolders];
  const [folder] = copy.splice(index, 1);
  copy.splice(target, 0, folder);

  libraryFolders = copy;
  libraryFolders.forEach((folderName, order) => {
    libraryFolderMeta[folderName] = { ...getFolderMeta(folderName), order };
  });

  saveLibraryFolderData();
  renderLibrary();
}

function toggleLibraryFolderPinned(name) {
  const meta = getFolderMeta(name);

  libraryFolderMeta[name] = {
    ...meta,
    pinned: !meta.pinned
  };

  sortLibraryFolders();
  renderLibrary();
}

function resetLibraryFolders() {
  localStorage.removeItem("bloom_library_folders_v11");
  localStorage.removeItem("bloom_library_folders_v12");
  localStorage.removeItem("bloom_library_folders_v12_stable");
  localStorage.removeItem("bloom_library_folders_simple_v12");
  localStorage.removeItem("bloom_library_folder_meta_simple_v12");

  libraryFolders = fallbackLibraryFolders();
  libraryFolderMeta = {};
  saveLibraryFolderData();

  libraryFilter = "all";
  libraryFolderFilter = null;

  repairLibraryFolderReferences().then(() => {
    renderLibrary();
    showToast("Carpetas reparadas 🌸");
  });
}

function renderLibraryFolders() {
  const list = document.getElementById("libraryFolderList");
  if (!list) return;

  sortLibraryFolders();

  list.innerHTML = libraryFolders.map((folderName, index) => {
    const meta = getFolderMeta(folderName);
    const count = libraryFiles.filter(file => cleanLibraryFolderName(file.folder) === folderName).length;
    const active = libraryFilter === "folder" && libraryFolderFilter === folderName;

    return `
      <div class="library-folder-item ${active ? "active" : ""} color-${escapeHTML(meta.color || "pink")}">
        <button class="library-filter" data-library-filter="folder" data-folder="${escapeHTML(folderName)}" onclick="setLibraryFilter('folder', '${escapeJS(folderName)}')">
          <span><i>${escapeHTML(meta.icon || "📁")}</i>${escapeHTML(folderName)}</span>
          <b>${count}</b>
        </button>

        <div class="library-folder-actions">
          <button title="Subir" onclick="moveLibraryFolder('${escapeJS(folderName)}', -1)" ${index === 0 ? "disabled" : ""}>↑</button>
          <button title="Bajar" onclick="moveLibraryFolder('${escapeJS(folderName)}', 1)" ${index === libraryFolders.length - 1 ? "disabled" : ""}>↓</button>
          <button title="Fijar" onclick="toggleLibraryFolderPinned('${escapeJS(folderName)}')">${meta.pinned ? "★" : "☆"}</button>
          <button title="Editar" onclick="openLibraryFolderEditor('${escapeJS(folderName)}')">✎</button>
          <button title="Eliminar" onclick="openLibraryFolderEditor('${escapeJS(folderName)}')">🗑</button>
        </div>
      </div>
    `;
  }).join("");
}

function populateLibraryFolderSelects() {
  sortLibraryFolders();

  const options = libraryFolders.map(folderName => {
    const meta = getFolderMeta(folderName);
    return `<option value="${escapeHTML(folderName)}">${escapeHTML(meta.icon || "📁")} ${escapeHTML(folderName)}</option>`;
  }).join("");

  ["libraryFolderSelect", "libraryEditFolder"].forEach(id => {
    const select = document.getElementById(id);
    if (select) select.innerHTML = options;
  });

  const clientOptions = `
    <option value="">Sin empresa asociada</option>
    ${clients.map(client => `<option value="${client.id}">${escapeHTML(client.name)}</option>`).join("")}
  `;

  ["libraryClientSelect", "libraryEditClient"].forEach(id => {
    const select = document.getElementById(id);
    if (select) select.innerHTML = clientOptions;
  });
}

function getLibraryQuery() {
  return document.getElementById("librarySearchInput")?.value.trim().toLowerCase() || "";
}

function filteredLibraryFiles() {
  const query = getLibraryQuery();
  const now = Date.now();
  const recentLimit = 1000 * 60 * 60 * 24 * 14;

  return libraryFiles
    .filter(file => {
      if (libraryFilter === "favorites" && !file.favorite) return false;
      if (libraryFilter === "recent" && now - new Date(file.createdAt).getTime() > recentLimit) return false;
      if (libraryFilter === "folder" && cleanLibraryFolderName(file.folder) !== libraryFolderFilter) return false;

      if (!query) return true;

      return [
        file.name,
        file.originalName,
        cleanLibraryFolderName(file.folder),
        file.notes,
        ...(file.tags || [])
      ].join(" ").toLowerCase().includes(query);
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function renderLibraryFolders() {
  const list = document.getElementById("libraryFolderList");
  if (!list) return;

  list.innerHTML = libraryFolders.map(folder => {
    const count = libraryFiles.filter(file => file.folder === folder).length;

    return `
      <button class="library-filter" data-library-filter="folder" data-folder="${escapeHTML(folder)}" onclick="setLibraryFilter('folder', '${escapeHTML(folder).replace(/'/g, "\\'")}')">
        <span>${escapeHTML(folder)}</span>
        <b>${count}</b>
      </button>
    `;
  }).join("");
}

function populateLibraryFolderSelects() {
  const options = libraryFolders.map(folder => `<option value="${escapeHTML(folder)}">${escapeHTML(folder)}</option>`).join("");

  ["libraryFolderSelect", "libraryEditFolder"].forEach(id => {
    const select = document.getElementById(id);
    if (select) select.innerHTML = options;
  });

  const clientOptions = `
    <option value="">Sin empresa asociada</option>
    ${clients.map(client => `<option value="${client.id}">${escapeHTML(client.name)}</option>`).join("")}
  `;

  ["libraryClientSelect", "libraryEditClient"].forEach(id => {
    const select = document.getElementById(id);
    if (select) select.innerHTML = clientOptions;
  });
}

function setupLibraryDropzone() {
  const dropzone = document.getElementById("libraryDropzone");
  const input = document.getElementById("libraryFileInput");

  if (!dropzone || !input || dropzone.dataset.ready === "true") return;

  dropzone.dataset.ready = "true";

  dropzone.addEventListener("click", () => input.click());

  input.addEventListener("change", () => {
    const files = [...(input.files || [])];
    if (files.length) prepareLibraryImport(files);
    input.value = "";
  });

  ["dragenter", "dragover"].forEach(eventName => {
    dropzone.addEventListener(eventName, event => {
      event.preventDefault();
      dropzone.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach(eventName => {
    dropzone.addEventListener(eventName, event => {
      event.preventDefault();
      dropzone.classList.remove("drag-over");
    });
  });

  dropzone.addEventListener("drop", event => {
    const files = [...(event.dataTransfer?.files || [])];
    if (files.length) prepareLibraryImport(files);
  });
}

function prepareLibraryImport(files) {
  libraryPendingFiles = files;
  libraryPendingIndex = 0;
  openLibraryImport();
}

function openLibraryImport() {
  populateLibraryFolderSelects();

  if (!libraryPendingFiles.length) {
    document.getElementById("libraryFileInput")?.click();
    return;
  }

  const file = libraryPendingFiles[libraryPendingIndex];

  const nameInput = document.getElementById("libraryNameInput");
  const folderSelect = document.getElementById("libraryFolderSelect");
  const tagsInput = document.getElementById("libraryTagsInput");
  const notesInput = document.getElementById("libraryNotesInput");
  const clientSelect = document.getElementById("libraryClientSelect");

  if (nameInput) nameInput.value = file.name.replace(/\.[^.]+$/, "");
  if (folderSelect && !folderSelect.value) folderSelect.value = getDefaultLibraryFolderName();
  if (tagsInput) tagsInput.value = "";
  if (notesInput) notesInput.value = "";
  if (clientSelect) clientSelect.value = "";

  const icon = document.getElementById("libraryImportIcon");
  const name = document.getElementById("libraryImportName");
  const meta = document.getElementById("libraryImportMeta");

  if (icon) icon.textContent = libraryIcon({ type: file.type, originalName: file.name });
  if (name) name.textContent = file.name;
  if (meta) meta.textContent = `${formatLibrarySize(file.size)} · ${file.type || "Archivo"}`;

  document.getElementById("libraryImportModal")?.classList.remove("hidden");
}

function closeLibraryImport() {
  document.getElementById("libraryImportModal")?.classList.add("hidden");
}

async function saveLibraryImport() {
  const file = libraryPendingFiles[libraryPendingIndex];

  if (!file) {
    closeLibraryImport();
    return;
  }

  const name = document.getElementById("libraryNameInput")?.value.trim() || file.name;
  const folder = cleanLibraryFolderName(document.getElementById("libraryFolderSelect")?.value || getDefaultLibraryFolderName());
  const tags = (document.getElementById("libraryTagsInput")?.value || "")
    .split(",")
    .map(tag => tag.trim())
    .filter(Boolean);
  const clientIdValue = document.getElementById("libraryClientSelect")?.value || "";
  const notes = document.getElementById("libraryNotesInput")?.value.trim() || "";

  const record = {
    id: createId(),
    name,
    originalName: file.name,
    type: file.type || "application/octet-stream",
    size: file.size,
    folder,
    tags,
    notes,
    clientId: clientIdValue ? Number(clientIdValue) : null,
    favorite: false,
    blob: file,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  try {
    await saveLibraryRecord(record);
    await loadLibraryFiles();

    addActivity(`Archivo importado: ${name}`, "Biblioteca");
    showToast("Archivo guardado en Biblioteca 🌸");

    libraryPendingIndex++;

    if (libraryPendingIndex < libraryPendingFiles.length) {
      openLibraryImport();
    } else {
      libraryPendingFiles = [];
      libraryPendingIndex = 0;
      closeLibraryImport();
    }

    renderLibrary();
  } catch (error) {
    console.error(error);
    showToast("No he podido guardar el archivo");
  }
}

function openLibraryDetail(id) {
  selectedLibraryFileId = id;
  const file = libraryFiles.find(item => item.id === id);
  if (!file) return;

  populateLibraryFolderSelects();

  document.getElementById("libraryDetailTitle").textContent = file.name;
  document.getElementById("libraryEditName").value = file.name || "";
  document.getElementById("libraryEditFolder").value = cleanLibraryFolderName(file.folder || getDefaultLibraryFolderName());
  document.getElementById("libraryEditTags").value = (file.tags || []).join(", ");
  document.getElementById("libraryEditClient").value = file.clientId || "";
  document.getElementById("libraryEditNotes").value = file.notes || "";

  renderLibraryPreview(file);

  document.getElementById("libraryDetailModal")?.classList.remove("hidden");
}

function closeLibraryDetail() {
  selectedLibraryFileId = null;
  document.getElementById("libraryDetailModal")?.classList.add("hidden");
}

function renderLibraryPreview(file) {
  const preview = document.getElementById("libraryPreview");
  if (!preview) return;

  const url = URL.createObjectURL(file.blob);

  if ((file.type || "").startsWith("image/")) {
    preview.innerHTML = `<img src="${url}" alt="${escapeHTML(file.name)}" />`;
    return;
  }

  if ((file.type || "").includes("pdf")) {
    preview.innerHTML = `<iframe src="${url}" title="${escapeHTML(file.name)}"></iframe>`;
    return;
  }

  preview.innerHTML = `
    <div class="library-preview-fallback">
      <span>${libraryIcon(file)}</span>
      <strong>${escapeHTML(file.originalName || file.name)}</strong>
      <p>${formatLibrarySize(file.size)} · ${escapeHTML(file.type || "Archivo")}</p>
    </div>
  `;
}

async function saveLibraryDetails() {
  const file = libraryFiles.find(item => item.id === selectedLibraryFileId);
  if (!file) return;

  const updated = {
    ...file,
    name: document.getElementById("libraryEditName")?.value.trim() || file.name,
    folder: document.getElementById("libraryEditFolder")?.value || cleanLibraryFolderName(file.folder),
    tags: (document.getElementById("libraryEditTags")?.value || "")
      .split(",")
      .map(tag => tag.trim())
      .filter(Boolean),
    clientId: document.getElementById("libraryEditClient")?.value
      ? Number(document.getElementById("libraryEditClient").value)
      : null,
    notes: document.getElementById("libraryEditNotes")?.value.trim() || "",
    updatedAt: new Date().toISOString()
  };

  await saveLibraryRecord(updated);
  await loadLibraryFiles();
  closeLibraryDetail();
  renderLibrary();
  showToast("Documento actualizado 🌸");
}

async function toggleLibraryFavorite() {
  const file = libraryFiles.find(item => item.id === selectedLibraryFileId);
  if (!file) return;

  await saveLibraryRecord({
    ...file,
    favorite: !file.favorite,
    updatedAt: new Date().toISOString()
  });

  await loadLibraryFiles();
  renderLibrary();
  openLibraryDetail(file.id);
}

function downloadLibraryFile(id = selectedLibraryFileId) {
  const file = libraryFiles.find(item => item.id === id);
  if (!file?.blob) return;

  const url = URL.createObjectURL(file.blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = file.originalName || file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

async function deleteLibraryFile() {
  const file = libraryFiles.find(item => item.id === selectedLibraryFileId);
  if (!file) return;

  if (settings.confirmDelete && !confirm("¿Eliminar este archivo?")) return;

  await deleteLibraryRecord(file.id);
  await loadLibraryFiles();

  closeLibraryDetail();
  renderLibrary();
  showToast("Archivo eliminado");
}

function renderLibrary() {
  setupLibraryDropzone();
  populateLibraryFolderSelects();
  renderLibraryFolders();

  const list = document.getElementById("libraryList");
  if (!list) return;

  const files = filteredLibraryFiles();

  document.getElementById("libraryGridBtn")?.classList.toggle("active", libraryViewMode === "grid");
  document.getElementById("libraryListBtn")?.classList.toggle("active", libraryViewMode === "list");

  if (list) {
    list.className = libraryViewMode === "grid" ? "library-grid" : "library-list-view";
  }

  const title = document.getElementById("libraryTitle");
  if (title) {
    title.textContent =
      libraryFilter === "favorites" ? "Favoritos" :
      libraryFilter === "recent" ? "Recientes" :
      libraryFilter === "folder" ? cleanLibraryFolderName(libraryFolderFilter) :
      "Todos los archivos";
  }

  const countAll = document.getElementById("libraryCountAll");
  const countFavorites = document.getElementById("libraryCountFavorites");
  const countRecent = document.getElementById("libraryCountRecent");
  const recentLimit = 1000 * 60 * 60 * 24 * 14;
  const now = Date.now();

  if (countAll) countAll.textContent = libraryFiles.length;
  if (countFavorites) countFavorites.textContent = libraryFiles.filter(file => file.favorite).length;
  if (countRecent) countRecent.textContent = libraryFiles.filter(file => now - new Date(file.createdAt).getTime() < recentLimit).length;

  if (!files.length) {
    list.innerHTML = `
      <div class="library-empty">
        <span>📚</span>
        <strong>Tu Biblioteca está esperando.</strong>
        <p>Importa documentos, imágenes, plantillas o recursos para tenerlos siempre a mano.</p>
        <button onclick="document.getElementById('libraryFileInput')?.click()">Importar archivo</button>
      </div>
    `;
    return;
  }

  list.innerHTML = files.map(file => {
    const client = clients.find(item => item.id === Number(file.clientId));
    const tags = (file.tags || []).slice(0, 3);

    if (libraryViewMode === "list") {
      return `
        <article class="library-row" ondblclick="openLibraryDetail(${file.id})">
          <button onclick="openLibraryDetail(${file.id})">
            <span>${libraryIcon(file)}</span>
            <strong>${escapeHTML(file.name)}</strong>
          </button>
          <small>${escapeHTML(cleanLibraryFolderName(file.folder) || "Sin carpeta")}</small>
          <small>${formatLibrarySize(file.size)}</small>
          <small>${formatLibraryDate(file.createdAt)}</small>
          <div class="library-row-actions">
            <button onclick="downloadLibraryFile(${file.id})">Descargar</button>
            <button onclick="openLibraryDetail(${file.id})">Editar</button>
          </div>
        </article>
      `;
    }

    return `
      <article class="library-card" ondblclick="openLibraryDetail(${file.id})">
        <button class="library-card-main" onclick="openLibraryDetail(${file.id})">
          <span class="library-card-icon">${libraryIcon(file)}</span>
          <strong>${escapeHTML(file.name)}</strong>
          <small>${formatLibrarySize(file.size)} · ${formatLibraryDate(file.createdAt)}</small>
        </button>

        <div class="library-meta">
          <span>${escapeHTML(cleanLibraryFolderName(file.folder) || "Sin carpeta")}</span>
          ${file.favorite ? `<span>★ Favorito</span>` : ""}
          ${client ? `<span>${escapeHTML(client.name)}</span>` : ""}
        </div>

        ${tags.length ? `<div class="library-tags">${tags.map(tag => `<em>${escapeHTML(tag)}</em>`).join("")}</div>` : ""}

        <div class="library-card-actions">
          <button onclick="downloadLibraryFile(${file.id})">Descargar</button>
          <button onclick="openLibraryDetail(${file.id})">Editar</button>
        </div>
      </article>
    `;
  }).join("");
}


function renderAll() {
  renderGreeting();
  renderTasks();
  renderFocus();
  renderIntention();
  renderWaiting();
  renderIdeas();
  renderClients();
  renderCalendar();
  renderAgenda();
  renderActivity();
  renderMetrics();
  renderPostits();
  renderSettingsLabels();
  loadSettingsForm();
  renderWeeklyStats();
  renderFocusMode();
  applySettings();

  if (document.getElementById("view-status")?.classList.contains("active")) {
    const currentStatus = document.getElementById("statusTitle")?.textContent === "En progreso" ? "progress" : "pending";
    renderStatusTasks(currentStatus);
  }
  renderNotifications();

  saveAll();
}

/* =====================
   INIT
===================== */

loadTheme();
applySettings();
setupNavigation();
bindEvents();
renderAll();


/* =====================
   BLOOM GITHUB PAGES READY · RESPONSIVE NAVIGATION
===================== */

function setupResponsiveNavigation() {
  const body = document.body;
  const menuBtn = document.getElementById("mobileMenuBtn");
  const closeBtn = document.getElementById("sidebarCloseBtn");
  const overlay = document.getElementById("mobileOverlay");

  const openMenu = () => {
    body.classList.add("menu-open");
    menuBtn?.setAttribute("aria-expanded", "true");
  };

  const closeMenu = () => {
    body.classList.remove("menu-open");
    menuBtn?.setAttribute("aria-expanded", "false");
  };

  menuBtn?.addEventListener("click", () => {
    body.classList.contains("menu-open") ? closeMenu() : openMenu();
  });

  closeBtn?.addEventListener("click", closeMenu);
  overlay?.addEventListener("click", closeMenu);

  document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
}

setupResponsiveNavigation();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}

loadLibraryFiles().then(() => {
  repairLibraryFolderReferences().then(() => renderLibrary());
});



/* =====================
   SUPABASE CLOUD SYNC · V13
===================== */

function getWorkspaceSupabaseConfig() {
  const saved = getStorage(STORAGE.supabase, null);
  return saved || {
    url: WORKSPACE_SUPABASE_DEFAULT_URL,
    key: WORKSPACE_SUPABASE_DEFAULT_KEY
  };
}

function setWorkspaceCloudStatus(text, mode = "") {
  const el = document.getElementById("cloudWorkspaceStatus");
  if (!el) return;
  el.textContent = text;
  el.className = mode;
}

function workspaceSnapshot() {
  return {
    version: 13,
    updatedAt: new Date().toISOString(),
    tasks,
    waiting,
    ideas,
    activity,
    calendarItems,
    clients,
    postits,
    templates,
    intention,
    intentionTaskId,
    collectionLabel,
    navLabels,
    settings
  };
}

function applyWorkspaceSnapshot(data) {
  if (!data) return false;
  tasks = Array.isArray(data.tasks) ? data.tasks : tasks;
  waiting = Array.isArray(data.waiting) ? data.waiting : waiting;
  ideas = Array.isArray(data.ideas) ? data.ideas : ideas;
  activity = Array.isArray(data.activity) ? data.activity : activity;
  calendarItems = Array.isArray(data.calendarItems) ? data.calendarItems : calendarItems;
  clients = Array.isArray(data.clients) ? data.clients : clients;
  postits = Array.isArray(data.postits) ? data.postits : postits;
  templates = Array.isArray(data.templates) ? data.templates : templates;
  intention = typeof data.intention === "string" ? data.intention : intention;
  intentionTaskId = Number(data.intentionTaskId) || null;
  collectionLabel = data.collectionLabel || collectionLabel;
  navLabels = data.navLabels || navLabels;
  settings = data.settings || settings;
  saveAllLocalOnly();
  return true;
}

async function workspaceCloudSave(silent = false) {
  const cfg = getWorkspaceSupabaseConfig();
  if (!cfg.url || !cfg.key) {
    setWorkspaceCloudStatus("Configura Supabase", "warn");
    if (!silent) showToast("Configura Supabase en Ajustes");
    return false;
  }

  try {
    setWorkspaceCloudStatus("Sincronizando...", "warn");
    const response = await fetch(`${cfg.url}/rest/v1/${WORKSPACE_CLOUD_TABLE}`, {
      method: "POST",
      headers: {
        "apikey": cfg.key,
        "Authorization": `Bearer ${cfg.key}`,
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify({
        id: WORKSPACE_CLOUD_ID,
        data: workspaceSnapshot(),
        updated_at: new Date().toISOString()
      })
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    setWorkspaceCloudStatus("Nube guardada", "ok");
    if (!silent) showToast("Bloom Workspace guardado en nube 🌸");
    return true;
  } catch (error) {
    console.error("workspaceCloudSave", error);
    setWorkspaceCloudStatus("Error nube", "error");
    if (!silent) showToast("No se pudo guardar en Supabase");
    return false;
  }
}

async function workspaceCloudLoad(silent = false) {
  const cfg = getWorkspaceSupabaseConfig();
  if (!cfg.url || !cfg.key) {
    setWorkspaceCloudStatus("Configura Supabase", "warn");
    if (!silent) showToast("Configura Supabase en Ajustes");
    return false;
  }

  try {
    workspaceCloudLoading = true;
    setWorkspaceCloudStatus("Cargando nube...", "warn");
    const response = await fetch(`${cfg.url}/rest/v1/${WORKSPACE_CLOUD_TABLE}?id=eq.${WORKSPACE_CLOUD_ID}&select=data`, {
      method: "GET",
      headers: {
        "apikey": cfg.key,
        "Authorization": `Bearer ${cfg.key}`,
        "Accept": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const rows = await response.json();
    const data = rows?.[0]?.data;
    if (!data) {
      setWorkspaceCloudStatus("Sin copia nube", "warn");
      if (!silent) showToast("Todavía no hay datos en la nube");
      return false;
    }

    applyWorkspaceSnapshot(data);
    renderAll();
    renderNavLabels();
    setWorkspaceCloudStatus("Nube cargada", "ok");
    if (!silent) showToast("Datos cargados desde Supabase 🌸");
    return true;
  } catch (error) {
    console.error("workspaceCloudLoad", error);
    setWorkspaceCloudStatus("Error nube", "error");
    if (!silent) showToast("No se pudo cargar desde Supabase");
    return false;
  } finally {
    setTimeout(() => { workspaceCloudLoading = false; }, 500);
  }
}

function scheduleWorkspaceCloudSave() {
  if (workspaceCloudLoading) return;
  const cfg = getWorkspaceSupabaseConfig();
  if (!cfg.url || !cfg.key) {
    setWorkspaceCloudStatus("Guardado local", "warn");
    return;
  }
  clearTimeout(workspaceCloudTimer);
  setWorkspaceCloudStatus("Pendiente de nube", "warn");
  workspaceCloudTimer = setTimeout(() => workspaceCloudSave(true), 1400);
}

function workspaceHasLocalData() {
  return Boolean(
    tasks.length ||
    waiting.length ||
    ideas.length ||
    activity.length ||
    calendarItems.length ||
    clients.length ||
    postits.length ||
    templates.length
  );
}

async function workspaceAutoLoadIfEmpty() {
  const alreadyAsked = sessionStorage.getItem("bloom_workspace_auto_load_checked");
  if (alreadyAsked) return;
  sessionStorage.setItem("bloom_workspace_auto_load_checked", "1");

  const onlySeedData =
    tasks.length <= 5 &&
    clients.length === 0 &&
    postits.length === 0 &&
    templates.length === 0 &&
    calendarItems.length === 0;

  if (onlySeedData) {
    await workspaceCloudLoad(true);
  }
}

function saveWorkspaceSupabaseConfig() {
  const url = document.getElementById("workspaceSupabaseUrl")?.value.trim();
  const key = document.getElementById("workspaceSupabaseKey")?.value.trim();
  setStorage(STORAGE.supabase, {
    url: url || WORKSPACE_SUPABASE_DEFAULT_URL,
    key: key || WORKSPACE_SUPABASE_DEFAULT_KEY
  });
  setWorkspaceCloudStatus("Nube configurada", "ok");
  showToast("Configuración Supabase guardada 🌸");
}

function fillWorkspaceSupabaseInputs() {
  const cfg = getWorkspaceSupabaseConfig();
  const url = document.getElementById("workspaceSupabaseUrl");
  const key = document.getElementById("workspaceSupabaseKey");
  if (url) url.value = cfg.url || "";
  if (key) key.value = cfg.key || "";
  setWorkspaceCloudStatus(cfg.url && cfg.key ? "Nube configurada" : "Guardado local", cfg.url && cfg.key ? "ok" : "warn");
}

function downloadWorkspaceSchemaSQL() {
  const sql = `create table if not exists bloom_workspace_backups (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);

alter table bloom_workspace_backups enable row level security;

create policy "public read bloom workspace backup"
on bloom_workspace_backups
for select
to anon
using (true);

create policy "public insert bloom workspace backup"
on bloom_workspace_backups
for insert
to anon
with check (true);

create policy "public update bloom workspace backup"
on bloom_workspace_backups
for update
to anon
using (true)
with check (true);`;

  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([sql], { type: "text/sql;charset=utf-8" }));
  a.download = "bloom-workspace-supabase-schema.sql";
  a.click();
}

async function workspaceCloudDiagnostic() {
  const ok = await workspaceCloudSave(true);
  alert(ok
    ? "Diagnóstico OK: Bloom Workspace puede escribir en Supabase."
    : "Error: revisa la tabla bloom_workspace_backups y sus policies en Supabase."
  );
}

const saveAllLocalOnly = saveAll;
saveAll = function saveAllWithCloud() {
  saveAllLocalOnly();
  scheduleWorkspaceCloudSave();
};

document.addEventListener("DOMContentLoaded", () => {
  fillWorkspaceSupabaseInputs();
  document.getElementById("workspaceSaveCloudBtn")?.addEventListener("click", () => workspaceCloudSave(false));
  document.getElementById("workspaceLoadCloudBtn")?.addEventListener("click", () => workspaceCloudLoad(false));
  document.getElementById("workspaceSaveSupabaseConfigBtn")?.addEventListener("click", saveWorkspaceSupabaseConfig);
  document.getElementById("workspaceDownloadSchemaBtn")?.addEventListener("click", downloadWorkspaceSchemaSQL);
  document.getElementById("workspaceCloudDiagnosticBtn")?.addEventListener("click", workspaceCloudDiagnostic);
  setTimeout(workspaceAutoLoadIfEmpty, 900);
});



/* =====================
   WORKSPACE CLOUD FIX V14
   Uses the existing Bloom CRM table: bloom_crm_backups
===================== */

function workspaceCloudErrorMessage(error) {
  const text = String(error?.message || error || "");
  if (text.includes("404") || text.includes("relation") || text.includes("bloom_crm_backups")) {
    return "No encuentro la tabla bloom_crm_backups en Supabase.";
  }
  if (text.includes("401") || text.includes("403") || text.includes("permission") || text.includes("policy")) {
    return "Supabase rechaza el guardado. Revisa las policies RLS para anon.";
  }
  if (text.includes("Failed to fetch") || text.includes("NetworkError")) {
    return "No hay conexión o GitHub/Supabase bloqueó la petición.";
  }
  return text || "Error desconocido de Supabase.";
}

// Override cloud save/load with better diagnostics and existing CRM table
workspaceCloudSave = async function workspaceCloudSaveV14(silent = false) {
  const cfg = getWorkspaceSupabaseConfig();
  if (!cfg.url || !cfg.key) {
    setWorkspaceCloudStatus("Configura Supabase", "warn");
    if (!silent) showToast("Configura Supabase en Ajustes");
    return false;
  }

  try {
    setWorkspaceCloudStatus("Sincronizando...", "warn");
    const response = await fetch(`${cfg.url}/rest/v1/bloom_crm_backups`, {
      method: "POST",
      headers: {
        "apikey": cfg.key,
        "Authorization": `Bearer ${cfg.key}`,
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=representation"
      },
      body: JSON.stringify({
        id: "bloom-workspace-main",
        data: workspaceSnapshot(),
        updated_at: new Date().toISOString()
      })
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`${response.status}: ${text}`);
    }

    localStorage.setItem("bloom_workspace_last_cloud_error", "");
    setWorkspaceCloudStatus("Nube guardada", "ok");
    if (!silent) showToast("Bloom Workspace guardado en nube 🌸");
    return true;
  } catch (error) {
    console.error("workspaceCloudSaveV14", error);
    const message = workspaceCloudErrorMessage(error);
    localStorage.setItem("bloom_workspace_last_cloud_error", message);
    setWorkspaceCloudStatus("Error nube", "error");
    if (!silent) alert("No se pudo guardar en Supabase:\n\n" + message);
    return false;
  }
};

workspaceCloudLoad = async function workspaceCloudLoadV14(silent = false) {
  const cfg = getWorkspaceSupabaseConfig();
  if (!cfg.url || !cfg.key) {
    setWorkspaceCloudStatus("Configura Supabase", "warn");
    if (!silent) showToast("Configura Supabase en Ajustes");
    return false;
  }

  try {
    workspaceCloudLoading = true;
    setWorkspaceCloudStatus("Cargando nube...", "warn");
    const response = await fetch(`${cfg.url}/rest/v1/bloom_crm_backups?id=eq.bloom-workspace-main&select=data`, {
      method: "GET",
      headers: {
        "apikey": cfg.key,
        "Authorization": `Bearer ${cfg.key}`,
        "Accept": "application/json"
      }
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`${response.status}: ${text}`);
    }

    const rows = await response.json();
    const data = rows?.[0]?.data;
    if (!data) {
      setWorkspaceCloudStatus("Sin copia nube", "warn");
      if (!silent) showToast("Todavía no hay datos de Workspace en la nube");
      return false;
    }

    applyWorkspaceSnapshot(data);
    renderAll();
    renderNavLabels();
    setWorkspaceCloudStatus("Nube cargada", "ok");
    if (!silent) showToast("Datos cargados desde Supabase 🌸");
    return true;
  } catch (error) {
    console.error("workspaceCloudLoadV14", error);
    const message = workspaceCloudErrorMessage(error);
    localStorage.setItem("bloom_workspace_last_cloud_error", message);
    setWorkspaceCloudStatus("Error nube", "error");
    if (!silent) alert("No se pudo cargar desde Supabase:\n\n" + message);
    return false;
  } finally {
    setTimeout(() => { workspaceCloudLoading = false; }, 500);
  }
};

workspaceCloudDiagnostic = async function workspaceCloudDiagnosticV14() {
  const ok = await workspaceCloudSave(true);
  const error = localStorage.getItem("bloom_workspace_last_cloud_error");
  alert(ok
    ? "Diagnóstico OK: Bloom Workspace puede guardar en Supabase usando bloom_crm_backups."
    : "Error de diagnóstico:\n\n" + (error || "No se pudo escribir en Supabase.")
  );
};

downloadWorkspaceSchemaSQL = function downloadWorkspaceSchemaSQLV14() {
  const sql = `create table if not exists bloom_crm_backups (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);

alter table bloom_crm_backups enable row level security;

drop policy if exists "public read bloom crm backup" on bloom_crm_backups;
drop policy if exists "public insert bloom crm backup" on bloom_crm_backups;
drop policy if exists "public update bloom crm backup" on bloom_crm_backups;
drop policy if exists "public upsert bloom crm backup" on bloom_crm_backups;

create policy "public read bloom crm backup"
on bloom_crm_backups
for select
to anon
using (true);

create policy "public insert bloom crm backup"
on bloom_crm_backups
for insert
to anon
with check (true);

create policy "public update bloom crm backup"
on bloom_crm_backups
for update
to anon
using (true)
with check (true);`;

  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([sql], { type: "text/sql;charset=utf-8" }));
  a.download = "bloom-shared-supabase-schema.sql";
  a.click();
};
