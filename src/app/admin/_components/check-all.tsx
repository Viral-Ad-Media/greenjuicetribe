"use client";

/** The header checkbox that selects every row in a list table. */
export function CheckAll({ form }: { form: string }) {
  return (
    <input
      type="checkbox"
      aria-label="Select all"
      onChange={(e) => {
        const el = document.getElementById(form);
        el?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.currentTarget.checked));
        el?.querySelectorAll<HTMLInputElement>("input[data-check-all]").forEach((c) => (c.checked = e.currentTarget.checked));
      }}
      data-check-all
    />
  );
}

/** Asks before a destructive submit (Delete Permanently). */
export function ConfirmButton({ message, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { message: string }) {
  return (
    <button
      {...props}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
