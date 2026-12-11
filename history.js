// Chat history drawer: contracts list -> one contract's saved conversation.
// Reads go through ChatStore (public key + the chat_messages SELECT policy).
(function () {
  var openBtn = document.getElementById("history-btn");
  var drawer = document.getElementById("history-drawer");
  var head = document.getElementById("history-head");
  var title = document.getElementById("history-title");
  var backBtn = document.getElementById("history-back");
  var closeBtn = document.getElementById("history-close");
  var loading = document.getElementById("history-loading");
  var empty = document.getElementById("history-empty");
  var errorBox = document.getElementById("history-error");
  var errorText = document.getElementById("history-error-text");
  var retryBtn = document.getElementById("history-retry");
  var list = document.getElementById("history-list");
  var thread = document.getElementById("history-thread");

  var view = "list";      // "list" or "thread"
  var current = null;     // contract name shown in thread view
  var requestId = 0;      // ignore answers to superseded requests

  var dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
  function formatTime(iso) { return dateFmt.format(new Date(iso)); }

  function show(state) {
    loading.hidden = state !== "loading";
    empty.hidden = state !== "empty";
    errorBox.hidden = state !== "error";
    list.hidden = state !== "list";
    thread.hidden = state !== "thread";
  }

  function fail(message) {
    errorText.textContent = message;
    show("error");
  }

  function setHeader() {
    var inThread = view === "thread";
    title.textContent = inThread ? current : "Chat history";
    title.title = inThread ? current : "";
    backBtn.hidden = !inThread;
    head.classList.toggle("has-back", inThread);
  }

  // ---------- Contracts list ----------
  function loadList() {
    empty.querySelector(".history-empty-title").textContent = "No chat history yet";
    view = "list";
    current = null;
    setHeader();
    show("loading");
    var id = ++requestId;
    window.ChatStore.listContracts()
      .then(function (rows) {
        if (id !== requestId) return;
        if (!rows.length) { show("empty"); return; }
        list.replaceChildren.apply(list, rows.map(buildItem));
        show("list");
      })
      .catch(function (err) {
        if (id !== requestId) return;
        console.warn("Chat history list failed:", err.message, err.detail || "");
        fail("Couldn't load your chat history. Check your connection and try again.");
      });
  }

  function buildItem(row) {
    var li = document.createElement("li");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-item";
    var name = document.createElement("span");
    name.className = "history-name";
    name.textContent = row.contract_name;
    var meta = document.createElement("span");
    meta.className = "history-meta";
    var n = row.question_count;
    meta.textContent = n + (n === 1 ? " question" : " questions") + " · Last message " + formatTime(row.last_message_at);
    btn.appendChild(name);
    btn.appendChild(meta);
    btn.addEventListener("click", function () { loadThread(row.contract_name); });
    li.appendChild(btn);
    return li;
  }

  // ---------- One contract's conversation ----------
  function loadThread(name) {
    view = "thread";
    current = name;
    setHeader();
    show("loading");
    backBtn.focus();
    var id = ++requestId;
    window.ChatStore.loadConversation(name)
      .then(function (rows) {
        if (id !== requestId) return;
        if (!rows.length) {
          empty.querySelector(".history-empty-title").textContent = "No saved questions for this contract";
          show("empty");
          return;
        }
        var chat = window.ContractChat;
        var nodes = [];
        rows.forEach(function (row) {
          var when = document.createElement("p");
          when.className = "history-turn-time";
          when.textContent = formatTime(row.created_at);
          nodes.push(when, chat.buildUserMessage(row.question), chat.buildAnswer(chat.rowToAnswer(row)));
        });
        thread.replaceChildren.apply(thread, nodes);
        show("thread");
      })
      .catch(function (err) {
        if (id !== requestId) return;
        console.warn("Chat history thread failed:", err.message, err.detail || "");
        fail("Couldn't load this conversation. Check your connection and try again.");
      });
  }

  function refresh() {
    if (view === "thread") loadThread(current);
    else loadList();
  }

  // ---------- Open and close ----------
  openBtn.addEventListener("click", function () {
    drawer.showModal();
    loadList(); // always fresh, so new turns appear without a manual refresh
    closeBtn.focus();
  });
  closeBtn.addEventListener("click", function () { drawer.close(); });
  backBtn.addEventListener("click", function () {
    view = "list";
    refresh();
    closeBtn.focus(); // the back button hides itself
  });
  retryBtn.addEventListener("click", refresh);
  drawer.addEventListener("click", function (e) { if (e.target === drawer) drawer.close(); });
  drawer.addEventListener("close", function () {
    requestId++; // drop answers that arrive after closing
    openBtn.focus();
  });

  // A turn was saved while the drawer is open: show it
  document.addEventListener("chat:saved", function (e) {
    if (!drawer.open) return;
    if (view === "list" || current === e.detail.contract_name) refresh();
  });
})();
