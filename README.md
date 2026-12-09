# Radar de Im\u00f3veis \u2022 Caxias do Sul

Monitoramento automatizado de im\u00f3veis \u00e0 venda em Caxias do Sul (RS), com painel web est\u00e1tico hospedado no GitHub Pages e notifica\u00e7\u00f5es em tempo real no Discord.

## Crit\u00e9rios de Busca

* **Finalidade:** Compra
* **Cidade:** Caxias do Sul - RS
* **Dormit\u00f3rios:** M\u00ednimo 3 quartos
* **\u00c1rea privativa:** M\u00ednimo 75 m\u00b2
* **Valor m\u00e1ximo:** R$ 450.000,00

## Imobili\u00e1rias Monitoradas

* **Bassanesi**
* **Duo Im\u00f3veis**
* **Grazziotin**

## Funcionalidades

* **Coleta Autom\u00e1tica (GitHub Actions):** executa a cada 4 horas, verifica novos an\u00fancios e detecta quedas de pre\u00e7o comparando com o hist\u00f3rico salvo em `docs/imoveis.json`.
* **Alertas no Discord:** envia cards com foto, bairro, metragem, valor por m\u00b2 e link direto sempre que um im\u00f3vel novo entra no radar ou baixa de pre\u00e7o.
* **Painel Web (GitHub Pages):** interface clara com filtros por imobili\u00e1ria, busca por bairro/t\u00edtulo, c\u00e1lculo autom\u00e1tico de `R$/m\u00b2`, campo de anota\u00e7\u00f5es pessoais e triagem (*Gostei*, *Pensar*, *J\u00e1 vi*, *N\u00e3o gostei*) salva no navegador com op\u00e7\u00e3o de exportar/importar backup.

## Estrutura do Projeto

```text
\u251c\u2500\u2500 .github/workflows/
\u2502   \u2514\u2500\u2500 radar.yml          # Automa\u00e7\u00e3o agendada no GitHub Actions
\u251c\u2500\u2500 docs/
\u2502   \u251c\u2500\u2500 css/style.css      # Estilos do painel web
\u2502   \u251c\u2500\u2500 index.html         # Interface do radar (GitHub Pages)
\u2502   \u2514\u2500\u2500 imoveis.json       # Base de dados atualizada pelo rob\u00f4
\u251c\u2500\u2500 scrapers/
\u2502   \u251c\u2500\u2500 bassanesi.js       # Coletor Bassanesi
\u2502   \u251c\u2500\u2500 duo.js             # Coletor Duo Im\u00f3veis
\u2502   \u2514\u2500\u2500 grazziotin.js      # Coletor Grazziotin
\u251c\u2500\u2500 discord.js             # Envio de embeds via Webhook do Discord
\u2514\u2500\u2500 index.js               # Orquestrador, filtros e controle de hist\u00f3rico