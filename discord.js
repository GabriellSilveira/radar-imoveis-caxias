function formatarBRL(valor) {
  return 'R$ ' + Number(valor || 0).toLocaleString('pt-BR');
}

function montarEmbed(imovel, tipo) {
  const ehQueda = tipo === 'queda';
  const valorM2 = imovel.area > 0 ? Math.round(imovel.preco / imovel.area) : 0;

  const embed = {
    title: `${ehQueda ? 'Baixou de pre\u00e7o: ' : 'Novo im\u00f3vel: '}${imovel.titulo}`,
    url: imovel.url,
    color: ehQueda ? 0xf59e0b : 0x16a34a,
    fields: [
      {
        name: 'Pre\u00e7o',
        value: ehQueda && imovel.precoAnterior
          ? `**${formatarBRL(imovel.preco)}** (era ~~${formatarBRL(imovel.precoAnterior)}~~)`
          : `**${formatarBRL(imovel.preco)}**`,
        inline: true
      },
      {
        name: 'Bairro',
        value: imovel.bairro || 'Caxias do Sul',
        inline: true
      },
      {
        name: 'Detalhes',
        value: `${imovel.area} m\u00b2 \u2022 ${imovel.quartos} quartos${valorM2 ? ` \u2022 ${formatarBRL(valorM2)}/m\u00b2` : ''}`,
        inline: false
      }
    ],
    footer: {
      text: `Fonte: ${imovel.fonte}`
    },
    timestamp: new Date().toISOString()
  };

  if (imovel.imagem && imovel.imagem.startsWith('http')) {
    embed.thumbnail = { url: imovel.imagem };
  }

  return embed;
}

async function notificarDiscord(novos = [], quedas = []) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    console.log('DISCORD_WEBHOOK_URL n\u00e3o configurada; pulando notifica\u00e7\u00e3o.');
    return;
  }

  const embeds = [
    ...novos.map(item => montarEmbed(item, 'novo')),
    ...quedas.map(item => montarEmbed(item, 'queda'))
  ];

  if (process.env.DISCORD_TEST_MESSAGE === 'true') {
    embeds.unshift({
      title: 'Radar Imóveis Caxias: teste do webhook',
      description: 'Esta é uma mensagem de teste enviada pelo GitHub Actions.',
      color: 0x2563eb,
      footer: {
        text: 'Fonte: GitHub Actions'
      },
      timestamp: new Date().toISOString()
    });
  }

  if (embeds.length === 0) return;

  for (let i = 0; i < embeds.length; i += 10) {
    const lote = embeds.slice(i, i + 10);
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Radar Im\u00f3veis Caxias',
        embeds: lote
      })
    });

    if (!res.ok) {
      console.error('Erro ao enviar para o Discord:', res.status, await res.text());
    }

    if (i + 10 < embeds.length) {
      await new Promise(r => setTimeout(r, 1200));
    }
  }
}

module.exports = { notificarDiscord };