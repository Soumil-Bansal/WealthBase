// public/js/dashboard.js
async function fetchStocks(){
  const res = await fetch('/api/stocks');
  return res.json();
}
async function fetchCrypto(){
  const res = await fetch('/api/crypto');
  return res.json();
}

function drawSparkline(el, points, color){
  // simple inline SVG sparkline
  const w = el.clientWidth || 120, h = 34, pad = 2;
  const max = Math.max(...points), min = Math.min(...points);
  const range = (max - min) || 1;
  const step = (w - pad*2) / (points.length - 1 || 1);
  let d = points.map((p,i)=> {
    const x = pad + i*step;
    const y = pad + (1 - (p - min)/range)*(h - pad*2);
    return `${i===0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');
  const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" />
  </svg>`;
  el.innerHTML = svg;
}

function makeStockCard(stock){
  const el = document.createElement('div');
  el.className = 'stock-card card';
  el.innerHTML = `
    <div class="symbol">${stock.symbol}</div>
    <div class="price">$${stock.price}</div>
    <div class="change ${stock.change.startsWith('+') ? '' : ''}">${stock.change}</div>
    <div class="spark" data-symbol="${stock.symbol}"></div>
  `;
  return el;
}

async function renderDashboard(){
  const stocks = await fetchStocks();
  const crypto = await fetchCrypto();

  // KPIs
  document.getElementById('k-stocks-count').textContent = stocks.length;
  document.getElementById('k-crypto-count').textContent = crypto.length;
  const avgPrice = (stocks.reduce((s, x)=> s + x.price, 0) / stocks.length).toFixed(2);
  document.getElementById('k-market-val').textContent = `$${avgPrice}`;

  // stocks grid
  const grid = document.getElementById('stocksGrid');
  grid.innerHTML = '';
  for (const s of stocks){
    const card = makeStockCard(s);
    grid.appendChild(card);
  }

  // simple fake history for sparklines
  document.querySelectorAll('.spark').forEach(async (sp) => {
    const symbol = sp.dataset.symbol;
    // create simple pseudo-history from price +/- random
    const base = stocks.find(x => x.symbol === symbol).price;
    const pts = Array.from({length:8}, (_,i) => +(base + (Math.random()-0.5)*6 * (i/4)).toFixed(2));
    drawSparkline(sp, pts, '#00e6c2');
  });
}

window.addEventListener('DOMContentLoaded', renderDashboard);
document.getElementById?.('refreshBtn')?.addEventListener('click', renderDashboard);
