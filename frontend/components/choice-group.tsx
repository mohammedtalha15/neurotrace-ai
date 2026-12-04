import { useState, type KeyboardEvent, type ReactNode } from "react";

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
  const [focused, setFocused] = useState<Value>();
  const tabStop = options.some(option => option.value === focused) ? focused : value;

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
    const index = buttons.findIndex(button => button === event.target);
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;

    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = index + (rtl ? 1 : -1); break;
      case "ArrowRight": next = index + (rtl ? -1 : 1); break;
      case "ArrowUp": next = index - 1; break;
      case "ArrowDown": next = index + 1; break;
      case "Home": next = 0; break;
      case "End": next = buttons.length - 1; break;
      default: return;
    }
    event.preventDefault();
    buttons[(next + buttons.length) % buttons.length].focus();
  }

  return (
    <div className="choice-group" role="group" aria-label={label} onKeyDown={moveFocus} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(undefined);
    }}>
      {options.map(option => (
        <button
          type="button"
          key={option.value}
          aria-pressed={value === option.value}
          disabled={disabled}
          tabIndex={tabStop === option.value ? 0 : -1}
          onFocus={() => setFocused(option.value)}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
