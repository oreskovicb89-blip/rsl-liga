(() => {
  "use strict";

  const DATA = window.CLUB_DATA;
  let deferredInstallPrompt = null;
  const main = document.getElementById("app-main");
  const modalRoot = document.getElementById("modal-root");
  const routes = {
    pregled: { label: "Pregled", icon: "grid", eyebrow: "RIJEČKA STRELJAČKA LIGA", title: "RSL" },
    liga: { label: "Riječka liga", icon: "trophy", eyebrow: "SEZONA 2026./2027.", title: "Riječka streljačka liga" },
    lige: { label: "Lige i kupovi", icon: "medal", eyebrow: "UPRAVLJANJE NATJECANJIMA", title: "Lige i kupovi" },
    statistika: { label: "Statistika", icon: "chart", eyebrow: "ANALITIKA LIGE", title: "Statistika i analitika" },
    natjecanja: { label: "Natjecanja", icon: "calendar", eyebrow: "KALENDAR LIGE", title: "Natjecanja" },
    administracija: { label: "Administracija", icon: "settings", eyebrow: "LOKALNI MOTOR LIGE", title: "Administracija RSL-a" },
    vijesti: { label: "Vijesti i blog", icon: "news", eyebrow: "IZ ŽIVOTA LIGE", title: "Vijesti i blog" },
    chat: { label: "Chat", icon: "chat", eyebrow: "RAZGOVORI LIGE", title: "Chat", badge: 3 },
    dokumenti: { label: "Dokumenti", icon: "file", eyebrow: "DOKUMENTACIJA LIGE", title: "Dokumenti" },
    natjecatelji: { label: "Natjecatelji", icon: "users", eyebrow: "JAVNI PROFILI NATJECATELJA", title: "Natjecatelji" },
    lokacije: { label: "Klubovi i karta", icon: "map", eyebrow: "KLUBOVI OSNIVAČI", title: "Klubovi i lokacije" }
  };
  const routeOrder = Object.keys(routes);
  const mobileRoutes = ["pregled", "liga", "statistika", "natjecatelji", "chat"];
  const state = {
    route: getRoute(),
    discipline: "overall",
    round: "1",
    leagueMode: "pojedinačno",
    channel: "klub",
    location: DATA.locations[0]?.id,
    memberQuery: "",
    memberClub: "Svi klubovi",
    docQuery: "",
    newsFilter: "Sve",
    eventFilter: "Sva natjecanja",
    statsRound: "1",
    statsDiscipline: "overall",
    adminTab: "rezultati",
    adminRound: "1",
    adminDiscipline: "pistol",
    agentPreview: [],
    agentListening: null,
    printJob: null
  };

  const store = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(`rsl_${key}`);
        return value ? JSON.parse(value) : fallback;
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(`rsl_${key}`, JSON.stringify(value)); return true; } catch { return false; }
    }
  };

  const DEFAULT_LEAGUE = { id: "rsl", name: "RSL", fullName: "Riječka streljačka liga", type: "Liga", season: "2026./2027.", rounds: 6, bestOf: 3, status: "Aktivna", format: "rsl" };
  const WAGNER_LEAGUES = [
    { id: "wagner-2026", name: "Wagner 2026", fullName: "2. Wagner kup", type: "Kup", season: "2026.", rounds: 1, bestOf: 1, status: "Završena", format: "wagner300" },
    { id: "wagner-2027", name: "Wagner 2027", fullName: "3. Wagner kup", type: "Kup", season: "2027.", rounds: 1, bestOf: 1, status: "Najava", format: "wagner300" }
  ];
  const WAGNER_DOCUMENT = { id: "wagner-stari-xlsm", title: "2. Wagner kup — izvorni rezultati", category: "Službeni rezultati", path: "docs/2. Wagner kup stari.xlsm", filename: "2. Wagner kup stari.xlsm", type: "XLSM", size: "96 KB", date: "2026-07-12", leagueId: "wagner-2026" };
  const WAGNER_EVENTS = [
    { id: "wagner-2026-event", title: "2. Wagner kup", subtitle: "ARHIVSKI REZULTATI", date: "2026-07-11", time: "", location: "Sopač", discipline: "Precizno + brzo · do 300 krugova", description: "Službeni pojedinačni i ekipni rezultati drugog Wagner kupa održanog 11. i 12. srpnja 2026.", status: "Završeno", leagueId: "wagner-2026" },
    { id: "wagner-2027-event", title: "3. Wagner kup", subtitle: "NAJAVA NATJECANJA", date: "", time: "", location: "Sopač", discipline: "Precizno + brzo · do 300 krugova", description: "Novo izdanje Wagner kupa s istim formatom i popisom sudionika. Termin i detalji bit će dopunjeni.", status: "Najava", leagueId: "wagner-2027" }
  ];
  const getLeagues = () => {
    const leagues = new Map([["rsl", { ...DEFAULT_LEAGUE, ...store.get("league_overrides", {}).rsl }]]);
    WAGNER_LEAGUES.forEach(league => leagues.set(league.id, league));
    store.get("leagues", []).forEach(league => leagues.set(league.id, league));
    (onlineCache().leagues || []).forEach(league => leagues.set(league.id, { ...leagues.get(league.id), ...league }));
    return [...leagues.values()];
  };
  const activeLeagueId = () => store.get("active_league", "rsl");
  const activeLeague = () => getLeagues().find(league => league.id === activeLeagueId()) || DEFAULT_LEAGUE;
  const leagueTitle = () => activeLeague().fullName;
  const isWagnerLeague = () => activeLeague().format === "wagner300";
  const scoreLimit = () => isWagnerLeague() ? 150 : 100;
  const getActiveClubs = () => {
    const founderOrder = DATA.clubs.map(club => club.name);
    return [...new Set(getShooters().map(shooter => shooter.club))].sort((a, b) => {
      const founderA = founderOrder.indexOf(a);
      const founderB = founderOrder.indexOf(b);
      if (founderA >= 0 || founderB >= 0) return (founderA < 0 ? 100 : founderA) - (founderB < 0 ? 100 : founderB);
      return a.localeCompare(b, "hr");
    }).map(name => ({ name }));
  };

  const icon = (name, cls = "") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const esc = (value = "") => String(value).replace(/[&<>'"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[c]);
  const slug = value => String(value).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const initials = name => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  const avatarColors = ["avatar-green", "avatar-gold", "avatar-blue", "avatar-rose"];
  const avatar = (name, size = "") => `<span class="avatar ${size} ${avatarColors[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % avatarColors.length]}">${esc(initials(name))}</span>`;
  const clubMeta = name => DATA.clubs.find(club => club.name === name) || window.WAGNER_DATA?.clubs.find(club => club.name === name);
  const clubLogo = (name, cls = "") => { const club = clubMeta(name); return club ? `<img class="club-logo ${cls}" src="${club.logo}" alt="${esc(club.name)}" title="${esc(club.name)}">` : ""; };
  const shooterImage = (shooter, cls = "") => { const photo = store.get(`photo_${shooter.id}`, null) || shooter.photoUrl; return photo ? `<img class="competitor-image ${cls}" src="${photo}" alt="${esc(shooter.name)}">` : `<span class="competitor-placeholder ${cls}" aria-label="Fotografija za dopunu">${esc(initials(shooter.name))}</span>`; };
  const formatDate = (date, options = { day: "numeric", month: "long", year: "numeric" }) => date ? new Intl.DateTimeFormat("hr-HR", options).format(new Date(`${date}T12:00:00`)) : "Termin će biti objavljen";
  const formatScore = value => Number(value).toLocaleString("hr-HR");
  const onlineCache = () => window.RSL_ONLINE?.enabled() ? window.RSL_ONLINE.getCache() : { shooters: [], results: {}, posts: [], events: [], messages: {}, documents: [] };
  const getPosts = () => [...store.get("posts", []), ...onlineCache().posts, ...DATA.posts].filter(post => (post.leagueId || "rsl") === activeLeagueId()).sort((a, b) => b.date.localeCompare(a.date));
  const getEvents = () => [...store.get("events", []), ...onlineCache().events, ...DATA.events, ...WAGNER_EVENTS].filter(event => (event.leagueId || "rsl") === activeLeagueId()).sort((a, b) => b.date.localeCompare(a.date));
  const getUploadedDocs = () => [WAGNER_DOCUMENT, ...store.get("documents", []), ...onlineCache().documents].filter(doc => (doc.leagueId || "rsl") === activeLeagueId());
  const getMessages = channel => {
    const onlineChannel = channel === "liga" ? `league_${activeLeagueId()}` : channel;
    const fallback = channel === "liga" && activeLeagueId() === "rsl" ? DATA.messages.liga : channel === "klub" ? (DATA.messages.klub || []) : [];
    return [...(onlineCache().messages[onlineChannel] || []), ...store.get(`chat_${onlineChannel}`, fallback)];
  };

  function getRoute() {
    const route = location.hash.replace(/^#\/?/, "").split("/")[0];
    return routes[route] ? route : "pregled";
  }

  function closeSearch() {
    document.getElementById("search-results").hidden = true;
    document.querySelector(".global-search-wrap").classList.remove("mobile-open");
    document.getElementById("global-search").value = "";
  }

  function navigate(route) {
    if (!routes[route]) return;
    closeSearch();
    if (location.hash === `#${route}`) {
      state.route = route;
      render();
    } else location.hash = route;
    closeSidebar();
  }

  function renderNav() {
    document.querySelector(".season-label").textContent = `SEZONA ${activeLeague().season}`;
    document.querySelector(".season-mini strong").textContent = activeLeague().fullName;
    document.querySelector(".season-mini span").textContent = `${activeLeague().rounds} kola · ${activeLeague().bestOf} najbolja se boduju`;
    document.getElementById("desktop-nav").innerHTML = routeOrder.map(route => `
      <button class="nav-link ${state.route === route ? "active" : ""}" data-route="${route}" ${state.route === route ? 'aria-current="page"' : ""}>
        ${icon(routes[route].icon)}<span>${routes[route].label}</span>${routes[route].badge ? `<span class="nav-badge">${routes[route].badge}</span>` : ""}
      </button>`).join("");
    document.getElementById("mobile-nav").innerHTML = mobileRoutes.map(route => `
      <button class="mobile-nav-link ${state.route === route ? "active" : ""}" data-route="${route}" ${state.route === route ? 'aria-current="page"' : ""}>
        ${icon(routes[route].icon)}<span>${route === "natjecanja" ? "Kalendar" : routes[route].label.replace(" i blog", "")}</span>
      </button>`).join("");
  }

  function render() {
    state.route = getRoute();
    if (isWagnerLeague()) {
      state.discipline = "overall";
      state.statsDiscipline = "overall";
      state.adminDiscipline = "pistol";
    }
    const route = routes[state.route];
    document.getElementById("page-eyebrow").textContent = route.eyebrow;
    document.getElementById("page-title").textContent = ["liga", "statistika", "administracija"].includes(state.route) ? leagueTitle() : route.title;
    document.title = `${route.label} · ${activeLeague().name}`;
    renderNav();
    const pages = { pregled: renderDashboard, liga: renderLeague, lige: renderLeagues, statistika: renderStatistics, natjecanja: renderEvents, administracija: renderAdmin, vijesti: renderNews, chat: renderChat, dokumenti: renderDocuments, natjecatelji: renderMembers, lokacije: renderLocations };
    main.innerHTML = `<div class="page-enter">${pages[state.route]()}</div>`;
    main.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (state.route === "chat") scrollChat();
  }

  const getShooters = (includeDeleted = false) => {
    const shooters = new Map();
    const overrides = store.get("shooter_overrides", {});
    const deleted = store.get("deleted_shooters", []);
    const wagner = isWagnerLeague();
    const wagnerIds = new Set((window.WAGNER_DATA?.shooters || []).map(shooter => shooter.id));
    DATA.shooters.forEach(shooter => { if (!wagner || wagnerIds.has(shooter.id)) shooters.set(shooter.id, shooter); });
    if (wagner) window.WAGNER_DATA.shooters.forEach(shooter => shooters.set(shooter.id, { ...shooters.get(shooter.id), ...shooter, disciplines: { pistol: null, revolver: null } }));
    onlineCache().shooters.forEach(shooter => {
      const participates = wagner ? wagnerIds.has(shooter.id) || shooter.id.startsWith("wagner-") : !shooter.id.startsWith("wagner-");
      if (participates) shooters.set(shooter.id, { ...shooters.get(shooter.id), ...shooter });
    });
    store.get("shooters", []).forEach(shooter => {
      const participates = wagner ? wagnerIds.has(shooter.id) || shooter.id.startsWith("wagner-") : !shooter.id.startsWith("wagner-");
      if (participates) shooters.set(shooter.id, shooter);
    });
    return [...shooters.values()]
      .map(shooter => ({ ...shooter, ...overrides[shooter.id], deleted: deleted.includes(shooter.id) }))
      .filter(shooter => includeDeleted || !shooter.deleted);
  };
  const getResults = () => {
    const remote = activeLeagueId() === "rsl" ? (onlineCache().results || {}) : (onlineCache().leagueResults?.[activeLeagueId()] || {});
    const base = activeLeagueId() === "wagner-2026" ? window.WAGNER_DATA.results : remote;
    const merged = JSON.parse(JSON.stringify(base || {}));
    if (activeLeagueId() === "wagner-2026") Object.entries(remote).forEach(([round, shooters]) => {
      merged[round] ||= {};
      Object.entries(shooters).forEach(([shooterId, disciplines]) => { merged[round][shooterId] = { ...merged[round][shooterId], ...disciplines }; });
    });
    const local = activeLeagueId() === "rsl" ? store.get("results", store.get("results_rsl", {})) : store.get(`results_${activeLeagueId()}`, {});
    Object.entries(local).forEach(([round, shooters]) => {
      merged[round] ||= {};
      Object.entries(shooters).forEach(([shooterId, disciplines]) => { merged[round][shooterId] = { ...merged[round][shooterId], ...disciplines }; });
    });
    return merged;
  };
  const setLeagueResults = results => store.set(activeLeagueId() === "rsl" ? "results" : `results_${activeLeagueId()}`, results);
  const getTeams = () => {
    const key = activeLeagueId() === "rsl" ? "teams" : `teams_${activeLeagueId()}`;
    const local = store.get(key, []);
    if (activeLeagueId() === "wagner-2026" && !local.length) return window.WAGNER_DATA.teams;
    return local;
  };
  const setTeams = teams => store.set(activeLeagueId() === "rsl" ? "teams" : `teams_${activeLeagueId()}`, teams);

  async function switchLeague(leagueId) {
    if (!getLeagues().some(league => league.id === leagueId)) return;
    store.set("active_league", leagueId);
    state.round = "1";
    state.adminRound = "1";
    state.statsRound = "1";
    state.channel = "liga";
    state.agentPreview = [];
    closeModal();
    render();
    if (window.RSL_ONLINE.enabled()) {
      try { await window.RSL_ONLINE.pull(leagueId); render(); }
      catch (error) { toast(`Online podaci nisu dohvaćeni: ${error.message}`); }
    }
  }

  function playedRounds() {
    const hasInitialRslResults = activeLeagueId() === "rsl" && getShooters().some(shooter => shooter.disciplines?.pistol || shooter.disciplines?.revolver);
    const rounds = new Set(hasInitialRslResults ? ["1"] : []);
    Object.entries(getResults()).forEach(([round, shooters]) => {
      if (Object.values(shooters).some(entry => Object.values(entry).some(result => result && Number.isFinite(result.total)))) rounds.add(round);
    });
    return [...rounds].sort((a, b) => Number(a) - Number(b));
  }

  function resultFor(shooter, discipline, round = "1") {
    const saved = getResults()[String(round)]?.[shooter.id] || {};
    const disciplines = activeLeagueId() === "rsl" && String(round) === "1" ? { ...shooter.disciplines, ...saved } : saved;
    if (discipline === "overall") {
      const pistol = disciplines.pistol;
      const revolver = disciplines.revolver;
      if (isWagnerLeague()) return pistol || revolver || null;
      if (!pistol || !revolver) return null;
      return { precision: pistol.precision + revolver.precision, rapid: pistol.rapid + revolver.rapid, total: pistol.total + revolver.total };
    }
    return disciplines[discipline] || null;
  }

  function seasonResult(shooter, discipline) {
    const results = playedRounds().map(round => ({ round, result: resultFor(shooter, discipline, round) })).filter(item => item.result);
    if (!results.length) return null;
    const best = results.sort((a, b) => b.result.total - a.result.total || b.result.rapid - a.result.rapid).slice(0, activeLeague().bestOf);
    return {
      precision: best.reduce((sum, item) => sum + item.result.precision, 0),
      rapid: best.reduce((sum, item) => sum + item.result.rapid, 0),
      total: best.reduce((sum, item) => sum + item.result.total, 0),
      rounds: best.map(item => item.round)
    };
  }

  function resultForMode(shooter, discipline, round = "1") {
    return round === "season" ? seasonResult(shooter, discipline) : resultFor(shooter, discipline, round);
  }

  function standings(discipline = state.discipline, round = "1") {
    return getShooters().map(shooter => ({
      ...shooter,
      result: resultForMode(shooter, discipline, round),
      officialTie: discipline === "overall" ? (resultForMode(shooter, "pistol", round)?.total || 0) : 0
    }))
      .filter(shooter => shooter.result)
      .sort((a, b) => b.result.total - a.result.total || (discipline === "overall" ? (b.officialTie - a.officialTie || b.result.rapid - a.result.rapid) : b.result.rapid - a.result.rapid) || a.name.localeCompare(b.name, "hr"));
  }

  function standingRows(discipline, limit, round = "1") {
    const rows = standings(discipline, round);
    return (limit ? rows.slice(0, limit) : rows).map((shooter, index) => `
      <tr data-shooter="${esc(shooter.id)}" data-discipline="${discipline}" tabindex="0" aria-label="Otvori rezultat: ${esc(shooter.name)}">
        <td><span class="rank rank-${index + 1}">${index + 1}</span></td>
        <td><div class="shooter-cell">${shooterImage(shooter, "avatar-sm")}<div><strong>${esc(shooter.name)}</strong><small>${esc(shooter.club)}</small></div></div></td>
        <td class="hide-mobile">${shooter.result.precision}</td>
        <td class="hide-mobile">${shooter.result.rapid}</td>
        <td><strong class="score score-best">${formatScore(shooter.result.total)}</strong></td>
        <td class="hide-mobile"><span class="status ${index < 3 ? "status-gold" : "status-gray"}">${index < 3 ? "Postolje" : round === "season" ? "Sezona" : `${round}. kolo`}</span></td>
      </tr>`).join("");
  }

  function standingsTable(discipline = state.discipline, limit, round = "1") {
    const hasRows = standings(discipline, round).length > 0;
    if (!hasRows) return `<div class="empty-state">${icon("trophy")}<h3>Rezultati još nisu uneseni</h3><p>Za odabranu disciplinu trenutno nema rezultata.</p></div>`;
    return `<div class="table-scroll"><table>
      <thead><tr><th>#</th><th>Strijelac</th><th class="hide-mobile">Precizna</th><th class="hide-mobile">Brza</th><th>Ukupno</th><th class="hide-mobile">Status</th></tr></thead>
      <tbody>${standingRows(discipline, limit, round)}</tbody>
    </table></div>`;
  }

  function renderDashboard() {
    const completed = playedRounds();
    const progressPercent = Math.round(completed.length / activeLeague().rounds * 1000) / 10;
    const nextEvent = getEvents().filter(e => e.status !== "Završeno").sort((a, b) => a.date.localeCompare(b.date))[0];
    const posts = getPosts();
    return `
      <div class="dashboard-grid">
        <div class="dashboard-main">
          <section class="league-hero">
            <div class="hero-content">
              <div class="hero-kicker">${activeLeague().fullName.toUpperCase()}</div>
              <h2>Sezona je otvorena.<br><em>${completed.length ? `${completed.length}. kolo je iza nas.` : "Prvi rezultati su pred nama."}</em></h2>
              <p>Svi rezultati, događaji i razgovori lige — od sada na jednom mjestu.</p>
              <div class="hero-actions">
                <button class="button button-gold" data-route="liga">Pogledaj rezultate ${icon("arrow")}</button>
                <button class="text-link" data-action="open-document" data-id="pravila">Pravila lige ${icon("chevron")}</button>
              </div>
            </div>
            <img class="hero-logo" src="assets/liga-logo.jpeg" alt="Riječka streljačka liga">
          </section>
          <div class="stats-strip">
            <div class="stat-item"><span class="stat-icon">${icon("users")}</span><div class="stat-copy"><strong>${getShooters().length}</strong><span>prijavljenih strijelaca</span></div></div>
            <div class="stat-item"><span class="stat-icon gold-bg">${icon("target")}</span><div class="stat-copy"><strong>2</strong><span>discipline + zbroj</span></div></div>
            <div class="stat-item"><span class="stat-icon">${icon("calendar")}</span><div class="stat-copy"><strong>${completed.length} / ${activeLeague().rounds}</strong><span>odigranih kola</span></div></div>
          </div>
          <section class="card founders-card">
            <div class="section-heading"><div><h3>Osnivači</h3><p>Klubovi koji čine RSL.</p></div><button class="text-link" data-route="lokacije">Klubovi i karta ${icon("arrow")}</button></div>
            <div class="founders-list">${DATA.clubs.map(club => `<button class="founder-item" data-action="filter-club" data-value="${esc(club.name)}">${clubLogo(club.name)}<span><strong>${esc(club.name)}</strong><small>Klub osnivač</small></span>${icon("chevron")}</button>`).join("")}</div>
          </section>
          <section class="card table-card">
            <div class="section-heading"><div><h3>Najbolji strijelci lige</h3><p>Sveukupno · ${activeLeague().bestOf} najbolja kola · trenutni poredak</p></div><button class="text-link" data-route="liga">Cijela ljestvica ${icon("arrow")}</button></div>
            ${standingsTable("overall", 5, "season")}
            <div class="table-footer"><span>Poredak prema dostupnim službenim rezultatima.</span><span>Sezona ${esc(activeLeague().season)}</span></div>
          </section>
          <section class="card card-padded">
            <div class="section-heading"><h3>Najnovije iz lige</h3><button class="text-link" data-route="vijesti">Sve vijesti ${icon("arrow")}</button></div>
            <div class="mini-news-list">${posts.slice(0, 3).map(post => `
              <button class="mini-news" data-action="open-post" data-id="${post.id}">
                <span class="mini-news-date"><strong>${new Date(`${post.date}T12:00:00`).getDate()}</strong>${new Intl.DateTimeFormat("hr-HR", { month: "short" }).format(new Date(`${post.date}T12:00:00`))}</span>
                <span><h4>${esc(post.title)}</h4><p>${esc(post.category)} · ${post.readTime || 3} min čitanja</p></span>
              </button>`).join("")}</div>
          </section>
        </div>
        <aside class="dashboard-aside">
          <section class="card card-padded season-progress-card">
            <div class="section-heading"><div><h3>Napredak sezone</h3><p>Odigrano ${completed.length} od ${activeLeague().rounds} kola</p></div><strong class="progress-value">${String(progressPercent).replace(".", ",")}%</strong></div>
            <div class="progress-track" role="progressbar" aria-label="Napredak sezone" aria-valuenow="${progressPercent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${progressPercent}%"></span></div>
            <div class="progress-labels"><span>${completed.length}. kolo završeno</span><span>${activeLeague().rounds - completed.length} kola preostalo</span></div>
            <button class="text-link" data-route="statistika">Otvori statistiku i analitiku ${icon("arrow")}</button>
          </section>
          ${nextEvent ? renderNextEvent(nextEvent) : ""}
          <section class="card card-padded">
            <div class="section-heading"><h3>Brzi pristup</h3></div>
            <div class="quick-grid">
              <button class="quick-link" data-route="natjecanja">${icon("calendar")}<span>Kalendar</span></button>
              <button class="quick-link" data-route="chat">${icon("chat")}<span>Chat</span></button>
              <button class="quick-link" data-route="dokumenti">${icon("file")}<span>Dokumenti</span></button>
              <button class="quick-link" data-route="lokacije">${icon("pin")}<span>Lokacije</span></button>
              <button class="quick-link" data-route="statistika">${icon("chart")}<span>Statistika</span></button>
              <button class="quick-link" data-action="share-rsl">${icon("qr")}<span>QR za mobitel</span></button>
              <button class="quick-link" data-route="administracija">${icon("settings")}<span>Administracija</span></button>
              <button class="quick-link" data-action="install-rsl">${icon("install")}<span>Instaliraj RSL</span></button>
            </div>
          </section>
          <div class="info-note">${icon("info")}<span><strong>Važno za sezonu:</strong> u konačni poredak ulazi ${activeLeague().bestOf} najboljih rezultata od ${activeLeague().rounds} odigranih kola.</span></div>
        </aside>
      </div>`;
  }

  function renderNextEvent(event) {
    const date = new Date(`${event.date}T12:00:00`);
    const validDate = !Number.isNaN(date.getTime());
    return `<section class="card next-event">
      <div class="next-event-top">
        <div class="date-tile"><strong>${validDate ? date.getDate() : "—"}</strong><span>${validDate ? new Intl.DateTimeFormat("hr-HR", { month: "short" }).format(date).replace(".", "").toUpperCase() : "USKORO"}</span></div>
        <div class="next-event-title"><small>SLJEDEĆE NATJECANJE</small><h3>${esc(event.title)}</h3><p>${esc(event.subtitle || "Riječka streljačka liga")}</p></div>
      </div>
      <div class="event-meta"><span>${icon("clock")}${event.time ? esc(event.time) : "Termin će biti objavljen"}</span><span>${icon("pin")}${esc(event.location || "Lokacija će biti objavljena")}</span><span>${icon("target")}${esc(event.discipline || "Pištolj i revolver")}</span></div>
      <button class="button button-secondary" data-action="event-details" data-id="${event.id}">Detalji natjecanja ${icon("arrow")}</button>
    </section>`;
  }

  function saveLeagueMetadata(league) {
    if (league.id === "rsl") {
      const overrides = store.get("league_overrides", {});
      overrides.rsl = { ...DEFAULT_LEAGUE, ...league };
      store.set("league_overrides", overrides);
    } else {
      const leagues = store.get("leagues", []);
      const index = leagues.findIndex(item => item.id === league.id);
      if (index >= 0) leagues[index] = league;
      else leagues.push(league);
      store.set("leagues", leagues);
    }
  }

  function leagueResultCount(leagueId) {
    const local = leagueId === "rsl" ? store.get("results", {}) : store.get(`results_${leagueId}`, {});
    const remote = onlineCache().leagueResults?.[leagueId] || (leagueId === activeLeagueId() ? onlineCache().results : undefined);
    const historical = leagueId === "wagner-2026" ? window.WAGNER_DATA.results : undefined;
    if (!remote && !historical && !Object.keys(local).length) return leagueId === "rsl" ? 47 : "—";
    const results = leagueId === activeLeagueId() ? getResults() : (historical || remote || local);
    return Object.values(results).reduce((sum, round) => sum + Object.values(round).reduce((roundSum, entry) => roundSum + Object.values(entry).filter(result => result && Number.isFinite(result.total)).length, 0), 0);
  }

  function renderLeagues() {
    const leagues = getLeagues();
    return `
      <div class="page-intro"><div><h2>Lige i kupovi</h2><p>Svako natjecanje ima vlastite rezultate, analitiku, objave i ispise.</p></div><div class="page-intro-actions"><button class="button button-primary" data-action="new-league">${icon("plus")} Nova liga ili kup</button></div></div>
      <div class="league-admin-grid">${leagues.map(league => {
        const active = league.id === activeLeagueId();
        const completed = active ? playedRounds().length : null;
        return `<article class="card league-admin-card ${active ? "active" : ""}"><div class="league-admin-top"><div><span class="status ${active ? "status-gold" : "status-gray"}">${active ? "Aktivna" : league.status}</span><span class="league-type">${esc(league.type)}</span></div><h3>${esc(league.fullName)}</h3><p>${esc(league.season)}</p></div><div class="league-admin-stats"><div><strong>${league.rounds}</strong><span>kola</span></div><div><strong>${league.bestOf}</strong><span>najbolja</span></div><div><strong>${leagueResultCount(league.id)}</strong><span>rezultata</span></div></div><div class="league-admin-footer"><div class="league-admin-actions"><button class="button ${active ? "button-secondary" : "button-primary"}" data-action="switch-league" data-value="${league.id}">${active ? "Otvorena" : "Otvori"}</button><button class="button button-secondary" data-action="edit-league" data-id="${league.id}">${icon("edit")} Uredi</button>${league.id !== "rsl" ? `<button class="button button-danger" data-action="archive-league" data-id="${league.id}">Arhiviraj</button>` : ""}</div></div></article>`;
      }).join("")}</div>
      <div class="info-note" style="margin-top:20px">${icon("info")}<span>Profili natjecatelja su zajednički. Rezultati, kola, objave, chat i statistika odvojeni su po ligi ili kupu.</span></div>`;
  }

  function openLeagueForm(leagueId) {
    const existing = getLeagues().find(league => league.id === leagueId);
    openModal({
      title: existing ? "Uredi ligu ili kup" : "Nova liga ili kup",
      subtitle: "Motor koristi iste izračune i administraciju za sva natjecanja.",
      body: `<form id="league-form" class="form-grid" data-id="${existing?.id || ""}"><div class="form-field full"><label for="league-name">Naziv natjecanja</label><input id="league-name" name="fullName" required maxlength="100" value="${esc(existing?.fullName || "")}" placeholder="npr. Kvarnerski kup"></div><div class="form-field"><label for="league-short">Kratak naziv</label><input id="league-short" name="name" required maxlength="20" value="${esc(existing?.name || "")}" placeholder="npr. Kvarner"></div><div class="form-field"><label for="league-type">Vrsta</label><select id="league-type" name="type"><option ${existing?.type === "Liga" ? "selected" : ""}>Liga</option><option ${existing?.type === "Kup" ? "selected" : ""}>Kup</option><option ${existing?.type === "Turnir" ? "selected" : ""}>Turnir</option></select></div><div class="form-field"><label for="league-season">Sezona</label><input id="league-season" name="season" required value="${esc(existing?.season || "2026./2027.")}"></div><div class="form-field"><label for="league-rounds">Broj kola</label><input id="league-rounds" name="rounds" type="number" min="1" max="12" required value="${existing?.rounds || 6}"></div><div class="form-field"><label for="league-best">Najbolja kola za zbroj</label><input id="league-best" name="bestOf" type="number" min="1" max="6" required value="${existing?.bestOf || 3}"></div><div class="form-field full"><label for="league-format">Sustav bodovanja</label><select id="league-format" name="format"><option value="rsl" ${existing?.format !== "wagner300" ? "selected" : ""}>RSL · pištolj i revolver do 200 po disciplini</option><option value="wagner300" ${existing?.format === "wagner300" ? "selected" : ""}>Wagner · precizno + brzo do 300</option></select></div><div class="form-field full"><label for="league-status">Status</label><select id="league-status" name="status"><option ${existing?.status === "Aktivna" ? "selected" : ""}>Aktivna</option><option ${existing?.status === "Najava" ? "selected" : ""}>Najava</option><option ${existing?.status === "Završena" ? "selected" : ""}>Završena</option><option ${existing?.status === "Arhivirano" ? "selected" : ""}>Arhivirano</option></select></div></form>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="league-form">${icon("check")} Spremi natjecanje</button>`
    });
  }

  function renderLeague() {
    const labels = isWagnerLeague() ? { overall: "Sveukupno" } : { pistol: "Pištolj", revolver: "Revolver", overall: "Sveukupno" };
    const teams = getTeams();
    const completed = playedRounds();
    const hasRound = state.round === "season" || completed.includes(state.round);
    return `
      <div class="page-intro"><div><h2>Rezultati i ljestvice</h2><p>Službeni rezultati svih kola i trenutni poredak sezone ${esc(activeLeague().season)}</p></div><div class="page-intro-actions"><button class="button button-secondary" data-action="print-standings">${icon("file")} Ispis / PDF</button>${activeLeagueId() === "rsl" ? `<button class="button button-secondary" data-action="open-document" data-id="rezultati">${icon("download")} Izvorni rezultati</button>` : ""}</div></div>
      <div class="league-summary">
        <div class="card summary-card"><div><span>Odigrana kola</span><strong>${completed.length} / ${activeLeague().rounds}</strong></div>${icon("calendar")}</div>
        <div class="card summary-card"><div><span>Klubova u ligi</span><strong>${getActiveClubs().length}</strong></div>${icon("trophy")}</div>
        <div class="card summary-card"><div><span>Strijelaca</span><strong>${getShooters().length}</strong></div>${icon("users")}</div>
        <div class="card summary-card"><div><span>Boduju se</span><strong>${activeLeague().bestOf} najbolja</strong></div>${icon("medal")}</div>
      </div>
      <div class="filter-bar">
        <div class="segmented" aria-label="Disciplina">${Object.entries(labels).map(([key, label]) => `<button class="${state.discipline === key ? "active" : ""}" data-action="discipline" data-value="${key}">${label}</button>`).join("")}</div>
        <div class="filter-group"><select class="select-control" id="round-select" aria-label="Odabir kola"><option value="season" ${state.round === "season" ? "selected" : ""}>Sezona · ${activeLeague().bestOf} najbolja</option>${Array.from({ length: activeLeague().rounds }, (_, index) => index + 1).map(round => `<option value="${round}" ${state.round === String(round) ? "selected" : ""}>${round}. kolo</option>`).join("")}</select><div class="segmented"><button class="${state.leagueMode === "pojedinačno" ? "active" : ""}" data-action="league-mode" data-value="pojedinačno">Pojedinačno</button><button class="${state.leagueMode === "ekipno" ? "active" : ""}" data-action="league-mode" data-value="ekipno">Ekipno</button></div></div>
      </div>
      ${!hasRound ? `<section class="card empty-state">${icon("trophy")}<h3>Još nema rezultata</h3><p>Rezultati će biti prikazani nakon unosa službenih rezultata kola.</p></section>` : `
      <div class="standings-layout">
        <section class="card table-card">
          <div class="section-heading"><div><h3>${state.leagueMode === "ekipno" ? "Ekipni poredak" : `${labels[state.discipline]} · pojedinačni poredak`}</h3><p>${state.round === "season" ? `Zbroj ${activeLeague().bestOf} najboljih kola · odigrano ${completed.length} od ${activeLeague().rounds}` : `Rezultati ${state.round}. kola`}</p></div><span class="status status-green">${state.round === "season" ? "Trenutni poredak" : "Službeno"}</span></div>
          ${state.leagueMode === "ekipno" ? renderTeams(teams) : standingsTable(state.discipline, undefined, state.round)}
          ${state.leagueMode === "pojedinačno" ? `<div class="table-footer"><span>Prikazano ${standings(state.discipline, state.round).length} strijelaca</span><span>Lokalni motor lige</span></div>` : ""}
        </section>
        <aside class="card rules-card">
          <h3>Kako se boduje?</h3>
          <div class="rule-item"><span class="rule-number">1</span><div><strong>${activeLeague().rounds} kola</strong><p>${isWagnerLeague() ? "Wagner koristi zbroj precizne i brze paljbe do 300 krugova." : `Natjecanje se sastoji od ${activeLeague().rounds} kola u obje discipline.`}</p></div></div>
          <div class="rule-item"><span class="rule-number">2</span><div><strong>${activeLeague().bestOf} najbolja</strong><p>Za konačni poredak zbraja se ${activeLeague().bestOf} najboljih pojedinačnih rezultata.</p></div></div>
          <div class="rule-item"><span class="rule-number">3</span><div><strong>Brza paljba odlučuje</strong><p>Kod jednakog ukupnog rezultata prednost ima strijelac s boljom brzom paljbom.</p></div></div>
          <div class="divider"></div>
          <div><strong class="small">Napredak sezone</strong><div class="round-progress">${Array.from({ length: activeLeague().rounds }, (_, index) => index + 1).map(n => `<span class="round-dot ${completed.includes(String(n)) ? "done" : ""}">${n}. kolo</span>`).join("")}</div></div>
        </aside>
      </div>`}`;
  }

  function renderTeams(teams) {
    if (!teams.length) return `<div class="empty-state">${icon("users")}<h3>Ekipe još nisu prijavljene</h3><p>Dodajte službeni sastav ekipe za pištolj, revolver ili sveukupni poredak. Rezultat se zbraja iz rezultata odabranih članova.</p><button class="button button-primary" data-action="new-team">${icon("plus")} Prijavi ekipu</button></div>`;
    const ranked = teams.filter(t => t.discipline === state.discipline).map(team => {
      const members = getShooters().filter(s => team.members.includes(s.id));
      const total = team.total ?? members.reduce((sum, s) => sum + (resultForMode(s, state.discipline, state.round)?.total || 0), 0);
      return { ...team, members, total };
    }).sort((a,b) => b.total - a.total);
    if (!ranked.length) return `<div class="empty-state">${icon("users")}<h3>Nema ekipa za ovu disciplinu</h3><p>Prijavite ekipu za ${state.discipline === "overall" ? "sveukupni poredak" : state.discipline === "pistol" ? "pištolj" : "revolver"}.</p><button class="button button-primary" data-action="new-team">${icon("plus")} Prijavi ekipu</button></div>`;
    return `<div class="table-scroll"><table><thead><tr><th>#</th><th>Ekipa</th><th>Klub</th><th>Članova</th><th>Ukupno</th></tr></thead><tbody>${ranked.map((team, i) => `<tr><td><span class="rank rank-${i+1}">${i+1}</span></td><td><strong>${esc(team.name)}</strong></td><td>${esc(team.club)}</td><td>${team.members.length}</td><td><strong class="score score-best">${formatScore(team.total)}</strong></td></tr>`).join("")}</tbody></table></div>`;
  }

  function averageResult(discipline, key = "total", round = state.statsRound) {
    const rows = standings(discipline, round);
    return rows.length ? rows.reduce((sum, shooter) => sum + shooter.result[key], 0) / rows.length : 0;
  }

  function renderStatistics() {
    const labels = isWagnerLeague() ? { overall: "Sveukupno" } : { pistol: "Pištolj", revolver: "Revolver", overall: "Sveukupno" };
    const completed = playedRounds();
    const hasRound = state.statsRound === "season" || completed.includes(state.statsRound);
    const seasonFactor = state.statsRound === "season" ? Math.min(completed.length, activeLeague().bestOf) : 1;
    const progressPercent = Math.round(completed.length / activeLeague().rounds * 1000) / 10;
    const rows = standings(state.statsDiscipline, state.statsRound);
    const hasResults = rows.length > 0;
    const roundLabel = state.statsRound === "season" ? "Sva dostupna kola" : `${state.statsRound}. kolo`;
    const filters = `<div class="filter-bar"><div class="segmented" aria-label="Disciplina za statistiku">${Object.entries(labels).map(([key, label]) => `<button class="${state.statsDiscipline === key ? "active" : ""}" data-action="stats-discipline" data-value="${key}">${label}</button>`).join("")}</div><select class="select-control" id="stats-round" aria-label="Kolo za statistiku"><option value="season" ${state.statsRound === "season" ? "selected" : ""}>Sva dostupna kola</option>${Array.from({ length: activeLeague().rounds }, (_, index) => index + 1).map(round => `<option value="${round}" ${state.statsRound === String(round) ? "selected" : ""}>${round}. kolo</option>`).join("")}</select></div>`;
    const progress = `<section class="card card-padded analytics-progress"><div class="section-heading"><div><h3>Napredak sezone ${activeLeague().season}</h3><p>Odigrano ${completed.length} od ${activeLeague().rounds} kola · preostalo ${activeLeague().rounds - completed.length}</p></div><strong class="progress-value">${String(progressPercent).replace(".", ",")}%</strong></div><div class="progress-track" role="progressbar" aria-label="Napredak sezone" aria-valuenow="${progressPercent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${progressPercent}%"></span></div><div class="analytics-rounds">${Array.from({ length: activeLeague().rounds }, (_, index) => index + 1).map(round => `<button class="analytics-round ${completed.includes(String(round)) ? "done" : ""} ${state.statsRound === String(round) ? "selected" : ""}" data-action="stats-round" data-value="${round}"><span>${round}. kolo</span><small>${completed.includes(String(round)) ? "Završeno" : "Nadolazi"}</small></button>`).join("")}</div></section>`;
    if (!hasRound || !hasResults) return `
      <div class="page-intro"><div><h2>Statistika po kolima</h2><p>Odaberite kolo i disciplinu za detaljnu analizu rezultata.</p></div></div>
      ${filters}${progress}<section class="card empty-state">${icon("chart")}<h3>Statistika još nije dostupna</h3><p>Grafikoni, prosjeci i usporedbe klubova pojavit će se nakon unosa službenih rezultata.</p>${completed.length ? `<button class="button button-primary" data-action="stats-round" data-value="${completed[completed.length - 1]}">Prikaži zadnje odigrano kolo</button>` : `<button class="button button-primary" data-route="administracija">Unesi prvi rezultat</button>`}</section>`;

    const average = averageResult(state.statsDiscipline);
    const best = rows[0];
    const appearances = getShooters().reduce((sum, shooter) => sum + (state.statsRound === "season" ? playedRounds().reduce((roundSum, round) => roundSum + ["pistol", "revolver"].filter(discipline => resultFor(shooter, discipline, round)).length, 0) : ["pistol", "revolver"].filter(discipline => resultFor(shooter, discipline, state.statsRound)).length), 0);
    const bins = (isWagnerLeague() ? [
      { label: "270 i više", test: value => value >= 270 },
      { label: "240 – 269", test: value => value >= 240 && value < 270 },
      { label: "200 – 239", test: value => value >= 200 && value < 240 },
      { label: "Ispod 200", test: value => value < 200 }
    ] : state.statsDiscipline === "overall" ? [
      { label: `${360 * seasonFactor} i više`, test: value => value >= 360 * seasonFactor },
      { label: `${320 * seasonFactor} – ${360 * seasonFactor - 1}`, test: value => value >= 320 * seasonFactor && value < 360 * seasonFactor },
      { label: `${280 * seasonFactor} – ${320 * seasonFactor - 1}`, test: value => value >= 280 * seasonFactor && value < 320 * seasonFactor },
      { label: `Ispod ${280 * seasonFactor}`, test: value => value < 280 * seasonFactor }
    ] : [
      { label: `${190 * seasonFactor} i više`, test: value => value >= 190 * seasonFactor },
      { label: `${170 * seasonFactor} – ${190 * seasonFactor - 1}`, test: value => value >= 170 * seasonFactor && value < 190 * seasonFactor },
      { label: `${150 * seasonFactor} – ${170 * seasonFactor - 1}`, test: value => value >= 150 * seasonFactor && value < 170 * seasonFactor },
      { label: `Ispod ${150 * seasonFactor}`, test: value => value < 150 * seasonFactor }
    ]).map(bin => ({ ...bin, count: rows.filter(shooter => bin.test(shooter.result.total)).length }));
    const maxBin = Math.max(...bins.map(bin => bin.count), 1);
    const clubStats = getActiveClubs().map(club => {
      const members = getShooters().filter(shooter => shooter.club === club.name);
      const results = members.map(shooter => resultForMode(shooter, state.statsDiscipline, state.statsRound)).filter(Boolean);
      const avg = results.length ? results.reduce((sum, result) => sum + result.total, 0) / results.length : 0;
      const bestResult = results.length ? Math.max(...results.map(result => result.total)) : 0;
      return { ...club, members: members.length, results: results.length, avg, bestResult };
    });
    const maxClubAverage = Math.max(...clubStats.map(club => club.avg), 1);
    return `
      <div class="page-intro"><div><h2>Liga kroz brojke</h2><p>${roundLabel} · prosjeci, raspodjela rezultata i usporedba klubova.</p></div>${activeLeagueId() === "rsl" ? `<div class="page-intro-actions"><button class="button button-secondary" data-action="open-document" data-id="rezultati">${icon("file")} Izvorni rezultati</button></div>` : ""}</div>
      ${filters}${progress}
      <div class="league-summary analytics-summary">
        <div class="card summary-card"><div><span>Natjecatelja u prikazu</span><strong>${rows.length}</strong></div>${icon("users")}</div>
        <div class="card summary-card"><div><span>Ukupno nastupa u kolu</span><strong>${appearances}</strong></div>${icon("target")}</div>
        <div class="card summary-card"><div><span>Prosjek · ${labels[state.statsDiscipline]}</span><strong>${average.toFixed(1).replace(".", ",")}</strong></div>${icon("chart")}</div>
        <div class="card summary-card"><div><span>Najbolji rezultat</span><strong>${best.result.total}</strong></div>${icon("trophy")}</div>
      </div>
      <div class="analytics-grid">
        <section class="card card-padded"><div class="section-heading"><div><h3>Prosjek po disciplini</h3><p>Prosječan ukupan rezultat po nastupu</p></div></div><div class="bar-chart">${Object.keys(labels).map(key => { const avg = averageResult(key); const max = (isWagnerLeague() ? 300 : key === "overall" ? 400 : 200) * seasonFactor; return `<div class="bar-row"><div class="bar-label"><span>${labels[key]}</span><strong>${avg.toFixed(1).replace(".", ",")}</strong></div><div class="bar-track"><span style="width:${avg / max * 100}%"></span></div><div class="bar-scale"><span>0</span><span>${max}</span></div></div>`; }).join("")}</div><div class="analytics-note">${isWagnerLeague() ? "Wagner prosjek koristi zbroj precizne i brze paljbe do 300." : "Sveukupni prosjek uključuje samo natjecatelje s rezultatom u obje discipline."}</div></section>
        <section class="card card-padded"><div class="section-heading"><div><h3>Raspodjela rezultata</h3><p>${labels[state.statsDiscipline]} · ${roundLabel}</p></div></div><div class="distribution-chart">${bins.map(bin => `<div class="distribution-row"><span>${bin.label}</span><div class="distribution-track"><span style="width:${bin.count / maxBin * 100}%"></span></div><strong>${bin.count}</strong></div>`).join("")}</div><div class="analytics-note">Broj natjecatelja unutar raspona ukupnog rezultata.</div></section>
      </div>
      <section class="card card-padded club-comparison"><div class="section-heading"><div><h3>Usporedba klubova</h3><p>Prosjek i najbolji rezultat · ${labels[state.statsDiscipline]}</p></div></div><div class="club-stats-list">${clubStats.map(club => `<div class="club-stats-row"><div class="club-stats-name">${clubLogo(club.name)}<div><strong>${esc(club.name)}</strong><small>${club.results} ${club.results === 1 ? "nastup" : "nastupa"} · ${club.members} natjecatelja u ligi</small></div></div><div class="club-average"><div class="bar-track"><span style="width:${club.avg / maxClubAverage * 100}%"></span></div><small>Prosjek <strong>${club.results ? club.avg.toFixed(1).replace(".", ",") : "—"}</strong></small></div><div class="club-best"><small>Najbolje</small><strong>${club.results ? club.bestResult : "—"}</strong></div></div>`).join("")}</div></section>
      <section class="card table-card"><div class="section-heading"><div><h3>Najbolji rezultati prikaza</h3><p>${labels[state.statsDiscipline]} · ${roundLabel}</p></div><button class="text-link" data-route="liga">Cijela ljestvica ${icon("arrow")}</button></div>${standingsTable(state.statsDiscipline, 5, state.statsRound)}<div class="table-footer"><span>Najbolji: ${esc(best.name)} · ${esc(best.club)}</span><span>${best.result.total} krugova</span></div></section>`;
  }

  function parseAgentText(text) {
    const entries = [];
    const shooters = getShooters().sort((a, b) => slug(b.name).length - slug(a.name).length);
    const commands = text.split(/\n+|;/).map(command => command.trim()).filter(Boolean);
    commands.forEach(command => {
      const normalized = slug(command);
      const shooter = shooters.find(item => normalized.includes(slug(item.name)) || normalized.includes(slug(item.name.split(/\s+/).reverse().join(" "))));
      const roundMatch = command.match(/(\d{1,2})\s*\.?\s*kolo/i) || command.match(/kolo\s*(\d{1,2})/i);
      const round = roundMatch ? String(Number(roundMatch[1])) : state.adminRound;
      if (!shooter) entries.push({ error: `Natjecatelj nije pronađen: ${command}` });
      if (Number(round) < 1 || Number(round) > activeLeague().rounds) entries.push({ error: `${activeLeague().fullName} ima ${activeLeague().rounds} kola. Provjerite kolo u naredbi: ${command}` });
      const pattern = /(pištolj|pistolj|pištolja|pistolja|revolver|revolvera)\s*(\d{1,3})(?:\s*\+\s*|\s+|\/|\s*-\s*)(\d{1,3})/gi;
      let match;
      let count = 0;
      while ((match = pattern.exec(command)) !== null) {
        const precision = Number(match[2]);
        const rapid = Number(match[3]);
        if (precision > scoreLimit() || rapid > scoreLimit()) entries.push({ error: `Rezultat mora biti između 0 i ${scoreLimit()}: ${match[2]} + ${match[3]}` });
        else entries.push({ shooterId: shooter?.id, round, discipline: match[1].toLowerCase().startsWith("revolver") ? "revolver" : "pistol", precision, rapid, total: precision + rapid });
        count++;
      }
      if (!count && isWagnerLeague()) {
        const wagnerResult = command.match(/(\d{1,3})(?:\s*\+\s*|\s+|\/|\s*-\s*)(\d{1,3})/);
        if (wagnerResult) {
          const precision = Number(wagnerResult[1]);
          const rapid = Number(wagnerResult[2]);
          if (precision > scoreLimit() || rapid > scoreLimit()) entries.push({ error: `Rezultat mora biti između 0 i ${scoreLimit()}: ${wagnerResult[1]} + ${wagnerResult[2]}` });
          else entries.push({ shooterId: shooter?.id, round, discipline: "pistol", precision, rapid, total: precision + rapid });
          count++;
        }
      }
      if (!count) entries.push({ error: isWagnerLeague() ? `Nije pronađen rezultat. Koristite format „ime 133 147, 1. kolo”: ${command}` : `Nije pronađen rezultat. Koristite „pištolj 90 95” ili „revolver 92 96”: ${command}` });
    });
    return { entries };
  }

  function renderAgentPreview() {
    const preview = state.agentPreview;
    if (!preview.length) return `<div class="empty-state agent-empty">${icon("target")}<h3>Još nema rezultata za prikaz</h3><p>Upišite ili diktirajte naredbu. Agent će prikazati sve prije spremanja.</p></div>`;
    return `<div class="agent-preview-list">${preview.map((entry, index) => entry.error ? `<div class="info-note agent-error">${icon("info")}<span>${esc(entry.error)}</span></div>` : `<div class="agent-preview-row"><span class="agent-index">${index + 1}</span><div><strong>${esc(getShooters().find(shooter => shooter.id === entry.shooterId)?.name || "Natjecatelj nije pronađen")}</strong><small>${entry.round}. kolo · ${isWagnerLeague() ? "Precizno + brzo" : entry.discipline === "pistol" ? "Pištolj" : "Revolver"}</small></div><div class="agent-score"><span>${entry.precision} + ${entry.rapid}</span><strong>${entry.total}</strong></div></div>`).join("")}</div>`;
  }

  function renderAgent() {
    return `
      <div class="agent-layout">
        <section class="card card-padded agent-input-card"><div class="section-heading"><div><h3>Recite ili upišite rezultate</h3><p>Agent radi lokalno, bez vanjske umjetne inteligencije.</p></div><button class="button button-secondary" data-action="agent-listen">${icon("chat")} Diktiraj</button></div><textarea id="agent-command" class="agent-command" rows="5" placeholder="${isWagnerLeague() ? "Primjer: Kuduz Luka 133 147, 1. kolo" : "Primjer: Alen Grbac, pištolj 90 95, revolver 92 96, 2. kolo"}"></textarea><div class="agent-examples"><span>Primjeri formata:</span><code>Ime, pištolj 90 95, revolver 92 96, 2. kolo</code><code>Alen Grbac, pištolj 90 + 95, 2. kolo</code></div><div class="agent-input-actions"><button class="button button-secondary" data-action="agent-parse">${icon("search")} Analiziraj</button><button class="button button-primary" data-action="agent-save">${icon("check")} Spremi rezultate</button></div></section>
        <section class="card agent-preview-card"><div class="section-heading"><div><h3>Pregled prije spremanja</h3><p>Provjerite natjecatelja, kolo i zbrojeve.</p></div></div><div id="agent-preview">${renderAgentPreview()}</div></section>
      </div>`;
  }

  async function saveResultEntry({ shooterId, round, discipline, precision, rapid }) {
    const results = getResults();
    const roundResults = results[round] || {};
    roundResults[shooterId] = { ...roundResults[shooterId], [discipline]: { precision, rapid, total: precision + rapid } };
    results[round] = roundResults;
    setLeagueResults(results);
    await pushOnline(() => window.RSL_ONLINE.upsertResult(round, shooterId, discipline, { precision, rapid, total: precision + rapid }, activeLeagueId()));
  }

  function startAgentListening() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return toast("Diktafon nije podržan u ovom pregledniku. Upišite naredbu ručno.");
    if (state.agentListening) { state.agentListening.stop(); return; }
    const recognition = new Recognition();
    recognition.lang = "hr-HR";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = event => { document.getElementById("agent-command").value = event.results[0][0].transcript; parseAgentCommand(); };
    recognition.onerror = () => toast("Diktafon nije mogao snimiti govor. Upišite naredbu ručno.");
    recognition.onend = () => { state.agentListening = null; };
    state.agentListening = recognition;
    recognition.start();
    toast("Slušam... Izgovorite ime, disciplinu, rezultate i kolo.");
  }

  function parseAgentCommand() {
    const text = document.getElementById("agent-command").value.trim();
    if (!text) return toast("Upišite rezultat u tekstualnom obliku.");
    state.agentPreview = parseAgentText(text).entries;
    renderAgentPreviewIntoDOM();
  }

  function renderAgentPreviewIntoDOM() {
    const container = document.getElementById("agent-preview");
    if (container) container.innerHTML = renderAgentPreview();
  }

  async function saveAgentResults() {
    const entries = state.agentPreview.filter(entry => !entry.error && entry.shooterId && Number.isFinite(entry.total));
    if (!entries.length) return toast("Nema ispravnih rezultata za spremanje.");
    if (state.agentPreview.some(entry => entry.error)) return toast("Prvo ispravite označene pogreške u pregledu.");
    for (const entry of entries) await saveResultEntry(entry);
    state.adminRound = entries[0].round;
    state.round = entries[0].round;
    state.statsRound = entries[0].round;
    render();
    toast(`${entries.length} rezultata je spremljeno. Ljestvice su ažurirane.`);
  }

  function renderAdmin() {
    const completed = playedRounds();
    const shell = content => `
      <div class="page-intro"><div><h2>Upravljanje ligom</h2><p>Unos rezultata, natjecatelja, fotografija i zapisa — sve na jednom mjestu.</p></div><div class="page-intro-actions"><button class="button button-secondary" data-action="online-panel">${icon("external")} ${window.RSL_ONLINE.enabled() ? "Supabase" : "Poveži bazu"}</button><span class="status status-green">Lokalni motor aktivan</span></div></div>
      <section class="admin-engine"><div><span class="admin-engine-kicker">LOKALNI MOTOR · ${esc(activeLeague().name)}</span><h3>Unesite brojke, motor složi ligu.</h3><p>Automatski zbroj, sveukupni poredak, izjednačenja, najbolja kola, rang i statistika.</p></div><div class="engine-checks"><span>${icon("check")} ${completed.length} od ${activeLeague().rounds} kola</span><span>${icon("check")} ${getShooters().length} natjecatelja</span><span>${icon("check")} Podaci na uređaju</span></div></section>
      <div class="segmented admin-tabs">${[["rezultati", "Rezultati"], ["agent", "Agent"], ["natjecatelji", "Natjecatelji"], ["zapisi", "Zapisi i dokumenti"]].map(([key, label]) => `<button class="${state.adminTab === key ? "active" : ""}" data-action="admin-tab" data-value="${key}">${label}</button>`).join("")}</div>
      ${content}`;
    if (state.adminTab === "agent") return shell(renderAgent());
    if (state.adminTab === "natjecatelji") return shell(`
      <div class="section-heading admin-section-heading"><div><h3>Registrirani natjecatelji</h3><p>Dodajte profil, a rezultate i fotografiju možete dopuniti odmah ili kasnije.</p></div><button class="button button-primary" data-action="new-shooter">${icon("plus")} Dodaj natjecatelja</button></div>
      <section class="card table-card"><div class="table-scroll"><table><thead><tr><th>Natjecatelj</th><th>Klub</th><th class="hide-mobile">Discipline</th><th>Profil</th><th>Radnje</th></tr></thead><tbody>${getShooters(true).map(shooter => `<tr class="${shooter.deleted ? "shooter-deleted" : ""}"><td><div class="shooter-cell">${shooterImage(shooter, "avatar-sm")}<strong>${esc(shooter.name)}</strong></div></td><td>${esc(shooter.club)}</td><td class="hide-mobile">${["pistol", "revolver"].filter(key => seasonResult(shooter, key)).map(key => key === "pistol" ? "Pištolj" : "Revolver").join(", ") || "Bez rezultata"}</td><td><span class="status ${shooter.deleted ? "status-gray" : "status-green"}">${shooter.deleted ? "Uklonjen" : "Aktivan"}</span></td><td><div class="admin-row-actions"><button class="text-link" data-shooter="${shooter.id}" data-discipline="overall">Profil</button><button class="button button-secondary button-small" data-action="edit-shooter" data-id="${shooter.id}">${icon("edit")} Uredi</button>${shooter.deleted ? `<button class="button button-secondary button-small" data-action="restore-shooter" data-id="${shooter.id}">Vrati</button>` : `<button class="button button-danger button-small" data-action="delete-shooter" data-id="${shooter.id}">${icon("trash")} Ukloni</button>`}</div></td></tr>`).join("")}</tbody></table></div></section>`);
    if (state.adminTab === "zapisi") return shell(`
      <div class="admin-action-grid"><button class="card admin-action-card" data-action="new-post">${icon("edit")}<h3>Novi zapis s natjecanja</h3><p>Tekst, fotografija i poveznica s kolom.</p><span class="text-link">Napiši zapis ${icon("arrow")}</span></button><button class="card admin-action-card" data-action="new-event">${icon("calendar")}<h3>Novo natjecanje</h3><p>Datum, lokacija, disciplina i upute.</p><span class="text-link">Dodaj događaj ${icon("arrow")}</span></button><button class="card admin-action-card" data-action="new-document">${icon("upload")}<h3>Dokument ili službeni zapis</h3><p>PDF, Word, Excel ili fotografija.</p><span class="text-link">Prenesi datoteku ${icon("arrow")}</span></button></div>
      <section class="card card-padded"><div class="section-heading"><div><h3>Najnoviji zapisi</h3><p>Objave i izvještaji vidljivi u vijestima lige.</p></div><button class="text-link" data-route="vijesti">Sve vijesti ${icon("arrow")}</button></div><div class="mini-news-list">${getPosts().slice(0, 5).map(post => `<button class="mini-news" data-action="open-post" data-id="${post.id}"><span class="mini-news-date"><strong>${new Date(`${post.date}T12:00:00`).getDate()}</strong>${new Intl.DateTimeFormat("hr-HR", { month: "short" }).format(new Date(`${post.date}T12:00:00`))}</span><span><h4>${esc(post.title)}</h4><p>${esc(post.category)}${post.round ? ` · ${post.round}. kolo` : ""}${post.customImage ? " · fotografija" : ""}</p></span></button>`).join("")}</div></section>`);
    const shooters = getShooters().map(shooter => ({ ...shooter, result: resultFor(shooter, state.adminDiscipline, state.adminRound) })).sort((a, b) => (b.result?.total ?? -1) - (a.result?.total ?? -1) || a.name.localeCompare(b.name, "hr"));
    const ranked = standings(state.adminDiscipline, state.adminRound);
    return shell(`
      <div class="admin-results-toolbar"><div class="filter-group"><select class="select-control" id="admin-round" aria-label="Kolo za unos">${Array.from({ length: activeLeague().rounds }, (_, index) => index + 1).map(round => `<option value="${round}" ${state.adminRound === String(round) ? "selected" : ""}>${round}. kolo</option>`).join("")}</select><div class="segmented" ${isWagnerLeague() ? "hidden" : ""}><button class="${state.adminDiscipline === "pistol" ? "active" : ""}" data-action="admin-discipline" data-value="pistol">Pištolj</button><button class="${state.adminDiscipline === "revolver" ? "active" : ""}" data-action="admin-discipline" data-value="revolver">Revolver</button></div></div><div class="filter-group"><button class="button button-secondary" data-action="print-admin">${icon("file")} Ispis</button><button class="button button-secondary" data-action="export-data">${icon("download")} Izvoz podataka</button><button class="button button-primary" data-action="new-result">${icon("plus")} Unesi rezultat</button></div></div>
      <div class="info-note admin-auto-note">${icon("info")}<span>${isWagnerLeague() ? "Wagner rezultat zbraja preciznu i brzu paljbu do 300. Kod izjednačenja motor uspoređuje brzu paljbu." : "Sveukupni rezultat nastaje automatski kada natjecatelj ima obje discipline u istom kolu. Kod izjednačenja motor uspoređuje brzu paljbu."}</span></div>
      <section class="card table-card"><div class="section-heading"><div><h3>${state.adminRound}. kolo · ${isWagnerLeague() ? "Precizno + brzo" : state.adminDiscipline === "pistol" ? "Pištolj" : "Revolver"}</h3><p>Uneseno ${shooters.filter(shooter => shooter.result).length} od ${getShooters().length} natjecatelja</p></div></div><div class="table-scroll"><table><thead><tr><th>#</th><th>Natjecatelj</th><th>Precizna</th><th>Brza</th><th>Ukupno</th><th>Radnje</th></tr></thead><tbody>${shooters.map(shooter => { const rank = shooter.result ? ranked.findIndex(item => item.id === shooter.id) + 1 : null; return `<tr><td>${rank ? `<span class="rank rank-${rank}">${rank}</span>` : "—"}</td><td><div class="shooter-cell">${shooterImage(shooter, "avatar-sm")}<div><strong>${esc(shooter.name)}</strong><small>${esc(shooter.club)}</small></div></div></td><td>${shooter.result?.precision ?? "—"}</td><td>${shooter.result?.rapid ?? "—"}</td><td><strong class="score">${shooter.result?.total ?? "—"}</strong></td><td><div class="admin-row-actions"><button class="button button-secondary button-small" data-action="edit-result" data-id="${shooter.id}" aria-label="Uredi rezultat ${esc(shooter.name)}">${icon("edit")}<span class="hide-mobile">Uredi</span></button>${shooter.result ? `<button class="button button-danger button-small" data-action="delete-result" data-id="${shooter.id}" aria-label="Obriši rezultat ${esc(shooter.name)}">${icon("trash")}</button>` : ""}</div></td></tr>`; }).join("")}</tbody></table></div></section>`);
  }

  function renderEvents() {
    const events = getEvents().filter(event => state.eventFilter === "Sva natjecanja" || (state.eventFilter === "Nadolazeća" ? event.status !== "Završeno" : event.status === "Završeno"));
    return `
      <div class="page-intro"><div><h2>Kalendar natjecanja</h2><p>Termini, lokacije, discipline i rezultati klupskih natjecanja.</p></div><div class="page-intro-actions"><button class="button button-primary" data-action="new-event">${icon("plus")} Dodaj natjecanje</button></div></div>
      <div class="filter-bar"><div class="segmented">${["Sva natjecanja", "Nadolazeća", "Završena"].map(filter => `<button class="${state.eventFilter === filter ? "active" : ""}" data-action="event-filter" data-value="${filter}">${filter}</button>`).join("")}</div><span class="muted small">${events.length} ${events.length === 1 ? "dogodkaј" : "događaja"}</span></div>
      ${events.length ? `<div class="event-grid">${events.map(renderEventCard).join("")}</div>` : `<section class="card empty-state">${icon("calendar")}<h3>Nema događaja u ovom prikazu</h3><p>Dodajte novo natjecanje ili promijenite odabrani filtar.</p><button class="button button-primary" data-action="new-event">${icon("plus")} Dodaj natjecanje</button></section>`}
      <div class="info-note" style="margin-top:22px">${icon("info")}<span>Natjecanja dodana u ovom prototipu spremaju se na ovaj uređaj. Za zajednički kalendar svih članova potrebna je povezana baza podataka.</span></div>`;
  }

  function renderEventCard(event) {
    const done = event.status === "Završeno";
    return `<article class="card event-card">
      <div class="event-banner"><span class="event-round">${esc(event.subtitle || "NATJECANJE LIGE")}</span><h3>${esc(event.title)}</h3><span class="status event-status">${esc(event.status)}</span></div>
      <div class="event-body"><div class="event-meta"><span>${icon("calendar")}${formatDate(event.date)}${event.time ? ` · ${esc(event.time)}` : ""}</span><span>${icon("pin")}${esc(event.location || "Lokacija će biti objavljena")}</span><span>${icon("target")}${esc(event.discipline || "Pištolj i revolver")}</span></div><div class="event-footer"><small>${done ? "Rezultati dostupni" : "Detalji i najava"}</small><div class="event-actions"><button class="button button-secondary" data-action="event-details" data-id="${event.id}">${done ? "Rezultati" : "Detalji"} ${icon("arrow")}</button></div></div></div>
    </article>`;
  }

  function renderNews() {
    const allPosts = getPosts();
    const categories = ["Sve", ...new Set(allPosts.map(p => p.category))];
    const posts = allPosts.filter(post => state.newsFilter === "Sve" || post.category === state.newsFilter);
    const featured = posts[0];
    return `
      <div class="page-intro"><div><h2>Iz lige i s linije</h2><p>Novosti, reportaže s natjecanja i blogovi natjecatelja i članova lige.</p></div><div class="page-intro-actions"><button class="button button-primary" data-action="new-post">${icon("edit")} Napiši objavu</button></div></div>
      <div class="filter-bar"><div class="segmented">${categories.map(category => `<button class="${state.newsFilter === category ? "active" : ""}" data-action="news-filter" data-value="${esc(category)}">${esc(category)}</button>`).join("")}</div><span class="muted small">${posts.length} objava</span></div>
      ${featured ? `<div class="news-layout"><div><article class="card featured-post" data-action="open-post" data-id="${featured.id}" tabindex="0">
        ${postImage(featured, "featured-post-image")}
        <div class="featured-post-content"><h2>${esc(featured.title)}</h2><p>${esc(featured.excerpt)}</p><div class="post-meta">${avatar(featured.author, "avatar-sm")}<strong>${esc(featured.author)}</strong><span class="dot"></span><span>${formatDate(featured.date)}</span><span class="dot"></span><span>${featured.readTime || 3} min čitanja</span></div></div>
      </article><div class="post-grid">${posts.slice(1).map(post => `<article class="card post-card" data-action="open-post" data-id="${post.id}" tabindex="0">${postImage(post, "post-card-visual")}<div class="post-card-body"><span class="post-label">${esc(post.category)}</span><h3>${esc(post.title)}</h3><p>${esc(post.excerpt)}</p><div class="post-meta">${avatar(post.author, "avatar-sm")}<span>${esc(post.author)}</span><span class="dot"></span><span>${formatDate(post.date, { day: "numeric", month: "short" })}</span></div></div></article>`).join("")}</div></div>
      <aside class="news-side"><section class="card about-card"><img src="assets/liga-logo.jpeg" alt="Logotip Riječke streljačke lige"><h3>RSL</h3><p>Riječka streljačka liga — zajednica klubova osnivača, sportska preciznost i izvrsnost na i izvan streljane.</p></section><section class="card card-padded"><div class="section-heading"><h3>Najnoviji dokumenti</h3></div>${DATA.documents.slice(0,2).map(doc => `<button class="mini-news" data-action="open-document" data-id="${doc.id}"><span class="doc-icon" style="width:35px;height:35px;margin:0">${icon("file")}</span><span><h4>${esc(doc.title)}</h4><p>${doc.type} · otvori dokument</p></span></button>`).join("")}</section></aside></div>` : `<section class="card empty-state">${icon("news")}<h3>Nema objava u ovoj kategoriji</h3><p>Odaberite drugu kategoriju ili napišite novu objavu.</p></section>`}`;
  }

  function postImage(post, cls) {
    return `<div class="${cls}">${post.customImage ? `<img src="${post.customImage}" alt="Fotografija s natjecanja">` : post.image === "liga" ? `<img src="assets/liga-plakat.jpeg" alt="">` : `<div class="target-art">${icon("target")}</div>`}<span class="post-label">${esc(post.category)}</span></div>`;
  }

  function renderChat() {
    const channels = [{ id: "klub", name: "RSL — općenito" }, { id: "liga", name: "Liga 2026./27." }, { id: "pistol", name: "Pištolj" }, { id: "revolver", name: "Revolver" }];
    const messages = getMessages(state.channel);
    const channel = channels.find(c => c.id === state.channel);
    return `<section class="card chat-shell" id="chat-shell">
      <aside class="chat-sidebar"><h3>Razgovori</h3><div class="chat-channels">${channels.map(c => `<button class="channel-button ${state.channel === c.id ? "active" : ""}" data-action="channel" data-value="${c.id}">${icon("hash")}<span>${c.name}</span>${c.id === "liga" ? `<span class="unread"></span>` : ""}</button>`).join("")}</div><div class="chat-online"><h4>Članovi</h4>${["Bruno K.", "Keri", "Marko P."].map(name => `<div class="online-person">${avatar(name, "avatar-sm")}<span>${name}</span><span class="online-indicator"></span></div>`).join("")}</div></aside>
      <div class="chat-main"><header class="chat-header" data-action="toggle-channels"><div><h3># ${channel.name}</h3><p>Razgovor je vidljiv svim natjecateljima i članovima lige</p></div><span class="status status-green">Aktivan kanal</span></header><div class="chat-messages" id="chat-messages"><div class="chat-day">RSL razgovor</div>${messages.map(message => `<div class="message ${message.own ? "own" : ""}">${avatar(message.author, "avatar-sm")}<div class="message-content"><div class="message-author"><strong>${esc(message.author)}</strong><time>${esc(message.time)}</time></div><div class="message-bubble">${esc(message.text).replace(/\n/g, "<br>")}</div></div></div>`).join("")}</div><form class="chat-compose" id="chat-form"><div class="compose-box"><textarea id="chat-input" rows="1" placeholder="Napiši poruku članovima lige..." aria-label="Poruka" required></textarea><button class="send-button" type="submit" aria-label="Pošalji poruku">${icon("send")}</button></div><p class="compose-note">Enter za slanje · Shift + Enter za novi red</p></form></div>
    </section>`;
  }

  function renderDocuments() {
    const documents = [...getUploadedDocs(), ...DATA.documents].filter(doc => `${doc.title} ${doc.category}`.toLowerCase().includes(state.docQuery.toLowerCase()));
    return `
      <div class="page-intro"><div><h2>Sve isprave na jednom mjestu</h2><p>Pravila, rezultati, prijave i interna dokumentacija lige.</p></div><div class="page-intro-actions"><button class="button button-primary" data-action="new-document">${icon("upload")} Dodaj dokument</button></div></div>
      <div class="filter-bar"><div class="input-with-icon">${icon("search")}<input class="input-control" id="doc-search" value="${esc(state.docQuery)}" placeholder="Pretraži dokumente..." aria-label="Pretraži dokumente"></div><span class="muted small">${documents.length} dokumenta</span></div>
      ${documents.length ? `<div class="document-grid">${documents.map(doc => `<article class="card document-card"><span class="doc-icon ${doc.type === "DOCX" ? "docx" : ""}">${icon("file")}</span><h3>${esc(doc.title)}</h3><p>${esc(doc.category)} · ${doc.date ? formatDate(doc.date, { day: "numeric", month: "short", year: "numeric" }) : "Lokalni dokument"}</p><div class="doc-footer"><span>${esc(doc.type)}${doc.size ? ` · ${esc(doc.size)}` : ""}</span><div class="doc-actions"><button data-action="open-document" data-id="${doc.id}" title="Otvori" aria-label="Otvori ${esc(doc.title)}">${icon("external")}</button><button data-action="download-document" data-id="${doc.id}" title="Preuzmi" aria-label="Preuzmi ${esc(doc.title)}">${icon("download")}</button></div></div></article>`).join("")}</div>` : `<section class="card empty-state">${icon("search")}<h3>Dokument nije pronađen</h3><p>Pokušajte s drugim pojmom pretraživanja.</p></section>`}
      <section class="card upload-zone">${icon("upload")}<h3>Dodajte dokumentaciju lige</h3><p>PDF, Word, Excel ili slika — datoteke ostaju spremljene u ovom pregledniku.</p><button class="button button-secondary" data-action="new-document">Odaberi datoteku</button></section>`;
  }

  function renderMembers() {
    const members = getShooters().filter(s => `${s.name} ${s.club}`.toLowerCase().includes(state.memberQuery.toLowerCase()) && (state.memberClub === "Svi klubovi" || s.club === state.memberClub));
    return `
      <div class="page-intro"><div><h2>Natjecatelji · ${esc(activeLeague().name)}</h2><p>Javni profili, klubovi, rangiranje i rezultati svih registriranih natjecatelja.</p></div><div class="page-intro-actions"><button class="button button-secondary" data-action="print-members">${icon("file")} Ispis popisa</button><span class="status status-green">${getShooters().length} natjecatelja</span></div></div>
      <div class="filter-bar"><div class="filter-group"><div class="input-with-icon">${icon("search")}<input class="input-control" id="member-search" value="${esc(state.memberQuery)}" placeholder="Ime, prezime ili klub..." aria-label="Pretraži natjecatelje"></div><select class="select-control" id="member-club" aria-label="Filtriraj po klubu"><option>Svi klubovi</option>${getActiveClubs().map(club => `<option ${state.memberClub === club.name ? "selected" : ""}>${esc(club.name)}</option>`).join("")}</select></div><span class="muted small">Prikazano ${members.length} · sezona ${esc(activeLeague().season)}</span></div>
      ${members.length ? `<div class="members-grid">${members.map(member => {
        const overall = seasonResult(member, "overall");
        const best = overall?.total || Math.max(0, ...Object.values(member.disciplines).filter(Boolean).map(d => d.total));
        const disciplines = Object.keys(member.disciplines).filter(key => member.disciplines[key]);
        const primary = overall ? "overall" : disciplines[0] || "pistol";
        const hasResults = Boolean(overall || disciplines.length);
        const rank = hasResults ? standings(primary, "season").findIndex(s => s.id === member.id) + 1 : null;
        const rankLabel = primary === "overall" ? "Sveukupni rang" : primary === "pistol" ? "Rang · pištolj" : "Rang · revolver";
        return `<article class="card member-card"><button class="member-card-hit" data-shooter="${member.id}" data-discipline="${primary}" aria-label="Otvori javni profil ${esc(member.name)}"></button><div class="member-card-content"><div class="member-photo-wrap">${shooterImage(member, "member-photo")}<span class="member-rank-badge">${rank ? `#${rank}` : "Novo"}</span></div><h3>${esc(member.name)}</h3><div class="member-club">${clubLogo(member.club)}<span>${esc(member.club)}</span></div><div class="member-tags">${disciplines.map(d => `<span class="tag">${d === "pistol" ? "Pištolj" : "Revolver"}</span>`).join("")}</div><div class="member-score"><div><strong>${rank ? `#${rank}` : "—"}</strong><span>${rankLabel}</span></div><div><strong>${best ? formatScore(best) : "—"}</strong><span>Najbolji zbroj</span></div></div><span class="text-link">Javni profil ${icon("arrow")}</span></div></article>`;
      }).join("")}</div>` : `<section class="card empty-state">${icon("users")}<h3>Natjecatelj nije pronađen</h3><p>Provjerite uneseno ime ili odaberite drugi klub.</p><button class="button button-secondary" data-action="reset-member-filter">Poništi filtere</button></section>`}`;
  }

  function renderLocations() {
    const selected = DATA.locations.find(l => l.id === state.location) || DATA.locations[0];
    return `
      <div class="page-intro"><div><h2>Osnivači</h2><p>Logotipi, sjedišta i lokacije klubova koji čine Riječku streljačku ligu.</p></div><div class="page-intro-actions"><a class="button button-secondary" href="https://www.openstreetmap.org/?mlat=${selected.lat}&mlon=${selected.lng}#map=16/${selected.lat}/${selected.lng}" target="_blank" rel="noopener">${icon("external")} Otvori veću kartu</a></div></div>
      <div class="map-layout"><aside class="card locations-panel"><h3>Osnivači</h3><p>Odaberite klub za prikaz lokacije i dostupne upute.</p>${DATA.locations.map(location => `<button class="location-card ${selected.id === location.id ? "active" : ""}" data-action="location" data-value="${location.id}"><span class="location-pin">${clubLogo(location.name)}</span><span><h4>${esc(location.name)}</h4><p>${esc(location.address)}</p><small>${esc(location.note)}</small></span></button>`).join("")}</aside><section class="card map-card"><iframe title="Karta — ${esc(selected.name)}" src="https://www.openstreetmap.org/export/embed.html?bbox=${selected.lng - .012}%2C${selected.lat - .008}%2C${selected.lng + .012}%2C${selected.lat + .008}&layer=mapnik&marker=${selected.lat}%2C${selected.lng}" loading="lazy"></iframe><div class="map-overlay"><div class="map-overlay-club">${clubLogo(selected.name)}<span>KLUB OSNIVAČ</span></div><h3>${esc(selected.name)}</h3><p>${esc(selected.address)}</p><a class="button button-primary" href="https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}" target="_blank" rel="noopener">${icon("pin")} Upute za dolazak</a></div></section></div>`;
  }

  function openModal({ title, subtitle = "", body, footer = "", wide = false }) {
    closeSearch();
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="modal ${wide ? "modal-wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><h2 id="modal-title">${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ""}</div><button class="icon-button" data-action="close-modal" aria-label="Zatvori">${icon("close")}</button></header><div class="modal-body">${body}</div>${footer ? `<footer class="modal-footer">${footer}</footer>` : ""}</section></div>`;
    document.body.style.overflow = "hidden";
    setTimeout(() => modalRoot.querySelector("input:not([type=file]), textarea, button")?.focus(), 50);
  }

  function closeModal() {
    modalRoot.innerHTML = "";
    document.body.style.overflow = "";
  }

  function openPost(id) {
    const post = getPosts().find(p => String(p.id) === String(id));
    if (!post) return;
    openModal({ title: esc(post.title), subtitle: `${esc(post.category)}${post.round ? ` · ${post.round}. kolo` : ""} · ${formatDate(post.date)}`, wide: true, body: `${post.customImage ? `<img class="article-hero" src="${post.customImage}" alt="Fotografija s natjecanja">` : post.image === "liga" ? `<img class="article-hero" src="assets/liga-plakat.jpeg" alt="">` : ""}<div class="post-meta" style="margin-bottom:20px">${avatar(post.author, "avatar-sm")}<strong>${esc(post.author)}</strong><span class="dot"></span><span>${post.readTime || 3} min čitanja</span></div><div class="article-content">${post.content.split("\n").filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("")}</div>`, footer: `${String(post.id).startsWith("post-") ? `<button class="button button-danger" data-action="delete-post" data-id="${post.id}">${icon("trash")} Obriši zapis</button>` : ""}<button class="button button-secondary" data-action="close-modal">Zatvori</button>` });
  }

  function openShooter(id, discipline) {
    const shooter = getShooters().find(s => s.id === id);
    if (!shooter) return;
    const available = (isWagnerLeague() ? ["overall"] : ["overall", "pistol", "revolver"]).filter(key => seasonResult(shooter, key));
    if (!available.length) {
      const hasPhoto = Boolean(store.get(`photo_${shooter.id}`, null));
      openModal({
        title: "Profil natjecatelja",
        subtitle: `Javni profil · sezona ${activeLeague().season}`,
        wide: true,
        body: `<div class="competitor-profile-header"><div class="profile-photo-large">${shooterImage(shooter, "profile-image")}</div><div class="profile-main-info"><div class="profile-club">${clubLogo(shooter.club)}<span>${esc(shooter.club)}</span></div><h3>${esc(shooter.name)}</h3><p>Natjecatelj · ${esc(activeLeague().fullName)}</p><div class="profile-photo-actions"><button class="button button-secondary button-small" data-action="upload-photo" data-id="${shooter.id}">${icon("camera")} ${hasPhoto ? "Promijeni fotografiju" : "Dodaj fotografiju"}</button>${hasPhoto ? `<button class="button button-danger button-small" data-action="remove-photo" data-id="${shooter.id}" data-discipline="pistol" aria-label="Ukloni fotografiju">${icon("trash")}</button>` : ""}</div><input id="photo-input" type="file" accept="image/jpeg,image/png,image/webp" data-id="${shooter.id}" data-discipline="pistol" hidden></div></div><div class="empty-state">${icon("chart")}<h3>Rezultati još nisu uneseni</h3><p>Profil je vidljiv svima. Rang i statistika pojavit će se nakon prvog unesenog rezultata.</p></div>`,
        footer: `<button class="button button-primary" data-action="close-modal">Zatvori</button>`
      });
      return;
    }
    const selected = available.includes(discipline) ? discipline : available[0];
    const result = seasonResult(shooter, selected);
    if (!result) return;
    const rank = standings(selected, "season").findIndex(s => s.id === id) + 1;
    const labels = { overall: "Sveukupno", pistol: "Pištolj", revolver: "Revolver" };
    const playedCount = result.rounds?.length || 1;
    const maxScore = (isWagnerLeague() ? 300 : selected === "overall" ? 400 : 200) * playedCount;
    const performanceTitle = playedCount === 1 ? "Učinak u 1. odigranom kolu" : "Učinak u sezoni";
    const hasPhoto = Boolean(store.get(`photo_${shooter.id}`, null));
    const rankingCards = available.map(key => {
      const item = seasonResult(shooter, key);
      const itemRank = standings(key, "season").findIndex(s => s.id === id) + 1;
      return `<div class="profile-ranking-item"><span>${labels[key]}</span><strong>#${itemRank}</strong><small>${item.total} krugova</small></div>`;
    }).join("");
    openModal({
      title: "Profil natjecatelja",
      subtitle: `Javni profil · sezona ${activeLeague().season}`,
      wide: true,
      body: `
        <div class="competitor-profile-header">
          <div class="profile-photo-large">${shooterImage(shooter, "profile-image")}</div>
          <div class="profile-main-info"><div class="profile-club">${clubLogo(shooter.club)}<span>${esc(shooter.club)}</span></div><h3>${esc(shooter.name)}</h3><p>Natjecatelj · ${esc(activeLeague().fullName)}</p><div class="profile-photo-actions"><button class="button button-secondary button-small" data-action="upload-photo" data-id="${shooter.id}">${icon("camera")} ${hasPhoto ? "Promijeni fotografiju" : "Dodaj fotografiju"}</button>${hasPhoto ? `<button class="button button-danger button-small" data-action="remove-photo" data-id="${shooter.id}" data-discipline="${selected}" aria-label="Ukloni fotografiju">${icon("trash")}</button>` : ""}</div><input id="photo-input" type="file" accept="image/jpeg,image/png,image/webp" data-id="${shooter.id}" data-discipline="${selected}" hidden></div>
          <div class="profile-rank-hero"><small>${labels[selected]} rang</small><strong>#${rank}</strong><span>od ${standings(selected, "season").length}</span></div>
        </div>
        <div class="profile-rankings">${rankingCards}</div>
        <div class="segmented profile-discipline-tabs">${available.map(key => `<button class="${selected === key ? "active" : ""}" data-action="profile-discipline" data-id="${shooter.id}" data-value="${key}">${labels[key]}</button>`).join("")}</div>
        <div class="result-breakdown"><div class="result-box"><strong>${result.precision}</strong><span>PRECIZNA PALJBA</span></div><div class="result-box"><strong>${result.rapid}</strong><span>BRZA PALJBA</span></div><div class="result-box"><strong class="gold">${result.total}</strong><span>UKUPNO</span></div></div>
        <div class="profile-performance"><div class="performance-heading"><div><h3>${performanceTitle}</h3><p>Zbroj ${playedCount} odigranih kola · najviše ${maxScore} krugova</p></div><strong>${(result.total / maxScore * 100).toFixed(1).replace(".", ",")}%</strong></div><div class="progress-track" role="progressbar" aria-label="Učinak natjecatelja" aria-valuenow="${(result.total / maxScore * 100).toFixed(1)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${result.total / maxScore * 100}%"></span></div><div class="performance-split"><span>Precizna paljba <strong>${(result.precision / (maxScore / 2) * 100).toFixed(1).replace(".", ",")}%</strong></span><span>Brza paljba <strong>${(result.rapid / (maxScore / 2) * 100).toFixed(1).replace(".", ",")}%</strong></span></div></div>
        <div class="profile-rounds"><h3>Rezultati po kolima</h3><div>${Array.from({ length: activeLeague().rounds }, (_, index) => index + 1).map(round => `<span class="profile-round ${resultFor(shooter, selected, String(round)) ? "done" : ""}"><small>${round}. kolo</small><strong>${resultFor(shooter, selected, String(round))?.total ?? "—"}</strong></span>`).join("")}</div></div>
        <div class="info-note">${icon("info")}<span>${selected === "overall" ? `Sveukupni rezultat je zbroj rezultata iz pištolja i revolvera. U konačni poredak ulazi ${activeLeague().bestOf} najboljih kola.` : "Kod izjednačenja ukupnog rezultata odlučuje bolji rezultat u brzoj paljbi."}</span></div>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Zatvori</button><button class="button button-primary" data-route="liga">Otvori ljestvicu</button>`
    });
  }

  function compressImage(file, maxDimension = 1280) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const image = new Image();
        image.onerror = reject;
        image.onload = () => {
          const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", .8));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function previewPostImage(input) {
    const file = input.files?.[0];
    const preview = document.getElementById("post-image-preview");
    if (!file || !preview) return;
    const reader = new FileReader();
    reader.onload = () => { preview.querySelector("img").src = reader.result; preview.hidden = false; };
    reader.readAsDataURL(file);
  }

  function handlePhotoUpload(input) {
    const file = input.files?.[0];
    if (!file || !file.type.startsWith("image/")) return toast("Odaberite fotografiju u JPG, PNG ili WebP formatu.");
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 320;
        canvas.height = 320;
        const context = canvas.getContext("2d");
        const scale = Math.max(320 / image.width, 320 / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        context.drawImage(image, (320 - width) / 2, (320 - height) / 2, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", .82);
        store.set(`photo_${input.dataset.id}`, dataUrl);
        await pushOnline(() => window.RSL_ONLINE.uploadProfilePhoto(input.dataset.id, dataUrl));
        openShooter(input.dataset.id, input.dataset.discipline);
        toast("Fotografija natjecatelja je spremljena.");
      };
      image.onerror = () => toast("Fotografiju nije moguće učitati.");
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function openEvent(id) {
    const event = getEvents().find(e => String(e.id) === String(id));
    if (!event) return;
    const isFirstRound = event.id === "kolo-1";
    openModal({ title: esc(event.title), subtitle: esc(event.subtitle || "Natjecanje lige"), body: `<div class="event-meta" style="border-top:0;margin-top:0"><span>${icon("calendar")}${formatDate(event.date)}${event.time ? ` · ${esc(event.time)}` : ""}</span><span>${icon("pin")}${esc(event.location || "Lokacija će biti objavljena")}</span><span>${icon("target")}${esc(event.discipline || "Pištolj i revolver")}</span></div><div class="article-content"><p>${esc(event.description || "Detalji natjecanja bit će objavljeni nakon potvrde organizatora.")}</p></div>${isFirstRound ? `<div class="info-note">${icon("check")}<span>Službeni rezultati su uneseni. Pojedinačne ljestvice dostupne su u modulu Riječka liga.</span></div>` : ""}`, footer: `<button class="button button-secondary" data-action="close-modal">Zatvori</button>${isFirstRound ? `<button class="button button-primary" data-route="liga">Pogledaj rezultate</button>` : ""}` });
  }

  function openNewPost() {
    openModal({
      title: "Novi zapis s natjecanja",
      subtitle: "Objavite izvještaj, fotografiju ili obavijest za ligu.",
      wide: true,
      body: `<form id="post-form" class="form-grid"><div class="form-field full"><label for="post-title">Naslov</label><input id="post-title" name="title" required maxlength="100" placeholder="Naslov zapisa"></div><div class="form-field"><label for="post-category">Kategorija</label><select id="post-category" name="category"><option>Zapis s natjecanja</option><option>Vijesti</option><option>Liga</option><option>Blog</option><option>Obavijesti</option></select></div><div class="form-field"><label for="post-round">Poveži s kolom</label><select id="post-round" name="round"><option value="">Bez povezanog kola</option>${Array.from({ length: activeLeague().rounds }, (_, index) => index + 1).map(round => `<option value="${round}">${round}. kolo</option>`).join("")}</select></div><div class="form-field full"><label for="post-image-file">Fotografija s natjecanja</label><input id="post-image-file" name="photo" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG ili WebP · fotografija se automatski smanjuje prije spremanja.</small><div class="post-image-preview" id="post-image-preview" hidden><img alt="Pregled fotografije"></div></div><div class="form-field full"><label for="post-excerpt">Kratki sažetak</label><textarea id="post-excerpt" name="excerpt" required maxlength="240" style="min-height:75px" placeholder="Najvažnije informacije u jednoj ili dvije rečenice"></textarea></div><div class="form-field full"><label for="post-content">Tekst zapisa</label><textarea id="post-content" name="content" required placeholder="Opišite tijek natjecanja, rezultate i posebne trenutke..."></textarea></div></form>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="post-form">${icon("send")} Objavi zapis</button>`
    });
  }

  function openResultForm(shooterId) {
    const shooter = getShooters().find(item => item.id === shooterId) || getShooters()[0];
    const existing = shooter ? resultFor(shooter, state.adminDiscipline, state.adminRound) : null;
    openModal({
      title: existing ? "Uredi rezultat" : "Unesi rezultat",
      subtitle: "Motor automatski računa zbroj, sveukupni poredak i statistiku.",
      body: `<form id="result-form" class="form-grid"><div class="form-field"><label for="result-round">Kolo</label><select id="result-round" name="round">${Array.from({ length: activeLeague().rounds }, (_, index) => index + 1).map(round => `<option value="${round}" ${state.adminRound === String(round) ? "selected" : ""}>${round}. kolo</option>`).join("")}</select></div>${isWagnerLeague() ? `<input id="result-discipline" type="hidden" name="discipline" value="pistol">` : `<div class="form-field"><label for="result-discipline">Disciplina</label><select id="result-discipline" name="discipline"><option value="pistol" ${state.adminDiscipline === "pistol" ? "selected" : ""}>Pištolj</option><option value="revolver" ${state.adminDiscipline === "revolver" ? "selected" : ""}>Revolver</option></select></div>`}<div class="form-field full"><label for="result-shooter">Natjecatelj</label><select id="result-shooter" name="shooter">${getShooters().map(item => `<option value="${item.id}" ${shooter?.id === item.id ? "selected" : ""}>${esc(item.name)} · ${esc(item.club)}</option>`).join("")}</select></div><div class="form-field"><label for="result-precision">Precizna paljba</label><input id="result-precision" name="precision" type="number" inputmode="numeric" min="0" max="${scoreLimit()}" required value="${existing?.precision ?? ""}" placeholder="0 – ${scoreLimit()}"></div><div class="form-field"><label for="result-rapid">Brza paljba</label><input id="result-rapid" name="rapid" type="number" inputmode="numeric" min="0" max="${scoreLimit()}" required value="${existing?.rapid ?? ""}" placeholder="0 – ${scoreLimit()}"></div><div class="form-field full"><div class="result-live-total"><span>Ukupan rezultat</span><strong id="result-total-preview">${existing?.total ?? 0}</strong><small>Precizna + brza paljba · maksimalno ${scoreLimit() * 2}</small></div></div></form>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="result-form">${icon("check")} Spremi i izračunaj</button>`
    });
    updateResultPreview();
  }

  function updateResultPreview() {
    const precision = Number(document.getElementById("result-precision")?.value || 0);
    const rapid = Number(document.getElementById("result-rapid")?.value || 0);
    const preview = document.getElementById("result-total-preview");
    if (preview) preview.textContent = precision + rapid;
  }

  function fillExistingResult() {
    const shooter = getShooters().find(item => item.id === document.getElementById("result-shooter")?.value);
    if (!shooter) return;
    const result = resultFor(shooter, document.getElementById("result-discipline").value, document.getElementById("result-round").value);
    document.getElementById("result-precision").value = result?.precision ?? "";
    document.getElementById("result-rapid").value = result?.rapid ?? "";
    updateResultPreview();
  }

  function openEditShooter(shooterId) {
    const shooter = getShooters(true).find(item => item.id === shooterId);
    if (!shooter) return;
    openModal({
      title: "Uredi profil natjecatelja",
      subtitle: "Rezultati i rang ostaju povezani s istim profilom.",
      body: `<form id="edit-shooter-form" class="form-grid" data-id="${shooter.id}"><div class="form-field full"><label for="edit-shooter-name">Ime i prezime</label><input id="edit-shooter-name" name="name" required maxlength="80" value="${esc(shooter.name)}"></div><div class="form-field full"><label for="edit-shooter-club">Klub</label><select id="edit-shooter-club" name="club">${getActiveClubs().map(club => `<option ${shooter.club === club.name ? "selected" : ""}>${esc(club.name)}</option>`).join("")}</select></div><div class="form-field full"><div class="info-note">${icon("info")}<span>Fotografija se mijenja kroz javni profil natjecatelja. Promjena imena ili kluba ne briše rezultate.</span></div></div></form>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="edit-shooter-form">${icon("check")} Spremi promjene</button>`
    });
  }

  function openNewShooter() {
    openModal({
      title: "Dodaj natjecatelja",
      subtitle: "Profil je odmah vidljiv u odjeljku Natjecatelji.",
      body: `<form id="shooter-form" class="form-grid"><div class="form-field full"><label for="shooter-name">Ime i prezime</label><input id="shooter-name" name="name" required maxlength="80" placeholder="Ime i prezime natjecatelja"></div><div class="form-field full"><label for="shooter-club">Klub</label><select id="shooter-club" name="club">${getActiveClubs().map(club => `<option>${esc(club.name)}</option>`).join("")}</select></div><div class="form-field full"><div class="info-note">${icon("info")}<span>Nakon spremanja možete dodati rezultate po kolima i fotografiju profila.</span></div></div></form>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="shooter-form">${icon("plus")} Dodaj natjecatelja</button>`
    });
  }

  function confirmDeleteResult(shooterId) {
    const shooter = getShooters().find(item => item.id === shooterId);
    if (!shooter) return;
    openModal({
      title: "Obriši rezultat?",
      subtitle: "Motor će odmah ponovno izračunati poredak.",
      body: `<p class="article-content">Rezultat za <strong>${esc(shooter.name)}</strong> · ${state.adminRound}. kolo · ${state.adminDiscipline === "pistol" ? "pištolj" : "revolver"} bit će uklonjen iz prikaza.</p><div class="info-note">${icon("info")}<span>Izvorni PDF ostaje netaknut. Ako je rezultat iz prvog kola, možete ga kasnije ponovno unijeti.</span></div>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-danger" data-action="confirm-delete-result" data-id="${shooter.id}">${icon("trash")} Obriši rezultat</button>`
    });
  }

  function confirmDeleteShooter(shooterId) {
    const shooter = getShooters(true).find(item => item.id === shooterId);
    if (!shooter) return;
    openModal({
      title: "Ukloni natjecatelja?",
      subtitle: esc(shooter.name),
      body: `<p class="article-content">Profil će biti skriven iz lige, ali rezultati ostaju sačuvani. Natjecatelja možete vratiti u bilo kojem trenutku.</p>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-danger" data-action="confirm-delete-shooter" data-id="${shooter.id}">${icon("trash")} Ukloni natjecatelja</button>`
    });
  }

  function printDocument({ title, subtitle, columns, rows, notes = "" }) {
    const cell = value => `<td>${esc(value)}</td>`;
    const html = `<!doctype html><html lang="hr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
      @page { size: A4; margin: 13mm; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #17231f; font-family: Arial, sans-serif; font-size: 10pt; }
      header { display: flex; align-items: center; gap: 15px; padding-bottom: 12px; border-bottom: 2px solid #173c32; margin-bottom: 16px; }
      img { width: 58px; height: 58px; object-fit: cover; border-radius: 50%; }
      h1 { margin: 0 0 4px; font-size: 19pt; }
      h2 { margin: 0; color: #8b6d31; font-size: 11pt; font-weight: 400; }
      .meta { display: flex; justify-content: space-between; gap: 15px; margin: 10px 0 16px; color: #52615a; font-size: 9pt; }
      .metrics { display: flex; gap: 20px; margin: 12px 0 18px; }
      .metrics div { padding: 7px 12px; border: 1px solid #ccd4ce; border-radius: 5px; }
      table { width: 100%; border-collapse: collapse; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; page-break-inside: avoid; }
      th { padding: 7px 8px; background: #e7ede8; border: 1px solid #b9c5bc; font-size: 8pt; text-align: left; text-transform: uppercase; letter-spacing: .4px; }
      td { padding: 7px 8px; border: 1px solid #ccd4ce; font-size: 9pt; }
      tr:nth-child(even) td { background: #f5f7f4; }
      td:first-child { text-align: center; width: 34px; font-weight: 700; }
      td:last-child { font-weight: 700; }
      .notes { margin-top: 18px; padding-top: 10px; border-top: 1px solid #ccd4ce; color: #52615a; font-size: 8.5pt; line-height: 1.55; }
      footer { display: flex; justify-content: space-between; gap: 25px; margin-top: 28px; font-size: 8pt; }
      footer span { flex: 1; padding-top: 8px; border-top: 1px solid #9faea4; text-align: center; }
      @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
    </style></head><body><header><img src="assets/liga-logo.jpeg" alt="RSL"><div><h1>${esc(title)}</h1><h2>${esc(subtitle)}</h2></div></header><div class="meta"><span>Sezona ${esc(activeLeague().season)}</span><span>Ispisano: ${new Intl.DateTimeFormat("hr-HR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date())}</span></div>${notes ? `<div class="metrics">${notes}</div>` : ""}<table><thead><tr>${columns.map(column => `<th>${esc(column)}</th>`).join("")}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell).join("")}</tr>`).join("")}</tbody></table><footer><span>Rukovoditelj natjecanja</span><span>Tehnički delegat</span><span>Glavni sudac</span></footer></body></html>`;
    state.printJob = { title, html };
    openModal({
      title: "Pregled A4 ispisa",
      subtitle: `${title} · ${subtitle}`,
      wide: true,
      body: `<iframe class="a4-preview" title="Pregled dokumenta za ispis" srcdoc="${esc(html)}"></iframe>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Zatvori</button><button class="button button-primary" data-action="print-now">${icon("file")} Ispis / Spremi PDF</button>`
    });
  }

  function startPrint() {
    if (!state.printJob) return;
    const printable = window.open("", "_blank");
    if (!printable) return toast("Preglednik je blokirao prozor za ispis. Dopustite skočne prozore i pokušajte ponovno.");
    printable.document.write(state.printJob.html);
    printable.document.close();
    printable.focus();
    setTimeout(() => printable.print(), 400);
  }

  function printStandings() {
    const labels = { pistol: "Pištolj", revolver: "Revolver", overall: "Sveukupno" };
    printDocument({
      title: activeLeague().fullName,
      subtitle: `${labels[state.discipline]} · ${state.round === "season" ? `poredak sezone — ${activeLeague().bestOf} najboljih kola` : `${state.round}. kolo`}`,
      columns: ["#", "Natjecatelj", "Klub", "Precizna", "Brza", "Ukupno"],
      rows: standings(state.discipline, state.round).map((shooter, index) => [index + 1, shooter.name, shooter.club, shooter.result.precision, shooter.result.rapid, shooter.result.total]),
      notes: `<div><strong>${standings(state.discipline, state.round).length}</strong> natjecatelja</div><div>Najbolji rezultat: <strong>${standings(state.discipline, state.round)[0]?.result.total || "—"}</strong></div>`
    });
  }

  function printMembers() {
    const members = getShooters().filter(shooter => `${shooter.name} ${shooter.club}`.toLowerCase().includes(state.memberQuery.toLowerCase()) && (state.memberClub === "Svi klubovi" || shooter.club === state.memberClub));
    printDocument({
      title: activeLeague().fullName,
      subtitle: state.memberClub === "Svi klubovi" ? "Svi klubovi" : state.memberClub,
      columns: ["#", "Ime i prezime", "Klub", "Discipline", "Rang", "Najbolji zbroj"],
      rows: members.map((shooter, index) => {
        const overall = seasonResult(shooter, "overall");
        const disciplines = ["pistol", "revolver"].filter(key => seasonResult(shooter, key));
        const primary = overall ? "overall" : disciplines[0] || "pistol";
        const best = overall?.total || Math.max(0, ...disciplines.map(key => seasonResult(shooter, key)?.total || 0));
        const rank = disciplines.length ? standings(primary, "season").findIndex(item => item.id === shooter.id) + 1 : "—";
        return [index + 1, shooter.name, shooter.club, disciplines.map(key => key === "pistol" ? "Pištolj" : "Revolver").join(", ") || "—", rank, best || "—"];
      })
    });
  }

  function printAdminRound() {
    const shooters = getShooters().map(shooter => ({ ...shooter, result: resultFor(shooter, state.adminDiscipline, state.adminRound) })).filter(shooter => shooter.result);
    printDocument({
      title: activeLeague().fullName,
      subtitle: `${state.adminRound}. kolo · ${isWagnerLeague() ? "Precizno + brzo" : state.adminDiscipline === "pistol" ? "Pištolj" : "Revolver"}`,
      columns: ["#", "Natjecatelj", "Klub", "Precizna", "Brza", "Ukupno"],
      rows: standings(state.adminDiscipline, state.adminRound).map((shooter, index) => [index + 1, shooter.name, shooter.club, shooter.result.precision, shooter.result.rapid, shooter.result.total]),
      notes: `<div>Uneseno rezultata: <strong>${shooters.length}</strong></div><div>Kolo: <strong>${state.adminRound}</strong></div>`
    });
  }

  function exportData() {
    const payload = {
      application: "RSL",
      version: 2,
      league: activeLeague(),
      exportedAt: new Date().toISOString(),
      results: getResults(),
      customShooters: store.get("shooters", []),
      posts: store.get("posts", []),
      events: store.get("events", []),
      teams: getTeams(),
      documents: getUploadedDocs(),
      photos: Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith("rsl_photo_")).map(key => [key, store.get(key.slice(4), null)]))
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `rsl-podataka-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Sigurnosna kopija je preuzeta.");
  }

  function openNewEvent() {
    openModal({ title: "Dodaj natjecanje", subtitle: "Upišite potvrđene podatke o novom događaju.", body: `<form id="event-form" class="form-grid"><div class="form-field full"><label for="event-title">Naziv</label><input id="event-title" name="title" required placeholder="npr. 2. kolo Riječke lige"></div><div class="form-field"><label for="event-date">Datum</label><input id="event-date" name="date" type="date" required></div><div class="form-field"><label for="event-time">Vrijeme</label><input id="event-time" name="time" type="time"></div><div class="form-field full"><label for="event-location">Lokacija</label><input id="event-location" name="location" placeholder="Streljana ili klub"></div><div class="form-field full"><label for="event-discipline">Disciplina</label><select id="event-discipline" name="discipline"><option>Pištolj i revolver</option><option>Pištolj</option><option>Revolver</option><option>Ostalo</option></select></div><div class="form-field full"><label for="event-description">Opis i upute</label><textarea id="event-description" name="description" placeholder="Raspored, prijave i ostale važne informacije"></textarea></div></form>`, footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="event-form">${icon("calendar")} Spremi natjecanje</button>` });
  }

  function openNewTeam() {
    openModal({ title: "Prijavi ekipu", subtitle: "Ekipni rezultat računa se iz odabranih strijelaca.", body: `<form id="team-form" class="form-grid"><div class="form-field full"><label for="team-name">Naziv ekipe</label><input id="team-name" name="name" required placeholder="npr. Svarog 1"></div><div class="form-field full"><label for="team-club">Klub</label><input id="team-club" name="club" required value="SK Svarog"></div><div class="form-field full"><label for="team-discipline">Disciplina</label><select id="team-discipline" name="discipline"><option value="pistol" ${state.discipline === "pistol" ? "selected" : ""}>Pištolj</option><option value="revolver" ${state.discipline === "revolver" ? "selected" : ""}>Revolver</option><option value="overall" ${state.discipline === "overall" ? "selected" : ""}>Sveukupno</option></select></div><div class="form-field full"><label>Članovi ekipe</label><div style="max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:8px">${getShooters().map(s => `<label style="display:flex;align-items:center;gap:8px;padding:6px;font-weight:400"><input type="checkbox" name="members" value="${s.id}"> ${esc(s.name)} <span class="muted">· ${esc(s.club)}</span></label>`).join("")}</div></div></form>`, footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="team-form">Spremi ekipu</button>` });
  }

  function openDocumentModal() {
    openModal({ title: "Dodaj dokument", subtitle: "Datoteka se sprema samo u ovaj preglednik.", body: `<form id="document-form" class="form-grid"><div class="form-field full"><label for="document-file">Datoteka</label><input id="document-file" name="file" type="file" required accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"></div><div class="form-field full"><label for="document-title">Naziv dokumenta</label><input id="document-title" name="title" required placeholder="Naziv koji će biti prikazan korisnicima lige"></div><div class="form-field full"><label for="document-category">Kategorija</label><select id="document-category" name="category"><option>Rezultati</option><option>Pravila i propisi</option><option>Prijave</option><option>Interni dokumenti</option><option>Ostalo</option></select></div></form>`, footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="document-form">${icon("upload")} Spremi dokument</button>` });
  }

  function findDocument(id) {
    return [...getUploadedDocs(), ...DATA.documents].find(doc => String(doc.id) === String(id));
  }

  async function openDocument(id, download = false) {
    const doc = findDocument(id);
    if (!doc) return toast("Dokument nije pronađen.");
    if (doc.path) {
      const link = document.createElement("a");
      link.href = doc.path;
      link.target = download ? "_self" : "_blank";
      link.rel = "noopener";
      if (download) link.download = doc.filename || "";
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }
    try {
      const file = await idbGet(doc.id);
      if (!file) return toast("Datoteka više nije dostupna u ovom pregledniku.");
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      if (download) link.download = doc.filename || doc.title;
      else link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch { toast("Dokument nije moguće otvoriti."); }
  }

  function idbOpen() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("rsl_files", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("files");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function idbSet(id, file) {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").put(file, id);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbGet(id) {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const request = db.transaction("files", "readonly").objectStore("files").get(id);
      request.onsuccess = () => { db.close(); resolve(request.result); };
      request.onerror = () => reject(request.error);
    });
  }

  async function shareUrl() {
    if (!["localhost", "127.0.0.1"].includes(location.hostname)) return location.href.split("#")[0].split("?")[0];
    try {
      const response = await fetch("wifi-info.json", { cache: "no-store" });
      if (response.ok) return (await response.json()).url;
    } catch {}
    return location.origin;
  }

  async function openShare() {
    const url = await shareUrl();
    openModal({
      title: "RSL na mobitel",
      subtitle: "Skenirajte QR kod kamerom mobitela.",
      body: `<div class="qr-share"><div class="qr-code" id="qr-code" aria-label="QR kod za RSL"></div><strong id="share-url-text">${esc(url)}</strong><p>Mobitel i računalo moraju biti na istoj Wi-Fi mreži. Računalo i RSL server moraju ostati uključeni.</p><div class="info-note">${icon("info")}<span>Ako se stranica ne otvori, provjerite dopušta li VPN ili vatrozid pristup lokalnoj mreži.</span></div></div>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Zatvori</button><button class="button button-primary" data-action="copy-share" data-value="${esc(url)}">${icon("copy")} Kopiraj poveznicu</button>`
    });
    if (window.qrcode) {
      const qr = window.qrcode(0, "M");
      qr.addData(url);
      qr.make();
      document.getElementById("qr-code").innerHTML = qr.createImgTag(5, 12);
    } else document.getElementById("qr-code").textContent = url;
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const input = document.createElement("textarea");
        input.value = text;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
      }
      toast("Poveznica je kopirana.");
    } catch { toast("Poveznicu kopirajte ručno iz prikazanog polja."); }
  }

  async function openInstall() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === "accepted") toast("RSL je dodan na početni zaslon.");
      deferredInstallPrompt = null;
      return;
    }
    openModal({
      title: "Instaliraj RSL",
      subtitle: "Koristite ligu kao aplikaciju s početnog zaslona.",
      body: `<div class="install-guide"><div class="install-step"><span>1</span><div><h3>Android · Chrome</h3><p>Otvorite izbornik s tri točke i odaberite <strong>Instaliraj aplikaciju</strong> ili <strong>Dodaj na početni zaslon</strong>.</p></div></div><div class="install-step"><span>2</span><div><h3>iPhone · Safari</h3><p>Otvorite <strong>Podijeli</strong>, zatim <strong>Dodaj na početni zaslon</strong> i potvrdite s <strong>Dodaj</strong>.</p></div></div><div class="install-step"><span>3</span><div><h3>Rad izvan mreže</h3><p>Nakon prvog učitavanja osnovni sadržaj, rezultati i logotipi dostupni su i bez internetske veze.</p></div></div></div>`,
      footer: `<button class="button button-primary" data-action="close-modal">Razumijem</button>`
    });
  }

  function openOnlinePanel() {
    const online = window.RSL_ONLINE;
    if (!online.enabled()) {
      openModal({
        title: "Poveži Supabase",
        subtitle: "Lokalni rad ostaje dostupan i bez ove povezave.",
        body: `<form id="online-config-form" class="form-grid"><div class="form-field full"><label for="supabase-url">Supabase URL</label><input id="supabase-url" name="url" type="url" required placeholder="https://projekt.supabase.co"></div><div class="form-field full"><label for="supabase-key">Javni anon ključ</label><textarea id="supabase-key" name="key" required placeholder="Supabase anon public key"></textarea></div><div class="form-field full"><div class="info-note">${icon("info")}<span>Koristite samo javni anon ključ. Tajni service_role ključ nikada ne unosite u aplikaciju.</span></div></div></form>`,
        footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" type="submit" form="online-config-form">Spremi i sinkroniziraj</button>`
      });
      return;
    }
    const user = online.currentUser();
    const cache = online.getCache();
    openModal({
      title: "Supabase i sinkronizacija",
      subtitle: online.authenticated() ? (online.isAdmin() ? "Administrator je prijavljen" : "Korisnik nema administratorske ovlasti") : "Projekt je povezan, administrator nije prijavljen",
      body: `<div class="online-status-card"><span class="status status-green">Projekt povezan</span><p>${esc(configuredProjectHost())}</p><small>${cache.lastSync ? `Zadnja sinkronizacija: ${new Intl.DateTimeFormat("hr-HR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(cache.lastSync))}` : "Podaci još nisu sinkronizirani"}</small></div>${online.authenticated() ? `<div class="setting-row"><div><h4>${esc(user?.email || "Administrator")}</h4><p>${online.isAdmin() ? "Online upisi su omogućeni." : "Račun nije u tablici admin_members."}</p></div><button class="button button-secondary button-small" data-action="online-logout">Odjavi</button></div>${online.isAdmin() ? `<div class="online-actions"><button class="button button-secondary" data-action="online-migrate">${icon("upload")} Prenesi lokalne podatke</button></div>` : ""}` : `<form id="online-login-form" class="form-grid"><div class="form-field full"><label for="online-email">E-pošta administratora</label><input id="online-email" name="email" type="email" required autocomplete="email"></div><div class="form-field full"><label for="online-password">Lozinka</label><input id="online-password" name="password" type="password" required autocomplete="current-password"></div></form>`}`,
      footer: `<button class="button button-danger" data-action="online-disconnect">Prekini vezu</button><button class="button button-secondary" data-action="online-sync">${icon("download")} Sinkroniziraj</button>${!online.authenticated() ? `<button class="button button-primary" type="submit" form="online-login-form">Prijavi</button>` : `<button class="button button-primary" data-action="close-modal">Gotovo</button>`}`
    });
  }

  function configuredProjectHost() {
    try { return new URL((window.RSL_ONLINE_CONFIG.supabaseUrl || JSON.parse(localStorage.getItem("rsl_online_config") || "{}").supabaseUrl)).host; } catch { return "Supabase projekt"; }
  }

  async function syncOnline(showPanel = false) {
    try {
      await window.RSL_ONLINE.pull(activeLeagueId());
      if (!showPanel) closeModal();
      render();
      toast("Podaci su sinkronizirani sa Supabaseom.");
    } catch (error) {
      toast(`Sinkronizacija nije uspjela: ${error.message}`);
      if (showPanel) openOnlinePanel();
    }
  }

  async function migrateOnline() {
    openModal({
      title: "Prenesi lokalne podatke?",
      subtitle: "Rezultati se ažuriraju, a lokalni zapisi se dodaju u online bazu.",
      body: `<p class="article-content">Prenijet će se ${getShooters().length} natjecatelja, svi rezultati iz ${playedRounds().length} kola te lokalni zapisi i događaji. Operacija može potrajati ovisno o vezi.</p>`,
      footer: `<button class="button button-secondary" data-action="close-modal">Odustani</button><button class="button button-primary" data-action="confirm-migrate">${icon("upload")} Pokreni prijenos</button>`
    });
  }

  async function confirmMigration() {
    const results = {};
    getShooters().forEach(shooter => {
      playedRounds().forEach(round => {
        ["pistol", "revolver"].forEach(discipline => {
          const result = resultFor(shooter, discipline, round);
          if (!result) return;
          results[round] ||= {};
          results[round][shooter.id] ||= {};
          results[round][shooter.id][discipline] = result;
        });
      });
    });
    try {
      toast("Prijenos podataka je u tijeku...");
      const summary = await window.RSL_ONLINE.migrate({ shooters: getShooters(), results, posts: store.get("posts", []), events: store.get("events", []) }, activeLeagueId());
      await window.RSL_ONLINE.pull(activeLeagueId());
      closeModal(); render();
      toast(`Prijenos završen: ${summary.shooters} profila i ${summary.results} rezultata.`);
    } catch (error) { toast(`Prijenos je prekinut: ${error.message}`); }
  }

  async function pushOnline(action, { admin = true, onSynced } = {}) {
    if (!window.RSL_ONLINE.enabled()) return false;
    if (admin && !window.RSL_ONLINE.isAdmin()) { toast("Spremljeno lokalno. Za online upis prijavite administratora."); return false; }
    if (!admin && !window.RSL_ONLINE.authenticated()) { toast("Spremljeno lokalno. Za online chat prijavite se."); return false; }
    try {
      await action();
      if (onSynced) onSynced();
      await window.RSL_ONLINE.pull(activeLeagueId());
      return true;
    } catch (error) {
      toast(`Lokalno je spremljeno, ali online upis nije uspio: ${error.message}`);
      return false;
    }
  }

  function openSettings() {
    const settings = store.get("settings", { notifications: true, compact: false });
    openModal({ title: "Postavke profila", subtitle: "Bruno K. · Administrator", body: `<div class="profile-settings"><div class="shooter-profile">${avatar("Bruno K.", "avatar-lg")}<div><h3>Bruno K.</h3><p>Riječka streljačka liga</p></div></div><div class="setting-row"><div><h4>Obavijesti aplikacije</h4><p>Prikaži obavijesti lige unutar aplikacije.</p></div><button class="switch ${settings.notifications ? "on" : ""}" data-action="setting" data-value="notifications" aria-label="Uključi obavijesti"></button></div><div class="setting-row"><div><h4>Supabase i sinkronizacija</h4><p>${window.RSL_ONLINE.enabled() ? "Projekt je povezan. Upravljajte prijavom i podacima." : "Povežite bazu za zajednički rad svih članova."}</p></div><button class="button button-secondary button-small" data-action="online-panel">Otvori</button></div><div class="setting-row"><div><h4>Lokalna pohrana</h4><p>Objave, poruke i događaji spremljeni su na ovom uređaju.</p></div><span class="status status-green">Aktivno</span></div></div>`, footer: `<button class="button button-primary" data-action="close-modal">Gotovo</button>` });
  }

  function toggleNotifications(force) {
    const panel = document.getElementById("notification-panel");
    const show = force ?? panel.hidden;
    panel.hidden = !show;
    document.getElementById("notification-button").setAttribute("aria-expanded", String(show));
    if (show) panel.innerHTML = `<div class="popover-heading"><h3>Obavijesti</h3><button data-action="read-notifications">Označi kao pročitano</button></div><div class="notification-item">${icon("trophy")}<div><h4>Rezultati 1. kola su dostupni</h4><p>Pogledajte pojedinačne ljestvice i sveukupni poredak.</p></div></div><div class="notification-item">${icon("file")}<div><h4>Dodana su pravila lige</h4><p>U dokumentima su dostupne upute za sezonu 2026./27.</p></div></div><div class="notification-item">${icon("chat")}<div><h4>Novo u RSL chatu</h4><p>Pridružite se razgovoru o novoj sezoni.</p></div></div>`;
  }

  function globalSearch(query) {
    const container = document.getElementById("search-results");
    const q = query.trim().toLowerCase();
    if (!q) { container.hidden = true; return; }
    const results = [];
    routeOrder.forEach(route => { if (routes[route].label.toLowerCase().includes(q)) results.push({ title: routes[route].label, type: "Stranica", icon: routes[route].icon, route }); });
    getPosts().forEach(post => { if (`${post.title} ${post.excerpt}`.toLowerCase().includes(q)) results.push({ title: post.title, type: "Objava", icon: "news", action: "open-post", id: post.id }); });
    getShooters().forEach(s => { if (`${s.name} ${s.club}`.toLowerCase().includes(q)) results.push({ title: s.name, type: `Strijelac · ${s.club}`, icon: "users", action: "open-shooter", id: s.id }); });
    [...DATA.documents, ...getUploadedDocs()].forEach(doc => { if (doc.title.toLowerCase().includes(q)) results.push({ title: doc.title, type: "Dokument", icon: "file", action: "open-document", id: doc.id }); });
    getEvents().forEach(event => { if (event.title.toLowerCase().includes(q)) results.push({ title: event.title, type: "Natjecanje", icon: "calendar", action: "event-details", id: event.id }); });
    container.innerHTML = results.length ? results.slice(0, 8).map(result => `<button class="search-result" ${result.route ? `data-route="${result.route}"` : `data-action="${result.action}" data-id="${result.id}"`}>${icon(result.icon)}<div><strong>${esc(result.title)}</strong><small>${esc(result.type)}</small></div></button>`).join("") : `<div class="search-empty">Nema rezultata za „${esc(query)}“.</div>`;
    container.hidden = false;
  }

  function toast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `${icon("check")}<span>${esc(message)}</span>`;
    document.getElementById("toast-region").appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function scrollChat() {
    requestAnimationFrame(() => { const messages = document.getElementById("chat-messages"); if (messages) messages.scrollTop = messages.scrollHeight; });
  }

  function closeSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-backdrop").classList.remove("open");
  }

  document.addEventListener("click", async event => {
    const route = event.target.closest("[data-route]");
    if (route) { closeModal(); navigate(route.dataset.route); return; }
    const actionEl = event.target.closest("[data-action]");
    if (!actionEl) {
      if (!event.target.closest(".notification-wrap")) toggleNotifications(false);
      if (!event.target.closest(".global-search-wrap")) document.getElementById("search-results").hidden = true;
      return;
    }
    const action = actionEl.dataset.action;
    const value = actionEl.dataset.value;
    if (action === "close-modal") { if (actionEl.classList.contains("modal-backdrop") && event.target !== actionEl) return; closeModal(); }
    else if (action === "open-post") openPost(actionEl.dataset.id);
    else if (action === "open-shooter") { const shooter = getShooters().find(s => s.id === actionEl.dataset.id); openShooter(actionEl.dataset.id, seasonResult(shooter, "overall") ? "overall" : seasonResult(shooter, "pistol") ? "pistol" : "revolver"); }
    else if (action === "discipline") { state.discipline = value; render(); }
    else if (action === "league-mode") { state.leagueMode = value; render(); }
    else if (action === "stats-discipline") { state.statsDiscipline = value; render(); }
    else if (action === "stats-round") { state.statsRound = value; render(); }
    else if (action === "new-league") openLeagueForm();
    else if (action === "edit-league") openLeagueForm(actionEl.dataset.id);
    else if (action === "switch-league") await switchLeague(value);
    else if (action === "archive-league") {
      const league = getLeagues().find(item => item.id === actionEl.dataset.id);
      if (league) { league.status = "Arhivirano"; saveLeagueMetadata(league); await pushOnline(() => window.RSL_ONLINE.upsertLeague(league)); if (activeLeagueId() === league.id) store.set("active_league", "rsl"); render(); toast("Natjecanje je arhivirano."); }
    }
    else if (action === "admin-tab") { state.adminTab = value; render(); }
    else if (action === "admin-discipline") { state.adminDiscipline = value; render(); }
    else if (action === "agent-parse") parseAgentCommand();
    else if (action === "agent-save") await saveAgentResults();
    else if (action === "agent-listen") startAgentListening();
    else if (action === "new-result") openResultForm();
    else if (action === "edit-result") openResultForm(actionEl.dataset.id);
    else if (action === "delete-result") confirmDeleteResult(actionEl.dataset.id);
    else if (action === "confirm-delete-result") {
      const results = getResults();
      const round = state.adminRound;
      const discipline = state.adminDiscipline;
      if (results[round]?.[actionEl.dataset.id]) {
        if (round === "1") results[round][actionEl.dataset.id][discipline] = null;
        else delete results[round][actionEl.dataset.id][discipline];
        if (!Object.values(results[round][actionEl.dataset.id]).some(Boolean)) delete results[round][actionEl.dataset.id];
        if (!Object.keys(results[round]).length) delete results[round];
        setLeagueResults(results);
        await pushOnline(() => window.RSL_ONLINE.deleteResult(round, actionEl.dataset.id, discipline, activeLeagueId()));
      }
      closeModal(); render(); toast("Rezultat je obrisan i poredak ponovno izračunan.");
    }
    else if (action === "new-shooter") openNewShooter();
    else if (action === "edit-shooter") openEditShooter(actionEl.dataset.id);
    else if (action === "restore-shooter") {
      const shooter = getShooters(true).find(item => item.id === actionEl.dataset.id);
      store.set("deleted_shooters", store.get("deleted_shooters", []).filter(id => id !== actionEl.dataset.id));
      if (shooter) await pushOnline(() => window.RSL_ONLINE.upsertShooter({ ...shooter, isPublic: true }));
      render(); toast("Natjecatelj je ponovno aktivan.");
    }
    else if (action === "delete-shooter") confirmDeleteShooter(actionEl.dataset.id);
    else if (action === "confirm-delete-shooter") {
      const deleted = store.get("deleted_shooters", []);
      if (!deleted.includes(actionEl.dataset.id)) deleted.push(actionEl.dataset.id);
      store.set("deleted_shooters", deleted);
      await pushOnline(() => window.RSL_ONLINE.deleteShooter(actionEl.dataset.id));
      closeModal(); render(); toast("Profil je skriven. Rezultati su sačuvani.");
    }
    else if (action === "print-standings") printStandings();
    else if (action === "print-members") printMembers();
    else if (action === "print-admin") printAdminRound();
    else if (action === "print-now") startPrint();
    else if (action === "export-data") exportData();
    else if (action === "new-team") openNewTeam();
    else if (action === "new-event") openNewEvent();
    else if (action === "event-details") openEvent(actionEl.dataset.id);
    else if (action === "event-filter") { state.eventFilter = value; render(); }
    else if (action === "new-post") openNewPost();
    else if (action === "delete-post") { const id = String(actionEl.dataset.id); store.set("posts", store.get("posts", []).filter(post => String(post.id) !== id)); await pushOnline(() => window.RSL_ONLINE.deletePost(id)); closeModal(); navigate("vijesti"); render(); toast("Zapis je obrisan."); }
    else if (action === "news-filter") { state.newsFilter = value; render(); }
    else if (action === "channel") { state.channel = value; render(); }
    else if (action === "toggle-channels") { if (window.innerWidth <= 560 && !event.target.closest(".status")) document.getElementById("chat-shell").classList.toggle("channels-open"); }
    else if (action === "new-document") openDocumentModal();
    else if (action === "open-document") { document.getElementById("search-results").hidden = true; openDocument(actionEl.dataset.id); }
    else if (action === "download-document") openDocument(actionEl.dataset.id, true);
    else if (action === "location") { state.location = value; render(); }
    else if (action === "filter-club") { state.memberClub = value; state.memberQuery = ""; navigate("natjecatelji"); }
    else if (action === "reset-member-filter") { state.memberClub = "Svi klubovi"; state.memberQuery = ""; render(); }
    else if (action === "profile-discipline") openShooter(actionEl.dataset.id, value);
    else if (action === "upload-photo") document.getElementById("photo-input").click();
    else if (action === "remove-photo") { store.set(`photo_${actionEl.dataset.id}`, null); await pushOnline(() => window.RSL_ONLINE.removeProfilePhoto(actionEl.dataset.id)); openShooter(actionEl.dataset.id, actionEl.dataset.discipline); toast("Fotografija je uklonjena s profila."); }
    else if (action === "share-rsl") openShare();
    else if (action === "install-rsl") openInstall();
    else if (action === "copy-share") copyText(actionEl.dataset.value);
    else if (action === "online-panel") openOnlinePanel();
    else if (action === "online-sync") await syncOnline(true);
    else if (action === "online-logout") { await window.RSL_ONLINE.signOut(); openOnlinePanel(); toast("Administrator je odjavljen."); }
    else if (action === "online-disconnect") { window.RSL_ONLINE.disconnect(); closeModal(); render(); toast("Supabase veza je prekinuta. Lokalni podaci ostaju."); }
    else if (action === "online-migrate") migrateOnline();
    else if (action === "confirm-migrate") await confirmMigration();
    else if (action === "read-notifications") { document.querySelector(".notification-dot").hidden = true; toggleNotifications(false); toast("Obavijesti su označene kao pročitane."); }
    else if (action === "setting") { const settings = store.get("settings", { notifications: true, compact: false }); settings[value] = !settings[value]; store.set("settings", settings); actionEl.classList.toggle("on", settings[value]); }
  });

  document.addEventListener("click", event => {
    const row = event.target.closest("tr[data-shooter], .member-card > button[data-shooter]");
    if (row) openShooter(row.dataset.shooter, row.dataset.discipline || "overall");
  });

  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); const input = document.getElementById("global-search"); input.closest(".global-search-wrap").classList.add("mobile-open"); input.focus(); }
    if (event.key === "Escape") { closeModal(); closeSidebar(); toggleNotifications(false); document.getElementById("search-results").hidden = true; document.querySelector(".global-search-wrap").classList.remove("mobile-open"); }
    if ((event.key === "Enter" || event.key === " ") && event.target.matches("article[data-action], tr[data-shooter]")) { event.preventDefault(); event.target.click(); }
    if (event.target.id === "chat-input" && event.key === "Enter" && !event.shiftKey) { event.preventDefault(); document.getElementById("chat-form").requestSubmit(); }
  });

  document.addEventListener("change", event => {
    if (event.target.id === "round-select") { state.round = event.target.value; render(); }
    if (event.target.id === "member-club") { state.memberClub = event.target.value; render(); }
    if (event.target.id === "stats-round") { state.statsRound = event.target.value; render(); }
    if (event.target.id === "admin-round") { state.adminRound = event.target.value; render(); }
    if (["result-round", "result-shooter", "result-discipline"].includes(event.target.id)) fillExistingResult();
    if (event.target.id === "photo-input") handlePhotoUpload(event.target);
    if (event.target.id === "post-image-file") previewPostImage(event.target);
    if (event.target.id === "document-file") { const file = event.target.files[0]; if (file) document.getElementById("document-title").value = file.name.replace(/\.[^.]+$/, ""); }
  });

  document.addEventListener("input", event => {
    if (["result-precision", "result-rapid"].includes(event.target.id)) updateResultPreview();
    if (event.target.id === "member-search") { state.memberQuery = event.target.value; const pos = event.target.selectionStart; render(); const input = document.getElementById("member-search"); input.focus(); input.setSelectionRange(pos, pos); }
    if (event.target.id === "doc-search") { state.docQuery = event.target.value; const pos = event.target.selectionStart; render(); const input = document.getElementById("doc-search"); input.focus(); input.setSelectionRange(pos, pos); }
  });

  document.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    if (form.id === "online-config-form") {
      const fd = new FormData(form);
      window.RSL_ONLINE.configure(String(fd.get("url")).trim(), String(fd.get("key")));
      await syncOnline(true);
      return;
    }
    if (form.id === "online-login-form") {
      const fd = new FormData(form);
      try {
        const result = await window.RSL_ONLINE.signIn(String(fd.get("email")).trim(), String(fd.get("password")));
        if (result.admin) await syncOnline();
        else { openOnlinePanel(); toast("Račun nema administratorske ovlasti. Dodajte ga u admin_members."); }
      } catch (error) { toast(`Prijava nije uspjela: ${error.message}`); }
      return;
    }
    if (form.id === "chat-form") {
      const input = document.getElementById("chat-input");
      const text = input.value.trim();
      if (!text) return;
      const onlineChannel = state.channel === "liga" ? `league_${activeLeagueId()}` : state.channel;
      const fallback = state.channel === "liga" && activeLeagueId() === "rsl" ? DATA.messages.liga : state.channel === "klub" ? (DATA.messages.klub || []) : [];
      const messages = store.get(`chat_${onlineChannel}`, fallback);
      const message = { author: "Bruno K.", time: new Intl.DateTimeFormat("hr-HR", { hour: "2-digit", minute: "2-digit" }).format(new Date()), text, own: true };
      messages.push(message);
      store.set(`chat_${onlineChannel}`, messages);
      render();
      await pushOnline(() => window.RSL_ONLINE.addMessage(onlineChannel, message, activeLeagueId()), { admin: false, onSynced: () => store.set(`chat_${onlineChannel}`, store.get(`chat_${onlineChannel}`, []).filter(item => !(item.author === message.author && item.time === message.time && item.text === message.text && item.own))) });
      render();
      return;
    }
    if (form.id === "league-form") {
      const fd = new FormData(form);
      const id = form.dataset.id || `league-${slug(fd.get("name"))}-${Date.now()}`;
      const league = { id, name: String(fd.get("name")).trim(), fullName: String(fd.get("fullName")).trim(), type: fd.get("type"), season: String(fd.get("season")).trim(), rounds: Number(fd.get("rounds")), bestOf: Number(fd.get("bestOf")), status: fd.get("status"), format: fd.get("format") || "rsl", custom: id !== "rsl" };
      if (league.rounds < 1 || league.bestOf < 1 || league.bestOf > league.rounds) return toast("Broj najboljih kola mora biti između 1 i ukupnog broja kola.");
      saveLeagueMetadata(league);
      await pushOnline(() => window.RSL_ONLINE.upsertLeague(league));
      store.set("active_league", id);
      closeModal(); render(); toast("Natjecanje je spremljeno i otvoreno.");
      return;
    }
    if (form.id === "result-form") {
      const fd = new FormData(form);
      const round = String(fd.get("round"));
      const discipline = String(fd.get("discipline"));
      const shooterId = String(fd.get("shooter"));
      const precision = Number(fd.get("precision"));
      const rapid = Number(fd.get("rapid"));
      if (![precision, rapid].every(value => Number.isFinite(value) && value >= 0 && value <= scoreLimit())) return toast(`Rezultati moraju biti između 0 i ${scoreLimit()}.`);
      await saveResultEntry({ shooterId, round, discipline, precision, rapid });
      state.adminRound = round;
      state.adminDiscipline = discipline;
      state.round = round;
      state.statsRound = round;
      closeModal(); render(); toast("Rezultat je spremljen. Motor je ažurirao ligu.");
      return;
    }
    if (form.id === "edit-shooter-form") {
      const fd = new FormData(form);
      const id = form.dataset.id;
      const shooter = getShooters(true).find(item => item.id === id);
      if (!shooter) return;
      const name = String(fd.get("name")).trim();
      const club = String(fd.get("club"));
      const overrides = store.get("shooter_overrides", {});
      overrides[id] = { name, club };
      store.set("shooter_overrides", overrides);
      if (shooter.custom) {
        const custom = store.get("shooters", []);
        const index = custom.findIndex(item => item.id === id);
        if (index >= 0) { custom[index].name = name; custom[index].club = club; store.set("shooters", custom); }
      }
      await pushOnline(() => window.RSL_ONLINE.upsertShooter({ ...shooter, name, club, isPublic: !shooter.deleted }));
      closeModal(); render(); toast("Profil natjecatelja je ažuriran.");
      return;
    }
    if (form.id === "shooter-form") {
      const fd = new FormData(form);
      const name = String(fd.get("name")).trim();
      if (!name) return;
      const shooters = store.get("shooters", []);
      const shooter = { id: `${isWagnerLeague() ? "wagner-custom" : "custom"}-${slug(name)}-${Date.now()}`, name, club: fd.get("club"), custom: true, disciplines: { pistol: null, revolver: null } };
      shooters.push(shooter);
      store.set("shooters", shooters);
      await pushOnline(() => window.RSL_ONLINE.upsertShooter(shooter));
      closeModal(); render(); toast("Natjecatelj je dodan i profil je vidljiv svima.");
      return;
    }
    if (form.id === "post-form") {
      const fd = new FormData(form);
      const file = fd.get("photo");
      let customImage = null;
      if (file?.size) {
        try { customImage = await compressImage(file); }
        catch { return toast("Fotografiju nije moguće obraditi. Odaberite drugu sliku."); }
      }
      const posts = store.get("posts", []);
      const post = { id: `post-${Date.now()}`, title: fd.get("title"), category: fd.get("category"), round: fd.get("round"), image: "none", customImage, excerpt: fd.get("excerpt"), content: fd.get("content"), author: "Bruno K.", leagueId: activeLeagueId(), date: new Date().toISOString().slice(0, 10), readTime: Math.max(1, Math.ceil(String(fd.get("content")).split(/\s+/).length / 180)) };
      posts.unshift(post);
      if (!store.set("posts", posts)) return toast("Lokalna pohrana je puna. Preuzmite sigurnosnu kopiju i uklonite starije sadržaje.");
      await pushOnline(async () => {
        const remoteImage = customImage ? await window.RSL_ONLINE.uploadFile("post-images", `${post.id}.jpg`, customImage) : null;
        await window.RSL_ONLINE.addPost({ ...post, customImage: remoteImage }, activeLeagueId());
      }, { onSynced: () => store.set("posts", store.get("posts", []).filter(item => item.id !== post.id)) });
      closeModal(); state.newsFilter = "Sve"; navigate("vijesti"); render(); toast("Zapis s natjecanja je objavljen.");
      return;
    }
    if (form.id === "event-form") {
      const fd = new FormData(form);
      const events = store.get("events", []);
      const event = { id: `event-${Date.now()}`, title: fd.get("title"), subtitle: "Kalendar lige", date: fd.get("date"), time: fd.get("time"), location: fd.get("location"), discipline: fd.get("discipline"), description: fd.get("description"), status: "Nadolazeće", leagueId: activeLeagueId() };
      events.push(event);
      store.set("events", events);
      await pushOnline(() => window.RSL_ONLINE.addEvent(event, activeLeagueId()), { onSynced: () => store.set("events", store.get("events", []).filter(item => item.id !== event.id)) });
      closeModal(); navigate("natjecanja"); render(); toast("Natjecanje je dodano u kalendar.");
    }
    if (form.id === "team-form") {
      const fd = new FormData(form);
      const members = fd.getAll("members");
      if (!members.length) return toast("Odaberite barem jednog člana ekipe.");
      const teams = getTeams();
      teams.push({ id: `team-${Date.now()}`, name: fd.get("name"), club: fd.get("club"), discipline: fd.get("discipline"), members });
      setTeams(teams); state.discipline = fd.get("discipline"); closeModal(); render(); toast("Ekipa je prijavljena.");
    }
    if (form.id === "document-form") {
      const fd = new FormData(form);
      const file = fd.get("file");
      if (!file?.size) return;
      const id = `document-${Date.now()}`;
      try {
        await idbSet(id, file);
        const docs = store.get("documents", []);
        const doc = { id, title: fd.get("title"), category: fd.get("category"), type: file.name.split(".").pop().toUpperCase(), size: file.size > 1048576 ? `${(file.size / 1048576).toFixed(1)} MB` : `${Math.ceil(file.size / 1024)} KB`, filename: file.name, uploaded: true, leagueId: activeLeagueId() };
        docs.unshift(doc);
        store.set("documents", docs);
        await pushOnline(async () => {
          const path = await window.RSL_ONLINE.uploadDocument(id, file);
          await window.RSL_ONLINE.addDocument({ ...doc, path }, activeLeagueId());
        }, { onSynced: () => store.set("documents", store.get("documents", []).filter(item => item.id !== id)) });
        closeModal(); render(); toast("Dokument je spremljen u preglednik.");
      } catch { toast("Datoteku nije moguće spremiti."); }
    }
  });

  document.getElementById("global-search").addEventListener("input", event => globalSearch(event.target.value));
  document.getElementById("global-search").addEventListener("focus", event => { if (window.innerWidth <= 780) event.target.closest(".global-search-wrap").classList.add("mobile-open"); globalSearch(event.target.value); });
  document.getElementById("notification-button").addEventListener("click", event => { event.stopPropagation(); toggleNotifications(); });
  document.getElementById("quick-create").addEventListener("click", openNewPost);
  document.getElementById("share-rsl").addEventListener("click", openShare);
  document.getElementById("install-rsl").addEventListener("click", openInstall);
  document.getElementById("profile-button").addEventListener("click", openSettings);
  document.getElementById("mobile-menu").addEventListener("click", () => { document.getElementById("sidebar").classList.add("open"); document.getElementById("sidebar-backdrop").classList.add("open"); });
  document.getElementById("sidebar-backdrop").addEventListener("click", closeSidebar);
  window.addEventListener("hashchange", render);

  window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); deferredInstallPrompt = event; });
  window.addEventListener("appinstalled", () => { deferredInstallPrompt = null; toast("RSL je instaliran na početni zaslon."); });
  if (window.RSL_ONLINE.enabled()) {
    window.RSL_ONLINE.pull(activeLeagueId()).then(render).catch(() => {});
    setInterval(async () => {
      if (!window.RSL_ONLINE.enabled() || document.hidden) return;
      const cache = onlineCache();
      const before = JSON.stringify([cache.shooters, cache.results, cache.leagueResults, cache.posts, cache.events, cache.messages, cache.documents, cache.leagues]);
      try {
        await window.RSL_ONLINE.pull(activeLeagueId());
        const updated = onlineCache();
        const after = JSON.stringify([updated.shooters, updated.results, updated.leagueResults, updated.posts, updated.events, updated.messages, updated.documents, updated.leagues]);
        if (before !== after) render();
      } catch {}
    }, 30000);
  }
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
  render();
})();
