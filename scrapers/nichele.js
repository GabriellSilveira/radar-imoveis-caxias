const BASE_URL = 'https://www.nicheleimoveis.com.br';

function slugify(str) {
  return String(str || '')
    .normalize('NFD')
    .split('')
    .filter(c => c.charCodeAt(0) < 128)
    .join('')
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .join('-');
}

function extrairImagemNichele(item) {
  if (!Array.isArray(item.ALBUM) || item.ALBUM.length === 0) return '';
  const primeira = item.ALBUM[0];
  const arquivo = typeof primeira === 'string' ? primeira : (primeira && primeira.ARQUIVOFOTO);
  if (!arquivo) return '';

  const str = String(arquivo).trim();
  if (str.startsWith('http')) return str;

  const pontoIdx = str.lastIndexOf('.');
  const baseNome = pontoIdx > 0 ? str.slice(0, pontoIdx) : str;
  return `${BASE_URL}/api/fotos/card/${baseNome}.webp`;
}

function montarUrlNichele(item, tipo, cidade, bairro, codigo) {
  const u = item.URLDATA;
  if (u && u.funcao && u.tipo && u.cidade && u.bairro && u.codigo) {
    return `${BASE_URL}/${u.funcao}/${u.tipo}/${u.cidade}/${u.bairro}/${u.codigo}`;
  }
  return `${BASE_URL}/venda/${slugify(tipo)}/${slugify(cidade)}/${slugify(bairro)}/${codigo}`;
}

module.exports = async function scrapeNichele() {
  const todos = [];
  const vistos = new Set();

  for (let pagina = 1; pagina <= 30; pagina++) {
    const params = new URLSearchParams({
      type: 'TIPOVENDA',
      price: JSON.stringify({ min: 0, max: 450000 }),
      building_type: 'Apartamento,Casa',
      city: 'Caxias do Sul',
      area: JSON.stringify({ min: 75, max: 10000 }),
      page: String(pagina)
    });

    const res = await fetch(`${BASE_URL}/api/buildings?${params.toString()}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'application/json',
        'Referer': `${BASE_URL}/venda`
      },
      signal: AbortSignal.timeout(20000)
    });

    if (!res.ok) break;

    const json = await res.json();
    const lista = Array.isArray(json.data) ? json.data : [];
    if (lista.length === 0) break;

    for (const item of lista) {
      const codigo = item.CODIGOIMOVEL;
      if (!codigo || vistos.has(codigo)) continue;
      vistos.add(codigo);

      const cidade = String(item.CIDADE || 'Caxias do Sul').trim();
      if (!cidade.toLowerCase().includes('caxias')) continue;

      const tipo = String(item.TIPOIMOVEL || 'Apartamento').trim();
      const bairro = String(item.BAIRRO || 'Caxias do Sul').trim();
      const preco = Math.round(parseFloat(String(item.VALORVENDA || '0').replace(',', '.')) || 0);
      const area = parseFloat(String(item.AREAPRIVATIVA || item.AREATOTAL || '0').replace(',', '.')) || 0;
      const quartos = parseInt(item.QUANTIDADEDORMITORIO || 0, 10) || 0;

      const edificio = item.EDIFICIO ? String(item.EDIFICIO).trim() : '';
      const tituloBase = edificio || `${tipo} - ${bairro}`;
      const titulo = `${tituloBase} (C\u00f3d. ${codigo})`.slice(0, 95);

      todos.push({
        fonte: 'Nichele Imoveis',
        url: montarUrlNichele(item, tipo, cidade, bairro, codigo),
        titulo,
        bairro,
        preco,
        area,
        quartos,
        imagem: extrairImagemNichele(item)
      });
    }

    if (!json.next_page_url) break;
  }

  return todos;
};