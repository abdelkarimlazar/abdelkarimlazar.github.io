{
const g = document.getElementById('gal'), cp = document.getElementById('cp');
if (g) {
  const n = g.children.length, go = d => g.scrollTo({ left: (Math.round(g.scrollLeft / g.clientWidth) + d + n) % n * g.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  document.getElementById('pv').onclick = () => go(-1); document.getElementById('nx').onclick = () => go(1);
  g.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); go(d); } };
}
if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText('lazarabdelkarim06@gmail.com'); cp.textContent = cp.dataset.ok; } catch { cp.textContent = cp.dataset.ko; } };
}
