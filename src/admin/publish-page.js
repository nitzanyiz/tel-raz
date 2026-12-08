// "פרסום האתר" page inside the admin panel (Sveltia CMS), added with CMS.registerCustomPage:
// it appears in the CMS's own main menu, and only after sign-in.
// Its red button does what the GitHub action "פרסום האתר" does: it starts that workflow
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

  // Starts the workflow and follows it to the end (up to ~6 minutes). Reports through say(text, kind).
  async function runPublish(say) {
    var before = await latestRun();
    var started = Date.now();
    var res = await gh("/actions/workflows/" + WORKFLOW + "/dispatches", { method: "POST", body: { ref: "master" } });
    if (!res.ok) throw res;
    say("הפרסום התחיל... זה לוקח כדקה-שתיים.", "info");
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
      say("הפרסום עדיין רץ או לא התחיל. בדקו שוב בעוד כמה דקות; אם האתר לא התעדכן - פנו למפתח.", "info");
    }
  }

  var COLORS = { info: "#1c2433", good: "#2e7d32", bad: "#c62828" };

  function PublishPage() {
    var React = window.CMS.React;
    var h = React.createElement;
    // step: idle | checking | confirm | running
    var st = React.useState({ step: "idle", text: "", kind: "info" });
    var state = st[0], setState = st[1];
    var say = function (text, kind) { setState({ step: state.step, text: text, kind: kind }); };

    async function start() {
      setState({ step: "checking", text: "", kind: "info" });
      try {
        var pending = await pendingChanges();
        if (pending === 0) {
          setState({ step: "idle", text: "אין שינויים לפרסום. האתר האמיתי כבר מעודכן.", kind: "info" });
        } else {
          setState({ step: "confirm", text: "", kind: "info" });
        }
      } catch (e) {
        setState({ step: "idle", text: e && typeof e.status === "number" ? problem(e) : "אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.", kind: "bad" });
      }
    }

    async function confirmed() {
      setState({ step: "running", text: "", kind: "info" });
      var report = function (text, kind) { setState({ step: "running", text: text, kind: kind }); };
      try {
        await runPublish(report);
        setState(function (s) { return { step: "idle", text: s.text, kind: s.kind }; });
      } catch (e) {
        setState({ step: "idle", text: e && typeof e.status === "number" ? problem(e) : "אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.", kind: "bad" });
      }
    }

    var btn = function (label, onClick, extra) {
      return h("button", Object.assign({
        type: "button",
        onClick: onClick,
        style: Object.assign({ background: "#c62828", color: "#fff", border: "1px solid #c62828", borderRadius: 8,
          padding: "12px 24px", font: "600 16px system-ui, Arial, sans-serif", cursor: "pointer" }, extra && extra.style),
      }, extra && extra.props), label);
    };

    var busy = state.step === "checking" || state.step === "running";
    var children = [
      h("h1", { key: "t", style: { margin: "0 0 12px", fontSize: 26 } }, "פרסום האתר"),
      h("p", { key: "p", style: { margin: "0 0 20px", lineHeight: 1.6, fontSize: 16 } },
        "כל מה ששמרתם עד עכשיו מופיע בתצוגה המקדימה. הכפתור הזה מעלה אותו לאתר האמיתי (tel-raz.com)."),
    ];

    if (state.step === "confirm") {
      children.push(
        h("div", { key: "c", role: "alertdialog", style: { border: "2px solid #c62828", borderRadius: 12, padding: 20, maxWidth: 480, background: "#fff5f5", marginBottom: 16 } },
          h("h2", { style: { margin: "0 0 8px", fontSize: 20 } }, "לפרסם את האתר?"),
          h("p", { style: { margin: "0 0 16px", lineHeight: 1.6 } },
            "כל השינויים ששמרתם יעלו עכשיו לאתר האמיתי ויהיו גלויים ללקוחות. בדקתם אותם בתצוגה המקדימה? כל פרסום נספר במכסה החודשית."),
          h("div", { style: { display: "flex", gap: 10 } },
            btn("כן, לפרסם", confirmed, { props: { id: "publish-yes" } }),
            btn("ביטול", function () { setState({ step: "idle", text: "", kind: "info" }); },
              { style: { background: "#fff", color: "#c62828" }, props: { id: "publish-cancel" } })))
      );
    } else {
      children.push(btn(busy ? "רגע..." : "פרסום האתר", start, { props: { id: "publish-start", disabled: busy }, style: busy ? { opacity: 0.6, cursor: "default" } : {} }));
    }

    if (state.text) {
      children.push(h("p", { key: "m", id: "publish-message", role: "status", style: { marginTop: 16, fontSize: 16, fontWeight: 600, color: COLORS[state.kind] || COLORS.info } }, state.text));
    }

    return h("div", { dir: "rtl", style: { padding: 32, fontFamily: "system-ui, Arial, sans-serif", color: "#1c2433" } }, children);
  }

  window.CMS.registerCustomPage({ id: "publish", label: "פרסום האתר", icon: "rocket_launch", component: PublishPage });
})();
