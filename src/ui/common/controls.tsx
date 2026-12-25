import { t } from "../../domain/i18n/locale";

/** A few exclusive choices side by side. */
export function Segmented<T extends string>({ label, options, value, onChange, className = "" }: {
  label: string;
  options: readonly { id: T; name: string; note?: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={`segmented ${className}`} role="group" aria-label={t(label)}>
      {options.map(({ id, name, note }) => (
        <button key={id} type="button" aria-pressed={id === value} title={note && t(note)} onClick={() => onChange(id)}>
          {t(name)}
        </button>
      ))}
    </div>
  );
}

/** A number out of a list; one that came from elsewhere stays selectable. */
export function Choice({ label, options, value, format, onChange }: {
  label: string;
  options: readonly number[];
  value: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const listed = options.includes(value) ? options : [...options, value].sort((a, b) => a - b);
  return (
    <label className="choice">
      <span>{t(label)}</span>
      <select aria-label={t(label)} value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {listed.map((option) => <option key={option} value={option}>{t(format(option))}</option>)}
      </select>
    </label>
  );
}
