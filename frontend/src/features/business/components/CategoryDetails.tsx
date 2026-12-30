import { Switch, TextField } from "@/components/ui";
import { useCategoryQuestions, type Answer } from "@/features/business/api";

type Value = string | number | null | undefined;
type Kind = "text" | "number" | "check";
type Field = [name: string, label: string, kind: Kind];

/** Extra questions per category. Field names match Service Provider. */
export const DETAILS: Record<string, Field[]> = {
  "Vet clinic": [["vet_name", "Veterinarian name", "text"], ["vet_qualification", "Qualification", "text"], ["vet_registration_number", "Registration number", "text"], ["vet_council", "Veterinary council", "text"], ["consultation_fee", "Consultation fee (₹)", "number"], ["online_consultation", "Online consultation", "check"], ["emergency_service", "Emergency service", "check"]],
  Grooming: [["experience_years", "Years of experience", "number"], ["specialisation", "Breed or size specialisation", "text"]],
  "Boarding & day-care": [["boarding_capacity", "Total capacity", "number"], ["has_ac", "AC rooms", "check"], ["has_cctv", "CCTV", "check"], ["provides_food", "Food provided", "check"]],
  Training: [["experience_years", "Years of experience", "number"], ["group_sessions", "Group sessions", "check"], ["online_sessions", "Online sessions", "check"]],
  "Walking & sitting": [["pets_per_walk", "Pets handled at once", "number"], ["gps_tracking", "GPS tracking", "check"], ["photo_updates", "Photo and video updates", "check"]],
};

/** The questions for the chosen categories, each asked once. */
export const detailFields = (categories: string[]) => [...new Map(categories.flatMap((c) => DETAILS[c] ?? []).map((f) => [f[0], f])).values()];

type Props = {
  categories: string[];
  values: Record<string, Value>;
  onChange: (name: string, value: Value) => void;
  answers: Answer[];
  onAnswers: (answers: Answer[]) => void;
};

export function CategoryDetails({ categories, values, onChange, answers, onAnswers }: Props) {
  const questions = useCategoryQuestions(categories).data ?? [];
  const fields = detailFields(categories);
  if (!fields.length && !questions.length) return null;
  const answer = (category: string, question: string, text: string) =>
    onAnswers([...answers.filter((a) => a.category !== category || a.question !== question), { category, question, answer: text }]);
  return (
    <fieldset className="space-y-4">
      <legend className="mb-2 font-semibold">About your services</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([name, label, kind]) =>
          kind === "check" ? (
            <Switch key={name} label={label} checked={!!values[name]} onChange={(on) => onChange(name, on ? 1 : 0)} />
          ) : (
            <TextField key={name} label={label} type={kind} min={kind === "number" ? 0 : undefined} value={values[name] || ""} onChange={(e) => onChange(name, kind === "number" ? Number(e.target.value) : e.target.value)} />
          ),
        )}
        {questions.map((q) => {
          const value = answers.find((a) => a.category === q.parent && a.question === q.question)?.answer ?? "";
          return q.answer_type === "Yes/No" ? (
            <Switch key={`${q.parent}-${q.question}`} label={q.question} checked={value === "Yes"} onChange={(on) => answer(q.parent, q.question, on ? "Yes" : "No")} />
          ) : (
            <TextField key={`${q.parent}-${q.question}`} label={q.question} type={q.answer_type === "Number" ? "number" : "text"} min={0} maxLength={140} value={value} onChange={(e) => answer(q.parent, q.question, e.target.value)} />
          );
        })}
      </div>
    </fieldset>
  );
}
