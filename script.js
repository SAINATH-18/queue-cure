/* ===================================================================
   QUEUE CURE — script.js
   This file contains ALL the logic for the queue system.

   HOW DATA IS STORED:
   We keep one JavaScript object called "queueData" that holds
   everything the app needs to remember. Every time it changes,
   we save it into the browser's LocalStorage as a JSON string.

   queueData = {
     nextTokenNumber: 101,        -> the token number to give to the NEXT new patient
     avgConsultationTime: 5,      -> minutes per patient (set by receptionist)
     currentToken: null,          -> the token currently being served (or null)
     servedCount: 0,              -> how many patients served today
     waitingList: [ {token, name}, {token, name}, ... ]  -> patients waiting in order
   }

   HOW LIVE UPDATES WORK (no page refresh):
   Whenever the Receptionist screen changes queueData, we save it to
   LocalStorage. The browser automatically fires a "storage" event in
   EVERY OTHER TAB that has this same site open. The Patient Waiting
   Room screen listens for that event and instantly redraws itself.
   This is how two separate browser tabs (Receptionist tab + Patient
   tab) can stay in sync live, with no server and no page refresh.
   =================================================================== */


/* -------------------- STORAGE KEY -------------------- */
const STORAGE_KEY = "queueCureData";


/* -------------------- DEFAULT / SAMPLE DATA --------------------
   This is used the very first time the app runs (so judges/testers
   immediately see a working queue instead of an empty screen). */
function getSampleData() {
  return {
    nextTokenNumber: 105,       // a few sample patients already exist (101-104), so next is 105
    avgConsultationTime: 5,
    currentToken: null,
    servedCount: 0,
    waitingList: [
      { token: 101, name: "Ravi Kumar" },
      { token: 102, name: "Anjali Mehta" },
      { token: 103, name: "Suresh Pillai" },
      { token: 104, name: "Fatima Sheikh" },
    ],
  };
}


/* -------------------- LOAD DATA FROM LOCALSTORAGE -------------------- */
function loadQueueData() {
  const raw = localStorage.getItem(STORAGE_KEY);

  if (!raw) {
    // Nothing saved yet -> this is a first run, so seed sample data
    const sample = getSampleData();
    saveQueueData(sample);
    return sample;
  }

  // Convert the saved JSON text back into a real JavaScript object
  return JSON.parse(raw);
}


/* -------------------- SAVE DATA TO LOCALSTORAGE --------------------
   Every function that changes the queue calls this at the end.
   Saving here is what triggers the "storage" event in other tabs. */
function saveQueueData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}


/* Our in-memory copy of the data, loaded once when the page opens */
let queueData = loadQueueData();


/* =====================================================================
   QUEUE LOGIC FUNCTIONS
   These are the "brain" of the app — adding patients, calling next,
   resetting, etc. They only touch queueData and then save + re-render.
   ===================================================================== */

// Add a new patient to the end of the waiting list
function addPatient(name) {
  const newPatient = {
    token: queueData.nextTokenNumber,
    name: name.trim(),
  };

  queueData.waitingList.push(newPatient);
  queueData.nextTokenNumber += 1; // next patient gets the next number

  saveQueueData(queueData);
  renderEverything();
}

// Move the first patient in line to "currently serving"
function callNextPatient() {
  if (queueData.waitingList.length === 0) {
    alert("No patients waiting in the queue.");
    return;
  }

  // Remove the first patient from the waiting list (shift = take from front)
  const nextPatient = queueData.waitingList.shift();

  queueData.currentToken = nextPatient;
  queueData.servedCount += 1;

  saveQueueData(queueData);
  renderEverything();
}

// Update how many minutes each consultation takes (affects wait-time estimate)
function setAverageTime(minutes) {
  queueData.avgConsultationTime = minutes;
  saveQueueData(queueData);
  renderEverything();
}

// Wipe everything and start a fresh queue from token 101
function resetQueue() {
  const confirmed = confirm("This will clear the entire queue. Continue?");
  if (!confirmed) return;

  queueData = {
    nextTokenNumber: 101,
    avgConsultationTime: queueData.avgConsultationTime, // keep the saved consultation time
    currentToken: null,
    servedCount: 0,
    waitingList: [],
  };

  saveQueueData(queueData);
  renderEverything();
}


/* =====================================================================
   RENDERING FUNCTIONS
   These take the current queueData and update the HTML on screen.
   We call renderEverything() after every change so both the
   Receptionist screen and the Patient screen always show fresh data.
   ===================================================================== */

function renderEverything() {
  renderReceptionistScreen();
  renderPatientScreen();
}

// ---- Fill in the Receptionist Dashboard ----
function renderReceptionistScreen() {
  // "Now Serving" box
  const tokenEl = document.getElementById("receptionistCurrentToken");
  const nameEl = document.getElementById("receptionistCurrentName");

  if (queueData.currentToken) {
    tokenEl.textContent = "#" + queueData.currentToken.token;
    nameEl.textContent = queueData.currentToken.name;
  } else {
    tokenEl.textContent = "--";
    nameEl.textContent = "No patient called yet";
  }

  // Stats
  document.getElementById("waitingCount").textContent = queueData.waitingList.length;
  document.getElementById("servedCount").textContent = queueData.servedCount;

  // Average time input (keep it in sync in case it was changed elsewhere)
  document.getElementById("avgTime").value = queueData.avgConsultationTime;

  // Queue list
  const listEl = document.getElementById("queueList");
  listEl.innerHTML = ""; // clear old list before redrawing

  if (queueData.waitingList.length === 0) {
    listEl.innerHTML = '<li class="queue-empty-msg">No patients waiting.</li>';
  } else {
    queueData.waitingList.forEach((patient) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <span>${patient.name}</span>
        <span class="queue-token-tag">#${patient.token}</span>
      `;
      listEl.appendChild(li);
    });
  }
}

// ---- Fill in the Patient Waiting Room screen ----
function renderPatientScreen() {
  const tokenEl = document.getElementById("patientCurrentToken");
  const nameEl = document.getElementById("patientCurrentName");
  const aheadEl = document.getElementById("patientAheadCount");
  const waitEl = document.getElementById("patientEstWait");
  const listEl = document.getElementById("patientQueueList");

  // Now serving
  if (queueData.currentToken) {
    tokenEl.textContent = "#" + queueData.currentToken.token;
    nameEl.textContent = queueData.currentToken.name;
  } else {
    tokenEl.textContent = "--";
    nameEl.textContent = "Please wait for your token to be called";
  }

  // Patients ahead + estimated wait time
  const patientsAhead = queueData.waitingList.length;
  const estimatedMinutes = patientsAhead * queueData.avgConsultationTime;

  aheadEl.textContent = patientsAhead;
  waitEl.textContent = estimatedMinutes + " min";

  // Upcoming queue list
  listEl.innerHTML = "";

  if (queueData.waitingList.length === 0) {
    listEl.innerHTML = '<li class="queue-empty-msg">No patients waiting.</li>';
  } else {
    queueData.waitingList.forEach((patient) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <span>${patient.name}</span>
        <span class="queue-token-tag">#${patient.token}</span>
      `;
      listEl.appendChild(li);
    });
  }
}


/* =====================================================================
   EVENT LISTENERS — connect HTML buttons/forms to the logic above
   ===================================================================== */

// Add Patient form submit
document.getElementById("addPatientForm").addEventListener("submit", function (e) {
  e.preventDefault(); // stop the page from refreshing on form submit

  const input = document.getElementById("patientName");
  const name = input.value;

  if (name.trim() === "") return; // ignore empty names

  addPatient(name);
  input.value = ""; // clear the input box for the next patient
  input.focus();
});

// Call Next Token button
document.getElementById("callNextBtn").addEventListener("click", callNextPatient);

// Save Average Time button
document.getElementById("saveAvgTimeBtn").addEventListener("click", function () {
  const minutes = parseInt(document.getElementById("avgTime").value, 10);

  if (isNaN(minutes) || minutes <= 0) {
    alert("Please enter a valid number of minutes.");
    return;
  }

  setAverageTime(minutes);
});

// Reset Queue button
document.getElementById("resetQueueBtn").addEventListener("click", resetQueue);


/* -------------------- TAB SWITCHING (Receptionist <-> Patient) -------------------- */
const tabReceptionist = document.getElementById("tabReceptionist");
const tabPatient = document.getElementById("tabPatient");
const receptionistScreen = document.getElementById("receptionistScreen");
const patientScreen = document.getElementById("patientScreen");

tabReceptionist.addEventListener("click", function () {
  receptionistScreen.classList.remove("hidden");
  patientScreen.classList.add("hidden");
  tabReceptionist.classList.add("active-tab");
  tabPatient.classList.remove("active-tab");
});

tabPatient.addEventListener("click", function () {
  patientScreen.classList.remove("hidden");
  receptionistScreen.classList.add("hidden");
  tabPatient.classList.add("active-tab");
  tabReceptionist.classList.remove("active-tab");
});


/* -------------------- DARK MODE TOGGLE -------------------- */
const darkModeToggle = document.getElementById("darkModeToggle");

// Restore saved dark mode preference (separate localStorage key from queue data)
if (localStorage.getItem("queueCureDarkMode") === "true") {
  document.body.classList.add("dark-mode");
}

darkModeToggle.addEventListener("click", function () {
  document.body.classList.toggle("dark-mode");
  const isDark = document.body.classList.contains("dark-mode");
  localStorage.setItem("queueCureDarkMode", isDark);
});


/* =====================================================================
   LIVE CROSS-TAB UPDATES (the "real-time" feature)

   The "storage" event automatically fires on the `window` object of
   every OTHER open tab/window of the same site whenever localStorage
   is changed (it does NOT fire in the tab that made the change).

   So: open this site in two browser tabs —
     Tab 1 = Receptionist Dashboard
     Tab 2 = Patient Waiting Room
   Click "Call Next Token" in Tab 1, and Tab 2 updates immediately,
   with no page refresh and no server involved.
   ===================================================================== */
window.addEventListener("storage", function (event) {
  if (event.key === STORAGE_KEY) {
    queueData = JSON.parse(event.newValue);
    renderEverything();
  }
});


/* -------------------- INITIAL RENDER -------------------- */
// Draw the screens once when the page first loads
renderEverything();
