const $ = (id) => document.getElementById(id);
const filters = $('filters');
const charts = {};
let latest = 0;

// Local date as YYYY-MM-DD
const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-CA');
};

function setDefaults() {
  filters.reset();
  filters.elements.from.value = day(-13);
  filters.elements.to.value = day();
}

function showLogin() {
  $('loginView').hidden = false;
  $('dashboard').hidden = true;
  $('logout').hidden = true;
}

function draw(id, rows, horizontal) {
  charts[id]?.destroy();
  const value = { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#eceef2' } };
  const category = { grid: { display: false } };
  charts[id] = new Chart($(id), {
    type: 'bar',
    data: {
      labels: rows.map((r) => r.label),
      datasets: [{ label: 'Patients', data: rows.map((r) => r.count), backgroundColor: '#2a78d6', borderRadius: 4, maxBarThickness: 24 }],
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      indexAxis: horizontal ? 'y' : 'x',
      plugins: { legend: { display: false } },
      scales: horizontal ? { x: value, y: category } : { x: category, y: value },
    },
  });
}

async function refresh() {
  const request = ++latest;
  const res = await fetch('/api/admin/dashboard?' + new URLSearchParams(new FormData(filters)));
  if (request !== latest) return; // a newer request has replaced this one
  if (res.status === 401) return showLogin();
  const data = await res.json();
  $('dashError').textContent = res.ok ? '' : data.error;
  if (!res.ok) return;

  $('loginView').hidden = true;
  $('dashboard').hidden = false;
  $('logout').hidden = false;

  const doctor = filters.elements.doctor;
  if (doctor.options.length === 1) data.doctors.forEach((d) => doctor.add(new Option(d.name, d.id)));
  for (const key of ['total', 'waiting', 'seen']) $(key).textContent = data.totals[key];

  draw('perDay', data.perDay, false);
  draw('perComplaint', data.perComplaint, true);

  $('rows').replaceChildren(...data.queue.map((v) => {
    const tr = document.createElement('tr');
    for (const text of [v.visit_date, v.token_no, v.doctor, v.name, v.age, v.area, v.complaint]) {
      tr.insertCell().textContent = text; // textContent keeps typed HTML harmless
    }
    const status = tr.insertCell();
    if (v.status === 'seen') {
      status.textContent = 'Seen';
    } else {
      const button = document.createElement('button');
      button.textContent = 'Mark seen';
      button.onclick = async () => {
        button.disabled = true;
        await fetch(`/api/admin/visits/${v.id}/seen`, { method: 'PATCH' });
        refresh();
      };
      status.append(button);
    }
    return tr;
  }));
}

$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
  });
  $('loginError').textContent = res.ok ? '' : (await res.json()).error;
  if (res.ok) { e.target.reset(); refresh(); }
});

$('logout').onclick = async () => { await fetch('/api/admin/logout', { method: 'POST' }); showLogin(); };
filters.addEventListener('change', refresh);
filters.addEventListener('submit', (e) => e.preventDefault());
$('clear').onclick = () => { setDefaults(); refresh(); };

(async () => {
  const options = await (await fetch('/api/options')).json();
  options.complaints.forEach((c) => filters.elements.complaint.add(new Option(c, c)));
  [...new Set(Object.values(options.cities).flat())].forEach((a) => filters.elements.area.add(new Option(a, a)));
  setDefaults();
  refresh();
  setInterval(() => { if (!$('dashboard').hidden) refresh(); }, 30000);
})();
