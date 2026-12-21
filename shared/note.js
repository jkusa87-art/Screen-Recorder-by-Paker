/* chmurka z wynikiem skrótu klawiszowego */
const q = new URLSearchParams(location.search);
document.getElementById('t').textContent = q.get('t') || '';
document.getElementById('b').textContent = q.get('b') || '';
