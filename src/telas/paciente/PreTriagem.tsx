import { useEffect, useRef, useState, type FormEvent } from 'react'
import { mensagemDeErro } from '@/api/erros'
import { TAMANHO_MAXIMO_MENSAGEM, triagens, type RespostaTriagem } from '@/api/triagem'
import { Icone } from '@/componentes/Icone'
import { Aviso, Botao, BotaoLink, Cabecalho } from '@/componentes/ui'

// Pré-triagem por conversa. A pessoa descreve o que sente, a IA da API faz
// poucas perguntas e, no fim, indica a especialidade. É só uma orientação
// inicial: quem avalia o caso é o médico. Em sinal de alerta, a API encerra a
// conversa na hora e manda ligar para o 192 (SAMU).

interface Mensagem {
  autor: 'paciente' | 'assistente'
  texto: string
}

const ABERTURA: Mensagem = {
  autor: 'assistente',
  texto: 'Olá! Eu ajudo a escolher qual médico procurar. Conte com suas palavras o que você está sentindo.',
}

export function PreTriagem() {
  const [mensagens, setMensagens] = useState<Mensagem[]>([ABERTURA])
  const [texto, setTexto] = useState('')
  const [idTriagem, setIdTriagem] = useState<number | undefined>()
  const [resultado, setResultado] = useState<RespostaTriagem | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const fim = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLTextAreaElement>(null)

  const encerrada = resultado?.finalizada === true

  // Mantém a última mensagem à vista.
  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [mensagens, enviando, resultado])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const mensagem = texto.trim()
    if (!mensagem || enviando || encerrada) return
    setErro(null)
    setEnviando(true)
    setMensagens((m) => [...m, { autor: 'paciente', texto: mensagem }])
    setTexto('')
    try {
      const r = await triagens.enviar(mensagem, idTriagem)
      setIdTriagem(r.idTriagem)
      setResultado(r)
      setMensagens((m) => [...m, { autor: 'assistente', texto: r.resposta }])
    } catch (e) {
      // Devolve o texto ao campo para a pessoa não ter que digitar de novo.
      setMensagens((m) => m.slice(0, -1))
      setTexto(mensagem)
      setErro(mensagemDeErro(e))
    } finally {
      setEnviando(false)
      campo.current?.focus()
    }
  }

  function recomecar() {
    setMensagens([ABERTURA])
    setTexto('')
    setIdTriagem(undefined)
    setResultado(null)
    setErro(null)
  }

  const urgente = resultado?.alerta === 'URGENTE'

  return (
    <>
      <Cabecalho titulo="Conversar sobre o que sinto" voltar={{ para: '/inicio', texto: 'Início' }}
        subtitulo="Conte o que está sentindo e indicamos qual especialidade procurar." />

      <Aviso tipo="erro" titulo="É uma emergência?" className="mb-4">
        Dor forte no peito, falta de ar, fraqueza de um lado do corpo ou desmaio: não espere consulta.
        Ligue <a href="tel:192" className="font-bold underline underline-offset-4">192 (SAMU)</a> ou vá a uma emergência.
      </Aviso>

      <section aria-label="Conversa" className="rounded-2xl border border-linha bg-white p-3 sm:p-4">
        <ol aria-live="polite" className="flex max-h-[28rem] min-h-[12rem] flex-col gap-3 overflow-y-auto p-1">
          {mensagens.map((m, i) => (
            <li key={i} className={m.autor === 'paciente' ? 'flex justify-end' : 'flex justify-start'}>
              <p className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 ${m.autor === 'paciente'
                ? 'bg-azul text-white'
                : 'bg-azul-claro text-azul-escuro'}`}>
                <span className="sr-only">{m.autor === 'paciente' ? 'Você: ' : 'Assistente: '}</span>
                {m.texto}
              </p>
            </li>
          ))}
          {enviando && (
            <li className="flex justify-start" role="status">
              <p className="rounded-2xl bg-azul-claro px-4 py-3 text-tinta-suave">Pensando…</p>
            </li>
          )}
          <div ref={fim} />
        </ol>

        {!encerrada && (
          <form onSubmit={enviar} className="mt-3 flex flex-col gap-2 border-t border-linha pt-3">
            <label htmlFor="mensagem-triagem" className="font-bold">Sua mensagem</label>
            <textarea id="mensagem-triagem" ref={campo} className="campo min-h-[5rem]" rows={3}
              maxLength={TAMANHO_MAXIMO_MENSAGEM} value={texto} disabled={enviando}
              placeholder="Exemplo: estou com dor no joelho há três dias"
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }} />
            {erro && <Aviso tipo="erro">{erro}</Aviso>}
            <Botao type="submit" icone="avancar" carregando={enviando} disabled={!texto.trim()} largo>Enviar</Botao>
          </form>
        )}
      </section>

      {encerrada && resultado && (
        <section aria-live="polite" className="mt-6 flex flex-col gap-4">
          {urgente ? (
            <Aviso tipo="erro" titulo="Procure atendimento agora">
              Ligue <a href="tel:192" className="font-bold underline underline-offset-4">192 (SAMU)</a> ou
              vá à emergência mais próxima. Não espere uma consulta marcada.
            </Aviso>
          ) : (
            <>
              {resultado.alerta === 'ATENCAO' && (
                <Aviso tipo="alerta" titulo="Fique atento">
                  Se piorar, procure atendimento sem esperar a consulta.
                </Aviso>
              )}

              {resultado.recomendacoes.length > 0 && (
                <div className="overflow-hidden rounded-2xl border-2 border-azul bg-white">
                  <div className="sobre-escuro bg-azul p-5 text-white">
                    <p className="text-white/85">Sugestão de especialidade</p>
                    <h2 className="font-titulo text-[1.6rem] font-black">Quem pode ajudar</h2>
                  </div>
                  <ul className="divide-y divide-linha">
                    {resultado.recomendacoes.map((r) => (
                      <li key={r.idEspecialidade} className="flex flex-col gap-3 p-5">
                        <div>
                          <p className="font-titulo text-[1.3rem] font-extrabold">{r.nome}</p>
                          {r.motivo && <p className="text-tinta-suave">{r.motivo}</p>}
                        </div>
                        <BotaoLink para={`/agendar?especialidade=${r.idEspecialidade}`} icone="calendarioMais">
                          Marcar com {r.nome}
                        </BotaoLink>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {resultado.foraDoApp && (
                <Aviso tipo="info" titulo={`${resultado.foraDoApp.nome} não está no aplicativo no momento`}>
                  {resultado.foraDoApp.orientacao || resultado.foraDoApp.motivo}
                </Aviso>
              )}
            </>
          )}

          <p className="flex items-start gap-2 rounded-xl bg-sol-fundo p-3 text-aviso">
            <Icone nome="info" className="mt-0.5" />
            {resultado.aviso || 'É só uma orientação inicial, não é diagnóstico. Quem avalia o seu caso é o médico, na consulta.'}
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Botao variante="secundario" icone="recarregar" onClick={recomecar}>Começar outra conversa</Botao>
            <BotaoLink para="/agendar" variante="secundario">Escolher a especialidade sozinho</BotaoLink>
          </div>
        </section>
      )}
    </>
  )
}
