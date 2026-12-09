function parseValor(val) {
  if (typeof val === 'number') return Math.round(val);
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

function parseArea(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const str = String(val).replace(',', '.');
  let num = '';
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if ((c >= '0' && c <= '9') || c === '.') num += c;
  }
  return parseFloat(num) || 0;
}

function extrairImagemDuo(item) {
  if (!Array.isArray(item.fotos) || item.fotos.length === 0) return '';

  const principal = item.fotos.find(f => f && f.principal === 'S') || item.fotos[0];
  const arquivo = typeof principal === 'string' ? principal : (principal && principal.arquivo);
  if (!arquivo) return '';

  if (String(arquivo).startsWith('http')) return String(arquivo);
  return `https://api.duo.imb.br/duoimoveis-app/imagens/${arquivo}`;
}

module.exports = async function scrapeDuo() {
  const todos = [];
  const vistos = new Set();
  const tiposPermitidos = ['apartamento', 'casa', 'sobrado', 'cobertura', 'duplex', 'triplex'];

  for (let pagina = 1; pagina <= 100; pagina++) {
    const apiUrl = `https://duoimoveis.imb.br/imoveis?acao=venda&page=${pagina}&ordem=relevantes&method=getImoveis`;

    const res = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'X-Requested-With': 'XMLHttpRequest',
        'Referer': 'https://duoimoveis.imb.br/imoveis/venda'
      },
      signal: AbortSignal.timeout(20000)
    });

    if (!res.ok) break;

    const data = await res.json();
    const lista = Array.isArray(data.imoveis) ? data.imoveis : [];
    if (lista.length === 0) break;

    for (const item of lista) {
      const id = item.id_imovel;
      if (!id || vistos.has(id)) continue;
      vistos.add(id);

      const cidade = String(item.cidade || 'Caxias do Sul');
      if (!cidade.toLowerCase().includes('caxias')) continue;

      const categoria = String(item.categoria || 'Apartamento');
      if (!tiposPermitidos.some(t => categoria.toLowerCase().includes(t))) continue;

      const preco = parseValor(item.valor);
      const area = parseArea(item.area_privativa);
      const quartos = parseInt(item.dormitorios || 0, 10) || 0;
      const bairro = String(item.bairro || 'Caxias do Sul');

      const rota = item.url || `${item.categoria_url || 'apartamento'}/${item.cidade_url || 'caxias-do-sul'}/${item.bairro_url || 'bairro'}/${id}`;
      const url = new URL(rota, 'https://duoimoveis.imb.br').href;

      todos.push({
        fonte: 'Duo Im\u00f3veis',
        url,
        titulo: String(item.titulo || `${categoria} - ${bairro}`).slice(0, 90),
        bairro,
        preco,
        area,
        quartos,
        imagem: extrairImagemDuo(item)
      });
    }
  }

  return todos;
};