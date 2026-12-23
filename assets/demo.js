// Démonstration interactive du modèle d'attrition client
{
const box = document.getElementById('demo-app'), en = document.documentElement.lang === 'en', t = (f, e) => en ? e : f;
const Y = [['Yes', t('Oui', 'Yes')], ['No', t('Non', 'No')]];
const LABEL = {
  tenure: t('Ancienneté', 'Tenure'), MonthlyCharges: t('Facture mensuelle', 'Monthly bill'), TotalCharges: t('Total facturé', 'Total billed'),
  Contract: t('Contrat', 'Contract'), InternetService: 'Internet', PaymentMethod: t('Paiement', 'Payment'), OnlineSecurity: t('Sécurité en ligne', 'Online security'),
  TechSupport: t('Support technique', 'Tech support'), PaperlessBilling: t('Facture électronique', 'Paperless billing'), MultipleLines: t('Lignes multiples', 'Multiple lines'),
  OnlineBackup: t('Sauvegarde en ligne', 'Online backup'), StreamingTV: 'Streaming TV', StreamingMovies: t('Streaming films', 'Streaming movies'), SeniorCitizen: 'Senior',
  Dependents: t('Personnes à charge', 'Dependents'), PhoneService: t('Téléphone', 'Phone service'), gender: t('Genre', 'Gender') };
const OPT = {
  Contract: [['Month-to-month', t('Mensuel', 'Monthly')], ['One year', t('1 an', '1 year')], ['Two year', t('2 ans', '2 years')]],
  InternetService: [['Fiber optic', t('Fibre', 'Fibre')], ['DSL', 'DSL'], ['No', t('Aucun', 'None')]],
  PaymentMethod: [['Electronic check', t('Chèque électronique', 'Electronic check')], ['Mailed check', t('Chèque postal', 'Mailed check')], ['Bank transfer (automatic)', t('Virement automatique', 'Automatic transfer')], ['Credit card (automatic)', t('Carte automatique', 'Automatic card')]],
  OnlineSecurity: Y, TechSupport: Y };
const NET = ['OnlineSecurity', 'OnlineBackup', 'DeviceProtection', 'TechSupport', 'StreamingTV', 'StreamingMovies'];
const BASE = { gender: 'Female', SeniorCitizen: 'No', Partner: 'No', Dependents: 'No', PhoneService: 'Yes', MultipleLines: 'No', InternetService: 'Fiber optic', Contract: 'Month-to-month',
  PaperlessBilling: 'Yes', PaymentMethod: 'Electronic check', tenure: 2, MonthlyCharges: 85, ...Object.fromEntries(NET.map(k => [k, 'No'])) };
const PROFILES = { a: BASE, b: { ...BASE, Partner: 'Yes', Dependents: 'Yes', InternetService: 'DSL', OnlineSecurity: 'Yes', OnlineBackup: 'Yes', TechSupport: 'Yes', Contract: 'Two year', PaperlessBilling: 'No', PaymentMethod: 'Credit card (automatic)', tenure: 60, MonthlyCharges: 65 } };
let state = { ...BASE };
const sel = (k, o) => `<label>${LABEL[k] || t('Profil de départ', 'Starting profile')}<select id="d-${k}">${o.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>`;
const range = (k, a, b, s) => `<label class="w">${LABEL[k]} <output id="o-${k}"></output><input type="range" id="d-${k}" min="${a}" max="${b}" step="${s}"></label>`;
box.innerHTML = `<div><div class="ct"><div class="w">${sel('profile', [['a', t('Nouveau client, contrat mensuel', 'New customer, monthly contract')], ['b', t('Client ancien, contrat de 2 ans', 'Long-time customer, 2-year contract')]])}</div>
${range('tenure', 0, 72, 1)}${range('MonthlyCharges', 20, 120, 5)}${Object.keys(OPT).map(k => sel(k, OPT[k])).join('')}</div></div>
<div aria-live="polite"><div class="big" id="r-p"></div><div class="vd" id="r-v"></div><div class="gg" id="r-g"><i></i><span></span><em></em></div>
<h3>${t('Pourquoi cette prédiction', 'Why this prediction')}</h3><ul class="why" id="r-w"></ul><p class="key"><b>${t('Orange', 'Orange')}</b> : ${t('augmente le risque.', 'raises the risk.')} <b>${t('Vert', 'Green')}</b> : ${t('le réduit.', 'lowers it.')}</p></div>`;
const $ = i => document.getElementById(i), KEYS = ['tenure', 'MonthlyCharges', ...Object.keys(OPT)];
const money = v => t(`${v}\u00a0$`, `$${v}`);
function draw() {
  for (const k of KEYS) $('d-' + k).value = state[k];
  const net = state.InternetService !== 'No';
  for (const k of ['OnlineSecurity', 'TechSupport']) $('d-' + k).disabled = !net;
  $('o-tenure').textContent = state.tenure + t(' mois', state.tenure === 1 ? ' month' : ' months'); $('o-MonthlyCharges').textContent = money(state.MonthlyCharges);
  const c = { ...state, TotalCharges: state.tenure ? state.tenure * state.MonthlyCharges : null };
  if (!net) for (const k of NET) c[k] = 'No internet service';
  window.churnClient = c; dispatchEvent(new Event('churn-change'));
  const { p, phi } = Churn.run(c), risk = p >= Churn.threshold, pc = Math.round(p * 100);
  $('r-p').textContent = pc + t('\u00a0%', '%');
  $('r-v').textContent = risk ? t('Client signalé à risque de départ', 'Flagged as likely to leave') : t('Client qui devrait rester', 'Likely to stay');
  const g = $('r-g'), th = Churn.threshold * 100; g.className = 'gg' + (risk ? ' r' : '');
  g.children[0].style.width = p * 100 + '%'; g.children[1].style.left = g.children[2].style.left = th + '%'; g.children[2].textContent = t('Seuil d’alerte : 35,6 %', 'Alert threshold: 35.6%');
  const top = Object.entries(phi).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6), max = Math.max(1, ...top.map(x => Math.abs(x[1])));
  const val = k => k === 'tenure' ? state.tenure + t(' mois', ' mo') : k === 'MonthlyCharges' ? money(state.MonthlyCharges) : k === 'TotalCharges' ? (c.TotalCharges === null ? t('inconnu', 'unknown') : money(c.TotalCharges))
    : ({ 'No internet service': t('sans internet', 'no internet'), Female: t('Femme', 'Female'), Male: t('Homme', 'Male') }[c[k]] || (OPT[k] || Y).find(o => o[0] === c[k])?.[1] || c[k]);
  $('r-w').innerHTML = top.map(([k, v]) => { const w = Math.abs(v) / max * 50; return `<li><span>${LABEL[k] || k} : ${val(k)}</span><div><u style="width:${w}%;${v > 0 ? 'left:50%;background:#d9622b' : `left:${50 - w}%;background:var(--mint)`}"></u></div></li>`; }).join('');
}
$('d-profile').onchange = e => { state = { ...PROFILES[e.target.value] }; draw(); };
for (const k of KEYS) $('d-' + k).oninput = e => { state[k] = e.target.type === 'range' ? +e.target.value : e.target.value; draw(); };
draw();
}
