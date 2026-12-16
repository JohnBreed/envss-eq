/* ENVSS equipment landing app (eq.envss.com.au). Zero-build, no dependencies.
   SECURITY MODEL: signed-out visitors only ever see the public ENVSS landing card. No equipment query is made, no GPS is requested
   and no asset details are rendered until a Supabase Auth session for an @envss.com.au Google account exists. */
(function () {
  "use strict";
  var C = window.EQ_CONFIG || {};
  var APP = document.getElementById("app"), WHO = document.getElementById("who");
  var AUTH_KEY = "envss-eq-auth-v1", PKCE_KEY = "envss-eq-pkce-v1", TARGET_KEY = "envss-eq-target-v1";
  var QUEUE_KEY = "envss-eq-queue-v1", JOBS_KEY = "envss-eq-jobs-v1", CACHE_KEY = "envss-eq-cache-v1";
  var OFFICE_EMAIL = "admin@envss.com.au", OFFICE_PHONE = "(08) 9355 4010", OFFICE_TEL = "tel:+61893554010";
  var SITE = "https://www.environmentalsiteservices.com.au/";

  /* ---------- public landing: prefix -> ESS service page (NO equipment data) ---------- */
  var PUB = {
    DUST: { t: "Environmental & Dust Monitoring", u: SITE + "dust-monitoring/" },
    NOISE: { t: "Environmental Noise Monitoring", u: SITE + "environmental-noise/environmental-noise-monitoring/" },
    VIB: { t: "Vibration Monitoring", u: SITE + "vibration-monitoring/" },
    ENV: { t: "Environmental Monitoring", u: SITE + "environmental-monitoring/" },
    WX: { t: "Weather & Air Quality Monitoring", u: SITE + "air-quality-monitoring/weather-stations/" },
    GW: { t: "Groundwater Monitoring", u: SITE + "water-monitoring/groundwater-monitoring/" },
    AIR: { t: "Occupational Hygiene & Air Sampling", u: SITE + "occupational-hygiene/airborne-contaminants/air-sampling-equipment/" },
    ONOISE: { t: "Occupational Noise Monitoring", u: SITE + "occupational-noise/noise-monitoring-equipment/" },
    OH: { t: "Occupational Hygiene", u: SITE + "occupational-hygiene/" },
    HIRE: { t: "Environmental & Occupational Hygiene Equipment", u: SITE + "environmental-and-occupational-hygiene-equipment-rental/" },
    ESS: { t: "Environmental Site Services", u: SITE }
  };
  var PUB_MAP = {
    DST: "DUST", NSE: "NOISE", MIC: "NOISE", VIB: "VIB",
    STN: "ENV", LOG: "ENV", MDM: "ENV", BAT: "ENV", SOL: "ENV", REG: "ENV",
    SNS: "WX", GWM: "GW", PMP: "AIR", CHG: "AIR", ROT: "AIR", CYC: "AIR",
    DOS: "ONOISE", SLM: "ONOISE", HYG: "OH", THM: "OH", CAL: "HIRE", GEN: "HIRE",
    VEH: "ESS", CMP: "ESS", PHN: "ESS"
  };
  function publicService(prefix) { return PUB[PUB_MAP[prefix] || "ESS"]; }

  /* ---------- staff action menus (signed-in only) ---------- */
  var MON = ["mobilisation", "commissioned", "predeploy", "send_cal", "repair", "demob", "howto", "status_check"];
  var MENU = { PMP: ["send_cal", "repair", "status_check", "fieldapp"], ROT: ["maint_cal", "status_check", "fieldapp"],
    DST: MON, NSE: MON, VIB: MON,
    VEH: ["veh_job_departure", "veh_relocate", "veh_needs_service", "veh_fuel"] };
  var DEFAULT_MENU = ["fault_service", "status_check"];
  var ACT = {
    send_cal: { ev: "send_for_calibration", label: "Send for calibration", note: "Note (optional)", photos: [] },
    repair: { ev: "needs_repair", label: "Needs repair / at service", note: "What is wrong? (optional)", photos: [{ k: "fault", l: "Photo of fault (optional)" }] },
    status_check: { ev: "status_check", label: "Status check (still here, OK)", note: "Note (optional)", photos: [], quick: true },
    maint_cal: { ev: "needs_maintenance_or_cal", label: "Needs maintenance / calibration", note: "What is wrong? (optional)", photos: [] },
    mobilisation: { ev: "mobilisation", label: "Mobilisation (office sign-out / hire start)", job: true, note: "Note (optional)", photos: [] },
    commissioned: { ev: "commissioned_on_site", label: "Commissioned on site (GPS + photo)", job: true, note: "Note (optional)", photos: [{ k: "site", l: "Photo of unit on site", req: true }] },
    predeploy: { ev: "predeployment_check", label: "Pre-deployment / cal check", note: "Note (optional)", photos: [] },
    demob: { ev: "demobilisation", label: "Demobilisation / return to office", job: true, note: "Note (optional)", photos: [] },
    howto: { ev: null, label: "How-to guide", link: "howto" },
    fieldapp: { ev: null, label: "Open in Field App", link: "fieldapp" },
    veh_job_departure: { ev: "veh_job_departure", label: "Going to a job", job: true, jobReq: true, photos: [] },
    veh_relocate: { ev: "veh_relocate", label: "Relocating vehicle", note: "Where to? (optional)", photos: [] },
    veh_needs_service: { ev: "veh_needs_service", label: "Needs service", note: "What is wrong? (optional)", photos: [{ k: "issue", l: "Photo (optional)" }] },
    veh_fuel: { ev: "veh_fuel", label: "Putting fuel in", photos: [{ k: "odometer", l: "1. Photo of dashboard odometer", req: true }, { k: "receipt", l: "2. Photo of fuel receipt", req: true }] },
    fault_service: { ev: "fault_service", label: "Log fault / service", note: "What is wrong? (optional)", photos: [{ k: "fault", l: "Photo (optional)" }] }
  };

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  function awst(iso) { try { return new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Perth", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) + " AWST"; } catch (e) { return iso || ""; } }
  function dateAu(d) { try { return new Date(d + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return d; } }
  function b64url(bytes) { var s = ""; bytes.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }

  /* ---------- asset code parsing ---------- */
  var CODE_RE = /ENVSS-([A-Z]{3})-([A-Z0-9][A-Z0-9-]*)/i;
  function parseCode(raw) {
    var s = String(raw || ""); try { s = decodeURIComponent(s); } catch (e) {}
    var m = s.match(CODE_RE); if (!m) return null;
    var prefix = m[1].toUpperCase(), serial = m[2].toUpperCase();
    return { code: "ENVSS-" + prefix + "-" + serial, prefix: prefix, serial: serial };
  }

  /* ---------- auth (Supabase Google OAuth, PKCE; session persisted in localStorage) ---------- */
  function sbHeaders(extra, token) {
    var h = { apikey: C.supabaseAnonKey, Authorization: "Bearer " + (token || C.supabaseAnonKey) };
    for (var k in extra) h[k] = extra[k]; return h;
  }
  function staffEmail(e) { return /@envss\.com\.au$/i.test(String(e || "")); }
  function getSession() { return lsGet(AUTH_KEY, null); }
  function validSession(s) { return !!(s && s.access_token && s.refresh_token && s.user && staffEmail(s.user.email)); }
  function userFrom(u) { var m = (u && u.user_metadata) || {}; return { id: u.id, email: String(u.email || m.email || "").toLowerCase(), name: m.full_name || m.name || "" }; }
  function acceptSession(j) {
    var u = j.user || (getSession() || {}).user; if (!u) throw new Error("no user in session");
    var user = u.id && u.email !== undefined && !u.user_metadata ? u : userFrom(u);
    if (!staffEmail(user.email)) { lsDel(AUTH_KEY); var err = new Error("not-staff"); err.notStaff = true; throw err; }
    var now = Math.floor(Date.now() / 1000);
    var s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Number(j.expires_at) || (now + (Number(j.expires_in) || 3600)), user: user };
    lsSet(AUTH_KEY, s); return s;
  }
  var refreshing = null;
  function refresh() {
    if (refreshing) return refreshing;
    var s = getSession(); if (!s || !s.refresh_token) return Promise.reject(new Error("no session"));
    refreshing = fetch(C.supabaseUrl + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: sbHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ refresh_token: s.refresh_token }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.access_token) { var e = new Error(j.error_description || j.msg || ("refresh " + r.status)); e.status = r.status; throw e; } return acceptSession({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at, expires_in: j.expires_in, user: s.user }); }); })
      .then(function (x) { refreshing = null; return x; }, function (e) { refreshing = null; if (e.status === 400 || e.status === 401) lsDel(AUTH_KEY); throw e; });
    return refreshing;
  }
  function token() {
    var s = getSession(); if (!validSession(s)) return Promise.reject(new Error("signed out"));
    if (s.expires_at * 1000 > Date.now() + 60000) return Promise.resolve(s.access_token);
    if (!navigator.onLine) return Promise.resolve(s.access_token);
    return refresh().then(function (x) { return x.access_token; });
  }
  function startSignIn() {
    var t = currentTarget(); if (t) lsSet(TARGET_KEY, { code: t.code, at: Date.now() });
    var verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)).then(function (d) {
      lsSet(PKCE_KEY, { verifier: verifier, at: Date.now() });
      var q = new URLSearchParams({ provider: "google", redirect_to: location.origin + "/", code_challenge: b64url(new Uint8Array(d)), code_challenge_method: "s256", hd: C.allowedDomain || "envss.com.au", prompt: "select_account" });
      location.assign(C.supabaseUrl + "/auth/v1/authorize?" + q.toString());
    });
  }
  function signOut() {
    var s = getSession();
    if (s && s.access_token) fetch(C.supabaseUrl + "/auth/v1/logout?scope=local", { method: "POST", headers: sbHeaders({}, s.access_token) }).catch(function () {});
    lsDel(AUTH_KEY); lsDel(CACHE_KEY); stopGps(); boot();
  }
  /* returns a promise: handles ?code=<pkce> (not an ENVSS asset code) or #access_token implicit return */
  function handleAuthReturn() {
    var q = new URLSearchParams(location.search), code = q.get("code");
    var hash = new URLSearchParams(location.hash.replace(/^#/, ""));
    var errDesc = q.get("error_description") || hash.get("error_description");
    if (errDesc) { cleanUrl(); return Promise.resolve({ error: errDesc }); }
    var step;
    if (code && !CODE_RE.test(code)) {
      var pk = lsGet(PKCE_KEY, null); lsDel(PKCE_KEY);
      if (!pk || !pk.verifier) { cleanUrl(); return Promise.resolve({ error: "That sign-in was started in a different browser or tab. Please try again." }); }
      step = fetch(C.supabaseUrl + "/auth/v1/token?grant_type=pkce", { method: "POST", headers: sbHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ auth_code: code, code_verifier: pk.verifier }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.access_token) throw new Error(j.error_description || j.msg || ("token " + r.status)); return j; }); });
    } else if (hash.get("access_token") && hash.get("refresh_token")) {
      step = fetch(C.supabaseUrl + "/auth/v1/user", { headers: sbHeaders({}, hash.get("access_token")) }).then(function (r) { return r.json().then(function (u) { if (!r.ok) throw new Error("user " + r.status); return { access_token: hash.get("access_token"), refresh_token: hash.get("refresh_token"), expires_at: hash.get("expires_at"), expires_in: hash.get("expires_in"), user: u }; }); });
    } else return Promise.resolve(null);
    return step.then(function (j) { acceptSession(j); return { ok: true }; }, function (e) {
      if (e && e.notStaff) return { error: "That Google account is not an @envss.com.au account. Please sign in with your ENVSS account." };
      return { error: "Sign-in failed: " + (e && e.message || e) };
    }).then(function (res) { cleanUrl(); return res; });
  }
  function cleanUrl() { try { history.replaceState(null, "", location.pathname); } catch (e) {} }

  /* "Home" in the banner: signed-in staff only; goes to the signed-in home page ("/"), leaving any stock take / pump overview sub-view. */
  function setHomeLink(on) { var a = document.getElementById("homelink"); if (a) a.hidden = !on; }

  /* ---------- routing ---------- */
  var urlTarget = null;
  function currentTarget() { return urlTarget; }
  function targetFromUrl() {
    var q = new URLSearchParams(location.search);
    return parseCode(q.get("a")) || (CODE_RE.test(q.get("code") || "") ? parseCode(q.get("code")) : null) || parseCode(location.pathname.replace(/^\/+|\/+$/g, ""));
  }
  function go(raw) {
    var t = parseCode(raw); if (!t) return false;
    openSecs = {};
    urlTarget = t; try { history.pushState(null, "", "/" + t.code); } catch (e) {} renderStaff(); return true;
  }

  /* ---------- PUBLIC VIEW: no equipment data, no Supabase equipment queries ---------- */
  function renderPublic(note, hasTarget) {
    stopGps(); WHO.textContent = ""; setHomeLink(false);
    var svc = publicService(urlTarget ? urlTarget.prefix : "");
    var h = "";
    if (note) h += '<div class="msg m-warn">' + esc(note) + "</div>";
    h += '<div class="card"><h2 style="margin:0 0 6px">Environmental Site Services (ENVSS)</h2>' +
      '<p style="margin:0 0 10px;color:#5b6b78">Environmental and occupational hygiene monitoring, based in Perth, Western Australia. Dust, noise, vibration, air quality, groundwater and airborne contaminant monitoring and sampling.</p>';
    if (hasTarget) h += '<div class="msg m-info">This tag is on ENVSS equipment. If you have found it, or have a question about equipment on site, please contact our office.</div>';
    h += '<a class="btn" href="' + esc(svc.u) + '" rel="noopener">Learn about ' + esc(svc.t) + "</a>";
    if (svc.u !== SITE) h += '<a class="btn sec" href="' + SITE + '" rel="noopener">Environmental Site Services website</a>';
    h += "</div>";
    h += '<div class="card"><b>ENVSS office</b>' +
      '<div class="row"><span>Email</span><span><a href="mailto:' + OFFICE_EMAIL + '">' + OFFICE_EMAIL + "</a></span></div>" +
      '<div class="row"><span>Phone</span><span><a href="' + OFFICE_TEL + '">' + OFFICE_PHONE + "</a></span></div></div>";
    h += '<div class="card" style="background:transparent;border:0;padding:0"><button class="sec" id="signin">Staff sign in with Google (@envss.com.au)</button></div>';
    APP.innerHTML = h;
    document.getElementById("signin").onclick = startSignIn;
  }

  /* ---------- GPS (staff view only) ---------- */
  var gps = { status: "pending", lat: null, lng: null, acc: null, ts: null }, gpsWatch = null;
  function startGps() {
    if (gpsWatch !== null) return;
    if (!navigator.geolocation) { gps.status = "unavailable"; return; }
    gpsWatch = navigator.geolocation.watchPosition(function (p) {
      gps = { status: "ok", lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, ts: new Date(p.timestamp).toISOString() }; paintGps();
    }, function (e) {
      if (gps.status !== "ok") gps.status = e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable"; paintGps();
    }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
  }
  function stopGps() { if (gpsWatch !== null && navigator.geolocation) navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; gps = { status: "pending", lat: null, lng: null, acc: null, ts: null }; }
  function paintGps() {
    var el = document.getElementById("gps"); if (!el) return;
    el.textContent = gps.status === "ok" ? "GPS ready (±" + Math.round(gps.acc) + " m)" : gps.status === "pending" ? "Getting GPS…" : "GPS " + gps.status + " (the scan will still be saved, without a location)";
  }
  /* waits up to ms for a GPS answer; never changes gps.status itself (the watch keeps running and can still deliver a fix later) */
  function gpsNow(ms) {
    return new Promise(function (res) {
      if (gps.status !== "pending") return res();
      var n = 0, lim = Math.ceil((ms || 5000) / 250), t = setInterval(function () { n++; if (gps.status !== "pending" || n >= lim) { clearInterval(t); res(); } }, 250);
    });
  }
  function gpsFields(st) { var ok = gps.status === "ok"; return { gps_status: st || gps.status, lat: ok ? gps.lat : null, lng: ok ? gps.lng : null, gps_accuracy_m: ok ? gps.acc : null, gps_fix_at: ok ? gps.ts : null }; }

  /* ---------- STAFF VIEW ---------- */
  var cur = { target: null, asset: null, pump: null, last: null, hist: [], info: null, regMissing: false, offline: false, open: null, photos: {}, busy: false };
  var HIST_COLS = "event_type,scanned_at,scanned_by_name,scanned_by_email,gps_status,lat,lng,gps_accuracy_m,job_number,note";
  function histPath(code) { return "/rest/v1/equipment_scan_events?asset_code=eq." + encodeURIComponent(code) + "&select=" + HIST_COLS + "&event_type=neq.stock_take&order=scanned_at.desc,id.desc&limit=10"; }   /* stock takes are reviewed per session */
  /* pumps: every non-stock-take scan of this pump (up to 500, newest first) so the latest scan AT THE OFFICE can be picked by GPS */
  function officePath(code) { return "/rest/v1/equipment_scan_events?asset_code=eq." + encodeURIComponent(code) + "&select=" + HIST_COLS + "&event_type=neq.stock_take&order=scanned_at.desc,id.desc&limit=500"; }
  /* "What it's used for": first row whose item_match regex fits the item name (lowest sort_order), else the category default */
  function pickInfo(rows, asset) {
    var name = (asset && asset.item_name) || "", def = null;
    rows = (rows || []).filter(function (r) { return r && r.used_for; });
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r.item_match) { if (!def) def = r; continue; }
      try { if (new RegExp(r.item_match, "i").test(name)) return r; } catch (e) {}
    }
    return def;
  }
  function api(path, opt, retried) {
    return token().then(function (tk) {
      opt = opt || {}; opt.headers = sbHeaders(opt.headers || {}, tk);
      return fetch(C.supabaseUrl + path, opt);
    }).then(function (r) {
      if (r.status === 401 && !retried && navigator.onLine) { return refresh().then(function () { return api(path, opt, true); }); }
      return r;
    });
  }
  function getRows(path) {
    return api(path).then(function (r) {
      if (r.status === 404 || r.status === 400) return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error(j.message || "missing"); e.missing = true; e.code = j.code; throw e; });
      if (r.status === 401 || r.status === 403) { var e = new Error("auth " + r.status); e.auth = true; throw e; }
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }
  function loadAsset(t) {
    var c = lsGet(CACHE_KEY, {}), out = { asset: null, pump: null, last: null, hist: [], info: null, regMissing: false, offline: false };
    var jobs = [];
    jobs.push(getRows("/rest/v1/equipment_assets?asset_code=eq." + encodeURIComponent(t.code) + "&select=*&limit=1").then(function (r) { out.asset = r[0] || null; }, function (e) { if (e.missing) out.regMissing = true; else throw e; }));
    jobs.push(getRows(histPath(t.code)).then(function (r) { out.hist = r || []; out.last = out.hist[0] || null; }, function (e) { if (!e.missing) throw e; }));
    return Promise.all(jobs).then(function () {
      var cat = (out.asset && out.asset.category) || t.prefix;
      return getRows("/rest/v1/equipment_type_info?category=eq." + encodeURIComponent(cat) + "&select=title,item_match,used_for,typical_methods,notes,sort_order&order=sort_order.asc").then(function (r) { out.info = pickInfo(r, out.asset); }, function () { out.info = null; });
    }).then(function () {
      if (t.prefix !== "PMP") return;
      var q = out.asset && out.asset.podio_item_id ? "podio_item_id=eq." + out.asset.podio_item_id : "serial=eq." + encodeURIComponent(t.serial);
      return getRows("/rest/v1/v_field_pumps?" + q + "&select=*&limit=1").then(function (r) { out.pump = r[0] || null; }, function (e) { if (!e.missing) throw e; });
    }).then(function () {
      if (t.prefix !== "PMP") return;
      return loadPumpHistory(t, out);
    }).then(function () { c[t.code] = { at: Date.now(), d: out }; lsSet(CACHE_KEY, c); return out; }, function (e) {
      if (e.auth) throw e;
      if (c[t.code]) { var o = c[t.code].d; o.offline = true; o.cachedAt = c[t.code].at; return o; }
      out.offline = true; out.error = String(e.message || e); return out;
    });
  }
  function jobChips() { return (lsGet(JOBS_KEY, []) || []).slice(0, 8); }
  function rememberJob(j) { if (!j) return; var a = jobChips().filter(function (x) { return x !== j; }); a.unshift(j); lsSet(JOBS_KEY, a.slice(0, 8)); }
  function calBadge(d) {
    if (!d) return "";
    var days = Math.floor((new Date(d + "T00:00:00") - new Date()) / 864e5);
    var cls = days < 0 ? "b-bad" : days <= 30 ? "b-warn" : "b-ok";
    return ' <span class="badge ' + cls + '">' + (days < 0 ? "OVERDUE " + (-days) + " d" : days + " d left") + "</span>";
  }
  function row(k, v) { return v === null || v === undefined || v === "" ? "" : '<div class="row"><span>' + esc(k) + "</span><span>" + v + "</span></div>"; }
  function menuFor(t) { return MENU[t.prefix] || DEFAULT_MENU; }

  function renderStaff(msg) {
    var s = getSession(); WHO.innerHTML = esc(s.user.name || s.user.email) + ' · <a href="#" id="so" style="color:#fff">sign out</a>';
    setHomeLink(true);
    document.getElementById("so").onclick = function (e) { e.preventDefault(); signOut(); };
    startGps(); flushQueue(); stSync();
    var t = urlTarget;
    if (!t && wantsStockTake()) return renderStockTake(msg);
    openSecs = {};   /* fresh page open: every section starts collapsed */
    if (!t && wantsPumps()) return renderPumpOverview();
    if (!t) return renderStaffHome(msg);
    cur = { target: t, asset: null, pump: null, last: null, regMissing: false, offline: false, open: null, photos: {}, busy: false };
    APP.innerHTML = '<div class="card">Loading ' + esc(t.code) + "…</div>";
    loadAsset(t).then(function (o) { for (var k in o) cur[k] = o[k]; paintStaff(msg); autoScan(t); stockTakeOnOpen(t); }, function (e) {
      if (e.auth) { lsDel(AUTH_KEY); lsDel(CACHE_KEY); renderPublic("Your session has ended. Please sign in again.", true); } else { paintStaff(msg); autoScan(t); stockTakeOnOpen(t); }
    });
  }
  function stockTakeOnOpen(t) {
    if (!stActive()) return;
    stPaintBanner(null);
    stockTakeRecord(t, "scan").then(function (res) { if (res.status === "counted") lsSet(ST_FLASH_KEY, { code: t.code, sid: res.session.id }); if (cur.target && cur.target.code === t.code) stPaintBanner(res); }, function (e) { if (cur.target && cur.target.code === t.code) stPaintBanner({ status: "error", error: e.message || e }); });
  }
  function paintStaff(msg) {
    var t = cur.target, a = cur.asset, p = cur.pump, l = cur.last, h = "";
    if (stActive()) h += '<div id="stholder">' + stBannerHtml(null) + "</div>";
    if (msg) h += '<div class="msg m-ok">' + esc(msg) + "</div>";
    if (cur.offline) h += '<div class="msg m-warn">Offline or unreachable' + (cur.cachedAt ? " — showing details saved on this phone from " + esc(awst(cur.cachedAt)) : "") + ". Scans are saved and will sync when you are back online.</div>";
    if (cur.regMissing) h += '<div class="msg m-warn">The equipment register is not set up yet (database migration pending). Scans can still be logged.</div>';
    h += '<div class="card"><div class="code">' + esc(t.code) + "</div>";
    if (a) {
      h += row("Item", esc(a.item_name)) + row("Type", esc(a.category)) + row("Serial", esc(a.serial || t.serial)) + row("Owner", esc(a.owner));
      var lc = a.lifecycle_status; if (lc) h += row("Lifecycle", '<span class="badge ' + (lc === "Active" ? "b-ok" : "b-bad") + '">' + esc(lc) + "</span>" + (a.lifecycle_detail && lc !== "Active" ? " " + esc(a.lifecycle_detail) : ""));
      h += row("Podio status", esc(a.podio_status));
    } else if (!cur.regMissing && !cur.offline) h += '<div class="msg m-warn" style="margin-top:8px">This code is not in the equipment register yet. Scans are still logged against the code.</div>';
    else h += row("Serial / ID", esc(t.serial));
    if (p) h += row("Make / model", esc([p.make, p.model].filter(Boolean).join(" "))) + row("Calibration", esc(p.status)) + row("Cal due", p.calibration_due ? esc(dateAu(p.calibration_due)) + calBadge(p.calibration_due) : "") + row("Condition", esc(p.condition));
    h += "</div>";
    h += '<div id="staleholder"></div>';   /* pump staleness flag (display only) */
    h += infoHtml();
    if (t.prefix === "PMP") h += '<div id="phist">' + pumpHistHtml() + "</div>";
    h += '<div id="seen">' + seenHtml() + "</div>";
    h += '<div class="gps" id="gps" style="margin:0 0 10px"></div><div id="panel"></div><div class="grid" id="menu">';
    menuFor(t).forEach(function (id) { h += '<button data-act="' + id + '">' + esc(ACT[id].label) + "</button>"; });
    h += '<button class="sec" data-home="1">' + (stActive() ? "Back to stock take / next item" : "Scan another item") + "</button></div>";
    var q = lsGet(QUEUE_KEY, []); if (q.length) h += '<div class="msg m-info">' + q.length + " scan(s) waiting to sync.</div>";
    APP.innerHTML = h; paintGps(); bindMenu(); restoreOpen();
    stalePaintAsset(t);
  }
  var GPS_WHY = { denied: "No location (location permission denied)", unavailable: "No location (GPS unavailable)", timeout: "No location (no GPS fix in time)", pending: "Location pending…" };
  function whoOf(e) { return e.scanned_by_name || e.scanned_by_email || "Unknown"; }
  function evLabel(t) { return t === "scan" ? "Scanned / opened" : String(t || "").replace(/_/g, " "); }
  /* Known-site tagging (display only). Distance from the recorded point to each configured site (haversine);
     the nearest site within its radius wins. GPS accuracy is not added to or taken from the radius: the 75 m rule
     is applied to the recorded point, and the reported accuracy is still shown so a poor fix can be judged. */
  function distM(la1, ln1, la2, ln2) {
    var R = 6371008.8, r = Math.PI / 180, dla = (la2 - la1) * r, dln = (ln2 - ln1) * r;
    var h = Math.sin(dla / 2) * Math.sin(dla / 2) + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dln / 2) * Math.sin(dln / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function siteOf(e) {
    var la = Number(e.lat), ln = Number(e.lng), best = null, bd = Infinity;
    if (e.lat == null || e.lng == null || !isFinite(la) || !isFinite(ln)) return null;
    (Array.isArray(C.knownSites) ? C.knownSites : []).forEach(function (s) {
      var sla = Number(s && s.lat), sln = Number(s && s.lng), rad = Number(s && s.radiusM != null ? s.radiusM : C.siteRadiusM);
      if (!s || !s.name || !isFinite(sla) || !isFinite(sln) || !isFinite(rad) || rad <= 0) return;
      var d = distM(la, ln, sla, sln);
      if (d <= rad && d < bd) { best = s; bd = d; }
    });
    return best;
  }
  function whereOf(e) {
    var la = Number(e.lat), ln = Number(e.lng);
    if (e.lat != null && e.lng != null && isFinite(la) && isFinite(ln)) {
      var site = siteOf(e), acc = e.gps_accuracy_m != null ? " (±" + Math.round(e.gps_accuracy_m) + " m)" : "";
      return '<a href="https://www.google.com/maps/search/?api=1&amp;query=' + la + "," + ln + '" target="_blank" rel="noopener"' + (site ? ' title="' + la.toFixed(5) + ", " + ln.toFixed(5) + '"' : "") + ">" + (site ? "Tagged in at " + esc(site.name) : la.toFixed(5) + ", " + ln.toFixed(5)) + "</a>" + acc;
    }
    return '<span style="color:#5b6b78">' + esc(GPS_WHY[e.gps_status] || "No location") + "</span>";
  }
  function seenHtml() {
    var l = cur.last, hist = cur.hist || [], h = secOpen("lastseen", "Last seen", l ? esc(awst(l.scanned_at)) : "No scans yet");
    if (!l) h += '<div style="color:#5b6b78">No scans recorded yet.</div>';
    else h += row("When", esc(awst(l.scanned_at))) + row("Who", esc(whoOf(l))) + row("Action", esc(evLabel(l.event_type))) + row("Where", whereOf(l)) + row("Last scanned on Job", esc(l.job_number)) + row("Note", esc(l.note));
    h += "</div></details>";
    if (hist.length) {
      h += secOpen("history", "Recent scans", hist.length + (hist.length === 1 ? " scan" : " scans")) + '<ol class="hist">';
      hist.slice(0, 10).forEach(function (e) { h += "<li><div><b>" + esc(whoOf(e)) + "</b> · " + esc(awst(e.scanned_at)) + '</div><div class="hm">' + esc(evLabel(e.event_type)) + (e.job_number ? " · Job " + esc(e.job_number) : "") + " · " + whereOf(e) + "</div></li>"; });
      h += "</ol></details>";
    }
    return h;
  }
  function repaintSeen() {
    var el = document.getElementById("seen"); if (!el) return; noteOpen(); el.innerHTML = seenHtml();
    var ph = document.getElementById("phist"); if (ph && cur.target && cur.target.prefix === "PMP") ph.innerHTML = pumpHistHtml();
    restoreOpen();
  }
  /* ---------- collapsible sections: every detail block starts collapsed on each fresh page open ----------
     Open/closed state lives only in memory for this page view (never stored), and survives in-page repaints
     (late GPS, save) so a section the user opened does not snap shut. */
  var openSecs = {};
  function secOpen(id, title, hint) {
    return '<details class="card sec" id="' + id + '"><summary><span class="st">' + esc(title) + "</span>" + (hint ? '<span class="sh">' + hint + "</span>" : "") + '<span class="chev" aria-hidden="true"></span></summary><div class="sb">';
  }
  function noteOpen() { document.querySelectorAll("details.sec").forEach(function (d) { if (d.open) openSecs[d.id] = true; else delete openSecs[d.id]; }); }
  function restoreOpen() {
    document.querySelectorAll("details.sec").forEach(function (d) {
      d.open = !!openSecs[d.id];
      if (!d.getAttribute("data-wired")) { d.setAttribute("data-wired", "1"); d.addEventListener("toggle", function () { if (d.open) openSecs[d.id] = true; else delete openSecs[d.id]; }); }
    });
  }
  function infoHtml() {
    var i = cur.info; if (!i || !i.used_for) return "";
    var h = secOpen("usedfor", "What it's used for", i.title ? esc(i.title) : "") + (i.title ? '<div class="it">' + esc(i.title) + "</div>" : "") + '<p class="iu">' + esc(i.used_for) + "</p>";
    if (i.typical_methods) h += '<div class="hm"><b>Typical methods:</b> ' + esc(i.typical_methods) + "</div>";
    if (i.notes) h += '<div class="hm" style="margin-top:4px"><b>Notes:</b> ' + esc(i.notes) + "</div>";
    return h + "</div></details>";
  }


  /* ---------- pump history (PMP pages only): latest scan at the office + Field App usage with flow rates ----------
     READ ONLY: only GET requests. Nothing here writes scans, statuses, Field App records or stock take rows. */
  /* "At the office" = the scan's GPS is tagged to the known site "office" (10 Bermondsey St, West Leederville, 75 m),
     using the same known-site rule as the scan log / Last seen display (config.js knownSites). Stock take rows never count. */
  function officeSite() {
    var ks = Array.isArray(C.knownSites) ? C.knownSites : [];
    for (var i = 0; i < ks.length; i++) if (ks[i] && /office/i.test(String(ks[i].name || ""))) return ks[i];
    return null;
  }
  function atOffice(e) {
    if (!e || e.event_type === "stock_take" || e.lat == null || e.lng == null) return false;
    var site = siteOf(e);
    return !!(site && /office/i.test(String(site.name || "")));
  }
  /* Field App flow check, same rule as field.html flowCheck(): end flow vs this sample's own start (set) flow;
     tolerance +/-10% for inhalable dust (INH), +/-5% otherwise. No start flow -> compared with the method default, soft note only. */
  var METHOD_FLOW = { INH: [2.0, 10], WLD: [2.0, 10], RES: [2.2, 5], SIL: [2.2, 5], DP: [2.0, 5], ASB: [1.0, 5] };
  function numOrNull(v) { if (v === null || v === undefined || String(v).trim() === "") return null; var n = Number(v); return isFinite(n) ? n : null; }
  function flowEval(u) {
    var code = String(u.contaminant || "").toUpperCase(), mf = METHOD_FLOW[code];
    var tol = code === "INH" || code === "WLD" ? 10 : 5, start = numOrNull(u.start_flow), end = numOrNull(u.end_flow);
    if (start != null && start !== 0) {
      if (end == null) return { kind: "noend", tol: tol, set: start };
      var pct = (end - start) / Math.abs(start) * 100;
      return { kind: Math.abs(pct) <= tol + 1e-9 ? "ok" : "miss", tol: tol, set: start, pct: pct };
    }
    if (end != null && mf) return { kind: "nostart", tol: mf[1], set: mf[0], pct: (end - mf[0]) / mf[0] * 100 };
    return { kind: "none" };
  }
  var TRAIN_SEL = "id,event_id,shift_date:payload->>shiftDate,start_at:payload->>startAt,end_at:payload->>endAt,start_flow:payload->>startFlow," +
    "end_flow:payload->>endFlow,end_flow_basis:payload->>endFlowBasis,status:payload->>status,train_kind:payload->>trainKind,contaminant:payload->>contaminantId," +
    "head:payload->>headId,sample_no:payload->>sampleNo,location:payload->>location,reject_code:payload->>rejectCode,reject_reason:payload->>rejectReason," +
    "not_used_reason:payload->>notUsedReason,voided:payload->>voided,pump:payload->>pumpSerial";
  function loadPumpHistory(t, out) {
    out.office = null; out.usage = null; out.usageErr = false;
    var serial = String((out.asset && out.asset.serial) || t.serial || "").trim().toUpperCase();
    var jobs = [];
    jobs.push(getRows(officePath(t.code)).then(function (r) {
      out.officeScans = r || [];
      out.office = out.officeScans.filter(atOffice)[0] || null;
    }, function () { out.officeScans = null; }));
    var trains = getRows("/rest/v1/envss_trains?select=" + encodeURIComponent(TRAIN_SEL) + "&payload->>pumpSerial=eq." + encodeURIComponent(serial) + "&limit=2000").then(function (rows) {
      return (rows || []).filter(function (u) { return String(u.pump || "").trim().toUpperCase() === serial; });
    });
    jobs.push(trains.then(function (mine) {
      var ids = mine.map(function (u) { return u.id; });
      var evIds = []; mine.forEach(function (u) { if (u.event_id && evIds.indexOf(u.event_id) < 0) evIds.push(u.event_id); });
      var inList = function (a) { return "(" + a.map(function (x) { return '"' + String(x).replace(/"/g, "") + '"'; }).join(",") + ")"; };
      var del = ids.length ? getRows("/rest/v1/envss_deletions?select=id&id=in." + encodeURIComponent(inList(ids))) : Promise.resolve([]);
      var evs = evIds.length ? getRows("/rest/v1/envss_events?select=" + encodeURIComponent("id,code:payload->>code,ref:payload->>podioReference") + "&id=in." + encodeURIComponent(inList(evIds))) : Promise.resolve([]);
      return Promise.all([del.catch(function () { return []; }), evs.catch(function () { return []; })]).then(function (rr) {
        var gone = {}; (rr[0] || []).forEach(function (d) { gone[d.id] = true; });
        var ev = {}; (rr[1] || []).forEach(function (e) { ev[e.id] = e; });
        out.usage = mine.filter(function (u) { return !gone[u.id] && String(u.voided) !== "true"; }).map(function (u) {
          var e = ev[u.event_id] || {}; u.job = e.code || ""; u.jobref = e.ref || ""; return u;
        }).sort(function (a, b) {
          var ka = (a.shift_date || "") + " " + (a.start_at || ""), kb = (b.shift_date || "") + " " + (b.start_at || "");
          return ka < kb ? 1 : ka > kb ? -1 : 0;   /* newest first */
        });
      });
    }, function () { out.usageErr = true; }));
    return Promise.all(jobs);
  }
  function timeAu(iso) { try { return new Date(iso).toLocaleTimeString("en-AU", { timeZone: "Australia/Perth", hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
  function flowTxt(v) { var n = numOrNull(v); return n == null ? "\u2013" : String(v).trim(); }
  var KIND_LABEL = { airborne_personal: "Personal", airborne_static: "Static", fibre_static: "Asbestos static", airborne_passive: "Passive" };
  var STATUS_LABEL = { ended: "", prepped: "Prepped, not run yet", rejected: "Rejected", not_used: "Not used", fault: "Fault", running: "Running" };
  function pumpHistHtml() {
    var o = cur.office, scans = cur.officeScans, use = cur.usage, h;
    var uses = use || [], checked = uses.filter(function (u) { return flowEval(u).kind === "ok" || flowEval(u).kind === "miss"; });
    var misses = checked.filter(function (u) { return flowEval(u).kind === "miss"; });
    var hint = (uses.length ? uses.length + (uses.length === 1 ? " use" : " uses") : "No uses") + (misses.length ? ' \u00b7 <span class="bad">' + misses.length + " flow miss" + (misses.length === 1 ? "" : "es") + "</span>" : "");
    h = secOpen("pumphist", "Pump history: office scan & Field App flow", hint);
    /* 1. office scan */
    h += '<div class="sub" id="officescan"><b>Most recent scan at the office</b>';
    if (scans === null) h += '<div class="hm">Scan log unavailable.</div>';
    else if (o) h += row("When", esc(awst(o.scanned_at))) + row("Who", esc(whoOf(o))) + row("Action", esc(evLabel(o.event_type))) + row("Where", whereOf(o));
    else {
      h += '<div class="hm">No scan tagged in at the office' + (officeSite() ? ' (GPS within ' + (officeSite().radiusM != null ? officeSite().radiusM : (C.siteRadiusM || 75)) + ' m of ' + esc(officeSite().address || 'the office') + ')' : '') + ' recorded yet.</div>';
      var l = cur.last || (scans && scans[0]) || null; if (l) h += '<div class="hm" style="margin-top:4px">Latest scan anywhere: ' + esc(awst(l.scanned_at)) + " by " + esc(whoOf(l)) + " \u00b7 " + whereOf(l) + "</div>";
    }
    h += "</div>";
    /* 2. field app usage */
    h += '<div class="sub" id="fielduse"><b>Field App usage and flow rates</b>';
    if (cur.usageErr) h += '<div class="hm">Field App records could not be loaded.</div>';
    else if (!uses.length) h += '<div class="hm">No Field App samples recorded against this pump.</div>';
    else {
      h += '<div class="hm" style="margin:4px 0 6px">' + checked.length + " run" + (checked.length === 1 ? "" : "s") + " with start and end flow" +
        (checked.length ? ", " + misses.length + " outside tolerance" : "") + ". End flow is checked against the start (set) flow: \u00b110% for inhalable dust and welding fume, \u00b15% otherwise.</div>";
      h += '<div class="tw"><table class="ft"><thead><tr><th>Date</th><th>Start<br>L/min</th><th>End<br>L/min</th><th>Change</th><th>Result</th></tr></thead><tbody>';
      uses.forEach(function (u) {
        var f = flowEval(u), res, cls = "";
        if (f.kind === "ok") { res = "OK"; cls = "ok"; }
        else if (f.kind === "miss") { res = "Flow miss (\u00b1" + f.tol + "%)"; cls = "miss"; }
        else if (f.kind === "noend") res = "No end flow";
        else if (f.kind === "nostart") res = "No start flow" + (f.pct != null ? " (end " + (f.pct > 0 ? "+" : "") + f.pct.toFixed(1) + "% vs method " + f.set + ")" : "");
        else res = "\u2013";
        var st = STATUS_LABEL[u.status] !== undefined ? STATUS_LABEL[u.status] : String(u.status || "").replace(/_/g, " ");
        if (u.reject_code) st = (st ? st + " \u00b7 " : "") + String(u.reject_code).replace(/_/g, " ");
        var meta = [KIND_LABEL[u.train_kind] || String(u.train_kind || "").replace(/_/g, " "), u.contaminant, u.head ? "head " + u.head : "", u.job ? "Job " + u.job : "", st,
          u.end_flow_basis === "typed_equal" || u.end_flow_basis === "confirmed_equal" ? "end flow entered as same as start" : ""].filter(Boolean).join(" \u00b7 ");
        var times = u.start_at ? timeAu(u.start_at) + (u.end_at ? "\u2013" + timeAu(u.end_at) : "") : "";
        h += '<tr class="' + cls + '"><td>' + esc(u.shift_date ? dateAu(u.shift_date) : "") + (times ? '<div class="hm">' + esc(times) + "</div>" : "") + '</td><td>' + esc(flowTxt(u.start_flow)) + "</td><td>" + esc(flowTxt(u.end_flow)) + "</td><td>" +
          (f.pct != null && f.kind !== "nostart" ? (f.pct > 0 ? "+" : "") + f.pct.toFixed(1) + "%" : "\u2013") + '</td><td>' + esc(res) + "</td></tr>" +
          '<tr class="meta ' + cls + '"><td colspan="5">' + esc(meta) + (u.location && String(u.location).trim() ? " \u00b7 " + esc(String(u.location).trim()) : "") + "</td></tr>";
      });
      h += "</tbody></table></div>";
    }
    h += "</div>";
    return h + "</div></details>";
  }

  /* ---------- automatic scan audit: one 'scan' row per user per asset per 5 minutes ---------- */
  var SCAN_KEY = "envss-eq-autoscan-v1", SCAN_WINDOW_MS = 5 * 60000, GPS_FOLLOWUP_MS = 15000;
  function scanClientId(uid, code, bucket) {
    /* same user + asset + 5-minute bucket -> same id, so the unique client_id index turns a duplicate into a harmless 409 */
    if (!(window.crypto && crypto.subtle && window.TextEncoder)) return Promise.resolve(uuid());
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode("envss-eq-scan|" + uid + "|" + code + "|" + bucket)).then(function (d) {
      var b = new Uint8Array(d).slice(0, 16); b[6] = (b[6] & 0x0f) | 0x50; b[8] = (b[8] & 0x3f) | 0x80;
      var x = Array.prototype.map.call(b, function (v) { return ("0" + v.toString(16)).slice(-2); }).join("");
      return x.slice(0, 8) + "-" + x.slice(8, 12) + "-" + x.slice(12, 16) + "-" + x.slice(16, 20) + "-" + x.slice(20);
    }, function () { return uuid(); });
  }
  function queuedIndex(clientId) { var q = lsGet(QUEUE_KEY, []); for (var i = 0; i < q.length; i++) if (q[i].ev && q[i].ev.client_id === clientId) return i; return -1; }
  function refreshSeen(t, pendingEv) {
    return getRows(histPath(t.code)).then(function (r) {
      if (!cur.target || cur.target.code !== t.code) return;
      cur.hist = r || []; cur.last = cur.hist[0] || null; repaintSeen();
    }, function () {
      if (!pendingEv || !cur.target || cur.target.code !== t.code) return;
      cur.hist = [pendingEv].concat(cur.hist || []).slice(0, 10); cur.last = pendingEv; repaintSeen();
    });
  }
  function autoScan(t) {
    var s = getSession(); if (!t || !validSession(s)) return Promise.resolve();
    var seen = lsGet(SCAN_KEY, {}), now = Date.now();
    for (var k in seen) if (!seen[k] || now - seen[k].at > SCAN_WINDOW_MS) delete seen[k];
    if (seen[t.code]) { lsSet(SCAN_KEY, seen); return Promise.resolve(); }
    seen[t.code] = { at: now }; lsSet(SCAN_KEY, seen);
    var clientId, ev;
    return scanClientId(s.user.id, t.code, Math.floor(now / SCAN_WINDOW_MS)).then(function (id) { clientId = id; return gpsNow(3000); }).then(function () {
      var g = gpsFields(), a = cur.target && cur.target.code === t.code ? cur.asset : null;
      ev = { client_id: clientId, asset_code: t.code, asset_prefix: t.prefix, serial: (a && a.serial) || t.serial,
        event_type: "scan", scanned_at: new Date(now).toISOString(), scanned_by_user_id: s.user.id, scanned_by_name: s.user.name || null, scanned_by_email: s.user.email,
        gps_status: g.gps_status, lat: g.lat, lng: g.lng, gps_accuracy_m: g.gps_accuracy_m, gps_fix_at: g.gps_fix_at,
        job_number: null, note: null, source: "eq_landing", photo_urls: [],
        payload: { ua: navigator.userAgent, tz_offset_min: new Date().getTimezoneOffset(), app: "envss-eq/2", registry_hit: !!a, auto: true } };
      var q = lsGet(QUEUE_KEY, []); q.push({ ev: ev, photos: {} }); lsSet(QUEUE_KEY, q);
      return flushQueue();
    }).then(function () {
      refreshSeen(t, ev);
      if (ev.gps_status === "pending") return followGps(t, ev, now);
    }).catch(function (e) { try { console.warn("envss-eq auto-scan:", e && e.message); } catch (x) {} });
  }
  /* GPS was still warming up when the scan was saved: add the location when the fix arrives (or record why there is none) */
  function followGps(t, ev, started) {
    return new Promise(function (res) {
      var iv = setInterval(function () {
        if (gps.status === "pending" && Date.now() - started < GPS_FOLLOWUP_MS) return;
        clearInterval(iv); res();
      }, 500);
    }).then(function () {
      var g = gpsFields(gps.status === "pending" ? "timeout" : gps.status);
      g.payload = Object.assign({}, ev.payload, { gps_followup: true, gps_followup_s: Math.round((Date.now() - started) / 1000) });
      var i = queuedIndex(ev.client_id);
      if (i >= 0) { var q = lsGet(QUEUE_KEY, []); Object.assign(q[i].ev, g); lsSet(QUEUE_KEY, q); return flushQueue(); }
      return api("/rest/v1/equipment_scan_events?client_id=eq." + encodeURIComponent(ev.client_id) + "&gps_status=eq.pending", { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(g) });
    }).then(function () { Object.assign(ev, gpsFields(gps.status === "pending" ? "timeout" : gps.status)); return refreshSeen(t, ev); })
      .catch(function (e) { try { console.warn("envss-eq gps follow-up:", e && e.message); } catch (x) {} });
  }
  function bindMenu() {
    APP.querySelectorAll("[data-act]").forEach(function (b) { b.onclick = function () { openAction(b.getAttribute("data-act")); }; });
    APP.querySelectorAll("[data-home]").forEach(function (b) { b.onclick = function () { urlTarget = null; var back = stActive() ? "/?stocktake=1" : "/"; try { history.pushState(null, "", back); } catch (e) {} renderStaff(); }; });
  }
  function fieldAppUrl() { var a = cur.asset, t = cur.target; return (C.fieldAppUrl || "https://field.envss.com.au/field.html") + "#scan=" + encodeURIComponent((a && a.serial) || t.serial); }
  function openAction(id) {
    var d = ACT[id];
    if (d.link === "fieldapp") { location.href = fieldAppUrl(); return; }
    if (d.link === "howto") { var u = (C.howToUrls || {})[cur.target.prefix]; if (u) location.href = u; else document.getElementById("panel").innerHTML = '<div class="msg m-info">No how-to guide is linked for this equipment type yet.</div>'; return; }
    cur.open = id; cur.photos = {};
    var h = '<div class="card"><b>' + esc(d.label) + "</b><br>";
    if (d.job) { h += '<label>Job number' + (d.jobReq ? "" : " (optional)") + '</label><input type="text" id="job" autocomplete="off" inputmode="text">';
      var jc = jobChips(); if (jc.length) { h += '<div class="chips">'; jc.forEach(function (j) { h += '<button type="button" class="sec" data-chip="' + esc(j) + '">' + esc(j) + "</button>"; }); h += "</div>"; } }
    (d.photos || []).forEach(function (p) { h += '<label>' + esc(p.l) + '</label><input type="file" accept="image/*" capture="environment" data-photo="' + p.k + '" style="display:block;margin:4px 0 10px"><div class="thumbs" id="th-' + p.k + '"></div>'; });
    if (d.note) h += '<label>' + esc(d.note) + '</label><textarea id="note" rows="2"></textarea>';
    h += '<button id="save">Save</button><button class="sec" id="cancel">Cancel</button></div>';
    var panel = document.getElementById("panel"); panel.innerHTML = h; panel.scrollIntoView({ behavior: "smooth" });
    panel.querySelectorAll("[data-chip]").forEach(function (b) { b.onclick = function () { document.getElementById("job").value = b.getAttribute("data-chip"); }; });
    panel.querySelectorAll("[data-photo]").forEach(function (inp) { inp.onchange = function () { var k = inp.getAttribute("data-photo"); if (inp.files[0]) shrink(inp.files[0], function (du) { cur.photos[k] = du; var th = document.getElementById("th-" + k); if (th) th.innerHTML = '<img alt="" src="' + du + '">'; }); }; });
    document.getElementById("cancel").onclick = function () { panel.innerHTML = ""; cur.open = null; };
    document.getElementById("save").onclick = function () { saveAction(id); };
  }
  function shrink(file, cb) {
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () { var s = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); cb(c.toDataURL("image/jpeg", 0.65)); };
    img.onerror = function () { URL.revokeObjectURL(url); alert("Could not read that photo."); };
    img.src = url;
  }
  function saveAction(id) {
    var d = ACT[id], s = getSession();
    if (cur.busy) return;
    var jobEl = document.getElementById("job"), job = jobEl ? jobEl.value.trim() : "", noteEl = document.getElementById("note"), note = noteEl ? noteEl.value.trim() : "";
    if (d.jobReq && !job) { alert("Please enter or pick a job number."); return; }
    for (var i = 0; i < (d.photos || []).length; i++) { var p = d.photos[i]; if (p.req && !cur.photos[p.k]) { alert("Photo needed: " + p.l.replace(/^\d\.\s*/, "")); return; } }
    cur.busy = true; document.getElementById("save").disabled = true;
    gpsNow().then(function () {
      var ev = { client_id: uuid(), asset_code: cur.target.code, asset_prefix: cur.target.prefix, serial: (cur.asset && cur.asset.serial) || cur.target.serial,
        event_type: d.ev, scanned_at: new Date().toISOString(), scanned_by_user_id: s.user.id, scanned_by_name: s.user.name || null, scanned_by_email: s.user.email,
        gps_status: gps.status === "pending" ? "timeout" : gps.status, lat: gps.status === "ok" ? gps.lat : null, lng: gps.status === "ok" ? gps.lng : null, gps_accuracy_m: gps.status === "ok" ? gps.acc : null, gps_fix_at: gps.status === "ok" ? gps.ts : null,
        job_number: job || null, note: note || null, source: "eq_landing", photo_urls: [], payload: { ua: navigator.userAgent, tz_offset_min: new Date().getTimezoneOffset(), app: "envss-eq/1", registry_hit: !!cur.asset } };
      var q = lsGet(QUEUE_KEY, []); q.push({ ev: ev, photos: cur.photos }); 
      if (!lsSet(QUEUE_KEY, q)) { q.pop(); throw new Error("Phone storage full: could not save the scan. Remove photos or sync first."); }
      rememberJob(job); return flushQueue();
    }).then(function () {
      cur.busy = false; var left = lsGet(QUEUE_KEY, []).length;
      var m = left ? "Saved on this phone. It will sync when you have signal." : "Saved. " + d.label + " recorded for " + cur.target.code + ".";
      loadAsset(cur.target).then(function (o) { for (var k in o) cur[k] = o[k]; paintStaff(m); }, function () { paintStaff(m); });
    }, function (e) { cur.busy = false; var b = document.getElementById("save"); if (b) b.disabled = false; alert(e.message || e); });
  }
  var flushing = false, flushP = Promise.resolve();
  function dataToBlob(du) { var p = du.split(","), bin = atob(p[1]), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: "image/jpeg" }); }
  function flushQueue() {
    if (flushing) return flushP;
    if (!navigator.onLine) return Promise.resolve();
    var s = getSession(); if (!validSession(s)) return Promise.resolve();
    flushing = true;
    function next() {
      var q = lsGet(QUEUE_KEY, []); if (!q.length) return Promise.resolve();
      var it = q[0], keys = Object.keys(it.photos || {}), done = it.ev.photo_urls || [];
      return keys.slice(done.length).reduce(function (pr, k, i) {
        return pr.then(function () {
          var path = it.ev.scanned_by_user_id + "/" + it.ev.asset_code + "/" + it.ev.client_id + "-" + k + ".jpg";
          return api("/storage/v1/object/" + C.photoBucket + "/" + path, { method: "POST", headers: { "Content-Type": "image/jpeg", "x-upsert": "true" }, body: dataToBlob(it.photos[k]) }).then(function (r) {
            if (!r.ok) throw new Error("photo upload " + r.status); done.push(C.photoBucket + "/" + path); it.ev.photo_urls = done; lsSet(QUEUE_KEY, q);
          });
        });
      }, Promise.resolve()).then(function () {
        return api("/rest/v1/equipment_scan_events", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(it.ev) });
      }).then(function (r) {
        if (r.ok || r.status === 409) { var q2 = lsGet(QUEUE_KEY, []); q2.shift(); lsSet(QUEUE_KEY, q2); return next(); }
        if (it.ev.event_type === "scan" && r.status >= 400 && r.status < 500 && r.status !== 401) { var q3 = lsGet(QUEUE_KEY, []); q3.shift(); lsSet(QUEUE_KEY, q3); try { console.warn("envss-eq auto-scan dropped:", r.status); } catch (x) {} return next(); }
        return r.text().then(function (tx) { throw new Error("save " + r.status + " " + tx.slice(0, 160)); });
      });
    }
    flushP = next().catch(function (e) { try { console.warn("envss-eq sync paused:", e.message); } catch (x) {} }).then(function () { flushing = false; });
    return flushP;
  }
  window.addEventListener("online", function () { flushQueue(); });

  /* ---------- staff home: manual lookup + QR scanner ---------- */
  function renderStaffHome(msg) {
    var h = msg ? '<div class="msg m-ok">' + esc(msg) + "</div>" : "";
    h += '<div class="card"><b>Look up equipment</b><label>Asset code (e.g. ENVSS-PMP-84274)</label><input type="text" id="manual" autocapitalize="characters" autocomplete="off" placeholder="ENVSS-XXX-12345"><button id="lookup">Open</button></div>';
    h += '<div class="card"><b>Scan a QR label</b><div id="scanbox"></div><button id="scanbtn" class="sec">Start camera scanner</button></div>';
    var sta = stActive();
    h += '<div class="card" id="sthomecard"><b>Stock take</b>' + (sta ? '<div class="msg m-info">Stock take in progress: ' + esc(dateAu(sta.stock_date)) + " · " + esc(sta.location) + " · " + stItemsLocal(sta.id).length + ' counted</div>' : "") +
      '<button id="stopen" class="' + (sta ? "" : "sec") + '">' + (sta ? "Continue stock take" : "Stock take mode (start / review past stock takes)") + "</button></div>";
    h += '<div class="card" id="povhomecard"><b>Sampling pumps</b><button id="povopen" class="sec">Pump overview (staleness flags)</button></div>';
    var q = lsGet(QUEUE_KEY, []); if (q.length) h += '<div class="msg m-info">' + q.length + " scan(s) waiting to sync.</div>";
    h += '<div class="gps" id="gps"></div>';
    APP.innerHTML = h; paintGps();
    function doLookup() { var v = document.getElementById("manual").value; if (!go(v)) alert("That does not look like an ENVSS asset code (ENVSS-XXX-…)."); }
    document.getElementById("lookup").onclick = doLookup;
    document.getElementById("manual").onkeydown = function (e) { if (e.key === "Enter") doLookup(); };
    document.getElementById("scanbtn").onclick = startScanner;
    document.getElementById("stopen").onclick = function () { try { history.pushState(null, "", "/?stocktake=1"); } catch (e) {} renderStockTake(); };
    if (document.getElementById("povopen")) document.getElementById("povopen").onclick = function () { try { history.pushState(null, "", "/?pumps=1"); } catch (e) {} renderPumpOverview(); };
  }
  var stream = null;
  function startScanner() {
    var box = document.getElementById("scanbox");
    if (!("BarcodeDetector" in window) || !navigator.mediaDevices) { box.innerHTML = '<div class="msg m-warn">This browser cannot scan QR codes in the page. Use the phone camera app on the label, or type the code above.</div>'; return; }
    var det = new BarcodeDetector({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(function (st) {
      stream = st; box.innerHTML = '<video id="vid" playsinline muted></video>'; var v = document.getElementById("vid"); v.srcObject = st; v.play();
      (function tick() {
        if (!stream) return;
        det.detect(v).then(function (r) { if (r.length && go(r[0].rawValue)) { stopScanner(); return; } setTimeout(tick, 250); }, function () { setTimeout(tick, 400); });
      })();
    }, function () { box.innerHTML = '<div class="msg m-warn">Camera permission was not given.</div>'; });
  }
  function stopScanner() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }


  /* ---------- STOCK TAKE MODE (16 Dec 2026) ----------
     A session = one row in equipment_stock_take_sessions (date, location, who). Each item counted = one 'stock_take' row in
     equipment_scan_events with payload.stock_take = {session_id, stock_date, location}. Pure log: nothing here writes
     equipment_assets or changes any status. The active session lives on this phone (localStorage) so QR scans that open an
     asset page are counted too. Sessions/items not yet sent are kept in ST_PEND_KEY and retried. */
  var ST_ACTIVE_KEY = "envss-eq-stocktake-active-v1", ST_PEND_KEY = "envss-eq-stocktake-pending-v1", ST_CACHE_KEY = "envss-eq-stocktake-cache-v1";
  var ST_LOCS_KEY = "envss-eq-stocktake-locations-v1", ST_PRESETS = ["Office", "Workshop", "Store"];
  function todayAwst() { try { return new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Perth" }); } catch (e) { return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); } }
  function stActive() {
    var a = lsGet(ST_ACTIVE_KEY, null), s = getSession();
    if (!a || !a.id || !validSession(s)) return null;
    if (a.user_id !== s.user.id) return null;           /* someone else signed in on this phone */
    return a;
  }
  function stPend() { var p = lsGet(ST_PEND_KEY, { sessions: [], items: [], ends: [] }); p.sessions = p.sessions || []; p.items = p.items || []; p.ends = p.ends || []; return p; }
  function stCacheAdd(sid, item) { var c = lsGet(ST_CACHE_KEY, {}); var l = c[sid] || []; if (!l.some(function (x) { return x.asset_code === item.asset_code; })) l.push(item); c[sid] = l; lsSet(ST_CACHE_KEY, c); }
  function stCacheGet(sid) { return (lsGet(ST_CACHE_KEY, {})[sid] || []); }
  function stItemsLocal(sid) {
    var l = stCacheGet(sid).slice();
    stPend().items.forEach(function (it) { if (it.sid === sid && !l.some(function (x) { return x.asset_code === it.ev.asset_code; })) l.push(it.local); });
    return l;
  }
  function stRememberLoc(loc) { var a = lsGet(ST_LOCS_KEY, []).filter(function (x) { return x.toLowerCase() !== loc.toLowerCase(); }); a.unshift(loc); lsSet(ST_LOCS_KEY, a.slice(0, 6)); }

  var stSyncing = false, stSyncP = Promise.resolve();
  function stSync() {
    if (stSyncing) return stSyncP;
    if (!navigator.onLine) return Promise.resolve();
    var s = getSession(); if (!validSession(s)) return Promise.resolve();
    stSyncing = true;
    function sessions() {
      var p = stPend(); if (!p.sessions.length) return Promise.resolve();
      var row = p.sessions[0];
      return api("/rest/v1/equipment_stock_take_sessions", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(row) }).then(function (r) {
        if (r.ok || r.status === 409) { var p2 = stPend(); p2.sessions = p2.sessions.filter(function (x) { return x.id !== row.id; }); lsSet(ST_PEND_KEY, p2); return sessions(); }
        return r.text().then(function (tx) { throw new Error("session " + r.status + " " + tx.slice(0, 120)); });
      });
    }
    function items() {
      var p = stPend(); if (!p.items.length) return Promise.resolve();
      var it = p.items[0];
      if (p.sessions.some(function (x) { return x.id === it.sid; })) return Promise.resolve();   /* its session is not saved yet */
      return api("/rest/v1/equipment_scan_events", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(it.ev) }).then(function (r) {
        if (r.ok || r.status === 409) {
          var p2 = stPend(); p2.items = p2.items.filter(function (x) { return x.ev.client_id !== it.ev.client_id; }); lsSet(ST_PEND_KEY, p2);
          stCacheAdd(it.sid, it.local); return items();
        }
        if (r.status === 400 || r.status === 403 || r.status === 404) {   /* rejected: keep it, move it behind the others, stop this pass */
          return r.text().then(function (tx) { try { console.warn("envss-eq stock take item not saved:", r.status, tx.slice(0, 160)); } catch (x) {} var p3 = stPend(); var bad = p3.items.shift(); p3.items.push(bad); lsSet(ST_PEND_KEY, p3); });
        }
        return r.text().then(function (tx) { throw new Error("item " + r.status + " " + tx.slice(0, 120)); });
      });
    }
    function ends() {
      var p = stPend(); if (!p.ends.length) return Promise.resolve();
      var en = p.ends[0];
      if (p.sessions.some(function (x) { return x.id === en.id; })) return Promise.resolve();
      return api("/rest/v1/equipment_stock_take_sessions?id=eq." + encodeURIComponent(en.id), { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ ended_at: en.ended_at }) }).then(function (r) {
        if (r.ok) { var p2 = stPend(); p2.ends = p2.ends.filter(function (x) { return x.id !== en.id; }); lsSet(ST_PEND_KEY, p2); return ends(); }
        return r.text().then(function (tx) { throw new Error("end " + r.status + " " + tx.slice(0, 120)); });
      });
    }
    stSyncP = sessions().then(items).then(ends).catch(function (e) { try { console.warn("envss-eq stock take sync paused:", e && e.message); } catch (x) {} }).then(function () { stSyncing = false; });
    return stSyncP;
  }
  window.addEventListener("online", function () { stSync(); });

  /* Count one asset in the active session. Resolves {status: counted|duplicate|none, ...}. Never touches equipment_assets. */
  function stockTakeRecord(t, via) {
    var a = stActive(), s = getSession();
    if (!a || !t) return Promise.resolve({ status: "none" });
    if (stItemsLocal(a.id).some(function (x) { return x.asset_code === t.code; })) return Promise.resolve({ status: "duplicate", session: a });
    var now = Date.now();
    return gpsNow(3000).then(function () {
      if (stItemsLocal(a.id).some(function (x) { return x.asset_code === t.code; })) return { status: "duplicate", session: a };
      var g = gpsFields(gps.status === "pending" ? "timeout" : gps.status), asset = cur && cur.target && cur.target.code === t.code ? cur.asset : null;
      var ev = { client_id: uuid(), asset_code: t.code, asset_prefix: t.prefix, serial: (asset && asset.serial) || t.serial,
        event_type: "stock_take", scanned_at: new Date(now).toISOString(), scanned_by_user_id: s.user.id, scanned_by_name: s.user.name || null, scanned_by_email: s.user.email,
        gps_status: g.gps_status, lat: g.lat, lng: g.lng, gps_accuracy_m: g.gps_accuracy_m, gps_fix_at: g.gps_fix_at,
        job_number: null, note: null, source: "eq_landing", photo_urls: [],
        payload: { ua: navigator.userAgent, app: "envss-eq/3", via: via || "scan", registry_hit: asset ? true : null,
          stock_take: { session_id: a.id, stock_date: a.stock_date, location: a.location, entry: stIsManualVia(via || "scan") ? "manual" : "scanned" } } };
      var local = { asset_code: t.code, item_name: asset && asset.item_name || null, scanned_at: ev.scanned_at, scanned_by_name: ev.scanned_by_name, scanned_by_email: ev.scanned_by_email, via: via || "scan", entry: stIsManualVia(via || "scan") ? "manual" : "scanned",
        gps_status: ev.gps_status, lat: ev.lat, lng: ev.lng, gps_accuracy_m: ev.gps_accuracy_m };   /* kept on the phone copy so the session list can show the location */
      var p = stPend(); p.items.push({ sid: a.id, ev: ev, local: local });
      if (!lsSet(ST_PEND_KEY, p)) throw new Error("Phone storage full: could not save the stock take entry.");
      return stSync().then(function () { var still = stPend().items.some(function (x) { return x.ev.client_id === ev.client_id; }); return { status: "counted", session: a, synced: !still }; });
    });
  }
  function stStart(date, loc) {
    var s = getSession(), id = uuid(), now = new Date().toISOString();
    var row = { id: id, stock_date: date, location: loc, started_by_user_id: s.user.id, started_by_name: s.user.name || null, started_by_email: s.user.email, started_at: now };
    var p = stPend(); p.sessions.push(row); lsSet(ST_PEND_KEY, p);
    lsSet(ST_ACTIVE_KEY, { id: id, stock_date: date, location: loc, user_id: s.user.id, started_at: now });
    stRememberLoc(loc);
    return stSync();
  }
  function stEnd() {
    var a = stActive(); if (!a) return Promise.resolve();
    var p = stPend(); p.ends.push({ id: a.id, ended_at: new Date().toISOString() }); lsSet(ST_PEND_KEY, p);
    lsDel(ST_ACTIVE_KEY);
    return stSync();
  }
  function stBannerHtml(res) {
    var a = stActive(); if (!a) return "";
    var cls = !res ? "" : res.status === "counted" ? " st-counted" : res.status === "duplicate" ? " st-dup" : " st-err";
    var state = !res ? "Checking…" : res.status === "counted" ? stConfirmHtml("SCANNED IN" + (res.synced ? "" : " (saved on this phone, will sync)")) :
      res.status === "duplicate" ? '<div class="st-confirm st-c-dup"><span class="st-tick" aria-hidden="true">✓</span><span>Already scanned in to this stock take (not counted twice).</span></div>' :
      '<div class="st-confirm st-c-err"><span class="st-tick" aria-hidden="true">!</span><span>' + esc("Not counted: " + (res.error || "error")) + "</span></div>";
    return '<div class="card' + cls + '" id="stbanner"' + (cls ? "" : ' style="border-color:#0b4f6c;background:#e5f1f7"') + '><b>Stock take in progress</b>' +
      row("Stock take", esc(dateAu(a.stock_date)) + " · " + esc(a.location)) + '<div id="ststate" style="margin:6px 0">' + state + "</div>" +
      '<a class="btn" href="/?stocktake=1">Back to stock take (next item / end)</a></div>';
  }
  function stPaintBanner(res) {
    var a = stActive(); if (!a) return;
    var holder = document.getElementById("stholder"); if (!holder) { holder = document.createElement("div"); holder.id = "stholder"; APP.insertBefore(holder, APP.firstChild); }
    holder.innerHTML = stBannerHtml(res);
  }

  function stListHtml(items, pendingCodes, sid) {
    if (!items.length) return '<div style="color:#5b6b78">No items counted yet.</div>';
    var h = '<ol class="hist">';
    items.slice().sort(function (x, y) { return String(x.scanned_at).localeCompare(String(y.scanned_at)); }).forEach(function (it, i) {
      h += '<li data-code="' + esc(it.asset_code) + '"' + (stIsManual(it) ? ' class="st-manualrow"' : "") + (stFlashCode && stFlashCode === it.asset_code ? ' data-flash="1"' : "") + '><div><b>' + esc(it.asset_code) + "</b>" + stStatusHtml(it) + (pendingCodes && pendingCodes[it.asset_code] ? ' <span class="badge b-warn">waiting to sync</span>' : "") + "</div>" +
        (it.item_name ? '<div class="hm">' + esc(it.item_name) + "</div>" : "") + '<div class="hm">' + esc(awst(it.scanned_at)) + (it.via ? " · " + esc(it.via === "typed" ? "typed in" : it.via === "camera" ? "camera scan" : it.via === "manual" ? "marked manually" : "QR / page open") : "") + "</div>" + stWhereOf(sid, it) + "</li>";
    });
    return h + "</ol>";
  }
  /* Location line for a stock take entry: same known-site tagging as the asset page. Entries saved on the phone before this
     change have no GPS in the local copy; for those still waiting to sync, take it from the queued event. Nothing stored is changed. */
  function stWhereOf(sid, it) {
    var e = it;
    if (e.lat == null && !e.gps_status) {
      var q = stPend().items.filter(function (x) { return x.sid === sid && x.ev.asset_code === it.asset_code; })[0];
      if (q) e = q.ev;
    }
    if (e.lat == null && !e.gps_status) return "";
    return '<div class="hm">' + whereOf(e) + (e.job_number ? " · Last scanned on Job " + esc(e.job_number) : "") + "</div>";
  }
  /* Manual vs scanned (16 Dec 2026): an item typed in ("Add to stock take" / Enter) or added with "Mark scanned in manually"
     was not read by a QR scanner, so it is recorded as manual: payload.via stays "typed"/"manual" and
     payload.stock_take.entry = "manual". Camera scans and QR labels that open the asset page are "scanned". */
  function stIsManualVia(via) { return via === "typed" || via === "manual"; }
  function stIsManual(it) { return !!it && (it.entry === "manual" || (it.entry !== "scanned" && stIsManualVia(it.via))); }
  function stStatusHtml(it) {
    return ' <span class="badge b-ok st-in">✓ Scanned in</span>' + (stIsManual(it) ? ' <span class="badge b-warn st-manual">✎ Entered manually' + (it.via === "typed" ? " (typed in)" : "") + "</span>" : "");
  }
  function stManualSummary(items) {
    var m = items.filter(stIsManual); if (!m.length) return "";
    return '<div class="msg m-warn st-manualsum" style="margin-top:8px">' + m.length + " item" + (m.length === 1 ? "" : "s") + " entered manually (not scanned): " + esc(m.map(function (x) { return x.asset_code; }).join(", ")) + "</div>";
  }
  var stFlashCode = null;   /* row to flash green on the next list draw */
  function stConfirmHtml(text, cls) {
    return '<div class="st-confirm ' + (cls || "st-c-ok") + '"><span class="st-tick" aria-hidden="true">' + (cls ? "!" : "✓") + '</span><span>' + esc(text) + "</span></div>";
  }
  function stPendingCodes(sid) { var o = {}; stPend().items.forEach(function (it) { if (it.sid === sid) o[it.ev.asset_code] = true; }); return o; }

  var stScanStream = null, stLastCam = { code: "", at: 0 };
  function stStopCam() { if (stScanStream) { stScanStream.getTracks().forEach(function (t) { t.stop(); }); stScanStream = null; } }
  function stStartCam(onCode) {
    var box = document.getElementById("stscanbox");
    if (!("BarcodeDetector" in window) || !navigator.mediaDevices) { box.innerHTML = '<div class="msg m-warn">This browser cannot scan QR codes in the page. Use the phone camera app on the label (it opens the asset page and counts the item), or type the code.</div>'; return; }
    var det = new BarcodeDetector({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(function (stm) {
      stScanStream = stm; box.innerHTML = '<video id="stvid" playsinline muted></video>'; var v = document.getElementById("stvid"); v.srcObject = stm; v.play();
      (function tick() {
        if (!stScanStream) return;
        det.detect(v).then(function (r) {
          var t = r.length ? parseCode(r[0].rawValue) : null;
          if (t && !(stLastCam.code === t.code && Date.now() - stLastCam.at < 4000)) { stLastCam = { code: t.code, at: Date.now() }; onCode(t); }
          setTimeout(tick, 300);
        }, function () { setTimeout(tick, 500); });
      })();
    }, function () { box.innerHTML = '<div class="msg m-warn">Camera permission was not given.</div>'; });
  }

  function renderStockTake(msg, msgCls) {
    stStopCam(); stopScanner();
    var s = getSession(); WHO.innerHTML = esc(s.user.name || s.user.email) + ' · <a href="#" id="so" style="color:#fff">sign out</a>';
    setHomeLink(true);
    document.getElementById("so").onclick = function (e) { e.preventDefault(); signOut(); };
    startGps(); stSync();
    var a = stActive(), h = '<div id="stmsg">' + (msg ? '<div class="msg ' + (msgCls || "m-ok") + '">' + esc(msg) + "</div>" : "") + "</div>";
    if (a) {
      h += '<div class="card" id="stactive" style="border-color:#0b4f6c"><b>Stock take in progress</b>' + row("Date", esc(dateAu(a.stock_date))) + row("Location", esc(a.location)) +
        row("By", esc(s.user.name || s.user.email)) + row("Started", esc(awst(a.started_at))) + '<div class="row"><span>Items counted</span><span id="stcount">' + stItemsLocal(a.id).length + "</span></div></div>";
      h += '<div class="card"><b>Add an item</b><br><label>Type or paste the asset code</label><input type="text" id="stcode" autocapitalize="characters" autocomplete="off" placeholder="ENVSS-XXX-12345"><button id="stadd">Add to stock take</button>' +
        '<button id="stmanual" class="sec st-manualbtn">✓ Mark scanned in manually (QR will not scan)</button><div class="hm" style="margin:-4px 0 8px">Type the asset code above, then tap this if the QR label will not scan. Manually entered items are flagged in the list.</div>' +
        '<div id="stscanbox"></div><button id="stcam" class="sec">Scan with camera (stay on this page)</button>' +
        '<div class="hm">Or scan labels with the phone camera app: each asset page that opens is counted while this session is running.</div></div>';
      var fl = lsGet(ST_FLASH_KEY, null); lsDel(ST_FLASH_KEY);
      if (fl && fl.sid === a.id && !msg) { stFlashCode = fl.code; msg = null; }
      h += '<div class="card" id="stitems"><b>Items in this session</b><div id="stmanualsum">' + stManualSummary(stItemsLocal(a.id)) + '</div><div id="stitemlist">' + stListHtml(stItemsLocal(a.id), stPendingCodes(a.id), a.id) + "</div></div>";
      h += '<button id="stend">End stock take</button>';
    } else {
      var locs = ST_PRESETS.concat(lsGet(ST_LOCS_KEY, []).filter(function (x) { return ST_PRESETS.indexOf(x) < 0; }));
      h += '<div class="card" id="ststart"><b>Start a stock take</b><label>Date</label><input type="date" id="stdate" value="' + todayAwst() + '">' +
        '<label>Location</label><input type="text" id="stloc" autocomplete="off" placeholder="e.g. Office" value="Office"><div class="chips" id="stlocs">';
      locs.forEach(function (l) { h += '<button type="button" class="sec" data-loc="' + esc(l) + '">' + esc(l) + "</button>"; });
      h += '</div><button id="ststartbtn">Start stock take</button><div class="hm">Each item you scan or add is logged with the asset, this date, your sign-in and the location. Nothing else changes.</div></div>';
    }
    h += '<div class="card" id="stpast"><b>Past stock takes</b><div id="stpastlist" class="hm">Loading…</div></div>';
    h += '<button class="sec" id="sthome">Equipment lookup</button>';
    APP.innerHTML = h;
    if (a) {
      var add = function (t, via) {
        stockTakeRecord(t, via).then(function (res) {
          var m = document.getElementById("stmsg"), man = stIsManualVia(via);
          stFlashCode = res.status === "counted" ? t.code : null;
          if (m) m.innerHTML = res.status === "counted" ? stConfirmHtml(t.code + (man ? " marked scanned in manually" : " scanned in") + (res.synced ? "" : " (saved on this phone, will sync)")) :
            res.status === "duplicate" ? '<div class="st-confirm st-c-dup"><span class="st-tick" aria-hidden="true">✓</span><span>' + esc(t.code + " already scanned in to this session.") + "</span></div>" :
            stConfirmHtml(t.code + " not counted.", "st-c-err");
          stRefreshItems(a.id); stFlashCode = null;
        }, function (e) { alert(e.message || e); });
      };
      var typed = function () { var v = document.getElementById("stcode").value, t = parseCode(v); if (!t) { alert("That does not look like an ENVSS asset code (ENVSS-XXX-…)."); return; } document.getElementById("stcode").value = ""; add(t, "typed"); };
      document.getElementById("stadd").onclick = typed;
      document.getElementById("stmanual").onclick = function () { var v = document.getElementById("stcode").value, t = parseCode(v); if (!t) { alert("Type the asset code (ENVSS-XXX-…) first, then tap Mark scanned in manually."); return; } document.getElementById("stcode").value = ""; add(t, "manual"); };
      document.getElementById("stcode").onkeydown = function (e) { if (e.key === "Enter") typed(); };
      document.getElementById("stcam").onclick = function () { if (stScanStream) { stStopCam(); document.getElementById("stscanbox").innerHTML = ""; this.textContent = "Scan with camera (stay on this page)"; } else { this.textContent = "Stop camera"; stStartCam(function (t) { add(t, "camera"); }); } };
      document.getElementById("stend").onclick = function () {
        if (!confirm("End this stock take (" + stItemsLocal(a.id).length + " items)?")) return;
        stStopCam(); var n = stItemsLocal(a.id).length, id = a.id;
        stEnd().then(function () { renderStockTake("Stock take ended: " + n + " item(s) counted."); });
      };
    } else {
      APP.querySelectorAll("[data-loc]").forEach(function (b) { b.onclick = function () { document.getElementById("stloc").value = b.getAttribute("data-loc"); }; });
      document.getElementById("ststartbtn").onclick = function () {
        var d = document.getElementById("stdate").value || todayAwst(), l = document.getElementById("stloc").value.trim().slice(0, 120);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { alert("Please pick the stock take date."); return; }
        if (!l) { alert("Please enter the location (e.g. Office)."); return; }
        this.disabled = true;
        stStart(d, l).then(function () { renderStockTake("Stock take started."); });
      };
    }
    document.getElementById("sthome").onclick = function () { stStopCam(); try { history.pushState(null, "", "/"); } catch (e) {} renderStaff(); };
    stLoadPast();
    staleDecorateStockTake();
    if (a && stFlashCode) {
      var fc = stFlashCode, fm = stItemsLocal(a.id).filter(function (x) { return x.asset_code === fc; })[0], mb = document.getElementById("stmsg");
      if (fm && mb && !mb.innerHTML) mb.innerHTML = stConfirmHtml(fc + " scanned in");
      stFlashRows(); stFlashCode = null;
    }
  }
  function stRefreshItems(sid) {
    var l = document.getElementById("stitemlist"), c = document.getElementById("stcount");
    if (l) l.innerHTML = stListHtml(stItemsLocal(sid), stPendingCodes(sid), sid);
    var ms = document.getElementById("stmanualsum"); if (ms) ms.innerHTML = stManualSummary(stItemsLocal(sid));
    staleDecorateStockTake();
    stFlashRows();
    if (c) c.textContent = stItemsLocal(sid).length;
  }
  /* Phone-camera QR scans land on the asset page; remember the counted code so its row flashes when the session list is opened. */
  var ST_FLASH_KEY = "envss-eq-stocktake-flash-v1";
  function stFlashRows() {
    document.querySelectorAll('#stitemlist li[data-flash="1"]').forEach(function (li) { li.classList.remove("st-flash"); void li.offsetWidth; li.classList.add("st-flash"); li.removeAttribute("data-flash"); try { li.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {} });
  }
  function stLoadPast() {
    var box = document.getElementById("stpastlist"); if (!box) return;
    getRows("/rest/v1/v_equipment_stock_take_sessions?select=*&order=stock_date.desc,started_at.desc&limit=100").then(function (rows) {
      if (!document.getElementById("stpastlist")) return;
      if (!rows.length) { box.innerHTML = "No stock takes yet."; return; }
      var h = "";
      rows.forEach(function (r) {
        h += '<button class="sec stsess" data-sid="' + esc(r.id) + '" style="margin-top:6px"><b>' + esc(dateAu(r.stock_date)) + " · " + esc(r.location) + "</b><br><span class=\"hm\">" +
          esc(r.started_by_name || r.started_by_email) + " · " + r.item_count + " item" + (r.item_count === 1 ? "" : "s") + (r.ended_at ? "" : " · not ended") + "</span></button>";
      });
      box.innerHTML = h; box.className = "";
      box.querySelectorAll("[data-sid]").forEach(function (b) { b.onclick = function () { var id = b.getAttribute("data-sid"); renderStockTakeSession(id, rows.filter(function (r) { return r.id === id; })[0]); }; });
    }, function (e) { box.innerHTML = '<span class="msg m-warn">Could not load past stock takes' + (navigator.onLine ? "" : " (offline)") + ".</span>"; });
  }
  function stCsv(v) { v = v == null ? "" : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function renderStockTakeSession(sid, sess) {
    stStopCam();
    APP.innerHTML = '<div class="card">Loading stock take…</div>';
    Promise.all([
      sess ? Promise.resolve([sess]) : getRows("/rest/v1/v_equipment_stock_take_sessions?id=eq." + encodeURIComponent(sid) + "&select=*"),
      getRows("/rest/v1/v_equipment_stock_take_items?session_id=eq." + encodeURIComponent(sid) + "&select=*&order=scanned_at.asc")
    ]).then(function (rr) {
      var r = rr[0][0]; if (!r) { renderStockTake("That stock take was not found.", "m-warn"); return; }
      var items = rr[1] || [];
      stPend().items.forEach(function (it) { if (it.sid === sid && !items.some(function (x) { return x.asset_code === it.ev.asset_code; })) items.push(Object.assign({}, it.local, { _pending: true })); });
      var h = '<div class="card" id="stsess"><b>Stock take ' + esc(dateAu(r.stock_date)) + " · " + esc(r.location) + "</b>" + row("Date", esc(dateAu(r.stock_date))) + row("Location", esc(r.location)) +
        row("By", esc(r.started_by_name || r.started_by_email)) + row("Started", esc(awst(r.started_at))) + row("Ended", r.ended_at ? esc(awst(r.ended_at)) : "Not ended") + row("Items counted", String(items.length)) + stManualSummary(items) + "</div>";
      h += '<div class="card" id="stsessitems"><b>Items</b>' + (items.length ? '<ol class="hist">' + items.map(function (it) { return "<li" + (stIsManual(it) ? ' class="st-manualrow"' : "") + "><div><b>" + esc(it.asset_code) + "</b>" + stStatusHtml(it) + (it._pending ? ' <span class="badge b-warn">waiting to sync</span>' : "") + '</div><div class="hm">' + esc(awst(it.scanned_at)) + " · " + esc(it.scanned_by_name || it.scanned_by_email || "") + "</div>" + stWhereOf(sid, it) + "</li>"; }).join("") + "</ol>" : '<div style="color:#5b6b78">No items counted.</div>') + "</div>";
      h += '<button id="stcsv">Download CSV</button><button class="sec" id="stback">Back to stock take</button>';
      APP.innerHTML = h;
      document.getElementById("stback").onclick = function () { renderStockTake(); };
      staleDecorateStockTake();
      document.getElementById("stcsv").onclick = function () {
        var lines = [["session_id", "stock_date", "location", "session_by", "asset_code", "scanned_at_utc", "scanned_at_awst", "scanned_by", "scanned_by_email", "gps_status", "lat", "lng", "gps_accuracy_m", "entered_via", "entry_method"].map(stCsv).join(",")];
        items.forEach(function (it) { lines.push([sid, r.stock_date, r.location, r.started_by_name || r.started_by_email, it.asset_code, it.scanned_at, awst(it.scanned_at), it.scanned_by_name || "", it.scanned_by_email || "", it.gps_status || "", it.lat == null ? "" : it.lat, it.lng == null ? "" : it.lng, it.gps_accuracy_m == null ? "" : it.gps_accuracy_m, it.via || "", stIsManual(it) ? "manual" : "scanned"].map(stCsv).join(",")); });
        var blob = new Blob(["\ufeff" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }), url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url; a.download = "stock-take-" + r.stock_date + "-" + String(r.location).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".csv";
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
      };
    }, function () { renderStockTake("Could not load that stock take.", "m-warn"); });
  }
  function wantsStockTake() { var q = new URLSearchParams(location.search); return q.get("stocktake") === "1" || /^stocktake\/?$/i.test(location.pathname.replace(/^\/+/, "")); }


  /* ---------- PUMP STALENESS FLAG (16 Dec 2026) ----------
     Display only: reads the pump register, the scan log, Field App pump usage (v_eq_pump_job_usage) and the thresholds in
     equipment_settings. Never writes anything and never changes a status. Stock take rows are ignored.
     Tier 1 = last activity was a Field App job use (pump not returned to base)  -> threshold pump_stale_job_days (default 7)
     Tier 2 = last activity was a scan at the office or Burswood yard (75 m)     -> threshold pump_stale_base_days (default 14)
     Days are AWST calendar days since the last activity; flagged when days > threshold. */
  var STALE_DEFAULTS = { job: 7, base: 14 };
  var STALE_SITES = [
    { key: "burswood", label: "Burswood yard", lat: -31.958369972165, lng: 115.902229974001 },
    { key: "office", label: "office", lat: -31.941999989535, lng: 115.841980015785 }
  ];
  var STALE_RADIUS_M = 75, STALE_CACHE_MS = 60000;
  var staleCache = { at: 0, p: null };
  function staleDistM(la1, ln1, la2, ln2) {
    var R = 6371008.8, r = Math.PI / 180, dla = (la2 - la1) * r, dln = (ln2 - ln1) * r;
    var h = Math.sin(dla / 2) * Math.sin(dla / 2) + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dln / 2) * Math.sin(dln / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  /* Base site for a scan: EEB-39's siteOf() when that change is present (same config), else this module's own copy. */
  function staleBaseSite(e) {
    var la = Number(e.lat), ln = Number(e.lng);
    if (e.lat == null || e.lng == null || !isFinite(la) || !isFinite(ln)) return null;
    if (typeof siteOf === "function" && Array.isArray(C.knownSites)) {
      var s = null; try { s = siteOf(e); } catch (x) { s = null; }
      if (!s) return null;
      return /burswood/i.test(String(s.name) + " " + String(s.address || "")) ? STALE_SITES[0] : /office|leederville|bermondsey/i.test(String(s.name) + " " + String(s.address || "")) ? STALE_SITES[1] : null;
    }
    var best = null, bd = Infinity;
    STALE_SITES.forEach(function (s) { var d = staleDistM(la, ln, s.lat, s.lng); if (d <= STALE_RADIUS_M && d < bd) { best = s; bd = d; } });
    return best;
  }
  function awstDayNum(iso) {
    var d = new Date(iso); if (isNaN(d)) return null;
    var s = d.toLocaleDateString("en-CA", { timeZone: "Australia/Perth" });
    return Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5);
  }
  function staleDays(iso, now) { var a = awstDayNum(iso), b = awstDayNum(now || new Date().toISOString()); return a == null || b == null ? null : Math.max(0, b - a); }
  function dayWord(n) { return n + " day" + (n === 1 ? "" : "s"); }
  function staleDate(iso) { try { return new Date(iso).toLocaleDateString("en-AU", { timeZone: "Australia/Perth", day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } }
  function normSerial(s) { return String(s == null ? "" : s).trim().toUpperCase(); }
  function jobName(u) {
    var j = u.job_reference || u.job_title || u.job_code || "";
    var m = String(j).match(/^(\d{7})/); if (!m) return String(j).slice(0, 60); var rest = String(j).slice(8).split("-")[0].replace(/^\d{3}\s*/, "").trim(); return m[1] + (rest ? " " + rest : "");
  }
  function getAllRows(path) {
    var out = [];
    function page(off) {
      return api(path + "&limit=1000&offset=" + off).then(function (r) {
        if (!r.ok) { var e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
        return r.json();
      }).then(function (rows) { out = out.concat(rows || []); return rows && rows.length === 1000 ? page(off + 1000) : out; });
    }
    return page(0);
  }
  function staleThresholds(rows) {
    var t = { job: STALE_DEFAULTS.job, base: STALE_DEFAULTS.base, fromDb: false };
    (rows || []).forEach(function (r) {
      var v = parseInt(r.value, 10); if (!isFinite(v) || v < 0 || v > 3650) return;
      if (r.key === "pump_stale_job_days") { t.job = v; t.fromDb = true; }
      if (r.key === "pump_stale_base_days") { t.base = v; t.fromDb = true; }
    });
    return t;
  }
  /* Classify one pump. acts: [{at, kind: job|base|away|noloc, ...}] */
  function staleClassify(pump, acts, th, now) {
    acts = acts.filter(function (a) { return a.at && !isNaN(new Date(a.at)); }).sort(function (a, b) {
      var d = new Date(b.at) - new Date(a.at); if (d) return d;
      return (a.kind === "base" ? -1 : 1) - (b.kind === "base" ? -1 : 1);   /* same instant: a base scan means it is back */
    });
    var last = acts[0] || null, res = { code: pump.asset_code, serial: pump.serial, lifecycle: pump.lifecycle_status, label: pump.label_status, last: last, flagged: false };
    if (!last) {
      res.tier = "none"; res.days = null; res.flagged = true;
      res.text = "No scan or Field App job history"; res.short = res.text;
      return res;
    }
    res.days = staleDays(last.at, now);
    if (last.kind === "base") {
      res.tier = "base"; res.threshold = th.base; res.flagged = res.days > th.base;
      res.text = "At " + last.site.label + ", not scanned in " + dayWord(res.days); res.short = res.text;
    } else if (last.kind === "job") {
      res.tier = "job"; res.threshold = th.job; res.flagged = res.days > th.job;
      res.text = "Out on job, not returned in " + dayWord(res.days); res.short = res.text;
    } else {
      /* Neither a job use nor a base tag (scan elsewhere, or scan without GPS): location unknown, so use the shorter
         Tier 1 threshold and say so rather than assume it is back at base. */
      res.tier = "other"; res.threshold = th.job; res.flagged = res.days > th.job;
      res.text = (last.kind === "away" ? "Last scanned away from base (no job recorded)" : "Last scan had no GPS location") + ", not scanned in " + dayWord(res.days);
      res.short = res.text;
    }
    return res;
  }
  function staleLoad(force) {
    if (!force && staleCache.p && Date.now() - staleCache.at < STALE_CACHE_MS) return staleCache.p;
    var d = { pumps: [], scans: [], usage: [], settings: [], errors: [] };
    staleCache.at = Date.now();
    staleCache.p = Promise.all([
      getAllRows("/rest/v1/equipment_assets?prefix=eq.PMP&select=asset_code,serial,item_name,lifecycle_status,label_status&order=asset_code.asc").then(function (r) { d.pumps = r; }, function (e) { d.errors.push("register"); }),
      getAllRows("/rest/v1/equipment_scan_events?asset_prefix=eq.PMP&event_type=neq.stock_take&select=asset_code,serial,event_type,scanned_at,gps_status,lat,lng,job_number&order=scanned_at.desc").then(function (r) { d.scans = r; }, function (e) { d.errors.push("scans"); }),
      getAllRows("/rest/v1/v_eq_pump_job_usage?select=pump_serial,used_at,job_reference,job_code,job_title,status&order=used_at.desc").then(function (r) { d.usage = r; }, function (e) { d.errors.push("usage"); }),
      getRows("/rest/v1/equipment_settings?select=key,value&key=in.(pump_stale_job_days,pump_stale_base_days)").then(function (r) { d.settings = r; }, function (e) { d.settings = []; })
    ]).then(function () {
      var th = staleThresholds(d.settings), bySerial = {}, byCode = {}, now = new Date().toISOString();
      d.pumps.forEach(function (p) { byCode[p.asset_code] = []; bySerial[normSerial(p.serial || p.asset_code.slice(10))] = byCode[p.asset_code]; });
      d.scans.forEach(function (e) {
        var l = byCode[e.asset_code]; if (!l) return;
        var site = staleBaseSite(e), hasGps = e.lat != null && e.lng != null;
        l.push({ at: e.scanned_at, kind: site ? "base" : e.job_number ? "job" : hasGps ? "away" : "noloc", site: site, scan: e, job: e.job_number || null });
      });
      d.usage.forEach(function (u) { var l = bySerial[normSerial(u.pump_serial)]; if (l && u.used_at) l.push({ at: u.used_at, kind: "job", usage: u, job: jobName(u) }); });
      var map = {}, incomplete = d.errors.indexOf("usage") >= 0 || d.errors.indexOf("scans") >= 0;
      d.pumps.forEach(function (p) {
        var c = staleClassify(p, byCode[p.asset_code], th, now);
        if (incomplete) { c.flagged = false; c.unknown = true; }   /* partial data could misclassify the tier */   /* a source failed to load: do not claim "no history" */
        if (p.lifecycle_status && p.lifecycle_status !== "Active") c.flagged = false;   /* decommissioned / out of service pumps are not chased */
        map[p.asset_code] = c;
      });
      return { map: map, thresholds: th, errors: d.errors, pumps: d.pumps };
    });
    staleCache.p.then(null, function () { staleCache.p = null; });
    return staleCache.p;
  }
  function staleTierLabel(r) {
    return r.tier === "job" ? "Tier 1 (last on a job)" : r.tier === "base" ? "Tier 2 (last at base)" : r.tier === "other" ? "Tier 1 threshold (location not confirmed)" : "No history";
  }
  function staleLastLine(r) {
    if (!r.last) return "No Field App job use recorded, and no scan since the scan log went live on 15 Dec 2026.";
    var l = r.last, s = "Last " + (l.usage ? "used on job" + (l.job ? " " + l.job : "") : l.kind === "base" ? "scanned at " + l.site.label : l.kind === "job" ? "scanned on job " + (l.job || "") : "scanned") +
      ": " + awst(l.at);
    return s;
  }
  function staleBadgeHtml(r) {
    if (!r || !r.flagged) return "";
    return ' <span class="badge ' + (r.tier === "none" ? "b-warn" : "b-bad") + ' stale-badge" title="' + esc(staleTierLabel(r)) + '">' + esc(r.short) + "</span>";
  }
  function staleBannerHtml(r, th) {
    if (!r) return "";
    if (!r.flagged) return "";
    var cls = r.tier === "none" ? "m-warn" : "m-bad";
    return '<div class="msg ' + cls + '" id="stalebanner" style="border-left:5px solid ' + (r.tier === "none" ? "#b26a00" : "#b3261e") + '"><b>' + esc(r.text) + "</b>" +
      '<div class="hm" style="margin-top:4px">' + esc(staleTierLabel(r)) + (r.threshold != null ? " · flag after " + r.threshold + " days" : "") + "</div>" +
      '<div class="hm">' + esc(staleLastLine(r)) + "</div></div>";
  }
  function stalePaintAsset(t) {
    if (!t || t.prefix !== "PMP") return;
    staleLoad().then(function (s) {
      if (!cur.target || cur.target.code !== t.code) return;
      var holder = document.getElementById("staleholder"); if (!holder) return;
      holder.innerHTML = s.map[t.code] && s.map[t.code].unknown ? "" : staleBannerHtml(s.map[t.code], s.thresholds);
    }, function () {});
  }
  /* Stock take lists: add the flag beside counted pumps (called after the list is drawn). */
  /* Stock take lists: add the flag beside counted pumps (called after the list is drawn). Display only. */
  function staleDecorateStockTake() {
    var lists = Array.prototype.filter.call(document.querySelectorAll("#stitemlist, #stsessitems"), function (l) { return l.querySelector("li"); });
    if (!lists.length) return;
    staleLoad().then(function (s) {
      lists.forEach(function (list) {
        if (!list.isConnected) return;
        list.querySelectorAll("li").forEach(function (li) {
          if (li.querySelector(".stale-badge")) return;
          var b = li.querySelector("b"), code = b ? b.textContent.trim().toUpperCase() : "";
          var r = code && s.map[code]; if (!r || !r.flagged) return;
          b.insertAdjacentHTML("afterend", staleBadgeHtml(r));
        });
      });
    }, function () {});
  }
  function wantsPumps() { var q = new URLSearchParams(location.search); return q.get("pumps") === "1" || /^pumps\/?$/i.test(location.pathname.replace(/^\/+/, "")); }
  function renderPumpOverview() {
    stopScanner();
    var s = getSession(); WHO.innerHTML = esc(s.user.name || s.user.email) + ' · <a href="#" id="so" style="color:#fff">sign out</a>';
    setHomeLink(true);
    document.getElementById("so").onclick = function (e) { e.preventDefault(); signOut(); };
    APP.innerHTML = '<div class="card">Loading pump overview…</div>';
    staleLoad(true).then(function (d) {
      var rows = d.pumps.map(function (p) { return { p: p, r: d.map[p.asset_code] }; });
      var active = rows.filter(function (x) { return x.p.lifecycle_status === "Active"; }), other = rows.filter(function (x) { return x.p.lifecycle_status !== "Active"; });
      function rank(x) { var r = x.r; return !r.flagged ? 3 : r.tier === "job" || r.tier === "other" ? 0 : r.tier === "none" ? 2 : 1; }
      function sortRows(a) { return a.slice().sort(function (x, y) { var d = rank(x) - rank(y); if (d) return d; d = (y.r.days || 0) - (x.r.days || 0); return d || x.p.asset_code.localeCompare(y.p.asset_code); }); }
      function table(list) {
        if (!list.length) return '<div class="hm">None.</div>';
        var h = '<ol class="hist">';
        sortRows(list).forEach(function (x) {
          var r = x.r;
          h += '<li><div><a href="/' + esc(x.p.asset_code) + '"><b>' + esc(x.p.asset_code) + "</b></a>" + (r.flagged ? staleBadgeHtml(r) : ' <span class="badge b-ok">OK</span>') +
            (x.p.label_status === "Yes" ? "" : ' <span class="badge">not labelled</span>') + "</div>" +
            '<div class="hm">' + esc(r.last ? staleLastLine(r) + (r.flagged ? "" : " · " + dayWord(r.days) + " ago") : staleLastLine(r)) + "</div></li>";
        });
        return h + "</ol>";
      }
      var nf = active.filter(function (x) { return x.r.flagged; }).length;
      var h = '<div class="card" id="pumpoverview"><b>Sampling pumps overview</b>' +
        '<div class="hm" style="margin:4px 0">Tier 1: last on a job (Field App), flag after ' + d.thresholds.job + ' days. Tier 2: last scanned at the office or Burswood yard, flag after ' + d.thresholds.base + " days." +
        (d.thresholds.fromDb ? "" : " (defaults: settings table not readable)") + "</div>" +
        '<div class="msg ' + (nf ? "m-bad" : "m-ok") + '">' + nf + " of " + active.length + " active pumps flagged.</div>" +
        (d.errors.length ? '<div class="msg m-warn">Some data could not be loaded (' + esc(d.errors.join(", ")) + "); flags may be incomplete.</div>" : "") +
        table(active) + "</div>";
      if (other.length) h += '<div class="card" id="pumpoverview-other"><b>Not active (' + other.length + ")</b>" + table(other) + "</div>";
      h += '<button class="sec" id="povhome">Equipment lookup</button>';
      APP.innerHTML = h;
      document.getElementById("povhome").onclick = function () { try { history.pushState(null, "", "/"); } catch (e) {} renderStaff(); };
    }, function (e) { APP.innerHTML = '<div class="msg m-warn">Could not load the pump overview.</div><button class="sec" onclick="location.href=\'/\'">Equipment lookup</button>'; });
  }

  /* ---------- boot ---------- */
  function boot(authNote) {
    stopScanner();
    var t = targetFromUrl(); urlTarget = t;
    var s = getSession();
    if (validSession(s)) {
      if (!t) { var st = lsGet(TARGET_KEY, null); lsDel(TARGET_KEY); if (st && Date.now() - st.at < 15 * 60000) { urlTarget = parseCode(st.code); } }
      else lsDel(TARGET_KEY);
      if (urlTarget) { try { history.replaceState(null, "", "/" + urlTarget.code); } catch (e) {} }
      return renderStaff(authNote);
    }
    if (s) lsDel(AUTH_KEY);
    if (t) { try { history.replaceState(null, "", "/" + t.code); } catch (e) {} }
    renderPublic(authNote, !!t);
  }
  window.addEventListener("popstate", function () { boot(); });
  handleAuthReturn().then(function (res) { boot(res && res.error ? res.error : null); }, function () { boot(); });
})();
