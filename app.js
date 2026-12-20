
const tabs = [...document.querySelectorAll(".tab")];
const panels = [...document.querySelectorAll(".panel")];

function showTab(name) {
  tabs.forEach(t => t.classList.toggle("active", t.dataset.tab === name));
  panels.forEach(p => p.classList.toggle("active", p.id === name));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

tabs.forEach(t => t.addEventListener("click", () => showTab(t.dataset.tab)));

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

const API_URL = "/api/football";
const SPORTING_ID = 56761;

// Chave pública VAPID atual
const VAPID_PUBLIC_KEY = "BKHy65BA5TCAVXJYw2EOPbNY0jfOkyFe25ifUleLe-RXZ6jobdOcernZVeKBZmq99I-sKRoqXNdr23kq7XQctnM";
console.log("VERSÃO NOVA DO SPORTING CP");

async function enableNotifications() {
  let status = document.getElementById("notificationStatus");

  if (!status) {
    status = document.createElement("div");
    status.id = "notificationStatus";
    status.style.cssText =
      "position:fixed;top:15px;left:5%;width:90%;box-sizing:border-box;z-index:99999;background:#14532d;color:white;padding:16px;border-radius:12px;text-align:center;font-size:15px;";
    document.body.prepend(status);
  }

  function showStatus(text) {
    status.textContent = text;
    status.style.display = "block";
  }

  try {
    showStatus("A verificar o suporte a notificações...");

    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      throw new Error("Este dispositivo não suporta notificações push.");
    }

    showStatus("A verificar autorização das notificações...");

    let permission = Notification.permission;

    if (permission === "default") {
      permission = await Notification.requestPermission();
    }

    if (permission !== "granted") {
      throw new Error("As notificações não estão autorizadas.");
    }

    showStatus("A preparar o serviço de notificações...");

    await navigator.serviceWorker.register("./sw.js");
    const registration = await navigator.serviceWorker.ready;

    showStatus("A verificar a subscrição push...");

    let subscription =
      await registration.pushManager.getSubscription();
          if (subscription) {
      await subscription.unsubscribe();
      subscription = null;
    }

    if (!subscription) {
      showStatus("A criar uma nova subscrição...");

      const padding =
        "=".repeat((4 - VAPID_PUBLIC_KEY.length % 4) % 4);

      const base64 = (VAPID_PUBLIC_KEY + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

      const rawKey = atob(base64);

      const applicationServerKey = Uint8Array.from(
        rawKey,
        char => char.charCodeAt(0)
      );

      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey
      });
    }

    showStatus("A guardar a subscrição na base de dados...");

    const response = await fetch("/api/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        subscription: subscription.toJSON()
      })
    });

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(
        result.error || `Erro ao guardar a subscrição (${response.status}).`
      );
    }

    showStatus("Notificações ativadas com sucesso! 🦁💚");

  } catch (error) {
    console.error("Erro nas notificações:", error);
    showStatus("Erro nas notificações: " + error.message);
  }
}

document.getElementById("notifyBtn")?.addEventListener("click", enableNotifications);
document.getElementById("quickNotify")?.addEventListener("click", enableNotifications);

function formatDate(dateString) {
  const date = new Date(dateString);
  const options = { timeZone: "Europe/Lisbon" };

  return {
    day: new Intl.DateTimeFormat("pt-PT", { ...options, day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat("pt-PT", { ...options, month: "short" }).format(date),
    full: new Intl.DateTimeFormat("pt-PT", {
      ...options, day: "2-digit", month: "long", year: "numeric"
    }).format(date),
    time: new Intl.DateTimeFormat("pt-PT", {
      ...options, hour: "2-digit", minute: "2-digit"
    }).format(date)
  };
}

// Identifica exclusivamente o Sporting CP.
function isSportingTeam(team) {
  const teamId = Number(team?.id);
  const teamName = (team?.name || "").trim().toLowerCase();

  return teamId === SPORTING_ID ||
    teamName === "sporting cp" ||
    teamName === "sporting clube de portugal";
}


function createTeamCrest(team, fallback = "—") {
  const wrapper = document.createElement("span");
  wrapper.className = "team-crest";

  const crest = team?.crest;

  if (crest && /^https:\/\/.+/i.test(crest)) {
    const image = document.createElement("img");
    image.src = crest;
    image.alt = `Emblema ${team?.name || "da equipa"}`;
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";

    image.onerror = () => {
      wrapper.textContent = fallback;
      image.remove();
    };

    wrapper.appendChild(image);
  } else {
    wrapper.textContent = fallback;
  }

  return wrapper;
}

function teamFallback(team) {
  const name = team?.name || "";
  return isSportingTeam(team)
    ? "SCP"
    : (name.slice(0, 3).toUpperCase() || "—");
}

function renderFeaturedCrest(container, team) {
  if (!container) return;

  container.textContent = "";
  container.appendChild(createTeamCrest(team, teamFallback(team)));
}

function createFixtureCard(fixture) {
  const home = fixture.home || {};
  const away = fixture.away || {};
  const date = formatDate(fixture.startTime);
  const competition = fixture.league?.name || "Futebol";

  const card = document.createElement("article");
  card.className = "fixture";

  const datebox = document.createElement("div");
  datebox.className = "datebox";
  datebox.innerHTML = `<b>${date.day}</b><small>${date.month}</small>`;

  const info = document.createElement("div");
  info.className = "fixture-info";

  const teams = document.createElement("div");
  teams.style.display = "flex";
  teams.style.alignItems = "center";
  teams.style.flexWrap = "wrap";
  teams.style.gap = "7px";
  teams.style.fontWeight = "bold";

  const homeCrest = createTeamCrest(home, teamFallback(home));
  const homeName = document.createElement("span");
  homeName.textContent = home.name || "Casa";

  const separator = document.createElement("span");
  separator.textContent = "vs";
  separator.style.opacity = "0.55";

  const awayCrest = createTeamCrest(away, teamFallback(away));
  const awayName = document.createElement("span");
  awayName.textContent = away.name || "Visitante";

  teams.append(homeCrest, homeName, separator, awayCrest, awayName);

  const details = document.createElement("small");
  details.textContent = `${competition} · ${date.time}`;

  info.append(teams, details);

  const status = document.createElement("span");
  status.className = "status";
  status.textContent = "— : —";

  card.append(datebox, info, status);
  return card;
}

let featuredCountdownTimer = null;

function updateFeaturedCountdown(startTime) {
  const countdown = document.getElementById("featuredCountdown");
  if (!countdown) return;

  if (featuredCountdownTimer) {
    clearInterval(featuredCountdownTimer);
  }

  function update() {
    const difference = new Date(startTime).getTime() - Date.now();

    if (difference <= 0) {
      countdown.textContent = "HORA DO JOGO";
      clearInterval(featuredCountdownTimer);
      return;
    }

    const days = Math.floor(difference / 86400000);
    const hours = Math.floor((difference % 86400000) / 3600000);
    const minutes = Math.floor((difference % 3600000) / 60000);
    const seconds = Math.floor((difference % 60000) / 1000);

    countdown.textContent =
      `${days}D  ${String(hours).padStart(2, "0")}H  ` +
      `${String(minutes).padStart(2, "0")}M  ` +
      `${String(seconds).padStart(2, "0")}S`;
  }

  update();
  featuredCountdownTimer = setInterval(update, 1000);
}

async function loadFixtures() {
  try {
    const response = await fetch(
      `${API_URL}?action=fixtures&id=${SPORTING_ID}&type=upcoming`
    );

    if (!response.ok) throw new Error("Erro nos jogos");

    const result = await response.json();

    const fixtures = (result.data || [])
      .filter(f => f.sport === "football")
      .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

    const upcoming = fixtures
      .filter(f => f.status?.type === "notstarted")
      .slice(0, 2);

    const matchCard = document.querySelector(".match-card");

    if (matchCard && upcoming.length) {
      const f = upcoming[0];
      const date = formatDate(f.startTime);

    
      const homeClass = isSportingTeam(f.home) ? "sporting" : "opponent";
      const awayClass = isSportingTeam(f.away) ? "sporting" : "opponent";

      matchCard.innerHTML = `
        <div class="match-meta">
          <span>${dayGameEscape(f.league?.name || "FUTEBOL")}</span>
          <span>PRÓXIMO ENCONTRO</span>
        </div>

        <div class="scoreline">
          <div class="club">
            <div class="club-badge ${homeClass}" id="featuredHomeBadge"></div>
            <strong>${dayGameEscape(f.home?.name || "Casa")}</strong>
          </div>

          <div class="score">
            <strong>— : —</strong>
            <small>${date.time}</small>
          </div>

          <div class="club">
            <div class="club-badge ${awayClass}" id="featuredAwayBadge"></div>
            <strong>${dayGameEscape(f.away?.name || "Visitante")}</strong>
          </div>
        </div>

        <div class="featured-countdown-label">
          CONTAGEM ATÉ AO JOGO
        </div>

        <div class="featured-countdown" id="featuredCountdown">
          A calcular...
        </div>

        <div class="match-footer">
          <span>${date.full}</span>
          <span class="status">Próximo jogo</span>
        </div>
      `;
      renderFeaturedCrest(
  document.getElementById("featuredHomeBadge"),
  f.home
);

renderFeaturedCrest(
  document.getElementById("featuredAwayBadge"),
  f.away
);

      updateFeaturedCountdown(f.startTime);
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

    const oldPanel = document.querySelector("#jogos .empty-state");

    if (oldPanel) {
      const container = document.createElement("div");
      container.className = "list-card";

      fixtures.forEach(f => {
        container.appendChild(createFixtureCard(f));
      });

      oldPanel.replaceWith(container);
    }

    const note = document.querySelector(".demo-note");

    if (note) {
      note.innerHTML =
        '<span class="dot"></span> DADOS DE FUTEBOL · SPORTING CP';
    }

  } catch (error) {
    console.error("Erro ao carregar jogos:", error);
    message("Não foi possível carregar os jogos.");
  }
}



async function loadLiveScores() {
  const panel = document.getElementById("jogos");
  if (!panel) return;

  let section = document.getElementById("sporting-live-section");

  if (!section) {
    section = document.createElement("section");
    section.id = "sporting-live-section";
    section.style.marginBottom = "20px";
    panel.prepend(section);
  }

  try {
    const response = await fetch(`${API_URL}?action=live`);

    if (!response.ok) throw new Error("Erro nos resultados em direto");

    const result = await response.json();

    const sportingMatches = (result.data || []).filter(match =>
      match.sport === "football" &&
      (Number(match.home?.id) === SPORTING_ID ||
       Number(match.away?.id) === SPORTING_ID) &&
      ["inprogress", "live"].includes(match.status?.type)
    );

    section.innerHTML = `
      <div class="section-heading">
        <div>
          <p class="eyebrow">ACOMPANHA OS LEÕES</p>
          <h2>Sporting em direto</h2>
        </div>
        <span class="status live-status">AO VIVO</span>
      </div>
    `;

    if (!sportingMatches.length) {
      const empty = document.createElement("div");
      empty.className = "list-card";
      empty.style.padding = "18px";
      empty.textContent = "O Sporting não está a disputar nenhum jogo neste momento.";
      section.appendChild(empty);
      return;
    }

    sportingMatches.forEach(match => {
      const home = match.home || {};
      const away = match.away || {};

      const homeScore = match.homeScore?.current ?? 0;
      const awayScore = match.awayScore?.current ?? 0;

      const statusText = match.status?.phase === "break"
        ? "Intervalo"
        : match.status?.description || "Em direto";

      const homeRed = match.homeScore?.redCards ?? 0;
      const awayRed = match.awayScore?.redCards ?? 0;

      const card = document.createElement("article");
      card.className = "list-card live-match-card";

      const competition = document.createElement("p");
      competition.className = "eyebrow";
      competition.textContent = match.league?.name || "Futebol";

      const scoreline = document.createElement("div");
      scoreline.className = "live-scoreline";

      const homeSide = document.createElement("div");
      homeSide.className = "live-team";

      const homeCrest = createTeamCrest(home, teamFallback(home));

      const homeName = document.createElement("strong");
      homeName.textContent = home.name || "Casa";

      homeSide.append(homeCrest, homeName);

      const score = document.createElement("strong");
      score.className = "live-score";
      score.textContent = `${homeScore} : ${awayScore}`;

      const awaySide = document.createElement("div");
      awaySide.className = "live-team";

      const awayCrest = createTeamCrest(away, teamFallback(away));

      const awayName = document.createElement("strong");
      awayName.textContent = away.name || "Visitante";

      awaySide.append(awayCrest, awayName);

      scoreline.append(homeSide, score, awaySide);

      const details = document.createElement("div");
      details.className = "live-details";
      details.textContent = `🔴 ${statusText}`;

      card.append(competition, scoreline, details);

      if (homeRed || awayRed) {
        const cards = document.createElement("p");
        cards.className = "live-card-details";
        cards.textContent =
          `Cartões vermelhos: ${home.name || "Casa"} ${homeRed} · ${away.name || "Visitante"} ${awayRed}`;
        card.appendChild(cards);
      }

      section.appendChild(card);
    });

  } catch (error) {
    console.error("Erro ao carregar jogos em direto:", error);
    section.textContent = "Não foi possível carregar os resultados em direto.";
  }
}



async function loadRecentResults() {
  const panel = document.getElementById("jogos");
  if (!panel) return;

  let section = document.getElementById("sporting-recent-section");

  if (!section) {
    section = document.createElement("section");
    section.id = "sporting-recent-section";
    section.style.marginTop = "24px";
    panel.appendChild(section);
  }

  try {
    const response = await fetch(
      `${API_URL}?action=fixtures&id=${SPORTING_ID}&type=recent`
    );

    if (!response.ok) throw new Error("Erro nos resultados");

    const result = await response.json();

    const matches = (result.data || [])
      .filter(f =>
        f.sport === "football" &&
        f.status?.type === "finished"
      )
      .sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
      .slice(0, 5);

    section.innerHTML = `
      <div class="section-heading">
        <div>
          <p class="eyebrow">HISTÓRIA LEONINA</p>
          <h2>Últimos resultados</h2>
        </div>
      </div>
    `;

    if (!matches.length) {
      const empty = document.createElement("div");
      empty.className = "list-card";
      empty.style.padding = "16px";
      empty.textContent = "Ainda não há resultados recentes disponíveis.";
      section.appendChild(empty);
      return;
    }

    matches.forEach(match => {
      const date = formatDate(match.startTime);
      const home = match.home || {};
      const away = match.away || {};

      const homeScore = match.homeScore?.current ?? "—";
      const awayScore = match.awayScore?.current ?? "—";

      const card = document.createElement("article");
      card.className = "fixture recent-result";

      const datebox = document.createElement("div");
      datebox.className = "datebox";
      datebox.innerHTML = `<b>${date.day}</b><small>${date.month}</small>`;

      const info = document.createElement("div");
      info.className = "fixture-info";

      const teams = document.createElement("div");
      teams.className = "result-teams";

      const homeSide = document.createElement("div");
      homeSide.className = "result-team";

      const homeCrest = createTeamCrest(home, teamFallback(home));
      const homeName = document.createElement("span");
      homeName.textContent = home.name || "Casa";
      homeSide.append(homeCrest, homeName);

      const score = document.createElement("strong");
      score.className = "result-score";
      score.textContent = `${homeScore} : ${awayScore}`;

      const awaySide = document.createElement("div");
      awaySide.className = "result-team";
      awaySide.style.justifyContent = "flex-end";

      const awayName = document.createElement("span");
      awayName.textContent = away.name || "Visitante";
      const awayCrest = createTeamCrest(away, teamFallback(away));
      awaySide.append(awayName, awayCrest);

      teams.append(homeSide, score, awaySide);

      const details = document.createElement("small");
      details.textContent = `${match.league?.name || "Futebol"} · ${date.time}`;

      info.append(teams, details);

      const status = document.createElement("span");
      status.className = "status";
      status.textContent = "Final";

      card.append(datebox, info, status);
      section.appendChild(card);
    });

  } catch (error) {
    console.error("Erro ao carregar resultados:", error);
    section.textContent = "Não foi possível carregar os últimos resultados.";
  }
}


async function loadStandings() {
  const panel = document.getElementById("classificacao");
  if (!panel) return;

  try {
    const [ligaResponse, championsResponse] = await Promise.all([
      fetch(`${API_URL}?action=standings`),
      fetch(`${API_URL}?action=champions`)
    ]);

    if (!ligaResponse.ok || !championsResponse.ok) {
      throw new Error("Erro ao carregar classificações");
    }

    const [ligaResult, championsResult] = await Promise.all([
      ligaResponse.json(),
      championsResponse.json()
    ]);

    const competitions = {
      liga: {
        name: "Liga Portugal",
        teams: ligaResult.data || []
      },
      champions: {
        name: "Champions League",
        teams: championsResult.data || []
      }
    };

    function renderTable(type) {
      const competition = competitions[type];
      const teams = competition.teams;

      const buttons = `
        <div class="standings-filters">
          <button class="standings-filter ${type === "liga" ? "active" : ""}"
            data-competition="liga">Liga Portugal</button>
          <button class="standings-filter ${type === "champions" ? "active" : ""}"
            data-competition="champions">Champions League</button>
        </div>
      `;

      const table = teams.length ? `
        <div class="standings-table-wrap">
          <table class="standings-table">
            <thead>
              <tr>
                <th>#</th>
                <th class="club-column">Clube</th>
                <th>J</th>
                <th>V</th>
                <th>E</th>
                <th>D</th>
                <th>GM-GS</th>
                <th>Pts</th>
              </tr>
            </thead>
            <tbody>
              ${teams.map(team => {
                const sporting = Number(team.team?.id) === SPORTING_ID;

                const crest = createTeamCrest(
                  team.team,
                  teamFallback(team.team)
                );

                return `
                  <tr class="${sporting ? "sporting-row" : ""}">
                    <td class="position-cell">${dayGameEscape(team.position ?? "—")}</td>
                    <td class="club-cell">
                      <span class="standing-crest" data-team-id="${dayGameEscape(team.team?.id ?? "")}"></span>
                      <span>${dayGameEscape(team.team?.name || "—")}</span>
                    </td>
                    <td>${dayGameEscape(team.played ?? 0)}</td>
                    <td>${dayGameEscape(team.wins ?? 0)}</td>
                    <td>${dayGameEscape(team.draws ?? 0)}</td>
                    <td>${dayGameEscape(team.losses ?? 0)}</td>
                    <td>${dayGameEscape(team.scoresFor ?? 0)}-${dayGameEscape(team.scoresAgainst ?? 0)}</td>
                    <td class="points-cell">${dayGameEscape(team.points ?? 0)}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : `<p>Não há classificação disponível neste momento.</p>`;

      panel.innerHTML = `
        <div class="section-heading">
          <div>
            <p class="eyebrow">SPORTING CP</p>
            <h2>${competition.name}</h2>
          </div>
        </div>
        ${buttons}
        ${table}
        <p class="small-muted">
          J: Jogos · V: Vitórias · E: Empates · D: Derrotas ·
          GM-GS: Golos marcados e sofridos · Pts: Pontos
        </p>
      `;

      teams.forEach(team => {
        const crestContainer = panel.querySelector(
          `.standing-crest[data-team-id="${dayGameEscape(team.team?.id ?? "")}"]`
        );

        if (crestContainer) {
          crestContainer.appendChild(
            createTeamCrest(team.team, teamFallback(team.team))
          );
        }
      });

      panel.querySelectorAll(".standings-filter").forEach(button => {
        button.addEventListener("click", () => {
          renderTable(button.dataset.competition);
        });
      });
    }

    renderTable("liga");

  } catch (error) {
    console.error("Erro nas classificações:", error);
    panel.innerHTML = "<p>Não foi possível carregar as classificações.</p>";
  }
}


document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(b =>
      b.classList.remove("active")
    );

    button.classList.add("active");

    const filter = button.dataset.filter;
    const fixtures = document.querySelectorAll("#jogos .fixture");

    fixtures.forEach(card => {
      const status = card.querySelector(".status")?.textContent.trim();

      let show = true;

      if (filter === "upcoming") {
        show = status === "— : —";
      } else if (filter === "finished") {
        show = status === "Final";
      }

      card.style.display = show ? "" : "none";
    });
  });
});

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("./sw.js").catch(error => {
    console.error("Erro ao registar Service Worker:", error);
  });
}

// Impede que a mesma atualização seja executada em simultâneo.
function preventOverlap(task) {
  let running = false;

  return async function (...args) {
    if (running) return;

    running = true;
    try {
      return await task.apply(this, args);
    } finally {
      running = false;
    }
  };
}

const safeLoadFixtures = preventOverlap(loadFixtures);
const safeLoadLiveScores = preventOverlap(loadLiveScores);
const safeLoadRecentResults = preventOverlap(loadRecentResults);
const safeLoadStandings = preventOverlap(loadStandings);

// Carregamento inicial
safeLoadFixtures();
safeLoadLiveScores();
safeLoadRecentResults();
safeLoadStandings();

// Suspende atualizações periódicas enquanto a PWA está em segundo plano.
function refreshOnlyWhenVisible(task) {
  if (!document.hidden) task();
}

// Atualizações automáticas
setInterval(() => refreshOnlyWhenVisible(safeLoadLiveScores), 300000);
setInterval(() => refreshOnlyWhenVisible(safeLoadFixtures), 900000);
setInterval(() => refreshOnlyWhenVisible(safeLoadRecentResults), 900000);
// NOTÍCIAS DO SPORTING CP

async function loadNews() {
  const list = document.getElementById("newsList");
  const status = document.getElementById("newsStatus");

  if (!list || !status) return;

  status.textContent = "A atualizar notícias...";

  try {
    const response = await fetch("/api/news");

    if (!response.ok) {
      throw new Error("Erro ao carregar notícias");
    }

    const result = await response.json();
    const news = result.news || [];

    list.innerHTML = "";

    if (!news.length) {
      status.textContent = "Não existem notícias disponíveis neste momento.";
      return;
    }

    news.forEach(item => {
      const card = document.createElement("article");
      card.className = "news-card";

      const title = document.createElement("h3");
      title.textContent = item.title || "Notícia do Sporting";

      const description = document.createElement("p");
      description.textContent = item.description || "";

      // Só permite ligações HTTP(S) provenientes do feed.
      function safeNewsUrl(value) {
        try {
          const url = new URL(value);
          return ["https:", "http:"].includes(url.protocol) ? url.href : null;
        } catch {
          return null;
        }
      }

      const linkUrl = safeNewsUrl(item.link);
      const imageUrl = safeNewsUrl(item.image || item.thumbnail);

      if (imageUrl) {
        const image = document.createElement("img");
        image.src = imageUrl;
        image.alt = item.title || "Notícia do Sporting";
        image.loading = "lazy";
        image.referrerPolicy = "no-referrer";
        card.appendChild(image);
      }

      card.append(title, description);

      if (linkUrl) {
        const link = document.createElement("a");
        link.href = linkUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Ler notícia";
        card.appendChild(link);
      }
      list.appendChild(card);
    });

    status.textContent = `${news.length} notícias disponíveis · Atualizadas agora`;

  } catch (error) {
    console.error("Erro nas notícias:", error);
    status.textContent = "Não foi possível carregar as notícias. Tenta novamente.";
  }
}

const safeLoadNews = preventOverlap(loadNews);

// Botão de atualização manual
document.getElementById("refreshNews")?.addEventListener("click", safeLoadNews);

// Carregamento inicial
safeLoadNews();

// Atualização automática a cada 30 minutos, apenas com a app visível.
setInterval(() => refreshOnlyWhenVisible(safeLoadNews), 1800000);

// Ao regressar à app, atualiza os dados sem esperar pelo próximo intervalo.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;

  safeLoadLiveScores();
  safeLoadFixtures();
  safeLoadRecentResults();
  safeLoadStandings();
  safeLoadNews();
});

// ==========================================
// PLANTEL — STRIKERAPI
// ==========================================

async function loadSquad() {
  const panel = document.getElementById("equipa");
  if (!panel) return;

  try {
    const response = await fetch("/api/striker-squad");
    const result = await response.json();

    if (!response.ok || !result.success || !Array.isArray(result.data?.players)) {
      throw new Error(result.error || "Plantel indisponível.");
    }

    const players = result.data.players;
    const groups = [
      { key: "Goalkeeper", label: "Guarda-redes", singular: "Guarda-redes" },
      { key: "Defender", label: "Defesas", singular: "Defesa" },
      { key: "Midfielder", label: "Médios", singular: "Médio" },
      { key: "Forward", label: "Avançados", singular: "Avançado" }
    ];

    const existingCards = new Map();
    panel.querySelectorAll(".squad-group .player-card").forEach(card => {
      const number = card.querySelector(".player-number")?.textContent.trim();
      if (number) existingCards.set(number, card);
    });

    groups.forEach(group => {
      const section = [...panel.querySelectorAll(".squad-group")]
        .find(item => item.querySelector("h3")?.textContent.trim() === group.label);
      if (section) section.querySelector(".squad-grid").textContent = "";
    });

    groups.forEach(group => {
      const section = [...panel.querySelectorAll(".squad-group")]
        .find(item => item.querySelector("h3")?.textContent.trim() === group.label);
      if (!section) return;

      players
        .filter(player => player.position === group.key)
        .sort((a, b) => Number(a.jersey || 999) - Number(b.jersey || 999))
        .forEach(player => {
          const jersey = String(player.jersey || "—");
          let card = existingCards.get(jersey);

          if (!card) {
            card = document.createElement("article");
            card.className = "player-card";

            const photo = document.createElement("div");
            photo.className = "player-photo";
            const initials = document.createElement("span");
            initials.textContent = (player.name || "SCP")
              .split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
            photo.appendChild(initials);

            const number = document.createElement("div");
            number.className = "player-number";

            const info = document.createElement("div");
            info.className = "player-info";
            const name = document.createElement("b");
            const position = document.createElement("small");
            info.append(name, position);
            card.append(photo, number, info);
          }

          card.dataset.playerId = String(player.player_id || "");
          card.dataset.appearances = String(player.appearances ?? 0);
          card.querySelector(".player-number").textContent = jersey;
          card.querySelector(".player-info b").textContent = player.name || "Jogador";
          card.querySelector(".player-info small").textContent = group.singular;

          const image = card.querySelector(".player-photo img");
          if (image) image.alt = player.name || "Jogador do Sporting";

          section.querySelector(".squad-grid").appendChild(card);
          existingCards.delete(jersey);
        });
    });

    const summary = panel.querySelector(":scope > .small-muted");
    if (summary) {
      const updated = result.data.updated_at
        ? new Date(result.data.updated_at).toLocaleDateString("pt-PT")
        : "";
      summary.textContent = `${players.length} jogadores no plantel principal${updated ? ` · Dados atualizados em ${updated}` : ""}.`;
    }
  } catch (error) {
    console.error("Erro ao carregar plantel:", error);
    // Mantém a lista e as fotografias já existentes se a fonte estiver indisponível.
  }
}

loadSquad();

// ==========================================
// DIA DE JOGO — STRIKERAPI
// ==========================================


function dayGameEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function dayGameMinutes(player) {
  if (player.minute_on === null || player.minute_on === undefined) {
    return 0;
  }

  return Math.max(0, (player.minute_off ?? 90) - player.minute_on);
}

// Pontuação própria da aplicação, de 0 a 10.
function dayGameRating(player) {
  const minutes = dayGameMinutes(player);

  if (minutes <= 0) return null;

  let score = 6;

  score += (Number(player.goals) || 0) * 1.2;
  score += (Number(player.assists) || 0) * 0.7;
  score += (Number(player.shots_on_target) || 0) * 0.15;
  score += Math.max(0, (Number(player.shots) || 0) -
    (Number(player.shots_on_target) || 0)) * 0.04;

  score -= (Number(player.yellow_cards) || 0) * 0.35;
  score -= (Number(player.red_cards) || 0) * 1.5;
  score -= (Number(player.own_goals) || 0) * 1.5;
  score -= (Number(player.offsides) || 0) * 0.08;

  score += (Number(player.saves) || 0) * 0.15;
  score -= (Number(player.goals_conceded) || 0) * 0.25;

  if (minutes < 30) score -= 0.3;
  else if (minutes < 60) score -= 0.1;

  return Math.max(0, Math.min(10, Math.round(score * 10) / 10));
}

function dayGameRatingCard(player) {
  const rating = dayGameRating(player);

  if (rating === null) return "";

  const number = player.jersey || "—";
  const name = player.name || "Jogador";

  return `
    <article class="day-game-rating-card">
      <div class="day-game-rating-number">${dayGameEscape(number)}</div>
      <div class="day-game-rating-name">
        <b>${dayGameEscape(name)}</b>
        <small>${dayGameEscape(player.position || "Jogador")}</small>
      </div>
      <div class="day-game-rating-value">
        <strong>${rating.toFixed(1)}</strong>
        <small>/ 10</small>
      </div>
    </article>
  `;
}

async function loadDayGame() {
  const status = document.getElementById("dayGameStatus");
  const content = document.getElementById("dayGameContent");

  if (!status || !content) return;

  try {
    // A ficha usa a API-Football para não consumir créditos da StrikerAPI.
    const response = await fetch("/api/lineup");
    const result = await response.json();

    if (!response.ok || !result.available || !result.fixture) {
      const reason = result.details
        ? `${result.error || result.message || "Erro ao consultar a ficha"} · ${result.details}`
        : (result.error || result.message || "Ficha do jogo indisponível.");
      throw new Error(reason);
    }

    const fixture = result.fixture;
    const teams = [result.home, result.away].filter(Boolean);
    const sporting = teams.find(team =>
      Number(team.id) === 228 ||
      /sporting clube de portugal|sporting cp/i.test(team.name || "")
    );

    const date = fixture.date ? new Date(fixture.date) : null;
    const dateText = date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString("pt-PT", {
          day: "numeric",
          month: "long",
          year: "numeric"
        })
      : "Data indisponível";

    status.hidden = true;
    content.hidden = false;

    // Resultado e identificação do encontro.
    document.getElementById("dayGameMatch").innerHTML = `
      <div class="day-game-result">
        <span>${dayGameEscape(fixture.home?.name || "Casa")}</span>
        <strong>${fixture.goals?.home ?? "—"} - ${fixture.goals?.away ?? "—"}</strong>
        <span>${dayGameEscape(fixture.away?.name || "Visitante")}</span>
      </div>
      <p class="day-game-match-info">
        ${dayGameEscape(dateText)} · ${dayGameEscape(fixture.competition || "Competição")}
      </p>
    `;

    const coachName = sporting?.coach?.name || sporting?.coach || "";
    document.getElementById("dayGameCoach").innerHTML = coachName
      ? `<p class="small-muted">Treinador · ${dayGameEscape(coachName)}</p>`
      : "";

    const startingXI = sporting?.startingXI || [];
    const substitutes = sporting?.substitutes || [];
    const changes = (result.substitutions || []).filter(change =>
      Number(change.teamId) === 228 ||
      /sporting clube de portugal|sporting cp/i.test(change.team || "")
    );

    const formationLabel = sporting?.formation
      ? `ONZE INICIAL · ${sporting.formation}`
      : "ONZE INICIAL";

    document.getElementById("dayGameFormationLabel").textContent = formationLabel;

    // Organiza os jogadores pelas coordenadas da formação; usa posições como alternativa.
    let rows = [];
    const withGrid = startingXI.filter(player =>
      /^\d+:\d+$/.test(String(player.grid || ""))
    );

    if (withGrid.length) {
      const grouped = new Map();
      withGrid.forEach(player => {
        const [row, column] = player.grid.split(":").map(Number);
        if (!grouped.has(row)) grouped.set(row, []);
        grouped.get(row).push({ player, column });
      });
      rows = [...grouped.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([, players]) => players
          .sort((a, b) => a.column - b.column)
          .map(item => item.player));
    } else {
      const order = ["F", "M", "D", "G"];
      rows = order.map(position =>
        startingXI
          .filter(player => String(player.position || "").toUpperCase() === position)
          .sort((a, b) => Number(a.number || 99) - Number(b.number || 99))
      ).filter(row => row.length);
      if (!rows.length && startingXI.length) rows = [startingXI];
    }

    document.getElementById("dayGamePitchPlayers").innerHTML =
      rows.length
        ? rows.map(row => `
            <div class="player-row">
              ${row.map(player => `
                <div class="day-game-pitch-player">
                  <span class="day-game-pitch-number">${dayGameEscape(player.number ?? "—")}</span>
                  <b>${dayGameEscape(player.name || "Jogador")}</b>
                  <small>${player.rating !== null && player.rating !== undefined ? Number(player.rating).toFixed(1) : "—"}</small>
                </div>
              `).join("")}
            </div>
          `).join("")
        : "<p class='small-muted'>A formação táctica não está disponível para este encontro.</p>";

    // Lista todos os suplentes e identifica quem entrou em campo.
    const enteredNames = new Set(changes.map(change =>
      String(change.playerIn || "").trim().toLocaleLowerCase("pt-PT")
    ));

    document.getElementById("dayGameSubstitutes").innerHTML =
      substitutes.length
        ? substitutes.map(player => {
            const entered = enteredNames.has(
              String(player.name || "").trim().toLocaleLowerCase("pt-PT")
            );
            return `
              <article class="day-game-rating-card ${entered ? "" : "day-game-unused"}">
                <div class="day-game-rating-number">${dayGameEscape(player.number ?? "—")}</div>
                <div class="day-game-rating-name">
                  <b>${dayGameEscape(player.name || "Jogador")}</b>
                  <small>${entered ? "Entrou durante o jogo" : "Não utilizado"}</small>
                </div>
                <div class="day-game-rating-value">
                  <strong>${player.rating !== null && player.rating !== undefined ? Number(player.rating).toFixed(1) : "—"}</strong>
                  <small>/ 10</small>
                </div>
              </article>
            `;
          }).join("")
        : "<p class='small-muted'>Lista de suplentes não disponibilizada pela fonte.</p>";

    // Substituições do Sporting, com minuto e jogadores envolvidos.
    document.getElementById("dayGameChanges").innerHTML =
      changes.length
        ? changes.map(change => `
            <div class="day-game-change">
              <strong>${dayGameEscape(change.minute ?? "—")}${change.extra ? `+${dayGameEscape(change.extra)}` : ""}'</strong>
              <span>
                <b>↑ ${dayGameEscape(change.playerIn || "Entrada não identificada")}</b>
                <small>↓ ${dayGameEscape(change.playerOut || "Saída não identificada")}</small>
              </span>
            </div>
          `).join("")
        : "<p class='small-muted'>Sem substituições registadas para o Sporting.</p>";

    if (!sporting) {
      document.getElementById("dayGameFormationLabel").textContent =
        "FORMAÇÃO TÁCTICA";
      document.getElementById("dayGamePitchPlayers").innerHTML =
        "<p class='small-muted'>Não foi possível identificar a ficha do Sporting neste encontro.</p>";
    }

  } catch (error) {
    console.error("Erro Dia de Jogo:", error);
    status.hidden = false;
    content.hidden = true;
    status.innerHTML = `
      <div>👕</div>
      <h3>Ficha do jogo indisponível</h3>
      <p>${dayGameEscape(error.message)}</p>
    `;
  }
}
loadDayGame();

