import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import SectionError from "@/components/ui/SectionError";
import { loadedSection, loadRemainingSections, loadSection } from "@/sections";
import type { SectionId } from "@/types";

/* Shows one page, downloading its code first if needed. Give it key={id}. */
export default function SectionPage({ id }: { id: SectionId }) {
  const { t } = useTranslation();
  const [Page, setPage] = useState(() => loadedSection(id));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadSection(id).then(
      (page) => {
        if (active) setPage(() => page);
        void loadRemainingSections();
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [id]);

  if (Page) return <Page />;
  if (failed) return <SectionError notLoaded onRetry={() => window.location.reload()} />;
  return (
    <p role="status" className="py-12 text-center text-muted">
      {t("common.loadingPage")}
    </p>
  );
}
