(function () {
    "use strict";

    var root = document.querySelector("[data-roi]");
    if (!root) return;

    var form = root.querySelector(".roi-form");
    var out = {};
    Array.prototype.forEach.call(root.querySelectorAll("[data-roi-out]"), function (el) {
        out[el.getAttribute("data-roi-out")] = el;
    });

    var num = function (digits) {
        return new Intl.NumberFormat("de-DE", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
    };
    var eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

    function value(name) {
        var field = form.querySelector('[name="' + name + '"]');
        var v = parseFloat(String(field.value).replace(",", "."));
        if (!isFinite(v) || v < 0) return 0;
        var max = parseFloat(field.getAttribute("max"));
        return isFinite(max) ? Math.min(v, max) : v;
    }

    function render() {
        var employees = value("employees");
        var searches = value("searches");
        var before = value("before");
        var after = value("after");
        var days = value("days");
        var rate = value("rate");
        var invest = value("invest");
        var running = value("running");

        var hours = employees * searches * (before - after) / 60 * days;
        var savings = hours * rate;
        var net = savings - running;

        out.hours.textContent = hours > 0 ? num(0).format(hours) + " Stunden" : "keine Ersparnis";
        out.savings.textContent = eur.format(savings);
        out.net.textContent = eur.format(net);

        if (net <= 0) {
            out.payback.textContent = "keine Amortisation mit diesen Annahmen";
            out.roi.textContent = "–";
        } else if (invest === 0) {
            out.payback.textContent = "sofort, keine Investition angegeben";
            out.roi.textContent = "–";
        } else {
            out.payback.textContent = "ca. " + num(1).format(invest / (net / 12)) + " Monate";
            out.roi.textContent = num(0).format((net - invest) / invest * 100) + " %";
        }
    }

    form.addEventListener("input", render);
    render();
})();
