(function () {
  // Saves one entry to the Supabase `feedback` table (insert-only for the public key).
  // The database re-checks rating, length and email format, so bad input is rejected there too.
  function submitFeedback(entry) {
    return window.db.insert("feedback", {
      rating: entry.rating,
      feedback: entry.comment,
      name: entry.name,
      email: entry.email
    });
  }

  var openBtn = document.getElementById("feedback-btn");
  var drawer = document.getElementById("feedback-drawer");
  var closeBtn = document.getElementById("feedback-close");
  var cancelBtn = document.getElementById("feedback-cancel");
  var doneBtn = document.getElementById("feedback-done");
  var form = document.getElementById("feedback-form");
  var submitBtn = document.getElementById("feedback-submit");
  var submitText = submitBtn.querySelector(".btn-text");
  var formError = document.getElementById("feedback-error");
  var success = document.getElementById("feedback-success");

  var ratingField = document.getElementById("fb-rating-field");
  var comment = document.getElementById("fb-comment");
  var nameInput = document.getElementById("fb-name");
  var email = document.getElementById("fb-email");

  var submitting = false;
  var attempted = false; // re-check fields as they change only after a first submit

  // ---------- Open and close ----------
  function open() {
    if (!success.hidden) reset(); // start fresh after a sent form; otherwise keep the draft
    drawer.showModal();
    var first = form.querySelector('input[name="rating"]:checked') || form.querySelector('input[name="rating"]');
    first.focus();
  }

  function close() {
    if (submitting) return; // a send in progress can't be abandoned halfway
    drawer.close();
  }

  function reset() {
    form.reset();
    attempted = false;
    clearErrors();
    formError.hidden = true;
    success.hidden = true;
    form.hidden = false;
  }

  openBtn.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  cancelBtn.addEventListener("click", close);
  doneBtn.addEventListener("click", close);
  drawer.addEventListener("cancel", function (e) { // Esc
    if (submitting) e.preventDefault();
  });
  drawer.addEventListener("click", function (e) { // backdrop
    if (e.target === drawer) close();
  });
  drawer.addEventListener("close", function () {
    // Keep a draft's values for next time, but not its error messages
    attempted = false;
    clearErrors();
    formError.hidden = true;
    openBtn.focus();
  });

  // ---------- Validation ----------
  function setError(id, control, message) {
    var el = document.getElementById(id);
    el.textContent = message;
    el.hidden = !message;
    control.setAttribute("aria-invalid", message ? "true" : "false");
  }

  function clearErrors() {
    setError("fb-rating-error", ratingField, "");
    setError("fb-comment-error", comment, "");
    setError("fb-email-error", email, "");
  }

  function rating() {
    var checked = form.querySelector('input[name="rating"]:checked');
    return checked ? Number(checked.value) : null;
  }

  // Returns the first invalid control, or null when the form is valid
  function validate() {
    var firstInvalid = null;

    var r = rating();
    var ratingMsg = Number.isInteger(r) && r >= 1 && r <= 5 ? "" : "Choose a rating from 1 to 5.";
    setError("fb-rating-error", ratingField, ratingMsg);
    if (ratingMsg) firstInvalid = form.querySelector('input[name="rating"]');

    var commentMsg = comment.value.trim() ? "" : "Enter your feedback.";
    setError("fb-comment-error", comment, commentMsg);
    if (commentMsg && !firstInvalid) firstInvalid = comment;

    var emailValue = email.value.trim();
    var emailOk = !emailValue || (email.checkValidity() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue));
    var emailMsg = emailOk ? "" : "Enter a valid email address, like name@example.com.";
    setError("fb-email-error", email, emailMsg);
    if (emailMsg && !firstInvalid) firstInvalid = email;

    return firstInvalid;
  }

  form.addEventListener("input", function () {
    if (attempted) validate();
    formError.hidden = true;
  });

  // ---------- Submit ----------
  function setSubmitting(on) {
    submitting = on;
    submitBtn.disabled = on;
    submitBtn.classList.toggle("is-loading", on);
    submitText.textContent = on ? "Sending…" : "Send feedback";
    cancelBtn.disabled = on;
    closeBtn.disabled = on;
    form.querySelectorAll("input, textarea").forEach(function (el) { el.readOnly = on; });
    form.querySelectorAll('input[type="radio"]').forEach(function (el) { el.disabled = on && !el.checked; });
    form.setAttribute("aria-busy", String(on));
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submitting) return; // no duplicate sends

    attempted = true;
    formError.hidden = true;
    var invalid = validate();
    if (invalid) {
      invalid.focus();
      return;
    }

    var entry = {
      rating: rating(),
      comment: comment.value.trim(),
      name: nameInput.value.trim() || null,
      email: email.value.trim() || null
    };

    setSubmitting(true);
    submitFeedback(entry)
      .then(function () {
        setSubmitting(false);
        form.hidden = true;
        success.hidden = false;
        doneBtn.focus();
      })
      .catch(function (err) {
        console.warn("Feedback not saved:", err.message, err.detail || "");
        setSubmitting(false);
        formError.hidden = false;
        submitBtn.focus();
      });
  });
})();
