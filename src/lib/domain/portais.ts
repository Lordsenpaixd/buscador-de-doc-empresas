import type { Empresa, UF } from "@/lib/types";

/**
 * Links oficiais de emissão (fallback quando não há API pública/chave comercial).
 * Portais estaduais mudam de URL com frequência: mantenha este arquivo como a
 * ÚNICA fonte de verdade e revise-o periodicamente (idealmente via job de
 * health-check que faz HEAD em cada URL).
 */

export const PORTAIS_FEDERAIS = {
  cartaoCnpj: (cnpj: string) =>
    `https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/Cnpjreva_Solicitacao.asp?cnpj=${cnpj}`,
  cndFederal: "https://servicos.receitafederal.gov.br/servico/certidoes/#/home/cnpj",
  crfFgts: "https://consulta-crf.caixa.gov.br/consultacrf/pages/consultaEmpregador.jsf",
  cndt: "https://cndt-certidao.tst.jus.br/inicio.faces",
  sintegra: "http://www.sintegra.gov.br/",
  ccc: "https://dfe-portal.svrs.rs.gov.br/NFE/CCC",
  ceis: "https://portaldatransparencia.gov.br/sancoes/ceis",
  cnep: "https://portaldatransparencia.gov.br/sancoes/cnep",
  /** Certidão consolidada (TCU + CNJ + CEIS + CNEP) — aceita pela maioria dos órgãos. */
  certidaoConsolidadaTcu: "https://certidoes-apf.apps.tcu.gov.br/",
  tcuInidoneos: "https://portal.tcu.gov.br/responsabilizacao-publica/licitantes-inidoneos",
  cnjImprobidade: "https://www.cnj.jus.br/improbidade_adm/consultar_requerido.php",
  cadin: "https://www.gov.br/pt-br/servicos/consultar-o-cadastro-informativo-de-creditos-nao-quitados-do-setor-publico-federal-cadin",
  sicaf: "https://www.gov.br/compras/pt-br/sistemas/conheca-o-compras/sicaf-digital",
} as const;

export const SEFAZ_CND: Record<UF, { url: string; obs?: string }> = {
  AC: { url: "https://sefaznet.ac.gov.br/sefazonline/servlet/hpfsincon" },
  AL: { url: "https://contribuinte.sefaz.al.gov.br/certidao/#/emitir-certidao" },
  AP: { url: "https://www.sefaz.ap.gov.br/" },
  AM: { url: "https://www.sefaz.am.gov.br/" },
  BA: { url: "https://servicos.sefaz.ba.gov.br/sistemas/DSCRE/Modulos/Publico/EmissaoCertidao.aspx" },
  CE: { url: "https://consultapublica.sefaz.ce.gov.br/certidaonegativa/preparar" },
  DF: { url: "https://ww1.receita.fazenda.df.gov.br/cidadao/certidoes/Certidao", obs: "No DF a certidão abrange tributos distritais (estaduais e municipais)." },
  ES: { url: "https://internet.sefaz.es.gov.br/agenciavirtual/area_publica/cnd/emissao.php" },
  GO: { url: "https://www.sefaz.go.gov.br/certidao/emissao/" },
  MA: { url: "https://sistemas1.sefaz.ma.gov.br/certidoes/jsp/emissaoCertidaoNegativa/emissaoCertidaoNegativa.jsf" },
  MT: { url: "https://www.sefaz.mt.gov.br/cnd/certidao/servlet/ServletRotd?origem=60" },
  MS: { url: "https://servicos.efazenda.ms.gov.br/pndfis/home/emissao" },
  MG: { url: "https://www2.fazenda.mg.gov.br/sol/ctrl/SOL/CDT/SERVICO_829?ACAO=INICIAR" },
  PA: { url: "https://app.sefa.pa.gov.br/emissao-certidao/" },
  PB: { url: "https://www.sefaz.pb.gov.br/servirtual/certidoes/emissao-de-certidao" },
  PR: { url: "http://www.cdw.fazenda.pr.gov.br/cdw/emissao/certidaoAutomatica" },
  PE: { url: "https://efisco.sefaz.pe.gov.br/sfi_trb_gcc/PREmitirCertidaoRegularidadeFiscal" },
  PI: { url: "https://webas.sefaz.pi.gov.br/certidaonegativa/" },
  RJ: { url: "https://www4.fazenda.rj.gov.br/certidao-fiscal-web/emitirCertidao.jsf", obs: "No RJ emita também a certidão da Dívida Ativa na PGE-RJ." },
  RN: { url: "https://uvt.set.rn.gov.br/#/services/certidao-negativa/emitir" },
  RS: { url: "https://www.sefaz.rs.gov.br/sat/CertidaoSitFiscalSolic.aspx" },
  RO: { url: "https://portalcontribuinte.sefin.ro.gov.br/" },
  RR: { url: "https://portal.sefaz.rr.gov.br/" },
  SC: { url: "https://sat.sef.sc.gov.br/tax.NET/Sat.CtaCte.Web/SolicitacaoCnd.aspx" },
  SP: {
    url: "https://www10.fazenda.sp.gov.br/CertidaoNegativaDeb/Pages/EmissaoCertidaoNegativa.aspx",
    obs: "Em SP emita também a Certidão de Débitos Inscritos em Dívida Ativa (PGE-SP): https://www.dividaativa.pge.sp.gov.br/sc/pages/crda/emitirCrda.jsf",
  },
  SE: { url: "https://security.sefaz.se.gov.br/SIC/sefazsecurity/CertidaoNegativa/" },
  TO: { url: "https://www.sefaz.to.gov.br/" },
};

/** Certidão de falência e recuperação judicial (Art. 69, II) — distribuidor cível do TJ da sede. */
export const TJ_FALENCIA: Record<UF, string> = {
  AC: "https://esaj.tjac.jus.br/sco/abrirCadastro.do",
  AL: "https://www2.tjal.jus.br/sco/abrirCadastro.do",
  AP: "https://www.tjap.jus.br/portal/",
  AM: "https://consultasaj.tjam.jus.br/sco/abrirCadastro.do",
  BA: "https://www.tjba.jus.br/",
  CE: "https://esaj.tjce.jus.br/sco/abrirCadastro.do",
  DF: "https://cnc.tjdft.jus.br/solicitacao-externa",
  ES: "https://sistemas.tjes.jus.br/certidaonegativa/",
  GO: "https://projudi.tjgo.jus.br/CertidaoNegativaPositivaPublica",
  MA: "https://jurisconsult.tjma.jus.br/",
  MT: "https://certidao.tjmt.jus.br/",
  MS: "https://esaj.tjms.jus.br/sco/abrirCadastro.do",
  MG: "https://rupe.tjmg.jus.br/rupe/justica/publico/certidoes/criarSolicitacaoCertidao.rupe?solicitacaoPublica=true",
  PA: "https://consultas.tjpa.jus.br/certidao/pages/pesquisaGeralCentralCertidao.action",
  PB: "https://app.tjpb.jus.br/certo/",
  PR: "https://portal.tjpr.jus.br/certidao_judicial/",
  PE: "https://www.tjpe.jus.br/certidaoweb/",
  PI: "https://www.tjpi.jus.br/",
  RJ: "https://www3.tjrj.jus.br/certidaoeletronica/",
  RN: "https://esaj.tjrn.jus.br/sco/abrirCadastro.do",
  RS: "https://www.tjrs.jus.br/novo/processos-e-servicos/servicos-processuais/emissao-de-antecedentes-e-certidoes/",
  RO: "https://webapp.tjro.jus.br/certidao/",
  RR: "https://www.tjrr.jus.br/",
  SC: "https://esaj.tjsc.jus.br/sco/abrirCadastro.do",
  SP: "https://esaj.tjsp.jus.br/sco/abrirCadastro.do",
  SE: "https://www.tjse.jus.br/portal/servicos/judiciais/certidoes",
  TO: "https://www.tjto.jus.br/",
};

/**
 * Não existe base nacional de certidões municipais (5.570 municípios).
 * Fallback inteligente: busca parametrizada pelo município/UF da sede.
 */
export function linkCndMunicipal(e: Pick<Empresa, "endereco">): string {
  const q = `certidão negativa de débitos municipais prefeitura ${e.endereco.municipio} ${e.endereco.uf}`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

export function linkInscricaoMunicipal(e: Pick<Empresa, "endereco">): string {
  const q = `consulta inscrição municipal CNPJ prefeitura ${e.endereco.municipio} ${e.endereco.uf}`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}
