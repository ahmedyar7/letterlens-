import { useNavigate } from "react-router-dom";
import { Compass } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StateMessage from "@/components/StateMessage";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Page not found" />
      <StateMessage
        variant="empty"
        icon={Compass}
        title="This page doesn't exist."
        body="Check the address, or start again from the home page."
        primary={{ label: "Go to Home", onClick: () => navigate("/") }}
      />
    </div>
  );
}
