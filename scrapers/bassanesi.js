const cheerio = require('cheerio');
const { fetchHtml, normalizarTexto, extrairPrecos, extrairNumeroAntesDe } = require('./utils');

module.exports = async function scrapeBassanesi() {
  const todos = [];
  const vistos = new Set();

  for (let pagina = 1; pagina <= 6; pagina++) {
    const url = `https://www.bassanesi.com.br/comprar/cidade/caxias-do-sul/categoria/apartamento_apto-mobiliado_casa_casa-mobiliada/valor_ate/500000/${pagina}/`;
    const html = await fetchHtml(url, 'https://www.bassanesi.com.br/');
    const $ = cheerio.load(html);
    let achadosNaPagina = 0;

    $('a[href*="/imovel/"]').each((_, el) => {
      const hrefRaw = $(el).attr('href') || '';
      let link;
      try {
        link = new URL(hrefRaw, 'https://www.bassanesi.com.br').href.split('#')[0];
      } catch {
        return;
      }

      if (vistos.has(link)) return;

      let $card = null;
      let $atual = $(el);
      for (let i = 0; i < 8; i++) {
        const txt = $atual.text();
        const qtdCod = txt.split('C\u00f3d.').length - 1;
        if (qtdCod === 1 && txt.includes('R$')) {
          $card = $atual;
          break;
        }
        if (qtdCod > 1 || !$atual.parent().length) break;
        $atual = $atual.parent();
      }

      if (!$card) return;

      const texto = normalizarTexto($card.text());
      const precos = extrairPrecos(texto);
      if (precos.length === 0) return;

      const area = extrairNumeroAntesDe(texto, ['m\u00b2', 'm2']);
      const quartos = Math.round(extrairNumeroAntesDe(texto, ['dorm', 'quarto']));

      const tituloBruto = normalizarTexto($card.find('h2, h3, h4').first().text());
      const titulo = tituloBruto || 'Im\u00f3vel Bassanesi';

      let bairro = 'Caxias do Sul';
      const partesUrl = new URL(link).pathname.split('/').filter(Boolean);
      if (partesUrl.length >= 3) {
        bairro = partesUrl[2]
          .split('-')
          .map(p => p ? p[0].toUpperCase() + p.slice(1) : '')
          .join(' ');
      }

      const imgEl = $card.find('img').first();
      let imagem = imgEl.attr('data-src') || imgEl.attr('src') || '';
      if (imagem && !imagem.startsWith('http')) {
        try { imagem = new URL(imagem, 'https://www.bassanesi.com.br').href; } catch {}
      }

      vistos.add(link);
      achadosNaPagina++;

      todos.push({
        fonte: 'Bassanesi',
        url: link,
        titulo,
        bairro,
        preco: Math.max(...precos),
        area,
        quartos,
        imagem
      });
    });

    if (achadosNaPagina === 0) break;
  }

  return todos;
};