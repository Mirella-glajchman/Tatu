/*
 * TATU - Telas do sistema.
 * Navegação por endereço: #/painel, #/empreendimentos, #/empreendimento/ID,
 * #/licenca/ID, #/condicionantes, #/configuracoes
 */
(function (raiz) {
  'use strict';
  var R = raiz.TatuRegras;
  var D = raiz.TatuDados;
  var doc = raiz.document;

  // ---------- Textos de situação ----------

  var ROTULOS = {
    vencido: 'Vencido', vencida: 'Vencida', vencendo: 'Vencendo', em_dia: 'Em dia', sem_prazo: 'Sem prazo',
    concluida: 'Concluída', nao_aplicavel: 'Não se aplica', permanente: 'Permanente',
    vigente: 'Vigente', renovar: 'Pedir renovação', renovacao_protocolada: 'Renovação pedida',
    sem_validade: 'Sem validade'
  };
  var CORES = {
    vencido: 'vermelho', vencida: 'vermelho', vencendo: 'amarelo', renovar: 'amarelo',
    em_dia: 'verde', vigente: 'verde', concluida: 'cinza', nao_aplicavel: 'cinza',
    permanente: 'azul', renovacao_protocolada: 'azul', sem_prazo: 'cinza', sem_validade: 'cinza'
  };
  var STATUS_TRABALHO = {
    pendente: 'Não iniciada', em_andamento: 'Em andamento',
    aguardando_cliente: 'Aguardando cliente', aguardando_orgao: 'Aguardando órgão'
  };

  // ---------- Utilidades ----------

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function selo(situacao) {
    return '<span class="selo selo-' + (CORES[situacao] || 'cinza') + '">' + esc(ROTULOS[situacao] || situacao) + '</span>';
  }

  function janela() {
    var j = Number(D.config().janelaAlerta);
    return isNaN(j) || !D.config().janelaAlerta ? R.JANELA_ALERTA_PADRAO : j;
  }

  function textoDias(prazo) {
    var d = R.diasAte(prazo);
    if (d === null) return '';
    if (d === 0) return 'hoje';
    if (d === 1) return 'amanhã';
    if (d === -1) return 'ontem';
    if (d < 0) return 'há ' + (-d) + ' dias';
    return 'em ' + d + ' dias';
  }

  function porData(campo) {
    return function (a, b) { return (a[campo] || '9999').localeCompare(b[campo] || '9999'); };
  }

  function nomeEmpreendimento(id) {
    var e = D.obter('empreendimentos', id);
    return e ? e.nome : '(excluído)';
  }

  /** Junta cada condicionante com a sua licença e o seu empreendimento. */
  function condicionantesCompletas() {
    return D.listar('condicionantes').map(function (c) {
      var l = D.obter('licencas', c.licencaId) || {};
      return {
        cond: c, licenca: l,
        empreendimento: D.obter('empreendimentos', l.empreendimentoId) || {},
        situacao: R.situacaoCondicionante(c, null, janela())
      };
    });
  }

  function opcoes(lista, atual) {
    return lista.map(function (o) {
      var valor = typeof o === 'string' ? o : o.valor;
      var rotulo = typeof o === 'string' ? o : o.rotulo;
      return '<option value="' + esc(valor) + '"' + (valor === atual ? ' selected' : '') + '>' + esc(rotulo) + '</option>';
    }).join('');
  }

  function opcoesObj(obj, atual) {
    return opcoes(Object.keys(obj).map(function (k) {
      return { valor: k, rotulo: typeof obj[k] === 'string' ? obj[k] : obj[k].rotulo };
    }), atual);
  }

  // ---------- Janela de formulário ----------

  /**
   * Abre um formulário numa janela.
   * campos: [{nome, rotulo, tipo, valor, opcoesHtml, obrigatorio, ajuda, largo}]
   */
  function abrirFormulario(titulo, campos, aoSalvar) {
    var dlg = doc.getElementById('janela');
    var html = '<form method="dialog" class="formulario"><h2>' + esc(titulo) + '</h2><div class="campos">';
    campos.forEach(function (c) {
      var id = 'campo-' + c.nome;
      var req = c.obrigatorio ? ' required' : '';
      html += '<label class="campo' + (c.largo ? ' largo' : '') + (c.classe ? ' ' + c.classe : '') + '" for="' + id + '"><span>' + esc(c.rotulo) +
        (c.obrigatorio ? ' *' : '') + '</span>';
      if (c.tipo === 'select') {
        html += '<select id="' + id + '" name="' + c.nome + '"' + req + '>' + c.opcoesHtml + '</select>';
      } else if (c.tipo === 'textarea') {
        html += '<textarea id="' + id + '" name="' + c.nome + '" rows="3"' + req + '>' + esc(c.valor) + '</textarea>';
      } else {
        html += '<input id="' + id + '" name="' + c.nome + '" type="' + (c.tipo || 'text') + '" value="' +
          esc(c.valor) + '"' + req + (c.lista ? ' list="' + c.lista + '"' : '') +
          (c.decimal ? ' inputmode="decimal"' : '') + '>';
      }
      if (c.ajuda) html += '<small>' + esc(c.ajuda) + '</small>';
      html += '</label>';
    });
    html += '</div><div class="acoes"><button type="button" class="botao secundario" data-cancelar>Cancelar</button>' +
      '<button type="submit" class="botao">Salvar</button></div></form>';
    dlg.innerHTML = html;
    var form = dlg.querySelector('form');
    dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
    form.onsubmit = function (ev) {
      ev.preventDefault();
      var valores = {};
      new FormData(form).forEach(function (v, k) { valores[k] = typeof v === 'string' ? v.trim() : v; });
      aoSalvar(valores);
      dlg.close();
      desenhar();
    };
    dlg.showModal();
    var primeiro = form.querySelector('input, select, textarea');
    if (primeiro) primeiro.focus();
  }

  function confirmar(texto, acao) {
    var dlg = doc.getElementById('janela');
    dlg.innerHTML = '<form method="dialog" class="formulario"><h2>Tem certeza?</h2><p>' + esc(texto) + '</p>' +
      '<div class="acoes"><button type="button" class="botao secundario" data-cancelar>Cancelar</button>' +
      '<button type="submit" class="botao perigo">Sim, excluir</button></div></form>';
    dlg.querySelector('[data-cancelar]').onclick = function () { dlg.close(); };
    dlg.querySelector('form').onsubmit = function (ev) {
      ev.preventDefault(); acao(); dlg.close(); desenhar();
    };
    dlg.showModal();
  }

  // ---------- Formulários ----------

  function formEmpreendimento(e) {
    e = e || {};
    abrirFormulario(e.id ? 'Editar empreendimento' : 'Novo empreendimento', [
      { nome: 'nome', rotulo: 'Nome do empreendimento', valor: e.nome, obrigatorio: true, largo: true },
      { nome: 'razaoSocial', rotulo: 'Razão social / cliente', valor: e.razaoSocial },
      { nome: 'cnpj', rotulo: 'CNPJ ou CPF', valor: e.cnpj },
      { nome: 'municipio', rotulo: 'Município', valor: e.municipio },
      { nome: 'uf', rotulo: 'UF', valor: e.uf },
      { nome: 'atividade', rotulo: 'Atividade', valor: e.atividade, largo: true },
      { nome: 'contato', rotulo: 'Contato no cliente', valor: e.contato, largo: true },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', valor: e.observacoes, largo: true }
    ], function (v) {
      v.uf = (v.uf || '').toUpperCase();
      var salvo = D.salvar('empreendimentos', Object.assign({}, e, v));
      if (!e.id) location.hash = '#/empreendimento/' + salvo.id;
    });
  }

  function formLicenca(empreendimentoId, l) {
    l = l || { empreendimentoId: empreendimentoId, antecedenciaRenovacao: R.ANTECEDENCIA_RENOVACAO_PADRAO };
    abrirFormulario(l.id ? 'Editar licença' : 'Nova licença', [
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoesHtml: opcoes(R.TIPOS_LICENCA, l.tipo), obrigatorio: true, largo: true },
      { nome: 'numero', rotulo: 'Número da licença', valor: l.numero, obrigatorio: true },
      { nome: 'orgao', rotulo: 'Órgão emissor', valor: l.orgao, obrigatorio: true, lista: 'lista-orgaos',
        ajuda: 'Ex.: IBAMA, CETESB, SEMAD-GO, prefeitura.' },
      { nome: 'processo', rotulo: 'Nº do processo', valor: l.processo },
      { nome: 'emissao', rotulo: 'Data de emissão', tipo: 'date', valor: l.emissao },
      { nome: 'validade', rotulo: 'Válida até', tipo: 'date', valor: l.validade },
      { nome: 'antecedenciaRenovacao', rotulo: 'Pedir renovação com quantos dias de antecedência', tipo: 'number',
        valor: l.antecedenciaRenovacao, ajuda: 'Normalmente 120 dias antes do vencimento (LC 140/2011). Confira na licença.' },
      { nome: 'renovacaoProtocoladaEm', rotulo: 'Renovação protocolada em', tipo: 'date', valor: l.renovacaoProtocoladaEm,
        ajuda: 'Preencha quando pedir a renovação ao órgão.' },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', valor: l.observacoes, largo: true }
    ], function (v) {
      var salvo = D.salvar('licencas', Object.assign({}, l, v));
      if (!l.id) location.hash = '#/licenca/' + salvo.id;
    });
  }

  function formCondicionante(licencaId, c) {
    c = c || { licencaId: licencaId, periodicidade: 'unica', status: 'pendente' };
    abrirFormulario(c.id ? 'Editar condicionante' : 'Nova condicionante', [
      { nome: 'item', rotulo: 'Item / número', valor: c.item },
      { nome: 'responsavel', rotulo: 'Responsável', valor: c.responsavel, lista: 'lista-responsaveis' },
      { nome: 'descricao', rotulo: 'O que precisa ser feito', tipo: 'textarea', valor: c.descricao, obrigatorio: true, largo: true },
      { nome: 'periodicidade', rotulo: 'Periodicidade', tipo: 'select', opcoesHtml: opcoesObj(R.PERIODICIDADES, c.periodicidade) },
      { nome: 'proximoPrazo', rotulo: 'Próximo prazo de entrega', tipo: 'date', valor: c.proximoPrazo,
        ajuda: 'Deixe em branco se for permanente.' },
      { nome: 'status', rotulo: 'Andamento', tipo: 'select', opcoesHtml: opcoesObj(STATUS_TRABALHO, c.status) },
      { nome: 'naoAplicavel', rotulo: 'Esta condicionante se aplica?', tipo: 'select',
        opcoesHtml: opcoes([{ valor: '', rotulo: 'Sim' }, { valor: 'sim', rotulo: 'Não se aplica' }], c.naoAplicavel ? 'sim' : '') },
      { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', valor: c.observacoes, largo: true }
    ], function (v) {
      v.naoAplicavel = v.naoAplicavel === 'sim';
      D.salvar('condicionantes', Object.assign({}, c, v));
    });
  }

  function formEntrega(c) {
    var per = R.PERIODICIDADES[c.periodicidade] || {};
    var aviso = per.meses
      ? 'Depois de salvar, o próximo prazo passa a ser ' + R.formatarData(R.somarMeses(c.proximoPrazo || R.hojeTexto(), per.meses)) + '.'
      : 'Depois de salvar, a condicionante fica como concluída.';
    abrirFormulario('Registrar entrega', [
      { nome: 'dataEntrega', rotulo: 'Data da entrega', tipo: 'date', valor: R.hojeTexto(), obrigatorio: true },
      { nome: 'protocolo', rotulo: 'Nº do protocolo', valor: '' },
      { nome: 'observacao', rotulo: 'Observação', tipo: 'textarea', valor: '', largo: true, ajuda: aviso }
    ], function (v) {
      var nova = R.registrarEntrega(c, v);
      nova.status = 'pendente';
      D.salvar('condicionantes', nova);
    });
  }

  // ---------- Pedaços de tela reaproveitados ----------

  function tabelaCondicionantes(itens, mostrarOrigem) {
    if (!itens.length) return '<p class="vazio">Nenhuma condicionante aqui.</p>';
    var html = '<div class="tabela-rolagem"><table><thead><tr>' +
      (mostrarOrigem ? '<th>Empreendimento / licença</th>' : '<th>Item</th>') +
      '<th>Condicionante</th><th>Periodicidade</th><th>Próximo prazo</th><th>Responsável</th><th>Andamento</th><th>Situação</th><th></th>' +
      '</tr></thead><tbody>';
    itens.forEach(function (x) {
      var c = x.cond;
      var per = R.PERIODICIDADES[c.periodicidade];
      html += '<tr>' +
        (mostrarOrigem
          ? '<td><a href="#/empreendimento/' + esc(x.empreendimento.id) + '">' + esc(x.empreendimento.nome) + '</a><br>' +
            '<a class="discreto" href="#/licenca/' + esc(x.licenca.id) + '">' + esc(x.licenca.numero) + '</a></td>'
          : '<td>' + esc(c.item) + '</td>') +
        '<td>' + esc(c.descricao) + (c.entregas && c.entregas.length
          ? '<br><small class="discreto">' + c.entregas.length + ' entrega(s) registrada(s)</small>' : '') + '</td>' +
        '<td>' + esc(per ? per.rotulo.replace(/ \(.*\)/, '') : '') + '</td>' +
        '<td>' + R.formatarData(c.proximoPrazo) + (c.proximoPrazo && !c.concluida ? '<br><small class="discreto">' + textoDias(c.proximoPrazo) + '</small>' : '') + '</td>' +
        '<td>' + esc(c.responsavel) + '</td>' +
        '<td>' + esc(STATUS_TRABALHO[c.status] || '') + '</td>' +
        '<td>' + selo(x.situacao) + '</td>' +
        '<td class="acoes-linha">' +
          (x.situacao !== 'concluida' && x.situacao !== 'nao_aplicavel' && x.situacao !== 'permanente'
            ? '<button class="botao pequeno" data-entrega="' + esc(c.id) + '">Registrar entrega</button>' : '') +
          '<button class="botao pequeno secundario" data-editar-cond="' + esc(c.id) + '">Editar</button>' +
        '</td></tr>';
    });
    return html + '</tbody></table></div>';
  }

  function ligarBotoesCondicionantes(area) {
    area.querySelectorAll('[data-entrega]').forEach(function (b) {
      b.onclick = function () { formEntrega(D.obter('condicionantes', b.dataset.entrega)); };
    });
    area.querySelectorAll('[data-editar-cond]').forEach(function (b) {
      b.onclick = function () {
        var c = D.obter('condicionantes', b.dataset.editarCond);
        formCondicionante(c.licencaId, c);
      };
    });
  }

  // ---------- Telas ----------

  function telaPainel(area) {
    var j = janela();
    var conds = condicionantesCompletas();
    var vencidas = conds.filter(function (x) { return x.situacao === 'vencido'; }).sort(function (a, b) { return porData('proximoPrazo')(a.cond, b.cond); });
    var vencendo = conds.filter(function (x) { return x.situacao === 'vencendo'; }).sort(function (a, b) { return porData('proximoPrazo')(a.cond, b.cond); });
    var licencas = D.listar('licencas').map(function (l) {
      return { l: l, situacao: R.situacaoLicenca(l, null, j), renovarAte: R.prazoRenovacao(l) };
    });
    var atencao = licencas.filter(function (x) { return x.situacao === 'vencida' || x.situacao === 'renovar'; })
      .sort(function (a, b) { return a.renovarAte.localeCompare(b.renovarAte); });

    var html = '<h1>Painel de prazos</h1>';
    if (D.estaVazio()) {
      html += '<div class="cartao boas-vindas"><h2>Boas-vindas ao TATU</h2>' +
        '<p>Comece cadastrando um empreendimento, ou carregue alguns dados de exemplo para ver como o sistema funciona.</p>' +
        '<p><a class="botao" href="#/empreendimentos">Cadastrar empreendimento</a> ' +
        '<button class="botao secundario" id="carregar-exemplo">Carregar dados de exemplo</button></p></div>';
    }
    html += '<div class="indicadores">' +
      '<div class="indicador vermelho"><strong>' + vencidas.length + '</strong><span>condicionantes vencidas</span></div>' +
      '<div class="indicador amarelo"><strong>' + vencendo.length + '</strong><span>vencem nos próximos ' + j + ' dias</span></div>' +
      '<div class="indicador laranja"><strong>' + atencao.length + '</strong><span>licenças para renovar ou vencidas</span></div>' +
      '<div class="indicador"><strong>' + D.listar('empreendimentos').length + '</strong><span>empreendimentos</span></div>' +
      '</div>';

    html += '<section class="cartao"><h2>Condicionantes vencidas</h2>' + tabelaCondicionantes(vencidas, true) + '</section>';
    html += '<section class="cartao"><h2>Vencendo nos próximos ' + j + ' dias</h2>' + tabelaCondicionantes(vencendo, true) + '</section>';

    html += '<section class="cartao"><h2>Licenças: renovação e validade</h2>';
    if (!atencao.length) {
      html += '<p class="vazio">Nenhuma licença precisando de renovação agora.</p>';
    } else {
      html += '<div class="tabela-rolagem"><table><thead><tr><th>Empreendimento</th><th>Licença</th><th>Órgão</th>' +
        '<th>Pedir renovação até</th><th>Válida até</th><th>Situação</th></tr></thead><tbody>';
      atencao.forEach(function (x) {
        html += '<tr><td><a href="#/empreendimento/' + esc(x.l.empreendimentoId) + '">' + esc(nomeEmpreendimento(x.l.empreendimentoId)) + '</a></td>' +
          '<td><a href="#/licenca/' + esc(x.l.id) + '">' + esc(x.l.numero) + '</a><br><small class="discreto">' + esc(x.l.tipo) + '</small></td>' +
          '<td>' + esc(x.l.orgao) + '</td>' +
          '<td>' + R.formatarData(x.renovarAte) + '<br><small class="discreto">' + textoDias(x.renovarAte) + '</small></td>' +
          '<td>' + R.formatarData(x.l.validade) + '<br><small class="discreto">' + textoDias(x.l.validade) + '</small></td>' +
          '<td>' + selo(x.situacao) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</section>';

    area.innerHTML = html;
    ligarBotoesCondicionantes(area);
    var bt = doc.getElementById('carregar-exemplo');
    if (bt) bt.onclick = function () { raiz.TatuExemplo.carregar(); desenhar(); };
  }

  function telaEmpreendimentos(area) {
    var busca = (sessionStorage.getItem('tatu:busca') || '').toLowerCase();
    var lista = D.listar('empreendimentos').sort(function (a, b) { return a.nome.localeCompare(b.nome); })
      .filter(function (e) {
        return !busca || [e.nome, e.razaoSocial, e.cnpj, e.municipio].join(' ').toLowerCase().indexOf(busca) >= 0;
      });
    var html = '<div class="titulo-acoes"><h1>Empreendimentos</h1><button class="botao" id="novo">+ Novo empreendimento</button></div>' +
      '<input class="busca" id="busca" type="search" placeholder="Buscar por nome, cliente, CNPJ ou município" value="' + esc(busca) + '">';
    if (!lista.length) {
      html += '<p class="vazio">Nenhum empreendimento cadastrado' + (busca ? ' com essa busca' : '') + '.</p>';
    } else {
      html += '<div class="grade">';
      lista.forEach(function (e) {
        var ls = D.listar('licencas', { empreendimentoId: e.id });
        var ids = ls.map(function (l) { return l.id; });
        var conds = D.listar('condicionantes').filter(function (c) { return ids.indexOf(c.licencaId) >= 0; });
        var vencidas = conds.filter(function (c) { return R.situacaoCondicionante(c, null, janela()) === 'vencido'; }).length;
        var vencendo = conds.filter(function (c) { return R.situacaoCondicionante(c, null, janela()) === 'vencendo'; }).length;
        html += '<a class="cartao cartao-link" href="#/empreendimento/' + esc(e.id) + '"><h2>' + esc(e.nome) + '</h2>' +
          '<p class="discreto">' + esc([e.razaoSocial, [e.municipio, e.uf].filter(Boolean).join('/')].filter(Boolean).join(' · ')) + '</p>' +
          '<p>' + ls.length + ' licença(s) · ' + conds.length + ' condicionante(s)</p>' +
          (vencidas ? selo('vencido') + ' ' + vencidas + ' ' : '') + (vencendo ? selo('vencendo') + ' ' + vencendo : '') +
          '</a>';
      });
      html += '</div>';
    }
    area.innerHTML = html;
    doc.getElementById('novo').onclick = function () { formEmpreendimento(); };
    var campo = doc.getElementById('busca');
    campo.oninput = function () {
      sessionStorage.setItem('tatu:busca', campo.value);
      var pos = campo.selectionStart;
      desenhar();
      var novo = doc.getElementById('busca');
      novo.focus(); novo.setSelectionRange(pos, pos);
    };
  }

  function telaEmpreendimento(area, id) {
    var e = D.obter('empreendimentos', id);
    if (!e) { area.innerHTML = '<p>Empreendimento não encontrado. <a href="#/empreendimentos">Voltar</a></p>'; return; }
    var ls = D.listar('licencas', { empreendimentoId: id }).sort(porData('validade'));
    var html = '<p class="trilha"><a href="#/empreendimentos">Empreendimentos</a> › ' + esc(e.nome) + '</p>' +
      '<div class="titulo-acoes"><h1>' + esc(e.nome) + '</h1><div>' +
      '<button class="botao secundario" id="editar">Editar</button> <button class="botao perigo" id="excluir">Excluir</button></div></div>' +
      '<section class="cartao"><dl class="ficha">' +
      '<dt>Razão social / cliente</dt><dd>' + esc(e.razaoSocial || '—') + '</dd>' +
      '<dt>CNPJ/CPF</dt><dd>' + esc(e.cnpj || '—') + '</dd>' +
      '<dt>Local</dt><dd>' + esc([e.municipio, e.uf].filter(Boolean).join('/') || '—') + '</dd>' +
      '<dt>Atividade</dt><dd>' + esc(e.atividade || '—') + '</dd>' +
      '<dt>Contato</dt><dd>' + esc(e.contato || '—') + '</dd>' +
      (e.observacoes ? '<dt>Observações</dt><dd>' + esc(e.observacoes) + '</dd>' : '') +
      '</dl></section>' +
      '<section class="cartao"><div class="titulo-acoes"><h2>Licenças</h2><button class="botao" id="nova-licenca">+ Nova licença</button></div>';
    if (!ls.length) {
      html += '<p class="vazio">Nenhuma licença cadastrada.</p>';
    } else {
      html += '<div class="tabela-rolagem"><table><thead><tr><th>Licença</th><th>Órgão</th><th>Válida até</th><th>Pedir renovação até</th>' +
        '<th>Condicionantes</th><th>Situação</th></tr></thead><tbody>';
      ls.forEach(function (l) {
        var n = D.listar('condicionantes', { licencaId: l.id }).length;
        html += '<tr><td><a href="#/licenca/' + esc(l.id) + '">' + esc(l.numero) + '</a><br><small class="discreto">' + esc(l.tipo) + '</small></td>' +
          '<td>' + esc(l.orgao) + '</td><td>' + R.formatarData(l.validade) + '</td><td>' + R.formatarData(R.prazoRenovacao(l)) + '</td>' +
          '<td>' + n + '</td><td>' + selo(R.situacaoLicenca(l, null, janela())) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</section>';
    area.innerHTML = html;
    doc.getElementById('editar').onclick = function () { formEmpreendimento(e); };
    doc.getElementById('nova-licenca').onclick = function () { formLicenca(id); };
    doc.getElementById('excluir').onclick = function () {
      confirmar('Excluir "' + e.nome + '" apaga também todas as licenças e condicionantes dele.', function () {
        D.excluir('empreendimentos', id); location.hash = '#/empreendimentos';
      });
    };
  }

  function telaLicenca(area, id) {
    var l = D.obter('licencas', id);
    if (!l) { area.innerHTML = '<p>Licença não encontrada. <a href="#/empreendimentos">Voltar</a></p>'; return; }
    var e = D.obter('empreendimentos', l.empreendimentoId) || {};
    var conds = D.listar('condicionantes', { licencaId: id })
      .sort(function (a, b) { return String(a.item || '').localeCompare(String(b.item || ''), 'pt', { numeric: true }); })
      .map(function (c) { return { cond: c, licenca: l, empreendimento: e, situacao: R.situacaoCondicionante(c, null, janela()) }; });
    var entregas = [];
    conds.forEach(function (x) {
      (x.cond.entregas || []).forEach(function (en) { entregas.push({ cond: x.cond, en: en }); });
    });
    entregas.sort(function (a, b) { return b.en.dataEntrega.localeCompare(a.en.dataEntrega); });

    var html = '<p class="trilha"><a href="#/empreendimentos">Empreendimentos</a> › <a href="#/empreendimento/' + esc(e.id) + '">' +
      esc(e.nome) + '</a> › ' + esc(l.numero) + '</p>' +
      '<div class="titulo-acoes"><h1>' + esc(l.numero) + ' ' + selo(R.situacaoLicenca(l, null, janela())) + '</h1><div>' +
      '<button class="botao secundario" id="editar">Editar</button> <button class="botao perigo" id="excluir">Excluir</button></div></div>' +
      '<section class="cartao"><dl class="ficha">' +
      '<dt>Tipo</dt><dd>' + esc(l.tipo) + '</dd>' +
      '<dt>Órgão</dt><dd>' + esc(l.orgao) + '</dd>' +
      '<dt>Processo</dt><dd>' + esc(l.processo || '—') + '</dd>' +
      '<dt>Emitida em</dt><dd>' + R.formatarData(l.emissao) + '</dd>' +
      '<dt>Válida até</dt><dd>' + R.formatarData(l.validade) + (l.validade ? ' (' + textoDias(l.validade) + ')' : '') + '</dd>' +
      '<dt>Pedir renovação até</dt><dd>' + R.formatarData(R.prazoRenovacao(l)) + '</dd>' +
      (l.renovacaoProtocoladaEm ? '<dt>Renovação protocolada em</dt><dd>' + R.formatarData(l.renovacaoProtocoladaEm) + '</dd>' : '') +
      (l.observacoes ? '<dt>Observações</dt><dd>' + esc(l.observacoes) + '</dd>' : '') +
      '</dl></section>' +
      '<section class="cartao"><div class="titulo-acoes"><h2>Condicionantes</h2><button class="botao" id="nova-cond">+ Nova condicionante</button></div>' +
      tabelaCondicionantes(conds, false) + '</section>';

    html += '<section class="cartao"><h2>Histórico de entregas</h2>';
    if (!entregas.length) {
      html += '<p class="vazio">Nenhuma entrega registrada ainda.</p>';
    } else {
      html += '<div class="tabela-rolagem"><table><thead><tr><th>Entregue em</th><th>Condicionante</th><th>Prazo era</th><th>Protocolo</th><th>Observação</th></tr></thead><tbody>';
      entregas.forEach(function (x) {
        var atraso = x.en.prazo && x.en.dataEntrega > x.en.prazo;
        html += '<tr><td>' + R.formatarData(x.en.dataEntrega) + (atraso ? ' ' + selo('vencido').replace('Vencido', 'Com atraso') : '') + '</td>' +
          '<td>' + esc((x.cond.item ? x.cond.item + ' - ' : '') + x.cond.descricao) + '</td>' +
          '<td>' + R.formatarData(x.en.prazo) + '</td><td>' + esc(x.en.protocolo) + '</td><td>' + esc(x.en.observacao) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</section>';

    area.innerHTML = html;
    ligarBotoesCondicionantes(area);
    doc.getElementById('editar').onclick = function () { formLicenca(l.empreendimentoId, l); };
    doc.getElementById('nova-cond').onclick = function () { formCondicionante(id); };
    doc.getElementById('excluir').onclick = function () {
      confirmar('Excluir a licença "' + l.numero + '" apaga também as condicionantes dela.', function () {
        D.excluir('licencas', id); location.hash = '#/empreendimento/' + l.empreendimentoId;
      });
    };
  }

  function telaCondicionantes(area) {
    var filtros = JSON.parse(sessionStorage.getItem('tatu:filtros') || '{}');
    var todas = condicionantesCompletas();
    var responsaveis = [];
    todas.forEach(function (x) { if (x.cond.responsavel && responsaveis.indexOf(x.cond.responsavel) < 0) responsaveis.push(x.cond.responsavel); });
    responsaveis.sort();
    var lista = todas.filter(function (x) {
      return (!filtros.situacao || x.situacao === filtros.situacao) &&
        (!filtros.empreendimento || x.empreendimento.id === filtros.empreendimento) &&
        (!filtros.responsavel || x.cond.responsavel === filtros.responsavel);
    }).sort(function (a, b) { return porData('proximoPrazo')(a.cond, b.cond); });

    var situacoes = ['vencido', 'vencendo', 'em_dia', 'permanente', 'concluida', 'nao_aplicavel', 'sem_prazo']
      .map(function (s) { return { valor: s, rotulo: ROTULOS[s] }; });
    var emps = D.listar('empreendimentos').map(function (e) { return { valor: e.id, rotulo: e.nome }; });

    area.innerHTML = '<h1>Todas as condicionantes</h1>' +
      '<div class="filtros">' +
      '<label>Situação <select data-filtro="situacao"><option value="">Todas</option>' + opcoes(situacoes, filtros.situacao) + '</select></label>' +
      '<label>Empreendimento <select data-filtro="empreendimento"><option value="">Todos</option>' + opcoes(emps, filtros.empreendimento) + '</select></label>' +
      '<label>Responsável <select data-filtro="responsavel"><option value="">Todos</option>' + opcoes(responsaveis, filtros.responsavel) + '</select></label>' +
      '</div><section class="cartao">' + tabelaCondicionantes(lista, true) + '</section>';
    area.querySelectorAll('[data-filtro]').forEach(function (s) {
      s.onchange = function () {
        filtros[s.dataset.filtro] = s.value;
        sessionStorage.setItem('tatu:filtros', JSON.stringify(filtros));
        desenhar();
      };
    });
    ligarBotoesCondicionantes(area);
  }

  function telaConfiguracoes(area) {
    area.innerHTML = '<h1>Configurações</h1>' +
      '<section class="cartao"><h2>Alertas</h2><form id="form-config" class="linha-form">' +
      '<label>Avisar quando faltarem <input type="number" min="1" max="365" name="janelaAlerta" value="' + janela() + '"> dias ou menos</label>' +
      '<button class="botao">Salvar</button></form></section>' +
      '<section class="cartao"><h2>Cópia de segurança</h2>' +
      '<p>Nesta primeira versão os dados ficam guardados <strong>só neste navegador, neste computador</strong>. ' +
      'Baixe uma cópia de vez em quando, e use-a para levar os dados para outro computador.</p>' +
      '<p><button class="botao" id="baixar">Baixar cópia (arquivo .json)</button> ' +
      '<label class="botao secundario">Restaurar a partir de uma cópia <input type="file" id="restaurar" accept=".json,application/json" hidden></label></p></section>' +
      '<section class="cartao"><h2>Dados de exemplo</h2><p>Adiciona dois empreendimentos fictícios para testar.</p>' +
      '<p><button class="botao secundario" id="exemplo">Carregar dados de exemplo</button> ' +
      '<button class="botao perigo" id="apagar">Apagar todos os dados</button></p></section>';

    doc.getElementById('form-config').onsubmit = function (ev) {
      ev.preventDefault();
      D.salvarConfig({ janelaAlerta: Number(ev.target.janelaAlerta.value) || R.JANELA_ALERTA_PADRAO });
      avisar('Configuração salva.');
    };
    doc.getElementById('baixar').onclick = function () {
      var blob = new Blob([D.exportar()], { type: 'application/json' });
      var a = doc.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'tatu-copia-' + R.hojeTexto() + '.json';
      a.click();
      URL.revokeObjectURL(a.href);
    };
    doc.getElementById('restaurar').onchange = function (ev) {
      var arq = ev.target.files[0];
      if (!arq) return;
      arq.text().then(function (t) {
        try { D.importar(t); avisar('Cópia restaurada.'); desenhar(); } catch (e) { avisar('Não foi possível ler o arquivo: ' + e.message); }
      });
    };
    doc.getElementById('exemplo').onclick = function () { raiz.TatuExemplo.carregar(); avisar('Dados de exemplo carregados.'); };
    doc.getElementById('apagar').onclick = function () {
      confirmar('Isso apaga todos os empreendimentos, licenças e condicionantes deste navegador. Baixe uma cópia antes, se quiser guardar.', function () {
        D.apagarTudo();
      });
    };
  }

  function avisar(texto) {
    var el = doc.getElementById('aviso');
    el.textContent = texto;
    el.hidden = false;
    clearTimeout(avisar.t);
    avisar.t = setTimeout(function () { el.hidden = true; }, 3000);
  }

  // ---------- Navegação ----------

  function atualizarListas() {
    var orgaos = {}, resp = {};
    D.listar('licencas').forEach(function (l) { if (l.orgao) orgaos[l.orgao] = 1; });
    D.listar('condicionantes').forEach(function (c) { if (c.responsavel) resp[c.responsavel] = 1; });
    doc.getElementById('lista-orgaos').innerHTML = opcoes(Object.keys(orgaos));
    doc.getElementById('lista-responsaveis').innerHTML = opcoes(Object.keys(resp));
  }

  var telas = {
    painel: telaPainel, empreendimentos: telaEmpreendimentos, empreendimento: telaEmpreendimento,
    licenca: telaLicenca, condicionantes: telaCondicionantes, configuracoes: telaConfiguracoes
  };
  var menuDe = { empreendimento: 'empreendimentos', licenca: 'empreendimentos' };

  /** Permite que outros módulos (ex.: Financeiro) acrescentem telas. */
  function registrarTela(nome, funcao, itemDoMenu) {
    telas[nome] = funcao;
    if (itemDoMenu) menuDe[nome] = itemDoMenu;
  }

  function desenhar() {
    var partes = (location.hash || '#/painel').replace(/^#\//, '').split('/');
    var area = doc.getElementById('conteudo');
    var tela = telas[partes[0]] || telaPainel;
    var menu = menuDe[partes[0]] || partes[0] || 'painel';
    doc.querySelectorAll('nav a').forEach(function (a) {
      a.classList.toggle('ativo', a.getAttribute('href') === '#/' + menu);
    });
    atualizarListas();
    tela(area, partes[1]);
  }

  raiz.TatuApp = {
    esc: esc, opcoes: opcoes, abrirFormulario: abrirFormulario, confirmar: confirmar, avisar: avisar,
    desenhar: desenhar, registrarTela: registrarTela
  };

  raiz.addEventListener('hashchange', function () { desenhar(); raiz.scrollTo(0, 0); });
  raiz.addEventListener('DOMContentLoaded', desenhar);
})(this);
