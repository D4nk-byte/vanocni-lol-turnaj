"use client";

import { useEffect, useRef, useState } from "react";

interface EditableTextProps {
  value: string;
  editable?: boolean;
  onChange?: (next: string) => void;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
}

export function EditableText({
  value,
  editable = false,
  onChange,
  multiline = false,
  placeholder,
  className = "",
}: EditableTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  if (!editable) {
    return <>{value}</>;
  }

  function commit() {
    setEditing(false);
    if (onChange && draft !== value) {
      onChange(draft);
    }
  }

  if (editing) {
    if (multiline) {
      return (
        <textarea
          ref={(el) => {
            inputRef.current = el;
          }}
          value={draft}
          rows={2}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
          className={`w-full min-w-[220px] rounded-lg border border-amber-400 bg-slate-950/95 px-2.5 py-1 text-inherit outline-none ring-2 ring-amber-400/40 ${className}`}
          style={{ WebkitTextFillColor: "#F8FAFC" }}
        />
      );
    }

    return (
      <input
        ref={(el) => {
          inputRef.current = el;
        }}
        type="text"
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
        className={`inline-block min-w-[120px] rounded-lg border border-amber-400 bg-slate-950/95 px-2 py-0.5 text-inherit outline-none ring-2 ring-amber-400/40 ${className}`}
        style={{
          width: `${Math.max(10, draft.length + 2)}ch`,
          maxWidth: "100%",
          WebkitTextFillColor: "#F8FAFC",
        }}
      />
    );
  }

  return (
    <span
      role="button"
      tabIndex={0}
      title="Kliknutím upravíte tento text"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          setEditing(true);
        }
      }}
      className={`cursor-text rounded px-1 -mx-1 outline-1 outline-dashed outline-amber-400/45 transition hover:bg-amber-500/20 hover:outline-amber-300 ${className}`}
    >
      {value ? (
        value
      ) : placeholder ? (
        <span className="italic opacity-65">{placeholder}</span>
      ) : (
        "\u00A0"
      )}
    </span>
  );
}
