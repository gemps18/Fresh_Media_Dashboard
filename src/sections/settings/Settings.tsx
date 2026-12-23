import { useTranslation } from "react-i18next";
import PageHeader from "@/components/ui/PageHeader";
import AccountList from "./AccountList";
import EditAccount from "./EditAccount";
import AddAccount from "./AddAccount";
import Backup from "./Backup";
import ChangePassword from "./ChangePassword";
import MobileTabs from "./MobileTabs";
import Team from "./Team";
import ImportStats from "./ImportStats";
import ImportScraper from "./ImportScraper";

export default function Settings() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t("nav.settings")} />
      <div className="space-y-6">
        <AccountList />
        <div className="grid gap-6 xl:grid-cols-2">
          <div id="edit-account" className="scroll-mt-20">
            <EditAccount />
          </div>
          <AddAccount />
        </div>
        <Team />
        <div id="mobile-tabs" className="scroll-mt-20">
          <MobileTabs />
        </div>
        <ChangePassword />
        <ImportScraper />
        <div id="import-stats" className="scroll-mt-20">
          <ImportStats />
        </div>
        <Backup />
      </div>
    </>
  );
}
