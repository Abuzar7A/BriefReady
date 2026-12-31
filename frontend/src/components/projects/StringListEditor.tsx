import { useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface StringListEditorProps {
  id: string;
  label: string;
  placeholder: string;
  helperText?: string;
  items: string[];
  onChange: (nextItems: string[]) => void;
  disabled?: boolean;
  maxItems?: number;
}

export function StringListEditor({
  id,
  label,
  placeholder,
  helperText,
  items,
  onChange,
  disabled = false,
  maxItems = 25,
}: StringListEditorProps) {
  const [draft, setDraft] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      return;
    }
    if (trimmed.length > 300) {
      setLocalError("Each entry must be 300 characters or fewer.");
      return;
    }
    if (items.includes(trimmed)) {
      setLocalError("This entry is already in the list.");
      return;
    }
    if (items.length >= maxItems) {
      setLocalError(`A maximum of ${maxItems} entries is allowed.`);
      return;
    }
    onChange([...items, trimmed]);
    setDraft("");
    setLocalError(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAdd();
    }
  };

  const handleRemove = (indexToRemove: number) => {
    onChange(items.filter((_, index) => index !== indexToRemove));
    setLocalError(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <span className="text-xs text-muted-foreground">
          {items.length}/{maxItems}
        </span>
      </div>

      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            if (localError) {
              setLocalError(null);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleAdd}
          disabled={disabled || !draft.trim()}
          className="shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>

      {helperText && (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      )}
      {localError && <p className="text-xs text-destructive">{localError}</p>}

      {items.length > 0 && (
        <ul className="space-y-1.5 pt-1">
          {items.map((item, index) => (
            <li
              key={`${item}-${index}`}
              className="v2-rise flex items-center justify-between gap-2 rounded-[10px] border border-border bg-background/80 px-3 py-2 text-sm text-foreground"
            >
              <span className="min-w-0 break-words">{item}</span>
              <button
                type="button"
                onClick={() => handleRemove(index)}
                disabled={disabled}
                aria-label={`Remove ${item}`}
                className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
