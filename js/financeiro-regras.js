/*
 * TATU - Regras do módulo Financeiro do meio ambiente.
 *
 * Foco: contratos e medições, gasto por programa, indicadores de custo unitário
 * (R$/m², R$/campanha...) e custo ambiental sobre o VGV e o CFF caucionado.
 * O orçado × realizado geral fica no app de Orçamento (Urbiverso), não aqui.
 *
 * Contrato: { id, empreendimentoId, licencaId, condicionanteId, numero, fornecedor, objeto,
 *             programa, fase, unidade, quantidade, valor, inicio, fim, status }
 * Medição:  { id, contratoId, numero, data, periodo, quantidade, valor, situacao: 'em_analise'|'aprovada'|'paga' }
 * Empreendimento (campos financeiros): { vgv, cffCaucionado, cffDesembolsado, area }
 *
 * Sem dependência de tela: funciona no navegador (window.TatuFinanceiroRegras) e no Node (testes).
 */
(function (raiz) {
  'use strict';

  var FASES = [
    { valor: 'LP', rotulo: 'LP - Licença Prévia' },
    { valor: 'LI', rotulo: 'LI - Licença de Instalação' },
    { valor: 'LO', rotulo: 'LO - Licença de Operação' },
    { valor: 'Obra', rotulo: 'Execução da obra' },
    { valor: 'Pós-obra', rotulo: 'Pós-obra' },
    { valor: 'Outro', rotulo: 'Outro / geral' }
  ];

  var UNIDADES = ['m²', 'ha', 'campanha', 'mês', 'relatório', 'unidade', 'muda', 'km', 'diária', 'verba (valor global)'];

  var PROGRAMAS_SUGERIDOS = [
    'Compensação ambiental (CA)', 'Compensação florestal (CF)', 'PBA - Plano Básico Ambiental', 'Monitoramento de fauna',
    'Afugentamento e resgate de fauna', 'Supressão vegetal', 'Recuperação de áreas degradadas (PRAD)', 'Gestão ambiental de obra',
    'Monitoramento de recursos hídricos', 'Educação ambiental', 'Estudos e projetos', 'Taxas e publicações', 'Gerenciamento'
  ];

  var STATUS_CONTRATO = { em_contratacao: 'Em contratação', vigente: 'Vigente', encerrado: 'Encerrado' };
  var SITUACAO_MEDICAO = { em_analise: 'Em análise', aprovada: 'Aprovada', paga: 'Paga' };

  function arred(v) { return Math.round(v * 100) / 100; }

  /** Lê valores como "R$ 1.234,56", "1234,56", "1234.56" ou número. */
  function lerValor(v) {
    if (typeof v === 'number') return isNaN(v) ? 0 : v;
    var t = String(v == null ? '' : v).replace(/R\$|\s/g, '');
    if (!t) return 0;
    var negativo = /^\(.*\)$/.test(t) || t.indexOf('-') === 0;
    t = t.replace(/[()\-]/g, '');
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
    var n = parseFloat(t);
    if (isNaN(n)) return 0;
    return negativo ? -n : n;
  }

  function formatarMoeda(v) {
    return 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatarNumero(v, casas) {
    return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas == null ? 2 : casas });
  }

  function formatarPercentual(v, casas) {
    if (v == null || !isFinite(v)) return '—';
    var c = casas == null ? 1 : casas;
    return (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }) + '%';
  }

  function soma(lista, campo) {
    return arred(lista.reduce(function (a, x) { return a + lerValor(campo ? x[campo] : x); }, 0));
  }

  function medicoesDo(contratoId, medicoes) {
    return medicoes.filter(function (m) { return m.contratoId === contratoId; });
  }

  /** Números de um contrato: medido, pago, saldo a medir e custo unitário. */
  function resumoContrato(c, medicoes) {
    var ms = medicoesDo(c.id, medicoes);
    var valor = lerValor(c.valor), qtd = lerValor(c.quantidade);
    var medido = soma(ms, 'valor');
    var qtdMedida = soma(ms, 'quantidade');
    var pago = soma(ms.filter(function (m) { return m.situacao === 'paga'; }), 'valor');
    return {
      contratado: valor, quantidade: qtd, medido: medido, quantidadeMedida: qtdMedida, pago: pago,
      saldo: arred(valor - medido),
      percentualMedido: valor ? medido / valor : null,
      custoUnitario: qtd ? valor / qtd : null,
      custoUnitarioMedido: qtdMedida ? medido / qtdMedida : null,
      medicoes: ms
    };
  }

  function passaFiltro(c, filtros) {
    return Object.keys(filtros || {}).every(function (k) { return !filtros[k] || c[k] === filtros[k]; });
  }

  /** Totais de uma lista de contratos (já filtrada ou não). */
  function totais(contratos, medicoes, filtros) {
    var cs = contratos.filter(function (c) { return passaFiltro(c, filtros); });
    var t = { contratos: cs.length, contratado: 0, medido: 0, pago: 0, saldo: 0 };
    cs.forEach(function (c) {
      var r = resumoContrato(c, medicoes);
      t.contratado += r.contratado; t.medido += r.medido; t.pago += r.pago;
    });
    t.contratado = arred(t.contratado); t.medido = arred(t.medido); t.pago = arred(t.pago);
    t.saldo = arred(t.contratado - t.medido);
    return t;
  }

  /** Contratado, medido e saldo agrupados por um campo do contrato (programa, fase, fornecedor...). */
  function agrupar(contratos, medicoes, campo, filtros) {
    var g = {};
    contratos.filter(function (c) { return passaFiltro(c, filtros); }).forEach(function (c) {
      var nome = c[campo] || '(sem ' + campo + ')';
      if (!g[nome]) g[nome] = { nome: nome, contratos: 0, contratado: 0, medido: 0, pago: 0 };
      var r = resumoContrato(c, medicoes);
      g[nome].contratos++;
      g[nome].contratado += r.contratado; g[nome].medido += r.medido; g[nome].pago += r.pago;
    });
    return Object.keys(g).map(function (k) {
      var x = g[k];
      x.contratado = arred(x.contratado); x.medido = arred(x.medido); x.pago = arred(x.pago);
      x.saldo = arred(x.contratado - x.medido);
      return x;
    }).sort(function (a, b) { return b.contratado - a.contratado; });
  }

  /**
   * Indicadores de custo unitário para orientar novas contratações.
   * Agrupa por programa + unidade; só entram contratos com quantidade e unidade
   * mensurável (não "verba"). Média ponderada = soma dos valores / soma das quantidades.
   */
  function indicadoresCusto(contratos, filtros) {
    var g = {};
    contratos.filter(function (c) { return passaFiltro(c, filtros); }).forEach(function (c) {
      var qtd = lerValor(c.quantidade), valor = lerValor(c.valor);
      if (!qtd || !valor || !c.unidade || /^verba/.test(c.unidade)) return;
      var chave = (c.programa || '(sem programa)') + '|' + c.unidade;
      if (!g[chave]) g[chave] = { programa: c.programa || '(sem programa)', unidade: c.unidade, contratos: [], valor: 0, quantidade: 0 };
      g[chave].contratos.push({ id: c.id, numero: c.numero, fornecedor: c.fornecedor, custo: valor / qtd, inicio: c.inicio });
      g[chave].valor += valor; g[chave].quantidade += qtd;
    });
    return Object.keys(g).map(function (k) {
      var x = g[k];
      var custos = x.contratos.map(function (c) { return c.custo; });
      return {
        programa: x.programa, unidade: x.unidade, n: custos.length,
        mediaPonderada: x.valor / x.quantidade,
        media: custos.reduce(function (a, b) { return a + b; }, 0) / custos.length,
        minimo: Math.min.apply(null, custos), maximo: Math.max.apply(null, custos),
        contratos: x.contratos
      };
    }).sort(function (a, b) { return a.programa.localeCompare(b.programa, 'pt') || a.unidade.localeCompare(b.unidade, 'pt'); });
  }

  /** Custo ambiental de um empreendimento, por fase, e o peso sobre VGV, CFF caucionado e área. */
  function custoEmpreendimento(emp, contratos, medicoes) {
    var cs = contratos.filter(function (c) { return c.empreendimentoId === emp.id; });
    var porFase = FASES.map(function (f) {
      var t = totais(cs.filter(function (c) { return (c.fase || 'Outro') === f.valor; }), medicoes);
      return { fase: f.valor, rotulo: f.rotulo, contratado: t.contratado, medido: t.medido };
    });
    var t = totais(cs, medicoes);
    var vgv = lerValor(emp.vgv), cff = lerValor(emp.cffCaucionado), area = lerValor(emp.area);
    var cffDes = lerValor(emp.cffDesembolsado);
    return {
      contratos: t.contratos, contratado: t.contratado, medido: t.medido, pago: t.pago, saldo: t.saldo,
      porFase: porFase,
      vgv: vgv, cff: cff, cffDesembolsado: cffDes, area: area,
      sobreVgv: vgv ? t.contratado / vgv : null,
      sobreCff: cff ? t.contratado / cff : null,
      sobreCffDesembolsado: cffDes ? t.contratado / cffDes : null,
      porM2: area ? t.contratado / area : null
    };
  }

  // ---------- Importação de planilha (CSV) ----------

  /** Lê um CSV separado por ';', ',' ou tabulação (aceita aspas). Devolve lista de linhas. */
  function lerCsv(texto) {
    texto = String(texto || '').replace(/^﻿/, '');
    var primeira = texto.split(/\r?\n/)[0] || '';
    var sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ';' : ',';
    if (primeira.indexOf('\t') >= 0) sep = '\t';
    var linhas = [], linha = [], campo = '', aspas = false;
    for (var i = 0; i < texto.length; i++) {
      var ch = texto[i];
      if (aspas) {
        if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
        else if (ch === '"') aspas = false;
        else campo += ch;
      } else if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && texto[i + 1] === '\n') i++;
        linha.push(campo); linhas.push(linha); linha = []; campo = '';
      } else campo += ch;
    }
    if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
    return linhas.filter(function (l) { return l.some(function (c) { return String(c).trim(); }); });
  }

  function normalizar(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  }

  /** "31/12/2026" ou "2026-12-31" -> "2026-12-31". */
  function lerDataBr(t) {
    t = String(t || '').trim();
    var m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : '';
  }

  // Nomes de coluna aceitos (sem acento, espaço e maiúscula) para cada campo.
  var COLUNAS = {
    contratos: {
      numero: ['numero', 'contrato', 'ncontrato', 'numerodocontrato'], empreendimento: ['empreendimento'],
      fornecedor: ['fornecedor', 'contratada', 'empresa'], objeto: ['objeto', 'descricao'], programa: ['programa'],
      fase: ['fase', 'etapa'], unidade: ['unidade', 'un'], quantidade: ['quantidade', 'qtd', 'qtde'],
      valor: ['valor', 'valorcontratado', 'valortotal'], inicio: ['inicio', 'datainicio'], fim: ['fim', 'termino', 'datafim'],
      status: ['status', 'situacao']
    },
    medicoes: {
      contrato: ['contrato', 'numerodocontrato', 'ncontrato'], numero: ['medicao', 'numero', 'nmedicao'],
      data: ['data', 'datamedicao'], periodo: ['periodo', 'referencia'], quantidade: ['quantidade', 'qtd', 'qtde'],
      valor: ['valor', 'valormedido'], situacao: ['situacao', 'status']
    }
  };

  function lerTabela(texto, mapa, obrigatorios) {
    var linhas = lerCsv(texto);
    if (linhas.length < 2) throw new Error('A planilha está vazia.');
    var pos = {};
    linhas[0].forEach(function (c, i) {
      var n = normalizar(c);
      Object.keys(mapa).forEach(function (campo) { if (pos[campo] == null && mapa[campo].indexOf(n) >= 0) pos[campo] = i; });
    });
    var faltam = obrigatorios.filter(function (o) { return pos[o] == null; });
    if (faltam.length) throw new Error('Não encontrei a(s) coluna(s): ' + faltam.join(', ') + '.');
    return linhas.slice(1).map(function (l) {
      var x = {};
      Object.keys(pos).forEach(function (campo) { x[campo] = String(l[pos[campo]] == null ? '' : l[pos[campo]]).trim(); });
      return x;
    });
  }

  function lerFase(t) {
    var n = normalizar(t);
    if (!n) return '';
    if (n.indexOf('pos') === 0) return 'Pós-obra';
    if (n.indexOf('obra') === 0 || n === 'execucao') return 'Obra';
    var f = FASES.find(function (x) { return normalizar(x.valor) === n || normalizar(x.rotulo) === n; });
    return f ? f.valor : 'Outro';
  }

  function importarContratos(texto) {
    return lerTabela(texto, COLUNAS.contratos, ['valor']).map(function (x) {
      x.valor = lerValor(x.valor);
      x.quantidade = lerValor(x.quantidade) || '';
      x.inicio = lerDataBr(x.inicio); x.fim = lerDataBr(x.fim);
      x.fase = lerFase(x.fase);
      var st = normalizar(x.status);
      x.status = st.indexOf('encerr') === 0 ? 'encerrado' : st.indexOf('contrat') === 0 && st !== 'contratado' ? 'em_contratacao' : 'vigente';
      return x;
    }).filter(function (x) { return x.valor && (x.numero || x.objeto || x.fornecedor); });
  }

  function importarMedicoes(texto) {
    return lerTabela(texto, COLUNAS.medicoes, ['contrato', 'valor']).map(function (x) {
      x.valor = lerValor(x.valor);
      x.quantidade = lerValor(x.quantidade) || '';
      x.data = lerDataBr(x.data);
      var s = normalizar(x.situacao);
      x.situacao = s.indexOf('pag') === 0 ? 'paga' : s.indexOf('aprov') === 0 ? 'aprovada' : 'em_analise';
      return x;
    }).filter(function (x) { return x.contrato && x.valor; });
  }

  var API = {
    FASES: FASES, UNIDADES: UNIDADES, PROGRAMAS_SUGERIDOS: PROGRAMAS_SUGERIDOS,
    STATUS_CONTRATO: STATUS_CONTRATO, SITUACAO_MEDICAO: SITUACAO_MEDICAO,
    lerValor: lerValor, formatarMoeda: formatarMoeda, formatarNumero: formatarNumero, formatarPercentual: formatarPercentual,
    resumoContrato: resumoContrato, totais: totais, agrupar: agrupar,
    indicadoresCusto: indicadoresCusto, custoEmpreendimento: custoEmpreendimento,
    lerCsv: lerCsv, lerDataBr: lerDataBr, importarContratos: importarContratos, importarMedicoes: importarMedicoes
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else raiz.TatuFinanceiroRegras = API;
})(this);
