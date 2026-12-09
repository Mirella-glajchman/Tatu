/*
 * TATU - Telas do módulo Financeiro do meio ambiente.
 *   #/financeiro               visão geral: custos por natureza, ato autorizativo, fase, programa e empreendimento
 *   #/financeiro-contratos     contratos;  #/contrato/ID  contrato e medições (prevista > medida > liberada > NF > paga)
 *   #/financeiro-despesas      taxas, publicações e outras despesas avulsas
 *   #/financeiro-compensacoes  compensações ambientais e florestais;  #/compensacao/ID
 *   #/financeiro-indicadores   custos unitários de referência (R$/m², R$/campanha...)
 *
 * VGV, CFF e área são guardados no próprio empreendimento, mas editados aqui.
 */
(function (raiz) {
  'use strict';
  var F = raiz.TatuFinanceiroRegras;
  var D = raiz.TatuDados;
  var R = raiz.TatuRegras;
  var A = raiz.TatuApp;
  var esc = A.esc, moeda = F.formatarMoeda, pct = F.formatarPercentual, num = F.formatarNumero, data = R.formatarData;
  var doc = raiz.document;

  // ---------- Estado da tela (lembrado enquanto a aba do navegador estiver aberta) ----------

  function lerEstado() {
    try { return JSON.parse(sessionStorage.getItem('tatu:financeiro') || '{}'); } catch (e) { return {}; }
  }
  function mudarEstado(mudancas) {
    try { sessionStorage.setItem('tatu:financeiro', JSON.stringify(Object.assign(lerEstado(), mudancas))); } catch (x) { /* sem sessão */ }
    A.desenhar();
  }
  function filtros() { return lerEstado().filtros || {}; }

  function dados() {
    return { contratos: D.listar('contratos'), medicoes: D.listar('medicoes'), despesas: D.listar('despesas'), compensacoes: D.listar('compensacoes') };
  }

  function nomeEmp(id) {
    var e = id && D.obter('empreendimentos', id);
    return e ? e.nome : '';
  }

  function distintos(colecao, campo, base) {
    var v = {};
    D.listar(colecao).forEach(function (c) { if (c[campo]) v[c[campo]] = 1; });
    (base || []).forEach(function (x) { v[x] = 1; });
    return Object.keys(v).sort(function (a, b) { return a.localeCompare(b, 'pt'); });
  }

  function texto(v) { return v ? String(v).replace('.', ',') : ''; }

  /** Converte dados da versão anterior para o formato atual, uma vez. */
  (function migrar() {
    D.listar('medicoes').forEach(function (m) {
      if (m.valor != null && m.valorMedido == null) {
        var novo = Object.assign({}, m, { valorMedido: m.valor, dataMedicao: m.data, dataPrevista: m.data, valorPrevisto: m.valor });
        if (m.situacao === 'aprovada' || m.situacao === 'paga') novo.dataLiberacao = m.data;
        if (m.situacao === 'paga') novo.dataPagamento = m.data;
        delete novo.valor; delete novo.data; delete novo.situacao;
        D.salvar('medicoes', novo);
      }
    });
    D.listar('contratos').forEach(function (c) {
      if (!c.natureza) {
        D.salvar('contratos', Object.assign({}, c, {
          natureza: 'programa_obra', ato: { LP: 'LP', LI: 'LI', LO: 'LO' }[c.fase] || 'GERAL',
          fase: { LP: 'planejamento', LI: 'instalacao', LO: 'operacao', Obra: 'instalacao', 'Pós-obra': 'operacao' }[c.fase] || 'geral'
        }));
      }
    });
  })();

  // ---------- Pedaços reaproveitados ----------

  function abas(ativa) {
    var lista = [['financeiro', 'Visão geral'], ['financeiro-contratos', 'Contratos e medições'], ['financeiro-despesas', 'Taxas e despesas'],
      ['financeiro-compensacoes', 'Compensações'], ['financeiro-indicadores', 'Indicadores de custo']];
    return '<div class="abas">' + lista.map(function (a) {
      return '<a href="#/' + a[0] + '"' + (a[0] === ativa ? ' class="ativa"' : '') + '>' + a[1] + '</a>';
    }).join('') + '</div>';
  }

  function objOpcoes(obj) { return Object.keys(obj).map(function (k) { return { valor: k, rotulo: obj[k] }; }); }

  var FILTROS = {
    empreendimentoId: function () { return { rotulo: 'Empreendimento', todos: 'Todos', opcoes: D.listar('empreendimentos').map(function (e) { return { valor: e.id, rotulo: e.nome }; }) }; },
    natureza: function () { return { rotulo: 'Natureza da despesa', todos: 'Todas', opcoes: F.NATUREZAS }; },
    ato: function () { return { rotulo: 'Ato autorizativo', todos: 'Todos', opcoes: F.ATOS }; },
    fase: function () { return { rotulo: 'Fase', todos: 'Todas', opcoes: F.FASES }; },
    programa: function () { return { rotulo: 'Programa', todos: 'Todos', opcoes: distintos('contratos', 'programa', distintos('despesas', 'programa')) }; },
    status: function () { return { rotulo: 'Status', todos: 'Todos', opcoes: objOpcoes(F.STATUS_CONTRATO) }; },
    pago: function () { return { rotulo: 'Pagamento', todos: 'Todos', opcoes: [{ valor: 'sim', rotulo: 'Pagas' }, { valor: 'nao', rotulo: 'A pagar' }] }; }
  };

  function barraFiltros(campos) {
    var f = filtros();
    var html = '<div class="filtros">';
    campos.forEach(function (c) {
      var d = FILTROS[c]();
      html += '<label>' + d.rotulo + ' <select data-ffiltro="' + c + '"><option value="">' + d.todos + '</option>' + A.opcoes(d.opcoes, f[c]) + '</select></label>';
    });
    var algum = campos.some(function (k) { return f[k]; });
    return html + (algum ? '<button class="botao pequeno secundario" id="limpar-filtros">Limpar filtros</button>' : '') + '</div>';
  }

  function filtrosDe(campos) {
    var f = filtros(), r = {};
    campos.forEach(function (c) { if (f[c]) r[c] = f[c]; });
    return r;
  }

  function ligarFiltros(area, campos) {
    area.querySelectorAll('[data-ffiltro]').forEach(function (s) {
      s.onchange = function () { var f = filtros(); f[s.dataset.ffiltro] = s.value; mudarEstado({ filtros: f }); };
    });
    var l = doc.getElementById('limpar-filtros');
    if (l) l.onclick = function () {
      var f = filtros(); campos.forEach(function (c) { delete f[c]; }); mudarEstado({ filtros: f });
    };
  }

  function indicador(titulo, valor, detalhe, cor, barra) {
    return '<div class="indicador ' + (cor || '') + '"><span>' + titulo + '</span><strong class="valor-moeda">' + valor + '</strong>' +
      (barra != null ? '<div class="medidor"><i style="width:' + Math.max(0, Math.min(100, barra * 100)).toFixed(1) + '%"></i></div>' : '') +
      (detalhe ? '<small>' + detalhe + '</small>' : '') + '</div>';
  }

  /** Barras horizontais: custo total (claro) e pago (escuro por cima). */
  function barras(grupos, nomeDe) {
    if (!grupos.length) return '<p class="vazio">Nenhum custo com estes filtros.</p>';
    var max = Math.max.apply(null, grupos.map(function (g) { return g.compromisso; }).concat([1]));
    var html = '<div class="barras">';
    grupos.forEach(function (g) {
      html += '<div class="barra-linha"><div class="barra-nome">' + esc(nomeDe(g.chave)) + '</div>' +
        '<div class="barra-trilhos"><div class="trilho trilho-duplo"><i class="b-contr" style="width:' + (g.compromisso / max * 100).toFixed(1) + '%">' +
        '<i class="b-med" style="width:' + (g.compromisso ? Math.min(100, g.pago / g.compromisso * 100) : 0).toFixed(1) + '%"></i></i></div>' +
        '<div class="barra-valores"><strong>' + moeda(g.compromisso) + '</strong> · pago ' + moeda(g.pago) + ' · a pagar ' + moeda(g.saldo) + '</div></div></div>';
    });
    return html + '</div><div class="legenda"><span><i class="b-contr"></i>Custo total</span><span><i class="b-med"></i>Pago</span></div>';
  }

  function prepararLista(id, valores) {
    var el = doc.getElementById(id);
    if (!el) { el = doc.createElement('datalist'); el.id = id; doc.body.appendChild(el); }
    el.innerHTML = A.opcoes(valores);
  }

  /** Campos de classificação comuns a contratos, despesas e compensações. */
  function camposClassificacao(x, comNatureza) {
    var emps = D.listar('empreendimentos').map(function (e) { return { valor: e.id, rotulo: e.nome }; });
    var lics = D.listar('licencas').map(function (l) { return { valor: l.id, rotulo: nomeEmp(l.empreendimentoId) + ' · ' + l.numero }; });
    var campos = [
      { nome: 'empreendimentoId', rotulo: 'Empreendimento', tipo: 'select', obrigatorio: true,
        opcoesHtml: '<option value="">Escolha…</option>' + A.opcoes(emps, x.empreendimentoId || '') }
    ];
    if (comNatureza) {
      campos.push({ nome: 'natureza', rotulo: 'Natureza da despesa', tipo: 'select', opcoesHtml: A.opcoes(F.NATUREZAS, x.natureza) });
    }
    campos.push(
      { nome: 'ato', rotulo: 'Ato autorizativo', tipo: 'select', opcoesHtml: A.opcoes(F.ATOS, x.ato || 'GERAL') },
      { nome: 'fase', rotulo: 'Fase', tipo: 'select', opcoesHtml: '<option value="">(pela fase do ato)</option>' + A.opcoes(F.FASES, x.fase || '') },
      { nome: 'licencaId', rotulo: 'Licença cadastrada no TATU (opcional)', tipo: 'select', opcoesHtml: '<option value="">(nenhuma)</option>' + A.opcoes(lics, x.licencaId || '') }
    );
    return campos;
  }

  function linkCondicionante(x) {
    var conds = D.listar('condicionantes').map(function (c) {
      var l = D.obter('licencas', c.licencaId) || {};
      return { valor: c.id, rotulo: (l.numero || '') + ' · item ' + (c.item || '') + ' · ' + String(c.descricao || '').slice(0, 60) };
    });
    return { nome: 'condicionanteId', rotulo: 'Condicionante atendida (opcional)', tipo: 'select', largo: true,
      opcoesHtml: '<option value="">(nenhuma)</option>' + A.opcoes(conds, x.condicionanteId || '') };
  }

  function seloEtapa(etapa) {
    var cor = { prevista: 'cinza', medida: 'amarelo', liberada: 'azul', faturada: 'azul', paga: 'verde' }[etapa];
    return '<span class="selo selo-' + cor + '">' + esc(F.rotulo(F.ETAPAS_MEDICAO, etapa)) + '</span>';
  }

  function seloStatus(s) {
    var cor = { vigente: 'verde', encerrado: 'cinza', em_contratacao: 'azul' }[s] || 'cinza';
    return '<span class="selo selo-' + cor + '">' + esc(F.STATUS_CONTRATO[s] || 'Vigente') + '</span>';
  }

  function rotuloClassificacao(x) {
    return esc(F.rotulo(F.NATUREZAS, x.natureza)) + '<br><small class="discreto">' + esc(F.rotulo(F.ATOS, x.ato || 'GERAL')) + '</small>';
  }

  function ligarBusca(id, chave) {
    var campo = doc.getElementById(id);
    campo.oninput = function () {
      var pos = campo.selectionStart, m = {};
      m[chave] = campo.value;
      mudarEstado(m);
      var novo = doc.getElementById(id);
      novo.focus(); novo.setSelectionRange(pos, pos);
    };
  }

  // ---------- Visão geral ----------

  var CAMPOS_VISAO = ['empreendimentoId', 'fase', 'natureza', 'ato', 'programa'];

  function mesTexto(m) {
    var nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    return nomes[Number(m.slice(5, 7)) - 1] + '/' + m.slice(2, 4);
  }

  function somarMesesTexto(mes, n) { return R.somarMeses(mes + '-01', n).slice(0, 7); }

  function graficoCronograma(meses, mesAtual) {
    var max = Math.max.apply(null, meses.map(function (m) { return m.pago + m.previsto; }).concat([1]));
    return '<div class="colunas" role="img" aria-label="Desembolso por mês">' + meses.map(function (m) {
      return '<div class="coluna-mes' + (m.mes === mesAtual ? ' atual' : '') + '" title="' + mesTexto(m.mes) + ': pago ' + moeda(m.pago) + ', previsto ' + moeda(m.previsto) + '">' +
        '<div class="pilha"><i class="b-prev" style="height:' + (m.previsto / max * 100).toFixed(1) + '%"></i><i class="b-pago" style="height:' + (m.pago / max * 100).toFixed(1) + '%"></i></div>' +
        '<b>' + mesTexto(m.mes) + '</b></div>';
    }).join('') + '</div><div class="legenda"><span><i class="b-pago"></i>Pago</span><span><i class="b-prev"></i>Previsto (ainda não pago)</span>' +
      '<span>Passe o mouse sobre um mês para ver os valores.</span></div>';
  }

  function telaVisaoGeral(area) {
    var d = dados();
    var f = filtrosDe(CAMPOS_VISAO);
    var todos = F.lancamentos(d);
    var lista = todos.filter(function (x) { return F.passaFiltro(x, f); });
    var t = F.totais(lista);
    var mesAtual = R.hojeTexto().slice(0, 7);
    var crono = F.cronograma(d, f, somarMesesTexto(mesAtual, -6), somarMesesTexto(mesAtual, 6));
    var somaPrev = function (ms) { return ms.reduce(function (a, m) { return a + m.previsto; }, 0); };
    var atrasado = somaPrev(F.cronograma(d, f, '2000-01', somarMesesTexto(mesAtual, -1)));
    var prox90 = somaPrev(F.cronograma(d, f, mesAtual, somarMesesTexto(mesAtual, 2)));

    var html = abas('financeiro') + '<h1>Custos de meio ambiente</h1>';
    if (!todos.length) {
      html += '<div class="cartao boas-vindas"><h2>Comece pelos contratos, taxas e compensações</h2>' +
        '<p>Cadastre os contratos ambientais com a previsão das medições, as taxas e publicações e as compensações. ' +
        'O TATU junta tudo e mostra quanto custa cada programa, cada ato autorizativo e cada fase de cada empreendimento.</p>' +
        '<p><a class="botao" href="#/financeiro-contratos">Contratos e medições</a> <button class="botao secundario" id="fin-exemplo">Carregar dados de exemplo</button></p></div>';
    }
    html += barraFiltros(CAMPOS_VISAO);
    html += '<div class="indicadores indicadores-fin">' +
      indicador('Custo ambiental total', moeda(t.compromisso), 'contratos, despesas e compensações') +
      indicador('Pago', moeda(t.pago), pct(t.compromisso ? t.pago / t.compromisso : null) + ' do total', 'verde', t.compromisso ? t.pago / t.compromisso : null) +
      indicador('Saldo a pagar', moeda(t.saldo), 'total − pago', 'azul') +
      indicador('Vence em até 3 meses', moeda(prox90), 'medições e despesas previstas', 'amarelo') +
      (atrasado ? indicador('Previsto e não pago', moeda(atrasado), 'de meses anteriores', 'vermelho') : '') +
      '</div>';

    html += '<section class="cartao"><h2>Desembolso mês a mês</h2>' + graficoCronograma(crono, mesAtual) + '</section>';

    html += '<div class="duas-colunas">' +
      '<section class="cartao"><h2>Por natureza da despesa</h2>' + barras(F.agrupar(lista, 'natureza'), function (k) { return F.rotulo(F.NATUREZAS, k); }) + '</section>' +
      '<section class="cartao"><h2>Por ato autorizativo</h2>' + barras(F.agrupar(lista, 'ato'), function (k) { return F.rotulo(F.ATOS, k); }) + '</section>' +
      '<section class="cartao"><h2>Por fase do empreendimento</h2>' + barras(F.agrupar(lista, 'fase'), function (k) { return F.rotulo(F.FASES, k); }) + '</section>' +
      '<section class="cartao"><h2>Por programa ambiental</h2>' + barras(F.agrupar(lista.filter(function (x) { return x.programa; }), 'programa'), function (k) { return k; }) + '</section>' +
      '</div>';

    html += '<section class="cartao"><h2>Custo ambiental sobre VGV e CFF</h2>' + tabelaEmpreendimentos(lista, f) + '</section>';
    html += '<section class="cartao"><h2>Detalhamento</h2>' + tabelaDetalhe(lista) + '</section>';

    area.innerHTML = html;
    ligarFiltros(area, CAMPOS_VISAO);
    area.querySelectorAll('[data-valores-emp]').forEach(function (b) {
      b.onclick = function () { formValoresEmpreendimento(D.obter('empreendimentos', b.dataset.valoresEmp)); };
    });
    var ex = doc.getElementById('fin-exemplo');
    if (ex) ex.onclick = function () { raiz.TatuExemplo.carregarFinanceiro(); A.desenhar(); };
  }

  function tabelaDetalhe(lista) {
    if (!lista.length) return '<p class="vazio">Nada para mostrar.</p>';
    var origem = { contrato: 'Contrato', despesa: 'Despesa', compensacao: 'Compensação' };
    var link = { contrato: '#/contrato/', compensacao: '#/compensacao/', despesa: '' };
    var ordenada = lista.slice().sort(function (a, b) { return b.compromisso - a.compromisso; });
    var html = '<div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Origem</th><th>Empreendimento</th><th>Natureza / ato</th><th>Programa</th>' +
      '<th>Custo</th><th>Pago</th><th>A pagar</th></tr></thead><tbody>';
    ordenada.slice(0, 200).forEach(function (x) {
      var nome = origem[x.origem] + (x.descricao ? ': ' + x.descricao : '');
      html += '<tr><td class="texto">' + (link[x.origem] ? '<a href="' + link[x.origem] + esc(x.origemId) + '">' + esc(nome) + '</a>' : esc(nome)) + '</td>' +
        '<td class="texto">' + esc(nomeEmp(x.empreendimentoId)) + '</td><td class="texto">' + rotuloClassificacao(x) + '</td>' +
        '<td class="texto">' + esc(x.programa) + '</td><td>' + moeda(x.compromisso) + '</td><td>' + moeda(x.pago) + '</td>' +
        '<td>' + moeda(x.compromisso - x.pago) + '</td></tr>';
    });
    return html + '</tbody></table></div>' + (lista.length > 200 ? '<p class="discreto nota">Mostrando os 200 maiores de ' + lista.length + '. Use os filtros para ver os outros.</p>' : '');
  }

  function tabelaEmpreendimentos(lista, f) {
    var emps = D.listar('empreendimentos').filter(function (e) { return !f.empreendimentoId || e.id === f.empreendimentoId; });
    if (!emps.length) return '<p class="vazio">Nenhum empreendimento cadastrado.</p>';
    var html = '<div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Empreendimento</th><th>Custo ambiental</th><th>Pago</th>' +
      '<th>VGV</th><th>% do VGV</th><th>CFF caucionado</th><th>% do CFF</th><th>CFF desembolsado</th><th>% do desembolsado</th><th>R$/m²</th><th></th></tr></thead><tbody>';
    emps.forEach(function (e) {
      var r = F.custoEmpreendimento(e, lista);
      html += '<tr><td class="texto">' + esc(e.nome) + '</td><td>' + moeda(r.compromisso) + '</td><td>' + moeda(r.pago) + '</td>' +
        '<td>' + (r.vgv ? moeda(r.vgv) : '—') + '</td><td><strong>' + pct(r.sobreVgv, 2) + '</strong></td>' +
        '<td>' + (r.cff ? moeda(r.cff) : '—') + '</td><td><strong>' + pct(r.sobreCff, 2) + '</strong></td>' +
        '<td>' + (r.cffDesembolsado ? moeda(r.cffDesembolsado) : '—') + '</td><td>' + pct(r.sobreCffDesembolsado, 2) + '</td>' +
        '<td>' + (r.porM2 != null ? moeda(r.porM2) : '—') + '</td>' +
        '<td class="acoes-linha"><button class="botao pequeno secundario" data-valores-emp="' + esc(e.id) + '">' +
        (r.vgv || r.cff ? 'Editar valores' : 'Informar VGV e CFF') + '</button></td></tr>';
    });
    var filtrado = Object.keys(f).some(function (k) { return k !== 'empreendimentoId' && f[k]; });
    return html + '</tbody></table></div><p class="discreto nota">Os percentuais usam o custo ambiental total' +
      (filtrado ? ' dos itens filtrados' : '') + ' (contratos + despesas + compensações).</p>';
  }

  function formValoresEmpreendimento(e) {
    A.abrirFormulario('VGV e CFF · ' + e.nome, [
      { nome: 'vgv', rotulo: 'VGV - Valor Geral de Vendas (R$)', valor: texto(e.vgv), decimal: true, largo: true },
      { nome: 'cffCaucionado', rotulo: 'CFF caucionado - valor total (R$)', valor: texto(e.cffCaucionado), decimal: true },
      { nome: 'cffDesembolsado', rotulo: 'CFF - valor final desembolsado (R$)', valor: texto(e.cffDesembolsado), decimal: true,
        ajuda: 'Opcional. Preencha quando souber o valor final.' },
      { nome: 'area', rotulo: 'Área do empreendimento (m²)', valor: texto(e.area), decimal: true, ajuda: 'Opcional. Usada no custo por m².' }
    ], function (val) {
      var novo = Object.assign({}, e);
      Object.keys(val).forEach(function (k) { novo[k] = F.lerValor(val[k]) || ''; });
      D.salvar('empreendimentos', novo);
    });
  }

  // ---------- Contratos ----------

  var CAMPOS_CONTRATOS = ['empreendimentoId', 'natureza', 'ato', 'programa', 'status'];

  function tabelaContratos(lista) {
    var med = D.listar('medicoes');
    var html = '<div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Contrato</th><th>Empreendimento</th><th>Programa</th><th>Natureza / ato</th>' +
      '<th>Contratado</th><th>Pago</th><th>Saldo devedor</th><th>A pagar agora</th><th>Status</th></tr></thead><tbody>';
    lista.forEach(function (c) {
      var r = F.resumoContrato(c, med);
      html += '<tr><td class="texto"><a href="#/contrato/' + esc(c.id) + '">' + esc(c.numero || '(sem número)') + '</a><br><small class="discreto">' + esc(c.fornecedor) + '</small></td>' +
        '<td class="texto">' + esc(nomeEmp(c.empreendimentoId) || '—') + '</td>' +
        '<td class="texto">' + esc(c.programa) + '</td><td class="texto">' + rotuloClassificacao(c) + '</td>' +
        '<td>' + moeda(r.contratado) + '</td>' +
        '<td>' + moeda(r.pago) + '<div class="medidor fino"><i style="width:' + Math.min(100, (r.percentualPago || 0) * 100).toFixed(1) + '%"></i></div></td>' +
        '<td class="' + (r.saldoDevedor < 0 ? 'negativo' : '') + '">' + moeda(r.saldoDevedor) + '</td>' +
        '<td>' + (r.aPagar ? '<strong>' + moeda(r.aPagar) + '</strong>' : '—') + '</td>' +
        '<td class="texto">' + seloStatus(c.status) + '</td></tr>';
    });
    return html + '</tbody></table></div>';
  }

  function formContrato(c) {
    c = c || { status: 'vigente', natureza: 'programa_obra' };
    prepararLista('lista-fin-programa', distintos('contratos', 'programa', F.PROGRAMAS_SUGERIDOS));
    prepararLista('lista-fin-unidade', distintos('contratos', 'unidade', F.UNIDADES));
    prepararLista('lista-fin-fornecedor', distintos('contratos', 'fornecedor'));
    var campos = [
      { nome: 'numero', rotulo: 'Nº do contrato', valor: c.numero },
      { nome: 'fornecedor', rotulo: 'Fornecedor (contratada)', valor: c.fornecedor, lista: 'lista-fin-fornecedor' },
      { nome: 'objeto', rotulo: 'Objeto', tipo: 'textarea', valor: c.objeto, largo: true },
      { nome: 'programa', rotulo: 'Programa ambiental', valor: c.programa, lista: 'lista-fin-programa', largo: true, ajuda: 'Escolha da lista ou escreva um novo.' }
    ].concat(camposClassificacao(c, true), [
      linkCondicionante(c),
      { nome: 'valor', rotulo: 'Valor contratado (R$)', valor: texto(c.valor), decimal: true, obrigatorio: true },
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoesHtml: A.opcoes(objOpcoes(F.STATUS_CONTRATO), c.status) },
      { nome: 'quantidade', rotulo: 'Quantidade contratada', valor: texto(c.quantidade), decimal: true, ajuda: 'Ex.: 4 campanhas, 30 ha, 12 meses.' },
      { nome: 'unidade', rotulo: 'Unidade', valor: c.unidade, lista: 'lista-fin-unidade' },
      { nome: 'inicio', rotulo: 'Início', tipo: 'date', valor: c.inicio },
      { nome: 'fim', rotulo: 'Término', tipo: 'date', valor: c.fim },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', valor: c.observacoes, largo: true }
    ]);
    A.abrirFormulario(c.id ? 'Editar contrato' : 'Novo contrato', campos, function (v) {
      v.valor = F.lerValor(v.valor);
      v.quantidade = F.lerValor(v.quantidade) || '';
      var salvo = D.salvar('contratos', Object.assign({}, c, v));
      if (!c.id) location.hash = '#/contrato/' + salvo.id;
    });
  }

  function telaContratos(area) {
    var busca = (lerEstado().buscaContratos || '').toLowerCase();
    var f = filtrosDe(CAMPOS_CONTRATOS);
    var lista = D.listar('contratos').filter(function (c) {
      return F.passaFiltro(Object.assign({ ato: 'GERAL', status: 'vigente' }, c), f) &&
        (!busca || [c.numero, c.fornecedor, c.objeto, c.programa, nomeEmp(c.empreendimentoId)].join(' ').toLowerCase().indexOf(busca) >= 0);
    }).sort(function (a, b) { return String(b.inicio || '').localeCompare(String(a.inicio || '')); });
    var med = D.listar('medicoes');
    var tot = lista.reduce(function (a, c) {
      var r = F.resumoContrato(c, med); a.c += r.contratado; a.p += r.pago; a.ap += r.aPagar; return a;
    }, { c: 0, p: 0, ap: 0 });

    var html = abas('financeiro-contratos') +
      '<div class="titulo-acoes"><h1>Contratos e medições</h1><div class="linha-botoes">' +
      '<button class="botao secundario" id="importar-contratos">Importar contratos</button>' +
      '<button class="botao secundario" id="importar-medicoes">Importar medições</button>' +
      '<button class="botao" id="novo-contrato">+ Novo contrato</button></div></div>' +
      '<input class="busca" id="busca-contratos" type="search" placeholder="Buscar por nº, fornecedor, objeto, programa…" value="' + esc(busca) + '">' +
      barraFiltros(CAMPOS_CONTRATOS) +
      '<div class="indicadores indicadores-fin">' + indicador('Contratado', moeda(tot.c), lista.length + ' contrato(s)') +
      indicador('Pago', moeda(tot.p), '', 'verde') + indicador('Saldo devedor', moeda(tot.c - tot.p), 'contratado − pago', 'azul') +
      indicador('A pagar agora', moeda(tot.ap), 'medições liberadas ou com NF, não pagas', 'amarelo') + '</div>';
    html += lista.length ? '<section class="cartao">' + tabelaContratos(lista) + '</section>'
      : '<p class="vazio">Nenhum contrato' + (D.listar('contratos').length ? ' com estes filtros' : ' cadastrado') + '.</p>';
    area.innerHTML = html;
    ligarFiltros(area, CAMPOS_CONTRATOS);
    doc.getElementById('novo-contrato').onclick = function () { formContrato(); };
    doc.getElementById('importar-contratos').onclick = function () { janelaImportar('contratos'); };
    doc.getElementById('importar-medicoes').onclick = function () { janelaImportar('medicoes'); };
    ligarBusca('busca-contratos', 'buscaContratos');
  }

  // ----- Medições: cada etapa tem o seu formulário -----

  function salvarMedicao(m, v) {
    ['valorPrevisto', 'valorMedido', 'nfValor', 'valorPago', 'quantidade', 'quantidadePrevista'].forEach(function (k) {
      if (k in v) v[k] = F.lerValor(v[k]) || '';
    });
    D.salvar('medicoes', Object.assign({}, m, v));
  }

  function formPrevisao(contrato) {
    var n = D.listar('medicoes', { contratoId: contrato.id }).length;
    var m = { contratoId: contrato.id, numero: String(n + 1) };
    A.abrirFormulario('Medição prevista · contrato ' + (contrato.numero || ''), [
      { nome: 'numero', rotulo: 'Nº da medição', valor: m.numero },
      { nome: 'dataPrevista', rotulo: 'Data prevista', tipo: 'date', valor: '', obrigatorio: true },
      { nome: 'valorPrevisto', rotulo: 'Valor previsto (R$)', valor: '', decimal: true, obrigatorio: true },
      { nome: 'quantidadePrevista', rotulo: 'Quantidade prevista' + (contrato.unidade ? ' (' + contrato.unidade + ')' : ''), valor: '', decimal: true }
    ], function (v) { salvarMedicao(m, v); });
  }

  function formGerarPrevisao(contrato) {
    A.abrirFormulario('Gerar previsão de medições', [
      { nome: 'parcelas', rotulo: 'Quantas medições', tipo: 'number', valor: '6', obrigatorio: true },
      { nome: 'intervalo', rotulo: 'A cada quantos meses', tipo: 'number', valor: '1', obrigatorio: true },
      { nome: 'primeira', rotulo: 'Data da primeira medição', tipo: 'date', valor: contrato.inicio || R.hojeTexto(), obrigatorio: true, largo: true,
        ajuda: 'O valor do contrato (' + moeda(contrato.valor) + ') é dividido em partes iguais. Depois você pode ajustar cada uma em Editar.' }
    ], function (v) {
      var ja = D.listar('medicoes', { contratoId: contrato.id }).length;
      var novas = F.gerarPrevisao(contrato, Number(v.parcelas), v.primeira, Number(v.intervalo) || 1, R.somarMeses);
      novas.forEach(function (x) { x.numero = String(ja + Number(x.numero)); });
      D.salvarVarios('medicoes', novas);
    });
  }

  function formMedir(contrato, m) {
    A.abrirFormulario('Registrar medição nº ' + (m.numero || ''), [
      { nome: 'dataMedicao', rotulo: 'Data da medição', tipo: 'date', valor: m.dataMedicao || R.hojeTexto(), obrigatorio: true },
      { nome: 'periodo', rotulo: 'Período de referência', valor: m.periodo, ajuda: 'Ex.: março/2026, 2ª campanha.' },
      { nome: 'quantidade', rotulo: 'Quantidade medida' + (contrato.unidade ? ' (' + contrato.unidade + ')' : ''), valor: texto(m.quantidade || m.quantidadePrevista), decimal: true },
      { nome: 'valorMedido', rotulo: 'Valor medido (R$)', valor: texto(m.valorMedido || m.valorPrevisto), decimal: true, obrigatorio: true }
    ], function (v) { salvarMedicao(m, v); });
  }

  function formLiberar(contrato, m) {
    A.abrirFormulario('Liberar medição nº ' + (m.numero || ''), [
      { nome: 'dataLiberacao', rotulo: 'Data da liberação', tipo: 'date', valor: m.dataLiberacao || R.hojeTexto(), obrigatorio: true },
      { nome: 'liberadoPor', rotulo: 'Liberada por', valor: m.liberadoPor },
      { nome: 'observacao', rotulo: 'Observação', tipo: 'textarea', valor: m.observacao, largo: true }
    ], function (v) { salvarMedicao(m, v); });
  }

  function formNota(contrato, m) {
    A.abrirFormulario('Nota fiscal da medição nº ' + (m.numero || ''), [
      { nome: 'nfNumero', rotulo: 'Nº da nota fiscal', valor: m.nfNumero, obrigatorio: true },
      { nome: 'nfData', rotulo: 'Data de emissão', tipo: 'date', valor: m.nfData || R.hojeTexto() },
      { nome: 'nfValor', rotulo: 'Valor da nota (R$)', valor: texto(m.nfValor || m.valorMedido), decimal: true, obrigatorio: true },
      { nome: 'nfVencimento', rotulo: 'Vencimento', tipo: 'date', valor: m.nfVencimento },
      { nome: 'nfLink', rotulo: 'Link do arquivo da NF (opcional)', valor: m.nfLink, largo: true,
        ajuda: 'Cole o link do PDF no Drive, SharePoint ou SEI. Guardar o arquivo no próprio TATU virá com o servidor.' }
    ], function (v) { salvarMedicao(m, v); });
  }

  function formPagar(contrato, m) {
    A.abrirFormulario('Pagamento da medição nº ' + (m.numero || ''), [
      { nome: 'dataPagamento', rotulo: 'Data do pagamento', tipo: 'date', valor: m.dataPagamento || R.hojeTexto(), obrigatorio: true },
      { nome: 'valorPago', rotulo: 'Valor pago (R$)', valor: texto(m.valorPago || m.nfValor || m.valorMedido || m.valorPrevisto), decimal: true, obrigatorio: true,
        ajuda: 'Abate o saldo devedor do contrato.' },
      { nome: 'comprovante', rotulo: 'Comprovante ou link (opcional)', valor: m.comprovante, largo: true }
    ], function (v) { salvarMedicao(m, v); });
  }

  var PROXIMO_PASSO = {
    prevista: { rotulo: 'Registrar medição', form: formMedir },
    medida: { rotulo: 'Liberar', form: formLiberar },
    liberada: { rotulo: 'Lançar nota fiscal', form: formNota },
    faturada: { rotulo: 'Registrar pagamento', form: formPagar }
  };

  /** Edição de todas as etapas de uma vez (para corrigir algo). */
  function formMedicaoCompleta(contrato, m) {
    var u = contrato.unidade ? ' (' + contrato.unidade + ')' : '';
    A.abrirFormulario('Editar medição nº ' + (m.numero || ''), [
      { nome: 'numero', rotulo: 'Nº da medição', valor: m.numero },
      { nome: 'periodo', rotulo: 'Período de referência', valor: m.periodo },
      { nome: 'dataPrevista', rotulo: 'Data prevista', tipo: 'date', valor: m.dataPrevista },
      { nome: 'valorPrevisto', rotulo: 'Valor previsto (R$)', valor: texto(m.valorPrevisto), decimal: true },
      { nome: 'dataMedicao', rotulo: 'Data da medição', tipo: 'date', valor: m.dataMedicao },
      { nome: 'valorMedido', rotulo: 'Valor medido (R$)', valor: texto(m.valorMedido), decimal: true },
      { nome: 'quantidade', rotulo: 'Quantidade medida' + u, valor: texto(m.quantidade), decimal: true },
      { nome: 'dataLiberacao', rotulo: 'Data da liberação', tipo: 'date', valor: m.dataLiberacao },
      { nome: 'nfNumero', rotulo: 'Nº da nota fiscal', valor: m.nfNumero },
      { nome: 'nfValor', rotulo: 'Valor da nota (R$)', valor: texto(m.nfValor), decimal: true },
      { nome: 'nfVencimento', rotulo: 'Vencimento da nota', tipo: 'date', valor: m.nfVencimento },
      { nome: 'nfLink', rotulo: 'Link do arquivo da NF', valor: m.nfLink },
      { nome: 'dataPagamento', rotulo: 'Data do pagamento', tipo: 'date', valor: m.dataPagamento },
      { nome: 'valorPago', rotulo: 'Valor pago (R$)', valor: texto(m.valorPago), decimal: true }
    ], function (v) { salvarMedicao(m, v); });
  }

  function telaContrato(area, id) {
    var c = D.obter('contratos', id);
    if (!c) { area.innerHTML = '<p>Contrato não encontrado. <a href="#/financeiro-contratos">Voltar</a></p>'; return; }
    var r = F.resumoContrato(c, D.listar('medicoes'));
    var lic = c.licencaId && D.obter('licencas', c.licencaId);
    var cond = c.condicionanteId && D.obter('condicionantes', c.condicionanteId);
    var ms = r.medicoes.slice().sort(function (a, b) {
      return String(a.dataPrevista || a.dataMedicao).localeCompare(String(b.dataPrevista || b.dataMedicao)) || Number(a.numero) - Number(b.numero);
    });
    var u = esc(c.unidade || '');

    var html = abas('financeiro-contratos') + '<p class="trilha"><a href="#/financeiro-contratos">Contratos</a> › ' + esc(c.numero || '(sem número)') + '</p>' +
      '<div class="titulo-acoes"><h1>Contrato ' + esc(c.numero || '') + ' ' + seloStatus(c.status) + '</h1><div>' +
      '<button class="botao secundario" id="editar">Editar</button> <button class="botao perigo" id="excluir">Excluir</button></div></div>' +
      '<div class="indicadores indicadores-fin">' +
      indicador('Contratado', moeda(r.contratado), r.quantidade ? num(r.quantidade) + ' ' + u : '') +
      indicador('Pago', moeda(r.pago), pct(r.percentualPago) + ' do contrato', 'verde', r.percentualPago) +
      indicador('Saldo devedor', moeda(r.saldoDevedor), 'contratado − pago', r.saldoDevedor < 0 ? 'vermelho' : 'azul') +
      indicador('A pagar agora', moeda(r.aPagar), 'liberado ou com NF, não pago', 'amarelo') +
      indicador('Medido', moeda(r.medido), 'falta medir ' + moeda(r.saldoAMedir)) +
      (r.custoUnitario != null ? indicador('Custo unitário', moeda(r.custoUnitario) + '<small> /' + u + '</small>',
        r.custoUnitarioMedido != null ? 'Medido até agora: ' + moeda(r.custoUnitarioMedido) + ' /' + u : '') : '') +
      '</div>' +
      '<section class="cartao"><dl class="ficha">' +
      '<dt>Fornecedor</dt><dd>' + esc(c.fornecedor || '—') + '</dd>' +
      '<dt>Objeto</dt><dd>' + esc(c.objeto || '—') + '</dd>' +
      '<dt>Empreendimento</dt><dd>' + esc(nomeEmp(c.empreendimentoId) || '—') + '</dd>' +
      '<dt>Programa</dt><dd>' + esc(c.programa || '—') + '</dd>' +
      '<dt>Natureza da despesa</dt><dd>' + esc(F.rotulo(F.NATUREZAS, c.natureza)) + '</dd>' +
      '<dt>Ato autorizativo</dt><dd>' + esc(F.rotulo(F.ATOS, c.ato || 'GERAL')) + '</dd>' +
      '<dt>Fase</dt><dd>' + esc(F.rotulo(F.FASES, c.fase || F.faseDoAto(c.ato))) + '</dd>' +
      (lic ? '<dt>Licença</dt><dd>' + esc(lic.numero + ' · ' + (lic.tipo || '')) + '</dd>' : '') +
      (cond ? '<dt>Condicionante</dt><dd>' + esc((cond.item ? cond.item + ' - ' : '') + cond.descricao) + '</dd>' : '') +
      '<dt>Vigência</dt><dd>' + data(c.inicio) + ' a ' + data(c.fim) + '</dd>' +
      (c.observacoes ? '<dt>Observações</dt><dd>' + esc(c.observacoes) + '</dd>' : '') +
      '</dl></section>' +
      '<section class="cartao"><div class="titulo-acoes"><h2>Medições</h2><div class="linha-botoes">' +
      '<button class="botao secundario" id="gerar-previsao">Gerar previsão</button>' +
      '<button class="botao" id="nova-previsao">+ Medição prevista</button></div></div>' +
      '<p class="discreto">Cada medição passa por: prevista › medida › liberada › nota fiscal › paga. O pagamento abate o saldo devedor.</p>' +
      (r.semPrevisao > 0.009 && ms.length ? '<p class="aviso-linha">Faltam ' + moeda(r.semPrevisao) + ' do contrato sem previsão de medição.</p>' : '');
    if (!ms.length) {
      html += '<p class="vazio">Nenhuma medição ainda. Use "Gerar previsão" para criar o cronograma de medições do contrato.</p>';
    } else {
      var acum = 0;
      html += '<div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Nº</th><th>Previsão</th><th>Medição</th><th>Liberação</th>' +
        '<th>Nota fiscal</th><th>Pagamento</th><th>Pago acumulado</th><th>Etapa</th><th></th></tr></thead><tbody>';
      ms.forEach(function (m) {
        var etapa = F.etapaMedicao(m);
        acum += F.valorPagoMedicao(m);
        var passo = PROXIMO_PASSO[etapa];
        var atrasada = etapa === 'prevista' && m.dataPrevista && m.dataPrevista < R.hojeTexto();
        html += '<tr><td class="texto">' + esc(m.numero) + '</td>' +
          '<td>' + (m.valorPrevisto ? moeda(m.valorPrevisto) : '—') + '<br><small class="' + (atrasada ? 'negativo' : 'discreto') + '">' + data(m.dataPrevista) + '</small></td>' +
          '<td>' + (m.valorMedido ? moeda(m.valorMedido) : '—') + '<br><small class="discreto">' + (m.dataMedicao ? data(m.dataMedicao) : '') +
            (m.quantidade ? ' · ' + num(m.quantidade) + ' ' + u : '') + '</small></td>' +
          '<td>' + (m.dataLiberacao ? data(m.dataLiberacao) + (m.liberadoPor ? '<br><small class="discreto">' + esc(m.liberadoPor) + '</small>' : '') : '—') + '</td>' +
          '<td>' + (m.nfNumero ? (m.nfLink ? '<a href="' + esc(m.nfLink) + '" target="_blank" rel="noopener">NF ' + esc(m.nfNumero) + '</a>' : 'NF ' + esc(m.nfNumero)) +
            '<br><small class="discreto">' + moeda(m.nfValor) + (m.nfVencimento ? ' · vence ' + data(m.nfVencimento) : '') + '</small>' : '—') + '</td>' +
          '<td>' + (m.dataPagamento ? moeda(F.valorPagoMedicao(m)) + '<br><small class="discreto">' + data(m.dataPagamento) + '</small>' : '—') + '</td>' +
          '<td>' + moeda(acum) + '</td>' +
          '<td class="texto">' + seloEtapa(etapa) + '</td>' +
          '<td class="acoes-linha">' + (passo ? '<button class="botao pequeno" data-passo="' + esc(m.id) + '">' + passo.rotulo + '</button>' : '') +
          '<button class="botao pequeno secundario" data-editar-med="' + esc(m.id) + '">Editar</button>' +
          '<button class="botao pequeno perigo" data-excluir-med="' + esc(m.id) + '">Excluir</button></td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</section>';

    area.innerHTML = html;
    doc.getElementById('editar').onclick = function () { formContrato(c); };
    doc.getElementById('nova-previsao').onclick = function () { formPrevisao(c); };
    doc.getElementById('gerar-previsao').onclick = function () { formGerarPrevisao(c); };
    doc.getElementById('excluir').onclick = function () {
      A.confirmar('Excluir o contrato "' + (c.numero || '') + '" apaga também as medições dele.', function () {
        D.excluir('contratos', id); location.hash = '#/financeiro-contratos';
      });
    };
    area.querySelectorAll('[data-passo]').forEach(function (b) {
      b.onclick = function () {
        var m = D.obter('medicoes', b.dataset.passo);
        PROXIMO_PASSO[F.etapaMedicao(m)].form(c, m);
      };
    });
    area.querySelectorAll('[data-editar-med]').forEach(function (b) {
      b.onclick = function () { formMedicaoCompleta(c, D.obter('medicoes', b.dataset.editarMed)); };
    });
    area.querySelectorAll('[data-excluir-med]').forEach(function (b) {
      b.onclick = function () { A.confirmar('Excluir esta medição?', function () { D.excluir('medicoes', b.dataset.excluirMed); }); };
    });
  }

  // ---------- Taxas e despesas avulsas ----------

  var CAMPOS_DESPESAS = ['empreendimentoId', 'natureza', 'ato', 'pago'];

  function formDespesa(d) {
    d = d || { natureza: 'taxa', ato: 'LP', vencimento: R.hojeTexto() };
    prepararLista('lista-fin-favorecido', distintos('despesas', 'favorecido', ['Brasília Ambiental', 'DODF', 'Jornal de grande circulação', 'Adasa', 'IPHAN']));
    prepararLista('lista-fin-programa', distintos('contratos', 'programa', F.PROGRAMAS_SUGERIDOS));
    var campos = [
      { nome: 'descricao', rotulo: 'Descrição', valor: d.descricao, obrigatorio: true, largo: true, ajuda: 'Ex.: Taxa de análise da LP, publicação do pedido de LI no DODF.' }
    ].concat(camposClassificacao(d, true), [
      { nome: 'programa', rotulo: 'Programa ambiental (opcional)', valor: d.programa, lista: 'lista-fin-programa' },
      linkCondicionante(d),
      { nome: 'favorecido', rotulo: 'Pago a', valor: d.favorecido, lista: 'lista-fin-favorecido' },
      { nome: 'documento', rotulo: 'Documento (DAR, boleto, NF)', valor: d.documento },
      { nome: 'valor', rotulo: 'Valor (R$)', valor: texto(d.valor), decimal: true, obrigatorio: true },
      { nome: 'vencimento', rotulo: 'Vencimento', tipo: 'date', valor: d.vencimento },
      { nome: 'dataPagamento', rotulo: 'Pago em', tipo: 'date', valor: d.dataPagamento, ajuda: 'Deixe em branco se ainda não foi pago.' },
      { nome: 'valorPago', rotulo: 'Valor pago (se diferente)', valor: texto(d.valorPago), decimal: true },
      { nome: 'link', rotulo: 'Link do comprovante (opcional)', valor: d.link, largo: true }
    ]);
    A.abrirFormulario(d.id ? 'Editar despesa' : 'Nova taxa ou despesa', campos, function (v) {
      v.valor = F.lerValor(v.valor);
      v.valorPago = F.lerValor(v.valorPago) || '';
      D.salvar('despesas', Object.assign({}, d, v));
    });
  }

  function formPagarDespesa(d) {
    A.abrirFormulario('Registrar pagamento', [
      { nome: 'dataPagamento', rotulo: 'Pago em', tipo: 'date', valor: R.hojeTexto(), obrigatorio: true },
      { nome: 'valorPago', rotulo: 'Valor pago (R$)', valor: texto(d.valor), decimal: true, obrigatorio: true },
      { nome: 'link', rotulo: 'Link do comprovante (opcional)', valor: d.link, largo: true }
    ], function (v) {
      v.valorPago = F.lerValor(v.valorPago);
      D.salvar('despesas', Object.assign({}, d, v));
    });
  }

  function linhasDespesas(lista, comClassificacao) {
    var hoje = R.hojeTexto();
    var html = '<div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Vencimento</th><th>Descrição</th>' +
      (comClassificacao ? '<th>Empreendimento</th><th>Natureza / ato</th>' : '') + '<th>Pago a</th><th>Valor</th><th>Pagamento</th><th></th></tr></thead><tbody>';
    lista.forEach(function (d) {
      var vencida = !d.dataPagamento && d.vencimento && d.vencimento < hoje;
      html += '<tr><td class="texto' + (vencida ? ' negativo' : '') + '">' + data(d.vencimento) + '</td>' +
        '<td class="texto">' + esc(d.descricao) + (d.documento ? '<br><small class="discreto">' + esc(d.documento) + '</small>' : '') + '</td>' +
        (comClassificacao ? '<td class="texto">' + esc(nomeEmp(d.empreendimentoId)) + '</td><td class="texto">' + rotuloClassificacao(d) + '</td>' : '') +
        '<td class="texto">' + esc(d.favorecido) + '</td><td>' + moeda(d.valor) + '</td>' +
        '<td class="texto">' + (d.dataPagamento
          ? '<span class="selo selo-verde">Pago</span><br><small class="discreto">' + data(d.dataPagamento) +
            (d.valorPago && F.lerValor(d.valorPago) !== F.lerValor(d.valor) ? ' · ' + moeda(d.valorPago) : '') + '</small>'
          : '<span class="selo selo-' + (vencida ? 'vermelho' : 'amarelo') + '">' + (vencida ? 'Vencido' : 'A pagar') + '</span>') + '</td>' +
        '<td class="acoes-linha">' + (!d.dataPagamento ? '<button class="botao pequeno" data-pagar-desp="' + esc(d.id) + '">Registrar pagamento</button>' : '') +
        '<button class="botao pequeno secundario" data-editar-desp="' + esc(d.id) + '">Editar</button>' +
        '<button class="botao pequeno perigo" data-excluir-desp="' + esc(d.id) + '">Excluir</button></td></tr>';
    });
    return html + '</tbody></table></div>';
  }

  function ligarDespesas(area, aoEditar) {
    area.querySelectorAll('[data-pagar-desp]').forEach(function (b) {
      b.onclick = function () { formPagarDespesa(D.obter('despesas', b.dataset.pagarDesp)); };
    });
    area.querySelectorAll('[data-editar-desp]').forEach(function (b) {
      b.onclick = function () { (aoEditar || formDespesa)(D.obter('despesas', b.dataset.editarDesp)); };
    });
    area.querySelectorAll('[data-excluir-desp]').forEach(function (b) {
      b.onclick = function () { A.confirmar('Excluir esta despesa?', function () { D.excluir('despesas', b.dataset.excluirDesp); }); };
    });
  }

  function telaDespesas(area) {
    var f = filtrosDe(CAMPOS_DESPESAS);
    var lista = D.listar('despesas').filter(function (d) {
      if (d.compensacaoId) return false;
      if (f.pago === 'sim' && !d.dataPagamento) return false;
      if (f.pago === 'nao' && d.dataPagamento) return false;
      var c = Object.assign({ ato: 'GERAL' }, d);
      return (!f.empreendimentoId || c.empreendimentoId === f.empreendimentoId) && (!f.natureza || c.natureza === f.natureza) && (!f.ato || c.ato === f.ato);
    }).sort(function (a, b) { return String(b.vencimento || '').localeCompare(String(a.vencimento || '')); });
    var total = 0, pago = 0;
    lista.forEach(function (d) { total += F.lerValor(d.valor); if (d.dataPagamento) pago += F.lerValor(d.valorPago) || F.lerValor(d.valor); });

    var html = abas('financeiro-despesas') +
      '<div class="titulo-acoes"><h1>Taxas, publicações e outras despesas</h1><div class="linha-botoes">' +
      '<button class="botao secundario" id="importar-despesas">Importar planilha</button>' +
      '<button class="botao" id="nova-despesa">+ Nova taxa ou despesa</button></div></div>' +
      '<p class="discreto">Gastos que não vêm de contrato com medição: taxas e preços públicos do Brasília Ambiental, publicações no DODF e em jornal, ' +
      'multas, ações emergenciais etc. Pagamentos de compensação ficam na aba Compensações.</p>' +
      barraFiltros(CAMPOS_DESPESAS) +
      '<div class="indicadores indicadores-fin">' + indicador('Total', moeda(total), lista.length + ' lançamento(s)') +
      indicador('Pago', moeda(pago), '', 'verde') + indicador('A pagar', moeda(total - pago), '', 'amarelo') + '</div>';
    html += lista.length ? '<section class="cartao">' + linhasDespesas(lista, true) + '</section>'
      : '<p class="vazio">Nenhuma despesa' + (D.listar('despesas').length ? ' com estes filtros' : ' cadastrada') + '.</p>';
    area.innerHTML = html;
    ligarFiltros(area, CAMPOS_DESPESAS);
    ligarDespesas(area);
    doc.getElementById('nova-despesa').onclick = function () { formDespesa(); };
    doc.getElementById('importar-despesas').onclick = function () { janelaImportar('despesas'); };
  }

  // ---------- Compensações ----------

  function formCompensacao(k) {
    k = k || { tipo: 'florestal', situacao: 'em_cumprimento', indice: 'IPCA-E', ato: 'ASV' };
    var campos = [
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoesHtml: A.opcoes(objOpcoes(F.TIPOS_COMPENSACAO), k.tipo) },
      { nome: 'situacao', rotulo: 'Situação', tipo: 'select', opcoesHtml: A.opcoes(objOpcoes(F.SITUACOES_COMPENSACAO), k.situacao) },
      { nome: 'instrumento', rotulo: 'Instrumento', tipo: 'select', largo: true, opcoesHtml: A.opcoes(F.INSTRUMENTOS, k.instrumento) },
      { nome: 'numero', rotulo: 'Nº do termo', valor: k.numero },
      { nome: 'processo', rotulo: 'Processo SEI', valor: k.processo }
    ].concat(camposClassificacao(k, false), [
      { nome: 'formaCumprimento', rotulo: 'Forma de cumprimento', tipo: 'select', opcoesHtml: A.opcoes(F.FORMAS_CUMPRIMENTO, k.formaCumprimento) },
      { nome: 'dataAssinatura', rotulo: 'Assinado em', tipo: 'date', valor: k.dataAssinatura },
      { nome: 'valorOriginal', rotulo: 'Valor original (R$)', valor: texto(k.valorOriginal), decimal: true, obrigatorio: true },
      { nome: 'dataBase', rotulo: 'Data-base do valor original', tipo: 'date', valor: k.dataBase },
      { nome: 'indice', rotulo: 'Índice de correção', tipo: 'select', opcoesHtml: A.opcoes(F.INDICES, k.indice) },
      { nome: 'valorAtualizado', rotulo: 'Valor corrigido (R$)', valor: texto(k.valorAtualizado), decimal: true,
        ajuda: 'Se informado, é ele que conta como custo e saldo.' },
      { nome: 'dataAtualizacao', rotulo: 'Corrigido até', tipo: 'date', valor: k.dataAtualizacao },
      { nome: 'prazo', rotulo: 'Prazo final para cumprir', tipo: 'date', valor: k.prazo },
      { nome: 'descricao', rotulo: 'O que deve ser feito', tipo: 'textarea', valor: k.descricao, largo: true,
        ajuda: 'Ex.: plantio de 3.200 mudas; 50% para regularização fundiária de UC.' }
    ]);
    A.abrirFormulario(k.id ? 'Editar compensação' : 'Nova compensação', campos, function (v) {
      v.valorOriginal = F.lerValor(v.valorOriginal);
      v.valorAtualizado = F.lerValor(v.valorAtualizado) || '';
      var salvo = D.salvar('compensacoes', Object.assign({}, k, v));
      if (!k.id) location.hash = '#/compensacao/' + salvo.id;
    });
  }

  function formParcelaCompensacao(k, d) {
    d = d || { compensacaoId: k.id, empreendimentoId: k.empreendimentoId, vencimento: R.hojeTexto() };
    A.abrirFormulario(d.id ? 'Editar pagamento' : 'Parcela ou pagamento da compensação', [
      { nome: 'descricao', rotulo: 'Descrição', valor: d.descricao || 'Parcela ' + (D.listar('despesas', { compensacaoId: k.id }).length + 1), largo: true },
      { nome: 'valor', rotulo: 'Valor (R$)', valor: texto(d.valor), decimal: true, obrigatorio: true },
      { nome: 'vencimento', rotulo: 'Vencimento', tipo: 'date', valor: d.vencimento },
      { nome: 'favorecido', rotulo: 'Pago a', valor: d.favorecido || 'Brasília Ambiental' },
      { nome: 'documento', rotulo: 'Documento (DAR, boleto, recibo)', valor: d.documento },
      { nome: 'dataPagamento', rotulo: 'Pago em', tipo: 'date', valor: d.dataPagamento, ajuda: 'Em branco = parcela prevista.' },
      { nome: 'valorPago', rotulo: 'Valor pago (se diferente)', valor: texto(d.valorPago), decimal: true },
      { nome: 'link', rotulo: 'Link do comprovante', valor: d.link, largo: true }
    ], function (v) {
      v.valor = F.lerValor(v.valor);
      v.valorPago = F.lerValor(v.valorPago) || '';
      D.salvar('despesas', Object.assign({}, d, v));
    });
  }

  function telaCompensacoes(area) {
    var f = filtrosDe(['empreendimentoId']);
    var desp = D.listar('despesas');
    var lista = D.listar('compensacoes').filter(function (k) { return !f.empreendimentoId || k.empreendimentoId === f.empreendimentoId; });
    var tot = { amb: 0, flo: 0, pago: 0, saldo: 0 };
    lista.forEach(function (k) {
      if (k.situacao === 'cancelada') return;
      var r = F.resumoCompensacao(k, desp);
      tot[k.tipo === 'florestal' ? 'flo' : 'amb'] += r.valor; tot.pago += r.pago; tot.saldo += r.saldo;
    });
    var html = abas('financeiro-compensacoes') +
      '<div class="titulo-acoes"><h1>Compensações ambientais e florestais</h1><button class="botao" id="nova-comp">+ Nova compensação</button></div>' +
      '<p class="discreto">Obrigações geradas pelo licenciamento (TCCA, TCCF, TCA…). Ficam ligadas ao ato que as gerou, e os pagamentos entram no custo ambiental do empreendimento.</p>' +
      barraFiltros(['empreendimentoId']) +
      '<div class="indicadores indicadores-fin">' + indicador('Compensação ambiental', moeda(tot.amb), '') + indicador('Compensação florestal', moeda(tot.flo), '') +
      indicador('Pago', moeda(tot.pago), '', 'verde') + indicador('Saldo a cumprir', moeda(tot.saldo), '', 'amarelo') + '</div>';
    if (!lista.length) {
      html += '<p class="vazio">Nenhuma compensação cadastrada.</p>';
    } else {
      html += '<section class="cartao"><div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Termo</th><th>Empreendimento</th><th>Tipo / ato</th>' +
        '<th>Valor original</th><th>Valor corrigido</th><th>Pago</th><th>Saldo</th><th>Prazo</th><th>Situação</th></tr></thead><tbody>';
      lista.forEach(function (k) {
        var r = F.resumoCompensacao(k, desp);
        var cor = { a_assinar: 'azul', em_cumprimento: 'amarelo', quitada: 'verde', cancelada: 'cinza' }[k.situacao] || 'cinza';
        html += '<tr><td class="texto"><a href="#/compensacao/' + esc(k.id) + '">' + esc((k.instrumento || 'Compensação').split(' - ')[0] + (k.numero ? ' ' + k.numero : '')) + '</a>' +
          '<br><small class="discreto">' + esc(k.formaCumprimento || '') + '</small></td>' +
          '<td class="texto">' + esc(nomeEmp(k.empreendimentoId)) + '</td>' +
          '<td class="texto">' + esc(F.TIPOS_COMPENSACAO[k.tipo]) + '<br><small class="discreto">' + esc(F.rotulo(F.ATOS, k.ato || 'GERAL')) + '</small></td>' +
          '<td>' + moeda(k.valorOriginal) + '<br><small class="discreto">' + data(k.dataBase) + '</small></td>' +
          '<td>' + (k.valorAtualizado ? moeda(k.valorAtualizado) + '<br><small class="discreto">' + esc(k.indice || '') + ' ' + (r.correcao != null ? '+' + pct(r.correcao) : '') + '</small>' : '—') + '</td>' +
          '<td>' + moeda(r.pago) + '</td><td>' + moeda(r.saldo) + '</td>' +
          '<td class="texto">' + data(k.prazo) + '</td>' +
          '<td class="texto"><span class="selo selo-' + cor + '">' + esc(F.SITUACOES_COMPENSACAO[k.situacao] || '') + '</span></td></tr>';
      });
      html += '</tbody></table></div></section>';
    }
    area.innerHTML = html;
    ligarFiltros(area, ['empreendimentoId']);
    doc.getElementById('nova-comp').onclick = function () { formCompensacao(); };
  }

  function telaCompensacao(area, id) {
    var k = D.obter('compensacoes', id);
    if (!k) { area.innerHTML = '<p>Compensação não encontrada. <a href="#/financeiro-compensacoes">Voltar</a></p>'; return; }
    var r = F.resumoCompensacao(k, D.listar('despesas'));
    var lic = k.licencaId && D.obter('licencas', k.licencaId);
    var pagamentos = r.pagamentos.slice().sort(function (a, b) { return String(a.vencimento).localeCompare(String(b.vencimento)); });
    var titulo = (k.instrumento || 'Compensação').split(' - ')[0] + (k.numero ? ' ' + k.numero : '');
    var html = abas('financeiro-compensacoes') + '<p class="trilha"><a href="#/financeiro-compensacoes">Compensações</a> › ' + esc(titulo) + '</p>' +
      '<div class="titulo-acoes"><h1>' + esc(titulo) + '</h1><div><button class="botao secundario" id="editar">Editar</button> ' +
      '<button class="botao perigo" id="excluir">Excluir</button></div></div>' +
      '<div class="indicadores indicadores-fin">' +
      indicador('Valor da obrigação', moeda(r.valor), k.valorAtualizado ? 'corrigido pelo ' + esc(k.indice || '') + (k.dataAtualizacao ? ' até ' + data(k.dataAtualizacao) : '') : 'valor original') +
      indicador('Pago', moeda(r.pago), pct(r.percentualPago), 'verde', r.percentualPago) +
      indicador('Parcelas programadas', moeda(r.programado), 'ainda não pagas', 'amarelo') +
      indicador('Saldo', moeda(r.saldo), 'obrigação − pago', 'azul') + '</div>' +
      '<section class="cartao"><dl class="ficha">' +
      '<dt>Tipo</dt><dd>' + esc(F.TIPOS_COMPENSACAO[k.tipo]) + '</dd>' +
      '<dt>Instrumento</dt><dd>' + esc(k.instrumento || '—') + '</dd>' +
      '<dt>Processo SEI</dt><dd>' + esc(k.processo || '—') + '</dd>' +
      '<dt>Empreendimento</dt><dd>' + esc(nomeEmp(k.empreendimentoId) || '—') + '</dd>' +
      '<dt>Gerada por</dt><dd>' + esc(F.rotulo(F.ATOS, k.ato || 'GERAL')) + (lic ? ' · ' + esc(lic.numero) : '') + '</dd>' +
      '<dt>Forma de cumprimento</dt><dd>' + esc(k.formaCumprimento || '—') + '</dd>' +
      '<dt>Valor original</dt><dd>' + moeda(k.valorOriginal) + (k.dataBase ? ' em ' + data(k.dataBase) : '') + '</dd>' +
      (k.valorAtualizado ? '<dt>Valor corrigido</dt><dd>' + moeda(k.valorAtualizado) + ' (' + esc(k.indice || '') + (r.correcao != null ? ', +' + pct(r.correcao) : '') + ')</dd>' : '') +
      '<dt>Assinado em</dt><dd>' + data(k.dataAssinatura) + '</dd>' +
      '<dt>Prazo final</dt><dd>' + data(k.prazo) + '</dd>' +
      '<dt>Situação</dt><dd>' + esc(F.SITUACOES_COMPENSACAO[k.situacao] || '') + '</dd>' +
      (k.descricao ? '<dt>O que deve ser feito</dt><dd>' + esc(k.descricao) + '</dd>' : '') +
      '</dl></section>' +
      '<section class="cartao"><div class="titulo-acoes"><h2>Parcelas e pagamentos</h2><button class="botao" id="nova-parcela">+ Parcela ou pagamento</button></div>' +
      (pagamentos.length ? linhasDespesas(pagamentos, false) : '<p class="vazio">Nenhuma parcela ou pagamento registrado.</p>') + '</section>';
    area.innerHTML = html;
    ligarDespesas(area, function (d) { formParcelaCompensacao(k, d); });
    doc.getElementById('editar').onclick = function () { formCompensacao(k); };
    doc.getElementById('nova-parcela').onclick = function () { formParcelaCompensacao(k); };
    doc.getElementById('excluir').onclick = function () {
      A.confirmar('Excluir esta compensação apaga também as parcelas e pagamentos dela.', function () {
        D.excluir('compensacoes', id); location.hash = '#/financeiro-compensacoes';
      });
    };
  }

  // ---------- Indicadores de custo ----------

  function telaIndicadores(area) {
    var f = filtrosDe(['empreendimentoId', 'fase']);
    var ind = F.indicadoresCusto(D.listar('contratos').map(function (c) { return Object.assign({}, c, { fase: c.fase || F.faseDoAto(c.ato) }); }), f);
    var html = abas('financeiro-indicadores') + '<h1>Indicadores de custo</h1>' +
      '<p class="discreto">Custo por unidade (R$/campanha, R$/ha, R$/m²…) calculado a partir dos contratos, para orientar novas contratações. ' +
      'Entram os contratos que têm quantidade e unidade; os de valor global (verba) ficam de fora.</p>' +
      barraFiltros(['empreendimentoId', 'fase']);
    if (!ind.length) {
      html += '<p class="vazio">Ainda não há contratos com quantidade e unidade para calcular indicadores.</p>';
    } else {
      html += '<section class="cartao"><div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Programa</th><th>Unidade</th><th>Contratos</th>' +
        '<th>Referência (média ponderada)</th><th>Média simples</th><th>Mínimo</th><th>Máximo</th></tr></thead><tbody>';
      ind.forEach(function (x) {
        html += '<tr><td class="texto">' + esc(x.programa) + '</td><td class="texto">R$/' + esc(x.unidade) + '</td><td>' + x.n + '</td>' +
          '<td><strong>' + moeda(x.mediaPonderada) + '</strong></td><td>' + moeda(x.media) + '</td><td>' + moeda(x.minimo) + '</td><td>' + moeda(x.maximo) + '</td></tr>' +
          '<tr class="detalhe"><td colspan="7"><details><summary>Ver contratos</summary><ul>' +
          x.contratos.map(function (c) {
            return '<li><a href="#/contrato/' + esc(c.id) + '">' + esc(c.numero || '(sem número)') + '</a>' + (c.fornecedor ? ' · ' + esc(c.fornecedor) : '') +
              (c.empreendimentoId ? ' · ' + esc(nomeEmp(c.empreendimentoId)) : '') + (c.inicio ? ' · ' + data(c.inicio) : '') +
              ' · <strong>' + moeda(c.custo) + '</strong> /' + esc(x.unidade) + '</li>';
          }).join('') + '</ul></details></td></tr>';
      });
      html += '</tbody></table></div></section>' +
        '<p class="discreto nota">Média ponderada = soma dos valores ÷ soma das quantidades: dá mais peso aos contratos maiores. Os valores não são corrigidos pela inflação.</p>';
    }
    area.innerHTML = html;
    ligarFiltros(area, ['empreendimentoId', 'fase']);
  }

  // ---------- Importação de planilhas ----------

  var MODELOS = {
    contratos: { titulo: 'Importar contratos', colunas: 'Contrato;Empreendimento;Fornecedor;Objeto;Programa;Natureza;Ato;Fase;Unidade;Quantidade;Valor;Início;Fim;Status',
      nota: 'Empreendimento: o nome igual ao cadastrado no TATU. Natureza: ex. "condicionante", "programa de obra", "estudos". Ato: LP, LI, LO, LAS, ASV, AA…' },
    medicoes: { titulo: 'Importar medições', colunas: 'Contrato;Parcela;Data prevista;Valor previsto;Data medição;Valor medido;Data liberação;NF;Valor NF;Vencimento;Data pagamento;Valor pago',
      nota: 'Contrato: o nº igual ao cadastrado. Preencha só as colunas que tiver; a etapa é deduzida do que estiver preenchido.' },
    despesas: { titulo: 'Importar taxas e despesas', colunas: 'Empreendimento;Descrição;Natureza;Ato;Programa;Favorecido;Documento;Valor;Vencimento;Data pagamento;Valor pago',
      nota: 'Natureza: ex. "taxa", "publicação", "emergência", "multa". Sem natureza, conta como taxa.' }
  };

  function mapaPorNome(colecao, campo) {
    var mapa = {};
    D.listar(colecao).forEach(function (x) { if (x[campo]) mapa[String(x[campo]).trim().toLowerCase()] = x.id; });
    return function (nome) { return mapa[String(nome || '').trim().toLowerCase()] || ''; };
  }

  function vincularEmpreendimento(lidos) {
    var emp = mapaPorNome('empreendimentos', 'nome');
    return lidos.map(function (x) {
      x.empreendimentoId = emp(x.empreendimento);
      if (!x.empreendimentoId) {
        x.aviso = true;
        if (x.empreendimento) x.observacoes = 'Empreendimento na planilha: ' + x.empreendimento;
      }
      delete x.empreendimento;
      return x;
    });
  }

  function vincularContrato(lidos) {
    var contrato = mapaPorNome('contratos', 'numero');
    return lidos.map(function (x) {
      x.contratoId = contrato(x.contrato);
      if (!x.contratoId) x.aviso = true;
      delete x.contrato;
      return x;
    });
  }

  function janelaImportar(tipo) {
    var dlg = doc.getElementById('janela');
    var mod = MODELOS[tipo];
    dlg.innerHTML = '<form method="dialog" class="formulario"><h2>' + mod.titulo + '</h2>' +
      '<ol class="passos"><li>No Excel ou no Google Planilhas, deixe na primeira linha os nomes das colunas abaixo (as que você tiver; a ordem não importa).</li>' +
      '<li>Selecione as células (com a linha de títulos), copie e cole na caixa. Ou salve como <strong>CSV</strong> e escolha o arquivo.</li></ol>' +
      '<p class="modelo"><code>' + esc(mod.colunas) + '</code></p><p class="discreto">' + esc(mod.nota) + '</p>' +
      '<label class="campo largo"><span>Cole aqui</span><textarea id="texto-csv" rows="5" placeholder="Cole as células copiadas da planilha"></textarea></label>' +
      '<label class="campo largo"><span>…ou escolha um arquivo CSV</span><input type="file" id="arquivo-csv" accept=".csv,.txt,text/csv"></label>' +
      '<p id="previa-import" class="discreto"></p>' +
      '<div class="acoes"><button type="button" class="botao secundario" data-cancelar>Cancelar</button><button type="submit" class="botao" id="confirmar-import" disabled>Importar</button></div></form>';
    var lidos = [];
    var previa = dlg.querySelector('#previa-import');
    var botao = dlg.querySelector('#confirmar-import');
    function analisar(t) {
      try {
        lidos = tipo === 'contratos' ? vincularEmpreendimento(F.importarContratos(t))
          : tipo === 'despesas' ? vincularEmpreendimento(F.importarDespesas(t)) : vincularContrato(F.importarMedicoes(t));
        var sem = lidos.filter(function (x) { return x.aviso; }).length;
        previa.textContent = lidos.length
          ? 'Encontrei ' + lidos.length + ' linha(s).' + (sem ? ' Atenção: ' + sem + ' sem ' + (tipo === 'medicoes' ? 'contrato' : 'empreendimento') + ' correspondente no TATU' +
            (tipo === 'medicoes' ? ' (serão ignoradas).' : '.') : '')
          : 'Não encontrei linhas válidas.';
      } catch (e) { lidos = []; previa.textContent = e.message; }
      botao.disabled = !lidos.length;
    }
    dlg.querySelector('#arquivo-csv').onchange = function (ev) {
      var arq = ev.target.files[0];
      if (!arq) return;
      arq.arrayBuffer().then(function (buf) {
        var t = new TextDecoder('utf-8').decode(buf);
        if (t.indexOf('\uFFFD') >= 0) t = new TextDecoder('windows-1252').decode(buf); // CSV antigo do Excel
        analisar(t);
      });
    };
    dlg.querySelector('#texto-csv').oninput = function (ev) { analisar(ev.target.value); };
    dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
    dlg.querySelector('form').onsubmit = function (ev) {
      ev.preventDefault();
      var validos = lidos.filter(function (x) { return tipo !== 'medicoes' || !x.aviso; });
      validos.forEach(function (x) { delete x.aviso; });
      var n = D.salvarVarios(tipo, validos);
      dlg.close();
      A.avisar(n + ' linha(s) importada(s).');
      A.desenhar();
    };
    dlg.showModal();
  }

  // ---------- Registro das telas ----------

  /** Alinha o título de cada coluna com o conteúdo dela (texto à esquerda, números à direita). */
  function alinharCabecalhos() {
    doc.querySelectorAll('table.numeros').forEach(function (t) {
      var linha = t.tBodies[0] && t.tBodies[0].rows[0];
      if (!linha) return;
      Array.prototype.forEach.call(t.tHead.rows[0].cells, function (th, i) {
        if (linha.cells[i] && linha.cells[i].classList.contains('texto')) th.classList.add('texto');
      });
    });
  }

  function registrar(nome, tela) {
    A.registrarTela(nome, function (area, id) { tela(area, id); alinharCabecalhos(); }, 'financeiro');
  }

  registrar('financeiro', telaVisaoGeral);
  registrar('financeiro-contratos', telaContratos);
  registrar('contrato', telaContrato);
  registrar('financeiro-despesas', telaDespesas);
  registrar('financeiro-compensacoes', telaCompensacoes);
  registrar('compensacao', telaCompensacao);
  registrar('financeiro-indicadores', telaIndicadores);
})(this);
