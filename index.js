const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const scrapeBassanesi = require('./scrapers/bassanesi');
const scrapeDuo = require('./scrapers/duo');
const scrapeGrazziotin = require('./scrapers/grazziotin');
const scrapeNichele = require('./scrapers/nichele');
const scrapeBtImoveis = require('./scrapers/btimoveis');
const { notificarDiscord } = require('./discord');

const DB_PATH = path.join(__dirname, 'docs', 'imoveis.json');

const CRITERIOS = {
  minQuartos: 3,
  minArea: 75,
  maxPreco: 450000
};

function normalizarUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    u.hash = '';
    let href = u.href;
    while (href.endsWith('/')) {
      href = href.slice(0, -1);
    }
    return href;
  } catch {
    return String(rawUrl || '').trim();
  }
}

function gerarId(url) {
  return crypto.createHash('md5').update(url).digest('hex').slice(0, 12);
}

function carregarBanco() {
  try {
    if (!fs.existsSync(DB_PATH)) return [];
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const dados = JSON.parse(raw);
    return Array.isArray(dados) ? dados : [];
  } catch (err) {
    console.error('Erro ao ler docs/imoveis.json:', err.message);
    return [];
  }
}

function salvarBanco(lista) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(lista, null, 2), 'utf8');
}

function passaNosFiltros(item) {
  if (!item || !item.url) return false;
  const quartos = Number(item.quartos) || 0;
  const area = Number(item.area) || 0;
  const preco = Number(item.preco) || 0;

  return (
    quartos >= CRITERIOS.minQuartos &&
    area >= CRITERIOS.minArea &&
    preco > 0 &&
    preco <= CRITERIOS.maxPreco
  );
}

async function main() {
  const agora = new Date().toISOString();
  const existentes = carregarBanco();
  const mapaPorUrl = new Map();

  for (const item of existentes) {
    const urlNorm = normalizarUrl(item.url);
    if (urlNorm) {
      mapaPorUrl.set(urlNorm, item);
    }
  }

  const fontes = [
    { nome: 'Bassanesi', fn: scrapeBassanesi },
    { nome: 'Duo Imóveis', fn: scrapeDuo },
    { nome: 'Grazziotin', fn: scrapeGrazziotin },
    { nome: 'Nichele Imóveis', fn: scrapeNichele },
    { nome: 'BT Imóveis', fn: scrapeBtImoveis }
  ];

  const resultados = await Promise.allSettled(fontes.map(f => f.fn()));
  const coletadosBrutos = [];

  resultados.forEach((res, idx) => {
    const nomeFonte = fontes[idx].nome;
    if (res.status === 'fulfilled' && Array.isArray(res.value)) {
      console.log(`[${nomeFonte}] ${res.value.length} im\u00f3veis coletados antes do filtro.`);
      coletadosBrutos.push(...res.value);
    } else {
      const motivo = res.status === 'rejected' ? (res.reason?.message || res.reason) : 'retorno inv\u00e1lido';
      console.error(`[${nomeFonte}] Falha na coleta:`, motivo);
    }
  });

  const vistosNaRodada = new Set();
  const novos = [];
  const quedas = [];

  for (const item of coletadosBrutos) {
    if (!passaNosFiltros(item)) continue;

    const urlLimpa = normalizarUrl(item.url);
    if (!urlLimpa || vistosNaRodada.has(urlLimpa)) continue;
    vistosNaRodada.add(urlLimpa);

    const existente = mapaPorUrl.get(urlLimpa);

    if (existente) {
      if (item.titulo) existente.titulo = item.titulo;
      if (item.bairro) existente.bairro = item.bairro;
      if (item.area > 0) existente.area = item.area;
      if (item.quartos > 0) existente.quartos = item.quartos;
      if (item.imagem && String(item.imagem).startsWith('http')) {
        existente.imagem = item.imagem;
      }

      if (item.preco < existente.preco) {
        existente.precoAnterior = existente.preco;
        existente.preco = item.preco;
        existente.atualizadoEm = agora;
        quedas.push(existente);
      } else if (item.preco > existente.preco) {
        existente.preco = item.preco;
        existente.atualizadoEm = agora;
      }
    } else {
      const novoRegistro = {
        id: gerarId(urlLimpa),
        fonte: item.fonte,
        url: urlLimpa,
        titulo: item.titulo,
        bairro: item.bairro || 'Caxias do Sul',
        preco: item.preco,
        precoAnterior: null,
        area: item.area,
        quartos: item.quartos,
        imagem: item.imagem || '',
        encontradoEm: agora
      };
      mapaPorUrl.set(urlLimpa, novoRegistro);
      novos.push(novoRegistro);
    }
  }

  const listaFinal = Array.from(mapaPorUrl.values()).sort(
    (a, b) => new Date(b.encontradoEm) - new Date(a.encontradoEm)
  );

  salvarBanco(listaFinal);

  console.log(`Resumo: ${listaFinal.length} salvos | ${novos.length} novos | ${quedas.length} quedas de pre\u00e7o.`);

  await notificarDiscord(novos, quedas);
}

main().catch(err => {
  console.error('Erro fatal na execu\u00e7\u00e3o do radar:', err);
  process.exit(1);
});