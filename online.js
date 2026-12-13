(() => {
  "use strict";

  const SESSION_KEY = "rsl_online_session";
  const CACHE_KEY = "rsl_online_cache";
  const CONFIG_KEY = "rsl_online_config";
  const fileConfig = window.RSL_ONLINE_CONFIG || {};
  const savedConfig = read(CONFIG_KEY, {});
  let config = { supabaseUrl: savedConfig.supabaseUrl || fileConfig.supabaseUrl || "", anonKey: savedConfig.anonKey || fileConfig.anonKey || "" };
  let session = read(SESSION_KEY, null);
  let admin = read("rsl_online_admin", false);
  let cache = read(CACHE_KEY, emptyCache());

  function read(key, fallback) {
    try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; } catch { return fallback; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  function emptyCache() {
    return { shooters: [], results: {}, posts: [], events: [], messages: {}, documents: [], leagues: [], lastSync: null };
  }

  function enabled() {
    return Boolean(config.supabaseUrl && config.anonKey);
  }

  function authenticated() {
    return Boolean(session?.access_token);
  }

  function isAdmin() {
    return authenticated() && admin;
  }

  function currentUser() {
    return session?.user || null;
  }

  function getCache() {
    return cache;
  }

  const CLUB_IDS = { "SK Svarog": "svarog", "GSK Rijeka": "gsk", "SK Protector": "protector", "SK Rijeka": "rijeka", "SK Rječina": "rjecina" };
  const CLUB_NAMES = Object.fromEntries(Object.entries(CLUB_IDS).map(([name, id]) => [id, name]));
  const clubId = name => CLUB_IDS[name] || window.WAGNER_DATA?.clubs.find(club => club.name === name)?.id || name;
  const clubName = id => CLUB_NAMES[id] || window.WAGNER_DATA?.clubs.find(club => club.id === id)?.name || id;

  function publicFile(bucket, path) {
    if (!path) return null;
    if (/^https?:\/\//.test(path)) return path;
    return `${config.supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
  }

  async function request(path, options = {}, retry = true) {
    if (!enabled()) throw new Error("Supabase nije konfiguriran.");
    const headers = {
      apikey: config.anonKey,
      Authorization: `Bearer ${session?.access_token || config.anonKey}`,
      ...(options.contentType ? { "Content-Type": options.contentType } : options.body && !(options.body instanceof Blob) ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    };
    const response = await fetch(`${config.supabaseUrl}${path}`, { method: options.method || "GET", headers, body: options.body ? (options.body instanceof Blob || typeof options.body === "string" ? options.body : JSON.stringify(options.body)) : undefined });
    if (response.status === 401 && retry && session?.refresh_token) {
      await refreshSession();
      return request(path, options, false);
    }
    const text = await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
    if (!response.ok) throw new Error(data?.message || data?.error_description || data?.error || `Supabase greška ${response.status}.`);
    return data;
  }

  async function authRequest(path, body) {
    if (!enabled()) throw new Error("Najprije unesite Supabase podatke.");
    const response = await fetch(`${config.supabaseUrl}${path}`, {
      method: "POST",
      headers: { apikey: config.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error_description || data.error || "Prijava nije uspjela.");
    return data;
  }

  async function signIn(email, password) {
    session = await authRequest("/auth/v1/token?grant_type=password", { email, password });
    write(SESSION_KEY, session);
    const rows = await request(`/rest/v1/admin_members?select=user_id&user_id=eq.${encodeURIComponent(session.user.id)}`);
    admin = Array.isArray(rows) && rows.length > 0;
    write("rsl_online_admin", admin);
    return { user: session.user, admin };
  }

  async function refreshSession() {
    if (!session?.refresh_token) throw new Error("Sesija je istekla. Prijavite se ponovno.");
    session = await authRequest("/auth/v1/token?grant_type=refresh_token", { refresh_token: session.refresh_token });
    write(SESSION_KEY, session);
  }

  async function signOut() {
    try { if (authenticated()) await request("/auth/v1/logout", { method: "POST" }); } catch {}
    session = null;
    admin = false;
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem("rsl_online_admin");
  }

  function configure(supabaseUrl, anonKey) {
    config = { supabaseUrl: supabaseUrl.replace(/\/$/, ""), anonKey: anonKey.trim() };
    write(CONFIG_KEY, config);
  }

  function disconnect() {
    config = { supabaseUrl: "", anonKey: "" };
    session = null;
    admin = false;
    cache = emptyCache();
    localStorage.removeItem(CONFIG_KEY);
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem("rsl_online_admin");
  }

  async function pull(leagueId = "rsl") {
    const [shooterRows, resultRows, postRows, eventRows, messageRows, documentRows, leagueRows] = await Promise.all([
      request("/rest/v1/shooters?select=id,name,club_id,photo_url,is_public&is_public=eq.true&order=name.asc"),
      request(`/rest/v1/results?select=shooter_id,round_id,discipline,precision,rapid,total&league_id=eq.${encodeURIComponent(leagueId)}`),
      request(`/rest/v1/posts?select=id,title,category,round_id,excerpt,content,image_path,author_name,published_at&order=published_at.desc&league_id=eq.${encodeURIComponent(leagueId)}`),
      request(`/rest/v1/events?select=id,title,subtitle,event_date,event_time,location,discipline,description,status&order=event_date.desc&league_id=eq.${encodeURIComponent(leagueId)}`),
      request(`/rest/v1/messages?select=id,channel,author_id,author_name,body,created_at&order=created_at.asc&or=(league_id.eq.${encodeURIComponent(leagueId)},channel.eq.klub)`),
      request(`/rest/v1/documents?select=id,title,category,file_path,file_type,size_label,created_at&order=created_at.desc&league_id=eq.${encodeURIComponent(leagueId)}`),
      request("/rest/v1/leagues?select=id,name,full_name,type,season,rounds,best_of,status,format")
    ]);
    const results = {};
    resultRows.forEach(row => {
      results[row.round_id] ||= {};
      results[row.round_id][row.shooter_id] ||= {};
      results[row.round_id][row.shooter_id][row.discipline] = { precision: row.precision, rapid: row.rapid, total: row.total };
    });
    const messages = {};
    messageRows.forEach(row => {
      messages[row.channel] ||= [];
      messages[row.channel].push({ id: row.id, author: row.author_name, authorId: row.author_id, time: new Intl.DateTimeFormat("hr-HR", { hour: "2-digit", minute: "2-digit" }).format(new Date(row.created_at)), text: row.body, own: session?.user?.id === row.author_id });
    });
    cache = {
      shooters: shooterRows.map(row => ({ id: row.id, name: row.name, club: clubName(row.club_id), photoUrl: publicFile("profile-photos", row.photo_url), remote: true, disciplines: { pistol: null, revolver: null } })),
      results,
      leagueResults: { ...cache.leagueResults, [leagueId]: results },
      posts: postRows.map(row => ({ id: row.id, title: row.title, category: row.category, round: row.round_id, excerpt: row.excerpt, content: row.content, customImage: publicFile("post-images", row.image_path), image: "none", author: row.author_name, date: row.published_at.slice(0, 10), readTime: Math.max(1, Math.ceil(row.content.split(/\s+/).length / 180)), remote: true })),
      events: eventRows.map(row => ({ id: row.id, title: row.title, subtitle: row.subtitle, date: row.event_date || "", time: row.event_time || "", location: row.location, discipline: row.discipline, description: row.description, status: row.status, remote: true })),
      messages,
      documents: documentRows.map(row => ({ id: row.id, title: row.title, category: row.category, path: publicFile("documents", row.file_path), type: row.file_type, size: row.size_label, date: row.created_at?.slice(0, 10), remote: true })),
      leagues: leagueRows.map(row => ({ id: row.id, name: row.name, fullName: row.full_name, type: row.type, season: row.season, rounds: row.rounds, bestOf: row.best_of, status: row.status, format: row.format || "rsl" })),
      lastSync: new Date().toISOString()
    };
    write(CACHE_KEY, cache);
    return cache;
  }

  async function upsertResult(round, shooterId, discipline, result, leagueId = "rsl") {
    return request("/rest/v1/results?on_conflict=shooter_id,league_id,round_id,discipline", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: { shooter_id: shooterId, league_id: leagueId, round_id: Number(round), discipline, precision: result.precision, rapid: result.rapid }
    });
  }

  async function deleteResult(round, shooterId, discipline, leagueId = "rsl") {
    return request(`/rest/v1/results?shooter_id=eq.${encodeURIComponent(shooterId)}&league_id=eq.${encodeURIComponent(leagueId)}&round_id=eq.${Number(round)}&discipline=eq.${discipline}`, { method: "DELETE" });
  }

  async function upsertLeague(league) {
    return request("/rest/v1/leagues?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: { id: league.id, name: league.name, full_name: league.fullName, type: league.type, season: league.season, rounds: league.rounds, best_of: league.bestOf, status: league.status, format: league.format || "rsl" }
    });
  }

  async function upsertShooter(shooter) {
    return request("/rest/v1/shooters?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: { id: shooter.id, name: shooter.name, club_id: clubId(shooter.club), is_public: shooter.isPublic ?? true }
    });
  }

  async function deleteShooter(id) {
    return request(`/rest/v1/shooters?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: { is_public: false } });
  }

  async function addPost(post, leagueId = "rsl") {
    return request("/rest/v1/posts", {
      method: "POST",
      body: { title: post.title, category: post.category, league_id: leagueId, round_id: post.round ? Number(post.round) : null, excerpt: post.excerpt, content: post.content, image_path: post.customImage || null, author_id: currentUser().id, author_name: post.author }
    });
  }

  async function deletePost(id) {
    return request(`/rest/v1/posts?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  async function addEvent(event, leagueId = "rsl") {
    return request("/rest/v1/events", {
      method: "POST",
      body: { title: event.title, subtitle: event.subtitle, league_id: leagueId, event_date: event.date || null, event_time: event.time || null, location: event.location, discipline: event.discipline, description: event.description, status: event.status, created_by: currentUser().id }
    });
  }

  async function addMessage(channel, message, leagueId = "rsl") {
    return request("/rest/v1/messages", {
      method: "POST",
      body: { channel, league_id: channel === "klub" ? "rsl" : leagueId, author_id: currentUser().id, author_name: message.author, body: message.text }
    });
  }

  async function addDocument(doc, leagueId = "rsl") {
    return request("/rest/v1/documents", {
      method: "POST",
      body: { title: doc.title, category: doc.category, league_id: leagueId, file_path: doc.path, file_type: doc.type, size_label: doc.size, created_by: currentUser().id }
    });
  }

  async function uploadFile(bucket, path, dataUrl) {
    const blob = await (await fetch(dataUrl)).blob();
    await request(`/storage/v1/object/${bucket}/${path}`, { method: "POST", contentType: "image/jpeg", body: blob });
    return publicFile(bucket, path);
  }

  async function uploadProfilePhoto(shooterId, dataUrl) {
    const path = `${shooterId}-${Date.now()}.jpg`;
    const url = await uploadFile("profile-photos", path, dataUrl);
    await request(`/rest/v1/shooters?id=eq.${encodeURIComponent(shooterId)}`, { method: "PATCH", body: { photo_url: path } });
    return url;
  }

  async function removeProfilePhoto(shooterId) {
    return request(`/rest/v1/shooters?id=eq.${encodeURIComponent(shooterId)}`, { method: "PATCH", body: { photo_url: null } });
  }

  async function uploadDocument(id, file) {
    const path = `${id}-${file.name}`;
    const blob = file.slice(0, file.size, file.type || "application/octet-stream");
    await request(`/storage/v1/object/documents/${path}`, { method: "POST", contentType: blob.type, body: blob });
    return path;
  }

  async function migrate({ shooters, results, posts, events }, leagueId = "rsl") {
    const summary = { shooters: 0, results: 0, posts: 0, events: 0 };
    for (const shooter of shooters) {
      await upsertShooter(shooter);
      summary.shooters++;
    }
    for (const [round, roundResults] of Object.entries(results)) {
      for (const [shooterId, disciplines] of Object.entries(roundResults)) {
        for (const discipline of ["pistol", "revolver"]) {
          const result = disciplines[discipline];
          if (!result) continue;
          await upsertResult(round, shooterId, discipline, result, leagueId);
          summary.results++;
        }
      }
    }
    for (const post of posts) {
      const remotePost = { ...post };
      if (remotePost.customImage?.startsWith("data:image")) remotePost.customImage = await uploadFile("post-images", `post-${Date.now()}-${summary.posts}.jpg`, remotePost.customImage);
      await addPost(remotePost, leagueId);
      summary.posts++;
    }
    for (const event of events) {
      await addEvent(event, leagueId);
      summary.events++;
    }
    return summary;
  }

  window.RSL_ONLINE = {
    enabled, authenticated, isAdmin, currentUser, getCache, signIn, signOut, refreshSession, configure, disconnect, pull,
    upsertResult, deleteResult, upsertLeague, upsertShooter, deleteShooter, addPost, deletePost, addEvent, addMessage, addDocument,
    uploadFile, uploadProfilePhoto, removeProfilePhoto, uploadDocument, migrate, publicFile
  };
})();
