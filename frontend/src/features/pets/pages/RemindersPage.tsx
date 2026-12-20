import { useState, type FormEvent } from "react";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState, Loading, MoreMenu, SelectField, Tabs, TextField } from "@/components/ui";
import { usePets, useReminderActions, useReminders, type Reminder, type ReminderStatus } from "@/features/pets/api";
import { ReminderRow } from "@/features/pets/components/ReminderRow";
import { addDays, todayISO } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

const TABS: { value: ReminderStatus; label: string }[] = [
  { value: "Upcoming", label: "Upcoming" },
  { value: "Snoozed", label: "Snoozed" },
  { value: "Done", label: "Done" },
];
const SNOOZE_DAYS = [1, 3, 7];

export default function RemindersPage() {
  usePageTitle("Reminders");
  const [tab, setTab] = useState<ReminderStatus>("Upcoming");
  const [adding, setAdding] = useState(false);
  const { data: reminders, error } = useReminders(tab);
  const { data: pets } = usePets();
  const { update, remove, error: actionError } = useReminderActions();
  const petName = (id: string) => pets?.find((p) => p.name === id)?.pet_name;
  const act = (work: Promise<unknown>) => work.catch(() => undefined);
  const snooze = (r: Reminder, days: number) =>
    act(update(r.name, { status: "Snoozed", due_date: addDays(r.due_date > todayISO() ? r.due_date : todayISO(), days) }));

  return (
    <>
      <TopBar
        band
        eyebrow="Care schedule"
        title="Reminders"
        subtitle="All pets"
        action={
          !adding && (
            <Button className="h-10 px-4 text-sm" onClick={() => setAdding(true)}>
              <Icon name="plus" className="h-4 w-4" /> Add
            </Button>
          )
        }
      />
      <PageBody>
        {adding && pets && <AddReminder pets={pets.map((p) => ({ value: p.name, label: p.pet_name }))} onDone={() => setAdding(false)} />}
        <Tabs label="Reminder status" tabs={TABS} value={tab} onChange={setTab} />
        <ErrorAlert error={error || actionError} />
        {!reminders && !error && <Loading />}
        {reminders && !reminders.length && (
          <EmptyState icon="bell" title="No reminders here">
            {tab === "Upcoming"
              ? "Add a reminder, or turn one on when you add a health record."
              : `Reminders you ${tab === "Done" ? "complete" : "snooze"} appear here.`}
          </EmptyState>
        )}
        {reminders && reminders.length > 0 && (
          <ul className="space-y-3">
            {reminders.map((r) => (
              <ReminderRow key={r.name} reminder={r} petName={petName(r.pet)}>
                {r.status === "Done" ? (
                  <Button variant="secondary" className="h-9 px-3 text-sm" onClick={() => act(update(r.name, { status: "Upcoming" }))}>
                    Undo
                  </Button>
                ) : (
                  <>
                    <Button className="h-9 px-3 text-sm" onClick={() => act(update(r.name, { status: "Done" }))}>
                      <Icon name="check" className="h-4 w-4" /> Mark done
                    </Button>
                    <MoreMenu
                      label="Snooze"
                      icon="clock"
                      items={[
                        ...SNOOZE_DAYS.map((days) => ({
                          label: `Snooze ${days} day${days > 1 ? "s" : ""}`,
                          icon: "clock" as const,
                          onSelect: () => snooze(r, days),
                        })),
                        { label: "Dismiss reminder", icon: "trash" as const, danger: true, onSelect: () => act(remove(r.name)) },
                      ]}
                    />
                  </>
                )}
              </ReminderRow>
            ))}
          </ul>
        )}
      </PageBody>
    </>
  );
}

function AddReminder({ pets, onDone }: { pets: { value: string; label: string }[]; onDone: () => void }) {
  const { create, loading, error } = useReminderActions();
  const [pet, setPet] = useState(pets[0]?.value ?? "");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!pet) found.pet = "Add a pet first";
    if (!title.trim()) found.title = "Add a title (up to 100 characters)";
    if (!due) found.due = "Choose a date";
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await create({ pet, title: title.trim(), due_date: due });
      onDone();
    } catch {
      // shown below
    }
  }

  return (
    <Card>
      <form noValidate onSubmit={submit} className="space-y-4">
        <h2 className="text-lg font-semibold">New reminder</h2>
        <SelectField label="Pet" value={pet} onChange={(e) => setPet(e.target.value)} options={pets} error={errors.pet} />
        <TextField label="Title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder="e.g. Deworming" />
        <TextField label="Due date" type="date" min={todayISO()} value={due} onChange={(e) => setDue(e.target.value)} error={errors.due} />
        <ErrorAlert error={error} />
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" loading={loading}>
            Save reminder
          </Button>
        </div>
      </form>
    </Card>
  );
}
