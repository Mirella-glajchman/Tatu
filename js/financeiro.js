/*
 * TATU - Telas do módulo Financeiro do meio ambiente.
 *   #/financeiro              visão geral: gasto por programa e por fase, custo sobre VGV e CFF
 *   #/financeiro-contratos    contratos (com importação de planilha)
 *   #/contrato/ID             um contrato e as suas medições
 *   #/financeiro-indicadores  custos unitários de referência (R$/m², R$/campanha...)
 *
 * VGV, CFF e área são guardados no próprio empreendimento, mas editados aqui.
 */
(function (raiz) {
  'use strict';
  var F = raiz.TatuFinanceiroRegras;
  var D = raiz.TatuDados;
  var R = raiz.TatuRegras;
  var A = raiz.TatuApp;
  var esc = A.esc, moeda = F.formatarMoeda, pct = F.formatarPercentual, num = F.formatarNumero;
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

  function nomeEmp(id) {
    var e = id && D.obter('empreendimentos', id);
    return e ? e.nome : '';
  }

  function distintos(campo, base) {
    var v = {};
    D.listar('contratos').forEach(function (c) { if (c[campo]) v[c[campo]] = 1; });
    (base || []).forEach(function (x) { v[x] = 1; });
    return Object.keys(v).sort(function (a, b) { return a.localeCompare(b, 'pt'); });
  }

  function abas(ativa) {
    var lista = [['financeiro', 'Visão geral'], ['financeiro-contratos', 'Contratos e medições'], ['financeiro-indicadores', 'Indicadores de custo']];
    return '<div class="abas">' + lista.map(function (a) {
      return '<a href="#/' + a[0] + '"' + (a[0] === ativa ? ' class="ativa"' : '') + '>' + a[1] + '</a>';
    }).join('') + '</div>';
  }

  function barraFiltros(campos) {
    var f = filtros();
    var html = '<div class="filtros">';
    if (campos.indexOf('empreendimentoId') >= 0) {
      html += '<label>Empreendimento <select data-ffiltro="empreendimentoId"><option value="">Todos</option>' +
        A.opcoes(D.listar('empreendimentos').map(function (e) { return { valor: e.id, rotulo: e.nome }; }), f.empreendimentoId) + '</select></label>';
    }
    if (campos.indexOf('fase') >= 0) {
      html += '<label>Fase <select data-ffiltro="fase"><option value="">Todas</option>' + A.opcoes(F.FASES, f.fase) + '</select></label>';
    }
    if (campos.indexOf('programa') >= 0) {
      html += '<label>Programa <select data-ffiltro="programa"><option value="">Todos</option>' + A.opcoes(distintos('programa'), f.programa) + '</select></label>';
    }
    if (campos.indexOf('status') >= 0) {
      html += '<label>Status <select data-ffiltro="status"><option value="">Todos</option>' +
        A.opcoes(Object.keys(F.STATUS_CONTRATO).map(function (k) { return { valor: k, rotulo: F.STATUS_CONTRATO[k] }; }), f.status) + '</select></label>';
    }
    var algum = Object.keys(f).some(function (k) { return f[k] && campos.indexOf(k) >= 0; });
    return html + (algum ? '<button class="botao pequeno secundario" id="limpar-filtros">Limpar filtros</button>' : '') + '</div>';
  }

  function ligarFiltros(area) {
    area.querySelectorAll('[data-ffiltro]').forEach(function (s) {
      s.onchange = function () { var f = filtros(); f[s.dataset.ffiltro] = s.value; mudarEstado({ filtros: f }); };
    });
    var l = doc.getElementById('limpar-filtros');
    if (l) l.onclick = function () { mudarEstado({ filtros: {} }); };
  }

  function indicador(titulo, valor, detalhe, cor, barra) {
    return '<div class="indicador ' + (cor || '') + '"><span>' + titulo + '</span><strong class="valor-moeda">' + valor + '</strong>' +
      (barra != null ? '<div class="medidor"><i style="width:' + Math.max(0, Math.min(100, barra * 100)).toFixed(1) + '%"></i></div>' : '') +
      (detalhe ? '<small>' + detalhe + '</small>' : '') + '</div>';
  }

  /** Barras horizontais: contratado (barra clara) e medido (barra escura por cima). */
  function barras(grupos) {
    if (!grupos.length) return '<p class="vazio">Nenhum contrato com estes filtros.</p>';
    var max = Math.max.apply(null, grupos.map(function (g) { return g.contratado; }).concat([1]));
    var html = '<div class="barras">';
    grupos.forEach(function (g) {
      html += '<div class="barra-linha"><div class="barra-nome">' + esc(g.nome) + '<small>' + g.contratos + ' contrato(s)</small></div>' +
        '<div class="barra-trilhos"><div class="trilho trilho-duplo"><i class="b-contr" style="width:' + (g.contratado / max * 100).toFixed(1) + '%">' +
        '<i class="b-med" style="width:' + (g.contratado ? Math.min(100, g.medido / g.contratado * 100) : 0).toFixed(1) + '%"></i></i></div>' +
        '<div class="barra-valores">' + moeda(g.contratado) + ' contratado · ' + moeda(g.medido) + ' medido (' + pct(g.contratado ? g.medido / g.contratado : null, 0) + ')</div></div></div>';
    });
    return html + '</div><div class="legenda"><span><i class="b-contr"></i>Contratado</span><span><i class="b-med"></i>Medido</span></div>';
  }

  // ---------- Visão geral ----------

  function telaVisaoGeral(area) {
    var contratos = D.listar('contratos'), medicoes = D.listar('medicoes');
    var f = filtros();
    var t = F.totais(contratos, medicoes, f);

    var html = abas('financeiro') + '<h1>Custos de meio ambiente</h1>';
    if (!contratos.length) {
      html += '<div class="cartao boas-vindas"><h2>Comece pelos contratos</h2>' +
        '<p>Cadastre os contratos ambientais (ou importe a planilha) e registre as medições. O TATU calcula o gasto por programa, ' +
        'os custos unitários de referência e o peso do meio ambiente sobre o VGV e o CFF de cada empreendimento.</p>' +
        '<p><a class="botao" href="#/financeiro-contratos">Contratos e medições</a> <button class="botao secundario" id="fin-exemplo">Carregar dados de exemplo</button></p></div>';
    }
    html += barraFiltros(['empreendimentoId', 'fase', 'programa']);
    html += '<div class="indicadores indicadores-fin">' +
      indicador('Contratado', moeda(t.contratado), t.contratos + ' contrato(s)') +
      indicador('Medido', moeda(t.medido), pct(t.contratado ? t.medido / t.contratado : null) + ' do contratado', 'azul', t.contratado ? t.medido / t.contratado : null) +
      indicador('Pago', moeda(t.pago), 'medições pagas', 'verde') +
      indicador('Saldo a medir', moeda(t.saldo), 'contratado − medido', t.saldo < 0 ? 'vermelho' : 'amarelo') +
      '</div>';

    html += '<section class="cartao"><h2>Gasto por programa</h2>' + barras(F.agrupar(contratos, medicoes, 'programa', f)) + '</section>';

    var porFase = F.agrupar(contratos, medicoes, 'fase', f);
    var ordem = F.FASES.map(function (x) { return x.valor; });
    porFase.sort(function (a, b) { return ordem.indexOf(a.nome) - ordem.indexOf(b.nome); });
    porFase.forEach(function (g) { var x = F.FASES.find(function (y) { return y.valor === g.nome; }); if (x) g.nome = x.rotulo; });
    html += '<section class="cartao"><h2>Gasto por fase do licenciamento e da obra</h2>' + barras(porFase) + '</section>';

    html += '<section class="cartao"><h2>Custo ambiental sobre VGV e CFF</h2>' + tabelaEmpreendimentos(contratos, medicoes, f) + '</section>';

    area.innerHTML = html;
    ligarFiltros(area);
    area.querySelectorAll('[data-valores-emp]').forEach(function (b) {
      b.onclick = function () { formValoresEmpreendimento(D.obter('empreendimentos', b.dataset.valoresEmp)); };
    });
    var ex = doc.getElementById('fin-exemplo');
    if (ex) ex.onclick = function () { raiz.TatuExemplo.carregarFinanceiro(); A.desenhar(); };
  }

  function tabelaEmpreendimentos(contratos, medicoes, f) {
    var emps = D.listar('empreendimentos').filter(function (e) { return !f.empreendimentoId || e.id === f.empreendimentoId; });
    var cs = contratos.filter(function (c) { return (!f.fase || c.fase === f.fase) && (!f.programa || c.programa === f.programa); });
    var linhas = emps.map(function (e) { return { e: e, r: F.custoEmpreendimento(e, cs, medicoes) }; });
    if (!linhas.length) return '<p class="vazio">Nenhum empreendimento cadastrado.</p>';
    var html = '<div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Empreendimento</th><th>Custo ambiental contratado</th>' +
      '<th>VGV</th><th>% do VGV</th><th>CFF caucionado</th><th>% do CFF</th><th>CFF desembolsado</th><th>% do desembolsado</th><th>R$/m²</th><th></th></tr></thead><tbody>';
    linhas.forEach(function (x) {
      var r = x.r;
      html += '<tr><td class="texto">' + esc(x.e.nome) + '</td>' +
        '<td>' + moeda(r.contratado) + '</td>' +
        '<td>' + (r.vgv ? moeda(r.vgv) : '—') + '</td><td><strong>' + pct(r.sobreVgv, 2) + '</strong></td>' +
        '<td>' + (r.cff ? moeda(r.cff) : '—') + '</td><td><strong>' + pct(r.sobreCff, 2) + '</strong></td>' +
        '<td>' + (r.cffDesembolsado ? moeda(r.cffDesembolsado) : '—') + '</td><td>' + pct(r.sobreCffDesembolsado, 2) + '</td>' +
        '<td>' + (r.porM2 != null ? moeda(r.porM2) : '—') + '</td>' +
        '<td class="acoes-linha"><button class="botao pequeno secundario" data-valores-emp="' + esc(x.e.id) + '">' +
        (r.vgv || r.cff ? 'Editar valores' : 'Informar VGV e CFF') + '</button></td></tr>';
    });
    return html + '</tbody></table></div><p class="discreto nota">' +
      'Os percentuais usam o valor contratado' + (f.fase || f.programa ? ', só da fase/programa filtrado' : '') + '.</p>';
  }

  function formValoresEmpreendimento(e) {
    function v(x) { return x ? String(x).replace('.', ',') : ''; }
    A.abrirFormulario('VGV e CFF · ' + e.nome, [
      { nome: 'vgv', rotulo: 'VGV - Valor Geral de Vendas (R$)', valor: v(e.vgv), decimal: true, largo: true },
      { nome: 'cffCaucionado', rotulo: 'CFF caucionado - valor total (R$)', valor: v(e.cffCaucionado), decimal: true },
      { nome: 'cffDesembolsado', rotulo: 'CFF - valor final desembolsado (R$)', valor: v(e.cffDesembolsado), decimal: true,
        ajuda: 'Opcional. Preencha quando souber o valor final.' },
      { nome: 'area', rotulo: 'Área do empreendimento (m²)', valor: v(e.area), decimal: true, ajuda: 'Opcional. Usada no custo ambiental por m².' }
    ], function (val) {
      var novo = Object.assign({}, e);
      Object.keys(val).forEach(function (k) { novo[k] = F.lerValor(val[k]) || ''; });
      D.salvar('empreendimentos', novo);
    });
  }

  // ---------- Contratos ----------

  function tabelaContratos(lista, mostrarEmp) {
    var med = D.listar('medicoes');
    var html = '<div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Contrato</th>' + (mostrarEmp ? '<th>Empreendimento</th>' : '') +
      '<th>Programa / fase</th><th>Contratado</th><th>Medido</th><th>Saldo</th><th>Custo unitário</th><th>Status</th></tr></thead><tbody>';
    lista.forEach(function (c) {
      var r = F.resumoContrato(c, med);
      html += '<tr><td class="texto"><a href="#/contrato/' + esc(c.id) + '">' + esc(c.numero || '(sem número)') + '</a><br><small class="discreto">' + esc(c.fornecedor) + '</small></td>' +
        (mostrarEmp ? '<td class="texto">' + esc(nomeEmp(c.empreendimentoId) || '—') + '</td>' : '') +
        '<td class="texto">' + esc(c.programa) + '<br><small class="discreto">' + esc(c.fase) + '</small></td>' +
        '<td>' + moeda(r.contratado) + '</td>' +
        '<td>' + moeda(r.medido) + '<div class="medidor fino"><i style="width:' + Math.min(100, (r.percentualMedido || 0) * 100).toFixed(1) + '%"></i></div></td>' +
        '<td class="' + (r.saldo < 0 ? 'negativo' : '') + '">' + moeda(r.saldo) + '</td>' +
        '<td>' + (r.custoUnitario != null ? moeda(r.custoUnitario) + '<small class="discreto"> /' + esc(c.unidade) + '</small>' : '—') + '</td>' +
        '<td class="texto">' + seloStatus(c.status) + '</td></tr>';
    });
    return html + '</tbody></table></div>';
  }

  function seloStatus(s) {
    var cor = { vigente: 'verde', encerrado: 'cinza', em_contratacao: 'azul' }[s] || 'cinza';
    return '<span class="selo selo-' + cor + '">' + esc(F.STATUS_CONTRATO[s] || 'Vigente') + '</span>';
  }

  function prepararLista(id, valores) {
    var el = doc.getElementById(id);
    if (!el) { el = doc.createElement('datalist'); el.id = id; doc.body.appendChild(el); }
    el.innerHTML = A.opcoes(valores);
  }

  function formContrato(c) {
    c = c || { status: 'vigente' };
    var emps = D.listar('empreendimentos').map(function (e) { return { valor: e.id, rotulo: e.nome }; });
    var lics = D.listar('licencas').map(function (l) { return { valor: l.id, rotulo: nomeEmp(l.empreendimentoId) + ' · ' + l.numero }; });
    var conds = D.listar('condicionantes').map(function (x) {
      var l = D.obter('licencas', x.licencaId) || {};
      return { valor: x.id, rotulo: (l.numero || '') + ' · item ' + (x.item || '') + ' · ' + String(x.descricao || '').slice(0, 60) };
    });
    prepararLista('lista-fin-programa', distintos('programa', F.PROGRAMAS_SUGERIDOS));
    prepararLista('lista-fin-unidade', distintos('unidade', F.UNIDADES));
    prepararLista('lista-fin-fornecedor', distintos('fornecedor'));
    A.abrirFormulario(c.id ? 'Editar contrato' : 'Novo contrato', [
      { nome: 'numero', rotulo: 'Nº do contrato', valor: c.numero },
      { nome: 'fornecedor', rotulo: 'Fornecedor (contratada)', valor: c.fornecedor, lista: 'lista-fin-fornecedor' },
      { nome: 'objeto', rotulo: 'Objeto', tipo: 'textarea', valor: c.objeto, largo: true },
      { nome: 'empreendimentoId', rotulo: 'Empreendimento', tipo: 'select', obrigatorio: true,
        opcoesHtml: '<option value="">Escolha…</option>' + A.opcoes(emps, c.empreendimentoId || '') },
      { nome: 'fase', rotulo: 'Fase', tipo: 'select', opcoesHtml: A.opcoes(F.FASES, c.fase || 'Obra') },
      { nome: 'programa', rotulo: 'Programa', valor: c.programa, lista: 'lista-fin-programa', obrigatorio: true, largo: true,
        ajuda: 'Escolha da lista ou escreva um novo.' },
      { nome: 'licencaId', rotulo: 'Licença atendida (opcional)', tipo: 'select', opcoesHtml: '<option value="">(nenhuma)</option>' + A.opcoes(lics, c.licencaId || '') },
      { nome: 'condicionanteId', rotulo: 'Condicionante atendida (opcional)', tipo: 'select', opcoesHtml: '<option value="">(nenhuma)</option>' + A.opcoes(conds, c.condicionanteId || '') },
      { nome: 'valor', rotulo: 'Valor contratado (R$)', valor: c.valor ? String(c.valor).replace('.', ',') : '', decimal: true, obrigatorio: true },
      { nome: 'status', rotulo: 'Status', tipo: 'select', opcoesHtml: A.opcoes(Object.keys(F.STATUS_CONTRATO).map(function (k) { return { valor: k, rotulo: F.STATUS_CONTRATO[k] }; }), c.status) },
      { nome: 'quantidade', rotulo: 'Quantidade contratada', valor: c.quantidade ? String(c.quantidade).replace('.', ',') : '', decimal: true,
        ajuda: 'Ex.: 4 campanhas, 30 ha, 12 meses. Usada nos indicadores de custo.' },
      { nome: 'unidade', rotulo: 'Unidade', valor: c.unidade, lista: 'lista-fin-unidade' },
      { nome: 'inicio', rotulo: 'Início', tipo: 'date', valor: c.inicio },
      { nome: 'fim', rotulo: 'Término', tipo: 'date', valor: c.fim },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', valor: c.observacoes, largo: true }
    ], function (v) {
      v.valor = F.lerValor(v.valor);
      v.quantidade = F.lerValor(v.quantidade) || '';
      var salvo = D.salvar('contratos', Object.assign({}, c, v));
      if (!c.id) location.hash = '#/contrato/' + salvo.id;
    });
  }

  function telaContratos(area) {
    var est = lerEstado();
    var busca = (est.buscaContratos || '').toLowerCase();
    var f = filtros();
    var lista = D.listar('contratos').filter(function (c) {
      return (!f.empreendimentoId || c.empreendimentoId === f.empreendimentoId) && (!f.fase || c.fase === f.fase) &&
        (!f.programa || c.programa === f.programa) && (!f.status || c.status === f.status) &&
        (!busca || [c.numero, c.fornecedor, c.objeto, c.programa, nomeEmp(c.empreendimentoId)].join(' ').toLowerCase().indexOf(busca) >= 0);
    }).sort(function (a, b) { return String(b.inicio || '').localeCompare(String(a.inicio || '')); });

    var html = abas('financeiro-contratos') +
      '<div class="titulo-acoes"><h1>Contratos e medições</h1><div class="linha-botoes">' +
      '<button class="botao secundario" id="importar-contratos">Importar contratos</button>' +
      '<button class="botao secundario" id="importar-medicoes">Importar medições</button>' +
      '<button class="botao" id="novo-contrato">+ Novo contrato</button></div></div>' +
      '<input class="busca" id="busca-contratos" type="search" placeholder="Buscar por nº, fornecedor, objeto, programa…" value="' + esc(busca) + '">' +
      barraFiltros(['empreendimentoId', 'fase', 'programa', 'status']);
    html += lista.length ? '<section class="cartao">' + tabelaContratos(lista, true) + '</section>'
      : '<p class="vazio">Nenhum contrato' + (D.listar('contratos').length ? ' com estes filtros' : ' cadastrado') + '.</p>';
    area.innerHTML = html;
    ligarFiltros(area);
    doc.getElementById('novo-contrato').onclick = function () { formContrato(); };
    doc.getElementById('importar-contratos').onclick = function () { janelaImportar('contratos'); };
    doc.getElementById('importar-medicoes').onclick = function () { janelaImportar('medicoes'); };
    var campo = doc.getElementById('busca-contratos');
    campo.oninput = function () {
      var pos = campo.selectionStart;
      mudarEstado({ buscaContratos: campo.value });
      var novo = doc.getElementById('busca-contratos');
      novo.focus(); novo.setSelectionRange(pos, pos);
    };
  }

  function formMedicao(contrato, m) {
    var ms = D.listar('medicoes', { contratoId: contrato.id });
    m = m || { contratoId: contrato.id, numero: String(ms.length + 1), data: R.hojeTexto(), situacao: 'em_analise' };
    A.abrirFormulario((m.id ? 'Editar medição' : 'Registrar medição') + ' · ' + (contrato.numero || ''), [
      { nome: 'numero', rotulo: 'Nº da medição', valor: m.numero },
      { nome: 'data', rotulo: 'Data', tipo: 'date', valor: m.data, obrigatorio: true },
      { nome: 'periodo', rotulo: 'Período de referência', valor: m.periodo, ajuda: 'Ex.: março/2026, 2ª campanha.' },
      { nome: 'situacao', rotulo: 'Situação', tipo: 'select', opcoesHtml: A.opcoes(Object.keys(F.SITUACAO_MEDICAO).map(function (k) { return { valor: k, rotulo: F.SITUACAO_MEDICAO[k] }; }), m.situacao) },
      { nome: 'quantidade', rotulo: 'Quantidade medida' + (contrato.unidade ? ' (' + contrato.unidade + ')' : ''), valor: m.quantidade ? String(m.quantidade).replace('.', ',') : '', decimal: true },
      { nome: 'valor', rotulo: 'Valor medido (R$)', valor: m.valor ? String(m.valor).replace('.', ',') : '', decimal: true, obrigatorio: true },
      { nome: 'observacao', rotulo: 'Observação', tipo: 'textarea', valor: m.observacao, largo: true }
    ], function (v) {
      v.valor = F.lerValor(v.valor);
      v.quantidade = F.lerValor(v.quantidade) || '';
      D.salvar('medicoes', Object.assign({}, m, v));
    });
  }

  function telaContrato(area, id) {
    var c = D.obter('contratos', id);
    if (!c) { area.innerHTML = '<p>Contrato não encontrado. <a href="#/financeiro-contratos">Voltar</a></p>'; return; }
    var r = F.resumoContrato(c, D.listar('medicoes'));
    var lic = c.licencaId && D.obter('licencas', c.licencaId);
    var cond = c.condicionanteId && D.obter('condicionantes', c.condicionanteId);
    var ms = r.medicoes.slice().sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); });

    var html = '<p class="trilha"><a href="#/financeiro-contratos">Contratos</a> › ' + esc(c.numero || '(sem número)') + '</p>' +
      '<div class="titulo-acoes"><h1>Contrato ' + esc(c.numero || '') + ' ' + seloStatus(c.status) + '</h1><div>' +
      '<button class="botao secundario" id="editar">Editar</button> <button class="botao perigo" id="excluir">Excluir</button></div></div>' +
      '<div class="indicadores indicadores-fin">' +
      indicador('Contratado', moeda(r.contratado), r.quantidade ? num(r.quantidade) + ' ' + esc(c.unidade || '') : '') +
      indicador('Medido', moeda(r.medido), pct(r.percentualMedido) + ' do contrato', 'azul', r.percentualMedido) +
      indicador('Pago', moeda(r.pago), '', 'verde') +
      indicador('Saldo a medir', moeda(r.saldo), r.quantidade ? num(r.quantidade - r.quantidadeMedida) + ' ' + esc(c.unidade || '') + ' restantes' : '', r.saldo < 0 ? 'vermelho' : 'amarelo') +
      (r.custoUnitario != null ? indicador('Custo unitário', moeda(r.custoUnitario) + '<small> /' + esc(c.unidade) + '</small>',
        r.custoUnitarioMedido != null ? 'Medido até agora: ' + moeda(r.custoUnitarioMedido) + ' /' + esc(c.unidade) : '') : '') +
      '</div>' +
      '<section class="cartao"><dl class="ficha">' +
      '<dt>Fornecedor</dt><dd>' + esc(c.fornecedor || '—') + '</dd>' +
      '<dt>Objeto</dt><dd>' + esc(c.objeto || '—') + '</dd>' +
      '<dt>Empreendimento</dt><dd>' + esc(nomeEmp(c.empreendimentoId) || '—') + '</dd>' +
      '<dt>Programa</dt><dd>' + esc(c.programa || '—') + '</dd>' +
      '<dt>Fase</dt><dd>' + esc(c.fase || '—') + '</dd>' +
      (lic ? '<dt>Licença</dt><dd>' + esc(lic.numero + ' · ' + (lic.tipo || '')) + '</dd>' : '') +
      (cond ? '<dt>Condicionante</dt><dd>' + esc((cond.item ? cond.item + ' - ' : '') + cond.descricao) + '</dd>' : '') +
      '<dt>Vigência</dt><dd>' + R.formatarData(c.inicio) + ' a ' + R.formatarData(c.fim) + '</dd>' +
      (c.observacoes ? '<dt>Observações</dt><dd>' + esc(c.observacoes) + '</dd>' : '') +
      '</dl></section>' +
      '<section class="cartao"><div class="titulo-acoes"><h2>Medições</h2><button class="botao" id="nova-medicao">+ Registrar medição</button></div>';
    if (!ms.length) {
      html += '<p class="vazio">Nenhuma medição registrada.</p>';
    } else {
      var acum = 0;
      html += '<div class="tabela-rolagem"><table class="numeros"><thead><tr><th>Nº</th><th>Data</th><th>Período</th><th>Quantidade</th><th>Valor</th><th>Acumulado</th><th>Situação</th><th></th></tr></thead><tbody>';
      ms.forEach(function (m) {
        acum += F.lerValor(m.valor);
        var cor = { paga: 'verde', aprovada: 'azul', em_analise: 'amarelo' }[m.situacao] || 'cinza';
        html += '<tr><td class="texto">' + esc(m.numero) + '</td><td class="texto">' + R.formatarData(m.data) + '</td><td class="texto">' + esc(m.periodo) + '</td>' +
          '<td>' + (m.quantidade ? num(m.quantidade) + ' ' + esc(c.unidade || '') : '—') + '</td><td>' + moeda(m.valor) + '</td>' +
          '<td>' + moeda(acum) + ' <small class="discreto">(' + pct(r.contratado ? acum / r.contratado : null, 0) + ')</small></td>' +
          '<td class="texto"><span class="selo selo-' + cor + '">' + esc(F.SITUACAO_MEDICAO[m.situacao] || '') + '</span></td>' +
          '<td class="acoes-linha"><button class="botao pequeno secundario" data-editar-med="' + esc(m.id) + '">Editar</button>' +
          '<button class="botao pequeno perigo" data-excluir-med="' + esc(m.id) + '">Excluir</button></td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</section>';

    area.innerHTML = html;
    doc.getElementById('editar').onclick = function () { formContrato(c); };
    doc.getElementById('nova-medicao').onclick = function () { formMedicao(c); };
    doc.getElementById('excluir').onclick = function () {
      A.confirmar('Excluir o contrato "' + (c.numero || '') + '" apaga também as medições dele.', function () {
        D.excluir('contratos', id); location.hash = '#/financeiro-contratos';
      });
    };
    area.querySelectorAll('[data-editar-med]').forEach(function (b) {
      b.onclick = function () { formMedicao(c, D.obter('medicoes', b.dataset.editarMed)); };
    });
    area.querySelectorAll('[data-excluir-med]').forEach(function (b) {
      b.onclick = function () { A.confirmar('Excluir esta medição?', function () { D.excluir('medicoes', b.dataset.excluirMed); }); };
    });
  }

  // ---------- Indicadores de custo ----------

  function telaIndicadores(area) {
    var f = filtros();
    var ind = F.indicadoresCusto(D.listar('contratos'), { fase: f.fase, empreendimentoId: f.empreendimentoId });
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
              (c.inicio ? ' · ' + R.formatarData(c.inicio) : '') + ' · <strong>' + moeda(c.custo) + '</strong> /' + esc(x.unidade) + '</li>';
          }).join('') + '</ul></details></td></tr>';
      });
      html += '</tbody></table></div></section>' +
        '<p class="discreto nota">Média ponderada = soma dos valores ÷ soma das quantidades: dá mais peso aos contratos maiores. ' +
        'Os valores não são corrigidos pela inflação.</p>';
    }
    area.innerHTML = html;
    ligarFiltros(area);
  }

  // ---------- Importação de planilhas ----------

  var MODELOS = {
    contratos: 'Contrato;Empreendimento;Fornecedor;Objeto;Programa;Fase;Unidade;Quantidade;Valor;Início;Fim;Status',
    medicoes: 'Contrato;Medição;Data;Período;Quantidade;Valor;Situação'
  };

  function janelaImportar(tipo) {
    var dlg = doc.getElementById('janela');
    dlg.innerHTML = '<form method="dialog" class="formulario"><h2>' + (tipo === 'contratos' ? 'Importar contratos' : 'Importar medições') + '</h2>' +
      '<ol class="passos"><li>No Excel ou no Google Planilhas, deixe na primeira linha os nomes das colunas abaixo (as que você tiver; a ordem não importa).</li>' +
      '<li>Salve como <strong>CSV</strong> (Excel: <em>Arquivo › Salvar como › CSV</em>; Google: <em>Arquivo › Fazer download › .csv</em>), ' +
      'ou simplesmente copie as células.</li><li>Escolha o arquivo ou cole as células na caixa.</li></ol>' +
      '<p class="modelo"><code>' + esc(MODELOS[tipo]) + '</code></p>' +
      (tipo === 'contratos'
        ? '<p class="discreto">Empreendimento: o nome igual ao cadastrado no TATU. Fase: LP, LI, LO, Obra ou Pós-obra.</p>'
        : '<p class="discreto">Contrato: o nº igual ao cadastrado. Situação: Em análise, Aprovada ou Paga.</p>') +
      '<label class="campo largo"><span>Arquivo CSV</span><input type="file" id="arquivo-csv" accept=".csv,.txt,text/csv"></label>' +
      '<label class="campo largo"><span>…ou cole aqui</span><textarea id="texto-csv" rows="5" placeholder="Cole as células copiadas da planilha"></textarea></label>' +
      '<p id="previa-import" class="discreto"></p>' +
      '<div class="acoes"><button type="button" class="botao secundario" data-cancelar>Cancelar</button><button type="submit" class="botao" id="confirmar-import" disabled>Importar</button></div></form>';
    var lidos = [];
    var previa = dlg.querySelector('#previa-import');
    var botao = dlg.querySelector('#confirmar-import');
    function analisar(texto) {
      try {
        lidos = tipo === 'contratos' ? prepararContratos(F.importarContratos(texto)) : prepararMedicoes(F.importarMedicoes(texto));
        var semVinculo = lidos.filter(function (x) { return x.aviso; }).length;
        previa.textContent = lidos.length
          ? 'Encontrei ' + lidos.length + ' linha(s) para importar.' + (semVinculo ? ' Atenção: ' + semVinculo + ' sem ' + (tipo === 'contratos' ? 'empreendimento' : 'contrato') + ' correspondente no TATU' + (tipo === 'medicoes' ? ' (essas serão ignoradas).' : '.') : '')
          : 'Não encontrei linhas válidas.';
      } catch (e) { lidos = []; previa.textContent = e.message; }
      botao.disabled = !lidos.length;
    }
    dlg.querySelector('#arquivo-csv').onchange = function (ev) {
      var arq = ev.target.files[0];
      if (!arq) return;
      arq.arrayBuffer().then(function (buf) {
        var texto = new TextDecoder('utf-8').decode(buf);
        if (texto.indexOf('\uFFFD') >= 0) texto = new TextDecoder('windows-1252').decode(buf); // CSV antigo do Excel
        analisar(texto);
      });
    };
    dlg.querySelector('#texto-csv').oninput = function (ev) { analisar(ev.target.value); };
    dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
    dlg.querySelector('form').onsubmit = function (ev) {
      ev.preventDefault();
      var validos = lidos.filter(function (x) { return tipo === 'contratos' || !x.aviso; });
      validos.forEach(function (x) { delete x.aviso; });
      var n = D.salvarVarios(tipo, validos);
      dlg.close();
      A.avisar(n + ' linha(s) importada(s).');
      A.desenhar();
    };
    dlg.showModal();
  }

  function mapaPorNome(colecao, campo) {
    var mapa = {};
    D.listar(colecao).forEach(function (x) { if (x[campo]) mapa[String(x[campo]).trim().toLowerCase()] = x.id; });
    return function (nome) { return mapa[String(nome || '').trim().toLowerCase()] || ''; };
  }

  function prepararContratos(lidos) {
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

  function prepararMedicoes(lidos) {
    var contrato = mapaPorNome('contratos', 'numero');
    return lidos.map(function (x) {
      x.contratoId = contrato(x.contrato);
      if (!x.contratoId) x.aviso = true;
      delete x.contrato;
      return x;
    });
  }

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
  function comAlinhamento(tela) {
    return function (area, id) { tela(area, id); alinharCabecalhos(); };
  }
  telaVisaoGeral = comAlinhamento(telaVisaoGeral);
  telaContratos = comAlinhamento(telaContratos);
  telaIndicadores = comAlinhamento(telaIndicadores);
  telaContrato = comAlinhamento(telaContrato);

  A.registrarTela('financeiro', telaVisaoGeral);
  A.registrarTela('financeiro-contratos', telaContratos, 'financeiro');
  A.registrarTela('financeiro-indicadores', telaIndicadores, 'financeiro');
  A.registrarTela('contrato', telaContrato, 'financeiro');

})(this);
