(function () {
  // Receives the PDF once, right after upload
  var INGEST_WEBHOOK_URL = "https://mayureshpandit.app.n8n.cloud/webhook-test/21fdc184-d734-4466-a58f-92675ac748d7";
  // Receives only the typed message, once per turn
  var CHAT_WEBHOOK_URL = "https://mayureshpandit.app.n8n.cloud/webhook-test/a4b0841d-42fc-4651-9019-bc25b8dbb9b0";

  var dropZone = document.getElementById("drop-zone");
  var fileInput = document.getElementById("file-input");
  var viewer = document.getElementById("viewer");
  var pdfFrame = document.getElementById("pdf-frame");
  var replaceBtn = document.getElementById("replace-btn");
  var openLink = document.getElementById("open-link");
  var uploadBtn = document.getElementById("upload-btn");
  var docHeader = document.getElementById("doc-header");
  var docStatus = document.getElementById("doc-status");
  var indexProgress = document.getElementById("index-progress");
  var start = document.getElementById("start");
  var fileNameEl = document.getElementById("file-name");
  var fileSizeEl = document.getElementById("file-size");
  var uploadError = document.getElementById("upload-error");
  var uploadErrorText = document.getElementById("upload-error-text");
  var uploadRetry = document.getElementById("upload-retry");
  var layout = document.getElementById("layout");
  var viewButtons = document.querySelectorAll(".view-btn");
  var chatStatus = document.getElementById("chat-status");
  var jumpBtn = document.getElementById("jump-btn");
  var messages = document.getElementById("messages");
  var suggestions = document.getElementById("suggestions");
  var chatForm = document.getElementById("chat-form");
  var chatInput = document.getElementById("chat-input");
  var sendBtn = document.getElementById("send-btn");

  var currentUrl = null;
  var indexing = false; // an upload is being ingested
  var ready = false;    // a contract has been ingested and can be queried
  var pending = false;

  var failedFile = null; // last file whose ingestion failed, for "Try again"

  // ---------- Small screens: one pane at a time ----------
  function setView(view) {
    layout.dataset.view = view;
    viewButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.view === view));
    });
  }
  viewButtons.forEach(function (b) {
    b.addEventListener("click", function () { setView(b.dataset.view); });
  });

  // ---------- Contract upload and preview ----------
  function showError(text) {
    uploadErrorText.textContent = text;
    uploadError.hidden = !text;
    uploadRetry.hidden = !failedFile;
    if (text) setView("document"); // the banner lives in the document pane
  }

  function setDocStatus(text, kind) {
    docStatus.textContent = text;
    docStatus.className = "badge badge-" + kind;
  }

  function formatSize(bytes) {
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function loadFile(file) {
    // One upload at a time: overlapping ingestions would race on the shared vector store
    if (!file || indexing) return;
    var isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      showError("That file isn't a PDF. Please choose a PDF contract.");
      return;
    }
    failedFile = null;
    showError("");

    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(file);
    pdfFrame.src = currentUrl;
    openLink.href = currentUrl;

    fileNameEl.textContent = file.name;
    fileNameEl.title = file.name;
    fileSizeEl.textContent = formatSize(file.size);

    docHeader.hidden = false;
    start.hidden = true;
    viewer.hidden = false;

    ingest(file);
  }

  // Send the PDF to the ingestion webhook; chat stays locked until it succeeds
  function ingest(file) {
    indexing = true;
    ready = false;
    replaceBtn.disabled = true;
    uploadBtn.disabled = true;
    indexProgress.hidden = false;
    setDocStatus("Indexing…", "info");
    clearRetries();
    suggestions.hidden = true;
    chatInput.placeholder = "Indexing contract…";
    updateInputState();
    var status = addMessage("Indexing contract…", "bot");

    var form = new FormData();
    form.append("data", file, file.name);

    fetch(INGEST_WEBHOOK_URL, { method: "POST", body: form })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        ready = true;
        setDocStatus("Indexed", "success");
        suggestions.hidden = false;
        chatInput.placeholder = "Ask about this contract…";
        addMessage("Loaded " + file.name + ". What would you like to know?", "bot");
      })
      .catch(function (err) {
        chatInput.placeholder = "Upload a contract first…";
        setDocStatus("Not indexed", "danger");
        failedFile = file;
        showError("Couldn't index " + file.name + " (" + err.message + "). Try again, or use Replace file to choose another PDF.");
      })
      .then(function () {
        status.remove();
        indexing = false;
        replaceBtn.disabled = false;
        uploadBtn.disabled = false;
        indexProgress.hidden = true;
        updateInputState();
      });
  }

  function pickFile() { fileInput.click(); }

  dropZone.addEventListener("click", pickFile);
  dropZone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pickFile();
    }
  });
  replaceBtn.addEventListener("click", pickFile);
  uploadBtn.addEventListener("click", pickFile);
  uploadRetry.addEventListener("click", function () {
    if (failedFile) loadFile(failedFile);
  });
  fileInput.addEventListener("change", function () {
    loadFile(fileInput.files[0]);
    fileInput.value = ""; // allow choosing the same file again
  });

  // Drag and drop works on the whole contract area, even with a PDF showing
  var contractBody = document.querySelector(".contract-body");
  ["dragenter", "dragover"].forEach(function (evt) {
    contractBody.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.add("dragover");
    });
  });
  ["dragleave", "drop"].forEach(function (evt) {
    contractBody.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.remove("dragover");
    });
  });
  contractBody.addEventListener("drop", function (e) {
    loadFile(e.dataTransfer.files[0]);
  });

  // ---------- Chat ----------
  function scrollToEnd() {
    messages.scrollTop = messages.scrollHeight;
    jumpBtn.hidden = true;
  }

  function nearEnd() {
    return messages.scrollHeight - messages.scrollTop - messages.clientHeight < 80;
  }

  // Follow new messages unless the reader has scrolled up
  function append(el) {
    var follow = nearEnd();
    messages.appendChild(el);
    if (follow) scrollToEnd();
    else jumpBtn.hidden = false;
  }
  messages.addEventListener("scroll", function () {
    if (nearEnd()) jumpBtn.hidden = true;
  });
  jumpBtn.addEventListener("click", scrollToEnd);

  function addMessage(text, who) {
    var el = document.createElement("div");
    el.className = "msg " + who;
    el.textContent = text; // never parsed as HTML
    append(el);
    return el;
  }

  // One citation: a compact row that expands to the full text
  function buildSource(text, number, open) {
    var li = document.createElement("li");
    var row = document.createElement("button");
    row.type = "button";
    row.className = "source-row";
    var name = document.createElement("span");
    name.className = "source-name";
    name.textContent = "Source " + number;
    var preview = document.createElement("span");
    preview.className = "source-preview";
    preview.textContent = text;
    row.appendChild(name);
    row.appendChild(preview);
    var body = document.createElement("p");
    body.className = "source-body";
    body.textContent = text;

    function setOpen(on) {
      row.setAttribute("aria-expanded", String(on));
      body.hidden = !on;
    }
    row.addEventListener("click", function () { setOpen(body.hidden); });
    setOpen(open);
    li.appendChild(row);
    li.appendChild(body);
    return li;
  }

  // Assistant reply: answer, then sources, then reasoning (all via textContent)
  function addAnswer(data) {
    var el = document.createElement("div");
    el.className = "msg bot answer";

    var resp = document.createElement("p");
    resp.className = "answer-text";
    resp.textContent = data.response;
    el.appendChild(resp);

    if (data.citation.length) {
      var label = document.createElement("p");
      label.className = "answer-label";
      label.textContent = "Sources (" + data.citation.length + ")";
      el.appendChild(label);
      var list = document.createElement("ul");
      list.className = "sources";
      data.citation.forEach(function (c, i) {
        list.appendChild(buildSource(c, i + 1, data.citation.length <= 2));
      });
      el.appendChild(list);
    }

    if (data.reasoning) {
      var details = document.createElement("details");
      details.className = "reasoning";
      var summary = document.createElement("summary");
      summary.textContent = "Model reasoning";
      details.appendChild(summary);
      var rt = document.createElement("p");
      rt.textContent = data.reasoning;
      details.appendChild(rt);
      el.appendChild(details);
    }

    append(el);
  }

  function addTyping() {
    var el = document.createElement("div");
    el.className = "msg bot typing";
    el.setAttribute("aria-label", "Assistant is typing");
    el.innerHTML = "<span></span><span></span><span></span>";
    append(el);
    return el;
  }

  // Accepts the documented object, or n8n variants (single-item array, JSON string)
  function normalize(payload) {
    if (typeof payload === "string") payload = JSON.parse(payload);
    if (Array.isArray(payload)) payload = payload[0];
    if (!payload || typeof payload.response !== "string") {
      throw new Error("Unexpected response shape");
    }
    return {
      response: payload.response,
      citation: Array.isArray(payload.citation) ? payload.citation.map(String) : [],
      reasoning: typeof payload.reasoning === "string" ? payload.reasoning : ""
    };
  }

  function setPending(on) {
    pending = on;
    updateInputState();
  }

  function updateInputState() {
    chatInput.disabled = pending || !ready;
    chatStatus.textContent = indexing ? "Indexing…" : !ready ? "Upload a contract first" : pending ? "Waiting for answer…" : "Ready";
    chatStatus.classList.toggle("is-ready", ready && !pending);
    updateSendState();
  }

  // Only the latest failed question can be retried
  function clearRetries() {
    messages.querySelectorAll(".retry-btn").forEach(function (b) { b.remove(); });
  }

  function addRetry(errorEl, text) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-secondary retry-btn";
    btn.textContent = "Retry";
    btn.addEventListener("click", function () {
      if (pending || !ready) return;
      errorEl.remove();
      ask(text);
    });
    errorEl.appendChild(btn);
  }

  function send(text) {
    text = text.trim();
    if (!text || pending) return;

    if (!ready) {
      addMessage(text, "user");
      addMessage("Please upload a PDF contract first, then ask your question.", "bot");
      return;
    }

    clearRetries();
    addMessage(text, "user");
    scrollToEnd();
    ask(text);
  }

  // Sends one question; Retry reuses this with the same text
  function ask(text) {
    var typing = addTyping();
    setPending(true);

    var form = new FormData();
    form.append("message", text);

    fetch(CHAT_WEBHOOK_URL, { method: "POST", body: form })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (body) {
        var data = normalize(JSON.parse(body));
        typing.remove();
        addAnswer(data);
      })
      .catch(function (err) {
        typing.remove();
        var errorEl = addMessage("Sorry, I couldn't get an answer from the contract service (" + err.message + "). Please try again.", "bot error-msg");
        if (ready) addRetry(errorEl, text);
      })
      .then(function () {
        setPending(false);
        chatInput.focus();
      });
  }

  function updateSendState() {
    sendBtn.disabled = pending || !ready || chatInput.value.trim() === "";
  }

  function growInput() {
    chatInput.style.height = "auto";
    chatInput.style.height = Math.min(chatInput.scrollHeight, 148) + "px"; // about 6 lines
  }

  chatInput.addEventListener("input", function () {
    updateSendState();
    growInput();
  });
  // Enter sends, Shift+Enter adds a line; Enter that confirms an IME choice does neither
  chatInput.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    if (!sendBtn.disabled) chatForm.requestSubmit();
  });
  chatForm.addEventListener("submit", function (e) {
    e.preventDefault();
    send(chatInput.value);
    chatInput.value = "";
    updateSendState();
    growInput();
    chatInput.focus();
  });

  suggestions.addEventListener("click", function (e) {
    if (e.target.classList.contains("chip")) send(e.target.textContent);
  });

  updateInputState(); // locked until a contract is ingested
})();
