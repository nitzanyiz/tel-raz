// Red "פרסום האתר" button inside the admin panel (Sveltia CMS).
// It does what the GitHub action "פרסום האתר" does: it starts that workflow
// (.github/workflows/publish.yml), which builds master and moves production up to it.
// It uses the editor's own GitHub login (the one the CMS saved), so only people with
// write access to the repository can publish. No secret key is stored anywhere.
(function () {
  var REPO = "nitzanyiz/tel-raz";
  var WORKFLOW = "publish.yml";
  var API = "https://api.github.com/repos/" + REPO;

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

  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // ---------------------------------------------------------------- UI
  var style = document.createElement("style");
  style.textContent =
    "#pub-btn{position:fixed;left:20px;bottom:20px;z-index:2147483000;background:#c62828;color:#fff;border:0;" +
    "border-radius:8px;padding:12px 22px;font:600 16px/1 system-ui,Arial,sans-serif;cursor:pointer;" +
    "box-shadow:0 4px 14px rgba(0,0,0,.3)}" +
    "#pub-btn:hover{background:#a51f1f}#pub-btn:disabled{opacity:.6;cursor:default}" +
    "#pub-overlay{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.5);display:flex;" +
    "align-items:center;justify-content:center;direction:rtl;font-family:system-ui,Arial,sans-serif}" +
    "#pub-box{background:#fff;color:#1c2433;border-radius:12px;max-width:440px;width:90%;padding:24px;" +
    "box-shadow:0 10px 40px rgba(0,0,0,.4)}" +
    "#pub-box h2{margin:0 0 10px;font-size:20px}#pub-box p{margin:0 0 18px;line-height:1.6;font-size:16px}" +
    "#pub-actions{display:flex;gap:10px;justify-content:flex-start}" +
    "#pub-actions button{border-radius:8px;padding:10px 20px;font:600 15px system-ui,Arial,sans-serif;cursor:pointer;" +
    "border:1px solid #c62828}" +
    "#pub-ok{background:#c62828;color:#fff}#pub-cancel{background:#fff;color:#c62828}" +
    "#pub-toast{position:fixed;left:20px;bottom:76px;z-index:2147483000;max-width:320px;direction:rtl;" +
    "background:#1c2433;color:#fff;border-radius:8px;padding:12px 16px;font:15px/1.5 system-ui,Arial,sans-serif;" +
    "box-shadow:0 4px 14px rgba(0,0,0,.3)}#pub-toast.pub-bad{background:#c62828}#pub-toast.pub-good{background:#2e7d32}";
  document.head.appendChild(style);

  var button = document.createElement("button");
  button.id = "pub-btn";
  button.type = "button";
  button.textContent = "פרסום האתר";
  button.hidden = true;
  document.body.appendChild(button);

  var toast;
  function say(text, kind) {
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "pub-toast";
      document.body.appendChild(toast);
    }
    toast.className = kind ? "pub-" + kind : "";
    toast.textContent = text;
    toast.hidden = false;
  }
  function hideSay() { if (toast) toast.hidden = true; }

  function confirmBox(title, text, okLabel) {
    return new Promise(function (resolve) {
      var overlay = document.createElement("div");
      overlay.id = "pub-overlay";
      overlay.innerHTML =
        '<div id="pub-box" role="dialog" aria-modal="true"><h2></h2><p></p>' +
        '<div id="pub-actions"><button id="pub-ok" type="button"></button>' +
        '<button id="pub-cancel" type="button">ביטול</button></div></div>';
      overlay.querySelector("h2").textContent = title;
      overlay.querySelector("p").textContent = text;
      var ok = overlay.querySelector("#pub-ok");
      ok.textContent = okLabel;
      function done(value) { overlay.remove(); resolve(value); }
      ok.onclick = function () { done(true); };
      overlay.querySelector("#pub-cancel").onclick = function () { done(false); };
      overlay.addEventListener("click", function (e) { if (e.target === overlay) done(false); });
      document.body.appendChild(overlay);
      overlay.querySelector("#pub-cancel").focus();
    });
  }

  // ---------------------------------------------------------------- logic
  function problem(res) {
    if (res.status === 401) return "ההתחברות פגה. רעננו את העמוד והתחברו מחדש.";
    if (res.status === 403 || res.status === 404) return "אין לך הרשאה לפרסם. פנו למפתח.";
    return "משהו השתבש (קוד " + res.status + "). נסו שוב, ואם זה חוזר - פנו למפתח.";
  }

  async function pendingChanges() {
    var res = await gh("/compare/production...master");
    if (!res.ok) throw res;
    return (await res.json()).ahead_by;
  }

  async function latestRun() {
    var res = await gh("/actions/workflows/" + WORKFLOW + "/runs?event=workflow_dispatch&per_page=1");
    if (!res.ok) return null;
    var runs = (await res.json()).workflow_runs;
    return runs && runs[0] ? runs[0] : null;
  }

  async function publish() {
    button.disabled = true;
    hideSay();
    try {
      var pending = await pendingChanges();
      if (pending === 0) {
        say("אין שינויים לפרסום. האתר האמיתי כבר מעודכן.");
        return;
      }
      var yes = await confirmBox(
        "לפרסם את האתר?",
        "כל השינויים ששמרתם יעלו עכשיו לאתר האמיתי (tel-raz.com) ויהיו גלויים ללקוחות. " +
          "בדקתם אותם בתצוגה המקדימה? כל פרסום נספר במכסה החודשית.",
        "כן, לפרסם"
      );
      if (!yes) return;

      var before = await latestRun();
      var started = Date.now();
      var res = await gh("/actions/workflows/" + WORKFLOW + "/dispatches", { method: "POST", body: { ref: "master" } });
      if (!res.ok) throw res;
      say("הפרסום התחיל... זה לוקח כדקה-שתיים.");

      // Wait for the new run to appear, then follow it to the end (up to ~6 minutes).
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
      if (run && run.status === "completed" && run.conclusion === "success") {
        say("הפרסום הצליח. האתר האמיתי יתעדכן תוך דקה בערך.", "good");
      } else if (run && run.status === "completed") {
        say("הפרסום נכשל, והאתר האמיתי לא השתנה. אל תנסו שוב ושוב - פנו למפתח.", "bad");
      } else {
        say("הפרסום עדיין רץ או לא התחיל. בדקו שוב בעוד כמה דקות; אם האתר לא התעדכן - פנו למפתח.");
      }
    } catch (e) {
      say(e && typeof e.status === "number" ? problem(e) : "אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.", "bad");
    } finally {
      button.disabled = false;
    }
  }

  button.addEventListener("click", publish);

  // Show the button only while someone is signed in to the CMS.
  function refresh() { button.hidden = !token(); }
  refresh();
  setInterval(refresh, 2000);
})();
