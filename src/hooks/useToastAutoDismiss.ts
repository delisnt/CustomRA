import { useEffect } from "react";
import { useStore } from "../store/store";

/**
 * Tiene un solo timer, legato al toast in testa alla coda.
 *
 * Prima ogni evento armava un proprio setTimeout che faceva pop() sulla testa:
 * con due toast ravvicinati il secondo timer sfrattava il primo (mostrato per
 * pochi istanti) e il primo restava a schermo senza nessun timer che lo
 * chiudesse. Legando il timer all'id in testa, ogni toast resta visibile
 * esattamente per `durationMs`.
 */
export function useToastAutoDismiss() {
  const headId = useStore((state) => state.queue[0]?.toastId);
  const durationMs = useStore((state) => state.settings.durationMs);
  const pop = useStore((state) => state.pop);

  useEffect(() => {
    if (!headId) return;
    const timer = setTimeout(() => pop(), durationMs);
    return () => clearTimeout(timer);
  }, [headId, durationMs, pop]);
}
