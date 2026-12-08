import { useNavigate } from "react-router-dom";
import { Compass } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StateMessage from "@/components/StateMessage";
import { useT } from "@/hooks/useT";

export default function NotFound() {
  const navigate = useNavigate();
  const { t } = useT();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title={t("nf.title")} />
      <StateMessage
        variant="empty"
        icon={Compass}
        title={t("nf.heading")}
        body={t("nf.body")}
        primary={{ label: t("common.home"), onClick: () => navigate("/") }}
      />
    </div>
  );
}
