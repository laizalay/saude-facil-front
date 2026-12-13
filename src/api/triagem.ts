// Pré-triagem com IA. Arquivo novo: não mexe em servicos.ts nem em tipos.ts.
// Usa o mesmo ponto de comunicação (requisicao), então o token da sessão e o
// tratamento de erros são os mesmos das outras telas.
// Rota da API: POST /triagens (perfil PACIENTE). Detalhes em docs/IA-TRIAGEM.md
// do repositório saude-palma-mao-api.

import { requisicao } from './http'

export type NivelAlerta = 'BAIXO' | 'ATENCAO' | 'URGENTE'

export interface RecomendacaoTriagem {
  idEspecialidade: number
  nome: string
  ordem: number
  motivo: string
}

export interface ForaDoApp {
  nome: string
  motivo: string
  disponivelNoApp: false
  orientacao: string
}

export interface RespostaTriagem {
  idTriagem: number
  status: 'EM_ANDAMENTO' | 'CONCLUIDA'
  resposta: string
  finalizada: boolean
  alerta: NivelAlerta
  origem: 'GEMINI' | 'ANTHROPIC' | 'REGRAS'
  recomendacoes: RecomendacaoTriagem[]
  foraDoApp: ForaDoApp | null
  aviso: string
}

export const triagens = {
  /** Primeira mensagem: sem idTriagem. Nas seguintes, envie o idTriagem recebido. */
  enviar: (mensagem: string, idTriagem?: number) =>
    requisicao<RespostaTriagem>('POST', '/triagens', {
      corpo: idTriagem ? { mensagem, idTriagem } : { mensagem },
    }),
}

// A API aceita até 1000 caracteres por mensagem.
export const TAMANHO_MAXIMO_MENSAGEM = 1000
