import { useEffect, useRef, useState } from "react";

export type QuickCommand = { label: string; keywords: string; run: () => void };
export default function QuickCommands({ commands, close }: {
  commands: QuickCommand[];
  close: (command?: QuickCommand) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const terms = query.trim().toLocaleLowerCase().split(/\s+/);
  const matches = commands.filter(command => terms.every(term => `${command.label} ${command.keywords}`.toLocaleLowerCase().includes(term)));
  useEffect(() => { dialog.current?.showModal(); }, []);
  const finish = (command?: QuickCommand) => {
    dialog.current?.close();
    close(command);
  };
  return <dialog ref={dialog} className="build-information quick-commands no-print"
    aria-labelledby="quick-command-title" onCancel={event => { event.preventDefault(); finish(); }}>
    <h2 id="quick-command-title">الأوامر السريعة</h2>
    <form onSubmit={event => { event.preventDefault(); if (matches[0]) finish(matches[0]); }}>
      <label>ابحث عن أمر <input type="search" autoFocus value={query} onChange={event => setQuery(event.target.value)} /></label>
    </form>
    {matches.length ? <ul>{matches.map(command => <li key={command.label}>
      <button type="button" onClick={() => finish(command)}>{command.label}</button>
    </li>)}</ul> : <p role="status">لا توجد أوامر مطابقة.</p>}
    <button type="button" onClick={() => finish()}>إغلاق</button>
  </dialog>;
}
