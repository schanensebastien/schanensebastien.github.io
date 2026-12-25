/* ============================================================
   Contact form -> Cloud Function backend (../backend/)
   ------------------------------------------------------------
   On submit the message is POSTed to DOCSCAN_CONTACT_URL.
   Falls back to Firestore or mailto: if no functions URL is configured.
   ============================================================ */

(function () {
    var form = document.getElementById("contact-form");
    if (!form) return;

    var statusEl = form.querySelector(".form-status");
    var submitBtn = form.querySelector('button[type="submit"]');

    function setStatus(msg, kind) {
        if (!statusEl) return;
        statusEl.textContent = msg;
        statusEl.className = "form-status" + (kind ? " " + kind : "");
    }

    /* Links like /?anliegen=verwaltung#kontakt preselect the topic. */
    var TOPICS = {
        erstgespraech: "Erstgespräch",
        verwaltung: "Verwaltung: laufende Betreuung",
        projekt: "Verwaltung: einzelnes Projekt",
        dokumente: "Dokumente & Archiv",
        testordner: "Testordner",
        daten: "Daten & Inventar",
        software: "Software & KI"
    };
    var serviceSelect = form.querySelector('select[name="service"]');
    if (serviceSelect) {
        try {
            var topic = TOPICS[new URLSearchParams(location.search).get("anliegen") || ""];
            if (topic) serviceSelect.value = topic;
        } catch (e) {}
    }

    function valid(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

    function trackLead() {
        if (window.DocScanAnalytics && window.DocScanAnalytics.lead) {
            window.DocScanAnalytics.lead(form.id || "contact-form");
        }
    }

    function mailtoFallback(data) {
        var to = window.DOCSCAN_CONTACT_TO || "schanen.sebastien@outlook.de";
        var subject = encodeURIComponent("Anfrage über schanensebastien.com · " + data.name);
        var body = encodeURIComponent(
            data.message + "\n\n·\n" + (data.service ? "Anliegen: " + data.service + "\n" : "") + "Name: " + data.name +
            "\nE-Mail: " + data.email +
            (data.phone ? "\nTelefon: " + data.phone : "")
        );
        window.location.href = "mailto:" + to + "?subject=" + subject + "&body=" + body;
    }

    form.addEventListener("submit", async function (e) {
        e.preventDefault();

        /* Honeypot: bots fill hidden fields, humans do not. */
        var hp = form.querySelector('input[name="company"]');
        if (hp && hp.value) return;

        var data = {
            name:    (form.name && form.name.value || "").trim(),
            email:   (form.email && form.email.value || "").trim(),
            phone:   (form.phone && form.phone.value || "").trim(),
            message: (form.message && form.message.value || "").trim(),
            service: (form.service && form.service.value || "").trim()
        };
        var consentBox = form.querySelector("#contact-consent");

        if (!data.name || !data.message) { setStatus("Bitte Name und Nachricht ausfüllen.", "err"); return; }
        if (!valid(data.email)) { setStatus("Bitte eine gültige E-Mail-Adresse angeben.", "err"); return; }
        if (consentBox && !consentBox.checked) { setStatus("Bitte der Verarbeitung Ihrer Angaben zustimmen.", "err"); return; }

        if (submitBtn) { submitBtn.disabled = true; }
        setStatus("Wird gesendet …", "");

        /* Preferred path: Cloud Function endpoint (../backend/). */
        var contactUrl = (window.DOCSCAN_CONTACT_URL || "").replace(/\/+$/, "");
        if (contactUrl) {
            try {
                var resp = await fetch(contactUrl, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: data.name, email: data.email, phone: data.phone, service: data.service, message: data.message }),
                    mode: "cors",
                    credentials: "omit"
                });
                if (!resp.ok) throw new Error("status " + resp.status);
                form.reset();
                setStatus("Vielen Dank! Ihre Nachricht ist angekommen, ich melde mich verlässlich zurück.", "ok");
                trackLead();
            } catch (err) {
                setStatus("Senden hat nicht geklappt. Bitte schreiben Sie direkt an " +
                          (window.DOCSCAN_CONTACT_TO || "") + ".", "err");
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
            return;
        }

        /* Fallback path: Firestore + Trigger Email extension. */
        if (!window.DocScanFirebase || !window.DocScanFirebase.ready()) {
            mailtoFallback(data);
            setStatus("Ihr E-Mail-Programm wurde geöffnet. Falls nicht, schreiben Sie bitte direkt an " +
                      (window.DOCSCAN_CONTACT_TO || "") + ".", "ok");
            if (submitBtn) submitBtn.disabled = false;
            return;
        }

        try {
            var to = window.DOCSCAN_CONTACT_TO;
            var when = new Date().toLocaleString("de-DE");
            var textBody =
                "Neue Anfrage über schanensebastien.com\n\n" +
                (data.service ? "Anliegen: " + data.service + "\n" : "") +
                "Name: " + data.name + "\n" +
                "E-Mail: " + data.email + "\n" +
                (data.phone ? "Telefon: " + data.phone + "\n" : "") +
                "Zeit: " + when + "\n\n" +
                "Nachricht:\n" + data.message + "\n";
            var htmlBody =
                "<h2>Neue Anfrage über schanensebastien.com</h2>" +
                "<p>" + (data.service ? "<strong>Anliegen:</strong> " + escapeHtml(data.service) + "<br>" : "") +
                "<strong>Name:</strong> " + escapeHtml(data.name) + "<br>" +
                "<strong>E-Mail:</strong> " + escapeHtml(data.email) + "<br>" +
                (data.phone ? "<strong>Telefon:</strong> " + escapeHtml(data.phone) + "<br>" : "") +
                "<strong>Zeit:</strong> " + escapeHtml(when) + "</p>" +
                "<p style='white-space:pre-wrap'>" + escapeHtml(data.message) + "</p>";

            /* 1) Keep a record of the request. */
            await window.DocScanFirebase.addDocument(
                window.DOCSCAN_MESSAGES_COLLECTION || "contact_messages",
                { name: data.name, email: data.email, phone: data.phone, service: data.service, message: data.message,
                  page: location.href, userAgent: navigator.userAgent }
            );

            /* 2) Hand it to the Trigger Email extension. */
            await window.DocScanFirebase.addDocument(
                window.DOCSCAN_MAIL_COLLECTION || "mail",
                { to: [to], replyTo: data.email,
                  message: { subject: "Anfrage über schanensebastien.com · " + data.name,
                             text: textBody, html: htmlBody } }
            );

            form.reset();
            setStatus("Vielen Dank! Ihre Nachricht ist angekommen, ich melde mich verlässlich zurück.", "ok");
            trackLead();
        } catch (err) {
            setStatus("Senden hat nicht geklappt. Bitte schreiben Sie direkt an " +
                      (window.DOCSCAN_CONTACT_TO || "") + ".", "err");
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }
})();
