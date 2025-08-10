import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/Card";
import { Button } from "./ui/Button";
import { Badge } from "./ui/Badge";
import { Checkbox } from "./ui/Checkbox";
import { Progress } from "./ui/Progress";
import { Separator } from "./ui/Separator";
import { Check, Dumbbell, RefreshCcw, Upload, AlertTriangle } from "lucide-react";

type Exercise = { ejercicio: string; series?: number | string; reps?: string | number; pausa?: string | number; bloque?: string; };
type Plan = Record<string, Record<string, Exercise[]>>;
let PLAN: Plan = {};

const STORAGE_KEY_PROGRESS = "gym-plan-progress-v1";
const STORAGE_KEY_CUSTOM_PLAN = "gym-plan-custom-json";
const keyFor = (week: string, day: string) => `${week}__${day}`;

const SAMPLE_PLAN: Plan = {
  "Semana 1": {
    "Día A": [
      { ejercicio: "Foam Roller", series: 1, reps: "60s", bloque: "Movilidad" },
      { ejercicio: "Sentadillas", series: 4, reps: "12", bloque: "Fuerza" },
      { ejercicio: "Press banca", series: 3, reps: "10", bloque: "Fuerza" },
    ],
    "Día B": [
      { ejercicio: "Peso muerto", series: 4, reps: "8", bloque: "Fuerza" },
      { ejercicio: "Remo con barra", series: 3, reps: "12", bloque: "Fuerza" },
    ],
    "Día C": [
      { ejercicio: "Dominadas asistidas", series: 4, reps: "8-10", bloque: "Fuerza" },
      { ejercicio: "Plancha", series: 3, reps: "45-60s", bloque: "Core" },
    ],
  },
};

function groupByBloque(items: Exercise[]) {
  const map = new Map<string, Exercise[]>();
  for (const ex of items) {
    const b = ex.bloque || "Bloque";
    if (!map.has(b)) map.set(b, []);
    map.get(b)!.push(ex);
  }
  return Array.from(map.entries()).map(([nombre, exercises]) => ({ nombre, exercises }));
}

function validatePlan(p: Plan) {
  const weeks = Object.keys(p);
  console.assert(weeks.length > 0, "[validatePlan] Debe haber al menos 1 semana");
  for (const w of weeks) {
    const days = Object.keys(p[w] || {});
    console.assert(days.length > 0, `[validatePlan] ${w} debe contener al menos 1 día`);
    for (const d of days) {
      const arr = p[w][d];
      console.assert(Array.isArray(arr), `[validatePlan] ${w} -> ${d} debe ser un array`);
      for (const ex of arr) {
        console.assert(!!ex.ejercicio, `[validatePlan] Un ejercicio en ${w}/${d} no tiene nombre`);
      }
    }
  }
}

function useProgressStore() {
  const [completed, setCompleted] = React.useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY_PROGRESS) || "{}"); } catch { return {}; }
  });
  React.useEffect(() => { try { localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(completed)); } catch {} }, [completed]);
  const toggle = (week: string, day: string) => setCompleted((p) => ({ ...p, [keyFor(week, day)]: !p[keyFor(week, day)] }));
  const clearAll = () => setCompleted({});
  const stats = React.useMemo(() => {
    const weekNames = Object.keys(PLAN || {});
    const allKeys = weekNames.flatMap((w) => Object.keys(PLAN[w] || {}).map((d) => keyFor(w, d)));
    const done = allKeys.filter((k) => completed[k]).length;
    const total = allKeys.length;
    return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
  }, [completed]);
  const isDone = (week: string, day: string) => !!completed[keyFor(week, day)];
  return { completed, toggle, clearAll, stats, isDone };
}

function Header() {
  return (
    <header className="sticky top-0 z-30 backdrop-blur supports-[backdrop-filter]:bg-white/60 bg-white/80 border-b">
      <div className="mx-auto max-w-4xl px-4 py-4 flex items-center gap-3">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-emerald-500 text-white shadow">
          <Dumbbell size={20} />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-gray-900">Mi Plan de Gimnasio</h1>
          <p className="text-xs text-gray-500">Interfaz minimalista • Tailwind</p>
        </div>
      </div>
    </header>
  );
}

function WeekSelector({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const options = Object.keys(PLAN || {});
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-gray-600">Semana</span>
      <div className="w-56 flex flex-col gap-2">
        <div className="text-xs text-gray-500">Selecciona semana</div>
        <div className="grid grid-cols-2 gap-2">
          {options.map((w) => (
            <Button key={w} variant={value === w ? "default" : "ghost"} onClick={() => onChange(w)}>{w}</Button>
          ))}
        </div>
      </div>
    </div>
  );
}

function DaySelector({ value, onChange, week }: { value: string; onChange: (v: string) => void; week: string }) {
  const dayOptions = week ? Object.keys(PLAN[week] || {}) : [];
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-gray-600 mr-1">Día</span>
      <div className="inline-flex rounded-2xl border bg-white p-1">
        {dayOptions.map((d) => (
          <Button key={d} variant={value === d ? "default" : "ghost"} className={`rounded-xl px-4 ${value === d ? "shadow" : "text-gray-600"}`} onClick={() => onChange(d)}>{d}</Button>
        ))}
      </div>
    </div>
  );
}

function InfoPill({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full border px-3 py-1">
      <span className="text-xs uppercase tracking-wide text-gray-500">{label}</span>
      <Separator orientation="vertical" className="h-4" />
      <span className="text-sm font-medium text-gray-900">{String(value)}</span>
    </div>
  );
}

function ExerciseList({ items }: { items: Exercise[] }) {
  if (!items || items.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-10 text-center text-gray-500">No hay ejercicios cargados para este día.</CardContent>
      </Card>
    );
  }
  return (
    <div className="grid gap-3">
      {items.map((ex, idx) => (
        <Card key={idx} className="hover:shadow-sm transition-shadow">
          <CardHeader className="py-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-medium text-gray-900">{ex.ejercicio}</CardTitle>
              {ex.bloque && <Badge className="rounded-full">{ex.bloque}</Badge>}
            </div>
          </CardHeader>
          <CardContent className="pt-0 pb-4">
            <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
              {ex.series !== undefined && <InfoPill label="Series" value={ex.series} />}
              {ex.reps !== undefined && <InfoPill label="Reps" value={ex.reps} />}
              {ex.pausa !== undefined && <InfoPill label="Pausa" value={ex.pausa} />}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function CompletionBar({ percent, done, total, onReset }: { percent: number; done: number; total: number; onReset: () => void }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-gray-800">Progreso total</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <Progress value={percent} />
        <div className="flex items-center justify-between text-sm text-gray-700">
          <span>{done} / {total} días completados</span>
          <Button variant="ghost" onClick={onReset}><RefreshCcw className="mr-2 h-4 w-4" /> Reiniciar</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function DayDoneToggle({ isDone, onToggle }: { isDone: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border p-3">
      <Checkbox id="done" checked={isDone} onCheckedChange={onToggle} />
      <label htmlFor="done" className="text-sm text-gray-800 flex items-center gap-2 cursor-pointer">
        <Check className="h-4 w-4" /> Marcar este día como completado
      </label>
    </div>
  );
}

function PlanLoadError({ onUseSample, onUpload }: { onUseSample: () => void; onUpload: (file: File) => void }) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  return (
    <Card className="border-red-200">
      <CardHeader><CardTitle className="flex items-center gap-2 text-red-700"><AlertTriangle className="h-5 w-5" /> No pude cargar <code className="text-red-800">/plan.json</code></CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm text-gray-700">
        <p>En Vercel debe existir <code>/public/plan.json</code>. Elegí una opción:</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onUseSample}>Usar plan de ejemplo</Button>
          <Button onClick={() => inputRef.current?.click()}><Upload className="mr-2 h-4 w-4" /> Subir plan.json</Button>
          <input ref={inputRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f); }} />
        </div>
        <p className="text-xs text-gray-500">Colocá tu <code>plan.json</code> dentro de <code>/public</code> para que <code>fetch("/plan.json")</code> funcione.</p>
      </CardContent>
    </Card>
  );
}

export default function App() {
  const [loaded, setLoaded] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [week, setWeek] = React.useState<string>("");
  const [day, setDay] = React.useState<string>("");
  const [screen, setScreen] = React.useState(0);

  const { stats, toggle, isDone, clearAll } = useProgressStore();

  function applyPlan(data: Plan) {
    PLAN = data;
    validatePlan(PLAN);
    const weeks = Object.keys(PLAN);
    const firstWeek = weeks[0];
    const firstDay = Object.keys(PLAN[firstWeek])[0];
    setWeek(firstWeek);
    setDay(firstDay);
    setLoaded(true);
    setLoadError(null);
  }

  async function loadPlanSequence() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_PLAN);
      if (raw) { applyPlan(JSON.parse(raw)); return; }
    } catch {}

    try {
      const res = await fetch("/plan.json", { cache: "no-store" });
      if (!res.ok) throw new Error("not ok");
      applyPlan(await res.json());
    } catch (e) {
      setLoadError("NOT_FOUND");
      setLoaded(false);
    }
  }

  React.useEffect(() => { loadPlanSequence(); }, []);

  const exercises = React.useMemo<Exercise[]>(() => (week && day && PLAN[week]?.[day]) ? PLAN[week][day] : [], [week, day]);
  const bloques = React.useMemo(() => groupByBloque(exercises), [exercises]);
  const todayDone = week && day ? isDone(week, day) : false;

  React.useEffect(() => { setScreen(0); }, [week, day]);

  if (!loaded && !loadError) return <div className="min-h-screen grid place-items-center"><div className="text-sm text-gray-600">Cargando plan…</div></div>;

  if (loadError && !loaded) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white text-gray-900">
        <Header />
        <main className="mx-auto max-w-2xl px-4 py-6 space-y-6">
          <PlanLoadError
            onUseSample={() => applyPlan(SAMPLE_PLAN)}
            onUpload={async (file) => {
              try {
                const text = await file.text();
                const json = JSON.parse(text) as Plan;
                localStorage.setItem(STORAGE_KEY_CUSTOM_PLAN, JSON.stringify(json));
                applyPlan(json);
              } catch { alert("No pude leer ese JSON. Revisá el formato."); }
            }}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white text-gray-900">
      <Header />

      <main className="mx-auto max-w-4xl px-4 py-6 space-y-6">
        <Card className="border-gray-200">
          <CardContent className="py-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <WeekSelector value={week} onChange={(w) => { setWeek(w); setDay(Object.keys(PLAN[w])[0]); }} />
                <DaySelector value={day} onChange={setDay} week={week} />
              </div>
              <div className="flex items-center gap-3">
                <Badge className="rounded-full">{week} · {day}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <CompletionBar percent={stats.percent} done={stats.done} total={stats.total} onReset={clearAll} />

        <div className="flex items-center gap-3 rounded-2xl border p-3">
          <Checkbox id="done" checked={todayDone} onCheckedChange={() => toggle(week, day)} />
          <label htmlFor="done" className="text-sm text-gray-800 flex items-center gap-2 cursor-pointer">
            <Check className="h-4 w-4" /> Marcar este día como completado
          </label>
        </div>

        {bloques.length === 0 ? (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">Ejercicios de hoy</h2>
            <ExerciseList items={exercises} />
          </section>
        ) : (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight">{bloques[screen]?.nombre || "Entrenamiento"}</h2>
              <span className="text-sm text-gray-600">Bloque {screen + 1} de {bloques.length}</span>
            </div>
            <ExerciseList items={bloques[screen]?.exercises || []} />
            <div className="flex items-center justify-between pt-2">
              <Button variant="ghost" onClick={() => setScreen((s) => Math.max(0, s - 1))} disabled={screen === 0}>Anterior</Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => setScreen(0)}>Inicio</Button>
                <Button onClick={() => { if (screen < bloques.length - 1) setScreen((s) => Math.min(bloques.length - 1, s + 1)); else toggle(week, day); }}>
                  {screen < (bloques.length - 1) ? "Siguiente" : "Marcar día como completado"}
                </Button>
              </div>
            </div>
          </section>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button onClick={() => toggle(week, day)}>
            <Check className="mr-2 h-4 w-4" /> {todayDone ? "Desmarcar día" : "Marcar como completado"}
          </Button>
        </div>

        <footer className="pt-6 text-center text-xs text-gray-500">
          Paleta sobria · blancos y grises con acentos azul/verde
        </footer>
      </main>
    </div>
  );
}
