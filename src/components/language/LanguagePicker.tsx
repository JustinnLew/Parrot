import { ArrowLeftRight, Languages } from "lucide-react";
import { useSettings } from "../../helpers/settings/useSettings";
import LanguageSelect from "./LanguageSelect";


export function LanguagePicker() {
  const { settings, setSourceLang, setTargetLang } = useSettings();
  if (!settings) return null;

  const swap = async () => {
    const { source_lang, target_lang } = settings;
    await setSourceLang(target_lang);
    await setTargetLang(source_lang);
  };

  return (
    <div className="w-full">
      <div className="self-center flex shrink-0 w-fit items-center gap-0.5 rounded-lg border border-white/10 px-1.5 py-0.5 text-cyan-200/80">
        <Languages size={14} strokeWidth={1.75} className="mr-1" />
        <LanguageSelect
          label="Source language"
          value={settings.source_lang}
          onChange={setSourceLang}
          disabledCode={settings.target_lang}
          />
        <button
          type="button"
          onClick={swap}
          title="Swap languages"
          aria-label="Swap languages"
          className="rounded-md p-1 transition-colors hover:bg-white/6 hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-cyan-300/60"
          >
          <ArrowLeftRight size={12} strokeWidth={1.75} />
        </button>
        <LanguageSelect
          label="Target language"
          value={settings.target_lang}
          onChange={setTargetLang}
          disabledCode={settings.source_lang}
          />
      </div>
    </div>
  );
}