// "פרסום האתר" rocket in the admin panel (Sveltia CMS).
// The rocket is a page registered with CMS.registerCustomPage, so it sits in the CMS's own
// top bar and exists only after sign-in. Clicking it does not leave the current page: it opens
// a confirmation modal over it (the click is caught before the CMS navigates). If someone opens
// the page's address directly, the same modal opens and closing it goes back.
// Confirming does what the GitHub action "פרסום האתר" does: starts that workflow
// (.github/workflows/publish.yml), which builds master and moves production up to it.
// It uses the editor's own GitHub login (the one the CMS saved), so only people with
// write access to the repository can publish. No secret key is stored anywhere.
(function () {
  var REPO = "nitzanyiz/tel-raz";
  var WORKFLOW = "publish.yml";
  var API = "https://api.github.com/repos/" + REPO;
  var ICON = "rocket_launch";
  var PREVIEW_URL = "https://master--tel-raz.netlify.app";

  function token() {
    try {
      var user = JSON.parse(localStorage.getItem("sveltia-cms.user") || "null");
      return user && user.token ? user.token : "";
    } catch (e) {
      return "";
    }
  }

  function gh(path, options) {
    options = options || {};
    return fetch(API + path, {
      method: options.method || "GET",
      headers: {
        Authorization: "Bearer " + token(),
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  }

  // Turns a failed GitHub response into { status, message, scopes } so the modal can say why.
  async function describe(res) {
    var message = "";
    try { message = (await res.json()).message || ""; } catch (e) { /* no JSON body */ }
    return { status: res.status, message: message, scopes: res.headers.get("x-oauth-scopes") };
  }

  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function problem(res) {
    if (res.status === 401) return "ההתחברות פגה. רעננו את העמוד והתחברו מחדש.";
    if (res.status === 403 || res.status === 404) return "אין לך הרשאה לפרסם. פנו למפתח.";
    return "משהו השתבש (קוד " + res.status + "). נסו שוב, ואם זה חוזר - פנו למפתח.";
  }
  function failure(e) {
    if (!e || typeof e.status !== "number") return "אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.";
    // Technical line for the developer: GitHub's own reason and the permissions of this login.
    var detail = "GitHub: " + e.status + (e.message ? " " + e.message : "") +
      (e.scopes !== null && e.scopes !== undefined ? " | scopes: " + (e.scopes || "none") : "");
    return problem(e) + "\n" + detail;
  }

  async function pendingChanges() {
    var res = await gh("/compare/production...master");
    if (!res.ok) throw await describe(res);
    return (await res.json()).ahead_by;
  }

  async function latestRun() {
    var res = await gh("/actions/workflows/" + WORKFLOW + "/runs?event=workflow_dispatch&per_page=1");
    if (!res.ok) return null;
    var runs = (await res.json()).workflow_runs;
    return runs && runs[0] ? runs[0] : null;
  }

  // Starts the workflow and follows it to the end (up to ~6 minutes). Returns "success" | "failed" | "unknown".
  async function runPublish() {
    var before = await latestRun();
    var started = Date.now();
    var res = await gh("/actions/workflows/" + WORKFLOW + "/dispatches", { method: "POST", body: { ref: "master" } });
    if (!res.ok) throw await describe(res);
    var run = null;
    for (var i = 0; i < 72; i++) {
      await wait(5000);
      var latest = await latestRun();
      if (latest && (!before || latest.id !== before.id)) {
        run = latest;
        if (run.status === "completed") break;
      }
      if (Date.now() - started > 360000) break;
    }
    if (run && run.status === "completed") return run.conclusion === "success" ? "success" : "failed";
    return "unknown";
  }

  // ---------------------------------------------------------------- modal
  var style = document.createElement("style");
  style.textContent =
    "#publish-overlay{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.5);display:flex;" +
    "align-items:center;justify-content:center;direction:rtl;font-family:system-ui,Arial,sans-serif}" +
    "#publish-box{background:#fff;color:#1c2433;border-radius:12px;max-width:440px;width:90%;padding:24px;" +
    "box-shadow:0 10px 40px rgba(0,0,0,.4)}" +
    "#publish-box h2{margin:0 0 10px;font-size:20px}#publish-box p{margin:0 0 18px;line-height:1.6;font-size:16px;white-space:pre-line}" +
    "#publish-box p.publish-good{color:#2e7d32;font-weight:600}#publish-box p.publish-bad{color:#c62828;font-weight:600}" +
    "#publish-box a.publish-link{display:inline-block;margin:0 0 18px;font-size:16px;color:#1a56b0;font-weight:600}" +
    "#publish-actions{display:flex;gap:10px}" +
    "#publish-actions button{border-radius:8px;padding:10px 20px;font:600 15px system-ui,Arial,sans-serif;" +
    "cursor:pointer;border:1px solid #c62828;background:#fff;color:#c62828}" +
    "#publish-actions button.publish-primary{background:#c62828;color:#fff}";
  document.head.appendChild(style);

  function openModal(onClose) {
    if (document.getElementById("publish-overlay")) return;
    var overlay = document.createElement("div");
    overlay.id = "publish-overlay";
    overlay.innerHTML =
      '<div id="publish-box" role="alertdialog" aria-modal="true"><h2></h2><p></p><div id="publish-link-slot"></div><div id="publish-actions"></div></div>';
    var box = overlay.firstChild;
    var busy = false;

    function close() {
      overlay.remove();
      if (onClose) onClose();
    }
    // buttons: [{ id, label, primary, onClick }]; withPreviewLink adds a link to the preview site
    function show(title, text, kind, buttons, withPreviewLink) {
      box.querySelector("h2").textContent = title;
      var p = box.querySelector("p");
      p.textContent = text;
      p.className = kind ? "publish-" + kind : "";
      var slot = box.querySelector("#publish-link-slot");
      slot.textContent = "";
      if (withPreviewLink) {
        var a = document.createElement("a");
        a.id = "publish-preview-link";
        a.className = "publish-link";
        a.href = PREVIEW_URL;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "פתיחת התצוגה המקדימה בלשונית חדשה";
        slot.appendChild(a);
      }
      var actions = box.querySelector("#publish-actions");
      actions.textContent = "";
      (buttons || []).forEach(function (b) {
        var el = document.createElement("button");
        el.type = "button";
        el.id = b.id;
        el.textContent = b.label;
        if (b.primary) el.className = "publish-primary";
        el.onclick = b.onClick;
        actions.appendChild(el);
      });
    }
    var closeBtn = { id: "publish-close", label: "סגירה", onClick: close };

    overlay.addEventListener("click", function (e) { if (e.target === overlay && !busy) close(); });
    document.addEventListener("keydown", function onKey(e) {
      if (!document.body.contains(overlay)) return document.removeEventListener("keydown", onKey);
      if (e.key === "Escape" && !busy) close();
    });
    document.body.appendChild(overlay);

    async function confirmed() {
      busy = true;
      show("מפרסם...", "הפרסום התחיל. זה לוקח כדקה-שתיים, אפשר להישאר כאן.", "", []);
      try {
        var result = await runPublish();
        busy = false;
        if (result === "success") show("הפרסום הצליח", "האתר האמיתי יתעדכן תוך דקה בערך.", "good", [closeBtn]);
        else if (result === "failed") show("הפרסום נכשל", "האתר האמיתי לא השתנה. אל תנסו שוב ושוב - פנו למפתח.", "bad", [closeBtn]);
        else show("הפרסום עדיין רץ", "בדקו שוב בעוד כמה דקות. אם האתר לא התעדכן - פנו למפתח.", "", [closeBtn]);
      } catch (e) {
        busy = false;
        show("הפרסום לא התחיל", failure(e), "bad", [closeBtn]);
      }
    }

    async function start() {
      busy = true;
      show("בודק...", "בודק אם יש שינויים שממתינים לפרסום.", "", []);
      try {
        var pending = await pendingChanges();
        busy = false;
        if (pending === 0) {
          show("אין מה לפרסם", "אין שינויים לפרסום. האתר האמיתי כבר מעודכן.", "", [closeBtn]);
        } else {
          show(
            "לפרסם את האתר?",
            "כל השינויים ששמרתם יעלו עכשיו לאתר האמיתי (tel-raz.com) ויהיו גלויים ללקוחות. " +
              "בדקתם אותם בתצוגה המקדימה? כל פרסום נספר במכסה החודשית.",
            "",
            [
              { id: "publish-yes", label: "כן, לפרסם", primary: true, onClick: confirmed },
              { id: "publish-cancel", label: "ביטול", onClick: close },
            ],
            true
          );
          var cancel = document.getElementById("publish-cancel");
          if (cancel) cancel.focus();
        }
      } catch (e) {
        busy = false;
        show("לא ניתן לבדוק", failure(e), "bad", [closeBtn]);
      }
    }
    start();
  }

  // Catch a click on the rocket before the CMS navigates to its page, and show the modal instead.
  document.addEventListener(
    "click",
    function (e) {
      var item = e.target && e.target.closest ? e.target.closest('[aria-label="Switch Page"] a, [aria-label="Switch Page"] button, [aria-label="Switch Page"] [role="tab"]') : null;
      if (!item || (item.textContent || "").indexOf(ICON) === -1) return;
      e.preventDefault();
      e.stopPropagation();
      openModal();
    },
    true
  );

  // Fallback: the page itself (opened by its address) shows the same modal, and closing goes back.
  function PublishPage() {
    var React = window.CMS.React;
    React.useEffect(function () {
      openModal(function () {
        if (window.history.length > 1) window.history.back();
        else window.location.hash = "#/collections";
      });
    }, []);
    return React.createElement("div");
  }

  window.CMS.registerCustomPage({ id: "publish", label: "פרסום האתר", icon: ICON, component: PublishPage });
})();
