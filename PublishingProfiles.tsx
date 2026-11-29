import { MAX_IMPORT_BYTES } from "./importValidation";
import { useEffect, useState } from "react";
import { deletePublishingProfile, listPublishingProfiles, readPublishingProfile,
  storePublishingProfile, type PublishingProfile, type PublishingSettings } from "./publishingProfiles";

export default function PublishingProfiles({ current, apply }: {
  current: () => PublishingSettings | undefined;
  apply: (settings: PublishingSettings) => void;
}) {
  const [profiles, setProfiles] = useState<PublishingProfile[]>([]);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState("");
  const profile = profiles.find(p => p.id === selected);
  useEffect(() => { void listPublishingProfiles().then(setProfiles).catch(() => setStatus("تعذّر قراءة مكتبة الهويات.")); }, []);

  const save = async (id: string, settings: PublishingSettings | undefined, title = name) => {
    const next = readPublishingProfile({ id, name: title, settings });
    if (!next) { setStatus("أدخل اسمًا صالحًا وأكمل إعدادات الصفحة قبل الحفظ."); return; }
    try {
      await storePublishingProfile(next);
      setProfiles(await listPublishingProfiles());
      setSelected(next.id);
      setName(next.name);
      setStatus("حُفظت الهوية محليًا.");
    } catch { setStatus("تعذّر حفظ الهوية محليًا."); }
  };
  const exportProfile = () => {
    if (!profile) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ format: "mathpress-publishing-identity", ...profile })],
      { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "mathpress-identity.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <details className="setting-block">
    <summary>هوياتي للنشر</summary>
    <label>الهوية المحفوظة <select value={selected} onChange={event => {
      setSelected(event.target.value);
      setName(profiles.find(p => p.id === event.target.value)?.name ?? "");
    }}>
      <option value="">اختر هوية</option>
      {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select></label>
    <label>اسم الهوية <input maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
    <div className="grow-row">
      <button type="button" onClick={() => void save(crypto.randomUUID(), current())}>حفظ تصميم الصفحة كهوية</button>
      {profile && <>
        <button type="button" onClick={() => { apply(profile.settings); setStatus("عُرضت الهوية في إعدادات الصفحة. اختر تطبيق لاعتمادها."); }}>معاينة وتطبيق الهوية</button>
        <button type="button" onClick={() => void save(profile.id, current())}>تحديث الهوية</button>
        <button type="button" onClick={() => void save(crypto.randomUUID(), profile.settings, (profile.name.slice(0, 73) + " (نسخة)"))}>نسخ الهوية</button>
        <button type="button" onClick={exportProfile}>تصدير الهوية</button>
        <button type="button" onClick={async () => {
          if (!window.confirm("حذف الهوية المحفوظة؟")) return;
          try {
            await deletePublishingProfile(profile.id);
            setProfiles(await listPublishingProfiles());
            setName("");
            setSelected("");
            setStatus("حُذفت الهوية من المكتبة.");
          } catch { setStatus("تعذّر حذف الهوية."); }
        }}>حذف الهوية</button>
      </>}
      <label>استيراد هوية <input type="file" accept=".json,application/json" onChange={async e => {
        const input = e.currentTarget;
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        try {
          if (file.size > MAX_IMPORT_BYTES) throw new Error();
          const raw = JSON.parse(await file.text());
          const imported = raw?.format === "mathpress-publishing-identity" && readPublishingProfile(raw);
          if (!imported) throw new Error();
          await save(crypto.randomUUID(), imported.settings, imported.name);
        } catch { setStatus("تعذّر قراءة ملف الهوية."); }
      }} /></label>
    </div>
    {status && <p role="status">{status}</p>}
  </details>;
}
