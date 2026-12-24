const form = document.getElementById('form');
const { city, area, complaint } = form.elements;
const error = document.getElementById('error');
let cities = {};

const fill = (select, values) =>
  select.replaceChildren(new Option('Select...', ''), ...values.map((v) => new Option(v, v)));

async function load() {
  const data = await (await fetch('/api/options')).json();
  cities = data.cities;
  fill(city, Object.keys(cities));
  fill(area, []);
  fill(complaint, data.complaints);
}

city.addEventListener('change', () => fill(area, cities[city.value] || []));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  error.textContent = '';
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const res = await fetch('/api/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    document.getElementById('doctor').textContent = data.doctor;
    document.getElementById('token').textContent = data.token;
    document.getElementById('result').showModal();
    form.reset();
    fill(area, []);
  } catch (err) {
    error.textContent = err.message || 'Could not reach the server.';
  } finally {
    button.disabled = false;
  }
});

load();
