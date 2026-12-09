const cheerio = require('cheerio');

function normalizarTexto(str) {
  if (!str) return '';
  let limpo = '';
  let ultimoEspaco = false;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 32) {
      if (!ultimoEspaco && limpo.length > 0) {
        limpo += ' ';
        ultimoEspaco = true;
      }
    } else {
      limpo += str[i];
      ultimoEspaco = false;
    }
  }
  return limpo.trim();
}

function extrairPrecos(texto) {
  const partes = texto.split('R$');
  const valores = [];
  for (let i = 1; i < partes.length; i++) {
    const trecho = partes[i].trim();
    let numStr = '';
    for (let j = 0; j < trecho.length; j++) {
      const ch = trecho[j];
      if ((ch >= '0' && ch <= '9') || ch === '.' || ch === ',') {
        numStr += ch;
      } else if (numStr.length > 0) {
        break;
      }
    }
    if (numStr) {
      const semMilhar = numStr.split('.').join('').replace(',', '.');
      const valor = Math.round(parseFloat(semMilhar) || 0);
      if (valor >= 50000 && valor <= 5000000) {
        valores.push(valor);
      }
    }
  }
  return valores;
}

function extrairNumeroAntesDe(texto, sufixos) {
  const lower = texto.toLowerCase();
  for (const suf of sufixos) {
    const idx = lower.indexOf(suf);
    if (idx > 0) {
      let i = idx - 1;
      while (i >= 0 && lower[i] === ' ') i--;
      let numStr = '';
      while (i >= 0 && ((lower[i] >= '0' && lower[i] <= '9') || lower[i] === '.' || lower[i] === ',')) {
        numStr = lower[i] + numStr;
        i--;
      }
      if (numStr) {
        const val = parseFloat(numStr.replace(',', '.'));
        if (val > 0) return val;
      }
    }
  }
  return 0;
}

async function fetchHtml(url, referer = 'https://www.google.com/') {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      'Referer': referer
    },
    signal: AbortSignal.timeout(25000)
  });

  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  return await res.text();
}

module.exports = { fetchHtml, normalizarTexto, extrairPrecos, extrairNumeroAntesDe };