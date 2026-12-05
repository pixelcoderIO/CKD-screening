const NAMES = { hemo: 'Hemoglobin', sg: 'Specific gravity', pcv: 'Packed cell volume', sc: 'Serum creatinine',
  rc: 'RBC count', al: 'Albumin', htn: 'Hypertension', sod: 'Sodium', dm: 'Diabetes', pot: 'Potassium' };
const EXAMPLES = {
  ckd: { hemo: 15.4, sg: 1.02, pcv: 44, sc: 1.2, rc: 5.2, al: 1, htn: 1, sod: 138, dm: 1, pot: 4.4 },
  healthy: { hemo: 15, sg: 1.025, pcv: 48, sc: 1.2, rc: 4.5, al: 0, htn: 0, sod: 135, dm: 0, pot: 5 }
};

const form = document.getElementById('form');
const errorBox = document.getElementById('error');
const resultCard = document.getElementById('result');

function fill(values) {
  Object.keys(values).forEach(k => {
    const el = form.elements[k];
    if (!el) return;
    el.value = (k === 'sg') ? Number(values[k]).toFixed(3) : String(values[k]);
  });
}
document.getElementById('ex-ckd').addEventListener('click', () => fill(EXAMPLES.ckd));
document.getElementById('ex-healthy').addEventListener('click', () => fill(EXAMPLES.healthy));
form.addEventListener('reset', () => { resultCard.hidden = true; errorBox.hidden = true; });

function showError(msg) { errorBox.textContent = msg; errorBox.hidden = false; resultCard.hidden = true; }

function showResult(data) {
  const pct = data.probability_ckd * 100;
  const chip = document.getElementById('chip');
  chip.textContent = data.label === 'CKD' ? 'Likely CKD' : 'Likely not CKD';
  chip.className = 'chip ' + (data.label === 'CKD' ? 'ckd' : 'ok');
  document.getElementById('prob').textContent = pct.toFixed(1) + '%';
  document.getElementById('meter-fill').style.width = pct + '%';

  const why = document.getElementById('why');
  const bars = document.getElementById('bars');
  bars.replaceChildren();
  if (data.contributions) {
    const max = Math.max(...data.contributions.map(c => Math.abs(c.effect)), 1);
    data.contributions.forEach(c => {
      const row = document.createElement('div'); row.className = 'bar-row';
      const name = document.createElement('span'); name.textContent = NAMES[c.feature] + ' = ' + c.value;
      const track = document.createElement('div'); track.className = 'bar-track';
      const mid = document.createElement('div'); mid.className = 'bar-mid';
      const fillEl = document.createElement('div'); fillEl.className = 'bar-fill';
      const w = Math.abs(c.effect) / max * 50;
      fillEl.style.width = w + '%';
      fillEl.style.left = c.effect >= 0 ? '50%' : (50 - w) + '%';
      fillEl.style.background = c.effect >= 0 ? 'var(--red)' : 'var(--blue)';
      track.append(mid, fillEl);
      const val = document.createElement('span'); val.className = 'bar-val';
      val.textContent = (c.effect > 0 ? '+' : '') + c.effect.toFixed(1);
      row.append(name, track, val);
      bars.appendChild(row);
    });
    why.hidden = false;
  } else { why.hidden = true; }
  errorBox.hidden = true;
  resultCard.hidden = false;
  resultCard.scrollIntoView({ behavior: 'smooth' });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('go');
  const payload = {};
  new FormData(form).forEach((v, k) => { payload[k] = v; });
  btn.disabled = true;
  try {
    const res = await fetch('/api/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await res.json();
    if (!res.ok) { showError(data.error || 'Something went wrong.'); } else { showResult(data); }
  } catch (err) {
    showError('Could not reach the server. Please try again.');
  } finally { btn.disabled = false; }
});
