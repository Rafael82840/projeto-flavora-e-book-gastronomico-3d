/** Abertura: escolha de som, filme de 8 segundos e entrada no aplicativo. */
import { useCallback, useEffect, useState } from 'react';
import { audio } from '../../audio/audio';
import { useCalm, useCinema, useStage, useStageEvent } from '../../hooks/system';
import { stage } from '../../scenes/stage';
import { act } from '../../store/store';
import { Emblem, Wordmark } from '../ui';

export function Intro({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<'porta' | 'filme' | 'fim'>('porta'), cine = useCinema(), calm = useCalm(), film = cine && !calm;
  useStage(film && phase !== 'porta' ? { kind: 'intro' } : null, 'dourado');
  // Baixa o motor enquanto a pessoa lê as opções.
  useEffect(() => { if (film) void import('../../scenes/engine'); }, [film]);
  const leave = useCallback(() => { audio.sfx('pagina'); onDone(); }, [onDone]);
  const begin = (sound: boolean) => { act.pref({ sound }); if (sound) void audio.unlock(true); if (film) setPhase('filme'); else setPhase('fim'); };
  useStageEvent('intro:beat', (b) => { if (b === 'fim') setPhase('fim'); else audio.sfx(b); });
  // Se o motor não responder, a entrada continua disponível.
  useEffect(() => { if (phase !== 'filme') return; const t = setTimeout(() => setPhase('fim'), 20000); return () => clearTimeout(t); }, [phase]);
  useEffect(() => { if (!cine && phase === 'filme') setPhase('fim'); }, [cine, phase]);
  const three = film && phase !== 'porta';
  return <main className={`intro ${phase} ${three ? 'three' : ''}`}>
    {!three && <div className="intro-logo"><Emblem size={84} /><Wordmark draw /><p className="slogan">Descubra o sabor do que você tem.</p></div>}
    {three && <h1 className="sr">FLAVORA</h1>}
    {phase === 'porta' && <div className="intro-actions"><button type="button" className="btn solid big" onClick={() => begin(true)} data-sfx="none" autoFocus>Começar com som</button><button type="button" className="btn ghost big" onClick={() => begin(false)} data-sfx="none">Começar sem som</button><button type="button" className="btn text" onClick={leave}>Pular introdução</button></div>}
    {phase === 'filme' && <button type="button" className="btn text skip" onClick={() => { stage.command({ do: 'skip' }); setPhase('fim'); }}>Pular introdução</button>}
    {phase === 'fim' && three && <p className="slogan">Descubra o sabor do que você tem.</p>}
    {phase === 'fim' && <div className="intro-end"><button type="button" className="btn solid big" onClick={leave} data-sfx="none" autoFocus>Começar experiência</button></div>}
  </main>;
}
