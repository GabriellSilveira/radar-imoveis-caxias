const { fetchHtml } = require('./utils');

module.exports = async function scrapeCreditoReal() {
  try {
    const url = 'https://www.creditoreal.com.br/vendas/caxias-do-sul-rs';
    await fetchHtml(url, 'https://www.creditoreal.com.br/');
    return [];
  } catch (err) {
    if (err.message.includes('429')) {
      console.warn('Cr\u00e9dito Real bloqueou acesso direto (HTTP 429 - anti-bot ativo no site).');
      return [];
    }
    throw err;
  }
};