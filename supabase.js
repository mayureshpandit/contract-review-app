// Minimal Supabase REST client. Uses only the public anon key from config.js;
// row-level security on the database decides what that key may do.
(function () {
  var config = window.APP_CONFIG || {};
  var url = /^https:\/\//.test(config.SUPABASE_URL || "") ? config.SUPABASE_URL.replace(/\/$/, "") : "";
  var base = url ? url + "/rest/v1/" : "";
  var key = config.SUPABASE_ANON_KEY || "";
  // Refuse privileged keys: they would bypass row-level security for every visitor
  if (/^sb_secret_/.test(key) || /"role"\s*:\s*"service_role"/.test(decodeRole(key))) {
    console.error("config.js holds a privileged Supabase key. Use the anon key instead.");
    key = "";
  }
  function decodeRole(k) {
    try { return atob(k.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")); } catch (e) { return ""; }
  }
  var TIMEOUT_MS = 15000;

  function request(path, options) {
    if (!base || !key) return Promise.reject(new Error("Supabase isn't configured (check config.js)"));
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS);
    var headers = { apikey: key, "Content-Type": "application/json" };
    Object.assign(headers, options && options.headers);
    return fetch(base + path, {
      method: (options && options.method) || "GET",
      headers: headers,
      body: options && options.body ? JSON.stringify(options.body) : undefined,
      signal: ctrl.signal
    })
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (t) {
            var err = new Error("Supabase HTTP " + res.status);
            err.detail = t;
            throw err;
          });
        }
        return res.status === 204 || res.status === 201 ? null : res.json();
      })
      .finally(function () { clearTimeout(timer); });
  }

  // Insert one row; asks for no row back, so INSERT-only tables work
  function insert(table, row) {
    return request(table, { method: "POST", body: row, headers: { Prefer: "return=minimal" } });
  }

  // GET with query params, e.g. select("chat_messages", { select: "id", limit: 10 })
  function select(table, params) {
    return request(table + "?" + new URLSearchParams(params).toString());
  }

  window.db = { insert: insert, select: select, configured: Boolean(base && key) };

  // ---------- Chat persistence ----------
  var HISTORY_LIMIT = 200;

  window.ChatStore = {
    // Fire-and-forget from the caller's point of view; resolves/rejects for logging only
    save: function (entry) {
      return insert("chat_messages", {
        contract_name: entry.contract_name,
        question: entry.question,
        response: entry.response,
        citation: entry.citation && entry.citation.length ? entry.citation : null,
        reasoning: entry.reasoning ? entry.reasoning : null
      }).then(function () {
        document.dispatchEvent(new CustomEvent("chat:saved", { detail: { contract_name: entry.contract_name } }));
      });
    },

    // One row per contract, most recent activity first
    listContracts: function () {
      return select("chat_contracts", {
        select: "contract_name,question_count,last_message_at",
        order: "last_message_at.desc",
        limit: "100"
      });
    },

    // The latest 200 turns for one contract, returned oldest first
    loadConversation: function (contractName) {
      return select("chat_messages", {
        select: "id,question,response,citation,reasoning,created_at",
        contract_name: "eq." + contractName,
        order: "created_at.desc",
        limit: String(HISTORY_LIMIT)
      }).then(function (rows) { return rows.reverse(); });
    }
  };
})();
