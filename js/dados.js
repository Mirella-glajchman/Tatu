/*
 * TATU - Onde os dados ficam guardados.
 *
 * Nesta primeira versão, tudo fica salvo no próprio navegador (localStorage).
 * Toda a tela usa só as funções abaixo, então para trocar por um servidor
 * (ou pela plataforma Urbiverso) basta reescrever este arquivo.
 */
(function (raiz) {
  'use strict';

  var CHAVE = 'tatu:dados:v1';
  var COLECOES = ['empreendimentos', 'licencas', 'condicionantes', 'contratos', 'medicoes', 'despesas', 'compensacoes'];

  function vazio() {
    return { versao: 1, config: {}, empreendimentos: [], licencas: [], condicionantes: [], contratos: [], medicoes: [], despesas: [], compensacoes: [] };
  }

  function carregar() {
    try {
      var texto = raiz.localStorage.getItem(CHAVE);
      if (!texto) return vazio();
      var d = JSON.parse(texto);
      COLECOES.forEach(function (c) { d[c] = d[c] || []; });
      d.config = d.config || {};
      return d;
    } catch (e) {
      console.error('TATU: não foi possível ler os dados salvos', e);
      return vazio();
    }
  }

  var estado = carregar();

  function gravar() {
    try {
      raiz.localStorage.setItem(CHAVE, JSON.stringify(estado));
    } catch (e) {
      // Sem permissão para guardar (ex.: navegação anônima): os dados ficam só até fechar a página.
      console.warn('TATU: não foi possível salvar no navegador', e);
    }
  }

  function novoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function listar(colecao, filtro) {
    var itens = estado[colecao].slice();
    if (filtro) {
      itens = itens.filter(function (item) {
        return Object.keys(filtro).every(function (k) { return item[k] === filtro[k]; });
      });
    }
    return itens;
  }

  function obter(colecao, id) {
    return estado[colecao].find(function (i) { return i.id === id; }) || null;
  }

  function salvar(colecao, item) {
    var agora = new Date().toISOString();
    if (item.id) {
      var i = estado[colecao].findIndex(function (x) { return x.id === item.id; });
      if (i >= 0) {
        item.atualizadoEm = agora;
        estado[colecao][i] = item;
        gravar();
        return item;
      }
    }
    item.id = item.id || novoId();
    item.criadoEm = agora;
    estado[colecao].push(item);
    gravar();
    return item;
  }

  /** Exclui o item e tudo o que depende dele (empreendimento -> licenças/contratos -> condicionantes/medições). */
  function excluir(colecao, id) {
    if (colecao === 'empreendimentos') {
      listar('licencas', { empreendimentoId: id }).forEach(function (l) { excluir('licencas', l.id); });
    }
    if (colecao === 'empreendimentos') {
      listar('contratos', { empreendimentoId: id }).forEach(function (c) { excluir('contratos', c.id); });
      listar('compensacoes', { empreendimentoId: id }).forEach(function (c) { excluir('compensacoes', c.id); });
      estado.despesas = estado.despesas.filter(function (d) { return d.empreendimentoId !== id; });
    }
    if (colecao === 'compensacoes') {
      estado.despesas = estado.despesas.filter(function (d) { return d.compensacaoId !== id; });
    }
    if (colecao === 'contratos') {
      estado.medicoes = estado.medicoes.filter(function (m) { return m.contratoId !== id; });
    }
    if (colecao === 'licencas' || colecao === 'condicionantes') {
      var campo = colecao === 'licencas' ? 'licencaId' : 'condicionanteId';
      ['contratos', 'despesas', 'compensacoes'].forEach(function (col) {
        estado[col].forEach(function (c) { if (c[campo] === id) c[campo] = ''; });
      });
    }
    if (colecao === 'licencas') {
      estado.condicionantes = estado.condicionantes.filter(function (c) { return c.licencaId !== id; });
    }
    estado[colecao] = estado[colecao].filter(function (x) { return x.id !== id; });
    gravar();
  }

  /** Salva vários itens de uma vez (usado na importação de planilhas). */
  function salvarVarios(colecao, itens) {
    var agora = new Date().toISOString();
    itens.forEach(function (item) {
      item.id = item.id || novoId();
      item.criadoEm = agora;
      estado[colecao].push(item);
    });
    gravar();
    return itens.length;
  }

  function config() {
    return estado.config;
  }

  function salvarConfig(novaConfig) {
    estado.config = Object.assign({}, estado.config, novaConfig);
    gravar();
  }

  function exportar() {
    return JSON.stringify(estado, null, 2);
  }

  function importar(texto) {
    var d = JSON.parse(texto);
    if (!d || !Array.isArray(d.empreendimentos)) {
      throw new Error('Arquivo não parece ser um backup do TATU.');
    }
    COLECOES.forEach(function (c) { d[c] = d[c] || []; });
    d.config = d.config || {};
    estado = d;
    gravar();
  }

  function apagarTudo() {
    estado = vazio();
    gravar();
  }

  function estaVazio() {
    return COLECOES.every(function (c) { return estado[c].length === 0; });
  }

  raiz.TatuDados = {
    listar: listar,
    obter: obter,
    salvar: salvar,
    salvarVarios: salvarVarios,
    excluir: excluir,
    config: config,
    salvarConfig: salvarConfig,
    exportar: exportar,
    importar: importar,
    apagarTudo: apagarTudo,
    estaVazio: estaVazio
  };
})(this);
