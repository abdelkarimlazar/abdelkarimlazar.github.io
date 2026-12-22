{
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
for (const box of document.querySelectorAll('.gl')) {
  const g = box.querySelector('.gal'), n = g.children.length;
  const go = d => g.scrollTo({ left: (Math.round(g.scrollLeft / g.clientWidth) + d + n) % n * g.clientWidth, behavior: still ? 'auto' : 'smooth' });
  box.querySelector('.pv').onclick = () => go(-1); box.querySelector('.nx').onclick = () => go(1);
  g.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); go(d); } };
}
if (!still) {
  const seen = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause()), { threshold: .4 });
  document.querySelectorAll('video.auto').forEach(v => seen.observe(v));
}
const cp = document.getElementById('cp');
if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText('lazarabdelkarim06@gmail.com'); cp.textContent = cp.dataset.ok; } catch { cp.textContent = cp.dataset.ko; } };
}
