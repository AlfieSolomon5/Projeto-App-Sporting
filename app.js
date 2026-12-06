
const tabs = [...document.querySelectorAll(".tab")];
const panels = [...document.querySelectorAll(".panel")];

function showTab(name) {
  tabs.forEach(t =>
    t.classList.toggle("active", t.dataset.tab === name)
  );
  panels.forEach(p =>
    p.classList.toggle("active", p.id === name)
  );
  window.scrollTo({ top: 0, behavior: "smooth" });
}

tabs.forEach(t =>
  t.addEventListener("click", () => showTab(t.dataset.tab))
);

document.querySelectorAll("[data-go]").forEach(b =>
  b.addEventListener("click", () => showTab(b.dataset.go))
);

const toast = document.getElementById("toast");

function message(text) {
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3200);
}

async function enableNotifications() {
  if (!("Notification" in window)) {
    message("Este navegador não suporta notificações.");
    return;
  }

  if (!("serviceWorker" in navigator)) {
    message("As notificações precisam de um navegador compatível.");
    return;
  }

  try {
    await navigator.serviceWorker.register("./sw.js");
    const permission = await Notification.requestPermission();

    if (permission === "granted") {
      message("Permissão concedida. Estamos a preparar os alertas.");
    } else {
      message("As notificações não foram autorizadas.");
    }
  } catch (e) {
    message("Não foi possível preparar as notificações.");
  }
}

document.getElementById("notifyBtn")
  ?.addEventListener("click", enableNotifications);

document.getElementById("quickNotify")
  ?.addEventListener("click", enableNotifications);

const API_URL = "/.netlify/functions/football";
const SPORTING_ID = 56761;

let allFixtures = [];

function formatDate(dateString) {
  const date = new Date(dateString);

  return {
    day: new Intl.DateTimeFormat("pt-PT", {
      day: "2-digit",
      timeZone: "Europe/Lisbon"
    }).format(date),

    month: new Intl.DateTimeFormat("pt-PT", {
      month: "short",
      timeZone: "Europe/Lisbon"
    }).format(date),

    full: new Intl.DateTimeFormat("pt-PT", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "Europe/Lisbon"
    }).format(date),

    time: new Intl.DateTimeFormat("pt-PT", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Lisbon"
    }).format(date)
  };
}

function fixtureStatus(fixture) {
  const type = fixture.status?.type;

  if (type === "inprogress" || type === "live") return "A decorrer";
  if (type === "finished") return "Terminado";
  if (type === "postponed") return "Adiado";
  if (type === "canceled" || type === "cancelled") return "Cancelado";

  return "Agendado";
}

function createFixtureCard(fixture) {
  const home = fixture.home?.name || "Casa";
  const away = fixture.away?.name || "Visitante";
  const date = formatDate(fixture.startTime);
  const competition = fixture.league?.name || "Futebol";

  const status = fixtureStatus(fixture);
  const started = ["inprogress", "live", "finished"].includes(
    fixture.status?.type
  );

  const homeScore = fixture.homeScore?.current;
  const awayScore = fixture.awayScore?.current;

  const score = started &&
    homeScore !== null && homeScore !== undefined &&
    awayScore !== null && awayScore !== undefined
      ? `${homeScore} : ${awayScore}`
      : "— : —";

  const card = document.createElement("article");
  card.className = "fixture";

  card.innerHTML = `
    <div class="datebox">
      <b>${date.day}</b>
      <small>${date.month}</small>
    </div>
    <div class="fixture-info">
      <b>${home} <span class="muted">vs</span> ${away}</b>
      <small>${competition} · ${date.time}</small>
    </div>
    <span class="status">${score}</span>
  `;

  return card;
}

function renderHome(fixtures) {
  const upcoming = fixtures
    .filter(f => f.status?.type === "notstarted")
    .slice(0, 2);

  const matchCard = document.querySelector(".match-card");

  if (matchCard && upcoming.length) {
    const f = upcoming[0];
    const date = formatDate(f.startTime);

    matchCard.innerHTML = `
      <div class="match-meta">
        <span>${f.league?.name || "FUTEBOL"}</span>
        <span>${date.full}</span>
      </div>
      <div class="scoreline">
        <div class="club">
          <div class="club-badge sporting">SCP</div>
          <strong>${f.home?.name || "Casa"}</strong>
        </div>
        <div class="score">
          <strong>— : —</strong>
          <small>${date.time}</small>
        </div>
        <div class="club">
          <div class="club-badge opponent">ADV</div>
          <strong>${f.away?.name || "Visitante"}</strong>
        </div>
      </div>
      <div class="match-footer">
        <span>${date.full}</span>
        <span class="status">Próximo jogo</span>
      </div>
    `;
  }

  const listCard = document.querySelector("#inicio .list-card");

  if (listCard) {
    listCard.innerHTML = "";

    upcoming.forEach(f => {
      listCard.appendChild(createFixtureCard(f));
    });

    if (!upcoming.length) {
      listCard.textContent = "Não há próximos jogos disponíveis.";
    }
  }
}

function renderGames(fixtures) {
  const panel = document.querySelector("#jogos .empty-state");

  if (!panel) return;

  const container = document.createElement("div");
  container.className = "list-card";

  fixtures.forEach(f => {
    container.appendChild(createFixtureCard(f));
  });

  panel.replaceWith(container);
}

async function loadFixtures() {
  try {
    message("A carregar os jogos do Sporting...");

    const response = await fetch(
      `${API_URL}?action=fixtures&id=${SPORTING_ID}&type=upcoming`
    );

    if (!response.ok) {
      throw new Error("Erro na resposta da API");
    }

    const result = await response.json();

    allFixtures = (result.data || [])
      .filter(f => f.sport === "football")
      .sort((a, b) =>
        new Date(a.startTime) - new Date(b.startTime)
      );

    renderHome(allFixtures);
    renderGames(allFixtures);

    const note = document.querySelector(".demo-note");
    if (note) {
      note.innerHTML =
        '<span class="dot"></span> DADOS DE FUTEBOL · SPORTING CP';
    }

    message("Jogos do Sporting atualizados!");
  } catch (error) {
    console.error(error);
    message("Não foi possível carregar os jogos. Tenta novamente mais tarde.");
  }
}

document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(b =>
      b.classList.remove("active")
    );
    button.classList.add("active");
    message("Os filtros serão ligados na próxima atualização.");
  });
});

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

loadFixtures();

