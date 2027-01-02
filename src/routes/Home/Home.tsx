import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import type { QueueEntry } from "@/services/dictionaries/api";
import QuickTranslate from "./QuickTranslate";
import ReviewSession, { SessionItem } from "../Learn/ReviewSession";

type DueCard = { cardId: number; status: string };
type DictSummary = {
  id: number;
  title: string;
  total: number;
  tracked: number;
  due: number;
  overdue: number;
};

const button =
  "min-h-11 cursor-pointer rounded-xl border px-4 text-sm text-cyan-50 transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-cyan-300/60 disabled:cursor-default disabled:opacity-40";
const primary = `${button} border-cyan-400/60 bg-cyan-400/20 hover:bg-cyan-400/30`;
const danger = `${button} border-red-400/40 bg-red-500/10 text-red-200 hover:bg-red-500/20`;

const GROUPS = [
  { status: "overdue", label: "overdue", colour: "bg-red-500" },
  { status: "soon", label: "due today", colour: "bg-yellow-300" },
  { status: "new", label: "new", colour: "bg-green-400" },
];

const isOverdue = (item: { status: string }) => item.status === "overdue";

export default function Home({ visible }: { visible: boolean }) {
  const [queue, setQueue] = useState<SessionItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const queryClient = useQueryClient();

  const cards = useQuery({
    queryKey: ["home", "cards-due"],
    queryFn: () => invoke<DueCard[]>("cards_due"),
    refetchInterval: 60_000,
  });
  const summary = useQuery({
    queryKey: ["home", "dict-summary"],
    queryFn: () => invoke<DictSummary[]>("dict_summary"),
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (visible && !queue) queryClient.invalidateQueries({ queryKey: ["home"] });
  }, [visible, queue, queryClient]);

  const due = cards.data ?? [];
  const overdue = due.filter(isOverdue);
  const count = (status: string) => due.filter((c) => c.status === status).length;

  const startDictionary = async (dictionaryId: number) => {
    setFailed(false);
    try {
      const words = await invoke<QueueEntry[]>("dict_due", { dictionaryId });
      if (words.length) setQueue(words);
      else queryClient.invalidateQueries({ queryKey: ["home"] });
    } catch {
      setFailed(true);
    }
  };

  return (
    <div
      className={`flex flex-col ${visible ? "relative min-h-0 flex-1" : "invisible absolute inset-0"}`}
    >
      {queue && <ReviewSession items={queue} onClose={() => setQueue(null)} />}

      <div
        className={`flex flex-col gap-4 overflow-y-scroll scroll-glass px-4 pb-4 pt-1 ${
          queue ? "invisible absolute inset-0" : "min-h-0 flex-1"
        }`}
      >
        <QuickTranslate />

        <div className="border border-white/30"></div>

        {(failed || cards.isError || summary.isError) && (
          <p role="alert" className="text-sm text-red-200">Couldn't load your reviews.</p>
        )}

        {cards.data && (
          <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/4 p-5">
            {due.length === 0 ? (
              <p className="text-center text-sm text-white/60">All caught up.</p>
            ) : (
              <>
                <p className="text-white/50">
                  <span className="mr-2 text-4xl font-semibold text-white">{due.length}</span>
                  {due.length === 1 ? "card" : "cards"} to review
                </p>
                <div className="flex h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
                  {GROUPS.map((g) => (
                    <div
                      key={g.status}
                      className={g.colour}
                      style={{ width: `${(count(g.status) / due.length) * 100}%` }}
                    />
                  ))}
                </div>
                <ul className="flex flex-wrap gap-4 text-xs text-white/50">
                  {GROUPS.map((g) => (
                    <li key={g.status} className="flex items-center gap-1.5">
                      <span className={`size-2 rounded-full ${g.colour}`} aria-hidden />
                      {count(g.status)} {g.label}
                    </li>
                  ))}
                </ul>
                <button type="button" className={`${primary} text-base`} onClick={() => setQueue(due)}>
                  Start review
                </button>
                {overdue.length > 0 && overdue.length < due.length && (
                  <button type="button" className={danger} onClick={() => setQueue(overdue)}>
                    Only the {overdue.length} overdue
                  </button>
                )}
              </>
            )}
          </section>
        )}

        {!!summary.data?.length && (
          <section className="flex flex-col gap-2">
            <h2 className="text-xs text-white/50">By dictionary</h2>
            {summary.data.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`${button} flex items-center justify-between gap-3 border-white/10 bg-white/4 hover:bg-white/8`}
                disabled={d.due === 0}
                onClick={() => startDictionary(d.id)}
              >
                <span className="text-xs">{d.title}</span>
                <span className="text-xs text-white/50">
                  {d.due === 0 ? "Nothing due" : `${d.due} due`}
                  {d.overdue > 0 && ` · ${d.overdue} overdue`}
                  {d.due > 0 && " ›"}
                </span>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}