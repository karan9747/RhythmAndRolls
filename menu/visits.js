async function recordMenuVisit() {
  if (location.origin !== "https://rhythmnrails.com") return;
  const key = "rr-menu-daily-browser";
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
  const record = async () => {
    let visitor;
    try { visitor = JSON.parse(localStorage.getItem(key)); } catch {}
    if (visitor?.day !== day || !visitor.id) {
      visitor = { day, id: crypto.randomUUID() };
      localStorage.setItem(key, JSON.stringify(visitor));
    }
    await fetch("https://rhythm-rails-menu-visits.krk9747.workers.dev/visit", {
      method: "POST", body: visitor.id, credentials: "omit", referrerPolicy: "no-referrer", keepalive: true
    });
  };
  if (navigator.locks) await navigator.locks.request(key, record);
  else await record();
}

// Analytics is optional when the browser blocks storage or network access.
recordMenuVisit().catch(() => {});
