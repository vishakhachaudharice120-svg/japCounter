const env = window.__ENV || {};

const firebaseConfig = {
  apiKey: env.FIREBASE_API_KEY || "",
  authDomain: env.FIREBASE_AUTH_DOMAIN || "",
  projectId: env.FIREBASE_PROJECT_ID || "",
  storageBucket: env.FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID || "",
  appId: env.FIREBASE_APP_ID || ""
};

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const today = new Date();
let displayMonth = today.getMonth();
let displayYear = today.getFullYear();
let selectedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
let summaryYear = today.getFullYear();
let activeUserName = "";
let activeUserKey = "";
let entriesByDate = {};
let unsubscribeEntries = null;

const userNameInput = document.getElementById("userName");
const loadUserBtn = document.getElementById("loadUserBtn");
const openCreateUserBtn = document.getElementById("openCreateUserBtn");
const userErrorText = document.getElementById("userErrorText");
const activeUserText = document.getElementById("activeUserText");
const firebaseWarning = document.getElementById("firebaseWarning");
const monthSelect = document.getElementById("monthSelect");
const calendarYearSelect = document.getElementById("calendarYearSelect");
const prevMonthBtn = document.getElementById("prevMonthBtn");
const nextMonthBtn = document.getElementById("nextMonthBtn");
const calendarGrid = document.getElementById("calendarGrid");
const selectedDateText = document.getElementById("selectedDateText");
const countInput = document.getElementById("countInput");
const saveCountBtn = document.getElementById("saveCountBtn");
const summaryYearSelect = document.getElementById("summaryYearSelect");
const monthlyList = document.getElementById("monthlyList");
const yearlyTotal = document.getElementById("yearlyTotal");
const yearlyTotalLabel = document.getElementById("yearlyTotalLabel");

const createUserModal = document.getElementById("createUserModal");
const closeCreateUserBtn = document.getElementById("closeCreateUserBtn");
const cancelCreateUserBtn = document.getElementById("cancelCreateUserBtn");
const confirmCreateUserBtn = document.getElementById("confirmCreateUserBtn");
const newUserNameInput = document.getElementById("newUserNameInput");
const newUserErrorText = document.getElementById("newUserErrorText");

let db = null;

function clearUserError() {
  userErrorText.textContent = "";
  userErrorText.classList.add("hidden");
}

function showUserError(msg) {
  userErrorText.textContent = msg;
  userErrorText.classList.remove("hidden");
}

function clearModalError() {
  newUserErrorText.textContent = "";
  newUserErrorText.classList.add("hidden");
}

function showModalError(msg) {
  newUserErrorText.textContent = msg;
  newUserErrorText.classList.remove("hidden");
}

function openCreateModal() {
  clearModalError();
  newUserNameInput.value = "";
  createUserModal.classList.remove("hidden");
  newUserNameInput.focus();
}

function closeCreateModal() {
  createUserModal.classList.add("hidden");
}

function parseFirestoreError(err) {
  if (!err) return "Unknown error.";
  const code = String(err.code || "").toLowerCase();
  if (code.includes("permission-denied")) {
    return "Permission denied by Firestore rules. Update Firestore rules and try again.";
  }
  if (code.includes("unauthenticated")) {
    return "Unauthenticated request. Update Firestore rules or add Firebase Auth.";
  }
  return err.message || "Operation failed.";
}

function isFirebaseConfigured() {
  return Object.values(firebaseConfig).every((v) => String(v).trim() !== "");
}

function initFirebase() {
  if (!isFirebaseConfigured()) {
    firebaseWarning.classList.remove("hidden");
    return;
  }

  firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
}

function safeUserKey(name) {
  return name.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-_]/g, "");
}

function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function dateLabel(date) {
  return `${monthNames[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function populateSelectors() {
  monthNames.forEach((name, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = name;
    monthSelect.appendChild(opt);
  });

  const start = today.getFullYear() - 10;
  const end = today.getFullYear() + 10;

  for (let y = start; y <= end; y += 1) {
    const a = document.createElement("option");
    a.value = String(y);
    a.textContent = String(y);
    calendarYearSelect.appendChild(a);

    const b = document.createElement("option");
    b.value = String(y);
    b.textContent = String(y);
    summaryYearSelect.appendChild(b);
  }

  monthSelect.value = String(displayMonth);
  calendarYearSelect.value = String(displayYear);
  summaryYearSelect.value = String(summaryYear);
}

function renderCalendar() {
  calendarGrid.innerHTML = "";

  dayNames.forEach((day) => {
    const head = document.createElement("div");
    head.className = "day-head";
    head.textContent = day;
    calendarGrid.appendChild(head);
  });

  const firstDay = new Date(displayYear, displayMonth, 1).getDay();
  const daysInMonth = new Date(displayYear, displayMonth + 1, 0).getDate();

  for (let i = 0; i < firstDay; i += 1) {
    const spacer = document.createElement("div");
    spacer.className = "day-cell";
    spacer.style.visibility = "hidden";
    calendarGrid.appendChild(spacer);
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    const dayDate = new Date(displayYear, displayMonth, d);
    const key = dateKey(dayDate);

    const cell = document.createElement("div");
    cell.className = "day-cell";

    const isSelected = key === dateKey(selectedDate);
    const isToday = key === dateKey(today);
    if (isSelected) cell.classList.add("selected");
    if (isToday) cell.classList.add("today");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = String(d);
    btn.addEventListener("click", () => {
      selectedDate = dayDate;
      selectedDateText.textContent = `Selected date: ${dateLabel(selectedDate)}`;
      countInput.value = entriesByDate[key] ? String(entriesByDate[key]) : "";
      renderCalendar();
    });

    const count = document.createElement("div");
    count.className = "day-count";
    count.textContent = entriesByDate[key] ? `${entriesByDate[key]}` : "";

    cell.appendChild(btn);
    cell.appendChild(count);
    calendarGrid.appendChild(cell);
  }
}

function renderSummary() {
  const monthlyTotals = new Array(12).fill(0);

  Object.entries(entriesByDate).forEach(([key, val]) => {
    const [y, m] = key.split("-");
    if (Number(y) === summaryYear) {
      monthlyTotals[Number(m) - 1] += Number(val) || 0;
    }
  });

  monthlyList.innerHTML = "";
  monthlyTotals.forEach((total, idx) => {
    const row = document.createElement("div");
    row.className = "month-row";
    row.innerHTML = `<span>${monthNames[idx]}</span><b>${total}</b>`;
    monthlyList.appendChild(row);
  });

  const allTimeTotal = Object.values(entriesByDate).reduce((a, b) => a + (Number(b) || 0), 0);
  yearlyTotal.textContent = String(allTimeTotal);
  yearlyTotalLabel.textContent = "all time";
}

function listenToEntries() {
  if (!db || !activeUserKey) return;

  if (unsubscribeEntries) {
    unsubscribeEntries();
  }

  unsubscribeEntries = db
    .collection("users")
    .doc(activeUserKey)
    .collection("entries")
    .onSnapshot((snapshot) => {
      entriesByDate = {};
      snapshot.forEach((doc) => {
        const data = doc.data();
        entriesByDate[data.date] = Number(data.count) || 0;
      });

      const selKey = dateKey(selectedDate);
      countInput.value = entriesByDate[selKey] ? String(entriesByDate[selKey]) : "";
      renderCalendar();
      renderSummary();
    }, (err) => {
      console.error(err);
      showUserError(parseFirestoreError(err));
    });
}

function activateUser(userKey, displayName) {
  activeUserKey = userKey;
  activeUserName = displayName;
  userNameInput.value = displayName;
  activeUserText.textContent = `Active user: ${activeUserName}`;
  clearUserError();
  listenToEntries();
}

async function loadExistingUser(name) {
  const userKey = safeUserKey(name);
  if (!userKey) {
    showUserError("Use letters and numbers for username.");
    return;
  }

  const usernameRef = db.collection("usernames").doc(userKey);
  const snap = await usernameRef.get();

  if (!snap.exists) {
    showUserError("User not found. Click Create User first.");
    return;
  }

  const data = snap.data();
  activateUser(userKey, data.displayName || name);
}

async function createNewUser(name) {
  const userKey = safeUserKey(name);
  if (!userKey) {
    showModalError("Use letters and numbers for username.");
    return;
  }

  const usernameRef = db.collection("usernames").doc(userKey);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(usernameRef);
    if (snap.exists) {
      throw new Error("USERNAME_TAKEN");
    }

    tx.set(usernameRef, {
      userKey,
      displayName: name,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  });

  activateUser(userKey, name);
  closeCreateModal();
}

async function setUser() {
  clearUserError();

  const name = userNameInput.value.trim();
  if (!name) {
    showUserError("Please enter your name.");
    return;
  }

  if (!db) {
    showUserError("Firebase is not configured yet.");
    return;
  }

  try {
    await loadExistingUser(name);
  } catch (err) {
    console.error(err);
    showUserError(parseFirestoreError(err));
  }
}

async function handleCreateUser() {
  clearModalError();

  if (!db) {
    showModalError("Firebase is not configured yet.");
    return;
  }

  const name = newUserNameInput.value.trim();
  if (!name) {
    showModalError("Please enter a username.");
    return;
  }

  try {
    await createNewUser(name);
  } catch (err) {
    if (err && err.message === "USERNAME_TAKEN") {
      showModalError("This username is not available.");
      return;
    }

    console.error(err);
    showModalError(parseFirestoreError(err));
  }
}

async function saveCount() {
  if (!db) {
    alert("Firebase is not configured yet.");
    return;
  }

  if (!activeUserKey) {
    alert("Please load a user name first.");
    return;
  }

  const count = Number(countInput.value);
  if (!Number.isFinite(count) || count < 0) {
    alert("Please enter a valid non-negative count.");
    return;
  }

  const key = dateKey(selectedDate);

  await db
    .collection("users")
    .doc(activeUserKey)
    .collection("entries")
    .doc(key)
    .set({
      userName: activeUserName,
      date: key,
      count,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
}

function changeMonth(delta) {
  const d = new Date(displayYear, displayMonth + delta, 1);
  displayMonth = d.getMonth();
  displayYear = d.getFullYear();
  monthSelect.value = String(displayMonth);
  calendarYearSelect.value = String(displayYear);
  renderCalendar();
}

function bindEvents() {
  loadUserBtn.addEventListener("click", () => {
    setUser();
  });

  openCreateUserBtn.addEventListener("click", openCreateModal);
  closeCreateUserBtn.addEventListener("click", closeCreateModal);
  cancelCreateUserBtn.addEventListener("click", closeCreateModal);
  confirmCreateUserBtn.addEventListener("click", handleCreateUser);

  createUserModal.addEventListener("click", (e) => {
    if (e.target === createUserModal) {
      closeCreateModal();
    }
  });

  saveCountBtn.addEventListener("click", () => {
    saveCount().catch((err) => {
      console.error(err);
      alert(parseFirestoreError(err));
    });
  });

  monthSelect.addEventListener("change", () => {
    displayMonth = Number(monthSelect.value);
    renderCalendar();
  });

  calendarYearSelect.addEventListener("change", () => {
    displayYear = Number(calendarYearSelect.value);
    renderCalendar();
  });

  summaryYearSelect.addEventListener("change", () => {
    summaryYear = Number(summaryYearSelect.value);
    renderSummary();
  });

  prevMonthBtn.addEventListener("click", () => changeMonth(-1));
  nextMonthBtn.addEventListener("click", () => changeMonth(1));

  userNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      setUser();
    }
  });

  newUserNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      handleCreateUser();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !createUserModal.classList.contains("hidden")) {
      closeCreateModal();
    }
  });
}

function boot() {
  initFirebase();
  populateSelectors();
  closeCreateModal();
  selectedDateText.textContent = `Selected date: ${dateLabel(selectedDate)}`;
  renderCalendar();
  renderSummary();
  bindEvents();
}

boot();
