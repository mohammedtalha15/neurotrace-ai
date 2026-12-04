import type { ReactNode } from "react";

type Option<Value extends string> = {
  value: Value;
  label: string;
  icon?: ReactNode;
};

export function ChoiceGroup<Value extends string>({
  label, options, value, onChange, disabled = false,
}: {
  label: string;
  options: readonly Option<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
}) {
  return (
    <div className="choice-group" role="group" aria-label={label}>
      {options.map(option => (
        <button
          type="button"
          key={option.value}
          aria-pressed={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
