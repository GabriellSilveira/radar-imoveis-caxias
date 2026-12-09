const cheerio = require('cheerio');

const BASE_URL = 'https://www.imobiliariagrazziotin.com.br';

function parseValor(val) {
  if (!val) return 0;
  const str = String(val).trim();

  if (str.includes(',')) {
    const limpo = str.split('.').join('').replace(',', '.');
    let num = '';
    for (let i = 0; i < limpo.length; i++) {
      const c = limpo[i];
      if ((c >= '0' && c <= '9') || c === '.') num += c;
    }
    return Math.round(parseFloat(num) || 0);
  }

  let num = '';
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c >= '0' && c <= '9') num += c;
  }
  return parseInt(num, 10) || 0;
}

function parseArea(texto) {
  const lower = String(texto || '').toLowerCase();
  const idx = lower.indexOf('m\u00b2') !== -1 ? lower.indexOf('m\u00b2') : lower.indexOf('m2');
  if (idx === -1) return 0;

  const trecho = lower.slice(Math.max(0, idx - 12), idx).replace(',', '.');
  let num = '';
  for (let i = 0; i < trecho.length; i++) {
    const c = trecho[i];
    if ((c >= '0' && c <= '9') || c === '.') num += c;
  }
  return parseFloat(num) || 0;
}

function parseQuartos(texto) {
  const lower = String(texto || '').toLowerCase();
  const idx = lower.indexOf('dorm');
  if (idx === -1) return 0;

  const trecho = lower.slice(Math.max(0, idx - 6), idx);
  let num = '';
  for (let i = 0; i < trecho.length; i++) {
    const c = trecho[i];
    if (c >= '0' && c <= '9') num += c;
  }
  return parseInt(num, 10) || 0;
}

function titleCase(str) {
  return String(str || '')
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map(p => (p.length <= 2 && ['de', 'da', 'do', 'das', 'dos', 'e'].includes(p))
      ? p
      : p[0].toUpperCase() + p.slice(1))
    .join(' ');
}

function extrairTipoEBairro(tituloCard) {
  const limpo = String(tituloCard || '').split(' ').filter(Boolean).join(' ');
  const lower = limpo.toLowerCase();

  const prefixos = [
    'apartamento semimobiliado',
    'apartamento mobiliado',
    'casa em condominio',
    'casa em condom\u00ednio',
    'apartamento',
    'cobertura',
    'sobrado',
    'duplex',
    'triplex',
    'casa'
  ];

  for (const pref of prefixos) {
    if (lower.startsWith(pref)) {
      const tipo = titleCase(limpo.slice(0, pref.length));
      const bairro = titleCase(limpo.slice(pref.length).trim()) || 'Caxias do Sul';
      return { tipo, bairro };
    }
  }

  return { tipo: '', bairro: '' };
}

function extrairMaxPagina($) {
  let max = 1;
  $('.paginacao a').each((_, el) => {
    const texto = $(el).text().trim();
    const nTexto = parseInt(texto, 10);
    if (!Number.isNaN(nTexto) && nTexto > max) max = nTexto;

    const onclick = $(el).attr('onclick') || '';
    if (onclick.includes('listarImoveis(')) {
      const parte = onclick.split('listarImoveis(')[1] || '';
      const nOnclick = parseInt(parte, 10);
      if (!Number.isNaN(nOnclick) && nOnclick > max) max = nOnclick;
    }
  });
  return max;
}

module.exports = async function scrapeGrazziotin() {
  const todos = [];
  const vistos = new Set();
  const outrasCidades = [
    'torres', 'praia grande', 'capao', 'cap\u00e3o', 'tramandai', 'tramanda\u00ed',
    'xangri', 'atlantida', 'atl\u00e2ntida', 'arroio do sal', 'imbe', 'imb\u00e9',
    'farroupilha', 'flores da cunha', 'sao marcos', 's\u00e3o marcos'
  ];

  let maxPaginas = 20;

  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    const body = new URLSearchParams();
    body.set('acao', 'buscar');
    body.set('form-enviado', 'imoveis');
    body.set('termo', '');
    body.set('mais-relevante', '1');
    body.set('transacao', 'comprar');
    body.set('page', String(pagina));
    body.set('area', '');
    body.set('valor', '');
    body.set('codigo', '');
    body.append('dormitorios[]', '3');
    body.append('dormitorios[]', '4');
    body.append('dormitorios[]', '+');

    const res = await fetch(`${BASE_URL}/imoveis`, {
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Referer': `${BASE_URL}/imoveis/comprar`
      },
      body: body.toString(),
      signal: AbortSignal.timeout(20000)
    });

    if (!res.ok) break;

    const html = await res.text();
    const $ = cheerio.load(html);

    if (pagina === 1) {
      const detectado = extrairMaxPagina($);
      if (detectado > 1) maxPaginas = Math.min(detectado, 30);
    }

    const cards = $('.lista-imoveis .card');
    if (cards.length === 0) break;

    let novosNaPagina = 0;

    cards.each((_, card) => {
      const href = $(card).find('a[href*="/imovel/"]').first().attr('href');
      if (!href) return;

      const url = new URL(href, BASE_URL).href;
      if (vistos.has(url)) return;
      vistos.add(url);
      novosNaPagina++;

      const tituloCard = $(card).find('p.card-text').not('.numero').first().text().trim();
      const { tipo, bairro } = extrairTipoEBairro(tituloCard);
      if (!tipo) return;

      const bairroLower = bairro.toLowerCase();
      if (outrasCidades.some(c => bairroLower.includes(c))) return;

      const descricao = $(card).find('.descricao').text();
      const preco = parseValor($(card).find('p.numero').first().text());
      const area = parseArea(descricao);
      const quartos = parseQuartos(descricao);
      const codigo = $(card).find('.codigo').first().text().trim();

      const imgSrc = $(card).find('img').first().attr('src') || '';
      const imagem = imgSrc ? new URL(imgSrc, BASE_URL).href : '';

      todos.push({
        fonte: 'Grazziotin',
        url,
        titulo: codigo ? `${tipo} - ${bairro} (C\u00f3d. ${codigo})` : `${tipo} - ${bairro}`,
        bairro,
        preco,
        area,
        quartos,
        imagem
      });
    });

    if (novosNaPagina === 0) break;
  }

  return todos;
};