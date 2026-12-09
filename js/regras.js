/*
 * TATU - Regras de negócio (datas, prazos e situação).
 *
 * Este arquivo não depende da tela nem do lugar onde os dados ficam guardados.
 * Ele funciona no navegador (fica em window.TatuRegras) e no Node (para os testes).
 */
(function (raiz) {
  'use strict';

  var DIA_MS = 24 * 60 * 60 * 1000;

  // Quantos meses cada periodicidade avança a cada entrega.
  var PERIODICIDADES = {
    unica: { rotulo: 'Única (entrega só uma vez)', meses: 0 },
    mensal: { rotulo: 'Mensal', meses: 1 },
    bimestral: { rotulo: 'Bimestral', meses: 2 },
    trimestral: { rotulo: 'Trimestral', meses: 3 },
    semestral: { rotulo: 'Semestral', meses: 6 },
    anual: { rotulo: 'Anual', meses: 12 },
    bienal: { rotulo: 'A cada 2 anos', meses: 24 },
    permanente: { rotulo: 'Permanente (sem prazo de entrega)', meses: null }
  };

  var TIPOS_LICENCA = [
    'LP - Licença Prévia',
    'LI - Licença de Instalação',
    'LO - Licença de Operação',
    'LAS - Licença Ambiental Simplificada',
    'LAU - Licença Ambiental Única',
    'LAC - Licença por Adesão e Compromisso',
    'Outorga de uso de recursos hídricos',
    'Autorização de supressão de vegetação',
    'Autorização de manejo de fauna',
    'Dispensa de licenciamento',
    'Outro'
  ];

  // Antecedência padrão (em dias) para pedir a renovação de uma licença.
  // 120 dias: prazo da LC 140/2011, art. 14, §4º e da Resolução CONAMA 237/97, art. 18, §4º.
  var ANTECEDENCIA_RENOVACAO_PADRAO = 120;

  // A partir de quantos dias antes do prazo algo passa a aparecer como "vencendo".
  var JANELA_ALERTA_PADRAO = 30;

  /** Converte 'AAAA-MM-DD' em Date (meia-noite, horário local). */
  function lerData(texto) {
    if (!texto) return null;
    var p = String(texto).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }

  /** Converte Date em 'AAAA-MM-DD'. */
  function escreverData(data) {
    if (!data) return '';
    var m = String(data.getMonth() + 1).padStart(2, '0');
    var d = String(data.getDate()).padStart(2, '0');
    return data.getFullYear() + '-' + m + '-' + d;
  }

  /** Mostra 'AAAA-MM-DD' como 'DD/MM/AAAA'. */
  function formatarData(texto) {
    var d = lerData(texto);
    if (!d) return '—';
    return String(d.getDate()).padStart(2, '0') + '/' +
      String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }

  function hojeTexto() {
    return escreverData(new Date());
  }

  /** Dias entre hoje e a data (negativo = já passou). */
  function diasAte(texto, hoje) {
    var alvo = lerData(texto);
    var base = lerData(hoje || hojeTexto());
    if (!alvo || !base) return null;
    return Math.round((alvo.getTime() - base.getTime()) / DIA_MS);
  }

  function somarDias(texto, dias) {
    var d = lerData(texto);
    if (!d) return '';
    d.setDate(d.getDate() + dias);
    return escreverData(d);
  }

  /** Soma meses sem "pular" o mês (ex.: 31/01 + 1 mês = 28 ou 29/02). */
  function somarMeses(texto, meses) {
    var d = lerData(texto);
    if (!d) return '';
    var dia = d.getDate();
    var alvo = new Date(d.getFullYear(), d.getMonth() + meses, 1);
    var ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
    alvo.setDate(Math.min(dia, ultimoDia));
    return escreverData(alvo);
  }

  /**
   * Classifica um prazo:
   *  'vencido'  -> a data já passou
   *  'vencendo' -> faltam até `janela` dias
   *  'em_dia'   -> faltam mais de `janela` dias
   *  'sem_prazo'
   */
  function situacaoPrazo(prazo, hoje, janela) {
    var dias = diasAte(prazo, hoje);
    if (dias === null) return 'sem_prazo';
    if (dias < 0) return 'vencido';
    if (dias <= (janela == null ? JANELA_ALERTA_PADRAO : janela)) return 'vencendo';
    return 'em_dia';
  }

  /** Data limite para protocolar a renovação da licença. */
  function prazoRenovacao(licenca) {
    if (!licenca || !licenca.validade) return '';
    var antecedencia = Number(licenca.antecedenciaRenovacao);
    if (isNaN(antecedencia) || licenca.antecedenciaRenovacao === '' || licenca.antecedenciaRenovacao == null) {
      antecedencia = ANTECEDENCIA_RENOVACAO_PADRAO;
    }
    return somarDias(licenca.validade, -antecedencia);
  }

  /**
   * Situação da licença:
   *  'renovacao_protocolada' -> renovação pedida no prazo (fica válida até o órgão decidir)
   *  'vencida'               -> validade já passou
   *  'renovar'               -> já passou (ou está perto) do prazo para pedir renovação
   *  'vigente'
   *  'sem_validade'
   */
  function situacaoLicenca(licenca, hoje, janela) {
    if (!licenca.validade) return 'sem_validade';
    if (licenca.renovacaoProtocoladaEm) return 'renovacao_protocolada';
    if (diasAte(licenca.validade, hoje) < 0) return 'vencida';
    var s = situacaoPrazo(prazoRenovacao(licenca), hoje, janela);
    if (s === 'vencido' || s === 'vencendo') return 'renovar';
    return 'vigente';
  }

  /**
   * Situação de uma condicionante:
   *  'concluida'     -> entrega única já feita
   *  'nao_aplicavel'
   *  'permanente'    -> obrigação contínua, sem data de entrega
   *  'vencida' | 'vencendo' | 'em_dia' | 'sem_prazo'
   */
  function situacaoCondicionante(cond, hoje, janela) {
    if (cond.naoAplicavel) return 'nao_aplicavel';
    if (cond.concluida) return 'concluida';
    if (cond.periodicidade === 'permanente') return 'permanente';
    return situacaoPrazo(cond.proximoPrazo, hoje, janela);
  }

  /**
   * Registra uma entrega e devolve a condicionante atualizada (não altera a original).
   * Condicionantes periódicas avançam o próximo prazo; as únicas ficam concluídas.
   */
  function registrarEntrega(cond, entrega) {
    var nova = JSON.parse(JSON.stringify(cond));
    nova.entregas = nova.entregas || [];
    nova.entregas.push({
      prazo: cond.proximoPrazo || '',
      dataEntrega: entrega.dataEntrega || hojeTexto(),
      protocolo: entrega.protocolo || '',
      observacao: entrega.observacao || ''
    });
    var per = PERIODICIDADES[cond.periodicidade];
    if (per && per.meses) {
      nova.proximoPrazo = somarMeses(cond.proximoPrazo || entrega.dataEntrega, per.meses);
    } else if (cond.periodicidade !== 'permanente') {
      nova.concluida = true;
    }
    return nova;
  }

  var API = {
    PERIODICIDADES: PERIODICIDADES,
    TIPOS_LICENCA: TIPOS_LICENCA,
    ANTECEDENCIA_RENOVACAO_PADRAO: ANTECEDENCIA_RENOVACAO_PADRAO,
    JANELA_ALERTA_PADRAO: JANELA_ALERTA_PADRAO,
    lerData: lerData,
    escreverData: escreverData,
    formatarData: formatarData,
    hojeTexto: hojeTexto,
    diasAte: diasAte,
    somarDias: somarDias,
    somarMeses: somarMeses,
    situacaoPrazo: situacaoPrazo,
    prazoRenovacao: prazoRenovacao,
    situacaoLicenca: situacaoLicenca,
    situacaoCondicionante: situacaoCondicionante,
    registrarEntrega: registrarEntrega
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else raiz.TatuRegras = API;
})(this);
