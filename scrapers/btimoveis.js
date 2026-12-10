const BASE_URL = 'https://www.btimoveis.com';
const API_URL = `${BASE_URL}/api/frontend/real-estate-data/property/list`;

const FILTROS = {
  precoMaximo: 450000,
  areaMinima: 75,
  quartosMinimos: 3,
  // 12 = Apartamento, 13 = Casa, 33 = Apartamento Garden
  tiposImovel: ['12', '13', '33'],
};

function normalizarTexto(texto = '') {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function montarUrlPagina(offset) {
  const filterString = [
    `price_range=${JSON.stringify({ min: null, max: FILTROS.precoMaximo * 100, price_range_checkbox: [] })}`,
    `sell_price_range=${JSON.stringify({ min: null, max: null })}`,
    `transaction=${JSON.stringify('venda')}`,
    `property_type=${JSON.stringify(FILTROS.tiposImovel)}`,
    `area=${JSON.stringify({ min: FILTROS.areaMinima })}`,
    `bedrooms=${JSON.stringify([3, 4, 5])}`,
  ].join('&');

  const params = new URLSearchParams({
    filter: filterString,
    contract: '1',
    sort: '4',
    offset: String(offset),
  });

  return `${API_URL}?${params.toString()}`;
}

async function scrapeBtImoveis() {
  const encontrados = new Map();
  let offset = 0;
  let totalItems = 1;

  while (offset < totalItems) {
    const response = await fetch(montarUrlPagina(offset), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ao consultar BT Imóveis (offset ${offset})`);
    }

    const json = await response.json();
    const data = json.data || json;
    const items = data.items || [];
    totalItems = data.totalItems || 0;

    if (items.length === 0) break;

    for (const item of items) {
      const cidade = normalizarTexto(item.address?.city);
      if (!cidade.includes('caxias do sul')) continue;

      const contratoVenda = item.contracts?.find((c) => c.id === 1) || item.contracts?.[0];
      const valorCentavos = contratoVenda?.price?.value || 0;
      const preco = Math.round(valorCentavos / 100);

      const area = Number(
        item.privateArea?.value || item.usefulArea?.value || item.totalArea?.value || 0
      );
      const quartos = Number(item.bedrooms || 0);

      if (preco <= 0 || preco > FILTROS.precoMaximo) continue;
      if (area < FILTROS.areaMinima) continue;
      if (quartos < FILTROS.quartosMinimos) continue;

      const codigo = String(item.code || item.id);
      const bairro = item.address?.neighborhood || 'Caxias do Sul';
      const url = item.url?.startsWith('http') ? item.url : `${BASE_URL}${item.url}`;

      encontrados.set(codigo, {
        fonte: 'BT Imóveis',
        url,
        titulo: item.title || `${item.type || 'Imóvel'} - ${bairro}`,
        bairro,
        preco,
        area,
        quartos,
        imagem: item.images?.[0]?.src || '',
      });
    }

    offset += items.length;
  }

  return Array.from(encontrados.values());
}

module.exports = scrapeBtImoveis;